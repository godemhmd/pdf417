import os
import sys
import hmac
import hashlib

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(BASE_DIR, "py_libs"))

from cryptography.hazmat.primitives.ciphers.aead import AESGCM
import pdf417
from PIL import Image
from key_manager import load_key

OUTPUT_DIR = os.path.join(BASE_DIR, "output")
FILES_DIR = os.path.join(BASE_DIR, "files")

# الأبجدية المطابقة للعينة: نطاق ASCII القابل للطباعة (0x20-0x7E) + الأحرف العربية CP1256 (0xC1-0xED)
MIXED_ALPHABET = (
    list(range(0x20, 0x7F)) +   # 95 محرف ASCII (يشمل المسافة والرموز والأرقام والحروف)
    list(range(0xC1, 0xDB)) +   # 26 حرف عربي (ء - غ)
    list(range(0xDD, 0xEE))     # 17 حرف عربي (ف - ي و الألف المقصورة)
)  # المجموع = 138 محرف (نسبة ~69% ASCII و ~31% عربي مطابقة للعينة)

def ensure_directories():
    os.makedirs(OUTPUT_DIR, exist_ok=True)
    os.makedirs(FILES_DIR, exist_ok=True)

def encode_trailer_hash(data_bytes, key):
    digest_hex = hmac.new(key, data_bytes, hashlib.md5).hexdigest().lower()
    shifted = bytes(int(c, 16) + 0x30 for c in digest_hex)
    return shifted

def bytes_to_mixed_528(raw_bytes):
    base = len(MIXED_ALPHABET)
    num = int.from_bytes(raw_bytes, "big")
    out = bytearray()
    for _ in range(528):
        num, rem = divmod(num, base)
        out.append(MIXED_ALPHABET[rem])
    return bytes(reversed(out))

def build_payload(public_fields, secret_details):
    key = load_key()
    
    # 1. البيانات الظاهرة (6 حقول مفصولة بـ # بترميز cp1256)
    public_part = "#".join(public_fields).encode("cp1256", errors="replace") + b"#"
    
    # 2. الترويسة (24 بايت ثابتة مشفرة بـ XOR مع المفتاح لتنتج خليط ASCII وعربي)
    header_raw = b"HDR_V1\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x20\x01\x02\x03\x04\x05"
    header_enc = bytes(
        MIXED_ALPHABET[(b ^ key[i % len(key)]) % len(MIXED_ALPHABET)]
        for i, b in enumerate(header_raw)
    )
    
    # 3. الجسم الأوسط (528 بايت كاملة بدون تبطين ظاهر، مشفرة بـ AES-GCM)
    # نضبط حجم البيانات الخام إلى 465 بايت (2 بايت للطول + النص السري + حشو عشوائي مشفر) لتملأ 528 بايت في الأساس 138
    secret_bytes = secret_details.encode("cp1256", errors="replace")
    if len(secret_bytes) > 430:
        raise ValueError("البيانات السرية تتجاوز السعة القصوى (430 بايت).")
    
    length_prefix = len(secret_bytes).to_bytes(2, "big")
    random_pad = os.urandom(437 - 2 - len(secret_bytes))
    plaintext_block = length_prefix + secret_bytes + random_pad  # 437 بايت
    
    aesgcm = AESGCM(key)
    nonce = os.urandom(12)
    ciphertext = aesgcm.encrypt(nonce, plaintext_block, None)  # 437 + 16 tag = 453 بايت
    
    full_crypto_bytes = nonce + ciphertext  # 12 + 453 = 465 بايت
    body = bytes_to_mixed_528(full_crypto_bytes)  # تتحول بدقة إلى 528 بايت مختلطة بالكامل
    
    # 4. ذيل التحقق (32 بايت بإزاحة +0x30)
    data_to_sign = public_part + header_enc + body
    trailer = encode_trailer_hash(data_to_sign, key)
    
    return data_to_sign + trailer

def generate_barcode_image(public_fields, secret_details, filename="barcode_out.png"):
    ensure_directories()
    
    if not filename.lower().endswith(".png"):
        filename += ".png"
        
    payload = build_payload(public_fields, secret_details)
    out_path = os.path.join(OUTPUT_DIR, filename)
    
    codes = pdf417.encode(payload.decode("latin1"), columns=16, security_level=4)
    raw_img = pdf417.render_image(codes, scale=3, ratio=2, padding=10).convert("RGBA")
    
    pixels = raw_img.getdata()
    transparent_pixels = [
        (255, 255, 255, 0) if (r > 200 and g > 200 and b > 200) else (0, 0, 0, 255)
        for (r, g, b, a) in pixels
    ]
    raw_img.putdata(transparent_pixels)
    
    target_dpi = 300
    width_mm = 60.0
    height_mm = 17.0
    target_width_px = round((width_mm / 25.4) * target_dpi)
    target_height_px = round((height_mm / 25.4) * target_dpi)
    
    final_img = raw_img.resize((target_width_px, target_height_px), resample=Image.Resampling.NEAREST)
    final_img.save(out_path, "PNG", dpi=(target_dpi, target_dpi))
    
    print(f"\n[+] تم توليد الباركود بنجاح ببنية 584 بايت مشفرة بالكامل (ASCII + عربي)!")
    print(f"    -> حجم الكتلة المشفرة: 584 بايت (24 ترويسة + 528 جسم + 32 ذيل)")
    print(f"    -> أبعاد الطباعة: {width_mm}x{height_mm} مم ({target_width_px}x{target_height_px} بكسل @ {target_dpi} DPI)")
    print(f"    -> مسار الصورة المستخرجة: {out_path}")
    return out_path

if __name__ == "__main__":
    sample_public = ["أحمد", "المحمد", "خالد", "سعاد", "دمشق 15-05-1995", "01010099887"]
    sample_secret = "رقم القيد: 142 | الخانة: 45 | الحالة: فعال"
    generate_barcode_image(sample_public, sample_secret)

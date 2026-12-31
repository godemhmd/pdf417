import os
import sys
import hmac
import hashlib
import base64

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(BASE_DIR, "py_libs"))

from cryptography.hazmat.primitives.ciphers.aead import AESGCM
import pdf417
from PIL import Image
from key_manager import load_key

OUTPUT_DIR = os.path.join(BASE_DIR, "output")
FILES_DIR = os.path.join(BASE_DIR, "files")

def ensure_directories():
    os.makedirs(OUTPUT_DIR, exist_ok=True)
    os.makedirs(FILES_DIR, exist_ok=True)

def encode_trailer_hash(data_bytes, key):
    digest_hex = hmac.new(key, data_bytes, hashlib.md5).hexdigest().lower()
    shifted = bytes(int(c, 16) + 0x30 for c in digest_hex)
    return shifted

def build_payload(public_fields, secret_details):
    key = load_key()
    
    public_part = "#".join(public_fields).encode("cp1256", errors="replace") + b"#"
    
    header_raw = b"HDR_V1".ljust(24, b"\x20")
    header_enc = bytes((b ^ key[i % len(key)]) | 0x40 for i, b in enumerate(header_raw))[:24]
    
    aesgcm = AESGCM(key)
    nonce = os.urandom(12)
    secret_bytes = secret_details.encode("cp1256", errors="replace")
    ciphertext = aesgcm.encrypt(nonce, secret_bytes, None)
    
    b64_payload = base64.b64encode(nonce + ciphertext)
    if len(b64_payload) > 528:
        raise ValueError("البيانات السرية تتجاوز السعة القصوى (528 بايت).")
    body = b64_payload.ljust(528, b"~")
    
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
    
    print(f"\n[+] تم توليد الباركود بنجاح بخلفية شفافة ومقاس الهوية!")
    print(f"    -> الحجم الكلي للبيانات: {len(payload)} بايت")
    print(f"    -> أبعاد الطباعة: {width_mm}x{height_mm} مم ({target_width_px}x{target_height_px} بكسل @ {target_dpi} DPI)")
    print(f"    -> مسار الصورة المستخرجة: {out_path}")
    return out_path

if __name__ == "__main__":
    sample_public = ["أحمد", "المحمد", "خالد", "سعاد", "دمشق 15-05-1995", "01010099887"]
    sample_secret = "رقم القيد: 142 | الخانة: 45 | الحالة: فعال"
    generate_barcode_image(sample_public, sample_secret)

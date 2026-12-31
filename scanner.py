import os
import sys
import hmac
import hashlib
import cv2
import zxingcpp

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(BASE_DIR, "py_libs"))

from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from key_manager import load_key

OUTPUT_DIR = os.path.join(BASE_DIR, "output")
FILES_DIR = os.path.join(BASE_DIR, "files")

MIXED_ALPHABET = (
    list(range(0x20, 0x7F)) +
    list(range(0xC1, 0xDB)) +
    list(range(0xDD, 0xEE))
)
CHAR_TO_VAL = {b: idx for idx, b in enumerate(MIXED_ALPHABET)}

def decode_trailer_hash(trailer_bytes):
    try:
        return "".join(f"{b - 0x30:x}" for b in trailer_bytes)
    except Exception:
        return None

def mixed_528_to_bytes(mixed_bytes):
    base = len(MIXED_ALPHABET)
    num = 0
    for b in mixed_bytes:
        if b not in CHAR_TO_VAL:
            raise ValueError(f"بايت غير صالح في أبجدية الخليط: {hex(b)}")
        num = num * base + CHAR_TO_VAL[b]
    return num.to_bytes(465, "big")

def scan_and_decrypt(image_path):
    if not os.path.exists(image_path):
        raise FileNotFoundError(f"[-] لم يتم العثور على الصورة في المسار: {image_path}")

    img = cv2.imread(image_path, cv2.IMREAD_UNCHANGED)
    if img is None:
        raise ValueError("[-] تعذر قراءة ملف الصورة.")

    # إذا كانت الصورة بخلفية شفافة (RGBA)، نضعها على خلفية بيضاء لضمان دقة القراءة
    if len(img.shape) == 3 and img.shape[2] == 4:
        alpha = img[:, :, 3]
        white_bg = cv2.cvtColor(img, cv2.COLOR_BGRA2BGR)
        white_bg[alpha == 0] = [255, 255, 255]
        img = white_bg

    results = zxingcpp.read_barcodes(img)
    if not results:
        raise ValueError("[-] لم يتم العثور على باركود PDF417 صالح في الصورة.")

    raw_payload = results[0].text.encode("latin1")
    if len(raw_payload) < 584:
        raise ValueError(f"[-] طول البيانات المستخرجة ({len(raw_payload)} بايت) أقل من الحد الأدنى المطلوب (584 بايت).")

    # تقسيم الحزمة: البيانات الظاهرة + 584 بايت مشفرة (24 ترويسة + 528 جسم + 32 ذيل)
    public_part = raw_payload[:-584]
    crypto_block = raw_payload[-584:]

    header_enc = crypto_block[:24]
    body_enc = crypto_block[24:552]
    trailer_enc = crypto_block[552:584]

    key = load_key()

    # 1. التحقق من التوقيع الرقمي (HMAC-MD5)
    signed_data = public_part + header_enc + body_enc
    expected_mac = hmac.new(key, signed_data, hashlib.md5).hexdigest().lower()
    extracted_mac = decode_trailer_hash(trailer_enc)

    if expected_mac != extracted_mac:
        raise ValueError("[-] فشل التحقق من السلامة! المفتاح غير مطابق أو تم التلاعب بالبيانات.")

    # 2. فك تشفير الجسم الأوسط (Base-138 -> AES-GCM)
    full_crypto_bytes = mixed_528_to_bytes(body_enc)
    nonce = full_crypto_bytes[:12]
    ciphertext = full_crypto_bytes[12:]

    aesgcm = AESGCM(key)
    plaintext_block = aesgcm.decrypt(nonce, ciphertext, None)

    secret_len = int.from_bytes(plaintext_block[:2], "big")
    secret_text = plaintext_block[2:2 + secret_len].decode("cp1256", errors="replace")

    # 3. استخراج الحقول الظاهرة
    public_fields = public_part.rstrip(b"#").decode("cp1256", errors="replace").split("#")

    print("\n==========================================")
    print("[+] تم التحقق من التوقيع وفك التشفير بنجاح!")
    print("==========================================")
    print("[1] البيانات الظاهرة:")
    for idx, field in enumerate(public_fields, 1):
        print(f"    - حقل {idx}: {field}")
    print("\n[2] البيانات السرية المفكوكة:")
    print(f"    -> {secret_text}")
    print("\n[3] بصمة التحقق (MAC):")
    print(f"    -> {extracted_mac.upper()} [متطابقة 100%]")
    print("==========================================\n")

    return public_fields, secret_text

if __name__ == "__main__":
    default_img = os.path.join(OUTPUT_DIR, "barcode_out.png")
    target = sys.argv[1] if len(sys.argv) > 1 else default_img
    scan_and_decrypt(target)

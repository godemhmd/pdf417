import sys
import math
import zlib
import re
from collections import Counter
sys.path.insert(0, '/run/media/ali/CyberMind/barcode_scanner/py_libs')

import cv2
import numpy as np
import zxingcpp

def calculate_entropy(data_bytes):
    if not data_bytes:
        return 0.0
    counts = Counter(data_bytes)
    total = len(data_bytes)
    return -sum((count / total) * math.log2(count / total) for count in counts.values())

def hex_ascii_dump(data_bytes, width=16):
    lines = []
    for offset in range(0, len(data_bytes), width):
        chunk = data_bytes[offset:offset + width]
        hex_part = " ".join(f"{b:02X}" for b in chunk)
        ascii_part = "".join(chr(b) if 32 <= b <= 126 else "." for b in chunk)
        lines.append(f"{offset:04X} | {hex_part:<{width*3}} | {ascii_part}")
    return "\n".join(lines)

def decode_trailer_hash(trailer_bytes):
    # عكس إزاحة +0x30 لاستخراج بصمة 128-bit Hex
    try:
        unshifted = "".join(f"{(b - 0x30):x}" for b in trailer_bytes)
        if len(unshifted) == 32 and all(c in "0123456789abcdef" for c in unshifted):
            return unshifted.upper()
    except Exception:
        pass
    return None

def analyze_header_patterns(header_bytes):
    print("\n[1. تحليل الترويسة (Header - 24 بايت)]:")
    print(f"  -> نص CP1256 الخام : {header_bytes.decode('cp1256', errors='replace')}")
    
    # اختبار الإزاحات البسيطة (Caesar / Byte Shift) للبحث عن أرقام أو أحرف عربية واضحة
    interesting_shifts = []
    for shift in range(-32, 33):
        if shift == 0:
            continue
        shifted = bytes((b + shift) & 0xFF for b in header_bytes)
        # البحث عن تتابع أرقام (مثل تواريخ أو أرقام وطنية)
        digits = sum(1 for b in shifted if 48 <= b <= 57)
        if digits >= 6:
            interesting_shifts.append((f"Shift {shift:+d}", shifted.decode('cp1256', errors='replace')))

    # اختبار مفتاح XOR أحادي البايت
    for key in range(1, 256):
        xored = bytes(b ^ key for b in header_bytes)
        digits = sum(1 for b in xored if 48 <= b <= 57)
        if digits >= 6:
            interesting_shifts.append((f"XOR 0x{key:02X}", xored.decode('cp1256', errors='replace')))

    if interesting_shifts:
        print("  -> أنماط فك تشفير محتملة للترويسة (تحتوي على أرقام):")
        for method, res in interesting_shifts[:8]:
            print(f"     * [{method}]: {res}")
    else:
        print("  -> لم يتم العثور على إزاحة أحادية بسيطة؛ الترويسة تستخدم مفتاحاً متعدد البايتات.")

def analyze_binary_block(raw_bytes):
    length = len(raw_bytes)
    entropy = calculate_entropy(raw_bytes)
    most_common_byte, most_common_count = Counter(raw_bytes).most_common(1)[0]

    print("\n================ التحليل الأمني للكتلة المشفرة ================")
    print(f"الطول الكلي: {length} بايت ({length * 8} بت)")
    print(f"درجة العشوائية (Entropy): {entropy:.2f} / 8.00")
    print(f"أكثر بايت تكراراً: 0x{most_common_byte:02X} ('{bytes([most_common_byte]).decode('cp1256', errors='replace')}') - تكرر {most_common_count} مرة")

    # فحص الضغط Zlib
    try:
        decompressed = zlib.decompress(raw_bytes)
        print(f"الحالة: بيانات مضغوطة (Zlib) -> تم فك الضغط ({len(decompressed)} بايت):")
        print(decompressed.decode('cp1256', errors='replace'))
        return
    except Exception:
        pass

    # تقسيم الكتلة إذا كانت تطابق البنية القياسية (Header 24B + Body + Trailer 32B)
    if length > 56:
        header = raw_bytes[:24]
        body = raw_bytes[24:-32]
        trailer = raw_bytes[-32:]

        analyze_header_patterns(header)

        print(f"\n[2. جسم البيانات المشفرة (Body - {len(body)} بايت)]:")
        body_cp1256 = body.decode('cp1256', errors='replace')
        print(f"  -> معاينة النص المشفر (CP1256): {body_cp1256[:80]}...")
        
        # تحليل توزيع المحارف في الجسم
        ascii_count = sum(1 for b in body if 32 <= b <= 126)
        arabic_count = sum(1 for b in body if 192 <= b <= 255)
        print(f"  -> التركيبة: {ascii_count} محرف ASCII/رموز | {arabic_count} محرف عربي (CP1256)")

        print(f"\n[3. ذيل التحقق (Trailer - 32 بايت)]:")
        print(f"  -> النص الخام : {trailer.decode('ascii', errors='replace')}")
        decoded_hash = decode_trailer_hash(trailer)
        if decoded_hash:
            print(f"  -> البصمة المفكوكة (128-bit MD5/MAC): {decoded_hash}")
        else:
            print("  -> لم يتطابق الذيل مع نمط الإزاحة القياسي.")

    # عرض تفصيلي بصيغة Hex & ASCII لكامل الكتلة
    print("\n[عارض Hex & ASCII التفصيلي]:")
    print("Offset | Hex Bytes                                        | ASCII")
    print("-" * 78)
    print(hex_ascii_dump(raw_bytes))
    print("-" * 78)

def find_barcode_rois(img):
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    gradX = cv2.Sobel(gray, ddepth=cv2.CV_32F, dx=1, dy=0, ksize=-1)
    gradY = cv2.Sobel(gray, ddepth=cv2.CV_32F, dx=0, dy=1, ksize=-1)
    gradient = cv2.convertScaleAbs(cv2.subtract(gradX, gradY))

    blurred = cv2.blur(gradient, (15, 15))
    _, thresh = cv2.threshold(blurred, 180, 255, cv2.THRESH_BINARY)

    kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (45, 15))
    closed = cv2.morphologyEx(thresh, cv2.MORPH_CLOSE, kernel)
    closed = cv2.erode(closed, None, iterations=4)
    closed = cv2.dilate(closed, None, iterations=4)

    contours, _ = cv2.findContours(closed, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    rois = []
    h_img, w_img = img.shape[:2]

    for c in sorted(contours, key=cv2.contourArea, reverse=True)[:5]:
        x, y, w, h = cv2.boundingRect(c)
        if w > 150 and h > 40:
            pad_x, pad_y = int(w * 0.15), int(h * 0.25)
            rois.append(img[max(0, y - pad_y):min(h_img, y + h + pad_y), max(0, x - pad_x):min(w_img, x + w + pad_x)])

    return rois

def try_read_crop(crop):
    gray = cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY) if len(crop.shape) == 3 else crop
    bordered = cv2.copyMakeBorder(gray, 40, 40, 40, 40, cv2.BORDER_CONSTANT, value=255)
    
    denoised = cv2.medianBlur(bordered, 3)
    _, otsu = cv2.threshold(denoised, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
    enhanced = cv2.createCLAHE(clipLimit=3.0, tileGridSize=(8, 8)).apply(denoised)

    candidates = [bordered, otsu, enhanced]
    if bordered.shape[1] > 1800:
        scale = 1400.0 / bordered.shape[1]
        resized = cv2.resize(enhanced, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)
        _, resized_otsu = cv2.threshold(resized, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
        candidates.extend([resized, resized_otsu])

    for cand in candidates:
        for angle in [0, -1.5, 1.5, -3.0, 3.0]:
            if angle != 0:
                h, w = cand.shape[:2]
                M = cv2.getRotationMatrix2D((w//2, h//2), angle, 1.0)
                test_img = cv2.warpAffine(cand, M, (w, h), borderMode=cv2.BORDER_CONSTANT, borderValue=255)
            else:
                test_img = cand

            res = zxingcpp.read_barcodes(test_img, try_rotate=True, try_downscale=False, try_invert=True, try_denoise=True)
            if res:
                return res
    return []

def process_barcode_result(res):
    raw_bytes = res.bytes if hasattr(res, 'bytes') and res.bytes else res.text.encode('latin1', errors='ignore')
    print(f"\n[تمت القراءة بنجاح] النوع: {res.format.name} | الحجم الكلي: {len(raw_bytes)} بايت")

    if res.format.name == "PDF417" and b"#" in raw_bytes:
        parts = raw_bytes.split(b"#")
        if len(parts) >= 7:
            print("\n--- البيانات العربية المستخرجة ---")
            labels = ["الاسم", "الكنية", "اسم الأب", "اسم الأم", "محل وتاريخ الولادة", "الرقم الوطني"]
            for label, val in zip(labels, parts[:6]):
                print(f"{label}: {val.decode('cp1256', errors='replace').strip()}")
            print("---------------------------------")
            
            signature_block = b"#".join(parts[6:])
            if signature_block:
                analyze_binary_block(signature_block)
            return

    try:
        text_utf8 = raw_bytes.decode('utf-8')
        print(f"\nالمحتوى النصي:\n{text_utf8}")
    except UnicodeDecodeError:
        print("\nالمحتوى يحتوي على بيانات ثنائية غير نصية.")
    analyze_binary_block(raw_bytes)

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("الاستخدام: python3 scanner.py <مسار_الصورة>")
        sys.exit(1)

    img = cv2.imread(sys.argv[1])
    if img is None:
        print(f"خطأ: تعذر فتح الصورة {sys.argv[1]}")
        sys.exit(1)

    h, w = img.shape[:2]
    print(f"جاري فحص الصورة ({w}x{h})...")

    results = []
    for roi in find_barcode_rois(img):
        results = try_read_crop(roi)
        if results:
            break

    if not results:
        for y_start in [0, h//4, h//2, 3*h//5]:
            results = try_read_crop(img[y_start:min(h, y_start + h//3), 0:w])
            if results:
                break

    if not results:
        print("لم يتم العثور على باركود مقروء.")
    else:
        for res in results:
            process_barcode_result(res)

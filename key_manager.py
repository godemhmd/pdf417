import os

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
FILES_DIR = os.path.join(BASE_DIR, "files")
KEY_PATH = os.path.join(FILES_DIR, "secret.key")

def generate_key():
    os.makedirs(FILES_DIR, exist_ok=True)
    key = os.urandom(32)
    with open(KEY_PATH, "wb") as f:
        f.write(key)
    print(f"[+] تم إنشاء مفتاح التشفير بنجاح في: {KEY_PATH}")
    return key

def load_key():
    if not os.path.exists(KEY_PATH):
        raise FileNotFoundError(
            "[-] لم يتم العثور على مفتاح التشفير! يرجى إنشاء مفتاح جديد أولاً عبر تشغيل: python3 key_manager.py"
        )
    with open(KEY_PATH, "rb") as f:
        return f.read()

if __name__ == "__main__":
    generate_key()

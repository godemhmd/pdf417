import os

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
FILES_DIR = os.path.join(BASE_DIR, "files")
KEY_PATH = os.path.join(FILES_DIR, "secret.key")

def load_key():
    os.makedirs(FILES_DIR, exist_ok=True)
    if not os.path.exists(KEY_PATH):
        key = os.urandom(32)
        with open(KEY_PATH, "wb") as f:
            f.write(key)
        print(f"[+] تم توليد مفتاح تشفير جديد تلقائياً في: {KEY_PATH}")
    with open(KEY_PATH, "rb") as f:
        return f.read()

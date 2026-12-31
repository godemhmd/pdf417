import os, sys, json, base64, tempfile, webbrowser, subprocess
from http.server import HTTPServer, BaseHTTPRequestHandler

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(BASE_DIR, "py_libs"))

from key_manager import generate_key, KEY_PATH
from generator import generate_barcode_image, OUTPUT_DIR
from scanner import scan_and_decrypt

class Handler(BaseHTTPRequestHandler):
    def send_file(self, name, ctype):
        with open(os.path.join(BASE_DIR, name), "rb") as f:
            data = f.read()
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def send_json(self, data, code=200):
        raw = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self):
        if self.path in ("/", "/index.html"):
            self.send_file("index.html", "text/html; charset=utf-8")
        elif self.path.startswith("/ui.js"):
            self.send_file("ui.js", "application/javascript; charset=utf-8")
        elif self.path == "/api/state":
            sp = os.path.join(BASE_DIR, "files", "workspace_state.json")
            self.send_json(json.load(open(sp, encoding="utf-8")) if os.path.exists(sp) else {})
        elif self.path == "/api/status":
            self.send_json({"has_key": os.path.exists(KEY_PATH)})
        else:
            self.send_error(404)

    def do_POST(self):
        length = int(self.headers.get("Content-Length", 0))
        body = json.loads(self.rfile.read(length).decode("utf-8") or "{}")
        try:
            if self.path == "/api/state":
                os.makedirs(os.path.join(BASE_DIR, "files"), exist_ok=True)
                with open(os.path.join(BASE_DIR, "files", "workspace_state.json"), "w", encoding="utf-8") as f:
                    json.dump(body, f, ensure_ascii=False)
                self.send_json({"ok": True})
            elif self.path == "/api/key":
                generate_key()
                self.send_json({"ok": True, "msg": "تم توليد المفتاح بنجاح"})
            elif self.path == "/api/open-output":
                os.makedirs(OUTPUT_DIR, exist_ok=True)
                subprocess.Popen(["xdg-open", OUTPUT_DIR])
                self.send_json({"ok": True, "msg": "تم فتح مجلد الباركودات: " + OUTPUT_DIR})
            elif self.path == "/api/gen":
                p = generate_barcode_image(body["fields"], body["secret"], body.get("file") or "barcode_out.png")
                with open(p, "rb") as f:
                    b64 = base64.b64encode(f.read()).decode("ascii")
                self.send_json({"ok": True, "path": p, "file": os.path.basename(p), "img": "data:image/png;base64," + b64})
            elif self.path == "/api/scan":
                raw = base64.b64decode(body["img"].split(",", 1)[-1])
                with tempfile.NamedTemporaryFile(delete=False, suffix=".png") as t:
                    t.write(raw)
                    tp = t.name
                try:
                    pub, sec = scan_and_decrypt(tp)
                finally:
                    if os.path.exists(tp): os.remove(tp)
                self.send_json({"ok": True, "pub": pub, "sec": sec})
        except Exception as e:
            self.send_json({"ok": False, "err": str(e)}, 400)

    def log_message(self, *args): pass

if __name__ == "__main__":
    os.makedirs(OUTPUT_DIR, exist_ok=True)
    srv = HTTPServer(("127.0.0.1", 8765), Handler)
    print("[+] http://127.0.0.1:8765")
    webbrowser.open("http://127.0.0.1:8765")
    srv.serve_forever()

"""JCGG Attendance - runs on the RESTAURANT PC (the one on the same Wi-Fi as the staff phones).

  Setup.bat                      once: helpers, connection code, Wi-Fi name, the two QR codes, start with Windows
  py jcgg_attendance.py check    shows what this PC sees on the Wi-Fi right now
  py jcgg_attendance.py qr       makes the QR page again
  pyw jcgg_attendance.py         the background program (Windows starts it)

Every minute it looks which linked staff phones answer on the Wi-Fi. Away up to 15 minutes is ignored; longer = out, at the minute last seen;
back = in again. The page behind the attendance QR is served by this PC, so it opens only inside the Wi-Fi: link the phone once with the
staff code, then a selfie at first in and final out. The day is kept on this PC and copied to Google Drive; JCGG Suite reads it there.
A phone that is off is never marked absent, and minutes when this PC was off are noted, never counted against anybody."""
from __future__ import annotations
import base64, html, http.server, ipaddress, json, os, re, socket, subprocess, sys, threading, time, traceback, urllib.request
from datetime import datetime, timedelta
from pathlib import Path

VER = "1"
HERE = Path(__file__).resolve().parent
DATA = Path(os.environ.get("JCGG_ATT_DATA") or HERE / "data")
PORT = int(os.environ.get("JCGG_ATT_PORT") or 8788)
AWAY = 15            # minutes
CUT = 4 * 60         # the staff day ends at 4 AM (night shift, late closing)
KEEP = 45            # days kept on this PC
WIN = os.name == "nt"
LOCK = threading.RLock()


def log(t):
    try:
        (DATA / "logs").mkdir(parents=True, exist_ok=True)
        with open(DATA / "logs" / f"{datetime.now():%Y-%m-%d}.log", "a", encoding="utf-8") as f:
            f.write(f"{datetime.now():%H:%M:%S} {t}\n")
    except OSError:
        pass


def jload(p, d):
    try:
        return json.loads(Path(p).read_text(encoding="utf-8"))
    except Exception:
        return d


def jsave(p, d):
    p = Path(p)
    p.parent.mkdir(parents=True, exist_ok=True)
    t = p.with_suffix(".tmp")
    t.write_text(json.dumps(d, ensure_ascii=False), encoding="utf-8")
    os.replace(t, p)


def day_of(dt):
    return (dt - timedelta(minutes=CUT)).strftime("%Y-%m-%d")


def minute(dt, day):
    """Minutes since midnight of the staff day; after midnight it goes on past 24:00."""
    return int((dt - datetime.strptime(day, "%Y-%m-%d")).total_seconds() // 60)


def hm(m):
    return f"{m // 60 % 24:02d}:{m % 60:02d}"


# ------------------------------------------------------------------ who is on the Wi-Fi
def my_ip():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("8.8.8.8", 53))
        return s.getsockname()[0]
    except OSError:
        return ""
    finally:
        s.close()


def table_api():
    """Windows' own list of neighbours: {ip: (mac, state)}; state 5 = answered just now."""
    import ctypes
    from ctypes import wintypes as w

    class Row(ctypes.Structure):
        _fields_ = [("addr", ctypes.c_ubyte * 28), ("ifi", w.ULONG), ("luid", ctypes.c_uint64), ("mac", ctypes.c_ubyte * 32),
                    ("maclen", w.ULONG), ("state", ctypes.c_int), ("flags", ctypes.c_ubyte * 4), ("ms", w.ULONG)]
    lib = ctypes.WinDLL("iphlpapi")
    ptr = ctypes.c_void_p()
    if lib.GetIpNetTable2(2, ctypes.byref(ptr)):
        raise OSError("GetIpNetTable2")
    try:
        n = ctypes.cast(ptr, ctypes.POINTER(w.ULONG))[0]
        rows = ctypes.cast(ptr.value + 8, ctypes.POINTER(Row))
        return {".".join(map(str, rows[i].addr[4:8])): (":".join(f"{b:02x}" for b in rows[i].mac[:6]), rows[i].state) for i in range(n) if rows[i].maclen == 6}
    finally:
        lib.FreeMibTable(ptr)


STATES = {"Reachable": 5, "Stale": 4, "Delay": 3, "Probe": 2, "Permanent": 6}


def table_ps():
    r = subprocess.run(["powershell", "-NoProfile", "-Command", "Get-NetNeighbor -AddressFamily IPv4 | ForEach-Object { $_.IPAddress+' '+$_.LinkLayerAddress+' '+$_.State }"],
                       capture_output=True, text=True, timeout=40, creationflags=0x08000000 if WIN else 0)
    out = {}
    for x in r.stdout.split("\n"):
        p = x.split()
        if len(p) == 3 and re.fullmatch(r"([0-9A-Fa-f]{2}-){5}[0-9A-Fa-f]{2}", p[1]):
            out[p[0]] = (p[1].replace("-", ":").lower(), STATES.get(p[2], 0))
    return out


def table():
    f = os.environ.get("JCGG_ATT_FAKE")                 # tests only
    if f:
        return {k: tuple(v) for k, v in jload(f, {}).items()}
    try:
        return table_api()
    except Exception as e:
        log(f"list of neighbours by the second way: {e}")
        return table_ps()


BAD = {"00:00:00:00:00:00", "ff:ff:ff:ff:ff:ff"}


def present(ip):
    """MACs of every device that answers now. A tiny packet to each address of the Wi-Fi makes Windows ask 'who is there?'."""
    seen = {}
    fake = bool(os.environ.get("JCGG_ATT_FAKE"))
    if ip and not fake:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.setblocking(False)
        for h in ipaddress.ip_network(ip + "/24", strict=False).hosts():
            try:
                s.sendto(b"\0", (str(h), 9))
            except OSError:
                pass
            time.sleep(0.004)
        s.close()
    for pause in ((0,) if fake else (2, 4, 5)):         # sleeping phones answer late
        time.sleep(pause)
        for i, (m, st) in table().items():
            if st == 5 and m not in BAD and not m.startswith(("01:00:5e", "33:33")):
                seen[i] = m
    return seen


# ------------------------------------------------------------------ the book of the day
class Book:
    def __init__(self):
        self.st = jload(DATA / "state.json", {})        # tick, day, miss, req, ph
        self.staff = jload(DATA / "staff.json", {"staff": [], "links": {}})
        self.day = self.st.get("day") or day_of(datetime.now())
        self.d = self.load(self.day)
        self.miss = self.st.get("miss", {})
        self.req = self.st.get("req", {})
        self.dirty = True

    def load(self, day):
        return jload(DATA / "days" / f"{day}.json", {"d": day, "p": {}, "gaps": []})

    def photos(self, day=None):
        return jload(DATA / "photos" / f"{day or self.day}.json", {})

    def save(self):
        jsave(DATA / "days" / f"{self.day}.json", self.d)
        jsave(DATA / "state.json", {"tick": self.st.get("tick"), "day": self.day, "miss": self.miss, "req": self.req})

    def who(self, mac):
        sid = self.staff.get("links", {}).get(mac)
        p = next((s for s in self.staff.get("staff", []) if s["i"] == sid), None) if sid else None
        return p if p and not (p.get("x") and p["x"] < self.day) else None

    def rec(self, sid):
        return self.d["p"].setdefault(sid, {"s": [], "l": None, "ph": []})

    def roll(self, now):
        day = day_of(now)
        if day == self.day:
            return False
        for r in self.d["p"].values():                  # still open at 4 AM: ends when last seen
            if r["s"] and r["s"][-1][1] is None:
                r["s"][-1][1] = r["l"]
        self.d["done"] = 1
        self.save()
        old = self.day
        self.day, self.d, self.miss = day, self.load(day), {}
        self.dirty = True
        for p in list((DATA / "days").glob("*.json")) + list((DATA / "photos").glob("*.json")) + list((DATA / "logs").glob("*.log")):
            if p.stem < (now - timedelta(days=KEEP)).strftime("%Y-%m-%d"):
                p.unlink(missing_ok=True)
        return old

    def tick(self, now, macs):
        """One look at the Wi-Fi."""
        with LOCK:
            rolled = self.roll(now)
            m = minute(now, self.day)
            last = self.st.get("tick")
            gone = (now - datetime.fromisoformat(last)).total_seconds() / 60 if last else 0
            if gone > 5 and not rolled and last and day_of(datetime.fromisoformat(last)) == self.day:
                self.d["gaps"].append([minute(datetime.fromisoformat(last), self.day), m])
            step = min(max(gone, 0), 3) if last else 1  # minutes when this PC was off count for nobody
            here = {p["i"] for p in map(self.who, set(macs)) if p}
            for sid in here:
                r = self.rec(sid)
                if not r["s"] or r["s"][-1][1] is not None:
                    r["s"].append([m, None])
                    self.dirty = True
                r["l"] = m
                self.miss[sid] = 0
            for sid, r in self.d["p"].items():
                if sid in here or not r["s"] or r["s"][-1][1] is not None:
                    continue
                self.miss[sid] = self.miss.get(sid, 0) + step
                if self.miss[sid] > AWAY:
                    r["s"][-1][1] = r["l"]
                    self.dirty = True
            self.st["tick"] = now.isoformat(timespec="seconds")
            self.d["at"] = m
            self.save()
            return rolled

    def ask(self, mac, code):
        with LOCK:
            if mac not in self.req and len(self.req) >= 30:
                return False
            self.req[mac] = {"code": code, "at": datetime.now().isoformat(timespec="minutes")}
            self.dirty = True
            self.save()
            return True

    def punch(self, p, kind, img, now):
        with LOCK:
            self.roll(now)
            m = minute(now, self.day)
            r = self.rec(p["i"])
            if not r["s"] or r["s"][-1][1] is not None:
                r["s"].append([m, None])
            r["l"] = m
            self.miss[p["i"]] = 0
            r["ph"] = [x for x in r["ph"] if x[1] != kind or (kind == "in" and x[1] == "in")]
            if not (kind == "in" and any(x[1] == "in" for x in r["ph"])):     # the first In of the day stands, the last Out counts
                r["ph"].append([m, kind])
                ph = self.photos()
                ph[p["i"] + "|" + kind] = img
                jsave(DATA / "photos" / f"{self.day}.json", ph)
            self.dirty = True
            self.save()
            return m

    def take_staff(self, s):
        with LOCK:
            if s and s.get("v") != self.staff.get("v"):
                self.staff = s
                jsave(DATA / "staff.json", s)
                for m in list(self.req):
                    if m in s.get("links", {}):
                        self.req.pop(m)
                self.dirty = True


# ------------------------------------------------------------------ Google Drive (through the owner's own Apps Script)
def conf():
    return jload(DATA / "conf.json", {})


def post(c, d, timeout=60):
    r = urllib.request.Request(c["u"], json.dumps({"k": c["k"], **d}, ensure_ascii=False).encode(), {"Content-Type": "text/plain;charset=utf-8", "User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(r, timeout=timeout) as f:
        j = json.loads(f.read().decode("utf-8"))
    if j.get("err"):
        raise RuntimeError("Google part says: " + j["err"])
    return j


class Sync:
    """Sends a change within a minute, a sign of life every 10 minutes; without internet it keeps everything here and sends it later."""
    def __init__(self, book):
        self.b, self.last, self.sent_ph, self.old, self.bad = book, 0, None, set(), 0

    def once(self, ip, force=False):
        b = self.b
        c = conf()
        if not c.get("u"):
            return
        if not (force or b.dirty or self.old or time.time() - self.last > 600):
            return
        with LOCK:
            day, d = b.day, json.loads(json.dumps(b.d))
            st = {"at": int(time.time() * 1000), "ip": ip, "ver": VER, "req": dict(b.req)}
            ph = b.photos()
            b.dirty = False
        try:
            for o in sorted(self.old):                  # days that closed, or that could not be sent
                post(c, {"op": "day", "d": o, "data": b.load(o), "photos": b.photos(o)})
                self.old.discard(o)
            sig = json.dumps(sorted((k, len(v)) for k, v in ph.items())) + day
            j = post(c, {"op": "day", "d": day, "data": d, "st": st, "have": b.staff.get("v"), **({"photos": ph} if ph and sig != self.sent_ph else {})})
            self.sent_ph, self.last, self.bad = sig, time.time(), 0
            b.take_staff(j.get("staff"))
        except Exception as e:
            b.dirty = True
            if self.bad in (0, 30):
                log(f"not sent, kept here: {type(e).__name__} {str(e)[:140]}")
            self.bad += 1


# ------------------------------------------------------------------ the page on the phone
CSS = """*{box-sizing:border-box}body{margin:0;background:#f4f1ea;font:17px system-ui,Segoe UI,Arial;color:#14213d;text-align:center;padding:18px}
.c{background:#fff;border-radius:18px;padding:20px 16px;max-width:420px;margin:0 auto 14px;box-shadow:0 2px 10px #0002}h1{font-size:23px;margin:0 0 4px}
.b{display:block;width:100%;padding:17px;margin:12px 0 0;border:0;border-radius:14px;font-size:19px;font-weight:700;color:#fff;background:#15803d}.o{background:#b45309}
input[type=text]{width:100%;padding:14px;font-size:24px;text-align:center;border:2px solid #cbd5e1;border-radius:12px}small{color:#5b6472}table{width:100%;border-collapse:collapse}td{padding:7px;border-top:1px solid #e5e7eb;font-size:18px}
.t{font-size:15px;color:#5b6472;margin:2px 0}"""
JS = """function pick(k){var f=document.getElementById('f');f.onchange=function(){var x=f.files[0];if(!x)return;var i=new Image();i.onload=function(){var s=Math.min(1,260/Math.max(i.width,i.height)),c=document.createElement('canvas');
c.width=i.width*s;c.height=i.height*s;c.getContext('2d').drawImage(i,0,0,c.width,c.height);say('Saving...');fetch('/punch',{method:'POST',body:JSON.stringify({k:k,img:c.toDataURL('image/jpeg',.6)})}).then(function(r){return r.json()}).then(function(j){if(j.ok)location.replace('/?ok='+k);else say(j.err)}).catch(function(){say('Not saved. Are you on the restaurant Wi-Fi?')})};
i.onerror=function(){say('Photo could not be read')};i.src=URL.createObjectURL(x)};f.value='';f.click()}function say(t){document.getElementById('m').textContent=t}"""


def page(body):
    return f"<!doctype html><html lang=en><meta charset=utf-8><meta name=viewport content='width=device-width,initial-scale=1'><title>JCGG Attendance</title><style>{CSS}</style><body>{body}<script>{JS}</script></body></html>"


def home(b, mac, ok=""):
    p = b.who(mac) if mac else None
    if not p:
        w = b.req.get(mac)
        refused = mac in b.staff.get("links", {})
        if w and not refused:
            return page(f"<div class=c><h1>Request Sent</h1><p>Staff code <b>{html.escape(w['code'])}</b></p><p>Waiting for the owner's approval.</p><p class=t>मालिक की मंज़ूरी का इंतज़ार है</p><p class=t>মালিকের অনুমোদনের অপেক্ষায়</p></div>")
        return page("<div class=c><h1>JCGG Attendance</h1><p>Link this phone once. Type your staff code number (JCGG-<b>043</b>).</p><p class=t>अपना स्टाफ कोड नंबर लिखें</p><p class=t>আপনার স্টাফ কোড নম্বর লিখুন</p>"
                    "<form method=post action=/link><input type=text name=code inputmode=numeric maxlength=3 pattern='[0-9]{1,3}' required autocomplete=off><button class=b>Link My Phone</button></form>"
                    "<p><small>This page sees only that your phone is on the restaurant Wi-Fi. It does not follow you outside.</small></p></div>")
    r = b.d["p"].get(p["i"], {"s": [], "ph": []})
    f = lambda k: next((hm(x[0]) for x in r["ph"] if x[1] == k), None)
    a, z = f("in"), f("out")
    t = "".join(f"<tr><td>{hm(i)}</td><td>{hm(o) if o is not None else 'Here Now'}</td></tr>" for i, o in r["s"])
    note = {"in": "In marked ✓", "out": "Out marked ✓"}.get(ok, "")
    return page(f"<div class=c><h1>{html.escape(p['n'])}</h1><small>{html.escape(p.get('c', ''))} · {datetime.now():%d %b %Y}</small>"
                f"<p id=m style='font-weight:700;color:#15803d;min-height:22px'>{note}</p><input id=f type=file accept='image/*' capture=user hidden>"
                + (f"<p>First In <b>{a}</b></p>" if a else "<button class=b onclick=\"pick('in')\">📷 Selfie &amp; Mark In</button>")
                + f"<button class='b o' onclick=\"pick('out')\">📷 Selfie &amp; Final Out{' · ' + z if z else ''}</button>"
                "<p class=t>आने पर In, छुट्टी के समय Final Out</p><p class=t>আসার সময় In, ছুটির সময় Final Out</p></div>"
                + (f"<div class=c><table><tr><td><b>In</b></td><td><b>Out</b></td></tr>{t}</table></div>" if t else ""))


def serve(b, stop=None):
    fake = bool(os.environ.get("JCGG_ATT_FAKE"))

    class H(http.server.BaseHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def mac(self):
            ip = self.headers.get("X-Test-Ip") if fake else self.client_address[0]
            for _ in range(3):
                m = table().get(ip)
                if m:
                    return m[0]
                if fake:
                    break
                time.sleep(0.4)
            return ""

        def send(self, s, code=200, kind="text/html"):
            x = s.encode()
            self.send_response(code)
            for k, v in (("Content-Type", kind + ";charset=utf-8"), ("Content-Length", str(len(x))), ("Cache-Control", "no-store"), ("X-Frame-Options", "DENY")):
                self.send_header(k, v)
            self.end_headers()
            self.wfile.write(x)

        def near(self):
            a = ipaddress.ip_address(self.client_address[0])
            return a.is_private or a.is_loopback

        def do_GET(self):
            if not self.near() or self.path.split("?")[0] != "/":
                return self.send("", 404)
            m = self.mac()
            if not m:
                return self.send(page("<div class=c><h1>JCGG Attendance</h1><p>The program is running on this PC.</p></div>" if self.client_address[0] in ("127.0.0.1", my_ip()) and not fake
                                      else "<div class=c><h1>Please Join The Restaurant Wi-Fi</h1><p>Switch mobile data off, join the Wi-Fi with the first QR code, then scan again.</p></div>"))
            q = re.search(r"[?&]ok=(in|out)\b", self.path)
            self.send(home(b, m, q.group(1) if q else ""))

        def do_POST(self):
            n = int(self.headers.get("Content-Length") or 0)
            og, ho = self.headers.get("Origin"), self.headers.get("Host")
            if not self.near() or n > 300_000 or (og and og != "null" and og.split("//")[-1] != ho):
                return self.send("", 403)
            raw = self.rfile.read(n).decode("utf-8", "replace")
            m = self.mac()
            if self.path == "/link":
                c = re.search(r"code=(\d{1,3})\b", raw)
                if m and c and not b.who(m) and b.ask(m, c.group(1).zfill(3)):
                    self.send_response(303)
                    self.send_header("Location", "/")
                    self.send_header("Content-Length", "0")
                    return self.end_headers()
                return self.send(page("<div class=c><p>Not possible. Ask the owner.</p></div>"), 400)
            if self.path == "/punch":
                p = b.who(m) if m else None
                try:
                    j = json.loads(raw)
                    img = str(j.get("img", ""))
                    good = j.get("k") in ("in", "out") and re.fullmatch(r"data:image/jpeg;base64,[A-Za-z0-9+/=]{200,120000}", img)
                except ValueError:
                    good = False
                if not p or not good:
                    return self.send(json.dumps({"err": "This phone is not linked" if not p else "Photo not received, try again"}), 400, "application/json")
                b.punch(p, j["k"], img, datetime.now())
                return self.send('{"ok":1}', kind="application/json")
            self.send("", 404)

    s = http.server.ThreadingHTTPServer(("0.0.0.0", PORT), H)
    s.daemon_threads = True
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s


# ------------------------------------------------------------------ set-up
def qr_svg(t):
    import segno
    return segno.make(t, error="m", micro=False).svg_inline(border=3, omitsize=True)


def wifi_text(name, pw):
    e = lambda s: re.sub(r'([\\;,:"])', r"\\\1", s)
    return f"WIFI:T:{'WPA' if pw else 'nopass'};S:{e(name)};{'P:' + e(pw) + ';' if pw else ''};"


def qr_page(ip, wifi=None):
    """A4 page for the staff area. The Wi-Fi password is only inside the picture; it is not saved anywhere else."""
    f = DATA / "Staff_QR.html"
    old = f.read_text(encoding="utf-8") if f.exists() else ""
    w = qr_svg(wifi_text(*wifi)) if wifi else (re.search(r"<!--w-->(.*?)<!--/w-->", old, re.S) or [None, ""])[1]
    name = html.escape(wifi[0]) if wifi else (re.search(r"<!--n-->(.*?)<!--/n-->", old, re.S) or [None, ""])[1]
    card = lambda c, t, s, d: f'<div style="border:3px solid {c};border-radius:18px;padding:10px 14px;margin:0 0 12px"><h2 style="margin:0;color:{c};font-size:25px">{t}</h2>{s}<p style="margin:2px 0;font-size:16px">{d}</p></div>'
    DATA.mkdir(parents=True, exist_ok=True)
    f.write_text('<!doctype html><meta charset="utf-8"><title>Staff Attendance QR</title><style>@page{size:A4;margin:10mm}body{font:16px Segoe UI,Arial;text-align:center;max-width:180mm;margin:auto}svg{height:88mm;width:auto}</style>'
                 "<h1 style='margin:4px 0 10px'>Joshi's Corner · Staff Attendance</h1>"
                 + (card("#0077b6", "1. Join The Wi-Fi", f"<!--w-->{w}<!--/w-->", f"<b><!--n-->{name}<!--/n--></b><br>पहले वाई-फ़ाई जोड़ें · প্রথমে ওয়াই-ফাই যুক্ত করুন") if w else "")
                 + card("#15803d", "2. Mark Attendance", qr_svg(f"http://{ip}:{PORT}/"), "Scan at first In and at Final Out<br>आने पर और छुट्टी के समय स्कैन करें · আসার সময় ও ছুটির সময় স্ক্যান করুন"), encoding="utf-8")
    return f


def setup():
    c = conf()
    print("\n1. CONNECTION CODE\n   JCGG Suite > Staff & Payroll > Attendance > Wi-Fi Attendance > Set Up > Copy Code\n")
    while not c.get("u") or input("   Already connected. Press Enter to keep it, or type c to change: ").strip().lower() == "c":
        try:
            t = input("   Paste the code here (right-click) and press Enter: ").strip()
            j = json.loads(base64.urlsafe_b64decode(t + "=" * (-len(t) % 4)))
            n = {"u": j["u"], "k": j["k"]}
            assert n["u"].startswith("https://script.google.com/macros/s/")
            post(n, {"op": "hello"})
            c = n
            jsave(DATA / "conf.json", c)
            print("   OK, connected to Google Drive.")
            break
        except Exception as e:
            print(f"   Not working: {str(e)[:120] or 'that is not the code'}. Copy the whole code again.")
    ip = my_ip()
    print(f"\n2. WI-FI QR   (this PC is {ip or 'NOT ON A NETWORK'})")
    name = input("   Wi-Fi name, exactly as the phones show it (Enter = keep / leave out): ").strip()
    wifi = (name, input("   Wi-Fi password: ").strip()) if name else None
    f = qr_page(ip, wifi)
    c["ip"] = ip
    jsave(DATA / "conf.json", c)
    if WIN:
        os.startfile(str(f))
    print("\n   The QR page is open: print it and put it where staff come in.")


def check():
    ip = my_ip()
    print(f"This PC: {ip or 'no network'}. Looking for 12 seconds...")
    s = present(ip)
    b = Book()
    for i, m in sorted(s.items(), key=lambda x: [int(n) for n in x[0].split(".")]):
        p = b.who(m)
        print(f"  {i:15}  {m[:8]}:..  {p['n'] if p else ''}")
    print(f"{len(s)} devices answered." + ("" if len(s) > 1 else "\nOnly the router answered. If phones are on this Wi-Fi, the router keeps devices apart ('AP / client isolation'): switch that off, or use the main Wi-Fi, not the guest one."))
    try:
        print("Google Drive:", "OK" if post(conf(), {"op": "hello"}).get("ok") else "?")
    except Exception as e:
        print("Google Drive: NOT connected.", str(e)[:120])


def run():
    b = Book()
    try:
        srv = serve(b)
    except OSError:
        return                                          # already running
    if WIN:
        import ctypes
        ctypes.windll.kernel32.SetThreadExecutionState(0x80000001)      # the PC does not go to sleep while this runs
    y = Sync(b)
    log(f"started, version {VER}")
    while True:
        t0 = time.time()
        try:
            ip = my_ip()
            c = conf()
            if ip and c.get("ip") and ip != c["ip"]:    # the router gave this PC another number: the attendance QR changes
                log(f"address changed {c['ip']} -> {ip}")
                qr_page(ip)
                b.d["ipnew"] = ip
                c["ip"] = ip
                jsave(DATA / "conf.json", c)
            if ip:
                old = b.tick(datetime.now(), present(ip).values())
                if old:
                    y.old.add(old)
            y.once(ip)
        except Exception:
            log("ERROR " + traceback.format_exc()[-900:])
        time.sleep(max(5, 60 - (time.time() - t0)))


if __name__ == "__main__":
    a = sys.argv[1] if len(sys.argv) > 1 else ""
    if a == "setup":
        setup()
    elif a == "check":
        check()
    elif a == "qr":
        qr_page(my_ip())
        print(DATA / "Staff_QR.html")
    elif a:
        print(__doc__)
    else:
        run()

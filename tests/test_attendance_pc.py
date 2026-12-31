"""Restaurant PC attendance: a made-up day minute by minute. Run: python3 tests/test_attendance_pc.py"""
import importlib.util, json, os, sys, tempfile
from datetime import datetime, timedelta
from pathlib import Path
T = Path(tempfile.mkdtemp()); os.environ["JCGG_ATT_DATA"] = str(T); os.environ["JCGG_ATT_FAKE"] = str(T / "net.json")
sys.dont_write_bytecode = True
sp = importlib.util.spec_from_file_location("a", Path(__file__).parent.parent / "attendance/pc/jcgg_attendance.py"); a = importlib.util.module_from_spec(sp); sp.loader.exec_module(a)
A, B, C = "aa:00:00:00:00:01", "aa:00:00:00:00:02", "aa:00:00:00:00:03"
a.jsave(T / "staff.json", {"v": "1", "staff": [{"i": "s1", "c": "T-011", "n": "Asha"}, {"i": "s2", "c": "T-012", "n": "Bimal", "x": "2026-12-30"}], "links": {A: "s1", B: "s2"}})
b = a.Book(); b.day = "2026-12-31"; b.d = b.load(b.day)
def go(f, t, macs, skip=()):
    d = datetime(2026, 12, 31)
    for m in range(f, t):
        if any(x <= m < y for x, y in skip): continue
        b.tick(d + timedelta(minutes=m), macs(m) if callable(macs) else macs)
H = lambda h, m=0: h * 60 + m
S = lambda: b.d["p"].get("s1", {}).get("s")
go(H(5, 50), H(6, 0), []); assert S() is None
go(H(6), H(9), lambda m: [] if H(7) <= m < H(7, 9) else [A]); assert S() == [[H(6), None]], S()              # 9 min: ignored
go(H(9), H(9, 40), []); assert S() == [[H(6), H(8, 59)]], S()                                                   # out at the minute last seen
go(H(9, 40), H(11, 30), [A, B, C]); assert S()[-1] == [H(9, 40), None]; assert "s2" not in b.d["p"]             # left staff and strangers: nothing
go(H(11, 30), H(17, 30), []); go(H(17, 30), H(24, 20), [A], skip=[(H(19), H(20))])                              # PC off for an hour while she worked
assert S()[-1] == [H(17, 30), None] and b.d["gaps"] == [[H(18, 59), H(20)]], (S(), b.d["gaps"])
go(H(24, 20), H(28, 5), []); d = json.loads((T / "days/2026-12-31.json").read_text())
assert d["p"]["s1"]["s"] == [[360, 539], [580, 689], [1050, 1459]] and d["done"] == 1, d                          # after midnight = 24:19
assert b.day == "2027-01-01" and b.d["p"] == {}
b.st["tick"] = "2027-01-01T06:00:00"; b.tick(datetime(2027, 1, 1, 6, 1), [A]); b.st["tick"] = "2027-01-01T06:01:00"
b.tick(datetime(2027, 1, 1, 9, 0), []); assert S()[-1][1] is None                                               # PC back after 3 h, phone away: not out at once
for i in range(1, 11): b.tick(datetime(2027, 1, 1, 9, i), [])
assert S()[-1] == [361, 361], S()
b2 = a.Book(); assert b2.d == b.d and b2.miss == b.miss                                                         # restart keeps all
assert a.wifi_text('Jo;s', 'a:b"c') == 'WIFI:T:WPA;S:Jo\\;s;P:a\\:b\\"c;;'
D = "dd:00:00:00:00:04"; b.ask(D, "044"); t = datetime.now(); m0 = a.minute(t, b.day)                                        # scanned, waiting: time counts from the scan
b.tick(t + timedelta(minutes=5), [D]); assert b.d["p"]["m:" + D]["s"] == [[m0, None]]
b.take_staff({"v": "2", "staff": [{"i": "s4", "c": "T-044", "n": "Dev"}], "links": {D: "s4"}}); assert b.d["p"]["s4"]["s"] == [[m0, None]] and "m:" + D not in b.d["p"] and D not in b.req
b.ask(C, "001"); b.take_staff({"v": "3", "staff": [], "links": {C: ""}}); assert "m:" + C not in b.d["p"]                          # refused: nothing stays
from urllib.parse import quote
for v, w in {"JCGG-003": "003", "jcgg-3": "003", "003": "003", "JCGG-011-B": "011", "jcgg 043": "043", " 7 ": "007", "ABC": "", "0034": "", "": "", "JCGG-": ""}.items(): assert a.code_of("code=" + quote(v)) == w, v
E = "ee:00:00:00:00:05"; b.ask(E, "003", "10.0.0.5", 3); assert b.req[E]["same"] == 3 and "also" not in b.req[E]
b.ask(E, "003"); assert "also" not in b.req[E]; b.ask(E, "011"); assert b.req[E]["also"] == ["003"]                               # two people behind one address
print("attendance PC: all passed")

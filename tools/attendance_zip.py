"""Packs attendance/pc into the download for the restaurant PC. Run after any change there."""
import zipfile
from pathlib import Path
d = Path(__file__).resolve().parent.parent / "attendance"
with zipfile.ZipFile(d / "JCGG_Attendance_PC.zip", "w", zipfile.ZIP_DEFLATED) as z:
    for f in sorted((d / "pc").iterdir()):
        if f.is_file(): z.writestr(zipfile.ZipInfo("JCGG-Attendance/" + f.name, (2026, 12, 31, 1, 0, 0)), f.read_bytes(), zipfile.ZIP_DEFLATED)
print("packed")

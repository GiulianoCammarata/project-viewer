#!/usr/bin/env python3
"""Builds the release ZIPs in dist/ (Project Viewer 2.0.0, 14/12/2026):
  ProjectViewer-<ver>-windows-x64.zip : "Project Viewer.exe" + project_viewer.py + web + python (portable, nothing to install)
  ProjectViewer-<ver>-macos.zip       : "Project Viewer.command" + project_viewer.py + web (uses the Mac's python3)
Needs: desktop/python (tools/prepare_python_windows.py) and zig for the launcher (pip install ziglang).
Usage: python tools/build_release.py"""
import os, re, shutil, subprocess, sys, zipfile
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DESK = os.path.join(R, "desktop")
VER = re.search(r'VERSIONE = "([^"]+)"', open(os.path.join(DESK, "project_viewer.py"), encoding="utf-8").read()).group(1)
DIST = os.path.join(R, "dist"); os.makedirs(DIST, exist_ok=True)
exe = os.path.join(DESK, "Project Viewer.exe")
L = os.path.join(DESK, "launcher")
subprocess.check_call([sys.executable, "-m", "ziglang", "cc", "-target", "x86_64-windows-gnu", "-Os", "-s", "-municode",
                       "-Wl,--subsystem,windows", "-o", exe, os.path.join(L, "lancia.c"), os.path.join(L, "lancia.rc"),
                       "-luser32", "-lkernel32"], cwd=L)
for f in os.listdir(DESK):
    if f.endswith((".pdb", ".lib")): os.remove(os.path.join(DESK, f))
def aggiungi(z, src, arc):
    if os.path.isdir(src):
        for d, dirs, fs in os.walk(src):
            dirs[:] = [x for x in dirs if x not in ("__pycache__", "sorgenti")]
            for f in fs:
                p = os.path.join(d, f); z.write(p, os.path.join(arc, os.path.relpath(p, src)))
    else:
        z.write(src, arc)
base = "Project Viewer"
comuni = [("project_viewer.py", "project_viewer.py"), ("web", "web")]
docs = [(os.path.join(R, "LICENSE"), "LICENSE.txt"), (os.path.join(R, "THIRD_PARTY_NOTICES.md"), "THIRD_PARTY_NOTICES.md"),
        (os.path.join(R, "desktop", "LEGGIMI_README.txt"), "LEGGIMI_README.txt")]
w = os.path.join(DIST, f"ProjectViewer-{VER}-windows-x64.zip")
with zipfile.ZipFile(w, "w", zipfile.ZIP_DEFLATED) as z:
    for a, b in comuni + [("python", "python"), ("Project Viewer.exe", "Project Viewer.exe")]:
        aggiungi(z, os.path.join(DESK, a), os.path.join(base, b))
    for a, b in docs: aggiungi(z, a, os.path.join(base, b))
m = os.path.join(DIST, f"ProjectViewer-{VER}-macos.zip")
with zipfile.ZipFile(m, "w", zipfile.ZIP_DEFLATED) as z:
    for a, b in comuni: aggiungi(z, os.path.join(DESK, a), os.path.join(base, b))
    info = zipfile.ZipInfo(os.path.join(base, "Project Viewer.command"))
    info.external_attr = 0o100755 << 16; info.compress_type = zipfile.ZIP_DEFLATED
    z.writestr(info, open(os.path.join(DESK, "mac", "Project Viewer.command"), "rb").read())
    for a, b in docs: aggiungi(z, a, os.path.join(base, b))
for p in (w, m): print(p, round(os.path.getsize(p) / 1e6, 1), "MB")

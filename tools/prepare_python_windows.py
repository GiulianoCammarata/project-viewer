#!/usr/bin/env python3
"""Prepares desktop/python = portable Python for Windows x64, so users do not need to install anything
(Project Viewer 2.0.0, 14/12/2026). Source: the official NuGet package "python" (python.org builds).
Usage: python tools/prepare_python_windows.py [version]      (default 3.15.3)"""
import io, os, shutil, sys, urllib.request, zipfile
VER = sys.argv[1] if len(sys.argv) > 1 else "3.15.3"
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(R, "desktop", "python")
url = f"https://api.nuget.org/v3-flatcontainer/python/{VER}/python.{VER}.nupkg"
print("download", url)
pkg = zipfile.ZipFile(io.BytesIO(urllib.request.urlopen(url).read()))
shutil.rmtree(OUT, ignore_errors=True); os.makedirs(os.path.join(OUT, "DLLs"))
tag = "".join(VER.split(".")[:2])
SALTA_LIB = ("test/", "idlelib/", "tkinter/", "turtledemo/", "ensurepip/", "site-packages/", "lib2to3/tests/", "__pycache__/")
SALTA_DLL = ("_tkinter", "tcl", "tk", "_test", "xxlimited", "_ctypes_test", "py.ico", "pyc.ico", "pyd.ico")
stdlib = zipfile.ZipFile(os.path.join(OUT, f"python{tag}.zip"), "w", zipfile.ZIP_DEFLATED)
for n in pkg.namelist():
    if not n.startswith("tools/") or n.endswith("/"):
        continue
    rel = n[len("tools/"):]
    if rel.startswith("Lib/"):
        sub = rel[4:]
        if sub.endswith(".py") and not any(s in sub for s in SALTA_LIB):
            stdlib.writestr(sub, pkg.read(n))
    elif rel.startswith("DLLs/"):
        if not os.path.basename(rel).lower().startswith(SALTA_DLL):
            open(os.path.join(OUT, rel), "wb").write(pkg.read(n))
    elif "/" not in rel and rel.lower().endswith((".exe", ".dll")) or rel == "LICENSE.txt":
        open(os.path.join(OUT, "LICENSE_Python.txt" if rel == "LICENSE.txt" else rel), "wb").write(pkg.read(n))
stdlib.close()
open(os.path.join(OUT, f"python{tag}._pth"), "w", newline="").write(f"python{tag}.zip\r\nDLLs\r\n.\r\n")
print("ok:", OUT, sorted(os.listdir(OUT)))

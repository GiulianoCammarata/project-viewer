#!/usr/bin/env python3
"""Updates docs/sw.js: list of files to cache for offline use + cache version = hash of their content
(Project Viewer 2.0.0, 14/12/2026). Run it after every change to the web app:  python tools/update_sw.py"""
import hashlib, json, os, re
R = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "docs")
ESCLUSI = {"sw.js", "README.md", ".nojekyll", "404.html"}
files, h = [], hashlib.sha256()
for d, dirs, fs in os.walk(R):
    dirs[:] = sorted(x for x in dirs if not x.startswith(".") and x != "sorgenti")
    for f in sorted(fs):
        rel = os.path.relpath(os.path.join(d, f), R).replace(os.sep, "/")
        if f in ESCLUSI or f.startswith(".") or f.upper().startswith("LICENSE") or rel.startswith("screenshots/"):
            continue
        files.append(rel); h.update(rel.encode()); h.update(open(os.path.join(d, f), "rb").read())
p = os.path.join(R, "sw.js"); t = open(p, encoding="utf-8").read()
t = re.sub(r"const VERSIONE = '[^']*';", "const VERSIONE = 'pv-%s';" % h.hexdigest()[:10], t)
t = re.sub(r"const FILE = \[[^\]]*\];", "const FILE = " + json.dumps(sorted(files), indent=0) + ";", t, flags=re.S)
open(p, "w", encoding="utf-8").write(t)
print(len(files), "files, cache", h.hexdigest()[:10])

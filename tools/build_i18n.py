#!/usr/bin/env python3
"""Builds desktop/web/i18n.js and docs/i18n.js from i18n/i18n_engine.js + i18n/en.py (Project Viewer 2.0.0, 14/12/2026).
To add or fix a translation: edit i18n/en.py, then run  python tools/build_i18n.py"""
import json, os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ns = {}
exec(open(os.path.join(R, "i18n", "en.py"), encoding="utf-8").read(), ns)
motore = open(os.path.join(R, "i18n", "i18n_engine.js"), encoding="utf-8").read()
diz = json.dumps(ns["EN"], ensure_ascii=False, indent=0, sort_keys=True)
rx = "[\n" + ",\n".join("[new RegExp(%s), %s]" % (json.dumps(a, ensure_ascii=False), json.dumps(b, ensure_ascii=False)) for a, b in ns["RX"]) + "\n]"
js = motore.replace("/*DIZIONARIO*/{}", diz).replace("/*REGOLE*/[]", rx)
for d in ("desktop/web", "docs"):
    open(os.path.join(R, d, "i18n.js"), "w", encoding="utf-8").write(js)
print("i18n.js:", len(ns["EN"]), "strings,", len(ns["RX"]), "rules")

#!/usr/bin/env python3
"""Builds the bilingual user manual page aiuto.html (PVM - Project Viewer & Organizer 2.3.0, 15/12/2026).
Source: manual/MANUALE.it.md and manual/MANUAL.en.md. Update them with every new version, then run
    python tools/build_manual.py
Output: desktop/web/aiuto.html and docs/aiuto.html (opened by the ? button and by F1).
Only the Python standard library is used: a small Markdown subset (headings, paragraphs, lists, tables, **bold**, *italic*, `code`)."""
import html, os, re, sys

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def inline(t):
    t = html.escape(t, quote=False)
    t = re.sub(r"`([^`]+)`", r"<code>\1</code>", t)
    t = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", t)
    t = re.sub(r"(?<![\w*])\*(?!\s)(.+?)(?<!\s)\*(?![\w*])", r"<i>\1</i>", t)
    return t


def md(testo, lingua):
    out, toc, lista, par, tab = [], [], [], [], []
    stack = []                                   # tipi di lista aperte ('ul'/'ol') per livello di rientro

    def chiudi_par():
        if par:
            out.append("<p>" + inline(" ".join(par)) + "</p>"); par.clear()

    def chiudi_liste(livello=-1):
        while len(stack) > livello + 1:
            out.append("</li></%s>" % stack.pop())

    def chiudi_tab():
        if tab:
            righe = [r for r in tab if not re.match(r"^\|[\s:|-]+\|$", r)]
            celle = [[c.strip() for c in r.strip("|").split("|")] for r in righe]
            out.append("<table><thead><tr>" + "".join("<th>%s</th>" % inline(c) for c in celle[0]) + "</tr></thead><tbody>" +
                       "".join("<tr>" + "".join("<td>%s</td>" % inline(c) for c in r) + "</tr>" for r in celle[1:]) + "</tbody></table>")
            tab.clear()

    for riga in testo.splitlines():
        m_h = re.match(r"^(#{1,4})\s+(.*)$", riga)
        m_l = re.match(r"^(\s*)([-*]|\d+\.)\s+(.*)$", riga)
        if riga.startswith("|"):
            chiudi_par(); chiudi_liste(); tab.append(riga.strip()); continue
        chiudi_tab()
        if m_h:
            chiudi_par(); chiudi_liste()
            liv, tit = len(m_h.group(1)), m_h.group(2)
            ident = lingua + "-" + re.sub(r"[^a-z0-9]+", "-", tit.lower()).strip("-")
            if liv == 2:
                toc.append((ident, tit))
            out.append('<h%d id="%s">%s</h%d>' % (liv, ident, inline(tit), liv))
        elif m_l:
            chiudi_par()
            livello = len(m_l.group(1)) // 2
            tipo = "ol" if m_l.group(2)[0].isdigit() else "ul"
            if len(stack) == livello + 1:
                out.append("</li><li>")
            elif len(stack) < livello + 1:
                while len(stack) < livello + 1:
                    out.append("<%s><li>" % tipo); stack.append(tipo)
            else:
                chiudi_liste(livello); out.append("</li><li>")
            out.append(inline(m_l.group(3)))
        elif not riga.strip():
            chiudi_par(); chiudi_liste()
        else:
            if stack:
                out.append(" " + inline(riga.strip()))
            else:
                par.append(riga.strip())
    chiudi_par(); chiudi_liste(); chiudi_tab()
    indice = "<nav><ol>" + "".join('<li><a href="#%s">%s</a></li>' % (i, inline(re.sub(r"^\d+\.\s*", "", t))) for i, t in toc) + "</ol></nav>"
    corpo = "\n".join(out)
    corpo = corpo.replace("</h1>", "</h1>\n" + indice, 1)
    return corpo


PAGINA = """<!DOCTYPE html>
<html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>PVM · Project Viewer &amp; Organizer · Manuale / Manual</title>
<!-- Generato da tools/build_manual.py: NON modificare questo file, modificare manual/*.md -->
<style>
body{margin:0;font:15px/1.6 system-ui,"Segoe UI",Inter,sans-serif;color:#1d2a30;background:#f4f7f6}
.barra{position:sticky;top:0;background:#1f7a4d;color:#fff;display:flex;gap:10px;align-items:center;padding:8px 18px;z-index:2}
.barra b{flex:1}.barra button{border:1px solid rgba(255,255,255,.6);background:transparent;color:#fff;border-radius:7px;padding:4px 10px;font:inherit;font-size:13px;cursor:pointer}
.barra button[aria-pressed=true]{background:#fff;color:#1f7a4d}
main{max-width:920px;margin:0 auto;padding:10px 26px 60px;background:#fff;min-height:100vh;box-shadow:0 0 18px rgba(0,0,0,.05)}
h1{color:#1f5c3f;font-size:26px}h2{color:#1f5c3f;border-bottom:2px solid #d6e5dc;padding-bottom:3px;margin-top:34px}h3{color:#30533f}h4{color:#30533f;margin:18px 0 4px}
nav{background:#f3f7f5;border:1px solid #d6e5dc;border-radius:10px;padding:6px 14px;margin:14px 0}nav ol{margin:6px 0;columns:2}
table{border-collapse:collapse;margin:10px 0;width:100%}th,td{border:1px solid #d9e1e4;padding:5px 9px;text-align:left;vertical-align:top}th{background:#eef3f1}
code{background:#eef2f3;border-radius:4px;padding:1px 5px;font-size:13px}
a{color:#1f6fb2}
@media print{.barra{display:none}main{box-shadow:none;max-width:none}nav ol{columns:1}}
@media (max-width:700px){nav ol{columns:1}main{padding:6px 14px 40px}}
</style></head>
<body>
<div class="barra"><b>PVM · Project Viewer &amp; Organizer · <span data-l="it">Manuale d'uso</span><span data-l="en">User manual</span></b>
<button data-sel="it">Italiano</button><button data-sel="en">English</button><button onclick="print()" title="Stampa / Print">🖨</button></div>
<main>
<section data-l="it">
__IT__
</section>
<section data-l="en">
__EN__
</section>
</main>
<script>
(function () {
  var q = (location.hash.match(/lang=(it|en)/) || [])[1], l = q;
  if (!l) { try { l = localStorage.getItem('pv-lingua'); } catch (e) {} }
  if (!l) l = (navigator.language || 'it').slice(0, 2) === 'it' ? 'it' : 'en';
  function mostra(x) {
    document.documentElement.lang = x;
    document.querySelectorAll('[data-l]').forEach(function (e) { e.style.display = e.getAttribute('data-l') === x ? '' : 'none'; });
    document.querySelectorAll('[data-sel]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-sel') === x)); b.onclick = function () { mostra(b.getAttribute('data-sel')); }; });
  }
  mostra(l === 'en' ? 'en' : 'it');
})();
</script>
</body></html>
"""


def main():
    it = open(os.path.join(R, "manual", "MANUALE.it.md"), encoding="utf-8").read()
    en = open(os.path.join(R, "manual", "MANUAL.en.md"), encoding="utf-8").read()
    pagina = PAGINA.replace("__IT__", md(it, "it")).replace("__EN__", md(en, "en"))
    dest = [os.path.join(R, "desktop", "web", "aiuto.html"), os.path.join(R, "docs", "aiuto.html")] + sys.argv[1:]
    for p in dest:
        open(p, "w", encoding="utf-8").write(pagina)
        print("scritto", p)


if __name__ == "__main__":
    main()

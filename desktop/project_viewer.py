#!/usr/bin/env python3
"""PROJECT VIEWER 2.0.0 (14/12/2026) - offline viewer for project folders. License: GPL-3.0-or-later.

Local server bound ONLY to 127.0.0.1 (not reachable from the network). It shows the tree of a project folder in its
own app window (Edge/Chrome in app mode) and displays the files: PDF, IFC 3D, DWG/DXF, DOC/DOCX, XLS/XLSX/CSV,
PPT/PPTX, TXT, images, DGN (V7, with GDAL).
READ ONLY: the program never writes into the project folder. Conversions (Word/Excel/PowerPoint -> PDF, DGN -> DXF)
work on a temporary COPY and keep the result in a cache in %LOCALAPPDATA%\\ProjectViewer
(macOS: ~/Library/Application Support/ProjectViewer, Linux: ~/.local/share/ProjectViewer).

Usage: "Project Viewer.exe" (Windows), "Project Viewer.command" (macOS) or  python project_viewer.py [folder]
Python 3.8+ standard library only. No Internet connection needed.
Environment variables: PV_PORTA (first port, default 8790), PV_RIAPRI_ULTIMA=1 (reopen the last project),
PV_NASCONDI (folder names to hide, separated by ";", "*" allowed, e.g. "OLD*;_ARCHIVE*").

Il codice è commentato in italiano (lingua del progetto originale); l'interfaccia è in italiano e inglese.
"""
import stat
import re
import glob, hashlib, http.server, json, mimetypes, os, shutil, socket, subprocess, sys, tempfile, threading
import time, urllib.error, urllib.parse, urllib.request, webbrowser

VERSIONE = "2.3.2"
DATA_VERSIONE = "18/12/2026"
HERE = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.join(HERE, "web")
WIN = os.name == "nt"
MAC = sys.platform == "darwin"
BASE_DATI = os.path.join(os.environ.get("LOCALAPPDATA") or (os.path.expanduser("~/Library/Application Support") if MAC
                                                          else os.path.expanduser("~/.local/share")), "ProjectViewer")


def pacchetto_msix():
    """2.3.2: nome della famiglia del pacchetto se il programma gira installato dal Microsoft Store (MSIX), altrimenti ''."""
    if not WIN:
        return ""
    try:
        import ctypes
        n = ctypes.c_uint32(0)
        k32 = ctypes.windll.kernel32
        if k32.GetCurrentPackageFamilyName(ctypes.byref(n), None) != 122:      # 122 = buffer insufficiente: c'è un pacchetto
            return ""
        buf = ctypes.create_unicode_buffer(n.value + 1)
        return buf.value if k32.GetCurrentPackageFamilyName(ctypes.byref(n), buf) == 0 else ""
    except Exception:
        return ""


PACCHETTO = pacchetto_msix()
if PACCHETTO and os.environ.get("LOCALAPPDATA"):
    # Installato dallo Store: le scritture in AppData sarebbero deviate in una copia privata che Office, Edge e gli altri
    # programmi esterni non vedono. Si scrive direttamente nel percorso reale del pacchetto (tolto alla disinstallazione).
    BASE_DATI = os.path.join(os.environ["LOCALAPPDATA"], "Packages", PACCHETTO, "LocalCache", "Local", "ProjectViewer")
    _tmp = os.path.join(BASE_DATI, "tmp")
    os.makedirs(_tmp, exist_ok=True)
    os.environ["TEMP"] = os.environ["TMP"] = tempfile.tempdir = _tmp
CACHE = os.path.join(BASE_DATI, "cache")
CONFIG = os.path.join(BASE_DATI, "config.json")
ESCLUDI_DIR = {".git", "__pycache__", "node_modules", ".dropbox.cache", "$RECYCLE.BIN", "System Volume Information"}
MAX_VOCI = 150000
NASCONDI = [s.strip().upper() for s in os.environ.get("PV_NASCONDI", "").split(";") if s.strip()]


def archivio(nome):
    """Cartelle da non mostrare (es. archivi di revisioni superate): elenco in PV_NASCONDI, separato da ';', con * e ?."""
    import fnmatch
    n = nome.upper()
    return any(fnmatch.fnmatchcase(n, m) for m in NASCONDI)
STAMPA = os.path.join(CACHE, "stampa")
os.makedirs(STAMPA, exist_ok=True)
for _f in glob.glob(os.path.join(STAMPA, "*")):          # copie di stampa più vecchie di un giorno
    try:
        if time.time() - os.path.getmtime(_f) > 86400:
            os.remove(_f)
    except OSError:
        pass

STATO = {"radice": None, "recenti": []}
BLOCCO = threading.Lock()
MIME_EXTRA = {".wasm": "application/wasm", ".js": "text/javascript", ".mjs": "text/javascript", ".ifc": "application/octet-stream",
              ".dwg": "application/octet-stream", ".dxf": "application/octet-stream", ".dgn": "application/octet-stream",
              ".ttf": "font/ttf", ".json": "application/json", ".csv": "text/plain; charset=utf-8", ".md": "text/plain; charset=utf-8",
              ".pdf": "application/pdf", ".svg": "image/svg+xml", ".webp": "image/webp"}


# ------------------------------------------------------------------ configurazione
def carica_config():
    try:
        with open(CONFIG, encoding="utf-8") as f:
            c = json.load(f)
        STATO["recenti"] = [p for p in c.get("recenti", []) if isinstance(p, str)][:12]
        r = c.get("radice")                     # 1.6.1: all'avvio senza cartella si CHIEDE sempre (l'ultima resta tra le recenti)
        if os.environ.get("PV_RIAPRI_ULTIMA") == "1" and r and os.path.isdir(r):
            STATO["radice"] = os.path.abspath(r)
    except Exception:
        pass


def salva_config():
    try:
        with open(CONFIG, "w", encoding="utf-8") as f:
            json.dump({"radice": STATO["radice"], "recenti": STATO["recenti"]}, f, ensure_ascii=False, indent=1)
    except Exception as e:
        print("Configurazione non salvata:", e)


def imposta_radice(p):
    p = os.path.abspath(os.path.expanduser(p.strip().strip('"')))
    if not os.path.isdir(p):
        raise ValueError(f"Cartella inesistente: {p}")
    STATO["radice"] = p
    STATO["recenti"] = [p] + [r for r in STATO["recenti"] if os.path.normcase(r) != os.path.normcase(p)]
    STATO["recenti"] = STATO["recenti"][:12]
    salva_config()
    return p


# ------------------------------------------------------------------ strumenti di conversione presenti sul PC
def _trova(*schemi):
    for s in schemi:
        for p in glob.glob(os.path.expandvars(s)):
            if os.path.isfile(p):
                return p
    return None


def _registro_com(progid):
    if not WIN:
        return False
    try:
        import winreg
        winreg.CloseKey(winreg.OpenKey(winreg.HKEY_CLASSES_ROOT, progid + "\\CLSID"))
        return True
    except Exception:
        return False


def rileva_strumenti_mac():
    app = lambda *n: next((os.path.join(d, x) for x in n for d in ("/Applications", os.path.expanduser("~/Applications"))
                           if os.path.isdir(os.path.join(d, x))), None)
    so = app("LibreOffice.app")
    return {
        "word": bool(app("Microsoft Word.app")),
        "excel": bool(app("Microsoft Excel.app")),
        "powerpoint": bool(app("Microsoft PowerPoint.app")),
        "keynote": bool(app("Keynote.app")),
        "soffice": shutil.which("soffice") or (os.path.join(so, "Contents", "MacOS", "soffice") if so else None),
        "textutil": shutil.which("textutil"),
        "anteprima": True,
        "oda": None, "foxit": None,
        "ogr2ogr": shutil.which("ogr2ogr") or _trova("/Applications/QGIS*.app/Contents/MacOS/bin/ogr2ogr",
                                                     "/opt/homebrew/bin/ogr2ogr", "/usr/local/bin/ogr2ogr"),
    }


def rileva_strumenti():
    if MAC:
        return rileva_strumenti_mac()
    pf = [os.environ.get("ProgramFiles", r"C:\Program Files"), os.environ.get("ProgramFiles(x86)", r"C:\Program Files (x86)")]
    s = {
        "word": _registro_com("Word.Application"),
        "excel": _registro_com("Excel.Application"),
        "powerpoint": _registro_com("PowerPoint.Application"),
        "soffice": shutil.which("soffice") or _trova(*[os.path.join(d, "LibreOffice", "program", "soffice.exe") for d in pf]),
        "oda": _trova(*[os.path.join(d, "ODA", "*", "ODAFileConverter.exe") for d in pf]),
        "foxit": _trova(*[os.path.join(d, "Foxit Software", "*", "Foxit*Reader*.exe") for d in pf],
                        *[os.path.join(d, "Foxit Software", "*", "Foxit*Editor*.exe") for d in pf],
                        *[os.path.join(d, "Foxit Software", "*", "FoxitPhantomPDF.exe") for d in pf]),
        "ogr2ogr": shutil.which("ogr2ogr") or _trova(*[os.path.join(d, "QGIS*", "bin", "ogr2ogr.exe") for d in pf],
                                                     os.path.join(sys.prefix, "Library", "bin", "ogr2ogr.exe"),
                                                     os.path.expanduser(r"~\anaconda3\Library\bin\ogr2ogr.exe")),
    }
    return s


STRUMENTI = {}


# ------------------------------------------------------------------ cartella di progetto
def percorso_sicuro(rel):
    """Percorso assoluto di un file DENTRO la radice (niente uscite con ..)."""
    if not STATO["radice"]:
        raise PermissionError("Nessuna cartella di progetto scelta")
    r = os.path.realpath(STATO["radice"])
    p = os.path.realpath(os.path.join(r, rel.replace("/", os.sep)))
    if os.path.normcase(p) != os.path.normcase(r) and not os.path.normcase(p).startswith(os.path.normcase(r) + os.sep):
        raise PermissionError("Percorso fuori dalla cartella di progetto")
    return p


def albero():
    radice = STATO["radice"]
    cartelle, files, n = [], [], 0
    t0 = time.time()
    for d, sub, fs in os.walk(radice):
        sub[:] = sorted([s for s in sub if s not in ESCLUDI_DIR and not s.startswith(".") and not s.startswith("~$") and not archivio(s)],
                        key=str.lower)
        rel = os.path.relpath(d, radice).replace(os.sep, "/")
        rel = "" if rel == "." else rel
        cartelle.append(rel)
        for fn in fs:
            if fn.startswith("~$") or fn.lower() in ("desktop.ini", "thumbs.db") or fn.startswith(".~lock"):
                continue
            try:
                st = os.stat(os.path.join(d, fn))
            except OSError:
                continue
            files.append([rel, fn, st.st_size, int(st.st_mtime)])
            n += 1
            if n >= MAX_VOCI:
                break
        if n >= MAX_VOCI:
            break
    return {"radice": radice, "nome": os.path.basename(radice.rstrip("\\/")) or radice, "cartelle": cartelle,
            "files": files, "troncato": n >= MAX_VOCI, "secondi": round(time.time() - t0, 2)}


def sfoglia(p=""):
    """1.6.3: elenco delle sottocartelle di p (sola lettura). p vuoto = punti di partenza: Dropbox, Desktop, ..., dischi."""
    home = os.path.expanduser("~")
    if not p:
        voci, visti = [], set()
        def ag(nome, q):
            if q and os.path.isdir(q) and os.path.normcase(q) not in visti:
                visti.add(os.path.normcase(q)); voci.append({"nome": nome, "p": q, "tipo": "luogo"})
        for r in STATO["recenti"][:6]:
            ag("Recente: " + os.path.basename(r.rstrip("\\/")), os.path.dirname(r.rstrip("\\/")))
        ag("Dropbox", os.path.join(home, "Dropbox"))
        try:
            for n in sorted(os.listdir(home)):
                if n.lower().startswith(("onedrive", "dropbox")) and n != "Dropbox":
                    ag(n, os.path.join(home, n))
        except OSError:
            pass
        ag("Desktop", os.path.join(home, "Desktop"))
        ag("Documenti", os.path.join(home, "Documents"))
        ag("Download", os.path.join(home, "Downloads"))
        ag("Cartella utente", home)
        if WIN:
            for L in "CDEFGHIJKLMNOPQRSTUVWXYZ":
                ag(f"Disco {L}:", f"{L}:\\")
        elif MAC:
            ag("Volumi", "/Volumes")
        else:
            ag("Radice /", "/")
        return {"p": "", "su": None, "cartelle": voci}
    p = os.path.abspath(p)
    if not os.path.isdir(p):
        raise ValueError("Cartella non trovata: " + p)
    sotto = []
    try:
        with os.scandir(p) as it:
            for e in it:
                try:
                    if e.is_dir() and not e.name.startswith((".", "$", "~")) and e.name not in ESCLUDI_DIR:
                        sotto.append({"nome": e.name, "p": e.path})
                except OSError:
                    pass
    except PermissionError:
        pass
    sotto.sort(key=lambda x: x["nome"].lower())
    su = os.path.dirname(p.rstrip("\\/")) if os.path.dirname(p.rstrip("\\/")) != p.rstrip("\\/") else ""
    if WIN and len(p) <= 3:
        su = ""
    return {"p": p, "su": su, "cartelle": sotto[:3000]}


def scegli_cartella_dialogo(iniziale=None):
    """Finestra nativa di scelta cartella (tkinter in un processo separato, così non blocca il server; Finder su Mac)."""
    if MAC:
        s = ['set p to "PROJECT VIEWER - scegli la cartella del progetto"',
             'try', 'set c to choose folder with prompt p' + (' default location (POSIX file (item 1 of argv))' if iniziale else ''),
             'return POSIX path of c', 'on error number -128', 'return ""', 'end try']
        scr = "on run argv\n" + "\n".join(s) + "\nend run"
        r = subprocess.run(["osascript", "-e", 'tell application "System Events" to activate', "-e", "delay 0.1"], capture_output=True)
        r = subprocess.run(["osascript", "-e", scr] + ([iniziale] if iniziale else []), capture_output=True, text=True, timeout=900)
        return os.path.normpath(r.stdout.strip()) if r.stdout.strip() else None
    codice = ("import sys,tkinter as tk,tkinter.filedialog as fd\n"
              "r=tk.Tk();r.withdraw();r.attributes('-topmost',True);r.update()\n"
              "p=fd.askdirectory(parent=r,initialdir=sys.argv[1] or None,title='PROJECT VIEWER - scegli la cartella del progetto',mustexist=True)\n"
              "sys.stdout.write(p or '')\n")
    if WIN:                                  # 1.5: senza tkinter (Python portatile incluso) -> finestra di Windows via PowerShell
        try:
            import importlib.util
            senza_tk = importlib.util.find_spec("tkinter") is None
        except Exception:
            senza_tk = True
        if senza_tk:
            env = dict(os.environ, PV_INIZ=iniziale or "")
            r = subprocess.run(["powershell", "-STA", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", PS_CARTELLA],
                               capture_output=True, timeout=900, env=env, creationflags=0x08000000)
            p = r.stdout.decode("utf-8", "replace").strip().lstrip("\ufeff")
            return os.path.normpath(p) if p else None
    exe = sys.executable
    if WIN and exe.lower().endswith("python.exe") and os.path.exists(exe[:-10] + "pythonw.exe"):
        exe = exe[:-10] + "pythonw.exe"
    try:
        r = subprocess.run([exe, "-c", codice, iniziale or ""], capture_output=True, text=True, timeout=900)
        return os.path.normpath(r.stdout.strip()) if r.stdout.strip() else None
    except Exception as e:
        raise RuntimeError(f"Finestra di scelta non disponibile ({e}). Incollare il percorso nella casella.")


PS_CARTELLA = r"""[Console]::OutputEncoding=[Text.Encoding]::UTF8
Add-Type -AssemblyName System.Windows.Forms
$f=New-Object System.Windows.Forms.FolderBrowserDialog
$f.Description='PROJECT VIEWER - scegli la cartella del progetto'
try { $f.UseDescriptionForTitle=$true } catch {}
if ($env:PV_INIZ -and (Test-Path -LiteralPath $env:PV_INIZ)) { $f.SelectedPath=$env:PV_INIZ }
$t=New-Object System.Windows.Forms.Form; $t.TopMost=$true; $t.ShowInTaskbar=$false
if ($f.ShowDialog($t) -eq [System.Windows.Forms.DialogResult]::OK) { [Console]::Out.Write($f.SelectedPath) }
$t.Dispose()"""


# ------------------------------------------------------------------ conversioni (sempre su copia temporanea)
PS_WORD = r"""$ErrorActionPreference='Stop'
$a=New-Object -ComObject Word.Application; $a.Visible=$false; $a.DisplayAlerts=0
try { $a.AutomationSecurity=3 } catch {}
try { $d=$a.Documents.Open($env:PV_IN,$false,$true,$false); $d.ExportAsFixedFormat($env:PV_OUT,17); $d.Close(0) } finally { $a.Quit() }"""
PS_EXCEL = r"""$ErrorActionPreference='Stop'
$a=New-Object -ComObject Excel.Application; $a.Visible=$false; $a.DisplayAlerts=$false
try { $a.AutomationSecurity=3 } catch {}
try { $w=$a.Workbooks.Open($env:PV_IN,0,$true); $w.ExportAsFixedFormat(0,$env:PV_OUT); $w.Close($false) } finally { $a.Quit() }"""
PS_PPT = r"""$ErrorActionPreference='Stop'
$a=New-Object -ComObject PowerPoint.Application
try { $a.AutomationSecurity=3 } catch {}
try { $p=$a.Presentations.Open($env:PV_IN,-1,0,0); $p.SaveAs($env:PV_OUT,32); $p.Close() } finally { $a.Quit() }"""
# --- macOS: Office per Mac (sandbox: si lavora nella cartella del contenitore dell'app, dove può leggere e scrivere senza chiedere)
AS_MAC = {
    "word": ("com.microsoft.Word", """on run argv
tell application "Microsoft Word"
set d to open (POSIX file (item 1 of argv)) with read only
save as active document file name (item 2 of argv) file format format PDF
close active document saving no
end tell
end run"""),
    "excel": ("com.microsoft.Excel", """on run argv
tell application "Microsoft Excel"
open workbook workbook file name (item 1 of argv) with read only
save workbook as active workbook filename (item 2 of argv) file format PDF file format
close active workbook saving no
end tell
end run"""),
    "powerpoint": ("com.microsoft.Powerpoint", """on run argv
tell application "Microsoft PowerPoint"
open (POSIX file (item 1 of argv))
save active presentation in (POSIX file (item 2 of argv)) as save as PDF
close active presentation saving no
end tell
end run"""),
    "keynote": ("com.apple.iWork.Keynote", """on run argv
tell application "Keynote"
set d to open (POSIX file (item 1 of argv))
export d to (POSIX file (item 2 of argv)) as PDF
close d saving no
end tell
end run"""),
}


def _converti_mac(app, q, tmp_out):
    """Copia l'originale nel contenitore dell'app (sandbox di macOS), converte con AppleScript, riporta il PDF in tmp_out."""
    ident, scr = AS_MAC[app]
    base = os.path.expanduser(f"~/Library/Containers/{ident}/Data/tmp")
    if not os.path.isdir(base):
        base = tempfile.gettempdir()
    d = tempfile.mkdtemp(prefix="pv_", dir=base)
    try:
        q2 = os.path.join(d, os.path.basename(q)); o2 = os.path.join(d, "risultato.pdf")
        shutil.copy2(q, q2)
        r = subprocess.run(["osascript", "-e", scr, q2, o2], capture_output=True, text=True, timeout=240)
        if not os.path.exists(o2):
            raise RuntimeError(f"Conversione con {app} non riuscita: " + (r.stderr or r.stdout)[-300:])
        shutil.move(o2, tmp_out)
    finally:
        shutil.rmtree(d, ignore_errors=True)


EST_WORD = {".doc", ".docx", ".docm", ".dot", ".dotx", ".rtf", ".odt", ".wpd"}
EST_EXCEL = {".xls", ".xlsx", ".xlsm", ".xlsb", ".ods"}
EST_PPT = {".ppt", ".pptx", ".pptm", ".pps", ".ppsx", ".odp"}
IN_CORSO = {}


def chiave_cache(p, suff):
    st = os.stat(p)
    h = hashlib.sha1(f"{os.path.normcase(p)}|{st.st_size}|{int(st.st_mtime)}|{suff}".encode("utf-8")).hexdigest()[:20]
    return h + suff


def _copia_temporanea(p):
    d = tempfile.mkdtemp(prefix="pv_")
    q = os.path.join(d, "documento" + os.path.splitext(p)[1].lower())
    shutil.copy2(p, q)
    return d, q


def converti(p, verso):
    """verso: 'pdf' (Office) oppure 'dxf' (DGN). Ritorna il nome del file in cache."""
    ext = os.path.splitext(p)[1].lower()
    nome = chiave_cache(p, "." + verso)
    out = os.path.join(CACHE, nome)
    if os.path.exists(out) and os.path.getsize(out) > 0:
        return nome
    ev = IN_CORSO.setdefault(nome, threading.Lock())
    with ev:
        if os.path.exists(out) and os.path.getsize(out) > 0:
            return nome
        d, q = _copia_temporanea(p)
        tmp_out = os.path.join(d, "risultato." + verso)
        try:
            if verso == "pdf" and MAC:
                fatto, errori = False, []
                prove = (["word"] if ext in EST_WORD else ["excel"] if ext in EST_EXCEL else ["powerpoint", "keynote"] if ext in EST_PPT else [])
                for app in [a for a in prove if STRUMENTI.get(a)]:
                    try:
                        _converti_mac(app, q, tmp_out); fatto = True; break
                    except Exception as e:
                        errori.append(str(e))
                if not fatto and STRUMENTI.get("soffice"):
                    subprocess.run([STRUMENTI["soffice"], "--headless", "--norestore", "--convert-to", "pdf", "--outdir", d, q],
                                   capture_output=True, timeout=240)
                    alt = os.path.splitext(q)[0] + ".pdf"
                    if os.path.exists(alt):
                        tmp_out, fatto = alt, True
                if not fatto and ext in (".doc", ".rtf", ".odt", ".wpd", ".docx", ".dot") and STRUMENTI.get("textutil"):
                    # textutil di macOS: DOC/RTF/ODT -> DOCX, mostrato poi con l'anteprima Word del programma
                    alt = os.path.join(d, "risultato.docx")
                    subprocess.run([STRUMENTI["textutil"], "-convert", "docx", "-output", alt, q], capture_output=True, timeout=120)
                    if os.path.exists(alt):
                        nome = nome[:-4] + ".docx"; out = os.path.join(CACHE, nome)
                        shutil.move(alt, out)
                        return nome
                if not fatto:
                    raise RuntimeError("Conversione in PDF non riuscita: servono Word/Excel/PowerPoint per Mac, Keynote o LibreOffice. "
                                       + " | ".join(errori)[-400:])
            elif verso == "pdf":
                script = None
                if ext in EST_WORD and STRUMENTI.get("word"):
                    script = PS_WORD
                elif ext in EST_EXCEL and STRUMENTI.get("excel"):
                    script = PS_EXCEL
                elif ext in EST_PPT and STRUMENTI.get("powerpoint"):
                    script = PS_PPT
                if script:
                    env = dict(os.environ, PV_IN=q, PV_OUT=tmp_out)
                    r = subprocess.run(["powershell", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", script],
                                       env=env, capture_output=True, text=True, timeout=240,
                                       creationflags=0x08000000 if WIN else 0)
                    if not os.path.exists(tmp_out):
                        raise RuntimeError("Conversione Office non riuscita: " + (r.stderr or r.stdout)[-400:])
                elif STRUMENTI.get("soffice"):
                    subprocess.run([STRUMENTI["soffice"], "--headless", "--norestore", "--convert-to", "pdf", "--outdir", d, q],
                                   capture_output=True, timeout=240)
                    alt = os.path.splitext(q)[0] + ".pdf"
                    if not os.path.exists(alt):
                        raise RuntimeError("Conversione LibreOffice non riuscita")
                    tmp_out = alt
                else:
                    raise RuntimeError("Né Microsoft Office né LibreOffice disponibili per la conversione in PDF")
            elif verso == "dxf" and ext == ".dwg":          # 1.9.4: DWG -> DXF con ODA File Converter (più fedele di LibreDWG)
                oda = motori_cad().get("oda")
                if not oda:
                    raise RuntimeError("ODA File Converter non trovato")
                outd = os.path.join(d, "out"); os.makedirs(outd, exist_ok=True)
                subprocess.run([oda, d, outd, "ACAD2018", "DXF", "0", "1", "*.DWG"], capture_output=True, text=True, timeout=600,
                               creationflags=0x08000000 if WIN else 0)
                trov = glob.glob(os.path.join(outd, "*.dxf")) + glob.glob(os.path.join(outd, "*.DXF"))
                if not trov:
                    raise RuntimeError("ODA File Converter non ha prodotto il DXF")
                tmp_out = trov[0]
            elif verso == "dxf":
                if not STRUMENTI.get("ogr2ogr"):
                    raise RuntimeError("GDAL/ogr2ogr non trovato sul PC: necessario per leggere i DGN V7 (es. installando QGIS)")
                r = subprocess.run([STRUMENTI["ogr2ogr"], "-f", "DXF", tmp_out, q], capture_output=True, text=True, timeout=240,
                                   creationflags=0x08000000 if WIN else 0)
                if not os.path.exists(tmp_out):
                    raise RuntimeError("GDAL non ha letto il DGN (probabile DGN V8, non supportato): " + (r.stderr or "")[-300:])
            else:
                raise ValueError("Conversione non prevista")
            shutil.move(tmp_out, out)
        finally:
            shutil.rmtree(d, ignore_errors=True)
    return nome


# ------------------------------------------------------------------ stampa con il gestore di stampa di Windows
# Finestra "Stampa" di Windows (stampante o plotter, copie, Preferenze per formato carta e orientamento), poi:
#  - immagini (anche le viste DWG/DXF/IFC ad alta risoluzione): stampate direttamente, adattate al foglio;
#  - altri file: copia temporanea inviata alla stampante scelta con il programma registrato in Windows (verbo PrintTo:
#    Word, Excel, PowerPoint, lettore PDF, Blocco note…); per i PDF in mancanza di PrintTo si usa Foxit se presente.
PS_STAMPA = r"""$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
[System.Windows.Forms.Application]::EnableVisualStyles()
$file=$env:PV_FILE; $modo=$env:PV_MODO; $haPrintTo=$false
if ($modo -eq 'file') {
  $psi=New-Object System.Diagnostics.ProcessStartInfo($file)
  $haPrintTo = @($psi.Verbs) -contains 'printto'
  if (-not $haPrintTo -and -not $env:PV_FOXIT) { Write-Output 'NOPRINTTO'; exit 0 }
}
$doc=New-Object System.Drawing.Printing.PrintDocument
$doc.DocumentName=$env:PV_NOME
$img=$null
if ($modo -eq 'immagine') {
  $img=[System.Drawing.Image]::FromFile($file)
}
if ($env:PV_STAMPANTE) {
  $ps=New-Object System.Drawing.Printing.PrinterSettings
  $ps.PrinterName=$env:PV_STAMPANTE
  if ($env:PV_COPIE) { $ps.Copies=[int16]$env:PV_COPIE }
  if (-not $ps.IsValid) { if ($img) { $img.Dispose() }; Write-Output 'NOSTAMPANTE'; exit 0 }
} else {
$own=New-Object System.Windows.Forms.Form
$own.TopMost=$true; $own.ShowInTaskbar=$false; $own.FormBorderStyle='None'; $own.StartPosition='CenterScreen'
$own.Width=1; $own.Height=1; $own.Opacity=0
$own.Show(); $own.Activate()
$dlg=New-Object System.Windows.Forms.PrintDialog
$dlg.UseEXDialog=$true; $dlg.AllowSomePages=$false; $dlg.Document=$doc
$r=$dlg.ShowDialog($own)
$own.Close()
if ($r -ne [System.Windows.Forms.DialogResult]::OK) { if ($img) { $img.Dispose() }; Write-Output 'ANNULLATO'; exit 0 }
$ps=$dlg.PrinterSettings
}
$printer=$ps.PrinterName
if ($modo -eq 'immagine') {
  $doc.PrinterSettings=$ps
  $doc.DefaultPageSettings=$ps.DefaultPageSettings.Clone()
  $pb=$doc.DefaultPageSettings.Bounds
  if (($img.Width -gt $img.Height) -ne ($pb.Width -gt $pb.Height)) { $img.RotateFlip([System.Drawing.RotateFlipType]::Rotate90FlipNone) }
  $script:immagine=$img
  $doc.add_PrintPage({ param($s,$e)
    $m=$e.MarginBounds; $im=$script:immagine
    $h0=$m.Height-16
    $k=[Math]::Min($m.Width/$im.Width, $h0/$im.Height)
    $w=[int]($im.Width*$k); $h=[int]($im.Height*$k)
    $e.Graphics.InterpolationMode=[System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $e.Graphics.DrawImage($im, [int]($m.X+($m.Width-$w)/2), [int]($m.Y+($h0-$h)/2), $w, $h)
    $f=New-Object System.Drawing.Font('Segoe UI',7)
    $e.Graphics.DrawString(($env:PV_NOME+'  -  '+(Get-Date -Format 'dd/MM/yyyy HH:mm')+'  -  Project Viewer'), $f, [System.Drawing.Brushes]::Gray, $m.X, $m.Bottom-12)
    $e.HasMorePages=$false })
  $doc.Print(); $img.Dispose()
} else {
  $copie=[Math]::Max(1,[int]$ps.Copies)
  for ($i=0; $i -lt $copie; $i++) {
    if ($haPrintTo) { Start-Process -FilePath $file -Verb PrintTo -ArgumentList ('"'+$printer+'"') -WindowStyle Minimized }
    else { Start-Process -FilePath $env:PV_FOXIT -ArgumentList @('/t', ('"'+$file+'"'), ('"'+$printer+'"')) -WindowStyle Minimized }
    Start-Sleep -Milliseconds 800
  }
}
Write-Output ('OK|'+$printer)
"""
STAMPA_LOCK = threading.Lock()


AS_STAMPA_MAC = """on run argv
set f to POSIX file (item 1 of argv)
tell application "Preview"
activate
open f
delay 1
end tell
tell application "System Events" to tell process "Preview" to keystroke "p" using command down
end run"""


def stampa_mac(origine, nome, modo):
    """Mac: il file (o il PDF convertito, o la vista PNG) si apre in Anteprima e compare la finestra Stampa del Mac
    (stampante, copie, formato carta, orientamento). Se macOS non concede a Project Viewer di premere ⌘P in Anteprima
    (Impostazioni di Sistema > Privacy > Accessibilità), il file resta aperto in Anteprima: basta premere ⌘P."""
    ext = os.path.splitext(origine)[1].lower()
    if modo != "immagine" and ext != ".pdf":
        if ext in EST_WORD | EST_EXCEL | EST_PPT:
            pdf = os.path.join(CACHE, converti(origine, "pdf"))
            if not pdf.endswith(".pdf"):
                subprocess.Popen(["open", "-a", "TextEdit", pdf]); return {"esito": "aperto", "programma": "TextEdit"}
            origine, ext = pdf, ".pdf"
        else:
            subprocess.Popen(["open", origine]); return {"esito": "aperto", "programma": "il programma predefinito"}
    copia = os.path.join(STAMPA, "".join(c if c.isalnum() or c in "._- " else "_" for c in os.path.basename(nome))[-80:])
    if not copia.lower().endswith(ext):
        copia += ext
    shutil.copy2(origine, copia)
    r = subprocess.run(["osascript", "-e", AS_STAMPA_MAC, copia], capture_output=True, text=True, timeout=60)
    if r.returncode != 0:
        subprocess.Popen(["open", "-a", "Preview", copia])
        return {"esito": "aperto", "programma": "Anteprima"}
    return {"esito": "dialogo", "programma": "Anteprima"}


def stampa_windows(origine, nome, modo, stampante="", copie=1):
    if MAC:
        return stampa_mac(origine, nome, modo)
    """origine: file da stampare (viene copiato in cache\\stampa). Ritorna {esito, stampante} o solleva errore."""
    if not WIN:
        raise RuntimeError("Stampa con Windows disponibile solo su Windows")
    ext = os.path.splitext(origine)[1].lower()
    copia = os.path.join(STAMPA, hashlib.sha1(f"{origine}{time.time()}".encode()).hexdigest()[:12] + "_" +
                         "".join(c if c.isalnum() or c in "._- " else "_" for c in os.path.basename(nome))[-80:])
    if not copia.lower().endswith(ext):
        copia += ext
    shutil.copy2(origine, copia)
    env = dict(os.environ, PV_FILE=copia, PV_MODO=modo, PV_NOME=nome, PV_FOXIT=(STRUMENTI.get("foxit") or "") if ext == ".pdf" else "",
               PV_STAMPANTE=stampante or "", PV_COPIE=str(max(1, min(50, int(copie or 1)))) if stampante else "")
    with STAMPA_LOCK:                       # una finestra di stampa per volta
        r = subprocess.run(["powershell", "-STA", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", PS_STAMPA],
                           env=env, capture_output=True, text=True, timeout=900, creationflags=0x08000000)
    out = (r.stdout or "").strip().splitlines()
    esito = out[-1] if out else ""
    if esito.startswith("OK|"):
        return {"esito": "ok", "stampante": esito[3:]}
    if esito == "ANNULLATO":
        return {"esito": "annullato"}
    if esito == "NOSTAMPANTE":
        raise RuntimeError(f"Stampante «{stampante}» non trovata su questo computer")
    if esito == "NOPRINTTO":
        raise RuntimeError(f"In Windows nessun programma è registrato per stampare i file {ext} su una stampante scelta. "
                           "Usare «Anteprima di stampa» oppure «Apri con programma» e stampare da lì.")
    raise RuntimeError("Stampa non riuscita: " + ((r.stderr or "") + (r.stdout or ""))[-500:])


# ------------------------------------------------------------------ file firmati CAdES (.p7m): estrazione del documento
def _der(b, i):
    """Legge un elemento DER/BER: ritorna (tag, inizio_contenuto, fine_contenuto, fine_elemento)."""
    tag = b[i]; i += 1
    if tag & 0x1F == 0x1F:
        while b[i] & 0x80:
            i += 1
        i += 1
    n = b[i]; i += 1
    if n == 0x80:                      # lunghezza indefinita (BER): cerca la fine 00 00
        j = i
        while not (b[j] == 0 and b[j + 1] == 0):
            _, _, _, j = _der(b, j)
        return tag, i, j, j + 2
    if n & 0x80:
        k = n & 0x7F; n = int.from_bytes(b[i:i + k], "big"); i += k
    return tag, i, i + n, i + n


def _figli(b, a, z):
    out = []
    while a < z and not (b[a] == 0 and a + 1 < len(b) and b[a + 1] == 0):
        t, ca, cz, fine = _der(b, a)
        out.append((t, ca, cz)); a = fine
    return out


def _ottetti(b, t, a, z):
    if t == 0x04:
        return bytes(b[a:z])
    return b"".join(_ottetti(b, tt, aa, zz) for tt, aa, zz in _figli(b, a, z))   # OCTET STRING costruita


def estrai_p7m(dati):
    import base64, re
    if dati[:1] != b"\x30":
        try:
            dati = base64.b64decode(re.sub(rb"-----[^-]+-----|\s", b"", dati))
        except Exception:
            raise ValueError("File .p7m non riconosciuto")
    b = memoryview(dati)
    _, a, z, _ = _der(b, 0)                         # ContentInfo
    figli = _figli(b, a, z)
    _, a, z = figli[1]                              # [0] EXPLICIT
    _, a, z = _figli(b, a, z)[0]                    # SignedData
    sd = _figli(b, a, z)
    _, a, z = sd[2]                                 # EncapsulatedContentInfo
    eci = _figli(b, a, z)
    if len(eci) < 2:
        raise ValueError("Firma 'detached': il documento non è contenuto nel .p7m")
    _, a, z = eci[1]                                # [0] EXPLICIT eContent
    t, a2, z2 = _figli(b, a, z)[0]
    contenuto = _ottetti(b, t, a2, z2)
    cn = []
    for m in re.finditer(rb"\x06\x03\x55\x04\x03[\x0c\x13\x14\x1e](.)", dati, re.S):
        n = m.group(1)[0]; v = dati[m.end():m.end() + n]
        try:
            v = v.decode("utf-8")
        except UnicodeDecodeError:
            v = v.decode("latin1")
        if not re.search(r"\bCA\b|S\.p\.A|Certification|Qualified|TSA|Root|Time", v, re.I) and v not in cn:
            cn.append(v)
    return contenuto, cn


def converti_p7m(p):
    nome = os.path.basename(p)
    interno = nome
    while interno.lower().endswith(".p7m"):
        interno = interno[:-4]
    out_nome = chiave_cache(p, "_" + "".join(c if c.isalnum() or c in "._-" else "_" for c in interno)[-80:])
    out = os.path.join(CACHE, out_nome)
    with open(p, "rb") as f:
        dati = f.read()
    firmatari = []
    for _ in range(5):                              # p7m annidati (.p7m.p7m)
        dati, cn = estrai_p7m(dati)
        firmatari += [c for c in cn if c not in firmatari]
        if dati[:1] != b"\x30" or not nome.lower().endswith(".p7m.p7m"):
            break
    with open(out, "wb") as f:
        f.write(dati)
    return {"url": "/cache/" + out_nome + "/" + urllib.parse.quote(interno), "nome": interno, "firmatari": ", ".join(firmatari[:3])}


# ------------------------------------------------------------------ 1.8.3 archivi ZIP / 7Z / RAR / TAR: elenco, estrazione di una voce, compressione
# Lettura: ZIP con la libreria standard; 7z, rar, tar con 7-Zip (7z.exe), WinRAR (UnRAR/Rar.exe) o tar.exe di Windows (libarchive).
# Si estrae solo la voce aperta, in cache. L'archivio originale non viene mai modificato.
# Compressione della cartella visionata: il file nuovo va in Download (mai nella cartella del progetto).
EST_ARCHIVI = (".zip", ".7z", ".rar", ".tar", ".tgz", ".gz", ".tbz2", ".bz2", ".txz", ".xz")
MAX_VOCI_ARCH = 50000
_ARCH_ELENCHI = {}
LAVORI = {}


def _strumenti_archivi():
    pf = [os.environ.get("ProgramFiles", r"C:\Program Files"), os.environ.get("ProgramFiles(x86)", r"C:\Program Files (x86)"),
          os.environ.get("ProgramW6432", r"C:\Program Files")]
    s = {
        "7z": shutil.which("7z") or shutil.which("7zz") or shutil.which("7za")
              or _trova(*[os.path.join(d, "7-Zip", "7z.exe") for d in pf], "/opt/homebrew/bin/7zz", "/usr/local/bin/7zz",
                        "/Applications/Keka.app/Contents/Resources/keka7z"),
        "rar": _trova(*[os.path.join(d, "WinRAR", "Rar.exe") for d in pf]) or shutil.which("rar"),
        "unrar": _trova(*[os.path.join(d, "WinRAR", "UnRAR.exe") for d in pf]) or shutil.which("unrar"),
        "tar": (os.path.join(os.environ.get("SystemRoot", r"C:\Windows"), "System32", "tar.exe") if WIN else shutil.which("bsdtar") or shutil.which("tar")),
    }
    if s["tar"] and not os.path.isfile(s["tar"]):
        s["tar"] = None
    return s


def _esegui(cmd, timeout=600, cwd=None, binario=False):
    r = subprocess.run(cmd, capture_output=True, timeout=timeout, cwd=cwd, creationflags=0x08000000 if WIN else 0)
    if r.returncode not in (0, 1):            # 7-Zip: 1 = avvisi non gravi
        msg = (r.stderr or r.stdout or b"").decode("utf-8", "replace").strip().splitlines()
        raise RuntimeError((msg[-1] if msg else "errore") + f" (codice {r.returncode})")
    return r.stdout if binario else r.stdout.decode("utf-8", "replace")


def _nome_zip(i):
    n = i.filename
    if not (i.flag_bits & 0x800):             # nomi non UTF-8: le cartelle compresse di Windows in italiano usano cp850
        try:
            n = n.encode("cp437").decode("cp850")
        except (UnicodeEncodeError, UnicodeDecodeError):
            pass
    return n.replace("\\", "/")


def _percorso_archivio(q):
    if q.get("c"):
        p = os.path.join(CACHE, os.path.basename(q["c"]))
        if not os.path.isfile(p):
            raise FileNotFoundError("Archivio non più in cache: riaprirlo")
        return p
    return percorso_sicuro(q.get("p", ""))


def _e_tar(p):
    import tarfile
    try:
        return tarfile.is_tarfile(p)
    except Exception:
        return False


def elenco_archivio(p):
    st = os.stat(p)
    k = (os.path.normcase(p), st.st_size, int(st.st_mtime))
    if k in _ARCH_ELENCHI:
        return _ARCH_ELENCHI[k]
    voci, via, nota = [], "", ""
    import zipfile
    if zipfile.is_zipfile(p):
        via = "zip"
        with zipfile.ZipFile(p) as z:
            for i in z.infolist()[:MAX_VOCI_ARCH]:
                n = _nome_zip(i)
                try:
                    t = int(time.mktime(i.date_time + (0, 0, -1)))
                except (OverflowError, ValueError):
                    t = 0
                voci.append({"n": n.rstrip("/"), "d": i.is_dir(), "s": i.file_size, "c": i.compress_size, "t": t, "x": i.filename,
                             "k": bool(i.flag_bits & 0x1)})
    elif _e_tar(p):
        import tarfile
        via = "tarpy"
        with tarfile.open(p) as t:
            for i, m in enumerate(t):
                if i >= MAX_VOCI_ARCH:
                    break
                if m.isdir() or m.isfile():
                    voci.append({"n": m.name.rstrip("/"), "d": m.isdir(), "s": m.size, "c": 0, "t": int(m.mtime), "x": m.name, "k": False})
    else:
        S = STRUMENTI
        if S.get("7z"):
            via = "7z"
            out = _esegui([S["7z"], "l", "-slt", "-ba", "-sccUTF-8", "-p", "--", p], 300)
            cur = {}
            for riga in out.splitlines() + [""]:
                if not riga.strip():
                    if cur.get("Path"):
                        d = "D" in cur.get("Attributes", "")[:1] or cur.get("Folder") == "+"
                        t = 0
                        try:
                            t = int(time.mktime(time.strptime(cur.get("Modified", "")[:19], "%Y-%m-%d %H:%M:%S")))
                        except (ValueError, OverflowError):
                            pass
                        n = cur["Path"].replace("\\", "/")
                        voci.append({"n": n, "d": d, "s": int(cur.get("Size") or 0), "c": int(cur.get("Packed Size") or 0) if (cur.get("Packed Size") or "").isdigit() else 0,
                                     "t": t, "x": cur["Path"], "k": cur.get("Encrypted") == "+"})
                    cur = {}
                    continue
                if " = " in riga:
                    a, b = riga.split(" = ", 1)
                    cur[a.strip()] = b
            voci = voci[:MAX_VOCI_ARCH]
        elif p.lower().endswith(".rar") and S.get("unrar"):
            via = "unrar"
            out = _esegui([S["unrar"], "lb", "-scf", "--", p], 300)        # solo i nomi
            voci = [{"n": n.replace("\\", "/"), "d": False, "s": 0, "c": 0, "t": 0, "x": n} for n in out.splitlines() if n.strip()][:MAX_VOCI_ARCH]
            nota = "Elenco letto con WinRAR: dimensioni e date non disponibili."
        elif S.get("tar"):
            via = "tar"
            out = _esegui([S["tar"], "-tf", p], 300)
            voci = [{"n": n.rstrip("/"), "d": n.endswith("/"), "s": 0, "c": 0, "t": 0, "x": n} for n in out.splitlines() if n.strip()][:MAX_VOCI_ARCH]
            nota = "Elenco letto con tar di Windows: dimensioni e date non disponibili."
        else:
            raise RuntimeError("Per aprire archivi 7z e RAR serve 7-Zip (gratuito, www.7-zip.org) o WinRAR installato sul PC.")
    r = {"voci": voci, "via": via, "nota": nota, "troppe": len(voci) >= MAX_VOCI_ARCH}
    _ARCH_ELENCHI.clear() if len(_ARCH_ELENCHI) > 20 else None
    _ARCH_ELENCHI[k] = r
    return r


def estrai_voce(p, voce):
    el = elenco_archivio(p)
    v = next((x for x in el["voci"] if x["x"] == voce or x["n"] == voce), None)
    if not v or v["d"]:
        raise FileNotFoundError("Voce non trovata nell'archivio")
    nome = v["n"].split("/")[-1]
    out_nome = chiave_cache(p, "_" + hashlib.sha1(v["x"].encode("utf-8")).hexdigest()[:8] + "_" +
                            "".join(c if c.isalnum() or c in "._-" else "_" for c in nome)[-80:])
    out = os.path.join(CACHE, out_nome)
    if not os.path.isfile(out):
        tmp = out + ".tmp"
        if el["via"] == "zip":
            import zipfile
            with zipfile.ZipFile(p) as z, z.open(v["x"]) as src, open(tmp, "wb") as dst:
                shutil.copyfileobj(src, dst, 1 << 20)
        elif el["via"] == "tarpy":
            import tarfile
            with tarfile.open(p) as t, t.extractfile(v["x"]) as src, open(tmp, "wb") as dst:
                shutil.copyfileobj(src, dst, 1 << 20)
        elif el["via"] == "7z":
            dati = _esegui([STRUMENTI["7z"], "x", "-so", "-p", "-sccUTF-8", "--", p, v["x"]], 900, binario=True)
            with open(tmp, "wb") as f:
                f.write(dati)
        elif el["via"] == "unrar":
            dati = _esegui([STRUMENTI["unrar"], "p", "-inul", "-p-", "--", p, v["x"]], 900, binario=True)
            with open(tmp, "wb") as f:
                f.write(dati)
        else:
            dati = _esegui([STRUMENTI["tar"], "-xOf", p, v["x"]], 900, binario=True)
            with open(tmp, "wb") as f:
                f.write(dati)
        os.replace(tmp, out)
    return {"url": "/cache/" + out_nome + "/" + urllib.parse.quote(nome), "nome": nome, "cache": out_nome, "size": os.path.getsize(out), "t": v["t"]}


_STAMPANTI = {}


def elenco_stampanti():
    """1.9.0: {stampanti:[nomi], predefinita} (Windows: System.Drawing; Mac/Linux: lpstat)."""
    if _STAMPANTI.get("t", 0) > time.time() - 60:
        return _STAMPANTI["v"]
    v = {"stampanti": [], "predefinita": ""}
    try:
        if WIN:
            ps = ("Add-Type -AssemblyName System.Drawing; [Console]::OutputEncoding=[Text.Encoding]::UTF8; "
                  "Write-Output ('DEF|'+(New-Object System.Drawing.Printing.PrinterSettings).PrinterName); "
                  "foreach ($p in [System.Drawing.Printing.PrinterSettings]::InstalledPrinters) { Write-Output ('P|'+$p) }")
            r = subprocess.run(["powershell", "-NoProfile", "-NonInteractive", "-Command", ps], capture_output=True, timeout=30,
                               creationflags=0x08000000)
            for riga in r.stdout.decode("utf-8", "replace").splitlines():
                if riga.startswith("DEF|"):
                    v["predefinita"] = riga[4:].strip()
                elif riga.startswith("P|"):
                    v["stampanti"].append(riga[2:].strip())
        elif shutil.which("lpstat"):
            r = subprocess.run(["lpstat", "-a"], capture_output=True, text=True, timeout=15)
            v["stampanti"] = [x.split()[0] for x in r.stdout.splitlines() if x.strip()]
            r = subprocess.run(["lpstat", "-d"], capture_output=True, text=True, timeout=15)
            v["predefinita"] = r.stdout.split(":")[-1].strip() if ":" in r.stdout else ""
    except Exception:
        pass
    _STAMPANTI.update(t=time.time(), v=v)
    return v


def _nome_pulito(n, maxl=120):
    n = "".join(c if c.isalnum() or c in "._- ()&+,'" else "_" for c in os.path.basename(str(n))).strip(" .")
    return (n or "file")[:maxl]


def salva_download(dati, sotto, nome):
    """1.9.0: scrive un risultato dell'automazione in Download\\Project Viewer\\<sotto>\\<nome> (mai nella cartella del progetto).
    Se il file esiste già aggiunge (2), (3)…"""
    if len(dati) > 1024 * 1024 * 1024:
        raise ValueError("file troppo grande")
    base = os.path.join(cartella_download(), "Project Viewer")
    if sotto:
        base = os.path.join(base, _nome_pulito(sotto, 80))
    os.makedirs(base, exist_ok=True)
    nome = _nome_pulito(nome)
    rad, ext = os.path.splitext(nome)
    out, k = os.path.join(base, nome), 2
    while os.path.exists(out):
        out = os.path.join(base, f"{rad} ({k}){ext}"); k += 1
    with open(out, "wb") as h:
        h.write(dati)
    return out


# ------------------------------------------------------------------ 1.9.4 DXF -> DWG con un CAD del PC (il viewer da solo non scrive DWG)
DWG_VERSIONI = {"2018": ("ACAD2018", "2018"), "2013": ("ACAD2013", "2013"), "2010": ("ACAD2010", "2010"), "2007": ("ACAD2007", "2007"),
                "2004": ("ACAD2004", "2004"), "2000": ("ACAD2000", "2000")}


def motori_cad():
    """Programmi capaci di salvare in DWG trovati sul PC: {oda, autocad, nanocad} -> percorso dell'eseguibile."""
    out = {}
    if not WIN:
        for n in ("ODAFileConverter",):
            if shutil.which(n):
                out["oda"] = shutil.which(n)
        return out
    pf = [os.environ.get(k) for k in ("ProgramFiles", "ProgramW6432", "ProgramFiles(x86)") if os.environ.get(k)]
    def ultimo(pattern):
        tr = []
        for b in pf:
            tr += glob.glob(os.path.join(b, pattern))
        return sorted(tr)[-1] if tr else ""
    for k, pat in (("oda", r"ODA\ODAFileConverter*\ODAFileConverter.exe"), ("oda", r"ODA\*\ODAFileConverter.exe"), ("autocad", r"Autodesk\AutoCAD*\accoreconsole.exe"),
                   ("nanocad", r"Nanosoft*\nanoCAD*\nCad.exe"), ("nanocad", r"Nanosoft*\*\nCad.exe")):
        if k not in out:
            v = ultimo(pat)
            if v:
                out[k] = v
    return out


def in_download_pv(p):
    """1.9.8: percorso di un file creato dal viewer in Download\\Project Viewer (es. DXF da PDF); fuori di lì -> errore."""
    base = os.path.realpath(os.path.join(cartella_download(), "Project Viewer"))
    q = os.path.realpath(str(p))
    if not os.path.normcase(q).startswith(os.path.normcase(base) + os.sep) or not os.path.isfile(q):
        raise PermissionError("File non creato dal viewer")
    return q


def dxf_dwg(rel, motore, versione="2018", exe="", dl=""):
    """Converte un DXF del progetto in DWG su una COPIA temporanea; il DWG va in Download\\Project Viewer\\DWG.
    motore: oda | autocad | nanocad | altro (exe = percorso del programma CAD, che deve accettare uno script /b).
    1.9.8: dl = DXF già creato dal viewer in Download\\Project Viewer (PDF -> DXF -> DWG)."""
    src = in_download_pv(dl) if dl else percorso_sicuro(rel)
    if not src.lower().endswith(".dxf"):
        raise ValueError("Serve un file .dxf")
    ver = DWG_VERSIONI.get(str(versione), DWG_VERSIONI["2018"])
    trovati = motori_cad()
    prog = exe if motore == "altro" else trovati.get(motore, "")
    if not prog or not os.path.isfile(prog) or not prog.lower().endswith(".exe" if WIN else ""):
        raise RuntimeError({"oda": "ODA File Converter non trovato: scaricarlo gratis da https://www.opendesign.com/guestfiles/oda_file_converter (versione Windows) e installarlo",
                            "autocad": "AutoCAD (accoreconsole.exe) non trovato", "nanocad": "nanoCAD non trovato"}.get(motore, "Programma CAD non indicato"))
    nome = os.path.splitext(os.path.basename(src))[0]
    lavoro = tempfile.mkdtemp(prefix="pv_dwg_", dir=CACHE)
    try:
        ind, outd = os.path.join(lavoro, "in"), os.path.join(lavoro, "out")
        os.makedirs(ind); os.makedirs(outd)
        copia = os.path.join(ind, "disegno.dxf"); shutil.copy2(src, copia)
        dwg = os.path.join(outd, "disegno.dwg")
        flag = 0x08000000 if WIN else 0
        if motore == "oda":
            r = subprocess.run([prog, ind, outd, ver[0], "DWG", "0", "1", "*.DXF"], capture_output=True, text=True, timeout=600, creationflags=flag)
        else:
            scr = os.path.join(lavoro, "salva.scr")
            with open(scr, "w", encoding="mbcs" if WIN else "utf-8") as h:
                h.write(f'FILEDIA 0\n_.SAVEAS\n{ver[1]}\n"{dwg}"\n')
                if motore != "autocad":
                    h.write("_.QUIT\n_Y\n")
            if motore == "autocad":
                cmd = [prog, "/i", copia, "/s", scr, "/l", "it-IT"]
            else:
                cmd = [prog, copia, "/b", scr]
            r = subprocess.run(cmd, capture_output=True, text=True, timeout=600, creationflags=flag, cwd=lavoro)
        if not os.path.isfile(dwg):
            trov = glob.glob(os.path.join(outd, "*.dwg")) + glob.glob(os.path.join(outd, "*.DWG"))
            dwg = trov[0] if trov else ""
        if not dwg:
            raise RuntimeError("Il programma non ha prodotto il DWG. " + ((r.stdout or "") + (r.stderr or ""))[-400:].replace("\x00", ""))
        with open(dwg, "rb") as h:
            return salva_download(h.read(), "DWG", nome + ".dwg")
    finally:
        shutil.rmtree(lavoro, ignore_errors=True)


def cartella_download():
    for d in (os.path.join(os.path.expanduser("~"), "Downloads"), os.path.join(os.path.expanduser("~"), "Scaricati")):
        if os.path.isdir(d):
            return d
    d = os.path.join(BASE_DATI, "compressi")
    os.makedirs(d, exist_ok=True)
    return d


def comprimi(rel_dir, files, formato, lavoro, nome=""):
    """Comprime i file indicati (percorsi relativi alla radice, tutti dentro rel_dir) in Download.
    1.8.4: nome = nome dell'archivio (più cartelle scelte); rel_dir = loro cartella comune."""
    radice = os.path.realpath(STATO["radice"])
    base = percorso_sicuro(rel_dir) if rel_dir else radice
    nome_base = re.sub(r'[\\/:*?"<>|]+', "_", str(nome or "")).strip(" .")[:80] or os.path.basename(base.rstrip("\\/")) or "progetto"
    padre = os.path.dirname(base.rstrip("\\/"))
    dest_dir = cartella_download()
    if os.path.normcase(os.path.realpath(dest_dir)).startswith(os.path.normcase(radice) + os.sep):
        dest_dir = os.path.join(BASE_DATI, "compressi"); os.makedirs(dest_dir, exist_ok=True)
    out = os.path.join(dest_dir, f"{nome_base}_{time.strftime('%Y%m%d_%H%M')}.{formato}")
    i = 1
    while os.path.exists(out):
        i += 1
        out = os.path.join(dest_dir, f"{nome_base}_{time.strftime('%Y%m%d_%H%M')}_{i}.{formato}")
    assoluti = []
    for r in files:
        a = percorso_sicuro(r)
        if os.path.isfile(a) and (a == base or a.startswith(base.rstrip("\\/") + os.sep)):
            assoluti.append(a)
    if not assoluti:
        raise RuntimeError("Nessun file da comprimere")
    lavoro.update({"tot": len(assoluti), "fatti": 0, "out": out})
    relativi = [os.path.relpath(a, padre) for a in assoluti]
    if formato == "zip":
        import zipfile
        tmp = out + ".part"
        with zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED, allowZip64=True, compresslevel=6) as z:
            for a, r in zip(assoluti, relativi):
                if lavoro.get("annulla"):
                    break
                z.write(a, r.replace(os.sep, "/"))
                lavoro["fatti"] += 1
        if lavoro.get("annulla"):
            os.remove(tmp); raise RuntimeError("Annullato")
        os.replace(tmp, out)
    else:
        lista = os.path.join(CACHE, "lista_%d.txt" % int(time.time() * 1000))
        with open(lista, "w", encoding="utf-8") as f:
            f.write("\n".join(relativi))
        try:
            if formato == "7z" and STRUMENTI.get("7z"):
                _esegui([STRUMENTI["7z"], "a", "-t7z", "-mx=5", "-scsUTF-8", "-sccUTF-8", out, "@" + lista], 24 * 3600, cwd=padre)
            elif formato == "7z" and STRUMENTI.get("tar"):
                _esegui([STRUMENTI["tar"], "--format", "7zip", "-cf", out, "-T", lista], 24 * 3600, cwd=padre)
            elif formato == "rar" and STRUMENTI.get("rar"):
                _esegui([STRUMENTI["rar"], "a", "-m3", "-scfl", "-idq", out, "@" + lista], 24 * 3600, cwd=padre)
            else:
                raise RuntimeError({"7z": "Per creare archivi 7z serve 7-Zip (gratuito, www.7-zip.org).",
                                    "rar": "Il formato RAR è proprietario: per creare archivi RAR serve WinRAR installato sul PC."}.get(formato, "Formato non previsto"))
        finally:
            try:
                os.remove(lista)
            except OSError:
                pass
        lavoro["fatti"] = lavoro["tot"]
    lavoro["kB"] = round(os.path.getsize(out) / 1024)
    return out


def avvia_compressione(d):
    formato = d.get("formato", "zip")
    if formato not in ("zip", "7z", "rar"):
        raise ValueError("Formato non previsto")
    idl = hashlib.sha1(str(time.time()).encode()).hexdigest()[:10]
    lavoro = {"stato": "in corso", "tot": 0, "fatti": 0}
    LAVORI[idl] = lavoro

    def corri():
        try:
            lavoro["out"] = comprimi(d.get("dir", ""), list(d.get("files") or []), formato, lavoro, d.get("nome", ""))
            lavoro["stato"] = "fatto"
        except Exception as e:
            lavoro["stato"] = "errore"; lavoro["errore"] = str(e)
    threading.Thread(target=corri, daemon=True).start()
    return {"id": idl}


# ------------------------------------------------------------------ server HTTP
# ------------------------------------------------------------------ 2.1 riassunto con l'intelligenza artificiale (facoltativo)
# Tre vie: (1) gratuita: il testo preparato si incolla in claude.ai (nessun dato passa da qui);
# (2) chiave Claude API personale dell'utente, salvata SOLO su questo PC in BASE_DATI/ia.json, mai nel programma;
# (3) modello locale gratuito Ollama (http://127.0.0.1:11434), se installato.
IA_FILE = os.path.join(BASE_DATI, "ia.json")
IA_MODELLI = {"claude-opus-5-5": (4.0, 20.0), "claude-sonnet-5-5": (2.0, 10.0), "claude-haiku-5-5": (0.10, 0.50)}
URL_CONSENTITI = ("https://claude.ai/", "https://console.anthropic.com/", "https://platform.claude.com/", "https://ollama.com/",
                  "https://www.opendesign.com/guestfiles/", "https://chatgpt.com/", "https://gemini.google.com/", "https://copilot.microsoft.com/", "https://chat.mistral.ai/", "https://www.perplexity.ai/")


def ia_leggi():
    try:
        with open(IA_FILE, encoding="utf-8") as f:
            d = json.load(f)
        return d if isinstance(d, dict) else {}
    except (OSError, ValueError):
        return {}


def ia_salva(chiave, modello):
    os.makedirs(BASE_DATI, exist_ok=True)
    d = ia_leggi()
    if chiave is not None:
        chiave = chiave.strip()
        if chiave:
            d["chiave"] = chiave
        else:
            d.pop("chiave", None)
    if modello in IA_MODELLI:
        d["modello"] = modello
    with open(IA_FILE, "w", encoding="utf-8") as f:
        json.dump(d, f)
    try:
        os.chmod(IA_FILE, 0o600)
    except OSError:
        pass


def ollama_modelli():
    try:
        with urllib.request.urlopen("http://127.0.0.1:11434/api/tags", timeout=0.6) as r:
            return [m.get("name") for m in json.load(r).get("models", []) if m.get("name")]
    except Exception:
        return None


def ia_stato():
    d = ia_leggi()
    return {"chiave": bool(d.get("chiave")), "finale": (d.get("chiave") or "")[-4:], "modello": d.get("modello") or "claude-opus-5-5",
            "prezzi": IA_MODELLI, "ollama": ollama_modelli()}


def ia_claude(testo, max_tokens=8000):
    d = ia_leggi()
    if not d.get("chiave"):
        raise ValueError("Nessuna chiave Claude API impostata")
    modello = d.get("modello") if d.get("modello") in IA_MODELLI else "claude-opus-5-5"
    corpo = {"model": modello, "max_tokens": int(max_tokens), "messages": [{"role": "user", "content": testo}]}
    intest = {"content-type": "application/json", "x-api-key": d["chiave"], "anthropic-version": "2026-10-21"}
    if modello != "claude-haiku-5-5":     # se un filtro rifiuta la richiesta, il server riprova da solo con un altro modello
        corpo["fallbacks"] = "default"; intest["anthropic-beta"] = "server-side-fallback-2026-07-01"
    req = urllib.request.Request("https://api.anthropic.com/v1/messages", data=json.dumps(corpo).encode("utf-8"), headers=intest, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=600) as r:
            ris = json.load(r)
    except urllib.error.HTTPError as e:
        try:
            msg = json.load(e).get("error", {}).get("message") or str(e)
        except Exception:
            msg = str(e)
        raise ValueError(f"Claude API {e.code}: {msg}")
    testo_out = "\n".join(b.get("text", "") for b in ris.get("content", []) if b.get("type") == "text").strip()
    if ris.get("stop_reason") == "refusal" and not testo_out:
        raise ValueError("La richiesta è stata rifiutata dal modello.")
    u = ris.get("usage", {})
    pi, po = IA_MODELLI.get(ris.get("model") or modello, IA_MODELLI[modello])
    costo = (u.get("input_tokens", 0) * pi + u.get("output_tokens", 0) * po) / 1e6
    return {"testo": testo_out, "modello": ris.get("model") or modello, "input": u.get("input_tokens", 0), "output": u.get("output_tokens", 0),
            "costo": round(costo, 4), "troncato": ris.get("stop_reason") == "max_tokens"}


def ia_ollama(testo, modello):
    ms = ollama_modelli()
    if not ms:
        raise ValueError("Ollama non risponde su 127.0.0.1:11434")
    modello = modello if modello in ms else ms[0]
    req = urllib.request.Request("http://127.0.0.1:11434/api/generate", data=json.dumps({"model": modello, "prompt": testo, "stream": False}).encode("utf-8"),
                                 headers={"content-type": "application/json"}, method="POST")
    with urllib.request.urlopen(req, timeout=1800) as r:
        ris = json.load(r)
    return {"testo": (ris.get("response") or "").strip(), "modello": modello, "costo": 0}



class Gestore(http.server.BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    server_version = "ProjectViewer/" + VERSIONE

    def log_message(self, *a):
        pass

    # --- risposte
    def _json(self, obj, codice=200):
        b = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(codice)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(b)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(b)

    def _file(self, p, cache="no-cache"):
        if not os.path.isfile(p):
            return self._json({"errore": "File non trovato"}, 404)
        ext = os.path.splitext(p)[1].lower()
        tipo = MIME_EXTRA.get(ext) or mimetypes.guess_type(p)[0] or "application/octet-stream"
        size = os.path.getsize(p)
        inizio, fine = 0, size - 1
        rng = self.headers.get("Range")
        parziale = False
        if rng and rng.startswith("bytes=") and size:
            try:
                a, b = rng[6:].split(",")[0].split("-")
                if a:
                    inizio = int(a); fine = int(b) if b else size - 1
                else:
                    inizio = max(0, size - int(b))
                fine = min(fine, size - 1)
                parziale = inizio <= fine
            except ValueError:
                pass
        self.send_response(206 if parziale else 200)
        self.send_header("Content-Type", tipo)
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Length", str(fine - inizio + 1 if size else 0))
        if parziale:
            self.send_header("Content-Range", f"bytes {inizio}-{fine}/{size}")
        self.send_header("Cache-Control", cache)
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        if self.command == "HEAD" or not size:
            return
        with open(p, "rb") as f:          # apertura in sola lettura
            f.seek(inizio)
            resto = fine - inizio + 1
            while resto > 0:
                blocco = f.read(min(1 << 20, resto))
                if not blocco:
                    break
                try:
                    self.wfile.write(blocco)
                except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
                    return
                resto -= len(blocco)

    def do_HEAD(self):
        self.do_GET()

    def do_GET(self):
        host = (self.headers.get("Host") or "").split(":")[0]
        if host not in ("127.0.0.1", "localhost"):
            return self._json({"errore": "Accesso consentito solo da questo PC"}, 403)
        u = urllib.parse.urlparse(self.path)
        q = {k: v[0] for k, v in urllib.parse.parse_qs(u.query).items()}
        via = urllib.parse.unquote(u.path)
        try:
            if via in ("/", "/index.html"):
                return self._file(os.path.join(WEB, "index.html"))
            if via.startswith("/file/"):
                return self._file(percorso_sicuro(via[6:]), "no-store")   # 2.3: never an old copy of a rewritten file
            if via.startswith("/cache/"):       # /cache/<nome in cache>[/<nome leggibile>]
                return self._file(os.path.join(CACHE, os.path.basename(via[7:].split("/")[0])), "max-age=3600")
            if via.startswith("/api/"):
                return self._api(via[5:], q)
            p = os.path.realpath(os.path.join(WEB, via.lstrip("/").replace("/", os.sep)))
            if not os.path.normcase(p).startswith(os.path.normcase(os.path.realpath(WEB))):
                return self._json({"errore": "Vietato"}, 403)
            return self._file(p)
        except PermissionError as e:
            return self._json({"errore": str(e)}, 403)
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            return
        except Exception as e:
            return self._json({"errore": str(e)}, 500)

    def do_POST(self):
        host = (self.headers.get("Host") or "").split(":")[0]
        if host not in ("127.0.0.1", "localhost") or (self.headers.get("Origin") or "").split("//")[-1].split(":")[0] not in ("", "127.0.0.1", "localhost"):
            return self._json({"errore": "Accesso consentito solo da questo PC"}, 403)
        u = urllib.parse.urlparse(self.path)
        q = {k: v[0] for k, v in urllib.parse.parse_qs(u.query).items()}
        n = int(self.headers.get("Content-Length") or 0)
        if n > 200 * 1024 * 1024:
            return self._json({"errore": "Immagine troppo grande"}, 413)
        corpo = self.rfile.read(n)
        if u.path == "/api/stampa_immagine":     # vista DWG/DXF/IFC: PNG ad alta risoluzione
            if not corpo.startswith(b"\x89PNG"):
                return self._json({"errore": "Immagine non valida"}, 400)
            f = os.path.join(STAMPA, hashlib.sha1(corpo[:4096] + str(time.time()).encode()).hexdigest()[:16] + ".png")
            with open(f, "wb") as h:
                h.write(corpo)
            try:
                return self._json(stampa_windows(f, q.get("n") or "Vista", "immagine", q.get("stampante", ""), q.get("copie") or 1))
            except Exception as e:
                return self._json({"errore": str(e)}, 500)
        if u.path == "/api/salva_download":     # 1.9.0 automazione: risultati (PDF, elenchi) in Download, mai nel progetto
            try:
                return self._json({"file": salva_download(corpo, q.get("dir", ""), q.get("n", "file"))})
            except Exception as e:
                return self._json({"errore": str(e)}, 400)
        if u.path == "/api/comprimi":           # 1.8.3: comprime i file della cartella visionata (in Download)
            try:
                return self._json(avvia_compressione(json.loads(corpo.decode("utf-8") or "{}")))
            except Exception as e:
                return self._json({"errore": str(e)}, 400)
        if u.path in ("/api/ia_chiave", "/api/ia_claude", "/api/ia_ollama"):    # 2.1 riassunto con l'IA
            try:
                d = json.loads(corpo.decode("utf-8") or "{}")
                if u.path == "/api/ia_chiave":
                    ia_salva(d.get("chiave"), d.get("modello"))
                    return self._json(ia_stato())
                if u.path == "/api/ia_claude":
                    return self._json(ia_claude(str(d.get("testo", ""))[:900000], d.get("max_tokens") or 8000))
                return self._json(ia_ollama(str(d.get("testo", ""))[:900000], d.get("modello") or ""))
            except Exception as e:
                return self._json({"errore": str(e)}, 400)
        return self._json({"errore": "API sconosciuta"}, 404)

    def _api(self, nome, q):
        if nome == "ia_stato":
            return self._json(ia_stato())
        if nome == "apri_url":            # solo indirizzi noti (claude.ai, console), nel browser predefinito
            url = q.get("u", "")
            if not url.startswith(URL_CONSENTITI):
                return self._json({"errore": "Indirizzo non consentito"}, 400)
            webbrowser.open(url)
            return self._json({"ok": True})
        if nome == "stato":
            return self._json({"versione": VERSIONE, "data": DATA_VERSIONE, "radice": STATO["radice"],
                               "recenti": [r for r in STATO["recenti"] if os.path.isdir(r)], "strumenti": STRUMENTI,
                               "windows": WIN, "mac": MAC})
        if nome == "sfoglia":    # 1.6.3: esploratore di cartelle interno (solo elenco nomi delle sottocartelle)
            return self._json(sfoglia(q.get("p", "")))
        if nome == "scegli":
            p = scegli_cartella_dialogo(q.get("da") or STATO["radice"])
            if p:
                imposta_radice(p)
            return self._json({"radice": STATO["radice"], "scelta": bool(p)})
        if nome == "radice":
            try:
                return self._json({"radice": imposta_radice(q.get("p", ""))})
            except ValueError as e:
                return self._json({"errore": str(e)}, 400)
        if nome == "dimentica":
            STATO["recenti"] = [r for r in STATO["recenti"] if os.path.normcase(r) != os.path.normcase(q.get("p", ""))]
            salva_config()
            return self._json({"ok": True})
        if nome == "albero":
            if not STATO["radice"]:
                return self._json({"errore": "Nessuna cartella scelta"}, 400)
            return self._json(albero())
        if nome == "ifc":   # elenco per il visualizzatore IFC
            if not STATO["radice"]:
                return self._json([])
            a = albero()
            out = [{"nome": f[1], "percorso": (f[0] + "/" if f[0] else "") + f[1], "cartella": f[0], "kB": round(f[2] / 1024),
                    "data": time.strftime("%d/%m/%Y %H:%M", time.localtime(f[3]))} for f in a["files"] if f[1].lower().endswith(".ifc")]
            out.sort(key=lambda r: ("FEDERATO" not in r["nome"].upper(), r["cartella"], r["nome"]))
            return self._json(out)
        if nome == "mtimes":              # 1.8.8 vista dal vivo: data e dimensione attuali dei file aperti
            out = {}
            for r in [x for x in q.get("p", "").split("\n") if x][:60]:
                try:
                    st = os.stat(percorso_sicuro(r))
                    out[r] = [int(st.st_mtime), st.st_size]
                except Exception:
                    out[r] = None
            return self._json(out)
        if nome == "cad_motori":          # 1.9.4: CAD del PC capaci di salvare DWG
            return self._json({"trovati": motori_cad(), "versioni": list(DWG_VERSIONI)})
        if nome == "dxf_dwg":
            try:
                return self._json({"file": dxf_dwg(q.get("p", ""), q.get("motore", "oda"), q.get("ver", "2018"), q.get("exe", ""), q.get("dl", ""))})
            except Exception as e:
                return self._json({"errore": str(e)}, 500)
        if nome == "stampanti":           # 1.9.0 automazione: stampanti e plotter installati (nessuna finestra)
            return self._json(elenco_stampanti())
        if nome == "copia_download":      # 1.9.0: file in cache (es. conversione in PDF) -> Download\Project Viewer\<lavoro>
            try:
                orig = os.path.join(CACHE, os.path.basename(q.get("c", "")))
                if not os.path.isfile(orig):
                    raise FileNotFoundError("file in cache non trovato")
                return self._json({"file": salva_download(open(orig, "rb").read(), q.get("dir", ""), q.get("n", "file"))})
            except Exception as e:
                return self._json({"errore": str(e)}, 500)
        if nome == "converti":
            p = percorso_sicuro(q.get("p", ""))
            try:
                a = q.get("a", "pdf")
                leggibile = os.path.splitext(os.path.basename(p))[0] + "." + a
                return self._json({"url": "/cache/" + converti(p, a) + "/" + urllib.parse.quote(leggibile)})
            except Exception as e:
                return self._json({"errore": str(e)}, 500)
        if nome == "p7m":
            try:
                return self._json(converti_p7m(percorso_sicuro(q.get("p", ""))))
            except Exception as e:
                return self._json({"errore": f"Estrazione dal .p7m non riuscita: {e}"}, 500)
        if nome == "stampa":     # file del progetto (p) oppure file in cache (c), con il gestore di stampa di Windows
            if q.get("c"):
                orig = os.path.join(CACHE, os.path.basename(q["c"]))
                nome_v = q.get("n") or os.path.basename(orig)
            else:
                orig = percorso_sicuro(q.get("p", ""))
                nome_v = os.path.basename(orig)
            ext = os.path.splitext(orig)[1].lower()
            modo = "immagine" if ext in (".png", ".jpg", ".jpeg", ".bmp", ".gif") else "file"
            try:
                return self._json(stampa_windows(orig, nome_v, modo, q.get("stampante", ""), q.get("copie") or 1))
            except Exception as e:
                return self._json({"errore": str(e)}, 500)
        if nome == "apri":       # 1.7.1: si esce dal viewer; per default copia temporanea in sola lettura
            p = percorso_sicuro(q.get("p", ""))
            try:
                return self._json(apri_con(p, originale=q.get("originale") == "1", prog=q.get("prog", ""), scegli=q.get("scegli") == "1"))
            except Exception as e:
                return self._json({"errore": str(e)}, 500)
        if nome == "assoc":      # programma predefinito per l'estensione del file
            p = q.get("p", "")
            return self._json({"predefinito": programma_predefinito(os.path.splitext(p)[1].lower()), "win": WIN, "mac": MAC})
        if nome == "programmi":  # 1.7.5: elenco dei programmi installati (registro di Windows)
            try:
                return self._json(programmi_installati(q.get("ext", "")))
            except Exception as e:
                return self._json({"errore": str(e), "consigliati": [], "tutti": []})
        if nome == "scegli_programma":
            try:
                return self._json({"prog": scegli_programma()})
            except Exception as e:
                return self._json({"errore": str(e)}, 500)
        if nome == "archivio":   # 1.8.3: elenco delle voci di un archivio (p = file del progetto, c = file in cache)
            try:
                return self._json(elenco_archivio(_percorso_archivio(q)))
            except Exception as e:
                return self._json({"errore": str(e)}, 500)
        if nome == "estrai":     # una sola voce, in cache
            try:
                return self._json(estrai_voce(_percorso_archivio(q), q.get("v", "")))
            except Exception as e:
                return self._json({"errore": str(e)}, 500)
        if nome == "comprimi_stato":
            l = LAVORI.get(q.get("id", ""))
            if not l:
                return self._json({"errore": "Lavoro sconosciuto"}, 404)
            if q.get("annulla") == "1":
                l["annulla"] = True
            return self._json(l)
        if nome == "mostra_file":   # file creato dal viewer (es. archivio in Download): lo mostra in Esplora risorse
            l = LAVORI.get(q.get("id", ""))
            out = l.get("out") if l else ""
            if not out and q.get("p"):          # 1.9.8: file scritto in Download\Project Viewer (DWG, DXF da PDF)
                try:
                    out = in_download_pv(q.get("p"))
                except Exception:
                    out = ""
            if out and os.path.isfile(out):
                if WIN:
                    subprocess.Popen(["explorer", "/select,", out])
                elif MAC:
                    subprocess.Popen(["open", "-R", out])
            return self._json({"ok": True})
        if nome == "esplora":    # mostra il file in Esplora risorse
            p = percorso_sicuro(q.get("p", ""))
            if WIN:
                subprocess.Popen(["explorer", "/select,", p] if os.path.isfile(p) else ["explorer", p])
            elif MAC:
                subprocess.Popen(["open", "-R", p] if os.path.isfile(p) else ["open", p])
            return self._json({"ok": WIN or MAC})
        return self._json({"errore": "API sconosciuta"}, 404)


# ------------------------------------------------------------------ 1.7.1 / 2.1: "Apri con programma" (si esce dal viewer)
# Per default si apre una COPIA TEMPORANEA in sola lettura (%LOCALAPPDATA%\ProjectViewer\aperti): l'originale non si tocca.
# Il file originale si apre solo se l'utente lo chiede esplicitamente ("consenti la modifica").
APERTI = os.path.join(BASE_DATI, "aperti")
PS_PROGRAMMA = r"""[Console]::OutputEncoding=[Text.Encoding]::UTF8
Add-Type -AssemblyName System.Windows.Forms
$f=New-Object System.Windows.Forms.OpenFileDialog
$f.Title='PROJECT VIEWER - scegli il programma con cui aprire i file'
$f.Filter='Programmi (*.exe)|*.exe'
if (Test-Path -LiteralPath $env:ProgramFiles) { $f.InitialDirectory=$env:ProgramFiles }
$t=New-Object System.Windows.Forms.Form; $t.TopMost=$true; $t.ShowInTaskbar=$false
if ($f.ShowDialog($t) -eq [System.Windows.Forms.DialogResult]::OK) { [Console]::Out.Write($f.FileName) }
$t.Dispose()"""


def programma_predefinito(ext):
    """Nome del programma associato all'estensione (Windows: AssocQueryString; Mac: non rilevato), "" se nessuno."""
    if not WIN or not ext:
        return ""
    try:
        import ctypes
        from ctypes import wintypes
        f = ctypes.windll.shlwapi.AssocQueryStringW
        f.argtypes = [wintypes.DWORD, wintypes.DWORD, wintypes.LPCWSTR, wintypes.LPCWSTR, wintypes.LPWSTR, ctypes.POINTER(wintypes.DWORD)]
        for tipo in (4, 2):   # ASSOCSTR_FRIENDLYAPPNAME, poi ASSOCSTR_EXECUTABLE
            n = wintypes.DWORD(1024); buf = ctypes.create_unicode_buffer(1024)
            if f(0x400, tipo, ext, None, buf, ctypes.byref(n)) == 0 and buf.value:
                if tipo == 2 and buf.value.lower().endswith(("openwith.exe", "rundll32.exe")):
                    return ""
                return buf.value
    except Exception:
        pass
    return ""


def pulisci_aperti(giorni=7):
    """Toglie le copie temporanee aperte più di 7 giorni fa (togliendo prima l'attributo sola lettura)."""
    try:
        for n in os.listdir(APERTI):
            d = os.path.join(APERTI, n)
            if os.path.isdir(d) and time.time() - os.path.getmtime(d) > giorni * 86400:
                def _sblocca(fn, x, _e):
                    try:
                        os.chmod(x, stat.S_IWRITE); fn(x)
                    except Exception:
                        pass
                shutil.rmtree(d, onerror=_sblocca)
    except Exception:
        pass


def copia_sola_lettura(p):
    pulisci_aperti()
    d = os.path.join(APERTI, time.strftime("%Y%m%d_%H%M%S"))
    os.makedirs(d, exist_ok=True)
    dest = os.path.join(d, os.path.basename(p))
    shutil.copy2(p, dest)
    try:
        os.chmod(dest, stat.S_IREAD | stat.S_IRGRP | stat.S_IROTH)    # attributo "sola lettura"
    except Exception:
        pass
    return dest


def programma_valido(prog):
    if not prog:
        return ""
    prog = os.path.normpath(prog)
    if WIN and prog.lower().endswith(".exe") and os.path.isfile(prog):
        return prog
    if MAC and prog.endswith(".app") and os.path.isdir(prog):
        return prog
    raise RuntimeError(f"Programma non trovato o non valido: {prog}")


def apri_con(p, originale=False, prog="", scegli=False):
    bersaglio = p if originale else copia_sola_lettura(p)
    prog = programma_valido(prog)
    ext = os.path.splitext(p)[1].lower()
    cwd = os.path.dirname(bersaglio)      # cartella di lavoro del programma: non quella di Project Viewer
    if WIN:
        if prog:
            subprocess.Popen([prog, bersaglio], cwd=cwd)
            return {"ok": True, "con": os.path.basename(prog), "copia": not originale, "percorso": bersaglio}
        if scegli or not programma_predefinito(ext):
            ow = os.path.join(os.environ.get("SystemRoot", r"C:\Windows"), "System32", "OpenWith.exe")
            if os.path.isfile(ow):
                subprocess.Popen([ow, bersaglio], cwd=cwd)
            else:
                subprocess.Popen(["rundll32.exe", "shell32.dll,OpenAs_RunDLL", bersaglio], cwd=cwd)
            return {"ok": True, "con": "scelta", "copia": not originale, "percorso": bersaglio}
        try:
            os.startfile(bersaglio, cwd=cwd)
        except TypeError:
            os.startfile(bersaglio)
        return {"ok": True, "con": programma_predefinito(ext), "copia": not originale, "percorso": bersaglio}
    if MAC:
        if not prog and scegli:
            r = subprocess.run(["osascript", "-e", 'POSIX path of (choose application with prompt "Con quale programma aprire il file?")'],
                               capture_output=True, text=True, timeout=600)
            prog = r.stdout.strip().rstrip("/")
            if not prog:
                return {"ok": False, "annullato": True}
        subprocess.Popen(["open", "-a", prog, bersaglio] if prog else ["open", bersaglio])
        return {"ok": True, "con": os.path.basename(prog) if prog else "predefinito", "copia": not originale, "percorso": bersaglio}
    return {"ok": False, "errore": "Disponibile solo su Windows e Mac"}


def programmi_installati(ext=""):
    """1.7.5: programmi installati letti dal registro di Windows (nessun comando esterno):
    consigliati = registrati per l'estensione (OpenWithProgids, OpenWithList, predefinito); tutti = App Paths + elenco «App installate»."""
    if not WIN:
        return {"consigliati": [], "tutti": []}
    import winreg
    tutti, consigliati, visti = {}, {}, set()

    def exe_da(cmd):
        cmd = (cmd or "").strip()
        if not cmd:
            return ""
        cmd = os.path.expandvars(cmd)
        if cmd.startswith('"'):
            cmd = cmd[1:].split('"', 1)[0]
        else:
            low = cmd.lower(); i = low.find(".exe")
            cmd = cmd[:i + 4] if i >= 0 else cmd.split(",")[0]
        cmd = cmd.split(",")[0].strip()
        return cmd if cmd.lower().endswith(".exe") and os.path.isfile(cmd) else ""

    def leggi(radice, chiave, valore=""):
        try:
            with winreg.OpenKey(radice, chiave) as k:
                return winreg.QueryValueEx(k, valore)[0]
        except OSError:
            return None

    def sottochiavi(radice, chiave):
        out = []
        try:
            with winreg.OpenKey(radice, chiave) as k:
                i = 0
                while True:
                    try:
                        out.append(winreg.EnumKey(k, i)); i += 1
                    except OSError:
                        break
        except OSError:
            pass
        return out

    def valori(radice, chiave):
        out = []
        try:
            with winreg.OpenKey(radice, chiave) as k:
                i = 0
                while True:
                    try:
                        out.append(winreg.EnumValue(k, i)); i += 1
                    except OSError:
                        break
        except OSError:
            pass
        return out

    def aggiungi(dove, nome, exe):
        if not exe:
            return
        key = exe.lower()
        if key in dove:
            return
        n = (nome or "").strip() or os.path.splitext(os.path.basename(exe))[0]
        if re.search(r"(unins|uninstall|setup|update|helper|crash|installer|reporter)", os.path.basename(exe), re.I):
            return
        dove[key] = {"nome": n, "exe": exe}

    HK = [winreg.HKEY_LOCAL_MACHINE, winreg.HKEY_CURRENT_USER]
    for r in HK:
        for base in (r"SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths", r"SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\App Paths"):
            for n in sottochiavi(r, base):
                aggiungi(tutti, os.path.splitext(n)[0], exe_da(leggi(r, base + "\\" + n) or ""))
        for base in (r"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall", r"SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall"):
            for n in sottochiavi(r, base):
                nome = leggi(r, base + "\\" + n, "DisplayName")
                if not nome or leggi(r, base + "\\" + n, "SystemComponent") == 1:
                    continue
                exe = exe_da(leggi(r, base + "\\" + n, "DisplayIcon") or "")
                if not exe:
                    cart = leggi(r, base + "\\" + n, "InstallLocation") or ""
                    if cart and os.path.isdir(cart):
                        cand = [f for f in os.listdir(cart) if f.lower().endswith(".exe") and not re.search(r"unins|setup|update", f, re.I)]
                        if len(cand) == 1:
                            exe = os.path.join(cart, cand[0])
                        else:
                            b = os.path.join(cart, "bin")
                            if os.path.isdir(b):
                                cand = [f for f in os.listdir(b) if f.lower().endswith(".exe") and not re.search(r"unins|setup|update|cmd|console", f, re.I)]
                                if len(cand) >= 1:
                                    exe = os.path.join(b, sorted(cand, key=len)[0])
                aggiungi(tutti, nome, exe)
    if ext:
        ext = ext if ext.startswith(".") else "." + ext
        progids = set()
        for r in (winreg.HKEY_CLASSES_ROOT,):
            for n, _, _ in valori(r, ext + r"\OpenWithProgids"):
                progids.add(n)
            d = leggi(r, ext)
            if d:
                progids.add(d)
            for n in sottochiavi(r, ext + r"\OpenWithList"):
                exe = None
                for b in (r"SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\\" + n,):
                    exe = exe_da(leggi(winreg.HKEY_LOCAL_MACHINE, b) or "")
                if exe:
                    aggiungi(consigliati, os.path.splitext(n)[0], exe)
        for n, _, _ in valori(winreg.HKEY_CURRENT_USER, r"Software\Microsoft\Windows\CurrentVersion\Explorer\FileExts\\" + ext + r"\OpenWithProgids"):
            progids.add(n)
        for pid in progids:
            cmd = leggi(winreg.HKEY_CLASSES_ROOT, pid + r"\shell\open\command") or leggi(winreg.HKEY_CLASSES_ROOT, pid + r"\shell\edit\command")
            exe = exe_da(cmd or "")
            nome = leggi(winreg.HKEY_CLASSES_ROOT, pid + r"\shell\open", "FriendlyAppName") or leggi(winreg.HKEY_CLASSES_ROOT, pid) or ""
            if exe:
                t = tutti.get(exe.lower())
                aggiungi(consigliati, t["nome"] if t else nome, exe)
    ordina = lambda d: sorted(d.values(), key=lambda x: x["nome"].lower())
    return {"consigliati": ordina(consigliati), "tutti": ordina(tutti)}


def scegli_programma():
    if WIN:
        r = subprocess.run(["powershell", "-NoProfile", "-STA", "-Command", PS_PROGRAMMA], capture_output=True, text=True,
                           encoding="utf-8", timeout=900, creationflags=0x08000000)
        return r.stdout.strip()
    if MAC:
        r = subprocess.run(["osascript", "-e", 'POSIX path of (choose application with prompt "Programma con cui aprire i file")'],
                           capture_output=True, text=True, timeout=900)
        return r.stdout.strip().rstrip("/")
    return ""


def porta_libera(p0=8790):
    for p in range(p0, p0 + 40):
        with socket.socket() as s:
            try:
                s.bind(("127.0.0.1", p))
                return p
            except OSError:
                continue
    raise SystemExit("Nessuna porta libera tra %d e %d" % (p0, p0 + 39))


def trova_browser_app():
    """1.6: Edge (sempre presente su Windows 10/11) o Chrome, da aprire in modalità app (finestra propria)."""
    if WIN:
        cand = []
        for base in (os.environ.get("PROGRAMFILES(X86)"), os.environ.get("PROGRAMFILES"), os.environ.get("LOCALAPPDATA")):
            if base:
                cand += [os.path.join(base, "Microsoft", "Edge", "Application", "msedge.exe"),
                         os.path.join(base, "Google", "Chrome", "Application", "chrome.exe")]
    elif MAC:
        cand = ["/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
                "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"]
    else:
        cand = [shutil.which(n) or "" for n in ("microsoft-edge", "google-chrome", "chromium", "chromium-browser")]
    return next((c for c in cand if c and os.path.exists(c)), None)


def apri_finestra(url, porta):
    """Apre l'interfaccia in una finestra dedicata; alla sua chiusura il programma termina.
    Profilo separato per porta (ProjectViewer/finestra_<porta> nei dati locali): non tocca il browser dell'utente."""
    exe = trova_browser_app()
    if not exe or os.environ.get("PV_BROWSER_NORMALE"):
        webbrowser.open(url)
        return
    profilo = os.path.join(BASE_DATI, f"finestra_{porta}")
    os.makedirs(profilo, exist_ok=True)
    arg = [exe, f"--app={url}", f"--user-data-dir={profilo}", "--no-first-run", "--no-default-browser-check", "--disable-extensions",
           "--disable-component-extensions-with-background-pages", "--disable-sync", "--disable-features=Translate,msEdgeShopping",
           "--window-size=1500,950", "--start-maximized"]
    t0 = time.time()
    try:
        pr = subprocess.Popen(arg, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                              creationflags=0x08000000 if WIN else 0)
    except Exception as e:
        print("Finestra app non disponibile:", e)
        webbrowser.open(url)
        return
    pr.wait()
    if time.time() - t0 < 4:          # il browser ha passato la finestra a un'istanza già aperta: resto acceso
        return
    print("Finestra chiusa: PROJECT VIEWER termina.")
    os._exit(0)


PS_CHIUDI_VECCHI = r"""$me=[int]$env:PV_PID
Get-CimInstance Win32_Process -Filter "Name like 'python%' or Name like 'py.exe' or Name like 'pyw.exe'" |
  Where-Object { $_.CommandLine -like '*project_viewer.py*' -and $_.ProcessId -ne $me -and $_.ProcessId -ne [int]$env:PV_PPID } |
  ForEach-Object { try { Stop-Process -Id $_.ProcessId -Force -ErrorAction Stop; Write-Output $_.ProcessId } catch {} }"""


def chiudi_copie_vecchie():
    """1.6.2: una sola copia attiva. Chiude i processi Python che eseguono project_viewer.py (solo questo programma)."""
    if not WIN:
        return
    try:
        env = dict(os.environ, PV_PID=str(os.getpid()), PV_PPID=str(os.getppid()))
        r = subprocess.run(["powershell", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", PS_CHIUDI_VECCHI],
                           capture_output=True, text=True, timeout=30, env=env, creationflags=0x08000000)
        chiusi = [x for x in (r.stdout or "").split() if x.isdigit()]
        if chiusi:
            print("Chiuse copie precedenti di PROJECT VIEWER:", ", ".join(chiusi))
            time.sleep(0.5)
    except Exception as e:
        print("Controllo copie precedenti non riuscito:", e)


def main():
    if sys.stdout is None or sys.stderr is None:      # 1.6: avvio senza console (pythonw): messaggi nel file avvio.log
        os.makedirs(BASE_DATI, exist_ok=True)
        log = open(os.path.join(BASE_DATI, "avvio.log"), "w", encoding="utf-8", buffering=1)
        sys.stdout = sys.stderr = log
    chiudi_copie_vecchie()
    carica_config()
    if len(sys.argv) > 1 and os.path.isdir(sys.argv[1]):
        imposta_radice(sys.argv[1])
    STRUMENTI.update(rileva_strumenti())
    STRUMENTI.update(_strumenti_archivi())
    porta = int(os.environ.get("PV_PORTA") or porta_libera())
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", porta), Gestore)
    srv.daemon_threads = True
    url = f"http://127.0.0.1:{porta}/"
    print(f"PROJECT VIEWER {VERSIONE} del {DATA_VERSIONE}")
    print(f"Indirizzo: {url}")
    print("Cartella di progetto:", STATO["radice"] or "(da scegliere nel browser)")
    print("Strumenti trovati:", ", ".join(k for k, v in STRUMENTI.items() if v) or "nessuno")
    print("SOLA LETTURA: i file del progetto non vengono mai modificati.")
    print("Chiudere la finestra di PROJECT VIEWER per terminare.")
    if not os.environ.get("PV_NO_BROWSER"):
        threading.Timer(0.5, lambda: apri_finestra(url, porta)).start()
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    try:
        main()
    except (KeyboardInterrupt, SystemExit):
        raise
    except BaseException as e:
        import traceback
        traceback.print_exc()
        if WIN:                                      # senza console l'errore va mostrato in una finestra
            try:
                import ctypes
                it = (ctypes.windll.kernel32.GetUserDefaultUILanguage() & 0x3FF) == 0x10   # interfaccia di Windows in italiano?
                testo = ("PROJECT VIEWER non si è avviato:\n\n%s\n\nDettagli nel file avvio.log in %%LOCALAPPDATA%%\\ProjectViewer" if it else
                         "PROJECT VIEWER could not start:\n\n%s\n\nDetails in avvio.log in %%LOCALAPPDATA%%\\ProjectViewer") % e
                ctypes.windll.user32.MessageBoxW(None, testo,
                                                 "PROJECT VIEWER", 0x10)
            except Exception:
                pass
        raise

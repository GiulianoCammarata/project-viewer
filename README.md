# Project Viewer & Organizer

**Free, offline viewer for project folders** — PDF, IFC (BIM 3D), DWG/DXF, Word, Excel, PowerPoint, images and text,
all in one window, without changing a single file.

🇮🇹 [Leggi in italiano](README.it.md)

![Project Viewer demo](screenshots/demo_en.gif)

## What it does

- Opens **any project folder** and shows the whole tree of subfolders, with file counts and type filters
  (PDF, CAD, IFC, DOC, XLS, IMG, TXT…).
- **Search** by name or path, with wildcards `*` and `?` (e.g. `*PLAN*rev0?.pdf`).
- **Chapter** menu to work on one folder of the project at a time.
- **Revisions**: files named `…_rev01`, `…_RevB`, `…_Vers_002` are recognised; older revisions are struck through
  and "Latest versions only" hides them.
- **Viewers**
  - PDF (built-in), images, text and CSV;
  - **IFC 3D** (three.js + web-ifc): several models together coloured by discipline, storeys (only / plan / exploded view),
    sections, measuring, properties, **Walk** and **Fly** first-person navigation inside the building;
  - **DWG and DXF** (LibreDWG + dxf-viewer): layers, measuring, light/dark background;
  - **Word** DOCX, **Excel** XLSX (formulas without saved results are recalculated), CSV;
  - DOC, RTF, XLS, PPT/PPTX converted to PDF with Microsoft Office or LibreOffice if installed (on a temporary copy);
  - signed files `.p7m` (CAdES): the document inside is extracted and shown.
- **Printing** with the system print dialog (printer or plotter, paper size), also for 3D and CAD views.
- **Compare** two files (PDF, Word, Excel: changed words and cells) or two folders/deliveries; open several files side by side or in free windows.
- **IFC tools**: realistic rendering, section planes and section box, zoom window / zoom all, multiple selection (Ctrl+click, window and crossing),
  **clash detection** on the triangles with rules and false positives, **model checking** (missing data, maintenance spaces, doors and escape routes),
  quantities by discipline, export to **BCF 2.1**, Excel and PDF report. 3D DXF files open in 3D and can be converted to IFC.
- **Document review** (🔎 Review): consistency between documents (same data with different values, superseded revisions cited), title blocks and
  document register, checklists (e.g. CAM, DNSH) matched to the pages that satisfy them, questions to the project answered with file and page.
- **AI analysis on request** (🤖 Analyse, 🤖 Ask): summary, grammatical, semantic and exegetical analysis on a topic, technical review.
  Free by copy and paste into claude.ai, or with your own Claude API key (pay per use, cost estimate first), or a local model (Ollama).
- **New in 2.2 (PC version)**: PriMus **XPWE** bills of quantities as a printed A4 document or table, with Excel export; **ZIP/RAR/7Z/TAR** archives
  browsable, folders compressed to ZIP/7Z; images with zoom, rotation, EXIF, **TIFF and HEIC**; **3D models** (STL, OBJ, glTF, PLY, STEP, IGES) and
  **point clouds** (LAS, LAZ, XYZ, E57); **GIS** maps (shapefile, GeoJSON, KML/KMZ, GPX, GeoTIFF).
- **New in 2.3 (PVM)**: **PDF → DXF/DWG** for vector drawings; **⟳ Reload** and **⟲ Close all and reload** (files always read from disk);
  choice of the **IFC schema** (IFC2x3, IFC4, IFC4.3) for created IFC files; manual chapter on PVM as a **design control tool**.
- **Organizer** (PC version): detachable windows for a second monitor; **PDF merge** with cover pages or headers filled in from the file names and a
  cover page editor; **auto refresh** of files rewritten by calculations; **automation** of printing/plotting, PDF conversion, merging, ZIP and
  document lists (by hand, on a schedule or when files change); **DXF ↔ DWG** with ODA File Converter, AutoCAD, nanoCAD or another CAD.
- **Read only**: Project Viewer never writes into the project folder. Nothing is sent over the Internet unless you press an AI send button.
- Interface in **English and Italian** (automatic, with a selector at the top) and a bilingual **user manual** (? button or F1).

![DXF drawing](screenshots/desktop_dxf_en.png)

## Download and start

### Windows (nothing to install)
1. Download `ProjectViewer-<version>-windows-x64.zip` from [Releases](../../releases) and unzip it anywhere
   (Desktop, Documents, a USB stick…).
2. Double-click **Project Viewer.exe**. It opens in its own window and asks which project folder to open.
   You can also drag a folder onto the exe.
3. The first time, Windows may show **"Windows protected your PC"** (Microsoft Defender SmartScreen): the program is free and
   not digitally signed, so Windows does not know it yet. Click **More info → Run anyway**. It is asked only once.
   To avoid it, before unzipping: right-click the ZIP → **Properties** → tick **Unblock** → OK.

A portable Python is included in the `python` folder; Microsoft Edge or Google Chrome (already on Windows) draws the window.

### macOS
1. Download `ProjectViewer-<version>-macos.zip` from [Releases](../../releases) and unzip it.
2. Double-click **Project Viewer.command** (the first time: right-click → Open). It uses the Mac's `python3`;
   if missing, macOS offers to install it.

### Linux
`python3 desktop/project_viewer.py [folder]` — then it opens in Chrome/Chromium/Edge if present, otherwise in the default browser.

### iPad, iPhone, Android (web app)
Open **https://project-viewer-organizer.github.io/project-viewer/** and add it to the Home screen
(Safari: Share → Add to Home Screen; Chrome: ⋮ → Install app). After the first visit it also works offline.
Open a **ZIP of the project folder** (or a folder, or single files) from the Files app, Downloads, Drive or Dropbox:
files are read on the device and never uploaded.

<p>
<img src="screenshots/phone_start_en.png" width="250" alt="Web app start">
<img src="screenshots/phone_tree_en.png" width="250" alt="Web app file tree">
</p>

## Optional tools found automatically

| To view | Needs |
|---|---|
| DOC, RTF, XLS, PPT, PPTX (as PDF) | Microsoft Office (Windows/Mac), or LibreOffice |
| DGN V7 (MicroStation) | GDAL `ogr2ogr` (e.g. installed with QGIS) |
| DGN V8 | not supported (proprietary format): ask for a DWG/DXF/PDF export |
| Compress to 7Z / RAR, open RAR | 7-Zip / WinRAR (ZIP and TAR need nothing) |
| DXF → DWG, DWG read through ODA | ODA File Converter (free), or AutoCAD / nanoCAD |

## Settings (environment variables)

| Variable | Effect |
|---|---|
| `PV_PORTA` | first local port to try (default 8790; the server listens only on 127.0.0.1) |
| `PV_RIAPRI_ULTIMA=1` | reopen the last project instead of asking |
| `PV_NASCONDI` | folders to hide, separated by `;`, wildcards allowed, e.g. `OLD*;_ARCHIVE*` |
| `PV_BROWSER_NORMALE=1` | use a normal browser tab instead of the app window |

## Repository layout

| Folder | Content |
|---|---|
| `desktop/` | `project_viewer.py` (Python standard library only), `web/` user interface, `launcher/` sources of `Project Viewer.exe`, `mac/` |
| `docs/` | the web app for tablets and phones (published with GitHub Pages) |
| `i18n/` | translations: `en.py` (Italian → English) and the engine; build with `tools/build_i18n.py` |
| `tools/` | `build_release.py`, `prepare_python_windows.py`, `update_sw.py`, `make_sample_project.py` |
| `screenshots/` | images used in this page (made with the fictitious "Sample Project") |

The source code comments are in Italian (the language of the original project); the interface is bilingual.
**Translations are welcome**: add a dictionary like `i18n/en.py` and open a pull request.

## License

**GPL-3.0-or-later** — see [LICENSE](LICENSE). Project Viewer includes LibreDWG and HyperFormula (GPL-3.0) and other
open-source libraries listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Free for everyone, including commercial use,
under the terms of the GPL.

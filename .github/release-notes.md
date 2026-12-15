### What's new in 2.3 · Novità della 2.3
- 2.3.1: «⟲ Close all and reload» really closes every view (detached windows too) and re-reads the list; files are reopened by the user. · «Chiudi tutto e ricarica» chiude davvero tutte le viste.
Short name: **PVM** (Project Viewer & Organizer) · Sigla: **PVM**
- **PDF → DXF / DWG**: vector PDF drawings become DXF (lines, curves, texts, one layer per colour; mm on paper or real metres at scale 1:N) and, optionally, DWG through ODA File Converter, AutoCAD or nanoCAD; also as an Automation action. · Le tavole PDF vettoriali diventano DXF e, a scelta, DWG.
- **⟳ Reload** (Shift+F5) and **⟲ Close all and reload** (Ctrl+F5); files are always read from disk, never from the browser cache. · Pulsanti **Ricarica** e **Chiudi tutto e ricarica**.
- **IFC schema**: choose IFC2x3, IFC4 or IFC4.3 for the IFC files PVM writes (3D DXF → IFC); the schema of each open model is shown in the Models list. · Scelta dello schema IFC.
- Type filters list each file only once. · Filtri senza doppioni.
- **User manual**: new chapter «PVM as a design control tool» (designer's self-check) and a rewritten Review chapter. · Manuale con il nuovo capitolo «PVM come strumento di controllo del progetto».

---

### What's new in 2.2 · Novità della 2.2
New name: **Project Viewer & Organizer** · Nuovo nome: **Project Viewer & Organizer**
- **New formats**: bills of quantities **XPWE** (PriMus) shown as a printed A4 document or as a table, with Excel export; **ZIP / RAR / 7Z / TAR** archives browsable without extracting, and folders compressed to ZIP or 7Z; images with zoom, rotation and EXIF, plus **TIFF and HEIC**; **3D models** (STL, OBJ, glTF, PLY, STEP, IGES) and **point clouds** (LAS, LAZ, XYZ, E57); **GIS** maps (shapefile, GeoJSON, KML/KMZ, GPX, GeoTIFF); EnergyPlus and other text files with highlighting.
- **DXF ↔ DWG** with ODA File Converter, AutoCAD, nanoCAD or another CAD on your PC (DWG can also be read through ODA).
- **Detachable windows** (second monitor), maximise, full screen, and a «Main + thumbnails» layout.
- **PDF merge** with cover page or header filled in automatically from the file names, and a **cover page editor** (A4/A3, fields, logo, saved templates).
- **Auto refresh**: files rewritten by a calculation reload by themselves.
- **Automation**: recorded or rule-based batches of printing/plotting without dialogs, PDF conversion, merge, ZIP, document list, DWG; manual, at a set time, every N minutes or when files change.
- Tooltips on every button; filter names written in full with their extensions; «Copy and open the chosen AI» (Claude, ChatGPT, Gemini, Copilot, Le Chat, Perplexity).

---

### What's new in 2.1 · Novità della 2.1
- **AI analysis** of a document (🤖 Analyse): summary, grammatical, semantic, exegetical on a topic, technical review; long documents split into parts by pages. Free via claude.ai copy and paste, or your own API key, or Ollama.
- **Document review** (🔎 Review): consistency between documents, title blocks and register, checklists, questions answered with file and page.
- **IFC**: realistic rendering, sections and section box, multiple selection, clash detection with rules and false positives, model checking, quantities, BCF 2.1 / Excel / PDF.
- **3D DXF** in 3D and conversion to IFC; **compare** files and folders; **⚙ Settings**; read-only «Open with program»; bilingual **user manual** (? or F1).

---

**Windows** (nothing to install): download `ProjectViewer-…-windows-x64.zip`, unzip it, double-click **Project Viewer.exe**.
If **"Windows protected your PC"** appears (SmartScreen: the program is not digitally signed), click **More info → Run anyway**. To avoid it, right-click the ZIP → Properties → **Unblock** before unzipping.
**macOS**: download `ProjectViewer-…-macos.zip`, unzip it, double-click **Project Viewer.command** (first time: right-click → Open).
**iPad / iPhone / Android**: https://project-viewer-organizer.github.io/project-viewer/

---

**Windows** (niente da installare): scaricare `ProjectViewer-…-windows-x64.zip`, decomprimerlo, doppio clic su **Project Viewer.exe**.
Se compare **«PC protetto da Windows»** (SmartScreen: il programma non è firmato digitalmente), fare clic su **Ulteriori informazioni → Esegui comunque**. Per evitarlo: tasto destro sullo ZIP → Proprietà → **Annulla blocco** prima di decomprimere.
**macOS**: scaricare `ProjectViewer-…-macos.zip`, decomprimerlo, doppio clic su **Project Viewer.command** (la prima volta: tasto destro → Apri).
**iPad / iPhone / Android**: https://project-viewer-organizer.github.io/project-viewer/

Interface in English and Italian · Interfaccia in italiano e inglese · GPL-3.0-or-later

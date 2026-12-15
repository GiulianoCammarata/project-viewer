# Project Viewer & Organizer: user manual

Manual version: **2.3.0**, 15/12/2026. Open it with the **?** button at the top right or with **F1**.

**PVM** is the short name of **Project Viewer & Organizer**: it appears in the logo, in the window title ("PVM · project name") and in the footer with the version. This manual uses "PVM" and "Project Viewer" interchangeably.

Project Viewer shows the contents of a project folder (drawings, IFC models, reports, spreadsheets, images) **without changing anything**. It works offline. There are two versions:

- **PC (Windows and Mac)**: reads a folder on the computer directly.
- **Web app (iPad, Android, any browser)**: opens a folder or ZIP chosen on the device.

## 1. Starting and choosing the project

1. Start **Project Viewer**: `Project Viewer.exe` on Windows, `Project Viewer.command` on Mac.
   The first time Windows may show **"Windows protected your PC"** (SmartScreen), because the program is not digitally signed: click **More info → Run anyway** (only once). To avoid it, right-click the downloaded ZIP → Properties → **Unblock** before unzipping. On the Mac, the first time: right-click → Open.
2. Choose the project folder with the built-in browser. **⌂ Home** lists Dropbox, Desktop, Documents and the drives; **↑ Up** goes one level up. You can also paste a path.
3. To switch project use **📂 Open another project…**.

Closing the window ends the program.

## 2. File list

- **Search**: type part of a name or path. Wildcards `*` (any text) and `?` (one character) work.
- **Chapter**: shows one folder only (with its subfolders). You can also press **◎** next to a folder. **↑ Up** and **Whole project** go back.
- **Type filters**: written in full (CAD drawings, IFC models, Word, Excel and sheets, Images, Bills of quantities, GIS maps, 3D models, Texts, Archives, Other) with the extensions found below them; hover to see the full list. Each file appears **only once**: if 12 files or fewer match and they are in two or more folders, they are listed directly at the top (with the folder name) and the tree is not repeated; if they are all in one folder, only the tree is shown, opened on that folder.
- **Tooltips**: rest the mouse on a button to see what it does.
- **Latest versions only**: hides superseded revisions.
  - If the name contains `revNN`, `VersNN`, `_vN` or a revision letter, the highest revision wins.
  - If the name has no revision, files with the same name are compared, ignoring dates, copies and words such as *old*, *final*, *draft*, *(1)*, *- Copy*. The one with the **most recent modification date** wins. The date is shown next to the name (★ = most recent).
- **⟳ Reload files** (F5) refreshes the list. It also refreshes by itself every 30 s.
- **⟳ Reload** (above the view, `Shift+F5`) reads the open file again from disk, e.g. after a calculation has rewritten it.
- **⟲ Close all and reload** (at the top, `Ctrl+F5`) closes all open views (detached windows too), clears the program's memory and re-reads the file list. Files are not reopened automatically: those reopened from the list are read again from disk, so you are sure to see the latest saved versions. With **● Auto refresh** on (chapter 7) open files update without pressing anything.
- **☰ List** hides or shows the list, to widen the view.

## 3. Viewing files

Click a file and it opens in a tab. Main formats:

| Type | How it is shown |
|---|---|
| PDF | browser viewer (zoom, search, print) |
| DWG, DXF | vector drawing with layers, zoom and measuring |
| 3D DXF | orange **DXF 3D** badge (name containing «3D»): opens in axonometry with 3D orbit (left rotates, right/middle/Shift pans), views *File view* (the one saved in the DXF), *Plan*, *Iso SW/SE/NE/NW*, *Front*, *Side*, axonometric or perspective, layers, texts. Every DXF also has the **🧊 3D view** button, which says «3D drawing» when it finds Z values; *2D view* goes back to the plan. **⤢ Zoom all** (or double click) and **⬚ Zoom window** frame only the layers that are on. **⇩ Create IFC** writes a new IFC file, in the schema chosen in ⚙ Settings → IFC models (IFC2x3, IFC4 or IFC4.3; IFC4 by default), `<name>_da_DXF.ifc`, to Downloads; the DXF is not touched. It has one element per entity or block, grouped by layer, with the class guessed from the layer name. Faces become triangulated surfaces; 3D lines become 3 cm graphic pipes, which is not the real diameter. Only the geometry is exported, not BIM data. 3D surfaces are read when they are 3DFACE or POLYFACE (polyface meshes); MESH entities are not drawn ("No drawable geometry"): scripts that write 3D DXF should use POLYFACE. |
| IFC | 3D model (see chapter 4) |
| DOCX | paged preview; DOC, RTF, PPT need Office installed (converted to PDF on a temporary copy) |
| XLSX, XLS, CSV | sheets with formulas recalculated |
| Images, text, video | browser viewers |
| P7M | extracts and shows the signed document |
| XPWE bills of quantities (PriMus) | **📄 Document** view like the A4 printout (carried-forward totals, summary, prices in words) or **▦ Table**; Summary, Bill, Price list, Analyses, General data tabs; search; **⇩ Excel** |
| ZIP, RAR, 7Z, TAR archives | browse the content without extracting; open any file inside. **🗜** below the list compresses one or more folders to ZIP or 7Z (RAR if WinRAR is installed) into the Downloads folder |
| Images (also TIFF, HEIC) | mouse-wheel zoom, rotation, EXIF data and GPS position, ← → for the other images of the folder; a georeferenced TIFF also opens as a map |
| 3D models and point clouds | STL, OBJ, glTF/GLB, PLY, 3MF, STEP, IGES; LAS, LAZ, XYZ, E57: orbit, views, section, measurements |
| GIS maps | shapefile (with DBF and PRJ), GeoJSON, KML/KMZ, GPX, GeoTIFF; **＋ Add layer** with the other GIS files of the folder |
| Text and calculation results | also .idf, .err, .out, .dat, .inp…: EnergyPlus objects in bold, Warnings in yellow, Severe/Fatal in red |

Above the view you find **Print preview**, **Print with Windows…** (printer or plotter, paper size, copies), **Show in folder** and **Open with program…**.

### 🔒 Read-only and "Open with program…"

Project Viewer **views and prints, it never changes** the project files (the "🔒 Read-only" label at the top). Editing is only done by explicit choice, **outside the viewer**:

1. **Open with program…** opens a window warning that you are leaving the viewer;
2. choose the program: the one set in ⚙ Settings for that file type, the system **default**, or **pick one now from the list of installed programs** (e.g. FreeCAD for IFC files), with a search box and the programs *recommended* for that file type at the top; if a program is not listed, *"Not listed: find the .exe file…"*. The Windows "Open with" window is also available; on the Mac the list of applications. The *Remember the chosen program* tick sets it for that file type (change it in ⚙ Settings, which uses the same list). If the file type has no default program, picking one now is offered automatically;
3. by default a **temporary read-only copy** is opened (in `%LOCALAPPDATA%\ProjectViewer\aperti`, removed after 7 days): the project file stays untouched;
4. only by ticking **"Allow changes to the original file"** (with confirmation) is the real file opened, and saving changes it.

In ⚙ Settings → *Open with program* you can assign a program to each extension (e.g. `dwg` → nanoCAD, `ifc` → a BIM viewer).

## 4. IFC models

- **Orbit**: left button rotates, right button pans, wheel zooms.
- **Framing** (only visible disciplines and elements count):
  - **⛶ Fit** (`Z`): the building, that is the main part, without isolated far-away elements (e.g. a connection hundreds of metres long);
  - **⊞ All** (`Shift+Z`): everything visible;
  - **◎ Selection**: the selected or isolated elements;
  - **⬚ Window**: drag a rectangle over the part to enlarge.
  Grid and ground adapt to the visible area: switching off a far-away discipline (e.g. the power connection) brings the building back to full scale.
- **Walk** (on foot): eyes 1.6 m above the floor, gravity (you go up and down with the slabs); walls and services stop you at 30 cm, **doors can be walked through**. The `C` key turns collisions off and on to pass a wall.
- **Fly** (free flight): no gravity and no collisions, you pass through walls and slabs and rise above the building with `E`/`Q` or `PgUp`/`PgDn`.
- Walk and Fly controls: `W A S D` or arrows, mouse to look (click the view for mouse-look, or drag), `Shift` faster, `Esc` to exit.
- **Start** (Navigation panel): *from the current view* (Fly starts where you are, even outside; Walk drops onto the floor of the room at the centre of the screen), *from the centre of the building*, from a room chosen in **Viewpoints**, or with **📍 Enter with a click on the floor**.
- **Measure**: two clicks on the model.
- **✦ Realistic**: materials (plaster, concrete, glass, steel, copper, galvanised sheet…) and sunlight with shadows and reflections. Press it again to go back to **discipline colours**.
- **✂ Section**:
  - **Horizontal (z level)** or **Vertical (x or y)**: move the plane with the slider. **Invert** changes the cut side.
  - **Section box**: six sliders (x, y, min/max level) isolate part of the building.
  - **Cut fill**: colours the cut parts as in a CAD section.
- **Storeys**: *Solo* shows one storey, *Plan* cuts at +1.20 m, plus an exploded view. The **Explode** menu chooses how the model is separated: *by storey* (storeys rise one above the other), *by room* (rooms and their contents move away from the centre and appear as coloured volumes) or *by discipline* (architecture, HVAC, electrical… stacked); the slider sets the distance.
- **✂ Section** (`X` key, orange button; also works in Walk and Fly) is a switch: pressed again, or with *✕ Remove section*, the model is whole again. Buttons: *⬓ Horizontal*, *◧ Vertical x* (east-west), *◨ Vertical y* (north-south), *▣ Box*, or **On a surface**: click a wall, slab or element and the plane becomes parallel to that face; the slider moves it through the model, *Invert* keeps the other part.
- **Quality** (in the toolbar and in ⚙ Settings): *Basic* = fast drawing; *High* = contact shading in edges and corners, thin edges, anti-aliasing, crisp shadows around the walker; *Maximum* = as High at full resolution (dedicated graphics card).
- **Moving the view** (pan): right or middle button, or **Shift + left**, or the **✥ Pan** button then left. On tablets: two fingers. In DWG/DXF drawings any button pans.
- **Side panels** (☰ Models, ☰ Properties). The mode is chosen in ⚙ Settings:
  - **fixed**: closed with ☰;
  - **auto-hide**: only a thin edge stays visible, and the panel opens when the mouse passes over it (☰ pins it open);
  - **floating**: windows you move with the green bar and resize from the corner.
- **IFC schema**: PVM reads IFC2x3, IFC4 and IFC4.3 by itself. In the *IFC models* list the schema is shown next to the name of each open file (e.g. "· IFC4"; hover for the full name), and also in the opening message. It shows at once whether a model comes from a program exporting a schema other than the one agreed in the BIM specification.
- **On-the-fly federated model**: in the *Project IFC models* list tick the files to overlay (e.g. architecture + HVAC) and press **⧉ Federate selected**; clicking a name adds it to the models already open. Below the list each open file can be **Hidden** or **Shown**. The files are not changed.
- **⚠ Check clashes**: first compares the extents of the visible elements, then really checks their triangles. Only elements that penetrate each other or sit inside each other are reported, with the chosen minimum overlap (2-25 cm). The *also within the same discipline* tick also checks, for example, H2 pipes against H2 pipes.
  - **Rules…**: pairs of elements that touch by construction (column×slab, wall×slab, beam×column, door×wall…). They can be switched off, added or restored. Clashes of these pairs **do not disappear**: they stay in the list **in grey** as *false positives*. The **Show false positives** tick shows or hides them.
  - List: grouped by discipline pair, then by type pair (e.g. *ARC × H2 → Slab × Pipe: 64*). Each row has a **status**: *Open*, *Accepted* or *False positive*. The status is saved on this PC. Clicking a row isolates the two elements: the larger one turns transparent, the smaller one yellow.
  - **How to bring clashes back into the modelling software**:
    - **⇩ BCF** creates a *.bcfzip* file (BCF 2.1, the buildingSMART standard for exchanging issues between BIM programs). It holds one topic per clash, with title, status, description, camera viewpoint, image and the **IFC GUIDs** of both elements (A red, B blue). Open it in the modelling software through its BCF tool (in Revit, Archicad, Tekla, BlenderBIM and others, usually a plug-in or a «BCF», «Issues» feature). The software takes you straight to the elements to fix. After fixing, export a new IFC, reopen it here and run the check again.
    - **⇩ Excel**: list with status, classes, names, GUIDs, files and x, y, z coordinates of each clash centre, for the modeller or for meetings.
    - **⎙ PDF report**: one card per clash with image and data, to print or save as PDF.
    - Exports follow the categories: *real clashes*, *penetrations* (duct, pipe or tray passing right through a wall, slab, beam or footing: opening, sleeve or fire sealing needed), *embedded* (services fully inside a building element) and *false positives*. The PDF report has a summary, one picture per real clash and compact tables for the rest; Excel has a Summary sheet and one sheet per category. Files go to the Downloads folder.
- **🤖 Comment with AI** (under the clashes): prepares a text with a summary by category and discipline pair and the list of real clashes and penetrations (names, penetration depth, coordinates). The AI tab opens (see ch. 6): Claude suggests priorities, probable causes, what to change and which discipline should do it, and the list of openings to coordinate.
- **✔ Check model** (rules on the visible elements; thresholds can be changed in the panel and must be checked against the project's standards):
  - *Missing data*: elements without a name, a type (IfcRelDefinesByType), a material or a storey; repeated GlobalIds.
  - *Maintenance clearances*: in front of switchboards and transformers (default 1.0 m) and on at least one side of equipment (pumps, AHUs, compressors, tanks…: 0.6 m) the space from 10 cm above the base up to 2 m must be free. Clicking a row isolates the element (yellow) and what is in the way (transparent), and shows the zone to clear in orange.
  - *Doors and escape routes*: width of doors (0.80 m) and exits (1.20 m; exits recognised by name: "exit", "emergency", "uscita", "esodo"…) and straight-line distance from the farthest point of each room to the nearest exit (45 m). It is an estimate: the real route must be checked.
  - *Consistency*: elements lying at the level of a storey other than the one they are assigned to; rooms without a name.
  - Exports as for clashes: **⇩ BCF** (one issue per element), **⇩ Excel** (summary and one sheet per rule), **⎙ PDF report**. **🤖 Comment with AI** asks Claude what to fix first and how, and whether the thresholds look appropriate.
- **Multiple selection**: click = one element (yellow); **Ctrl+click** adds or removes; **＋ Add** does the same without Ctrl (tablets); **⬚ Window select**: dragging to the right takes the elements fully inside the rectangle, dragging to the left also those it touches (as in CAD), with Ctrl they are added; **✕ Deselect** or Esc clears everything. With several elements the panel shows the count, overall size, counts by discipline and class and the list (click = properties of that element). **Hide**, **Isolate**, **Transparent**, **Zoom selection** and the **F** key apply to the whole group.
- Selected element: **Hide**, **Isolate**, **Transparent**, **Show all**. Its IFC properties appear in the right panel.
- **PNG** saves an image of the view; **Print** sends it to the printer.

## 5. Comparing files and folders

At the top, **▣ One / ▥ Side by side / ❐ Windows** sets how the open files are shown:

- **One**: one tab at a time.
- **Side by side**: all open files next to each other, up to 4 columns.
- **Windows**: free windows that you move by the title bar and resize from the bottom-right corner.

The file with the green bar is the active one; print and open buttons act on it.

**Comparing two folders**:

1. Press **⇄** on the first folder (folder A).
2. Press **⇄** on the second folder (folder B).

A table opens with the files matched by path:

- *Different*: same place but different size or date; the newer one is shown in green.
- *Different revision*: same document, different revNN.
- *Only in A* and *Only in B*.
- *Same*.

**Side by side** opens the two files next to each other.

### Content differences (PDF, Word, Excel)

With a PDF, Word (DOCX), PowerPoint (PPTX), text/CSV or Excel file open, the **≠ Compare…** button offers the other versions of the same document and the open files of the same type; you can also pick any other file. In the folder comparison, the **≠ Differences** button does the same for that row.

- *Text* (PDF, Word, PowerPoint, TXT, CSV): two columns, A (older) on the left and B (newer) on the right. Red struck-through = only in A, green = only in B; in changed lines the single words are highlighted. Equal lines are collapsed ("… N equal lines"), **▲ Previous / ▼ Next** jump between differences, **Only differences** hides the rest. The text is compared, not the layout: a changed drawing or picture is not reported.
- *Excel* (XLSX, XLS, ODS): for each sheet, the list of changed, added or removed cells, with value and formula; sheets found in only one file are reported.

**🤖 Explain the differences** (at the top of the comparison): prepares the list of the changed lines or cells only and asks Claude what changed in substance, what only in form, and what to check in the other documents.

The comparison runs on your computer or tablet: files are neither sent anywhere nor changed. Very old DOC and XLS files must first be saved in the new format; image-only PDFs (scans) have no text to compare.

## 6. Project summary

**Σ Summary** covers the whole project, or the chapter chosen with ◎.

- **Overview (free, computed on the device)**:
  - number of files and folders, and total size;
  - dates, file types and folders;
  - documents with several revisions, and superseded revisions;
  - latest modified files, largest files, possible duplicates.
- **Content summary with artificial intelligence**, only on request:
  1. **① Prepare the text for Claude** builds the folder index and short excerpts of reports, Word documents, sheets and PDFs. You can check the text before using it.
  2. **📋 Copy and open claude.ai** (*free*): paste (Ctrl+V) into the chat and send. It uses your Claude subscription at no extra cost. **💾 Save .txt** saves the text to a file.
  3. **⚡ Send with my API key** (*optional, pay-as-you-go*): the program asks for the summary and shows it. The estimated cost appears before sending, usually a few cents.
  4. **🖥 Local model (Ollama)**, PC only: if Ollama is installed, the summary is free and stays on the computer.

### Other artificial-intelligence features

They all open the same **AI tab**: the text to be sent is visible and editable, and you choose the route (claude.ai free by copy and paste, API key with cost estimate, local Ollama). Nothing leaves the device until you press a send button.

- **🤖 Analyse** (on the open file: PDF, Word, Excel, PowerPoint, text): AI tab for one document with the **Type of analysis** menu:
    - **Summary**: purpose, main values, requirements and open points;
    - **Grammatical analysis**: grammar, syntax, punctuation, typos and technical style, in a table with page, original text and proposed correction;
    - **Semantic analysis**: logical coherence, ambiguous sentences, terms used inconsistently (with a proposed glossary), unsupported statements, internal contradictions, vague requirements;
    - **Exegetical analysis on a topic**: type the topic (e.g. «ventilation of hydrogen rooms»); the AI reconstructs what the document says on it, the standards cited, the possible interpretations, the implications and the gaps. For long documents only the pages most relevant to the topic are sent;
    - **Technical review**: same as **🔎 Review**.

  The text carries page numbers, so the AI can cite them. A long document is split into **parts by pages** (menu «Long document, split into parts»): send one part at a time, also in the same claude.ai chat. The usual three ways of sending apply: claude.ai for free, your API key, Ollama.
- **🤖 Ask** (at the top): type a question about the project or the chosen chapter, for example "Which documents mention the seismic class and with which values?". The program prepares the index and excerpts of the documents, putting first those that contain the words of the question; the answer quotes the files it comes from.
- **🤖 Explain the differences** (ch. 5) and **🤖 Comment with AI** for clashes and model check (ch. 4).

AI answers may contain mistakes: always check them against the documents.

### 🔎 Document review

**🔎 Review** (at the top) opens a tab with six checks on the project or on the chapter chosen with ◎ (the tab title says which, e.g. *Review · 02_PROGETTO_ESECUTIVO*). Like the other views, the tab can be **⧉ Detached** to another monitor, **☐ Maximized** and kept up to date with **● Auto refresh**.

Common rules:

- the search runs on the device, free, without sending anything; **🤖 Comment with AI** prepares a text for Claude (claude.ai, API key or local model) only when you ask;
- for each document **only the latest revision** is used (also across folders), and the **PDF** when there is also a Word file;
- every result links to the **file and page** (or Excel sheet) where it was found: one click opens the document;
- every check can be downloaded with **⇩ Excel**;
- these are automatic searches: they show where to look, the decision stays with the designer.

#### 1. Consistency between documents

**▶ Check consistency** reads the latest documents in scope (PDF, Word, Excel, PowerPoint, text; the line at the top says how many) and shows four counters:

| Counter | What it counts |
|---|---|
| citations of superseded revisions | a document cites another one with an old revision (e.g. "R-STR-01 rev01" when the folder holds rev07). Revision-history lines are excluded |
| parameters with different values | classes and parameters that must be unique in the project: importance class, seismic zone, ground category, ag, design life, energy class… |
| data with different values | same label and same unit with different numbers (amounts, powers, flow rates, areas, distances…) |
| data read | how many labelled numeric values were found: it measures how much was checked |

Below the counters:

- the **informative** tables (SIL level, concrete, steel, REI, ATEX zones) list the values found with documents and pages. Different values are normal here, because they refer to different items: they show at a glance, for instance, which functions are SIL 1, 2 or 3 and where this is written;
- the **Same data with different values** table gives, for each data item, the values, file, page and the sentence they come from.

*How to read the results* (real example from a detailed design): "jet fire flame | m" is 13.3 m in a HAZOP sheet and 2 m in the HAZOP report. Reading the quoted sentences shows two different scenarios (full-bore rupture Ø 9 mm and small leak): **not an error**. The different SIL levels in the informative table also refer to different safety functions. "PSV vent outlet | m", instead, is 7.5 m on one ATEX drawing and 5 m on another: two different valves (VS-01 and VS-04), but the finding led to a look at the VS-04 outlet and revealed a **real problem**: with the outlet at 5 m the ATEX zone (8.5 m) reached an air handling unit, a switchboard and the roads, so the outlet was raised to 10.5 m. Even when different values are "justified", the finding must be read on its merits. A transcription error is recognised because the sentence speaks about the **same object** (same room, same machine, same cost item) with two different numbers: then the less up-to-date document must be corrected.

**🤖 Comment with AI** sends only the findings with their context sentences and asks which are real inconsistencies, which are false alarms and which document to correct.

#### 2. Title blocks, document register and dimensions

**▶ Check title blocks and register**:

- for PDF and DXF files with a code or revision in the name it checks that the **code** (or document number), **revision** and **scale** appear in the title block text;
- it compares the **document register** (an Excel file with "registro", "MDR" or "elenco elaborati" in the name) with the folder: documents only in the register, files not registered, different revisions;
- it reports **DXF drawings without dimensions** (no DIMENSION entities and nothing on "quote"/"dim" layers).

#### 3. Reviewer of a single document

Choose a document from the menu (or press **🔎 Review** on the open file); **Review** prepares the full text with page numbers. The AI reports typos, numbers inconsistent within the document, units, superseded standards and chapters missing for that kind of document (calculation report, specification, contract specification…), always with the page.

#### 4. Checklist

Choose a checklist (tender annex, green public procurement criteria, DNSH, fire brigade requirements, client requirements…) in Excel, Word, PDF or text, **from the folder** or **From computer…**: one item per line. **▶ Find the items in the documents** shows, for each item, the pages that probably satisfy it (file, page, similarity %); **🤖 Judge with AI** asks, item by item: satisfied, partial or not found, quoting the page. The Excel result is the basis for a **compliance matrix** to deliver.

#### 5. Reports and cost estimate against the IFC model

Start it from the IFC viewer: with the model (or the federated model) open, press **Σ Quantities** in the "Model quantities" section. PVM counts the visible elements and adds up the lengths of ducts, pipes, cables and cable trays by discipline and class; **🤖 Compare with reports and cost estimate** finds the passages and cost items that mention them and asks the AI where the quantities do not match.

#### 6. Questions to the project with file and page

**🤖 Ask the project** (also from the **🤖 Ask** button at the top) finds the pages most relevant to the question and sends them to the AI with file and page number, so the answer quotes them and can be checked at once.

Always verify the results on the documents.

### Getting a Claude API key

1. Go to **console.anthropic.com** and sign in, or create an account.
2. Under **Billing** buy prepaid credits, for example $5. You can turn on auto-reload.
3. Under **API Keys** create a key and paste it into **⚙ API key…**.

Good to know:

- Credits are used up with each request: it is not a one-off payment.
- The same key works in several programs, which all use the same credits.
- The key is separate from the claude.ai subscription.
- It stays only on your device: it is never in the program or on GitHub. Anyone who downloads Project Viewer uses their own key.

## 7. Organizer: windows, PDF merge, automation

These features and the new 2.2 formats (XPWE, archives, 3D models, GIS, TIFF/HEIC) are in the PC version; the web app for iPad and Android will get them later.

### Windows
- **⧉ Detach** moves the view into a separate window (also on a second monitor); **⇦ Reattach** puts it back. **☐ Maximise** hides bars and list, **⛶ Full screen** uses the whole screen.
- Layouts of the open files: **▣ One**, **▥ Side by side**, **◧ Main** (one large, the others as thumbnails), free windows. **⤢** or a double click on a pane's bar enlarges it and back.

### 📑 PDF merge and cover pages
- **📑 PDF merge** joins PDFs and documents (Word, Excel with Office) from the open tabs or from a folder, in the chosen order, with an initial **table of contents**.
- The **header** fills itself in from each file name (code, title, revision `revNN`, date) and from project data written once (project, client, designer, phase…): **cover page**, **header on every page** or both.
- **🖼 Templates…** opens the **cover page** editor: A4 or A3 portrait/landscape, colour, logo, fields to show and their order, preview. Templates are saved.
- The merged PDF goes to *Downloads\Project Viewer*; it can also be printed.

### ● Auto refresh
When on, an open file that is rewritten (for example by calculation results) reloads by itself and its tab flashes. For heavy models (IFC, 3D, GIS, CAD) a yellow bar **⟳ Refresh the view** appears instead.

### ⚙▶ Automation
Repeated jobs without dialogs:
- **which files**: a folder (with subfolders, types, name with wildcards, latest versions only, changed files only) or a list **⏺ Recorded** by opening the files in the chosen order;
- **what to do**: print or plot on the chosen printer, convert to PDF, PDF merge with cover page, ZIP, document list in Excel, DXF → DWG, PDF → DXF/DWG;
- **when**: by hand, at a time on given days, every N minutes or when the files change (only while the program is open).
Results go to *Downloads\Project Viewer*.

### ⇄ DXF ↔ DWG
On DXF files the **⇄ Save as DWG…** button creates the DWG (version 2000–2018) with **ODA File Converter** (free, https://www.opendesign.com/guestfiles/oda_file_converter), AutoCAD, nanoCAD or another CAD you indicate. It works on a copy; the DWG goes to *Downloads\Project Viewer\DWG*. If ODA is installed, DWG files can also be read with ODA (more faithful); **⇄ Read with LibreDWG / ODA** switches reader.

### ⇄ PDF → DXF / DWG
On PDF files the **⇄ PDF → DXF/DWG…** button turns a **vector** PDF drawing (exported from a CAD or calculation program) into DXF and, if ticked, also DWG:
- lines, polylines, curves (approximated by segments), rectangles and texts are read; each PDF colour becomes a `PDF_RRGGBB` layer with the nearest AutoCAD colour, texts go on the `PDF_TESTI` layer (Arial style, height and width as in the PDF), the sheet border on `PDF_FOGLIO`;
- **units**: millimetres on paper (1 mm of the sheet = 1 unit) or real metres at the drawing scale 1:N; the chosen pages (e.g. `1, 3-5`) are placed side by side in one DXF or one file per page; solid fills become outlines (they can be excluded);
- the DXF (R12, read by every CAD) goes to *Downloads\Project Viewer\DXF*; the DWG is made with the program and version chosen in **⇄ Save as DWG** (ODA File Converter, AutoCAD, nanoCAD…) and goes to *Downloads\Project Viewer\DWG*. The PDF does not change;
- limits: a **scan** (PDF made of images) has no vectors and cannot be converted; dimensions become lines and texts, not associative dimensions; hatches lose their pattern; texts turned into curves by the program that made the PDF stay as lines.
The same conversion is available as an **Automation** action ("Convert vector PDFs to DXF").

## 8. PVM as a design control tool

PVM is not only for looking at files: it works as a **control module of the design chain**. In parametric design (FEE, *Front End Engineering*: design data → calculation routines → documents and IFC model) every calculation chain ends by writing reports, drawings, cost estimate and IFC into the project folder; PVM reads that folder **without changing it** and checks that the results are consistent with each other. It is therefore the tool for the **designer's self-check**, before the external design verification.

### What it checks and with which function

| Control level | Question | PVM function |
|---|---|---|
| Completeness | Are all promised documents there, in their latest revision? | List with *Latest versions only*, **Σ Summary**, document register (Review 2), **checklists** (Review 4) |
| Form | Are code, revision, scale and dimensions present and right? | Title blocks, register and dimensions (Review 2) |
| Content of a single document | Typos, inconsistent numbers, superseded standards, missing chapters? | Reviewer (Review 3), **🤖 Analyse** |
| Consistency between documents | Does the same data have the same value in reports, drawings, sheets and cost estimate? Are superseded revisions cited? | Consistency (Review 1), **≠ Compare** between revisions |
| IFC model | Is the model complete and clash-free? Does it respect maintenance clearances and escape routes? Is the schema the agreed one? | **⚠ Check clashes** with BCF, **✔ Check model**, IFC schema in the Models list, on-the-fly federation |
| Model vs documents | Do model quantities match the cost estimate and reports? | **Σ Quantities** + comparison with reports and cost estimate (Review 5) |
| Updates | After a recalculation, am I looking at the regenerated files? | **● Auto refresh**, folder comparison (previous vs current revision) |
| Specific questions | Where does it say…? With which value? | **🤖 Ask** with file and page (Review 6) |

### How it fits in the work cycle

1. A calculation chain (or a change) produces or reissues documents and IFC (discipline and federated models).
2. In PVM open the relevant chapter with ◎ and run **🔎 Review**; on the IFC run **⚠ Clashes**, **✔ Check model** and **Σ Quantities**.
3. Download the findings as Excel/BCF/PDF: they become the phase's **control register** (issue, document and page, outcome, action).
4. Correct **the data or the routines**, not the single file by hand, and run the chain again; repeat the check until the open findings are only justified false alarms.
5. At the end of the phase the control register and the Excel/BCF files document the self-check, to be attached to the methodology report and made available to the verifier.

PVM does not sign or approve: automatic checks and AI comments show **where to look**; assessment and responsibility stay with the designer. The project's numerical values come only from the calculation routines, never from the AI.

## 9. ⚙ Settings

All options in one place. They are saved only on this device.

- **Appearance**: language, and font size of the list and menus.
- **Files to show**:
  - visible file types;
  - latest versions only;
  - date rule for files without a revision;
  - automatic reload.
- **Layout**: list visible at start-up; open files shown one at a time, side by side or as windows.
- **IFC models**: fixed, auto-hide or floating panels; realistic rendering at opening; **IFC schema of created files** (for the IFC files PVM writes, e.g. with *⇩ Create IFC* from 3D DXF):
  - **IFC2x3**: for older programs or specifications that require it (surfaces as IfcFaceBasedSurfaceModel, ducts and pipes as IfcFlowSegment);
  - **IFC4** (default, recommended);
  - **IFC4.3 ADD2**: infrastructure and recent programs.
  Reading recognises all three schemas, whatever the choice.
- **Artificial intelligence**: API key and model. Opus 5.5 is recommended; Sonnet 5.5 and Haiku 5.5 are cheaper.

**Save and apply** reloads the window. **Restore defaults** goes back to the initial settings; language and API key are kept.

## 10. Keyboard shortcuts

| Key | Action |
|---|---|
| F1 | this manual |
| F5 | reload the file list |
| Shift+F5 | reload the open file from disk |
| Ctrl+F5 | close all views and re-read the list |
| Ctrl+P | print preview |
| Ctrl+Shift+P | print with Windows or Mac |
| T (IFC) | show or hide the ground |
| W A S D, Q E, Shift, Esc (IFC) | Walk and Fly |
| C (IFC, Walk) | collisions on/off |
| Z / Shift+Z (IFC) | Fit / Zoom all |
| F (IFC) | frame the selected element |
| Shift + left, right, middle | move the view (pan) |
| X (IFC) | opens/closes Section |
| Ctrl+Shift+S / M / F | detach the view / maximise / full screen |

## 11. Privacy and security

- The program **reads** files and never changes them (🔒 read-only). Conversions (DOC, PPT…) run on temporary copies; "Open with program…" opens a read-only copy by default.
- On PC the built-in server answers only to this computer (127.0.0.1).
- No data leaves the device unless you ask for it:
  - with **Copy and open the chosen AI**, you paste the text yourself;
  - with an API key, the prepared text is sent to Anthropic.

## 12. Updating this manual

The manual is written in `manual/MANUALE.it.md` and `manual/MANUAL.en.md`. With every new version of the program:

1. update the manual;
2. run `python tools/build_manual.py`, which regenerates the `aiuto.html` page of the PC version and of the web app.

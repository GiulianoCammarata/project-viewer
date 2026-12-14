// Project Viewer - lingua dell'interfaccia (IT/EN) - i18n.js 2.0.0 (14/12/2026)
// Il codice dell'interfaccia è scritto in italiano; in inglese i testi visibili vengono tradotti al volo
// (nodi di testo e attributi title/placeholder/aria-label), senza toccare nomi di file e contenuti dei documenti.
// Lingua: scelta salvata (localStorage 'pv-lingua'), altrimenti quella del sistema (it* = italiano, altro = inglese).
(function () {
  'use strict';
  let L = null;
  try { L = localStorage.getItem('pv-lingua'); } catch (e) {}
  if (L !== 'it' && L !== 'en') L = /^it\b/i.test(navigator.language || '') ? 'it' : 'en';
  window.PV_LINGUA = L;
  document.documentElement.lang = L;
  // blocchi lunghi scritti in due lingue: <div data-solo="it">…</div><div data-solo="en">…</div>
  const st = document.createElement('style');
  st.textContent = 'html[lang=en] [data-solo=it],html[lang=it] [data-solo=en]{display:none!important}';
  document.head ? document.head.appendChild(st) : document.documentElement.appendChild(st);

  const EN = {
"(scritto da un programma che non calcola, es. uno script Python): i valori in": "(written by a program that does not calculate, e.g. a Python script): values in",
"(valore calcolato da Project Viewer)": "(value calculated by Project Viewer)",
", che li fa ricalcolare da Excel su una copia.": ", which has Excel recalculate them on a copy.",
": due clic sul modello.": ": two clicks on the model.",
": inquadra l'elemento.": ": zoom to the element.",
": sinistro ruota, destro sposta, rotella zoom.": ": left button rotates, right pans, wheel zooms.",
"A capo": "Wrap",
"API sconosciuta": "Unknown API",
"ATTENZIONE: elenco troncato (troppi file)": "WARNING: list truncated (too many files)",
"Accesso consentito solo da questo PC": "Access allowed only from this computer",
"Adatta": "Fit",
"Adatta alla finestra (doppio clic)": "Fit to window (double-click)",
"Altro": "Other",
"Analisi del DXF…": "Parsing the DXF…",
"Anteprima di stampa": "Print preview",
"Anteprima e stampa del browser (Ctrl+P)": "Browser print preview (Ctrl+P)",
"Antincendio": "Fire protection",
"Apertura del PDF…": "Opening the PDF…",
"Apre il PDF con lo stesso nome nella stessa cartella": "Opens the PDF with the same name in the same folder",
"Apre il file con il programma predefinito del Mac": "Opens the file with the default Mac app",
"Apre il file con il programma predefinito di Windows": "Opens the file with the default Windows program",
"Apre il file in Anteprima con la finestra Stampa del Mac: stampante, copie, formato carta (⌘⇧P)": "Opens the file in Preview with the Mac Print dialog: printer, copies, paper size (⌘⇧P)",
"Apre un altro progetto": "Open another project",
"Apre uno o più file .ifc dal PC (si possono anche trascinare nella vista)": "Opens one or more .ifc files from the computer (you can also drag them into the view)",
"Apre uno o più file .ifc dall'app File": "Opens one or more .ifc files from the Files app",
"Apri": "Open",
"Apri IFC dal PC…": "Open IFC from computer…",
"Apri IFC…": "Open IFC…",
"Apri con il programma CAD del PC (es. nanoCAD)": "Open with the CAD program on your computer",
"Apri con il programma predefinito": "Open with the default program",
"Apri con programma": "Open with program",
"Apri lo ZIP del progetto…": "Open the project ZIP…",
"Apri progetto…": "Open project…",
"Apri questa cartella come progetto": "Open this folder as a project",
"Apri singoli file…": "Open single files…",
"Apri un modello dall'elenco a sinistra o trascina qui un file .ifc.": "Open a model from the list on the left or drag an .ifc file here.",
"Apri un progetto": "Open a project",
"Apri una cartella di progetto": "Open a project folder",
"Apri una cartella…": "Open a folder…",
"Architettonico": "Architecture",
"Archivio RAR: non leggibile sul dispositivo.": "RAR archive: cannot be read on this device.",
"Archivio compresso dentro il progetto: aprirlo da solo con «Apri ZIP».": "Compressed archive inside the project: open it on its own with «Open the project ZIP».",
"Archivio compresso: aprirlo con WinRAR.": "Compressed archive: open it with 7-Zip or WinRAR.",
"Archivio compresso: aprirlo con il programma del PC (es. WinRAR).": "Compressed archive: open it with a program on your computer (e.g. 7-Zip).",
"Asse del piano di sezione": "Section plane axis",
"Avanti": "Forward",
"Avvio…": "Starting…",
"Cammina": "Walk",
"Cammina / Vola": "Walk / Fly",
"Capitolo": "Chapter",
"Caratteri…": "Fonts…",
"Caricamento del modello…": "Loading the model…",
"Caricamento…": "Loading…",
"Cartella superiore": "Parent folder",
"Cartella utente": "Home folder",
"Categorie IFC": "IFC categories",
"Cerca (nome o percorso; jolly * e ?)…": "Search (name or path; wildcards * and ?)…",
"Cerca file": "Search files",
"Cerca nel progetto (nome o percorso; jolly * e ?, es. *DRA*Vers_00?.pdf)…": "Search the project (name or path; wildcards * and ?, e.g. *PLAN*rev0?.pdf)…",
"Chiudi": "Close",
"Chiudi tutti i modelli": "Close all models",
"Clic su un elemento per vederne le proprietà.": "Click an element to see its properties.",
"Collisioni con pareti e impianti": "Collisions with walls and services",
"Colori per disciplina (altrimenti colori IFC)": "Colours by discipline (otherwise IFC colours)",
"Come portare il progetto su Android": "How to bring the project to Android",
"Come portare il progetto sull'iPad": "How to bring the project to the iPad",
"Condivide la vista attuale come immagine PNG ad alta risoluzione (IFC, DWG, DXF)": "Shares the current view as a high-resolution PNG image (IFC, DWG, DXF)",
"Condivide o stampa la vista corrente (foglio di condivisione del dispositivo)": "Shares or prints the current view (device share sheet)",
"Condivide o stampa la vista corrente (foglio di condivisione dell'iPad / di Android)": "Shares or prints the current view (iPad / Android share sheet)",
"Condividi / Apri in…": "Share / Open in…",
"Condividi vista": "Share view",
"Conversione LibreOffice non riuscita": "LibreOffice conversion failed",
"Conversione del DWG…": "Converting the DWG…",
"Conversione non prevista": "Unsupported conversion",
"Converte con Excel una copia del file in PDF con le impostazioni di stampa del foglio": "Converts a copy of the file to PDF with Excel, using the sheet's print settings",
"Converte con Microsoft Word una copia del file in PDF: impaginazione identica all'originale, equazioni e campi compresi": "Converts a copy of the file to PDF with Microsoft Word: layout identical to the original, including equations and fields",
"Costruzione del disegno…": "Building the drawing…",
"DGN versione 8 (MicroStation V8 / CONNECT)": "DGN version 8 (MicroStation V8 / CONNECT)",
"Destra": "Right",
"Dimensione reale": "Actual size",
"Discipline": "Disciplines",
"Disco": "Drive",
"Disegno": "Drawing",
"Disegno firmato": "Signed drawing",
"Disegno · Project Viewer": "Drawing · Project Viewer",
"Distanza tra due punti (Esc per uscire)": "Distance between two points (Esc to exit)",
"Distanza tra i piani nella vista esplosa": "Distance between storeys in the exploded view",
"Documenti": "Documents",
"Dropbox, Desktop, Documenti, dischi": "Dropbox, Desktop, Documents, drives",
"Elemento selezionato": "Selected element",
"Elenco non disponibile. Si possono comunque aprire file con «Apri IFC…».": "List not available. You can still open files with «Open IFC…».",
"Elenco non disponibile: avviare Project Viewer. Si possono comunque aprire file con «Apri IFC dal PC».": "List not available: start Project Viewer. You can still open files with «Open IFC from computer».",
"Elenco non disponibile: avviare con AVVIA_PROJECT_VIEWER.bat. Si possono comunque aprire file con «Apri IFC dal PC».": "List not available. You can still open files with «Open IFC from computer».",
"Elettrico": "Electrical",
"Errore": "Error",
"Espande o chiude tutte le cartelle": "Expand or collapse all folders",
"Estrazione del documento firmato (CAdES .p7m)…": "Extracting the signed document (CAdES .p7m)…",
"File .p7m non riconosciuto": "Unrecognised .p7m file",
"File non trovato": "File not found",
"File scelti": "Selected files",
"Filtra layer": "Filter layers",
"Filtra layer…": "Filter layers…",
"Finestra Stampa aperta in Anteprima.": "Print dialog opened in Preview.",
"Finestra Stampa di Windows: scelta di stampante o plotter, copie, formato carta (Ctrl+Maiusc+P)": "Windows Print dialog: printer or plotter, copies, paper size (Ctrl+Shift+P)",
"Finestra di Windows aperta (guardare anche dietro)…": "Windows dialog open (it may be behind this window)…",
"Finestra di Windows…": "Windows dialog…",
"Firma 'detached': il documento non è contenuto nel .p7m": "Detached signature: the document is not contained in the .p7m",
"Foglio di condivisione dell'iPad: Stampa (AirPrint), Salva in File, AirDrop, Apri in…": "Share sheet: Print (AirPrint), Save to Files, AirDrop, Open in…",
"Foglio vuoto": "Empty sheet",
"Formato Office da convertire": "Office format to convert",
"Formato senza anteprima": "Format without preview",
"GDAL/ogr2ogr non trovato sul PC: necessario per leggere i DGN V7 (es. installando QGIS)": "GDAL/ogr2ogr not found on this computer: needed to read DGN V7 (e.g. install QGIS)",
"Gas tecnici": "Technical gases",
"IFC · Project Viewer": "IFC · Project Viewer",
"Idrico-sanitario ACS": "Plumbing DHW",
"Idrogeno H2": "Hydrogen H2",
"IfcSpace non letti": "IfcSpace not read",
"Il DGN V7 richiede la conversione con GDAL, che sul dispositivo non è disponibile.": "DGN V7 needs conversion with GDAL, which is not available on this device.",
"Il file contiene": "The file contains",
"Il file non è un archivio ZIP valido (o è incompleto).": "The file is not a valid ZIP archive (or it is incomplete).",
"Il file si apre in Anteprima con la finestra Stampa del Mac: scegli stampante, copie e, in «Formato», carta e orientamento.": "The file opens in Preview with the Mac Print dialog: choose printer, copies and, under «Page Setup», paper and orientation.",
"Il file è protetto da password nello ZIP: non si può leggere.": "The file is password-protected in the ZIP: it cannot be read.",
"Il formato DGN V8 è proprietario di Bentley e non esistono lettori liberi: nessun programma gratuito lo converte in modo affidabile.": "DGN V8 is a proprietary Bentley format and there are no free readers: no free program converts it reliably.",
"Il modello non contiene piani (IfcBuildingStorey). Usare la Sezione orizzontale.": "The model has no storeys (IfcBuildingStorey). Use the horizontal Section.",
"Immagine non valida": "Invalid image",
"Immagine troppo grande": "Image too large",
"Impaginato Word (PDF)": "Word layout (PDF)",
"Impianti speciali": "Special systems",
"Impossibile visualizzare il file": "Unable to display the file",
"Indietro": "Back",
"Ingrandisci": "Zoom in",
"Inquadra": "Fit view",
"Inquadra tutto": "Zoom to fit",
"Inquadra tutto il disegno": "Zoom to the whole drawing",
"Installando QGIS (gratuito) Project Viewer lo troverà da solo al prossimo avvio e mostrerà il disegno, con i layer (livelli).": "If you install QGIS (free), Project Viewer will find it at the next start and show the drawing, with its layers (levels).",
"Inverte il lato tagliato": "Flip the cut side",
"Inverti": "Flip",
"Isola": "Isolate",
"La stampa diretta è disponibile quando Project Viewer gira su Windows o su Mac.": "Direct printing is available when Project Viewer runs on Windows or Mac.",
"Larghezza pagina": "Page width",
"Layer": "Layers",
"Le cartelle senza questi file sono nascoste.": "Folders without these files are hidden.",
"Le immagini TIFF non sono supportate dai browser: usare “Apri con il programma predefinito”.": "TIFF images are not supported by browsers: use “Open with the default program”.",
"Le immagini TIFF non sono supportate qui: usare «Condividi / Apri in…».": "TIFF images are not supported here: use «Share / Open in…».",
"Lettura dei file…": "Reading the files…",
"Lettura del documento…": "Reading the document…",
"Lettura del file…": "Reading the file…",
"Lettura del foglio di calcolo…": "Reading the spreadsheet…",
"Lettura dell'elenco…": "Reading the list…",
"Lettura dell'indice dello ZIP…": "Reading the ZIP index…",
"Lettura della cartella…": "Reading the folder…",
"Lettura…": "Reading…",
"Lingua": "Language",
"Locali (altezza occhi 1,6 m)": "Rooms (eye height 1.6 m)",
"Maiusc": "Shift",
"Manda a capo le righe lunghe": "Wrap long lines",
"Meccanico": "Mechanical",
"Misura": "Measure",
"Misura la distanza tra due punti": "Measure the distance between two points",
"Misura: clic su due punti del modello. La distanza appare qui e nel pannello.": "Measure: click two points on the model. The distance appears here and in the panel.",
"Misura: primo punto…": "Measure: first point…",
"Misura: secondo punto…": "Measure: second point…",
"Modelli IFC del progetto": "Project IFC models",
"Modelli chiusi.": "Models closed.",
"Modello IFC": "IFC model",
"Mostra il file in Esplora risorse": "Show the file in File Explorer",
"Mostra il file nel Finder": "Show the file in the Finder",
"Mostra in cartella": "Show in folder",
"Mostra nel Finder": "Show in Finder",
"Mostra o nasconde i layer": "Show or hide layers",
"Mostra o nasconde il pannello dei modelli (a sinistra)": "Show or hide the models panel (left)",
"Mostra o nasconde il pannello delle proprietà (a destra)": "Show or hide the properties panel (right)",
"Mostra o nasconde il terreno (tasto T)": "Show or hide the ground (key T)",
"Mostra o nasconde l'elenco dei file": "Show or hide the file list",
"Mostra o nasconde l'elenco dei file: la vista si allarga": "Show or hide the file list: the view gets wider",
"Mostra solo questo capitolo": "Show only this chapter",
"Mostra solo questo piano": "Show only this storey",
"Mostra solo un capitolo (cartella) del progetto": "Show only one chapter (folder) of the project",
"Mostra tutto": "Show all",
"Motore di calcolo non disponibile.": "Calculation engine not available.",
"Mouse libero: trascina sulla vista per guardare, W A S D per muoverti; clic sulla vista per il mouse-camera, oppure scegli Orbita.": "Free mouse: drag on the view to look, W A S D to move; click the view for mouse-look, or choose Orbit.",
"Nascondi": "Hide",
"Navigazione": "Navigation",
"Navigazione in pausa": "Navigation paused",
"Nel foglio che si apre: «Stampa» per la stampante AirPrint, oppure «Salva in File» / AirDrop.": "In the sheet that opens: «Print» for an AirPrint printer, or «Save to Files» / AirDrop.",
"Nella stessa cartella c'è il PDF con lo stesso nome: pulsante «PDF gemello» in alto.": "The same folder has a PDF with the same name: «Twin PDF» button at the top.",
"Nessun file .ifc nella cartella di progetto.": "No .ifc files in the project folder.",
"Nessun file con questi filtri.": "No files match these filters.",
"Nessun modello caricato.": "No model loaded.",
"Nessuna": "None",
"Nessuna cartella di progetto scelta": "No project folder chosen",
"Nessuna cartella scelta": "No folder chosen",
"Nessuna proprietà.": "No properties.",
"Nessuna sottocartella: premi «Apri questa cartella come progetto».": "No subfolders: press «Open this folder as a project».",
"Nessuno": "None",
"Nome della vista:": "View name:",
"Né Microsoft Office né LibreOffice disponibili per la conversione in PDF": "Neither Microsoft Office nor LibreOffice is available for PDF conversion",
"Operazione annullata.": "Operation cancelled.",
"Opere civili": "Civil works",
"Opere esterne": "External works",
"Orbita": "Orbit",
"Orbita: sinistro ruota, destro sposta, rotella zoom; clic per selezionare.": "Orbit: left button rotates, right pans, wheel zooms; click to select.",
"Orizzontale (quota z)": "Horizontal (elevation z)",
"PDF (Excel)": "PDF (Excel)",
"PDF gemello": "Twin PDF",
"Pagina intera": "Whole page",
"Per i file con _Vers_NNN o _RevX nel nome mostra solo la versione più recente": "For files with _Vers_NNN or _RevX in the name, show only the latest version",
"Per vederlo qui: chiedere a chi ha prodotto il file un export DWG, DXF o PDF (MicroStation: File → Esporta),": "To see it here: ask whoever produced the file for a DWG, DXF or PDF export (MicroStation: File → Export),",
"Percorso della cartella": "Folder path",
"Percorso fuori dalla cartella di progetto": "Path outside the project folder",
"Piani": "Storeys",
"Piani non letti": "Storeys not read",
"Pianta": "Plan",
"Pianta: solo questo piano, tagliato a 1,20 m dal pavimento, visto dall'alto": "Plan: only this storey, cut 1.20 m above the floor, seen from above",
"Posizione del piano di sezione": "Section plane position",
"Preparazione…": "Preparing…",
"Prima persona ad altezza occhi 1,6 m, con gravità e collisioni": "First person at eye height 1.6 m, with gravity and collisions",
"Prima persona libera, senza gravità": "Free first person, no gravity",
"Progetti recenti": "Recent projects",
"Project Viewer mostra tutte le sottocartelle e visualizza i file senza modificarli: disegni, modelli, relazioni, computi.": "Project Viewer shows all subfolders and displays the files without changing them: drawings, models, reports, bills of quantities.",
"Proprietà": "Properties",
"Proprietà dell'elemento": "Element properties",
"Punti di vista": "Viewpoints",
"Punti di vista salvati": "Saved viewpoints",
"Questo DGN V7 si può leggere, ma serve GDAL (ogr2ogr), che sul PC non è stato trovato.": "This DGN V7 can be read, but it needs GDAL (ogr2ogr), which was not found on this computer.",
"Questo browser non sa decomprimere gli ZIP: aggiornare il sistema (iPadOS 16.4 o successivo) o il browser (Chrome recente su Android).": "This browser cannot decompress ZIP files: update the system (iPadOS 16.4 or later) or the browser (recent Chrome on Android).",
"Questo formato non ha un visualizzatore interno.": "This format has no built-in viewer.",
"Raffreddamento": "Cooling",
"Recenti": "Recent",
"Riduci": "Zoom out",
"Rilascia qui i file .ifc": "Drop .ifc files here",
"Rilegge la cartella del progetto: file nuovi, modificati o rimossi (F5). Lo fa anche da solo ogni 30 s.": "Reloads the project folder: new, changed or removed files (F5). It also does this by itself every 30 s.",
"Rotazione, zoom e spostamento con il mouse": "Rotate, zoom and pan with the mouse",
"Sali (Vola)": "Up (Fly)",
"Salva la vista come PNG": "Save the view as PNG",
"Salva la vista corrente come immagine PNG": "Save the current view as a PNG image",
"Salva o condivide il file (Android: Download, Drive, Gmail, Stampa dal visualizzatore PDF…)": "Saves or shares the file (Android: Downloads, Drive, Gmail, Print from the PDF viewer…)",
"Salva vista attuale": "Save current view",
"Scegli da dove partire": "Choose where to start",
"Scegli la cartella del progetto…": "Choose the project folder…",
"Sceglie un'altra cartella di progetto": "Choose another project folder",
"Scendi (Vola)": "Down (Fly)",
"Scrivania": "Desktop",
"Seleziona un file nell'albero a sinistra.": "Select a file in the tree on the left.",
"Service worker:": "Service worker:",
"Sezione": "Section",
"Sfondo bianco": "White background",
"Sfondo scuro": "Dark background",
"Si apre la finestra Stampa di Windows (se non la vedi, è dietro al browser: controlla la barra delle applicazioni). Scegli stampante o plotter e, in Preferenze, formato e orientamento.": "The Windows Print dialog opens (if you don't see it, it is behind the window: check the taskbar). Choose printer or plotter and, under Preferences, paper size and orientation.",
"Si vede con Project Viewer sul PC (con QGIS installato) oppure chiedendo un export DWG, DXF o PDF.": "It can be viewed with Project Viewer on a computer (with QGIS installed) or by asking for a DWG, DXF or PDF export.",
"Sinistra": "Left",
"Solo": "Only",
"Solo il capitolo": "Chapter only",
"Solo ultime versioni": "Latest versions only",
"Sono mostrate in grigio come formule; per vedere i valori aprire il file con Excel (Condividi / Apri in…).": "They are shown in grey as formulas; to see the values open the file with Excel (Share / Open in…).",
"Sono mostrate in grigio come formule; per vedere importi e totali calcolati usare": "They are shown in grey as formulas; to see calculated amounts and totals use",
"Stampa": "Print",
"Stampa / Condividi…": "Print / Share…",
"Stampa annullata.": "Printing cancelled.",
"Stampa con Windows disponibile solo su Windows": "Print with Windows is available only on Windows",
"Stampa con Windows…": "Print with Windows…",
"Stampa con il Mac…": "Print with the Mac…",
"Stampa la vista corrente": "Print the current view",
"Stampa la vista corrente su fondo bianco": "Print the current view on a white background",
"Strumenti di conversione trovati sul PC. ✗ = formato visualizzabile solo con il programma esterno.": "Conversion tools found on this computer. ✗ = format viewable only with the external program.",
"Strutture": "Structures",
"Tasto": "Key",
"Terreno": "Ground",
"Togli dai recenti": "Remove from recent",
"Torna al progetto aperto": "Back to the open project",
"Trascina con il tasto sinistro per spostare, rotella per zoom. Misura: due clic.": "Drag with the left button to pan, wheel to zoom. Measure: two clicks.",
"Trascina per allargare il pannello": "Drag to resize the panel",
"Trascina sulla vista per guardare intorno, W A S D o frecce per muoverti.": "Drag on the view to look around, W A S D or arrows to move.",
"Trasparente": "Transparent",
"Tutti": "All",
"Tutti i piani": "All storeys",
"Tutto il progetto": "Whole project",
"Usa la finestra di scelta di Windows": "Use the Windows folder dialog",
"Velocità di cammino": "Walking speed",
"Verticale est-ovest (x)": "Vertical east-west (x)",
"Verticale nord-sud (y)": "Vertical north-south (y)",
"Vietato": "Forbidden",
"Vista come immagine": "View as image",
"Vista esplosa": "Exploded view",
"Vista non ancora pronta.": "View not ready yet.",
"Viste salvate": "Saved views",
"Voce ZIP danneggiata.": "Damaged ZIP entry.",
"Vola": "Fly",
"W A S D o frecce per muoversi, mouse per guardare, Q/E scendi/sali (Vola), Maiusc veloce, Esc per uscire": "W A S D or arrows to move, mouse to look, Q/E down/up (Fly), Shift fast, Esc to exit",
"blu": "blue",
"esce. In Cammina gli occhi restano a 1,6 m dal pavimento\n    e si sale sui solai; con le collisioni attive ci si ferma a 30 cm da pareti, canali e tubi.": "exits. In Walk the eyes stay 1.6 m above the floor and you climb onto slabs; with collisions on you stop 30 cm from walls, ducts and pipes.",
"esce. In Cammina gli occhi restano a 1,6 m dal pavimento e si sale sui solai; con le collisioni attive ci si ferma a 30 cm da pareti, canali e tubi.": "exits. In Walk the eyes stay 1.6 m above the floor and you climb onto slabs; with collisions on you stop 30 cm from walls, ducts and pipes.",
"firma digitale CAdES": "CAdES digital signature",
"giù/su,": "down/up,",
"o frecce,\n    mouse per guardare,": "or arrows, mouse to look around,",
"o frecce, mouse per guardare,": "or arrows, mouse to look around,",
"opacità": "opacity",
"oppure incolla un percorso, es. /Users/…/Documents/Progetto": "or paste a path, e.g. /Users/…/Documents/Project",
"oppure incolla un percorso, es. C:\\Users\\…\\Documenti\\Progetto": "or paste a path, e.g. C:\\Users\\…\\Documents\\Project",
"oppure usare il visualizzatore gratuito di Bentley (iTwin/“Bentley View”) se installato.": "or use Bentley's free viewer (iTwin/“Bentley View”) if installed.",
"solo ultime versioni": "latest versions only",
"sono calcolati da Project Viewer. Per la verifica con Excel:": "are calculated by Project Viewer. To check with Excel:",
"sono calcolati da Project Viewer. Per la verifica: aprire il file con Excel (Condividi / Apri in…).": "are calculated by Project Viewer. To check: open the file with Excel (Share / Open in…).",
"ultima versione": "latest version",
"veloce,": "fast,",
"± cartelle": "± folders",
"— locali e viste —": "— rooms and views —",
"↑ Su": "↑ Up",
"⌂ Inizio": "⌂ Start",
"☰ Elenco": "☰ Files",
"☰ Modelli": "☰ Models",
"☰ Proprietà": "☰ Properties",
"⟳ Rileggi file": "⟳ Reload files",
"📂 Apri un altro progetto…": "📂 Open another project…"
};
  const RX = [
[new RegExp("^Project Viewer (\\S+) · (.+)$"), "Project Viewer $1 · $2"],
[new RegExp("^DWG/DXF interno (.*)$"), "DWG/DXF built-in $1"],
[new RegExp("^([\\d.]+) file · ([\\d.]+) cartelle · letti in (.+)$"), "$1 files · $2 folders · read in $3"],
[new RegExp("^Tutto il progetto \\(([\\d.]+) file\\)$"), "Whole project ($1 files)"],
[new RegExp("^Mostra solo (.+)$"), "Show only $1"],
[new RegExp("^Mostra (.+)$"), "Show $1"],
[new RegExp("^Superata da (.+)$"), "Superseded by $1"],
[new RegExp("^superata da (.+)$"), "superseded by $1"],
[new RegExp("^Ultima versione \\((\\d+) precedenti nella stessa cartella\\)$"), "Latest version ($1 earlier in the same folder)"],
[new RegExp("^([\\d.]+) formule senza risultato salvato$"), "$1 formulas without a saved result"],
[new RegExp("^Lettura… (\\d+) ?%$"), "Reading… $1%"],
[new RegExp("^DXF (\\S+) · unità: (.+) · estensione (.+)$"), "DXF $1 · units: $2 · extents $3"],
[new RegExp("^Opacità (.+)$"), "Opacity $1"],
[new RegExp("^(.+): ([\\d.]+) elementi caricati\\.$"), "$1: $2 elements loaded."],
[new RegExp("^Cammina · (.+) · Esc per uscire$"), "Walk · $1 · Esc to exit"],
[new RegExp("^Vola · (.+) · Esc per uscire$"), "Fly · $1 · Esc to exit"],
[new RegExp("^Cammina: (.+)$"), "Walk: $1"],
[new RegExp("^Vola: (.+)$"), "Fly: $1"],
[new RegExp("^([\\d.]+) file trovati(.*)$"), "$1 files found$2"],
[new RegExp("^Filtro attivo: (.+)\\. Le cartelle senza questi file sono nascoste\\.$"), "Active filter: $1. Folders without these files are hidden."],
[new RegExp("^solo file (.+)$"), "only $1 files"],
[new RegExp("^Sali alla cartella (.+)$"), "Go up to folder $1"],
[new RegExp("^Elenco riletto: (.+) file \\((.+)\\)\\.$"), "List reloaded: $1 files ($2)."],
[new RegExp("^Elenco aggiornato: (\\d+) nuovi, (\\d+) modificati, (\\d+) rimossi\\.$"), "List updated: $1 new, $2 changed, $3 removed."],
[new RegExp("^Inviato alla stampante «(.+)»\\.$"), "Sent to printer «$1»."],
[new RegExp("^Conversione in PDF con (.+) \\(su una copia temporanea; la prima volta può richiedere qualche secondo\\)…$"), "Converting to PDF with $1 (on a temporary copy; the first time it may take a few seconds)…"],
[new RegExp("^Firmato: (.+)$"), "Signed: $1"],
[new RegExp("^Tipo \\.(.*)$"), "Type .$1"],
[new RegExp("^Foglio molto grande: mostrate (\\d+) righe e (\\d+) colonne\\.(.*)$"), "Very large sheet: showing $1 rows and $2 columns.$3"],
[new RegExp("^Errore nel caricamento di (.+): (.+)$"), "Error loading $1: $2"],
[new RegExp("^Errore: (.+)$"), "Error: $1"],
[new RegExp("^Impossibile aprire (.+)$"), "Unable to open $1"],
[new RegExp("^Apertura di (.+)$"), "Opening $1"],
[new RegExp("^Ostacolo: (.+)$"), "Obstacle: $1"],
[new RegExp("^Piano di sezione: (.+)$"), "Section plane: $1"],
[new RegExp("^Pianta di (.+): taglio a \\+1,20 m dal pavimento\\..*$"), "Plan of $1: cut at +1.20 m above the floor. Rotate with the left button to see it in perspective; \"All storeys\" to go back."],
[new RegExp("^(.+): clic sulla vista per camminare \\((.+)\\)\\.$"), "$1: click the view to walk ($2)."],
[new RegExp("^Piano (.+)$"), "Storey $1"],
[new RegExp("^Calcolo delle formule non riuscito: (.+)$"), "Formula calculation failed: $1"],
[new RegExp("^Cartella inesistente: (.+)$"), "Folder does not exist: $1"],
[new RegExp("^Cartella non trovata: (.+)$"), "Folder not found: $1"],
[new RegExp("^File non trovato: (.+)$"), "File not found: $1"],
[new RegExp("^Conversione con (.+) non riuscita: (.*)$"), "Conversion with $1 failed: $2"],
[new RegExp("^Conversione Office non riuscita: (.*)$"), "Office conversion failed: $1"],
[new RegExp("^Stampa non riuscita: (.*)$"), "Printing failed: $1"],
[new RegExp("^Estrazione dal \\.p7m non riuscita: (.*)$"), "Extraction from .p7m failed: $1"],
[new RegExp("^Distanza: (.+)$"), "Distance: $1"],
[new RegExp("^(\\d+) pag\\.$"), "$1 pp."],
[new RegExp("^Il formato \\.(\\S+) non si può passare ad altre app dal dispositivo\\.$"), "The .$1 format cannot be passed to other apps from this device."],
[new RegExp("^Layer \\((.*)$"), "Layers ($1"]
];
  const SALTA = '[translate="no"],[data-solo],script,style,textarea,pre,code,.testo,table.xl,.docx-sfondo,.docx-wrapper,.nm,.ris-perc,.p,#dett,#nome-prog,#perc-prog,.sf-perc,.sf-v,.recente,.no-i18n,#prop-corpo td,.prop-val';
  const fatti = new Set(Object.values(EN));
  const mancanti = window.__pvMancanti = new Set();

  function tr(s) {
    if (L === 'it' || !s) return s;
    const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s);
    const t = m[2];
    if (!t || !/[A-Za-zÀ-ú]{2}/.test(t) || fatti.has(t)) return s;
    let r = EN[t];
    if (r === undefined) {
      for (const [re, sost] of RX) { if (re.test(t)) { r = t.replace(re, sost); break; } }
    }
    if (r === undefined && t.includes(' · ')) {            // es. "ARC · Architettonico": parti tradotte una per una
      const parti = t.split(' · '), tp = parti.map((x) => EN[x] ?? x);
      if (tp.some((x, i) => x !== parti[i])) r = tp.join(' · ');
    }
    if (r === undefined) { mancanti.add(t); return s; }
    fatti.add(r);
    return m[1] + r + m[3];
  }
  window.t = tr;
  window.pvLingua = (nuova) => { try { localStorage.setItem('pv-lingua', nuova); } catch (e) {} location.reload(); };
  if (L === 'it') { aggiungiSelettore(); return; }

  const saltare = (el) => el && el.closest && el.closest(SALTA);
  function nodoTesto(n) {
    const p = n.parentElement;
    if (!p || saltare(p)) return;
    const v = tr(n.nodeValue);
    if (v !== n.nodeValue) n.nodeValue = v;
  }
  const ATTR = ['title', 'placeholder', 'aria-label', 'alt', 'data-tip'];
  function attributi(el) {
    if (saltare(el)) return;
    for (const a of ATTR) {
      const v = el.getAttribute(a);
      if (v) { const w = tr(v); if (w !== v) el.setAttribute(a, w); }
    }
    if (el.tagName === 'INPUT' && (el.type === 'button' || el.type === 'submit') && el.value) {
      const w = tr(el.value); if (w !== el.value) el.value = w;
    }
  }
  function percorri(radice) {
    if (radice.nodeType === 3) return nodoTesto(radice);
    if (radice.nodeType !== 1 || saltare(radice)) return;
    attributi(radice);
    const w = document.createTreeWalker(radice, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.nodeType === 1 && n.matches(SALTA)) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
    let n;
    while ((n = w.nextNode())) { if (n.nodeType === 3) nodoTesto(n); else attributi(n); }
  }
  const oss = new MutationObserver((lista) => {
    for (const m of lista) {
      if (m.type === 'childList') m.addedNodes.forEach(percorri);
      else if (m.type === 'characterData') nodoTesto(m.target);
      else if (m.type === 'attributes') attributi(m.target);
    }
  });
  oss.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTR.concat(['value']) });
  const titolo = () => { const v = tr(document.title); if (v !== document.title) document.title = v; };
  document.addEventListener('DOMContentLoaded', () => { percorri(document.body); titolo(); aggiungiSelettore(); });
  for (const f of ['alert', 'confirm', 'prompt']) {
    const orig = window[f].bind(window);
    window[f] = (msg, ...r) => orig(tr(String(msg ?? '')), ...r);
  }

  function aggiungiSelettore() {
    const metti = () => document.querySelectorAll('[data-lingua]').forEach((posto) => {
      if (posto.querySelector('select')) return;
      const s = document.createElement('select');
      s.className = 'pv-lingua'; s.title = L === 'it' ? 'Lingua' : 'Language'; s.setAttribute('translate', 'no');
      s.innerHTML = '<option value="it">IT · Italiano</option><option value="en">EN · English</option>';
      s.value = L; s.onchange = () => window.pvLingua(s.value);
      posto.appendChild(s);
    });
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', metti); else metti();
  }
})();

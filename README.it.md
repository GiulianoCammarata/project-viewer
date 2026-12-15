# Project Viewer & Organizer

**Visualizzatore gratuito e offline di cartelle di progetto**: PDF, IFC (BIM 3D), DWG/DXF, Word, Excel, PowerPoint,
immagini e testo, tutto in un'unica finestra, senza modificare nessun file.

🇬🇧 [Read in English](README.md)

![Project Viewer – demo](screenshots/demo_it.gif)

## Cosa fa

- Apre **qualsiasi cartella di progetto** e mostra l'albero completo delle sottocartelle, con conteggi e filtri per tipo
  (PDF, CAD, IFC, DOC, XLS, IMG, TXT…).
- **Ricerca** per nome o percorso, con caratteri jolly `*` e `?` (es. `*PIANTA*rev0?.pdf`).
- Menu **Capitolo** per lavorare su una sola cartella del progetto.
- **Revisioni**: riconosce i nomi `…_rev01`, `…_RevB`, `…_Vers_002`; le revisioni superate sono barrate e
  "Solo ultime versioni" le nasconde.
- **Visualizzatori**
  - PDF (interno), immagini, testo e CSV;
  - **IFC 3D** (three.js + web-ifc): più modelli insieme colorati per disciplina, piani (solo / pianta / vista esplosa),
    sezioni, misure, proprietà, navigazione in prima persona **Cammina** e **Vola** dentro l'edificio;
  - **DWG e DXF** (LibreDWG + dxf-viewer): layer, misure, sfondo chiaro/scuro;
  - **Word** DOCX, **Excel** XLSX (le formule senza risultato salvato vengono ricalcolate), CSV;
  - DOC, RTF, XLS, PPT/PPTX convertiti in PDF con Microsoft Office o LibreOffice, se installati (su una copia temporanea);
  - file firmati `.p7m` (CAdES): estrae e mostra il documento contenuto.
- **Stampa** con la finestra di stampa del sistema (stampante o plotter, formato carta), anche per le viste 3D e CAD.
- **Confronto** di due file (PDF, Word, Excel: parole e celle cambiate) o di due cartelle/consegne; più file affiancati o in finestre libere.
- **Strumenti IFC**: rendering realistico, piani e box di sezione, zoom finestra / zoom tutto, selezione multipla (Ctrl+clic, finestra e intersezione),
  **controllo interferenze** sui triangoli con regole e falsi positivi, **controllo del modello** (dati mancanti, spazi di manutenzione, porte e vie d'esodo),
  quantità per disciplina, esportazione **BCF 2.1**, Excel e report PDF. I DXF 3D si aprono in 3D e si convertono in IFC.
- **Esame degli elaborati** (🔎 Esame): congruenza fra documenti (stesso dato con valori diversi, revisioni superate citate), cartigli e registro elaborati,
  check-list (es. CAM, DNSH) abbinate alle pagine che le soddisfano, domande al progetto con risposta per file e pagina.
- **Analisi con l'IA a richiesta** (🤖 Analizza, 🤖 Chiedi): riassunto, analisi logico-grammaticale, semantica, esegetica su un argomento, revisione tecnica.
  Gratis copiando e incollando in claude.ai, oppure con la tua chiave Claude API (a consumo, con stima del costo) o con un modello locale (Ollama).
- **Novità della 2.2 (versione PC)**: computi **XPWE** di PriMus come documento A4 o tabella, con esportazione in Excel; archivi **ZIP/RAR/7Z/TAR**
  sfogliabili, cartelle compresse in ZIP/7Z; immagini con zoom, rotazione, EXIF, **TIFF e HEIC**; **modelli 3D** (STL, OBJ, glTF, PLY, STEP, IGES) e
  **nuvole di punti** (LAS, LAZ, XYZ, E57); mappe **GIS** (shapefile, GeoJSON, KML/KMZ, GPX, GeoTIFF).
- **Novità della 2.3 (PVM)**: **PDF → DXF/DWG** per le tavole vettoriali; **⟳ Ricarica** e **⟲ Chiudi tutto e ricarica** (file letti sempre dal disco);
  scelta dello **schema IFC** (IFC2x3, IFC4, IFC4.3) degli IFC creati; capitolo del manuale su PVM come **strumento di controllo del progetto**.
- **Organizer** (versione PC): finestre staccabili per il secondo monitor; **unione PDF** con copertine o intestazioni compilate dai nomi dei file ed
  editor delle copertine; **aggiornamento automatico** dei file riscritti dai calcoli; **automazione** di stampa/plottaggio, conversione in PDF,
  unione, ZIP ed elenchi documenti (a mano, a orario o quando i file cambiano); **DXF ↔ DWG** con ODA File Converter, AutoCAD, nanoCAD o altro CAD.
- **Sola lettura**: Project Viewer non scrive mai nella cartella del progetto. Niente viene inviato in rete, salvo quando premi un pulsante di invio all'IA.
- Interfaccia in **italiano e inglese** (automatica, con selettore in alto) e **manuale d'uso** bilingue (pulsante ? o F1).

![Disegno DXF](screenshots/desktop_dxf_it.png)

## Scaricare e avviare

### Windows (niente da installare)
1. Scaricare `ProjectViewer-<versione>-windows-x64.zip` da [Releases](../../releases) e decomprimerlo dove si vuole
   (Desktop, Documenti, chiavetta USB…).
2. Doppio clic su **Project Viewer.exe**: si apre nella sua finestra e chiede quale cartella di progetto aprire.
   Si può anche trascinare una cartella sull'exe.
3. La prima volta Windows può mostrare **«PC protetto da Windows»** (Microsoft Defender SmartScreen): il programma è gratuito
   e non firmato digitalmente, quindi Windows non lo conosce ancora. Fare clic su **Ulteriori informazioni → Esegui comunque**.
   Lo chiede una volta sola. Per evitarlo, prima di decomprimere: tasto destro sullo ZIP → **Proprietà** → spuntare **Annulla blocco** → OK.

Nella cartella `python` c'è un Python portatile; la finestra è disegnata da Microsoft Edge o Google Chrome (già presenti in Windows).

### macOS
1. Scaricare `ProjectViewer-<versione>-macos.zip` da [Releases](../../releases) e decomprimerlo.
2. Doppio clic su **Project Viewer.command** (la prima volta: tasto destro → Apri). Usa `python3` del Mac;
   se manca, macOS propone di installarlo.

### Linux
`python3 desktop/project_viewer.py [cartella]`: si apre in Chrome/Chromium/Edge se presenti, altrimenti nel browser predefinito.

### iPad, iPhone, Android (app web)
Aprire **https://project-viewer-organizer.github.io/project-viewer/** e aggiungerla alla schermata Home
(Safari: Condividi → Aggiungi alla schermata Home; Chrome: ⋮ → Installa app). Dopo la prima apertura funziona anche offline.
Si apre lo **ZIP della cartella del progetto** (oppure una cartella o file singoli) dall'app File, Download, Drive o Dropbox:
i file sono letti sul dispositivo e non vengono mai caricati in rete.

<p>
<img src="screenshots/phone_start_it.png" width="250" alt="Avvio app web">
<img src="screenshots/phone_tree_it.png" width="250" alt="Albero dei file nell'app web">
</p>

## Programmi facoltativi, trovati da soli

| Per vedere | Serve |
|---|---|
| DOC, RTF, XLS, PPT, PPTX (come PDF) | Microsoft Office (Windows/Mac) oppure LibreOffice |
| DGN V7 (MicroStation) | GDAL `ogr2ogr` (es. installato con QGIS) |
| DGN V8 | non supportato (formato proprietario): chiedere un export DWG/DXF/PDF |
| Comprimere in 7Z / RAR, aprire RAR | 7-Zip / WinRAR (ZIP e TAR non richiedono nulla) |
| DXF → DWG, lettura DWG con ODA | ODA File Converter (gratuito), oppure AutoCAD / nanoCAD |

## Impostazioni (variabili d'ambiente)

| Variabile | Effetto |
|---|---|
| `PV_PORTA` | prima porta locale da provare (predefinita 8790; il server ascolta solo su 127.0.0.1) |
| `PV_RIAPRI_ULTIMA=1` | riapre l'ultimo progetto invece di chiedere |
| `PV_NASCONDI` | cartelle da nascondere, separate da `;`, con jolly, es. `VECCHI*;_ARCHIVIO*` |
| `PV_BROWSER_NORMALE=1` | usa una normale scheda del browser invece della finestra dell'app |

## Struttura del repository

| Cartella | Contenuto |
|---|---|
| `desktop/` | `project_viewer.py` (solo libreria standard di Python), interfaccia `web/`, sorgenti del lanciatore `Project Viewer.exe` in `launcher/`, `mac/` |
| `docs/` | l'app web per tablet e telefoni (pubblicata con GitHub Pages) |
| `i18n/` | traduzioni: `en.py` (italiano → inglese) e motore; si compila con `tools/build_i18n.py` |
| `tools/` | `build_release.py`, `prepare_python_windows.py`, `update_sw.py`, `make_sample_project.py` |
| `screenshots/` | immagini di questa pagina (fatte con il progetto fittizio "Sample Project") |

I commenti del codice sono in italiano; l'interfaccia è bilingue. **Le traduzioni in altre lingue sono benvenute**:
basta un dizionario come `i18n/en.py` e una pull request.

## Licenza

**GPL-3.0-or-later**: vedere [LICENSE](LICENSE). Project Viewer include LibreDWG e HyperFormula (GPL-3.0) e altre librerie
open source elencate in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Libero per tutti, anche per uso professionale,
alle condizioni della GPL.

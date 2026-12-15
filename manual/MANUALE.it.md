# Project Viewer & Organizer: manuale d'uso

Versione del manuale: **2.3.0**, 15/12/2026. Si apre con il tasto **?** in alto a destra o con **F1**.

**PVM** è la sigla di **Project Viewer & Organizer**: compare nel logo, nel titolo della finestra («PVM · nome del progetto») e nel piè di pagina insieme alla versione. Nel manuale si usano indifferentemente «PVM» e «Project Viewer».

Project Viewer mostra il contenuto di una cartella di progetto (disegni, modelli IFC, relazioni, fogli di calcolo, immagini) **senza modificare nulla**. Funziona senza internet. È disponibile in due versioni:

- **PC (Windows e Mac)**: legge direttamente una cartella del computer.
- **App web (iPad, Android, qualsiasi browser)**: apre una cartella o uno ZIP scelto dal dispositivo.

## 1. Avvio e scelta del progetto

1. Avvia **Project Viewer** (su Windows `Project Viewer.exe`, su Mac `Project Viewer.command`).
   La prima volta Windows può mostrare **«PC protetto da Windows»** (SmartScreen), perché il programma non è firmato digitalmente: fai clic su **Ulteriori informazioni → Esegui comunque** (una volta sola). Per evitarlo, prima di decomprimere: tasto destro sullo ZIP scaricato → Proprietà → **Annulla blocco**. Sul Mac, la prima volta: tasto destro → Apri.
2. Scegli la cartella del progetto con l'esploratore interno: **⌂ Inizio** mostra Dropbox, Desktop, Documenti e i dischi; **↑ Su** risale di un livello. Puoi anche incollare un percorso.
3. Per cambiare progetto usa **📂 Apri un altro progetto…**.

Chiudendo la finestra il programma termina.

## 2. Elenco dei file

- **Ricerca**: scrivi una parte del nome o del percorso. Accetta i caratteri jolly `*` (qualsiasi testo) e `?` (un carattere).
- **Capitolo**: mostra solo una cartella (e le sue sottocartelle). In alternativa premi **◎** accanto a una cartella. **↑ Su** e **Tutto il progetto** tornano indietro.
- **Filtri per tipo**: scritti per esteso (Disegni CAD, Modelli IFC, Word, Excel e fogli, Immagini, Computi, Mappe GIS, Modelli 3D, Testi, Archivi, Altro) con sotto le estensioni presenti; passando il mouse si vede l'elenco completo. Ogni file compare **una sola volta**: se i file filtrati sono 12 o meno e stanno in due o più cartelle, compaiono in un elenco diretto in cima (con il nome della cartella) e l'albero non viene ripetuto; se stanno in una cartella sola, si vede solo l'albero aperto su quella cartella.
- **Fumetti**: fermando il mouse su un pulsante compare una spiegazione.
- **Solo ultime versioni**: nasconde le revisioni superate.
  - Se il nome contiene `revNN`, `VersNN`, `_vN` o una lettera di revisione, vale la revisione più alta.
  - Se il nome non ha la revisione, si confrontano i file con lo stesso nome a meno di date, copie e parole come *old*, *finale*, *bozza*, *(1)*, *- Copia*. Vale quello con la **data di modifica più recente**. Accanto al nome compare la data (★ = più recente).
- **⟳ Rileggi file** (F5) aggiorna l'elenco; lo fa anche da solo ogni 30 s.
- **⟳ Ricarica** (sopra la vista, `Maiusc+F5`) rilegge dal disco il file aperto, per esempio dopo che un calcolo lo ha riscritto.
- **⟲ Chiudi tutto e ricarica** (in alto, `Ctrl+F5`) chiude tutte le viste aperte (anche le finestre staccate), svuota le memorie del programma e rilegge l'elenco dei file. I file non si riaprono da soli: quelli riaperti dall'elenco vengono letti di nuovo dal disco, quindi si vedono sicuramente le ultime versioni salvate. Con **● Aggiorna da solo** acceso (cap. 7) i file aperti si aggiornano senza premere nulla.
- **☰ Elenco** nasconde o mostra l'elenco, per allargare la vista.

## 3. Visualizzare i file

Fai clic su un file: si apre in una scheda. Formati principali:

| Tipo | Come si vede |
|---|---|
| PDF | visualizzatore del browser (zoom, ricerca, stampa) |
| DWG, DXF | disegno vettoriale con layer, zoom e misura |
| DXF 3D | badge arancione **DXF 3D** (nome con «3D»): si apre in assonometria con orbita 3D (sinistro ruota, destro/centrale/Maiusc sposta), viste *Vista del file* (quella salvata nel DXF), *Pianta*, *Iso SO/SE/NE/NO*, *Fronte*, *Lato*, assonometria o prospettiva, layer, testi. Ogni DXF ha anche il pulsante **🧊 Vista 3D**, che dice «Disegno 3D» quando trova quote Z; *Vista 2D* torna alla pianta. **⤢ Zoom tutto** (o doppio clic) e **⬚ Zoom finestra** inquadrano solo i layer accesi: spegnendo un layer molto esteso (es. una linea MT esterna) l'edificio torna a pieno schermo. **⇩ Crea IFC** scrive un IFC nuovo, nello schema scelto in ⚙ Configurazione → Modelli IFC (IFC2x3, IFC4 o IFC4.3; predefinito IFC4), `<nome>_da_DXF.ifc`, nella cartella Download; il DXF non viene toccato. Contiene un elemento per ogni entità o blocco, raggruppati per layer. La classe è dedotta dal nome del layer («canali» = canale, «tubi» = tubo, «passerelle» = passerella, altrimenti elemento generico) e la sigla di disciplina dal layer (XX_HVAC → HVAC). Le facce diventano superfici triangolate; le linee 3D diventano tubi grafici da 3 cm di diametro, che non è il diametro reale, più il loro asse. Il Pset *PV_DXF* riporta layer, entità e blocco. Si esporta solo la geometria, non i dati BIM: materiali, diametri, sistemi e piani vanno completati nel programma di modellazione. Le superfici 3D si leggono se sono 3DFACE o POLYFACE (polilinee a facce); le entità MESH non vengono disegnate («Nessuna geometria disegnabile»): chi produce DXF 3D da script deve usare POLYFACE. |
| IFC | modello 3D (vedi capitolo 4) |
| DOCX | anteprima impaginata; DOC, RTF, PPT con Office installato (convertiti in PDF su una copia temporanea) |
| XLSX, XLS, CSV | fogli con le formule ricalcolate |
| Immagini, testo, video | visualizzatori del browser |
| P7M | estrae e mostra il documento firmato |
| Computi XPWE (PriMus) | vista **📄 Documento** come la stampa A4 (riporti, riepilogo, prezzi in lettere) o **▦ Tabella**; schede Riepilogo, Computo, Elenco prezzi, Analisi, Dati generali; ricerca; **⇩ Excel** |
| Archivi ZIP, RAR, 7Z, TAR | contenuto sfogliabile senza estrarre; si apre ogni file dell'archivio. **🗜** sotto l'elenco comprime una o più cartelle in ZIP o 7Z (RAR se c'è WinRAR) nella cartella Download |
| Immagini (anche TIFF, HEIC) | zoom con la rotella, rotazione, dati EXIF e posizione GPS, ← → per le altre immagini della cartella; un TIFF georeferenziato si apre anche come mappa |
| Modelli 3D e nuvole di punti | STL, OBJ, glTF/GLB, PLY, 3MF, STEP, IGES; LAS, LAZ, XYZ, E57: orbita, viste, sezione, misure |
| Mappe GIS | shapefile (con DBF e PRJ), GeoJSON, KML/KMZ, GPX, GeoTIFF; **＋ Aggiungi strato** con gli altri file GIS della cartella |
| Testi e risultati di calcolo | anche .idf, .err, .out, .dat, .inp…: oggetti EnergyPlus in grassetto, Warning in giallo, Severe/Fatal in rosso |

Sopra la vista: **Anteprima di stampa**, **Stampa con Windows…** (stampante o plotter, formato, copie), **Mostra in cartella**, **Apri con programma…**.

### 🔒 Sola lettura e «Apri con programma…»

Project Viewer **visualizza e stampa, non modifica mai** i file del progetto (etichetta «🔒 Sola lettura» in alto). La modifica si fa solo per scelta esplicita, **fuori dal viewer**:

1. **Apri con programma…** apre una finestra che avvisa che si esce dal viewer;
2. si sceglie il programma: quello fissato in ⚙ Configurazione per quel tipo di file, il **predefinito** del sistema, oppure **lo si sceglie sul momento dall'elenco dei programmi installati** (es. FreeCAD per gli IFC), con una casella di ricerca e in cima i *consigliati* per quel tipo di file; se un programma non è in elenco, *«Non è in elenco: cerca il file .exe…»*. C'è anche la finestra «Apri con» di Windows; sul Mac l'elenco delle applicazioni. La spunta *Ricorda il programma scelto* lo fissa per quel tipo di file (si cambia in ⚙ Configurazione, che usa lo stesso elenco). Se il tipo di file non ha un programma predefinito, la scelta sul momento è proposta da sola;
3. per default si apre una **copia temporanea in sola lettura** (in `%LOCALAPPDATA%\ProjectViewer\aperti`, tolta dopo 7 giorni): il file del progetto resta intatto;
4. solo spuntando **«Consenti la modifica del file originale»** (con conferma) si apre il file vero, e i salvataggi lo cambiano.

In ⚙ Configurazione → *Apri con programma* si associa un programma a ogni estensione (es. `dwg` → nanoCAD, `ifc` → un visualizzatore BIM).

## 4. Modelli IFC

- **Orbita**: sinistro ruota, destro sposta, rotella zoom.
- **Inquadrature** (contano solo le discipline e gli elementi visibili):
  - **⛶ Inquadra** (`Z`): l'edificio, cioè la parte principale, senza gli elementi isolati e lontani (es. un allaccio lungo centinaia di metri);
  - **⊞ Tutto** (`Maiusc+Z`): tutto ciò che è visibile;
  - **◎ Selezione**: l'elemento selezionato o quelli isolati;
  - **⬚ Finestra**: si trascina un rettangolo sulla parte da ingrandire.
  La griglia e il terreno si adattano all'area visibile: spegnendo una disciplina lontana (es. l'allaccio elettrico) l'edificio torna a piena scala.
- **Cammina** (a piedi): occhi a 1,6 m dal pavimento, gravità (si sale e si scende con i solai); pareti e impianti fermano a 30 cm, **le porte si attraversano**. Il tasto `C` spegne e riaccende le collisioni per passare un muro.
- **Vola** (volo libero): niente gravità né collisioni, si attraversano pareti e solai e si sale sopra l'edificio con `E`/`Q` o `PagSu`/`PagGiù`.
- Comandi di Cammina e Vola: `W A S D` o frecce, mouse per guardare (clic sulla vista per il mouse-camera, oppure trascinare), `Maiusc` veloce, `Esc` per uscire.
- **Partenza** (pannello Navigazione): *dalla vista attuale* (Vola parte da dove sei, anche da fuori; Cammina scende sul pavimento del locale al centro dello schermo), *dal centro dell'edificio*, da un locale scelto in **Punti di vista**, oppure con **📍 Entra con un clic sul pavimento**.
- **Misura**: due clic sul modello.
- **✦ Realistico**: materiali (intonaco, calcestruzzo, vetro, acciaio, rame, lamiera zincata…), luce del sole con ombre e riflessi. Premendolo di nuovo si torna ai **colori per disciplina**.
- **✂ Sezione**:
  - **Orizzontale (quota z)** o **Verticale (x o y)**: si sposta il piano con il cursore; **Inverti** cambia il lato tagliato.
  - **Box di sezione**: sei cursori (x, y, quota min/max) isolano una parte dell'edificio.
  - **Campitura del taglio**: colora le parti tagliate come in una sezione CAD.
- **Piani**: *Solo* un piano, *Pianta* (taglio a +1,20 m), vista esplosa. Il menu **Esplodi** sceglie come separare il modello: *per piano* (i piani salgono uno sull'altro), *per ambienti* (i locali, con il loro contenuto, si allontanano dal centro e compaiono come volumi colorati) o *per disciplina* (architettonico, HVAC, elettrico… impilati); il cursore regola la distanza.
- **✂ Sezione** (tasto `X`, pulsante arancione; funziona anche in Cammina e Vola) è un interruttore: premuto di nuovo, o con *✕ Togli sezione*, il modello torna intero. Pulsanti: *⬓ Orizzontale*, *◧ Verticale x* (est-ovest), *◨ Verticale y* (nord-sud), *▣ Box*, oppure **Su una superficie**: un clic su una parete, un solaio o un elemento e il piano diventa parallelo a quella faccia; il cursore lo fa avanzare nel modello, *Inverti* tiene l'altra parte.
- **Qualità** (nella barra e in ⚙ Configurazione): *Base* = disegno veloce; *Alta* = ombreggiatura dei contatti negli spigoli e negli angoli, spigoli sottili, anti-aliasing, ombre nitide attorno a chi cammina; *Massima* = come Alta a piena risoluzione (scheda grafica dedicata).
- **Spostare la vista** (pan): tasto destro o centrale, oppure **Maiusc + sinistro**, oppure il pulsante **✥ Sposta** e poi il sinistro. Su tablet: due dita. Nelle tavole DWG/DXF si sposta con qualsiasi tasto.
- **Pannelli laterali** (☰ Modelli, ☰ Proprietà). Il modo si sceglie in ⚙ Configurazione:
  - **fissi**: si chiudono con ☰;
  - **a scomparsa**: resta un bordo sottile e il pannello si apre passandoci sopra col mouse (☰ lo blocca aperto);
  - **flottanti**: finestre da spostare con la barra verde e ridimensionare dall'angolo.
- **Schema IFC**: PVM legge da solo IFC2x3, IFC4 e IFC4.3. Nell'elenco *Modelli IFC* accanto al nome di ogni file aperto compare lo schema (es. «· IFC4»; passando il mouse si legge il nome completo), e lo stesso dato compare nel messaggio di apertura. Serve a capire subito se un modello viene da un programma che esporta in uno schema diverso da quello concordato nel capitolato BIM.
- **Modello federato al volo**: nell'elenco *Modelli IFC del progetto* si spuntano i file da sovrapporre (es. architettonico + HVAC) e si preme **⧉ Federa selezionati**; con un clic su un nome lo si aggiunge a quelli già aperti. Sotto l'elenco ogni file aperto si può **Nascondere** o **Mostrare**. I file non vengono modificati.
- **⚠ Controlla interferenze**: prima confronta gli ingombri degli elementi visibili, poi controlla davvero i triangoli. Segnala solo gli elementi che si compenetrano o che stanno uno dentro l'altro, con la compenetrazione minima scelta (2-25 cm). La spunta *anche nella stessa disciplina* controlla anche, per esempio, tubi H2 contro tubi H2.
  - **Regole…**: coppie di elementi che si toccano per costruzione (pilastro×solaio, parete×solaio, trave×pilastro, porta×parete…). Si possono spegnere, aggiungere o ripristinare. Le interferenze di queste coppie **non spariscono**: restano in elenco **in grigio** come *falsi positivi*. La spunta **Mostra falsi positivi** le mostra o le nasconde.
  - **Categorie automatiche**: ogni interferenza è assegnata a una di quattro categorie, mostrate in quest'ordine:
    - *Collisioni reali*: da risolvere nei modelli (es. tubo che entra per metà in un muro, quadro dentro una parete).
    - *Attraversamenti*: canale, tubo o passerella che passa da parte a parte un muro, un solaio, una trave o una fondazione, oppure serranda o bocchetta montata nel muro. Non sono errori: servono foro, manicotto o sigillatura REI nella posizione indicata.
    - *Incassati*: l'impianto sta tutto dentro l'elemento edile (sottotraccia, annegato nel massetto): da confermare o spostare.
    - *Falsi positivi*: contatti costruttivi esclusi dalle regole (anche staffe e mensole ancorate a pareti e solai, pozzetti nelle pavimentazioni) o segnati a mano.
  - Elenco: dentro ogni categoria, raggruppato per coppia di discipline e poi per coppia di tipi (es. *ARC × H2 → Solaio × Tubo: 64*). Ogni riga ha uno **stato**: *Aperta*, *Accettata* o *Falso positivo*. Lo stato resta salvato su questo PC. Un clic sulla riga isola i due elementi: il più grande diventa trasparente, il più piccolo giallo.
  - **Come riportare le interferenze nel programma di modellazione**:
    - **⇩ BCF** crea un file *.bcfzip* (BCF 2.1, lo standard buildingSMART per scambiare segnalazioni tra programmi BIM). Contiene un argomento per ogni interferenza, con titolo, stato, descrizione, punto di vista della camera, immagine e **GUID IFC** dei due elementi (A in rosso, B in blu). Si apre nel programma di modellazione con la sua gestione BCF (in Revit, Archicad, Tekla, BlenderBIM e altri, di solito con un plug-in o una funzione «BCF», «Issues» o «Problemi»). Il programma porta direttamente agli elementi da correggere. Dopo la correzione si esporta un nuovo IFC, lo si riapre qui e si rilancia il controllo.
    - **⇩ Excel**: elenco con stato, classi, nomi, GUID, file e coordinate x, y, z del centro di ogni interferenza, da dare a chi modella o da usare in riunione.
    - **⎙ Report PDF**: una scheda per interferenza con immagine e dati, da stampare o salvare in PDF.
    - Le esportazioni seguono le categorie. Il report PDF ha un riepilogo iniziale, un'immagine per ogni collisione reale e tabelle compatte per attraversamenti, incassati e falsi positivi. L'Excel ha un foglio Riepilogo e un foglio per categoria. Nel BCF la categoria è nel titolo e nelle etichette; i falsi positivi entrano solo se sono mostrati. I file vanno nella cartella Download.
- **🤖 Commenta con IA** (sotto le interferenze): prepara un testo con riepilogo per categoria e coppia di discipline e l'elenco delle collisioni reali e degli attraversamenti (nomi, compenetrazione, coordinate). Si apre la scheda IA (vedi cap. 6): Claude propone priorità, cause probabili, cosa modificare e quale disciplina deve farlo, e l'elenco dei fori da coordinare.
- **✔ Controlla modello** (regole sugli elementi visibili; le soglie si cambiano nel pannello e vanno verificate con le norme del progetto):
  - *Dati mancanti*: elementi senza nome, senza tipo (IfcRelDefinesByType), senza materiale, non assegnati a un piano, GlobalId ripetuti.
  - *Spazi di manutenzione*: davanti ai quadri elettrici e ai trasformatori (predefinito 1,0 m) e su almeno un lato delle apparecchiature (pompe, UTA, compressori, serbatoi…: 0,6 m) deve esserci spazio libero da 10 cm sopra la base fino a 2 m. Un clic sulla riga isola l'elemento (giallo), gli ingombranti (trasparenti) e mostra in arancione la zona da liberare.
  - *Porte e vie d'esodo*: larghezza delle porte (0,80 m) e delle uscite (1,20 m; uscite riconosciute dal nome: «uscita», «esodo», «emergenza», «sicurezza», «esterna», «antipanico»…) e distanza in linea d'aria dal punto più lontano di ogni locale all'uscita più vicina (45 m). È una stima: il percorso reale va verificato.
  - *Coerenza*: elementi che stanno alla quota di un piano diverso da quello a cui sono assegnati; locali senza nome.
  - Esportazioni come per le interferenze: **⇩ BCF** (una segnalazione per elemento), **⇩ Excel** (riepilogo e un foglio per regola), **⎙ Report PDF**. **🤖 Commenta con IA** chiede a Claude cosa correggere prima e come, e se le soglie sembrano adeguate.
- **Selezione multipla**: clic = un elemento (giallo); **Ctrl+clic** aggiunge o toglie; **＋ Aggiungi** fa lo stesso senza Ctrl (tablet); **⬚ Seleziona a finestra**: trascinando verso destra si prendono gli elementi tutti dentro il rettangolo, verso sinistra anche quelli toccati (come nei CAD), con Ctrl si aggiungono; **✕ Deseleziona** o Esc toglie tutto. Con più elementi il pannello mostra numero, ingombro totale, conteggi per disciplina e classe e l'elenco (clic = proprietà di quell'elemento). **Nascondi**, **Isola**, **Trasparente**, **Zoom selezione** e il tasto **F** valgono per tutto il gruppo.
- Elemento selezionato: **Nascondi**, **Isola**, **Trasparente**, **Mostra tutto**; proprietà IFC nel pannello a destra.
- **PNG** salva l'immagine della vista; **Stampa** la manda alla stampante.

## 5. Confronto di file e cartelle

In alto, **▣ Uno / ▥ Affiancati / ❐ Finestre** decide come si vedono i file aperti:

- **Uno**: una scheda alla volta.
- **Affiancati**: tutti i file aperti uno accanto all'altro (fino a 4 colonne).
- **Finestre**: finestre libere, da spostare (barra del titolo) e ridimensionare (angolo in basso a destra).

Il file con la barra verde è quello attivo: i pulsanti di stampa e apertura agiscono su di lui.

**Confronto di due cartelle**:

1. Premi **⇄** sulla prima cartella (cartella A).
2. Premi **⇄** sulla seconda (cartella B).

Si apre una tabella con i file abbinati per percorso:

- *Diverso*: stessa posizione ma dimensione o data diverse; in verde il più recente.
- *Revisione diversa*: stesso documento, revNN diversa.
- *Solo in A* e *Solo in B*.
- *Uguale*.

**Affianca** apre i due file uno accanto all'altro.

### Differenze nel contenuto (PDF, Word, Excel)

Con un PDF, un Word (DOCX), un PowerPoint (PPTX), un file di testo/CSV o un Excel aperto, il pulsante **≠ Confronta…** propone le altre versioni dello stesso documento e i file aperti dello stesso tipo; si può anche scegliere qualsiasi altro file. Nel confronto di cartelle, il pulsante **≠ Differenze** fa lo stesso sulla riga.

- *Testi* (PDF, Word, PowerPoint, TXT, CSV): due colonne, A (più vecchio) a sinistra e B (più recente) a destra. Rosso barrato = solo in A, verde = solo in B; nelle righe modificate sono evidenziate le singole parole. Le righe uguali sono raccolte («… N righe uguali»), **▲ Precedente / ▼ Successiva** passano da una differenza all'altra, **Solo le differenze** nasconde il resto. Si confronta il testo, non l'impaginazione: un disegno o un'immagine cambiati non vengono segnalati.
- *Excel* (XLSX, XLS, ODS): per ogni foglio, l'elenco delle celle modificate, aggiunte o tolte, con valore e formula; i fogli presenti in un solo file sono segnalati.

**🤖 Spiega le differenze** (in alto, nel confronto): prepara l'elenco delle sole righe o celle cambiate e chiede a Claude cosa è cambiato nella sostanza, cosa solo nella forma e cosa verificare negli altri documenti.

Il confronto avviene sul computer o sul tablet: i file non vengono inviati né modificati. I DOC e XLS molto vecchi vanno prima salvati nel formato nuovo; i PDF fatti solo di immagini (scansioni) non hanno testo da confrontare.

## 6. Riassunto del progetto

**Σ Riassunto** riguarda tutto il progetto o il capitolo scelto con ◎.

- **Riepilogo (gratuito, calcolato sul dispositivo)**:
  - numero di file, cartelle e dimensione;
  - date, tipi di file, cartelle;
  - documenti con più revisioni e revisioni superate;
  - ultimi file modificati, file più grandi, possibili doppioni.
- **Riassunto dei contenuti con l'intelligenza artificiale**, solo a richiesta:
  1. **① Prepara il testo per Claude**: indice della cartella e brevi estratti di relazioni, documenti Word, fogli e PDF. Il testo si può controllare prima di usarlo.
  2. **📋 Copia e apri claude.ai** (*gratuito*): incolla (Ctrl+V) nella chat e invia. Usa il tuo abbonamento Claude, senza costi in più. **💾 Salva .txt** lo salva in un file.
  3. **⚡ Invia con la mia chiave API** (*facoltativo, a pagamento a consumo*): il programma chiede il riassunto e lo mostra. Prima dell'invio compare la stima del costo, di solito pochi centesimi.
  4. **🖥 Modello locale (Ollama)**, solo su PC: se Ollama è installato, il riassunto è gratuito e resta sul computer.

### Altre funzioni con l'intelligenza artificiale

Tutte aprono la stessa **scheda IA**: il testo da inviare è visibile e modificabile, e si sceglie la strada (claude.ai gratis con copia e incolla, chiave API con stima del costo, Ollama locale). Nulla lascia il dispositivo finché non si preme un pulsante di invio.

- **🤖 Analizza** (sul file aperto: PDF, Word, Excel, PowerPoint, testo): scheda IA del singolo documento con il menu **Tipo di analisi**:
    - **Riassunto**: scopo, valori principali, prescrizioni e punti aperti;
    - **Analisi logico-grammaticale**: grammatica, sintassi, punteggiatura, refusi e stile tecnico, in una tabella con pagina, testo originale e correzione proposta;
    - **Analisi semantica**: coerenza logica, frasi ambigue, termini usati in modo incoerente (con glossario proposto), affermazioni non giustificate, contraddizioni interne, prescrizioni vaghe;
    - **Analisi esegetica su un argomento**: si scrive l'argomento (es. «ventilazione dei locali con idrogeno»); l'IA ricostruisce cosa dice il documento su quel tema, le norme citate, le interpretazioni possibili, le implicazioni e le lacune. Nei documenti lunghi si inviano solo le pagine più pertinenti all'argomento;
    - **Revisione tecnica**: come **🔎 Revisiona**.

  Il testo porta i numeri di pagina, così l'IA li cita. Un documento lungo è diviso in **parti per pagine** (menu «Documento lungo, diviso in parti»): si invia una parte alla volta, anche nella stessa chat di claude.ai. Le vie di invio sono le solite tre: claude.ai gratis, la tua chiave API, Ollama.
- **🤖 Chiedi** (in alto): si scrive una domanda sul progetto o sul capitolo scelto, per esempio «Quali documenti citano la classe sismica e con quali valori?». Il programma prepara l'indice e gli estratti dei documenti, mettendo per primi quelli che contengono le parole della domanda; la risposta cita i file da cui viene.
- **🤖 Spiega le differenze** (cap. 5) e **🤖 Commenta con IA** per interferenze e controllo modello (cap. 4).

Le risposte dell'IA possono contenere errori: vanno sempre controllate sui documenti.

### 🔎 Esame degli elaborati

**🔎 Esame** (in alto) apre una scheda con sei controlli sul progetto o sul capitolo scelto con ◎ (il titolo della scheda dice quale, es. *Esame · 02_PROGETTO_ESECUTIVO*). Come le altre viste, la scheda si può **⧉ Staccare** su un altro monitor, **☐ Massimizzare** e tenere aggiornata con **● Aggiorna da solo**.

Regole comuni:

- la ricerca si fa sul dispositivo, gratis e senza inviare nulla; **🤖 Commenta con IA** prepara un testo per Claude (claude.ai, chiave API o modello locale) solo se lo chiedi;
- per ogni documento si usa **solo l'ultima revisione** (anche fra cartelle diverse) e il **PDF** se c'è anche il Word;
- ogni risultato ha il **collegamento al file e alla pagina** (o al foglio Excel) in cui si trova: un clic apre il documento;
- ogni controllo si scarica con **⇩ Excel**;
- sono ricerche automatiche: segnalano dove guardare, la decisione resta del progettista.

#### 1. Congruenza fra elaborati

**▶ Controlla congruenza** legge i documenti più recenti dell'ambito (PDF, Word, Excel, PowerPoint, testo; la riga in alto dice quanti) e mostra quattro contatori:

| Contatore | Cosa conta |
|---|---|
| citazioni di revisioni superate | un documento cita un altro elaborato con una revisione vecchia (es. «R-STR-01 rev01» quando in cartella c'è la rev07). Le righe dello storico delle revisioni sono escluse |
| parametri con valori diversi | classi e parametri che devono essere unici nel progetto: classe d'uso, zona sismica, categoria di sottosuolo, ag, vita nominale, classe energetica… |
| dati con valori diversi | stessa etichetta e stessa unità con numeri diversi (importi, potenze, portate, superfici, distanze…) |
| dati letti | quanti dati numerici con etichetta sono stati trovati: dà la misura di quanto è stato controllato |

Sotto i contatori:

- le tabelle **informative** (livello SIL, calcestruzzi, acciai, REI, zone ATEX) elencano i valori trovati con i documenti e le pagine. Valori diversi qui sono normali, perché riguardano elementi diversi: servono a vedere in un colpo d'occhio, per esempio, quali funzioni sono SIL 1, 2 o 3 e dove sono scritte;
- la tabella **Stesso dato con valori diversi** riporta per ogni dato i valori, il file, la pagina e la frase da cui vengono.

*Come leggere i risultati* (esempio reale di un progetto esecutivo): «fiamma jet fire | m» vale 13,3 m in un foglio HAZOP e 2 m nella relazione HAZOP. Leggendo le frasi riportate si vede che sono due scenari diversi (rottura a piena sezione Ø 9 mm e perdita piccola): **non è un errore**. Anche i diversi livelli SIL della tabella informativa riguardano funzioni di sicurezza diverse. «VS PSV sbocco | m» vale invece 7,5 m in una tavola ATEX e 5 m in un'altra: sono due valvole diverse (VS-01 e VS-04), ma la segnalazione ha fatto guardare lo sbocco di VS-04 e ha fatto emergere un **problema reale**: con lo sbocco a 5 m la zona ATEX (8,5 m) arrivava a un'UTA, a un quadro e alle strade, e lo sbocco è stato alzato a 10,5 m. Anche quando i valori diversi sono «giustificati», la segnalazione va quindi letta nel merito. Un errore di trascrizione si riconosce perché la frase parla dello **stesso oggetto** (stesso locale, stessa macchina, stessa voce di computo) con due numeri diversi: allora va corretto il documento meno aggiornato.

**🤖 Commenta con IA** manda all'IA le sole segnalazioni con le frasi di contesto e chiede quali sono incongruenze vere, quali falsi allarmi e quale documento correggere.

#### 2. Cartigli, registro elaborati e quote

**▶ Controlla cartigli e registro**:

- per i PDF e DXF che hanno sigla o revisione nel nome controlla che **sigla** (o codice del documento), **revisione** e **scala** compaiano nel testo del cartiglio;
- confronta il **registro elaborati** (un Excel con «registro», «MDR» o «elenco elaborati» nel nome) con la cartella: documenti solo nel registro, file non registrati, revisioni diverse;
- segnala le **tavole DXF senza quote** (né entità DIMENSION né elementi su layer «quote»/«dim»).

#### 3. Revisore del singolo elaborato

Si sceglie un documento dal menu (o si preme **🔎 Revisiona** sul file aperto) e **Revisiona** prepara il testo completo con i numeri di pagina. L'IA segnala refusi, numeri incoerenti nello stesso documento, unità di misura, norme citate superate e capitoli mancanti per quel tipo di elaborato (relazione di calcolo, specifica, capitolato…), sempre con la pagina.

#### 4. Check-list

Si sceglie una check-list (ALL.03 del bando, CAM, DNSH, prescrizioni VVF, requisiti del committente…) in Excel, Word, PDF o testo, **dalla cartella** o **Dal computer…**: una voce per riga. **▶ Cerca le voci nei documenti** trova per ogni voce le pagine che probabilmente la soddisfano (file, pagina, affinità %); **🤖 Giudica con IA** chiede per ogni voce: soddisfatta, parziale o non trovata, citando la pagina. Il risultato in Excel è la base per una **matrice di conformità** da consegnare.

#### 5. Relazioni e computo contro il modello IFC

Si avvia dal viewer IFC: aperto il modello (o il federato), nella sezione «Quantità del modello» si preme **Σ Quantità**. PVM conta gli elementi visibili e somma le lunghezze di canali, tubi, cavi e passerelle per disciplina e classe; **🤖 Confronta con relazioni e computo** cerca nei documenti i brani e le voci di computo che ne parlano e chiede all'IA dove le quantità non tornano.

#### 6. Domande al progetto con file e pagina

**🤖 Chiedi al progetto** (anche dal pulsante **🤖 Chiedi** in alto) cerca nei documenti le pagine più pertinenti alla domanda e le manda all'IA con file e numero di pagina, così la risposta li cita e si può controllare subito.

I risultati vanno sempre verificati sui documenti.

### Come ottenere una chiave Claude API

1. Vai su **console.anthropic.com** e accedi (o crea un account).
2. In **Billing** acquista crediti prepagati (per esempio 5 $). Si può attivare la ricarica automatica.
3. In **API Keys** crea una chiave e incollala in **⚙ Chiave API…**.

Cose da sapere:

- I crediti si consumano a ogni uso: non è un pagamento unico.
- La stessa chiave vale in più programmi, che consumano gli stessi crediti.
- La chiave è separata dall'abbonamento claude.ai.
- Resta solo sul tuo dispositivo: non è nel programma né su GitHub. Chi scarica Project Viewer usa la propria chiave.

## 7. Organizer: finestre, unione PDF, automazione

Queste funzioni e i formati nuovi della 2.2 (XPWE, archivi, modelli 3D, GIS, TIFF/HEIC) sono nella versione PC; l'app web per iPad e Android li riceverà in seguito.

### Finestre
- **⧉ Stacca** porta la vista in una finestra separata (anche sul secondo monitor); **⇦ Riattacca** la rimette al suo posto. **☐ Massimizza** nasconde barre ed elenco, **⛶ Schermo intero** usa tutto lo schermo.
- Disposizioni dei file aperti: **▣ Uno**, **▥ Affiancati**, **◧ Principale** (uno grande e gli altri in miniatura), finestre libere. **⤢** o doppio clic sulla barra di un riquadro lo ingrandisce e torna indietro.

### 📑 Unione PDF e copertine
- **📑 Unione PDF** unisce PDF e documenti (Word, Excel con Office) presi dalle schede aperte o da una cartella, nell'ordine voluto, con un **indice** iniziale.
- La **testata** si compila da sola dal nome di ogni file (codice, titolo, revisione `revNN`, data) e dai dati di progetto scritti una volta (progetto, committente, progettista, fase…): **frontespizio**, **intestazione su ogni pagina** o entrambi.
- **🖼 Modelli…** apre l'editor delle **copertine**: formato A4 o A3 verticale/orizzontale, colore, logo, campi da mostrare e loro ordine, anteprima. I modelli restano salvati.
- Il PDF unito va in *Download\Project Viewer*; si può anche stampare.

### ● Aggiorna da solo
Quando è acceso, un file aperto che viene riscritto (per esempio dai risultati di un calcolo) si ricarica da solo e la sua scheda lampeggia. Per i modelli pesanti (IFC, 3D, GIS, CAD) compare invece una barra gialla **⟳ Aggiorna la vista**.

### ⚙▶ Automazione
Lavori ripetuti senza aprire finestre:
- **quali file**: una cartella (con sottocartelle, tipi, nome con jolly, solo ultime versioni, solo i cambiati) oppure un elenco **⏺ Registrato** aprendo i file nell'ordine voluto;
- **cosa fare**: stampa o plottaggio sulla stampante scelta, conversione in PDF, unione PDF con copertina, ZIP, elenco documenti in Excel, DXF → DWG, PDF → DXF/DWG;
- **quando**: a mano, a un'ora in certi giorni, ogni N minuti o quando i file cambiano (solo con il programma aperto).
I risultati vanno in *Download\Project Viewer*.

### ⇄ DXF ↔ DWG
Sui DXF il pulsante **⇄ Salva come DWG…** crea il DWG (versione 2000–2018) con **ODA File Converter** (gratuito, https://www.opendesign.com/guestfiles/oda_file_converter), AutoCAD, nanoCAD o un altro CAD indicato. Si lavora su una copia; il DWG va in *Download\Project Viewer\DWG*. Se ODA è installato, i DWG si leggono anche con ODA (più fedele); **⇄ Leggi con LibreDWG / ODA** cambia lettore.

### ⇄ PDF → DXF / DWG
Sui PDF il pulsante **⇄ PDF → DXF/DWG…** trasforma una tavola PDF **vettoriale** (esportata da un CAD o da un programma di calcolo) in DXF e, se si spunta, anche in DWG:
- si leggono linee, polilinee, curve (approssimate con segmenti), rettangoli e testi; ogni colore del PDF diventa un layer `PDF_RRGGBB` con il colore AutoCAD più vicino, i testi vanno sul layer `PDF_TESTI` (stile Arial, con altezza e larghezza come nel PDF), il bordo del foglio su `PDF_FOGLIO`;
- **unità**: millimetri sulla carta (1 mm del foglio = 1 unità) oppure metri reali alla scala del disegno 1:N; le pagine scelte (es. `1, 3-5`) vanno affiancate nello stesso DXF o in un file per pagina; le campiture piene diventano contorni (si possono escludere);
- il DXF (R12, letto da tutti i CAD) va in *Download\Project Viewer\DXF*; il DWG si crea con il programma e la versione scelti in **⇄ Salva come DWG** (ODA File Converter, AutoCAD, nanoCAD…) e va in *Download\Project Viewer\DWG*. Il PDF non cambia;
- limiti: una **scansione** (PDF fatto di immagini) non ha vettori e non si converte; le quote diventano linee e testi, non quote associative; i retini perdono il tratteggio; i testi trasformati in curve dal programma che ha fatto il PDF restano linee.
La stessa conversione è disponibile come azione dell'**Automazione** («Converti i PDF vettoriali in DXF»).

## 8. PVM come strumento di controllo del progetto

PVM non serve solo a guardare i file: si comporta come un **modulo di controllo della catena di progettazione**. Nella progettazione parametrica (FEE, *Front End Engineering*: dati di progetto → routine di calcolo → elaborati e modello IFC) ogni catena di calcolo termina scrivendo relazioni, tavole, computo e IFC nella cartella del progetto; PVM legge quella cartella **senza modificarla** e verifica che i risultati siano coerenti fra loro. È quindi lo strumento dell'**autocontrollo del progettista**, prima della verifica esterna della progettazione.

### Cosa controlla e con quale funzione

| Livello di controllo | Domanda | Funzione di PVM |
|---|---|---|
| Completezza | Ci sono tutti gli elaborati promessi, nell'ultima revisione? | Elenco con *Solo ultime versioni*, **Σ Riassunto**, registro elaborati (Esame 2), **check-list** ALL.03/CAM/DNSH (Esame 4) |
| Forma | Codice, revisione, scala e quote sono presenti e giusti? | Cartigli, registro e quote (Esame 2) |
| Contenuto del singolo elaborato | Refusi, numeri incoerenti, norme superate, capitoli mancanti? | Revisore (Esame 3), **🤖 Analizza** |
| Congruenza fra elaborati | Lo stesso dato ha lo stesso valore in relazioni, tavole, fogli e computo? Si citano revisioni superate? | Congruenza (Esame 1), **≠ Confronta** fra revisioni |
| Modello IFC | Il modello è completo e senza collisioni? Rispetta spazi di manutenzione e vie d'esodo? Lo schema è quello concordato? | **⚠ Controlla interferenze** con BCF, **✔ Controlla modello**, schema IFC nell'elenco Modelli, federato al volo |
| Modello contro documenti | Quantità del modello e computo/relazioni coincidono? | **Σ Quantità** + confronto con relazioni e computo (Esame 5) |
| Aggiornamento | Dopo un ricalcolo, i file rigenerati sono quelli che sto guardando? | **● Aggiorna da solo**, confronto di cartelle (revisione precedente contro attuale) |
| Domande puntuali | Dove si dice che…? Con quale valore? | **🤖 Chiedi** con file e pagina (Esame 6) |

### Come si inserisce nel ciclo di lavoro

1. Una catena di calcolo (o una modifica) produce o riemette elaborati e IFC (disciplina e federato).
2. In PVM si apre il capitolo interessato con ◎ e si lancia **🔎 Esame**; sull'IFC **⚠ Interferenze**, **✔ Controlla modello** e **Σ Quantità**.
3. Le segnalazioni si scaricano in Excel/BCF/PDF e diventano il **registro dei controlli** della fase (anomalia, documento e pagina, esito, azione).
4. Si correggono **i dati o le routine**, non il singolo file a mano, e si rilancia la catena; il controllo si ripete finché le segnalazioni aperte sono solo falsi allarmi motivati.
5. A fine fase il registro dei controlli e i file Excel/BCF documentano l'autocontrollo, da allegare alla relazione metodologica e da mettere a disposizione del verificatore.

PVM non firma né approva: i controlli automatici e i commenti dell'IA indicano **dove guardare**; la valutazione e la responsabilità restano del progettista. I valori numerici del progetto vengono solo dalle routine di calcolo, mai dall'IA.

## 9. ⚙ Configurazione

Raccoglie tutte le opzioni. Si salvano solo su questo dispositivo.

- **Aspetto**: lingua; dimensione dei caratteri di elenco e menu.
- **File da mostrare**:
  - tipi di file visibili;
  - solo ultime versioni;
  - criterio della data per i file senza revisione;
  - rilettura automatica.
- **Disposizione**: elenco visibile all'avvio; file aperti (uno, affiancati, finestre).
- **Modelli IFC**: pannelli fissi, a scomparsa o flottanti; rendering realistico all'apertura; **Schema IFC dei file creati** (vale per gli IFC che PVM scrive, per esempio con *⇩ Crea IFC* dai DXF 3D):
  - **IFC2x3**: per programmi meno recenti o capitolati che lo richiedono (superfici come IfcFaceBasedSurfaceModel, canali e tubi come IfcFlowSegment);
  - **IFC4** (predefinito, consigliato);
  - **IFC4.3 ADD2**: infrastrutture e programmi recenti.
  La lettura riconosce da sola tutti e tre gli schemi, qualunque sia la scelta.
- **Intelligenza artificiale**: chiave API e modello (Opus 5.5 consigliato, Sonnet 5.5 o Haiku 5.5 più economici).

**Salva e applica** ricarica la finestra. **Ripristina predefiniti** torna alle impostazioni iniziali; lingua e chiave API restano.

## 10. Tasti rapidi

| Tasto | Azione |
|---|---|
| F1 | questo manuale |
| F5 | rileggi l'elenco dei file |
| Maiusc+F5 | ricarica dal disco il file aperto |
| Ctrl+F5 | chiudi tutte le viste e rileggi l'elenco |
| Ctrl+P | anteprima di stampa |
| Ctrl+Maiusc+P | stampa con Windows o Mac |
| T (IFC) | mostra o nasconde il terreno |
| W A S D, Q E, Maiusc, Esc (IFC) | Cammina e Vola |
| C (IFC, Cammina) | collisioni sì/no |
| Z / Maiusc+Z (IFC) | Inquadra / Zoom totale |
| F (IFC) | inquadra l'elemento selezionato |
| Maiusc + sinistro, destro, centrale | sposta la vista (pan) |
| X (IFC) | apre/chiude la Sezione |
| Ctrl+Maiusc+S / M / F | stacca la vista / massimizza / schermo intero |

## 11. Riservatezza e sicurezza

- Il programma **legge** i file e non li modifica mai (🔒 sola lettura). Le conversioni (DOC, PPT…) avvengono su copie temporanee; «Apri con programma…» apre per default una copia in sola lettura.
- Su PC il server interno risponde solo a questo computer (127.0.0.1).
- Nessun dato esce dal dispositivo, salvo quando lo chiedi tu:
  - con **Copia e apri l'AI scelta** il testo lo incolli tu;
  - con la chiave API il testo preparato va ad Anthropic.

## 12. Aggiornare questo manuale

Il manuale è scritto in `manual/MANUALE.it.md` e `manual/MANUAL.en.md`. A ogni nuova versione del programma:

1. aggiorna il manuale;
2. esegui `python tools/build_manual.py`, che rigenera la pagina `aiuto.html` della versione PC e dell'app web.

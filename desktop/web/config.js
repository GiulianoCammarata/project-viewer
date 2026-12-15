/* PROJECT VIEWER - ⚙ Configurazione (2.1, 14/12/2026)
   Copyright (C) 2026 Project Viewer contributors - GPL-3.0-or-later
   Raccoglie in una finestra tutte le opzioni. Le impostazioni restano solo su questo dispositivo (memoria del browser/finestra).
   «Ripristina predefiniti» le cancella tutte (non la lingua e non la chiave API). */
'use strict';
const CFG_CHIAVI = ['pv-config', 'pv-ultime', 'pv-senza-lato', 'pv-disposizione', 'pv-ifc-pannelli', 'pv-ifc-reale', 'pv-ifc-chiusi', 'pv-ifc-qualita', 'pv-ifc-schema'];
const CFG_TIPI = { PDF: 'PDF', CAD: 'Disegni CAD (DWG, DXF, DGN)', IFC: 'Modelli IFC', DOC: 'Word e testi (DOC, DOCX, RTF, ODT)', XLS: 'Fogli (XLS, XLSX, CSV, ODS)',
  CME: 'Computi PriMus (XPWE)', GIS: 'Mappe GIS (shapefile, GeoJSON, KML, GPX)', M3D: 'Modelli 3D e nuvole di punti (STL, OBJ, glTF, STEP, IGES, LAS…)', PPT: 'Presentazioni (PPT, PPTX)', IMG: 'Immagini', TXT: 'Testo e codice (TXT, JSON, XML…)', VID: 'Video e audio', P7M: 'Firmati digitalmente (P7M)', ZIP: 'Archivi (ZIP, RAR, 7Z)', ALTRO: 'Altri file' };

function applicaScala() {          // dimensione dei caratteri di elenco, menu e barre (non tocca i visualizzatori)
  const z = CFG.scala && CFG.scala !== 100 ? String(CFG.scala / 100) : '';
  for (const s of ['header', '#lato', '#schede', '#barra-file', 'footer']) { const e = document.querySelector(s); if (e) e.style.zoom = z; }
}
applicaScala();

function apriConfigurazione() {
  const vecchio = $('dlg-config'); if (vecchio) vecchio.remove();
  const ls = (k, d = '') => { try { return localStorage.getItem(k) ?? d; } catch (e) { return d; } };
  const riga = (...f) => el('div', { class: 'cfg-riga' }, ...f);
  const casella = (id, testo, on, titolo) => el('label', { class: 'cfg-c', title: titolo || '' }, el('input', { type: 'checkbox', id, ...(on ? { checked: 'checked' } : {}) }), ' ' + testo);
  const scelta = (id, voci, val) => { const s = el('select', { id }, ...voci.map(([v, t]) => el('option', { value: v, text: t }))); s.value = val; return s; };
  const sez = (titolo, ...f) => el('fieldset', { class: 'cfg-s' }, el('legend', { text: titolo }), ...f);
  const cats = Object.keys(CAT).concat(['ALTRO']).filter((c, i, a) => a.indexOf(c) === i);
  const lingua = document.querySelector('[data-lingua]') && typeof window.pvLingua === 'function';
  const iaInfo = el('span', { class: 'nota', text: '…' });
  const d = el('div', { id: 'dlg-config', class: 'dlg-sfondo', onclick: (e) => { if (e.target === d) d.remove(); } },
    el('div', { class: 'carta dlg cfg' },
      el('h3', { text: '⚙ Configurazione' }),
      sez('Aspetto',
        lingua ? riga(el('span', { text: 'Lingua' }), scelta('cfg-lingua', [['it', 'Italiano'], ['en', 'English']], (document.documentElement.lang || 'it').slice(0, 2))) : '',
        riga(el('span', { text: 'Dimensione dei caratteri di elenco e menu' }), scelta('cfg-scala', [[85, '85 %'], [100, '100 % (normale)'], [115, '115 %'], [130, '130 %'], [150, '150 %']], String(CFG.scala || 100)))),
      sez('File da mostrare',
        el('div', { class: 'cfg-griglia' }, ...cats.map((c) => casella('cfg-t-' + c, CFG_TIPI[c] || c, !cfgNascosto(c)))),
        casella('cfg-ultime', 'Mostra solo le ultime versioni (all\'avvio)', ls('pv-ultime') === '1', 'Stessa opzione della casella sotto la ricerca'),
        casella('cfg-perdata', 'Per i file senza revisione nel nome (revNN, VersNN…) l\'ultima versione è quella con la data di modifica più recente', CFG.perData !== false),
        WEBAPP ? '' : casella('cfg-auto', 'Rileggi da solo l\'elenco dei file (ogni 30 s e quando si torna alla finestra)', CFG.auto !== false)),
      sez('Disposizione',
        casella('cfg-lato', 'Elenco dei file visibile all\'avvio', ls('pv-senza-lato') !== '1'),
        riga(el('span', { text: 'File aperti' }), scelta('cfg-disp', [['una', '▣ Uno alla volta (schede)'], ['aff', '▥ Affiancati'], ['lib', '❐ Finestre libere']], ls('pv-disposizione', 'una')))),
      sez('Modelli IFC',
        riga(el('span', { text: 'Pannelli laterali (Modelli, Proprietà)' }), scelta('cfg-pann', [['fissi', 'Fissi (si chiudono con ☰)'], ['auto', 'A scomparsa: si aprono passando col mouse sul bordo'], ['flot', 'Flottanti: finestre da spostare sopra il disegno']], ls('pv-ifc-pannelli', 'fissi'))),
        casella('cfg-reale', 'Rendering realistico (materiali, luce, ombre) all\'apertura; altrimenti colori per disciplina', ls('pv-ifc-reale') !== '0'),
        riga(el('span', { text: 'Qualità del rendering 3D' }), scelta('cfg-qual', [['base', 'Base (veloce, PC modesti e tablet)'], ['alta', 'Alta: ombreggiatura dei contatti, spigoli, anti-aliasing'], ['massima', 'Massima (scheda grafica dedicata)']], ls('pv-ifc-qualita', 'alta'))),
        riga(el('span', { text: 'Schema IFC dei file creati (DXF 3D → IFC)', title: 'La lettura riconosce da sola IFC2x3, IFC4 e IFC4.3. Questa scelta vale per gli IFC che il viewer scrive.' }), scelta('cfg-schema', [['IFC2X3', 'IFC2x3 (programmi meno recenti)'], ['IFC4', 'IFC4 (predefinito, consigliato)'], ['IFC4X3_ADD2', 'IFC4.3 ADD2 (infrastrutture, programmi recenti)']], ls('pv-ifc-schema', 'IFC4')))),
      WEBAPP ? '' : sez('Apri con programma (si esce dal viewer)',
        el('div', { class: 'nota', text: 'Project Viewer è in sola lettura. «Apri con programma…» apre per default una copia temporanea in sola lettura; il file originale solo se lo consenti nella finestra. Qui si può fissare il programma per ogni tipo di file (es. dwg → nanoCAD).' }),
        el('div', { id: 'cfg-programmi' }),
        riga(el('input', { id: 'cfg-prog-est', placeholder: 'estensione, es. dwg', style: 'width:150px' }),
          el('button', { class: 'b', text: 'Scegli il programma…', onclick: async () => {
            const est = ($('cfg-prog-est').value || '').trim().replace(/^\./, '').toLowerCase();
            if (!/^[a-z0-9]{1,8}$/.test(est)) { alert('Scrivi prima l\'estensione del tipo di file (es. dwg, pdf, docx).'); return; }
            try { const prog = window.scegliProgrammaInstallato ? await window.scegliProgrammaInstallato(est, `Programma per i file .${est}`) : (await api('scegli_programma')).prog; if (prog) { programmi[est] = prog; $('cfg-prog-est').value = ''; disegnaProgrammi(); } }
            catch (e) { alert('Scelta non riuscita: ' + e.message); } } }))),
      sez('Riassunto con l\'intelligenza artificiale',
        el('div', { class: 'nota', text: 'Il riassunto gratuito («Copia e apri l\'AI scelta»: Claude, ChatGPT, Gemini, Copilot…) non richiede nulla. La chiave Claude API è facoltativa e si paga a consumo.' }),
        riga(iaInfo, el('button', { class: 'b', text: 'Chiave API e modello…', onclick: () => dialogoChiave(aggiornaIA) }))),
      el('div', { class: 'azioni' },
        el('button', { class: 'b primario', text: 'Salva e applica', onclick: salva }),
        el('button', { class: 'b', text: 'Ripristina predefiniti', title: 'Torna alle impostazioni iniziali (lingua e chiave API restano)', onclick: ripristina }),
        el('button', { class: 'b', text: 'Annulla', onclick: () => d.remove() })),
      el('div', { class: 'nota', text: 'Le impostazioni restano solo su questo dispositivo. Dopo il salvataggio la finestra si ricarica (i file aperti vanno riaperti).' })));
  document.body.append(d);
  const programmi = { ...(CFG.programmi || {}) };
  function disegnaProgrammi() {
    const box = $('cfg-programmi'); if (!box) return; box.innerHTML = '';
    const k = Object.keys(programmi).sort();
    if (!k.length) box.append(el('div', { class: 'nota', text: 'Nessuno: si usa il programma predefinito del sistema (o la scelta sul momento).' }));
    for (const e of k) box.append(el('div', { class: 'cfg-prog' }, el('b', { text: '.' + e }), el('code', { text: programmi[e] }),
      el('button', { class: 'b mini', text: '✕', title: 'Togli', onclick: () => { delete programmi[e]; disegnaProgrammi(); } })));
  }
  disegnaProgrammi();
  aggiornaIA();
  async function aggiornaIA() {
    const s = await statoIA();
    iaInfo.textContent = (s.chiave ? `Chiave impostata (····${s.finale || ''}) · ${IA_NOMI[s.modello] || s.modello}` : 'Nessuna chiave API (si usa solo la via gratuita)') +
      (s.ollama && s.ollama.length ? ` · Ollama: ${s.ollama[0]}` : '');
  }
  function salva() {
    const v = (id) => $(id) && $(id).value, c = (id) => !!($(id) && $(id).checked);
    const nuovo = { ...CFG, scala: +v('cfg-scala') || 100, nascondi: cats.filter((k) => !c('cfg-t-' + k)), perData: c('cfg-perdata') };
    if (!WEBAPP) { nuovo.auto = c('cfg-auto'); nuovo.programmi = programmi; }
    if (nuovo.nascondi.length === cats.length) nuovo.nascondi = [];          // almeno qualcosa da vedere
    try {
      localStorage.setItem('pv-config', JSON.stringify(nuovo));
      localStorage.setItem('pv-ultime', c('cfg-ultime') ? '1' : '0');
      localStorage.setItem('pv-senza-lato', c('cfg-lato') ? '' : '1');
      localStorage.setItem('pv-disposizione', v('cfg-disp'));
      localStorage.setItem('pv-ifc-pannelli', v('cfg-pann'));
      localStorage.setItem('pv-ifc-reale', c('cfg-reale') ? '1' : '0');
      localStorage.setItem('pv-ifc-qualita', v('cfg-qual') || 'alta');
      localStorage.setItem('pv-ifc-schema', v('cfg-schema') || 'IFC4');
    } catch (e) { /* memoria non disponibile */ }
    if (lingua && v('cfg-lingua') && v('cfg-lingua') !== (document.documentElement.lang || 'it').slice(0, 2)) { window.pvLingua(v('cfg-lingua')); return; }
    location.reload();
  }
  function ripristina() {
    if (!confirm('Ripristinare tutte le impostazioni predefinite?')) return;
    try { for (const k of CFG_CHIAVI) localStorage.removeItem(k); } catch (e) { /* */ }
    location.reload();
  }
}
{ const b = $('b-config'); if (b) b.onclick = apriConfigurazione; }

// ------------------------------------------------------------------ ? Manuale d'uso (aiuto.html, generato da tools/build_manual.py)
function apriAiuto() {
  const f = { rel: '? manuale', nome: INGLESE() ? 'User manual' : 'Manuale d\'uso', dir: '', est: '?', cat: 'ALTRO', virtuale: true, size: 0, mtime: Date.now() / 1000 };
  const s0 = schede.find((s) => s.f.rel === f.rel); if (s0) { attiva_(s0); return; }
  const s = nuovaScheda(f); attiva_(s);
  const fr = el('iframe', { src: 'aiuto.html#lang=' + (INGLESE() ? 'en' : 'it'), title: f.nome });
  s.vista.innerHTML = ''; s.vista.style.overflow = 'hidden'; s.vista.append(fr);
  s.azioni.push(el('button', { class: 'b', text: 'Apri a parte', title: 'Apre il manuale in una finestra separata (da stampare o tenere accanto)', onclick: () => window.open('aiuto.html#lang=' + (INGLESE() ? 'en' : 'it'), '_blank') }));
  attiva_(s);
}
{ const b = $('b-aiuto'); if (b) b.onclick = apriAiuto; }
addEventListener('keydown', (e) => { if (e.key === 'F1') { e.preventDefault(); apriAiuto(); } });

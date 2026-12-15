// Project Viewer & Organizer – automazione: lotti di stampa, plottaggio, conversione, unione, archivio, elenchi
// automazione.js 1.0 – 15/12/2026
// Un'«automazione» = QUALI file (cartella, sottocartelle, tipi, nome con jolly, ultime versioni, solo cambiati)
//                  + COSA fare (stampa/plottaggio, PDF, unione con testata, ZIP, elenco documenti)
//                  + QUANDO (a mano, ogni giorno all'ora scelta, ogni N minuti, quando i file cambiano).
// ⏺ Registra: si aprono i file e si preme «Stampa con Windows»; allo stop diventa un'automazione da rieseguire.
// Tutto avviene mentre il programma è aperto. I risultati vanno in Download\Project Viewer\<nome>: i file del progetto non cambiano mai.
// Le automazioni restano su questo computer (localStorage pv-automazioni), legate alla cartella del progetto.
'use strict';
(function () {
  const $ = (id) => document.getElementById(id);
  const CHIAVE = 'pv-automazioni';
  const AZIONI = {
    stampa: 'Stampa / plotta (stampante o plotter scelto, senza finestre)',
    pdf: 'Converti in PDF (Word, Excel, PowerPoint, DWG/DXF, IFC, immagini)',
    unisci: 'Unisci in un solo PDF con testata (frontespizio, intestazione, indice)',
    zip: 'Comprimi in un archivio ZIP',
    dwg: 'Converti i DXF in DWG (programma e versione scelti in «Salva come DWG»)',
    pdfdxf: 'Converti i PDF vettoriali in DXF (opzioni scelte in «PDF → DXF/DWG», anche DWG)',
    elenco: 'Elenco documenti (Excel: codice, titolo, revisione, data)',
  };
  const QUANDO = { mano: 'Solo quando premo ▶ Esegui', ora: 'Ogni giorno all\'ora scelta', ogni: 'Ogni N minuti', cambio: 'Quando i file cambiano (calcoli rigenerati)' };
  const GIORNI = ['Do', 'Lu', 'Ma', 'Me', 'Gi', 'Ve', 'Sa'];
  const PLOT = ['dwg', 'dxf', 'dgn', 'ifc'];               // si stampano come vista (immagine ad alta risoluzione)
  const IMG = ['png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp'];
  const OFFICE = ['csv', 'tsv', 'doc', 'docx', 'docm', 'dot', 'dotx', 'rtf', 'odt', 'xls', 'xlsx', 'xlsm', 'ods', 'ppt', 'pptx', 'pptm', 'pps', 'ppsx', 'odp'];

  const tutte = () => { try { return JSON.parse(localStorage.getItem(CHIAVE) || '[]'); } catch (e) { return []; } };
  const salvaTutte = (l) => { try { localStorage.setItem(CHIAVE, JSON.stringify(l)); } catch (e) { /* */ } };
  const mie = () => tutte().filter((a) => a.radice === A?.radice);
  const aggiorna = (a) => { const l = tutte(); const i = l.findIndex((x) => x.id === a.id); if (i >= 0) l[i] = a; else l.push(a); salvaTutte(l); };
  const togli = (id) => salvaTutte(tutte().filter((x) => x.id !== id));
  const oraIt = (t) => new Date(t).toLocaleString('it-IT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

  // ---------------------------------------------------------------- scelta dei file
  function jolly(p) { return new RegExp('^' + p.trim().replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', 'i'); }
  function fileDi(a) {
    const s = a.sel;
    let l;
    if (s.tipo === 'elenco') l = s.rels.map((r) => FILES.find((f) => f.rel === r)).filter(Boolean);
    else {
      const d = s.dir || '';
      const nomi = (s.jolly || '').split(/[;,]\s*|\s+/).filter(Boolean).map(jolly);
      l = FILES.filter((f) => (f.dir === d || (s.sotto && (d === '' || f.dir.startsWith(d + '/'))))
        && (!s.cat?.length || s.cat.includes(f.cat)) && (!s.ultime || f.ultima !== false)
        && (!nomi.length || nomi.some((re) => re.test(f.nome))));
      l.sort((x, y) => x.rel.localeCompare(y.rel, 'it', { numeric: true }));
    }
    if (s.soloCambiati && a.firme) l = l.filter((f) => a.firme[f.rel] !== f.mtime + '_' + f.size);
    return l.slice(0, 500);
  }

  // ---------------------------------------------------------------- utilità
  async function postBytes(url, dati, tipo = 'application/octet-stream') {
    const r = await (await fetch(url, { method: 'POST', body: dati, headers: { 'Content-Type': tipo } })).json();
    if (r.errore) throw new Error(r.errore); return r;
  }
  const salvaDl = (bytes, dir, n) => postBytes(`/api/salva_download?dir=${encodeURIComponent(dir)}&n=${encodeURIComponent(n)}`, bytes);
  const stem = (n) => n.replace(/\.[^.]+$/, '');
  // vista di un disegno o modello in un riquadro nascosto -> PNG ad alta risoluzione (come «Stampa con Windows» sulla vista)
  async function immagineVista(f, attesaMax = 90000) {
    const pag = PLOT.includes(f.est) && f.est !== 'ifc' ? (f.est === 'dxf' && typeof is3D === 'function' && is3D(f) ? 'cad/3d.html' : 'cad/index.html') : 'ifc/index.html';
    const fr = el('iframe', { src: pag + '?f=' + encodeURIComponent(f.rel), style: 'position:fixed;left:-4000px;top:0;width:1600px;height:1130px;border:0', 'aria-hidden': 'true' });
    document.body.append(fr);
    try {
      const t0 = Date.now(); let url = null;
      while (Date.now() - t0 < attesaMax) {
        await new Promise((ok) => setTimeout(ok, 1500));
        try { url = fr.contentWindow.immagineStampa?.(3); } catch (e) { url = null; }
        if (url) { await new Promise((ok) => setTimeout(ok, 1500)); url = fr.contentWindow.immagineStampa?.(3) || url; break; }
      }
      if (!url) throw new Error('vista non pronta (file troppo grande o non leggibile)');
      return await (await fetch(url)).blob();
    } finally { fr.remove(); }
  }
  async function caricaPdfLib() {
    if (window.PDFLib) return window.PDFLib;
    await new Promise((ok, ko) => { const s = document.createElement('script'); s.src = 'lib/pdf-lib.min.js'; s.onload = ok; s.onerror = () => ko(new Error('pdf-lib non trovata')); document.head.append(s); });
    return window.PDFLib;
  }
  async function pdfDaImmagine(blob, titolo) {          // immagine -> PDF A3 (orizzontale o verticale come l'immagine)
    const { PDFDocument } = await caricaPdfLib();
    const doc = await PDFDocument.create(); doc.setTitle(titolo); doc.setCreator('Project Viewer & Organizer');
    const b = new Uint8Array(await blob.arrayBuffer());
    const im = blob.type.includes('png') || (b[0] === 0x89 && b[1] === 0x50) ? await doc.embedPng(b) : await doc.embedJpg(b);
    const oriz = im.width >= im.height, W = oriz ? 1190.55 : 841.89, H = oriz ? 841.89 : 1190.55, m = 20;
    const k = Math.min((W - 2 * m) / im.width, (H - 2 * m) / im.height);
    const p = doc.addPage([W, H]); p.drawImage(im, { x: (W - im.width * k) / 2, y: (H - im.height * k) / 2, width: im.width * k, height: im.height * k });
    return doc.save();
  }
  async function immagineInPng(f) {                      // GIF/WEBP/BMP -> PNG per pdf-lib
    const img = new Image(); img.src = urlFile(f.rel); await img.decode();
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0);
    return new Promise((ok) => c.toBlob(ok, 'image/png'));
  }

  // ---------------------------------------------------------------- esecuzione
  const inCorso = new Set();
  async function esegui(a, log = () => {}, perchè = 'a mano') {
    if (inCorso.has(a.id)) return;
    inCorso.add(a.id);
    const t0 = Date.now(), files = fileDi(a), errori = [], fatti = [];
    const dir = a.nome || 'Automazione';
    log(`▶ ${a.nome} (${perchè}): ${files.length} file`);
    try {
      if (!files.length) { log('Nessun file da trattare.'); return; }
      if (a.azione === 'stampa') {
        if (!STATO.windows) throw new Error('la stampa senza finestre è disponibile su Windows');
        for (const [i, f] of files.entries()) {
          log(`${i + 1}/${files.length} ${f.nome}`);
          try {
            let r;
            if (PLOT.includes(f.est)) r = await postBytes(`/api/stampa_immagine?n=${encodeURIComponent(f.nome)}&stampante=${encodeURIComponent(a.opz.stampante || '')}&copie=${a.opz.copie || 1}`, await immagineVista(f), 'image/png');
            else r = await api('stampa', { p: f.rel, stampante: a.opz.stampante || '', copie: a.opz.copie || 1 });
            if (r.errore) throw new Error(r.errore);
            if (r.esito !== 'ok') throw new Error(r.esito || 'non stampato');
            fatti.push(f.nome);
          } catch (e) { errori.push(`${f.nome}: ${e.message}`); }
        }
      } else if (a.azione === 'pdf') {
        for (const [i, f] of files.entries()) {
          log(`${i + 1}/${files.length} ${f.nome}`);
          try {
            const n = stem(f.nome) + '.pdf';
            if (f.est === 'pdf') await salvaDl(await (await fetch(urlFile(f.rel))).arrayBuffer(), dir, f.nome);
            else if (OFFICE.includes(f.est)) {
              const r = await api('converti', { p: f.rel, a: 'pdf' });
              if (r.errore || !/\.pdf$/i.test(decodeURIComponent(r.url || ''))) throw new Error(r.errore || 'conversione in PDF non disponibile');
              const c = await api('copia_download', { c: r.url.split('/')[2], n, dir }); if (c.errore) throw new Error(c.errore);
            } else if (PLOT.includes(f.est)) await salvaDl(await pdfDaImmagine(await immagineVista(f), f.nome), dir, n);
            else if (IMG.includes(f.est) || f.est === 'tif' || f.est === 'tiff') {
              const b = ['png', 'jpg', 'jpeg'].includes(f.est) ? await (await fetch(urlFile(f.rel))).blob() : await immagineInPng(f);
              await salvaDl(await pdfDaImmagine(b, f.nome), dir, n);
            } else throw new Error('formato non convertibile in PDF');
            fatti.push(n);
          } catch (e) { errori.push(`${f.nome}: ${e.message}`); }
        }
      } else if (a.azione === 'unisci') {
        if (!window.PV_UNIONE) throw new Error('modulo Unione PDF non caricato');
        let T = {}; try { T = JSON.parse(localStorage.getItem('pv-testata') || '{}'); } catch (e) { /* */ }
        T = Object.assign({ progetto: A?.nome || '', modo: 'fronte', indice: true, titoloRaccolta: a.nome }, T, { modo: a.opz.modo || T.modo || 'fronte', titoloRaccolta: a.opz.titolo || a.nome });
        const ok = files.filter((f) => f.est === 'pdf' || OFFICE.includes(f.est));
        const r = await window.PV_UNIONE.componi(ok.map((f) => ({ f, c: window.PV_UNIONE.campiDa(f) })), T, (t) => log(t));
        const n = `${(T.titoloRaccolta || 'Raccolta').replace(/[\\/:*?"<>|]+/g, '_')}_${new Date().toISOString().slice(0, 10)}.pdf`;
        await salvaDl(r.bytes, dir, n); fatti.push(`${n} (${r.pagine} pagine)`); errori.push(...r.errori);
      } else if (a.azione === 'dwg') {
        if (!window.PV_DWG) throw new Error('modulo DWG non caricato');
        for (const [i, f] of files.filter((x) => x.est === 'dxf').entries()) {
          log(`${i + 1} ${f.nome}`);
          try { fatti.push(await window.PV_DWG.converti(f)); } catch (e) { errori.push(`${f.nome}: ${e.message}`); }
        }
        if (!files.some((x) => x.est === 'dxf')) errori.push('nessun DXF fra i file scelti');
      } else if (a.azione === 'pdfdxf') {
        if (!window.PV_PDFDXF) throw new Error('modulo PDF → DXF non caricato');
        for (const [i, f] of files.filter((x) => x.est === 'pdf').entries()) {
          log(`${i + 1} ${f.nome}`);
          try { const r = await window.PV_PDFDXF.converti(f); fatti.push(...r.file, ...r.dwg); } catch (e) { errori.push(`${f.nome}: ${e.message}`); }
        }
        if (!files.some((x) => x.est === 'pdf')) errori.push('nessun PDF fra i file scelti');
      } else if (a.azione === 'zip') {
        const rels = files.map((f) => f.rel);
        const pz = rels.map((r) => r.split('/').slice(0, -1));
        let com = pz[0] || []; for (const p of pz) { let k = 0; while (k < com.length && com[k] === p[k]) k++; com = com.slice(0, k); }
        const r = await (await fetch('/api/comprimi', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ dir: com.join('/'), files: rels, formato: 'zip', nome: a.nome }) })).json();
        if (r.errore) throw new Error(r.errore);
        for (;;) { await new Promise((ok) => setTimeout(ok, 800)); const st = await api('comprimi_stato', { id: r.id }); log(`Compressione ${st.fatti || 0}/${st.tot || rels.length}`); if (st.stato === 'fatto') { fatti.push(st.out); break; } if (st.stato === 'errore') throw new Error(st.errore); }
      } else if (a.azione === 'elenco') {
        const campi = window.PV_UNIONE?.campiDa || ((f) => ({ codice: '', sigla: '', titolo: stem(f.nome), rev: '', data: '' }));
        const righe = [['N.', 'Codice', 'Sigla', 'Titolo', 'Rev.', 'Data', 'Formato', 'Dimensione (kB)', 'Cartella', 'File', 'Ultima versione']];
        files.forEach((f, i) => { const c = campi(f); righe.push([i + 1, c.codice, c.sigla, c.titolo, c.rev, c.data, f.est.toUpperCase(), Math.round(f.size / 1024), f.dir || '(radice)', f.nome, f.ultima === false ? 'no (superata)' : 'sì']); });
        if (!window.XLSX) await new Promise((ok, ko) => { const s = document.createElement('script'); s.src = 'lib/xlsx.full.min.js'; s.onload = ok; s.onerror = ko; document.head.append(s); });
        const ws = XLSX.utils.aoa_to_sheet(righe); ws['!cols'] = [6, 34, 12, 50, 6, 11, 8, 10, 30, 50, 12].map((w) => ({ wch: w }));
        const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Elenco documenti');
        const n = `Elenco_documenti_${new Date().toISOString().slice(0, 10)}.xlsx`;
        const r = await salvaDl(new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx' })), dir, n); fatti.push(r.file);
      }
    } catch (e) { errori.push(e.message); }
    finally {
      inCorso.delete(a.id);
      const ag = mie().find((x) => x.id === a.id) || a;
      ag.ultimo = { t: Date.now(), n: fatti.length, errori: errori.slice(0, 20), durata: Math.round((Date.now() - t0) / 1000), perchè };
      ag.firme = Object.fromEntries(fileDi({ ...ag, sel: { ...ag.sel, soloCambiati: false } }).map((f) => [f.rel, f.mtime + '_' + f.size]));
      if (a.id) aggiorna(ag);
      const msg = `«${a.nome}»: ${fatti.length} fatti${errori.length ? `, ${errori.length} con errori` : ''} (${ag.ultimo.durata} s).`;
      log('■ ' + msg + (errori.length ? '\n  ' + errori.join('\n  ') : '') + (fatti.length && a.azione !== 'stampa' ? '\n  Risultati in ' + (a.azione === 'zip' ? fatti[0] : (a.azione === 'dwg' ? 'Download\\Project Viewer\\DWG' : a.azione === 'pdfdxf' ? 'Download\\Project Viewer\\DXF' : 'Download\\Project Viewer\\' + dir)) : ''));
      avvisoStampa('Automazione ' + msg, errori.length > 0, 9000);
      disegnaLista?.();
    }
  }

  // ---------------------------------------------------------------- pianificazione (solo a programma aperto)
  function scaduta(a, ora = new Date()) {
    const q = a.quando || { tipo: 'mano' }, ult = a.ultimo?.t || a.creata || 0;
    if (a.sospesa || q.tipo === 'mano') return false;
    if (q.tipo === 'ogni') return Date.now() - ult >= Math.max(5, +q.minuti || 60) * 60000;
    if (q.tipo === 'ora') {
      const [h, m] = (q.ora || '18:00').split(':').map(Number);
      const oggi = new Date(ora); oggi.setHours(h, m, 0, 0);
      return (q.giorni?.length ? q.giorni.includes(ora.getDay()) : true) && ora >= oggi && ora - oggi < 3 * 3600e3 && ult < +oggi;
    }
    if (q.tipo === 'cambio') {
      if (!a.firme) return false;
      return fileDi({ ...a, sel: { ...a.sel, soloCambiati: false } }).some((f) => a.firme[f.rel] !== f.mtime + '_' + f.size) && Date.now() - ult > 60000;
    }
    return false;
  }
  setInterval(() => {
    if (!STATO?.radice || !A) return;
    for (const a of mie()) if (scaduta(a) && !inCorso.has(a.id)) esegui(a, logRiga, a.quando.tipo === 'cambio' ? 'file cambiati' : 'a orario');
  }, 30000);

  // ---------------------------------------------------------------- registrazione (macro)
  let reg = null;
  function avviaRegistrazione() {
    reg = { files: [], stampa: false, pdf: false };
    const apri0 = window.apriFile, stw = $('b-stampa-win');
    reg.ripristina = () => { window.apriFile = apri0; stw?.removeEventListener('click', segnaStampa, true); };
    const segnaStampa = () => { reg.stampa = true; if (attiva && !attiva.f.virtuale && !reg.files.includes(attiva.f.rel)) reg.files.push(attiva.f.rel); bReg.textContent = `⏹ Ferma (${reg.files.length} file)`; };
    stw?.addEventListener('click', segnaStampa, true);
    // apriFile è una funzione globale (app.js): la avvolgo per annotare i file aperti
    window.apriFile = function (f) { if (f && !f.virtuale && !reg.files.includes(f.rel)) reg.files.push(f.rel); bReg.textContent = `⏹ Ferma (${reg.files.length} file)`; return apri0.apply(this, arguments); };
    bReg.classList.add('vivo'); bReg.textContent = '⏹ Ferma (0 file)';
    avvisoStampa('Registrazione in corso: apri i file nell\'ordine voluto (e premi «Stampa con Windows» se vuoi stamparli). Poi premi ⏹ Ferma.', false, 9000);
  }
  function fermaRegistrazione() {
    const r = reg; reg = null; r.ripristina(); bReg.classList.remove('vivo'); bReg.textContent = '⏺ Registra';
    if (!r.files.length) { avvisoStampa('Registrazione vuota: nessun file aperto.', true, 5000); return; }
    const a = nuova(); a.nome = `Registrata ${new Date().toLocaleString('it-IT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(/[/:]/g, '.')}`;
    a.sel = { tipo: 'elenco', rels: r.files }; a.azione = r.stampa ? 'stampa' : 'pdf';
    finestra(a);
  }
  // apriFile (app.js, script classico) è una proprietà di window: sostituirla vale anche per i clic nell'elenco.

  // ---------------------------------------------------------------- finestra
  function nuova() {
    return { id: 'a' + Date.now().toString(36), radice: A?.radice, nome: '', creata: Date.now(), azione: 'pdf', opz: { stampante: '', copie: 1, modo: 'fronte', titolo: '' },
      sel: { tipo: 'cartella', dir: capitolo || '', sotto: true, ultime: true, cat: [], jolly: '', soloCambiati: false }, quando: { tipo: 'mano', ora: '18:00', giorni: [1, 2, 3, 4, 5], minuti: 60 } };
  }
  let disegnaLista = null, logBox = null;
  function logRiga(t) { if (logBox) { logBox.textContent += t + '\n'; logBox.scrollTop = logBox.scrollHeight; } }

  function finestra(daModificare) {
    const vecchio = $('dlg-auto'); if (vecchio) vecchio.remove();
    const lista = el('div', { class: 'au-lista' });
    const editor = el('div', { class: 'au-editor' });
    logBox = el('pre', { class: 'au-log' });
    disegnaLista = () => {
      lista.innerHTML = '';
      const l = mie();
      if (!l.length) lista.append(el('div', { class: 'nota', text: 'Nessuna automazione per questo progetto. Creane una con «＋ Nuova» oppure registrala con «⏺ Registra».' }));
      for (const a of l) {
        const q = a.quando || {};
        const quando = q.tipo === 'ora' ? `ogni giorno${q.giorni?.length && q.giorni.length < 7 ? ' (' + q.giorni.map((g) => GIORNI[g]).join(' ') + ')' : ''} alle ${q.ora}` : q.tipo === 'ogni' ? `ogni ${q.minuti} min` : q.tipo === 'cambio' ? 'quando i file cambiano' : 'a mano';
        const n = fileDi(a).length;
        lista.append(el('div', { class: 'au-voce' + (a.sospesa ? ' sospesa' : '') },
          el('div', { class: 'au-t' }, el('b', { text: a.nome || '(senza nome)' }), el('small', { text: ` · ${AZIONI[a.azione].split(' (')[0]} · ${n} file · ${quando}${a.sospesa ? ' · SOSPESA' : ''}` }),
            a.ultimo ? el('div', { class: 'nota', text: `Ultima esecuzione ${oraIt(a.ultimo.t)} (${a.ultimo.perchè}): ${a.ultimo.n} fatti${a.ultimo.errori?.length ? ', ' + a.ultimo.errori.length + ' errori' : ''}` }) : ''),
          el('button', { class: 'b primario', text: inCorso.has(a.id) ? '… in corso' : '▶ Esegui', disabled: inCorso.has(a.id) ? 'disabled' : null, onclick: () => { esegui(a, logRiga); disegnaLista(); } }),
          el('button', { class: 'b', text: '✎', title: 'Modifica', onclick: () => modifica(a) }),
          el('button', { class: 'b', text: a.sospesa ? '▷' : '⏸', title: a.sospesa ? 'Riattiva la pianificazione' : 'Sospendi la pianificazione', onclick: () => { a.sospesa = !a.sospesa; aggiorna(a); disegnaLista(); } }),
          el('button', { class: 'b', text: '🗑', title: 'Elimina questa automazione (i file non vengono toccati)', onclick: () => { if (confirm(`Eliminare l'automazione «${a.nome}»?`)) { togli(a.id); editor.innerHTML = ''; disegnaLista(); } } })));
      }
    };
    async function modifica(a0) {
      const a = JSON.parse(JSON.stringify(a0));
      editor.innerHTML = '';
      const inp = (v, on, o = {}) => { const i = el('input', { value: v ?? '', 'data-gramm': 'false', ...o }); i.oninput = () => { on(i.value); conta(); }; return i; };
      const sel = (voci, v, on) => { const s = el('select', {}, ...Object.entries(voci).map(([k, t]) => el('option', { value: k, text: t }))); s.value = v; s.onchange = () => { on(s.value); mostra(); conta(); }; return s; };
      const casella = (testo, v, on) => { const c = el('input', { type: 'checkbox' }); c.checked = !!v; c.onchange = () => { on(c.checked); conta(); }; return el('label', { class: 'au-c' }, c, ' ' + testo); };
      const cartelle = [...new Set(FILES.map((f) => f.dir))].sort((x, y) => x.localeCompare(y, 'it', { numeric: true }));
      const dirs = { '': '(tutto il progetto)' }; for (const d of cartelle) if (d) dirs[d] = d;
      const nFile = el('div', { class: 'nota' });
      const conta = () => { const l = fileDi(a); nFile.textContent = `${l.length} file scelti ora: ` + l.slice(0, 6).map((f) => f.nome).join(', ') + (l.length > 6 ? '…' : ''); };
      // tipi
      const presenti = [...new Set(FILES.map((f) => f.cat))];
      const tipi = el('div', { class: 'au-tipi' }, ...presenti.map((c) => casella((typeof CFG_TIPI !== 'undefined' && CFG_TIPI[c]) || c, a.sel.cat?.includes(c), (v) => { a.sel.cat = (a.sel.cat || []).filter((x) => x !== c); if (v) a.sel.cat.push(c); })));
      const bloccoSel = a.sel.tipo === 'elenco'
        ? el('div', {}, el('div', { class: 'nota', text: `File registrati (${a.sel.rels.length}), nell'ordine:` }), el('ol', { class: 'au-ol' }, ...a.sel.rels.map((r) => el('li', { text: r }))),
          el('button', { class: 'b', text: 'Usa invece una cartella con filtri', onclick: () => { a.sel = nuova().sel; modifica(a); } }))
        : el('div', {},
          el('label', { text: 'Cartella' }), sel(dirs, a.sel.dir || '', (v) => { a.sel.dir = v; }),
          casella('comprese le sottocartelle', a.sel.sotto, (v) => { a.sel.sotto = v; }), casella('solo le ultime versioni (revNN o data più recente)', a.sel.ultime, (v) => { a.sel.ultime = v; }),
          el('label', { text: 'Tipi di file (nessuna spunta = tutti)' }), tipi,
          el('label', { text: 'Nome del file (facoltativo, jolly * e ?; più modelli separati da spazio)' }), inp(a.sel.jolly, (v) => { a.sel.jolly = v; }, { placeholder: 'es. *TAV-ARC*  oppure  R-*_rev*', style: 'width:100%' }));
      // azione
      const stampanti = el('select', {}, el('option', { value: '', text: '(predefinita di Windows)' }));
      const opzStampa = el('div', {}, el('label', { text: 'Stampante o plotter' }), stampanti, el('label', { text: 'Copie' }), inp(a.opz.copie, (v) => { a.opz.copie = Math.max(1, Math.min(50, +v || 1)); }, { type: 'number', min: 1, max: 50, style: 'width:70px' }),
        el('div', { class: 'nota', text: 'PDF e documenti Office vanno alla stampante con il programma registrato in Windows; DWG, DXF, DGN e IFC si plottano come vista intera ad alta risoluzione, adattata al foglio della stampante (formato e orientamento dalle preferenze della stampante).' }));
      if (STATO.windows) api('stampanti').then((r) => { for (const p of r.stampanti || []) stampanti.append(el('option', { value: p, text: p + (p === r.predefinita ? '  (predefinita)' : '') })); stampanti.value = a.opz.stampante || ''; }).catch(() => {});
      stampanti.onchange = () => { a.opz.stampante = stampanti.value; };
      const opzUnisci = el('div', {}, el('label', { text: 'Testata' }), sel({ fronte: 'Frontespizio prima di ogni documento', intest: 'Intestazione su ogni pagina', entrambi: 'Frontespizio + intestazione', nessuna: 'Nessuna testata' }, a.opz.modo || 'fronte', (v) => { a.opz.modo = v; }),
        el('label', { text: 'Titolo della raccolta' }), inp(a.opz.titolo, (v) => { a.opz.titolo = v; }, { placeholder: 'es. Elaborati PFTE – raccolta' }),
        el('div', { class: 'nota', text: 'Progetto, committente e progettista sono quelli memorizzati in «📑 Unione PDF». Codice, titolo, revisione e data si compilano da soli per ogni file.' }));
      // quando
      const giorni = el('span', { class: 'au-giorni' }, ...[1, 2, 3, 4, 5, 6, 0].map((g) => casella(GIORNI[g], a.quando.giorni?.includes(g), (v) => { a.quando.giorni = (a.quando.giorni || []).filter((x) => x !== g); if (v) a.quando.giorni.push(g); })));
      const opzOra = el('div', {}, el('label', { text: 'Ora' }), inp(a.quando.ora, (v) => { a.quando.ora = v; }, { type: 'time', style: 'width:110px' }), giorni);
      const opzOgni = el('div', {}, el('label', { text: 'Ogni quanti minuti (minimo 5)' }), inp(a.quando.minuti, (v) => { a.quando.minuti = Math.max(5, +v || 60); }, { type: 'number', min: 5, style: 'width:90px' }));
      const opzCambio = el('div', { class: 'nota', text: 'Si avvia da sola (entro un minuto circa) quando uno dei file scelti viene riscritto, per esempio da un calcolo. Con «solo i file cambiati» tratta solo quelli.' });
      const mostra = () => {
        opzStampa.style.display = a.azione === 'stampa' ? '' : 'none'; opzUnisci.style.display = a.azione === 'unisci' ? '' : 'none';
        opzOra.style.display = a.quando.tipo === 'ora' ? '' : 'none'; opzOgni.style.display = a.quando.tipo === 'ogni' ? '' : 'none'; opzCambio.style.display = a.quando.tipo === 'cambio' ? '' : 'none';
      };
      const stato = el('div', { class: 'nota' });
      editor.append(
        el('h4', { text: a0.nome ? 'Modifica automazione' : 'Nuova automazione' }),
        el('label', { text: 'Nome' }), inp(a.nome, (v) => { a.nome = v; }, { placeholder: 'es. Stampa tavole ARC su plotter A1', style: 'width:100%' }),
        el('fieldset', { class: 'cfg-s' }, el('legend', { text: '1 · Quali file' }), bloccoSel, casella('solo i file cambiati dall\'ultima esecuzione', a.sel.soloCambiati, (v) => { a.sel.soloCambiati = v; }), nFile),
        el('fieldset', { class: 'cfg-s' }, el('legend', { text: '2 · Cosa fare' }), sel(AZIONI, a.azione, (v) => { a.azione = v; }), opzStampa, opzUnisci),
        el('fieldset', { class: 'cfg-s' }, el('legend', { text: '3 · Quando' }), sel(QUANDO, a.quando.tipo, (v) => { a.quando.tipo = v; }), opzOra, opzOgni, opzCambio,
          el('div', { class: 'nota', text: 'Le automazioni pianificate girano mentre Project Viewer & Organizer è aperto (anche ridotto a icona).' })),
        stato,
        el('div', { class: 'azioni' },
          el('button', { class: 'b primario', text: '💾 Salva', onclick: () => {
            if (!a.nome.trim()) { stato.textContent = 'Dai un nome all\'automazione.'; return; }
            if (!a.firme) a.firme = Object.fromEntries(fileDi({ ...a, sel: { ...a.sel, soloCambiati: false } }).map((f) => [f.rel, f.mtime + '_' + f.size]));
            aggiorna(a); disegnaLista(); stato.textContent = 'Salvata.';
          } }),
          el('button', { class: 'b', text: '▶ Salva ed esegui ora', onclick: () => { if (!a.nome.trim()) { stato.textContent = 'Dai un nome all\'automazione.'; return; } aggiorna(a); disegnaLista(); esegui(a, logRiga); } }),
          el('button', { class: 'b', text: 'Annulla', onclick: () => { editor.innerHTML = ''; } })));
      mostra(); conta();
    }
    const d = el('div', { id: 'dlg-auto', class: 'dlg-sfondo', onclick: (e) => { if (e.target === d) d.remove(); } },
      el('div', { class: 'carta dlg', style: 'max-width:1150px' },
        el('h3', { text: '⚙▶ Automazione' }),
        el('div', { class: 'nota', text: 'Lotti di stampa e plottaggio, conversioni in PDF, raccolte con testata, archivi ZIP ed elenchi documenti: a mano, a orario o quando i file cambiano. I risultati vanno in Download\\Project Viewer: i file del progetto non vengono mai modificati.' }),
        el('div', { class: 'au-griglia' },
          el('div', {}, el('div', { class: 'azioni', style: 'justify-content:flex-start;margin:0 0 8px' },
            el('button', { class: 'b primario', text: '＋ Nuova', onclick: () => modifica(nuova()) }),
            el('button', { class: 'b', text: '⏺ Registra', title: 'Apri i file e premi «Stampa con Windows» come faresti a mano: allo stop diventa un\'automazione', onclick: () => { d.remove(); if (!reg) avviaRegistrazione(); } })),
          lista, el('label', { text: 'Registro delle esecuzioni' }), logBox),
          editor),
        el('div', { class: 'azioni' }, el('button', { class: 'b', text: 'Chiudi', onclick: () => d.remove() }))));
    document.body.append(d); disegnaLista();
    if (daModificare) modifica(daModificare);
  }
  window.finestraAutomazione = finestra;
  window.PV_AUTOMAZIONE = { esegui, fileDi, scaduta, tutte };
  const b = el('button', { class: 'b', id: 'b-auto', title: 'Automazione: lotti di stampa e plottaggio, conversioni in PDF, raccolte con testata, ZIP ed elenchi; a mano, a orario o quando i file cambiano. ⏺ Registra una sequenza fatta a mano.', text: '⚙▶ Automazione', onclick: () => { if (reg) fermaRegistrazione(); else if (STATO?.radice) finestra(); } });
  const bReg = el('button', { class: 'b', id: 'b-registra', text: '⏺ Registra', title: 'Registra: apri i file nell\'ordine voluto (e premi «Stampa con Windows» se vanno stampati), poi ⏹ Ferma', onclick: () => { if (reg) fermaRegistrazione(); else if (STATO?.radice) avviaRegistrazione(); } });
  const rif = $('b-riassunto'); if (rif) { rif.parentNode.insertBefore(b, rif); rif.parentNode.insertBefore(bReg, rif); }
})();

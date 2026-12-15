// Project Viewer – unione di PDF con testata compilata in automatico («stampa unione»)
// unione.js 1.1 – 15/12/2026 (1.1: modelli di copertina da copertine.js: formati, logo, campi automatici)
// Si scelgono i file (PDF, Word, Excel, PowerPoint: questi convertiti in PDF su una copia temporanea),
// i campi della testata (codice, titolo, revisione, data, pagine…) si ricavano da soli dal nome e dalla data del file
// e si possono correggere; poi un solo PDF con frontespizio per ogni file e/o intestazione su ogni pagina e indice iniziale.
// Il PDF unito va in Download o in stampa: i file del progetto non vengono toccati. Libreria: pdf-lib (MIT).
'use strict';
(function () {
  const $ = (id) => document.getElementById(id);
  const EST_OK = ['pdf', 'doc', 'docx', 'docm', 'dot', 'dotx', 'rtf', 'odt', 'xls', 'xlsx', 'xlsm', 'ods', 'ppt', 'pptx', 'pptm', 'pps', 'ppsx', 'odp'];
  const CHIAVE = 'pv-testata';
  const dataIt = (ms) => { const d = new Date(ms); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`; };

  // campi dal nome del file: PRJ_A_ZZ_CM_ECO_001_R-CME-01_Titolo_del_documento_rev03.pdf e nomi qualsiasi
  function campiDa(f) {
    const stem = f.nome.replace(/\.[^.]+$/, '');
    let rev = '', base = stem;
    const m = stem.match(/^(.*?)[_\-\s.]*(?:rev|r)\.?\s*([0-9]{1,3}|[A-Z])$/i);
    if (m && /rev/i.test(stem.slice(m[1].length))) { base = m[1]; rev = m[2].toUpperCase(); }
    const tok = base.split('_');
    const iS = tok.findIndex((t, i) => i > 0 && /^[A-Z]{1,5}(-[A-Z0-9]{1,6}){1,3}$/.test(t));
    let codice, sigla = '', titolo;
    if (iS > 0) { codice = tok.slice(0, iS).join('_'); sigla = tok[iS]; titolo = tok.slice(iS + 1).join(' '); }
    else if (tok.length > 3 && tok.slice(0, 4).every((t) => /^[A-Z0-9]{1,6}$/.test(t))) { const k = tok.findIndex((t) => !/^[A-Z0-9]{1,6}$/.test(t)); codice = tok.slice(0, k < 0 ? tok.length : k).join('_'); titolo = k < 0 ? '' : tok.slice(k).join(' '); }
    else { codice = base; titolo = base.replace(/[_]+/g, ' '); }
    return { codice, sigla, titolo: titolo.replace(/\s+/g, ' ').trim() || stem, rev: rev ? (rev.length === 1 && /\d/.test(rev) ? '0' + rev : rev) : '', data: dataIt(f.mtime * (f.mtime < 1e11 ? 1000 : 1)), file: f.nome, cartella: f.dir || '' };
  }

  async function caricaLib() {
    if (window.PDFLib) return window.PDFLib;
    await new Promise((ok, ko) => { const s = document.createElement('script'); s.src = 'lib/pdf-lib.min.js'; s.onload = ok; s.onerror = () => ko(new Error('pdf-lib non trovata')); document.head.append(s); });
    return window.PDFLib;
  }
  async function pdfDi(f) {                             // byte del PDF del file (Office convertito su copia temporanea)
    if (f.est === 'pdf') return (await fetch(urlFile(f.rel))).arrayBuffer();
    const r = await api('converti', { p: f.rel, a: 'pdf' });
    if (!/\.pdf$/i.test(decodeURIComponent(r.url))) throw new Error('conversione in PDF non disponibile su questo computer');
    return (await fetch(r.url)).arrayBuffer();
  }

  // ---------------------------------------------------------------- composizione del PDF
  async function componi(righe, T, avanz) {
    const { PDFDocument, StandardFonts, rgb } = await caricaLib();
    const out = await PDFDocument.create();
    out.setTitle(T.titoloRaccolta || 'Raccolta documenti'); out.setProducer('Project Viewer'); out.setCreator('Project Viewer');
    const F = await out.embedFont(StandardFonts.Helvetica), FB = await out.embedFont(StandardFonts.HelveticaBold);
    const pulisci = (font, t) => { let s = ''; for (const c of String(t ?? '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[≤]/g, '<=').replace(/[≥]/g, '>=')) { try { font.encodeText(c); s += c; } catch (e) { s += '?'; } } return s; };
    const testo = (p, t, x, y, o = {}) => { const f = o.bold ? FB : F; p.drawText(pulisci(f, t), { x, y, size: o.size || 10, font: f, color: o.color || rgb(0, 0, 0) }); };
    const aCapo = (t, font, size, w) => { const out2 = []; for (const par of pulisci(font, t).split('\n')) { let r = ''; for (const p of par.split(' ')) { const prova = r ? r + ' ' + p : p; if (font.widthOfTextAtSize(prova, size) > w && r) { out2.push(r); r = p; } else r = prova; } out2.push(r); } return out2; };
    const verde = rgb(0.12, 0.36, 0.25), grigio = rgb(0.4, 0.4, 0.4), A4 = [595.28, 841.89];
    // 1) leggo i file
    const docs = [];
    for (let i = 0; i < righe.length; i++) {
      const r = righe[i]; avanz(`Lettura ${i + 1}/${righe.length}: ${r.f.nome}`);
      try { const d = await PDFDocument.load(await pdfDi(r.f), { ignoreEncryption: true }); docs.push({ r, d, n: d.getPageCount() }); }
      catch (e) { docs.push({ r, errore: e.message }); }
    }
    const conFronte = T.modo === 'fronte' || T.modo === 'entrambi', conInt = T.modo === 'intest' || T.modo === 'entrambi';
    // 2) indice iniziale (pagine calcolate prima)
    if (T.indice) {
      const perPag = 30, nInd = Math.max(1, Math.ceil(docs.length / perPag));
      let pagCorr = nInd + 1;
      const inizio = docs.map((x) => { const p = pagCorr; pagCorr += (x.n || 0) + (conFronte && x.d ? 1 : 0); return p; });
      for (let k = 0; k < nInd; k++) {
        const p = out.addPage(A4);
        testo(p, T.progetto, 40, 800, { bold: true, size: 12 }); if (T.committente) testo(p, T.committente, 40, 785, { size: 9, color: grigio });
        testo(p, (T.titoloRaccolta || 'ELENCO DEI DOCUMENTI').toUpperCase() + (nInd > 1 ? `  (${k + 1}/${nInd})` : ''), 40, 755, { bold: true, size: 13, color: verde });
        let y = 728;
        for (const [x, t] of [[40, 'N.'], [62, 'Codice'], [250, 'Titolo'], [470, 'Rev.'], [500, 'Data'], [548, 'Pag.']]) testo(p, t, x, y, { bold: true, size: 8 });
        p.drawLine({ start: { x: 40, y: y - 4 }, end: { x: 560, y: y - 4 }, thickness: 0.6 }); y -= 18;
        docs.slice(k * perPag, (k + 1) * perPag).forEach((x, j) => {
          const i = k * perPag + j, c = x.r.c;
          testo(p, String(i + 1), 40, y, { size: 8 });
          testo(p, aCapo(c.codice + (c.sigla ? ' ' + c.sigla : ''), F, 7.5, 185)[0], 62, y, { size: 7.5 });
          testo(p, aCapo(c.titolo, F, 8, 215)[0], 250, y, { size: 8 });
          testo(p, c.rev, 470, y, { size: 8 }); testo(p, c.data, 500, y, { size: 8 });
          testo(p, x.d ? String(inizio[i]) : 'n.d.', 548, y, { size: 8, color: x.d ? rgb(0, 0, 0) : rgb(0.7, 0, 0) });
          y -= 22;
        });
        testo(p, `Raccolta creata il ${dataIt(Date.now())} · ${docs.filter((x) => x.d).length} documenti · ${docs.reduce((a, x) => a + (x.n || 0), 0)} pagine`, 40, 30, { size: 7, color: grigio });
      }
    }
    // 3) frontespizio + pagine con intestazione
    for (let i = 0; i < docs.length; i++) {
      const x = docs[i], c = x.r.c; avanz(`Composizione ${i + 1}/${docs.length}: ${x.r.f.nome}`);
      if (!x.d) continue;
      const modCop = conFronte && T.copertina && window.PV_COPERTINE?.trova(T.copertina);   // 1.1: modello di copertina scelto
      if (modCop) await window.PV_COPERTINE.disegna(out, { F, FB }, modCop, c, T, x.n);
      else if (conFronte) {
        const p = out.addPage(A4), W = A4[0];
        p.drawRectangle({ x: 28, y: 28, width: W - 56, height: A4[1] - 56, borderWidth: 1.2, borderColor: rgb(0, 0, 0) });
        testo(p, T.progetto, 50, 780, { bold: true, size: 14 });
        if (T.committente) testo(p, 'Committente: ' + T.committente, 50, 760, { size: 10, color: grigio });
        if (T.intestazione) aCapo(T.intestazione, F, 9, W - 100).slice(0, 3).forEach((l, j) => testo(p, l, 50, 742 - j * 12, { size: 9, color: grigio }));
        p.drawLine({ start: { x: 50, y: 700 }, end: { x: W - 50, y: 700 }, thickness: 0.6, color: verde });
        let y = 560;
        if (c.sigla) { testo(p, c.sigla, 50, y + 40, { bold: true, size: 16, color: verde }); }
        for (const l of aCapo(c.titolo.toUpperCase(), FB, 20, W - 100).slice(0, 6)) { testo(p, l, 50, y, { bold: true, size: 20 }); y -= 26; }
        // cartiglio
        const righeC = [['Codice', c.codice], ['Revisione', c.rev || '-'], ['Data', c.data], ['Pagine', String(x.n)], ['Disciplina / cartella', c.cartella], ['File', c.file], ['Progettista', T.progettista], ['Note', T.note]].filter(([, v]) => v);
        const h = 22, y0 = 60 + righeC.length * h;
        p.drawRectangle({ x: 50, y: 60, width: W - 100, height: righeC.length * h, borderWidth: 0.8, borderColor: rgb(0, 0, 0) });
        righeC.forEach(([k, v], j) => {
          const yy = y0 - (j + 1) * h;
          if (j) p.drawLine({ start: { x: 50, y: yy + h }, end: { x: W - 50, y: yy + h }, thickness: 0.4 });
          testo(p, k, 56, yy + 7, { size: 8, color: grigio });
          testo(p, aCapo(v, k === 'Codice' ? FB : F, 9.5, W - 230)[0], 175, yy + 7, { size: 9.5, bold: k === 'Codice' });
        });
        p.drawLine({ start: { x: 168, y: 60 }, end: { x: 168, y: y0 }, thickness: 0.4 });
      }
      const pagine = await out.copyPages(x.d, x.d.getPageIndices());
      pagine.forEach((pg, j) => {
        out.addPage(pg);
        if (!conInt) return;
        const { width: W, height: H } = pg.getSize(), rot = pg.getRotation().angle % 360;
        if (rot) return;                                         // pagine ruotate: niente intestazione per non coprire il disegno
        const t = `${c.codice}${c.sigla ? '  ' + c.sigla : ''}  ·  rev. ${c.rev || '-'}  ·  ${c.data}  ·  pag. ${j + 1}/${x.n}`;
        pg.drawRectangle({ x: 0, y: H - 16, width: W, height: 16, color: rgb(1, 1, 1), opacity: 0.85 });
        testo(pg, aCapo(T.progetto, F, 7, W * 0.4)[0], 14, H - 11, { size: 7, color: grigio });
        const tt = pulisci(F, t); pg.drawText(tt, { x: W - 14 - F.widthOfTextAtSize(tt, 7), y: H - 11, size: 7, font: F, color: rgb(0, 0, 0) });
      });
    }
    avanz('Salvataggio…');
    return { bytes: await out.save(), errori: docs.filter((x) => x.errore).map((x) => `${x.r.f.nome}: ${x.errore}`), pagine: out.getPageCount() };
  }

  // ---------------------------------------------------------------- finestra
  function finestra() {
    const vecchio = $('dlg-unione'); if (vecchio) vecchio.remove();
    let T = {}; try { T = JSON.parse(localStorage.getItem(CHIAVE) || '{}'); } catch (e) { /* */ }
    T = Object.assign({ progetto: A?.nome || '', committente: '', progettista: '', intestazione: '', note: '', modo: 'fronte', indice: true, titoloRaccolta: 'Elenco dei documenti' }, T);
    const cartelle = [...new Set(FILES.filter((f) => EST_OK.includes(f.est)).map((f) => f.dir))].sort((a, b) => a.localeCompare(b, 'it', { numeric: true }));
    const origine = el('select', { style: 'max-width:100%' },
      el('option', { value: '#schede', text: `File aperti nelle schede (${schede.filter((s) => !s.f.virtuale && EST_OK.includes(s.f.est)).length})` }),
      ...cartelle.map((d) => el('option', { value: d, text: '📁 ' + (d || '(cartella principale)') })));
    origine.value = schede.some((s) => !s.f.virtuale && EST_OK.includes(s.f.est)) ? '#schede' : (capitolo && cartelle.includes(capitolo) ? capitolo : cartelle[0] || '#schede');
    const cSotto = el('input', { type: 'checkbox' }), cUlt = el('input', { type: 'checkbox' }); cUlt.checked = true;
    let righe = [];
    const tab = el('div', { class: 'un-lista' }), info = el('div', { class: 'nota' }), stato = el('div', { class: 'nota' });
    const carica = () => {
      const v = origine.value;
      const l = v === '#schede' ? schede.map((s) => s.f).filter((f) => !f.virtuale && EST_OK.includes(f.est))
        : FILES.filter((f) => EST_OK.includes(f.est) && (f.dir === v || (cSotto.checked && f.dir.startsWith(v ? v + '/' : ''))) && (!cUlt.checked || f.ultima !== false));
      if (v !== '#schede') l.sort((a, b) => a.rel.localeCompare(b.rel, 'it', { numeric: true }));
      righe = l.slice(0, 300).map((f) => ({ f, c: campiDa(f), si: true }));
      disegna();
    };
    const campo = (r, k, w) => { const i = el('input', { value: r.c[k], style: `width:${w}`, title: k, 'data-gramm': 'false' }); i.oninput = () => { r.c[k] = i.value; }; return i; };
    function disegna() {
      tab.innerHTML = '';
      const t = el('table', { class: 'un-t' });
      t.append(el('tr', {}, ...['', '', 'Codice', 'Sigla', 'Titolo', 'Rev.', 'Data', ''].map((x) => el('th', { text: x }))));
      righe.forEach((r, i) => {
        const c = el('input', { type: 'checkbox' }); c.checked = r.si; c.onchange = () => { r.si = c.checked; conta(); };
        const su = el('button', { class: 'b', text: '↑', title: 'Sposta su', onclick: () => { if (i) { [righe[i - 1], righe[i]] = [righe[i], righe[i - 1]]; disegna(); } } });
        const giu = el('button', { class: 'b', text: '↓', title: 'Sposta giù', onclick: () => { if (i < righe.length - 1) { [righe[i + 1], righe[i]] = [righe[i], righe[i + 1]]; disegna(); } } });
        t.append(el('tr', {}, el('td', {}, c), el('td', { class: 'un-nome', title: r.f.rel }, iconaFile(r.f)),
          el('td', {}, campo(r, 'codice', '150px')), el('td', {}, campo(r, 'sigla', '74px')), el('td', {}, campo(r, 'titolo', '170px')), el('td', {}, campo(r, 'rev', '34px')), el('td', {}, campo(r, 'data', '78px')), el('td', { style: 'white-space:nowrap' }, su, giu)));
      });
      if (!righe.length) tab.append(el('div', { class: 'nota', text: 'Nessun PDF o documento Office in questa scelta. Apri i file nelle schede o scegli una cartella.' }));
      else tab.append(t);
      conta();
    }
    const conta = () => { const n = righe.filter((r) => r.si).length; info.textContent = `${n} file scelti su ${righe.length}. I campi sono ricavati dal nome e dalla data del file: correggili qui se serve (il file non cambia).`; };
    origine.onchange = cSotto.onchange = cUlt.onchange = carica;
    // testata
    const campiT = {};
    const inp = (k, ph) => { const i = el('input', { value: T[k] || '', placeholder: ph, style: 'width:100%', 'data-gramm': 'false' }); i.oninput = () => { T[k] = i.value; salva(); }; campiT[k] = i; return i; };
    const salva = () => { try { localStorage.setItem(CHIAVE, JSON.stringify(T)); } catch (e) { /* */ } };
    const modo = el('select', {}, el('option', { value: 'fronte', text: 'Frontespizio prima di ogni documento' }), el('option', { value: 'intest', text: 'Intestazione in cima a ogni pagina' }), el('option', { value: 'entrambi', text: 'Frontespizio + intestazione su ogni pagina' }), el('option', { value: 'nessuna', text: 'Nessuna testata (solo unione)' }));
    modo.value = T.modo; modo.onchange = () => { T.modo = modo.value; salva(); };
    const cInd = el('input', { type: 'checkbox' }); cInd.checked = T.indice; cInd.onchange = () => { T.indice = cInd.checked; salva(); };
    // 1.1: modello di copertina (copertine.js)
    const selCop = el('select', { style: 'flex:1;min-width:0' });
    const riempiCop = () => { selCop.innerHTML = ''; selCop.append(el('option', { value: '', text: 'Frontespizio standard' })); for (const m of window.PV_COPERTINE?.leggi() || []) selCop.append(el('option', { value: m.id, text: m.nome })); selCop.value = T.copertina || ''; if (selCop.value !== (T.copertina || '')) selCop.value = ''; };
    selCop.onchange = () => { T.copertina = selCop.value; if (T.copertina && T.modo === 'intest') { T.modo = 'entrambi'; modo.value = 'entrambi'; } if (T.copertina && T.modo === 'nessuna') { T.modo = 'fronte'; modo.value = 'fronte'; } salva(); };
    const apriModelli = () => {
      if (!window.PV_COPERTINE) return;
      const r = righe.find((x) => x.si);
      window.PV_COPERTINE.editor(r ? { c: r.c, T, n: null } : null, (id, T2) => { Object.assign(T, T2, { copertina: id }); if (T.modo === 'intest' || T.modo === 'nessuna') { T.modo = T.modo === 'intest' ? 'entrambi' : 'fronte'; modo.value = T.modo; } salva(); riempiCop(); for (const [k, i] of Object.entries(campiT)) i.value = T[k] || ''; });
    };
    riempiCop();
    const barra = el('div', { class: 'ar-prog' }, el('div'));
    let ultimo = null;
    const vai = async (azione) => {
      const scelte = righe.filter((r) => r.si); if (!scelte.length) { stato.textContent = 'Scegli almeno un file.'; return; }
      bPdf.disabled = bStampa.disabled = true; stato.textContent = 'Preparazione…';
      let k = 0; const tot = scelte.length * 2 + 1;
      try {
        const r = await componi(scelte, T, (t) => { stato.textContent = t; barra.firstChild.style.width = Math.min(100, Math.round(100 * ++k / tot)) + '%'; });
        barra.firstChild.style.width = '100%';
        if (ultimo) URL.revokeObjectURL(ultimo);
        ultimo = URL.createObjectURL(new Blob([r.bytes], { type: 'application/pdf' }));
        const nomeOut = `${(T.titoloRaccolta || 'Raccolta').replace(/[\\/:*?"<>|]+/g, '_')}_${new Date().toISOString().slice(0, 10)}.pdf`;
        if (azione === 'pdf') { const a = el('a', { href: ultimo, download: nomeOut }); document.body.append(a); a.click(); a.remove(); }
        else if (azione === 'stampa') { const fr = el('iframe', { src: ultimo, style: 'position:fixed;right:0;bottom:0;width:1px;height:1px;border:0' }); document.body.append(fr); fr.onload = () => setTimeout(() => { try { fr.contentWindow.focus(); fr.contentWindow.print(); } catch (e) { window.open(ultimo); } }, 400); }
        else window.open(ultimo, '_blank');
        stato.innerHTML = `Fatto: <b>${r.pagine}</b> pagine${azione === 'pdf' ? ` · salvato in Download come <b>${esc(nomeOut)}</b>` : ''}.` + (r.errori.length ? `<br><span style="color:#b3261e">Non inclusi: ${esc(r.errori.join(' · '))}</span>` : '');
        bApri.style.display = '';
      } catch (e) { stato.textContent = 'Errore: ' + e.message; }
      finally { bPdf.disabled = bStampa.disabled = false; }
    };
    const bPdf = el('button', { class: 'b primario', text: '⇩ Crea il PDF unito', onclick: () => vai('pdf') });
    const bStampa = el('button', { class: 'b', text: '🖨 Stampa', onclick: () => vai('stampa') });
    const bApri = el('button', { class: 'b', text: 'Anteprima', style: 'display:none', onclick: () => ultimo && window.open(ultimo, '_blank') });
    const bAnt = el('button', { class: 'b', text: '👁 Anteprima', onclick: () => vai('vedi') });
    const d = el('div', { id: 'dlg-unione', class: 'dlg-sfondo', onclick: (e) => { if (e.target === d) d.remove(); } },
      el('div', { class: 'carta dlg', style: 'max-width:1100px' },
        el('h3', { text: '📑 Unione PDF con testata' }),
        el('div', { class: 'nota', text: 'Unisce PDF e documenti Office (convertiti in PDF su una copia temporanea) in un unico PDF, con frontespizio o intestazione compilati per ogni documento. I file del progetto non vengono modificati.' }),
        el('div', { class: 'un-griglia' },
          el('div', {},
            el('label', { text: 'File da unire' }), origine,
            el('label', { style: 'font-weight:400' }, cSotto, ' comprese le sottocartelle'), el('label', { style: 'font-weight:400' }, cUlt, ' solo le ultime versioni'),
            info, tab),
          el('div', {},
            el('label', { text: 'Testata' }), modo,
            el('label', { text: 'Copertina' }), el('div', { style: 'display:flex;gap:6px' }, selCop, el('button', { class: 'b', text: '🖼 Modelli…', title: 'Crea o modifica i modelli di copertina: formato A4/A3, impaginazione, logo, campi automatici', onclick: apriModelli })),
            el('label', { style: 'font-weight:400' }, cInd, ' Indice iniziale con l\'elenco dei documenti e le pagine'),
            el('label', { text: 'Titolo della raccolta' }), inp('titoloRaccolta', 'es. Elenco elaborati PFTE'),
            el('label', { text: 'Progetto' }), inp('progetto', 'nome del progetto'),
            el('label', { text: 'Committente' }), inp('committente', ''),
            el('label', { text: 'Progettista' }), inp('progettista', ''),
            el('label', { text: 'Righe sotto il titolo (facoltative)' }), inp('intestazione', 'es. Progetto di fattibilità tecnica ed economica'),
            el('label', { text: 'Note sul frontespizio' }), inp('note', ''),
            el('div', { class: 'nota', text: 'Codice, sigla, titolo, revisione, data, pagine, cartella e nome del file si compilano da soli per ogni documento. Questi dati della testata restano memorizzati.' }))),
        barra, stato,
        el('div', { class: 'azioni' }, bPdf, bStampa, bAnt, bApri, el('button', { class: 'b', text: 'Chiudi', onclick: () => d.remove() }))));
    document.body.append(d); carica();
  }
  window.finestraUnione = finestra;
  window.PV_UNIONE = { campiDa, componi };
  const b = el('button', { class: 'b', id: 'b-unione', title: 'Unisce PDF e documenti in un unico PDF con frontespizio o intestazione compilati in automatico (codice, titolo, revisione, data, pagine), indice e stampa', text: '📑 Unione PDF', onclick: () => { if (STATO?.radice) finestra(); } });
  const rif = $('b-riassunto'); if (rif) rif.parentNode.insertBefore(b, rif);
})();

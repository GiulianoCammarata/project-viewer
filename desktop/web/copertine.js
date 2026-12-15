// Project Viewer & Organizer – modelli di copertina per «📑 Unione PDF» e per l'automazione
// copertine.js 1.0 – 15/12/2026
// Un modello = formato (A4/A3, verticale/orizzontale) + impaginazione (relazione, tavola con cartiglio, semplice)
// + logo facoltativo + colore + campi scelti e ordinati, che si compilano da soli per ogni documento
// (codice, sigla, titolo, disciplina, revisione, data, pagine, cartella, file) e dalla testata (progetto, committente, progettista, fase…).
// I modelli restano su questo computer (localStorage pv-copertine). Libreria: pdf-lib (MIT).
'use strict';
(function () {
  const $ = (id) => document.getElementById(id);
  const CHIAVE = 'pv-copertine';
  const FORMATI = { A4v: 'A4 verticale', A4o: 'A4 orizzontale', A3v: 'A3 verticale', A3o: 'A3 orizzontale' };
  const DIM = { A4: [595.28, 841.89], A3: [841.89, 1190.55] };
  const LAYOUT = { relazione: 'Copertina di relazione (testata con logo, titolo grande, cartiglio in basso)', tavola: 'Tavola (cornice e cartiglio in basso a destra)', semplice: 'Semplice (titolo al centro e campi sotto)' };
  const CAMPI = { progetto: 'Progetto', committente: 'Committente', progettista: 'Progettista', fase: 'Fase di progetto', titolo: 'Titolo', sigla: 'Sigla', codice: 'Codice', disciplina: 'Disciplina',
    rev: 'Revisione', data: 'Data', pagine: 'Pagine', scala: 'Scala', cartella: 'Cartella', file: 'Nome del file', note: 'Note', stampa: 'Data di stampa' };
  const DISC = { ARC: 'Architettonico', STR: 'Strutture', ELE: 'Impianti elettrici', HVAC: 'Impianti meccanici HVAC', MEC: 'Impianti meccanici', IDR: 'Impianti idrici', ANT: 'Antincendio', GAS: 'Gas tecnici',
    SPC: 'Sicurezza di processo', GEN: 'Generale', ECO: 'Economico', GEO: 'Geologia', AMB: 'Ambiente', SIC: 'Sicurezza', PRO: 'Processo', CIV: 'Opere civili', IMP: 'Impianti', TOP: 'Topografia', BIM: 'BIM' };
  const BASE = [
    { id: 'c-rel', nome: 'Relazione A4 (predefinito)', formato: 'A4v', layout: 'relazione', colore: '#1f5c40', logo: '', campi: ['progetto', 'committente', 'fase', 'titolo', 'sigla', 'codice', 'disciplina', 'rev', 'data', 'pagine', 'progettista', 'note'] },
    { id: 'c-tav', nome: 'Tavola A3 con cartiglio', formato: 'A3o', layout: 'tavola', colore: '#1f3c88', logo: '', campi: ['progetto', 'committente', 'fase', 'titolo', 'sigla', 'codice', 'disciplina', 'scala', 'rev', 'data', 'progettista'] },
    { id: 'c-sem', nome: 'Semplice A4', formato: 'A4v', layout: 'semplice', colore: '#333333', logo: '', campi: ['titolo', 'codice', 'rev', 'data', 'pagine'] },
  ];
  const leggi = () => { try { const l = JSON.parse(localStorage.getItem(CHIAVE) || 'null'); return Array.isArray(l) && l.length ? l : BASE.map((m) => ({ ...m, campi: [...m.campi] })); } catch (e) { return BASE.map((m) => ({ ...m })); } };
  const scrivi = (l) => { try { localStorage.setItem(CHIAVE, JSON.stringify(l)); } catch (e) { alert('Spazio esaurito: usa un logo più piccolo.'); } };
  const trova = (id) => leggi().find((m) => m.id === id);
  const rgbDa = (h, rgb) => { const n = parseInt((h || '#1f5c40').slice(1), 16); return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255); };

  // valori dei campi per un documento: c = campi del file (unione.campiDa), T = testata, n = pagine
  function valori(c, T, n) {
    const tok = (c.codice || '').split('_');
    const sig = (c.sigla || '').split('-')[1] || '';
    const d = tok.find((t) => DISC[t]) || (DISC[sig] ? sig : '') || '';
    return { progetto: T.progetto, committente: T.committente, progettista: T.progettista, fase: T.fase, titolo: c.titolo, sigla: c.sigla, codice: c.codice,
      disciplina: d ? `${DISC[d]} (${d})` : '', rev: c.rev || '-', data: c.data, pagine: n ? String(n) : '', scala: T.scala || '', cartella: c.cartella, file: c.file, note: T.note,
      stampa: new Date().toLocaleDateString('it-IT') };
  }

  // disegna la copertina come nuova pagina di «out» (PDFDocument). fonti = {F, FB}; ritorna la pagina
  async function disegna(out, fonti, m, c, T, n) {
    const { rgb } = window.PDFLib; const { F, FB } = fonti;
    const [a, b] = DIM[m.formato.slice(0, 2)] || DIM.A4, oriz = m.formato.endsWith('o');
    const W = oriz ? b : a, H = oriz ? a : b, p = out.addPage([W, H]);
    const col = rgbDa(m.colore, rgb), nero = rgb(0, 0, 0), grigio = rgb(0.4, 0.4, 0.4);
    const v = valori(c, T, n), usa = (k) => m.campi.includes(k) && v[k];
    const pulisci = (font, t) => { let s = ''; for (const ch of String(t ?? '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"')) { try { font.encodeText(ch); s += ch; } catch (e) { s += '?'; } } return s; };
    const T_ = (t, x, y, o = {}) => { const f = o.bold ? FB : F; p.drawText(pulisci(f, t), { x, y, size: o.size || 10, font: f, color: o.color || nero }); };
    const aCapo = (t, font, size, w) => { const r = []; for (const par of pulisci(font, t).split('\n')) { let l = ''; for (const w2 of par.split(' ')) { const pr = l ? l + ' ' + w2 : w2; if (font.widthOfTextAtSize(pr, size) > w && l) { r.push(l); l = w2; } else l = pr; } r.push(l); } return r; };
    let logo = null;
    if (m.logo) { try { const bytes = Uint8Array.from(atob(m.logo.split(',')[1]), (x) => x.charCodeAt(0)); logo = m.logo.includes('image/png') ? await out.embedPng(bytes) : await out.embedJpg(bytes); } catch (e) { logo = null; } }
    const disegnaLogo = (x, y, wMax, hMax) => { if (!logo) return 0; const k = Math.min(wMax / logo.width, hMax / logo.height); p.drawImage(logo, { x, y: y - logo.height * k, width: logo.width * k, height: logo.height * k }); return logo.width * k; };
    // tabella dei campi (cartiglio): righe [etichetta, valore]
    const cartiglio = (x, y0, w, righe, h = 20, wEt = 105) => {
      const y = y0 - righe.length * h;
      p.drawRectangle({ x, y, width: w, height: righe.length * h, borderWidth: 0.9, borderColor: nero });
      righe.forEach(([k, val], j) => {
        const yy = y0 - (j + 1) * h;
        if (j) p.drawLine({ start: { x, y: yy + h }, end: { x: x + w, y: yy + h }, thickness: 0.4 });
        T_(k, x + 5, yy + h / 2 - 3, { size: 7.5, color: grigio });
        const grassetto = k === CAMPI.codice || k === CAMPI.sigla;
        T_(aCapo(val, grassetto ? FB : F, 9, w - wEt - 10)[0], x + wEt + 5, yy + h / 2 - 3.5, { size: 9, bold: grassetto });
      });
      p.drawLine({ start: { x: x + wEt, y }, end: { x: x + wEt, y: y0 }, thickness: 0.4 });
      return y;
    };
    const nelCartiglio = (escludi) => m.campi.filter((k) => !escludi.includes(k) && usa(k)).map((k) => [CAMPI[k], v[k]]);

    if (m.layout === 'tavola') {
      const mg = 20;
      p.drawRectangle({ x: mg, y: mg, width: W - 2 * mg, height: H - 2 * mg, borderWidth: 1.4, borderColor: nero });
      const wc = Math.min(330, W * 0.42), righe = nelCartiglio(['titolo']);
      const hTit = usa('titolo') ? 46 : 0, hLogo = logo ? 50 : 0, h = 19;
      const y0 = mg + righe.length * h + hTit + hLogo, x = W - mg - wc;
      p.drawRectangle({ x, y: mg, width: wc, height: y0 - mg, borderWidth: 1, borderColor: nero });
      let y = y0;
      if (logo) { disegnaLogo(x + 6, y - 5, wc - 12, 40); y -= hLogo; p.drawLine({ start: { x, y }, end: { x: x + wc, y }, thickness: 0.6 }); }
      if (hTit) { p.drawRectangle({ x, y: y - hTit, width: wc, height: hTit, color: col }); aCapo(v.titolo.toUpperCase(), FB, 11, wc - 12).slice(0, 3).forEach((l, i) => T_(l, x + 6, y - 15 - i * 13, { bold: true, size: 11, color: rgb(1, 1, 1) })); y -= hTit; }
      cartiglio(x, y, wc, righe, h, 92);
      // titolo grande nel campo del disegno
      if (usa('titolo')) aCapo(v.titolo.toUpperCase(), FB, 26, W - wc - 120).slice(0, 4).forEach((l, i) => T_(l, 60, H / 2 + 40 - i * 32, { bold: true, size: 26, color: col }));
      if (usa('sigla')) T_(v.sigla, 60, H / 2 + 80, { bold: true, size: 18 });
    } else if (m.layout === 'semplice') {
      let y = H * 0.62;
      if (logo) { const k = Math.min(120 / logo.width, 60 / logo.height); disegnaLogo(W / 2 - logo.width * k / 2, H - 50, 120, 60); }
      if (usa('sigla')) { const t = pulisci(FB, v.sigla); T_(t, (W - FB.widthOfTextAtSize(t, 16)) / 2, y + 50, { bold: true, size: 16, color: col }); }
      if (usa('titolo')) for (const l of aCapo(v.titolo.toUpperCase(), FB, 22, W - 120).slice(0, 5)) { T_(l, (W - FB.widthOfTextAtSize(l, 22)) / 2, y, { bold: true, size: 22 }); y -= 28; }
      p.drawLine({ start: { x: W * 0.3, y: y - 4 }, end: { x: W * 0.7, y: y - 4 }, thickness: 1, color: col }); y -= 34;
      for (const [k, val] of nelCartiglio(['titolo', 'sigla'])) { const t = pulisci(F, `${k}: ${val}`); T_(t, (W - F.widthOfTextAtSize(t, 10.5)) / 2, y, { size: 10.5 }); y -= 17; }
    } else {                                            // relazione
      const mg = 28;
      p.drawRectangle({ x: mg, y: mg, width: W - 2 * mg, height: H - 2 * mg, borderWidth: 1.2, borderColor: nero });
      p.drawRectangle({ x: mg, y: H - mg - 8, width: W - 2 * mg, height: 8, color: col });
      let xt = 50; const lw = disegnaLogo(50, H - 52, 150, 55); if (lw) xt = 50 + lw + 16;
      let y = H - 66;
      if (usa('progetto')) for (const l of aCapo(v.progetto, FB, 13, W - xt - 50).slice(0, 2)) { T_(l, xt, y, { bold: true, size: 13 }); y -= 16; }
      if (usa('committente')) { T_('Committente: ' + v.committente, xt, y, { size: 9.5, color: grigio }); y -= 13; }
      if (usa('fase')) { T_(v.fase, xt, y, { size: 9.5, color: col, bold: true }); y -= 13; }
      if (T.intestazione) aCapo(T.intestazione, F, 9, W - xt - 50).slice(0, 2).forEach((l) => { T_(l, xt, y, { size: 9, color: grigio }); y -= 12; });
      p.drawLine({ start: { x: 50, y: y - 8 }, end: { x: W - 50, y: y - 8 }, thickness: 0.6, color: col });
      const righe = nelCartiglio(['progetto', 'committente', 'fase', 'titolo', 'sigla']);
      const yCart = 60 + righe.length * 21;
      let yt = Math.min(H * 0.6, y - 80);
      if (usa('sigla')) T_(v.sigla, 50, yt + 36, { bold: true, size: 17, color: col });
      if (usa('titolo')) for (const l of aCapo(v.titolo.toUpperCase(), FB, 22, W - 100).slice(0, Math.max(1, Math.floor((yt - yCart - 20) / 28)))) { T_(l, 50, yt, { bold: true, size: 22 }); yt -= 28; }
      if (righe.length) cartiglio(50, yCart, W - 100, righe, 21, 120);
    }
    return p;
  }

  async function caricaLib() {
    if (window.PDFLib) return window.PDFLib;
    await new Promise((ok, ko) => { const s = document.createElement('script'); s.src = 'lib/pdf-lib.min.js'; s.onload = ok; s.onerror = () => ko(new Error('pdf-lib non trovata')); document.head.append(s); });
    return window.PDFLib;
  }
  async function anteprima(m, c, T, n) {
    const { PDFDocument, StandardFonts } = await caricaLib();
    const out = await PDFDocument.create();
    const fonti = { F: await out.embedFont(StandardFonts.Helvetica), FB: await out.embedFont(StandardFonts.HelveticaBold) };
    await disegna(out, fonti, m, c, T, n);
    return out.save();
  }

  // ---------------------------------------------------------------- editor dei modelli
  // esempio = {c, T, n} del primo file scelto nell'unione; scelto(id) = callback quando si sceglie «Usa questo modello»
  function editor(esempio, scelto) {
    const vecchio = $('dlg-cop'); if (vecchio) vecchio.remove();
    let l = leggi(), m = l.find((x) => x.id === esempio?.T?.copertina) || l[0];
    const ex = esempio || { c: { codice: 'PRG_GEN_001', sigla: 'R-GEN-01', titolo: 'Relazione generale', rev: '02', data: new Date().toLocaleDateString('it-IT'), cartella: 'Relazioni', file: 'R-GEN-01_Relazione_generale_rev02.pdf' }, T: {}, n: 24 };
    let T = { ...(ex.T || {}) };
    const fr = el('iframe', { class: 'cop-ant', title: 'Anteprima copertina' });
    let url = null, timer = 0;
    const aggiornaAnt = () => { clearTimeout(timer); timer = setTimeout(async () => { try { const b = await anteprima(m, ex.c, T, ex.n); if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(new Blob([b], { type: 'application/pdf' })); fr.src = url + '#view=Fit&toolbar=0'; } catch (e) { stato.textContent = 'Anteprima: ' + e.message; } }, 250); };
    const stato = el('div', { class: 'nota' });
    const sx = el('div', { class: 'cop-sx' });
    const salva = () => { const i = l.findIndex((x) => x.id === m.id); if (i >= 0) l[i] = m; else l.push(m); scrivi(l); };
    function disegnaEditor() {
      sx.innerHTML = '';
      const scelta = el('select', {}, ...l.map((x) => el('option', { value: x.id, text: x.nome }))); scelta.value = m.id;
      scelta.onchange = () => { m = l.find((x) => x.id === scelta.value); disegnaEditor(); aggiornaAnt(); };
      const campo = (k, ph, o = {}) => { const i = el('input', { value: m[k] || '', placeholder: ph, 'data-gramm': 'false', style: 'width:100%', ...o }); i.oninput = () => { m[k] = i.value; salva(); aggiornaAnt(); }; return i; };
      const menu = (k, voci) => { const s = el('select', { style: 'width:100%' }, ...Object.entries(voci).map(([v, t]) => el('option', { value: v, text: t }))); s.value = m[k]; s.onchange = () => { m[k] = s.value; salva(); aggiornaAnt(); }; return s; };
      const testata = (k, ph) => { const i = el('input', { value: T[k] || '', placeholder: ph, 'data-gramm': 'false', style: 'width:100%' }); i.oninput = () => { T[k] = i.value; aggiornaAnt(); }; return i; };
      // logo
      const fLogo = el('input', { type: 'file', accept: 'image/png,image/jpeg', style: 'display:none' });
      fLogo.onchange = () => { const f = fLogo.files[0]; if (!f) return; if (f.size > 600e3) { stato.textContent = 'Logo troppo grande (max 600 kB): riducilo.'; return; } const r = new FileReader(); r.onload = () => { m.logo = r.result; salva(); disegnaEditor(); aggiornaAnt(); }; r.readAsDataURL(f); };
      // campi con spunta e ordine
      const ordine = [...m.campi, ...Object.keys(CAMPI).filter((k) => !m.campi.includes(k))];
      const listaCampi = el('div', { class: 'cop-campi' }, ...ordine.map((k) => {
        const c = el('input', { type: 'checkbox' }); c.checked = m.campi.includes(k);
        c.onchange = () => { if (c.checked) m.campi.push(k); else m.campi = m.campi.filter((x) => x !== k); salva(); disegnaEditor(); aggiornaAnt(); };
        const sposta = (d) => { const i = m.campi.indexOf(k), j = i + d; if (i < 0 || j < 0 || j >= m.campi.length) return; [m.campi[i], m.campi[j]] = [m.campi[j], m.campi[i]]; salva(); disegnaEditor(); aggiornaAnt(); };
        const auto = ['titolo', 'sigla', 'codice', 'disciplina', 'rev', 'data', 'pagine', 'cartella', 'file', 'stampa'].includes(k);
        return el('div', { class: 'cop-campo' + (c.checked ? '' : ' spento') }, el('label', {}, c, ' ' + CAMPI[k]), el('small', { text: auto ? 'automatico' : 'testata' }),
          c.checked ? el('button', { class: 'b', text: '↑', title: 'Sposta su', onclick: () => sposta(-1) }) : '', c.checked ? el('button', { class: 'b', text: '↓', title: 'Sposta giù', onclick: () => sposta(1) }) : '');
      }));
      sx.append(
        el('label', { text: 'Modello' }), el('div', { class: 'cop-riga' }, scelta,
          el('button', { class: 'b', text: '＋ Nuovo', title: 'Nuovo modello copiato da questo', onclick: () => { m = { ...JSON.parse(JSON.stringify(m)), id: 'c' + Date.now().toString(36), nome: m.nome + ' (copia)' }; l.push(m); scrivi(l); disegnaEditor(); aggiornaAnt(); } }),
          el('button', { class: 'b', text: '🗑', title: 'Elimina questo modello', onclick: () => { if (l.length < 2 || !confirm(`Eliminare il modello «${m.nome}»?`)) return; l = l.filter((x) => x.id !== m.id); scrivi(l); m = l[0]; disegnaEditor(); aggiornaAnt(); } })),
        el('label', { text: 'Nome del modello' }), campo('nome', 'es. Copertina relazioni del cliente'),
        el('div', { class: 'cop-riga' }, el('div', { style: 'flex:1' }, el('label', { text: 'Formato' }), menu('formato', FORMATI)),
          el('div', { style: 'width:90px' }, el('label', { text: 'Colore' }), campo('colore', '', { type: 'color', style: 'width:100%;height:30px;padding:0' }))),
        el('label', { text: 'Impaginazione' }), menu('layout', LAYOUT),
        el('label', { text: 'Logo (PNG o JPG)' }), el('div', { class: 'cop-riga' }, el('button', { class: 'b', text: m.logo ? 'Cambia logo…' : 'Scegli logo…', onclick: () => fLogo.click() }), m.logo ? el('img', { src: m.logo, style: 'height:28px;max-width:120px;object-fit:contain' }) : '', m.logo ? el('button', { class: 'b', text: 'Togli', onclick: () => { m.logo = ''; salva(); disegnaEditor(); aggiornaAnt(); } }) : '', fLogo),
        el('label', { text: 'Campi da inserire (spunta e ordina)' }), listaCampi,
        el('fieldset', { class: 'cfg-s' }, el('legend', { text: 'Dati della testata (uguali per tutti i documenti)' }),
          el('label', { text: 'Progetto' }), testata('progetto', ''), el('label', { text: 'Committente' }), testata('committente', ''), el('label', { text: 'Progettista' }), testata('progettista', ''),
          el('label', { text: 'Fase di progetto' }), testata('fase', 'es. Progetto di fattibilità tecnica ed economica'), el('label', { text: 'Scala (tavole)' }), testata('scala', 'es. 1:100'), el('label', { text: 'Note' }), testata('note', '')));
    }
    const d = el('div', { id: 'dlg-cop', class: 'dlg-sfondo', onclick: (e) => { if (e.target === d) chiudi(); } },
      el('div', { class: 'carta dlg', style: 'max-width:1150px' },
        el('h3', { text: '🖼 Modelli di copertina' }),
        el('div', { class: 'nota', text: 'Scegli formato, impaginazione, logo e campi: codice, sigla, titolo, disciplina, revisione, data e pagine si compilano da soli per ogni documento; progetto, committente, progettista e fase dalla testata. L\'anteprima usa il primo file scelto.' }),
        el('div', { class: 'cop-griglia' }, sx, fr), stato,
        el('div', { class: 'azioni' },
          el('button', { class: 'b primario', text: '✔ Usa questo modello', onclick: () => { salva(); scelto?.(m.id, T); chiudi(); } }),
          el('button', { class: 'b', text: 'Chiudi', onclick: () => chiudi() }))));
    const chiudi = () => { if (url) URL.revokeObjectURL(url); d.remove(); };
    document.body.append(d); disegnaEditor(); aggiornaAnt();
  }
  window.PV_COPERTINE = { leggi, trova, disegna, anteprima, editor, valori, CAMPI };
})();

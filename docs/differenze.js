/* PROJECT VIEWER - confronto del contenuto di due documenti (2.1, 14/12/2026)
   Copyright (C) 2026 Project Viewer contributors - GPL-3.0-or-later
   PDF, Word (DOCX), PowerPoint (PPTX), testo/CSV: differenze del testo riga per riga e parola per parola (algoritmo di Myers).
   Excel (XLSX, XLS, ODS): celle modificate, aggiunte o tolte (valori e formule), fogli in più o in meno.
   Tutto avviene sul dispositivo; i file non vengono modificati. Usa estraiTesto/byteDi/caricaPdfjs di riassunto.js. */
'use strict';
const famigliaDiff = (f) => (f.est === 'pdf' ? 'testo' : ['docx', 'docm', 'pptx', 'txt', 'md', 'csv', 'tsv', 'log', 'xml', 'json', 'ini'].includes(f.est) ? 'testo'
  : ['xlsx', 'xlsm', 'xls', 'ods', 'xlsb'].includes(f.est) ? 'foglio' : null);

function candidatiDiff(f) {             // altre versioni dello stesso documento + altri file aperti dello stesso tipo
  const fam = famigliaDiff(f), out = [];
  if (f.chiave) for (const g of FILES) if (g !== f && g.chiave === f.chiave) out.push(g);
  for (const s of schede) if (s.f !== f && FILES.includes(s.f) && famigliaDiff(s.f) === fam && !out.includes(s.f)) out.push(s.f);
  return out.sort((a, b) => b.mtime - a.mtime);
}

function sceltaDiff(f) {
  const vecchio = $('dlg-diff'); if (vecchio) vecchio.remove();
  const cand = candidatiDiff(f), fam = famigliaDiff(f);
  const altri = FILES.filter((g) => g !== f && famigliaDiff(g) === fam && !cand.includes(g));
  const sel = el('select', { 'aria-label': 'Altro file', style: 'width:100%' }, el('option', { value: '', text: '— scegli un altro file dello stesso tipo —' }),
    ...altri.slice(0, 3000).map((g) => el('option', { value: g.rel, text: g.rel })));
  const vai = (g) => { d.remove(); apriDiff(g.mtime <= f.mtime ? g : f, g.mtime <= f.mtime ? f : g); };
  const d = el('div', { id: 'dlg-diff', class: 'dlg-sfondo', onclick: (e) => { if (e.target === d) d.remove(); } },
    el('div', { class: 'carta dlg' },
      el('h3', { text: '≠ Confronta il contenuto' }),
      el('div', { class: 'nota', text: `File: ${f.rel}. Il più vecchio va a sinistra (A), il più recente a destra (B).` }),
      cand.length ? el('div', {}, el('b', { text: 'Altre versioni e file aperti' }),
        ...cand.map((g) => el('div', { class: 'diff-cand' }, el('button', { class: 'b', text: 'Confronta', onclick: () => vai(g) }), ' ', el('span', { text: g.rel }), el('small', { text: '  ' + data(g.mtime) })))) : '',
      el('label', { text: 'Oppure un altro file' }), sel,
      el('div', { class: 'azioni' }, el('button', { class: 'b primario', text: 'Confronta', onclick: () => { const g = FILES.find((x) => x.rel === sel.value); if (g) vai(g); } }),
        el('button', { class: 'b', text: 'Chiudi', onclick: () => d.remove() }))));
  document.body.append(d);
}

// ------------------------------------------------------------------ Myers O(ND) con traccia, generico su array di stringhe
function myers(a, b, maxD = 6000) {
  const n = a.length, m = b.length, max = n + m, off = max + 1;
  let v = new Int32Array(2 * max + 3); const tr = [];
  for (let d = 0; d <= Math.min(max, maxD); d++) {
    tr.push(v.slice(off - d - 1, off + d + 2));
    for (let k = -d; k <= d; k += 2) {
      let x = (k === -d || (k !== d && v[off + k - 1] < v[off + k + 1])) ? v[off + k + 1] : v[off + k - 1] + 1, y = x - k;
      while (x < n && y < m && a[x] === b[y]) { x++; y++; }
      v[off + k] = x;
      if (x >= n && y >= m) return indietro(tr, a, b, d);
    }
  }
  return null;                                           // troppo diversi: confronto non significativo
}
function indietro(tr, a, b, D) {
  const ops = []; let x = a.length, y = b.length;
  for (let d = D; d > 0; d--) {
    const v = tr[d], o = d + 1, k = x - y, g = (kk) => v[o + kk];
    const kp = (k === -d || (k !== d && g(k - 1) < g(k + 1))) ? k + 1 : k - 1, xp = g(kp), yp = xp - kp;
    while (x > xp && y > yp) { ops.push(['=', x - 1, y - 1]); x--; y--; }
    if (x === xp) ops.push(['+', -1, y - 1]); else ops.push(['-', x - 1, -1]);
    x = xp; y = yp;
  }
  while (x > 0 && y > 0) { ops.push(['=', x - 1, y - 1]); x--; y--; }
  return ops.reverse();
}

async function testoCompleto(f) {
  if (f.est === 'pdf') {
    const pdfjs = await caricaPdfjs();
    const doc = await pdfjs.getDocument({ data: await byteDi(f, 150e6), isEvalSupported: false }).promise, righe = [];
    for (let p = 1; p <= Math.min(doc.numPages, 400); p++) {
      const c = await (await doc.getPage(p)).getTextContent(); let r = '';
      for (const i of c.items) { r += i.str; if (i.hasEOL) { righe.push(r); r = ''; } else if (i.str && !/\s$/.test(i.str)) r += ' '; }
      if (r) righe.push(r);
      righe.push('⁣pag. ' + (p + 1));                // segnaposto di pagina (non mostrato come differenza)
    }
    righe.pop(); doc.destroy(); return righe;
  }
  return (await estraiTesto(f, 5e6)).split('\n');
}
const norm = (r) => r.replace(/[ \t ]+/g, ' ').trim();

async function apriDiff(fa, fb) {
  const f = { rel: '≠ ' + fa.rel + ' ↔ ' + fb.rel, nome: '≠ ' + fa.nome + ' ↔ ' + fb.nome, dir: '', est: '≠', cat: 'ALTRO', virtuale: true, size: 0, mtime: Date.now() / 1000 };
  const s0 = schede.find((s) => s.f.rel === f.rel); if (s0) chiudi(s0);
  const s = nuovaScheda(f); attiva_(s); attesa(s, 'Lettura e confronto dei due file…');
  try {
    if (famigliaDiff(fa) === 'foglio' && famigliaDiff(fb) === 'foglio') await diffFogli(s, fa, fb);
    else await diffTesti(s, fa, fb);
    s.azioni = s.azioni.filter((x) => !/Spiega/.test(x.textContent));
    s.azioni.push(bottone('🤖 Spiega le differenze', () => spiegaDiff(s, fa, fb), 'Chiede a Claude di spiegare cosa è cambiato fra A e B e se le modifiche sono coerenti'));
    if (attiva === s) attiva_(s);
  } catch (e) { s.vista.innerHTML = ''; s.vista.append(el('div', { class: 'avviso', text: 'Confronto non riuscito: ' + e.message })); }
}

// 1.7.8: testo compatto delle sole differenze, per l'IA
function spiegaDiff(s, fa, fb) {
  const righe = []; let n = 0;
  for (const r of s.vista.querySelectorAll('h3, .diff-riep b, tr.mod, tr.tol, tr.agg')) {
    if (r.tagName === 'H3' || r.tagName === 'B') { righe.push('\n## ' + r.textContent.trim()); continue; }
    const c = [...r.children].map((td) => td.textContent.replace(/\s+/g, ' ').trim());
    const tipo = r.classList.contains('mod') ? 'MODIFICATA' : r.classList.contains('tol') ? 'SOLO IN A (tolta)' : 'SOLO IN B (aggiunta)';
    if (r.closest('.diff-x')) righe.push(`${tipo} cella ${c[0]}: A = ${c[1] || '(vuota)'} | B = ${c[2] || '(vuota)'}`);
    else if (tipo === 'MODIFICATA') righe.push(`${tipo} riga A ${c[0]} / B ${c[2]}:\n  A: ${c[1]}\n  B: ${c[3]}`);
    else righe.push(`${tipo} riga ${c[0] || c[2]}: ${c[1] || c[3]}`);
    n++;
  }
  apriIA({ titolo: 'Spiega le differenze', chiave: fa.rel + '|' + fb.rel, sotto: `A: ${fa.rel} · B: ${fb.rel}`, nomeTxt: 'Differenze_per_Claude', prepara: async () => {
    let d = righe.join('\n'); if (!n) throw new Error('fra i due file non ci sono differenze da spiegare');
    if (d.length > 60000) d = d.slice(0, 60000) + '\n… (elenco interrotto)';
    const en = typeof INGLESE === 'function' && INGLESE();
    return (en ? `You are a technical reviewer. Below are ONLY the differences between version A «${fa.nome}» (${data(fa.mtime)}) and version B «${fb.nome}» (${data(fb.mtime)}) of a project document. Explain in short sections: 1) what changed in substance (values, requirements, quantities, dates), grouped by topic; 2) changes that are only formal (layout, numbering, typos); 3) possible inconsistencies or points to check with other documents. Do not invent data.`
      : `Sei un revisore tecnico. Qui sotto ci sono SOLO le differenze fra la versione A «${fa.nome}» (${data(fa.mtime)}) e la versione B «${fb.nome}» (${data(fb.mtime)}) di un documento di progetto. Spiega in brevi sezioni: 1) cosa è cambiato nella sostanza (valori, prescrizioni, quantità, date), raggruppato per argomento; 2) modifiche solo formali (impaginazione, numerazione, refusi); 3) possibili incongruenze o punti da verificare con gli altri documenti. Non inventare dati.`)
      + `\n\n=== DIFFERENZE (${n}) ===\n` + d;
  } });
}

function testaDiff(fa, fb, riepilogo, extra) {
  return el('div', { class: 'diff-testa' },
    el('div', { class: 'diff-ab' }, el('span', { class: 'diff-a', text: 'A' }), el('a', { href: '#', text: fa.rel, onclick: (e) => { e.preventDefault(); apriFile(fa); } }), el('small', { text: ' ' + data(fa.mtime) })),
    el('div', { class: 'diff-ab' }, el('span', { class: 'diff-b', text: 'B' }), el('a', { href: '#', text: fb.rel, onclick: (e) => { e.preventDefault(); apriFile(fb); } }), el('small', { text: ' ' + data(fb.mtime) })),
    el('div', { class: 'diff-riep' }, riepilogo, ...(extra || [])));
}

async function diffTesti(s, fa, fb) {
  const [ra, rb] = await Promise.all([testoCompleto(fa), testoCompleto(fb)]);
  const A = ra.map(norm), B = rb.map(norm);
  const ops = myers(A, B);
  if (!ops) throw new Error('i due testi sono troppo diversi per un confronto riga per riga');
  // blocchi: uguali, oppure gruppi di righe tolte/aggiunte (abbinate come "modificate" quando si somigliano)
  const blocchi = []; let i = 0;
  while (i < ops.length) {
    if (ops[i][0] === '=') { const g = []; while (i < ops.length && ops[i][0] === '=') g.push(ops[i++]); blocchi.push({ tipo: '=', g }); continue; }
    const del = [], ins = [];
    while (i < ops.length && ops[i][0] !== '=') { (ops[i][0] === '-' ? del : ins).push(ops[i]); i++; }
    blocchi.push({ tipo: 'x', del, ins });
  }
  let nMod = 0, nAgg = 0, nTol = 0;
  const righe = [], ancore = [];
  const cella = (cls, html) => el('td', { class: cls, html });
  const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const parole = (x, y) => {                       // evidenza parola per parola
    const ta = x.split(/(\s+)/), tb = y.split(/(\s+)/), o = myers(ta, tb, 800);
    if (!o) return [esc(x), esc(y)];
    let ha = '', hb = '';
    for (const [t, ia, ib] of o) {
      if (t === '=') { ha += esc(ta[ia]); hb += esc(tb[ib]); } else if (t === '-') ha += '<del>' + esc(ta[ia]) + '</del>'; else hb += '<ins>' + esc(tb[ib]) + '</ins>';
    }
    return [ha, hb];
  };
  const simili = (x, y) => { const sa = new Set(x.toLowerCase().split(/\W+/).filter(Boolean)), sb = y.toLowerCase().split(/\W+/).filter(Boolean); if (!sa.size || !sb.length) return 0; let c = 0; for (const w of sb) if (sa.has(w)) c++; return c / Math.max(sa.size, sb.length); };
  const pag = (t) => t.startsWith('⁣');
  for (const b of blocchi) {
    if (b.tipo === '=') {
      const g = b.g.filter((o) => !pag(A[o[1]]));
      const mostra = (o) => righe.push(el('tr', { class: 'ug' }, el('td', { class: 'n', text: o[1] + 1 }), cella('', esc(ra[o[1]])), el('td', { class: 'n', text: o[2] + 1 }), cella('', esc(rb[o[2]]))));
      if (g.length <= 6) g.forEach(mostra);
      else {
        g.slice(0, 2).forEach(mostra);
        const nasc = g.slice(2, -2), tr = el('tr', { class: 'ug-n' }, el('td', { colspan: 4 }, el('button', { class: 'b mini', text: `… ${nasc.length} righe uguali (mostra)`, onclick: () => { const frag = document.createDocumentFragment(); const prima = righe.length; nasc.forEach((o) => { const r = el('tr', { class: 'ug' }, el('td', { class: 'n', text: o[1] + 1 }), cella('', esc(ra[o[1]])), el('td', { class: 'n', text: o[2] + 1 }), cella('', esc(rb[o[2]]))); frag.append(r); }); tr.replaceWith(frag); } })));
        righe.push(tr); g.slice(-2).forEach(mostra);
      }
      continue;
    }
    const del = b.del.filter((o) => !pag(A[o[1]])), ins = b.ins.filter((o) => !pag(B[o[2]]));
    if (!del.length && !ins.length) continue;
    const primo = righe.length; let k = 0;
    for (; k < Math.max(del.length, ins.length); k++) {
      const od = del[k], oi = ins[k];
      if (od && oi && simili(A[od[1]], B[oi[2]]) >= 0.35) {
        const [ha, hb] = parole(ra[od[1]], rb[oi[2]]); nMod++;
        righe.push(el('tr', { class: 'mod' }, el('td', { class: 'n', text: od[1] + 1 }), cella('ca', ha), el('td', { class: 'n', text: oi[2] + 1 }), cella('cb', hb)));
      } else {
        if (od) { nTol++; righe.push(el('tr', { class: 'tol' }, el('td', { class: 'n', text: od[1] + 1 }), cella('ca', '<del>' + esc(ra[od[1]]) + '</del>'), el('td', { class: 'n' }), el('td'))); }
        if (oi) { nAgg++; righe.push(el('tr', { class: 'agg' }, el('td', { class: 'n' }), el('td'), el('td', { class: 'n', text: oi[2] + 1 }), cella('cb', '<ins>' + esc(rb[oi[2]]) + '</ins>'))); }
      }
    }
    righe[primo].classList.add('ancora'); ancore.push(righe[primo]);
  }
  let cur = -1;
  const pos = el('span', { class: 'nota', text: '' });
  const salta = (dx) => {
    if (!ancore.length) return; cur = (cur + dx + ancore.length) % ancore.length;
    ancore.forEach((r) => r.classList.remove('corrente')); ancore[cur].classList.add('corrente');
    ancore[cur].scrollIntoView({ block: 'center', behavior: 'smooth' }); pos.textContent = `${cur + 1} di ${ancore.length}`;
  };
  const solo = el('input', { type: 'checkbox', id: 'diff-solo' });
  const tab = el('table', { class: 'diff-t' }, el('colgroup', {}, el('col', { style: 'width:46px' }), el('col'), el('col', { style: 'width:46px' }), el('col')), el('tbody', {}, ...righe));
  solo.onchange = () => tab.classList.toggle('solo', solo.checked);
  const totale = nMod + nAgg + nTol;
  s.vista.innerHTML = '';
  s.vista.append(el('div', { class: 'conf-wrap diff' },
    testaDiff(fa, fb, el('b', { text: totale ? `${ancore.length} punti con differenze: ${nMod} righe modificate, ${nAgg} aggiunte, ${nTol} tolte` : 'Nessuna differenza nel testo' }),
      [el('button', { class: 'b', text: '▲ Precedente', onclick: () => salta(-1) }), el('button', { class: 'b', text: '▼ Successiva', onclick: () => salta(1) }), pos,
        el('label', { class: 'cfg-c', style: 'display:inline' }, solo, ' Solo le differenze')]),
    el('div', { class: 'nota', text: 'Confronto del testo (non dell\'impaginazione). Rosso barrato = solo in A, verde = solo in B; nelle righe modificate sono evidenziate le parole cambiate.' }),
    tab));
  if (ancore.length) setTimeout(() => salta(1), 50);
}

async function diffFogli(s, fa, fb) {
  const leggi = async (f) => XLSX.read(await byteDi(f, 60e6), { type: 'array', cellFormula: true, cellDates: false, bookVBA: false });
  const [wa, wb] = await Promise.all([leggi(fa), leggi(fb)]);
  const fogli = [...new Set([...wa.SheetNames, ...wb.SheetNames])];
  const val = (c) => (c ? (c.f ? '=' + c.f : '') + '\u0000' + (c.w ?? (c.v == null ? '' : String(c.v))) : null);
  const mostra = (c) => (c ? (c.w ?? (c.v == null ? '' : String(c.v))) + (c.f ? `  [=${c.f}]` : '') : '');
  const sezioni = [], conta = { mod: 0, agg: 0, tol: 0 }; const fogliRiep = [];
  for (const nm of fogli) {
    const sa = wa.Sheets[nm], sb = wb.Sheets[nm];
    if (!sa || !sb) { fogliRiep.push(`${sa ? 'Foglio solo in A' : 'Foglio solo in B'}: «${nm}»`); continue; }
    const celle = new Set([...Object.keys(sa), ...Object.keys(sb)].filter((k) => k[0] !== '!'));
    const diff = [];
    for (const k of celle) {
      const a = val(sa[k]), b = val(sb[k]);
      if (a === b) continue;
      const vuota = (x) => x == null || x === '\u0000';
      const tipo = vuota(a) ? 'agg' : vuota(b) ? 'tol' : 'mod';
      if (vuota(a) && vuota(b)) continue;
      conta[tipo]++; diff.push({ k, tipo, a: mostra(sa[k]), b: mostra(sb[k]), r: XLSX.utils.decode_cell(k) });
    }
    diff.sort((x, y) => x.r.r - y.r.r || x.r.c - y.r.c);
    fogliRiep.push(`«${nm}»: ${diff.length} celle diverse`);
    if (!diff.length) continue;
    const ETI = { mod: 'modificata', agg: 'solo in B', tol: 'solo in A' };
    sezioni.push(el('section', { class: 'ria-b' }, el('h3', { text: `Foglio «${nm}» · ${diff.length} celle diverse` }),
      el('table', { class: 'conf diff-x' }, el('thead', {}, el('tr', {}, el('th', { text: 'Cella' }), el('th', { text: 'A' }), el('th', { text: 'B' }), el('th', { text: '' }))),
        el('tbody', {}, ...diff.slice(0, 5000).map((d) => el('tr', { class: d.tipo }, el('td', { text: d.k }), el('td', { class: 'ca', text: d.a }), el('td', { class: 'cb', text: d.b }), el('td', { text: ETI[d.tipo] })))))));
  }
  s.vista.innerHTML = '';
  s.vista.append(el('div', { class: 'conf-wrap diff' },
    testaDiff(fa, fb, el('b', { text: conta.mod + conta.agg + conta.tol ? `${conta.mod} celle modificate, ${conta.agg} aggiunte, ${conta.tol} tolte` : 'Nessuna differenza nei valori e nelle formule' })),
    el('div', { class: 'nota', text: fogliRiep.join(' · ') + '. Si confrontano valori mostrati e formule, cella per cella.' }),
    ...sezioni));
}

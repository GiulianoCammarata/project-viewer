/* PROJECT VIEWER - esame degli elaborati (1.0, 14/12/2026)
   Copyright (C) 2026 Project Viewer contributors - GPL-3.0-or-later
   Sei strumenti per controllare gli elaborati di un progetto. Ognuno ha una parte LOCALE e gratuita (calcolata qui,
   nulla esce dal dispositivo) e, a richiesta, un commento con l'IA nella scheda IA (claude.ai gratis, chiave API, Ollama):
   1) congruenza fra elaborati: stesso dato con valori diversi, citazioni di revisioni superate, classi e parametri;
   2) cartigli, registro elaborati e quote: sigla e revisione nel testo = nome del file, registro = cartella, DXF senza quote;
   3) revisore del singolo elaborato (testo con le pagine);
   4) check-list: per ogni voce i punti dei documenti che probabilmente la soddisfano (file e pagina);
   5) quantità del modello IFC confrontate con relazioni e computo (chiamato dal viewer IFC);
   6) «Chiedi» con file e pagina citati.
   Usa app.js (FILES, capitolo, el, $, data, kB, nuovaScheda, attiva_, chiudi, schede, apriFile) e riassunto.js
   (byteDi, testoXml, caricaPdfjs, apriIA, INGLESE, fileAmbito, relAmbito, nomeProgetto). */
'use strict';

// ------------------------------------------------------------------ testo per pagine (con memoria per la sessione)
const ESA_LEGGIBILE = (f) => ['pdf', 'docx', 'docm', 'pptx', 'xlsx', 'xlsm', 'xls', 'ods', 'csv', 'txt', 'md'].includes(f.est);
const _pagine = new Map();
async function pagineDi(f, maxPag = 250) {
  const k = f.rel + '|' + f.mtime + '|' + f.size;
  if (_pagine.has(k)) return _pagine.get(k);
  let pg = [];
  const e = f.est;
  try {
    if (e === 'pdf') {
      const pdfjs = await caricaPdfjs();
      const doc = await pdfjs.getDocument({ data: await byteDi(f, 120e6), isEvalSupported: false }).promise;
      for (let p = 1; p <= Math.min(maxPag, doc.numPages); p++) {
        const c = await (await doc.getPage(p)).getTextContent();
        pg.push({ pag: String(p), t: c.items.map((i) => i.str + (i.hasEOL ? '\n' : ' ')).join('') });
      }
      pg.totale = doc.numPages; doc.destroy();
    } else if (['docx', 'docm'].includes(e)) {
      const z = await JSZip.loadAsync(await byteDi(f, 60e6)); const d = z.file('word/document.xml');
      const xml = d ? await d.async('string') : '';
      // le interruzioni di pagina salvate da Word (lastRenderedPageBreak) danno la pagina approssimata
      xml.split(/<w:lastRenderedPageBreak\/>|<w:br w:type="page"\/>/).forEach((x, i) => { const t = testoXml(x); if (t.trim()) pg.push({ pag: '~' + (i + 1), t }); });
    } else if (e === 'pptx') {
      const z = await JSZip.loadAsync(await byteDi(f, 60e6));
      const sl = Object.keys(z.files).filter((k) => /^ppt\/slides\/slide\d+\.xml$/.test(k)).sort((a, b) => parseInt(a.match(/\d+/)) - parseInt(b.match(/\d+/)));
      for (const k of sl.slice(0, maxPag)) pg.push({ pag: 'diap. ' + k.match(/\d+/)[0], t: testoXml(await z.file(k).async('string')) });
    } else if (['xlsx', 'xlsm', 'xls', 'ods'].includes(e)) {
      const wb = XLSX.read(await byteDi(f, 40e6), { type: 'array', sheetRows: 3000, bookVBA: false });
      for (const nm of wb.SheetNames.slice(0, 30)) pg.push({ pag: 'foglio «' + nm + '»', t: XLSX.utils.sheet_to_csv(wb.Sheets[nm], { FS: ' | ', blankrows: false }), foglio: wb.Sheets[nm] });
    } else if (['csv', 'txt', 'md'].includes(e)) {
      const t = new TextDecoder('utf-8').decode(await byteDi(f, 20e6));
      for (let i = 0; i < t.length && pg.length < maxPag; i += 4000) pg.push({ pag: 'parte ' + (pg.length + 1), t: t.slice(i, i + 4000) });
    }
  } catch (err) { pg = []; pg.errore = err.message; }
  _pagine.set(k, pg);
  return pg;
}
async function leggiTutti(fs, avanz) {
  const out = [];
  for (let i = 0; i < fs.length; i++) {
    avanz(`Lettura ${i + 1}/${fs.length}: ${fs[i].nome}`);
    out.push({ f: fs[i], pg: await pagineDi(fs[i]) });
    if (i % 4 === 3) await new Promise((r) => setTimeout(r, 0));
  }
  return out;
}
// un solo file per documento: revisione più alta (anche se le revisioni stanno in cartelle diverse), poi il PDF (pagine vere) rispetto a Word, poi il più recente
const stemDoc = (f) => f.nome.replace(/\.[^.]+$/, '').replace(/[_\- .]rev[_\-.]?\d{1,3}(?!\d)/i, '').toLowerCase();
function ultimiDocumenti(fs) {
  const m = new Map(), pref = (f) => [revDiNome(f.nome) ?? -1, f.est === 'pdf' ? 1 : 0, f.mtime];
  const meglio = (a, b) => { const x = pref(a), y = pref(b); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
  for (const f of fs) { const k = stemDoc(f); if (!m.has(k) || meglio(f, m.get(k))) m.set(k, f); }
  return [...m.values()];
}
const documentiAmbito = (max = 400) => ultimiDocumenti(fileAmbito().filter((f) => f.ultima && ESA_LEGGIBILE(f))).sort((a, b) => a.rel.localeCompare(b.rel)).slice(0, max);
const esaPulisci = (t) => t.replace(/[ \t ]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
const numIt = (s) => +String(s).replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.');
const fmt = (v) => (Math.round(v * 100) / 100).toLocaleString('it-IT');
const VUOTE = new Set('il lo la i gli le un una uno di del dello della dei degli delle da dal dalla dai dalle in nel nella nei nelle su sul sulla sui con per tra fra a al alla ai alle e ed o od che come è sono pari circa totale totali n nr cad qual quale quali quanto quanta quanti quante dove quando perche perché sono stato stata stati adottato adottata adottati adottate previsto prevista previsti previste viene vengono questo questa quello quella della delle degli progetto the of and to in for with is are on by at from what which where when how'.split(' '));
const sigleDi = (s) => [...String(s).matchAll(/(?<![A-Za-z0-9])([A-Z]{1,5}-[A-Z]{2,6}(?:-[A-Z]{2,6})?-\d{1,3}[A-Z]?)(?![A-Za-z0-9])/g)].map((m) => m[1]);   // il trattino basso separa (PRJ_..._R-GEN-01_...)
const revDiNome = (n) => { const m = /[_\- .]rev[_\-.]?(\d{1,3})(?!\d)/i.exec(n); return m ? +m[1] : null; };
function scarica(blob, nome) { const a = el('a', { href: URL.createObjectURL(blob), download: nome }); document.body.append(a); a.click(); a.remove(); }
function xlsxDa(fogli, nome) {        // fogli: [[titolo, righe-oggetto]]
  const wb = XLSX.utils.book_new();
  for (const [t, r] of fogli) if (r.length) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(r), t.slice(0, 31).replace(/[\\/?*[\]:]/g, ' '));
  if (!wb.SheetNames.length) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet([{ Esito: 'Nessuna segnalazione' }]), 'Esito');
  scarica(new Blob([XLSX.write(wb, { bookType: 'xlsx', type: 'array' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), nome);
}
const nomeAmb = () => (capitolo ? capitolo.slice(capitolo.lastIndexOf('/') + 1) : nomeProgetto()).replace(/[\\/:*?"<>|]+/g, '_').slice(0, 50);

// ------------------------------------------------------------------ 1. congruenza fra elaborati
const UNITA = '€|euro|kWp|kWh|MWh|MVA|kVA|kW|MW|kV|m³/h|m3/h|mc/h|l/s|l/min|Nm³/h|m²|mq|m2|m³|mc|m3|mm|cm|km|m|bar|°C|kg|t|%|dB\\(A\\)|dB|lx|gg|giorni|mesi|anni|Pa|kPa|W/m²K|W/m2K|kN|MPa';
const RX_VAL = new RegExp(`(?:€\\s*(\\d{1,3}(?:\\.\\d{3})+(?:,\\d+)?|\\d+(?:,\\d+)?))|(\\d{1,3}(?:\\.\\d{3})+(?:,\\d+)?|\\d+(?:,\\d+)?)\\s*(${UNITA})(?![A-Za-zÀ-ú0-9²³])`, 'g');
const CLASSI = [
  ['Classe d\'uso', /classe\s+d['’]\s*uso\s*[:=]?\s*(IV|III|II|I)\b/gi],
  ['Zona sismica', /zona\s+sismica\s*[:=]?\s*([1-4][AB]?)\b/gi],
  ['Categoria di sottosuolo', /categoria\s+(?:di\s+)?sottosuolo\s*[:=]?\s*([A-E])\b/gi],
  ['Accelerazione ag', /\ba[_ ]?g\s*[:=]\s*(0[,.]\d+)\s*g\b/gi],
  ['Vita nominale', /vita\s+nominale\s*(?:V[_ ]?N)?\s*[:=]?\s*(\d{2,3})\s*anni/gi],
  ['Classe energetica', /classe\s+energetica\s*[:=]?\s*(A[1-4]\+*|[B-G])\b/gi],
  ['Classe del calcestruzzo', /\b(C\d{2}\/\d{2})\b/g],
  ['Acciaio', /\b(B450[AC]|S\d{3}(?:JR|J0|J2)?)\b/g],
  ['Classe di esposizione', /classe\s+di\s+esposizione\s*[:=]?\s*(X[CDFSA]\d)/gi],
  ['Classe di reazione al fuoco', /classe\s+di\s+reazione\s+al\s+fuoco\s*[:=]?\s*([A-F]\d?(?:-s\d,d\d)?)/gi],
  ['Resistenza al fuoco REI', /\bREI\s*(\d{2,3})\b/g],
  ['Livello SIL', /\bSIL\s*([1-4])\b/g],
  ['Zona ATEX', /\bzona\s+(0|1|2|20|21|22)\b(?=[^.\n]{0,40}(?:ATEX|gas|polver|pericol))/gi]];
function etichetta(riga, idx) {     // fino a 4 parole significative prima del valore, nella stessa riga
  const prima = riga.slice(Math.max(0, idx - 90), idx).split(/[|;]/).pop().toLowerCase().replace(/[^a-zà-ù0-9\s'.]/g, ' ');
  const w = prima.split(/\s+/).map((x) => x.replace(/^'|'$/g, '')).filter((x) => x.length > 1 && !VUOTE.has(x) && !/^\d/.test(x));
  return w.slice(-4).join(' ');
}
function estraiDati(docs) {
  const val = new Map(), cls = new Map(), cit = [];
  for (const { f, pg } of docs) {
    for (const p of pg) {
      const righe = p.t.split('\n');
      for (const r of righe) {
        if (r.length > 600) continue;
        for (const m of r.matchAll(RX_VAL)) {
          const num = m[1] || m[2], un = m[1] ? '€' : m[3].replace(/^euro$/i, '€').replace(/^(m2|mq)$/, 'm²').replace(/^(m3|mc)$/, 'm³').replace(/^(m3\/h|mc\/h)$/, 'm³/h');
          const v = numIt(num); if (!isFinite(v) || v === 0) continue;
          if (un !== '€' && un !== '%' && v < 1 && !/,/.test(num)) continue;
          if (un === '€' && v < 1000) continue;            // solo importi significativi
          const lab = etichetta(r, m.index); if (lab.split(' ').length < 2) continue;
          const k = lab + ' | ' + un;
          if (!val.has(k)) val.set(k, []);
          val.get(k).push({ f, pag: p.pag, v, testo: r.trim().slice(0, 220) });
        }
        for (const [nome, rx] of CLASSI) for (const m of r.matchAll(rx)) {
          if (!cls.has(nome)) cls.set(nome, []);
          const v0 = m[1].toUpperCase().replace('.', ','); cls.get(nome).push({ f, pag: p.pag, v: /^\d+(,\d+)?$/.test(v0) ? String(numIt(v0)).replace('.', ',') : v0, testo: r.trim().slice(0, 220) });
        }
        if (/rev/i.test(r) && !/^\s*\d{1,2}\s+\d{1,2}[/.]\d{1,2}[/.]\d{2,4}\b/.test(r)) for   // le righe dello storico delle revisioni (NN data …) citano giustamente revisioni vecchie
          (const m of r.matchAll(/(?<![A-Za-z0-9])([A-Z]{1,5}-[A-Z]{2,6}(?:-[A-Z]{2,6})?-\d{1,3}[A-Z]?)(?![A-Za-z0-9])[^\n]{0,40}?\brev(?:isione)?\.?\s*[_ ]?(\d{1,2})\b/gi))
          cit.push({ f, pag: p.pag, sigla: m[1].toUpperCase(), rev: +m[2], testo: r.trim().slice(0, 220) });
      }
    }
  }
  return { val, cls, cit };
}
function congruenza(docs) {
  const { val, cls, cit } = estraiDati(docs);
  // a) stesso dato (stessa etichetta e unità) con valori diversi in documenti diversi
  const diversi = [];
  for (const [k, l] of val) {
    const perDoc = new Map(); for (const x of l) if (!perDoc.has(x.f.rel)) perDoc.set(x.f.rel, x);
    if (perDoc.size < 2) continue;
    const valori = new Set([...perDoc.values()].map((x) => x.v));
    if (valori.size < 2 || valori.size > Math.max(3, perDoc.size * 0.6)) continue;   // troppi valori diversi: dato generico, non confrontabile
    const imp = /totale|import|lavori|quadro|economic|qe\b|sicurezza|potenza|portata|superfic|volume|lunghezz|capacit|pressione|temperatur|numero/.test(k) ? 2 : 1;
    diversi.push({ chiave: k, voci: [...perDoc.values()], valori: valori.size, peso: imp * perDoc.size });
  }
  diversi.sort((a, b) => b.peso - a.peso || a.chiave.localeCompare(b.chiave));
  // b) classi e parametri con valori diversi
  const classi = [];
  for (const [nome, l] of cls) {
    const perVal = new Map(); for (const x of l) { if (!perVal.has(x.v)) perVal.set(x.v, []); perVal.get(x.v).push(x); }
    if (perVal.size < 2 || /calcestruzzo|Acciaio|REI|SIL|ATEX/.test(nome)) { if (perVal.size >= 2) classi.push({ nome, perVal, info: true }); continue; }
    classi.push({ nome, perVal });
  }
  // c) citazioni di revisioni superate: la sigla esiste nella cartella con una revisione più alta
  const ultimaRev = new Map();
  for (const f of FILES) { const r = revDiNome(f.nome); if (r == null) continue; for (const s of sigleDi(f.nome)) if ((ultimaRev.get(s)?.rev ?? -1) < r) ultimaRev.set(s, { rev: r, f }); }
  const superate = cit.filter((c) => ultimaRev.has(c.sigla) && c.rev < ultimaRev.get(c.sigla).rev && !sigleDi(c.f.nome).includes(c.sigla))
    .map((c) => ({ ...c, ultima: ultimaRev.get(c.sigla) }));
  const vistiS = new Set(); const sup = superate.filter((c) => { const k = c.f.rel + c.sigla + c.rev; if (vistiS.has(k)) return false; vistiS.add(k); return true; });
  return { diversi: diversi.slice(0, 300), classi, superate: sup, nDati: val.size };
}

// ------------------------------------------------------------------ 2. cartigli, registro, quote DXF
async function cartigli(fs, avanz) {
  const out = [];
  const cand = fs.filter((f) => f.ultima && (f.est === 'pdf' || f.est === 'dxf') && (revDiNome(f.nome) != null || sigleDi(f.nome).length));
  const tav = [...['pdf', 'dxf']].flatMap((e) => ultimiDocumenti(cand.filter((f) => f.est === e))).sort((a, b) => a.rel.localeCompare(b.rel));
  for (let i = 0; i < tav.length; i++) {
    const f = tav[i]; avanz(`Cartigli ${i + 1}/${tav.length}: ${f.nome}`);
    const rn = revDiNome(f.nome), sn = sigleDi(f.nome);
    let testo = '', dim = null;
    if (f.est === 'pdf') { const pg = await pagineDi(f); testo = pg.length ? pg[0].t + '\n' + (pg.length > 1 ? pg[pg.length - 1].t : '') : ''; if (pg.errore) { out.push({ f, esito: 'non leggibile: ' + pg.errore }); continue; } }
    else {
      if (f.size > 60e6) { out.push({ f, esito: 'DXF troppo grande per il controllo (oltre 60 MB)' }); continue; }
      const t = new TextDecoder('latin1').decode(await byteDi(f, 60e6));
      dim = (t.match(/\n\s*DIMENSION\s*\r?\n/g) || []).length + (t.match(/\n\s*8\s*\r?\n[^\r\n]*(?:QUOT|DIM)[^\r\n]*\r?\n/gi) || []).length;   // quote vere o disegnate su un layer «quote»
      testo = [...t.matchAll(/\n\s*(?:1|3)\s*\r?\n([^\r\n]{2,300})/g)].map((m) => m[1]).join('\n').replace(/\\P/g, '\n').replace(/\{\\[^;]*;|[{}]/g, '');
    }
    const revT = [...testo.matchAll(/\brev(?:isione)?\.?\s*[:_ ]?\s*(\d{1,2})\b/gi)].map((m) => +m[1]);
    const problemi = [];
    if (!testo.trim()) problemi.push('nessun testo leggibile (forse un\'immagine scansionata)');
    else {
      if (rn != null && revT.length && !revT.includes(rn)) problemi.push(`revisione nel nome rev${String(rn).padStart(2, '0')}, nel cartiglio/testo ${[...new Set(revT)].sort((a, b) => a - b).map((r) => 'rev' + String(r).padStart(2, '0')).join(', ')}`);
      if (rn != null && !revT.length) problemi.push('revisione non trovata nel testo');
      const piatto = testo.toUpperCase().replace(/[\s_]+/g, '');
      for (const s of sn) {     // basta la sigla o il codice del documento che la precede nel nome (es. PRJ_A_ZZ_EG_ARC_005)
        const cod = f.nome.split(s)[0].replace(/[_\- ]+$/, '').toUpperCase().replace(/[\s_]+/g, '');
        if (!piatto.includes(s) && !(cod.length >= 8 && piatto.includes(cod))) problemi.push(`né la sigla ${s} né il codice del documento trovati nel testo`);
      }
      if (/\bTAV\b|TAV-|tavol/i.test(f.nome) && !/\b1\s*:\s*\d{1,5}\b/.test(testo)) problemi.push('scala non trovata');
    }
    if (dim === 0 && /TAV|tavol|pianta|sezion|prospett|plan/i.test(f.nome)) problemi.push('nessuna quota nel DXF (né entità DIMENSION né elementi su layer «quote»/«dim»)');
    out.push({ f, esito: problemi.join('; '), dim, ok: !problemi.length });
  }
  return out;
}
async function registro(fs, avanz) {
  const cand = FILES.filter((f) => f.ultima && /registro|mdr|elenco[_ ]elaborati|master[_ ]deliverable|document[_ ]register/i.test(f.nome) && ['xlsx', 'xlsm', 'xls', 'ods'].includes(f.est))
    .sort((a, b) => b.mtime - a.mtime);
  if (!cand.length) return { reg: null };
  const reg = cand[0]; avanz('Lettura del registro ' + reg.nome);
  const pg = await pagineDi(reg); const voci = new Map();
  for (const p of pg) {
    if (!p.foglio) continue;
    const righe = XLSX.utils.sheet_to_json(p.foglio, { header: 1, blankrows: false, defval: '' });
    let cRev = -1;
    for (const r of righe.slice(0, 15)) { const i = r.findIndex((c) => /^\s*rev(\.|isione)?\s*$/i.test(String(c))); if (i >= 0) { cRev = i; break; } }
    for (const r of righe) {
      const testo = r.join(' '); const ss = sigleDi(testo); if (!ss.length) continue;
      let rev = cRev >= 0 ? String(r[cRev]).trim() : ''; const rr = revDiNome(testo); if (rr != null) rev = String(rr);
      const s = ss[0]; if (!voci.has(s)) voci.set(s, { sigla: s, rev: rev.replace(/^0+(?=\d)/, ''), riga: testo.slice(0, 200), foglio: p.pag });
    }
  }
  const inCartella = new Map();
  for (const f of fs) if (f.ultima) for (const s of sigleDi(f.nome)) { const r = revDiNome(f.nome); const v = inCartella.get(s); if (!v || (r ?? -1) > (v.rev ?? -1)) inCartella.set(s, { f, rev: r }); }
  const soloReg = [], soloCart = [], revDiv = [];
  for (const [s, v] of voci) {
    const c = inCartella.get(s);
    if (!c) soloReg.push(v);
    else if (v.rev !== '' && /^\d+$/.test(v.rev) && c.rev != null && +v.rev !== c.rev) revDiv.push({ ...v, f: c.f, revFile: c.rev });
  }
  for (const [s, c] of inCartella) if (!voci.has(s) && c.f !== reg) soloCart.push({ sigla: s, f: c.f });
  return { reg, nVoci: voci.size, soloReg, soloCart, revDiv };
}

// ------------------------------------------------------------------ indice delle pagine (check-list, Chiedi, IFC)
const paroleDi = (t) => (t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').match(/[a-z0-9]{4,}/g) || []).filter((w) => !VUOTE.has(w));
function indicePagine(docs) {
  const pagine = [], df = new Map();
  for (const { f, pg } of docs) for (const p of pg) {
    const t = esaPulisci(p.t); if (t.length < 30) continue;
    const ws = new Map(); for (const w of paroleDi(t)) { const r = w.slice(0, 7); ws.set(r, (ws.get(r) || 0) + 1); }       // radice grezza (prime 7 lettere) e frequenza
    pagine.push({ f, pag: p.pag, t, ws }); for (const w of ws.keys()) df.set(w, (df.get(w) || 0) + 1);
  }
  return { pagine, df, N: pagine.length };
}
function cerca(ind, testo, n = 3, escludi = null) {
  const q = [...new Set(paroleDi(testo).map((w) => w.slice(0, 7)))];
  if (!q.length) return [];
  const idf = (w) => Math.log(1 + ind.N / (1 + (ind.df.get(w) || 0)));
  const max = q.reduce((s, w) => s + idf(w), 0);
  const ris = [];
  for (const p of ind.pagine) {
    if (escludi && p.f === escludi) continue;
    let s = 0, k = 0; for (const w of q) { const tf = p.ws.get(w); if (tf) { s += idf(w); k += idf(w) * Math.log(1 + tf); } }
    if (s > 0) ris.push({ p, s: s / max, k: s / max * 10 + k });
  }
  return ris.sort((a, b) => b.k - a.k).slice(0, n);
}
function brano(t, testo, lung = 400) {     // la finestra di frasi consecutive con più parole diverse della ricerca
  const q = new Set(paroleDi(testo).map((w) => w.slice(0, 7)));
  const fr = t.split(/(?<=[.;:\n])\s+/), par = fr.map((x) => new Set(paroleDi(x).map((w) => w.slice(0, 7)).filter((w) => q.has(w))));
  let best = -1, bi = 0, bj = 0;
  for (let i = 0; i < fr.length; i++) {
    const vis = new Set(); let L = 0, j = i;
    while (j < fr.length && (L < lung || j === i)) { L += fr[j].length + 1; par[j].forEach((w) => vis.add(w)); j++; }
    if (vis.size > best) { best = vis.size; bi = i; bj = j; }
  }
  return fr.slice(bi, bj).join(' ').replace(/\s+/g, ' ').slice(0, lung);
}

// ------------------------------------------------------------------ 4. voci di una check-list
async function vociChecklist(f) {
  const pg = await pagineDi(f); const voci = [];
  for (const p of pg) {
    if (p.foglio) {
      for (const r of XLSX.utils.sheet_to_json(p.foglio, { header: 1, blankrows: false, defval: '' }).filter((r) => !r.some((c) => /^\s*(esito|n\.?|voce|requisito|obiettivo|elemento di controllo)\s*$/i.test(String(c))))) {   // senza le righe di intestazione
        const t = r.map((c) => String(c).trim()).filter(Boolean).join(' · ');
        if (t.length >= 15 && /[a-zà-ù]{4}/i.test(t)) voci.push(t.slice(0, 400));
      }
    } else for (const r of p.t.split('\n')) { const t = r.trim(); if (t.length >= 15 && /[a-zà-ù]{4}/i.test(t)) voci.push(t.slice(0, 400)); }
  }
  return [...new Set(voci)].slice(0, 400);
}

// ------------------------------------------------------------------ la scheda «Esame elaborati»
function apriEsame() {
  const f0 = { rel: '🔎 ' + (capitolo || '(progetto)'), nome: '🔎 Esame · ' + (capitolo ? capitolo.slice(capitolo.lastIndexOf('/') + 1) : nomeProgetto()), dir: '', est: '🔎', cat: 'ALTRO', virtuale: true, size: 0, mtime: Date.now() / 1000 };
  const s0 = schede.find((s) => s.f.rel === f0.rel); if (s0) chiudi(s0);
  const s = nuovaScheda(f0); attiva_(s);
  const docs = documentiAmbito();
  const link = (f, testo) => el('a', { href: '#', text: testo || relAmbito(f), title: f.rel, onclick: (e) => { e.preventDefault(); apriFile(f); } });
  const tab = (testa, righe) => el('table', { class: 'conf ria-t esa-t' }, el('thead', {}, el('tr', {}, ...testa.map((t) => el('th', { text: t })))),
    el('tbody', {}, ...righe.map((r) => el('tr', {}, ...r.map((c) => el('td', {}, c))))));
  const stato = (t) => { $('esa-stato').textContent = t; };
  const sezione = (num, titolo, spiega, ctrl) => {
    const ris = el('div', { class: 'esa-ris' });
    return [el('section', { class: 'ria-b esa' }, el('h3', { text: `${num}. ${titolo}` }), el('p', { class: 'nota', text: spiega }), el('div', { class: 'conf-barra' }, ...ctrl(ris)), ris), ris];
  };
  const occupato = async (b, fn) => { const tt = b.textContent; b.disabled = true; try { await fn(); } catch (e) { stato('Errore: ' + e.message); } b.disabled = false; b.textContent = tt; stato(''); };
  let ultimo = {};
  // 1
  const [s1] = sezione(1, 'Congruenza fra elaborati',
    `Legge i ${docs.length} documenti più recenti (PDF, Word, Excel, PowerPoint, testo) e confronta i dati: stesso dato con valori diversi (importi, potenze, portate, superfici…), classi e parametri (classe d'uso, zona sismica, sottosuolo, ag, classe energetica…) e citazioni di revisioni ormai superate. È una ricerca automatica: le segnalazioni vanno verificate.`,
    (ris) => {
      const b = el('button', { class: 'b primario', text: '▶ Controlla congruenza', onclick: () => occupato(b, async () => {
        const d = await leggiTutti(docs, stato); stato('Confronto dei dati…'); const r = congruenza(d); ultimo.cong = r; mostraCong(ris, r);
      }) });
      const bx = el('button', { class: 'b', text: '⇩ Excel', onclick: () => { if (!ultimo.cong) return stato('Prima «Controlla congruenza».'); xlsxDa(righeCong(ultimo.cong), `Congruenza_${nomeAmb()}.xlsx`); } });
      const bi = el('button', { class: 'b', text: '🤖 Commenta con IA', onclick: () => { if (!ultimo.cong) return stato('Prima «Controlla congruenza».'); iaCong(ultimo.cong); } });
      return [b, bx, bi];
    });
  function righeCong(r) {
    const a = r.superate.map((c) => ({ Documento: c.f.rel, Pagina: c.pag, Cita: `${c.sigla} rev${String(c.rev).padStart(2, '0')}`, 'Ultima in cartella': `rev${String(c.ultima.rev).padStart(2, '0')}`, 'File ultimo': c.ultima.f.rel, Testo: c.testo }));
    const b = []; for (const c of r.classi) for (const [v, l] of c.perVal) for (const x of l) b.push({ Parametro: c.nome, Valore: v, Documento: x.f.rel, Pagina: x.pag, Testo: x.testo });
    const c = []; for (const d of r.diversi) for (const x of d.voci) c.push({ Dato: d.chiave, Valore: x.v, Documento: x.f.rel, Pagina: x.pag, Testo: x.testo });
    return [['Revisioni superate citate', a], ['Classi e parametri', b], ['Stesso dato, valori diversi', c]];
  }
  function mostraCong(ris, r) {
    ris.innerHTML = '';
    const classiDiv = r.classi.filter((c) => !c.info);
    ris.append(el('div', { class: 'esa-num' },
      ...[[r.superate.length, 'citazioni di revisioni superate'], [classiDiv.length, 'parametri con valori diversi'], [r.diversi.length, 'dati con valori diversi'], [r.nDati, 'dati letti']].map(([v, t]) => el('div', { class: v && t !== 'dati letti' ? 'att' : '' }, el('b', { text: v.toLocaleString('it-IT') }), el('span', { text: t })))));
    if (r.superate.length) ris.append(el('h4', { text: 'Citazioni di revisioni superate' }), tab(['Documento', 'Pag.', 'Cita', 'In cartella', 'Testo'],
      r.superate.slice(0, 200).map((c) => [link(c.f), c.pag, `${c.sigla} rev${String(c.rev).padStart(2, '0')}`, el('span', {}, `rev${String(c.ultima.rev).padStart(2, '0')} `, link(c.ultima.f, '↗')), el('span', { class: 'esa-tx', text: c.testo })])));
    for (const c of r.classi) {
      ris.append(el('h4', { text: `${c.nome}: ${[...c.perVal.keys()].join(' / ')}` + (c.info ? ' (valori diversi possono essere corretti: elementi diversi)' : '') }),
        tab(['Valore', 'Documenti (pagina)'], [...c.perVal].map(([v, l]) => { const docsV = [...new Map(l.map((x) => [x.f.rel, x])).values()]; return [el('b', { text: v }), el('span', {}, ...docsV.slice(0, 12).flatMap((x, i) => [i ? ' · ' : '', link(x.f, x.f.nome), ` (p. ${x.pag})`]), docsV.length > 12 ? ` … e altri ${docsV.length - 12}` : '')]; })));
    }
    if (r.diversi.length) ris.append(el('h4', { text: 'Stesso dato con valori diversi (da verificare: la stessa etichetta può indicare cose diverse)' }), tab(['Dato', 'Valori nei documenti'],
      r.diversi.slice(0, 120).map((d) => [d.chiave, el('div', {}, ...d.voci.slice(0, 8).map((x) => el('div', {}, el('b', { text: fmt(x.v) + ' ' }), link(x.f, x.f.nome), ` p. ${x.pag}`, el('div', { class: 'esa-tx', text: x.testo }))))])));
    if (!r.superate.length && !classiDiv.length && !r.diversi.length) ris.append(el('p', { text: 'Nessuna incongruenza trovata dalla ricerca automatica.' }));
  }
  function iaCong(r) {
    apriIA({ titolo: 'Congruenza fra elaborati', chiave: capitolo || '', sotto: capitolo || nomeProgetto(), nomeTxt: 'Congruenza_' + nomeAmb() + '_per_Claude', prepara: async () => {
      const en = INGLESE(); let t = en
        ? `You are the design checker of a construction project. An automatic search over the project documents found the possible inconsistencies below (same data with different values, parameters with different values, citations of superseded revisions). For each group: say whether it is a real inconsistency or just different items with the same label; if real, which value is probably correct and why (latest revision, calculation report, cost estimate), and which documents must be corrected. End with a prioritised list of corrections. Quote document and page. Do not invent data.`
        : `Sei il verificatore di un progetto. Una ricerca automatica nei documenti di progetto ha trovato le possibili incongruenze qui sotto (stesso dato con valori diversi, parametri con valori diversi, citazioni di revisioni superate). Per ogni gruppo: di' se è una vera incongruenza o solo voci diverse con la stessa etichetta; se è vera, quale valore è probabilmente corretto e perché (revisione più recente, relazione di calcolo, computo), e quali documenti vanno corretti. Chiudi con un elenco di correzioni in ordine di priorità. Cita documento e pagina. Non inventare dati.`;
      if (r.superate.length) t += '\n\n=== CITAZIONI DI REVISIONI SUPERATE ===\n' + r.superate.slice(0, 150).map((c) => `${c.f.rel} p.${c.pag}: cita ${c.sigla} rev${c.rev}, in cartella rev${c.ultima.rev} | «${c.testo}»`).join('\n');
      for (const c of r.classi) t += `\n\n=== ${c.nome.toUpperCase()} ===\n` + [...c.perVal].map(([v, l]) => `${v}: ` + [...new Map(l.map((x) => [x.f.rel, x])).values()].slice(0, 10).map((x) => `${x.f.rel} p.${x.pag} «${x.testo.slice(0, 140)}»`).join(' ; ')).join('\n');
      if (r.diversi.length) t += '\n\n=== STESSO DATO, VALORI DIVERSI ===\n' + r.diversi.slice(0, 120).map((d) => `[${d.chiave}]\n` + d.voci.slice(0, 6).map((x) => `  ${fmt(x.v)} — ${x.f.rel} p.${x.pag} «${x.testo.slice(0, 160)}»`).join('\n')).join('\n');
      return t.slice(0, 150000);
    } });
  }
  // 2
  const [s2] = sezione(2, 'Cartigli, registro elaborati e quote',
    'Per PDF e DXF con sigla o revisione nel nome controlla che sigla, revisione e scala compaiano nel testo (cartiglio). Confronta il registro elaborati (Excel con «registro», «MDR» o «elenco elaborati» nel nome) con i file della cartella. Segnala le tavole DXF senza quote.',
    (ris) => {
      const b = el('button', { class: 'b primario', text: '▶ Controlla cartigli e registro', onclick: () => occupato(b, async () => {
        const fs = fileAmbito(); const c = await cartigli(fs, stato); const r = await registro(fs, stato); ultimo.cart = { c, r }; mostraCart(ris, c, r);
      }) });
      const bx = el('button', { class: 'b', text: '⇩ Excel', onclick: () => { if (!ultimo.cart) return stato('Prima «Controlla cartigli e registro».'); xlsxDa(righeCart(ultimo.cart), `Cartigli_registro_${nomeAmb()}.xlsx`); } });
      const bi = el('button', { class: 'b', text: '🤖 Commenta con IA', onclick: () => { if (!ultimo.cart) return stato('Prima «Controlla cartigli e registro».'); iaCart(ultimo.cart); } });
      return [b, bx, bi];
    });
  function righeCart({ c, r }) {
    return [['Cartigli e quote', c.map((x) => ({ File: x.f.rel, Esito: x.ok ? 'OK' : x.esito, 'Quote DXF': x.dim ?? '' }))],
      ['Solo nel registro', (r.soloReg || []).map((v) => ({ Sigla: v.sigla, Rev: v.rev, Riga: v.riga }))],
      ['Non nel registro', (r.soloCart || []).map((v) => ({ Sigla: v.sigla, File: v.f.rel }))],
      ['Revisione diversa', (r.revDiv || []).map((v) => ({ Sigla: v.sigla, 'Rev registro': v.rev, 'Rev file': v.revFile, File: v.f.rel }))]];
  }
  function mostraCart(ris, c, r) {
    ris.innerHTML = ''; const ko = c.filter((x) => !x.ok);
    ris.append(el('div', { class: 'esa-num' }, ...[[c.length, 'file controllati'], [ko.length, 'con segnalazioni'], [r.reg ? r.nVoci : 0, 'voci nel registro'],
      [(r.soloReg || []).length, 'solo nel registro'], [(r.soloCart || []).length, 'non nel registro'], [(r.revDiv || []).length, 'revisione diversa']].map(([v, t], i) => el('div', { class: v && i && i !== 2 ? 'att' : '' }, el('b', { text: String(v) }), el('span', { text: t })))));
    if (ko.length) ris.append(el('h4', { text: 'Cartigli e quote' }), tab(['File', 'Segnalazione'], ko.slice(0, 300).map((x) => [link(x.f), x.esito])));
    if (!r.reg) ris.append(el('p', { class: 'nota', text: 'Registro elaborati non trovato (serve un Excel con «registro», «MDR» o «elenco elaborati» nel nome).' }));
    else {
      ris.append(el('p', { class: 'nota' }, 'Registro: ', link(r.reg), ` (${r.nVoci} voci con sigla).`));
      if (r.revDiv.length) ris.append(el('h4', { text: 'Revisione diversa fra registro e file' }), tab(['Sigla', 'Registro', 'File'], r.revDiv.map((v) => [v.sigla, 'rev ' + v.rev, el('span', {}, `rev${String(v.revFile).padStart(2, '0')} `, link(v.f, v.f.nome))])));
      if (r.soloReg.length) ris.append(el('h4', { text: 'Nel registro ma non nella cartella' }), tab(['Sigla', 'Riga del registro'], r.soloReg.slice(0, 300).map((v) => [v.sigla, el('span', { class: 'esa-tx', text: v.riga })])));
      if (r.soloCart.length) ris.append(el('h4', { text: 'Nella cartella ma non nel registro' }), tab(['Sigla', 'File'], r.soloCart.slice(0, 300).map((v) => [v.sigla, link(v.f)])));
    }
    if (!ko.length && r.reg && !r.revDiv.length && !r.soloReg.length && !r.soloCart.length) ris.append(el('p', { text: 'Nessuna segnalazione.' }));
  }
  function iaCart({ c, r }) {
    apriIA({ titolo: 'Cartigli e registro', chiave: capitolo || '', sotto: capitolo || nomeProgetto(), nomeTxt: 'Cartigli_' + nomeAmb() + '_per_Claude', prepara: async () => {
      let t = INGLESE() ? 'You are the document controller of a design project. Below are the automatic checks of title blocks (code, revision, scale in the text vs file name), of the document register vs the folder, and of DXF drawings without dimensions. Group the problems by cause, say which are probably false alarms (e.g. revision history tables) and list the actions to take, in order.'
        : 'Sei il responsabile della gestione documentale di un progetto. Qui sotto ci sono i controlli automatici dei cartigli (sigla, revisione e scala nel testo rispetto al nome del file), del registro elaborati rispetto alla cartella e delle tavole DXF senza quote. Raggruppa i problemi per causa, di\' quali sono probabilmente falsi allarmi (per esempio tabelle con lo storico delle revisioni) ed elenca le azioni da fare, in ordine.';
      t += '\n\n=== CARTIGLI E QUOTE ===\n' + c.filter((x) => !x.ok).slice(0, 300).map((x) => `${x.f.rel}: ${x.esito}`).join('\n');
      if (r.reg) t += `\n\n=== REGISTRO ${r.reg.rel} (${r.nVoci} voci) ===\nRevisione diversa:\n` + r.revDiv.map((v) => `${v.sigla}: registro rev ${v.rev}, file ${v.f.rel}`).join('\n')
        + '\nSolo nel registro:\n' + r.soloReg.slice(0, 200).map((v) => `${v.sigla}: ${v.riga}`).join('\n') + '\nNon nel registro:\n' + r.soloCart.slice(0, 200).map((v) => `${v.sigla}: ${v.f.rel}`).join('\n');
      return t.slice(0, 150000);
    } });
  }
  // 3
  const scelta = el('select', { 'aria-label': 'Documento da revisionare', style: 'max-width:520px' }, ...docs.filter((f) => f.est !== 'csv').map((f) => el('option', { value: f.rel, text: relAmbito(f) })));
  const [s3] = sezione(3, 'Revisore del singolo elaborato',
    'Prepara il testo completo del documento, con i numeri di pagina, e chiede all\'IA una revisione: refusi, numeri incoerenti nello stesso documento, unità di misura, norme citate superate, capitoli mancanti per quel tipo di elaborato. Si apre anche dal pulsante «🔎 Revisiona» sul file aperto.',
    () => [scelta, el('button', { class: 'b primario', text: '🔎 Revisiona', onclick: () => { const f = FILES.find((x) => x.rel === scelta.value); if (f) revisionaFile(f); } })]);
  // 4
  const fileCl = el('input', { type: 'file', accept: '.xlsx,.xls,.ods,.csv,.txt,.docx,.pdf', style: 'display:none' });
  const sceltaCl = el('select', { 'aria-label': 'Check-list', style: 'max-width:420px' }, el('option', { value: '', text: '— check-list dalla cartella —' }),
    ...FILES.filter((f) => f.ultima && ESA_LEGGIBILE(f) && /check|lista|verific|requisit|all\.?\s?0?3|cam\b|dnsh|prescri/i.test(f.nome)).map((f) => el('option', { value: f.rel, text: relAmbito(f) })),
    el('option', { value: '*', text: 'Tutti i documenti… (scegli dall\'elenco completo)' }));
  sceltaCl.onchange = () => { if (sceltaCl.value === '*') { sceltaCl.innerHTML = ''; sceltaCl.append(el('option', { value: '', text: '— check-list —' }), ...FILES.filter((f) => f.ultima && ESA_LEGGIBILE(f)).map((f) => el('option', { value: f.rel, text: f.rel }))); } };
  const [s4] = sezione(4, 'Check-list',
    'Scegli una check-list (ALL.03, CAM, DNSH, VVF… in Excel, Word, PDF o testo: una voce per riga) dalla cartella o dal computer. Per ogni voce Project Viewer cerca nei documenti le pagine che probabilmente la soddisfano; l\'IA poi giudica: soddisfatta, parziale o non trovata.',
    (ris) => {
      const esegui = async (f) => {
        stato('Lettura della check-list…'); const voci = await vociChecklist(f);
        if (!voci.length) throw new Error('nella check-list non ci sono voci leggibili');
        const d = await leggiTutti(docs.filter((x) => x.rel !== f.rel), stato); stato('Ricerca delle voci nei documenti…');
        const ind = indicePagine(d); const r = voci.map((v) => ({ voce: v, trovati: cerca(ind, v, 3, f) }));
        ultimo.cl = { f, r }; mostraCl(ris, f, r);
      };
      const b = el('button', { class: 'b primario', text: '▶ Cerca le voci nei documenti', onclick: () => occupato(b, async () => { const f = FILES.find((x) => x.rel === sceltaCl.value); if (!f) throw new Error('scegli prima una check-list'); await esegui(f); }) });
      fileCl.onchange = () => occupato(b, async () => { const x = fileCl.files[0]; if (!x) return; const est = x.name.split('.').pop().toLowerCase(); const fv = { rel: '(dal computer) ' + x.name, nome: x.name, est, cat: 'ALTRO', size: x.size, mtime: x.lastModified / 1000, blob: x }; _blobEsterni.set(fv.rel, x); await esegui(fv); fileCl.value = ''; });
      const bx = el('button', { class: 'b', text: '⇩ Excel', onclick: () => { if (!ultimo.cl) return stato('Prima cerca le voci.'); xlsxDa([['Check-list', ultimo.cl.r.map((x, i) => ({ 'N.': i + 1, Voce: x.voce, ...Object.fromEntries(x.trovati.flatMap((t, j) => [[`Riscontro ${j + 1}`, `${t.p.f.rel} p. ${t.p.pag}`], [`Affinità ${j + 1}`, Math.round(t.s * 100) + '%']])) }))]], `Checklist_${nomeAmb()}.xlsx`); } });
      const bi = el('button', { class: 'b', text: '🤖 Giudica con IA', onclick: () => { if (!ultimo.cl) return stato('Prima cerca le voci.'); iaCl(ultimo.cl); } });
      return [sceltaCl, el('button', { class: 'b', text: '📂 Dal computer…', onclick: () => fileCl.click() }), fileCl, b, bx, bi];
    });
  function mostraCl(ris, f, r) {
    ris.innerHTML = ''; const deboli = r.filter((x) => !x.trovati.length || x.trovati[0].s < 0.35).length;
    ris.append(el('div', { class: 'esa-num' }, ...[[r.length, 'voci'], [r.length - deboli, 'con riscontro probabile'], [deboli, 'senza riscontro chiaro']].map(([v, t], i) => el('div', { class: i === 2 && v ? 'att' : '' }, el('b', { text: String(v) }), el('span', { text: t })))),
      el('p', { class: 'nota', text: `Check-list: ${f.rel}. L'affinità misura quante parole della voce compaiono nella pagina: è un indizio, non una verifica.` }),
      tab(['N.', 'Voce', 'Riscontri probabili (file, pagina, affinità)'], r.slice(0, 400).map((x, i) => [String(i + 1), el('span', { class: 'esa-tx', text: x.voce }),
        x.trovati.length ? el('div', {}, ...x.trovati.map((t) => el('div', { class: t.s < 0.35 ? 'esa-debole' : '' }, link(t.p.f, t.p.f.nome), ` p. ${t.p.pag} · ${Math.round(t.s * 100)}%`, el('div', { class: 'esa-tx', text: brano(t.p.t, x.voce, 220) })))) : el('i', { text: 'nessun riscontro' })])));
  }
  function iaCl({ f, r }) {
    apriIA({ titolo: 'Check-list ' + f.nome, chiave: f.rel, sotto: f.rel, nomeTxt: 'Checklist_' + nomeAmb() + '_per_Claude', prepara: async () => {
      let t = INGLESE() ? `You are the checker of a design project. For each item of the checklist «${f.nome}» below you get the passages of the project documents that an automatic search found most similar (file, page). For each item answer with one line: N. | SATISFIED / PARTIAL / NOT FOUND | document and page | short reason (what is missing). Base the judgement only on the passages; if they are not enough say NOT FOUND and which document should contain it. At the end, list the NOT FOUND and PARTIAL items in order of importance.`
        : `Sei il verificatore di un progetto. Per ogni voce della check-list «${f.nome}» qui sotto trovi i brani dei documenti di progetto che una ricerca automatica ha trovato più simili (file, pagina). Per ogni voce rispondi con una riga: N. | SODDISFATTA / PARZIALE / NON TROVATA | documento e pagina | motivo breve (cosa manca). Giudica solo sui brani; se non bastano scrivi NON TROVATA e quale documento dovrebbe contenerla. Alla fine elenca le voci NON TROVATE e PARZIALI in ordine di importanza.`;
      const lung = r.length > 200 ? 220 : 380;
      r.forEach((x, i) => { t += `\n\n### ${i + 1}. ${x.voce}\n` + (x.trovati.length ? x.trovati.slice(0, r.length > 200 ? 2 : 3).map((q) => `- [${q.p.f.rel}, p. ${q.p.pag}] ${brano(q.p.t, x.voce, lung)}`).join('\n') : '- (nessun brano trovato)'); });
      return t.slice(0, 180000);
    } });
  }
  // 5
  const [s5] = sezione(5, 'Relazioni e computo contro il modello IFC',
    'Si avvia dal viewer IFC: apri il modello (o il federato), poi nella sezione «Quantità del modello» premi «Σ Quantità»: conta gli elementi e somma le lunghezze di canali, tubi, cavi e passerelle per disciplina, e confronta con relazioni e computo.',
    () => []);
  // 6
  const [s6] = sezione(6, 'Domande al progetto con file e pagina',
    'Il pulsante «🤖 Chiedi» in alto ora cerca nei documenti le pagine più pertinenti alla domanda e le manda all\'IA con file e numero di pagina, così la risposta può citarle.',
    () => [el('button', { class: 'b primario', text: '🤖 Chiedi al progetto', onclick: () => chiediProgetto() })]);
  s.vista.innerHTML = '';
  s.vista.append(el('div', { class: 'conf-wrap ria esa-wrap' },
    el('div', { class: 'conf-barra' }, el('b', { text: '🔎 Esame degli elaborati' }), el('span', { class: 'conf-ab', text: capitolo ? `Capitolo: ${capitolo}` : `Tutto il progetto: ${nomeProgetto()}` }),
      el('span', { class: 'nota', text: capitolo ? '' : 'Per un solo capitolo: ◎ sulla cartella, poi di nuovo Esame.' })),
    el('p', { class: 'nota', html: 'I controlli si fanno <b>qui, sul dispositivo, gratis</b>: nulla viene inviato. Il commento con l\'IA è a richiesta e mostra prima il testo da inviare. I risultati sono ricerche automatiche: vanno sempre verificati sui documenti.' }),
    el('div', { id: 'esa-stato', class: 'nota esa-stato', 'aria-live': 'polite' }),
    s1, s2, s3, s4, s5, s6));
}
const _blobEsterni = new Map();          // check-list scelte dal computer (non sono nella cartella del progetto)
const _byteDiOrig = byteDi;
byteDi = async function (f, max) { if (_blobEsterni.has(f.rel)) return new Uint8Array(await _blobEsterni.get(f.rel).arrayBuffer()); return _byteDiOrig(f, max); };   // eslint-disable-line no-global-assign

// ------------------------------------------------------------------ 3. revisore
const TIPI_ELAB = [
  [/calcol|strutt|verific|dimension/i, 'relazione di calcolo: normativa di riferimento (NTC 2018 e circolare, Eurocodici, UNI), materiali, azioni e combinazioni, modello e metodo, verifiche con esiti e coefficienti di sicurezza, giudizio di accettabilità dei risultati, dichiarazioni'],
  [/capitolat|csa|specific|disciplinar/i, 'capitolato/specifica: oggetto, norme, qualità dei materiali, modalità di esecuzione, prove e collaudi, misurazione e contabilità, CAM/DNSH, coerenza con elenco prezzi'],
  [/psc|sicurezza|fascicolo|pos\b/i, 'piano di sicurezza: D.Lgs. 81/2008 all. XV, anagrafica, area e organizzazione del cantiere, lavorazioni e rischi, interferenze, DPI, costi della sicurezza, cronoprogramma, emergenze'],
  [/computo|cme|elenco prezzi|quadro econom|stima/i, 'documento economico: coerenza di quantità, prezzi unitari e totali, somme e arrotondamenti, prezzi nuovi con analisi, oneri della sicurezza, quadro economico'],
  [/relazione|report|generale|tecnica/i, 'relazione tecnica: premessa e oggetto, riferimenti normativi, dati di progetto, scelte progettuali motivate, risultati, elenco elaborati collegati, conclusioni']];
function revisionaFile(f) {
  apriIA({ titolo: 'Revisione di ' + f.nome, chiave: 'rev|' + f.rel, sotto: f.rel, nomeTxt: 'Revisione_' + f.nome + '_per_Claude', prepara: async (avanz) => {
    avanz('Lettura del documento…'); const pg = await pagineDi(f, 400);
    if (pg.errore) throw new Error(pg.errore);
    let corpo = '', n = 0;
    for (const p of pg) { const t = esaPulisci(p.t); if (!t) continue; corpo += `\n\n[pag. ${p.pag}]\n${t}`; n++; if (corpo.length > 160000) { corpo += '\n… (testo interrotto: documento molto lungo)'; break; } }
    if (corpo.length < 40) throw new Error('nel file non c\'è testo leggibile (forse è una scansione o un disegno)');
    const tipo = (TIPI_ELAB.find(([rx]) => rx.test(f.nome)) || [null, 'elaborato tecnico: contenuti completi e coerenti con il titolo'])[1];
    const en = INGLESE();
    return (en ? `You are an expert reviewer of construction design documents. Review the document «${f.nome}» (${data(f.mtime)}), whose text follows with page numbers. Report, with page numbers: 1) typos and grammar mistakes (only real ones, max 40); 2) numbers that are inconsistent within the document (same quantity with different values, totals that do not add up, wrong units or orders of magnitude); 3) standards and laws cited that are superseded or wrongly cited (say the current one; say clearly when you are not sure); 4) missing or weak contents for this type of document (${tipo}); 5) sentences that are ambiguous or could cause disputes. End with an overall judgement and the 10 most important corrections. Do not invent data.`
      : `Sei un revisore esperto di elaborati di progettazione. Revisiona il documento «${f.nome}» (${data(f.mtime)}), il cui testo segue con i numeri di pagina. Segnala, con la pagina: 1) refusi ed errori di grammatica (solo quelli veri, al massimo 40); 2) numeri incoerenti nel documento (stessa grandezza con valori diversi, totali che non tornano, unità o ordini di grandezza sbagliati); 3) norme e leggi citate superate o citate male (indica quella vigente; di' chiaramente quando non sei sicuro); 4) contenuti mancanti o deboli per questo tipo di elaborato (${tipo}); 5) frasi ambigue o che possono generare contenziosi. Chiudi con un giudizio complessivo e le 10 correzioni più importanti. Non inventare dati.`)
      + `\n\n=== ${f.rel} (${n} ${en ? 'pages' : 'pagine'}${pg.totale && pg.totale > pg.length ? (en ? ` of ${pg.totale}` : ` di ${pg.totale}`) : ''}) ===` + corpo;
  } });
}

// ------------------------------------------------------------------ 6. Chiedi con file e pagina (sostituisce la versione con le prime righe)
chiediProgetto = function () {   // eslint-disable-line no-global-assign
  const amb = capitolo || nomeProgetto();
  apriIA({ titolo: 'Chiedi al progetto', chiave: amb, sotto: capitolo ? `Capitolo: ${capitolo}` : `Tutto il progetto: ${amb}`, domanda: true, nomeTxt: 'Domanda_' + nomeAmb() + '_per_Claude',
    prepara: async (avanz, d) => {
      const fs = fileAmbito(), ultimi = fs.filter((f) => f.ultima), en = INGLESE();
      const d0 = await leggiTutti(documentiAmbito(), avanz); avanz('Ricerca delle pagine più pertinenti…');
      const ind = indicePagine(d0); const top = cerca(ind, d, 40);
      let t = en ? `You are a technical assistant. Answer the QUESTION below using ONLY the passages of the project «${amb}» that follow (file, page) and the file index. For every statement quote file and page in square brackets. If the passages are not enough, say so and indicate which documents to open.`
        : `Sei un assistente tecnico. Rispondi alla DOMANDA qui sotto usando SOLO i brani del progetto «${amb}» che seguono (file, pagina) e l'indice dei file. Per ogni affermazione cita file e pagina fra parentesi quadre. Se i brani non bastano, dillo e indica quali documenti aprire.`;
      t += `\n\n${en ? 'QUESTION' : 'DOMANDA'}: ${d}\n\n=== ${en ? 'MOST RELEVANT PASSAGES' : 'BRANI PIÙ PERTINENTI'} (${top.length}) ===`;
      for (const x of top) t += `\n\n--- [${relAmbito(x.p.f)}, p. ${x.p.pag}] (${Math.round(x.s * 100)}%) ---\n` + brano(x.p.t, d, 1600);
      t += `\n\n=== ${en ? 'FILE INDEX' : 'INDICE DEI FILE'} ===\n` + ultimi.slice(0, 800).map((f) => relAmbito(f)).join('\n');
      return t.slice(0, 160000);
    } });
};

// ------------------------------------------------------------------ 5. quantità del modello IFC (dati dal viewer IFC) e confronto
const PAROLE_CLASSE = { DuctSegment: 'canali canale condotte', DuctFitting: 'canali curve raccordi', PipeSegment: 'tubazioni tubi tubazione', PipeFitting: 'raccordi tubazioni', CableSegment: 'cavi cavo', CableCarrierSegment: 'passerelle canaline', Wall: 'pareti murature', Slab: 'solai solaio pavimenti', Column: 'pilastri', Beam: 'travi', Door: 'porte', Window: 'finestre serramenti', AirTerminal: 'bocchette diffusori', LightFixture: 'corpi illuminanti apparecchi illuminazione', FireSuppressionTerminal: 'sprinkler idranti estintori', Footing: 'fondazioni plinti', Valve: 'valvole', Pump: 'pompe', Tank: 'serbatoi' };
function apriQuantita(righe, modelli) {        // righe: {disc, classe, nome, n, lung}
  const f0 = { rel: 'Σ Quantità ' + modelli, nome: 'Σ Quantità IFC', dir: '', est: 'Σ', cat: 'ALTRO', virtuale: true, size: 0, mtime: Date.now() / 1000 };
  const s0 = schede.find((s) => s.f.rel === f0.rel); if (s0) chiudi(s0);
  const s = nuovaScheda(f0); attiva_(s);
  const tabella = el('table', { class: 'conf ria-t' }, el('thead', {}, el('tr', {}, ...['Disciplina', 'Classe', 'N.', 'Lunghezza (m)'].map((t) => el('th', { text: t })))),
    el('tbody', {}, ...righe.map((r) => el('tr', {}, el('td', { text: r.disc }), el('td', { text: r.nome }), el('td', { text: r.n.toLocaleString('it-IT') }), el('td', { text: r.lung ? fmt(r.lung) : '' })))));
  s.vista.innerHTML = '';
  s.vista.append(el('div', { class: 'conf-wrap ria' },
    el('div', { class: 'conf-barra' }, el('b', { text: 'Σ Quantità del modello IFC' }), el('span', { class: 'conf-ab', text: modelli }),
      el('button', { class: 'b', text: '⇩ Excel', onclick: () => xlsxDa([['Quantità', righe.map((r) => ({ Disciplina: r.disc, Classe: r.nome, 'Classe IFC': r.classe, 'N.': r.n, 'Lunghezza (m)': r.lung ? +r.lung.toFixed(2) : '' }))]], 'Quantita_IFC.xlsx') }),
      el('button', { class: 'b primario', text: '🤖 Confronta con relazioni e computo', onclick: () => iaQuantita(righe, modelli) })),
    el('p', { class: 'nota', text: 'Elementi visibili nel viewer. Le lunghezze di canali, tubi, cavi e passerelle sono la dimensione maggiore dell\'ingombro di ogni elemento (stima: le curve contano per la loro diagonale).' }),
    tabella));
}
function iaQuantita(righe, modelli) {
  apriIA({ titolo: 'Quantità IFC e documenti', chiave: modelli, sotto: modelli, nomeTxt: 'Quantita_IFC_per_Claude', prepara: async (avanz) => {
    const d0 = await leggiTutti(documentiAmbito().filter((f) => /comput|cme|relaz|quant|bom|distinta|elenco|capitol|specific/i.test(f.nome)), avanz);
    const ind = indicePagine(d0); const en = INGLESE();
    let t = en ? `You are a quantity surveyor. Below are the quantities measured on the IFC model «${modelli}» (count and length by discipline and class) and, for each class, the passages of reports and cost estimates that mention it (file, page). Compare: for each class say whether the documents are consistent with the model (same order of magnitude, same number of items), and list the differences to check, with file and page. Remember that model lengths are bounding-box estimates. Do not invent data.`
      : `Sei un computista. Qui sotto ci sono le quantità misurate sul modello IFC «${modelli}» (numero e lunghezza per disciplina e classe) e, per ogni classe, i brani di relazioni e computi che ne parlano (file, pagina). Confronta: per ogni classe di' se i documenti sono coerenti con il modello (stesso ordine di grandezza, stesso numero di elementi) ed elenca le differenze da verificare, con file e pagina. Ricorda che le lunghezze del modello sono stime dagli ingombri. Non inventare dati.`;
    t += '\n\n=== QUANTITÀ DEL MODELLO ===\n' + righe.map((r) => `${r.disc} | ${r.nome} | n. ${r.n}${r.lung ? ' | ' + fmt(r.lung) + ' m' : ''}`).join('\n');
    t += '\n\n=== BRANI DEI DOCUMENTI ===';
    const fatti = new Set();
    for (const r of righe) {
      const cl = r.classe.replace(/^Ifc/, ''), q = (PAROLE_CLASSE[cl] || r.nome) + ' ' + r.disc;
      if (fatti.has(q)) continue; fatti.add(q);
      for (const x of cerca(ind, q, 3)) t += `\n[${r.disc} ${r.nome}] [${relAmbito(x.p.f)}, p. ${x.p.pag}] ${brano(x.p.t, q, 500)}`;
      if (t.length > 150000) break;
    }
    return t.slice(0, 160000);
  } });
}
window.apriQuantita = apriQuantita;

// ------------------------------------------------------------------ 7. analisi del singolo documento con l'IA (2.3, 14/12/2026)
// Un'unica scheda con il menu «Tipo di analisi»: riassunto, logico-grammaticale, semantica, esegetica su un argomento, revisione tecnica.
// Il testo porta i numeri di pagina; i documenti lunghi si dividono in parti per pagine.
const TIPI_ANALISI = [
  { v: 'riassunto', nome: 'Riassunto', max: 100000, spiega: 'Scopo, contenuti e valori principali, decisioni e prescrizioni, punti aperti.' },
  { v: 'grammatica', nome: 'Analisi logico-grammaticale', max: 40000, spiega: 'Grammatica, sintassi, punteggiatura, refusi e stile tecnico, con la correzione proposta e la pagina.' },
  { v: 'semantica', nome: 'Analisi semantica', max: 120000, spiega: 'Coerenza logica, frasi ambigue, termini usati in modo incoerente, affermazioni non giustificate, contraddizioni interne.' },
  { v: 'esegetica', nome: 'Analisi esegetica su un argomento', max: 150000, argomento: true, spiega: 'Cosa dice il documento sull\'argomento scelto: passi, norme citate, interpretazioni possibili, implicazioni e lacune.' },
  { v: 'revisione', nome: 'Revisione tecnica', max: 150000, spiega: 'Refusi, numeri incoerenti, norme superate, contenuti mancanti per il tipo di elaborato, frasi che possono generare contenziosi.' }];

function promptAnalisi(tipo, f, en, arg, tipoEl) {
  const doc = `«${f.nome}» (${data(f.mtime)})`;
  const comune = en ? ' The text follows with page numbers in square brackets: always quote the page. Do not invent data; if something cannot be judged from the text, say so.'
    : ' Il testo segue con i numeri di pagina fra parentesi quadre: cita sempre la pagina. Non inventare dati; se qualcosa non si può giudicare dal testo, dillo.';
  switch (tipo) {
    case 'grammatica': return (en
      ? `You are an expert proofreader of technical documents written in Italian. Carry out a grammatical and syntactic analysis of the document ${doc}. For every real error give a row of a table: page | original text (short quote) | type (spelling, grammar, agreement, syntax, punctuation, style) | proposed correction | reason. Group repeated errors (same mistake many times) in one row with all the pages. Then list sentences that are too long or convoluted and propose a clearer version. Leave out code names, units and formulas that are correct. End with a short judgement on the quality of the language and the 5 most frequent problems.`
      : `Sei un correttore esperto di documenti tecnici in italiano. Fai l'analisi logico-grammaticale del documento ${doc}. Per ogni errore vero scrivi una riga di tabella: pagina | testo originale (breve citazione) | tipo (ortografia, grammatica, concordanza, sintassi, punteggiatura, stile) | correzione proposta | motivo. Raggruppa in una riga gli errori ripetuti, con tutte le pagine. Poi elenca le frasi troppo lunghe o contorte e proponi una versione più chiara. Tralascia sigle, unità di misura e formule corrette. Chiudi con un breve giudizio sulla qualità della lingua e i 5 problemi più frequenti.`) + comune;
    case 'semantica': return (en
      ? `You are an expert technical reviewer. Carry out a semantic analysis of the document ${doc}: 1) logical coherence of the argument (do the conclusions follow from data and premises?); 2) ambiguous sentences that can be read in more than one way, with a clearer rewording; 3) terms used inconsistently (same thing with different names, same name for different things) and a proposed glossary; 4) statements not supported by data, calculations or references; 5) internal contradictions (quote both passages with pages); 6) vague requirements (e.g. "adequate", "where necessary") that should be made measurable. End with the 10 most important points to fix.`
      : `Sei un revisore tecnico esperto. Fai l'analisi semantica del documento ${doc}: 1) coerenza logica del ragionamento (le conclusioni discendono da dati e premesse?); 2) frasi ambigue che si possono leggere in più modi, con una riformulazione più chiara; 3) termini usati in modo incoerente (stessa cosa con nomi diversi, stesso nome per cose diverse) e un glossario proposto; 4) affermazioni non sostenute da dati, calcoli o riferimenti; 5) contraddizioni interne (cita i due passi con le pagine); 6) prescrizioni vaghe («adeguato», «ove necessario»…) da rendere misurabili. Chiudi con i 10 punti più importanti da correggere.`) + comune;
    case 'esegetica': return (en
      ? `You are an expert in technical standards and in the interpretation of design documents. Carry out an exegetical analysis of the document ${doc} on the TOPIC: «${arg}». 1) Reconstruct everything the document says on the topic, in a logical order, quoting the passages with page numbers; 2) the standards, laws and guidelines cited on this topic, and how they are applied (say if a reference seems superseded or wrongly applied, and when you are not sure); 3) the possible interpretations of the key passages and which one is most reasonable, and why; 4) the implications for design, construction, operation and approvals; 5) gaps, missing data and points to clarify with the client or the authorities. If the document says nothing about the topic, say so clearly.`
      : `Sei un esperto di norme tecniche e di interpretazione degli elaborati di progetto. Fai l'analisi esegetica del documento ${doc} sull'ARGOMENTO: «${arg}». 1) Ricostruisci tutto ciò che il documento dice sull'argomento, in ordine logico, citando i passi con le pagine; 2) le norme, leggi e linee guida citate su questo tema e come sono applicate (segnala se un riferimento sembra superato o applicato male, e quando non sei sicuro); 3) le interpretazioni possibili dei passi chiave, quale è la più ragionevole e perché; 4) le implicazioni per progettazione, esecuzione, esercizio e autorizzazioni; 5) lacune, dati mancanti e punti da chiarire con il committente o gli enti. Se il documento non dice nulla sull'argomento, dillo chiaramente.`) + comune;
    case 'revisione': return (en
      ? `You are an expert reviewer of construction design documents. Review the document ${doc}. Report, with page numbers: 1) typos and grammar mistakes (only real ones, max 40); 2) numbers that are inconsistent within the document (same quantity with different values, totals that do not add up, wrong units or orders of magnitude); 3) standards and laws cited that are superseded or wrongly cited (say the current one; say clearly when you are not sure); 4) missing or weak contents for this type of document (${tipoEl}); 5) sentences that are ambiguous or could cause disputes. End with an overall judgement and the 10 most important corrections.`
      : `Sei un revisore esperto di elaborati di progettazione. Revisiona il documento ${doc}. Segnala, con la pagina: 1) refusi ed errori di grammatica (solo quelli veri, al massimo 40); 2) numeri incoerenti nel documento (stessa grandezza con valori diversi, totali che non tornano, unità o ordini di grandezza sbagliati); 3) norme e leggi citate superate o citate male (indica quella vigente; di' chiaramente quando non sei sicuro); 4) contenuti mancanti o deboli per questo tipo di elaborato (${tipoEl}); 5) frasi ambigue o che possono generare contenziosi. Chiudi con un giudizio complessivo e le 10 correzioni più importanti.`) + comune;
    default: return (en
      ? `You are a technical assistant. Summarise the document ${doc} with short headings and bullet lists: purpose, main contents and figures, decisions/requirements, open points or inconsistencies.`
      : `Sei un assistente tecnico. Riassumi il documento ${doc} con titoli brevi ed elenchi puntati: scopo, contenuti e valori principali, decisioni e prescrizioni, punti aperti o incongruenze.`) + comune;
  }
}

function analizzaFile(f, tipo0 = 'riassunto') {
  apriIA({ titolo: 'Analisi IA di ' + f.nome, chiave: 'ana|' + f.rel, sotto: f.rel, nomeTxt: 'Analisi_' + f.nome + '_per_Claude', tipi: TIPI_ANALISI, tipo: tipo0,
    prepara: async (avanz, _d, tipo, arg) => {
      const T = TIPI_ANALISI.find((x) => x.v === tipo) || TIPI_ANALISI[0], en = INGLESE();
      avanz('Lettura del documento…'); const pg = await pagineDi(f, 600);
      if (pg.errore) throw new Error(pg.errore);
      let pagine = pg.map((p) => ({ pag: p.pag, t: esaPulisci(p.t) })).filter((p) => p.t);
      const tot = pagine.reduce((s, p) => s + p.t.length, 0);
      if (tot < 40) throw new Error('nel file non c\'è testo leggibile (forse è una scansione o un disegno)');
      let nota = '';
      if (tipo === 'esegetica' && tot > T.max) {          // documento lungo: le pagine più pertinenti all'argomento, nell'ordine del documento
        avanz('Ricerca delle pagine più pertinenti all\'argomento…');
        const ind = indicePagine([{ f, pg }]), top = cerca(ind, arg, 400).filter((x) => x.s > 0);
        const scelte = new Set(); let L = 0;
        for (const x of top) { if (L + x.p.t.length > T.max) break; scelte.add(String(x.p.pag)); L += x.p.t.length; }
        if (scelte.size) {
          pagine = pagine.filter((p) => scelte.has(String(p.pag)));
          nota = en ? `\n(Only the ${pagine.length} pages most relevant to the topic, out of ${pg.length}.)` : `\n(Solo le ${pagine.length} pagine più pertinenti all'argomento, su ${pg.length}.)`;
        }
      }
      const tipoEl = (TIPI_ELAB.find(([rx]) => rx.test(f.nome)) || [null, 'elaborato tecnico: contenuti completi e coerenti con il titolo'])[1];
      const testa = promptAnalisi(tipo, f, en, arg, tipoEl);
      const gruppi = []; let g = [], L = 0;          // parti per pagine
      for (const p of pagine) {
        const t = p.t.length > T.max ? p.t.slice(0, T.max) : p.t;
        if (g.length && L + t.length > T.max) { gruppi.push(g); g = []; L = 0; }
        g.push({ pag: p.pag, t }); L += t.length;
      }
      if (g.length) gruppi.push(g);
      const lab = en ? 'p.' : 'pag.', pagTot = pg.totale && pg.totale > pg.length ? (en ? ` of ${pg.totale}` : ` di ${pg.totale}`) : '';
      return gruppi.map((gr, i) => {
        const da = gr[0].pag, a = gr[gr.length - 1].pag, n = gruppi.length;
        const parte = n > 1 ? (en ? `\nThis is PART ${i + 1} of ${n} of the document (pages ${da}–${a}): analyse only this part${tipo === 'riassunto' ? '' : ' and number the findings'}; the other parts follow in later messages.` : `\nQuesta è la PARTE ${i + 1} di ${n} del documento (pagine ${da}–${a}): analizza solo questa parte${tipo === 'riassunto' ? '' : ' e numera le segnalazioni'}; le altre parti seguono nei messaggi successivi.`) : '';
        return { nome: en ? `Part ${i + 1} of ${n} · pages ${da}–${a}` : `Parte ${i + 1} di ${n} · pagine ${da}–${a}`,
          testo: testa + parte + nota + `\n\n=== ${f.rel} (${gr.length} ${en ? 'pages' : 'pagine'}${pagTot}) ===` + gr.map((p) => `\n\n[${lab} ${p.pag}]\n${p.t}`).join('') };
      });
    } });
}
window.riassumiFile = (f) => analizzaFile(f, 'riassunto');
window.revisionaFile = (f) => analizzaFile(f, 'revisione');

{ const b = $('b-esame'); if (b) b.onclick = apriEsame; }
{ const b = $('b-chiedi'); if (b) b.onclick = () => chiediProgetto(); }

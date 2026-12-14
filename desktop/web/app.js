// PROJECT VIEWER - interfaccia principale - versione 1.6.3 (13/12/2026)
// 1.6.3: "Scegli la cartella del progetto…" apre un esploratore di cartelle nella finestra (Dropbox, Desktop, dischi).
// 1.4: menu "Capitolo" e pulsante ◎ sulle cartelle per vedere un solo capitolo (albero, conteggi e ricerca limitati).
// 1.3: anche su macOS (stampa con Anteprima, Finder, conversioni Office per Mac/Keynote/LibreOffice/textutil).
// 1.1: Stampa con Windows (gestore di stampa: stampante/plotter, copie, formato carta).
// 1.1.1: tasto "Rileggi file" e rilettura automatica (30 s / ritorno sulla finestra); avviso "Filtro attivo" in cima all'albero con pulsante "Mostra tutto".
// Albero della cartella di progetto, schede, visualizzatori per tipo di file. Sola lettura.
'use strict';
// 1.8: pulsante ☰ Elenco per nascondere l'elenco dei file (scelta ricordata)
document.addEventListener('DOMContentLoaded', () => { const b = document.getElementById('b-lato'); if (!b) return;
  try { if (localStorage.getItem('pv-senza-lato') === '1') document.body.classList.add('senza-lato'); } catch (e) {}
  b.onclick = () => { const s = document.body.classList.toggle('senza-lato'); try { localStorage.setItem('pv-senza-lato', s ? '1' : ''); } catch (e) {} }; });
const $ = (id) => document.getElementById(id);
const el = (tag, attr = {}, ...figli) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attr)) {
    if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else if (k === 'html') e.innerHTML = v;
    else if (k.startsWith('on')) e[k] = v; else if (v !== false && v != null) e.setAttribute(k, v);
  }
  for (const f of figli) if (f != null) e.append(f);
  return e;
};
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const urlFile = (rel) => '/file/' + rel.split('/').map(encodeURIComponent).join('/');
const api = async (nome, par = {}) => {
  const r = await fetch('/api/' + nome + '?' + new URLSearchParams(par));
  const j = await r.json(); if (j && j.errore) throw new Error(j.errore); return j;
};
const kB = (n) => n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(0) + ' kB' : (n / 1048576).toFixed(1).replace('.', ',') + ' MB';
const data = (t) => new Date(t * 1000).toLocaleString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

// ------------------------------------------------------------------ tipi di file
const CAT = {
  PDF: { col: '#d93025', est: 'pdf' },
  CAD: { col: '#7b3fbf', est: 'dwg dxf dgn' },
  IFC: { col: '#0b7fab', est: 'ifc' },
  DOC: { col: '#2b579a', est: 'doc docx docm dot dotx rtf odt' },
  XLS: { col: '#1d6f42', est: 'xls xlsx xlsm xlsb ods csv tsv' },
  PPT: { col: '#c43e1c', est: 'ppt pptx pptm pps ppsx odp' },
  IMG: { col: '#e37400', est: 'png jpg jpeg gif bmp webp svg tif tiff ico' },
  TXT: { col: '#5f6368', est: 'txt log md json xml bat cmd ps1 py ini cfg js css htm html xpwe yaml yml sql lsp scr pcp' },
  VID: { col: '#455a64', est: 'mp4 webm ogg mov mp3 wav m4a' },
  P7M: { col: '#00796b', est: 'p7m' },
  ZIP: { col: '#795548', est: 'zip rar 7z' },
};
const EST2CAT = {};
for (const [c, v] of Object.entries(CAT)) for (const e of v.est.split(' ')) EST2CAT[e] = c;
const estDi = (n) => { const i = n.lastIndexOf('.'); return i > 0 ? n.slice(i + 1).toLowerCase() : ''; };
const catDi = (n) => EST2CAT[estDi(n)] || 'ALTRO';

// ------------------------------------------------------------------ stato
let STATO = null;            // risposta /api/stato
let A = null;                // albero corrente
let FILES = [];              // {rel, dir, nome, est, cat, size, mtime, chiave, ver, verOrd, ultima}
let DIRS = new Map();        // dir -> {sub:[dir], files:[f]}
const aperte = new Set(['']);
let capitolo = '';           // 1.4: capitolo (cartella) selezionato, '' = tutto il progetto
let filtroCat = 'TUTTI', soloUltime = localStorage.getItem('pv-ultime') === '1';
let selezionato = null;
const schede = [];           // {f, el, vista, attiva, stampa, azioni}
let attiva = null;

// ------------------------------------------------------------------ versioni (_Vers_NNN, _RevX, _v2)
const RE_VER = /^(.*?)[_\- .]+(vers?|rev|v)[_\- .]?(\d{1,4}|[a-z])$/i;
function analizzaVersioni() {
  const gruppi = new Map();
  for (const f of FILES) {
    const base = f.nome.slice(0, f.nome.length - (f.est ? f.est.length + 1 : 0));
    const m = RE_VER.exec(base);
    f.ultima = true; f.superati = 0;
    if (!m) { f.chiave = null; continue; }
    f.ver = m[3]; f.verOrd = /\d/.test(m[3]) ? parseInt(m[3], 10) : m[3].toUpperCase().charCodeAt(0) - 64;
    f.chiave = f.dir + '|' + m[1].toLowerCase().replace(/\s+/g, ' ') + '|' + f.est;
    if (!gruppi.has(f.chiave)) gruppi.set(f.chiave, []);
    gruppi.get(f.chiave).push(f);
  }
  for (const g of gruppi.values()) {
    if (g.length < 2) continue;
    g.sort((a, b) => b.verOrd - a.verOrd || b.mtime - a.mtime);
    g[0].superati = g.length - 1;
    for (const f of g.slice(1)) { f.ultima = false; f.supDa = g[0]; }
  }
}

// ------------------------------------------------------------------ avvio
async function avvio() {
  STATO = await api('stato');
  $('pie-ver').textContent = `Project Viewer ${STATO.versione} · ${STATO.data}`;
  const s = STATO.strumenti || {};
  const v = (ok, t) => `${t} ${ok ? '✓' : '✗'}`;
  $('pie-strumenti').textContent = ['DWG/DXF interno ✓', v(s.word, 'Word'), v(s.excel, 'Excel'), v(s.powerpoint, 'PowerPoint'),
    ...(STATO.mac ? [v(s.keynote, 'Keynote'), v(s.soffice, 'LibreOffice')] : []), v(s.ogr2ogr, 'DGN V7 (GDAL)')].join(' · ');
  if (STATO.mac) {                                   // 1.2: testi per il Mac
    $('b-stampa-win').textContent = 'Stampa con il Mac…';
    $('b-stampa-win').title = 'Apre il file in Anteprima con la finestra Stampa del Mac: stampante, copie, formato carta (⌘⇧P)';
    $('b-esplora').title = 'Mostra il file nel Finder'; $('b-esplora').textContent = 'Mostra nel Finder';
    $('b-apri').title = 'Apre il file con il programma predefinito del Mac';
    $('perc').placeholder = 'oppure incolla un percorso, es. /Users/…/Documents/Progetto';
  }
  $('pie-strumenti').title = 'Strumenti di conversione trovati sul PC. ✗ = formato visualizzabile solo con il programma esterno.';
  $('solo-ultime').checked = soloUltime;
  const lato = localStorage.getItem('pv-lato'); if (lato) document.documentElement.style.setProperty('--lato', lato);
  if (STATO.radice) await caricaAlbero(); else benvenuto();
}

function benvenuto(errore) {
  $('benvenuto').style.display = 'block';
  $('nome-prog').textContent = ''; $('perc-prog').textContent = '';
  $('err-perc').style.display = errore ? 'block' : 'none'; $('err-perc').textContent = errore || '';
  $('b-torna').style.display = STATO.radice && A ? '' : 'none';
  const box = $('recenti'); box.innerHTML = '';
  $('tit-recenti').style.display = STATO.recenti.length ? '' : 'none';
  for (const p of STATO.recenti) {
    const nome = p.split(/[\\/]/).filter(Boolean).pop();
    const r = el('div', { class: 'recente', title: p, onclick: () => apriRadice(p) },
      el('span', { class: 'nodo', style: 'padding:0' }, el('span', { class: 'cart' })), el('span', { class: 'nm', text: nome }), el('span', { class: 'p', text: p }),
      el('button', { class: 'x', title: 'Togli dai recenti', text: '×', onclick: async (e) => { e.stopPropagation(); await api('dimentica', { p }); STATO = await api('stato'); benvenuto(); } }));
    box.append(r);
  }
  if (!sfPerc) sfogliaVai('');                       // 1.6.3: esploratore di cartelle subito visibile
  $('formati').innerHTML = Object.entries(CAT).filter(([c]) => c !== 'ZIP').map(([c, v]) =>
    `<span><i class="ic" style="background:${v.col};color:#fff;font:700 9px/16px Segoe UI;width:30px;text-align:center;border-radius:3px;font-style:normal">${c}</i>${v.est.split(' ').slice(0, 5).join(', ')}</span>`).join('');
}

async function apriRadice(p) {
  try { await api('radice', { p }); STATO = await api('stato'); chiudiTutte(); await caricaAlbero(); }
  catch (e) { benvenuto(e.message); }
}
// 1.6.3: esploratore di cartelle dentro la finestra (la finestra di Windows poteva restare nascosta dietro)
let sfPerc = '';
async function sfogliaVai(p) {
  let r; try { r = await api('sfoglia', { p }); } catch (e) { r = { errore: e.message || String(e) }; }
  if (r.errore) { $('err-perc').style.display = 'block'; $('err-perc').textContent = r.errore; return; }
  sfPerc = r.p; $('sfoglia').style.display = 'block';
  $('sf-perc').textContent = r.p || 'Scegli da dove partire'; $('sf-perc').title = r.p || '';
  $('sf-su').disabled = !r.p; $('sf-su').onclick = () => sfogliaVai(r.su || '');
  $('sf-apri').disabled = !r.p;
  const box = $('sf-lista'); box.innerHTML = ''; box.scrollTop = 0;
  for (const c of r.cartelle) box.append(el('div', { class: 'sf-v' + (c.tipo ? ' ' + c.tipo : ''), title: c.p, onclick: () => sfogliaVai(c.p) }, el('span', { class: 'cart' }), el('span', { text: c.nome })));
  if (!r.cartelle.length) box.append(el('div', { class: 'sf-vuoto', text: 'Nessuna sottocartella: premi «Apri questa cartella come progetto».' }));
}
$('b-scegli').onclick = () => sfogliaVai('');
$('sf-inizio').onclick = () => sfogliaVai('');
$('sf-apri').onclick = () => sfPerc && apriRadice(sfPerc);
$('sf-win').onclick = async () => {
  $('sf-win').disabled = true; $('sf-win').textContent = 'Finestra di Windows aperta (guardare anche dietro)…';
    try { const r = await api('scegli'); if (r.scelta) { STATO = await api('stato'); chiudiTutte(); await caricaAlbero(); } }
  catch (e) { benvenuto(e.message); }
  finally { $('sf-win').disabled = false; $('sf-win').textContent = 'Finestra di Windows…'; }
};
$('b-vai').onclick = () => $('perc').value.trim() && apriRadice($('perc').value.trim());
$('perc').onkeydown = (e) => { if (e.key === 'Enter') $('b-vai').onclick(); };
$('b-cambia').onclick = () => benvenuto();
$('b-aggiorna').onclick = async () => {
  if (!STATO?.radice || inLettura) return;
  inLettura = true; ultimaLettura = 0;
  try { const prima = FILES.length; await caricaAlbero(true); avvisoStampa(`Elenco riletto: ${FILES.length.toLocaleString('it-IT')} file (${FILES.length - prima >= 0 ? '+' : ''}${FILES.length - prima}).`, false, 4000); }
  finally { inLettura = false; }
};

// 1.1.1: rilettura automatica dell'elenco (ogni 30 s con la finestra in primo piano e al ritorno sulla finestra)
const firma = (a) => a.cartelle.length + '|' + a.files.map((f) => f.join('\u0001')).join('\u0002');
let ultimaLettura = 0, inLettura = false;
async function rileggiSeCambiato() {
  if (!A || inLettura || document.hidden || Date.now() - ultimaLettura < 8000) return;
  if (A.secondi > 5) return;                                   // cartelle enormi: solo con il tasto
  inLettura = true;
  try {
    const n = await api('albero');
    if (firma(n) !== firma(A)) {
      const prima = new Map(FILES.map((f) => [f.rel, f.mtime]));
      await caricaAlbero(true, n);
      const nuovi = FILES.filter((f) => !prima.has(f.rel)).length, mod = FILES.filter((f) => prima.has(f.rel) && prima.get(f.rel) !== f.mtime).length;
      const tolti = [...prima.keys()].filter((r) => !FILES.some((f) => f.rel === r)).length;
      avvisoStampa(`Elenco aggiornato: ${nuovi} nuovi, ${mod} modificati, ${tolti} rimossi.`, false, 5000);
    }
  } catch { /* server chiuso: si riprova al giro successivo */ }
  finally { inLettura = false; ultimaLettura = Date.now(); }
}
setInterval(rileggiSeCambiato, 30000);
window.addEventListener('focus', rileggiSeCambiato);
document.addEventListener('visibilitychange', rileggiSeCambiato);

async function caricaAlbero(mantieni = false, gia = null) {
  $('benvenuto').style.display = 'none';
  if (!gia) {
    $('pie-stato').textContent = 'Lettura della cartella…';
    if (!mantieni) $('albero').innerHTML = '<div class="attesa" style="height:auto;padding:30px"><div class="rotella"></div>Lettura della cartella…</div>';
  }
  A = gia || await api('albero'); ultimaLettura = Date.now();
  document.title = A.nome + ' · Project Viewer';
  $('nome-prog').textContent = A.nome; $('perc-prog').textContent = A.radice; $('perc-prog').title = A.radice;
  FILES = A.files.map(([dir, nome, size, mtime]) => {
    const est = estDi(nome);
    return { rel: (dir ? dir + '/' : '') + nome, dir, nome, est, cat: EST2CAT[est] || 'ALTRO', size, mtime };
  });
  analizzaVersioni();
  DIRS = new Map();
  for (const d of A.cartelle) DIRS.set(d, { sub: [], files: [] });
  for (const d of A.cartelle) if (d) { const p = d.includes('/') ? d.slice(0, d.lastIndexOf('/')) : ''; DIRS.get(p)?.sub.push(d); }
  for (const f of FILES) DIRS.get(f.dir)?.files.push(f);
  for (const v of DIRS.values()) v.files.sort((a, b) => a.nome.localeCompare(b.nome, 'it', { numeric: true, sensitivity: 'base' }));
  if (!mantieni) {
    aperte.clear(); aperte.add('');
    const salvate = JSON.parse(localStorage.getItem('pv-aperte|' + A.radice) || 'null');
    if (salvate) salvate.forEach((d) => DIRS.has(d) && aperte.add(d));
  }
  $('pie-stato').textContent = `${FILES.length.toLocaleString('it-IT')} file · ${(A.cartelle.length - 1).toLocaleString('it-IT')} cartelle · letti in ${A.secondi.toString().replace('.', ',')} s` +
    (A.troncato ? ' · ATTENZIONE: elenco troncato (troppi file)' : '');
  if (!mantieni) { let c = ''; try { c = localStorage.getItem(chiaveCap()) || ''; } catch (e) { /* */ } capitolo = DIRS.has(c) ? c : ''; }
  else if (capitolo && !DIRS.has(capitolo)) capitolo = '';
  menuCapitoli(); chips(); disegnaAlbero();
}

// ------------------------------------------------------------------ filtri
const inCap = (d) => !capitolo || d === capitolo || d.startsWith(capitolo + '/');
function visibile(f) {
  if (capitolo && !inCap(f.dir)) return false;
  if (filtroCat !== 'TUTTI' && f.cat !== filtroCat) return false;
  if (soloUltime && !f.ultima) return false;
  return true;
}
function chips() {
  const n = { TUTTI: 0 };
  for (const f of FILES) { if (soloUltime && !f.ultima) continue; if (capitolo && !inCap(f.dir)) continue; n.TUTTI++; n[f.cat] = (n[f.cat] || 0) + 1; }
  const box = $('chips'); box.innerHTML = '';
  for (const c of ['TUTTI', ...Object.keys(CAT), 'ALTRO']) {
    if (c !== 'TUTTI' && !n[c]) continue;
    const b = el('button', { class: 'chip', 'aria-pressed': String(filtroCat === c), onclick: () => { filtroCat = c; chips(); disegnaAlbero(); } },
      c === 'TUTTI' ? 'Tutti' : c === 'ALTRO' ? 'Altro' : c, el('b', { text: (n[c] || 0).toLocaleString('it-IT') }));
    if (CAT[c] && filtroCat === c) b.style.background = b.style.borderColor = CAT[c].col;
    box.append(b);
  }
}
$('solo-ultime').onchange = (e) => { soloUltime = e.target.checked; localStorage.setItem('pv-ultime', soloUltime ? '1' : '0'); chips(); disegnaAlbero(); };
// 1.4: selezione di un solo capitolo (cartella): albero, conteggi e ricerca limitati a quella cartella
const chiaveCap = () => 'pv-capitolo|' + (A.radice || A.nome);
function impostaCapitolo(d) {
  capitolo = d && DIRS.has(d) ? d : '';
  try { localStorage.setItem(chiaveCap(), capitolo); } catch (e) { /* */ }
  if (capitolo) { aperte.add(capitolo); let p = capitolo; while (p.includes('/')) { p = p.slice(0, p.lastIndexOf('/')); aperte.add(p); } }
  menuCapitoli(); chips(); disegnaAlbero(); $('albero').scrollTop = 0;
}
function menuCapitoli() {
  const sel = $('capitolo'); if (!sel || !A) return;
  const tot = (d) => { let n = DIRS.get(d).files.length; for (const s of DIRS.get(d).sub) n += tot(s); return n; };
  const voci = [];
  const giu = (d, liv) => { for (const s of DIRS.get(d).sub) { voci.push([s, liv]); if (liv < 1) giu(s, liv + 1); } };
  giu('', 0);
  if (capitolo && !voci.some(([d]) => d === capitolo)) voci.push([capitolo, (capitolo.match(/\//g) || []).length]);
  sel.innerHTML = '';
  sel.append(el('option', { value: '', text: `Tutto il progetto (${FILES.length.toLocaleString('it-IT')} file)` }));
  for (const [d, liv] of voci) {
    const nome = liv > 1 ? d : d.slice(d.lastIndexOf('/') + 1);
    sel.append(el('option', { value: d, text: '    '.repeat(Math.min(liv, 1)) + (liv ? '└ ' : '') + nome + ` (${tot(d).toLocaleString('it-IT')})` }));
  }
  sel.value = capitolo;
  $('riga-cap').classList.toggle('attivo', !!capitolo);
}
$('capitolo').onchange = (e) => impostaCapitolo(e.target.value);
let tCerca = 0;
$('cerca').oninput = () => { clearTimeout(tCerca); tCerca = setTimeout(disegnaAlbero, 120); };
$('b-espandi').onclick = () => {
  if (aperte.size > 1) { aperte.clear(); aperte.add(''); } else for (const d of DIRS.keys()) aperte.add(d);
  salvaAperte(); disegnaAlbero();
};
const salvaAperte = () => A && localStorage.setItem('pv-aperte|' + A.radice, JSON.stringify([...aperte]));

// ------------------------------------------------------------------ albero
const conteggi = new Map();
function conta(d) {
  const v = DIRS.get(d); let n = v.files.filter(visibile).length;
  for (const s of v.sub) n += conta(s);
  conteggi.set(d, n); return n;
}
function iconaFile(f) {
  const c = CAT[f.cat]; return el('span', { class: 'ic', style: `background:${c ? c.col : '#9aa5ab'}`, text: (f.est || '?').slice(0, 4).toUpperCase() });
}
function rigaFile(f, livello, conPercorso = false, q = '') {
  const r = el('div', { class: 'nodo file' + (f.ultima ? '' : ' superato') + (selezionato === f.rel ? ' sel' : ''), role: 'treeitem', style: `--l:${livello}`, title: f.rel, 'data-rel': f.rel });
  const nm = el('span', { class: 'nm' });
  if (q) { const i = f.nome.toLowerCase().indexOf(q); nm.innerHTML = i >= 0 ? esc(f.nome.slice(0, i)) + '<mark>' + esc(f.nome.slice(i, i + q.length)) + '</mark>' + esc(f.nome.slice(i + q.length)) : esc(f.nome); }
  else nm.textContent = f.nome;
  if (conPercorso) nm.append(el('span', { class: 'ris-perc', text: f.dir || '(radice)' }));
  r.append(el('span', { class: 'fr' }), iconaFile(f), nm);
  if (f.chiave && (f.superati || !f.ultima)) r.append(el('span', { class: 'ver' + (f.ultima ? '' : ' vecchia'), title: f.ultima ? `Ultima versione (${f.superati} precedenti nella stessa cartella)` : `Superata da ${f.supDa.nome}`, text: (f.ultima ? '★ ' : '') + f.ver }));
  r.append(el('span', { class: 'dim', text: kB(f.size) }));
  r.onclick = () => apriFile(f);
  return r;
}
function disegnaAlbero() {
  if (!A) return;
  const box = $('albero'); const sc = box.scrollTop; box.innerHTML = '';
  const q = $('cerca').value.trim().toLowerCase();
  if (q) {                                                   // risultati piatti
    // 1.2: caratteri jolly * (qualsiasi sequenza) e ? (un carattere); piu' parole = tutte presenti nel percorso
    const parole = q.split(/\s+/);
    const prove = parole.map((p) => {
      if (!/[*?]/.test(p)) return (t) => t.includes(p);
      const re = new RegExp(p.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.'), 'i');
      return (t) => re.test(t);
    });
    const ris = FILES.filter((f) => visibile(f) && prove.every((pr) => pr(f.rel.toLowerCase())));
    ris.sort((a, b) => (b.ultima - a.ultima) || a.nome.localeCompare(b.nome, 'it', { numeric: true }));
    box.append(el('div', { class: 'vuoto', style: 'padding:6px 12px', text: `${ris.length.toLocaleString('it-IT')} file trovati${ris.length > 800 ? ' (mostrati i primi 800)' : ''}${/[*?]/.test(q) ? ' · jolly: * = qualsiasi sequenza, ? = un carattere' : ''}` }));
    const evid = (parole.find((p) => !/[*?]/.test(p)) || parole[0].split(/[*?]/).filter(Boolean).sort((a, b) => b.length - a.length)[0] || '');
    for (const f of ris.slice(0, 800)) box.append(rigaFile(f, 0, true, evid));
    return;
  }
  conteggi.clear(); conta(capitolo);
  const filtro = filtroCat !== 'TUTTI' || soloUltime;
  const tot = conteggi.get(capitolo);
  const auto = filtroCat !== 'TUTTI' && tot <= 300;          // con un filtro di tipo e pochi file: tutto aperto
  const frag = document.createDocumentFragment();
  if (filtro) {                                              // 1.1.1: avviso ben visibile quando un filtro nasconde file e cartelle
    const cosa = [filtroCat !== 'TUTTI' ? 'solo file ' + filtroCat : '', soloUltime ? 'solo ultime versioni' : ''].filter(Boolean).join(', ');
    frag.append(el('div', { class: 'avviso-filtro' }, el('span', { text: `Filtro attivo: ${cosa}. Le cartelle senza questi file sono nascoste.` }),
      el('button', { class: 'b', text: 'Mostra tutto', onclick: () => { filtroCat = 'TUTTI'; soloUltime = false; $('solo-ultime').checked = false; localStorage.setItem('pv-ultime', '0'); chips(); disegnaAlbero(); } })));
  }
  if (capitolo) {                                            // 1.4: capitolo selezionato
    const su = capitolo.includes('/') ? capitolo.slice(0, capitolo.lastIndexOf('/')) : '';
    frag.append(el('div', { class: 'avviso-capitolo' },
      el('span', { class: 'cart' }), el('span', { class: 'tc' }, el('small', { text: 'Solo il capitolo' }), el('b', { text: capitolo.replace(/\//g, ' › '), title: capitolo })),
      su ? el('button', { class: 'b', text: '↑ Su', title: 'Sali alla cartella ' + su, onclick: () => impostaCapitolo(su) }) : '',
      el('button', { class: 'b', text: 'Tutto il progetto', onclick: () => impostaCapitolo('') })));
  }
  const giu = (d, liv) => {
    const v = DIRS.get(d);
    for (const s of v.sub) {
      const n = conteggi.get(s); if (filtro && !n) continue;
      const aperta = auto || aperte.has(s);
      const nome = s.slice(s.lastIndexOf('/') + 1);
      const r = el('div', { class: 'nodo cartella' + (aperta ? ' aperta' : ''), role: 'treeitem', 'aria-expanded': String(aperta), style: `--l:${liv}`, title: s },
        el('span', { class: 'fr', text: '▶' }), el('span', { class: 'cart' }), el('span', { class: 'nm', text: nome }), el('span', { class: 'ct', text: n.toLocaleString('it-IT') }),
        el('button', { class: 'solo-cap', title: 'Mostra solo questo capitolo', 'aria-label': 'Mostra solo ' + nome, text: '◎', onclick: (e) => { e.stopPropagation(); impostaCapitolo(s); } }));
      r.onclick = () => { if (aperte.has(s)) aperte.delete(s); else aperte.add(s); salvaAperte(); disegnaAlbero(); };
      frag.append(r);
      if (aperta) giu(s, liv + 1);
    }
    for (const f of v.files) if (visibile(f)) frag.append(rigaFile(f, liv));
  };
  giu(capitolo, 0);
  if (!tot) frag.append(el('div', { class: 'vuoto', text: 'Nessun file con questi filtri.' }));
  box.append(frag); box.scrollTop = sc;
}

// ------------------------------------------------------------------ schede
function chiudiTutte() { for (const s of [...schede]) chiudi(s); }
function chiudi(s) {
  const i = schede.indexOf(s); if (i < 0) return;
  s.el.remove(); s.vista.remove(); schede.splice(i, 1); s.chiusura?.();
  if (attiva === s) { attiva = null; const altra = schede[Math.min(i, schede.length - 1)]; if (altra) attiva_(altra); else vuota(); }
}
function vuota() { $('vista-vuota').classList.add('attiva'); $('barra-file').style.display = 'none'; selezionato = null; marcaSel(); }
function marcaSel() { document.querySelectorAll('#albero .nodo.file').forEach((n) => n.classList.toggle('sel', n.dataset.rel === selezionato)); }
function attiva_(s) {
  for (const x of schede) { x.el.classList.toggle('attiva', x === s); x.vista.classList.toggle('attiva', x === s); }
  $('vista-vuota').classList.remove('attiva');
  attiva = s; selezionato = s.f.rel; marcaSel();
  const f = s.f;
  $('barra-file').style.display = 'flex';
  $('dett').innerHTML = `<b>${esc(f.nome)}</b> &nbsp; ${esc(f.dir || '(radice)')} · ${kB(f.size)} · ${data(f.mtime)}` +
    (f.chiave && !f.ultima ? ` · <span style="color:#8a6d00">superata da ${esc(f.supDa.nome)}</span>` : f.superati ? ` · <span style="color:#1f5c3f">ultima versione</span>` : '');
  $('dett').title = f.rel;
  const az = $('azioni-vista'); az.innerHTML = ''; for (const b of s.azioni) az.append(b);
}
function nuovaScheda(f) {
  if (schede.length >= 14) chiudi(schede.find((s) => s !== attiva));
  const s = { f, azioni: [], stampa: null };
  s.el = el('div', { class: 'scheda', role: 'tab', title: f.rel, onclick: () => attiva_(s), onauxclick: (e) => { if (e.button === 1) chiudi(s); } },
    iconaFile(f), el('span', { class: 'nm', text: f.nome }), el('button', { class: 'x', title: 'Chiudi', text: '×', onclick: (e) => { e.stopPropagation(); chiudi(s); } }));
  s.vista = el('div', { class: 'vista' });
  $('schede').append(s.el); $('viste').append(s.vista); schede.push(s);
  return s;
}
function gemello(f, est) {       // stesso nome, altra estensione, stessa cartella
  const b = f.rel.slice(0, f.rel.length - f.est.length);
  return FILES.find((g) => g.rel.toLowerCase() === (b + est).toLowerCase());
}
function bottone(testo, fn, titolo) { return el('button', { class: 'b', text: testo, title: titolo || '', onclick: fn }); }

function apriFile(f) {
  const s0 = schede.find((s) => s.f.rel === f.rel);
  if (s0) { attiva_(s0); return; }
  const s = nuovaScheda(f);
  const pdf = f.est !== 'pdf' && gemello(f, 'pdf');
  if (pdf) s.azioni.push(bottone('PDF gemello', () => apriFile(pdf), 'Apre il PDF con lo stesso nome nella stessa cartella'));
  attiva_(s);
  VISTE[viewerPer(f.est)](s, f, urlFile(f.rel)).catch((e) => errore(s, e));
  attiva_(s);
  $('schede').scrollLeft = 1e6;
}
function viewerPer(est) {
  if (est === 'pdf') return 'pdf';
  if (est === 'ifc') return 'ifc';
  if (est === 'dwg' || est === 'dxf') return 'cad';
  if (est === 'dgn') return 'dgn';
  if (['docx', 'docm', 'dotx'].includes(est)) return 'docx';
  if (['doc', 'dot', 'rtf', 'odt', 'ppt', 'pptx', 'pptm', 'pps', 'ppsx', 'odp'].includes(est)) return 'office';
  if (['xls', 'xlsx', 'xlsm', 'xlsb', 'ods', 'csv', 'tsv'].includes(est)) return 'foglio';
  if (['png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp', 'svg', 'ico'].includes(est)) return 'img';
  if (['htm', 'html'].includes(est)) return 'html';
  if (['mp4', 'webm', 'ogg', 'mov', 'mp3', 'wav', 'm4a'].includes(est)) return 'media';
  if (est === 'p7m') return 'p7m';
  if (CAT.TXT.est.split(' ').includes(est)) return 'testo';
  return 'altro';
}
function attesa(s, testo) { s.vista.innerHTML = ''; s.vista.append(el('div', { class: 'attesa' }, el('div', { class: 'rotella' }), el('div', { text: testo }))); }
function carta(s, titolo, html, conBottoni = true) {
  s.vista.innerHTML = '';
  const c = el('div', { class: 'carta' }, el('h3', { text: titolo }), el('div', { html }));
  if (conBottoni) c.append(el('div', { class: 'azioni' }, bottone('Apri con il programma predefinito', () => apriEsterno(s.f)), bottone('Mostra in cartella', () => esplora(s.f))));
  s.vista.append(c);
}
function errore(s, e) { console.error(e); carta(s, 'Impossibile visualizzare il file', esc(e.message || String(e))); }
const apriEsterno = (f) => api('apri', { p: f.rel });
const esplora = (f) => api('esplora', { p: f.rel });
$('b-apri').onclick = () => attiva && apriEsterno(attiva.f);
$('b-esplora').onclick = () => attiva && esplora(attiva.f);

// ------------------------------------------------------------------ stampa
function stampaHTML(titolo, html, css = '') {
  const fr = el('iframe', { style: 'position:fixed;right:0;bottom:0;width:0;height:0;border:0' });
  document.body.append(fr);
  const d = fr.contentDocument;
  d.open(); d.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(titolo)}</title><link rel="stylesheet" href="${location.origin}/app.css"><style>${css}</style></head><body>${html}</body></html>`); d.close();
  setTimeout(() => { fr.contentWindow.focus(); fr.contentWindow.print(); setTimeout(() => fr.remove(), 2000); }, 400);
}
function stampa() {
  if (!attiva) return;
  if (attiva.stampa) return attiva.stampa();
  window.print();
}
$('b-stampa').onclick = stampa;

// stampa con il gestore di stampa di Windows
let tAvviso = 0;
function avvisoStampa(t, errore = false, durata = 0) {
  const a = $('avviso-stampa'); a.textContent = t; a.classList.toggle('errore', errore); a.style.display = t ? 'block' : 'none';
  clearTimeout(tAvviso); if (durata) tAvviso = setTimeout(() => { a.style.display = 'none'; }, durata);
}
async function stampaWindows() {
  if (!attiva) return;
  if (!STATO.windows && !STATO.mac) return avvisoStampa('La stampa diretta è disponibile quando Project Viewer gira su Windows o su Mac.', true, 6000);
  const s = attiva, f = s.f, b = $('b-stampa-win');
  b.disabled = true;
  avvisoStampa(STATO.mac ? 'Il file si apre in Anteprima con la finestra Stampa del Mac: scegli stampante, copie e, in «Formato», carta e orientamento.'
    : 'Si apre la finestra Stampa di Windows (se non la vedi, è dietro al browser: controlla la barra delle applicazioni). Scegli stampante o plotter e, in Preferenze, formato e orientamento.');
  try {
    let r;
    if (s.immagine) {                                   // DWG, DXF, DGN, IFC: vista corrente in alta risoluzione
      const url = s.immagine();
      if (!url) throw new Error('Vista non ancora pronta.');
      const blob = await (await fetch(url)).blob();
      const resp = await fetch('/api/stampa_immagine?n=' + encodeURIComponent(f.nome), { method: 'POST', body: blob, headers: { 'Content-Type': 'image/png' } });
      r = await resp.json(); if (r.errore) throw new Error(r.errore);
    } else if (s.cache) {                               // documento estratto da un .p7m
      r = await api('stampa', { c: s.cache.split('/')[2], n: s.cacheNome || f.nome });
    } else {
      r = await api('stampa', { p: f.rel });
    }
    if (r.esito === 'ok') avvisoStampa(`Inviato alla stampante «${r.stampante}».`, false, 6000);
    else if (r.esito === 'dialogo') avvisoStampa('Finestra Stampa aperta in Anteprima.', false, 6000);
    else if (r.esito === 'aperto') avvisoStampa(`Aperto in ${r.programma}: premi ⌘P per stampare. (Per aprire direttamente la finestra Stampa, consenti al Terminale di controllare il computer in Impostazioni di Sistema → Privacy e sicurezza → Accessibilità.)`, false, 12000);
    else avvisoStampa('Stampa annullata.', false, 3000);
  } catch (e) { avvisoStampa(e.message, true, 12000); }
  finally { b.disabled = false; }
}
$('b-stampa-win').onclick = stampaWindows;
addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p' && attiva) { e.preventDefault(); if (e.shiftKey) stampaWindows(); else stampa(); }
  if (e.key === 'F5' && STATO?.radice) { e.preventDefault(); caricaAlbero(true); }
  if (e.ctrlKey && e.key.toLowerCase() === 'f' && document.activeElement?.tagName !== 'INPUT') { /* ricerca del browser */ }
});

// ------------------------------------------------------------------ visualizzatori
const VISTE = {
  async pdf(s, f, src) {
    const fr = el('iframe', { src: src + '#view=FitH', title: f.nome });
    s.vista.innerHTML = ''; s.vista.style.overflow = 'hidden'; s.vista.append(fr);
    s.stampa = () => { try { fr.contentWindow.print(); } catch (e) { window.open(src); } };
  },
  async ifc(s, f, src) {
    const fr = el('iframe', { src: 'ifc/index.html?f=' + encodeURIComponent(f.rel) + (src.startsWith('/cache/') ? '&u=' + encodeURIComponent(src) : ''), title: f.nome });
    s.vista.innerHTML = ''; s.vista.style.overflow = 'hidden'; s.vista.append(fr);
    s.stampa = () => fr.contentWindow.stampa?.();
    s.immagine = () => fr.contentWindow.immagineStampa?.(3);
  },
  async cad(s, f, src) {
    const fr = el('iframe', { src: 'cad/index.html?f=' + encodeURIComponent(f.rel) + (src.startsWith('/cache/') ? '&u=' + encodeURIComponent(src) : ''), title: f.nome });
    s.vista.innerHTML = ''; s.vista.style.overflow = 'hidden'; s.vista.append(fr);
    s.stampa = () => fr.contentWindow.stampa?.();
    s.immagine = () => fr.contentWindow.immagineStampa?.(3);
  },
  async dgn(s, f, src) {
    const r = await fetch(src, { headers: { Range: 'bytes=0-7' } });
    const b = new Uint8Array(await r.arrayBuffer());
    if (b[0] === 0xD0 && b[1] === 0xCF && b[2] === 0x11 && b[3] === 0xE0) {
      return carta(s, 'DGN versione 8 (MicroStation V8 / CONNECT)',
        'Il formato DGN V8 è proprietario di Bentley e non esistono lettori liberi: nessun programma gratuito lo converte in modo affidabile.' +
        '<div class="avviso">Per vederlo qui: chiedere a chi ha prodotto il file un export DWG, DXF o PDF (MicroStation: File → Esporta), ' +
        'oppure usare il visualizzatore gratuito di Bentley (iTwin/“Bentley View”) se installato.</div>');
    }
    if (!STATO.strumenti.ogr2ogr) {
      return carta(s, 'DGN versione 7 (formato ISFF)',
        'Questo DGN V7 si può leggere, ma serve GDAL (ogr2ogr), che sul PC non è stato trovato.' +
        '<div class="avviso">Installando QGIS (gratuito) Project Viewer lo troverà da solo al prossimo avvio e mostrerà il disegno, con i layer (livelli).</div>');
    }
    return VISTE.cad(s, f, src);
  },
  async docx(s, f, src) {
    attesa(s, 'Lettura del documento…');
    const buf = await (await fetch(src)).arrayBuffer();
    const fondo = el('div', { class: 'docx-sfondo' });
    s.vista.innerHTML = ''; s.vista.append(fondo);
    await docx.renderAsync(buf, fondo, null, { className: 'docx', inWrapper: true, ignoreWidth: false, ignoreHeight: false, breakPages: true,
      ignoreLastRenderedPageBreak: true, experimental: true, renderHeaders: true, renderFooters: true, renderFootnotes: true, renderEndnotes: true, useBase64URL: true });
    s.stampa = () => stampaHTML(f.nome, fondo.innerHTML, '@page{margin:0}body{margin:0}.docx-wrapper{background:none!important;padding:0!important}section.docx{box-shadow:none!important;margin:0!important;page-break-after:always}');
    if (STATO.strumenti.word || STATO.strumenti.soffice) {
      s.azioni.unshift(bottone('Impaginato Word (PDF)', () => VISTE.office(s, f, src), 'Converte con Microsoft Word una copia del file in PDF: impaginazione identica all\'originale, equazioni e campi compresi'));
      if (attiva === s) attiva_(s);
    }
  },
  async office(s, f) {
    const prog = /^(ppt|pps|odp)/.test(f.est) ? 'PowerPoint' : /^(xls|ods)/.test(f.est) ? 'Excel' : 'Word';
    attesa(s, `Conversione in PDF con ${prog} (su una copia temporanea; la prima volta può richiedere qualche secondo)…`);
    s.azioni = s.azioni.filter((b) => !/Impaginato|PDF \(Excel\)/.test(b.textContent)); if (attiva === s) attiva_(s);
    const r = await api('converti', { p: f.rel, a: 'pdf' });
    if (/\.docx$/i.test(r.url.split('/')[2] || '')) return VISTE.docx(s, f, r.url);   // Mac senza Office: DOC -> DOCX con textutil
    return VISTE.pdf(s, f, r.url);
  },
  async foglio(s, f, src) {
    attesa(s, 'Lettura del foglio di calcolo…');
    const buf = await (await fetch(src)).arrayBuffer();
    let wb;
    if (f.est === 'csv' || f.est === 'tsv') {
      const t = decodifica(new Uint8Array(buf)).replace(/^\ufeff/, '');
      wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(leggiCSV(t, f.est === 'tsv' ? '\t' : null)), f.est.toUpperCase());
    } else {
      wb = XLSX.read(buf, { type: 'array', cellDates: true, cellNF: true, cellStyles: false, sheetStubs: true, cellFormula: true });
      s.calcolate = ricalcola(wb);
    }
    const barra = el('div', { class: 'foglio-barra' });
    const corpo = el('div');
    s.vista.innerHTML = ''; s.vista.append(barra, corpo);
    const mostra = (nome) => {
      barra.querySelectorAll('.t').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.n === nome)));
      corpo.innerHTML = '';
      if (s.calcolate?.n) corpo.append(el('div', { class: 'avviso', style: 'margin:8px', html: s.calcolate.errore ? esc(s.calcolate.errore) :
        `Il file contiene <b>${s.calcolate.n.toLocaleString('it-IT')} formule senza risultato salvato</b> (scritto da un programma che non calcola, es. uno script Python): ` +
        `i valori in <span style="color:#0b57d0">blu</span> sono calcolati da Project Viewer. Per la verifica con Excel: <b>PDF (Excel)</b>.` }));
      corpo.append(tabella(wb.Sheets[nome])); s.vista.scrollTop = 0; s.foglio = nome;
    };
    for (const n of wb.SheetNames) {
      const vis = !(wb.Workbook?.Sheets?.find((x) => x.name === n)?.Hidden);
      barra.append(el('button', { class: 't', 'data-n': n, text: n + (vis ? '' : ' (nascosto)'), onclick: () => mostra(n) }));
    }
    mostra(wb.SheetNames.find((n) => !(wb.Workbook?.Sheets?.find((x) => x.name === n)?.Hidden)) || wb.SheetNames[0]);
    s.stampa = () => stampaHTML(f.nome + ' - ' + s.foglio, `<h3 style="font:600 14px Segoe UI;margin:0 0 6px">${esc(f.nome)} — ${esc(s.foglio)}</h3>` + corpo.innerHTML,
      '@page{size:landscape;margin:10mm}table.xl th{position:static}table.xl td,table.xl th{max-width:none;white-space:normal}');
    if (!['csv', 'tsv'].includes(f.est) && (STATO.strumenti.excel || STATO.strumenti.soffice)) {
      s.azioni.unshift(bottone('PDF (Excel)', () => VISTE.office(s, f), 'Converte con Excel una copia del file in PDF con le impostazioni di stampa del foglio'));
      if (attiva === s) attiva_(s);
    }
  },
  async img(s, f, src) {
    const box = el('div', { class: 'img-box' }); const img = el('img', { src, alt: f.nome, draggable: 'false' });
    box.append(img); s.vista.innerHTML = ''; s.vista.style.overflow = 'hidden'; s.vista.append(box);
    let k = 1, x = 0, y = 0;
    const applica = () => { img.style.transform = `translate(${x}px,${y}px) scale(${k})`; };
    const adatta = () => { const W = box.clientWidth, H = box.clientHeight, w = img.naturalWidth || 800, h = img.naturalHeight || 600;
      k = Math.min(W / w, H / h, 1) * 0.98; x = (W - w * k) / 2; y = (H - h * k) / 2; applica(); };
    img.onload = adatta;
    box.onwheel = (e) => { e.preventDefault(); const r = box.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
      const k2 = Math.min(40, Math.max(0.02, k * (e.deltaY < 0 ? 1.15 : 1 / 1.15))); x = px - (px - x) * k2 / k; y = py - (py - y) * k2 / k; k = k2; applica(); };
    let tr = null;
    box.onpointerdown = (e) => { tr = [e.clientX - x, e.clientY - y]; box.setPointerCapture(e.pointerId); box.style.cursor = 'grabbing'; };
    box.onpointermove = (e) => { if (tr) { x = e.clientX - tr[0]; y = e.clientY - tr[1]; applica(); } };
    box.onpointerup = () => { tr = null; box.style.cursor = ''; };
    box.ondblclick = adatta;
    s.azioni.push(bottone('Adatta', adatta, 'Adatta alla finestra (doppio clic)'), bottone('1:1', () => { k = 1; x = 10; y = 10; applica(); }, 'Dimensione reale'));
    s.stampa = () => stampaHTML(f.nome, `<img src="${location.origin + src}" style="max-width:100%;max-height:98vh;display:block;margin:auto">`, '@page{margin:8mm}');
  },
  async html(s, f, src) {
    const fr = el('iframe', { src, sandbox: '', title: f.nome });
    s.vista.innerHTML = ''; s.vista.style.overflow = 'hidden'; s.vista.append(fr);
    s.azioni.push(bottone('Sorgente', () => { s.azioni = s.azioni.filter((b) => b.textContent !== 'Sorgente'); VISTE.testo(s, f, src); }));
  },
  async media(s, f, src) {
    const v = /^(mp3|wav|m4a)$/.test(f.est) ? el('audio', { src, controls: '' }) : el('video', { src, controls: '', style: 'max-width:100%;max-height:100%' });
    s.vista.innerHTML = ''; s.vista.append(el('div', { class: 'attesa' }, v));
  },
  async testo(s, f, src) {
    attesa(s, 'Lettura…');
    const MAX = 4 << 20;
    const r = await fetch(src, f.size > MAX ? { headers: { Range: `bytes=0-${MAX - 1}` } } : {});
    const t = decodifica(new Uint8Array(await r.arrayBuffer()));
    const pre = el('pre', { class: 'testo' });
    const righe = t.replace(/\r*\n|\r/g, '\n').split('\n');
    const frag = document.createDocumentFragment();
    for (const r of righe) frag.append(el('span', { text: r || ' ' }));
    pre.append(frag);
    s.vista.innerHTML = '';
    if (f.size > MAX) s.vista.append(el('div', { class: 'avviso', text: `File grande (${kB(f.size)}): mostrati i primi 4 MB.` }));
    s.vista.append(pre);
    s.azioni.push(bottone('A capo', (e) => { const a = pre.classList.toggle('a-capo'); e.target.setAttribute('aria-pressed', String(a)); }, 'Manda a capo le righe lunghe'));
    if (attiva === s) attiva_(s);
    s.stampa = () => stampaHTML(f.nome, `<div style="font:600 12px Segoe UI;margin-bottom:6px">${esc(f.rel)}</div>` + pre.outerHTML, '@page{margin:10mm}.testo{white-space:pre-wrap;font-size:10px}');
  },
  async p7m(s, f) {
    attesa(s, 'Estrazione del documento firmato (CAdES .p7m)…');
    const r = await api('p7m', { p: f.rel });
    const interno = { ...f, nome: r.nome, est: estDi(r.nome) };
    s.cache = r.url; s.cacheNome = r.nome;
    s.azioni.push(el('span', { class: 'ver', style: 'align-self:center;font:600 11px Segoe UI;color:#00695c', text: `Firmato: ${r.firmatari || 'firma digitale CAdES'}` }));
    if (attiva === s) attiva_(s);
    return VISTE[viewerPer(interno.est)](s, interno, r.url);
  },
  async altro(s, f) {
    const sp = { zip: 'Archivio compresso: aprirlo con il programma del PC (es. WinRAR).', rar: 'Archivio compresso: aprirlo con WinRAR.', xpwe: '' }[f.est] || '';
    carta(s, 'Formato senza anteprima', `<b>${esc(f.nome)}</b><br>Tipo .${esc(f.est || '?')} · ${kB(f.size)} · ${data(f.mtime)}<br>${sp || 'Questo formato non ha un visualizzatore interno.'}` +
      (f.est === 'tif' || f.est === 'tiff' ? '<div class="avviso">Le immagini TIFF non sono supportate dai browser: usare “Apri con il programma predefinito”.</div>' : ''));
  },
};
VISTE.img = VISTE.img;

function decodifica(b) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (e) { return new TextDecoder('windows-1252').decode(b); }
}
// numeri all'italiana: 1.234,56
function italiano(t) { return t.replace(/[.,]/g, (c) => (c === '.' ? ',' : '.')); }
function testoCella(cell) {
  if (cell.v instanceof Date) return cell.w || cell.v.toLocaleDateString('it-IT');
  if (cell.t === 'n') {
    let w = cell.w;
    if (w == null) { try { w = XLSX.SSF.format(cell.z || 'General', cell.v); } catch (e) { w = String(cell.v); } }
    return italiano(w);
  }
  if (cell.t === 'e') return cell.w || '#ERRORE';
  return cell.w != null ? cell.w : String(cell.v ?? '');
}
// formule senza risultato salvato (file scritti da openpyxl & simili): calcolo con HyperFormula (GPL-3.0), tutto locale
function ricalcola(wb) {
  let n = 0;
  for (const nm of wb.SheetNames) { const ws = wb.Sheets[nm]; for (const k in ws) if (k[0] !== '!' && ws[k].f && (ws[k].t === 'z' || ws[k].v == null || ws[k].v === '')) n++; }
  if (!n) return null;
  if (typeof HyperFormula === 'undefined') return { n, errore: 'Motore di calcolo non disponibile.' };
  try {
    const fogli = {};
    for (const nm of wb.SheetNames) {
      const ws = wb.Sheets[nm]; if (!ws['!ref']) { fogli[nm] = [[]]; continue; }
      const R = XLSX.utils.decode_range(ws['!ref']); const a = [];
      for (let r = 0; r <= R.e.r; r++) { const riga = []; for (let c = 0; c <= R.e.c; c++) { const x = ws[XLSX.utils.encode_cell({ r, c })];
        riga.push(!x ? null : x.f ? '=' + x.f : x.v instanceof Date ? x.v.toISOString().slice(0, 10) : x.t === 'z' ? null : x.v); } a.push(riga); }
      fogli[nm] = a;
    }
    const hf = HyperFormula.buildFromSheets(fogli, { licenseKey: 'gpl-v3', useArrayArithmetic: true });
    for (const nm of wb.SheetNames) {
      const ws = wb.Sheets[nm], id = hf.getSheetId(nm);
      for (const k in ws) {
        if (k[0] === '!') continue; const x = ws[k];
        if (!x.f || !(x.t === 'z' || x.v == null || x.v === '')) continue;
        const { r, c } = XLSX.utils.decode_cell(k); const v = hf.getCellValue({ sheet: id, row: r, col: c });
        x.calc = true; delete x.w;
        if (typeof v === 'number') { x.t = 'n'; x.v = v; }
        else if (typeof v === 'boolean') { x.t = 'b'; x.v = v; x.w = v ? 'VERO' : 'FALSO'; }
        else if (v && typeof v === 'object') { x.t = 'e'; x.w = v.value; }
        else { x.t = 's'; x.v = v ?? ''; x.w = String(v ?? ''); }
      }
    }
    hf.destroy();
    return { n };
  } catch (e) { console.error(e); return { n, errore: 'Calcolo delle formule non riuscito: ' + e.message }; }
}
function leggiCSV(t, sep) {
  if (!sep) {
    const prime = t.split(/\r?\n/).slice(0, 20).join('\n');
    const n = (c) => prime.split(c).length;
    sep = n('\t') > n(';') && n('\t') > n(',') ? '\t' : n(';') >= n(',') && n(';') > 1 ? ';' : ',';
  }
  const righe = []; let riga = [], campo = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { campo += '"'; i++; } else q = false; } else campo += c; continue; }
    if (c === '"') q = true;
    else if (c === sep) { riga.push(campo); campo = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; riga.push(campo); righe.push(riga); riga = []; campo = ''; }
    else campo += c;
  }
  if (campo || riga.length) { riga.push(campo); righe.push(riga); }
  return righe;
}
function tabella(ws) {
  const t = el('table', { class: 'xl' });
  if (!ws || !ws['!ref']) { t.append(el('tr', {}, el('td', { text: 'Foglio vuoto' }))); return t; }
  const R = XLSX.utils.decode_range(ws['!ref']);
  const maxR = Math.min(R.e.r, R.s.r + 4999), maxC = Math.min(R.e.c, R.s.c + 199);
  const salta = new Set(), span = new Map(); let senzaValore = 0;
  for (const m of ws['!merges'] || []) {
    span.set(m.s.r + ',' + m.s.c, [m.e.r - m.s.r + 1, m.e.c - m.s.c + 1]);
    for (let r = m.s.r; r <= m.e.r; r++) for (let c = m.s.c; c <= m.e.c; c++) if (r !== m.s.r || c !== m.s.c) salta.add(r + ',' + c);
  }
  const testa = el('tr', {}, el('th', { class: 'rig' }));
  const larg = ws['!cols'] || [];
  for (let c = R.s.c; c <= maxC; c++) testa.append(el('th', { text: XLSX.utils.encode_col(c), style: larg[c]?.wpx ? `min-width:${Math.min(400, larg[c].wpx)}px` : '' }));
  const frag = document.createDocumentFragment(); frag.append(testa);
  for (let r = R.s.r; r <= maxR; r++) {
    const tr = el('tr', {}, el('th', { class: 'rig', text: r + 1 }));
    for (let c = R.s.c; c <= maxC; c++) {
      const k = r + ',' + c; if (salta.has(k)) continue;
      const cell = ws[XLSX.utils.encode_cell({ r, c })];
      const td = document.createElement('td');
      if (cell) {
        if (cell.t === 'z' && cell.f) { td.textContent = '=' + cell.f; td.className = 'formula'; senzaValore++; }
        else td.textContent = testoCella(cell);
        if (cell.calc) td.classList.add('calc');
        if (cell.t === 'n' || (typeof cell.v === 'string' && /^\s*[-+]?[\d.]+(,\d+)?\s*%?$/.test(cell.v))) td.className = td.className || 'num';
        if (cell.f) td.title = '=' + cell.f + (cell.calc ? '  (valore calcolato da Project Viewer)' : '');
      }
      const sp = span.get(k); if (sp) { if (sp[0] > 1) td.rowSpan = sp[0]; if (sp[1] > 1) td.colSpan = sp[1]; }
      tr.append(td);
    }
    frag.append(tr);
  }
  t.append(frag);
  if (senzaValore) {
    const w = el('div');
    w.append(el('div', { class: 'avviso', html: `<b>${senzaValore} formule senza risultato salvato</b> (il file è stato scritto da un programma che non esegue i calcoli, es. uno script Python). ` +
      'Sono mostrate in grigio come formule; per vedere importi e totali calcolati usare <b>PDF (Excel)</b>, che li fa ricalcolare da Excel su una copia.' }), t);
    return w;
  }
  if (maxR < R.e.r || maxC < R.e.c) {
    const w = el('div'); w.append(el('div', { class: 'avviso', text: `Foglio molto grande: mostrate ${maxR - R.s.r + 1} righe e ${maxC - R.s.c + 1} colonne. Per vederlo tutto usare “PDF (Excel)” o “Apri con programma”.` }), t); return w;
  }
  return t;
}

// ------------------------------------------------------------------ pannello ridimensionabile
(() => {
  const m = $('maniglia'); let x0 = null, w0 = 0;
  m.onpointerdown = (e) => { x0 = e.clientX; w0 = $('lato').getBoundingClientRect().width; m.setPointerCapture(e.pointerId); };
  m.onpointermove = (e) => { if (x0 == null) return; const w = Math.max(240, Math.min(innerWidth * 0.6, w0 + e.clientX - x0)) + 'px';
    document.documentElement.style.setProperty('--lato', w); };
  m.onpointerup = () => { if (x0 != null) localStorage.setItem('pv-lato', getComputedStyle(document.documentElement).getPropertyValue('--lato')); x0 = null; };
})();

avvio().catch((e) => { $('pie-stato').textContent = 'Errore: ' + e.message; });

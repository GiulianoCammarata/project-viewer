// 2.1 (14/12/2026): ultime versioni per data, apertura multipla e confronto (cartelle e contenuto PDF/Word/Excel), Σ Riassunto, ⚙ Configurazione, manuale (? e F1).
// PROJECT VIEWER (app web per tablet, telefono e computer) - interfaccia principale - versione 2.0.0 (14/12/2026)
// 2.0: app web autonoma (GitHub Pages), installabile sulla schermata Home e utilizzabile offline.
// 1.2: anche per Android (telefono e tablet, Chrome o app Claude): testi e istruzioni Android, impaginazione per telefono
//      (elenco a tutto schermo, si chiude aprendo un file), pizzico a due dita sui PDF anche fuori da Safari.
// 1.1: menu "Capitolo" e pulsante ◎ sulle cartelle per vedere un solo capitolo (albero, conteggi e ricerca limitati).
// Derivata da Project Viewer 1.1.1 per Windows: stessa interfaccia e stessi visualizzatori; i file vengono dall'app File
// dell'iPad (ZIP, cartella o file singoli, vedi fonte.js), il PDF è disegnato con pdf.js, la stampa passa dal foglio di
// condivisione dell'iPad (Stampa/AirPrint, AirDrop, Salva in File). DOC/PPT vecchi e DGN non sono convertibili sull'iPad.
// Albero della cartella di progetto, schede, visualizzatori per tipo di file. Sola lettura.
'use strict';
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
let A = null;                // albero corrente
let FILES = [];              // {rel, dir, nome, est, cat, size, mtime, chiave, ver, verOrd, ultima}
let DIRS = new Map();        // dir -> {sub:[dir], files:[f]}
const aperte = new Set(['']);
let capitolo = '';           // 1.4: capitolo (cartella) selezionato, '' = tutto il progetto
let filtroCat = 'TUTTI', soloUltime = (() => { try { return localStorage.getItem('pv-ultime') === '1'; } catch (e) { return false; } })();
// 2.1: impostazioni della finestra ⚙ Configurazione (config.js), salvate solo su questo dispositivo
const CFG = (() => { try { return JSON.parse(localStorage.getItem('pv-config') || '{}') || {}; } catch (e) { return {}; } })();
const cfgNascosto = (cat) => Array.isArray(CFG.nascondi) && CFG.nascondi.includes(cat);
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
    if (!m) { f.chiave = null; f.chiaveData = chiaveData(f, base); continue; }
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
  // 2.1: file senza revNN -> criterio generico: stesso nome a meno di date, copie e parole come old/finale,
  // stessa cartella e stesso tipo: l'ultima versione e' quella con la data di modifica piu' recente.
  const perData = new Map();
  if (CFG.perData !== false) for (const f of FILES) if (f.chiaveData) { if (!perData.has(f.chiaveData)) perData.set(f.chiaveData, []); perData.get(f.chiaveData).push(f); }
  for (const g of perData.values()) {
    if (g.length < 2) continue;
    g.sort((a, b) => b.mtime - a.mtime);
    for (const f of g) { f.chiave = f.chiaveData; f.perData = true; f.ver = giorno(f.mtime); }
    g[0].superati = g.length - 1;
    for (const f of g.slice(1)) { f.ultima = false; f.supDa = g[0]; }
  }
}
const giorno = (t) => new Date(t * 1000).toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: '2-digit' });
function chiaveData(f, base) {   // nome "ripulito": senza date, ore, (1), - Copia, old, def, finale, bozza...
  let s = base.toLowerCase()
    .replace(/(19|20)\d\d[-_. ]?[01]\d[-_. ]?[0-3]\d([-_. t]?[0-2]\d[-_.:h]?[0-5]\d([-_.:m]?[0-5]\d)?)?/g, ' ')
    .replace(/\b[0-3]?\d[-_.][01]?\d[-_.](19|20)?\d\d\b/g, ' ')
    .replace(/\(\d{1,3}\)|\[\d{1,3}\]/g, ' ')
    .replace(/\b(copia|copy|kopie|copie|old|vecchio|vecchia|new|nuovo|nuova|def|definitivo|definitiva|final|finale|ultimo|ultima|bozza|draft|agg|aggiornato|aggiornata|updated)\b/g, ' ')
    .replace(/[\s_\-.]+/g, ' ').trim();
  return s ? f.dir + '|' + s + '|' + f.est + '|d' : null;
}

// ------------------------------------------------------------------ avvio
let STATO_ = { versione: '2.1.0 web', data: '14/12/2026' };
// 1.2: dispositivo (testi e istruzioni). SUL = "sull'iPad" / "sul dispositivo Android"
const ANDROID = /Android/i.test(navigator.userAgent);
const SUL = 'sul dispositivo', DALL = 'dal dispositivo';
const TELEFONO = () => matchMedia('(max-width: 700px)').matches;
function adattaAndroid() {
  document.documentElement.classList.toggle('android', ANDROID);
  if (!ANDROID) return;
  $('b-stampa').title = 'Salva o condivide il file (Android: Download, Drive, Gmail, Stampa dal visualizzatore PDF…)';
}
async function avvio() {
  adattaAndroid();
  $('pie-ver').textContent = `Project Viewer ${STATO_.versione} · ${STATO_.data}`;
  $('pie-strumenti').textContent = 'PDF · IFC · DWG/DXF · DOCX · XLSX · P7M';
  $('solo-ultime').checked = soloUltime;
  try { const lato = localStorage.getItem('pv-lato'); if (lato) document.documentElement.style.setProperty('--lato', lato); } catch (e) { /* */ }
  benvenuto();
}
function benvenuto(errore) {
  $('benvenuto').style.display = 'block';
  $('err-perc').style.display = errore ? 'block' : 'none'; $('err-perc').textContent = errore || '';
  $('b-torna').style.display = A ? '' : 'none';
  $('b-cartella').style.display = 'webkitdirectory' in document.createElement('input') ? '' : 'none';
  $('formati').innerHTML = Object.entries(CAT).filter(([c]) => c !== 'ZIP').map(([c, v]) =>
    `<span><i class="ic" style="background:${v.col};color:#fff;font:700 9px/16px system-ui;width:30px;text-align:center;border-radius:3px;font-style:normal">${c}</i>${v.est.split(' ').slice(0, 5).join(', ')}</span>`).join('');
}
async function apriDa(fn, etichetta) {
  $('err-perc').style.display = 'none';
  $('pie-stato').textContent = etichetta;
  $('benvenuto').querySelectorAll('button').forEach((b) => { b.disabled = true; });
  try { await fn(); chiudiTutte(); await caricaAlbero(); }
  catch (e) { console.error(e); benvenuto(e.message || String(e)); }
  finally { $('benvenuto').querySelectorAll('button').forEach((b) => { b.disabled = false; }); }
}
$('in-zip').onchange = (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) apriDa(() => apriZip(f), 'Lettura dell\'indice dello ZIP…'); };
$('in-cartella').onchange = (e) => { const l = [...e.target.files]; e.target.value = ''; if (l.length) apriDa(async () => apriElenco(l), 'Lettura della cartella…'); };
$('in-file').onchange = (e) => {
  const l = [...e.target.files]; e.target.value = '';
  if (l.length === 1 && /\.zip$/i.test(l[0].name)) return apriDa(() => apriZip(l[0]), 'Lettura dell\'indice dello ZIP…');
  if (l.length) apriDa(async () => apriElenco(l), 'Lettura dei file…');
};
$('b-zip').onclick = () => $('in-zip').click();
$('b-cartella').onclick = () => $('in-cartella').click();
$('b-file').onclick = () => $('in-file').click();
$('b-cambia').onclick = () => benvenuto();
$('b-lato').onclick = () => document.body.classList.toggle('senza-lato');
addEventListener('resize', () => { if (!TELEFONO()) return; if (!attiva) document.body.classList.remove('senza-lato'); });
// trascinamento dall'app File (Split View) o dal Finder
addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', (e) => {
  e.preventDefault(); const l = [...(e.dataTransfer?.files || [])]; if (!l.length) return;
  if (l.length === 1 && /\.zip$/i.test(l[0].name)) apriDa(() => apriZip(l[0]), 'Lettura dell\'indice dello ZIP…');
  else apriDa(async () => apriElenco(l), 'Lettura dei file…');
});

async function caricaAlbero(mantieni = false) {
  $('benvenuto').style.display = 'none';
  A = costruisciAlbero();
  document.title = A.nome + ' · Project Viewer';
  $('nome-prog').textContent = A.nome; $('perc-prog').textContent = A.radice; $('perc-prog').title = A.radice;
  FILES = A.files.map(([dir, nome, size, mtime]) => {
    const est = estDi(nome);
    return { rel: (dir ? dir + '/' : '') + nome, dir, nome, est, cat: EST2CAT[est] || 'ALTRO', size, mtime };
  }).filter((f) => !cfgNascosto(f.cat));
  analizzaVersioni();
  DIRS = new Map();
  for (const d of A.cartelle) DIRS.set(d, { sub: [], files: [] });
  for (const d of A.cartelle) if (d) { const p = d.includes('/') ? d.slice(0, d.lastIndexOf('/')) : ''; DIRS.get(p)?.sub.push(d); }
  for (const f of FILES) DIRS.get(f.dir)?.files.push(f);
  for (const v of DIRS.values()) v.files.sort((a, b) => a.nome.localeCompare(b.nome, 'it', { numeric: true, sensitivity: 'base' }));
  if (!mantieni) {
    aperte.clear(); aperte.add('');
    let salvate = null; try { salvate = JSON.parse(localStorage.getItem('pv-aperte|' + A.nome) || 'null'); } catch (e) { /* */ }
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
$('solo-ultime').onchange = (e) => { soloUltime = e.target.checked; try { localStorage.setItem('pv-ultime', soloUltime ? '1' : '0'); } catch (e) { /* */ } chips(); disegnaAlbero(); };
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
const salvaAperte = () => { try { A && localStorage.setItem('pv-aperte|' + A.nome, JSON.stringify([...aperte])); } catch (e) { /* */ } };

// ------------------------------------------------------------------ albero
const conteggi = new Map();
function conta(d) {
  const v = DIRS.get(d); let n = v.files.filter(visibile).length;
  for (const s of v.sub) n += conta(s);
  conteggi.set(d, n); return n;
}
// 2.3: DXF/DWG 3D riconosciuti dal nome («3D» come parola: …_3D.dxf, Nube_3D_…): badge arancione e apertura nella vista 3D
const E3D = /(^|[^A-Za-z0-9])3D([^A-Za-z]|$)/i;
const is3D = (f) => (f.est === 'dxf' || f.est === 'dwg') && E3D.test(f.nome);
function iconaFile(f) {
  if (is3D(f)) return el('span', { class: 'ic ic3d', title: 'Disegno 3D: si apre in assonometria con orbita 3D', text: f.est.toUpperCase() + ' 3D' });
  const c = CAT[f.cat]; return el('span', { class: 'ic', style: `background:${c ? c.col : '#9aa5ab'}`, text: (f.est || '?').slice(0, 4).toUpperCase() });
}
function rigaFile(f, livello, conPercorso = false, q = '') {
  const r = el('div', { class: 'nodo file' + (f.ultima ? '' : ' superato') + (selezionato === f.rel ? ' sel' : ''), role: 'treeitem', style: `--l:${livello}`, title: f.rel, 'data-rel': f.rel });
  const nm = el('span', { class: 'nm' });
  if (q) { const i = f.nome.toLowerCase().indexOf(q); nm.innerHTML = i >= 0 ? esc(f.nome.slice(0, i)) + '<mark>' + esc(f.nome.slice(i, i + q.length)) + '</mark>' + esc(f.nome.slice(i + q.length)) : esc(f.nome); }
  else nm.textContent = f.nome;
  if (conPercorso) nm.append(el('span', { class: 'ris-perc', text: f.dir || '(radice)' }));
  r.append(el('span', { class: 'fr' }), iconaFile(f), nm);
  if (f.chiave && (f.superati || !f.ultima)) r.append(el('span', { class: 'ver' + (f.ultima ? '' : ' vecchia'), title: (f.ultima ? `Ultima versione (${f.superati} precedenti nella stessa cartella)` : `Superata da ${f.supDa.nome}`) + (f.perData ? ' · criterio: data di modifica più recente (nome senza revisione)' : ''), text: (f.ultima ? '★ ' : '') + f.ver }));
  r.append(el('span', { class: 'dim', text: kB(f.size) }));
  r.onclick = () => apriFile(f);
  return r;
}
function disegnaAlbero() {
  if (!A) return;
  const box = $('albero'); const sc = box.scrollTop; box.innerHTML = '';
  const q = $('cerca').value.trim().toLowerCase();
  if (q) {                                                   // risultati piatti
    const parole = q.split(/\s+/);
    // caratteri jolly * (qualsiasi sequenza) e ? (un carattere); piu' parole = tutte presenti nel percorso
    const prove = parole.map((p) => {
      if (!/[*?]/.test(p)) return (t) => t.includes(p);
      const re = new RegExp(p.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.'), 'i');
      return (t) => re.test(t);
    });
    const ris = FILES.filter((f) => visibile(f) && prove.every((pr) => pr(f.rel.toLowerCase())));
    ris.sort((a, b) => (b.ultima - a.ultima) || a.nome.localeCompare(b.nome, 'it', { numeric: true }));
    box.append(el('div', { class: 'vuoto', style: 'padding:6px 12px', text: `${ris.length.toLocaleString('it-IT')} file trovati${ris.length > 800 ? ' (mostrati i primi 800)' : ''}` }));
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
      el('button', { class: 'b', text: 'Mostra tutto', onclick: () => { filtroCat = 'TUTTI'; soloUltime = false; $('solo-ultime').checked = false; try { localStorage.setItem('pv-ultime', '0'); } catch (e) { /* */ } chips(); disegnaAlbero(); } })));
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
        el('button', { class: 'solo-cap', title: 'Mostra solo questo capitolo', 'aria-label': 'Mostra solo ' + nome, text: '◎', onclick: (e) => { e.stopPropagation(); impostaCapitolo(s); } }),
        el('button', { class: 'solo-cap conf-cap' + (confrontoA === s ? ' scelta' : ''), title: confrontoA === s ? 'Cartella A del confronto (clic per annullare)' : confrontoA ? 'Confronta con la cartella A' : 'Confronta questa cartella con un\'altra', 'aria-label': 'Confronta ' + nome, text: '⇄', onclick: (e) => { e.stopPropagation(); confrontaCartella(s); } }));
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
  s.el.remove(); s.box.remove(); schede.splice(i, 1); s.chiusura?.(); disponi();
  if (attiva === s) { attiva = null; const altra = schede[Math.min(i, schede.length - 1)]; if (altra) attiva_(altra); else vuota(); }
}
function vuota() { if (TELEFONO()) document.body.classList.remove('senza-lato'); $('vista-vuota').classList.add('attiva'); $('barra-file').style.display = 'none'; selezionato = null; marcaSel(); }
function marcaSel() { document.querySelectorAll('#albero .nodo.file').forEach((n) => n.classList.toggle('sel', n.dataset.rel === selezionato)); }
function attiva_(s) {
  for (const x of schede) { x.el.classList.toggle('attiva', x === s); x.box.classList.toggle('attiva', x === s); }
  if (modoViste === 'lib') s.box.style.zIndex = ++zTop;
  $('vista-vuota').classList.remove('attiva');
  attiva = s; selezionato = s.f.rel; marcaSel();
  const f = s.f;
  $('barra-file').style.display = 'flex';
  for (const id of ['b-stampa-win', 'b-esplora', 'b-apri']) { const b = $(id); if (b) b.classList.toggle('nascosto-virt', !!f.virtuale); }
  if (f.virtuale) { $('dett').innerHTML = `<b>${esc(f.nome)}</b>`; $('dett').title = f.rel; const az = $('azioni-vista'); az.innerHTML = ''; for (const b of s.azioni) az.append(b); return; }
  $('dett').innerHTML = `<b>${esc(f.nome)}</b> &nbsp; ${esc(f.dir || '(radice)')} · ${kB(f.size)} · ${data(f.mtime)}` +
    (f.chiave && !f.ultima ? ` · <span style="color:#8a6d00">superata da ${esc(f.supDa.nome)}</span>` : f.superati ? ` · <span style="color:#1f5c3f">ultima versione</span>` : '');
  $('dett').title = f.rel;
  const az = $('azioni-vista'); az.innerHTML = ''; for (const b of s.azioni) az.append(b);
  $('b-vista').style.display = s.immagine ? '' : 'none';
}
function nuovaScheda(f) {
  if (schede.length >= 14) chiudi(schede.find((s) => s !== attiva));
  const s = { f, azioni: [], stampa: null };
  s.el = el('div', { class: 'scheda', role: 'tab', title: f.rel, onclick: () => attiva_(s), onauxclick: (e) => { if (e.button === 1) chiudi(s); } },
    iconaFile(f), el('span', { class: 'nm', text: f.nome }), el('button', { class: 'x', title: 'Chiudi', text: '×', onclick: (e) => { e.stopPropagation(); chiudi(s); } }));
  s.vista = el('div', { class: 'vista' });
  // 2.1: ogni vista sta in un riquadro con barra del titolo (visibile solo nei modi Affiancati e Finestre libere)
  s.box = el('div', { class: 'vbox', onpointerdown: () => { if (attiva !== s) attiva_(s); } },
    el('div', { class: 'vtit', title: f.rel, onpointerdown: (e) => trascina(e, s) }, iconaFile(f), el('span', { class: 'nm', text: f.nome }, f.dir ? el('small', { text: '  ' + f.dir }) : null),
      el('button', { class: 'x', title: 'Chiudi', text: '×', onpointerdown: (e) => e.stopPropagation(), onclick: (e) => { e.stopPropagation(); chiudi(s); } })),
    s.vista);
  $('schede').append(s.el); $('viste').append(s.box); schede.push(s); disponi();
  return s;
}
// ------------------------------------------------------------------ 2.1 confronto: più file insieme
// Modi: 'una' = un file alla volta (schede), 'aff' = tutti i file aperti affiancati, 'lib' = finestre libere.
let modoViste = localStorage.getItem('pv-disposizione') || 'una', zTop = 10, nLib = 0;
function disponi() {
  const v = $('viste'), n = schede.length, m = n ? modoViste : 'una';
  v.classList.toggle('aff', m === 'aff'); v.classList.toggle('lib', m === 'lib');
  v.style.setProperty('--col', n <= 3 ? Math.max(1, n) : n === 4 ? 2 : n <= 9 ? 3 : 4);
  for (const s of schede) {
    if (m === 'lib') {
      if (s.pos && s.box.style.width) { s.pos.w = s.box.offsetWidth; s.pos.h = s.box.offsetHeight; }
      s.pos ??= posIniziale();
      Object.assign(s.box.style, { left: s.pos.x + 'px', top: s.pos.y + 'px', width: s.pos.w + 'px', height: s.pos.h + 'px' });
    } else s.box.style.cssText = '';
  }
  document.querySelectorAll('#disp button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.m === modoViste)));
}
function posIniziale() {
  const r = $('viste').getBoundingClientRect(), k = nLib++ % 8;
  return { x: 14 + k * 30, y: 10 + k * 26, w: Math.round(Math.max(320, r.width * 0.55)), h: Math.round(Math.max(240, r.height * 0.62)) };
}
function trascina(e, s) {             // sposta una finestra libera trascinando la sua barra del titolo
  if (modoViste !== 'lib' || e.button !== 0) return;
  const t = e.currentTarget, x0 = e.clientX - s.box.offsetLeft, y0 = e.clientY - s.box.offsetTop;
  t.setPointerCapture(e.pointerId); e.preventDefault();
  t.onpointermove = (ev) => {
    s.pos.x = Math.max(0, ev.clientX - x0); s.pos.y = Math.max(0, ev.clientY - y0);
    s.box.style.left = s.pos.x + 'px'; s.box.style.top = s.pos.y + 'px';
  };
  t.onpointerup = () => { t.onpointermove = t.onpointerup = null; };
}
function impostaDisposizione(m) {
  modoViste = m; localStorage.setItem('pv-disposizione', m); disponi();
  if (m !== 'una' && schede.length < 2) avvisoStampa('Confronto: apri altri file dall\'elenco (o con ⇄ confronta due cartelle). Ogni file aperto si aggiunge accanto agli altri.', false, 6000);
}
document.querySelectorAll('#disp button').forEach((b) => { b.onclick = () => impostaDisposizione(b.dataset.m); });
addEventListener('blur', () => setTimeout(() => {   // un clic dentro un visualizzatore (iframe) rende attivo quel file
  const fr = document.activeElement;
  if (fr && fr.tagName === 'IFRAME') { const s = schede.find((x) => x.box.contains(fr)); if (s && s !== attiva) attiva_(s); }
}, 0));

// ------------------------------------------------------------------ 2.1 confronto di due cartelle
let confrontoA = null;
function confrontaCartella(d) {
  if (!confrontoA || confrontoA === d) {
    confrontoA = confrontoA === d ? null : d; disegnaAlbero();
    avvisoStampa(confrontoA ? `Cartella A: ${d}. Ora premi ⇄ sulla seconda cartella da confrontare.` : 'Confronto annullato.', false, 7000);
    return;
  }
  const a = confrontoA; confrontoA = null; disegnaAlbero(); avvisoStampa('', false); apriConfronto(a, d);
}
function apriConfronto(a, b) {
  const nome = (d) => d.slice(d.lastIndexOf('/') + 1) || d;
  const sotto = (d) => { const m = new Map(); for (const f of FILES) if (f.rel.startsWith(d + '/')) m.set(f.rel.slice(d.length + 1).toLowerCase(), f); return m; };
  const A = sotto(a), B = sotto(b), righe = [];
  for (const [k, fa] of A) {
    const fb = B.get(k);
    if (!fb) { righe.push({ k, fa, stato: 'soloA', p: fa.rel.slice(a.length + 1) }); continue; }
    const uguali = fa.size === fb.size && Math.abs(fa.mtime - fb.mtime) < 3;
    righe.push({ k, fa, fb, stato: uguali ? 'uguale' : 'diverso', p: fa.rel.slice(a.length + 1) });
  }
  for (const [k, fb] of B) if (!A.has(k)) righe.push({ k, fb, stato: 'soloB', p: fb.rel.slice(b.length + 1) });
  // file presenti da una sola parte ma con revisione diversa dello stesso documento (rev02 <-> rev03)
  const chiaveRev = (k) => { const i = k.lastIndexOf('.'), base = i > 0 ? k.slice(0, i) : k, m = RE_VER.exec(base); return m ? m[1] + '|' + k.slice(i + 1) : null; };
  const soloB = new Map();
  for (const r of righe) if (r.stato === 'soloB') { const c = chiaveRev(r.k); if (c) soloB.set(c, r); }
  for (const r of righe) if (r.stato === 'soloA') {
    const c = chiaveRev(r.k), rb = c && soloB.get(c);
    if (rb && !rb.unita) { r.fb = rb.fb; r.stato = 'revisione'; rb.unita = true; }
  }
  const tutte = righe.filter((r) => !r.unita).sort((x, y) => x.k.localeCompare(y.k));
  const f = { rel: '⇄ ' + a + ' ↔ ' + b, nome: nome(a) + ' ↔ ' + nome(b), dir: '', est: '⇄', cat: 'ALTRO', size: 0, mtime: Date.now() / 1000 };
  const s0 = schede.find((s) => s.f.rel === f.rel); if (s0) chiudi(s0);
  const s = nuovaScheda(f); attiva_(s);
  const ETI = { diverso: ['Diverso', '#b45309'], revisione: ['Revisione diversa', '#7c3aed'], soloA: ['Solo in A', '#1d4ed8'], soloB: ['Solo in B', '#0f766e'], uguale: ['Uguale', '#4b5563'] };
  const conta = (st) => tutte.filter((r) => r.stato === st).length;
  let filtro = tutte.length - conta('uguale') ? 'diff' : 'tutti';
  const corpo = el('div', { class: 'conf-corpo' });
  const cella = (g, altro) => g ? el('td', { class: 'conf-f' + (altro && g.mtime > altro.mtime + 2 ? ' piu-recente' : '') },
    el('a', { href: '#', text: g.rel.slice(g.rel.lastIndexOf('/') + 1), title: 'Apri ' + g.rel, onclick: (e) => { e.preventDefault(); apriFile(g); } }),
    el('small', { text: ` ${kB(g.size)} · ${data(g.mtime)}` })) : el('td', { class: 'conf-f vuoto', text: '—' });
  function disegna() {
    corpo.innerHTML = '';
    const vis = tutte.filter((r) => filtro === 'tutti' || (filtro === 'diff' ? r.stato !== 'uguale' : r.stato === filtro));
    const t = el('table', { class: 'conf' }, el('thead', {}, el('tr', {}, el('th', { text: 'Percorso' }), el('th', { text: 'A · ' + nome(a) }), el('th', { text: 'B · ' + nome(b) }), el('th', { text: 'Stato' }), el('th', {}))));
    const tb = el('tbody');
    for (const r of vis.slice(0, 3000)) {
      const cart = r.p.includes('/') ? r.p.slice(0, r.p.lastIndexOf('/')) : '';
      tb.append(el('tr', {}, el('td', { class: 'conf-p', text: cart || '·' }), cella(r.fa, r.fb), cella(r.fb, r.fa),
        el('td', {}, el('span', { class: 'conf-st', style: `background:${ETI[r.stato][1]}`, text: ETI[r.stato][0] })),
        el('td', {}, r.fa && r.fb ? el('button', { class: 'b', text: 'Affianca', title: 'Apre i due file uno accanto all\'altro', onclick: () => affianca(r.fa, r.fb) }) : '', r.fa && r.fb && r.stato !== 'uguale' && typeof famigliaDiff === 'function' && famigliaDiff(r.fa) && famigliaDiff(r.fa) === famigliaDiff(r.fb) ? el('button', { class: 'b', text: '≠ Differenze', title: 'Confronta il contenuto dei due file', onclick: () => apriDiff(r.fa, r.fb) }) : '')));
    }
    t.append(tb); corpo.append(t);
    if (vis.length > 3000) corpo.append(el('div', { class: 'avviso', text: `Mostrate 3000 righe su ${vis.length}.` }));
    if (!vis.length) corpo.append(el('div', { class: 'attesa', text: 'Nessun file in questa categoria.' }));
    barra.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.f === filtro)));
  }
  const bott = (cod, testo) => el('button', { class: 'b', 'data-f': cod, text: testo, onclick: () => { filtro = cod; disegna(); } });
  const barra = el('div', { class: 'conf-barra' },
    el('b', { text: 'Confronto di cartelle' }), el('span', { class: 'conf-ab', text: `A = ${a}   ·   B = ${b}` }),
    bott('diff', `Differenze (${tutte.length - conta('uguale')})`), bott('diverso', `Diversi (${conta('diverso')})`), bott('revisione', `Revisione diversa (${conta('revisione')})`),
    bott('soloA', `Solo in A (${conta('soloA')})`), bott('soloB', `Solo in B (${conta('soloB')})`), bott('uguale', `Uguali (${conta('uguale')})`), bott('tutti', `Tutti (${tutte.length})`));
  s.vista.innerHTML = ''; s.vista.append(el('div', { class: 'conf-wrap' }, barra,
    el('div', { class: 'nota', text: 'I file si abbinano per percorso relativo. «Diverso» = stessa posizione ma dimensione o data diverse (in verde il più recente). «Revisione diversa» = stesso documento con revNN diversa. Clic sul nome per aprirlo; «Affianca» li apre fianco a fianco.' }), corpo));
  disegna();
}
function affianca(fa, fb) {
  if (modoViste === 'una') impostaDisposizione('aff');
  apriFile(fa); apriFile(fb);
}

function gemello(f, est) {       // stesso nome, altra estensione, stessa cartella
  const b = f.rel.slice(0, f.rel.length - f.est.length);
  return FILES.find((g) => g.rel.toLowerCase() === (b + est).toLowerCase());
}
function bottone(testo, fn, titolo) { return el('button', { class: 'b', text: testo, title: titolo || '', onclick: fn }); }

function apriFile(f) {
  if (TELEFONO()) document.body.classList.add('senza-lato');   // 1.2: sul telefono la vista prende tutto lo schermo
  const s0 = schede.find((s) => s.f.rel === f.rel);
  if (s0) { attiva_(s0); return; }
  const s = nuovaScheda(f);
  const pdf = f.est !== 'pdf' && gemello(f, 'pdf');
  if (pdf) s.azioni.push(bottone('PDF gemello', () => apriFile(pdf), 'Apre il PDF con lo stesso nome nella stessa cartella'));
  if (typeof LEGGIBILE_IA === 'function' && LEGGIBILE_IA(f)) s.azioni.push(bottone('🤖 Analizza', () => riassumiFile(f), 'Analisi del documento con l\'IA: riassunto, logico-grammaticale, semantica, esegetica su un argomento, revisione tecnica (gratis con claude.ai, oppure chiave API o modello locale)'));
  if (typeof revisionaFile === 'function' && typeof ESA_LEGGIBILE === 'function' && ESA_LEGGIBILE(f) && f.est !== 'csv') s.azioni.push(bottone('🔎 Revisiona', () => revisionaFile(f), 'Revisione del documento con l\'IA: refusi, numeri incoerenti, norme superate, contenuti mancanti (con le pagine)'));
  if (typeof famigliaDiff === 'function' && famigliaDiff(f)) s.azioni.push(bottone('≠ Confronta…', () => sceltaDiff(f), 'Confronta il contenuto con un\'altra versione e segnala le differenze'));
  attiva_(s);
  attesa(s, 'Lettura del file…');
  blobDi(f.rel).then((blob) => {
    s.blob = blob; s.url = URL.createObjectURL(blob); const prima = s.chiusura; s.chiusura = () => { URL.revokeObjectURL(s.url); prima?.(); };
    return VISTE[viewerPer(f.est)](s, f, s.url);
  }).catch((e) => errore(s, e));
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
  if (conBottoni) c.append(el('div', { class: 'azioni' }, bottone('Condividi / Apri in…', () => condividiScheda(s))));
  s.vista.append(c);
}
function errore(s, e) { console.error(e); carta(s, 'Impossibile visualizzare il file', esc(e.message || String(e))); }

// ------------------------------------------------------------------ condivisione e stampa (foglio di condivisione dell'iPad)
let tAvviso = 0;
function avvisoStampa(t, errore = false, durata = 0) {
  const a = $('avviso-stampa'); a.textContent = t; a.classList.toggle('errore', errore); a.style.display = t ? 'block' : 'none';
  clearTimeout(tAvviso); if (durata) tAvviso = setTimeout(() => { a.style.display = 'none'; }, durata);
}
async function condividiScheda(s, vista = false) {
  if (!s) return;
  try {
    if (vista || (s.immagine && !EST_OK.includes(s.f.est))) {          // IFC, DWG, DXF: la vista attuale in alta risoluzione
      const url = s.immagine?.(); if (!url) throw new Error('Vista non ancora pronta.');
      await PV.condividiPNG(url, s.f.nome);
    } else if (s.interno) {                                             // documento estratto da un .p7m
      await condividi(s.interno.blob, s.interno.nome);
    } else if (EST_OK.includes(s.f.est)) {
      await condividi(s.blob || await blobDi(s.f.rel), s.f.nome);
    } else if (s.testo != null) {
      await condividi(s.testo, s.f.nome + '.txt');
    } else throw new Error(`Il formato .${s.f.est} non si può passare ad altre app ${DALL}.`);
    avvisoStampa('Nel foglio che si apre: «Stampa» per la stampante AirPrint, oppure «Salva in File» / AirDrop.', false, 6000);
  } catch (e) { avvisoStampa(e.message, true, 9000); }
}
$('b-stampa').onclick = () => condividiScheda(attiva);
$('b-vista').onclick = () => condividiScheda(attiva, true);

function stampaHTML() { /* su iPad la stampa passa dal foglio di condivisione */ }

// ------------------------------------------------------------------ visualizzatori
const VISTE = {
  async pdf(s, f, src) {
    attesa(s, 'Apertura del PDF…');
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'lib/pdfjs/pdf.worker.min.js';
    const doc = await pdfjsLib.getDocument({ data: new Uint8Array(await (s.pdfBlob || s.blob).arrayBuffer()), isEvalSupported: false }).promise;
    s.chiusura = ((p) => () => { doc.destroy(); p?.(); })(s.chiusura);
    const box = el('div', { class: 'pdf-box' });
    s.vista.innerHTML = ''; s.vista.append(box);
    let zoom = 1, larg = 0;
    const pagine = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const c = el('div', { class: 'pdf-pag', 'data-n': i }); box.append(c); pagine.push({ c, fatto: 0 });
    }
    const p1 = await doc.getPage(1); const v1 = p1.getViewport({ scale: 1 });
    const misura = () => {
      larg = Math.max(200, box.clientWidth - 24) * zoom;
      for (const p of pagine) { p.c.style.width = larg + 'px'; p.c.style.height = (larg * (p.r || v1.height / v1.width)) + 'px'; if (p.fatto && p.fatto !== larg) p.fatto = -1; }
    };
    const disegna = async (p, n) => {
      if (p.fatto === larg) return; p.fatto = larg;
      const pg = await doc.getPage(n); const v0 = pg.getViewport({ scale: 1 }); p.r = v0.height / v0.width;
      p.c.style.height = (larg * p.r) + 'px';
      const dpr = Math.min(3, window.devicePixelRatio || 1), sc = larg / v0.width;
      const v = pg.getViewport({ scale: sc * dpr });
      if (v.width * v.height > 16e6) { const k = Math.sqrt(16e6 / (v.width * v.height)); v.scale *= k; }
      const cv = document.createElement('canvas'); const vv = pg.getViewport({ scale: v.scale });
      cv.width = Math.floor(vv.width); cv.height = Math.floor(vv.height); cv.style.width = '100%'; cv.style.height = '100%';
      await pg.render({ canvasContext: cv.getContext('2d'), viewport: vv }).promise;
      if (p.fatto === larg) { p.c.innerHTML = ''; p.c.append(cv, el('span', { class: 'n', text: `${n} / ${doc.numPages}` })); }
    };
    const io = new IntersectionObserver((ee) => { for (const e of ee) if (e.isIntersecting) { const n = +e.target.dataset.n; disegna(pagine[n - 1], n).catch(console.error); } }, { root: box, rootMargin: '600px 0px' });
    misura(); pagine.forEach((p) => io.observe(p.c));
    const rifai = () => { misura(); pagine.forEach((p) => { io.unobserve(p.c); io.observe(p.c); }); };
    const ro = new ResizeObserver(() => rifai()); ro.observe(box);
    let zg = 1;                                                    // pizzico con due dita (Safari: eventi gesture*)
    box.addEventListener('gesturestart', (e) => { e.preventDefault(); zg = zoom; });
    box.addEventListener('gesturechange', (e) => { e.preventDefault(); box.style.transformOrigin = 'top center'; box.style.transform = `scale(${Math.min(6, Math.max(0.5, zg * e.scale)) / zoom})`; });
    box.addEventListener('gestureend', (e) => { e.preventDefault(); box.style.transform = ''; zoom = Math.min(6, Math.max(0.5, zg * e.scale)); rifai(); });
    if (!('ongesturestart' in window)) {                           // 1.2: pizzico con eventi touch (Chrome su Android)
      let d0 = 0, zt = 1, kt = 1;
      const dist = (e) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
      box.addEventListener('touchstart', (e) => { if (e.touches.length === 2) { d0 = dist(e); zt = zoom; kt = 1; } }, { passive: true });
      box.addEventListener('touchmove', (e) => { if (e.touches.length !== 2 || !d0) return; e.preventDefault();
        kt = Math.min(6, Math.max(0.5, zt * dist(e) / d0)) / zoom; box.style.transformOrigin = 'top center'; box.style.transform = `scale(${kt})`; }, { passive: false });
      box.addEventListener('touchend', (e) => { if (!d0 || e.touches.length) return; d0 = 0; box.style.transform = ''; zoom = Math.min(6, Math.max(0.5, zoom * kt)); rifai(); });
    }
    s.azioni.push(bottone('−', () => { zoom = Math.max(0.5, zoom / 1.25); rifai(); }, 'Riduci'), bottone('Adatta', () => { zoom = 1; rifai(); }, 'Larghezza pagina'),
      bottone('+', () => { zoom = Math.min(6, zoom * 1.25); rifai(); }, 'Ingrandisci'), el('span', { class: 'pdf-np', text: doc.numPages + ' pag.' }));
    if (attiva === s) attiva_(s);
  },
  async ifc(s, f, src) {
    const fr = el('iframe', { src: 'ifc/index.html?f=' + encodeURIComponent(f.rel), title: f.nome });
    s.vista.innerHTML = ''; s.vista.style.overflow = 'hidden'; s.vista.append(fr);
    s.stampa = () => fr.contentWindow.stampa?.();
    s.immagine = () => fr.contentWindow.immagineStampa?.(3);
  },
  async cad(s, f, src) {
    const fr = el('iframe', { src: (f.est === 'dxf' && is3D(f) ? 'cad/3d.html' : 'cad/index.html') + '?f=' + encodeURIComponent(f.rel), title: f.nome });
    s.vista.innerHTML = ''; s.vista.style.overflow = 'hidden'; s.vista.append(fr);
    s.stampa = () => fr.contentWindow.stampa?.();
    s.immagine = () => fr.contentWindow.immagineStampa?.(3);
  },
  async dgn(s, f, src) {
    const b = new Uint8Array(await s.blob.slice(0, 8).arrayBuffer());
    if (b[0] === 0xD0 && b[1] === 0xCF && b[2] === 0x11 && b[3] === 0xE0) {
      return carta(s, 'DGN versione 8 (MicroStation V8 / CONNECT)',
        'Il formato DGN V8 è proprietario di Bentley e non esistono lettori liberi: nessun programma gratuito lo converte in modo affidabile.' +
        '<div class="avviso">Per vederlo qui: chiedere a chi ha prodotto il file un export DWG, DXF o PDF (MicroStation: File → Esporta), ' +
        'oppure usare il visualizzatore gratuito di Bentley (iTwin/“Bentley View”) se installato.</div>');
    }
    return carta(s, 'DGN versione 7 (formato ISFF)',
      'Il DGN V7 richiede la conversione con GDAL, che ' + SUL + ' non è disponibile.' +
      '<div class="avviso">Si vede con Project Viewer sul PC (con QGIS installato) oppure chiedendo un export DWG, DXF o PDF.</div>');
  },
  async docx(s, f, src) {
    attesa(s, 'Lettura del documento…');
    const buf = await s.blob.arrayBuffer();
    const fondo = el('div', { class: 'docx-sfondo' });
    s.vista.innerHTML = ''; s.vista.append(fondo);
    await docx.renderAsync(buf, fondo, null, { className: 'docx', inWrapper: true, ignoreWidth: false, ignoreHeight: false, breakPages: true,
      ignoreLastRenderedPageBreak: true, experimental: true, renderHeaders: true, renderFooters: true, renderFootnotes: true, renderEndnotes: true, useBase64URL: true });
    s.stampa = () => stampaHTML(f.nome, fondo.innerHTML, '@page{margin:0}body{margin:0}.docx-wrapper{background:none!important;padding:0!important}section.docx{box-shadow:none!important;margin:0!important;page-break-after:always}');
  },
  async office(s, f) {
    const pdf = gemello(f, 'pdf');
    const nuovo = /^(pptx|ppsx)$/.test(f.est);
    carta(s, 'Formato Office da convertire', `<b>${esc(f.nome)}</b><br>I file .${esc(f.est)} vanno convertiti in PDF da Word, Excel o PowerPoint, che dentro questa app non sono disponibili.` +
      (pdf ? '<div class="avviso">Nella stessa cartella c\'è il PDF con lo stesso nome: pulsante «PDF gemello» in alto.</div>' : '') +
      `<div class="avviso">${nuovo ? (ANDROID ? 'Con «Condividi / Apri in…» il file si apre in PowerPoint o in Google Presentazioni.' : 'Con «Condividi / Apri in…» il file si apre in PowerPoint o in Keynote sull\'iPad.') : 'Si vedono con Project Viewer sul PC, che li converte in PDF con Office.'}</div>`);
  },
  async foglio(s, f, src) {
    attesa(s, 'Lettura del foglio di calcolo…');
    const buf = await s.blob.arrayBuffer();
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
        `i valori in <span style="color:#0b57d0">blu</span> sono calcolati da Project Viewer. Per la verifica: aprire il file con Excel (Condividi / Apri in…).` }));
      corpo.append(tabella(wb.Sheets[nome])); s.vista.scrollTop = 0; s.foglio = nome;
    };
    for (const n of wb.SheetNames) {
      const vis = !(wb.Workbook?.Sheets?.find((x) => x.name === n)?.Hidden);
      barra.append(el('button', { class: 't', 'data-n': n, text: n + (vis ? '' : ' (nascosto)'), onclick: () => mostra(n) }));
    }
    mostra(wb.SheetNames.find((n) => !(wb.Workbook?.Sheets?.find((x) => x.name === n)?.Hidden)) || wb.SheetNames[0]);
    s.stampa = () => stampaHTML(f.nome + ' - ' + s.foglio, `<h3 style="font:600 14px Segoe UI;margin:0 0 6px">${esc(f.nome)} — ${esc(s.foglio)}</h3>` + corpo.innerHTML,
      '@page{size:landscape;margin:10mm}table.xl th{position:static}table.xl td,table.xl th{max-width:none;white-space:normal}');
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
    let tr = null; const dita = new Map(); let d0 = 0, k0 = 1, c0 = null;
    box.style.touchAction = 'none';
    box.onpointerdown = (e) => { dita.set(e.pointerId, [e.clientX, e.clientY]); box.setPointerCapture(e.pointerId);
      if (dita.size === 2) { const [a, b] = [...dita.values()]; d0 = Math.hypot(a[0] - b[0], a[1] - b[1]); k0 = k; c0 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, x, y]; tr = null; }
      else { tr = [e.clientX - x, e.clientY - y]; box.style.cursor = 'grabbing'; } };
    box.onpointermove = (e) => {
      if (!dita.has(e.pointerId)) return; dita.set(e.pointerId, [e.clientX, e.clientY]);
      if (dita.size === 2 && c0) { const [a, b] = [...dita.values()]; const r = box.getBoundingClientRect();
        const k2 = Math.min(40, Math.max(0.02, k0 * Math.hypot(a[0] - b[0], a[1] - b[1]) / d0)); const px = c0[0] - r.left, py = c0[1] - r.top;
        x = px - (px - c0[2]) * k2 / k0; y = py - (py - c0[3]) * k2 / k0; k = k2; applica(); }
      else if (tr) { x = e.clientX - tr[0]; y = e.clientY - tr[1]; applica(); } };
    box.onpointerup = box.onpointercancel = (e) => { dita.delete(e.pointerId); if (dita.size < 2) c0 = null; tr = null; box.style.cursor = ''; };
    box.ondblclick = adatta;
    s.azioni.push(bottone('Adatta', adatta, 'Adatta alla finestra (doppio clic)'), bottone('1:1', () => { k = 1; x = 10; y = 10; applica(); }, 'Dimensione reale'));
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
    const t = decodifica(new Uint8Array(await s.blob.slice(0, MAX).arrayBuffer())); s.testo = t;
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
    let dati = new Uint8Array(await s.blob.arrayBuffer()), firmatari = [], nome = f.nome;
    for (let k = 0; k < 5; k++) {
      const [d, cn] = estraiP7m(dati); dati = d; cn.forEach((c) => firmatari.includes(c) || firmatari.push(c));
      nome = nome.replace(/\.p7m$/i, '');
      if (dati[0] !== 0x30 || !/\.p7m$/i.test(nome)) break;
    }
    const interno = { ...f, nome, est: estDi(nome), size: dati.length };
    s.interno = { nome, blob: new Blob([dati]) };
    s.blob = s.interno.blob; s.pdfBlob = s.blob;
    const url = URL.createObjectURL(s.blob); s.chiusura = ((p) => () => { URL.revokeObjectURL(url); p?.(); })(s.chiusura);
    s.azioni.push(el('span', { class: 'ver', style: 'align-self:center;font:600 11px system-ui;color:#00695c', text: `Firmato: ${firmatari.slice(0, 3).join(', ') || 'firma digitale CAdES'}` }));
    if (attiva === s) attiva_(s);
    if (['dwg', 'dxf', 'ifc'].includes(interno.est)) return carta(s, 'Disegno firmato', `Il documento firmato è il file <b>${esc(nome)}</b>: per vederlo usare Project Viewer sul PC.`);
    return VISTE[viewerPer(interno.est)](s, interno, url);
  },
  async altro(s, f) {
    const sp = { zip: 'Archivio compresso dentro il progetto: aprirlo da solo con «Apri ZIP».', rar: 'Archivio RAR: non leggibile ' + SUL + '.' }[f.est] || '';
    carta(s, 'Formato senza anteprima', `<b>${esc(f.nome)}</b><br>Tipo .${esc(f.est || '?')} · ${kB(f.size)} · ${data(f.mtime)}<br>${sp || 'Questo formato non ha un visualizzatore interno.'}` +
      (f.est === 'tif' || f.est === 'tiff' ? '<div class="avviso">Le immagini TIFF non sono supportate qui: usare «Condividi / Apri in…».</div>' : ''));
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
      'Sono mostrate in grigio come formule; per vedere i valori aprire il file con Excel (Condividi / Apri in…).' }), t);
    return w;
  }
  if (maxR < R.e.r || maxC < R.e.c) {
    const w = el('div'); w.append(el('div', { class: 'avviso', text: `Foglio molto grande: mostrate ${maxR - R.s.r + 1} righe e ${maxC - R.s.c + 1} colonne. Per vederlo tutto aprirlo con Excel (Condividi / Apri in…).` }), t); return w;
  }
  return t;
}

// ------------------------------------------------------------------ pannello ridimensionabile
(() => {
  const m = $('maniglia'); let x0 = null, w0 = 0;
  m.onpointerdown = (e) => { x0 = e.clientX; w0 = $('lato').getBoundingClientRect().width; m.setPointerCapture(e.pointerId); };
  m.onpointermove = (e) => { if (x0 == null) return; const w = Math.max(240, Math.min(innerWidth * 0.6, w0 + e.clientX - x0)) + 'px';
    document.documentElement.style.setProperty('--lato', w); };
  m.onpointerup = () => { if (x0 != null) try { localStorage.setItem('pv-lato', getComputedStyle(document.documentElement).getPropertyValue('--lato')); } catch (e) { /* */ } x0 = null; };
})();

avvio().catch((e) => { $('pie-stato').textContent = 'Errore: ' + e.message; });

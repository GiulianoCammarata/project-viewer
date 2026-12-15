/* PROJECT VIEWER - riassunto del progetto (2.2, 14/12/2026: + scheda IA generica, Chiedi al progetto, Riassumi file, Spiega differenze, commento IFC)
   Copyright (C) 2026 Project Viewer contributors - GPL-3.0-or-later
   1) Riepilogo locale e gratuito: numeri, tipi, cartelle, revisioni, file recenti, grandi e doppi (calcolato qui, nulla esce dal dispositivo).
   2) Riassunto dei contenuti con l'intelligenza artificiale, a richiesta:
      a) gratuito: prepara un testo (indice + estratti) da incollare in claude.ai con il proprio abbonamento;
      b) chiave Claude API personale (a pagamento, facoltativa): stima del costo prima dell'invio;
      c) modello locale gratuito Ollama, se installato (solo versione PC).
   Usa le variabili di app.js (FILES, capitolo, el, $, kB, data, nuovaScheda, attiva_, apriFile, avvisoStampa). */
'use strict';
// 2.4 (15/12/2026): «Copia e apri l'AI scelta»: claude.ai, ChatGPT, Gemini, Copilot, Le Chat, Perplexity (scelta ricordata in pv-ai-web)
const AI_WEB = { claude: ['Claude (claude.ai)', 'https://claude.ai/new'], chatgpt: ['ChatGPT', 'https://chatgpt.com/'], gemini: ['Gemini', 'https://gemini.google.com/app'],
  copilot: ['Microsoft Copilot', 'https://copilot.microsoft.com/'], mistral: ['Le Chat (Mistral)', 'https://chat.mistral.ai/chat'], perplexity: ['Perplexity', 'https://www.perplexity.ai/'] };
const aiScelta = () => { const k = localStorage.getItem('pv-ai-web'); return AI_WEB[k] ? k : 'claude'; };
function apriAI() { apriUrl(AI_WEB[aiScelta()][1]); }
function selettoreAI() {
  const s = el('select', { class: 'sel-ai', title: 'Assistente da aprire con «Copia e apri l\'AI scelta» (si usa il tuo account, gratis o in abbonamento)' }, ...Object.entries(AI_WEB).map(([k, [n]]) => el('option', { value: k, text: n })));
  s.value = aiScelta(); s.onchange = () => { localStorage.setItem('pv-ai-web', s.value); document.querySelectorAll('.sel-ai').forEach((x) => { x.value = s.value; }); };
  return s;
}
const WEBAPP = typeof blobDi === 'function';                  // app web (iPad/Android) o versione PC
const IA_PREZZI = { 'claude-opus-5-5': [4, 20], 'claude-sonnet-5-5': [2, 10], 'claude-haiku-5-5': [0.1, 0.5] };
const IA_NOMI = { 'claude-opus-5-5': 'Claude Opus 5.5 (consigliato)', 'claude-sonnet-5-5': 'Claude Sonnet 5.5 (economico)', 'claude-haiku-5-5': 'Claude Haiku 5.5 (molto economico)' };
const INGLESE = () => (document.documentElement.lang || 'it').startsWith('en');
const nomeProgetto = () => (typeof A !== 'undefined' && A && A.nome) || ($('nome-prog') && $('nome-prog').textContent) || 'Progetto';

function fileAmbito() {
  return FILES.filter((f) => !capitolo || f.dir === capitolo || f.dir.startsWith(capitolo + '/'));
}
const relAmbito = (f) => (capitolo ? f.rel.slice(capitolo.length + 1) : f.rel);

// ------------------------------------------------------------------ 1. riepilogo locale
function riepilogo(fs) {
  const r = { n: fs.length, byte: 0, cat: {}, cart: new Map(), min: Infinity, max: 0, gruppiRev: 0, superati: 0, doppi: [] };
  const lungo = new Map();
  for (const f of fs) {
    r.byte += f.size; r.min = Math.min(r.min, f.mtime); r.max = Math.max(r.max, f.mtime);
    const c = (r.cat[f.cat] ??= { n: 0, byte: 0 }); c.n++; c.byte += f.size;
    const sotto = relAmbito(f), liv1 = sotto.includes('/') ? sotto.slice(0, sotto.indexOf('/')) : '(file nella cartella principale)';
    const k = r.cart.get(liv1) || { n: 0, byte: 0, ultimo: null }; k.n++; k.byte += f.size; if (!k.ultimo || f.mtime > k.ultimo.mtime) k.ultimo = f; r.cart.set(liv1, k);
    if (!f.ultima) r.superati++; else if (f.superati) r.gruppiRev++;
    const chiave = f.nome.toLowerCase() + '|' + f.size; if (!lungo.has(chiave)) lungo.set(chiave, []); lungo.get(chiave).push(f);
  }
  for (const g of lungo.values()) if (g.length > 1 && g[0].size > 0) r.doppi.push(g);
  r.doppi.sort((a, b) => b[0].size * b.length - a[0].size * a.length);
  r.recenti = [...fs].sort((a, b) => b.mtime - a.mtime).slice(0, 15);
  r.grandi = [...fs].sort((a, b) => b.size - a.size).slice(0, 10);
  r.cartelle = new Set(fs.map((f) => f.dir)).size;
  return r;
}

function apriRiassunto() {
  const fs = fileAmbito();
  const amb = capitolo || nomeProgetto();
  const f0 = { rel: 'Σ ' + (capitolo || '(progetto)'), nome: 'Riassunto · ' + (capitolo ? capitolo.slice(capitolo.lastIndexOf('/') + 1) : nomeProgetto()), dir: '', est: 'Σ', cat: 'ALTRO', virtuale: true, size: 0, mtime: Date.now() / 1000 };
  const s0 = schede.find((s) => s.f.rel === f0.rel); if (s0) chiudi(s0);
  const s = nuovaScheda(f0); attiva_(s);
  const R = riepilogo(fs);
  const link = (f, testo) => el('a', { href: '#', text: testo || relAmbito(f), title: f.rel, onclick: (e) => { e.preventDefault(); apriFile(f); } });
  const tab = (testa, righe) => el('table', { class: 'conf ria-t' }, el('thead', {}, el('tr', {}, ...testa.map((t) => el('th', { text: t })))),
    el('tbody', {}, ...righe.map((r) => el('tr', {}, ...r.map((c) => el('td', {}, c))))));
  const blocco = (titolo, ...figli) => el('section', { class: 'ria-b' }, el('h3', { text: titolo }), ...figli);
  const cats = Object.entries(R.cat).sort((a, b) => b[1].n - a[1].n);
  const carts = [...R.cart.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  const loc = el('div', { class: 'ria-loc' },
    el('div', { class: 'ria-num' },
      ...[[R.n.toLocaleString('it-IT'), 'file'], [R.cartelle.toLocaleString('it-IT'), 'cartelle'], [kB(R.byte), 'in tutto'],
        [R.n ? data(R.min).slice(0, 10) : '—', 'file più vecchio'], [R.n ? data(R.max).slice(0, 10) : '—', 'ultima modifica'],
        [String(R.gruppiRev), 'documenti con più revisioni'], [String(R.superati), 'revisioni superate']].map(([v, t]) => el('div', {}, el('b', { text: v }), el('span', { text: t })))),
    el('div', { class: 'ria-col' },
      blocco('Tipi di file', tab(['Tipo', 'File', 'Dimensione'], cats.map(([c, v]) => [el('span', { class: 'ic', style: `background:${CAT[c] ? CAT[c].col : '#9aa5ab'}`, text: c }), v.n.toLocaleString('it-IT'), kB(v.byte)]))),
      blocco('Cartelle', tab(['Cartella', 'File', 'Dimensione', 'Ultimo file modificato'], carts.map(([c, v]) => [c, v.n.toLocaleString('it-IT'), kB(v.byte), el('span', {}, link(v.ultimo, v.ultimo.nome), el('small', { text: ' ' + data(v.ultimo.mtime) }))])))),
    el('div', { class: 'ria-col' },
      blocco('Ultimi file modificati', tab(['File', 'Data'], R.recenti.map((f) => [link(f), data(f.mtime)]))),
      blocco('File più grandi', tab(['File', 'Dimensione'], R.grandi.map((f) => [link(f), kB(f.size)])))),
    R.doppi.length ? blocco(`Possibili doppioni (stesso nome e dimensione in più cartelle): ${R.doppi.length}`,
      tab(['File', 'Copie', 'Dove'], R.doppi.slice(0, 12).map((g) => [g[0].nome, String(g.length), g.map((f) => f.dir || '(radice)').join(' · ')]))) : '');

  // ------------------------------------------------------------------ 2. riassunto con l'IA
  const stato = el('div', { class: 'nota' });
  const testo = el('textarea', { class: 'ria-txt', readonly: 'readonly', spellcheck: 'false', 'data-gramm': 'false', 'aria-label': 'Testo per Claude' });
  const esito = el('div', { class: 'ria-esito' });
  const bCopia = el('button', { class: 'b primario', text: '📋 Copia e apri l\'AI scelta', disabled: 'disabled', title: 'Copia il testo negli appunti e apre l\'assistente scelto nel menu accanto (Claude, ChatGPT, Gemini, Copilot…): lì incolla (Ctrl+V) e invia. Usa il tuo account, nessun costo in più.', onclick: copiaEApri });
  const bSalva = el('button', { class: 'b', text: '💾 Salva .txt', disabled: 'disabled', title: 'Salva il testo in un file da caricare in claude.ai o in un altro assistente', onclick: salvaTxt });
  const bApi = el('button', { class: 'b', text: '⚡ Invia con la mia chiave API', disabled: 'disabled', onclick: inviaApi });
  const bOllama = el('button', { class: 'b', text: '🖥 Modello locale (Ollama)', style: 'display:none', onclick: inviaOllama });
  const bChiave = el('button', { class: 'b', text: '⚙ Chiave API…', title: 'Imposta la tua chiave Claude API (facoltativa, a pagamento a consumo)', onclick: () => dialogoChiave(aggiornaIA) });
  const bPrepara = el('button', { class: 'b primario', text: '① Prepara il testo per Claude', onclick: prepara });
  let pacchetto = '', IA = { chiave: false, modello: 'claude-opus-5-5', ollama: null };
  const ia = el('div', { class: 'ria-ia' },
    el('p', { html: '<b>Gratis</b>: Project Viewer prepara un testo con l\'indice della cartella e brevi estratti di relazioni, documenti, fogli e PDF. Lo incolli in <b>claude.ai</b> e usi il tuo abbonamento. In alternativa, se ce l\'hai, puoi usare una <b>chiave Claude API</b> (a consumo, con la stima del costo prima dell\'invio) oppure un modello locale gratuito (Ollama).' }),
    el('div', { class: 'conf-barra' }, bPrepara, bCopia, selettoreAI(), bSalva, el('span', { class: 'sep' }), bApi, bOllama, bChiave),
    stato, testo, esito);
  s.vista.innerHTML = '';
  s.vista.append(el('div', { class: 'conf-wrap ria' },
    el('div', { class: 'conf-barra' }, el('b', { text: 'Riassunto' }), el('span', { class: 'conf-ab', text: capitolo ? `Capitolo: ${capitolo}` : `Tutto il progetto: ${amb}` }),
      el('span', { class: 'nota', text: capitolo ? '' : 'Per un solo capitolo: ◎ sulla cartella, poi di nuovo Riassunto.' })),
    blocco('Riepilogo (calcolato qui, gratuito)', loc),
    blocco('Riassunto dei contenuti con l\'intelligenza artificiale (a richiesta)', ia)));
  aggiornaIA();

  async function aggiornaIA() {
    IA = await statoIA();
    bApi.disabled = !IA.chiave || !pacchetto;
    bApi.title = IA.chiave ? `Invia il testo a ${IA_NOMI[IA.modello] || IA.modello} con la tua chiave (····${IA.finale || ''}). Prima dell'invio vedi la stima del costo.` : 'Prima imposta la tua chiave con «⚙ Chiave API…»';
    bOllama.style.display = IA.ollama && IA.ollama.length ? '' : 'none';
    if (IA.ollama && IA.ollama.length) bOllama.title = 'Riassunto gratuito con il modello locale ' + IA.ollama[0] + ' (più lento e meno preciso)';
    bOllama.disabled = !pacchetto;
  }
  async function prepara() {
    bPrepara.disabled = true; esito.innerHTML = '';
    try {
      pacchetto = await preparaTesto(fs, amb, (t) => { stato.textContent = t; });
      testo.value = pacchetto; testo.style.display = 'block';
      const tok = Math.round(pacchetto.length / 3.6);
      stato.textContent = `Testo pronto: ${pacchetto.length.toLocaleString('it-IT')} caratteri (circa ${tok.toLocaleString('it-IT')} token). Controllalo qui sotto prima di inviarlo.`;
      bCopia.disabled = bSalva.disabled = false; aggiornaIA();
    } catch (e) { stato.textContent = 'Errore: ' + e.message; }
    bPrepara.disabled = false;
  }
  async function copiaEApri() {
    try { await navigator.clipboard.writeText(pacchetto); } catch (e) { testo.select(); document.execCommand('copy'); }
    avvisoStampa(`Testo copiato. In ${AI_WEB[aiScelta()][0]} fai clic nella casella del messaggio, incolla (Ctrl+V; su iPad: tieni premuto → Incolla) e invia.`, false, 12000);
    apriAI();
  }
  function salvaTxt() {
    const nome = 'Riassunto_' + (capitolo || nomeProgetto()).replace(/[\\/:*?"<>|]+/g, '_').slice(0, 60) + '_per_Claude.txt';
    const a = el('a', { href: URL.createObjectURL(new Blob([pacchetto], { type: 'text/plain;charset=utf-8' })), download: nome });
    document.body.append(a); a.click(); a.remove();
  }
  async function inviaApi() {
    const p = IA_PREZZI[IA.modello] || IA_PREZZI['claude-opus-5-5'], tIn = Math.round(pacchetto.length / 3.6), tOut = 3000;
    const stima = (tIn * p[0] + tOut * p[1]) / 1e6;
    if (!confirm(`Inviare il testo a ${IA_NOMI[IA.modello] || IA.modello} con la tua chiave API?\n\nCirca ${tIn.toLocaleString('it-IT')} token in ingresso + ~${tOut} in uscita.\nCosto stimato: circa ${stima.toFixed(2)} $ (addebitato sui tuoi crediti API).`)) return;
    await esegui(() => chiamaClaude(pacchetto, IA), 'Claude');
  }
  async function inviaOllama() { await esegui(() => chiamaOllama(pacchetto, IA.ollama[0]), 'modello locale ' + IA.ollama[0]); }
  async function esegui(fn, chi) {
    bApi.disabled = bOllama.disabled = true; esito.innerHTML = '';
    esito.append(el('div', { class: 'attesa' }, el('div', { class: 'rotella' }), el('div', { text: `Riassunto in corso con ${chi}… (può richiedere fino a qualche minuto)` })));
    try {
      const r = await fn();
      esito.innerHTML = '';
      esito.append(el('div', { class: 'nota', text: `Riassunto di ${r.modello}` + (r.input ? ` · ${r.input.toLocaleString('it-IT')} token in ingresso, ${r.output.toLocaleString('it-IT')} in uscita · costo circa ${(r.costo || 0).toFixed(3)} $` : '') + (r.troncato ? ' · testo interrotto per lunghezza' : '') }),
        el('div', { class: 'ria-md', 'data-pv-no-i18n': '', html: markdownSemplice(r.testo) }),
        el('button', { class: 'b', text: '📋 Copia il riassunto', onclick: () => navigator.clipboard.writeText(r.testo) }));
    } catch (e) { esito.innerHTML = ''; esito.append(el('div', { class: 'avviso', text: 'Errore: ' + e.message })); }
    aggiornaIA();
  }
}

// ------------------------------------------------------------------ testo per Claude: richiesta + indice + estratti
async function preparaTesto(fs, amb, avanz, domanda = '') {
  const en = INGLESE();
  const ultimi = fs.filter((f) => f.ultima);
  const LIM_INDICE = 1500, LIM_TOT = 90000, LIM_FILE = 1800, MAX_ESTRATTI = 45;
  const righe = [...ultimi].sort((a, b) => a.rel.localeCompare(b.rel)).slice(0, LIM_INDICE)
    .map((f) => `${relAmbito(f)} | ${kB(f.size)} | ${data(f.mtime)}${f.superati ? ` | ${f.superati} rev. precedenti` : ''}`);
  const testa = en
    ? `You are a technical assistant. Below are the index and short excerpts of the project folder «${amb}» (${fs.length} files, of which ${fs.length - ultimi.length} superseded revisions not listed). Write a concise summary with short headings and bullet lists:\n1) what the project is about (purpose, client, place, stage) as far as it can be inferred;\n2) folder structure and what each folder contains;\n3) main documents, their latest revision and date;\n4) state of the work: what looks complete, what is missing or out of date;\n5) inconsistencies or points to check.\nDo not invent data: when something cannot be inferred, say so.`
    : `Sei un assistente tecnico. Qui sotto trovi l'indice e brevi estratti della cartella di progetto «${amb}» (${fs.length} file, di cui ${fs.length - ultimi.length} revisioni superate non elencate). Scrivi un riassunto sintetico, con titoli brevi ed elenchi puntati:\n1) di che cosa tratta il progetto (scopo, committente, luogo, fase), per quanto si capisce;\n2) struttura delle cartelle e contenuto di ciascuna;\n3) documenti principali, con ultima revisione e data;\n4) stato dei lavori: cosa sembra completo, cosa manca o non è aggiornato;\n5) incongruenze o punti da verificare.\nNon inventare dati: quando qualcosa non si può dedurre, dillo.`;
  const testaD = domanda ? (en ? `You are a technical assistant. Answer the QUESTION below using ONLY the index and excerpts of the project folder «${amb}» that follow. Quote the file names you rely on; if the answer is not in the material, say so and suggest which files to open.\n\nQUESTION: ${domanda}`
    : `Sei un assistente tecnico. Rispondi alla DOMANDA qui sotto usando SOLO l'indice e gli estratti della cartella di progetto «${amb}» che seguono. Cita i nomi dei file su cui ti basi; se la risposta non è nel materiale, dillo e indica quali file aprire.\n\nDOMANDA: ${domanda}`) : '';
  let out = `${testaD || testa}\n\n=== ${en ? 'INDEX (path | size | modified)' : 'INDICE (percorso | dimensione | modifica)'} ===\n${righe.join('\n')}`;
  if (ultimi.length > LIM_INDICE) out += `\n… (${ultimi.length - LIM_INDICE} ${en ? 'more files' : 'file in più non elencati'})`;
  const IMPORTANTI = /relazion|report|leggimi|readme|sintesi|summary|elenco|registro|indice|index|specific|capitolat|computo|quadro|verbale|minute|cronoprogram|schedule|offerta|contratt|disciplinar|generale|general|descritt|tecnic/i;
  const leggibili = ultimi.filter((f) => ['PDF', 'DOC', 'XLS', 'TXT'].includes(f.cat) || ['docx', 'pptx', 'csv', 'md', 'txt'].includes(f.est));
  const punti = (f) => (IMPORTANTI.test(f.nome) ? 100 : 0) + (f.cat === 'PDF' || f.est === 'docx' ? 20 : 0) - relAmbito(f).split('/').length * 6 - Math.min(30, f.size / 2e6);
  const parole = domanda ? domanda.toLowerCase().split(/[^a-zà-ù0-9]+/).filter((w) => w.length > 3) : [];
  const puntiD = (f) => punti(f) + parole.filter((w) => f.rel.toLowerCase().includes(w)).length * 60;   // con una domanda: prima i file con le sue parole nel nome
  const scelti = leggibili.sort((a, b) => puntiD(b) - puntiD(a)).slice(0, MAX_ESTRATTI);
  out += `\n\n=== ${en ? 'EXCERPTS (first lines of the main documents)' : 'ESTRATTI (prime righe dei documenti principali)'} ===`;
  let n = 0;
  for (const f of scelti) {
    if (out.length > LIM_TOT) break;
    avanz(`Lettura ${++n}/${scelti.length}: ${f.nome}`);
    let t = '';
    try { t = await estraiTesto(f, LIM_FILE); } catch (e) { t = ''; }
    t = t.replace(/[ \t ]+/g, ' ').replace(/\s*\n\s*/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    if (t.length < 20) continue;
    out += `\n\n--- ${relAmbito(f)} (${data(f.mtime)}) ---\n${t.slice(0, LIM_FILE)}`;
  }
  return out;
}

async function byteDi(f, max = 60e6) {
  if (f.size > max) throw new Error('troppo grande');
  if (WEBAPP) return new Uint8Array(await (await blobDi(f.rel)).arrayBuffer());
  return new Uint8Array(await (await fetch(urlFile(f.rel))).arrayBuffer());
}
const testoXml = (xml) => xml.replace(/<\/w:p>|<\/a:p>|<w:br\/>|<w:tab\/>/g, '\n').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
async function estraiTesto(f, lim, tutto = false) {
  const e = f.est;
  if (f.cat === 'TXT' || ['csv', 'tsv', 'md'].includes(e)) {
    const b = await byteDi(f); return new TextDecoder('utf-8').decode(b.slice(0, lim * 3));
  }
  if (['docx', 'docm', 'pptx'].includes(e)) {
    const z = await JSZip.loadAsync(await byteDi(f, 40e6));
    if (e === 'pptx') {
      const sl = Object.keys(z.files).filter((k) => /^ppt\/slides\/slide\d+\.xml$/.test(k)).sort((a, b) => parseInt(a.match(/\d+/)) - parseInt(b.match(/\d+/))).slice(0, tutto ? 80 : 6);
      let t = ''; for (const k of sl) t += testoXml(await z.file(k).async('string')) + '\n'; return t;
    }
    const d = z.file('word/document.xml'); return d ? testoXml((await d.async('string')).slice(0, 400000)) : '';
  }
  if (['xlsx', 'xlsm', 'xls', 'ods', 'xlsb'].includes(e)) {
    const wb = XLSX.read(await byteDi(f, 30e6), { type: 'array', sheetRows: tutto ? 300 : 40, bookVBA: false });
    let t = 'Fogli: ' + wb.SheetNames.join(', ') + '\n';
    for (const nm of wb.SheetNames.slice(0, tutto ? 8 : 2)) t += `[${nm}]\n` + XLSX.utils.sheet_to_csv(wb.Sheets[nm], { FS: ' | ', blankrows: false }).slice(0, lim) + '\n';
    return t;
  }
  if (e === 'pdf') {
    const pdfjs = await caricaPdfjs();
    const doc = await pdfjs.getDocument({ data: await byteDi(f, 80e6), isEvalSupported: false }).promise;
    let t = '';
    for (let p = 1; p <= Math.min(tutto ? 60 : 3, doc.numPages) && t.length < lim; p++) {
      const c = await (await doc.getPage(p)).getTextContent();
      t += c.items.map((i) => i.str + (i.hasEOL ? '\n' : ' ')).join('') + '\n';
    }
    doc.destroy(); return t;
  }
  return '';
}
let _pdfjs = null;
function caricaPdfjs() {
  if (window.pdfjsLib) { pdfjsLib.GlobalWorkerOptions.workerSrc = 'lib/pdfjs/pdf.worker.min.js'; return Promise.resolve(pdfjsLib); }
  return (_pdfjs ??= new Promise((ok, ko) => {
    const s = document.createElement('script'); s.src = 'lib/pdfjs/pdf.min.js';
    s.onload = () => { pdfjsLib.GlobalWorkerOptions.workerSrc = 'lib/pdfjs/pdf.worker.min.js'; ok(pdfjsLib); };
    s.onerror = () => ko(new Error('pdf.js non disponibile')); document.head.append(s);
  }));
}

// ------------------------------------------------------------------ chiave API, Ollama, apertura di claude.ai
// Versione PC: la chiave sta solo su questo PC (cartella dati di Project Viewer) e le chiamate partono dal programma.
// App web: la chiave sta solo nella memoria del browser di questo dispositivo e la chiamata va diretta ad Anthropic.
async function statoIA() {
  if (WEBAPP) {
    const k = localStorage.getItem('pv-ia-chiave') || '';
    return { chiave: !!k, finale: k.slice(-4), modello: localStorage.getItem('pv-ia-modello') || 'claude-opus-5-5', ollama: null };
  }
  try { return await (await fetch('/api/ia_stato')).json(); } catch (e) { return { chiave: false, modello: 'claude-opus-5-5', ollama: null }; }
}
async function salvaIA(chiave, modello) {
  if (WEBAPP) {
    if (chiave !== null) { if (chiave) localStorage.setItem('pv-ia-chiave', chiave.trim()); else localStorage.removeItem('pv-ia-chiave'); }
    localStorage.setItem('pv-ia-modello', modello); return;
  }
  const r = await (await fetch('/api/ia_chiave', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chiave, modello }) })).json();
  if (r.errore) throw new Error(r.errore);
}
async function chiamaClaude(testo, IA) {
  if (!WEBAPP) {
    const r = await (await fetch('/api/ia_claude', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ testo, max_tokens: 8000 }) })).json();
    if (r.errore) throw new Error(r.errore); return r;
  }
  const modello = IA.modello in IA_PREZZI ? IA.modello : 'claude-opus-5-5';
  const corpo = { model: modello, max_tokens: 8000, messages: [{ role: 'user', content: testo }] };
  const intest = { 'content-type': 'application/json', 'x-api-key': localStorage.getItem('pv-ia-chiave') || '', 'anthropic-version': '2026-10-21', 'anthropic-dangerous-direct-browser-access': 'true' };
  if (modello !== 'claude-haiku-5-5') { corpo.fallbacks = 'default'; intest['anthropic-beta'] = 'server-side-fallback-2026-07-01'; }
  const risp = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: intest, body: JSON.stringify(corpo) });
  const j = await risp.json();
  if (!risp.ok) throw new Error(`Claude API ${risp.status}: ${(j.error && j.error.message) || ''}`);
  const t = (j.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim();
  if (j.stop_reason === 'refusal' && !t) throw new Error('La richiesta è stata rifiutata dal modello.');
  const p = IA_PREZZI[j.model] || IA_PREZZI[modello], u = j.usage || {};
  return { testo: t, modello: j.model || modello, input: u.input_tokens || 0, output: u.output_tokens || 0, costo: ((u.input_tokens || 0) * p[0] + (u.output_tokens || 0) * p[1]) / 1e6, troncato: j.stop_reason === 'max_tokens' };
}
async function chiamaOllama(testo, modello) {
  const r = await (await fetch('/api/ia_ollama', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ testo, modello }) })).json();
  if (r.errore) throw new Error(r.errore); return r;
}
function apriUrl(u) {
  if (WEBAPP) { window.open(u, '_blank', 'noopener'); return; }
  fetch('/api/apri_url?u=' + encodeURIComponent(u)).catch(() => window.open(u, '_blank', 'noopener'));
}

function dialogoChiave(dopo) {
  const vecchio = $('dlg-chiave'); if (vecchio) vecchio.remove();
  const inp = el('input', { type: 'password', autocomplete: 'off', spellcheck: 'false', 'data-gramm': 'false', placeholder: 'sk-ant-…', 'aria-label': 'Chiave Claude API', style: 'width:100%' });
  const sel = el('select', { 'aria-label': 'Modello' }, ...Object.keys(IA_PREZZI).map((m) => el('option', { value: m, text: `${IA_NOMI[m]} · ${IA_PREZZI[m][0]} $ / ${IA_PREZZI[m][1]} $ per milione di token (ingresso / uscita)` })));
  const info = el('div', { class: 'nota' });
  const chiudiD = () => d.remove();
  const d = el('div', { id: 'dlg-chiave', class: 'dlg-sfondo', onclick: (e) => { if (e.target === d) chiudiD(); } },
    el('div', { class: 'carta dlg' },
      el('h3', { text: 'Chiave Claude API (facoltativa)' }),
      el('div', { 'data-solo': 'it', html: `<p>Il riassunto <b>gratuito</b> non ha bisogno di nessuna chiave: «Copia e apri l'AI scelta» usa il tuo account (Claude, ChatGPT, Gemini, Copilot…).</p>
        <p>La chiave API serve solo per far fare il riassunto direttamente al programma. Si paga <b>a consumo</b>, separatamente dall'abbonamento claude.ai: tipicamente pochi centesimi per cartella. Prima di ogni invio vedi la stima del costo.</p>
        <ol><li>Apri la <a href="#" data-url="https://console.anthropic.com/">Console Anthropic</a> e accedi (o crea un account).</li>
        <li>In <i>Billing</i> acquista crediti prepagati (per esempio 5 $); puoi attivare la ricarica automatica.</li>
        <li>In <i>API Keys</i> crea una chiave, copiala e incollala qui sotto.</li></ol>
        <p>La stessa chiave vale anche in altri programmi: tutti consumano gli stessi crediti. ${WEBAPP ? 'La chiave resta solo in questo browser, su questo dispositivo.' : 'La chiave resta solo su questo PC, nella cartella dati di Project Viewer: non è mai nel programma né su GitHub.'} Non condividerla.</p>` }),
      el('div', { 'data-solo': 'en', html: `<p>The <b>free</b> summary needs no key: «Copy and open the chosen AI» uses your own account (Claude, ChatGPT, Gemini, Copilot…).</p>
        <p>An API key is only needed to let the program write the summary itself. It is <b>pay-as-you-go</b>, billed separately from the claude.ai subscription: typically a few cents per folder. You see the estimated cost before each request.</p>
        <ol><li>Open the <a href="#" data-url="https://console.anthropic.com/">Anthropic Console</a> and sign in (or create an account).</li>
        <li>Under <i>Billing</i> buy prepaid credits (for example $5); you can turn on auto-reload.</li>
        <li>Under <i>API Keys</i> create a key, copy it and paste it below.</li></ol>
        <p>The same key also works in other programs: they all use the same credits. ${WEBAPP ? 'The key stays only in this browser, on this device.' : 'The key stays only on this PC, in the Project Viewer data folder: never in the program or on GitHub.'} Do not share it.</p>` }),
      el('label', { text: 'Chiave' }), inp, el('label', { text: 'Modello' }), sel, info,
      el('div', { class: 'azioni' },
        el('button', { class: 'b primario', text: 'Salva', onclick: async () => { try { await salvaIA(inp.value ? inp.value : null, sel.value); chiudiD(); dopo && dopo(); } catch (e) { info.textContent = 'Errore: ' + e.message; } } }),
        el('button', { class: 'b', text: 'Rimuovi la chiave', onclick: async () => { await salvaIA('', sel.value); chiudiD(); dopo && dopo(); } }),
        el('button', { class: 'b', text: 'Chiudi', onclick: chiudiD }))));
  d.querySelectorAll('a[data-url]').forEach((a) => { a.onclick = (e) => { e.preventDefault(); apriUrl(a.dataset.url); }; });
  document.body.append(d);
  statoIA().then((s) => { sel.value = s.modello in IA_PREZZI ? s.modello : 'claude-opus-5-5'; info.textContent = s.chiave ? `Chiave impostata (····${s.finale || ''}). Lascia vuoto per mantenerla.` : 'Nessuna chiave impostata.'; });
  inp.focus();
}

function markdownSemplice(t) {      // titoli, grassetto, elenchi: quanto basta per leggere il riassunto
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  let html = '', lista = false;
  for (const r of esc(t).split('\n')) {
    const m = /^(#{1,4})\s+(.*)$/.exec(r), li = /^\s*(?:[-*•]|\d+[.)])\s+(.*)$/.exec(r);
    if (li) { if (!lista) { html += '<ul>'; lista = true; } html += '<li>' + li[1] + '</li>'; continue; }
    if (lista) { html += '</ul>'; lista = false; }
    if (m) html += `<h${Math.min(6, m[1].length + 2)}>${m[2]}</h${Math.min(6, m[1].length + 2)}>`;
    else if (r.trim()) html += '<p>' + r + '</p>';
  }
  if (lista) html += '</ul>';
  return html.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>');
}


// ------------------------------------------------------------------ 2.2 (14/12/2026) IA generica: una scheda con il testo da inviare
// o.titolo, o.sotto (riga sotto il titolo), o.prepara(avanz, domanda, tipo, argomento) -> testo o [{nome, testo}] (parti),
// o.nomeTxt, o.domanda (true: casella per la domanda), o.tipi [{v, nome, argomento, spiega}] + o.tipo (menu «Tipo di analisi»).
// Stesse tre strade del riassunto: claude.ai (gratis, si incolla), chiave API personale (stima del costo prima), Ollama locale.
function apriIA(o) {
  const f0 = { rel: '🤖 ' + o.titolo + ' ' + (o.chiave || ''), nome: '🤖 ' + o.titolo, dir: '', est: 'IA', cat: 'ALTRO', virtuale: true, size: 0, mtime: Date.now() / 1000 };
  const s0 = schede.find((s) => s.f.rel === f0.rel); if (s0) chiudi(s0);
  const s = nuovaScheda(f0); attiva_(s);
  const stato = el('div', { class: 'nota' }), esito = el('div', { class: 'ria-esito' });
  const testo = el('textarea', { class: 'ria-txt', spellcheck: 'false', 'data-gramm': 'false', 'aria-label': 'Testo per l\'IA', style: 'display:block' });
  const dom = o.domanda ? el('textarea', { class: 'ia-dom', rows: '3', placeholder: 'Scrivi la domanda (es. «Quali documenti citano la classe sismica e con quali valori?»)', 'data-gramm': 'false' }) : null;
  const bPrep = el('button', { class: 'b primario', text: o.domanda ? '① Prepara la domanda con i documenti' : '① Prepara il testo', onclick: prepara });
  // 2.3: tipo di analisi, argomento (esegetica), parti per i documenti lunghi
  const tipoDi = (v) => (o.tipi || []).find((x) => x.v === v) || (o.tipi || [])[0];
  const selTipo = o.tipi ? el('select', { class: 'ia-tipo', 'aria-label': 'Tipo di analisi' }, ...o.tipi.map((x) => el('option', { value: x.v, text: x.nome }))) : null;
  if (selTipo) selTipo.value = tipoDi(o.tipo).v;
  const spiegaTipo = el('div', { class: 'nota ia-spiega' });
  const arg = el('input', { class: 'ia-arg', type: 'text', placeholder: 'Argomento da approfondire (es. «ventilazione dei locali con idrogeno», «classe sismica»)', 'data-gramm': 'false', 'aria-label': 'Argomento' });
  const rigaArg = el('div', { class: 'ia-riga-arg', style: 'display:none' }, el('b', { text: 'Argomento:' }), arg);
  const selParte = el('select', { class: 'ia-parte', 'aria-label': 'Parte del documento' });
  const rigaParti = el('div', { class: 'ia-parti', style: 'display:none' }, el('b', { text: 'Documento lungo, diviso in parti:' }), selParte,
    el('span', { class: 'nota', text: 'Invia una parte alla volta (in claude.ai puoi incollarle una dopo l\'altra nella stessa chat).' }));
  let parti = null, cur = 0;
  selParte.onchange = () => { cur = +selParte.value; testo.value = parti[cur].testo; esito.innerHTML = ''; statoParte(); agg(); };
  function statoParte() { if (parti) stato.textContent = `Parte ${cur + 1} di ${parti.length} pronta: ${testo.value.length.toLocaleString('it-IT')} caratteri (circa ${Math.round(testo.value.length / 3.6).toLocaleString('it-IT')} token). Controllala prima di inviarla.`; }
  function cambiaTipo() {
    const t = tipoDi(selTipo.value); spiegaTipo.textContent = t.spiega || ''; rigaArg.style.display = t.argomento ? '' : 'none';
    testo.value = ''; parti = null; rigaParti.style.display = 'none'; esito.innerHTML = ''; stato.textContent = ''; agg();
    if (!t.argomento) prepara(); else { stato.textContent = 'Scrivi l\'argomento, poi premi «① Prepara il testo».'; arg.focus(); }
  }
  if (selTipo) selTipo.onchange = cambiaTipo;
  arg.addEventListener('keydown', (e) => { if (e.key === 'Enter') prepara(); });
  const bCopia = el('button', { class: 'b primario', text: '📋 Copia e apri l\'AI scelta', disabled: 'disabled', title: 'Copia il testo e apre l\'assistente scelto nel menu accanto: incolla (Ctrl+V) e invia. Gratis con il tuo account.', onclick: async () => { try { await navigator.clipboard.writeText(testo.value); } catch (e) { testo.select(); document.execCommand('copy'); } avvisoStampa(`Testo copiato. In ${AI_WEB[aiScelta()][0]} incolla (Ctrl+V) e invia.`, false, 10000); apriAI(); } });
  const bSalva = el('button', { class: 'b', text: '💾 Salva .txt', disabled: 'disabled', onclick: () => { const a = el('a', { href: URL.createObjectURL(new Blob([testo.value], { type: 'text/plain;charset=utf-8' })), download: (o.nomeTxt || 'Testo_per_Claude').replace(/[\\/:*?"<>|]+/g, '_').slice(0, 80) + '.txt' }); document.body.append(a); a.click(); a.remove(); } });
  const bApi = el('button', { class: 'b', text: '⚡ Invia con la mia chiave API', disabled: 'disabled', onclick: inviaApi });
  const bOll = el('button', { class: 'b', text: '🖥 Modello locale (Ollama)', style: 'display:none', onclick: () => esegui(() => chiamaOllama(testo.value, IA.ollama[0]), 'modello locale ' + IA.ollama[0]) });
  const bChiave = el('button', { class: 'b', text: '⚙ Chiave API…', onclick: () => dialogoChiave(agg) });
  let IA = { chiave: false, modello: 'claude-opus-5-5', ollama: null };
  s.vista.innerHTML = '';
  s.vista.append(el('div', { class: 'conf-wrap ria' },
    el('div', { class: 'conf-barra' }, el('b', { text: '🤖 ' + o.titolo }), el('span', { class: 'conf-ab', text: o.sotto || '' })),
    el('section', { class: 'ria-b' }, el('div', { class: 'ria-ia' },
      el('p', { class: 'nota', html: 'Il testo qui sotto è quello che verrà inviato: puoi leggerlo e modificarlo. <b>Gratis</b> con claude.ai (copia e incolla), oppure con la tua <b>chiave API</b> (a consumo, stima del costo prima dell\'invio) o con un modello locale (Ollama). Nulla esce dal PC finché non premi un pulsante di invio.' }),
      selTipo ? el('div', { class: 'ia-riga-tipo' }, el('b', { text: 'Tipo di analisi:' }), selTipo, spiegaTipo) : '', rigaArg,
      dom || '', el('div', { class: 'conf-barra' }, bPrep, bCopia, selettoreAI(), bSalva, el('span', { class: 'sep' }), bApi, bOll, bChiave), stato, rigaParti, testo, esito))));
  if (selTipo) cambiaTipo(); else { agg(); if (!o.domanda) prepara(); }
  async function agg() {
    IA = await statoIA(); const pronto = testo.value.length > 20;
    bApi.disabled = !IA.chiave || !pronto; bApi.title = IA.chiave ? `Invia a ${IA_NOMI[IA.modello] || IA.modello} con la tua chiave (····${IA.finale || ''})` : 'Prima imposta la tua chiave con «⚙ Chiave API…»';
    bOll.style.display = IA.ollama && IA.ollama.length ? '' : 'none'; bOll.disabled = !pronto; bCopia.disabled = bSalva.disabled = !pronto;
  }
  async function prepara() {
    if (dom && !dom.value.trim()) { stato.textContent = 'Scrivi prima la domanda.'; dom.focus(); return; }
    const tipo = selTipo ? tipoDi(selTipo.value) : null;
    if (tipo && tipo.argomento && !arg.value.trim()) { stato.textContent = 'Scrivi prima l\'argomento.'; arg.focus(); return; }
    bPrep.disabled = true; esito.innerHTML = ''; parti = null; rigaParti.style.display = 'none';
    try {
      const r = await o.prepara((t) => { stato.textContent = t; }, dom ? dom.value.trim() : '', tipo ? tipo.v : '', arg.value.trim());
      if (Array.isArray(r) && r.length > 1) {
        parti = r; cur = 0; selParte.innerHTML = ''; r.forEach((x, i) => selParte.append(el('option', { value: String(i), text: x.nome })));
        rigaParti.style.display = ''; testo.value = r[0].testo; statoParte();
      } else {
        testo.value = Array.isArray(r) ? (r[0] ? r[0].testo : '') : r;
        stato.textContent = `Testo pronto: ${testo.value.length.toLocaleString('it-IT')} caratteri (circa ${Math.round(testo.value.length / 3.6).toLocaleString('it-IT')} token). Controllalo prima di inviarlo.`;
      }
    } catch (e) { stato.textContent = 'Errore: ' + e.message; }
    bPrep.disabled = false; agg();
  }
  testo.addEventListener('input', () => { if (parti) parti[cur].testo = testo.value; agg(); });
  async function inviaApi() {
    const p = IA_PREZZI[IA.modello] || IA_PREZZI['claude-opus-5-5'], tIn = Math.round(testo.value.length / 3.6), tOut = 3000, st = (tIn * p[0] + tOut * p[1]) / 1e6;
    if (!confirm(`Inviare il testo a ${IA_NOMI[IA.modello] || IA.modello} con la tua chiave API?\n\nCirca ${tIn.toLocaleString('it-IT')} token in ingresso + ~${tOut} in uscita.\nCosto stimato: circa ${st.toFixed(2)} $ (sui tuoi crediti API).`)) return;
    await esegui(() => chiamaClaude(testo.value, IA), 'Claude');
  }
  async function esegui(fn, chi) {
    bApi.disabled = bOll.disabled = true; esito.innerHTML = '';
    esito.append(el('div', { class: 'attesa' }, el('div', { class: 'rotella' }), el('div', { text: `Risposta in corso con ${chi}…` })));
    try {
      const r = await fn(); esito.innerHTML = '';
      esito.append(el('div', { class: 'nota', text: `Risposta di ${r.modello}` + (r.input ? ` · ${r.input.toLocaleString('it-IT')} token in ingresso, ${r.output.toLocaleString('it-IT')} in uscita · costo circa ${(r.costo || 0).toFixed(3)} $` : '') + (r.troncato ? ' · interrotta per lunghezza' : '') }),
        el('div', { class: 'ria-md', 'data-pv-no-i18n': '', html: markdownSemplice(r.testo) }),
        el('button', { class: 'b', text: '📋 Copia la risposta', onclick: () => navigator.clipboard.writeText(r.testo) }));
    } catch (e) { esito.innerHTML = ''; esito.append(el('div', { class: 'avviso', text: 'Errore: ' + e.message })); }
    agg();
  }
  return s;
}
window.apriIA = apriIA;
const LEGGIBILE_IA = (f) => ['PDF', 'DOC', 'XLS', 'TXT'].includes(f.cat) || ['docx', 'docm', 'pptx', 'csv', 'md', 'txt', 'xlsx', 'xlsm', 'xls', 'ods'].includes(f.est);
function riassumiFile(f) {        // riassunto di un solo documento (fino a ~60.000 caratteri di testo)
  apriIA({ titolo: 'Riassunto di ' + f.nome, chiave: f.rel, sotto: f.rel, nomeTxt: 'Riassunto_' + f.nome + '_per_Claude', prepara: async (avanz) => {
    avanz('Lettura del documento…'); let t = await estraiTesto(f, 60000, true);
    t = t.replace(/[ \t ]+/g, ' ').replace(/\s*\n\s*/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    if (t.length < 20) throw new Error('nel file non c\'è testo leggibile (forse è una scansione o un disegno)');
    const en = INGLESE();
    return (en ? `You are a technical assistant. Summarise the document «${f.nome}» (${data(f.mtime)}) with short headings and bullet lists: purpose, main contents and figures, decisions/requirements, open points or inconsistencies. Do not invent data.`
      : `Sei un assistente tecnico. Riassumi il documento «${f.nome}» (${data(f.mtime)}) con titoli brevi ed elenchi puntati: scopo, contenuti e valori principali, decisioni e prescrizioni, punti aperti o incongruenze. Non inventare dati.`)
      + `\n\n=== ${f.rel} ===\n` + t.slice(0, 60000) + (t.length > 60000 ? '\n… (testo interrotto)' : '');
  } });
}
function chiediProgetto() {
  const fs = fileAmbito(), amb = capitolo || nomeProgetto();
  apriIA({ titolo: 'Chiedi al progetto', chiave: amb, sotto: capitolo ? `Capitolo: ${capitolo}` : `Tutto il progetto: ${amb}`, domanda: true, nomeTxt: 'Domanda_' + amb + '_per_Claude',
    prepara: async (avanz, d) => {
      const base = await preparaTesto(fs, amb, avanz, d);
      return base;
    } });
}

{ const b = $('b-riassunto'); if (b) b.onclick = apriRiassunto; }
{ const b = $('b-chiedi'); if (b) b.onclick = chiediProgetto; }

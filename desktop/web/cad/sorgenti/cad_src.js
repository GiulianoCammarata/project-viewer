// PROJECT VIEWER - visualizzatore DWG/DXF/DGN - versione 1.1 (12/12/2026)
// 1.1.1: campiture piene disegnate sotto testi e linee (patch dxf-viewer in sorgenti), colori originali (solo bianco/nero invertiti);
// sfondo BIANCO predefinito (come la carta): i testi colore 7 sopra campiture chiare restano leggibili; scelta ricordata.
// 1.1: immagine di stampa ad alta risoluzione (3x) su fondo bianco, usata da Stampa e da Stampa con Windows.
// dxf-viewer (MPL-2.0) + three.js (MIT); DWG letti da LibreDWG compilato in WebAssembly (GPL-3.0), tutto locale.
import { DxfViewer } from 'dxf-viewer';
import * as three from 'three';

const $ = (id) => document.getElementById(id);
const par = new URLSearchParams(location.search);
const rel = par.get('f') || '';
const nome = rel.split('/').pop();
const est = (par.get('e') || nome.split('.').pop() || '').toLowerCase();   // 1.9.4: e=dxf quando il DWG è già convertito da ODA
const FONTS = ['../fonts/DejaVuSans.ttf'];
let viewer = null, sfondoNero = localStorage.getItem('pv-cad-sfondo') === 'nero', misura = null, unitaTxt = '';

function stato(t, errore = false) {
  const s = $('stato'); s.textContent = t; s.style.display = t ? 'flex' : 'none';
  s.classList.toggle('errore', errore);
}
function hud(t) { $('hud').textContent = t; }
const urlFile = (r) => '/file/' + r.split('/').map(encodeURIComponent).join('/');

// ------------------------------------------------------------- DWG -> DXF con LibreDWG (WebAssembly)
async function dwgInDxf(bytes) {
  const { default: createModule } = await import('./libredwg-web.js');
  const m = await createModule({ print: () => {}, printErr: () => {}, locateFile: (p) => new URL(p, location.href).href });
  m.FS.writeFile('in.dwg', new Uint8Array(bytes));
  const r = m.dwg_read_file('in.dwg');
  if (r.error >= 128) throw new Error(`LibreDWG non riesce a leggere il DWG (codice ${r.error}).`);
  const w = m.dwg_write_dxf('in.dwg', 'out.dxf');
  let out;
  try { out = m.FS.readFile('out.dxf'); } catch (e) { throw new Error(`Conversione DWG→DXF non riuscita (codice ${w}).`); }
  return out;
}

// ------------------------------------------------------------- codifica del testo (DXF precedenti al 2007 = codepage)
function codifica(bytes) {
  const testa = new TextDecoder('latin1').decode(bytes.subarray(0, Math.min(bytes.length, 200000)));
  const ver = /\$ACADVER\s*\r?\n\s*1\s*\r?\n\s*(AC\d+)/.exec(testa)?.[1] || '';
  const cp = /\$DWGCODEPAGE\s*\r?\n\s*3\s*\r?\n\s*(\S+)/.exec(testa)?.[1] || '';
  const ins = /\$INSUNITS\s*\r?\n\s*70\s*\r?\n\s*(\d+)/.exec(testa)?.[1];
  unitaTxt = { 1: 'pollici', 2: 'piedi', 4: 'mm', 5: 'cm', 6: 'm' }[ins] || '';
  if (ver && ver >= 'AC1021') return { enc: 'utf-8', ver };
  const n = /(\d{3,4})/.exec(cp)?.[1];
  return { enc: n ? 'windows-' + n : 'windows-1252', ver };
}
const VERSIONI = { AC1009: 'R12', AC1012: 'R13', AC1014: 'R14', AC1015: '2000', AC1018: '2004', AC1021: '2007', AC1024: '2010', AC1027: '2013', AC1032: '2018' };

// ------------------------------------------------------------- caricamento
async function carica() {
  document.title = nome + ' · Project Viewer';
  $('titolo').textContent = nome;
  try {
    let bytes;
    if (est === 'dgn') {
      stato('Conversione DGN in corso (GDAL)…');
      const r = await (await fetch('/api/converti?a=dxf&p=' + encodeURIComponent(rel))).json();
      if (r.errore) throw new Error(r.errore);
      bytes = new Uint8Array(await (await fetch(r.url)).arrayBuffer());
    } else {
      stato('Lettura del file…');
      const resp = await fetch(par.get('u') || urlFile(rel)); if (!resp.ok) throw new Error('File non leggibile (' + resp.status + ')');
      bytes = new Uint8Array(await resp.arrayBuffer());
      if (est === 'dwg') {
        const sig = new TextDecoder('latin1').decode(bytes.subarray(0, 6));
        stato(`Conversione DWG (${sig}) in DXF con LibreDWG…`);
        await new Promise((r) => setTimeout(r, 20));
        const t0 = performance.now();
        bytes = await dwgInDxf(bytes);
        $('info').dataset.conv = `DWG ${sig} convertito in ${((performance.now() - t0) / 1000).toFixed(1)} s`;
      }
    }
    const { enc, ver } = codifica(bytes);
    stato('Costruzione del disegno…');
    viewer = new DxfViewer($('vista'), {
      clearColor: new three.Color(sfondoNero ? '#1b1f23' : '#ffffff'), autoResize: true, colorCorrection: false, blackWhiteInversion: true,
      preserveDrawingBuffer: true, fileEncoding: enc, pointerMoveEvent: true,
    });
    const url = URL.createObjectURL(new Blob([bytes]));
    await viewer.Load({ url, fonts: FONTS, workerFactory: () => new Worker('./cad-worker.js'),
      progressCbk: (fase, n, tot) => stato({ font: 'Caratteri…', fetch: 'Lettura…', parse: 'Analisi del DXF…', prepare: 'Preparazione…' }[fase] + (tot ? ` ${Math.round(100 * n / tot)}%` : '')) });
    URL.revokeObjectURL(url);
    { // 1.1.1: il renderer non ordina (sortObjects=false): campiture piene (renderOrder -1) in testa alla scena, sotto testi e linee
      const sc = viewer.GetScene(); const ch = sc.children.map((o, i) => [o, i]);
      ch.sort((a, b) => (a[0].renderOrder - b[0].renderOrder) || (a[1] - b[1])); sc.children.length = 0; ch.forEach(([o]) => sc.children.push(o)); viewer.Render();
    }
    stato('');
    const b = viewer.GetBounds();
    $('info').textContent = [ver ? 'DXF ' + (VERSIONI[ver] || ver) : '', $('info').dataset.conv || '', unitaTxt ? 'unità: ' + unitaTxt : '',
      b ? `estensione ${fmt(b.maxX - b.minX)} × ${fmt(b.maxY - b.minY)}` : ''].filter(Boolean).join(' · ');
    pannelloLayer();
    eventi();
    hud('Trascina con il tasto sinistro per spostare, rotella per zoom. Misura: due clic.');
  } catch (e) {
    console.error(e);
    stato('Impossibile visualizzare il disegno: ' + e.message, true);
    $('alternative').style.display = 'block';
  }
}
const fmt = (v) => (Math.abs(v) >= 1000 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(2) : v.toFixed(3)).replace('.', ',');

// ------------------------------------------------------------- layer
function pannelloLayer() {
  const L = viewer.GetLayers(true).sort((a, b) => a.displayName.localeCompare(b.displayName, 'it', { numeric: true }));
  const box = $('layer'); box.innerHTML = '';
  $('n-layer').textContent = L.length;
  for (const l of L) {
    const r = document.createElement('label'); r.className = 'riga';
    const c = document.createElement('input'); c.type = 'checkbox'; c.checked = true;
    c.onchange = () => viewer.ShowLayer(l.name, c.checked);
    const sw = document.createElement('span'); sw.className = 'sw'; sw.style.background = '#' + l.color.toString(16).padStart(6, '0');
    const t = document.createElement('span'); t.textContent = l.displayName; t.title = l.displayName;
    r.append(c, sw, t); box.append(r);
  }
}
function tuttiLayer(v) { document.querySelectorAll('#layer input').forEach((c) => { c.checked = v; c.onchange(); }); }
$('filtro-layer').oninput = (e) => {
  const q = e.target.value.toLowerCase();
  document.querySelectorAll('#layer .riga').forEach((r) => { r.style.display = r.textContent.toLowerCase().includes(q) ? '' : 'none'; });
};

// ------------------------------------------------------------- misura e coordinate
function eventi() {
  const o = viewer.GetOrigin();
  viewer.Subscribe('pointermove', (e) => {
    const p = e.detail.position; $('coord').textContent = `X ${fmt(p.x + o.x)}   Y ${fmt(p.y + o.y)}`;
    if (misura?.a && misura.linea) { aggiornaLinea(misura.a, p); }
  });
  let giu = null;
  viewer.Subscribe('pointerdown', (e) => { giu = e.detail.canvasCoord; });
  viewer.Subscribe('pointerup', (e) => {
    if (!misura || !giu) return;
    const c = e.detail.canvasCoord; if (Math.hypot(c.x - giu.x, c.y - giu.y) > 4) return;   // era un trascinamento
    const p = e.detail.position;
    if (!misura.a) { misura.a = p; creaLinea(p); hud('Secondo punto…'); }
    else {
      aggiornaLinea(misura.a, p);
      const dx = p.x - misura.a.x, dy = p.y - misura.a.y;
      hud(`Distanza ${fmt(Math.hypot(dx, dy))}${unitaTxt ? ' ' + unitaTxt : ''}   (Δx ${fmt(dx)}  Δy ${fmt(dy)})  — clic per una nuova misura`);
      misura.a = null; misura.linea = null;
    }
  });
}
function creaLinea(p) {
  const g = new three.BufferGeometry().setFromPoints([new three.Vector3(p.x, p.y, 0), new three.Vector3(p.x, p.y, 0)]);
  misura.linea = new three.Line(g, new three.LineBasicMaterial({ color: 0xff3b30 }));
  misura.oggetti.push(misura.linea); viewer.GetScene().add(misura.linea); viewer.Render();
}
function aggiornaLinea(a, b) {
  const pos = misura.linea.geometry.attributes.position; pos.setXYZ(1, b.x, b.y, 0); pos.needsUpdate = true; viewer.Render();
}
$('b-misura').onclick = () => {
  if (misura) { for (const l of misura.oggetti) viewer.GetScene().remove(l); misura = null; viewer?.Render(); $('b-misura').setAttribute('aria-pressed', 'false'); hud('Misura disattivata.'); return; }
  misura = { a: null, linea: null, oggetti: [] }; $('b-misura').setAttribute('aria-pressed', 'true'); hud('Misura: clic sul primo punto.');
};

// ------------------------------------------------------------- comandi
$('b-adatta').onclick = () => { const b = viewer?.GetBounds(), o = viewer?.GetOrigin(); if (b) viewer.FitView(b.minX - o.x, b.maxX - o.x, b.minY - o.y, b.maxY - o.y, 0.05); };
$('b-sfondo').onclick = () => {
  sfondoNero = !sfondoNero; localStorage.setItem('pv-cad-sfondo', sfondoNero ? 'nero' : 'bianco'); viewer?.SetClearColor(new three.Color(sfondoNero ? '#1b1f23' : '#ffffff'));
  $('b-sfondo').textContent = sfondoNero ? 'Sfondo bianco' : 'Sfondo scuro';
};
$('b-sfondo').textContent = sfondoNero ? 'Sfondo bianco' : 'Sfondo scuro';
$('b-tutti').onclick = () => tuttiLayer(true);
$('b-nessuno').onclick = () => tuttiLayer(false);
function immagine(scala = 1) {
  const r = viewer.GetRenderer(), pr = r.getPixelRatio();
  const k = Math.min(scala, 8192 / Math.max(viewer.canvasWidth * pr, viewer.canvasHeight * pr));
  if (k > 1) { r.setPixelRatio(pr * k); r.setSize(viewer.canvasWidth, viewer.canvasHeight); }
  viewer.Render(); const url = viewer.GetCanvas().toDataURL('image/png');
  if (k > 1) { r.setPixelRatio(pr); r.setSize(viewer.canvasWidth, viewer.canvasHeight); viewer.Render(); }
  return url;
}
window.immagineStampa = (scala = 3) => {      // fondo bianco, alta risoluzione
  const nero = sfondoNero; if (nero) $('b-sfondo').onclick();
  const url = immagine(scala); if (nero) $('b-sfondo').onclick();
  return url;
};
$('b-png').onclick = () => { const a = document.createElement('a'); a.href = immagine(); a.download = nome.replace(/\.\w+$/, '') + '.png'; a.click(); };
window.stampa = () => {
  const img = window.immagineStampa(3);
  const w = window.open('', '_blank');
  w.document.write(`<!DOCTYPE html><title>${nome}</title><style>@page{size:landscape;margin:8mm}body{margin:0;font:11px system-ui}img{width:100%;max-height:95vh;object-fit:contain}</style>` +
    `<img src="${img}"><div>${nome} — vista corrente — ${new Date().toLocaleString('it-IT')}</div>`);
  w.document.close(); w.onload = () => { w.focus(); w.print(); };
};
$('b-stampa').onclick = () => window.stampa();
$('b-apri').onclick = () => fetch('/api/apri?p=' + encodeURIComponent(rel));
$('b-layer').onclick = () => { const a = document.body.classList.toggle('senza-layer'); $('b-layer').setAttribute('aria-pressed', String(!a)); };
addEventListener('keydown', (e) => { if (e.key === 'Escape' && misura) $('b-misura').onclick(); });
if (window.top !== window) $('titolo').style.display = 'none';   // dentro Project Viewer il nome è già nella barra
carica();

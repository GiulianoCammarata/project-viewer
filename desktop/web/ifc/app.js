// 1.7 (13/12/2026): Cammina/Vola partono dentro l edificio (esclusi elementi lontani), guardarsi intorno trascinando, pulsanti di movimento su iPad/Android.
// PROJECT VIEWER - modulo IFC 3D - versione 1.8 (14/12/2026)
// 1.8 (14/12/2026): pannelli laterali a scomparsa (☰ Modelli, ☰ Proprietà), caratteri dei pannelli più piccoli.
// 1.2 (13/12/2026): terreno semitrasparente a quota 0 e griglia adattati all'estensione dei modelli caricati (prima griglia
//      fissa 200 m: le reti esterne lunghe centinaia di metri sembravano salire in aria per effetto prospettico). Tasto T.
// 1.1: piani (solo/pianta/esploso), immagine di stampa ad alta risoluzione per la stampa con Windows.
// Visualizzatore IFC di Project Viewer (three.js + web-ifc): legge l'elenco IFC
// della cartella di progetto scelta, apre il file indicato da ?f=..., stampa e salva la vista.
// three.js + web-ifc locali (cartella lib), nessuna connessione necessaria.
// Coordinate: three.js è Y-alto; IFC (x est, y nord, z quota) -> three (x, z, -y).
import * as THREE from 'three';
import { OrbitControls } from './lib/OrbitControls.js';
import { PointerLockControls } from './lib/PointerLockControls.js';
import * as WEBIFC from './lib/web-ifc-api.js';

const $ = (id) => document.getElementById(id);
const DISC = {   // sigla: [colore, descrizione, opacità iniziale]
  ARC: ['#b9b3a6', 'Architettonico', 0.35], STR: ['#9e9e9e', 'Strutture', 1], EST: ['#8d6e63', 'Opere esterne', 0.6],
  HVAC: ['#2e86de', 'HVAC', 1], H2: ['#ff7300', 'Idrogeno H2', 1], ACS: ['#8e44ad', 'Idrico-sanitario ACS', 1],
  GAS: ['#27ae60', 'Gas di servizio', 1], ELE: ['#f1c40f', 'Elettrico', 1], ALTRO: ['#90a4ae', 'Altro', 1],
};
const COL_CLASSE = { IfcPipeSegment: null, IfcDuctSegment: '#2e86de', IfcAirTerminal: '#5dade2', IfcUnitaryEquipment: '#16a085',
  IfcChiller: '#16a085', IfcValve: '#d50000', IfcColumn: '#37474f', IfcBeam: '#37474f', IfcMember: '#37474f' };

// ---------------------------------------------------------------- scena
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, logarithmicDepthBuffer: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.localClippingEnabled = true;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0xdfe7e3);
const camera = new THREE.PerspectiveCamera(55, 1, 0.05, 3000);
camera.position.set(60, 60, 60);
scene.add(new THREE.HemisphereLight(0xffffff, 0x8a9a90, 1.1));
const sole = new THREE.DirectionalLight(0xffffff, 1.4); sole.position.set(40, 80, 30); scene.add(sole);
let griglia = new THREE.GridHelper(200, 100, 0x9fb0a6, 0xc4cfc9); griglia.position.y = -0.31; scene.add(griglia);
// Terreno (13/12/2026): piano semitrasparente al piano di campagna (quota 0 = 144,00 m s.l.m.) esteso a tutto il modello,
// così le reti interrate (allaccio MT a -1,00 m, plinti, pozzetti) si vedono SOTTO il terreno e non "per aria".
// Griglia e terreno si adattano all'estensione dei modelli caricati. Tasto T: mostra/nasconde il terreno.
const terreno = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: 0x9db38f, transparent: true, opacity: 0.38, depthWrite: false, side: THREE.DoubleSide }));
terreno.position.y = -0.31; terreno.renderOrder = 1; scene.add(terreno);
function adattaTerreno() {
  const b = new THREE.Box3(); for (const m of modelli) b.expandByObject(m.gruppo); if (b.isEmpty()) return;
  const c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3());
  const passo = Math.max(s.x, s.z) > 300 ? 10 : 2;
  const lato = Math.ceil((Math.max(s.x, s.z, 100) * 1.15) / (passo * 2)) * passo * 2;
  scene.remove(griglia); griglia.geometry.dispose();
  const gv = griglia.visible; griglia = new THREE.GridHelper(lato, lato / passo, 0x9fb0a6, 0xc4cfc9);
  griglia.visible = gv; griglia.position.set(c.x, -0.31, c.z); scene.add(griglia);
  terreno.scale.set(lato, 1, lato); terreno.position.set(c.x, -0.31, c.z);
  camera.far = Math.max(3000, lato * 4); camera.updateProjectionMatrix();
}
addEventListener('keydown', (e) => { if (e.code === 'KeyT' && !(e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName))) terreno.visible = !terreno.visible; });
const orbit = new OrbitControls(camera, canvas); orbit.enableDamping = true; orbit.dampingFactor = 0.12;
const plc = new PointerLockControls(camera, canvas);
const sezione = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1e6);
const piani = [];                                   // [] = nessuna sezione; [sezione] = attiva

function ridimensiona() {
  const r = $('vista').getBoundingClientRect();
  renderer.setSize(r.width, r.height, false); camera.aspect = r.width / r.height; camera.updateProjectionMatrix();
}
addEventListener('resize', ridimensiona); ridimensiona();
if (window.ResizeObserver) new ResizeObserver(() => ridimensiona()).observe($('vista'));   // 1.8: pannelli a scomparsa

// ---------------------------------------------------------------- web-ifc
const api = new WEBIFC.IfcAPI();
api.SetWasmPath(new URL('./lib/', location.href).href, true);
const pronto = api.Init();

const modelli = [];        // {id, nome, gruppo, elementi: Map(expressID -> info)}
const oggetti = [];        // mesh visibili (per raycast)
const locali = [];         // {nome, box}
let selezionato = null;

function disciplina(nome, file, classe) {
  const s = (nome || '').split('-')[0].toUpperCase();
  if (DISC[s]) return s;
  const f = file.toUpperCase();
  if (f.includes('H2')) return 'H2';
  if (f.includes('HVAC')) return 'HVAC';
  if (f.includes('ACS') || f.includes('IDRIC')) return 'ACS';
  if (f.includes('ESTERN')) return 'EST';
  if (f.includes('STRUTT') || f.includes('STR_')) return 'STR';
  if (f.includes('ELE')) return 'ELE';
  if (f.includes('GAS')) return 'GAS';
  if (/IFC(WALL|SLAB|DOOR|WINDOW|ROOF|STAIR|COVERING|RAILING)/i.test(classe) || f.includes('PALAZZ') || f.includes('ARCH')) return 'ARC';
  return /IFC(COLUMN|BEAM|FOOTING|PILE)/i.test(classe) ? 'STR' : 'ALTRO';
}

async function caricaIFC(dati, nomeFile) {
  await pronto;
  $('attesa').style.display = 'flex';
  await new Promise((r) => setTimeout(r, 30));
  try {
    const id = api.OpenModel(new Uint8Array(dati), { COORDINATE_TO_ORIGIN: false });
    const gruppo = new THREE.Group(); gruppo.name = nomeFile;
    const mod = { id, nome: nomeFile, gruppo, elementi: new Map() };
    const info = (eid) => {
      if (!mod.elementi.has(eid)) {
        const l = api.GetLine(id, eid);
        const classe = api.GetNameFromTypeCode(l.type);
        const nome = l.Name?.value || '';
        mod.elementi.set(eid, { eid, classe, nome, lungo: l.LongName?.value || '', disc: disciplina(nome, nomeFile, classe), mesh: [] });
      }
      return mod.elementi.get(eid);
    };
    const costruisci = (mesh, cb) => {
      const pg = mesh.geometries;
      for (let i = 0; i < pg.size(); i++) {
        const g = pg.get(i);
        const geo = api.GetGeometry(id, g.geometryExpressID);
        const v = api.GetVertexArray(geo.GetVertexData(), geo.GetVertexDataSize());
        const ix = api.GetIndexArray(geo.GetIndexData(), geo.GetIndexDataSize());
        const pos = new Float32Array(v.length / 2), nor = new Float32Array(v.length / 2);
        for (let k = 0, j = 0; k < v.length; k += 6, j += 3) {
          pos[j] = v[k]; pos[j + 1] = v[k + 1]; pos[j + 2] = v[k + 2]; nor[j] = v[k + 3]; nor[j + 1] = v[k + 4]; nor[j + 2] = v[k + 5];
        }
        const bg = new THREE.BufferGeometry();
        bg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); bg.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
        bg.setIndex(new THREE.BufferAttribute(new Uint32Array(ix), 1));
        const m = new THREE.Matrix4().fromArray(g.flatTransformation);
        bg.applyMatrix4(m); bg.computeBoundingSphere(); bg.computeBoundingBox();
        cb(bg, g.color);
        geo.delete();
      }
    };
    api.StreamAllMeshes(id, (mesh) => {
      const el = info(mesh.expressID);
      costruisci(mesh, (bg, c) => {
        const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, clippingPlanes: piani });
        mat.userData.ifc = new THREE.Color(c.x, c.y, c.z); mat.userData.alfa = c.w;
        const me = new THREE.Mesh(bg, mat); me.userData = { mod, el };
        el.mesh.push(me); gruppo.add(me); oggetti.push(me);
      });
    });
    // locali (IfcSpace): non disegnati, servono per i punti di vista
    try {
      api.StreamAllMeshesWithTypes(id, [WEBIFC.IFCSPACE], (mesh) => {
        const el = info(mesh.expressID); const box = new THREE.Box3();
        costruisci(mesh, (bg) => { box.union(bg.boundingBox); bg.dispose(); });
        if (!box.isEmpty()) locali.push({ nome: (el.lungo || el.nome).replace(/^ARC-/, ''), box, file: nomeFile });
      });
    } catch (e) { console.warn('IfcSpace non letti', e); }
    scene.add(gruppo); modelli.push(mod);
    try { leggiPiani(mod); } catch (e) { console.warn('Piani non letti', e); }
    aggiornaPiani();
    aggiornaPannelli(); applicaStili(); adattaTerreno(); if (modelli.length === 1) adatta(); aggiornaViste(); aggiornaSezione();
    hud(`${nomeFile}: ${mod.elementi.size} elementi caricati.`);
  } catch (e) {
    console.error(e); hud(`Errore nel caricamento di ${nomeFile}: ${e.message || e}`);
  } finally { $('attesa').style.display = 'none'; }
}

// ---------------------------------------------------------------- stato visibilità / stile
const statoDisc = {};      // sigla -> {vis, alfa, colDisc}
const statoClasse = {};    // classe -> vis
let coloriDisciplina = true;
const nascosti = new Set(), trasparenti = new Set();
let isolato = null;

function tuttiEl() { return modelli.flatMap((m) => [...m.elementi.values()]).filter((e) => e.mesh.length); }

function applicaStili() {
  for (const el of tuttiEl()) {
    const sd = statoDisc[el.disc] || { vis: true, alfa: 1 };
    const vis = sd.vis && statoClasse[el.classe] !== false && !nascosti.has(el) && (!isolato || isolato.has(el)) && pianoVisibile(el);
    for (const me of el.mesh) {
      const mat = me.material; me.visible = vis;
      const sel = selezionato === el;
      let col = mat.userData.ifc;
      if (coloriDisciplina && el.disc !== 'ARC' && el.disc !== 'ALTRO') {
        const c = (el.disc === 'HVAC' && COL_CLASSE[el.classe]) || (el.classe === 'IfcValve' ? '#d50000' : null) ||
          (el.disc === 'EST' && COL_CLASSE[el.classe]) || DISC[el.disc][0];
        col = new THREE.Color(c);
        if (el.disc === 'HVAC' && el.classe === 'IfcPipeSegment') col = new THREE.Color(/calda|AC /i.test(el.nome) ? '#e74c3c' : '#c0392b');
      }
      mat.color.copy(sel ? new THREE.Color('#ffd400') : col);
      mat.emissive = new THREE.Color(sel ? 0x554400 : 0x000000);
      let a = Math.min(sd.alfa, mat.userData.alfa ?? 1);
      if (trasparenti.has(el)) a = Math.min(a, 0.2);
      if (sel) a = 1;
      mat.transparent = a < 0.999; mat.opacity = a; mat.depthWrite = a >= 0.999;
      mat.needsUpdate = true;
    }
  }
}

function aggiornaPannelli() {
  const els = tuttiEl();
  const perDisc = {}, perClasse = {};
  for (const e of els) { perDisc[e.disc] = (perDisc[e.disc] || 0) + 1; perClasse[e.classe] = (perClasse[e.classe] || 0) + 1; }
  const d = $('discipline'); d.innerHTML = '';
  const c0 = document.createElement('div'); c0.className = 'riga';
  c0.innerHTML = `<input type="checkbox" id="col-disc" ${coloriDisciplina ? 'checked' : ''}><label for="col-disc">Colori per disciplina (altrimenti colori IFC)</label>`;
  d.append(c0); c0.querySelector('input').onchange = (ev) => { coloriDisciplina = ev.target.checked; applicaStili(); };
  for (const s of Object.keys(DISC).filter((k) => perDisc[k])) {
    statoDisc[s] ??= { vis: true, alfa: DISC[s][2] };
    const r = document.createElement('div');
    r.innerHTML = `<div class="riga"><input type="checkbox" id="d-${s}" ${statoDisc[s].vis ? 'checked' : ''}>
      <span class="sw" style="background:${DISC[s][0]}"></span><label for="d-${s}">${s} · ${DISC[s][1]}</label><span class="n">${perDisc[s]}</span></div>
      <div class="riga"><span class="n" style="width:70px">opacità</span><input type="range" min="0.05" max="1" step="0.05" value="${statoDisc[s].alfa}" aria-label="Opacità ${s}"></div>`;
    r.querySelector('input[type=checkbox]').onchange = (ev) => { statoDisc[s].vis = ev.target.checked; applicaStili(); };
    r.querySelector('input[type=range]').oninput = (ev) => { statoDisc[s].alfa = +ev.target.value; applicaStili(); };
    d.append(r);
  }
  const c = $('categorie'); c.innerHTML = '';
  for (const k of Object.keys(perClasse).sort()) {
    const r = document.createElement('div'); r.className = 'riga';
    r.innerHTML = `<input type="checkbox" id="c-${k}" ${statoClasse[k] !== false ? 'checked' : ''}><label for="c-${k}">${k.replace(/^Ifc/, '')}</label><span class="n">${perClasse[k]}</span>`;
    r.querySelector('input').onchange = (ev) => { statoClasse[k] = ev.target.checked; applicaStili(); };
    c.append(r);
  }
}

// ---------------------------------------------------------------- elenco IFC del progetto
async function elencoProgetto() {
  try {
    const r = await fetch('/api/ifc', { cache: 'no-store' }); if (!r.ok) throw new Error(r.status);
    const L = await r.json(); const box = $('lista-ifc'); box.innerHTML = '';
    if (!L.length) box.innerHTML = '<span class="nota">Nessun file .ifc nella cartella di progetto.</span>';
    for (const f of L) {
      const b = document.createElement('button'); b.className = 'f';
      b.innerHTML = `${f.nome}<small>${f.cartella || '.'} · ${f.kB} kB · ${f.data}</small>`;
      b.onclick = async () => {
        if (modelli.some((m) => m.nome === f.nome)) { hud(`${f.nome} è già aperto.`); return; }
        const d = await (await fetch('/file/' + f.percorso.split('/').map(encodeURIComponent).join('/'))).arrayBuffer();
        await caricaIFC(d, f.nome); b.classList.add('caricato');
      };
      box.append(b);
    }
  } catch (e) {
    $('lista-ifc').innerHTML = '<span class="nota">Elenco non disponibile: avviare con AVVIA_PROJECT_VIEWER.bat. Si possono comunque aprire file con «Apri IFC dal PC».</span>';
  }
}
$('b-file').onclick = () => $('file').click();
$('file').onchange = async (ev) => { for (const f of ev.target.files) await caricaIFC(await f.arrayBuffer(), f.name); ev.target.value = ''; };
const vista = $('vista');
vista.addEventListener('dragover', (e) => { e.preventDefault(); $('drop').style.display = 'flex'; });
vista.addEventListener('dragleave', () => { $('drop').style.display = 'none'; });
vista.addEventListener('drop', async (e) => {
  e.preventDefault(); $('drop').style.display = 'none';
  for (const f of e.dataTransfer.files) if (/\.ifc$/i.test(f.name)) await caricaIFC(await f.arrayBuffer(), f.name);
});
$('b-scarica').onclick = () => {
  for (const m of modelli) { scene.remove(m.gruppo); m.gruppo.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); api.CloseModel(m.id); }
  modelli.length = 0; oggetti.length = 0; locali.length = 0; selezionato = null; isolato = null; nascosti.clear(); trasparenti.clear();
  PIANI.length = 0; pianoSolo = null; esploso = 0; aggiornaPiani();
  document.querySelectorAll('#lista-ifc .f').forEach((b) => b.classList.remove('caricato'));
  aggiornaPannelli(); aggiornaViste(); mostraProps(null); hud('Modelli chiusi.');
};

// ---------------------------------------------------------------- inquadratura e punti di vista
// 1.7 (13/12/2026): Cammina/Vola entrano DENTRO l'edificio: box degli elementi senza quelli isolati e lontani
// (es. una linea MT lunga centinaia di metri), pavimento trovato con un raggio verso il basso.
function boxNucleo() {
  const bb = [];
  for (const o of oggetti) { if (!o.visible) continue; const b = new THREE.Box3().setFromObject(o); if (!b.isEmpty()) bb.push(b); }
  if (bb.length < 4) return boxScena();
  const cx = bb.map((b) => (b.min.x + b.max.x) / 2).sort((a, b) => a - b), cz = bb.map((b) => (b.min.z + b.max.z) / 2).sort((a, b) => a - b);
  const q = (a, p) => a[Math.floor(p * (a.length - 1))];
  const x1 = q(cx, 0.1), x2 = q(cx, 0.9), z1 = q(cz, 0.1), z2 = q(cz, 0.9), mx = (x2 - x1) * 0.25 + 3, mz = (z2 - z1) * 0.25 + 3;
  const r = new THREE.Box3();
  for (const b of bb) { const x = (b.min.x + b.max.x) / 2, z = (b.min.z + b.max.z) / 2; if (x >= x1 - mx && x <= x2 + mx && z >= z1 - mz && z <= z2 + mz) r.union(b); }
  return r.isEmpty() ? boxScena() : r;
}
function entraDentro() {
  const b = boxNucleo(); if (b.isEmpty()) return;
  const c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3());
  const rc = new THREE.Raycaster(new THREE.Vector3(c.x, b.min.y + 3.5, c.z), new THREE.Vector3(0, -1, 0), 0, 6);
  const h = rc.intersectObjects(oggetti.filter((o) => o.visible), false);
  const yPav = h.length ? h[0].point.y : b.min.y;
  camera.position.set(c.x, yPav + 1.6, c.z);
  if (s.x >= s.z) camera.lookAt(c.x + s.x, yPav + 1.6, c.z); else camera.lookAt(c.x, yPav + 1.6, c.z - s.z);
}
function boxScena() { const b = new THREE.Box3(); for (const m of modelli) b.expandByObject(m.gruppo); return b; }
function adatta() {
  const b = boxScena(); if (b.isEmpty()) return;
  const c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()).length();
  impostaModo('orbita');
  camera.position.copy(c).add(new THREE.Vector3(0.55, 0.45, 0.7).multiplyScalar(s * 0.75)); orbit.target.copy(c); orbit.update();
}
$('b-adatta').onclick = adatta;
const vistePersonali = JSON.parse(localStorage.getItem('tf4-viste') || '[]');
function aggiornaViste() {
  const s = $('viste'); s.innerHTML = '<option value="">— locali e viste —</option>';
  const g1 = document.createElement('optgroup'); g1.label = 'Locali (altezza occhi 1,6 m)';
  locali.slice().sort((a, b) => a.nome.localeCompare(b.nome)).forEach((l) => { const o = new Option(l.nome, 'L:' + locali.indexOf(l)); g1.append(o); });
  if (locali.length) s.append(g1);
  const g2 = document.createElement('optgroup'); g2.label = 'Viste salvate';
  vistePersonali.forEach((v, i) => g2.append(new Option(v.nome, 'V:' + i)));
  if (vistePersonali.length) s.append(g2);
}
$('viste').onchange = (ev) => {
  const v = ev.target.value; if (!v) return;
  if (v.startsWith('L:')) {
    const l = locali[+v.slice(2)]; const c = l.box.getCenter(new THREE.Vector3()); const s = l.box.getSize(new THREE.Vector3());
    impostaModo('cammina', false);
    camera.position.set(c.x - (s.x > s.z ? s.x * 0.35 : 0), l.box.min.y + 1.6, c.z + (s.x > s.z ? 0 : s.z * 0.35));
    camera.lookAt(c.x + (s.x > s.z ? s.x : 0), l.box.min.y + 1.6, c.z - (s.x > s.z ? 0 : s.z));
    hud(`${l.nome}: clic sulla vista per camminare (${testoTasti}).`);
  } else {
    const p = vistePersonali[+v.slice(2)];
    impostaModo(p.modo === 'orbita' ? 'orbita' : p.modo, false);
    camera.position.fromArray(p.pos); if (p.modo === 'orbita') { orbit.target.fromArray(p.tgt); orbit.update(); } else camera.quaternion.fromArray(p.q);
  }
  ev.target.value = '';
};
$('b-salva-vista').onclick = () => {
  const nome = prompt('Nome della vista:', `Vista ${vistePersonali.length + 1}`); if (!nome) return;
  vistePersonali.push({ nome, modo, pos: camera.position.toArray(), tgt: orbit.target.toArray(), q: camera.quaternion.toArray() });
  localStorage.setItem('tf4-viste', JSON.stringify(vistePersonali)); aggiornaViste();
};

// ---------------------------------------------------------------- modi: orbita, cammina, vola, misura
let modo = 'orbita';
const testoTasti = 'W A S D o frecce per muoversi, mouse per guardare, Q/E scendi/sali (Vola), Maiusc veloce, Esc per uscire';
function impostaModo(m, blocca = true) {
  const daFuori = !(modo === 'cammina' || modo === 'vola');
  modo = m;
  for (const k of ['orbita', 'cammina', 'vola', 'misura']) $('m-' + k).setAttribute('aria-pressed', String(k === m));
  orbit.enabled = (m === 'orbita' || m === 'misura');
  $('mirino').style.display = (m === 'cammina' || m === 'vola') ? 'block' : 'none';
  if (m === 'cammina' || m === 'vola') {
    if (statoDisc.ARC && statoDisc.ARC.alfa < 0.9 && !statoDisc.ARC.alfaOrbita) {   // dentro l'edificio: pareti e solai opachi
      statoDisc.ARC.alfaOrbita = statoDisc.ARC.alfa; statoDisc.ARC.alfa = 1; aggiornaPannelli(); applicaStili();
    }
    if (daFuori && blocca) entraDentro();       // 1.7: dentro l'edificio, ad altezza occhi (non da lontano)
    if (blocca && !TOCCO) { try { plc.lock(); } catch (e) { /* bloccato dal browser: si guarda trascinando */ } }
    $('pad').style.display = TOCCO ? 'grid' : 'none'; document.body.classList.toggle('pad-on', TOCCO);
    hud(`${m === 'cammina' ? 'Cammina' : 'Vola'}: ${TOCCO ? 'trascina con il dito per guardare, pulsanti a destra per muoverti' + (m === 'vola' ? ' (⤒ ⤓ sali/scendi)' : '') : testoTasti}.`);
  } else {
    if (plc.isLocked) plc.unlock();
    $('pad').style.display = 'none'; document.body.classList.remove('pad-on');
    if (statoDisc.ARC && statoDisc.ARC.alfaOrbita) { statoDisc.ARC.alfa = statoDisc.ARC.alfaOrbita; delete statoDisc.ARC.alfaOrbita; aggiornaPannelli(); applicaStili(); }
    if (m === 'orbita') { const d = new THREE.Vector3(); camera.getWorldDirection(d); orbit.target.copy(camera.position).addScaledVector(d, 10); orbit.update(); }
    hud(m === 'misura' ? 'Misura: clic su due punti del modello. La distanza appare qui e nel pannello.' : 'Orbita: sinistro ruota, destro sposta, rotella zoom; clic per selezionare.');
  }
  aiuto();
}
for (const k of ['orbita', 'cammina', 'vola', 'misura']) $('m-' + k).onclick = () => impostaModo(k);
let tGiu = 0; canvas.addEventListener('pointerdown', () => { tGiu = performance.now(); });
canvas.addEventListener('click', (e) => {                       // clic breve (non trascinamento) = mouse-camera bloccato
  if ((modo === 'cammina' || modo === 'vola') && !plc.isLocked && !TOCCO && performance.now() - tGiu < 250) { try { plc.lock(); } catch (er) { /* */ } }
});
plc.addEventListener('unlock', () => { if (modo === 'cammina' || modo === 'vola') hud('Mouse libero: trascina sulla vista per guardare, W A S D per muoverti; clic sulla vista per il mouse-camera, oppure scegli Orbita.'); });
document.addEventListener('pointerlockerror', () => hud('Trascina sulla vista per guardare intorno, W A S D o frecce per muoverti.'));
// 1.7: guardarsi intorno trascinando (mouse senza blocco, dito su iPad/Android) e pulsanti di movimento sul tocco
const TOCCO = matchMedia('(pointer:coarse)').matches;
const eul = new THREE.Euler(0, 0, 0, 'YXZ'); let trasc = null;
canvas.addEventListener('pointerdown', (e) => { if ((modo === 'cammina' || modo === 'vola') && !plc.isLocked) { trasc = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); } });
canvas.addEventListener('pointermove', (e) => {
  if (!trasc || plc.isLocked) return;
  const dx = e.clientX - trasc[0], dy = e.clientY - trasc[1]; trasc = [e.clientX, e.clientY];
  eul.setFromQuaternion(camera.quaternion); eul.y -= dx * 0.004; eul.x = Math.max(-1.5, Math.min(1.5, eul.x - dy * 0.004)); camera.quaternion.setFromEuler(eul);
});
canvas.addEventListener('pointerup', () => { trasc = null; }); canvas.addEventListener('pointercancel', () => { trasc = null; });
for (const b of document.querySelectorAll('#pad button')) {
  const k = b.dataset.k; const su = (e) => { e.preventDefault(); tasti[k] = false; };
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); tasti[k] = true; });
  b.addEventListener('pointerup', su); b.addEventListener('pointerleave', su); b.addEventListener('pointercancel', su);
}
function aiuto() {
  $('aiuto').innerHTML = `<b>Orbita</b>: sinistro ruota, destro sposta, rotella zoom.<br><b>Cammina / Vola</b>: <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> o frecce,
    mouse per guardare, <kbd>Q</kbd>/<kbd>E</kbd> giù/su, <kbd>Maiusc</kbd> veloce, <kbd>Esc</kbd> esce. In Cammina gli occhi restano a 1,6 m dal pavimento
    e si sale sui solai; con le collisioni attive ci si ferma a 30 cm da pareti, canali e tubi.<br><b>Misura</b>: due clic sul modello.`;
}
aiuto();
const tasti = {};
addEventListener('keydown', (e) => { if ((modo === 'cammina' || modo === 'vola') && /^(Arrow|Page)/.test(e.code)) e.preventDefault(); tasti[e.code] = true; if (e.code === 'KeyF' && selezionato) inquadraEl(selezionato); });
addEventListener('keyup', (e) => { tasti[e.code] = false; });
$('vel').oninput = () => { $('vel-txt').textContent = (+$('vel').value).toFixed(1) + ' m/s'; }; $('vel').oninput();

const ray = new THREE.Raycaster();
function visibili() { return oggetti.filter((o) => o.visible && o.material.opacity > 0.15); }
function urta(pos, dir, dist) {
  ray.set(pos, dir); ray.far = dist; const h = ray.intersectObjects(visibili(), false);
  return h.length > 0;
}
let tPrec = performance.now(), contaPav = 0;
function muovi(dt) {
  if (modo !== 'cammina' && modo !== 'vola') return;            // 1.7: anche senza blocco del mouse
  if (!plc.isLocked && document.activeElement && /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
  const v = +$('vel').value * (tasti.ShiftLeft || tasti.ShiftRight ? 3 : 1) * dt;
  const avanti = new THREE.Vector3(); camera.getWorldDirection(avanti);
  if (modo === 'cammina') { avanti.y = 0; avanti.normalize(); }
  const destra = new THREE.Vector3().crossVectors(avanti, camera.up).normalize();
  const mv = new THREE.Vector3();
  if (tasti.KeyW || tasti.ArrowUp) mv.add(avanti); if (tasti.KeyS || tasti.ArrowDown) mv.sub(avanti);
  if (tasti.KeyD || tasti.ArrowRight) mv.add(destra); if (tasti.KeyA || tasti.ArrowLeft) mv.sub(destra);
  if (modo === 'vola') { if (tasti.KeyE || tasti.PageUp) mv.y += 1; if (tasti.KeyQ || tasti.PageDown) mv.y -= 1; }
  if (mv.lengthSq() > 0) {
    mv.normalize();
    const passo = mv.clone().multiplyScalar(v);
    if ($('collisioni').checked) {
      for (const h of [0, -0.8, -1.3]) {                         // occhi, petto, ginocchia
        const p = camera.position.clone(); p.y += h;
        if (urta(p, mv, v + 0.3)) { passo.set(0, 0, 0); hud('Ostacolo: ' + (ray.intersectObjects(visibili(), false)[0]?.object.userData.el.nome || 'elemento')); break; }
      }
    }
    camera.position.add(passo);
  }
  if (modo === 'cammina' && (++contaPav % 2 === 0)) {          // gravità: occhi a 1,6 m sul pavimento sottostante
    ray.set(camera.position.clone().add(new THREE.Vector3(0, 0.5, 0)), new THREE.Vector3(0, -1, 0)); ray.far = 6;
    const h = ray.intersectObjects(visibili(), false).filter((i) => i.point.y < camera.position.y - 0.6);
    const yPav = h.length ? h[0].point.y : 0;
    camera.position.y += (yPav + 1.6 - camera.position.y) * Math.min(1, dt * 8);
  }
  const p = camera.position;
  $('hud').dataset.pos = `x ${p.x.toFixed(1)} · y ${(-p.z).toFixed(1)} · z ${p.y.toFixed(2)} m`;
}

// ---------------------------------------------------------------- selezione, proprietà, misura
const mouse = new THREE.Vector2(); let giu = null;
canvas.addEventListener('pointerdown', (e) => { giu = [e.clientX, e.clientY]; });
canvas.addEventListener('pointerup', (e) => {
  if (!giu || Math.hypot(e.clientX - giu[0], e.clientY - giu[1]) > 4 || plc.isLocked) return;
  const r = canvas.getBoundingClientRect(); mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(mouse, camera); ray.far = Infinity;
  let h = ray.intersectObjects(visibili(), false);
  if (piani.length) h = h.filter((i) => piani[0].distanceToPoint(i.point) >= -1e-4);
  if (modo === 'misura') { if (h.length) puntoMisura(h[0].point); return; }
  seleziona(h.length ? h[0].object.userData.el : null);
});
function seleziona(el) { selezionato = el; applicaStili(); mostraProps(el); }
function inquadraEl(el) {
  const b = new THREE.Box3(); el.mesh.forEach((m) => b.expandByObject(m)); const c = b.getCenter(new THREE.Vector3());
  const s = Math.max(2, b.getSize(new THREE.Vector3()).length());
  impostaModo('orbita'); orbit.target.copy(c); camera.position.copy(c).add(new THREE.Vector3(0.6, 0.5, 0.8).multiplyScalar(s * 1.2)); orbit.update();
}
async function mostraProps(el) {
  const p = $('props');
  if (!el) { p.innerHTML = 'Clic su un elemento per vederne le proprietà.'; return; }
  const mod = el.mesh[0].userData.mod;
  const b = new THREE.Box3(); el.mesh.forEach((m) => b.expandByObject(m));
  const f = (x) => x.toFixed(2).replace('.', ',');
  let h = `<table><tr><td>Classe</td><td>${el.classe}</td></tr><tr><td>Nome</td><td>${el.nome || '—'}</td></tr>`;
  if (el.lungo) h += `<tr><td>Nome esteso</td><td>${el.lungo}</td></tr>`;
  h += `<tr><td>Disciplina</td><td>${el.disc} · ${DISC[el.disc][1]}</td></tr><tr><td>File</td><td>${mod.nome}</td></tr>
    <tr><td>Ingombro x · y · z</td><td>${f(b.max.x - b.min.x)} × ${f(b.max.z - b.min.z)} × ${f(b.max.y - b.min.y)} m</td></tr>
    <tr><td>Quote z min / max</td><td>${f(b.min.y)} / ${f(b.max.y)} m</td></tr>`;
  try {
    const l = api.GetLine(mod.id, el.eid); h += `<tr><td>GlobalId</td><td>${l.GlobalId?.value || ''}</td></tr>`;
    const ps = await api.properties.getPropertySets(mod.id, el.eid, true);
    for (const s of ps) {
      h += `<tr class="ps"><td colspan="2">${s.Name?.value || 'Proprietà'}</td></tr>`;
      for (const q of (s.HasProperties || s.Quantities || [])) {
        const val = q.NominalValue?.value ?? q.LengthValue?.value ?? q.AreaValue?.value ?? q.VolumeValue?.value ?? q.CountValue?.value ?? '';
        h += `<tr><td>${q.Name?.value || ''}</td><td>${typeof val === 'number' ? (+val.toFixed(4)).toString().replace('.', ',') : val}</td></tr>`;
      }
    }
  } catch (e) { console.warn(e); }
  p.innerHTML = h + '</table><div class="nota" style="margin-top:4px">Tasto <kbd>F</kbd>: inquadra l\'elemento.</div>';
}
$('b-nascondi').onclick = () => { if (selezionato) { nascosti.add(selezionato); seleziona(null); } };
$('b-isola').onclick = () => { if (selezionato) { isolato = new Set([selezionato]); applicaStili(); inquadraEl(selezionato); } };
$('b-trasp').onclick = () => { if (selezionato) { trasparenti.has(selezionato) ? trasparenti.delete(selezionato) : trasparenti.add(selezionato); applicaStili(); } };
$('b-tutto').onclick = () => { nascosti.clear(); trasparenti.clear(); isolato = null; applicaStili(); };

const misura = { punti: [], oggetti: [] };
function puntoMisura(p) {
  if (misura.punti.length === 2) { misura.oggetti.forEach((o) => scene.remove(o)); misura.punti = []; misura.oggetti = []; }
  misura.punti.push(p.clone());
  const s = new THREE.Mesh(new THREE.SphereGeometry(0.06), new THREE.MeshBasicMaterial({ color: 0xd50000, depthTest: false }));
  s.position.copy(p); s.renderOrder = 10; scene.add(s); misura.oggetti.push(s);
  if (misura.punti.length === 2) {
    const [a, b] = misura.punti;
    const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([a, b]), new THREE.LineBasicMaterial({ color: 0xd50000, depthTest: false }));
    l.renderOrder = 10; scene.add(l); misura.oggetti.push(l);
    const f = (x) => Math.abs(x).toFixed(3).replace('.', ',');
    const t = `Distanza ${f(a.distanceTo(b))} m · Δx ${f(b.x - a.x)} · Δy ${f(b.z - a.z)} · Δz ${f(b.y - a.y)} m`;
    hud(t); $('props').innerHTML = `<b>Misura</b><br>${t}`;
  } else hud('Misura: secondo punto…');
}


// ---------------------------------------------------------------- piani (IfcBuildingStorey) - Project Viewer 1.1 (12/12/2026)
// Ogni elemento è assegnato al suo piano (contenimento spaziale, anche tramite locali e assiemi); gli elementi non
// contenuti in un piano sono assegnati per quota. Funzioni: accendi/spegni piano, "Solo" un piano, "Pianta" (solo il
// piano, taglio orizzontale a +1,20 m e vista dall'alto), vista esplosa con i piani distanziati in verticale.
const PIANI = []; window.PIANI = PIANI;   // {chiave, nome, base, cima, el:Set, vis}
let pianoSolo = null, esploso = 0;
function leggiPiani(mod) {
  const id = mod.id;
  const vec = (v) => { const out = []; if (!v) return out; const n = v.size ? v.size() : v.length; for (let i = 0; i < n; i++) out.push(v.get ? v.get(i) : v[i]); return out; };
  const padre = new Map();
  for (const tipo of [WEBIFC.IFCRELCONTAINEDINSPATIALSTRUCTURE, WEBIFC.IFCRELAGGREGATES]) {
    for (const rid of vec(api.GetLineIDsWithType(id, tipo))) {
      const r = api.GetLine(id, rid);
      const p = (r.RelatingStructure || r.RelatingObject)?.value;
      for (const c of (r.RelatedElements || r.RelatedObjects || [])) if (c?.value && p) padre.set(c.value, p);
    }
  }
  const storey = new Map();
  for (const sid of vec(api.GetLineIDsWithType(id, WEBIFC.IFCBUILDINGSTOREY))) {
    const l = api.GetLine(id, sid);
    storey.set(sid, { nome: l.LongName?.value || l.Name?.value || ('Piano ' + sid), elev: l.Elevation?.value ?? null, el: new Set(), minY: [] });
  }
  if (!storey.size) return;
  const pianoDi = (eid) => { let x = eid, n = 0; while (x && n++ < 30) { if (storey.has(x)) return storey.get(x); x = padre.get(x); } return null; };
  const senza = [];
  for (const el of mod.elementi.values()) {
    if (!el.mesh.length) continue;
    const st = pianoDi(el.eid);
    const box = new THREE.Box3(); for (const me of el.mesh) box.union(me.geometry.boundingBox); el.box = box;
    if (st) { st.el.add(el); el.piano = st; if (/Wall|Slab|Column|Covering/.test(el.classe)) st.minY.push(box.min.y); } else senza.push(el);
  }
  // quota di base di ogni piano dalla geometria (più affidabile delle Elevation, che dipendono da unità e origini)
  const lista = [...storey.values()];
  for (const st of lista) {
    let ys = st.minY.length ? st.minY : [...st.el].map((e) => e.box.min.y);
    ys = ys.slice().sort((a, b) => a - b);
    st.base = ys.length ? ys[Math.floor(ys.length * 0.25)] : null;
  }
  const conBase = lista.filter((s) => s.base != null).sort((a, b) => a.base - b.base);
  for (const el of senza) {                    // non contenuti: per quota del baricentro
    const y = (el.box.min.y + el.box.max.y) / 2; let st = conBase[0];
    for (const s of conBase) if (y >= s.base - 0.05) st = s;
    if (st) { st.el.add(el); el.piano = st; }
  }
  for (const st of conBase) {
    const chiave = st.nome + '|' + st.base.toFixed(1);
    let P = PIANI.find((x) => x.chiave === chiave);
    if (!P) { P = { chiave, nome: st.nome, base: st.base, el: new Set(), vis: true }; PIANI.push(P); }
    for (const e of st.el) { P.el.add(e); e.P = P; }
  }
  PIANI.sort((a, b) => a.base - b.base);
  const b = boxScena();
  PIANI.forEach((p, i) => { p.cima = i + 1 < PIANI.length ? PIANI[i + 1].base : b.max.y; });
}
function pianoVisibile(el) {
  if (!el.P) return !pianoSolo;
  return pianoSolo ? el.P === pianoSolo : el.P.vis;
}
function applicaEsploso() {
  PIANI.forEach((p, i) => { for (const e of p.el) for (const me of e.mesh) me.position.y = i * esploso; });
}
function aggiornaPiani() {
  const box = $('piani'); if (!box) return;
  box.innerHTML = '';
  if (!PIANI.length) { box.innerHTML = '<span class="nota">Il modello non contiene piani (IfcBuildingStorey). Usare la Sezione orizzontale.</span>'; $('piani-cmd').style.display = 'none'; return; }
  $('piani-cmd').style.display = '';
  for (const p of PIANI.slice().reverse()) {
    const r = document.createElement('div'); r.className = 'riga piano' + (pianoSolo === p ? ' solo' : '');
    const q = (p.base >= 0 ? '+' : '') + p.base.toFixed(2).replace('.', ',');
    r.innerHTML = `<input type="checkbox" ${p.vis ? 'checked' : ''} aria-label="Mostra ${p.nome}"><label title="${p.nome}">${p.nome} <span class="n">${q} m</span></label>
      <span class="n">${p.el.size}</span><button class="mini" title="Mostra solo questo piano">Solo</button><button class="mini" title="Pianta: solo questo piano, tagliato a 1,20 m dal pavimento, visto dall'alto">Pianta</button>`;
    const [cb, , bSolo, bPianta] = [r.querySelector('input'), null, ...r.querySelectorAll('button')];
    cb.onchange = () => { p.vis = cb.checked; pianoSolo = null; applicaStili(); aggiornaPiani(); };
    bSolo.onclick = () => { pianoSolo = pianoSolo === p ? null : p; applicaStili(); aggiornaPiani(); if (pianoSolo) inquadraPiano(p, false); };
    bPianta.onclick = () => pianta(p);
    box.append(r);
  }
}
function boxPiano(p) { const b = new THREE.Box3(); for (const e of p.el) for (const me of e.mesh) b.expandByObject(me); return b; }
function inquadraPiano(p, dallAlto) {
  const b = boxPiano(p); if (b.isEmpty()) return;
  const c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3());
  impostaModo('orbita');
  if (dallAlto) { camera.position.set(c.x, b.max.y + Math.max(s.x, s.z) * 1.1, c.z + 0.001); }
  else camera.position.copy(c).add(new THREE.Vector3(0.55, 0.5, 0.7).multiplyScalar(s.length() * 0.8));
  orbit.target.copy(c); orbit.update();
}
function pianta(p) {
  pianoSolo = p; esploso = 0; $('esploso').value = 0; applicaEsploso(); applicaStili(); aggiornaPiani();
  const b = boxScena(); const y = p.base + 1.2;
  $('sez-asse').value = 'z'; $('sez-inv').setAttribute('aria-pressed', 'false');
  $('sez-val').value = Math.min(1, Math.max(0, (y - b.min.y) / Math.max(1e-6, b.max.y - b.min.y)));
  aggiornaSezione(); inquadraPiano(p, true);
  hud(`Pianta di ${p.nome}: taglio a +1,20 m dal pavimento. Ruota con il tasto sinistro per vederla in prospettiva; "Tutti i piani" per tornare.`);
}
$('esploso').oninput = (e) => { esploso = +e.target.value; $('esploso-txt').textContent = esploso ? esploso.toFixed(1).replace('.', ',') + ' m' : 'no'; applicaEsploso(); };
$('piani-tutti').onclick = () => {
  pianoSolo = null; for (const p of PIANI) p.vis = true; esploso = 0; $('esploso').value = 0; $('esploso-txt').textContent = 'no'; applicaEsploso();
  $('sez-asse').value = 'off'; aggiornaSezione(); applicaStili(); aggiornaPiani(); adatta();
};

// ---------------------------------------------------------------- sezione
function aggiornaSezione() {
  const asse = $('sez-asse').value, b = boxScena();
  if (asse === 'off' || b.isEmpty()) { piani.length = 0; $('sez-txt').textContent = ''; }
  else {
    const t = +$('sez-val').value, inv = $('sez-inv').getAttribute('aria-pressed') === 'true' ? -1 : 1;
    let n, d, txt;
    if (asse === 'z') { const y = b.min.y + t * (b.max.y - b.min.y); n = new THREE.Vector3(0, -1, 0); d = y; txt = `quota z = ${y.toFixed(2)} m`; }
    else if (asse === 'x') { const x = b.min.x + t * (b.max.x - b.min.x); n = new THREE.Vector3(-1, 0, 0); d = x; txt = `x = ${x.toFixed(2)} m`; }
    else { const z = b.min.z + t * (b.max.z - b.min.z); n = new THREE.Vector3(0, 0, 1); d = -z; txt = `y = ${(-z).toFixed(2)} m`; }
    sezione.normal.copy(n).multiplyScalar(inv); sezione.constant = d * inv;
    piani.length = 0; piani.push(sezione); $('sez-txt').textContent = 'Piano di sezione: ' + txt.replace('.', ',');
  }
  for (const o of oggetti) o.material.needsUpdate = true;
}
$('sez-asse').onchange = aggiornaSezione; $('sez-val').oninput = aggiornaSezione;
$('sez-inv').onclick = (e) => { const b = e.currentTarget; b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')); aggiornaSezione(); };

// ---------------------------------------------------------------- ciclo
function hud(t) { $('hud').textContent = t; $('hud').dataset.msg = t; }
function ciclo(t) {
  const dt = Math.min(0.1, (t - tPrec) / 1000); tPrec = t;
  muovi(dt); if (orbit.enabled) orbit.update();
  if (plc.isLocked && $('hud').dataset.pos) $('hud').textContent = `${modo === 'cammina' ? 'Cammina' : 'Vola'} · ${$('hud').dataset.pos} · Esc per uscire`;
  renderer.render(scene, camera); requestAnimationFrame(ciclo);
}
requestAnimationFrame(ciclo);
elencoProgetto();
window.PVIFC = { caricaIFC, modelli, camera, scene };   // per verifiche dalla console

// ---------------------------------------------------------------- Project Viewer: apertura diretta, stampa, PNG
window.immagineStampa = (scala = 3) => {     // fondo bianco, senza griglia, alta risoluzione
  const pr = renderer.getPixelRatio(), bg = scene.background, gv = griglia.visible, tv = terreno.visible;
  const r = $('vista').getBoundingClientRect();
  const k = Math.min(scala, 8192 / Math.max(r.width * pr, r.height * pr));
  scene.background = new THREE.Color(0xffffff); griglia.visible = false; terreno.visible = false;
  renderer.setPixelRatio(pr * k); ridimensiona(); renderer.render(scene, camera);
  const url = canvas.toDataURL('image/png');
  scene.background = bg; griglia.visible = gv; terreno.visible = tv; renderer.setPixelRatio(pr); ridimensiona(); renderer.render(scene, camera);
  return url;
};
window.stampa = () => {
  const img = window.immagineStampa(2); const w = window.open('', '_blank');
  const titolo = modelli.map((m) => m.nome).join(', ');
  w.document.write(`<!DOCTYPE html><title>${titolo}</title><style>@page{size:landscape;margin:8mm}body{margin:0;font:11px system-ui}img{width:100%;max-height:95vh;object-fit:contain}</style><img src="${img}"><div>${titolo} — vista corrente — ${new Date().toLocaleString('it-IT')}</div>`);
  w.document.close(); w.onload = () => { w.focus(); w.print(); };
};
window.salvaPNG = () => { const a = document.createElement('a'); a.href = canvas.toDataURL('image/png'); a.download = (modelli[0]?.nome || 'vista').replace(/\.ifc$/i, '') + '.png'; a.click(); };
(async () => {
  const f = new URLSearchParams(location.search).get('f'); if (!f) return;
  const nomeF = f.split('/').pop(); document.title = nomeF + ' · Project Viewer';
  try {
    const u = new URLSearchParams(location.search).get('u');
    const r = await fetch(u || '/file/' + f.split('/').map(encodeURIComponent).join('/')); if (!r.ok) throw new Error(r.status);
    await caricaIFC(await r.arrayBuffer(), nomeF);
    setTimeout(() => document.querySelectorAll('#lista-ifc .f').forEach((b) => { if (b.firstChild?.textContent === nomeF) b.classList.add('caricato'); }), 800);
  } catch (e) { hud('Impossibile aprire ' + nomeF + ': ' + e.message); }
})();

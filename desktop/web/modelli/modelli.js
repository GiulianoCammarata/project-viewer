// Project Viewer – visualizzatore di modelli 3D e nuvole di punti
// modelli.js 1.0 – 15/12/2026
// Mesh: STL, OBJ (+MTL e texture nella stessa cartella), glTF/GLB (Draco, Meshopt), PLY, 3MF, FBX, DAE (three.js r170)
// CAD: STEP, IGES, BREP con OpenCascade (occt-import-js, WebAssembly, in un thread separato)
// Nuvole di punti: LAS e LAZ (laz-perf), XYZ / PTS / TXT; colori RGB, quota, intensità, classificazione
// Strumenti: viste standard, asse verticale Z/Y, spigoli, fil di ferro, sezione, misura distanze, elenco parti, PNG, stampa.
// Il file non viene mai modificato.
import * as THREE from 'three';
import { OrbitControls } from '../ifc/lib/OrbitControls.js';
import { RoomEnvironment } from '../ifc/lib/RoomEnvironment.js';
import { leggiE57 } from './e57.js';
import { STLLoader, OBJLoader, MTLLoader, GLTFLoader, DRACOLoader, PLYLoader, ThreeMFLoader, FBXLoader, ColladaLoader, MeshoptDecoder } from './lib/loaders3d.js';

const $ = (id) => document.getElementById(id);
const q = new URLSearchParams(location.search);
const rel = q.get('f') || '';
const url = q.get('u') || ('/file/' + rel.split('/').map(encodeURIComponent).join('/'));
const nome = q.get('n') || rel.split('/').pop() || 'modello';
const est = (q.get('e') || nome.split('.').pop() || '').toLowerCase();
const dirUrl = rel && !q.get('u') ? '/file/' + rel.split('/').slice(0, -1).map(encodeURIComponent).join('/') + (rel.includes('/') ? '/' : '') : '';
const SU_Y = ['gltf', 'glb', 'obj', 'fbx', 'dae'];
const NUVOLE = ['las', 'laz', 'xyz', 'pts', 'txt', 'csv'];
const CAD = { step: 'step', stp: 'step', iges: 'iges', igs: 'iges', brep: 'brep', brp: 'brep' };
const nf = (n, d = 2) => n.toLocaleString('it-IT', { minimumFractionDigits: d, maximumFractionDigits: d });
$('titolo').textContent = nome; document.title = nome + ' · Project Viewer';
const stato = (t, err = false) => { const s = $('stato'); s.style.display = t ? 'flex' : 'none'; s.textContent = t || ''; s.classList.toggle('errore', err); };
const altezzaBarra = () => document.documentElement.style.setProperty('--alto', $('barra').offsetHeight + 'px');
new ResizeObserver(altezzaBarra).observe($('barra')); altezzaBarra();

// ---------------------------------------------------------------- scena
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true, logarithmicDepthBuffer: true });
renderer.setClearColor(0x000000, 0);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NeutralToneMapping;
renderer.localClippingEnabled = true;
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.add(new THREE.HemisphereLight(0xffffff, 0x8899aa, 0.8));
const sole = new THREE.DirectionalLight(0xffffff, 1.2); sole.position.set(1, -2, 3); scene.add(sole);
const camera = new THREE.PerspectiveCamera(45, 1, 0.001, 1e7); camera.up.set(0, 0, 1);
const orbit = new OrbitControls(camera, canvas); orbit.enableDamping = true; orbit.dampingFactor = 0.25; orbit.screenSpacePanning = true;
orbit.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.PAN };
orbit.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
const supporto = new THREE.Group(); scene.add(supporto);       // ruota i modelli Y-up
const modello = new THREE.Group(); supporto.add(modello);
let suY = SU_Y.includes(est), unita = '', origine = new THREE.Vector3(), parti = [], nuvola = null, infoFile = {};
function ridimensiona() {
  const r = $('vista').getBoundingClientRect(); if (!r.width) return;
  renderer.setSize(r.width, r.height, false); camera.aspect = r.width / r.height; camera.updateProjectionMatrix();
}
new ResizeObserver(ridimensiona).observe($('vista'));
(function giro() { requestAnimationFrame(giro); orbit.update(); renderer.render(scene, camera); })();

function ingombro() { supporto.updateMatrixWorld(true); const b = new THREE.Box3(); for (const p of parti) if (p.obj.visible) b.expandByObject(p.obj); return b.isEmpty() ? new THREE.Box3().setFromObject(modello) : b; }
const DIR = { iso: [-1, -1, 0.8], alto: [0, -0.001, 1], fronte: [0, -1, 0], lato: [1, 0, 0] };
function vista(v = 'iso', b = ingombro()) {
  if (b.isEmpty()) return;
  const c = b.getCenter(new THREE.Vector3()), r = Math.max(b.getSize(new THREE.Vector3()).length() / 2, 1e-6);
  const d = new THREE.Vector3(...DIR[v]).normalize(), dist = r / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2)) * 1.05;
  camera.position.copy(c).addScaledVector(d, dist); camera.near = dist / 1000; camera.far = dist * 100; camera.updateProjectionMatrix();
  orbit.target.copy(c); orbit.update();
  sole.position.copy(c).add(new THREE.Vector3(r, -2 * r, 3 * r)); sole.target.position.copy(c); sole.target.updateMatrixWorld();
}
function impostaSu(y) { suY = y; supporto.rotation.set(y ? Math.PI / 2 : 0, 0, 0); $('b-su').textContent = 'Su: ' + (y ? 'Y' : 'Z'); vista('iso'); }

// ---------------------------------------------------------------- lettura
const leggiBuf = async () => { const r = await fetch(url); if (!r.ok) throw new Error('File non leggibile (' + r.status + ')'); return r.arrayBuffer(); };
const testo = (buf) => { try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (e) { return new TextDecoder('windows-1252').decode(buf); } };
const materialeBase = (col = 0xb8c0c8, vc = false) => new THREE.MeshStandardMaterial({ color: vc ? 0xffffff : col, vertexColors: vc, metalness: 0.1, roughness: 0.6, side: THREE.DoubleSide });

async function caricaMesh(buf) {
  if (est === 'stl') {
    const g = new STLLoader().parse(buf); g.computeVertexNormals();
    return new THREE.Mesh(g, materialeBase(0xb8c0c8, !!g.hasColors));
  }
  if (est === 'obj') {
    const t = testo(buf), ld = new OBJLoader();
    const m = /^mtllib\s+(.+?)\s*$/m.exec(t);
    if (m && dirUrl) {
      try {
        const r = await fetch(dirUrl + m[1].split(/[\\/]/).map(encodeURIComponent).join('/'));
        if (r.ok) { const mat = new MTLLoader().setResourcePath(dirUrl).parse(await r.text(), ''); mat.preload(); ld.setMaterials(mat); infoFile['Materiali'] = m[1]; }
      } catch (e) { /* materiali non trovati: colore neutro */ }
    }
    const o = ld.parse(t);
    if (!infoFile['Materiali']) o.traverse((x) => { if (x.isMesh) x.material = materialeBase(); });
    return o;
  }
  if (est === 'gltf' || est === 'glb') {
    const ld = new GLTFLoader(); ld.setDRACOLoader(new DRACOLoader().setDecoderPath('lib/draco/')); ld.setMeshoptDecoder(MeshoptDecoder);
    const g = await ld.parseAsync(est === 'gltf' ? testo(buf) : buf, dirUrl || '');
    if (g.asset?.generator) infoFile['Creato con'] = g.asset.generator;
    return g.scene;
  }
  if (est === 'ply') {
    const g = new PLYLoader().parse(buf);
    const testa = new TextDecoder('latin1').decode(new Uint8Array(buf, 0, Math.min(4096, buf.byteLength)));
    if (!/element\s+face\s+[1-9]/.test(testa)) return puntiDaGeometria(g);          // solo vertici: nuvola di punti
    if (!g.attributes.normal) g.computeVertexNormals();
    return new THREE.Mesh(g, materialeBase(0xb8c0c8, !!g.attributes.color));
  }
  if (est === '3mf') return new ThreeMFLoader().parse(buf);
  if (est === 'fbx') return new FBXLoader().parse(buf, dirUrl || '');
  if (est === 'dae') { const c = new ColladaLoader().parse(testo(buf), dirUrl || ''); return c.scene; }
  throw new Error('Formato non previsto: .' + est);
}

function caricaCAD(buf) {
  return new Promise((ok, ko) => {
    const w = new Worker('lib/occt/worker.js');
    const t = setTimeout(() => { w.terminate(); ko(new Error('Tempo scaduto nella lettura del file CAD')); }, 10 * 60 * 1000);
    w.onmessage = (ev) => {
      clearTimeout(t); w.terminate();
      if (!ev.data.ok) return ko(new Error(ev.data.errore || 'Il file ' + est.toUpperCase() + ' non è leggibile (OpenCascade)'));
      const g = new THREE.Group(), r = ev.data.r;
      r.meshes.forEach((m, i) => {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(m.attributes.position.array, 3));
        if (m.attributes.normal) geo.setAttribute('normal', new THREE.Float32BufferAttribute(m.attributes.normal.array, 3)); else geo.computeVertexNormals();
        if (m.index) geo.setIndex(new THREE.Uint32BufferAttribute(m.index.array, 1));
        const col = m.color ? new THREE.Color(m.color[0], m.color[1], m.color[2]) : new THREE.Color(0xb8c0c8);
        const mesh = new THREE.Mesh(geo, materialeBase(col)); mesh.name = m.name || 'Solido ' + (i + 1);
        g.add(mesh);
      });
      unita = 'mm'; infoFile['Unità'] = 'millimetri (conversione OpenCascade)';
      ok(g);
    };
    w.onerror = (e) => { clearTimeout(t); w.terminate(); ko(new Error('Lettore CAD non avviato: ' + (e.message || 'errore'))); };
    w.postMessage({ formato: CAD[est], buffer: buf }, [buf]);
  });
}

// ---------------------------------------------------------------- nuvole di punti
const MAXP = 20e6;
const CLASSI = { 0: 0x9e9e9e, 1: 0xbdbdbd, 2: 0xa1887f, 3: 0x9ccc65, 4: 0x66bb6a, 5: 0x2e7d32, 6: 0xe53935, 7: 0xff00ff, 9: 0x1e88e5, 10: 0x8d6e63, 11: 0x616161, 13: 0xfdd835, 14: 0xffa000, 15: 0x5d4037, 17: 0x8e24aa, 18: 0xff7043 };
function nuovaNuvola(n) { return { n: 0, pos: new Float32Array(n * 3), rgb: null, int: null, cls: null, max: n }; }
function chiudiNuvola(N) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(N.pos.subarray(0, N.n * 3), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N.n * 3), 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ size: 2, sizeAttenuation: false, vertexColors: true }));
  nuvola = { N, p }; document.body.classList.add('nuvola');
  $('colore-pc').value = N.rgb ? 'rgb' : N.cls ? 'classe' : N.int ? 'intensita' : 'quota';
  for (const o of $('colore-pc').options) o.disabled = (o.value === 'rgb' && !N.rgb) || (o.value === 'intensita' && !N.int) || (o.value === 'classe' && !N.cls);
  coloraNuvola();
  return p;
}
function puntiDaGeometria(g) {
  const pa = g.attributes.position, N = nuovaNuvola(pa.count); N.pos.set(pa.array); N.n = pa.count;
  if (g.attributes.color) { N.rgb = new Uint8Array(pa.count * 3); const c = g.attributes.color.array; for (let i = 0; i < c.length; i++) N.rgb[i] = Math.round(c[i] * 255); }
  return chiudiNuvola(N);
}
function coloraNuvola() {
  if (!nuvola) return;
  const { N, p } = nuvola, col = p.geometry.attributes.color.array, modo = $('colore-pc').value, n = N.n;
  if (modo === 'rgb' && N.rgb) for (let i = 0; i < n * 3; i++) col[i] = N.rgb[i] / 255;
  else if (modo === 'classe' && N.cls) { const c = new THREE.Color(); for (let i = 0; i < n; i++) { c.setHex(CLASSI[N.cls[i]] ?? 0x9e9e9e); col[3 * i] = c.r; col[3 * i + 1] = c.g; col[3 * i + 2] = c.b; } }
  else if (modo === 'intensita' && N.int) {
    let mx = 1; for (let i = 0; i < n; i += 97) mx = Math.max(mx, N.int[i]);
    for (let i = 0; i < n; i++) { const v = Math.min(1, N.int[i] / mx * 1.2); col[3 * i] = col[3 * i + 1] = col[3 * i + 2] = 0.1 + 0.9 * v; }
  } else {
    let lo = Infinity, hi = -Infinity; for (let i = 2; i < n * 3; i += 3) { const z = N.pos[i]; if (z < lo) lo = z; if (z > hi) hi = z; }
    const c = new THREE.Color(), d = hi - lo || 1;
    for (let i = 0; i < n; i++) { c.setHSL(0.66 * (1 - (N.pos[3 * i + 2] - lo) / d), 0.85, 0.5); col[3 * i] = c.r; col[3 * i + 1] = c.g; col[3 * i + 2] = c.b; }
  }
  p.geometry.attributes.color.needsUpdate = true;
}
const pausa = () => new Promise((r) => setTimeout(r, 0));
async function caricaLAS(buf) {
  const dv = new DataView(buf), u8 = new Uint8Array(buf);
  if (String.fromCharCode(...u8.subarray(0, 4)) !== 'LASF') throw new Error('Non è un file LAS/LAZ (manca la firma LASF)');
  const vmin = u8[25], offPunti = dv.getUint32(96, true), fmtRaw = u8[104], lungRec = dv.getUint16(105, true);
  let tot = dv.getUint32(107, true); if (vmin >= 4 && !tot) tot = Number(dv.getBigUint64(247, true));
  const s = [dv.getFloat64(131, true), dv.getFloat64(139, true), dv.getFloat64(147, true)], o = [dv.getFloat64(155, true), dv.getFloat64(163, true), dv.getFloat64(171, true)];
  const mx = [dv.getFloat64(179, true), dv.getFloat64(195, true), dv.getFloat64(211, true)], mn = [dv.getFloat64(187, true), dv.getFloat64(203, true), dv.getFloat64(219, true)];
  const fmt = fmtRaw & 0x3f, compresso = !!(fmtRaw & 0x80) || est === 'laz';
  const c = [(mx[0] + mn[0]) / 2, (mx[1] + mn[1]) / 2, (mx[2] + mn[2]) / 2]; origine.set(c[0], c[1], mn[2]);
  infoFile['Versione LAS'] = '1.' + vmin; infoFile['Formato punti'] = fmt; infoFile['Punti nel file'] = tot.toLocaleString('it-IT');
  infoFile['Estensione'] = `${nf(mx[0] - mn[0])} × ${nf(mx[1] - mn[1])} × ${nf(mx[2] - mn[2])}`;
  infoFile['Origine (coordinate)'] = `${nf(c[0], 3)}, ${nf(c[1], 3)}, ${nf(mn[2], 3)}`;
  const passo = Math.max(1, Math.ceil(tot / MAXP)); if (passo > 1) infoFile['Punti mostrati'] = `1 ogni ${passo}`;
  const N = nuovaNuvola(Math.ceil(tot / passo));
  const rgbOff = { 2: 20, 3: 28, 5: 28, 7: 30, 8: 30, 10: 30 }[fmt], clsOff = fmt >= 6 ? 16 : 15;
  if (rgbOff) N.rgb = new Uint16Array(N.max * 3);          // a 16 bit durante la lettura, poi 8 bit
  N.int = new Uint16Array(N.max); N.cls = new Uint8Array(N.max);
  let rgbMax = 0;
  const leggi = (d, b) => {
    const k = N.n++;
    N.pos[3 * k] = d.getInt32(b, true) * s[0] + o[0] - c[0]; N.pos[3 * k + 1] = d.getInt32(b + 4, true) * s[1] + o[1] - c[1]; N.pos[3 * k + 2] = d.getInt32(b + 8, true) * s[2] + o[2] - mn[2];
    N.int[k] = d.getUint16(b + 12, true); N.cls[k] = fmt >= 6 ? d.getUint8(b + clsOff) : d.getUint8(b + clsOff) & 31;
    if (rgbOff) { const r = d.getUint16(b + rgbOff, true), g = d.getUint16(b + rgbOff + 2, true), bl = d.getUint16(b + rgbOff + 4, true); if (r > rgbMax) rgbMax = r; N.rgb[3 * k] = r; N.rgb[3 * k + 1] = g; N.rgb[3 * k + 2] = bl; }
  };
  if (!compresso) {
    for (let i = 0; i < tot && N.n < N.max; i += passo) {
      const b = offPunti + i * lungRec; if (b + lungRec > buf.byteLength) break;
      leggi(dv, b);
      if (i % 2e6 < passo) { stato(`Lettura dei punti… ${Math.round(100 * i / tot)} %`); await pausa(); }
    }
  } else {
    await new Promise((ok, ko) => { if (window.createLazPerf) return ok(); const sc = document.createElement('script'); sc.src = 'lib/lazperf/laz-perf.js'; sc.onload = ok; sc.onerror = () => ko(new Error('Decompressore LAZ non trovato')); document.head.append(sc); });
    const L = await window.createLazPerf({ locateFile: (p) => 'lib/lazperf/' + p });
    const pf = L._malloc(buf.byteLength); L.HEAPU8.set(u8, pf);
    const z = new L.LASZip(); z.open(pf, buf.byteLength);
    const plen = z.getPointLength(), pp = L._malloc(plen), cnt = z.getCount();
    try {
      for (let i = 0; i < cnt; i++) {
        z.getPoint(pp);
        if (i % passo === 0 && N.n < N.max) leggi(new DataView(L.HEAPU8.buffer, pp, plen), 0);
        if (i % 1e6 === 0) { stato(`Decompressione LAZ… ${Math.round(100 * i / cnt)} %`); await pausa(); }
      }
    } finally { z.delete(); L._free(pp); L._free(pf); }
  }
  if (N.rgb) { const r8 = new Uint8Array(N.n * 3), sh = rgbMax > 255 ? 8 : 0; for (let i = 0; i < N.n * 3; i++) r8[i] = N.rgb[i] >> sh; N.rgb = r8; }
  if (rgbMax === 0) N.rgb = null;
  if (N.cls && !N.cls.some((v) => v > 1)) N.cls = null;
  if (N.int && !N.int.some((v) => v > 0)) N.int = null;
  unita = 'm';
  return chiudiNuvola(N);
}
async function caricaE57(buf) {
  stato('Lettura della nuvola E57…'); await pausa();
  const r = leggiE57(buf, MAXP);
  const N = nuovaNuvola(r.n); N.n = r.n; N.rgb = r.rgb ? r.rgb.subarray(0, r.n * 3) : null; N.int = r.int ? r.int.subarray(0, r.n) : null;
  let mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (let k = 0; k < r.n; k++) for (let a = 0; a < 3; a++) { const w = r.pos[3 * k + a]; if (w < mn[a]) mn[a] = w; if (w > mx[a]) mx[a] = w; }
  const c = [(mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, mn[2]]; origine.set(...c);
  for (let k = 0; k < r.n; k++) for (let a = 0; a < 3; a++) N.pos[3 * k + a] = r.pos[3 * k + a] - c[a];
  infoFile['Scansioni'] = r.scansioni.join('; '); infoFile['Punti nel file'] = r.totale.toLocaleString('it-IT'); if (r.passo > 1) infoFile['Punti mostrati'] = `1 ogni ${r.passo}`;
  unita = 'm';
  return chiudiNuvola(N);
}
async function caricaXYZ(buf) {
  const t = testo(buf), righe = t.split(/\r?\n/);
  let i0 = 0; if (/^\s*\d+\s*$/.test(righe[0] || '')) i0 = 1;               // .pts: numero di punti in testa
  while (i0 < righe.length && !/^\s*-?[\d.]/.test(righe[i0])) i0++;            // intestazioni testuali
  const prima = righe[i0].trim().split(/[\s,;]+/).length;
  const tot = righe.length - i0, passo = Math.max(1, Math.ceil(tot / MAXP)), N = nuovaNuvola(Math.ceil(tot / passo));
  const conRGB = prima >= 6, conI = prima === 4 || prima >= 7;
  if (conRGB) N.rgb = new Uint8Array(N.max * 3); if (conI) N.int = new Uint16Array(N.max);
  const tmp = new Float64Array(N.max * 3); let mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (let i = i0; i < righe.length && N.n < N.max; i += passo) {
    const v = righe[i].trim().split(/[\s,;]+/); if (v.length < 3) continue;
    const x = +v[0], y = +v[1], z = +v[2]; if (!isFinite(x + y + z)) continue;
    const k = N.n++; tmp[3 * k] = x; tmp[3 * k + 1] = y; tmp[3 * k + 2] = z;
    for (let a = 0; a < 3; a++) { const w = tmp[3 * k + a]; if (w < mn[a]) mn[a] = w; if (w > mx[a]) mx[a] = w; }
    if (conI) N.int[k] = Math.max(0, Math.round(+v[3] + (prima >= 7 && +v[3] < 0 ? 2048 : 0)));
    if (conRGB) { const j = prima >= 7 ? 4 : 3; N.rgb[3 * k] = +v[j]; N.rgb[3 * k + 1] = +v[j + 1]; N.rgb[3 * k + 2] = +v[j + 2]; }
  }
  const c = [(mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, mn[2]]; origine.set(...c);
  for (let k = 0; k < N.n; k++) for (let a = 0; a < 3; a++) N.pos[3 * k + a] = tmp[3 * k + a] - c[a];
  infoFile['Punti nel file'] = tot.toLocaleString('it-IT'); if (passo > 1) infoFile['Punti mostrati'] = `1 ogni ${passo}`;
  return chiudiNuvola(N);
}

// ---------------------------------------------------------------- elenco delle parti
function elencaParti() {
  parti = [];
  modello.traverse((o) => { if ((o.isMesh || o.isPoints || o.isLineSegments && !o.userData.spigoli) && !o.userData.spigoli) parti.push({ obj: o, nome: o.name || nomeDa(o) }); });
  const box = $('oggetti'); box.innerHTML = '';
  $('n-ogg').textContent = parti.length;
  parti.slice(0, 3000).forEach((p, i) => {
    const m = Array.isArray(p.obj.material) ? p.obj.material[0] : p.obj.material;
    const ch = document.createElement('input'); ch.type = 'checkbox'; ch.checked = true; ch.onclick = (e) => { e.stopPropagation(); p.obj.visible = ch.checked; };
    const sw = document.createElement('span'); sw.className = 'sw'; sw.style.background = m?.color ? '#' + m.color.getHexString() : '#aaa';
    const nm = document.createElement('span'); nm.textContent = p.nome || 'Parte ' + (i + 1);
    const r = document.createElement('div'); r.className = 'riga'; r.title = 'Clic: evidenzia e inquadra · doppio clic: solo questa'; r.append(ch, sw, nm);
    r.onclick = () => seleziona(p, r); r.ondblclick = () => { for (const x of parti) x.obj.visible = x === p; document.querySelectorAll('#oggetti input').forEach((c, j) => { c.checked = parti[j] === p; }); vista('iso', new THREE.Box3().setFromObject(p.obj)); };
    box.append(r);
  });
  if (parti.length > 3000) box.append(Object.assign(document.createElement('div'), { className: 'nota', textContent: `Mostrate le prime 3000 parti di ${parti.length}.` }));
}
const nomeDa = (o) => (o.parent && o.parent !== modello && o.parent.name) ? o.parent.name : (o.isPoints ? 'Nuvola di punti' : 'Parte');
let selez = null;
function seleziona(p, r) {
  if (selez) { selez.obj.material = selez.mat; selez.r.classList.remove('sel'); }
  if (selez && selez.obj === p.obj) { selez = null; return; }
  selez = { obj: p.obj, mat: p.obj.material, r };
  if (p.obj.isMesh) p.obj.material = new THREE.MeshStandardMaterial({ color: 0xffc107, emissive: 0x664400, side: THREE.DoubleSide, clippingPlanes: piani() });
  r.classList.add('sel');
  vista('iso', new THREE.Box3().setFromObject(p.obj));
}
function scriviDati() {
  const b = ingombro(), d = b.getSize(new THREE.Vector3());
  let tri = 0, pt = 0;
  for (const p of parti) { const g = p.obj.geometry; if (!g) continue; if (p.obj.isPoints) pt += g.attributes.position.count; else tri += g.index ? g.index.count / 3 : g.attributes.position.count / 3; }
  const u = unita ? ' ' + unita : '';
  const righe = [['Formato', est.toUpperCase()], ...(tri ? [['Triangoli', Math.round(tri).toLocaleString('it-IT')]] : []), ...(pt ? [['Punti mostrati', pt.toLocaleString('it-IT')]] : []),
    ['Dimensioni', `${nf(d.x)} × ${nf(d.y)} × ${nf(d.z)}${u}`], ...Object.entries(infoFile)];
  if (!unita) righe.push(['Unità', 'quelle del file (non dichiarate)']);
  $('dati').innerHTML = righe.map(([a, v]) => `<tr><td>${a}</td><td>${String(v).replace(/[<&]/g, (c) => c === '<' ? '&lt;' : '&amp;')}</td></tr>`).join('');
  $('info').textContent = righe.slice(1, 4).map(([a, v]) => a + ' ' + v).join(' · ');
}

// ---------------------------------------------------------------- strumenti
let spigoli = false, filo = false;
$('b-spigoli').onclick = () => {
  spigoli = !spigoli; $('b-spigoli').setAttribute('aria-pressed', String(spigoli));
  for (const p of parti) {
    if (!p.obj.isMesh) continue;
    let e = p.obj.children.find((c) => c.userData.spigoli);
    if (!e && spigoli) {
      const n = p.obj.geometry.index ? p.obj.geometry.index.count / 3 : p.obj.geometry.attributes.position.count / 3; if (n > 400000) continue;
      e = new THREE.LineSegments(new THREE.EdgesGeometry(p.obj.geometry, 30), new THREE.LineBasicMaterial({ color: 0x202124, transparent: true, opacity: 0.55, clippingPlanes: piani() }));
      e.userData.spigoli = true; p.obj.add(e);
    }
    if (e) e.visible = spigoli;
  }
};
$('b-filo').onclick = () => { filo = !filo; $('b-filo').setAttribute('aria-pressed', String(filo)); modello.traverse((o) => { if (o.isMesh) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { m.wireframe = filo; }); }); };
$('b-su').onclick = () => impostaSu(!suY);
$('b-zt').onclick = () => vista('iso');
canvas.addEventListener('dblclick', () => { if (!misura) vista('iso'); });
for (const b of document.querySelectorAll('[data-v]')) b.onclick = () => vista(b.dataset.v);
$('b-tutti').onclick = () => { for (const p of parti) p.obj.visible = true; document.querySelectorAll('#oggetti input').forEach((c) => { c.checked = true; }); };
$('b-nessuno').onclick = () => { for (const p of parti) p.obj.visible = false; document.querySelectorAll('#oggetti input').forEach((c) => { c.checked = false; }); };
$('b-pann').onclick = () => { const v = document.body.classList.toggle('senza-pannello'); $('b-pann').setAttribute('aria-pressed', String(!v)); };
let scuro = false;
$('b-sfondo').onclick = () => { scuro = !scuro; document.body.classList.toggle('scuro', scuro); $('b-sfondo').textContent = scuro ? 'Sfondo chiaro' : 'Sfondo scuro'; };
$('colore-pc').onchange = coloraNuvola;
$('dim-pc').oninput = () => { if (nuvola) nuvola.p.material.size = +$('dim-pc').value; };
addEventListener('keydown', (e) => { if (e.key === 'f' || e.key === 'F') vista('iso'); if (e.key === 'Escape') fineMisura(); });

// sezione
const piano = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0); let sezione = false;
const piani = () => sezione ? [piano] : [];
function applicaPiani() { modello.traverse((o) => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { m.clippingPlanes = piani(); m.needsUpdate = true; }); }); }
function aggiornaSezione() {
  const asse = $('sez-asse').value, t = +$('sez-pos').value / 1000;
  supporto.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(modello);
  const k = { x: 'x', y: 'y', z: 'z' }[asse], v = b.min[k] + (b.max[k] - b.min[k]) * t;
  piano.normal.set(asse === 'x' ? -1 : 0, asse === 'y' ? -1 : 0, asse === 'z' ? -1 : 0); piano.constant = v;
}
$('b-sez').onclick = () => { sezione = !sezione; $('b-sez').setAttribute('aria-pressed', String(sezione)); $('sez-asse').style.display = $('sez-pos').style.display = sezione ? '' : 'none'; aggiornaSezione(); applicaPiani(); };
$('sez-asse').onchange = $('sez-pos').oninput = aggiornaSezione;

// misura
let misura = null; const segni = new THREE.Group(); scene.add(segni);
const ray = new THREE.Raycaster();
$('b-mis').onclick = () => { if (misura) return fineMisura(); misura = { p: [] }; $('b-mis').setAttribute('aria-pressed', 'true'); $('hud').textContent = 'Misura: clic sul primo punto, poi sul secondo (Esc per finire)'; $('misura').style.display = 'block'; $('misura').textContent = 'Primo punto…'; };
function fineMisura() { misura = null; segni.clear(); $('b-mis').setAttribute('aria-pressed', 'false'); $('misura').style.display = 'none'; $('hud').textContent = 'Sinistro ruota · destro, centrale o Maiusc+sinistro sposta · rotella zoom · doppio clic inquadra tutto'; }
let giu = null;
canvas.addEventListener('pointerdown', (e) => { giu = [e.clientX, e.clientY]; });
canvas.addEventListener('pointerup', (e) => {
  if (!misura || !giu || Math.hypot(e.clientX - giu[0], e.clientY - giu[1]) > 4 || e.button !== 0) return;
  const r = canvas.getBoundingClientRect(), m = new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
  ray.setFromCamera(m, camera); const dim = ingombro().getSize(new THREE.Vector3()).length();
  ray.params.Points.threshold = dim / 800;
  const hit = ray.intersectObjects(parti.filter((p) => p.obj.visible).map((p) => p.obj), false).find((h) => !sezione || piano.distanceToPoint(h.point) >= 0);
  if (!hit) return;
  const pal = new THREE.Mesh(new THREE.SphereGeometry(dim / 300, 12, 8), new THREE.MeshBasicMaterial({ color: 0xe53935, depthTest: false })); pal.position.copy(hit.point); pal.renderOrder = 9; segni.add(pal);
  misura.p.push(hit.point.clone());
  if (misura.p.length === 2) {
    const [a, b] = misura.p, l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([a, b]), new THREE.LineBasicMaterial({ color: 0xe53935, depthTest: false })); l.renderOrder = 9; segni.add(l);
    const inv = supporto.matrixWorld.clone().invert(), la = a.clone().applyMatrix4(inv), lb = b.clone().applyMatrix4(inv), d = lb.clone().sub(la);
    const u = unita ? ' ' + unita : '';
    $('misura').innerHTML = `<b>Distanza ${nf(a.distanceTo(b), 3)}${u}</b><br>ΔX ${nf(Math.abs(d.x), 3)} · ΔY ${nf(Math.abs(d.y), 3)} · ΔZ ${nf(Math.abs(d.z), 3)}<br><small>Clic per una nuova misura · Esc per finire</small>`;
    misura.p = [];
    setTimeout(() => { if (misura) segni.children.slice(0, -3).forEach((o) => segni.remove(o)); }, 0);
  } else $('misura').textContent = 'Secondo punto…';
});

// stampa / immagine (usate dal viewer principale)
window.immagineStampa = (scala = 3) => {
  const pr = renderer.getPixelRatio(), bg = scene.background;
  scene.background = new THREE.Color(0xffffff); renderer.setPixelRatio(pr * scala); ridimensiona(); renderer.render(scene, camera);
  const u = canvas.toDataURL('image/png'); scene.background = bg; renderer.setPixelRatio(pr); ridimensiona(); return u;
};
window.stampa = () => { const img = window.immagineStampa(2), w = window.open('', '_blank'); if (!w) return;
  w.document.write(`<!DOCTYPE html><title>${nome}</title><style>@page{size:landscape;margin:8mm}body{margin:0;font:11px system-ui}img{width:100%;max-height:95vh;object-fit:contain}</style><img src="${img}"><div>${nome} — vista 3D — ${new Date().toLocaleString('it-IT')}</div>`);
  w.document.close(); w.onload = () => { w.focus(); w.print(); }; };
$('b-stampa').onclick = () => window.stampa();
$('b-png').onclick = () => { const a = document.createElement('a'); a.href = window.immagineStampa(2); a.download = nome.replace(/\.[^.]+$/, '') + '_3D.png'; a.click(); };

// ---------------------------------------------------------------- avvio
(async () => {
  try {
    stato('Lettura del file…');
    const buf = await leggiBuf();
    let obj;
    if (CAD[est]) { stato('Lettura del modello ' + est.toUpperCase() + ' con OpenCascade…\n(i file grandi possono richiedere qualche minuto)'); obj = await caricaCAD(buf); }
    else if (est === 'e57') { $('tag').textContent = 'PUNTI'; obj = await caricaE57(buf); }
    else if (est === 'las' || est === 'laz') { $('tag').textContent = 'PUNTI'; obj = await caricaLAS(buf); }
    else if (NUVOLE.includes(est)) { $('tag').textContent = 'PUNTI'; obj = await caricaXYZ(buf); }
    else obj = await caricaMesh(buf);
    if (obj.isPoints) $('tag').textContent = 'PUNTI';
    modello.add(obj);
    // coordinate molto lontane dall'origine (rilievi georeferenziati): si sposta il modello vicino a 0 per la precisione
    const b0 = new THREE.Box3().setFromObject(modello);
    if (!b0.isEmpty() && b0.getCenter(new THREE.Vector3()).length() > 1e5) { const c = b0.getCenter(new THREE.Vector3()); modello.position.sub(c); origine.add(c); infoFile['Spostamento origine'] = `${nf(c.x, 1)}, ${nf(c.y, 1)}, ${nf(c.z, 1)}`; }
    elencaParti(); impostaSu(suY); scriviDati();
    stato('');
  } catch (e) { console.error(e); stato('Impossibile visualizzare il modello:\n' + (e.message || e), true); }
})();

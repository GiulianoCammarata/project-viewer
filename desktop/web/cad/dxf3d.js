// PROJECT VIEWER - DXF 3D - versione 1.2 (14/12/2026)
// 1.3 (15/12/2026): schema dell'IFC creato a scelta in ⚙ Configurazione (pv-ifc-schema): IFC2X3, IFC4 (predefinito), IFC4X3_ADD2.
//      IFC2X3: facce come IfcFaceBasedSurfaceModel, canali/tubi/passerelle come IfcFlowSegment, OwnerHistory obbligatoria.
// 1.2: «⇩ Crea IFC»: un IFC4 nuovo con la geometria del DXF (un elemento per entità o blocco, raggruppati per layer;
//      facce -> IfcTriangulatedFaceSet, linee -> tubi grafici IfcSweptDiskSolid + asse; classe dedotta dal layer, Pset PV_DXF).
// 1.1: Zoom tutto / Zoom finestra / viste standard calcolati sui SOLI layer accesi (una linea MT di centinaia di metri
//      spenta non rimpicciolisce più l'edificio); doppio clic = zoom tutto.
// Lettura diretta del DXF (testo ASCII) e disegno con three.js. Gestiti: LINE, POINT, LWPOLYLINE (con elevazione),
// POLYLINE 2D/3D, polyface mesh e polygon mesh, 3DFACE, SOLID/TRACE, CIRCLE, ARC, ELLIPSE (approssimata), TEXT/MTEXT,
// INSERT di blocchi (anche annidati, con scala, rotazione ed estrusione). Non gestiti: 3DSOLID/BODY/REGION (ACIS, si contano).
// Coordinate del DXF (Z in alto) usate così come sono: camera.up = Z.
import * as THREE from 'three';
import { OrbitControls } from '../ifc/lib/OrbitControls.js';

const $ = (id) => document.getElementById(id);
const qs = new URLSearchParams(location.search), F = qs.get('f') || '', U = qs.get('u');
const nome = F.split('/').pop(); $('titolo').textContent = nome; document.title = nome + ' · Project Viewer';
const stato = (t, err) => { const s = $('stato'); s.style.display = t ? 'flex' : 'none'; s.textContent = t || ''; s.classList.toggle('errore', !!err); };
const fissaAlto = () => document.body.style.setProperty('--alto', ($('barra').offsetHeight + 1) + 'px');
new ResizeObserver(fissaAlto).observe($('barra')); fissaAlto();

// ---------------------------------------------------------------- colori ACI
function aci(i) {
  const fissi = { 1: 0xff0000, 2: 0xffff00, 3: 0x00ff00, 4: 0x00ffff, 5: 0x0000ff, 6: 0xff00ff, 7: 0xffffff, 8: 0x808080, 9: 0xc0c0c0,
    250: 0x333333, 251: 0x505050, 252: 0x696969, 253: 0x828282, 254: 0xbebebe, 255: 0xffffff };
  if (fissi[i] !== undefined) return fissi[i];
  if (i < 10 || i > 249) return 0xffffff;
  const h = Math.floor((i - 10) / 10) * 15 / 360, j = (i - 10) % 10, v = [1, 1, 0.8, 0.8, 0.6, 0.6, 0.5, 0.5, 0.3, 0.3][j], s = j % 2 ? 0.5 : 1;
  return new THREE.Color().setHSL(h, s, v * (1 - s / 2)).getHex();
}
// ---------------------------------------------------------------- lettura
function coppie(testo) {
  const L = testo.split(/\r?\n/), out = new Array(Math.floor(L.length / 2));
  for (let i = 0, k = 0; i + 1 < L.length; i += 2, k++) out[k] = [parseInt(L[i], 10), L[i + 1].trim()];
  return out;
}
function leggi(testo) {
  const P = coppie(testo), layer = new Map(), blocchi = new Map(), ent = [];
  let vista = null, i = 0, sez = null, blocco = null, unita = 0;
  const leggiEntita = () => {         // P[i] = [0, TIPO]; ritorna {tipo, g: Map(codice -> [valori])}
    const e = { tipo: P[i][1], g: new Map() }; i++;
    while (i < P.length && P[i][0] !== 0) { const [c, v] = P[i]; if (!e.g.has(c)) e.g.set(c, []); e.g.get(c).push(v); i++; }
    return e;
  };
  while (i < P.length) {
    const [c, v] = P[i];
    if (c === 0 && v === 'SECTION') { sez = P[i + 1] && P[i + 1][1]; i += 2; continue; }
    if (c === 0 && v === 'ENDSEC') { sez = null; i++; continue; }
    if (sez === 'HEADER' && c === 9 && v === '$INSUNITS' && P[i + 1]) { unita = +P[i + 1][1]; i += 2; continue; }
    if (c === 0 && sez === 'TABLES') {
      if (v === 'LAYER' || v === 'VPORT') {
        const e = leggiEntita();
        if (v === 'LAYER' && e.g.has(2)) { const n = e.g.get(2)[0]; layer.set(n, { col: e.g.has(420) ? +e.g.get(420)[0] : aci(Math.abs(+(e.g.get(62)?.[0] ?? 7))), spento: +(e.g.get(62)?.[0] ?? 7) < 0 }); }
        if (v === 'VPORT' && /^\*active$/i.test(e.g.get(2)?.[0] || '')) {
          const n = (k) => +(e.g.get(k)?.[0] ?? 0);
          vista = { dir: new THREE.Vector3(n(16), n(26), n(36)), target: new THREE.Vector3(n(17), n(27), n(37)), centro: [n(12), n(22)], alt: n(40) };
        }
        continue;
      }
      i++; continue;
    }
    if (c === 0 && sez === 'BLOCKS') {
      if (v === 'BLOCK') { const e = leggiEntita(); blocco = { nome: e.g.get(2)?.[0] || '', base: [+(e.g.get(10)?.[0] || 0), +(e.g.get(20)?.[0] || 0), +(e.g.get(30)?.[0] || 0)], ent: [] }; blocchi.set(blocco.nome, blocco); continue; }
      if (v === 'ENDBLK') { blocco = null; leggiEntita(); continue; }
      const e = leggiEntita(); if (blocco) leggiSeq(e, blocco.ent); continue;
    }
    if (c === 0 && sez === 'ENTITIES') { const e = leggiEntita(); leggiSeq(e, ent); continue; }
    i++;
  }
  function leggiSeq(e, dove) {        // POLYLINE: raccoglie i VERTEX fino a SEQEND
    if (e.tipo === 'POLYLINE') { e.v = []; while (i < P.length && P[i][1] === 'VERTEX') e.v.push(leggiEntita()); if (i < P.length && P[i][1] === 'SEQEND') leggiEntita(); }
    else if (e.tipo === 'INSERT' && +(e.g.get(66)?.[0] || 0) === 1) { while (i < P.length && P[i][1] === 'ATTRIB') leggiEntita(); if (i < P.length && P[i][1] === 'SEQEND') leggiEntita(); }
    dove.push(e);
  }
  return { layer, blocchi, ent, vista, unita };
}
// ---------------------------------------------------------------- geometria
const num = (e, c, k = 0, d = 0) => { const a = e.g.get(c); return a && a[k] !== undefined ? +a[k] : d; };
function ocs(e) {                    // matrice OCS -> WCS (algoritmo dell'asse arbitrario)
  const n = new THREE.Vector3(num(e, 210, 0, 0), num(e, 220, 0, 0), num(e, 230, 0, 1));
  if (Math.abs(n.x) < 1e-9 && Math.abs(n.y) < 1e-9) return n.z < 0 ? new THREE.Matrix4().makeScale(-1, 1, -1) : null;
  n.normalize();
  const ax = (Math.abs(n.x) < 1 / 64 && Math.abs(n.y) < 1 / 64) ? new THREE.Vector3(0, 1, 0).cross(n) : new THREE.Vector3(0, 0, 1).cross(n);
  ax.normalize(); const ay = n.clone().cross(ax).normalize();
  return new THREE.Matrix4().makeBasis(ax, ay, n);
}
function costruisci(dati, perIfc = false) {
  const elementi = []; let cur = null;       // solo per l'IFC: un elemento per entità di primo livello (blocco = un oggetto)
  const strati = new Map();          // layer -> {linee: [], colLinee: [], tri: [], colTri: [], punti, testi: []}
  const S = (l) => { if (!strati.has(l)) strati.set(l, { linee: [], colL: [], tri: [], colT: [], testi: [] }); return strati.get(l); };
  const conta = { solidi: 0, entita: 0 };
  const colore = (e, padre) => {
    if (e.g.has(420)) return +e.g.get(420)[0];
    const c = num(e, 62, 0, 256), l = e.g.get(8)?.[0] || '0';
    if (c === 0) return padre ?? 0xffffff;                 // BYBLOCK
    if (c === 256) return (l === '0' && padre != null) ? padre : (dati.layer.get(l)?.col ?? 0xffffff);
    return aci(Math.abs(c));
  };
  const v3 = new THREE.Vector3();
  function seg(st, M, c, a, b) { v3.set(...a).applyMatrix4(M); st.linee.push(v3.x, v3.y, v3.z); if (cur) cur.lin.push(v3.x, v3.y, v3.z); v3.set(...b).applyMatrix4(M); st.linee.push(v3.x, v3.y, v3.z); if (cur) cur.lin.push(v3.x, v3.y, v3.z); const k = new THREE.Color(c); st.colL.push(k.r, k.g, k.b, k.r, k.g, k.b); }
  function tri(st, M, c, a, b, d) { for (const p of [a, b, d]) { v3.set(...p).applyMatrix4(M); st.tri.push(v3.x, v3.y, v3.z); if (cur) cur.tri.push(v3.x, v3.y, v3.z); } const k = new THREE.Color(c); for (let q = 0; q < 3; q++) st.colT.push(k.r, k.g, k.b); }
  function polilinea(st, M, c, pts, chiusa) { for (let q = 0; q + 1 < pts.length; q++) seg(st, M, c, pts[q], pts[q + 1]); if (chiusa && pts.length > 2) seg(st, M, c, pts[pts.length - 1], pts[0]); }
  function arco(cx, cy, r, a0, a1, z) { const pts = []; let d = a1 - a0; if (d <= 0) d += 360; const n = Math.max(8, Math.ceil(d / 6)); for (let q = 0; q <= n; q++) { const a = (a0 + d * q / n) * Math.PI / 180; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a), z]); } return pts; }
  function disegna(lista, M, padreLayer, padreCol, prof) {
    for (const e of lista) {
      conta.entita++;
      let l = e.g.get(8)?.[0] || '0'; if (l === '0' && padreLayer) l = padreLayer;
      const st = S(l), c = colore(e, padreCol), p = (k) => [num(e, 10 + k), num(e, 20 + k), num(e, 30 + k)];
      const Mo = ocs(e), Me = Mo ? M.clone().multiply(Mo) : M;
      if (perIfc && prof === 0) { cur = { layer: l, tipo: e.tipo, blocco: e.tipo === 'INSERT' ? e.g.get(2)?.[0] || '' : '', col: c, tri: [], lin: [] }; elementi.push(cur); }
      switch (e.tipo) {
        case 'LINE': seg(st, M, c, p(0), p(1)); break;
        case '3DFACE': case 'SOLID': case 'TRACE': {
          let a = p(0), b = p(1), d = p(2), f = p(3); const MM = e.tipo === '3DFACE' ? M : Me;
          if (e.tipo !== '3DFACE') [d, f] = [f, d];          // SOLID: ordine 1-2-4-3
          tri(st, MM, c, a, b, d); if (f[0] !== d[0] || f[1] !== d[1] || f[2] !== d[2]) tri(st, MM, c, a, d, f);
          if (e.tipo === '3DFACE') { const inv = num(e, 70); const q = [a, b, d, f]; for (let k = 0; k < 4; k++) if (!(inv & (1 << k))) seg(st, M, c, q[k], q[(k + 1) % 4]); }
          break; }
        case 'LWPOLYLINE': {
          const xs = e.g.get(10) || [], ys = e.g.get(20) || [], z = num(e, 38);
          polilinea(st, Me, c, xs.map((x, k) => [+x, +ys[k], z]), num(e, 70) & 1); break; }
        case 'POLYLINE': {
          const fl = num(e, 70), V = e.v || [];
          if (fl & 64) {                                       // polyface mesh
            const pos = [], facce = [];
            for (const v of V) { const f = num(v, 70); if (f & 64) pos.push([num(v, 10), num(v, 20), num(v, 30)]); else if (f & 128) facce.push([num(v, 71), num(v, 72), num(v, 73), num(v, 74)]); }
            for (const f of facce) {
              const ix = f.filter((k) => k !== 0); const P2 = ix.map((k) => pos[Math.abs(k) - 1]).filter(Boolean); if (P2.length < 3) continue;
              for (let k = 1; k + 1 < P2.length; k++) tri(st, M, c, P2[0], P2[k], P2[k + 1]);
              for (let k = 0; k < ix.length; k++) if (ix[k] > 0) { const a = pos[ix[k] - 1], b = pos[Math.abs(ix[(k + 1) % ix.length]) - 1]; if (a && b) seg(st, M, c, a, b); }
            }
          } else if (fl & 16) {                                // polygon mesh M x N
            const m = num(e, 71), n = num(e, 72), pos = V.map((v) => [num(v, 10), num(v, 20), num(v, 30)]);
            for (let a = 0; a + 1 < m; a++) for (let b = 0; b + 1 < n; b++) { const q = (x, y) => pos[x * n + y]; if (q(a, b) && q(a + 1, b + 1)) { tri(st, M, c, q(a, b), q(a + 1, b), q(a + 1, b + 1)); tri(st, M, c, q(a, b), q(a + 1, b + 1), q(a, b + 1)); } }
          } else {
            const z = num(e, 30), pts = V.map((v) => [num(v, 10), num(v, 20), (fl & 8) ? num(v, 30) : z]);
            polilinea(st, (fl & 8) ? M : Me, c, pts, fl & 1);
          }
          break; }
        case 'CIRCLE': polilinea(st, Me, c, arco(num(e, 10), num(e, 20), num(e, 40), 0, 360, num(e, 30)), false); break;
        case 'ARC': polilinea(st, Me, c, arco(num(e, 10), num(e, 20), num(e, 40), num(e, 50), num(e, 51), num(e, 30)), false); break;
        case 'ELLIPSE': {
          const C = p(0), A = [num(e, 11), num(e, 21), num(e, 31)], r = num(e, 40, 0, 1), t0 = num(e, 41, 0, 0), t1 = num(e, 42, 0, Math.PI * 2);
          const n = new THREE.Vector3(num(e, 210, 0, 0), num(e, 220, 0, 0), num(e, 230, 0, 1)), a = new THREE.Vector3(...A), b = n.clone().cross(a).multiplyScalar(r);
          let d = t1 - t0; if (d <= 0) d += Math.PI * 2; const pts = [];
          for (let q = 0; q <= 48; q++) { const t = t0 + d * q / 48; pts.push([C[0] + a.x * Math.cos(t) + b.x * Math.sin(t), C[1] + a.y * Math.cos(t) + b.y * Math.sin(t), C[2] + a.z * Math.cos(t) + b.z * Math.sin(t)]); }
          polilinea(st, M, c, pts, false); break; }
        case 'POINT': { const a = p(0), s = 0.02; seg(st, M, c, [a[0] - s, a[1], a[2]], [a[0] + s, a[1], a[2]]); seg(st, M, c, [a[0], a[1] - s, a[2]], [a[0], a[1] + s, a[2]]); break; }
        case 'TEXT': case 'MTEXT': {
          let t = (e.g.get(1) || []).join('') + (e.g.get(3) || []).join('');
          t = t.replace(/\\P/g, ' ').replace(/\\[A-Za-z][^;]*;/g, '').replace(/[{}]/g, '').replace(/%%[cC]/g, 'Ø').replace(/%%[dD]/g, '°').replace(/%%[pP]/g, '±');
          if (!t.trim()) break;
          const a = (e.tipo === 'TEXT' && (num(e, 72) || num(e, 73))) ? [num(e, 11), num(e, 21), num(e, 31)] : p(0);
          const pos = new THREE.Vector3(...a).applyMatrix4(e.tipo === 'TEXT' ? Me : M);
          const s = new THREE.Vector3(); M.decompose(new THREE.Vector3(), new THREE.Quaternion(), s);
          st.testi.push({ t: t.slice(0, 120), pos, h: num(e, 40, 0, 1) * Math.abs(s.x || 1), c }); break; }
        case 'INSERT': {
          const b = dati.blocchi.get(e.g.get(2)?.[0]); if (!b || prof > 12) break;
          const nc = Math.max(1, num(e, 70, 0, 1)), nr = Math.max(1, num(e, 71, 0, 1)), dc = num(e, 44), dr = num(e, 45);
          for (let ci = 0; ci < nc; ci++) for (let ri = 0; ri < nr; ri++) {
            const T = new THREE.Matrix4().makeTranslation(num(e, 10) + ci * dc, num(e, 20) + ri * dr, num(e, 30))
              .multiply(new THREE.Matrix4().makeRotationZ(num(e, 50) * Math.PI / 180))
              .multiply(new THREE.Matrix4().makeScale(num(e, 41, 0, 1) || 1, num(e, 42, 0, 1) || 1, num(e, 43, 0, 1) || 1))
              .multiply(new THREE.Matrix4().makeTranslation(-b.base[0], -b.base[1], -b.base[2]));
            disegna(b.ent, (Mo ? M.clone().multiply(Mo) : M.clone()).multiply(T), l, c, prof + 1);
          }
          break; }
        case '3DSOLID': case 'BODY': case 'REGION': case 'SURFACE': conta.solidi++; break;
        default: break;
      }
    }
  }
  disegna(dati.ent, new THREE.Matrix4(), null, null, 0);
  return { strati, conta, elementi: elementi.filter((e) => e.tri.length || e.lin.length) };
}
// ---------------------------------------------------------------- scena
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, logarithmicDepthBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene();
scene.add(new THREE.HemisphereLight(0xffffff, 0x666666, 1.6)); const sole = new THREE.DirectionalLight(0xffffff, 1.4); sole.position.set(1, -2, 3); scene.add(sole);
let orto = true;
const camP = new THREE.PerspectiveCamera(45, 1, 0.01, 1e7), camO = new THREE.OrthographicCamera(-1, 1, 1, -1, -1e7, 1e7);
for (const c of [camP, camO]) c.up.set(0, 0, 1);
let camera = camO;
const orbit = new OrbitControls(camera, canvas); orbit.enableDamping = true; orbit.dampingFactor = 0.25; orbit.screenSpacePanning = true;
orbit.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.PAN };
orbit.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
// Maiusc/Ctrl + sinistro = sposta: lo fa già OrbitControls (1.1: tolto il cambio di tasto su keydown, che con la vista
// attiva invertiva il comportamento e faceva RUOTARE con Maiusc+sinistro)
const gruppi = new Map(); let box = new THREE.Box3(), dati = null, testiVis = true;
function ridimensiona() {
  const r = $('vista').getBoundingClientRect(); if (!r.width) return;
  renderer.setSize(r.width, r.height, false); camP.aspect = r.width / r.height; camP.updateProjectionMatrix();
  const h = (camO.top - camO.bottom) / 2 || 1; camO.left = -h * camP.aspect; camO.right = h * camP.aspect; camO.updateProjectionMatrix();
}
new ResizeObserver(ridimensiona).observe($('vista'));
const DIR = { pianta: [0, 0, 1], so: [-1, -1, 1], se: [1, -1, 1], ne: [1, 1, 1], no: [-1, 1, 1], fronte: [0, -1, 0], lato: [1, 0, 0] };
function boxVisibile() {        // ingombro dei soli layer accesi (testi esclusi)
  const b = new THREE.Box3();
  for (const g of gruppi.values()) if (g.visible) for (const o of g.children) if (o.geometry) { o.geometry.computeBoundingBox(); b.union(o.geometry.boundingBox); }
  return b.isEmpty() ? box : b;
}
function inquadra(b, d) {          // stessa direzione di vista, ingombro b a pieno schermo
  const c = b.getCenter(new THREE.Vector3()), R = b.getSize(new THREE.Vector3()).length() / 2 || 1;
  for (const cam of [camP, camO]) { cam.position.copy(c).addScaledVector(d, R * 2.6); cam.lookAt(c); }
  const asp = camP.aspect || 1, h = R * 0.8; camO.top = h; camO.bottom = -h; camO.left = -h * asp; camO.right = h * asp; camO.zoom = 1; camO.near = -R * 20; camO.far = R * 20; camO.updateProjectionMatrix();
  camP.near = R / 1000; camP.far = R * 100; camP.updateProjectionMatrix();
  orbit.target.copy(c); orbit.update();
}
function zoomTutto() { const d = camera.position.clone().sub(orbit.target); if (d.lengthSq() < 1e-12) d.set(-1, -1, 1); inquadra(boxVisibile(), d.normalize()); }
function vista(nomeV) {
  const box = boxVisibile();
  if (box.isEmpty()) return;
  let d = nomeV === 'file' && dati.vista && dati.vista.dir.lengthSq() > 0 ? dati.vista.dir.clone() : new THREE.Vector3(...(DIR[nomeV] || DIR.so));
  d.normalize(); const c = box.getCenter(new THREE.Vector3()), R = box.getSize(new THREE.Vector3()).length() / 2 || 1;
  const up = Math.abs(d.z) > 0.999 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1);
  for (const cam of [camP, camO]) { cam.up.copy(up); cam.position.copy(c).addScaledVector(d, R * 2.6); cam.lookAt(c); }
  const asp = camP.aspect || 1, h = R * 0.8; camO.top = h; camO.bottom = -h; camO.left = -h * asp; camO.right = h * asp; camO.zoom = 1; camO.near = -R * 20; camO.far = R * 20; camO.updateProjectionMatrix();
  camP.near = R / 1000; camP.far = R * 100; camP.updateProjectionMatrix();
  orbit.target.copy(c); orbit.update();
  for (const b of document.querySelectorAll('[data-v]')) b.setAttribute('aria-pressed', String(b.dataset.v === nomeV));
}
function impostaCamera(o) {
  const vecchia = camera; orto = o; camera = o ? camO : camP; camera.position.copy(vecchia.position); camera.up.copy(vecchia.up); camera.lookAt(orbit.target);
  orbit.object = camera; orbit.update(); $('b-orto').setAttribute('aria-pressed', String(o)); $('b-orto').textContent = o ? 'Assonometria' : 'Prospettiva';
}
function etichetta(t, h, col) {
  const cv = document.createElement('canvas'), g = cv.getContext('2d'), px = 48; g.font = `${px}px system-ui,Segoe UI,sans-serif`;
  const w = Math.ceil(g.measureText(t).width) + 8; cv.width = w; cv.height = px + 12; g.font = `${px}px system-ui,Segoe UI,sans-serif`;
  g.fillStyle = '#' + new THREE.Color(col).getHexString(); g.textBaseline = 'middle'; g.fillText(t, 4, cv.height / 2);
  const tx = new THREE.CanvasTexture(cv); tx.anisotropy = 4;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, depthTest: true, transparent: true }));
  sp.scale.set(h * w / px, h * cv.height / px, 1); sp.center.set(0, 0.5); return sp;
}
function popola(geo) {
  let nTesti = 0;
  for (const [l, st] of geo.strati) {
    const g = new THREE.Group(); g.name = l;
    if (st.linee.length) { const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(st.linee, 3)); bg.setAttribute('color', new THREE.Float32BufferAttribute(st.colL, 3)); g.add(new THREE.LineSegments(bg, new THREE.LineBasicMaterial({ vertexColors: true }))); }
    if (st.tri.length) { const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(st.tri, 3)); bg.setAttribute('color', new THREE.Float32BufferAttribute(st.colT, 3)); bg.computeVertexNormals();
      g.add(new THREE.Mesh(bg, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8, metalness: 0, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }))); }
    const gt = new THREE.Group(); gt.name = 'testi';
    for (const t of st.testi) { if (nTesti++ > 3000) break; const sp = etichetta(t.t, t.h, t.c); sp.position.copy(t.pos); gt.add(sp); }
    g.add(gt); g.visible = !(dati.layer.get(l)?.spento); scene.add(g); gruppi.set(l, g);
    for (const o of g.children) if (o.geometry) { o.geometry.computeBoundingBox(); box.union(o.geometry.boundingBox); }
  }
  // layer
  const box2 = $('layer'); box2.innerHTML = ''; $('n-layer').textContent = gruppi.size;
  for (const [l, g] of [...gruppi].sort((a, b) => a[0].localeCompare(b[0]))) {
    const r = document.createElement('label'); r.className = 'riga';
    r.innerHTML = `<input type="checkbox" ${g.visible ? 'checked' : ''}><span class="sw" style="background:#${new THREE.Color(dati.layer.get(l)?.col ?? 0xffffff).getHexString()}"></span><span></span>`;
    r.lastChild.textContent = l; r.title = l; r.querySelector('input').onchange = (e) => { g.visible = e.target.checked; };
    box2.append(r);
  }
}
function aggiornaColoreLinee(chiaro) {   // su fondo bianco il colore 7 (bianco) diventa nero
  for (const g of gruppi.values()) g.traverse((o) => {
    if (o.isLineSegments) { const c = o.geometry.attributes.color; if (!o.userData.orig) o.userData.orig = c.array.slice(); for (let k = 0; k < c.count; k++) { const r = o.userData.orig[k * 3], gg = o.userData.orig[k * 3 + 1], b = o.userData.orig[k * 3 + 2]; const bianco = r > 0.95 && gg > 0.95 && b > 0.95; c.setXYZ(k, chiaro && bianco ? 0 : r, chiaro && bianco ? 0 : gg, chiaro && bianco ? 0 : b); } c.needsUpdate = true; }
  });
}
let chiaro = false;
$('b-sfondo').onclick = () => { chiaro = !chiaro; document.body.classList.toggle('chiaro', chiaro); scene.background = new THREE.Color(chiaro ? 0xffffff : 0x1b1f23); aggiornaColoreLinee(chiaro); $('b-sfondo').textContent = chiaro ? 'Sfondo scuro' : 'Sfondo bianco'; };
scene.background = new THREE.Color(0x1b1f23);
$('b-layer').onclick = () => { const on = !document.body.classList.toggle('senza-layer'); $('b-layer').setAttribute('aria-pressed', String(on)); setTimeout(ridimensiona, 30); };
$('b-tutti').onclick = () => { for (const g of gruppi.values()) g.visible = true; document.querySelectorAll('#layer input').forEach((c) => { c.checked = true; }); };
$('b-nessuno').onclick = () => { for (const g of gruppi.values()) g.visible = false; document.querySelectorAll('#layer input').forEach((c) => { c.checked = false; }); };
$('b-testi').onclick = () => { testiVis = !testiVis; for (const g of gruppi.values()) { const t = g.getObjectByName('testi'); if (t) t.visible = testiVis; } $('b-testi').setAttribute('aria-pressed', String(testiVis)); };
$('b-orto').onclick = () => impostaCamera(!orto);
for (const b of document.querySelectorAll('[data-v]')) b.onclick = () => vista(b.dataset.v);
$('b-2d').onclick = () => { location.href = 'index.html' + location.search + (location.search ? '&' : '?') + 'no3d=1'; };
window.immagineStampa = (scala = 3) => {
  const pr = renderer.getPixelRatio(), bg = scene.background, era = chiaro; if (!era) aggiornaColoreLinee(true);
  scene.background = new THREE.Color(0xffffff); renderer.setPixelRatio(pr * scala); ridimensiona(); renderer.render(scene, camera);
  const url = canvas.toDataURL('image/png'); scene.background = bg; if (!era) aggiornaColoreLinee(false); renderer.setPixelRatio(pr); ridimensiona(); return url;
};
window.stampa = () => { const img = window.immagineStampa(2), w = window.open('', '_blank'); if (!w) return;
  w.document.write(`<!DOCTYPE html><title>${nome}</title><style>@page{size:landscape;margin:8mm}body{margin:0;font:11px system-ui}img{width:100%;max-height:95vh;object-fit:contain}</style><img src="${img}"><div>${nome} — vista 3D — ${new Date().toLocaleString('it-IT')}</div>`);
  w.document.close(); w.onload = () => { w.focus(); w.print(); }; };
$('b-stampa').onclick = () => window.stampa();
$('b-png').onclick = () => { const a = document.createElement('a'); a.href = window.immagineStampa(2); a.download = nome.replace(/\.dxf$/i, '') + '_3D.png'; a.click(); };
// zoom finestra: si trascina un rettangolo con il tasto sinistro
let zf = null;
const rett = document.createElement('div'); rett.style.cssText = 'position:absolute;border:1.5px dashed #00a862;background:rgba(0,168,98,.08);pointer-events:none;display:none;z-index:2'; $('vista').append(rett);
$('b-zf').onclick = () => { zf = zf ? null : {}; orbit.enabled = !zf; $('b-zf').setAttribute('aria-pressed', String(!!zf)); $('hud').textContent = zf ? 'Zoom finestra: trascina un rettangolo attorno alla zona da ingrandire (Esc annulla)' : 'Sinistro ruota · destro, centrale o Maiusc+sinistro sposta · rotella zoom · doppio clic zoom tutto'; };
const finisciZf = () => { zf = null; orbit.enabled = true; rett.style.display = 'none'; $('b-zf').setAttribute('aria-pressed', 'false'); $('hud').textContent = 'Sinistro ruota · destro, centrale o Maiusc+sinistro sposta · rotella zoom · doppio clic zoom tutto'; };
addEventListener('keydown', (e) => { if (e.key === 'Escape' && zf) finisciZf(); });
canvas.addEventListener('pointerdown', (e) => { if (!zf || e.button !== 0) return; const r = canvas.getBoundingClientRect(); zf.x0 = e.clientX - r.left; zf.y0 = e.clientY - r.top; zf.r = r; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', (e) => { if (!zf || zf.x0 == null) return; zf.x1 = e.clientX - zf.r.left; zf.y1 = e.clientY - zf.r.top;
  Object.assign(rett.style, { display: 'block', left: Math.min(zf.x0, zf.x1) + 'px', top: Math.min(zf.y0, zf.y1) + 'px', width: Math.abs(zf.x1 - zf.x0) + 'px', height: Math.abs(zf.y1 - zf.y0) + 'px' }); });
canvas.addEventListener('pointerup', () => {
  if (!zf || zf.x0 == null) return; const { x0, y0, r } = zf, x1 = zf.x1 ?? x0, y1 = zf.y1 ?? y0; finisciZf();
  const w = Math.abs(x1 - x0), h = Math.abs(y1 - y0); if (w < 8 || h < 8) return;
  // centro del rettangolo sul piano che passa per il bersaglio, perpendicolare alla vista
  const ndc = new THREE.Vector2(((x0 + x1) / 2) / r.width * 2 - 1, -((y0 + y1) / 2) / r.height * 2 + 1), ray = new THREE.Raycaster(); ray.setFromCamera(ndc, camera);
  const dir = camera.getWorldDirection(new THREE.Vector3()), piano = new THREE.Plane().setFromNormalAndCoplanarPoint(dir, orbit.target);
  const c = ray.ray.intersectPlane(piano, new THREE.Vector3()); if (!c) return;
  const k = Math.max(w / r.width, h / r.height), sp = c.clone().sub(orbit.target);
  camera.position.add(sp); orbit.target.copy(c);
  if (camera === camO) { camO.zoom /= k; camO.updateProjectionMatrix(); } else camera.position.copy(c).addScaledVector(camera.position.clone().sub(c), k);
  orbit.update();
});
canvas.addEventListener('dblclick', () => { if (!zf) zoomTutto(); });
$('b-zt').onclick = zoomTutto;
// ---------------------------------------------------------------- 1.2 esportazione IFC4
const B64 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$';
function guid() {                     // GlobalId IFC (22 caratteri) da 128 bit casuali
  const b = crypto.getRandomValues(new Uint8Array(16)); let n = 0n; for (const x of b) n = (n << 8n) | BigInt(x);
  let s = ''; for (let k = 0; k < 22; k++) { s = B64[Number(n & 63n)] + s; n >>= 6n; } return s.replace(/^./, (c) => B64[B64.indexOf(c) & 3]);
}
const stp = (t) => "'" + String(t ?? '').replace(/'/g, "''").replace(/\\/g, '\\\\').replace(/[^\x20-\x7e]/g, (c) => '\\X2\\' + c.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0') + '\\X0\\') + "'";
const rn = (v) => { let s = String(Math.round(v * 1e4) / 1e4); if (s === '-0') s = '0'; return /[.e]/.test(s) ? s : s + '.'; };
function classeDaLayer(l, haFacce, s2x3) {    // dedotta dal nome del layer; nel dubbio elemento generico
  const u = l.toUpperCase();
  if (s2x3) return /CANAL|DUCT|TUB|PIPE|PIPING|PASSEREL|CAVIDOTT|POLIFOR|TRAY/.test(u) || (!haFacce && /(^|_)(H2|GAS|ACS|RAF|ANT|IDR)(_|$)/.test(u)) ? 'IFCFLOWSEGMENT' : 'IFCBUILDINGELEMENTPROXY';
  if (/CANAL|DUCT/.test(u)) return 'IFCDUCTSEGMENT';
  if (/TUB|PIPE|PIPING/.test(u) || (!haFacce && /(^|_)(H2|GAS|ACS|RAF|ANT|IDR)(_|$)/.test(u))) return 'IFCPIPESEGMENT';
  if (/PASSEREL|CAVIDOTT|POLIFOR|TRAY/.test(u)) return 'IFCCABLECARRIERSEGMENT';
  return 'IFCBUILDINGELEMENTPROXY';
}
function catene(lin) {                  // segmenti -> polilinee continue (fine = inizio del successivo)
  const out = []; let c = null; const ug = (a, k) => Math.abs(a[0] - lin[k]) < 1e-6 && Math.abs(a[1] - lin[k + 1]) < 1e-6 && Math.abs(a[2] - lin[k + 2]) < 1e-6;
  for (let k = 0; k < lin.length; k += 6) {
    if (c && ug(c[c.length - 1], k)) c.push([lin[k + 3], lin[k + 4], lin[k + 5]]);
    else { c = [[lin[k], lin[k + 1], lin[k + 2]], [lin[k + 3], lin[k + 4], lin[k + 5]]]; out.push(c); }
  }
  return out;
}
async function creaIFC() {
  if (!dati) return;
  const SCHEMA = (() => { try { return localStorage.getItem('pv-ifc-schema') || 'IFC4'; } catch (e) { return 'IFC4'; } })();
  const S2 = SCHEMA === 'IFC2X3';
  const RAGGIO = 0.015;                 // tubi grafici per le linee: 3 cm di diametro (non è il diametro reale)
  stato('Creazione dell\'IFC…'); await new Promise((ok) => setTimeout(ok, 20));
  try {
    const geo = costruisci(dati, true), k = ({ 1: 0.0254, 2: 0.3048, 4: 0.001, 5: 0.01, 6: 1, 7: 1000 })[dati.unita] ?? 1;
    const L = []; let n = 0; const E = (t) => { L.push(`#${++n}=${t};`); return '#' + n; };
    const o = E('IFCCARTESIANPOINT((0.,0.,0.))'), z = E('IFCDIRECTION((0.,0.,1.))'), x = E('IFCDIRECTION((1.,0.,0.))'), ax = E(`IFCAXIS2PLACEMENT3D(${o},${z},${x})`);
    const ctx = E(`IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-05,${ax},$)`), body = E(`IFCGEOMETRICREPRESENTATIONSUBCONTEXT('Body','Model',*,*,*,*,${ctx},$,.MODEL_VIEW.,$)`);
    const asse = E(`IFCGEOMETRICREPRESENTATIONSUBCONTEXT('Axis','Model',*,*,*,*,${ctx},$,.MODEL_VIEW.,$)`);
    const un = E(`IFCUNITASSIGNMENT((${E('IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.)')},${E('IFCSIUNIT(*,.PLANEANGLEUNIT.,$,.RADIAN.)')}))`);
    const base = nome.replace(/\.dxf$/i, '');
    const prj = E(`IFCPROJECT('${guid()}',$,${stp(base)},${stp('IFC creato da Project Viewer dal DXF 3D ' + nome)},$,$,$,(${ctx}),${un})`);
    const lp0 = E(`IFCLOCALPLACEMENT($,${ax})`), site = E(`IFCSITE('${guid()}',$,'Sito',$,$,${lp0},$,$,.ELEMENT.,$,$,$,$,$)`);
    const lp1 = E(`IFCLOCALPLACEMENT(${lp0},${ax})`), bld = E(`IFCBUILDING('${guid()}',$,${stp(base)},$,$,${lp1},$,$,.ELEMENT.,$,$,$)`);
    const lp2 = E(`IFCLOCALPLACEMENT(${lp1},${ax})`), sto = E(`IFCBUILDINGSTOREY('${guid()}',$,'DXF 3D',$,$,${lp2},$,$,.ELEMENT.,0.)`);
    E(`IFCRELAGGREGATES('${guid()}',$,$,$,${prj},(${site}))`); E(`IFCRELAGGREGATES('${guid()}',$,$,$,${site},(${bld}))`); E(`IFCRELAGGREGATES('${guid()}',$,$,$,${bld},(${sto}))`);
    const lpE = S2 ? null : E(`IFCLOCALPLACEMENT(${lp2},${ax})`);
    const stili = new Map(), stile = (c) => { if (!stili.has(c)) { const q = new THREE.Color(c); const rgb = E(`IFCCOLOURRGB($,${rn(q.r)},${rn(q.g)},${rn(q.b)})`);
      stili.set(c, E(`IFCSURFACESTYLE($,.BOTH.,(${E(`IFCSURFACESTYLERENDERING(${rgb},0.,$,$,$,$,$,$,.NOTDEFINED.)`)}))`)); } return stili.get(c); };
    const perLayer = new Map(), psets = new Map(), conta = new Map(); let nTri = 0, nLin = 0;
    for (const el of geo.elementi) {
      const sig = (/^[A-Za-z0-9]+_(.+)$/.exec(el.layer)?.[1] || el.layer).split('_')[0].toUpperCase().replace(/[^A-Z0-9]/g, '') || 'DXF';
      const cl = classeDaLayer(el.layer, el.tri.length > 0, S2), q = (conta.get(el.layer) || 0) + 1; conta.set(el.layer, q);
      const nomeEl = `${sig}-${el.blocco || el.tipo} ${q}`, reps = [];
      const ss = stile(el.col);
      if (el.tri.length) {                 // facce: punti senza doppioni + indici
        const idx = new Map(), pts = [], tri = [];
        for (let a = 0; a < el.tri.length; a += 3) { const key = rn(el.tri[a] * k) + ',' + rn(el.tri[a + 1] * k) + ',' + rn(el.tri[a + 2] * k); let j = idx.get(key); if (!j) { pts.push('(' + key + ')'); j = pts.length; idx.set(key, j); } tri.push(j); }
        const f = []; for (let a = 0; a + 2 < tri.length; a += 3) if (tri[a] !== tri[a + 1] && tri[a + 1] !== tri[a + 2] && tri[a] !== tri[a + 2]) f.push(`(${tri[a]},${tri[a + 1]},${tri[a + 2]})`);
        if (f.length && S2) {              // IFC2X3: niente tessellazione indicizzata -> superficie a facce
          const ip = pts.map((q) => E(`IFCCARTESIANPOINT(${q})`));
          const facce = f.map((q) => { const [a1, b1, c1] = q.slice(1, -1).split(',').map((v) => ip[+v - 1]); return E(`IFCFACE((${E(`IFCFACEOUTERBOUND(${E(`IFCPOLYLOOP((${a1},${b1},${c1}))`)},.T.)`)}))`); });
          const fs = E(`IFCFACEBASEDSURFACEMODEL((${E(`IFCCONNECTEDFACESET((${facce.join(',')}))`)}))`); E(`IFCSTYLEDITEM(${fs},(${E(`IFCPRESENTATIONSTYLEASSIGNMENT((${ss}))`)}),$)`);
          reps.push(E(`IFCSHAPEREPRESENTATION(${body},'Body','SurfaceModel',(${fs}))`)); nTri += f.length;
        } else if (f.length) { const fs = E(`IFCTRIANGULATEDFACESET(${E(`IFCCARTESIANPOINTLIST3D((${pts.join(',')}),$)`)},$,$,(${f.join(',')}),$)`); E(`IFCSTYLEDITEM(${fs},(${ss}),$)`);
          reps.push(E(`IFCSHAPEREPRESENTATION(${body},'Body','Tessellation',(${fs}))`)); nTri += f.length; }
      } else if (el.lin.length) {          // solo linee (tubi disegnati come polilinee 3D): asse + tubo grafico
        const cs = catene(el.lin.map((v) => v * k)), solidi = [], curve = [];
        for (const c of cs) {
          const pl = E(`IFCPOLYLINE((${c.map((p) => E(`IFCCARTESIANPOINT((${rn(p[0])},${rn(p[1])},${rn(p[2])}))`)).join(',')}))`); curve.push(pl);
          let lung = 0; for (let a = 1; a < c.length; a++) lung += Math.hypot(c[a][0] - c[a - 1][0], c[a][1] - c[a - 1][1], c[a][2] - c[a - 1][2]);
          if (lung > 1e-4) { const sd = E(`IFCSWEPTDISKSOLID(${pl},${rn(RAGGIO)},$,${S2 ? '0.,' + rn(c.length - 1) : '$,$'})`); E(`IFCSTYLEDITEM(${sd},(${S2 ? E(`IFCPRESENTATIONSTYLEASSIGNMENT((${ss}))`) : ss}),$)`); solidi.push(sd); }
        }
        if (solidi.length) reps.push(E(`IFCSHAPEREPRESENTATION(${body},'Body','AdvancedSweptSolid',(${solidi.join(',')}))`));
        if (curve.length) reps.push(E(`IFCSHAPEREPRESENTATION(${asse},'Axis','Curve3D',(${curve.join(',')}))`)); nLin += cs.length;
      }
      if (!reps.length) continue;
      const pds = E(`IFCPRODUCTDEFINITIONSHAPE($,$,(${reps.join(',')}))`);
      const id = E(`${cl}('${guid()}',$,${stp(nomeEl)},$,${stp(el.layer)},${S2 ? E(`IFCLOCALPLACEMENT(${lp2},${ax})`) : lpE},${pds},$${cl === 'IFCFLOWSEGMENT' ? '' : cl === 'IFCBUILDINGELEMENTPROXY' ? (S2 ? ',$' : ',.NOTDEFINED.') : ',$'})`);
      if (!perLayer.has(el.layer)) perLayer.set(el.layer, []); perLayer.get(el.layer).push(id);
      const kp = el.layer + '|' + el.tipo + '|' + el.blocco + '|' + (el.lin.length && !el.tri.length ? 'L' : 'F');
      if (!psets.has(kp)) psets.set(kp, { el: [], v: [['Layer', el.layer], ['EntitaDXF', el.tipo], ['Blocco', el.blocco], ['FileDXF', nome], ['Geometria', el.tri.length ? 'facce del DXF' : `linee del DXF: tubo grafico Ø ${RAGGIO * 2000} mm, non il diametro reale`]] });
      psets.get(kp).el.push(id);
    }
    const tutti = [...perLayer.values()].flat();
    if (!tutti.length) throw new Error('nel DXF non ci sono facce né linee 3D da esportare');
    for (let a = 0; a < tutti.length; a += 5000) E(`IFCRELCONTAINEDINSPATIALSTRUCTURE('${guid()}',$,$,$,(${tutti.slice(a, a + 5000).join(',')}),${sto})`);
    for (const [l, ids] of perLayer) E(`IFCRELASSIGNSTOGROUP('${guid()}',$,$,$,(${ids.join(',')}),$,${E(`IFCGROUP('${guid()}',$,${stp('Layer ' + l)},$,$)`)})`);
    for (const { el, v } of psets.values()) {
      const pv = v.filter(([, t]) => t).map(([a, t]) => E(`IFCPROPERTYSINGLEVALUE(${stp(a)},$,IFCLABEL(${stp(t)}),$)`));
      E(`IFCRELDEFINESBYPROPERTIES('${guid()}',$,$,$,(${el.join(',')}),${E(`IFCPROPERTYSET('${guid()}',$,'PV_DXF',$,(${pv.join(',')}))`)})`);
    }
    if (S2) {                            // IFC2X3: ogni oggetto con GlobalId vuole la OwnerHistory
      const org = E("IFCORGANIZATION($,'Project Viewer & Organizer',$,$,$)"), pers = E("IFCPERSON($,'PVM',$,$,$,$,$,$)");
      const oh = E(`IFCOWNERHISTORY(${E(`IFCPERSONANDORGANIZATION(${pers},${org},$)`)},${E(`IFCAPPLICATION(${org},'2.3','Project Viewer & Organizer','PVM')`)},$,.ADDED.,$,$,$,${Math.floor(Date.now() / 1000)})`);
      for (let a = 0; a < L.length; a++) L[a] = L[a].replace(/^(#\d+=IFC\w+\('[0-9A-Za-z_$]{22}'),\$,/, `$1,${oh},`);
    }
    const ora = new Date().toISOString().slice(0, 19);
    const testo = `ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION((${S2 ? "'ViewDefinition [CoordinationView_V2.0]'" : "'ViewDefinition [ReferenceView_V1.2]'"}),'2;1');\nFILE_NAME(${stp(base + '.ifc')},'${ora}',('Project Viewer'),(''),'Project Viewer DXF 3D','Project Viewer','');\nFILE_SCHEMA(('${SCHEMA}'));\nENDSEC;\nDATA;\n${L.join('\n')}\nENDSEC;\nEND-ISO-10303-21;\n`;
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([testo], { type: 'application/x-step' })); a.download = base + '_da_DXF.ifc'; document.body.append(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 5000);
    stato('');
    $('hud').textContent = `IFC (${SCHEMA}) creato: ${tutti.length} elementi in ${perLayer.size} layer (${nTri} triangoli, ${nLin} polilinee come tubi grafici) → ${base}_da_DXF.ifc nella cartella Download. Il DXF non è stato modificato.`;
    window.PVIFC = { schema: SCHEMA, elementi: tutti.length, layer: perLayer.size, triangoli: nTri, polilinee: nLin, byte: testo.length };
  } catch (e) { console.error(e); stato('Impossibile creare l\'IFC: ' + (e.message || e), true); setTimeout(() => stato(''), 6000); }
}
$('b-ifc').onclick = creaIFC;
(function ciclo() { orbit.update(); renderer.render(scene, camera); requestAnimationFrame(ciclo); })();
// ---------------------------------------------------------------- avvio
(async () => {
  try {
    if (!/\.dxf$/i.test(nome)) throw new Error('La vista 3D legge i file DXF. Per un DWG usa la vista 2D, oppure salvalo come DXF.');
    const r = await fetch(U || '/file/' + F.split('/').map(encodeURIComponent).join('/')); if (!r.ok) throw new Error('lettura del file: ' + r.status);
    const buf = await r.arrayBuffer(); let testo = new TextDecoder('utf-8').decode(buf);
    if (/^AutoCAD Binary DXF/.test(testo)) throw new Error('DXF binario: non gestito nella vista 3D.');
    if (testo.includes('�')) testo = new TextDecoder('windows-1252').decode(buf);
    stato('Lettura del disegno…'); await new Promise((ok) => setTimeout(ok, 10));
    dati = leggi(testo); const geo = costruisci(dati); popola(geo);
    if (box.isEmpty()) throw new Error('Nessuna geometria disegnabile nel file.');
    const s = box.getSize(new THREE.Vector3()), is3d = s.z > 0.02 * Math.max(s.x, s.y);
    const vf = dati.vista && dati.vista.dir.lengthSq() > 0 && !(Math.abs(dati.vista.dir.x) < 1e-9 && Math.abs(dati.vista.dir.y) < 1e-9);
    ridimensiona(); vista(vf ? 'file' : is3d ? 'so' : 'pianta');
    $('info').textContent = `${gruppi.size} layer · ${geo.conta.entita} entità · ingombro ${s.x.toFixed(1)} × ${s.y.toFixed(1)} × ${s.z.toFixed(1)}` + (geo.conta.solidi ? ` · ${geo.conta.solidi} solidi ACIS non disegnati` : '') + (vf ? ' · vista del file' : is3d ? ' · assonometria' : ' · disegno piano');
    stato('');
  } catch (e) { console.error(e); stato('Impossibile mostrare il disegno in 3D: ' + (e.message || e), true); }
})();
window.PV3D = { get camera() { return camera; }, scene, gruppi };

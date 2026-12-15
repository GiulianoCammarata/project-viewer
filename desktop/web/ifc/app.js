// 2.5 (14/12/2026): controllo del modello a regole (dati mancanti, manutenzione, porte/esodo, coerenza) con Excel, PDF e BCF.
// 2.4 (14/12/2026): interferenze divise in collisioni reali / attraversamenti / incassati / falsi positivi (anche in PDF, Excel, BCF); discipline dal prefisso del nome nei federati.
// 2.3 (14/12/2026): interferenze sui triangoli (BVH), regole di esclusione, falsi positivi in grigio, stati salvati, BCF 2.1 / Excel / report.
// 2.2 (14/12/2026): qualità del rendering (Base/Alta/Massima): ombreggiatura dei contatti N8AO, anti-aliasing SMAA, spigoli sottili,
//      ombre nitide attorno alla camera in Cammina/Vola, porte distinte; sezione su una superficie (clic), tasto X, ✂ Sezione evidente.
// 1.9 (14/12/2026): rendering realistico, sezioni, Cammina/Vola distinti (porte, volo libero, partenza), Inquadra/Tutto/Selezione/Finestra sul visibile, federa selezionati, interferenze.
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
import { RoomEnvironment } from './lib/RoomEnvironment.js';
import * as WEBIFC from './lib/web-ifc-api.js';
let FX = null;   // 2.2: post-processing (lib/postfx.js = N8AO + EffectComposer + SMAA), caricato a parte: se manca si disegna come prima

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
const emi = new THREE.HemisphereLight(0xffffff, 0x8a9a90, 1.1); scene.add(emi);
const sole = new THREE.DirectionalLight(0xffffff, 1.4); sole.position.set(40, 80, 30); scene.add(sole); scene.add(sole.target);
let griglia = new THREE.GridHelper(200, 100, 0x9fb0a6, 0xc4cfc9); griglia.position.y = -0.31; scene.add(griglia);
// Terreno (13/12/2026): piano semitrasparente al piano di campagna (quota 0 = 144,00 m s.l.m.) esteso a tutto il modello,
// così le reti interrate (allaccio MT a -1,00 m, plinti, pozzetti) si vedono SOTTO il terreno e non "per aria".
// Griglia e terreno si adattano all'estensione dei modelli caricati. Tasto T: mostra/nasconde il terreno.
const terreno = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: 0x9db38f, transparent: true, opacity: 0.38, depthWrite: false, side: THREE.DoubleSide }));
terreno.position.y = -0.31; terreno.renderOrder = 1; scene.add(terreno);
const terrenoBase = terreno.material;
const terrenoReale = new THREE.MeshStandardMaterial({ color: 0x7d9469, roughness: 1, metalness: 0, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide });

// ---------------------------------------------------------------- 1.9 vista realistica (pulsante "✦ Realistico")
// Materiali fisici (PBR) scelti per classe IFC, disciplina e nome: intonaco, calcestruzzo, vetro, legno, acciaio, inox,
// lamiera zincata, rame, coibentazioni, apparecchiature verniciate; riflessi d'ambiente, sole con ombre, tone mapping.
const MAT_REALE = {   // nome: [colore, ruvidità, metallicità, opacità]
  intonaco: ['#ebe6dc', 0.92, 0], cls: ['#b5b1a8', 0.88, 0], copertura: ['#80858a', 0.8, 0], vetro: ['#9cc3d8', 0.05, 0.1, 0.3],
  legno: ['#8b5a36', 0.55, 0], portaMet: ['#5f6f7b', 0.42, 0.35], acciaio: ['#a3a9af', 0.38, 0.85], inox: ['#d0d4d8', 0.2, 0.95], zincato: ['#c4c8cc', 0.42, 0.8],
  rame: ['#b87333', 0.3, 0.9], coibente: ['#dadde0', 0.36, 0.7], verniciato: ['#d2d5cf', 0.5, 0.12], bianco: ['#f3f3f1', 0.55, 0.05],
  rosso: ['#b3261e', 0.45, 0.1], asfalto: ['#56595c', 0.95, 0], verde: ['#6f8f5a', 0.95, 0], cavo: ['#3a3a3a', 0.6, 0],
};
function materialeReale(el) {
  const c = el.classe, n = el.nome || '', d = el.disc;
  if (/Window|CurtainWall/.test(c) || (/IfcPlate/.test(c) && /vetr|glass|vetro/i.test(n))) return 'vetro';
  if (c === 'IfcDoor') return /REI|portone|sezional|metall|acciaio/i.test(n) ? 'portaMet' : 'legno';
  if (c === 'IfcCovering') return /pavim|floor/i.test(n) ? 'cls' : 'bianco';
  if (/strad|asfalt|parchegg|piazzal|viabil/i.test(n)) return 'asfalto';
  if (/verde|prato|aiuol|giardin/i.test(n)) return 'verde';
  if (/IfcWall/.test(c)) return (d === 'STR' || /c\.a\.|cls|calcestr|paraschegge|concrete|antiscoppio/i.test(n)) ? 'cls' : 'intonaco';
  if (c === 'IfcRoof') return 'copertura';
  if (/IfcSlab|IfcFooting|IfcPile|IfcStair|IfcRamp/.test(c)) return 'cls';
  if (/IfcColumn|IfcBeam/.test(c)) return /\b(HE[ABM]?|IPE|UPN|HEA|HEB)\b|acciaio|steel/i.test(n) ? 'acciaio' : 'cls';
  if (/IfcMember|IfcRailing/.test(c)) return 'acciaio';
  if (/IfcDuct/.test(c)) return 'zincato';
  if (c === 'IfcAirTerminal' || /IfcLightFixture|IfcLamp/.test(c)) return 'bianco';
  if (/IfcCableCarrier|IfcCableFitting/.test(c)) return 'zincato';
  if (/IfcCableSegment/.test(c)) return 'cavo';
  if (/IfcPipe|IfcFlowFitting/.test(c)) return (d === 'H2' || d === 'GAS') ? 'inox' : d === 'ACS' ? 'rame' : d === 'HVAC' ? 'coibente' : 'acciaio';
  if (/IfcValve|IfcFireSuppression|IfcAlarm/.test(c)) return 'rosso';
  if (/IfcTank/.test(c)) return 'bianco';
  if (/Equipment|Chiller|Compressor|Pump|Fan|Boiler|Board|Transformer|Generator|Coil|CoolingTower|HeatExchanger|Humidifier|Filter|Sensor|Controller|Motor|Evaporat|Condenser/.test(c)) return 'verniciato';
  if (d === 'EST' && /box|cabina|magazzin|edific|prefabbr|centrale|locale|riserva/i.test(n)) return 'intonaco';
  return null;   // colore del file IFC con finitura opaca
}
const pmrem = new THREE.PMREMGenerator(renderer);
const ambienteReale = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
let reale = true; try { reale = localStorage.getItem('pv-ifc-reale') !== '0'; } catch (e) { /* */ }
sole.shadow.mapSize.set(4096, 4096); sole.shadow.bias = -0.0003; sole.shadow.normalBias = 0.03;
function impostaLuci() {
  renderer.toneMapping = reale ? (composer && qualita !== 'base' ? THREE.NeutralToneMapping : THREE.ACESFilmicToneMapping) : THREE.NoToneMapping;   // 2.2: Neutral con il post-processing (ACES nel composer sbiadiva i colori) renderer.toneMappingExposure = qualita === 'base' ? 0.9 : 1.0;
  renderer.shadowMap.enabled = reale; renderer.shadowMap.type = THREE.PCFSoftShadowMap; sole.castShadow = reale && !piani.length;
  scene.environment = reale ? ambienteReale : null; scene.environmentIntensity = qualita === 'base' ? 0.4 : 0.6;
  scene.background = new THREE.Color(reale ? 0xdbe7f1 : 0xdfe7e3);
  emi.intensity = reale ? 0.4 : 1.1; sole.intensity = reale ? 2.3 : 1.4; sole.color.set(reale ? 0xfff3e2 : 0xffffff);
  terreno.material = reale ? terrenoReale : terrenoBase; terreno.receiveShadow = reale;
  for (const o of oggetti) o.material.needsUpdate = true;
}
let centroOmbre = null;
function adattaOmbre(vicino) {       // il sole inquadra la parte principale del modello (esclusi elementi lontani)
  // 2.2: in Cammina/Vola le ombre coprono solo 30 m attorno alla camera: molto più nitide (prima erano a gradini)
  const b = boxNucleo(); if (b.isEmpty()) return;
  let c = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).length() * 0.6 + 2;
  if (vicino) { c = camera.position.clone(); r = 30; centroOmbre = c.clone(); } else centroOmbre = null;
  sole.target.position.copy(c); sole.position.copy(c).add(new THREE.Vector3(0.45, 1, 0.3).normalize().multiplyScalar(r * 2));
  const sc = sole.shadow.camera; sc.left = -r; sc.right = r; sc.top = r; sc.bottom = -r; sc.near = 0.1; sc.far = r * 4; sc.updateProjectionMatrix();
}
// ---------------------------------------------------------------- 2.2 qualità del rendering
// Base = come prima. Alta = ombreggiatura dei contatti (ambient occlusion N8AO, mezza risoluzione), anti-aliasing SMAA,
// spigoli sottili, luce d'ambiente più ricca. Massima = AO a piena risoluzione e più campioni, ombre 8192 px.
let qualita = 'alta'; try { qualita = localStorage.getItem('pv-ifc-qualita') || 'alta'; } catch (e) { /* */ }
if (!/^(base|alta|massima)$/.test(qualita)) qualita = 'alta';
let composer = null, passoAO = null, passoSMAA = null;
let MAT_BORDO = null;   // creato al primo uso (deve seguire i piani di sezione)
let codaBordi = 0;
function usaFX() { return !!composer && qualita !== 'base'; }
function preparaFX() {
  if (!FX || composer) return;
  try {
    composer = new FX.EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }));
    passoAO = new FX.N8AOPass(scene, camera, 1, 1); passoAO.configuration.gammaCorrection = false;
    passoSMAA = new FX.SMAAPass(1, 1);
    composer.addPass(passoAO); composer.addPass(new FX.OutputPass()); composer.addPass(passoSMAA);
    configuraFX(); ridimensiona();
  } catch (e) { console.warn('Ombreggiatura dei contatti non disponibile su questa scheda grafica', e); composer = null; }
}
function configuraFX() {
  $('qualita').value = qualita;
  const max = renderer.capabilities.maxTextureSize || 4096, ms = qualita === 'massima' ? Math.min(8192, max) : 4096;
  if (sole.shadow.mapSize.x !== ms) { sole.shadow.mapSize.set(ms, ms); if (sole.shadow.map) { sole.shadow.map.dispose(); sole.shadow.map = null; } }
  if (passoAO) {
    const c = passoAO.configuration;
    passoAO.setQualityMode(qualita === 'massima' ? 'High' : 'Medium');
    c.halfRes = qualita !== 'massima'; c.aoRadius = 1.2; c.distanceFalloff = 1.0; c.intensity = qualita === 'massima' ? 3.2 : 2.6;
    c.color = new THREE.Color(0, 0, 0); c.screenSpaceRadius = false; c.accumulate = qualita === 'massima';
  }
  impostaLuci(); mostraBordi();
}
function mostraBordi() {               // spigoli sottili: si costruiscono a blocchi per non fermare la vista
  const on = qualita !== 'base';
  for (const o of oggetti) if (o.userData.bordi) o.userData.bordi.visible = on;
  if (!on) return;
  const coda = oggetti.filter((o) => !o.userData.bordiFatti); if (!coda.length) return;
  const giro = ++codaBordi; let i = 0;
  const passo = () => {
    if (giro !== codaBordi || qualita === 'base') return;
    const t0 = performance.now();
    while (i < coda.length && performance.now() - t0 < 25) {
      const o = coda[i++]; o.userData.bordiFatti = true;
      const g = o.geometry, nt = g.index ? g.index.count / 3 : g.attributes.position.count / 3;
      if (nt > 40000) continue;                     // elementi enormi (terreno, mesh complesse): niente spigoli
      MAT_BORDO ||= new THREE.LineBasicMaterial({ color: 0x23272b, transparent: true, opacity: 0.38, depthWrite: false, clippingPlanes: piani });
      const l = new THREE.LineSegments(new THREE.EdgesGeometry(g, 28), MAT_BORDO);
      l.raycast = () => {}; l.matrixAutoUpdate = false; o.add(l); o.userData.bordi = l;
    }
    if (i < coda.length) setTimeout(passo, 0);
  };
  setTimeout(passo, 50);
}
function impostaQualita(q) {
  qualita = q; try { localStorage.setItem('pv-ifc-qualita', q); } catch (e) { /* */ }
  if (q !== 'base' && !FX) caricaFX(); configuraFX();
  hud(q === 'base' ? 'Qualità Base: disegno veloce, senza ombreggiatura dei contatti né spigoli.' :
    q === 'alta' ? 'Qualità Alta: ombreggiatura dei contatti, spigoli sottili, anti-aliasing.' : 'Qualità Massima: ombreggiatura a piena risoluzione, ombre più fini (serve una scheda grafica dedicata).');
}
function caricaFX() {
  import('./lib/postfx.js').then((m) => { FX = m; preparaFX(); }).catch((e) => console.warn('lib/postfx.js non caricato', e));
}
addEventListener('storage', (e) => { if (e.key === 'pv-ifc-qualita' && e.newValue && e.newValue !== qualita) impostaQualita(e.newValue); });
// ---------------------------------------------------------------- 1.9 campitura del taglio di sezione
// Le facce interne degli elementi tagliati (viste "da dietro") si colorano: il taglio appare pieno, come in una sezione CAD.
const U_TAGLIO = { value: 0 }, U_COL_TAGLIO = { value: new THREE.Color(0x8a2b1e) };
let campitura = true;
function conTaglio(mat) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTaglio = U_TAGLIO; sh.uniforms.uColTaglio = U_COL_TAGLIO;
    sh.fragmentShader = 'uniform float uTaglio;\nuniform vec3 uColTaglio;\n' + sh.fragmentShader.replace('#include <dithering_fragment>',
      '#include <dithering_fragment>\n  if (uTaglio > 0.5 && !gl_FrontFacing && gl_FragColor.a > 0.99) gl_FragColor = vec4(mix(diffuseColor.rgb * 0.45, uColTaglio, 0.4), 1.0);');
  };
  return mat;
}
function adattaTerreno() {          // 2.1: sull'area VISIBILE (discipline spente escluse)
  let b = boxVisibile(); if (b.isEmpty()) { b = new THREE.Box3(); for (const m of modelli) b.expandByObject(m.gruppo); } if (b.isEmpty()) return;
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
const orbit = new OrbitControls(camera, canvas); orbit.enableDamping = true; orbit.dampingFactor = 0.25;
// 1.9.1 (14/12/2026): spostamento (pan) esplicito: destro, centrale o Maiusc/Ctrl+sinistro; rotella = zoom; «✥ Sposta» = sinistro sposta
orbit.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.PAN };
orbit.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
orbit.screenSpacePanning = true;
let spostaAttivo = false;
canvas.addEventListener('contextmenu', (e) => e.preventDefault());   // il tasto destro sposta, niente menu
function impostaSposta(on) {
  spostaAttivo = on; $('m-sposta').setAttribute('aria-pressed', String(on));
  orbit.mouseButtons.LEFT = on ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE; orbit.touches.ONE = on ? THREE.TOUCH.PAN : THREE.TOUCH.ROTATE;
}
orbit.addEventListener('start', () => { inquadraturaAuto = false; });
const plc = new PointerLockControls(camera, canvas);
const sezione = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1e6);
const piani = [];                                   // [] = nessuna sezione; [sezione] = attiva; box = 6 piani
const pianiBox = [0, 1, 2, 3, 4, 5].map(() => new THREE.Plane());

var inquadraturaAuto = false;          // 2.1: finché l'utente non muove la vista, al cambio di dimensioni si reinquadra
function ridimensiona() {
  const r = $('vista').getBoundingClientRect(); if (!r.width || !r.height) return;
  renderer.setSize(r.width, r.height, false); camera.aspect = r.width / r.height; camera.updateProjectionMatrix();
  if (composer) { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(r.width, r.height); }
  if (inquadraturaAuto) adatta();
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
const selSet = new Set();      // 2.7: selezione multipla (selezionato = ultimo cliccato, di cui si vedono le proprietà)
const selDi = () => selSet.size ? [...selSet] : selezionato ? [selezionato] : [];

// 2.4 (14/12/2026): la sigla davanti al nome («OC-…», «RAF-…», «ANT-…») vale anche se non è tra quelle note, purché compaia
// nel nome del file (es. federato «…ARC-EST-HVAC-H2-…-STR-OC_rev20.ifc»); nei federati il nome del file non decide la disciplina
// (prima «OC-Pavimentazione» risultava H2 perché il nome del federato contiene «H2»).
const DISC_NOTE = { OC: ['#a1887f', 'Opere civili e reti esterne', 0.6], RAF: ['#00acc1', 'Raffreddamento di processo', 1],
  ANT: ['#e53935', 'Antincendio', 1], SPC: ['#5e35b1', 'Impianti speciali', 1], MEC: ['#00897b', 'Meccanico', 1], IDR: ['#8e44ad', 'Idrico', 1] };
const PAL_DISC = ['#00897b', '#c0ca33', '#5e35b1', '#f06292', '#3949ab', '#7cb342', '#6d4c41', '#26a69a'];
function nuovaDisc(s) { if (!DISC[s]) DISC[s] = DISC_NOTE[s] || [PAL_DISC[Object.keys(DISC).length % PAL_DISC.length], s, 1]; return s; }
function disciplina(nome, file, classe) {
  const m = /^([A-Za-z][A-Za-z0-9]{1,5})-/.exec(nome || ''), s = m ? m[1].toUpperCase() : '';
  if (DISC[s]) return s;
  const f = file.toUpperCase();
  if (s && (DISC_NOTE[s] || new RegExp('(^|[^A-Z0-9])' + s + '([^A-Z0-9]|$)').test(f))) return nuovaDisc(s);
  if (/FEDERAT/.test(f)) return /IFC(COLUMN|BEAM|FOOTING|PILE)/i.test(classe) ? 'STR' : /IFC(WALL|SLAB|DOOR|WINDOW|ROOF|STAIR|COVERING|RAILING)/i.test(classe) ? 'ARC' : 'ALTRO';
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
    try { mod.schema = api.GetModelSchema(id); } catch (e) { mod.schema = ''; }   // IFC2X3, IFC4, IFC4X3… (1.9.6)
    const info = (eid) => {
      if (!mod.elementi.has(eid)) {
        const l = api.GetLine(id, eid);
        const classe = api.GetNameFromTypeCode(l.type);
        const nome = l.Name?.value || '';
        mod.elementi.set(eid, { eid, classe, nome, guid: l.GlobalId?.value || '', file: nomeFile, lungo: l.LongName?.value || '', disc: disciplina(nome, nomeFile, classe), mesh: [] });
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
        const mat = conTaglio(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, clippingPlanes: piani }));
        mat.userData.ifc = new THREE.Color(c.x, c.y, c.z); mat.userData.alfa = c.w;
        const matR = conTaglio(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, clippingPlanes: piani }));
        matR.userData = mat.userData;
        const me = new THREE.Mesh(bg, mat); me.userData = { mod, el, matBase: mat, matReale: matR };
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
    assegnati = false; if (gruppoLocali) { scene.remove(gruppoLocali); gruppoLocali = null; }
    try { leggiPiani(mod); } catch (e) { console.warn('Piani non letti', e); }
    aggiornaPiani();
    aggiornaPannelli(); applicaStili(); adattaTerreno(); adattaOmbre(); if (modelli.length === 1) adatta(); aggiornaViste(); aggiornaSezione(); mostraBordi();
    hud(`${nomeFile}${mod.schema ? ' (' + mod.schema + ')' : ''}: ${mod.elementi.size} elementi caricati.`);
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

let tTerreno = 0, firmaVis = '';
function applicaStili() {
  clearTimeout(tTerreno); tTerreno = setTimeout(() => { const f = Object.entries(statoDisc).map(([k, s]) => k + (s.vis ? 1 : 0)).join() + '|' + (isolato ? isolato.size : 0) + '|' + nascosti.size; if (f !== firmaVis) { firmaVis = f; adattaTerreno(); } }, 400);   // 2.1: griglia sull'area visibile
  for (const el of tuttiEl()) {
    const sd = statoDisc[el.disc] || { vis: true, alfa: 1 };
    const vis = sd.vis && statoClasse[el.classe] !== false && !nascosti.has(el) && (!isolato || isolato.has(el)) && pianoVisibile(el);
    const tipoReale = reale ? materialeReale(el) : null, mr = tipoReale ? MAT_REALE[tipoReale] : null;
    for (const me of el.mesh) {
      if (me.userData.matReale) me.material = reale ? me.userData.matReale : me.userData.matBase;
      const mat = me.material; me.visible = vis;
      const sel = selezionato === el || selSet.has(el);
      let col = mat.userData.ifc;
      if (reale) {
        col = mr ? new THREE.Color(mr[0]) : mat.userData.ifc;
        mat.roughness = mr ? mr[1] : 0.7; mat.metalness = mr ? mr[2] : 0;
      } else if (coloriDisciplina && el.disc !== 'ARC' && el.disc !== 'ALTRO') {
        const c = (el.disc === 'HVAC' && COL_CLASSE[el.classe]) || (el.classe === 'IfcValve' ? '#d50000' : null) ||
          (el.disc === 'EST' && COL_CLASSE[el.classe]) || DISC[el.disc][0];
        col = new THREE.Color(c);
        if (el.disc === 'HVAC' && el.classe === 'IfcPipeSegment') col = new THREE.Color(/calda|AC /i.test(el.nome) ? '#e74c3c' : '#c0392b');
      }
      mat.color.copy(sel ? new THREE.Color('#ffd400') : col);
      mat.emissive = new THREE.Color(sel ? 0x554400 : 0x000000);
      // in Realistico i muri sono pieni (come nella realtà), salvo opacità scelta a mano nel pannello Modelli
      let a = Math.min(reale && !sd.toccato ? 1 : sd.alfa, reale && mr ? 1 : mat.userData.alfa ?? 1, mr && mr[3] ? mr[3] : 1);
      if (trasparenti.has(el)) a = Math.min(a, 0.2);
      if (sel) a = 1;
      mat.transparent = a < 0.999; mat.opacity = a; mat.depthWrite = a >= 0.999;
      me.castShadow = reale && a >= 0.6; me.receiveShadow = reale;
      mat.needsUpdate = true;
    }
  }
}

function aggiornaPannelli() {
  try { aggiornaListaModelli(); } catch (e) { /* prima dell'elenco */ }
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
    r.querySelector('input[type=range]').oninput = (ev) => { statoDisc[s].alfa = +ev.target.value; statoDisc[s].toccato = true; applicaStili(); };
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
// 2.1 (14/12/2026): modello federato al volo (spunte + «Federa selezionati»), elenco dei modelli aperti con mostra/nascondi,
// controllo rapido delle interferenze tra discipline (ingombri degli elementi visibili; da verificare sul modello).
const voci = [];
async function federaSelezionati() {
  const sel = voci.filter((v) => v.cb.checked);
  if (!sel.length) { hud('Spunta nell\'elenco i modelli da federare (es. architettonico + HVAC), poi «⧉ Federa selezionati».'); return; }
  for (const v of sel) if (!modelli.some((m) => m.nome === v.f.nome)) { hud('Apertura di ' + v.f.nome + '…'); await v.b.onclick(); }
  aggiornaListaModelli(); adatta();
  hud(`Modello federato: ${modelli.length} file sovrapposti (${modelli.map((m) => m.nome).join(' + ')}).`);
}
$('b-federa').onclick = federaSelezionati;
function aggiornaListaModelli() {
  const box = $('lista-mod'); if (!box) return; box.innerHTML = '';
  if (!modelli.length) return;
  const t = document.createElement('div'); t.className = 'nota'; t.textContent = modelli.length > 1 ? `Aperti insieme (federati): ${modelli.length}` : 'Aperto:'; box.append(t);
  for (const m of modelli) {
    const r = document.createElement('div'); r.className = 'm';
    const s = document.createElement('span'); s.textContent = m.nome + (m.schema ? '  · ' + m.schema.replace('X3_ADD2', '.3').replace('IFC2X3', 'IFC2x3') : ''); s.title = 'Schema del file: ' + (m.schema || '?'); s.style.opacity = m.gruppo.visible ? 1 : 0.45;
    const b = document.createElement('button'); b.textContent = m.gruppo.visible ? 'Nascondi' : 'Mostra';
    b.title = 'Nasconde o mostra questo file nel modello federato';
    b.onclick = () => { m.gruppo.visible = !m.gruppo.visible; aggiornaListaModelli(); adattaTerreno(); };
    r.append(s, b); box.append(r);
  }
  for (const v of voci) if (!modelli.some((m) => m.nome === v.f.nome)) v.b.classList.remove('caricato');
}
// ---------------------------------------------------------------- 2.3 (14/12/2026) interferenze
// Prima gli ingombri (box), poi il controllo vero sui triangoli (three-mesh-bvh, lib/bvh.js): si segnala solo chi si
// compenetra davvero o sta dentro l'altro. Regole di esclusione per coppia di classi (pilastro×solaio ecc.): i casi
// esclusi NON spariscono, restano in grigio come «falso positivo» (spunta per mostrarli). Stato di ogni interferenza
// (aperta / accettata / falso positivo) salvato sul PC; esportazione BCF 2.1, Excel e report stampabile con immagini.
const NOMI_CL = { Wall: 'Parete', Slab: 'Solaio', Column: 'Pilastro', Beam: 'Trave', Footing: 'Fondazione', Member: 'Profilo', Roof: 'Copertura',
  Door: 'Porta', Window: 'Finestra', Covering: 'Rivestimento', Stair: 'Scala', StairFlight: 'Rampa', Railing: 'Parapetto', Pile: 'Palo', Plate: 'Lastra',
  CurtainWall: 'Facciata continua', Ramp: 'Rampa', BuildingElementProxy: 'Elemento generico', DuctSegment: 'Canale', DuctFitting: 'Raccordo canale',
  PipeSegment: 'Tubo', PipeFitting: 'Raccordo tubo', FlowSegment: 'Tratto', FlowFitting: 'Raccordo', CableCarrierSegment: 'Passerella',
  CableCarrierFitting: 'Raccordo passerella', CableSegment: 'Cavo', AirTerminal: 'Bocchetta', Valve: 'Valvola', UnitaryEquipment: 'Apparecchiatura',
  Tank: 'Serbatoio', Pump: 'Pompa', Fan: 'Ventilatore', LightFixture: 'Corpo illuminante', ElectricDistributionBoard: 'Quadro elettrico', FlowTerminal: 'Terminale', DiscreteAccessory: 'Accessorio', MechanicalFastener: 'Fissaggio', Sensor: 'Sensore', Alarm: 'Allarme',
  FireSuppressionTerminal: 'Terminale antincendio', SanitaryTerminal: 'Apparecchio sanitario', DistributionChamberElement: 'Pozzetto', Damper: 'Serranda', HeatExchanger: 'Scambiatore', ElectricAppliance: 'Apparecchio elettrico', Transformer: 'Trasformatore' };
const baseCl = (c) => c.replace(/^Ifc/, '').replace(/(StandardCase|ElementedCase)$/, '');
const nomeCl = (c) => NOMI_CL[baseCl(c)] || baseCl(c);
const REGOLE_DEF = [['Column', 'Slab'], ['Column', 'Footing'], ['Wall', 'Slab'], ['Wall', 'Footing'], ['Slab', 'Footing'], ['Beam', 'Column'], ['Beam', 'Slab'],
  ['Beam', 'Wall'], ['Wall', 'Column'], ['Wall', 'Wall'], ['Slab', 'Slab'], ['Slab', 'Roof'], ['Wall', 'Roof'], ['Column', 'Roof'], ['Beam', 'Roof'],
  ['Door', 'Wall'], ['Window', 'Wall'], ['Door', 'Slab'], ['Window', 'Slab'], ['Covering', 'Wall'], ['Covering', 'Slab'], ['Member', 'Member'], ['Railing', 'Slab'], ['Stair', 'Slab'],
  ['Wall', 'Member'], ['Wall', 'DiscreteAccessory'], ['Slab', 'DiscreteAccessory'], ['Wall', 'MechanicalFastener'], ['Slab', 'DistributionChamberElement']]
  .map(([a, b]) => ({ a, b, on: true }));
const leggiLS = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
const scriviLS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* */ } };
let regoleClash = leggiLS('pv-clash-regole', null) || REGOLE_DEF.map((r) => ({ ...r }));
if (leggiLS('pv-clash-regole-v', 1) < 2) {   // 2.4: staffe/mensole ancorate a pareti e solai, pozzetti a filo pavimentazione
  for (const r of REGOLE_DEF.slice(-5)) if (!regoleClash.some((q) => (q.a === r.a && q.b === r.b) || (q.a === r.b && q.b === r.a))) regoleClash.push({ ...r });
  scriviLS('pv-clash-regole', regoleClash); scriviLS('pv-clash-regole-v', 2);
}
const statiClash = leggiLS('pv-clash-stato', {});
let ultimiClash = [];
const STATI = { aperta: 'Aperta', accettata: 'Accettata', falso: 'Falso positivo' };
function regolaPer(a, b) {
  const x = baseCl(a.classe), y = baseCl(b.classe);
  return regoleClash.find((r) => r.on && ((r.a === x && r.b === y) || (r.a === y && r.b === x))) || null;
}
const chiaveEl = (e) => e.guid || (e.file + '#' + e.eid);
const chiaveClash = (x) => [chiaveEl(x.a), chiaveEl(x.b)].sort().join('|');
function statoDi(x) { const s = statiClash[x.key]?.s; return s || (x.regola ? 'falso' : 'aperta'); }
// 2.4: categoria automatica. Attraversamento = canale/tubo/passerella che passa da parte a parte una parete, un solaio, una trave
// o una fondazione (serve foro, manicotto o sigillatura REI: è un dato da coordinare, non un errore); incassato = l'impianto
// sta tutto dentro l'elemento edile (sottotraccia, annegato nel massetto: da confermare); falso positivo = regola o scelta a
// mano; tutto il resto = collisione reale da risolvere nel modello.
const CATEG = { reale: 'Collisioni reali', attraversamento: 'Attraversamenti (fori, manicotti, sigillature)', incassato: 'Impianti incassati in elementi edili', falso: 'Falsi positivi' };
const CAT1 = { reale: 'Collisione reale', attraversamento: 'Attraversamento', incassato: 'Incassato', falso: 'Falso positivo' };
const ORD_CAT = ['reale', 'attraversamento', 'incassato', 'falso'];
const LINEARI = /^(PipeSegment|DuctSegment|CableCarrierSegment|CableSegment|FlowSegment|PipeFitting|DuctFitting|CableCarrierFitting|FlowFitting)$/;
const IN_FORO = /^(Damper|AirTerminal)$/;      // installati per progetto in un foro di parete o solaio
const OSPITI = /^(Wall|Slab|Roof|Plate|Covering|Beam|Footing|Member|CurtainWall|Pile|Column)$/;
const boxEl = (e) => { const b = new THREE.Box3(); e.mesh.forEach((m) => { if (m.visible) b.expandByObject(m); }); return b; };
function categoria(x) {
  if (x.regola) return 'falso';
  const ca = baseCl(x.a.classe), cb = baseCl(x.b.classe), imp_ = (c) => LINEARI.test(c) || IN_FORO.test(c);
  let imp = null, osp = null;
  if (imp_(ca) && OSPITI.test(cb)) { imp = x.a; osp = x.b; } else if (imp_(cb) && OSPITI.test(ca)) { imp = x.b; osp = x.a; }
  if (!imp) return 'reale';
  if (IN_FORO.test(baseCl(imp.classe))) return 'attraversamento';
  if ((x.tipo === 'A dentro B' && imp === x.a) || (x.tipo === 'B dentro A' && imp === x.b)) return 'incassato';
  const bo = boxEl(osp), bi = boxEl(imp), so = bo.getSize(new THREE.Vector3()), zi = (x.box || bo).getSize(new THREE.Vector3());
  const ax = so.x <= so.y && so.x <= so.z ? 'x' : so.y <= so.z ? 'y' : 'z';      // spessore dell'elemento edile
  return zi[ax] >= 0.8 * so[ax] && bi.min[ax] < bo.min[ax] - 0.005 && bi.max[ax] > bo.max[ax] + 0.005 ? 'attraversamento' : 'reale';
}
const catDi = (x) => statoDi(x) === 'falso' ? 'falso' : (x.cat === 'falso' ? 'reale' : x.cat || 'reale');
let MeshBVH = null;
const caricaBVH = async () => { if (!MeshBVH) MeshBVH = (await import('./lib/bvh.js')).MeshBVH; };
const bvhDi = (m) => { const g = m.geometry; if (!g.boundsTree) g.boundsTree = new MeshBVH(g, { maxLeafTris: 8 }); return g.boundsTree; };
const _m4 = new THREE.Matrix4(), _inv = new THREE.Matrix4();
function siTagliano(a, b) {
  for (const ma of a.mesh) for (const mb of b.mesh) {
    if (!ma.visible || !mb.visible) continue;
    bvhDi(mb); _m4.copy(ma.matrixWorld).invert().multiply(mb.matrixWorld);
    try { if (bvhDi(ma).intersectsGeometry(mb.geometry, _m4)) return true; } catch (e) { return true; }
  }
  return false;
}
function staDentro(dentro, fuori) {          // un vertice di «dentro» è racchiuso da «fuori» (raggio: numero dispari di attraversamenti)
  const m0 = dentro.mesh.find((m) => m.visible); if (!m0) return false;
  const p = new THREE.Vector3().fromBufferAttribute(m0.geometry.attributes.position, 0).applyMatrix4(m0.matrixWorld);
  for (const dir of [new THREE.Vector3(1, 0.0137, 0.0071), new THREE.Vector3(-0.0113, 1, 0.0191)]) {
    let n = 0;
    for (const mf of fuori.mesh) {
      if (!mf.visible) continue;
      _inv.copy(mf.matrixWorld).invert();
      const r = new THREE.Ray(p.clone(), dir.clone().normalize()).applyMatrix4(_inv);
      n += bvhDi(mf).raycast(r, THREE.DoubleSide).length;
    }
    if (n % 2 === 0) return false;
  }
  return true;
}
async function controllaInterferenze() {
  const tol = +$('clash-tol').value, out = $('clash-ris'), stessa = $('clash-stessa').checked;
  try { await caricaBVH(); } catch (e) { out.textContent = 'Libreria per il controllo sui triangoli non trovata (ifc/lib/bvh.js).'; return; }
  const ESCLUSE = /^Ifc(Space|OpeningElement|Furnishing|Furniture|VirtualElement|Annotation|Site|Building|BuildingStorey|Zone|Grid)/i;
  const els = tuttiEl().filter((e) => !ESCLUSE.test(e.classe) && e.mesh.some((m) => m.visible && m.parent.visible));
  const disc = new Set(els.map((e) => e.disc));
  if (disc.size < 2 && !stessa) { out.textContent = 'Servono almeno due discipline visibili (es. federa ARC + HVAC), oppure spunta «anche nella stessa disciplina».'; return; }
  const box = els.map((e) => { const b = new THREE.Box3(); e.mesh.forEach((m) => { if (m.visible) b.expandByObject(m); }); return { e, b }; }).filter((x) => !x.b.isEmpty());
  box.sort((a, b) => a.b.min.x - b.b.min.x);
  const cand = [], LIM = 5000;
  for (let i = 0; i < box.length && cand.length < LIM; i++) {
    const A = box[i];
    for (let j = i + 1; j < box.length; j++) {
      const B = box[j]; if (B.b.min.x > A.b.max.x - tol) break;
      if (A.e.disc === B.e.disc && !stessa) continue;
      const dx = Math.min(A.b.max.x, B.b.max.x) - Math.max(A.b.min.x, B.b.min.x);
      const dy = Math.min(A.b.max.y, B.b.max.y) - Math.max(A.b.min.y, B.b.min.y);
      const dz = Math.min(A.b.max.z, B.b.max.z) - Math.max(A.b.min.z, B.b.min.z);
      if (dx > tol && dy > tol && dz > tol) { cand.push({ a: A.e, b: B.e, c: Math.min(dx, dy, dz), box: A.b.clone().intersect(B.b) }); if (cand.length >= LIM) break; }
    }
  }
  const trovati = []; let k = 0, t0 = performance.now();
  for (const x of cand) {
    if (++k % 50 === 0 && performance.now() - t0 > 40) { out.textContent = `Controllo sui triangoli… ${k}/${cand.length}`; await new Promise((r) => setTimeout(r, 0)); t0 = performance.now(); }
    let tipo = siTagliano(x.a, x.b) ? 'compenetrazione' : staDentro(x.a, x.b) ? 'A dentro B' : staDentro(x.b, x.a) ? 'B dentro A' : null;
    if (!tipo) continue;
    x.tipo = tipo; x.regola = regolaPer(x.a, x.b); x.cat = categoria(x); x.key = chiaveClash(x); trovati.push(x);
  }
  ultimiClash = trovati;
  out.dataset.info = `${cand.length} coppie con ingombri sovrapposti, ${trovati.length} confermate sui triangoli`;
  disegnaClash();
}
function disegnaClash() {
  const out = $('clash-ris'), mostraF = $('clash-falsi').checked, tol = +$('clash-tol').value; out.innerHTML = '';
  const n = { reale: 0, attraversamento: 0, incassato: 0, falso: 0 }; for (const x of ultimiClash) n[catDi(x)]++;
  const acc = ultimiClash.filter((x) => statoDi(x) === 'accettata').length;
  const testa = document.createElement('div');
  testa.innerHTML = `<b>${ultimiClash.length} interferenze</b> (≥ ${Math.round(tol * 100)} cm): <b class="cat-reale">${n.reale} collisioni reali</b>, `
    + `<span class="cat-attr">${n.attraversamento} attraversamenti</span>, <span class="cat-inc">${n.incassato} incassati</span>, `
    + `<span class="cl-falso">${n.falso} falsi positivi</span>${mostraF ? '' : ' (nascosti)'}${acc ? `; ${acc} accettate` : ''}. `
    + `<span class="nota">${out.dataset.info || ''}. Clic su una riga per isolare e inquadrare; lo stato si cambia nel menu della riga.</span>`;
  out.append(testa);
  for (const cat of ORD_CAT) {
    const dellaCat = ultimiClash.filter((x) => catDi(x) === cat);
    if (!dellaCat.length || (cat === 'falso' && !mostraF)) continue;
    const hc = document.createElement('div'); hc.className = 'cat-tit cat-' + cat; hc.textContent = `${CATEG[cat]}: ${dellaCat.length}`; out.append(hc);
    const gruppi = new Map();
    for (const x of dellaCat) {
      const [p, q] = [[x.a.disc, nomeCl(x.a.classe)], [x.b.disc, nomeCl(x.b.classe)]].sort((u, v) => (u[0] + u[1]).localeCompare(v[0] + v[1]));
      const kd = p[0] + ' × ' + q[0], kc = p[1] + ' × ' + q[1];
      if (!gruppi.has(kd)) gruppi.set(kd, new Map()); const g = gruppi.get(kd); if (!g.has(kc)) g.set(kc, []); g.get(kc).push(x);
    }
    for (const [kd, sub] of [...gruppi].sort((a, b) => [...b[1].values()].flat().length - [...a[1].values()].flat().length)) {
      const g = document.createElement('div'); g.className = 'gr'; g.textContent = `${kd}: ${[...sub.values()].flat().length}`; out.append(g);
      for (const [kc, lista] of [...sub].sort((a, b) => b[1].length - a[1].length)) {
        const h = document.createElement('details'); h.open = cat === 'reale' && lista.length <= 30;
        const s = document.createElement('summary'); s.className = cat === 'falso' ? 'cl-falso' : '';
        s.textContent = `${kc}: ${lista.length}` + (cat === 'falso' && lista[0].regola ? ` — regola «${nomeCl(lista[0].regola.a)} × ${nomeCl(lista[0].regola.b)}»` : '');
        h.append(s);
        const tab = document.createElement('table');
        for (const x of lista.sort((a, b) => b.c - a.c).slice(0, 300)) {
          const st = statoDi(x), tr = document.createElement('tr'); tr.className = 'st-' + st;
          tr.title = `${CAT1[catDi(x)]} · ${x.tipo}${x.regola ? ' · regola ' + nomeCl(x.regola.a) + ' × ' + nomeCl(x.regola.b) : ''}\nGUID: ${x.a.guid || '-'} × ${x.b.guid || '-'}`;
          const td = (t) => { const c = document.createElement('td'); c.textContent = t; return c; };
          const sel = document.createElement('select'); sel.className = 'cl-stato';
          for (const [v, l] of Object.entries(STATI)) sel.add(new Option(l, v, false, v === st));
          sel.onclick = (e) => e.stopPropagation();
          sel.onchange = () => { statiClash[x.key] = { s: sel.value, d: new Date().toISOString() }; scriviLS('pv-clash-stato', statiClash); disegnaClash(); };
          const tds = td(''); tds.append(sel);
          const tdAB = document.createElement('td'); tdAB.className = 'ab';
          for (const [e, cl] of [[x.a, 'a'], [x.b, 'b']]) { const d = document.createElement('div'); d.className = cl; d.textContent = `${nomeCl(e.classe)} · ${e.nome || ''}`; tdAB.append(d); }
          tr.append(tdAB, td(Math.round(x.c * 100) + ' cm'), tds);
          tr.onclick = () => { isolaClash(x); hud(`${CAT1[catDi(x)]}: ${x.a.nome || x.a.classe} × ${x.b.nome || x.b.classe} (${x.tipo}). «Mostra tutto» per tornare.`); };
          tab.append(tr);
        }
        h.append(tab); out.append(h);
      }
    }
  }
}
let traspClash = null;
function isolaClash(x) {
  isolato = new Set([x.a, x.b]);
  // si inquadra l'elemento più piccolo con la zona di contatto (prima: tutto, e una platea enorme riempiva lo schermo)
  const bx = (e) => { const b = new THREE.Box3(); e.mesh.forEach((m) => b.expandByObject(m)); return b; };
  const vol = (b) => { const s = b.getSize(new THREE.Vector3()); return s.x * s.y * s.z; };
  const ba = bx(x.a), bb = bx(x.b), b = (vol(ba) <= vol(bb) ? ba : bb).clone(); if (x.box) b.union(x.box);
  // l'elemento più grande diventa trasparente, il più piccolo si evidenzia in giallo: si vede dove passa
  const piccolo = vol(ba) <= vol(bb) ? x.a : x.b, grande = piccolo === x.a ? x.b : x.a;
  if (traspClash) trasparenti.delete(traspClash); trasparenti.add(grande); traspClash = grande;
  selSet.clear(); selezionato = piccolo; applicaStili(); mostraProps(piccolo);
  const c = b.getCenter(new THREE.Vector3()), r = Math.min(Math.max(2.5, b.getSize(new THREE.Vector3()).length() * 1.6), 40);
  inquadraBox(new THREE.Box3().setFromCenterAndSize(c, new THREE.Vector3(r, r, r)));
}
// ---- regole
function disegnaRegole() {
  const box = $('clash-regole'); box.innerHTML = '';
  const classi = [...new Set(tuttiEl().map((e) => baseCl(e.classe)))].sort();
  const intro = document.createElement('div'); intro.className = 'nota';
  intro.textContent = 'Coppie di elementi che si toccano per costruzione: le loro interferenze restano in elenco, in grigio, come falsi positivi.'; box.append(intro);
  regoleClash.forEach((r, i) => {
    const d = document.createElement('div'); d.className = 'riga';
    d.innerHTML = `<input type="checkbox" ${r.on ? 'checked' : ''}><label>${nomeCl(r.a)} × ${nomeCl(r.b)}</label><button class="mini" title="Elimina la regola">✕</button>`;
    d.querySelector('input').onchange = (e) => { r.on = e.target.checked; salvaRegole(); };
    d.querySelector('button').onclick = () => { regoleClash.splice(i, 1); salvaRegole(); disegnaRegole(); };
    box.append(d);
  });
  const add = document.createElement('div'); add.className = 'riga';
  const s1 = document.createElement('select'), s2 = document.createElement('select');
  for (const c of classi.length ? classi : Object.keys(NOMI_CL)) { s1.add(new Option(nomeCl(c), c)); s2.add(new Option(nomeCl(c), c)); }
  const ba = document.createElement('button'); ba.className = 'mini'; ba.textContent = '+ Aggiungi';
  ba.onclick = () => { regoleClash.push({ a: s1.value, b: s2.value, on: true }); salvaRegole(); disegnaRegole(); };
  add.append(s1, document.createTextNode('×'), s2, ba); box.append(add);
  const rip = document.createElement('button'); rip.className = 'mini'; rip.textContent = 'Ripristina le regole predefinite';
  rip.onclick = () => { regoleClash = REGOLE_DEF.map((r) => ({ ...r })); salvaRegole(); disegnaRegole(); }; box.append(rip);
}
function salvaRegole() {
  scriviLS('pv-clash-regole', regoleClash);
  for (const x of ultimiClash) { x.regola = regolaPer(x.a, x.b); x.cat = categoria(x); }
  if (ultimiClash.length) disegnaClash();
}
// ---- esportazione
const caricaScript = (src, glob) => window[glob] ? Promise.resolve(window[glob]) : new Promise((ok, ko) => {
  const s = document.createElement('script'); s.src = src; s.onload = () => ok(window[glob]); s.onerror = () => ko(new Error('manca ' + src)); document.head.append(s);
});
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }));
const ifcP = (v) => ({ x: v.x, y: -v.z, z: v.y });           // three (Y in alto) -> IFC (Z in alto)
const xesc = (t) => String(t ?? '').replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[c]));
// 2.4: in ordine di categoria (reali, attraversamenti, incassati, falsi) e, dentro, di compenetrazione; i falsi positivi solo con la spunta
const ordinaCat = (l) => l.sort((a, b) => ORD_CAT.indexOf(catDi(a)) - ORD_CAT.indexOf(catDi(b)) || b.c - a.c);
function daEsportare(conFalsi) { const f = conFalsi ?? $('clash-falsi').checked; return ordinaCat(ultimiClash.filter((x) => f || catDi(x) !== 'falso')); }
async function scatti(lista, max = 150) {      // per ogni interferenza: vista inquadrata + immagine 640 px
  const salva = { isolato, selezionato, pos: camera.position.clone(), q: camera.quaternion.clone(), t: orbit.target.clone() };
  const c2 = document.createElement('canvas'), ris = [];
  for (let i = 0; i < lista.length; i++) {
    const x = lista[i]; isolaClash(x); orbit.update(); disegna();
    const d = new THREE.Vector3(); camera.getWorldDirection(d); const up = camera.up.clone().applyQuaternion(camera.quaternion);
    let png = null;
    if (i < max) {
      const k = 640 / canvas.width; c2.width = 640; c2.height = Math.round(canvas.height * k);
      c2.getContext('2d').drawImage(canvas, 0, 0, c2.width, c2.height); png = c2.toDataURL('image/png');
    }
    ris.push({ x, png, cam: { p: ifcP(camera.position), d: ifcP(d), u: ifcP(up), fov: camera.fov } });
    if (i % 5 === 4) { hud(`Immagini delle interferenze: ${i + 1}/${lista.length}…`); await new Promise((r) => setTimeout(r, 0)); }
  }
  if (traspClash) { trasparenti.delete(traspClash); traspClash = null; }
  isolato = salva.isolato; selSet.clear(); selezionato = salva.selezionato; camera.position.copy(salva.pos); camera.quaternion.copy(salva.q); orbit.target.copy(salva.t); applicaStili(); orbit.update();
  return ris;
}
function scarica(blob, nome) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }
const nomeBase = () => (modelli.map((m) => m.nome.replace(/\.ifc$/i, '')).join('+') || 'modello').slice(0, 80) + '_interferenze_' + new Date().toISOString().slice(0, 10);
const BCF_STATO = { aperta: 'Open', accettata: 'Closed', falso: 'Closed' };
async function esportaBCF() {
  const lista = daEsportare(); if (!lista.length) { hud('Nessuna interferenza da esportare: lancia prima «Controlla interferenze».'); return; }
  let JSZip; try { JSZip = await caricaScript('../lib/jszip.min.js', 'JSZip'); } catch (e) { hud(e.message); return; }
  const zip = new JSZip(), ora = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  zip.file('bcf.version', '<?xml version="1.0" encoding="UTF-8"?>\n<Version VersionId="2.1" xsi:noNamespaceSchemaLocation="version.xsd" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><DetailedVersion>2.1</DetailedVersion></Version>\n');
  const file = modelli.map((m) => `<File isExternal="true"><Filename>${xesc(m.nome)}</Filename><Date>${ora}</Date></File>`).join('');
  const sc = await scatti(lista);
  sc.forEach(({ x, png, cam }, i) => {
    const tg = uuid(), vg = uuid(), cg = uuid(), st = statoDi(x);
    const titolo = `${i + 1}. [${CAT1[catDi(x)]}] ${nomeCl(x.a.classe)} ${x.a.nome || ''} × ${nomeCl(x.b.classe)} ${x.b.nome || ''}`.slice(0, 250);
    const descr = `Interferenza ${x.a.disc} × ${x.b.disc} (${x.tipo}), compenetrazione ${Math.round(x.c * 100)} cm. A: ${x.a.classe} «${x.a.nome}» GUID ${x.a.guid} (${x.a.file}). B: ${x.b.classe} «${x.b.nome}» GUID ${x.b.guid} (${x.b.file}).`
      + (st === 'falso' ? ' Segnata come falso positivo' + (x.regola ? ` (regola ${nomeCl(x.regola.a)} × ${nomeCl(x.regola.b)})` : '') + '.' : st === 'accettata' ? ' Accettata.' : '');
    const cen = ifcP(x.box ? x.box.getCenter(new THREE.Vector3()) : new THREE.Vector3());
    const m = `<?xml version="1.0" encoding="UTF-8"?>
<Markup xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <Header>${file}</Header>
  <Topic Guid="${tg}" TopicType="${catDi(x) === 'attraversamento' ? 'Penetration' : catDi(x) === 'incassato' ? 'Embedded' : 'Clash'}" TopicStatus="${BCF_STATO[st]}">
    <Title>${xesc(titolo)}</Title>
    <Priority>${st !== 'aperta' ? 'Low' : catDi(x) === 'reale' ? 'High' : 'Normal'}</Priority>
    <Index>${i + 1}</Index>
    <Labels>${xesc(x.a.disc)}</Labels>
    <Labels>${xesc(x.b.disc)}</Labels>
    <Labels>${xesc(STATI[st])}</Labels>
    <Labels>${xesc(CAT1[catDi(x)])}</Labels>
    <CreationDate>${ora}</CreationDate>
    <CreationAuthor>Project Viewer</CreationAuthor>
    <Description>${xesc(descr)}</Description>
  </Topic>
  <Comment Guid="${cg}">
    <Date>${ora}</Date>
    <Author>Project Viewer</Author>
    <Comment>${xesc(`Centro dell'interferenza: x ${cen.x.toFixed(3)}, y ${cen.y.toFixed(3)}, z ${cen.z.toFixed(3)} m`)}</Comment>
    <Viewpoint Guid="${vg}"/>
  </Comment>
  <Viewpoints Guid="${vg}">
    <Viewpoint>viewpoint.bcfv</Viewpoint>
    ${png ? '<Snapshot>snapshot.png</Snapshot>' : ''}
  </Viewpoints>
</Markup>
`;
    const P = (n, v) => `<${n}><X>${v.x.toFixed(4)}</X><Y>${v.y.toFixed(4)}</Y><Z>${v.z.toFixed(4)}</Z></${n}>`;
    const comp = (e) => e.guid ? `<Component IfcGuid="${xesc(e.guid)}" OriginatingSystem="Project Viewer"/>` : '';
    const v = `<?xml version="1.0" encoding="UTF-8"?>
<VisualizationInfo Guid="${vg}" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <Components>
    <Selection>${comp(x.a)}${comp(x.b)}</Selection>
    <Visibility DefaultVisibility="true"/>
    <Coloring><Color Color="FFE53935">${comp(x.a)}</Color><Color Color="FF1E88E5">${comp(x.b)}</Color></Coloring>
  </Components>
  <PerspectiveCamera>${P('CameraViewPoint', cam.p)}${P('CameraDirection', cam.d)}${P('CameraUpVector', cam.u)}<FieldOfView>${cam.fov.toFixed(1)}</FieldOfView></PerspectiveCamera>
</VisualizationInfo>
`;
    const d = zip.folder(tg); d.file('markup.bcf', m); d.file('viewpoint.bcfv', v);
    if (png) d.file('snapshot.png', png.split(',')[1], { base64: true });
  });
  const blob = await zipVeloce(zip);
  scarica(blob, nomeBase() + '.bcfzip');
  hud(`BCF 2.1 creato: ${lista.length} interferenze (${nomeBase()}.bcfzip, nella cartella Download). Si apre nei programmi BIM con la gestione BCF.`);
}
function righeReport(lista) {
  return lista.map((x, i) => {
    const c = ifcP(x.box ? x.box.getCenter(new THREE.Vector3()) : new THREE.Vector3()), st = statoDi(x);
    return { 'N.': i + 1, Categoria: CAT1[catDi(x)], Stato: STATI[st], Tipo: x.tipo, 'Compenetrazione (cm)': Math.round(x.c * 100),
      'Disciplina A': x.a.disc, 'Classe A': x.a.classe, 'Nome A': x.a.nome, 'GUID A': x.a.guid, 'File A': x.a.file,
      'Disciplina B': x.b.disc, 'Classe B': x.b.classe, 'Nome B': x.b.nome, 'GUID B': x.b.guid, 'File B': x.b.file,
      'X (m)': +c.x.toFixed(3), 'Y (m)': +c.y.toFixed(3), 'Z (m)': +c.z.toFixed(3), Regola: x.regola ? nomeCl(x.regola.a) + ' × ' + nomeCl(x.regola.b) : '' };
  });
}
async function esportaExcel() {
  const lista = daEsportare(); if (!lista.length) { hud('Nessuna interferenza da esportare: lancia prima «Controlla interferenze».'); return; }
  let XLSX; try { XLSX = await caricaScript('../lib/xlsx.full.min.js', 'XLSX'); } catch (e) { hud(e.message); return; }
  const wb = XLSX.utils.book_new(), righe = righeReport(lista), larg = [5, 16, 13, 14, 10, 8, 18, 30, 24, 30, 8, 18, 30, 24, 30, 10, 10, 9, 22].map((w) => ({ wch: w }));
  // 2.4: riepilogo per categoria e coppia di discipline, poi un foglio per categoria, infine l'elenco completo
  const riep = [];
  for (const cat of ORD_CAT) {
    const l = lista.filter((x) => catDi(x) === cat); if (!l.length) continue;
    const m = new Map(); for (const x of l) { const k = [x.a.disc, x.b.disc].sort().join(' × '); m.set(k, (m.get(k) || 0) + 1); }
    for (const [k, v] of [...m].sort((a, b) => b[1] - a[1])) riep.push({ Categoria: CAT1[cat], Discipline: k, 'N.': v });
    riep.push({ Categoria: CAT1[cat], Discipline: 'TOTALE', 'N.': l.length });
  }
  const wr = XLSX.utils.json_to_sheet(riep); wr['!cols'] = [{ wch: 18 }, { wch: 16 }, { wch: 6 }]; XLSX.utils.book_append_sheet(wb, wr, 'Riepilogo');
  const FOGLI = { reale: 'Collisioni reali', attraversamento: 'Attraversamenti', incassato: 'Incassati', falso: 'Falsi positivi' };
  for (const cat of ORD_CAT) { const r = righe.filter((q) => q.Categoria === CAT1[cat]); if (!r.length) continue; const w = XLSX.utils.json_to_sheet(r); w['!cols'] = larg; XLSX.utils.book_append_sheet(wb, w, FOGLI[cat]); }
  const ws = XLSX.utils.json_to_sheet(righe); ws['!cols'] = larg; XLSX.utils.book_append_sheet(wb, ws, 'Tutte');
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  scarica(new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), nomeBase() + '.xlsx');
  hud(`Excel creato: ${lista.length} interferenze, un foglio per categoria + riepilogo, con GUID e coordinate (${nomeBase()}.xlsx, nella cartella Download).`);
}
async function reportStampa() {
  const lista = daEsportare(true); if (!lista.length) { hud('Nessuna interferenza da esportare: lancia prima «Controlla interferenze».'); return; }
  const w = window.open('', '_blank'); if (!w) { hud('La finestra del report è stata bloccata.'); return; }
  w.document.write('<!DOCTYPE html><meta charset="utf-8"><title>Report interferenze</title><p style="font:14px system-ui">Preparazione delle immagini…</p>');
  const righe = righeReport(lista), reali = lista.filter((x) => catDi(x) === 'reale');
  const sc = await scatti(reali, 300);
  const h = (t) => String(t ?? '').replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]));
  const n = {}; for (const c of ORD_CAT) n[c] = lista.filter((x) => catDi(x) === c).length;
  const riep = ORD_CAT.map((c) => `<tr class="k-${c}"><td>${h(CATEG[c])}</td><td style="text-align:right"><b>${n[c]}</b></td><td>${h({ reale: 'da risolvere nei modelli (immagine per ciascuna)', attraversamento: 'da coordinare: foro, manicotto o sigillatura REI nella posizione indicata', incassato: 'impianto dentro l\'elemento edile: confermare (sottotraccia/annegato) o spostare', falso: 'contatti costruttivi esclusi dalle regole o segnati a mano: non richiedono azioni' }[c])}</td></tr>`).join('');
  const scheda = (r, png) => `<div class="sc"><div class="t"><b>${r['N.']}. ${h(r.Stato)}</b> · ${h(r.Tipo)} · ${r['Compenetrazione (cm)']} cm</div>${png ? `<img src="${png}">` : ''}
      <table><tr><th></th><th>Disciplina</th><th>Classe</th><th>Nome</th><th>GUID</th></tr>
      <tr><td class="a">A</td><td>${h(r['Disciplina A'])}</td><td>${h(r['Classe A'])}</td><td>${h(r['Nome A'])}</td><td><code>${h(r['GUID A'])}</code></td></tr>
      <tr><td class="b">B</td><td>${h(r['Disciplina B'])}</td><td>${h(r['Classe B'])}</td><td>${h(r['Nome B'])}</td><td><code>${h(r['GUID B'])}</code></td></tr></table>
      <div class="c">Centro: x ${r['X (m)']} · y ${r['Y (m)']} · z ${r['Z (m)']} m</div></div>`;
  const tabella = (rr, conRegola) => `<table class="el"><tr><th>N.</th><th>Elemento impiantistico / A</th><th>Elemento edile / B</th><th>cm</th><th>x</th><th>y</th><th>z</th><th>${conRegola ? 'Regola / stato' : 'Stato'}</th></tr>`
    + rr.map((r) => `<tr><td>${r['N.']}</td><td>${h(r['Disciplina A'])} · ${h(r['Nome A'])}</td><td>${h(r['Disciplina B'])} · ${h(r['Nome B'])}</td><td>${r['Compenetrazione (cm)']}</td><td>${r['X (m)']}</td><td>${r['Y (m)']}</td><td>${r['Z (m)']}</td><td>${h(conRegola && r.Regola ? r.Regola : r.Stato)}</td></tr>`).join('') + '</table>';
  let corpo = `<h2 class="k-reale">1. ${h(CATEG.reale)} (${n.reale})</h2>` + (n.reale ? sc.map(({ png }, i) => scheda(righe[i], png)).join('') : '<p>Nessuna.</p>');
  [['attraversamento', 2], ['incassato', 3], ['falso', 4]].forEach(([c, k]) => {
    const rr = righe.filter((r) => r.Categoria === CAT1[c]);
    corpo += `<h2 class="k-${c}">${k}. ${h(CATEG[c])} (${rr.length})</h2>` + (rr.length ? tabella(rr, c === 'falso') : '<p>Nessuno.</p>');
  });
  w.document.open();
  w.document.write(`<!DOCTYPE html><meta charset="utf-8"><title>${h(nomeBase())}</title><style>@page{size:A4;margin:10mm}body{font:11px/1.35 system-ui,Segoe UI,sans-serif;margin:12px}
h1{font-size:16px;margin:0 0 4px}h2{font-size:14px;margin:14px 0 4px;padding:3px 6px;border-radius:4px;break-after:avoid}.sc{break-inside:avoid;border:1px solid #ccd;border-radius:6px;padding:8px;margin:8px 0}.sc img{max-width:100%;max-height:300px;display:block;margin:4px 0}
table{border-collapse:collapse;width:100%}td,th{border:1px solid #dde;padding:2px 4px;text-align:left;vertical-align:top}table.el{font-size:10px}table.el tr{break-inside:avoid}code{font-size:10px}.a{color:#e53935;font-weight:700}.b{color:#1e88e5;font-weight:700}.c{color:#555;margin-top:3px}
.k-reale{background:#fdecea}.k-attraversamento{background:#fff4e0}.k-incassato{background:#eef3fb}.k-falso{background:#f1f2f3;color:#777}.riep{width:auto;margin:6px 0 10px}.riep td{padding:3px 8px}</style>
<h1>Report interferenze</h1><div>${h(modelli.map((m) => m.nome).join(', '))} · ${new Date().toLocaleString('it-IT')} · ${lista.length} interferenze · A in rosso, B in blu</div>
<table class="riep">${riep}</table>${corpo}`);
  w.document.close(); setTimeout(() => { w.focus(); w.print(); }, 600);
}
// ---------------------------------------------------------------- 2.5 (14/12/2026) controllo del modello a regole
// Dati mancanti (nome, tipo, materiale, piano, GUID doppi), spazi di manutenzione davanti a quadri e apparecchiature,
// porte (larghezza) e vie d'esodo (distanza in linea d'aria dal punto più lontano di ogni locale all'uscita più vicina:
// è una STIMA, il percorso reale è più lungo), coerenza (piano assegnato diverso dalla quota, locali senza nome).
// Le soglie si cambiano nel pannello e restano salvate (pv-verifica). Elenco per regola, clic = isola e inquadra.
const VER_DEF = { quadri: 1.0, appar: 0.6, porta: 0.80, uscita: 1.20, esodo: 45, dati: true, manut: true, esodoOn: true, coer: true };
const verCfg = { ...VER_DEF, ...leggiLS('pv-verifica', {}) };
let ultimiControlli = [], verInfo = [];
let pausaDisegno = false;
async function zipVeloce(zip) { pausaDisegno = true; hud('Creazione del file BCF…'); try { return await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 4 } }); } finally { pausaDisegno = false; } }   // durante la creazione degli zip (BCF) la scena non si ridisegna: con molte voci lo zip era lentissimo
const FISICI = /^Ifc(Wall|Slab|Column|Beam|Footing|Member|Roof|Plate|Covering|Door|Window|Stair|StairFlight|Ramp|Railing|CurtainWall|Pile|BuildingElementProxy|Duct|Pipe|Cable|Flow|Air|Valve|Unitary|Chiller|Boiler|Pump|Fan|Tank|Electric|Light|Sanitary|FireSuppression|Damper|Sensor|Alarm|HeatExchanger|Transformer|Compressor|Coil|Distribution)/;
const QUADRI = /^Ifc(ElectricDistributionBoard|Transformer|SwitchingDevice)$/;
const APPAR = /^Ifc(UnitaryEquipment|Chiller|Boiler|Pump|Fan|Tank|HeatExchanger|Compressor|CoolingTower|AirToAirHeatRecovery|ElectricGenerator|Engine|Evaporator|Condenser|Humidifier|BurnerType|Burner|SpaceHeater|ElectricAppliance)$/;
const USCITA = /uscit|esodo|emergen|sicurezza|estern|exit|antipanico|maniglione|\bUS[-_ ]?\d/i;   // uscite riconosciute dal nome
const vecL = (v) => { const out = []; if (!v) return out; const n = v.size ? v.size() : v.length; for (let i = 0; i < n; i++) out.push(v.get ? v.get(i) : v[i]); return out; };
function relazioni(mod) {                 // chi ha tipo, materiale, contenitore spaziale (letti una volta per modello)
  if (mod.rel) return mod.rel;
  const id = mod.id, tipo = new Set(), mat = new Set(), padre = new Map(), storey = new Set(), conTipoMat = new Set();
  const ids = (t) => { try { return vecL(api.GetLineIDsWithType(id, t)); } catch (e) { return []; } };
  for (const rid of ids(WEBIFC.IFCRELDEFINESBYTYPE)) { const r = api.GetLine(id, rid); for (const o of r.RelatedObjects || []) tipo.add(o.value); }
  for (const rid of ids(WEBIFC.IFCRELASSOCIATESMATERIAL)) { const r = api.GetLine(id, rid); for (const o of r.RelatedObjects || []) mat.add(o.value); }
  for (const rid of ids(WEBIFC.IFCRELDEFINESBYTYPE)) { const r = api.GetLine(id, rid); if (mat.has(r.RelatingType?.value)) for (const o of r.RelatedObjects || []) conTipoMat.add(o.value); }
  for (const t of [WEBIFC.IFCRELCONTAINEDINSPATIALSTRUCTURE, WEBIFC.IFCRELAGGREGATES]) for (const rid of ids(t)) {
    const r = api.GetLine(id, rid), p = (r.RelatingStructure || r.RelatingObject)?.value;
    for (const c of (r.RelatedElements || r.RelatedObjects || [])) if (c?.value && p) padre.set(c.value, p);
  }
  for (const s of ids(WEBIFC.IFCBUILDINGSTOREY)) storey.add(s);
  const suPiano = (eid) => { let x = padre.get(eid), n = 0; while (x && n++ < 30) { if (storey.has(x)) return true; x = padre.get(x); } return false; };
  mod.rel = { tipo, mat, conTipoMat, suPiano, nStorey: storey.size };
  return mod.rel;
}
const modDi = (e) => modelli.find((m) => m.nome === e.file);
const boxDi = (e) => { const b = new THREE.Box3(); e.mesh.forEach((m) => b.expandByObject(m)); return b; };
const fm = (v) => (Math.round(v * 100) / 100).toLocaleString('it-IT');
function libero(zona, escludi, els) {   // elementi che occupano la zona (ingombri + conferma sui triangoli)
  const chi = [];
  for (const o of els) {
    if (o === escludi || !o.box.intersectsBox(zona)) continue;
    const I = o.box.clone().intersect(zona), s = I.getSize(new THREE.Vector3());
    if (s.x < 0.02 || s.y < 0.02 || s.z < 0.02) continue;
    let tocca = false;
    for (const me of o.mesh) { if (!me.visible) continue; try { if (!MeshBVH) { tocca = true; break; } if (bvhDi(me).intersectsBox(zona, _inv.copy(me.matrixWorld).invert())) { tocca = true; break; } } catch (e) { tocca = true; break; } }
    if (tocca) chi.push(o);
    if (chi.length >= 3) break;
  }
  return chi;
}
async function controllaModello() {
  const out = $('ver-ris'); if (!modelli.length) { out.textContent = 'Carica prima un modello IFC.'; return; }
  try { await caricaBVH(); } catch (e) { /* senza BVH: solo ingombri */ }
  for (const k of ['quadri', 'appar', 'porta', 'uscita', 'esodo']) verCfg[k] = +$('ver-' + k).value || VER_DEF[k];
  for (const k of ['dati', 'manut', 'esodoOn', 'coer']) verCfg[k] = $('ver-' + k).checked;
  scriviLS('pv-verifica', verCfg);
  verInfo = [];
  const R = [], add = (regola, gruppo, el, testo, extra = {}) => R.push({ regola, gruppo, el, testo, ...extra });
  const els = tuttiEl().filter((e) => FISICI.test(e.classe) && e.mesh.some((m) => m.visible && m.parent.visible));
  for (const e of els) e.box = boxDi(e);
  out.textContent = 'Controllo in corso…'; await new Promise((r) => setTimeout(r, 0));
  // 1. dati mancanti
  if (verCfg.dati) {
    const guid = new Map();
    for (const e of els) {
      const r = relazioni(modDi(e));
      if (!e.nome || /^(\$|-|\?|nome|name|undefined)$/i.test(e.nome.trim())) add('dati', 'Elementi senza nome', e, 'Nome vuoto');
      if (!r.tipo.has(e.eid)) add('dati', 'Elementi senza tipo (IfcRelDefinesByType)', e, 'Nessun tipo associato');
      if (!r.mat.has(e.eid) && !r.conTipoMat.has(e.eid)) add('dati', 'Elementi senza materiale', e, 'Nessun materiale, né sull\'elemento né sul tipo');
      if (r.nStorey && !r.suPiano(e.eid)) add('dati', 'Elementi non assegnati a un piano', e, 'Non contenuto in un IfcBuildingStorey');
      if (e.guid) { if (!guid.has(e.guid)) guid.set(e.guid, []); guid.get(e.guid).push(e); }
    }
    for (const [g, l] of guid) if (l.length > 1) for (const e of l) add('dati', 'GlobalId ripetuti', e, `GUID ${g} usato da ${l.length} elementi`);
  }
  // 2. spazi di manutenzione: almeno un lato libero per la profondità richiesta, da 10 cm sopra la base fino a 2 m
  if (verCfg.manut) {
    const ost = els.filter((o) => !/^Ifc(Slab|Covering|Roof|Footing)/.test(o.classe));
    for (const e of els) {
      const quad = QUADRI.test(e.classe), app = APPAR.test(e.classe); if (!quad && !app) continue;
      const D = quad ? verCfg.quadri : verCfg.appar, b = e.box, y0 = b.min.y + 0.1, y1 = Math.min(b.max.y, b.min.y + 2.0);
      if (y1 - y0 < 0.1) continue;
      const lati = { 'x−': [b.min.x - D, b.min.x - 0.01, b.min.z, b.max.z], 'x+': [b.max.x + 0.01, b.max.x + D, b.min.z, b.max.z], 'y−': [b.min.x, b.max.x, b.max.z + 0.01, b.max.z + D], 'y+': [b.min.x, b.max.x, b.min.z - D, b.min.z - 0.01] };
      const esito = {};
      for (const [k, [x0, x1, z0, z1]] of Object.entries(lati)) esito[k] = libero(new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1)), e, ost);
      const liberi = Object.values(esito).filter((l) => !l.length).length;
      if (!liberi) {
        const chi = [...new Set(Object.values(esito).flat())].slice(0, 4).map((o) => nomeCl(o.classe) + ' ' + (o.nome || '')).join('; ');
        const lato = Object.entries(lati).sort((p, q) => esito[p[0]].length - esito[q[0]].length)[0][1];
        add('manut', quad ? `Quadri senza ${fm(D)} m liberi davanti` : `Apparecchiature senza ${fm(D)} m liberi su un lato`, e, `Tutti e 4 i lati occupati entro ${fm(D)} m: ${chi}`,
          { zona: new THREE.Box3(new THREE.Vector3(lato[0], y0, lato[2]), new THREE.Vector3(lato[1], y1, lato[3])), vicini: [...new Set(Object.values(esito).flat())] });
      }
    }
  }
  // 3. porte e vie d'esodo
  if (verCfg.esodoOn) {
    const porte = els.filter((e) => /^IfcDoor/.test(e.classe)), uscite = [];
    for (const d of porte) {
      let w = null; try { w = api.GetLine(modDi(d).id, d.eid).OverallWidth?.value ?? null; } catch (e) { /* */ }
      const s = d.box.getSize(new THREE.Vector3()), wGeo = Math.max(s.x, s.z); if (!w || w > 20 || w < 0.2) w = wGeo; else if (w > 20) w /= 1000;
      const spazi = locali.filter((l) => l.box.clone().expandByScalar(0.35).intersectsBox(d.box)).length;
      const usc = USCITA.test(d.nome + ' ' + (d.lungo || '')); if (usc) uscite.push(d);
      if (!usc && locali.length && spazi <= 1) uscite.push(d);   // porta su un solo locale: vale come uscita per la distanza, non per la larghezza
      const min = usc ? verCfg.uscita : verCfg.porta;
      if (w + 0.005 < min) add('esodo', usc ? `Uscite più strette di ${fm(min)} m` : `Porte più strette di ${fm(min)} m`, d, `Larghezza ${fm(w)} m` + (usc ? ' (uscita: nome o porta su un solo locale)' : ''));
    }
    if (locali.length && uscite.length) for (const l of locali) {
      const c = [[l.box.min.x, l.box.min.z], [l.box.max.x, l.box.min.z], [l.box.min.x, l.box.max.z], [l.box.max.x, l.box.max.z]];
      let peggio = 0, porta = null;
      for (const [x, z] of c) { let best = Infinity, bp = null; for (const u of uscite) { const p = u.box.getCenter(new THREE.Vector3()), dd = Math.hypot(p.x - x, p.z - z) + Math.abs(p.y - l.box.min.y) * 2; if (dd < best) { best = dd; bp = u; } } if (best > peggio) { peggio = best; porta = bp; } }
      if (peggio > verCfg.esodo) add('esodo', `Locali oltre ${fm(verCfg.esodo)} m dall'uscita (linea d'aria)`, porta, `${l.nome}: ${fm(peggio)} m dal punto più lontano all'uscita «${porta.nome || 'porta'}» (stima in linea d'aria; il percorso reale è più lungo)`, { zona: l.box.clone(), vicini: els.filter((o) => o.box.intersectsBox(l.box) && !/^Ifc(Slab|Roof|Covering)/.test(o.classe)).slice(0, 400) });
    }
    verInfo.push(`${porte.length} porte controllate, ${uscite.length} riconosciute come uscite, ${locali.length} locali`);
    if (!uscite.length && porte.length) R.push({ regola: 'esodo', gruppo: 'Uscite non riconosciute', el: null, testo: 'Nessuna porta riconosciuta come uscita (nome con «uscita», «esodo», «emergenza» o porta su un solo locale)' });
  }
  // 4. coerenza
  if (verCfg.coer) {
    for (const e of els) if (e.P && e.P.cima != null && !/^Ifc(Roof|Covering|Railing|Stair|Ramp|Pile|Footing)/.test(e.classe)) {
      // segnalato solo se l'elemento sta dentro un ALTRO piano (sotto il piano più basso o sopra il più alto: interrati, coperture = ok)
      const y = (e.box.min.y + e.box.max.y) / 2, giusto = PIANI.find((p) => p !== e.P && y >= p.base + 0.05 && y < p.cima - 0.05);
      if (giusto && (y < e.P.base - 0.3 || y > e.P.cima + 0.3)) add('coer', 'Piano assegnato diverso da quello in cui si trova', e, `Assegnato a «${e.P.nome}», ma si trova a ${fm(y)} m, nel piano «${giusto.nome}»`);
    }
    for (const l of locali) if (!l.nome || /^\d+$/.test(l.nome.trim())) R.push({ regola: 'coer', gruppo: 'Locali senza nome', el: null, testo: `Locale senza nome (${fm(l.box.min.x)}; ${fm(-l.box.max.z)})`, zona: l.box.clone() });
  }
  ultimiControlli = R; disegnaControlli(els.length);
}
const REGOLE_NOMI = { dati: 'Dati mancanti', manut: 'Spazi di manutenzione', esodo: 'Porte e vie d\'esodo', coer: 'Coerenza' };
let zonaHelper = null, traspVer = [];
function mostraZona(b) { if (zonaHelper) { scene.remove(zonaHelper); zonaHelper = null; } if (!b) return; zonaHelper = new THREE.Box3Helper(b, 0xff6d00); scene.add(zonaHelper); }
function disegnaControlli(nEl) {
  const out = $('ver-ris'); out.innerHTML = '';
  const t = document.createElement('div'); const perR = (r) => ultimiControlli.filter((x) => x.regola === r).length;
  t.innerHTML = `<b>${ultimiControlli.length} segnalazioni</b> su ${nEl} elementi: ` + Object.keys(REGOLE_NOMI).map((r) => `${REGOLE_NOMI[r]} ${perR(r)}`).join(' · ') + '. <span class="nota">' + (verInfo.length ? verInfo.join('; ') + '. ' : '') + 'Clic su una riga per isolare e inquadrare.</span>';
  out.append(t);
  for (const r of Object.keys(REGOLE_NOMI)) {
    const l = ultimiControlli.filter((x) => x.regola === r); if (!l.length) continue;
    const hc = document.createElement('div'); hc.className = 'cat-tit cat-' + (r === 'manut' || r === 'esodo' ? 'reale' : r === 'dati' ? 'incassato' : 'attraversamento'); hc.textContent = `${REGOLE_NOMI[r]}: ${l.length}`; out.append(hc);
    const gr = new Map(); for (const x of l) { if (!gr.has(x.gruppo)) gr.set(x.gruppo, []); gr.get(x.gruppo).push(x); }
    for (const [g, lista] of gr) {
      const h = document.createElement('details'); h.open = lista.length <= 15 && r !== 'dati';
      const s = document.createElement('summary'); s.textContent = `${g}: ${lista.length}`; h.append(s);
      const tab = document.createElement('table');
      for (const x of lista.slice(0, 400)) {
        const tr = document.createElement('tr'), td = document.createElement('td'); td.className = 'ab';
        td.innerHTML = `<div class="a"></div><div class="nota"></div>`; td.firstChild.textContent = x.el ? `${x.el.disc} · ${nomeCl(x.el.classe)} · ${x.el.nome || ''}` : '—'; td.lastChild.textContent = x.testo;
        tr.append(td); tr.onclick = () => isolaControllo(x); tab.append(tr);
      }
      if (lista.length > 400) { const tr = document.createElement('tr'); tr.innerHTML = `<td class="nota">… altri ${lista.length - 400} (tutti nell'Excel)</td>`; tab.append(tr); }
      h.append(tab); out.append(h);
    }
  }
  if (!ultimiControlli.length) out.append('Nessuna segnalazione con le soglie impostate.');
}
function isolaControllo(x) {
  mostraZona(x.zona || null);
  for (const o of traspVer) trasparenti.delete(o); traspVer = (x.vicini || []).filter((o) => o !== x.el); for (const o of traspVer) trasparenti.add(o);   // ciò che sta attorno: trasparente
  if (x.el) { isolato = new Set([x.el, ...(x.vicini || [])]); selSet.clear(); selezionato = x.el; applicaStili(); mostraProps(x.el); }
  const b = x.el ? boxDi(x.el) : new THREE.Box3(); if (x.zona) b.union(x.zona);
  if (!b.isEmpty()) { const c = b.getCenter(new THREE.Vector3()), r = Math.min(Math.max(3, b.getSize(new THREE.Vector3()).length() * 1.5), 60); inquadraBox(new THREE.Box3().setFromCenterAndSize(c, new THREE.Vector3(r, r, r))); }
  hud(`${REGOLE_NOMI[x.regola]}: ${x.testo}`);
}
function righeControlli() {
  return ultimiControlli.map((x, i) => { const c = ifcP((x.zona || (x.el ? boxDi(x.el) : new THREE.Box3())).getCenter(new THREE.Vector3()));
    return { 'N.': i + 1, Regola: REGOLE_NOMI[x.regola], Controllo: x.gruppo, Disciplina: x.el?.disc || '', Classe: x.el?.classe || '', Nome: x.el?.nome || '', GUID: x.el?.guid || '', File: x.el?.file || '', Esito: x.testo, 'X (m)': +c.x.toFixed(2), 'Y (m)': +c.y.toFixed(2), 'Z (m)': +c.z.toFixed(2) }; });
}
const nomeBaseV = () => nomeBase().replace('_interferenze_', '_controllo_');
async function esportaControlliXlsx() {
  if (!ultimiControlli.length) { hud('Lancia prima «Controlla modello».'); return; }
  let XLSX; try { XLSX = await caricaScript('../lib/xlsx.full.min.js', 'XLSX'); } catch (e) { hud(e.message); return; }
  const wb = XLSX.utils.book_new(), righe = righeControlli(), larg = [5, 20, 34, 9, 22, 34, 24, 28, 60, 9, 9, 8].map((w) => ({ wch: w }));
  const riep = []; for (const r of Object.keys(REGOLE_NOMI)) { const g = new Map(); for (const x of ultimiControlli.filter((q) => q.regola === r)) g.set(x.gruppo, (g.get(x.gruppo) || 0) + 1); for (const [k, v] of g) riep.push({ Regola: REGOLE_NOMI[r], Controllo: k, 'N.': v }); }
  riep.push({ Regola: 'Soglie', Controllo: `quadri ${verCfg.quadri} m · apparecchiature ${verCfg.appar} m · porte ${verCfg.porta} m · uscite ${verCfg.uscita} m · esodo ${verCfg.esodo} m` });
  const wr = XLSX.utils.json_to_sheet(riep); wr['!cols'] = [{ wch: 22 }, { wch: 60 }, { wch: 6 }]; XLSX.utils.book_append_sheet(wb, wr, 'Riepilogo');
  for (const r of Object.keys(REGOLE_NOMI)) { const rr = righe.filter((q) => q.Regola === REGOLE_NOMI[r]); if (!rr.length) continue; const w = XLSX.utils.json_to_sheet(rr); w['!cols'] = larg; XLSX.utils.book_append_sheet(wb, w, REGOLE_NOMI[r].slice(0, 31).replace(/'/g, '')); }
  scarica(new Blob([XLSX.write(wb, { bookType: 'xlsx', type: 'array' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), nomeBaseV() + '.xlsx');
  hud(`Excel del controllo creato (${nomeBaseV()}.xlsx, cartella Download).`);
}
function reportControlli() {
  if (!ultimiControlli.length) { hud('Lancia prima «Controlla modello».'); return; }
  const w = window.open('', '_blank'); if (!w) { hud('La finestra del report è stata bloccata.'); return; }
  const h = (t) => String(t ?? '').replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c])), righe = righeControlli();
  let corpo = '';
  for (const r of Object.keys(REGOLE_NOMI)) {
    const rr = righe.filter((q) => q.Regola === REGOLE_NOMI[r]); corpo += `<h2>${h(REGOLE_NOMI[r])} (${rr.length})</h2>`;
    if (!rr.length) { corpo += '<p>Nessuna segnalazione.</p>'; continue; }
    corpo += '<table><tr><th>N.</th><th>Controllo</th><th>Elemento</th><th>Esito</th><th>x</th><th>y</th><th>z</th></tr>' + rr.slice(0, 1500).map((q) => `<tr><td>${q['N.']}</td><td>${h(q.Controllo)}</td><td>${h(q.Disciplina)} · ${h(q.Nome)}<br><code>${h(q.GUID)}</code></td><td>${h(q.Esito)}</td><td>${q['X (m)']}</td><td>${q['Y (m)']}</td><td>${q['Z (m)']}</td></tr>`).join('') + '</table>' + (rr.length > 1500 ? `<p>… altre ${rr.length - 1500} righe nell'Excel.</p>` : '');
  }
  w.document.write(`<!DOCTYPE html><meta charset="utf-8"><title>${h(nomeBaseV())}</title><style>@page{size:A4;margin:10mm}body{font:10.5px/1.35 system-ui,Segoe UI,sans-serif;margin:12px}h1{font-size:16px;margin:0 0 4px}h2{font-size:13px;margin:12px 0 4px;background:#eef3fb;padding:3px 6px;border-radius:4px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #dde;padding:2px 4px;text-align:left;vertical-align:top}tr{break-inside:avoid}code{font-size:9px;color:#555}</style>
<h1>Controllo del modello</h1><div>${h(modelli.map((m) => m.nome).join(', '))} · ${new Date().toLocaleString('it-IT')} · ${ultimiControlli.length} segnalazioni<br>Soglie: quadri ${verCfg.quadri} m davanti · apparecchiature ${verCfg.appar} m su un lato · porte ≥ ${verCfg.porta} m · uscite ≥ ${verCfg.uscita} m · esodo ≤ ${verCfg.esodo} m in linea d'aria (stima). Le soglie vanno verificate con le norme applicabili al progetto.</div>${corpo}`);
  w.document.close(); setTimeout(() => { w.focus(); w.print(); }, 500);
}
async function esportaControlliBCF() {
  const PRI = { manut: 0, esodo: 1, coer: 2, dati: 3 };   // prima le segnalazioni che chiedono una modifica al progetto
  const lista = ultimiControlli.filter((x) => x.el).sort((a, b) => PRI[a.regola] - PRI[b.regola]); if (!lista.length) { hud('Lancia prima «Controlla modello».'); return; }
  let JSZip; try { JSZip = await caricaScript('../lib/jszip.min.js', 'JSZip'); } catch (e) { hud(e.message); return; }
  const zip = new JSZip(), ora = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  zip.file('bcf.version', '<?xml version="1.0" encoding="UTF-8"?>\n<Version VersionId="2.1"><DetailedVersion>2.1</DetailedVersion></Version>\n');
  const L = lista.slice(0, 2000);
  L.forEach((x, i) => {
    const tg = uuid(), c = ifcP((x.zona || boxDi(x.el)).getCenter(new THREE.Vector3())), comp = x.el.guid ? `<Component IfcGuid="${xesc(x.el.guid)}" OriginatingSystem="Project Viewer"/>` : '';
    const d = zip.folder(tg), vg = uuid();
    d.file('markup.bcf', `<?xml version="1.0" encoding="UTF-8"?>\n<Markup><Topic Guid="${tg}" TopicType="Issue" TopicStatus="Open"><Title>${xesc(`${i + 1}. [${REGOLE_NOMI[x.regola]}] ${x.gruppo}: ${x.el.nome || x.el.classe}`.slice(0, 250))}</Title><Priority>${x.regola === 'dati' ? 'Low' : 'Normal'}</Priority><Index>${i + 1}</Index><Labels>${xesc(REGOLE_NOMI[x.regola])}</Labels><Labels>${xesc(x.el.disc)}</Labels><CreationDate>${ora}</CreationDate><CreationAuthor>Project Viewer</CreationAuthor><Description>${xesc(x.testo)}</Description></Topic><Viewpoints Guid="${vg}"><Viewpoint>viewpoint.bcfv</Viewpoint></Viewpoints></Markup>\n`);
    d.file('viewpoint.bcfv', `<?xml version="1.0" encoding="UTF-8"?>\n<VisualizationInfo Guid="${vg}"><Components><Selection>${comp}</Selection><Visibility DefaultVisibility="true"/></Components><PerspectiveCamera><CameraViewPoint><X>${(c.x - 8).toFixed(3)}</X><Y>${(c.y - 8).toFixed(3)}</Y><Z>${(c.z + 6).toFixed(3)}</Z></CameraViewPoint><CameraDirection><X>0.6</X><Y>0.6</Y><Z>-0.5</Z></CameraDirection><CameraUpVector><X>0</X><Y>0</Y><Z>1</Z></CameraUpVector><FieldOfView>60</FieldOfView></PerspectiveCamera></VisualizationInfo>\n`);
  });
  scarica(await zipVeloce(zip), nomeBaseV() + '.bcfzip');
  hud(`BCF del controllo creato: ${L.length} segnalazioni (${nomeBaseV()}.bcfzip, cartella Download).`);
}
for (const k of ['quadri', 'appar', 'porta', 'uscita', 'esodo']) $('ver-' + k).value = verCfg[k];
for (const k of ['dati', 'manut', 'esodoOn', 'coer']) $('ver-' + k).checked = verCfg[k];
$('b-verifica').onclick = () => { $('ver-ris').textContent = 'Controllo in corso…'; setTimeout(() => controllaModello().catch((e) => { console.error(e); $('ver-ris').textContent = 'Errore nel controllo: ' + e.message; }), 30); };
// 2.6: commento con l'IA. Il testo si prepara qui; la scheda IA (claude.ai gratis, chiave API, Ollama) è quella del viewer principale.
const tsv = (righe, cols) => [cols.join('\t'), ...righe.map((r) => cols.map((c) => String(r[c] ?? '').replace(/\s+/g, ' ')).join('\t'))].join('\n');
function testoIAClash() {
  const lista = daEsportare(true); if (!lista.length) throw new Error('lancia prima «Controlla interferenze»');
  const righe = righeReport(lista), out = [], en = (document.documentElement.lang || 'it').startsWith('en');
  out.push(en ? `You are a BIM coordinator. Below is the result of a clash detection on the IFC models «${modelli.map((m) => m.nome).join(', ')}» (minimum penetration ${Math.round(+$('clash-tol').value * 100)} cm). Categories were assigned automatically: real clash; penetration (a duct/pipe/cable tray crossing a wall or slab: needs an opening, sleeve or fire sealing); embedded (element inside another); false positive (rule). Write a short report: 1) overall judgement; 2) priorities: the real clashes grouped by discipline pair and probable cause, with what to change (move, reroute, lower, resize) and which discipline should do it; 3) penetrations: list of openings/sleeves to coordinate with structures and fire compartments; 4) suspicious categorisations to check by hand. Quote the element names and the N. of the rows. Do not invent data.`
    : `Sei un coordinatore BIM. Qui sotto c'è l'esito del controllo interferenze sui modelli IFC «${modelli.map((m) => m.nome).join(', ')}» (compenetrazione minima ${Math.round(+$('clash-tol').value * 100)} cm). Le categorie sono assegnate in automatico: collisione reale; attraversamento (canale/tubo/passerella che passa una parete o un solaio: serve foro, manicotto o sigillatura REI); incassato (elemento dentro un altro); falso positivo (regola). Scrivi un breve rapporto: 1) giudizio complessivo; 2) priorità: le collisioni reali raggruppate per coppia di discipline e causa probabile, con cosa modificare (spostare, deviare, abbassare, ridimensionare) e quale disciplina deve farlo; 3) attraversamenti: elenco dei fori/manicotti da coordinare con strutture e compartimentazioni; 4) categorie sospette da verificare a mano. Cita i nomi degli elementi e il N. delle righe. Non inventare dati.`);
  out.push('\n=== RIEPILOGO ===');
  for (const cat of ORD_CAT) {
    const l = lista.filter((x) => catDi(x) === cat); if (!l.length) continue;
    const m = new Map(); for (const x of l) { const k = [x.a.disc, x.b.disc].sort().join(' × ') + ' · ' + [nomeCl(x.a.classe), nomeCl(x.b.classe)].sort().join(' × '); m.set(k, (m.get(k) || 0) + 1); }
    out.push(`${CAT1[cat]}: ${l.length}`); for (const [k, v] of [...m].sort((a, b) => b[1] - a[1]).slice(0, 25)) out.push(`  ${k}: ${v}`);
  }
  const cols = ['N.', 'Categoria', 'Stato', 'Compenetrazione (cm)', 'Disciplina A', 'Classe A', 'Nome A', 'Disciplina B', 'Classe B', 'Nome B', 'X (m)', 'Y (m)', 'Z (m)'];
  const lim = { [CAT1.reale]: 250, [CAT1.attraversamento]: 120, [CAT1.incassato]: 40, [CAT1.falso]: 0 };
  for (const cat of ORD_CAT) {
    const r = righe.filter((q) => q.Categoria === CAT1[cat]); const n = lim[CAT1[cat]] ?? 50; if (!r.length || !n) continue;
    out.push(`\n=== ${CAT1[cat].toUpperCase()} (${r.length}${r.length > n ? ', primi ' + n + ' per compenetrazione' : ''}) ===`, tsv(r.slice(0, n), cols));
  }
  return out.join('\n');
}
function testoIAControllo() {
  if (!ultimiControlli.length) throw new Error('lancia prima «Controlla modello»');
  const righe = righeControlli(), out = [], en = (document.documentElement.lang || 'it').startsWith('en');
  out.push(en ? `You are a BIM quality checker and a building services designer. Below is the result of a rule-based check of the IFC models «${modelli.map((m) => m.nome).join(', ')}». Thresholds: switchboards ${verCfg.quadri} m clear in front, equipment ${verCfg.appar} m on one side, doors ${verCfg.porta} m, exits ${verCfg.uscita} m, max distance to exit ${verCfg.esodo} m (straight line, estimate). Write a short report: 1) overall judgement on model quality; 2) what to fix first and how (missing data: which properties to add and in which authoring tool step; maintenance clearances; escape routes); 3) checks that look like false alarms; 4) whether the thresholds look appropriate for the Italian/European rules usually applied (say clearly when the user must verify the applicable standard). Do not invent data.`
    : `Sei un verificatore della qualità dei modelli BIM e un progettista impiantista. Qui sotto c'è l'esito di un controllo a regole sui modelli IFC «${modelli.map((m) => m.nome).join(', ')}». Soglie: quadri ${verCfg.quadri} m liberi davanti, apparecchiature ${verCfg.appar} m su un lato, porte ${verCfg.porta} m, uscite ${verCfg.uscita} m, distanza massima dall'uscita ${verCfg.esodo} m (in linea d'aria, stima). Scrivi un breve rapporto: 1) giudizio complessivo sulla qualità del modello; 2) cosa correggere prima e come (dati mancanti: quali proprietà aggiungere e in quale passaggio del programma di modellazione; spazi di manutenzione; vie d'esodo); 3) controlli che sembrano falsi allarmi; 4) se le soglie sembrano adeguate alle norme italiane/europee di solito applicate (di' chiaramente quando l'utente deve verificare la norma applicabile). Non inventare dati.`);
  if (verInfo.length) out.push('\n' + verInfo.join(' · '));
  out.push('\n=== RIEPILOGO ===');
  for (const r of Object.keys(REGOLE_NOMI)) {
    const l = ultimiControlli.filter((q) => q.regola === r); out.push(`${REGOLE_NOMI[r]}: ${l.length}`);
    const g = new Map(); for (const x of l) g.set(x.gruppo, (g.get(x.gruppo) || 0) + 1);
    for (const [k, v] of [...g].sort((a, b) => b[1] - a[1])) out.push(`  ${k}: ${v}`);
    if (r === 'dati' && l.length) {             // migliaia di righe: per classe, non una per una
      const c = new Map(); for (const x of l) { const k = x.gruppo + ' · ' + (x.el?.disc || '') + ' · ' + nomeCl(x.el?.classe || ''); c.set(k, (c.get(k) || 0) + 1); }
      out.push('  per disciplina e classe:'); for (const [k, v] of [...c].sort((a, b) => b[1] - a[1]).slice(0, 40)) out.push(`    ${k}: ${v}`);
    }
  }
  const cols = ['N.', 'Controllo', 'Disciplina', 'Classe', 'Nome', 'Esito', 'X (m)', 'Y (m)', 'Z (m)'];
  for (const r of ['manut', 'esodo', 'coer']) {
    const rr = righe.filter((q) => q.Regola === REGOLE_NOMI[r]); if (!rr.length) continue;
    out.push(`\n=== ${REGOLE_NOMI[r].toUpperCase()} (${rr.length}${rr.length > 300 ? ', primi 300' : ''}) ===`, tsv(rr.slice(0, 300), cols));
  }
  return out.join('\n');
}
function commentaIA(tipo) {
  let testo; try { testo = tipo === 'clash' ? testoIAClash() : testoIAControllo(); } catch (e) { hud(e.message[0].toUpperCase() + e.message.slice(1) + '.'); return; }
  const titolo = tipo === 'clash' ? 'Commento alle interferenze' : 'Commento al controllo modello';
  let ia = null; try { ia = window.parent !== window && window.parent.apriIA; } catch (e) { ia = null; }
  if (typeof ia === 'function') { ia({ titolo, chiave: modelli.map((m) => m.nome).join('+'), sotto: modelli.map((m) => m.nome).join(' · '), nomeTxt: nomeBase().replace('_interferenze_', tipo === 'clash' ? '_interferenze_IA_' : '_controllo_IA_'), prepara: async () => testo }); return; }
  // viewer aperto da solo: copia il testo, lo salva e apre claude.ai
  try { navigator.clipboard.writeText(testo); } catch (e) { /* niente appunti */ }
  scarica(new Blob([testo], { type: 'text/plain;charset=utf-8' }), titolo.replace(/ /g, '_') + '_per_Claude.txt');
  window.open('https://claude.ai/new', '_blank', 'noopener');
  hud('Testo copiato e salvato: incollalo in claude.ai (Ctrl+V).');
}
// 2.8: quantità degli elementi visibili (numero e lunghezza stimata dagli ingombri), per il confronto con relazioni e computo
const LINEARI_Q = /^Ifc(DuctSegment|PipeSegment|CableSegment|CableCarrierSegment|Beam|Member|Railing)$/;
function quantitaModello() {
  const g = new Map();
  for (const e of tuttiEl()) {
    if (!e.mesh.some((m) => m.visible && m.parent.visible) || /^Ifc(Space|OpeningElement|Annotation|Grid|Site|Building|BuildingStorey)$/.test(e.classe)) continue;
    const k = e.disc + '|' + e.classe; const r = g.get(k) || { disc: e.disc, classe: e.classe, nome: nomeCl(e.classe), n: 0, lung: 0 };
    r.n++; if (LINEARI_Q.test(e.classe)) { const s = boxDi(e).getSize(new THREE.Vector3()); r.lung += Math.max(s.x, s.y, s.z); }
    g.set(k, r);
  }
  const righe = [...g.values()].sort((a, b) => a.disc.localeCompare(b.disc) || b.n - a.n);
  if (!righe.length) { hud('Nessun elemento visibile.'); return; }
  let q = null; try { q = window.parent !== window && window.parent.apriQuantita; } catch (e) { q = null; }
  if (typeof q === 'function') { q(righe, modelli.map((m) => m.nome).join(' + ')); return; }
  const testo = ['Disciplina\tClasse\tN.\tLunghezza (m)', ...righe.map((r) => `${r.disc}\t${r.nome}\t${r.n}\t${r.lung ? r.lung.toFixed(2) : ''}`)].join('\n');
  scarica(new Blob([testo], { type: 'text/tab-separated-values;charset=utf-8' }), 'Quantita_IFC.txt'); hud('Quantità salvate (Quantita_IFC.txt).');
}
$('b-quant').onclick = quantitaModello;
$('b-clash-ia').onclick = () => commentaIA('clash'); $('b-ver-ia').onclick = () => commentaIA('ver');
$('b-ver-xlsx').onclick = esportaControlliXlsx; $('b-ver-pdf').onclick = reportControlli; $('b-ver-bcf').onclick = esportaControlliBCF;
$('b-tutto').addEventListener('click', () => { mostraZona(null); for (const o of traspVer) trasparenti.delete(o); traspVer = []; applicaStili(); });
window.PVVER = { get risultati() { return ultimiControlli; } };
$('b-clash').onclick = () => { $('clash-ris').textContent = 'Controllo in corso…'; setTimeout(controllaInterferenze, 30); };
$('b-tutto').addEventListener('click', () => { if (traspClash) { trasparenti.delete(traspClash); traspClash = null; applicaStili(); } });
$('clash-falsi').checked = leggiLS('pv-clash-falsi', false); $('clash-stessa').checked = leggiLS('pv-clash-stessa', false);
$('clash-falsi').onchange = () => { scriviLS('pv-clash-falsi', $('clash-falsi').checked); if (ultimiClash.length) disegnaClash(); };
$('clash-stessa').onchange = () => scriviLS('pv-clash-stessa', $('clash-stessa').checked);
$('b-clash-regole').onclick = () => { const b = $('clash-regole'), ap = b.style.display === 'none'; b.style.display = ap ? '' : 'none'; if (ap) disegnaRegole(); };
$('b-clash-bcf').onclick = esportaBCF; $('b-clash-xlsx').onclick = esportaExcel; $('b-clash-pdf').onclick = reportStampa;
async function elencoProgetto() {
  try {
    const r = await fetch('/api/ifc', { cache: 'no-store' }); if (!r.ok) throw new Error(r.status);
    voci.length = 0; const L = await r.json(); const box = $('lista-ifc'); box.innerHTML = '';
    if (!L.length) box.innerHTML = '<span class="nota">Nessun file .ifc nella cartella di progetto.</span>';
    for (const f of L) {
      const riga = document.createElement('div'); riga.className = 'fr'; const cb = document.createElement('input'); cb.type = 'checkbox';
      cb.title = 'Spunta per «⧉ Federa selezionati»'; cb.setAttribute('aria-label', 'Seleziona ' + f.nome);
      const b = document.createElement('button'); b.className = 'f'; riga.append(cb, b); voci.push({ f, b, cb });
      b.innerHTML = `${f.nome}<small>${f.cartella || '.'} · ${f.kB} kB · ${f.data}</small>`;
      b.onclick = async () => {
        if (modelli.some((m) => m.nome === f.nome)) { hud(`${f.nome} è già aperto.`); return; }
        const d = await (await fetch('/file/' + f.percorso.split('/').map(encodeURIComponent).join('/'))).arrayBuffer();
        await caricaIFC(d, f.nome); b.classList.add('caricato');
      };
      box.append(riga);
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
  modelli.length = 0; oggetti.length = 0; locali.length = 0; selezionato = null; selSet.clear(); isolato = null; nascosti.clear(); trasparenti.clear();
  PIANI.length = 0; pianoSolo = null; esploso = 0; assegnati = false; if (gruppoLocali) { scene.remove(gruppoLocali); gruppoLocali = null; } aggiornaPiani();
  document.querySelectorAll('#lista-ifc .f').forEach((b) => b.classList.remove('caricato'));
  aggiornaPannelli(); aggiornaViste(); mostraProps(null); hud('Modelli chiusi.');
};

// ---------------------------------------------------------------- inquadratura e punti di vista
// 1.7 (13/12/2026): Cammina/Vola entrano DENTRO l'edificio: box degli elementi senza quelli isolati e lontani
// (es. una linea MT lunga centinaia di metri), pavimento trovato con un raggio verso il basso.
function boxNucleo() {
  const bb = [];
  for (const o of oggetti) { if (!o.visible || !o.parent.visible) continue; const b = new THREE.Box3().setFromObject(o); if (!b.isEmpty()) bb.push(b); }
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
// 2.1 (14/12/2026): Inquadra (parte principale visibile), Zoom totale (tutto il visibile), Zoom selezione, Zoom finestra
function boxVisibile() {
  const r = new THREE.Box3();
  for (const o of oggetti) if (o.visible && o.parent && o.parent.visible !== false) r.expandByObject(o);
  return r;
}
function adatta() { inquadraBox(boxNucleo()); inquadraturaAuto = true; }   // 1.9: parte principale (elementi lontani, es. allacci di km, esclusi)
function inquadraBox(b, auto = false) {
  if (!b || b.isEmpty()) return;
  const c = b.getCenter(new THREE.Vector3()), s = Math.max(1, b.getSize(new THREE.Vector3()).length());
  impostaModo('orbita');
  const vf = THREE.MathUtils.degToRad(camera.fov), hf = 2 * Math.atan(Math.tan(vf / 2) * camera.aspect);
  const d = Math.max((s / 2) / Math.sin(vf / 2) * 0.85, (s / 2) / Math.sin(hf / 2) * 0.95);          // distanza che fa entrare il modello anche in finestre strette
  camera.position.copy(c).add(new THREE.Vector3(0.55, 0.45, 0.7).normalize().multiplyScalar(d)); orbit.target.copy(c); orbit.update();
  inquadraturaAuto = auto;
}
$('b-adatta').onclick = adatta;
$('b-zoom-tot').onclick = () => { adattaTerreno(); inquadraBox(boxVisibile()); };
$('b-zoom-sel').onclick = () => {
  const els = selDi().length > 1 ? selDi() : isolato && isolato.size ? [...isolato] : selDi();
  if (!els.length) { hud('Zoom selezione: prima seleziona un elemento con un clic (o usa Isola).'); return; }
  const b = new THREE.Box3(); for (const e of els) e.mesh.forEach((m) => b.expandByObject(m));
  const s = b.getSize(new THREE.Vector3()); if (s.length() < 2) b.expandByScalar(1);
  inquadraBox(b);
};
let zoomFin = null; const rett = document.createElement('div'); rett.id = 'rett-zoom'; canvas.parentElement.append(rett);
function fineZoomFin() { zoomFin = null; rett.style.display = 'none'; $('b-zoom-fin').setAttribute('aria-pressed', 'false'); orbit.enabled = (modo === 'orbita' || modo === 'misura'); }
$('b-zoom-fin').onclick = () => {
  if (zoomFin) { fineZoomFin(); return; }
  if (modo !== 'orbita') impostaModo('orbita');
  zoomFin = { attivo: false }; orbit.enabled = false; $('b-zoom-fin').setAttribute('aria-pressed', 'true');
  hud('Zoom finestra: trascina un rettangolo sulla parte da ingrandire (Esc annulla).');
};
canvas.addEventListener('pointerdown', (e) => {
  if (!zoomFin) return; const r = canvas.getBoundingClientRect();
  zoomFin = { attivo: true, x0: e.clientX - r.left, y0: e.clientY - r.top, x1: e.clientX - r.left, y1: e.clientY - r.top };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (!zoomFin || !zoomFin.attivo) return; const r = canvas.getBoundingClientRect();
  zoomFin.x1 = e.clientX - r.left; zoomFin.y1 = e.clientY - r.top;
  Object.assign(rett.style, { display: 'block', left: (canvas.offsetLeft + Math.min(zoomFin.x0, zoomFin.x1)) + 'px', top: (canvas.offsetTop + Math.min(zoomFin.y0, zoomFin.y1)) + 'px',
    width: Math.abs(zoomFin.x1 - zoomFin.x0) + 'px', height: Math.abs(zoomFin.y1 - zoomFin.y0) + 'px' });
});
canvas.addEventListener('pointerup', () => {
  if (!zoomFin || !zoomFin.attivo) return;
  const z = zoomFin, W = canvas.clientWidth, H = canvas.clientHeight, w = Math.abs(z.x1 - z.x0), h = Math.abs(z.y1 - z.y0);
  fineZoomFin(); if (w < 8 || h < 8) { hud('Zoom finestra: rettangolo troppo piccolo.'); return; }
  const cx = (z.x0 + z.x1) / 2, cy = (z.y0 + z.y1) / 2;
  ray.setFromCamera(new THREE.Vector2(cx / W * 2 - 1, -(cy / H) * 2 + 1), camera); ray.far = Infinity;
  const hit = ray.intersectObjects(visibili(), false)[0];
  const dist = hit ? hit.distance : camera.position.distanceTo(orbit.target);
  const P = hit ? hit.point : ray.ray.at(dist, new THREE.Vector3());
  const nuova = Math.max(0.5, dist * Math.max(w / W, h / H) * 1.2);
  camera.position.copy(P).addScaledVector(ray.ray.direction, -nuova); orbit.target.copy(P); orbit.update(); inquadraturaAuto = false;
  hud('Zoom finestra fatto. ⛶ Inquadra (Z) o ⊞ Tutto (Maiusc+Z) per tornare alla vista d\'insieme.');
});
addEventListener('keydown', (e) => {
  if (/INPUT|TEXTAREA|SELECT/.test(e.target?.tagName || '')) return;
  if (e.code === 'Escape' && zoomFin) fineZoomFin();
  if (e.code === 'KeyZ' && !e.ctrlKey && !e.metaKey) (e.shiftKey ? $('b-zoom-tot') : $('b-adatta')).click();
});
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
$('viste').onchange = (ev) => { inquadraturaAuto = false;
  const v = ev.target.value; if (!v) return;
  if (v.startsWith('L:')) {
    const l = locali[+v.slice(2)]; const c = l.box.getCenter(new THREE.Vector3()); const s = l.box.getSize(new THREE.Vector3());
    impostaModo(modo === 'vola' ? 'vola' : 'cammina', false);
    camera.position.set(c.x - (s.x > s.z ? s.x * 0.35 : 0), l.box.min.y + 1.6, c.z + (s.x > s.z ? 0 : s.z * 0.35));
    camera.lookAt(c.x + (s.x > s.z ? s.x : 0), l.box.min.y + 1.6, c.z - (s.x > s.z ? 0 : s.z));
    hud(`${l.nome}: clic sulla vista per ${modo === 'vola' ? 'volare' : 'camminare'} (${testoTasti}).`);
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
// 2.1 (14/12/2026): Cammina e Vola distinti. Vola = volo libero senza gravità né collisioni (attraversa pareti e solai, sale sopra
// l'edificio); Cammina = a piedi con gravità, si ferma contro pareti e impianti ma passa dalle porte, tasto C = collisioni sì/no.
// Partenza: dalla vista attuale, dal centro dell'edificio, da un locale (Punti di vista) o con un clic sul pavimento.
const PASSABILI = /^Ifc(Door|DoorStandardCase|Space|OpeningElement|VirtualElement|Annotation)$/i;
let sceltaPunto = false;
$('partenza').value = localStorage.getItem('pv-ifc-partenza') || 'vista';
$('partenza').onchange = () => localStorage.setItem('pv-ifc-partenza', $('partenza').value);
function pavimentoSotto(x, y, z, su = 0.5, giu = 8) {
  ray.set(new THREE.Vector3(x, y + su, z), new THREE.Vector3(0, -1, 0)); ray.far = su + giu;
  const h = ray.intersectObjects(visibili(), false).filter((i) => !PASSABILI.test(i.object.userData.el?.classe || ''));
  return h.length ? h[0].point.y : null;
}
function pavimentoInterno(pt) {        // sotto il punto guardato: il primo pavimento con un soffitto sopra (dentro un locale), se no il più basso
  ray.set(new THREE.Vector3(pt.x, pt.y + 0.3, pt.z), new THREE.Vector3(0, -1, 0)); ray.far = 60;
  const sotto = ray.intersectObjects(visibili(), false).filter((i) => !PASSABILI.test(i.object.userData.el?.classe || ''));
  const quote = []; for (const h of sotto) if (!quote.length || quote[quote.length - 1] - h.point.y > 0.5) quote.push(h.point.y);
  for (const y of quote) {
    ray.set(new THREE.Vector3(pt.x, y + 0.05, pt.z), new THREE.Vector3(0, 1, 0)); ray.far = 12;
    const su = ray.intersectObjects(visibili(), false).filter((i) => /^Ifc(Slab|Roof|Covering)/i.test(i.object.userData.el?.classe || '') && i.distance > 2.0);   // soffitto vero (non tubi o rack)
    if (su.length) return y;
  }
  return quote.length ? quote[quote.length - 1] : null;
}
function partenza(m) {
  if ($('partenza').value === 'centro') { entraDentro(); return; }
  if (m === 'vola') return;                     // Vola parte esattamente da dove si sta guardando (anche da fuori o dall'alto)
  // Cammina dalla vista attuale: si scende sul pavimento nel punto guardato al centro dello schermo
  ray.setFromCamera(new THREE.Vector2(0, 0), camera); ray.far = Infinity;
  let h = ray.intersectObjects(visibili(), false); if (piani.length) h = h.filter((i) => piani.every((p) => p.distanceToPoint(i.point) >= -1e-4));
  if (!h.length) { entraDentro(); return; }
  entraNelPunto(h[0].point);
}
function entraNelPunto(pt) {
  const d = new THREE.Vector3(); camera.getWorldDirection(d); d.y = 0; if (d.lengthSq() < 1e-6) d.set(0, 0, -1); d.normalize();
  const yP = pavimentoInterno(pt);
  const y = (yP ?? pt.y) + 1.6;
  camera.position.set(pt.x, y, pt.z); camera.lookAt(pt.x + d.x, y, pt.z + d.z);
}
$('b-punto').onclick = () => { sceltaPunto = true; if (modo !== 'orbita') impostaModo('orbita'); hud('Clic sul pavimento del locale in cui vuoi entrare (Esc per annullare).'); };
function impostaModo(m, blocca = true) {
  if (m !== 'orbita') inquadraturaAuto = false;
  const daFuori = !(modo === 'cammina' || modo === 'vola');
  modo = m;
  for (const k of ['orbita', 'cammina', 'vola', 'misura']) $('m-' + k).setAttribute('aria-pressed', String(k === m));
  orbit.enabled = (m === 'orbita' || m === 'misura');
  $('mirino').style.display = (m === 'cammina' || m === 'vola') ? 'block' : 'none';
  if (m === 'cammina' || m === 'vola') {
    if (statoDisc.ARC && statoDisc.ARC.alfa < 0.9 && !statoDisc.ARC.alfaOrbita) {   // dentro l'edificio: pareti e solai opachi
      statoDisc.ARC.alfaOrbita = statoDisc.ARC.alfa; statoDisc.ARC.alfa = 1; aggiornaPannelli(); applicaStili();
    }
    if (daFuori && blocca) partenza(m);          // 2.1: dalla vista attuale (default) o dal centro dell'edificio
    if (blocca && !TOCCO) { try { plc.lock(); } catch (e) { /* bloccato dal browser: si guarda trascinando */ } }
    $('pad').style.display = TOCCO ? 'grid' : 'none'; document.body.classList.toggle('pad-on', TOCCO);
    hud(`${m === 'cammina' ? 'Cammina (a piedi, le porte si attraversano, C = collisioni sì/no)' : 'Vola (volo libero: attraversa pareti e solai, E/Q sali/scendi)'}: ${TOCCO ? 'trascina con il dito per guardare, pulsanti a destra per muoverti' + (m === 'vola' ? ' (⤒ ⤓ sali/scendi)' : '') : testoTasti}.`);
  } else {
    if (plc.isLocked) plc.unlock();
    $('pad').style.display = 'none'; document.body.classList.remove('pad-on');
    if (statoDisc.ARC && statoDisc.ARC.alfaOrbita) { statoDisc.ARC.alfa = statoDisc.ARC.alfaOrbita; delete statoDisc.ARC.alfaOrbita; aggiornaPannelli(); applicaStili(); }
    if (m === 'orbita') { const d = new THREE.Vector3(); camera.getWorldDirection(d); orbit.target.copy(camera.position).addScaledVector(d, 10); orbit.update(); }
    hud(m === 'misura' ? 'Misura: clic su due punti del modello. La distanza appare qui e nel pannello.' : 'Orbita: sinistro ruota; destro, centrale o Maiusc+sinistro sposta (anche ✥ Sposta); rotella zoom; clic per selezionare.');
  }
  aiuto();
}
for (const k of ['orbita', 'cammina', 'vola', 'misura']) $('m-' + k).onclick = () => { impostaModo(k); impostaSposta(false); };
$('m-sposta').onclick = () => { const on = !spostaAttivo; if (modo !== 'orbita') impostaModo('orbita'); impostaSposta(on);
  hud(on ? 'Sposta: trascina con il tasto sinistro (o un dito) per spostare il modello; rotella zoom. Premi di nuovo ✥ Sposta o Orbita per ruotare.' : 'Orbita: sinistro ruota; destro, centrale o Maiusc+sinistro sposta; rotella zoom.'); };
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
  if (e.shiftKey || (e.buttons & 6)) {            // 1.9.1: Maiusc, destro o centrale = sposta la camera (di lato e in alto/basso)
    const dst = new THREE.Vector3().setFromMatrixColumn(camera.matrix, 0), su = new THREE.Vector3().setFromMatrixColumn(camera.matrix, 1);
    camera.position.addScaledVector(dst, -dx * 0.02).addScaledVector(su, modo === 'vola' ? dy * 0.02 : 0); return;
  }
  eul.setFromQuaternion(camera.quaternion); eul.y -= dx * 0.004; eul.x = Math.max(-1.5, Math.min(1.5, eul.x - dy * 0.004)); camera.quaternion.setFromEuler(eul);
});
canvas.addEventListener('pointerup', () => { trasc = null; }); canvas.addEventListener('pointercancel', () => { trasc = null; });
for (const b of document.querySelectorAll('#pad button')) {
  const k = b.dataset.k; const su = (e) => { e.preventDefault(); tasti[k] = false; };
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); tasti[k] = true; });
  b.addEventListener('pointerup', su); b.addEventListener('pointerleave', su); b.addEventListener('pointercancel', su);
}
function aiuto() {
  $('aiuto').innerHTML = `<div data-solo="it"><b>Orbita</b>: sinistro ruota; <b>sposta</b> con destro, centrale o <kbd>Maiusc</kbd>+sinistro (oppure ✥ Sposta); rotella zoom; su tablet due dita spostano e ingrandiscono.<br>
    <b>Cammina</b> (a piedi): occhi a 1,6 m dal pavimento, gravità (si sale e si scende con i solai), pareti e impianti fermano a 30 cm,
    <b>le porte si attraversano</b>; <kbd>C</kbd> spegne/accende le collisioni per passare un muro.<br>
    <b>Vola</b> (volo libero): niente gravità né collisioni, si attraversano pareti e solai; <kbd>E</kbd>/<kbd>Q</kbd> o <kbd>PagSu</kbd>/<kbd>PagGiù</kbd> sali/scendi,
    anche sopra l'edificio.<br>Comandi: <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> o frecce, mouse per guardare, <kbd>Maiusc</kbd> veloce, <kbd>Esc</kbd> esce.<br>
    <b>Partenza</b>: dalla vista attuale (Cammina scende sul pavimento al centro dello schermo, Vola parte da dove sei), dal centro
    dell'edificio, da un locale in «Punti di vista» o con 📍 e un clic sul pavimento.<br><b>Misura</b>: due clic sul modello.</div>
    <div data-solo="en"><b>Orbit</b>: left rotates; <b>pan</b> with right, middle or <kbd>Shift</kbd>+left (or ✥ Pan); wheel zooms; on tablets two fingers pan and zoom.<br>
    <b>Walk</b> (on foot): eyes 1.6 m above the floor, gravity (you go up and down with the slabs), walls and services stop you at 30 cm,
    <b>doors can be walked through</b>; <kbd>C</kbd> turns collisions off/on to pass a wall.<br>
    <b>Fly</b> (free flight): no gravity and no collisions, you pass through walls and slabs; <kbd>E</kbd>/<kbd>Q</kbd> or <kbd>PgUp</kbd>/<kbd>PgDn</kbd> up/down,
    also above the building.<br>Controls: <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> or arrows, mouse to look, <kbd>Shift</kbd> faster, <kbd>Esc</kbd> exits.<br>
    <b>Start</b>: from the current view (Walk drops onto the floor at the centre of the screen, Fly starts where you are), from the
    centre of the building, from a room in "Viewpoints" or with 📍 and a click on the floor.<br><b>Measure</b>: two clicks on the model.</div>`;
}
aiuto();
const tasti = {};
addEventListener('keydown', (e) => { if ((modo === 'cammina' || modo === 'vola') && /^(Arrow|Page)/.test(e.code)) e.preventDefault(); tasti[e.code] = true;
  if (e.code === 'Escape' && sceltaPunto) { sceltaPunto = false; hud('Scelta del punto annullata.'); }
  if (e.code === 'KeyC' && modo === 'cammina' && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName || '')) { const c = $('collisioni'); c.checked = !c.checked; hud(c.checked ? 'Collisioni attive: pareti e impianti fermano, le porte si attraversano.' : 'Collisioni disattivate: si attraversa tutto (C per riattivarle).'); } if (e.code === 'KeyF' && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName || '')) { const s = selDi(); if (s.length > 1) inquadraGruppo(s); else if (s.length) inquadraEl(s[0]); } });
addEventListener('keyup', (e) => { tasti[e.code] = false; });
$('vel').oninput = () => { $('vel-txt').textContent = (+$('vel').value).toFixed(1) + ' m/s'; }; $('vel').oninput();

const ray = new THREE.Raycaster();
function visibili() { return oggetti.filter((o) => o.visible && o.parent.visible && o.material.opacity > 0.15); }
function urta(pos, dir, dist) {
  ray.set(pos, dir); ray.far = dist; const h = ray.intersectObjects(visibili(), false).filter((i) => !PASSABILI.test(i.object.userData.el?.classe || ''));
  urtato = h[0]; return h.length > 0;
}
let urtato = null;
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
    if (modo === 'cammina' && $('collisioni').checked) {               // 2.1: Vola non ha collisioni
      for (const h of [0, -0.8, -1.3]) {                         // occhi, petto, ginocchia
        const p = camera.position.clone(); p.y += h;
        if (urta(p, mv, v + 0.3)) { passo.set(0, 0, 0); hud('Ostacolo: ' + (urtato?.object.userData.el?.nome || urtato?.object.userData.el?.classe || 'elemento') + ' (C per attraversare)'); break; }
      }
    }
    camera.position.add(passo);
  }
  if (modo === 'cammina' && (++contaPav % 2 === 0)) {          // gravità: occhi a 1,6 m sul pavimento sottostante
    ray.set(camera.position.clone().add(new THREE.Vector3(0, 0.5, 0)), new THREE.Vector3(0, -1, 0)); ray.far = 6;
    const h = ray.intersectObjects(visibili(), false).filter((i) => i.point.y < camera.position.y - 0.6 && !PASSABILI.test(i.object.userData.el?.classe || ''));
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
  if (piani.length) h = h.filter((i) => piani.every((p) => p.distanceToPoint(i.point) >= -1e-4));
  if (sceltaSup) { if (h.length && h[0].face) scegliSuperficie(h[0]); return; }
  if (sceltaPunto) { if (h.length) { sceltaPunto = false; entraNelPunto(h[0].point); impostaModo('cammina', false); hud('Sei nel punto scelto: clic sulla vista per il mouse-camera, W A S D per muoverti.'); } return; }
  if (modo === 'misura') { if (h.length) puntoMisura(h[0].point); return; }
  const el = h.length ? h[0].object.userData.el : null;
  if (e.ctrlKey || e.metaKey || selPiu) { if (el) alternaSel(el); return; }
  seleziona(el);
});
function seleziona(el) { selSet.clear(); if (el) selSet.add(el); selezionato = el; applicaStili(); mostraProps(el); }
function alternaSel(el) {              // Ctrl+clic: aggiunge o toglie
  if (!selSet.size && selezionato) selSet.add(selezionato);
  if (selSet.has(el)) { selSet.delete(el); if (selezionato === el) selezionato = [...selSet].pop() || null; } else { selSet.add(el); selezionato = el; }
  applicaStili(); mostraSel();
}
function mostraSel() { if (selSet.size > 1) mostraGruppo(); else mostraProps(selezionato); }
let selPiu = false;
window.PVSEL = { selSet, selDi, get sel() { return selezionato; } };
$('b-sel-piu').onclick = () => { selPiu = !selPiu; $('b-sel-piu').setAttribute('aria-pressed', String(selPiu)); hud(selPiu ? 'Ogni clic aggiunge o toglie un elemento dalla selezione.' : 'Clic = seleziona un solo elemento (Ctrl+clic aggiunge).'); };
$('b-sel-no').onclick = () => seleziona(null);
document.addEventListener('keydown', (e) => { if (e.code === 'Escape' && !zoomFin && !selFin && !sceltaPunto && !sceltaSup && (selSet.size || selezionato) && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName || '')) seleziona(null); });
// selezione a finestra: da sinistra a destra = elementi tutti dentro; da destra a sinistra = anche quelli toccati (come nei CAD)
let selFin = null; const rettS = document.createElement('div'); rettS.id = 'rett-sel'; canvas.parentElement.append(rettS);
function fineSelFin() { selFin = null; rettS.style.display = 'none'; $('b-sel-fin').setAttribute('aria-pressed', 'false'); orbit.enabled = (modo === 'orbita' || modo === 'misura'); }
$('b-sel-fin').onclick = () => {
  if (selFin) { fineSelFin(); return; }
  if (zoomFin) fineZoomFin();
  if (modo !== 'orbita') impostaModo('orbita');
  selFin = { attivo: false }; orbit.enabled = false; $('b-sel-fin').setAttribute('aria-pressed', 'true');
  hud('Seleziona a finestra: trascina un rettangolo. Verso destra = solo elementi tutti dentro; verso sinistra = anche quelli toccati. Ctrl = aggiunge. Esc annulla.');
};
canvas.addEventListener('pointerdown', (e) => {
  if (!selFin) return; const r = canvas.getBoundingClientRect();
  selFin = { attivo: true, x0: e.clientX - r.left, y0: e.clientY - r.top, x1: e.clientX - r.left, y1: e.clientY - r.top, piu: e.ctrlKey || e.metaKey || selPiu };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (!selFin || !selFin.attivo) return; const r = canvas.getBoundingClientRect();
  selFin.x1 = e.clientX - r.left; selFin.y1 = e.clientY - r.top;
  rettS.classList.toggle('cross', selFin.x1 < selFin.x0);
  Object.assign(rettS.style, { display: 'block', left: (canvas.offsetLeft + Math.min(selFin.x0, selFin.x1)) + 'px', top: (canvas.offsetTop + Math.min(selFin.y0, selFin.y1)) + 'px',
    width: Math.abs(selFin.x1 - selFin.x0) + 'px', height: Math.abs(selFin.y1 - selFin.y0) + 'px' });
});
canvas.addEventListener('pointerup', (e) => {
  if (!selFin || !selFin.attivo) return;
  const z = selFin, W = canvas.clientWidth, H = canvas.clientHeight;
  fineSelFin(); if (Math.abs(z.x1 - z.x0) < 6 || Math.abs(z.y1 - z.y0) < 6) { hud('Seleziona a finestra: rettangolo troppo piccolo.'); return; }
  const xa = Math.min(z.x0, z.x1), xb = Math.max(z.x0, z.x1), ya = Math.min(z.y0, z.y1), yb = Math.max(z.y0, z.y1), cross = z.x1 < z.x0;
  const dentro = (v) => { v.project(camera); if (v.z > 1 || v.z < -1) return null; const x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * H; return x >= xa && x <= xb && y >= ya && y <= yb; };
  const presi = [];
  for (const el of tuttiEl()) {
    if (!el.mesh.some((m) => m.visible && m.parent.visible)) continue;
    const b = boxDi(el); if (b.isEmpty()) continue;
    const ang = []; for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const w of [b.min.z, b.max.z]) ang.push(dentro(new THREE.Vector3(x, y, w)));
    const c = dentro(b.getCenter(new THREE.Vector3()));
    if (cross ? (c || ang.some(Boolean)) : ang.every((q) => q === true)) presi.push(el);
  }
  if (!z.piu) selSet.clear(); else if (!selSet.size && selezionato) selSet.add(selezionato);
  for (const el of presi) selSet.add(el);
  selezionato = presi[presi.length - 1] || selezionato; applicaStili(); mostraSel();
  hud(`${presi.length} elementi presi (${cross ? 'intersezione' : 'finestra'}); selezionati in tutto: ${selSet.size}.`);
});
document.addEventListener('keydown', (e) => { if (e.code === 'Escape' && selFin) fineSelFin(); });
function mostraGruppo() {                 // proprietà di un gruppo: conteggi, ingombro totale, elenco cliccabile
  const els = [...selSet], b = new THREE.Box3(); els.forEach((e) => e.mesh.forEach((m) => b.expandByObject(m)));
  const f = (x) => x.toFixed(2).replace('.', ','), conta = (k) => { const m = new Map(); for (const e of els) m.set(k(e), (m.get(k(e)) || 0) + 1); return [...m].sort((a, b) => b[1] - a[1]); };
  const esc = (s) => String(s ?? '').replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
  let h = `<table><tr><td>Selezionati</td><td><b>${els.length}</b> elementi</td></tr>`;
  h += `<tr><td>Ingombro x · y · z</td><td>${f(b.max.x - b.min.x)} × ${f(b.max.z - b.min.z)} × ${f(b.max.y - b.min.y)} m</td></tr><tr><td>Quote z min / max</td><td>${f(b.min.y)} / ${f(b.max.y)} m</td></tr>`;
  h += '<tr class="ps"><td colspan="2">Per disciplina</td></tr>' + conta((e) => e.disc).map(([k, v]) => `<tr><td>${esc(k)}</td><td>${v}</td></tr>`).join('');
  h += '<tr class="ps"><td colspan="2">Per classe</td></tr>' + conta((e) => e.classe).map(([k, v]) => `<tr><td>${esc(k)}</td><td>${v}</td></tr>`).join('');
  h += '<tr class="ps"><td colspan="2">Elementi (clic = proprietà)</td></tr>' + els.slice(0, 200).map((e, i) => `<tr><td>${esc(e.classe.replace(/^Ifc/, ''))}</td><td class="sel-l" data-i="${i}">${esc(e.nome || e.classe)}</td></tr>`).join('');
  if (els.length > 200) h += `<tr><td colspan="2">… e altri ${els.length - 200}</td></tr>`;
  const p = $('props'); p.innerHTML = h + '</table><div class="nota" style="margin-top:4px">Nascondi, Isola, Trasparente e Zoom selezione valgono per tutto il gruppo. <kbd>F</kbd>: inquadra il gruppo.</div>';
  p.querySelectorAll('.sel-l').forEach((td) => { td.onclick = () => { const el = els[+td.dataset.i]; selezionato = el; applicaStili(); mostraProps(el).then(() => { const n = document.createElement('div'); n.className = 'btns'; const bt = document.createElement('button'); bt.textContent = `← Gruppo (${selSet.size})`; bt.onclick = mostraGruppo; n.append(bt); p.prepend(n); }); }; });
}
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
function inquadraGruppo(els) { const b = new THREE.Box3(); for (const e of els) e.mesh.forEach((m) => b.expandByObject(m)); if (b.getSize(new THREE.Vector3()).length() < 2) b.expandByScalar(1); impostaModo('orbita'); inquadraBox(b); }
$('b-nascondi').onclick = () => { const els = selDi(); if (!els.length) { hud('Prima seleziona uno o più elementi.'); return; } els.forEach((e) => nascosti.add(e)); seleziona(null); };
$('b-isola').onclick = () => { const els = selDi(); if (!els.length) { hud('Prima seleziona uno o più elementi.'); return; } isolato = new Set(els); applicaStili(); els.length > 1 ? inquadraGruppo(els) : inquadraEl(els[0]); };
$('b-trasp').onclick = () => { const els = selDi(); if (!els.length) { hud('Prima seleziona uno o più elementi.'); return; } const tutti = els.every((e) => trasparenti.has(e)); els.forEach((e) => tutti ? trasparenti.delete(e) : trasparenti.add(e)); applicaStili(); };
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
// 1.9.1 (14/12/2026): vista esplosa per piano, per ambienti (locali IfcSpace con il loro contenuto, allontanati in pianta
// dal centro dell'edificio, copertura sollevata, volumi dei locali colorati) o per disciplina (una sopra l'altra).
let modoEsploso = 'piano', gruppoLocali = null, assegnati = false;
function azzeraPosizioni() { for (const o of oggetti) o.position.set(0, 0, 0); }
function assegnaLocali() {          // elemento -> locale che ne contiene il centro (il più piccolo); calcolato una volta
  azzeraPosizioni(); scene.updateMatrixWorld(true);
  const L = locali.map((l, i) => ({ i, b: l.box.clone().expandByScalar(0.15), v: l.box.getSize(new THREE.Vector3()).toArray().reduce((a, b) => a * b, 1) })).sort((a, b) => a.v - b.v);
  let top = -Infinity; for (const l of locali) top = Math.max(top, l.box.max.y);
  for (const e of tuttiEl()) {
    const b = new THREE.Box3(); e.mesh.forEach((m) => b.expandByObject(m)); if (b.isEmpty()) continue;
    const c = b.getCenter(new THREE.Vector3()); const s = b.getSize(new THREE.Vector3());
    const hit = L.find((l) => l.b.containsPoint(c) && s.x < l.b.max.x - l.b.min.x + 0.5 && s.z < l.b.max.z - l.b.min.z + 0.5);
    e.L = hit ? hit.i : -1; e.alto = !hit && c.y > top - 0.3;
  }
  assegnati = true;
}
function volumiLocali(on) {
  if (on && !gruppoLocali && locali.length) {
    gruppoLocali = new THREE.Group();
    locali.forEach((l, i) => {
      const s = l.box.getSize(new THREE.Vector3()), c = l.box.getCenter(new THREE.Vector3());
      const col = new THREE.Color().setHSL((i * 0.137) % 1, 0.55, 0.55);
      const m = new THREE.Mesh(new THREE.BoxGeometry(s.x, s.y, s.z), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.16, depthWrite: false }));
      m.position.copy(c); m.userData.c = c.clone(); m.userData.i = i; m.renderOrder = 5;
      const sp = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), new THREE.LineBasicMaterial({ color: col })); m.add(sp);
      gruppoLocali.add(m);
    });
    scene.add(gruppoLocali);
  }
  if (gruppoLocali) gruppoLocali.visible = !!on;
}
function applicaEsploso() {
  azzeraPosizioni();
  if (modoEsploso === 'piano') {
    PIANI.forEach((p, i) => { for (const e of p.el) for (const me of e.mesh) me.position.y = i * esploso; });
  } else if (modoEsploso === 'disciplina') {
    const ord = Object.keys(statoDisc); const k = (d) => Math.max(0, ord.indexOf(d));
    for (const e of tuttiEl()) for (const me of e.mesh) me.position.y = k(e.disc) * esploso;
  } else if (modoEsploso === 'ambienti') {
    if (!locali.length) { hud('Il modello non contiene locali (IfcSpace): esploso per ambienti non disponibile.'); }
    else {
      if (!assegnati) assegnaLocali();
      const cb = new THREE.Box3(); for (const l of locali) cb.union(l.box); const C = cb.getCenter(new THREE.Vector3());
      const k = esploso / 6;                       // cursore 0-12 -> distanze dal centro moltiplicate fino a 3 volte
      const off = locali.map((l) => { const c = l.box.getCenter(new THREE.Vector3()); return new THREE.Vector3((c.x - C.x) * k, 0, (c.z - C.z) * k); });
      for (const e of tuttiEl()) {
        const v = e.L >= 0 ? off[e.L] : e.alto ? new THREE.Vector3(0, esploso * 1.5, 0) : null;
        if (v) for (const me of e.mesh) me.position.copy(v);
      }
      volumiLocali(esploso > 0);
      if (gruppoLocali) for (const m of gruppoLocali.children) m.position.copy(m.userData.c).add(off[m.userData.i]);
    }
  }
  if (modoEsploso !== 'ambienti' || !esploso) volumiLocali(false);
}
$('esploso-modo').onchange = (e) => { modoEsploso = e.target.value; applicaEsploso();
  hud(modoEsploso === 'ambienti' ? 'Esploso per ambienti: i locali e il loro contenuto si allontanano dal centro, la copertura si alza; muovi il cursore «Vista esplosa».'
    : modoEsploso === 'disciplina' ? 'Esploso per disciplina: ogni disciplina (ARC, HVAC, H2…) su un livello; muovi il cursore «Vista esplosa».' : 'Esploso per piano: i piani si distanziano in verticale.'); };
function aggiornaPiani() {
  const box = $('piani'); if (!box) return;
  box.innerHTML = '';
  if (!PIANI.length) { box.innerHTML = '<span class="nota">Il modello non contiene piani (IfcBuildingStorey). Usare la Sezione orizzontale o l\'esploso per ambienti o per disciplina.</span>'; $('piani-cmd').style.display = modelli.length ? '' : 'none'; return; }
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
  // 1.9: il cursore copre la parte principale del modello (esclusi elementi lontani, es. reti esterne di centinaia di metri)
  const asse = $('sez-asse').value, b = boxNucleo();
  if (asse === 'sup' && !supSez) { sceltaSup = true; piani.length = 0; U_TAGLIO.value = 0; $('sez-txt').textContent = 'Clic su una parete, un solaio o un elemento: il piano di sezione sarà parallelo a quella faccia.'; hud('Sezione su superficie: clic su una faccia del modello (Esc per annullare).'); $('sez-un').style.display = 'none'; $('sez-box').style.display = 'none'; for (const o of oggetti) o.material.needsUpdate = true; return; }
  $('sez-box').style.display = asse === 'box' ? '' : 'none'; $('sez-un').style.display = (asse === 'off' || asse === 'box') ? 'none' : '';
  if (asse === 'off' || b.isEmpty()) { piani.length = 0; $('sez-txt').textContent = ''; }
  else if (asse === 'box') {
    const v = (id) => +$(id).value, L = (a0, a1, t) => a0 + t * (a1 - a0);
    const x1 = L(b.min.x, b.max.x, v('bx1')), x2 = L(b.min.x, b.max.x, v('bx2')), y1 = L(b.min.y, b.max.y, v('bz1')), y2 = L(b.min.y, b.max.y, v('bz2'));
    const z1 = L(b.min.z, b.max.z, 1 - v('by2')), z2 = L(b.min.z, b.max.z, 1 - v('by1'));
    const def = [[1, 0, 0, -Math.min(x1, x2)], [-1, 0, 0, Math.max(x1, x2)], [0, 1, 0, -Math.min(y1, y2)], [0, -1, 0, Math.max(y1, y2)], [0, 0, 1, -Math.min(z1, z2)], [0, 0, -1, Math.max(z1, z2)]];
    def.forEach((d, k) => { pianiBox[k].normal.set(d[0], d[1], d[2]); pianiBox[k].constant = d[3]; });
    piani.length = 0; piani.push(...pianiBox);
    $('sez-txt').textContent = `Box: x ${Math.min(x1, x2).toFixed(1)}…${Math.max(x1, x2).toFixed(1)} · y ${(-Math.max(z1, z2)).toFixed(1)}…${(-Math.min(z1, z2)).toFixed(1)} · z ${Math.min(y1, y2).toFixed(2)}…${Math.max(y1, y2).toFixed(2)} m`.replace(/\./g, ',');
  } else {
    const t = +$('sez-val').value, inv = $('sez-inv').getAttribute('aria-pressed') === 'true' ? -1 : 1;
    let n, d, txt;
    if (asse === 'z') { const y = b.min.y + t * (b.max.y - b.min.y); n = new THREE.Vector3(0, -1, 0); d = y; txt = `quota z = ${y.toFixed(2)} m`; }
    else if (asse === 'x') { const x = b.min.x + t * (b.max.x - b.min.x); n = new THREE.Vector3(-1, 0, 0); d = x; txt = `x = ${x.toFixed(2)} m`; }
    else if (asse === 'sup') {   // 2.2: piano parallelo alla faccia cliccata; il cursore lo sposta di ±metà del modello
      const L = b.getSize(new THREE.Vector3()).length() / 2, off = (t - 0.5) * 2 * L;
      n = supSez.n.clone().negate(); const P = supSez.p.clone().addScaledVector(supSez.n, -off); d = -n.dot(P);
      txt = `parallelo alla faccia scelta, spostato di ${off.toFixed(2)} m`;
    }
    else { const z = b.min.z + t * (b.max.z - b.min.z); n = new THREE.Vector3(0, 0, 1); d = -z; txt = `y = ${(-z).toFixed(2)} m`; }
    sezione.normal.copy(n).multiplyScalar(inv); sezione.constant = d * inv;
    piani.length = 0; piani.push(sezione); $('sez-txt').textContent = 'Piano di sezione: ' + txt.replace('.', ',');
  }
  U_TAGLIO.value = piani.length && campitura ? 1 : 0;
  sole.castShadow = reale && !piani.length;   // con la sezione attiva niente ombre (le parti tagliate le proietterebbero ancora)
  for (const o of oggetti) o.material.needsUpdate = true;
}
let sceltaSup = false, supSez = null;
$('sez-asse').onchange = () => { if ($('sez-asse').value === 'sup') { supSez = null; $('sez-val').value = 0.5; } else sceltaSup = false; aggiornaSezione(); };
function scegliSuperficie(hit) {
  const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
  if (n.dot(camera.position.clone().sub(hit.point)) < 0) n.negate();
  supSez = { n, p: hit.point.clone() }; sceltaSup = false; $('sez-val').value = 0.5; aggiornaSezione();
  hud('Piano di sezione sulla faccia scelta: sposta il cursore per avanzare nel modello, «Inverti» per tenere l\'altra parte.');
}
function apriSezione() { $('b-sez').click(); }
addEventListener('keydown', (e) => { if (e.code === 'KeyX' && !e.ctrlKey && !e.metaKey && !(e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName))) apriSezione();
  if (e.code === 'Escape' && sceltaSup) { sceltaSup = false; $('sez-asse').value = 'off'; aggiornaSezione(); hud('Sezione su superficie annullata.'); } }); $('sez-val').oninput = aggiornaSezione;
for (const id of ['bx1', 'bx2', 'by1', 'by2', 'bz1', 'bz2']) $(id).oninput = aggiornaSezione;
$('sez-inv').onclick = (e) => { const b = e.currentTarget; b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')); aggiornaSezione(); };
$('sez-camp').onchange = (e) => { campitura = e.target.checked; aggiornaSezione(); };
// 2.3: ✂ Sezione è un interruttore: acceso = pannello + taglio, spento = niente taglio (prima il taglio restava attivo)
$('b-sez').onclick = () => { if (plc.isLocked) plc.unlock(); const p = $('pan-sez'), ap = p.style.display === 'none';
  p.style.display = ap ? '' : 'none'; $('b-sez').setAttribute('aria-pressed', String(ap));
  if (ap) { if ($('sez-asse').value === 'off') { $('sez-asse').value = 'z'; $('sez-val').value = 0.5; } aggiornaSezione(); aggiornaTipiSez(); }
  else { sceltaSup = false; $('sez-asse').value = 'off'; aggiornaSezione(); hud('Sezione tolta: modello intero.'); } };
function aggiornaTipiSez() { for (const b of document.querySelectorAll('#sez-tipi button')) b.setAttribute('aria-pressed', String(b.dataset.t === $('sez-asse').value)); }
for (const b of document.querySelectorAll('#sez-tipi button')) b.onclick = () => {
  $('sez-asse').value = b.dataset.t; $('sez-asse').onchange(); aggiornaTipiSez();
  if (b.dataset.t === 'off') { $('b-sez').click(); } };
$('sez-asse').addEventListener('change', aggiornaTipiSez);
$('qualita').onchange = (e) => impostaQualita(e.target.value);
if (qualita !== 'base') caricaFX();
$('m-reale').setAttribute('aria-pressed', String(reale));
$('m-reale').onclick = () => { reale = !reale; try { localStorage.setItem('pv-ifc-reale', reale ? '1' : '0'); } catch (e) { /* */ }
  $('m-reale').setAttribute('aria-pressed', String(reale)); impostaLuci(); applicaStili(); };
impostaLuci();

// ---------------------------------------------------------------- ciclo
function disegna() { if (usaFX()) composer.render(); else renderer.render(scene, camera); }
function hud(t) { $('hud').textContent = t; $('hud').dataset.msg = t; tHud = performance.now(); }
let tHud = 0;
function ciclo(t) {
  const dt = Math.min(0.1, (t - tPrec) / 1000); tPrec = t;
  muovi(dt); if (orbit.enabled) orbit.update();
  if (plc.isLocked && $('hud').dataset.pos && performance.now() - tHud > 2500) $('hud').textContent = `${modo === 'cammina' ? 'Cammina' : 'Vola'} · ${$('hud').dataset.pos} · Esc per uscire`;
  if ((modo === 'cammina' || modo === 'vola') && reale && (!centroOmbre || centroOmbre.distanceTo(camera.position) > 6)) adattaOmbre(true);
  else if (!(modo === 'cammina' || modo === 'vola') && centroOmbre) adattaOmbre(false);
  if (!pausaDisegno) disegna(); requestAnimationFrame(ciclo);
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
  renderer.setPixelRatio(pr * k); ridimensiona(); disegna();
  const url = canvas.toDataURL('image/png');
  scene.background = bg; griglia.visible = gv; terreno.visible = tv; renderer.setPixelRatio(pr); ridimensiona(); disegna();
  return url;
};
window.stampa = () => {
  const img = window.immagineStampa(2); const w = window.open('', '_blank');
  const titolo = modelli.map((m) => m.nome).join(', ');
  w.document.write(`<!DOCTYPE html><title>${titolo}</title><style>@page{size:landscape;margin:8mm}body{margin:0;font:11px system-ui}img{width:100%;max-height:95vh;object-fit:contain}</style><img src="${img}"><div>${titolo} — vista corrente — ${new Date().toLocaleString('it-IT')}</div>`);
  w.document.close(); w.onload = () => { w.focus(); w.print(); };
};
window.salvaPNG = () => { disegna(); const a = document.createElement('a'); a.href = canvas.toDataURL('image/png'); a.download = (modelli[0]?.nome || 'vista').replace(/\.ifc$/i, '') + '.png'; a.click(); };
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
window.PVNAV = { pavimentoInterno, PASSABILI, get modo() { return modo; } };   // verifiche dalla console
window.PVFX = { get composer() { return composer; }, get ao() { return passoAO; }, renderer, scene, sole, THREE, configuraFX, adattaOmbre };   // verifiche dalla console

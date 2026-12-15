// Project Viewer – visualizzatore GIS
// gis.js 1.0 – 15/12/2026
// Shapefile (SHP + DBF + PRJ + CPG accanto), GeoJSON, KML/KMZ, GPX, GeoTIFF (geotiff.js), proiezioni con proj4.
// Tutto in locale: nessuna mappa di sfondo da internet. Dati geografici (lon/lat) mostrati in proiezione Mercatore.
'use strict';
const $ = (id) => document.getElementById(id);
const q = new URLSearchParams(location.search);
const rel = q.get('f') || '';
const url = q.get('u') || ('/file/' + rel.split('/').map(encodeURIComponent).join('/'));
const nome = q.get('n') || rel.split('/').pop() || 'mappa';
const est = (q.get('e') || nome.split('.').pop() || '').toLowerCase();
const dirUrl = rel && !q.get('u') ? '/file/' + rel.split('/').slice(0, -1).map(encodeURIComponent).join('/') + (rel.includes('/') ? '/' : '') : '';
const nf = (n, d = 2) => n.toLocaleString('it-IT', { minimumFractionDigits: d, maximumFractionDigits: d });
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
$('titolo').textContent = nome; document.title = nome + ' · Project Viewer';
const stato = (t, err = false) => { const s = $('stato'); s.style.display = t ? 'flex' : 'none'; s.textContent = t || ''; s.classList.toggle('errore', err); };
const altezzaBarra = () => document.documentElement.style.setProperty('--alto', $('barra').offsetHeight + 'px');
new ResizeObserver(altezzaBarra).observe($('barra')); altezzaBarra();
const PAL = ['#1f77b4', '#d62728', '#2ca02c', '#ff7f0e', '#9467bd', '#8c564b', '#e377c2', '#17becf', '#bcbd22', '#7f7f7f', '#393b79', '#e7ba52'];

// ---------------------------------------------------------------- sistemi di riferimento
const P4 = window.proj4;
// definizioni EPSG frequenti in Italia e in Europa (proj4 conosce solo 4326/3857/4269)
(function definizioni() {
  for (let z = 1; z <= 60; z++) {
    P4.defs('EPSG:' + (32600 + z), `+proj=utm +zone=${z} +datum=WGS84 +units=m +no_defs`);
    P4.defs('EPSG:' + (32700 + z), `+proj=utm +zone=${z} +south +datum=WGS84 +units=m +no_defs`);
    if (z >= 28 && z <= 38) P4.defs('EPSG:' + (25800 + z), `+proj=utm +zone=${z} +ellps=GRS80 +towgs84=0,0,0,0,0,0,0 +units=m +no_defs`);
    if (z >= 28 && z <= 38) P4.defs('EPSG:' + (23000 + z), `+proj=utm +zone=${z} +ellps=intl +towgs84=-87,-98,-121,0,0,0,0 +units=m +no_defs`);
  }
  P4.defs('EPSG:3003', '+proj=tmerc +lat_0=0 +lon_0=9 +k=0.9996 +x_0=1500000 +y_0=0 +ellps=intl +towgs84=-104.1,-49.1,-9.9,0.971,-2.917,0.714,-11.68 +units=m +no_defs');
  P4.defs('EPSG:3004', '+proj=tmerc +lat_0=0 +lon_0=15 +k=0.9996 +x_0=2520000 +y_0=0 +ellps=intl +towgs84=-104.1,-49.1,-9.9,0.971,-2.917,0.714,-11.68 +units=m +no_defs');
  P4.defs('EPSG:6706', '+proj=longlat +ellps=GRS80 +no_defs');
  for (const [c, z] of [[6707, 32], [6708, 33], [6709, 34]]) P4.defs('EPSG:' + c, `+proj=utm +zone=${z} +ellps=GRS80 +units=m +no_defs`);
  P4.defs('EPSG:4258', '+proj=longlat +ellps=GRS80 +no_defs');
  P4.defs('EPSG:7791', '+proj=utm +zone=32 +ellps=GRS80 +units=m +no_defs');
  P4.defs('EPSG:7792', '+proj=utm +zone=33 +ellps=GRS80 +units=m +no_defs');
  P4.defs('EPSG:7793', '+proj=utm +zone=34 +ellps=GRS80 +units=m +no_defs');
  P4.defs('EPSG:6875', '+proj=tmerc +lat_0=0 +lon_0=12 +k=0.9985 +x_0=7000000 +y_0=0 +ellps=GRS80 +units=m +no_defs');
  P4.defs('EPSG:3035', '+proj=laea +lat_0=52 +lon_0=10 +x_0=4321000 +y_0=3210000 +ellps=GRS80 +units=m +no_defs');
})();
const R = 6378137;
const merc = (lon, lat) => [lon * Math.PI / 180 * R, Math.log(Math.tan(Math.PI / 4 + Math.max(-85, Math.min(85, lat)) * Math.PI / 360)) * R];
const imerc = (x, y) => [x / R * 180 / Math.PI, (2 * Math.atan(Math.exp(y / R)) - Math.PI / 2) * 180 / Math.PI];
// SR del file: { geo: true } = lon/lat (mostrato in Mercatore); oppure { def, nome } proiettato (mostrato com'è)
let SR = null;                                    // riferimento della vista (= quello del primo file)
let SRF = { geo: true, nome: 'WGS84 (lon/lat)' };   // riferimento del file che si sta leggendo
function srDaDef(def, nomeSR) {
  try {
    const p = P4(def), u = p.oProj || {};
    const geo = (u.projName || '').includes('longlat') || u.units === 'degrees' || /^\s*GEOGCS/i.test(def);
    return geo ? { geo: true, nome: nomeSR || 'geografico (lon/lat)' } : { def, conv: P4(def, 'WGS84'), nome: nomeSR || (def.match(/^\s*PROJCS\["([^"]+)"/i)?.[1] || def.slice(0, 60)) };
  } catch (e) { return { ignoto: true, nome: (nomeSR || 'sconosciuto') + ' (non riconosciuto: coordinate mostrate come sono)' }; }
}
function aMondo(x, y) {
  if (!SR || SRF === SR || (SRF.geo && SR.geo) || SRF.ignoto || SR.ignoto) return (SRF.geo ? merc(x, y) : [x, y]);
  let ll = [x, y];                                    // strato aggiunto in un altro riferimento: passa da lon/lat
  if (!SRF.geo) { try { ll = SRF.conv.forward([x, y]); } catch (e) { return [NaN, NaN]; } }
  if (SR.geo) return merc(ll[0], ll[1]);
  try { return SR.conv.inverse(ll); } catch (e) { return [NaN, NaN]; }
}
const lonlat = (wx, wy) => { if (SR.geo) return imerc(wx, wy); if (SR.conv) { try { return SR.conv.forward([wx, wy]); } catch (e) { return null; } } return null; };
const nativo = (wx, wy) => (SR.geo ? imerc(wx, wy) : [wx, wy]);

// ---------------------------------------------------------------- lettura dei formati
const strati = [];          // { nome, feats: [{ t:'P'|'L'|'A', parti:[Float64Array], props, bb:[x0,y0,x1,y1] }], vis, col, raster? }
const nuovoStrato = (n) => { const s = { nome: n, feats: [], vis: true, col: PAL[strati.length % PAL.length] }; strati.push(s); return s; };
function aggiungi(s, t, partiNative, props) {
  const parti = [], bb = [Infinity, Infinity, -Infinity, -Infinity];
  for (const pn of partiNative) {
    const a = new Float64Array(pn.length);
    for (let i = 0; i < pn.length; i += 2) {
      const [x, y] = aMondo(pn[i], pn[i + 1]); a[i] = x; a[i + 1] = y;
      if (x < bb[0]) bb[0] = x; if (y < bb[1]) bb[1] = y; if (x > bb[2]) bb[2] = x; if (y > bb[3]) bb[3] = y;
    }
    if (a.length) parti.push(a);
  }
  if (parti.length && Number.isFinite(bb[0])) s.feats.push({ t, parti, props: props || {}, bb });
}
async function scarica(u) { const r = await fetch(u); if (!r.ok) throw new Error('File non leggibile (' + r.status + ')'); return r; }
async function fratello(F, estensioni) {         // file accanto con lo stesso nome (shapefile: dbf, prj, cpg)
  if (!F.dirUrl) return null;
  const base = F.nome.replace(/\.[^.]+$/, ''), elenco = window.parent?.PV_FILES;
  for (const e of estensioni) {
    const relF = (F.dir ? F.dir + '/' : '') + base + '.' + e;
    if (elenco && !elenco.some((x) => x.rel === relF)) continue;
    const r = await fetch(F.dirUrl + encodeURIComponent(base + '.' + e)).catch(() => null);
    if (r && r.ok) return r;
  }
  return null;
}
// GeoJSON
function leggiGeoJSON(j, s) {
  const crs = j.crs?.properties?.name || '';
  const m = crs.match(/EPSG:{1,2}(\d+)/i);
  if (m && !['4326', '4258', '6706', '4269', 'CRS84'].includes(m[1])) SRF = srDaDef('EPSG:' + m[1], 'EPSG:' + m[1]);
  const geom = (g, props) => {
    if (!g) return;
    const c = g.coordinates, fl = (arr) => arr.flatMap((p) => [p[0], p[1]]);
    switch (g.type) {
      case 'Point': aggiungi(s, 'P', [[c[0], c[1]]], props); break;
      case 'MultiPoint': aggiungi(s, 'P', c.map((p) => [p[0], p[1]]), props); break;
      case 'LineString': aggiungi(s, 'L', [fl(c)], props); break;
      case 'MultiLineString': aggiungi(s, 'L', c.map(fl), props); break;
      case 'Polygon': aggiungi(s, 'A', c.map(fl), props); break;
      case 'MultiPolygon': aggiungi(s, 'A', c.flatMap((pol) => pol.map(fl)), props); break;
      case 'GeometryCollection': for (const x of g.geometries || []) geom(x, props); break;
    }
  };
  if (j.type === 'FeatureCollection') for (const f of j.features || []) geom(f.geometry, f.properties);
  else if (j.type === 'Feature') geom(j.geometry, j.properties);
  else geom(j, {});
}

// Shapefile
function leggiDBF(buf, cod) {
  const dv = new DataView(buf), n = dv.getUint32(4, true), hl = dv.getUint16(8, true), rl = dv.getUint16(10, true);
  const campi = []; let off = 32, pos = 1;
  const dec = new TextDecoder(cod);
  while (off < hl - 1 && dv.getUint8(off) !== 0x0d) {
    const nm = new TextDecoder('latin1').decode(new Uint8Array(buf, off, 11)).replace(/\0.*$/, '').trim();
    campi.push({ nm, tipo: String.fromCharCode(dv.getUint8(off + 11)), len: dv.getUint8(off + 16), dec: dv.getUint8(off + 17), pos });
    pos += dv.getUint8(off + 16); off += 32;
  }
  const righe = [];
  for (let i = 0; i < n; i++) {
    const r0 = hl + i * rl; if (r0 + rl > buf.byteLength) break;
    const o = {};
    for (const c of campi) {
      let v = dec.decode(new Uint8Array(buf, r0 + c.pos, c.len)).trim();
      if ('NFO'.includes(c.tipo)) v = v === '' || /^\*+$/.test(v) ? null : Number(v);
      else if (c.tipo === 'L') v = /[YyTt]/.test(v) ? 'sì' : /[NnFf]/.test(v) ? 'no' : '';
      else if (c.tipo === 'D' && /^\d{8}$/.test(v)) v = `${v.slice(6, 8)}/${v.slice(4, 6)}/${v.slice(0, 4)}`;
      o[c.nm] = v;
    }
    righe.push(o);
  }
  return righe;
}
function leggiSHP(buf, s, attr) {
  const dv = new DataView(buf);
  if (dv.getInt32(0, false) !== 9994) throw new Error('Non è uno shapefile (.shp) valido');
  let off = 100, k = 0;
  while (off + 8 <= buf.byteLength) {
    const lenB = dv.getInt32(off + 4, false) * 2, c = off + 8; off = c + lenB;
    if (c + 4 > buf.byteLength) break;
    const t = dv.getInt32(c, true), props = attr?.[k++] || {};
    if (t === 0) continue;
    const base = t % 10;                         // 1 punto, 3 linea, 5 poligono, 8 multipunto (anche Z e M)
    if (base === 1) aggiungi(s, 'P', [[dv.getFloat64(c + 4, true), dv.getFloat64(c + 12, true)]], props);
    else if (base === 8) { const np = dv.getInt32(c + 36, true), pts = []; for (let i = 0; i < np; i++) pts.push([dv.getFloat64(c + 40 + 16 * i, true), dv.getFloat64(c + 48 + 16 * i, true)]); aggiungi(s, 'P', pts, props); }
    else if (base === 3 || base === 5) {
      const nParti = dv.getInt32(c + 36, true), nPunti = dv.getInt32(c + 40, true), p0 = c + 44 + 4 * nParti, parti = [];
      for (let i = 0; i < nParti; i++) {
        const a = dv.getInt32(c + 44 + 4 * i, true), b = i + 1 < nParti ? dv.getInt32(c + 48 + 4 * i, true) : nPunti, arr = [];
        for (let j = a; j < b; j++) arr.push(dv.getFloat64(p0 + 16 * j, true), dv.getFloat64(p0 + 16 * j + 8, true));
        parti.push(arr);
      }
      aggiungi(s, base === 3 ? 'L' : 'A', parti, props);
    }
  }
}

// KML / KMZ / GPX
function testo(e, n) { const x = e.getElementsByTagName(n)[0]; return x ? x.textContent.trim() : ''; }
const coordKML = (t) => t.trim().split(/\s+/).flatMap((c) => { const [x, y] = c.split(','); return [parseFloat(x), parseFloat(y)]; }).filter(Number.isFinite);
function coloreKML(c) { if (!c || c.length < 8) return null; return `#${c.slice(6, 8)}${c.slice(4, 6)}${c.slice(2, 4)}`; }
function leggiKML(xml, s) {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const stili = {};
  for (const st of doc.getElementsByTagName('Style')) {
    const id = st.getAttribute('id'); if (!id) continue;
    stili['#' + id] = coloreKML(testo(st.getElementsByTagName('PolyStyle')[0] || st, 'color')) || coloreKML(testo(st.getElementsByTagName('LineStyle')[0] || st, 'color'));
  }
  for (const sm of doc.getElementsByTagName('StyleMap')) {
    const id = sm.getAttribute('id'); const u = sm.getElementsByTagName('styleUrl')[0]?.textContent.trim();
    if (id && u) stili['#' + id] = stili[u];
  }
  for (const pm of doc.getElementsByTagName('Placemark')) {
    const props = {};
    const n = [...pm.children].find((c) => c.localName === 'name'); if (n) props.nome = n.textContent.trim();
    const d = [...pm.children].find((c) => c.localName === 'description');
    if (d) { const t = new DOMParser().parseFromString(d.textContent, 'text/html').body.textContent.replace(/\s+/g, ' ').trim(); if (t) props.descrizione = t.slice(0, 500); }
    for (const x of pm.getElementsByTagName('Data')) props[x.getAttribute('name')] = testo(x, 'value');
    for (const x of pm.getElementsByTagName('SimpleData')) props[x.getAttribute('name')] = x.textContent.trim();
    const cart = pm.parentElement?.localName === 'Folder' ? testo(pm.parentElement, 'name') : ''; if (cart) props.cartella = cart;
    const su = pm.getElementsByTagName('styleUrl')[0]?.textContent.trim(); if (su && stili[su]) props.__col = stili[su];
    for (const p of pm.getElementsByTagName('Point')) aggiungi(s, 'P', [coordKML(testo(p, 'coordinates'))], props);
    for (const l of pm.getElementsByTagName('LineString')) aggiungi(s, 'L', [coordKML(testo(l, 'coordinates'))], props);
    for (const pol of pm.getElementsByTagName('Polygon')) aggiungi(s, 'A', [...pol.getElementsByTagName('LinearRing')].map((r) => coordKML(testo(r, 'coordinates'))), props);
  }
}
function leggiGPX(xml, s) {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const pt = (e) => [parseFloat(e.getAttribute('lon')), parseFloat(e.getAttribute('lat'))];
  for (const w of doc.getElementsByTagName('wpt')) aggiungi(s, 'P', [pt(w)], { nome: testo(w, 'name'), quota: testo(w, 'ele'), ora: testo(w, 'time'), tipo: 'punto' });
  for (const t of doc.getElementsByTagName('trk')) aggiungi(s, 'L', [...t.getElementsByTagName('trkseg')].map((sg) => [...sg.getElementsByTagName('trkpt')].flatMap(pt)), { nome: testo(t, 'name'), tipo: 'traccia' });
  for (const r of doc.getElementsByTagName('rte')) aggiungi(s, 'L', [[...r.getElementsByTagName('rtept')].flatMap(pt)], { nome: testo(r, 'name'), tipo: 'percorso' });
}

// GeoTIFF
async function leggiGeoTIFF(buf, s) {
  const tiff = await GeoTIFF.fromArrayBuffer(buf), img = await tiff.getImage();
  const W = img.getWidth(), H = img.getHeight(), gk = img.getGeoKeys() || {};
  let bb; try { bb = img.getBoundingBox(); } catch (e) { throw new Error('Il TIFF non è georeferenziato (mancano i tag GeoTIFF)'); }
  const epsg = gk.ProjectedCSTypeGeoKey && gk.ProjectedCSTypeGeoKey !== 32767 ? gk.ProjectedCSTypeGeoKey : null;
  const geog = gk.GeographicTypeGeoKey;
  if (epsg) SRF = srDaDef('EPSG:' + epsg, 'EPSG:' + epsg);
  else if (gk.GTModelTypeGeoKey === 2 || geog) SRF = { geo: true, nome: 'EPSG:' + (geog || 4326) + ' (lon/lat)' };
  else SRF = { ignoto: true, nome: 'non indicato (coordinate del file)' };
  const scala = Math.min(1, 3000 / Math.max(W, H)), w = Math.max(1, Math.round(W * scala)), h = Math.max(1, Math.round(H * scala));
  const spp = img.getSamplesPerPixel(), fd = img.fileDirectory, nodata = img.getGDALNoData();
  const ras = await img.readRasters({ width: w, height: h, resampleMethod: 'nearest', interleave: true });
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const cx = c.getContext('2d'), id = cx.createImageData(w, h), o = id.data;
  let descr;
  if (fd.PhotometricInterpretation === 3 && fd.ColorMap) {          // tavolozza
    const cm = fd.ColorMap, n = cm.length / 3;
    for (let i = 0; i < w * h; i++) { const v = ras[i]; o[4 * i] = cm[v] >> 8; o[4 * i + 1] = cm[n + v] >> 8; o[4 * i + 2] = cm[2 * n + v] >> 8; o[4 * i + 3] = 255; }
    descr = 'immagine a tavolozza';
  } else if (spp >= 3) {
    const bps = (fd.BitsPerSample || [8])[0], div = bps > 8 ? 257 : 1;
    for (let i = 0; i < w * h; i++) { o[4 * i] = ras[spp * i] / div; o[4 * i + 1] = ras[spp * i + 1] / div; o[4 * i + 2] = ras[spp * i + 2] / div; o[4 * i + 3] = spp >= 4 ? ras[spp * i + 3] / div : 255; }
    descr = 'immagine a colori (ortofoto, carta)';
  } else {                                                         // una banda: DEM o scala di grigi
    let mn = Infinity, mx = -Infinity;
    for (let i = 0; i < w * h; i++) { const v = ras[spp * i]; if (v === nodata || !Number.isFinite(v)) continue; if (v < mn) mn = v; if (v > mx) mx = v; }
    const dem = !(fd.BitsPerSample?.[0] === 8 && mn >= 0 && mx <= 255) || (fd.SampleFormat?.[0] === 3);
    const rampa = [[0, [46, 125, 50]], [0.3, [156, 204, 101]], [0.55, [255, 235, 130]], [0.8, [176, 120, 70]], [1, [250, 250, 250]]];
    const col = (t) => { for (let k = 1; k < rampa.length; k++) if (t <= rampa[k][0]) { const [a, ca] = rampa[k - 1], [b, cb] = rampa[k], u = (t - a) / (b - a); return ca.map((x, j) => x + (cb[j] - x) * u); } return rampa[4][1]; };
    for (let i = 0; i < w * h; i++) {
      const v = ras[spp * i];
      if (v === nodata || !Number.isFinite(v)) { o[4 * i + 3] = 0; continue; }
      const t = (v - mn) / ((mx - mn) || 1);
      const [r, g, b] = dem ? col(t) : [t * 255, t * 255, t * 255];
      o[4 * i] = r; o[4 * i + 1] = g; o[4 * i + 2] = b; o[4 * i + 3] = 255;
    }
    descr = dem ? `una banda (quote ${nf(mn)} ÷ ${nf(mx)})` : 'scala di grigi';
    s.valori = { ras, w, h, spp, nodata };
  }
  cx.putImageData(id, 0, 0);
  const [x0, y0] = aMondo(bb[0], bb[1]), [x1, y1] = aMondo(bb[2], bb[3]);
  s.raster = { canvas: c, bb: [x0, y0, x1, y1], W, H, descr, bbNat: bb };
  s.col = '#888';
}

// ---------------------------------------------------------------- disegno
const canvas = $('c'), ctx = canvas.getContext('2d');
let W = 0, H = 0, dpr = 1, k = 1, cxm = 0, cym = 0;      // scala (px/m) e centro della vista in coordinate mondo
let sel = null, coloraPer = '', etichettaPer = '', scuro = false, misura = null, mouse = null;
const sx = (x) => (x - cxm) * k + W / 2, sy = (y) => H / 2 - (y - cym) * k;
const wx = (px) => (px - W / 2) / k + cxm, wy = (py) => cym - (py - H / 2) / k;
function ridimensiona() { const r = $('vista').getBoundingClientRect(); dpr = window.devicePixelRatio || 1; W = r.width; H = r.height; canvas.width = W * dpr; canvas.height = H * dpr; disegna(); }
new ResizeObserver(ridimensiona).observe($('vista'));
function estensione() {
  const bb = [Infinity, Infinity, -Infinity, -Infinity];
  for (const s of strati) {
    if (!s.vis) continue;
    const b = s.raster ? s.raster.bb : null;
    if (b) { bb[0] = Math.min(bb[0], b[0]); bb[1] = Math.min(bb[1], b[1]); bb[2] = Math.max(bb[2], b[2]); bb[3] = Math.max(bb[3], b[3]); }
    for (const f of s.feats) { bb[0] = Math.min(bb[0], f.bb[0]); bb[1] = Math.min(bb[1], f.bb[1]); bb[2] = Math.max(bb[2], f.bb[2]); bb[3] = Math.max(bb[3], f.bb[3]); }
  }
  return Number.isFinite(bb[0]) ? bb : null;
}
function inquadra(bb) {
  if (!bb) return;
  const dx = Math.max(bb[2] - bb[0], 1e-6), dy = Math.max(bb[3] - bb[1], 1e-6);
  k = Math.min(W / dx, H / dy) * 0.9; if (bb[2] === bb[0] && bb[3] === bb[1]) k = 1;
  cxm = (bb[0] + bb[2]) / 2; cym = (bb[1] + bb[3]) / 2; disegna();
}
// colori per attributo
let mappaColori = null;
function preparaColori() {
  mappaColori = null; if (!coloraPer) return;
  const vals = []; for (const s of strati) for (const f of s.feats) vals.push(f.props[coloraPer]);
  const num = vals.filter((v) => typeof v === 'number' && Number.isFinite(v));
  const distinti = [...new Set(vals.map((v) => String(v ?? '')))];
  if (distinti.length <= 12 || num.length < vals.length * 0.9) {
    const m = new Map(distinti.slice(0, 200).map((v, i) => [v, PAL[i % PAL.length]]));
    mappaColori = { f: (v) => m.get(String(v ?? '')) || '#999', legenda: [...m.entries()].slice(0, 12) };
  } else {
    const mn = Math.min(...num), mx = Math.max(...num);
    const f = (v) => { if (typeof v !== 'number') return '#999'; const t = (v - mn) / ((mx - mn) || 1); return `hsl(${240 - 240 * t},70%,48%)`; };
    mappaColori = { f, legenda: [0, 0.25, 0.5, 0.75, 1].map((t) => [nf(mn + (mx - mn) * t), f(mn + (mx - mn) * t)]) };
  }
}
function coloreDi(s, f) { return mappaColori ? mappaColori.f(f.props[coloraPer]) : (f.props.__col || s.col); }
function percorso(f) {
  ctx.beginPath();
  for (const a of f.parti) {
    if (f.t === 'P') { for (let i = 0; i < a.length; i += 2) { const x = sx(a[i]), y = sy(a[i + 1]); ctx.moveTo(x + 4, y); ctx.arc(x, y, 4, 0, 2 * Math.PI); } continue; }
    let px = NaN, py = NaN;
    for (let i = 0; i < a.length; i += 2) {
      const x = sx(a[i]), y = sy(a[i + 1]);
      if (i === 0) ctx.moveTo(x, y); else if (Math.abs(x - px) + Math.abs(y - py) > 0.6 || i === a.length - 2) ctx.lineTo(x, y); else continue;
      px = x; py = y;
    }
    if (f.t === 'A') ctx.closePath();
  }
}
function disegna() {
  if (!W || !SR) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = scuro ? '#1b1f23' : '#f4f1ea'; ctx.fillRect(0, 0, W, H);
  const v0 = wx(0), v1 = wx(W), u0 = wy(H), u1 = wy(0);
  const fuori = (b) => b[2] < v0 || b[0] > v1 || b[3] < u0 || b[1] > u1;
  for (const s of strati) {
    if (!s.vis) continue;
    if (s.raster) { const b = s.raster.bb; ctx.imageSmoothingEnabled = k * (b[2] - b[0]) / s.raster.canvas.width < 2; ctx.drawImage(s.raster.canvas, sx(b[0]), sy(b[3]), (b[2] - b[0]) * k, (b[3] - b[1]) * k); }
    for (const t of ['A', 'L', 'P']) for (const f of s.feats) {
      if (f.t !== t || fuori(f.bb)) continue;
      const c = coloreDi(s, f); percorso(f);
      if (t === 'A') { ctx.globalAlpha = 0.35; ctx.fillStyle = c; ctx.fill('evenodd'); ctx.globalAlpha = 1; ctx.strokeStyle = c; ctx.lineWidth = 1.2; ctx.stroke(); }
      else if (t === 'L') { ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.stroke(); }
      else { ctx.fillStyle = c; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.stroke(); }
    }
  }
  if (sel) { percorso(sel.f); ctx.strokeStyle = '#ffb300'; ctx.lineWidth = 4; ctx.stroke(); if (sel.f.t === 'A') { ctx.globalAlpha = 0.25; ctx.fillStyle = '#ffd54f'; ctx.fill('evenodd'); ctx.globalAlpha = 1; } }
  if (etichettaPer) etichette(fuori);
  if (misura?.punti.length) disegnaMisura();
  scalaGrafica();
}
function etichette(fuori) {
  ctx.font = '600 11px "Segoe UI",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const occ = new Set(); let n = 0;
  for (const s of strati) {
    if (!s.vis) continue;
    for (const f of s.feats) {
      if (fuori(f.bb) || n > 4000) continue;
      const v = f.props[etichettaPer]; if (v == null || v === '') continue;
      const x = sx((f.bb[0] + f.bb[2]) / 2), y = sy((f.bb[1] + f.bb[3]) / 2) - (f.t === 'P' ? 10 : 0);
      const cella = Math.round(x / 70) + ',' + Math.round(y / 16); if (occ.has(cella)) continue; occ.add(cella); n++;
      const t = typeof v === 'number' ? nf(v, Number.isInteger(v) ? 0 : 2) : String(v).slice(0, 40);
      ctx.lineWidth = 3; ctx.strokeStyle = scuro ? '#000' : '#fff'; ctx.strokeText(t, x, y); ctx.fillStyle = scuro ? '#fff' : '#222'; ctx.fillText(t, x, y);
    }
  }
}
// distanza vera in metri fra due punti del mondo
function distanza(a, b) {
  if (SR.geo) { const [l1, f1] = imerc(...a), [l2, f2] = imerc(...b), r = Math.PI / 180; const h = Math.sin((f2 - f1) * r / 2) ** 2 + Math.cos(f1 * r) * Math.cos(f2 * r) * Math.sin((l2 - l1) * r / 2) ** 2; return 2 * 6371008.8 * Math.asin(Math.sqrt(h)); }
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
}
function scalaGrafica() {
  const m = distanza([wx(W / 2 - 50), wy(H / 2)], [wx(W / 2 + 50), wy(H / 2)]) / 100;   // metri per pixel
  if (!Number.isFinite(m) || m <= 0) { $('scala').innerHTML = ''; return; }
  let L = 120 * m; const p = 10 ** Math.floor(Math.log10(L)); L = [1, 2, 5].map((x) => x * p).filter((x) => x <= L).pop() || p;
  $('scala').innerHTML = `${L >= 1000 ? nf(L / 1000, L >= 10000 ? 0 : 1) + ' km' : nf(L, L < 1 ? 2 : 0) + ' m'}<div style="width:${L / m}px"></div>`;
}
function disegnaMisura() {
  const pts = misura.punti.concat(mouse && misura.aperta ? [mouse] : []);
  ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(sx(p[0]), sy(p[1])) : ctx.moveTo(sx(p[0]), sy(p[1]))));
  ctx.strokeStyle = '#d32f2f'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]); ctx.stroke(); ctx.setLineDash([]);
  for (const p of pts) { ctx.beginPath(); ctx.arc(sx(p[0]), sy(p[1]), 3.5, 0, 7); ctx.fillStyle = '#d32f2f'; ctx.fill(); }
  let tot = 0; for (let i = 1; i < pts.length; i++) tot += distanza(pts[i - 1], pts[i]);
  const u = pts[pts.length - 1]; const t = tot >= 1000 ? nf(tot / 1000, 3) + ' km' : nf(tot) + ' m';
  ctx.font = '700 12px "Segoe UI"'; ctx.textAlign = 'left'; ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.strokeText(t, sx(u[0]) + 8, sy(u[1]) - 8); ctx.fillStyle = '#b71c1c'; ctx.fillText(t, sx(u[0]) + 8, sy(u[1]) - 8);
}

// ---------------------------------------------------------------- selezione
function dentro(px, py, a) { let c = false; for (let i = 0, j = a.length - 2; i < a.length; j = i, i += 2) { const xi = a[i], yi = a[i + 1], xj = a[j], yj = a[j + 1]; if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) c = !c; } return c; }
function distSeg(px, py, a) { let m = Infinity; for (let i = 2; i < a.length; i += 2) { const x1 = a[i - 2], y1 = a[i - 1], dx = a[i] - x1, dy = a[i + 1] - y1, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l)) : 0; m = Math.min(m, Math.hypot(px - x1 - t * dx, py - y1 - t * dy)); } return m; }
function trova(x, y) {
  const tol = 6 / k;
  for (const t of ['P', 'L', 'A']) for (let si = strati.length - 1; si >= 0; si--) {
    const s = strati[si]; if (!s.vis) continue;
    for (let i = s.feats.length - 1; i >= 0; i--) {
      const f = s.feats[i]; if (f.t !== t || x < f.bb[0] - tol || x > f.bb[2] + tol || y < f.bb[1] - tol || y > f.bb[3] + tol) continue;
      if (t === 'P' && f.parti.some((a) => { for (let j = 0; j < a.length; j += 2) if (Math.hypot(a[j] - x, a[j + 1] - y) < tol) return true; return false; })) return { s, f, i };
      if (t === 'L' && f.parti.some((a) => distSeg(x, y, a) < tol)) return { s, f, i };
      if (t === 'A' && f.parti.reduce((c, a) => c ^ dentro(x, y, a), false)) return { s, f, i };
    }
  }
  return null;
}
function area(f) { if (f.t !== 'A') return 0; let A = 0; for (const a of f.parti) { let s = 0; for (let i = 0, j = a.length - 2; i < a.length; j = i, i += 2) s += a[j] * a[i + 1] - a[i] * a[j + 1]; A += s / 2; } A = Math.abs(A); if (SR.geo) { const c = Math.cos(imerc(0, (f.bb[1] + f.bb[3]) / 2)[1] * Math.PI / 180); A *= c * c; } return A; }
function lunghezza(f) { let L = 0; for (const a of f.parti) for (let i = 2; i < a.length; i += 2) L += distanza([a[i - 2], a[i - 1]], [a[i], a[i + 1]]); return L; }
function seleziona(r, zoom = false) {
  sel = r;
  if (!r) { $('attr').innerHTML = '<div class="nota">Clic su un elemento della mappa per vederne gli attributi.</div>'; disegna(); return; }
  const f = r.f, righe = Object.entries(f.props).filter(([n]) => !n.startsWith('__'));
  const geo = f.t === 'P' ? 'punto' : f.t === 'L' ? `linea · ${nf(lunghezza(f))} m` : `area · ${nf(area(f))} m² · perimetro ${nf(lunghezza(f))} m`;
  $('attr').innerHTML = `<table><tr><td>Strato</td><td>${esc(r.s.nome)}</td></tr><tr><td>Elemento</td><td>n. ${r.i + 1} · ${geo}</td></tr>` +
    righe.map(([n, v]) => `<tr><td>${esc(n)}</td><td>${esc(typeof v === 'number' ? nf(v, Number.isInteger(v) ? 0 : 3) : v)}</td></tr>`).join('') + '</table>';
  document.querySelectorAll('#tabella tr.sel').forEach((t) => t.classList.remove('sel'));
  const tr = document.querySelector(`#tabella tr[data-i="${strati.indexOf(r.s)}_${r.i}"]`); if (tr) { tr.classList.add('sel'); tr.scrollIntoView({ block: 'nearest' }); }
  if (zoom) zoomSel(); else disegna();
}
function zoomSel() { if (!sel) return; const b = sel.f.bb, d = Math.max(b[2] - b[0], b[3] - b[1]); inquadra(d ? [b[0] - d * 0.3, b[1] - d * 0.3, b[2] + d * 0.3, b[3] + d * 0.3] : [b[0] - 50, b[1] - 50, b[2] + 50, b[3] + 50]); }

// ---------------------------------------------------------------- interazione
const vista = $('vista');
let tr = null, mosso = false;
vista.addEventListener('wheel', (e) => { e.preventDefault(); const r = vista.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top, x = wx(px), y = wy(py); k *= e.deltaY < 0 ? 1.2 : 1 / 1.2; cxm = x - (px - W / 2) / k; cym = y + (py - H / 2) / k; disegna(); }, { passive: false });
vista.addEventListener('pointerdown', (e) => { tr = [e.clientX, e.clientY, cxm, cym]; mosso = false; vista.setPointerCapture(e.pointerId); });
vista.addEventListener('pointermove', (e) => {
  const r = vista.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
  mouse = [wx(px), wy(py)]; if (!SR) return;
  if (tr) { const dx = e.clientX - tr[0], dy = e.clientY - tr[1]; if (Math.abs(dx) + Math.abs(dy) > 3) { mosso = true; vista.classList.add('trasc'); } if (mosso) { cxm = tr[2] - dx / k; cym = tr[3] + dy / k; disegna(); } }
  else if (misura?.aperta) disegna();
  const n = nativo(...mouse), ll = lonlat(...mouse);
  $('coord').textContent = (SR.geo ? `lon ${nf(n[0], 6)}  lat ${nf(n[1], 6)}` : `E ${nf(n[0])}  N ${nf(n[1])}` + (ll ? `  ·  lon ${nf(ll[0], 6)} lat ${nf(ll[1], 6)}` : ''));
});
vista.addEventListener('pointerup', (e) => {
  vista.classList.remove('trasc'); const era = tr; tr = null; if (!era || mosso) return;
  const r = vista.getBoundingClientRect(), x = wx(e.clientX - r.left), y = wy(e.clientY - r.top);
  if (misura) { if (!misura.aperta) misura = { punti: [], aperta: true }; misura.punti.push([x, y]); disegna(); return; }
  seleziona(trova(x, y));
});
vista.addEventListener('dblclick', () => { if (misura?.aperta) { misura.aperta = false; misura.punti.pop(); disegna(); return; } inquadra(estensione()); });
addEventListener('keydown', (e) => {
  if (e.target.closest('input,select')) return;
  if (e.key === 'f' || e.key === 'F') inquadra(estensione());
  else if (e.key === 'Escape') { if (misura) { misura = { punti: [], aperta: true }; disegna(); } else seleziona(null); }
});
$('b-tutto').onclick = () => inquadra(estensione());
$('b-zsel').onclick = zoomSel;
$('b-sfondo').onclick = () => { scuro = !scuro; document.body.classList.toggle('scuro', scuro); disegna(); };
$('b-pannello').onclick = (e) => { const v = !document.body.classList.toggle('senza-pannello'); e.target.setAttribute('aria-pressed', String(v)); };
$('b-misura').onclick = (e) => { misura = misura ? null : { punti: [], aperta: true }; e.target.setAttribute('aria-pressed', String(!!misura)); vista.style.cursor = misura ? 'crosshair' : ''; disegna(); };
$('b-tabella').onclick = (e) => { const v = document.body.classList.toggle('con-tabella'); e.target.setAttribute('aria-pressed', String(v)); if (v) tabella(); };
$('colora').onchange = (e) => { coloraPer = e.target.value; preparaColori(); disegnaStrati(); disegna(); };
$('etichette').onchange = (e) => { etichettaPer = e.target.value; disegna(); };

function tabella() {
  const t = $('tabella'); if (t.dataset.fatto) return; t.dataset.fatto = '1';
  const campi = [...new Set(strati.flatMap((s) => s.feats.slice(0, 500).flatMap((f) => Object.keys(f.props))))].filter((n) => !n.startsWith('__'));
  let h = '<table><tr><th>#</th>' + (strati.length > 1 ? '<th>Strato</th>' : '') + campi.map((c) => `<th>${esc(c)}</th>`).join('') + '</tr>', n = 0;
  strati.forEach((s, si) => s.feats.forEach((f, i) => { if (n++ > 20000) return; h += `<tr data-i="${si}_${i}"><td>${i + 1}</td>` + (strati.length > 1 ? `<td>${esc(s.nome)}</td>` : '') + campi.map((c) => `<td>${esc(typeof f.props[c] === 'number' ? nf(f.props[c], Number.isInteger(f.props[c]) ? 0 : 3) : f.props[c])}</td>`).join('') + '</tr>'; }));
  t.innerHTML = h + '</table>' + (n > 20000 ? '<div class="nota">Mostrate le prime 20.000 righe.</div>' : '');
  t.onclick = (e) => { const r = e.target.closest('tr[data-i]'); if (!r) return; const [si, i] = r.dataset.i.split('_').map(Number); seleziona({ s: strati[si], f: strati[si].feats[i], i }, true); };
}
function disegnaStrati() {
  const d = $('strati'); d.innerHTML = '';
  strati.forEach((s) => {
    const c = document.createElement('input'); c.type = 'checkbox'; c.checked = s.vis; c.onchange = () => { s.vis = c.checked; disegna(); };
    const sw = document.createElement('input'); sw.type = 'color'; sw.className = 'sw'; sw.value = s.col; sw.title = 'Colore dello strato'; sw.oninput = () => { s.col = sw.value; disegna(); };
    const r = document.createElement('label'); r.className = 'riga';
    const n = s.raster ? `${s.nome} (raster ${s.raster.W} × ${s.raster.H} px, ${s.raster.descr})` : `${s.nome} (${s.feats.length.toLocaleString('it-IT')} elementi)`;
    r.append(c); if (!s.raster && !mappaColori) r.append(sw);
    const sp = document.createElement('span'); sp.textContent = n; sp.title = n; r.append(sp); d.append(r);
  });
  if (mappaColori) {
    const l = document.createElement('div'); l.className = 'nota';
    l.innerHTML = `<b>${esc(coloraPer)}</b><br>` + mappaColori.legenda.map(([v, c]) => `<span style="display:inline-block;width:10px;height:10px;background:${c};border-radius:2px"></span> ${esc(v || '(vuoto)')}`).join('<br>');
    d.append(l);
  }
}

// ---------------------------------------------------------------- lettura di un file in un nuovo strato
async function caricaFile(F) {
  const s = nuovoStrato(F.nome.replace(/\.[^.]+$/, '')), extra = [], e = F.est, u = F.url;
  SRF = { geo: true, nome: 'WGS84 (lon/lat)' };
  try {
    if (e === 'geojson' || e === 'json') leggiGeoJSON(await (await scarica(u)).json(), s);
    else if (e === 'kml') leggiKML(await (await scarica(u)).text(), s);
    else if (e === 'kmz') {
      const z = await JSZip.loadAsync(await (await scarica(u)).arrayBuffer());
      const f = z.file(/\.kml$/i).sort((a, b) => (a.name === 'doc.kml' ? -1 : b.name === 'doc.kml' ? 1 : 0))[0];
      if (!f) throw new Error('Il KMZ non contiene un file KML'); leggiKML(await f.async('string'), s);
    } else if (e === 'gpx') leggiGPX(await (await scarica(u)).text(), s);
    else if (e === 'shp') {
      const [shp, dbf, prj, cpg] = await Promise.all([scarica(u).then((r) => r.arrayBuffer()), fratello(F, ['dbf', 'DBF']), fratello(F, ['prj', 'PRJ']), fratello(F, ['cpg', 'CPG'])]);
      if (prj) { SRF = srDaDef(await prj.text()); extra.push(['Proiezione (.prj)', SRF.nome]); }
      else {
        const dv = new DataView(shp), b = [36, 44, 52, 60].map((o) => dv.getFloat64(o, true));
        SRF = b.every((v, i) => Math.abs(v) <= (i % 2 ? 90.5 : 180.5)) ? { geo: true, nome: 'lon/lat (supposto: manca il .prj)' } : { ignoto: true, nome: 'non indicato (manca il .prj)' };
      }
      let cod = 'windows-1252';
      if (cpg) { const c = (await cpg.text()).trim().toLowerCase(); if (/utf-?8/.test(c)) cod = 'utf-8'; else if (/^\d+$/.test(c)) cod = 'windows-' + c; else if (c) cod = c; }
      let attr = null;
      if (dbf) { try { attr = leggiDBF(await dbf.arrayBuffer(), cod); extra.push(['Attributi (.dbf)', `${attr.length.toLocaleString('it-IT')} righe · codifica ${cod}`]); } catch (x) { extra.push(['Attributi (.dbf)', 'non leggibile: ' + x.message]); } }
      else extra.push(['Attributi (.dbf)', 'non trovato accanto al .shp']);
      if (!SR) SR = SRF;
      leggiSHP(shp, s, attr);
    } else if (e === 'tif' || e === 'tiff') {
      await leggiGeoTIFF(await (await scarica(u)).arrayBuffer(), s);
      extra.push(['Raster', `${s.raster.W.toLocaleString('it-IT')} × ${s.raster.H.toLocaleString('it-IT')} px · ${s.raster.descr}`]);
      const b = s.raster.bbNat; extra.push(['Pixel', `${nf((b[2] - b[0]) / s.raster.W, 3)} × ${nf((b[3] - b[1]) / s.raster.H, 3)} ${SRF.geo ? '°' : 'm'}`]);
    } else throw new Error('Formato GIS non previsto: .' + e);
  } catch (x) { strati.splice(strati.indexOf(s), 1); throw x; }
  if (!SR) SR = SRF;
  if (!s.feats.length && !s.raster) { strati.splice(strati.indexOf(s), 1); throw new Error('Nessun elemento geografico nel file'); }
  return { s, extra };
}
function campiStrati() {
  const campi = [...new Set(strati.flatMap((s) => s.feats.slice(0, 2000).flatMap((f) => Object.keys(f.props))))].filter((n) => !n.startsWith('__'));
  for (const id of ['colora', 'etichette']) { const sel = $(id), v = sel.value; while (sel.options.length > 1) sel.remove(1); for (const c of campi) { const o = document.createElement('option'); o.value = o.textContent = c; sel.append(o); } sel.value = campi.includes(v) ? v : ''; }
  const vis = campi.length ? '' : 'none'; $('colora').style.display = $('etichette').style.display = $('b-tabella').style.display = vis;
  $('tabella').dataset.fatto = ''; if (document.body.classList.contains('con-tabella')) tabella();
}
// altri file GIS della stessa cartella, da aggiungere come strati
const EST_GIS = ['shp', 'geojson', 'kml', 'kmz', 'gpx'];
function altriFile() {
  const elenco = window.parent?.PV_FILES || [], dir = rel.includes('/') ? rel.slice(0, rel.lastIndexOf('/')) : '';
  return elenco.filter((x) => x.dir === dir && x.rel !== rel && (EST_GIS.includes(x.est) || (['tif', 'tiff'].includes(x.est) && /dtm|dem|dsm|orto|ortho|geo|carta|ctr|igm|raster/i.test(x.nome))));
}
async function aggiungiStrato(x) {
  if (strati.some((s) => s.file === x.rel)) return;
  stato('Lettura di ' + x.nome + '…');
  try {
    const dirU = '/file/' + x.dir.split('/').map(encodeURIComponent).join('/') + (x.dir ? '/' : '');
    const { s } = await caricaFile({ nome: x.nome, est: x.est, url: '/file/' + x.rel.split('/').map(encodeURIComponent).join('/'), dirUrl: dirU, dir: x.dir });
    s.file = x.rel; s.col = PAL[(strati.length - 1) % PAL.length];
    if (s.raster) { strati.splice(strati.indexOf(s), 1); strati.unshift(s); }     // i raster sotto ai vettori
    campiStrati(); preparaColori(); disegnaStrati(); stato(''); disegna();
  } catch (e) { stato(''); alert(x.nome + ': ' + e.message); }
}

// ---------------------------------------------------------------- avvio
(async function avvio() {
  try {
    const { s, extra } = await caricaFile({ nome, est, url, dirUrl, dir: rel.includes('/') ? rel.slice(0, rel.lastIndexOf('/')) : '' });
    s.file = rel;
    const nP = s.feats.filter((f) => f.t === 'P').length, nL = s.feats.filter((f) => f.t === 'L').length, nA = s.feats.filter((f) => f.t === 'A').length;
    const bb = estensione();
    const righe = [['Formato', est.toUpperCase()], ['Riferimento', SR.nome], ...extra.filter((r) => r[0] !== 'Proiezione (.prj)')];
    if (s.feats.length) righe.push(['Elementi', [nP && `${nP.toLocaleString('it-IT')} punti`, nL && `${nL.toLocaleString('it-IT')} linee`, nA && `${nA.toLocaleString('it-IT')} aree`].filter(Boolean).join(' · ')]);
    if (bb) { const a = distanza([bb[0], (bb[1] + bb[3]) / 2], [bb[2], (bb[1] + bb[3]) / 2]), h = distanza([(bb[0] + bb[2]) / 2, bb[1]], [(bb[0] + bb[2]) / 2, bb[3]]); righe.push(['Estensione', `${nf(a / 1000, 2)} × ${nf(h / 1000, 2)} km`]); }
    $('dati').innerHTML = righe.map(([a, b]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join('');
    $('info').textContent = righe.slice(1, 4).map((r) => r[1]).join(' · ');
    campiStrati(); disegnaStrati(); stato(''); ridimensiona(); inquadra(bb);
    const altri = altriFile();
    if (altri.length) {
      const sel = $('aggiungi'); sel.style.display = '';
      sel.append(...altri.map((x) => { const o = document.createElement('option'); o.value = x.rel; o.textContent = x.nome; return o; }));
      if (altri.length > 1) { const o = document.createElement('option'); o.value = '*'; o.textContent = `Tutti (${altri.length})`; sel.append(o); }
      sel.onchange = async () => { const v = sel.value; sel.value = ''; for (const x of v === '*' ? altri : altri.filter((y) => y.rel === v)) await aggiungiStrato(x); };
    }
  } catch (e) { console.error(e); stato('Impossibile mostrare la mappa:\n' + e.message, true); }
})();

// stampa / immagine (usate dal viewer principale)
window.immagineStampa = (scala = 3) => {
  const c = document.createElement('canvas'); c.width = W * scala; c.height = H * scala;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(canvas, 0, 0, c.width, c.height);
  g.scale(scala, scala); g.font = '600 12px "Segoe UI"'; g.fillStyle = '#222'; g.fillText('N ▲', W - 40, 24);
  const sc = $('scala'); if (sc.textContent) { const w = parseFloat(sc.querySelector('div').style.width); g.fillText(sc.firstChild.textContent, W - w - 16, H - 26); g.fillRect(W - w - 16, H - 16, w, 3); }
  return c.toDataURL('image/png');
};
window.stampa = () => { const img = window.immagineStampa(2), w = window.open('', '_blank'); if (!w) return;
  w.document.write(`<!DOCTYPE html><title>${esc(nome)}</title><style>@page{size:landscape;margin:8mm}body{margin:0;font:11px system-ui}img{width:100%;max-height:95vh;object-fit:contain}</style><img src="${img}"><div>${esc(nome)} — ${esc(SR.nome)} — ${new Date().toLocaleString('it-IT')}</div>`);
  w.document.close(); w.onload = () => { w.focus(); w.print(); }; };
$('b-stampa').onclick = () => window.stampa();
$('b-png').onclick = () => { const a = document.createElement('a'); a.href = window.immagineStampa(2); a.download = nome.replace(/\.[^.]+$/, '') + '_mappa.png'; a.click(); };

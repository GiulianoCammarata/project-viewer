// Project Viewer – lettore E57 (ASTM E2807, nuvole di punti dei laser scanner)
// e57.js 1.1 – 15/12/2026 (valori vuoti nella posa = 0): pagine fisiche con CRC, sezione XML, CompressedVector con codifica bitpack
// (Float, Integer, ScaledInteger), coordinate cartesiane o sferiche, colori, intensità, pose di ogni scansione.
export function leggiE57(buf, maxPunti = 20e6, avanz = () => {}) {
  const u8 = new Uint8Array(buf), dv = new DataView(buf);
  if (String.fromCharCode(...u8.subarray(0, 8)) !== 'ASTM-E57') throw new Error('Non è un file E57 (manca la firma ASTM-E57)');
  const pagina = Number(dv.getBigUint64(40, true)) || 1024, util = pagina - 4;
  // file logico = pagine senza i 4 byte di CRC finali
  const nPag = Math.ceil(u8.length / pagina), L = new Uint8Array(nPag * util);
  for (let p = 0; p < nPag; p++) L.set(u8.subarray(p * pagina, Math.min(p * pagina + util, u8.length)), p * util);
  const log = (phys) => phys - 4 * Math.floor(phys / pagina);
  const LV = new DataView(L.buffer);
  const xmlOff = Number(dv.getBigUint64(24, true)), xmlLen = Number(dv.getBigUint64(32, true));
  const xml = new TextDecoder('utf-8').decode(L.subarray(log(xmlOff), log(xmlOff) + xmlLen));
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const figlio = (e, n) => e && [...e.children].find((c) => c.localName === n);
  const num = (e, n, d = 0) => { const c = figlio(e, n); if (!c) return d; const v = parseFloat(c.textContent); return Number.isFinite(v) ? v : 0; };   // 1.1: elemento vuoto = 0 (norma E57)
  const att = (e, n, d) => { const v = e.getAttribute(n); return v == null ? d : parseFloat(v); };
  const root = doc.documentElement, data3D = figlio(root, 'data3D');
  const scansioni = data3D ? [...data3D.children].filter((c) => c.localName === 'vectorChild') : [];
  if (!scansioni.length) throw new Error('Il file E57 non contiene nuvole di punti (data3D vuoto)');
  let totale = 0; for (const s of scansioni) totale += att(figlio(s, 'points'), 'recordCount', 0);
  const passo = Math.max(1, Math.ceil(totale / maxPunti));
  const out = { pos: new Float64Array(Math.ceil(totale / passo) * 3), rgb: null, int: null, n: 0, totale, passo, scansioni: [] };
  for (const s of scansioni) {
    const pts = figlio(s, 'points'), nRec = att(pts, 'recordCount', 0), proto = figlio(pts, 'prototype');
    const campi = [...proto.children].map((c) => {
      const t = c.getAttribute('type'), mn = att(c, 'minimum', 0), mx = att(c, 'maximum', 0);
      const prec = c.getAttribute('precision') || 'double';
      return { nome: c.localName, tipo: t, mn, scala: att(c, 'scale', 1), offset: att(c, 'offset', 0), byte: t === 'Float' ? (prec === 'single' ? 4 : 8) : 0,
        bit: t === 'Float' ? (prec === 'single' ? 32 : 64) : Math.ceil(Math.log2(mx - mn + 1)), dati: [] };
    });
    // sezione binaria
    const sez = log(att(pts, 'fileOffset', 0));
    const lungSez = Number(LV.getBigUint64(sez + 8, true)), dataOff = log(Number(LV.getBigUint64(sez + 16, true)));
    let p = dataOff; const fine = sez + lungSez;
    while (p < fine) {
      const tipo = L[p], lung = LV.getUint16(p + 2, true) + 1;
      if (tipo === 1) {
        const nStream = LV.getUint16(p + 4, true); let q = p + 6 + 2 * nStream;
        for (let k = 0; k < nStream && k < campi.length; k++) { const lb = LV.getUint16(p + 6 + 2 * k, true); campi[k].dati.push(L.subarray(q, q + lb)); q += lb; }
      } else if (tipo !== 0 && tipo !== 2) break;
      p += lung;
    }
    // decodifica dei flussi
    const valori = {};
    for (const c of campi) {
      const tot = c.dati.reduce((a, b) => a + b.length, 0), b = new Uint8Array(tot); let o = 0; for (const d of c.dati) { b.set(d, o); o += d.length; }
      const v = new Float64Array(nRec);
      if (c.tipo === 'Float') { const d = new DataView(b.buffer); for (let i = 0; i < nRec && (i + 1) * c.byte <= tot; i++) v[i] = c.byte === 4 ? d.getFloat32(i * 4, true) : d.getFloat64(i * 8, true); }
      else if (c.bit === 0) v.fill(c.mn);
      else {
        let bp = 0; const n = c.bit;
        for (let i = 0; i < nRec; i++) {
          let x = 0, mul = 1, got = 0;
          while (got < n) { const by = b[bp >> 3], off = bp & 7, take = Math.min(8 - off, n - got); x += ((by >> off) & ((1 << take) - 1)) * mul; mul *= 2 ** take; got += take; bp += take; }
          v[i] = c.mn + x;
        }
        if (c.tipo === 'ScaledInteger') for (let i = 0; i < nRec; i++) v[i] = v[i] * c.scala + c.offset;
      }
      valori[c.nome] = v; c.dati = null;
    }
    if (globalThis.E57_DEBUG) console.log(JSON.stringify(campi.map((c) => [c.nome, c.tipo, c.bit, c.byte, c.mn, Array.from(valori[c.nome].slice(0, 3))])));
    // posa della scansione
    const pose = figlio(s, 'pose'), rot = figlio(pose, 'rotation'), tr = figlio(pose, 'translation');
    const qw = rot ? num(rot, 'w', 1) : 1, qx = rot ? num(rot, 'x') : 0, qy = rot ? num(rot, 'y') : 0, qz = rot ? num(rot, 'z') : 0;
    const tx = tr ? num(tr, 'x') : 0, ty = tr ? num(tr, 'y') : 0, tz = tr ? num(tr, 'z') : 0;
    const R = [1 - 2 * (qy * qy + qz * qz), 2 * (qx * qy - qz * qw), 2 * (qx * qz + qy * qw), 2 * (qx * qy + qz * qw), 1 - 2 * (qx * qx + qz * qz), 2 * (qy * qz - qx * qw), 2 * (qx * qz - qy * qw), 2 * (qy * qz + qx * qw), 1 - 2 * (qx * qx + qy * qy)];
    const X = valori.cartesianX, Y = valori.cartesianY, Z = valori.cartesianZ, rg = valori.sphericalRange, az = valori.sphericalAzimuth, el = valori.sphericalElevation;
    const inv = valori.cartesianInvalidState || valori.sphericalInvalidState;
    const cr = valori.colorRed, cg = valori.colorGreen, cb = valori.colorBlue, it = valori.intensity;
    if (cr && !out.rgb) out.rgb = new Uint8Array(out.pos.length);
    if (it && !out.int) out.int = new Uint16Array(out.pos.length / 3);
    const cMax = cr ? Math.max(255, att(figlio(proto, 'colorRed'), 'maximum', 255)) : 255;
    const iEl = figlio(proto, 'intensity'), iMin = iEl ? att(iEl, 'minimum', 0) : 0, iMax = iEl ? att(iEl, 'maximum', 1) : 1;
    for (let i = 0; i < nRec; i += passo) {
      if (inv && inv[i] === 2) continue;
      let x, y, z;
      if (X) { x = X[i]; y = Y[i]; z = Z[i]; } else if (rg) { const ce = Math.cos(el[i]); x = rg[i] * ce * Math.cos(az[i]); y = rg[i] * ce * Math.sin(az[i]); z = rg[i] * Math.sin(el[i]); } else break;
      const k = out.n++;
      out.pos[3 * k] = R[0] * x + R[1] * y + R[2] * z + tx; out.pos[3 * k + 1] = R[3] * x + R[4] * y + R[5] * z + ty; out.pos[3 * k + 2] = R[6] * x + R[7] * y + R[8] * z + tz;
      if (cr) { out.rgb[3 * k] = cr[i] * 255 / cMax; out.rgb[3 * k + 1] = cg[i] * 255 / cMax; out.rgb[3 * k + 2] = cb[i] * 255 / cMax; }
      if (it) out.int[k] = Math.round((it[i] - iMin) / ((iMax - iMin) || 1) * 65535);
    }
    out.scansioni.push((figlio(s, 'name')?.textContent || 'Scansione') + ` (${nRec.toLocaleString('it-IT')} punti)`);
    avanz(out.n / (out.pos.length / 3));
  }
  return out;
}

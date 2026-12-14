// PROJECT VIEWER per iPad e Android (app web autonoma) - sorgente dei file - versione 2.0 (13/12/2026)
// 2.0: condivisione con navigator.share o scaricamento; funziona offline (service worker sw.js).
// Sull'iPad non c'è il server Python: i file arrivano dall'app File (iCloud, Dropbox, "Sull'iPad").
// Tre modi: ZIP della cartella di progetto (letto "a pezzi", senza caricarlo tutto in memoria),
// cartella intera (dove Safari lo consente) o file scelti singolarmente. Niente esce dall'iPad.
'use strict';
const FONTE = { nome: '', tipo: '', dove: '', voci: new Map(), file: null, secondi: 0 };

// ------------------------------------------------------------------ ZIP: indice centrale + lettura della singola voce
const CP850 = 'ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜø£Ø×ƒáíóúñÑªº¿®¬½¼¡«»░▒▓│┤ÁÂÀ©╣║╗╝¢¥┐└┴┬├─┼ãÃ╚╔╩╦╠═╬¤ðÐÊËÈıÍÎÏ┘┌█▄¦Ì▀ÓßÔÒõÕµþÞÚÛÙýÝ¯´­±‗¾¶§÷¸°¨·¹³²■ ';
function nomeZip(b, utf8) {
  if (utf8) return new TextDecoder('utf-8').decode(b);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (e) { /* Esplora risorse di Windows: codepage OEM 850 */ }
  let s = ''; for (const c of b) s += c < 128 ? String.fromCharCode(c) : CP850[c - 128]; return s;
}
const u16 = (d, o) => d.getUint16(o, true), u32 = (d, o) => d.getUint32(o, true);
const u64 = (d, o) => d.getUint32(o, true) + d.getUint32(o + 4, true) * 4294967296;
const leggiPezzo = async (blob, a, z) => new DataView(await blob.slice(a, z).arrayBuffer());
function dataDos(t, d) {
  const dt = new Date(1980 + (d >> 9), ((d >> 5) & 15) - 1, d & 31, t >> 11, (t >> 5) & 63, (t & 31) * 2);
  return isNaN(dt) ? 0 : dt.getTime() / 1000;
}
async function indiceZip(file) {
  const n = file.size, coda = Math.min(n, 65557 + 20);
  const dv = await leggiPezzo(file, n - coda, n);
  let e = -1;
  for (let i = coda - 22; i >= 0; i--) if (u32(dv, i) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error('Il file non è un archivio ZIP valido (o è incompleto).');
  let tot = u16(dv, e + 10), cdSize = u32(dv, e + 12), cdOff = u32(dv, e + 16);
  if (e >= 20 && u32(dv, e - 20) === 0x07064b50) {             // ZIP64 (archivi oltre 4 GB o 65.535 file)
    const z = await leggiPezzo(file, u64(dv, e - 12), u64(dv, e - 12) + 56);
    if (u32(z, 0) === 0x06064b50) { tot = u64(z, 32); cdSize = u64(z, 40); cdOff = u64(z, 48); }
  }
  const cd = await leggiPezzo(file, cdOff, cdOff + cdSize);
  const voci = [];
  let p = 0;
  for (let k = 0; k < tot && p + 46 <= cd.byteLength; k++) {
    if (u32(cd, p) !== 0x02014b50) break;
    const flag = u16(cd, p + 8), metodo = u16(cd, p + 10), t = u16(cd, p + 12), d = u16(cd, p + 14);
    let csize = u32(cd, p + 20), usize = u32(cd, p + 24), lho = u32(cd, p + 42);
    const nl = u16(cd, p + 28), el_ = u16(cd, p + 30), cl = u16(cd, p + 32);
    const nome = nomeZip(new Uint8Array(cd.buffer, cd.byteOffset + p + 46, nl), flag & 0x800);
    let q = p + 46 + nl; const fine = q + el_;
    while (q + 4 <= fine) {                                      // campo extra ZIP64
      const id = u16(cd, q), sz = u16(cd, q + 2); let r = q + 4;
      if (id === 1) {
        if (usize === 0xFFFFFFFF) { usize = u64(cd, r); r += 8; }
        if (csize === 0xFFFFFFFF) { csize = u64(cd, r); r += 8; }
        if (lho === 0xFFFFFFFF) { lho = u64(cd, r); }
      }
      q += 4 + sz;
    }
    voci.push({ nome, metodo, cifrato: !!(flag & 1), csize, usize, lho, mtime: dataDos(t, d) });
    p = fine + cl;
  }
  return voci;
}
async function bloccoZip(file, v) {
  if (v.cifrato) throw new Error('Il file è protetto da password nello ZIP: non si può leggere.');
  const h = await leggiPezzo(file, v.lho, v.lho + 30);
  if (u32(h, 0) !== 0x04034b50) throw new Error('Voce ZIP danneggiata.');
  const ini = v.lho + 30 + u16(h, 26) + u16(h, 28);
  const dati = file.slice(ini, ini + v.csize);
  if (v.metodo === 0) return dati;
  if (v.metodo !== 8) throw new Error(`Compressione ZIP non supportata (metodo ${v.metodo}).`);
  if (typeof DecompressionStream === 'undefined') throw new Error('Questo browser non sa decomprimere gli ZIP: aggiornare il sistema (iPadOS 16.4 o successivo) o il browser (Chrome recente su Android).');
  return await new Response(dati.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();
}

// ------------------------------------------------------------------ costruzione dell'elenco (stesso formato del server del PC)
const scarta = (rel) => /(^|\/)(__MACOSX|\.DS_Store|\._[^/]*|Thumbs\.db|desktop\.ini|\.dropbox[^/]*)(\/|$)/i.test(rel);
function costruisciAlbero() {
  const cartelle = new Set(['']), files = [];
  for (const [rel, v] of FONTE.voci) {
    const i = rel.lastIndexOf('/'), dir = i < 0 ? '' : rel.slice(0, i);
    files.push([dir, rel.slice(i + 1), v.size, v.mtime]);
    let d = dir; while (d && !cartelle.has(d)) { cartelle.add(d); d = d.includes('/') ? d.slice(0, d.lastIndexOf('/')) : ''; }
  }
  for (const d of FONTE.cartelleVuote || []) { let x = d; while (x && !cartelle.has(x)) { cartelle.add(x); x = x.includes('/') ? x.slice(0, x.lastIndexOf('/')) : ''; } }
  return { nome: FONTE.nome, radice: FONTE.dove, cartelle: [...cartelle].sort(), files, troncato: false, secondi: FONTE.secondi };
}
async function apriZip(file) {
  const t0 = performance.now();
  const voci = await indiceZip(file);
  FONTE.voci = new Map(); FONTE.cartelleVuote = []; FONTE.file = file; FONTE.tipo = 'zip';
  // se tutto sta in una sola cartella principale (caso tipico di "Comprimi"), quella diventa la radice
  const prime = new Set(voci.filter((v) => !scarta(v.nome)).map((v) => v.nome.split('/')[0]));
  const togli = prime.size === 1 && voci.every((v) => v.nome.includes('/') || v.nome.endsWith('/') || scarta(v.nome)) ? [...prime][0] + '/' : '';
  for (const v of voci) {
    let rel = v.nome.replace(/\\/g, '/'); if (scarta(rel)) continue;
    if (togli && rel.startsWith(togli)) rel = rel.slice(togli.length);
    if (!rel) continue;
    if (rel.endsWith('/')) { FONTE.cartelleVuote.push(rel.slice(0, -1)); continue; }
    FONTE.voci.set(rel, { zip: v, size: v.usize, mtime: v.mtime });
  }
  FONTE.nome = togli ? togli.slice(0, -1) : file.name.replace(/\.zip$/i, '');
  FONTE.dove = file.name + ' · ' + kB(file.size);
  FONTE.secondi = Math.round((performance.now() - t0) / 100) / 10;
}
function apriElenco(lista, nomeCartella) {
  const t0 = performance.now();
  FONTE.voci = new Map(); FONTE.cartelleVuote = []; FONTE.file = null; FONTE.tipo = 'file';
  let radice = '';
  const rels = [...lista].map((f) => (f.webkitRelativePath || f.name).replace(/\\/g, '/'));
  const prime = new Set(rels.map((r) => r.split('/')[0]));
  if (prime.size === 1 && rels.every((r) => r.includes('/'))) radice = [...prime][0];
  [...lista].forEach((f, i) => {
    let rel = rels[i]; if (radice) rel = rel.slice(radice.length + 1);
    if (scarta(rel) || !rel) return;
    FONTE.voci.set(rel, { blob: f, size: f.size, mtime: (f.lastModified || 0) / 1000 });
  });
  FONTE.nome = radice || nomeCartella || 'File scelti';
  FONTE.dove = radice ? 'cartella' : `${FONTE.voci.size} file`;
  FONTE.secondi = Math.round((performance.now() - t0) / 100) / 10;
}
async function blobDi(rel) {
  const v = FONTE.voci.get(rel); if (!v) throw new Error('File non trovato: ' + rel);
  if (v.blob) return v.blob;
  if (!v.cache) v.cache = bloccoZip(FONTE.file, v.zip);   // promessa condivisa: decompressione una volta sola
  try { return await v.cache; } catch (e) { v.cache = null; throw e; }
}

// ------------------------------------------------------------------ CAdES .p7m: estrazione del documento firmato (porting del lettore DER del PC)
function der(b, i) {
  let tag = b[i++];
  if ((tag & 0x1F) === 0x1F) { while (b[i] & 0x80) i++; i++; }
  let n = b[i++];
  if (n === 0x80) { let j = i; while (!(b[j] === 0 && b[j + 1] === 0)) j = der(b, j)[3]; return [tag, i, j, j + 2]; }
  if (n & 0x80) { const k = n & 0x7F; n = 0; for (let q = 0; q < k; q++) n = n * 256 + b[i++]; }
  return [tag, i, i + n, i + n];
}
function figli(b, a, z) { const o = []; while (a < z && !(b[a] === 0 && b[a + 1] === 0)) { const [t, ca, cz, f] = der(b, a); o.push([t, ca, cz]); a = f; } return o; }
function ottetti(b, t, a, z) {
  if (t === 0x04) return [b.subarray(a, z)];
  return figli(b, a, z).flatMap(([tt, aa, zz]) => ottetti(b, tt, aa, zz));
}
function estraiP7m(b) {
  if (b[0] !== 0x30) {
    const t = new TextDecoder('latin1').decode(b).replace(/-----[^-]+-----|\s/g, '');
    try { b = Uint8Array.from(atob(t), (c) => c.charCodeAt(0)); } catch (e) { throw new Error('File .p7m non riconosciuto'); }
  }
  let [, a, z] = der(b, 0);
  [, a, z] = figli(b, a, z)[1];
  [, a, z] = figli(b, a, z)[0];
  const sd = figli(b, a, z);
  [, a, z] = sd[2];
  const eci = figli(b, a, z);
  if (eci.length < 2) throw new Error("Firma 'detached': il documento non è contenuto nel .p7m");
  [, a, z] = eci[1];
  const [t, a2, z2] = figli(b, a, z)[0];
  const parti = ottetti(b, t, a2, z2);
  const out = new Uint8Array(parti.reduce((s, p) => s + p.length, 0)); let o = 0; for (const p of parti) { out.set(p, o); o += p.length; }
  const cn = [];
  for (let i = 0; i + 7 < b.length; i++) {
    if (b[i] === 6 && b[i + 1] === 3 && b[i + 2] === 0x55 && b[i + 3] === 4 && b[i + 4] === 3 && [0x0c, 0x13, 0x14, 0x1e].includes(b[i + 5])) {
      const n = b[i + 6], v = b.subarray(i + 7, i + 7 + n);
      let s; try { s = new TextDecoder('utf-8', { fatal: true }).decode(v); } catch (e) { s = new TextDecoder('latin1').decode(v); }
      if (!/\bCA\b|S\.p\.A|Certification|Qualified|TSA|Root|Time/i.test(s) && !cn.includes(s)) cn.push(s);
    }
  }
  return [out, cn];
}

// ------------------------------------------------------------------ salvataggio / condivisione (foglio di condivisione dell'iPad: Stampa, AirDrop, File…)
// App web autonoma: foglio di condivisione del sistema (navigator.share: Stampa, AirDrop, Drive, Gmail…)
// e, dove non c'è, scaricamento del file nella cartella Download.
const EST_OK = 'gif png jpg jpeg webp mp4 webm mov txt json md docx pptx csv html svg pdf xlsx zip mp3 m4a tif tiff dwg dxf ifc doc xls ppt dgn p7m rtf xml'.split(' ');
const MIME = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', txt: 'text/plain', csv: 'text/csv', zip: 'application/zip',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' };
async function condividi(dati, nome) {
  const blob = dati instanceof Blob ? dati : new Blob([dati]);
  const file = new File([blob], nome, { type: MIME[estDi(nome)] || blob.type || 'application/octet-stream' });
  if (navigator.canShare && navigator.share) {
    let ok = false; try { ok = navigator.canShare({ files: [file] }); } catch (e) { ok = false; }
    if (ok) {
      try { await navigator.share({ files: [file], title: nome }); return; }
      catch (e) { if (e && e.name === 'AbortError') throw new Error('Operazione annullata.'); }
    }
  }
  const u = URL.createObjectURL(file); const a = document.createElement('a'); a.href = u; a.download = nome;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
}

// ------------------------------------------------------------------ ponte per i moduli IFC e CAD (pagine nello stesso sito, in iframe)
window.PV = {
  async leggi(rel) { return (await blobDi(rel)).arrayBuffer(); },
  elencoIFC() {
    return [...FONTE.voci].filter(([r]) => /\.ifc$/i.test(r)).map(([r, v]) => {
      const i = r.lastIndexOf('/');
      return { nome: r.slice(i + 1), cartella: i < 0 ? '' : r.slice(0, i), percorso: r, kB: Math.round(v.size / 1024).toLocaleString('it-IT'),
        data: v.mtime ? new Date(v.mtime * 1000).toLocaleString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '' };
    }).sort((a, b) => a.percorso.localeCompare(b.percorso, 'it', { numeric: true }));
  },
  async condividiPNG(dataUrl, nome) {
    const blob = await (await fetch(dataUrl)).blob();
    return condividi(blob, nome.replace(/\.[^.]+$/, '') + '_vista.png');
  },
};

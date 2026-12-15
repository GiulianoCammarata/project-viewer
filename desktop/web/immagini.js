// Project Viewer – visualizzatore immagini
// immagini.js 1.2 – 15/12/2026
// PNG, JPEG, GIF (anche animate), BMP, WEBP, SVG, ICO, AVIF nativi; TIFF anche multipagina (UTIF.js + pako);
// HEIC/HEIF delle foto da telefono (libheif-js, caricato solo quando serve).
// Zoom con la rotella sul punto, trascinamento, rotazione di 90°, adatta / 1:1, immagine precedente / successiva
// della stessa cartella (← →), dati della foto (EXIF: fotocamera, data, esposizione, GPS), esporta PNG.
'use strict';

(function () {
  const NATIVE = ['png', 'jpg', 'jpeg', 'jfif', 'gif', 'bmp', 'webp', 'svg', 'ico', 'avif'];
  const TIFF = ['tif', 'tiff'], HEIC = ['heic', 'heif'];
  window.EST_IMMAGINI = NATIVE.concat(TIFF, HEIC);

  const carica = (src) => new Promise((ok, ko) => {
    if (document.querySelector(`script[src="${src}"]`)) return ok();
    const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => ko(new Error('Libreria non trovata: ' + src)); document.head.append(s);
  });
  const blobDaCanvas = (c) => new Promise((ok) => c.toBlob(ok, 'image/png'));

  // ---------------------------------------------------------------- decodifica TIFF / HEIC -> pagine (canvas)
  async function pagineTIFF(buf) {
    await carica('lib/pako_inflate.min.js'); await carica('lib/utif.js');
    const ifds = UTIF.decode(buf).filter((i) => i.t256 && i.t257);
    if (!ifds.length) throw new Error('TIFF senza immagini leggibili');
    return ifds.slice(0, 200).map((ifd, n) => ({
      nome: 'Pagina ' + (n + 1), w: ifd.t256[0], h: ifd.t257[0], tag: ifd,
      disegna() {
        UTIF.decodeImage(buf, ifd);
        const rgba = UTIF.toRGBA8(ifd), c = document.createElement('canvas');
        c.width = ifd.width; c.height = ifd.height;
        c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(rgba.buffer, rgba.byteOffset, rgba.length), ifd.width, ifd.height), 0, 0);
        return c;
      },
    }));
  }
  async function pagineHEIC(buf) {
    await carica('lib/libheif/libheif-bundle.js');
    if (!window.__heif) {                               // il pacchetto espone una fabbrica: modulo creato una sola volta
      let M = typeof window.libheif === 'function' ? window.libheif() : window.libheif;
      if (M && typeof M.then === 'function') M = await M;
      if (M && M.ready && typeof M.ready.then === 'function') await M.ready;
      window.__heif = M;
    }
    const L = window.__heif;
    const imm = new L.HeifDecoder().decode(new Uint8Array(buf));
    if (!imm || !imm.length) throw new Error('HEIC: nessuna immagine decodificata');
    return imm.map((im, n) => ({
      nome: imm.length > 1 ? 'Immagine ' + (n + 1) : '', w: im.get_width(), h: im.get_height(),
      async disegna() {
        const w = im.get_width(), h = im.get_height(), c = document.createElement('canvas'); c.width = w; c.height = h;
        const ctx = c.getContext('2d'), id = ctx.createImageData(w, h);
        await new Promise((ok, ko) => im.display(id, (d) => d ? ok() : ko(new Error('Errore di decodifica HEIC'))));
        ctx.putImageData(id, 0, 0); return c;
      },
    }));
  }

  // ---------------------------------------------------------------- dati della foto (EXIF JPEG/TIFF, testo PNG)
  const TAGS = { 0x010F: 'Marca', 0x0110: 'Modello', 0x0112: 'Orientamento', 0x011A: 'Risoluzione X', 0x0131: 'Programma', 0x0132: 'Data modifica', 0x013B: 'Autore', 0x8298: 'Copyright',
    0x829A: 'Tempo di esposizione', 0x829D: 'Diaframma f/', 0x8827: 'ISO', 0x9003: 'Data scatto', 0x920A: 'Lunghezza focale (mm)', 0xA405: 'Focale equivalente 35 mm', 0x9209: 'Flash',
    0xA434: 'Obiettivo', 0x010E: 'Descrizione', 0xA002: 'Larghezza (px)', 0xA003: 'Altezza (px)' };
  function exifTIFF(dv, t0) {
    const le = dv.getUint16(t0) === 0x4949, u16 = (o) => dv.getUint16(t0 + o, le), u32 = (o) => dv.getUint32(t0 + o, le);
    const out = {}, gps = {};
    const val = (o) => {
      const tipo = u16(o + 2), n = u32(o + 4), dim = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8, 4, 8][tipo] || 1, tot = dim * n;
      const p = tot <= 4 ? o + 8 : u32(o + 8);
      if (tipo === 2) { let s = ''; for (let i = 0; i < n - 1 && t0 + p + i < dv.byteLength; i++) s += String.fromCharCode(dv.getUint8(t0 + p + i)); return s.trim(); }
      const v = [];
      for (let i = 0; i < Math.min(n, 8); i++) {
        if (tipo === 3) v.push(u16(p + 2 * i)); else if (tipo === 4) v.push(u32(p + 4 * i));
        else if (tipo === 5 || tipo === 10) { const a = tipo === 5 ? u32(p + 8 * i) : dv.getInt32(t0 + p + 8 * i, le), b = tipo === 5 ? u32(p + 8 * i + 4) : dv.getInt32(t0 + p + 8 * i + 4, le); v.push(b ? a / b : 0); }
        else v.push(dv.getUint8(t0 + p + i));
      }
      return v.length === 1 ? v[0] : v;
    };
    const ifd = (o, dest, mappa) => {
      if (!o || t0 + o + 2 > dv.byteLength) return;
      const n = u16(o);
      for (let i = 0; i < n && i < 500; i++) {
        const e = o + 2 + 12 * i, tag = u16(e);
        try {
          if (tag === 0x8769) ifd(u32(e + 8), dest, mappa);
          else if (tag === 0x8825) ifd(u32(e + 8), gps, null);
          else if (!mappa) dest[tag] = val(e);
          else if (mappa[tag]) dest[mappa[tag]] = val(e);
        } catch (er) { /* voce non leggibile */ }
      }
    };
    ifd(u32(4), out, TAGS);
    if (gps[2] && gps[4]) {
      const g = (a) => Array.isArray(a) ? a[0] + (a[1] || 0) / 60 + (a[2] || 0) / 3600 : a;
      const lat = g(gps[2]) * (gps[1] === 'S' ? -1 : 1), lon = g(gps[4]) * (gps[3] === 'W' ? -1 : 1);
      out['GPS'] = `${lat.toFixed(6)}, ${lon.toFixed(6)}`; out._gps = [lat, lon];
      if (typeof gps[6] === 'number') out['Quota GPS (m)'] = gps[6].toFixed(1);
    }
    if (typeof out['Tempo di esposizione'] === 'number') { const t = out['Tempo di esposizione']; out['Tempo di esposizione'] = t >= 1 ? t + ' s' : '1/' + Math.round(1 / t) + ' s'; }
    for (const k of ['Diaframma f/', 'Lunghezza focale (mm)']) if (typeof out[k] === 'number') out[k] = out[k].toFixed(1).replace('.', ',');
    if (Array.isArray(out['Obiettivo'])) delete out['Obiettivo'];
    if (typeof out['Flash'] === 'number') out['Flash'] = out['Flash'] & 1 ? 'scattato' : 'no';
    if (out['Orientamento']) out['Orientamento'] = { 1: 'normale', 3: 'ruotata 180°', 6: 'ruotata 90° (applicata)', 8: 'ruotata 270° (applicata)' }[out['Orientamento']] || out['Orientamento'];
    delete out['Risoluzione X'];
    for (const kk of ['Data scatto', 'Data modifica']) { const m = /^(\d{4}):(\d\d):(\d\d) (.*)$/.exec(out[kk] || ''); if (m) out[kk] = `${m[3]}/${m[2]}/${m[1]} ${m[4]}`; }
    return out;
  }
  function datiFoto(buf, est) {
    const dv = new DataView(buf);
    try {
      if (dv.getUint16(0) === 0xFFD8) {                // JPEG: segmento APP1 Exif
        let o = 2;
        while (o + 4 < dv.byteLength) {
          const m = dv.getUint16(o), len = dv.getUint16(o + 2);
          if (m === 0xFFE1 && dv.getUint32(o + 4) === 0x45786966) return exifTIFF(dv, o + 10);
          if ((m & 0xFF00) !== 0xFF00 || m === 0xFFDA) break;
          o += 2 + len;
        }
      } else if (TIFF.includes(est)) return exifTIFF(dv, 0);
      else if (dv.getUint32(0) === 0x89504E47) {       // PNG: testi tEXt / iTXt
        const out = {}; let o = 8; const td = new TextDecoder('latin1');
        while (o + 8 < dv.byteLength) {
          const len = dv.getUint32(o), tipo = td.decode(new Uint8Array(buf, o + 4, 4));
          if (tipo === 'tEXt' || tipo === 'iTXt') { const t = new TextDecoder(tipo === 'iTXt' ? 'utf-8' : 'latin1').decode(new Uint8Array(buf, o + 8, Math.min(len, 4000))); const [k, ...r] = t.split('\0'); out[k] = r.filter(Boolean).pop() || ''; }
          if (tipo === 'pHYs' && dv.getUint8(o + 16) === 1) out['Risoluzione (dpi)'] = Math.round(dv.getUint32(o + 8) * 0.0254);
          if (tipo === 'IEND') break;
          o += 12 + len;
        }
        return out;
      }
    } catch (e) { /* dati non leggibili */ }
    return {};
  }

  // ---------------------------------------------------------------- vista
  VISTE.img = async function (s, f, src) {
    attesa(s, 'Apertura dell\'immagine…');
    const est = f.est;
    let buf = null, pagine = null;
    const serveBuf = TIFF.includes(est) || HEIC.includes(est) || ['jpg', 'jpeg', 'jfif', 'png'].includes(est);
    if (serveBuf) buf = await (await fetch(src)).arrayBuffer();
    if (TIFF.includes(est)) pagine = await pagineTIFF(buf);
    else if (HEIC.includes(est)) pagine = await pagineHEIC(buf);
    const dati = buf ? datiFoto(buf, est) : {};
    if (pagine && pagine[0].tag) {                     // TIFF: dati dai tag
      const t = pagine[0].tag;
      for (const [k, n] of [['Marca', 't271'], ['Modello', 't272'], ['Programma', 't305'], ['Data modifica', 't306'], ['Descrizione', 't270']]) if (t[n] && !dati[k]) dati[k] = String(t[n][0] ?? t[n]);
      dati['Compressione'] = { 1: 'nessuna', 2: 'CCITT', 3: 'CCITT G3', 4: 'CCITT G4', 5: 'LZW', 6: 'JPEG (vecchio)', 7: 'JPEG', 8: 'Deflate', 32773: 'PackBits', 32946: 'Deflate' }[t.t259?.[0]] || t.t259?.[0];
    }

    const box = el('div', { class: 'img-box' });
    const img = el('img', { alt: f.nome, draggable: 'false', style: 'transform-origin:0 0' });
    const info = el('div', { class: 'img-info', style: 'display:none' });
    const nav = el('div', { class: 'img-nav' });
    box.append(img, info, nav);
    s.vista.innerHTML = ''; s.vista.style.overflow = 'hidden'; s.vista.append(box);
    let auto = true, k = 1, cx = 0, cy = 0, rot = 0, W0 = 0, H0 = 0, urlBlob = null, pag = 0;
    const lib = () => { if (urlBlob) URL.revokeObjectURL(urlBlob); urlBlob = null; };
    s.chiusura = lib;
    const dims = () => rot % 180 ? [H0, W0] : [W0, H0];
    const applica = () => { img.style.transform = `translate(${cx}px,${cy}px) scale(${k}) rotate(${rot}deg) translate(${-W0 / 2}px,${-H0 / 2}px)`; zoomTxt.textContent = Math.round(k * 100) + ' %'; };
    const adatta = () => { auto = true; const W = box.clientWidth, H = box.clientHeight, [w, h] = dims(); k = Math.min(W / (w || 1), H / (h || 1), 1) * 0.98; cx = W / 2; cy = H / 2; applica(); };
    const unoAuno = () => { auto = false; k = 1; cx = box.clientWidth / 2; cy = box.clientHeight / 2; applica(); };
    const zoom = (f2, px = box.clientWidth / 2, py = box.clientHeight / 2) => { auto = false; const k2 = Math.min(64, Math.max(0.01, k * f2)); cx = px - (px - cx) * k2 / k; cy = py - (py - cy) * k2 / k; k = k2; applica(); };
    box.onwheel = (e) => { e.preventDefault(); const r = box.getBoundingClientRect(); zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - r.left, e.clientY - r.top); };
    let tr = null;
    box.onpointerdown = (e) => { if (e.target.closest('.img-info,.img-nav')) return; tr = [e.clientX - cx, e.clientY - cy]; box.setPointerCapture(e.pointerId); box.style.cursor = 'grabbing'; };
    box.onpointermove = (e) => { if (tr) { auto = false; cx = e.clientX - tr[0]; cy = e.clientY - tr[1]; applica(); } };
    box.onpointerup = () => { tr = null; box.style.cursor = ''; };
    box.ondblclick = (e) => { if (!e.target.closest('.img-info,.img-nav')) adatta(); };
    new ResizeObserver(() => { if (W0 && box.clientWidth > 0 && auto) adatta(); }).observe(box);   // 1.1: anche nei riquadri non attivi

    async function mostra(n) {
      pag = n;
      if (pagine) {
        const c = await pagine[n].disegna(); W0 = c.width; H0 = c.height;
        lib(); urlBlob = URL.createObjectURL(await blobDaCanvas(c)); img.src = urlBlob;
      } else img.src = src;
      await img.decode().catch(() => {});
      if (!pagine) { W0 = img.naturalWidth || 800; H0 = img.naturalHeight || 600; if (f.est === 'svg' && (!img.naturalWidth)) { W0 = 800; H0 = 600; } }
      adatta(); scriviInfo();
    }
    function scriviInfo() {
      const righe = [['File', f.nome], ['Formato', f.est.toUpperCase() + (pagine && pagine.length > 1 ? ` · ${pagine.length} pagine` : '')], ['Dimensioni', `${W0} × ${H0} px` + (W0 * H0 > 1e6 ? ` (${(W0 * H0 / 1e6).toFixed(1).replace('.', ',')} Mpx)` : '')], ['Peso', kB(f.size || 0)]];
      for (const [kk, v] of Object.entries(dati)) if (!kk.startsWith('_') && v !== '' && v != null) righe.push([kk, String(v)]);
      info.innerHTML = '<b>Dati dell\'immagine</b><table>' + righe.map(([a, b]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join('') + '</table>' +
        (dati._gps ? `<div class="nota">Posizione dello scatto: ${dati._gps.map((x) => x.toFixed(5)).join(', ')} (copiala in una mappa)</div>` : '') +
        (Object.keys(dati).length ? '' : '<div class="nota">Nessun dato EXIF nel file.</div>');
    }

    // barra
    const zoomTxt = el('span', { class: 'img-zoom', title: 'Ingrandimento' });
    s.azioni.push(
      bottone('−', () => zoom(1 / 1.25), 'Riduci'), zoomTxt, bottone('+', () => zoom(1.25), 'Ingrandisci'),
      bottone('Adatta', adatta, 'Adatta alla finestra (doppio clic, tasto 0)'), bottone('1:1', unoAuno, 'Dimensione reale (tasto 1)'),
      bottone('⟲', () => { rot = (rot + 270) % 360; adatta(); }, 'Ruota a sinistra di 90° (tasto L) – solo la vista, il file non cambia'),
      bottone('⟳', () => { rot = (rot + 90) % 360; adatta(); }, 'Ruota a destra di 90° (tasto R) – solo la vista, il file non cambia'),
      bottone('ℹ Dati', (e) => { const v = info.style.display === 'none'; info.style.display = v ? '' : 'none'; e.target.setAttribute('aria-pressed', String(v)); }, 'Dati dell\'immagine: dimensioni, fotocamera, data dello scatto, esposizione, posizione GPS (tasto I)'));
    if (pagine && pagine.length > 1) {
      const sel = el('select', { title: 'Pagina del TIFF', onchange: () => mostra(+sel.value) }, ...pagine.map((p, i) => el('option', { value: i, text: p.nome || 'Immagine ' + (i + 1) })));
      s.azioni.push(sel);
    }
    // 1.2: TIFF georeferenziato (GeoTIFF) -> apribile come mappa con coordinate, scala e misure
    const geoTag = pagine?.[0]?.tag && (pagine[0].tag.t33922 || pagine[0].tag.t34264 || pagine[0].tag.t34735);
    if (geoTag && VISTE.mappa) s.azioni.unshift(bottone('🗺 Apri come mappa', () => { s.chiusura?.(); s.azioni = []; s.tasti = null; VISTE.mappa(s, f, src); attiva_(s); }, 'GeoTIFF: mostra l\'immagine georeferenziata con coordinate, scala grafica e misure'));
    if (pagine) s.azioni.push(bottone('⇩ PNG', async () => { const c = await pagine[pag].disegna(); const a = el('a', { href: URL.createObjectURL(await blobDaCanvas(c)), download: f.nome.replace(/\.[^.]+$/, '') + (pagine.length > 1 ? '_p' + (pag + 1) : '') + '.png' }); document.body.append(a); a.click(); a.remove(); }, 'Salva una copia PNG (il file originale resta intatto)'));
    // immagini della stessa cartella (← →)
    const vicine = f.daArchivio ? [] : FILES.filter((g) => g.dir === f.dir && (window.EST_IMMAGINI || []).includes(g.est)).sort((a, b) => a.nome.localeCompare(b.nome, 'it', { numeric: true }));
    const i0 = vicine.findIndex((g) => g.rel === f.rel);
    const vai = (d) => { const g = vicine[(i0 + d + vicine.length) % vicine.length]; if (!g || g.rel === f.rel) return; const i = schede.indexOf(s); chiudi(s); apriFile(g); const sn = schede[schede.length - 1]; if (sn && i >= 0 && i < schede.length - 1) { /* resta in coda */ } };
    if (vicine.length > 1) {
      nav.append(el('button', { class: 'img-freccia', text: '‹', title: 'Immagine precedente della cartella (←)', onclick: () => vai(-1) }),
        el('span', { text: `${i0 + 1} / ${vicine.length}` }),
        el('button', { class: 'img-freccia', text: '›', title: 'Immagine successiva della cartella (→)', onclick: () => vai(1) }));
    } else nav.style.display = 'none';
    s.tasti = (e) => {
      if (e.target.closest('input,select,textarea')) return;
      const t = e.key;
      if (t === 'ArrowLeft' && vicine.length > 1) vai(-1); else if (t === 'ArrowRight' && vicine.length > 1) vai(1);
      else if (t === 'r' || t === 'R') { rot = (rot + 90) % 360; adatta(); } else if (t === 'l' || t === 'L') { rot = (rot + 270) % 360; adatta(); }
      else if (t === '0') adatta(); else if (t === '1') unoAuno(); else if (t === '+') zoom(1.25); else if (t === '-') zoom(1 / 1.25);
      else if (t === 'i' || t === 'I') info.style.display = info.style.display === 'none' ? '' : 'none';
      else return;
      e.preventDefault();
    };
    if (attiva === s) attiva_(s);
    await mostra(0);
    s.stampa = async () => {
      const c = document.createElement('canvas'), [w, h] = dims(), scala = Math.min(1, 6000 / Math.max(w, h));
      c.width = w * scala; c.height = h * scala;
      const ctx = c.getContext('2d'); ctx.translate(c.width / 2, c.height / 2); ctx.rotate(rot * Math.PI / 180); ctx.drawImage(img, -W0 * scala / 2, -H0 * scala / 2, W0 * scala, H0 * scala);
      stampaHTML(f.nome, `<img src="${c.toDataURL('image/jpeg', 0.92)}" style="max-width:100%;max-height:98vh;display:block;margin:auto">`, '@page{margin:8mm}');
    };
  };
  addEventListener('keydown', (e) => { if (attiva?.tasti && !e.ctrlKey && !e.metaKey && !e.altKey && document.activeElement?.tagName !== 'INPUT') attiva.tasti(e); });
})();

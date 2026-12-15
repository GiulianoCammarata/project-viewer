// Project Viewer & Organizer – PDF -> DXF (e DWG) vettoriale
// pdfdxf.js 1.0 – 15/12/2026
// Legge le linee, le curve e i testi VETTORIALI del PDF con pdf.js (nessun programma esterno) e scrive un DXF R12
// (POLYLINE, TEXT, un layer per colore + PDF_TESTI). Il PDF del progetto non cambia: il DXF va in Download\Project Viewer\DXF;
// il DWG si ottiene con lo stesso programma scelto in «⇄ Salva come DWG» (ODA File Converter, AutoCAD, nanoCAD…).
// Limiti: i PDF fatti di immagini (scansioni) non hanno vettori; retini e campiture diventano contorni; i caratteri
// disegnati come curve (testo convertito in tracciati) restano linee.
'use strict';
(function () {
  const $ = (id) => document.getElementById(id);
  const MM = 25.4 / 72;                                   // 1 punto PDF = 0,3528 mm
  const leggiOpz = () => { try { return Object.assign({ unita: 'carta', scala: 100, testi: true, riemp: true, perPagina: false, dwg: false, pagine: '' }, JSON.parse(localStorage.getItem('pv-pdfdxf') || '{}')); } catch (e) { return { unita: 'carta', scala: 100, testi: true, riemp: true, perPagina: false, dwg: false, pagine: '' }; } };
  const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
  const app = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

  // colori AutoCAD (ACI) di base per avvicinare il colore RGB del PDF
  const ACI = [[1, 255, 0, 0], [2, 255, 255, 0], [3, 0, 255, 0], [4, 0, 255, 255], [5, 0, 0, 255], [6, 255, 0, 255], [7, 0, 0, 0], [8, 128, 128, 128], [9, 192, 192, 192],
    [10, 255, 127, 127], [30, 255, 127, 0], [40, 255, 191, 0], [50, 255, 255, 127], [94, 0, 127, 0], [130, 0, 127, 255], [150, 0, 63, 127], [174, 0, 0, 127], [210, 127, 0, 127], [14, 127, 0, 0], [34, 127, 63, 0], [250, 51, 51, 51], [252, 102, 102, 102], [254, 204, 204, 204]];
  function aci(rgb) {
    let best = 7, d0 = 1e9;
    for (const [n, r, g, b] of ACI) { const d = (r - rgb[0]) ** 2 + (g - rgb[1]) ** 2 + (b - rgb[2]) ** 2; if (d < d0) { d0 = d; best = n; } }
    return best;
  }
  const hex = (rgb) => rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase();
  function rgbDa(args) {                                   // setStrokeRGBColor/setFillRGBColor: [r,g,b] 0-255 o stringa '#rrggbb'
    if (typeof args[0] === 'string') { const h = args[0].replace('#', ''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
    return [args[0], args[1], args[2]].map((v) => (v <= 1 && args.every((x) => x <= 1) ? v * 255 : v));
  }

  // ------------------------------------------------------------------ lettura della pagina
  async function leggiPagina(pdfjs, pag) {
    const OPS = pdfjs.OPS, ol = await pag.getOperatorList();
    const vp = pag.getViewport({ scale: 1 }), [x0, y0] = [pag.view[0], pag.view[1]];
    let ctm = [1, 0, 0, 1, 0, 0], st = { s: [0, 0, 0], f: [0, 0, 0], w: 0.25 }; const pila = [];
    let percorso = [];                                     // sottopercorsi: [[x,y],...] in spazio pagina
    const linee = [];                                      // {pts, chiuso, rgb, w, riemp}
    const fine = (tratto, riemp) => {
      for (const sp of percorso) if (sp.pts.length > 1) linee.push({ pts: sp.pts, chiuso: sp.chiuso, rgb: tratto ? st.s : st.f, w: st.w, riemp: !tratto });
      percorso = [];
    };
    const curva = (sp, p0, c1, c2, p3) => { for (let i = 1; i <= 8; i++) { const t = i / 8, u = 1 - t; sp.pts.push([u * u * u * p0[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * p3[1]]); } };
    for (let i = 0; i < ol.fnArray.length; i++) {
      const fn = ol.fnArray[i], a = ol.argsArray[i];
      switch (fn) {
        case OPS.save: pila.push([ctm, { ...st }]); break;
        case OPS.restore: if (pila.length) [ctm, st] = pila.pop(); break;
        case OPS.transform: ctm = mul(ctm, a); break;
        case OPS.paintFormXObjectBegin: pila.push([ctm, { ...st }]); if (a[0]) ctm = mul(ctm, a[0]); break;
        case OPS.paintFormXObjectEnd: if (pila.length) [ctm, st] = pila.pop(); break;
        case OPS.setLineWidth: st.w = a[0]; break;
        case OPS.setStrokeRGBColor: st.s = rgbDa(a); break;
        case OPS.setFillRGBColor: st.f = rgbDa(a); break;
        case OPS.setStrokeGray: st.s = [a[0] * 255, a[0] * 255, a[0] * 255]; break;
        case OPS.setFillGray: st.f = [a[0] * 255, a[0] * 255, a[0] * 255]; break;
        case OPS.constructPath: {
          const ops = a[0], c = a[1]; let k = 0, sp = percorso[percorso.length - 1], cur = null;
          const P = (x, y) => app(ctm, x, y);
          for (const op of ops) {
            if (op === OPS.moveTo) { sp = { pts: [P(c[k], c[k + 1])], chiuso: false }; percorso.push(sp); cur = [c[k], c[k + 1]]; k += 2; }
            else if (op === OPS.lineTo) { if (!sp) { sp = { pts: [], chiuso: false }; percorso.push(sp); } sp.pts.push(P(c[k], c[k + 1])); cur = [c[k], c[k + 1]]; k += 2; }
            else if (op === OPS.curveTo) { const p0 = sp.pts[sp.pts.length - 1]; curva(sp, p0, P(c[k], c[k + 1]), P(c[k + 2], c[k + 3]), P(c[k + 4], c[k + 5])); cur = [c[k + 4], c[k + 5]]; k += 6; }
            else if (op === OPS.curveTo2) { const p0 = sp.pts[sp.pts.length - 1]; curva(sp, p0, p0, P(c[k], c[k + 1]), P(c[k + 2], c[k + 3])); cur = [c[k + 2], c[k + 3]]; k += 4; }
            else if (op === OPS.curveTo3) { const p0 = sp.pts[sp.pts.length - 1], p3 = P(c[k + 2], c[k + 3]); curva(sp, p0, P(c[k], c[k + 1]), p3, p3); cur = [c[k + 2], c[k + 3]]; k += 4; }
            else if (op === OPS.closePath) { if (sp) { sp.chiuso = true; } }
            else if (op === OPS.rectangle) {
              const [x, y, w, h] = [c[k], c[k + 1], c[k + 2], c[k + 3]]; k += 4;
              sp = { pts: [P(x, y), P(x + w, y), P(x + w, y + h), P(x, y + h)], chiuso: true }; percorso.push(sp);
            }
          }
          break;
        }
        case OPS.stroke: case OPS.closeStroke: if (fn === OPS.closeStroke) percorso.forEach((s) => (s.chiuso = true)); fine(true); break;
        case OPS.fill: case OPS.eoFill: fine(false, true); break;
        case OPS.fillStroke: case OPS.eoFillStroke: case OPS.closeFillStroke: case OPS.closeEOFillStroke: fine(true); break;
        case OPS.endPath: percorso = []; break;            // percorsi di ritaglio (clip): non si disegnano
        default: break;
      }
    }
    const testi = [];
    const tc = await pag.getTextContent();
    for (const it of tc.items) {
      if (!it.str || !it.str.trim()) continue;
      const m = it.transform, h = Math.hypot(m[2], m[3]) || Math.hypot(m[0], m[1]);
      testi.push({ x: m[4], y: m[5], h, rot: Math.atan2(m[1], m[0]) * 180 / Math.PI, s: it.str, w: it.width });
    }
    return { linee, testi, x0, y0, larg: pag.view[2] - pag.view[0], alt: pag.view[3] - pag.view[1], rot: vp.rotation };
  }

  // ------------------------------------------------------------------ scrittura DXF R12
  // larghezza del testo in Arial (stile PDF del DXF): il fattore di larghezza fa coincidere la riga con quella del PDF
  let _ctx = null;
  function fattore(t) {
    if (!t.w || !t.h) return 1;
    _ctx ??= document.createElement('canvas').getContext('2d'); _ctx.font = '100px Arial, Helvetica, sans-serif';
    const w = _ctx.measureText(t.s).width / 100 * t.h; if (!w) return 1;
    const f = t.w / w; return f > 0.25 && f < 4 ? f : 1;
  }
  function dxfTesto(s) {
    let o = '';
    for (const ch of s) { const c = ch.codePointAt(0); o += c < 32 ? ' ' : c < 128 ? ch : '\\U+' + c.toString(16).toUpperCase().padStart(4, '0'); }
    return o;
  }
  function scriviDxf(pagine, o) {
    const k = o.unita === 'carta' ? MM : MM * o.scala / 1000;          // mm sulla carta, oppure metri reali alla scala 1:N
    const L = [], layer = new Map(); let nEnt = 0;
    const g = (c, v) => L.push(String(c), String(v));
    const num = (v) => (Math.round(v * 1e6) / 1e6).toString();
    const lay = (rgb, testo) => { const n = testo ? 'PDF_TESTI' : 'PDF_' + hex(rgb); if (!layer.has(n)) layer.set(n, testo ? 7 : aci(rgb)); return n; };
    let dx = 0; const corpo = [];
    for (const p of pagine) {
      const X = (x) => (x - p.x0) * k + dx, Y = (y) => (y - p.y0) * k;
      for (const l of p.linee) {
        if (l.riemp && !o.riemp) continue;
        const n = lay(l.rgb), pts = l.pts;
        if (pts.length === 2 && !l.chiuso) { corpo.push(['LINE', n, pts]); nEnt++; continue; }
        corpo.push(['POLY', n, pts, l.chiuso]); nEnt++;
      }
      if (o.testi) for (const t of p.testi) { corpo.push(['TEXT', lay(null, true), [[t.x, t.y]], t]); nEnt++; }
      // contorno del foglio
      corpo.push(['POLY', 'PDF_FOGLIO', [[p.x0, p.y0], [p.x0 + p.larg, p.y0], [p.x0 + p.larg, p.y0 + p.alt], [p.x0, p.y0 + p.alt]], true]); layer.set('PDF_FOGLIO', 8);
      for (const e of corpo.splice(0)) {
        const pts = e[2].map(([x, y]) => [X(x), Y(y)]);
        if (e[0] === 'LINE') { g(0, 'LINE'); g(8, e[1]); g(10, num(pts[0][0])); g(20, num(pts[0][1])); g(30, 0); g(11, num(pts[1][0])); g(21, num(pts[1][1])); g(31, 0); }
        else if (e[0] === 'POLY') {
          g(0, 'POLYLINE'); g(8, e[1]); g(66, 1); g(10, 0); g(20, 0); g(30, 0); g(70, e[3] ? 1 : 0);
          for (const [x, y] of pts) { g(0, 'VERTEX'); g(8, e[1]); g(10, num(x)); g(20, num(y)); g(30, 0); }
          g(0, 'SEQEND'); g(8, e[1]);
        } else {
          const t = e[3]; g(0, 'TEXT'); g(8, e[1]); g(10, num(pts[0][0])); g(20, num(pts[0][1])); g(30, 0); g(40, num(Math.max(t.h * 0.716 * k, 1e-4)));   /* nel CAD l'altezza è quella delle maiuscole (Arial: 0,716 del corpo) */ g(1, dxfTesto(t.s)); if (Math.abs(t.rot) > 0.01) g(50, num(t.rot)); const fw = fattore(t); if (Math.abs(fw - 1) > 0.02) g(41, num(fw)); g(7, 'PDF');
        }
      }
      dx += (p.larg + 20 / MM) * k;                       // pagina successiva a destra, 20 mm di distacco (in carta)
    }
    const H = [];
    const h = (c, v) => H.push(String(c), String(v));
    h(0, 'SECTION'); h(2, 'HEADER'); h(9, '$ACADVER'); h(1, 'AC1009'); h(9, '$DWGCODEPAGE'); h(3, 'ANSI_1252'); h(9, '$INSUNITS'); h(70, o.unita === 'carta' ? 4 : 6); h(0, 'ENDSEC');
    h(0, 'SECTION'); h(2, 'TABLES'); h(0, 'TABLE'); h(2, 'LAYER'); h(70, layer.size + 1);
    for (const [n, c] of [['0', 7], ...layer]) { h(0, 'LAYER'); h(2, n); h(70, 0); h(62, c); h(6, 'CONTINUOUS'); }
    h(0, 'ENDTAB');
    h(0, 'TABLE'); h(2, 'STYLE'); h(70, 2);
    for (const [n, fnt] of [['STANDARD', 'txt'], ['PDF', 'arial.ttf']]) { h(0, 'STYLE'); h(2, n); h(70, 0); h(40, 0); h(41, 1); h(50, 0); h(71, 0); h(42, 2.5); h(3, fnt); h(4, ''); }
    h(0, 'ENDTAB'); h(0, 'ENDSEC'); h(0, 'SECTION'); h(2, 'ENTITIES');
    const fineS = ['0', 'ENDSEC', '0', 'EOF'];
    return { testo: H.concat(L, fineS).join('\r\n') + '\r\n', nEnt, nLayer: layer.size };
  }

  function elencoPagine(s, n) {
    if (!s.trim()) return [...Array(n).keys()].map((i) => i + 1);
    const out = new Set();
    for (const p of s.split(/[,;\s]+/)) { const m = p.match(/^(\d+)(?:-(\d+))?$/); if (!m) continue; for (let i = +m[1]; i <= +(m[2] || m[1]); i++) if (i >= 1 && i <= n) out.add(i); }
    return [...out].sort((a, b) => a - b);
  }
  async function salvaDl(testo, nome) {
    const r = await (await fetch(`/api/salva_download?dir=DXF&n=${encodeURIComponent(nome)}`, { method: 'POST', body: new TextEncoder().encode(testo), headers: { 'Content-Type': 'application/octet-stream' } })).json();
    if (r.errore) throw new Error(r.errore); return r.file;
  }

  // ------------------------------------------------------------------ conversione (anche per l'automazione)
  async function converti(f, o = leggiOpz(), avanz = () => {}) {
    const pdfjs = await caricaPdfjs();
    const doc = await pdfjs.getDocument({ data: await byteDi(f, 300e6), isEvalSupported: false }).promise;
    const nums = elencoPagine(o.pagine || '', doc.numPages), base = f.nome.replace(/\.[^.]+$/, ''), pagine = [], file = [];
    let vett = 0;
    for (const [i, n] of nums.entries()) {
      avanz(`Pagina ${n} (${i + 1}/${nums.length})…`);
      const p = await leggiPagina(pdfjs, await doc.getPage(n)); p.n = n; vett += p.linee.length; pagine.push(p);
    }
    if (!vett) throw new Error('Il PDF non contiene linee vettoriali (probabilmente è una scansione o un\'immagine): non si può convertire in DXF.');
    const gruppi = o.perPagina && pagine.length > 1 ? pagine.map((p) => [p]) : [pagine];
    let nEnt = 0;
    for (const gr of gruppi) {
      const d = scriviDxf(gr, o); nEnt += d.nEnt;
      const nome = base + (gruppi.length > 1 ? `_pag${String(gr[0].n).padStart(2, '0')}` : '') + '.dxf';
      file.push(await salvaDl(d.testo, nome));
    }
    const dwg = [];
    if (o.dwg) {
      const od = window.PV_DWG ? window.PV_DWG.leggi() : { motore: 'oda', ver: '2018', exe: '' };
      for (const fx of file) {
        avanz('Creazione del DWG…');
        const r = await api('dxf_dwg', { dl: fx, motore: od.motore || 'oda', ver: od.ver || '2018', exe: od.exe || '' });
        if (r.errore) throw new Error('DXF creato, ma il DWG no: ' + r.errore); dwg.push(r.file);
      }
    }
    return { file, dwg, nEnt, nPag: pagine.length };
  }

  function finestra(f) {
    const vecchio = $('dlg-pdfdxf'); if (vecchio) vecchio.remove();
    const o = leggiOpz();
    const selU = el('select', {}, el('option', { value: 'carta', text: 'Millimetri sulla carta (1 mm del foglio = 1 unità)' }), el('option', { value: 'reale', text: 'Metri reali, alla scala del disegno 1:N' })); selU.value = o.unita;
    const scala = el('input', { type: 'number', min: 1, step: 1, value: o.scala, style: 'width:90px' });
    const rigaScala = el('div', {}, el('label', { text: 'Scala del disegno 1 : ' }), scala, el('span', { class: 'nota', text: '  (es. 100 per 1:100; con più scale nella stessa tavola vale solo per le parti a questa scala)' }));
    const pag = el('input', { value: o.pagine, placeholder: 'tutte (oppure es. 1, 3-5)', style: 'width:220px' });
    const ck = (txt, v, tip) => { const c = el('input', { type: 'checkbox' }); c.checked = v; return [c, el('label', { style: 'display:block;margin:4px 0', title: tip || '' }, c, ' ' + txt)]; };
    const [cT, lT] = ck('Testi come testi DXF (layer PDF_TESTI)', o.testi, 'I testi del PDF diventano TEXT modificabili; il carattere è Arial o quello predefinito del CAD');
    const [cR, lR] = ck('Campiture e riempimenti come contorni', o.riemp, 'Le aree piene del PDF diventano polilinee chiuse (senza tratteggio)');
    const [cP, lP] = ck('Un file DXF per ogni pagina', o.perPagina, 'Altrimenti le pagine sono affiancate nello stesso DXF');
    const [cD, lD] = ck('Crea anche il DWG (programma e versione scelti in «⇄ Salva come DWG»: ODA File Converter, AutoCAD, nanoCAD…)', o.dwg);
    const stato = el('div', { class: 'nota' }), bMostra = el('button', { class: 'b', text: 'Mostra in cartella', style: 'display:none' });
    const mostra = () => { rigaScala.style.display = selU.value === 'reale' ? '' : 'none'; }; selU.onchange = mostra;
    const vai = async () => {
      const opz = { unita: selU.value, scala: Math.max(1, +scala.value || 100), testi: cT.checked, riemp: cR.checked, perPagina: cP.checked, dwg: cD.checked, pagine: pag.value.trim() };
      localStorage.setItem('pv-pdfdxf', JSON.stringify(opz)); bVai.disabled = true;
      try {
        const r = await converti(f, opz, (t) => (stato.textContent = t));
        stato.innerHTML = `Fatto: ${r.file.length} DXF${r.dwg.length ? ` e ${r.dwg.length} DWG` : ''} (${r.nPag} pagine, ${r.nEnt.toLocaleString('it-IT')} entità) in <b>${esc(r.file[0].replace(/[\\/][^\\/]+$/, ''))}</b>.` + (r.dwg.length ? `<br>DWG in <b>${esc(r.dwg[0].replace(/[\\/][^\\/]+$/, ''))}</b>.` : '');
        bMostra.style.display = ''; bMostra.onclick = () => api('mostra_file', { p: (r.dwg[0] || r.file[0]) });
      } catch (e) { stato.innerHTML = `<span style="color:#b3261e">${esc(e.message)}</span>`; }
      bVai.disabled = false;
    };
    const bVai = el('button', { class: 'b primario', text: '⇄ Converti', onclick: vai });
    const d = el('div', { id: 'dlg-pdfdxf', class: 'dlg-sfondo', onclick: (e) => { if (e.target === d) d.remove(); } },
      el('div', { class: 'carta dlg', style: 'max-width:640px' },
        el('h3', { text: '⇄ PDF → DXF / DWG' }),
        el('div', { class: 'nota', text: `${f.nome}: si leggono le linee, le curve e i testi vettoriali del PDF; il PDF non cambia. Il DXF va in Download\\Project Viewer\\DXF. Una scansione (PDF fatto di immagini) non ha vettori e non si converte. Le quote diventano linee e testi, non quote associative.` }),
        el('label', { text: 'Unità del DXF' }), selU, rigaScala,
        el('label', { text: 'Pagine' }), pag, lT, lR, lP, lD, stato,
        el('div', { class: 'azioni' }, bVai, bMostra, el('button', { class: 'b', text: 'Chiudi', onclick: () => d.remove() }))));
    document.body.append(d); mostra();
  }
  window.PV_PDFDXF = { converti, finestra, leggiPagina, scriviDxf };
})();

// Project Viewer – visualizzatore computi PriMus XPWE (formato di interscambio XML ACCA)
// xpwe.js 1.1 – 15/12/2026 (vista Documento impaginata A4 come la stampa PriMus)
// Computo metrico con righe di misura, elenco prezzi con incidenze, analisi prezzi,
// riepiloghi per capitoli (Tariffa) e categorie (WBS), dati generali, ricerca, Excel, stampa.
'use strict';

(function () {
  const FLAG_SIC = 0x8000000, FLAG_PARZIALE = 2;
  const nf = (n, d = 2) => (n == null || !isFinite(n)) ? '' : n.toLocaleString('it-IT', { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: 'always' });
  const eur = (n) => nf(n, 2);
  // fattori di misura: numeri semplici all'italiana, espressioni come scritte
  const fatt = (t) => /^-?\d+(\.\d+)?$/.test(t) ? nf(parseFloat(t), Math.min(3, Math.max(2, (t.split('.')[1] || '').replace(/0+$/, '').length))) : esc(t);

  // ---------------------------------------------------------------- numeri ed espressioni
  // PriMus scrive i numeri col punto; nei campi di misura si trovano anche "1,5" e "2(3+4)" o "2*3,5"
  function numero(t) {
    if (t == null) return NaN;
    t = String(t).trim();
    if (!t) return NaN;
    if (/^-?\d+(\.\d+)?$/.test(t)) return parseFloat(t);
    if (/^-?\d+,\d+$/.test(t)) return parseFloat(t.replace(',', '.'));
    return espressione(t);
  }
  function espressione(t) {
    let s = t.replace(/\s+/g, '').replace(/[x×]/gi, '*').replace(/:/g, '/');
    if (s.includes(',') && !s.includes('.')) s = s.replace(/,/g, '.');
    else if (s.includes(',')) s = s.replace(/\./g, '').replace(/,/g, '.');
    if (!/^[0-9.+\-*/^()]+$/.test(s)) return NaN;
    // moltiplicazioni implicite: 2(3+4), (a)(b), (a)2
    s = s.replace(/(\d|\))\(/g, '$1*(').replace(/\)(\d)/g, ')*$1');
    let i = 0;
    const picco = () => s[i];
    function primario() {
      if (picco() === '(') { i++; const v = somma(); if (s[i] !== ')') throw 0; i++; return v; }
      if (picco() === '-') { i++; return -primario(); }
      if (picco() === '+') { i++; return primario(); }
      const m = /^\d*\.?\d+|^\d+\./.exec(s.slice(i));
      if (!m) throw 0;
      i += m[0].length; return parseFloat(m[0]);
    }
    function potenza() { const b = primario(); if (picco() === '^') { i++; return Math.pow(b, potenza()); } return b; }
    function prodotto() {
      let v = potenza();
      while (picco() === '*' || picco() === '/') { const o = s[i++]; const w = potenza(); v = o === '*' ? v * w : v / w; }
      return v;
    }
    function somma() {
      let v = prodotto();
      while (picco() === '+' || picco() === '-') { const o = s[i++]; const w = prodotto(); v = o === '+' ? v + w : v - w; }
      return v;
    }
    try { const v = somma(); return i === s.length ? v : NaN; } catch (e) { return NaN; }
  }

  // ---------------------------------------------------------------- lettura del file
  function decodificaXML(b) {
    const testa = new TextDecoder('latin1').decode(b.subarray(0, 200));
    const m = /encoding\s*=\s*["']([^"']+)["']/i.exec(testa);
    let enc = (m ? m[1] : 'utf-8').toLowerCase();
    if (b[0] === 0xFF && b[1] === 0xFE) enc = 'utf-16le';
    else if (b[0] === 0xFE && b[1] === 0xFF) enc = 'utf-16be';
    if (/^(iso-8859-1|latin-?1|ansi|windows-1252|cp1252)$/.test(enc)) enc = 'windows-1252';
    try { return new TextDecoder(enc, { fatal: true }).decode(b); }
    catch (e) {
      try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (e2) { return new TextDecoder('windows-1252').decode(b); }
    }
  }
  const figlio = (e, tag) => { if (!e) return null; for (const c of e.children) if (c.tagName === tag) return c; return null; };
  const tx = (e, tag) => { const c = figlio(e, tag); return c ? c.textContent.trim() : ''; };
  const tutti = (radice, tag) => radice ? Array.from(radice.getElementsByTagName(tag)) : [];
  const idDi = (e) => e.getAttribute('ID') || tx(e, 'ID');

  function leggi(testo) {
    const doc = new DOMParser().parseFromString(testo, 'application/xml');
    const err = doc.getElementsByTagName('parsererror')[0];
    if (err) throw new Error('XML non valido: ' + err.textContent.slice(0, 200));
    let rad = doc.documentElement;
    if (rad.tagName !== 'PweDocumento') rad = doc.getElementsByTagName('PweDocumento')[0] || rad;
    const D = { info: {}, gen: [], param: [], tab: {}, ep: new Map(), epOrd: [], vc: [] };
    for (const k of ['Versione', 'SourceNome', 'SourceVersione', 'FileNameDocumento', 'CopyRight']) D.info[k] = tx(rad, k);
    const dg = figlio(rad, 'PweDatiGenerali');
    const g = figlio(figlio(dg, 'PweDGProgetto'), 'PweDGDatiGenerali');
    if (g) for (const c of g.children) if (c.textContent.trim()) D.gen.push([c.tagName, c.textContent.trim()]);
    const an = figlio(figlio(dg, 'PweDGModuli'), 'PweDGAnalisi');
    D.sg = numero(tx(an, 'SpeseGenerali')) || 0; D.ut = numero(tx(an, 'UtiliImpresa')) || 0;
    D.speseUtili = tx(an, 'SpeseUtili');
    if (an) for (const c of an.children) D.param.push([c.tagName, c.textContent.trim()]);
    const cc = figlio(dg, 'PweDGCapitoliCategorie');
    for (const [k, tag] of [['spcap', 'SuperCapitoli'], ['cap', 'Capitoli'], ['sbcap', 'SubCapitoli'], ['spcat', 'SuperCategorie'], ['cat', 'Categorie'], ['sbcat', 'SubCategorie']]) {
      const m = new Map();
      for (const it of tutti(figlio(cc, 'PweDG' + tag), 'DG' + tag + 'Item')) m.set(idDi(it), { cod: tx(it, 'Codice'), des: tx(it, 'DesSintetica') || tx(it, 'DesEstesa') });
      D.tab[k] = m;
    }
    const mis = figlio(rad, 'PweMisurazioni') || rad;
    for (const e of tutti(figlio(mis, 'PweElencoPrezzi'), 'EPItem')) {
      const p = {
        id: idDi(e), tariffa: tx(e, 'Tariffa'), articolo: tx(e, 'Articolo'),
        ridotta: tx(e, 'DesRidotta') || tx(e, 'DesBreve'), estesa: tx(e, 'DesEstesa'), um: tx(e, 'UnMisura'),
        prezzo: numero(tx(e, 'Prezzo1')) || 0,
        sic: numero(tx(e, 'IncSIC')), mdo: numero(tx(e, 'IncMDO')), mat: numero(tx(e, 'IncMAT')), attr: numero(tx(e, 'IncATTR')),
        spcap: tx(e, 'IDSpCap'), cap: tx(e, 'IDCap'), sbcap: tx(e, 'IDSbCap'),
        flags: parseInt(tx(e, 'Flags') || '0', 10) || 0, data: tx(e, 'Data'), tipo: tx(e, 'TipoEP'),
        analisi: [], qta: 0, importo: 0,
      };
      p.sicurezza = !!(p.flags & FLAG_SIC);
      for (const a of tutti(figlio(e, 'PweEPAnalisi'), 'EPARItem')) {
        p.analisi.push({ tipo: tx(a, 'Tipo'), idep: tx(a, 'IDEP'), des: tx(a, 'Descrizione'), um: tx(a, 'Misura'), qt: numero(tx(a, 'Qt')), prezzo: numero(tx(a, 'Prezzo')) });
      }
      D.ep.set(p.id, p); D.epOrd.push(p);
    }
    const vcPerId = new Map();
    for (const e of tutti(figlio(mis, 'PweVociComputo'), 'VCItem')) {
      const v = { id: idDi(e), idep: tx(e, 'IDEP'), dich: numero(tx(e, 'Quantita')), data: tx(e, 'DataMis'),
        spcat: tx(e, 'IDSpCat'), cat: tx(e, 'IDCat'), sbcat: tx(e, 'IDSbCat'), flags: parseInt(tx(e, 'Flags') || '0', 10) || 0, righe: [] };
      for (const r of tutti(figlio(e, 'PweVCMisure'), 'RGItem')) {
        v.righe.push({ des: tx(r, 'Descrizione'), idvv: parseInt(tx(r, 'IDVV') || '-2', 10),
          pu: tx(r, 'PartiUguali'), lu: tx(r, 'Lunghezza'), la: tx(r, 'Larghezza'), hp: tx(r, 'HPeso'),
          dich: numero(tx(r, 'Quantita')), flags: parseInt(tx(r, 'Flags') || '0', 10) || 0 });
      }
      D.vc.push(v); vcPerId.set(v.id, v);
    }
    // quantità delle righe: prodotto dei fattori (vuoto = 1), "vedi voce" = fattori × quantità della voce richiamata
    const calcVoce = (v, giro = 0) => {
      if (v._q != null) return v._q;
      if (giro > 20) return NaN;
      let tot = 0;
      for (const r of v.righe) {
        const f = [r.pu, r.lu, r.la, r.hp].filter((x) => x !== '').map(numero);
        let q;
        if (r.idvv > 0) {
          const rif = vcPerId.get(String(r.idvv));
          const base = rif ? calcVoce(rif, giro + 1) : NaN;
          q = f.reduce((a, b) => a * b, 1) * base;
          r.vedi = rif ? (D.ep.get(rif.idep)?.tariffa || '') + ' (voce ' + rif.id + ')' : 'voce ' + r.idvv;
        } else q = f.length ? f.reduce((a, b) => a * b, 1) : (isFinite(r.dich) && r.dich !== 0 ? r.dich : 0);
        if (!isFinite(q)) q = isFinite(r.dich) ? r.dich : 0;
        if (isFinite(r.dich) && r.dich < 0 && q > 0) q = -q;        // riga "a detrarre"
        r.q = q;
        if (r.flags & FLAG_PARZIALE) { r.parziale = true; continue; }
        tot += q;
      }
      v._calc = tot;
      v._q = isFinite(v.dich) && (v.righe.length === 0 || Math.abs(v.dich - tot) > 0.005 * Math.max(1, Math.abs(v.dich))) ? v.dich : tot;
      v.scarto = v.righe.length && isFinite(v.dich) && Math.abs(v.dich - tot) > 0.005 * Math.max(1, Math.abs(v.dich));
      return v._q;
    };
    // voci della sicurezza: flag PriMus; se nessuna è marcata, quelle del (super)capitolo «Sicurezza»
    D.sicDa = 'voci marcate';
    if (!D.epOrd.some((p) => p.sicurezza)) {
      const capSic = (tab, id) => /sicurezza/i.test(tab.get(String(id))?.des || '');
      let trovate = false;
      for (const p of D.epOrd) if (capSic(D.tab.spcap, p.spcap) || capSic(D.tab.cap, p.cap)) { p.sicurezza = true; trovate = true; }
      if (trovate) D.sicDa = 'capitolo Sicurezza';
    }
    let n = 0;
    D.tot = 0; D.totSic = 0; D.totMdo = 0;
    for (const v of D.vc) {
      v.n = ++n;
      v.q = calcVoce(v);
      v.ep = D.ep.get(v.idep) || { tariffa: '?', ridotta: '(voce di elenco ' + v.idep + ' mancante)', estesa: '', um: '', prezzo: 0, analisi: [] };
      v.importo = v.q * v.ep.prezzo;
      v.ep.qta = (v.ep.qta || 0) + v.q; v.ep.importo = (v.ep.importo || 0) + v.importo;
      D.tot += v.importo;
      if (v.ep.sicurezza) D.totSic += v.importo;
      if (isFinite(v.ep.mdo)) D.totMdo += v.importo * v.ep.mdo / 100;
    }
    return D;
  }

  // ---------------------------------------------------------------- viste
  const etich = (tab, id) => { const x = tab.get(String(id)); return x ? (x.cod ? x.cod + ' – ' : '') + x.des : ''; };
  const desc = (p) => p.ridotta || (p.estesa || '').slice(0, 160);

  function riepilogo(D, chiave, tab, daEP) {
    const m = new Map();
    for (const v of D.vc) {
      const id = daEP ? v.ep[chiave] : v[chiave];
      const nome = etich(tab, id) || '(non assegnato)';
      const r = m.get(nome) || { nome, imp: 0, n: 0, sic: 0 };
      r.imp += v.importo; r.n++; if (v.ep.sicurezza) r.sic += v.importo;
      m.set(nome, r);
    }
    return [...m.values()];
  }
  function tabRiep(titolo, righe, tot) {
    if (righe.length < 1 || (righe.length === 1 && righe[0].nome === '(non assegnato)')) return '';
    let h = `<h3>${esc(titolo)}</h3><table class="xp-t"><thead><tr><th>Voce</th><th class="n">Voci</th><th class="n">Importo €</th><th class="n">%</th><th class="xp-barra-th"></th></tr></thead><tbody>`;
    for (const r of righe) {
      const pc = tot ? r.imp / tot * 100 : 0;
      h += `<tr><td>${esc(r.nome)}</td><td class="n">${r.n}</td><td class="n">${eur(r.imp)}</td><td class="n">${nf(pc, 2)}</td><td><div class="xp-barra" style="width:${Math.max(0, Math.min(100, pc)).toFixed(1)}%"></div></td></tr>`;
    }
    return h + `<tr class="xp-tot"><td>Totale</td><td class="n">${righe.reduce((a, r) => a + r.n, 0)}</td><td class="n">${eur(righe.reduce((a, r) => a + r.imp, 0))}</td><td class="n">100,00</td><td></td></tr></tbody></table>`;
  }

  function htmlRiepilogo(D) {
    const nAn = D.epOrd.filter((p) => p.analisi.length).length;
    let h = `<div class="xp-cards">
      <div class="xp-card"><div>Totale computo</div><b>€ ${eur(D.tot)}</b></div>
      <div class="xp-card"><div>di cui sicurezza (${esc(D.sicDa)})</div><b>€ ${eur(D.totSic)}</b></div>
      <div class="xp-card"><div>Lavori al netto della sicurezza</div><b>€ ${eur(D.tot - D.totSic)}</b></div>
      <div class="xp-card"><div>Manodopera stimata (incidenze)</div><b>€ ${eur(D.totMdo)}</b><small>${D.tot ? nf(D.totMdo / D.tot * 100, 1) + ' %' : ''}</small></div>
      <div class="xp-card"><div>Voci di computo / elenco prezzi / analisi</div><b>${D.vc.length} / ${D.epOrd.length} / ${nAn}</b></div>
    </div>`;
    const scarti = D.vc.filter((v) => v.scarto).length;
    if (scarti) h += `<div class="avviso">${scarti} voci hanno la quantità dichiarata diversa dalla somma delle righe di misura: vale quella dichiarata nel file (segnate con ⚠ nel computo).</div>`;
    h += tabRiep('Per supercapitolo', riepilogo(D, 'spcap', D.tab.spcap, true), D.tot);
    h += tabRiep('Per capitolo', riepilogo(D, 'cap', D.tab.cap, true), D.tot);
    h += tabRiep('Per subcapitolo', riepilogo(D, 'sbcap', D.tab.sbcap, true), D.tot);
    h += tabRiep('Per supercategoria (WBS)', riepilogo(D, 'spcat', D.tab.spcat, false), D.tot);
    h += tabRiep('Per categoria', riepilogo(D, 'cat', D.tab.cat, false), D.tot);
    h += tabRiep('Per subcategoria', riepilogo(D, 'sbcat', D.tab.sbcat, false), D.tot);
    return h;
  }

  function htmlComputo(D, filtro) {
    const f = filtro.toLowerCase();
    let h = `<table class="xp-t xp-computo"><thead><tr><th>N.</th><th>Tariffa</th><th>Descrizione / righe di misura</th><th class="n">Par. ug.</th><th class="n">Lung.</th><th class="n">Larg.</th><th class="n">H/peso</th><th class="n">Quantità</th><th>U.M.</th><th class="n">Prezzo €</th><th class="n">Importo €</th></tr></thead><tbody>`;
    let gruppo = null, sub = 0, nVis = 0, totVis = 0;
    const chiudi = () => { if (gruppo !== null) h += `<tr class="xp-sub"><td colspan="10">Totale ${esc(gruppo || 'voci senza categoria')}</td><td class="n">${eur(sub)}</td></tr>`; };
    for (const v of D.vc) {
      const p = v.ep;
      if (f && !(`${p.tariffa} ${p.ridotta} ${p.estesa} ${v.righe.map((r) => r.des).join(' ')}`.toLowerCase().includes(f))) continue;
      const g = [etich(D.tab.spcat, v.spcat), etich(D.tab.cat, v.cat)].filter(Boolean).join(' › ') || '';
      if (g !== gruppo) { chiudi(); gruppo = g; sub = 0; if (g) h += `<tr class="xp-gr"><td colspan="11">${esc(g)}</td></tr>`; }
      sub += v.importo; nVis++; totVis += v.importo;
      h += `<tr class="xp-voce${p.sicurezza ? ' xp-sic' : ''}"><td>${v.n}</td><td class="xp-tar">${esc(p.tariffa)}</td><td><b>${esc(desc(p))}</b>${p.estesa && p.estesa !== p.ridotta ? `<details><summary>descrizione estesa</summary>${esc(p.estesa)}</details>` : ''}</td><td colspan="4"></td><td class="n"></td><td></td><td></td><td></td></tr>`;
      for (const r of v.righe) {
        h += `<tr class="xp-riga${r.q < 0 ? ' xp-neg' : ''}${r.parziale ? ' xp-parz' : ''}"><td></td><td></td><td>${r.vedi ? '<i>vedi voce ' + esc(r.vedi) + '</i> ' : ''}${esc(r.des)}</td><td class="n">${fatt(r.pu)}</td><td class="n">${fatt(r.lu)}</td><td class="n">${fatt(r.la)}</td><td class="n">${fatt(r.hp)}</td><td class="n">${r.parziale ? '<i>' + nf(r.dich) + '</i>' : (r.q || r.pu || r.lu || r.la || r.hp ? nf(r.q) : '')}</td><td></td><td></td><td></td></tr>`;
      }
      h += `<tr class="xp-somma"><td></td><td></td><td>Sommano${v.scarto ? ` <span title="Somma delle righe: ${nf(v._calc)}">⚠</span>` : ''}</td><td colspan="4"></td><td class="n">${nf(v.q)}</td><td>${esc(p.um)}</td><td class="n">${eur(p.prezzo)}</td><td class="n"><b>${eur(v.importo)}</b></td></tr>`;
    }
    chiudi();
    h += `<tr class="xp-tot"><td colspan="10">${f ? `Totale delle ${nVis} voci trovate` : 'TOTALE COMPUTO'}</td><td class="n">${eur(totVis)}</td></tr></tbody></table>`;
    return h;
  }

  function htmlElenco(D, filtro) {
    const f = filtro.toLowerCase();
    let h = `<table class="xp-t xp-elenco"><thead><tr><th>Tariffa</th><th>Descrizione</th><th>U.M.</th><th class="n">Prezzo €</th><th class="n">Inc. MDO %</th><th class="n">Inc. SIC %</th><th class="n">Quantità in computo</th><th class="n">Importo €</th></tr></thead><tbody>`;
    for (const p of D.epOrd) {
      if (f && !(`${p.tariffa} ${p.ridotta} ${p.estesa}`.toLowerCase().includes(f))) continue;
      h += `<tr class="${p.sicurezza ? 'xp-sic' : ''}${p.qta ? '' : ' xp-nonusata'}" data-ep="${esc(p.id)}"><td class="xp-tar">${esc(p.tariffa)}${p.analisi.length ? ' <span class="xp-an" title="Ha l\'analisi del prezzo">A</span>' : ''}</td><td><b>${esc(desc(p))}</b>${p.estesa && p.estesa !== p.ridotta ? `<details><summary>descrizione estesa</summary>${esc(p.estesa)}</details>` : ''}</td><td>${esc(p.um)}</td><td class="n">${eur(p.prezzo)}</td><td class="n">${nf(p.mdo, 2)}</td><td class="n">${nf(p.sic, 2)}</td><td class="n">${p.qta ? nf(p.qta) : ''}</td><td class="n">${p.importo ? eur(p.importo) : ''}</td></tr>`;
    }
    return h + '</tbody></table><div class="xp-nota">In grigio le voci di elenco non usate nel computo; in arancione le voci della sicurezza. «A» = voce con analisi del prezzo (scheda Analisi).</div>';
  }

  function righeAnalisi(D, p) {
    const out = [];
    for (const a of p.analisi) {
      const rif = a.idep && a.idep !== '0' ? D.ep.get(a.idep) : null;
      const prezzo = isFinite(a.prezzo) ? a.prezzo : (rif ? rif.prezzo : NaN);
      const qt = isFinite(a.qt) ? a.qt : NaN;
      out.push({ cod: rif ? rif.tariffa : '', des: a.des || (rif ? desc(rif) : ''), um: a.um || (rif ? rif.um : ''), qt, prezzo, imp: isFinite(qt) && isFinite(prezzo) ? qt * prezzo : NaN });
    }
    return out;
  }
  function htmlAnalisi(D, filtro) {
    const f = filtro.toLowerCase();
    const lista = D.epOrd.filter((p) => p.analisi.length && (!f || `${p.tariffa} ${p.ridotta} ${p.estesa} ${p.analisi.map((a) => a.des).join(' ')}`.toLowerCase().includes(f)));
    if (!lista.length) return `<div class="carta-vuota">${D.epOrd.some((p) => p.analisi.length) ? 'Nessuna analisi corrisponde alla ricerca.' : 'Il file non contiene analisi dei prezzi.'}</div>`;
    let h = `<div class="xp-nota">${lista.length} analisi · spese generali ${nf(D.sg, 2)} % · utile d'impresa ${nf(D.ut, 2)} % (dai parametri del file)</div>`;
    for (const p of lista) {
      const rr = righeAnalisi(D, p);
      const somma = rr.reduce((a, r) => a + (isFinite(r.imp) ? r.imp : 0), 0);
      const sg = somma * D.sg / 100, ut = (somma + sg) * D.ut / 100, tot = somma + sg + ut;
      const diff = p.prezzo ? (tot - p.prezzo) / p.prezzo * 100 : 0;
      h += `<div class="xp-an-box"><div class="xp-an-tit"><span class="xp-tar">${esc(p.tariffa)}</span> ${esc(desc(p))} <span class="xp-um">[${esc(p.um)}]</span></div>
      <table class="xp-t"><thead><tr><th>Codice</th><th>Elemento</th><th>U.M.</th><th class="n">Quantità</th><th class="n">Prezzo €</th><th class="n">Importo €</th></tr></thead><tbody>`;
      for (const r of rr) h += `<tr><td class="xp-tar">${esc(r.cod)}</td><td>${esc(r.des)}</td><td>${esc(r.um)}</td><td class="n">${nf(r.qt, 4)}</td><td class="n">${eur(r.prezzo)}</td><td class="n">${eur(r.imp)}</td></tr>`;
      h += `<tr class="xp-sub"><td colspan="5">Somma</td><td class="n">${eur(somma)}</td></tr>
        <tr><td colspan="5">Spese generali ${nf(D.sg, 2)} %</td><td class="n">${eur(sg)}</td></tr>
        <tr><td colspan="5">Utile d'impresa ${nf(D.ut, 2)} % su (somma + spese generali)</td><td class="n">${eur(ut)}</td></tr>
        <tr class="xp-tot"><td colspan="5">Prezzo dall'analisi · prezzo in elenco € ${eur(p.prezzo)}${Math.abs(diff) > 0.5 ? ` <span class="xp-diff">(scarto ${nf(diff, 1)} %: l'analisi del file può applicare spese e utile in modo diverso)</span>` : ''}</td><td class="n">${eur(tot)}</td></tr></tbody></table></div>`;
    }
    return h;
  }

  function htmlDati(D, f) {
    const nomi = { Comune: 'Comune', Provincia: 'Provincia', Oggetto: 'Oggetto', Committente: 'Committente', Impresa: 'Impresa', ParteOpera: 'Parte d\'opera', PercPrezzi: 'Variazione % prezzi', SpeseGenerali: 'Spese generali %', UtiliImpresa: 'Utile d\'impresa %', SpeseUtili: 'Spese e utili applicati', OneriAccessoriSc: 'Oneri accessori', ConfQuantita: 'Confronto quantità' };
    let h = '<table class="xp-t xp-kv"><tbody>';
    h += `<tr><th colspan="2">File</th></tr><tr><td>Nome</td><td>${esc(f.nome)}</td></tr>`;
    for (const [k, v] of Object.entries(D.info)) if (v) h += `<tr><td>${esc({ Versione: 'Versione del formato', SourceNome: 'Programma che l\'ha scritto', SourceVersione: 'Versione del programma', FileNameDocumento: 'Nome del documento', CopyRight: 'Copyright' }[k] || k)}</td><td>${esc(v)}</td></tr>`;
    if (D.gen.length) { h += '<tr><th colspan="2">Dati generali</th></tr>'; for (const [k, v] of D.gen) h += `<tr><td>${esc(nomi[k] || k)}</td><td>${esc(v)}</td></tr>`; }
    if (D.param.length) { h += '<tr><th colspan="2">Parametri delle analisi</th></tr>'; for (const [k, v] of D.param) h += `<tr><td>${esc(nomi[k] || k)}</td><td>${esc(v)}</td></tr>`; }
    h += '<tr><th colspan="2">Contenuto</th></tr>';
    for (const [k, t] of [['spcap', 'Supercapitoli'], ['cap', 'Capitoli'], ['sbcap', 'Subcapitoli'], ['spcat', 'Supercategorie'], ['cat', 'Categorie'], ['sbcat', 'Subcategorie']]) if (D.tab[k].size) h += `<tr><td>${t}</td><td>${D.tab[k].size}</td></tr>`;
    h += `<tr><td>Voci di elenco prezzi</td><td>${D.epOrd.length}</td></tr><tr><td>Voci di computo</td><td>${D.vc.length}</td></tr><tr><td>Righe di misura</td><td>${D.vc.reduce((a, v) => a + v.righe.length, 0)}</td></tr>`;
    return h + '</tbody></table>';
  }


  // ---------------------------------------------------------------- 1.1 vista DOCUMENTO (impaginata A4 come la stampa di PriMus)
  // numero in lettere per l'elenco prezzi: «euro (dodici/50)»
  function lettere(n) {
    const U = ['', 'uno', 'due', 'tre', 'quattro', 'cinque', 'sei', 'sette', 'otto', 'nove', 'dieci', 'undici', 'dodici', 'tredici', 'quattordici', 'quindici', 'sedici', 'diciassette', 'diciotto', 'diciannove'];
    const D = ['', '', 'venti', 'trenta', 'quaranta', 'cinquanta', 'sessanta', 'settanta', 'ottanta', 'novanta'];
    const cento = (x) => {
      const c = Math.floor(x / 100), r = x % 100; let s = c ? (c === 1 ? 'cento' : U[c] + 'cento') : '';
      if (r < 20) s += U[r]; else { let d = D[Math.floor(r / 10)]; const u = r % 10; if (u === 1 || u === 8) d = d.slice(0, -1); s += d + (u === 3 ? 'tré' : U[u]); }
      return s;
    };
    if (n === 0) return 'zero';
    let s = '', x = Math.floor(n);
    const mld = Math.floor(x / 1e9); x %= 1e9; const mln = Math.floor(x / 1e6); x %= 1e6; const mig = Math.floor(x / 1e3); x %= 1e3;
    if (mld) s += mld === 1 ? 'unmiliardo' : cento(mld) + 'miliardi';
    if (mln) s += mln === 1 ? 'unmilione' : cento(mln) + 'milioni';
    if (mig) s += mig === 1 ? 'mille' : cento(mig) + 'mila';
    return s + cento(x);
  }
  const inLettere = (v) => { const c = Math.round(Math.abs(v) * 100); return `euro (${lettere(Math.floor(c / 100))}/${String(c % 100).padStart(2, '0')})`; };
  const capo = (t) => esc(t).replace(/\n/g, '<br>');

  // impaginazione: i blocchi (righe di tabella) vanno in pagine A4; a fine pagina «A RIPORTARE», in testa «RIPORTO»
  function impagina(box, o) {
    box.innerHTML = '';
    const MM = 96 / 25.4, H = 297 * MM - 11 * MM;      // fondo utile della pagina (margine inferiore 11 mm)
    const alto = () => { const tab = pag.querySelector('table'); return tab.getBoundingClientRect().bottom - pag.getBoundingClientRect().top; };
    let pag = null, tb = null, n = 0, riporto = 0, nb = 0;
    const nuova = () => {
      n++;
      pag = el('div', { class: 'xp-pag' });
      pag.innerHTML = `<div class="xp-pag-int"><span>${esc(o.oggetto || '')}</span><span>pag. ${n}</span></div><div class="xp-pag-tit">${esc(o.titolo)}</div>` +
        `<table class="xp-dt ${o.cls || ''}"><colgroup>${o.col}</colgroup><thead>${o.thead}</thead><tbody></tbody></table>`;
      box.append(pag); tb = pag.querySelector('tbody');
      if (o.riporti && n > 1) tb.insertAdjacentHTML('beforeend', `<tr class="xp-rip"><td></td><td>R I P O R T O</td>${o.vuote}<td class="n">${eur(riporto)}</td></tr>`);
      nb = 0;
    };
    const chiudiPag = () => { if (o.riporti) tb.insertAdjacentHTML('beforeend', `<tr class="xp-rip"><td></td><td>A   R I P O R T A R E</td>${o.vuote}<td class="n">${eur(riporto)}</td></tr>`); };
    nuova();
    for (const b of o.blocchi) {
      const prima = tb.children.length;
      tb.insertAdjacentHTML('beforeend', b.html);
      if (nb > 0 && alto() > H - (o.riporti ? 24 : 0)) {
        while (tb.children.length > prima) tb.lastElementChild.remove();
        chiudiPag(); nuova(); tb.insertAdjacentHTML('beforeend', b.html);
      }
      nb++; riporto += b.importo || 0;
    }
    if (o.fine) tb.insertAdjacentHTML('beforeend', o.fine(riporto));
    return n;
  }
  function docComputo(D, box, filtro) {
    const f = filtro.toLowerCase(), blocchi = [];
    const ogg = (D.gen.find(([k]) => k === 'Oggetto') || [])[1] || '';
    let gruppo = null;
    for (const v of D.vc) {
      const p = v.ep;
      if (f && !(`${p.tariffa} ${p.ridotta} ${p.estesa} ${v.righe.map((r) => r.des).join(' ')}`.toLowerCase().includes(f))) continue;
      const g = [etich(D.tab.spcat, v.spcat), etich(D.tab.cat, v.cat)].filter(Boolean).join(' – ');
      if (g && g !== gruppo) blocchi.push({ html: `<tr class="xp-dgr"><td></td><td colspan="8">${esc(g)}</td></tr>` });
      gruppo = g;
      let h = `<tr class="xp-dvoce"><td class="xp-dn">${v.n}<br><span>${esc(p.tariffa)}</span></td><td class="xp-ddes">${capo(p.estesa || p.ridotta)}</td><td colspan="7"></td></tr>`;
      for (const r of v.righe) {
        const qv = r.parziale ? '' : (r.q || r.pu || r.lu || r.la || r.hp ? nf(r.q) : '');
        h += `<tr class="xp-dmis${r.q < 0 ? ' xp-neg' : ''}"><td></td><td>${r.vedi ? 'Vedi voce n° ' + esc(r.vedi) + ' ' : ''}${esc(r.des)}</td><td class="n">${fatt(r.pu)}</td><td class="n">${fatt(r.lu)}</td><td class="n">${fatt(r.la)}</td><td class="n">${fatt(r.hp)}</td><td class="n">${r.parziale ? 'parziale ' + nf(r.dich) : qv}</td><td></td><td></td></tr>`;
      }
      h += `<tr class="xp-dsom"><td></td><td class="xp-dsom-t">SOMMANO ${esc(p.um)}</td><td colspan="4"></td><td class="n">${nf(v.q)}${v.scarto ? ' ⚠' : ''}</td><td class="n">${eur(p.prezzo)}</td><td class="n">${eur(v.importo)}</td></tr>`;
      blocchi.push({ html: h, importo: v.importo });
    }
    const n = impagina(box, {
      titolo: 'COMPUTO METRICO' + (f ? ' (voci trovate: «' + filtro + '»)' : ''), oggetto: ogg, riporti: true, cls: 'xp-dcomp',
      col: '<col style="width:17mm"><col><col style="width:12mm"><col style="width:13mm"><col style="width:13mm"><col style="width:13mm"><col style="width:17mm"><col style="width:17mm"><col style="width:21mm">',
      thead: '<tr><th rowspan="2">Num.Ord.<br>TARIFFA</th><th rowspan="2">DESIGNAZIONE DEI LAVORI</th><th colspan="4">DIMENSIONI</th><th rowspan="2">Quantità</th><th colspan="2">IMPORTI</th></tr><tr><th>par.ug.</th><th>lung.</th><th>larg.</th><th>H/peso</th><th>unitario</th><th>TOTALE</th></tr>',
      vuote: '<td colspan="6"></td>', blocchi,
      fine: (tot) => `<tr class="xp-dtot"><td></td><td>${f ? 'Totale delle voci trovate' : 'TOTALE euro'}</td><td colspan="6"></td><td class="n">${eur(tot)}</td></tr>`,
    });
    // riepilogo finale per supercategoria / categoria (come «Riepilogo Super Categorie» di PriMus)
    if (!f) {
      const rr = [['SUPER CATEGORIE', riepilogo(D, 'spcat', D.tab.spcat, false)], ['CATEGORIE', riepilogo(D, 'cat', D.tab.cat, false)], ['CAPITOLI', riepilogo(D, 'cap', D.tab.cap, true)]].filter(([, r]) => !(r.length < 2 && r[0]?.nome === '(non assegnato)'));
      if (rr.length) {
        let h = '';
        for (const [t, r] of rr) { h += `<tr class="xp-dgr"><td colspan="3">Riepilogo ${t}</td></tr>`; for (const x of r) h += `<tr><td>${esc(x.nome)}</td><td class="n">${eur(x.imp)}</td><td class="n">${nf(x.imp / D.tot * 100)} %</td></tr>`; h += `<tr class="xp-dtot"><td>TOTALE euro</td><td class="n">${eur(D.tot)}</td><td class="n">100,00 %</td></tr>`; }
        h += `<tr><td colspan="3" style="height:8mm"></td></tr><tr><td>di cui oneri della sicurezza (${esc(D.sicDa)})</td><td class="n">${eur(D.totSic)}</td><td></td></tr><tr><td>Lavori al netto della sicurezza</td><td class="n">${eur(D.tot - D.totSic)}</td><td></td></tr>`;
        const pag = el('div', { class: 'xp-pag' });
        pag.innerHTML = `<div class="xp-pag-int"><span>${esc(ogg)}</span><span>pag. ${n + 1}</span></div><div class="xp-pag-tit">RIEPILOGO</div><table class="xp-dt"><colgroup><col><col style="width:30mm"><col style="width:20mm"></colgroup><thead><tr><th>Descrizione</th><th>Importo</th><th>%</th></tr></thead><tbody>${h}</tbody></table>`;
        box.append(pag);
      }
    }
  }
  function docElenco(D, box, filtro) {
    const f = filtro.toLowerCase(), ogg = (D.gen.find(([k]) => k === 'Oggetto') || [])[1] || '', blocchi = [];
    let n = 0;
    for (const p of D.epOrd) {
      n++;
      if (f && !(`${p.tariffa} ${p.ridotta} ${p.estesa}`.toLowerCase().includes(f))) continue;
      blocchi.push({ html: `<tr class="xp-dvoce"><td class="xp-dn">${n}<br><span>${esc(p.tariffa)}</span></td><td class="xp-ddes">${capo(p.estesa || p.ridotta)}<div class="xp-dlet">${inLettere(p.prezzo)}</div></td><td class="c">${esc(p.um)}</td><td class="n">${eur(p.prezzo)}</td></tr>` });
    }
    impagina(box, { titolo: 'ELENCO PREZZI UNITARI', oggetto: ogg, cls: 'xp-delenco', blocchi,
      col: '<col style="width:17mm"><col><col style="width:14mm"><col style="width:22mm">',
      thead: '<tr><th>Num.Ord.<br>TARIFFA</th><th>DESCRIZIONE DELL\'ARTICOLO</th><th>unità<br>di misura</th><th>PREZZO<br>UNITARIO</th></tr>' });
  }
  function docAnalisi(D, box, filtro) {
    const f = filtro.toLowerCase(), ogg = (D.gen.find(([k]) => k === 'Oggetto') || [])[1] || '', blocchi = [];
    for (const p of D.epOrd) {
      if (!p.analisi.length || (f && !`${p.tariffa} ${p.ridotta} ${p.estesa} ${p.analisi.map((a) => a.des).join(' ')}`.toLowerCase().includes(f))) continue;
      const rr = righeAnalisi(D, p), somma = rr.reduce((a, r) => a + (isFinite(r.imp) ? r.imp : 0), 0);
      const sg = somma * D.sg / 100, ut = (somma + sg) * D.ut / 100, tot = somma + sg + ut;
      let h = `<tr class="xp-dvoce"><td class="xp-dn"><span>${esc(p.tariffa)}</span></td><td class="xp-ddes" colspan="5">${capo(p.estesa || p.ridotta)}</td></tr>`;
      for (const r of rr) h += `<tr class="xp-dmis"><td class="xp-tar">${esc(r.cod)}</td><td>${esc(r.des)}</td><td class="c">${esc(r.um)}</td><td class="n">${nf(r.qt, 4)}</td><td class="n">${eur(r.prezzo)}</td><td class="n">${eur(r.imp)}</td></tr>`;
      h += `<tr class="xp-dmis"><td></td><td colspan="4">Sommano</td><td class="n">${eur(somma)}</td></tr><tr class="xp-dmis"><td></td><td colspan="4">Spese generali ${nf(D.sg)} %</td><td class="n">${eur(sg)}</td></tr><tr class="xp-dmis"><td></td><td colspan="4">Utile d'impresa ${nf(D.ut)} %</td><td class="n">${eur(ut)}</td></tr>` +
        `<tr class="xp-dsom"><td></td><td colspan="4" class="xp-dsom-t">Prezzo di applicazione [${esc(p.um)}] · in elenco € ${eur(p.prezzo)}</td><td class="n">${eur(tot)}</td></tr>`;
      blocchi.push({ html: h });
    }
    if (!blocchi.length) { box.innerHTML = '<div class="carta-vuota">Il file non contiene analisi dei prezzi.</div>'; return; }
    impagina(box, { titolo: 'ANALISI DEI PREZZI', oggetto: ogg, cls: 'xp-danal', blocchi,
      col: '<col style="width:20mm"><col><col style="width:12mm"><col style="width:18mm"><col style="width:20mm"><col style="width:22mm">',
      thead: '<tr><th>Codice</th><th>Elementi di costo</th><th>U.M.</th><th>Quantità</th><th>Prezzo</th><th>Importo</th></tr>' });
  }

  // ---------------------------------------------------------------- Excel
  function excel(D, f) {
    if (typeof XLSX === 'undefined') throw new Error('Libreria Excel non caricata');
    const wb = XLSX.utils.book_new();
    const r1 = [['Voce', 'Voci', 'Importo €', '%']];
    for (const [t, k, tab, ep] of [['SUPERCAPITOLI', 'spcap', D.tab.spcap, true], ['CAPITOLI', 'cap', D.tab.cap, true], ['SUPERCATEGORIE', 'spcat', D.tab.spcat, false], ['CATEGORIE', 'cat', D.tab.cat, false]]) {
      const rr = riepilogo(D, k, tab, ep); if (rr.length < 2 && rr[0]?.nome === '(non assegnato)') continue;
      r1.push([], [t]); for (const r of rr) r1.push([r.nome, r.n, +r.imp.toFixed(2), +(r.imp / D.tot * 100).toFixed(2)]);
    }
    r1.push([], ['TOTALE COMPUTO', D.vc.length, +D.tot.toFixed(2)], ['di cui sicurezza', '', +D.totSic.toFixed(2)], ['Manodopera stimata', '', +D.totMdo.toFixed(2)]);
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(r1), 'Riepilogo');
    const r2 = [['N.', 'Tariffa', 'Descrizione', 'Supercategoria', 'Categoria', 'Par. ug.', 'Lung.', 'Larg.', 'H/peso', 'Quantità', 'U.M.', 'Prezzo €', 'Importo €']];
    for (const v of D.vc) {
      r2.push([v.n, v.ep.tariffa, desc(v.ep), etich(D.tab.spcat, v.spcat), etich(D.tab.cat, v.cat)]);
      for (const r of v.righe) r2.push(['', '', (r.vedi ? 'vedi voce ' + r.vedi + ' ' : '') + r.des, '', '', r.pu, r.lu, r.la, r.hp, r.parziale ? '' : +(+r.q).toFixed(4)]);
      r2.push(['', '', 'Sommano', '', '', '', '', '', '', +v.q.toFixed(4), v.ep.um, v.ep.prezzo, +v.importo.toFixed(2)]);
    }
    r2.push([], ['', '', 'TOTALE', '', '', '', '', '', '', '', '', '', +D.tot.toFixed(2)]);
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(r2), 'Computo');
    const r3 = [['Tariffa', 'Descrizione breve', 'Descrizione estesa', 'U.M.', 'Prezzo €', 'Inc. MDO %', 'Inc. SIC %', 'Inc. MAT %', 'Inc. ATTR %', 'Sicurezza', 'Quantità in computo', 'Importo €']];
    for (const p of D.epOrd) r3.push([p.tariffa, p.ridotta, p.estesa, p.um, p.prezzo, isFinite(p.mdo) ? p.mdo : '', isFinite(p.sic) ? p.sic : '', isFinite(p.mat) ? p.mat : '', isFinite(p.attr) ? p.attr : '', p.sicurezza ? 'sì' : '', p.qta ? +p.qta.toFixed(4) : '', p.importo ? +p.importo.toFixed(2) : '']);
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(r3), 'Elenco prezzi');
    const r4 = [['Voce', 'Codice', 'Elemento', 'U.M.', 'Quantità', 'Prezzo €', 'Importo €']];
    for (const p of D.epOrd) {
      if (!p.analisi.length) continue;
      r4.push([p.tariffa + ' – ' + desc(p)]);
      let s = 0;
      for (const r of righeAnalisi(D, p)) { r4.push(['', r.cod, r.des, r.um, isFinite(r.qt) ? r.qt : '', isFinite(r.prezzo) ? r.prezzo : '', isFinite(r.imp) ? +r.imp.toFixed(4) : '']); s += isFinite(r.imp) ? r.imp : 0; }
      const sg = s * D.sg / 100, ut = (s + sg) * D.ut / 100;
      r4.push(['', '', 'Somma', '', '', '', +s.toFixed(4)], ['', '', 'Spese generali ' + D.sg + ' %', '', '', '', +sg.toFixed(4)], ['', '', 'Utile ' + D.ut + ' %', '', '', '', +ut.toFixed(4)], ['', '', 'Prezzo dall\'analisi (in elenco ' + p.prezzo + ')', '', '', '', +(s + sg + ut).toFixed(2)], []);
    }
    if (r4.length > 1) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(r4), 'Analisi');
    const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    const a = el('a', { href: URL.createObjectURL(new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })), download: f.nome.replace(/\.xpwe$/i, '') + '.xlsx' });
    document.body.append(a); a.click(); a.remove();
  }

  // ---------------------------------------------------------------- vista
  VISTE.xpwe = async function (s, f, src) {
    attesa(s, 'Lettura del computo PriMus…');
    const b = new Uint8Array(await (await fetch(src)).arrayBuffer());
    const D = leggi(decodificaXML(b));
    s.vista.innerHTML = '';
    const SCHEDE = [['riep', 'Riepilogo'], ['comp', 'Computo'], ['elenco', 'Elenco prezzi'], ['an', 'Analisi prezzi'], ['dati', 'Dati generali']];
    let cur = 'riep', filtro = '';
    const barra = el('div', { class: 'xp-barra-schede' });
    const corpo = el('div', { class: 'xp-corpo' });
    const cerca = el('input', { type: 'search', class: 'xp-cerca', placeholder: 'Cerca tariffa o descrizione…', 'data-gramm': 'false' });
    const intest = el('div', { class: 'xp-intest' });
    const ogg = (D.gen.find(([k]) => k === 'Oggetto') || [])[1] || '';
    intest.innerHTML = `<b>${esc(ogg || f.nome)}</b><span>Computo PriMus XPWE · ${D.vc.length} voci · totale € ${eur(D.tot)}</span>`;
    const pulsanti = {};
    for (const [k, t] of SCHEDE) { pulsanti[k] = el('button', { class: 'xp-tab', text: t, onclick: () => { cur = k; disegna(); } }); barra.append(pulsanti[k]); }
    // 1.1: Documento (impaginato come la stampa PriMus, predefinito) o Tabella
    let modo = localStorage.getItem('pv-xpwe-modo') || 'doc';
    const bDoc = el('button', { class: 'xp-tab xp-modo', text: '📄 Documento', title: 'Impaginato A4 come la stampa di PriMus: descrizioni estese, righe di misura, riporti, riepilogo', onclick: () => { modo = 'doc'; localStorage.setItem('pv-xpwe-modo', modo); disegna(); } });
    const bTab = el('button', { class: 'xp-tab xp-modo', text: '▦ Tabella', title: 'Tabella compatta con ricerca (come un foglio di calcolo)', onclick: () => { modo = 'tab'; localStorage.setItem('pv-xpwe-modo', modo); disegna(); } });
    barra.append(el('span', { class: 'xp-sep' }), bDoc, bTab, cerca);
    let tCerca = 0;
    cerca.oninput = () => { clearTimeout(tCerca); tCerca = setTimeout(() => { filtro = cerca.value.trim(); if (cur === 'riep' || cur === 'dati') cur = 'comp'; disegna(); }, 250); };
    const html = () => cur === 'riep' ? htmlRiepilogo(D) : cur === 'comp' ? htmlComputo(D, filtro) : cur === 'elenco' ? htmlElenco(D, filtro) : cur === 'an' ? htmlAnalisi(D, filtro) : htmlDati(D, f);
    function disegna() {
      for (const [k] of SCHEDE) pulsanti[k].setAttribute('aria-pressed', String(k === cur));
      cerca.style.visibility = (cur === 'riep' || cur === 'dati') && !filtro ? '' : '';
      const doc = modo === 'doc' && ['comp', 'elenco', 'an'].includes(cur);
      bDoc.setAttribute('aria-pressed', String(modo === 'doc')); bTab.setAttribute('aria-pressed', String(modo === 'tab'));
      bDoc.style.display = bTab.style.display = ['comp', 'elenco', 'an'].includes(cur) ? '' : 'none';
      corpo.classList.toggle('xp-fogli', doc);
      if (doc) { corpo.innerHTML = ''; const b = el('div', { class: 'xp-doc' }); corpo.append(b); (cur === 'comp' ? docComputo : cur === 'elenco' ? docElenco : docAnalisi)(D, b, filtro); }
      else corpo.innerHTML = html();
      corpo.scrollTop = 0;
      window.PV_I18N?.traduci?.(corpo);
    }
    const box = el('div', { class: 'xp' }, intest, barra, corpo);
    s.vista.append(box);
    disegna();
    s.azioni.push(bottone('⇩ Excel', () => { try { excel(D, f); } catch (e) { alert(e.message); } }, 'Esporta riepilogo, computo, elenco prezzi e analisi in un file Excel (il file XPWE resta intatto)'));
    if (attiva === s) attiva_(s);
    s.stampa = () => corpo.classList.contains('xp-fogli') ? stampaHTML(f.nome, corpo.innerHTML, '@page{size:A4 portrait;margin:0}body{margin:0;background:#fff}.xp-doc{padding:0!important;background:#fff!important}.xp-pag{margin:0!important;box-shadow:none!important;page-break-after:always;break-after:page}') : stampaHTML(f.nome, `<div style="font:600 12px Segoe UI;margin-bottom:6px">${esc(f.rel)} – ${esc(SCHEDE.find(([k]) => k === cur)[1])}</div>` + corpo.innerHTML,
      '@page{size:A4 landscape;margin:10mm}body{font:10px Segoe UI}details{display:none}.xp-t{width:100%;border-collapse:collapse}.xp-t td,.xp-t th{border-bottom:1px solid #ddd;padding:2px 4px}');
    s.testoXPWE = () => D.vc.map((v) => `${v.n} ${v.ep.tariffa} ${desc(v.ep)} ${nf(v.q)} ${v.ep.um} × ${eur(v.ep.prezzo)} = ${eur(v.importo)}`).join('\n');
  };
  window.PV_XPWE = { leggi, numero, decodificaXML };
})();

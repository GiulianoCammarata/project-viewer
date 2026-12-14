// Project Viewer - lingua dell'interfaccia (IT/EN) - i18n.js 2.0.0 (14/12/2026)
// Il codice dell'interfaccia è scritto in italiano; in inglese i testi visibili vengono tradotti al volo
// (nodi di testo e attributi title/placeholder/aria-label), senza toccare nomi di file e contenuti dei documenti.
// Lingua: scelta salvata (localStorage 'pv-lingua'), altrimenti quella del sistema (it* = italiano, altro = inglese).
(function () {
  'use strict';
  let L = null;
  try { L = localStorage.getItem('pv-lingua'); } catch (e) {}
  if (L !== 'it' && L !== 'en') L = /^it\b/i.test(navigator.language || '') ? 'it' : 'en';
  window.PV_LINGUA = L;
  document.documentElement.lang = L;
  // blocchi lunghi scritti in due lingue: <div data-solo="it">…</div><div data-solo="en">…</div>
  const st = document.createElement('style');
  st.textContent = 'html[lang=en] [data-solo=it],html[lang=it] [data-solo=en]{display:none!important}';
  document.head ? document.head.appendChild(st) : document.documentElement.appendChild(st);

  const EN = /*DIZIONARIO*/{};
  const RX = /*REGOLE*/[];
  const SALTA = '[translate="no"],[data-solo],script,style,textarea,pre,code,.testo,table.xl,.docx-sfondo,.docx-wrapper,.nm,.ris-perc,.p,#dett,#nome-prog,#perc-prog,.sf-perc,.sf-v,.recente,.no-i18n,#prop-corpo td,.prop-val,.ria-md,.ria-txt,table.diff-t,.diff-x td.ca,.diff-x td.cb,.diff-ab a,.diff-cand span,#dlg-diff select option';
  const fatti = new Set(Object.values(EN));
  const mancanti = window.__pvMancanti = new Set();

  // parte: testo esatto, regola (con i gruppi tradotti a loro volta), "Parete × Solaio", "Parete × Canale: 4",
  // "Revisione diversa (2)", "Dati mancanti: Nessun tipo", pezzi separati da " · " o "; "
  function parte(x, prof = 0) {
    if (EN[x] !== undefined) return EN[x];
    if (prof > 4 || !/[A-Za-zÀ-ú]{2}/.test(x)) return undefined;
    for (const [re, sost] of RX) {
      const g = re.exec(x);
      // $1 = gruppo così com'è; $T1 = gruppo tradotto a sua volta (solo dove la regola lo chiede)
      if (g) return sost.replace(/\$(T?)(\d)/g, (_, tt, n) => { const v = g[+n] ?? ''; return tt ? (parte(v, prof + 1) ?? v) : v; });
    }
    for (const sep of [' · ', '; ']) {
      if (x.includes(sep)) {
        const p = x.split(sep), q = p.map((y) => parte(y, prof + 1) ?? y);
        return q.some((y, i) => y !== p[i]) ? q.join(sep) : undefined;
      }
    }
    let mm = /^(.+?)(: \d+| \(\d+\))$/.exec(x);
    if (mm) { const h = parte(mm[1], prof + 1); if (h !== undefined) return h + mm[2]; }
    if (x.includes(' × ')) {
      const p = x.split(' × '), q = p.map((y) => EN[y] ?? y);
      if (q.some((y, i) => y !== p[i])) return q.join(' × ');
    }
    mm = /^([^:]{2,60}): (.+)$/.exec(x);
    if (mm) { const h = parte(mm[1], prof + 1), c = parte(mm[2], prof + 1); if (h !== undefined && c !== undefined) return h + ': ' + c; }
    return undefined;
  }
  function tr(s) {
    if (L === 'it' || !s) return s;
    const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s);
    const t = m[2];
    if (!t || !/[A-Za-zÀ-ú]{2}/.test(t) || fatti.has(t)) return s;
    const r = parte(t);
    if (r === undefined) { mancanti.add(t); return s; }
    fatti.add(r);
    return m[1] + r + m[3];
  }
  window.t = tr;
  window.pvLingua = (nuova) => { try { localStorage.setItem('pv-lingua', nuova); } catch (e) {} location.reload(); };
  if (L === 'it') { aggiungiSelettore(); return; }

  const saltare = (el) => el && el.closest && el.closest(SALTA);
  function nodoTesto(n) {
    const p = n.parentElement;
    if (!p || saltare(p)) return;
    const v = tr(n.nodeValue);
    if (v !== n.nodeValue) n.nodeValue = v;
  }
  const ATTR = ['title', 'placeholder', 'aria-label', 'alt', 'data-tip'];
  function attributi(el) {
    if (saltare(el)) return;
    for (const a of ATTR) {
      const v = el.getAttribute(a);
      if (v) { const w = tr(v); if (w !== v) el.setAttribute(a, w); }
    }
    if (el.tagName === 'INPUT' && (el.type === 'button' || el.type === 'submit') && el.value) {
      const w = tr(el.value); if (w !== el.value) el.value = w;
    }
  }
  function percorri(radice) {
    if (radice.nodeType === 3) return nodoTesto(radice);
    if (radice.nodeType !== 1 || saltare(radice)) return;
    attributi(radice);
    const w = document.createTreeWalker(radice, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.nodeType === 1 && n.matches(SALTA)) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
    let n;
    while ((n = w.nextNode())) { if (n.nodeType === 3) nodoTesto(n); else attributi(n); }
  }
  const oss = new MutationObserver((lista) => {
    for (const m of lista) {
      if (m.type === 'childList') m.addedNodes.forEach(percorri);
      else if (m.type === 'characterData') nodoTesto(m.target);
      else if (m.type === 'attributes') attributi(m.target);
    }
  });
  oss.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTR.concat(['value']) });
  const titolo = () => { const v = tr(document.title); if (v !== document.title) document.title = v; };
  document.addEventListener('DOMContentLoaded', () => { percorri(document.body); titolo(); aggiungiSelettore(); });
  for (const f of ['alert', 'confirm', 'prompt']) {
    const orig = window[f].bind(window);
    window[f] = (msg, ...r) => orig(tr(String(msg ?? '')), ...r);
  }

  function aggiungiSelettore() {
    const metti = () => document.querySelectorAll('[data-lingua]').forEach((posto) => {
      if (posto.querySelector('select')) return;
      const s = document.createElement('select');
      s.className = 'pv-lingua'; s.title = L === 'it' ? 'Lingua' : 'Language'; s.setAttribute('translate', 'no');
      s.innerHTML = '<option value="it">IT · Italiano</option><option value="en">EN · English</option>';
      s.value = L; s.onchange = () => window.pvLingua(s.value);
      posto.appendChild(s);
    });
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', metti); else metti();
  }
})();

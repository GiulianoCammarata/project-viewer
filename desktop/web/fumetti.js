// Project Viewer & Organizer – fumetti (tooltip) chiari e rapidi al passaggio del mouse
// fumetti.js 1.0 – 15/12/2026
// Ogni elemento con title (pulsanti, filtri, schede…) mostra dopo 350 ms un fumetto scuro ben leggibile,
// invece del suggerimento lento e piccolo di Windows. Il testo passa in data-tip (niente doppio suggerimento).
'use strict';
(function () {
  const st = document.createElement('style');           // stile incluso: vale anche nei visualizzatori IFC, CAD, 3D, GIS (iframe)
  st.textContent = '#fumetto{position:fixed;z-index:100000;max-width:340px;padding:7px 10px;border-radius:7px;background:#263238;color:#fff;font:12.5px/1.4 "Segoe UI",sans-serif;white-space:pre-line;box-shadow:0 4px 14px rgba(0,0,0,.25);pointer-events:none;opacity:0;transition:opacity .12s;left:-999px;top:0}#fumetto.vis{opacity:1}';
  document.head.append(st);
  const tip = document.createElement('div'); tip.id = 'fumetto'; tip.setAttribute('role', 'tooltip');
  document.addEventListener('DOMContentLoaded', () => document.body.append(tip));
  if (document.body) document.body.append(tip);
  let su = null, t = 0;
  const nascondi = () => { clearTimeout(t); tip.classList.remove('vis'); su = null; };
  function mostra(e) {
    const r = e.getBoundingClientRect(), txt = e.dataset.tip; if (!txt) return;
    tip.textContent = txt; tip.classList.add('vis');
    const w = tip.offsetWidth, h = tip.offsetHeight;
    let x = Math.min(Math.max(6, r.left + r.width / 2 - w / 2), innerWidth - w - 6);
    let y = r.bottom + 8; if (y + h > innerHeight - 6) y = Math.max(6, r.top - h - 8);
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  }
  document.addEventListener('mouseover', (ev) => {
    const e = ev.target.closest?.('[title],[data-tip]');
    if (!e || e === su) return;
    if (e.hasAttribute('title')) { const tt = e.getAttribute('title'); if (tt) { e.dataset.tip = tt; if (!e.getAttribute('aria-label') && !e.textContent.trim()) e.setAttribute('aria-label', tt); } e.removeAttribute('title'); }
    nascondi(); su = e;
    t = setTimeout(() => { if (su === e && e.isConnected) mostra(e); }, 350);
  });
  document.addEventListener('mouseout', (ev) => { if (su && !su.contains(ev.relatedTarget)) nascondi(); });
  document.addEventListener('mousedown', nascondi, true);
  document.addEventListener('scroll', nascondi, true);
  addEventListener('blur', nascondi);
})();

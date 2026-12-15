// Project Viewer – vista dal vivo: i file aperti si aggiornano da soli quando un calcolo li rigenera
// dalvivo.js 1.2 – 15/12/2026 (1.2: ricarica forzata dal pulsante «⟳ Ricarica»)
// dalvivo.js 1.1 – 15/12/2026 (1.1: etichetta «Aggiorna da solo» e fumetto esplicativo)
// Ogni 3 s chiede al server data e dimensione dei file aperti (API mtimes, solo lettura).
// PDF, immagini, testi, fogli, Word, XPWE, CSV: si ricaricano da soli. Modelli IFC/3D e file oltre 40 MB:
// compare una barra «Il file è cambiato – ⟳ Aggiorna» (così non si perde la vista che si sta usando).
'use strict';
(function () {
  const $ = (id) => document.getElementById(id);
  let attivo = localStorage.getItem('pv-dalvivo') !== '0';
  const PESANTI = ['ifc', 'modello', 'mappa', 'cad'];
  const b = el('button', { class: 'b', id: 'b-dalvivo', title: 'AGGIORNAMENTO AUTOMATICO\nSe un calcolo o un altro programma riscrive un file che hai aperto, la vista si aggiorna da sola entro 3 secondi (PDF, Excel, Word, testi, immagini, computi).\nPer IFC, modelli 3D, mappe e DWG compare invece una barra «Aggiorna la vista», per non perdere la vista su cui lavori.\n● rosso = attivo · ○ = sospeso (clic per cambiare)' });
  const scrivi = () => { b.textContent = attivo ? '● Aggiorna da solo' : '○ Aggiorna da solo'; b.setAttribute('aria-pressed', String(attivo)); b.classList.toggle('vivo', attivo); };
  b.onclick = () => { attivo = !attivo; localStorage.setItem('pv-dalvivo', attivo ? '1' : '0'); scrivi(); if (attivo) giro(); };
  scrivi();
  $('barra-file').insertBefore(b, $('b-stacca') || $('b-stampa'));

  function ricarica(s, nuovo, forza = false) {
    const f = s.f;
    f.mtime = nuovo[0]; f.size = nuovo[1];
    const g = FILES.find((x) => x.rel === f.rel); if (g && g !== f) { g.mtime = nuovo[0]; g.size = nuovo[1]; }
    s.chiusura?.(); s.chiusura = null; s.tasti = null; s.stampa = null; s.immagine = null;
    const sc = s.vista.scrollTop;
    s.azioni = s.azioni.filter((x) => /PDF gemello|Analizza|Revisiona|Confronta/.test(x.textContent));
    s.vista.innerHTML = ''; s.vista.style.overflow = '';
    s.avviso?.remove(); s.avviso = null;
    const v = viewerPer(f.est);
    const src = urlFile(f.rel) + '?v=' + nuovo[0] + '_' + nuovo[1] + (forza ? '_' + Date.now() : '');
    VISTE[v](s, f, src).then(() => { s.vista.scrollTop = sc; }).catch((e) => errore(s, e));
    if (attiva === s) attiva_(s);
    const ora = new Date().toLocaleTimeString('it-IT');
    s.el.classList.add('aggiornata'); setTimeout(() => s.el.classList.remove('aggiornata'), 4000);
    s.el.title = `${f.rel}\nAggiornato dal vivo alle ${ora}`;
    if (attiva === s) avvisoStampa(`«${f.nome}» è cambiato sul disco: vista aggiornata (${ora}).`, false, 3500);
  }
  function avvisa(s, nuovo) {
    if (s.avviso) { s.avviso.nuovo = nuovo; return; }
    const bar = el('div', { class: 'vivo-avviso' }, el('span', { text: `Il file è cambiato sul disco (${new Date(nuovo[0] * 1000).toLocaleTimeString('it-IT')}).` }),
      el('button', { class: 'b primario', text: '⟳ Aggiorna la vista', onclick: () => ricarica(s, bar.nuovo) }),
      el('button', { class: 'b', text: 'Più tardi', onclick: () => { s.ignora = bar.nuovo.join('_'); bar.remove(); s.avviso = null; } }));
    bar.nuovo = nuovo; s.avviso = bar;
    s.box.insertBefore(bar, s.vista);
  }
  let inCorso = false;
  async function giro() {
    if (!attivo || inCorso || document.hidden || !STATO?.radice) return;
    const aperte = schede.filter((s) => !s.f.virtuale && s.f.rel);
    if (!aperte.length) return;
    inCorso = true;
    try {
      const r = await api('mtimes', { p: aperte.map((s) => s.f.rel).join('\n') });
      for (const s of aperte) {
        const n = r[s.f.rel]; if (!n) continue;
        if (n[0] === s.f.mtime && n[1] === s.f.size) continue;
        if (s.ignora === n.join('_')) continue;
        const pesante = PESANTI.includes(viewerPer(s.f.est)) || n[1] > 40e6;
        if (pesante) avvisa(s, n); else ricarica(s, n);
      }
    } catch (e) { /* server occupato: riprova al giro dopo */ }
    finally { inCorso = false; }
  }
  setInterval(giro, 3000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) giro(); });
  window.PV_ricaricaVista = ricarica;          // 1.9.8: usato da «⟳ Ricarica» e «Chiudi tutto e ricarica»
})();

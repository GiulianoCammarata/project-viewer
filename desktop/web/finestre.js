/* PROJECT VIEWER - finestre staccabili e schermo intero - versione 1.0 (15/12/2026)
   ⧉ Stacca: apre il file attivo in una FINESTRA SEPARATA (ridimensionabile, spostabile sul secondo monitor),
     con la sola vista e la barra del file. ⇦ Riattacca lo riporta nella finestra principale.
   ⛶ Schermo intero: nasconde testata, elenco e piè di pagina e porta la finestra a tutto schermo (Esc per uscire).
   ☐ Massimizza: come sopra ma senza il tutto schermo del monitor (resta la barra di Windows). */
(function () {
  const $ = (id) => document.getElementById(id);
  const Q = new URLSearchParams(location.search);
  const SOLO = Q.get('stacca');                    // chiave del file da mostrare in questa finestra separata
  window.PV_SOLO = SOLO || null;
  if (SOLO) document.documentElement.classList.add('solo');

  // ---------------------------------------------------------------- pulsanti nella barra del file
  const barra = $('barra-file');
  const bStacca = el('button', { class: 'b', id: 'b-stacca', text: SOLO ? '⇦ Riattacca' : '⧉ Stacca',
    title: SOLO ? 'Riporta il file nella finestra principale e chiude questa finestra'
      : 'Apre la vista in una finestra separata, ridimensionabile e spostabile anche sul secondo monitor (Ctrl+Maiusc+S)' });
  const bMax = el('button', { class: 'b', id: 'b-massimizza', text: '☐ Massimizza',
    title: 'Solo la vista: nasconde testata, elenco dei file e piè di pagina (Ctrl+Maiusc+M; di nuovo per tornare)' });
  const bFull = el('button', { class: 'b', id: 'b-schermo', text: '⛶ Schermo intero',
    title: 'Vista a tutto schermo sul monitor (Ctrl+Maiusc+F; Esc per uscire)' });
  barra.insertBefore(bFull, $('b-stampa')); barra.insertBefore(bMax, bFull); barra.insertBefore(bStacca, bMax);

  // ---------------------------------------------------------------- massimizza / schermo intero
  function massimizza(si) {
    const on = si ?? !document.documentElement.classList.contains('massima');
    document.documentElement.classList.toggle('massima', on);
    bMax.setAttribute('aria-pressed', String(on));
    bMax.textContent = on ? '❐ Ripristina' : '☐ Massimizza';
    dispatchEvent(new Event('resize'));
  }
  async function schermoIntero() {
    if (document.fullscreenElement) { await document.exitFullscreen().catch(() => {}); return; }
    try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); massimizza(true); }
    catch (e) { avvisoStampa('Schermo intero non disponibile: ' + e.message, true, 5000); }
  }
  document.addEventListener('fullscreenchange', () => {
    const on = !!document.fullscreenElement;
    bFull.setAttribute('aria-pressed', String(on));
    bFull.textContent = on ? '⛶ Esci (Esc)' : '⛶ Schermo intero';
    if (!on && !SOLO) massimizza(false);
    setTimeout(() => dispatchEvent(new Event('resize')), 60);
  });
  bMax.onclick = () => massimizza();
  bFull.onclick = schermoIntero;

  // ---------------------------------------------------------------- stacca
  const POS = 'pv-stacca-pos';
  function caratteristiche() {
    let p = null; try { p = JSON.parse(localStorage.getItem(POS) || 'null'); } catch (e) { /* */ }
    const w = p?.w || Math.round(screen.availWidth * 0.8), h = p?.h || Math.round(screen.availHeight * 0.85);
    const x = p?.x ?? Math.round((screen.availWidth - w) / 2), y = p?.y ?? Math.round((screen.availHeight - h) / 2);
    return `popup=yes,width=${w},height=${h},left=${x},top=${y}`;
  }
  function stacca(s = attiva) {
    if (!s) return;
    const id = 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const dati = { f: s.f, cache: s.cache || null, cacheNome: s.cacheNome || null, t: Date.now() };
    try { localStorage.setItem('pv-stacca|' + id, JSON.stringify(dati)); } catch (e) { /* */ }
    const w = window.open(location.pathname + '?stacca=' + id, 'pv_' + id, caratteristiche());
    if (w) (window.PV_staccate ??= []).push(w);          // 1.9.9: chiuse da «Chiudi tutto e ricarica»
    if (!w) { avvisoStampa('La finestra separata è stata bloccata: consenti i popup per Project Viewer.', true, 8000); return; }
    // la vista lascia la finestra principale: più spazio agli altri file
    setTimeout(() => chiudi(s), 300);
    avvisoStampa('«' + s.f.nome + '» aperto in una finestra separata: trascinala dove vuoi (anche sul secondo monitor), doppio clic sulla barra per ingrandirla.', false, 7000);
  }
  bStacca.onclick = () => (SOLO ? riattacca() : stacca());
  window.PV_stacca = (s) => stacca(s);

  // la finestra principale riceve i file riattaccati
  addEventListener('storage', (e) => {
    if (SOLO || !e.key?.startsWith('pv-riattacca|') || !e.newValue) return;
    try {
      const d = JSON.parse(e.newValue); localStorage.removeItem(e.key);
      const f = FILES.find((x) => x.rel === d.f.rel);
      if (f) { apriFile(f); focus(); } else if (d.f.virtuale && d.cache) apriVirtuale(d);
    } catch (err) { /* */ }
  });

  addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey) || !e.shiftKey) return;
    const k = e.key.toLowerCase();
    if (k === 's' && attiva) { e.preventDefault(); SOLO ? riattacca() : stacca(); }
    else if (k === 'm') { e.preventDefault(); massimizza(); }
    else if (k === 'f') { e.preventDefault(); schermoIntero(); }
  });

  // ---------------------------------------------------------------- finestra separata (modo «solo»)
  function riattacca() {
    const s = attiva; if (!s) return;
    localStorage.setItem('pv-riattacca|' + Date.now(), JSON.stringify({ f: s.f, cache: s.cache || null, cacheNome: s.cacheNome || null }));
    if (opener && !opener.closed) { try { opener.focus(); } catch (e) { /* */ } }
    setTimeout(() => close(), 150);
  }
  function apriVirtuale(d) {
    const s = nuovaScheda(d.f);
    s.cache = d.cache; s.cacheNome = d.cacheNome;
    attiva_(s);
    VISTE[viewerPer(d.f.est)](s, d.f, d.cache).catch((e) => errore(s, e));
    attiva_(s);
  }
  window.PV_avviaSolo = async function () {          // chiamata da avvio() al posto dell'apertura normale
    let d = null; try { d = JSON.parse(localStorage.getItem('pv-stacca|' + SOLO) || 'null'); } catch (e) { /* */ }
    // pulizia delle chiavi vecchie (oltre 1 giorno)
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k?.startsWith('pv-stacca|') && k !== 'pv-stacca|' + SOLO) { try { if (Date.now() - JSON.parse(localStorage.getItem(k)).t > 864e5) localStorage.removeItem(k); } catch (e) { localStorage.removeItem(k); } }
    }
    if (!d) { $('msg-vuoto').textContent = 'File non trovato: chiudi questa finestra e staccalo di nuovo.'; return; }
    document.title = d.f.nome + ' · Project Viewer & Organizer';
    if (!STATO.radice) { $('msg-vuoto').textContent = 'Nessun progetto aperto.'; return; }
    await caricaAlbero();                               // serve per ← → fra immagini, PDF gemello, versioni
    document.title = d.f.nome + ' · Project Viewer & Organizer';
    const f = FILES.find((x) => x.rel === d.f.rel);
    if (f) apriFile(f); else if (d.f.virtuale && d.cache) apriVirtuale(d);
    else $('msg-vuoto').textContent = 'Il file non è più nella cartella del progetto.';
  };
  if (SOLO) {
    const salva = () => { try { localStorage.setItem(POS, JSON.stringify({ x: screenX, y: screenY, w: outerWidth, h: outerHeight })); } catch (e) { /* */ } };
    let t = 0; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(salva, 400); });
    addEventListener('pagehide', () => { salva(); try { localStorage.removeItem('pv-stacca|' + SOLO); } catch (e) { /* */ } });
    setInterval(() => { if (screenX !== salva.x || screenY !== salva.y) { salva.x = screenX; salva.y = screenY; salva(); } }, 2000);
  }
})();

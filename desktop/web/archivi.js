// Project Viewer – archivi compressi: sfogliare ZIP / 7Z / RAR / TAR come cartelle e comprimere la cartella visionata
// archivi.js 1.1 – 15/12/2026
// Le voci si aprono nel viewer estratte in cache (una alla volta); l'archivio originale non viene mai modificato.
'use strict';

(function () {
  const EST = ['zip', 'rar', '7z', 'tar', 'tgz', 'gz', 'tbz2', 'bz2', 'txz', 'xz'];
  window.EST_ARCHIVI = EST;

  // ---------------------------------------------------------------- vista dell'archivio
  VISTE.archivio = async function (s, f, src) {
    attesa(s, 'Lettura dell\'elenco dell\'archivio…');
    const par = f.cacheArch ? { c: f.cacheArch } : { p: f.rel };
    const el0 = await api('archivio', par);
    const voci = el0.voci.filter((v) => v.n);
    // albero: cartelle anche implicite
    const radice = { nome: '', sub: new Map(), files: [] };
    const cartella = (perc) => {
      let n = radice;
      for (const p of perc) { if (!n.sub.has(p)) n.sub.set(p, { nome: p, sub: new Map(), files: [] }); n = n.sub.get(p); }
      return n;
    };
    let tot = 0, nFile = 0, cifrati = 0;
    for (const v of voci) {
      const parti = v.n.split('/').filter(Boolean);
      if (v.d) { cartella(parti); continue; }
      const nome = parti.pop();
      cartella(parti).files.push({ ...v, nome, est: estDi(nome), cat: catDi(nome) });
      tot += v.s || 0; nFile++; if (v.k) cifrati++;
    }
    const aperte = new Set(['']);
    let filtro = '';
    const lista = el('div', { class: 'ar-lista', role: 'tree' });
    const cerca = el('input', { type: 'search', class: 'xp-cerca', placeholder: 'Cerca nell\'archivio…', 'data-gramm': 'false' });
    const conta = (n) => n.files.length + [...n.sub.values()].reduce((a, x) => a + conta(x), 0);
    function riga(v, liv) {
      const g = { rel: v.n, nome: v.nome, est: v.est, cat: v.cat };
      const r = el('div', { class: 'ar-riga ar-file', style: `--l:${liv}`, title: v.n + (v.k ? ' (protetto da password)' : ''), ondblclick: () => apriVoce(f, v), onclick: () => apriVoce(f, v) },
        iconaFile(g), el('span', { class: 'ar-nome', text: v.nome + (v.k ? ' 🔒' : '') }),
        el('span', { class: 'ar-dim', text: v.s ? kB(v.s) : '' }), el('span', { class: 'ar-data', text: v.t ? data(v.t) : '' }));
      return r;
    }
    function disegnaNodo(n, perc, liv, out) {
      const subs = [...n.sub.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'it', { numeric: true }));
      for (const c of subs) {
        const p = perc ? perc + '/' + c.nome : c.nome;
        const ap = aperte.has(p) || filtro;
        const nc = conta(c);
        if (filtro && !haFiltro(c)) continue;
        out.push(el('div', { class: 'ar-riga ar-dir', style: `--l:${liv}`, onclick: () => { aperte.has(p) ? aperte.delete(p) : aperte.add(p); disegna(); } },
          el('span', { class: 'ar-fr', text: ap ? '▾' : '▸' }), el('span', { class: 'ar-cart', text: '📁' }), el('span', { class: 'ar-nome', text: c.nome }), el('span', { class: 'ar-dim', text: String(nc) })));
        if (ap) disegnaNodo(c, p, liv + 1, out);
      }
      const fs = n.files.filter((v) => !filtro || v.n.toLowerCase().includes(filtro)).sort((a, b) => a.nome.localeCompare(b.nome, 'it', { numeric: true }));
      for (const v of fs) out.push(riga(v, liv));
    }
    const haFiltro = (n) => n.files.some((v) => v.n.toLowerCase().includes(filtro)) || [...n.sub.values()].some(haFiltro);
    function disegna() {
      const out = [];
      disegnaNodo(radice, '', 0, out);
      lista.innerHTML = '';
      if (!out.length) lista.append(el('div', { class: 'nota', text: filtro ? 'Nessuna voce corrisponde alla ricerca.' : 'Archivio vuoto.' }));
      lista.append(...out);
    }
    let tC = 0;
    cerca.oninput = () => { clearTimeout(tC); tC = setTimeout(() => { filtro = cerca.value.trim().toLowerCase(); disegna(); }, 200); };
    const intest = el('div', { class: 'xp-intest' });
    intest.innerHTML = `<b>${esc(f.nome)}</b><span>Archivio .${esc(f.est)} · ${nFile} file${tot ? ' · ' + kB(tot) + ' non compressi' : ''}${f.size ? ' · ' + kB(f.size) + ' compresso' : ''}</span>`;
    s.vista.innerHTML = '';
    const box = el('div', { class: 'xp' }, intest,
      el('div', { class: 'xp-barra-schede' }, el('span', { class: 'nota', style: 'margin:0', text: 'Clic su un file per aprirlo nel viewer (estratto solo in una cartella temporanea).' }), cerca),
      el('div', { class: 'xp-corpo' },
        el0.nota ? el('div', { class: 'avviso', text: el0.nota }) : null,
        el0.troppe ? el('div', { class: 'avviso', text: 'Archivio molto grande: mostrate le prime 50.000 voci.' }) : null,
        cifrati ? el('div', { class: 'avviso', text: `${cifrati} file sono protetti da password: il viewer non li può aprire.` }) : null,
        lista));
    s.vista.append(box);
    if (radice.sub.size === 1 && !radice.files.length) aperte.add([...radice.sub.keys()][0]);
    disegna();
    s.azioni.push(bottone('± cartelle', () => { if (aperte.size > 1) { aperte.clear(); aperte.add(''); } else { const tutte = (n, p) => { for (const c of n.sub.values()) { const q = p ? p + '/' + c.nome : c.nome; aperte.add(q); tutte(c, q); } }; tutte(radice, ''); } disegna(); }, 'Espande o chiude tutte le cartelle dell\'archivio'));
    if (attiva === s) attiva_(s);
    s.stampa = () => stampaHTML(f.nome, `<h3>${esc(f.rel)}</h3><pre style="font:10px Consolas,monospace">${esc(voci.filter((v) => !v.d).map((v) => `${v.n}\t${v.s ? kB(v.s) : ''}\t${v.t ? data(v.t) : ''}`).join('\n'))}</pre>`);
  };

  async function apriVoce(arch, v) {
    if (v.k) return avvisoStampa('File protetto da password: aprirlo con 7-Zip o WinRAR.', true, 6000);
    const rel = (arch.rel || arch.nome) + ' › ' + v.n;
    const s0 = schede.find((s) => s.f.rel === rel);
    if (s0) return attiva_(s0);
    const est = estDi(v.nome);
    const g = { rel, dir: arch.nome + ' › ' + v.n.split('/').slice(0, -1).join('/'), nome: v.nome, est, cat: catDi(v.nome), size: v.s, mtime: v.t, virtuale: true, daArchivio: true };
    const s = nuovaScheda(g);
    attiva_(s);
    attesa(s, 'Estrazione di ' + v.nome + '…');
    try {
      const r = await api('estrai', { ...(arch.cacheArch ? { c: arch.cacheArch } : { p: arch.rel }), v: v.x });
      s.cache = r.url; s.cacheNome = r.nome; g.size = r.size;
      if (EST.includes(est)) g.cacheArch = r.cache;          // archivio dentro l'archivio
      const vis = viewerPer(est);
      const usa = (['office', 'dgn'].includes(vis)) ? 'altroArch' : vis;
      await VISTE[usa](s, g, r.url);
      if (attiva === s) attiva_(s);
    } catch (e) { errore(s, e); }
  }
  VISTE.altroArch = async function (s, f, src) {
    carta(s, 'Anteprima non disponibile dall\'archivio', `<b>${esc(f.nome)}</b><br>I file .${esc(f.est)} si convertono con i programmi del PC solo dalla cartella del progetto. <a href="${esc(src)}" download="${esc(f.nome)}">Scarica una copia</a> per aprirla.`);
  };

  // ---------------------------------------------------------------- comprimere la cartella visionata
  function finestraComprimi() {
    const vecchio = $('dlg-comprimi'); if (vecchio) vecchio.remove();
    const st = STATO?.strumenti || {};
    const cartelle = [''].concat([...new Set(FILES.map((f) => f.dir).filter(Boolean).flatMap((d) => d.split('/').map((_, i, a) => a.slice(0, i + 1).join('/'))))].sort((a, b) => a.localeCompare(b, 'it', { numeric: true })));
    // 1.8.4: una o più cartelle a scelta (caselle di spunta); una cartella spuntata comprende le sue sottocartelle
    const scelte = new Set([capitolo || '']);
    const sotto = (d, s) => !s || d === s || d.startsWith(s + '/');
    const lista = el('div', { class: 'ar-cartelle' });
    const disegnaLista = () => {
      lista.innerHTML = '';
      for (const d of cartelle) {
        const coperta = [...scelte].some((s) => s !== d && sotto(d, s));
        const n = FILES.filter((f) => sotto(f.dir, d)).length;
        const c = el('input', { type: 'checkbox' }); c.checked = scelte.has(d) || coperta; c.disabled = coperta;
        c.onchange = () => { if (c.checked) { for (const s of [...scelte]) if (sotto(s, d)) scelte.delete(s); scelte.add(d); } else scelte.delete(d); disegnaLista(); aggiorna(); };
        const liv = d ? d.split('/').length : 0;
        lista.append(el('label', { style: `padding-left:${4 + liv * 16}px`, title: d || A?.radice || '' }, c,
          el('span', { text: ' ' + (d ? '📁 ' + d.split('/').pop() : `📦 Tutto il progetto (${A?.nome || ''})`) }), el('small', { text: '  ' + n })));
      }
    };
    const comune = () => {                        // cartella comune alle cartelle scelte
      const l = [...scelte]; if (!l.length || l.includes('')) return '';
      let p = l[0].split('/');
      for (const s of l.slice(1)) { const q = s.split('/'); let i = 0; while (i < p.length && p[i] === q[i]) i++; p = p.slice(0, i); }
      return p.join('/');
    };
    const nomeArchivio = () => { const l = [...scelte]; if (l.length === 1) return (l[0] ? l[0].split('/').pop() : A?.nome) || 'progetto'; const c = comune(); return (c ? c.split('/').pop() : A?.nome || 'progetto') + '_selezione'; };
    const fmt = el('select', {},
      el('option', { value: 'zip', text: 'ZIP (si apre ovunque, anche senza programmi)' }),
      el('option', { value: '7z', text: '7z (più compatto' + (st['7z'] ? ', con 7-Zip)' : st.tar ? ', con tar di Windows)' : ': serve 7-Zip)') }),
      el('option', { value: 'rar', text: 'RAR' + (st.rar ? ' (con WinRAR)' : ': serve WinRAR, non trovato') }));
    const cUlt = el('input', { type: 'checkbox' }); cUlt.checked = soloUltime;
    const cTipi = el('input', { type: 'checkbox' }); cTipi.checked = filtroCat !== 'TUTTI';
    const info = el('div', { class: 'nota' }), stato = el('div', { class: 'nota' });
    const barra = el('div', { class: 'ar-prog' }, el('div'));
    const elenco = () => FILES.filter((f) => [...scelte].some((s) => sotto(f.dir, s)) && (!cUlt.checked || f.ultima) && (!cTipi.checked || filtroCat === 'TUTTI' || f.cat === filtroCat));
    const aggiorna = () => { const l = elenco(); info.textContent = `${scelte.size} cartell${scelte.size === 1 ? 'a' : 'e'} · ${l.length} file · ${kB(l.reduce((a, f) => a + (f.size || 0), 0))} da comprimere in «${nomeArchivio()}». Il nuovo archivio va nella cartella Download; la cartella del progetto non viene modificata.`; };
    cUlt.onchange = cTipi.onchange = aggiorna;
    let lav = null;
    const bVai = el('button', { class: 'b primario', text: 'Comprimi' });
    const bMostra = el('button', { class: 'b', text: 'Mostra il file nella cartella', style: 'display:none', onclick: () => lav && api('mostra_file', { id: lav }) });
    const chiudiD = () => { if (lav && !fatto) api('comprimi_stato', { id: lav, annulla: '1' }).catch(() => {}); d.remove(); };
    let fatto = false;
    bVai.onclick = async () => {
      const l = elenco(); if (!l.length) return (stato.textContent = 'Nessun file da comprimere.');
      bVai.disabled = true; bMostra.style.display = 'none'; barra.firstChild.style.width = '0'; stato.textContent = 'Compressione in corso…';
      try {
        const r = await fetch('/api/comprimi', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ dir: comune(), nome: nomeArchivio(), formato: fmt.value, files: l.map((f) => f.rel) }) });
        const j = await r.json(); if (j.errore) throw new Error(j.errore);
        lav = j.id;
        for (;;) {
          await new Promise((ok) => setTimeout(ok, 600));
          const x = await api('comprimi_stato', { id: lav }).catch((e) => ({ stato: 'errore', errore: e.message }));
          if (x.tot) barra.firstChild.style.width = Math.round(100 * x.fatti / x.tot) + '%';
          if (x.stato === 'in corso') { stato.textContent = `Compressione in corso… ${x.fatti || 0} / ${x.tot || '?'} file`; continue; }
          if (x.stato === 'errore') throw new Error(x.errore);
          fatto = true; barra.firstChild.style.width = '100%';
          stato.innerHTML = `Fatto: <b>${esc(x.out)}</b> (${kB((x.kB || 0) * 1024)}).`;
          bMostra.style.display = ''; break;
        }
      } catch (e) { stato.textContent = 'Errore: ' + e.message; }
      finally { bVai.disabled = false; }
    };
    const d = el('div', { id: 'dlg-comprimi', class: 'dlg-sfondo', onclick: (e) => { if (e.target === d) chiudiD(); } },
      el('div', { class: 'carta dlg' },
        el('h3', { text: '🗜 Comprimi cartelle' }),
        el('label', { text: 'Cartelle da mettere nell\'archivio (una o più; ogni cartella comprende le sue sottocartelle)' }), lista,
        el('div', { class: 'azioni', style: 'margin:2px 0 4px' }, el('button', { class: 'b', text: 'Nessuna', onclick: () => { scelte.clear(); disegnaLista(); aggiorna(); } }), el('button', { class: 'b', text: 'Tutto il progetto', onclick: () => { scelte.clear(); scelte.add(''); disegnaLista(); aggiorna(); } })),
        el('label', { text: 'Formato' }), fmt,
        el('label', { style: 'font-weight:400' }, cUlt, ' Solo le ultime versioni (le revisioni superate restano fuori)'),
        el('label', { style: 'font-weight:400' }, cTipi, ' Solo il tipo di file filtrato ora nell\'elenco'),
        info, barra, stato,
        el('div', { class: 'azioni' }, bVai, bMostra, el('button', { class: 'b', text: 'Chiudi', onclick: chiudiD }))));
    document.body.append(d); disegnaLista(); aggiorna();
  }
  window.finestraComprimi = finestraComprimi;
  const opz = document.querySelector('#lato .opz');
  if (opz) opz.append(el('button', { class: 'b', id: 'b-comprimi', style: 'min-height:24px;padding:0 7px', title: 'Comprime una o più cartelle a scelta in un unico archivio ZIP, 7z o RAR nella cartella Download', text: '🗜', onclick: () => { if (STATO?.radice) finestraComprimi(); } }));
})();

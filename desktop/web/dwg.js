// Project Viewer & Organizer – DXF -> DWG con un programma CAD del PC
// dwg.js 1.0 – 15/12/2026
// Motori: ODA File Converter (gratuito, anche per Windows), AutoCAD (accoreconsole, senza finestre), nanoCAD,
// oppure un altro CAD indicato col percorso (script /b). Versione DWG a scelta. Il DXF del progetto non cambia:
// si converte una copia e il DWG va in Download\Project Viewer\DWG.
'use strict';
(function () {
  const $ = (id) => document.getElementById(id);
  const NOMI = { oda: 'ODA File Converter (gratuito)', autocad: 'AutoCAD (accoreconsole, senza finestre)', nanocad: 'nanoCAD', altro: 'Altro programma CAD (indica il percorso)' };
  const leggi = () => { try { return Object.assign({ motore: '', ver: '2018', exe: '' }, JSON.parse(localStorage.getItem('pv-dwg') || '{}')); } catch (e) { return { motore: '', ver: '2018', exe: '' }; } };
  const scrivi = (o) => localStorage.setItem('pv-dwg', JSON.stringify(o));
  let MOT = null;
  async function motori() { if (!MOT) MOT = await api('cad_motori'); return MOT; }

  async function converti(f, o = leggi()) {
    const r = await api('dxf_dwg', { p: f.rel, motore: o.motore, ver: o.ver, exe: o.exe || '' });
    if (r.errore) throw new Error(r.errore);
    return r.file;
  }

  async function finestra(files) {
    const vecchio = $('dlg-dwg'); if (vecchio) vecchio.remove();
    const o = leggi(), m = await motori().catch(() => ({ trovati: {}, versioni: ['2018', '2013', '2010', '2007', '2004', '2000'] }));
    if (!o.motore) o.motore = ['oda', 'autocad', 'nanocad'].find((k) => m.trovati[k]) || 'oda';
    const selM = el('select', { style: 'width:100%' }, ...Object.entries(NOMI).map(([k, n]) => el('option', { value: k, text: n + (k === 'altro' ? '' : m.trovati[k] ? '  ✓ trovato' : '  – non trovato') })));
    selM.value = o.motore;
    const selV = el('select', {}, ...m.versioni.map((v) => el('option', { value: v, text: 'AutoCAD ' + v }))); selV.value = o.ver;
    const exe = el('input', { value: o.exe, placeholder: 'es. C:\\Program Files\\...\\programma.exe', style: 'width:100%', 'data-gramm': 'false' });
    const rigaExe = el('div', {}, el('label', { text: 'Percorso del programma CAD' }), exe);
    const percorso = el('div', { class: 'nota' }), stato = el('div', { class: 'nota' });
    const mostra = () => {
      rigaExe.style.display = selM.value === 'altro' ? '' : 'none';
      percorso.textContent = selM.value !== 'altro' && m.trovati[selM.value] ? m.trovati[selM.value]
        : selM.value === 'oda' ? 'ODA File Converter non è installato. È gratuito: scaricalo (versione Windows) da https://www.opendesign.com/guestfiles/oda_file_converter, installalo e riapri questa finestra: viene trovato da solo.'
        : selM.value === 'altro' ? 'Il programma riceve il DXF e uno script (FILEDIA 0, SALVACOME, ESCI) con l\'opzione /b, come AutoCAD e i CAD compatibili.' : 'Non trovato in Programmi.';
    };
    const bOda = el('button', { class: 'b', text: '⇩ Scarica ODA File Converter (gratuito)', onclick: () => apriUrl('https://www.opendesign.com/guestfiles/oda_file_converter') });
    const mostra2 = () => { mostra(); bOda.style.display = selM.value === 'oda' && !m.trovati.oda ? '' : 'none'; };
    selM.onchange = mostra2;
    const vai = async () => {
      const opz = { motore: selM.value, ver: selV.value, exe: exe.value.trim() }; scrivi(opz);
      bVai.disabled = true; const fatti = [], err = [];
      for (const [i, f] of files.entries()) {
        stato.textContent = `Conversione ${i + 1}/${files.length}: ${f.nome}… (con nanoCAD o un altro CAD la finestra del programma può comparire per qualche secondo)`;
        try { fatti.push(await converti(f, opz)); } catch (e) { err.push(`${f.nome}: ${e.message}`); }
      }
      bVai.disabled = false;
      stato.innerHTML = (fatti.length ? `Fatto: ${fatti.length} DWG in <b>${esc(fatti[0].replace(/[\\/][^\\/]+$/, ''))}</b>.` : '') + (err.length ? `<br><span style="color:#b3261e">${esc(err.join(' · '))}</span>` : '');
      if (fatti.length) bMostra.style.display = ''; bMostra.onclick = () => api('mostra_file', { p: fatti[0] });
    };
    const bVai = el('button', { class: 'b primario', text: `⇄ Converti in DWG (${files.length})`, onclick: vai });
    const bMostra = el('button', { class: 'b', text: 'Mostra in cartella', style: 'display:none' });
    const d = el('div', { id: 'dlg-dwg', class: 'dlg-sfondo', onclick: (e) => { if (e.target === d) d.remove(); } },
      el('div', { class: 'carta dlg', style: 'max-width:620px' },
        el('h3', { text: '⇄ Salva come DWG' }),
        el('div', { class: 'nota', text: `${files.length === 1 ? files[0].nome : files.length + ' file DXF'}: si converte una copia, il DXF del progetto non cambia. Il DWG va in Download\\Project Viewer\\DWG.` }),
        el('label', { text: 'Programma che scrive il DWG' }), selM, percorso, bOda, rigaExe,
        el('label', { text: 'Versione DWG' }), selV, stato,
        el('div', { class: 'azioni' }, bVai, bMostra, el('button', { class: 'b', text: 'Chiudi', onclick: () => d.remove() }))));
    document.body.append(d); mostra2();
  }
  window.PV_DWG = { converti, finestra, leggi };
})();

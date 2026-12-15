// Project Viewer – lettura STEP / IGES / BREP in un thread separato (occt-import-js, OpenCascade LGPL-2.1)
importScripts('occt-import-js.js');
let occt = null;
onmessage = async (ev) => {
  try {
    occt = occt || await occtimportjs({ locateFile: (p) => p });
    const r = occt.ReadFile(ev.data.formato, new Uint8Array(ev.data.buffer), { linearUnit: 'millimeter', linearDeflectionType: 'bounding_box_ratio', linearDeflection: 0.001, angularDeflection: 0.5 });
    postMessage({ ok: !!(r && r.success), r });
  } catch (e) { postMessage({ ok: false, errore: String(e && e.message || e) }); }
};

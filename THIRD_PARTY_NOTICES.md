# Third-party components / Componenti di terze parti

Project Viewer is released under the **GNU General Public License v3.0 or later** (see `LICENSE`).
It bundles the following libraries, each under its own license; the license texts are next to the files.

| Component | Version | License | Where | Source |
|---|---|---|---|---|
| three.js | r170 | MIT | `*/ifc/lib/three.module.min.js`, `OrbitControls.js`, `PointerLockControls.js` | https://github.com/mrdoob/three.js |
| web-ifc | 0.0.81 | MPL-2.0 | `*/ifc/lib/web-ifc-api.js`, `*.wasm` | https://github.com/ThatOpen/engine_web-ifc |
| dxf-viewer | 1.0.51 (patched: hatches under texts) | MPL-2.0 | `*/cad/cad.js`, `cad-worker.js` (esbuild bundle, sources and patch in `desktop/web/cad/sorgenti`) | https://github.com/vagran/dxf-viewer |
| LibreDWG (libredwg-web) | 0.6 | GPL-3.0-or-later | `*/cad/libredwg-web.js`, `libredwg-web.wasm` | https://github.com/LibreDWG/libredwg, https://github.com/mlightcad/libredwg-web |
| HyperFormula | 3.x | GPL-3.0 (license key `gpl-v3`) | `*/lib/hyperformula.full.min.js` | https://github.com/handsontable/hyperformula |
| SheetJS Community Edition | 0.18.5 | Apache-2.0 | `*/lib/xlsx.full.min.js` | https://git.sheetjs.com/sheetjs/sheetjs |
| docx-preview | 0.3.x | Apache-2.0 | `*/lib/docx-preview.min.js` | https://github.com/VolodymyrBaydalka/docxjs |
| JSZip | 3.10 | MIT or GPL-3.0 | `*/lib/jszip.min.js` | https://github.com/Stuk/jszip |
| pdf.js | 3.11.174 | Apache-2.0 | `*/lib/pdfjs` (text extraction for comparison, review and AI; PDF display in the web app) | https://github.com/mozilla/pdf.js |
| DejaVu fonts | 2.37 | Bitstream Vera / DejaVu license | `*/fonts` | https://dejavu-fonts.github.io |
| three.js `PointerLockControls`, `OrbitControls` | r170 | MIT | `*/ifc/lib` | three.js examples |
| three.js `RoomEnvironment`, postprocessing passes (EffectComposer, RenderPass, OutputPass, SMAAPass) | r170 | MIT | `*/ifc/lib/RoomEnvironment.js`, `postfx.js` | three.js examples |
| n8ao | 2.1.1 | ISC | `*/ifc/lib/postfx.js` (esbuild bundle, see `LICENSE_postfx.txt`) | https://github.com/N8python/n8ao |
| postprocessing (pmndrs) | — | Zlib | `*/ifc/lib/postfx.js` | https://github.com/pmndrs/postprocessing |
| three-mesh-bvh | 0.8.3 | MIT | `*/ifc/lib/bvh.js` (see `LICENSE_bvh.txt`) | https://github.com/gkjohnson/three-mesh-bvh |
| three.js loaders (STL, OBJ, glTF, PLY, 3MF, FBX, Collada) | r170 | MIT | `desktop/web/modelli/lib/loaders3d.js` (esbuild bundle) | https://github.com/mrdoob/three.js |
| occt-import-js (Open CASCADE) | — | LGPL-2.1 | `desktop/web/modelli/lib/occt` (STEP, IGES, BREP) | https://github.com/kovacsv/occt-import-js |
| laz-perf | — | Apache-2.0 | `desktop/web/modelli/lib/lazperf` (LAZ point clouds) | https://github.com/hobuinc/laz-perf |
| Draco decoder | — | Apache-2.0 | `desktop/web/modelli/lib/draco` (compressed glTF) | https://github.com/google/draco |
| geotiff.js | 2.1.3 | MIT | `desktop/web/gis/lib/gislib.js` (esbuild bundle) | https://github.com/geotiffjs/geotiff.js |
| proj4js | 2.23 | MIT | `desktop/web/gis/lib/gislib.js` | https://github.com/proj4js/proj4js |
| pdf-lib | 1.17.1 | MIT | `desktop/web/lib/pdf-lib.min.js` (PDF merge, cover pages, automation) | https://github.com/Hopding/pdf-lib |
| UTIF.js | — | MIT | `desktop/web/lib/utif.js` (TIFF images) | https://github.com/photopea/UTIF.js |
| pako | 2.2.0 | MIT and Zlib | `desktop/web/lib/pako_inflate.min.js` | https://github.com/nodeca/pako |
| libheif-js | — | LGPL-3.0 | `desktop/web/lib/libheif` (HEIC/HEIF photos, loaded on demand) | https://github.com/catdad-experiments/libheif-js |

The Windows release ZIP also contains the **Python** embeddable distribution (PSF License, `python/LICENSE_Python.txt`),
https://www.python.org.

The LGPL components (occt-import-js, libheif-js) are loaded as separate files and can be replaced.
Because LibreDWG and HyperFormula are GPL-3.0, the whole application is distributed under GPL-3.0-or-later.

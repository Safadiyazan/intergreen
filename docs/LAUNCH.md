# Launch review — Intergreen (v1)

Synthesized under the `/xfn` playbook across **Engineering (`/swe`)**, **Tech Lead (`/tl`)**, **Security (`/sec`)**, **Reliability (`/sre`)**, **QA (`/qa`)**, **UX Design (`/uxd`)**, and **Science (`/sci`)**.

## 1. Review summary & tensions resolved
| Hat | Finding | Decider Resolution |
|---|---|---|
| **`/sci`** | The original VBA divides speed `S` (in **m/s**) by `80` inside `a = 1.5 - 1.5*(S/80)`, though the comment says `80 km/hr`. | **Keep as-is for v1 parity** with AutoIG, documented explicitly in `src/intergreen.js` and [DESIGN.md](DESIGN.md). Revisit in v2 behind a toggle. |
| **`/tl` & `/sre`** | Vendoring LibreDWG WebAssembly adds ~8 MB to the repo. Loading it on first paint would stall GitHub Pages. | **Lazy dynamic `import('./cad.js')`** only when the user clicks **New**. The bundled sample uses `dxf-lite.js` (zero WASM on first paint). |
| **`/sec`** | User-supplied project JSON and DXF/DWG files are untrusted. | Strict **Content-Security-Policy** in `index.html`, `validate()` on project JSON, `textContent` / DOM builders only (no `innerHTML` with user data), 60 MB file cap, client-side only. |
| **`/uxd`** | Engineers want an Autodesk-grade calm workspace, not a cluttered CAD clone. | Forma-inspired minimal layout: dark `#1b1f24` top bar, light `#f6f7f9` canvas with greyed-out CAD underlay, slim left tool rail, collapsible right panel with live matrix + cell drill-down. |
| **`/qa`** | Adjacent stop/exit lines that touch can generate false `L2 ≈ 0` / `L3 ≈ 0` conflicts; `orient()` returned `-0`. | Added `MIN_L = 0.5 m` filter in `src/model.js`, normalized `-0` to `0`, and verified 9/9 unit tests pass. |
| **`/swe`** | GPL-3.0 licence of `@mlightcad/libredwg-web` conflicts with Apache-2.0. | Owner decided to **relicense the repository to GPL-3.0** and vendor `vendor/libredwg/`. |

## 2. Single-DRI P0 action table
| Action | Owner | Status |
|---|---|---|
| Unit test suite passing (`9/9`) | `/qa` | Done |
| Strict CSP + JSON validation + no `innerHTML` | `/sec` | Done |
| Lazy WASM loading for fast first paint | `/sre` | Done |
| GPL-3.0 relicensing & README notice | `/tl` | Done |
| Verify visual layout in browser & against a real AutoCAD case | Owner | Post-deploy |

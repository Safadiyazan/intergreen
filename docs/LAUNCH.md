# Launch review — Intergreen (v1)

Synthesized under the `/xfn` playbook across **Engineering (`/swe`)**, **Tech Lead (`/tl`)**, **Security (`/sec`)**, **Reliability (`/sre`)**, **QA (`/qa`)**, **UX Design (`/uxd`)**, and **Science (`/sci`)**.

## 1. Review summary & tensions resolved
| Hat | Finding | Decider Resolution |
|---|---|---|
| **`/sci`** | The original VBA divides speed `S` (in **m/s**) by `80` inside `a = 1.5 - 1.5*(S/80)`, though the comment says `80 km/hr`. | **Keep as-is for v1 parity** with AutoIG, documented explicitly in `src/intergreen.js` and [DESIGN.md](DESIGN.md). Revisit in v2 behind a toggle. |
| **`/tl` & `/sre`** | Vendoring LibreDWG WebAssembly adds ~8 MB to the repo. Loading it on first paint would stall GitHub Pages. | **Lazy dynamic `import('./cad.js')`** only when the user clicks **New**. The bundled sample uses `dxf-lite.js` (zero WASM on first paint). |
| **`/sec`** | User-supplied project JSON and DXF/DWG files are untrusted. | Content-Security-Policy in `index.html` (`'unsafe-eval'` + `'wasm-unsafe-eval'` required by LibreDWG Emscripten WASM; `'unsafe-inline'` in `style-src`), `validate()` on project JSON (including `turns` sanitization), `textContent` / DOM builders only (no `innerHTML` with user data), 60 MB file cap, client-side only. |
| **`/uxd`** | Engineers want a calm, minimalist CAD workspace with clear workflow hierarchy, not a cluttered drafting clone. | Dark `#14181e` top bar with geometric 4-color mark, light `#f3f5f8` canvas with greyed-out CAD underlay, slim left tool rail, collapsible right panel with numbered `1→2→3` flow, live matrix + cell drill-down, clickable `Stop`/`Exit` chips, `← ↑ →` turn toggles, and safe **Select/Pan** default after drawing. |
| **`/qa`** | Adjacent stop/exit lines that touch can generate false `L2 ≈ 0` / `L3 ≈ 0` conflicts; `orient()` returned `-0`; `state.js` dropped `turns`. | Added `MIN_L = 0.5 m` filter in `src/model.js`, normalized `-0` to `0`, preserved/sanitized `turns` in `src/state.js`, and verified 10/10 unit tests pass. |
| **`/swe`** | GPL-3.0 licence of `@mlightcad/libredwg-web` conflicts with Apache-2.0. | Owner decided to **relicense the repository to GPL-3.0** and vendor `vendor/libredwg/`. |

## 2. Single-DRI P0 action table
| Action | Owner | Status |
|---|---|---|
| Unit test suite passing (`10/10`) | `/qa` | Done |
| CSP + JSON validation (`turns` preserved) + no `innerHTML` | `/sec` | Done |
| Lazy WASM loading + gefen default sample | `/sre` | Done |
| GPL-3.0 relicensing & README notice | `/tl` | Done |
| Verify visual layout in browser & against a real AutoCAD case | Owner | Post-deploy |

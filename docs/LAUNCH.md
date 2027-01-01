# Launch Review — Intergreen (v1)

Cross-functional readiness review across **Product (`/pm`)**, **User Research (`/uxr`)**, **UX Design (`/uxd`)**, **Tech Lead (`/tl`)**, **Software Engineering (`/swe`)**, **Science (`/sci`)**, **Security (`/sec`)**, **Reliability (`/sre`)**, and **Quality (`/qa`)**.

## 1. Key tensions & decisions
| Function | Tension surfaced | Resolution |
|---|---|---|
| **`/pm` & `/uxr`** | Auto cross-pairing arms fabricated U-turns and invalid turns on multi-phase intersections, confusing traffic engineers. | Switched to direct **Movement = Stop → Exit** modeling: each row defines one real movement with its own stop and exit line. |
| **`/uxd`** | Rigid 3-pane grid and 8 flat header buttons felt crowded and distracted from the drawing. | Redesigned into a **full-bleed canvas** with floating translucent chrome, 3 header controls (**File ▾**, **Import CAD**, **Export ▾**), bottom-center tool/snap dock, and numbered `1 → 2 → 3` inspector. |
| **`/sci`** | Original VBA `CalIG` divides speed `S` (in m/s) by `80` inside `a = 1.5 - 1.5*(S/80)`. | Kept verbatim in v1 for parity with legacy spreadsheets, documented transparently in `src/intergreen.js` and [DESIGN.md](DESIGN.md). |
| **`/tl` & `/sre`** | Vendored LibreDWG WASM is ~8 MB; loading eagerly would hurt first paint. | Dynamic `import('./cad.js')` on **Import CAD** only; sample loads via 21-line `dxf-lite.js` (zero WASM on initial visit). |
| **`/sec`** | Untrusted CAD/JSON uploads, CSP requirements for Emscripten WASM, and spreadsheet formula injection. | Hardened `state.validate()` (bounds, prototype keys, size caps), DOM-only text rendering (no `innerHTML`), formula-injection escaping in CSV/XLS, HTML escaping in PDF, zero external requests. |
| **`/qa`** | Invalid params could flow into exports; deleted movements left stale `adjust` offsets; sample had duplicate exit line. | Guarded `solve()` and all exports with `validateParams()`, pruned `adjust`/`off` on delete, cleaned Gefen sample, and added CI (`11/11` tests passing). |
| **`/swe`** | GPL-3.0 licence of `@mlightcad/libredwg-web` conflicted with Apache-2.0. | Relicensed repository to official **GPL-3.0** with OSS governance (`CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, CI, issue templates). |

## 2. Launch gate checklist
| Gate | Owner | Status |
|---|---|---|
| Automated unit tests & CI green (`11/11`) | `/qa` | Ready |
| Client-side security, CSP, and export escaping | `/sec` | Ready |
| Lazy WASM loading & zero third-party network calls | `/sre` | Ready |
| Realistic sample & manager-ready deliverables (`.csv`, `.xls`, `.png`, `.pdf`) | `/pm` | Ready |
| GPL-3.0 licensing & complete engineering docs | `/tl` | Ready |
| Final visual spot-check on GitHub Pages against a desktop CAD reference | Owner | Post-deploy |

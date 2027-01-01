# Technical Design Doc — Intergreen (web)

| | |
|---|---|
| **Status** | Shipped (v1) |
| **Reviewers** | Cross-functional review (see [LAUNCH.md](LAUNCH.md)) |
| **PRD** | [PRD.md](PRD.md) |

## 1. Context
Re-architect the AutoIG desktop CAD/VBA workflow as a zero-install, static, client-side web application. The kinematic core (`CalIG`) is preserved for numerical parity; CAD ingestion, movement modeling, curve generation, and deliverables are designed natively for the browser.

## 2. Architecture
```mermaid
flowchart LR
  F["User DWG / DXF"] --> C["cad.js (LibreDWG WASM, lazy)"]
  S["Sample DXF"] --> D["dxf-lite.js (zero WASM)"]
  C --> ST["state.js (validated project + autosave)"]
  D --> ST
  ST --> M["model.js (paths, conflicts, matrix, CSV/XLS)"]
  M --> G["geometry.js (2D math, Bezier, crossings)"]
  M --> IG["intergreen.js (CalIG formula)"]
  M --> V["view.js (full-bleed canvas)"]
  M --> P["panel.js (1-2-3 inspector)"]
  MN["main.js (wiring, PDF/PNG/JSON)"] --> ST
  V --> SN["snap.js (object snapping)"]
```
- **No build step, no framework:** native ES modules served statically from GitHub Pages, keeping the codebase small, auditable, and easy to fork.
- **Two-tier CAD loading:** the bundled sample (`samples/TR-IGMatrix-D4-gefen-YS-v02.dxf`) is parsed by `dxf-lite.js` (21 lines), avoiding the ~8 MB WebAssembly download on initial page load. User `.dwg`/`.dxf` files dynamically import `cad.js` on demand.
- **Pure calculation core:** `intergreen.js`, `geometry.js`, and `model.js` have zero DOM dependencies and are verified directly with Node's built-in test runner (`node --test tests/*.test.mjs`).

## 3. Data model
```js
project = {
  name: "TR-IGMatrix-D4-gefen-YS (sample)",
  cad: "samples/TR-IGMatrix-D4-gefen-YS-v02.dxf", // or null
  arms: [                                         // each entry is one Movement (Stop → Exit)
    { id: "a2", label: "E1", stop: [[x0,y0],[x1,y1]], exit: [[x2,y2],[x3,y3]] }
  ],
  params: { vcf: 50, vcs: 20, ve: 40, vl: 6, minIg: 4 },
  tightness: 0.5,                                 // default handle length / chord ratio
  adjust: { "a2": { o1: [dx, dy], o2: [dx, dy] } },
  off: [],
  view: { cx: 198900.8, cy: 747136.1, span: 44.7 }
}
```
`solve()` also supports a programmatic `{ stops, exits, movements }` schema for multi-phase stop-line configurations.

## 4. Algorithm
1. **Movements:** each configured entry with both a `stop` line and an `exit` line defines one movement directly (`Stop → Exit`). No implicit cross-pairing or U-turns are fabricated.
2. **Line orientation (`orient`):** each stop/exit line's endpoints are sorted into *left* and *right* relative to travel direction (unit normal oriented inward toward the junction centroid for stop lines and outward for exit lines).
3. **Edge trajectories (`edges`):** each movement generates a **left edge** (`stop.left → exit.left`) and a **right edge** (`stop.right → exit.right`) as 48-segment cubic Béziers (`P1 = P0 + d_in·k + o1`, `P2 = P3 − d_out·k + o2`, `k = tightness·|P3 − P0|`).
4. **Conflict detection (`solve`):** for every ordered pair of distinct movements `(clearing a, entering b)`:
   - Intersect all `2 × 2` edge combinations (`left/right × left/right`).
   - Filter geometric touches within `MIN_L = 0.5 m` of a stop line.
   - Check merges where both edges terminate at the same exit point (`dist < 1e-6`).
   - Measure `L2` along the clearing edge and `L3` along the entering edge from each respective stop line.
5. **Intergreen formula (`CalIG`, unchanged for parity):**

$$L_1 = \frac{S^2}{2A} + L_2 + l,\quad a = 1.5\left(1-\frac{S}{80}\right),\quad T_2(S) = t_r + \frac{-S+\sqrt{S^2+2L_1a}}{a}$$
$$t = \max\big(\max(T_2(S_{\text{fast}}), T_2(S_{\text{slow}})) - L_3/S_e,\; -2\big)$$

with $A = 3.5\;\text{m/s}^2$ and $t_r = 1\;\text{s}$. Note that the original VBA divides $S$ (in m/s) by 80; this is preserved verbatim for parity. The cell displays $\max(\text{minIg},\;\lceil t \rceil)$ in whole seconds while showing raw $t$ in the drill-down card and workbook.

## 5. Strategic trade-offs
| Alternative considered | Decision & rationale |
|---|---|
| Auto cross-pairing arms (`N×(N−1)`) | Replaced by direct `Movement = Stop → Exit` after real-drawing audits showed cross-pairing fabricated U-turns and invalid turns on multi-phase arms. |
| Browser Python runtime (Pyodide) | Rejected: 10+ MB download for ~100 lines of deterministic 2D geometry. |
| Server-side DWG conversion | Rejected: breaks client-side privacy guarantee and requires backend hosting. |
| Bundled SPA framework | Rejected: unnecessary build complexity for a single-screen engineering tool. |

## 6. Security & privacy
- **Zero network transmission:** drawings, project JSON, and exports are processed locally. No analytics, cookies, or external font/CDN requests.
- **Input hardening:** strict `validate()` checks line coordinates, duplicate IDs, parameter bounds, view bounds, and skips prototype keys (`__proto__`, `constructor`, `prototype`); 60 MB CAD cap and 5 MB JSON cap.
- **XSS & spreadsheet injection defenses:** UI renders exclusively via DOM `createElement` / text nodes (no `innerHTML` with user data); CSV and XML workbook exporters escape leading `=`, `+`, `-`, `@`, `\t`, `\r` characters; PDF report HTML-escapes all fields.
- **CSP:** configured in `index.html` with `'unsafe-eval' 'wasm-unsafe-eval'` required by the vendored Emscripten WebAssembly loader (`@mlightcad/libredwg-web@0.10.0`).

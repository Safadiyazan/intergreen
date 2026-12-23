# Design doc — Intergreen (web)

| | |
|---|---|
| **Status** | Implemented (v1) |
| **Reviewers** | XFN panel (see [LAUNCH.md](LAUNCH.md)) |
| **PRD** | [PRD.md](PRD.md) |

## 1. Context
Port the AutoIG AutoCAD/VBA add-in to a static web page. The engineering core, `CalIG`, is kept exactly as it was. Everything around it
(CAD access, user input, path generation) is redesigned for the browser.

## 2. Architecture
```mermaid
flowchart LR
  F["DWG / DXF file"] --> C["cad.js (LibreDWG WebAssembly)"]
  S["Sample DXF"] --> D["dxf-lite.js"]
  C --> ST["state.js (project + autosave)"]
  D --> ST
  ST --> M["model.js (paths, conflicts, matrix)"]
  M --> IG["intergreen.js (CalIG)"]
  M --> V["view.js (canvas)"]
  M --> P["panel.js (output)"]
  V --> SN["snap.js"]
```
- **No build step, no framework.** ES modules served as static files from GitHub Pages. Easy to audit and fork.
- **Two CAD readers.** The bundled sample is a tiny R12 DXF parsed by `dxf-lite.js`, so the first paint has no 8 MB
  WebAssembly download. User files go through LibreDWG (`vendor/libredwg`), loaded lazily the first time it's needed.
- **Pure core.** `geometry.js`, `model.js` and `intergreen.js` don't touch the DOM, so they're unit tested in Node (`node --test`).

## 3. Data model
```js
project = {
  arms: [{ id, label, stop: [[x,y],[x,y]] | null, exit: [[x,y],[x,y]] | null }],
  params: { vcf: 50, vcs: 20, ve: 40, vl: 6 },     // km/h, km/h, km/h, m
  adjust: { "W→N": { o1:[dx,dy], o2:[dx,dy] } },    // per-movement handle offsets
  off: ["S→W"],                                    // movements removed by the user
  tightness: 0.5                                   // default curve handle length / chord
}
```

## 4. Algorithm
**Movements.** Every ordered pair of approaches (A→B, A≠B) where A has a stop line and B has an exit line, minus `off`.

**Edges.** Each line's endpoints are sorted into *left* and *right* relative to the travel direction (the direction is the
line normal, oriented toward the junction centroid for stop lines and away from it for exit lines). A movement has a
**left edge** (left end of the stop line → left end of the exit line) and a **right edge** (right → right). This replaces the AutoIG
turning-radius block.

**Turning curve.** Each edge is a cubic Bézier: P0 = stop end, P3 = exit end, P1 = P0 + d_in·k, P2 = P3 − d_out·k,
k = tightness·|P3−P0|, plus the user's handle offsets. Straight movements come out straight. Turns get a smooth curve close to
a circular arc, with a radius that follows the junction geometry.

**Conflicts.** For clearing movement *i* and entering movement *j* from different approaches, all 2×2 edge pairs are
intersected (polyline, 48 segments). At each crossing:
- L2 = distance along the clearing edge from its stop line
- L3 = distance along the entering edge from its stop line

Movements sharing an exit also conflict at the exit (merge). Opposite movements from the same approach are never conflicts.

**Intergreen (AutoIG `CalIG`, unchanged).**

$$L_1 = \frac{S^2}{2A} + L_2 + l,\quad a = 1.5\left(1-\frac{S}{80}\right),\quad T_2(S) = t_r + \frac{-S+\sqrt{S^2+2L_1a}}{a}$$
$$t = \max\big(\max(T_2(S_{fast}), T_2(S_{slow})) - L_3/S_e,\; -2\big)$$

with A = 3.5 m/s² and t_r = 1 s. Speeds are in m/s inside the formula. Note that the original VBA divides an m/s speed by 80,
and that is reproduced as-is for parity. The matrix cell is the **maximum over all conflict points**, shown rounded up to whole seconds.

## 5. Alternatives considered
| Option | Why not |
|---|---|
| Python in the browser (Pyodide) | Adds 10+ MB and slow start-up for about 100 lines of maths. |
| Vehicle-width sweep | The edges already span the lanes the user drew, so this is the same as the VBA's left/right edges. |
| Fixed N/E/S/W | Fails for skewed and 5-arm junctions. |
| Server-side DWG conversion | Breaks the "files never leave your machine" promise and needs hosting. |
| React/Vite | Build tooling adds more to maintain than it gives for a single screen. |

## 6. Security and privacy
Everything is processed locally. There's no analytics, no cookies and no third-party requests apart from Google Fonts. The vendored WebAssembly is
pinned (`@mlightcad/libredwg-web@0.10.0`). Project JSON is parsed with `JSON.parse` and validated before use. Labels are rendered as text, never as HTML.

## 7. Open questions
- Should the `S/80` term in the acceleration be km/h (as the comment suggests)? It's kept as-is for parity and flagged in the UI docs.
- Pedestrian clearance (v2).

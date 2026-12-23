# Intergreen

Free, open-source, **client-side** web app that calculates a signalised intersection **intergreen matrix** directly from a DWG or DXF drawing. Nothing is uploaded to a server.

**Live app:** https://safadiyazan.github.io/intergreen/

## Features
- **Realistic default sample:** opens with `samples/TR-IGMatrix-D4-gefen-YS-v02.dxf` (316 polylines including zebra crossings, curbs, lane markings, and detectors) and pre-labelled `E1 / S / W / E2` approaches.
- **Blank mode:** click **Blank** to start on an empty 60 m metric grid with no CAD file.
- **Local DWG & DXF import:** click **Import CAD** to load `.dwg` or `.dxf` directly in the browser via vendored [LibreDWG WebAssembly](https://github.com/mlightcad/libredwg-web) (loaded lazily so the initial page stays fast).
- **Civil-engineer workflow:**
  - Safe **Select / Pan** default — drawing a stop or exit line automatically returns the mouse to pan so no unintended lines are created.
  - Clickable **Stop** and **Exit** chips on every approach, with Figma-style snapping (endpoint, midpoint, centre, intersection; hold `Alt` to bypass).
  - One-click **`←` `↑` `→`** movement-type toggles per approach (Left, Through, Right) so each stop line can be restricted to its real signalised movements (e.g. `E1` Through only, `E2` Left only).
  - **Movements** picker (open by default) with **All on** / **All off** controls.
- **AutoIG `CalIG` calculation:** checks all 4 edge combinations (`left/right × left/right`) per movement pair, filters touching-at-stop-line artefacts (`MIN_L = 0.5 m`), and applies a configurable **Min intergreen** floor (default `4 s`) while displaying the raw value in the cell drill-down.
- **Interactive output & export:** click any matrix cell to highlight clearing/entering paths, the deciding conflict point, `L2`, `L3`, raw `t`, and draggable curve handles. Export to **CSV** (UTF-8 BOM) or **Save** project JSON (includes a `results` snapshot).

## Docs
- [Product Requirements (PRD)](docs/PRD.md)
- [Technical Design Doc](docs/DESIGN.md)
- [UX Spec](docs/UX.md)
- [Test Plan](docs/TEST_PLAN.md)
- [XFN Launch Review](docs/LAUNCH.md)

## Development & tests
No build step is required. Serve the repository root with any static server, and run unit tests with Node.js:

```bash
node --test tests/model.test.mjs
```

## Licence
Licensed under **GPL-3.0** (matching the vendored `@mlightcad/libredwg-web` WebAssembly DWG reader).

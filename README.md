# Intergreen

Free, open-source, **client-side** web app that calculates an intersection **intergreen matrix** directly from a DWG or DXF drawing. Nothing is uploaded to a server.

**Live app:** https://safadiyazan.github.io/intergreen/

## Features
- Opens with a real signalised junction sample (`samples/M-12068.5-TRL-PL-V02.dxf`), ready to inspect in seconds.
- **New** loads your own **DWG** or **DXF** directly in the browser using a vendored [LibreDWG WebAssembly](https://github.com/mlightcad/libredwg-web) reader (loaded lazily so the initial page stays tiny).
- Draw **stop lines** and **exit lines** for any number of approaches with Figma-style snapping (endpoint, midpoint, centre, intersection; hold `Alt` to bypass).
- Automatic turning curves for both **left** and **right** edges of each movement, with draggable handles to fine-tune any path.
- Checks all 4 edge combinations per movement pair and takes the worst-case intergreen time using the AutoIG `CalIG` formula.
- Interactive output matrix: click any cell to highlight the clearing/entering paths, the governing conflict point, and `L2` / `L3` / `t`.
- Export matrix to **CSV**; save/open projects as **JSON**.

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

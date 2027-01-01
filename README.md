# Intergreen

Free, open-source, **100% client-side** web application for computing signalised intersection **intergreen matrices** directly from CAD drawings (`.dwg` / `.dxf`) or a blank metric grid. No drawings or project data ever leave the browser.

**Live app:** https://safadiyazan.github.io/intergreen/

## Key capabilities
- **Instant sample workspace:** opens with a real signalised junction (`samples/TR-IGMatrix-D4-gefen-YS-v02.dxf`) pre-configured with 4 movements (`E1`, `S`, `W`, `E2`) so engineers can inspect the workflow immediately.
- **Local CAD import:** **Import CAD** parses `.dwg` and `.dxf` files in-browser via a vendored [LibreDWG WebAssembly](https://github.com/mlightcad/libredwg-web) reader (loaded lazily on first import; initial load stays lightweight).
- **Blank metric grid:** start without a drawing via **File → New blank grid**.
- **Direct movement modeling (`Stop → Exit`):**
  - Each row in **`1 · Movements`** defines one signalised movement by its **Stop line** (entrance) and **Exit line**, with object snapping (endpoint, midpoint, centre, intersection; hold `Alt` to bypass).
  - Drawing a Stop line automatically advances to Exit when missing, then returns to **Select / Pan**.
  - Automatic turning curves are generated for both **left** and **right** lane edges, with color-coded drag handles to refine any trajectory.
- **AutoIG `CalIG` calculation:** checks all 4 edge combinations (`left/right × left/right`) for every movement pair, filters stop-line touch artefacts (`MIN_L = 0.5 m`), applies a configurable **Min intergreen** floor (default `4 s`), and exposes the exact deciding conflict point (`L2`, `L3`, critical edges, and raw `t`) on cell click.
- **Deliverables (`Export ▾`):**
  - **Intergreen matrix (`.csv`)** — UTF-8 with BOM, formula-injection safe.
  - **Full workbook (`.xls`)** — multi-tab SpreadsheetML (`Matrix`, `Pairs`, `Parameters`) ready for any spreadsheet application.
  - **Junction diagram (`.png`)** — labelled canvas snapshot.
  - **Summary report (`.pdf`)** — print-ready manager report with KPIs, embedded diagram, design parameters, matrix, and conflicting pairs table.

## Documentation
- [Product Requirements (PRD)](docs/PRD.md)
- [Technical Design Doc](docs/DESIGN.md)
- [UX Spec](docs/UX.md)
- [Test Plan](docs/TEST_PLAN.md)
- [Launch Review](docs/LAUNCH.md)
- [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Code of Conduct](CODE_OF_CONDUCT.md)

## Development & tests
Zero build step. Serve the repository root with any static HTTP server and run the unit tests with Node.js (v20+):

```bash
node --test tests/*.test.mjs
```

## Licence
Licensed under **GNU General Public License v3.0** ([LICENSE](LICENSE)), matching the vendored `@mlightcad/libredwg-web` WebAssembly DWG reader.

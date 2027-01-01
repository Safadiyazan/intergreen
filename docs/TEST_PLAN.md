# Test plan — Intergreen (web)

| | |
|---|---|
| **Status** | Passing (v1) |
| **Test runner** | Node.js built-in test runner (`node --test tests/model.test.mjs`) |
| **Last run** | 2027-01-01 (`10 pass, 0 fail`) |

## 1. Automated unit tests (`tests/model.test.mjs`)
- **Formula parity**: checks `intergreen(L2, L3, DEFAULTS)` against the AutoIG `CalIG` VBA reference across a 6×5 grid of `(L2, L3)` values (tolerance < 0.006 s).
- **Floor & monotonicity**: verifies the `-2 s` lower bound and that clearing time grows with `L2`.
- **Parameter validation**: accepts defaults and rejects invalid speeds (e.g. `ve = 0`).
- **Polyline crossings**: verifies exact intersection coordinates and arc-length distances `(L2, L3)` along both polylines.
- **Line orientation**: verifies `orient()` returns the inward unit normal and sorts endpoints into left/right of travel (including avoiding `-0`).
- **4-arm symmetric junction**: verifies 12 movements, rotational symmetry of matrix values, no same-approach conflicts, and merge conflicts at shared exits.
- **Movement toggling & CSV export**: verifies removing a movement drops its row and column, CSV dimensions match, and `show()` rounds up to whole seconds cleanly.
- **Bundled sample**: verifies `samples/sample.project.json` validates, parses `TR-IGMatrix-D4-gefen-YS-v02.dxf` (> 300 polylines), produces 4 movements (unique exit lines, no U-turns, no `S` right turn), and every cell has `L2 > 0.5 m`, `L3 > 0.5 m`, and a finite `t`.
- **Untrusted JSON validation**: rejects missing `arms`, malformed lines, duplicate IDs, sanitizes `turns`, and truncates long/HTML labels.
- **Independent stops/exits**: verifies two stop lines on the same arm generate separate movements.

## 2. Manual QA checklist (pre-release)
- [ ] Load `https://safadiyazan.github.io/intergreen/` — sample 4-arm `E1 / S / W / E2` junction renders immediately without loading the 8 MB WebAssembly.
- [ ] Click a cell in the matrix — clearing path (red), entering path (blue), critical conflict point, and drag handles highlight.
- [ ] Drag a handle — curve and intergreen time update live; **Reset paths** restores the default curve.
- [ ] Upload a local `.dwg` and `.dxf` via **Import CAD** — WebAssembly loads lazily, drawing renders greyed out, no network upload occurs.
- [ ] Draw Stop and Exit lines with endpoint / midpoint / centre / intersection snapping; hold `Alt` to temporarily disable snapping; `Esc` cancels and returns to **Select / Pan**.
- [ ] Export CSV and Workbook (`.xls`) and open in spreadsheet software (UTF-8 BOM included for CSV).

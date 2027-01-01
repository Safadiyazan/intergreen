# Test Plan — Intergreen (web)

| | |
|---|---|
| **Status** | Passing (v1) |
| **Test runner** | Node.js built-in test runner (`node --test tests/*.test.mjs`) |
| **CI** | `.github/workflows/test.yml` (runs on every push & PR to `main`) |
| **Last run** | 2027-01-01 (`11 pass, 0 fail`) |

## 1. Automated unit tests (`tests/model.test.mjs`)
1. **Formula parity:** verifies `intergreen(L2, L3, DEFAULTS)` against AutoIG `CalIG` across a `6 × 5` grid of `(L2, L3)` values (tolerance `< 0.006 s`).
2. **Floor & monotonicity:** verifies the `-2 s` lower bound and that clearance time grows with `L2`.
3. **Parameter validation:** accepts valid defaults and rejects zero/invalid speeds.
4. **Polyline crossings:** verifies intersection coordinates and arc-length distances `(L2, L3)`.
5. **Line orientation:** verifies `orient()` returns the inward unit normal (without `-0`) and sorts left/right endpoints.
6. **4-arm symmetric junction:** verifies 4 direct through movements, rotational symmetry, perpendicular conflicts, and zero opposing conflicts.
7. **Movement removal & CSV shape:** verifies removing a movement drops its row/column and `show()` ceiling rounding.
8. **Bundled sample (`TR-IGMatrix-D4-gefen-YS-v02.dxf`):** validates `samples/sample.project.json`, parses `> 300` DXF polylines, produces 4 movements (`E1`, `S`, `W`, `E2`), confirms no `E1↔W` conflict, and checks every cell has `L2 > 0.5 m`, `L3 > 0.5 m`, and finite `t`.
9. **Untrusted JSON validation:** rejects malformed objects, incomplete lines, duplicate IDs, sanitizes `turns`, clamps invalid params/view, and truncates long labels.
10. **Independent stops/exits schema:** verifies two stop lines on the same arm produce separate movements.
11. **Workbook XML & formula escaping:** verifies `toWorkbookXml()` outputs `Matrix`, `Pairs`, and `Parameters` sheets, escapes leading `=` formula triggers, and applies `minIg` floor consistently.

## 2. Manual QA checklist
- [ ] Initial load renders the 4-arm Gefen sample immediately without fetching the 8 MB WebAssembly binary.
- [ ] Clicking a matrix cell highlights clearing (red) and entering (blue) paths, critical point, and color-coded handles.
- [ ] Dragging a handle updates curves and intergreen time live; **Reset paths** enables only when adjusted.
- [ ] **Import CAD** loads a local `.dwg` and `.dxf` with lazy WASM loading and zero network upload.
- [ ] Drawing a Stop line advances to Exit when missing, then returns to Select / Pan; `Esc` cancels draft before clearing inspected cell.
- [ ] All 4 **Export ▾** deliverables (`.csv`, `.xls`, `.png`, `.pdf`) produce accurate, clean output.

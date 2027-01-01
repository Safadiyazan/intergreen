# PRD — Intergreen (web)

| | |
|---|---|
| **Status** | Shipped (v1) |
| **Author** | Yazan Safadi |
| **Last updated** | 2027-01-01 |
| **Related** | [Design doc](DESIGN.md) · [UX spec](UX.md) · [Test plan](TEST_PLAN.md) · [Launch review](LAUNCH.md) |

## 1. Summary & problem
Traffic engineers must produce an **intergreen matrix** for every signalised intersection. Traditionally this requires measuring clearing (`L2`) and entering (`L3`) distances to every conflict point by hand in desktop CAD and transferring them to a spreadsheet. The earlier AutoIG VBA add-in automated part of this workflow, but required desktop CAD software, a licence, an installer, and manual placement of turning-radius blocks per movement.

## 2. Goal
Deliver a free, open-source, **static, 100% client-side** web application that turns a junction drawing (`.dwg` / `.dxf`) or metric grid into an auditable intergreen matrix and manager-ready deliverables in minutes — with zero installation, zero sign-in, and zero server uploads.

### Non-goals (v1)
- Full signal timing plans (phase sequence, cycle length, offsets). Intergreen calculation only.
- Pedestrian and cyclist intergreen intervals (planned for v2).
- Modifying or saving CAD drawing entities.
- Server-side storage, accounts, or real-time collaboration.

## 3. Target users
| Persona | Primary job-to-be-done |
|---|---|
| **Traffic / signal design engineer** | Produce an accurate, defensible intergreen matrix quickly from an existing DWG/DXF plan. |
| **Reviewing authority / lead engineer** | Audit a submitted matrix by inspecting the exact governing conflict point, `L2`/`L3`, and parameters. |
| **Transportation student / educator** | Explore how junction geometry and approach speeds affect clearance intervals. |

## 4. User journey
1. **Land on sample:** the app opens immediately on a real signalised junction (`TR-IGMatrix-D4-gefen-YS-v02.dxf`) with 4 movements (`E1`, `S`, `W`, `E2`) and a live matrix.
2. **Start a project:** click **Import CAD** to load a local `.dwg` or `.dxf` (greyed out underneath), or choose **File → New blank grid**.
3. **Define movements (`Stop → Exit`):** add movements, draw each movement's **Stop line** and **Exit line** with object snapping (endpoint, midpoint, centre, intersection). Drawing a Stop line advances to Exit when missing, then returns to **Select / Pan**.
4. **Inspect & refine:** click any matrix cell to highlight only the clearing (red) and entering (blue) paths, see the deciding conflict point (`L2`, `L3`, critical edges, raw `t`), and drag color-coded handles to refine curves.
5. **Deliver (`Export ▾`):** export **Intergreen matrix (`.csv`)**, **Full workbook (`.xls`)**, **Junction diagram (`.png`)**, or print-ready **Summary report (`.pdf`)**, and save the workspace via **File → Save project (`.json`)**.

## 5. Requirements
| ID | Priority | Requirement | Status |
|---|---|---|---|
| R1 | P0 | Reads `.dwg` and `.dxf` locally in the browser; zero user data leaves the device. | Done |
| R2 | P0 | Opens with a realistic pre-labelled sample junction. | Done |
| R3 | P0 | Direct `Movement = Stop → Exit` modeling with editable labels and object snapping. | Done |
| R4 | P0 | Automatic left/right edge turning curves with draggable control handles. | Done |
| R5 | P0 | Checks all 4 edge-pair crossings (`left/right × left/right`) and takes the worst case via AutoIG `CalIG`. | Done |
| R6 | P0 | Live output matrix with cell drill-down (`L2`, `L3`, critical edges, raw `t`, conflict count). | Done |
| R7 | P0 | Deliverables: CSV matrix, multi-tab `.xls` workbook, PNG diagram, print-ready PDF report, JSON save/open. | Done |
| R8 | P1 | Editable speeds, vehicle length, minimum intergreen floor (default `4 s`), and curve tightness. | Done |
| R9 | P1 | Automatic session persistence in `localStorage`. | Done |
| R10 | P2 | Pedestrian / cyclist intergreens and multi-phase lane-group presets. | Future |

## 6. Success metrics
- **Time to first matrix** on a real drawing: under 5 minutes (vs. ~20 minutes manual baseline).
- **Formula parity:** within `±0.01 s` of AutoIG `CalIG` for identical `(L2, L3)` (verified by automated tests).
- **Zero-instruction usability:** first-time engineers can inspect the sample and trace any cell without documentation.

## 7. Risks & mitigations
| Risk | Mitigation |
|---|---|
| Unsupported DWG revision | Clear error toast advising DWG 2018 or DXF; vendored LibreDWG can be bumped in `vendor/`. |
| Output treated as certified without review | Engineering judgement disclaimer in UI, PDF report, and README; every cell shows its full trace. |
| GPL-3.0 copyleft from LibreDWG | Repository licensed under official GPL-3.0 with full notice in [LICENSE](../LICENSE) and [README.md](../README.md). |
| Auto-generated curve differs from swept path | Per-movement color-coded Bézier handles + global curve tightness slider. |

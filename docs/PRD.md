# PRD — Intergreen (web)

| | |
|---|---|
| **Status** | Approved for v1 |
| **Author** | Yazan Safadi |
| **Last updated** | 2026-12-23 |
| **Related** | [Design doc](DESIGN.md) · [UX spec](UX.md) · [Test plan](TEST_PLAN.md) · [Launch review](LAUNCH.md) |

## 1. Problem
Traffic engineers have to produce an **intergreen matrix** for every signalised junction. Today that means measuring
clearing and entering distances to each conflict point by hand in CAD, then putting them into a spreadsheet. The author's
earlier tool (AutoIG, an AutoCAD VBA add-in) automated part of this, but it needed AutoCAD, a licence, an installer and a
"turning-radius block" placed by hand for every movement.

## 2. Goal
A free, open-source, **static, client-side** web page that turns a junction drawing into an intergreen matrix in
minutes, with no install, no account and no upload to any server.

### Non-goals (v1)
- Full signal timing (phases, cycle length, offsets). Intergreen only.
- Pedestrian or cyclist intergreens (planned for v2).
- Editing the CAD drawing itself.
- Server-side storage, sign-in or sharing.

## 3. Users
| Persona | Need |
|---|---|
| **Signal design engineer** (primary) | A defensible matrix fast, from the DWG they already have. |
| **Reviewer / authority engineer** | Checking a submitted matrix: which conflict point governs each cell, and why. |
| **Student / educator** | Seeing how distances and speeds drive intergreen times. |

## 4. User journey
1. Opens the page. A **real junction sample** is already labelled and the matrix is visible, so the value is clear in 5 seconds.
2. Clicks **New → DWG/DXF**. The drawing loads greyed out. Nothing leaves the browser.
3. For each approach, draws the **stop line** and the **exit line** with snapping (endpoint / midpoint / centre / intersection).
4. Turning paths appear automatically. Drags a handle if a path looks wrong.
5. Reviews the **output panel**: clicking a cell shows the two paths and the deciding conflict point with L2, L3 and t.
6. Removes movements that don't exist (e.g. a banned turn), adjusts speeds, then **exports CSV** and saves the project JSON.

## 5. Requirements
| ID | Priority | Requirement |
|---|---|---|
| R1 | P0 | Reads DWG and DXF in the browser. No network calls with user data. |
| R2 | P0 | Opens with a labelled real-world sample. |
| R3 | P0 | Any number of approaches with editable labels. Stop and exit lines drawn with snapping. |
| R4 | P0 | Automatic turning paths (left and right edge per movement), editable with handles. |
| R5 | P0 | All 4 edge-pair crossings are checked per movement pair. Worst case taken, using the AutoIG `CalIG` formula. |
| R6 | P0 | Output panel: matrix, cell drill-down (L2, L3, t, point), movement on/off. |
| R7 | P0 | CSV export of the matrix. JSON save and open of the project. |
| R8 | P1 | Speeds and vehicle length can be changed, with live recalculation. |
| R9 | P1 | Autosave to localStorage. |
| R10 | P2 | PDF report, pedestrian intergreens, per-lane movements. |

## 6. Success metrics
- **Time to first matrix** on your own drawing: under 5 min (AutoIG baseline: about 20 min).
- **Parity**: within ±0.1 s of the `CalIG` formula for the same L2/L3 (unit tested).
- **Adoption**: GitHub stars and forks, and issues opened by practising engineers.

## 7. Risks
| Risk | Mitigation |
|---|---|
| DWG parsing fails on some versions | Clear error message plus a "Save As DXF" hint. LibreDWG is updated through `vendor/`. |
| Users treat output as certified | A disclaimer in the UI and README: engineering judgement is required. Every cell can be traced. |
| GPL-3.0 (from LibreDWG) puts off some users | Licence decision made by the owner. Documented in [LAUNCH.md](LAUNCH.md). |
| Auto paths are unrealistic for odd geometry | Handles for each movement. The deciding point is always shown. |

# UX Spec — Intergreen (web)

**Direction:** a calm, full-bleed technical CAD canvas with floating translucent chrome, self-evident workflow hierarchy, and zero tutorial clutter.

## Core UX principles
1. **Canvas first:** the drawing fills 100% of the viewport edge-to-edge; controls float unobtrusively around the perimeter.
2. **Zero-instruction hierarchy:** the floating right inspector is numbered **`1 · Movements`** → **`2 · Design parameters`** → **`3 · Intergreen matrix`** so engineers follow the flow naturally.
3. **Disciplined header (3 controls):**
   - **`File ▾`** — Load sample, New blank grid, Open project (`.json`), Save project (`.json`).
   - **`Import CAD`** — single outlined trigger for local `.dwg` / `.dxf` files.
   - **`Export ▾`** (single primary CTA) — Intergreen matrix (`.csv`), Full workbook (`.xls`), Junction diagram (`.png`), Summary report (`.pdf`).
4. **Safe, fluid drawing:** mouse defaults to **Select / Pan** (`grab` cursor). Drawing a **Stop line** auto-advances to **Exit line** if missing, then returns to **Select / Pan**. A floating mode pill appears centered at the top *only* while drawing.
5. **Visual traceability:** dashed exit lines carry outlined labels (`E1′`, `S′`, `W′`, `E2′`). Selecting a movement highlights its paths; clicking any matrix cell isolates the clearing (**red**) and entering (**blue**) paths, marks the governing conflict point, color-codes the drag handles and critical edges, and displays `L2`, `L3`, and raw `t`.

## Workspace layout
```
┌─────────────── floating dark header (42 px) ────────────────────────────────┐
│ ◆ Intergreen | project title          File ▾   [Import CAD]   (Export ▾)    │
└─────────────────────────────────────────────────────────────────────────────┘
                         [ floating draw mode pill ]
                                                     ┌────────────────────────┐
                                                     │ 1 · Movements          │
             full-bleed light viewport (#f3f5f8)     │ 2 · Design parameters  │
                greyed-out CAD underlay (#b8bec6)    │ 3 · Intergreen matrix  │
                                                     │     └ cell drill-down  │
                                                     └────────────────────────┘
┌───────────────┐       ┌─────────────────────────────┐
│ x, y m · snap │       │ V  S  E  F  |  □  △  ○  ×   │
└───────────────┘       └─────────────────────────────┘
```

## Visual tokens
| Token | Value |
|---|---|
| Font | System sans-serif (`system-ui`, `-apple-system`, `Segoe UI`, `Roboto`), 13 px base, tabular numerals in tables, monospace coordinates |
| Chrome | `#181a1f` dark header, `#fffffffa` translucent floating surfaces with subtle elevation shadow, `10–12 px` radius |
| Accent | `#1a73e8` primary actions & selection; `#ea4335` clearing path; `#1a73e8` entering path |
| Movement palette | High-contrast cycle: blue, red, amber, green, purple, teal, orange, magenta |
| CAD underlay | `#b8bec6` 1 px hairlines; user geometry always renders crisp on top |

## Accessibility & keyboard shortcuts
- Native buttons, inputs, and `<details>` menus with ARIA roles, `aria-pressed`, `aria-expanded`, and tooltips.
- Mutual exclusivity on header menus; clicking outside, choosing an item, or pressing `Esc` closes open menus.
- Scoped `Esc`: cancels an active drawing tool/draft first; a second `Esc` deselects an inspected matrix cell.
- Shortcuts: `V` Select/Pan, `S` Stop line, `E` Exit line, `F` Fit drawing, `Alt` temporarily bypass object snap, `Enter`/`Space` toggle matrix cell.
- Responsive: below `760 px`, the inspector becomes a bottom drawer rather than hiding controls.

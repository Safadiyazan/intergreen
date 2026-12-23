# UX spec — Intergreen (web)

**Direction:** a calm fusion of **Google product clarity** (self-evident flow, zero-tutorial UX, generous whitespace, single primary action) and **Autodesk Forma precision** (dark technical header, light CAD viewport, tabular numerals, crisp hairlines).

## Core UX principles
1. **Zero-instruction flow:** The UI should not need a manual. The right panel is numbered **`1 · Approaches & turns`** → **`2 · Design parameters`** → **`3 · Intergreen matrix`** so the journey reads top-to-bottom naturally.
2. **Safe by default:** The mouse defaults to **Select / Pan**. Drawing only happens when you deliberately click **Stop** or **Exit**, and automatically returns to **Select / Pan** the moment the 2-point line is finished.
3. **Just-in-time guidance:** A floating mode pill appears centered above the canvas *only* while drawing (e.g. `Drawing Stop line for E1 · click 2 points · Esc to cancel`), keeping the viewport completely clean during review.
4. **Clear action grouping:** Top-bar file actions (`Sample`, `Blank`, `Import CAD`, `Open`, `Save`) are separated by a subtle divider from export actions (`PNG`, `Sheets`, and the single primary blue CTA `Export CSV`).
5. **Show the work:** Clicking any matrix cell highlights only the two conflicting movements, marks the deciding conflict point, and exposes `L2`, `L3`, `raw t`, edges, and draggable curve handles.

## Layout
```
┌──────────────── top bar (dark #1b1f24) ───────────────────────────────────────┐
│ ◆ Intergreen   file name    Sample Blank Import CAD Open Save │ PNG Sheets [Export CSV] │
├──┬──────────────────────────────────────────────────┬─────────────────────────┤
│V │      [ floating mode pill while drawing ]        │ 1 · Approaches & turns  │
│S │          canvas (light #f6f7f9, CAD grey)        │ 2 · Design parameters   │
│E │                                                  │ 3 · Intergreen matrix   │
│F │                                                  │      └ cell drill-down  │
├──┴──────────────── status bar: x,y · snap · hint ───┴─────────────────────────┤
```

## Visual language
| Token | Value |
|---|---|
| Font | Google Sans / Roboto, 13 px base, tabular numerals in tables |
| Chrome | `#1b1f24` bar, `#ffffff` panels, 1 px `#e3e6ea` dividers, 8 px radius |
| Accent | `#1a73e8` (selection, primary CTA) |
| Approach colours | Google palette, cycling: blue, red, yellow, green, purple, teal |
| Clearing / entering | red `#ea4335` / blue `#1a73e8` for the selected cell |
| CAD underlay | `#b8bec6` lines at 1 px; user work always renders on top |

## Accessibility
Every control is a native button or input with an accessible label or tooltip. Keyboard shortcuts (`V` Select, `S` Stop, `E` Exit, `F` Fit, `Esc` Cancel, `Alt` bypass snap) are exposed in tooltips. Colour is never the only cue — approach labels and `← ↑ →` turn symbols are always shown as text.

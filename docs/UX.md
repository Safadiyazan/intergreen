# UX spec — Intergreen (web)

**Direction:** inspired by Autodesk Forma: calm, technical and precise, but more minimal. The drawing is the hero and the chrome stays out of the way.

## Layout
```
┌──────────────── top bar (dark #1b1f24) ─────────────────────────────┐
│ ◆ Intergreen   file name            Sample  New  Open  Save  Export │
├──┬──────────────────────────────────────────────────┬───────────────┤
│V │                                                  │ Approaches    │
│S │          canvas (light #f6f7f9, CAD grey)        │ Parameters    │
│E │                                                  │ Output matrix │
│F │                                                  │  └ cell detail│
├──┴──────────────── status bar: x,y · snap · hint ───┴───────────────┤
```
- **Left rail:** Select/Pan (V), Stop line (S), Exit line (E), Fit (F). The snap toggles sit below them.
- **Right panel** (320 px, collapsible): the inputs, then the output. Results are always visible before export.

## Visual language
| Token | Value |
|---|---|
| Font | Google Sans / Roboto, 13 px base, tabular numerals in tables |
| Chrome | #1b1f24 bar, #ffffff panels, 1 px #e3e6ea dividers, 8 px radius |
| Accent | #1a73e8 (selection, primary actions) |
| Approach colours | Google palette, cycling: blue, red, yellow, green, then purple and teal |
| Clearing / entering | red #ea4335 / blue #1a73e8 for the selected cell |
| CAD | #b8bec6 lines at 1 px. The user's work is always drawn on top |

## Interactions
- **Snapping (Figma-style):** a marker shape shows the snap type (□ endpoint, △ midpoint, ○ centre, × intersection). Hold **Alt** to switch snapping off.
- **Drawing:** two clicks per line. Esc cancels. After a stop line the tool moves to Exit. After an exit line the next approach is selected.
- **Pan and zoom:** wheel zooms at the cursor, drag pans (with Select, or the middle mouse button in any tool).
- **Cell click:** highlights the clearing and entering paths, marks the deciding point, shows L2/L3/t and turns on handles for both movements.
- **Empty states** explain the next action in a single sentence.

## Accessibility
Every control is a native button or input with a label. Keyboard shortcuts for tools are shown in tooltips. Colour is never the only cue:
approach labels are drawn as text on the lines.

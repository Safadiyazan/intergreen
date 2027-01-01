// App wiring: files, tools, pointer input and rendering.
import { state, emit, onChange, restore, validate, blank } from './state.js';
import { solve, toCsv, toWorkbookXml, handles } from './model.js';
import { validateParams } from './intergreen.js';
import { parseDxfLite } from './dxf-lite.js';
import { buildIndex, snap } from './snap.js';
import { View } from './view.js';
import { renderArms, renderParams, renderOutput, addArm } from './panel.js';
import { sub, add } from './geometry.js';

const $ = s => document.querySelector(s);
const view = new View($('#canvas'));
let index = buildIndex([]), sol = null;
const SAMPLE = 'samples/sample.project.json';

// ---------- render loop ----------
onChange(() => {
  sol = solve(state.project); view.sol = sol;
  $('#title').textContent = state.project.name;
  renderArms($('#arms')); renderOutput($('#output'), sol); view.draw();
  document.querySelectorAll('[data-tool]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tool === state.ui.tool));
  status();
});
const toast = (msg, err) => { const t = $('#toast'); t.textContent = msg; t.className = 'toast show' + (err ? ' err' : ''); clearTimeout(toast.t); toast.t = setTimeout(() => (t.className = 'toast'), 3500); };
const busy = on => $('#busy').classList.toggle('show', on);

// ---------- loading ----------
function setCad(cad, fitBox) { state.cad = cad; index = buildIndex(cad.items); view.setCad(); view.fit(fitBox); }

async function loadProject(p, fit = true) {
  state.project = p; state.ui.cell = null; state.ui.active = p.arms[0]?.id ?? null;
  if (p.cad && /^samples\/[\w.-]+\.dxf$/.test(p.cad)) setCad(parseDxfLite(await (await fetch(p.cad)).text()), fit && p.view);
  else setCad({ layers: [], items: [] }, fit && p.view);
  renderParams($('#params')); emit();
}

async function loadSample() {
  busy(true);
  try { await loadProject(validate(await (await fetch(SAMPLE)).json())); } catch (e) { toast(`Could not load sample: ${e.message}`, true); } finally { busy(false); }
}

async function openCad(file) {
  if (file.size > 60e6) return toast('File is larger than 60 MB.', true);
  busy(true);
  try {
    const { readCad } = await import('./cad.js');                    // lazy: the 8 MB WebAssembly loads only here
    const cad = await readCad(new Uint8Array(await file.arrayBuffer()), file.name);
    if (!cad.items.length) throw new Error('No lines, polylines or arcs found in model space.');
    state.project = blank(file.name.replace(/\.(dwg|dxf)$/i, '')); state.ui.cell = null; state.ui.active = null;
    setCad(cad); renderParams($('#params')); addArm(); setTool('stop');
    toast('Drawing loaded locally. Draw the stop line of the first approach.');
  } catch (e) { toast(e.message || 'Could not read the file.', true); } finally { busy(false); }
}

async function openProject(file) {
  if (file.size > 5e6) return toast('Project file is larger than 5 MB.', true);
  try { const p = validate(JSON.parse(await file.text())); await loadProject(p); toast('Project opened.'); }
  catch (e) { toast(e.message, true); }
}

function download(name, text, type) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const safe = s => s.replace(/[^\w.-]+/g, '_').slice(0, 60) || 'intergreen';

// ---------- tools ----------
function setTool(t) { state.ui.tool = t; view.draft = null; pending = null; emit(false); }
let pending = null;   // first click of a line
function activeArm() { return state.project.arms.find(a => a.id === state.ui.active) || addArm(); }

function commitLine(p, q) {
  const arm = activeArm(), kind = state.ui.tool;
  arm[kind] = [p, q];
  state.ui.tool = (kind === 'stop' && !arm.exit) ? 'exit' : 'select';
  emit();
}

// ---------- pointer ----------
const cv = $('#canvas');
let drag = null;
const local = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
const extraSnaps = () => state.project.arms.flatMap(a => [...(a.stop || []), ...(a.exit || [])]);
function pick(e) {
  const [sx, sy] = local(e), w = view.toWorld(sx, sy);
  const s = !e.altKey && snap(index, w, 10 / view.v.s, state.ui.snaps, extraSnaps());
  return s ? { p: s.p, kind: s.kind } : { p: w, kind: null };
}
function hitHandle(e) {
  if (!state.ui.cell || !sol?.cells[state.ui.cell]) return null;
  const [sx, sy] = local(e);
  for (const id of state.ui.cell.split('|')) {
    const m = sol.mvs.find(x => x.id === id);
    if (!m) continue;
    const hs = handles(m);
    for (let i = 0; i < 2; i++) { const [hx, hy] = view.toScreen(hs[i]); if (Math.abs(hx - sx) < 8 && Math.abs(hy - sy) < 8) return { id, i }; }
  }
  return null;
}

cv.addEventListener('pointerdown', e => {
  cv.setPointerCapture(e.pointerId);
  const hh = e.button === 0 && hitHandle(e);
  if (hh) { drag = { handle: hh, last: view.toWorld(...local(e)) }; return; }
  if (e.button === 1 || (e.button === 0 && state.ui.tool === 'select')) { drag = { pan: local(e), moved: false }; return; }
  if (e.button !== 0) return;
  const { p } = pick(e);
  if (!pending) { pending = p; view.draft = [p, p]; }
  else { const a = pending; pending = null; view.draft = null; if (Math.hypot(...sub(a, p)) > 0.05) commitLine(a, p); }
  view.draw();
});
cv.addEventListener('pointermove', e => {
  const [sx, sy] = local(e);
  if (drag?.pan) { view.pan(sx - drag.pan[0], sy - drag.pan[1]); drag.pan = [sx, sy]; drag.moved = true; return; }
  if (drag?.handle) {
    const w = view.toWorld(sx, sy), d = sub(w, drag.last); drag.last = w;
    const adj = (state.project.adjust[drag.handle.id] ||= {}), k = drag.handle.i ? 'o2' : 'o1';
    adj[k] = add(adj[k] || [0, 0], d); emit(false); return;
  }
  const s = state.ui.tool === 'select' ? null : pick(e);
  view.hover = s?.kind ? s : null;
  cv.style.cursor = hitHandle(e) ? 'move' : state.ui.tool === 'select' ? 'grab' : 'crosshair';
  if (pending && s) view.draft = [pending, s.p];
  cur = view.toWorld(sx, sy); status(s?.kind); view.draw();
});
cv.addEventListener('pointerup', () => { if (drag?.handle) emit(); drag = null; });
cv.addEventListener('pointerleave', () => { view.hover = null; view.draw(); });
cv.addEventListener('wheel', e => { e.preventDefault(); view.zoomAt(...local(e), Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
cv.addEventListener('contextmenu', e => { e.preventDefault(); pending = null; view.draft = null; view.draw(); });

let cur = [0, 0];
const HINT = { select: 'Drag to pan · wheel to zoom · click a matrix cell to inspect', stop: 'Click two points across the approach lanes at the stop line', exit: 'Click two points across the exit lanes' };
const SNAP = { end: 'Endpoint', mid: 'Midpoint', cen: 'Centre', int: 'Intersection' };
function status(kind) {
  const arm = state.project.arms.find(a => a.id === state.ui.active);
  const pill = $('#modePill');
  if (state.ui.tool === 'select') {
    pill.className = 'mode-pill';
    pill.textContent = '';
  } else {
    const label = state.ui.tool === 'stop' ? 'Stop line' : 'Exit line';
    pill.textContent = `Drawing ${label}${arm ? ' for ' + arm.label : ''} · click 2 points · Esc to cancel`;
    pill.className = 'mode-pill show';
  }
  $('#status').textContent = `${cur[0].toFixed(2)}, ${cur[1].toFixed(2)} m${kind ? ' · ' + SNAP[kind] : ''}`;
  $('#hint').textContent = (state.ui.tool !== 'select' && arm ? `${arm.label}: ` : '') + HINT[state.ui.tool] + (state.ui.tool !== 'select' ? ' · Alt = no snap · Esc = cancel' : '');
}

// ---------- chrome ----------
document.querySelectorAll('[data-tool]').forEach(b => b.addEventListener('click', () => setTool(b.dataset.tool)));
document.querySelectorAll('[data-snap]').forEach(b => {
  b.setAttribute('aria-pressed', true);
  b.addEventListener('click', () => { const k = b.dataset.snap; state.ui.snaps[k] = !state.ui.snaps[k]; b.setAttribute('aria-pressed', state.ui.snaps[k]); });
});
$('#fit').addEventListener('click', () => view.fit());
$('#sample').addEventListener('click', loadSample);
$('#blank').addEventListener('click', () => { state.project = blank('Blank junction'); state.ui.cell = null; state.ui.active = null; setCad({ layers: [], items: [] }, { cx: 0, cy: 0, span: 60 }); renderParams($('#params')); addArm(); setTool('stop'); toast('Blank metric grid ready. Draw the first stop line.'); });
$('#fileCad').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) openCad(f); });
$('#fileProj').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) openProject(f); });
$('#save').addEventListener('click', () => {
  const minIg = state.project.params.minIg ?? -2;
  const results = sol ? { csv: toCsv(sol, minIg), movements: sol.mvs.map(m => m.label), minIg } : null;
  download(`${safe(state.project.name)}.intergreen.json`, JSON.stringify({ ...state.project, view: { cx: view.v.cx, cy: view.v.cy, span: 0.9 * Math.min(cv.clientWidth, cv.clientHeight) / view.v.s }, results }, null, 2), 'application/json');
  toast('Project & matrix saved.');
});
$('#png').addEventListener('click', () => {
  const a = document.createElement('a');
  a.href = cv.toDataURL('image/png');
  a.download = `${safe(state.project.name)}_diagram.png`;
  a.click();
  toast('Diagram PNG downloaded.');
});
$('#xls').addEventListener('click', () => {
  const err = validateParams(state.project.params); if (err) return toast(err, true);
  if (!sol?.mvs.length) return toast('Nothing to export yet.', true);
  download(`${safe(state.project.name)}_intergreen.xls`, toWorkbookXml(sol, state.project), 'application/vnd.ms-excel');
  toast('Workbook downloaded (open in any spreadsheet application).');
});
$('#csv').addEventListener('click', () => {
  const err = validateParams(state.project.params); if (err) return toast(err, true);
  if (!sol?.mvs.length) return toast('Nothing to export yet.', true);
  download(`${safe(state.project.name)}_intergreen.csv`, '\ufeff' + toCsv(sol, state.project.params.minIg ?? -2), 'text/csv');
  toast('Matrix CSV downloaded.');
});
$('#collapse').addEventListener('click', () => { document.body.classList.toggle('panel-off'); });
addEventListener('keydown', e => {
  if (e.target.closest('input')) return;
  const k = e.key.toLowerCase();
  if (k === 'v') setTool('select'); else if (k === 's') setTool('stop'); else if (k === 'e') setTool('exit'); else if (k === 'f') view.fit();
  else if (k === 'escape') {
    if (pending || state.ui.tool !== 'select') { pending = null; view.draft = null; state.ui.tool = 'select'; emit(false); }
    else if (state.ui.cell) { state.ui.cell = null; emit(false); }
  }
});

// ---------- close header menus on click outside or item selection ----------
document.addEventListener('click', e => {
  document.querySelectorAll('details.menu[open]').forEach(d => {
    if (!d.contains(e.target) || e.target.closest('[role="menuitem"]')) d.removeAttribute('open');
  });
});

// ---------- start: last session if it was the user's own work, else the sample ----------
const last = restore();
if (last && !last.cad && last.arms.length) { loadProject(last); toast('Restored your last session. Load its drawing again with Import CAD.'); }
else loadSample();

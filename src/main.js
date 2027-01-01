// App wiring: files, tools, pointer input and rendering.
import { state, emit, onChange, restore, validate, blank } from './state.js';
import { solve, show, toCsv, toWorkbookXml, handles } from './model.js';
import { validateParams, DEFAULTS } from './intergreen.js';
import { parseDxfLite } from './dxf-lite.js';
import { buildIndex, snap } from './snap.js';
import { View } from './view.js';
import { renderArms, renderParams, renderOutput, addArm, setReplayHandler } from './panel.js';
import { sub, add } from './geometry.js';

const $ = s => document.querySelector(s);
const view = new View($('#canvas'));
setReplayHandler((key, cell, s) => {
  if (state.ui.playing === key) { view.stopReplay(); return; }
  state.ui.playing = key;
  renderOutput($('#output'), s);
  view.startReplay(key, cell, s, state.project.params, () => { state.ui.playing = null; renderOutput($('#output'), sol); });
});
let index = buildIndex([]), sol = null;
const SAMPLE = 'samples/sample.project.json';

// ---------- render loop ----------
onChange(() => {
  sol = validateParams(state.project.params) ? { centre: [0, 0], mvs: [], cells: {} } : solve(state.project);
  view.sol = sol;
  if (!state.ui.cell) view.stopReplay();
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
    toast('Drawing loaded locally. Draw the stop line of the first movement.');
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
  state.ui.tool = (kind === 'stop' && arm.kind !== 'ped' && !arm.exit) ? 'exit' : 'select';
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
    const d = pending && view.draft ? Math.hypot(view.draft[1][0] - view.draft[0][0], view.draft[1][1] - view.draft[0][1]) : 0;
    const step = pending ? `click 2nd point${d > 0.05 ? ' (' + d.toFixed(1) + ' m)' : ''}` : 'click 1st point';
    pill.textContent = `${label}${arm ? ' · ' + arm.label : ''} — ${step} · Esc to cancel`;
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
  const minIg = state.project.params.minIg ?? DEFAULTS.minIg;
  const results = sol && !validateParams(state.project.params) ? { csv: toCsv(sol, minIg), movements: sol.mvs.map(m => m.label), minIg } : null;
  const span = 0.9 * Math.min(cv.clientWidth, cv.clientHeight) / view.v.s;
  const viewBox = Number.isFinite(span) && span > 0 ? { cx: view.v.cx, cy: view.v.cy, span } : undefined;
  download(`${safe(state.project.name)}.intergreen.json`, JSON.stringify({ ...state.project, ...(viewBox ? { view: viewBox } : {}), results }, null, 2), 'application/json');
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
$('#pdf').addEventListener('click', () => {
  const err = validateParams(state.project.params); if (err) return toast(err, true);
  if (!sol?.mvs.length) return toast('Nothing to export yet.', true);
  const p = state.project, minIg = p.params.minIg ?? DEFAULTS.minIg;
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const img = cv.toDataURL('image/png');
  const pairRows = [];
  let maxIg = minIg;
  for (const a of sol.mvs) for (const b of sol.mvs) {
    const c = sol.cells[`${a.id}|${b.id}`];
    if (!c) continue;
    const shown = show(c.t, minIg);
    if (shown > maxIg) maxIg = shown;
    pairRows.push(`<tr><td>${esc(a.label)}</td><td>${esc(b.label)}</td><td>${c.crit.L2.toFixed(2)}</td><td>${c.crit.L3.toFixed(2)}</td><td>${esc(c.crit.ea)} × ${esc(c.crit.eb)}</td><td>${c.pts.length}</td><td>${c.t.toFixed(2)}</td><td><b>${shown}</b></td></tr>`);
  }
  const matHead = '<tr><th>C \\ E</th>' + sol.mvs.map(m => `<th>${esc(m.label)}</th>`).join('') + '</tr>';
  const matBody = sol.mvs.map(a => `<tr><th>${esc(a.label)}</th>` + sol.mvs.map(b => {
    const c = sol.cells[`${a.id}|${b.id}`];
    return c ? `<td>${show(c.t, minIg)}</td>` : '<td class="empty"></td>';
  }).join('') + '</tr>').join('');
  const win = window.open('', '_blank');
  if (!win) return toast('Pop-up blocked. Allow pop-ups to open the PDF report.', true);
  win.document.write(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(p.name)} — Intergreen Report</title>
<style>
  body{font:12px/1.45 system-ui,-apple-system,sans-serif;color:#202124;margin:28px;max-width:960px}
  h1{font-size:20px;margin:0 0 2px} h2{font-size:13px;text-transform:uppercase;letter-spacing:.5px;color:#5f6368;margin:20px 0 8px;border-bottom:1px solid #dadce0;padding-bottom:4px}
  .meta{color:#5f6368;font-size:11px;margin-bottom:16px}
  .kpis{display:flex;gap:12px;margin:12px 0 18px}
  .kpi{flex:1;border:1px solid #dadce0;border-radius:8px;padding:10px 12px}
  .kpi b{display:block;font-size:18px;font-weight:600}
  .kpi span{color:#5f6368;font-size:11px}
  img{width:100%;max-height:360px;object-fit:contain;border:1px solid #dadce0;border-radius:8px;background:#f3f5f8}
  table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums;margin-top:6px}
  th,td{border:1px solid #dadce0;padding:5px 8px;text-align:center}
  th{background:#f8f9fa;font-weight:600} td.empty{background:#f3f5f8}
  .params{width:auto} .params td,.params th{text-align:left;padding:4px 12px}
  .foot{margin-top:20px;font-size:10px;color:#5f6368}
  @media print{body{margin:12px} .noprint{display:none} h2{page-break-after:avoid} table,img{page-break-inside:avoid}}
</style></head><body>
  <button class="noprint" onclick="print()" style="float:right;padding:6px 14px;border-radius:999px;border:0;background:#1a73e8;color:#fff;cursor:pointer">Print / Save as PDF</button>
  <h1>${esc(p.name)}</h1>
  <div class="meta">Intergreen Calculation Report · Generated ${new Date().toISOString().slice(0, 10)} · Local client-side calculation</div>
  <div class="kpis">
    <div class="kpi"><b>${sol.mvs.length}</b><span>Active movements</span></div>
    <div class="kpi"><b>${pairRows.length}</b><span>Conflicting pairs</span></div>
    <div class="kpi"><b>${pairRows.length ? maxIg + ' s' : '—'}</b><span>Max intergreen</span></div>
    <div class="kpi"><b>${minIg} s</b><span>Minimum floor</span></div>
  </div>
  <h2>Junction diagram</h2>
  <img src="${img}" alt="Junction diagram">
  <h2>Design parameters</h2>
  <table class="params"><tr><th>Clearing fast</th><td>${p.params.vcf} km/h</td><th>Clearing slow</th><td>${p.params.vcs} km/h</td></tr>
  <tr><th>Entering speed</th><td>${p.params.ve} km/h</td><th>Vehicle length</th><td>${p.params.vl} m</td></tr>
  <tr><th>Min intergreen</th><td>${minIg} s</td><th>Curve tightness</th><td>${p.tightness}</td></tr></table>
  <h2>Intergreen matrix [s] — rows clear, columns enter</h2>
  <table>${matHead}${matBody}</table>
  <h2>Conflicting pairs &amp; distances</h2>
  <table><tr><th>Clearing</th><th>Entering</th><th>L2 [m]</th><th>L3 [m]</th><th>Edges</th><th>Conflicts</th><th>Raw t [s]</th><th>IG [s]</th></tr>${pairRows.join('') || '<tr><td colspan="8">No conflicting pairs</td></tr>'}</table>
  <p class="foot">Results support, and do not replace, qualified traffic engineering judgement.</p>
</body></html>`);
  win.document.close();
  setTimeout(() => win.print(), 250);
});
$('#csv').addEventListener('click', () => {
  const err = validateParams(state.project.params); if (err) return toast(err, true);
  if (!sol?.mvs.length) return toast('Nothing to export yet.', true);
  download(`${safe(state.project.name)}_intergreen.csv`, '\ufeff' + toCsv(sol, state.project.params.minIg ?? DEFAULTS.minIg), 'text/csv');
  toast('Matrix CSV downloaded.');
});
$('#collapse').addEventListener('click', () => {
  const off = document.body.classList.toggle('panel-off');
  $('#collapse').setAttribute('aria-expanded', String(!off));
});
addEventListener('keydown', e => {
  if (e.target.closest('input')) return;
  const k = e.key.toLowerCase();
  if (k === 'v') setTool('select'); else if (k === 's') setTool('stop'); else if (k === 'e') setTool('exit'); else if (k === 'f') view.fit();
  else if (k === 'escape') {
    if (pending || state.ui.tool !== 'select') { pending = null; view.draft = null; state.ui.tool = 'select'; emit(false); }
    else if (state.ui.cell) { state.ui.cell = null; emit(false); }
  }
});

// ---------- header menus: mutual exclusivity, click outside, and Escape ----------
document.querySelectorAll('details.menu').forEach(menu => {
  menu.addEventListener('toggle', () => {
    if (menu.open) document.querySelectorAll('details.menu[open]').forEach(other => { if (other !== menu) other.removeAttribute('open'); });
  });
});
document.addEventListener('click', e => {
  document.querySelectorAll('details.menu[open]').forEach(d => {
    if (!d.contains(e.target) || e.target.closest('[role="menuitem"]')) d.removeAttribute('open');
  });
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') document.querySelectorAll('details.menu[open]').forEach(d => d.removeAttribute('open'));
});

// ---------- start: last session if it was the user's own work, else the sample ----------
const last = restore();
if (last && !last.cad && last.arms.length) { loadProject(last); toast('Restored your last session. Load its drawing again with Import CAD.'); }
else loadSample();

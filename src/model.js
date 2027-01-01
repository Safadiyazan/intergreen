// Junction model: movements, edge paths, conflict points and the intergreen matrix. Pure (no DOM).
import { sub, add, mul, mid, dist, cross, unit, dot, bezier, crossings } from './geometry.js';
import { intergreenPair } from './intergreen.js';

const MIN_L = 0.5; // [m] crossings closer than this to a stop line are geometric touches, not conflicts

export const mvId = (a, b) => `${a.id}>${b.id}`;
export const mvLabel = (arms, id) => { const [f, t] = id.split('>'); const L = x => arms.find(a => a.id === x)?.label ?? '?'; return `${L(f)}→${L(t)}`; };

/** Junction centroid: mean of all line midpoints. */
export function centroid(arms) {
  const m = arms.flatMap(a => [a.stop, a.exit].filter(Boolean).map(l => mid(...l)));
  return m.length ? mul(m.reduce(add, [0, 0]), 1 / m.length) : [0, 0];
}

/**
 * Orient a stop/exit line: travel direction d (normal to the line, toward the centre for 'in', away for 'out')
 * and its endpoints sorted into left/right relative to d.
 */
export function orient(line, c, dir) {
  const [p, q] = line, m = mid(p, q), t = unit(sub(q, p));
  let d = [-t[1] || 0, t[0] || 0];
  if (dot(d, sub(c, m)) < 0) d = mul(d, -1);   // d now points toward the centre
  if (dir === 'out') d = mul(d, -1);
  const left = cross(d, sub(p, m)) > 0 ? p : q;
  return { d, left, right: left === p ? q : p };
}

/** Both edge polylines (left, right) for movement from → to. */
export function edges(from, to, c, opt = {}) {
  const k0 = opt.tightness ?? 0.5, adj = opt.adjust ?? {};
  const s = orient(from.stop, c, 'in'), e = orient(to.exit, c, 'out');
  return ['left', 'right'].map(side => {
    const P0 = s[side], P3 = e[side], k = k0 * dist(P0, P3);
    const P1 = add(add(P0, mul(s.d, k)), adj.o1 ?? [0, 0]);
    const P2 = add(sub(P3, mul(e.d, k)), adj.o2 ?? [0, 0]);
    return { side, ctrl: [P0, P1, P2, P3], pts: bezier(P0, P1, P2, P3) };
  });
}

/** Movement handles (midpoints of the two edges' control points), used for dragging. */
export const handles = m => [0, 1].map(i => mid(m.edges[0].ctrl[i + 1], m.edges[1].ctrl[i + 1]));

/** Classify a movement as Left ('L'), Through ('T'), or Right ('R') from travel direction to exit direction. */
export function turnType(from, to, c) {
  const s = orient(from.stop, c, 'in').d;
  const v = unit(sub(mid(...to.exit), mid(...from.stop)));
  if (dot(s, v) > 0.75) return 'T';
  return cross(s, v) > 0 ? 'L' : 'R';
}

/** Build every movement, conflict and matrix cell for a project.
 *  Supports either { stops, exits, movements } (multi-phase per arm) or legacy { arms }. */
export function solve(project) {
  const off = new Set(project.off || []);
  let stops, exits, pairs, pedMvs = [];
  if (Array.isArray(project.stops) && Array.isArray(project.exits)) {
    stops = project.stops.filter(s => s.line);
    exits = project.exits.filter(e => e.line);
    pairs = Array.isArray(project.movements)
      ? project.movements.map(m => [stops.find(s => s.id === m.from), exits.find(e => e.id === m.to), m.id, m.label]).filter(p => p[0] && p[1])
      : stops.flatMap(s => exits.filter(e => e.id !== s.id && e.arm !== s.arm).map(e => [s, e]));
  } else {
    const all = project.arms || [];
    const list = all.filter(a => a.kind !== 'ped' && a.stop && a.exit);
    pedMvs = all.filter(a => a.kind === 'ped' && a.stop);
    stops = list.map(a => ({ id: a.id, label: a.label, line: a.stop }));
    exits = list.map(a => ({ id: a.id, label: a.label, line: a.exit }));
    pairs = list.map((a, i) => [stops[i], exits[i], a.id, a.label]);
  }
  const c = centroid([...stops.map(s => ({ stop: s.line })), ...exits.map(e => ({ exit: e.line })), ...pedMvs.map(p => ({ stop: p.stop }))]);
  const mvs = [];
  for (const [s, e, customId, customLabel] of pairs) {
    const id = customId || mvId(s, e);
    if (off.has(id)) continue;
    const from = { id: s.id, label: s.label, stop: s.line }, to = { id: e.id, label: e.label, exit: e.line };
    const turn = turnType(from, to, c);
    mvs.push({ id, from: s.id, to: e.id, kind: 'veh', turn, label: customLabel || `${s.label}→${e.label}`, edges: edges(from, to, c, { tightness: project.tightness, adjust: project.adjust?.[id] }) });
  }
  for (const p of pedMvs) {
    if (off.has(p.id)) continue;
    mvs.push({ id: p.id, from: p.id, to: p.id, kind: 'ped', turn: 'P', label: p.label, edges: [{ side: 'cross', ctrl: [p.stop[0], p.stop[0], p.stop[1], p.stop[1]], pts: [p.stop[0], p.stop[1]] }] });
  }
  const cells = {};
  for (const a of mvs) for (const b of mvs) {
    if (a.from === b.from) continue; // same stop line = same signal group (no conflict)
    if (a.kind === 'ped' && b.kind === 'ped') continue; // pedestrian crossings do not conflict with each other
    const pts = [];
    for (const ea of a.edges) for (const eb of b.edges) {
      // Ignore touches at a stop line (adjacent stop and exit lines often share an endpoint).
      const minA = a.kind === 'ped' ? 0 : MIN_L, minB = b.kind === 'ped' ? 0 : MIN_L;
      for (const x of crossings(ea.pts, eb.pts)) if (x.a > minA && x.b > minB) pts.push({ p: x.p, L2: x.a, L3: x.b, ea: ea.side, eb: eb.side });
    }
    if (a.kind === 'veh' && b.kind === 'veh' && a.to === b.to) for (const ea of a.edges) for (const eb of b.edges) {   // merge at a shared exit
      const pa = ea.pts.at(-1), pb = eb.pts.at(-1);
      if (dist(pa, pb) < 1e-6 && !pts.some(q => dist(q.p, pa) < 1e-6)) pts.push({ p: pa, L2: len(ea.pts), L3: len(eb.pts), ea: ea.side, eb: eb.side });
    }
    if (!pts.length) continue;
    pts.forEach(q => { q.t = intergreenPair(q.L2, q.L3, a.kind, b.kind, project.params); });
    const crit = pts.reduce((m, q) => (q.t > m.t ? q : m));
    cells[`${a.id}|${b.id}`] = { t: crit.t, crit, pts };
  }
  return { centre: c, mvs, cells };
}

const len = P => P.slice(1).reduce((s, p, i) => s + dist(p, P[i]), 0);

/** Compass label (N, NE, E, SE, S, SW, W, NW) from junction centroid to a point. */
export function compassLabel(c, p) {
  const deg = (Math.atan2(p[1] - c[1], p[0] - c[0]) * 180) / Math.PI;
  const dirs = ['E', 'NE', 'N', 'NW', 'W', 'SW', 'S', 'SE'];
  return dirs[((Math.round(deg / 45) % 8) + 8) % 8];
}

/** Matrix value as shown and exported: whole seconds, rounded up, floored at minIg if provided. */
export const show = (t, minIg = -2) => Math.max(minIg, Math.ceil(t - 1e-9));

/** Prefix strings starting with formula triggers to prevent spreadsheet injection. */
const safeCell = s => /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;

/** CSV: rows = clearing, columns = entering. */
export function toCsv(sol, minIg = -2) {
  const esc = s => `"${safeCell(String(s)).replace(/"/g, '""')}"`;
  const head = ['Clearing \\ Entering', ...sol.mvs.map(m => m.label)].map(esc).join(',');
  const rows = sol.mvs.map(a => [esc(a.label), ...sol.mvs.map(b => { const c = sol.cells[`${a.id}|${b.id}`]; return c ? show(c.t, minIg) : ''; })].join(','));
  return [head, ...rows].join('\r\n') + '\r\n';
}

/** Multi-tab SpreadsheetML (.xls) workbook for spreadsheet applications: Matrix, Pairs, Parameters. */
export function toWorkbookXml(sol, project = {}) {
  const minIg = project.params?.minIg ?? -2;
  const x = s => safeCell(String(s)).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const cell = v => (v === '' || v === null || v === undefined) ? '<Cell/>'
    : typeof v === 'number' && Number.isFinite(v) ? `<Cell><Data ss:Type="Number">${v}</Data></Cell>`
    : `<Cell><Data ss:Type="String">${x(v)}</Data></Cell>`;
  const sheet = (name, rows) => `<Worksheet ss:Name="${x(name)}"><Table>` + rows.map(r => `<Row>${r.map(cell).join('')}</Row>`).join('') + `</Table></Worksheet>`;

  const matRows = [['Clearing \\ Entering', ...sol.mvs.map(m => m.label)]];
  for (const a of sol.mvs) matRows.push([a.label, ...sol.mvs.map(b => { const c = sol.cells[`${a.id}|${b.id}`]; return c ? show(c.t, minIg) : ''; })]);

  const pairRows = [['Clearing', 'Entering', 'Clearing L2 [m]', 'Entering L3 [m]', 'Edges', 'Conflicts', 'Raw t [s]', 'Intergreen [s]']];
  for (const a of sol.mvs) for (const b of sol.mvs) {
    const c = sol.cells[`${a.id}|${b.id}`];
    if (!c) continue;
    pairRows.push([a.label, b.label, +c.crit.L2.toFixed(2), +c.crit.L3.toFixed(2), `${c.crit.ea} x ${c.crit.eb}`, c.pts.length, +c.t.toFixed(2), show(c.t, minIg)]);
  }

  const p = project.params || {};
  const paramRows = [
    ['Parameter', 'Value', 'Unit'],
    ['Project', project.name || 'Untitled junction', ''],
    ['Clearing speed (fast)', p.vcf ?? '', 'km/h'],
    ['Clearing speed (slow)', p.vcs ?? '', 'km/h'],
    ['Entering speed', p.ve ?? '', 'km/h'],
    ['Vehicle length', p.vl ?? '', 'm'],
    ['Min intergreen floor', minIg, 's'],
    ['Curve tightness', project.tightness ?? 0.5, ''],
    ['Active movements', sol.mvs.length, ''],
    ['Conflicting pairs', pairRows.length - 1, ''],
  ];

  return '<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?>'
    + '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">'
    + sheet('Matrix', matRows) + sheet('Pairs', pairRows) + sheet('Parameters', paramRows)
    + '</Workbook>';
}

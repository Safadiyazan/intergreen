// CAD import: DWG/DXF -> flat list of polylines in model space (metres).
// Both formats go through LibreDWG (WebAssembly, GPL-3.0, vendored in /vendor/libredwg).
import { LibreDwg, Dwg_File_Type } from '../vendor/libredwg/dist/libredwg-web.js';

let lib;
const wasmDir = () => new URL('../vendor/libredwg/wasm/', import.meta.url).href.replace(/\/$/, '');

/** Lazily start the WebAssembly reader (about 8 MB, loaded only when needed). */
async function reader(dir = wasmDir()) { return (lib ||= await LibreDwg.create(dir)); }

/** Parse DWG or DXF bytes into { layers:[name], items:[{layer, pts:[[x,y]...]}] }. */
export async function readCad(bytes, name, dir) {
  const L = await reader(dir);
  const type = /\.dxf$/i.test(name) ? Dwg_File_Type.DXF : Dwg_File_Type.DWG;
  const raw = L.dwg_read_data(bytes, type);
  if (!raw) throw new Error('Could not read this file. Try saving it as DWG 2018 or DXF.');
  const db = L.convert(raw);
  L.dwg_free(raw);
  return normalize(db);
}

const ARC_STEP = Math.PI / 24;
function arc(c, r, a0, a1) {
  if (a1 < a0) a1 += 2 * Math.PI;
  const n = Math.max(2, Math.ceil((a1 - a0) / ARC_STEP)), out = [];
  for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; out.push([c.x + r * Math.cos(a), c.y + r * Math.sin(a)]); }
  return out;
}
// Polyline vertices with bulges (arc segments) -> points.
function bulged(vs, closed) {
  const out = [];
  const n = closed ? vs.length : vs.length - 1;
  for (let i = 0; i < n; i++) {
    const p = vs[i], q = vs[(i + 1) % vs.length], b = p.bulge || 0;
    out.push([p.x, p.y]);
    if (Math.abs(b) > 1e-6) {
      const th = 4 * Math.atan(b), d = Math.hypot(q.x - p.x, q.y - p.y), r = d / (2 * Math.sin(th / 2));
      const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2, h = r * Math.cos(th / 2);
      const nx = -(q.y - p.y) / d, ny = (q.x - p.x) / d;
      const c = { x: mx + nx * h, y: my + ny * h };
      const a0 = Math.atan2(p.y - c.y, p.x - c.x);
      const R = Math.abs(r);
      for (let k = 1; k < 8; k++) { const a = a0 + th * k / 8; out.push([c.x + R * Math.cos(a), c.y + R * Math.sin(a)]); }
    }
  }
  const last = vs[closed ? 0 : vs.length - 1];
  out.push([last.x, last.y]);
  return out;
}

/** Keep simple geometry in model space; blocks, text and hatches are skipped on purpose. */
export function normalize(db) {
  const ms = db.tables?.BLOCK_RECORD?.entries?.find(b => /^\*model_space$/i.test(b.name))?.handle;
  const items = [];
  for (const e of db.entities) {
    if (ms && e.ownerBlockRecordSoftId && e.ownerBlockRecordSoftId !== ms) continue;
    let pts;
    switch (e.type) {
      case 'LINE': pts = [[e.startPoint.x, e.startPoint.y], [e.endPoint.x, e.endPoint.y]]; break;
      case 'LWPOLYLINE': case 'POLYLINE2D': if (e.vertices?.length > 1) pts = bulged(e.vertices, (e.flag & 1) === 1); break;
      case 'ARC': pts = arc(e.center, e.radius, e.startAngle, e.endAngle); break;
      case 'CIRCLE': pts = arc(e.center, e.radius, 0, 2 * Math.PI); break;
    }
    if (pts && pts.every(p => isFinite(p[0]) && isFinite(p[1]))) items.push({ layer: e.layer || '0', pts });
  }
  return { layers: [...new Set(items.map(i => i.layer))].sort(), items };
}

/** Minimal DXF (R12, LINE/POLYLINE only) writer, used to produce the bundled sample. */
export function toDxf({ items }) {
  const o = ['0', 'SECTION', '2', 'ENTITIES'];
  for (const { layer, pts } of items) {
    o.push('0', 'POLYLINE', '8', layer, '66', '1', '70', '0');
    for (const [x, y] of pts) o.push('0', 'VERTEX', '8', layer, '10', x.toFixed(4), '20', y.toFixed(4), '30', '0');
    o.push('0', 'SEQEND');
  }
  o.push('0', 'ENDSEC', '0', 'EOF');
  return o.join('\n');
}

// Figma-style object snapping: endpoint, midpoint, centre (of closed shapes) and intersection.
import { dist, mid, segX, add, mul, sub } from './geometry.js';

/** Precompute candidate snap points from CAD polylines plus the user's own lines. */
export function buildIndex(items) {
  const end = [], midp = [], cen = [], segs = [];
  for (const { pts } of items) {
    end.push(pts[0], pts.at(-1));
    for (let i = 1; i < pts.length; i++) { segs.push([pts[i - 1], pts[i]]); if (pts.length <= 3) midp.push(mid(pts[i - 1], pts[i])); }
    if (pts.length > 8 && dist(pts[0], pts.at(-1)) < 1e-6) cen.push(mul(pts.slice(1).reduce(add, [0, 0]), 1 / (pts.length - 1)));
  }
  return { end, mid: midp, cen, segs };
}

/** Best snap within radius r (world units) of p, or null. Intersections are computed locally on demand. */
export function snap(idx, p, r, on, extra = []) {
  let best = null;
  const test = (q, kind) => { const d = dist(p, q); if (d < r && (!best || d < best.d)) best = { p: q, kind, d }; };
  if (on.end) { idx.end.forEach(q => test(q, 'end')); extra.forEach(q => test(q, 'end')); }
  if (on.mid) idx.mid.forEach(q => test(q, 'mid'));
  if (on.cen) idx.cen.forEach(q => test(q, 'cen'));
  if (on.int && !best) {
    const near = idx.segs.filter(([a, b]) => Math.min(a[0], b[0]) - r < p[0] && Math.max(a[0], b[0]) + r > p[0] && Math.min(a[1], b[1]) - r < p[1] && Math.max(a[1], b[1]) + r > p[1]);
    for (let i = 0; i < near.length && near.length < 400; i++) for (let j = i + 1; j < near.length; j++) {
      const x = segX(...near[i], ...near[j]);
      if (x && x[0] > 1e-6 && x[0] < 1 - 1e-6) test(add(near[i][0], mul(sub(near[i][1], near[i][0]), x[0])), 'int');
    }
  }
  return best;
}

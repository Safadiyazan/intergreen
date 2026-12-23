// Small 2D geometry helpers. Points are [x, y] in drawing units (metres).

export const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
export const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
export const mul = (a, k) => [a[0] * k, a[1] * k];
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
export const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
export const unit = v => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };

/** Sample a cubic Bézier into n+1 points. */
export function bezier(p0, p1, p2, p3, n = 48) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, v = 1 - u, w0 = v * v * v, w1 = 3 * v * v * u, w2 = 3 * v * u * u, w3 = u * u * u;
    out.push([w0 * p0[0] + w1 * p1[0] + w2 * p2[0] + w3 * p3[0], w0 * p0[1] + w1 * p1[1] + w2 * p2[1] + w3 * p3[1]]);
  }
  return out;
}

/** Parameters (t, u) where segments p→q and r→s cross, or null. */
export function segX(p, q, r, s) {
  const d1 = sub(q, p), d2 = sub(s, r), den = cross(d1, d2);
  if (Math.abs(den) < 1e-12) return null;
  const w = sub(r, p), t = cross(w, d2) / den, u = cross(w, d1) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [t, u] : null;
}

/** Cumulative arc length at each vertex. */
export function cumlen(P) {
  const c = [0];
  for (let i = 1; i < P.length; i++) c.push(c[i - 1] + dist(P[i], P[i - 1]));
  return c;
}

/** All crossings of two polylines: [{ p, a, b }] where a and b are distances along each polyline. */
export function crossings(A, B) {
  const ca = cumlen(A), cb = cumlen(B), out = [];
  for (let i = 1; i < A.length; i++) for (let j = 1; j < B.length; j++) {
    const x = segX(A[i - 1], A[i], B[j - 1], B[j]);
    if (!x) continue;
    const [t, u] = x, p = add(A[i - 1], mul(sub(A[i], A[i - 1]), t));
    // de-duplicate hits exactly on shared vertices
    if (out.some(o => dist(o.p, p) < 1e-6)) continue;
    out.push({ p, a: ca[i - 1] + t * dist(A[i], A[i - 1]), b: cb[j - 1] + u * dist(B[j], B[j - 1]) });
  }
  return out;
}

/** Closest point on segment a→b to p. */
export function nearestOnSeg(p, a, b) {
  const d = sub(b, a), l2 = dot(d, d);
  const t = l2 ? Math.max(0, Math.min(1, dot(sub(p, a), d) / l2)) : 0;
  return add(a, mul(d, t));
}

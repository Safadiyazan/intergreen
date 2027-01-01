// Canvas view: world↔screen transform, CAD underlay and the user's overlay.
import { state } from './state.js';
import { handles } from './model.js';
import { mid } from './geometry.js';

export const PALETTE = ['#1a73e8', '#ea4335', '#f9ab00', '#34a853', '#a142f4', '#12b5cb', '#e8710a', '#e52592'];
export const colorOf = arm => PALETTE[Math.max(0, state.project.arms.indexOf(arm)) % PALETTE.length];

export class View {
  constructor(canvas) {
    this.cv = canvas; this.ctx = canvas.getContext('2d'); this.v = { cx: 0, cy: 0, s: 1 }; this.cadPath = null;
    this.hover = null; this.draft = null; this.sol = null; this.anim = null; this.raf = 0;
    new ResizeObserver(() => this.resize()).observe(canvas);
  }
  resize() { const r = this.cv.getBoundingClientRect(), d = devicePixelRatio || 1; this.cv.width = r.width * d; this.cv.height = r.height * d; this.dpr = d; this.draw(); }
  toScreen([x, y]) { const { cx, cy, s } = this.v, w = this.cv.width / this.dpr, h = this.cv.height / this.dpr; return [w / 2 + (x - cx) * s, h / 2 - (y - cy) * s]; }
  toWorld(x, y) { const { cx, cy, s } = this.v, w = this.cv.width / this.dpr, h = this.cv.height / this.dpr; return [(x - w / 2) / s + cx, -(y - h / 2) / s + cy]; }
  /** Fit a world box [cx, cy, span] or the whole drawing. */
  fit(box) {
    const r = this.cv.getBoundingClientRect();
    if (!box) {
      const P = state.cad.items.flatMap(i => i.pts).concat(state.project.arms.flatMap(a => [...(a.stop || []), ...(a.exit || [])]));
      if (!P.length) box = { cx: 0, cy: 0, span: 80 };
      else {
        let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
        for (const [x, y] of P) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
        box = { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, span: Math.max(x1 - x0, y1 - y0, 10) };
      }
    }
    this.v = { cx: box.cx, cy: box.cy, s: 0.9 * Math.min(r.width, r.height) / box.span };
    this.draw();
  }
  zoomAt(sx, sy, f) { const w = this.toWorld(sx, sy); this.v.s = Math.min(2000, Math.max(0.01, this.v.s * f)); const w2 = this.toWorld(sx, sy); this.v.cx += w[0] - w2[0]; this.v.cy += w[1] - w2[1]; this.draw(); }
  pan(dx, dy) { this.v.cx -= dx / this.v.s; this.v.cy += dy / this.v.s; this.draw(); }
  setCad() { const p = new Path2D(); for (const { pts } of state.cad.items) { if (!pts.length) continue; p.moveTo(...pts[0]); for (let i = 1; i < pts.length; i++) p.lineTo(...pts[i]); } this.cadPath = p; }

  draw() {
    if (!this.dpr) return;
    const { ctx, cv, v } = this, w = cv.width / this.dpr, h = cv.height / this.dpr;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = '#f6f7f9'; ctx.fillRect(0, 0, w, h);
    this.grid(w, h);
    if (this.cadPath) {
      ctx.save(); ctx.translate(w / 2, h / 2); ctx.scale(v.s, -v.s); ctx.translate(-v.cx, -v.cy);
      ctx.lineWidth = 1 / v.s; ctx.strokeStyle = '#b8bec6'; ctx.stroke(this.cadPath); ctx.restore();
    }
    const sol = this.sol, cell = state.ui.cell && sol?.cells[state.ui.cell];
    const [ci, ei] = cell ? state.ui.cell.split('|') : [];
    if (sol) for (const m of sol.mvs) {
      const focus = m.id === ci ? '#ea4335' : m.id === ei ? '#1a73e8' : null;
      if (cell && !focus) continue;
      const arm = state.project.arms.find(a => a.id === m.from);
      const isAct = !cell && m.id === state.ui.active;
      for (const e of m.edges) {
        this.poly(e.pts, focus || (isAct ? colorOf(arm) : colorOf(arm) + '66'), focus ? 2.5 : isAct ? 2.25 : 1.25);
        if (focus) this.arrow(e.pts, focus);
      }
    }
    if (cell) {
      for (const q of cell.pts) this.dot(q.p, q === cell.crit ? 7 : 3.5, q === cell.crit ? '#202124' : '#5f6368', q === cell.crit);
      for (const [id, col] of [[ci, '#ea4335'], [ei, '#1a73e8']]) { const m = sol.mvs.find(x => x.id === id); if (m) handles(m).forEach(p => this.handle(p, col)); }
      if (this.anim) this.drawAnim();
    } else if (sol) { ctx.globalAlpha = 0.5; for (const c of Object.values(sol.cells)) for (const q of c.pts) this.dot(q.p, 1.8, '#5f6368'); ctx.globalAlpha = 1; }
    for (const a of state.project.arms) {
      const col = colorOf(a), act = a.id === state.ui.active;
      if (a.kind === 'ped') { if (a.stop) this.seg(a.stop, col, act ? 5 : 4, a.label, [4, 5]); }
      else {
        if (a.stop) this.seg(a.stop, col, act ? 5 : 4, a.label);
        if (a.exit) this.seg(a.exit, col, act ? 3 : 2, `${a.label}′`, [6, 4]);
      }
    }
    if (this.draft) {
      const arm = state.project.arms.find(a => a.id === state.ui.active);
      const col = arm ? colorOf(arm) : '#1a73e8';
      const isExit = state.ui.tool === 'exit';
      const d = Math.hypot(this.draft[1][0] - this.draft[0][0], this.draft[1][1] - this.draft[0][1]);
      const lbl = d > 0.05 ? `${d.toFixed(1)} m` : null;
      this.seg(this.draft, col, isExit ? 2.5 : 4, lbl, isExit ? [6, 4] : null);
      this.dot(this.draft[0], 4.5, col, true);
      if (d > 0.05) this.dot(this.draft[1], 3.5, col, true);
    }
    if (this.hover) this.snapMark(this.hover);
  }
  grid(w, h) {
    const { ctx, v } = this; let step = 1; while (step * v.s < 24) step *= step % 3 === 1 ? 5 : 2;
    const a = this.toWorld(0, h), b = this.toWorld(w, 0);
    ctx.beginPath(); ctx.strokeStyle = '#eceef1'; ctx.lineWidth = 1;
    for (let x = Math.ceil(a[0] / step) * step; x < b[0]; x += step) { const s = this.toScreen([x, 0])[0]; ctx.moveTo(s, 0); ctx.lineTo(s, h); }
    for (let y = Math.ceil(a[1] / step) * step; y < b[1]; y += step) { const s = this.toScreen([0, y])[1]; ctx.moveTo(0, s); ctx.lineTo(w, s); }
    ctx.stroke();
  }
  poly(P, color, width) { const c = this.ctx; c.beginPath(); P.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](...this.toScreen(p))); c.strokeStyle = color; c.lineWidth = width; c.stroke(); }
  arrow(P, color, f = 0.62) {
    if (P.length < 2) return;
    const i = Math.min(P.length - 1, Math.max(1, Math.round((P.length - 1) * f)));
    const a = this.toScreen(P[i - 1]), b = this.toScreen(P[i]), ang = Math.atan2(b[1] - a[1], b[0] - a[0]), r = 8;
    const c = this.ctx; c.fillStyle = color; c.beginPath();
    c.moveTo(b[0], b[1]);
    c.lineTo(b[0] - r * Math.cos(ang - 0.45), b[1] - r * Math.sin(ang - 0.45));
    c.lineTo(b[0] - r * Math.cos(ang + 0.45), b[1] - r * Math.sin(ang + 0.45));
    c.closePath(); c.fill();
  }
  seg(l, color, width, label, dash) {
    const c = this.ctx; c.setLineDash(dash || []); c.lineCap = 'round'; this.poly(l, color, width); c.setLineDash([]);
    if (label) {
      const [x, y] = this.toScreen(mid(...l)); c.font = '600 11px system-ui, -apple-system, Roboto, sans-serif';
      const w = c.measureText(label).width + 10; c.fillStyle = dash ? '#ffffffeb' : color; c.beginPath(); c.roundRect(x - w / 2, y - 18 - 9, w, 18, 9); c.fill();
      if (dash) { c.lineWidth = 1; c.strokeStyle = color; c.stroke(); }
      c.fillStyle = dash ? color : '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(label, x, y - 18);
    }
  }
  dot(p, r, color, ring) { const c = this.ctx, [x, y] = this.toScreen(p); c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = color; c.fill(); if (ring) { c.lineWidth = 2; c.strokeStyle = '#fff'; c.stroke(); } }
  handle(p, color = '#1a73e8') { const c = this.ctx, [x, y] = this.toScreen(p); c.fillStyle = '#fff'; c.strokeStyle = color; c.lineWidth = 2; c.beginPath(); c.rect(x - 4.5, y - 4.5, 9, 9); c.fill(); c.stroke(); }
  snapMark({ p, kind }) {
    const c = this.ctx, [x, y] = this.toScreen(p), r = 6; c.strokeStyle = '#e8710a'; c.lineWidth = 1.5; c.beginPath();
    if (kind === 'end') c.rect(x - r, y - r, 2 * r, 2 * r);
    else if (kind === 'mid') { c.moveTo(x, y - r); c.lineTo(x + r, y + r); c.lineTo(x - r, y + r); c.closePath(); }
    else if (kind === 'cen') c.arc(x, y, r, 0, 7);
    else if (kind === 'int') { c.moveTo(x - r, y - r); c.lineTo(x + r, y + r); c.moveTo(x + r, y - r); c.lineTo(x - r, y + r); }
    else c.arc(x, y, 2, 0, 7);
    c.stroke();
  }
  centerline(m) {
    if (!m?.edges?.length) return [];
    if (m.edges.length < 2) return m.edges[0].pts;
    const L = m.edges[0].pts, R = m.edges[1].pts, n = Math.min(L.length, R.length), out = [];
    for (let i = 0; i < n; i++) out.push([(L[i][0] + R[i][0]) / 2, (L[i][1] + R[i][1]) / 2]);
    return out;
  }
  startReplay(key, cell, sol, params, onDone) {
    this.stopReplay();
    const [ci, ei] = key.split('|');
    const ca = sol.mvs.find(m => m.id === ci), eb = sol.mvs.find(m => m.id === ei);
    const ea = this.centerline(ca), ebe = this.centerline(eb);
    if (ea.length < 2 || ebe.length < 2) return;
    const minIg = params.minIg ?? 4, ig = Math.max(minIg, Math.ceil(cell.t - 1e-9));
    const vc = (ca.kind === 'ped' ? (params.vp ?? 1.2) : (params.vcf / 3.6)) || 10;
    const ve = (eb.kind === 'ped' ? (params.vp ?? 1.2) : (params.ve / 3.6)) || 10;
    const lenC = this.polyLen(ea), lenE = this.polyLen(ebe), vl = ca.kind === 'ped' ? 0.6 : (params.vl || 6);
    const dur = Math.max((lenC + vl) / vc, ig + lenE / ve, 2);
    const midPt = m => {
      if (!m?.edges?.length) return null;
      if (m.edges.length < 2) return m.edges[0].pts[0];
      const a = m.edges[0].pts[0], b = m.edges[1].pts[0];
      return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    };
    this.anim = { t: 0, dur, t0: performance.now(), ig, vc, ve, vl, ea, eb: ebe, lenC, lenE, pedC: ca.kind === 'ped', pedE: eb.kind === 'ped', stopC: midPt(ca), stopE: midPt(eb), onDone };
    if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.anim.t = Math.min(ig, dur); this.draw(); return;
    }
    const tick = now => {
      if (!this.anim) return;
      this.anim.t = (now - this.anim.t0) / 1000;
      this.draw();
      if (this.anim.t < this.anim.dur) this.raf = requestAnimationFrame(tick);
      else this.stopReplay();
    };
    this.raf = requestAnimationFrame(tick);
  }
  stopReplay() {
    if (this.raf) cancelAnimationFrame(this.raf);
    const cb = this.anim?.onDone;
    this.raf = 0; this.anim = null; this.draw();
    if (cb) cb();
  }
  signalLight(p, color) {
    if (!p) return;
    const [x, y] = this.toScreen(p), c = this.ctx;
    c.beginPath(); c.arc(x, y, 10, 0, 7); c.fillStyle = color + '33'; c.fill();
    c.beginPath(); c.arc(x, y, 7, 0, 7); c.fillStyle = '#181a1f'; c.fill();
    c.beginPath(); c.arc(x, y, 4.5, 0, 7); c.fillStyle = color; c.fill();
  }
  drawAnim() {
    const a = this.anim, sC = a.t * a.vc, sE = Math.max(0, a.t - a.ig) * a.ve;
    this.signalLight(a.stopC, a.t < 1 ? '#fbbc04' : '#ea4335');
    this.signalLight(a.stopE, a.t < a.ig ? '#ea4335' : '#34a853');
    if (sC <= a.lenC) this.vehicle(a.ea, sC, a.pedC ? 0.8 : a.vl, '#ea4335', a.pedC);
    if (a.t >= a.ig && sE <= a.lenE) this.vehicle(a.eb, sE, a.pedE ? 0.8 : a.vl, '#1a73e8', a.pedE);
    const c = this.ctx, w = this.cv.width / this.dpr, phase = a.t < a.ig ? 'Clearing' : 'Entering';
    const txt = `t = ${a.t.toFixed(1)} s · IG = ${a.ig} s · ${phase}`;
    c.font = '600 12px ui-monospace, SFMono-Regular, Menlo, monospace';
    const tw = c.measureText(txt).width + 20, x = w / 2 - tw / 2, y = 64;
    c.fillStyle = '#181a1feb'; c.beginPath(); c.roundRect(x, y, tw, 28, 14); c.fill();
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, w / 2, y + 14);
  }
  polyLen(P) { let l = 0; for (let i = 1; i < P.length; i++) l += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); return l; }
  sampleAt(P, s) {
    let acc = 0;
    for (let i = 1; i < P.length; i++) {
      const d = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
      if (acc + d >= s || i === P.length - 1) {
        const u = d ? Math.max(0, Math.min(1, (s - acc) / d)) : 0;
        const p = [P[i - 1][0] + u * (P[i][0] - P[i - 1][0]), P[i - 1][1] + u * (P[i][1] - P[i - 1][1])];
        return { p, ang: Math.atan2(-(P[i][1] - P[i - 1][1]), P[i][0] - P[i - 1][0]) };
      }
      acc += d;
    }
    return { p: P[0], ang: 0 };
  }
  vehicle(P, dist, length, color, isPed) {
    const { p, ang } = this.sampleAt(P, dist), [x, y] = this.toScreen(p), c = this.ctx;
    if (isPed) {
      const a = this.toScreen(P[0]);
      c.save(); c.strokeStyle = color; c.lineWidth = 3; c.globalAlpha = 0.45;
      c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(x, y); c.stroke(); c.restore();
      c.beginPath(); c.arc(x, y, 12, 0, 7); c.fillStyle = color + '33'; c.fill();
      c.beginPath(); c.arc(x, y, 8.5, 0, 7); c.fillStyle = color; c.fill(); c.lineWidth = 2; c.strokeStyle = '#fff'; c.stroke();
      c.fillStyle = '#fff';
      c.beginPath(); c.arc(x, y - 2.6, 1.9, 0, 7); c.fill();
      c.beginPath(); c.roundRect(x - 2.4, y - 0.2, 4.8, 4.8, 2); c.fill();
      return;
    }
    const w = Math.max(10, length * this.v.s), h = Math.max(5, 2.0 * this.v.s);
    c.save(); c.translate(x, y); c.rotate(ang);
    c.fillStyle = color; c.strokeStyle = '#fff'; c.lineWidth = 1.5;
    c.beginPath(); c.roundRect(-w, -h / 2, w, h, 3); c.fill(); c.stroke();
    c.restore();
  }
}

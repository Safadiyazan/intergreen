// Project state, change notifications and autosave.
import { DEFAULTS, validateParams } from './intergreen.js';

const KEY = 'intergreen.v1';
const listeners = new Set();
export const state = {
  project: blank(),
  cad: { layers: [], items: [] },
  ui: { tool: 'select', active: null, cell: null, snaps: { end: true, mid: true, cen: true, int: true } },
};

export function blank(name = 'Untitled junction') {
  return { name, cad: null, arms: [], params: { ...DEFAULTS }, tightness: 0.5, adjust: {}, off: [] };
}

export const onChange = fn => listeners.add(fn);
/** Notify listeners. Pass save=false for view-only changes. */
export function emit(save = true) {
  if (save) try { localStorage.setItem(KEY, JSON.stringify(state.project)); } catch { /* storage full or blocked: ignore */ }
  listeners.forEach(f => f());
}
export function restore() { try { return validate(JSON.parse(localStorage.getItem(KEY))); } catch { return null; } }

const pt = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);
const line = l => l === null || l === undefined || (Array.isArray(l) && l.length === 2 && l.every(pt));

/** Validate untrusted project JSON. Returns a clean project, or throws. */
export function validate(j) {
  if (!j || typeof j !== 'object' || !Array.isArray(j.arms)) throw new Error('Not an Intergreen project file.');
  const ids = new Set();
  const arms = j.arms.map((a, i) => {
    if (!line(a.stop) || !line(a.exit)) throw new Error(`Approach ${i + 1} has invalid lines.`);
    const id = String(a.id ?? `a${i + 1}`).slice(0, 16);
    if (ids.has(id)) throw new Error('Duplicate approach id.');
    ids.add(id);
    const turns = Array.isArray(a.turns) ? [...new Set(a.turns.filter(t => t === 'L' || t === 'T' || t === 'R'))] : undefined;
    const kind = a.kind === 'ped' ? 'ped' : undefined;
    return { id, label: String(a.label ?? id).slice(0, 8), ...(kind ? { kind } : {}), stop: a.stop ?? null, exit: a.exit ?? null, ...(turns ? { turns } : {}) };
  });
  const p = { ...DEFAULTS, ...(j.params || {}) };
  for (const k in DEFAULTS) { const v = Number(p[k]); p[k] = Number.isFinite(v) ? v : DEFAULTS[k]; }
  if (validateParams(p)) Object.assign(p, DEFAULTS);
  const adjust = {};
  for (const [k, v] of Object.entries(j.adjust || {})) {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
    if (v && (v.o1 === undefined || pt(v.o1)) && (v.o2 === undefined || pt(v.o2))) adjust[k] = { o1: v.o1, o2: v.o2 };
  }
  const view = j.view && Number.isFinite(j.view.cx) && Number.isFinite(j.view.cy) && j.view.span > 0
    ? { cx: j.view.cx, cy: j.view.cy, span: j.view.span }
    : undefined;
  return {
    name: String(j.name ?? 'Untitled junction').slice(0, 80), cad: typeof j.cad === 'string' ? j.cad : null, view,
    arms, params: p, tightness: Math.min(1, Math.max(0.1, Number(j.tightness) || 0.5)), adjust,
    off: Array.isArray(j.off) ? j.off.map(String) : [],
  };
}

export function nextArmId() { let i = 1; while (state.project.arms.some(a => a.id === `a${i}`)) i++; return `a${i}`; }

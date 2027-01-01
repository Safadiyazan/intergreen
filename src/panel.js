// Right panel: approaches, parameters and the output matrix with cell drill-down. Text only (no innerHTML with user data).
import { state, emit, nextArmId } from './state.js';
import { show } from './model.js';
import { validateParams } from './intergreen.js';
import { colorOf } from './view.js';

const h = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) k.startsWith('on') ? e.addEventListener(k.slice(2), v) : v !== false && e.setAttribute(k, v === true ? '' : v);
  e.append(...kids.flat().filter(k => k !== null && k !== undefined && k !== false));
  return e;
};

export function renderArms(root) {
  const P = state.project;
  const turnBtn = (a, k, sym, title) => {
    const on = !Array.isArray(a.turns) || a.turns.includes(k);
    return h('button', {
      class: 'chip' + (on ? ' ok' : ''), title, 'aria-pressed': on,
      onclick: e => {
        e.stopPropagation();
        const cur = Array.isArray(a.turns) ? [...a.turns] : ['L', 'T', 'R'];
        a.turns = on ? cur.filter(x => x !== k) : [...cur, k];
        state.ui.cell = null; emit();
      }
    }, sym);
  };
  root.replaceChildren(
    ...P.arms.map(a => h('div', { class: 'arm' + (a.id === state.ui.active ? ' active' : ''), onclick: () => { state.ui.active = a.id; emit(false); } },
      h('span', { class: 'sw', style: `background:${colorOf(a)}` }),
      h('input', { value: a.label, 'aria-label': 'Approach label', maxlength: 8, onclick: e => e.stopPropagation(), onchange: e => { a.label = e.target.value.trim().slice(0, 8) || a.id; emit(); } }),
      h('button', { class: 'chip' + (a.stop ? ' ok' : ''), title: 'Click to draw stop line', onclick: e => { e.stopPropagation(); state.ui.active = a.id; state.ui.tool = 'stop'; emit(false); } }, 'Stop'),
      h('button', { class: 'chip' + (a.exit ? ' ok' : ''), title: 'Click to draw exit line', onclick: e => { e.stopPropagation(); state.ui.active = a.id; state.ui.tool = 'exit'; emit(false); } }, 'Exit'),
      turnBtn(a, 'L', '←', 'Allow left turn'),
      turnBtn(a, 'T', '↑', 'Allow through'),
      turnBtn(a, 'R', '→', 'Allow right turn'),
      h('button', { class: 'icon', title: 'Delete approach', 'aria-label': `Delete approach ${a.label}`, onclick: e => { e.stopPropagation(); P.arms = P.arms.filter(x => x !== a); if (state.ui.active === a.id) state.ui.active = P.arms[0]?.id ?? null; state.ui.cell = null; emit(); } }, '×'))),
    h('button', { class: 'ghost', onclick: () => addArm() }, '+ Add approach'));
}

export function addArm() {
  const P = state.project, used = new Set(P.arms.map(a => a.label));
  const label = ['N', 'E', 'S', 'W', 'NE', 'SE', 'SW', 'NW'].find(l => !used.has(l)) || `A${P.arms.length + 1}`;
  const a = { id: nextArmId(), label, stop: null, exit: null };
  P.arms.push(a); state.ui.active = a.id; emit();
  return a;
}

export function renderParams(root) {
  const P = state.project, f = (k, label, unit) => h('label', {}, h('span', {}, label),
    h('span', { class: 'num' }, h('input', { type: 'number', value: P.params[k], step: 1, min: k === 'minIg' ? -2 : 0, oninput: e => { P.params[k] = Number(e.target.value); emit(); } }), h('em', {}, unit)));
  root.replaceChildren(f('vcf', 'Clearing, fast', 'km/h'), f('vcs', 'Clearing, slow', 'km/h'), f('ve', 'Entering', 'km/h'), f('vl', 'Vehicle length', 'm'), f('minIg', 'Min intergreen', 's'),
    h('label', {}, h('span', {}, 'Curve tightness'), h('input', { type: 'range', min: 0.2, max: 0.8, step: 0.05, value: P.tightness, oninput: e => { P.tightness = Number(e.target.value); emit(); } })));
}

export function renderOutput(root, sol) {
  const P = state.project, err = validateParams(P.params), minIg = P.params.minIg ?? -2;
  if (err) return root.replaceChildren(h('p', { class: 'warn' }, err));
  if (!sol.mvs.length) return root.replaceChildren(h('p', { class: 'empty' }, 'Draw a stop line and an exit line on at least two approaches to see the matrix.'));
  const ids = sol.mvs.map(m => m.id);
  const table = h('table', { class: 'matrix' },
    h('thead', {}, h('tr', {}, h('th', { class: 'corner', title: 'Rows clear, columns enter' }, 'C \\ E'), ...sol.mvs.map(m => h('th', { scope: 'col' }, m.label)))),
    h('tbody', {}, ...sol.mvs.map(a => h('tr', {}, h('th', { scope: 'row' }, a.label), ...ids.map(b => {
      const key = `${a.id}|${b}`, c = sol.cells[key];
      if (!c) return h('td', { class: a.id === b ? 'diag' : '' });
      return h('td', { class: 'hit' + (state.ui.cell === key ? ' sel' : ''), tabindex: 0, title: `raw ${c.t.toFixed(2)} s`,
        onclick: () => { state.ui.cell = state.ui.cell === key ? null : key; emit(false); },
        onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); state.ui.cell = state.ui.cell === key ? null : key; emit(false); } } }, String(show(c.t, minIg)));
    })))));
  const kids = [h('div', { class: 'scroll' }, table)];
  const c = state.ui.cell && sol.cells[state.ui.cell];
  if (c) {
    const [ca, eb] = state.ui.cell.split('|').map(id => sol.mvs.find(m => m.id === id));
    const hasAdj = Boolean(P.adjust[ca.id] || P.adjust[eb.id]);
    kids.push(h('div', { class: 'detail' },
      h('div', { class: 'big' }, `${c.t.toFixed(2)} s`, h('span', {}, ` → ${show(c.t, minIg)} s`)),
      h('div', { class: 'pair' }, h('b', { class: 'clr' }, ca.label), ' clears · ', h('b', { class: 'ent' }, eb.label), ' enters'),
      h('dl', {}, h('dt', {}, 'L2 clearing'), h('dd', {}, `${c.crit.L2.toFixed(2)} m`), h('dt', {}, 'L3 entering'), h('dd', {}, `${c.crit.L3.toFixed(2)} m`),
        h('dt', {}, 'Conflict points'), h('dd', {}, String(c.pts.length)), h('dt', {}, 'Edges'), h('dd', {}, `${c.crit.ea} × ${c.crit.eb}`)),
      h('p', { class: 'hint' }, 'Drag the square handles on the canvas to adjust either path.'),
      h('div', { class: 'row' },
        h('button', { class: 'ghost', disabled: !hasAdj, onclick: () => { delete P.adjust[ca.id]; delete P.adjust[eb.id]; emit(); } }, 'Reset paths'))));
  }
  const all = allMovements();
  const offCount = all.filter(([id]) => P.off.includes(id)).length;
  kids.push(h('details', { class: 'mvlist', open: true }, h('summary', {}, `Movements (${sol.mvs.length} on, ${offCount} off)`),
    h('div', { class: 'row' },
      h('button', { class: 'ghost', onclick: () => { P.off = []; state.ui.cell = null; emit(); } }, 'All on'),
      h('button', { class: 'ghost', onclick: () => { P.off = all.map(([id]) => id); state.ui.cell = null; emit(); } }, 'All off')),
    ...all.map(([id, label]) => h('label', { class: 'check' },
      h('input', { type: 'checkbox', checked: !P.off.includes(id), onchange: e => { P.off = e.target.checked ? P.off.filter(x => x !== id) : [...P.off, id]; state.ui.cell = null; emit(); } }), label))));
  root.replaceChildren(...kids);
}

function allMovements() {
  const A = state.project.arms, out = [];
  for (const f of A) for (const t of A) if (f !== t && f.stop && t.exit) out.push([`${f.id}>${t.id}`, `${f.label}→${t.label}`]);
  return out;
}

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
  root.replaceChildren(
    ...P.arms.map(a => h('div', { class: 'arm' + (a.id === state.ui.active ? ' active' : ''), onclick: () => { state.ui.active = a.id; emit(false); } },
      h('span', { class: 'sw', style: `background:${colorOf(a)}` }),
      h('input', { value: a.label, 'aria-label': 'Movement label', maxlength: 8, onclick: e => e.stopPropagation(), onchange: e => { a.label = e.target.value.trim().slice(0, 8) || a.id; emit(); } }),
      a.kind === 'ped'
        ? h('button', { class: 'chip' + (a.stop ? ' ok' : ''), title: 'Click to draw pedestrian crossing', onclick: e => { e.stopPropagation(); state.ui.active = a.id; state.ui.tool = 'stop'; emit(false); } }, 'Cross')
        : [
            h('button', { class: 'chip' + (a.stop ? ' ok' : ''), title: 'Click to draw stop line', onclick: e => { e.stopPropagation(); state.ui.active = a.id; state.ui.tool = 'stop'; emit(false); } }, 'Stop'),
            h('button', { class: 'chip' + (a.exit ? ' ok' : ''), title: 'Click to draw exit line', onclick: e => { e.stopPropagation(); state.ui.active = a.id; state.ui.tool = 'exit'; emit(false); } }, 'Exit'),
          ],
      h('button', { class: 'icon', title: 'Delete movement', 'aria-label': `Delete movement ${a.label}`, onclick: e => {
        e.stopPropagation();
        P.arms = P.arms.filter(x => x !== a);
        delete P.adjust[a.id];
        P.off = P.off.filter(x => x !== a.id);
        if (state.ui.active === a.id) state.ui.active = P.arms[0]?.id ?? null;
        state.ui.cell = null; emit();
      } }, '×'))),
    h('div', { class: 'row' },
      h('button', { class: 'ghost', onclick: () => addArm() }, '+ Add movement'),
      h('button', { class: 'ghost', onclick: () => addPed() }, '+ Pedestrian')));
}

export function addArm() {
  const P = state.project, used = new Set(P.arms.map(a => a.label));
  const label = ['N', 'E', 'S', 'W', 'NE', 'SE', 'SW', 'NW'].find(l => !used.has(l)) || `M${P.arms.length + 1}`;
  const a = { id: nextArmId(), label, stop: null, exit: null };
  P.arms.push(a); state.ui.active = a.id; emit();
  return a;
}

export function addPed() {
  const P = state.project;
  let i = 1; while (P.arms.some(a => a.label === `P${i}`)) i++;
  const a = { id: nextArmId(), label: `P${i}`, kind: 'ped', stop: null, exit: null };
  P.arms.push(a); state.ui.active = a.id; state.ui.tool = 'stop'; emit();
  return a;
}

export function renderParams(root) {
  const P = state.project, f = (k, label, unit, step = 1, min = 0) => h('label', {}, h('span', {}, label),
    h('span', { class: 'num' }, h('input', { type: 'number', value: P.params[k], step, min, oninput: e => { P.params[k] = Number(e.target.value); emit(); } }), h('em', {}, unit)));
  const presets = [['Car', 6], ['Bus', 12], ['Truck', 16.5]].map(([name, val]) =>
    h('button', { class: 'chip' + (Number(P.params.vl) === val ? ' ok' : ''), title: `Set vehicle length to ${val} m`, onclick: () => { P.params.vl = val; emit(); renderParams(root); } }, name));
  root.replaceChildren(f('vcf', 'Clearing, fast', 'km/h'), f('vcs', 'Clearing, slow', 'km/h'), f('ve', 'Entering', 'km/h'), f('vl', 'Vehicle length', 'm'),
    h('div', { class: 'row', style: 'justify-content:flex-end;margin:2px 0 4px' }, ...presets),
    f('vp', 'Pedestrian speed', 'm/s', 0.1, 0.5), f('minIg', 'Min intergreen', 's', 1, -2),
    h('label', {}, h('span', {}, 'Curve tightness'), h('input', { type: 'range', min: 0.2, max: 0.8, step: 0.05, value: P.tightness, oninput: e => { P.tightness = Number(e.target.value); emit(); } })));
}

let replayFn = () => {};
export const setReplayHandler = fn => { replayFn = fn; };

export function renderOutput(root, sol) {
  const P = state.project, err = validateParams(P.params), minIg = P.params.minIg ?? -2;
  if (err) return root.replaceChildren(h('p', { class: 'warn' }, err));
  if (!sol.mvs.length) return root.replaceChildren(h('p', { class: 'empty' }, 'Draw a stop line and an exit line on at least one movement to see the matrix.'));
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
        h('dt', {}, 'Conflict points'), h('dd', {}, String(c.pts.length)), h('dt', {}, 'Edges'), h('dd', {}, h('span', { class: 'clr' }, c.crit.ea), ' × ', h('span', { class: 'ent' }, c.crit.eb))),
      h('p', { class: 'hint' }, 'Drag the square handles on the canvas to adjust either path.'),
      h('div', { class: 'row' },
        h('button', { class: 'ghost', title: 'Animate clearing and entering movement along the paths', onclick: () => replayFn(state.ui.cell, c, sol) }, state.ui.playing === state.ui.cell ? '■ Stop' : '▶ Play replay'),
        h('button', { class: 'ghost', disabled: !hasAdj, onclick: () => { delete P.adjust[ca.id]; delete P.adjust[eb.id]; emit(); } }, 'Reset paths'))));
  }
  root.replaceChildren(...kids);
}

// Run: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { intergreen, clearanceTime, validateParams, DEFAULTS } from '../src/intergreen.js';
import { solve, toCsv, orient, show } from '../src/model.js';
import { crossings } from '../src/geometry.js';
import { validate } from '../src/state.js';
import { parseDxfLite } from '../src/dxf-lite.js';

// Reference: AutoIG CalIG VBA, evaluated by hand for L2 = 20 m, L3 = 10 m, 50/20/40 km/h, l = 6 m.
function vba(L2, L3, vcf = 50, vcs = 20, ve = 40, l = 6) {
  const Sx = vcf / 3.6, Sy = vcs / 3.6, Sz = ve / 3.6, A = 3.5, tr = 1;
  const L1x = Sx ** 2 / (2 * A) + L2 + l, L1y = Sy ** 2 / (2 * A) + L2 + l;
  const a1x = 1.5 - 1.5 * (Sx / 80), a1y = 1.5 - 1.5 * (Sy / 80);
  const T2x = tr + (-Sx + (Sx ** 2 + 2 * L1x * a1x) ** 0.5) / a1x, T2y = tr + (-Sy + (Sy ** 2 + 2 * L1y * a1y) ** 0.5) / a1y;
  return Math.round(Math.max(Math.max(T2x, T2y) - L3 / Sz, -2) * 100) / 100;
}

test('formula matches AutoIG CalIG to 0.01 s across a grid', () => {
  for (const L2 of [0, 5, 12.5, 20, 40, 80]) for (const L3 of [0, 3, 10, 25, 60])
    assert.ok(Math.abs(intergreen(L2, L3, DEFAULTS) - vba(L2, L3)) < 0.006, `L2=${L2} L3=${L3}`);
});
test('formula floors at -2 s and grows with L2', () => {
  assert.equal(intergreen(0, 500), -2);
  assert.ok(intergreen(30, 5) > intergreen(10, 5));
  assert.ok(clearanceTime(10, 0, 0) >= 1);
});
test('parameter validation', () => {
  assert.equal(validateParams(DEFAULTS), '');
  assert.notEqual(validateParams({ ...DEFAULTS, ve: 0 }), '');
});
test('polyline crossings report distances along both paths', () => {
  const x = crossings([[0, 0], [10, 0]], [[4, -3], [4, 3]]);
  assert.equal(x.length, 1);
  assert.ok(Math.abs(x[0].a - 4) < 1e-9 && Math.abs(x[0].b - 3) < 1e-9);
});
test('orient sorts line ends into left/right of travel', () => {
  const o = orient([[-2, -10], [2, -10]], [0, 0], 'in');   // northbound stop line south of centre
  assert.deepEqual(o.d, [0, 1]); assert.deepEqual(o.left, [-2, -10]);
});

// Symmetric cross junction: 4 arms, 7 m stop lines 12 m from centre (drive on the right).
const cross = {
  arms: [['S', 0], ['E', 90], ['N', 180], ['W', 270]].map(([label, deg], i) => {
    const r = (deg * Math.PI) / 180, R = ([x, y]) => [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)];
    return { id: `a${i}`, label, stop: [R([0.5, -12]), R([7, -12])], exit: [R([-7, -12]), R([-0.5, -12])] };
  }),
  params: DEFAULTS, tightness: 0.5, adjust: {}, off: [],
};
test('4-arm junction: 12 movements, symmetric matrix values, no same-approach conflicts', () => {
  const s = solve(cross);
  assert.equal(s.mvs.length, 12);
  for (const k of Object.keys(s.cells)) { const [a, b] = k.split('|'); assert.notEqual(a.split('>')[0], b.split('>')[0]); }
  const t = (a, b) => s.cells[`${a}|${b}`]?.t;
  // S→N vs E→W must equal (by rotation) E→W vs N→S
  assert.ok(Math.abs(t('a0>a2', 'a1>a3') - t('a1>a3', 'a2>a0')) < 1e-6);
  // through movements from perpendicular arms always conflict
  assert.ok(t('a0>a2', 'a1>a3') > 0);
  // right turn S→E and through W→E merge at the same exit
  assert.ok(s.cells['a0>a1|a3>a1']);
});
test('removing a movement removes its row and column; CSV shape', () => {
  const s = solve({ ...cross, off: ['a0>a2'] });
  assert.equal(s.mvs.length, 11);
  const rows = toCsv(s).trim().split('\r\n');
  assert.equal(rows.length, 12); assert.equal(rows[0].split(',').length, 12);
  assert.equal(show(3.0000000001), 3); assert.equal(show(3.01), 4);
});
test('bundled sample loads and produces a matrix', () => {
  const p = validate(JSON.parse(fs.readFileSync(new URL('../samples/sample.project.json', import.meta.url))));
  const s = solve(p);
  assert.equal(s.mvs.length, 12);
  assert.ok(Object.values(s.cells).every(c => c.crit.L2 > 0.5 && c.crit.L3 > 0.5 && Number.isFinite(c.t)));
  const cad = parseDxfLite(fs.readFileSync(new URL(`../${p.cad}`, import.meta.url), 'utf8'));
  assert.ok(cad.items.length > 300);
});
test('project validation rejects malformed input', () => {
  assert.throws(() => validate({}));
  assert.throws(() => validate({ arms: [{ stop: [[0, 0]] }] }));
  assert.throws(() => validate({ arms: [{ id: 'x' }, { id: 'x' }] }));
  assert.equal(validate({ arms: [{ label: '<img onerror=1>xxxxxxxx' }] }).arms[0].label.length, 8);
  assert.deepEqual(validate({ arms: [{ id: 'a1', label: 'E1', turns: ['T', 'X', 'T'] }] }).arms[0].turns, ['T']);
});
test('independent stops/exits: two stop lines on same arm generate separate movements', () => {
  const p = {
    stops: [
      { id: 'sWL', label: 'W-L', arm: 'W', line: [[-12, -1], [-12, 2]] },
      { id: 'sWT', label: 'W-T', arm: 'W', line: [[-12, -5], [-12, -2]] },
    ],
    exits: [
      { id: 'eN', label: 'N', arm: 'N', line: [[-2, 12], [2, 12]] },
      { id: 'eE', label: 'E', arm: 'E', line: [[12, -4], [12, 0]] },
    ],
    movements: [
      { id: 'WL>N', from: 'sWL', to: 'eN', label: 'W-L→N' },
      { id: 'WT>E', from: 'sWT', to: 'eE', label: 'W-T→E' },
    ],
    params: DEFAULTS,
  };
  const s = solve(p);
  assert.equal(s.mvs.length, 2);
  assert.deepEqual(s.mvs.map(m => m.label), ['W-L→N', 'W-T→E']);
});

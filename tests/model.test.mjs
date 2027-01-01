// Run: node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { intergreen, clearanceTime, validateParams, DEFAULTS } from '../src/intergreen.js';
import { solve, toCsv, toWorkbookXml, orient, show } from '../src/model.js';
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

// Symmetric cross junction: 4 through movements (each arm connects its stop line to the opposite exit line).
const cross = {
  arms: [
    { id: 'a0', label: 'S', stop: [[0.5, -12], [7, -12]], exit: [[0.5, 12], [7, 12]] },
    { id: 'a1', label: 'E', stop: [[12, 0.5], [12, 7]], exit: [[-12, 0.5], [-12, 7]] },
    { id: 'a2', label: 'N', stop: [[-7, 12], [-0.5, 12]], exit: [[-7, -12], [-0.5, -12]] },
    { id: 'a3', label: 'W', stop: [[-12, -7], [-12, -0.5]], exit: [[12, -7], [12, -0.5]] },
  ],
  params: DEFAULTS, tightness: 0.5, adjust: {}, off: [],
};
test('4-arm junction: 4 through movements, symmetric matrix values, no self-conflicts', () => {
  const s = solve(cross);
  assert.equal(s.mvs.length, 4);
  for (const k of Object.keys(s.cells)) { const [a, b] = k.split('|'); assert.notEqual(a, b); }
  const t = (a, b) => s.cells[`${a}|${b}`]?.t;
  // S vs E must equal (by rotation) E vs N
  assert.ok(Math.abs(t('a0', 'a1') - t('a1', 'a2')) < 1e-6);
  // perpendicular movements conflict; opposing movements (S vs N) do not
  assert.ok(t('a0', 'a1') > 0);
  assert.equal(t('a0', 'a2'), undefined);
});
test('removing a movement removes its row and column; CSV shape', () => {
  const s = solve({ ...cross, off: ['a0'] });
  assert.equal(s.mvs.length, 3);
  const rows = toCsv(s).trim().split('\r\n');
  assert.equal(rows.length, 4); assert.equal(rows[0].split(',').length, 4);
  assert.equal(show(3.0000000001), 3); assert.equal(show(3.01), 4);
});
test('bundled sample loads and produces a matrix', () => {
  const p = validate(JSON.parse(fs.readFileSync(new URL('../samples/sample.project.json', import.meta.url))));
  const s = solve(p);
  assert.equal(s.mvs.length, 4);
  assert.equal(s.cells['a2|a1'], undefined); // E1 and W do not conflict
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
test('workbook XML includes 3 sheets and escapes formula injection', () => {
  const p = { ...cross, name: '=SUM(A1:A2)', params: { ...DEFAULTS, minIg: 5 } };
  const s = solve(p);
  const xml = toWorkbookXml(s, p);
  assert.ok(xml.includes('ss:Name="Matrix"'));
  assert.ok(xml.includes('ss:Name="Pairs"'));
  assert.ok(xml.includes('ss:Name="Parameters"'));
  assert.ok(xml.includes("'=SUM(A1:A2)"));
  assert.equal(show(2.1, 5), 5);
  assert.ok(toCsv(s, 5).includes(',5'));
});
test('pedestrian crossings conflict with vehicles but not with each other', () => {
  const p = validate({
    arms: [
      { id: 'v1', label: 'N', stop: [[0, -10], [4, -10]], exit: [[0, 10], [4, 10]] },
      { id: 'p1', label: 'P1', kind: 'ped', stop: [[-5, 6], [8, 6]], exit: null },
      { id: 'p2', label: 'P2', kind: 'ped', stop: [[-5, 6], [8, 6]], exit: null },
    ],
    params: { ...DEFAULTS, vp: 1.2 },
  });
  const s = solve(p);
  assert.equal(s.mvs.length, 3);
  assert.ok(s.cells['v1|p1']);
  assert.ok(s.cells['p1|v1']);
  assert.equal(s.cells['p1|p2'], undefined);
  assert.equal(p.arms[1].kind, 'ped');
});

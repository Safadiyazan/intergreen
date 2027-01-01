// Intergreen time at one conflict point — direct port of AutoIG `CalIG` (VBA).
// Kept bit-for-bit compatible with the original, including the `S/80` acceleration term (S in m/s).

export const DEFAULTS = Object.freeze({ vcf: 50, vcs: 20, ve: 40, vl: 6, vp: 1.2, minIg: 4 });
const DECEL = 3.5;   // A: clearance deceleration [m/s²]
const REACT = 1;     // treact: reaction time [s]
const FLOOR = -2;    // lower bound used by AutoIG

/** Clearance time [s] for a vehicle at speed S [m/s] that must clear L2 [m] plus its length l [m]. */
export function clearanceTime(S, L2, l) {
  const a = 1.5 - 1.5 * (S / 80);
  const L1 = (S * S) / (2 * DECEL) + L2 + l;
  return REACT + (-S + Math.sqrt(S * S + 2 * L1 * a)) / a;
}

/**
 * Intergreen [s] for one vehicle→vehicle conflict point (raw CalIG value).
 * @param {number} L2 clearing distance: stop line → conflict point [m]
 * @param {number} L3 entering distance: stop line → conflict point [m]
 * @param {{vcf:number,vcs:number,ve:number,vl:number,vp?:number}} p speeds [km/h], vehicle length [m], ped speed [m/s]
 */
export function intergreen(L2, L3, p = DEFAULTS) {
  const Sx = p.vcf / 3.6, Sy = p.vcs / 3.6, Sz = p.ve / 3.6;
  const T2 = Math.max(clearanceTime(Sx, L2, p.vl), clearanceTime(Sy, L2, p.vl));
  return Math.max(T2 - L3 / Sz, FLOOR);
}

/** Intergreen [s] for any clearing/entering kind pair ('veh' | 'ped'). */
export function intergreenPair(L2, L3, clearKind, enterKind, p = DEFAULTS) {
  if (clearKind === 'veh' && enterKind === 'veh') return intergreen(L2, L3, p);
  const vp = p.vp ?? DEFAULTS.vp;
  const Tclear = clearKind === 'ped'
    ? L2 / vp
    : Math.max(clearanceTime(p.vcf / 3.6, L2, p.vl), clearanceTime(p.vcs / 3.6, L2, p.vl));
  const Tenter = enterKind === 'ped' ? L3 / vp : L3 / (p.ve / 3.6);
  return Math.max(Tclear - Tenter, FLOOR);
}

/** Checks parameters are usable. Returns an error message, or '' if they are fine. */
export function validateParams(p) {
  for (const k of ['vcf', 'vcs', 've']) if (!(p[k] > 0 && p[k] < 288)) return 'Speeds must be between 0 and 288 km/h.';
  if (!(p.vl >= 0 && p.vl < 50)) return 'Vehicle length must be between 0 and 50 m.';
  if (p.vp !== undefined && !(p.vp >= 0.5 && p.vp <= 3)) return 'Pedestrian speed must be between 0.5 and 3 m/s.';
  if (p.minIg !== undefined && !(p.minIg >= -2 && p.minIg <= 20)) return 'Min intergreen must be between -2 and 20 s.';
  return '';
}

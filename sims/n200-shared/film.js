// The operator's script: the auto tour the live page plays when left alone. Every beat is an operator move (a gear
// button, a view, a slider drag) at a time in seconds; the cursor travels to each one before it lands. Views are
// functions of the sim state so the synchroniser view follows the rail being worked.
import {AXY, CSY, IDP, STAND, TURRET, X} from './bench.js';

const railX = (s) => (s.lx < -0.5 ? X.s12 : s.lx > 0.5 ? X.s5 : X.s34);
export const VIEW_FN = {
  hero: (s, t) => ({tx: 0.02, ty: 0.17, tz: 0.02, az: 30 + 3 * Math.sin(t * 0.13), el: 19, d: 2.55, sx: 0, sy: -24}),
  caja: () => ({tx: 0.11, ty: 0.17, tz: 0, az: 18, el: 12, d: 1.12, sx: 0, sy: -10}),
  sincro: (s) => ({tx: railX(s), ty: AXY, tz: 0, az: 28, el: 16, d: 0.62, sx: 0, sy: -10}),
  reversa: () => ({tx: X.s12 + 0.005, ty: AXY + IDP.y * 0.55, tz: IDP.z * 0.5, az: 24, el: 4, d: 0.7, sx: 0, sy: -10}),
  palanca: () => ({tx: (STAND.x + TURRET.x) / 2, ty: 0.3, tz: -0.08, az: 32, el: 30, d: 1.05, sx: 0, sy: -10}),
  embrague: () => ({tx: X.clutch + 0.02, ty: AXY, tz: 0, az: 18, el: 10, d: 1.0, sx: 0, sy: -10}),
};
void CSY;
// which callouts each view keeps
export const VIEW_LABELS = {
  hero: ['motor', 'coupling', 'clutch', 'box', 'ext', 'stand', 'brake', 'output'],
  caja: ['inGear', 'counter', 's34', 's12', 's5', 'g1', 'g2', 'g3', 'g5'],
  sincro: ['blocker', 'fork'],
  reversa: ['idler', 's12', 'counter'],
  palanca: ['lever', 'turret', 'rail'],
  embrague: ['fly', 'disc', 'plate', 'relFork'],
};

export const DURATION = 96;
export const INIT = {view: 'hero', mode: 'glass', labels: true, orbit: false, gear: 1, sl: {load: 3, slow: 0.1}};
export const SCRIPT = [
  {t: 3.0, k: 'caja'},
  {t: 5.0, k: 'g2'},
  {t: 10.5, k: 'g3'},
  {t: 15.5, k: 'sincro'},
  {t: 17.0, k: 'g4'},
  {t: 22.5, k: 'g5'},
  {t: 28.5, k: 'section'},
  {t: 29.7, k: 'palanca'},
  {t: 31.5, k: 'g4'},
  {t: 37.0, k: 'hero'},
  {t: 38.2, k: 'load', to: 10, dur: 1.4},
  {t: 42.0, k: 'g2'},
  {t: 47.5, k: 'g1'},
  {t: 53.0, k: 'load', to: 3, dur: 1.0},
  {t: 55.0, k: 'g0'},
  {t: 59.0, k: 'reversa'},
  {t: 60.5, k: 'slow', to: 0.3, dur: 0.8},
  {t: 62.0, k: 'gR'},
  {t: 72.0, k: 'slow', to: 0.1, dur: 0.8},
  {t: 74.0, k: 'embrague'},
  {t: 75.5, k: 'glass'},
  {t: 77.0, k: 'g0'},
  {t: 81.0, k: 'g1'},
  {t: 87.0, k: 'hero'},
];

const ease = (x) => {
  const u = Math.min(1, Math.max(0, x));
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
};

export function cursorAt(t, spotOf, rest = [800, 640]) {
  let prev = {x: rest[0], y: rest[1]};
  for (let i = 0; i < SCRIPT.length; i++) {
    const b = SCRIPT[i];
    const [x0, y0] = spotOf(b, 0);
    const [x1, y1] = spotOf(b, 1);
    const end = b.t + (b.dur || 0);
    if (t < b.t - 0.8) return {x: prev.x, y: prev.y, press: false};
    if (t < b.t) {
      const k = ease((t - (b.t - 0.8)) / 0.8);
      return {x: prev.x + (x0 - prev.x) * k, y: prev.y + (y0 - prev.y) * k, press: false};
    }
    if (t < end) {
      const k = ease((t - b.t) / b.dur);
      return {x: x0 + (x1 - x0) * k, y: y0 + (y1 - y0) * k, press: true};
    }
    if (t < end + 0.12) return {x: x1, y: y1, press: true};
    prev = {x: x1, y: y1};
  }
  return {x: prev.x, y: prev.y, press: false};
}

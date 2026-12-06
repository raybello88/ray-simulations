// The operator's script: the auto tour the live page plays when left alone. Every beat is an operator move (a gear
// button, a view, a slider drag) at a time in seconds; the cursor travels to each one before it lands. Views are
// functions of the sim state so the synchroniser view follows the rail being worked.
import {CSY, X} from './bench.js';

export const VIEW_FN = {
  hero: (s, t) => ({tx: -0.075, ty: 0.15, tz: 0, az: 30 + 3 * Math.sin(t * 0.13), el: 17, d: 2.3, sx: 0, sy: -24}),
  caja: () => ({tx: 0.08, ty: 0.17, tz: 0, az: 20, el: 13, d: 1.15, sx: 0, sy: -10}),
  sincro: (s) => ({tx: X[s.lx < 0 ? 's12' : 's34'], ty: 0.2, tz: 0, az: 30, el: 18, d: 0.66, sx: 0, sy: -10}),
  contraeje: () => ({tx: 0.08, ty: CSY + 0.04, tz: 0, az: -24, el: -2, d: 1.1, sx: 0, sy: -10}),
  palanca: () => ({tx: 0.085, ty: 0.27, tz: 0, az: 38, el: 42, d: 0.82, sx: 0, sy: -10}),
  embrague: () => ({tx: X.clutch + 0.01, ty: 0.19, tz: 0, az: 14, el: 9, d: 0.62, sx: 0, sy: -10}),
};
// which callouts each view keeps
export const VIEW_LABELS = {
  hero: ['motor', 'clutch', 'box', 'lever', 'brake', 'output'],
  caja: ['inGear', 'counter', 's34', 's12', 'g1', 'g2', 'g3'],
  sincro: ['blocker', 'fork'],
  contraeje: ['counter', 'inGear', 'g1', 'g2', 'g3'],
  palanca: ['lever', 'rail', 'fork'],
  embrague: ['fly', 'disc', 'plate'],
};

export const DURATION = 74;
export const INIT = {view: 'hero', mode: 'glass', labels: true, orbit: false, gear: 1, sl: {load: 3, slow: 0.1}};
export const SCRIPT = [
  {t: 3.0, k: 'caja'},
  {t: 5.5, k: 'g2'},
  {t: 11.0, k: 'g3'},
  {t: 16.0, k: 'sincro'},
  {t: 17.5, k: 'g4'},
  {t: 23.0, k: 'section'},
  {t: 24.2, k: 'contraeje'},
  {t: 26.0, k: 'g3'},
  {t: 31.0, k: 'embrague'},
  {t: 32.5, k: 'g2'},
  {t: 38.0, k: 'hero'},
  {t: 39.2, k: 'load', to: 11, dur: 1.4},
  {t: 42.5, k: 'g1'},
  {t: 47.5, k: 'palanca'},
  {t: 48.7, k: 'glass'},
  {t: 50.0, k: 'g3'},
  {t: 55.5, k: 'load', to: 3, dur: 1.0},
  {t: 57.5, k: 'caja'},
  {t: 59.0, k: 'g0'},
  {t: 64.0, k: 'hero'},
  {t: 65.5, k: 'g1'},
];

const ease = (x) => {
  const u = Math.min(1, Math.max(0, x));
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
};

/**
 * The cursor at tour time t: it leaves for each beat 0.8 s before it, presses on it, and drags a slider for the
 * beat's duration. spotOf(beat) gives the screen point of the button or of the slider's value.
 */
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

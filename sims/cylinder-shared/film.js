// The operator's script: the auto tour the live page plays when left alone. Every beat is an operator move (a button,
// a slider drag) at a time in seconds; the cursor travels to each one before it lands. Views are functions of the
// sim state so the piston view follows the piston.
import {AX, VALVE, XF} from './cylinder.js';

export const VIEW_FN = {
  hero: (s, t) => ({tx: 0.285, ty: 0.07, tz: -0.03, az: 26 + 3 * Math.sin(t * 0.13), el: 19, d: 1.32, sx: 0, sy: -30}),
  side: () => ({tx: 0.235, ty: 0.085, tz: 0, az: 0, el: 4, d: 1.08, sx: 0, sy: -30}),
  piston: (s) => ({tx: s.x + 0.02, ty: AX + 0.004, tz: 0, az: 10, el: 5, d: 0.64, sx: 0, sy: -30}),
  cushion: () => ({tx: XF - 0.02, ty: AX + 0.002, tz: 0, az: 5, el: 3, d: 0.54, sx: 0, sy: -30}),
  valve: () => ({tx: VALVE.x, ty: 0.14, tz: -0.07, az: 30, el: 22, d: 0.52, sx: 0, sy: -30}),
};
// which callouts each view keeps
export const VIEW_LABELS = {
  hero: ['camA', 'camB', 'rod', 'portA', 'portB', 'valve', 'load'],
  side: ['camA', 'camB', 'piston', 'seal', 'cushion', 'rod'],
  piston: ['piston', 'seal'],
  cushion: ['cushion'],
  valve: ['valve'],
};

export const DURATION = 54;
export const INIT = {view: 'hero', mode: 'glass', labels: true, orbit: false, cycle: false, u: 0, sl: {ps: 6, load: 10, reg: 55, slow: 0.35}};
export const SCRIPT = [
  {t: 2.0, k: 'extend'},
  {t: 4.6, k: 'retract'},
  {t: 6.6, k: 'section'},
  {t: 7.8, k: 'side'},
  {t: 9.2, k: 'extend'},
  {t: 11.8, k: 'retract'},
  {t: 13.8, k: 'piston'},
  {t: 15.0, k: 'extend'},
  {t: 17.6, k: 'retract'},
  {t: 19.8, k: 'cushion'},
  {t: 21.0, k: 'extend'},
  {t: 23.2, k: 'load', to: 40, dur: 1.2},
  {t: 25.4, k: 'retract'},
  {t: 27.6, k: 'extend'},
  {t: 30.0, k: 'valve'},
  {t: 31.0, k: 'glass'},
  {t: 32.4, k: 'retract'},
  {t: 34.6, k: 'extend'},
  {t: 36.6, k: 'ps', to: 3, dur: 1.0},
  {t: 38.4, k: 'retract'},
  {t: 40.6, k: 'extend'},
  {t: 42.6, k: 'hero'},
  {t: 43.8, k: 'ps', to: 6, dur: 0.9},
  {t: 45.2, k: 'load', to: 10, dur: 0.9},
  {t: 46.6, k: 'cycle'},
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

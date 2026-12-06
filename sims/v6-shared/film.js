// The operator's script: the auto tour the live page plays when left alone. Every beat is an operator move (a button,
// a slider drag) at a time in seconds; the cursor travels to each one before it lands.
import {TURBO} from './engine.js';

export const VIEW_FN = {
  hero: (t) => ({tx: 0, ty: 0.11, tz: -0.01, az: 38 + 3 * Math.sin(t * 0.11), el: 18, d: 1.95, sx: 0, sy: -30}),
  front: () => ({tx: 0, ty: 0.12, tz: 0, az: 0, el: 5, d: 1.6, sx: 0, sy: -30}),
  turbo: () => ({tx: TURBO.x * 0.001, ty: 0.07, tz: -0.17, az: 96, el: 12, d: 1.65, sx: 0, sy: -30}),
  valves: () => ({tx: 0.11, ty: 0.22, tz: 0.06, az: 12, el: 16, d: 1.08, sx: 0, sy: -30}),
  crank: () => ({tx: 0, ty: 0.06, tz: 0, az: 20, el: 8, d: 1.4, sx: 0, sy: -30}),
  intake: () => ({tx: 0, ty: 0.26, tz: 0.04, az: 32, el: 34, d: 1.4, sx: 0, sy: -30}),
};
export const VIEW_LABELS = {
  hero: ['comp', 'ic', 'throttle', 'filter', 'exh', 'pulley'],
  front: ['piston', 'rod', 'crank', 'valves', 'plug', 'chamber', 'cams'],
  turbo: ['comp', 'turbine', 'wg', 'exh'],
  valves: ['cams', 'valves', 'plug', 'chamber'],
  crank: ['crank', 'rod', 'piston', 'flywheel'],
  intake: ['ic', 'throttle', 'plenum', 'filter', 'comp'],
};
export const VIEW_NOTE = {
  hero: 'Cuatro tiempos: admisión, compresión, explosión y escape. Los seis cilindros se turnan: uno explota cada 120° de giro.',
  front: 'La explosión empuja el pistón hacia abajo; la biela convierte ese vaivén en el giro del cigüeñal.',
  turbo: 'El escape hace girar la turbina; en el mismo eje, el compresor mete aire a presión. Más aire admite más gasolina: más par.',
  valves: 'Las levas giran a la mitad que el cigüeñal: cada válvula se abre una sola vez cada dos vueltas.',
  crank: 'Con 60° entre bancadas, para que exploten cada 120° cada cilindro necesita su propia muñequilla.',
  intake: 'Comprimir calienta el aire. El intercooler lo enfría para que quepa más en cada cilindro.',
};

export const DURATION = 64;
export const INIT = {view: 'hero', mode: 'glass', labels: true, orbit: false, sl: {rpm: 1500, pedal: 0.1}};
export const SCRIPT = [
  {t: 2.0, k: 'front'},
  {t: 3.2, k: 'section'},
  {t: 8.4, k: 'valves'},
  {t: 13.4, k: 'crank'},
  {t: 18.4, k: 'glass'},
  {t: 19.4, k: 'turbo'},
  {t: 22.0, k: 'floor'},
  {t: 26.5, k: 'rpm', to: 5500, dur: 3.5},
  {t: 31.5, k: 'intake'},
  {t: 36.0, k: 'lift'},
  {t: 38.6, k: 'hero'},
  {t: 40.0, k: 'rpm', to: 2200, dur: 2},
  {t: 44.0, k: 'floor'},
  {t: 47.5, k: 'rpm', to: 6400, dur: 3},
  {t: 53.0, k: 'lift'},
  {t: 55.0, k: 'rpm', to: 1500, dur: 2},
  {t: 58.0, k: 'pedal', to: 0.1, dur: 0.8},
  {t: 60.0, k: 'solid'},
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

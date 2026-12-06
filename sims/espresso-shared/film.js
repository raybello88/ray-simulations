// The operator's script: the auto tour the live page plays when left alone. Every beat is an operator move (a button,
// a slider drag) at a time in seconds; the cursor travels to each one before it lands.
import {E, tSat} from './espresso.js';
import {GX} from './machine.js';

const nf = (x, d = 0) => x.toLocaleString('es-ES', {minimumFractionDigits: d, maximumFractionDigits: d});
export const VIEW_FN = {
  hero: (t) => ({tx: 0.075, ty: 0.205, tz: 0, az: 46 + 3 * Math.sin(t * 0.11), el: 15, d: 1.42, sx: 0, sy: -30}),
  side: () => ({tx: 0.072, ty: 0.215, tz: 0, az: 0, el: 4, d: 1.3, sx: 0, sy: -30}),
  boiler: () => ({tx: -0.015, ty: 0.25, tz: 0, az: 10, el: 8, d: 0.98, sx: 0, sy: -30}),
  group: () => ({tx: 0.228, ty: 0.272, tz: 0, az: 12, el: 5, d: 0.74, sx: 0, sy: -30}),
  puck: () => ({tx: GX + 0.01, ty: 0.2, tz: 0, az: 8, el: 4, d: 0.42, sx: 0, sy: -30}),
  cup: () => ({tx: GX + 0.01, ty: 0.15, tz: 0, az: 20, el: 10, d: 0.64, sx: 0, sy: -30}),
};
export const VIEW_LABELS = {
  hero: ['group', 'lever', 'gauge', 'cup', 'boiler', 'tank'],
  side: ['boiler', 'hx', 'up', 'down', 'group', 'pump', 'tank', 'cup'],
  boiler: ['boiler', 'steam', 'hx', 'heater', 'pressurestat'],
  group: ['group', 'lever', 'pre', 'gicleur', 'up', 'down', 'shower'],
  puck: ['puck', 'shower', 'basket', 'stream'],
  cup: ['cup', 'stream', 'basket'],
};
const lo = nf(tSat(E.pOn), 0);
const hi = nf(tSat(E.pOff), 0);
export const VIEW_NOTE = {
  hero: 'Un espresso es agua a 93 °C empujada a 9 bar a través de 18 g de café molido: en unos 27 s salen 36 g de bebida.',
  side: 'La caldera hierve agua para el vapor. El agua del café va aparte, por un tubo que la atraviesa, y sube sola hasta el grupo.',
  boiler: `El presostato enciende la resistencia por debajo de 1,0 bar y la apaga a 1,2 bar: el agua oscila entre ${lo} y ${hi} °C.`,
  group: 'Termosifón: el agua caliente sube por el tubo de arriba, cede su calor al grupo y vuelve por el de abajo. Sin bomba.',
  puck: 'La pastilla frena el agua como un filtro de arena: el caudal sigue la ley de Darcy, Q = k·A·ΔP / (μ·L).',
  cup: 'Primero salen los ácidos y los azúcares, después los amargos: el chorro pasa de oscuro a rubio. Hay que parar a tiempo.',
};

export const DURATION = 75;
export const INIT = {view: 'hero', mode: 'solid', labels: true, orbit: false, u: 0, sl: {grind: 300, pump: 9}};
export const SCRIPT = [
  {t: 2.0, k: 'section'},
  {t: 3.4, k: 'side'},
  {t: 7.6, k: 'boiler'},
  {t: 12.6, k: 'group'},
  {t: 15.0, k: 'brew'},
  {t: 17.4, k: 'puck'},
  {t: 24.0, k: 'cup'},
  {t: 31.0, k: 'side'},
  {t: 33.0, k: 'glass'},
  {t: 36.5, k: 'hero'},
  {t: 41.8, k: 'stop'},
  {t: 44.2, k: 'section'},
  {t: 45.4, k: 'grind', to: 420, dur: 1.6},
  {t: 48.4, k: 'brew'},
  {t: 49.6, k: 'cup'},
  {t: 65.4, k: 'stop'},
  {t: 67.4, k: 'grind', to: 300, dur: 1.2},
  {t: 70.0, k: 'hero'},
  {t: 71.0, k: 'solid'},
];

const ease = (x) => {
  const u = Math.min(1, Math.max(0, x));
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
};

/**
 * The cursor at tour time t: it leaves for each beat 0.8 s before it, presses on it, and drags a slider for the
 * beat's duration. spotOf(beat, end) gives the screen point of the button or of the slider's value.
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

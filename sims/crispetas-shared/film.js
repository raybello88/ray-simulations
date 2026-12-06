// The operator's script: the auto tour the live page plays when left alone. Every beat is an operator move (a button,
// a slider drag) at a time in page seconds; the cursor travels to each one before it lands. The machine runs 4 times
// faster than life, so a batch that takes about 2 min 20 s in a cinema takes about 35 s here.
import {P, POP_T} from './crispetas.js';
import {KP} from './maquina.js';

const nf = (x, d = 0) => x.toLocaleString('es-CO', {minimumFractionDigits: d, maximumFractionDigits: d});
export const VIEW_FN = {
  hero: (t) => ({tx: 0, ty: 0.42, tz: 0, az: 28 + 3 * Math.sin(t * 0.1), el: 13, d: 2.35, sx: 0, sy: -45}),
  front: () => ({tx: 0, ty: 0.42, tz: 0, az: 0, el: 6, d: 2.2, sx: 0, sy: -45}),
  kettle: () => ({tx: 0, ty: KP.y - 0.03, tz: 0, az: 18, el: 16, d: 1.05, sx: 0, sy: -45}),
  bottom: () => ({tx: 0, ty: KP.y - 0.085, tz: 0, az: 10, el: 30, d: 0.6, sx: 0, sy: -45}),
  pile: () => ({tx: 0, ty: 0.3, tz: 0.02, az: 32, el: 20, d: 1.55, sx: 0, sy: -45}),
};
export const VIEW_LABELS = {
  hero: ['kettle', 'pile', 'handle', 'lamp', 'switches', 'drawer'],
  front: ['kettle', 'motor', 'flaps', 'pile', 'drawer'],
  kettle: ['kettle', 'heater', 'oil', 'kernels', 'stir', 'motor', 'flaps', 'pivot'],
  bottom: ['kernels', 'oil', 'stir', 'heater'],
  pile: ['pile', 'deck', 'drawer', 'glass'],
};
export const VIEW_NOTE = {
  hero: `Una paila de acero cuelga dentro de una vitrina: calienta ${nf(P.batch * 1000)} g de maíz en aceite hasta que cada grano revienta a unos ${nf(POP_T)} °C.`,
  front: 'Las crispetas que ya no caben en la paila levantan las tapas y se desbordan sobre la bandeja de abajo.',
  kettle: `Bajo el fondo hay una resistencia de ${nf(P.heater)} W. Un termostato la apaga a ${nf(P.tOff)} °C y el agitador mueve los granos ${nf(P.rpm)} veces por minuto para que no se quemen.`,
  bottom: 'Cada grano es una olla a presión: el 13,5 % es agua encerrada en una cáscara dura. Al calentarse, el agua no puede hervir y la presión sube.',
  pile: `Al estallar, el almidón se vuelve espuma: ${nf(P.batch * 1000)} g de maíz dan unos 10 litros de crispetas. Los granos que no revientan caen a un cajón.`,
};

export const DURATION = 94;
export const INIT = {view: 'hero', mode: 'solid', labels: true, orbit: false, sl: {moist: 13.5, power: 850}};
export const SCRIPT = [
  {t: 1.6, k: 'section'},
  {t: 2.8, k: 'load'},
  {t: 4.4, k: 'kettle'},
  {t: 9.0, k: 'bottom'},
  {t: 23.0, k: 'kettle'},
  {t: 27.5, k: 'hero'},
  {t: 32.5, k: 'pile'},
  {t: 39.0, k: 'hero'},
  {t: 41.0, k: 'dump'},
  {t: 45.0, k: 'solid'},
  {t: 46.2, k: 'moist', to: 10.5, dur: 1.6},
  {t: 49.2, k: 'load'},
  {t: 50.6, k: 'glass'},
  {t: 51.8, k: 'kettle'},
  {t: 64.0, k: 'front'},
  {t: 75.0, k: 'pile'},
  {t: 83.0, k: 'dump'},
  {t: 87.5, k: 'moist', to: 13.5, dur: 1.2},
  {t: 90.0, k: 'hero'},
  {t: 91.0, k: 'solid'},
];

const ease = (x) => {
  const u = Math.min(1, Math.max(0, x));
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
};

/** The cursor at tour time t: it leaves for each beat 0.8 s before it, presses on it, drags a slider for its duration. */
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

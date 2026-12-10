// The operator's script: the auto tour the live page plays when left alone. Every beat is an operator move (a button,
// a slider drag) at a time in seconds; the cursor travels to each one before it lands.
import {K} from './ventilador.js';

const nf = (x, d = 0) => x.toLocaleString('es-ES', {minimumFractionDigits: d, maximumFractionDigits: d});
export const VIEW_FN = {
  hero: (t) => ({tx: 0, ty: 2.02, tz: 0, az: 30 + 4 * Math.sin(t * 0.11), el: -9, d: 3.7, sx: 0, sy: -30}),
  room: () => ({tx: 0, ty: 1.3, tz: 0, az: 8, el: 3, d: 8.2, sx: 0, sy: -20}),
  motor: () => ({tx: 0, ty: 2.28, tz: 0, az: 14, el: 20, d: 1.05, sx: 0, sy: -30}),
  switch: () => ({tx: 0.01, ty: 2.2, tz: 0, az: 32, el: 16, d: 0.8, sx: 0, sy: -30}),
  blade: () => ({tx: 0, ty: 2.24, tz: 0, az: 0, el: 1, d: 2.3, sx: 0, sy: -30}),
  below: () => ({tx: 0, ty: 2.2, tz: 0, az: 0, el: -86, d: 3.1, sx: 0, sy: -30}),
};
export const VIEW_LABELS = {
  hero: ['canopy', 'rod', 'housing', 'blade', 'switch', 'chain'],
  room: ['ceil', 'blade', 'air', 'floor'],
  motor: ['housing', 'stator', 'coil', 'rotor', 'gap', 'bearing', 'shaft', 'iron'],
  switch: ['cap', 'chainsw', 'rev', 'chain', 'wires'],
  blade: ['blade', 'iron', 'rotor', 'chain'],
  below: ['blade', 'switch'],
};
const cfm = nf(K.cfmHigh, 0);
export const VIEW_NOTE = {
  hero: `Un motor de inducción con el rotor por fuera: lo que gira es la carcasa del motor, y las 5 aspas van atornilladas a ella. En alta mueve ${cfm} pies³ de aire por minuto.`,
  room: `El aire baja en una columna bajo las aspas, se abre por el piso, sube por las paredes y vuelve por el techo. No enfría el aire: la brisa evapora el sudor.`,
  motor: `El estator con el cobre está quieto. El condensador desfasa uno de los bobinados y el campo magnético gira a ${nf(K.rpmSync, 0)} rpm; el rotor lo persigue sin alcanzarlo.`,
  switch: 'La cadena elige la velocidad: en alta el motor recibe los 120 V; en media y baja unos condensadores en serie le bajan el voltaje. El interruptor de reversa invierte un bobinado.',
  blade: `Cada aspa va inclinada unos ${nf(K.pitch0, 0)}°: el borde de ataque va más alto y empuja el aire hacia abajo. Más inclinación mueve más aire por vuelta, pero frena más al motor.`,
  below: 'Visto desde abajo: en verano gira contra las agujas del reloj y sopla hacia abajo; en invierno, a favor, y sube el aire sin corriente sobre las personas.',
};

export const DURATION = 78;
export const INIT = {view: 'hero', mode: 'solid', labels: true, orbit: false, air: true, speed: 1, dir: 1, sl: {pitch: 13, slow: 2}};
export const SCRIPT = [
  {t: 3.0, k: 'room'},
  {t: 9.0, k: 'motor'},
  {t: 10.2, k: 'section'},
  {t: 11.6, k: 'slow', to: 20, dur: 1.4},
  {t: 17.4, k: 'slow', to: 2, dur: 1.0},
  {t: 19.0, k: 'switch'},
  {t: 21.0, k: 'chain'},
  {t: 25.0, k: 'chain'},
  {t: 29.0, k: 'room'},
  {t: 31.0, k: 'chain'},
  {t: 36.0, k: 'chain'},
  {t: 41.0, k: 'blade'},
  {t: 42.6, k: 'solid'},
  {t: 44.0, k: 'pitch', to: 16, dur: 1.2},
  {t: 49.0, k: 'pitch', to: 13, dur: 1.0},
  {t: 52.0, k: 'below'},
  {t: 54.0, k: 'rev'},
  {t: 60.0, k: 'room'},
  {t: 66.0, k: 'rev'},
  {t: 70.0, k: 'hero'},
  {t: 72.0, k: 'glass'},
  {t: 75.5, k: 'solid'},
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

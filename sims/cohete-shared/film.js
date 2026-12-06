// The operator's script: the auto tour the live page plays when left alone. Every beat is an operator move (a button,
// a slider drag) at a time in seconds; the cursor travels to each one before it lands.
import {AXY, TP} from './engine.js';
import {XE, XT} from './rocket.js';

export const VIEW_FN = {
  hero: (s, t) => ({tx: 2.6, ty: AXY + 0.2, tz: 0, az: 34 + 3 * Math.sin(t * 0.11), el: 13, d: 19.5, sx: 0, sy: -30}),
  side: () => ({tx: 2.2, ty: AXY + 0.35, tz: 0, az: 0, el: 3, d: 16.5, sx: 0, sy: -30}),
  chamber: () => ({tx: 0.35, ty: AXY + 0.15, tz: 0, az: 32, el: 12, d: 7.2, sx: 0, sy: -30}),
  throat: () => ({tx: XT + 0.3, ty: AXY - 0.1, tz: 0, az: 6, el: -2, d: 7.4, sx: 0, sy: -30}),
  turbopump: () => ({tx: TP.x + 0.35, ty: TP.y - 0.1, tz: 0, az: 26, el: 20, d: 6.4, sx: 0, sy: -30}),
  plume: () => ({tx: XE + 3, ty: AXY - 0.2, tz: 0, az: 24, el: 9, d: 25, sx: 0, sy: -30}),
};
// which callouts each view keeps
export const VIEW_LABELS = {
  hero: ['turbopump', 'chamber', 'manifold', 'ext', 'cell', 'plume'],
  side: ['injector', 'chamber', 'throat', 'gas', 'turbopump', 'manifold', 'cell'],
  chamber: ['injector', 'chamber', 'gimbal'],
  throat: ['throat', 'tubes'],
  turbopump: ['turbopump', 'turbine', 'gg'],
  plume: ['exit', 'plume'],
};
// what each view says, under the machine
export const VIEW_NOTE = {
  hero: 'El empuje es acción y reacción: el motor lanza 2,6 toneladas de gas por segundo hacia atrás y recibe la misma fuerza hacia delante.',
  side: 'La cámara quema queroseno con oxígeno líquido a 70 bar; la tobera convierte esa presión en velocidad.',
  chamber: 'El inyector rocía 2 578 kg/s por miles de orificios; los deflectores evitan que la llama entre en resonancia.',
  throat: 'En la garganta (Ø 0,89 m) el gas alcanza Mach 1. A partir de aquí, cuanto más se ensancha la tobera, más se acelera.',
  turbopump: 'Una turbina de 41 MW, movida por su propio generador de gas, gira las bombas de LOX y de combustible a 5 500 rpm.',
  plume: 'Al nivel del mar el chorro sale a 0,44 bar contra 1 bar de aire: se estrecha y forma diamantes de choque.',
};

export const DURATION = 62;
export const INIT = {view: 'hero', mode: 'solid', labels: true, orbit: false, u: 0, sl: {alt: 0, slow: 1}};
export const SCRIPT = [
  {t: 2.0, k: 'slow', to: 0.15, dur: 0.9},
  {t: 3.6, k: 'ignite'},
  {t: 7.4, k: 'slow', to: 1, dur: 0.7},
  {t: 9.0, k: 'section'},
  {t: 10.4, k: 'side'},
  {t: 15.0, k: 'chamber'},
  {t: 20.0, k: 'throat'},
  {t: 25.0, k: 'turbopump'},
  {t: 30.0, k: 'side'},
  {t: 31.2, k: 'glass'},
  {t: 33.4, k: 'alt', to: 60, dur: 3.2},
  {t: 39.0, k: 'plume'},
  {t: 41.4, k: 'alt', to: 0, dur: 2.4},
  {t: 46.0, k: 'hero'},
  {t: 47.2, k: 'solid'},
  {t: 51.0, k: 'shutdown'},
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

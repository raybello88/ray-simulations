// The operator's script: the auto tour the live page plays when left alone. Every beat is an operator move (a button,
// a slider drag) at a time in seconds; the cursor travels to each one before it lands.
import {K, tempFor, phiSet} from './helado.js';

const nf = (x, d = 0) => x.toLocaleString('es-ES', {minimumFractionDigits: d, maximumFractionDigits: d});
export const VIEW_FN = {
  hero: (t) => ({tx: 0.04, ty: 0.4, tz: 0, az: 40 + 3 * Math.sin(t * 0.11), el: 13, d: 2.85, sx: 0, sy: -30}),
  side: () => ({tx: 0.03, ty: 0.41, tz: 0, az: 0, el: 4, d: 2.6, sx: 0, sy: -30}),
  cyl: () => ({tx: 0.08, ty: 0.39, tz: 0, az: 6, el: 5, d: 1.4, sx: 0, sy: -30}),
  door: () => ({tx: 0.27, ty: 0.32, tz: 0, az: 32, el: 6, d: 1.35, sx: 0, sy: -30}),
  cold: () => ({tx: -0.1, ty: 0.25, tz: 0, az: 8, el: 8, d: 1.75, sx: 0, sy: -30}),
  cone: () => ({tx: 0.285, ty: 0.24, tz: 0, az: 22, el: 12, d: 0.85, sx: 0, sy: -30}),
};
export const VIEW_LABELS = {
  hero: ['hopper', 'cyl', 'handle', 'cone', 'comp', 'panel'],
  side: ['hopper', 'feed', 'cyl', 'coil', 'motor', 'comp', 'cond', 'cone'],
  cyl: ['feed', 'dasher', 'product', 'coil', 'gear', 'door'],
  door: ['door', 'valve', 'handle', 'spout', 'cone'],
  cold: ['comp', 'cond', 'fan', 'txv', 'motor', 'belt'],
  cone: ['spout', 'serve', 'cone'],
};
const tset = nf(tempFor(phiSet(6)), 1);
export const VIEW_NOTE = {
  hero: `El helado suave no se guarda hecho: se congela al momento en un cilindro de ${nf(K.vol * 1000, 1)} L y sale a unos ${tset} °C, medio congelado y con aire.`,
  side: 'Arriba, la tolva con la mezcla a 4 °C. En medio, el cilindro congelador. Abajo, el compresor que hace el frío y el motor que mueve el batidor.',
  cyl: 'El serpentín enfría la pared a −28 °C: el hielo se forma ahí y el batidor lo raspa y lo reparte en cristales finos. Por eso el helado sale suave.',
  door: 'La palanca levanta el pistón de la válvula: el batidor empuja el helado hacia la boquilla en estrella. Entra la misma masa de mezcla fresca por detrás.',
  cold: 'El compresor comprime el gas, el condensador y el ventilador le quitan el calor, la válvula de expansión lo deja hervir en el serpentín a −28 °C.',
  cone: `Cada cono se lleva ${nf(K.cone * 1000, 0)} g. Con aire el helado ocupa más: con un 40 % de overrun, ${nf(K.cone * 1000, 0)} g son unos ${nf((K.cone * 1000 * 1.4) / K.rhoMix, 0)} ml.`,
};

export const DURATION = 80;
export const INIT = {view: 'hero', mode: 'solid', labels: true, orbit: false, sl: {cons: 6, air: 40, speed: 6}};
export const SCRIPT = [
  {t: 2.0, k: 'section'},
  {t: 3.4, k: 'side'},
  {t: 8.2, k: 'cyl'},
  {t: 13.6, k: 'door'},
  {t: 15.2, k: 'pull'},
  {t: 16.4, k: 'cone'},
  {t: 22.0, k: 'cyl'},
  {t: 27.4, k: 'cold'},
  {t: 33.0, k: 'side'},
  {t: 34.4, k: 'glass'},
  {t: 38.4, k: 'hero'},
  {t: 41.0, k: 'cons', to: 8, dur: 1.4},
  {t: 45.6, k: 'section'},
  {t: 46.8, k: 'cyl'},
  {t: 51.8, k: 'door'},
  {t: 53.4, k: 'pull'},
  {t: 54.6, k: 'cone'},
  {t: 60.4, k: 'side'},
  {t: 62.4, k: 'cons', to: 6, dur: 1.2},
  {t: 65.4, k: 'air', to: 55, dur: 1.2},
  {t: 68.8, k: 'hero'},
  {t: 70.4, k: 'solid'},
  {t: 74.0, k: 'air', to: 40, dur: 1.0},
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

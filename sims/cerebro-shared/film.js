// The operator's script: the auto tour the live page plays when left alone. Every beat is an operator move (a button,
// a slider drag) at a time in seconds; the cursor travels to each one before it lands.
import {BC} from './machine.js';

// camera targets: brain views aim at the brain's centre; the neuron views aim at the neuron (filled in by live.js)
export const VIEW_FN = {
  hero: (t) => ({tx: 0.04, ty: 0.225, tz: -0.01, az: 46 + 3 * Math.sin(t * 0.1), el: 12, d: 0.84, sx: 0, sy: -30}),
  side: () => ({tx: BC.x, ty: BC.y - 0.004, tz: BC.z, az: 90, el: 6, d: 0.54, sx: 0, sy: -48}),
  top: () => ({tx: BC.x, ty: BC.y, tz: BC.z - 0.01, az: 160, el: 62, d: 0.62, sx: 0, sy: -40}),
  medial: () => ({tx: BC.x, ty: BC.y - 0.012, tz: BC.z, az: -90, el: 6, d: 0.5, sx: 0, sy: -48}),
  neuron: () => ({focus: 'neuronC', az: 48, el: 8, d: 0.44, sx: 0, sy: -40}),
  synapse: () => ({focus: 'synC', az: 30, el: 10, d: 0.05, sx: 0, sy: -40}),
};
export const VIEW_LABELS = {
  hero: ['frontal', 'parietal', 'temporal', 'occipital', 'cereb', 'stem', 'cord', 'hand', 'neuron'],
  side: ['frontal', 'parietal', 'temporal', 'occipital', 'cereb', 'stem', 'sylv', 'central', 'eye'],
  top: ['lhemi', 'rhemi', 'fissure', 'frontal', 'occipital'],
  medial: ['cc', 'thal', 'hypo', 'amyg', 'basal', 'cereb', 'stem', 'frontal', 'occipital'],
  neuron: ['dend', 'soma', 'axon', 'myelin', 'node', 'term', 'next'],
  synapse: ['term', 'vesic', 'nt', 'cleft', 'rec', 'post'],
};
// in glass mode the brain views name what shows through
export const GLASS_LABELS = {
  hero: ['thal', 'hipp', 'basal', 'cc', 'cereb', 'stem', 'eye', 'hand', 'neuron'],
  side: ['thal', 'hipp', 'amyg', 'basal', 'cc', 'cereb', 'stem', 'ear', 'eye'],
  top: ['thal', 'basal', 'cc', 'hipp'],
};
export const VIEW_NOTE = {
  hero: 'Unos 1.300–1.400 g y alrededor de 100.000 millones de neuronas. Pulsa una tarea: las regiones se encienden en orden y las señales viajan entre ellas.',
  side: 'Cuatro lóbulos por hemisferio: frontal, parietal, temporal y occipital. La cisura lateral separa el temporal; el surco central, el frontal del parietal.',
  top: 'Dos hemisferios separados por una cisura y unidos por debajo por el cuerpo calloso. Cada uno controla y siente la mitad opuesta del cuerpo.',
  medial: 'Cortado por la mitad: el cuerpo calloso, el tálamo, el hipotálamo y el hipocampo, en el centro; detrás y abajo el cerebelo y el tronco cerebral.',
  neuron: 'Las dendritas reciben, el cuerpo suma. Al llegar a −55 mV nace un impulso de todo o nada que corre por el axón; la mielina lo hace saltar de nodo en nodo.',
  synapse: 'El impulso abre las vesículas: los neurotransmisores cruzan una hendidura de unos 20 nanómetros y se unen a los receptores de la neurona siguiente.',
};

export const DURATION = 96;
export const INIT = {view: 'hero', mode: 'solid', labels: true, orbit: false, signals: true, my: true, sl: {stim: 45, slow: 15}};
export const SCRIPT = [
  {t: 2.5, k: 'see'},
  {t: 8.5, k: 'side'},
  {t: 10.0, k: 'hear'},
  {t: 15.5, k: 'speak'},
  {t: 21.0, k: 'glass'},
  {t: 22.5, k: 'remember'},
  {t: 29.0, k: 'medial'},
  {t: 30.2, k: 'section'},
  {t: 31.6, k: 'fear'},
  {t: 37.6, k: 'balance'},
  {t: 42.0, k: 'hero'},
  {t: 43.2, k: 'solid'},
  {t: 44.6, k: 'reflex'},
  {t: 50.4, k: 'move'},
  {t: 56.0, k: 'neuron'},
  {t: 57.6, k: 'slow', to: 500, dur: 1.4},
  {t: 61.0, k: 'stim', to: 100, dur: 1.2},
  {t: 66.0, k: 'my'},
  {t: 72.5, k: 'my'},
  {t: 75.0, k: 'synapse'},
  {t: 82.0, k: 'stim', to: 45, dur: 1.0},
  {t: 84.0, k: 'slow', to: 15, dur: 1.0},
  {t: 86.0, k: 'top'},
  {t: 88.0, k: 'see'},
  {t: 93.0, k: 'hero'},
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

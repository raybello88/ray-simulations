// The brain's numbers, one source for every gauge, chart and pose. No three.js here.
//
// Two clocks, both in milliseconds of brain time:
//  - a TASK (see, hear, speak, move, remember, balance, reflex, fright) is a route of regions, each lit at its typical
//    latency after the stimulus; signals travel the edges between them. Typical values from physiology, rounded.
//  - ONE NEURON of the active region, a leaky integrate-and-fire cell with a real action-potential shape: rest −70 mV,
//    threshold −55 mV, peak +35 mV, undershoot −78 mV. Its spike runs down a 10 mm axon at 30 m/s with myelin (it jumps
//    node to node) or 1 m/s without, and crosses the synapse in about half a millisecond.
// Anatomy and functions: Fundación Pasqual Maragall (blog.fpmaragall.org, 2026) and Mayo Clinic ("Cómo funciona el cerebro").

export const K = {
  mass: [1300, 1400], // g, adult brain (FPM)
  neurons: 100e9, // FPM: "alrededor de 100.000 millones"
  // the neuron
  Vrest: -70,
  Vth: -55,
  Vpeak: 35,
  Vahp: -78,
  tau: 20, // ms, membrane time constant
  gain: 40, // mV at full stimulus
  refr: 3.5, // ms, absolute refractory period (the spike itself)
  Lax: 10, // mm of axon drawn
  node: 1, // mm between nodes of Ranvier
  vMy: 30, // m/s (= mm/ms) with myelin
  vUn: 1, // m/s without
  syn: 0.5, // ms, synaptic delay
  epsp: 4, // mV per spike at the next neuron
  // the body the brainstem runs on its own
  hr: 70, // beats per minute at rest
  br: 15, // breaths per minute
};

// what every region is and does, as the sources say it
export const INFO = {
  frontal: {name: 'LÓBULO FRONTAL', where: 'DELANTE, TRAS LA FRENTE', text: 'El “director de orquesta”: planifica y ejecuta lo que hacemos. Pensamiento, organización, solución de problemas, memoria a corto plazo, movimiento y producción del lenguaje.', src: 'FPM · MAYO CLINIC'},
  parietal: {name: 'LÓBULO PARIETAL', where: 'ARRIBA Y ATRÁS', text: 'Integra la información de los sentidos para guiar los movimientos: interpreta el tacto, el dolor y la temperatura, y dónde está cada cosa.', src: 'FPM · MAYO CLINIC'},
  temporal: {name: 'LÓBULO TEMPORAL', where: 'A LOS LADOS, SOBRE LAS OREJAS', text: 'Da significado a lo que oímos y vemos; olfato, gusto y oído; participa en el lenguaje. Por dentro guarda el hipocampo.', src: 'FPM · MAYO CLINIC'},
  occipital: {name: 'LÓBULO OCCIPITAL', where: 'ATRÁS, SOBRE LA NUCA', text: 'Procesa las imágenes que llegan de los ojos y las une con recuerdos guardados: así reconocemos lo que vemos.', src: 'FPM · MAYO CLINIC'},
  motor: {name: 'CORTEZA MOTORA', where: 'FRONTAL, DELANTE DEL SURCO CENTRAL', text: 'La franja que da las órdenes de movimiento. La vía se cruza: el hemisferio izquierdo mueve la mitad derecha del cuerpo.', src: 'FISIOLOGÍA GENERAL'},
  somato: {name: 'CORTEZA SOMATOSENSORIAL', where: 'PARIETAL, DETRÁS DEL SURCO CENTRAL', text: 'Recibe el tacto, el dolor y la temperatura de cada parte del cuerpo: aquí se SIENTE que algo quema.', src: 'FISIOLOGÍA GENERAL'},
  pref: {name: 'CORTEZA PREFRONTAL', where: 'LA PARTE MÁS DELANTERA', text: 'Decide, planifica y frena impulsos. Lanza las preguntas a la memoria y juzga lo que llega de los sentidos.', src: 'FPM · MAYO CLINIC'},
  broca: {name: 'ÁREA DE BROCA', where: 'FRONTAL IZQUIERDO, ABAJO', text: 'Prepara el plan del habla: el orden de los sonidos y las palabras antes de mover la boca.', src: 'FISIOLOGÍA GENERAL'},
  wern: {name: 'ÁREA DE WERNICKE', where: 'TEMPORAL IZQUIERDO, ATRÁS', text: 'Comprende el lenguaje: convierte los sonidos en palabras con significado y elige las palabras para responder.', src: 'FISIOLOGÍA GENERAL'},
  aud: {name: 'CORTEZA AUDITIVA', where: 'TEMPORAL, ARRIBA', text: 'La primera parada del sonido en la corteza: tonos, ritmo y sílabas.', src: 'MAYO CLINIC'},
  v1: {name: 'CORTEZA VISUAL', where: 'OCCIPITAL, EN EL POLO', text: 'Recibe la imagen de los ojos: bordes, colores, movimiento. Cada hemisferio ve la mitad opuesta del campo visual.', src: 'FPM · MAYO CLINIC'},
  ventral: {name: 'VÍA DEL “QUÉ”', where: 'TEMPORAL, ABAJO', text: 'Reconoce objetos y caras comparando la imagen con recuerdos guardados.', src: 'MAYO CLINIC'},
  dorsal: {name: 'VÍA DEL “DÓNDE”', where: 'PARIETAL, ATRÁS', text: 'Calcula dónde está lo que vemos y cómo se mueve, para guiar la mano.', src: 'FPM'},
  assoc: {name: 'CORTEZA DE ASOCIACIÓN', where: 'ENTRE TEMPORAL Y PARIETAL', text: 'Donde quedan guardados los recuerdos: el hipocampo los envía aquí y los vuelve a traer.', src: 'MAYO CLINIC'},
  cereb: {name: 'CEREBELO', where: 'ATRÁS Y ABAJO DEL CRÁNEO', text: 'Equilibrio, coordinación y precisión de los movimientos; también movimientos de los ojos, tragar y hablar. Junta señales de ojos, oídos y músculos.', src: 'FPM · MAYO CLINIC'},
  stem: {name: 'TRONCO CEREBRAL', where: 'EN LA BASE DEL CRÁNEO', text: 'Une el cerebro con la médula. Controla lo automático: latido, presión arterial, respiración y sueño; mueve ojos, lengua y cara.', src: 'FPM · MAYO CLINIC'},
  cord: {name: 'MÉDULA ESPINAL', where: 'DENTRO DE LA COLUMNA (AQUÍ ACORTADA)', text: 'Lleva los impulsos entre el cerebro y el cuerpo, y resuelve reflejos sin esperar al cerebro: retirar la mano del fuego.', src: 'FPM'},
  thal: {name: 'TÁLAMO', where: 'EN EL CENTRO, SOBRE EL TRONCO', text: 'El “portero”: regula los mensajes que suben de la médula y los sentidos hacia la corteza.', src: 'FPM · MAYO CLINIC'},
  hipp: {name: 'HIPOCAMPO', where: 'DENTRO DEL LÓBULO TEMPORAL', text: 'Clave para aprender y recordar: lleva los recuerdos a la corteza para guardarlos y los recupera. Es la primera zona que daña el Alzheimer.', src: 'FPM · MAYO CLINIC'},
  hypo: {name: 'HIPOTÁLAMO', where: 'BAJO EL TÁLAMO', text: 'Controla emociones, temperatura del cuerpo, hambre y sueño.', src: 'MAYO CLINIC'},
  amyg: {name: 'AMÍGDALA', where: 'DELANTE DEL HIPOCAMPO', text: 'Detecta el peligro y dispara el miedo antes de que la corteza termine de analizar.', src: 'FISIOLOGÍA GENERAL'},
  basal: {name: 'GANGLIOS BASALES', where: 'NÚCLEOS PROFUNDOS', text: 'Sustancia gris en lo profundo: procesan información sensitiva y motora y dan la “salida” a los movimientos.', src: 'FPM'},
  cc: {name: 'CUERPO CALLOSO', where: 'ENTRE LOS DOS HEMISFERIOS', text: 'Un haz de fibras (sustancia blanca) que une el hemisferio izquierdo con el derecho.', src: 'FPM'},
  eye: {name: 'OJOS Y NERVIO ÓPTICO', where: 'DELANTE', text: 'La retina convierte la luz en impulsos; los nervios se cruzan a medias en el quiasma y llegan al tálamo.', src: 'FISIOLOGÍA GENERAL'},
  ear: {name: 'OÍDO INTERNO', where: 'DENTRO DEL HUESO TEMPORAL', text: 'La cóclea convierte el sonido en impulsos; el vestíbulo mide la inclinación de la cabeza para el equilibrio.', src: 'FISIOLOGÍA GENERAL'},
  hand: {name: 'MANO DERECHA', where: 'NERVIO DESDE LA MÉDULA', text: 'Su piel siente; sus músculos obedecen a la corteza motora IZQUIERDA. Los reflejos los cierra la médula.', src: 'FPM · MAYO CLINIC'},
  neuron: {name: 'NEURONA', where: 'UNA DE ~100.000 MILLONES', text: 'Las dendritas reciben, el cuerpo suma; si llega al umbral nace un impulso eléctrico que viaja por el axón y libera neurotransmisores en la sinapsis.', src: 'FPM'},
};
// which lobe a sub-area sits in, for colouring the selection
export const PARENT = {motor: 'frontal', pref: 'frontal', broca: 'frontal', somato: 'parietal', dorsal: 'parietal', assoc: 'parietal', aud: 'temporal', wern: 'temporal', ventral: 'temporal', v1: 'occipital'};

// ------------------------------------------------------------------ the tasks
// steps: [ms, region, what happens]; edges: [from, to, ms leave, ms arrive]
const T = (name, verb, steps, edges, extra = {}) => ({name, verb, steps: steps.map(([t, r, txt]) => ({t, r, txt})), edges: edges.map(([a, b, t0, t1]) => ({a, b, t0, t1})), ...extra});
export const TASKS = {
  see: T('VER', 'VER UN BALÓN QUE VIENE', [
    [0, 'eye', 'La luz llega a la retina'],
    [25, 'thal', 'Tálamo: reenvía la imagen'],
    [50, 'v1', 'Occipital: bordes, color, movimiento'],
    [110, 'dorsal', 'Parietal: dónde está y qué tan rápido'],
    [150, 'ventral', 'Temporal: lo reconoce, «¡un balón!»'],
    [230, 'pref', 'Frontal: decide atraparlo'],
  ], [['eye', 'thal', 0, 25], ['thal', 'v1', 25, 50], ['v1', 'dorsal', 50, 110], ['v1', 'ventral', 50, 150], ['dorsal', 'pref', 110, 230], ['ventral', 'pref', 150, 230]]),
  hear: T('OÍR', 'OÍR QUE TE LLAMAN', [
    [0, 'ear', 'La cóclea convierte el sonido en impulsos'],
    [8, 'stem', 'Tronco cerebral: primeros relevos'],
    [15, 'thal', 'Tálamo: filtra y reenvía'],
    [25, 'aud', 'Corteza auditiva: tonos y sílabas'],
    [120, 'wern', 'Wernicke: «¡es mi nombre!»'],
    [250, 'pref', 'Frontal: decides girar la cabeza'],
  ], [['ear', 'stem', 0, 8], ['stem', 'thal', 8, 15], ['thal', 'aud', 15, 25], ['aud', 'wern', 25, 120], ['wern', 'pref', 120, 250]]),
  speak: T('HABLAR', 'RESPONDER «HOLA»', [
    [0, 'wern', 'Wernicke: eliges las palabras'],
    [80, 'broca', 'Broca (frontal): el plan del habla'],
    [160, 'motor', 'Corteza motora: boca, lengua, laringe'],
    [180, 'cereb', 'Cerebelo: coordina y afina'],
    [200, 'stem', 'Tronco: nervios de la lengua y la cara'],
  ], [['wern', 'broca', 0, 80], ['broca', 'motor', 80, 160], ['motor', 'cereb', 160, 180], ['motor', 'stem', 160, 200], ['cereb', 'stem', 180, 200]]),
  move: T('MOVER', 'MOVER LA MANO DERECHA', [
    [0, 'pref', 'Frontal: decides moverte'],
    [60, 'basal', 'Ganglios basales: dan la salida'],
    [100, 'motor', 'Corteza motora izquierda: la orden'],
    [120, 'cereb', 'Cerebelo: corrige la trayectoria'],
    [130, 'stem', 'Tronco: la vía se cruza al otro lado'],
    [145, 'cord', 'Médula espinal'],
    [160, 'hand', 'Los músculos de la mano se contraen'],
  ], [['pref', 'basal', 0, 60], ['basal', 'motor', 60, 100], ['motor', 'cereb', 100, 120], ['motor', 'stem', 100, 130], ['stem', 'cord', 130, 145], ['cord', 'hand', 145, 160]], {grip: 160}),
  remember: T('RECORDAR', '¿DÓNDE DEJÉ LAS LLAVES?', [
    [0, 'pref', 'Frontal: haces la pregunta'],
    [150, 'hipp', 'Hipocampo: busca la huella del recuerdo'],
    [300, 'assoc', 'Corteza: el recuerdo guardado se reactiva'],
    [380, 'v1', 'Occipital: «ves» la escena de memoria'],
    [500, 'pref', 'Frontal: «¡en la cocina!»'],
  ], [['pref', 'hipp', 0, 150], ['hipp', 'assoc', 150, 300], ['assoc', 'v1', 300, 380], ['assoc', 'pref', 300, 500]]),
  balance: T('EQUILIBRIO', 'UN TROPIEZO', [
    [0, 'ear', 'Oído interno: la cabeza se inclina'],
    [10, 'stem', 'Tronco: núcleos del equilibrio'],
    [25, 'cereb', 'Cerebelo: calcula la corrección'],
    [45, 'stem', 'Tronco: reparte la orden'],
    [60, 'cord', 'Médula → piernas y tronco'],
  ], [['ear', 'stem', 0, 10], ['stem', 'cereb', 10, 25], ['cereb', 'stem', 25, 45], ['stem', 'cord', 45, 60]]),
  reflex: T('REFLEJO', 'TOCAR LA LLAMA', [
    [0, 'hand', 'La piel de la mano detecta el calor'],
    [15, 'cord', 'Médula: cierra el reflejo sola'],
    [35, 'hand', 'La mano se retira, sin el cerebro'],
    [50, 'stem', 'El aviso sube por el tronco'],
    [60, 'thal', 'Tálamo'],
    [100, 'somato', 'Parietal: ahora SIENTES que quema'],
  ], [['hand', 'cord', 0, 15], ['cord', 'hand', 15, 35], ['cord', 'stem', 15, 50], ['stem', 'thal', 50, 60], ['thal', 'somato', 60, 100]], {pull: 35}),
  fear: T('SUSTO', 'VER UNA «SERPIENTE»', [
    [0, 'eye', 'La luz llega a los ojos'],
    [25, 'thal', 'Tálamo: manda dos copias'],
    [45, 'amyg', 'Amígdala, vía rápida: ¡peligro!'],
    [60, 'v1', 'Occipital, vía lenta: analiza la forma'],
    [70, 'hypo', 'Hipotálamo: alarma en todo el cuerpo'],
    [100, 'stem', 'Tronco: se acelera el corazón'],
    [260, 'pref', 'Frontal: «era una rama», calma'],
  ], [['eye', 'thal', 0, 25], ['thal', 'amyg', 25, 45], ['thal', 'v1', 25, 60], ['amyg', 'hypo', 45, 70], ['hypo', 'stem', 70, 100], ['v1', 'pref', 60, 260], ['pref', 'amyg', 260, 320]], {fear: 100}),
};
export const TASK_KEYS = Object.keys(TASKS);

const env = (x) => (x < 0 ? 0 : x < 15 ? x / 15 : Math.exp(-(x - 15) / 260));
/** How lit each region is at ms since the task began: {region: 0..1}. */
export function activity(task, ms) {
  const a = {};
  if (!task) return a;
  for (const s of task.steps) a[s.r] = Math.min(1, (a[s.r] || 0) + env(ms - s.t));
  return a;
}
/** Index of the last step reached, −1 before the first. */
export const stepAt = (task, ms) => {
  let k = -1;
  if (task) task.steps.forEach((s, i) => (ms >= s.t ? (k = i) : 0));
  return k;
};
export const taskEnd = (task) => (task ? Math.max(...task.steps.map((s) => s.t), ...task.edges.map((e) => e.t1)) : 0);

// ------------------------------------------------------------------ the neuron
/** The action potential at x ms after threshold, mV. */
export function apShape(x) {
  if (x < 0) return K.Vth;
  if (x < 0.35) {
    const k = x / 0.35;
    return K.Vth + (K.Vpeak - K.Vth) * k * k * (3 - 2 * k);
  }
  if (x < 1.3) {
    const k = (x - 0.35) / 0.95;
    return K.Vpeak + (K.Vahp - K.Vpeak) * k * k * (3 - 2 * k);
  }
  return K.Vrest + (K.Vahp - K.Vrest) * Math.exp(-(x - 1.3) / 2.2);
}
const NS = 24;
export function createNeuron() {
  return {t: 0, V: K.Vrest, spikes: new Float64Array(NS).fill(-1e9), si: 0, lastSpike: -1e9, nSp: 0};
}
const vOf = (my) => (my ? K.vMy : K.vUn);
/** Advance the neuron by dt ms under drive I (0..1). Sub-steps of at most 0.05 ms. */
export function stepNeuron(n, I, dt) {
  const n0 = Math.max(1, Math.ceil(dt / 0.05));
  const h = dt / n0;
  for (let i = 0; i < n0; i++) {
    n.t += h;
    const since = n.t - n.lastSpike;
    if (since < K.refr) {
      n.V = apShape(since);
      continue;
    }
    // a tiny deterministic jitter, so the spike train is not a metronome
    const jit = 1.6 * Math.sin(n.t * 0.37) * Math.sin(n.t * 0.113);
    const Vinf = K.Vrest + K.gain * I + jit;
    n.V += ((Vinf - n.V) / K.tau) * h;
    if (n.V >= K.Vth) {
      n.lastSpike = n.t;
      n.spikes[n.si] = n.t;
      n.si = (n.si + 1) % NS;
      n.nSp++;
      n.V = K.Vth;
    }
  }
}
/** Membrane potential at the axon terminal and at the next neuron, from the spike list. */
export function downstream(n, my) {
  const delay = K.Lax / vOf(my);
  let Vt = K.Vrest;
  let Vp = K.Vrest;
  let xMin = 1e9;
  for (const ts of n.spikes) {
    if (ts < -1e8) continue;
    const x = n.t - ts - delay;
    // the terminal follows the latest spike that has reached it
    if (x >= 0 && x < xMin) xMin = x;
    const y = n.t - ts - delay - K.syn;
    if (y > 0 && y < 40) Vp += K.epsp * (y / 2) * Math.exp(1 - y / 2);
  }
  if (xMin < 30) Vt = apShape(xMin);
  return {Vt, Vp};
}
/** Where each spike is along the axon right now, mm; myelin makes it jump node to node. */
export function spikePositions(n, my) {
  const v = vOf(my);
  const out = [];
  for (const ts of n.spikes) {
    if (ts < -1e8) continue;
    let d = (n.t - ts) * v;
    if (d < 0 || d > K.Lax + 0.6) continue;
    if (my) d = Math.min(K.Lax, Math.round(d / K.node) * K.node);
    out.push(d);
  }
  return out;
}
/** How far the transmitter release has got: for each recent spike, ms since it reached the terminal. */
export function releases(n, my) {
  const delay = K.Lax / vOf(my);
  const out = [];
  for (const ts of n.spikes) {
    if (ts < -1e8) continue;
    const x = n.t - ts - delay;
    if (x >= 0 && x < 3) out.push(x);
  }
  return out;
}
/** Firing rate under drive I, Hz: the refractory spike plus the time to charge from the undershoot to threshold. */
export function rate(I) {
  const Vinf = K.Vrest + K.gain * I;
  if (Vinf <= K.Vth + 0.2) return 0;
  const V0 = apShape(K.refr);
  return 1000 / (K.refr + K.tau * Math.log((Vinf - V0) / (Vinf - K.Vth)));
}
export function neuronPhase(n, I) {
  const x = n.t - n.lastSpike;
  if (x < 0.35) return 'up';
  if (x < 1.3) return 'down';
  if (x < 6) return 'ahp';
  return K.Vrest + K.gain * I > K.Vth ? 'sum' : I > 0.05 ? 'sub' : 'rest';
}
export const conduction = (my) => ({v: vOf(my), delay: K.Lax / vOf(my)});

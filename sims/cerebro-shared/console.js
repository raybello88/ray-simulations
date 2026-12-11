// The brain console, laid out at 1600 x 900: badge and title, the route of the task (each region with its latency),
// the neuron (membrane potential, phase, firing rate, conduction), the controls (eight tasks, stimulus, slow motion),
// the region under the pointer with what the sources say it does, and along the bottom the membrane potential against
// time beside the route's timeline. Callouts with leaders. update(f) redraws every live part from the frame's state.
import {INFO, K, TASK_KEYS, TASKS, taskEnd} from './cerebro.js';

export const C = {ink: '#2a2521', mute: '#958a7c', faint: '#d9cdbb', line: '#eadfcd', panel: 'rgba(252,249,244,.95)', or: '#e3562a', blue: '#3c79a8', gold: '#c99a00'};
export const VIEWS = ['hero', 'side', 'top', 'medial', 'neuron', 'synapse'];
export const VIEW_LABEL = {hero: 'GENERAL', side: 'LATERAL', top: 'ARRIBA', medial: 'MEDIAL', neuron: 'NEURONA', synapse: 'SINAPSIS'};
export const MODES = ['solid', 'glass', 'section'];
export const MODE_LABEL = {solid: 'SÓLIDO', glass: 'CRISTAL', section: 'CORTE'};
export const TOGGLES = ['labels', 'signals', 'orbit'];
export const TOGGLE_LABEL = {labels: 'ETIQUETAS', signals: 'SEÑALES', orbit: 'ÓRBITA'};
const LOG = (min, max) => ({toU: (v) => Math.log(v / min) / Math.log(max / min), fromU: (u) => min * Math.pow(max / min, u)});
export const SLIDERS = {
  stim: {name: 'ESTÍMULO A LA NEURONA', min: 0, max: 100, snap: 1, unit: '%', fmt: (v) => v.toFixed(0)},
  slow: {name: 'CÁMARA LENTA', min: 1, max: 1000, unit: '×', fmt: (v) => Math.round(v).toLocaleString('es-ES'), ...LOG(1, 1000), snapV: (v) => (v < 20 ? Math.round(v) : Math.round(v / 5) * 5)},
};
for (const s of Object.values(SLIDERS)) {
  s.toU = s.toU || ((v) => (v - s.min) / (s.max - s.min));
  s.fromU = s.fromU || ((u) => s.min + u * (s.max - s.min));
  s.snapV = s.snapV || ((v) => (s.snap ? Math.round(v / s.snap) * s.snap : v));
}
const nf = (x, d = 0) => (Number.isFinite(x) ? x.toLocaleString('es-ES', {minimumFractionDigits: d, maximumFractionDigits: d}) : '—');
const SHORT = {eye: 'OJO', thal: 'TÁLAMO', v1: 'C. VISUAL', dorsal: 'PARIETAL', ventral: 'TEMPORAL', pref: 'PREFRONTAL', ear: 'OÍDO', stem: 'TRONCO', aud: 'C. AUDITIVA', wern: 'WERNICKE', broca: 'BROCA', motor: 'C. MOTORA', cereb: 'CEREBELO', basal: 'G. BASALES', cord: 'MÉDULA', hand: 'MANO', hipp: 'HIPOCAMPO', assoc: 'ASOCIACIÓN', somato: 'SOMATOSENS.', amyg: 'AMÍGDALA', hypo: 'HIPOTÁLAMO'};
const LABELS = [
  // key, title, sub, screen offset of the label from its anchor
  ['frontal', 'LÓBULO FRONTAL', 'PLANIFICA · DECIDE · MUEVE', [40, -80]],
  ['parietal', 'LÓBULO PARIETAL', 'TACTO · DÓNDE ESTÁ CADA COSA', [40, -70]],
  ['temporal', 'LÓBULO TEMPORAL', 'OÍDO · LENGUAJE · MEMORIA', [40, 50]],
  ['occipital', 'LÓBULO OCCIPITAL', 'VISIÓN', [-210, -60]],
  ['cereb', 'CEREBELO', 'EQUILIBRIO Y COORDINACIÓN', [-230, 40]],
  ['stem', 'TRONCO CEREBRAL', 'LATIDO · RESPIRACIÓN', [40, 50]],
  ['cord', 'MÉDULA ESPINAL', 'AQUÍ ACORTADA · REFLEJOS', [40, 10]],
  ['hand', 'MANO DERECHA', 'LA MUEVE EL HEMISFERIO IZQUIERDO', [-250, 40]],
  ['neuron', 'UNA NEURONA, AMPLIADA', 'NO A ESCALA', [40, -70]],
  ['sylv', 'CISURA LATERAL', 'SEPARA EL TEMPORAL', [60, 30]],
  ['central', 'SURCO CENTRAL', 'FRONTAL | PARIETAL', [40, -60]],
  ['eye', 'OJOS', 'NERVIO ÓPTICO AL TÁLAMO', [30, 40]],
  ['ear', 'OÍDO INTERNO', 'SONIDO · EQUILIBRIO', [40, 40]],
  ['lhemi', 'HEMISFERIO IZQUIERDO', 'LENGUAJE · MUEVE LA DERECHA', [40, -60]],
  ['rhemi', 'HEMISFERIO DERECHO', 'MUEVE LA IZQUIERDA', [-250, -60]],
  ['fissure', 'CISURA INTERHEMISFÉRICA', 'ENTRE LOS DOS HEMISFERIOS', [40, -90]],
  ['cc', 'CUERPO CALLOSO', 'UNE LOS DOS HEMISFERIOS', [-60, -100]],
  ['thal', 'TÁLAMO', 'EL PORTERO DE LOS SENTIDOS', [50, -60]],
  ['hypo', 'HIPOTÁLAMO', 'EMOCIÓN · HAMBRE · SUEÑO · TEMPERATURA', [-120, 70]],
  ['hipp', 'HIPOCAMPO', 'GUARDA Y TRAE RECUERDOS', [50, 60]],
  ['amyg', 'AMÍGDALA', 'MIEDO', [60, 40]],
  ['basal', 'GANGLIOS BASALES', 'DAN LA SALIDA AL MOVIMIENTO', [50, -80]],
  ['dend', 'DENDRITAS', 'RECIBEN SEÑALES', [-60, -80]],
  ['soma', 'CUERPO (SOMA)', 'NÚCLEO · SUMA LAS ENTRADAS', [-40, -100]],
  ['axon', 'INICIO DEL AXÓN', 'AQUÍ NACE EL IMPULSO', [-20, 70]],
  ['myelin', 'VAINA DE MIELINA', 'AISLANTE: LA SUSTANCIA BLANCA', [-60, -90]],
  ['node', 'NODO DE RANVIER', 'EL IMPULSO SALTA DE NODO EN NODO', [-40, 70]],
  ['term', 'TERMINAL DEL AXÓN', 'LIBERA NEUROTRANSMISORES', [-60, -100]],
  ['next', 'NEURONA SIGUIENTE', '', [30, 30]],
  ['vesic', 'VESÍCULAS', 'BOLSAS DE NEUROTRANSMISOR', [-250, -90]],
  ['nt', 'NEUROTRANSMISORES', 'MENSAJEROS QUÍMICOS', [-120, 90]],
  ['cleft', 'HENDIDURA SINÁPTICA', '≈ 20 nm DE ANCHO', [-60, -130]],
  ['rec', 'RECEPTORES', 'ABREN CANALES EN LA SIGUIENTE', [70, -80]],
  ['post', 'ESPINA DENDRÍTICA', 'DE LA NEURONA SIGUIENTE', [70, 60]],
];

// where each callout sits in each view (offset from its anchor, px)
const OFFV = {
  hero: {frontal: [-253, -43], parietal: [55, -43], occipital: [65, -40], temporal: [97, -36], cereb: [52, 49], stem: [-144, 69], cord: [42, -28], hand: [27, -78], neuron: [-60, -110]},
  heroG: {thal: [-250, -70], hipp: [110, -30], basal: [-60, -110], cc: [-260, -40], cereb: [52, 49], stem: [-144, 69], eye: [-120, 60], hand: [27, -78], neuron: [-60, -110]},
  side: {frontal: [-210, -110], central: [-174, -98], parietal: [37, -95], occipital: [10, -69], sylv: [-219, 41], temporal: [-197, 66], stem: [-116, 60], cereb: [46, 44], eye: [-79, 62]},
  sideG: {cc: [-119, -109], basal: [-240, -61], thal: [92, -63], hipp: [82, 3], amyg: [-242, -55], ear: [-258, 37], stem: [-76, 60], cereb: [46, 44], eye: [-79, 62]},
  top: {lhemi: [-260, -20], rhemi: [60, -20], fissure: [40, -110], frontal: [-250, -40], occipital: [-260, -20]},
  topG: {thal: [60, 40], basal: [-250, -40], cc: [60, -60], hipp: [-250, 40]},
  medial: {cc: [-80, -124], frontal: [52, -82], occipital: [-182, -82], thal: [140, -29], hypo: [87, 31], hipp: [-303, 7], cereb: [-203, 28], stem: [38, 80]},
  neuron: {soma: [-92, -119], dend: [-40, -150], axon: [-29, 70], myelin: [-82, -107], node: [-33, 61], term: [-156, -95], next: [-184, -69]},
  synapse: {term: [-108, -105], vesic: [-236, 69], cleft: [-121, -166], rec: [87, -118], nt: [-121, 125], post: [45, 80]},
};

const CSS = `
#app{font-family:Inter,system-ui,sans-serif;color:${C.ink};-webkit-font-smoothing:antialiased;font-variant-numeric:tabular-nums}
.ui{position:absolute;inset:0;pointer-events:none}
.mo{font-family:'JetBrains Mono',ui-monospace,monospace}
.cp{position:absolute;background:${C.panel};border:1px solid ${C.line};border-radius:6px;box-shadow:0 2px 10px rgba(120,90,50,.08)}
.ph{position:absolute;display:flex;align-items:center;gap:9px;font:700 11px 'JetBrains Mono',monospace;letter-spacing:1.8px}
.ph i{display:block;width:3px;height:13px;background:${C.or}}
.pn{position:absolute;font:500 10px 'JetBrains Mono',monospace;color:${C.mute};letter-spacing:1px}
.sm{font:500 9.6px 'JetBrains Mono',monospace;letter-spacing:1.5px;color:${C.mute};text-transform:uppercase;white-space:nowrap}
.bt{position:absolute;height:25px;padding:0 9px;display:flex;align-items:center;justify-content:center;gap:6px;border:1px solid ${C.faint};border-radius:4px;background:#fffdf9;font:700 9.8px 'JetBrains Mono',monospace;letter-spacing:1.2px;color:${C.ink};white-space:nowrap;box-sizing:border-box}
.bt.on{border-color:${C.or};color:${C.or};background:#fff6f0}
.bt.go{background:${C.or};border-color:${C.or};color:#fff}
.rd{position:absolute;display:flex;justify-content:space-between;align-items:baseline;width:262px}
.rd .v{font:700 14px 'JetBrains Mono',monospace;letter-spacing:-.3px}
.rd .v small{font:500 10px 'JetBrains Mono',monospace;color:${C.mute};margin-left:3px;letter-spacing:.5px}
.call{position:absolute;white-space:nowrap}
.call b{display:inline-flex;align-items:center;gap:6px;font:700 10.6px 'JetBrains Mono',monospace;letter-spacing:1.2px;color:${C.ink};background:rgba(252,249,244,.86);padding:1px 4px 1px 2px;border-radius:2px}
.call b i{display:block;width:6px;height:6px;background:${C.or}}
.call span{display:table;background:rgba(252,249,244,.75);font:500 9px 'JetBrains Mono',monospace;letter-spacing:1.1px;color:#7d7266;margin-top:2px;padding-left:2px}
.cur{position:absolute;left:0;top:0;z-index:50;filter:drop-shadow(0 1px 2px rgba(0,0,0,.3))}
.ring{position:absolute;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;border:1.5px solid ${C.or};opacity:0;z-index:49}
.sl{position:absolute;height:3px;background:${C.line};border-radius:2px}
.sl b{position:absolute;left:0;top:0;height:3px;background:${C.or};border-radius:2px}
.sl i{position:absolute;top:-6px;width:13px;height:13px;margin-left:-7px;border-radius:50%;background:#fffdf9;border:2px solid ${C.or};box-sizing:border-box}
.note{position:absolute;left:350px;width:900px;top:650px;text-align:center;font:500 14px/1.35 Inter,sans-serif;color:${C.ink};transition:opacity .4s}
.note span{background:rgba(252,249,244,.82);padding:2px 8px;border-radius:3px;box-decoration-break:clone;-webkit-box-decoration-break:clone}
.bar{position:absolute;height:10px;border-radius:2px}
.st{position:absolute;left:44px;width:262px;height:31px}
.st .a{position:absolute;left:0;top:1px;width:44px;text-align:right;font:700 11px 'JetBrains Mono',monospace;color:${C.mute}}
.st .b{position:absolute;left:54px;top:0;font:700 10.6px 'JetBrains Mono',monospace;letter-spacing:1px;color:${C.ink}}
.st .c{position:absolute;left:54px;top:15px;width:208px;font:500 10.4px/1.2 Inter,sans-serif;color:#7d7266;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.st .d{position:absolute;left:48px;top:4px;width:2px;height:24px;background:${C.line}}
.st.on .a,.st.on .b{color:${C.or}}
.st.on .d{background:${C.or}}
.st.now{background:#fff3ea;border-radius:3px}
`;
const el = (h) => {
  const d = document.createElement('div');
  d.innerHTML = h.trim();
  return d.firstElementChild;
};

export function createConsole(app) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const ui = el(`<div class="ui"></div>`);
  app.appendChild(ui);
  const add = (h) => {
    const n = el(h);
    ui.appendChild(n);
    return n;
  };
  const panel = (x, y, w, h, title, n) => {
    add(`<div class="cp" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px"></div>`);
    add(`<div class="ph" style="left:${x + 14}px;top:${y + 13}px"><i></i>${title}</div>`);
    add(`<div class="pn" style="right:${1600 - x - w + 14}px;top:${y + 15}px">${n}</div>`);
  };
  const btn = {};
  const spots = {};
  const button = (key, label, x, y, w, cls = '') => {
    const b = add(`<div class="bt ${cls}" style="left:${x}px;top:${y}px;width:${w}px">${label}</div>`);
    btn[key] = b;
    spots[key] = [x + w / 2, y + 12];
    return b;
  };

  // ------------------------------------------------------------ header
  add(`<div style="position:absolute;left:0;top:0;width:160px;height:89px;background:${C.or}"></div>`);
  const logo = add(`<svg style="position:absolute;left:40px;top:8px" width="80" height="74" viewBox="-40 -37 80 74"></svg>`);
  add(`<div class="sm" style="position:absolute;left:182px;top:22px;letter-spacing:2.4px">ANATOMÍA DE UN ÓRGANO</div>`);
  add(`<div style="position:absolute;left:181px;top:37px;font-size:33px;font-weight:700;letter-spacing:-.6px;line-height:1">Cómo funciona el cerebro humano <span style="color:${C.or};font-weight:400">/</span></div>`);
  add(`<div class="mo" style="position:absolute;left:182px;top:77px;font-size:11.4px;letter-spacing:2.2px;color:#6d6357">ENCÉFALO ADULTO · ${nf(K.mass[0])}–${nf(K.mass[1])} g · ~100.000 MILLONES DE NEURONAS · TIEMPOS TÍPICOS</div>`);
  add(`<div class="sm" style="position:absolute;left:960px;top:49px;letter-spacing:2.6px;font-size:10px">DESDE EL ESTÍMULO</div>`);
  add(`<div class="mo" style="position:absolute;left:1130px;top:47px;color:${C.or};font-size:12px;letter-spacing:-1px">//////</div>`);
  const hdrT = add(`<div style="position:absolute;left:1216px;top:34px;color:${C.or};font-size:39px;font-weight:700;letter-spacing:-.8px;line-height:1;width:260px;text-align:right"></div>`);
  add(`<div style="position:absolute;left:1494px;top:33px;width:1px;height:44px;background:${C.faint}"></div>`);
  add(`<div class="sm" style="position:absolute;left:1510px;top:34px;line-height:14px;letter-spacing:2.2px">TIEMPO<br>DEL<br>CEREBRO ms</div>`);

  // ------------------------------------------------------------ 01 the route
  panel(28, 112, 290, 330, 'LA RUTA', '01');
  const rTitle = add(`<div class="mo" style="position:absolute;left:44px;top:140px;width:262px;font-size:14px;font-weight:700;letter-spacing:.2px;line-height:17px;white-space:normal"></div>`);
  const steps = [];
  for (let i = 0; i < 7; i++) {
    const n = add(`<div class="st" style="top:${176 + i * 37}px"><div class="a"></div><div class="d"></div><div class="b"></div><div class="c"></div></div>`);
    steps.push(n);
  }
  const rIdle = add(`<div class="sm" style="position:absolute;left:44px;top:190px;width:262px;white-space:normal;line-height:16px;font-size:10.4px">ELIGE UNA TAREA EN EL MANDO (03): VERÁS QUÉ REGIONES SE ENCIENDEN, EN QUÉ ORDEN Y CUÁNTOS MILISEGUNDOS TARDA CADA UNA.</div>`);

  // ------------------------------------------------------------ 02 the neuron
  panel(28, 454, 290, 270, 'LA NEURONA', '02');
  const nBig = add(`<div class="mo" style="position:absolute;left:44px;top:484px;font-size:32px;font-weight:700;letter-spacing:-1.2px"></div>`);
  const nPh = add(`<div class="mo" style="position:absolute;left:44px;top:524px;font-size:13px;font-weight:700;letter-spacing:.3px"></div>`);
  const nSub = add(`<div class="sm" style="position:absolute;left:44px;top:542px;white-space:normal;width:262px;line-height:13px;font-size:9.4px"></div>`);
  const nRows = {};
  [['hz', 'IMPULSOS POR SEGUNDO'], ['v', 'VELOCIDAD EN EL AXÓN'], ['dl', 'TARDA EN 10 mm DE AXÓN']].forEach(([k, n], i) => {
    const y = 590 + i * 29;
    const r = add(`<div class="rd" style="left:44px;top:${y}px"><span class="sm">${n}</span><span class="v"></span></div>`);
    nRows[k] = r.lastElementChild;
    add(`<div style="position:absolute;left:44px;top:${y - 8}px;width:262px;height:1px;background:${C.line}"></div>`);
  });

  // ------------------------------------------------------------ 03 controls
  panel(1282, 112, 290, 250, 'MANDO · TAREAS', '03');
  TASK_KEYS.forEach((k, i) => button(k, TASKS[k].name, 1296 + (i % 2) * 134, 146 + Math.floor(i / 2) * 30, 128));
  // the myelin switch sits in panel 02 but comes after the tasks, so the touch dock lists the tasks first
  button('my', 'MIELINA · SÍ', 44, 683, 258);
  const sliders = {};
  Object.entries(SLIDERS).forEach(([k, s], i) => {
    const y = 272 + i * 42;
    add(`<div class="sm" style="position:absolute;left:1296px;top:${y}px;color:${C.ink};font-weight:700">${s.name}</div>`);
    const val = add(`<div class="mo" style="position:absolute;right:${1600 - 1558}px;top:${y - 2}px;font-size:12px;font-weight:700"></div>`);
    const tr = add(`<div class="sl" style="left:1298px;top:${y + 19}px;width:258px"><b></b><i></i></div>`);
    sliders[k] = {...s, x: 1298, w: 258, y: y + 20, val, fill: tr.firstElementChild, knob: tr.lastElementChild};
    spots[k] = [1298, y + 20];
  });

  // ------------------------------------------------------------ 04 the region
  panel(1282, 374, 290, 350, 'LA REGIÓN', '04');
  const gName = add(`<div class="mo" style="position:absolute;left:1296px;top:402px;width:262px;font-size:15px;font-weight:700;letter-spacing:.2px;color:${C.or}"></div>`);
  const gWhere = add(`<div class="sm" style="position:absolute;left:1296px;top:422px"></div>`);
  const gText = add(`<div style="position:absolute;left:1296px;top:442px;width:262px;font:500 12.6px/1.42 Inter,sans-serif;color:${C.ink}"></div>`);
  const gSrc = add(`<div class="sm" style="position:absolute;left:1296px;top:566px;font-size:9px"></div>`);
  const gRows = {};
  [['mass', 'PESO'], ['neu', 'NEURONAS'], ['hr', 'LATIDO · TRONCO'], ['br', 'RESPIRACIÓN · TRONCO']].forEach(([k, n], i) => {
    const y = 600 + i * 29;
    const r = add(`<div class="rd" style="left:1296px;top:${y}px"><span class="sm">${n}</span><span class="v"></span></div>`);
    gRows[k] = r.lastElementChild;
    add(`<div style="position:absolute;left:1296px;top:${y - 8}px;width:262px;height:1px;background:${C.line}"></div>`);
  });
  gRows.mass.innerHTML = `${nf(K.mass[0])}–${nf(K.mass[1])}<small>g</small>`;
  gRows.neu.innerHTML = `~100.000<small>MILLONES</small>`;

  // ------------------------------------------------------------ views and display
  const BX0 = 342;
  let bx = BX0;
  const bw = {hero: 70, side: 66, top: 60, medial: 60, neuron: 70, synapse: 76, solid: 62, glass: 70, section: 58, labels: 82, signals: 70, orbit: 62};
  for (const v of VIEWS) {
    button(v, VIEW_LABEL[v], bx, 724, bw[v]);
    bx += bw[v] + 5;
  }
  bx += 10;
  const MX = bx;
  for (const m of MODES) {
    button(m, MODE_LABEL[m], bx, 724, bw[m]);
    bx += bw[m] + 5;
  }
  bx += 10;
  for (const t of TOGGLES) {
    button(t, TOGGLE_LABEL[t], bx, 724, bw[t]);
    bx += bw[t] + 5;
  }
  add(`<div class="sm" style="position:absolute;left:${BX0}px;top:706px">VISTAS · 1–6 · CLIC EN UNA PARTE PARA VERLA EN 04</div>`);
  add(`<div class="sm" style="position:absolute;left:${MX}px;top:706px">MODO · S X C</div>`);
  const note = add(`<div class="note"><span></span></div>`);

  // ------------------------------------------------------------ 05 the charts
  panel(28, 762, 1544, 120, 'EL IMPULSO · POTENCIAL DE MEMBRANA, ÚLTIMOS 30 ms    ·    LA RUTA EN EL TIEMPO', '05');
  const CV = {x: 196, y: 786, w: 560, h: 88};
  const cvA = add(`<canvas style="position:absolute;left:${CV.x}px;top:${CV.y}px;width:${CV.w}px;height:${CV.h}px"></canvas>`);
  const ctxA = cvA.getContext('2d');
  add(`<div class="mo" style="position:absolute;left:46px;top:792px;font-size:10px;line-height:17px;font-weight:700"><span style="color:${C.or}">━ CUERPO</span><br><span style="color:${C.ink}">━ TERMINAL</span><br><span style="color:${C.blue}">━ SIGUIENTE</span><br><span style="color:${C.mute};font-weight:500">┄ UMBRAL −55 mV</span></div>`);
  const CR = {x: 900, y: 786, w: 550, h: 88};
  const cvB = add(`<canvas style="position:absolute;left:${CR.x}px;top:${CR.y}px;width:${CR.w}px;height:${CR.h}px"></canvas>`);
  const ctxB = cvB.getContext('2d');
  add(`<div class="mo" style="position:absolute;left:778px;top:792px;font-size:10px;line-height:17px;font-weight:700"><span style="color:${C.or}">▮ REGIÓN</span><br><span style="color:${C.mute};font-weight:500">ACTIVA</span><br><span style="color:${C.ink}">│ AHORA</span><br><span style="color:${C.mute};font-weight:500">ms →</span></div>`);
  const chartR = add(`<div class="sm" style="position:absolute;left:1462px;top:790px;line-height:15px"></div>`);

  // ------------------------------------------------------------ callouts, cursor
  const lead = add(`<svg style="position:absolute;left:0;top:0" width="1600" height="900"></svg>`);
  const calls = LABELS.map(([k, t, s, off]) => {
    const n = add(`<div class="call"><b><i></i>${t}</b>${s ? `<span>${s}</span>` : ''}</div>`);
    return {k, n, off};
  });
  const cursor = add(`<svg class="cur" width="22" height="26" viewBox="0 0 22 26"><path d="M2 2 L2 21 L7 16.5 L10.5 24 L14 22.5 L10.6 15.2 L17 15 Z" fill="#fff" stroke="${C.ink}" stroke-width="1.6" stroke-linejoin="round"/></svg>`);
  const ring = add(`<div class="ring"></div>`);

  // ------------------------------------------------------------ update
  const PHASE = {
    rest: ['EN REPOSO', 'Sin estímulo: −70 mV. La bomba de sodio y potasio mantiene el interior negativo.'],
    sub: ['BAJO EL UMBRAL', 'Las entradas suman, pero no llegan a −55 mV: no sale ningún impulso.'],
    sum: ['SUMANDO ENTRADAS', 'El potencial sube hacia el umbral de −55 mV: cuanto más estímulo, más rápido llega.'],
    up: ['DESPOLARIZACIÓN', 'Se abren los canales de sodio: el interior pasa a +35 mV en un tercio de milisegundo.'],
    down: ['REPOLARIZACIÓN', 'Sale potasio: el potencial vuelve a bajar. Mientras tanto no puede disparar otra vez.'],
    ahp: ['HIPERPOLARIZACIÓN', 'Baja hasta −78 mV y se recupera: un descanso que separa un impulso del siguiente.'],
  };
  let noteKey = '';
  let selKey = '';
  let taskKey = '?';
  const update = (f) => {
    const r = f.r;
    hdrT.textContent = f.task ? nf(Math.min(f.taskMs, 9999), 0) : '—';
    // logo: a neuron that flashes with the soma
    const g = Math.max(0, Math.min(1, (r.V - K.Vrest) / (K.Vpeak - K.Vrest)));
    logo.innerHTML = `<g fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"><path d="M-8 0 L-30 -18 M-8 0 L-32 4 M-8 0 L-24 22 M-24 -12 L-34 -26 M-20 16 L-34 18"/><path d="M8 0 L34 0 M28 0 L36 -8 M28 0 L36 8"/></g><circle r="10" fill="${g > 0.2 ? '#fff' : 'none'}" stroke="#fff" stroke-width="2.4"/>${[14, 19, 24].map((x) => `<rect x="${x - 2}" y="-3.6" width="4" height="7.2" rx="1.5" fill="#fff"/>`).join('')}`;
    // 01 the route
    const T = f.task;
    if (f.taskKey !== taskKey) {
      taskKey = f.taskKey;
      rIdle.style.display = T ? 'none' : 'block';
      rTitle.textContent = T ? T.verb : 'NINGUNA TAREA';
      steps.forEach((n, i) => {
        const s = T && T.steps[i];
        n.style.display = s ? 'block' : 'none';
        if (!s) return;
        n.querySelector('.a').textContent = `${s.t}`;
        n.querySelector('.b').textContent = INFO[s.r].name;
        n.querySelector('.c').textContent = s.txt;
      });
    }
    if (T)
      steps.forEach((n, i) => {
        const s = T.steps[i];
        if (!s) return;
        n.classList.toggle('on', f.taskMs >= s.t);
        n.classList.toggle('now', i === f.stepIdx);
      });
    // 02 the neuron
    nBig.innerHTML = `${r.V >= 0 ? '+' : '−'}${nf(Math.abs(r.V), 0)} <span style="font-size:15px;color:${C.mute};font-weight:500">mV</span>`;
    nBig.style.color = r.phase === 'up' || r.phase === 'down' ? C.or : C.ink;
    const [pt, ps] = PHASE[r.phase];
    nPh.textContent = pt;
    nPh.style.color = r.phase === 'up' || r.phase === 'down' ? C.or : C.ink;
    nSub.textContent = ps;
    nRows.hz.innerHTML = `${nf(r.hz, 0)}<small>Hz</small>`;
    nRows.v.innerHTML = `${nf(r.v, 0)}<small>m/s · ${nf(r.v * 3.6, 0)} km/h</small>`;
    nRows.dl.innerHTML = `${nf(r.delay, r.delay < 1 ? 2 : 0)}<small>ms</small>`;
    btn.my.textContent = f.my ? 'MIELINA · SÍ (SALTA DE NODO EN NODO)' : 'MIELINA · NO (30 VECES MÁS LENTO)';
    btn.my.classList.toggle('on', !f.my);
    // 03
    for (const k of TASK_KEYS) btn[k].classList.toggle('on', f.taskKey === k && f.taskMs < taskEnd(TASKS[k]) + 400);
    for (const [k, s] of Object.entries(sliders)) {
      const v = f.sl[k];
      const kx = s.toU(v);
      s.fill.style.width = `${kx * s.w}px`;
      s.knob.style.left = `${kx * s.w}px`;
      s.val.textContent = `${s.fmt(v)} ${s.unit}`;
    }
    // 04 the region
    if (f.sel !== selKey) {
      selKey = f.sel;
      const I = INFO[f.sel] || INFO.neuron;
      gName.textContent = I.name;
      gWhere.textContent = I.where;
      gText.textContent = I.text;
      gSrc.textContent = `FUENTE · ${I.src}`;
    }
    gRows.hr.innerHTML = `${nf(r.hr, 0)}<small>LATIDOS/min</small>`;
    gRows.br.innerHTML = `${nf(K.br, 0)}<small>/min</small>`;
    for (const v of VIEWS) btn[v].classList.toggle('on', f.view === v);
    for (const m of MODES) btn[m].classList.toggle('on', f.mode === m);
    for (const t of TOGGLES) btn[t].classList.toggle('on', !!f.toggles[t]);
    if (f.view !== noteKey) {
      noteKey = f.view;
      note.firstElementChild.textContent = f.notes[f.view];
    }
    note.style.opacity = f.labels > 0.5 ? 1 : f.labels;
    // 05
    if (!f.skipChart) {
      drawV(f.vh);
      drawRoute(T, f.taskMs);
    }
    chartR.innerHTML = `CÁMARA<br>LENTA<br>×${nf(f.sl.slow, 0)}<br>1 s = ${nf(1000 / f.sl.slow, f.sl.slow > 100 ? 1 : 0)} ms`;
    // callouts
    let svg = '';
    const la = f.labels;
    const ov = (f.mode === 'glass' && OFFV[f.view + 'G']) || OFFV[f.view] || {};
    for (const c of calls) {
      const p = f.proj[c.k];
      const off = ov[c.k] || c.off;
      const show = la > 0.01 && p && p[0] > 335 && p[0] < 1265 && p[1] > 100 && p[1] < 690;
      if (!show) {
        c.n.style.display = 'none';
        continue;
      }
      const lx = Math.min(1080, Math.max(345, p[0] + off[0]));
      const ly = Math.min(620, Math.max(110, p[1] + off[1]));
      c.n.style.display = 'block';
      c.n.style.left = `${lx}px`;
      c.n.style.top = `${ly}px`;
      c.n.style.opacity = la;
      const ex = lx + 4;
      const ey = ly + (off[1] < 0 ? 30 : 0);
      svg += `<line x1="${p[0].toFixed(1)}" y1="${p[1].toFixed(1)}" x2="${ex}" y2="${ey}" stroke="${C.ink}" stroke-width="1" opacity="${(0.7 * la).toFixed(2)}"/><circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="2.6" fill="${C.or}" opacity="${la.toFixed(2)}"/>`;
    }
    // where the blown-up neuron lives: a dashed line from its region
    const a = f.link && f.link[0];
    const b = f.link && f.link[1];
    if (a && b && la > 0.01) svg += `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" stroke="${C.or}" stroke-width="1.2" stroke-dasharray="4 4" opacity="${(0.75 * la).toFixed(2)}"/>`;
    lead.innerHTML = svg;
    const cu = f.cursor;
    cursor.style.transform = `translate(${cu.x - 2}px, ${cu.y - 2}px) scale(${cu.press ? 0.88 : 1})`;
    cursor.style.display = cu.x < 0 ? 'none' : 'block';
    ring.style.left = `${cu.ringX}px`;
    ring.style.top = `${cu.ringY}px`;
    ring.style.opacity = cu.ring;
    ring.style.transform = `scale(${1.6 - cu.ring * 0.6})`;
  };

  const res = {};
  const fitCanvas = (c, w, h, key) => {
    const pr = Math.min(2, devicePixelRatio || 1);
    if (res[key] !== pr) {
      res[key] = pr;
      c.width = w * pr;
      c.height = h * pr;
    }
    return pr;
  };
  // membrane potential: −90..+45 mV up, the last 30 ms across
  const drawV = (vh) => {
    const pr = fitCanvas(cvA, CV.w, CV.h, 'a');
    const g = ctxA;
    g.setTransform(pr, 0, 0, pr, 0, 0);
    g.clearRect(0, 0, CV.w, CV.h);
    const H = CV.h;
    const Y = (v) => H - 3 - ((v + 90) / 135) * (H - 8);
    g.font = "8.5px 'JetBrains Mono'";
    for (const v of [-70, 0, 35]) {
      g.strokeStyle = C.line;
      g.beginPath();
      g.moveTo(0, Y(v) + 0.5);
      g.lineTo(CV.w, Y(v) + 0.5);
      g.stroke();
      g.fillStyle = C.mute;
      g.fillText(`${v > 0 ? '+' : ''}${v}`, 2, Y(v) - 2);
    }
    g.setLineDash([3, 3]);
    g.strokeStyle = C.mute;
    g.beginPath();
    g.moveTo(0, Y(K.Vth) + 0.5);
    g.lineTo(CV.w, Y(K.Vth) + 0.5);
    g.stroke();
    g.setLineDash([]);
    for (let i = 0; i <= 30; i += 5) {
      const x = CV.w - (i / 30) * CV.w;
      g.fillStyle = C.mute;
      if (i) g.fillText(`−${i}`, x + 2, H - 4);
    }
    const n = vh.n;
    const at = (j) => (vh.i - n + j + vh.cap) % vh.cap;
    for (const [arr, col, w] of [[vh.p, C.blue, 1.4], [vh.t, C.ink, 1.4], [vh.s, C.or, 2]]) {
      g.strokeStyle = col;
      g.lineWidth = w;
      g.beginPath();
      for (let j = 0; j < n; j++) {
        const x = CV.w - ((n - 1 - j) / (vh.cap - 1)) * CV.w;
        const y = Y(arr[at(j)]);
        if (j) g.lineTo(x, y);
        else g.moveTo(x, y);
      }
      g.stroke();
    }
    g.lineWidth = 1;
  };
  // the route: one row per region, lit from its latency, the playhead at now
  const drawRoute = (T, ms) => {
    const pr = fitCanvas(cvB, CR.w, CR.h, 'b');
    const g = ctxB;
    g.setTransform(pr, 0, 0, pr, 0, 0);
    g.clearRect(0, 0, CR.w, CR.h);
    g.font = "8.5px 'JetBrains Mono'";
    if (!T) {
      g.fillStyle = C.mute;
      g.fillText('SIN TAREA · ELIGE UNA EN 03', 8, 46);
      return;
    }
    const rows = [];
    for (const s of T.steps) if (!rows.includes(s.r)) rows.push(s.r);
    const span = Math.max(400, Math.ceil((taskEnd(T) + 150) / 100) * 100);
    const X0 = 80;
    const X = (t) => X0 + (t / span) * (CR.w - X0 - 4);
    const rh = Math.min(14, (CR.h - 12) / rows.length);
    for (let t = 0; t <= span; t += 100) {
      g.strokeStyle = C.line;
      g.beginPath();
      g.moveTo(X(t) + 0.5, 0);
      g.lineTo(X(t) + 0.5, CR.h - 10);
      g.stroke();
      g.fillStyle = C.mute;
      g.fillText(`${t}`, X(t) + 2, CR.h - 1);
    }
    rows.forEach((k, i) => {
      const y = 2 + i * rh;
      g.fillStyle = C.ink;
      g.fillText(SHORT[k] || k, 0, y + rh * 0.7);
      for (const s of T.steps) {
        if (s.r !== k) continue;
        const t1 = Math.min(ms, span);
        if (t1 <= s.t) continue;
        const w = X(Math.min(t1, s.t + 260)) - X(s.t);
        const grd = g.createLinearGradient(X(s.t), 0, X(s.t + 260), 0);
        grd.addColorStop(0, 'rgba(227,86,42,.95)');
        grd.addColorStop(1, 'rgba(227,86,42,.08)');
        g.fillStyle = grd;
        g.fillRect(X(s.t), y + 1, w, rh - 3);
      }
    });
    if (ms <= span) {
      g.strokeStyle = C.ink;
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(X(ms), 0);
      g.lineTo(X(ms), CR.h - 10);
      g.stroke();
      g.lineWidth = 1;
    }
  };
  return {root: ui, btn, spots, sliders, update};
}

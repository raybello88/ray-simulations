// The ceiling-fan console, laid out at 1600 x 900: badge and title, the motor (speed, slip, voltage, torque), the air
// (flow, air speed, direction, felt cooling), the controls (pull chain, reverse, pitch, slow motion), the live readings,
// the views and display toggles, and along the bottom the motor's torque-speed curves against the air's (the speed
// settles where they cross) beside the speed record. A one-line note for the view and callouts with leaders.
// update(f) redraws every live part from the frame's state; every number comes from ventilador.js.
import {K, kOf, SPEED_NAME} from './ventilador.js';

export const C = {ink: '#2a2521', mute: '#958a7c', faint: '#d9cdbb', line: '#eadfcd', panel: 'rgba(252,249,244,.95)', or: '#e3562a', blue: '#3c79a8'};
export const VIEWS = ['hero', 'room', 'motor', 'switch', 'blade', 'below'];
export const VIEW_LABEL = {hero: 'GENERAL', room: 'AIRE', motor: 'MOTOR', switch: 'MANDOS', blade: 'ASPA', below: 'DESDE ABAJO'};
export const MODES = ['section', 'glass', 'solid'];
export const MODE_LABEL = {section: 'CORTE', glass: 'CRISTAL', solid: 'SÓLIDO'};
export const TOGGLES = ['labels', 'air', 'orbit'];
export const TOGGLE_LABEL = {labels: 'ETIQUETAS', air: 'FLUJO', orbit: 'ÓRBITA'};
export const SLIDERS = {
  pitch: {name: 'INCLINACIÓN DEL ASPA', min: 8, max: 18, snap: 0.5, unit: '°', fmt: (v) => v.toFixed(1).replace('.', ',')},
  slow: {name: 'CÁMARA LENTA', min: 1, max: 30, snap: 1, unit: '×', fmt: (v) => v.toFixed(0)},
};
const nf = (x, d = 0) => (Number.isFinite(x) ? x.toLocaleString('es-ES', {minimumFractionDigits: d, maximumFractionDigits: d}) : '—');
const LABELS = [
  // key, title, sub, screen offset of the label from its anchor
  ['ceil', 'TECHO', `A ${nf(K.height, 1)} m DEL PISO`, [-260, -60]],
  ['canopy', 'FLORÓN', 'TAPA EL SOPORTE Y LOS EMPALMES', [60, -50]],
  ['rod', 'TUBO BAJANTE Y RÓTULA', 'EL VENTILADOR SE CENTRA SOLO', [-290, -10]],
  ['wires', 'CABLES', 'FASE · NEUTRO · TIERRA', [-260, -40]],
  ['housing', 'CARCASA SUPERIOR', 'QUIETA, CUBRE EL MOTOR', [80, -60]],
  ['stator', 'ESTATOR', `QUIETO · ${K.poles} POLOS`, [-260, -70]],
  ['coil', 'BOBINAS DE COBRE', 'EL CAMPO GIRA EN ELLAS', [60, -110]],
  ['rotor', 'ROTOR EXTERIOR', 'TAMBOR QUE GIRA', [90, 40]],
  ['gap', 'JAULA DE ALUMINIO', 'ENTREHIERRO DE 1 mm', [-250, 70]],
  ['bearing', 'RODAMIENTOS', 'DOS, SOBRE EL EJE FIJO', [-250, -90]],
  ['shaft', 'EJE HUECO FIJO', 'POR DENTRO PASAN LOS CABLES', [-250, 60]],
  ['iron', 'BRAZO DEL ASPA', 'ATORNILLADO AL ROTOR', [70, 60]],
  ['blade', 'ASPA', `${K.blades} ASPAS · ${nf(K.sweep * 100, 0)} cm DE DIÁMETRO`, [60, 60]],
  ['switch', 'CAJA DE INTERRUPTORES', 'CONDENSADOR, CADENA, REVERSA', [70, 50]],
  ['chain', 'CADENA', 'APAGADO › ALTA › MEDIA › BAJA', [60, 20]],
  ['cap', 'CONDENSADOR', 'DESFASA UN BOBINADO · VELOCIDADES', [-270, -70]],
  ['chainsw', 'INTERRUPTOR DE CADENA', '4 POSICIONES', [60, -90]],
  ['rev', 'INTERRUPTOR DE REVERSA', 'VERANO / INVIERNO', [70, 10]],
  ['air', 'CORRIENTE DE AIRE', 'BAJA EN COLUMNA BAJO LAS ASPAS', [80, -20]],
  ['floor', 'EL AIRE SE ABRE', 'POR EL PISO Y SUBE POR LAS PAREDES', [-300, -110]],
];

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
.rd .v{font:700 15px 'JetBrains Mono',monospace;letter-spacing:-.3px}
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
.seq{position:absolute;display:flex;gap:4px;font:700 9px 'JetBrains Mono',monospace;letter-spacing:1px;color:${C.mute}}
.seq span{padding:3px 5px;border:1px solid ${C.line};border-radius:3px}
.seq span.on{color:#fff;background:${C.or};border-color:${C.or}}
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
  const logo = add(`<svg style="position:absolute;left:44px;top:8px" width="72" height="74" viewBox="-36 -37 72 74"></svg>`);
  add(`<div class="sm" style="position:absolute;left:182px;top:22px;letter-spacing:2.4px">ANATOMÍA DE UNA MÁQUINA</div>`);
  add(`<div style="position:absolute;left:181px;top:37px;font-size:33px;font-weight:700;letter-spacing:-.6px;line-height:1">Cómo funciona un ventilador de techo <span style="color:${C.or};font-weight:400">/</span></div>`);
  add(`<div class="mo" style="position:absolute;left:182px;top:77px;font-size:11.4px;letter-spacing:2.2px;color:#6d6357">HUNTER · 5 ASPAS · ${nf(K.cfmHigh, 0)} CFM · ${nf(K.sweep * 100, 0)} cm · MOTOR PSC 120 V · SIN LUZ · VALORES TÍPICOS</div>`);
  add(`<div class="sm" style="position:absolute;left:1000px;top:49px;letter-spacing:2.6px;font-size:10px">AIRE QUE MUEVE</div>`);
  add(`<div class="mo" style="position:absolute;left:1150px;top:47px;color:${C.or};font-size:12px;letter-spacing:-1px">//////</div>`);
  const hdrQ = add(`<div style="position:absolute;left:1236px;top:34px;color:${C.or};font-size:39px;font-weight:700;letter-spacing:-.8px;line-height:1;width:240px;text-align:right"></div>`);
  add(`<div style="position:absolute;left:1494px;top:33px;width:1px;height:44px;background:${C.faint}"></div>`);
  add(`<div class="sm" style="position:absolute;left:1510px;top:34px;line-height:14px;letter-spacing:2.2px">CAUDAL<br>AHORA<br>CFM</div>`);

  // ------------------------------------------------------------ 01 the motor
  panel(28, 112, 290, 300, 'EL MOTOR', '01');
  const mBig = add(`<div class="mo" style="position:absolute;left:44px;top:144px;font-size:34px;font-weight:700;letter-spacing:-1.2px"></div>`);
  const mSub = add(`<div class="sm" style="position:absolute;left:46px;top:186px"></div>`);
  add(`<div class="mo" style="position:absolute;left:44px;top:206px;font-size:9.6px;line-height:14px;color:#5d544a">PAR Tm = T0·(1 − n/${nf(K.rpmSync, 0)}) · T0 ∝ V²</div>`);
  const term = (y, name, col, max) => {
    add(`<div class="sm" style="position:absolute;left:44px;top:${y}px;color:${C.ink};font-weight:700">${name}</div>`);
    const v = add(`<div class="mo" style="position:absolute;right:${1600 - 302}px;top:${y - 2}px;font-size:12px;font-weight:700"></div>`);
    add(`<div class="bar" style="left:44px;top:${y + 18}px;width:258px;background:${C.line}"></div>`);
    const b = add(`<div class="bar" style="left:44px;top:${y + 18}px;background:${col}"></div>`);
    return {v, b, max};
  };
  const tV = term(228, 'VOLTAJE EN EL MOTOR', C.blue, 120);
  const tT = term(266, 'PAR MOTOR · AIRE', C.or, 2.2);
  const tTa = add(`<div class="bar" style="left:44px;top:288px;height:3px;background:${C.ink}"></div>`);
  const verdict = add(`<div class="mo" style="position:absolute;left:44px;top:306px;font-size:15px;font-weight:700;letter-spacing:.2px"></div>`);
  const vSub = add(`<div class="sm" style="position:absolute;left:44px;top:326px;white-space:normal;width:262px;line-height:14px"></div>`);
  add(`<div class="sm" style="position:absolute;left:44px;top:378px">DESLIZAMIENTO</div>`);
  const slipV = add(`<div class="mo" style="position:absolute;right:${1600 - 302}px;top:374px;font-size:15px;font-weight:700"></div>`);
  add(`<div class="bar" style="left:44px;top:396px;width:258px;background:${C.line}"></div>`);
  const slipBar = add(`<div class="bar" style="left:44px;top:396px;background:${C.or}"></div>`);

  // ------------------------------------------------------------ 02 the air
  panel(28, 424, 290, 300, 'EL AIRE', '02');
  const feed = (y, name, sub, col) => {
    add(`<div class="sm" style="position:absolute;left:44px;top:${y}px;color:${C.ink};font-weight:700">${name}</div>`);
    add(`<div class="sm" style="position:absolute;left:44px;top:${y + 14}px">${sub}</div>`);
    const v = add(`<div class="mo" style="position:absolute;right:${1600 - 302}px;top:${y + 2}px;font-size:18px;font-weight:700;letter-spacing:-.5px"></div>`);
    add(`<div class="bar" style="left:44px;top:${y + 34}px;width:258px;background:${C.line}"></div>`);
    const b = add(`<div class="bar" style="left:44px;top:${y + 34}px;background:${col}"></div>`);
    return {v, b};
  };
  const fQ = feed(458, 'CAUDAL', 'CFM · PIES³ POR MINUTO', C.blue);
  const fV = feed(512, 'VELOCIDAD DEL AIRE', 'm/s · CAUDAL ÷ ÁREA', C.or);
  const pRows = {};
  [['dir', 'DIRECCIÓN'], ['q', 'CAUDAL'], ['cool', 'SE SIENTE'], ['tip', 'PUNTA DEL ASPA']].forEach(([k, n], i) => {
    const y = 572 + i * 30;
    const r = add(`<div class="rd" style="left:44px;top:${y}px"><span class="sm">${n}</span><span class="v"></span></div>`);
    pRows[k] = r.lastElementChild;
    add(`<div style="position:absolute;left:44px;top:${y - 8}px;width:262px;height:1px;background:${C.line}"></div>`);
  });
  const vane = add(`<svg style="position:absolute;left:44px;top:690px" width="262" height="22" viewBox="0 0 262 22"></svg>`);

  // ------------------------------------------------------------ 03 controls
  panel(1282, 112, 290, 236, 'MANDO', '03');
  button('chain', 'TIRAR CADENA', 1296, 146, 126);
  button('rev', 'REVERSA', 1430, 146, 128);
  const seq = add(`<div class="seq" style="left:1296px;top:180px"></div>`);
  const seqS = [0, 1, 2, 3].map((s) => {
    const n = document.createElement('span');
    n.textContent = SPEED_NAME[s];
    seq.appendChild(n);
    return n;
  });
  const sliders = {};
  Object.entries(SLIDERS).forEach(([k, s], i) => {
    const y = 222 + i * 52;
    add(`<div class="sm" style="position:absolute;left:1296px;top:${y}px;color:${C.ink};font-weight:700">${s.name}</div>`);
    const val = add(`<div class="mo" style="position:absolute;right:${1600 - 1558}px;top:${y - 2}px;font-size:12px;font-weight:700"></div>`);
    const tr = add(`<div class="sl" style="left:1298px;top:${y + 22}px;width:258px"><b></b><i></i></div>`);
    sliders[k] = {...s, x: 1298, w: 258, y: y + 23, val, fill: tr.firstElementChild, knob: tr.lastElementChild};
    spots[k] = [1298, y + 23];
  });

  // ------------------------------------------------------------ 04 readings
  panel(1282, 360, 290, 364, 'LECTURAS', '04');
  const rows = {};
  const ROWS = [
    ['P', 'POTENCIA ELÉCTRICA'],
    ['I', 'CORRIENTE A 120 V'],
    ['shaft', 'POTENCIA AL AIRE'],
    ['eff', 'EFICACIA'],
    ['sync', 'CAMPO MAGNÉTICO'],
    ['set', 'VELOCIDAD DE EQUILIBRIO'],
    ['kwh', 'ENERGÍA USADA'],
  ];
  ROWS.forEach(([k, n], i) => {
    const y = 394 + i * 30;
    const r = add(`<div class="rd" style="left:1296px;top:${y}px"><span class="sm">${n}</span><span class="v"></span></div>`);
    rows[k] = r.lastElementChild;
    if (i) add(`<div style="position:absolute;left:1296px;top:${y - 8}px;width:262px;height:1px;background:${C.line}"></div>`);
  });
  add(`<div style="position:absolute;left:1296px;top:608px;width:262px;height:1px;background:${C.line}"></div>`);
  add(`<div class="sm" style="position:absolute;left:1296px;top:618px">FASE</div>`);
  const nState = add(`<div class="mo" style="position:absolute;left:1296px;top:636px;font-size:15px;font-weight:700;letter-spacing:.2px"></div>`);
  const nSub = add(`<div class="sm" style="position:absolute;left:1296px;top:660px;white-space:normal;width:262px;line-height:14px"></div>`);

  // ------------------------------------------------------------ views and display
  const BX0 = 342;
  let bx = BX0;
  const bw = {hero: 70, room: 48, motor: 58, switch: 66, blade: 50, below: 96, section: 58, glass: 70, solid: 62, labels: 82, air: 54, orbit: 62};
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
  add(`<div class="sm" style="position:absolute;left:${BX0}px;top:706px">VISTAS · 1–6</div>`);
  add(`<div class="sm" style="position:absolute;left:${MX}px;top:706px">MODO · C X S</div>`);
  const note = add(`<div class="note"><span></span></div>`);

  // ------------------------------------------------------------ 05 the curves and the record
  panel(28, 762, 1544, 120, 'DÓNDE SE ESTABILIZA · PAR DEL MOTOR EN CADA VELOCIDAD CONTRA EL PAR DEL AIRE    ·    LA VELOCIDAD EN EL TIEMPO', '05');
  const CV = {x: 196, y: 786, w: 560, h: 88};
  const cvA = add(`<canvas style="position:absolute;left:${CV.x}px;top:${CV.y}px;width:${CV.w}px;height:${CV.h}px"></canvas>`);
  const ctxA = cvA.getContext('2d');
  add(`<div class="mo" style="position:absolute;left:46px;top:796px;font-size:10px;line-height:17px;font-weight:700"><span style="color:${C.or}">━ MOTOR ALTA</span><br><span style="color:${C.mute}">━ MEDIA · BAJA</span><br><span style="color:${C.blue}">━ AIRE k·n²</span><br><span style="color:${C.ink}">● AHORA</span></div>`);
  const CR = {x: 900, y: 786, w: 550, h: 88};
  const cvB = add(`<canvas style="position:absolute;left:${CR.x}px;top:${CR.y}px;width:${CR.w}px;height:${CR.h}px"></canvas>`);
  const ctxB = cvB.getContext('2d');
  add(`<div class="mo" style="position:absolute;left:778px;top:796px;font-size:10px;line-height:17px;font-weight:700"><span style="color:${C.ink}">━ rpm</span><br><span style="color:${C.mute};font-weight:500">−200 a +200</span><br><span style="color:${C.or}">▮ CADENA</span><br><span style="color:${C.blue}">▮ INVIERNO</span></div>`);
  const chartR = add(`<div class="sm" style="position:absolute;left:1462px;top:790px;line-height:15px"></div>`);

  // ------------------------------------------------------------ callouts, cursor
  const lead = add(`<svg style="position:absolute;left:0;top:0" width="1600" height="900"></svg>`);
  const calls = LABELS.map(([k, t, s, off]) => {
    const n = add(`<div class="call"><b><i></i>${t}</b><span>${s}</span></div>`);
    return {k, n, off};
  });
  const cursor = add(`<svg class="cur" width="22" height="26" viewBox="0 0 22 26"><path d="M2 2 L2 21 L7 16.5 L10.5 24 L14 22.5 L10.6 15.2 L17 15 Z" fill="#fff" stroke="${C.ink}" stroke-width="1.6" stroke-linejoin="round"/></svg>`);
  const ring = add(`<div class="ring"></div>`);

  // ------------------------------------------------------------ update
  const PHASE = {
    off: ['APAGADO', 'Sin corriente: no hay campo y el rotor está quieto.'],
    coast: ['GIRANDO POR INERCIA', 'Sin corriente: el aire frena las aspas poco a poco.'],
    ramp: ['ACELERANDO', 'El par del motor supera al del aire: las aspas ganan velocidad hasta que se igualan.'],
    run: ['ESTABLE', 'Par del motor = par del aire: la velocidad se queda donde se cruzan las curvas.'],
    down: ['DESACELERANDO', 'Menos voltaje, menos par: el aire frena las aspas hasta la nueva velocidad de equilibrio.'],
    brake: ['FRENANDO', 'El campo ya gira al revés: frena las aspas y después las lleva al otro lado.'],
  };
  let noteKey = '';
  let logoA = 0;
  const update = (f) => {
    const r = f.r;
    hdrQ.textContent = nf(r.cfm, 0);
    logoA = f.ang;
    let lg = `<circle r="6" fill="#fff"/>`;
    for (let i = 0; i < 5; i++) {
      const a = (-logoA * 180) / Math.PI + i * 72;
      lg += `<g transform="rotate(${a.toFixed(1)})"><path d="M5 -4 L31 -7 Q35 0 31 7 L5 4 Z" fill="none" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/></g>`;
    }
    logo.innerHTML = lg;
    // 01
    mBig.innerHTML = `${nf(r.n, 0)} <span style="font-size:16px;color:${C.mute};font-weight:500">rpm</span>`;
    mBig.style.color = r.phase === 'run' ? C.or : C.ink;
    mSub.textContent = `CAMPO ${nf(K.rpmSync, 0)} rpm · ${SPEED_NAME[r.speed]} · ${r.dir > 0 ? 'VERANO' : 'INVIERNO'}`;
    tV.v.textContent = `${nf(r.Vm, 0)} V`;
    tV.b.style.width = `${(r.Vm / tV.max) * 258}px`;
    tT.v.textContent = `${nf(Math.abs(r.Tm), 2)} · ${nf(r.Ta, 2)} N·m`;
    tT.b.style.width = `${Math.min(1, Math.abs(r.Tm) / tT.max) * 258}px`;
    tTa.style.width = `${Math.min(1, r.Ta / tT.max) * 258}px`;
    const [vt, vs] = PHASE[r.phase];
    verdict.textContent = vt;
    verdict.style.color = r.phase === 'run' ? C.or : C.ink;
    vSub.textContent = vs;
    slipV.innerHTML = r.speed ? `${nf(Math.max(0, r.slip) * 100, 0)}<small style="font-size:10px;color:${C.mute}"> % TRAS EL CAMPO</small>` : '—';
    slipBar.style.width = `${Math.min(1, Math.max(0, r.slip)) * 258}px`;
    // 02
    fQ.v.textContent = nf(r.cfm, 0);
    fQ.b.style.width = `${Math.min(1, r.cfm / 5000) * 258}px`;
    fV.v.textContent = nf(r.v, 2);
    fV.b.style.width = `${Math.min(1, r.v / 2) * 258}px`;
    pRows.dir.innerHTML = r.n < 2 ? '—' : r.down ? `<span style="color:${C.or}">↓ HACIA ABAJO</span>` : `<span style="color:${C.blue}">↑ HACIA ARRIBA</span>`;
    pRows.q.innerHTML = `${nf(r.Q, 2)}<small>m³/s</small>`;
    pRows.cool.innerHTML = r.cool > 0.05 ? `${nf(-r.cool, 1)}<small>°C MÁS FRESCO</small>` : `0<small>°C · SIN BRISA</small>`;
    pRows.tip.innerHTML = `${nf(r.tip, 1)}<small>m/s</small>`;
    // the air strip: arrows that run with the flow
    let d = '';
    const off = (((f.flow * 40) % 16) + 16) % 16;
    const dn = r.down;
    for (let x = -16 + off; x < 262; x += 16) {
      const a = Math.min(1, r.n / 120);
      d += `<path d="M${x.toFixed(1)} ${dn ? 4 : 18} L${(x + 4).toFixed(1)} ${dn ? 18 : 4} L${(x + 8).toFixed(1)} ${dn ? 4 : 18}" fill="none" stroke="${a > 0.05 ? (dn ? C.or : C.blue) : C.faint}" stroke-width="1.8" opacity="${Math.max(0.25, a).toFixed(2)}"/>`;
    }
    vane.innerHTML = `<rect x="0" y="0" width="262" height="22" fill="none" stroke="${C.line}"/>${d}`;
    // 03
    btn.rev.classList.toggle('on', r.dir < 0);
    btn.rev.textContent = r.dir > 0 ? 'REVERSA · VERANO' : 'REVERSA · INVIERNO';
    seqS.forEach((n, i) => n.classList.toggle('on', i === r.speed));
    for (const [k, s] of Object.entries(sliders)) {
      const v = f.sl[k];
      const kx = (v - s.min) / (s.max - s.min);
      s.fill.style.width = `${kx * s.w}px`;
      s.knob.style.left = `${kx * s.w}px`;
      s.val.textContent = `${s.fmt(v)} ${s.unit}`;
    }
    // 04
    rows.P.innerHTML = `${nf(r.P, 1)}<small>W</small>`;
    rows.I.innerHTML = `${nf(r.I, 2)}<small>A</small>`;
    rows.shaft.innerHTML = `${nf(r.shaftW, 1)}<small>W</small>`;
    rows.eff.innerHTML = `${nf(r.eff, 0)}<small>CFM/W</small>`;
    rows.sync.innerHTML = r.speed ? `${nf(K.rpmSync, 0)}<small>rpm · ${K.poles} POLOS</small>` : `0<small>rpm</small>`;
    rows.set.innerHTML = `${nf(r.wSet, 0)}<small>rpm</small>`;
    rows.kwh.innerHTML = `${nf(r.kwh * 1000, 2)}<small>Wh</small>`;
    nState.textContent = SPEED_NAME[r.speed] + (r.speed ? (r.dir > 0 ? ' · VERANO' : ' · INVIERNO') : '');
    nState.style.color = r.speed ? C.or : C.ink;
    nSub.textContent = !r.speed ? 'Tira de la cadena: apagado › alta › media › baja › apagado.' : r.dir > 0 ? 'Gira contra las agujas del reloj visto desde abajo y sopla hacia abajo: brisa.' : 'Gira a favor de las agujas visto desde abajo: sube el aire y baja el calor del techo, sin brisa.';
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
      drawCurves(r, f.sl.pitch);
      drawRecord(f.hist);
    }
    chartR.innerHTML = `ÚLTIMOS<br>${nf(f.hist.span, 0)} s<br>· CÁMARA<br>LENTA ×${nf(f.sl.slow, 0)}`;
    // callouts
    let svg = '';
    const la = f.labels;
    for (const c of calls) {
      const p = f.proj[c.k];
      const show = la > 0.01 && p && p[0] > 335 && p[0] < 1265 && p[1] > 100 && p[1] < 690;
      if (!show) {
        c.n.style.display = 'none';
        continue;
      }
      const lx = Math.min(1080, Math.max(345, p[0] + c.off[0]));
      const ly = Math.min(620, Math.max(110, p[1] + c.off[1]));
      c.n.style.display = 'block';
      c.n.style.left = `${lx}px`;
      c.n.style.top = `${ly}px`;
      c.n.style.opacity = la;
      const ex = lx + 4;
      const ey = ly + (c.off[1] < 0 ? 30 : 0);
      svg += `<line x1="${p[0].toFixed(1)}" y1="${p[1].toFixed(1)}" x2="${ex}" y2="${ey}" stroke="${C.ink}" stroke-width="1" opacity="${(0.7 * la).toFixed(2)}"/><circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="2.6" fill="${C.or}" opacity="${la.toFixed(2)}"/>`;
    }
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
  // the torque-speed plane: rpm 0..400 across, N·m 0..2.3 up
  const drawCurves = (r, pitch) => {
    const pr = fitCanvas(cvA, CV.w, CV.h, 'a');
    const g = ctxA;
    g.setTransform(pr, 0, 0, pr, 0, 0);
    g.clearRect(0, 0, CV.w, CV.h);
    const H = CV.h;
    const X = (n) => 2 + (n / K.rpmSync) * (CV.w - 6);
    const Yt = (t) => H - 3 - Math.min(1, Math.max(0, t / 2.3)) * (H - 8);
    g.font = "8.5px 'JetBrains Mono'";
    for (let n = 0; n <= K.rpmSync; n += 50) {
      g.strokeStyle = C.line;
      g.beginPath();
      g.moveTo(X(n) + 0.5, 0);
      g.lineTo(X(n) + 0.5, H);
      g.stroke();
      g.fillStyle = C.mute;
      if (n % 100 === 0) g.fillText(`${n}`, X(n) + 3, H - 5);
    }
    g.fillText('rpm', CV.w - 22, H - 5);
    const RPM = 60 / (2 * Math.PI);
    for (const s of [3, 2, 1]) {
      g.strokeStyle = s === r.speed ? C.or : s === 1 ? 'rgba(227,86,42,.45)' : C.faint;
      g.lineWidth = s === r.speed ? 2 : 1.3;
      g.beginPath();
      g.moveTo(X(0), Yt(K.T0[s]));
      g.lineTo(X(K.rpmSync), Yt(0));
      g.stroke();
    }
    g.strokeStyle = C.blue;
    g.lineWidth = 1.8;
    g.beginPath();
    const k = kOf(pitch);
    for (let n = 0; n <= K.rpmSync; n += 4) {
      const w = n / RPM;
      const y = Yt(k * w * w);
      if (n) g.lineTo(X(n), y);
      else g.moveTo(X(n), y);
    }
    g.stroke();
    g.lineWidth = 1;
    g.fillStyle = C.mute;
    g.fillText(`CAMPO ${nf(K.rpmSync, 0)}`, X(K.rpmSync) - 70, 10);
    // where we are now
    const nx = Math.max(0, r.rpm * r.dir);
    g.fillStyle = C.ink;
    g.beginPath();
    g.arc(X(nx), Yt(Math.abs(r.Tm) || r.Ta), 4, 0, Math.PI * 2);
    g.fill();
  };
  // the speed record, newest at the right
  const drawRecord = (hist) => {
    const pr = fitCanvas(cvB, CR.w, CR.h, 'b');
    const g = ctxB;
    g.setTransform(pr, 0, 0, pr, 0, 0);
    g.clearRect(0, 0, CR.w, CR.h);
    const H = CR.h;
    const tNow = hist.n ? hist.t[(hist.i - 1 + hist.cap) % hist.cap] : 0;
    const t0 = tNow - hist.span;
    const X = (t) => ((t - t0) / hist.span) * (CR.w - 2) + 1;
    const Yr = (n) => H / 2 - (n / 200) * (H / 2 - 3);
    const at = (j) => (hist.i - hist.n + j + hist.cap) % hist.cap;
    for (let j = 0; j < hist.n; j++) {
      const i = at(j);
      if (hist.t[i] < t0) continue;
      const x = X(hist.t[i]);
      const w = Math.max(1, (CR.w * hist.dt) / hist.span + 0.5);
      if (hist.w[i]) {
        g.fillStyle = 'rgba(60,121,168,.12)';
        g.fillRect(x, 0, w, H);
      }
      if (hist.c[i]) {
        g.fillStyle = C.or;
        g.fillRect(x, 0, 2, H);
      }
    }
    g.strokeStyle = C.faint;
    g.beginPath();
    g.moveTo(0, Yr(0) + 0.5);
    g.lineTo(CR.w, Yr(0) + 0.5);
    g.stroke();
    g.font = "8.5px 'JetBrains Mono'";
    g.fillStyle = C.mute;
    g.fillText('0', 4, Yr(0) - 3);
    g.strokeStyle = C.ink;
    g.lineWidth = 2;
    g.beginPath();
    let on = false;
    for (let j = 0; j < hist.n; j++) {
      const i = at(j);
      if (hist.t[i] < t0) continue;
      const x = X(hist.t[i]);
      const y = Yr(hist.r[i]);
      if (on) g.lineTo(x, y);
      else g.moveTo(x, y);
      on = true;
    }
    g.stroke();
    g.lineWidth = 1;
  };
  return {root: ui, btn, spots, sliders, update};
}

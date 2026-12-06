// The espresso console, laid out at 1600 x 900: badge and title, the cup (weight, ratio, extraction, strength, the
// colour of the stream), water and heat (boiler, thermosiphon, pump), the controls, the live readings, the views and
// display toggles, the shot profile along the bottom (pressure, flow and weight against time, the last shot ghosted),
// a one-line note for the view, and callouts with leaders. update(f) redraws every live part from the frame's state;
// every number comes from espresso.js.
import {E, tSat} from './espresso.js';

export const C = {ink: '#2a2521', mute: '#958a7c', faint: '#d9cdbb', line: '#eadfcd', panel: 'rgba(252,249,244,.95)', or: '#e3562a', blue: '#3c79a8'};
export const VIEWS = ['hero', 'side', 'boiler', 'group', 'puck', 'cup'];
export const VIEW_LABEL = {hero: 'GENERAL', side: 'LATERAL', boiler: 'CALDERA', group: 'GRUPO', puck: 'PASTILLA', cup: 'TAZA'};
export const MODES = ['section', 'glass', 'solid'];
export const MODE_LABEL = {section: 'CORTE', glass: 'CRISTAL', solid: 'SÓLIDO'};
export const TOGGLES = ['labels', 'orbit'];
export const TOGGLE_LABEL = {labels: 'ETIQUETAS', orbit: 'ÓRBITA'};
export const SLIDERS = {
  grind: {name: 'MOLIENDA', min: 180, max: 480, snap: 10, unit: 'µm', fmt: (v) => v.toFixed(0)},
  pump: {name: 'PRESIÓN DE BOMBA', min: 6, max: 11, snap: 0.1, unit: 'bar', fmt: (v) => v.toFixed(1).replace('.', ',')},
};
const nf = (x, d = 0) => (Number.isFinite(x) ? x.toLocaleString('es-ES', {minimumFractionDigits: d, maximumFractionDigits: d}) : '—');
const LABELS = [
  // key, title, sub, screen offset of the label from its anchor
  ['boiler', 'CALDERA', `${nf(E.boilerL, 1)} L · ${nf(E.pOff / 1e5, 1)} bar · ${nf(tSat(E.pOff), 0)} °C`, [-60, -120]],
  ['steam', 'VAPOR', 'PARA LA LANZA', [-170, -70]],
  ['hx', 'INTERCAMBIADOR', 'EL AGUA DEL CAFÉ VA APARTE', [-150, 75]],
  ['heater', 'RESISTENCIA', `${nf(E.heater, 0)} W`, [-160, 60]],
  ['pressurestat', 'PRESOSTATO', `CORTA A ${nf(E.pOff / 1e5, 1)} bar`, [60, -70]],
  ['up', 'TERMOSIFÓN · IDA', 'EL AGUA CALIENTE SUBE SOLA', [-60, -120]],
  ['down', 'TERMOSIFÓN · VUELTA', 'BAJA MÁS FRÍA', [40, 120]],
  ['group', 'GRUPO E61', '4 kg DE LATÓN A 93 °C', [70, -70]],
  ['lever', 'PALANCA', 'ABRE LA VÁLVULA POR LEVA', [50, -40]],
  ['pre', 'PREINFUSIÓN', 'UN MUELLE QUE AMORTIGUA', [80, -20]],
  ['gicleur', 'GICLEUR', `Ø ${nf(E.gicD * 1000, 1)} mm · LIMITA EL CAUDAL`, [-190, -80]],
  ['shower', 'DUCHA', 'REPARTE EL AGUA', [90, -40]],
  ['puck', 'PASTILLA', `${nf(E.dose * 1000, 0)} g · Ø ${nf(E.D * 1000, 0)} mm · ${nf(E.L * 1000, 1)} mm`, [110, -60]],
  ['basket', 'CESTILLO', 'FILTRA EL POSO', [90, 60]],
  ['stream', 'CHORRO', 'DE OSCURO A RUBIO', [90, 30]],
  ['cup', 'TAZA', 'SOBRE LA BALANZA', [90, 40]],
  ['pump', 'BOMBA ROTATIVA', `${nf(E.rpm, 0)} rpm · ${nf(E.motor, 0)} W`, [-60, 90]],
  ['tank', 'DEPÓSITO', 'AGUA FRÍA', [-140, -110]],
  ['gauge', 'MANÓMETROS', 'CALDERA · BOMBA', [50, -100]],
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
.note{position:absolute;left:350px;width:900px;top:662px;text-align:center;font:500 14px/1.35 Inter,sans-serif;color:${C.ink};transition:opacity .4s}
.note span{background:rgba(252,249,244,.82);padding:2px 8px;border-radius:3px;box-decoration-break:clone;-webkit-box-decoration-break:clone}
.bar{position:absolute;height:10px;border-radius:2px}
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
  add(`<svg style="position:absolute;left:44px;top:14px" width="72" height="62" viewBox="0 0 72 62"><path d="M12 28 H52 V40 Q52 54 32 54 Q12 54 12 40 Z" fill="none" stroke="#fff" stroke-width="2.6" stroke-linejoin="round"/><path d="M52 32 Q62 32 62 39 Q62 46 51 46" fill="none" stroke="#fff" stroke-width="2.4"/><path d="M6 58 H58" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><path d="M24 22 Q20 16 24 11 Q28 6 24 1 M34 22 Q30 16 34 11 Q38 6 34 1 M44 22 Q40 16 44 11" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>`);
  add(`<div class="sm" style="position:absolute;left:182px;top:22px;letter-spacing:2.4px">ANATOMÍA DE UNA MÁQUINA</div>`);
  add(`<div style="position:absolute;left:181px;top:37px;font-size:33px;font-weight:700;letter-spacing:-.6px;line-height:1">Cómo funciona una cafetera exprés <span style="color:${C.or};font-weight:400">/</span></div>`);
  add(`<div class="mo" style="position:absolute;left:182px;top:77px;font-size:11.4px;letter-spacing:2.2px;color:#6d6357">GRUPO E61 · CALDERA CON INTERCAMBIADOR · 9 bar · 93 °C · 18 g → 36 g</div>`);
  add(`<div class="sm" style="position:absolute;left:1000px;top:49px;letter-spacing:2.6px;font-size:10px">PRESIÓN EN LA PASTILLA</div>`);
  add(`<div class="mo" style="position:absolute;left:1218px;top:47px;color:${C.or};font-size:12px;letter-spacing:-1px">//////</div>`);
  const hdrP = add(`<div style="position:absolute;left:1276px;top:34px;color:${C.or};font-size:39px;font-weight:700;letter-spacing:-.8px;line-height:1;width:200px;text-align:right"></div>`);
  add(`<div style="position:absolute;left:1494px;top:33px;width:1px;height:44px;background:${C.faint}"></div>`);
  add(`<div class="sm" style="position:absolute;left:1510px;top:34px;line-height:14px;letter-spacing:2.2px">PRESIÓN<br>AHORA<br>bar</div>`);

  // ------------------------------------------------------------ 01 the cup
  panel(28, 112, 290, 300, 'LA TAZA', '01');
  const cBig = add(`<div class="mo" style="position:absolute;left:44px;top:144px;font-size:34px;font-weight:700;letter-spacing:-1.2px"></div>`);
  const cSub = add(`<div class="sm" style="position:absolute;left:46px;top:186px"></div>`);
  add(`<div class="mo" style="position:absolute;left:44px;top:206px;font-size:9.6px;line-height:14px;color:#5d544a">EXTRACCIÓN = disuelto / café molido</div>`);
  const term = (y, name, col, band, max) => {
    add(`<div class="sm" style="position:absolute;left:44px;top:${y}px;color:${C.ink};font-weight:700">${name}</div>`);
    const v = add(`<div class="mo" style="position:absolute;right:${1600 - 302}px;top:${y - 2}px;font-size:12px;font-weight:700"></div>`);
    add(`<div class="bar" style="left:44px;top:${y + 18}px;width:258px;background:${C.line}"></div>`);
    add(`<div class="bar" style="left:${44 + (band[0] / max) * 258}px;top:${y + 16}px;height:14px;width:${((band[1] - band[0]) / max) * 258}px;border:1px dashed ${C.or};box-sizing:border-box;background:rgba(227,86,42,.08)"></div>`);
    const b = add(`<div class="bar" style="left:44px;top:${y + 18}px;background:${col}"></div>`);
    return {v, b, max};
  };
  const tEY = term(228, 'EXTRACCIÓN · IDEAL 18–22 %', C.or, [18, 22], 30);
  const tTDS = term(266, 'INTENSIDAD · TDS 8–12 %', C.ink, [8, 12], 16);
  const verdict = add(`<div class="mo" style="position:absolute;left:44px;top:306px;font-size:15px;font-weight:700;letter-spacing:.2px"></div>`);
  const vSub = add(`<div class="sm" style="position:absolute;left:44px;top:326px;white-space:normal;width:262px;line-height:14px"></div>`);
  add(`<div class="sm" style="position:absolute;left:44px;top:362px">COLOR DEL CHORRO · SEGUNDO A SEGUNDO</div>`);
  const strip = add(`<canvas style="position:absolute;left:44px;top:378px;width:258px;height:20px"></canvas>`);
  const stx = strip.getContext('2d');

  // ------------------------------------------------------------ 02 water and heat
  panel(28, 424, 290, 300, 'AGUA Y CALOR', '02');
  const feed = (y, name, sub, col) => {
    add(`<div class="sm" style="position:absolute;left:44px;top:${y}px;color:${C.ink};font-weight:700">${name}</div>`);
    add(`<div class="sm" style="position:absolute;left:44px;top:${y + 14}px">${sub}</div>`);
    const v = add(`<div class="mo" style="position:absolute;right:${1600 - 302}px;top:${y + 2}px;font-size:18px;font-weight:700;letter-spacing:-.5px"></div>`);
    add(`<div class="bar" style="left:44px;top:${y + 34}px;width:258px;background:${C.line}"></div>`);
    const b = add(`<div class="bar" style="left:44px;top:${y + 34}px;background:${col}"></div>`);
    return {v, b};
  };
  const fB = feed(458, 'VAPOR EN LA CALDERA', 'bar · PRESOSTATO 1,0–1,2', C.or);
  // pressurestat band on a 0..1.6 bar scale
  add(`<div class="bar" style="left:${44 + (1.0 / 1.6) * 258}px;top:490px;height:14px;width:${(0.2 / 1.6) * 258}px;border:1px dashed ${C.ink};box-sizing:border-box"></div>`);
  const fW = feed(512, 'AGUA EN EL GRUPO', '°C · POR EL TERMOSIFÓN', C.blue);
  const pRows = {};
  [['tb', 'TEMP. DE LA CALDERA'], ['heat', 'RESISTENCIA'], ['rpm', 'BOMBA'], ['used', 'AGUA EN ESTE CAFÉ']].forEach(([k, n], i) => {
    const y = 572 + i * 30;
    const r = add(`<div class="rd" style="left:44px;top:${y}px"><span class="sm">${n}</span><span class="v"></span></div>`);
    pRows[k] = r.lastElementChild;
    add(`<div style="position:absolute;left:44px;top:${y - 8}px;width:262px;height:1px;background:${C.line}"></div>`);
  });
  const vane = add(`<svg style="position:absolute;left:44px;top:690px" width="262" height="22" viewBox="0 0 262 22"></svg>`);

  // ------------------------------------------------------------ 03 controls
  panel(1282, 112, 290, 196, 'MANDO', '03');
  button('brew', 'PREPARAR', 1296, 146, 126);
  button('stop', 'PARAR', 1430, 146, 128);
  add(`<div class="sm" style="position:absolute;left:1296px;top:180px">PALANCA DEL GRUPO · E · A</div>`);
  const sliders = {};
  Object.entries(SLIDERS).forEach(([k, s], i) => {
    const y = 210 + i * 46;
    add(`<div class="sm" style="position:absolute;left:1296px;top:${y}px;color:${C.ink};font-weight:700">${s.name}</div>`);
    const val = add(`<div class="mo" style="position:absolute;right:${1600 - 1558}px;top:${y - 2}px;font-size:12px;font-weight:700"></div>`);
    const tr = add(`<div class="sl" style="left:1298px;top:${y + 22}px;width:258px"><b></b><i></i></div>`);
    sliders[k] = {...s, x: 1298, w: 258, y: y + 23, val, fill: tr.firstElementChild, knob: tr.lastElementChild};
    spots[k] = [1298, y + 23];
  });

  // ------------------------------------------------------------ 04 readings
  panel(1282, 320, 290, 404, 'LECTURAS', '04');
  const rows = {};
  const ROWS = [
    ['P', 'PRESIÓN EN LA PASTILLA'],
    ['pp', 'PRESIÓN DE LA BOMBA'],
    ['qin', 'AGUA QUE ENTRA'],
    ['drip', 'CAFÉ QUE SALE'],
    ['tw', 'TEMP. DEL AGUA'],
    ['mu', 'VISCOSIDAD DEL AGUA'],
    ['k', 'PERMEABILIDAD · k'],
    ['wet', 'AGUA RETENIDA EN EL POSO'],
  ];
  ROWS.forEach(([k, n], i) => {
    const y = 354 + i * 30;
    const r = add(`<div class="rd" style="left:1296px;top:${y}px"><span class="sm">${n}</span><span class="v"></span></div>`);
    rows[k] = r.lastElementChild;
    if (i) add(`<div style="position:absolute;left:1296px;top:${y - 8}px;width:262px;height:1px;background:${C.line}"></div>`);
  });
  add(`<div style="position:absolute;left:1296px;top:598px;width:262px;height:1px;background:${C.line}"></div>`);
  add(`<div class="sm" style="position:absolute;left:1296px;top:608px">FASE</div>`);
  const nState = add(`<div class="mo" style="position:absolute;left:1296px;top:626px;font-size:15px;font-weight:700;letter-spacing:.2px"></div>`);
  const nSub = add(`<div class="sm" style="position:absolute;left:1296px;top:650px;white-space:normal;width:262px;line-height:14px"></div>`);

  // ------------------------------------------------------------ views and display
  const BX0 = 342;
  let bx = BX0;
  const bw = {hero: 74, side: 72, boiler: 74, group: 64, puck: 82, cup: 56, section: 64, glass: 74, solid: 66, labels: 86, orbit: 66};
  for (const v of VIEWS) {
    button(v, VIEW_LABEL[v], bx, 724, bw[v]);
    bx += bw[v] + 6;
  }
  bx += 14;
  const MX = bx;
  for (const m of MODES) {
    button(m, MODE_LABEL[m], bx, 724, bw[m]);
    bx += bw[m] + 6;
  }
  bx += 14;
  for (const t of TOGGLES) {
    button(t, TOGGLE_LABEL[t], bx, 724, bw[t]);
    bx += bw[t] + 6;
  }
  add(`<div class="sm" style="position:absolute;left:${BX0}px;top:706px">VISTAS · 1–6</div>`);
  add(`<div class="sm" style="position:absolute;left:${MX}px;top:706px">MODO · C X S</div>`);
  const note = add(`<div class="note"><span></span></div>`);

  // ------------------------------------------------------------ 05 the shot profile
  panel(28, 762, 1544, 120, 'EL PERFIL DEL CAFÉ · PRESIÓN, CAUDAL Y PESO EN LA TAZA, SEGUNDO A SEGUNDO', '05');
  const CH = {x: 200, y: 786, w: 1250, h: 88};
  const cv = add(`<canvas style="position:absolute;left:${CH.x}px;top:${CH.y}px;width:${CH.w}px;height:${CH.h}px"></canvas>`);
  const ctx = cv.getContext('2d');
  add(`<div class="mo" style="position:absolute;left:46px;top:796px;font-size:10px;line-height:17px;font-weight:700"><span style="color:${C.ink}">━ PRESIÓN</span> <span style="color:${C.mute};font-weight:500">0–12 bar</span><br><span style="color:${C.blue}">━ CAUDAL</span> <span style="color:${C.mute};font-weight:500">0–5 g/s</span><br><span style="color:${C.or}">━ EN LA TAZA</span> <span style="color:${C.mute};font-weight:500">0–60 g</span><br><span style="color:${C.mute};font-weight:500">┄ CAFÉ ANTERIOR</span></div>`);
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
  const bar = (p) => nf(p / 1e5, 1);
  const PHASE = {
    idle: ['EN REPOSO', 'Grupo caliente y listo. Pulsa PREPARAR.'],
    fill: ['LLENANDO EL GRUPO', 'El agua ocupa el hueco sobre la pastilla: todavía no hay presión.'],
    pre: ['PREINFUSIÓN', 'La presión sube despacio mientras el café se empapa. Aún no gotea.'],
    brew: ['EXTRACCIÓN', 'El agua atraviesa la pastilla y disuelve sus sólidos: aceites, ácidos, azúcares.'],
    dump: ['DESCARGA', 'Palanca abajo: la válvula de tres vías vacía la presión en la bandeja.'],
  };
  let noteKey = '';
  const update = (f) => {
    const r = f.r;
    hdrP.textContent = bar(r.P);
    // 01
    cBig.innerHTML = `${nf(r.out, 1)} <span style="font-size:16px;color:${C.mute};font-weight:500">g</span>`;
    cBig.style.color = r.drip > 0.05 ? C.or : C.ink;
    cSub.textContent = `RATIO 1:${nf(r.ratio, 1)} · ${nf(r.t, 0)} s · 1.ª GOTA ${r.first >= 0 ? nf(r.first, 1) + ' s' : '—'}`;
    tEY.v.textContent = `${nf(r.ey * 100, 1)} %`;
    tEY.b.style.width = `${Math.min(1, (r.ey * 100) / tEY.max) * 258}px`;
    tTDS.v.textContent = `${nf(r.tds * 100, 1)} %`;
    tTDS.b.style.width = `${Math.min(1, (r.tds * 100) / tTDS.max) * 258}px`;
    let vt;
    let vs;
    if (r.out < 3) [vt, vs] = ['—', 'Aún no ha caído café. Receta: 18 g → 36 g en 25–30 s.'];
    else if (r.ey < 0.18) [vt, vs] = ['SUBEXTRAÍDO', 'Agrio y aguado: el agua corrió demasiado. Muele más fino.'];
    else if (r.ey > 0.22) [vt, vs] = ['SOBREEXTRAÍDO', 'Amargo y áspero: demasiada agua o molienda muy fina.'];
    else [vt, vs] = ['EQUILIBRADO', 'Dulce y con cuerpo: entre el 18 y el 22 % del café disuelto.'];
    verdict.textContent = vt + (f.brewing && r.out >= 3 ? ' · SIGUE' : '');
    verdict.style.color = vt === 'EQUILIBRADO' ? C.or : C.ink;
    vSub.textContent = vs;
    drawStrip(f.shot);
    // 02
    fB.v.textContent = bar(r.pb);
    fB.b.style.width = `${Math.min(1, r.pb / 1.6e5) * 258}px`;
    fW.v.textContent = nf(r.Tw, 1);
    fW.b.style.width = `${Math.min(1, Math.max(0, (r.Tw - 70) / 30)) * 258}px`;
    pRows.tb.innerHTML = `${nf(r.Tb, 1)}<small>°C</small>`;
    pRows.heat.innerHTML = r.heat ? `<span style="color:${C.or}">${nf(E.heater, 0)}</span><small>W</small>` : `APAGADA`;
    pRows.rpm.innerHTML = `${nf(r.rpm, 0)}<small>rpm</small>`;
    pRows.used.innerHTML = `${nf(r.inTot, 0)}<small>ml</small>`;
    // the rotary pump's vanes, running with the motor
    let d = '';
    const off = (f.rotor * 3) % 12;
    for (let x = -12 + off; x < 262; x += 12) d += `<path d="M${x.toFixed(1)} 20 L${(x + 8).toFixed(1)} 2" stroke="${r.rpm > 50 ? C.or : C.faint}" stroke-width="2"/>`;
    vane.innerHTML = `<rect x="0" y="0" width="262" height="22" fill="none" stroke="${C.line}"/>${d}`;
    // 03
    btn.brew.classList.toggle('go', f.brewing);
    btn.stop.classList.toggle('go', !f.brewing && r.drip > 0.05);
    for (const [k, s] of Object.entries(sliders)) {
      const v = f.sl[k];
      const kx = (v - s.min) / (s.max - s.min);
      s.fill.style.width = `${kx * s.w}px`;
      s.knob.style.left = `${kx * s.w}px`;
      s.val.textContent = `${s.fmt(v)} ${s.unit}`;
    }
    // 04
    rows.P.innerHTML = `${bar(r.P)}<small>bar</small>`;
    rows.pp.innerHTML = `${bar(r.pp)}<small>bar</small>`;
    rows.qin.innerHTML = `${nf(r.qin, 1)}<small>ml/s</small>`;
    rows.drip.innerHTML = `${nf(r.drip, 2)}<small>g/s</small>`;
    rows.tw.innerHTML = `${nf(r.Tw, 1)}<small>°C</small>`;
    rows.mu.innerHTML = `${nf(r.mu * 1000, 3)}<small>mPa·s</small>`;
    rows.k.innerHTML = `${nf(r.k * 1e15, 2)}<small>×10⁻¹⁵ m²</small>`;
    rows.wet.innerHTML = `${nf(r.wet, 1)}<small>g</small>`;
    const [st, sub] = PHASE[r.phase];
    nState.textContent = st;
    nState.style.color = r.phase === 'brew' ? C.or : C.ink;
    nSub.textContent = sub;
    for (const v of VIEWS) btn[v].classList.toggle('on', f.view === v);
    for (const m of MODES) btn[m].classList.toggle('on', f.mode === m);
    for (const t of TOGGLES) btn[t].classList.toggle('on', !!f.toggles[t]);
    // note
    if (f.view !== noteKey) {
      noteKey = f.view;
      note.firstElementChild.textContent = f.notes[f.view];
    }
    note.style.opacity = f.labels > 0.5 ? 1 : f.labels;
    // 05
    if (!f.skipChart) drawChart(f.shot, f.prev, r);
    chartR.innerHTML = `${nf(r.t, 1)} s<br><br>DESDE LA PALANCA`;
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
      const lx = Math.min(1100, Math.max(345, p[0] + c.off[0]));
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
  // the stream's colour over the shot: dark first, blonde at the end
  const STRIP_T = 45;
  const drawStrip = (shot) => {
    const W = 258;
    const H = 20;
    const pr = fitCanvas(strip, W, H, 'st');
    stx.setTransform(pr, 0, 0, pr, 0, 0);
    stx.clearRect(0, 0, W, H);
    stx.fillStyle = '#f4ece0';
    stx.fillRect(0, 0, W, H);
    for (let i = 0; i < shot.n; i++) {
      if (shot.q[i] < 0.05) continue;
      const x = (shot.t[i] / STRIP_T) * W;
      if (x > W) break;
      const k = Math.min(1, Math.max(0, (shot.c[i] - 0.025) / 0.13));
      const r = Math.round(197 + (42 - 197) * k);
      const g = Math.round(138 + (20 - 138) * k);
      const b = Math.round(74 + (10 - 74) * k);
      stx.fillStyle = `rgb(${r},${g},${b})`;
      stx.fillRect(x, 0, Math.max(1.5, W / STRIP_T / 4), H);
    }
    stx.strokeStyle = C.line;
    stx.strokeRect(0.5, 0.5, W - 1, H - 1);
  };
  const drawChart = (shot, prev, r) => {
    const pr = fitCanvas(cv, CH.w, CH.h, 'ch');
    ctx.setTransform(pr, 0, 0, pr, 0, 0);
    ctx.clearRect(0, 0, CH.w, CH.h);
    const H = CH.h;
    const Tmax = Math.max(45, Math.ceil(((shot.n ? shot.t[shot.n - 1] : 0) + 5) / 5) * 5, prev && prev.n ? Math.ceil(prev.t[prev.n - 1] / 5) * 5 : 0);
    const X = (t) => (t / Tmax) * (CH.w - 2) + 1;
    const Y = (v, max) => H - 2 - Math.min(1, v / max) * (H - 4);
    // second ticks
    ctx.font = "8.5px 'JetBrains Mono'";
    for (let s = 0; s <= Tmax; s += 5) {
      ctx.strokeStyle = s % 10 ? '#f3ece1' : C.line;
      ctx.beginPath();
      ctx.moveTo(X(s) + 0.5, 0);
      ctx.lineTo(X(s) + 0.5, H);
      ctx.stroke();
      if (s % 10 === 0 && s) {
        ctx.fillStyle = C.mute;
        ctx.fillText(`${s} s`, X(s) + 3, H - 4);
      }
    }
    // the target: 36 g in the cup
    ctx.strokeStyle = C.or;
    ctx.setLineDash([2, 4]);
    ctx.beginPath();
    ctx.moveTo(0, Y(36, 60) + 0.5);
    ctx.lineTo(CH.w, Y(36, 60) + 0.5);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = C.or;
    ctx.fillText('36 g', CH.w - 30, Y(36, 60) - 3);
    const line = (sh, arr, max, col, w, dash) => {
      if (!sh || sh.n < 2) return;
      ctx.strokeStyle = col;
      ctx.lineWidth = w;
      ctx.setLineDash(dash ? [3, 3] : []);
      ctx.beginPath();
      for (let i = 0; i < sh.n; i++) {
        const x = X(sh.t[i]);
        const y = Y(arr[i], max);
        if (i) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    };
    if (prev) {
      ctx.globalAlpha = 0.35;
      line(prev, prev.P, 12, C.ink, 1.2, true);
      line(prev, prev.q, 5, C.blue, 1.2, true);
      line(prev, prev.m, 60, C.or, 1.4, true);
      ctx.globalAlpha = 1;
    }
    line(shot, shot.P, 12, C.ink, 1.6);
    line(shot, shot.q, 5, C.blue, 1.6);
    line(shot, shot.m, 60, C.or, 2.4);
    if (r.first >= 0 && shot.n) {
      ctx.fillStyle = C.blue;
      ctx.fillRect(X(r.first) - 1, 0, 2, H);
      ctx.fillText('PRIMERA GOTA', X(r.first) + 4, 10);
    }
  };
  return {root: ui, btn, spots, sliders, update, CH};
}

// The soft-serve console, laid out at 1600 x 900: badge and title, the cylinder (temperature, ice, dasher torque, the
// last cone), the cold (evaporator, heat pulled out, compressor, dasher), the controls, the live readings, the views
// and display toggles, the freezing record along the bottom (temperature and ice against machine time, compressor
// runs and draws shaded), a one-line note for the view, and callouts with leaders. update(f) redraws every live part
// from the frame's state; every number comes from helado.js.
import {K} from './helado.js';

export const C = {ink: '#2a2521', mute: '#958a7c', faint: '#d9cdbb', line: '#eadfcd', panel: 'rgba(252,249,244,.95)', or: '#e3562a', blue: '#3c79a8'};
export const VIEWS = ['hero', 'side', 'cyl', 'door', 'cold', 'cone'];
export const VIEW_LABEL = {hero: 'GENERAL', side: 'LATERAL', cyl: 'CILINDRO', door: 'DESPACHO', cold: 'FRÍO', cone: 'CONO'};
export const MODES = ['section', 'glass', 'solid'];
export const MODE_LABEL = {section: 'CORTE', glass: 'CRISTAL', solid: 'SÓLIDO'};
export const TOGGLES = ['labels', 'orbit'];
export const TOGGLE_LABEL = {labels: 'ETIQUETAS', orbit: 'ÓRBITA'};
export const SLIDERS = {
  cons: {name: 'CONSISTENCIA', min: 1, max: 10, snap: 0.5, unit: '/ 10', fmt: (v) => v.toFixed(1).replace('.', ',')},
  air: {name: 'AIRE · OVERRUN', min: 20, max: 60, snap: 1, unit: '%', fmt: (v) => v.toFixed(0)},
  speed: {name: 'VELOCIDAD DEL TIEMPO', min: 1, max: 20, snap: 1, unit: '×', fmt: (v) => v.toFixed(0)},
};
const nf = (x, d = 0) => (Number.isFinite(x) ? x.toLocaleString('es-ES', {minimumFractionDigits: d, maximumFractionDigits: d}) : '—');
const LABELS = [
  // key, title, sub, screen offset of the label from its anchor
  ['hopper', 'TOLVA', `${nf(K.hopperL, 0)} L DE MEZCLA A ${nf(K.Tmix, 0)} °C`, [-150, -70]],
  ['feed', 'TUBO DE ALIMENTACIÓN', 'MEZCLA Y AIRE', [40, -80]],
  ['cyl', 'CILINDRO CONGELADOR', `${nf(K.vol * 1000, 1)} L · Ø ${nf(K.cylD * 1000, 0)} mm`, [-230, -90]],
  ['dasher', 'BATIDOR HELICOIDAL', `${nf(K.rpm, 0)} rpm · RASPA LA PARED`, [-40, -120]],
  ['product', 'HELADO EN EL CILINDRO', `${nf(K.m, 1)} kg`, [40, 110]],
  ['coil', 'SERPENTÍN EVAPORADOR', `R404A A ${nf(K.Tevap, 0)} °C`, [-60, 120]],
  ['door', 'PUERTA', 'CIERRA EL CILINDRO', [50, -110]],
  ['valve', 'VÁLVULA DE DESPACHO', 'UN PISTÓN QUE SUBE', [70, -40]],
  ['handle', 'PALANCA', 'SE TIRA HACIA ABAJO', [40, -70]],
  ['spout', 'BOQUILLA EN ESTRELLA', 'DA LA FORMA AL CORDÓN', [80, 0]],
  ['cone', 'CONO', `${nf(K.cone * 1000, 0)} g POR CONO`, [70, 40]],
  ['serve', 'HELADO SERVIDO', 'MEDIO CONGELADO, CON AIRE', [70, -60]],
  ['motor', 'MOTOR DEL BATIDOR', `${nf(K.beaterW / 1000, 2)} kW`, [-120, 90]],
  ['belt', 'CORREA Y POLEAS', 'REDUCEN LA VELOCIDAD', [40, -90]],
  ['gear', 'REDUCTOR', 'Y RETÉN DEL EJE', [-120, -100]],
  ['comp', 'COMPRESOR', `${nf(K.compW / 1000, 1)} kW · R404A`, [60, -60]],
  ['cond', 'CONDENSADOR', 'CEDE EL CALOR AL AIRE', [-150, -110]],
  ['fan', 'VENTILADOR', 'SOPLA EL CONDENSADOR', [-60, -170]],
  ['txv', 'VÁLVULA DE EXPANSIÓN', 'EL LÍQUIDO HIERVE AL PASAR', [60, 50]],
  ['panel', 'PANEL', 'AUTO · LAVAR · ESPERA', [60, -80]],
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
  add(`<svg style="position:absolute;left:52px;top:8px" width="56" height="74" viewBox="0 0 56 74"><path d="M14 34 L28 72 L42 34" fill="none" stroke="#fff" stroke-width="2.6" stroke-linejoin="round"/><path d="M18 44 L38 44 M21 52 L35 52 M24 60 L32 60" stroke="#fff" stroke-width="1.6"/><path d="M11 34 Q8 26 16 24 Q14 14 24 13 Q26 4 32 8 Q40 6 38 16 Q48 18 44 26 Q50 32 44 34 Z" fill="none" stroke="#fff" stroke-width="2.4" stroke-linejoin="round"/></svg>`);
  add(`<div class="sm" style="position:absolute;left:182px;top:22px;letter-spacing:2.4px">ANATOMÍA DE UNA MÁQUINA</div>`);
  add(`<div style="position:absolute;left:181px;top:37px;font-size:33px;font-weight:700;letter-spacing:-.6px;line-height:1">Cómo funciona una máquina de helado suave <span style="color:${C.or};font-weight:400">/</span></div>`);
  add(`<div class="mo" style="position:absolute;left:182px;top:77px;font-size:11.4px;letter-spacing:2.2px;color:#6d6357">CILINDRO ${nf(K.vol * 1000, 1)} L · BATIDOR ${nf(K.rpm, 0)} rpm · R404A A ${nf(K.Tevap, 0)} °C · TOLVA ${nf(K.hopperL, 0)} L · VALORES TÍPICOS</div>`);
  add(`<div class="sm" style="position:absolute;left:1000px;top:49px;letter-spacing:2.6px;font-size:10px">HELADO EN EL CILINDRO</div>`);
  add(`<div class="mo" style="position:absolute;left:1218px;top:47px;color:${C.or};font-size:12px;letter-spacing:-1px">//////</div>`);
  const hdrT = add(`<div style="position:absolute;left:1276px;top:34px;color:${C.or};font-size:39px;font-weight:700;letter-spacing:-.8px;line-height:1;width:200px;text-align:right"></div>`);
  add(`<div style="position:absolute;left:1494px;top:33px;width:1px;height:44px;background:${C.faint}"></div>`);
  add(`<div class="sm" style="position:absolute;left:1510px;top:34px;line-height:14px;letter-spacing:2.2px">TEMPERATURA<br>AHORA<br>°C</div>`);

  // ------------------------------------------------------------ 01 the cylinder
  panel(28, 112, 290, 300, 'EL CILINDRO', '01');
  const cBig = add(`<div class="mo" style="position:absolute;left:44px;top:144px;font-size:34px;font-weight:700;letter-spacing:-1.2px"></div>`);
  const cSub = add(`<div class="sm" style="position:absolute;left:46px;top:186px"></div>`);
  add(`<div class="mo" style="position:absolute;left:44px;top:206px;font-size:9.6px;line-height:14px;color:#5d544a">HIELO φ = 1 − Tf / T · Tf = ${nf(K.Tf, 1)} °C</div>`);
  const term = (y, name, col, max) => {
    add(`<div class="sm" style="position:absolute;left:44px;top:${y}px;color:${C.ink};font-weight:700">${name}</div>`);
    const v = add(`<div class="mo" style="position:absolute;right:${1600 - 302}px;top:${y - 2}px;font-size:12px;font-weight:700"></div>`);
    add(`<div class="bar" style="left:44px;top:${y + 18}px;width:258px;background:${C.line}"></div>`);
    const band = add(`<div class="bar" style="left:44px;top:${y + 16}px;height:14px;width:0;border:1px dashed ${C.or};box-sizing:border-box;background:rgba(227,86,42,.08)"></div>`);
    const b = add(`<div class="bar" style="left:44px;top:${y + 18}px;background:${col}"></div>`);
    return {v, b, band, max};
  };
  const tIce = term(228, 'AGUA CONGELADA · OBJETIVO', C.blue, 100);
  const tTq = term(266, 'PAR DEL BATIDOR', C.or, 8);
  const verdict = add(`<div class="mo" style="position:absolute;left:44px;top:306px;font-size:15px;font-weight:700;letter-spacing:.2px"></div>`);
  const vSub = add(`<div class="sm" style="position:absolute;left:44px;top:326px;white-space:normal;width:262px;line-height:14px"></div>`);
  add(`<div class="sm" style="position:absolute;left:44px;top:378px">EL CONO</div>`);
  const coneV = add(`<div class="mo" style="position:absolute;right:${1600 - 302}px;top:374px;font-size:15px;font-weight:700"></div>`);
  add(`<div class="bar" style="left:44px;top:396px;width:258px;background:${C.line}"></div>`);
  const coneBar = add(`<div class="bar" style="left:44px;top:396px;background:${C.or}"></div>`);

  // ------------------------------------------------------------ 02 the cold
  panel(28, 424, 290, 300, 'EL FRÍO', '02');
  const feed = (y, name, sub, col) => {
    add(`<div class="sm" style="position:absolute;left:44px;top:${y}px;color:${C.ink};font-weight:700">${name}</div>`);
    add(`<div class="sm" style="position:absolute;left:44px;top:${y + 14}px">${sub}</div>`);
    const v = add(`<div class="mo" style="position:absolute;right:${1600 - 302}px;top:${y + 2}px;font-size:18px;font-weight:700;letter-spacing:-.5px"></div>`);
    add(`<div class="bar" style="left:44px;top:${y + 34}px;width:258px;background:${C.line}"></div>`);
    const b = add(`<div class="bar" style="left:44px;top:${y + 34}px;background:${col}"></div>`);
    return {v, b};
  };
  const fE = feed(458, 'EVAPORADOR', '°C · EL SERPENTÍN', C.blue);
  const fQ = feed(512, 'CALOR QUE SACA', 'W · UA·(T − Te)', C.or);
  const pRows = {};
  [['comp', 'COMPRESOR'], ['rpm', 'BATIDOR'], ['cycles', 'ARRANQUES'], ['kwh', 'ENERGÍA']].forEach(([k, n], i) => {
    const y = 572 + i * 30;
    const r = add(`<div class="rd" style="left:44px;top:${y}px"><span class="sm">${n}</span><span class="v"></span></div>`);
    pRows[k] = r.lastElementChild;
    add(`<div style="position:absolute;left:44px;top:${y - 8}px;width:262px;height:1px;background:${C.line}"></div>`);
  });
  const vane = add(`<svg style="position:absolute;left:44px;top:690px" width="262" height="22" viewBox="0 0 262 22"></svg>`);

  // ------------------------------------------------------------ 03 controls
  panel(1282, 112, 290, 236, 'MANDO', '03');
  button('pull', 'DESPACHAR', 1296, 146, 126);
  button('stop', 'CERRAR', 1430, 146, 128);
  add(`<div class="sm" style="position:absolute;left:1296px;top:180px">PALANCA · UN CONO · E · A</div>`);
  const sliders = {};
  Object.entries(SLIDERS).forEach(([k, s], i) => {
    const y = 204 + i * 44;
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
    ['T', 'HELADO'],
    ['Tset', 'PUNTO DE CONSISTENCIA'],
    ['ice', 'HIELO EN LA MEZCLA'],
    ['shaft', 'POTENCIA EN EL EJE'],
    ['power', 'CONSUMO ELÉCTRICO'],
    ['served', 'SERVIDO EN TOTAL'],
    ['hopper', 'MEZCLA EN LA TOLVA'],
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
  const bw = {hero: 74, side: 72, cyl: 80, door: 80, cold: 54, cone: 56, section: 64, glass: 74, solid: 66, labels: 86, orbit: 66};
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

  // ------------------------------------------------------------ 05 the freezing record
  panel(28, 762, 1544, 120, 'EL REGISTRO · TEMPERATURA Y HIELO EN EL CILINDRO, CON CADA ARRANQUE Y CADA CONO', '05');
  const CH = {x: 200, y: 786, w: 1250, h: 88};
  const cv = add(`<canvas style="position:absolute;left:${CH.x}px;top:${CH.y}px;width:${CH.w}px;height:${CH.h}px"></canvas>`);
  const ctx = cv.getContext('2d');
  add(`<div class="mo" style="position:absolute;left:46px;top:796px;font-size:10px;line-height:17px;font-weight:700"><span style="color:${C.ink}">━ TEMPERATURA</span><br><span style="color:${C.mute};font-weight:500">−8 a +6 °C</span><br><span style="color:${C.blue}">━ AGUA CONGELADA</span><br><span style="color:${C.or}">▮ CONO  </span><span style="color:#b9c9d6">▮ COMPRESOR</span></div>`);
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
    hold: ['EN ESPERA', 'Consistencia alcanzada: compresor y batidor parados. El aislante frena el calor de la sala.'],
    chill: ['ENFRIANDO', 'La mezcla aún está líquida: baja de temperatura sin formar hielo.'],
    freeze: ['CONGELANDO', 'El hielo nace en la pared fría; el batidor lo raspa y lo reparte. El par sube.'],
    draw: ['DESPACHANDO', `Sale helado a ${nf(K.draw * 1000, 0)} g/s y entra mezcla a ${nf(K.Tmix, 0)} °C: la temperatura sube.`],
  };
  let noteKey = '';
  const update = (f) => {
    const r = f.r;
    hdrT.textContent = nf(r.T, 1);
    // 01
    cBig.innerHTML = `${nf(r.T, 1)} <span style="font-size:16px;color:${C.mute};font-weight:500">°C</span>`;
    cBig.style.color = r.phi >= r.target - 0.005 ? C.or : C.ink;
    cSub.textContent = `OBJETIVO ${nf(r.Tset, 1)} °C · ${nf(r.target * 100, 0)} % DEL AGUA EN HIELO`;
    tIce.v.textContent = `${nf(r.phi * 100, 0)} %`;
    tIce.b.style.width = `${Math.min(1, r.phi) * 258}px`;
    const b0 = (r.target - K.hyst) * 258;
    tIce.band.style.left = `${44 + b0}px`;
    tIce.band.style.width = `${K.hyst * 258}px`;
    tTq.v.textContent = `${nf(r.torque, 2)} N·m`;
    tTq.b.style.width = `${Math.min(1, r.torque / tTq.max) * 258}px`;
    let vt;
    let vs;
    if (r.phi < 0.05) [vt, vs] = ['LÍQUIDO', 'Mezcla fría pero sin hielo. Todavía no se puede servir.'];
    else if (r.phi < r.target - K.hyst - 0.04) [vt, vs] = ['BLANDO', 'Hay hielo, pero poco: el cordón se caería del cono.'];
    else if (r.phi < r.target - 0.005) [vt, vs] = ['CASI LISTO', 'El compresor termina de afinar la consistencia.'];
    else [vt, vs] = ['LISTO PARA SERVIR', 'Firme, cremoso y con aire: cristales finos porque el batidor no los deja crecer.'];
    verdict.textContent = vt;
    verdict.style.color = vt === 'LISTO PARA SERVIR' ? C.or : C.ink;
    vSub.textContent = vs;
    coneV.innerHTML = `${nf(r.cone, 0)}<small style="font-size:10px;color:${C.mute}"> g · </small>${nf(r.coneMl, 0)}<small style="font-size:10px;color:${C.mute}"> ml</small>`;
    coneBar.style.width = `${Math.min(1, r.cone / (K.cone * 1000)) * 258}px`;
    // 02
    fE.v.textContent = nf(r.Te, 1);
    fE.b.style.width = `${Math.min(1, Math.max(0, (10 - r.Te) / 40)) * 258}px`;
    fQ.v.textContent = nf(r.cool, 0);
    fQ.b.style.width = `${Math.min(1, r.cool / 700) * 258}px`;
    pRows.comp.innerHTML = r.comp ? `<span style="color:${C.or}">EN MARCHA</span>` : 'PARADO';
    pRows.rpm.innerHTML = `${nf(r.rpm, 0)}<small>rpm</small>`;
    pRows.cycles.innerHTML = `${nf(r.cycles, 0)}`;
    pRows.kwh.innerHTML = `${nf(r.kwh * 1000, 0)}<small>Wh</small>`;
    // the condenser fan's blades, running with the compressor
    let d = '';
    const off = (f.fan * 2) % 12;
    for (let x = -12 + off; x < 262; x += 12) d += `<path d="M${x.toFixed(1)} 20 L${(x + 8).toFixed(1)} 2" stroke="${r.comp ? C.blue : C.faint}" stroke-width="2"/>`;
    vane.innerHTML = `<rect x="0" y="0" width="262" height="22" fill="none" stroke="${C.line}"/>${d}`;
    // 03
    btn.pull.classList.toggle('go', r.open);
    btn.stop.classList.toggle('on', !r.open && r.cone > 0);
    for (const [k, s] of Object.entries(sliders)) {
      const v = f.sl[k];
      const kx = (v - s.min) / (s.max - s.min);
      s.fill.style.width = `${kx * s.w}px`;
      s.knob.style.left = `${kx * s.w}px`;
      s.val.textContent = `${s.fmt(v)} ${s.unit}`;
    }
    // 04
    rows.T.innerHTML = `${nf(r.T, 1)}<small>°C</small>`;
    rows.Tset.innerHTML = `${nf(r.Tset, 1)}<small>°C</small>`;
    rows.ice.innerHTML = `${nf(r.ice * 100, 0)}<small>% de la masa</small>`;
    rows.shaft.innerHTML = `${nf(r.shaftW, 0)}<small>W</small>`;
    rows.power.innerHTML = `${nf(r.power, 0)}<small>W</small>`;
    rows.served.innerHTML = `${nf(r.served, 0)}<small>g</small>`;
    rows.hopper.innerHTML = `${nf(r.hopper, 2)}<small>L</small>`;
    const [st, sub] = PHASE[r.phase];
    nState.textContent = st;
    nState.style.color = r.phase === 'draw' || r.phase === 'freeze' ? C.or : C.ink;
    nSub.textContent = sub;
    for (const v of VIEWS) btn[v].classList.toggle('on', f.view === v);
    for (const m of MODES) btn[m].classList.toggle('on', f.mode === m);
    for (const t of TOGGLES) btn[t].classList.toggle('on', !!f.toggles[t]);
    if (f.view !== noteKey) {
      noteKey = f.view;
      note.firstElementChild.textContent = f.notes[f.view];
    }
    note.style.opacity = f.labels > 0.5 ? 1 : f.labels;
    // 05
    if (!f.skipChart) drawChart(f.hist, r);
    chartR.innerHTML = `ÚLTIMOS<br>${nf(f.hist.span / 60, 0)} min DE<br>MÁQUINA<br>· ×${nf(f.sl.speed, 0)}`;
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
  // the record: a ring buffer of machine time, newest at the right
  const drawChart = (hist, r) => {
    const pr = fitCanvas(cv, CH.w, CH.h, 'ch');
    ctx.setTransform(pr, 0, 0, pr, 0, 0);
    ctx.clearRect(0, 0, CH.w, CH.h);
    const H = CH.h;
    const tNow = hist.n ? hist.t[(hist.i - 1 + hist.cap) % hist.cap] : 0;
    const t0 = tNow - hist.span;
    const X = (t) => ((t - t0) / hist.span) * (CH.w - 2) + 1;
    const YT = (T) => H - 2 - Math.min(1, Math.max(0, (T + 8) / 14)) * (H - 4);
    const YP = (p) => H - 2 - Math.min(1, Math.max(0, p)) * (H - 4);
    const at = (j) => (hist.i - hist.n + j + hist.cap) % hist.cap;
    // compressor runs and draws as bands
    for (let j = 0; j < hist.n; j++) {
      const i = at(j);
      if (hist.t[i] < t0) continue;
      const x = X(hist.t[i]);
      const w = Math.max(1, (CH.w * hist.dt) / hist.span + 0.5);
      if (hist.c[i]) {
        ctx.fillStyle = 'rgba(60,121,168,.13)';
        ctx.fillRect(x, 0, w, H);
      }
      if (hist.d[i]) {
        ctx.fillStyle = 'rgba(227,86,42,.3)';
        ctx.fillRect(x, 0, w, H);
      }
    }
    // minute ticks and the zero line
    ctx.font = "8.5px 'JetBrains Mono'";
    for (let m = Math.ceil(t0 / 60) * 60; m <= tNow; m += 60) {
      ctx.strokeStyle = C.line;
      ctx.beginPath();
      ctx.moveTo(X(m) + 0.5, 0);
      ctx.lineTo(X(m) + 0.5, H);
      ctx.stroke();
    }
    ctx.strokeStyle = C.faint;
    ctx.beginPath();
    ctx.moveTo(0, YT(0) + 0.5);
    ctx.lineTo(CH.w, YT(0) + 0.5);
    ctx.stroke();
    ctx.fillStyle = C.mute;
    ctx.fillText('0 °C', 4, YT(0) - 3);
    // the set point
    ctx.strokeStyle = C.or;
    ctx.setLineDash([2, 4]);
    ctx.beginPath();
    ctx.moveTo(0, YT(r.Tset) + 0.5);
    ctx.lineTo(CH.w, YT(r.Tset) + 0.5);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = C.or;
    ctx.fillText(`PUNTO ${nf(r.Tset, 1)} °C`, CH.w - 92, YT(r.Tset) + 11);
    const line = (arr, Y, col, w) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = w;
      ctx.beginPath();
      let on = false;
      for (let j = 0; j < hist.n; j++) {
        const i = at(j);
        if (hist.t[i] < t0) continue;
        const x = X(hist.t[i]);
        const y = Y(arr[i]);
        if (on) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
        on = true;
      }
      ctx.stroke();
      ctx.lineWidth = 1;
    };
    line(hist.p, YP, C.blue, 1.6);
    line(hist.T, YT, C.ink, 2);
  };
  return {root: ui, btn, spots, sliders, update, CH};
}

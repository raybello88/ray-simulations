// The V6 console, laid out at 1600 x 900: badge and title, torque and power on the dyno curve, the turbo (boost,
// wheel speed, temperatures, wastegate), the controls, the live readings, the views and display toggles, the 720° cycle
// of all six cylinders along the bottom, a one-line note for the view, and callouts with leaders.
// update(f) redraws every live part from the frame's state; every number comes from kin.js and air.js.
import {A, boostCap, WOT} from './air.js';
import {E, ORDER, psi, pressure} from './kin.js';

export const C = {ink: '#2a2521', mute: '#958a7c', faint: '#d9cdbb', line: '#eadfcd', panel: 'rgba(252,249,244,.95)', or: '#e3562a', blue: '#3c79a8'};
export const VIEWS = ['hero', 'front', 'turbo', 'valves', 'crank', 'intake'];
export const VIEW_LABEL = {hero: 'GENERAL', front: 'FRENTE', turbo: 'TURBO', valves: 'VÁLVULAS', crank: 'CIGÜEÑAL', intake: 'ADMISIÓN'};
export const MODES = ['section', 'glass', 'solid'];
export const MODE_LABEL = {section: 'CORTE', glass: 'CRISTAL', solid: 'SÓLIDO'};
export const TOGGLES = ['labels', 'orbit'];
export const TOGGLE_LABEL = {labels: 'ETIQUETAS', orbit: 'ÓRBITA'};
export const SLIDERS = {
  rpm: {name: 'RÉGIMEN', min: 800, max: 7000, snap: 50, unit: 'rpm', fmt: (v) => Math.round(v).toLocaleString('es-ES')},
  pedal: {name: 'ACELERADOR', min: 0, max: 1, snap: 0.01, unit: '%', fmt: (v) => Math.round(v * 100)},
};
const nf = (x, d = 0) => (Number.isFinite(x) ? x.toLocaleString('es-ES', {minimumFractionDigits: d, maximumFractionDigits: d}) : '—');
const LABELS = [
  ['piston', 'PISTÓN', `Ø ${E.bore} mm · CARRERA ${2 * E.r} mm`, [-230, -40]],
  ['rod', 'BIELA', `${E.rod} mm ENTRE EJES`, [-200, 40]],
  ['crank', 'CIGÜEÑAL', 'UNA MUÑEQUILLA POR CILINDRO', [-90, 110]],
  ['cams', 'ÁRBOLES DE LEVAS', 'DOS POR BANCADA · A MEDIA VELOCIDAD', [40, -90]],
  ['valves', 'VÁLVULAS', 'CUATRO POR CILINDRO', [70, -30]],
  ['plug', 'BUJÍA Y BOBINA', 'LA CHISPA, JUSTO ANTES DEL PMS', [-60, -110]],
  ['chamber', 'CÁMARA', `COMPRESIÓN ${nf(E.cr, 1)} : 1`, [90, 20]],
  ['comp', 'COMPRESOR', 'METE AIRE A PRESIÓN', [60, -100]],
  ['turbine', 'TURBINA', 'LA MUEVE EL ESCAPE', [-210, 70]],
  ['wg', 'WASTEGATE', 'DESVÍA EL ESCAPE QUE SOBRA', [50, 90]],
  ['ic', 'INTERCOOLER', 'AGUA-AIRE · ENFRÍA LA CARGA', [60, -90]],
  ['throttle', 'MARIPOSA', 'LO QUE PIDE EL PEDAL', [60, -60]],
  ['plenum', 'COLECTOR DE ADMISIÓN', 'REPARTE A LOS 6 CILINDROS', [-240, -70]],
  ['exh', 'COLECTOR DE ESCAPE', '3 CILINDROS → 1 TURBO', [60, 70]],
  ['filter', 'FILTRO DE AIRE', 'ENTRA AIRE A 25 °C', [50, 70]],
  ['flywheel', 'VOLANTE', 'SUAVIZA LOS IMPULSOS', [-200, -60]],
  ['pulley', 'POLEA', 'MUEVE LOS ACCESORIOS', [60, -70]],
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
const STROKE_COL = ['#e3562a', '#8b8f95', '#5b9bd5', '#c9ccd1']; // power, exhaust, intake, compression
const STROKE_NAME = ['EXPLOSIÓN', 'ESCAPE', 'ADMISIÓN', 'COMPRESIÓN'];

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
  add(`<svg style="position:absolute;left:36px;top:12px" width="90" height="66" viewBox="0 0 90 66"><path d="M45 60 L45 40 M45 40 L20 8 M45 40 L70 8" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><rect x="11" y="2" width="18" height="16" rx="2" transform="rotate(-38 20 10)" fill="none" stroke="#fff" stroke-width="2.4"/><rect x="61" y="2" width="18" height="16" rx="2" transform="rotate(38 70 10)" fill="none" stroke="#fff" stroke-width="2.4"/><circle cx="45" cy="52" r="9" fill="none" stroke="#fff" stroke-width="2.4"/><path d="M6 48 a10 10 0 1 0 0.1 0 M84 48 a10 10 0 1 0 0.1 0" fill="none" stroke="#fff" stroke-width="2"/></svg>`);
  add(`<div class="sm" style="position:absolute;left:182px;top:22px;letter-spacing:2.4px">ANATOMÍA DE UNA MÁQUINA</div>`);
  add(`<div style="position:absolute;left:181px;top:37px;font-size:33px;font-weight:700;letter-spacing:-.6px;line-height:1">Cómo funciona un V6 biturbo <span style="color:${C.or};font-weight:400">/</span></div>`);
  add(`<div class="mo" style="position:absolute;left:182px;top:77px;font-size:11.4px;letter-spacing:2.2px;color:#6d6357">NISSAN VR30DDTT · V6 A 60° · 2 997 cm³ · 86 × 86 mm · DOS TURBOS · 475 N·m</div>`);
  add(`<div class="sm" style="position:absolute;left:1046px;top:49px;letter-spacing:2.6px;font-size:10px">POTENCIA</div>`);
  add(`<div class="mo" style="position:absolute;left:1218px;top:47px;color:${C.or};font-size:12px;letter-spacing:-1px">//////</div>`);
  const hdr = add(`<div style="position:absolute;left:1276px;top:34px;color:${C.or};font-size:39px;font-weight:700;letter-spacing:-.8px;line-height:1;width:200px;text-align:right"></div>`);
  add(`<div style="position:absolute;left:1494px;top:33px;width:1px;height:44px;background:${C.faint}"></div>`);
  add(`<div class="sm" style="position:absolute;left:1510px;top:34px;line-height:14px;letter-spacing:2.2px">POTENCIA<br>AHORA<br>CV</div>`);

  // ------------------------------------------------------------ 01 torque and power
  panel(28, 112, 290, 300, 'PAR Y POTENCIA', '01');
  const tBig = add(`<div class="mo" style="position:absolute;left:44px;top:144px;font-size:34px;font-weight:700;letter-spacing:-1.2px"></div>`);
  const tSub = add(`<div class="sm" style="position:absolute;left:46px;top:186px"></div>`);
  add(`<div class="mo" style="position:absolute;left:44px;top:206px;font-size:9.6px;color:#5d544a">POTENCIA = PAR × VELOCIDAD DE GIRO</div>`);
  const dyno = add(`<canvas style="position:absolute;left:44px;top:224px;width:258px;height:128px"></canvas>`);
  const dx = dyno.getContext('2d');
  const r1 = {};
  [['bmep', 'PRESIÓN MEDIA EFECTIVA'], ['eff', 'PAR MÁX. A PLENA CARGA']].forEach(([k, n], i) => {
    const y = 362 + i * 24;
    const r = add(`<div class="rd" style="left:44px;top:${y}px"><span class="sm">${n}</span><span class="v" style="font-size:13px"></span></div>`);
    r1[k] = r.lastElementChild;
  });

  // ------------------------------------------------------------ 02 turbo
  panel(28, 424, 290, 300, 'LOS DOS TURBOS', '02');
  const feed = (y, name, sub, col) => {
    add(`<div class="sm" style="position:absolute;left:44px;top:${y}px;color:${C.ink};font-weight:700">${name}</div>`);
    add(`<div class="sm" style="position:absolute;left:44px;top:${y + 14}px">${sub}</div>`);
    const v = add(`<div class="mo" style="position:absolute;right:${1600 - 302}px;top:${y + 2}px;font-size:18px;font-weight:700;letter-spacing:-.5px"></div>`);
    add(`<div class="bar" style="left:44px;top:${y + 34}px;width:258px;background:${C.line}"></div>`);
    const b = add(`<div class="bar" style="left:44px;top:${y + 34}px;background:${col}"></div>`);
    return {v, b};
  };
  const fB = feed(458, 'SOPLADO', 'bar SOBRE LA ATMÓSFERA', C.or);
  const BMAX = 1.2;
  add(`<div style="position:absolute;left:${44 + ((A.boostMax / 1e5) / BMAX) * 258}px;top:488px;width:2px;height:14px;background:${C.ink}"></div>`);
  const fN = feed(512, 'GIRO DEL TURBO', 'rpm · LA RUEDA DEL COMPRESOR', C.blue);
  const pRows = {};
  [['pr', 'RELACIÓN DE COMPRESIÓN'], ['t2', 'AIRE TRAS EL COMPRESOR'], ['tm', 'TRAS EL INTERCOOLER'], ['wg', 'WASTEGATE ABIERTA']].forEach(([k, n], i) => {
    const y = 572 + i * 30;
    const r = add(`<div class="rd" style="left:44px;top:${y}px"><span class="sm">${n}</span><span class="v"></span></div>`);
    pRows[k] = r.lastElementChild;
    add(`<div style="position:absolute;left:44px;top:${y - 8}px;width:262px;height:1px;background:${C.line}"></div>`);
  });
  const vane = add(`<svg style="position:absolute;left:44px;top:690px" width="262" height="22" viewBox="0 0 262 22"></svg>`);

  // ------------------------------------------------------------ 03 controls
  panel(1282, 112, 290, 196, 'MANDO', '03');
  button('floor', 'A FONDO', 1296, 146, 126);
  button('lift', 'SOLTAR', 1430, 146, 128);
  add(`<div class="sm" style="position:absolute;left:1296px;top:180px">EN EL BANCO DE PRUEBAS · E · A</div>`);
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
    ['map', 'PRESIÓN EN ADMISIÓN'],
    ['thr', 'MARIPOSA ABIERTA'],
    ['air', 'AIRE QUE ENTRA'],
    ['fuel', 'GASOLINA'],
    ['pmax', 'PRESIÓN MÁX. EN CILINDRO'],
    ['fire', 'EXPLOTA AHORA'],
    ['order', 'ORDEN DE ENCENDIDO'],
    ['ang', 'CIGÜEÑAL · CICLO DE 720°'],
  ];
  ROWS.forEach(([k, n], i) => {
    const y = 354 + i * 30;
    const r = add(`<div class="rd" style="left:1296px;top:${y}px"><span class="sm">${n}</span><span class="v"></span></div>`);
    rows[k] = r.lastElementChild;
    if (i) add(`<div style="position:absolute;left:1296px;top:${y - 8}px;width:262px;height:1px;background:${C.line}"></div>`);
  });
  add(`<div style="position:absolute;left:1296px;top:598px;width:262px;height:1px;background:${C.line}"></div>`);
  add(`<div class="sm" style="position:absolute;left:1296px;top:608px">ESTADO DEL TURBO</div>`);
  const nState = add(`<div class="mo" style="position:absolute;left:1296px;top:626px;font-size:15px;font-weight:700;letter-spacing:.2px"></div>`);
  const nSub = add(`<div class="sm" style="position:absolute;left:1296px;top:650px;white-space:normal;width:262px;line-height:14px"></div>`);

  // ------------------------------------------------------------ views and display
  const BX0 = 342;
  let bx = BX0;
  const bw = {hero: 74, front: 64, turbo: 62, valves: 78, crank: 80, intake: 80, section: 64, glass: 74, solid: 66, labels: 86, orbit: 66};
  for (const v of VIEWS) {
    button(v, VIEW_LABEL[v], bx, 724, bw[v]);
    bx += bw[v] + 6;
  }
  bx += 10;
  const MX = bx;
  for (const m of MODES) {
    button(m, MODE_LABEL[m], bx, 724, bw[m]);
    bx += bw[m] + 6;
  }
  bx += 10;
  for (const t of TOGGLES) {
    button(t, TOGGLE_LABEL[t], bx, 724, bw[t]);
    bx += bw[t] + 6;
  }
  add(`<div class="sm" style="position:absolute;left:${BX0}px;top:706px">VISTAS · 1–6 · CIGÜEÑAL A CÁMARA LENTA</div>`);
  add(`<div class="sm" style="position:absolute;left:${MX}px;top:706px">MODO · C X S</div>`);
  const note = add(`<div class="note"><span></span></div>`);

  // ------------------------------------------------------------ 05 the cycle
  panel(28, 762, 1544, 120, 'LOS CUATRO TIEMPOS · CADA CILINDRO A LO LARGO DE 720° DE CIGÜEÑAL, EN ORDEN DE ENCENDIDO', '05');
  const CH = {x: 200, y: 788, w: 1250, h: 86};
  const cv = add(`<canvas style="position:absolute;left:${CH.x}px;top:${CH.y}px;width:${CH.w}px;height:${CH.h}px"></canvas>`);
  const ctx = cv.getContext('2d');
  add(`<div class="mo" style="position:absolute;left:46px;top:794px;font-size:10px;line-height:17px;font-weight:700">${STROKE_NAME.map((n, i) => `<span style="color:${i === 3 ? '#8f939a' : STROKE_COL[i]}">■ ${n}</span>`).join('<br>')}</div>`);
  const chartR = add(`<div class="sm" style="position:absolute;left:1462px;top:792px;line-height:15px"></div>`);

  // ------------------------------------------------------------ callouts, cursor
  const lead = add(`<svg style="position:absolute;left:0;top:0" width="1600" height="900"></svg>`);
  const calls = LABELS.map(([k, t, s, off]) => {
    const n = add(`<div class="call"><b><i></i>${t}</b><span>${s}</span></div>`);
    return {k, n, off};
  });
  const cursor = add(`<svg class="cur" width="22" height="26" viewBox="0 0 22 26"><path d="M2 2 L2 21 L7 16.5 L10.5 24 L14 22.5 L10.6 15.2 L17 15 Z" fill="#fff" stroke="${C.ink}" stroke-width="1.6" stroke-linejoin="round"/></svg>`);
  const ring = add(`<div class="ring"></div>`);

  // ------------------------------------------------------------ update
  const bar = (p) => nf(p / 1e5, 2);
  let noteKey = '';
  const update = (f) => {
    const r = f.r;
    const cv_ = r.power / 735.5;
    hdr.textContent = nf(Math.max(0, cv_), 0);
    tBig.innerHTML = `${nf(r.torque, 0)} <span style="font-size:16px;color:${C.mute};font-weight:500">N·m</span>`;
    tBig.style.color = r.torque > 0 ? C.or : C.ink;
    tSub.textContent = `${nf(r.power / 1000, 0)} kW · ${nf(cv_, 0)} CV · ${nf(r.rpm, 0)} rpm`;
    if (!f.skipChart) drawDyno(r);
    r1.bmep.innerHTML = `${nf(r.bmep / 1e5, 1)}<small>bar</small>`;
    r1.eff.innerHTML = `${nf(A.torqueMax, 0)}<small>N·m</small>`;
    // 02
    fB.v.textContent = nf(r.boost / 1e5, 2);
    fB.b.style.width = `${Math.min(1, r.boost / 1e5 / BMAX) * 258}px`;
    fN.v.textContent = nf(r.nT, 0);
    fN.b.style.width = `${Math.min(1, r.nT / 150000) * 258}px`;
    pRows.pr.innerHTML = `${nf(r.PR, 2)}<small>: 1</small>`;
    pRows.t2.innerHTML = `${nf(r.T2 - 273.15, 0)}<small>°C</small>`;
    pRows.tm.innerHTML = `${nf(r.Tm - 273.15, 0)}<small>°C</small>`;
    pRows.wg.innerHTML = `${nf(r.wg * 100, 0)}<small>%</small>`;
    let d = '';
    const off = (f.turbo * 2) % 12;
    for (let x = -12 + off; x < 262; x += 12) d += `<path d="M${x.toFixed(1)} 20 L${(x + 8).toFixed(1)} 2" stroke="${r.boost > 0.05e5 ? C.or : C.faint}" stroke-width="2"/>`;
    vane.innerHTML = `<rect x="0" y="0" width="262" height="22" fill="none" stroke="${C.line}"/>${d}`;
    // 03
    btn.floor.classList.toggle('go', f.sl.pedal > 0.97);
    btn.lift.classList.toggle('go', f.sl.pedal < 0.03);
    for (const [k, s] of Object.entries(sliders)) {
      const v = f.sl[k];
      const kx = (v - s.min) / (s.max - s.min);
      s.fill.style.width = `${kx * s.w}px`;
      s.knob.style.left = `${kx * s.w}px`;
      s.val.textContent = `${s.fmt(v)} ${s.unit}`;
    }
    // 04
    rows.map.innerHTML = `${bar(r.map)}<small>bar abs</small>`;
    rows.thr.innerHTML = `${nf(r.thr * 100, 0)}<small>%</small>`;
    rows.air.innerHTML = `${nf(r.mdot * 1000, 0)}<small>g/s</small>`;
    rows.fuel.innerHTML = `${nf(r.fuel * 1000, 1)}<small>g/s</small>`;
    let pmax = 0;
    for (let a = 0; a <= 40; a += 2) pmax = Math.max(pmax, pressure(a, r.map / 1e5));
    rows.pmax.innerHTML = `${nf(pmax, 0)}<small>bar</small>`;
    let firing = ORDER[0];
    for (const n of ORDER) if (psi(n, f.th) < 120) firing = n;
    rows.fire.innerHTML = `${firing}<small>º CILINDRO</small>`;
    rows.order.innerHTML = `1-2-3-4-5-6`;
    rows.ang.innerHTML = `${nf(((f.th % 720) + 720) % 720, 0)}<small>°</small>`;
    // the turbo's state
    const want = A.Pmin + r.pedal * (A.Patm + A.boostMax - A.Pmin);
    const wantB = Math.max(0, want - A.Patm);
    const cap = boostCap(r.rpm);
    let st;
    let sub;
    if (r.map < A.Patm * 0.97) [st, sub] = ['VACÍO EN ADMISIÓN', 'La mariposa casi cerrada estrangula el aire: los cilindros aspiran contra ella y el turbo gira sin soplar.'];
    else if (wantB > 0.05e5 && cap < wantB - 0.05e5 && r.boost > cap - 0.04e5) [st, sub] = ['POCO ESCAPE', 'A tan pocas vueltas no hay gases suficientes para mover la turbina: el turbo no llega a soplar todo.'];
    else if (wantB > 0.05e5 && r.boost < Math.min(wantB, cap) - 0.06e5) [st, sub] = ['RETRASO DEL TURBO', 'Pides par y la turbina todavía se está acelerando: es el famoso «turbo lag».'];
    else if (r.wg > 0.08) [st, sub] = ['SOPLANDO · WASTEGATE', 'El turbo ya da lo que se pide: la wastegate abre y desvía el escape que sobra.'];
    else if (r.boost > 0.03e5) [st, sub] = ['SOPLANDO', 'El compresor empuja aire por encima de la presión atmosférica.'];
    else [st, sub] = ['ATMOSFÉRICO', 'Mariposa abierta y sin soplado: respira como un motor sin turbo.'];
    nState.textContent = st;
    nState.style.color = st === 'RETRASO DEL TURBO' || st.startsWith('SOPLANDO') ? C.or : C.ink;
    nSub.textContent = sub;
    for (const v of VIEWS) btn[v].classList.toggle('on', f.view === v);
    for (const m of MODES) btn[m].classList.toggle('on', f.mode === m);
    for (const t of TOGGLES) btn[t].classList.toggle('on', !!f.toggles[t]);
    if (f.view !== noteKey) {
      noteKey = f.view;
      note.firstElementChild.textContent = f.notes[f.view];
    }
    note.style.opacity = f.labels > 0.5 ? 1 : f.labels;
    if (!f.skipChart) drawCycle(f.th, r);
    chartR.innerHTML = `${nf(((f.th % 720) + 720) % 720, 0)}°<br><br>CÁMARA LENTA<br>× 1/${f.slowInv}`;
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
      const lx = Math.min(1040, Math.max(345, p[0] + c.off[0]));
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
  // the dyno sheet: full-load torque and power against rpm, and where the engine is now
  const drawDyno = (r) => {
    const W = 258;
    const H = 128;
    const pr = fitCanvas(dyno, W, H, 'dy');
    dx.setTransform(pr, 0, 0, pr, 0, 0);
    dx.clearRect(0, 0, W, H);
    const X = (rpm) => 4 + ((rpm - A.rpmMin) / (A.rpmMax - A.rpmMin)) * (W - 8);
    const Yt = (t) => H - 14 - (Math.max(-50, t) / 520) * (H - 22);
    const Yp = (p) => H - 14 - (p / 340e3) * (H - 22);
    dx.font = "8.5px 'JetBrains Mono'";
    dx.strokeStyle = C.line;
    dx.strokeRect(0.5, 0.5, W - 1, H - 13);
    dx.fillStyle = C.mute;
    for (const k of [2000, 4000, 6000]) {
      dx.fillRect(X(k), H - 14, 1, 3);
      dx.fillText(`${k / 1000}k`, X(k) - 5, H - 2);
    }
    dx.fillText('rpm', W - 18, H - 2);
    const curve = (f, col, w) => {
      dx.strokeStyle = col;
      dx.lineWidth = w;
      dx.beginPath();
      WOT.forEach((p, i) => (i ? dx.lineTo(X(p.rpm), f(p)) : dx.moveTo(X(p.rpm), f(p))));
      dx.stroke();
    };
    curve((p) => Yt(p.torque), C.or, 2);
    curve((p) => Yp(p.power), C.ink, 1.6);
    dx.fillStyle = C.or;
    dx.fillText('PAR N·m', 6, 11);
    dx.fillStyle = C.ink;
    dx.fillText('POTENCIA kW', W - 70, 11);
    // where it is now: the rpm line and the two points
    dx.strokeStyle = C.faint;
    dx.setLineDash([2, 3]);
    dx.beginPath();
    dx.moveTo(X(r.rpm) + 0.5, 1);
    dx.lineTo(X(r.rpm) + 0.5, H - 14);
    dx.stroke();
    dx.setLineDash([]);
    for (const [y, col] of [[Yt(r.torque), C.or], [Yp(Math.max(0, r.power)), C.ink]]) {
      dx.fillStyle = '#fffdf9';
      dx.strokeStyle = col;
      dx.lineWidth = 2;
      dx.beginPath();
      dx.arc(X(r.rpm), y, 4, 0, Math.PI * 2);
      dx.fill();
      dx.stroke();
    }
  };
  // six rows, one per cylinder in firing order, the four strokes over the 720° cycle, the crank's place on it
  const drawCycle = (th, r) => {
    const pr = fitCanvas(cv, CH.w, CH.h, 'cy');
    ctx.setTransform(pr, 0, 0, pr, 0, 0);
    ctx.clearRect(0, 0, CH.w, CH.h);
    const L = 26;
    const X = (a) => L + (a / 720) * (CH.w - L - 2);
    const rh = CH.h / 6;
    ctx.font = "bold 9px 'JetBrains Mono'";
    ORDER.forEach((n, row) => {
      const y = row * rh;
      ctx.fillStyle = C.ink;
      ctx.fillText(`C${n}`, 2, y + rh / 2 + 3);
      // the cycle angle a corresponds to psi = a - FIRE[n]: paint each stroke where it lies
      for (let a = 0; a < 720; a += 4) {
        const ps = (((a - (n - 1) * 120) % 720) + 720) % 720;
        ctx.fillStyle = STROKE_COL[Math.floor(ps / 180)];
        ctx.globalAlpha = 0.85;
        ctx.fillRect(X(a), y + 1.5, X(a + 4) - X(a) + 0.5, rh - 3);
      }
      ctx.globalAlpha = 1;
    });
    // the pressure in the cylinder that is firing now, as a curve over the rows
    ctx.strokeStyle = 'rgba(42,37,33,.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let a = 0; a <= 720; a += 3) {
      const p = pressure(a, r.map / 1e5);
      const y = CH.h - 2 - Math.min(1, p / 110) * (CH.h - 6);
      if (a) ctx.lineTo(X(a), y);
      else ctx.moveTo(X(a), y);
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(42,37,33,.75)';
    ctx.font = "8.5px 'JetBrains Mono'";
    ctx.fillText('PRESIÓN EN C1', X(12), 9);
    const a = ((th % 720) + 720) % 720;
    ctx.fillStyle = C.ink;
    ctx.fillRect(X(a) - 1, 0, 2, CH.h);
  };
  return {root: ui, btn, spots, sliders, update, CH};
}

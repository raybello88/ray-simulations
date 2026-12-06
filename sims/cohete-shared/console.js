// The F-1 console, laid out at 1600 x 900: badge and title, the thrust and where it comes from, the propellant feed,
// the controls, the live readings, the views and display toggles, the nozzle step by step along the bottom (Mach,
// pressure and temperature against the contour), a one-line note for the view, and callouts with leaders.
// update(f) redraws every live part from the frame's state; every number comes from rocket.js.
import {F1, NS, PROF, radiusAt, XE, XJ, XT} from './rocket.js';

export const C = {ink: '#2a2521', mute: '#958a7c', faint: '#d9cdbb', line: '#eadfcd', panel: 'rgba(252,249,244,.95)', or: '#e3562a', blue: '#3c79a8'};
export const VIEWS = ['hero', 'side', 'chamber', 'throat', 'turbopump', 'plume'];
export const VIEW_LABEL = {hero: 'GENERAL', side: 'LATERAL', chamber: 'CÁMARA', throat: 'GARGANTA', turbopump: 'TURBOBOMBA', plume: 'CHORRO'};
export const MODES = ['section', 'glass', 'solid'];
export const MODE_LABEL = {section: 'CORTE', glass: 'CRISTAL', solid: 'SÓLIDO'};
export const TOGGLES = ['labels', 'orbit'];
export const TOGGLE_LABEL = {labels: 'ETIQUETAS', orbit: 'ÓRBITA'};
export const SLIDERS = {
  alt: {name: 'ALTITUD', min: 0, max: 80, unit: 'km', fmt: (v) => v.toFixed(0)},
  slow: {name: 'TIEMPO', min: 0.05, max: 1, unit: '×', fmt: (v) => v.toFixed(2)},
};
const LABELS = [
  // key, title, sub, screen offset of the label from its anchor
  ['injector', 'INYECTOR', '6 300 ORIFICIOS · DEFLECTORES', [-170, -120]],
  ['chamber', 'CÁMARA DE COMBUSTIÓN', '70 bar · 3 570 K', [-60, -150]],
  ['throat', 'GARGANTA', `Ø ${(2 * F1.Rt).toFixed(2)} m · MACH 1`, [-30, 120]],
  ['gas', 'GAS EN EXPANSIÓN', 'SE ENFRÍA Y SE ACELERA', [40, 130]],
  ['tubes', 'PARED DE TUBOS', 'EL COMBUSTIBLE LA REFRIGERA', [30, -110]],
  ['ext', 'EXTENSIÓN', 'DE 10:1 A 16:1', [40, 70]],
  ['manifold', 'COLECTOR DE ESCAPE', 'GAS DE LA TURBINA A 10:1', [40, 90]],
  ['turbopump', 'TURBOBOMBA', '5 500 rpm · 41 MW', [-200, -90]],
  ['turbine', 'TURBINA', 'DOS ETAPAS', [60, -100]],
  ['gg', 'GENERADOR DE GAS', 'QUEMA UN 3 % DEL PROPELENTE', [50, 60]],
  ['gimbal', 'CARDÁN', 'ORIENTA EL EMPUJE ±6°', [-60, 110]],
  ['cell', 'CÉLULA DE CARGA', 'MIDE EL EMPUJE', [-120, 100]],
  ['plume', 'CHORRO', 'DIAMANTES DE CHOQUE', [-20, -130]],
  ['exit', 'SALIDA', `Ø ${(2 * F1.Re).toFixed(2)} m · ε 16`, [-210, -110]],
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
const nf = (x, d = 0) => (Number.isFinite(x) ? x.toLocaleString('es-ES', {minimumFractionDigits: d, maximumFractionDigits: d}) : '—');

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
  add(`<svg style="position:absolute;left:26px;top:20px" width="110" height="50" viewBox="0 0 110 50"><path d="M4 18 H22 L30 22 Q38 24 40 25 Q38 26 30 28 L22 32 H4 Z" fill="none" stroke="#fff" stroke-width="2.4" stroke-linejoin="round"/><path d="M40 25 Q52 25 60 14 Q66 6 70 4 M40 25 Q52 25 60 36 Q66 44 70 46" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><path d="M74 14 L104 20 M76 25 H108 M74 36 L104 30" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-dasharray="3 4"/></svg>`);
  add(`<div class="sm" style="position:absolute;left:182px;top:22px;letter-spacing:2.4px">ANATOMÍA DE UNA MÁQUINA</div>`);
  add(`<div style="position:absolute;left:181px;top:37px;font-size:33px;font-weight:700;letter-spacing:-.6px;line-height:1">Cómo funciona un cohete <span style="color:${C.or};font-weight:400">/</span></div>`);
  add(`<div class="mo" style="position:absolute;left:182px;top:77px;font-size:11.4px;letter-spacing:2.2px;color:#6d6357">ROCKETDYNE F-1 · SATURN V · LOX / RP-1 · 70 bar · ε 16:1</div>`);
  add(`<div class="sm" style="position:absolute;left:1046px;top:49px;letter-spacing:2.6px;font-size:10px">ACCIÓN Y REACCIÓN</div>`);
  add(`<div class="mo" style="position:absolute;left:1218px;top:47px;color:${C.or};font-size:12px;letter-spacing:-1px">//////</div>`);
  const hdrF = add(`<div style="position:absolute;left:1276px;top:34px;color:${C.or};font-size:39px;font-weight:700;letter-spacing:-.8px;line-height:1;width:200px;text-align:right"></div>`);
  add(`<div style="position:absolute;left:1494px;top:33px;width:1px;height:44px;background:${C.faint}"></div>`);
  add(`<div class="sm" style="position:absolute;left:1510px;top:34px;line-height:14px;letter-spacing:2.2px">EMPUJE<br>AHORA<br>MN</div>`);

  // ------------------------------------------------------------ 01 thrust
  panel(28, 112, 290, 300, 'EMPUJE', '01');
  const fBig = add(`<div class="mo" style="position:absolute;left:44px;top:144px;font-size:34px;font-weight:700;letter-spacing:-1.2px"></div>`);
  const fTon = add(`<div class="sm" style="position:absolute;left:46px;top:186px"></div>`);
  add(`<div class="mo" style="position:absolute;left:44px;top:208px;font-size:10.4px;line-height:17px;color:#5d544a">F = ṁ·v<sub>e</sub> + (p<sub>e</sub> − p<sub>a</sub>)·A<sub>e</sub></div>`);
  const term = (y, name, col) => {
    add(`<div class="sm" style="position:absolute;left:44px;top:${y}px;color:${C.ink};font-weight:700">${name}</div>`);
    const v = add(`<div class="mo" style="position:absolute;right:${1600 - 302}px;top:${y - 2}px;font-size:12px;font-weight:700"></div>`);
    add(`<div class="bar" style="left:44px;top:${y + 18}px;width:258px;background:${C.line}"></div>`);
    const b = add(`<div class="bar" style="left:44px;top:${y + 18}px;background:${col}"></div>`);
    return {v, b};
  };
  const tM = term(238, 'CHORRO · ṁ·ve', C.or);
  const tP = term(278, 'PRESIÓN · (pe−pa)·Ae', C.blue);
  const tPn = add(`<div class="sm" style="position:absolute;left:44px;top:316px"></div>`);
  add(`<div class="sm" style="position:absolute;left:44px;top:336px">ÚLTIMOS 8 s</div>`);
  const sp = add(`<canvas style="position:absolute;left:44px;top:352px;width:258px;height:46px"></canvas>`);
  const spx = sp.getContext('2d');

  // ------------------------------------------------------------ 02 propellants
  panel(28, 424, 290, 300, 'PROPELENTES', '02');
  const feed = (y, name, sub, col) => {
    add(`<div class="sm" style="position:absolute;left:44px;top:${y}px;color:${C.ink};font-weight:700">${name}</div>`);
    add(`<div class="sm" style="position:absolute;left:44px;top:${y + 14}px">${sub}</div>`);
    const v = add(`<div class="mo" style="position:absolute;right:${1600 - 302}px;top:${y + 2}px;font-size:18px;font-weight:700;letter-spacing:-.5px"></div>`);
    add(`<div class="bar" style="left:44px;top:${y + 34}px;width:258px;background:${C.line}"></div>`);
    const b = add(`<div class="bar" style="left:44px;top:${y + 34}px;background:${col}"></div>`);
    return {v, b};
  };
  const pLox = feed(458, 'OXÍGENO LÍQUIDO', '−183 °C · kg/s', C.blue);
  const pFuel = feed(512, 'RP-1 · QUEROSENO', 'kg/s', C.ink);
  const pRows = {};
  [['of', 'MEZCLA O/F'], ['rpm', 'TURBOBOMBA'], ['pow', 'POTENCIA TURBINA'], ['burn', 'QUEMADO EN ESTE ENCENDIDO']].forEach(([k, n], i) => {
    const y = 572 + i * 30;
    const r = add(`<div class="rd" style="left:44px;top:${y}px"><span class="sm">${n}</span><span class="v"></span></div>`);
    pRows[k] = r.lastElementChild;
    add(`<div style="position:absolute;left:44px;top:${y - 8}px;width:262px;height:1px;background:${C.line}"></div>`);
  });
  const tpDial = add(`<svg style="position:absolute;left:44px;top:690px" width="262" height="22" viewBox="0 0 262 22"></svg>`);

  // ------------------------------------------------------------ 03 controls
  panel(1282, 112, 290, 196, 'MANDO', '03');
  button('ignite', 'ENCENDER', 1296, 146, 126);
  button('shutdown', 'APAGAR', 1430, 146, 128);
  add(`<div class="sm" style="position:absolute;left:1296px;top:180px">VÁLVULAS PRINCIPALES · E · A</div>`);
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
    ['pc', 'PRESIÓN EN CÁMARA'],
    ['pe', 'PRESIÓN A LA SALIDA'],
    ['pa', 'PRESIÓN DEL AIRE'],
    ['me', 'MACH A LA SALIDA'],
    ['ve', 'VELOCIDAD DEL GAS'],
    ['te', 'TEMP. A LA SALIDA'],
    ['isp', 'IMPULSO ESPECÍFICO'],
    ['tw', 'EMPUJE / PESO MOTOR'],
  ];
  ROWS.forEach(([k, n], i) => {
    const y = 354 + i * 30;
    const r = add(`<div class="rd" style="left:1296px;top:${y}px"><span class="sm">${n}</span><span class="v"></span></div>`);
    rows[k] = r.lastElementChild;
    if (i) add(`<div style="position:absolute;left:1296px;top:${y - 8}px;width:262px;height:1px;background:${C.line}"></div>`);
  });
  add(`<div style="position:absolute;left:1296px;top:598px;width:262px;height:1px;background:${C.line}"></div>`);
  add(`<div class="sm" style="position:absolute;left:1296px;top:608px">ESTADO DE LA TOBERA</div>`);
  const nState = add(`<div class="mo" style="position:absolute;left:1296px;top:626px;font-size:15px;font-weight:700;letter-spacing:.2px"></div>`);
  const nSub = add(`<div class="sm" style="position:absolute;left:1296px;top:650px;white-space:normal;width:262px;line-height:14px"></div>`);

  // ------------------------------------------------------------ views and display
  const BX0 = 342;
  let bx = BX0;
  const bw = {hero: 74, side: 72, chamber: 70, throat: 82, turbopump: 98, plume: 70, section: 64, glass: 74, solid: 66, labels: 86, orbit: 66};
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

  // ------------------------------------------------------------ 05 the nozzle chart
  panel(28, 762, 1544, 120, 'LA TOBERA PASO A PASO · DEL INYECTOR A LA SALIDA', '05');
  const CH = {x: 200, y: 786, w: 1250, h: 88};
  const cv = add(`<canvas style="position:absolute;left:${CH.x}px;top:${CH.y}px;width:${CH.w}px;height:${CH.h}px"></canvas>`);
  const ctx = cv.getContext('2d');
  add(`<div class="mo" style="position:absolute;left:46px;top:796px;font-size:10px;line-height:17px;font-weight:700"><span style="color:${C.or}">━ MACH</span> <span style="color:${C.mute};font-weight:500">0–4</span><br><span style="color:${C.ink}">━ PRESIÓN</span> <span style="color:${C.mute};font-weight:500">p/pc</span><br><span style="color:${C.blue}">━ TEMPERATURA</span><br><span style="color:${C.mute};font-weight:500">░ PERFIL DE LA PARED</span></div>`);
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
  const FMAX = 8e6;
  let noteKey = '';
  const update = (f) => {
    const r = f.r;
    const MN = r.F / 1e6;
    hdrF.textContent = nf(MN, 2);
    fBig.innerHTML = `${nf(MN, 2)} <span style="font-size:16px;color:${C.mute};font-weight:500">MN</span>`;
    fBig.style.color = r.k > 0.05 ? C.or : C.ink;
    fTon.textContent = `≈ ${nf(r.F / 9806.65, 0)} TONELADAS-FUERZA`;
    tM.v.textContent = `${nf(r.Fm / 1e6, 2)} MN`;
    tM.b.style.width = `${Math.min(1, r.Fm / FMAX) * 258}px`;
    tP.v.textContent = `${r.Fp >= 0 ? '+' : '−'}${nf(Math.abs(r.Fp) / 1e6, 2)} MN`;
    tP.v.style.color = r.Fp < 0 ? C.blue : C.ink;
    const pw = (Math.min(FMAX, Math.abs(r.Fp)) / FMAX) * 258;
    tP.b.style.width = `${pw}px`;
    tP.b.style.opacity = r.Fp < 0 ? 0.45 : 1;
    tPn.textContent = r.k < 0.02 ? 'MOTOR PARADO' : r.Fp < 0 ? 'EL AIRE EMPUJA LA TOBERA HACIA ATRÁS' : 'EL GAS SIGUE EMPUJANDO AL SALIR';
    drawSpark(f.hist);
    // 02
    pLox.v.textContent = nf(r.mLox, 0);
    pLox.b.style.width = `${(r.mLox / 1900) * 258}px`;
    pFuel.v.textContent = nf(r.mFuel, 0);
    pFuel.b.style.width = `${(r.mFuel / 1900) * 258}px`;
    pRows.of.innerHTML = `${nf(F1.OF, 2)}<small>: 1</small>`;
    pRows.rpm.innerHTML = `${nf(r.rpm, 0)}<small>rpm</small>`;
    pRows.pow.innerHTML = `${nf(r.power / 1e6, 1)}<small>MW</small>`;
    pRows.burn.innerHTML = `${nf(f.burned / 1000, 1)}<small>t</small>`;
    // a strip of blades that runs with the pump: 1 px per 25 rpm, slowed with the rest
    let d = '';
    const off = (f.rotor * 40) % 12;
    for (let x = -12 + off; x < 262; x += 12) d += `<path d="M${x.toFixed(1)} 20 L${(x + 8).toFixed(1)} 2" stroke="${r.k > 0.05 ? C.or : C.faint}" stroke-width="2"/>`;
    tpDial.innerHTML = `<rect x="0" y="0" width="262" height="22" fill="none" stroke="${C.line}"/>${d}`;
    // 03
    btn.ignite.classList.toggle('go', f.u === 1);
    btn.shutdown.classList.toggle('go', f.u === 0 && r.k > 0.02);
    for (const [k, s] of Object.entries(sliders)) {
      const v = f.sl[k];
      const kx = (v - s.min) / (s.max - s.min);
      s.fill.style.width = `${kx * s.w}px`;
      s.knob.style.left = `${kx * s.w}px`;
      s.val.textContent = `${s.fmt(v)} ${s.unit}`;
    }
    // 04
    const bar = (p) => (p >= 1e5 ? nf(p / 1e5, 1) : nf(p / 1e5, p < 1e3 ? 4 : 3));
    rows.pc.innerHTML = `${bar(r.pc)}<small>bar</small>`;
    rows.pe.innerHTML = `${bar(r.pe)}<small>bar</small>`;
    rows.pa.innerHTML = `${bar(r.pa)}<small>bar</small>`;
    const on = r.k > 0.02;
    rows.me.innerHTML = on ? `${nf(r.Mx, 2)}<small>M</small>` : '—';
    rows.ve.innerHTML = on ? `${nf(r.vx, 0)}<small>m/s</small>` : '—';
    rows.te.innerHTML = on ? `${nf(r.Te, 0)}<small>K</small>` : '—';
    rows.isp.innerHTML = on ? `${nf(r.isp, 0)}<small>s</small>` : '—';
    rows.tw.innerHTML = on ? `${nf(r.tw, 0)}<small>: 1</small>` : '—';
    let st;
    let sub;
    if (!on) [st, sub] = ['PARADO', 'Sin flujo. Pulsa ENCENDER.'];
    else if (r.sep) [st, sub] = ['FLUJO SEPARADO', `pe < 0,4·pa: el chorro se despega de la pared a ${nf(r.xSep, 1)} m. Pasa al arrancar a nivel del mar.`];
    else if (r.expansion < 0.9) [st, sub] = ['SOBREEXPANDIDA', 'El gas sale más flojo que el aire: el chorro se estrecha. La tobera es larga para el vacío.'];
    else if (r.expansion < 1.15) [st, sub] = ['ADAPTADA', 'pe ≈ pa: el máximo empuje para esta tobera a esta altura.'];
    else [st, sub] = ['SUBEXPANDIDA', 'El gas sale con más presión que el aire: el chorro se abre en abanico.'];
    nState.textContent = st;
    nState.style.color = on && r.sep ? C.or : C.ink;
    nSub.textContent = sub;
    // buttons
    for (const v of VIEWS) btn[v].classList.toggle('on', f.view === v);
    for (const m of MODES) btn[m].classList.toggle('on', f.mode === m);
    for (const t of TOGGLES) btn[t].classList.toggle('on', !!f.toggles[t]);
    // note
    const nk = f.view + (f.view === 'plume' ? (r.expansion < 0.9 ? 'o' : 'u') : '');
    if (nk !== noteKey || f.view === 'plume') {
      noteKey = nk;
      const txt = f.view === 'plume' && r.expansion >= 0.9 ? `A ${nf(r.h / 1000, 0)} km el aire apenas empuja: el gas sale a ${bar(r.pe)} bar y el chorro se abre en un abanico enorme.` : f.notes[f.view];
      if (note.firstElementChild.textContent !== txt) note.firstElementChild.textContent = txt;
    }
    note.style.opacity = f.labels > 0.5 ? 1 : f.labels;
    // 05
    if (!f.skipChart) drawChart(r);
    chartR.innerHTML = `${nf(XE, 1)} m<br><br>INYECTOR → SALIDA`;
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
    // cursor
    const cu = f.cursor;
    cursor.style.transform = `translate(${cu.x - 2}px, ${cu.y - 2}px) scale(${cu.press ? 0.88 : 1})`;
    cursor.style.display = cu.x < 0 ? 'none' : 'block';
    ring.style.left = `${cu.ringX}px`;
    ring.style.top = `${cu.ringY}px`;
    ring.style.opacity = cu.ring;
    ring.style.transform = `scale(${1.6 - cu.ring * 0.6})`;
  };

  const res = {pr: 0, spr: 0};
  const fitCanvas = (c, w, h, key) => {
    const pr = Math.min(2, devicePixelRatio || 1);
    if (res[key] !== pr) {
      res[key] = pr;
      c.width = w * pr;
      c.height = h * pr;
    }
    return pr;
  };
  const drawSpark = (hist) => {
    const W = 258;
    const H = 46;
    const pr = fitCanvas(sp, W, H, 'spr');
    spx.setTransform(pr, 0, 0, pr, 0, 0);
    spx.clearRect(0, 0, W, H);
    spx.strokeStyle = C.line;
    spx.strokeRect(0.5, 0.5, W - 1, H - 1);
    if (hist.n < 2) return;
    const tEnd = hist.t[(hist.i - 1 + hist.cap) % hist.cap];
    spx.strokeStyle = C.or;
    spx.lineWidth = 1.8;
    spx.beginPath();
    for (let j = 0; j < hist.n; j++) {
      const k = (hist.i - hist.n + j + hist.cap) % hist.cap;
      const x = W - ((tEnd - hist.t[k]) / 8) * W;
      const y = H - 3 - (hist.F[k] / FMAX) * (H - 6);
      if (j) spx.lineTo(x, y);
      else spx.moveTo(x, y);
    }
    spx.stroke();
  };
  const drawChart = (r) => {
    const pr = fitCanvas(cv, CH.w, CH.h, 'pr');
    ctx.setTransform(pr, 0, 0, pr, 0, 0);
    ctx.clearRect(0, 0, CH.w, CH.h);
    const X = (x) => (x / XE) * (CH.w - 2) + 1;
    const H = CH.h;
    // the wall profile, mirrored around the middle
    const rm = F1.Re * 1.08;
    ctx.fillStyle = '#f1e8da';
    ctx.beginPath();
    ctx.moveTo(X(0), H / 2);
    for (let i = 0; i <= 120; i++) {
      const x = (i / 120) * XE;
      ctx.lineTo(X(x), H / 2 - (radiusAt(x) / rm) * (H / 2));
    }
    for (let i = 120; i >= 0; i--) {
      const x = (i / 120) * XE;
      ctx.lineTo(X(x), H / 2 + (radiusAt(x) / rm) * (H / 2));
    }
    ctx.closePath();
    ctx.fill();
    // throat and joint marks
    ctx.strokeStyle = C.faint;
    ctx.setLineDash([3, 3]);
    for (const x of [XT, XJ]) {
      ctx.beginPath();
      ctx.moveTo(X(x) + 0.5, 0);
      ctx.lineTo(X(x) + 0.5, H);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.fillStyle = C.mute;
    ctx.font = "8.5px 'JetBrains Mono'";
    ctx.fillText('GARGANTA · MACH 1', X(XT) + 4, 10);
    ctx.fillText('UNIÓN 10:1', X(XJ) + 4, 10);
    const on = r.k > 0.02;
    const line = (arr, scale, col, w, upTo) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = w;
      ctx.beginPath();
      for (let i = 0; i < NS; i++) {
        if (PROF.x[i] > upTo) break;
        const x = X(PROF.x[i]);
        const y = H - 2 - Math.min(1, arr[i] / scale) * (H - 4);
        if (i) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      ctx.stroke();
    };
    const upTo = r.sep ? r.xSep : XE + 1;
    ctx.globalAlpha = on ? 1 : 0.35;
    line(PROF.T, 1, C.blue, 1.6, XE + 1);
    line(PROF.p, 1, C.ink, 1.6, XE + 1);
    line(PROF.M, 4, C.or, 2.4, upTo);
    ctx.globalAlpha = 1;
    // where the outside air pressure sits on the p/pc scale: separation happens where the curve drops under 0.4 of it
    if (on) {
      const ya = H - 2 - Math.min(1, r.pa / r.pc) * (H - 4);
      ctx.strokeStyle = C.blue;
      ctx.setLineDash([2, 3]);
      ctx.beginPath();
      ctx.moveTo(0, ya);
      ctx.lineTo(CH.w, ya);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = C.blue;
      ctx.fillText('p AIRE / pc', CH.w - 70, ya - 3);
      if (r.sep) {
        ctx.fillStyle = C.or;
        ctx.fillRect(X(r.xSep) - 1, 0, 2, H);
        ctx.fillText('SEPARACIÓN', X(r.xSep) + 4, H - 6);
      }
    }
  };
  return {root: ui, btn, spots, sliders, update, CH};
}

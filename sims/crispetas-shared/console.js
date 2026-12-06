// The popcorn console, laid out at 1600 x 900: badge and title, one kernel opened up (its water, its steam pressure
// against the strength of its hull, the pop), the batch (popped, volume, expansion, unpopped), the controls, the live
// readings, the views and display toggles, the batch chart along the bottom (kettle and kernel temperature, pops per
// second, the last batch ghosted), a one-line note for the view, and callouts with leaders. update(f) redraws every
// live part from the frame's state; every number comes from crispetas.js.
import {P, POP_T} from './crispetas.js';

export const C = {ink: '#2a2521', mute: '#958a7c', faint: '#d9cdbb', line: '#eadfcd', panel: 'rgba(252,249,244,.95)', or: '#e3562a', blue: '#3c79a8'};
export const VIEWS = ['hero', 'front', 'kettle', 'bottom', 'pile'];
export const VIEW_LABEL = {hero: 'GENERAL', front: 'FRENTE', kettle: 'PAILA', bottom: 'FONDO', pile: 'CRISPETAS'};
export const MODES = ['section', 'glass', 'solid'];
export const MODE_LABEL = {section: 'CORTE', glass: 'CRISTAL', solid: 'SÓLIDO'};
export const TOGGLES = ['labels', 'orbit'];
export const TOGGLE_LABEL = {labels: 'ETIQUETAS', orbit: 'ÓRBITA'};
export const SLIDERS = {
  moist: {name: 'HUMEDAD DEL GRANO', min: 9, max: 17, snap: 0.1, unit: '%', fmt: (v) => v.toFixed(1).replace('.', ',')},
  power: {name: 'POTENCIA DE LA PAILA', min: 500, max: 1000, snap: 10, unit: 'W', fmt: (v) => v.toFixed(0)},
};
export const SHOT_MAX = 700;
const nf = (x, d = 0) => (Number.isFinite(x) ? x.toLocaleString('es-CO', {minimumFractionDigits: d, maximumFractionDigits: d}) : '—');
const LABELS = [
  ['kettle', 'PAILA', `ACERO INOXIDABLE · Ø ${nf(P.R * 200, 0)} cm`, [-190, -40]],
  ['heater', 'RESISTENCIA', `${nf(P.heater)} W BAJO EL FONDO`, [-190, 40]],
  ['oil', 'ACEITE', `${nf(P.oil * 1000)} g POR TANDA`, [-170, 10]],
  ['kernels', 'GRANOS', `${nf(P.N)} · ${nf(P.mk * 1000, 2)} g CADA UNO`, [90, 50]],
  ['stir', 'AGITADOR', `${nf(P.rpm)} rpm · NO DEJA QUE SE QUEMEN`, [90, -30]],
  ['motor', 'MOTOR DEL AGITADOR', 'VA SOBRE LA TAPA', [70, -70]],
  ['flaps', 'TAPAS', 'LAS CRISPETAS LAS LEVANTAN', [90, -50]],
  ['pivot', 'EJE DE VOLTEO', 'LA PAILA CUELGA DEL BORDE', [-200, -60]],
  ['handle', 'PALANCA', 'VOLTEA LA PAILA', [50, 30]],
  ['lamp', 'LÁMPARA', 'LAS MANTIENE CALIENTES Y SECAS', [-210, -60]],
  ['pile', 'CRISPETAS', `≈ ${nf(P.EV0)} cm³ POR GRAMO DE MAÍZ`, [-300, -100]],
  ['deck', 'BANDEJA', 'ACERO INOXIDABLE', [-150, 50]],
  ['drawer', 'CAJÓN', 'GRANOS SIN REVENTAR', [-170, 40]],
  ['switches', 'INTERRUPTORES', 'PAILA · AGITADOR · LUZ', [60, 40]],
  ['glass', 'VITRINA', 'DEJA VER Y GUARDA EL CALOR', [60, -60]],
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

// the kernel, opened: hull, the hard and the soft starch, the germ, and the drops of water in it
const DROPS = [[64, 44], [94, 40], [52, 70], [80, 58], [108, 66], [62, 98], [98, 96], [80, 84], [112, 92], [46, 88], [74, 112], [92, 116], [70, 30], [104, 112]];
const KERNEL = 'M80 18 C112 18 128 46 128 80 C128 112 104 136 80 140 C56 136 32 112 32 80 C32 46 48 18 80 18 Z';
const PUFF = [[80, 76, 34], [52, 58, 22], [110, 56, 24], [50, 100, 22], [112, 100, 23], [80, 40, 22], [80, 116, 22], [64, 76, 18], [98, 78, 18]];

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
  add(`<svg style="position:absolute;left:46px;top:10px" width="68" height="70" viewBox="0 0 68 70"><path d="M14 30 L20 66 H48 L54 30 Z" fill="none" stroke="#fff" stroke-width="2.6" stroke-linejoin="round"/><path d="M27 31 L29 66 M41 31 L39 66" stroke="#fff" stroke-width="2"/><g fill="none" stroke="#fff" stroke-width="2.2"><circle cx="20" cy="24" r="7"/><circle cx="33" cy="18" r="8"/><circle cx="47" cy="23" r="7"/><circle cx="27" cy="9" r="5.5"/><circle cx="41" cy="9" r="5.5"/></g></svg>`);
  add(`<div class="sm" style="position:absolute;left:182px;top:22px;letter-spacing:2.4px">ANATOMÍA DE UNA MÁQUINA</div>`);
  add(`<div style="position:absolute;left:181px;top:37px;font-size:33px;font-weight:700;letter-spacing:-.6px;line-height:1">Cómo funciona una máquina de crispetas <span style="color:${C.or};font-weight:400">/</span></div>`);
  add(`<div class="mo" style="position:absolute;left:182px;top:77px;font-size:11.4px;letter-spacing:2.2px;color:#6d6357">PAILA DE 8 oz · ${nf(P.heater)} W · ${nf(P.batch * 1000)} g DE MAÍZ · REVIENTA A ${nf(POP_T)} °C</div>`);
  add(`<div class="sm" style="position:absolute;left:1000px;top:49px;letter-spacing:2.6px;font-size:10px">ESTALLIDOS POR SEGUNDO</div>`);
  add(`<div class="mo" style="position:absolute;left:1218px;top:47px;color:${C.or};font-size:12px;letter-spacing:-1px">//////</div>`);
  const hdr = add(`<div style="position:absolute;left:1276px;top:34px;color:${C.or};font-size:39px;font-weight:700;letter-spacing:-.8px;line-height:1;width:200px;text-align:right"></div>`);
  add(`<div style="position:absolute;left:1494px;top:33px;width:1px;height:44px;background:${C.faint}"></div>`);
  add(`<div class="sm" style="position:absolute;left:1510px;top:34px;line-height:14px;letter-spacing:2.2px">POR<br>SEGUNDO<br>DE MÁQUINA</div>`);

  // ------------------------------------------------------------ 01 one kernel, opened up
  panel(28, 112, 290, 300, 'UN GRANO POR DENTRO', '01');
  const kSvg = add(`<svg style="position:absolute;left:44px;top:138px" width="258" height="158" viewBox="0 0 258 158"></svg>`);
  const kRows = {};
  [['T', 'TEMPERATURA DEL GRANO'], ['p', 'VAPOR / CÁSCARA']].forEach(([k, n], i) => {
    const y = 304 + i * 26;
    const r = add(`<div class="rd" style="left:44px;top:${y}px"><span class="sm">${n}</span><span class="v"></span></div>`);
    kRows[k] = r.lastElementChild;
    add(`<div style="position:absolute;left:44px;top:${y - 8}px;width:262px;height:1px;background:${C.line}"></div>`);
  });
  const kState = add(`<div class="mo" style="position:absolute;left:44px;top:356px;font-size:13px;font-weight:700;letter-spacing:.2px"></div>`);
  const kSub = add(`<div class="sm" style="position:absolute;left:44px;top:374px;white-space:normal;width:262px;line-height:13px;font-size:9px"></div>`);

  // ------------------------------------------------------------ 02 the batch
  panel(28, 424, 290, 300, 'LA TANDA', '02');
  const bBig = add(`<div class="mo" style="position:absolute;left:44px;top:456px;font-size:30px;font-weight:700;letter-spacing:-1.2px"></div>`);
  const bSub = add(`<div class="sm" style="position:absolute;left:46px;top:494px"></div>`);
  const term = (y, name, col, band, max) => {
    add(`<div class="sm" style="position:absolute;left:44px;top:${y}px;color:${C.ink};font-weight:700">${name}</div>`);
    const v = add(`<div class="mo" style="position:absolute;right:${1600 - 302}px;top:${y - 2}px;font-size:12px;font-weight:700"></div>`);
    add(`<div class="bar" style="left:44px;top:${y + 18}px;width:258px;background:${C.line}"></div>`);
    if (band) add(`<div class="bar" style="left:${44 + (band[0] / max) * 258}px;top:${y + 16}px;height:14px;width:${((band[1] - band[0]) / max) * 258}px;border:1px dashed ${C.or};box-sizing:border-box;background:rgba(227,86,42,.08)"></div>`);
    const b = add(`<div class="bar" style="left:44px;top:${y + 18}px;background:${col}"></div>`);
    return {v, b, max};
  };
  const tEV = term(518, 'EXPANSIÓN · cm³ POR g', C.or, [40, 48], 50);
  const tFail = term(556, 'SIN REVENTAR · ESPERADO', C.ink, null, 30);
  const bRows = {};
  [['vol', 'VOLUMEN DE CRISPETAS'], ['vap', 'VAPOR QUE SOLTARON'], ['drawer', 'EN EL CAJÓN · ACUMULADO']].forEach(([k, n], i) => {
    const y = 604 + i * 26;
    const r = add(`<div class="rd" style="left:44px;top:${y}px"><span class="sm">${n}</span><span class="v"></span></div>`);
    bRows[k] = r.lastElementChild;
    add(`<div style="position:absolute;left:44px;top:${y - 7}px;width:262px;height:1px;background:${C.line}"></div>`);
  });
  const verdict = add(`<div class="mo" style="position:absolute;left:44px;top:684px;font-size:12px;font-weight:700;letter-spacing:.2px;width:262px;white-space:normal;line-height:15px"></div>`);

  // ------------------------------------------------------------ 03 controls
  panel(1282, 112, 290, 196, 'MANDO', '03');
  button('load', 'ECHAR MAÍZ', 1296, 146, 126);
  button('dump', 'VOLTEAR PAILA', 1430, 146, 128);
  add(`<div class="sm" style="position:absolute;left:1296px;top:180px">${nf(P.batch * 1000)} g + ${nf(P.oil * 1000)} g DE ACEITE · TECLAS M · V</div>`);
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
    ['Tq', 'TEMP. DE LA PAILA'],
    ['Tm', 'TEMP. MEDIA DE LOS GRANOS'],
    ['heat', 'RESISTENCIA'],
    ['Q', 'CALOR QUE TOMA EL MAÍZ'],
    ['thermo', `TERMOSTATO ${nf(P.tOn)}–${nf(P.tOff)} °C`],
    ['rpm', 'AGITADOR'],
    ['t', 'DESDE QUE ENTRÓ EL MAÍZ'],
    ['clock', 'VELOCIDAD DE LA PÁGINA'],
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
  const bw = {hero: 74, front: 66, kettle: 60, bottom: 64, pile: 84, section: 64, glass: 74, solid: 66, labels: 86, orbit: 66};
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
  add(`<div class="sm" style="position:absolute;left:${BX0}px;top:706px">VISTAS · 1–5</div>`);
  add(`<div class="sm" style="position:absolute;left:${MX}px;top:706px">MODO · C X S</div>`);
  const note = add(`<div class="note"><span></span></div>`);

  // ------------------------------------------------------------ 05 the batch chart
  panel(28, 762, 1544, 120, 'LA TANDA SEGUNDO A SEGUNDO · TEMPERATURAS Y ESTALLIDOS', '05');
  const CH = {x: 200, y: 786, w: 1250, h: 88};
  const cv = add(`<canvas style="position:absolute;left:${CH.x}px;top:${CH.y}px;width:${CH.w}px;height:${CH.h}px"></canvas>`);
  const ctx = cv.getContext('2d');
  add(`<div class="mo" style="position:absolute;left:46px;top:796px;font-size:10px;line-height:17px;font-weight:700"><span style="color:${C.ink}">━ PAILA</span> <span style="color:${C.mute};font-weight:500">0–260 °C</span><br><span style="color:${C.blue}">━ UN GRANO</span> <span style="color:${C.mute};font-weight:500">0–260 °C</span><br><span style="color:${C.or}">━ ESTALLIDOS</span> <span style="color:${C.mute};font-weight:500">0–60 /s</span><br><span style="color:${C.mute};font-weight:500">┄ TANDA ANTERIOR</span></div>`);
  const chartR = add(`<div class="sm" style="position:absolute;left:1462px;top:790px;line-height:15px"></div>`);

  // ------------------------------------------------------------ callouts, cursor
  const lead = add(`<svg style="position:absolute;left:0;top:0" width="1600" height="900"></svg>`);
  const calls = LABELS.map(([k, t, s, off]) => {
    const n = add(`<div class="call"><b><i></i>${t}</b><span>${s}</span></div>`);
    return {k, n, off};
  });
  const cursor = add(`<svg class="cur" width="22" height="26" viewBox="0 0 22 26"><path d="M2 2 L2 21 L7 16.5 L10.5 24 L14 22.5 L10.6 15.2 L17 15 Z" fill="#fff" stroke="${C.ink}" stroke-width="1.6" stroke-linejoin="round"/></svg>`);
  const ring = add(`<div class="ring"></div>`);

  // ------------------------------------------------------------ the kernel drawing
  const mix = (a, b, k) => {
    const pa = a.match(/\w\w/g).map((h) => parseInt(h, 16));
    const pb = b.match(/\w\w/g).map((h) => parseInt(h, 16));
    return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * k)).join(',')})`;
  };
  const drawKernel = (r, T) => {
    const ratio = Math.min(1.05, r.kP / r.kBurst);
    // the gauge: steam pressure inside against the hull's strength, 0..12 bar
    const G = {x: 206, y: 82, r: 40};
    const ang = (v) => (-225 + (Math.min(12, Math.max(0, v)) / 12) * 270) * (Math.PI / 180);
    const pt = (a, rr) => `${(G.x + Math.cos(a) * rr).toFixed(1)} ${(G.y + Math.sin(a) * rr).toFixed(1)}`;
    const arc = (v0, v1, rr) => `M${pt(ang(v0), rr)} A${rr} ${rr} 0 ${ang(v1) - ang(v0) > Math.PI ? 1 : 0} 1 ${pt(ang(v1), rr)}`;
    const pb = r.kBurst / 1e5;
    const pv = r.kPopped ? 0 : r.kP / 1e5;
    let g = `<path d="${arc(0, 12, G.r)}" fill="none" stroke="${C.line}" stroke-width="7"/>`;
    g += `<path d="${arc(0, Math.max(0.01, pv), G.r)}" fill="none" stroke="${ratio > 0.85 ? C.or : C.blue}" stroke-width="7"/>`;
    g += `<line x1="${pt(ang(pb), G.r - 8).replace(' ', '" y1="')}" x2="${pt(ang(pb), G.r + 8).replace(' ', '" y2="')}" stroke="${C.ink}" stroke-width="2"/>`;
    g += `<text x="${G.x}" y="${G.y + 4}" text-anchor="middle" font-family="JetBrains Mono" font-weight="700" font-size="17" fill="${C.ink}">${nf(pv, 1)}</text>`;
    g += `<text x="${G.x}" y="${G.y + 18}" text-anchor="middle" font-family="JetBrains Mono" font-size="8" fill="${C.mute}" letter-spacing="1">bar DENTRO</text>`;
    g += `<text x="${G.x}" y="${G.y + 58}" text-anchor="middle" font-family="JetBrains Mono" font-size="8" fill="${C.ink}" letter-spacing="1">LA CÁSCARA</text>`;
    g += `<text x="${G.x}" y="${G.y + 68}" text-anchor="middle" font-family="JetBrains Mono" font-size="8" fill="${C.ink}" letter-spacing="1">AGUANTA ${nf(pb, 1)} bar</text>`;
    let k = '';
    if (!r.kPopped) {
      const s = 1 + 0.05 * Math.max(0, ratio);
      const hot = Math.min(1, Math.max(0, (r.kT - 25) / 155));
      const hull = mix('d68a1f', 'e3562a', Math.max(0, (ratio - 0.6) / 0.4));
      const shake = ratio > 0.8 ? Math.sin(T * 60) * 1.2 * (ratio - 0.8) * 5 : 0;
      k += `<g transform="translate(${80 + shake} 79) scale(${s}) translate(-80 -79)">`;
      k += `<path d="${KERNEL}" fill="${mix('f2c766', 'f0b04a', hot)}" stroke="${hull}" stroke-width="5"/>`;
      k += `<ellipse cx="80" cy="72" rx="27" ry="31" fill="${mix('f8e6b0', 'f6d690', hot)}"/>`;
      k += `<ellipse cx="80" cy="122" rx="13" ry="13" fill="#e3a640"/>`;
      // the water: drops that turn to vapour pockets as the pressure climbs
      const steam = Math.max(0, Math.min(1, (r.kT - 100) / 80));
      for (const [x, y] of DROPS) {
        const rr = 2.2 + 3.2 * steam * (0.7 + 0.3 * Math.sin(T * 5 + x));
        k += `<circle cx="${x}" cy="${y}" r="${rr.toFixed(2)}" fill="${mix('4e8fd0', 'ffffff', steam)}" stroke="${mix('4e8fd0', '3c79a8', steam)}" stroke-width="${(0.6 + steam).toFixed(2)}" opacity="${(0.85).toFixed(2)}"/>`;
      }
      k += `</g>`;
      k += `<text x="80" y="156" text-anchor="middle" font-family="JetBrains Mono" font-size="8" fill="${C.mute}" letter-spacing="1">CÁSCARA · ALMIDÓN · AGUA</text>`;
    } else {
      // popped: the starch has foamed out through the split hull
      const age = Math.min(1, (r.t - r.kPopT) / 1.2);
      const s = 0.55 + 0.45 * (1 - Math.pow(1 - age, 3));
      k += `<g transform="translate(80 78) scale(${s.toFixed(3)}) translate(-80 -78)">`;
      for (const [x, y, rr] of PUFF) k += `<circle cx="${x}" cy="${y}" r="${rr}" fill="#fbf0d2" stroke="${C.ink}" stroke-width="1.4"/>`;
      for (const [x, y, rr] of PUFF) k += `<circle cx="${x}" cy="${y}" r="${rr - 1.4}" fill="#fbf0d2"/>`;
      k += `<path d="M58 120 Q66 132 80 134 Q94 132 102 120" fill="none" stroke="#d68a1f" stroke-width="5" stroke-linecap="round"/>`;
      k += `<path d="M44 52 Q50 40 60 36" fill="none" stroke="#d68a1f" stroke-width="4" stroke-linecap="round"/>`;
      k += `</g>`;
      k += `<text x="80" y="156" text-anchor="middle" font-family="JetBrains Mono" font-size="8" fill="${C.mute}" letter-spacing="1">ESPUMA DE ALMIDÓN YA FIRME</text>`;
    }
    kSvg.innerHTML = k + g;
  };

  // ------------------------------------------------------------ update
  const PHASE = {
    empty: ['PAILA VACÍA', 'Aceite caliente esperando el maíz. Pulsa ECHAR MAÍZ.'],
    heat: ['CALENTANDO EL GRANO', 'El maíz frío enfrió la paila; la resistencia la recupera mientras los granos se calientan por dentro.'],
    pop: ['¡REVENTANDO!', 'Los granos que llegan a su presión estallan; el agitador va trayendo los demás al fondo caliente.'],
    done: ['YA CASI NO REVIENTAN', 'Hay que voltear la paila: si se quedan en el aceite caliente, se queman.'],
    dump: ['VOLTEANDO LA PAILA', 'Las crispetas caen a la bandeja; los granos sin reventar se van al cajón.'],
  };
  let noteKey = '';
  const update = (f) => {
    const r = f.r;
    hdr.textContent = nf(r.rate, 0);
    // 01
    drawKernel(r, f.T);
    kRows.T.innerHTML = `${nf(r.kT, 0)}<small>°C</small>`;
    kRows.p.innerHTML = r.kPopped ? `<span style="color:${C.or}">REVENTÓ</span>` : `${nf(r.kP / 1e5, 1)} / ${nf(r.kBurst / 1e5, 1)}<small>bar</small>`;
    let ks;
    let kss;
    if (r.kPopped) [ks, kss] = [`¡POP! A LOS ${nf(r.kPopT, 0)} s`, 'La cáscara cedió: el agua se hizo vapor e infló el almidón.'];
    else if (!r.full) [ks, kss] = ['ESPERANDO', 'Fuera de la paila, a temperatura ambiente.'];
    else if (r.kT < 100) [ks, kss] = ['CALENTÁNDOSE', 'El agua de adentro sigue líquida: aún no hay presión.'];
    else [ks, kss] = ['VAPOR A PRESIÓN', 'Pasó los 100 °C y no hierve: la cáscara la encierra.'];
    kState.textContent = ks;
    kState.style.color = r.kPopped ? C.or : C.ink;
    kSub.textContent = kss;
    // 02
    bBig.innerHTML = `${nf(r.nPop)} <span style="font-size:15px;color:${C.mute};font-weight:500">/ ${nf(r.N)} REVENTADOS</span>`;
    bBig.style.color = r.rate > 1 ? C.or : C.ink;
    bSub.textContent = `${nf(r.frac * 100, 0)} % · ${nf(r.volume, 1)} L DE CRISPETAS`;
    tEV.v.textContent = nf(r.ev, 0);
    tEV.b.style.width = `${Math.min(1, r.ev / tEV.max) * 258}px`;
    tFail.v.textContent = `${nf(r.fail * 100, 0)} %`;
    tFail.b.style.width = `${Math.min(1, (r.fail * 100) / tFail.max) * 258}px`;
    bRows.vol.innerHTML = `${nf(r.volume, 1)}<small>L</small>`;
    bRows.vap.innerHTML = `${nf(r.vapor, 1)}<small>g</small>`;
    bRows.drawer.innerHTML = `${nf(r.oldMaids)}<small>granos</small>`;
    let vt;
    if (r.ev >= 40 && r.fail < 0.06) vt = 'MAÍZ EN SU PUNTO: CRISPETAS GRANDES Y CASI SIN GRANOS SUELTOS.';
    else if (f.moist < P.m0) vt = 'MAÍZ MUY SECO: CRISPETAS CHICAS Y MÁS GRANOS SIN REVENTAR.';
    else vt = 'MAÍZ MUY HÚMEDO: CRISPETAS CHICAS, CORREOSAS Y MÁS GRANOS SUELTOS.';
    verdict.textContent = vt;
    verdict.style.color = r.ev >= 40 ? C.or : C.ink;
    // 03
    btn.load.classList.toggle('go', r.phase === 'empty');
    btn.dump.classList.toggle('go', r.phase === 'done' || r.phase === 'dump');
    for (const [k, s] of Object.entries(sliders)) {
      const v = f.sl[k];
      const kx = (v - s.min) / (s.max - s.min);
      s.fill.style.width = `${kx * s.w}px`;
      s.knob.style.left = `${kx * s.w}px`;
      s.val.textContent = `${s.fmt(v)} ${s.unit}`;
    }
    // 04
    rows.Tq.innerHTML = `${nf(r.Tq, 0)}<small>°C</small>`;
    rows.Tm.innerHTML = r.Tmean === null ? '—' : `${nf(r.Tmean, 0)}<small>°C</small>`;
    rows.heat.innerHTML = r.heat ? `<span style="color:${C.or}">${nf(r.power, 0)}</span><small>W</small>` : 'APAGADA';
    rows.Q.innerHTML = `${nf(r.Q, 0)}<small>W</small>`;
    rows.thermo.innerHTML = r.heat ? 'CALIENTA' : `<span style="color:${C.or}">EN PAUSA</span>`;
    rows.rpm.innerHTML = `${nf(r.rpm, 0)}<small>rpm</small>`;
    rows.t.innerHTML = r.full ? `${nf(r.t, 0)}<small>s</small>` : '—';
    rows.clock.innerHTML = `×${nf(P.speed)}<small>REAL</small>`;
    const [st, sub] = PHASE[r.phase];
    nState.textContent = st;
    nState.style.color = r.phase === 'pop' ? C.or : C.ink;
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
    if (!f.skipChart) drawChart(f.shot, f.prev);
    chartR.innerHTML = `${r.full ? nf(r.t, 0) : '—'} s<br><br>DE MÁQUINA`;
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

  let res = 0;
  const drawChart = (shot, prev) => {
    const pr = Math.min(2, devicePixelRatio || 1);
    if (res !== pr) {
      res = pr;
      cv.width = CH.w * pr;
      cv.height = CH.h * pr;
    }
    ctx.setTransform(pr, 0, 0, pr, 0, 0);
    ctx.clearRect(0, 0, CH.w, CH.h);
    const H = CH.h;
    const last = (s) => (s && s.n ? s.t[s.n - 1] : 0);
    const Tmax = Math.max(180, Math.ceil((last(shot) + 15) / 30) * 30, Math.ceil(last(prev) / 30) * 30);
    const X = (t) => (t / Tmax) * (CH.w - 2) + 1;
    const Y = (v, max) => H - 2 - Math.min(1, Math.max(0, v) / max) * (H - 4);
    ctx.font = "8.5px 'JetBrains Mono'";
    for (let s = 0; s <= Tmax; s += 10) {
      ctx.strokeStyle = s % 30 ? '#f3ece1' : C.line;
      ctx.beginPath();
      ctx.moveTo(X(s) + 0.5, 0);
      ctx.lineTo(X(s) + 0.5, H);
      ctx.stroke();
      if (s % 30 === 0 && s) {
        ctx.fillStyle = C.mute;
        ctx.fillText(`${s} s`, X(s) + 3, H - 4);
      }
    }
    // where a kernel pops
    ctx.strokeStyle = C.or;
    ctx.setLineDash([2, 4]);
    ctx.beginPath();
    ctx.moveTo(0, Y(POP_T, 260) + 0.5);
    ctx.lineTo(CH.w, Y(POP_T, 260) + 0.5);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = C.or;
    ctx.fillText(`REVIENTA · ${nf(POP_T)} °C`, CH.w - 118, Y(POP_T, 260) - 3);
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
      line(prev, prev.Tq, 260, C.ink, 1.2, true);
      line(prev, prev.rate, 60, C.or, 1.4, true);
      ctx.globalAlpha = 1;
    }
    line(shot, shot.Tq, 260, C.ink, 1.6);
    line(shot, shot.Tk, 260, C.blue, 1.6);
    line(shot, shot.rate, 60, C.or, 2.4);
  };
  return {root: ui, btn, spots, sliders, update, CH};
}

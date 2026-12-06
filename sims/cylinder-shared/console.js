// The cylinder console, laid out at 1600 x 900: badge and title, the two chambers' gauges, the force balance, the 5/2
// valve as its ISO symbol (it slides with the spool), the controls, the live readings, the views and display toggles,
// a strip chart of both pressures and the stroke along the bottom, and callouts with leaders into the machine.
// update(f) redraws every live part from the frame's state; every number comes from pneu.js.
import {P} from './pneu.js';

export const C = {ink: '#2a2521', mute: '#958a7c', faint: '#d9cdbb', line: '#eadfcd', panel: 'rgba(252,249,244,.95)', or: '#e3562a', blue: '#3c79a8'};
export const VIEWS = ['hero', 'side', 'piston', 'cushion', 'valve'];
export const VIEW_LABEL = {hero: 'GENERAL', side: 'LATERAL', piston: 'PISTÓN', cushion: 'AMORTIGUACIÓN', valve: 'VÁLVULA'};
export const MODES = ['glass', 'section', 'solid'];
export const MODE_LABEL = {glass: 'CRISTAL', section: 'CORTE', solid: 'SÓLIDO'};
export const TOGGLES = ['labels', 'orbit'];
export const TOGGLE_LABEL = {labels: 'ETIQUETAS', orbit: 'ÓRBITA'};
export const SLIDERS = {
  ps: {name: 'PRESIÓN', min: 2, max: 8, unit: 'bar', fmt: (v) => v.toFixed(1)},
  load: {name: 'CARGA', min: 0, max: 40, unit: 'kg', fmt: (v) => v.toFixed(0), snap: 5},
  reg: {name: 'REGULADOR', min: 5, max: 100, unit: '%', fmt: (v) => v.toFixed(0)},
  slow: {name: 'TIEMPO', min: 0.05, max: 1, unit: '×', fmt: (v) => v.toFixed(2)},
};
const LABELS = [
  // key, title, sub, screen offset of the label from its anchor
  ['camA', 'CÁMARA A', 'EMPUJA EL AVANCE', [-40, -118]],
  ['camB', 'CÁMARA B', 'EMPUJA EL RETROCESO', [-30, -150]],
  ['piston', 'PISTÓN', 'IMÁN PARA LOS SENSORES', [-60, 108]],
  ['seal', 'JUNTAS DE LABIO', 'UNA POR CADA LADO', [-210, 70]],
  ['rod', 'VÁSTAGO Ø20', 'CROMADO DURO', [20, 96]],
  ['portA', 'PUERTO A', 'G1/8 · ENTRADA TRASERA', [-150, -40]],
  ['portB', 'PUERTO B', 'G1/8 · ENTRADA DELANTERA', [70, -34]],
  ['cushion', 'AMORTIGUACIÓN', 'COLCHÓN DE AIRE 18 mm', [70, 120]],
  ['valve', 'VÁLVULA 5/2', 'SOLENOIDE + MUELLE', [70, -100]],
  ['load', 'CARGA', 'PLACAS DE 5 kg', [40, 70]],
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
`;
const el = (h) => {
  const d = document.createElement('div');
  d.innerHTML = h.trim();
  return d.firstElementChild;
};
const bar = (p_g) => p_g / 1e5;
const f1 = (x) => (Number.isFinite(x) ? x.toFixed(1) : '—');
const f2 = (x) => (Number.isFinite(x) ? x.toFixed(2) : '—');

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
  add(`<svg style="position:absolute;left:24px;top:22px" width="112" height="46" viewBox="0 0 112 46"><rect x="2" y="9" width="64" height="28" rx="2" fill="none" stroke="#fff" stroke-width="2.4"/><rect x="26" y="11" width="7" height="24" fill="#fff"/><path d="M33 23 H104" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="M10 9 V2 M58 9 V2" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><path d="M14 23 h6 M46 23 h6" stroke="#fff" stroke-width="1.6" stroke-dasharray="2 2"/></svg>`);
  add(`<div class="sm" style="position:absolute;left:182px;top:22px;letter-spacing:2.4px">ANATOMÍA DE UNA MÁQUINA</div>`);
  add(`<div style="position:absolute;left:181px;top:37px;font-size:33px;font-weight:700;letter-spacing:-.6px;line-height:1">Cilindro neumático de doble efecto <span style="color:${C.or};font-weight:400">/</span></div>`);
  add(`<div class="mo" style="position:absolute;left:182px;top:77px;font-size:11.4px;letter-spacing:2.2px;color:#6d6357">ISO 15552 · Ø50 × 200 mm · VÁSTAGO Ø20 · VÁLVULA 5/2 MONOESTABLE</div>`);
  add(`<div class="sm" style="position:absolute;left:1046px;top:49px;letter-spacing:2.6px;font-size:10px">AIRE A AMBOS LADOS DEL PISTÓN</div>`);
  add(`<div class="mo" style="position:absolute;left:1342px;top:47px;color:${C.or};font-size:12px;letter-spacing:-1px">//////</div>`);
  add(`<div style="position:absolute;left:1400px;top:34px;color:${C.or};font-size:39px;font-weight:700;letter-spacing:-.8px;line-height:1">Ø50</div>`);
  add(`<div style="position:absolute;left:1494px;top:33px;width:1px;height:44px;background:${C.faint}"></div>`);
  add(`<div class="sm" style="position:absolute;left:1510px;top:34px;line-height:14px;letter-spacing:2.2px">PISTÓN<br>VÁSTAGO<br>VÁLVULA</div>`);

  // ------------------------------------------------------------ 01 chambers
  panel(28, 112, 290, 236, 'CÁMARAS', '01');
  const gauge = (x, name, col) => {
    add(`<div class="sm" style="position:absolute;left:${x}px;top:146px;color:${C.ink};font-weight:700">${name}</div>`);
    add(`<div style="position:absolute;left:${x}px;top:166px;width:30px;height:150px;border:1px solid ${C.line};border-radius:3px;background:#fbf8f2"></div>`);
    const fill = add(`<div style="position:absolute;left:${x + 1}px;width:30px;border-radius:0 0 3px 3px;background:${col}"></div>`);
    const supply = add(`<div style="position:absolute;left:${x - 4}px;width:40px;height:0;border-top:1.5px dashed ${C.ink}"></div>`);
    const val = add(`<div class="mo" style="position:absolute;left:${x + 40}px;top:236px;font-size:27px;font-weight:700;letter-spacing:-1px"></div>`);
    add(`<div class="sm" style="position:absolute;left:${x + 41}px;top:268px">BAR (MANOM.)</div>`);
    const st = add(`<div class="mo" style="position:absolute;left:${x + 41}px;top:290px;font-size:10px;font-weight:700;letter-spacing:1.3px"></div>`);
    return {fill, supply, val, st};
  };
  const gA = gauge(46, 'A · TRASERA', C.or);
  const gB = gauge(178, 'B · DELANTERA', C.blue);
  for (let i = 0; i <= 10; i += 2) add(`<div class="mo" style="position:absolute;left:30px;top:${312 - i * 15}px;font-size:7.5px;color:${C.mute}">${i}</div>`);
  add(`<div class="sm" style="position:absolute;left:46px;top:326px">ESCALA 0–10 BAR · - - - ALIMENTACIÓN</div>`);

  // ------------------------------------------------------------ 02 force
  panel(28, 360, 290, 176, 'FUERZA EN EL PISTÓN', '02');
  const fNet = add(`<div class="mo" style="position:absolute;left:44px;top:392px;font-size:30px;font-weight:700;letter-spacing:-1px"></div>`);
  const fDir = add(`<div class="sm" style="position:absolute;left:46px;top:430px"></div>`);
  add(`<div class="mo" style="position:absolute;left:44px;top:452px;font-size:10px;line-height:17px;color:#5d544a;letter-spacing:.3px">F = p<sub>A</sub>·A − p<sub>B</sub>·(A − a)<br><span style="color:${C.mute}">A = ${(P.A1 * 1e4).toFixed(2)} cm² · A − a = ${(P.A2 * 1e4).toFixed(2)} cm²</span></div>`);
  const fTh = add(`<div class="mo" style="position:absolute;left:44px;top:492px;font-size:10px;line-height:16px;letter-spacing:.3px"></div>`);

  // ------------------------------------------------------------ 03 valve symbol
  panel(28, 548, 290, 176, 'VÁLVULA 5/2', '03');
  const sym = add(`<svg style="position:absolute;left:40px;top:578px" width="266" height="110" viewBox="0 0 266 110"></svg>`);
  const vTxt = add(`<div class="mo" style="position:absolute;left:44px;top:694px;font-size:10px;font-weight:700;letter-spacing:1.2px"></div>`);

  // ------------------------------------------------------------ 04 controls
  panel(1282, 112, 290, 292, 'MANDO', '04');
  button('extend', 'AVANCE', 1296, 146, 84);
  button('retract', 'RETROCESO', 1386, 146, 92);
  button('cycle', 'CICLO', 1484, 146, 74);
  add(`<div class="sm" style="position:absolute;left:1296px;top:180px">BOBINA 14 · A · R · C</div>`);
  const sliders = {};
  Object.entries(SLIDERS).forEach(([k, s], i) => {
    const y = 214 + i * 46;
    add(`<div class="sm" style="position:absolute;left:1296px;top:${y}px;color:${C.ink};font-weight:700">${s.name}</div>`);
    const val = add(`<div class="mo" style="position:absolute;right:${1600 - 1558}px;top:${y - 2}px;font-size:12px;font-weight:700"></div>`);
    const tr = add(`<div class="sl" style="left:1298px;top:${y + 22}px;width:258px"><b></b><i></i></div>`);
    sliders[k] = {...s, x: 1298, w: 258, y: y + 23, val, fill: tr.firstElementChild, knob: tr.lastElementChild};
    spots[k] = [1298, y + 23];
  });

  // ------------------------------------------------------------ 05 readings
  panel(1282, 416, 290, 308, 'LECTURAS', '05');
  const rows = {};
  const ROWS = [
    ['x', 'CARRERA'],
    ['v', 'VELOCIDAD'],
    ['tOut', 'T. AVANCE'],
    ['tIn', 'T. RETROCESO'],
    ['vmax', 'V. MÁX. ÚLTIMA'],
    ['nl', 'AIRE / CICLO'],
    ['q', 'CAUDAL AHORA'],
  ];
  ROWS.forEach(([k, n], i) => {
    const y = 450 + i * 30;
    const r = add(`<div class="rd" style="left:1296px;top:${y}px"><span class="sm">${n}</span><span class="v"></span></div>`);
    rows[k] = r.lastElementChild;
    if (i) add(`<div style="position:absolute;left:1296px;top:${y - 8}px;width:262px;height:1px;background:${C.line}"></div>`);
  });
  const xBar = add(`<div style="position:absolute;left:1296px;top:470px;height:2px;background:${C.or}"></div>`);
  add(`<div style="position:absolute;left:1296px;top:470px;width:262px;height:2px;background:${C.line};z-index:-1"></div>`);
  const sens = add(`<div class="mo" style="position:absolute;left:1296px;top:666px;font-size:10px;font-weight:700;letter-spacing:1.2px"></div>`);
  const nlTh = add(`<div class="sm" style="position:absolute;left:1296px;top:690px"></div>`);

  // ------------------------------------------------------------ views and display
  const BX0 = 342;
  let bx = BX0;
  const bw = {hero: 80, side: 78, piston: 74, cushion: 120, valve: 80, glass: 78, section: 66, solid: 70, labels: 90, orbit: 70};
  for (const v of VIEWS) {
    button(v, VIEW_LABEL[v], bx, 724, bw[v]);
    bx += bw[v] + 6;
  }
  bx += 14;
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
  add(`<div class="sm" style="position:absolute;left:${BX0 + 452}px;top:706px">MODO · G S O</div>`);

  // ------------------------------------------------------------ 06 strip chart
  panel(28, 762, 1544, 120, 'PRESIONES Y CARRERA · ÚLTIMOS 4 s', '06');
  const CH = {x: 110, y: 790, w: 1340, h: 80};
  const cv = add(`<canvas style="position:absolute;left:${CH.x}px;top:${CH.y}px;width:${CH.w}px;height:${CH.h}px"></canvas>`);
  const ctx = cv.getContext('2d');
  add(`<div class="mo" style="position:absolute;left:46px;top:800px;font-size:10px;line-height:17px;font-weight:700"><span style="color:${C.or}">━ p A</span><br><span style="color:${C.blue}">━ p B</span><br><span style="color:${C.ink}">━ carrera</span></div>`);
  add(`<div class="sm" style="position:absolute;left:1462px;top:790px;line-height:15px">200 mm<br>10 bar<br><br><br>0</div>`);

  // ------------------------------------------------------------ callouts, cursor
  const lead = add(`<svg style="position:absolute;left:0;top:0" width="1600" height="900"></svg>`);
  const calls = LABELS.map(([k, t, s, off]) => {
    const n = add(`<div class="call"><b><i></i>${t}</b><span>${s}</span></div>`);
    return {k, n, off};
  });
  const cursor = add(`<svg class="cur" width="22" height="26" viewBox="0 0 22 26"><path d="M2 2 L2 21 L7 16.5 L10.5 24 L14 22.5 L10.6 15.2 L17 15 Z" fill="#fff" stroke="${C.ink}" stroke-width="1.6" stroke-linejoin="round"/></svg>`);
  const ring = add(`<div class="ring"></div>`);

  // ------------------------------------------------------------ the valve symbol: two squares slide under fixed ports
  const SQ = 62;
  const SX = 40; // left edge of the left square with the spring in charge (the right square sits under the ports)
  const arrow = (x0, y0, x1, y1, col) => {
    const a = Math.atan2(y1 - y0, x1 - x0);
    const hx = x1 - 7 * Math.cos(a);
    const hy = y1 - 7 * Math.sin(a);
    return `<line x1="${x0}" y1="${y0}" x2="${hx}" y2="${hy}" stroke="${col}" stroke-width="1.6"/><path d="M${x1} ${y1} L${hx + 4 * Math.sin(a)} ${hy - 4 * Math.cos(a)} L${hx - 4 * Math.sin(a)} ${hy + 4 * Math.cos(a)} Z" fill="${col}"/>`;
  };
  // port positions inside a square (x from its left edge): top 4 at 0.25, 2 at 0.75; bottom 5 at 0.1, 1 at 0.5, 3 at 0.9
  const pX = {4: 0.25, 2: 0.75, 5: 0.12, 1: 0.5, 3: 0.88};
  const squares = (off, on) => {
    const y0 = 24;
    const y1 = y0 + SQ * 0.82;
    const L = SX + off;
    const R = L + SQ;
    const X = (sq, k) => sq + pX[k] * SQ;
    const ink = C.ink;
    let s = `<rect x="${L}" y="${y0}" width="${SQ}" height="${y1 - y0}" fill="${on ? '#fff6f0' : '#fffdf9'}" stroke="${ink}" stroke-width="1.4"/><rect x="${R}" y="${y0}" width="${SQ}" height="${y1 - y0}" fill="${on ? '#fffdf9' : '#f3f6f9'}" stroke="${ink}" stroke-width="1.4"/>`;
    // coil on: 1→4, 2→3 · spring: 1→2, 4→5
    s += arrow(X(L, 1), y1, X(L, 4), y0, C.or) + arrow(X(L, 2), y0, X(L, 3), y1, C.blue);
    s += arrow(X(R, 1), y1, X(R, 2), y0, C.or) + arrow(X(R, 4), y0, X(R, 5), y1, C.blue);
    // closed-off exhaust tees
    s += `<path d="M${X(L, 5) - 4} ${y1 - 7} h8 M${X(L, 5)} ${y1} v-7" stroke="${ink}" stroke-width="1.4"/><path d="M${X(R, 3) - 4} ${y1 - 7} h8 M${X(R, 3)} ${y1} v-7" stroke="${ink}" stroke-width="1.4"/>`;
    // solenoid (left) and spring (right)
    s += `<rect x="${L - 22}" y="${y0 + 10}" width="16" height="${y1 - y0 - 20}" fill="${on ? C.or : '#fffdf9'}" stroke="${ink}" stroke-width="1.4"/><line x1="${L - 6}" y1="${(y0 + y1) / 2}" x2="${L}" y2="${(y0 + y1) / 2}" stroke="${ink}" stroke-width="1.4"/><line x1="${L - 18}" y1="${y1 - 12}" x2="${L - 10}" y2="${y0 + 12}" stroke="${on ? '#fff' : ink}" stroke-width="1.4"/>`;
    let zig = `M${R + SQ} ${(y0 + y1) / 2}`;
    for (let i = 0; i < 6; i++) zig += ` L${R + SQ + 4 + i * 4} ${(y0 + y1) / 2 + (i % 2 ? 7 : -7)}`;
    s += `<path d="${zig}" fill="none" stroke="${ink}" stroke-width="1.3"/>`;
    return s;
  };
  const symFixed = (pA, pB) => {
    // the pipe stubs stay with the body: they line up with whichever square sits under them
    const y0 = 24;
    const y1 = y0 + SQ * 0.82;
    const x = (k) => SX + SQ + pX[k] * SQ;
    const tA = `<text x="${x(4) - 4}" y="10" font-size="9" font-family="JetBrains Mono" font-weight="700" text-anchor="end" fill="${C.or}">A · 4</text>`;
    const tB = `<text x="${x(2) + 4}" y="10" font-size="9" font-family="JetBrains Mono" font-weight="700" text-anchor="start" fill="${C.blue}">2 · B</text>`;
    const stub = (k, ya, yb) => `<line x1="${x(k)}" y1="${ya}" x2="${x(k)}" y2="${yb}" stroke="${C.ink}" stroke-width="1.6"/>`;
    const lbl = (k, y) => `<text x="${x(k)}" y="${y}" font-size="8.5" font-family="JetBrains Mono" text-anchor="middle" fill="${C.mute}">${k}</text>`;
    let s = tA + tB + stub(4, 14, y0) + stub(2, 14, y0) + stub(5, y1, y1 + 12) + stub(1, y1, y1 + 16) + stub(3, y1, y1 + 12);
    s += `<path d="M${x(5) - 5} ${y1 + 12} l5 7 l5 -7 Z M${x(3) - 5} ${y1 + 12} l5 7 l5 -7 Z" fill="none" stroke="${C.ink}" stroke-width="1.2"/>`;
    s += `<circle cx="${x(1)}" cy="${y1 + 20}" r="4" fill="none" stroke="${C.ink}" stroke-width="1.3"/><circle cx="${x(1)}" cy="${y1 + 20}" r="1.4" fill="${C.ink}"/>`;
    s += lbl(5, y1 + 30) + lbl(3, y1 + 30) + `<text x="${x(1) + 9}" y="${y1 + 24}" font-size="8.5" font-family="JetBrains Mono" fill="${C.mute}">1 · P</text>`;
    void pA;
    void pB;
    return s;
  };

  // ------------------------------------------------------------ update
  const chartRes = {pr: 0};
  let lastSym = -1;
  const update = (f) => {
    const r = f.r;
    // 01 gauges
    const sup = f.prm.ps_g / 1e5;
    for (const [g, p, active, cush] of [[gA, bar(r.pA_g), r.u === 1, r.cush1], [gB, bar(r.pB_g), r.u === 0, r.cush2]]) {
      const h = Math.max(0, Math.min(150, (p / 10) * 150));
      g.fill.style.top = `${317 - h}px`;
      g.fill.style.height = `${h}px`;
      g.fill.style.opacity = active ? 1 : 0.55;
      g.supply.style.top = `${317 - (sup / 10) * 150}px`;
      g.val.textContent = p.toFixed(2);
      g.val.style.color = active ? C.ink : '#6d6357';
      g.st.textContent = cush ? 'AMORTIGUANDO' : active ? 'ALIMENTADA' : p > 0.15 ? 'A ESCAPE' : 'ATMÓSFERA';
      g.st.style.color = cush ? C.or : active ? C.ink : C.mute;
    }
    // 02 force
    fNet.textContent = `${r.F >= 0 ? '+' : '−'}${Math.abs(r.F).toFixed(0)} N`;
    fNet.style.color = Math.abs(r.F) > 40 ? C.or : C.ink;
    fDir.textContent = Math.abs(r.F) < 40 ? 'EQUILIBRIO · LAS JUNTAS LO SUJETAN' : r.F > 0 ? 'NETA HACIA FUERA →' : '← NETA HACIA DENTRO';
    fTh.innerHTML = `AVANCE   ${sup.toFixed(1)} bar × ${(P.A1 * 1e4).toFixed(2)} = <b>${r.Fout.toFixed(0)} N</b><br>RETROCESO ${sup.toFixed(1)} bar × ${(P.A2 * 1e4).toFixed(2)} = <b>${r.Fin.toFixed(0)} N</b>`;
    // 03 valve
    const key = Math.round(r.spool * 40);
    if (key !== lastSym) {
      lastSym = key;
      sym.innerHTML = squares(r.spool * SQ, r.spool > 0.5) + symFixed();
    }
    vTxt.innerHTML = r.u ? `<span style="color:${C.or}">BOBINA 14 ON</span> · P→A · B→ESCAPE` : `<span style="color:${C.blue}">MUELLE</span> · P→B · A→ESCAPE`;
    // 04 controls
    btn.extend.classList.toggle('go', r.u === 1 && !f.cycle);
    btn.retract.classList.toggle('go', r.u === 0 && !f.cycle);
    btn.cycle.classList.toggle('go', !!f.cycle);
    for (const [k, s] of Object.entries(sliders)) {
      const v = f.sl[k];
      const kx = (v - s.min) / (s.max - s.min);
      s.fill.style.width = `${kx * s.w}px`;
      s.knob.style.left = `${kx * s.w}px`;
      s.val.textContent = `${s.fmt(v)} ${s.unit}`;
    }
    // 05 readings
    const xmm = r.x * 1000;
    rows.x.innerHTML = `${xmm.toFixed(1)}<small>mm</small>`;
    xBar.style.width = `${(r.x / P.L) * 262}px`;
    rows.v.innerHTML = `${(Math.abs(r.v) < 1e-3 ? 0 : r.v).toFixed(2)}<small>m/s</small>`;
    rows.tOut.innerHTML = `${f2(r.tOut)}<small>s</small>`;
    rows.tIn.innerHTML = `${f2(r.tIn)}<small>s</small>`;
    rows.vmax.innerHTML = `${f2(r.vmax)}<small>m/s</small>`;
    rows.nl.innerHTML = `${f2(r.cycNL)}<small>NL</small>`;
    rows.q.innerHTML = `${f1(r.qNLmin)}<small>NL/min</small>`;
    const dot = (on) => `<span style="color:${on ? C.or : C.faint}">●</span>`;
    sens.innerHTML = `SENSORES  ${dot(r.sensA)} DENTRO   ${dot(r.sensB)} FUERA`;
    nlTh.textContent = `TEÓRICO ${r.thNL.toFixed(2)} NL · (A + A−a)·L·p/p0`;
    // buttons
    for (const v of VIEWS) btn[v].classList.toggle('on', f.view === v);
    for (const m of MODES) btn[m].classList.toggle('on', f.mode === m);
    for (const t of TOGGLES) btn[t].classList.toggle('on', !!f.toggles[t]);
    // 06 chart
    if (!f.skipChart) drawChart(f.hist);
    // callouts
    let svg = '';
    const la = f.labels;
    for (const c of calls) {
      const p = f.proj[c.k];
      const show = la > 0.01 && p && p[0] > 330 && p[0] < 1270 && p[1] > 100 && p[1] < 700 && !(f.hideLabels || []).includes(c.k);
      if (!show) {
        c.n.style.display = 'none';
        continue;
      }
      const lx = Math.min(1150, Math.max(345, p[0] + c.off[0]));
      const ly = Math.min(680, Math.max(110, p[1] + c.off[1]));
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
  const drawChart = (hist) => {
    const pr = Math.min(2, devicePixelRatio || 1);
    if (chartRes.pr !== pr) {
      chartRes.pr = pr;
      cv.width = CH.w * pr;
      cv.height = CH.h * pr;
    }
    ctx.setTransform(pr, 0, 0, pr, 0, 0);
    ctx.clearRect(0, 0, CH.w, CH.h);
    ctx.strokeStyle = C.line;
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = Math.round((i / 4) * (CH.h - 1)) + 0.5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(CH.w, y);
      ctx.stroke();
    }
    const n = hist.n;
    if (n < 2) return;
    const tEnd = hist.t[(hist.i - 1 + hist.cap) % hist.cap];
    const X = (t) => CH.w - ((tEnd - t) / 4) * CH.w;
    // second ticks
    ctx.fillStyle = C.mute;
    ctx.font = "8px 'JetBrains Mono'";
    for (let s = Math.ceil(tEnd - 4); s <= tEnd; s++) {
      const x = X(s);
      ctx.fillRect(x, CH.h - 4, 1, 4);
    }
    const line = (arr, scale, col, w) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = w;
      ctx.beginPath();
      for (let j = 0; j < n; j++) {
        const k = (hist.i - n + j + hist.cap) % hist.cap;
        const x = X(hist.t[k]);
        const y = CH.h - 1 - Math.min(1, Math.max(0, arr[k] / scale)) * (CH.h - 2);
        if (j) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      ctx.stroke();
    };
    line(hist.x, P.L, C.ink, 1.4);
    line(hist.pB, 10, C.blue, 2);
    line(hist.pA, 10, C.or, 2);
  };
  return {root: ui, btn, spots, sliders, update, CH};
}

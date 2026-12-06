// The furnace console, laid out at 1600 x 900: the badge and title, the heat cycle dial, the live readings, how it
// works, the views and display toggles, the heat chart along the bottom (it doubles as a scrubber in the live page),
// and the labels with leaders into the machine. update(s) redraws every live part from the frame's state.
import {
  arcLenAt, currentAt, E_HEAT, energyAt, F, HEAT, KWH_T, liquidAt, powerAt, scrapAt, T, T_FLAT, T_TAP, tempAt, voltAt, wrapHeat,
} from './arc.js';

export const C = {ink: '#2a2521', mute: '#958a7c', faint: '#d9cdbb', line: '#eadfcd', panel: 'rgba(252,249,244,.95)', or: '#e3562a', green: '#2fa36b', blue: '#3c79a8'};
export const VIEWS = ['hero', 'charge', 'roof', 'bath', 'tap', 'side'];
export const VIEW_LABEL = {hero: 'GENERAL', charge: 'CARGA', roof: 'ELECTRODOS', bath: 'BAÑO', tap: 'SANGRADO', side: 'LATERAL'};
export const DISPLAY = ['labels', 'xray', 'section', 'orbit'];
export const DISPLAY_LABEL = {labels: 'ETIQUETAS', xray: 'RAYOS X', section: 'CORTE', orbit: 'ÓRBITA'};
const CSS = `
#app{font-family:Inter,system-ui,sans-serif;color:${C.ink};-webkit-font-smoothing:antialiased;font-variant-numeric:tabular-nums}
.ui{position:absolute;inset:0;pointer-events:none}
.mo{font-family:'JetBrains Mono',ui-monospace,monospace}
.cp{position:absolute;background:${C.panel};border:1px solid ${C.line};border-radius:6px;box-shadow:0 2px 10px rgba(120,90,50,.08)}
.ph{position:absolute;display:flex;align-items:center;gap:9px;font:700 11px 'JetBrains Mono',monospace;letter-spacing:1.8px}
.ph i{display:block;width:3px;height:13px;background:${C.or}}
.pn{position:absolute;font:500 10px 'JetBrains Mono',monospace;color:${C.mute};letter-spacing:1px}
.sm{font:500 9.6px 'JetBrains Mono',monospace;letter-spacing:1.5px;color:${C.mute};text-transform:uppercase;white-space:nowrap}
.bt{position:absolute;height:23px;padding:0 9px;display:flex;align-items:center;justify-content:center;border:1px solid ${C.faint};border-radius:4px;background:#fffdf9;font:700 9.8px 'JetBrains Mono',monospace;letter-spacing:1.2px;color:${C.ink};white-space:nowrap;box-sizing:border-box}
.call{position:absolute;white-space:nowrap}
.call b{display:inline-flex;align-items:center;gap:6px;font:700 10.4px 'JetBrains Mono',monospace;letter-spacing:1.2px;color:${C.ink};background:rgba(252,249,244,.82);padding:1px 4px 1px 2px;border-radius:2px}
.call b i{display:block;width:6px;height:6px;background:${C.or}}
.call span{display:table;background:rgba(252,249,244,.7);font:500 8.8px 'JetBrains Mono',monospace;letter-spacing:1.1px;color:#7d7266;margin-top:2px;padding-left:2px}
.cur{position:absolute;left:0;top:0;z-index:50;filter:drop-shadow(0 1px 2px rgba(0,0,0,.3))}
.ring{position:absolute;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;border:1.5px solid ${C.or};opacity:0;z-index:49}
`;
const el = (h) => {
  const d = document.createElement('div');
  d.innerHTML = h.trim();
  return d.firstElementChild;
};
const TAU = Math.PI * 2;
const fmt = (x, d = 0) => x.toFixed(d).replace('.', ',');
const mmss = (tm) => {
  const t = wrapHeat(tm);
  const m = Math.floor(t);
  return `${String(m).padStart(2, '0')}:${String(Math.floor((t - m) * 60)).padStart(2, '0')}`;
};

// the curves the heat chart draws, normalised 0..1 per lane
export const LANES = [
  {key: 'power', name: 'POTENCIA', f: (t) => powerAt(t) / 100, col: C.or, unit: 'MW'},
  {key: 'temp', name: 'TEMPERATURA', f: (t) => (tempAt(t) - 1450) / 250, col: C.ink, zero: (F.tLiq - 1450) / 250, zeroName: 'FUSIÓN 1538 °C'},
  {key: 'steel', name: 'ACERO LÍQ.', f: (t) => liquidAt(t) / 140, col: C.green, g: (t) => scrapAt(t) / 140, gName: 'CHATARRA'},
];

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

  // ------------------------------------------------------------ header
  add(`<div style="position:absolute;left:0;top:0;width:160px;height:89px;background:${C.or}"></div>`);
  // a furnace with three electrodes and an arc, drawn
  add(`<svg style="position:absolute;left:38px;top:10px" width="86" height="70" viewBox="0 0 86 70"><path d="M10 34 H76 L72 56 Q43 68 14 56 Z" fill="none" stroke="#fff" stroke-width="2.6" stroke-linejoin="round"/><path d="M14 50 Q43 60 72 50" fill="none" stroke="#fff" stroke-width="1.6" opacity=".7"/><path d="M8 34 Q43 20 78 34" fill="none" stroke="#fff" stroke-width="2.6"/>${[30, 43, 56].map((x) => `<rect x="${x - 3}" y="2" width="6" height="36" fill="#fff"/>`).join('')}<path d="M43 38 l-3 5 l4 2 l-3 5" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`);
  add(`<div class="sm" style="position:absolute;left:182px;top:22px;letter-spacing:2.4px">ANATOMÍA DE UNA MÁQUINA</div>`);
  add(`<div style="position:absolute;left:181px;top:37px;font-size:33px;font-weight:700;letter-spacing:-.6px;line-height:1">Horno eléctrico de arco <span style="color:${C.or};font-weight:400">/</span></div>`);
  add(`<div class="mo" style="position:absolute;left:182px;top:77px;font-size:11.4px;letter-spacing:2.2px;color:#6d6357">FUNDE CHATARRA · TRES ELECTRODOS · CORRIENTE ALTERNA · 100 MVA</div>`);
  add(`<div class="sm" style="position:absolute;left:1040px;top:49px;letter-spacing:2.6px;font-size:10px">DE CHATARRA FRÍA A ACERO LÍQUIDO</div>`);
  add(`<div class="mo" style="position:absolute;left:1352px;top:47px;color:${C.or};font-size:12px;letter-spacing:-1px">//////</div>`);
  add(`<div style="position:absolute;left:1412px;top:34px;color:${C.or};font-size:39px;font-weight:700;letter-spacing:-.8px;line-height:1">120</div>`);
  add(`<div style="position:absolute;left:1500px;top:33px;width:1px;height:44px;background:${C.faint}"></div>`);
  add(`<div class="sm" style="position:absolute;left:1516px;top:34px;line-height:14px;letter-spacing:2.2px">TONELADAS<br>POR<br>COLADA</div>`);

  // ------------------------------------------------------------ 01 heat cycle
  panel(28, 112, 282, 318, 'CICLO DE COLADA', '01');
  const dial = add(`<svg style="position:absolute;left:42px;top:146px" width="254" height="196"></svg>`);
  const chip = add(`<div style="position:absolute;left:42px;top:356px;width:13px;height:24px;border-radius:2px"></div>`);
  const phTitle = add(`<div style="position:absolute;left:66px;top:352px;width:236px;font-size:13.2px;font-weight:650;line-height:1.25"></div>`);
  const phSub = add(`<div class="sm" style="position:absolute;left:67px;top:404px"></div>`);
  const DC = {x: 92, y: 98, r: 78};
  const A = (tm) => (tm / HEAT) * TAU;
  const arcPath = (a0, a1, r) => {
    const p = (a) => [DC.x + r * Math.sin(a), DC.y - r * Math.cos(a)];
    let d1 = a1 - a0;
    while (d1 < 0) d1 += TAU;
    const [x0, y0] = p(a0);
    const [x1, y1] = p(a0 + d1);
    return `M${x0.toFixed(1)} ${y0.toFixed(1)}A${r} ${r} 0 ${d1 > Math.PI ? 1 : 0} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  };
  // the dial's rings: power on, baskets, tap
  const RINGS = [
    {r: 72, spans: [[T.bore1[0], T.melt1[1]], [T.bore2[0], T.refine[1]]], col: C.or, name: 'ARCO ENCENDIDO'},
    {r: 63, spans: [T.basket1, T.basket2], col: C.mute, name: 'CARGA DE CESTA'},
    {r: 54, spans: [[T.tiltUp[0], T.tiltBack[1]]], col: C.green, name: 'SANGRADO A CUCHARA'},
  ];
  let dialStatic = `<circle cx="${DC.x}" cy="${DC.y}" r="${DC.r}" fill="#fbf8f2" stroke="${C.line}"/>`;
  for (let i = 0; i < 54; i++) {
    const a = A(i);
    const r0 = i % 10 ? DC.r - 3 : DC.r - 7;
    dialStatic += `<line x1="${(DC.x + r0 * Math.sin(a)).toFixed(1)}" y1="${(DC.y - r0 * Math.cos(a)).toFixed(1)}" x2="${(DC.x + DC.r * Math.sin(a)).toFixed(1)}" y2="${(DC.y - DC.r * Math.cos(a)).toFixed(1)}" stroke="${C.mute}" stroke-width="${i % 10 ? 0.6 : 1}"/>`;
  }
  for (const R of RINGS) for (const [a, b] of R.spans) dialStatic += `<path d="${arcPath(A(a), A(b), R.r)}" fill="none" stroke="${R.col}" stroke-width="5" opacity=".22"/>`;
  for (const m of [0, 10, 20, 30, 40]) {
    const a = A(m);
    const x = DC.x + (DC.r + 9) * Math.sin(a);
    const y = DC.y - (DC.r + 9) * Math.cos(a) + 3;
    dialStatic += `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="7.6" fill="${C.mute}" font-family="JetBrains Mono" text-anchor="middle">${m}'</text>`;
  }
  RINGS.forEach((R, i) => {
    const y = 26 + i * 40;
    const w = R.name.split(' ');
    dialStatic += `<rect x="186" y="${y}" width="12" height="4" fill="${R.col}" opacity=".85"/><text x="186" y="${y + 16}" font-size="7.4" letter-spacing=".6" fill="${C.ink}" font-family="JetBrains Mono" font-weight="700">${w[0]}</text><text x="186" y="${y + 26}" font-size="7.4" letter-spacing=".6" fill="${C.mute}" font-family="JetBrains Mono">${w.slice(1).join(' ')}</text>`;
  });
  dialStatic += `<text x="186" y="152" font-size="7.4" letter-spacing=".6" fill="${C.ink}" font-family="JetBrains Mono" font-weight="700">${HEAT} MIN</text><text x="186" y="163" font-size="7.4" letter-spacing=".6" fill="${C.mute}" font-family="JetBrains Mono">DE COLADA</text><text x="186" y="174" font-size="7.4" letter-spacing=".6" fill="${C.mute}" font-family="JetBrains Mono">A COLADA</text>`;

  // ------------------------------------------------------------ 02 readings
  panel(28, 444, 282, 242, 'LECTURAS', '02');
  const bars = ['POTENCIA', 'CORRIENTE', 'TENSIÓN', 'LARGO ARCO', 'BAÑO'].map((n, i) => {
    const y = 478 + i * 23;
    add(`<div class="sm" style="position:absolute;left:42px;top:${y}px">${n}</div>`);
    add(`<div style="position:absolute;left:142px;top:${y + 4}px;width:80px;height:4px;background:#efe6d8;border-radius:2px"></div>`);
    const f = add(`<div style="position:absolute;left:142px;top:${y + 4}px;height:4px;background:${C.or};border-radius:2px"></div>`);
    const v = add(`<div class="mo" style="position:absolute;right:${1600 - 296}px;top:${y - 2}px;font-size:11px;font-weight:600"></div>`);
    return {f, v};
  });
  add(`<div style="position:absolute;left:42px;top:598px;width:254px;height:1px;background:${C.line}"></div>`);
  const big = [['CHATARRA', 42], ['ACERO LÍQ.', 128], ['ENERGÍA', 214]].map(([n, x]) => {
    const v = add(`<div style="position:absolute;left:${x}px;top:606px;font-size:21px;font-weight:700"></div>`);
    add(`<div class="sm" style="position:absolute;left:${x}px;top:635px">${n}</div>`);
    return v;
  });
  const heatNo = add(`<div class="sm" style="position:absolute;left:42px;top:660px;color:#b0a594"></div>`);

  // ------------------------------------------------------------ 03 how it works
  panel(1313, 112, 258, 250, 'CÓMO FUNCIONA', '03');
  add(`<div class="mo" style="position:absolute;left:1327px;top:149px;font-size:10.6px;font-weight:700;letter-spacing:1.4px">FUSIÓN POR ARCO</div>`);
  add(`<div class="mo" style="position:absolute;left:1327px;top:168px;width:232px;font-size:9.6px;line-height:1.7;color:#5f564b">Tres electrodos de grafito hacen saltar arcos de ~50 kA hasta la chatarra. El arco pasa de 3000 °C y la funde. Con el baño plano, oxígeno y carbono levantan una escoria espumosa que envuelve los arcos. A ${Math.round(T_TAP / 10) * 10} °C el horno bascula y vierte el acero por el fondo.</div>`);
  add(`<div style="position:absolute;left:1327px;top:304px;width:232px;height:1px;background:${C.line}"></div>`);
  [['100', 'MVA'], ['610', 'MM Ø GRAFITO'], [String(Math.round(KWH_T)), 'KWH / T']].forEach(([v, n], i) => {
    const x = 1327 + i * 82;
    if (i) add(`<div style="position:absolute;left:${x - 8}px;top:312px;width:1px;height:38px;background:${C.line}"></div>`);
    add(`<div style="position:absolute;left:${x}px;top:313px;font-size:20px;font-weight:700">${v}</div>`);
    add(`<div class="sm" style="position:absolute;left:${x}px;top:338px;font-size:8.6px">${n}</div>`);
  });

  // ------------------------------------------------------------ 04 views, 05 display
  const btn = {};
  const btnRow = (keys, labels, x0, y, wmax = 230) => {
    let x = x0;
    let yy = y;
    for (const k of keys) {
      const w = Math.round(labels[k].length * 7.4 + 20);
      if (x + w > x0 + wmax) {
        x = x0;
        yy += 31;
      }
      btn[k] = add(`<div class="bt" style="left:${x}px;top:${yy}px;width:${w}px">${labels[k]}</div>`);
      x += w + 6;
    }
  };
  panel(1313, 376, 258, 112, 'VISTAS', '04');
  btnRow(VIEWS, VIEW_LABEL, 1327, 412);
  panel(1313, 502, 258, 112, 'VISUALIZACIÓN', '05');
  btnRow(DISPLAY, DISPLAY_LABEL, 1327, 538);

  // ------------------------------------------------------------ 06 heat chart
  panel(340, 712, 920, 162, 'DIAGRAMA DE LA COLADA · MINUTO A MINUTO', '06');
  btn.play = add(`<div class="bt" style="left:356px;top:752px;width:44px;height:44px;border-radius:50%;border:none;background:${C.or};color:#fff;font-size:15px"></div>`);
  add(`<div class="sm" style="position:absolute;left:356px;top:808px">VELOCIDAD</div>`);
  const SP = {x: 358, w: 74};
  add(`<div style="position:absolute;left:${SP.x}px;top:829px;width:${SP.w}px;height:3px;background:#efe6d8;border-radius:2px"></div>`);
  const spFill = add(`<div style="position:absolute;left:${SP.x}px;top:829px;height:3px;background:${C.or};border-radius:2px"></div>`);
  const spKnob = add(`<div style="position:absolute;top:823px;width:15px;height:15px;margin-left:-7.5px;border-radius:50%;background:#fff;border:2px solid ${C.or};box-sizing:border-box"></div>`);
  const spVal = add(`<div class="mo" style="position:absolute;left:358px;top:846px;font-size:10px;font-weight:700"></div>`);
  const TL = {x: 540, w: 700, y: 742, lane: 34};
  {
    let h = '';
    const W = TL.w;
    const X = (t) => (t / HEAT) * W;
    const band = (a, b, col, op) => `<rect x="${X(a).toFixed(1)}" y="0" width="${(X(b) - X(a)).toFixed(1)}" height="${TL.lane * 3}" fill="${col}" opacity="${op}"/>`;
    h += band(T.bore1[0], T.melt1[1], C.or, 0.06) + band(T.bore2[0], T.refine[1], C.or, 0.06) + band(...T.basket1, C.mute, 0.1) + band(...T.basket2, C.mute, 0.1) + band(T.tiltUp[0], T.tiltBack[1], C.green, 0.1);
    LANES.forEach((L, i) => {
      const y0 = i * TL.lane;
      const Y = (v) => y0 + TL.lane - 5 - Math.min(1, Math.max(0, v)) * (TL.lane - 10);
      if (L.zero !== undefined) h += `<line x1="0" x2="${W}" y1="${Y(L.zero).toFixed(1)}" y2="${Y(L.zero).toFixed(1)}" stroke="${C.mute}" stroke-width=".7" stroke-dasharray="2 3"/><text x="${W - 2}" y="${(Y(L.zero) - 2).toFixed(1)}" font-size="7" fill="${C.mute}" font-family="JetBrains Mono" text-anchor="end">${L.zeroName}</text>`;
      const path = (f) => {
        let p = '';
        for (let k = 0; k <= 540; k++) {
          const t = (k / 540) * HEAT * 0.99999;
          p += `${k ? 'L' : 'M'}${X(t).toFixed(1)} ${Y(f(t)).toFixed(1)}`;
        }
        return p;
      };
      if (L.g) h += `<path d="${path(L.g)}" fill="none" stroke="${C.mute}" stroke-width="1.2" stroke-dasharray="3 2"/><text x="${X(T.basket1[1]) + 4}" y="${(y0 + 9).toFixed(1)}" font-size="7" fill="${C.mute}" font-family="JetBrains Mono">${L.gName}</text>`;
      h += `<path d="${path(L.f)}" fill="none" stroke="${L.col}" stroke-width="1.6"/>`;
      if (i) h += `<line x1="0" x2="${W}" y1="${y0}" y2="${y0}" stroke="${C.line}"/>`;
    });
    for (let m = 0; m <= HEAT; m += 6) h += `<line x1="${X(m).toFixed(1)}" x2="${X(m).toFixed(1)}" y1="${TL.lane * 3}" y2="${TL.lane * 3 + 4}" stroke="${C.mute}"/><text x="${X(m).toFixed(1)}" y="${TL.lane * 3 + 14}" font-size="7.6" fill="${C.mute}" font-family="JetBrains Mono" text-anchor="middle">${m}'</text>`;
    for (const [a, t] of [[T.drop1[0], 'CESTA 1'], [T.drop2[0], 'CESTA 2'], [T_FLAT, 'BAÑO PLANO'], [T.pour[0], 'SANGRADO']]) h += `<line x1="${X(a).toFixed(1)}" x2="${X(a).toFixed(1)}" y1="0" y2="${TL.lane * 3}" stroke="${C.or}" stroke-width=".8" stroke-dasharray="2 2"/><text x="${(X(a) + 3).toFixed(1)}" y="8" font-size="7" fill="${C.or}" font-family="JetBrains Mono" font-weight="700">${t}</text>`;
    add(`<svg style="position:absolute;left:${TL.x}px;top:${TL.y}px;overflow:visible" width="${W}" height="${TL.lane * 3 + 16}">${h}</svg>`);
    LANES.forEach((L, i) => add(`<div class="sm" style="position:absolute;left:${TL.x - 100}px;top:${TL.y + i * TL.lane + 12}px;color:${L.col};font-weight:700">${L.name}</div>`));
  }
  const cursorSvg = add(`<svg style="position:absolute;left:${TL.x}px;top:${TL.y - 6}px;overflow:visible" width="${TL.w}" height="${TL.lane * 3 + 12}"></svg>`);

  // ------------------------------------------------------------ footer
  add(`<div class="sm" style="position:absolute;left:27px;top:884px;letter-spacing:2.2px">ESTUDIO DE MÁQUINA &nbsp;·&nbsp; MODELO PROCEDURAL &nbsp;·&nbsp; BALANCE DE CALOR MINUTO A MINUTO</div>`);
  add(`<div class="sm" style="position:absolute;right:28px;top:884px;letter-spacing:2.2px">HORNO AC · PIQUERA EXCÉNTRICA (EBT) <span style="color:${C.or}">//////</span></div>`);

  // ------------------------------------------------------------ labels, the pointer
  const callSvg = add(`<svg data-callouts style="position:absolute;inset:0;overflow:visible" width="1600" height="900"></svg>`);
  const callG = add(`<div data-callouts style="position:absolute;inset:0"></div>`);
  const ring = add(`<div class="ring"></div>`);
  const cur = add(`<div class="cur"><svg width="22" height="22" viewBox="0 0 34 34"><path d="M4 3 L30 13.5 L17.5 17.5 L13.5 30 Z" fill="#111" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/></svg></div>`);
  const centre = (n) => {
    const r = n.getBoundingClientRect();
    const a = app.getBoundingClientRect();
    const k = a.width / 1600 || 1;
    return [(r.left - a.left + r.width / 2) / k, (r.top - a.top + r.height / 2) / k];
  };
  const spots = Object.fromEntries(Object.entries(btn).map(([k, n]) => [k, centre(n)]));
  const pointer = (c) => {
    cur.style.display = c.x < 0 ? 'none' : 'block';
    cur.style.transform = `translate(${(c.x - 3).toFixed(2)}px, ${(c.y - 2).toFixed(2)}px) scale(${c.press ? 0.88 : 1})`;
    ring.style.left = `${c.ringX}px`;
    ring.style.top = `${c.ringY}px`;
    ring.style.opacity = String(c.ring * 0.85);
    ring.style.transform = `scale(${(0.35 + 0.9 * (1 - c.ring)).toFixed(3)})`;
  };
  const PART = {roof: 'BÓVEDA Y ELECTRODOS', basket: 'CESTA DE CHATARRA', arc: 'ARCOS ELÉCTRICOS', bath: 'BAÑO Y ESCORIA', tap: 'PIQUERA Y CUCHARA'};
  const CHIP = {roof: C.ink, basket: C.mute, arc: C.or, bath: C.or, tap: C.green};

  return {
    spots,
    btn,
    root: ui,
    TL,
    SP,
    update(s) {
      const t = wrapHeat(s.tm);
      {
        let h = dialStatic;
        for (const R of RINGS)
          for (const [a, b] of R.spans) if (t >= a) h += `<path d="${arcPath(A(a), A(Math.min(t, b)), R.r)}" fill="none" stroke="${R.col}" stroke-width="5"/>`;
        const x = DC.x + 40 * Math.sin(A(t));
        const y = DC.y - 40 * Math.cos(A(t));
        h += `<line x1="${DC.x}" y1="${DC.y}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="${C.ink}" stroke-width="3" stroke-linecap="round"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4" fill="${C.or}"/><circle cx="${DC.x}" cy="${DC.y}" r="5" fill="${C.ink}"/>`;
        h += `<text x="0" y="12" font-size="13" font-weight="700" fill="${C.or}" font-family="JetBrains Mono">${mmss(t)}</text><text x="0" y="23" font-size="7" letter-spacing=".8" fill="${C.mute}" font-family="JetBrains Mono">MIN DE COLADA</text>`;
        dial.innerHTML = h;
      }
      chip.style.background = CHIP[s.part];
      phTitle.textContent = s.phase.charAt(0) + s.phase.slice(1).toLowerCase();
      phSub.textContent = `PIEZA ACTIVA · ${PART[s.part]}`;
      const P = powerAt(t);
      const I = currentAt(t);
      const V = voltAt(t);
      const Tb = tempAt(t);
      const vals = [
        [P / 100, `${fmt(P)} MW`],
        [I / 60, `${fmt(I, 1)} kA`],
        [V / 700, V > 1 ? `${fmt(V)} V` : 'SIN ARCO'],
        [arcLenAt(t) / 0.7, V > 1 ? `${fmt(arcLenAt(t) * 1000)} mm` : '—'],
        [(Tb - 1400) / 300, `${fmt(Tb)} °C`],
      ];
      bars.forEach((b, i) => {
        b.f.style.width = `${(Math.min(1, Math.max(0, vals[i][0])) * 80).toFixed(1)}px`;
        b.v.textContent = vals[i][1];
      });
      const unit = (u) => `<span style="font-size:11px;font-weight:600;color:${C.mute}"> ${u}</span>`;
      big[0].innerHTML = `${fmt(scrapAt(t))}${unit('t')}`;
      big[1].innerHTML = `${fmt(liquidAt(t))}${unit('t')}`;
      big[2].innerHTML = `${fmt(energyAt(t), 1)}${unit('MWh')}`;
      heatNo.textContent = `COLADA N.º ${s.heat + 1} · ${fmt(E_HEAT, 1)} MWH POR COLADA`;
      const onBtn = (k, on) => {
        btn[k].style.background = on ? C.or : '#fffdf9';
        btn[k].style.color = on ? '#fff' : C.ink;
        btn[k].style.borderColor = on ? C.or : C.faint;
      };
      for (const k of VIEWS) onBtn(k, s.view === k);
      for (const k of DISPLAY) onBtn(k, !!s.display[k]);
      btn.play.innerHTML = s.paused ? '▶' : '❚❚';
      const cx = (t / HEAT) * TL.w;
      let ch = `<line x1="${cx.toFixed(1)}" x2="${cx.toFixed(1)}" y1="0" y2="${TL.lane * 3 + 12}" stroke="${C.or}" stroke-width="1.6"/>`;
      LANES.forEach((L, i) => {
        const y = 6 + i * TL.lane + TL.lane - 5 - Math.min(1, Math.max(0, L.f(t))) * (TL.lane - 10);
        ch += `<circle cx="${cx.toFixed(1)}" cy="${y.toFixed(1)}" r="3.6" fill="#fff" stroke="${L.col}" stroke-width="1.8"/>`;
      });
      cursorSvg.innerHTML = ch;
      const sk = SP.x + s.speedK * SP.w;
      spFill.style.width = `${(s.speedK * SP.w).toFixed(1)}px`;
      spKnob.style.left = `${sk.toFixed(1)}px`;
      spVal.textContent = `${fmt(s.mps, 2)} min/s`;
      let lh = '';
      let gh = '';
      for (const c of s.callouts) {
        if (c.o < 0.02 || !c.at) continue;
        const [ax, ay] = c.at;
        const [lx, ly] = c.label;
        const right = lx > ax;
        const ex = right ? lx - 4 : lx + c.w + 4;
        lh += `<polyline points="${ax.toFixed(1)},${ay.toFixed(1)} ${ex.toFixed(1)},${(ly + 7).toFixed(1)}" fill="none" stroke="${C.or}" stroke-width="1" opacity="${c.o.toFixed(2)}"/><circle cx="${ax.toFixed(1)}" cy="${ay.toFixed(1)}" r="2.6" fill="${C.or}" opacity="${c.o.toFixed(2)}"/>`;
        gh += `<div class="call" style="left:${lx.toFixed(1)}px;top:${(ly - 1).toFixed(1)}px;opacity:${c.o.toFixed(2)};${right ? '' : `width:${c.w}px;text-align:right`}"><b style="${right ? '' : 'justify-content:flex-end'}"><i></i>${c.name}</b><span style="${right ? '' : 'margin-left:auto'}">${c.sub}</span></div>`;
      }
      callSvg.innerHTML = lh;
      callG.innerHTML = gh;
      pointer(s.cursor);
    },
    pointer,
  };
}

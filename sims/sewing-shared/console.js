// The sewing machine console, laid out at 1600 x 900: the badge and title, the stitch cycle dial, the live readings,
// how it works, the views and display toggles, the timing diagram along the bottom (it doubles as the handwheel in the
// live page), and the labels with leaders into the mechanism. update(s) redraws every live part from the frame's state.
import {
  DOG_HALF, dogY, needleY, NEEDLE_TOP, S, takeupEye, TH_CATCH, TH_IN, TH_OUT, TH_RELEASE, TH_SET, wrap2pi,
} from './sew.js';

export const C = {ink: '#2a2521', mute: '#958a7c', faint: '#d9cdbb', line: '#eadfcd', panel: 'rgba(252,249,244,.95)', or: '#e3562a', green: '#2fa36b', blue: '#3c79a8', body: '#5d7f78'};
export const VIEWS = ['hero', 'front', 'side', 'head', 'hook', 'feed'];
export const VIEW_LABEL = {hero: 'GENERAL', front: 'FRENTE', side: 'LATERAL', head: 'CABEZAL', hook: 'GARFIO', feed: 'ARRASTRE'};
export const DISPLAY = ['labels', 'xray', 'section', 'slow', 'orbit'];
export const DISPLAY_LABEL = {labels: 'ETIQUETAS', xray: 'RAYOS X', section: 'CORTE', slow: 'CÁMARA LENTA', orbit: 'ÓRBITA'};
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
const DEG = 180 / Math.PI;
const TAU = Math.PI * 2;

// the curves the timing diagram draws, normalised 0..1 per lane
const EYE = (() => {
  let lo = 9;
  let hi = -9;
  for (let i = 0; i < 360; i++) {
    const y = takeupEye((i / 360) * TAU).y;
    lo = Math.min(lo, y);
    hi = Math.max(hi, y);
  }
  return {lo, hi};
})();
export const LANES = [
  {key: 'needle', name: 'AGUJA', f: (th) => (needleY(th) - S.tipLow) / (NEEDLE_TOP - S.tipLow), col: C.ink, zero: (S.fabric - S.tipLow) / (NEEDLE_TOP - S.tipLow), zeroName: 'TELA'},
  {key: 'takeup', name: 'TIRAHILOS', f: (th) => (takeupEye(th).y - EYE.lo) / (EYE.hi - EYE.lo), col: C.or},
  {key: 'dogs', name: 'DIENTES', f: (th) => (dogY(th) + 2.7e-3) / 3.7e-3, col: C.green, zero: 2.7 / 3.7, zeroName: 'PLACA'},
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
  // a needle and its thread, drawn
  add(`<svg style="position:absolute;left:36px;top:14px" width="90" height="62" viewBox="0 0 90 62"><path d="M45 4 V50 L42 46 V8 Z" fill="#fff"/><path d="M42 4 h6 v12 h-6z" fill="#fff"/><ellipse cx="45" cy="40" rx="1.2" ry="3" fill="${C.or}"/><path d="M45 40 C 60 40, 66 54, 80 52" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/><path d="M6 56 H84" stroke="#fff" stroke-width="2.4" stroke-dasharray="7 5" stroke-linecap="round"/></svg>`);
  add(`<div class="sm" style="position:absolute;left:182px;top:22px;letter-spacing:2.4px">ANATOMÍA DE UNA MÁQUINA</div>`);
  add(`<div style="position:absolute;left:181px;top:37px;font-size:33px;font-weight:700;letter-spacing:-.6px;line-height:1">Máquina de coser <span style="color:${C.or};font-weight:400">/</span></div>`);
  add(`<div class="mo" style="position:absolute;left:182px;top:77px;font-size:11.4px;letter-spacing:2.2px;color:#6d6357">PESPUNTE · GARFIO ROTATIVO HORIZONTAL · UN EJE</div>`);
  add(`<div class="sm" style="position:absolute;left:1060px;top:49px;letter-spacing:2.6px;font-size:10px">DOS HILOS · UN NUDO POR PUNTADA</div>`);
  add(`<div class="mo" style="position:absolute;left:1352px;top:47px;color:${C.or};font-size:12px;letter-spacing:-1px">//////</div>`);
  add(`<div style="position:absolute;left:1412px;top:34px;color:${C.or};font-size:39px;font-weight:700;letter-spacing:-.8px;line-height:1">301</div>`);
  add(`<div style="position:absolute;left:1500px;top:33px;width:1px;height:44px;background:${C.faint}"></div>`);
  add(`<div class="sm" style="position:absolute;left:1516px;top:34px;line-height:14px;letter-spacing:2.2px">AGUJA<br>GARFIO<br>BOBINA</div>`);

  // ------------------------------------------------------------ 01 stitch cycle
  panel(28, 112, 282, 318, 'CICLO DE PUNTADA', '01');
  const dial = add(`<svg style="position:absolute;left:42px;top:146px" width="254" height="196"></svg>`);
  const chip = add(`<div style="position:absolute;left:42px;top:356px;width:13px;height:24px;border-radius:2px"></div>`);
  const phTitle = add(`<div style="position:absolute;left:66px;top:352px;width:236px;font-size:13.2px;font-weight:650;line-height:1.25"></div>`);
  const phSub = add(`<div class="sm" style="position:absolute;left:67px;top:404px"></div>`);
  // the dial's static rings: which part works in which part of the turn
  const DC = {x: 92, y: 98, r: 78};
  const arcPath = (a0, a1, r) => {
    // angle 0 at the top, clockwise
    const p = (a) => [DC.x + r * Math.sin(a), DC.y - r * Math.cos(a)];
    let d1 = a1 - a0;
    while (d1 < 0) d1 += TAU;
    const [x0, y0] = p(a0);
    const [x1, y1] = p(a0 + d1);
    return `M${x0.toFixed(1)} ${y0.toFixed(1)}A${r} ${r} 0 ${d1 > Math.PI ? 1 : 0} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  };
  const RINGS = [
    {r: 72, a0: TH_IN, a1: TH_OUT, col: C.ink, name: 'AGUJA EN LA TELA'},
    {r: 63, a0: TH_CATCH, a1: TH_RELEASE, col: C.or, name: 'LAZO EN EL GARFIO'},
    {r: 54, a0: TAU - DOG_HALF, a1: DOG_HALF, col: C.green, name: 'DIENTES ARRIBA'},
  ];
  let dialStatic = `<circle cx="${DC.x}" cy="${DC.y}" r="${DC.r}" fill="#fbf8f2" stroke="${C.line}"/>`;
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * TAU;
    const r0 = i % 9 ? DC.r - 3 : DC.r - 7;
    dialStatic += `<line x1="${(DC.x + r0 * Math.sin(a)).toFixed(1)}" y1="${(DC.y - r0 * Math.cos(a)).toFixed(1)}" x2="${(DC.x + DC.r * Math.sin(a)).toFixed(1)}" y2="${(DC.y - DC.r * Math.cos(a)).toFixed(1)}" stroke="${C.mute}" stroke-width="${i % 9 ? 0.6 : 1}"/>`;
  }
  for (const R of RINGS) dialStatic += `<path d="${arcPath(R.a0, R.a1, R.r)}" fill="none" stroke="${R.col}" stroke-width="5" stroke-linecap="butt" opacity=".22"/>`;
  dialStatic += `<circle cx="${(DC.x + 45 * Math.sin(TH_SET)).toFixed(1)}" cy="${(DC.y - 45 * Math.cos(TH_SET)).toFixed(1)}" r="2.4" fill="${C.or}"/>`;
  for (const [a, t] of [[0, '0°'], [Math.PI / 2, '90°'], [Math.PI, '180°'], [1.5 * Math.PI, '270°']]) {
    const x = DC.x + (DC.r + 9) * Math.sin(a);
    const y = DC.y - (DC.r + 9) * Math.cos(a) + 3;
    dialStatic += `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="7.6" fill="${C.mute}" font-family="JetBrains Mono" text-anchor="middle">${t}</text>`;
  }
  // the legend to the right of the dial
  RINGS.forEach((R, i) => {
    const y = 26 + i * 40;
    dialStatic += `<rect x="186" y="${y}" width="12" height="4" fill="${R.col}" opacity=".85"/><text x="186" y="${y + 16}" font-size="7.4" letter-spacing=".6" fill="${C.ink}" font-family="JetBrains Mono" font-weight="700">${R.name.split(' ')[0]}</text><text x="186" y="${y + 26}" font-size="7.4" letter-spacing=".6" fill="${C.mute}" font-family="JetBrains Mono">${R.name.split(' ').slice(1).join(' ')}</text>`;
  });
  dialStatic += `<circle cx="186" cy="152" r="2.4" fill="${C.or}"/><text x="193" y="155" font-size="7.4" letter-spacing=".6" fill="${C.ink}" font-family="JetBrains Mono" font-weight="700">NUDO</text><text x="186" y="166" font-size="7.4" letter-spacing=".6" fill="${C.mute}" font-family="JetBrains Mono">APRETADO</text>`;

  // ------------------------------------------------------------ 02 readings
  panel(28, 444, 282, 228, 'LECTURAS', '02');
  const bars = ['AGUJA', 'TIRAHILOS', 'DIENTES', 'GARFIO'].map((n, i) => {
    const y = 482 + i * 25;
    add(`<div class="sm" style="position:absolute;left:42px;top:${y}px">${n}</div>`);
    add(`<div style="position:absolute;left:120px;top:${y + 4}px;width:100px;height:4px;background:#efe6d8;border-radius:2px"></div>`);
    const f = add(`<div style="position:absolute;left:120px;top:${y + 4}px;height:4px;background:${C.or};border-radius:2px"></div>`);
    const v = add(`<div class="mo" style="position:absolute;right:${1600 - 296}px;top:${y - 2}px;font-size:11px;font-weight:600"></div>`);
    return {f, v};
  });
  add(`<div style="position:absolute;left:42px;top:584px;width:254px;height:1px;background:${C.line}"></div>`);
  const big = [['PUNTADAS', 42], ['PUNTADAS/MIN', 128], ['COSIDO', 222]].map(([n, x]) => {
    const v = add(`<div style="position:absolute;left:${x}px;top:596px;font-size:21px;font-weight:700"></div>`);
    add(`<div class="sm" style="position:absolute;left:${x}px;top:626px">${n}</div>`);
    return v;
  });
  add(`<div class="sm" style="position:absolute;left:42px;top:648px;color:#b0a594">UNA VUELTA DEL VOLANTE = UNA PUNTADA</div>`);

  // ------------------------------------------------------------ 03 how it works
  panel(1313, 112, 258, 236, 'CÓMO FUNCIONA', '03');
  add(`<div class="mo" style="position:absolute;left:1327px;top:149px;font-size:10.6px;font-weight:700;letter-spacing:1.4px">PUNTADA DE PESPUNTE</div>`);
  add(`<div class="mo" style="position:absolute;left:1327px;top:168px;width:232px;font-size:9.6px;line-height:1.7;color:#5f564b">La aguja baja el hilo superior bajo la tela. Al subir 2,4 mm se abre un lazo; el garfio lo atrapa y lo pasa alrededor de la bobina. El tirahilos recoge el sobrante y aprieta el nudo dentro de la tela.</div>`);
  add(`<div style="position:absolute;left:1327px;top:290px;width:232px;height:1px;background:${C.line}"></div>`);
  [['30,7', 'MM CARRERA'], ['2:1', 'GARFIO'], ['3,0', 'MM PUNTADA']].forEach(([v, n], i) => {
    const x = 1327 + i * 82;
    if (i) add(`<div style="position:absolute;left:${x - 8}px;top:298px;width:1px;height:38px;background:${C.line}"></div>`);
    add(`<div style="position:absolute;left:${x}px;top:299px;font-size:20px;font-weight:700">${v}</div>`);
    add(`<div class="sm" style="position:absolute;left:${x}px;top:324px;font-size:8.6px">${n}</div>`);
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
  panel(1313, 362, 258, 112, 'VISTAS', '04');
  btnRow(VIEWS, VIEW_LABEL, 1327, 398);
  panel(1313, 488, 258, 112, 'VISUALIZACIÓN', '05');
  btnRow(DISPLAY, DISPLAY_LABEL, 1327, 524);

  // ------------------------------------------------------------ 06 timing diagram
  panel(340, 712, 920, 162, 'DIAGRAMA DE TIEMPOS · UNA VUELTA DEL EJE', '06');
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
    const X = (a) => (a / TAU) * W;
    // bands: needle in the cloth, loop on the hook, dogs up
    const band = (a0, a1, col, op) => {
      const seg = a1 >= a0 ? [[a0, a1]] : [[a0, TAU], [0, a1]];
      return seg.map(([p, q]) => `<rect x="${X(p).toFixed(1)}" y="0" width="${(X(q) - X(p)).toFixed(1)}" height="${TL.lane * 3}" fill="${col}" opacity="${op}"/>`).join('');
    };
    h += band(TH_IN, TH_OUT, C.ink, 0.05) + band(TH_CATCH, TH_RELEASE, C.or, 0.09) + band(TAU - DOG_HALF, DOG_HALF, C.green, 0.07);
    LANES.forEach((L, i) => {
      const y0 = i * TL.lane;
      const Y = (v) => y0 + TL.lane - 5 - v * (TL.lane - 10);
      if (L.zero !== undefined) h += `<line x1="0" x2="${W}" y1="${Y(L.zero).toFixed(1)}" y2="${Y(L.zero).toFixed(1)}" stroke="${C.mute}" stroke-width=".7" stroke-dasharray="2 3"/><text x="${W - 2}" y="${(Y(L.zero) - 2).toFixed(1)}" font-size="7" fill="${C.mute}" font-family="JetBrains Mono" text-anchor="end">${L.zeroName}</text>`;
      let p = '';
      for (let k = 0; k <= 180; k++) {
        const a = (k / 180) * TAU;
        p += `${k ? 'L' : 'M'}${X(a).toFixed(1)} ${Y(L.f(a)).toFixed(1)}`;
      }
      h += `<path d="${p}" fill="none" stroke="${L.col}" stroke-width="1.6"/>`;
      if (i) h += `<line x1="0" x2="${W}" y1="${y0}" y2="${y0}" stroke="${C.line}"/>`;
    });
    for (let d = 0; d <= 360; d += 45) h += `<line x1="${X((d / 360) * TAU).toFixed(1)}" x2="${X((d / 360) * TAU).toFixed(1)}" y1="${TL.lane * 3}" y2="${TL.lane * 3 + 4}" stroke="${C.mute}"/><text x="${X((d / 360) * TAU).toFixed(1)}" y="${TL.lane * 3 + 14}" font-size="7.6" fill="${C.mute}" font-family="JetBrains Mono" text-anchor="middle">${d}°</text>`;
    // events
    for (const [a, t] of [[TH_CATCH, 'ATRAPA'], [TH_RELEASE, 'SUELTA'], [TH_SET, 'APRIETA']]) h += `<line x1="${X(a).toFixed(1)}" x2="${X(a).toFixed(1)}" y1="0" y2="${TL.lane * 3}" stroke="${C.or}" stroke-width=".8" stroke-dasharray="2 2"/><text x="${(X(a) + 3).toFixed(1)}" y="8" font-size="7" fill="${C.or}" font-family="JetBrains Mono" font-weight="700">${t}</text>`;
    add(`<svg style="position:absolute;left:${TL.x}px;top:${TL.y}px;overflow:visible" width="${W}" height="${TL.lane * 3 + 16}">${h}</svg>`);
    LANES.forEach((L, i) => add(`<div class="sm" style="position:absolute;left:${TL.x - 96}px;top:${TL.y + i * TL.lane + 12}px;color:${L.col === C.ink ? C.ink : L.col};font-weight:700">${L.name}</div>`));
  }
  const cursorSvg = add(`<svg style="position:absolute;left:${TL.x}px;top:${TL.y - 6}px;overflow:visible" width="${TL.w}" height="${TL.lane * 3 + 12}"></svg>`);
  const thVal = add(`<div class="mo" style="position:absolute;top:${TL.y - 20}px;font-size:10px;font-weight:700;color:${C.or};transform:translateX(-50%)"></div>`);

  // ------------------------------------------------------------ footer
  add(`<div class="sm" style="position:absolute;left:27px;top:884px;letter-spacing:2.2px">ESTUDIO DE MECANISMO &nbsp;·&nbsp; MODELO PROCEDURAL &nbsp;·&nbsp; UN GRADO DE LIBERTAD</div>`);
  add(`<div class="sm" style="position:absolute;right:28px;top:884px;letter-spacing:2.2px">PUNTADA ISO 4915 · CLASE 301 <span style="color:${C.or}">//////</span></div>`);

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

  return {
    spots,
    btn,
    root: ui,
    TL,
    SP,
    chartAt: (th) => [TL.x + (wrap2pi(th) / TAU) * TL.w, TL.y + TL.lane * 1.5],
    speedKnob: (k) => [SP.x + k * SP.w, 830],
    update(s) {
      const th = wrap2pi(s.TH);
      // the dial: live arcs, the crank pointer
      {
        let h = dialStatic;
        for (const R of RINGS) {
          let d = th - R.a0;
          while (d < 0) d += TAU;
          let span = R.a1 - R.a0;
          while (span < 0) span += TAU;
          if (d <= span) h += `<path d="${arcPath(R.a0, R.a0 + d, R.r)}" fill="none" stroke="${R.col}" stroke-width="5"/>`;
        }
        const x = DC.x + 40 * Math.sin(th);
        const y = DC.y - 40 * Math.cos(th);
        h += `<line x1="${DC.x}" y1="${DC.y}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="${C.ink}" stroke-width="3" stroke-linecap="round"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4" fill="${C.or}"/><circle cx="${DC.x}" cy="${DC.y}" r="5" fill="${C.ink}"/>`;
        h += `<text x="0" y="12" font-size="13" font-weight="700" fill="${C.or}" font-family="JetBrains Mono">${Math.round(th * DEG)}°</text><text x="0" y="23" font-size="7" letter-spacing=".8" fill="${C.mute}" font-family="JetBrains Mono">EJE</text>`;
        dial.innerHTML = h;
      }
      chip.style.background = s.part === 'hook' ? C.or : s.part === 'dogs' ? C.green : s.part === 'takeup' ? C.or : C.ink;
      phTitle.textContent = s.phase.charAt(0) + s.phase.slice(1).toLowerCase();
      phSub.textContent = `PIEZA ACTIVA · ${{needle: 'AGUJA', hook: 'GARFIO', takeup: 'TIRAHILOS', dogs: 'DIENTES'}[s.part]}`;
      // readings
      const vals = [
        [LANES[0].f(th), `${(needleY(th) * 1000).toFixed(1)} mm`],
        [LANES[1].f(th), `${((takeupEye(th).y - EYE.lo) * 1000).toFixed(0)} mm`],
        [LANES[2].f(th), `${(dogY(th) * 1000).toFixed(1)} mm`],
        [((((s.phi % TAU) + TAU) % TAU) / TAU), `${Math.round(((((s.phi % TAU) + TAU) % TAU) * DEG))}°`],
      ];
      bars.forEach((b, i) => {
        b.f.style.width = `${(Math.min(1, Math.max(0, vals[i][0])) * 100).toFixed(1)}px`;
        b.v.textContent = vals[i][1];
      });
      big[0].textContent = String(s.stitches);
      big[1].textContent = String(Math.round(s.rps * 60));
      big[2].innerHTML = `${(s.feed * 100).toFixed(1)}<span style="font-size:11px;font-weight:600;color:${C.mute}"> cm</span>`;
      // buttons
      const onBtn = (k, on) => {
        btn[k].style.background = on ? C.or : '#fffdf9';
        btn[k].style.color = on ? '#fff' : C.ink;
        btn[k].style.borderColor = on ? C.or : C.faint;
      };
      for (const k of VIEWS) onBtn(k, s.view === k);
      for (const k of DISPLAY) onBtn(k, !!s.display[k]);
      btn.play.innerHTML = s.paused ? '▶' : '❚❚';
      // the timing cursor
      const cx = (th / TAU) * TL.w;
      let ch = `<line x1="${cx.toFixed(1)}" x2="${cx.toFixed(1)}" y1="0" y2="${TL.lane * 3 + 12}" stroke="${C.or}" stroke-width="1.6"/>`;
      LANES.forEach((L, i) => {
        const y = 6 + i * TL.lane + TL.lane - 5 - L.f(th) * (TL.lane - 10);
        ch += `<circle cx="${cx.toFixed(1)}" cy="${y.toFixed(1)}" r="3.6" fill="#fff" stroke="${L.col}" stroke-width="1.8"/>`;
      });
      cursorSvg.innerHTML = ch;
      thVal.style.left = `${(TL.x + cx).toFixed(1)}px`;
      thVal.textContent = `${Math.round(th * DEG)}°`;
      const sk = SP.x + s.speedK * SP.w;
      spFill.style.width = `${(s.speedK * SP.w).toFixed(1)}px`;
      spKnob.style.left = `${sk.toFixed(1)}px`;
      spVal.textContent = `${(s.rpsSet ?? s.rps).toFixed(2)} v/s`;
      // labels: an orange square, the name, the note, a thin leader to the part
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

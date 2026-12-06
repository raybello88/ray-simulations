// The N200 bench console, laid out at 1600 x 900: badge and title with the engaged gear, the WEG motor's gauges, the
// output flange, the shift lever's H pattern (1 3 5 / 2 4 R) with the stage of the shift, the controls, the SC63B gear
// table (published ratio beside the one from the solved teeth) with the power path, views and display toggles, a strip
// chart of both speeds and the motor torque, and callouts with leaders.
// update(f) redraws every live part from the frame's state; every number comes from caja.js.
import {G, gearTable, MOTOR, NAME, ratio} from './caja.js';

export const C = {ink: '#2a2521', mute: '#958a7c', faint: '#d9cdbb', line: '#eadfcd', panel: 'rgba(252,249,244,.95)', or: '#e3562a', blue: '#3c79a8'};
export const VIEWS = ['hero', 'caja', 'sincro', 'reversa', 'palanca', 'embrague'];
export const VIEW_LABEL = {hero: 'GENERAL', caja: 'CAJA', sincro: 'SINCRO', reversa: 'REVERSA', palanca: 'PALANCA', embrague: 'EMBRAGUE'};
export const MODES = ['glass', 'section', 'solid'];
export const MODE_LABEL = {glass: 'CRISTAL', section: 'CORTE', solid: 'SÓLIDO'};
export const TOGGLES = ['labels', 'orbit'];
export const TOGGLE_LABEL = {labels: 'ETIQUETAS', orbit: 'ÓRBITA'};
export const GEAR_KEYS = ['g0', 'g1', 'g2', 'g3', 'g4', 'g5', 'gR'];
export const GEAR_OF = {g0: 0, g1: 1, g2: 2, g3: 3, g4: 4, g5: 5, gR: -1};
const GEAR_LABEL = {g0: 'N', g1: '1ª', g2: '2ª', g3: '3ª', g4: '4ª', g5: '5ª', gR: 'R'};
export const SLIDERS = {
  load: {name: 'CARGA EN EL FRENO', min: 0, max: 15, unit: 'N·m', fmt: (v) => v.toFixed(1)},
  slow: {name: 'CÁMARA LENTA', min: 0.02, max: 0.3, unit: '×', fmt: (v) => v.toFixed(2)},
};
const LABELS = [
  // key, title, sub, screen offset of the label from its anchor
  ['motor', 'MOTOR WEG W01 1 HP', 'MONOFÁSICO · NEMA 56 · 110/220 V', [-80, -120]],
  ['coupling', 'ACOPLE DE MANDÍBULAS', 'ARAÑA ELÁSTICA', [-60, 110]],
  ['clutch', 'CAMPANA Y EMBRAGUE', 'DISCO Ø190 · PRENSA Ø211', [-40, -150]],
  ['box', 'CAJA SC63B', 'CARCASA DE ALUMINIO', [10, -130]],
  ['ext', 'EXTENSIÓN TRASERA', '5ª Y TORRETA SELECTORA', [-40, 120]],
  ['stand', 'PALANCA', 'DOS GUAYAS: SELECCIÓN Y ENGRANE', [30, -60]],
  ['brake', 'FRENO DE CARGA', 'PAR AJUSTABLE', [40, -90]],
  ['output', 'BRIDA DE SALIDA', 'AL CARDÁN', [10, 100]],
  ['inGear', 'EJE DE ENTRADA', `PIÑÓN z ${G.zIn} · TOMA CONSTANTE`, [-200, -90]],
  ['counter', 'CONTRAEJE', 'UNA SOLA PIEZA', [-60, 110]],
  ['s34', 'SINCRO 3–4', '4ª DIRECTA HACIA ADELANTE', [-150, -120]],
  ['s12', 'SINCRO 1–2', 'CORONA PARA LA REVERSA', [60, -150]],
  ['s5', 'SINCRO 5ª', 'EN LA EXTENSIÓN', [40, -130]],
  ['g3', '3ª · z 18', 'GIRA LOCA', [-150, 150]],
  ['g2', '2ª · z 23', 'GIRA LOCA', [-60, -170]],
  ['g1', '1ª · z 30', 'GIRA LOCA', [60, 70]],
  ['g5', '5ª · 33 → 13', 'SOBREMARCHA', [50, 80]],
  ['idler', 'PIÑÓN LOCO DE REVERSA', 'RECTO · SE DESLIZA', [-230, 90]],
  ['blocker', 'ANILLO SINCRONIZADOR', 'CONO DE BRONCE', [40, -150]],
  ['fork', 'HORQUILLA', 'EMPUJA EL MANGUITO', [-200, -90]],
  ['rail', 'TRES VARILLAS', '1–2 · 3–4 · 5–R', [-260, 10]],
  ['turret', 'TORRETA SELECTORA', 'LA MUEVEN LAS GUAYAS', [40, -90]],
  ['lever', 'PALANCA', 'PATRÓN 1 3 5 / 2 4 R', [40, -40]],
  ['fly', 'VOLANTE', 'GIRA CON EL MOTOR', [-200, -60]],
  ['disc', 'DISCO', 'Ø190 · FORRO Ø132', [-150, 90]],
  ['plate', 'PRENSA', 'MUELLE DE DIAFRAGMA', [90, -60]],
  ['relFork', 'HORQUILLA DEL EMBRAGUE', 'POR GUAYA, AL COSTADO', [60, 60]],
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
.bt.big{height:34px;font-size:13px}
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
.tr{position:absolute;left:1296px;width:262px;height:44px;border-radius:4px}
.tr.on{background:#fff2ea}
.tr .gn{position:absolute;left:8px;top:6px;font:700 22px 'JetBrains Mono',monospace;letter-spacing:-1px}
.tr .tz{position:absolute;left:56px;top:7px;font:500 9px 'JetBrains Mono',monospace;letter-spacing:1px;color:${C.mute}}
.tr .ri{position:absolute;left:56px;top:21px;font:700 13px 'JetBrains Mono',monospace}
.tr .rn{position:absolute;right:8px;top:7px;font:700 11px 'JetBrains Mono',monospace;text-align:right;line-height:15px}
.tr .rn small{font-weight:500;color:${C.mute};font-size:9px;letter-spacing:.6px}
`;
const el = (h) => {
  const d = document.createElement('div');
  d.innerHTML = h.trim();
  return d.firstElementChild;
};
const f0 = (x) => (Number.isFinite(x) ? x.toFixed(0) : '—');
const f1 = (x) => (Number.isFinite(x) ? x.toFixed(1) : '—');
const f2 = (x) => (Number.isFinite(x) ? x.toFixed(2) : '—');
const ORD = (g) => NAME(g);

const PHASE_TXT = {
  clOut: ['PISANDO EMBRAGUE', 'EL MOTOR QUEDA SUELTO'],
  neut: ['SACANDO LA MARCHA', 'MANGUITO A PUNTO MUERTO'],
  gate: ['CAMBIANDO DE CARRIL', 'LA PALANCA CRUZA LA H'],
  pre: ['APOYANDO EL ANILLO', 'EL CONO TOCA EL PIÑÓN'],
  sync: ['SINCRONIZANDO', ''],
  wait: ['ESPERANDO QUE PARE', 'LA REVERSA NO TIENE SINCRONIZADOR'],
  eng: ['ACOPLANDO', 'LOS DIENTES ENTRAN'],
  clIn: ['SOLTANDO EMBRAGUE', 'EL MOTOR TOMA LA CARGA'],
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
    spots[key] = [x + w / 2, y + (cls.includes('big') ? 17 : 12)];
    return b;
  };
  const row = (x, y, name) => {
    const r = add(`<div class="rd" style="left:${x}px;top:${y}px"><span class="sm">${name}</span><span class="v"></span></div>`);
    return r.lastElementChild;
  };
  const rule = (x, y) => add(`<div style="position:absolute;left:${x}px;top:${y}px;width:262px;height:1px;background:${C.line}"></div>`);

  // ------------------------------------------------------------ header
  add(`<div style="position:absolute;left:0;top:0;width:160px;height:89px;background:${C.or}"></div>`);
  {
    // badge: two meshing gears
    const g = (cx, cy, r, z, ph) => {
      let d = '';
      for (let i = 0; i < z * 2; i++) {
        const a0 = ((i - 0.5) / (z * 2)) * Math.PI * 2 + ph;
        const a1 = ((i + 0.5) / (z * 2)) * Math.PI * 2 + ph;
        const rr = i % 2 ? r : r + 4;
        d += `${i ? 'L' : 'M'}${(cx + rr * Math.cos(a0)).toFixed(1)} ${(cy + rr * Math.sin(a0)).toFixed(1)} L${(cx + rr * Math.cos(a1)).toFixed(1)} ${(cy + rr * Math.sin(a1)).toFixed(1)} `;
      }
      return `<path d="${d}Z" fill="none" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/><circle cx="${cx}" cy="${cy}" r="${r * 0.35}" fill="none" stroke="#fff" stroke-width="2.2"/>`;
    };
    add(`<svg style="position:absolute;left:22px;top:12px" width="116" height="66" viewBox="0 0 116 66">${g(36, 33, 20, 10, 0)}${g(83.5, 33, 12, 6, Math.PI / 6)}</svg>`);
  }
  add(`<div class="sm" style="position:absolute;left:182px;top:22px;letter-spacing:2.4px">ANATOMÍA DE UNA MÁQUINA · BANCO DIDÁCTICO · CHEVROLET N200</div>`);
  add(`<div style="position:absolute;left:181px;top:37px;font-size:33px;font-weight:700;letter-spacing:-.6px;line-height:1">Caja de cambios SC63B de 5 velocidades <span style="color:${C.or};font-weight:400">/</span></div>`);
  add(`<div class="mo" style="position:absolute;left:182px;top:77px;font-size:11.4px;letter-spacing:2.2px;color:#6d6357">MOTOR WEG W01 1 HP MONOFÁSICO · EMBRAGUE Ø190 · HELICOIDALES m 2,5 · 63 mm ENTRE EJES · 3 SINCRONIZADORES</div>`);
  add(`<div class="sm" style="position:absolute;left:1170px;top:30px;letter-spacing:2.4px">MARCHA</div>`);
  const hdGear = add(`<div style="position:absolute;left:1168px;top:42px;color:${C.or};font-size:42px;font-weight:700;letter-spacing:-1px;line-height:1"></div>`);
  add(`<div style="position:absolute;left:1262px;top:30px;width:1px;height:50px;background:${C.faint}"></div>`);
  add(`<div class="sm" style="position:absolute;left:1280px;top:30px;letter-spacing:2.4px">RELACIÓN</div>`);
  const hdRatio = add(`<div class="mo" style="position:absolute;left:1279px;top:46px;font-size:30px;font-weight:700;letter-spacing:-1px;line-height:1"></div>`);
  const hdSub = add(`<div class="sm" style="position:absolute;left:1430px;top:34px;line-height:15px;letter-spacing:1.8px"></div>`);

  // ------------------------------------------------------------ 01 motor
  panel(28, 112, 290, 236, 'MOTOR WEG W01 · 1 HP', '01');
  const mRpm = add(`<div class="mo" style="position:absolute;left:44px;top:140px;font-size:34px;font-weight:700;letter-spacing:-1.2px"></div>`);
  const mSub = add(`<div class="sm" style="position:absolute;left:46px;top:181px"></div>`);
  const mState = add(`<div class="mo" style="position:absolute;left:180px;top:150px;width:124px;text-align:right;font-size:10px;font-weight:700;letter-spacing:1.2px;line-height:14px"></div>`);
  // torque bar with the rated mark
  add(`<div class="sm" style="position:absolute;left:46px;top:204px;color:${C.ink};font-weight:700">PAR DEL MOTOR</div>`);
  const mT = add(`<div class="mo" style="position:absolute;right:${1600 - 304}px;top:202px;font-size:13px;font-weight:700"></div>`);
  add(`<div style="position:absolute;left:46px;top:224px;width:258px;height:8px;background:${C.line};border-radius:2px"></div>`);
  const mTbar = add(`<div style="position:absolute;left:46px;top:224px;height:8px;border-radius:2px;background:${C.ink}"></div>`);
  const TMAX = MOTOR.klr * MOTOR.Tr * 1.05;
  const xr = 46 + (MOTOR.Tr / TMAX) * 258;
  const xb = 46 + (MOTOR.Tpk / TMAX) * 258;
  add(`<div style="position:absolute;left:${xr}px;top:220px;width:1.5px;height:16px;background:${C.ink}"></div>`);
  add(`<div class="sm" style="position:absolute;left:${xr - 30}px;top:238px;font-size:8.5px">NOMINAL ${MOTOR.Tr.toFixed(2)}</div>`);
  add(`<div style="position:absolute;left:${xb}px;top:220px;width:1.5px;height:16px;background:${C.or}"></div>`);
  add(`<div class="sm" style="position:absolute;left:${xb - 66}px;top:238px;font-size:8.5px;color:${C.or}">MÁXIMO ${MOTOR.Tpk.toFixed(1)}</div>`);
  const mRows = {};
  [['I', 'CORRIENTE'], ['s', 'DESLIZAMIENTO'], ['P', 'POTENCIA MECÁNICA']].forEach(([k, n], i) => {
    const y = 264 + i * 26;
    if (i) rule(42, y - 7);
    mRows[k] = row(42, y, n);
  });

  // ------------------------------------------------------------ 02 output
  panel(28, 360, 290, 176, 'EJE DE SALIDA', '02');
  const oRpm = add(`<div class="mo" style="position:absolute;left:44px;top:388px;font-size:34px;font-weight:700;letter-spacing:-1.2px"></div>`);
  add(`<div class="sm" style="position:absolute;left:46px;top:424px">rpm EN LA SALIDA</div>`);
  const oRows = {};
  [['T', 'PAR EN EL FRENO'], ['P', 'POTENCIA ÚTIL'], ['eta', 'RENDIMIENTO'], ['w', 'EN RUEDA · DIF. 44/9']].forEach(([k, n], i) => {
    const y = 444 + i * 22;
    if (i) rule(42, y - 6);
    oRows[k] = row(42, y, n);
  });
  const oFormula = add(`<div class="mo" style="position:absolute;left:170px;top:394px;width:134px;text-align:right;font-size:9.5px;line-height:15px;color:#5d544a"></div>`);

  // ------------------------------------------------------------ 03 lever
  panel(28, 548, 290, 176, 'PALANCA Y EMBRAGUE', '03');
  const H = {x: 46, y: 580, w: 120, h: 120};
  const hsvg = add(`<svg style="position:absolute;left:${H.x}px;top:${H.y}px" width="${H.w}" height="${H.h}" viewBox="0 0 ${H.w} ${H.h}"></svg>`);
  const GX = {12: 18, 34: 60, '5R': 102};
  const GY = {up: 16, mid: 60, dn: 104};
  const hBase = (() => {
    const P = `M${GX[12]} ${GY.up} V${GY.dn} M${GX[34]} ${GY.up} V${GY.dn} M${GX['5R']} ${GY.up} V${GY.dn} M${GX[12]} ${GY.mid} H${GX['5R']}`;
    let s = `<path d="${P}" stroke="${C.line}" stroke-width="13" stroke-linecap="round" fill="none"/>`;
    s += `<path d="${P}" stroke="${C.faint}" stroke-width="1" fill="none"/>`;
    const lab = (t, x, y, k) => `<text data-k="${k}" x="${x}" y="${y}" font-size="11" font-family="JetBrains Mono" font-weight="700" text-anchor="middle" fill="${C.mute}">${t}</text>`;
    s += lab('1', GX[12], GY.up - 4, 1) + lab('2', GX[12], GY.dn + 13, 2) + lab('3', GX[34], GY.up - 4, 3) + lab('4', GX[34], GY.dn + 13, 4) + lab('5', GX['5R'], GY.up - 4, 5) + lab('R', GX['5R'], GY.dn + 13, -1) + lab('N', 60, GY.mid - 9, 0);
    return s;
  })();
  const lPhase = add(`<div class="mo" style="position:absolute;left:180px;top:584px;width:126px;font-size:10.5px;font-weight:700;letter-spacing:1px;line-height:15px"></div>`);
  const lSub = add(`<div class="sm" style="position:absolute;left:180px;top:618px;width:126px;white-space:normal;line-height:13px;font-size:8.8px"></div>`);
  add(`<div class="sm" style="position:absolute;left:180px;top:660px">EMBRAGUE</div>`);
  add(`<div style="position:absolute;left:180px;top:678px;width:124px;height:6px;background:${C.line};border-radius:2px"></div>`);
  const clBar = add(`<div style="position:absolute;left:180px;top:678px;height:6px;border-radius:2px;background:${C.ink}"></div>`);
  const clTxt = add(`<div class="mo" style="position:absolute;left:180px;top:690px;font-size:9.5px;font-weight:700;letter-spacing:1px"></div>`);

  // ------------------------------------------------------------ 04 controls
  panel(1282, 112, 290, 236, 'MANDO', '04');
  GEAR_KEYS.forEach((k, i) => button(k, GEAR_LABEL[k], 1296 + i * 38, 146, 34, 'big'));
  add(`<div class="sm" style="position:absolute;left:1296px;top:188px">TECLAS 0–5 Y R · CICLO COMPLETO</div>`);
  button('motor', 'MOTOR', 1296, 206, 76);
  button('volt', '110 V', 1378, 206, 62);
  const mBtnTxt = add(`<div class="sm" style="position:absolute;left:1448px;top:213px"></div>`);
  const sliders = {};
  Object.entries(SLIDERS).forEach(([k, s], i) => {
    const y = 248 + i * 46;
    add(`<div class="sm" style="position:absolute;left:1296px;top:${y}px;color:${C.ink};font-weight:700">${s.name}</div>`);
    const val = add(`<div class="mo" style="position:absolute;right:${1600 - 1558}px;top:${y - 2}px;font-size:12px;font-weight:700"></div>`);
    const tr = add(`<div class="sl" style="left:1298px;top:${y + 22}px;width:258px"><b></b><i></i></div>`);
    sliders[k] = {...s, x: 1298, w: 258, y: y + 23, val, fill: tr.firstElementChild, knob: tr.lastElementChild};
    spots[k] = [1298, y + 23];
  });

  // ------------------------------------------------------------ 05 gear table and power path
  panel(1282, 360, 290, 350, 'RELACIONES', '05');
  add(`<div class="sm" style="position:absolute;left:1336px;top:386px;font-size:8px">DIENTES · i (PUBL.)</div>`);
  add(`<div class="sm" style="position:absolute;left:1460px;top:386px;width:96px;text-align:right;font-size:8px">A PAR NOMINAL</div>`);
  const table = gearTable().map((t, i) => {
    const y = 400 + i * 36;
    const n = add(`<div class="tr" style="top:${y}px;height:34px"><div class="gn" style="top:4px;font-size:19px">${ORD(t.g)}</div><div class="tz" style="left:40px;top:3px">${t.teeth}</div><div class="ri" style="left:40px;top:16px;font-size:11.5px">i = ${t.r.toFixed(3)} <small style="font-weight:500;color:${C.mute};font-size:9px">(${t.pub.toFixed(3)})</small></div><div class="rn" style="top:3px;line-height:14px">${t.n.toFixed(0)} <small>rpm</small><br>${t.T.toFixed(1)} <small>N·m</small></div></div>`);
    return {n, g: t.g};
  });
  rule(1296, 620);
  add(`<div class="sm" style="position:absolute;left:1296px;top:627px;color:${C.ink};font-weight:700">CAMINO DE LA FUERZA</div>`);
  const path = add(`<div class="mo" style="position:absolute;left:1296px;top:643px;width:262px;font-size:9.6px;line-height:14px;letter-spacing:.2px"></div>`);
  const lastShift = add(`<div class="sm" style="position:absolute;left:1296px;top:692px;font-size:8.6px"></div>`);

  // ------------------------------------------------------------ views and display
  const BX0 = 342;
  let bx = BX0;
  const bw = {hero: 76, caja: 56, sincro: 66, reversa: 76, palanca: 78, embrague: 84, glass: 72, section: 60, solid: 66, labels: 84, orbit: 66};
  for (const v of VIEWS) {
    button(v, VIEW_LABEL[v], bx, 724, bw[v]);
    bx += bw[v] + 5;
  }
  bx += 12;
  const modeX = bx;
  for (const m of MODES) {
    button(m, MODE_LABEL[m], bx, 724, bw[m]);
    bx += bw[m] + 5;
  }
  bx += 12;
  for (const t of TOGGLES) {
    button(t, TOGGLE_LABEL[t], bx, 724, bw[t]);
    bx += bw[t] + 5;
  }
  add(`<div class="sm" style="position:absolute;left:${BX0}px;top:706px">VISTAS · V</div>`);
  add(`<div class="sm" style="position:absolute;left:${modeX}px;top:706px">MODO · G S O</div>`);

  // ------------------------------------------------------------ 06 strip chart
  panel(28, 762, 1544, 120, 'VELOCIDADES Y PAR · ÚLTIMOS 3 s DE MÁQUINA', '06');
  const CH = {x: 150, y: 790, w: 1300, h: 80};
  const cv = add(`<canvas style="position:absolute;left:${CH.x}px;top:${CH.y}px;width:${CH.w}px;height:${CH.h}px"></canvas>`);
  const ctx = cv.getContext('2d');
  add(`<div class="mo" style="position:absolute;left:46px;top:796px;font-size:10px;line-height:17px;font-weight:700"><span style="color:${C.ink}">━ rpm motor</span><br><span style="color:${C.or}">━ rpm salida</span><br><span style="color:${C.blue}">━ par motor</span></div>`);
  add(`<div class="sm" style="position:absolute;left:1462px;top:790px;line-height:15px">2200 rpm<br>${Math.round(TMAX)} N·m<br><br><br>0</div>`);

  // ------------------------------------------------------------ callouts, cursor
  const lead = add(`<svg style="position:absolute;left:0;top:0" width="1600" height="900"></svg>`);
  const calls = LABELS.map(([k, t, s, off]) => {
    const n = add(`<div class="call"><b><i></i>${t}</b>${s ? `<span>${s}</span>` : ''}</div>`);
    return {k, n, off};
  });
  const cursor = add(`<svg class="cur" width="22" height="26" viewBox="0 0 22 26"><path d="M2 2 L2 21 L7 16.5 L10.5 24 L14 22.5 L10.6 15.2 L17 15 Z" fill="#fff" stroke="${C.ink}" stroke-width="1.6" stroke-linejoin="round"/></svg>`);
  const ring = add(`<div class="ring"></div>`);

  // ------------------------------------------------------------ update
  const chartRes = {pr: 0};
  let lastH = '';
  const update = (f) => {
    const r = f.r;
    const g = r.gear;
    // header
    const shifting = r.phase !== 'idle';
    hdGear.textContent = shifting && r.target !== g ? `${ORD(g)}→${ORD(r.target)}` : ORD(g);
    hdGear.style.fontSize = shifting && r.target !== g ? '30px' : '42px';
    hdGear.style.top = shifting && r.target !== g ? '48px' : '40px';
    hdRatio.textContent = g ? Math.abs(ratio(g)).toFixed(3) : '—';
    hdSub.innerHTML = g === -1 ? 'GIRO INVERTIDO<br>POR EL PIÑÓN<br>LOCO' : g === 5 ? 'SOBREMARCHA<br>LA SALIDA GIRA<br>MÁS QUE EL MOTOR' : g === 4 ? 'TOMA DIRECTA<br>ENTRADA = SALIDA' : g ? 'DESMULTIPLICA<br>MENOS rpm<br>MÁS PAR' : 'SIN MARCHA<br>LA SALIDA<br>VA SUELTA';
    // 01 motor
    mRpm.textContent = f0(r.nm);
    mT.textContent = `${f2(r.Tm)} N·m`;
    const tw = Math.max(0, Math.min(1, r.Tm / TMAX)) * 258;
    mTbar.style.width = `${tw}px`;
    mTbar.style.background = r.over ? C.or : C.ink;
    mSub.innerHTML = r.on ? (r.startSw ? `rpm · <span style="color:${C.or}">CONDENSADOR DE ARRANQUE CONECTADO</span>` : `rpm · SÍNCRONA ${MOTOR.ns} · ${r.V} V`) : `rpm · ${r.V} V`;
    mState.innerHTML = !r.on
      ? `<span style="color:${C.mute}">APAGADO</span>`
      : r.stopped
        ? `<span style="color:${C.or}">MOTOR CALADO<br>SOBRECORRIENTE</span>`
        : r.stall
        ? `<span style="color:${C.or}">PASÓ SU PAR MÁXIMO<br>SE ESTÁ FRENANDO</span>`
        : r.over
          ? `<span style="color:${C.or}">SOBRECARGA<br>${f0(r.load * 100)} % DEL NOMINAL</span>`
          : `CARGA<br>${f0(Math.max(0, r.load) * 100)} % DEL NOMINAL`;
    mRows.I.innerHTML = `${f2(r.I)}<small>A @ ${r.V} V</small>`;
    mRows.I.style.color = r.I > MOTOR.In[r.V] * MOTOR.sf ? C.or : C.ink;
    mRows.s.innerHTML = `${f1(r.slip * 100)}<small>%</small>`;
    mRows.P.innerHTML = `${f0(r.Pin)}<small>W</small>`;
    // 02 output
    oRpm.textContent = f0(r.no);
    oRows.T.innerHTML = `${f2(r.Tout)}<small>N·m</small>`;
    oRows.P.innerHTML = `${f0(r.Pout)}<small>W</small>`;
    oRows.eta.innerHTML = Number.isFinite(r.eta) ? `${f0(r.eta * 100)}<small>%</small>` : `—<small>%</small>`;
    oRows.w.innerHTML = `${f0(r.nWheel)}<small>rpm</small> ${f0(r.TWheel)}<small>N·m</small>`;
    oFormula.innerHTML = g ? `n<sub>sal</sub> = n<sub>mot</sub> ÷ i<br>T<sub>sal</sub> = T<sub>mot</sub> × i × η` : `<span style="color:${C.mute}">PUNTO MUERTO<br>NADA ACOPLADO</span>`;
    // 03 lever: knob position in the H
    const rail = r.lx < -0.5 ? 12 : r.lx > 0.5 ? '5R' : 34;
    const uy = rail === 12 ? r.u12 : rail === 34 ? r.u34 : r.u5R;
    const kx = 60 + r.lx * 42;
    const ky = GY.mid - uy * (GY.mid - GY.up);
    const hk = `${kx.toFixed(1)},${ky.toFixed(1)},${g},${r.target}`;
    if (hk !== lastH) {
      lastH = hk;
      let s = hBase;
      s = s.replace(`data-k="${g}" `, `data-k="${g}" style="fill:${C.or}" `);
      s += `<circle cx="${kx}" cy="${ky}" r="8" fill="${C.ink}"/><circle cx="${kx - 2.5}" cy="${ky - 2.5}" r="2.2" fill="#6d6357"/>`;
      if (r.target !== g && shifting) {
        const tg = r.target;
        const [tx, ty] = tg === 0 ? [60, GY.mid] : [GX[tg === -1 || tg === 5 ? '5R' : tg <= 2 ? 12 : 34], tg === -1 ? GY.dn : tg % 2 ? GY.up : GY.dn];
        s += `<circle cx="${tx}" cy="${ty}" r="8.5" fill="none" stroke="${C.or}" stroke-width="1.5" stroke-dasharray="3 2"/>`;
      }
      hsvg.innerHTML = s;
    }
    if (r.phase === 'idle') {
      lPhase.innerHTML = g ? `<span style="color:${C.or}">${g === -1 ? 'REVERSA' : ORD(g)} ACOPLADA</span>` : 'PUNTO MUERTO';
      lSub.textContent = g === -1 ? 'EL LOCO UNE CONTRAEJE Y CORONA 1–2' : g === 4 ? 'EL MANGUITO 3–4 UNE ENTRADA Y SALIDA' : g ? 'EL MANGUITO UNE EL PIÑÓN LOCO AL EJE DE SALIDA' : 'LOS PIÑONES GIRAN LOCOS · LA SALIDA SE DETIENE';
    } else {
      const [a, b] = PHASE_TXT[r.phase];
      lPhase.innerHTML = `<span style="color:${r.phase === 'sync' ? C.or : C.ink}">${a}</span>`;
      lSub.textContent = r.phase === 'sync' ? `DIFERENCIA ${f0(Math.abs(r.dSync))} rpm · EL CONO LA IGUALA` : r.phase === 'wait' ? `ENTRADA A ${f0(Math.abs(r.wi))} rpm · SIN SINCRONIZADOR` : b;
    }
    clBar.style.width = `${r.cl * 124}px`;
    clBar.style.background = r.slipping ? C.or : C.ink;
    clTxt.innerHTML = r.slipping ? `<span style="color:${C.or}">PATINANDO</span>` : r.cl > 0.99 ? 'ACOPLADO' : r.cl < 0.01 ? 'PISADO · LIBRE' : 'EN MOVIMIENTO';
    // 04 controls
    for (const k of GEAR_KEYS) {
      const n = GEAR_OF[k];
      btn[k].classList.toggle('go', n === g && !shifting);
      btn[k].classList.toggle('on', n === r.target && shifting);
    }
    btn.motor.classList.toggle('go', r.on);
    btn.volt.textContent = `${r.V} V`;
    mBtnTxt.textContent = r.on ? 'ENCENDIDO' : 'APAGADO';
    for (const [k, s] of Object.entries(sliders)) {
      const v = f.sl[k];
      const kx2 = (v - s.min) / (s.max - s.min);
      s.fill.style.width = `${kx2 * s.w}px`;
      s.knob.style.left = `${kx2 * s.w}px`;
      s.val.textContent = `${s.fmt(v)} ${s.unit}`;
    }
    // 05 table and path
    for (const t of table) t.n.classList.toggle('on', t.g === g);
    const A = (t) => `<span style="color:${C.or}">${t}</span>`;
    if (!g) path.innerHTML = `MOTOR → EMBRAGUE → PIÑÓN ${G.zIn} → CONTRAEJE<br><span style="color:${C.mute}">LOS PIÑONES LOCOS GIRAN SIN CARGA</span>`;
    else if (g === 4) path.innerHTML = `MOTOR → EMBRAGUE → ${A(`PIÑÓN ${G.zIn}`)} → ${A('SINCRO 3–4')} → SALIDA<br><span style="color:${C.mute}">TOMA DIRECTA: EL CONTRAEJE GIRA EN VACÍO</span>`;
    else if (g === -1) path.innerHTML = `MOTOR → EMBRAGUE → ${A(`${G.zIn}→${G.zCs}`)} → ${A(`${G.rev.cs}→LOCO ${G.rev.idler}→${G.rev.ring}`)} → MANGUITO 1–2 → SALIDA<br><span style="color:${C.mute}">i = ${G.zCs}/${G.zIn} × ${G.rev.ring}/${G.rev.cs} = ${Math.abs(ratio(-1)).toFixed(3)}</span>`;
    else {
      const [zc, zm] = G.pairs[g];
      path.innerHTML = `MOTOR → EMBRAGUE → ${A(`${G.zIn}→${G.zCs}`)} → CONTRAEJE → ${A(`${zc}→${zm}`)} → ${A(g <= 2 ? 'SINCRO 1–2' : g === 5 ? 'SINCRO 5ª' : 'SINCRO 3–4')} → SALIDA<br><span style="color:${C.mute}">i = ${G.zCs}/${G.zIn} × ${zm}/${zc} = ${ratio(g).toFixed(3)}</span>`;
    }
    lastShift.textContent = 'DIENTES CALCULADOS · NO PUBLICADOS';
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
      const show = la > 0.01 && p && p[0] > 330 && p[0] < 1270 && p[1] > 100 && p[1] < 700;
      if (!show) {
        c.n.style.display = 'none';
        continue;
      }
      const lx = Math.min(1120, Math.max(345, p[0] + c.off[0]));
      const ly = Math.min(670, Math.max(110, p[1] + c.off[1]));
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
  const WIN = 3;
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
    const X = (t) => CH.w - ((tEnd - t) / WIN) * CH.w;
    ctx.fillStyle = C.mute;
    for (let s = Math.ceil((tEnd - WIN) * 2) / 2; s <= tEnd; s += 0.5) ctx.fillRect(X(s), CH.h - 4, 1, 4);
    // shift windows shaded
    ctx.fillStyle = 'rgba(227,86,42,.07)';
    let x0 = null;
    for (let j = 0; j < n; j++) {
      const k = (hist.i - n + j + hist.cap) % hist.cap;
      const x = X(hist.t[k]);
      if (hist.sh[k] && x0 === null) x0 = x;
      if ((!hist.sh[k] || j === n - 1) && x0 !== null) {
        ctx.fillRect(x0, 0, x - x0, CH.h);
        x0 = null;
      }
    }
    const line = (arr, scale, col, w) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = w;
      ctx.beginPath();
      let started = false;
      for (let j = 0; j < n; j++) {
        const k = (hist.i - n + j + hist.cap) % hist.cap;
        const x = X(hist.t[k]);
        if (x < -2) continue;
        const y = CH.h - 1 - Math.min(1, Math.max(0, arr[k] / scale)) * (CH.h - 2);
        if (started) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
        started = true;
      }
      ctx.stroke();
    };
    line(hist.T, TMAX, C.blue, 1.6);
    line(hist.nm, 2200, C.ink, 1.6);
    line(hist.no, 2200, C.or, 2.2);
  };
  return {root: ui, btn, spots, sliders, update, CH};
}

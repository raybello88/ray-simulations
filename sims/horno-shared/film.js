// The arc furnace film: one whole heat, 54 minutes of furnace time in 43 seconds. The operator walks the views: the
// whole plant with labels, the first basket dropping into the open shell, the electrodes boring into the scrap through
// the glass, the bath in section while the scrap melts, the second basket, flat bath and foamy slag, the tilt and the
// tap into the ladle, and an orbit to close. A pure function of t.
import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {arcLenAt, bathLevelAt, foamAt, HEAT, phaseFull, powerAt, scrapAt, tempAt, wrapHeat} from './arc.js';
import {createConsole, DISPLAY} from './console.js';
import {LADLE, TAPHOLE} from './furnace.js';
import {createStage} from './stage.js';

export const SCRIPT = [
  {t: 0, view: 'hero'},
  {t: 1.2, display: 'labels'},
  {t: 4.8, display: 'labels'},
  {t: 5.0, view: 'charge'},
  {t: 10.0, view: 'roof'},
  {t: 11.2, display: 'xray'},
  {t: 14.0, display: 'xray'},
  {t: 14.2, display: 'section'},
  {t: 14.5, view: 'bath'},
  {t: 20.2, display: 'section'},
  {t: 20.5, view: 'charge'},
  {t: 25.3, display: 'section'},
  {t: 25.6, view: 'bath'},
  {t: 32.0, display: 'section'},
  {t: 32.3, view: 'tap'},
  {t: 38.0, view: 'hero'},
  {t: 38.4, display: 'labels'},
  {t: 38.8, display: 'orbit'},
];
export const DURATION = 43;
export const DEFAULTS = {duration: DURATION, fps: 60, theme: 'light', hud: {enabled: false, title: 'Horno eléctrico de arco', subtitle: '· cómo funciona'}, director: {enabled: false}, watermark: ''};
const D2R = Math.PI / 180;
const smoother = (x) => {
  const u = Math.min(1, Math.max(0, x));
  return u * u * u * (u * (u * 6 - 15) + 10);
};
const ss = (a, b, t) => smoother((t - a) / (b - a));

// ------------------------------------------------------------ display toggles at film time t
export const displayAt = (t) => {
  const out = Object.fromEntries(DISPLAY.map((k) => [k, 0]));
  for (const e of SCRIPT) if (e.display && e.t <= t) out[e.display] = out[e.display] ? 0 : 1;
  return out;
};
const lastFlip = (key, t) => SCRIPT.filter((e) => e.display === key && e.t <= t).pop()?.t ?? -9;
export const easedDisplay = (key, t, dur = 0.7) => {
  const on = displayAt(t)[key];
  const k = ss(lastFlip(key, t), lastFlip(key, t) + dur, t);
  return on ? k : 1 - k;
};

// ------------------------------------------------------------ furnace time: film second -> minute of the heat
// slow while something is placed (a basket, the tap), fast while the scrap melts; the rate is smoothed over 0.6 s and
// scaled so the film ends exactly one heat after it starts
const KEYS = [[0, 0], [5, 1.5], [9.5, 3.4], [11.5, 4.8], [14.5, 7.5], [20.2, 22.4], [21.4, 23.2], [25.3, 25.9], [26.5, 27.4], [32, 46.2], [33.2, 47.0], [37.8, 50.6], [DURATION, HEAT]];
const rawRate = (t) => {
  let i = 0;
  while (i < KEYS.length - 2 && KEYS[i + 1][0] <= t) i++;
  const [t0, m0] = KEYS[i];
  const [t1, m1] = KEYS[i + 1];
  return (m1 - m0) / (t1 - t0);
};
const DT = 1 / 240;
const TMS = [0];
{
  const W = 0.3;
  const rate = (t) => {
    let s = 0;
    for (let k = -4; k <= 4; k++) s += rawRate(Math.min(DURATION, Math.max(0, t + (k / 4) * W)));
    return s / 9;
  };
  for (let i = 1; i * DT <= DURATION + DT; i++) TMS.push(TMS[i - 1] + rate((i - 0.5) * DT) * DT);
  const end = TMS[Math.round(DURATION / DT)];
  for (let i = 0; i < TMS.length; i++) TMS[i] *= HEAT / end;
}
export const tmAt = (t) => {
  const u = Math.max(0, Math.min(TMS.length - 2, t / DT));
  const i = Math.floor(u);
  return TMS[i] + (TMS[i + 1] - TMS[i]) * (u - i);
};
/** furnace minutes per film second at t */
export const mpsAt = (t) => (tmAt(t + 0.05) - tmAt(Math.max(0, t - 0.05))) / (t < 0.05 ? 0.05 + t : 0.1);

// ------------------------------------------------------------ views (degrees, metres), u = seconds on
export const VIEW_FN = {
  hero: (u) => ({tx: -0.8, ty: 3.4, tz: -2.0, az: -32 + 0.9 * u, el: 15, d: 64, sx: 0, sy: -40}),
  charge: (u) => ({tx: 0.8, ty: 4.6, tz: -0.5, az: 30 + 0.8 * u, el: 26, d: 50, sx: 0, sy: -40}),
  roof: (u) => ({tx: 0.0, ty: 4.4, tz: -1.0, az: -18 + 0.8 * u, el: 20, d: 38, sx: 0, sy: -40}),
  bath: (u) => ({tx: 0.0, ty: 1.8, tz: 0.0, az: 6 + 0.5 * u, el: 16, d: 27, sx: 0, sy: -40}),
  tap: (u) => ({tx: 3.4, ty: -2.4, tz: 0.0, az: 66 + 0.6 * u, el: 34, d: 38, sx: 0, sy: -40}),
  side: (u) => ({tx: -2.5, ty: 3.4, tz: -3.0, az: -84 + 0.6 * u, el: 14, d: 60, sx: 0, sy: -40}),
};
const VIEWS = SCRIPT.filter((e) => e.view).map((e) => [e.t, e.view]);
const blend = (a, b, k) => {
  const o = {};
  for (const key in b) o[key] = key === 'az' ? a.az + (((b.az - a.az + 540) % 360) - 180) * k : key === 'd' ? Math.exp(Math.log(a.d) + (Math.log(b.d) - Math.log(a.d)) * k) : a[key] + (b[key] - a[key]) * k;
  return o;
};
export const camAt = (t, orbit = 0) => {
  let i = 0;
  while (i < VIEWS.length - 1 && VIEWS[i + 1][0] <= t) i++;
  const cur = VIEW_FN[VIEWS[i][1]](t - VIEWS[i][0]);
  let o = cur;
  if (i > 0) {
    const k = ss(VIEWS[i][0], VIEWS[i][0] + 1.6, t);
    if (k < 1) o = blend(VIEW_FN[VIEWS[i - 1][1]](t - VIEWS[i - 1][0]), cur, k);
  }
  if (orbit > 0) o = {...o, az: o.az + 10 * Math.max(0, t - lastFlip('orbit', t)) * orbit};
  return o;
};
export const viewAt = (t) => VIEWS.filter(([a]) => a <= t).pop();

// ------------------------------------------------------------ the operator's pointer
const REST = [[820, 470], [760, 420], [900, 520], [840, 380]];
export function makeCursor(ui) {
  const EV = SCRIPT.filter((e) => e.t > 0).map((e) => ({t: e.t, spot: ui.spots[e.view || e.display]}));
  const WP = [[0, 900, 600]];
  EV.forEach((e, i) => {
    WP.push([e.t - 0.16, ...e.spot], [e.t + 0.22, ...e.spot]);
    WP.push([e.t + 1.4, ...REST[i % REST.length]]);
  });
  WP.sort((a, b) => a[0] - b[0]);
  return (t) => {
    let i = 0;
    while (i < WP.length - 2 && t > WP[i + 1][0]) i++;
    const [t0, x0, y0] = WP[i];
    const [t1, x1, y1] = WP[i + 1];
    const k = ss(t0, t1, t);
    const len = Math.hypot(x1 - x0, y1 - y0);
    const bow = Math.sin(Math.PI * k) * Math.min(24, len * 0.07);
    let press = false;
    let ring = 0;
    let rx = 0;
    let ry = 0;
    for (const e of EV) {
      if (t >= e.t - 0.07 && t < e.t + 0.09) press = true;
      if (t >= e.t && t < e.t + 0.55) {
        ring = 1 - (t - e.t) / 0.55;
        [rx, ry] = e.spot;
      }
    }
    return {x: x0 + (x1 - x0) * k + (len ? (-(y1 - y0) / len) * bow : 0), y: y0 + (y1 - y0) * k + (len ? ((x1 - x0) / len) * bow : 0), press, ring, ringX: rx, ringY: ry};
  };
}

// ------------------------------------------------------------ the labels
const V3 = THREE.Vector3;
const fmt = (x) => String(Math.round(x));
const PARTS = [
  {name: 'ELECTRODOS DE GRAFITO', sub: 'Ø 610 MM · 3 FASES', at: (m) => m.elec[2].col.localToWorld(new V3(0, 6.4, 0))},
  {name: 'BRAZOS PORTAELECTRODOS', sub: 'CONDUCEN ~50 KA', at: (m) => m.elec[1].arm.getWorldPosition(new V3())},
  {name: 'CABLES FLEXIBLES', sub: 'DEL TRANSFORMADOR 100 MVA', at: (m) => m.cableMid(1)},
  {name: 'BÓVEDA REFRIGERADA', sub: 'GIRA PARA CARGAR', at: (m) => m.parts.roof.localToWorld(new V3(2.5, 4.42, 1.9))},
  {name: 'CODO DE HUMOS', sub: 'ASPIRA LOS GASES', at: (m) => m.parts.roof.localToWorld(new V3(-2.15, 5.85, -1.3))},
  {name: 'PANELES REFRIGERADOS', sub: 'TUBOS CON AGUA', at: (m) => m.world(2.4, 2.9, 2.75)},
  {name: 'PUERTA DE ESCORIA', sub: 'Y LANZA DE OXÍGENO', at: (m) => m.world(-4.15, 2.1, 0.4)},
  {name: 'CRISOL REFRACTARIO', sub: 'LADRILLO DE MAGNESITA', at: (m) => m.world(-2.6, 0.35, -0.2), inside: true},
  {name: 'ARCO ELÉCTRICO', sub: 'MÁS DE 3000 °C', at: (m, t) => m.elec[0].col.localToWorld(new V3(0, -arcLenAt(t) * 0.5, 0)), inside: true, when: (t) => powerAt(t) > 5},
  {name: 'CHATARRA', sub: 'SE FUNDE DESDE LOS ARCOS', at: (m) => m.world(-1.9, Math.max(m.out.level + 0.4, 1.4), -0.4), inside: true, when: (t) => scrapAt(t) > 8},
  {name: 'ESCORIA ESPUMOSA', sub: 'TAPA LOS ARCOS', at: (m, t) => m.world(1.9, bathLevelAt(t) + foamAt(t) * 0.7, -0.3), inside: true, when: (t) => foamAt(t) > 0.2},
  {name: 'BAÑO DE ACERO', sub: (t) => `${fmt(tempAt(t))} °C`, at: (m, t) => m.world(-1.2, bathLevelAt(t) - 0.15, -0.3), inside: true, when: (t) => scrapAt(t) < 30},
  {name: 'PIQUERA EBT', sub: 'SANGRADO POR EL FONDO', at: (m) => m.world(TAPHOLE.x, TAPHOLE.y + 0.2, TAPHOLE.z)},
  {name: 'CUCHARA', sub: 'RECIBE 120 T', at: (m) => m.ladle.localToWorld(new V3(0, LADLE.h - 0.6, LADLE.rTop))},
  {name: 'CUNAS DE BASCULACIÓN', sub: 'INCLINAN EL HORNO 13°', at: (m) => m.world(-0.6, -1.25, 2.55)},
  {name: 'CESTA DE CARGA', sub: 'ABRE EL FONDO EN DOS', at: (m) => m.basket.localToWorld(new V3(0, 1.8, 2.55)), when: (t, m) => m.basket.visible},
];
export function makeLabels(st) {
  return (tm, o, seeInside) => {
    if (o < 0.02) return [];
    const t = wrapHeat(tm);
    const m = st.machine;
    const pts = PARTS.filter((p) => (!p.inside || seeInside) && (!p.when || p.when(t, m)))
      .map((p) => ({p, at: st.project(p.at(m, t))}))
      .filter((x) => x.at && x.at[0] > 360 && x.at[0] < 1280 && x.at[1] > 120 && x.at[1] < 690);
    const L = pts.filter((x) => x.at[0] < 800).sort((a, b) => a.at[1] - b.at[1]);
    const R = pts.filter((x) => x.at[0] >= 800).sort((a, b) => a.at[1] - b.at[1]);
    const out = [];
    const stack = (col, x, w) => {
      let y = 130;
      for (const c of col) {
        y = Math.max(y, Math.min(660, c.at[1] - 12));
        out.push({name: c.p.name, sub: typeof c.p.sub === 'function' ? c.p.sub(t) : c.p.sub, at: c.at, label: [x, y], w, o});
        y += 38;
      }
    };
    stack(L, 334, 200);
    stack(R, 1094, 200);
    return out;
  };
}

/** accent per part: the one working now */
export const glowAt = (tm) => {
  const g = {arc: 0, basket: 0, tap: 0};
  const [, , part] = phaseFull(tm);
  if (part === 'arc' || part === 'bath') g.arc = 1;
  if (part in g) g[part] = 1;
  return g;
};

export function makeConsoleFrame(ui, st) {
  const labels = makeLabels(st);
  return (s) => {
    const [, phase, part] = phaseFull(s.tm);
    ui.update({
      tm: s.tm,
      heat: Math.floor(s.tm / HEAT),
      phase,
      part,
      mps: s.mps,
      speedK: s.speedK ?? 0.3,
      view: s.view,
      display: s.display,
      paused: s.paused ?? false,
      callouts: labels(s.tm, s.labels, s.seeInside),
      cursor: s.cursor,
    });
  };
}

export function makeFilm() {
  return async ({capture}) => {
    const canvas = document.getElementById('gl');
    const st = createStage({canvas});
    const resize = () => st.resize(1600, 900, capture ? devicePixelRatio || 1 : Math.min(devicePixelRatio || 1, 2));
    resize();
    const ui = createConsole(document.getElementById('app'));
    const cursorAt = makeCursor(ui);
    const frame = makeConsoleFrame(ui, st);
    window.EAF = st;
    return {
      resize,
      render(t) {
        const tm = tmAt(t);
        const disp = displayAt(t);
        const xray = easedDisplay('xray', t);
        const section = !!disp.section;
        const cam = camAt(t, disp.orbit);
        st.frame({tm, xray, section, glow: glowAt(tm), flick: t}, {...cam, az: cam.az * D2R, el: cam.el * D2R});
        const [vt0, view] = viewAt(t);
        frame({tm, mps: mpsAt(t), view, display: disp, labels: easedDisplay('labels', t, 0.5) * ss(vt0 + 1.1, vt0 + 1.7, t), seeInside: xray > 0.5 || section, cursor: cursorAt(t)});
        return {};
      },
    };
  };
}

export const run = () => runSim(DEFAULTS, makeFilm());

// The sewing machine film: the machine (machine.js) on its table (stage.js) under the console (console.js). The operator
// sews at a readable pace and walks the views: the whole machine with labels, the head in x-ray, the side where the
// crank, link and take-up lever work in one plane, the hook in section and slow motion as it takes the loop round the
// bobbin, the feed dogs from above, the front, and an orbit to close. A pure function of t.
import * as THREE from 'three';
import {runSim} from '../kit/runtime.js';
import {createConsole, DISPLAY} from './console.js';
import {HOOK_C, NEEDLE_LEN} from './machine.js';
import {dogY, dogZ, feedTotal, hookAngle, needleY, phaseFull, S, takeupEye, wrap2pi} from './sew.js';
import {createSewStage} from './stage.js';

export const SCRIPT = [
  {t: 0, view: 'hero'},
  {t: 2.4, display: 'labels'},
  {t: 6.2, display: 'labels'},
  {t: 6.5, view: 'head'},
  {t: 7.0, display: 'xray'},
  {t: 10.0, view: 'side'},
  {t: 12.9, display: 'xray'},
  {t: 13.2, display: 'section'},
  {t: 13.5, view: 'hook'},
  {t: 14.1, display: 'slow'},
  {t: 19.2, view: 'feed'},
  {t: 22.4, display: 'slow'},
  {t: 22.7, display: 'section'},
  {t: 23.0, view: 'front'},
  {t: 25.0, view: 'hero'},
  {t: 25.4, display: 'labels'},
  {t: 25.8, display: 'orbit'},
];
export const DURATION = 31;
export const DEFAULTS = {duration: DURATION, fps: 60, theme: 'light', hud: {enabled: false, title: 'Máquina de coser', subtitle: '· cómo funciona'}, director: {enabled: false}, watermark: ''};
export const RPS = {base: 0.55, slow: 0.11};
const D2R = Math.PI / 180;
const TAU = Math.PI * 2;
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
// the shaft angle, integrated once at load from the speed schedule (slow motion eases in and out)
export const rpsAt = (t) => {
  const k = easedDisplay('slow', t, 1.0);
  return RPS.base + (RPS.slow - RPS.base) * k;
};
const DT = 1 / 240;
const THS = [0];
for (let i = 1; i * DT <= DURATION + 1; i++) THS.push(THS[i - 1] + TAU * rpsAt((i - 0.5) * DT) * DT);
// the film starts just after the needle has gone into the cloth, so frame 0 already shows the needle working
const TH0 = 1.1 * Math.PI;
export const thAt = (t) => {
  const u = Math.max(0, Math.min(THS.length - 2, t / DT));
  const i = Math.floor(u);
  return TH0 + THS[i] + (THS[i + 1] - THS[i]) * (u - i);
};

// ------------------------------------------------------------ views (degrees, metres), u = seconds on
export const VIEW_FN = {
  hero: (u) => ({tx: 0.075, ty: 0.09, tz: 0, az: -30 + 1.2 * u, el: 18, d: 1.3, sx: 0, sy: -50}),
  front: (u) => ({tx: 0.07, ty: 0.095, tz: 0, az: 2 + 1.0 * u, el: 6, d: 1.25, sx: 0, sy: -50}),
  side: (u) => ({tx: 0.0, ty: 0.11, tz: 0.008, az: -86 + 0.8 * u, el: 8, d: 0.82, sx: 0, sy: -50}),
  head: (u) => ({tx: -0.004, ty: 0.115, tz: 0.02, az: -34 + 1.4 * u, el: 12, d: 0.74, sx: 0, sy: -50}),
  hook: (u) => ({tx: 0.0, ty: -0.009, tz: -0.008, az: -22 + 1.0 * u, el: 13, d: 0.19, sx: 0, sy: -50}),
  feed: (u) => ({tx: 0.002, ty: -0.002, tz: -0.004, az: -30 + 1.2 * u, el: 12, d: 0.16, sx: 0, sy: -50}),
};
const VIEWS = SCRIPT.filter((e) => e.view).map((e) => [e.t, e.view]);
const blend = (a, b, k) => {
  const o = {};
  // distance blends in log space: the views span 0.17 m to 1 m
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
  if (orbit > 0) o = {...o, az: o.az + 12 * Math.max(0, t - lastFlip('orbit', t)) * orbit};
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
const PARTS = [
  {name: 'VOLANTE', sub: 'GIRA EL EJE PRINCIPAL', at: () => new V3(0.3, 0.205 + 0.04, 0.012)},
  {name: 'CARRETE', sub: 'HILO SUPERIOR', at: () => new V3(0.17, 0.27, 0.01)},
  {name: 'EJE PRINCIPAL', sub: '1 VUELTA = 1 PUNTADA', at: () => new V3(0.13, 0.205, 0.0), inside: true},
  {name: 'DISCOS DE TENSIÓN', sub: 'FRENAN EL HILO', at: () => new V3(-0.02, 0.19, 0.038)},
  {name: 'TIRAHILOS', sub: 'DA Y RECOGE HILO', at: (th) => new V3(-0.004, takeupEye(th).y, takeupEye(th).z)},
  {name: 'MANIVELA Y BIELA', sub: 'CARRERA 30,7 MM', at: (th) => new V3(0.006, S.crankY - 0.012, 0.0), inside: true},
  {name: 'BARRA DE AGUJA', sub: 'SUBE Y BAJA', at: (th) => new V3(0, needleY(th) + NEEDLE_LEN + 0.012, 0)},
  {name: 'AGUJA', sub: 'OJO JUNTO A LA PUNTA', at: (th) => new V3(0, Math.max(needleY(th), 0) + 0.008, 0)},
  {name: 'PRENSATELAS', sub: 'SUJETA LA TELA', at: () => new V3(0.006, S.fabric + 0.002, 0.004)},
  {name: 'DIENTES DE ARRASTRE', sub: '3,0 MM POR PUNTADA', at: (th) => new V3(0.0048, dogY(th), dogZ(th) + 0.006), inside: true},
  {name: 'GARFIO ROTATIVO', sub: '2 VUELTAS POR PUNTADA', at: (th, TH) => {
    const a = hookAngle(TH);
    return new V3(HOOK_C.x + 0.0128 * Math.sin(a), S.hookY - 0.003, HOOK_C.z + 0.0128 * Math.cos(a));
  }, inside: true},
  {name: 'BOBINA', sub: 'HILO INFERIOR', at: () => new V3(HOOK_C.x - 0.004, -0.009, HOOK_C.z), inside: true},
  {name: 'CORREA DENTADA', sub: 'EJE INFERIOR 1:1', at: () => new V3(0.235, 0.08, -0.006), inside: true},
  {name: 'TELA', sub: 'AVANZA HACIA ATRÁS', at: () => new V3(-0.05, S.fabric, 0.05)},
];
export function makeLabels(st) {
  return (TH, o, seeInside) => {
    if (o < 0.02) return [];
    const th = wrap2pi(TH);
    const pts = PARTS.filter((p) => !p.inside || seeInside)
      .map((p) => {
        const q = p.at(th, TH);
        return {p, at: st.project(q.x, q.y, q.z)};
      })
      .filter((x) => x.at && x.at[0] > 360 && x.at[0] < 1280 && x.at[1] > 120 && x.at[1] < 690);
    const L = pts.filter((x) => x.at[0] < 800).sort((a, b) => a.at[1] - b.at[1]);
    const R = pts.filter((x) => x.at[0] >= 800).sort((a, b) => a.at[1] - b.at[1]);
    const out = [];
    const stack = (col, x, w) => {
      let y = 130;
      for (const c of col) {
        y = Math.max(y, Math.min(660, c.at[1] - 12));
        out.push({name: c.p.name, sub: c.p.sub, at: c.at, label: [x, y], w, o});
        y += 38;
      }
    };
    stack(L, 334, 190);
    stack(R, 1104, 190);
    return out;
  };
}

/** glow per part: the one working now, eased across phase changes */
export const glowAt = (th) => {
  const g = {needle: 0, hook: 0, takeup: 0, dogs: 0};
  const [, , part] = phaseFull(th);
  g[part] = 1;
  return g;
};

export function makeConsoleFrame(ui, st) {
  const labels = makeLabels(st);
  return (s) => {
    const th = wrap2pi(s.TH);
    const [, phase, part] = phaseFull(th);
    const out = st.machine.out;
    ui.update({
      TH: s.TH,
      phase,
      part,
      phi: out.phi,
      stitches: out.stitches,
      feed: out.feed,
      rps: s.rps,
      rpsSet: s.rpsSet,
      speedK: s.speedK ?? 0.5,
      view: s.view,
      display: s.display,
      paused: s.paused ?? false,
      callouts: labels(s.TH, s.labels, s.seeInside),
      cursor: s.cursor,
    });
  };
}

export function makeFilm() {
  return async ({capture}) => {
    const canvas = document.getElementById('gl');
    const st = createSewStage({canvas});
    const resize = () => st.resize(1600, 900, capture ? devicePixelRatio || 1 : Math.min(devicePixelRatio || 1, 2));
    resize();
    const ui = createConsole(document.getElementById('app'));
    const cursorAt = makeCursor(ui);
    const frame = makeConsoleFrame(ui, st);
    window.SEW = st;
    return {
      resize,
      render(t) {
        const TH = thAt(t);
        const disp = displayAt(t);
        const xray = easedDisplay('xray', t);
        const section = !!disp.section;
        const cam = camAt(t, disp.orbit);
        st.frame({TH, xray, section, glow: glowAt(TH)}, {...cam, az: cam.az * D2R, el: cam.el * D2R});
        const [vt0, view] = viewAt(t);
        frame({TH, rps: rpsAt(t), view, display: disp, labels: easedDisplay('labels', t, 0.5) * ss(vt0 + 1.1, vt0 + 1.7, t), seeInside: xray > 0.5 || section, cursor: cursorAt(t)});
        return {};
      },
    };
  };
}

export const run = () => runSim(DEFAULTS, makeFilm());
void feedTotal;

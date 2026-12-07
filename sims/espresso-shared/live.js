// The espresso machine as a page you drive. PREPARAR / PARAR lift and drop the E61 lever; MOLIENDA changes the grind
// (and so the puck's permeability), PRESIÓN DE BOMBA the pump's bypass setting. Six views, three display modes,
// labels, orbit by drag, zoom on the wheel. Left alone it plays film.js's script as an auto tour with a cursor; any
// click, drag, wheel or key hands control over, 25 s of quiet hands it back.
import {createResponsive} from '../kit/responsive.js';
import {warmComposer} from '../kit/warm.js';
import {createConsole, MODES, SLIDERS, TOGGLES, VIEWS} from './console.js';
import {cursorAt, DURATION, INIT, SCRIPT, VIEW_FN, VIEW_LABELS, VIEW_NOTE} from './film.js';
import {createSim, readout, step, SHOT_MAX} from './espresso.js';
import {createEspressoStage} from './stage.js';

const W = 1600;
const H = 900;
const IDLE = 25;
const D2R = Math.PI / 180;
const ROT_SLOW = 1 / 24; // the pump turns 24 times slower on screen than in life
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const wrap = (d) => ((((d + 180) % 360) + 360) % 360) - 180;

const CSS = `
html,body{background:#f2e9dc;overflow:hidden;margin:0}
#app{position:absolute!important;inset:auto!important;left:0;top:0;width:${W}px;height:${H}px;transform-origin:0 0}
#gl{position:absolute;left:0;top:0;width:${W}px;height:${H}px;touch-action:none;cursor:grab}
#gl.drag{cursor:grabbing}
.bt{pointer-events:auto;cursor:pointer}
.bt:hover{filter:brightness(.96)}
.hit{position:absolute;pointer-events:auto;cursor:ew-resize}
.tourchip{position:absolute;left:800px;top:104px;transform:translateX(-50%);display:flex;align-items:center;gap:7px;height:22px;padding:0 11px;border:1px solid #eadfcd;border-radius:4px;background:rgba(252,249,244,.95);color:#2a2521;font:700 9px 'JetBrains Mono',monospace;letter-spacing:1.3px;white-space:nowrap;cursor:pointer;pointer-events:auto}
.tourchip i{display:block;width:6px;height:6px;border-radius:50%;background:#e3562a}
.tourchip.on i{animation:blink 1.2s steps(2) infinite}
@keyframes blink{50%{opacity:.15}}
.turn{position:fixed;left:0;right:0;bottom:18px;text-align:center;font:600 12px/1.4 'JetBrains Mono',monospace;letter-spacing:1px;color:#9b8f80;text-transform:uppercase;display:none}
@media (orientation:portrait) and (max-width:820px){.turn{display:block}}
`;

export function runLive() {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  document.title = 'Cómo funciona una cafetera exprés · grupo E61';
  const app = document.getElementById('app');
  const canvas = document.createElement('canvas');
  canvas.id = 'gl';
  app.appendChild(canvas);
  const st = createEspressoStage({canvas});
  const ui = createConsole(app);
  const rs = createResponsive({app, W, H, ui});

  // ------------------------------------------------------------ quality tiers
  const TIERS = [
    {samples: 8, shadow: 4096, pr: 2, chartEvery: 1},
    {samples: 4, shadow: 2048, pr: 1.5, chartEvery: 2},
    {samples: 2, shadow: 1024, pr: 1, chartEvery: 3},
  ];
  const light = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 700;
  let tier = light ? 2 : 0;
  let scale = 1;
  const fit = () => {
    scale = rs.fit();
    st.resize(W, H, clamp((devicePixelRatio || 1) * scale, 0.75, TIERS[tier].pr));
  };
  const applyTier = () => {
    const {samples, shadow} = TIERS[tier];
    st.setQuality({samples, shadow});
    fit();
  };
  applyTier();
  addEventListener('resize', fit);
  const toStage = (cx, cy) => {
    const r = app.getBoundingClientRect();
    return [(cx - r.left) / scale, (cy - r.top) / scale];
  };
  const tourChip = document.createElement('div');
  tourChip.className = 'tourchip';
  ui.root.appendChild(tourChip);
  rs.tour(tourChip);
  const turnNote = document.createElement('div');
  turnNote.className = 'turn';
  turnNote.textContent = 'Gira el móvil para ver la consola completa';
  document.body.appendChild(turnNote);

  // ------------------------------------------------------------ state
  let T = 0;
  const sim = createSim();
  const S = {view: INIT.view, mode: INIT.mode, toggles: {labels: INIT.labels, orbit: INIT.orbit}, u: INIT.u, sl: {...INIT.sl}, viewAt: 0, orbitAt: 0};
  const off = {az: 0, el: 0, k: 1};
  const cam = {...VIEW_FN.hero(0)};
  let labelsK = 1;
  let ring = {t: -9, x: 0, y: 0};
  const vis = {rotor: 0};
  // the shot profile, sampled ten times a second of shot time; the previous shot stays as a ghost
  const newShot = () => ({n: 0, t: new Float32Array(SHOT_MAX), P: new Float32Array(SHOT_MAX), q: new Float32Array(SHOT_MAX), m: new Float32Array(SHOT_MAX), c: new Float32Array(SHOT_MAX)});
  let shot = newShot();
  let prev = null;
  const pulse = (k) => {
    const s = ui.spots[k];
    if (s) ring = {t: T, x: s[0], y: s[1]};
  };

  // one place every operator move goes through: the visitor's clicks and the tour's beats alike
  const act = (k) => {
    if (k === 'brew') {
      if (!S.u) {
        if (shot.n > 5) prev = shot;
        shot = newShot();
      }
      S.u = 1;
    } else if (k === 'stop') S.u = 0;
    else if (VIEWS.includes(k)) {
      S.view = k;
      S.viewAt = T;
      Object.assign(off, {az: 0, el: 0, k: 1});
    } else if (MODES.includes(k)) S.mode = k;
    else if (TOGGLES.includes(k)) {
      S.toggles[k] = !S.toggles[k];
      if (k === 'orbit') S.orbitAt = T;
    }
    pulse(k);
  };

  // ------------------------------------------------------------ the tour
  const AP = {on: true, t0: 0, next: 0, slide: null};
  let lastInput = 0;
  const startTour = () => {
    AP.on = true;
    AP.t0 = T;
    AP.next = 0;
    AP.slide = null;
    Object.assign(S, {view: INIT.view, mode: INIT.mode, u: INIT.u, viewAt: T});
    S.toggles = {labels: INIT.labels, orbit: INIT.orbit};
    S.sl = {...INIT.sl};
    Object.assign(off, {az: 0, el: 0, k: 1});
  };
  const takeOver = () => {
    lastInput = T;
    AP.on = false;
    AP.slide = null;
  };
  tourChip.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    lastInput = T;
    if (AP.on) takeOver();
    else startTour();
  });
  addEventListener('pointerdown', (e) => {
    if (e.target !== tourChip) takeOver();
  });
  const slVal = (k, u) => {
    const s = SLIDERS[k];
    let v = s.min + clamp(u, 0, 1) * (s.max - s.min);
    if (s.snap) v = Math.round(v / s.snap) * s.snap;
    return v;
  };
  const slX = (k, v) => {
    const s = ui.sliders[k];
    return s.x + ((v - s.min) / (s.max - s.min)) * s.w;
  };
  const fromVals = {};
  const spotOf = (b, end) => {
    if (b.to === undefined) return ui.spots[b.k];
    const s = ui.sliders[b.k];
    const v0 = fromVals[b.t] ?? INIT.sl[b.k];
    return [slX(b.k, end ? b.to : v0), s.y];
  };
  {
    const cur = {...INIT.sl};
    for (const b of SCRIPT)
      if (b.to !== undefined) {
        fromVals[b.t] = cur[b.k];
        cur[b.k] = b.to;
      }
  }

  // ------------------------------------------------------------ controls
  for (const k of ['brew', 'stop', ...VIEWS, ...MODES, ...TOGGLES])
    ui.btn[k].addEventListener('click', () => {
      takeOver();
      act(k);
    });
  for (const [k, s] of Object.entries(ui.sliders)) {
    rs.slider({name: s.name, set: (u) => (S.sl[k] = slVal(k, u)), get: () => (S.sl[k] - s.min) / (s.max - s.min), text: () => `${s.fmt ? s.fmt(S.sl[k]) : S.sl[k].toFixed(2)} ${s.unit || ''}`});
    const d = document.createElement('div');
    d.className = 'hit';
    Object.assign(d.style, {left: `${s.x - 10}px`, top: `${s.y - 12}px`, width: `${s.w + 20}px`, height: '24px'});
    const move = (e) => {
      const [x] = toStage(e.clientX, e.clientY);
      S.sl[k] = slVal(k, (x - s.x) / s.w);
      lastInput = T;
    };
    d.addEventListener('pointerdown', (e) => {
      takeOver();
      d.setPointerCapture(e.pointerId);
      const up = () => {
        removeEventListener('pointermove', move);
        removeEventListener('pointerup', up);
      };
      addEventListener('pointermove', move);
      addEventListener('pointerup', up);
      move(e);
    });
    ui.root.appendChild(d);
  }
  addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const key = e.key.toLowerCase();
    const map = {1: 'hero', 2: 'side', 3: 'boiler', 4: 'group', 5: 'puck', 6: 'cup', e: 'brew', a: 'stop', c: 'section', x: 'glass', s: 'solid', l: 'labels'};
    if (!map[key]) return;
    takeOver();
    act(map[key]);
    e.preventDefault();
  });
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => {
    drag = {x: e.clientX, y: e.clientY};
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('drag');
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    off.az -= ((e.clientX - drag.x) / scale) * 0.3;
    off.el = clamp(off.el + ((e.clientY - drag.y) / scale) * 0.2, -15, 70);
    drag = {x: e.clientX, y: e.clientY};
    lastInput = T;
  });
  const endDrag = () => {
    drag = null;
    canvas.classList.remove('drag');
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      takeOver();
      off.k = clamp(off.k * Math.exp(e.deltaY * 0.0012), 0.3, 2.4);
    },
    {passive: false},
  );

  // ------------------------------------------------------------ the frame
  startTour();
  let last = performance.now();
  let frameN = 0;
  const perf = {n: 0, sum: 0, slow: 0, age: 0};
  const frame = (now) => {
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    T += dt;
    frameN++;
    if (tier < TIERS.length - 1) {
      perf.age += dt;
      if (perf.age > 0.6) {
        perf.sum += dt;
        perf.n++;
        if (perf.sum >= 0.5 && perf.n >= 6) {
          perf.slow = perf.sum / perf.n > 0.022 ? perf.slow + 1 : 0;
          perf.sum = 0;
          perf.n = 0;
          if (perf.slow >= (perf.age < 6 ? 1 : 2)) {
            tier++;
            applyTier();
            Object.assign(perf, {age: 0, slow: 0});
          }
        }
      }
    }

    // the tour: fire every beat whose time has come, ease the slider it is dragging
    let cursor;
    if (AP.on) {
      let c = T - AP.t0;
      if (c >= DURATION) {
        startTour();
        c = 0;
      }
      while (AP.next < SCRIPT.length && SCRIPT[AP.next].t <= c) {
        const b = SCRIPT[AP.next++];
        if (b.to !== undefined) AP.slide = {b, v0: fromVals[b.t]};
        else act(b.k);
      }
      if (AP.slide) {
        const {b, v0} = AP.slide;
        const k = clamp((c - b.t) / b.dur, 0, 1);
        const kk = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        S.sl[b.k] = v0 + (b.to - v0) * kk;
        if (k >= 1) AP.slide = null;
      }
      const cu = cursorAt(c, spotOf);
      const rk = Math.max(0, 1 - (T - ring.t) / 0.55);
      cursor = {...cu, ring: rk, ringX: ring.x, ringY: ring.y};
    } else {
      if (T - lastInput > IDLE) startTour();
      const rk = Math.max(0, 1 - (T - ring.t) / 0.55);
      cursor = {x: -99, y: -99, press: false, ring: rk, ringX: ring.x, ringY: ring.y};
    }

    // the machine, in real time
    const u = {brew: S.u, grind: S.sl.grind, pump: S.sl.pump};
    step(sim, u, dt);
    const r = readout(sim, u);
    vis.rotor += (r.rpm / 60) * 2 * Math.PI * dt * ROT_SLOW;
    if ((S.u || r.drip > 0.02) && shot.n < SHOT_MAX && r.t >= (shot.n ? shot.t[shot.n - 1] + 0.1 : 0)) {
      const i = shot.n++;
      shot.t[i] = r.t;
      shot.P[i] = r.P / 1e5;
      shot.q[i] = r.drip;
      shot.m[i] = r.out;
      shot.c[i] = r.conc;
    }

    // camera
    const since = T - S.viewAt;
    const tgt = VIEW_FN[S.view](T);
    tgt.az += off.az + (S.toggles.orbit ? 10 * (T - S.orbitAt) : 0);
    tgt.el = clamp(tgt.el + off.el, -12, 85);
    tgt.d *= off.k;
    const k = 1 - Math.exp(-dt / 0.38);
    cam.az += wrap(tgt.az - cam.az) * k;
    for (const key of ['tx', 'ty', 'tz', 'el', 'd', 'sx', 'sy']) cam[key] += (tgt[key] - cam[key]) * k;

    st.frame({mode: S.mode, rotor: vis.rotor, dt, r, t: T}, {...cam, az: cam.az * D2R, el: cam.el * D2R});
    labelsK += ((S.toggles.labels ? 1 : 0) * clamp((since - 0.9) / 0.6, 0, 1) - labelsK) * Math.min(1, dt * 8);
    const A = st.machine.anchors();
    // solid mode hides the inside: no callouts for parts nobody can see
    const INSIDE = ['boiler', 'steam', 'hx', 'heater', 'pressurestat', 'up', 'down', 'pre', 'gicleur', 'shower', 'puck', 'basket', 'pump', 'tank'];
    const keep = VIEW_LABELS[S.view].filter((key) => S.mode !== 'solid' || !INSIDE.includes(key));
    const proj = {};
    for (const key of keep) proj[key] = st.project(A[key]);
    ui.update({r, brewing: S.u === 1, sl: S.sl, view: S.view, mode: S.mode, toggles: S.toggles, shot, prev, skipChart: frameN % TIERS[tier].chartEvery !== 0, proj, labels: labelsK, cursor, rotor: vis.rotor, notes: VIEW_NOTE});
    if (tourChip.classList.contains('on') !== AP.on || !tourChip.firstChild) {
      tourChip.classList.toggle('on', AP.on);
      tourChip.innerHTML = AP.on ? '<i></i>TOUR AUTOMÁTICO · CLIC PARA TOMAR EL MANDO' : '▶ REANUDAR TOUR';
    }
    if (!window.SIM_SHOWN) {
      window.SIM_SHOWN = true;
      dispatchEvent(new Event('simframe'));
    }
    requestAnimationFrame(frame);
  };
  // compile the glass and section programs too, so the first toggle never stalls
  const warm = async () => {
    const r = readout(sim, {brew: 0, grind: INIT.sl.grind, pump: INIT.sl.pump});
    for (const m of ['glass', 'section']) {
      st.machine.update({mode: m, rotor: 0, dt: 0, r: {...r, drip: 1, out: 20, fill: 1}, t: 0});
      await warmComposer(st.renderer, st.composer, st.scene, st.camera);
    }
    st.machine.update({mode: INIT.mode, rotor: 0, dt: 0, r, t: 0});
  };
  warm().then(() => requestAnimationFrame(frame));
  window.LIVE = {st, sim, S, cam, act, startTour, takeOver, get tier() {
    return tier;
  }, get T() {
    return T;
  }};
}

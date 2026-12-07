// The cylinder as a page you drive. AVANCE / RETROCESO switch the valve's coil, CICLO runs it back and forth on its
// end sensors; PRESIÓN, CARGA, REGULADOR and TIEMPO set the supply, the load, the meter-out flow controls and the
// slow motion. Five views, three display modes, labels, orbit by drag, zoom on the wheel. The physics runs live
// (pneu.js, 20 µs substeps). Left alone it plays film.js's script as an auto tour with a cursor; any click, drag,
// wheel or key hands control over, 25 s of quiet hands it back.
import {createResponsive} from '../kit/responsive.js';
import {warmComposer} from '../kit/warm.js';
import {createConsole, MODES, SLIDERS, TOGGLES, VIEWS} from './console.js';
import {cursorAt, DURATION, INIT, SCRIPT, VIEW_FN, VIEW_LABELS} from './film.js';
import {command, createSim, P, PA, readout, step} from './pneu.js';
import {createCylStage} from './stage.js';

const W = 1600;
const H = 900;
const IDLE = 25;
const D2R = Math.PI / 180;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const wrap = (d) => ((((d + 180) % 360) + 360) % 360) - 180;
const R_AIR = 287 * 293.15;
const TUBE_A = Math.PI * 0.002 * 0.002; // 6/4 hose bore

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
  document.title = 'Cilindro neumático de doble efecto';
  const app = document.getElementById('app');
  const canvas = document.createElement('canvas');
  canvas.id = 'gl';
  app.appendChild(canvas);
  const st = createCylStage({canvas});
  const ui = createConsole(app);
  const rs = createResponsive({app, W, H, ui});

  // ------------------------------------------------------------ quality tiers
  const TIERS = [
    {samples: 8, shadow: 4096, pr: 2, chartEvery: 1},
    {samples: 4, shadow: 2048, pr: 1.5, chartEvery: 1},
    {samples: 2, shadow: 1024, pr: 1, chartEvery: 2},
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
  const note = document.createElement('div');
  note.className = 'turn';
  note.textContent = 'Gira el móvil para ver la consola completa';
  document.body.appendChild(note);

  // ------------------------------------------------------------ state
  let T = 0;
  const sim = createSim();
  const S = {view: INIT.view, mode: INIT.mode, toggles: {labels: INIT.labels, orbit: INIT.orbit}, cycle: false, sl: {...INIT.sl}, viewAt: 0, orbitAt: 0, doneAt: -1};
  const off = {az: 0, el: 0, k: 1};
  const cam = {...VIEW_FN.hero(sim, 0)};
  let labelsK = 1;
  let ring = {t: -9, x: 0, y: 0};
  const phase = {A: 0, B: 0};
  const HC = 2400;
  const hist = {cap: HC, i: 0, n: 0, t: new Float32Array(HC), pA: new Float32Array(HC), pB: new Float32Array(HC), x: new Float32Array(HC)};
  const pulse = (k) => {
    const s = ui.spots[k];
    if (s) ring = {t: T, x: s[0], y: s[1]};
  };

  // one place every operator move goes through: the visitor's clicks and the tour's beats alike
  const act = (k) => {
    if (k === 'extend' || k === 'retract') {
      S.cycle = false;
      command(sim, k === 'extend' ? 1 : 0);
    } else if (k === 'cycle') {
      S.cycle = !S.cycle;
      if (S.cycle) command(sim, sim.x > P.L / 2 ? 0 : 1);
    } else if (VIEWS.includes(k)) {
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
    Object.assign(S, {view: INIT.view, mode: INIT.mode, cycle: false, viewAt: T});
    S.toggles = {labels: INIT.labels, orbit: INIT.orbit};
    S.sl = {...INIT.sl};
    Object.assign(off, {az: 0, el: 0, k: 1});
    command(sim, INIT.u);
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
  // where the tour cursor goes for a beat: a button's centre, or a slider knob from its value to the target
  const fromVals = {};
  const spotOf = (b, end) => {
    if (b.to === undefined) return ui.spots[b.k];
    const s = ui.sliders[b.k];
    const v0 = fromVals[b.t] ?? INIT.sl[b.k];
    return [slX(b.k, end ? b.to : v0), s.y];
  };
  {
    // each slider beat starts from the value the previous beat on that slider left
    const cur = {...INIT.sl};
    for (const b of SCRIPT)
      if (b.to !== undefined) {
        fromVals[b.t] = cur[b.k];
        cur[b.k] = b.to;
      }
  }

  // ------------------------------------------------------------ controls
  for (const k of ['extend', 'retract', 'cycle', ...VIEWS, ...MODES, ...TOGGLES])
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
    const map = {1: 'hero', 2: 'side', 3: 'piston', 4: 'cushion', 5: 'valve', a: 'extend', r: 'retract', c: 'cycle', g: 'glass', s: 'section', o: 'solid', l: 'labels'};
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
      off.k = clamp(off.k * Math.exp(e.deltaY * 0.0012), 0.35, 2.4);
    },
    {passive: false},
  );

  // ------------------------------------------------------------ the frame
  startTour();
  step(sim, {ps_g: INIT.sl.ps * 1e5, load: INIT.sl.load, reg: INIT.sl.reg / 100}, 0.6); // settle the chambers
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
        if (SLIDERS[b.k].snap) S.sl[b.k] = Math.round(S.sl[b.k] / SLIDERS[b.k].snap) * SLIDERS[b.k].snap;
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

    // physics, in slow motion
    const prm = {ps_g: S.sl.ps * 1e5, load: S.sl.load, reg: S.sl.reg / 100};
    const sdt = Math.min(0.03, dt * S.sl.slow);
    step(sim, prm, sdt);
    if (S.cycle && sim.stroke.done) {
      if (S.doneAt < 0) S.doneAt = sim.t;
      if (sim.t - S.doneAt > 0.25) {
        command(sim, sim.u ? 0 : 1);
        S.doneAt = -1;
      }
    } else S.doneAt = -1;
    const r = readout(sim, prm);
    hist.t[hist.i] = sim.t;
    hist.pA[hist.i] = r.pA_g / 1e5;
    hist.pB[hist.i] = r.pB_g / 1e5;
    hist.x[hist.i] = r.x;
    hist.i = (hist.i + 1) % HC;
    hist.n = Math.min(HC, hist.n + 1);
    // beads in the hoses travel with the volume flow (in the hose's own pressure), slowed down to be seen
    const vel = (q, p) => (q * R_AIR) / p / TUBE_A; // m/s in the hose
    for (const [k, q, p, L] of [['A', sim.q1, sim.p1, st.machine.hoses.A], ['B', sim.q2, sim.p2, st.machine.hoses.B]]) {
      const v = clamp(vel(q, p) * 0.012, -0.45, 0.45); // m/s on screen
      phase[k] -= (v * sdt * 6) / L;
    }

    // camera
    const since = T - S.viewAt;
    const tgt = VIEW_FN[S.view](sim, T);
    tgt.az += off.az + (S.toggles.orbit ? 12 * (T - S.orbitAt) : 0);
    tgt.el = clamp(tgt.el + off.el, -12, 85);
    tgt.d *= off.k;
    const k = 1 - Math.exp(-dt / 0.32);
    cam.az += wrap(tgt.az - cam.az) * k;
    for (const key of ['tx', 'ty', 'tz', 'el', 'd', 'sx', 'sy']) cam[key] += (tgt[key] - cam[key]) * (key === 'tx' && S.view === 'piston' ? Math.max(k, 0.5) : k);

    st.frame(
      {x: sim.x, p1: sim.p1, p2: sim.p2, spool: sim.spool, u: sim.u, load: S.sl.load, mode: S.mode, phaseA: phase.A, phaseB: phase.B, flowA: sim.q1, flowB: sim.q2, sensA: r.sensA, sensB: r.sensB},
      {...cam, az: cam.az * D2R, el: cam.el * D2R},
    );
    // callouts fade in once the camera has settled on a view
    labelsK += ((S.toggles.labels ? 1 : 0) * clamp((since - 0.9) / 0.6, 0, 1) - labelsK) * Math.min(1, dt * 8);
    const A = st.machine.anchors(sim);
    // solid mode hides the inside: no callouts for parts nobody can see
    const INSIDE = ['camA', 'camB', 'piston', 'seal', 'cushion'];
    const keep = VIEW_LABELS[S.view].filter((key) => S.mode !== 'solid' || !INSIDE.includes(key));
    const proj = {};
    for (const key of keep) proj[key] = st.project(A[key]);
    ui.update({r, prm, sl: S.sl, cycle: S.cycle, view: S.view, mode: S.mode, toggles: S.toggles, hist, skipChart: frameN % TIERS[tier].chartEvery !== 0, proj, labels: labelsK, cursor});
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
  warmComposer(st.renderer, st.composer, st.scene, st.camera).then(() => requestAnimationFrame(frame));
  window.LIVE = {st, sim, S, cam, act, startTour, takeOver, get tier() {
    return tier;
  }, get T() {
    return T;
  }, PA};
}

// The soft-serve machine as a page you drive. DESPACHAR pulls one cone, CERRAR shuts the valve; CONSISTENCIA sets the
// ice fraction the controller holds, AIRE the overrun, VELOCIDAD DEL TIEMPO how fast machine time runs. Six views,
// three display modes, labels, orbit by drag, zoom on the wheel. Left alone it plays film.js's script as an auto tour with a cursor; any
// click, drag, wheel or key hands control over, 25 s of quiet hands it back.
import {createResponsive} from '../kit/responsive.js';
import {warmComposer} from '../kit/warm.js';
import {createConsole, MODES, SLIDERS, TOGGLES, VIEWS} from './console.js';
import {cursorAt, DURATION, INIT, SCRIPT, VIEW_FN, VIEW_LABELS, VIEW_NOTE} from './film.js';
import {createSim, pull, readout, settle, step, stop} from './helado.js';
import {createHeladoStage} from './stage.js';

const W = 1600;
const H = 900;
const IDLE = 25;
const D2R = Math.PI / 180;
const DASH_SLOW = 1 / 4; // the dasher turns 4 times slower on screen than in life
const FAN_RPM = 1450;
const FAN_SLOW = 1 / 40;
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
  document.title = 'Cómo funciona una máquina de helado suave';
  const app = document.getElementById('app');
  const canvas = document.createElement('canvas');
  canvas.id = 'gl';
  app.appendChild(canvas);
  const st = createHeladoStage({canvas});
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
  const uOf = (sl) => ({cons: sl.cons, air: sl.air});
  let sim = settle(createSim(), uOf(INIT.sl));
  const S = {view: INIT.view, mode: INIT.mode, toggles: {labels: INIT.labels, orbit: INIT.orbit}, sl: {...INIT.sl}, viewAt: 0, orbitAt: 0};
  const off = {az: 0, el: 0, k: 1};
  const cam = {...VIEW_FN.hero(0)};
  let labelsK = 1;
  let ring = {t: -9, x: 0, y: 0};
  const vis = {dasher: 0, fan: 0, fanW: 0};
  // the record: one sample every quarter second of machine time, the last four minutes kept
  const HC = 1200;
  const hist = {cap: HC, i: 0, n: 0, dt: 0.25, span: 240, next: 0, t: new Float32Array(HC), T: new Float32Array(HC), p: new Float32Array(HC), c: new Uint8Array(HC), d: new Uint8Array(HC)};
  const pulse = (k) => {
    const s = ui.spots[k];
    if (s) ring = {t: T, x: s[0], y: s[1]};
  };

  // one place every operator move goes through: the visitor's clicks and the tour's beats alike
  const act = (k) => {
    if (k === 'pull') pull(sim);
    else if (k === 'stop') stop(sim);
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
    Object.assign(S, {view: INIT.view, mode: INIT.mode, viewAt: T});
    // the tour starts from a machine at rest at its set consistency, the valve shut
    sim = settle(createSim(), uOf(INIT.sl));
    hist.n = 0;
    hist.next = 0;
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
  for (const k of ['pull', 'stop', ...VIEWS, ...MODES, ...TOGGLES])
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
    const map = {1: 'hero', 2: 'side', 3: 'cyl', 4: 'door', 5: 'cold', 6: 'cone', e: 'pull', a: 'stop', c: 'section', x: 'glass', s: 'solid', l: 'labels'};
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

    // the machine, in machine time; a draw always runs at real speed so the cone fills as it would
    const u = uOf(S.sl);
    step(sim, u, dt * (sim.open || sim.valve > 0.05 ? 1 : S.sl.speed));
    const r = readout(sim, u);
    vis.dasher += (r.rpm / 60) * 2 * Math.PI * dt * DASH_SLOW;
    vis.fanW += ((r.comp ? 1 : 0) - vis.fanW) * Math.min(1, dt * 1.5);
    vis.fan += (FAN_RPM / 60) * 2 * Math.PI * dt * FAN_SLOW * vis.fanW;
    while (sim.t >= hist.next) {
      const i = hist.i;
      hist.t[i] = hist.next;
      hist.T[i] = r.T;
      hist.p[i] = r.phi;
      hist.c[i] = r.comp ? 1 : 0;
      hist.d[i] = r.valve > 0.3 ? 1 : 0;
      hist.i = (i + 1) % HC;
      hist.n = Math.min(HC, hist.n + 1);
      hist.next += hist.dt;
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

    st.frame({mode: S.mode, dasher: vis.dasher, fan: vis.fan, dt, r, t: T}, {...cam, az: cam.az * D2R, el: cam.el * D2R});
    labelsK += ((S.toggles.labels ? 1 : 0) * clamp((since - 0.9) / 0.6, 0, 1) - labelsK) * Math.min(1, dt * 8);
    const A = st.machine.anchors();
    // solid mode hides the inside: no callouts for parts nobody can see
    const INSIDE = ['feed', 'dasher', 'product', 'coil', 'gear', 'motor', 'belt', 'comp', 'cond', 'fan', 'txv', 'valve'];
    const keep = VIEW_LABELS[S.view].filter((key) => S.mode !== 'solid' || !INSIDE.includes(key));
    const proj = {};
    for (const key of keep) proj[key] = st.project(A[key]);
    ui.update({r, sl: S.sl, view: S.view, mode: S.mode, toggles: S.toggles, hist, skipChart: frameN % TIERS[tier].chartEvery !== 0, proj, labels: labelsK, cursor, fan: vis.fan, notes: VIEW_NOTE});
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
    const r = readout(sim, uOf(INIT.sl));
    for (const m of ['glass', 'section']) {
      st.machine.update({mode: m, dasher: 0, fan: 0, dt: 0, r: {...r, valve: 1, coneMl: 160}, t: 0});
      await warmComposer(st.renderer, st.composer, st.scene, st.camera);
    }
    st.machine.update({mode: INIT.mode, dasher: 0, fan: 0, dt: 0, r, t: 0});
  };
  warm().then(() => requestAnimationFrame(frame));
  window.LIVE = {st, get sim() {
    return sim;
  }, S, cam, act, startTour, takeOver, get tier() {
    return tier;
  }, get T() {
    return T;
  }};
}

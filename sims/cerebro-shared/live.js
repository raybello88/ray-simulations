// The brain as a page you drive. Eight tasks (see, hear, speak, move, remember, balance, reflex, fright) light their
// route region by region at typical latencies while signals run the edges; one neuron of the active region fires
// beside the brain, its spike running down the axon (myelin on or off) into the synapse. ESTÍMULO drives the neuron,
// CÁMARA LENTA slows brain time (1× to 1000×). Click any part to read what it does. Six views, three display modes,
// labels, signals, orbit by drag, zoom on the wheel. Left alone it plays film.js's script as an auto tour with a cursor;
// any click, drag, wheel or key hands control over, 25 s of quiet hands it back.
import {createResponsive} from '../kit/responsive.js';
import {warmComposer} from '../kit/warm.js';
import {activity, conduction, createNeuron, downstream, K, neuronPhase, rate, releases, spikePositions, stepAt, stepNeuron, TASK_KEYS, TASKS} from './cerebro.js';
import {createConsole, MODES, SLIDERS, TOGGLES, VIEWS} from './console.js';
import {cursorAt, DURATION, GLASS_LABELS, INIT, SCRIPT, VIEW_FN, VIEW_LABELS, VIEW_NOTE} from './film.js';
import {createBrainStage} from './stage.js';

const W = 1600;
const H = 900;
const IDLE = 25;
const D2R = Math.PI / 180;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const wrap = (d) => ((((d + 180) % 360) + 360) % 360) - 180;
const sstep = (a, b, x) => {
  const k = clamp((x - a) / (b - a), 0, 1);
  return k * k * (3 - 2 * k);
};
const BRAIN = ['eye', 'thal', 'v1', 'dorsal', 'ventral', 'pref', 'ear', 'stem', 'aud', 'wern', 'broca', 'motor', 'cereb', 'basal', 'hipp', 'assoc', 'somato', 'amyg', 'hypo'];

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
  document.title = 'Cómo funciona el cerebro humano';
  const app = document.getElementById('app');
  const canvas = document.createElement('canvas');
  canvas.id = 'gl';
  app.appendChild(canvas);
  const st = createBrainStage({canvas});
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
  let bt = 0; // brain time, ms
  let neu = createNeuron();
  const S = {view: INIT.view, mode: INIT.mode, toggles: {labels: INIT.labels, orbit: INIT.orbit, signals: INIT.signals}, sl: {...INIT.sl}, my: INIT.my, viewAt: 0, orbitAt: 0, task: null, t0: 0, sel: 'neuron', selStep: -1, fear: 0};
  const off = {az: 0, el: 0, k: 1};
  const cam = {...VIEW_FN.hero(0)};
  let labelsK = 1;
  let ring = {t: -9, x: 0, y: 0};
  // the membrane record: one sample every 0.05 ms of brain time, the last 30 ms kept
  const VC = 600;
  const vh = {cap: VC, i: 0, n: 0, s: new Float32Array(VC), t: new Float32Array(VC), p: new Float32Array(VC)};
  const pulse = (k) => {
    const s = ui.spots[k];
    if (s) ring = {t: T, x: s[0], y: s[1]};
  };

  // one place every operator move goes through: the visitor's clicks and the tour's beats alike
  const act = (k) => {
    if (TASKS[k]) {
      S.task = k;
      S.t0 = bt;
      S.selStep = -1;
    } else if (k === 'my') S.my = !S.my;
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
    Object.assign(S, {view: INIT.view, mode: INIT.mode, viewAt: T, my: INIT.my, task: null, sel: 'neuron', selStep: -1});
    S.toggles = {labels: INIT.labels, orbit: INIT.orbit, signals: INIT.signals};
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
  const slVal = (k, u) => SLIDERS[k].snapV(SLIDERS[k].fromU(clamp(u, 0, 1)));
  const slX = (k, v) => {
    const s = ui.sliders[k];
    return s.x + s.toU(v) * s.w;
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
  for (const k of [...TASK_KEYS, 'my', ...VIEWS, ...MODES, ...TOGGLES])
    ui.btn[k].addEventListener('click', () => {
      takeOver();
      act(k);
    });
  for (const [k, s] of Object.entries(ui.sliders)) {
    rs.slider({name: s.name, set: (u) => (S.sl[k] = slVal(k, u)), get: () => s.toU(S.sl[k]), text: () => `${s.fmt(S.sl[k])} ${s.unit}`});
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
    const map = {1: 'hero', 2: 'side', 3: 'top', 4: 'medial', 5: 'neuron', 6: 'synapse', s: 'solid', x: 'glass', c: 'section', l: 'labels', g: 'signals', m: 'my'};
    'qwertyui'.split('').forEach((c, i) => (map[c] = TASK_KEYS[i]));
    if (!map[key]) return;
    takeOver();
    act(map[key]);
    e.preventDefault();
  });
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => {
    drag = {x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY};
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('drag');
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    off.az -= ((e.clientX - drag.x) / scale) * 0.3;
    off.el = clamp(off.el + ((e.clientY - drag.y) / scale) * 0.2, -60, 70);
    drag.x = e.clientX;
    drag.y = e.clientY;
    lastInput = T;
  });
  const endDrag = (e) => {
    // a click that did not drag picks the part under the pointer
    if (drag && e && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 5) {
      const [x, y] = toStage(e.clientX, e.clientY);
      const k = st.machine.pick({x: (x / W) * 2 - 1, y: -(y / H) * 2 + 1}, st.camera);
      if (k) S.sel = k;
    }
    drag = null;
    canvas.classList.remove('drag');
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', () => endDrag(null));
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
  let A = st.machine.anchors();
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
        const s = SLIDERS[b.k];
        const k = clamp((c - b.t) / b.dur, 0, 1);
        const kk = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        S.sl[b.k] = s.fromU(s.toU(v0) + (s.toU(b.to) - s.toU(v0)) * kk);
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

    // brain time: slow motion slows all of it
    const bdt = (dt * 1000) / S.sl.slow;
    bt += bdt;
    const task = S.task ? TASKS[S.task] : null;
    const taskMs = task ? bt - S.t0 : 0;
    const actv = activity(task, taskMs);
    const si = stepAt(task, taskMs);
    if (task && si !== S.selStep) {
      S.selStep = si;
      if (si >= 0) S.sel = task.steps[si].r;
    }
    // the neuron lives in the region now working (the prefrontal cortex when nothing is)
    let focus = 'pref';
    if (task && si >= 0) {
      for (let i = si; i >= 0; i--)
        if (BRAIN.includes(task.steps[i].r)) {
          focus = task.steps[i].r;
          break;
        }
    }
    const I = clamp(S.sl.stim / 100 + 0.55 * (actv[focus] || 0), 0, 1.2);
    // step the neuron in 0.05 ms slices and record each one
    let left = bdt;
    while (left > 1e-6) {
      const h = Math.min(0.05, left);
      stepNeuron(neu, I, h);
      left -= h;
      const d = downstream(neu, S.my);
      vh.s[vh.i] = neu.V;
      vh.t[vh.i] = d.Vt;
      vh.p[vh.i] = d.Vp;
      vh.i = (vh.i + 1) % VC;
      vh.n = Math.min(VC, vh.n + 1);
    }
    const ds = downstream(neu, S.my);
    const rel = releases(neu, S.my);
    const con = conduction(S.my);
    // the body: the fright speeds the heart, the hand grips or jerks away
    const fearK = S.task === 'fear' ? sstep(100, 400, taskMs) * (1 - sstep(1500, 4000, taskMs)) : 0;
    const hr = K.hr + 45 * fearK;
    const pull = S.task === 'reflex' ? sstep(35, 75, taskMs) * (1 - sstep(1200, 1800, taskMs)) : 0;
    const grip = S.task === 'move' ? sstep(160, 280, taskMs) * (1 - sstep(1000, 1400, taskMs)) : 0;
    const r = {V: neu.V, hz: rate(I), phase: neuronPhase(neu, I), v: con.v, delay: con.delay, hr};

    // camera
    const since = T - S.viewAt;
    const tgt = VIEW_FN[S.view](T);
    if (tgt.focus) {
      const p = A[tgt.focus];
      Object.assign(tgt, {tx: p.x, ty: p.y, tz: p.z});
    }
    tgt.az += off.az + (S.toggles.orbit ? 10 * (T - S.orbitAt) : 0);
    tgt.el = clamp(tgt.el + off.el, -88, 88);
    tgt.d *= off.k;
    const k = 1 - Math.exp(-dt / 0.38);
    cam.az += wrap(tgt.az - cam.az) * k;
    // distance eases in log so the synapse close-up does not crawl the last centimetres
    cam.d = Math.exp(Math.log(cam.d) + (Math.log(tgt.d) - Math.log(cam.d)) * k);
    for (const key of ['tx', 'ty', 'tz', 'el', 'sx', 'sy']) cam[key] += (tgt[key] - cam[key]) * k;

    st.frame(
      {mode: S.mode, view: S.view, ms: bt, act: actv, sel: S.sel, task, taskMs, signals: S.toggles.signals, spikes: spikePositions(neu, S.my), V: neu.V, Vp: ds.Vp, rel: rel.length ? Math.min(...rel) : -1, I, my: S.my, pull, grip, hr, real: T},
      {...cam, az: cam.az * D2R, el: cam.el * D2R},
    );
    labelsK += ((S.toggles.labels ? 1 : 0) * clamp((since - 0.9) / 0.6, 0, 1) - labelsK) * Math.min(1, dt * 8);
    A = st.machine.anchors();
    const INSIDE = ['thal', 'hypo', 'hipp', 'amyg', 'basal', 'cc'];
    let list = (S.mode === 'glass' && GLASS_LABELS[S.view]) || VIEW_LABELS[S.view];
    list = list.filter((key) => S.mode !== 'solid' || !INSIDE.includes(key)).filter((key) => S.mode !== 'section' || key !== 'rhemi');
    const proj = {};
    for (const key of list) proj[key] = st.project(A[key]);
    let link = null;
    if (S.view === 'hero' && A[focus]) {
      const a = st.project(A[focus]);
      const b = st.project(A.neuron);
      if (a && b) link = [a, b];
    }
    ui.update({r, sl: S.sl, view: S.view, mode: S.mode, toggles: S.toggles, my: S.my, task, taskKey: S.task, taskMs, stepIdx: si, sel: S.sel, vh, skipChart: frameN % TIERS[tier].chartEvery !== 0, proj, link, labels: labelsK, cursor, notes: VIEW_NOTE});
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
    const base = {ms: 0, act: {}, sel: 'neuron', task: null, taskMs: 0, signals: true, spikes: [], V: K.Vrest, Vp: K.Vrest, rel: -1, I: 0, my: true, pull: 0, grip: 0, hr: K.hr, real: 0};
    for (const m of ['glass', 'section']) {
      st.machine.update({...base, mode: m});
      await warmComposer(st.renderer, st.composer, st.scene, st.camera);
    }
    st.machine.update({...base, mode: INIT.mode});
  };
  warm().then(() => requestAnimationFrame(frame));
  window.LIVE = {st, S, cam, act, startTour, takeOver, get neu() {
    return neu;
  }, get tier() {
    return tier;
  }, get T() {
    return T;
  }, get bt() {
    return bt;
  }};
}

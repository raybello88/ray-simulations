// The physics of a teaching bench: a 1 HP induction motor, a dry single-plate clutch, a 4-speed constant-mesh manual
// gearbox with two synchronisers, and a disc brake as the load on the output shaft. One source for every pose and every
// number on screen. No three.js in here. SI units (m, N·m, rad/s, s).
//
// Gearbox: spur gears, module 3 mm, every pair sums 46 teeth, so the countershaft sits 69 mm under the main axis.
//   constant pair  input 17 → countershaft 29           (1.706)
//   1st            countershaft 13 → main 33            total 4.33
//   2nd            countershaft 19 → main 27            total 2.42
//   3rd            countershaft 24 → main 22            total 1.56
//   4th            direct: the 3-4 sleeve locks the input gear to the main shaft   1.00
// Motor: 1 HP (745.7 W), 4 poles, 220 V 3~ 60 Hz, 1725 rpm at rated load (slip 4.2 %), breakdown torque 2.5 × rated.
// The torque-slip curve is Kloss's formula; the current follows the slip.

export const G = {
  m: 0.003,
  b: 0.018, // face width
  zIn: 17,
  zCs: 29,
  pairs: {1: [13, 33], 2: [19, 27], 3: [24, 22]}, // [countershaft, main]
};
G.a = (G.m * (G.zIn + G.zCs)) / 2; // centre distance, 69 mm
export const GEARS = [1, 2, 3, 4];
export const ratio = (g) => (g === 4 ? 1 : g >= 1 ? (G.zCs / G.zIn) * (G.pairs[g][1] / G.pairs[g][0]) : NaN);
export const ETA = (g) => (g === 4 ? 0.99 : 0.96); // two meshes at 98 % each; direct drive only the bearings
// which rail and which way: + slides the sleeve to the right (toward the output)
export const SEL = {1: ['12', 1], 2: ['12', -1], 3: ['34', 1], 4: ['34', -1]};

const W = (rpm) => (rpm * 2 * Math.PI) / 60;
export const MOTOR = {P: 745.7, ns: 1800, nr: 1725, V: 220, f: 60, poles: 4, Ir: 3.4, I0: 1.8, Ilr: 22, kbd: 2.5};
MOTOR.ws = W(MOTOR.ns);
MOTOR.Tr = MOTOR.P / W(MOTOR.nr); // 4.13 N·m
MOTOR.sr = 1 - MOTOR.nr / MOTOR.ns; // 0.0417
MOTOR.Tbd = MOTOR.kbd * MOTOR.Tr;
{
  // Kloss: T/Tbd = 2 / (s/sk + sk/s). At rated slip T/Tbd = 1/kbd, so s/sk = x with x + 1/x = 2 kbd
  const q = 2 * MOTOR.kbd;
  MOTOR.sk = MOTOR.sr / ((q - Math.sqrt(q * q - 4)) / 2);
  // current: I² = I0² + (Ilr² − I0²) · s²(1 + a²)/(s² + a²), a fitted so I(sr) = Ir
  const g = (MOTOR.Ir ** 2 - MOTOR.I0 ** 2) / (MOTOR.Ilr ** 2 - MOTOR.I0 ** 2);
  const s2 = MOTOR.sr ** 2;
  MOTOR.a2 = (s2 * (1 - g)) / (g - s2);
}
export const motorT = (s) => (2 * MOTOR.Tbd * s * MOTOR.sk) / (s * s + MOTOR.sk * MOTOR.sk);
export const motorI = (s) => {
  const s2 = s * s;
  return Math.sqrt(MOTOR.I0 ** 2 + (MOTOR.Ilr ** 2 - MOTOR.I0 ** 2) * ((s2 * (1 + MOTOR.a2)) / (s2 + MOTOR.a2)));
};

// inertias, kg·m²: rotor + flywheel + pressure plate; clutch disc + input shaft + countershaft cluster + free gears;
// main shaft + hubs + brake disc (Ø200 × 12 mm steel)
export const J = {m: 0.0088, i: 0.0012, o: 0.022};
const CLUTCH_T = 14; // clutch capacity at full clamp, N·m
const SYNC_T = 3; // synchroniser cone torque at the gear, N·m
// shift actuator times (sim seconds): a quick hand on a real bench
const RATE = {cl: 1 / 0.07, clIn: 1 / 0.16, sleeve: 1 / 0.05, gate: 2 / 0.06};
const PRE = 0.5; // sleeve travel where the blocker ring meets the cone
const ENG = 0.86; // past this the dog teeth are in mesh

export const brakeT = (Tb, wo) => Tb * Math.tanh(wo / 3) + 0.06 * Math.tanh(wo / 5);

export function createSim(gear = 1) {
  const s = {
    t: 0,
    on: true,
    wm: 0,
    wi: 0,
    wo: 0,
    thm: 0,
    thi: 0,
    tho: 0,
    gear, // engaged gear, 0 = neutral
    target: gear,
    phase: 'idle', // idle clOut neut gate pre sync eng clIn
    cl: 1, // clutch clamp 0..1
    stuck: true,
    u: {12: 0, 34: 0},
    lx: 0,
    Tm: 0,
    Tc: 0,
    Ts: 0,
    Tl: 0,
    dSync: 0,
    shiftT0: 0,
    lastShift: NaN,
    sel: gear,
    am: 0,
  };
  if (gear) {
    const [r, sg] = SEL[gear];
    s.u[r] = sg;
    s.lx = r === '12' ? -1 : 1;
  }
  return s;
}

export function select(s, g) {
  s.target = g;
}

const toward = (x, to, d) => (x < to ? Math.min(to, x + d) : Math.max(to, x - d));

// the hand on the lever and the foot on the pedal: one step of the shift sequence
function shifter(s, h) {
  const tgt = s.target;
  switch (s.phase) {
    case 'idle':
      if (tgt !== s.gear) {
        s.phase = 'clOut';
        s.shiftT0 = s.t;
      }
      break;
    case 'clOut':
      s.cl = toward(s.cl, 0, RATE.cl * h);
      if (s.cl === 0) s.phase = 'neut';
      break;
    case 'neut': {
      // whichever sleeve is out comes back to the middle
      let done = true;
      for (const r of ['12', '34']) {
        s.u[r] = toward(s.u[r], 0, RATE.sleeve * h);
        if (s.u[r] !== 0) done = false;
        if (Math.abs(s.u[r]) < ENG && s.gear && SEL[s.gear][0] === r) s.gear = 0;
      }
      if (done) s.phase = s.target === 0 ? 'clIn' : 'gate';
      break;
    }
    case 'gate': {
      if (tgt === 0) {
        s.phase = 'clIn';
        break;
      }
      const lx = SEL[tgt][0] === '12' ? -1 : 1;
      s.lx = toward(s.lx, lx, RATE.gate * h);
      if (s.lx === lx) {
        s.phase = 'pre';
        s.sel = tgt;
      }
      break;
    }
    case 'pre': {
      if (tgt !== s.sel) {
        s.phase = 'neut';
        break;
      }
      const [r, sg] = SEL[s.sel];
      s.u[r] = toward(s.u[r], sg * PRE, RATE.sleeve * h);
      if (s.u[r] === sg * PRE) s.phase = 'sync';
      break;
    }
    case 'sync': {
      // the blocker ring holds the sleeve back until the cone has matched the speeds
      if (tgt !== s.sel) {
        s.phase = 'neut';
        break;
      }
      if (Math.abs(s.dSync) < 0.6) s.phase = 'eng';
      break;
    }
    case 'eng': {
      const [r, sg] = SEL[s.sel];
      s.u[r] = toward(s.u[r], sg, RATE.sleeve * h);
      if (Math.abs(s.u[r]) >= ENG && s.gear !== s.sel) {
        s.gear = s.sel;
        // the last fraction of a rad/s goes into the dog teeth: momentum is shared
        const rr = ratio(s.sel);
        const Jt = J.i + J.o / (rr * rr);
        const w = (J.i * s.wi + (J.o / rr) * s.wo) / Jt;
        s.wi = w;
        s.wo = w / rr;
      }
      if (s.u[r] === sg) s.phase = 'clIn';
      break;
    }
    case 'clIn':
      s.cl = toward(s.cl, 1, RATE.clIn * h);
      if (s.cl === 1) {
        s.phase = 'idle';
        if (s.gear === s.target && s.gear) s.lastShift = s.t - s.shiftT0;
      }
      break;
  }
}

function sub(s, prm, h) {
  shifter(s, h);
  const slip = 1 - s.wm / MOTOR.ws;
  s.Tm = s.on ? motorT(slip) : 0;
  const Tfm = 0.05 * Math.tanh(s.wm / 5); // fan and bearings
  const g = s.gear;
  const r = g ? ratio(g) : 1;
  // the input body: clutch disc, input shaft, countershaft; with a gear in, the output rides along through the ratio
  let JI = J.i;
  let extI = -0.04 * Math.tanh(s.wi / 5); // oil churning
  s.Tl = brakeT(prm.Tb, s.wo);
  if (g) {
    JI += J.o / (r * r);
    extI -= s.Tl / (r * ETA(g));
  }
  // synchroniser cone: drags the free gear (and through it the input body) toward the output's speed
  s.Ts = 0;
  s.dSync = 0;
  if (s.phase === 'sync' || s.phase === 'eng') {
    const rs = ratio(s.sel);
    s.dSync = s.wi / rs - s.wo;
    if (!g) {
      s.Ts = SYNC_T * Math.tanh(s.dSync / 0.4);
      extI -= s.Ts / rs;
    }
  }
  // clutch: sticks while the torque it must carry stays under its clamp, slips at its clamp otherwise
  const cap = CLUTCH_T * s.cl * s.cl * (3 - 2 * s.cl);
  const Tmn = s.Tm - Tfm;
  if (s.stuck) {
    const a = (Tmn + extI) / (J.m + JI);
    const Treq = Tmn - J.m * a;
    if (Math.abs(Treq) <= cap) {
      s.Tc = Treq;
      s.wm += a * h;
      s.wi = s.wm;
    } else s.stuck = false;
  }
  if (!s.stuck) {
    const d0 = s.wm - s.wi;
    s.Tc = cap * Math.sign(d0);
    s.wm += ((Tmn - s.Tc) / J.m) * h;
    s.wi += ((s.Tc + extI) / JI) * h;
    const d1 = s.wm - s.wi;
    if (cap > 0 && (Math.sign(d1) !== Math.sign(d0) || Math.abs(d1) < 1e-3)) {
      const w = (J.m * s.wm + JI * s.wi) / (J.m + JI);
      s.wm = s.wi = w;
      s.stuck = true;
    }
  }
  // the brake never drives the shaft backward
  if (!s.on && s.wm < 0) s.wm = Math.max(s.wm, 0);
  if (s.wi < 0 && s.wm <= 0) s.wi = 0;
  if (g) s.wo = s.wi / r;
  else {
    s.wo += ((s.Ts - s.Tl) / J.o) * h;
    if (s.wo < 0) s.wo = 0;
  }
  s.thm += s.wm * h;
  s.thi += s.wi * h;
  s.tho += s.wo * h;
  s.t += h;
}

/** Advance by dt seconds of machine time. prm: {Tb} brake torque at the output, N·m. */
export function step(s, prm, dt) {
  const h = 1e-4;
  const n = Math.max(1, Math.ceil(dt / h));
  const w0 = s.wm;
  for (let i = 0; i < n; i++) sub(s, prm, dt / n);
  // motor acceleration, smoothed: the efficiency only means something at steady speed
  if (dt > 0) s.am += ((s.wm - w0) / dt - s.am) * Math.min(1, dt / 0.05);
}

/** Settle the bench at steady state in its starting gear. */
export function settle(s, prm) {
  s.wm = s.wi = MOTOR.ws * (1 - MOTOR.sr * 0.5);
  if (s.gear) s.wo = s.wi / ratio(s.gear);
  step(s, prm, 3);
}

const RPM = 60 / (2 * Math.PI);
/** Every readout on the console, from the same state that poses the parts. */
export function readout(s) {
  const slip = 1 - s.wm / MOTOR.ws;
  const Pin = s.Tm * s.wm;
  const Pout = s.Tl * s.wo;
  const steady = s.phase === 'idle' && s.stuck && Math.abs(s.am) < 1.5;
  return {
    nm: s.wm * RPM,
    ni: s.wi * RPM,
    no: s.wo * RPM,
    Tm: s.Tm,
    Tout: s.Tl,
    I: s.on ? motorI(Math.max(0, Math.min(1, slip))) : 0,
    slip,
    load: s.Tm / MOTOR.Tr, // fraction of rated torque
    Pin,
    Pout,
    eta: steady && s.gear && Pin > 5 ? Pout / Pin : NaN,
    gear: s.gear,
    target: s.target,
    phase: s.phase,
    cl: s.cl,
    slipping: !s.stuck && s.cl > 0.02 && Math.abs(s.wm - s.wi) > 0.5,
    syncing: s.phase === 'sync',
    sel: s.sel,
    dSync: s.dSync * RPM,
    u12: s.u[12],
    u34: s.u[34],
    lx: s.lx,
    stall: s.on && slip > MOTOR.sk * 1.05,
    stopped: s.on && s.wm < 15,
    over: s.on && s.Tm > MOTOR.Tr * 1.08,
    lastShift: s.lastShift,
    on: s.on,
  };
}

/** The table on the console: what each gear gives with the motor at its rated torque. */
export function gearTable() {
  return GEARS.map((g) => {
    const r = ratio(g);
    return {
      g,
      r,
      teeth: g === 4 ? 'DIRECTA' : `${G.zIn}·${G.zCs}  ${G.pairs[g][0]}·${G.pairs[g][1]}`,
      n: MOTOR.nr / r,
      T: MOTOR.Tr * r * ETA(g),
    };
  });
}

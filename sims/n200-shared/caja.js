// The physics of the teaching bench: a WEG W01 1 HP single-phase motor (NEMA 56, 4 poles, 110/220 V 60 Hz), a dry
// single-plate clutch (Ø190 disc), the SC63B 5-speed manual gearbox of the Chevrolet N200 (SAIC-GM-Wuling) and a disc
// brake as the load on its output flange. One source for every pose and every number on screen. No three.js in here.
// SI units (m, N·m, rad/s, s).
//
// SC63B, as given by the user: 63 mm between the main axis and the countershaft, three shaft lines, helical
// constant-mesh gears, synchronisers 1-2, 3-4 and 5, reverse by a sliding spur idler meshing the countershaft and the
// outer ring of the 1-2 sleeve. Published ratios 3.769 / 2.045 / 1.376 / 1.000 / 0.838, R 4.128, rear axle 44/9.
// The tooth counts are NOT published: these were solved for one normal module (2.5 mm) so every pair sits exactly
// 63 mm apart (helix angle from a = mn (z1 + z2) / (2 cos β)) and every ratio is within 0.4 % of the published one.
// Module 2.5 is also the one that lets the reverse fit: countershaft 15 + ring 29 outer radii clear the 63 mm.
//
// Motor: WEG W01 data from the seller's sheet: 0.75 kW, 9.49 A @ 110 V / 4.74 A @ 220 V, pf 0.87, η 82.6 %, SF 1.15.
// Rated speed (1745 rpm), breakdown and locked-rotor figures are typical for a 4-pole capacitor-start motor, assumed.
// Its torque follows the double-revolving-field picture: forward minus backward Kloss curves, so the main winding alone
// gives no torque at standstill; the start winding and capacitor add torque until the centrifugal switch opens at 75 %.

export const G = {
  a: 0.063,
  mn: 0.0025,
  zIn: 15,
  zCs: 32,
  // [countershaft, main] for gears 1, 2, 3, 5
  pairs: {1: [17, 30], 2: [24, 23], 3: [28, 18], 5: [33, 13]},
  rev: {cs: 15, idler: 17, ring: 29, m: 0.0025}, // spur
  axle: 44 / 9,
};
// helix angle of a pair that must sit at the centre distance
export const helix = (z1, z2) => Math.acos((G.mn * (z1 + z2)) / (2 * G.a));
// transverse module of a helical pair
export const mt = (z1, z2) => G.mn / Math.cos(helix(z1, z2));
export const PUBLISHED = {1: 3.769, 2: 2.045, 3: 1.376, 4: 1, 5: 0.838, [-1]: 4.128};
export const GEARS = [1, 2, 3, 4, 5, -1];
export const K = G.zCs / G.zIn; // constant mesh
export const ratio = (g) =>
  g === 4 ? 1 : g === -1 ? -K * (G.rev.ring / G.rev.cs) : g >= 1 ? K * (G.pairs[g][1] / G.pairs[g][0]) : NaN;
export const ETA = (g) => (g === 4 ? 0.99 : g === -1 ? 0.94 : 0.96);
// which rail and which way the lever pushes it: + is "up" in the H (1, 3, 5)
export const SEL = {1: ['12', 1], 2: ['12', -1], 3: ['34', 1], 4: ['34', -1], 5: ['5R', 1], [-1]: ['5R', -1]};
export const GATE = {12: -1, 34: 0, '5R': 1};
export const NAME = (g) => (g === -1 ? 'R' : g === 0 ? 'N' : `${g}ª`);

const W = (rpm) => (rpm * 2 * Math.PI) / 60;
export const MOTOR = {
  P: 745.7,
  ns: 1800,
  nr: 1745, // assumed: the sheet only says 1800 rpm
  In: {110: 9.49, 220: 4.74},
  pf: 0.87,
  eff: 0.826,
  sf: 1.15,
  kbd: 2.4, // breakdown / rated, typical
  klr: 2.8, // locked-rotor torque with the start capacitor / rated, typical
  ilr: 5.6, // locked-rotor current / rated, typical
  i0: 0.6, // no-load current / rated, typical of a single-phase motor
  sw: 0.75, // the centrifugal switch opens at this fraction of synchronous speed
  sw2: 0.6, // and closes again below this one
};
MOTOR.ws = W(MOTOR.ns);
MOTOR.Tr = MOTOR.P / W(MOTOR.nr);
MOTOR.sr = 1 - MOTOR.nr / MOTOR.ns;
const kloss = (s, Tb, sk) => (2 * Tb * s * sk) / (s * s + sk * sk);
const runT = (s, Tb, sk) => kloss(s, Tb, sk) - kloss(2 - s, Tb, sk);
{
  // fit the forward field (Tb, sk): rated torque at rated slip, peak at kbd × rated
  let best = null;
  for (let sk = 0.05; sk <= 0.6; sk += 0.0025) {
    const unit = runT(MOTOR.sr, 1, sk);
    if (unit <= 0) continue;
    const Tb = MOTOR.Tr / unit;
    let pk = 0;
    for (let s = 0.002; s < 1; s += 0.004) pk = Math.max(pk, runT(s, Tb, sk));
    const e = Math.abs(pk / MOTOR.Tr - MOTOR.kbd);
    if (!best || e < best.e) best = {e, sk, Tb, pk};
  }
  MOTOR.sk = best.sk;
  MOTOR.Tb = best.Tb;
  MOTOR.Tpk = best.pk;
  let sp = 0;
  let tp = 0;
  for (let s = 0.001; s < 1; s += 0.001) {
    const t = runT(s, MOTOR.Tb, MOTOR.sk);
    if (t > tp) [tp, sp] = [t, s];
  }
  MOTOR.spk = sp; // past this slip the motor is stalling
}
// the start winding and capacitor: strongest at standstill, cut by the centrifugal switch
const auxT = (s) => MOTOR.klr * MOTOR.Tr * s;
export const motorT = (s, startOn) => runT(s, MOTOR.Tb, MOTOR.sk) + (startOn ? auxT(s) : 0);
// current per unit of rated: I² = i0² + (ilr² − i0²)·g(s), g fitted to 1 at rated slip... at standstill ilr
{
  const g = (1 - MOTOR.i0 ** 2) / (MOTOR.ilr ** 2 - MOTOR.i0 ** 2);
  const s2 = MOTOR.sr ** 2;
  MOTOR.a2 = (s2 * (1 - g)) / (g - s2);
}
export const motorIpu = (s) => {
  const s2 = s * s;
  return Math.sqrt(MOTOR.i0 ** 2 + (MOTOR.ilr ** 2 - MOTOR.i0 ** 2) * ((s2 * (1 + MOTOR.a2)) / (s2 + MOTOR.a2)));
};

// inertias, kg·m²: rotor + bench flywheel (Ø240) + pressure plate; disc + input shaft + countershaft cluster + free
// gears; main shaft + output flange + brake disc (Ø240 × 12 mm steel)
export const J = {m: 0.062, i: 0.0065, o: 0.035};
const CLUTCH_T = 80; // clutch capacity at full clamp, N·m (a 190 mm disc for a 1.2 L engine)
const SYNC_T = 9; // synchroniser cone torque at the gear, N·m
const DRAG_I = 0.9; // input cluster drag with the clutch out (helical gears in oil, disc drag), N·m
const RATE = {cl: 1 / 0.09, clIn: 1 / 0.2, sleeve: 1 / 0.06, gate: 1 / 0.07};
const PRE = 0.5;
const ENG = 0.86;

export const brakeT = (Tb, wo) => Tb * Math.tanh(wo / 3) + 0.08 * Math.tanh(wo / 5);

export function createSim(gear = 1) {
  const s = {
    t: 0,
    on: true,
    V: 110,
    startSw: false, // centrifugal switch closed: start winding and capacitor in
    wm: 0,
    wi: 0,
    wo: 0,
    thm: 0,
    thi: 0,
    tho: 0,
    gear,
    target: gear,
    sel: gear,
    phase: 'idle', // idle clOut neut gate pre sync wait eng clIn
    cl: 1,
    stuck: true,
    u: {12: 0, 34: 0, '5R': 0},
    lx: 0,
    Tm: 0,
    Tc: 0,
    Ts: 0,
    Tl: 0,
    dSync: 0,
    shiftT0: 0,
    lastShift: NaN,
    am: 0,
  };
  if (gear) {
    const [r, sg] = SEL[gear];
    s.u[r] = sg;
    s.lx = GATE[r];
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
      let done = true;
      for (const r of ['12', '34', '5R']) {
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
      const lx = GATE[SEL[tgt][0]];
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
      // reverse has no synchroniser: the idler waits at the teeth until both sides have stopped
      if (s.u[r] === sg * PRE) s.phase = s.sel === -1 ? 'wait' : 'sync';
      break;
    }
    case 'sync':
      if (tgt !== s.sel) {
        s.phase = 'neut';
        break;
      }
      if (Math.abs(s.dSync) < 0.6) s.phase = 'eng';
      break;
    case 'wait':
      if (tgt !== s.sel) {
        s.phase = 'neut';
        break;
      }
      if (Math.abs(s.wi) < 6 && Math.abs(s.wo) < 3) s.phase = 'eng';
      break;
    case 'eng': {
      const [r, sg] = SEL[s.sel];
      s.u[r] = toward(s.u[r], sg, RATE.sleeve * h);
      if (Math.abs(s.u[r]) >= ENG && s.gear !== s.sel) {
        s.gear = s.sel;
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
  if (!s.on) s.startSw = true;
  else if (s.wm > MOTOR.sw * MOTOR.ws) s.startSw = false;
  else if (s.wm < MOTOR.sw2 * MOTOR.ws) s.startSw = true;
  s.Tm = s.on ? motorT(Math.min(1.999, Math.max(-0.5, slip)), s.startSw) : 0;
  const Tfm = 0.06 * Math.tanh(s.wm / 5);
  const g = s.gear;
  const r = g ? ratio(g) : 1;
  let JI = J.i;
  let extI = -(s.cl < 0.5 ? DRAG_I : 0.15) * Math.tanh(s.wi / 4);
  s.Tl = brakeT(prm.Tb, s.wo);
  if (g) {
    JI += J.o / (r * r);
    extI -= s.Tl / (r * ETA(g));
  }
  s.Ts = 0;
  s.dSync = 0;
  if ((s.phase === 'sync' || s.phase === 'eng') && s.sel !== -1) {
    const rs = ratio(s.sel);
    s.dSync = s.wi / rs - s.wo;
    if (!g) {
      s.Ts = SYNC_T * Math.tanh(s.dSync / 0.4);
      extI -= s.Ts / rs;
    }
  }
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
  if (!s.on && s.wm < 0) s.wm = 0;
  if (g) s.wo = s.wi / r;
  else {
    const wo0 = s.wo;
    s.wo += ((s.Ts - s.Tl) / J.o) * h;
    if (s.Ts === 0 && wo0 !== 0 && Math.sign(s.wo) !== Math.sign(wo0)) s.wo = 0; // the brake stops, never reverses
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
  if (dt > 0) s.am += ((s.wm - w0) / dt - s.am) * Math.min(1, dt / 0.05);
}

/** Settle the bench at steady state in its starting gear. */
export function settle(s, prm) {
  s.wm = s.wi = MOTOR.ws * (1 - MOTOR.sr * 0.5);
  if (s.gear) s.wo = s.wi / ratio(s.gear);
  step(s, prm, 4);
}

const RPM = 60 / (2 * Math.PI);
export function readout(s) {
  const slip = 1 - s.wm / MOTOR.ws;
  const Pin = s.Tm * s.wm;
  const Pout = s.Tl * s.wo;
  const steady = s.phase === 'idle' && s.stuck && Math.abs(s.am) < 1.5;
  const I = s.on ? motorIpu(Math.max(0, Math.min(1, slip))) * MOTOR.In[s.V] : 0;
  return {
    nm: s.wm * RPM,
    ni: s.wi * RPM,
    no: s.wo * RPM,
    Tm: s.Tm,
    Tout: s.Tl,
    I,
    V: s.V,
    slip,
    load: s.Tm / MOTOR.Tr,
    startSw: s.on && s.startSw,
    Pin,
    Pout,
    eta: steady && s.gear && Pin > 5 ? Math.abs(Pout / Pin) : NaN,
    gear: s.gear,
    target: s.target,
    phase: s.phase,
    sel: s.sel,
    cl: s.cl,
    slipping: !s.stuck && s.cl > 0.02 && Math.abs(s.wm - s.wi) > 0.5,
    dSync: s.dSync * RPM,
    wi: s.wi * RPM,
    u12: s.u[12],
    u34: s.u[34],
    u5R: s.u['5R'],
    lx: s.lx,
    stall: s.on && slip > MOTOR.spk * 1.05,
    stopped: s.on && s.wm < 15,
    over: s.on && s.Tm > MOTOR.Tr * MOTOR.sf,
    lastShift: s.lastShift,
    on: s.on,
    // at the wheels, if this output drove the N200's rear axle (44/9)
    nWheel: (s.wo * RPM) / G.axle,
    TWheel: s.Tl * G.axle,
  };
}

/** The table on the console: what each gear gives with the motor at its rated torque. */
export function gearTable() {
  return GEARS.map((g) => {
    const r = ratio(g);
    const teeth =
      g === 4 ? 'DIRECTA · SINCRO 3–4' : g === -1 ? `${G.zIn}·${G.zCs}  ${G.rev.cs}·${G.rev.idler}·${G.rev.ring} RECTO` : `${G.zIn}·${G.zCs}  ${G.pairs[g][0]}·${G.pairs[g][1]}`;
    return {g, r: Math.abs(r), pub: PUBLISHED[g], teeth, n: MOTOR.nr / Math.abs(r), T: MOTOR.Tr * Math.abs(r) * ETA(g)};
  });
}

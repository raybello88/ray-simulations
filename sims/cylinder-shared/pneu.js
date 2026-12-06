// The physics of a double-acting cylinder and its 5/2 valve. One source for every pose and every number on screen.
// ISO 15552 cylinder, bore 50 mm, rod 20 mm, stroke 200 mm, adjustable end cushioning; a 5/2 monostable solenoid valve
// (ISO 6358: sonic conductance C, critical ratio b), meter-out flow controls on both chambers, a load on a linear guide.
// Chamber pressures follow the polytropic filling/emptying equations, the piston Newton's law with Karnopp stiction.
// No three.js in here. SI units throughout (m, Pa, kg, s); pressures are absolute unless named *_g.

export const PA = 101325;
const R = 287;
const T = 293.15;
const K = 1.2; // polytropic exponent, between isothermal (1) and adiabatic (1.4)
const RHO0 = 1.185; // kg/m3 of air at ANR (20 °C, 1 atm): converts mass to normal litres

export const P = {
  D: 0.05,
  d: 0.02,
  L: 0.2,
  wp: 0.026, // piston width
  cap: 0.032, // end cap length
  sq: 0.064, // end cap square
  tie: 0.0465, // tie-rod pitch (ISO 15552, bore 50)
  Lcush: 0.018, // cushion length
  Cv: 1.6e-8, // valve sonic conductance, m3/(s·Pa) = 1.6 dm3/(s·bar)
  b: 0.3,
  Ccush: 0.2e-8, // through the cushion needle, a quarter turn open
  V0: 16e-6, // dead volume per side: cap pocket + port + 0.6 m of 6/4 tube
  mp: 0.62, // piston + rod + rod nut
  Fs: 42, // seal breakaway force, N
  Fc: 28, // seal Coulomb friction, N
  cvis: 55, // viscous friction, N·s/m
  mu: 0.02, // linear guide rolling friction
};
P.A1 = (Math.PI * P.D * P.D) / 4;
P.Ar = (Math.PI * P.d * P.d) / 4;
P.A2 = P.A1 - P.Ar;

// ISO 6358 mass flow through a restriction of sonic conductance C, from pu to pd
export function flow(pu, pd, C, b = P.b) {
  if (pu <= pd) return 0;
  const r = pd / pu;
  const phi = r <= b ? 1 : Math.sqrt(Math.max(0, 1 - ((r - b) / (1 - b)) ** 2));
  return C * pu * RHO0 * phi;
}

export const DEF = {ps_g: 6e5, load: 10, reg: 0.55};

export function createSim() {
  return {
    t: 0,
    x: 0,
    v: 0,
    a: 0,
    p1: PA,
    p2: PA + DEF.ps_g, // at rest retracted: B holds supply pressure
    u: 0, // coil 14: 1 → P to A (extend), 0 → P to B (retract), the spring returns it
    spool: 0, // spool travel 0..1, lags the coil by its switching time
    q1: 0,
    q2: 0, // kg/s into each chamber (negative = leaving)
    qs: 0, // kg/s drawn from supply
    air: 0, // kg of air drawn since start
    F: 0, // net pneumatic force on the piston, N (+ extends)
    cush1: false,
    cush2: false,
    // stroke bookkeeping for the readouts
    tCmd: 0,
    stroke: {dir: 0, t: 0, done: true, vmax: 0},
    last: {out: NaN, in: NaN},
    vmax: 0,
    cycAir: [],
    airMark: 0,
  };
}

const SPOOL_T = 0.012; // valve switching time, s

/** Advance the sim by dt seconds (substepped). prm: {ps_g, load, reg}. */
export function step(s, prm, dt) {
  const h = 2e-5;
  const n = Math.max(1, Math.ceil(dt / h));
  const hh = dt / n;
  for (let i = 0; i < n; i++) sub(s, prm, hh);
}

export function command(s, u) {
  if (s.u === u) return;
  s.u = u;
  s.tCmd = s.t;
  s.stroke = {dir: u ? 1 : -1, t: s.t, done: false, vmax: 0};
}

function sub(s, prm, h) {
  const ps = PA + prm.ps_g;
  const reg = Math.max(0.04, prm.reg);
  s.spool += (s.u - s.spool) * Math.min(1, h / SPOOL_T);
  const k = s.spool; // 0..1 interpolates the two valve positions through the crossover
  const Cex = P.Cv * reg;
  s.cush1 = s.x < P.Lcush;
  s.cush2 = s.x > P.L - P.Lcush;
  // exhaust from a chamber whose cushion spear is in its bore goes through the needle only
  const ex1 = s.cush1 ? Math.min(Cex, P.Ccush) : Cex;
  const ex2 = s.cush2 ? Math.min(Cex, P.Ccush) : Cex;
  // supply side enters through the flow control's check valve: full conductance
  const in1 = k * flow(ps, s.p1, P.Cv);
  const in2 = (1 - k) * flow(ps, s.p2, P.Cv);
  const out1 = (1 - k) * flow(s.p1, PA, ex1);
  const out2 = k * flow(s.p2, PA, ex2);
  s.q1 = in1 - out1;
  s.q2 = in2 - out2;
  s.qs = in1 + in2;
  s.air += s.qs * h;

  const V1 = P.V0 + P.A1 * s.x;
  const V2 = P.V0 + P.A2 * (P.L - s.x);
  s.p1 += (K / V1) * (R * T * s.q1 - s.p1 * P.A1 * s.v) * h;
  s.p2 += (K / V2) * (R * T * s.q2 + s.p2 * P.A2 * s.v) * h;
  s.p1 = Math.max(0.2 * PA, s.p1);
  s.p2 = Math.max(0.2 * PA, s.p2);

  const m = P.mp + prm.load;
  s.F = s.p1 * P.A1 - s.p2 * P.A2 - PA * P.Ar;
  const Fg = P.mu * prm.load * 9.81;
  let a;
  if (Math.abs(s.v) < 1e-4) {
    if (Math.abs(s.F) <= P.Fs + Fg) {
      s.v = 0;
      a = 0;
    } else a = (s.F - Math.sign(s.F) * (P.Fc + Fg)) / m;
  } else a = (s.F - Math.sign(s.v) * (P.Fc + Fg + P.cvis * Math.abs(s.v))) / m;
  const v0 = s.v;
  s.v += a * h;
  if (v0 !== 0 && Math.sign(s.v) !== Math.sign(v0)) s.v = 0;
  s.x += s.v * h;
  if (s.x <= 0) {
    s.x = 0;
    if (s.v < 0) s.v = 0;
  } else if (s.x >= P.L) {
    s.x = P.L;
    if (s.v > 0) s.v = 0;
  }
  s.a = a;
  s.t += h;
  s.vmax = Math.max(s.vmax, Math.abs(s.v));

  const st = s.stroke;
  if (!st.done) {
    st.vmax = Math.max(st.vmax, Math.abs(s.v));
    const end = st.dir > 0 ? s.x >= P.L - 1e-5 : s.x <= 1e-5;
    if (end && s.v === 0) {
      st.done = true;
      s.last[st.dir > 0 ? 'out' : 'in'] = s.t - st.t;
      s.lastV = st.vmax;
      if (st.dir < 0) {
        // a full cycle closes on each return: normal litres drawn since the last one
        s.cycNL = ((s.air - s.airMark) / RHO0) * 1000;
        s.airMark = s.air;
      }
    }
  }
}

/** Every readout the console shows, from the same state that poses the parts. */
export function readout(s, prm) {
  const ps_g = prm.ps_g;
  return {
    x: s.x,
    v: s.v,
    pA_g: s.p1 - PA,
    pB_g: s.p2 - PA,
    F: s.F,
    Fout: ps_g * P.A1, // theoretical extend force
    Fin: ps_g * P.A2, // theoretical retract force (annulus)
    tOut: s.last.out,
    tIn: s.last.in,
    vmax: s.lastV,
    cycNL: s.cycNL,
    // theoretical consumption per cycle: both swept volumes filled to supply pressure, in normal litres
    thNL: (P.A1 + P.A2) * P.L * ((ps_g + PA) / PA) * 1000,
    qNLmin: (s.qs / RHO0) * 60000,
    sensA: s.x < 0.007, // reed switches see the piston magnet within 7 mm of each end
    sensB: s.x > P.L - 0.007,
    cush1: s.cush1 && s.v < 0,
    cush2: s.cush2 && s.v > 0,
    spool: s.spool,
    u: s.u,
  };
}

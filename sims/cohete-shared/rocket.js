// The physics of the Rocketdyne F-1, the engine of the Saturn V's first stage. One source for every pose and every
// number on screen. Published figures: chamber pressure 70 bar (1 015 psia), propellant flow 2 578 kg/s (LOX 1 789,
// RP-1 788, O/F 2.27), expansion ratio 16 (10:1 at the nozzle extension joint), turbopump 5 500 rpm, ~41 MW.
// The nozzle is a frozen-composition isentropic flow (γ = 1.22, M = 22 g/mol): the Mach number at each station comes
// from the area ratio, and pressure, temperature and velocity from the Mach number. Thrust is F = ṁ·ve + (pe − pa)·Ae.
// A combustion efficiency on c* (ηc*) is the one calibrated number: it brings the ideal sea-level thrust onto the
// published 6.77 MN. The contour is a Rao bell (80 % of a 15° cone), built from the throat radius the flow sets.
// No three.js in here. SI units throughout (m, Pa, K, kg, s).

export const G0 = 9.80665;
export const PA0 = 101325;

export const F1 = {
  pc: 70e5, // chamber pressure, Pa
  mdot: 2578, // kg/s at full power
  OF: 2.27,
  gam: 1.22,
  Mw: 22.0, // kg/kmol of the combustion gas
  Tc: 3570, // K, adiabatic flame temperature LOX/RP-1 at O/F 2.27, 70 bar
  eps: 16, // exit / throat area
  epsJoint: 10, // where the turbine-exhaust-cooled extension starts
  cr: 1.6, // chamber / throat area (contraction ratio)
  rpm: 5500,
  etaC: 0.951, // c* efficiency: calibrated so sea-level thrust is 6.77 MN
  tStart: 0.55, // s, time constant of the start transient (pc follows the valves)
  tStop: 0.35,
};
const R = 8314.46 / F1.Mw;
const g = F1.gam;
// Γ(γ): the choked-flow function
const GAM = Math.sqrt(g) * Math.pow(2 / (g + 1), (g + 1) / (2 * (g - 1)));
F1.cstarIdeal = Math.sqrt(R * F1.Tc) / GAM;
F1.cstar = F1.cstarIdeal * F1.etaC;
F1.At = (F1.mdot * F1.cstar) / F1.pc; // throat area from ṁ = pc·At / c*
F1.Rt = Math.sqrt(F1.At / Math.PI);
F1.Re = F1.Rt * Math.sqrt(F1.eps);
F1.Ae = F1.At * F1.eps;
F1.Rc = F1.Rt * Math.sqrt(F1.cr);

/** Area ratio A/At for Mach M. */
export function areaRatio(M) {
  return (1 / M) * Math.pow((2 / (g + 1)) * (1 + ((g - 1) / 2) * M * M), (g + 1) / (2 * (g - 1)));
}
/** Mach for area ratio e ≥ 1, on the subsonic or supersonic branch (bisection on log M). */
export function machOf(e, sup) {
  if (e <= 1) return 1;
  let lo = sup ? 1 : 1e-4;
  let hi = sup ? 20 : 1;
  for (let i = 0; i < 60; i++) {
    const m = Math.sqrt(lo * hi);
    const f = areaRatio(m) - e;
    // areaRatio falls with M below 1, rises above it
    if ((f > 0) === sup) hi = m;
    else lo = m;
  }
  return Math.sqrt(lo * hi);
}
export const pRatio = (M) => Math.pow(1 + ((g - 1) / 2) * M * M, -g / (g - 1)); // p / pc
export const tRatio = (M) => 1 / (1 + ((g - 1) / 2) * M * M); // T / Tc

export const ME = machOf(F1.eps, true);
const PE_PC = pRatio(ME);
const TE = F1.Tc * tRatio(ME);
// effective exhaust velocity of the expansion (c* efficiency scales the whole flow's energy)
const VE = Math.sqrt(((2 * g) / (g - 1)) * R * F1.Tc * (1 - Math.pow(PE_PC, (g - 1) / g))) * F1.etaC;

// ------------------------------------------------------------ the contour
// x runs along the axis from the injector face (0) to the exit plane. Chamber: a cylinder of radius Rc, then a 30°
// convergent between two arcs (1.5 Rt upstream, 0.382 Rt downstream of the throat), then the bell: a quadratic Bézier
// from the end of the downstream arc (θn = 33°) to the exit (θe = 8°), length 80 % of a 15° cone.
const D2R = Math.PI / 180;
const Lcyl = 0.62;
const thC = 30 * D2R;
const thN = 33 * D2R;
const thE = 8 * D2R;
const Rt = F1.Rt;
const r1 = 1.5 * Rt; // upstream arc
const r2 = 0.382 * Rt; // downstream arc
// convergent: from the chamber cylinder through a small fillet (ignored) straight at 30° to the upstream arc
const yA = Rt + r1 * (1 - Math.cos(thC)); // radius where the upstream arc meets the cone
const xConeLen = (F1.Rc - yA) / Math.tan(thC);
export const XT = Lcyl + xConeLen + r1 * Math.sin(thC); // throat station
const Ln = (0.8 * (Math.sqrt(F1.eps) - 1) * Rt) / Math.tan(15 * D2R);
const xN = XT + r2 * Math.sin(thN);
const yN = Rt + r2 * (1 - Math.cos(thN));
export const XE = XT + Ln;
const yE = F1.Re;
// Bézier control point where the two tangents meet
const m1 = Math.tan(thN);
const m2 = Math.tan(thE);
const xQ = (yE - m2 * XE - yN + m1 * xN) / (m1 - m2);
const yQ = m1 * (xQ - xN) + yN;

/** Inner wall radius at station x (m). */
export function radiusAt(x) {
  if (x <= Lcyl) return F1.Rc;
  if (x <= Lcyl + xConeLen) return F1.Rc - (x - Lcyl) * Math.tan(thC);
  if (x <= XT) {
    const dx = XT - x;
    return Rt + r1 - Math.sqrt(Math.max(0, r1 * r1 - dx * dx));
  }
  if (x <= xN) {
    const dx = x - XT;
    return Rt + r2 - Math.sqrt(Math.max(0, r2 * r2 - dx * dx));
  }
  // solve the Bézier's x(u) = x for u (monotonic), then y(u)
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 40; i++) {
    const u = (lo + hi) / 2;
    const xu = (1 - u) * (1 - u) * xN + 2 * u * (1 - u) * xQ + u * u * XE;
    if (xu < x) lo = u;
    else hi = u;
  }
  const u = (lo + hi) / 2;
  return (1 - u) * (1 - u) * yN + 2 * u * (1 - u) * yQ + u * u * yE;
}
/** The contour as [[r, x], ...], n stations. */
export function contour(n = 140) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    // denser around the throat
    const s = i / n;
    const x = s < 0.5 ? XT * Math.sin((s / 0.5) * (Math.PI / 2)) : XT + (XE - XT) * Math.pow((s - 0.5) / 0.5, 1.3);
    out.push([radiusAt(x), x]);
  }
  return out;
}
// station of the extension joint (ε = 10)
export const XJ = (() => {
  const rj = Rt * Math.sqrt(F1.epsJoint);
  let lo = XT;
  let hi = XE;
  for (let i = 0; i < 50; i++) {
    const m = (lo + hi) / 2;
    if (radiusAt(m) < rj) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
})();

// ------------------------------------------------------------ the flow along the axis, tabulated
export const NS = 96;
export const PROF = (() => {
  const x = new Float32Array(NS);
  const M = new Float32Array(NS);
  const p = new Float32Array(NS); // p / pc
  const T = new Float32Array(NS); // T / Tc
  const v = new Float32Array(NS); // m/s at full power
  const tau = new Float32Array(NS); // travel time of a gas element from the injector, s
  const x0 = 0.02;
  for (let i = 0; i < NS; i++) {
    x[i] = x0 + ((XE - x0) * i) / (NS - 1);
    const e = (radiusAt(x[i]) / Rt) ** 2;
    M[i] = machOf(e, x[i] > XT);
    p[i] = pRatio(M[i]);
    T[i] = tRatio(M[i]);
    v[i] = M[i] * Math.sqrt(g * R * F1.Tc * T[i]) * F1.etaC;
    if (i) tau[i] = tau[i - 1] + (x[i] - x[i - 1]) / Math.max(5, 0.5 * (v[i] + v[i - 1]));
  }
  return {x, M, p, T, v, tau};
})();
/** Linear lookup in the tabulated profile. */
export function profAt(key, xs) {
  const a = PROF.x;
  const k = Math.min(NS - 1.0001, Math.max(0, ((xs - a[0]) / (a[NS - 1] - a[0])) * (NS - 1)));
  const i = Math.floor(k);
  const f = k - i;
  return PROF[key][i] * (1 - f) + PROF[key][i + 1] * f;
}

// ------------------------------------------------------------ the atmosphere (US Standard 1976, to 86 km)
export function atm(h) {
  if (h < 11000) {
    const T = 288.15 - 0.0065 * h;
    return {p: PA0 * Math.pow(T / 288.15, 5.25588), T};
  }
  if (h < 20000) return {p: 22632.1 * Math.exp(-(h - 11000) / 6341.62), T: 216.65};
  if (h < 32000) {
    const T = 216.65 + 0.001 * (h - 20000);
    return {p: 5474.89 * Math.pow(T / 216.65, -34.1632), T};
  }
  if (h < 47000) {
    const T = 228.65 + 0.0028 * (h - 32000);
    return {p: 868.019 * Math.pow(T / 228.65, -12.2011), T};
  }
  if (h < 51000) return {p: 110.906 * Math.exp(-(h - 47000) / 7922.3), T: 270.65};
  const T = Math.max(186.9, 270.65 - 0.0028 * (h - 51000));
  return {p: 66.9389 * Math.pow(T / 270.65, 12.2011), T};
}

// ------------------------------------------------------------ the engine in time
export function createSim() {
  return {t: 0, u: 0, k: 0, burn: 0, tOn: -1, impulse: 0, prop: 0, peakF: 0};
}
/** u: 1 main valves open, 0 closed. k (0..1) is pc / pc_nominal; it follows u with first-order lags. */
export function step(s, u, dt) {
  s.u = u;
  const tc = u ? F1.tStart : F1.tStop;
  s.k += (u - s.k) * (1 - Math.exp(-dt / tc));
  if (s.k < 1e-4 && !u) s.k = 0;
  s.t += dt;
  if (s.k > 0.02) s.burn += dt;
  s._dt = dt;
}

/**
 * Every readout from the power level k and the altitude h. The nozzle flow is the same at any k (the expansion
 * depends on the area only); pressures and flow scale with pc, so pe/pa — and the plume — change with both.
 */
export function readout(k, h) {
  const a = atm(h);
  const pc = F1.pc * k;
  const mdot = F1.mdot * k;
  const pe = pc * PE_PC;
  const Fm = mdot * VE; // momentum thrust
  const Fp = (pe - a.p) * F1.Ae; // pressure thrust (negative when overexpanded)
  // Summerfield: the flow tears off the wall when pe falls under ~0.4 pa; past that point the wall feels pa
  const sep = k > 0.01 && pe < 0.4 * a.p;
  let F = Fm + Fp;
  let xSep = XE;
  let Mx = ME;
  let vx = VE;
  if (sep) {
    // find the station where p = 0.4 pa; the jet leaves the wall there and the pressure term ends with it
    const target = (0.4 * a.p) / pc;
    for (let i = NS - 1; i > 0; i--)
      if (PROF.p[i] >= target && PROF.x[i] > XT) {
        xSep = PROF.x[i];
        break;
      }
    const eS = (radiusAt(xSep) / Rt) ** 2;
    const MS = machOf(eS, true);
    const vS = MS * Math.sqrt(g * R * F1.Tc * tRatio(MS)) * F1.etaC;
    F = mdot * vS + (pc * pRatio(MS) - a.p) * F1.At * eS;
    Mx = MS;
    vx = vS;
  }
  F = Math.max(0, F);
  const FmX = mdot * vx;
  const isp = mdot > 1 ? F / (mdot * G0) : 0;
  return {
    k,
    h,
    pa: a.p,
    pc,
    mdot,
    mLox: (mdot * F1.OF) / (1 + F1.OF),
    mFuel: mdot / (1 + F1.OF),
    pe,
    Me: ME,
    Te: TE,
    ve: VE,
    Fm: FmX, // momentum thrust, where the jet leaves the wall
    Fp: F - FmX, // pressure thrust, the rest
    F,
    isp,
    sep,
    xSep,
    Mx, // Mach and velocity where the jet leaves the wall (the exit, unless separated)
    vx,
    rpm: F1.rpm * Math.sqrt(k), // pump head ∝ rpm², pc ∝ head
    power: 41e6 * Math.pow(k, 1.5), // shaft power ∝ ṁ·head
    expansion: pe / a.p, // < 1 overexpanded, > 1 underexpanded
    Tc: F1.Tc,
    cstar: F1.cstar,
    cf: k > 0.01 ? F / (pc * F1.At) : 0,
    tw: F / (8391 * G0), // thrust-to-weight of the engine (dry mass 8 391 kg)
  };
}

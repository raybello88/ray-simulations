// The air side of the VR30DDTT: two turbochargers (one per bank), a water-to-air intercooler in the plenum, the
// throttle, and what the engine makes of the air it gets. One source for every number on screen besides the crank.
// - The pedal asks for a manifold pressure (MAP). Below 1 atm the throttle makes it; above, the turbos must.
// - The turbos can only give what the exhaust can drive: little below 1 000 rpm, the full boost from ~1 750 rpm.
//   They get there with a lag (a first-order spool, slower at low rpm, when there is little exhaust to drive them).
//   Once at the target, the wastegate opens and lets the spare exhaust bypass the turbine.
// - Compressor: tip speed U from the pressure ratio, PR = (1 + η·σ·U² / (cp·T1))^(γ/(γ−1)); outlet temperature
//   T2 = T1·(1 + (PR^((γ−1)/γ) − 1)/η). The intercooler takes 80 % of the way back to its coolant.
// - Air per cycle: η_v·ρ·V_d with ρ = MAP / (R·T_manifold); fuel at λ = 1; indicated work at η_i, minus friction
//   (FMEP rising with rpm, after Heywood). Torque = BMEP·V_d / 4π, power = torque·ω.
// The ECU holds the torque at the published 475 N·m: it asks only for the boost that gives it, up to boostMax.
// Calibrated: boostMax, the most boost there is, solved so that 6 400 rpm gives the published 298 kW.
// SI units unless noted.
import {DISP} from './kin.js';

export const A = {
  Vd: DISP * 1e-9, // m³
  etaV: 0.95,
  R: 287,
  gam: 1.4,
  cp: 1005,
  afr: 14.7,
  LHV: 43e6,
  etaI: 0.39,
  Patm: 101325,
  Pmin: 0.3e5, // closed throttle, abs
  boostMax: 0, // Pa over atmospheric: solved below from the published power
  torqueMax: 475, // N·m, the ECU's torque limit (published)
  powerRated: 298e3, // W at 6 400 rpm (published)
  T1: 298,
  Tcool: 318, // intercooler coolant
  epsIC: 0.8,
  etaC: 0.72,
  slip: 0.9,
  Dc: 0.045, // compressor wheel, m
  rpmMin: 800,
  rpmMax: 7000,
};
const sstep = (a, b, x) => {
  const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
const kk = (A.gam - 1) / A.gam;
export const fmep = (rpm) => (0.97 + 0.15 * (rpm / 1000) + 0.05 * (rpm / 1000) ** 2) * 1e5;
/** steady state at a manifold pressure: everything but the dynamics */
export function engineAt(rpm, map) {
  const PR = Math.max(1, map / A.Patm);
  const T2 = A.T1 * (1 + (Math.pow(PR, kk) - 1) / A.etaC);
  const Tm = T2 - A.epsIC * Math.max(0, T2 - A.Tcool);
  const rho = map / (A.R * Tm);
  const mCyc = A.etaV * rho * A.Vd; // kg of air per cycle (two revolutions)
  const mdot = (mCyc * rpm) / 120;
  const imep = ((mCyc / A.afr) * A.LHV * A.etaI) / A.Vd;
  const bmep = imep - fmep(rpm);
  const torque = (bmep * A.Vd) / (4 * Math.PI);
  const power = (torque * rpm * 2 * Math.PI) / 60;
  return {PR, T2, Tm, rho, mCyc, mdot, fuel: mdot / A.afr, imep, bmep, torque, power};
}
// the manifold pressure that gives a torque at a speed (bisection: torque rises with map)
const mapFor = (rpm, tq) => {
  let lo = A.Patm * 0.3;
  let hi = A.Patm * 3;
  for (let i = 0; i < 50; i++) {
    const m = (lo + hi) / 2;
    if (engineAt(rpm, m).torque < tq) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
};
A.boostMax = mapFor(6400, A.powerRated / ((6400 * 2 * Math.PI) / 60)) - A.Patm;
/** boost the turbos give at full load: what the exhaust can drive at this speed, what the torque limit allows, boostMax */
const NEED = [];
for (let rpm = 0; rpm <= 7500; rpm += 50) NEED.push(Math.max(0, mapFor(Math.max(800, rpm), A.torqueMax) - A.Patm));
const need = (rpm) => {
  const i = Math.min(NEED.length - 2, Math.max(0, Math.floor(rpm / 50)));
  const f = Math.min(1, Math.max(0, rpm / 50 - i));
  return NEED[i] + (NEED[i + 1] - NEED[i]) * f;
};
export const boostCap = (rpm) => Math.min(A.boostMax * sstep(1000, 1750, rpm), need(rpm), A.boostMax);
/** the full-load curve, for the dyno chart */
export const WOT = [];
for (let rpm = A.rpmMin; rpm <= A.rpmMax; rpm += 100) WOT.push({rpm, ...engineAt(rpm, A.Patm + boostCap(rpm))});

export function createAir() {
  return {boost: 0, pedal: 0.12, map: 0.45e5, wg: 0};
}
/** u = {rpm, pedal 0..1} */
export function stepAir(s, u, dt) {
  s.pedal += (u.pedal - s.pedal) * Math.min(1, dt / 0.08);
  const want = A.Pmin + s.pedal * (A.Patm + A.boostMax - A.Pmin);
  const wantBoost = Math.max(0, want - A.Patm);
  const target = Math.min(wantBoost, boostCap(u.rpm));
  // spool up slowly when there is little exhaust, dump fast through the bypass valve when the pedal lifts
  const tau = target > s.boost ? 0.15 + 0.45 * Math.pow(1800 / Math.max(800, u.rpm), 1.6) : 0.18;
  s.boost += (target - s.boost) * Math.min(1, dt / tau);
  s.map = want < A.Patm ? want : A.Patm + Math.min(s.boost, wantBoost);
  // the wastegate opens once the turbos have what was asked: more so the more spare exhaust there is
  const atTarget = target > 0.05e5 && s.boost > 0.96 * target;
  const wgT = atTarget ? Math.min(1, 0.15 + sstep(1500, 6500, u.rpm) * 0.65 + 0.4 * (1 - target / A.boostMax)) : 0;
  s.wg += (wgT - s.wg) * Math.min(1, dt / 0.15);
  return s;
}
export function airReadout(s, rpm) {
  const e = engineAt(rpm, s.map);
  const PRc = Math.max(1, s.map / A.Patm);
  // compressor tip speed from the pressure ratio; with no boost the exhaust still keeps the wheel turning
  const U = Math.max(Math.sqrt((A.cp * A.T1 * (Math.pow(PRc, kk) - 1)) / (A.etaC * A.slip)), 35 + 90 * (rpm / A.rpmMax) * Math.min(1, s.map / A.Patm));
  const nT = (U / (Math.PI * A.Dc)) * 60;
  const thr = s.map < A.Patm ? (s.map - A.Pmin) / (A.Patm - A.Pmin) : 1;
  return {...e, map: s.map, boost: Math.max(0, s.map - A.Patm), nT, wg: s.wg, thr, pedal: s.pedal, rpm, U};
}

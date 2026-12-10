// The physics of a 52-inch, 5-blade Hunter ceiling fan without a light kit. One source for every pose and every number
// on screen. The 4335 CFM on high is the product's own figure; the rest are typical values for this class of fan
// (52 in sweep, 120 V 60 Hz, three speeds on a pull chain, a reverse switch): about 70 / 115 / 160 rpm and 15 / 33 /
// 59 W on low / medium / high, in line with published spec sheets for 52-inch Hunter fans.
//
// The motor is a PSC (permanent split capacitor) induction motor turned inside out: the stator with its copper
// windings is bolted still to the downrod and the rotor is a steel drum with an aluminium cage that turns round it;
// the blade irons bolt to the drum. A capacitor in series with the auxiliary winding shifts its current about 90°, so
// the two windings make a field that turns at the synchronous speed (18 poles at 60 Hz: 400 rpm). The rotor always
// lags it: that slip is what makes the torque. In the high-slip region a fan motor works in, the torque is close to a
// straight line: Tm = T0·(1 − ω/ωs), with T0 ∝ V² (the voltage that reaches the motor).
// The pull chain picks the voltage: high feeds the motor straight from the line; medium and low put capacitors in
// series with it, which drop the voltage and so the torque. The air takes a torque Ta = k·ω² (fan law); the speed
// settles where the two curves cross. Inertia J·dω/dt = Tm − Ta carries the spin-up and the slow-down.
// Air: Q = q·rpm (fan law). Electrical input: the air-gap power Tm·ωs (the rotor's copper loss is the slip's share of
// it) plus a fixed stator loss. The reverse switch swaps the auxiliary winding: the field, and the fan, turn the other way.
// Blade pitch: torque coefficient k ∝ (pitch/13°)^1.8, air per turn q ∝ (pitch/13°)^0.9 (an approximation).
// No three.js in here. Units: m, s, rad, N·m, W, V, A.

export const K = {
  sweep: 1.32, // m, 52 in
  blades: 5,
  poles: 18,
  hz: 60,
  V: 120,
  cfmHigh: 4335, // product figure
  rpm: {1: 160, 2: 115, 3: 70}, // high, medium, low
  pitch0: 13, // degrees, nominal blade pitch
  J: 0.3, // kg·m², 5 blades + rotor drum
  Ploss: 5, // W, stator copper and iron, roughly constant
  pf: 0.9,
  stator: 0.153, // m, stator lamination OD
  rotor: 0.185, // m, rotor drum OD
  height: 2.6, // m, ceiling height of the room drawn
};
K.ws = (4 * Math.PI * K.hz) / K.poles; // rad/s, synchronous (120 f / p rpm)
K.rpmSync = (120 * K.hz) / K.poles;
const RPM = 60 / (2 * Math.PI);
// calibration: on high, the electrical input is 59 W, so Ta·ωs + Ploss = 59 W
const wHigh = K.rpm[1] / RPM;
const Thigh = (59 - K.Ploss) / K.ws;
K.k0 = Thigh / (wHigh * wHigh); // N·m per (rad/s)²
K.q0 = K.cfmHigh / K.rpm[1]; // CFM per rpm at the nominal pitch
K.area = Math.PI * (K.sweep / 2) ** 2;
// T0 for each speed from its nominal rpm at the nominal pitch, and the voltage that gives it
K.T0 = {0: 0};
K.Vm = {0: 0};
for (const s of [1, 2, 3]) {
  const w = K.rpm[s] / RPM;
  K.T0[s] = (K.k0 * w * w) / (1 - w / K.ws);
}
for (const s of [1, 2, 3]) K.Vm[s] = K.V * Math.sqrt(K.T0[s] / K.T0[1]);

export const SPEED_NAME = {0: 'APAGADO', 1: 'ALTA', 2: 'MEDIA', 3: 'BAJA'};
// the pull chain: off → high → medium → low → off
export const nextSpeed = (s) => (s + 1) % 4;

export const kOf = (pitch) => K.k0 * Math.pow(pitch / K.pitch0, 1.8);
export const qOf = (pitch) => K.q0 * Math.pow(pitch / K.pitch0, 0.9);
/** motor torque at speed w (rad/s, signed) for a speed setting and a direction (+1 summer, −1 winter) */
export const motorT = (speed, dir, w) => K.T0[speed] * (1 - (dir * w) / K.ws) * dir;
/** the air's torque against the motion */
export const airT = (pitch, w) => -kOf(pitch) * w * Math.abs(w);
/** steady speed (rad/s, > 0) for a speed setting and a pitch: T0(1 − w/ws) = k w² */
export function steadyW(speed, pitch) {
  if (!speed) return 0;
  const a = kOf(pitch);
  const b = K.T0[speed] / K.ws;
  const c = -K.T0[speed];
  return (-b + Math.sqrt(b * b - 4 * a * c)) / (2 * a);
}

export function createSim() {
  return {w: 0, speed: 0, dir: 1, t: 0, kwh: 0, ang: 0};
}

export function step(s, u, dt) {
  const n = Math.max(1, Math.ceil(dt / 0.01));
  const h = dt / n;
  for (let i = 0; i < n; i++) {
    const Tm = s.speed ? motorT(s.speed, s.dir, s.w) : 0;
    // bearing friction, a small constant drag
    const fr = -0.004 * Math.sign(s.w) * Math.min(1, Math.abs(s.w) / 0.05);
    s.w += ((Tm + airT(u.pitch, s.w) + fr) / K.J) * h;
    s.ang += s.w * h;
    s.t += h;
    s.kwh += (power(s, u) * h) / 3.6e6;
  }
  return s;
}

function power(s) {
  if (!s.speed) return 0;
  const Tm = Math.abs(motorT(s.speed, s.dir, s.w));
  return Tm * K.ws + K.Ploss * (0.4 + 0.6 * (K.Vm[s.speed] / K.V) ** 2);
}

// felt cooling under the fan from the air speed (an approximation after ASHRAE 55's elevated air speed method)
export const coolOf = (v) => (v > 0.15 ? 4.2 * (1 - Math.exp(-(v - 0.15) / 0.6)) : 0);

export function readout(s, u) {
  const rpm = s.w * RPM; // signed: + summer (counter-clockwise seen from below)
  const n = Math.abs(rpm);
  const cfm = qOf(u.pitch) * n;
  const Q = cfm * 0.000471947; // m³/s
  const v = Q / K.area;
  const Tm = s.speed ? motorT(s.speed, s.dir, s.w) : 0;
  const Ta = Math.abs(airT(u.pitch, s.w));
  const P = power(s, u);
  const down = rpm >= 0;
  const slip = s.speed ? 1 - (s.dir * s.w) / K.ws : 0;
  const wSet = steadyW(s.speed, u.pitch) * RPM;
  return {
    rpm, n, cfm, Q, v, Tm, Ta, P, I: P / (K.V * K.pf), Vm: K.Vm[s.speed] || 0, speed: s.speed, dir: s.dir,
    slip, wSet, eff: P > 0.5 ? cfm / P : 0, tip: Math.abs(s.w) * (K.sweep / 2), kwh: s.kwh, t: s.t,
    down, cool: down ? coolOf(v) : 0, shaftW: Ta * Math.abs(s.w),
    phase: !s.speed ? (n > 3 ? 'coast' : 'off') : s.dir * s.w < 0 ? 'brake' : n < wSet - 4 ? 'ramp' : n > wSet + 4 ? 'down' : 'run',
  };
}

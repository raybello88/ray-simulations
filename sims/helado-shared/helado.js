// The physics of a countertop soft-serve machine: one freezing cylinder fed by gravity from a refrigerated hopper.
// One source for every pose and every number on screen. Typical published figures for this class of machine, no
// single brand: a 1.5 L stainless cylinder (Ø 85 mm), a helical dasher at 200 rpm that scrapes the frozen layer off
// the wall, a 1.1 kW R404A compressor evaporating near −28 °C in a coil wrapped round the cylinder, a 7 L hopper at 4 °C.
//
// The mix is 62 % water. Its sugars and milk solids lower the freezing point to Tf = −2.4 °C, and below it the ice
// fraction of the water follows freezing-point depression: φ = 1 − Tf / T (T in °C). The cylinder is one well-stirred
// mass with an enthalpy h(T): sensible heat above Tf, sensible plus latent below it. The coil takes UA·(T − Te) out,
// the dasher's shaft work τ·ω goes in, so does the room through the insulation. The dasher torque rises steeply with
// the ice fraction; the controller reads it as "consistency": the compressor (and dasher) run until the product
// reaches the set ice fraction, stop, and start again when it softens or when someone pulls the handle.
// Pulling the handle opens the draw valve: product leaves at 35 g/s and the same mass of fresh 4 °C mix (with air)
// drops in from the hopper, so every cone warms the cylinder and the refrigeration has to recover.
// One calibrated number: UA, so a full cylinder of fresh mix freezes to serving consistency in about 9 minutes.
// No three.js in here. Units: kg, m, s, °C, W, J.

export const K = {
  cylD: 0.085, // freezing cylinder bore, m
  cylL: 0.26, // m
  m: 1.2, // kg of product in the cylinder (1.5 L with air)
  water: 0.62, // water fraction of the mix
  Tf: -2.4, // °C, initial freezing point of the mix
  cpL: 3300, // J/kg·K, liquid mix
  cpS: 2600, // J/kg·K, frozen mix (ice + concentrate)
  Lf: 334000, // J/kg, latent heat of ice
  UA: 15, // W/K, coil to product through the scraped wall (calibrated)
  UAamb: 1.4, // W/K, room into the cylinder through the insulation
  Troom: 24,
  Tmix: 4, // °C, hopper
  Tevap: -28, // °C, evaporating with the compressor running
  rpm: 200, // dasher
  beaterW: 750, // W, dasher motor nameplate
  compW: 1100, // W, compressor electrical input
  hopperL: 7, // L
  rhoMix: 1.1, // kg/L
  draw: 0.035, // kg/s through the open valve
  cone: 0.13, // kg the operator pulls per cone
  hyst: 0.03, // the compressor restarts this far below the set ice fraction
};
K.vol = (Math.PI * K.cylD * K.cylD * K.cylL) / 4; // m³
const W_ = K.water;

// ice fraction of the water at T
export const iceAt = (T) => (T >= K.Tf ? 0 : 1 - K.Tf / T);
// the temperature that gives a target ice fraction
export const tempFor = (phi) => K.Tf / (1 - phi);
// enthalpy per kg, zero at the freezing point
export const hOf = (T) => (T >= K.Tf ? K.cpL * (T - K.Tf) : K.cpS * (T - K.Tf) - K.Lf * W_ * iceAt(T));
export const TOf = (h) => {
  if (h >= 0) return K.Tf + h / K.cpL;
  let a = -40;
  let b = K.Tf;
  for (let i = 0; i < 40; i++) {
    const c = (a + b) / 2;
    if (hOf(c) > h) b = c;
    else a = c;
  }
  return (a + b) / 2;
};
// dasher torque from the ice fraction: a stirred liquid, then a stiffening slush
export const torqueAt = (phi) => 0.6 + 16 * Math.pow(Math.max(0, phi), 2.6);
// the consistency dial 1..10 sets the ice fraction the controller holds
export const phiSet = (c) => 0.4 + ((c - 1) / 9) * 0.25;

export function createSim(T = K.Tmix) {
  return {T, h: hOf(T), Te: K.Troom - 6, comp: false, beat: 0, valve: 0, open: false, cone: 0, served: 0, hopper: K.hopperL, t: 0, cool: 0, kwh: 0, cycles: 0, pull: false};
}

/** u = {cons: 1..10, air: overrun %}. pull(s) opens the valve for one cone; stop(s) closes it. */
export function pull(s) {
  if (!s.open) s.cone = 0;
  s.open = true;
}
export function stop(s) {
  s.open = false;
}

export function step(s, u, dt) {
  const n = Math.max(1, Math.ceil(dt / 0.02));
  const h = dt / n;
  const target = phiSet(u.cons);
  for (let i = 0; i < n; i++) {
    s.t += h;
    const phi = iceAt(s.T);
    // the controller: run on a draw, below the band; stop at the set consistency
    const want = s.open || phi < target - K.hyst || (s.comp && phi < target);
    if (want && !s.comp) s.cycles++;
    s.comp = want;
    s.beat += ((s.comp ? 1 : 0) - s.beat) * Math.min(1, h / 0.3);
    // the evaporator pulls down fast with the compressor on and drifts up toward the product when it stops
    s.Te += ((s.comp ? K.Tevap : s.T) - s.Te) * Math.min(1, h / (s.comp ? 6 : 45));
    const q = Math.max(0, K.UA * (s.T - s.Te));
    const shaft = torqueAt(phi) * ((K.rpm * 2 * Math.PI) / 60) * s.beat;
    const amb = K.UAamb * (K.Troom - s.T);
    s.h += ((shaft + amb - q) / K.m) * h;
    s.cool = q;
    // the valve: the plunger lifts in a quarter second; product out, fresh mix in
    s.valve += ((s.open ? 1 : 0) - s.valve) * Math.min(1, h / 0.12);
    const dm = K.draw * s.valve * h;
    if (dm > 0) {
      s.h = (s.h * (K.m - dm) + hOf(K.Tmix) * dm) / K.m;
      s.cone += dm;
      s.served += dm;
      s.hopper = Math.max(0, s.hopper - dm / K.rhoMix);
      if (s.cone >= K.cone) s.open = false;
    }
    s.T = TOf(s.h);
    s.kwh += (((s.comp ? K.compW : 0) + shaft) * h) / 3.6e6;
  }
  return s;
}

/** run the machine with nobody at it until it has cycled to its set point */
export function settle(s, u) {
  for (let i = 0; i < 4000 && !(s.t > 60 && !s.comp); i++) step(s, u, 0.5);
  s.t = 0;
  s.kwh = 0;
  s.cycles = 0;
  s.served = 0;
  return s;
}

export function readout(s, u) {
  const phi = iceAt(s.T);
  const target = phiSet(u.cons);
  const rho = K.rhoMix / (1 + u.air / 100); // g/ml of the served product
  const tq = torqueAt(phi) * s.beat;
  let phase = 'hold';
  if (s.open || s.valve > 0.05) phase = 'draw';
  else if (s.comp && phi < 0.05) phase = 'chill';
  else if (s.comp) phase = 'freeze';
  return {
    T: s.T, phi, ice: phi * K.water, target, Tset: tempFor(target), Te: s.Te,
    comp: s.comp, beat: s.beat, rpm: K.rpm * s.beat, torque: tq, shaftW: tq * ((K.rpm * 2 * Math.PI) / 60),
    cool: s.cool, valve: s.valve, open: s.open,
    cone: s.cone * 1000, coneMl: (s.cone * 1000) / rho, rho,
    served: s.served * 1000, hopper: s.hopper, kwh: s.kwh, cycles: s.cycles, t: s.t,
    power: (s.comp ? K.compW : 0) + (s.beat > 0.5 ? tq * ((K.rpm * 2 * Math.PI) / 60) / 0.7 : 0),
    phase,
  };
}

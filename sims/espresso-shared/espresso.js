// The physics of a heat-exchanger espresso machine with an E61 group. One source for every pose and every number on
// screen. A 1.8 L copper boiler holds water and steam at 1.0–1.2 bar (a pressurestat switches the 1 400 W element);
// the coffee water never touches the boiler water: it runs through a copper heat exchanger inside it, and a
// thermosiphon carries it up to the 4 kg brass group and back, so the group sits near 93 °C with no pump.
// The shot: a rotary pump at 9 bar pushes water through a 0.7 mm gicleur into the group; the headspace fills, the
// spring-loaded pre-infusion chamber lets pressure build gently, the puck soaks, then coffee drips.
// The puck is a porous bed, so flow is Darcy's law: Q = k·A·ΔP / (μ·L). Permeability k follows the grind as d²
// (Kozeny–Carman) and rises a little as solubles wash out. Extraction is first order in the water that has passed.
// Calibrated numbers, one each: k0 (so a 300 µm grind at 9 bar gives 36 g in about 27 s) and Vs0 (so that shot reaches
// 20 % extraction). Everything else is a published figure or a textbook property of water.
// No three.js in here. SI units throughout (m, Pa, K/°C, kg, s).

export const E = {
  dose: 0.018, // kg of ground coffee
  D: 0.058, // basket diameter, m
  rhoPack: 600, // kg/m³, tamped bed
  d0: 300e-6, // reference grind, m
  k0: 2.85e-15, // m², permeability at d0 (calibrated)
  gicD: 0.7e-3, // gicleur (flow restrictor) diameter, m
  Cd: 0.62,
  Vhead: 20e-6, // m³ of headspace and group passages to fill before pressure can build
  C: 1.7e-11, // m³/Pa: compliance of the E61 pre-infusion chamber (its spring) and the trapped air
  absorb: 1.0, // kg of water a puck keeps per kg of coffee
  EYmax: 0.28, // fraction of the dose that can dissolve
  Vs0: 0.0262, // kg of water per e-fold of extraction at d0 and 93 °C (calibrated)
  pOn: 1.0e5, // pressurestat, gauge Pa
  pOff: 1.2e5,
  heater: 1400, // W
  Cth: 8500, // J/K: 1.8 kg of water and the copper and brass around it
  UA: 1.0, // W/K lost to the room
  Troom: 22,
  hxK: 0.71, // the thermosiphon settles the group at Troom + hxK·(Tboiler − Troom)
  rho: 965, // kg/m³, water at 93 °C
  cw: 4186,
  thermo: 3e-6, // m³/s the thermosiphon circulates on its own, a typical figure
  rpm: 1725, // rotary pump motor
  motor: 165, // W
  boilerL: 1.8,
};
E.A = (Math.PI * E.D * E.D) / 4;
E.L = E.dose / (E.rhoPack * E.A); // bed depth
E.CdA = (E.Cd * Math.PI * E.gicD * E.gicD) / 4;
E.Wabs = E.absorb * E.dose;

// water: saturation (Antoine, 99–374 °C; P in mmHg) and viscosity (Vogel)
export const pSat = (T) => 133.322 * Math.pow(10, 8.14019 - 1810.94 / (244.485 + T)) - 101325; // gauge Pa
export const tSat = (pg) => 1810.94 / (8.14019 - Math.log10((pg + 101325) / 133.322)) - 244.485;
export const mu = (T) => 2.414e-5 * Math.pow(10, 247.8 / (T + 273.15 - 140));
const sstep = (a, b, x) => {
  const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

export const SHOT_MAX = 600; // samples kept per shot
export function createSim() {
  return {
    Tb: tSat(1.06e5), heat: true, lever: 0, pp: 0, P: 0, V: 0, wet: 0, out: 0, ext: 0, inTot: 0,
    tShot: 0, drip: 0, qin: 0, qp: 0, conc: 0, first: -1, brewing: false, pumpOn: 0,
  };
}
export const brewT = (Tb) => E.Troom + E.hxK * (Tb - E.Troom);
export const perm = (s, grind) => E.k0 * Math.pow((grind * 1e-6) / E.d0, 2) * (1 + 0.5 * (s.ext / (E.EYmax * E.dose)));

/** u = {brew: 0|1, grind: µm, pump: bar}. Starting a shot puts a new cup under the spouts. */
export function step(s, u, dt) {
  if (u.brew && !s.brewing) Object.assign(s, {out: 0, ext: 0, wet: 0, inTot: 0, tShot: 0, first: -1, V: 0, P: 0});
  s.brewing = !!u.brew;
  const n = Math.max(1, Math.ceil(dt / 0.004));
  const h = dt / n;
  for (let i = 0; i < n; i++) {
    s.lever += ((u.brew ? 1 : 0) - s.lever) * Math.min(1, h / 0.12);
    s.pumpOn += ((u.brew ? 1 : 0) - s.pumpOn) * Math.min(1, h / 0.2);
    s.pp = u.pump * 1e5 * s.pumpOn;
    const Tw = brewT(s.Tb);
    const qin = u.brew ? E.CdA * Math.sqrt((2 * Math.max(0, s.pp - s.P)) / E.rho) : 0;
    const qp = (perm(s, u.grind) * E.A * s.P) / (mu(Tw) * E.L);
    if (u.brew) {
      if (s.V < E.Vhead) {
        s.V = Math.min(E.Vhead, s.V + qin * h);
        s.P = 0;
      } else s.P = Math.max(0, s.P + ((qin - qp) / E.C) * h);
    } else {
      // lever down: the E61's three-way valve dumps the headspace into the drip tray
      s.P -= s.P * Math.min(1, h / 0.25);
      s.V -= s.V * Math.min(1, h / 0.4);
    }
    // the puck soaks first; coffee leaves once it is mostly wet
    const f = sstep(0.35, 1, s.wet / E.Wabs);
    const m = qp * E.rho * h;
    s.wet += m * (1 - f);
    const water = m * f;
    const Vs = E.Vs0 * ((u.grind * 1e-6) / E.d0) * Math.exp(-(Tw - 93) / 20);
    const dx = (E.EYmax * E.dose - s.ext) * (1 - Math.exp(-water / Vs));
    s.ext += dx;
    s.out += water + dx;
    s.inTot += qin * E.rho * h;
    s.drip = (water + dx) / h;
    s.conc = water > 1e-9 ? dx / (water + dx) : s.conc;
    s.qin = qin;
    s.qp = qp;
    if (s.first < 0 && s.drip > 2e-5) s.first = s.tShot;
    if (u.brew || s.drip > 1e-5) s.tShot += h;
    // the boiler: element, losses, and the heat the brew water carries away from the exchanger
    const pg = pSat(s.Tb);
    if (pg < E.pOn) s.heat = true;
    else if (pg > E.pOff) s.heat = false;
    const draw = qin * E.rho * E.cw * (Tw - E.Troom);
    s.Tb += (((s.heat ? E.heater : 0) - E.UA * (s.Tb - E.Troom) - draw) / E.Cth) * h;
  }
  return s;
}

export function readout(s, u) {
  const Tw = brewT(s.Tb);
  const ey = s.ext / E.dose;
  const tds = s.out > 1e-4 ? s.ext / s.out : 0;
  let phase = 'idle';
  if (s.brewing) phase = s.V < E.Vhead ? 'fill' : s.wet < E.Wabs * 0.6 ? 'pre' : 'brew';
  else if (s.drip > 1e-4) phase = 'dump';
  return {
    pb: pSat(s.Tb), Tb: s.Tb, heat: s.heat, Tw, pp: s.pp, P: s.P,
    qin: s.qin * 1e6, // ml/s
    drip: s.drip * 1000, // g/s
    out: s.out * 1000, // g
    inTot: s.inTot * 1000,
    wet: s.wet * 1000,
    fill: s.V / E.Vhead,
    soak: s.wet / E.Wabs,
    ey, tds, ratio: s.out / E.dose, t: s.tShot, first: s.first,
    conc: s.conc, mu: mu(Tw), k: perm(s, u.grind),
    rpm: E.rpm * s.pumpOn, lever: s.lever, brewing: s.brewing, phase,
    power: s.heat ? E.heater : 0,
  };
}

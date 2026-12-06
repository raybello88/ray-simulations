// The physics of a kettle popcorn machine (the 8 oz cinema kind). One source for every pose and every number on screen.
// A stainless kettle with an 850 W element under its floor holds a film of oil; a thermostat keeps it between 232 and
// 246 °C. A batch is 227 g of kernels (8 oz) and 85 g of oil. Each kernel is its own small pressure cooker: about
// 13.5 % of its mass is water sealed in by the hull (the pericarp). Heated, that water stays liquid under rising
// pressure, the saturation pressure of water at the kernel's temperature. Near 180 °C it reaches about 9 bar over
// the room and the hull bursts: the superheated water flashes to steam, the starch inside, already a hot gel, puffs to
// a foam about 40 times the kernel's volume and sets as it cools. Published figures: Byrd & Perona, Journal of
// Food Engineering 2005 (pop near 180 °C, 9-10 bar); expansion peaks near 13-14 % moisture (Hoseney et al. 1983).
// Each of the 1 513 kernels heats from the oil with its own time constant (size) and bursts at its own hull strength,
// so the batch pops over about a minute, not all at once. The kettle and its oil are one heat node; the kernels draw
// heat from it, so the oil cools when the corn goes in and climbs back. The steam a pop releases comes from the
// kernel's own heat: it flashes from 180 °C down to 100 °C.
// Fitted (not measured) here: the curves of expansion and unpopped kernels against moisture, and the losses UA.
// No three.js in here. SI units throughout (m, Pa, °C, kg, s, W).

export const P = {
  batch: 0.227, // kg of kernels: 8 oz
  oil: 0.085, // kg of oil per batch: 3 oz
  mk: 0.15e-3, // kg per kernel
  cpCorn: 1800, // J/(kg·K), corn at 13.5 % water
  cpOil: 2000,
  Csteel: 800, // J/K: 1.6 kg of stainless kettle
  heater: 850, // W, the kettle element
  UA: 2.0, // W/K lost to the cabinet air (fitted)
  Troom: 25,
  tOn: 232, // thermostat, °C
  tOff: 246,
  tau: 20, // s: a typical kernel's heating time constant in hot oil
  burst: 8.9e5, // Pa over the room: hull strength, mean (≈ 180 °C of saturated steam)
  burstSd: 1.0e5,
  L: 2.257e6, // J/kg, latent heat of water
  EV0: 44, // cm³/g: expansion of popped volume at the best moisture
  m0: 13.5, // % moisture at which expansion peaks
  rpm: 30, // stirrer
  R: 0.112, // kettle inner radius, m
  H: 0.1, // kettle depth, m
  speed: 4, // the page runs the machine 4 times faster than life
};
P.N = Math.round(P.batch / P.mk);
P.Cq = P.Csteel + P.oil * P.cpOil; // the kettle node: steel and the oil in it
P.cK = P.mk * P.cpCorn;

// water: saturation (Antoine, 99-374 °C, mmHg) as gauge pressure, and its inverse
export const pSat = (T) => 133.322 * Math.pow(10, 8.14019 - 1810.94 / (244.485 + T)) - 101325;
export const tSat = (pg) => 1810.94 / (8.14019 - Math.log10((pg + 101325) / 133.322)) - 244.485;
export const POP_T = tSat(P.burst);

// moisture: expansion falls off either side of 13.5 %, and more kernels fail (the steam leaks out of a hull that dried
// and cracked, or there is too little water to build the pressure)
export const expansion = (m) => Math.max(8, P.EV0 * (1 - ((m - P.m0) / 5.5) ** 2));
export const failFrac = (m) => Math.min(0.9, 0.03 + 0.3 * ((m - P.m0) / 4) ** 2);

function mulberry(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let x = s;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

export function createSim() {
  const N = P.N;
  const r = mulberry(7);
  const gauss = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
  const K = {
    tau: new Float32Array(N), // s
    burst: new Float32Array(N), // Pa gauge
    q: new Float32Array(N), // 0..1: kernels with q below failFrac(m) never pop
    T: new Float32Array(N),
    popped: new Uint8Array(N),
    popT: new Float32Array(N),
  };
  for (let i = 0; i < N; i++) {
    K.tau[i] = P.tau * Math.exp(0.25 * gauss());
    K.burst[i] = P.burst + P.burstSd * gauss();
    K.q[i] = r();
  }
  // the kernel the page follows: an ordinary one, middle of the batch, that never fails
  let track = 0;
  let best = 1e9;
  for (let i = 0; i < N; i++) {
    if (K.q[i] < 0.6) continue;
    const d = Math.abs(K.burst[i] - P.burst) / P.burstSd + Math.abs(K.tau[i] - P.tau) / P.tau * 4;
    if (d < best) [best, track] = [d, i];
  }
  return {
    K, track,
    Tq: 225, heat: true, simT: 0,
    full: false, t: 0, nPop: 0, order: new Int32Array(N), rate: 0, vapor: 0, Q: 0,
    tilt: 0, dumpT: -1, poured: false, pourT: -1, oldMaids: 0, batch: 0,
  };
}

/** A batch in: 227 g of kernels at room temperature and 85 g of fresh oil, which cools the kettle at once. */
export function load(s) {
  if (s.tilt > 0.05) return false;
  const {K} = s;
  for (let i = 0; i < P.N; i++) {
    K.T[i] = P.Troom;
    K.popped[i] = 0;
    K.popT[i] = -1;
  }
  const Coil = P.oil * P.cpOil;
  s.Tq = (P.Csteel * s.Tq + Coil * P.Troom) / P.Cq;
  Object.assign(s, {full: true, t: 0, nPop: 0, rate: 0, vapor: 0, poured: false, pourT: -1, dumpT: -1});
  s.batch++;
  return true;
}
/** Tip the kettle: it swings forward, pours, holds, and comes back. */
export function dump(s) {
  if (s.dumpT < 0) s.dumpT = 0;
}

const DUMP_HOLD = 2.6; // s of page time the kettle stays tipped

/** u = {moist: %, power: W}. dt is machine time; tipping runs in page time (dt / speed). */
export function step(s, u, dt) {
  const {K} = s;
  const n = Math.max(1, Math.ceil(dt / 0.05));
  const h = dt / n;
  const fail = failFrac(u.moist);
  let pops = 0;
  for (let k = 0; k < n; k++) {
    s.simT += h;
    if (s.Tq < P.tOn) s.heat = true;
    else if (s.Tq > P.tOff) s.heat = false;
    let Q = 0;
    if (s.full) {
      s.t += h;
      for (let i = 0; i < P.N; i++) {
        if (K.popped[i]) continue;
        const d = ((s.Tq - K.T[i]) * h) / K.tau[i];
        K.T[i] += d;
        Q += (P.cK * d) / h;
        if (K.q[i] >= fail && pSat(K.T[i]) >= K.burst[i]) {
          K.popped[i] = 1;
          K.popT[i] = s.t;
          s.order[s.nPop++] = i;
          // the steam the pop lets go: the kernel's own heat flashes its water, never more than it holds
          s.vapor += Math.min(P.mk * (u.moist / 100), (P.cK * (K.T[i] - 100)) / P.L);
          pops++;
        }
      }
    }
    s.Q = Q;
    s.Tq += (((s.heat ? u.power : 0) - P.UA * (s.Tq - P.Troom) - Q) / P.Cq) * h;
    // tipping, in page time
    const hp = h / P.speed;
    if (s.dumpT >= 0) {
      s.dumpT += hp;
      const goal = s.dumpT < DUMP_HOLD ? 1 : 0;
      s.tilt += (goal - s.tilt) * Math.min(1, hp / 0.35);
      if (!s.poured && s.tilt > 0.55) {
        s.poured = true;
        s.pourT = s.simT;
        if (s.full) s.oldMaids += P.N - s.nPop;
        s.full = false;
      }
      if (goal === 0 && s.tilt < 0.003) {
        s.tilt = 0;
        s.dumpT = -1;
      }
    }
  }
  s.rate += (pops / dt - s.rate) * Math.min(1, dt / 1.5);
  return s;
}

export function readout(s, u) {
  const {K, track: i} = s;
  let sum = 0;
  let c = 0;
  if (s.full)
    for (let j = 0; j < P.N; j++)
      if (!K.popped[j]) {
        sum += K.T[j];
        c++;
      }
  const ev = expansion(u.moist);
  const frac = s.nPop / P.N;
  let phase = 'empty';
  if (s.tilt > 0.02) phase = 'dump';
  else if (s.full) phase = s.nPop === 0 ? 'heat' : s.rate > 2 || frac < 0.5 ? 'pop' : 'done';
  const Ti = s.full || K.popped[i] ? K.T[i] : P.Troom;
  return {
    Tq: s.Tq, heat: s.heat, power: s.heat ? u.power : 0, Q: s.Q,
    t: s.t, simT: s.simT, full: s.full, nPop: s.nPop, N: P.N, frac, rate: s.rate,
    Tmean: c ? sum / c : null, unpopped: s.full ? P.N - s.nPop : 0,
    vapor: s.vapor * 1000, // g
    ev, fail: failFrac(u.moist),
    volume: (s.nPop * P.mk * 1000 * ev) / 1000, // litres
    tilt: s.tilt, poured: s.poured, oldMaids: s.oldMaids, batch: s.batch,
    rpm: P.rpm,
    // the kernel the page follows
    kT: Ti, kP: Math.max(0, pSat(Ti)), kBurst: K.burst[i], kPopped: !!K.popped[i] && s.batch > 0, kPopT: K.popT[i],
    phase,
  };
}

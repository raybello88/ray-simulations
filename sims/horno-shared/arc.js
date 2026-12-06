// The math of a 120 t AC electric arc furnace (EAF), in metres, tonnes, minutes, MW and degrees Celsius. One input: the
// minute within the heat, tm (0 .. HEAT). Every pose, chart and readout on the page comes from these functions.
//
// Reference: typical published figures for a 100 MVA, 120 t tap-weight AC EAF with eccentric bottom tapping (EBT):
// 3 graphite electrodes of 610 mm (24 in) on a 1.3 m pitch circle, two scrap baskets, a 15 t hot heel kept back,
// ~54 min tap to tap with ~38 min power on, ~390 kWh/t of electricity, tapping at ~1630 C.
//
// Frame: y up, the hearth's inner bottom at y = 0, the furnace axis on x = z = 0. The tap side (EBT bay) is +x, the slag
// door -x, the electrode masts and the transformer behind (-z). The furnace tilts about the z axis.
export const HEAT = 54; // tap to tap, min
export const F = {
  tap: 120, // t tapped
  heel: 15, // t of liquid left in the furnace
  b1: 75, // t of scrap in basket 1
  b2: 58, // t of scrap in basket 2
  yield: 0.9, // t of liquid steel per t of scrap (the rest goes to slag and dust)
  rho: 7.0, // t/m3 liquid steel
  q: 22.2, // MW*min to take 1 t of scrap from cold to liquid (0.37 MWh/t)
  cp: 0.82 / 60, // MW*min per t per K, liquid steel
  tLiq: 1538, // C, where the bath sits while scrap is still melting
  mva: 100,
  elecD: 0.61, // electrode diameter
  pcd: 1.3, // electrode pitch circle diameter
  elecLen: 7.5, // electrode column
  hearthH: 1.25, // hearth depth to the sill
  shellR: 3.4, // inner radius of the water-cooled upper shell
  shellTop: 3.9,
  tilt: 13, // degrees, forward to tap
};
// the hearth's inner profile: radius at height y
export const hearthR = (y) => 1.4 + 1.7 * Math.sqrt(Math.min(1, Math.max(0, y) / F.hearthH)) + (y > F.hearthH ? (F.shellR - 3.1) * Math.min(1, (y - F.hearthH) / 0.3) : 0);

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smoother = (x) => {
  const u = clamp(x, 0, 1);
  return u * u * u * (u * (u * 6 - 15) + 10);
};
export const ss = (a, b, t) => smoother((t - a) / (b - a));
export const wrapHeat = (tm) => ((tm % HEAT) + HEAT) % HEAT;

// ------------------------------------------------------------ the schedule of one heat (min)
export const T = {
  raise1: [0, 0.6], swing1: [0.6, 1.5], basket1: [1.5, 3.5], drop1: [2.3, 2.9], close1: [3.5, 4.3], lower1: [4.3, 4.5],
  bore1: [4.5, 6.5], melt1: [6.5, 22],
  raise2: [22, 22.4], swing2: [22.4, 23], basket2: [23, 25], drop2: [23.8, 24.4], close2: [25, 25.8], lower2: [25.8, 26],
  bore2: [26, 28], melt2: [28, 40], refine: [40, 46],
  raise3: [46, 46.5], tiltUp: [46.5, 47.5], pour: [47.5, 50], tiltBack: [50, 50.8], prep: [50.8, HEAT],
};
const inR = (tm, [a, b]) => tm >= a && tm < b;

// the electrical set point: power, arc voltage, efficiency into the charge, chemical power (burners, oxygen)
const MODES = {
  off: {P: 0, V: 0, eta: 0, chem: 0},
  bore: {P: 45, V: 380, eta: 0.85, chem: 35},
  melt: {P: 82, V: 560, eta: 0.82, chem: 35},
  refine: {P: 55, V: 520, eta: 0.62, chem: 15},
};
export const modeAt = (tm) => {
  const t = wrapHeat(tm);
  if (inR(t, T.bore1) || inR(t, T.bore2)) return 'bore';
  if (inR(t, T.melt1) || inR(t, T.melt2)) return 'melt';
  if (inR(t, T.refine)) return 'refine';
  return 'off';
};
// set points ramp over 0.25 min between modes
const RAMP = 0.25;
const ON = [[T.bore1[0], T.melt1[1]], [T.bore2[0], T.refine[1]]];
const blendSet = (tm, key) => {
  const t = wrapHeat(tm);
  const v = MODES[modeAt(t)][key];
  // ramp in at the start of each power-on block and across mode changes
  const edges = [T.bore1[0], T.melt1[0], T.melt1[1], T.bore2[0], T.melt2[0], T.refine[0], T.refine[1]];
  for (const e of edges) {
    if (t >= e && t < e + RAMP) {
      const prev = MODES[modeAt(e - 1e-6)][key];
      return prev + (v - prev) * ss(e, e + RAMP, t);
    }
  }
  return v;
};
export const powerAt = (tm) => blendSet(tm, 'P');
export const voltAt = (tm) => blendSet(tm, 'V');
/** arc current per phase, kA: P = 3 * V * I */
export const currentAt = (tm) => {
  const v = voltAt(tm);
  return v > 1 ? (powerAt(tm) * 1000) / (3 * v) : 0;
};
/** arc length, m: about 1 V per mm plus 40 V at the electrode spots */
export const arcLenAt = (tm) => Math.max(0, (voltAt(tm) - 40) / 1000);
export const powerOn = (tm) => ON.some(([a, b]) => wrapHeat(tm) >= a && wrapHeat(tm) < b);

// ------------------------------------------------------------ the heat balance, tabulated once at load
// scrap in each basket lands over the drop window; it melts (basket 1 first) with the heat that reaches the charge;
// with no scrap left the heat raises the bath. The tap takes the liquid above the heel; the heel cools till the next heat.
const DT = 0.01;
const N = Math.round(HEAT / DT) + 1;
const TAB = {S1: new Float32Array(N), S2: new Float32Array(N), L: new Float32Array(N), Tb: new Float32Array(N), E: new Float32Array(N), tapped: new Float32Array(N), slag: new Float32Array(N)};
const LOSS = {on: 6, refine: 10, off: 10};
const simulate = (T0) => {
  let s1 = 0;
  let s2 = 0;
  let L = F.heel;
  let Tb = T0;
  let E = 0;
  let tapped = 0;
  let Lpre = 0;
  let slag = 2;
  for (let i = 0; i < N; i++) {
    const tm = i * DT;
    // charge
    if (inR(tm, T.drop1)) s1 += (F.b1 * DT) / (T.drop1[1] - T.drop1[0]);
    if (inR(tm, T.drop2)) s2 += (F.b2 * DT) / (T.drop2[1] - T.drop2[0]);
    const m = modeAt(tm);
    const P = powerAt(tm);
    const set = MODES[m];
    E += P * DT;
    let H = P * set.eta + (m === 'off' ? 0 : set.chem) - (m === 'off' ? LOSS.off : m === 'refine' ? LOSS.refine : LOSS.on);
    const S = s1 + s2;
    if (S > 1e-6 && H > 0) {
      let dS = Math.min(S, (H * DT) / F.q);
      const d1 = Math.min(s1, dS);
      s1 -= d1;
      s2 -= dS - d1;
      L += F.yield * dS;
      slag += (1 - F.yield) * dS;
      // the bath is held near the liquidus while scrap is in it
      Tb += (F.tLiq - Tb) * (1 - Math.exp(-DT / 0.8));
    } else if (S > 1e-6) {
      Tb += (F.tLiq - 15 - Tb) * (1 - Math.exp(-DT / 1.5));
    } else {
      // no scrap: heat (or loss) goes into the bath; after the tap the small heel cools at a fixed 3 K/min
      // a small heel, or a bath draining through the taphole, loses a steady 3-5 K/min with the power off
      if (m === 'off' && (L < 40 || inR(tm, T.pour))) Tb -= (inR(tm, T.pour) ? 5 : 3) * DT;
      else Tb += (H * DT) / (L * F.cp);
    }
    // tap: the liquid above the heel runs out over the pour window
    if (inR(tm, T.pour)) {
      if (!Lpre) Lpre = L;
      const k = ss(T.pour[0], T.pour[1], tm + DT) - ss(T.pour[0], T.pour[1], tm);
      const d = (Lpre - F.heel) * k;
      L -= d;
      tapped += d;
    }
    // slag: lime and oxides build it during melting, part runs out of the door while foaming, the rest stays
    if (m === 'refine') slag -= 0.4 * DT;
    TAB.S1[i] = s1;
    TAB.S2[i] = s2;
    TAB.L[i] = L;
    TAB.Tb[i] = Tb;
    TAB.E[i] = E;
    TAB.tapped[i] = tapped;
    TAB.slag[i] = slag;
  }
  return Tb;
};
// run twice so the heel's temperature at minute 0 equals the one the last heat left behind
simulate(simulate(1600));
const look = (arr, tm) => {
  const u = clamp(wrapHeat(tm) / DT, 0, N - 1.0001);
  const i = Math.floor(u);
  return arr[i] + (arr[i + 1] - arr[i]) * (u - i);
};
export const scrap1At = (tm) => look(TAB.S1, tm);
export const scrap2At = (tm) => look(TAB.S2, tm);
export const scrapAt = (tm) => scrap1At(tm) + scrap2At(tm);
export const liquidAt = (tm) => look(TAB.L, tm);
export const tempAt = (tm) => look(TAB.Tb, tm);
/** electrical energy since the heat began, MWh */
export const energyAt = (tm) => look(TAB.E, tm) / 60;
export const tappedAt = (tm) => look(TAB.tapped, tm);
export const slagAt = (tm) => look(TAB.slag, tm);
export const E_HEAT = TAB.E[N - 1] / 60;
export const KWH_T = (E_HEAT * 1000) / F.tap;
export const T_TAP = TAB.Tb[Math.round(T.pour[0] / DT)];
export const POWER_ON_MIN = ON.reduce((a, [p, q]) => a + q - p, 0);
/** the minute the last scrap is gone */
export const T_FLAT = (() => {
  for (let i = Math.round(T.bore2[0] / DT); i < N; i++) if (TAB.S1[i] + TAB.S2[i] < 1e-4) return i * DT;
  return T.refine[0];
})();

// ------------------------------------------------------------ geometry that follows from the masses
// bath level from the liquid volume in the hearth profile (tabulated)
const LV = [];
{
  let v = 0;
  const dy = 0.002;
  for (let y = 0; y < 3; y += dy) {
    LV.push([v, y]);
    v += Math.PI * hearthR(y + dy / 2) ** 2 * dy;
  }
}
export const levelForVolume = (vol) => {
  let lo = 0;
  let hi = LV.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (LV[m][0] < vol) lo = m;
    else hi = m;
  }
  const [v0, y0] = LV[lo];
  const [v1, y1] = LV[hi];
  return y0 + ((vol - v0) / (v1 - v0 || 1)) * (y1 - y0);
};
export const bathLevelAt = (tm) => levelForVolume(liquidAt(tm) / F.rho);
/** foamy slag thickness over the bath, m: it rises when carbon and oxygen go in once the scrap is gone */
export const foamAt = (tm) => {
  const t = wrapHeat(tm);
  return 0.08 + 0.5 * ss(T_FLAT - 0.5, T_FLAT + 1.5, t) * (1 - ss(T.refine[1], T.refine[1] + 0.8, t));
};
// scrap pile heights: loose scrap ~0.9 t/m3 fills the shell above the bath
const SCRAP_RHO = 0.9;
export const pileTopAt = (tm) => {
  const s = scrapAt(tm);
  if (s < 0.05) return bathLevelAt(tm);
  const r = 3.05;
  return Math.min(F.shellTop + 0.8, bathLevelAt(tm) + s / SCRAP_RHO / (Math.PI * r * r));
};

// ------------------------------------------------------------ the moving machinery
/** roof swing angle (degrees): 0 closed over the shell, 72 swung clear for charging */
export const roofSwingAt = (tm) => {
  const t = wrapHeat(tm);
  return 72 * (ss(...T.swing1, t) - ss(...T.close1, t) + ss(...T.swing2, t) - ss(...T.close2, t));
};
/** roof lift (m): it rises 0.45 m off the shell before swinging */
export const roofLiftAt = (tm) => {
  const t = wrapHeat(tm);
  const up = (a, b) => ss(a - 0.25, a, t) - ss(b, b + 0.25, t);
  return 0.45 * (up(T.swing1[0], T.close1[1]) + up(T.swing2[0], T.close2[1]));
};
/** furnace tilt (degrees, + toward the tap side) */
export const tiltAt = (tm) => {
  const t = wrapHeat(tm);
  return F.tilt * (ss(...T.tiltUp, t) - ss(...T.tiltBack, t));
};
const RAISED = F.shellTop + 0.9; // tip clears the shell
/** electrode tip height above the hearth bottom (in the furnace frame) */
export const tipAt = (tm) => {
  const t = wrapHeat(tm);
  const bath = bathLevelAt(t);
  const arc = arcLenAt(t);
  // what the arc strikes: the bath, or the scrap until the electrodes have bored through
  const boreDepth = (b, tEnd) => {
    const top = pileTopAt(b);
    const k = ss(b, tEnd, t);
    return top + (bath + 0.15 - top) * k;
  };
  let surf = bath + foamAt(t) * 0.0;
  if (t >= T.bore1[0] && t < T.raise2[0]) surf = Math.max(bath, boreDepth(T.bore1[0], T.bore1[0] + 6));
  else if (t >= T.bore2[0] && t < T.refine[0]) surf = Math.max(bath, boreDepth(T.bore2[0], T.bore2[0] + 5));
  const working = surf + arc;
  // down onto the work after the roof closes, up before it opens, up for the tap
  const downK = (a) => ss(a, a + 0.35, t);
  let k = 0;
  if (t >= T.lower1[0] && t < T.raise2[1]) k = downK(T.lower1[0]) * (1 - ss(...T.raise2, t));
  else if (t >= T.lower2[0] && t < T.raise3[1]) k = downK(T.lower2[0]) * (1 - ss(...T.raise3, t));
  return RAISED + (Math.min(RAISED, working) - RAISED) * k;
};
export const TIP_RAISED = RAISED;
/** the scrap basket over the shell: 0 away, 1 over the furnace; open 0..1 */
export const basketAt = (tm) => {
  const t = wrapHeat(tm);
  const leg = (b, d) => {
    const pos = ss(b[0], b[0] + 0.7, t) * (1 - ss(b[1] - 0.6, b[1], t));
    const open = ss(d[0] - 0.1, d[0] + 0.15, t) * (1 - ss(b[1] - 0.6, b[1] - 0.3, t));
    return {pos, open, which: b === T.basket1 ? 1 : 2};
  };
  if (t >= T.basket1[0] - 0.01 && t < T.basket1[1]) return leg(T.basket1, T.drop1);
  if (t >= T.basket2[0] - 0.01 && t < T.basket2[1]) return leg(T.basket2, T.drop2);
  return {pos: 0, open: 0, which: 0};
};
/** the tap stream on (0..1) */
export const streamAt = (tm) => {
  const t = wrapHeat(tm);
  return ss(T.pour[0], T.pour[0] + 0.15, t) * (1 - ss(T.pour[1] - 0.2, T.pour[1], t));
};
/** oxygen lance / carbon injection active (0..1) */
export const lanceAt = (tm) => {
  const t = wrapHeat(tm);
  return ss(T_FLAT - 0.5, T_FLAT, t) * (1 - ss(T.refine[1] - 0.3, T.refine[1], t));
};

// ------------------------------------------------------------ the heat in words
// [start minute, words, the part working: basket | arc | bath | tap]
export const PHASES = [
  [0, 'SE LEVANTAN LOS ELECTRODOS Y GIRA LA BÓVEDA', 'roof'],
  [T.basket1[0], 'LA PRIMERA CESTA DESCARGA 75 T DE CHATARRA', 'basket'],
  [T.close1[0], 'SE CIERRA LA BÓVEDA Y BAJAN LOS ELECTRODOS', 'roof'],
  [T.bore1[0], 'PERFORACIÓN · LOS ARCOS ABREN POZOS EN LA CHATARRA', 'arc'],
  [T.melt1[0], 'FUSIÓN · 82 MW, LA CHATARRA SE HUNDE EN EL BAÑO', 'arc'],
  [T.raise2[0], 'SE ABRE LA BÓVEDA PARA LA SEGUNDA CESTA', 'roof'],
  [T.basket2[0], 'LA SEGUNDA CESTA DESCARGA 58 T', 'basket'],
  [T.close2[0], 'SE CIERRA LA BÓVEDA', 'roof'],
  [T.bore2[0], 'PERFORACIÓN DE LA SEGUNDA CESTA', 'arc'],
  [T.melt2[0], 'FUSIÓN DE LA SEGUNDA CESTA', 'arc'],
  [T_FLAT, 'BAÑO PLANO · ESCORIA ESPUMOSA Y OXÍGENO, SUBE LA TEMPERATURA', 'bath'],
  [T.raise3[0], 'CORTE DE CORRIENTE · SUBEN LOS ELECTRODOS', 'roof'],
  [T.tiltUp[0], 'EL HORNO BASCULA 13° HACIA LA PIQUERA', 'tap'],
  [T.pour[0], 'SANGRADO · 120 T DE ACERO A LA CUCHARA', 'tap'],
  [T.tiltBack[0], 'VUELVE A PLANO · QUEDAN 15 T DE PIE LÍQUIDO', 'tap'],
  [T.prep[0], 'SE RELLENA LA PIQUERA · LISTO PARA LA SIGUIENTE', 'roof'],
];
export const phaseFull = (tm) => {
  const t = wrapHeat(tm);
  return PHASES.filter(([b]) => b <= t).pop();
};

// The math of a single-needle lockstitch machine (industrial class, horizontal full-rotary hook), in metres and
// radians. One input: the main-shaft angle th (0 = needle bar at top dead centre, increasing as the handwheel turns
// toward the operator). Every pose, chart and readout on the page comes from these functions.
//
// Frame: x along the arm (the needle at x = 0, the handwheel at +x), y up (the throat plate top at y = 0), z toward the
// operator. The fabric feeds away from the operator (-z).
export const MM = 0.001;
export const S = {
  stroke: 30.7 * MM, // needle bar stroke (industrial lockstitch spec)
  crankR: 15.35 * MM, // half the stroke
  link: 42 * MM, // needle bar connecting link
  crankY: 0.205, // main shaft height
  tipLow: -14 * MM, // needle tip at bottom dead centre (below the plate)
  eyeUp: 2.2 * MM, // the needle eye above its tip
  loopLift: 2.4 * MM, // the needle rises this far from the bottom before the hook takes the loop
  hookR: 11.5 * MM, // radius of the hook point's circle
  hookY: -7.5 * MM, // hook point height
  stitch: 3.0 * MM, // stitch length
  dogLift: 1.0 * MM, // feed dog teeth above the plate at the top of their ellipse
  fabric: 1.6 * MM, // fabric thickness
  ratio: 2, // hook turns per stitch
};
const TAU = Math.PI * 2;
export const wrap2pi = (a) => ((a % TAU) + TAU) % TAU;

// ------------------------------------------------------------ needle bar: slider-crank hanging below the shaft
export const crankPin = (th) => ({y: S.crankY + S.crankR * Math.cos(th), z: S.crankR * Math.sin(th)});
const barJoint = (th) => {
  const p = crankPin(th);
  return p.y - Math.sqrt(S.link * S.link - p.z * p.z);
};
const J_BDC = barJoint(Math.PI);
export const BAR_LEN = J_BDC - S.tipLow; // from the link joint down to the needle tip
/** needle tip height */
export const needleY = (th) => barJoint(th) - BAR_LEN;
export const barJointY = barJoint;
export const NEEDLE_TOP = needleY(0);

// ------------------------------------------------------------ take-up lever: the coupler of a four-bar on the crank pin
// The lever's hub rides on the crank pin; a rocker link from a fixed pivot F holds a point B on it; the eye sticks out
// of the head front beyond the pin.
export const TU = {F: {y: S.crankY + 0.035, z: -0.025}, c: 0.036, d: 0.026, eye: 0.050, bend: 0.32};
export const takeupB = (th) => {
  const p = crankPin(th);
  const f = TU.F;
  const dy = f.y - p.y;
  const dz = f.z - p.z;
  const D = Math.hypot(dy, dz);
  const a = (TU.c * TU.c - TU.d * TU.d + D * D) / (2 * D);
  const h = Math.sqrt(Math.max(0, TU.c * TU.c - a * a));
  const my = p.y + (a * dy) / D;
  const mz = p.z + (a * dz) / D;
  // the branch above the pin-pivot line
  return {y: my + (h * dz) / D, z: mz - (h * dy) / D};
};
/** the take-up lever's eye (y, z) and the lever angle */
export const takeupEye = (th) => {
  const p = crankPin(th);
  const b = takeupB(th);
  let uy = (p.y - b.y) / TU.c;
  let uz = (p.z - b.z) / TU.c;
  const c = Math.cos(TU.bend);
  const s = Math.sin(TU.bend);
  [uy, uz] = [uy * c + uz * s, -uy * s + uz * c];
  return {y: p.y + uy * TU.eye, z: p.z + uz * TU.eye, ang: Math.atan2(uy, uz)};
};

// ------------------------------------------------------------ the timing, solved from the needle
const solve = (f, a, b) => {
  for (let i = 0; i < 60; i++) {
    const m = (a + b) / 2;
    if (f(a) * f(m) <= 0) b = m;
    else a = m;
  }
  return (a + b) / 2;
};
/** the hook takes the loop when the needle has risen loopLift from the bottom */
export const TH_CATCH = solve((th) => needleY(th) - (S.tipLow + S.loopLift), Math.PI, 1.5 * Math.PI);
/** the needle tip enters and leaves the fabric top */
export const TH_IN = solve((th) => needleY(th) - S.fabric, 0, Math.PI);
export const TH_OUT = TAU - TH_IN;
/** the hook point's angle (about +y, 0 = at the needle); it turns twice per stitch */
export const hookAngle = (th) => S.ratio * (th - TH_CATCH);
/** the loop slips off the bobbin case after the hook point has carried it this far */
export const LOOP_OFF = 1.45 * Math.PI;
export const TH_RELEASE = TH_CATCH + LOOP_OFF / S.ratio;

// ------------------------------------------------------------ feed dog: lift and push from two eccentrics, 1:1
// Its teeth trace an ellipse, up through the plate only while the needle is out of the cloth, centred on top dead centre.
const DOG_BASE = -0.85 * MM;
const DOG_AMP = S.dogLift - DOG_BASE;
export const dogY = (th) => DOG_BASE + DOG_AMP * Math.cos(th);
export const DOG_HALF = Math.acos(-DOG_BASE / DOG_AMP); // above the plate for |th| < DOG_HALF
const PUSH = S.stitch / (2 * Math.sin(DOG_HALF));
export const dogZ = (th) => -PUSH * Math.sin(th);
/** feed this stitch has moved so far (0..stitch), by the dogs while they hold the cloth */
const feedIn = (th) => {
  const a = ((wrap2pi(th + Math.PI)) - Math.PI); // -pi..pi around top dead centre
  if (a <= -DOG_HALF) return 0;
  if (a >= DOG_HALF) return S.stitch;
  return (Math.sin(a) + Math.sin(DOG_HALF)) * PUSH;
};
/** total feed (m) at total shaft angle TH (radians since the start) */
export const feedTotal = (TH) => {
  const n = Math.floor((TH + Math.PI) / TAU);
  return n * S.stitch + feedIn(TH);
};

// ------------------------------------------------------------ the stitch cycle in words
// [start angle, words, the part working: needle | hook | takeup | dogs]
export const PHASES = [
  [0, 'EL TIRAHILOS APRIETA LA PUNTADA', 'takeup'],
  [0.18, 'LOS DIENTES ARRASTRAN LA TELA', 'dogs'], // start fixed to TH_SET below
  [DOG_HALF, 'LA AGUJA BAJA Y ATRAVIESA LA TELA', 'needle'],
  [Math.PI - 0.25, 'PUNTO MUERTO INFERIOR', 'needle'],
  [TH_CATCH - 0.2, 'LA AGUJA SUBE · SE FORMA EL LAZO', 'needle'],
  [TH_CATCH, 'EL GARFIO ATRAPA EL LAZO', 'hook'],
  [TH_CATCH + 0.35, 'EL LAZO RODEA LA CAJA DE BOBINA', 'hook'],
  [TH_OUT, 'LA AGUJA SALE · EL LAZO SIGUE EN EL GARFIO', 'hook'],
  [TH_RELEASE, 'EL LAZO SE SUELTA · EL TIRAHILOS SUBE', 'takeup'],
];
export const phaseFull = (th) => {
  const a = wrap2pi(th);
  return PHASES.filter(([b]) => b <= a).pop();
};
export const phaseAt = (th) => {
  const a = wrap2pi(th);
  return PHASES.filter(([b]) => b <= a).pop()[1];
};
/** the loop's state at angle th: 0 none, caught 0..1 around the case, then tightening 0..1 */
export const loopAt = (th) => {
  const a = wrap2pi(th);
  if (a >= TH_CATCH && a < TH_RELEASE) return {caught: (a - TH_CATCH) / (TH_RELEASE - TH_CATCH), tight: 0};
  const r = wrap2pi(a - TH_RELEASE);
  const span = wrap2pi(TH_SET - TH_RELEASE) || 1;
  if (r < span) return {caught: 1, tight: r / span};
  return {caught: 0, tight: 1};
};
// the take-up eye's highest point sets the stitch
let best = 0;
let TH_SET_ = 0;
for (let i = 0; i < 3600; i++) {
  const th = (i / 3600) * TAU;
  const y = takeupEye(th).y;
  if (i === 0 || y > best) {
    best = y;
    TH_SET_ = th;
  }
}
export const TH_SET = TH_SET_;
PHASES[1][0] = TH_SET;

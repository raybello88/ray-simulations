// V6 kinematics, after the Nissan VR30DDTT: a 60° V, bore 86 mm, stroke 86 mm (2 997 cm³), compression 10.3:1.
// A 60° V6 can only fire every 120° if each cylinder has its own crank pin: the pins of a pair are split, so every
// cylinder gets its own phase (PIN_PHASE), worked out from the firing order 1-2-3-4-5-6 and its bank's angle.
// The piston of every cylinder comes from the exact slider-crank; valve lift over the 720° cycle; a chamber pressure
// model scaled by the manifold pressure the turbos give it. Engine space is millimetres: crank axis on z (front = +z),
// y up. No three.js in here.
export const E = {bore: 86, r: 43, rod: 144, comp: 27, deck: 216, cr: 10.3, pairZ: [116, 0, -116], split: 12, vee: 60};
export const STROKE = 2 * E.r;
export const DISP = 6 * (Math.PI / 4) * E.bore * E.bore * STROKE; // mm³
const s = Math.sin((E.vee / 2) * (Math.PI / 180));
const c = Math.cos((E.vee / 2) * (Math.PI / 180));
// bank frames in the XY plane: b along the cylinder axis, p outward across the bank
export const BANK = {
  L: {b: [s, c], p: [c, -s], ang: E.vee / 2},
  R: {b: [-s, c], p: [-c, -s], ang: -E.vee / 2},
};
const mod = (a, m) => ((a % m) + m) % m;
export const FIRE = {1: 0, 2: 120, 3: 240, 4: 360, 5: 480, 6: 600};
export const ORDER = [1, 2, 3, 4, 5, 6];
// cylinders 1..6: odd on the L bank (+x), even on R; 1 at the front. Each has its own pin.
export const CYL = [1, 2, 3, 4, 5, 6].map((n) => {
  const odd = n % 2 === 1;
  const pair = Math.floor((n - 1) / 2);
  return {c: n, bank: odd ? 'L' : 'R', pair, z: E.pairZ[pair] + (odd ? E.split : -E.split)};
});
// pin angle clockwise from +y seen from the front, at crank angle 0: firing TDC when th = FIRE (mod 360)
export const PIN_PHASE = CYL.map((cy) => mod(BANK[cy.bank].ang - FIRE[cy.c], 360));

export const pinXY = (i, th) => {
  const a = ((th + PIN_PHASE[i]) * Math.PI) / 180;
  return [E.r * Math.sin(a), E.r * Math.cos(a)];
};
/** cylinder index i (0-based): the piston pin's distance along the bank axis, the crank pin, the pin point */
export const piston = (i, th) => {
  const B = BANK[CYL[i].bank];
  const P = pinXY(i, th);
  const pb = P[0] * B.b[0] + P[1] * B.b[1];
  const pp = P[0] * B.p[0] + P[1] * B.p[1];
  const sp = pb + Math.sqrt(E.rod * E.rod - pp * pp);
  return {s: sp, P, pin: [sp * B.b[0], sp * B.b[1]]};
};
export const S_TDC = E.r + E.rod;
/** four-stroke phase of cylinder n in degrees after its firing TDC: 0-180 power, 180-360 exhaust, 360-540 intake, 540-720 compression */
export const psi = (n, th) => mod(th - FIRE[n], 720);
export const STROKES = ['EXPLOSIÓN', 'ESCAPE', 'ADMISIÓN', 'COMPRESIÓN'];
export const strokeOf = (ps) => STROKES[Math.floor(mod(ps, 720) / 180)];

// valves: lift 0..1 as a smooth bump between opening and closing (degrees after firing TDC)
export const VALVE = {ex: [140, 380], in: [340, 580], lift: 9.5};
const bump = (ps, [a, b]) => {
  const x = mod(ps - a, 720) / (b - a);
  return x >= 0 && x <= 1 ? Math.sin(Math.PI * x) ** 2 : 0;
};
export const liftEx = (ps) => bump(ps, VALVE.ex);
export const liftIn = (ps) => bump(ps, VALVE.in);
export const pistonFrac = (ps) => {
  const a = (ps * Math.PI) / 180;
  const sp = E.r * Math.cos(a) + Math.sqrt(E.rod * E.rod - (E.r * Math.sin(a)) ** 2);
  return (S_TDC - sp) / STROKE;
};
/** cylinder volume in units of the clearance volume (1 at TDC, cr at BDC) */
export const volume = (ps) => 1 + (E.cr - 1) * pistonFrac(ps);
/** chamber pressure in bar for a manifold pressure map (bar, absolute): the charge comes in at map, is compressed
 *  polytropically, burns just after TDC (the burn scales with the charge), expands, and leaves near exhaust back-pressure */
export const pressure = (ps, map = 1) => {
  ps = mod(ps, 720);
  const V = volume(ps);
  const p0 = map * 0.95;
  if (ps >= 360 && ps < 540) return p0;
  if (ps >= 180 && ps < 360) return 1.2 + 0.4 * map * Math.max(0, 1 - (ps - 180) / 40);
  if (ps >= 540) return Math.max(p0, p0 * Math.pow(E.cr / V, 1.32));
  const comp = p0 * Math.pow(E.cr / V, 1.32);
  const burn = 54 * p0 * Math.pow(1 / V, 1.28);
  const k = Math.min(1, ps / 10);
  return Math.max(1.2, comp + (burn - comp) * (k * k * (3 - 2 * k)));
};
/** the charge colour key: 0 air & fuel, 1 compressed, 2 combustion, 3 exhaust */
export const chargeOf = (ps) => {
  ps = mod(ps, 720);
  if (ps < 60) return 2;
  if (ps < 360) return 3;
  if (ps < 540) return 0;
  return 1;
};

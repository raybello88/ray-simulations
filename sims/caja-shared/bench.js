// The bench, built from code in metres. x runs along the shafts (motor on the left, brake on the right), y up, z toward
// the viewer. The gearbox origin is the input gear's left face; the main axis sits at AXY over the base plate.
// Gears are true involute spur gears (module 3, 20°) cut from their tooth counts in caja.js, and every pair is phased
// so the teeth mesh as they turn. update(s) poses everything from the sim state.
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {G, ratio, SEL} from './caja.js';

const V3 = THREE.Vector3;
const TAU = Math.PI * 2;
export const AXY = 0.2; // main axis height
export const CSY = AXY - G.a; // countershaft
const B = G.b;
// x of each part's centre
export const X = {
  inp: 0.009,
  s34: 0.038,
  g3: 0.067,
  g2: 0.095,
  s12: 0.124,
  g1: 0.153,
  wallL: -0.016,
  wallR: 0.179,
  clutch: -0.134,
  motor: -0.33,
  brake: 0.306,
  block: 0.245,
};
export const TRAVEL = 0.009; // sleeve stroke each way
const RAIL = {12: {y: 0.268, z: -0.016}, 34: {y: 0.268, z: 0.016}};
export const LEVER = new V3(0.085, 0.305, 0);
export const COL = {
  steel: '#aab2b9',
  steelD: '#7d868e',
  shaft: '#c3c8cc',
  brass: '#c29a55',
  housing: '#8a9bab',
  motor: '#4d6a82',
  base: '#5b636b',
  friction: '#7b5f45',
  accent: '#e3562a',
  cut: '#d9c9b0',
  rubber: '#2b2a2c',
};

// ---------------------------------------------------------------- geometry helpers
const lathe = (prof, seg = 56) => {
  const g = new THREE.LatheGeometry(prof.map(([r, x]) => new THREE.Vector2(r, x)), seg);
  g.rotateZ(-Math.PI / 2); // lathe axis y → x
  return g;
};
const tubeX = (r0, r1, x0, x1, seg = 56) => lathe([[r0, x0], [r1, x0], [r1, x1], [r0, x1], [r0, x0]], seg);
const rodX = (r, x0, x1, seg = 40) => lathe([[0, x0], [r, x0], [r, x1], [0, x1]], seg);

// an involute spur gear's outline, tooth 0 centred on angle 0
function gearShape(z, m, hole, dedK = 1.25) {
  const pa = (20 * Math.PI) / 180;
  const rp = (m * z) / 2;
  const rb = rp * Math.cos(pa);
  const ra = rp + m;
  const rf = rp - dedK * m;
  const inv = (a) => Math.tan(a) - a;
  const half = (r) => Math.PI / (2 * z) + inv(pa) - inv(Math.acos(rb / Math.max(r, rb)));
  const r0 = Math.max(rf, rb);
  const N = 7;
  const rs = [];
  if (rb > rf) rs.push(rf);
  for (let i = 0; i <= N; i++) rs.push(r0 + ((ra - r0) * i) / N);
  const sh = new THREE.Shape();
  const P = (r, a, first) => (first ? sh.moveTo(r * Math.cos(a), r * Math.sin(a)) : sh.lineTo(r * Math.cos(a), r * Math.sin(a)));
  const hrf = half(rf);
  for (let i = 0; i < z; i++) {
    const c = (i * TAU) / z;
    rs.forEach((r, j) => P(r, c - half(r), i === 0 && j === 0));
    for (let j = rs.length - 1; j >= 0; j--) P(rs[j], c + half(rs[j]));
    // root land to the next tooth
    const a0 = c + hrf;
    const a1 = c + TAU / z - hrf;
    for (let k = 1; k < 3; k++) P(rf, a0 + ((a1 - a0) * k) / 3);
  }
  if (hole) {
    const p = new THREE.Path();
    p.absarc(0, 0, hole, 0, TAU, true);
    sh.holes.push(p);
  }
  return sh;
}
// extruded along x, centred on x = 0
function extrudeX(shape, w, bevel = 0.0004) {
  const g = new THREE.ExtrudeGeometry(shape, {depth: w - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 20});
  g.translate(0, 0, -(w - 2 * bevel) / 2);
  g.rotateY(Math.PI / 2);
  return g;
}
const gearGeo = (z, w = B, hole = 0.011) => extrudeX(gearShape(z, G.m, hole), w);
// a mesh rotated about x puts its shape angle a at world angle a − π/2 + θ in the (y, z) plane (y + iz).
// rot(ψ) gives the rotation that brings tooth 0 to world angle ψ.
const rot = (psi) => psi + Math.PI / 2;
// world angle of the line from the main axis down to the countershaft
const DOWN = Math.PI;
const ACC = new THREE.Color('#e3562a');
// phase of a driven gear so that it meshes with its driver: driver tooth at α ↔ driven gap at α + π
const meshPhase = (alpha, zA, zB) => alpha + Math.PI + Math.PI / zB + (alpha * zA) / zB;

export function buildBench() {
  const root = new THREE.Group();
  const cutPlane = new THREE.Plane(new V3(0, 0, -1), 10);
  const clip = [cutPlane];
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({color, roughness: 0.5, metalness: 0.5, envMapIntensity: 0.55, ...o});
  const M = {
    steel: std(COL.steel, {roughness: 0.42, metalness: 0.75}),
    steelD: std(COL.steelD, {roughness: 0.5, metalness: 0.7}),
    shaft: std(COL.shaft, {roughness: 0.3, metalness: 0.85}),
    brass: std(COL.brass, {roughness: 0.45, metalness: 0.75}),
    rubber: std(COL.rubber, {roughness: 0.8, metalness: 0}),
    friction: std(COL.friction, {roughness: 0.9, metalness: 0}),
    motor: std(COL.motor, {roughness: 0.55, metalness: 0.3}),
    motorClip: std(COL.motor, {roughness: 0.55, metalness: 0.3, clippingPlanes: clip}),
    base: std(COL.base, {roughness: 0.6, metalness: 0.4}),
    dark: std('#34383d', {roughness: 0.55, metalness: 0.4}),
    white: new THREE.MeshBasicMaterial({color: '#f4efe6'}),
    housing: std(COL.housing, {roughness: 0.62, metalness: 0.25, clippingPlanes: clip}),
    glass: new THREE.MeshStandardMaterial({color: '#e9f1f6', roughness: 0.1, metalness: 0, transparent: true, opacity: 0.13, depthWrite: false, envMapIntensity: 1.1, side: THREE.DoubleSide}),
    cut: new THREE.MeshBasicMaterial({color: COL.cut, side: THREE.BackSide, clippingPlanes: clip}),
    edge: new THREE.LineBasicMaterial({color: '#4f5e6c', transparent: true, opacity: 0.45}),
  };
  // the working path glows: one material per part that can carry torque, faded in and out by update()
  const hot = (base) => {
    const m = base.clone();
    m.emissive = new THREE.Color(COL.accent);
    m.emissiveIntensity = 0;
    m.userData.k = 0;
    m.userData.base = base.color.clone();
    return m;
  };
  const cuts = [];
  const add = (geo, mat, parent = root, {cast = true, cut = false} = {}) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = cast;
    m.receiveShadow = true;
    parent.add(m);
    if (cut) {
      const b = new THREE.Mesh(geo, M.cut);
      b.renderOrder = -1;
      b.visible = false;
      parent.add(b);
      cuts.push(b);
    }
    return m;
  };

  // ---------------------------------------------------------------- base plate and feet
  add(new RoundedBoxGeometry(1.0, 0.02, 0.34, 2, 0.004), M.base).position.set(-0.07, 0.01, 0);
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.2, 0.0015, 0.01), M.white, root, {cast: false}).position.set(-0.07 + sx * 0.36, 0.0205, 0.15);

  // ---------------------------------------------------------------- motor: TEFC 1 HP, frame 56
  const motor = new THREE.Group();
  motor.position.set(0, AXY, 0);
  root.add(motor);
  const mx0 = -0.47;
  const mx1 = -0.215;
  add(rodX(0.072, mx0 + 0.03, mx1 - 0.02, 64), M.motor, motor);
  // axial cooling fins
  {
    const fin = new THREE.BoxGeometry(mx1 - mx0 - 0.07, 0.012, 0.003);
    const n = 28;
    const inst = new THREE.InstancedMesh(fin, M.motor, n);
    const o = new THREE.Object3D();
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      o.position.set((mx0 + mx1) / 2 + 0.005, Math.cos(a) * 0.077, Math.sin(a) * 0.077);
      o.rotation.set(a, 0, 0);
      o.updateMatrix();
      inst.setMatrixAt(i, o.matrix);
    }
    inst.castShadow = true;
    inst.receiveShadow = true;
    motor.add(inst);
  }
  // end shields, fan cover with its grille, shaft
  add(lathe([[0, mx1 - 0.022], [0.08, mx1 - 0.022], [0.08, mx1 - 0.012], [0.06, mx1], [0.03, mx1 + 0.004], [0, mx1 + 0.004]]), M.motor, motor);
  add(lathe([[0, mx0 + 0.034], [0.08, mx0 + 0.034], [0.08, mx0 + 0.04], [0.082, mx0 + 0.04], [0.082, mx0 + 0.005], [0.07, mx0], [0, mx0]]), M.dark, motor);
  for (let i = 0; i < 4; i++) {
    const r = add(new THREE.TorusGeometry(0.018 + i * 0.016, 0.0018, 6, 40), M.steelD, motor);
    r.rotation.y = Math.PI / 2;
    r.position.x = mx0 - 0.001;
  }
  const mShaft = add(rodX(0.012, mx1, X.clutch - 0.014), M.shaft, motor);
  // terminal box, feet, lifting eye
  add(new RoundedBoxGeometry(0.07, 0.04, 0.07, 2, 0.006), M.motor, motor).position.set(-0.3, 0.085, 0);
  add(new RoundedBoxGeometry(0.03, 0.008, 0.03, 2, 0.002), M.dark, motor).position.set(-0.3, 0.108, 0.0);
  for (const fx of [-0.4, -0.27])
    for (const fz of [-1, 1]) {
      const f = add(new THREE.BoxGeometry(0.03, AXY - 0.02 - 0.05, 0.02), M.motor, motor);
      f.position.set(fx, -(AXY - 0.02 + 0.05) / 2 + 0.0, fz * 0.06);
    }
  for (const fz of [-1, 1]) add(new THREE.BoxGeometry(0.17, 0.008, 0.05), M.motor, motor).position.set(-0.335, 0.024 - AXY, fz * 0.06);

  // ---------------------------------------------------------------- clutch: flywheel, disc, pressure plate, bell housing
  const clutch = new THREE.Group();
  clutch.position.set(X.clutch, AXY, 0);
  root.add(clutch);
  const fly = new THREE.Group();
  clutch.add(fly);
  add(lathe([[0.012, -0.022], [0.077, -0.022], [0.078, -0.019], [0.078, -0.004], [0.072, -0.004], [0.072, -0.002], [0.035, -0.002], [0.035, -0.014], [0.012, -0.014]], 72), M.steelD, fly);
  // starter ring gear on the flywheel's rim: its teeth show the motor turning
  add(extrudeX(gearShape(90, 0.0018, 0.074, 1.0), 0.008), M.steelD, fly).position.x = -0.017;
  const discG = new THREE.Group();
  clutch.add(discG);
  const discMat = hot(M.friction);
  add(tubeX(0.03, 0.07, -0.0015, 0.0015, 72), discMat, discG);
  add(tubeX(0.012, 0.03, -0.004, 0.004), M.steel, discG);
  for (let i = 0; i < 6; i++) {
    const sp = add(new THREE.CylinderGeometry(0.0035, 0.0035, 0.008, 12), M.steelD, discG);
    const a = (i / 6) * TAU;
    sp.rotation.z = Math.PI / 2;
    sp.position.set(0, Math.cos(a) * 0.022, Math.sin(a) * 0.022);
  }
  const plate = new THREE.Group();
  clutch.add(plate);
  add(tubeX(0.034, 0.072, 0.0015, 0.0085, 72), M.steel, plate);
  // diaphragm spring fingers
  {
    const n = 18;
    const fg = new THREE.BoxGeometry(0.0018, 0.026, 0.006);
    const inst = new THREE.InstancedMesh(fg, M.steelD, n);
    const o = new THREE.Object3D();
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      o.position.set(0.012, Math.cos(a) * 0.036, Math.sin(a) * 0.036);
      o.rotation.set(a, 0, 0.35);
      o.updateMatrix();
      inst.setMatrixAt(i, o.matrix);
    }
    inst.castShadow = true;
    plate.add(inst);
  }
  add(lathe([[0.03, 0.002], [0.078, 0.002], [0.078, 0.016], [0.046, 0.022], [0.03, 0.022]], 72), M.steelD, plate);
  const relBearing = add(tubeX(0.012, 0.02, 0, 0.012), M.dark, clutch);
  relBearing.position.x = 0.03;
  // bell housing: a shell from the motor flange to the gearbox's left wall
  const bellProf = [[0.088, -0.082], [0.1, -0.082], [0.1, -0.03], [0.092, 0.04], [0.062, X.wallL - X.clutch - 0.004], [0.056, X.wallL - X.clutch - 0.004], [0.086, 0.04], [0.094, -0.03], [0.094, -0.076], [0.088, -0.076]];
  const bell = add(lathe(bellProf, 72), M.housing, clutch, {cut: true});

  // ---------------------------------------------------------------- shafts
  const box = new THREE.Group();
  box.position.y = AXY;
  root.add(box);
  const input = new THREE.Group();
  box.add(input);
  add(rodX(0.011, X.clutch - 0.004, X.inp + B / 2 + 0.006), M.shaft, input);
  const inGearMat = hot(M.steel);
  const inGear = add(gearGeo(G.zIn), inGearMat, input);
  inGear.position.x = X.inp;
  // dog ring on the input gear's right face (4th)
  const dogGeo = extrudeX(gearShape(30, 0.0016, 0.012, 1.0), 0.0055);
  const dog4 = add(dogGeo, inGearMat, input);
  dog4.position.x = X.inp + B / 2 + 0.0028;
  add(lathe([[0.012, X.inp + B / 2 + 0.0055], [0.0175, X.inp + B / 2 + 0.0055], [0.0145, X.inp + B / 2 + 0.0085], [0.012, X.inp + B / 2 + 0.0085]]), M.steelD, input);

  const main = new THREE.Group();
  box.add(main);
  add(rodX(0.0105, X.inp + B / 2 + 0.008, X.brake + 0.02), M.shaft, main);
  // output stripe so the shaft's turning shows
  add(new THREE.BoxGeometry(0.06, 0.0012, 0.004), M.white, main, {cast: false}).position.set(X.block + 0.03, 0.0106, 0);
  const hubMat = {12: hot(M.steel), 34: hot(M.steel)};
  const sleeveG = {};
  const sleeves = {};
  for (const k of ['12', '34']) {
    const x = X[`s${k}`];
    // hub, splined to the main shaft
    const hub = add(tubeX(0.0105, 0.025, x - 0.009, x + 0.009, 48), hubMat[k], main);
    void hub;
    // sliding sleeve with its fork groove; internal splines shown as a fine dog ring at both ends
    const g = new THREE.Group();
    g.position.x = x;
    main.add(g);
    add(lathe([[0.025, -0.011], [0.035, -0.011], [0.035, -0.004], [0.031, -0.004], [0.031, 0.004], [0.035, 0.004], [0.035, 0.011], [0.025, 0.011], [0.025, -0.011]], 64), hubMat[k], g);
    sleeveG[k] = g;
    sleeves[k] = g;
  }
  // blocker (baulk) rings: brass cones that synchronise before the sleeve passes
  const blockers = {};
  const blockerMat = {};
  for (const [name, x] of [['4', X.s34 - 0.0125], ['3', X.s34 + 0.0125], ['2', X.s12 - 0.0125], ['1', X.s12 + 0.0125]]) {
    const m = hot(M.brass);
    blockerMat[name] = m;
    const sgn = name === '4' || name === '2' ? -1 : 1;
    const g = new THREE.Group();
    g.position.x = x;
    box.add(g);
    add(lathe([[0.017, -0.0018], [0.0215, -0.0018], [0.0215, 0.0018], [0.017, 0.0018], [0.017, -0.0018]], 48), m, g);
    // its own small dog teeth, the same pitch as the sleeve's
    add(extrudeX(gearShape(30, 0.0016, 0.02, 1.0), 0.0024), m, g).position.x = -sgn * 0.0006;
    blockers[name] = g;
  }

  // free gears on the main shaft and the countershaft cluster
  const freeGears = {};
  const freeMat = {};
  const csMat = {c: hot(M.steel)};
  const cs = new THREE.Group();
  cs.position.y = -G.a;
  box.add(cs);
  add(rodX(0.011, X.wallL - 0.004, X.wallR + 0.004), M.shaft, cs);
  const csGears = {};
  const csConst = add(gearGeo(G.zCs, B, 0.011), csMat.c, cs);
  csConst.position.x = X.inp;
  for (const g of [1, 2, 3]) {
    const [zc, zm] = G.pairs[g];
    const x = X[`g${g}`];
    freeMat[g] = hot(M.steel);
    csMat[g] = hot(M.steel);
    const fg = new THREE.Group();
    fg.position.x = x;
    main.add(fg);
    add(gearGeo(zm, B, 0.0125), freeMat[g], fg);
    // dog ring toward its synchroniser
    const toward = g === 3 ? -1 : g === 2 ? 1 : -1;
    add(dogGeo, freeMat[g], fg).position.x = toward * (B / 2 + 0.0028);
    // needle bearing race
    add(tubeX(0.0106, 0.0124, -B / 2 - 0.001, B / 2 + 0.001, 32), M.steelD, fg);
    freeGears[g] = fg;
    // countershaft gear, keyed to the cluster
    const c = add(gearGeo(zc, B, 0.011), csMat[g], cs);
    c.position.x = x;
    csGears[g] = c;
  }
  // countershaft spacer collars between the gears
  for (const [a, b] of [[X.inp + B / 2, X.g3 - B / 2], [X.g3 + B / 2, X.g2 - B / 2], [X.g2 + B / 2, X.g1 - B / 2]]) add(tubeX(0.011, 0.016, a, b, 32), M.steelD, cs);

  // ---------------------------------------------------------------- bearings in the walls
  for (const [x, y] of [[X.wallL, 0], [X.wallR, 0], [X.wallL, -G.a], [X.wallR, -G.a]]) {
    add(tubeX(0.0108, 0.021, x - 0.0065, x + 0.0065, 40), M.steelD, box).position.y = y;
  }

  // ---------------------------------------------------------------- shift rails, forks, lever
  const rails = {};
  for (const k of ['12', '34']) {
    const g = new THREE.Group();
    box.add(g);
    const {y, z} = RAIL[k];
    const rail = add(rodX(0.0055, X.wallL - 0.002, X.wallR + 0.002, 24), M.shaft, g);
    rail.position.set(0, y - AXY, z);
    // fork: a half ring in the sleeve's groove and a boss on the rail
    const fx = X[`s${k}`];
    const arc = add(new THREE.TorusGeometry(0.033, 0.0032, 8, 40, Math.PI * 1.1), M.steelD, g);
    arc.rotation.set(0, Math.PI / 2, Math.PI / 2 - Math.PI * 0.55);
    arc.rotation.order = 'YXZ';
    arc.position.set(fx, 0, 0);
    // arms: from the arc's top up to the boss on the rail
    const stem = add(new THREE.BoxGeometry(0.006, y - AXY - 0.033 + 0.004, 0.012), M.steelD, g);
    stem.position.set(fx, (y - AXY + 0.033) / 2, z * 0.6);
    add(new THREE.CylinderGeometry(0.009, 0.009, 0.018, 20).rotateZ(Math.PI / 2), M.steelD, g).position.set(fx, y - AXY, z);
    // detent notches shown as three rings on the rail's end
    rails[k] = g;
  }
  // lever: ball pivot in the top cover, stick, knob with the shift pattern
  const lever = new THREE.Group();
  lever.position.copy(LEVER);
  root.add(lever);
  add(new THREE.SphereGeometry(0.012, 24, 16), M.steelD, lever);
  const stick = new THREE.Group();
  lever.add(stick);
  add(new THREE.CylinderGeometry(0.0055, 0.007, 0.15, 20), M.shaft, stick).position.y = 0.075;
  add(new THREE.SphereGeometry(0.019, 28, 20), M.dark, stick).position.y = 0.158;
  // the finger below the pivot that picks a rail
  add(new THREE.CylinderGeometry(0.004, 0.004, 0.03, 12), M.shaft, stick).position.y = -0.02;
  // rubber boot
  add(new THREE.CylinderGeometry(0.012, 0.026, 0.03, 24, 1, true), M.rubber, lever).position.y = 0.012;

  // ---------------------------------------------------------------- housing: six walls so the section shows their thickness
  const hx0 = X.wallL - 0.007;
  const hx1 = X.wallR + 0.007;
  const hy0 = CSY - 0.062;
  const hy1 = 0.298;
  const hz = 0.075;
  const T = 0.009;
  const housing = new THREE.Group();
  root.add(housing);
  const walls = [];
  const wall = (w, h, d, x, y, z, keep = false) => {
    const m = add(new RoundedBoxGeometry(w, h, d, 2, 0.002), M.housing, housing, {cut: true});
    m.position.set(x, y, z);
    if (!keep) walls.push(m);
    return m;
  };
  const cx = (hx0 + hx1) / 2;
  const cy = (hy0 + hy1) / 2;
  wall(hx1 - hx0, T, 2 * hz, cx, hy0 + T / 2, 0);
  wall(hx1 - hx0, T, 2 * hz, cx, hy1 - T / 2, 0);
  wall(hx1 - hx0, hy1 - hy0 - 2 * T, T, cx, cy, -hz + T / 2);
  wall(hx1 - hx0, hy1 - hy0 - 2 * T, T, cx, cy, hz - T / 2);
  wall(0.014, hy1 - hy0 - 2 * T, 2 * hz - 2 * T, X.wallL, cy, 0);
  wall(0.014, hy1 - hy0 - 2 * T, 2 * hz - 2 * T, X.wallR, cy, 0);
  // lever tower and feet
  wall(0.06, 0.012, 0.06, LEVER.x, hy1 + 0.006, 0, true);
  for (const fx of [hx0 + 0.02, hx1 - 0.02]) wall(0.03, hy0 - 0.02, 0.12, fx, (hy0 + 0.02) / 2, 0, true);
  const glassBox = add(new RoundedBoxGeometry(hx1 - hx0, hy1 - hy0, 2 * hz, 3, 0.006), M.glass, root, {cast: false});
  glassBox.position.set(cx, cy, 0);
  glassBox.renderOrder = 5;
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(hx1 - hx0, hy1 - hy0, 2 * hz)), M.edge);
  edges.position.copy(glassBox.position);
  root.add(edges);

  // ---------------------------------------------------------------- output: pillow block, brake disc and caliper
  add(new RoundedBoxGeometry(0.05, AXY - 0.02, 0.07, 2, 0.004), M.dark).position.set(X.block, (AXY + 0.02) / 2 - 0.01, 0);
  add(tubeX(0.0105, 0.028, X.block - 0.022, X.block + 0.022), M.dark).position.y = AXY;
  const disc = new THREE.Group();
  disc.position.set(X.brake, AXY, 0);
  root.add(disc);
  {
    const sh = new THREE.Shape();
    sh.absarc(0, 0, 0.1, 0, TAU, false);
    const hole = new THREE.Path();
    hole.absarc(0, 0, 0.0105, 0, TAU, true);
    sh.holes.push(hole);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      const p = new THREE.Path();
      p.absarc(Math.cos(a) * 0.075, Math.sin(a) * 0.075, 0.0045, 0, TAU, true);
      sh.holes.push(p);
    }
    add(extrudeX(sh, 0.012, 0.0006), M.steel, disc);
    add(tubeX(0.0105, 0.03, -0.016, 0.006, 40), M.steelD, disc);
    add(new THREE.BoxGeometry(0.0125, 0.024, 0.006), M.white, disc, {cast: false}).position.set(0, 0.055, 0);
  }
  // caliper at 12 o'clock, on a post from the base
  const cal = new THREE.Group();
  cal.position.set(X.brake, AXY + 0.088, 0);
  root.add(cal);
  // two cheeks either side of the disc and a bridge over its rim
  for (const s of [-1, 1]) add(new RoundedBoxGeometry(0.012, 0.03, 0.05, 2, 0.003), M.dark, cal).position.set(s * 0.0185, 0.004, 0);
  add(new RoundedBoxGeometry(0.049, 0.01, 0.05, 2, 0.003), M.dark, cal).position.set(0, 0.022, 0);
  const padMat = hot(M.friction);
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.0055, 0.022, 0.04), padMat, cal).position.set(s * 0.0092, -0.002, 0);
  add(new THREE.BoxGeometry(0.03, 0.01, 0.02), M.base, cal).position.set(0.035, 0.022, 0);
  add(new THREE.BoxGeometry(0.012, AXY + 0.088 + 0.022 - 0.02, 0.02), M.base).position.set(X.brake + 0.05, (AXY + 0.088 + 0.022 + 0.02) / 2, 0);

  // ---------------------------------------------------------------- update
  const hotAll = [discMat, inGearMat, csMat.c, csMat[1], csMat[2], csMat[3], freeMat[1], freeMat[2], freeMat[3], hubMat[12], hubMat[34], padMat, ...Object.values(blockerMat)];
  const PH = {};
  // phases: the input gear's tooth 0 starts pointing down at the countershaft
  PH.cs = DOWN + Math.PI + Math.PI / G.zCs; // meshPhase(DOWN, …) with the driver's own DOWN taken out
  for (const g of [1, 2, 3]) {
    const [zc, zm] = G.pairs[g];
    // countershaft gear tooth 0 points up at the main gear when the cluster's own angle is 0
    PH[`c${g}`] = 0;
    PH[`m${g}`] = meshPhase(0, zc, zm);
  }
  const csAngleAt = (thi) => -(thi * G.zIn) / G.zCs; // cluster rotation relative to its rest phase
  const fade = (m, on, dt) => {
    m.userData.k += ((on ? 1 : 0) - m.userData.k) * Math.min(1, dt * 7);
    const k = m.userData.k;
    m.color.copy(m.userData.base).lerp(ACC, 0.85 * k);
    m.metalness = 0.75 - 0.4 * k;
    m.emissiveIntensity = 0.12 * k;
  };
  // st: {sim, mode, dt}
  const update = (st) => {
    const s = st.sim;
    const dt = st.dt ?? 0.016;
    // motor, flywheel, clutch
    mShaft.rotation.x = s.thm;
    fly.rotation.x = s.thm;
    plate.rotation.x = s.thm;
    const free = 1 - s.cl;
    plate.position.x = 0.005 * free;
    discG.position.x = 0.0025 * free;
    discG.rotation.x = s.thi;
    relBearing.position.x = 0.03 + 0.004 * free;
    // input shaft and gear: tooth 0 at DOWN at angle 0
    input.rotation.x = 0;
    inGear.rotation.x = rot(DOWN + s.thi);
    dog4.rotation.x = s.thi;
    // countershaft cluster
    const ac = csAngleAt(s.thi);
    csConst.rotation.x = rot(PH.cs + ac);
    for (const g of [1, 2, 3]) {
      const [zc, zm] = G.pairs[g];
      csGears[g].rotation.x = rot(PH[`c${g}`] + ac);
      // the main gear turns -zc/zm times the countershaft, phased to mesh at the top
      freeGears[g].rotation.x = rot(PH[`m${g}`] - (ac * zc) / zm);
    }
    // main shaft, hubs, sleeves
    for (const k of ['12', '34']) {
      sleeveG[k].position.x = X[`s${k}`] + s.u[k] * TRAVEL;
      sleeveG[k].rotation.x = s.tho;
      rails[k].position.x = s.u[k] * TRAVEL;
    }
    main.rotation.x = s.tho;
    // free gears ride on the main shaft group, which turns with tho: take that out again
    for (const g of [1, 2, 3]) freeGears[g].rotation.x -= s.tho;
    // blocker rings turn with their gear; they ride against the cone while the sleeve pushes
    for (const n of ['1', '2', '3', '4']) {
      const g = +n;
      const r = g === 4 ? 1 : ratio(g);
      blockers[n].rotation.x = s.thi / r;
      const [rail, sg] = SEL[g];
      const push = Math.max(0, s.u[rail] * sg);
      blockers[n].position.x = X[`s${rail}`] + sg * (0.0125 + Math.min(push, 0.5) * 0.0016);
    }
    disc.rotation.x = s.tho;
    // lever: gate across (z tilt), fore/aft (x tilt) from the sleeve on the selected rail
    const rail = s.lx < 0 ? '12' : '34';
    stick.rotation.set(s.u[rail] * 0.32, 0, -s.lx * 0.2);
    // the path that carries torque
    const carry = s.cl > 0.05 && s.on;
    const g = s.gear;
    const syncG = s.phase === 'sync' ? s.sel : 0;
    fade(discMat, carry && (g || s.cl < 0.99), dt);
    fade(inGearMat, carry && g, dt);
    fade(csMat.c, carry && g && g !== 4, dt);
    for (const k of [1, 2, 3]) {
      fade(csMat[k], carry && g === k, dt);
      fade(freeMat[k], carry && g === k, dt);
    }
    fade(hubMat[12], carry && (g === 1 || g === 2), dt);
    fade(hubMat[34], carry && (g === 3 || g === 4), dt);
    for (const n of ['1', '2', '3', '4']) fade(blockerMat[n], syncG === +n, dt);
    fade(padMat, st.Tb > 0.3 && s.wo > 0.5, dt);
    // display modes
    const section = st.mode === 'section';
    const glass = st.mode === 'glass';
    cutPlane.constant = section ? 0 : 10;
    for (const c of cuts) c.visible = section;
    for (const w of walls) w.visible = !glass;
    bell.visible = !glass;
    glassBox.visible = glass;
    edges.visible = glass;
    M.cut.needsUpdate = false;
  };

  // anchors for the callouts, in world space
  const anchors = (s) => ({
    motor: new V3(-0.34, AXY + 0.08, 0.05),
    clutch: new V3(X.clutch, AXY + 0.06, 0.06),
    disc: new V3(X.clutch, AXY - 0.05, 0.05),
    fly: new V3(X.clutch - 0.018, AXY + 0.07, 0.03),
    plate: new V3(X.clutch + 0.008, AXY + 0.07, 0.03),
    inGear: new V3(X.inp, AXY + 0.02, 0.025),
    counter: new V3(X.g2, CSY - 0.02, 0.03),
    s34: new V3(X.s34 + s.u[34] * TRAVEL, AXY + 0.02, 0.03),
    s12: new V3(X.s12 + s.u[12] * TRAVEL, AXY + 0.02, 0.03),
    g1: new V3(X.g1, AXY - 0.03, 0.04),
    g2: new V3(X.g2, AXY + 0.035, 0.025),
    g3: new V3(X.g3, AXY + 0.03, 0.02),
    blocker: new V3(X[`s${s.lx < 0 ? '12' : '34'}`] + 0.0125, AXY + 0.022, 0.012),
    fork: new V3(X[`s${s.lx < 0 ? '12' : '34'}`] + s.u[s.lx < 0 ? 12 : 34] * TRAVEL, AXY + 0.05, 0.01),
    rail: new V3(X.g2, RAIL[34].y, RAIL[34].z),
    lever: new V3(LEVER.x, LEVER.y + 0.15, 0),
    box: new V3(X.g1, hy1 - 0.02, hz),
    brake: new V3(X.brake, AXY + 0.11, 0.02),
    output: new V3(X.block + 0.04, AXY + 0.01, 0.01),
  });
  return {root, update, anchors, M};
}

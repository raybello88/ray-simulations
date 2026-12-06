// The bench, built from code in metres: a WEG W01 NEMA 56 motor on a riser, a jaw coupling, the clutch (bench flywheel,
// Ø190 disc, pressure plate, release bearing and fork) in the SC63B's bell housing, the three-piece aluminium case
// (bell, main case, rear extension with the selector turret), and a disc brake on the output flange. A lever stand
// drives the turret through two cables (select and shift), as in the N200.
// x runs along the shafts (motor on the left), y up, z toward the viewer. x = 0 is the middle of the input gear.
// Gears are involute, helical where the SC63B is helical (twisted by tan β per unit width), every pair phased to mesh.
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {G, GATE, helix, mt, ratio, SEL} from './caja.js';

const V3 = THREE.Vector3;
const TAU = Math.PI * 2;
export const AXY = 0.2; // main axis height over the bench
export const CSY = AXY - G.a;
// x of each part's centre (m)
export const X = {
  inp: 0,
  s34: 0.031,
  g3: 0.061,
  g2: 0.089,
  s12: 0.12,
  g1: 0.152,
  plate: 0.1775, // centre plate
  g5: 0.208,
  s5: 0.237,
  wallF: -0.0185,
  clutch: -0.12,
  adapter: -0.1685,
  coupling: -0.205,
  motorFace: -0.2526,
  flange: 0.405,
  block: 0.47,
  brake: 0.535,
};
export const FACE = {c: 0.02, 1: 0.02, 2: 0.018, 3: 0.018, 5: 0.016, rev: 0.01, idler: 0.01};
export const TRAVEL = 0.0085;
export const IDLER = {x0: 0.106, x1: 0.128};
// the idler's axis: 57.5 mm from the main axis and 40 mm from the countershaft, on the near side (z > 0)
const RI = (G.rev.ring + G.rev.idler) * G.rev.m * 0.5;
const RC = (G.rev.cs + G.rev.idler) * G.rev.m * 0.5;
const IDY = (RC * RC - RI * RI - G.a * G.a) / (2 * G.a); // y relative to the main axis
export const IDP = {y: IDY, z: Math.sqrt(RI * RI - IDY * IDY)};
const RAIL = {12: {y: 0.064, z: -0.022}, 34: {y: 0.064, z: 0}, '5R': {y: 0.064, z: 0.022}};
export const TURRET = new V3(0.235, AXY + 0.1, 0);
export const STAND = new V3(0.3, 0.02, -0.19);
export const COL = {
  steel: '#aab2b9',
  steelD: '#7d868e',
  shaft: '#c3c8cc',
  brass: '#c29a55',
  alu: '#b7bcc0',
  motor: '#2b2d30', // Munsell N1, matte black
  base: '#5b636b',
  friction: '#7b5f45',
  accent: '#e3562a',
  cut: '#d9c9b0',
  rubber: '#2b2a2c',
  cable: '#1f2124',
};

// ---------------------------------------------------------------- geometry helpers
const lathe = (prof, seg = 56) => {
  const g = new THREE.LatheGeometry(prof.map(([r, x]) => new THREE.Vector2(r, x)), seg);
  g.rotateZ(-Math.PI / 2);
  return g;
};
const tubeX = (r0, r1, x0, x1, seg = 56) => lathe([[r0, x0], [r1, x0], [r1, x1], [r0, x1], [r0, x0]], seg);
const rodX = (r, x0, x1, seg = 40) => lathe([[0, x0], [r, x0], [r, x1], [0, x1]], seg);

// an involute gear's outline (transverse module m), tooth 0 centred on angle 0
function gearShape(z, m, hole, dedK = 1.25) {
  const pa = (20 * Math.PI) / 180;
  const rp = (m * z) / 2;
  const rb = rp * Math.cos(pa);
  const ra = rp + m;
  const rf = rp - dedK * m;
  const inv = (a) => Math.tan(a) - a;
  const half = (r) => Math.PI / (2 * z) + inv(pa) - inv(Math.acos(rb / Math.max(r, rb)));
  const r0 = Math.max(rf, rb);
  const N = 6;
  const rs = [];
  if (rb > rf) rs.push(rf);
  for (let i = 0; i <= N; i++) rs.push(r0 + ((ra - r0) * i) / N);
  const pts = [];
  const hrf = half(rf);
  for (let i = 0; i < z; i++) {
    const c = (i * TAU) / z;
    for (const r of rs) pts.push([r, c - Math.max(0.002, half(r))]);
    for (let j = rs.length - 1; j >= 0; j--) pts.push([rs[j], c + Math.max(0.002, half(rs[j]))]);
    const a0 = c + hrf;
    const a1 = c + TAU / z - hrf;
    for (let k = 1; k < 3; k++) pts.push([rf, a0 + ((a1 - a0) * k) / 3]);
  }
  const sh = new THREE.Shape(pts.map(([r, a]) => new THREE.Vector2(r * Math.cos(a), r * Math.sin(a))));
  if (hole) {
    const p = new THREE.Path();
    p.absarc(0, 0, hole, 0, TAU, true);
    sh.holes.push(p);
  }
  return sh;
}
// a shape swept along x over width w, centred on x = 0, twisted by `twist` radians from one face to the other.
// Shape (u, v) lands at (y, z) = (v, −u) before the twist, the same frame bench rotations assume.
function sweepX(shape, w, twist = 0, layers = 0) {
  const nL = layers || (Math.abs(twist) > 1e-4 ? 8 : 1);
  const {shape: outer, holes} = shape.extractPoints(12);
  if (THREE.ShapeUtils.isClockWise(outer)) outer.reverse();
  for (const h of holes) if (!THREE.ShapeUtils.isClockWise(h)) h.reverse();
  const pos = [];
  const put = (u, v, x) => {
    const a = (x / w) * twist;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const uu = u * c - v * s;
    const vv = u * s + v * c;
    pos.push(x, vv, -uu);
  };
  // caps
  const tris = THREE.ShapeUtils.triangulateShape(outer, holes);
  const all = outer.concat(...holes);
  for (const [face, sgn] of [[-w / 2, -1], [w / 2, 1]])
    for (const t of tris) {
      const ids = sgn > 0 ? t : [t[0], t[2], t[1]];
      for (const id of ids) put(all[id].x, all[id].y, face);
    }
  // walls
  const wall = (loop, flip) => {
    const n = loop.length;
    for (let l = 0; l < nL; l++) {
      const x0 = -w / 2 + (w * l) / nL;
      const x1 = -w / 2 + (w * (l + 1)) / nL;
      for (let i = 0; i < n; i++) {
        const p = loop[i];
        const q = loop[(i + 1) % n];
        const quad = flip ? [[q, x0], [p, x0], [p, x1], [q, x0], [p, x1], [q, x1]] : [[p, x0], [q, x0], [q, x1], [p, x0], [q, x1], [p, x1]];
        for (const [pt, x] of quad) put(pt.x, pt.y, x);
      }
    }
  };
  wall(outer, false);
  for (const h of holes) wall(h, false);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}
// world angle of tooth 0 → mesh rotation about x
const rot = (psi) => psi + Math.PI / 2;
// driven gear's tooth-0 angle, meshing at direction alpha (from driver to driven) with a driver whose tooth 0 is at psiA
const meshB = (psiA, alpha, zA, zB) => alpha + Math.PI + Math.PI / zB - (psiA - alpha) * (zA / zB);
const ACC = new THREE.Color(COL.accent);

export function buildBench() {
  const root = new THREE.Group();
  const cutPlane = new THREE.Plane(new V3(0, 0, -1), 10);
  const clip = [cutPlane];
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({color, roughness: 0.5, metalness: 0.5, envMapIntensity: 0.55, ...o});
  const M = {
    steel: std(COL.steel, {roughness: 0.45, metalness: 0.75}),
    steelD: std(COL.steelD, {roughness: 0.5, metalness: 0.7}),
    shaft: std(COL.shaft, {roughness: 0.35, metalness: 0.85}),
    brass: std(COL.brass, {roughness: 0.45, metalness: 0.75}),
    rubber: std(COL.rubber, {roughness: 0.8, metalness: 0}),
    friction: std(COL.friction, {roughness: 0.9, metalness: 0}),
    motor: std(COL.motor, {roughness: 0.7, metalness: 0.2}),
    base: std(COL.base, {roughness: 0.6, metalness: 0.4}),
    dark: std('#34383d', {roughness: 0.55, metalness: 0.4}),
    yellow: std('#d9a521', {roughness: 0.6, metalness: 0.1}),
    cable: std(COL.cable, {roughness: 0.7, metalness: 0.1}),
    white: new THREE.MeshBasicMaterial({color: '#f4efe6'}),
    alu: std(COL.alu, {roughness: 0.55, metalness: 0.45, clippingPlanes: clip}),
    glass: new THREE.MeshStandardMaterial({color: '#e9f1f6', roughness: 0.1, metalness: 0, transparent: true, opacity: 0.12, depthWrite: false, envMapIntensity: 1.1, side: THREE.DoubleSide}),
    cut: new THREE.MeshBasicMaterial({color: COL.cut, side: THREE.BackSide, clippingPlanes: clip}),
    edge: new THREE.LineBasicMaterial({color: '#5d6870', transparent: true, opacity: 0.45}),
  };
  const hot = (base) => {
    const m = base.clone();
    m.emissive = new THREE.Color(COL.accent);
    m.emissiveIntensity = 0;
    m.userData.k = 0;
    m.userData.base = base.color.clone();
    m.userData.metal = base.metalness;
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
  // a helical gear of a pair (z of this gear, z1/z2 of the pair), hand +1 on the main axis, −1 on the countershaft
  const helGeo = (z, z1, z2, w, hand, hole) => {
    const m = mt(z1, z2);
    const rp = (m * z) / 2;
    return sweepX(gearShape(z, m, hole), w, (hand * w * Math.tan(helix(z1, z2))) / rp);
  };
  const spurGeo = (z, m, w, hole, dedK) => sweepX(gearShape(z, m, hole, dedK), w);

  // ---------------------------------------------------------------- base
  add(new RoundedBoxGeometry(1.16, 0.02, 0.46, 2, 0.004), M.base).position.set(0.05, 0.01, 0);
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.26, 0.0015, 0.012), M.white, root, {cast: false}).position.set(0.05 + sx * 0.4, 0.0205, 0.215);

  // ---------------------------------------------------------------- motor: WEG W01, NEMA 56, ODP, rolled steel, black
  const motor = new THREE.Group();
  motor.position.set(0, AXY, 0);
  root.add(motor);
  const mx1 = X.motorFace;
  const mx0 = mx1 - 0.245;
  const R = 0.084; // Ø168 shell
  add(tubeX(0.0, R, mx0 + 0.03, mx1 - 0.03, 64), M.motor, motor);
  // end shields with their ventilation openings (ODP), bolts, a nameplate
  for (const [x0, x1, s] of [[mx1 - 0.032, mx1, 1], [mx0, mx0 + 0.032, -1]]) {
    add(lathe([[0, s > 0 ? x1 : x0], [0.03, s > 0 ? x1 : x0], [0.07, s > 0 ? x1 - 0.006 : x0 + 0.006], [R - 0.002, s > 0 ? x0 + 0.004 : x1 - 0.004], [R, s > 0 ? x0 : x1], [0, s > 0 ? x0 : x1]], 64), M.motor, motor);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + 0.2;
      const v = add(new THREE.BoxGeometry(0.004, 0.016, 0.03), M.dark, motor, {cast: false});
      v.position.set(s > 0 ? x1 - 0.01 : x0 + 0.01, Math.cos(a) * 0.055, Math.sin(a) * 0.055);
      v.rotation.x = a;
    }
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + Math.PI / 4;
      const b = add(new THREE.CylinderGeometry(0.003, 0.003, 0.3 * (mx1 - mx0), 8).rotateZ(Math.PI / 2), M.steelD, motor);
      b.position.set(s > 0 ? x0 + 0.002 : x1 - 0.002, Math.cos(a) * 0.079, Math.sin(a) * 0.079);
      b.scale.x = 0.12;
    }
  }
  add(new THREE.BoxGeometry(0.06, 0.035, 0.002), M.white, motor, {cast: false}).position.set((mx0 + mx1) / 2, 0.02, R + 0.001);
  // capacitor housing on top (start capacitor of the single-phase motor) and the terminal box beside it
  add(new THREE.CylinderGeometry(0.02, 0.02, 0.09, 24).rotateZ(Math.PI / 2), M.motor, motor).position.set((mx0 + mx1) / 2 - 0.02, R + 0.016, 0);
  add(new RoundedBoxGeometry(0.06, 0.035, 0.05, 2, 0.004), M.motor, motor).position.set((mx0 + mx1) / 2 + 0.06, R + 0.008, 0.02);
  // shaft: 5/8" × 1-7/8" (NEMA 56)
  const mShaft = add(rodX(0.0079, mx1, mx1 + 0.0476), M.shaft, motor);
  // NEMA 56 rigid base: D = 3.5" to the axis, 2E = 4-7/8", 2F = 3"
  const D56 = 0.0889;
  for (const sz of [-1, 1]) {
    add(new THREE.BoxGeometry(0.11, 0.005, 0.03), M.motor, motor).position.set((mx0 + mx1) / 2, -D56 + 0.0025, sz * 0.062);
    const leg = add(new THREE.BoxGeometry(0.08, D56 - R + 0.025, 0.006), M.motor, motor);
    leg.position.set((mx0 + mx1) / 2, -D56 + (D56 - R + 0.025) / 2, sz * 0.055);
  }
  // riser under the feet: from the bench to D below the axis
  add(new RoundedBoxGeometry(0.2, AXY - D56 - 0.02, 0.17, 2, 0.004), M.base).position.set((mx0 + mx1) / 2, 0.02 + (AXY - D56 - 0.02) / 2, 0);

  // ---------------------------------------------------------------- jaw coupling and the flywheel stub in the adapter
  const coup = new THREE.Group();
  coup.position.set(X.coupling, AXY, 0);
  root.add(coup);
  add(rodX(0.022, -0.026, -0.006, 40), M.steelD, coup);
  add(rodX(0.022, 0.006, 0.026, 40), M.steelD, coup);
  add(rodX(0.024, -0.006, 0.006, 6), M.yellow, coup); // spider
  const stub = add(rodX(0.0125, X.coupling + 0.02, X.clutch - 0.03), M.shaft);
  stub.position.y = AXY;
  // adapter plate closing the bell, with its bearing, on a stand
  add(new RoundedBoxGeometry(0.012, 0.3, 0.3, 2, 0.004), M.base).position.set(X.adapter, AXY, 0);
  add(tubeX(0.0125, 0.032, X.adapter - 0.014, X.adapter + 0.006), M.dark).position.y = AXY;
  add(new THREE.BoxGeometry(0.06, AXY - 0.15 - 0.02, 0.24), M.base).position.set(X.adapter - 0.024, 0.02 + (AXY - 0.15 - 0.02) / 2, 0);

  // ---------------------------------------------------------------- clutch: flywheel Ø240, disc Ø190/132, pressure plate Ø211
  const clutch = new THREE.Group();
  clutch.position.set(X.clutch, AXY, 0);
  root.add(clutch);
  const fly = new THREE.Group();
  clutch.add(fly);
  add(lathe([[0.0125, -0.03], [0.116, -0.03], [0.12, -0.027], [0.12, -0.008], [0.1, -0.008], [0.1, -0.004], [0.04, -0.004], [0.04, -0.02], [0.0125, -0.02]], 80), M.steelD, fly);
  add(sweepX(gearShape(110, 0.0021, 0.114, 1.0), 0.01), M.steelD, fly).position.x = -0.022;
  const discG = new THREE.Group();
  clutch.add(discG);
  const discMat = hot(M.friction);
  add(tubeX(0.066, 0.095, -0.0018, 0.0018, 80), discMat, discG);
  add(tubeX(0.012, 0.066, -0.0008, 0.0008, 60), M.steel, discG);
  add(tubeX(0.0095, 0.028, -0.006, 0.008), M.steel, discG);
  for (let i = 0; i < 6; i++) {
    const sp = add(new THREE.CylinderGeometry(0.005, 0.005, 0.01, 12), M.steelD, discG);
    const a = (i / 6) * TAU;
    sp.rotation.z = Math.PI / 2;
    sp.position.set(0, Math.cos(a) * 0.042, Math.sin(a) * 0.042);
  }
  const plate = new THREE.Group();
  clutch.add(plate);
  add(tubeX(0.066, 0.098, 0.0018, 0.012, 80), M.steel, plate);
  {
    const n = 18;
    const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.002, 0.04, 0.009), M.steelD, n);
    const o = new THREE.Object3D();
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      o.position.set(0.018, Math.cos(a) * 0.045, Math.sin(a) * 0.045);
      o.rotation.set(a, 0, 0.3);
      o.updateMatrix();
      inst.setMatrixAt(i, o.matrix);
    }
    inst.castShadow = true;
    plate.add(inst);
  }
  add(lathe([[0.066, 0.003], [0.1055, 0.003], [0.1055, 0.022], [0.075, 0.03], [0.066, 0.03]], 80), M.steelD, plate);
  // release bearing on the input shaft's guide tube, its fork through the bell, the cable arm outside
  const relBearing = add(tubeX(0.0125, 0.028, 0, 0.016), M.dark, clutch);
  add(tubeX(0.0125, 0.017, 0.035, 0.1), M.alu, clutch);
  const forkG = new THREE.Group();
  forkG.position.set(0.06, 0, 0.0);
  clutch.add(forkG);
  add(new THREE.BoxGeometry(0.008, 0.012, 0.16), M.steelD, forkG).position.set(0, -0.03, -0.04);
  add(new THREE.BoxGeometry(0.008, 0.05, 0.01), M.steelD, forkG).position.set(-0.012, -0.012, 0.0);
  const forkArm = add(new THREE.BoxGeometry(0.012, 0.06, 0.012), M.steelD, forkG);
  forkArm.position.set(0, -0.06, -0.125);

  // ---------------------------------------------------------------- input shaft and the constant-mesh gear
  const box = new THREE.Group();
  box.position.y = AXY;
  root.add(box);
  const input = new THREE.Group();
  box.add(input);
  add(rodX(0.0095, X.clutch - 0.01, X.wallF - 0.006, 40), M.shaft, input);
  add(rodX(0.0125, X.wallF - 0.006, X.inp + FACE.c / 2 + 0.006), M.shaft, input);
  const inGearMat = hot(M.steel);
  const cK = [G.zIn, G.zCs];
  const inGear = add(helGeo(G.zIn, ...cK, FACE.c, 1, 0.0125), inGearMat, input);
  // 4th: dog ring and cone on the input gear's rear face
  const dogGeo = spurGeo(30, 0.0016, 0.0055, 0.0125, 1.0);
  const dog4 = add(dogGeo, inGearMat, input);
  dog4.position.x = X.inp + FACE.c / 2 + 0.00275;

  // ---------------------------------------------------------------- main shaft: hubs, sleeves, free gears
  const main = new THREE.Group();
  box.add(main);
  add(rodX(0.0125, X.inp + FACE.c / 2 + 0.007, X.plate + 0.01), M.shaft, main);
  add(rodX(0.011, X.plate + 0.01, X.flange), M.shaft, main);
  const hubMat = {12: hot(M.steel), 34: hot(M.steel), 5: hot(M.steel)};
  const sleeveG = {};
  const sleeveSpec = {12: {x: X.s12, r0: 0.025, r1: 0.032}, 34: {x: X.s34, r0: 0.025, r1: 0.033}, 5: {x: X.s5, r0: 0.0185, r1: 0.027}};
  for (const k of ['12', '34', '5']) {
    const {x, r0, r1} = sleeveSpec[k];
    add(tubeX(k === '5' ? 0.011 : 0.0125, r0, x - 0.0095, x + 0.0095, 48), hubMat[k], main);
    const g = new THREE.Group();
    g.position.x = x;
    main.add(g);
    if (k === '12') {
      // the 1-2 sleeve: groove at the front, the 29-tooth spur ring for reverse at the back
      add(lathe([[r0, -0.013], [r1, -0.013], [r1, -0.009], [r1 - 0.004, -0.009], [r1 - 0.004, -0.002], [r1, -0.002], [r1, 0.003], [r0, 0.003], [r0, -0.013]], 64), hubMat[k], g);
      add(spurGeo(G.rev.ring, G.rev.m, 0.01, r0), hubMat[k], g).position.x = 0.008;
    } else add(lathe([[r0, -0.012], [r1, -0.012], [r1, -0.004], [r1 - 0.004, -0.004], [r1 - 0.004, 0.004], [r1, 0.004], [r1, 0.012], [r0, 0.012], [r0, -0.012]], 64), hubMat[k], g);
    sleeveG[k] = g;
  }
  const blockers = {};
  const blockerMat = {};
  const BLK = {4: [X.s34, -1], 3: [X.s34, 1], 2: [X.s12, -1], 1: [X.s12, 1], 5: [X.s5, -1]};
  for (const [n, [sx, sg]] of Object.entries(BLK)) {
    const small = n === '5';
    const m = hot(M.brass);
    blockerMat[n] = m;
    const g = new THREE.Group();
    g.position.x = sx + sg * (small ? 0.0135 : 0.0138);
    box.add(g);
    add(lathe(small ? [[0.0145, -0.0016], [0.019, -0.0016], [0.019, 0.0016], [0.0145, 0.0016], [0.0145, -0.0016]] : [[0.0175, -0.0017], [0.0225, -0.0017], [0.0225, 0.0017], [0.0175, 0.0017], [0.0175, -0.0017]], 48), m, g);
    add(small ? spurGeo(24, 0.0013, 0.0022, 0.016, 1.0) : spurGeo(30, 0.0016, 0.0022, 0.02, 1.0), m, g).position.x = -sg * 0.0005;
    blockers[n] = g;
  }

  const csMat = {c: hot(M.steel), rev: hot(M.steel)};
  const cs = new THREE.Group();
  cs.position.y = -G.a;
  box.add(cs);
  add(rodX(0.013, X.wallF - 0.004, X.g5 + FACE[5] / 2 + 0.006), M.shaft, cs);
  const csConst = add(helGeo(G.zCs, ...cK, FACE.c, -1, 0.013), csMat.c, cs);
  csConst.position.x = X.inp;
  const freeGears = {};
  const freeMat = {};
  const csGears = {};
  const DOG_SIDE = {1: -1, 2: 1, 3: -1, 5: 1};
  for (const g of [1, 2, 3, 5]) {
    const [zc, zm] = G.pairs[g];
    const x = X[`g${g}`];
    const w = FACE[g];
    freeMat[g] = hot(M.steel);
    csMat[g] = hot(M.steel);
    const fg = new THREE.Group();
    fg.position.x = x;
    main.add(fg);
    add(helGeo(zm, zc, zm, w, 1, g === 5 ? 0.0115 : 0.0135), freeMat[g], fg);
    const d = add(g === 5 ? spurGeo(24, 0.0013, 0.0055, 0.0115, 1.0) : dogGeo, freeMat[g], fg);
    d.position.x = DOG_SIDE[g] * (w / 2 + 0.00275);
    freeGears[g] = fg;
    const c = add(helGeo(zc, zc, zm, w, -1, 0.013), csMat[g], cs);
    c.position.x = x;
    csGears[g] = c;
  }
  // the countershaft's straight-cut reverse gear, in line with the 1-2 sleeve's ring
  const csRev = add(spurGeo(G.rev.cs, G.rev.m, FACE.rev, 0.013), csMat.rev, cs);
  csRev.position.x = X.s12 + 0.008;
  for (const [a, b] of [[X.inp + FACE.c / 2, X.g3 - FACE[3] / 2], [X.g3 + FACE[3] / 2, X.g2 - FACE[2] / 2], [X.g2 + FACE[2] / 2, csRev.position.x - FACE.rev / 2], [csRev.position.x + FACE.rev / 2, X.g1 - FACE[1] / 2]])
    add(tubeX(0.013, 0.0155, a, b, 32), M.steelD, cs);

  // reverse idler: a straight spur gear sliding on a short pin in the case's side wall
  const idler = new THREE.Group();
  idler.position.set(IDLER.x0, IDP.y, IDP.z);
  box.add(idler);
  const idlerMat = hot(M.steel);
  const idlerGear = add(spurGeo(G.rev.idler, G.rev.m, FACE.idler, 0.008), idlerMat, idler);
  add(lathe([[0.008, -0.005], [0.012, -0.005], [0.012, -0.0075], [0.008, -0.0075]], 32), M.steelD, idler);
  const idPin = add(rodX(0.0078, IDLER.x0 - 0.02, IDLER.x1 + 0.012, 24), M.shaft, box);
  idPin.position.set(0, IDP.y, IDP.z);

  // ---------------------------------------------------------------- bearings
  for (const [x, y, r] of [[X.wallF, 0, 0.0125], [X.plate, 0, 0.0125], [X.wallF, -G.a, 0.013], [X.plate, -G.a, 0.013], [X.flange - 0.03, 0, 0.011]])
    add(tubeX(r, r + 0.012, x - 0.0075, x + 0.0075, 40), M.steelD, box).position.y = y;

  // ---------------------------------------------------------------- shift rails and forks (inside), turret (outside)
  const rails = {};
  const forks = {};
  for (const k of ['12', '34', '5R']) {
    const {y, z} = RAIL[k];
    const g = new THREE.Group();
    box.add(g);
    add(rodX(0.006, X.wallF - 0.004, (k === '5R' ? X.s5 : X.plate) + 0.02, 24), M.shaft, g).position.set(0, y, z);
    rails[k] = g;
  }
  const fork = (k, sx, rr) => {
    const {y, z} = RAIL[k];
    const g = new THREE.Group();
    box.add(g);
    const arc = add(new THREE.TorusGeometry(rr, 0.0032, 8, 40, Math.PI * 1.1), M.steelD, g);
    arc.rotation.set(0, Math.PI / 2, -0.05 * Math.PI);
    arc.position.set(sx, 0, 0);
    const st = add(new THREE.BoxGeometry(0.006, y - rr + 0.004, 0.012), M.steelD, g);
    st.position.set(sx, (y + rr) / 2, z * 0.6);
    add(new THREE.CylinderGeometry(0.0105, 0.0105, 0.02, 20).rotateZ(Math.PI / 2), M.steelD, g).position.set(sx, y, z);
    forks[k] = g;
    return g;
  };
  fork('12', X.s12 - 0.0055, 0.03);
  fork('34', X.s34, 0.031);
  fork('5R', X.s5, 0.025);
  // the reverse shift arm: from the 5-R rail down to the idler's groove
  const revArm = new THREE.Group();
  box.add(revArm);
  {
    const {y, z} = RAIL['5R'];
    const a = new V3(0, y, z);
    const b = new V3(0, IDP.y + 0.013, IDP.z);
    const len = a.distanceTo(b);
    const bar = add(new THREE.BoxGeometry(0.006, len, 0.01), M.steelD, revArm);
    bar.position.set(IDLER.x0 - 0.006, (a.y + b.y) / 2, (a.z + b.z) / 2);
    bar.rotation.x = -Math.atan2(b.z - a.z, a.y - b.y);
    add(new THREE.CylinderGeometry(0.0105, 0.0105, 0.016, 20).rotateZ(Math.PI / 2), M.steelD, revArm).position.set(IDLER.x0 - 0.006, y, z);
  }

  // ---------------------------------------------------------------- case: bell, main case, rear extension (aluminium)
  const caseG = new THREE.Group();
  root.add(caseG);
  const walls = [];
  const shell = (geo, x, y, z, keep = false) => {
    const m = add(geo, M.alu, caseG, {cut: true});
    m.position.set(x, y, z);
    if (!keep) walls.push(m);
    return m;
  };
  // bell: a lathe shell Ø250 inside, from the adapter to the front wall
  const bellProf = [[0.125, X.adapter + 0.006], [0.135, X.adapter + 0.006], [0.135, -0.07], [0.105, X.wallF - 0.006], [0.07, X.wallF - 0.006], [0.07, X.wallF - 0.012], [0.098, X.wallF - 0.012], [0.127, -0.07], [0.127, X.adapter + 0.012], [0.125, X.adapter + 0.012]];
  const bell = add(lathe(bellProf, 80), M.alu, caseG, {cut: true});
  bell.position.y = AXY;
  walls.push(bell);
  // main case: six walls
  const cx0 = X.wallF - 0.0075;
  const cx1 = X.plate + 0.0075;
  const cy0 = -G.a - 0.058;
  const cy1 = 0.082;
  const cz = 0.078;
  const T = 0.008;
  const box6 = (x0, x1, y0, y1, z0) => {
    const xc = (x0 + x1) / 2;
    const yc = (y0 + y1) / 2;
    shell(new RoundedBoxGeometry(x1 - x0, T, 2 * z0, 2, 0.002), xc, AXY + y0 + T / 2, 0);
    shell(new RoundedBoxGeometry(x1 - x0, T, 2 * z0, 2, 0.002), xc, AXY + y1 - T / 2, 0);
    shell(new RoundedBoxGeometry(x1 - x0, y1 - y0 - 2 * T, T, 2, 0.002), xc, AXY + yc, -z0 + T / 2);
    shell(new RoundedBoxGeometry(x1 - x0, y1 - y0 - 2 * T, T, 2, 0.002), xc, AXY + yc, z0 - T / 2);
  };
  box6(cx0, cx1, cy0, cy1, cz);
  shell(new RoundedBoxGeometry(0.015, cy1 - cy0 - 2 * T, 2 * cz - 2 * T, 2, 0.002), X.wallF, AXY + (cy0 + cy1) / 2, 0);
  shell(new RoundedBoxGeometry(0.015, cy1 - cy0 - 2 * T, 2 * cz - 2 * T, 2, 0.002), X.plate, AXY + (cy0 + cy1) / 2, 0);
  // rear extension: a box around the 5th pair, then a taper to the tail seal
  const ex1 = X.s5 + 0.03;
  box6(X.plate + 0.0075, ex1, cy0, cy1 - 0.004, cz - 0.006);
  shell(new RoundedBoxGeometry(0.012, cy1 - cy0 - 0.004 - 2 * T, 2 * (cz - 0.006) - 2 * T, 2, 0.002), ex1 - 0.006, AXY + (cy0 + cy1 - 0.004) / 2, 0);
  const tail = add(lathe([[0.0, ex1 - 0.002], [0.05, ex1 - 0.002], [0.042, X.flange - 0.06], [0.034, X.flange - 0.012], [0.02, X.flange - 0.012], [0.0, X.flange - 0.012]], 56), M.alu, caseG, {cut: true});
  tail.position.y = AXY;
  walls.push(tail);
  // oil drain and fill plugs, mounting feet
  for (const fx of [cx0 + 0.03, ex1 - 0.03]) shell(new RoundedBoxGeometry(0.04, AXY + cy0 - 0.02, 0.14, 2, 0.003), fx, 0.02 + (AXY + cy0 - 0.02) / 2, 0, true);
  // the selector turret on top of the rear: select arm (turns about y) and shift arm (turns about z)
  const turret = new THREE.Group();
  turret.position.copy(TURRET);
  root.add(turret);
  add(new RoundedBoxGeometry(0.06, 0.03, 0.06, 2, 0.006), M.alu, turret).position.y = -0.006;
  const selArm = new THREE.Group();
  selArm.position.set(-0.01, 0.018, 0);
  turret.add(selArm);
  add(new THREE.CylinderGeometry(0.008, 0.008, 0.012, 16), M.steelD, selArm);
  add(new THREE.BoxGeometry(0.008, 0.008, 0.05), M.steelD, selArm).position.set(0, 0.006, -0.025);
  const shArm = new THREE.Group();
  shArm.position.set(0.02, 0.012, -0.03);
  turret.add(shArm);
  add(new THREE.CylinderGeometry(0.008, 0.008, 0.012, 16).rotateX(Math.PI / 2), M.steelD, shArm);
  add(new THREE.BoxGeometry(0.008, 0.05, 0.008), M.steelD, shArm).position.set(0, 0.025, 0.004);

  // ---------------------------------------------------------------- lever stand with its H plate, cables to the turret
  const stand = new THREE.Group();
  stand.position.copy(STAND);
  root.add(stand);
  add(new RoundedBoxGeometry(0.1, 0.012, 0.1, 2, 0.003), M.dark, stand).position.y = 0.006;
  add(new THREE.BoxGeometry(0.03, 0.26, 0.03), M.dark, stand).position.y = 0.14;
  add(new RoundedBoxGeometry(0.09, 0.012, 0.07, 2, 0.003), M.dark, stand).position.y = 0.276;
  const lever = new THREE.Group();
  lever.position.set(0, 0.285, 0);
  stand.add(lever);
  add(new THREE.SphereGeometry(0.012, 24, 16), M.steelD, lever);
  add(new THREE.CylinderGeometry(0.014, 0.03, 0.03, 24, 1, true), M.rubber, lever).position.y = 0.01;
  const stick = new THREE.Group();
  lever.add(stick);
  add(new THREE.CylinderGeometry(0.0055, 0.007, 0.15, 20), M.shaft, stick).position.y = 0.075;
  add(new THREE.SphereGeometry(0.02, 28, 20), M.dark, stick).position.y = 0.158;
  // cables: from the stand's base to the two turret arms, and the clutch cable to the fork arm on the bell
  const cable = (pts) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new V3(...p))), 48, 0.004, 8), M.cable);
  const sb = STAND;
  cable([[sb.x - 0.01, sb.y + 0.24, sb.z + 0.016], [sb.x - 0.04, sb.y + 0.22, sb.z + 0.06], [TURRET.x + 0.05, TURRET.y + 0.06, -0.12], [TURRET.x - 0.01, TURRET.y + 0.03, -0.06]]);
  cable([[sb.x + 0.01, sb.y + 0.24, sb.z + 0.016], [sb.x + 0.02, sb.y + 0.2, sb.z + 0.08], [TURRET.x + 0.07, TURRET.y + 0.05, -0.1], [TURRET.x + 0.022, TURRET.y + 0.04, -0.035]]);
  // clutch lever on the stand's side and its cable to the fork arm
  const clLever = new THREE.Group();
  clLever.position.set(-0.03, 0.2, 0.0);
  stand.add(clLever);
  add(new THREE.BoxGeometry(0.008, 0.008, 0.09), M.steelD, clLever).position.set(0, 0, 0.045);
  add(new THREE.CylinderGeometry(0.009, 0.009, 0.03, 16).rotateX(Math.PI / 2), M.rubber, clLever).position.set(0, 0, 0.09);
  cable([[sb.x - 0.03, sb.y + 0.19, sb.z - 0.01], [sb.x - 0.1, sb.y + 0.1, sb.z - 0.01], [X.clutch + 0.22, AXY - 0.08, -0.2], [X.clutch + 0.06, AXY - 0.06, -0.15]]);

  // ---------------------------------------------------------------- output flange, pillow block, brake
  const outG = new THREE.Group();
  outG.position.set(0, AXY, 0);
  root.add(outG);
  add(lathe([[0.011, X.flange - 0.012], [0.03, X.flange - 0.012], [0.03, X.flange], [0.045, X.flange], [0.045, X.flange + 0.01], [0.011, X.flange + 0.01]], 40), M.steelD, outG);
  add(rodX(0.0125, X.flange + 0.01, X.brake + 0.02), M.shaft, outG);
  add(new THREE.BoxGeometry(0.05, 0.0012, 0.004), M.white, outG, {cast: false}).position.set(X.block + 0.035, 0.0127, 0);
  add(new RoundedBoxGeometry(0.05, AXY - 0.02, 0.08, 2, 0.004), M.dark).position.set(X.block, (AXY + 0.02) / 2 - 0.01, 0);
  add(tubeX(0.0125, 0.03, X.block - 0.022, X.block + 0.022), M.dark).position.y = AXY;
  const disc = new THREE.Group();
  disc.position.set(X.brake, AXY, 0);
  root.add(disc);
  {
    const sh = new THREE.Shape();
    sh.absarc(0, 0, 0.12, 0, TAU, false);
    const hole = new THREE.Path();
    hole.absarc(0, 0, 0.0125, 0, TAU, true);
    sh.holes.push(hole);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      const p = new THREE.Path();
      p.absarc(Math.cos(a) * 0.09, Math.sin(a) * 0.09, 0.005, 0, TAU, true);
      sh.holes.push(p);
    }
    add(sweepX(sh, 0.012), M.steel, disc);
    add(tubeX(0.0125, 0.035, -0.018, 0.006, 40), M.steelD, disc);
    add(new THREE.BoxGeometry(0.0125, 0.028, 0.007), M.white, disc, {cast: false}).position.set(0, 0.065, 0);
  }
  const cal = new THREE.Group();
  cal.position.set(X.brake, AXY + 0.106, 0);
  root.add(cal);
  for (const s of [-1, 1]) add(new RoundedBoxGeometry(0.012, 0.03, 0.05, 2, 0.003), M.dark, cal).position.set(s * 0.0185, 0.004, 0);
  add(new RoundedBoxGeometry(0.049, 0.01, 0.05, 2, 0.003), M.dark, cal).position.set(0, 0.022, 0);
  const padMat = hot(M.friction);
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.0055, 0.022, 0.04), padMat, cal).position.set(s * 0.0092, -0.002, 0);
  add(new THREE.BoxGeometry(0.03, 0.01, 0.02), M.base, cal).position.set(0.035, 0.022, 0);
  add(new THREE.BoxGeometry(0.012, AXY + 0.106 + 0.022 - 0.02, 0.02), M.base).position.set(X.brake + 0.05, (AXY + 0.106 + 0.022 + 0.02) / 2, 0);

  // glass mode: a see-through hull over the case with ink edges
  const glassParts = [];
  {
    const gb = add(new RoundedBoxGeometry(cx1 - cx0, cy1 - cy0, 2 * cz, 3, 0.008), M.glass, root, {cast: false});
    gb.position.set((cx0 + cx1) / 2, AXY + (cy0 + cy1) / 2, 0);
    gb.renderOrder = 5;
    const gr = add(new RoundedBoxGeometry(ex1 - cx1, cy1 - cy0 - 0.004, 2 * cz - 0.012, 3, 0.008), M.glass, root, {cast: false});
    gr.position.set((cx1 + ex1) / 2, AXY + (cy0 + cy1 - 0.004) / 2, 0);
    gr.renderOrder = 5;
    const gt = add(lathe([[0.0, ex1], [0.05, ex1], [0.042, X.flange - 0.06], [0.034, X.flange - 0.012], [0, X.flange - 0.012]], 40), M.glass, root, {cast: false});
    gt.position.y = AXY;
    const gbell = add(lathe([[0.0, X.adapter + 0.006], [0.135, X.adapter + 0.006], [0.135, -0.07], [0.105, X.wallF - 0.006], [0, X.wallF - 0.006]], 64), M.glass, root, {cast: false});
    gbell.position.y = AXY;
    glassParts.push(gb, gr, gt, gbell);
    for (const [w, h, d, p] of [[cx1 - cx0, cy1 - cy0, 2 * cz, gb.position], [ex1 - cx1, cy1 - cy0 - 0.004, 2 * cz - 0.012, gr.position]]) {
      const e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d)), M.edge);
      e.position.copy(p);
      root.add(e);
      glassParts.push(e);
    }
  }

  // ---------------------------------------------------------------- update
  const hotAll = [discMat, inGearMat, csMat.c, csMat.rev, idlerMat, padMat, ...Object.values(csMat), ...Object.values(freeMat), ...Object.values(hubMat), ...Object.values(blockerMat)];
  void hotAll;
  const DOWN = Math.PI;
  const UP = 0;
  // directions in the (y + iz) plane: countershaft → idler, idler → main
  const aCI = Math.atan2(IDP.z, IDP.y + G.a);
  const aIM = Math.atan2(-IDP.z, -IDP.y);
  const fade = (m, on, dt) => {
    m.userData.k += ((on ? 1 : 0) - m.userData.k) * Math.min(1, dt * 7);
    const k = m.userData.k;
    m.color.copy(m.userData.base).lerp(ACC, 0.85 * k);
    m.metalness = m.userData.metal - 0.4 * k;
    m.emissiveIntensity = 0.12 * k;
  };
  const update = (st) => {
    const s = st.sim;
    const dt = st.dt ?? 0.016;
    mShaft.rotation.x = s.thm;
    coup.rotation.x = s.thm;
    stub.rotation.x = s.thm;
    fly.rotation.x = s.thm;
    plate.rotation.x = s.thm;
    const free = 1 - s.cl;
    plate.position.x = 0.006 * free;
    discG.position.x = 0.003 * free;
    discG.rotation.x = s.thi;
    relBearing.position.x = 0.05 - 0.008 * free;
    forkG.rotation.y = -0.12 * free;
    clLever.rotation.x = 0.5 * free;
    // input gear: tooth 0 points down at the countershaft when thi = 0
    const psiIn = DOWN + s.thi;
    inGear.rotation.x = rot(psiIn);
    dog4.rotation.x = s.thi;
    const psiC = meshB(psiIn, DOWN, G.zIn, G.zCs); // constant gear on the countershaft
    const ac = psiC - meshB(DOWN, DOWN, G.zIn, G.zCs); // cluster turn since rest
    csConst.rotation.x = rot(psiC);
    for (const g of [1, 2, 3, 5]) {
      const [zc, zm] = G.pairs[g];
      const psiCg = UP + ac;
      csGears[g].rotation.x = rot(psiCg);
      freeGears[g].rotation.x = rot(meshB(psiCg, UP, zc, zm)) - s.tho;
    }
    const psiCR = aCI + ac;
    csRev.rotation.x = rot(psiCR);
    const psiI = meshB(psiCR, aCI, G.rev.cs, G.rev.idler);
    idlerGear.rotation.x = rot(psiI);
    main.rotation.x = s.tho;
    for (const [k, rail] of [['12', '12'], ['34', '34']]) {
      sleeveG[k].position.x = X[`s${k}`] + s.u[rail] * TRAVEL;
      sleeveG[k].rotation.x = 0;
      rails[rail].position.x = s.u[rail] * TRAVEL;
      forks[rail].position.x = s.u[rail] * TRAVEL;
    }
    // reverse engaged: draw the ring in mesh with the idler
    if (s.gear === -1 || s.u['5R'] < -0.6) sleeveG[12].rotation.x = rot(meshB(psiI, aIM, G.rev.idler, G.rev.ring)) - s.tho - Math.PI / 2 + Math.PI / 2;
    const u5 = s.u['5R'];
    sleeveG[5].position.x = X.s5 - Math.max(0, u5) * TRAVEL;
    forks['5R'].position.x = -Math.max(0, u5) * TRAVEL;
    rails['5R'].position.x = u5 > 0 ? -u5 * TRAVEL : -u5 * (IDLER.x1 - IDLER.x0);
    idler.position.x = IDLER.x0 + Math.max(0, -u5) * (IDLER.x1 - IDLER.x0);
    revArm.position.x = idler.position.x - IDLER.x0;
    for (const [n, [sx, sg]] of Object.entries(BLK)) {
      const g = +n;
      const rr = g === 4 ? 1 : ratio(g);
      blockers[n].rotation.x = s.thi / rr;
      const rail = SEL[g][0];
      const push = Math.max(0, s.u[rail] * SEL[g][1]);
      blockers[n].position.x = sx + sg * ((n === '5' ? 0.0135 : 0.0138) + Math.min(push, 0.5) * 0.0016);
    }
    disc.rotation.x = s.tho;
    outG.rotation.x = s.tho;
    // lever on the stand, turret arms: gate across, travel fore and aft
    const rail = s.lx < -0.5 ? '12' : s.lx > 0.5 ? '5R' : '34';
    const uy = s.u[rail];
    stick.rotation.set(-uy * 0.32, 0, -s.lx * 0.22);
    selArm.rotation.y = s.lx * 0.4;
    shArm.rotation.z = uy * 0.4;
    // the torque path
    const carry = s.cl > 0.05 && s.on;
    const g = s.gear;
    const syncG = s.phase === 'sync' ? s.sel : 0;
    fade(discMat, carry && (g || s.cl < 0.99), dt);
    fade(inGearMat, carry && g, dt);
    fade(csMat.c, carry && g && g !== 4, dt);
    for (const k of [1, 2, 3, 5]) {
      fade(csMat[k], carry && g === k, dt);
      fade(freeMat[k], carry && g === k, dt);
    }
    fade(csMat.rev, carry && g === -1, dt);
    fade(idlerMat, carry && g === -1, dt);
    fade(hubMat[12], carry && (g === 1 || g === 2 || g === -1), dt);
    fade(hubMat[34], carry && (g === 3 || g === 4), dt);
    fade(hubMat[5], carry && g === 5, dt);
    for (const n of ['1', '2', '3', '4', '5']) fade(blockerMat[n], syncG === +n, dt);
    fade(padMat, st.Tb > 0.3 && Math.abs(s.wo) > 0.5, dt);
    // display modes
    const section = st.mode === 'section';
    const glass = st.mode === 'glass';
    cutPlane.constant = section ? 0 : 10;
    for (const c of cuts) c.visible = section;
    for (const w of walls) w.visible = !glass;
    for (const p of glassParts) p.visible = glass;
  };

  const anchors = (s) => {
    const rail = s.lx < -0.5 ? '12' : s.lx > 0.5 ? '5R' : '34';
    const sx = rail === '12' ? X.s12 + s.u[12] * TRAVEL : rail === '34' ? X.s34 + s.u[34] * TRAVEL : X.s5 - Math.max(0, s.u['5R']) * TRAVEL;
    return {
      motor: new V3(X.motorFace - 0.12, AXY + 0.084, 0.03),
      coupling: new V3(X.coupling, AXY + 0.022, 0.01),
      clutch: new V3(X.clutch, AXY + 0.13, 0.04),
      box: new V3(X.g2, AXY + 0.082, 0.07),
      ext: new V3(X.s5 + 0.06, AXY + 0.04, 0.03),
      stand: new V3(STAND.x, STAND.y + 0.44, STAND.z),
      brake: new V3(X.brake, AXY + 0.13, 0.02),
      output: new V3(X.flange, AXY + 0.04, 0.01),
      inGear: new V3(X.inp, AXY + 0.02, 0.012),
      counter: new V3(X.g2, CSY - 0.03, 0.025),
      s34: new V3(X.s34 + s.u[34] * TRAVEL, AXY + 0.03, 0.01),
      s12: new V3(X.s12 + s.u[12] * TRAVEL, AXY + 0.03, 0.01),
      s5: new V3(X.s5 - Math.max(0, s.u['5R']) * TRAVEL, AXY + 0.024, 0.01),
      g1: new V3(X.g1, AXY - 0.035, 0.02),
      g2: new V3(X.g2, AXY + 0.028, 0.012),
      g3: new V3(X.g3, AXY + 0.024, 0.01),
      g5: new V3(X.g5, CSY + 0.04, 0.012),
      idler: new V3(idler.position.x, AXY + IDP.y + 0.02, IDP.z),
      blocker: new V3(sx + (rail === '5R' ? -0.0135 : 0.0138), AXY + 0.022, 0.012),
      fork: new V3(sx, AXY + 0.045, 0.008),
      rail: new V3(X.g2, AXY + RAIL[34].y, 0),
      turret: new V3(TURRET.x, TURRET.y + 0.03, 0.02),
      lever: new V3(STAND.x, STAND.y + 0.44, STAND.z),
      fly: new V3(X.clutch - 0.022, AXY + 0.11, 0.03),
      disc: new V3(X.clutch, AXY - 0.08, 0.05),
      plate: new V3(X.clutch + 0.01, AXY + 0.095, 0.03),
      relFork: new V3(X.clutch + 0.06, AXY - 0.03, -0.04),
    };
  };
  void GATE;
  return {root, update, anchors, M};
}

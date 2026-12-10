// A 52-inch, 5-blade ceiling fan built from code in metres, hanging from a slab of ceiling at y = 2.6 over a floor at
// y = 0, its axis on y. From the top: the canopy over the mounting bracket, the ball joint, the downrod, the still
// upper housing, the motor (a still stator of laminations and copper coils on the hollow shaft, a steel rotor drum
// with an aluminium cage that turns round it on two bearings), the blade irons and the 5 walnut blades bolted to the
// drum, and below it the switch housing with the capacitor, the 3-speed pull-chain switch and the reverse slide switch.
// The section cut (keep z <= 0) slices the still parts down the middle; the blades are never cut. The stator's coils
// glow with the turning field (orange north, blue south). The air is drawn as points riding the room's loop: down
// under the blades, out along the floor, up the walls, back along the ceiling (reversed in winter).
// update(s) poses all of it.
import * as THREE from 'three';
import {K} from './ventilador.js';

const V3 = THREE.Vector3;
const TAU = Math.PI * 2;
export const Y = {
  ceil: K.height,
  ball: 2.565,
  rod0: 2.565,
  rod1: 2.415,
  top: 2.415, // upper housing top
  hous: 2.312, // upper housing rim
  rot1: 2.31, // rotor drum top
  rot0: 2.246, // rotor drum bottom (blade iron flange)
  stat: 2.278, // stator centre
  sw0: 2.236, // switch housing top
  sw1: 2.17, // switch housing bottom
  blade: 2.226,
};
const R_IN = 0.17; // blade root radius
const R_TIP = K.sweep / 2;
export const COL = {wood: '#6b4a33', bronze: '#5e5248', steel: '#aeb2b6', copper: '#b8734a', cut: '#e9c9a8', accent: '#e3562a', blue: '#3c79a8'};

const latheY = (prof, seg = 72) => new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), seg);

function woodTex() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = '#6b4a33';
  x.fillRect(0, 0, 512, 64);
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 90; i++) {
    const y = rnd() * 64;
    x.strokeStyle = `rgba(${rnd() < 0.5 ? '40,24,14' : '140,100,70'},${0.15 + rnd() * 0.25})`;
    x.lineWidth = 0.5 + rnd() * 1.6;
    x.beginPath();
    x.moveTo(0, y);
    for (let k = 0; k <= 512; k += 32) x.lineTo(k, y + Math.sin(k * 0.01 + i) * 2.5 * rnd());
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const AIR_VERT = /* glsl */ `attribute float aA; attribute float aS; varying float vA; uniform float uPx;
  void main(){ vA = aA; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = min(5.0, uPx * aS / max(0.3, -mv.z)); gl_Position = projectionMatrix * mv; }`;
const AIR_FRAG = /* glsl */ `uniform vec3 uC; varying float vA;
  void main(){ vec2 d = gl_PointCoord - 0.5; float r = dot(d, d); if (r > 0.25) discard; gl_FragColor = vec4(uC, vA * (1.0 - smoothstep(0.1, 0.25, r))); }`;

export function buildMachine() {
  const root = new THREE.Group();
  const cutPlane = new THREE.Plane(new V3(0, 0, -1), 100);
  const clip = [cutPlane];
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({color, roughness: 0.5, metalness: 0.5, envMapIntensity: 0.5, clippingPlanes: clip, ...o});
  const M = {
    bronze: std(COL.bronze, {roughness: 0.45, metalness: 0.55}),
    bronzeIn: std('#4a4038', {roughness: 0.5, metalness: 0.5, side: THREE.DoubleSide}),
    steel: std('#9da2a7', {roughness: 0.45, metalness: 0.65}),
    lam: std('#8c9197', {roughness: 0.5, metalness: 0.6}),
    drum: std('#5b5f64', {roughness: 0.45, metalness: 0.6, side: THREE.DoubleSide}),
    alu: std('#c9ccd0', {roughness: 0.4, metalness: 0.6}),
    copper: std(COL.copper, {roughness: 0.45, metalness: 0.7}),
    black: std('#2b2a29', {roughness: 0.55, metalness: 0.1}),
    white: std('#f3f0ea', {roughness: 0.85, metalness: 0}),
    ceil: std('#f7f3ec', {roughness: 0.9, metalness: 0, emissive: '#f2e9dc', emissiveIntensity: 0.35}),
    chain: new THREE.MeshStandardMaterial({color: '#b9a27a', roughness: 0.35, metalness: 0.8}),
    wood: new THREE.MeshStandardMaterial({map: woodTex(), roughness: 0.55, metalness: 0}),
    iron: new THREE.MeshStandardMaterial({color: COL.bronze, roughness: 0.45, metalness: 0.55}),
    coil: std('#ffffff', {roughness: 0.45, metalness: 0.5}),
    cut: new THREE.MeshBasicMaterial({color: COL.cut, side: THREE.BackSide, clippingPlanes: clip}),
    glass: new THREE.MeshStandardMaterial({color: '#e6eef3', roughness: 0.1, metalness: 0, transparent: true, opacity: 0.14, depthWrite: false, envMapIntensity: 1.1, side: THREE.DoubleSide}),
    wire: [std('#2b2a29', {roughness: 0.6, metalness: 0}), std('#f1efe9', {roughness: 0.6, metalness: 0}), std('#3f8a4a', {roughness: 0.6, metalness: 0})],
  };
  const cuts = [];
  const shells = [];
  const add = (geo, mat, parent = root, {cast = true, cut = false, glass = false} = {}) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = cast;
    m.receiveShadow = true;
    parent.add(m);
    if (cut) {
      const b = new THREE.Mesh(geo, M.cut);
      b.renderOrder = -1;
      parent.add(b);
      cuts.push(b);
      m.userData.cut = b;
    }
    if (glass) shells.push([m, mat]);
    return m;
  };
  const at = (m, x, y, z) => {
    m.position.set(x, y, z);
    if (m.userData.cut) m.userData.cut.position.copy(m.position);
    return m;
  };

  // ------------------------------------------------------------ ceiling, canopy, ball joint, downrod
  const ceil = add(new THREE.BoxGeometry(2.4, 0.1, 2.4), M.ceil, root, {cast: false, cut: true});
  at(ceil, 0, Y.ceil + 0.05, 0);
  // with VSM shadows a receiver is drawn into the shadow map too: the slab would shade the whole floor
  ceil.receiveShadow = false;
  const bracket = add(new THREE.BoxGeometry(0.13, 0.012, 0.03), M.steel);
  at(bracket, 0, Y.ceil - 0.012, 0);
  for (const s of [-1, 1]) at(add(new THREE.BoxGeometry(0.012, 0.035, 0.03), M.steel), s * 0.045, Y.ceil - 0.03, 0);
  add(latheY([[0.001, Y.ceil - 0.002], [0.078, Y.ceil - 0.002], [0.08, Y.ceil - 0.012], [0.07, Y.ceil - 0.05], [0.045, Y.ceil - 0.075], [0.018, Y.ceil - 0.082]]), M.bronzeIn, root, {cut: true, glass: true});
  const ball = add(new THREE.SphereGeometry(0.024, 32, 20), M.black);
  at(ball, 0, Y.ball, 0);
  add(new THREE.CylinderGeometry(0.0127, 0.0127, Y.rod0 - Y.rod1, 32, 1, true), M.bronze, root, {cut: true, glass: true}).position.y = (Y.rod0 + Y.rod1) / 2;
  // the three supply wires down the hollow downrod (black line, white neutral, green earth)
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    const cv = new THREE.CatmullRomCurve3([new V3(0.04 * Math.cos(a), Y.ceil - 0.005, 0.01), new V3(0.004 * Math.cos(a), Y.ball + 0.01, 0.004 * Math.sin(a)), new V3(0.004 * Math.cos(a), Y.rod1, 0.004 * Math.sin(a)), new V3(0.02 * Math.cos(a), Y.sw0 - 0.01, 0.02 * Math.sin(a))]);
    add(new THREE.TubeGeometry(cv, 60, 0.0014, 8), M.wire[i], root, {cast: false});
  }

  // ------------------------------------------------------------ the still parts of the motor
  // upper housing: a dome over the drum, open at the bottom
  add(latheY([[0.016, Y.top], [0.05, Y.top - 0.005], [0.095, Y.top - 0.035], [0.116, Y.top - 0.07], [0.12, Y.hous + 0.008], [0.118, Y.hous]]), M.bronzeIn, root, {cut: true, glass: true});
  const yoke = add(new THREE.CylinderGeometry(0.02, 0.026, 0.03, 32), M.bronze, root, {cut: true, glass: true});
  at(yoke, 0, Y.top + 0.01, 0);
  // the still hollow shaft through the whole motor
  add(new THREE.CylinderGeometry(0.009, 0.009, Y.top - Y.sw0 + 0.02, 24), M.steel, root, {cut: true}).position.y = (Y.top + Y.sw0) / 2;
  // stator: a laminated ring with 36 teeth (18 poles × 2 windings) and a copper coil on each
  const SO = K.stator / 2;
  const stack = 0.02;
  add(latheY([[0.012, Y.stat - stack / 2], [0.04, Y.stat - stack / 2], [0.04, Y.stat + stack / 2], [0.012, Y.stat + stack / 2]], 64), M.lam, root, {cut: true});
  const NT = 36;
  const toothG = new THREE.BoxGeometry(SO - 0.04, stack, 0.0075);
  toothG.translate((SO + 0.04) / 2, 0, 0);
  const teeth = new THREE.InstancedMesh(toothG, M.lam, NT);
  const coilG = new THREE.BoxGeometry(0.022, stack + 0.012, 0.0098);
  coilG.translate(0.054, 0, 0);
  const coils = new THREE.InstancedMesh(coilG, M.coil, NT);
  const dm = new THREE.Object3D();
  for (let i = 0; i < NT; i++) {
    dm.rotation.y = (i / NT) * TAU;
    dm.position.y = Y.stat;
    dm.updateMatrix();
    teeth.setMatrixAt(i, dm.matrix);
    coils.setMatrixAt(i, dm.matrix);
    coils.setColorAt(i, new THREE.Color(COL.copper));
  }
  for (const m of [teeth, coils]) {
    m.castShadow = true;
    root.add(m);
  }
  for (const s of [-1, 1]) {
    const ring = add(new THREE.TorusGeometry(0.054, 0.0045, 10, 72), M.copper);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = Y.stat + s * (stack / 2 + 0.008);
  }

  // ------------------------------------------------------------ the rotor: drum, cage, bearings, blade irons, blades
  const rotor = new THREE.Group();
  root.add(rotor);
  const RO = K.rotor / 2;
  add(latheY([[0.012, Y.rot1], [RO - 0.004, Y.rot1], [RO, Y.rot1 - 0.004], [RO, Y.rot0 + 0.006], [RO + 0.012, Y.rot0 + 0.004], [RO + 0.012, Y.rot0], [0.06, Y.rot0], [0.06, Y.rot0 + 0.003], [RO - 0.006, Y.rot0 + 0.003], [RO - 0.006, Y.rot1 - 0.006], [0.012, Y.rot1 - 0.006]]), M.drum, rotor, {cut: true, glass: true});
  // the rotor's laminated ring and aluminium cage bars, just outside the stator with a 1 mm air gap
  add(latheY([[SO + 0.001, Y.stat - stack / 2 - 0.002], [RO - 0.006, Y.stat - stack / 2 - 0.002], [RO - 0.006, Y.stat + stack / 2 + 0.002], [SO + 0.001, Y.stat + stack / 2 + 0.002]], 72), M.lam, rotor, {cut: true});
  const NB = 44;
  const bars = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0022, 0.0022, stack + 0.012, 8), M.alu, NB);
  for (let i = 0; i < NB; i++) {
    const a = (i / NB) * TAU;
    dm.rotation.set(0, 0, 0);
    dm.position.set((SO + 0.005) * Math.cos(a), Y.stat, (SO + 0.005) * Math.sin(a));
    dm.updateMatrix();
    bars.setMatrixAt(i, dm.matrix);
  }
  rotor.add(bars);
  for (const s of [-1, 1]) {
    const er = add(new THREE.TorusGeometry(SO + 0.005, 0.0035, 8, 72), M.alu, rotor);
    er.rotation.x = Math.PI / 2;
    er.position.y = Y.stat + s * (stack / 2 + 0.006);
  }
  const bearings = [];
  for (const y of [Y.rot1 - 0.008, Y.rot0 + 0.01]) {
    const b = add(new THREE.TorusGeometry(0.014, 0.0045, 12, 32), M.steel, rotor);
    b.rotation.x = Math.PI / 2;
    b.position.y = y;
    bearings.push(b);
  }
  // blade irons and blades
  const bladeShape = new THREE.Shape();
  {
    const c0 = 0.118;
    const c1 = 0.145;
    bladeShape.moveTo(R_IN, -c0 / 2);
    bladeShape.lineTo(R_TIP - 0.05, -c1 / 2);
    bladeShape.quadraticCurveTo(R_TIP, -c1 / 2, R_TIP, 0);
    bladeShape.quadraticCurveTo(R_TIP, c1 / 2, R_TIP - 0.05, c1 / 2);
    bladeShape.lineTo(R_IN, c0 / 2);
    bladeShape.lineTo(R_IN, -c0 / 2);
  }
  const bladeG = new THREE.ExtrudeGeometry(bladeShape, {depth: 0.007, bevelEnabled: true, bevelSize: 0.0015, bevelThickness: 0.0015, bevelSegments: 2, curveSegments: 16});
  bladeG.translate(0, 0, -0.0035);
  bladeG.rotateX(Math.PI / 2);
  {
    const p = bladeG.attributes.position;
    const uv = bladeG.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - R_IN) / (R_TIP - R_IN), p.getZ(i) / 0.15 + 0.5);
  }
  const ironG = new THREE.BoxGeometry(0.16, 0.007, 0.042);
  ironG.translate(0.08, 0, 0);
  const pivots = [];
  const blades = [];
  for (let i = 0; i < K.blades; i++) {
    const arm = new THREE.Group();
    arm.rotation.y = (i / K.blades) * TAU;
    rotor.add(arm);
    const iron = add(ironG, M.iron, arm);
    iron.position.set(RO - 0.03, Y.rot0 - 0.004, 0);
    const drop = add(new THREE.BoxGeometry(0.03, 0.022, 0.042), M.iron, arm);
    drop.position.set(RO + 0.13, Y.blade + 0.01, 0);
    for (const bx of [0.188, 0.212])
      for (const dz of [-0.012, 0.012]) {
        const bolt = add(new THREE.CylinderGeometry(0.004, 0.004, 0.006, 12), M.steel, arm, {cast: false});
        bolt.position.set(bx, Y.blade + 0.006, dz);
      }
    const pivot = new THREE.Group();
    pivot.position.y = Y.blade;
    arm.add(pivot);
    const blade = add(bladeG, M.wood, pivot);
    pivots.push(pivot);
    blades.push(blade);
  }

  // ------------------------------------------------------------ switch housing: capacitor, pull chain, reverse switch
  add(latheY([[0.07, Y.sw0], [0.074, Y.sw0 - 0.01], [0.07, Y.sw1 + 0.022], [0.05, Y.sw1 + 0.004], [0.03, Y.sw1], [0.001, Y.sw1]]), M.bronzeIn, root, {cut: true, glass: true});
  const cap = add(new THREE.BoxGeometry(0.044, 0.024, 0.03), M.black);
  at(cap, -0.028, Y.sw0 - 0.026, -0.02);
  const capLbl = add(new THREE.BoxGeometry(0.03, 0.012, 0.0012), M.white, root, {cast: false});
  at(capLbl, -0.028, Y.sw0 - 0.026, -0.0046);
  const chainSw = add(new THREE.CylinderGeometry(0.013, 0.013, 0.026, 24), M.black);
  at(chainSw, 0.022, Y.sw0 - 0.03, 0.012);
  // the reverse slide switch through the housing wall, facing +z
  const revBody = add(new THREE.BoxGeometry(0.03, 0.016, 0.012), M.black);
  at(revBody, 0, Y.sw0 - 0.024, 0.066);
  const revKnob = add(new THREE.BoxGeometry(0.008, 0.012, 0.01), M.white);
  revKnob.position.set(0, Y.sw0 - 0.024, 0.075);
  // inside wiring from the shaft to the switch and the capacitor
  for (const [i, pts] of [[0, [[0.004, Y.sw0 + 0.01, 0], [0.01, Y.sw0 - 0.01, 0.006], [0.02, Y.sw0 - 0.018, 0.012]]], [1, [[-0.004, Y.sw0 + 0.01, 0], [-0.015, Y.sw0 - 0.012, -0.01], [-0.028, Y.sw0 - 0.014, -0.02]]]])
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new V3(...p))), 20, 0.0016, 6), M.wire[i], root, {cast: false});
  // the chain: 40 beads from the switch, a fob at the end
  const chain = new THREE.Group();
  chain.position.set(0.022, Y.sw1 + 0.002, 0.012);
  root.add(chain);
  const NBd = 40;
  const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0022, 8, 6), M.chain, NBd);
  for (let i = 0; i < NBd; i++) {
    dm.rotation.set(0, 0, 0);
    dm.position.set(0, -i * 0.0045, 0);
    dm.updateMatrix();
    beads.setMatrixAt(i, dm.matrix);
  }
  chain.add(beads);
  const fob = add(latheY([[0.001, 0], [0.008, -0.006], [0.009, -0.02], [0.005, -0.03], [0.001, -0.031]], 24), M.wood, chain);
  fob.position.y = -NBd * 0.0045;

  // ------------------------------------------------------------ the air: points riding the room's loop
  const NA = 2200;
  const aPos = new Float32Array(NA * 3);
  const aA = new Float32Array(NA);
  const aS = new Float32Array(NA);
  const P = [];
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < NA; i++) P.push({p: rnd(), u: Math.sqrt(rnd()), phi: rnd() * TAU, j: rnd(), out: 1.6 + rnd() * 0.5});
  for (let i = 0; i < NA; i++) aS[i] = 0.8 + P[i].j * 0.7;
  const airGeo = new THREE.BufferGeometry();
  airGeo.setAttribute('position', new THREE.BufferAttribute(aPos, 3));
  airGeo.setAttribute('aA', new THREE.BufferAttribute(aA, 1));
  airGeo.setAttribute('aS', new THREE.BufferAttribute(aS, 1));
  const airMat = new THREE.ShaderMaterial({vertexShader: AIR_VERT, fragmentShader: AIR_FRAG, uniforms: {uC: {value: new THREE.Color(COL.blue)}, uPx: {value: 18}}, transparent: true, depthWrite: false});
  const air = new THREE.Points(airGeo, airMat);
  air.frustumCulled = false;
  air.renderOrder = 3;
  root.add(air);
  // the loop in (r, y): down the column, out along the floor, up the wall, back in under the ceiling
  const loopAt = (s, u, out) => {
    const rIn = 0.08 + u * (R_TIP - 0.12);
    const yTop = Y.blade - 0.03;
    const yBot = 0.22;
    const L1 = yTop - yBot;
    const L2 = out - rIn;
    const L3 = Y.ceil - 0.25 - yBot;
    const L4 = out - rIn;
    const L = L1 + L2 + L3 + L4;
    let d = s * L;
    if (d < L1) return [rIn, yTop - d, 1];
    d -= L1;
    if (d < L2) return [rIn + d, yBot - 0.08 * Math.sin((d / L2) * Math.PI), 0.55];
    d -= L2;
    if (d < L3) return [out, yBot + d, 0.22];
    d -= L3;
    return [out - d, Y.ceil - 0.25 + 0.06 * Math.sin((d / L4) * Math.PI), 0.3];
  };

  // ------------------------------------------------------------ update
  let mode = '';
  const cN = new THREE.Color(COL.accent);
  const cS = new THREE.Color(COL.blue);
  const cCu = new THREE.Color(COL.copper);
  const tmp = new THREE.Color();
  let airK = 0;
  const update = (s) => {
    const dt = s.dt || 0;
    if (s.mode !== mode) {
      mode = s.mode;
      cutPlane.constant = mode === 'section' ? 0 : 100;
      for (const c of cuts) c.visible = mode === 'section';
      for (const [m, mat] of shells) {
        m.material = mode === 'glass' ? M.glass : mat;
        m.castShadow = mode !== 'glass';
      }
    }
    // summer (+) turns counter-clockwise seen from below, which is clockwise seen from above: −y
    rotor.rotation.y = -s.ang;
    const pitch = (s.pitch * Math.PI) / 180;
    for (const p of pivots) p.rotation.x = -pitch;
    // the turning field on the coils: 9 north-south pairs round the stator
    const fk = s.fieldK;
    for (let i = 0; i < NT; i++) {
      const th = (i / NT) * TAU;
      const c = Math.cos((K.poles / 2) * (th + s.field)) * fk;
      tmp.copy(cCu).lerp(c > 0 ? cN : cS, Math.min(1, Math.abs(c) * 0.95));
      coils.setColorAt(i, tmp);
    }
    coils.instanceColor.needsUpdate = true;
    // the chain tug and the reverse switch
    chain.position.y = Y.sw1 + 0.002 - 0.012 * s.chain;
    chain.rotation.z = 0.04 * Math.sin(s.t * 1.7) * (1 - s.chain);
    revKnob.position.x = 0.008 * s.rev;
    // the air
    airK += ((s.r.n > 2 ? 1 : 0) * Math.min(1, s.r.n / 60) - airK) * Math.min(1, dt * 2);
    air.visible = airK > 0.01 && s.airOn;
    if (air.visible) {
      const sgn = s.r.down ? 1 : -1;
      for (let i = 0; i < NA; i++) {
        const q = P[i];
        let ss = (q.p + s.flow * (0.12 + 0.06 * q.j)) % 1;
        if (ss < 0) ss += 1;
        const [r, y, a] = loopAt(ss, q.u, q.out);
        const ph = q.phi + sgn * 0.6 * ss;
        aPos[i * 3] = r * Math.cos(ph);
        aPos[i * 3 + 1] = y;
        aPos[i * 3 + 2] = r * Math.sin(ph);
        // faint near the ends of a lap so points never pop
        const edge = Math.min(1, ss * 30, (1 - ss) * 30);
        aA[i] = a * airK * 0.75 * edge;
      }
      airGeo.attributes.position.needsUpdate = true;
      airGeo.attributes.aA.needsUpdate = true;
    }
  };

  const W = (x, y, z) => new V3(x, y, z);
  const bp = new V3();
  const anchors = () => {
    blades[0].updateWorldMatrix(true, false);
    bp.set(0.45, 0, 0).applyMatrix4(blades[0].matrixWorld);
    rotor.updateWorldMatrix(true, false);
    const ip = new V3(RO + 0.06, Y.rot0 - 0.004, 0).applyMatrix4(rotor.matrixWorld);
    return {
      ceil: W(-0.6, Y.ceil, 0.3),
      canopy: W(0.06, Y.ceil - 0.04, 0),
      ball: W(0, Y.ball, 0),
      rod: W(0.0127, (Y.rod0 + Y.rod1) / 2, 0),
      wires: W(0, Y.rod1 + 0.03, 0),
      housing: W(0.1, Y.top - 0.05, 0),
      stator: W(0.05, Y.stat, 0),
      coil: W(0.065, Y.stat + 0.016, 0),
      rotor: W(RO, Y.rot0 + 0.02, 0),
      gap: W(SO + 0.002, Y.stat - 0.01, 0),
      bearing: W(0.014, Y.rot1 - 0.008, 0),
      shaft: W(0.009, Y.sw0 + 0.005, 0),
      cap: W(-0.028, Y.sw0 - 0.026, -0.005),
      chainsw: W(0.022, Y.sw0 - 0.02, 0.012),
      rev: W(0, Y.sw0 - 0.024, 0.075),
      chain: W(0.022, Y.sw1 - 0.1, 0.012),
      switch: W(0.06, Y.sw1 + 0.02, 0),
      blade: bp.clone(),
      iron: ip,
      air: W(0.25, 1.2, 0.2),
      floor: W(1.2, 0.15, 0.3),
    };
  };
  return {root, update, anchors, M, cutPlane, Y};
}

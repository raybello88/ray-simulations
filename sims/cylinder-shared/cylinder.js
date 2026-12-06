// The cylinder, built from code in metres: ISO 15552 tie-rod cylinder, bore 50, rod 20, stroke 200. Rear and front
// caps with their cushion bores and port channels, the barrel (glass or aluminium), the piston with its two lip seals,
// wear band and magnet ring, the cushion spear and sleeve, the rod and its nut, four tie rods, two reed switches, the
// air in each chamber coloured by its pressure, a load carriage on a linear guide, and the 5/2 solenoid valve with its
// spool, piped to ports A and B. update(s) poses all of it from the sim state (pneu.js).
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {P, PA} from './pneu.js';

const V3 = THREE.Vector3;
const TAU = Math.PI * 2;
export const AX = 0.07; // axis height over the table
export const XF = P.L + P.wp; // inner face of the front cap
export const ROD_L = XF + P.cap + 0.008 + 0.032 - P.wp / 2; // rod: piston centre to rod end
export const VALVE = new V3(0.113, 0.15, -0.085);
export const COL = {
  alu: '#c9cdd1',
  cap: '#aeb6bd',
  chrome: '#e4e6e8',
  rubber: '#2b2a2c',
  band: '#e8e1c9',
  magnet: '#4a4d52',
  steel: '#8d9399',
  brass: '#b58a4a',
  valve: '#3d5c74',
  coil: '#26282b',
  accent: '#e3562a',
  atm: '#c9d6de',
  tube: '#5e8fb3',
  cut: '#d9c9b0',
};
export const PMAX = 8e5; // air colour saturates here (gauge)

// a lathe whose axis runs along +x: prof is [[r, x], ...]
const lathe = (prof, seg = 56) => {
  const g = new THREE.LatheGeometry(prof.map(([r, x]) => new THREE.Vector2(r, x)), seg);
  g.rotateZ(-Math.PI / 2);
  return g;
};
const tubeX = (r0, r1, x0, x1, seg = 56) => lathe([[r0, x0], [r1, x0], [r1, x1], [r0, x1], [r0, x0]], seg);
const rodX = (r, x0, x1, seg = 40) => lathe([[0, x0], [r, x0], [r, x1], [0, x1]], seg);
const hexX = (r, x0, x1) => rodX(r, x0, x1, 6);
// a rounded square plate extruded along x with an optional round hole on the axis
function capGeo(len, hole) {
  const h = P.sq / 2;
  const c = 0.006;
  const sh = new THREE.Shape();
  sh.moveTo(-h + c, -h);
  sh.lineTo(h - c, -h);
  sh.quadraticCurveTo(h, -h, h, -h + c);
  sh.lineTo(h, h - c);
  sh.quadraticCurveTo(h, h, h - c, h);
  sh.lineTo(-h + c, h);
  sh.quadraticCurveTo(-h, h, -h, h - c);
  sh.lineTo(-h, -h + c);
  sh.quadraticCurveTo(-h, -h, -h + c, -h);
  if (hole) {
    const p = new THREE.Path();
    p.absarc(0, 0, hole, 0, TAU, true);
    sh.holes.push(p);
  }
  const g = new THREE.ExtrudeGeometry(sh, {depth: len, bevelEnabled: true, bevelThickness: 0.0008, bevelSize: 0.0008, bevelSegments: 2, curveSegments: 24});
  g.translate(0, 0, -len / 2);
  g.rotateY(Math.PI / 2); // extrusion now along x
  return g;
}

export function buildCylinder() {
  const root = new THREE.Group();
  // the section cut: keeps z <= c. Off is c = 10 (same program, no recompile on the toggle)
  const cutPlane = new THREE.Plane(new V3(0, 0, -1), 10);
  const clip = [cutPlane];
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({color, roughness: 0.5, metalness: 0.4, envMapIntensity: 0.6, clippingPlanes: clip, ...o});
  const M = {
    alu: std(COL.alu, {roughness: 0.42, metalness: 0.55}),
    cap: std(COL.cap, {roughness: 0.5, metalness: 0.5}),
    chrome: std(COL.chrome, {roughness: 0.22, metalness: 0.9, envMapIntensity: 0.8}),
    rubber: std(COL.rubber, {roughness: 0.75, metalness: 0}),
    band: std(COL.band, {roughness: 0.7, metalness: 0}),
    magnet: std(COL.magnet, {roughness: 0.5, metalness: 0.6}),
    steel: std(COL.steel, {roughness: 0.45, metalness: 0.7}),
    brass: std(COL.brass, {roughness: 0.5, metalness: 0.7}),
    valve: std(COL.valve, {roughness: 0.55, metalness: 0.25}),
    coil: std(COL.coil, {roughness: 0.6, metalness: 0.1}),
    rail: new THREE.MeshStandardMaterial({color: '#6f767d', roughness: 0.45, metalness: 0.7, envMapIntensity: 0.5}),
    plate: new THREE.MeshStandardMaterial({color: '#59606a', roughness: 0.55, metalness: 0.5, envMapIntensity: 0.5}),
    carriage: new THREE.MeshStandardMaterial({color: '#9aa3ab', roughness: 0.45, metalness: 0.6, envMapIntensity: 0.5}),
    glass: new THREE.MeshStandardMaterial({color: '#eef4f7', roughness: 0.08, metalness: 0, transparent: true, opacity: 0.16, depthWrite: false, envMapIntensity: 1.2, side: THREE.DoubleSide}),
    cut: new THREE.MeshBasicMaterial({color: COL.cut, side: THREE.BackSide, clippingPlanes: clip}),
    led: new THREE.MeshBasicMaterial({color: '#5a2a1c'}),
    ledB: new THREE.MeshBasicMaterial({color: '#5a2a1c'}),
    coilLed: new THREE.MeshBasicMaterial({color: '#5a2a1c'}),
  };
  const add = (geo, mat, parent = root, {cast = true, cut = false} = {}) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = cast;
    m.receiveShadow = true;
    parent.add(m);
    // a cut solid shows its inside: back faces in a flat section colour, only while the section is on
    if (cut) {
      const b = new THREE.Mesh(geo, M.cut);
      b.renderOrder = -1;
      parent.add(b);
      cuts.push(b);
    }
    return m;
  };
  const cuts = [];
  const body = new THREE.Group();
  body.position.y = AX;
  root.add(body);

  // ------------------------------------------------------------ caps
  const cap = P.cap;
  // rear cap: inner half has the cushion bore (Ø19), outer half solid
  const rearIn = add(capGeo(cap * 0.55, 0.0095), M.cap, body, {cut: true});
  rearIn.position.x = -cap * 0.275;
  const rearOut = add(capGeo(cap * 0.45), M.cap, body, {cut: true});
  rearOut.position.x = -cap * 0.775;
  // front cap: inner half the cushion bore (Ø27), outer half the rod guide (Ø20.4), then the bushing boss
  const frontIn = add(capGeo(cap * 0.55, 0.0135), M.cap, body, {cut: true});
  frontIn.position.x = XF + cap * 0.275;
  const frontOut = add(capGeo(cap * 0.45, 0.0102), M.cap, body, {cut: true});
  frontOut.position.x = XF + cap * 0.775;
  add(tubeX(0.0102, 0.016, XF + cap, XF + cap + 0.008), M.cap, body, {cut: true});
  // rod wiper and seal lips in the guide
  add(tubeX(0.0099, 0.0125, XF + cap + 0.0062, XF + cap + 0.008), M.rubber, body);
  add(tubeX(0.0099, 0.0125, XF + cap * 0.62, XF + cap * 0.7), M.rubber, body);
  // barrel seals (O-rings) where the tube enters each cap
  for (const x of [-0.002, XF + 0.002]) {
    const o = add(new THREE.TorusGeometry(0.0268, 0.0011, 8, 56), M.rubber, body);
    o.rotation.y = Math.PI / 2;
    o.position.x = x;
  }
  // port channels: from the fitting on top down to the axis, coloured with the chamber's air
  const airMat = () => new THREE.MeshStandardMaterial({color: COL.atm, roughness: 0.6, metalness: 0, transparent: true, opacity: 0.55, depthWrite: false, clippingPlanes: clip, emissive: COL.accent, emissiveIntensity: 0, side: THREE.DoubleSide});
  const airA = airMat();
  const airB = airMat();
  const PORT = {A: -cap * 0.5, B: XF + cap * 0.5};
  for (const [k, x] of Object.entries(PORT)) {
    const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0032, P.sq / 2 + 0.001, 20), k === 'A' ? airA : airB);
    ch.position.set(x, P.sq / 4, 0);
    body.add(ch);
    // the axial pocket the channel lands in (cushion bore side)
    const pk = new THREE.Mesh(rodX(k === 'A' ? 0.0094 : 0.0134, k === 'A' ? x : XF, k === 'A' ? 0 : x), k === 'A' ? airA : airB);
    body.add(pk);
    // push-in fitting: hex body, collar, release ring
    const f = new THREE.Group();
    f.position.set(x, P.sq / 2, 0);
    body.add(f);
    const hx = add(new THREE.CylinderGeometry(0.0075, 0.0075, 0.006, 6), M.brass, f);
    hx.position.y = 0.003;
    const cl = add(new THREE.CylinderGeometry(0.0058, 0.0058, 0.009, 24), M.chrome, f);
    cl.position.y = 0.0105;
    const rr = add(new THREE.CylinderGeometry(0.005, 0.005, 0.0025, 24), new THREE.MeshStandardMaterial({color: '#3a6fa0', roughness: 0.5}), f);
    rr.position.y = 0.0162;
    // cushion needle: a small slotted screw beside the port, on the camera side
    const nd = add(new THREE.CylinderGeometry(0.0032, 0.0032, 0.004, 16), M.brass, body);
    nd.rotation.x = Math.PI / 2;
    nd.position.set(x, -0.006, P.sq / 2 + 0.002);
  }

  // ------------------------------------------------------------ barrel
  const barrelMetal = add(tubeX(0.025, 0.0277, -0.004, XF + 0.004, 72), M.alu, body, {cut: true});
  const barrelGlass = add(tubeX(0.025, 0.0277, -0.004, XF + 0.004, 72), M.glass, body, {cast: false});
  barrelGlass.renderOrder = 5;

  // ------------------------------------------------------------ tie rods
  const ties = [];
  for (const sy of [-1, 1])
    for (const sz of [-1, 1]) {
      const g = new THREE.Group();
      g.position.set(0, (sy * P.tie) / 2, (sz * P.tie) / 2);
      body.add(g);
      add(rodX(0.004, -cap - 0.007, XF + cap + 0.007, 16), M.steel, g);
      add(hexX(0.0068, -cap - 0.0065, -cap), M.steel, g);
      add(hexX(0.0068, XF + cap, XF + cap + 0.0065), M.steel, g);
      ties.push({g, front: sz > 0});
    }

  // ------------------------------------------------------------ piston, cushion spear and sleeve, rod
  const piston = new THREE.Group();
  body.add(piston);
  const wp = P.wp;
  add(lathe([[0, 0.004], [0.0232, 0.004], [0.0232, 0.022], [0, 0.022]]), M.alu, piston, {cut: true});
  // lip seals: a heel in the groove, the lip flaring out to the bore on the pressure side
  add(lathe([[0, 0], [0.0215, 0], [0.025, 0.0006], [0.0248, 0.0018], [0.0228, 0.0045], [0.0228, 0.006], [0, 0.006]]), M.rubber, piston, {cut: true});
  add(lathe([[0, wp - 0.006], [0.0228, wp - 0.006], [0.0228, wp - 0.0045], [0.0248, wp - 0.0018], [0.025, wp - 0.0006], [0.0215, wp], [0, wp]]), M.rubber, piston, {cut: true});
  add(tubeX(0.0225, 0.0249, 0.0075, 0.0115), M.band, piston, {cut: true});
  add(tubeX(0.0215, 0.0242, 0.0135, 0.0185), M.magnet, piston, {cut: true});
  // rear cushion spear (Ø18) and front cushion sleeve on the rod (Ø26)
  add(lathe([[0, -P.Lcush], [0.0078, -P.Lcush], [0.009, -P.Lcush + 0.003], [0.009, 0], [0, 0]]), M.steel, piston, {cut: true});
  add(lathe([[0, wp], [0.013, wp], [0.013, wp + P.Lcush - 0.003], [0.0118, wp + P.Lcush], [0, wp + P.Lcush]]), M.steel, piston, {cut: true});
  // the rod stays whole in the section (a half rod seen from the cut side has no faces towards the camera)
  const whole = (m) => Object.assign(m.clone(), {clippingPlanes: []});
  const rodChrome = whole(M.chrome);
  const rodSteel = whole(M.steel);
  add(rodX(0.01, wp / 2, wp / 2 + ROD_L), rodChrome, piston);
  // rod end: M16 thread stub, lock nut, floating joint
  add(rodX(0.008, wp / 2 + ROD_L, wp / 2 + ROD_L + 0.02), rodSteel, piston);
  add(hexX(0.0135, wp / 2 + ROD_L + 0.002, wp / 2 + ROD_L + 0.01), rodSteel, piston);
  add(rodX(0.012, wp / 2 + ROD_L + 0.012, wp / 2 + ROD_L + 0.03), rodSteel, piston);

  // ------------------------------------------------------------ air in the chambers
  // unit cylinders along x scaled each frame: A from the rear cap to the piston, B from the piston to the front cap
  const unit = rodX(0.0248, 0, 1, 56);
  const airAm = new THREE.Mesh(unit, airA);
  const airBm = new THREE.Mesh(unit, airB);
  airAm.renderOrder = airBm.renderOrder = 3;
  body.add(airAm, airBm);

  // ------------------------------------------------------------ reed switches in the tie-rod groove (top, camera side)
  const sens = [];
  for (const [x, led] of [[0.012, M.led], [XF - 0.012, M.ledB]]) {
    const g = new THREE.Group();
    g.position.set(x, P.tie / 2 + 0.0055, P.tie / 2);
    body.add(g);
    add(new RoundedBoxGeometry(0.026, 0.006, 0.0055, 2, 0.0015), M.coil, g);
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.0018, 0.0035), led);
    l.position.set(0.006, 0.0032, 0);
    g.add(l);
    // its cable runs back along the groove
    const c = add(rodX(0.0012, -0.09, -0.013, 8), M.coil, g, {cast: false});
    c.position.y = 0.0005;
    sens.push(g);
  }

  // ------------------------------------------------------------ feet and table hardware
  for (const x of [-cap / 2, XF + cap / 2]) {
    add(new RoundedBoxGeometry(0.028, 0.006, 0.09, 2, 0.0015), M.steel).position.set(x, 0.003, 0);
    add(new RoundedBoxGeometry(0.006, AX - P.sq / 2, 0.064, 2, 0.0015), M.steel).position.set(x + (x < 0 ? -0.011 : 0.011), (AX - P.sq / 2) / 2 + 0.003, 0);
  }
  // linear guide and the load carriage the rod pushes
  const RAIL = {x0: XF + cap + 0.03, x1: XF + cap + 0.03 + P.L + 0.16};
  add(new RoundedBoxGeometry(RAIL.x1 - RAIL.x0, 0.012, 0.02, 2, 0.002), M.rail).position.set((RAIL.x0 + RAIL.x1) / 2, 0.006, 0);
  for (const x of [RAIL.x0, RAIL.x1]) add(new RoundedBoxGeometry(0.012, 0.03, 0.03, 2, 0.002), M.plate).position.set(x - Math.sign(x - RAIL.x0 - 0.01) * 0.0, 0.015, 0);
  const carriage = new THREE.Group();
  root.add(carriage);
  add(new RoundedBoxGeometry(0.09, 0.026, 0.058, 3, 0.003), M.carriage, carriage).position.set(0.045, 0.025, 0);
  add(new RoundedBoxGeometry(0.012, AX + 0.022 - 0.038, 0.058, 2, 0.002), M.plate, carriage).position.set(0.006, 0.038 + (AX + 0.022 - 0.038) / 2, 0);
  const plates = [];
  for (let i = 0; i < 8; i++) {
    const p = add(new RoundedBoxGeometry(0.066, 0.0062, 0.052, 2, 0.0012), M.plate, carriage);
    p.position.set(0.054, 0.0385 + i * 0.0068, 0);
    plates.push(p);
  }

  // ------------------------------------------------------------ the 5/2 valve on its stand, behind the cylinder
  const valve = new THREE.Group();
  valve.position.copy(VALVE);
  root.add(valve);
  add(new RoundedBoxGeometry(0.03, VALVE.y - 0.015, 0.006, 2, 0.0015), M.steel).position.set(VALVE.x, (VALVE.y - 0.015) / 2, VALVE.z);
  add(new RoundedBoxGeometry(0.06, 0.004, 0.05, 2, 0.0015), M.steel).position.set(VALVE.x, 0.002, VALVE.z);
  const vbody = add(new RoundedBoxGeometry(0.084, 0.03, 0.028, 3, 0.003), M.valve, valve, {cut: true});
  const vglass = add(new RoundedBoxGeometry(0.084, 0.03, 0.028, 3, 0.003), M.glass, valve, {cast: false});
  vglass.renderOrder = 5;
  // the spool: five lands, sliding along x inside the body
  const spool = new THREE.Group();
  valve.add(spool);
  const lands = [-0.03, -0.015, 0, 0.015, 0.03];
  for (const x of lands) add(rodX(0.0062, x - 0.0035, x + 0.0035, 32), M.chrome, spool, {cut: true});
  add(rodX(0.0032, -0.036, 0.036, 24), M.chrome, spool, {cut: true});
  // solenoid operator on +x with the coil LED, spring cap on -x
  add(new RoundedBoxGeometry(0.03, 0.03, 0.028, 3, 0.003), M.coil, valve).position.set(0.057, 0, 0);
  const coilLed = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.0025, 0.006), M.coilLed);
  coilLed.position.set(0.06, 0.0158, 0.006);
  valve.add(coilLed);
  add(new RoundedBoxGeometry(0.012, 0.024, 0.024, 2, 0.002), M.valve, valve).position.set(-0.048, 0, 0);
  // ports 4 (→A) and 2 (→B) on top, 1 supply at the back, 3 and 5 exhausts with silencers below
  const VP = {4: new V3(-0.015, 0.015, 0), 2: new V3(0.015, 0.015, 0)};
  for (const p of Object.values(VP)) {
    const f = add(new THREE.CylinderGeometry(0.005, 0.005, 0.008, 6), M.brass, valve);
    f.position.copy(p).add(new V3(0, 0.004, 0));
  }
  // on the back face: 3 and 5 with their sintered-bronze silencers, 1 (supply) between them
  for (const x of [-0.022, 0.022]) {
    const s = add(new THREE.CylinderGeometry(0.0045, 0.0045, 0.018, 18), M.brass, valve);
    s.rotation.x = Math.PI / 2;
    s.position.set(x, -0.004, -0.023);
  }
  const f1 = add(new THREE.CylinderGeometry(0.005, 0.005, 0.008, 6), M.brass, valve);
  f1.rotation.x = Math.PI / 2;
  f1.position.set(0, -0.004, -0.018);

  // ------------------------------------------------------------ hoses: valve 4 → port A, valve 2 → port B, supply
  const portTop = (x) => new V3(x, AX + P.sq / 2 + 0.017, 0);
  const vTop = (k) => VP[k].clone().add(VALVE).add(new V3(0, 0.009, 0));
  const hoseCurve = (a, b, lift) =>
    new THREE.CatmullRomCurve3([a, a.clone().add(new V3(0, lift * 0.6, 0)), new V3((a.x + b.x) / 2, Math.max(a.y, b.y) + lift, (a.z + b.z) / 2), b.clone().add(new V3(0, lift * 0.6, 0)), b], false, 'centripetal');
  const hoseA = hoseCurve(portTop(PORT.A), vTop(4), 0.05);
  const hoseB = hoseCurve(portTop(PORT.B), vTop(2), 0.05);
  const hoseS = new THREE.CatmullRomCurve3([VALVE.clone().add(new V3(0, -0.004, -0.022)), VALVE.clone().add(new V3(0, -0.02, -0.05)), new V3(VALVE.x, 0.03, VALVE.z - 0.075), new V3(VALVE.x, 0.016, VALVE.z - 0.095)], false, 'centripetal');
  // where the supply comes from: a service unit block on the bench, its fitting facing the valve
  add(new RoundedBoxGeometry(0.04, 0.028, 0.03, 2, 0.003), M.valve).position.set(VALVE.x, 0.014, VALVE.z - 0.11);
  add(new THREE.CylinderGeometry(0.0045, 0.0045, 0.012, 6), M.brass).position.set(VALVE.x, 0.032, VALVE.z - 0.1);
  const hoseMat = (c) => new THREE.MeshStandardMaterial({color: c, roughness: 0.35, metalness: 0, transparent: true, opacity: 0.55, depthWrite: false, envMapIntensity: 0.8});
  const hA = hoseMat(COL.tube);
  const hB = hoseMat(COL.tube);
  for (const [c, m] of [[hoseA, hA], [hoseB, hB], [hoseS, new THREE.MeshStandardMaterial({color: COL.accent, roughness: 0.4, metalness: 0})]]) {
    const t = new THREE.Mesh(new THREE.TubeGeometry(c, 96, 0.003, 14), m);
    t.castShadow = true;
    t.renderOrder = 4;
    root.add(t);
  }
  // air in the hoses: beads that travel with the volume flow
  const NB = 18;
  const beadGeo = new THREE.SphereGeometry(0.0016, 10, 8);
  const beads = {};
  for (const [k, curve] of [['A', hoseA], ['B', hoseB]]) {
    const m = new THREE.InstancedMesh(beadGeo, new THREE.MeshBasicMaterial({color: '#ffffff'}), NB);
    m.renderOrder = 6;
    root.add(m);
    beads[k] = {m, curve, len: curve.getLength()};
  }

  // ------------------------------------------------------------ update
  const cA = new THREE.Color();
  const cAtm = new THREE.Color(COL.atm);
  const cHot = new THREE.Color(COL.accent);
  const tmp = new THREE.Object3D();
  const paint = (mat, hose, p_g) => {
    const k = Math.min(1, Math.max(0, p_g / PMAX));
    cA.copy(cAtm).lerp(cHot, Math.pow(k, 0.8));
    mat.color.copy(cA);
    mat.opacity = 0.18 + 0.5 * k;
    mat.emissive.copy(cHot);
    mat.emissiveIntensity = 0.35 * k * k;
    hose.color.copy(cAtm).lerp(cHot, k);
    hose.opacity = 0.45 + 0.35 * k;
  };
  const LED_ON = new THREE.Color(COL.accent).multiplyScalar(1.6);
  const LED_OFF = new THREE.Color('#5a2a1c');
  // st: {x, p1, p2, spool, u, load, mode, phaseA, phaseB, sensA, sensB}
  const update = (st) => {
    piston.position.x = st.x;
    // chambers (clamped so a closed one never inverts)
    const la = Math.max(1e-4, st.x);
    airAm.scale.set(la, 1, 1);
    airAm.position.x = 0;
    const lb = Math.max(1e-4, XF - (st.x + wp));
    airBm.scale.set(lb, 1, 1);
    airBm.position.x = st.x + wp;
    paint(airA, hA, st.p1 - PA);
    paint(airB, hB, st.p2 - PA);
    carriage.position.x = st.x + wp / 2 + ROD_L + 0.03;
    const n = Math.round(st.load / 5);
    plates.forEach((p, i) => (p.visible = i < n));
    M.led.color.copy(st.sensA ? LED_ON : LED_OFF);
    M.ledB.color.copy(st.sensB ? LED_ON : LED_OFF);
    M.coilLed.color.copy(st.u ? LED_ON : LED_OFF);
    spool.position.x = (st.spool - 0.5) * 0.009;
    // modes: glass (see-through barrel and valve), section (cut at z = 0), solid
    const section = st.mode === 'section';
    const glass = st.mode === 'glass';
    cutPlane.constant = section ? 0 : 10;
    for (const c of cuts) c.visible = section;
    barrelGlass.visible = glass;
    barrelMetal.visible = !glass;
    vglass.visible = glass;
    vbody.visible = !glass;
    spool.visible = !(st.mode === 'solid');
    for (const t of ties) t.g.visible = !(section && t.front);
    sens.forEach((s) => (s.visible = !section));
    const airVis = !(st.mode === 'solid');
    airAm.visible = airVis && st.x > 5e-4;
    airBm.visible = airVis;
    for (const [k, ph] of [['A', st.phaseA], ['B', st.phaseB]]) {
      const b = beads[k];
      for (let i = 0; i < NB; i++) {
        let u = (i / NB + ph) % 1;
        if (u < 0) u += 1;
        b.curve.getPointAt(u, tmp.position);
        tmp.updateMatrix();
        b.m.setMatrixAt(i, tmp.matrix);
      }
      b.m.instanceMatrix.needsUpdate = true;
      b.m.visible = Math.abs(st[k === 'A' ? 'flowA' : 'flowB'] ?? 0) > 1e-5;
    }
  };
  const W = (x, y, z) => new V3(x, y, z);
  // anchors for the callouts, in world space, from the current pose
  const anchors = (st) => ({
    camA: W(Math.max(0.01, st.x / 2), AX + 0.012, 0.02),
    camB: W((st.x + wp + XF) / 2, AX + 0.016, 0.02),
    piston: W(st.x + wp / 2, AX - 0.022, 0.012),
    seal: W(st.x + 0.002, AX - 0.024, 0.008),
    rod: W(XF + P.cap + 0.02 + st.x * 0.5 + 0.02, AX, 0.01),
    portA: W(PORT.A, AX + P.sq / 2 + 0.012, 0),
    portB: W(PORT.B, AX + P.sq / 2 + 0.012, 0),
    cushion: W(XF + 0.006, AX - 0.012, 0.0),
    valve: W(VALVE.x + 0.05, VALVE.y, VALVE.z + 0.014),
    load: W(st.x + wp / 2 + ROD_L + 0.085, 0.07, 0.026),
    sensor: W(0.012, AX + P.tie / 2 + 0.01, P.tie / 2),
  });
  return {root, update, anchors, hoses: {A: beads.A.len, B: beads.B.len}, M};
}

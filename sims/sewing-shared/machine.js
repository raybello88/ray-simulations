// The sewing machine, built from code in metres: the cast body (bed, pillar, arm, head) as one material so x-ray and
// section reach only it, the handwheel and main shaft, the needle-bar crank and link, the needle bar and needle, the
// take-up lever on its four-bar, the presser bar and foot, the timing belt to the lower shaft, the bevel pair that
// turns the horizontal rotary hook twice per stitch, the bobbin case and bobbin, the feed dogs on their eccentrics,
// the cloth and the thread. update({TH, ...}) poses all of it from the total main-shaft angle.
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  BAR_LEN, crankPin, dogY, dogZ, feedTotal, hookAngle, LOOP_OFF, loopAt, MM, needleY, S, takeupB, takeupEye, TH_IN, TU, wrap2pi,
} from './sew.js';

const V3 = THREE.Vector3;
const TAU = Math.PI * 2;
export const BED = {x0: -0.17, x1: 0.31, y0: -0.05, z0: -0.095, z1: 0.095};
export const HOOK_C = new V3(0, 0, -S.hookR); // the hook's axis passes here (x, z); the needle sits on its point circle
export const NEEDLE_LEN = 38 * MM;
export const COL = {body: '#5d7f78', accent: '#e3562a', thread: '#e3562a', bobbin: '#f5efe2', cloth: '#4f6787'};

const lathe = (prof, seg = 48) => new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), seg);
function gearGeo(teeth, r, width) {
  const ra = r + 0.0012;
  const rr = r - 0.0012;
  const sh = new THREE.Shape();
  for (let i = 0; i < teeth; i++) {
    const a0 = (i / teeth) * TAU;
    const da = TAU / teeth;
    const pts = [[rr, a0], [rr, a0 + da * 0.2], [ra, a0 + da * 0.35], [ra, a0 + da * 0.6], [rr, a0 + da * 0.75]];
    pts.forEach(([q, a], k) => (i === 0 && k === 0 ? sh.moveTo(q * Math.cos(a), q * Math.sin(a)) : sh.lineTo(q * Math.cos(a), q * Math.sin(a))));
  }
  sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, {depth: width, bevelEnabled: false, curveSegments: 2});
  g.translate(0, 0, -width / 2);
  return g;
}
// the throat plate: a steel plate with the needle hole and the two feed-dog slots
function throatGeo() {
  const sh = new THREE.Shape();
  const w = 0.034;
  const z0 = -0.036;
  const z1 = 0.03;
  sh.moveTo(-w, z0);
  sh.lineTo(w, z0);
  sh.lineTo(w, z1);
  sh.lineTo(-w, z1);
  sh.closePath();
  const slot = (x, za, zb, hw) => {
    const p = new THREE.Path();
    p.moveTo(x - hw, za);
    p.lineTo(x - hw, zb);
    p.lineTo(x + hw, zb);
    p.lineTo(x + hw, za);
    p.closePath();
    sh.holes.push(p);
  };
  slot(-0.0048, -0.011, 0.011, 0.0016);
  slot(0.0048, -0.011, 0.011, 0.0016);
  const hole = new THREE.Path();
  hole.absarc(0, 0, 0.0011, 0, TAU, true);
  sh.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(sh, {depth: 0.0018, bevelEnabled: false, curveSegments: 20});
  // shape (x, y) -> world (x, z); extruded down from y = 0
  g.rotateX(Math.PI / 2);
  return g;
}
// the feed dog: a bar with saw teeth along z, teeth pointing up, the vertical face toward the operator
function dogGeo() {
  const sh = new THREE.Shape();
  const L = 0.02;
  const n = 9;
  const p = L / n;
  sh.moveTo(-L / 2, -0.006);
  sh.lineTo(L / 2, -0.006);
  for (let i = n - 1; i >= 0; i--) {
    const z = -L / 2 + i * p;
    sh.lineTo(z + p, 0);
    sh.lineTo(z + p * 0.25, 0.0009);
    sh.lineTo(z, 0);
  }
  sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, {depth: 0.0026, bevelEnabled: false});
  g.translate(0, 0, -0.0013);
  // shape x -> world z, shape y -> world y
  g.rotateY(Math.PI / 2);
  return g;
}
// a denim twill texture for the cloth, with a chalk line where the seam runs
function clothTex() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = COL.cloth;
  g.fillRect(0, 0, 512, 512);
  for (let i = -512; i < 1024; i += 8) {
    g.strokeStyle = i % 12 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.05)';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i + 512, 512);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
// lettering for the arm
function badgeTex() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 160;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 1024, 160);
  g.fillStyle = '#efe7d6';
  g.font = '700 92px Inter, Arial, sans-serif';
  g.textBaseline = 'middle';
  g.fillText('PESPUNTE', 30, 84);
  g.fillStyle = COL.accent;
  g.fillRect(560, 46, 10, 76);
  g.fillStyle = '#efe7d6';
  g.font = '500 54px "JetBrains Mono", monospace';
  g.fillText('301 · 3.0 MM', 600, 88);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function buildMachine() {
  const M = {
    body: new THREE.MeshPhysicalMaterial({color: COL.body, roughness: 0.42, metalness: 0.05, clearcoat: 0.55, clearcoatRoughness: 0.3}),
    steel: new THREE.MeshStandardMaterial({color: '#c4c8cd', roughness: 0.3, metalness: 1, envMapIntensity: 0.6}),
    chrome: new THREE.MeshStandardMaterial({color: '#dfe2e6', roughness: 0.2, metalness: 1, envMapIntensity: 0.7}),
    dark: new THREE.MeshStandardMaterial({color: '#2a2c30', roughness: 0.5, metalness: 0.4}),
    brass: new THREE.MeshStandardMaterial({color: '#b58d43', roughness: 0.35, metalness: 0.9}),
    belt: new THREE.MeshStandardMaterial({color: '#1d1e21', roughness: 0.8}),
    cream: new THREE.MeshStandardMaterial({color: '#efe7d6', roughness: 0.6}),
    cloth: new THREE.MeshStandardMaterial({map: clothTex(), roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -1}),
    thread: new THREE.MeshStandardMaterial({color: COL.thread, roughness: 0.55}),
    bobbin: new THREE.MeshStandardMaterial({color: COL.bobbin, roughness: 0.6}),
    spool: new THREE.MeshStandardMaterial({color: '#c9a77a', roughness: 0.7}),
    plate: new THREE.MeshStandardMaterial({color: '#dfe2e6', roughness: 0.25, metalness: 1, envMapIntensity: 0.7}),
    badge: new THREE.MeshStandardMaterial({map: badgeTex(), transparent: true, roughness: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2}),
  };
  // the working parts glow in the accent when it is their turn: each group gets its own steel
  const hot = {};
  for (const k of ['needle', 'hook', 'takeup', 'dogs']) {
    hot[k] = (k === 'hook' ? M.chrome : M.steel).clone();
    hot[k].emissive = new THREE.Color(COL.accent);
    hot[k].emissiveIntensity = 0;
  }
  // the hook's cup, the case and the bobbin get cut through the hook's axis in section; the point never is
  hot.cup = hot.hook.clone();
  const caseMat = M.dark.clone();
  const bobMat = M.bobbin.clone();
  const steelCut = M.steel.clone();
  const all = [];
  const add = (parent, geo, mat, shadow = true) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = shadow;
    m.receiveShadow = true;
    parent.add(m);
    all.push(m);
    return m;
  };
  const cyl = (r, h, seg = 32) => new THREE.CylinderGeometry(r, r, h, seg);
  const root = new THREE.Group();

  // ------------------------------------------------------------ the cast body
  const body = new THREE.Group();
  root.add(body);
  const bedW = BED.x1 - BED.x0;
  // the bed: one casting, its top just under the throat plate
  add(body, new RoundedBoxGeometry(BED.x1 - BED.x0, -BED.y0 - 0.0004, BED.z1 - BED.z0, 4, 0.008), M.body).position.set((BED.x1 + BED.x0) / 2, (BED.y0 - 0.0004) / 2, 0);
  // the pillar, the arm, the head
  add(body, new RoundedBoxGeometry(0.085, 0.215, 0.07, 4, 0.016), M.body).position.set(0.235, 0.1, -0.006);
  add(body, new RoundedBoxGeometry(0.31, 0.066, 0.064, 4, 0.02), M.body).position.set(0.1, 0.205, -0.002);
  add(body, new RoundedBoxGeometry(0.07, 0.19, 0.066, 4, 0.014), M.body).position.set(-0.004, 0.153, -0.002);
  // the arm's lettering
  const bd = add(body, new THREE.PlaneGeometry(0.15, 0.0234), M.badge, false);
  bd.position.set(0.11, 0.205, 0.0302);
  const bodyMeshes = all.slice().filter((m) => m.material === M.body);
  // the throat plate and the slide plate (steel, flush with the bed)
  add(root, throatGeo(), M.plate);
  const slide = add(root, new THREE.BoxGeometry(0.05, 0.0018, 0.03), M.plate);
  slide.position.set(0, -0.0009, 0.048);

  // ------------------------------------------------------------ main shaft, handwheel, crank, link
  const shaft = new THREE.Group();
  shaft.position.set(0, S.crankY, 0);
  root.add(shaft);
  const sh = add(shaft, cyl(0.0055, 0.29, 20), M.steel);
  sh.rotation.z = Math.PI / 2;
  sh.position.x = 0.15;
  // the handwheel: a rim, spokes and a hub, outside the pillar
  const wheel = new THREE.Group();
  wheel.position.x = 0.298;
  shaft.add(wheel);
  const rim = add(wheel, new THREE.TorusGeometry(0.046, 0.0075, 16, 64), M.cream);
  rim.rotation.y = Math.PI / 2;
  const disc = add(wheel, cyl(0.044, 0.008, 64), M.cream);
  disc.rotation.z = Math.PI / 2;
  const hubW = add(wheel, cyl(0.014, 0.022, 32), M.dark);
  hubW.rotation.z = Math.PI / 2;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    const dot = add(wheel, cyl(0.006, 0.01, 20), M.dark);
    dot.rotation.z = Math.PI / 2;
    dot.position.set(0.002, 0.03 * Math.cos(a), 0.03 * Math.sin(a));
  }
  const mark = add(wheel, new THREE.BoxGeometry(0.003, 0.012, 0.004), M.dark);
  mark.position.set(0.006, 0.047, 0);
  // the crank: a disc at the head end, the pin toward the needle bar
  const crank = add(shaft, cyl(0.022, 0.008, 40), M.steel);
  crank.rotation.z = Math.PI / 2;
  crank.position.x = 0.014;
  const pinG = add(shaft, cyl(0.0035, 0.02, 16), M.dark);
  pinG.rotation.z = Math.PI / 2;
  pinG.position.set(0.003, S.crankR, 0);
  // the link: from the crank pin down to the needle-bar joint
  const link = add(root, new RoundedBoxGeometry(0.006, 1, 0.009, 2, 0.002), M.steel);
  // pulleys on both shafts and the belt between them
  const pulleyUp = add(shaft, gearGeo(24, 0.015, 0.012), M.dark);
  pulleyUp.rotation.y = Math.PI / 2;
  pulleyUp.position.x = 0.235;
  const LOW_Y = -0.036;
  const lower = new THREE.Group();
  lower.position.set(0, LOW_Y, HOOK_C.z);
  root.add(lower);
  const ls = add(lower, cyl(0.005, 0.24, 20), M.steel);
  ls.rotation.z = Math.PI / 2;
  ls.position.x = 0.125;
  const pulleyLo = add(lower, gearGeo(24, 0.015, 0.012), M.dark);
  pulleyLo.rotation.y = Math.PI / 2;
  pulleyLo.position.x = 0.235;
  for (const s of [-1, 1]) {
    const run = add(root, new THREE.BoxGeometry(0.011, 1, 0.0025), M.belt);
    const zb = (HOOK_C.z + 0) / 2;
    const h = S.crankY - LOW_Y;
    run.scale.y = Math.hypot(h, HOOK_C.z);
    run.position.set(0.235, (S.crankY + LOW_Y) / 2, zb + s * 0.0155);
    run.rotation.x = Math.atan2(-HOOK_C.z, h);
  }
  // the bevel pair: a 2:1 drive to the vertical hook shaft
  const bevBig = add(lower, gearGeo(32, 0.011, 0.005), M.brass);
  bevBig.rotation.y = Math.PI / 2;
  bevBig.position.x = 0.0085;
  // the two feed eccentrics: lift and push
  const ecc = [];
  for (const [x, ph] of [[0.04, 0], [0.056, Math.PI / 2]]) {
    const e = add(lower, cyl(0.0105, 0.008, 32), M.brass);
    e.rotation.z = Math.PI / 2;
    e.position.set(x, 0.0025 * Math.cos(ph), 0.0025 * Math.sin(ph));
    ecc.push({m: e, x, ph});
  }

  // ------------------------------------------------------------ needle bar, needle, clamp
  const bar = new THREE.Group();
  root.add(bar);
  const barRod = add(bar, cyl(0.0034, 1, 20), M.steel);
  const clamp = add(bar, new RoundedBoxGeometry(0.009, 0.01, 0.009, 2, 0.002), M.dark);
  const screw = add(bar, cyl(0.0022, 0.006, 12), M.dark);
  screw.rotation.x = Math.PI / 2;
  const needle = new THREE.Group();
  bar.add(needle);
  // shank, blade, tip; the eye a dark slot 2.2 mm above the tip
  add(needle, lathe([[0.0001, 0], [0.00045, 0.0016], [0.00045, 0.026], [0.0009, 0.028], [0.001, 0.028], [0.001, NEEDLE_LEN], [0.0001, NEEDLE_LEN]], 20), hot.needle);
  const eye = add(needle, new THREE.BoxGeometry(0.0003, 0.0011, 0.0012), M.dark, false);
  eye.position.y = S.eyeUp;
  // bushings for the needle bar in the head
  for (const y of [0.062, 0.165]) add(root, cyl(0.0055, 0.008, 24), M.brass).position.set(0, y, 0);

  // ------------------------------------------------------------ take-up lever
  const tu = new THREE.Group();
  root.add(tu);
  const tuArm = add(tu, new RoundedBoxGeometry(0.004, 0.006, 1, 2, 0.0015), hot.takeup);
  const tuArm2 = add(tu, new RoundedBoxGeometry(0.004, 0.007, 1, 2, 0.0015), hot.takeup);
  const tuEye = add(tu, new THREE.TorusGeometry(0.0028, 0.0011, 10, 24), hot.takeup);
  tuEye.rotation.y = Math.PI / 2;
  const tuHub = add(tu, cyl(0.0055, 0.006, 24), hot.takeup);
  tuHub.rotation.z = Math.PI / 2;
  const rocker = add(root, new RoundedBoxGeometry(0.004, 0.004, 1, 2, 0.0012), M.steel);
  const fPin = add(root, cyl(0.003, 0.012, 16), M.dark);
  fPin.rotation.z = Math.PI / 2;
  fPin.position.set(-0.003, TU.F.y, TU.F.z);
  // the thread path's fixed guides: spool pin, arm guide, tension discs, head guide
  const spool = new THREE.Group();
  spool.position.set(0.17, 0.238, -0.004);
  root.add(spool);
  add(spool, cyl(0.0025, 0.07, 12), M.steel).position.y = 0.03;
  add(spool, lathe([[0.004, 0], [0.016, 0], [0.016, 0.003], [0.0135, 0.004], [0.0135, 0.046], [0.016, 0.047], [0.016, 0.05], [0.004, 0.05]], 40), M.spool).position.y = 0.002;
  const wind = add(spool, cyl(0.0148, 0.042, 40), M.thread);
  wind.position.y = 0.027;
  const SPOOL_OUT = new V3(0.17 - 0.016, 0.265, -0.004);
  const GUIDE_ARM = new V3(0.02, 0.239, 0.0);
  const TENSION = new V3(-0.02, 0.19, 0.035);
  const tdisc = add(root, cyl(0.009, 0.003, 32), M.chrome);
  tdisc.rotation.x = Math.PI / 2;
  tdisc.position.set(TENSION.x, TENSION.y, 0.033);
  add(root, cyl(0.009, 0.003, 32), M.chrome).rotation.x = Math.PI / 2;
  all[all.length - 1].position.set(TENSION.x, TENSION.y, 0.0375);
  const knob = add(root, cyl(0.006, 0.01, 24), M.dark);
  knob.rotation.x = Math.PI / 2;
  knob.position.set(TENSION.x, TENSION.y, 0.044);
  const GUIDE_HEAD = new V3(0, 0.066, 0.034);
  add(root, new THREE.TorusGeometry(0.0022, 0.0007, 8, 16), M.steel).position.copy(GUIDE_HEAD);
  add(root, new THREE.TorusGeometry(0.0022, 0.0007, 8, 16), M.steel).position.copy(GUIDE_ARM);

  // ------------------------------------------------------------ presser bar and foot
  const PRESS_Z = -0.012;
  const pb = add(root, cyl(0.0032, 0.075, 20), M.steel);
  pb.position.set(0, S.fabric + 0.0095 + 0.0375, PRESS_Z);
  const shank = add(root, new RoundedBoxGeometry(0.007, 0.012, 0.012, 2, 0.002), M.dark);
  shank.position.set(0, S.fabric + 0.009, PRESS_Z);
  const foot = new THREE.Group();
  foot.position.set(0, S.fabric, 0);
  root.add(foot);
  {
    // the sole: two toes either side of the needle, the toes turned up at the front
    for (const x of [-0.0045, 0.0045]) {
      const sole = add(foot, new RoundedBoxGeometry(0.0055, 0.0016, 0.024, 2, 0.0006), M.chrome);
      sole.position.set(x, 0.0008, -0.003);
      const toe = add(foot, new RoundedBoxGeometry(0.0055, 0.0016, 0.007, 2, 0.0006), M.chrome);
      toe.position.set(x, 0.0018, 0.0108);
      toe.rotation.x = -0.45;
    }
    const bridge = add(foot, new RoundedBoxGeometry(0.0145, 0.002, 0.007, 2, 0.0007), M.chrome);
    bridge.position.set(0, 0.0012, -0.0115);
    const up = add(foot, new RoundedBoxGeometry(0.006, 0.008, 0.005, 2, 0.001), M.chrome);
    up.position.set(0, 0.005, PRESS_Z);
  }

  // ------------------------------------------------------------ hook, bobbin case, bobbin
  const hook = new THREE.Group();
  hook.position.set(HOOK_C.x, 0, HOOK_C.z);
  root.add(hook);
  const HOOK_TOP = S.hookY + 0.0012;
  {
    // the cup: an open-topped drum under the point circle
    const cup = add(hook, lathe([[0.0001, HOOK_TOP - 0.011], [0.0118, HOOK_TOP - 0.011], [0.0128, HOOK_TOP - 0.0095], [0.0128, HOOK_TOP - 0.0015], [0.0122, HOOK_TOP], [0.0108, HOOK_TOP], [0.0108, HOOK_TOP - 0.009], [0.0001, HOOK_TOP - 0.009]], 56), hot.cup);
    cup.userData.cup = true;
    // the point: a tapered beak along the rim, leading in the turning direction
    const beakS = new THREE.Shape();
    beakS.moveTo(0, -0.0012);
    beakS.lineTo(0.0075, -0.0012);
    beakS.lineTo(0.0105, 0.0003);
    beakS.lineTo(0, 0.0012);
    beakS.closePath();
    const beakG = new THREE.ExtrudeGeometry(beakS, {depth: 0.0016, bevelEnabled: false});
    beakG.translate(-0.0075, 0, -0.0008);
    const beak = add(hook, beakG, hot.hook);
    // tangent at angle 0 on the circle (point at local +z): the leading direction for a positive turn is +x
    beak.position.set(0, S.hookY, S.hookR + 0.0003);
    // a hub and the vertical hook shaft with its small bevel
    const hs = add(hook, cyl(0.0035, HOOK_TOP - 0.011 - (LOW_Y + 0.011), 16), M.steel);
    hs.position.y = (HOOK_TOP - 0.011 + LOW_Y + 0.011) / 2;
    const bev = add(hook, gearGeo(16, 0.006, 0.004), M.brass);
    bev.rotation.x = Math.PI / 2;
    bev.position.y = LOW_Y + 0.0125;
  }
  // the bobbin case does not turn: a basket inside the cup with a latch, the bobbin in it
  const caseG = new THREE.Group();
  caseG.position.set(HOOK_C.x, 0, HOOK_C.z);
  root.add(caseG);
  add(caseG, lathe([[0.0001, HOOK_TOP - 0.0085], [0.0098, HOOK_TOP - 0.0085], [0.0101, HOOK_TOP - 0.008], [0.0101, HOOK_TOP - 0.0006], [0.0096, HOOK_TOP - 0.0006], [0.0096, HOOK_TOP - 0.0078], [0.0001, HOOK_TOP - 0.0078]], 48), caseMat);
  const bob = add(caseG, cyl(0.0082, 0.0062, 40), bobMat);
  bob.position.y = HOOK_TOP - 0.0043;
  const bobRim = add(caseG, cyl(0.0088, 0.0006, 40), steelCut);
  bobRim.position.y = HOOK_TOP - 0.0011;
  const bobHub = add(caseG, cyl(0.0028, 0.0066, 20), steelCut);
  bobHub.position.y = HOOK_TOP - 0.0043;
  // the tension spring and the thread's exit toward the needle
  const BOB_OUT = new V3(0.0035, HOOK_TOP - 0.0012, HOOK_C.z + 0.0094);
  const spring = add(caseG, new THREE.BoxGeometry(0.008, 0.0012, 0.0008), M.steel);
  spring.position.set(0.0035, HOOK_TOP - 0.0022, 0.0102);
  // the case's stop tab: sits in the throat plate's notch so the case cannot turn
  add(caseG, new THREE.BoxGeometry(0.003, 0.003, 0.004), M.dark).position.set(-0.0105, HOOK_TOP - 0.001, 0);

  // ------------------------------------------------------------ feed dogs and their bar
  const dogs = new THREE.Group();
  root.add(dogs);
  for (const x of [-0.0048, 0.0048]) add(dogs, dogGeo(), hot.dogs).position.set(x, -0.0009, 0);
  // the carrier: a rail under each dog running back over the hook, a cross beam behind the hook, an arm to the right
  for (const x of [-0.0048, 0.0048]) {
    const rail = add(dogs, new RoundedBoxGeometry(0.0022, 0.0018, 0.034, 2, 0.0006), M.steel);
    rail.position.set(x, -0.0037, -0.016);
  }
  const beam = add(dogs, new RoundedBoxGeometry(0.03, 0.003, 0.004, 2, 0.001), M.steel);
  beam.position.set(0.006, -0.0037, -0.033);
  const feedBar = add(dogs, new RoundedBoxGeometry(0.004, 0.003, 0.004, 2, 0.001), M.steel);
  feedBar.position.set(0.02, -0.0037, -0.033);
  const feedArm = add(dogs, new RoundedBoxGeometry(0.004, 0.004, 1, 2, 0.001), M.steel);

  // ------------------------------------------------------------ the cloth and the stitches
  const CL = {x0: -0.075, x1: 0.075, z0: -0.13, z1: 0.075};
  const cloth = add(root, new THREE.BoxGeometry(CL.x1 - CL.x0, S.fabric, CL.z1 - CL.z0), M.cloth);
  cloth.position.set((CL.x0 + CL.x1) / 2, S.fabric / 2 + 0.0001, (CL.z0 + CL.z1) / 2);
  const clothRepeat = 0.1;
  M.cloth.map.repeat.set((CL.x1 - CL.x0) / clothRepeat, (CL.z1 - CL.z0) / clothRepeat);
  const NST = 48;
  const stitchGeo = new THREE.CapsuleGeometry(0.00034, 1, 3, 8);
  const stitches = new THREE.InstancedMesh(stitchGeo, M.thread, NST);
  stitches.castShadow = true;
  stitches.frustumCulled = false;
  root.add(stitches);

  // the working thread: rebuilt as a tube every frame along the path the math gives
  const threadMesh = new THREE.Mesh(new THREE.BufferGeometry(), M.thread);
  threadMesh.castShadow = false;
  threadMesh.frustumCulled = false;
  root.add(threadMesh);
  const bobThread = new THREE.Mesh(new THREE.BufferGeometry(), M.bobbin);
  bobThread.frustumCulled = false;
  root.add(bobThread);
  const tube = (mesh, pts, r, seg) => {
    mesh.geometry.dispose();
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    mesh.geometry = new THREE.TubeGeometry(curve, seg, r, 6, false);
  };

  // ------------------------------------------------------------ display modes
  const CLIP = new THREE.Plane(new V3(0, 0, -1), 0.004);
  const CLIP_HOOK = new THREE.Plane(new V3(0, 0, -1), HOOK_C.z);
  let xrayNow = -1;
  let sectionNow = null;
  const setXray = (k) => {
    if (Math.abs(k - xrayNow) < 1e-3) return;
    xrayNow = k;
    M.body.transparent = k > 0.001;
    M.body.opacity = 1 - 0.82 * k;
    M.body.depthWrite = k < 0.5;
    M.body.needsUpdate = true;
    M.badge.opacity = 1 - k;
    M.cloth.transparent = k > 0.001;
    M.cloth.opacity = 1 - 0.6 * k;
    M.cloth.depthWrite = k < 0.5;
    M.cloth.needsUpdate = true;
    for (const m of bodyMeshes) m.castShadow = k < 0.5;
  };
  const setSection = (on) => {
    if (on === sectionNow) return;
    sectionNow = on;
    for (const m of [M.body, M.badge, M.cloth, M.plate, hot.dogs]) {
      m.clippingPlanes = on ? [CLIP] : null;
      m.side = on ? THREE.DoubleSide : THREE.FrontSide;
      m.needsUpdate = true;
    }
    for (const m of [hot.cup, caseMat, bobMat, steelCut]) {
      m.clippingPlanes = on ? [CLIP_HOOK] : null;
      m.side = on ? THREE.DoubleSide : THREE.FrontSide;
      m.needsUpdate = true;
    }
  };

  const q = new THREE.Quaternion();
  const mtx = new THREE.Matrix4();
  const UPY = new V3(0, 1, 0);
  const UPZ = new V3(0, 0, 1);
  const out = {};
  /** TH total main-shaft angle (rad); xray 0..1; section; hot {needle, hook, takeup, dogs} 0..1 */
  const update = ({TH = 0, xray = 0, section = false, glow = {}} = {}) => {
    setXray(xray);
    setSection(section);
    for (const k in hot) hot[k].emissiveIntensity = 0.32 * (glow[k === 'cup' ? 'hook' : k] ?? 0);
    const th = wrap2pi(TH);
    shaft.rotation.x = TH;
    lower.rotation.x = TH;
    // the link and the needle bar
    const p = crankPin(th);
    const pin = new V3(0.002, p.y, p.z);
    const tipY = needleY(th);
    const jY = tipY + BAR_LEN;
    const joint = new V3(0, jY, 0);
    const lk = new V3().subVectors(joint, pin);
    link.scale.y = lk.length();
    link.position.copy(pin).addScaledVector(lk, 0.5);
    link.quaternion.setFromUnitVectors(UPY, lk.normalize());
    const clampY = tipY + NEEDLE_LEN + 0.004;
    barRod.scale.y = jY - clampY;
    barRod.position.y = (jY + clampY) / 2;
    clamp.position.y = clampY;
    screw.position.set(0, clampY, 0.005);
    needle.position.y = tipY;
    // the take-up lever: hub on the pin, through B, out to the eye; the rocker from F to B
    const b = takeupB(th);
    const e = takeupEye(th);
    const hub = new V3(-0.004, p.y, p.z);
    const B = new V3(-0.004, b.y, b.z);
    const E = new V3(-0.004, e.y, e.z);
    tuHub.position.copy(hub);
    const seg = (m, A, Bv) => {
      const d = new V3().subVectors(Bv, A);
      m.scale.z = d.length() + 0.004;
      m.position.copy(A).addScaledVector(d, 0.5);
      m.quaternion.setFromUnitVectors(UPZ, d.normalize());
    };
    seg(tuArm, hub, E);
    seg(tuArm2, B, hub);
    tuEye.position.copy(E);
    const fb = new V3().subVectors(B, new V3(-0.004, TU.F.y, TU.F.z));
    rocker.scale.z = fb.length();
    rocker.position.set(-0.004, TU.F.y, TU.F.z).addScaledVector(fb, 0.5);
    rocker.quaternion.setFromUnitVectors(UPZ, fb.normalize());
    // the hook: twice the shaft
    const phi = hookAngle(TH);
    hook.rotation.y = phi;
    // feed dogs and the eccentric straps
    const dy = dogY(th);
    const dz = dogZ(th);
    dogs.position.set(0, dy, dz);
    const eW = new V3(0.04, LOW_Y + 0.0025 * Math.cos(TH), HOOK_C.z + 0.0025 * Math.sin(TH));
    const fa = new V3().subVectors(new V3(0.021, dy - 0.0037, dz - 0.033), eW);
    feedArm.position.copy(eW).addScaledVector(fa, 0.5).sub(dogs.position);
    feedArm.scale.z = fa.length();
    feedArm.quaternion.setFromUnitVectors(UPZ, fa.normalize());
    // the cloth slides away from the operator by the feed
    const feed = feedTotal(TH);
    M.cloth.map.offset.y = -(feed / clothRepeat);
    spool.rotation.y = -TH * 0.04;
    // holes: one per stitch at TH_IN, then carried back with the cloth
    const rev = Math.floor(TH / TAU);
    const latest = th >= TH_IN ? rev : rev - 1;
    const holeZ = (k) => -(feed - feedTotal(k * TAU + TH_IN));
    const zL = holeZ(latest);
    let n = 0;
    const YT = S.fabric + 0.0003;
    for (let k = latest; k > latest - NST && n < NST; k--) {
      const za = holeZ(k);
      const zb = holeZ(k - 1);
      if (zb < CL.z0 + 0.004) break;
      const len = za - zb;
      mtx.compose(new V3(0, YT, (za + zb) / 2), q.setFromAxisAngle(new V3(1, 0, 0), Math.PI / 2), new V3(1, Math.max(0.0001, len - 0.0007), 1));
      stitches.setMatrixAt(n++, mtx);
    }
    stitches.count = n;
    stitches.instanceMatrix.needsUpdate = true;
    // the working upper thread: spool, arm guide, tension, take-up eye, head guide, needle-bar guide, the eye
    const eyeP = new V3(0, tipY + S.eyeUp, 0.0004);
    const pts = [SPOOL_OUT, GUIDE_ARM, new V3(-0.012, 0.21, 0.03), new V3(TENSION.x, TENSION.y, 0.0355), new V3(-0.012, 0.18, 0.04), E.clone(), new V3(-0.002, 0.1, 0.035), GUIDE_HEAD, new V3(0, clampY - 0.002, 0.0045), new V3(0, eyeP.y + 0.004, 0.0012), eyeP];
    const L = loopAt(th);
    const holeTop = new V3(0, S.fabric, zL);
    const holeBot = new V3(0, -0.0012, zL);
    // the loop: from the eye, over the case along the hook point's path, back under it, up to the hole
    if (L.caught > 0 && (L.tight < 1)) {
      const sweep = L.tight > 0 ? LOOP_OFF : Math.max(0.05, wrap2pi(hookAngle(TH)) % TAU);
      const shrink = L.tight > 0 ? 1 - Math.pow(L.tight, 0.7) : 1;
      const R = S.hookR + 0.0006;
      const at = (a, y, r = R) => new V3(HOOK_C.x + r * Math.sin(a) * shrink, y * shrink + (1 - shrink) * holeBot.y, HOOK_C.z + r * Math.cos(a) * shrink + (1 - shrink) * (zL - HOOK_C.z));
      const lp = [];
      const N = 18;
      if (L.tight === 0) lp.push(new V3(0, eyeP.y - 0.0005, -0.0008));
      for (let i = 0; i <= N; i++) lp.push(at((sweep * i) / N, S.hookY + 0.0006));
      lp.push(at(sweep + 0.12, S.hookY - 0.004, R + 0.0012));
      for (let i = N; i >= 0; i--) lp.push(at((sweep * i) / N, HOOK_TOP - 0.0125, R + 0.0016));
      lp.push(new V3(0, -0.004, zL + 0.0008));
      pts.push(...lp, holeBot, holeTop);
    } else {
      pts.push(new V3(0, Math.min(eyeP.y - 0.001, S.fabric + 0.0015), 0.0006), holeTop);
    }
    // the curve must not double back on itself: drop points closer than 0.3 mm
    const clean = [pts[0]];
    for (const v of pts.slice(1)) if (v.distanceTo(clean[clean.length - 1]) > 0.0003) clean.push(v);
    tube(threadMesh, clean, 0.0004, 300);
    // the bobbin thread: out of the case, up to the hole, the interlock under the cloth
    tube(bobThread, [BOB_OUT, new V3(0.002, -0.0025, (BOB_OUT.z + zL) / 2 + 0.002), new V3(0, -0.0006, zL), new V3(0, S.fabric * 0.5, zL - 0.0004)], 0.0003, 40);
    out.feed = feed;
    out.tipY = tipY;
    out.eye = E;
    out.phi = phi;
    out.dogY = dy;
    out.stitches = Math.max(0, latest);
  };
  update();
  return {root, update, M, all, out, CLIP, parts: {needle, bar, tu, hook, caseG, dogs, wheel, shaft, lower, foot, spool}, HOOK_TOP, LOW_Y, CL};
}

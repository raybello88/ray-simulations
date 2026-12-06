// A heat-exchanger espresso machine with an E61 group, built from code in metres, its front facing +x and its side
// to the camera (+z), so the section cut (keep z <= 0) slices it down the middle: the copper boiler with its water
// and steam, the heat exchanger tube running through it, the two thermosiphon pipes up to the chromed group, the
// group's bore and pre-infusion chamber, the portafilter, basket and puck, the cup on the drip tray, the rotary pump
// and its motor, the tank, the element, the two gauges. Water in every pipe is drawn moving at its real speed.
// update(s) poses all of it from the sim's readout.
import * as THREE from 'three';
import {E} from './espresso.js';

const V3 = THREE.Vector3;
const TAU = Math.PI * 2;
export const GX = 0.262; // group axis
export const SY = 0.214; // shower screen, basket rim
export const BOIL = {x0: -0.165, x1: 0.135, y: 0.255, r: 0.072, wl: 0.284};
export const HXY = BOIL.y - 0.014;
export const CASE = {x0: -0.215, x1: 0.195, y0: 0.03, y1: 0.385, z: 0.16};
export const TRAY_Y = 0.068;
export const CUP = {x: GX, y: TRAY_Y, h: 0.062, ri: 0.028};
export const PUMP_Y = 0.085;
const BASKET_B = 0.19; // basket floor
const PUCK_TOP = BASKET_B + E.L;
const SPOUT_Y = 0.152;
export const COL = {
  steel: '#a9adb2', chrome: '#cfd3d7', copper: '#b8734a', brass: '#b39556', black: '#2d2c2b', cut: '#e9c9a8', accent: '#e3562a',
};

const latheY = (prof, seg = 64) => new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), seg);
const latheX = (prof, seg = 64) => {
  const g = latheY(prof, seg);
  g.rotateZ(-Math.PI / 2);
  return g;
};
const rodX = (r, x0, x1, seg = 32) => latheX([[0, x0], [r, x0], [r, x1], [0, x1]], seg);
const curve = (pts) => new THREE.CatmullRomCurve3(pts.map((p) => new V3(...p)), false, 'centripetal');

// water moving through a pipe: bands that travel along the tube's length at the water's speed, coloured cold to hot
const FLOW_VERT = /* glsl */ `
  #include <clipping_planes_pars_vertex>
  varying float vU; varying float vRim;
  void main(){
    vU = uv.x;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    vec3 n = normalize(normalMatrix * normal);
    vRim = abs(dot(n, normalize(-mvPosition.xyz)));
    #include <clipping_planes_vertex>
    gl_Position = projectionMatrix * mvPosition;
  }`;
const FLOW_FRAG = /* glsl */ `
  #include <clipping_planes_pars_fragment>
  uniform vec3 uC0; uniform vec3 uC1; uniform float uK; uniform float uPhase; uniform float uLen; uniform float uPer;
  varying float vU; varying float vRim;
  void main(){
    #include <clipping_planes_fragment>
    vec3 c = mix(uC0, uC1, vU);
    float ph = fract(vU * uLen / uPer - uPhase);
    float band = smoothstep(0.0, 0.08, ph) * (1.0 - smoothstep(0.08, 0.6, ph));
    c *= 0.8 + 0.32 * band;
    float a = uK * (0.5 + 0.3 * (1.0 - vRim) + 0.2 * band);
    gl_FragColor = vec4(min(c, vec3(0.98)), a);
  }`;
// the coffee falling from a spout: streaks running down
const STREAM_FRAG = /* glsl */ `
  uniform vec3 uC; uniform float uK; uniform float uPhase;
  varying float vU; varying float vRim;
  void main(){
    float ph = fract(vU * 9.0 + uPhase);
    float a = uK * (0.75 + 0.25 * smoothstep(0.2, 0.5, ph) * (1.0 - smoothstep(0.5, 0.9, ph)));
    vec3 c = uC * (0.75 + 0.45 * vRim);
    gl_FragColor = vec4(min(c, vec3(0.98)), a);
  }`;
const STREAM_VERT = /* glsl */ `
  varying float vU; varying float vRim;
  void main(){
    vU = uv.y;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vec3 n = normalize(normalMatrix * normal);
    vRim = abs(dot(n, normalize(-mv.xyz)));
    gl_Position = projectionMatrix * mv;
  }`;

function gaugeTex(title, max, red) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#f7f3ec';
  x.beginPath();
  x.arc(128, 128, 126, 0, TAU);
  x.fill();
  x.strokeStyle = '#2a2521';
  const a0 = (-225 * Math.PI) / 180;
  const span = (270 * Math.PI) / 180;
  x.lineWidth = 10;
  x.strokeStyle = '#e3562a';
  x.beginPath();
  x.arc(128, 128, 100, a0 + (red[0] / max) * span, a0 + (red[1] / max) * span);
  x.stroke();
  x.strokeStyle = '#2a2521';
  for (let i = 0; i <= max * 2; i++) {
    const a = a0 + (i / (max * 2)) * span;
    const big = i % 2 === 0;
    x.lineWidth = big ? 4 : 2;
    x.beginPath();
    x.moveTo(128 + Math.cos(a) * (big ? 84 : 92), 128 + Math.sin(a) * (big ? 84 : 92));
    x.lineTo(128 + Math.cos(a) * 106, 128 + Math.sin(a) * 106);
    x.stroke();
    if (big && (max <= 4 || i % 4 === 0)) {
      x.fillStyle = '#2a2521';
      x.font = 'bold 26px sans-serif';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillText(String(i / 2), 128 + Math.cos(a) * 64, 128 + Math.sin(a) * 64);
    }
  }
  x.font = 'bold 20px sans-serif';
  x.fillText(title, 128, 186);
  x.font = '18px sans-serif';
  x.fillText('bar', 128, 210);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function grateTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 16;
  const x = c.getContext('2d');
  x.fillStyle = '#cfd3d7';
  x.fillRect(0, 0, 256, 16);
  x.fillStyle = '#3b3a38';
  for (let i = 0; i < 16; i++) x.fillRect(i * 16 + 4, 0, 8, 16);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, 14);
  return t;
}

export function buildMachine() {
  const root = new THREE.Group();
  // the section keeps z <= c; off is c = 100 (same programs, nothing recompiles on the toggle)
  const cutPlane = new THREE.Plane(new V3(0, 0, -1), 100);
  const clip = [cutPlane];
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({color, roughness: 0.45, metalness: 0.6, envMapIntensity: 0.55, clippingPlanes: clip, ...o});
  const M = {
    steel: std(COL.steel, {roughness: 0.38, metalness: 0.75}),
    chrome: std(COL.chrome, {roughness: 0.22, metalness: 0.9, envMapIntensity: 0.6}),
    copper: std(COL.copper, {roughness: 0.45, metalness: 0.75}),
    copperIn: std('#9c5c38', {roughness: 0.55, metalness: 0.6, side: THREE.DoubleSide}),
    brass: std(COL.brass, {roughness: 0.45, metalness: 0.7}),
    black: std(COL.black, {roughness: 0.5, metalness: 0.15}),
    motor: std('#3e4247', {roughness: 0.5, metalness: 0.5, side: THREE.DoubleSide}),
    puck: std('#7a5236', {roughness: 0.95, metalness: 0, side: THREE.DoubleSide}),
    cup: std('#e2dbd1', {roughness: 0.32, metalness: 0, envMapIntensity: 0.4}),
    cupRim: std('#8f8479', {roughness: 0.4, metalness: 0}),
    coffee: std('#3a1d10', {roughness: 0.25, metalness: 0, side: THREE.DoubleSide}),
    crema: std('#b57a46', {roughness: 0.6, metalness: 0, side: THREE.DoubleSide}),
    tray: std(COL.steel, {roughness: 0.38, metalness: 0.75, side: THREE.DoubleSide}),
    winding: std('#a8623a', {roughness: 0.5, metalness: 0.7, side: THREE.DoubleSide}),
    water: std('#5d9bd0', {roughness: 0.1, metalness: 0, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide}),
    tank: std('#bcd7e8', {roughness: 0.15, metalness: 0, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide}),
    heater: std('#6d5f55', {roughness: 0.5, metalness: 0.5, emissive: '#ff5a1f', emissiveIntensity: 0}),
    rotor: new THREE.MeshStandardMaterial({color: '#c9b37a', roughness: 0.4, metalness: 0.7}),
    lever: new THREE.MeshStandardMaterial({color: COL.chrome, roughness: 0.22, metalness: 0.9, envMapIntensity: 0.6}),
    ball: new THREE.MeshStandardMaterial({color: COL.black, roughness: 0.45, metalness: 0.1}),
    bubble: new THREE.MeshBasicMaterial({color: '#f4f9fd', transparent: true, opacity: 0.8, depthWrite: false}),
    grate: std('#ffffff', {map: grateTex(), roughness: 0.35, metalness: 0.8}),
    cut: new THREE.MeshBasicMaterial({color: COL.cut, side: THREE.BackSide, clippingPlanes: clip}),
    glass: new THREE.MeshStandardMaterial({color: '#e6eef3', roughness: 0.1, metalness: 0, transparent: true, opacity: 0.13, depthWrite: false, envMapIntensity: 1.1, side: THREE.DoubleSide}),
  };
  const cuts = [];
  const shells = []; // meshes that turn to glass: [mesh, its solid material]
  const nearCase = []; // panels that leave in the section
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
  const box = (w, h, d, x, y, z, mat, o) => {
    const m = add(new THREE.BoxGeometry(w, h, d), mat, root, o);
    m.position.set(x, y, z);
    if (m.userData.cut) m.userData.cut.position.copy(m.position);
    return m;
  };
  const place = (m, x, y, z) => {
    m.position.set(x, y, z);
    if (m.userData.cut) m.userData.cut.position.copy(m.position);
    return m;
  };

  // ------------------------------------------------------------ the case
  const T = 0.002;
  const {x0, x1, y0, y1, z} = CASE;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const caseO = {cut: true, glass: true};
  box(x1 - x0, T, 2 * z, cx, y1, 0, M.steel, caseO); // top
  box(x1 - x0, T, 2 * z, cx, y0, 0, M.steel, caseO); // base
  box(T, y1 - y0, 2 * z, x1, cy, 0, M.steel, caseO); // front
  box(T, y1 - y0, 2 * z, x0, cy, 0, M.steel, caseO); // back
  box(x1 - x0, y1 - y0, T, cx, cy, -z, M.steel, caseO); // far side
  nearCase.push(box(x1 - x0, y1 - y0, T, cx, cy, z, M.steel, caseO)); // near side
  // cup rail on top, feet
  for (const zz of [-z + 0.012, z - 0.012]) {
    const r = add(rodX(0.004, x0 + 0.01, x1 - 0.01, 16), M.chrome, root, {glass: false});
    r.position.set(0, y1 + 0.016, zz);
    for (const xx of [x0 + 0.012, x1 - 0.012]) box(0.006, 0.016, 0.006, xx, y1 + 0.008, zz, M.chrome);
  }
  for (const xx of [x0 + 0.03, x1 - 0.03])
    for (const zz of [-z + 0.03, z - 0.03]) {
      const f = add(new THREE.CylinderGeometry(0.014, 0.016, y0, 24), M.black);
      f.position.set(xx, y0 / 2, zz);
    }

  // ------------------------------------------------------------ the boiler, its water, the element, the exchanger
  const {r: BR} = BOIL;
  const bx0 = BOIL.x0;
  const bx1 = BOIL.x1;
  const outer = [[0, bx0], [0.04, bx0 + 0.002], [0.062, bx0 + 0.007], [BR, bx0 + 0.016], [BR, bx1 - 0.016], [0.062, bx1 - 0.007], [0.04, bx1 - 0.002], [0, bx1]];
  const inner = outer.map(([r, x]) => [Math.max(0, r - 0.003), x < 0 ? x + 0.003 : x - 0.003]).reverse();
  const boiler = add(latheX([...outer, ...inner], 72), M.copper, root, {cut: true, glass: true});
  place(boiler, 0, BOIL.y, 0);
  // water to the level, as a circular segment run along the boiler
  {
    const ri = BR - 0.003;
    const h = BOIL.wl - BOIL.y;
    const a = Math.asin(h / ri);
    const pts = [];
    for (let i = 0; i <= 48; i++) {
      const t = Math.PI - a + (i / 48) * (Math.PI + 2 * a);
      pts.push(new THREE.Vector2(Math.cos(t) * ri, Math.sin(t) * ri));
    }
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts), {depth: bx1 - bx0 - 0.03, bevelEnabled: false, curveSegments: 1});
    g.rotateY(Math.PI / 2);
    const w = add(g, M.water, root, {cast: false});
    w.position.set(bx0 + 0.015, BOIL.y, 0);
    w.renderOrder = 1;
  }
  // the element: a U of sheathed wire along the floor of the boiler
  const elY = BOIL.y - 0.045;
  const heater = add(new THREE.TubeGeometry(curve([[bx0 - 0.012, elY, -0.022], [0.0, elY, -0.022], [0.07, elY, -0.02], [0.088, elY, 0], [0.07, elY, 0.02], [0.0, elY, 0.022], [bx0 - 0.012, elY, 0.022]]), 80, 0.0045, 12), M.heater, root, {cast: false});
  // the exchanger: a copper tube right through the boiler, open to the thermosiphon at the front
  const hxO = add(latheX([[0.018, bx0 + 0.015], [0.02, bx0 + 0.015], [0.02, bx1 + 0.01], [0.018, bx1 + 0.01]], 48), M.copperIn, root, {cast: false});
  place(hxO, 0, HXY, 0);
  // bubbles from the element while it heats: each rises on its own seed
  const NB = 36;
  const bub = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), M.bubble, NB);
  bub.frustumCulled = false;
  root.add(bub);
  const seeds = Array.from({length: NB}, (_, i) => {
    const h = (n) => {
      const s = Math.sin((i + 1) * 12.9898 + n * 78.233) * 43758.5453;
      return s - Math.floor(s);
    };
    return {x: bx0 + 0.02 + h(1) * 0.2, z: (h(2) - 0.5) * 0.05, ph: h(3), sp: 0.7 + h(4) * 0.6, r: 0.0015 + h(5) * 0.002};
  });
  // the pressurestat on top of the boiler, with its pipe
  const ps = box(0.04, 0.026, 0.04, -0.09, y1 - 0.03, -0.07, M.motor);
  add(new THREE.TubeGeometry(curve([[-0.09, y1 - 0.043, -0.07], [-0.09, BOIL.y + BR + 0.02, -0.06], [-0.09, BOIL.y + BR - 0.002, -0.04]]), 20, 0.003, 8), M.copper);

  // ------------------------------------------------------------ the E61 group
  const grp = new THREE.Group();
  grp.position.x = GX;
  root.add(grp);
  // one closed brass-and-chrome body: outside up, then the bore and the pre-infusion chamber back down
  const gOut = [[0.031, SY], [0.047, SY], [0.047, SY + 0.016], [0.041, SY + 0.02], [0.04, 0.262], [0.045, 0.27], [0.045, 0.298], [0.04, 0.31], [0.03, 0.322], [0.022, 0.326], [0.022, 0.342], [0.013, 0.346], [0, 0.348]];
  const gIn = [[0, 0.338], [0.009, 0.338], [0.009, 0.262], [0.022, 0.262], [0.022, 0.244], [0.009, 0.244], [0.009, SY + 0.012], [0.031, SY + 0.012]];
  add(latheY([...gOut, ...gIn], 72), M.chrome, grp, {cut: true, glass: true});
  // the neck into the front panel, where both thermosiphon pipes enter
  const neck = add(latheX([[0, CASE.x1 - GX], [0.028, CASE.x1 - GX], [0.028, -0.03], [0, -0.03]], 48), M.chrome, grp, {cut: true, glass: true});
  place(neck, 0, 0.29, 0);
  // valve stem (rises with the cam) and the pre-infusion spring around it
  const stem = add(new THREE.CylinderGeometry(0.0035, 0.0035, 0.1, 16), M.steel, grp, {cast: false});
  const spring = [];
  for (let i = 0; i <= 120; i++) {
    const a = (i / 120) * TAU * 5;
    spring.push([Math.cos(a) * 0.015, 0.245 + (i / 120) * 0.016, Math.sin(a) * 0.015]);
  }
  add(new THREE.TubeGeometry(curve(spring), 200, 0.0012, 6), M.steel, grp, {cast: false});
  // shower screen
  const shower = add(new THREE.CylinderGeometry(0.03, 0.03, 0.0015, 48), M.steel, grp, {cast: false});
  shower.position.y = SY + 0.001;
  // the lever: on a cam at the top, it swings in the y-z plane, down = closed, up = open
  const lever = new THREE.Group();
  lever.position.set(0.012, 0.335, 0);
  grp.add(lever);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.006, 0.1, 16), M.lever);
  arm.position.y = 0.05;
  arm.castShadow = true;
  lever.add(arm);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.012, 24, 16), M.ball);
  ball.position.y = 0.104;
  ball.castShadow = true;
  lever.add(ball);
  const cam = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.022, 24), M.lever);
  cam.rotation.x = Math.PI / 2;
  cam.castShadow = true;
  lever.add(cam);

  // ------------------------------------------------------------ portafilter, basket, puck
  const pf = new THREE.Group();
  pf.position.x = GX;
  root.add(pf);
  add(latheY([[0, BASKET_B - 0.001], [0.026, BASKET_B - 0.001], [0.0305, BASKET_B + 0.006], [0.0315, SY - 0.002], [0.035, SY - 0.002], [0.035, SY], [0.0303, SY], [0.0293, BASKET_B + 0.007], [0.025, BASKET_B + 0.0005], [0, BASKET_B + 0.0005]], 64), M.steel, pf, {cut: true});
  add(latheY([[0, 0.176], [0.03, 0.176], [0.038, 0.186], [0.04, SY - 0.004], [0.044, SY - 0.004], [0.044, SY - 0.0005], [0.033, SY - 0.0005], [0.033, BASKET_B + 0.004], [0.028, BASKET_B - 0.004], [0, BASKET_B - 0.004]], 64), M.chrome, pf, {cut: true, glass: true});
  for (const s of [-1, 1]) {
    const ear = add(new THREE.BoxGeometry(0.014, 0.008, 0.012), M.chrome, pf);
    ear.position.set(0, SY - 0.004, s * 0.046);
  }
  add(latheY([[0, 0.166], [0.012, 0.166], [0.013, 0.176], [0, 0.176]], 32), M.chrome, pf, {cut: true});
  for (const s of [-1, 1]) {
    const sp = add(latheY([[0, SPOUT_Y], [0.0035, SPOUT_Y], [0.006, 0.168], [0, 0.168]], 24), M.chrome, pf, {cut: true});
    place(sp, 0, 0, s * 0.011);
  }
  const handle = add(new THREE.CylinderGeometry(0.012, 0.009, 0.13, 24), M.black, pf);
  handle.rotation.z = Math.PI / 2 + 0.12;
  handle.position.set(0.105, 0.191, 0);
  const shank = add(new THREE.CylinderGeometry(0.007, 0.007, 0.03, 16), M.chrome, pf);
  shank.rotation.z = Math.PI / 2 + 0.12;
  shank.position.set(0.045, 0.197, 0);
  const puck = add(new THREE.CylinderGeometry(0.0285, 0.0283, E.L, 48), M.puck, pf, {cast: false});
  place(puck, 0, BASKET_B + E.L / 2 + 0.0005, 0);
  // headspace water: from the puck up through the shower into the group's chamber
  const headH = SY + 0.012 - PUCK_TOP;
  const head = add(new THREE.CylinderGeometry(0.0284, 0.0284, 1, 48), M.water, pf, {cast: false});
  head.renderOrder = 1;

  // ------------------------------------------------------------ the cup and the coffee
  const cupG = new THREE.Group();
  cupG.position.set(CUP.x, CUP.y, 0);
  root.add(cupG);
  const h = CUP.h;
  add(latheY([[0, 0], [0.023, 0], [0.026, 0.003], [0.031, 0.02], [0.0335, h], [0.0305, h], [0.0285, 0.02], [0.0245, 0.0075], [0, 0.007]], 64), M.cup, cupG, {cut: true});
  const rim = add(new THREE.TorusGeometry(0.032, 0.0012, 8, 64), M.cupRim, cupG, {cast: false});
  rim.rotation.x = Math.PI / 2;
  rim.position.y = h;
  const cupH = add(new THREE.TorusGeometry(0.014, 0.0035, 12, 32, Math.PI * 1.2), M.cup, cupG);
  cupH.position.set(0.035, h * 0.55, 0);
  cupH.rotation.z = -Math.PI * 0.6;
  const liq = add(new THREE.CylinderGeometry(1, 1, 1, 48), M.coffee, cupG, {cast: false});
  const crema = add(new THREE.CylinderGeometry(1, 1, 1, 48), M.crema, cupG, {cast: false});
  // two streams from the spouts
  const stU = {uC: {value: new THREE.Color('#3a1d10')}, uK: {value: 0}, uPhase: {value: 0}};
  const streamMat = new THREE.ShaderMaterial({vertexShader: STREAM_VERT, fragmentShader: STREAM_FRAG, uniforms: stU, transparent: true, depthWrite: false});
  const streams = [-1, 1].map((s) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 12, 1, true), streamMat);
    m.position.z = s * 0.011;
    m.renderOrder = 3;
    m.frustumCulled = false;
    root.add(m);
    return m;
  });

  // ------------------------------------------------------------ drip tray
  // the drip tray: an open steel pan under the grate
  box(0.25, 0.002, 0.26, 0.235, 0.036, 0, M.tray);
  for (const s of [-1, 1]) box(0.25, 0.03, 0.002, 0.235, 0.05, s * 0.13, M.tray);
  for (const xx of [0.111, 0.359]) box(0.002, 0.03, 0.26, xx, 0.05, 0, M.tray);
  box(0.24, 0.002, 0.25, 0.235, TRAY_Y - 0.001, 0, M.grate, {cut: true});

  // ------------------------------------------------------------ pump, motor, tank
  const head2 = add(latheX([[0, -0.168], [0.027, -0.168], [0.027, -0.128], [0, -0.128]], 48), M.brass, root, {cut: true, glass: true});
  place(head2, 0, PUMP_Y, 0);
  const motor = add(latheX([[0, -0.124], [0.034, -0.124], [0.04, -0.118], [0.04, -0.03], [0.034, -0.02], [0, -0.02]], 48), M.motor, root, {glass: true});
  place(motor, 0, PUMP_Y, 0);
  // inside the motor can: the copper windings and the shaft through to the pump
  const wind = add(latheX([[0.024, -0.112], [0.035, -0.112], [0.035, -0.032], [0.024, -0.032]], 40), M.winding, root, {cast: false});
  place(wind, 0, PUMP_Y, 0);
  box(0.11, 0.008, 0.07, -0.08, PUMP_Y - 0.046, 0, M.steel); // mount
  const rotor = new THREE.Group();
  rotor.position.set(-0.148, PUMP_Y, 0);
  root.add(rotor);
  rotor.add(new THREE.Mesh(rodX(0.013, -0.016, 0.016), M.rotor));
  for (let i = 0; i < 4; i++) {
    const v = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.022, 0.002), M.rotor);
    const a = (i / 4) * Math.PI;
    v.rotation.x = a;
    rotor.add(v);
  }
  const tankW = add(new THREE.BoxGeometry(0.034, 0.18, 0.24), M.water, root, {cast: false});
  tankW.position.set(-0.192, 0.21, 0);
  const tank = box(0.04, 0.245, 0.26, -0.192, 0.245, 0, M.tank, {cast: false});
  tank.renderOrder = 2;

  // ------------------------------------------------------------ pipes and the water in them
  const flows = {};
  const pipe = (key, pts, r, c0, c1, per = 0.012) => {
    const cv = curve(pts);
    add(new THREE.TubeGeometry(cv, 96, r, 14), M.copperIn, root, {cast: false});
    const u = {uC0: {value: new THREE.Color(c0)}, uC1: {value: new THREE.Color(c1)}, uK: {value: 0}, uPhase: {value: 0}, uLen: {value: cv.getLength()}, uPer: {value: per}};
    const mat = new THREE.ShaderMaterial({vertexShader: FLOW_VERT, fragmentShader: FLOW_FRAG, uniforms: u, transparent: true, depthWrite: false, clipping: true, clippingPlanes: clip});
    const m = new THREE.Mesh(new THREE.TubeGeometry(cv, 96, r * 0.72, 10), mat);
    m.renderOrder = 2;
    root.add(m);
    flows[key] = {u, area: Math.PI * (r * 0.72) ** 2, ph: 0};
  };
  const COLD = '#4e8fd0';
  const HOT = '#e0703a';
  const WARM = '#c98a63';
  pipe('cold', [[-0.19, 0.122, 0], [-0.19, 0.105, 0], [-0.176, PUMP_Y, 0], [-0.168, PUMP_Y, 0]], 0.004, COLD, COLD);
  pipe('feed', [[-0.14, PUMP_Y + 0.027, 0], [-0.14, 0.14, 0], [-0.15, 0.165, 0.0], [-0.185, 0.2, 0], [-0.185, HXY, 0], [bx0 + 0.02, HXY, 0]], 0.004, COLD, '#6f95b8');
  pipe('up', [[bx1 + 0.006, HXY + 0.012, 0], [0.152, 0.29, 0], [0.175, 0.33, 0], [0.205, 0.336, 0], [GX - 0.03, 0.336, 0], [GX - 0.012, 0.33, 0]], 0.0055, HOT, HOT);
  pipe('down', [[GX - 0.03, 0.252, 0], [0.205, 0.252, 0], [0.17, 0.25, 0], [0.152, 0.236, 0], [bx1 + 0.006, HXY - 0.01, 0]], 0.0055, WARM, '#b9906f');
  // the exchanger's own water: a core inside the tube
  {
    const cv = curve([[bx0 + 0.02, HXY, 0], [0, HXY, 0], [bx1 + 0.006, HXY, 0]]);
    const u = {uC0: {value: new THREE.Color('#6f95b8')}, uC1: {value: new THREE.Color(HOT)}, uK: {value: 0}, uPhase: {value: 0}, uLen: {value: cv.getLength()}, uPer: {value: 0.02}};
    const m = new THREE.Mesh(new THREE.TubeGeometry(cv, 64, 0.0165, 18), new THREE.ShaderMaterial({vertexShader: FLOW_VERT, fragmentShader: FLOW_FRAG, uniforms: u, transparent: true, depthWrite: false, clipping: true, clippingPlanes: clip}));
    m.renderOrder = 2;
    root.add(m);
    flows.hx = {u, area: Math.PI * 0.0165 ** 2, ph: 0};
  }
  // brew water down the group's bore to the shower
  {
    const cv = curve([[GX - 0.012, 0.33, 0], [GX, 0.322, 0], [GX, 0.28, 0], [GX, SY + 0.012, 0]]);
    const u = {uC0: {value: new THREE.Color(HOT)}, uC1: {value: new THREE.Color(HOT)}, uK: {value: 0}, uPhase: {value: 0}, uLen: {value: cv.getLength()}, uPer: {value: 0.01}};
    const m = new THREE.Mesh(new THREE.TubeGeometry(cv, 48, 0.0075, 12), new THREE.ShaderMaterial({vertexShader: FLOW_VERT, fragmentShader: FLOW_FRAG, uniforms: u, transparent: true, depthWrite: false, clipping: true, clippingPlanes: clip}));
    m.renderOrder = 2;
    root.add(m);
    flows.bore = {u, area: Math.PI * 0.0075 ** 2, ph: 0};
  }

  // ------------------------------------------------------------ gauges and the steam wand on the front
  const gauges = {};
  [['boiler', 'CALDERA', 3, [1.5, 3], -0.105], ['pump', 'BOMBA', 16, [12, 16], -0.05]].forEach(([k, t, max, red, gz]) => {
    const g = new THREE.Group();
    g.position.set(x1 + 0.004, 0.335, gz);
    root.add(g);
    const bezel = new THREE.Mesh(latheX([[0, -0.004], [0.024, -0.004], [0.024, 0.006], [0.021, 0.008], [0, 0.008]], 48), M.chrome);
    g.add(bezel);
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.0205, 48), new THREE.MeshStandardMaterial({map: gaugeTex(t, max, red), roughness: 0.5, metalness: 0}));
    face.rotation.y = Math.PI / 2;
    face.position.x = 0.0085;
    g.add(face);
    const pv = new THREE.Group();
    pv.position.x = 0.0095;
    g.add(pv);
    const nd = new THREE.Mesh(new THREE.BoxGeometry(0.0008, 0.016, 0.0012), new THREE.MeshBasicMaterial({color: COL.accent}));
    nd.position.y = 0.007;
    pv.add(nd);
    gauges[k] = {pv, max};
  });
  add(new THREE.TubeGeometry(curve([[x1, 0.31, 0.12], [x1 + 0.03, 0.31, 0.125], [x1 + 0.045, 0.27, 0.13], [x1 + 0.05, 0.15, 0.13]]), 40, 0.004, 10), M.chrome);
  const knob = add(new THREE.CylinderGeometry(0.014, 0.014, 0.018, 24), M.black);
  knob.rotation.z = Math.PI / 2;
  knob.position.set(x1 + 0.009, 0.355, 0.12);

  // ------------------------------------------------------------ update
  let mode = '';
  const dummy = new THREE.Object3D();
  const cDark = new THREE.Color('#2a140a');
  const cBlonde = new THREE.Color('#c58a4a');
  const cDry = new THREE.Color('#7a5236');
  const cWet = new THREE.Color('#3b2416');
  let heatK = 0;
  let bubbleT = 0;
  const update = (s) => {
    const r = s.r;
    const dt = s.dt || 0;
    if (s.mode !== mode) {
      mode = s.mode;
      cutPlane.constant = mode === 'section' ? 0 : 100;
      for (const c of cuts) c.visible = mode === 'section';
      for (const n of nearCase) n.visible = mode !== 'section';
      for (const [m, mat] of shells) {
        m.material = mode === 'glass' ? M.glass : mat;
        m.castShadow = mode !== 'glass';
      }
    }
    // the lever: 70° toward the visitor when closed, upright when open; the cam lifts the stem 4 mm
    lever.rotation.x = (1 - r.lever) * 1.22;
    stem.position.y = 0.288 + 0.004 * r.lever;
    rotor.rotation.x = s.rotor;
    // the element glows while it is on
    heatK += ((r.heat ? 1 : 0) - heatK) * Math.min(1, dt / 1.2);
    M.heater.emissiveIntensity = 0.9 * heatK;
    bubbleT += dt;
    for (let i = 0; i < NB; i++) {
      const b = seeds[i];
      const u = (bubbleT * 0.35 * b.sp + b.ph) % 1;
      const y = elY + u * (BOIL.wl - elY);
      const sc = heatK > 0.05 ? b.r * Math.min(1, heatK * 1.5) * (0.6 + u * 0.6) : 0;
      dummy.position.set(b.x + Math.sin(u * 9 + i) * 0.003, y, b.z);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      bub.setMatrixAt(i, dummy.matrix);
    }
    bub.instanceMatrix.needsUpdate = true;
    // water in the pipes, each at its own real speed
    const qin = r.qin * 1e-6;
    const hot = Math.min(1, Math.max(0, (r.Tb - 60) / 50));
    const thermo = E.thermo * hot;
    const run = (k, q, vis) => {
      const f = flows[k];
      f.ph += ((q / f.area) * dt) / f.u.uPer.value;
      f.u.uPhase.value = f.ph % 1000;
      f.u.uK.value += (vis - f.u.uK.value) * Math.min(1, dt * 6);
    };
    const on = r.brewing ? 1 : 0;
    run('cold', qin, on ? 0.9 : 0.35);
    run('feed', qin, on ? 0.9 : 0.35);
    run('hx', qin, 0.55);
    run('up', thermo + qin, 0.8);
    run('down', thermo, 0.7);
    run('bore', qin, on && r.fill > 0.02 ? 0.85 : 0);
    // headspace and puck
    const fill = Math.min(1, r.fill);
    head.visible = fill > 0.01;
    head.scale.y = Math.max(0.001, headH * fill);
    head.position.y = PUCK_TOP + (headH * fill) / 2;
    M.puck.color.copy(cDry).lerp(cWet, Math.min(1, r.soak));
    // the cup: liquid height from the mass in it, crema on top; the colour of the stream from what is dissolving now
    const vol = r.out * 1e-6; // g → m³ near 1 g/ml
    const lh = Math.min(CUP.h - 0.012, vol / (Math.PI * CUP.ri * CUP.ri));
    const ri = CUP.ri - 0.0004;
    const cream = Math.min(0.004, lh * 0.18);
    liq.visible = crema.visible = lh > 0.0004;
    liq.scale.set(ri, Math.max(0.0001, lh - cream), ri);
    liq.position.y = 0.007 + (lh - cream) / 2;
    crema.scale.set(ri, Math.max(0.0001, cream), ri);
    crema.position.y = 0.007 + lh - cream / 2;
    const ck = Math.min(1, Math.max(0, (r.conc - 0.025) / 0.13));
    stU.uC.value.copy(cBlonde).lerp(cDark, ck);
    M.crema.color.set('#b57a46');
    const drip = r.drip; // g/s, both spouts
    const top = SPOUT_Y;
    const bot = CUP.y + 0.007 + lh;
    const rad = Math.min(0.0022, 0.0006 + 0.00075 * Math.sqrt(Math.max(0, drip) / 2));
    for (const m of streams) {
      m.visible = drip > 0.05;
      m.scale.set(rad, top - bot, rad);
      m.position.set(GX, (top + bot) / 2, m.position.z);
    }
    stU.uK.value = Math.min(1, drip / 0.4);
    stU.uPhase.value = (stU.uPhase.value + dt * 1.6) % 1000;
    // gauges: −135° .. +135°
    const nd = (g, v) => {
      g.pv.rotation.x = -(-135 + (Math.min(g.max, Math.max(0, v)) / g.max) * 270) * (Math.PI / 180);
    };
    nd(gauges.boiler, r.pb / 1e5);
    nd(gauges.pump, r.pp / 1e5);
  };

  const W = (x, y, zz) => new V3(x, y, zz);
  const anchors = () => ({
    boiler: W(-0.06, BOIL.y + BR - 0.01, 0),
    steam: W(-0.02, BOIL.y + BR - 0.02, -0.03),
    hx: W(0.06, HXY + 0.018, 0),
    heater: W(-0.02, elY, -0.022),
    up: W(0.175, 0.33, 0),
    down: W(0.18, 0.25, 0),
    group: W(GX + 0.045, 0.285, 0),
    lever: W(GX + 0.012, 0.42, 0),
    pre: W(GX + 0.018, 0.253, 0),
    shower: W(GX + 0.026, SY + 0.001, 0),
    puck: W(GX + 0.024, BASKET_B + E.L * 0.5, 0),
    basket: W(GX + 0.031, BASKET_B + 0.012, 0),
    cup: W(GX + 0.03, CUP.y + 0.04, 0),
    stream: W(GX, (SPOUT_Y + CUP.y + 0.02) / 2, 0.011),
    pump: W(-0.148, PUMP_Y + 0.027, 0),
    motor: W(-0.07, PUMP_Y + 0.04, 0),
    tank: W(-0.192, 0.3, 0),
    gauge: W(x1 + 0.012, 0.335, -0.105),
    gicleur: W(GX - 0.012, 0.33, 0),
    pressurestat: W(-0.09, y1 - 0.017, -0.05),
  });
  return {root, update, anchors, M, cutPlane};
}

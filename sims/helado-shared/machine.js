// A countertop soft-serve machine built from code in metres, its front (the freezer door and the draw handle) facing
// +x and its side to the camera (+z), so the section cut (keep z <= 0) slices it down the middle: the hopper and its
// mix, the feed tube, the freezing cylinder with the helical dasher turning inside it and the evaporator coil wrapped
// round it, the door with the draw valve, the cone under the spout; below, the compressor, condenser and fan, the
// dasher motor with its belt and reducer. Refrigerant and mix are drawn moving in their pipes.
// update(s) poses all of it from the sim's readout.
import * as THREE from 'three';
import {K} from './helado.js';

const V3 = THREE.Vector3;
const TAU = Math.PI * 2;
export const CAB = {x0: -0.32, x1: 0.255, y0: 0.045, y1: 0.6, z: 0.19};
export const CY = 0.41; // cylinder axis
export const CR = K.cylD / 2;
export const CX0 = -0.03;
export const CX1 = CX0 + K.cylL;
export const DOOR = {x0: CX1, x1: CX1 + 0.03, r: 0.072};
export const VX = DOOR.x1 + 0.022; // draw valve axis
export const SPOUT = 0.3; // spout tip
export const CONE = {x: VX, rim: 0.215, h: 0.11, r: 0.029};
export const HOP = {x0: -0.22, x1: 0.15, y0: CAB.y1, y1: 0.79, z: 0.15};
const MOT = {x0: -0.29, x1: -0.17, y: 0.305, r: 0.055};
const GEAR = {x0: -0.115, x1: -0.05};
const PUL = -0.135; // belt plane
const COMP = {x: -0.1, z: 0.055, r: 0.068, y0: 0.06, y1: 0.165};
const COND = {x0: -0.315, x1: -0.285, y0: 0.07, y1: 0.235};
const FAN = {x: -0.255, y: 0.152, r: 0.07};
const COIL = {x0: CX0 + 0.02, x1: CX1 - 0.025, r: CR + 0.0075, turns: 13};
export const COL = {steel: '#aeb2b6', chrome: '#cfd3d7', copper: '#b8734a', black: '#2d2c2b', cut: '#e9c9a8', accent: '#e3562a'};

const latheY = (prof, seg = 64) => new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), seg);
const latheX = (prof, seg = 64) => {
  const g = latheY(prof, seg);
  g.rotateZ(-Math.PI / 2);
  return g;
};
const curve = (pts, closed = false) => new THREE.CatmullRomCurve3(pts.map((p) => new V3(...p)), closed, 'centripetal');

// fluid moving through a pipe: bands that travel along the tube at the fluid's speed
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
    float a = uK * (0.55 + 0.25 * (1.0 - vRim) + 0.2 * band);
    gl_FragColor = vec4(min(c, vec3(0.97)), a);
  }`;

function fanBlade() {
  const s = new THREE.Shape();
  s.moveTo(0, -0.008);
  s.quadraticCurveTo(0.04, -0.02, FAN.r - 0.004, -0.012);
  s.lineTo(FAN.r - 0.004, 0.014);
  s.quadraticCurveTo(0.03, 0.012, 0, 0.008);
  const g = new THREE.ShapeGeometry(s, 8);
  return g;
}
function panelTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#2b2a29';
  x.fillRect(0, 0, 256, 128);
  x.fillStyle = '#10100f';
  x.fillRect(20, 18, 140, 56);
  x.fillStyle = '#ff8a4a';
  x.font = 'bold 40px monospace';
  x.fillText('-5.2', 30, 62);
  x.fillStyle = '#d9d4cc';
  x.font = 'bold 16px sans-serif';
  ['AUTO', 'LAVAR', 'STBY'].forEach((t, i) => {
    x.strokeStyle = '#d9d4cc';
    x.lineWidth = 2;
    x.strokeRect(20 + i * 76, 88, 66, 28);
    x.fillText(t, 28 + i * 76, 108);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function waffleTex() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#d19a58';
  x.fillRect(0, 0, 128, 128);
  x.strokeStyle = '#a8703a';
  x.lineWidth = 5;
  for (let i = -128; i < 256; i += 32) {
    x.beginPath();
    x.moveTo(i, 0);
    x.lineTo(i + 128, 128);
    x.stroke();
    x.beginPath();
    x.moveTo(i + 128, 0);
    x.lineTo(i, 128);
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(4, 2);
  return t;
}

export function buildMachine() {
  const root = new THREE.Group();
  const cutPlane = new THREE.Plane(new V3(0, 0, -1), 100);
  const clip = [cutPlane];
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({color, roughness: 0.45, metalness: 0.6, envMapIntensity: 0.5, clippingPlanes: clip, ...o});
  const M = {
    steel: std('#c9ccd0', {roughness: 0.4, metalness: 0.45, envMapIntensity: 0.6}),
    steelIn: std('#9da2a7', {roughness: 0.45, metalness: 0.7, side: THREE.DoubleSide}),
    chrome: std(COL.chrome, {roughness: 0.25, metalness: 0.9}),
    copper: std(COL.copper, {roughness: 0.45, metalness: 0.75}),
    black: std(COL.black, {roughness: 0.55, metalness: 0.15}),
    motor: std('#3e4247', {roughness: 0.5, metalness: 0.5, side: THREE.DoubleSide}),
    comp: std('#2f3a33', {roughness: 0.5, metalness: 0.35}),
    fin: std('#c9ccd0', {roughness: 0.4, metalness: 0.7, side: THREE.DoubleSide}),
    fan: std('#3b3d40', {roughness: 0.5, metalness: 0.2, side: THREE.DoubleSide}),
    insul: std('#d8d2c4', {roughness: 0.9, metalness: 0, side: THREE.DoubleSide}),
    plastic: std('#e8e4dc', {roughness: 0.35, metalness: 0}),
    dasher: std('#e6e2d8', {roughness: 0.35, metalness: 0.05}),
    belt: std('#26221f', {roughness: 0.8, metalness: 0}),
    product: std('#efd9a8', {roughness: 0.7, metalness: 0, side: THREE.DoubleSide}),
    serve: new THREE.MeshStandardMaterial({color: '#f0dba9', roughness: 0.62, metalness: 0}),
    mix: std('#ecd59c', {roughness: 0.2, metalness: 0, transparent: true, opacity: 0.85, side: THREE.DoubleSide}),
    waffle: new THREE.MeshStandardMaterial({map: waffleTex(), roughness: 0.8, metalness: 0, side: THREE.DoubleSide}),
    panel: std('#ffffff', {map: panelTex(), roughness: 0.4, metalness: 0}),
    led: new THREE.MeshStandardMaterial({color: '#3a3a3a', emissive: '#ff5a1f', emissiveIntensity: 0}),
    frost: std('#cfe2ef', {roughness: 0.85, metalness: 0, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide}),
    cut: new THREE.MeshBasicMaterial({color: COL.cut, side: THREE.BackSide, clippingPlanes: clip}),
    glass: new THREE.MeshStandardMaterial({color: '#e6eef3', roughness: 0.1, metalness: 0, transparent: true, opacity: 0.13, depthWrite: false, envMapIntensity: 1.1, side: THREE.DoubleSide}),
  };
  const cuts = [];
  const shells = [];
  const nearCase = [];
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
  const place = (m, x, y, z) => {
    m.position.set(x, y, z);
    if (m.userData.cut) m.userData.cut.position.copy(m.position);
    return m;
  };
  const box = (w, h, d, x, y, z, mat, o) => place(add(new THREE.BoxGeometry(w, h, d), mat, root, o), x, y, z);

  // ------------------------------------------------------------ the cabinet
  const T = 0.002;
  const {x0, x1, y0, y1, z} = CAB;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const caseO = {cut: true, glass: true};
  box(x1 - x0, T, 2 * z, cx, y1, 0, M.steel, caseO);
  box(x1 - x0, T, 2 * z, cx, y0, 0, M.steel, caseO);
  // the front: a full panel with a hole for the door, built as four plates around it
  const hy0 = CY - DOOR.r - 0.004;
  const hy1 = CY + DOOR.r + 0.004;
  box(T, hy0 - y0, 2 * z, x1, (y0 + hy0) / 2, 0, M.steel, caseO);
  box(T, y1 - hy1, 2 * z, x1, (hy1 + y1) / 2, 0, M.steel, caseO);
  for (const s of [-1, 1]) box(T, hy1 - hy0, z - DOOR.r - 0.004, x1, CY, s * (z + DOOR.r + 0.004) / 2, M.steel, caseO);
  box(T, y1 - y0, 2 * z, x0, cy, 0, M.steel, caseO);
  box(x1 - x0, y1 - y0, T, cx, cy, -z, M.steel, caseO);
  nearCase.push(box(x1 - x0, y1 - y0, T, cx, cy, z, M.steel, caseO));
  // louvres on the near side, the control panel on the front
  for (let i = 0; i < 7; i++) {
    const l = box(0.12, 0.004, 0.004, -0.24, 0.09 + i * 0.022, z + 0.002, M.black, {cast: false});
    nearCase.push(l);
  }
  const panel = add(new THREE.PlaneGeometry(0.15, 0.075), M.panel, root, {cast: false});
  panel.rotation.y = Math.PI / 2;
  place(panel, x1 + 0.0015, 0.535, -0.06);
  const led = add(new THREE.SphereGeometry(0.005, 16, 12), M.led, root, {cast: false});
  place(led, x1 + 0.002, 0.535, 0.045);
  for (const xx of [x0 + 0.04, x1 - 0.04])
    for (const zz of [-z + 0.04, z - 0.04]) {
      const f = add(new THREE.CylinderGeometry(0.016, 0.02, y0, 24), M.black);
      f.position.set(xx, y0 / 2, zz);
    }

  // ------------------------------------------------------------ hopper, mix, feed tube
  {
    const {x0: a, x1: b, y0: c, y1: d, z: w} = HOP;
    const ho = {cut: true, glass: true};
    box(b - a, T, 2 * w, (a + b) / 2, c + 0.004, 0, M.steel, ho);
    box(T, d - c, 2 * w, a, (c + d) / 2, 0, M.steel, ho);
    box(T, d - c, 2 * w, b, (c + d) / 2, 0, M.steel, ho);
    box(b - a, d - c, T, (a + b) / 2, (c + d) / 2, -w, M.steel, ho);
    nearCase.push(box(b - a, d - c, T, (a + b) / 2, (c + d) / 2, w, M.steel, ho));
    const lid = box(b - a + 0.012, 0.006, 2 * w + 0.012, (a + b) / 2, d + 0.003, 0, M.plastic, {glass: true});
    lid.material = M.plastic;
    const knob = add(new THREE.CylinderGeometry(0.012, 0.012, 0.014, 20), M.black);
    knob.position.set((a + b) / 2, d + 0.013, 0);
  }
  const mixB = add(new THREE.BoxGeometry(HOP.x1 - HOP.x0 - 0.006, 1, 2 * HOP.z - 0.006), M.mix, root, {cast: false});
  mixB.renderOrder = 1;
  const hopA = (HOP.x1 - HOP.x0 - 0.006) * (2 * HOP.z - 0.006); // m²
  const flows = {};
  const pipe = (key, pts, r, c0, c1, per = 0.02, wall = M.copper, closed = false) => {
    const cv = curve(pts, closed);
    if (wall) add(new THREE.TubeGeometry(cv, 160, r, 12, closed), wall, root, {cast: false});
    const u = {uC0: {value: new THREE.Color(c0)}, uC1: {value: new THREE.Color(c1)}, uK: {value: 0}, uPhase: {value: 0}, uLen: {value: cv.getLength()}, uPer: {value: per}};
    const mat = new THREE.ShaderMaterial({vertexShader: FLOW_VERT, fragmentShader: FLOW_FRAG, uniforms: u, transparent: true, depthWrite: false, clipping: true, clippingPlanes: clip});
    const m = new THREE.Mesh(new THREE.TubeGeometry(cv, 160, r * 0.72, 10, closed), mat);
    m.renderOrder = 2;
    root.add(m);
    flows[key] = {u, area: Math.PI * (r * 0.72) ** 2, ph: 0, len: cv.getLength()};
    return cv;
  };
  // the feed tube: from the hopper floor down into the back of the cylinder, mix and air together
  pipe('feed', [[0.0, HOP.y0 + 0.006, 0], [0.0, 0.52, 0], [0.0, CY + CR + 0.004, 0]], 0.009, '#ecd59c', '#f3e4bd', 0.015, M.plastic);

  // ------------------------------------------------------------ the freezing cylinder, coil, insulation
  const cyl = add(latheX([[CR, CX0], [CR + 0.003, CX0], [CR + 0.003, CX1], [CR, CX1], [CR, CX0 + 0.004], [0.012, CX0 + 0.004], [0.012, CX0]], 72), M.steelIn, root, {cut: true});
  place(cyl, 0, CY, 0);
  const coilPts = [];
  for (let i = 0; i <= COIL.turns * 24; i++) {
    const a = Math.PI + (i / 24) * TAU;
    const x = COIL.x1 - ((COIL.x1 - COIL.x0) * i) / (COIL.turns * 24);
    coilPts.push([x, CY + Math.cos(a) * COIL.r, Math.sin(a) * COIL.r]);
  }
  const frost = add(latheX([[CR + 0.0032, COIL.x0 - 0.01], [CR + 0.0045, COIL.x0 - 0.01], [CR + 0.0045, COIL.x1 + 0.01], [CR + 0.0032, COIL.x1 + 0.01]], 64), M.frost, root, {cast: false});
  place(frost, 0, CY, 0);
  frost.renderOrder = 1;
  const ins = add(latheX([[CR + 0.013, CX0 + 0.01], [CR + 0.03, CX0 + 0.01], [CR + 0.03, CX1 - 0.005], [CR + 0.013, CX1 - 0.005]], 64), M.insul, root, {cut: true, glass: true});
  place(ins, 0, CY, 0);
  // product in the cylinder: an annulus round the dasher shaft, liquid cream to frozen white
  const prod = add(latheX([[0.011, CX0 + 0.005], [CR - 0.0006, CX0 + 0.005], [CR - 0.0006, CX1 - 0.001], [0.011, CX1 - 0.001]], 64), M.product, root, {cast: false, cut: true});
  place(prod, 0, CY, 0);

  // ------------------------------------------------------------ the dasher: shaft, two scraper blades, inner auger
  const dasher = new THREE.Group();
  dasher.position.set(0, CY, 0);
  root.add(dasher);
  const helix = (r, turns, ph, x0h, x1h) => {
    const p = [];
    for (let i = 0; i <= 160; i++) {
      const k = i / 160;
      const a = ph + k * turns * TAU;
      p.push([x0h + (x1h - x0h) * k, Math.cos(a) * r, Math.sin(a) * r]);
    }
    return curve(p);
  };
  const dShaft = new THREE.Mesh(latheX([[0, CX0 - 0.09], [0.009, CX0 - 0.09], [0.009, CX1 - 0.004], [0, CX1 - 0.004]], 24), M.chrome);
  dShaft.castShadow = true;
  dasher.add(dShaft);
  for (const ph of [0, Math.PI]) {
    dasher.add(new THREE.Mesh(new THREE.TubeGeometry(helix(CR - 0.004, 1.5, ph, CX0 + 0.01, CX1 - 0.01), 200, 0.0028, 8), M.dasher));
    dasher.add(new THREE.Mesh(new THREE.TubeGeometry(helix(0.019, 2.5, ph + Math.PI / 2, CX0 + 0.015, CX1 - 0.015), 200, 0.0035, 8), M.dasher));
    for (let i = 0; i <= 4; i++) {
      const x = CX0 + 0.012 + ((CX1 - CX0 - 0.024) * i) / 4;
      const a = ph + ((x - (CX0 + 0.01)) / (CX1 - CX0 - 0.02)) * 1.5 * TAU;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.004, CR - 0.008, 0.004), M.dasher);
      spoke.position.set(x, (Math.cos(a) * (CR - 0.004)) / 2, (Math.sin(a) * (CR - 0.004)) / 2);
      spoke.rotation.x = a;
      dasher.add(spoke);
    }
  }

  // ------------------------------------------------------------ the door, draw valve, handle, spout
  const door = add(latheX([[0.012, DOOR.x0], [DOOR.r, DOOR.x0], [DOOR.r, DOOR.x1 - 0.006], [DOOR.r - 0.008, DOOR.x1], [0, DOOR.x1]], 64), M.chrome, root, {cut: true, glass: true});
  place(door, 0, CY, 0);
  for (const s of [-1, 1]) {
    const kn = add(new THREE.CylinderGeometry(0.009, 0.009, 0.03, 16), M.black);
    kn.rotation.z = Math.PI / 2;
    kn.position.set(DOOR.x1 + 0.012, CY + 0.052, s * 0.05);
  }
  // the valve body: a vertical bore in a block on the door, with its plunger
  const vb = add(latheY([[0.012, SPOUT + 0.03], [0.02, SPOUT + 0.03], [0.02, CY + 0.045], [0.012, CY + 0.045]], 40), M.plastic, root, {cut: true, glass: true});
  place(vb, VX, 0, 0);
  box(VX - DOOR.x1 + 0.004, 0.05, 0.03, (DOOR.x1 + VX) / 2, CY - 0.01, 0, M.plastic, {cut: true});
  const plunger = add(new THREE.CylinderGeometry(0.0115, 0.0115, 0.07, 28), M.dasher, root, {cast: false});
  // the star spout
  const sp = add(latheY([[0.007, SPOUT], [0.012, SPOUT + 0.004], [0.014, SPOUT + 0.03], [0, SPOUT + 0.03]], 8), M.plastic, root, {cut: true});
  place(sp, VX, 0, 0);
  // the handle: pivots at the top of the valve, pulled down to open
  const handle = new THREE.Group();
  handle.position.set(VX, CY + 0.052, 0);
  root.add(handle);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.01, 0.014), M.chrome);
  arm.position.x = 0.06;
  arm.castShadow = true;
  handle.add(arm);
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.045, 20), M.black);
  grip.rotation.x = Math.PI / 2;
  grip.position.x = 0.125;
  grip.castShadow = true;
  handle.add(grip);
  const link = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.03, 0.008), M.chrome);
  link.position.set(0, -0.01, 0);
  handle.add(link);

  // ------------------------------------------------------------ drip tray, cone holder, cone, the product in it
  box(0.15, 0.003, 0.14, x1 + 0.075, 0.06, 0, M.steel);
  for (const s of [-1, 1]) box(0.15, 0.02, 0.003, x1 + 0.075, 0.07, s * 0.07, M.steel);
  box(0.003, 0.02, 0.14, x1 + 0.15, 0.07, 0, M.steel);
  const post = add(new THREE.CylinderGeometry(0.005, 0.005, CONE.rim - 0.04 - 0.062, 12), M.chrome);
  post.position.set(VX + 0.06, (CONE.rim - 0.04 + 0.062) / 2, 0);
  const holderR = CONE.r * 0.62;
  const holder = add(new THREE.TorusGeometry(holderR, 0.0025, 8, 40), M.chrome);
  holder.rotation.x = Math.PI / 2;
  holder.position.set(VX, CONE.rim - 0.04, 0);
  const armH = add(new THREE.BoxGeometry(0.06 - holderR, 0.004, 0.006), M.chrome);
  armH.position.set(VX + holderR + (0.06 - holderR) / 2, CONE.rim - 0.04, 0);
  const coneG = new THREE.Group();
  coneG.position.set(CONE.x, CONE.rim - CONE.h, 0);
  root.add(coneG);
  add(latheY([[0, 0], [CONE.r, CONE.h], [CONE.r + 0.003, CONE.h + 0.004], [CONE.r - 0.001, CONE.h + 0.004], [0, 0.004]], 48), M.waffle, coneG);
  // product in the cone: a cone of fill from the tip, then a rope coiled up from the rim
  const fill = add(new THREE.ConeGeometry(1, 1, 40, 1, false), M.serve, coneG, {cast: false});
  fill.rotation.x = Math.PI;
  const ROPE = 0.0105;
  const ringPts = [];
  const TURNS = 3.2;
  for (let i = 0; i <= 260; i++) {
    const k = i / 260;
    const a = k * TURNS * TAU;
    const r = (CONE.r - 0.006) * (1 - 0.86 * k);
    ringPts.push([Math.cos(a) * r, CONE.h + 0.004 + k * 0.062 + ROPE * (1 - k) * 0.6, Math.sin(a) * r]);
  }
  ringPts.push([0, CONE.h + 0.072, 0]);
  const ropeCurve = curve(ringPts);
  const ropeGeo = new THREE.TubeGeometry(ropeCurve, 260, ROPE, 10);
  const rope = add(ropeGeo, M.serve, coneG);
  const ropeIdx = ropeGeo.index.count;
  const ropeLen = ropeCurve.getLength();
  const coneVol = (Math.PI * CONE.r * CONE.r * CONE.h) / 3; // m³
  // the rope falling from the spout while the valve is open
  const fall = add(new THREE.CylinderGeometry(ROPE * 0.95, ROPE * 0.95, 1, 16), M.serve, root, {cast: false});

  // ------------------------------------------------------------ dasher drive: motor, belt, reducer
  const mot = add(latheX([[0, MOT.x0], [MOT.r - 0.006, MOT.x0], [MOT.r, MOT.x0 + 0.008], [MOT.r, MOT.x1 - 0.008], [MOT.r - 0.006, MOT.x1], [0, MOT.x1]], 48), M.motor, root, {glass: true});
  place(mot, 0, MOT.y, 0);
  box(MOT.x1 - MOT.x0, 0.012, 0.08, (MOT.x0 + MOT.x1) / 2, MOT.y - MOT.r - 0.006, 0, M.steel);
  const ms = add(latheX([[0, MOT.x1], [0.006, MOT.x1], [0.006, PUL + 0.006], [0, PUL + 0.006]], 16), M.chrome);
  place(ms, 0, MOT.y, 0);
  const gearbox = box(GEAR.x1 - GEAR.x0, 0.07, 0.07, (GEAR.x0 + GEAR.x1) / 2, CY, 0, M.motor, {cut: true, glass: true});
  gearbox.material = M.motor;
  const gs = add(latheX([[0, PUL - 0.006], [0.006, PUL - 0.006], [0.006, GEAR.x0], [0, GEAR.x0]], 16), M.chrome);
  place(gs, 0, CY, 0);
  const pulleys = [];
  const pulley = (y, r) => {
    const g = new THREE.Group();
    g.position.set(PUL, y, 0);
    root.add(g);
    const w = new THREE.Mesh(latheX([[0.005, -0.007], [r, -0.007], [r - 0.003, 0], [r, 0.007], [0.005, 0.007]], 40), M.chrome);
    w.castShadow = true;
    g.add(w);
    for (let i = 0; i < 4; i++) {
      const sp2 = new THREE.Mesh(new THREE.BoxGeometry(0.003, r * 1.6, 0.004), M.steel);
      sp2.rotation.x = (i / 4) * Math.PI;
      g.add(sp2);
    }
    pulleys.push({g, r});
    return g;
  };
  const rSmall = 0.02;
  const rBig = 0.04;
  pulley(MOT.y, rSmall);
  pulley(CY, rBig);
  {
    // a V-belt round both pulleys, in the plane x = PUL
    const pts = [];
    const d = CY - MOT.y;
    const al = Math.asin((rBig - rSmall) / d);
    for (let i = 0; i <= 24; i++) {
      const a = -Math.PI / 2 - al - (i / 24) * (Math.PI - 2 * al);
      pts.push([PUL, MOT.y + Math.sin(a) * (rSmall - 0.002), Math.cos(a) * (rSmall - 0.002)]);
    }
    for (let i = 0; i <= 32; i++) {
      const a = Math.PI / 2 + al - (i / 32) * (Math.PI + 2 * al);
      pts.push([PUL, CY + Math.sin(a) * (rBig - 0.002), -Math.cos(a) * (rBig - 0.002)]);
    }
    add(new THREE.TubeGeometry(curve(pts, true), 120, 0.003, 6, true), M.belt, root, {cast: false});
  }

  // ------------------------------------------------------------ refrigeration: compressor, condenser, fan, lines
  const compG = add(latheY([[0, COMP.y0], [COMP.r, COMP.y0], [COMP.r, COMP.y1], [COMP.r * 0.8, COMP.y1 + 0.03], [COMP.r * 0.4, COMP.y1 + 0.042], [0, COMP.y1 + 0.045]], 48), M.comp, root, {cut: true, glass: true});
  place(compG, COMP.x, 0, COMP.z);
  box(0.16, 0.01, 0.16, COMP.x, COMP.y0 - 0.006, COMP.z, M.black);
  {
    const {x0: a, x1: b, y0: c, y1: d} = COND;
    const fins = new THREE.InstancedMesh(new THREE.BoxGeometry(b - a, d - c, 0.0012), M.fin, 36);
    const dm = new THREE.Object3D();
    for (let i = 0; i < 36; i++) {
      dm.position.set((a + b) / 2, (c + d) / 2, -0.16 + (i / 35) * 0.32);
      dm.updateMatrix();
      fins.setMatrixAt(i, dm.matrix);
    }
    fins.castShadow = true;
    root.add(fins);
    for (let k = 0; k < 6; k++) {
      const yy = c + 0.012 + (k / 5) * (d - c - 0.024);
      const t = add(new THREE.CylinderGeometry(0.0035, 0.0035, 0.33, 8), M.copper);
      t.rotation.x = Math.PI / 2;
      t.position.set((a + b) / 2, yy, 0);
    }
  }
  const fan = new THREE.Group();
  fan.position.set(FAN.x, FAN.y, 0);
  root.add(fan);
  for (let i = 0; i < 5; i++) {
    const bl = new THREE.Mesh(fanBlade(), M.fan);
    bl.rotation.y = Math.PI / 2;
    const p = new THREE.Group();
    p.rotation.x = (i / 5) * TAU;
    p.add(bl);
    fan.add(p);
  }
  fan.add(new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.02, 20).rotateZ(Math.PI / 2), M.black));
  const shroud = add(new THREE.TorusGeometry(FAN.r + 0.004, 0.003, 8, 48), M.black);
  shroud.rotation.y = Math.PI / 2;
  shroud.position.set(FAN.x, FAN.y, 0);
  const fanMot = add(new THREE.CylinderGeometry(0.022, 0.022, 0.04, 20), M.motor);
  fanMot.rotation.z = Math.PI / 2;
  fanMot.position.set(FAN.x + 0.03, FAN.y, 0);
  // the cycle: compressor → condenser (hot gas) → expansion valve (liquid) → coil (boiling) → back (suction)
  const HOT = '#e0703a';
  const LIQ = '#d9a066';
  const COLD = '#4e8fd0';
  const SUC = '#7fa6c9';
  pipe('disc', [[COMP.x, COMP.y1 + 0.04, COMP.z], [COMP.x, 0.235, COMP.z], [-0.2, 0.25, 0.1], [-0.3, 0.25, 0.1], [-0.3, COND.y1 - 0.004, 0.1]], 0.0045, HOT, HOT, 0.03);
  const TXV = [COIL.x1 + 0.006, CY - COIL.r - 0.022, -0.045];
  pipe('liq', [[-0.3, COND.y0 + 0.004, -0.1], [-0.3, 0.06, -0.12], [-0.2, 0.06, -0.14], [0.15, 0.06, -0.14], [TXV[0], 0.08, -0.1], [TXV[0], TXV[1] - 0.01, TXV[2]]], 0.0035, LIQ, LIQ, 0.03);
  box(0.02, 0.026, 0.02, TXV[0], TXV[1], TXV[2], M.chrome);
  pipe('coil', [[TXV[0], TXV[1] + 0.012, TXV[2]], [COIL.x1 + 0.004, CY - COIL.r, -0.02], ...coilPts], 0.0042, COLD, '#6f9fd0', 0.03, M.copper);
  const cEnd = coilPts[coilPts.length - 1];
  pipe('suc', [cEnd, [COIL.x0 - 0.012, cEnd[1], cEnd[2] - 0.01], [-0.02, 0.3, -0.07], [-0.03, 0.2, -0.06], [COMP.x + 0.02, 0.13, COMP.z - COMP.r - 0.004], [COMP.x, 0.13, COMP.z - COMP.r + 0.01]], 0.0055, '#6f9fd0', SUC, 0.03);

  // ------------------------------------------------------------ update
  let mode = '';
  const cLiquid = new THREE.Color('#e3c27a');
  const cFrozen = new THREE.Color('#f3e2b8');
  let ledK = 0;
  let frostK = 0;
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
    dasher.rotation.x = s.dasher;
    for (const p of pulleys) p.g.rotation.x = (s.dasher * rBig) / p.r;
    fan.rotation.x = s.fan;
    // the product: cream while liquid, paler and matte as ice forms
    M.product.color.copy(cLiquid).lerp(cFrozen, Math.min(1, r.phi / 0.55));
    M.product.roughness = 0.25 + 0.6 * Math.min(1, r.phi / 0.55);
    ledK += ((r.comp ? 1 : 0) - ledK) * Math.min(1, dt * 8);
    M.led.emissiveIntensity = 0.9 * ledK;
    frostK += ((r.Te < -10 ? 1 : 0) - frostK) * Math.min(1, dt / 4);
    M.frost.opacity = 0.75 * frostK;
    // the hopper level
    const lv = (r.hopper / 1000 / hopA) * 1;
    mixB.scale.y = Math.max(0.001, lv);
    mixB.position.set((HOP.x0 + HOP.x1) / 2, HOP.y0 + 0.006 + lv / 2, 0);
    // the valve: plunger lifts 22 mm, handle swings down 28°
    handle.rotation.z = -0.49 * r.valve;
    plunger.position.set(VX, SPOUT + 0.065 + 0.022 * r.valve, 0);
    // flows: refrigerant only while the compressor runs; mix only during a draw
    const run = (k, speed, vis) => {
      const f = flows[k];
      f.ph += (speed * dt) / f.u.uPer.value;
      f.u.uPhase.value = f.ph % 1000;
      f.u.uK.value += (vis - f.u.uK.value) * Math.min(1, dt * 4);
    };
    const on = r.comp ? 1 : 0;
    run('disc', 0.6 * on, on ? 0.85 : 0.25);
    run('liq', 0.25 * on, on ? 0.8 : 0.25);
    run('coil', 0.45 * on, on ? 0.85 : 0.2);
    run('suc', 0.7 * on, on ? 0.8 : 0.2);
    run('feed', 0.05 * r.valve, r.valve > 0.05 ? 0.95 : 0.55);
    // the cone: fill from the tip, then the rope coils up
    const v = r.coneMl * 1e-6;
    const fk = Math.min(1, v / coneVol);
    const sc = Math.cbrt(fk);
    fill.visible = fk > 0.002;
    fill.scale.set(CONE.r * sc * 0.97, CONE.h * sc, CONE.r * sc * 0.97);
    fill.position.y = (CONE.h * sc) / 2;
    const extra = Math.max(0, v - coneVol) / (Math.PI * ROPE * ROPE);
    const rk = Math.min(1, extra / ropeLen);
    rope.visible = rk > 0.004;
    ropeGeo.setDrawRange(0, Math.floor((rk * ropeIdx) / 60) * 60);
    // the rope falling from the spout to the top of what is in the cone
    const topY = CONE.rim - CONE.h + (rk > 0.004 ? ropeCurve.getPoint(rk).y + ROPE : CONE.h * sc);
    const lip = SPOUT;
    fall.visible = r.valve > 0.15 && lip > topY + 0.002;
    fall.scale.y = Math.max(0.001, lip - topY);
    const tipP = rk > 0.004 ? ropeCurve.getPoint(rk) : new V3(0, 0, 0);
    fall.position.set(VX + tipP.x * 0.5, (lip + topY) / 2, tipP.z * 0.5);
  };

  const W = (x, y, zz) => new V3(x, y, zz);
  const anchors = () => ({
    hopper: W((HOP.x0 + HOP.x1) / 2 - 0.08, HOP.y1 - 0.02, 0),
    mix: W(-0.12, HOP.y0 + 0.03, 0),
    feed: W(0.0, 0.53, 0),
    cyl: W(0.09, CY + CR + 0.003, 0),
    dasher: W(0.06, CY + CR - 0.006, 0),
    product: W(0.15, CY - 0.02, 0),
    coil: W(0.12, CY - COIL.r, 0.0),
    door: W(DOOR.x1, CY + DOOR.r - 0.01, 0),
    valve: W(VX, CY + 0.02, 0),
    handle: W(VX + 0.125, CY + 0.052, 0),
    spout: W(VX, SPOUT + 0.01, 0),
    cone: W(VX + CONE.r * 0.8, CONE.rim - 0.04, 0),
    serve: W(VX, CONE.rim + 0.03, 0),
    motor: W((MOT.x0 + MOT.x1) / 2, MOT.y + MOT.r, 0),
    belt: W(PUL, (MOT.y + CY) / 2, rBig),
    gear: W((GEAR.x0 + GEAR.x1) / 2, CY + 0.035, 0),
    comp: W(COMP.x, COMP.y1 + 0.03, COMP.z),
    cond: W(COND.x1, COND.y1 - 0.02, 0.05),
    fan: W(FAN.x, FAN.y + FAN.r, 0),
    txv: W(TXV[0], TXV[1], TXV[2]),
    panel: W(x1, 0.535, -0.06),
  });
  return {root, update, anchors, M, cutPlane};
}

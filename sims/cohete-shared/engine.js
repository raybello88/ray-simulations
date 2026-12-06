// The F-1, built from code in metres, lying on a horizontal test stand and firing along +x. The thrust chamber and
// its bell come from the contour rocket.js computes (regeneratively cooled tube wall to the 10:1 joint, then the
// extension), the injector and LOX dome, the gimbal into a load cell on the stand, the turbopump on top (LOX and fuel
// impellers, two-stage turbine), the gas generator, the turbine exhaust manifold ringing the bell at 10:1, the ducts.
// Inside the chamber a gas column coloured by temperature, streaked at its real speed (slowed 1:1500); out of the
// exit, a plume shaped by pe/pa. update(s) poses all of it from the sim state.
import * as THREE from 'three';
import {contour, F1, PROF, profAt, radiusAt, XE, XJ, XT} from './rocket.js';

const V3 = THREE.Vector3;
const TAU = Math.PI * 2;
export const AXY = 2.45; // engine axis height over the pad
export const TP = new V3(0.55, AXY + 1.28, 0); // turbopump axis centre
export const GAS_SLOW = 1 / 1500;
export const COL = {
  tube: '#7d8186',
  ext: '#3b3e43',
  dome: '#a9aeb3',
  steel: '#8d9399',
  dark: '#4a4e54',
  stand: '#c2b8a6',
  concrete: '#d8ccb9',
  accent: '#e3562a',
  cut: '#e9c9a8',
  copper: '#b87a4b',
};

// a lathe whose axis runs along +x: prof is [[r, x], ...]
const lathe = (prof, seg = 72) => {
  const g = new THREE.LatheGeometry(prof.map(([r, x]) => new THREE.Vector2(r, x)), seg);
  g.rotateZ(-Math.PI / 2);
  return g;
};
const tubeX = (r0, r1, x0, x1, seg = 64) => lathe([[r0, x0], [r1, x0], [r1, x1], [r0, x1], [r0, x0]], seg);
const rodX = (r, x0, x1, seg = 40) => lathe([[0, x0], [r, x0], [r, x1], [0, x1]], seg);

// the regenerative wall: 178 tubes side by side, as a normal map repeated around the bell
function tubeNormals() {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 4;
  const x = c.getContext('2d');
  for (let i = 0; i < 32; i++) {
    const u = (i + 0.5) / 32 - 0.5; // across one tube, -0.5..0.5
    const nx = Math.max(-0.85, Math.min(0.85, u * 2.2));
    x.fillStyle = `rgb(${Math.round((nx * 0.5 + 0.5) * 255)},128,${Math.round(Math.sqrt(1 - nx * nx) * 127 + 128)})`;
    x.fillRect(i, 0, 1, 4);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(89, 1);
  return t;
}
// the injector face: rings of orifices on copper
function injectorTex() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const x = c.getContext('2d');
  x.fillStyle = COL.copper;
  x.fillRect(0, 0, 512, 512);
  x.strokeStyle = 'rgba(70,40,20,.55)';
  for (let r = 30; r < 250; r += 15) {
    x.lineWidth = 1.2;
    x.beginPath();
    x.arc(256, 256, r, 0, TAU);
    x.stroke();
  }
  x.fillStyle = 'rgba(40,22,12,.85)';
  for (let r = 37; r < 250; r += 15) {
    const n = Math.round((TAU * r) / 9);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      x.beginPath();
      x.arc(256 + r * Math.cos(a), 256 + r * Math.sin(a), 1.6, 0, TAU);
      x.fill();
    }
  }
  // baffles: radial and one ring, the F-1's fix for combustion instability
  x.strokeStyle = 'rgba(60,40,25,.9)';
  x.lineWidth = 6;
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * TAU;
    x.beginPath();
    x.moveTo(256 + 90 * Math.cos(a), 256 + 90 * Math.sin(a));
    x.lineTo(256 + 250 * Math.cos(a), 256 + 250 * Math.sin(a));
    x.stroke();
  }
  x.beginPath();
  x.arc(256, 256, 90, 0, TAU);
  x.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const GAS_VERT = /* glsl */ `
  attribute float aX; attribute float aT; attribute float aTau;
  uniform float uXs; uniform float uRs;
  varying float vX; varying float vT; varying float vTau; varying float vRim;
  void main(){
    vec3 p = position;
    float r = length(p.yz);
    // past the separation point the jet leaves the wall and runs on nearly straight
    if (aX > uXs && r > 1e-4) { float rn = min(r, uRs + (aX - uXs) * 0.07); p.yz *= rn / r; }
    vX = aX; vT = aT; vTau = aTau;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vec3 n = normalize(normalMatrix * normal);
    vRim = abs(dot(n, normalize(-mv.xyz)));
    gl_Position = projectionMatrix * mv;
  }`;
const GAS_FRAG = /* glsl */ `
  uniform float uK; uniform float uPhase; uniform float uPer;
  varying float vX; varying float vT; varying float vTau; varying float vRim;
  void main(){
    float h = clamp(vT, 0.0, 1.0);
    vec3 cold = vec3(0.86, 0.24, 0.07);
    vec3 warm = vec3(0.98, 0.58, 0.18);
    vec3 hot = vec3(1.0, 0.9, 0.62);
    vec3 c = mix(cold, warm, smoothstep(0.25, 0.6, h));
    c = mix(c, hot, smoothstep(0.75, 0.97, h));
    float ph = fract(vTau / uPer - uPhase);
    float band = smoothstep(0.0, 0.06, ph) * (1.0 - smoothstep(0.06, 0.55, ph));
    c *= 0.78 + 0.3 * band;
    float a = uK * (0.28 + 0.55 * (1.0 - vRim) + 0.12 * band);
    gl_FragColor = vec4(min(c, vec3(0.98)), a);
  }`;

const PLUME_VERT = /* glsl */ `
  uniform float uLen; uniform float uR0; uniform float uExp; uniform float uLam; uniform float uX0;
  varying float vS; varying float vRim; varying float vAng;
  float rad(float s){
    float e = uExp;
    float r;
    if (e < 1.0) r = uR0 * (1.0 - (1.0 - sqrt(e)) * 0.42 * sin(min(s / uLam, 1.0) * 1.5708)) + s * 0.045;
    else r = uR0 * (1.0 + (pow(min(e, 400.0), 0.36) - 1.0) * 0.75 * (1.0 - exp(-s / (0.9 * uR0)))) + s * 0.06;
    float d = e < 8.0 ? 1.0 : 0.0;
    r *= 1.0 + 0.07 * d * cos(6.2832 * s / uLam) * exp(-s / (3.0 * uLam));
    return r;
  }
  void main(){
    float s = position.x * uLen;
    vec2 dir = position.yz / max(1e-4, length(position.yz));
    vec3 p = vec3(uX0 + s, dir * rad(s));
    vS = s; vAng = atan(dir.y, dir.x);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vec3 n = normalize(normalMatrix * vec3(0.0, dir));
    vRim = abs(dot(n, normalize(-mv.xyz)));
    gl_Position = projectionMatrix * mv;
  }`;
const PLUME_FRAG = /* glsl */ `
  uniform float uK; uniform float uExp; uniform float uLam; uniform float uLen; uniform float uT;
  varying float vS; varying float vRim; varying float vAng;
  float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
  void main(){
    float s = vS;
    float fall = exp(-s / (uLen * 0.32));
    float dense = clamp(1.0 / uExp, 0.0, 1.0); // thick and bright in air, thin in vacuum
    float diam = uExp < 8.0 ? exp(-pow(fract(s / uLam + 0.5) - 0.5, 2.0) / 0.004) * exp(-s / (2.5 * uLam)) : 0.0;
    float n = noise(vec2(s * 1.3 - uT * 22.0, vAng * 3.0 + uT * 3.0));
    vec3 c = mix(vec3(0.9, 0.3, 0.08), vec3(1.0, 0.6, 0.2), clamp(fall * 1.1, 0.0, 1.0));
    c = mix(c, vec3(1.0, 0.88, 0.6), clamp(diam * 0.9, 0.0, 1.0));
    // the F-1's own signature: the fuel-rich turbine exhaust wraps the jet in a dark curtain for its first metres
    float curtain = pow(1.0 - vRim, 0.6) * exp(-s / 6.0) * dense * 0.85;
    c = mix(c, vec3(0.2, 0.13, 0.09), curtain);
    float a = uK * fall * (0.6 + 0.45 * vRim + 0.5 * diam) * (0.75 + 0.35 * n) * mix(0.32, 1.0, dense);
    gl_FragColor = vec4(min(c, vec3(0.98)), clamp(a, 0.0, 0.92));
  }`;

export function buildEngine() {
  const root = new THREE.Group();
  const eng = new THREE.Group();
  eng.position.y = AXY;
  root.add(eng);
  // the section cut keeps z <= c; off is c = 100 (same program, no recompile on the toggle)
  const cutPlane = new THREE.Plane(new V3(0, 0, -1), 100);
  const clip = [cutPlane];
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({color, roughness: 0.5, metalness: 0.45, envMapIntensity: 0.55, clippingPlanes: clip, side: THREE.DoubleSide, ...o});
  const tn = tubeNormals();
  const M = {
    tube: std(COL.tube, {roughness: 0.48, metalness: 0.6, normalMap: tn, normalScale: new THREE.Vector2(1.4, 1.4)}),
    ext: std(COL.ext, {roughness: 0.62, metalness: 0.35}),
    dome: std(COL.dome, {roughness: 0.45, metalness: 0.6}),
    steel: std(COL.steel, {roughness: 0.45, metalness: 0.65}),
    dark: std(COL.dark, {roughness: 0.55, metalness: 0.5}),
    band: std('#5b5f65', {roughness: 0.5, metalness: 0.55}),
    inj: std('#ffffff', {map: injectorTex(), roughness: 0.55, metalness: 0.5}),
    blade: std('#c9ced3', {roughness: 0.4, metalness: 0.7}),
    gg: std('#8a6f58', {roughness: 0.5, metalness: 0.5}),
    cut: new THREE.MeshBasicMaterial({color: COL.cut, side: THREE.BackSide, clippingPlanes: clip}),
    glass: new THREE.MeshStandardMaterial({color: '#e6eef3', roughness: 0.1, metalness: 0, transparent: true, opacity: 0.14, depthWrite: false, envMapIntensity: 1.1, side: THREE.DoubleSide}),
    stand: new THREE.MeshStandardMaterial({color: COL.stand, roughness: 0.6, metalness: 0.3, envMapIntensity: 0.5}),
    concrete: new THREE.MeshStandardMaterial({color: COL.concrete, roughness: 0.9, metalness: 0}),
    cell: new THREE.MeshStandardMaterial({color: '#3d4247', roughness: 0.5, metalness: 0.5}),
    cellLed: new THREE.MeshBasicMaterial({color: '#5a2a1c'}),
  };
  const cuts = [];
  const shells = []; // meshes that turn to glass in the glass mode: [mesh, its solid material]
  const add = (geo, mat, parent = eng, {cast = true, cut = false, glass = false} = {}) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = cast;
    m.receiveShadow = true;
    parent.add(m);
    if (cut) {
      const b = new THREE.Mesh(geo, M.cut);
      b.renderOrder = -1;
      parent.add(b);
      cuts.push(b);
    }
    if (glass) shells.push([m, mat]);
    return m;
  };

  // ------------------------------------------------------------ thrust chamber and bell
  const prof = contour(150);
  const wallT = (x) => (x < XJ ? 0.04 : 0.022);
  const shell = (x0, x1, mat) => {
    const inner = prof.filter(([, x]) => x >= x0 - 1e-6 && x <= x1 + 1e-6);
    const pts = [...inner, ...inner.slice().reverse().map(([r, x]) => [r + wallT(x), x])];
    pts.push(inner[0]);
    return add(lathe(pts, 120), mat, eng, {cut: true, glass: true});
  };
  shell(0, XJ, M.tube);
  shell(XJ, XE, M.ext);
  // hat bands: the stiffeners around the tube bundle; the joint flange; the exit lip
  for (const x of [0.45, 1.45, 1.85, 2.3, 2.75]) {
    const r = radiusAt(x) + 0.04;
    add(tubeX(r, r + 0.03, x - 0.035, x + 0.035, 96), M.band, eng, {cut: true, glass: true});
  }
  add(tubeX(radiusAt(XJ) + 0.02, radiusAt(XJ) + 0.07, XJ - 0.05, XJ + 0.05, 96), M.band, eng, {cut: true, glass: true});
  add(tubeX(F1.Re + 0.005, F1.Re + 0.05, XE - 0.06, XE, 96), M.band, eng, {cut: true, glass: true});
  for (const x of [3.75, 4.35]) {
    const r = radiusAt(x) + 0.022;
    add(tubeX(r, r + 0.025, x - 0.03, x + 0.03, 96), M.band, eng, {cut: true, glass: true});
  }

  // ------------------------------------------------------------ injector, LOX dome, gimbal
  const inj = add(new THREE.CircleGeometry(F1.Rc + 0.002, 72), M.inj, eng);
  inj.rotation.y = Math.PI / 2; // faces +x, into the chamber
  inj.position.x = 0.004;
  const Rd = F1.Rc + 0.07;
  add(lathe([[Rd, 0.02], [Rd, -0.08], [Rd - 0.06, -0.16], [0.52, -0.28], [0.36, -0.38], [0.18, -0.44], [0, -0.46]], 72), M.dome, eng, {cut: true, glass: true});
  add(tubeX(F1.Rc + 0.035, Rd + 0.03, -0.03, 0.03, 96), M.band, eng, {cut: true}); // injector flange
  // gimbal: a block on the dome and the bearing into the stand
  const gim = add(new THREE.BoxGeometry(0.32, 0.42, 0.42), M.dark, eng);
  gim.position.x = -0.6;
  add(rodX(0.14, -0.86, -0.78), M.steel, eng);
  const gb = add(new THREE.SphereGeometry(0.13, 32, 16), M.steel, eng);
  gb.position.x = -0.8;

  // ------------------------------------------------------------ fuel manifold at the injector end, turbine exhaust manifold at 10:1
  const torusX = (R, r, x, mat, cut = true) => {
    const t = add(new THREE.TorusGeometry(R, r, 18, 120), mat, eng, {cut, glass: true});
    t.rotation.y = Math.PI / 2;
    t.position.x = x;
    return t;
  };
  torusX(F1.Rc + 0.15, 0.085, 0.16, M.dome);
  const RJ = radiusAt(XJ);
  torusX(RJ + 0.2, 0.16, XJ - 0.18, M.dark);

  // ------------------------------------------------------------ turbopump
  const tp = new THREE.Group();
  tp.position.copy(TP).sub(new V3(0, AXY, 0));
  eng.add(tp);
  const tpx = (x) => x - TP.x; // world x on the pump's own axis
  add(lathe([[0, tpx(-0.55)], [0.2, tpx(-0.55)], [0.2, tpx(-0.38)], [0.26, tpx(-0.36)], [0.26, tpx(-0.33)], [0.2, tpx(-0.31)], [0.21, tpx(-0.1)], [0.36, tpx(0.02)], [0.36, tpx(1.0)], [0.44, tpx(1.06)], [0.46, tpx(1.38)], [0.3, tpx(1.48)], [0, tpx(1.5)]], 72), M.steel, tp, {cut: true, glass: true});
  // the two volutes: LOX near the inlet, fuel in the middle
  for (const [x, R, r] of [[0.15, 0.4, 0.13], [0.68, 0.38, 0.12]]) {
    const v = add(new THREE.TorusGeometry(R, r, 16, 64), M.dome, tp, {cut: true, glass: true});
    v.rotation.y = Math.PI / 2;
    v.position.x = tpx(x);
  }
  // rotating parts: inducer + LOX impeller, fuel impeller, two turbine wheels, the shaft
  const rotor = new THREE.Group();
  tp.add(rotor);
  add(rodX(0.05, tpx(-0.45), tpx(1.4)), M.blade, rotor, {cast: false});
  const wheel = (x, R, w, n, pitch) => {
    const g = new THREE.Group();
    g.position.x = tpx(x);
    rotor.add(g);
    add(rodX(R * 0.45, -w / 2, w / 2), M.blade, g, {cast: false});
    for (let i = 0; i < n; i++) {
      const b = add(new THREE.BoxGeometry(w, R * 0.6, 0.012), M.blade, g, {cast: false});
      const a = (i / n) * TAU;
      b.position.set(0, Math.cos(a) * R * 0.7, Math.sin(a) * R * 0.7);
      b.rotation.x = -a;
      b.rotation.y = pitch;
    }
    return g;
  };
  wheel(-0.4, 0.18, 0.12, 4, 0.9); // inducer, steep helix
  wheel(0.15, 0.3, 0.1, 12, 0.3);
  wheel(0.68, 0.29, 0.1, 12, 0.3);
  wheel(1.18, 0.4, 0.06, 36, 0.5);
  wheel(1.3, 0.4, 0.06, 36, -0.5);
  // LOX inlet flange and the two fuel inlets on top
  add(tubeX(0.2, 0.27, tpx(-0.62), tpx(-0.55)), M.band, tp, {cut: true});
  for (const z of [-0.2, 0.2]) {
    const g = new THREE.CylinderGeometry(0.11, 0.11, 0.42, 32, 1, true);
    const f = add(g, M.dome, tp, {cut: true, glass: true});
    f.position.set(tpx(0.68), 0.5, z);
    const fl = add(new THREE.CylinderGeometry(0.15, 0.15, 0.04, 32), M.band, tp, {cut: true});
    fl.position.set(tpx(0.68), 0.71, z);
  }
  // gas generator: a small chamber beside the turbine
  const gg = new THREE.Group();
  gg.position.set(tpx(1.2), 0.15, 0.58);
  tp.add(gg);
  add(new THREE.CylinderGeometry(0.11, 0.11, 0.45, 32), M.gg, gg, {cut: true});
  const ggd = add(new THREE.SphereGeometry(0.11, 32, 12, 0, TAU, 0, Math.PI / 2), M.gg, gg, {cut: true});
  ggd.position.y = 0.225;

  // ------------------------------------------------------------ ducts
  const duct = (pts, r, mat) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new V3(...p))), 48, r, 20), mat, eng, {cut: true, glass: true});
  const ty = TP.y - AXY;
  // LOX discharge into the dome, two lines
  for (const z of [-1, 1]) duct([[0.15, ty - 0.35, z * 0.3], [0.05, ty - 0.75, z * 0.4], [-0.2, 0.62, z * 0.35], [-0.24, 0.42, z * 0.25]], 0.085, M.dome);
  // fuel discharge down to the manifold
  for (const z of [-1, 1]) duct([[0.68, ty - 0.32, z * 0.3], [0.6, ty - 0.7, z * 0.5], [0.28, 0.85, z * 0.55], [0.16, F1.Rc + 0.18, z * 0.4]], 0.075, M.dome);
  // turbine exhaust: from the turbine casing back along the bell to the manifold at 10:1
  duct([[1.5, ty, 0], [1.9, ty - 0.1, 0], [2.6, RJ * 0.7 + 0.9, 0], [XJ - 0.3, RJ + 0.42, 0], [XJ - 0.18, RJ + 0.3, 0]], 0.17, M.dark);
  // gas generator feed into the turbine
  duct([[tpx(1.2) + TP.x, ty + 0.38, 0.58], [1.2, ty + 0.5, 0.3], [1.2, ty + 0.45, 0]], 0.04, M.gg);

  // ------------------------------------------------------------ the gas and the plume
  const gasGeo = lathe(prof.map(([r, x]) => [r * 0.965, x]).filter(([, x]) => x > 0.012), 72);
  {
    const pos = gasGeo.attributes.position;
    const n = pos.count;
    const aX = new Float32Array(n);
    const aT = new Float32Array(n);
    const aTau = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = pos.getX(i);
      aX[i] = x;
      aT[i] = profAt('T', x);
      aTau[i] = profAt('tau', x);
    }
    gasGeo.setAttribute('aX', new THREE.BufferAttribute(aX, 1));
    gasGeo.setAttribute('aT', new THREE.BufferAttribute(aT, 1));
    gasGeo.setAttribute('aTau', new THREE.BufferAttribute(aTau, 1));
  }
  const gasU = {uK: {value: 0}, uPhase: {value: 0}, uPer: {value: 0.00028}, uXs: {value: 99}, uRs: {value: 1}};
  const gasMat = new THREE.ShaderMaterial({vertexShader: GAS_VERT, fragmentShader: GAS_FRAG, uniforms: gasU, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide});
  const gas = new THREE.Mesh(gasGeo, gasMat);
  gas.renderOrder = 2;
  eng.add(gas);

  const plumeGeo = new THREE.CylinderGeometry(1, 1, 1, 64, 160, true);
  plumeGeo.rotateZ(-Math.PI / 2);
  plumeGeo.translate(0.5, 0, 0); // x from 0 to 1
  const plU = {uK: {value: 0}, uLen: {value: 26}, uR0: {value: F1.Re}, uExp: {value: 1}, uLam: {value: 4}, uX0: {value: XE}, uT: {value: 0}};
  const plume = new THREE.Mesh(plumeGeo, new THREE.ShaderMaterial({vertexShader: PLUME_VERT, fragmentShader: PLUME_FRAG, uniforms: plU, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide}));
  plume.renderOrder = 3;
  plume.frustumCulled = false;
  eng.add(plume);
  const glow = new THREE.PointLight('#ff8a3c', 0, 16, 2);
  glow.position.set(XE + 2.5, 0, 0);
  eng.add(glow);

  // ------------------------------------------------------------ the stand: thrust block, frame, load cell
  const stand = new THREE.Group();
  root.add(stand);
  const box = (w, h, d, x, y, z, mat) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    stand.add(m);
    return m;
  };
  box(0.6, 5.2, 4.8, -1.72, 2.6, 0, M.concrete); // thrust block
  const near = [];
  for (const z of [-1.5, 1.5]) {
    const col = box(0.32, 4.6, 0.32, -1.2, 2.3, z, M.stand);
    if (z > 0) near.push(col);
    // diagonal braces back to the block
    const b = box(0.16, 2.6, 0.16, -1.36, 1.25, z, M.stand);
    b.rotation.z = -0.12;
    if (z > 0) near.push(b);
  }
  box(0.36, 0.42, 3.4, -1.2, AXY, 0, M.stand); // crossbeam at the axis
  box(0.36, 0.3, 3.4, -1.2, 4.45, 0, M.stand);
  // the load cell between the gimbal and the crossbeam: it reads the thrust
  const cell = new THREE.Mesh(rodX(0.17, -1.02, -0.86), M.cell);
  cell.position.y = AXY;
  cell.castShadow = true;
  stand.add(cell);
  const led = new THREE.Mesh(tubeX(0.172, 0.18, -0.96, -0.92), M.cellLed);
  led.position.y = AXY;
  stand.add(led);
  // feed lines from the stage tanks, coming down to the pump inlets
  const feed = (pts, r) => {
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new V3(...p))), 40, r, 16), M.stand);
    m.castShadow = true;
    stand.add(m);
  };

  // ------------------------------------------------------------ update
  let mode = '';
  const sp = {};
  const update = (s) => {
    if (s.mode !== mode) {
      mode = s.mode;
      cutPlane.constant = mode === 'section' ? 0 : 100;
      for (const c of cuts) c.visible = mode === 'section';
      for (const n of near) n.visible = mode !== 'section';
      for (const [m, mat] of shells) {
        m.material = mode === 'glass' ? M.glass : mat;
        m.castShadow = mode !== 'glass';
      }
    }
    rotor.rotation.x = s.rotor;
    const k = s.k;
    gasU.uK.value = Math.min(1, k * 1.6);
    gasU.uPhase.value = s.gasPhase;
    gasU.uXs.value = s.sep ? s.xSep : 99;
    gasU.uRs.value = radiusAt(Math.min(XE, s.xSep)) * 0.965;
    gas.visible = k > 0.003;
    plU.uK.value = Math.min(1, k * 1.25);
    plU.uExp.value = Math.max(0.15, s.expansion);
    plU.uR0.value = s.sep ? radiusAt(s.xSep) * 0.965 + (XE - s.xSep) * 0.07 : F1.Re * 0.98;
    plU.uLam.value = Math.max(1.2, F1.Re * 2 * Math.sqrt(s.Me * s.Me - 1) * 0.55 * Math.sqrt(Math.min(3, Math.max(0.25, s.expansion))));
    plU.uLen.value = 8 + 22 * Math.sqrt(k);
    plU.uT.value = s.t;
    plume.visible = k > 0.003;
    glow.intensity = 30 * k * k * (0.92 + 0.08 * Math.sin(s.t * 37) * Math.sin(s.t * 23));
    M.cellLed.color.set(k > 0.05 ? COL.accent : '#5a2a1c');
    sp.k = k;
  };
  // world points the callouts point at
  const W = (x, y, z) => new V3(x, y + AXY, z);
  const anchors = () => ({
    chamber: W(0.42, F1.Rc + 0.04, 0.35),
    injector: W(0.01, 0.38, 0.1),
    throat: W(XT, F1.Rt + 0.04, 0.2),
    tubes: W(2.1, radiusAt(2.1) + 0.03, 0.55),
    ext: W(4.2, -radiusAt(4.2) * 0.6, radiusAt(4.2) * 0.75),
    manifold: W(XJ - 0.18, -RJ - 0.25, 0.4),
    turbopump: W(TP.x + 0.15, TP.y - AXY + 0.42, 0.12),
    turbine: W(1.25, TP.y - AXY + 0.46, 0),
    gg: W(TP.x + 0.65, TP.y - AXY + 0.4, 0.58),
    gimbal: W(-0.6, 0.22, 0.12),
    cell: new V3(-0.94, AXY + 0.18, 0.1),
    plume: W(XE + 3.5, 0.6, 0),
    gas: W(XT + 0.9, 0, 0),
    exit: W(XE, F1.Re * 0.75, F1.Re * 0.6),
  });
  return {root, update, anchors, M, cutPlane};
}

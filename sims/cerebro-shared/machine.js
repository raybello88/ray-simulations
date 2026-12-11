// The brain built from code, in metres at real size: two hemispheres with gyri and sulci (four lobes each), the
// cerebellum with its folia, brainstem and spinal cord (shortened), the deep nuclei (thalamus, hypothalamus,
// hippocampus, amygdala, basal ganglia, corpus callosum), eyes and optic nerves, the inner ear, a right hand over a
// candle on its nerve, and beside it one neuron blown up with its synapse. update(s) lights every region from the task
// and runs the neuron's spikes; anchors() gives world points for the callouts.
import * as THREE from 'three';
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {K} from './cerebro.js';

const V3 = THREE.Vector3;
const TAU = Math.PI * 2;
export const BC = new V3(0, 0.3, 0); // the brain's centre in the room
export const COL = {
  acc: '#e3562a',
  base: '#e8cfc3',
  lobe: {frontal: '#cdb8e3', parietal: '#b9d3ea', temporal: '#c3e0bb', occipital: '#f0d9a3'},
  cereb: '#e4b2a3',
  stem: '#dcb4a2',
  deep: {thal: '#b796cf', hypo: '#e0a07c', hipp: '#7fb3a4', amyg: '#d98b8b', basal: '#8ea6cf', cc: '#ead7b5'},
  white: '#f6f1e9',
  cut: '#d9b2a2',
};
const LOBES = ['frontal', 'parietal', 'temporal', 'occipital'];
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const sstep = (a, b, x) => {
  const k = clamp((x - a) / (b - a), 0, 1);
  return k * k * (3 - 2 * k);
};

// ------------------------------------------------------------------ noise (deterministic)
const hash3 = (x, y, z) => {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};
const fade = (t) => t * t * (3 - 2 * t);
function rng0(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = fade(x - xi), yf = fade(y - yi), zf = fade(z - zi);
  const l = (a, b, k) => a + (b - a) * k;
  const c = (dx, dy, dz) => hash3(xi + dx, yi + dy, zi + dz);
  return l(l(l(c(0, 0, 0), c(1, 0, 0), xf), l(c(0, 1, 0), c(1, 1, 0), xf), yf), l(l(c(0, 0, 1), c(1, 0, 1), xf), l(c(0, 1, 1), c(1, 1, 1), xf), yf), zf);
}
// improved Perlin noise, −1..1
const PERM = (() => {
  const r = rng0(11);
  const p = Array.from({length: 256}, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  return Uint8Array.from([...p, ...p]);
})();
function grad(h, x, y, z) {
  const u = (h & 15) < 8 ? x : y;
  const v = (h & 15) < 4 ? y : (h & 15) === 12 || (h & 15) === 14 ? x : z;
  return ((h & 1) === 0 ? u : -u) + ((h & 2) === 0 ? v : -v);
}
function pnoise(x, y, z) {
  const X = Math.floor(x) & 255, Y = Math.floor(y) & 255, Z = Math.floor(z) & 255;
  x -= Math.floor(x);
  y -= Math.floor(y);
  z -= Math.floor(z);
  const f = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const u = f(x), v = f(y), w = f(z);
  const l = (a, b, k) => a + (b - a) * k;
  const P = PERM;
  const A = P[X] + Y, AA = P[A] + Z, AB = P[A + 1] + Z, B = P[X + 1] + Y, BA = P[B] + Z, BB = P[B + 1] + Z;
  return l(
    l(l(grad(P[AA], x, y, z), grad(P[BA], x - 1, y, z), u), l(grad(P[AB], x, y - 1, z), grad(P[BB], x - 1, y - 1, z), u), v),
    l(l(grad(P[AA + 1], x, y, z - 1), grad(P[BA + 1], x - 1, y, z - 1), u), l(grad(P[AB + 1], x, y - 1, z - 1), grad(P[BB + 1], x - 1, y - 1, z - 1), u), v),
    w,
  );
}
const rng = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// ------------------------------------------------------------------ the hemisphere's shape (left one, +x)
// the lateral (Sylvian) fissure and the central sulcus as lines on the side of the brain
export const ys = (z) => (z > -0.035 ? -0.02 + (0.04 - z) * (0.026 / 0.075) : 0.006 + (-0.035 - z) * 0.4);
export const zc = (y) => 0.022 - 0.03 * (y / 0.058);
function shape(nx, ny, nz) {
  // lateral side round; medial side a nearly flat wall with a tight top corner
  let x = nx < 0 ? 0.036 - 0.0345 * Math.pow(-nx, 0.12) : 0.036 + 0.034 * nx;
  const sy = Math.sign(ny) * Math.pow(Math.abs(ny), 0.85);
  const sz = Math.sign(nz) * Math.pow(Math.abs(nz), 0.9);
  let y = sy > 0 ? 0.058 * sy : 0.03 * sy;
  const z = 0.083 * sz;
  const front = Math.max(0, sz);
  x = 0.003 + (x - 0.003) * (1 - 0.16 * front * front);
  if (sy > 0) y *= 1 - 0.12 * front * front;
  // the temporal lobe hangs lower on the outer side, along the middle
  const lat = sstep(-0.15, 0.55, nx);
  const mid = Math.exp(-(((sz + 0.08) / 0.5) ** 2));
  if (sy < 0) y -= 0.021 * lat * mid * Math.min(1, -sy * 2.2);
  // under the frontal lobe the floor rises ahead of the temporal pole
  if (sy < 0 && sz > 0.4) y += 0.013 * sstep(0.4, 0.75, sz) * -sy;
  // the occipital pole sits a little low
  if (sz < -0.6) y -= 0.006 * sstep(-0.6, -1, sz);
  // the medial wall opens a pocket around the deep nuclei and the brainstem
  if (nx < 0) {
    const pk = Math.exp(-(((y + 0.01) / 0.016) ** 2) - ((z + 0.004) / 0.032) ** 2);
    x += 0.021 * pk * Math.min(1, -nx * 3);
  }
  return [x, y, z];
}
function lobeOf(x, y, z) {
  if (y < ys(z) && z < 0.052 && z > -0.064) return 2;
  if (z < -0.06 + 0.01 * (y / 0.058)) return 3;
  if (z > zc(y)) return 0;
  return 1;
}

function buildHemisphere() {
  let g = new THREE.IcosahedronGeometry(1, 64);
  g.deleteAttribute('normal');
  g.deleteAttribute('uv');
  g = mergeVertices(g);
  const pos = g.attributes.position;
  const n = pos.count;
  const base = new Float32Array(n * 3);
  const lobe = new Uint8Array(n);
  const sulc = new Float32Array(n);
  const p = new V3();
  const c0 = new V3(0.034, 0.008, 0);
  for (let i = 0; i < n; i++) {
    p.fromBufferAttribute(pos, i).normalize();
    const [x, y, z] = shape(p.x, p.y, p.z);
    base[i * 3] = x;
    base[i * 3 + 1] = y;
    base[i * 3 + 2] = z;
    lobe[i] = lobeOf(x, y, z);
    const rx = 0.82 * x + 0.41 * y - 0.4 * z;
    const ry = -0.3 * x + 0.9 * y + 0.31 * z;
    const rz = 0.49 * x - 0.15 * y + 0.86 * z;
    // gyri: grooves along the zero lines of a warped noise, ~1 cm apart
    const wx = rx * 68 + 0.9 * pnoise(rx * 26 + 7, ry * 26, rz * 26);
    const wy = ry * 68 + 0.9 * pnoise(rx * 26, ry * 26 + 3, rz * 26 + 11);
    const wz = rz * 68 + 0.9 * pnoise(rx * 26 + 5, ry * 26 + 9, rz * 26);
    // Perlin noise is zero on its whole lattice: two layers on offset, rotated lattices keep the grooves off any grid
    const a = 0.6 * pnoise(wx, wy, wz) + 0.6 * pnoise(0.8 * wy + 0.6 * wz + 13.37, 0.8 * wz - 0.6 * wx + 7.71, 0.8 * wx + 0.6 * wy + 3.19);
    const b = pnoise(wx * 1.7 + 17.5, wy * 1.63 + 4.25, wz * 1.71 + 9.75);
    // soft valleys and rounded crowns
    let d = Math.max(Math.exp(-((a / 0.1) ** 2)), 0.5 * Math.exp(-((b / 0.07) ** 2)));
    const outer = x > 0.012;
    // the big ones: lateral fissure, central sulcus, parieto-occipital
    if (outer && z < 0.05 && z > -0.05) d = Math.max(d, 1.35 * (1 - sstep(0.0015, 0.0045, Math.abs(y - ys(z)))) * sstep(0.02, 0.04, x));
    if (y > ys(z) + 0.006) d = Math.max(d, 1.15 * (1 - sstep(0.001, 0.0035, Math.abs(z - zc(y)))));
    if (y > 0.01) d = Math.max(d, 0.9 * (1 - sstep(0.001, 0.003, Math.abs(z + 0.06 - 0.01 * (y / 0.058)))) * sstep(0.01, 0.04, y));
    // the medial wall and the pocket stay smoother
    if (!outer) d *= 0.55;
    sulc[i] = Math.min(1, d);
    const dir = p.set(x, y, z).sub(c0).normalize();
    // grooves cut along the outward direction; on the medial wall only a little, so the fissure stays narrow
    const k = (-0.0045 * Math.min(1.3, d) + 0.0006) * (outer ? 1 : 0.35);
    pos.setXYZ(i, x + dir.x * k, y + dir.y * k, z + dir.z * k);
  }
  g.computeVertexNormals();
  return {g, base, lobe, sulc, n};
}

// sub-areas of the cortex: weight per vertex from the undisplaced position
const gauss = (x, y, z, c, s) => Math.exp(-((x - c[0]) ** 2 + (y - c[1]) ** 2 + (z - c[2]) ** 2) / (2 * s * s));
const AREAS = {
  motor: {left: true, w: (x, y, z, l) => (l === 0 && y > ys(z) + 0.004 ? sstep(0, 0.002, z - zc(y)) * (1 - sstep(0.011, 0.016, z - zc(y))) : 0)},
  somato: {left: true, w: (x, y, z, l) => (l === 1 && y > ys(z) + 0.004 ? sstep(0, 0.002, zc(y) - z) * (1 - sstep(0.011, 0.016, zc(y) - z)) : 0)},
  pref: {w: (x, y, z, l) => (l === 0 ? sstep(0.044, 0.064, z) : 0)},
  broca: {left: true, w: (x, y, z, l) => (l === 0 ? gauss(x, y, z, [0.06, -0.002, 0.042], 0.011) : 0)},
  wern: {left: true, w: (x, y, z, l) => (l === 2 || l === 1 ? gauss(x, y, z, [0.062, -0.004, -0.034], 0.011) : 0)},
  aud: {w: (x, y, z, l) => (l === 2 ? gauss(x, y, z, [0.066, -0.016, 0.004], 0.011) : 0)},
  v1: {w: (x, y, z, l) => (l === 3 ? sstep(-0.062, -0.078, z) : 0)},
  ventral: {w: (x, y, z, l) => (l === 2 ? sstep(-0.018, -0.032, y) : 0)},
  dorsal: {w: (x, y, z, l) => (l === 1 ? sstep(-0.02, -0.035, z) * sstep(0.012, 0.03, y) : 0)},
  assoc: {w: (x, y, z, l) => (x > 0.02 && (l === 1 || l === 2) ? gauss(x, y, z, [0.062, 0.012, -0.042], 0.016) : 0)},
};
export const AREA_KEYS = Object.keys(AREAS);
// targets for the region points; cortical ones snap to the surface
const TGT = {
  frontal: [0.062, 0.03, 0.05], parietal: [0.052, 0.05, -0.03], temporal: [0.07, -0.03, -0.005], occipital: [0.036, 0.01, -0.084],
  motor: [0.052, 0.046, 0.013], somato: [0.05, 0.046, -0.012], pref: [0.036, 0.022, 0.08], broca: [0.062, -0.002, 0.044],
  wern: [0.064, -0.004, -0.036], aud: [0.068, -0.016, 0.004], v1: [0.028, 0.004, -0.086], ventral: [0.058, -0.042, -0.02],
  dorsal: [0.046, 0.042, -0.048], assoc: [0.064, 0.014, -0.044], sylv: [0.068, -0.003, 0.006], central: [0.05, 0.05, 0.006],
  lhemi: [0.03, 0.058, 0.01],
};
const CORTEX_TGT = Object.keys(TGT);

const GLOW_VERT = (s) => s.replace('#include <common>', '#include <common>\nattribute float aGlow;\nvarying float vGlow;\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow; vP = position;');
const GLOW_FRAG = (s) =>
  s
    .replace('#include <common>', '#include <common>\nuniform float uT; uniform vec3 uAcc; varying float vGlow; varying vec3 vP;')
    .replace('#include <color_fragment>', '#include <color_fragment>\n float gk = pow(clamp(vGlow, 0.0, 1.0), 0.6); diffuseColor.rgb = mix(diffuseColor.rgb, uAcc, gk * 0.8);')
    .replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
 float fl = fract(sin(dot(floor(vP * 700.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
 float sp = step(0.8, fract(fl * 7.0 + uT));
 totalEmissiveRadiance += uAcc * (pow(clamp(vGlow, 0.0, 1.0), 0.6) * (0.4 + 0.35 * sp) + 0.07 * sp * step(0.9, fl));`,
    );

export function buildMachine() {
  const root = new THREE.Group();
  const brain = new THREE.Group();
  brain.position.copy(BC);
  root.add(brain);
  const U = {t: {value: 0}, acc: {value: new THREE.Color(COL.acc)}};
  const cutPlane = new THREE.Plane(new V3(1, 0, 0), 100);
  const clip = [cutPlane];
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({color, roughness: 0.62, metalness: 0, envMapIntensity: 0.55, ...o});
  const glowify = (m) => {
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uT = U.t;
      sh.uniforms.uAcc = U.acc;
      sh.vertexShader = GLOW_VERT(sh.vertexShader);
      sh.fragmentShader = GLOW_FRAG(sh.fragmentShader);
    };
    m.customProgramCacheKey = () => 'glow' + (m.transparent ? 't' : 's');
    return m;
  };
  const regions = []; // [object, region key] for picking
  const lit = {}; // region -> [materials whose emissive follows it]
  const litAdd = (k, m) => (lit[k] = lit[k] || []).push(m);

  // ---------------------------------------------------------------- hemispheres
  const H = buildHemisphere();
  const hemiPlane = new THREE.Plane(new V3(1, 0, 0), 100);
  const cortexMat = glowify(std('#ffffff', {vertexColors: true, roughness: 0.66, clippingPlanes: [hemiPlane]}));
  const cortexGlass = glowify(std('#ffffff', {vertexColors: true, roughness: 0.3, transparent: true, opacity: 0.17, depthWrite: false, side: THREE.DoubleSide}));
  const hemiCap = [];
  const hemis = [1, -1].map((side) => {
    const g = H.g.clone();
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(H.n * 3), 3));
    g.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(H.n), 1));
    const m = new THREE.Mesh(g, cortexMat);
    m.scale.x = side;
    m.castShadow = true;
    m.receiveShadow = true;
    brain.add(m);
    // region weights for this side
    const W = {};
    for (const [k, a] of Object.entries(AREAS)) {
      if (a.left && side < 0) continue;
      const w = new Float32Array(H.n);
      let any = false;
      for (let i = 0; i < H.n; i++) {
        const v = a.w(H.base[i * 3], H.base[i * 3 + 1], H.base[i * 3 + 2], H.lobe[i]);
        w[i] = v;
        if (v > 0.01) any = true;
      }
      if (any) W[k] = w;
    }
    m.userData.hemi = {side, W};
    if (side > 0) {
      // the cut face: the shell's inside in a flat tissue colour, seen only in section
      const cap = new THREE.Mesh(g, new THREE.MeshBasicMaterial({color: '#e2c3b2', side: THREE.BackSide, clippingPlanes: [hemiPlane]}));
      cap.visible = false;
      m.add(cap);
      hemiCap.push(cap);
    }
    regions.push([m, 'cortex']);
    return m;
  });
  const lobeCol = LOBES.map((k) => new THREE.Color(COL.lobe[k]));
  const baseCol = new THREE.Color(COL.base);
  const tc = new THREE.Color();
  let colKey = '';
  const paint = (selLobe) => {
    const key = String(selLobe);
    if (key === colKey) return;
    colKey = key;
    for (const m of hemis) {
      const c = m.geometry.attributes.color;
      for (let i = 0; i < H.n; i++) {
        const l = H.lobe[i];
        const k = selLobe < 0 ? 0.55 : l === selLobe ? 0.95 : 0.22;
        tc.copy(baseCol).lerp(lobeCol[l], k).multiplyScalar(1 - 0.5 * H.sulc[i]);
        c.setXYZ(i, tc.r, tc.g, tc.b);
      }
      c.needsUpdate = true;
    }
  };
  paint(-1);
  // snap the region targets to the left hemisphere's displaced surface
  const SP = {};
  {
    const pos = H.g.attributes.position;
    for (const k of CORTEX_TGT) {
      const t = TGT[k];
      let best = 1e9;
      let bi = 0;
      for (let i = 0; i < H.n; i++) {
        const d = (pos.getX(i) - t[0]) ** 2 + (pos.getY(i) - t[1]) ** 2 + (pos.getZ(i) - t[2]) ** 2;
        if (d < best) {
          best = d;
          bi = i;
        }
      }
      SP[k] = new V3().fromBufferAttribute(pos, bi);
    }
  }

  // ---------------------------------------------------------------- cerebellum
  const add = (geo, mat, parent = brain, {cut = false, cast = true, region} = {}) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = cast;
    m.receiveShadow = true;
    parent.add(m);
    if (cut) {
      mat.clippingPlanes = clip;
      const capM = new THREE.MeshBasicMaterial({color: COL.cut, side: THREE.BackSide, clippingPlanes: clip});
      const cap = new THREE.Mesh(geo, capM);
      m.add(cap);
      m.userData.cap = cap;
      cuts.push(cap);
    }
    if (region) regions.push([m, region]);
    return m;
  };
  const cuts = [];
  {
    let g = new THREE.IcosahedronGeometry(1, 40);
    g.deleteAttribute('normal');
    g.deleteAttribute('uv');
    g = mergeVertices(g);
    const pos = g.attributes.position;
    const p = new V3();
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).normalize();
      let x = 0.05 * p.x;
      let y = (p.y > 0 ? 0.022 : 0.026) * p.y;
      const z = 0.032 * p.z;
      // flat on top where it meets the occipital lobes, a notch for the vermis
      if (p.y > 0) y *= 1 - 0.25 * p.y;
      const ver = Math.exp(-((x / 0.006) ** 2));
      // folia: thin leaves stacked round the x axis
      const phi = Math.atan2(y, z);
      const fol = 1 - Math.abs(Math.sin(phi * 26 + 2 * vnoise(x * 80, y * 80, z * 80)));
      const k = 1 - 0.07 * Math.pow(fol, 6) - 0.1 * ver * Math.max(0, -p.z);
      x *= k;
      pos.setXYZ(i, x, y * k, z * k);
    }
    g.computeVertexNormals();
    const m = add(g, std(COL.cereb, {roughness: 0.7}), brain, {cut: true, region: 'cereb'});
    m.position.set(0, -0.04, -0.056);
    litAdd('cereb', m.material);
  }

  // ---------------------------------------------------------------- brainstem and spinal cord
  const STEM_TOP = new V3(0, -0.004, -0.016);
  const STEM_TILT = 0.24;
  {
    const prof = [[0.0001, 0.004], [0.009, 0.002], [0.012, -0.01], [0.013, -0.022], [0.017, -0.034], [0.0185, -0.045], [0.014, -0.057], [0.0115, -0.07], [0.009, -0.085], [0.0065, -0.1], [0.0058, -0.106]];
    const g = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 48);
    const m = add(g, std(COL.stem), brain, {cut: true, region: 'stem'});
    m.position.copy(STEM_TOP);
    m.rotation.x = STEM_TILT;
    m.scale.z = 1.08;
    litAdd('stem', m.material);
  }
  const stemEnd = new V3(0, -0.106, 0).applyAxisAngle(new V3(1, 0, 0), STEM_TILT).add(STEM_TOP).add(BC);
  const CORD_Y1 = 0.02;
  const cordX = stemEnd.z;
  {
    const len = stemEnd.y - CORD_Y1;
    const m = add(new THREE.CylinderGeometry(0.0058, 0.005, len, 32), std(COL.stem), root, {region: 'cord'});
    m.position.set(0, CORD_Y1 + len / 2, cordX);
    litAdd('cord', m.material);
    // the break marks: it is shortened
    for (const y of [0.075, 0.068]) {
      const r = new THREE.Mesh(new THREE.TorusGeometry(0.0072, 0.0008, 8, 32), std('#bfa08f'));
      r.rotation.x = Math.PI / 2;
      r.position.set(0, y, cordX);
      root.add(r);
    }
  }

  // ---------------------------------------------------------------- deep structures (both sides)
  const deep = {};
  const deepMat = (k) => {
    const m = std(COL.deep[k], {roughness: 0.5});
    litAdd(k, m);
    return m;
  };
  const ell = (r) => {
    const g = new THREE.SphereGeometry(1, 40, 28);
    g.scale(r[0], r[1], r[2]);
    return g;
  };
  const tubeG = (pts, r, seg = 48) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new V3(...p))), seg, r, 16, false);
  const both = (k, make, pos) => {
    const mat = deepMat(k);
    deep[k] = [1, -1].map((s) => {
      const m = add(make(), mat, brain, {cut: true, region: k});
      if (pos) m.position.set(pos[0] * s, pos[1], pos[2]);
      m.scale.x = s;
      return m;
    });
  };
  both('thal', () => ell([0.0095, 0.0085, 0.016]), [0.011, 0, -0.012]);
  both('amyg', () => ell([0.006, 0.0055, 0.0065]), [0.025, -0.024, 0.024]);
  both('hipp', () => {
    const g = tubeG([[0.025, -0.024, 0.016], [0.028, -0.022, 0.0], [0.026, -0.014, -0.018], [0.02, -0.004, -0.03]], 0.0042);
    return g;
  });
  both('basal', () => {
    const g = ell([0.0062, 0.012, 0.017]);
    g.translate(0.03, 0.004, 0.006);
    const c = tubeG([[0.014, 0.018, 0.032], [0.016, 0.024, 0.008], [0.019, 0.02, -0.016], [0.024, 0.004, -0.028]], 0.0042);
    return mergeGeos([g, c]);
  });
  {
    const mat = deepMat('hypo');
    deep.hypo = [add(ell([0.0065, 0.0055, 0.008]), mat, brain, {cut: true, region: 'hypo'})];
    deep.hypo[0].position.set(0, -0.014, 0.004);
    const cc = tubeG([[0, 0.004, 0.037], [0, 0.017, 0.031], [0, 0.025, 0.008], [0, 0.025, -0.016], [0, 0.017, -0.033], [0, 0.006, -0.03]], 0.0036, 64);
    cc.scale(3.2, 1, 1);
    deep.cc = [add(cc, deepMat('cc'), brain, {cut: true, region: 'cc'})];
  }

  // ---------------------------------------------------------------- eyes, optic nerves, inner ear
  const nerveMat = std('#efe4d2', {roughness: 0.55});
  const eyes = [];
  {
    const em = std(COL.white, {roughness: 0.25});
    litAdd('eye', em);
    const iris = new THREE.MeshStandardMaterial({color: '#4d6b80', roughness: 0.3});
    const pupil = new THREE.MeshBasicMaterial({color: '#1d1a18'});
    for (const s of [1, -1]) {
      const e = add(new THREE.SphereGeometry(0.012, 32, 24), em, brain, {cut: true, region: 'eye'});
      e.position.set(0.032 * s, -0.03, 0.098);
      const ir = new THREE.Mesh(new THREE.CircleGeometry(0.0055, 32), iris);
      ir.position.z = 0.0118;
      e.add(ir);
      const pu = new THREE.Mesh(new THREE.CircleGeometry(0.0024, 24), pupil);
      pu.position.z = 0.0119;
      e.add(pu);
      eyes.push(e);
      const on = add(tubeG([[0.032 * s, -0.03, 0.086], [0.02 * s, -0.03, 0.065], [0.004 * s, -0.026, 0.045], [-0.006 * s, -0.022, 0.03], [-0.012 * s, -0.012, 0.0], [-0.011 * s, -0.004, -0.008]], 0.0021), nerveMat, brain, {cut: true, region: 'eye'});
      on.castShadow = false;
    }
  }
  {
    const em = std('#e9d2b5', {roughness: 0.45});
    litAdd('ear', em);
    for (const s of [1, -1]) {
      const pts = [];
      for (let i = 0; i <= 80; i++) {
        const a = (i / 80) * TAU * 2.5;
        const r = 0.0052 * (1 - (i / 80) * 0.75);
        pts.push(new V3(0.074 * s + r * Math.cos(a) * 0.4, -0.035 + r * Math.sin(a), -0.005 + r * Math.cos(a)));
      }
      const c = add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, 0.0016, 10), em, brain, {cut: true, region: 'ear'});
      c.castShadow = false;
      const vn = add(tubeG([[0.07 * s, -0.035, -0.006], [0.045 * s, -0.04, -0.014], [0.014 * s, -0.042, -0.024]], 0.0014), nerveMat, brain, {cut: true, region: 'ear'});
      vn.castShadow = false;
    }
  }

  // ---------------------------------------------------------------- the right hand, its nerve, the candle
  const HAND0 = new V3(-0.115, 0.108, 0.085);
  const hand = new THREE.Group();
  hand.position.copy(HAND0);
  root.add(hand);
  const skin = std('#e6bda4', {roughness: 0.6});
  litAdd('hand', skin);
  const fingers = [];
  {
    const palm = add(new THREE.SphereGeometry(1, 32, 20), skin, hand, {region: 'hand'});
    palm.scale.set(0.034, 0.011, 0.04);
    const arm = add(new THREE.CapsuleGeometry(0.02, 0.07, 8, 20), skin, hand, {region: 'hand'});
    arm.rotation.x = Math.PI / 2;
    arm.scale.set(1, 1, 0.65);
    arm.position.set(0, 0.002, -0.075);
    const F = [[-0.022, 0.038, 0.034], [-0.008, 0.043, 0.038], [0.007, 0.041, 0.036], [0.02, 0.036, 0.029]];
    for (const [x, z, l] of F) {
      const piv = new THREE.Group();
      piv.position.set(x, 0, z);
      hand.add(piv);
      const f = add(new THREE.CapsuleGeometry(0.0072, l, 6, 14), skin, piv, {region: 'hand'});
      f.rotation.x = Math.PI / 2;
      f.position.z = l / 2;
      fingers.push(piv);
    }
    const tp = new THREE.Group();
    tp.position.set(0.03, 0, 0.004);
    tp.rotation.y = 0.9;
    hand.add(tp);
    const th = add(new THREE.CapsuleGeometry(0.0085, 0.03, 6, 14), skin, tp, {region: 'hand'});
    th.rotation.x = Math.PI / 2;
    th.position.z = 0.018;
    fingers.push(tp);
  }
  const candle = new THREE.Group();
  candle.position.set(HAND0.x, 0, HAND0.z + 0.018);
  root.add(candle);
  add(new THREE.CylinderGeometry(0.014, 0.015, 0.05, 32), std('#f3ede2', {roughness: 0.45}), candle).position.y = 0.025;
  add(new THREE.CylinderGeometry(0.0007, 0.0007, 0.008, 6), std('#2b2522'), candle, {cast: false}).position.y = 0.054;
  const flame = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({color: '#ffb347', transparent: true, opacity: 0.92, toneMapped: false}));
  flame.position.y = 0.066;
  candle.add(flame);
  const flameIn = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), new THREE.MeshBasicMaterial({color: '#fff4d6', toneMapped: false}));
  flame.add(flameIn);
  flameIn.scale.setScalar(0.5);
  flameIn.position.y = -0.25;
  const nerveG = new THREE.Mesh(new THREE.BufferGeometry(), std('#efe4d2', {roughness: 0.55}));
  nerveG.castShadow = true;
  root.add(nerveG);
  litAdd('hand', nerveG.material);
  regions.push([nerveG, 'hand']);
  const NERVE0 = new V3(0, 0.14, cordX);
  const nervePts = (hp) => [NERVE0.clone(), new V3(-0.04, 0.136, cordX + 0.01), new V3(-0.09, 0.126, 0.0), new V3(hp.x + 0.006, hp.y + 0.004, hp.z - 0.11), new V3(hp.x + 0.004, hp.y + 0.006, hp.z - 0.06)];
  let nerveAt = -1;
  const setNerve = (hp) => {
    const key = Math.round(hp.y * 4000);
    if (key === nerveAt) return;
    nerveAt = key;
    nerveG.geometry.dispose();
    nerveG.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(nervePts(hp)), 60, 0.0022, 10);
  };
  setNerve(HAND0);

  // ---------------------------------------------------------------- the neuron, blown up
  const neuron = new THREE.Group();
  const NROT = (48 * Math.PI) / 180;
  neuron.position.set(BC.x + 0.2 * Math.cos(NROT) - 0.01, BC.y - 0.07, BC.z - 0.2 * Math.sin(NROT) - 0.03);
  neuron.rotation.y = NROT;
  root.add(neuron);
  const NU = {sp: {value: new Float32Array(8).fill(-99)}, w: {value: 0.8}, soma: {value: 0}, dend: {value: 0}};
  const axonify = (m) => {
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uSp = NU.sp;
      sh.uniforms.uW = NU.w;
      sh.uniforms.uAcc = U.acc;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aS; varying float vS;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS = aS;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uSp[8]; uniform float uW; uniform vec3 uAcc; varying float vS;\nfloat glowAt(){ float g = 0.0; for (int i = 0; i < 8; i++) { float d = (vS - uSp[i]) / uW; g += exp(-d * d); } return clamp(g, 0.0, 1.0); }')
        .replace('#include <color_fragment>', '#include <color_fragment>\n float gA = glowAt(); diffuseColor.rgb = mix(diffuseColor.rgb, uAcc, gA * 0.6);')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += uAcc * gA * 0.9;');
    };
    m.customProgramCacheKey = () => 'axon';
    return m;
  };
  const cellMat = std('#e9b9a0', {roughness: 0.5});
  const dendMat = std('#e9b9a0', {roughness: 0.5});
  const R = rng(7);
  // soma: a rounded pyramid
  {
    const g = new THREE.SphereGeometry(0.012, 40, 28);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const k = 1 - 0.28 * Math.max(0, x / 0.012);
      pos.setXYZ(i, x * 1.15, pos.getY(i) * k, pos.getZ(i) * k);
    }
    g.computeVertexNormals();
    add(g, cellMat, neuron, {region: 'neuron'});
    const nuc = new THREE.Mesh(new THREE.SphereGeometry(0.0045, 24, 16), std('#b47c6a'));
    nuc.position.set(-0.002, 0.001, 0);
    neuron.add(nuc);
  }
  // dendrites: branching tubes to the left
  const dendPts = [];
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * 0.55 + (i / 6) * Math.PI * 0.95 + (R() - 0.5) * 0.25;
    const el = (R() - 0.5) * 1.1;
    const dir = new V3(Math.cos(a) * Math.cos(el), Math.sin(a) * Math.cos(el), Math.sin(el));
    const L = 0.045 + R() * 0.03;
    const pts = [dir.clone().multiplyScalar(0.009)];
    for (let k = 1; k <= 4; k++) pts.push(dir.clone().multiplyScalar(0.009 + (L * k) / 4).add(new V3((R() - 0.5) * 0.008, (R() - 0.5) * 0.008, (R() - 0.5) * 0.008)));
    dendPts.push(pts);
    const c = new THREE.CatmullRomCurve3(pts);
    add(taperTube(c, 0.0026, 0.0007, 40), dendMat, neuron, {region: 'neuron'});
    for (let b = 0; b < 2; b++) {
      const t0 = 0.45 + b * 0.25;
      const p0 = c.getPointAt(t0);
      const d2 = dir.clone().applyAxisAngle(new V3(0, 0, 1), (b ? 1 : -1) * (0.5 + R() * 0.4)).applyAxisAngle(new V3(0, 1, 0), (R() - 0.5) * 0.8);
      const L2 = 0.015 + R() * 0.015;
      const c2 = new THREE.CatmullRomCurve3([p0, p0.clone().addScaledVector(d2, L2 * 0.5).add(new V3(0, 0, (R() - 0.5) * 0.004)), p0.clone().addScaledVector(d2, L2)]);
      add(taperTube(c2, 0.0012, 0.0005, 16), dendMat, neuron, {region: 'neuron'});
    }
  }
  // hillock and axon
  const AX0 = 0.014;
  const AX1 = 0.172;
  const axCurve = new THREE.CatmullRomCurve3([new V3(AX0, 0, 0), new V3(0.06, 0.004, 0.002), new V3(0.11, -0.004, -0.001), new V3(0.15, 0.002, 0), new V3(AX1, 0, 0)]);
  add(new THREE.ConeGeometry(0.0055, 0.012, 24, 1, true).rotateZ(-Math.PI / 2).translate(0.011, 0, 0), cellMat, neuron, {region: 'neuron'});
  const axMat = axonify(std('#e9b9a0', {roughness: 0.45}));
  {
    const TS = 240;
    const RS = 12;
    const g = new THREE.TubeGeometry(axCurve, TS, 0.0016, RS, false);
    const aS = new Float32Array(g.attributes.position.count);
    for (let i = 0; i < aS.length; i++) aS[i] = (Math.floor(i / (RS + 1)) / TS) * K.Lax;
    g.setAttribute('aS', new THREE.BufferAttribute(aS, 1));
    add(g, axMat, neuron, {region: 'neuron'});
  }
  const axAt = (mm) => axCurve.getPointAt(clamp(mm / K.Lax, 0, 1));
  // myelin: sheaths between the nodes of Ranvier
  const myelin = new THREE.Group();
  neuron.add(myelin);
  const myMat = std('#f6f0e6', {roughness: 0.4});
  for (let k = 1; k <= K.Lax; k++) {
    const a = (k === 1 ? 0.45 : k - 1 + 0.14) / K.Lax;
    const b = (k - 0.14) / K.Lax;
    const pa = axCurve.getPointAt(a);
    const pb = axCurve.getPointAt(b);
    const L = pa.distanceTo(pb);
    const prof = [[0.0016, 0], [0.0036, 0.0016], [0.0042, 0.004], [0.0042, L - 0.004], [0.0036, L - 0.0016], [0.0016, L]];
    const g = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 24);
    const m = add(g, myMat, myelin, {region: 'neuron'});
    m.position.copy(pa);
    m.quaternion.setFromUnitVectors(new V3(0, 1, 0), pb.clone().sub(pa).normalize());
  }
  // the terminal: three boutons, the big one opens to show its vesicles
  const B0 = new V3(0.187, 0, 0);
  const BR = 0.0045;
  const boutonMat = std('#e9b9a0', {roughness: 0.35, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide});
  const smallB = std('#e9b9a0', {roughness: 0.45});
  litAdd('bouton', smallB);
  const boutons = [[B0, BR, boutonMat], [new V3(0.1975, 0.018, 0.004), 0.003, smallB], [new V3(0.1975, -0.018, -0.003), 0.003, smallB]];
  for (const [c, r, mat] of boutons) {
    const end = axCurve.getPointAt(1);
    const mid = end.clone().lerp(c, 0.5).add(new V3(0, (c.y - end.y) * 0.2, 0));
    add(taperTube(new THREE.CatmullRomCurve3([end, mid, c.clone().add(new V3(-r * 0.6, 0, 0))]), 0.0012, 0.0009, 20), cellMat, neuron);
    const b = add(new THREE.SphereGeometry(r, 32, 24), mat, neuron, {cast: mat !== boutonMat});
    b.position.copy(c);
  }
  // vesicles in the big bouton
  const NV = 18;
  const vesG = new THREE.SphereGeometry(0.00058, 14, 10);
  const vesMat = std('#f2d36b', {roughness: 0.35, emissive: '#000000'});
  const ves = new THREE.InstancedMesh(vesG, vesMat, NV);
  neuron.add(ves);
  const vesBase = [];
  for (let i = 0; i < NV; i++) {
    let p;
    do p = new V3((R() * 2 - 1) * 0.0034, (R() * 2 - 1) * 0.0034, (R() * 2 - 1) * 0.0034);
    while (p.length() > 0.0033);
    if (i < 5) p.set(0.0028, (i - 2) * 0.0011, (R() - 0.5) * 0.0014); // docked at the membrane
    vesBase.push(p.add(B0));
  }
  // the next neuron: a spine head facing the bouton, its dendrite and soma
  const postMat = std('#d9a58c', {roughness: 0.5});
  const SPINE = new V3(B0.x + BR + 0.0014 + 0.0034, 0, 0);
  const DX = 0.2045;
  add(new THREE.SphereGeometry(0.0034, 28, 20), postMat, neuron, {region: 'neuron'}).position.copy(SPINE);
  add(new THREE.CylinderGeometry(0.0013, 0.0016, DX - SPINE.x, 16).rotateZ(Math.PI / 2).translate((SPINE.x + DX) / 2, 0, 0), postMat, neuron);
  add(taperTube(new THREE.CatmullRomCurve3([new V3(0.212, -0.052, 0), new V3(DX, -0.025, 0), new V3(DX, 0.0, 0), new V3(DX + 0.001, 0.025, 0.002), new V3(DX + 0.006, 0.05, 0.006)]), 0.003, 0.0012, 48), postMat, neuron);
  add(new THREE.SphereGeometry(0.011, 32, 24), postMat, neuron).position.set(0.214, -0.062, 0);
  litAdd('post', postMat);
  // receptors on the spine head
  const rec = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.00028, 0.00028, 0.0006, 8), std('#3c79a8', {roughness: 0.4}), 7);
  {
    const mm = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU;
      const r = i ? 0.0016 : 0;
      const n = new V3(-1, r * Math.cos(a) * 180, r * Math.sin(a) * 180).normalize();
      const p = SPINE.clone().addScaledVector(n, 0.0034);
      q.setFromUnitVectors(new V3(0, 1, 0), n);
      mm.compose(p, q, new V3(1, 1, 1));
      rec.setMatrixAt(i, mm);
    }
  }
  neuron.add(rec);
  // neurotransmitter: points crossing the cleft
  const NT = 120;
  const ntPos = new Float32Array(NT * 3);
  const ntA = new Float32Array(NT);
  const ntGeo = new THREE.BufferGeometry();
  ntGeo.setAttribute('position', new THREE.BufferAttribute(ntPos, 3));
  ntGeo.setAttribute('aA', new THREE.BufferAttribute(ntA, 1));
  ntGeo.setAttribute('aS', new THREE.BufferAttribute(new Float32Array(NT).fill(1), 1));
  const ntMat = new THREE.ShaderMaterial({vertexShader: PT_VERT, fragmentShader: PT_FRAG, uniforms: {uC: {value: new THREE.Color('#d9a400')}, uPx: {value: 0.2}, uMax: {value: 8}}, transparent: true, depthWrite: false});
  const nt = new THREE.Points(ntGeo, ntMat);
  nt.frustumCulled = false;
  neuron.add(nt);
  const ntSeed = Array.from({length: NT}, () => ({y: (R() - 0.5) * 2, z: (R() - 0.5) * 2, v: 0.6 + R() * 0.8}));
  // the link drawn from the brain to the neuron: where this cell lives
  const somaW = new V3();

  // ---------------------------------------------------------------- signals: points running the task's edges
  const NSIG = 420;
  const sPos = new Float32Array(NSIG * 3);
  const sA = new Float32Array(NSIG);
  const sS = new Float32Array(NSIG);
  const sGeo = new THREE.BufferGeometry();
  sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  sGeo.setAttribute('aA', new THREE.BufferAttribute(sA, 1));
  sGeo.setAttribute('aS', new THREE.BufferAttribute(sS, 1));
  const sMat = new THREE.ShaderMaterial({vertexShader: PT_VERT, fragmentShader: PT_FRAG, uniforms: {uC: {value: new THREE.Color(COL.acc)}, uPx: {value: 6}, uMax: {value: 12}}, transparent: true, depthWrite: false, depthTest: false});
  const sig = new THREE.Points(sGeo, sMat);
  sig.frustumCulled = false;
  sig.renderOrder = 10;
  root.add(sig);

  // region points in the room, for signals and callouts
  const L = (x, y, z) => new V3(x, y, z).add(BC);
  const RP = {
    eye: L(0.032, -0.03, 0.086),
    thal: L(0.011, 0.0, -0.012),
    amyg: L(0.025, -0.024, 0.024),
    hypo: L(0, -0.014, 0.004),
    hipp: L(0.027, -0.016, -0.012),
    basal: L(0.03, 0.004, 0.006),
    cereb: L(0.03, -0.042, -0.062),
    stem: L(0, -0.048, -0.028),
    ear: L(0.072, -0.035, -0.005),
    cc: L(0, 0.025, 0.0),
    cord: new V3(0, 0.15, cordX),
  };
  for (const k of CORTEX_TGT) RP[k] = SP[k].clone().add(BC);
  const handPt = new V3();
  const CTR = L(0.012, 0.0, -0.006);
  const pathOf = (a, b) => {
    const A = a === 'hand' ? handPt.clone() : RP[a];
    const B = b === 'hand' ? handPt.clone() : RP[b];
    if (a === 'eye' && b === 'thal') return [A, L(0.02, -0.03, 0.065), L(0, -0.025, 0.04), L(0.012, -0.012, 0.0), B];
    if ((a === 'cord' && b === 'hand') || (a === 'hand' && b === 'cord')) {
      const pts = [new V3(0, 0.14, cordX), ...nervePts(handPt).slice(1), handPt.clone()];
      return a === 'hand' ? pts.reverse() : pts;
    }
    if ((a === 'stem' && b === 'cord') || (a === 'cord' && b === 'stem')) {
      const pts = [RP.stem, stemEnd.clone(), new V3(0, 0.15, cordX)];
      return a === 'cord' ? pts.reverse() : pts;
    }
    const M = A.clone().lerp(B, 0.5).lerp(CTR, 0.35);
    return [A, M, B];
  };
  const curves = new Map();
  const curveOf = (a, b) => {
    const key = a + '>' + b;
    if (a === 'hand' || b === 'hand') return new THREE.CatmullRomCurve3(pathOf(a, b));
    if (!curves.has(key)) curves.set(key, new THREE.CatmullRomCurve3(pathOf(a, b)));
    return curves.get(key);
  };

  // ---------------------------------------------------------------- update
  const tmp = new V3();
  const mm = new THREE.Matrix4();
  const qI = new THREE.Quaternion();
  const accC = new THREE.Color(COL.acc);
  let mode = '';
  const update = (s) => {
    U.t.value = s.ms / 60;
    neuron.visible = !['side', 'top', 'medial'].includes(s.view);
    // display modes: glass shows the deep nuclei; section takes the right half away along the midline
    if (s.mode !== mode) {
      mode = s.mode;
      for (const m of hemis) {
        m.material = mode === 'glass' ? cortexGlass : cortexMat;
        m.castShadow = mode !== 'glass';
      }
      hemis[1].visible = mode !== 'section';
      cutPlane.constant = mode === 'section' ? 0 : 100;
      hemiPlane.constant = mode === 'section' ? -0.014 : 100;
      for (const c of hemiCap) c.visible = mode === 'section';
      for (const c of cuts) c.visible = mode === 'section';
    }
    // the selected lobe stands out in colour
    const selL = LOBES.indexOf(s.sel) >= 0 ? LOBES.indexOf(s.sel) : LOBES.indexOf(PARENT_OF[s.sel]);
    paint(selL);
    // cortex glow
    const act = s.act;
    for (const m of hemis) {
      const a = m.geometry.attributes.aGlow;
      const arr = a.array;
      arr.fill(0);
      const {W} = m.userData.hemi;
      for (const [k, w] of Object.entries(W)) {
        const v = act[k] || 0;
        if (v < 0.004) continue;
        for (let i = 0; i < arr.length; i++) arr[i] += v * w[i];
      }
      a.needsUpdate = true;
    }
    // everything else glows through its emissive; the brainstem also beats with the heart and the breath
    const beat = Math.pow(Math.max(0, Math.sin(((s.ms / 1000) * s.hr * TAU) / 60)), 12);
    const base = {stem: 0.1 * beat, bouton: s.rel >= 0 ? Math.max(0, 1 - s.rel / 1.5) : 0, post: clamp((s.Vp - K.Vrest) / 9, 0, 1)};
    for (const [k, mats] of Object.entries(lit)) {
      const v = clamp((act[k] || 0) + (base[k] || 0), 0, 1);
      for (const m of mats) m.emissive.copy(accC).multiplyScalar(0.75 * v);
    }
    // the hand: grip on MOVE, jerk away on REFLEX
    const pull = s.pull;
    hand.position.set(HAND0.x, HAND0.y + 0.045 * pull, HAND0.z - 0.03 * pull);
    hand.rotation.x = -0.35 * pull;
    fingers.forEach((f, i) => (f.rotation.x = (i < 4 ? 0.9 : 0.5) * s.grip));
    hand.updateMatrixWorld();
    handPt.set(0, 0.004, -0.01).applyMatrix4(hand.matrixWorld);
    setNerve(hand.position);
    const fl = 1 + 0.08 * Math.sin(s.real * 13) + 0.05 * Math.sin(s.real * 31);
    flame.scale.set(0.0045, 0.011 * fl, 0.0045);
    // the neuron
    const sp = s.spikes;
    for (let i = 0; i < 8; i++) NU.sp.value[i] = i < sp.length ? sp[i] : -99;
    NU.w.value = s.my ? 0.32 : 0.8;
    myelin.visible = s.my;
    cellMat.emissive.copy(accC).multiplyScalar(0.8 * clamp((s.V - K.Vrest) / (K.Vpeak - K.Vrest), 0, 1));
    dendMat.emissive.copy(accC).multiplyScalar(0.22 * s.I * (0.7 + 0.3 * Math.sin(s.ms * 0.9)));
    // vesicles: the docked ones fuse when a spike arrives, then come back
    const r = s.rel;
    for (let i = 0; i < NV; i++) {
      tmp.copy(vesBase[i]);
      let sc = 1;
      if (i < 5 && r >= 0) {
        const k = clamp(r / 0.25, 0, 1);
        tmp.x += 0.0012 * k;
        sc = 1 - clamp((r - 0.25) / 0.6, 0, 1);
        if (r > 2) sc = clamp((r - 2) / 1, 0, 1);
      }
      mm.compose(tmp, qI, new V3(sc, sc, sc));
      ves.setMatrixAt(i, mm);
    }
    ves.instanceMatrix.needsUpdate = true;
    // neurotransmitter crossing the cleft in K.syn ms, then sitting on the receptors and fading
    const gap0 = B0.x + BR;
    const gap1 = SPINE.x - 0.0034;
    for (let i = 0; i < NT; i++) {
      const q = ntSeed[i];
      if (r < 0 || r > 3) {
        ntA[i] = 0;
        continue;
      }
      const k = clamp(((r - 0.15) / K.syn) * q.v, 0, 1);
      const spread = 0.0008 + 0.0014 * k;
      ntPos[i * 3] = gap0 + (gap1 - gap0) * k;
      ntPos[i * 3 + 1] = q.y * spread;
      ntPos[i * 3 + 2] = q.z * spread;
      ntA[i] = r < 0.15 ? 0 : 1 - clamp((r - 1.6) / 1.4, 0, 1);
    }
    ntGeo.attributes.position.needsUpdate = true;
    ntGeo.attributes.aA.needsUpdate = true;
    // signals along the task's edges: a head and a short tail per edge
    let j = 0;
    if (s.signals && s.task) {
      for (const e of s.task.edges) {
        const u = (s.taskMs - e.t0) / Math.max(1, e.t1 - e.t0);
        if (u < 0 || u > 1.25) continue;
        const c = curveOf(e.a, e.b);
        for (let k = 0; k < 22 && j < NSIG; k++) {
          const uu = u - k * 0.018;
          if (uu < 0 || uu > 1) continue;
          c.getPointAt(uu, tmp);
          sPos[j * 3] = tmp.x;
          sPos[j * 3 + 1] = tmp.y;
          sPos[j * 3 + 2] = tmp.z;
          sA[j] = (1 - k / 22) * (u > 1 ? 1 - (u - 1) / 0.25 : 1);
          sS[j] = k === 0 ? 1.5 : 1 - k / 30;
          j++;
        }
      }
    }
    for (; j < NSIG; j++) sA[j] = 0;
    sGeo.attributes.position.needsUpdate = true;
    sGeo.attributes.aA.needsUpdate = true;
    sGeo.attributes.aS.needsUpdate = true;
  };

  const anchors = () => {
    neuron.updateWorldMatrix(true, true);
    const N = (x, y, z) => new V3(x, y, z).applyMatrix4(neuron.matrixWorld);
    somaW.copy(N(0, 0, 0));
    const a = {
      frontal: RP.frontal, parietal: RP.parietal, temporal: RP.temporal, occipital: RP.occipital,
      sylv: RP.sylv, central: RP.central, lhemi: RP.lhemi, rhemi: RP.lhemi.clone().setX(BC.x - (RP.lhemi.x - BC.x)), fissure: L(0, 0.056, 0.03),
      cereb: L(0.042, -0.046, -0.064), stem: L(0.013, -0.05, -0.024), cord: new V3(0.006, 0.1, cordX), thal: RP.thal, hypo: RP.hypo, hipp: L(0.027, -0.012, -0.024),
      amyg: RP.amyg, basal: L(0.036, 0.012, 0.012), cc: L(0.004, 0.026, -0.006), eye: L(0.032, -0.03, 0.11), ear: L(0.076, -0.03, -0.005),
      hand: handPt.clone(), candle: new V3(HAND0.x + 0.014, 0.03, HAND0.z + 0.018), nerve: nervePts(hand.position)[2],
      dend: N(-0.035, 0.024, 0), soma: N(0.004, 0.011, 0), axon: N(0.024, 0.0, 0), myelin: axAt(5.5).add(new V3(0, 0.004, 0)).applyMatrix4(neuron.matrixWorld),
      node: axAt(7).applyMatrix4(neuron.matrixWorld), term: N(0.183, 0.004, 0), next: N(0.214, -0.07, 0),
      vesic: N(B0.x - 0.0012, 0.0016, 0.001), nt: N((B0.x + BR + SPINE.x - 0.0034) / 2, -0.0008, 0), cleft: N((B0.x + BR + SPINE.x - 0.0034) / 2, 0.0022, 0),
      post: N(SPINE.x + 0.002, -0.0026, 0), rec: N(SPINE.x - 0.0034, 0.0012, 0), neuron: somaW.clone(), neuronC: N(0.09, 0, 0), synC: N((B0.x + SPINE.x) / 2, 0, 0),
    };
    for (const k of AREA_KEYS) a[k] = RP[k];
    return a;
  };
  // what was hit: a region key (cortex hits resolve to the sub-area or the lobe under the pointer)
  const ray = new THREE.Raycaster();
  const pick = (ndc, camera) => {
    ray.setFromCamera(ndc, camera);
    const objs = regions.map(([o]) => o).filter((o) => o.visible && o.parent.visible);
    const hits = ray.intersectObjects(objs, false);
    for (const h of hits) {
      const e = regions.find(([o]) => o === h.object);
      if (!e) continue;
      if (e[1] !== 'cortex') return e[1];
      if (mode === 'glass') continue;
      const i = h.face.a;
      const {W} = h.object.userData.hemi;
      let best = null;
      let bw = 0.55;
      for (const [k, w] of Object.entries(W))
        if (w[i] > bw) {
          bw = w[i];
          best = k;
        }
      return best || LOBES[H.lobe[i]];
    }
    return null;
  };
  return {root, update, anchors, pick, cutPlane, RP, neuron};
}

const PARENT_OF = {motor: 'frontal', pref: 'frontal', broca: 'frontal', somato: 'parietal', dorsal: 'parietal', assoc: 'parietal', aud: 'temporal', wern: 'temporal', ventral: 'temporal', v1: 'occipital'};
const PT_VERT = /* glsl */ `attribute float aA; attribute float aS; varying float vA; uniform float uPx; uniform float uMax;
  void main(){ vA = aA; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = min(uMax, uPx * aS / max(0.01, -mv.z)); gl_Position = projectionMatrix * mv; }`;
const PT_FRAG = /* glsl */ `uniform vec3 uC; varying float vA;
  void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d); if (r > 0.5 || vA < 0.01) discard;
    vec3 c = mix(vec3(1.0, 0.93, 0.8), uC, smoothstep(0.0, 0.3, r)); gl_FragColor = vec4(c, vA * (1.0 - smoothstep(0.32, 0.5, r))); }`;

// a tube that thins from r0 to r1
function taperTube(curve, r0, r1, seg) {
  const RS = 10;
  const g = new THREE.TubeGeometry(curve, seg, 1, RS, false);
  const pos = g.attributes.position;
  const p = new V3();
  for (let i = 0; i < pos.count; i++) {
    const s = Math.floor(i / (RS + 1)) / seg;
    const c = curve.getPointAt(s);
    p.fromBufferAttribute(pos, i).sub(c).multiplyScalar(r0 + (r1 - r0) * s).add(c);
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  g.computeVertexNormals();
  return g;
}
function mergeGeos(gs) {
  const parts = gs.map((g) => (g.index ? g.toNonIndexed() : g));
  for (const g of parts) for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  const n = parts.reduce((a, g) => a + g.attributes.position.count, 0);
  const P = new Float32Array(n * 3);
  const N = new Float32Array(n * 3);
  let o = 0;
  for (const g of parts) {
    P.set(g.attributes.position.array, o * 3);
    N.set(g.attributes.normal.array, o * 3);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(P, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  return out;
}

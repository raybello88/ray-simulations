// A cinema popcorn machine built from code in metres, its front facing +z (the camera), so the section cut (keep
// z <= 0) slices it front to back down the middle: the red base with its switches and the drawer for unpopped kernels,
// the stainless deck, the glass cabinet, the roof with the warming lamp, and the kettle hanging from two hangers on a
// pivot at its rim: its 850 W element under the floor, the oil, the 1 513 kernels on the bottom, the stirrer and its
// motor on the lid, the two lid flaps that the popcorn lifts, and the dump handle outside the right wall.
// Every kernel is drawn; every popped one becomes a flake that either settles in the kettle or spills over the rim
// onto the deck, and the kettle tips the rest out. update(f) poses all of it from the sim's state.
import * as THREE from 'three';
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {P} from './crispetas.js';

const V3 = THREE.Vector3;
const TAU = Math.PI * 2;
export const CAB = {x: 0.28, z: 0.2, base: 0.165, roof: 0.62, top: 0.7};
export const DECK_Y = CAB.base;
export const KP = new V3(0, 0.5, 0); // the kettle's pivot, at its rim
const FLOOR = -0.097; // the kettle's inner floor, kettle frame
const FLAKE_R = 0.0105; // a flake at full expansion, m
const KCELL = 0.019;
const PILE_N = 3400;
export const COL = {red: '#c8362c', steel: '#b9bec4', deck: '#8e959c', chrome: '#d2d6da', black: '#2b2a29', corn: '#e0a02c', flake: '#f6e7bf', accent: '#e3562a', cut: '#f0d2b4'};

const latheY = (prof, seg = 64) => new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), seg);
function mulberry(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let x = s;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

// a popped flake: a sphere pushed out into a few lobes, the way the starch foam bursts out of the split hull
function flakeGeometry() {
  let g = new THREE.IcosahedronGeometry(1, 3);
  g.deleteAttribute('normal');
  g.deleteAttribute('uv');
  g = mergeVertices(g);
  const r = mulberry(11);
  const lobes = Array.from({length: 7}, () => new V3(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1).normalize());
  const p = g.attributes.position;
  const v = new V3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    let m = 0;
    for (const c of lobes) m = Math.max(m, Math.pow(Math.max(0, v.dot(c)), 3));
    const k = 0.62 + 0.5 * m + 0.05 * Math.sin(v.x * 17) * Math.sin(v.y * 13) * Math.sin(v.z * 11);
    p.setXYZ(i, v.x * k, v.y * k * 0.9, v.z * k);
  }
  g.computeVertexNormals();
  return g;
}

// heaps by deposition: each flake falls on a random cell of a height map and rolls to a lower neighbour while one is
// more than a layer down, so the heap takes a slope of its own; slots come out bottom first
function deposit(n, rnd, sample, inside, cell, layer, y0, maxY) {
  const H = new Map();
  const key = (i, j) => i * 4096 + j;
  const slots = [];
  for (let tries = 0; slots.length < n && tries < n * 20; tries++) {
    const [x, z] = sample();
    if (!inside(x, z)) continue;
    let i = Math.round(x / cell);
    let j = Math.round(z / cell);
    for (let roll = 0; roll < 8; roll++) {
      const h = H.get(key(i, j)) || 0;
      let best = null;
      let bh = h - layer * 0.9;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
        if (!inside((i + di) * cell, (j + dj) * cell)) continue;
        const nh = H.get(key(i + di, j + dj)) || 0;
        if (nh < bh) [best, bh] = [[i + di, j + dj], nh];
      }
      if (!best) break;
      [i, j] = best;
    }
    const h = H.get(key(i, j)) || 0;
    const y = y0 + h + layer * 0.55;
    if (y > maxY) continue;
    H.set(key(i, j), h + layer);
    slots.push(new V3(i * cell + (rnd() - 0.5) * cell * 0.5, y + (rnd() - 0.5) * layer * 0.3, j * cell + (rnd() - 0.5) * cell * 0.5));
  }
  return slots;
}

function signTex() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 160;
  const x = c.getContext('2d');
  x.fillStyle = '#c8362c';
  x.fillRect(0, 0, 1024, 160);
  x.fillStyle = '#f7c948';
  x.fillRect(0, 10, 1024, 6);
  x.fillRect(0, 144, 1024, 6);
  x.font = 'bold 104px Inter, Arial, sans-serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillStyle = '#fff6df';
  x.fillText('CRISPETAS', 512, 84);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function panelTex() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#2b2a29';
  x.fillRect(0, 0, 512, 128);
  x.fillStyle = '#e9e2d6';
  x.font = 'bold 22px Inter, Arial, sans-serif';
  x.textAlign = 'center';
  ['PAILA', 'AGITADOR', 'LUZ'].forEach((s, i) => x.fillText(s, 90 + i * 166, 112));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildMachine() {
  const root = new THREE.Group();
  const cutPlane = new THREE.Plane(new V3(0, 0, -1), 100);
  const clip = [cutPlane];
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({color, roughness: 0.45, metalness: 0.6, envMapIntensity: 0.5, clippingPlanes: clip, ...o});
  const M = {
    red: std(COL.red, {roughness: 0.5, metalness: 0.25}),
    steel: std(COL.steel, {roughness: 0.42, metalness: 0.75}),
    steelIn: std('#a7acb1', {roughness: 0.5, metalness: 0.7, side: THREE.DoubleSide}),
    deck: std(COL.deck, {roughness: 0.55, metalness: 0.6}),
    chrome: std(COL.chrome, {roughness: 0.25, metalness: 0.9, envMapIntensity: 0.6}),
    black: std(COL.black, {roughness: 0.5, metalness: 0.15}),
    corn: std(COL.corn, {roughness: 0.35, metalness: 0, envMapIntensity: 0.6}),
    flake: std(COL.flake, {roughness: 0.85, metalness: 0, envMapIntensity: 0.35}),
    oil: std('#d9a531', {roughness: 0.08, metalness: 0, transparent: true, opacity: 0.55, depthWrite: false}),
    heater: std('#5e5550', {roughness: 0.5, metalness: 0.5, emissive: '#ff4a14', emissiveIntensity: 0}),
    lamp: std('#fff1cf', {roughness: 0.4, metalness: 0, emissive: '#ffc86b', emissiveIntensity: 0.55}),
    sign: std('#ffffff', {map: signTex(), roughness: 0.5, metalness: 0}),
    panel: std('#ffffff', {map: panelTex(), roughness: 0.5, metalness: 0}),
    glass: std('#e3edf2', {roughness: 0.08, metalness: 0, transparent: true, opacity: 0.12, depthWrite: false, envMapIntensity: 1.1, side: THREE.DoubleSide}),
    kettleGlass: new THREE.MeshStandardMaterial({color: '#e6eef3', roughness: 0.1, metalness: 0, transparent: true, opacity: 0.16, depthWrite: false, envMapIntensity: 1.1, side: THREE.DoubleSide}),
    cut: new THREE.MeshBasicMaterial({color: COL.cut, side: THREE.BackSide, clippingPlanes: clip}),
    cutRed: new THREE.MeshBasicMaterial({color: '#e7a597', side: THREE.BackSide, clippingPlanes: clip}),
    cutDark: new THREE.MeshBasicMaterial({color: '#6b6460', side: THREE.BackSide, clippingPlanes: clip}),
  };
  const cuts = [];
  const shells = [];
  const add = (geo, mat, parent = root, {cast = true, cut = false, glass = false} = {}) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = cast;
    m.receiveShadow = true;
    parent.add(m);
    if (cut) {
      const b = new THREE.Mesh(geo, cut.isMaterial ? cut : M.cut);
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
  const box = (w, h, d, x, y, z, mat, o, parent = root) => place(add(new THREE.BoxGeometry(w, h, d), mat, parent, o), x, y, z);

  // ------------------------------------------------------------ the cabinet
  const {x: CX, z: CZ, base: BY, roof: RY, top: TY} = CAB;
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const f = add(new THREE.CylinderGeometry(0.014, 0.016, 0.03, 20), M.black);
      f.position.set(sx * (CX - 0.04), 0.015, sz * (CZ - 0.04));
    }
  box(2 * CX, BY - 0.03 - 0.004, 2 * CZ, 0, 0.03 + (BY - 0.034) / 2, 0, M.red, {cut: M.cutRed});
  box(2 * CX - 0.012, 0.004, 2 * CZ - 0.012, 0, BY - 0.002, 0, M.deck, {cut: true});
  // switches on the front of the base and the drawer the unpopped kernels fall into
  const pnl = add(new THREE.PlaneGeometry(0.2, 0.05), M.panel);
  pnl.position.set(0.14, 0.1, CZ + 0.001);
  for (let i = 0; i < 3; i++) box(0.012, 0.02, 0.012, 0.14 - 0.065 + i * 0.065, 0.107, CZ + 0.006, M.black);
  box(0.24, 0.05, 0.004, -0.12, 0.1, CZ + 0.002, M.steel);
  box(0.07, 0.008, 0.012, -0.12, 0.1, CZ + 0.009, M.chrome);
  // corner posts, roof, the warming lamp under it, the crown with the sign
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) box(0.018, RY - BY, 0.018, sx * (CX - 0.009), (RY + BY) / 2, sz * (CZ - 0.009), M.red);
  box(2 * CX, TY - RY - 0.03, 2 * CZ, 0, RY + (TY - RY - 0.03) / 2, 0, M.red, {cut: M.cutRed});
  const lamp = box(0.3, 0.012, 0.03, 0, RY - 0.008, 0.12, M.lamp, {cast: false});
  const crown = add(new THREE.BoxGeometry(2 * CX - 0.04, 0.08, 0.02), M.red);
  crown.position.set(0, TY + 0.01, CZ - 0.02);
  const sign = add(new THREE.PlaneGeometry(2 * CX - 0.06, 0.07), M.sign, root, {cast: false});
  sign.position.set(0, TY + 0.01, CZ - 0.009);
  // glass: front, back, sides
  const glass = (w, h, x, y, z, ry) => {
    const g = add(new THREE.PlaneGeometry(w, h), M.glass, root, {cast: false});
    g.position.set(x, y, z);
    g.rotation.y = ry;
    g.renderOrder = 4;
    return g;
  };
  const GH = RY - BY;
  glass(2 * CX - 0.02, GH, 0, BY + GH / 2, CZ - 0.009, 0);
  glass(2 * CX - 0.02, GH, 0, BY + GH / 2, -CZ + 0.009, 0);
  glass(2 * CZ - 0.02, GH, -CX + 0.009, BY + GH / 2, 0, Math.PI / 2);
  glass(2 * CZ - 0.02, GH, CX - 0.009, BY + GH / 2, 0, Math.PI / 2);
  // the front doors' handles
  for (const s of [-1, 1]) box(0.008, 0.08, 0.01, s * 0.03, BY + GH * 0.55, CZ + 0.004, M.chrome);

  // ------------------------------------------------------------ the kettle, on its pivot
  // hangers from the roof to the pivot lugs
  for (const s of [-1, 1]) box(0.01, RY - KP.y + 0.02, 0.024, s * 0.142, (RY + KP.y) / 2 + 0.01, 0, M.steel);
  const kettle = new THREE.Group();
  kettle.position.copy(KP);
  root.add(kettle);
  const R = P.R;
  const outer = [[0, -0.1], [0.098, -0.1], [0.108, -0.097], [R + 0.003, -0.088], [R + 0.003, -0.004], [R + 0.008, 0], [R + 0.008, 0.004]];
  const inner = [[R, 0.004], [R, -0.088], [0.106, FLOOR + 0.002], [0.096, FLOOR], [0, FLOOR]];
  const body = add(latheY([...outer, ...inner], 80), M.steel, kettle, {cut: true, glass: true});
  // the housing under the floor with the element in it
  const hous = add(latheY([[0, -0.124], [0.09, -0.124], [0.1, -0.116], [0.104, -0.1], [0.096, -0.1], [0, -0.1]], 64), M.black, kettle, {cut: M.cutDark, glass: true});
  const heaterG = new THREE.Group();
  heaterG.position.y = -0.11;
  kettle.add(heaterG);
  for (const rr of [0.07, 0.042]) {
    const t = add(new THREE.TorusGeometry(rr, 0.0048, 10, 64), M.heater, heaterG, {cast: false});
    t.rotation.x = Math.PI / 2;
  }
  // oil on the floor
  const oil = add(new THREE.CylinderGeometry(0.105, 0.105, 0.003, 64), M.oil, kettle, {cast: false});
  oil.position.y = FLOOR + 0.0016;
  oil.renderOrder = 1;
  // pivot lugs and the dump handle outside the right wall
  for (const s of [-1, 1]) {
    const l = add(new THREE.CylinderGeometry(0.009, 0.009, 0.03, 20), M.chrome, kettle);
    l.rotation.z = Math.PI / 2;
    l.position.set(s * 0.13, 0, 0);
  }
  const shaft = add(new THREE.CylinderGeometry(0.004, 0.004, CX + 0.03 - 0.14, 12), M.chrome, kettle);
  shaft.rotation.z = Math.PI / 2;
  shaft.position.set((0.14 + CX + 0.03) / 2, 0, 0);
  const arm = box(0.008, 0.1, 0.008, CX + 0.03, -0.05, 0, M.chrome, {}, kettle);
  const knob = add(new THREE.SphereGeometry(0.013, 20, 14), M.black, kettle);
  knob.position.set(CX + 0.03, -0.104, 0);
  // the lid: a bar across, two flaps hinged on it, the stirrer motor on top
  box(2 * R + 0.012, 0.008, 0.022, 0, 0.008, 0, M.steel, {}, kettle);
  const flaps = [1, -1].map((s) => {
    const g = new THREE.Group();
    g.position.set(0, 0.009, s * 0.011);
    kettle.add(g);
    const geo = new THREE.CylinderGeometry(R + 0.004, R + 0.004, 0.002, 48, 1, false, s > 0 ? -Math.PI / 2 : Math.PI / 2, Math.PI);
    const m = add(geo, M.steel, g, {glass: true});
    m.position.z = -s * 0.011;
    return {g, s};
  });
  const motor = add(latheY([[0, 0.012], [0.028, 0.012], [0.03, 0.02], [0.03, 0.062], [0.024, 0.07], [0, 0.07]], 40), M.black, kettle, {cut: M.cutDark});
  const stir = new THREE.Group();
  kettle.add(stir);
  add(new THREE.CylinderGeometry(0.004, 0.004, 0.105, 12), M.chrome, stir, {cast: false}).position.y = (0.012 + FLOOR + 0.006) / 2;
  for (const s of [-1, 1]) {
    const b = box(0.096, 0.004, 0.006, s * 0.052, FLOOR + 0.006, 0, M.chrome, {cast: false}, stir);
    b.rotation.y = s * 0.25;
    const up = box(0.004, 0.022, 0.006, s * 0.1, FLOOR + 0.016, s * -0.012, M.chrome, {cast: false}, stir);
    up.rotation.y = s * 0.25;
  }

  // ------------------------------------------------------------ the kernels
  const N = P.N;
  const rnd = mulberry(3);
  const kern = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), M.corn, N);
  kern.castShadow = false;
  kern.receiveShadow = true;
  kern.frustumCulled = false;
  kettle.add(kern);
  const KR = new Float32Array(N);
  const KA = new Float32Array(N);
  const KY = new Float32Array(N);
  const KQ = [];
  for (let i = 0; i < N; i++) {
    KR[i] = 0.102 * Math.sqrt(rnd());
    KA[i] = rnd() * TAU;
    KY[i] = FLOOR + 0.0028 + Math.floor(rnd() * 2.2) * 0.0042 + rnd() * 0.0008;
    KQ.push(new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 0.5, rnd() * TAU, rnd() * 0.5)));
  }
  const KS = new V3(0.0044, 0.0028, 0.0036);
  const kernelLocal = (i, stirA, out) => {
    const a = KA[i] + stirA * (0.18 + (0.22 * KR[i]) / 0.1);
    return out.set(Math.cos(a) * KR[i], KY[i], Math.sin(a) * KR[i]);
  };

  // ------------------------------------------------------------ the flakes: in the kettle, in the air, on the deck
  const fgeo = flakeGeometry();
  const mkInst = (parent, n) => {
    const m = new THREE.InstancedMesh(fgeo, M.flake, n);
    m.castShadow = true;
    m.receiveShadow = true;
    m.frustumCulled = false;
    m.count = 0;
    parent.add(m);
    return m;
  };
  const kFlakes = mkInst(kettle, N);
  const wFlakes = mkInst(root, N);
  const pile = mkInst(root, PILE_N);
  const kSlots = deposit(N, mulberry(5), () => {
    const r = 0.1 * Math.sqrt(rnd());
    const a = rnd() * TAU;
    return [Math.cos(a) * r, Math.sin(a) * r];
  }, (x, z) => x * x + z * z < 0.098 * 0.098, KCELL, 0.016, FLOOR + 0.004, 0.035);
  const KCAP = kSlots.length;
  const gs = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(TAU * rnd());
  const pSlots = deposit(PILE_N, mulberry(9), () => [gs() * 0.12, 0.02 + gs() * 0.075], (x, z) => Math.abs(x) < CX - 0.035 && Math.abs(z) < CZ - 0.035, 0.02, 0.015, DECK_Y, DECK_Y + 0.17);
  const FQ = Array.from({length: Math.max(N, PILE_N)}, () => new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * TAU, rnd() * TAU, rnd() * TAU)));
  const FSZ = Float32Array.from({length: Math.max(N, PILE_N)}, () => 0.85 + rnd() * 0.3);
  // per flake (by pop order): 0 none, 1 flying into the kettle, 2 spilling over the rim, 3 tipped out
  const fl = {
    kind: new Uint8Array(N), t0: new Float32Array(N), slot: new Int32Array(N),
    a: Array.from({length: N}, () => new V3()), b: Array.from({length: N}, () => new V3()), c: Array.from({length: N}, () => new V3()),
    rel: new Uint8Array(N),
  };
  const st = {seen: 0, batch: 0, poured: false, pourT: 0, pileBase: 0, pileN: 0, ov: 0, scale: 1, burnK: 0};

  // ------------------------------------------------------------ update
  let mode = '';
  const mtx = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const qs = new THREE.Quaternion();
  const sc = new V3();
  const p = new V3();
  const w = new V3();
  const AX = new V3(1, 0.3, 0.2).normalize();
  let heatK = 0;
  const ease = (x) => x * x;
  const bez = (A, B, C, u, out) => {
    const v = 1 - u;
    return out.set(v * v * A.x + 2 * v * u * B.x + u * u * C.x, v * v * A.y + 2 * v * u * B.y + u * u * C.y, v * v * A.z + 2 * v * u * B.z + u * u * C.z);
  };
  const consolidate = () => {
    // what the last batch left on the deck becomes part of the static heap
    for (let j = 0; j < st.seen; j++) {
      if (fl.kind[j] < 2) continue;
      const s = fl.slot[j];
      if (s >= PILE_N) continue;
      mtx.compose(pSlots[s], FQ[s], sc.setScalar(FLAKE_R * FSZ[s] * st.scale));
      pile.setMatrixAt(s, mtx);
      st.pileN = Math.max(st.pileN, s + 1);
    }
    pile.count = st.pileN;
    pile.instanceMatrix.needsUpdate = true;
  };

  /** f = {sim, r, mode, T (page seconds), dt, stir (rad), moist} */
  const update = (f) => {
    const {sim, r, T} = f;
    const dt = f.dt || 0;
    if (f.mode !== mode) {
      mode = f.mode;
      cutPlane.constant = mode === 'section' ? 0 : 100;
      for (const c of cuts) c.visible = mode === 'section';
      for (const [m, mat] of shells) {
        m.material = mode === 'glass' ? M.kettleGlass : mat;
        m.castShadow = mode !== 'glass';
      }
    }
    kettle.rotation.x = r.tilt * 1.9;
    stir.rotation.y = -f.stir;
    heatK += ((r.heat ? 1 : 0) - heatK) * Math.min(1, dt / 0.8);
    M.heater.emissiveIntensity = 0.95 * heatK;
    oil.visible = r.full || !r.poured;

    // a new batch: fold the last one into the heap, empty the air and the kettle
    if (sim.batch !== st.batch) {
      consolidate();
      if (st.pileN > 1900) {
        st.pileN = 0;
        pile.count = 0;
      }
      st.pileBase = st.pileN;
      st.batch = sim.batch;
      st.seen = 0;
      st.ov = 0;
      st.poured = false;
      fl.kind.fill(0);
      fl.rel.fill(0);
      st.scale = Math.cbrt(r.ev / P.EV0);
    }
    // new pops since the last frame start their flights
    kettle.updateMatrixWorld(true);
    while (st.seen < sim.nPop) {
      const j = st.seen++;
      const i = sim.order[j];
      kernelLocal(i, f.stir, fl.a[j]);
      fl.t0[j] = T + (st.seen - j) * 0;
      if (j < KCAP) {
        fl.kind[j] = 1;
        fl.slot[j] = j;
        fl.c[j].copy(kSlots[j]);
        fl.b[j].copy(fl.a[j]).lerp(fl.c[j], 0.5);
        fl.b[j].y = Math.max(fl.a[j].y, fl.c[j].y) + 0.05;
      } else {
        // over the rim: from the kernel up to a point on the lip, then a fall to the next free place on the heap
        fl.kind[j] = 2;
        fl.slot[j] = st.pileBase + st.ov++;
        const ang = Math.atan2(fl.a[j].z, fl.a[j].x) + (rnd() - 0.5) * 0.6;
        fl.a[j].copy(kettle.localToWorld(fl.a[j].clone()));
        fl.b[j].copy(kettle.localToWorld(new V3(Math.cos(ang) * (R + 0.02), 0.055, Math.sin(ang) * (R + 0.02))));
        fl.c[j].copy(pSlots[Math.min(PILE_N - 1, fl.slot[j])]);
      }
    }
    // the kettle tipped: what is in it pours out, top first
    if (r.poured && !st.poured) {
      st.poured = true;
      st.pourT = T;
      const n = Math.min(st.seen, KCAP);
      for (let j = n - 1, k = 0; j >= 0; j--, k++) {
        fl.kind[j] = 3;
        fl.t0[j] = T + k * 0.0022;
        fl.slot[j] = st.pileBase + st.ov + k;
        fl.rel[j] = 0;
      }
      st.ov += n;
    }
    // the kernels: stirred round, shivering in the hot oil, gone the moment they pop or pour
    const shiver = Math.max(0, Math.min(1, (r.Tq - 150) / 40)) * 0.0005;
    let nk = 0;
    if (r.full) {
      for (let i = 0; i < N; i++) {
        if (sim.K.popped[i]) continue;
        kernelLocal(i, f.stir, p);
        p.x += Math.sin(T * 37 + i) * shiver;
        p.z += Math.cos(T * 41 + i * 1.7) * shiver;
        mtx.compose(p, KQ[i], KS);
        kern.setMatrixAt(nk++, mtx);
      }
    }
    kern.count = nk;
    kern.instanceMatrix.needsUpdate = true;
    // flakes
    let nkF = 0;
    let nwF = 0;
    const size = FLAKE_R * st.scale;
    for (let j = 0; j < st.seen; j++) {
      const age = T - fl.t0[j];
      const s0 = size * FSZ[j];
      if (fl.kind[j] === 1) {
        const u = Math.min(1, age / 0.32);
        bez(fl.a[j], fl.b[j], fl.c[j], u, p);
        const grow = Math.min(1, age / 0.06);
        sc.setScalar(s0 * (0.25 + 0.75 * grow) * (1 + 0.25 * Math.sin(Math.min(1, age / 0.18) * Math.PI)));
        q.copy(FQ[j]).multiply(qs.setFromAxisAngle(AX, (1 - u) * 6));
        mtx.compose(p, q, sc);
        kFlakes.setMatrixAt(nkF++, mtx);
      } else if (fl.kind[j] === 2) {
        const up = 0.3;
        if (age < up) {
          // still inside the kettle's frame on the way up
          const u = age / up;
          w.copy(fl.a[j]).lerp(fl.b[j], u);
          w.y += Math.sin(u * Math.PI) * 0.03;
        } else {
          const u = Math.min(1, (age - up) / 0.42);
          const ctl = p.copy(fl.b[j]).lerp(fl.c[j], 0.25);
          ctl.y = fl.b[j].y + 0.015;
          bez(fl.b[j], ctl, fl.c[j], ease(u), w);
        }
        sc.setScalar(s0 * Math.min(1, 0.3 + age / 0.08));
        q.copy(FQ[j]).multiply(qs.setFromAxisAngle(AX, Math.max(0, 1 - age / 0.72) * 8));
        mtx.compose(w, q, sc);
        wFlakes.setMatrixAt(nwF++, mtx);
      } else if (fl.kind[j] === 3) {
        sc.setScalar(s0);
        if (age < 0) {
          mtx.compose(fl.c[j], FQ[j], sc);
          kFlakes.setMatrixAt(nkF++, mtx);
          continue;
        }
        if (!fl.rel[j]) {
          fl.rel[j] = 1;
          fl.a[j].copy(kettle.localToWorld(fl.c[j].clone()));
          fl.c[j].copy(pSlots[Math.min(PILE_N - 1, fl.slot[j])]);
          fl.b[j].copy(fl.a[j]).lerp(fl.c[j], 0.3);
          fl.b[j].y = fl.a[j].y + 0.02;
        }
        const u = Math.min(1, age / 0.38);
        bez(fl.a[j], fl.b[j], fl.c[j], ease(u), w);
        q.copy(FQ[j]).multiply(qs.setFromAxisAngle(AX, (1 - u) * 5));
        mtx.compose(w, q, sc);
        wFlakes.setMatrixAt(nwF++, mtx);
      }
    }
    kFlakes.count = nkF;
    wFlakes.count = nwF;
    kFlakes.instanceMatrix.needsUpdate = true;
    wFlakes.instanceMatrix.needsUpdate = true;
    // the lid flaps: the popcorn lifts them once the kettle is full, and they fall open when it tips
    const inK = st.poured ? 0 : Math.min(st.seen, KCAP);
    const lift = Math.max(Math.min(1, Math.max(0, (inK / KCAP - 0.75) / 0.25)) * 0.75, Math.min(1, r.tilt * 1.6) * 1.2);
    for (const fp of flaps) fp.g.rotation.x = -fp.s * lift;
  };

  const W = (x, y, z) => new V3(x, y, z);
  const KL = (x, y, z) => kettle.localToWorld(new V3(x, y, z));
  const anchors = () => {
    kettle.updateMatrixWorld(true);
    return {
      kettle: KL(-R - 0.003, -0.05, 0),
      heater: KL(-0.07, -0.11, 0),
      oil: KL(-0.06, FLOOR + 0.002, 0),
      kernels: KL(0.05, FLOOR + 0.006, -0.02),
      stir: KL(0.07, FLOOR + 0.008, 0),
      motor: KL(0, 0.06, 0),
      flaps: KL(0.06, 0.012, 0.05),
      pivot: KL(-0.13, 0, 0),
      handle: KL(CX + 0.03, -0.104, 0),
      lamp: W(-0.12, RY - 0.012, 0.12),
      pile: W(0.1, DECK_Y + 0.05, 0.02),
      deck: W(-0.22, DECK_Y + 0.004, -0.06),
      drawer: W(-0.12, 0.1, CZ),
      switches: W(0.14, 0.1, CZ),
      glass: W(CX - 0.01, 0.46, -0.1),
    };
  };
  return {root, update, anchors, M, cutPlane, KCAP, PILE_N, kettle};
}

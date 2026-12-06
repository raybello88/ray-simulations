// The electric arc furnace, built from code in metres: the refractory hearth in its steel shell, the water-cooled
// upper shell, the EBT tap bay and the slag door, the rockers it tilts on, the swinging gantry with the roof, the three
// masts, arms and graphite electrodes, the fume elbow, the transformer house and its flexible cables, the scrap baskets
// on the crane, two loads of scrap as instanced pieces, the bath, the foamy slag, the arcs, the tap stream and the ladle.
// update({tm, ...}) poses all of it from the minute within the heat.
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  arcLenAt, basketAt, bathLevelAt, F, foamAt, hearthR, lanceAt, powerAt, roofLiftAt, roofSwingAt, scrap1At, scrap2At,
  ss, streamAt, T, tappedAt, tempAt, tiltAt, tipAt, wrapHeat,
} from './arc.js';
import {rng} from '../kit/util.js';

const V3 = THREE.Vector3;
const TAU = Math.PI * 2;
const D2R = Math.PI / 180;
export const GROUND_Y = -7;
export const DECK_Y = -1.9; // the working platform the furnace rocks on
export const PIVOT = {x: 2.2, y: DECK_Y};
export const TAPHOLE = new V3(4.1, -0.95, 0); // furnace frame
export const LADLE = {x: 4.3, top: -2.7, h: 3.8, rTop: 1.9, rBot: 1.7, rIn: 1.55, wall: 0.35};
export const SWING_PIVOT = {x: -4.4, z: -4.4};
export const MAST_Z = -5.3;
export const MASTS_X = [-1.8, 0, 1.8];
// electrode positions on the pitch circle (x, z)
export const ELEC = [0, 1, 2].map((i) => {
  const a = (i / 3) * TAU;
  return {x: (F.pcd / 2) * Math.sin(a), z: (F.pcd / 2) * Math.cos(a)};
});
// which mast carries which electrode: the outer masts take the side electrodes, the middle one the front
const MAST_OF = [1, 2, 0];
export const COL = {shell: '#5a6878', panel: '#3c434c', brick: '#c3ab8c', accent: '#e3562a', steel: '#ffb347', graphite: '#4a4d52'};

const lathe = (prof, seg = 64) => new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(Math.max(0.0005, r), y)), seg);
const outerR = (y) => Math.min(3.95, 2.4 + 1.6 * Math.sqrt(Math.max(0, y + 0.8) / 2.2));

// horizontal cooling pipes, for the upper shell and the roof
function pipeTex(rows, cols = 1) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 512;
  const g = c.getContext('2d');
  const h = 512 / rows;
  for (let i = 0; i < rows; i++) {
    const gr = g.createLinearGradient(0, i * h, 0, (i + 1) * h);
    gr.addColorStop(0, '#2a3038');
    gr.addColorStop(0.18, '#56606c');
    gr.addColorStop(0.45, '#8a95a2');
    gr.addColorStop(0.8, '#48515c');
    gr.addColorStop(1, '#22272e');
    g.fillStyle = gr;
    g.fillRect(0, i * h, 64, h);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(cols, 1);
  t.anisotropy = 8;
  return t;
}
// refractory brick courses for the hearth lining
function brickTex() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = COL.brick;
  g.fillRect(0, 0, 256, 256);
  const r = rng(7);
  for (let row = 0; row < 8; row++) {
    for (let k = 0; k < 5; k++) {
      const x = ((k + (row % 2) * 0.5) * 256) / 4;
      g.fillStyle = `rgba(${120 + r() * 40},${90 + r() * 30},${60 + r() * 20},${0.18 + r() * 0.12})`;
      g.fillRect(x + 2, row * 32 + 2, 60, 28);
    }
  }
  g.strokeStyle = 'rgba(80,60,40,.35)';
  g.lineWidth = 2;
  for (let row = 0; row <= 8; row++) {
    g.beginPath();
    g.moveTo(0, row * 32);
    g.lineTo(256, row * 32);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(10, 2);
  return t;
}

export function buildFurnace() {
  const M = {
    shell: new THREE.MeshStandardMaterial({color: COL.shell, roughness: 0.55, metalness: 0.35, envMapIntensity: 0.5}),
    lining: new THREE.MeshStandardMaterial({map: brickTex(), roughness: 0.9}),
    panel: new THREE.MeshStandardMaterial({map: pipeTex(14, 1), roughness: 0.5, metalness: 0.6, envMapIntensity: 0.5}),
    panelIn: new THREE.MeshStandardMaterial({color: '#2b2622', roughness: 0.95, side: THREE.BackSide}),
    roof: new THREE.MeshStandardMaterial({map: pipeTex(10, 1), roughness: 0.5, metalness: 0.6, envMapIntensity: 0.5}),
    delta: new THREE.MeshStandardMaterial({color: '#d8ccb6', roughness: 0.85}),
    steel: new THREE.MeshStandardMaterial({color: '#8d969f', roughness: 0.5, metalness: 0.7, envMapIntensity: 0.5}),
    dark: new THREE.MeshStandardMaterial({color: '#2c3036', roughness: 0.6, metalness: 0.4}),
    yellow: new THREE.MeshStandardMaterial({color: '#d9b23a', roughness: 0.55, metalness: 0.2}),
    concrete: new THREE.MeshStandardMaterial({color: '#d2c8b9', roughness: 0.95}),
    house: new THREE.MeshStandardMaterial({color: '#cfc6b8', roughness: 0.85}),
    graphite: new THREE.MeshStandardMaterial({color: COL.graphite, roughness: 0.62, metalness: 0.15}),
    hotTip: new THREE.MeshStandardMaterial({color: '#6b4a3a', roughness: 0.5, emissive: new THREE.Color('#ff7a22'), emissiveIntensity: 0}),
    cable: new THREE.MeshStandardMaterial({color: '#262a30', roughness: 0.7}),
    bath: new THREE.MeshStandardMaterial({color: '#7a2a06', roughness: 0.4, metalness: 0.0, emissive: new THREE.Color('#ff6a10'), emissiveIntensity: 0.9, envMapIntensity: 0.2}),
    slag: new THREE.MeshStandardMaterial({color: '#5b4638', roughness: 0.9, emissive: new THREE.Color('#ff6a1a'), emissiveIntensity: 0.12, transparent: true, opacity: 0.92}),
    arc: new THREE.MeshBasicMaterial({color: '#fff6e0', toneMapped: false}),
    halo: new THREE.MeshBasicMaterial({color: '#ffb066', transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false}),
    stream: new THREE.MeshStandardMaterial({color: '#7a2a06', emissive: new THREE.Color('#ff8a1a'), emissiveIntensity: 0.95}),
    ladle: new THREE.MeshStandardMaterial({color: '#4c535c', roughness: 0.6, metalness: 0.4, envMapIntensity: 0.5}),
    scrap: new THREE.MeshStandardMaterial({color: '#ffffff', roughness: 0.8, metalness: 0.3, envMapIntensity: 0.4}),
    basket: new THREE.MeshStandardMaterial({color: '#6a6f75', roughness: 0.6, metalness: 0.5, envMapIntensity: 0.5}),
    glass: new THREE.MeshStandardMaterial({color: '#9fb4c8', roughness: 0.2, transparent: true, opacity: 0.0, depthWrite: false}),
  };
  // the part doing the work picks up the accent: the arms under power, the basket on the crane, the ladle at the tap
  const hot = {};
  for (const k of ['arm', 'basket', 'ladle']) {
    hot[k] = (k === 'arm' ? M.steel : k === 'basket' ? M.basket : M.ladle).clone();
    hot[k].emissive = new THREE.Color(COL.accent);
    hot[k].emissiveIntensity = 0;
  }
  const all = [];
  const add = (parent, geo, mat, shadow = true) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = shadow;
    m.receiveShadow = true;
    parent.add(m);
    all.push(m);
    return m;
  };
  const box = (parent, w, h, d, mat, x, y, z, r = 0.04) => {
    const m = add(parent, new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), mat);
    m.position.set(x, y, z);
    return m;
  };
  const cyl = (r, h, seg = 32) => new THREE.CylinderGeometry(r, r, h, seg);
  const root = new THREE.Group();

  // ------------------------------------------------------------ the plant around it: platform, pit, transformer house
  const plant = new THREE.Group();
  root.add(plant);
  box(plant, 12.3, DECK_Y - GROUND_Y, 12.5, M.concrete, -10 + 12.3 / 2, (DECK_Y + GROUND_Y) / 2, -2.25, 0.08);
  // the edge of the platform over the pit: a steel nosing and a railing
  box(plant, 0.12, 0.25, 12.5, M.yellow, 2.3, DECK_Y + 0.0, -2.25, 0.02);
  // ladle car rails along z in the pit
  for (const dx of [-1.1, 1.1]) box(plant, 0.14, 0.16, 22, M.steel, LADLE.x + dx, GROUND_Y + 0.08, -1, 0.02);
  // the transformer house behind, its wall pierced where the cables come out
  const house = box(plant, 5, 8.5, 4, M.house, -10.5, DECK_Y + 4.25, -11, 0.1);
  house.userData.static = true;
  box(plant, 3.2, 1.2, 0.3, M.dark, -10.2, DECK_Y + 7.0, -8.9, 0.05);
  const CABLE_OUT = [0, 1, 2].map((i) => new V3(-11.1 + i * 0.7, DECK_Y + 7.0, -8.7));

  // ------------------------------------------------------------ the tilting furnace: outer group at the rocker pivot
  const tiltO = new THREE.Group();
  tiltO.position.set(PIVOT.x, PIVOT.y, 0);
  root.add(tiltO);
  const fr = new THREE.Group(); // furnace frame: identical to the world while level
  fr.position.set(-PIVOT.x, -PIVOT.y, 0);
  tiltO.add(fr);

  // the lower shell: refractory lining (closed section) inside a steel skin
  const liningProf = [];
  for (let y = 0; y <= 1.4001; y += 0.05) liningProf.push([hearthR(y), y]);
  liningProf.push([3.4, 1.45], [3.95, 1.45]);
  for (let y = 1.4; y >= -0.8; y -= 0.1) liningProf.push([outerR(y) - 0.04, y]);
  liningProf.push([0, -0.8]);
  const lining = add(fr, lathe(liningProf.reverse()), M.lining);
  const skinProf = [[0, -0.86]];
  for (let y = -0.82; y <= 1.45; y += 0.1) skinProf.push([outerR(y) + 0.02, y]);
  skinProf.push([3.97, 1.5], [3.4, 1.5]);
  const skin = add(fr, lathe(skinProf), M.shell);
  // stiffening ring at the sill
  const sill = add(fr, new THREE.TorusGeometry(3.98, 0.09, 10, 96), M.shell);
  sill.rotation.x = Math.PI / 2;
  sill.position.y = 1.47;

  // the upper shell: water-cooled panels (pipes outside, slag-coated inside), a top flange
  const panels = add(fr, new THREE.CylinderGeometry(3.7, 3.7, 2.45, 96, 1, true), M.panel);
  panels.position.y = 1.5 + 2.45 / 2;
  M.panel.map.repeat.set(24, 1);
  const panelsIn = add(fr, new THREE.CylinderGeometry(3.42, 3.42, 2.45, 96, 1, true), M.panelIn);
  panelsIn.position.y = panels.position.y;
  const flange = add(fr, lathe([[3.4, 3.92], [3.82, 3.92], [3.82, 3.98], [3.4, 3.98], [3.4, 3.92]]), M.shell);
  // the cage of vertical columns around the panels
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + 0.1;
    if (Math.abs(Math.cos(a)) > 0.93) continue; // leave the door and the bay clear
    const c = add(fr, cyl(0.09, 2.5, 10), M.shell);
    c.position.set(3.76 * Math.cos(a), 2.7, 3.76 * Math.sin(a));
  }

  // the EBT tap bay on +x: a refractory oriel with its own small cover and the taphole below
  const bay = new THREE.Group();
  fr.add(bay);
  box(bay, 1.6, 2.3, 2.2, M.shell, 4.15, 0.25, 0, 0.12);
  box(bay, 1.35, 0.2, 1.9, M.lining, 4.1, 1.45, 0, 0.05);
  const hatch = box(bay, 1.0, 0.18, 1.0, M.dark, 4.1, 1.56, 0, 0.05);
  const tapTube = add(bay, cyl(0.2, 0.35, 20), M.dark);
  tapTube.position.copy(TAPHOLE).add(new V3(0, 0.18, 0));
  // the slag door on -x: a frame, the door, the opening's sill
  box(fr, 0.4, 1.4, 1.8, M.shell, -3.85, 2.15, 0, 0.06);
  box(fr, 0.15, 1.1, 1.3, M.dark, -4.08, 2.1, 0, 0.04);
  box(fr, 0.9, 0.18, 1.8, M.lining, -3.95, 1.43, 0, 0.04);
  // the rockers it rolls on: two curved cradles under the shell
  for (const z of [-2.3, 2.3]) {
    const rk = add(fr, new THREE.TorusGeometry(5.2, 0.22, 10, 48, 0.95), M.shell);
    rk.position.set(PIVOT.x - 2.5, DECK_Y + 5.2 + 0.22, z);
    rk.rotation.z = -Math.PI / 2 - 0.95 / 2 + 0.05;
    box(fr, 5.2, 0.5, 0.45, M.shell, 0.3, -0.95, z, 0.05);
  }
  // fixed rails on the deck under the rockers
  for (const z of [-2.3, 2.3]) box(plant, 6.5, 0.18, 0.7, M.steel, PIVOT.x - 2.6, DECK_Y + 0.09, z, 0.03);

  // ------------------------------------------------------------ the gantry: a column, the swinging deck, roof and masts
  const colG = add(fr, cyl(0.7, 6.6, 32), M.shell);
  colG.position.set(SWING_PIVOT.x, DECK_Y + 3.3, SWING_PIVOT.z);
  const swing = new THREE.Group();
  swing.position.set(SWING_PIVOT.x, 0, SWING_PIVOT.z);
  fr.add(swing);
  const sw = new THREE.Group();
  sw.position.set(-SWING_PIVOT.x, 0, -SWING_PIVOT.z);
  swing.add(sw);
  // the deck behind the furnace that carries the masts
  box(sw, 6.4, 0.5, 2.4, M.shell, 0, 4.85, MAST_Z, 0.08);
  box(sw, 2.0, 0.5, 1.6, M.shell, SWING_PIVOT.x + 1.0, 4.85, SWING_PIVOT.z - 0.2, 0.08);
  // the roof boom: an arm from the deck over the roof centre with hangers
  const lift = new THREE.Group();
  sw.add(lift);
  box(lift, 0.6, 0.6, 5.9, M.yellow, -2.9, 6.2, -2.0, 0.06);
  box(lift, 0.5, 1.4, 0.5, M.yellow, -2.9, 5.6, MAST_Z + 0.9, 0.05);
  for (const [x, z] of [[-2.9, 0.6], [-2.9, -2.2]]) box(lift, 0.16, 1.3, 0.16, M.dark, x, 5.45, z, 0.02);

  // the roof: water-cooled ring, refractory delta in the middle with three electrode ports, the fume elbow
  const roof = new THREE.Group();
  lift.add(roof);
  const roofRing = add(roof, lathe([[3.85, 3.98], [3.85, 4.18], [1.35, 4.78], [1.35, 4.62], [3.4, 4.02], [3.4, 3.98], [3.85, 3.98]], 96), M.roof);
  M.roof.map.repeat.set(30, 1);
  const delta = add(roof, lathe([[1.38, 4.6], [1.38, 4.86], [0.0, 5.0], [0.0, 4.74], [1.38, 4.6]], 64), M.delta);
  for (const e of ELEC) {
    const port = add(roof, new THREE.TorusGeometry(0.42, 0.07, 10, 32), M.dark);
    port.rotation.x = Math.PI / 2;
    port.position.set(e.x, 4.98, e.z);
  }
  // fourth hole: the off-gas elbow toward the back
  {
    const path = new THREE.CatmullRomCurve3([new V3(-2.1, 4.3, -0.6), new V3(-2.1, 5.3, -0.7), new V3(-2.15, 5.9, -1.4), new V3(-2.2, 6.0, -2.4)]);
    const elbow = add(roof, new THREE.TubeGeometry(path, 24, 0.62, 20, false), M.roof);
    elbow.userData.elbow = true;
    const lip = add(roof, new THREE.TorusGeometry(0.64, 0.08, 10, 32), M.shell);
    lip.position.set(-2.2, 6.0, -2.4);
  }
  // lifting lugs on the ring
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4;
    box(roof, 0.3, 0.35, 0.3, M.shell, 3.6 * Math.cos(a), 4.25, 3.6 * Math.sin(a), 0.03);
  }

  // masts, sleeves, arms, clamps, electrodes
  const masts = [];
  const elec = [];
  for (let i = 0; i < 3; i++) {
    const x = MASTS_X[i];
    // fixed guide sleeve on the deck
    box(sw, 0.95, 3.4, 0.95, M.shell, x, 5.1 + 1.7, MAST_Z, 0.06);
    const mast = add(sw, new RoundedBoxGeometry(0.6, 1, 0.6, 2, 0.05), M.steel);
    masts.push(mast);
  }
  for (let j = 0; j < 3; j++) {
    const e = ELEC[j];
    const g = new THREE.Group();
    sw.add(g);
    const arm = add(g, new RoundedBoxGeometry(0.62, 0.7, 1, 2, 0.08), hot.arm);
    const clamp = add(g, new RoundedBoxGeometry(1.0, 0.9, 1.0, 2, 0.1), M.dark);
    const col = new THREE.Group();
    g.add(col);
    // the column: three 2.5 m sections joined by nipples, the bottom one glowing when the arc is on
    const body = add(col, cyl(F.elecD / 2, F.elecLen - 0.9, 40), M.graphite);
    body.position.y = 0.9 + (F.elecLen - 0.9) / 2;
    for (const y of [2.5, 5.0]) {
      const ring = add(col, cyl(F.elecD / 2 + 0.008, 0.04, 40), M.dark, false);
      ring.position.y = y;
    }
    const tip = add(col, new THREE.CylinderGeometry(F.elecD / 2, F.elecD / 2 - 0.05, 0.9, 40), M.hotTip);
    tip.position.y = 0.45;
    // the arc: a white core and a soft halo from the tip down to what it strikes
    const arc = add(g, cyl(0.06, 1, 12), M.arc, false);
    const halo = add(g, new THREE.CylinderGeometry(0.34, 0.5, 1, 20, 1, true), M.halo, false);
    elec.push({g, arm, clamp, col, arc, halo, mast: MAST_OF[j], x: e.x, z: e.z});
  }
  // the flexible cables: rebuilt each frame from the house wall to the back of each arm
  const cableMids = [new V3(), new V3(), new V3()];
  const cables = [0, 1, 2].map(() => {
    const m = add(root, new THREE.BufferGeometry(), M.cable, false);
    m.frustumCulled = false;
    return m;
  });

  // ------------------------------------------------------------ inside: bath, slag, scrap, arc light
  const bathProf = [[0, 0]];
  for (let y = 0; y <= 3.9; y += 0.05) bathProf.push([hearthR(y) - 0.01, y]);
  bathProf.push([0, 3.9]);
  const bathGeo = lathe(bathProf, 72);
  const LEVEL = new THREE.Plane(new V3(0, -1, 0), 0);
  const FOAM_TOP = new THREE.Plane(new V3(0, -1, 0), 0);
  const FOAM_BOT = new THREE.Plane(new V3(0, 1, 0), 0);
  const bath = add(fr, bathGeo, M.bath, false);
  const slag = add(fr, bathGeo, M.slag, false);
  // a flat top to the bath (the clipped lathe is open on top)
  M.bathTop = M.bath.clone();
  M.slagTop = M.slag.clone();
  M.pool = M.bath.clone();
  const bathTop = add(root, new THREE.CircleGeometry(1, 72), M.bathTop, false);
  bathTop.rotation.x = -Math.PI / 2;
  const slagTop = add(root, new THREE.CircleGeometry(1, 72), M.slagTop, false);
  slagTop.rotation.x = -Math.PI / 2;
  const arcLight = new THREE.PointLight('#ffc070', 0, 5.5, 1.8);
  fr.add(arcLight);
  const lanceG = new THREE.Group();
  fr.add(lanceG);
  {
    // the oxygen / carbon injector through the slag door
    const l = add(lanceG, cyl(0.07, 3.2, 12), M.steel);
    l.rotation.z = Math.PI / 2 - 0.45;
    l.position.set(-3.0, 1.95, 0.3);
  }
  const jet = add(lanceG, new THREE.ConeGeometry(0.22, 1.2, 16, 1, true), M.halo, false);
  jet.rotation.z = Math.PI / 2 - 0.45 + Math.PI;
  jet.position.set(-1.65, 1.3, 0.3);

  // scrap: two loads of instanced pieces, each with a home in the pile, a seat in the basket, a melt rank
  const R = rng(20251126);
  const PAL = ['#7a4a2e', '#8b5a3c', '#6d6f72', '#555a60', '#9a7b5a', '#704030', '#82868a'].map((c) => new THREE.Color(c));
  const HOT = new THREE.Color('#ffa23c');
  const makeLoad = (n, y0, y1, total) => {
    const pieces = [];
    for (let i = 0; i < n; i++) {
      const r = 3.0 * Math.sqrt(R());
      const a = R() * TAU;
      const x = r * Math.sin(a);
      const z = r * Math.cos(a);
      const dome = 1 - 0.22 * (r / 3) ** 2;
      const yn = R();
      const y = y0 + yn * (y1 - y0) * dome;
      const kind = R();
      const s = kind < 0.45 ? [0.5 + R() * 1.2, 0.14 + R() * 0.18, 0.2 + R() * 0.3] : kind < 0.8 ? [0.35 + R() * 0.6, 0.06 + R() * 0.08, 0.35 + R() * 0.6] : [0.3 + R() * 0.4, 0.3 + R() * 0.35, 0.3 + R() * 0.4];
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(R() * 1.2 - 0.6, R() * TAU, R() * 1.2 - 0.6));
      const d = Math.min(...ELEC.map((e) => Math.hypot(x - e.x, z - e.z)));
      const key = 0.6 * Math.min(1, d / 3.2) + 0.3 * yn + 0.25 * R();
      pieces.push({x, y, z, s, q, d, key, col: PAL[Math.floor(R() * PAL.length)], delay: R(), seat: new V3(x * 0.8, 0.2 + yn * 2.7 * dome, z * 0.8)});
    }
    const order = pieces.map((p, i) => i).sort((a, b) => pieces[a].key - pieces[b].key);
    order.forEach((i, k) => (pieces[i].rank = k / n));
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), M.scrap, n);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    for (let i = 0; i < n; i++) mesh.setColorAt(i, pieces[i].col);
    fr.add(mesh);
    all.push(mesh);
    return {pieces, mesh, y0, y1, total};
  };
  const loads = [makeLoad(760, 0.2, 3.05, F.b1), makeLoad(600, 0.75, 3.0, F.b2)];

  // ------------------------------------------------------------ the crane and the scrap basket
  const basket = new THREE.Group();
  root.add(basket);
  const BK = {r: 2.55, h: 3.3};
  const bshell = add(basket, new THREE.CylinderGeometry(BK.r, BK.r * 0.97, BK.h, 48, 1, true), hot.basket);
  bshell.material.side = THREE.DoubleSide;
  bshell.position.y = BK.h / 2;
  for (const y of [0.15, BK.h - 0.1]) {
    const hoop = add(basket, new THREE.TorusGeometry(BK.r + 0.04, 0.08, 8, 48), hot.basket);
    hoop.rotation.x = Math.PI / 2;
    hoop.position.y = y;
  }
  const bail = add(basket, new THREE.TorusGeometry(BK.r + 0.1, 0.11, 8, 32, Math.PI), M.yellow);
  bail.position.y = BK.h;
  // the clamshell bottom: two halves hinged on the rim, swinging down to drop the load
  const halves = [-1, 1].map((s) => {
    const hg = new THREE.Group();
    hg.position.set(0, 0, s * BK.r * 0.97);
    basket.add(hg);
    const plate = add(hg, new THREE.CircleGeometry(BK.r * 0.97, 32, s > 0 ? Math.PI : 0, Math.PI), hot.basket);
    plate.material.side = THREE.DoubleSide;
    plate.rotation.x = -Math.PI / 2;
    plate.position.z = -s * BK.r * 0.97;
    return {hg, s};
  });
  const hook = box(basket, 0.8, 0.9, 0.5, M.yellow, 0, BK.h + BK.r + 0.6, 0, 0.08);
  const ropes = [-0.25, 0.25].map((dx) => {
    const m = add(basket, cyl(0.05, 30, 6), M.dark, false);
    m.position.set(dx, BK.h + BK.r + 1 + 15, 0);
    return m;
  });
  void ropes;
  void hook;
  const BASKET_AWAY = new V3(9, 13, -3);
  const BASKET_OVER = new V3(0, 5.0, 0);

  // ------------------------------------------------------------ the ladle on its car in the pit, the tap stream
  const ladle = new THREE.Group();
  ladle.position.set(LADLE.x, GROUND_Y + 0.7, 0);
  root.add(ladle);
  add(ladle, lathe([[0, 0], [LADLE.rBot, 0], [LADLE.rTop, LADLE.h], [LADLE.rTop + 0.12, LADLE.h], [LADLE.rTop + 0.12, LADLE.h + 0.12], [LADLE.rIn, LADLE.h + 0.12], [LADLE.rIn - 0.1, LADLE.wall], [0, LADLE.wall]], 56), hot.ladle);
  for (const s of [-1, 1]) {
    const tr = add(ladle, cyl(0.22, 0.5, 16), M.dark);
    tr.rotation.x = Math.PI / 2;
    tr.position.set(0, LADLE.h - 0.7, s * (LADLE.rTop + 0.1));
  }
  // the car under it
  box(root, 3.0, 0.6, 4.2, M.yellow, LADLE.x, GROUND_Y + 0.4, 0, 0.06);
  for (const dz of [-1.5, 1.5])
    for (const dx of [-1.1, 1.1]) {
      const w = add(root, cyl(0.3, 0.2, 20), M.dark);
      w.rotation.z = Math.PI / 2;
      w.position.set(LADLE.x + dx, GROUND_Y + 0.3, dz);
    }
  const ladleSteel = add(ladle, new THREE.CircleGeometry(LADLE.rIn - 0.05, 48), M.pool, false);
  ladleSteel.rotation.x = -Math.PI / 2;
  const stream = add(root, new THREE.CylinderGeometry(1, 1, 1, 16, 1, true), M.stream, false);

  // ------------------------------------------------------------ display modes
  const CLIP = new THREE.Plane(new V3(0, 0, -1), 0);
  const glassy = [M.shell, M.panel, M.panelIn, M.lining, M.roof, M.delta];
  const sectioned = [M.shell, M.panel, M.panelIn, M.lining, M.roof, M.delta, M.scrap, M.slag, M.bath, M.bathTop, M.slagTop, hot.basket];
  let xrayNow = -1;
  let sectionNow = null;
  const setXray = (k) => {
    if (Math.abs(k - xrayNow) < 1e-3) return;
    xrayNow = k;
    for (const m of glassy) {
      m.transparent = k > 0.001;
      m.opacity = 1 - 0.84 * k;
      m.depthWrite = k < 0.5;
      m.needsUpdate = true;
    }
    for (const m of [lining, skin, panels, panelsIn, roofRing, delta, flange]) m.castShadow = k < 0.5;
  };
  const setSection = (on) => {
    if (on === sectionNow) return;
    sectionNow = on;
    for (const m of sectioned) {
      m.side = on || m === hot.basket ? THREE.DoubleSide : m === M.panelIn ? THREE.BackSide : THREE.FrontSide;
      m.needsUpdate = true;
    }
  };
  // the bath and the slag clip against their levels plus the section plane
  const clipList = (base, on) => (on ? [...base, CLIP] : base);

  const out = {};
  const mtx = new THREE.Matrix4();
  const UPZ = new V3(0, 0, 1);
  const col = new THREE.Color();
  const toWorld = (v) => fr.localToWorld(v.clone());

  /** tm minute in the heat; xray 0..1; section; glow {arc, basket, tap}; flick seconds (for the arc flicker) */
  const update = ({tm = 0, xray = 0, section = false, glow = {}, flick = 0} = {}) => {
    const t = wrapHeat(tm);
    setXray(xray);
    setSection(section);
    hot.arm.emissiveIntensity = 0.22 * (glow.arc ?? 0);
    hot.basket.emissiveIntensity = 0.22 * (glow.basket ?? 0);
    hot.ladle.emissiveIntensity = 0.06 * (glow.tap ?? 0);
    for (const m of [M.shell, M.panel, M.panelIn, M.lining, M.roof, M.delta, M.scrap, hot.basket]) m.clippingPlanes = section ? [CLIP] : null;

    // tilt, roof lift and swing
    const tilt = tiltAt(t);
    tiltO.rotation.z = -tilt * D2R;
    swing.rotation.y = roofSwingAt(t) * D2R;
    lift.position.y = roofLiftAt(t);
    root.updateMatrixWorld(true);

    // electrodes: tip height in the furnace frame; masts and arms follow (they ride on the lift, not on the roof)
    const tipY = tipAt(t) - lift.position.y;
    const armY = tipY + F.elecLen - 0.55;
    const P = powerAt(t);
    const pk = P / 82;
    const arcL = arcLenAt(t);
    const level = bathLevelAt(t);
    for (let i = 0; i < 3; i++) {
      const m = masts[i];
      const top = armY + lift.position.y + 0.5;
      const bot = 5.1;
      m.scale.y = top - bot;
      m.position.set(MASTS_X[i], (top + bot) / 2, MAST_Z);
    }
    elec.forEach((E, j) => {
      E.g.position.y = lift.position.y;
      const mx = MASTS_X[E.mast];
      const A = new V3(mx, armY, MAST_Z);
      const B = new V3(E.x, armY, E.z);
      const d = new V3().subVectors(B, A);
      E.arm.scale.z = d.length() + 0.4;
      E.arm.position.copy(A).addScaledVector(d, 0.5);
      E.arm.quaternion.setFromUnitVectors(UPZ, d.normalize());
      E.clamp.position.set(E.x, armY, E.z);
      E.col.position.set(E.x, tipY, E.z);
      // arcs, with a flicker that is a pure function of time
      const fl = 0.75 + 0.25 * Math.sin(flick * 37 + j * 2.1) * Math.sin(flick * 23.3 + j);
      const on = P > 1 ? 1 : 0;
      E.arc.visible = E.halo.visible = on > 0;
      if (on) {
        const yA = tipY;
        const yB = tipY - Math.max(0.05, arcL);
        E.arc.scale.set(fl * (0.6 + 0.6 * pk), yA - yB, fl * (0.6 + 0.6 * pk));
        E.arc.position.set(E.x + 0.04 * Math.sin(flick * 13 + j), (yA + yB) / 2, E.z);
        E.halo.scale.set(0.7 + 0.5 * pk * fl, yA - yB, 0.7 + 0.5 * pk * fl);
        E.halo.position.set(E.x, (yA + yB) / 2, E.z);
      }
    });
    M.hotTip.emissiveIntensity = 0.9 * Math.min(1, pk + 0.15 * ss(0, 1, P)) * (P > 1 ? 1 : 0) + 0.25 * (P <= 1 && t > T.bore1[0] && t < T.tiltBack[1] ? 1 : 0);
    arcLight.intensity = 90 * pk * (0.85 + 0.15 * Math.sin(flick * 31));
    arcLight.position.set(0, tipY - arcL * 0.5, 0);

    // bath and foamy slag: horizontal world planes at the level (the hearth tilts, the liquid stays flat)
    const lvW = toWorld(new V3(0, level, 0));
    const foam = foamAt(t);
    LEVEL.constant = lvW.y;
    FOAM_BOT.constant = -lvW.y;
    FOAM_TOP.constant = lvW.y + foam;
    M.bath.clippingPlanes = clipList([LEVEL], section);
    M.slag.clippingPlanes = clipList([FOAM_TOP, FOAM_BOT], section);
    M.bathTop.clippingPlanes = M.slagTop.clippingPlanes = section ? [CLIP] : null;
    const rLv = hearthR(level) - 0.01;
    bathTop.position.copy(lvW).setY(lvW.y + 0.001);
    bathTop.scale.setScalar(rLv);
    const rFoam = hearthR(level + foam) - 0.01;
    slagTop.position.copy(lvW).setY(lvW.y + foam);
    slagTop.scale.setScalar(rFoam);
    slagTop.visible = slag.visible = foam > 0.02;
    const temp = tempAt(t);
    const hotK = ss(1480, 1650, temp);
    M.bath.emissiveIntensity = 0.7 + 0.25 * hotK;
    M.bath.emissive.setRGB(1, 0.3 + 0.22 * hotK, 0.04 + 0.06 * hotK);
    for (const m of [M.bathTop, M.pool]) {
      m.emissiveIntensity = M.bath.emissiveIntensity;
      m.emissive.copy(M.bath.emissive);
    }
    M.slag.emissiveIntensity = M.slagTop.emissiveIntensity = 0.06 + 0.22 * ss(0.1, 0.5, foam);
    lanceG.visible = lanceAt(t) > 0.01;
    jet.scale.setScalar(0.4 + 0.6 * lanceAt(t));

    // the basket on the crane
    const bk = basketAt(t);
    basket.visible = bk.pos > 0.001;
    if (basket.visible) {
      const p = bk.pos;
      basket.position.set(BASKET_AWAY.x + (BASKET_OVER.x - BASKET_AWAY.x) * p, BASKET_OVER.y + (BASKET_AWAY.y - BASKET_OVER.y) * (1 - ss(0.25, 1, p)), BASKET_AWAY.z + (BASKET_OVER.z - BASKET_AWAY.z) * ss(0, 0.8, p));
      for (const h of halves) h.hg.rotation.x = h.s * 1.35 * bk.open;
    }

    // scrap: in the basket, falling, in the pile, melting from the electrodes outward and sinking as it goes
    const powered1 = t >= T.bore1[0];
    const powered2 = t >= T.bore2[0];
    loads.forEach((L, b) => {
      const win = b === 0 ? T.basket1 : T.basket2;
      const drop = b === 0 ? T.drop1 : T.drop2;
      const left = b === 0 ? scrap1At(t) : scrap2At(t);
      const melted = 1 - left / L.total;
      const before = t < win[0];
      let n = 0;
      if (!before && left > 0.01) {
        const powered = b === 0 ? powered1 : powered2;
        const collapse = 0.6 * ss(0, 1, melted);
        for (const p of L.pieces) {
          if (p.rank < melted) continue;
          // the arc bores a hole round each electrode on the way down
          const fallen = t >= drop[0];
          let y = p.y - collapse * (p.y - L.y0);
          if (fallen && powered && p.d < 0.85 && y > tipY - 0.2) continue;
          let pos;
          const fallK = ss(drop[0] + p.delay * 0.35, drop[0] + p.delay * 0.35 + 0.25, t);
          const seat = new V3(basket.position.x + p.seat.x, basket.position.y + p.seat.y, basket.position.z + p.seat.z);
          if (!fallen || fallK <= 0) {
            if (!basket.visible) continue;
            pos = seat;
          } else {
            y = Math.max(y, level + 0.5 * p.s[1]);
            const home = new V3(p.x, y, p.z);
            pos = fallK >= 1 ? home : seat.lerp(home, fallK * fallK);
          }
          mtx.compose(pos, p.q, new V3(...p.s));
          L.mesh.setMatrixAt(n, mtx);
          // glowing from below once the arcs are on: the pieces nearest the bath and the electrodes
          const g = fallen && powered ? Math.max(0, 1 - (y - level) / 1.4) * pk * (0.5 + 0.5 * Math.max(0, 1 - p.d / 2.5)) : 0;
          col.copy(p.col).lerp(HOT, Math.min(0.75, g * g * 1.2));
          L.mesh.setColorAt(n, col);
          n++;
        }
      }
      L.mesh.count = n;
      L.mesh.instanceMatrix.needsUpdate = true;
      if (L.mesh.instanceColor) L.mesh.instanceColor.needsUpdate = true;
    });

    // the tap: stream from the taphole down into the ladle, the ladle filling
    const tapped = tappedAt(t);
    const ladleLv = LADLE.wall + 0.05 + (tapped / F.rho / (Math.PI * (LADLE.rIn - 0.08) ** 2));
    ladleSteel.visible = tapped > 0.3 && t >= T.pour[0];
    ladleSteel.position.y = ladleLv;
    const lsc = (LADLE.rIn - 0.1 + (LADLE.rTop - LADLE.rIn) * (ladleLv / LADLE.h)) / (LADLE.rIn - 0.05);
    ladleSteel.scale.setScalar(Math.min(1.15, Math.max(0.85, lsc)));
    const sk = streamAt(t);
    stream.visible = sk > 0.01;
    if (stream.visible) {
      const a = toWorld(TAPHOLE);
      const yB = ladle.position.y + ladleLv;
      const fl = 0.85 + 0.15 * Math.sin(flick * 29);
      stream.scale.set(0.17 * sk * fl, a.y - yB, 0.17 * sk * fl);
      stream.position.set(a.x, (a.y + yB) / 2, a.z);
    }

    // the flexible cables: a sagging catenary from the house wall to the back end of each arm
    elec.forEach((E, j) => {
      const A = CABLE_OUT[j];
      const B = sw.localToWorld(new V3(MASTS_X[E.mast], armY + lift.position.y, MAST_Z - 0.4));
      const pts = [];
      for (let k = 0; k <= 16; k++) {
        const u = k / 16;
        const p = A.clone().lerp(B, u);
        p.y -= 2.0 * Math.sin(Math.PI * u) + 0.25 * j * Math.sin(Math.PI * u);
        pts.push(p);
      }
      cableMids[j] = pts[8].clone();
      cables[j].geometry.dispose();
      cables[j].geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 32, 0.11, 8, false);
    });

    Object.assign(out, {tilt, tipY, level, foam, P, tapped, ladleLv, armY, lvW});
  };
  update();
  // the world point of a spot in the furnace frame, for labels and cameras
  const world = (x, y, z) => toWorld(new V3(x, y, z));
  const worldSw = (x, y, z) => sw.localToWorld(new V3(x, y, z));
  return {root, update, M, all, out, world, worldSw, cableMid: (j) => cableMids[j].clone(), basket, ladle, parts: {tiltO, fr, sw, lift, roof}, elec, CLIP};
}

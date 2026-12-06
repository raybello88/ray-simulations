// The V6, built from code in millimetres as an open study model after the VR30DDTT: a gloss-black block of 60° V
// bulkheads, glass cylinder liners with the charge inside, polished pistons, black rods on a split-pin crank, four
// valves per cylinder under two camshafts per bank, coil-on-plug ignition, and the air system: two air filters, two
// turbochargers low on the sides (compressor and turbine wheels on one shaft, a wastegate flap), the charge pipes up to
// the throttle and a plenum with its intercooler on top, runners down to the ports, the exhaust manifolds into the
// turbines and the downpipes. Air and exhaust are drawn moving in see-through ducts at the slowed speed of the page.
// update(th, ops) poses everything for crank angle th (degrees) and the air state.
import * as THREE from 'three';
import {BANK, chargeOf, CYL, E, FIRE, liftEx, liftIn, piston, pinXY, psi, PIN_PHASE, pressure, VALVE} from './kin.js';

const V3 = THREE.Vector3;
const D2R = Math.PI / 180;
const DECK = E.deck;
const CAM_D = DECK + 104; // camshaft centres along the bank axis
const CAM_W = 24; // and across it
export const TURBO = {x: 205, y: 10, zc: -105, zt: -200}; // per bank, x mirrored: compressor and turbine centres
export const PLEN = {y0: 300, y1: 356, x: 70, z0: -175, z1: 205};
export const THR_Z = 236;

const bankW = (bank, w, d) => {
  const B = BANK[bank];
  return [d * B.b[0] + w * B.p[0], d * B.b[1] + w * B.p[1]];
};
function helixGeo(r, wire, turns, len, seg = 160) {
  const pts = [];
  for (let i = 0; i <= seg; i++) {
    const u = i / seg;
    const a = u * turns * Math.PI * 2;
    pts.push(new V3(Math.cos(a) * r, u * len, Math.sin(a) * r));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, wire, 6, false);
}
function webGeo(thick) {
  const sh = new THREE.Shape();
  const R = 64;
  sh.moveTo(-R * Math.sin(1.05), -R * Math.cos(1.05));
  sh.absarc(0, 0, R, -Math.PI / 2 - 1.05, -Math.PI / 2 + 1.05, false);
  sh.lineTo(26, 8);
  sh.absarc(0, E.r, 27, 0, Math.PI, false);
  sh.lineTo(-26, 8);
  sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, {depth: thick, bevelEnabled: true, bevelThickness: 2, bevelSize: 2, bevelSegments: 2, curveSegments: 24});
  g.translate(0, 0, -thick / 2);
  return g;
}
function bulkheadGeo(thick) {
  const sh = new THREE.Shape();
  const W = 50;
  const pts = [[-92, -70], [92, -70], bankW('L', W + 18, 40), bankW('L', W, DECK - 12), bankW('L', -W, DECK - 12), [0, 120], bankW('R', -W, DECK - 12), bankW('R', W, DECK - 12), bankW('R', W + 18, 40)];
  pts.forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y)));
  sh.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, 40, 0, Math.PI * 2, true);
  sh.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(sh, {depth: thick, bevelEnabled: true, bevelThickness: 2, bevelSize: 2, bevelSegments: 2, curveSegments: 24});
  g.translate(0, 0, -thick / 2);
  return g;
}
// a turbo wheel: a hub and n twisted blades around the z axis
function wheelGeo(n, R, len, twist) {
  const geos = [];
  const hub = new THREE.CylinderGeometry(R * 0.28, R * 0.42, len, 24);
  hub.rotateX(Math.PI / 2);
  geos.push(hub);
  for (let i = 0; i < n; i++) {
    const b = new THREE.BoxGeometry(1.6, R * 0.7, len, 1, 1, 6);
    const p = b.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const z = p.getZ(k) / len; // -0.5..0.5
      const a = z * twist;
      const x = p.getX(k);
      const y = p.getY(k) + R * 0.62;
      const yy = y * (1 - 0.25 * (z + 0.5)); // tapers toward the nose
      p.setXYZ(k, x * Math.cos(a) - yy * Math.sin(a), x * Math.sin(a) + yy * Math.cos(a), p.getZ(k));
    }
    b.rotateZ((i / n) * Math.PI * 2);
    geos.push(b);
  }
  return mergeGeos(geos);
}
function mergeGeos(geos) {
  let n = 0;
  for (const g of geos) n += (g.index ? g.index.count : g.attributes.position.count);
  const pos = [];
  const nor = [];
  for (const g0 of geos) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    g.computeVertexNormals();
    pos.push(...g.attributes.position.array);
    nor.push(...g.attributes.normal.array);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  void n;
  return out;
}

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
    float band = smoothstep(0.0, 0.1, ph) * (1.0 - smoothstep(0.1, 0.65, ph));
    c *= 0.78 + 0.34 * band;
    float a = uK * (0.42 + 0.3 * (1.0 - vRim) + 0.25 * band);
    gl_FragColor = vec4(min(c, vec3(0.98)), a);
  }`;

export function buildEngine(opts = {}) {
  const root = new THREE.Group();
  const M = {
    black: new THREE.MeshPhysicalMaterial({color: '#141518', roughness: 0.3, metalness: 0.2, clearcoat: 0.7, clearcoatRoughness: 0.18}),
    blackMatte: new THREE.MeshPhysicalMaterial({color: '#1b1c1f', roughness: 0.55, metalness: 0.15, clearcoat: 0.25}),
    steel: new THREE.MeshStandardMaterial({color: '#cfd2d6', roughness: 0.22, metalness: 1}),
    alu: new THREE.MeshStandardMaterial({color: '#d9dbdf', roughness: 0.3, metalness: 0.85}),
    bronze: new THREE.MeshStandardMaterial({color: '#b98a55', roughness: 0.3, metalness: 0.9}),
    ceramic: new THREE.MeshPhysicalMaterial({color: '#f3f0ea', roughness: 0.35, metalness: 0, clearcoat: 0.6}),
    hot: new THREE.MeshStandardMaterial({color: '#6e6a66', roughness: 0.45, metalness: 0.8}),
    glass: new THREE.MeshPhysicalMaterial({color: '#ffffff', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.6}),
    duct: new THREE.MeshPhysicalMaterial({color: '#e8ebef', roughness: 0.12, metalness: 0, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.4}),
    exh: new THREE.MeshPhysicalMaterial({color: '#8b8580', roughness: 0.2, metalness: 0.2, transparent: true, opacity: 0.24, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.2}),
    housing: new THREE.MeshPhysicalMaterial({color: '#d9dbdf', roughness: 0.15, metalness: 0.3, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.4}),
    turbine: new THREE.MeshStandardMaterial({color: '#5a5450', roughness: 0.4, metalness: 0.85, emissive: '#ff4a10', emissiveIntensity: 0}),
    fins: new THREE.MeshStandardMaterial({color: '#b9bec4', roughness: 0.35, metalness: 0.8}),
    filter: new THREE.MeshStandardMaterial({color: '#c8412a', roughness: 0.7, metalness: 0}),
  };
  const add = (parent, geo, mat, cast = true) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = cast;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const SEE = [M.duct, M.exh, M.housing];

  // ------------------------------------------------------------ block: bulkheads, rails, pan
  const block = new THREE.Group();
  root.add(block);
  const bh = bulkheadGeo(16);
  const JZ = [174, 58, -58, -174];
  for (const z of JZ) add(block, bh, M.black).position.z = z;
  for (const bank of ['L', 'R']) {
    const B = BANK[bank];
    for (const w of [-54, 54]) {
      const r = add(block, new THREE.BoxGeometry(14, 16, 370), M.black);
      const [x, y] = bankW(bank, w, DECK - 18);
      r.position.set(x, y, 0);
      r.rotation.z = Math.atan2(B.b[1], B.b[0]) - Math.PI / 2;
    }
  }
  const pan = add(block, new THREE.BoxGeometry(190, 40, 370), M.blackMatte);
  pan.position.set(0, -92, 0);
  add(block, new THREE.BoxGeometry(200, 12, 380), M.black).position.set(0, -68, 0);

  // ------------------------------------------------------------ cylinders: liner, head, four valves, plug and coil
  const cyl = CYL.map((cy) => {
    const B = BANK[cy.bank];
    const g = new THREE.Group();
    g.position.z = cy.z;
    g.rotation.z = Math.atan2(B.b[1], B.b[0]) - Math.PI / 2;
    root.add(g);
    const out = cy.bank === 'L' ? 1 : -1;
    const liner = add(g, new THREE.CylinderGeometry(E.bore / 2 + 3, E.bore / 2 + 3, 104, 48, 1, true), M.glass, false);
    liner.position.y = DECK - 52;
    liner.renderOrder = 3;
    for (const y of [DECK - 104, DECK]) {
      const ring = add(g, new THREE.TorusGeometry(E.bore / 2 + 4, 3, 10, 48), M.black);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = y;
    }
    const head = new THREE.Group();
    g.add(head);
    const flange = add(head, new THREE.TorusGeometry(54, 8, 14, 56), M.black);
    flange.rotation.x = Math.PI / 2;
    flange.position.y = DECK + 5;
    add(head, new THREE.CylinderGeometry(50, 54, 12, 56), M.black).position.y = DECK + 12;
    // pent-roof: two intake valves on the valley side, two exhaust outboard
    const charge = new THREE.Mesh(new THREE.CylinderGeometry(E.bore / 2 - 1, E.bore / 2 - 1, 1, 40), new THREE.MeshBasicMaterial({color: '#4a90e2', transparent: true, opacity: 0.35, depthWrite: false}));
    charge.renderOrder = 2;
    g.add(charge);
    const valves = [];
    for (const kind of ['in', 'ex'])
      for (const dz of [-15, 15]) {
        const x = (kind === 'in' ? -out : out) * 20;
        const vg = new THREE.Group();
        head.add(vg);
        vg.position.set(x, 0, dz);
        add(vg, new THREE.CylinderGeometry(2.8, 2.8, 86, 10), M.steel).position.y = DECK + 37;
        add(vg, new THREE.CylinderGeometry(kind === 'in' ? 14 : 12, 5, 5, 24), M.steel).position.y = DECK - 2;
        add(vg, new THREE.CylinderGeometry(12, 12, 12, 24), M.black).position.y = DECK + 80; // bucket tappet
        const spring = new THREE.Group();
        head.add(spring);
        spring.position.set(x, DECK + 26, dz);
        add(spring, helixGeo(9.5, 1.7, 7, 48), M.steel);
        valves.push({kind, vg, spring});
      }
    // plug down the middle, the coil on top of it
    const plug = new THREE.Group();
    head.add(plug);
    add(plug, new THREE.CylinderGeometry(5, 5, 60, 16), M.ceramic).position.y = DECK + 40;
    add(plug, new THREE.CylinderGeometry(11, 9, 50, 20), M.black).position.y = DECK + 112;
    return {cy, g, out, charge, valves, liner, head};
  });

  // camshafts: two per bank (intake on the valley side), a lobe over every valve, a sprocket at the front
  const cams = [];
  for (const bank of ['L', 'R']) {
    const B = BANK[bank];
    const out = bank === 'L' ? 1 : -1;
    for (const kind of ['in', 'ex']) {
      const w = (kind === 'in' ? -out : out) * CAM_W;
      const g = new THREE.Group();
      const [x, y] = bankW(bank, w * out, CAM_D);
      g.position.set(x, y, 0);
      g.rotation.z = Math.atan2(B.b[1], B.b[0]) - Math.PI / 2;
      root.add(g);
      const shaft = new THREE.Group();
      g.add(shaft);
      add(shaft, new THREE.CylinderGeometry(8, 8, 380, 20), M.black).rotation.x = Math.PI / 2;
      const spr = add(shaft, new THREE.CylinderGeometry(40, 40, 8, 40), M.black);
      spr.rotation.x = Math.PI / 2;
      spr.position.z = 205;
      for (const c of cyl.filter((c) => c.cy.bank === bank)) {
        const peak = FIRE[c.cy.c] + (kind === 'in' ? (VALVE.in[0] + VALVE.in[1]) / 2 : (VALVE.ex[0] + VALVE.ex[1]) / 2);
        for (const dz of [-15, 15]) {
          const lg = new THREE.Group();
          lg.position.z = c.cy.z + dz;
          lg.rotation.z = (peak / 2) * D2R;
          shaft.add(lg);
          const sh = new THREE.Shape();
          sh.absellipse(0, -4, 14, 18, 0, Math.PI * 2, false, 0);
          const lobe = add(lg, new THREE.ExtrudeGeometry(sh, {depth: 10, bevelEnabled: true, bevelSize: 1, bevelThickness: 1, bevelSegments: 1, curveSegments: 20}), M.black);
          lobe.position.z = -5;
        }
      }
      cams.push({bank, kind, g, shaft});
    }
  }

  // ------------------------------------------------------------ crankshaft: a pin per cylinder
  const crank = new THREE.Group();
  root.add(crank);
  const webG = webGeo(14);
  const webs = [];
  CYL.forEach((cy, i) => {
    const pairZ = E.pairZ[cy.pair];
    const side = cy.z > pairZ ? 1 : -1;
    const w = add(crank, webG, M.black);
    w.position.z = pairZ + side * 30;
    webs.push({w, i});
  });
  for (const z of JZ) {
    const j = add(crank, new THREE.CylinderGeometry(28, 28, 30, 32), M.steel);
    j.rotation.x = Math.PI / 2;
    j.position.z = z;
  }
  const pins = CYL.map((cy) => {
    const m = add(root, new THREE.CylinderGeometry(22, 22, 26, 28), M.steel);
    m.rotation.x = Math.PI / 2;
    m.position.z = cy.z;
    return m;
  });
  // the flying web between the two split pins of a pair
  const flys = E.pairZ.map((z) => {
    const m = add(root, new THREE.BoxGeometry(30, 30, 6), M.black);
    m.position.z = z;
    return m;
  });

  // ------------------------------------------------------------ pistons and rods
  const pistonGeo = new THREE.CylinderGeometry(E.bore / 2 - 1.5, E.bore / 2 - 1.5, 52, 48);
  const ringGeo = new THREE.TorusGeometry(E.bore / 2 - 1.2, 1.4, 8, 48);
  const pist = CYL.map((cy, i) => {
    const g = new THREE.Group();
    cyl[i].g.add(g);
    add(g, pistonGeo, M.alu).position.y = E.comp - 26;
    for (let k = 0; k < 3; k++) {
      const r = add(g, ringGeo, M.blackMatte);
      r.rotation.x = Math.PI / 2;
      r.position.y = E.comp - 7 - k * 6;
    }
    const pinM = add(g, new THREE.CylinderGeometry(10, 10, E.bore - 10, 16), M.steel);
    pinM.rotation.x = Math.PI / 2;
    const rod = new THREE.Group();
    root.add(rod);
    const beam = add(rod, new THREE.BoxGeometry(16, 1, 11), M.black);
    const big = add(rod, new THREE.CylinderGeometry(29, 29, 18, 32), M.black);
    big.rotation.x = Math.PI / 2;
    const small = add(rod, new THREE.CylinderGeometry(15, 15, 18, 24), M.black);
    small.rotation.x = Math.PI / 2;
    return {g, rod, beam, big, small};
  });

  // ------------------------------------------------------------ front pulley, rear flywheel
  const pulley = new THREE.Group();
  pulley.position.z = 214;
  root.add(pulley);
  add(pulley, new THREE.CylinderGeometry(76, 76, 30, 64), M.black).rotation.x = Math.PI / 2;
  add(pulley, new THREE.TorusGeometry(76, 3.5, 8, 64), M.blackMatte);
  for (let k = 0; k < 6; k++) {
    const b = add(pulley, new THREE.CylinderGeometry(5, 5, 6, 12), M.steel);
    const a = (k / 6) * Math.PI * 2;
    b.rotation.x = Math.PI / 2;
    b.position.set(Math.cos(a) * 46, Math.sin(a) * 46, 16);
  }
  const flywheel = new THREE.Group();
  flywheel.position.z = -214;
  root.add(flywheel);
  add(flywheel, new THREE.CylinderGeometry(140, 140, 20, 72), M.black).rotation.x = Math.PI / 2;
  for (let k = 0; k < 8; k++) {
    const b = add(flywheel, new THREE.CylinderGeometry(7, 7, 4, 12), M.steel);
    const a = (k / 8) * Math.PI * 2;
    b.rotation.x = Math.PI / 2;
    b.position.set(Math.cos(a) * 100, Math.sin(a) * 100, -11);
  }

  // ------------------------------------------------------------ flow tubes: a see-through duct with the gas moving in it
  const flows = {};
  const clipMats = [];
  const CLIP = new THREE.Plane(new V3(0, 0, -1), 0);
  const duct = (key, pts, r, mat, c0, c1, per = 40) => {
    const cv = new THREE.CatmullRomCurve3(pts.map((p) => new V3(...p)), false, 'centripetal');
    const wall = add(root, new THREE.TubeGeometry(cv, 80, r, 20, false), mat, false);
    wall.renderOrder = 4;
    const u = {uC0: {value: new THREE.Color(c0)}, uC1: {value: new THREE.Color(c1)}, uK: {value: 0}, uPhase: {value: 0}, uLen: {value: cv.getLength()}, uPer: {value: per}};
    const fm = new THREE.ShaderMaterial({vertexShader: FLOW_VERT, fragmentShader: FLOW_FRAG, uniforms: u, transparent: true, depthWrite: false, clipping: true});
    clipMats.push(fm);
    const core = new THREE.Mesh(new THREE.TubeGeometry(cv, 80, r * 0.78, 14, false), fm);
    core.renderOrder = 3;
    root.add(core);
    const f = {u, area: Math.PI * (r * 0.78 * 1e-3) ** 2, ph: 0, cv};
    (flows[key] = flows[key] || []).push(f);
    return f;
  };
  const AIR = '#5b9bd5';
  const HOTAIR = '#e0a43a';
  const COOL = '#4a8ad8';
  const EXH = '#e3562a';
  const EXH2 = '#a0705a';
  // two filters at the front, intake ducts back along the block to each compressor
  const filters = [];
  for (const s of [-1, 1]) {
    const fg = new THREE.Group();
    fg.position.set(s * 240, 10, 250);
    root.add(fg);
    const cone = add(fg, new THREE.CylinderGeometry(30, 38, 70, 32, 1), M.filter);
    cone.rotation.x = Math.PI / 2;
    for (let k = 0; k < 9; k++) {
      const pl = add(fg, new THREE.TorusGeometry(35 - k * 0.9, 1.3, 6, 40), M.blackMatte);
      pl.position.z = -30 + k * 7.5;
    }
    filters.push(fg);
    duct('intake', [[s * 240, 10, 215], [s * 225, 10, 150], [s * TURBO.x, TURBO.y, 60], [s * TURBO.x, TURBO.y, -55]], 26, M.duct, AIR, AIR);
    // compressor outlet: up the side, forward, over to the throttle
    duct('charge', [[s * (TURBO.x - 40), TURBO.y + 40, TURBO.zc], [s * 228, 120, -30], [s * 215, 210, 150], [s * 110, 330, 250], [s * 30, 330, THR_Z + 26]], 22, M.duct, HOTAIR, HOTAIR);
    // exhaust: three runners from the outboard ports into a log, the log into the turbine, the downpipe away
    const bank = s > 0 ? 'L' : 'R';
    const logPts = [];
    for (const c of cyl.filter((c) => c.cy.bank === bank)) {
      const p0 = bankW(bank, 40, DECK + 16);
      const p1 = bankW(bank, 92, DECK - 4);
      const p2 = bankW(bank, 116, DECK - 70);
      const f = duct('exRun', [[p0[0], p0[1], c.cy.z], [p1[0], p1[1], c.cy.z], [p2[0], p2[1], c.cy.z - 10]], 15, M.exh, EXH, EXH);
      f.cyl = c.cy.c;
      logPts.push([p2[0], p2[1], c.cy.z - 10]);
    }
    const lp = logPts[0];
    duct('log', [[lp[0], lp[1] - 4, logPts[0][2] + 20], [lp[0] + s * 4, lp[1] - 8, 0], [lp[0] + s * 10, lp[1] - 14, -120], [s * TURBO.x, TURBO.y + 34, TURBO.zt + 30]], 21, M.exh, EXH, EXH);
    duct('down', [[s * TURBO.x, TURBO.y, TURBO.zt - 30], [s * (TURBO.x - 10), TURBO.y - 40, -280], [s * 170, -110, -360], [s * 150, -130, -430]], 27, M.exh, EXH2, '#8c8682');
    // runners from the plenum down to the intake ports
    for (const c of cyl.filter((c) => c.cy.bank === bank)) {
      const p = bankW(bank, -44, DECK + 18);
      const f = duct('inRun', [[s * 30, PLEN.y0 + 6, c.cy.z], [s * 46, PLEN.y0 - 30, c.cy.z], [p[0], p[1], c.cy.z]], 15, M.duct, COOL, COOL, 25);
      f.cyl = c.cy.c;
    }
  }

  // ------------------------------------------------------------ the turbos
  const turbos = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * TURBO.x, TURBO.y, 0);
    root.add(g);
    // compressor: a volute around the wheel, the inlet facing forward
    const cv = add(g, new THREE.TorusGeometry(42, 20, 16, 48), M.housing, false);
    cv.position.z = TURBO.zc;
    add(g, new THREE.CylinderGeometry(27, 27, 46, 32, 1, true), M.housing, false).rotation.x = Math.PI / 2;
    g.children[g.children.length - 1].position.z = TURBO.zc + 30;
    const comp = add(g, wheelGeo(10, 30, 30, 0.9), M.alu);
    comp.position.z = TURBO.zc + 4;
    // centre housing with the bearings and the shaft
    const chra = add(g, new THREE.CylinderGeometry(24, 24, 44, 28), M.black);
    chra.rotation.x = Math.PI / 2;
    chra.position.z = (TURBO.zc + TURBO.zt) / 2;
    const shaft = add(g, new THREE.CylinderGeometry(5, 5, TURBO.zc - TURBO.zt + 10, 12), M.steel);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = (TURBO.zc + TURBO.zt) / 2;
    // turbine: a hot volute, its wheel, the outlet with the wastegate flap
    const tv = add(g, new THREE.TorusGeometry(40, 22, 16, 48), M.housing, false);
    tv.position.z = TURBO.zt;
    const turb = add(g, wheelGeo(9, 28, 26, -0.8), M.turbine);
    turb.position.z = TURBO.zt - 2;
    const wgp = new THREE.Group();
    wgp.position.set(-s * 18, 22, TURBO.zt - 26);
    g.add(wgp);
    const flap = add(wgp, new THREE.CylinderGeometry(11, 11, 3, 20), M.hot);
    flap.position.set(0, 0, -6);
    flap.rotation.x = Math.PI / 2;
    const act = add(g, new THREE.CylinderGeometry(15, 15, 26, 20), M.hot);
    act.position.set(-s * 6, 64, TURBO.zt + 20);
    return {g, comp, turb, wgp, s};
  });

  // ------------------------------------------------------------ throttle, plenum with its intercooler
  const thr = new THREE.Group();
  thr.position.set(0, 330, THR_Z);
  root.add(thr);
  const tb = add(thr, new THREE.CylinderGeometry(36, 36, 40, 32, 1, true), M.alu);
  tb.rotation.x = Math.PI / 2;
  tb.material = M.housing;
  const butterfly = add(thr, new THREE.CylinderGeometry(33, 33, 2.5, 32), M.steel);
  const plenumG = new THREE.Group();
  root.add(plenumG);
  const pw = PLEN.x * 2;
  const pl = add(plenumG, new THREE.BoxGeometry(pw, PLEN.y1 - PLEN.y0, PLEN.z1 - PLEN.z0), M.duct, false);
  pl.position.set(0, (PLEN.y0 + PLEN.y1) / 2, (PLEN.z0 + PLEN.z1) / 2);
  pl.renderOrder = 4;
  const plU = {uC0: {value: new THREE.Color(HOTAIR)}, uC1: {value: new THREE.Color(COOL)}, uK: {value: 0}, uPhase: {value: 0}, uLen: {value: 380}, uPer: {value: 40}};
  // the charge inside the plenum, hot at the throttle end and cooled through the core
  const plGeo = new THREE.BoxGeometry(pw - 8, PLEN.y1 - PLEN.y0 - 8, PLEN.z1 - PLEN.z0 - 8, 1, 1, 8);
  {
    const p = plGeo.attributes.position;
    const uv = plGeo.attributes.uv;
    for (let k = 0; k < p.count; k++) uv.setX(k, 1 - (p.getZ(k) / (PLEN.z1 - PLEN.z0 - 8) + 0.5));
  }
  const plM = new THREE.ShaderMaterial({vertexShader: FLOW_VERT, fragmentShader: FLOW_FRAG, uniforms: plU, transparent: true, depthWrite: false, clipping: true});
  clipMats.push(plM);
  const plC = new THREE.Mesh(plGeo, plM);
  plC.position.copy(pl.position);
  plC.renderOrder = 3;
  root.add(plC);
  flows.plenum = [{u: plU, area: 0.11 * 0.05, ph: 0}];
  // the intercooler core: fins across the plenum, coolant pipes out the side
  const core = new THREE.Group();
  core.position.set(0, (PLEN.y0 + PLEN.y1) / 2, 60);
  root.add(core);
  for (let k = 0; k < 22; k++) {
    const f = add(core, new THREE.BoxGeometry(pw - 14, PLEN.y1 - PLEN.y0 - 14, 1.2), M.fins, false);
    f.position.z = -60 + k * 6;
  }
  for (const zz of [-40, 40]) {
    const p = add(core, new THREE.CylinderGeometry(7, 7, 60, 16), M.bronze);
    p.rotation.z = Math.PI / 2;
    p.position.set(-PLEN.x - 26, 12, zz);
  }

  // ------------------------------------------------------------ cut, glass, update
  const CHARGE_COL = [new THREE.Color('#3f8de0'), new THREE.Color('#5d6670'), new THREE.Color('#ff6a1f'), new THREE.Color('#8b8f95')];
  const tmp = new V3();
  let cap = null;
  const helpers = [];
  if (opts.caps) {
    const inc = THREE.IncrementWrapStencilOp;
    const dec = THREE.DecrementWrapStencilOp;
    const count = (side, op) =>
      new THREE.MeshBasicMaterial({side, colorWrite: false, depthWrite: false, depthTest: false, stencilWrite: true, stencilFunc: THREE.AlwaysStencilFunc, stencilFail: op, stencilZFail: op, stencilZPass: op, clippingPlanes: [CLIP]});
    helpers.push(count(THREE.BackSide, inc), count(THREE.FrontSide, dec));
    const solid = new Set([M.black, M.blackMatte, M.steel, M.alu, M.bronze, M.ceramic]);
    const parts = [];
    root.traverse((m) => m.isMesh && solid.has(m.material) && m.geometry.type !== 'TubeGeometry' && parts.push(m));
    for (const m of parts)
      for (const mat of helpers) {
        const h = new THREE.Mesh(m.geometry, mat);
        h.renderOrder = 1;
        m.add(h);
      }
    const rep = THREE.ReplaceStencilOp;
    cap = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4, 2.4),
      new THREE.MeshStandardMaterial({color: opts.caps, roughness: 0.55, metalness: 0, side: THREE.DoubleSide, stencilWrite: true, stencilRef: 0, stencilFunc: THREE.NotEqualStencilFunc, stencilFail: rep, stencilZFail: rep, stencilZPass: rep}),
    );
    cap.renderOrder = 1.1;
    cap.onAfterRender = (r) => r.clearStencil();
    for (const mat of [...helpers, cap.material]) mat.visible = false;
  }
  const C0 = new V3(0, 0.1, 0);
  const placeCap = () => {
    if (!cap) return;
    cap.position.copy(C0).addScaledVector(CLIP.normal, -CLIP.distanceToPoint(C0));
    cap.quaternion.setFromUnitVectors(new V3(0, 0, 1), tmp.copy(CLIP.normal).negate());
  };
  const allMats = () => [...Object.values(M), ...cyl.map((c) => c.charge.material), ...clipMats];
  let cutNow = '';
  const setCut = (mode, zWorld = 0) => {
    CLIP.constant = zWorld;
    placeCap();
    if (mode === cutNow) return;
    cutNow = mode;
    for (const m of allMats()) {
      m.clippingPlanes = mode === 'section' ? [CLIP] : null;
      m.needsUpdate = true;
    }
    if (cap) for (const mat of [...helpers, cap.material]) mat.visible = mode === 'section';
    const solid = mode === 'solid';
    M.glass.color.set(solid ? '#2b2d31' : '#ffffff');
    M.glass.opacity = solid ? 0.94 : 0.16;
    M.glass.depthWrite = solid;
    M.duct.color.set(solid ? '#c9ccd1' : '#e8ebef');
    M.duct.opacity = solid ? 0.95 : 0.2;
    M.exh.color.set(solid ? '#5c5753' : '#8b8580');
    M.exh.opacity = solid ? 0.97 : 0.24;
    M.housing.opacity = solid ? 0.96 : 0.28;
    M.housing.depthWrite = M.duct.depthWrite = M.exh.depthWrite = solid;
  };

  /** ops: dt (s, already slowed), turbo (wheel angle, rad), air (airReadout), slow (page slow-motion factor) */
  const update = (th, ops = {}) => {
    const cAng = -th * D2R;
    webs.forEach(({w, i}) => (w.rotation.z = -(th + PIN_PHASE[i]) * D2R));
    CYL.forEach((cy, i) => {
      const [x, y] = pinXY(i, th);
      pins[i].position.set(x, y, cy.z);
    });
    E.pairZ.forEach((z, p) => {
      const a = pinXY(2 * p, th);
      const b = pinXY(2 * p + 1, th);
      flys[p].position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z);
      flys[p].rotation.z = Math.atan2(b[1] - a[1], b[0] - a[0]);
      flys[p].scale.x = Math.max(0.3, Math.hypot(b[0] - a[0], b[1] - a[1]) / 30);
    });
    const air = ops.air;
    const mapBar = air ? air.map / 1e5 : 1;
    CYL.forEach((cy, i) => {
      const {s, P, pin} = piston(i, th);
      const pp = pist[i];
      pp.g.position.y = s;
      const a = new V3(P[0], P[1], cy.z);
      const b = new V3(pin[0], pin[1], cy.z);
      tmp.subVectors(b, a);
      const len = tmp.length();
      pp.rod.position.copy(a).add(b).multiplyScalar(0.5);
      pp.rod.rotation.set(0, 0, Math.atan2(tmp.y, tmp.x) - Math.PI / 2);
      pp.beam.scale.y = len - 26;
      pp.big.position.y = -len / 2;
      pp.small.position.y = len / 2;
      const ps = psi(cy.c, th);
      const crown = s + E.comp;
      const col = cyl[i];
      col.charge.position.y = (crown + DECK) / 2;
      col.charge.scale.y = Math.max(1, DECK - crown);
      const key = chargeOf(ps);
      col.charge.material.color.copy(CHARGE_COL[key]);
      const glow = key === 2 ? Math.min(1, pressure(ps, mapBar) / 60) : 0;
      col.charge.material.opacity = key === 2 ? 0.35 + 0.5 * glow : key === 0 ? 0.3 + 0.15 * Math.min(1, mapBar / 1.8) : 0.22;
      for (const v of col.valves) {
        const L = (v.kind === 'in' ? liftIn(ps) : liftEx(ps)) * VALVE.lift;
        v.vg.position.y = -L;
        v.spring.scale.y = (48 - L) / 48;
      }
    });
    for (const c of cams) c.shaft.rotation.z = cAng / 2;
    pulley.rotation.z = cAng;
    flywheel.rotation.z = cAng;

    if (!air) return;
    const dt = ops.dt || 0;
    const slow = ops.slow || 1;
    // the gas in every duct moves at its real speed times the page's slow motion
    const rhoA = 1.18;
    const qPer = air.mdot / 2; // kg/s per bank
    const vol = (q, rho, area) => q / rho / area; // m/s
    const run = (key, v, vis, filt) => {
      for (const f of flows[key]) {
        if (filt && !filt(f)) continue;
        f.ph += (v * 1000 * dt * slow) / f.u.uPer.value;
        f.u.uPhase.value = f.ph % 1000;
        f.u.uK.value = vis;
      }
    };
    const vIn = (f) => vol(qPer, rhoA, f.area);
    run('intake', vIn(flows.intake[0]), 0.85);
    run('charge', vol(qPer, air.rho * 0.95, flows.charge[0].area), 0.9);
    run('plenum', vol(air.mdot, air.rho, flows.plenum[0].area), 0.55);
    const rhoE = 0.45;
    run('log', vol(qPer * 1.07, rhoE, flows.log[0].area), 0.85);
    run('down', vol(qPer * 1.07, rhoE * 0.8, flows.down[0].area), 0.75);
    for (const f of flows.inRun) {
      const ps = psi(f.cyl, th);
      const k = liftIn(ps);
      f.ph += (vol(air.mdot / 6, air.rho, f.area) * 3 * k * 1000 * dt * slow) / f.u.uPer.value;
      f.u.uPhase.value = f.ph % 1000;
      f.u.uK.value = 0.25 + 0.7 * k;
    }
    for (const f of flows.exRun) {
      const ps = psi(f.cyl, th);
      const k = liftEx(ps);
      f.ph += (vol(qPer / 3, rhoE, f.area) * 3 * k * 1000 * dt * slow) / f.u.uPer.value;
      f.u.uPhase.value = f.ph % 1000;
      f.u.uK.value = 0.2 + 0.75 * k;
    }
    // turbos spin (slowed far more than the crank: their real speed is a blur), the wastegate opens, the turbine glows
    for (const t of turbos) {
      t.comp.rotation.z = -t.s * ops.turbo;
      t.turb.rotation.z = -t.s * ops.turbo;
      t.wgp.rotation.x = -air.wg * 0.9;
    }
    M.turbine.emissiveIntensity = 0.15 + 0.6 * Math.min(1, air.mdot / 0.3);
    butterfly.rotation.x = Math.PI / 2 - air.thr * (Math.PI / 2) * 0.95;
  };
  root.scale.setScalar(0.001);
  const W = (x, y, z) => new V3(x * 0.001, y * 0.001, z * 0.001);
  const cw = (n, w, d) => {
    const cy = CYL[n - 1];
    const [x, y] = bankW(cy.bank, w, d);
    return W(x, y, cy.z);
  };
  const anchors = () => ({
    piston: cw(1, -E.bore / 2, 150),
    rod: cw(1, 0, 70),
    crank: W(0, -40, 150),
    cams: (() => {
      const [x, y] = bankW('L', CAM_W, CAM_D);
      return W(x, y + 10, 60);
    })(),
    valves: cw(1, 20, DECK + 40),
    plug: cw(1, 0, DECK + 130),
    chamber: cw(1, 0, DECK - 25),
    comp: W(TURBO.x, TURBO.y + 40, TURBO.zc),
    turbine: W(TURBO.x, TURBO.y + 40, TURBO.zt),
    wg: W(TURBO.x - 18, TURBO.y + 22, TURBO.zt - 30),
    ic: W(0, PLEN.y1, 60),
    throttle: W(0, 366, THR_Z),
    plenum: W(-PLEN.x, PLEN.y1, -120),
    exh: (() => {
      const [x, y] = bankW('L', 100, DECK - 30);
      return W(x, y, 0);
    })(),
    filter: W(240, 45, 255),
    flywheel: W(-100, 100, -214),
    pulley: W(0, 76, 230),
  });
  return {root, update, M, cyl, pist, cams, crank, pulley, flywheel, setCut, CLIP, cap, anchors, turbos};
}

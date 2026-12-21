// Map registry. Every map is symmetric-ish along Z: the blue team starts
// on the +Z end, the red team on the -Z end.
import * as THREE from 'three';
import { buildCity, buildAirbase, buildFoundry, car as buildVehicle, wreckMats } from './maps_big.js';
import { MapBuilder, CONT_H, CONT_W, CONT_L } from './mapkit.js';

// Extruded shapes are non-indexed; index them so they merge with the deco buffers.
const indexGeo = (g) => {
  if (!g.index) {
    const n = g.attributes.position.count, a = new Uint32Array(n);
    for (let i = 0; i < n; i++) a[i] = i;
    g.setIndex(new THREE.BufferAttribute(a, 1));
  }
  return g;
};
const barGeo = (a, b, r, seg = 6) => {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = new THREE.Vector3().subVectors(B, A), len = d.length();
  const g = new THREE.CylinderGeometry(r, r, len, seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
  return g;
};

const PALETTE = [0x8a3324, 0x2d4f7c, 0x3d6b3a, 0xb5651d, 0x6f7378, 0x2f6f6f, 0xa8862b, 0x5a2e4a];
const zr = (s, a, b) => [Math.min(s * a, s * b), Math.max(s * a, s * b)];
// side names facing the map centre (inner) and the team's base (outer)
const inner = (s) => (s > 0 ? 'n' : 's');
const outer = (s) => (s > 0 ? 's' : 'n');

// ------------------------------------------------------------------ DRY DOCK
function buildDock(k) {
  // painted lane markings
  const addLine = (x, z, w, d, rz = 0) => {
    const g = new THREE.PlaneGeometry(w, d);
    if (rz) g.rotateZ(rz);
    g.rotateX(-Math.PI / 2);
    g.translate(x, 0.012, z);
    k.deco(g, 'line');
  };
  for (const sx of [-1, 1]) { addLine(sx * 10.2, 0, 0.18, 62); addLine(sx * 13.9, 0, 0.18, 62); }
  for (const sz of [-1, 1]) {
    addLine(0, sz * 31.5, 58, 0.25);
    for (let i = -5; i <= 5; i++) addLine(i * 2.6, sz * 33.6, 0.5, 3.5, 0.6);
  }

  k.perimeter(6, 'concrete');
  k.solid(-3, 0, -3, 3, 1.0, 3, 'concrete', 'platform');
  k.ramp(-2, 2, 3, 6, 'z', 1.0, 0);
  k.ramp(-2, 2, -6, -3, 'z', 0, 1.0);

  // east compound
  const CH = 3.0;
  k.solid(16, 0, -7, 16.3, CH, -2.2, 'concrete');
  k.solid(16, 0, 2.2, 16.3, CH, 7, 'concrete');
  k.solid(27.7, 0, -7, 28, CH, -2, 'concrete');
  k.solid(27.7, 0, -2, 28, 1.1, 2, 'concrete', 'barrier');
  k.solid(27.7, 0, 2, 28, CH, 7, 'concrete');
  for (const s of [-1, 1]) {
    const z0 = s > 0 ? 6.7 : -7, z1 = s > 0 ? 7 : -6.7;
    k.solid(16, 0, z0, 20, CH, z1, 'concrete');
    k.solid(23, 0, z0, 28, CH, z1, 'concrete');
  }
  k.barrier(22, 0, false, 2.6, 1.1, 0.6);

  for (const s of [-1, 1]) {
    k.barrier(-5.5, s * 11, true);
    k.barrier(5.5, s * 15, true);
    k.barrier(0, s * 21, true);
    k.barrier(0, s * 28, true, 5, 1.2);
    k.barrier(21.5, s * 14, true);
    k.barrier(-20, s * 34, true);
    k.barrier(20, s * 34, true);
    k.solid(-29.2, 0, s * 6 - 0.6, -28, 4, s * 6 + 0.6, 'concrete', 'pillar');
    k.solid(28, 0, s * 13 - 0.6, 29.2, 4, s * 13 + 0.6, 'concrete', 'pillar');
  }
  k.ramp(-25.22, -22.78, 3.03, 9.03, 'z', CONT_H, 0);
  k.ramp(-25.22, -22.78, -9.03, -3.03, 'z', 0, CONT_H);

  for (const s of [-1, 1]) {
    const ci = s > 0 ? 0 : 3;
    for (const sx of [-1, 1]) {
      k.container(sx * 12, 0, s * 28, false, PALETTE[(ci + 1) % 8]);
      k.container(sx * 12, CONT_H, s * 28, false, PALETTE[(ci + 4) % 8]);
      k.container(sx * 12, 0, s * 21.94, false, PALETTE[(ci + 2 + (sx > 0 ? 1 : 0)) % 8]);
      k.container(sx * 12, 0, s * 8, false, PALETTE[(ci + 5) % 8]);
    }
    k.container(-21, 0, s * 17, true, PALETTE[(ci + 6) % 8]);
    k.container(22, 0, s * 27, true, PALETTE[(ci + 7) % 8]);
  }
  k.container(-24, 0, 0, false, PALETTE[0]);

  for (const s of [-1, 1]) {
    k.crate(-16, s * 4); k.crate(-28.5, s * 12); k.crate(-17.5, s * 27); k.crate(-17.5, s * 27, 1.2, 1.2);
    k.crate(-27, s * 26, 1.4); k.crate(6.5, s * 5); k.crate(-7, s * 18); k.crate(26.5, s * 18, 1.4);
    k.crate(17.5, s * 21); k.crate(-8, s * 35); k.crate(8, s * 35, 1.4); k.crate(26.5, s * 34);
  }
  k.crate(24.5, -4, 1.2); k.crate(19.5, 4, 1.2); k.crate(19.5, 4, 0.8, 1.2);

  for (const s of [-1, 1]) {
    k.barrel(-9.5, s * 13.5); k.barrel(8.5, s * 2); k.barrel(-19, s * 9.5);
    k.barrel(27.6, s * 11.8); k.barrel(3.5, s * 25); k.barrel(26.5, s * 5.5);
  }

  // scenery: gantry cranes, stacked containers beyond the walls, flood lights
  const crane = (x, z, rot) => {
    const add = (g, key) => { g.rotateY(rot); g.translate(x, 0, z); k.deco(g, key); };
    const bx = (w, h, d, key, lx, ly, lz) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(lx, ly, lz); add(g, key); };
    const P = (g) => add(g, 'paint');
    // rail bogies and portal sill beams
    for (const sz of [-1, 1]) {
      bx(8.8, 0.9, 0.9, 'paint', 0, 1.45, sz * 3);
      bx(9.6, 0.35, 0.5, 'steel', 0, 0.78, sz * 3);
      for (const sx of [-1, 1]) for (const dx of [-0.7, 0.7]) { const w = new THREE.CylinderGeometry(0.42, 0.42, 0.3, 12); w.rotateZ(Math.PI / 2); w.translate(sx * 3.4 + dx, 0.55, sz * 3); add(w, 'steel'); }
    }
    bx(0.5, 0.24, 64, 'steel', 0, 0.12, -6);
    // four truss legs: twin chords with lacing
    for (const dx of [-3, 3]) for (const dz of [-3, 3]) for (const s of [-1, 1]) P(barGeo([dx + s * 0.42, 1.9, dz], [dx + s * 0.42, 24.2, dz], 0.14));
    for (const dx of [-3, 3]) for (const dz of [-3, 3]) for (let y = 2.2; y < 23; y += 2.4) P(barGeo([dx - 0.42, y, dz], [dx + 0.42, y + 2.4, dz], 0.055));
    // portal beams, top girder frame, walkway and handrails
    for (const dx of [-3, 3]) bx(1.0, 1.0, 7.4, 'paint', dx, 24.5, 0);
    for (const dz of [-3, 3]) bx(6.8, 0.9, 0.9, 'paint', 0, 24.5, dz);
    bx(7.4, 0.1, 1.5, 'steel', 0, 24.05, 0);
    for (let i = 0; i < 12; i++) P(barGeo([-3.6, 24.1, -0.66 + i * 0.12], [-3.6, 25.1, -0.66 + i * 0.12], 0.03));
    P(barGeo([-3.6, 25.1, -0.72], [-3.6, 25.1, 0.72], 0.04));
    // A-frame apex with stays down to the boom
    const apex = [0, 34.6, 1.6];
    for (const dx of [-3, 3]) for (const dz of [-3, 3]) P(barGeo([dx, 25, dz], apex, 0.2));
    P(barGeo(apex, [0, 31.2, 10.5], 0.11)); P(barGeo(apex, [0, 31.2, -29], 0.11));
    // boom: two bottom chords, top chord and Warren lacing
    for (const dx of [-0.62, 0.62]) P(barGeo([dx, 30.2, 11], [dx, 30.2, -31], 0.13));
    P(barGeo([0, 32.3, 11], [0, 32.3, -31], 0.15));
    for (let zz = 10; zz >= -30; zz -= 2.5) {
      P(barGeo([-0.62, 30.2, zz], [0, 32.3, zz], 0.055));
      P(barGeo([0.62, 30.2, zz], [0, 32.3, zz - 1.25], 0.055));
      P(barGeo([-0.62, 30.2, zz], [0.62, 30.2, zz], 0.05));
    }
    // trolley, glazed operator cab, hoist cables, spreader and counterweight
    bx(2.0, 0.7, 1.7, 'dark', 0, 29.5, 5.2);
    bx(1.8, 0.05, 2.2, 'steel', 0, 30.15, 5.2);
    bx(1.5, 1.6, 1.5, 'paint', 0, 28.15, 6.3); bx(1.36, 0.62, 0.06, 'glass', 0, 28.5, 7.06);
    for (const dx of [-0.68, 0.68]) for (const dz of [-0.5, 0.5]) add(barGeo([dx, 29.15, 5.2 + dz], [dx * 1.8, 20.6, 5.2 + dz * 1.4], 0.035, 5), 'dark');
    bx(2.7, 0.26, 6.1, 'paint', 0, 20.4, 5.2); bx(2.8, 0.14, 0.5, 'dark', 0, 20.26, 2.4); bx(2.8, 0.14, 0.5, 'dark', 0, 20.26, 8.0);
    bx(3.0, 1.7, 2.2, 'dark', 0, 28.9, -29.5);
    const bcn = new THREE.BoxGeometry(0.32, 0.32, 0.32); bcn.translate(0, 34.8, 1.6); add(bcn, 'lampRed');
  };
  crane(-55, 10, 0.3); crane(58, -25, -0.5); crane(10, 72, 1.4);
  for (let i = 0; i < 26; i++) {
    const ang = (i / 26) * Math.PI * 2;
    const r = 70 + Math.random() * 30;
    const x = Math.cos(ang) * r, z = Math.sin(ang) * r * 1.15;
    const stack = 1 + Math.floor(Math.random() * 3);
    for (let n = 0; n < stack; n++) k.deco(new THREE.BoxGeometry(CONT_W * 4, CONT_H, CONT_L).rotateY(ang).translate(x, CONT_H / 2 + n * CONT_H, z), 'steel');
  }
  for (const s of [-1, 1]) for (const xx of [-20, 0, 20]) {
    k.decoBox(0.3, 6, 0.3, xx, 9, s * 40.5, 'steel');
    k.decoBox(1.6, 0.5, 0.6, xx, 12, s * 40.3, 'steel');
  }

  // ---- visual dressing: puddles, yard lamps, pipes, pallets, harbour backdrop
  for (const [x, z, rx, rz, rot] of [[-7.2, 18, 1.9, 0.9, 0.2], [7.4, -14, 2.2, 1.0, -0.3], [-17.5, 25.5, 1.5, 0.8, 0.5], [15.5, 16.5, 1.7, 0.9, -0.2], [20.5, -18, 1.5, 0.75, 0.3], [-6.5, -24, 1.8, 0.9, 0.1], [5.8, 9.6, 1.3, 0.7, 0.0], [-22.5, 3.5, 1.3, 0.7, 0.4], [22.5, 8.5, 1.4, 0.8, -0.4], [0, -35.2, 2.2, 0.8, 0.05]]) k.puddle(x, z, rx, rz, rot);
  for (const s of [-1, 1]) {
    k.lampPost(-9.7, s * 18.5, { h: 8.4, dir: 0, glowOpacity: 0.35, size: 2.0 });
    k.lampPost(9.7, s * 18.5, { h: 8.4, dir: Math.PI, glowOpacity: 0.35, size: 2.0 });
    k.lampPost(-25.6, s * 12, { h: 7.8, dir: 0, glowOpacity: 0.3, size: 1.8 });
    k.lampPost(25.6, s * 30.5, { h: 7.8, dir: Math.PI, glowOpacity: 0.3, size: 1.8 });
    // wall pipework with brackets
    k.pipe([-29.55, 3.4, s * 34], [-29.55, 3.4, s * 8], 0.1, 'steel');
    k.pipe([-29.55, 3.8, s * 34], [-29.55, 3.8, s * 8], 0.065, 'rust');
    k.pipe([29.55, 3.6, s * 34], [29.55, 3.6, s * 8], 0.11, 'steel');
    k.pipe([29.55, 4.05, s * 34], [29.55, 4.05, s * 8], 0.07, 'paint');
    k.pipe([-28, 3.55, s * 39.55], [28, 3.55, s * 39.55], 0.12, 'steel');
    k.pipe([-28, 3.95, s * 39.55], [28, 3.95, s * 39.55], 0.075, 'rust');
    for (let x = -24; x <= 24; x += 8) k.decoBox(0.16, 0.62, 0.7, x, 3.55, s * 39.55, 'dark');
    for (let z = 10; z <= 32; z += 7) { k.decoBox(0.7, 0.62, 0.16, -29.55, 3.55, s * z, 'dark'); k.decoBox(0.7, 0.62, 0.16, 29.55, 3.75, s * z, 'dark'); }
  }
  const pallet = (x, z, y = 0) => {
    for (const dx of [-0.46, -0.23, 0, 0.23, 0.46]) k.decoBox(0.18, 0.035, 1.1, x + dx, y + 0.135, z, 'wood');
    for (const dz of [-0.45, 0, 0.45]) k.decoBox(1.12, 0.09, 0.12, x, y + 0.045, z + dz, 'wood');
  };
  pallet(-25.3, 10.2); pallet(-25.3, 10.2, 0.17); pallet(24.8, -22.8); pallet(7.6, 23.2); pallet(-16.4, 6.2);
  // stacks of timber planks
  for (const [x, z, n] of [[-27, -21.5, 5], [26.4, 20.5, 4], [4.4, 26.2, 3]]) {
    for (let i = 0; i < n; i++) k.decoBox(2.6 - (i % 2) * 0.15, 0.1, 0.5 + (i % 3) * 0.08, x, 0.05 + i * 0.1, z + (i % 2 ? 0.1 : -0.05), 'wood');
  }

  // moored cargo ship rising above the west wall
  const shipX = -47;
  const addShip = (g, key) => { g.translate(shipX, 0, 0); k.deco(g, key); };
  const sbox = (w, h, d, key, lx, ly, lz, rx = 0, ry = 0, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz); g.translate(lx, ly, lz); addShip(g, key); };
  // plan-view hull shape: rounded stern at +Z, raked bow at -Z, extruded upward
  const hullPts = [[-7.4, 14], [-7.5, 27], [-6.4, 30.4], [6.4, 30.4], [7.5, 27], [7.5, 6], [6.9, -14], [5.0, -24], [1.8, -30], [0, -31.8], [-1.8, -30], [-5.0, -24], [-6.9, -14], [-7.4, -2]];
  const hullShape = new THREE.Shape();
  hullPts.forEach(([hx, hz], i) => { if (i === 0) hullShape.moveTo(hx, hz); else hullShape.lineTo(hx, hz); });
  hullShape.closePath();
  const hullGeo = new THREE.ExtrudeGeometry(hullShape, { depth: 12.1, bevelEnabled: true, bevelThickness: 0.4, bevelSize: 0.3, bevelSegments: 2, steps: 1, curveSegments: 1 });
  hullGeo.rotateX(Math.PI / 2); hullGeo.translate(0, 12.5, 0);
  indexGeo(hullGeo); addShip(hullGeo, 'steel');
  // paint stripe along the topsides, deck plating and bulwarks
  for (const sx of [-1, 1]) sbox(0.3, 0.9, 29, 'paint', sx * 7.76, 11.05, 14.2);
  sbox(12.7, 0.9, 0.3, 'paint', 0, 11.05, 30.62);
  sbox(13.4, 0.16, 27, 'paint', 0, 12.99, 16.5);
  for (const sx of [-1, 1]) {
    sbox(0.22, 0.95, 26, 'steel', sx * 7.28, 13.35, 16.6);
    sbox(0.22, 0.95, 17, 'steel', sx * 6.3, 13.35, -13.5, 0, sx * 0.165, 0);
    sbox(1.1, 0.08, 26, 'dark', sx * 6.82, 13.06, 16.6);
  }
  sbox(13.3, 0.95, 0.22, 'steel', 0, 13.35, 30.3);
  // foredeck hatch cover, breakwater and bollards
  sbox(7.4, 0.7, 7.0, 'paint', 0, 13.25, -17.5); sbox(7.8, 0.12, 7.4, 'dark', 0, 13.64, -17.5);
  for (const dz of [-3, -2.2, -1.4, 1.4, 2.2, 3]) sbox(7.2, 0.05, 0.12, 'steel', 0, 13.7, -17.5 + dz);
  sbox(5.2, 1.1, 0.25, 'steel', 0, 13.7, -11.6, -0.35);
  for (const sx of [-1, 1]) for (const az of [-25.2, -5.2, 4.6, 29.2]) { const bl = new THREE.CylinderGeometry(0.2, 0.24, 0.85, 10); bl.translate(shipX + sx * (Math.abs(az) > 20 ? 4.6 : 6.8), 13.3, az); k.deco(bl, 'dark'); }
  // stern superstructure: accommodation block with window bands, lit panes and mullions
  sbox(13, 12, 10.5, 'wall', 0, 18.5, 21);
  sbox(13.5, 0.9, 11, 'dark', 0, 12.9, 21);
  for (const fy of [14.2, 17.2, 20.2]) sbox(13.24, 0.55, 10.7, 'glass', 0, fy, 21);
  for (const fy of [15.7, 18.7, 21.7]) sbox(13.36, 0.16, 10.86, 'steel', 0, fy, 21);
  for (let i = 0; i < 9; i++) {
    for (const sx of [-1, 1]) sbox(0.16, 7.4, 0.2, 'steel', sx * 6.62, 17.7, 16.2 + i * 1.2);
    sbox(0.2, 7.4, 0.14, 'steel', -5.2 + i * 1.3, 17.7, 15.72);
  }
  for (const [wx, wy, wz, wf] of [[-3.6, 17.2, 15.79, 'z'], [2.4, 20.2, 15.79, 'z'], [6.76, 14.2, 18.6, 'x'], [-6.76, 17.2, 23.4, 'x'], [6.76, 20.2, 25.8, 'x'], [-1.2, 14.2, 15.79, 'z']]) k.decoBox(wf === 'z' ? 0.85 : 0.06, 0.5, wf === 'z' ? 0.06 : 0.85, shipX + wx, wy, wz, 'windowGlow');
  // wheelhouse, bridge wings with teak-ish decks, rails and wing lights
  sbox(13.8, 2.6, 2.6, 'wall', 0, 23.95, 17.3);
  sbox(14.0, 1.0, 0.16, 'glass', 0, 24.2, 15.96);
  for (const sx of [-1, 1]) {
    sbox(0.16, 1.0, 2.2, 'glass', sx * 6.92, 24.2, 17.3);
    // bridge wings, wing cabs, rails and navigation lights
    sbox(3.0, 0.16, 3.6, 'wood', sx * 7.9, 23.15, 20.8);
    sbox(2.2, 1.9, 2.6, 'wall', sx * 8.2, 24.2, 20.8); sbox(2.26, 0.8, 2.66, 'glass', sx * 8.2, 24.45, 20.8);
    sbox(0.12, 0.9, 3.6, 'dark', sx * 9.36, 23.7, 20.8); sbox(2.6, 0.9, 0.12, 'dark', sx * 8.1, 23.7, 22.56);
    sbox(0.22, 0.22, 0.3, sx < 0 ? 'lampRed' : 'lampWarm', sx * 9.38, 23.3, 22.2);
    // lifeboats on davits, outboard of the accommodation block
    const boat = new THREE.CapsuleGeometry(0.82, 4.0, 4, 12); boat.rotateX(Math.PI / 2); boat.scale(0.9, 0.9, 1); boat.translate(shipX + sx * 8.05, 15.3, 17.6); k.deco(boat, 'paint');
    sbox(0.6, 0.22, 0.9, 'wall', sx * 8.05, 16.1, 16.6); sbox(0.5, 0.18, 0.25, 'glass', sx * 8.05, 15.95, 15.6);
    for (const dz of [-1.7, 1.7]) { k.deco(barGeo([shipX + sx * 6.6, 23.0, 17.6 + dz], [shipX + sx * 8.05, 22.3, 17.6 + dz], 0.08, 6), 'steel'); k.deco(barGeo([shipX + sx * 8.05, 22.3, 17.6 + dz], [shipX + sx * 8.05, 16.2, 17.6 + dz], 0.035, 5), 'dark'); }
  }
  sbox(13.9, 0.3, 3.0, 'steel', 0, 25.4, 16.6);
  // upper deck house on a plinth, funnel with exhaust pipes and mast with radar scanner
  sbox(11.2, 1.2, 8.4, 'wall', 0, 25.1, 22.6);
  sbox(10.6, 2.6, 7.8, 'wall', 0, 26.9, 22.6);
  sbox(11.0, 0.3, 8.2, 'steel', 0, 28.35, 22.6);
  sbox(8.6, 0.8, 0.16, 'glass', 0, 27.3, 18.68);
  for (const sx of [-1, 1]) sbox(0.16, 0.8, 6.6, 'glass', sx * 5.34, 27.3, 22.6);
  sbox(3.4, 0.6, 3.8, 'paint', 0, 28.7, 25.6);
  sbox(3.2, 5.4, 3.6, 'rust', 0, 31.6, 25.6); sbox(3.4, 0.8, 3.8, 'dark', 0, 34.6, 25.6);
  for (const dz of [-0.7, 0.7]) { const p = new THREE.CylinderGeometry(0.34, 0.34, 1.9, 10); p.translate(shipX, 35.8, 25.6 + dz); k.deco(p, 'dark'); }
  sbox(0.6, 1.0, 0.6, 'steel', 0, 29.0, 20.4);
  k.deco(barGeo([shipX, 29.2, 20.4], [shipX, 39.4, 20.4], 0.15, 6), 'steel');
  sbox(4.0, 0.2, 0.2, 'steel', 0, 34.8, 20.4); sbox(2.4, 0.18, 0.18, 'steel', 0, 32.0, 20.4);
  sbox(0.12, 3.2, 0.12, 'steel', 1.9, 33.2, 20.4); sbox(0.12, 2.6, 0.12, 'steel', -1.9, 33.2, 20.4);
  sbox(0.55, 1.3, 0.55, 'steel', 0, 38.2, 20.4);
  { const sc = new THREE.BoxGeometry(3.4, 0.36, 0.3); sc.rotateY(0.4); sc.translate(shipX, 39.1, 20.4); k.deco(sc, 'steel'); }
  sbox(0.3, 0.3, 0.3, 'lampWarm', 0, 39.56, 20.4); sbox(0.24, 0.24, 0.24, 'lampRed', 0, 35.0, 20.4);
  // deck vents and equipment behind the funnel
  for (const dx of [-3.6, 3.6]) { sbox(1.0, 1.4, 1.4, 'steel', dx, 13.78, 26.5); sbox(1.3, 0.3, 1.7, 'dark', dx, 13.2, 26.5); }
  // containers stowed on deck forward of the accommodation block
  const shipCols = ['cloth0', 'cloth1', 'cloth2', 'cloth3', 'paint', 'rust', 'metal', 'cloth0'];
  let ci2 = 0;
  for (let row = 0; row < 4; row++) for (let stack = 0; stack < 2; stack++) for (const dz of [-3.3, 3.3]) {
    const zz = -23 + row * 7.2 + dz * 0.9 + 1.2;
    if (zz > 11) continue;
    const hh = 2.5;
    k.decoBox(2.5, hh, 6.1, shipX - 3.3 + stack * 6.6, 13.08 + hh / 2, zz, shipCols[ci2++ % shipCols.length]);
    if ((row + (stack ? 1 : 0)) % 2 === 0) k.decoBox(2.5, 2.5, 6.1, shipX - 3.3 + stack * 6.6, 16.83, zz, shipCols[ci2++ % shipCols.length]);
  }
  // port warehouses beyond the east and north walls
  k.decoBox(24, 14, 36, 49, 7, 30, 'metal');
  k.decoBox(25, 0.8, 37, 49, 14.3, 30, 'steel');
  for (let z = 16; z <= 44; z += 7) k.decoBox(5, 2.4, 4.2, 49, 15.6, z, 'glass');
  k.decoBox(20, 11, 30, 47, 5.5, -27, 'wall');
  k.decoBox(21, 0.7, 31, 47, 11.3, -27, 'steel');
  k.decoBox(30, 12, 18, 12, 6, -54, 'metal');
  k.decoBox(31, 0.7, 19, 12, 12.3, -54, 'steel');
  k.decoBox(28, 10, 16, -14, 5, 56, 'wall');
  k.decoBox(29, 0.7, 17, -14, 10.3, 56, 'steel');
  // two extra distant gantry cranes
  crane(28, -66, 0.15); crane(-38, 62, -0.2);
  // hazy skyline ring
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2 + 0.11;
    const rx = 84 + (i % 4) * 15, rz = 104 + ((i * 3) % 5) * 12;
    const bw = 10 + (i * 7) % 15, bd = 10 + (i * 5) % 13, bh = 15 + ((i * 13) % 38);
    k.decoBox(bw, bh, bd, Math.cos(a) * rx, bh / 2, Math.sin(a) * rz, i % 3 ? 'slate' : 'far', a);
  }

  for (const s of [-1, 1]) {
    for (const [x, z] of [[-24, 37], [-4, 37.5], [5, 37], [24, 37.5], [0, 33], [-27, 21], [27.5, 24], [-15.5, 13], [17, 10.5], [22, 3.5], [-18.5, 1], [0, 15], [-4, 25], [8, 23]]) k.spawn(x, s * z);
  }
}

// ------------------------------------------------------------------ OUTPOST
function buildOutpost(k) {
  k.perimeter(5, 'wall');
  // battlement caps on the perimeter (visual)
  for (const s of [-1, 1]) for (let x = -30; x <= 30; x += 3) k.decoBox(1.4, 0.6, 1.1, x, 5.3, s * 36.5, 'trim');

  // plaza: well + market stalls
  k.solid(-0.9, 0, -0.9, 0.9, 1.0, 0.9, 'trim', 'barrier');
  k.decoBox(0.12, 1.6, 0.12, -0.8, 1.8, 0, 'bark');
  k.decoBox(0.12, 1.6, 0.12, 0.8, 1.8, 0, 'bark');
  k.decoBox(1.8, 0.12, 0.12, 0, 2.6, 0, 'bark');
  for (const s of [-1, 1]) {
    k.canopy(-6, s * 5, 3.6, 2.6, 2.5, s > 0 ? 0 : 1);
    k.crate(-6.7, s * 5, 1.0); k.crate(-5.4, s * 5.3, 0.8);
    k.canopy(7, s * 3, 3.2, 2.4, 2.4, s > 0 ? 2 : 3);
    k.crate(7, s * 3.2, 0.9);
  }

  for (const s of [-1, 1]) {
    // big two-room house (west)
    const H = 3.4;
    k.room(-20, s * 14, 11, 8, {
      h: H, thick: 0.35,
      doors: {
        e: [{ at: 0 }],
        [inner(s)]: [{ at: -2.8, type: 'window', w: 1.8 }, { at: 2.6 }],
        [outer(s)]: [{ at: -3, type: 'window', w: 2 }],
        w: [{ at: 0, type: 'window', w: 1.6 }]
      }
    });
    const [zA, zB] = zr(s, 10.2, 17.8);
    k.wall(-20, zA, -20, zB, { h: H, thick: 0.3, gaps: [{ at: 3.8, w: 2.4 }] });
    k.crate(-23.5, s * 16.5, 1.0); k.crate(-15.8, s * 16.5, 0.9);

    // east house
    k.room(19, s * 16, 9, 8, {
      h: H, thick: 0.35,
      doors: {
        w: [{ at: 0 }],
        [inner(s)]: [{ at: 1.5, type: 'window', w: 2 }],
        e: [{ at: s * 1.5 }],
        [outer(s)]: [{ at: -1.5, type: 'window', w: 1.8 }]
      }
    });
    k.solid(20.5, 0, Math.min(s * 18.6, s * 19.4), 22.5, 0.9, Math.max(s * 18.6, s * 19.4), 'wood', 'barrier');

    // climbable rooftop block with ramp stairs
    const [rz0, rz1] = zr(s, 18, 24);
    k.solid(2, 0, rz0, 9, 2.6, rz1, 'wall', 'platform');
    k.solid(2, 2.6, rz0, 9, 3.2, rz0 + 0.3, 'trim', 'parapet', { minimap: false });
    k.solid(2, 2.6, rz1 - 0.3, 9, 3.2, rz1, 'trim', 'parapet', { minimap: false });
    k.solid(8.7, 2.6, rz0, 9, 3.2, rz1, 'trim', 'parapet', { minimap: false });
    const [qz0, qz1] = zr(s, 18.3, 21.3);
    k.ramp(-3, 2, qz0, qz1, 'x', 0, 2.6);
    k.crate(6.5, s * 21, 0.9, 2.6);

    // low mud walls and alley cover
    k.barrier(-8, s * 13, true, 4, 1.1, 0.5, 'trim');
    k.barrier(11, s * 9.5, false, 3, 1.1, 0.5, 'trim');
    k.barrier(26, s * 5, true, 3.5, 1.1, 0.5, 'trim');
    k.barrier(0, s * 30, true, 5, 1.2, 0.6, 'trim');
    k.barrier(-27, s * 28, true, 3, 1.1, 0.5, 'trim');
    k.barrier(20, s * 28.5, true, 4, 1.1, 0.5, 'trim');
    k.barrier(-12, s * 22, false, 3, 1.1, 0.5, 'trim');
    k.wall(-30, s * 3.2, -25, s * 3.2, { h: 3, thick: 0.4, gaps: [{ at: 2.5, w: 1.6, type: 'window' }] });

    k.container(-4, 0, s * 27, true, s > 0 ? 0xb5651d : 0x8a3324);
    k.tree(-10, s * 25.5, 'palm', 1);
    k.tree(27, s * 31, 'palm', 0.9);
    k.tree(-28, s * 9, 'palm', 1.1);
    k.tree(12.5, s * 5, 'palm', 0.85);

    k.barrel(-12, s * 8.5); k.barrel(9.5, s * 13); k.barrel(24.5, s * 23.5);
  }

  // burnt-out truck in the east lane (charred wreck model)
  wreckMats(k);
  buildVehicle(k, 26, 0.3, true, 'burn', true);

  // scenery: dunes, distant compounds and a minaret
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2, r = 80 + Math.random() * 40;
    const g = new THREE.SphereGeometry(18 + Math.random() * 18, 10, 6);
    g.scale(1.6, 0.35, 1);
    g.rotateY(a);
    g.translate(Math.cos(a) * r, -2, Math.sin(a) * r * 1.1);
    k.deco(g, 'far');
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + 0.2, r = 46 + Math.random() * 16;
    const w = 6 + Math.random() * 8, h = 3 + Math.random() * 5;
    k.decoBox(w, h, w * 0.8, Math.cos(a) * r, h / 2, Math.sin(a) * r * 1.15, 'wall', a);
  }
  const tower = new THREE.CylinderGeometry(1.6, 2, 22, 10); tower.translate(-50, 11, 30); k.deco(tower, 'wall');
  const dome = new THREE.SphereGeometry(2.2, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2); dome.translate(-50, 22, 30); k.deco(dome, 'trim');

  // ---- visual dressing: roof beams (vigas), carpets, lanterns, extra stalls, palm groves
  const carpetCols = ['cloth0', 'cloth1', 'cloth2', 'cloth3'];
  for (const s of [-1, 1]) {
    // timber roof beams across both houses
    for (let i = 0; i < 7; i++) k.decoBox(0.17, 0.2, 9.0, -24.7 + i * 1.57, 3.06, s * 14, 'bark');
    for (let i = 0; i < 6; i++) k.decoBox(0.17, 0.2, 9.0, 15.3 + i * 1.48, 3.06, s * 16, 'bark');
    // hanging rugs on the plaza-facing walls
    k.decoBox(0.06, 1.8, 1.15, -14.42, 2.05, s * 11.2, 'cloth0');
    k.decoBox(0.06, 1.5, 1.0, -14.42, 2.2, s * 16.9, 'cloth2');
    k.decoBox(0.06, 1.7, 1.1, 14.42, 2.1, s * 19.1, 'cloth1');
    k.decoBox(0.06, 1.45, 1.0, 14.42, 2.2, s * 13.2, 'cloth3');
    k.decoBox(1.15, 1.8, 0.06, -23.2, 2.05, s * 18.42, 'cloth1');
    k.decoBox(1.0, 1.5, 0.06, -17.2, 2.2, s * 18.42, 'cloth0');
    // door lanterns with warm glow
    for (const [lx, lz] of [[-14.15, s * 15.35], [14.15, s * 14.65], [-14.15, s * 12.65], [14.15, s * 17.4]]) {
      k.decoBox(0.16, 0.3, 0.16, lx, 2.72, lz, 'dark');
      k.decoBox(0.14, 0.2, 0.14, lx, 2.5, lz, 'lampWarm');
      k.glow(lx, 2.5, lz, 0xffb668, 1.9, 0.65);
    }
    // extra market stalls near the well
    k.canopy(-10.6, s * 2.2, 3.2, 2.3, 2.45, s > 0 ? 1 : 3);
    k.canopy(10.6, s * 2.2, 3.1, 2.2, 2.4, s > 0 ? 2 : 0);
    k.crate(-10.3, s * 2.2, 0.82); k.crate(10.4, s * 2.3, 0.9);
    k.barrel(12.6, s * 4.9);
    // rugs draped over stall poles
    k.decoBox(1.1, 1.2, 0.05, -12.0, 1.85, s * 3.25, 'cloth' + (s > 0 ? 0 : 2));
    k.decoBox(1.0, 1.1, 0.05, 12.0, 1.8, s * 3.2, 'cloth' + (s > 0 ? 2 : 1));
    // palm groves
    k.tree(-13.5, s * 20.8, 'palm', 1.0);
    k.tree(15.4, s * 25.0, 'palm', 0.95);
    k.tree(25.5, s * 11.5, 'palm', 0.9);
    k.tree(-25.8, s * 23.2, 'palm', 1.02);
    k.tree(5.2, s * 12.2, 'palm', 0.88);
    // ground puddles near the well
    k.puddle(-3.6, s * 3.2, 1.2, 0.65, 0.3);
    k.puddle(4.4, s * 7.8, 1.4, 0.7, -0.2);
  }
  // grand mosque silhouettes beyond the walls (north and south)
  for (const s of [-1, 1]) {
    const mz = s * 64, mx = s > 0 ? 14 : -16;
    k.decoBox(26, 10, 18, mx, 5, mz, 'wall');
    k.decoBox(27, 0.7, 19, mx, 10.3, mz, 'trim');
    const bigDome = new THREE.SphereGeometry(7.4, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2); bigDome.translate(mx, 10.6, mz); k.deco(bigDome, 'trim');
    k.pipe([mx, 17.6, mz], [mx, 21.5, mz], 0.12, 'dark', 6);
    for (const sx of [-1, 1]) {
      const tx = mx + sx * 11.5;
      k.pipe([tx, 0, mz - s * 3], [tx, 25, mz - s * 3], 1.05, 'wall', 12);
      k.pipe([tx, 19.2, mz - s * 3], [tx, 20.2, mz - s * 3], 1.45, 'trim', 12);
      const cap = new THREE.ConeGeometry(1.35, 4.2, 10); cap.translate(tx, 27.1, mz - s * 3); k.deco(cap, 'trim');
    }
    for (let i = 0; i < 3; i++) k.decoBox(2.2, 3.6, 0.3, mx - 6 + i * 6, 5.6, mz - s * 9.15, 'cloth' + (i % 4));
  }
  // flat-topped desert mesas and stepped buttes on the horizon
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + 0.22, r = 108 + (i % 3) * 20;
    const rad = 17 + (i % 4) * 7, hgt = 15 + (i % 5) * 6;
    const c = new THREE.CylinderGeometry(rad * (0.56 + (i % 3) * 0.06), rad, hgt, 7);
    c.rotateY(a * 1.3 + i * 0.6); c.scale(1.25, 1, 0.9);
    c.translate(Math.cos(a) * r, hgt / 2 - 1.5, Math.sin(a) * r * 1.1);
    k.deco(c, i % 2 ? 'far' : 'slate');
  }
  // warm point lights near the market stalls
  k.lightDefs.push({ x: -6, y: 2.3, z: 5, color: 0xffb060, intensity: 7, dist: 10 });
  k.lightDefs.push({ x: 6, y: 2.3, z: -5, color: 0xffb060, intensity: 7, dist: 10 });

  for (const [x, z] of [[-26, 33], [-14, 33], [-2, 33.5], [10, 33], [22, 33.5], [28.5, 25], [-22, 26], [14, 25], [-8, 18], [25.6, 11], [-21, 4], [16, 2.5]]) k.spawnPair(x, z);
}

// ------------------------------------------------------------------ KILLHOUSE
function buildKillhouse(k) {
  k.perimeter(5, 'concrete');
  const H = 3.2, t = 0.25;
  const o = { h: H, thick: t, key: 'wall' };

  // central shoot house: 4 rooms around an open crossing
  k.wall(-12, -10, 12, -10, { ...o, gaps: [{ at: 6, w: 2.4 }, { at: 18, w: 2.4 }, { at: 2, w: 1.6, type: 'window' }, { at: 22, w: 1.6, type: 'window' }] });
  k.wall(-12, 10, 12, 10, { ...o, gaps: [{ at: 6, w: 2.4 }, { at: 18, w: 2.4 }, { at: 2, w: 1.6, type: 'window' }, { at: 22, w: 1.6, type: 'window' }] });
  k.wall(-12, -9.875, -12, 9.875, { ...o, gaps: [{ at: 4.875, w: 2.4 }, { at: 14.875, w: 2.4 }] });
  k.wall(12, -9.875, 12, 9.875, { ...o, gaps: [{ at: 4.875, w: 2.4 }, { at: 14.875, w: 2.4 }] });
  k.wall(-11.875, 0, -2, 0, { ...o, gaps: [{ at: 4.9, w: 2.4 }] });
  k.wall(2, 0, 11.875, 0, { ...o, gaps: [{ at: 4.9, w: 2.4 }] });
  k.wall(0, -9.875, 0, -2, { ...o, gaps: [{ at: 3.9, w: 2.4 }] });
  k.wall(0, 2, 0, 9.875, { ...o, gaps: [{ at: 3.9, w: 2.4 }] });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    k.crate(sx * 9.5, sz * 7.5, 1.0);
    k.barrier(sx * 5, sz * 4, true, 2, 0.95, 0.8, 'wood');
  }
  k.crate(-9.5, -6.5, 0.7, 0);
  k.solid(-1, 0, -1, 1, 1.0, 1, 'wood', 'barrier');

  for (const s of [-1, 1]) {
    // roofed huts
    k.room(-16, s * 18, 6, 6, { h: H, thick: t, roof: true, roofKey: 'metal', doors: { e: [{ at: 0 }], [inner(s)]: [{ at: -1, type: 'window', w: 1.6 }] } });
    k.room(16, s * 18, 6, 6, { h: H, thick: t, roof: true, roofKey: 'metal', doors: { w: [{ at: 0 }], [inner(s)]: [{ at: 1, w: 2.4 }] } });

    // watch tower with ramp and railing
    const [pz0, pz1] = zr(s, 19, 23);
    k.solid(-2, 0, pz0, 2, 2.6, pz1, 'wood', 'platform');
    const far = s > 0 ? pz1 - 0.15 : pz0;
    k.solid(-2, 2.6, far, 2, 3.5, far + 0.15, 'wood', 'railing', { minimap: false });
    k.solid(-2, 2.6, pz0, -1.85, 3.5, pz1, 'wood', 'railing', { minimap: false });
    k.solid(1.85, 2.6, pz0, 2, 3.5, pz1, 'wood', 'railing', { minimap: false });
    if (s > 0) k.ramp(-1.5, 1.5, 15, 19, 'z', 0, 2.6); else k.ramp(-1.5, 1.5, -19, -15, 'z', 2.6, 0);
    for (const px of [-1.9, 1.9]) k.decoBox(0.15, 2.4, 0.15, px, 4.7, (pz0 + pz1) / 2 + s * 1.8, 'bark');
    k.decoBox(4.4, 0.15, 4.4, 0, 5.9, (pz0 + pz1) / 2, 'metal');

    // tyre stacks
    for (const [x, z] of [[-7, 14.5], [7.5, 15], [-19, 10.5], [19.5, 11], [-10.5, 26]]) {
      const zz = s * z;
      k.physics.addBox(x - 0.6, 0, zz - 0.6, x + 0.6, 1.05, zz + 0.6, { type: 'tyres' });
      k.rects.push({ minX: x - 0.6, minZ: zz - 0.6, maxX: x + 0.6, maxZ: zz + 0.6, h: 1.05, type: 'crate' });
      for (let i = 0; i < 4; i++) {
        const tg = new THREE.TorusGeometry(0.43, 0.17, 8, 18);
        tg.rotateX(Math.PI / 2 + Math.sin(i * 2.1 + x) * 0.035);
        tg.rotateY((i * 1.3 + x * 0.7 + zz) % Math.PI);
        tg.translate(x + Math.sin(i * 1.7 + zz) * 0.03, 0.17 + i * 0.25, zz + Math.cos(i * 1.3 + x) * 0.03);
        k.deco(tg, 'rubber');
      }
    }
    // plywood barricades
    k.barrier(-8, s * 22, true, 3, 1.3, 0.2, 'wall');
    k.barrier(8, s * 13, true, 3, 1.3, 0.2, 'wall');
    k.barrier(-19.5, s * 25, true, 3, 1.3, 0.2, 'wall');
    k.barrier(19.5, s * 24, false, 3, 1.3, 0.2, 'wall');
    k.container(9, 0, s * 22.5, true, s > 0 ? 0x3d6b3a : 0x2d4f7c);
    k.barrel(-14, s * 12.5); k.barrel(4.5, s * 12);
    // side lanes
    k.pillar(15, s * 6, 0.8, 3, 'concrete');
    k.pillar(-15, s * 6, 0.8, 3, 'concrete');
    k.crate(-19.5, s * 4, 1.2); k.crate(-19.5, s * 4, 0.8, 1.2);
    k.crate(19.5, -s * 4, 1.2);
  }
  k.barrier(-17, 0, false, 3, 1.2, 0.6);
  k.barrier(17, 0, false, 3, 1.2, 0.6);

  // target stands (visual)
  for (const [x, z] of [[-6, -5], [6, 5], [-6, 6], [6, -6]]) {
    k.decoBox(0.66, 0.94, 0.045, x, 1.3, z, 'target');
    k.decoBox(0.06, 0.86, 0.06, x, 0.43, z, 'bark');
    k.decoBox(0.62, 0.06, 0.06, x, 0.9, z, 'bark');
  }
  // scenery: flood light towers, fence, bleachers, tree line
  for (const [x, z] of [[-26, -31], [26, -31], [-26, 31], [26, 31]]) {
    k.decoBox(0.4, 14, 0.4, x, 7, z, 'steel');
    k.decoBox(2.4, 1.2, 0.5, x, 14.2, z, 'steel');
    const inZ = z > 0 ? -1 : 1;
    for (const dx of [-0.75, 0, 0.75]) {
      k.decoBox(0.62, 0.86, 0.12, x + dx, 14.2, z + inZ * 0.27, 'lampCool');
      k.glow(x + dx, 14.2, z + inZ * 0.5, 0xd6eaff, 2.0, 0.28);
    }
    // lattice bracing on the tower
    for (let y = 2; y <= 11; y += 3) {
      k.pipe([x - 0.55, y, z], [x + 0.55, y + 1.4, z], 0.045, 'dark', 4);
      k.pipe([x + 0.55, y, z], [x - 0.55, y + 1.4, z], 0.045, 'dark', 4);
    }
  }
  // perimeter guard rail / cable fence above the walls
  for (let x = -21; x <= 21; x += 4.2) for (const s of [-1, 1]) k.decoBox(0.07, 1.9, 0.07, x, 5.95, s * 28.5, 'dark');
  for (const s of [-1, 1]) for (const yy of [6.1, 6.75]) k.decoBox(43, 0.05, 0.05, 0, yy, s * 28.5, 'dark');
  for (let z = -25; z <= 25; z += 4.2) for (const s of [-1, 1]) k.decoBox(0.07, 1.9, 0.07, s * 22.5, 5.95, z, 'dark');
  for (const s of [-1, 1]) for (const yy of [6.1, 6.75]) k.decoBox(0.05, 0.05, 46, s * 22.5, yy, 0, 'dark');
  // bleacher canopy beyond the west wall
  k.decoBox(6.6, 0.2, 14, -42.4, 6.6, 0, 'cloth2');
  for (const zz of [-6.4, 0, 6.4]) k.pipe([-45.2, 0, zz], [-45.2, 6.6, zz], 0.1, 'steel', 6);
  for (const zz of [-6.4, 0, 6.4]) k.pipe([-39.6, 0, zz], [-39.6, 6.6, zz], 0.1, 'steel', 6);
  for (let i = 0; i < 5; i++) k.decoBox(10, 0.5, 1.2, -40 - i * 0.9, 0.25 + i * 0.5, 0, 'steel', Math.PI / 2);
  // banners on the shoot house
  for (const s of [-1, 1]) {
    k.decoBox(4.2, 1.15, 0.05, 0, 2.45, s * 10.17, s > 0 ? 'cloth0' : 'cloth1');
    k.decoBox(1.15, 4.2, 0.05, s * 12.17, 2.3, 4.4, s > 0 ? 'cloth3' : 'cloth2');
  }
  // roof trusses on the huts
  for (const s of [-1, 1]) {
    for (const cx of [-16, 16]) for (const dz of [-2.2, 0, 2.2]) k.decoBox(6.3, 0.16, 0.16, cx, 3.52, s * 18 + dz, 'dark');
  }
  // warm lamps over the lanes
  k.lampPost(-11, 18, { h: 7.2, dir: Math.PI / 2, glowOpacity: 0.55, size: 2.0 });
  k.lampPost(11, -18, { h: 7.2, dir: -Math.PI / 2, glowOpacity: 0.55, size: 2.0 });
  k.lampPost(11, 18, { h: 7.2, dir: Math.PI, glowOpacity: 0.5, size: 1.9 });
  k.lampPost(-11, -18, { h: 7.2, dir: 0, glowOpacity: 0.5, size: 1.9 });
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * Math.PI * 2, r = 55 + ((i * 7) % 25);
    k.tree(Math.cos(a) * r, Math.sin(a) * r * 1.2, 'pine', 0.9 + (i % 5) * 0.12, false);
  }

  for (const [x, z] of [[-18, 26], [-6, 26], [6, 26.5], [18, 27], [-5, 17], [12, 11.5], [-19, 14], [20, 15]]) k.spawnPair(x, z);
}

// ------------------------------------------------------------------ WHITEOUT
function buildWhiteout(k) {
  k.perimeter(6, 'concrete');
  // rail tracks
  for (const tx of [-6, 6]) {
    for (const dx of [-0.72, 0.72]) k.decoBox(0.08, 0.14, 80, tx + dx, 0.07, 0, 'steel');
    for (let z = -39.5; z <= 39.5; z += 0.9) k.decoBox(2.2, 0.08, 0.24, tx, 0.04, z, 'bark');
  }
  k.container(-6, 0, 11, false, 0x7a2e22, 2, 1.15);
  k.container(-6, 0, -11, false, 0x2d4f7c, 2, 1.15);
  k.container(6, 0, 0, false, 0x5a6670, 2, 1.15);
  k.container(6, 0, 26, false, 0x3d6b3a, 2, 1.15);
  k.container(6, 0, -26, false, 0xa8862b, 2, 1.15);

  // station platform with shelter
  k.solid(-2, 0, -14, 2, 0.9, 14, 'concrete', 'platform');
  k.ramp(-2, 2, 14, 17, 'z', 0.9, 0);
  k.ramp(-2, 2, -17, -14, 'z', 0, 0.9);
  k.solid(-2.2, 3.6, -5, 2.2, 3.85, 5, 'metal', 'roof', { minimap: false });
  for (const z of [-4.6, 4.6]) for (const x of [-1.7, 1.7]) k.pillar(x, z, 0.2, 3.6, 'steel');
  for (const z of [-11, 11]) k.pillar(0, z, 0.22, 4.6, 'steel');
  k.barrier(0, 8, true, 2.2, 0.9 + 0.9, 0.5, 'wood');
  k.barrier(0, -8, true, 2.2, 0.9 + 0.9, 0.5, 'wood');

  // warehouse (west)
  const wo = { h: 5, thick: 0.3, key: 'metal', lintel: 3.4 };
  k.wall(-14, -12, -14, 12, { ...wo, gaps: [{ at: 6, w: 3.2 }, { at: 18, w: 3.2 }, { at: 12, w: 2, type: 'window' }] });
  k.wall(-28, -12, -14, -12, { ...wo, gaps: [{ at: 7, w: 3 }] });
  k.wall(-28, 12, -14, 12, { ...wo, gaps: [{ at: 7, w: 3 }] });
  k.wall(-28, -11.85, -28, 11.85, { ...wo, gaps: [{ at: 11.85, w: 2.4 }] });
  k.solid(-28.4, 5, -12.4, -13.6, 5.3, 12.4, 'metal', 'roof', { minimap: false });
  for (const s of [-1, 1]) {
    k.solid(-25.5, 0, Math.min(s * 3, s * 8.5), -24.5, 2.2, Math.max(s * 3, s * 8.5), 'steel', 'rack');
    k.solid(-20.5, 0, Math.min(s * 3, s * 8.5), -19.5, 2.2, Math.max(s * 3, s * 8.5), 'steel', 'rack');
    k.crate(-17, s * 9, 1.2); k.crate(-17, s * 9, 0.9, 1.2); k.crate(-22.5, s * 10.5, 1.0);
  }
  k.crate(-22, 0, 1.3);

  for (const s of [-1, 1]) {
    // fuel tanks
    const tz = s * 9;
    k.physics.addBox(20.4, 0, tz - 1.6, 23.6, 4.2, tz + 1.6, { type: 'tank' });
    k.rects.push({ minX: 20.1, minZ: tz - 1.9, maxX: 23.9, maxZ: tz + 1.9, h: 4.2, type: 'container' });
    const tank = new THREE.CylinderGeometry(1.95, 1.95, 4.2, 16); tank.translate(22, 2.1, tz); k.deco(tank, 'snow');
    // control shed
    k.room(23, s * 26, 7, 6, { h: 3.2, thick: 0.3, key: 'concrete', roof: true, roofKey: 'metal', doors: { w: [{ at: 0 }], [inner(s)]: [{ at: 1.5, type: 'window', w: 1.8 }] } });
    // flatcar with cargo
    k.solid(-7.3, 0, Math.min(s * 25, s * 35), -4.7, 1.1, Math.max(s * 25, s * 35), 'steel', 'vehicle');
    k.crate(-6, s * 27, 1.1, 1.1); k.crate(-6, s * 31.5, 1.3, 1.1);
    // snow banks
    k.barrier(-12, s * 21, true, 4, 1.0, 1.2, 'snow');
    k.barrier(14, s * 15, false, 4, 1.0, 1.2, 'snow');
    k.barrier(0, s * 24, true, 5, 1.1, 1.2, 'snow');
    k.barrier(-19, s * 30, true, 4, 1.0, 1.2, 'snow');
    k.barrier(15, s * 33, true, 4, 1.0, 1.2, 'snow');
    k.barrier(27, s * 3, false, 3, 1.0, 1.0, 'snow');
    k.tree(-25, s * 21, 'pine', 0.6);
    k.tree(27.5, s * 17, 'pine', 0.55);
    k.tree(-11, s * 34, 'pine', 0.55);
    k.barrel(10, s * 12); k.barrel(-16, s * 16); k.barrel(17.5, s * 21.5);
  }
  k.barrel(-10, 2.5);

  // ---- visual dressing: snow caps, drifts, warm windows, platform lamps, parked train
  // snow slab on the station shelter + a few icicles
  k.decoBox(4.6, 0.16, 10.2, 0, 3.93, 0, 'snow');
  for (const sx of [-2.24, 2.24]) for (let z = -4.8; z <= 4.8; z += 1.2) {
    const ic = new THREE.ConeGeometry(0.055, 0.36 + ((z * 7 + sx) % 3 + 3) % 3 * 0.1, 5);
    ic.rotateX(Math.PI); ic.translate(sx, 3.38, z); k.deco(ic, 'snow');
  }
  // snow drifts piled along walls and corners
  for (const [x, z, sx, sy, sz] of [[-27.5, 36, 5, 0.9, 2.4], [27.5, 36, 5, 0.9, 2.4], [-27.5, -36, 5, 0.9, 2.4], [27.5, -36, 5, 0.9, 2.4], [-14, 38, 4.5, 0.75, 1.8], [12, 38.2, 4, 0.7, 1.7], [-14, -38, 4.5, 0.75, 1.8], [12, -38.2, 4, 0.7, 1.7], [28.5, 0, 1.8, 0.75, 4], [-28.5, 0, 1.8, 0.75, 4], [-28, 17, 1.7, 0.65, 3.4], [28, -17, 1.7, 0.65, 3.4], [3.4, 36, 3.2, 0.6, 1.5], [-3.4, -36, 3.2, 0.6, 1.5]]) {
    const g = new THREE.SphereGeometry(1, 12, 7); g.scale(sx, sy, sz); g.translate(x, 0.05, z); k.deco(g, 'snow');
  }
  // warm platform / yard lamps
  k.lampPost(-4.5, 8.6, { h: 6.6, dir: 0, light: 14, dist: 20, glowOpacity: 0.8, size: 2.6 });
  k.lampPost(4.5, -8.6, { h: 6.6, dir: Math.PI, light: 14, dist: 20, glowOpacity: 0.8, size: 2.6 });
  k.lampPost(-4.5, -15.5, { h: 6.2, dir: 0, glowOpacity: 0.65, size: 2.1 });
  k.lampPost(4.5, 15.5, { h: 6.2, dir: Math.PI, glowOpacity: 0.65, size: 2.1 });
  k.lampPost(-12, 22, { h: 6.8, dir: 0, cool: false, glowOpacity: 0.6, size: 2.2 });
  k.lampPost(12, -22, { h: 6.8, dir: Math.PI, glowOpacity: 0.6, size: 2.2 });
  // lit windows on the warehouse and control sheds
  for (let z = -9; z <= 9; z += 3.6) k.decoBox(0.06, 0.62, 1.8, -13.83, 4.25, z, 'windowCool');
  k.decoBox(0.06, 0.95, 1.75, -13.82, 1.58, 0, 'windowGlow');
  k.decoBox(0.06, 0.95, 1.75, -27.83, 1.58, 0, 'windowCool');
  for (const s of [-1, 1]) {
    k.decoBox(1.75, 0.95, 0.06, 21, 1.58, s * 22.8, 'windowGlow');
    k.decoBox(0.06, 0.9, 1.5, 19.43, 1.6, s * 27.2, 'windowGlow');
    for (let zz = -1.8; zz <= 1.8; zz += 1.8) k.decoBox(1.8, 0.55, 0.06, 21.5 + zz, 4.0, s * 10.2, 'windowCool');
  }
  // roof vents and pipes on the warehouse
  for (const z of [-7, 0, 7]) { k.decoBox(1.2, 1.1, 1.2, -21, 5.9, z, 'steel'); k.decoBox(1.5, 0.18, 1.5, -21, 6.52, z, 'snow'); }
  k.pipe([-28.4, 5.55, -11], [-28.4, 5.55, 11], 0.14, 'steel');
  // parked snowed-in freight train beyond the walls
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const cx = -18 + i * 13.6, cz = s * 47.5;
      k.decoBox(12, 3.4, 3.0, cx, 2.4, cz, i === 1 ? 'rust' : i % 2 ? 'cloth1' : 'metal');
      k.decoBox(12.1, 0.34, 3.1, cx, 4.22, cz, 'snow');
      for (const dx of [-4.4, 4.4]) k.decoBox(1.8, 1.1, 3.1, cx + dx, 0.55, cz, 'dark');
    }
    k.decoBox(3.6, 8.5, 8, s > 0 ? 32 : -34, 4.25, s * 48, 'rust');
    k.decoBox(3.8, 0.5, 8.2, s > 0 ? 32 : -34, 8.7, s * 48, 'snow');
  }
  // snow-dusted pine forest and snowy peaks
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 + 0.1, r = 138 + (i % 4) * 20;
    const rad = 46 + (i % 5) * 11, hgt = 34 + (i % 6) * 9;
    const c = new THREE.ConeGeometry(rad, hgt, 8);
    c.rotateY(a * 1.3 + i * 0.7); c.scale(1.35, 1, 0.9);
    c.translate(Math.cos(a) * r, hgt / 2 - 4, Math.sin(a) * r);
    k.deco(c, i % 2 ? 'far' : 'slate');
  }
  for (let i = 0; i < 44; i++) {
    const a = (i / 44) * Math.PI * 2 + 0.13, r = 49 + ((i * 7) % 30);
    k.tree(Math.cos(a) * r, Math.sin(a) * r * 1.18, 'pine', 0.9 + (i % 6) * 0.11, false);
  }

  for (const [x, z] of [[-24, 37], [-12, 37], [0, 37.5], [12, 37], [24, 37.5], [-20, 26], [14, 29], [3.5, 20], [18, 14], [-10, 5], [12, -2.5]]) k.spawnPair(x, z);
}

export const MAPS = {
  dock: {
    id: 'dock', name: 'Dry Dock', desc: 'Three-lane container yard', halfW: 30, halfD: 40,
    theme: {
      // golden-hour harbour
      skyTop: 0x2b5c96, skyMid: 0x8cb6df, horizon: 0xffd39a, skyBottom: 0xa79b8c,
      sunDir: [0.46, 0.42, -0.66], sunSky: 0xffd6a0, sunGlow: 1.05, sunColor: 0xffe0b6, sunInt: 3.5,
      cloud: 0.55, cloudLit: 0xfff3e2, cloudShadow: 0x8096b6, cloudOpacity: 0.9, cloudScale: 0.78,
      fog: 0xdcc8ab, fogNear: 85, fogFar: 330, hemiSky: 0xd0e3f6, hemiGround: 0x8a7c68, hemiInt: 1.25,
      exposure: 1.1, envInt: 0.85, wallTex: 'concrete', wallColor: 0xefeae0, trimColor: 0x9a9489,
      floorTex: 'asphalt', floorTile: 15, floorColor: 0xd8d5ce, floorRough: 0.96, floorEnv: 0.65, floorNormal: 1.0,
      farColor: 0x8f96a6, skylineColor: 0x7d8aa0, metalColor: 0xb7c3cc, crateColor: 0xf2e6d4, paintColor: 0xe29a2f,
      bloom: 0.34, ao: 0.55, aoScale: 1.05, aoRadius: 0.5, vignette: 0.36, saturation: 1.1, contrast: 1.06,
      shadowTint: 0xdce8ff, highlightTint: 0xfff0d6, lift: 0.008
    },
    build: buildDock
  },
  outpost: {
    id: 'outpost', name: 'Outpost', desc: 'Sun-baked desert village', halfW: 32, halfD: 36,
    theme: {
      // sun-baked desert village
      skyTop: 0x2a6fb8, skyMid: 0x8dbfe8, horizon: 0xffe0ae, skyBottom: 0xd2b383,
      sunDir: [-0.46, 0.5, -0.56], sunSky: 0xfff0cc, sunGlow: 0.95, sunColor: 0xffe6c0, sunInt: 3.6,
      cloud: 0.4, cloudLit: 0xfffaf0, cloudShadow: 0x93a9c8, cloudOpacity: 0.85, cloudScale: 0.72,
      fog: 0xead2a8, fogNear: 70, fogFar: 280, haze: 0.22, hemiSky: 0xdcecff, hemiGround: 0xaa845c, hemiInt: 1.2,
      exposure: 1.08, envInt: 0.8, wallTex: 'adobe', wallColor: 0xf6e8cf, trimColor: 0xb08d64,
      floorTex: 'sand', floorTile: 12, floorColor: 0xfff3df, floorRough: 0.95, floorEnv: 0.45, floorNormal: 0.45,
      farColor: 0xd4b080, skylineColor: 0xc4a37a, foliageColor: 0x62823c, crateColor: 0xe6cfa8,
      cloth: [0xb43c2a, 0x2b6296, 0xd2a130, 0x3a8462], weather: 'dust', moteColor: 0xffe2b0,
      bloom: 0.4, ao: 0.5, aoScale: 1.0, aoRadius: 0.5, vignette: 0.34, saturation: 1.12, contrast: 1.05,
      shadowTint: 0xe0e4ff, highlightTint: 0xfff0d8, gradeTint: 0xfffdf8, lift: 0.008
    },
    build: buildOutpost
  },
  killhouse: {
    id: 'killhouse', name: 'Killhouse', desc: 'Close-quarters plywood training facility', halfW: 22, halfD: 28,
    theme: {
      // cool, brooding overcast training range
      skyTop: 0x4f6883, skyMid: 0x95acc2, horizon: 0xd3dde4, skyBottom: 0x7c8893,
      sunDir: [0.35, 0.68, 0.36], sunSky: 0xfff2dc, sunGlow: 0.35, sunColor: 0xeaf0fa, sunInt: 2.4,
      cloud: 0.8, cloudLit: 0xe9eff5, cloudShadow: 0x5d7088, cloudOpacity: 0.94, cloudScale: 0.95,
      fog: 0xb4c0ca, fogNear: 55, fogFar: 215, haze: 0.35, hemiSky: 0xd6e2ee, hemiGround: 0x756b5e, hemiInt: 1.35,
      exposure: 1.12, envInt: 0.85, wallTex: 'plywood', wallColor: 0xf4eee4, trimColor: 0x877b6c,
      floorTex: 'dirt', floorTile: 11, floorColor: 0xf2e7d8, floorRough: 0.97, floorEnv: 0.45, floorNormal: 0.9,
      foliageColor: 0x3a5534, metalColor: 0x919ba3, farColor: 0x7e8f9d, skylineColor: 0x74889a, crateColor: 0xf2e4cf,
      cloth: [0xb03a2a, 0x2c5d8e, 0xcf9f2e, 0x3d7a55], bloom: 0.3, ao: 0.55, aoScale: 1.05, bloomThreshold: 1.0,
      vignette: 0.38, saturation: 1.08, contrast: 1.06, shadowTint: 0xdbe6ff, highlightTint: 0xf6f4ee, lift: 0.01
    },
    build: buildKillhouse
  },
  whiteout: {
    id: 'whiteout', name: 'Whiteout', desc: 'Snowbound rail depot', halfW: 30, halfD: 40,
    theme: {
      // crisp winter daylight with low sun and drifting snow
      skyTop: 0x3f74ad, skyMid: 0x9dbfe0, horizon: 0xf6ead8, skyBottom: 0xd5e0eb,
      sunDir: [-0.36, 0.44, -0.64], sunSky: 0xffe8c8, sunGlow: 0.32, sunColor: 0xfff0da, sunInt: 2.6,
      cloud: 0.55, cloudLit: 0xffffff, cloudShadow: 0x8fa5c0, cloudOpacity: 0.88, cloudScale: 0.8,
      fog: 0xc9d8e8, fogNear: 46, fogFar: 215, haze: 0.22, hemiSky: 0xe6f0fb, hemiGround: 0xaab7c4, hemiInt: 1.2,
      exposure: 1.03, envInt: 0.85, wallTex: 'concrete', wallColor: 0xe2eaf3, trimColor: 0x99a6b5,
      floorTex: 'snow', floorTile: 12, floorColor: 0xffffff, floorRough: 0.9, floorEnv: 0.5, floorNormal: 0.85,
      metalColor: 0xa9bdd2, farColor: 0xb9c9dc, skylineColor: 0xa9bdd4, foliageColor: 0x34573f, crateColor: 0xf0ece6,
      cloth: [0xa43a2a, 0x2c5f96, 0xc89e30, 0x3a7a5a], weather: 'snow', snowCaps: true, moteColor: 0xeaf4ff,
      bloom: 0.22, bloomThreshold: 1.02, ao: 0.5, aoScale: 1.0, aoRadius: 0.5, vignette: 0.32, saturation: 1.06, contrast: 1.04,
      shadowTint: 0xd8e6ff, highlightTint: 0xfff4e4, lift: 0.004
    },
    build: buildWhiteout
  }
};

MAPS.city = {
  id: 'city', name: 'Midtown', desc: 'Large · city blocks, plaza and rooftops', halfW: 70, halfD: 90, large: true,
  theme: {
    // golden-hour downtown
    skyTop: 0x325d96, skyMid: 0x8aaed4, horizon: 0xffcb92, skyBottom: 0xa89a8a,
    sunDir: [0.6, 0.36, -0.58], sunSky: 0xffd09a, sunGlow: 0.85, sunColor: 0xffd6a2, sunInt: 3.3,
    cloud: 0.5, cloudLit: 0xffe9cc, cloudShadow: 0x7f8cab, cloudOpacity: 0.88, cloudScale: 0.68,
    fog: 0xe0c5a4, fogNear: 110, fogFar: 380, haze: 0.16, hemiSky: 0xd6e3f2, hemiGround: 0x8b7e6c, hemiInt: 1.12,
    exposure: 1.07, envInt: 0.85, wallTex: 'concrete', wallColor: 0xf2eee6, trimColor: 0x989288,
    floorTex: 'asphalt', floorTile: 15, floorColor: 0xdcd8d0, floorRough: 0.94, floorEnv: 0.7, floorNormal: 1.0,
    farColor: 0x8a90a2, skylineColor: 0x6e788e, crateColor: 0xe6d2ae, paintColor: 0xe09a30,
    bloom: 0.36, ao: 0.48, aoScale: 1.0, aoRadius: 0.55, vignette: 0.36, saturation: 1.12, contrast: 1.06,
    shadowTint: 0xdce4ff, highlightTint: 0xfff0d4, lift: 0.008
  },
  build: buildCity
};
MAPS.airbase = {
  id: 'airbase', name: 'Airbase', desc: 'Large · hangars, runway and control tower', halfW: 80, halfD: 95, large: true,
  theme: {
    // bright high-noon desert airfield
    skyTop: 0x2365b0, skyMid: 0x79b0e2, horizon: 0xf8dfb6, skyBottom: 0xcdb690,
    sunDir: [-0.46, 0.56, -0.5], sunSky: 0xfff4dc, sunGlow: 0.85, sunColor: 0xffe8c4, sunInt: 3.6,
    cloud: 0.44, cloudLit: 0xfffaf0, cloudShadow: 0x8ea8cc, cloudOpacity: 0.86, cloudScale: 0.66,
    fog: 0xe4d2ac, fogNear: 120, fogFar: 420, haze: 0.22, hemiSky: 0xd8e9fb, hemiGround: 0xa48c68, hemiInt: 1.15,
    exposure: 1.07, envInt: 0.8, wallTex: 'concrete', wallColor: 0xf4efe6, trimColor: 0xa39a8c,
    floorTex: 'sand', floorTile: 12, floorColor: 0xf8ecd6, floorRough: 0.95, floorEnv: 0.45, floorNormal: 0.5,
    farColor: 0xc6b086, skylineColor: 0xbfa985, crateColor: 0xead8b8, weather: 'dust', moteColor: 0xffe4b8, paintColor: 0xe0a030,
    bloom: 0.38, ao: 0.45, aoScale: 1.0, aoRadius: 0.55, vignette: 0.32, saturation: 1.1, contrast: 1.05,
    shadowTint: 0xdfe8ff, highlightTint: 0xfff2da, lift: 0.007
  },
  build: buildAirbase
};
MAPS.foundry = {
  id: 'foundry', name: 'Foundry', desc: 'Large · factory hall, silos and rail yard', halfW: 65, halfD: 85, large: true,
  theme: {
    // smoky industrial dusk with furnace glow
    skyTop: 0x27354f, skyMid: 0x727c94, horizon: 0xe89d66, skyBottom: 0x4b4644,
    sunDir: [0.56, 0.27, -0.48], sunSky: 0xffab68, sunGlow: 0.9, sunColor: 0xffb978, sunInt: 2.8,
    cloud: 0.62, cloudLit: 0xffc897, cloudShadow: 0x47506a, cloudOpacity: 0.86, cloudScale: 0.72, stars: 0.16,
    fog: 0x8a8086, fogNear: 70, fogFar: 270, haze: 0.22, hemiSky: 0xa9bbd4, hemiGround: 0x5f4d3e, hemiInt: 1.3,
    exposure: 1.1, envInt: 0.85, wallTex: 'concrete', wallColor: 0xe8dfd4, trimColor: 0x8c8178,
    floorTex: 'asphalt', floorTile: 14, floorColor: 0xc8bdb2, floorRough: 0.9, floorEnv: 0.8, floorNormal: 0.95,
    farColor: 0x5c5f6e, skylineColor: 0x4d5567, metalColor: 0xb2aaa0, paintColor: 0xdc9c34, crateColor: 0xead8be,
    moteColor: 0xffc890, bloom: 0.58, ao: 0.5, aoScale: 1.05, aoRadius: 0.55, vignette: 0.42, saturation: 1.12, contrast: 1.07,
    shadowTint: 0xd4ddff, highlightTint: 0xffe6c6, lift: 0.012
  },
  build: buildFoundry
};

export const MAP_ORDER = ['dock', 'outpost', 'killhouse', 'city', 'whiteout', 'foundry', 'airbase'];

export function buildMap(id, scene, physics, quality) {
  const def = MAPS[id] || MAPS.dock;
  const k = new MapBuilder(scene, physics, quality, def);
  k.buildSky();
  k.buildFloor();
  def.build(k);
  return k.finish();
}

// Large maps: a city district, an airbase and a foundry. Shared prop helpers
// keep the builders short; everything is axis-aligned so bots can navigate it.
import * as THREE from 'three';
import { TEX } from './mapkit.js';

const std = (o) => new THREE.MeshStandardMaterial(o);

function mats(k) {
  const c = TEX.concrete();
  const tint = (key, color, rough = 0.9, metal = 0.02) => k.mat(key, (() => { const m = std({ map: c, color, roughness: rough, metalness: metal }); m.bumpMap = c; m.bumpScale = 1.4; return m; })());
  tint('brick', 0xa5614a); tint('stucco', 0xdcd3bf); tint('slate', 0x6d7480); tint('sandstone', 0xc7b58e);
  tint('olive', 0x5d6446, 0.8, 0.15); tint('hangar', 0x8f9aa3, 0.55, 0.5); tint('rust', 0x8a4a2a, 0.7, 0.4);
  k.mat('sand', std({ color: 0xb09a6a, roughness: 1 }));
  k.mat('glass', std({ color: 0x1a2733, roughness: 0.12, metalness: 0.8 }));
  k.mat('tire', std({ color: 0x101012, roughness: 0.95 }));
  ['carA', 'carB', 'carC', 'carD', 'carE'].forEach((n, i) => k.mat(n, std({ color: [0x8c1f1f, 0x1f3f78, 0xc9c9c4, 0x2b2d30, 0xb08a1f][i], roughness: 0.35, metalness: 0.6 })));
  k.mat('jet', std({ color: 0x7f8891, roughness: 0.4, metalness: 0.7 }));
  k.mat('lampglow', new THREE.MeshBasicMaterial({ color: 0xfff1c4 }));
  k.mat('asph', std({ map: TEX.asphalt(), color: 0x8e8e90, roughness: 0.95 }));
  k.mat('walk', std({ map: c, color: 0xb3afa7, roughness: 0.95 }));
}

const line = (k, x, z, w, d) => { const g = new THREE.PlaneGeometry(w, d); g.rotateX(-Math.PI / 2); g.translate(x, 0.03, z); k.deco(g, 'line'); };
const road = (k, x0, z0, x1, z1, mark = true) => {
  k.decoBox(x1 - x0, 0.03, z1 - z0, (x0 + x1) / 2, 0.015, (z0 + z1) / 2, 'asph');
  if (!mark) return;
  if (z1 - z0 > x1 - x0) for (let z = z0 + 2; z < z1 - 3; z += 6) line(k, (x0 + x1) / 2, z + 1.5, 0.25, 3);
  else for (let x = x0 + 2; x < x1 - 3; x += 6) line(k, x + 1.5, (z0 + z1) / 2, 3, 0.25);
};
const walk = (k, x0, z0, x1, z1) => k.decoBox(x1 - x0, 0.1, z1 - z0, (x0 + x1) / 2, 0.05, (z0 + z1) / 2, 'walk');

function lamp(k, x, z, h = 6) {
  k.decoBox(0.14, h, 0.14, x, h / 2, z, 'dark');
  k.decoBox(1.1, 0.12, 0.2, x, h, z, 'dark');
  k.decoBox(0.4, 0.1, 0.25, x, h - 0.1, z, 'lampglow');
  k.solid(x - 0.1, 0, z - 0.1, x + 0.1, h, z + 0.1, 'dark', 'pole', { minimap: false });
}

function car(k, x, z, alongZ = true, mat = 'carA', big = false) {
  const w = big ? 2.5 : 1.9, l = big ? 9 : 4.3, h = big ? 3.0 : 1.05;
  const [hx, hz] = alongZ ? [w, l] : [l, w];
  k.solid(x - hx / 2, 0.28, z - hz / 2, x + hx / 2, h, z + hz / 2, mat, 'vehicle');
  if (!big) {
    const cw = alongZ ? w * 0.9 : l * 0.5, cd = alongZ ? l * 0.5 : w * 0.9;
    k.decoBox(cw, 0.55, cd, x, h + 0.27, z - (alongZ ? 0.1 : 0), 'glass');
  } else k.decoBox(alongZ ? w + 0.05 : l * 0.9, 0.5, alongZ ? l * 0.9 : w + 0.05, x, h - 0.9, z, 'glass');
  for (const sx of [-1, 1]) for (const sz of [-0.34, 0.34]) {
    const wx = alongZ ? sx * (w / 2) : sz * 2 * l * 0.5 * 0.9, wz = alongZ ? sz * l * 0.9 : sx * (w / 2);
    k.decoBox(alongZ ? 0.22 : 0.7, 0.7, alongZ ? 0.7 : 0.22, x + wx, 0.35, z + wz, 'tire');
  }
}

function sandbags(k, x, z, alongX, len = 3.5, h = 1.15) { k.barrier(x, z, alongX, len, h, 0.9, 'sand'); }

function cylinder(k, x, z, r, h, key, type = 'tank') {
  k.physics.addBox(x - r * 0.8, 0, z - r * 0.8, x + r * 0.8, h, z + r * 0.8, { type });
  k.rects.push({ minX: x - r, minZ: z - r, maxX: x + r, maxZ: z + r, h, type: 'container' });
  const g = new THREE.CylinderGeometry(r, r, h, 20); g.translate(x, h / 2, z); k.deco(g, key);
  const cap = new THREE.CylinderGeometry(r * 0.96, r, 0.5, 20); cap.translate(x, h + 0.25, z); k.deco(cap, 'dark');
}

// A one-storey shell (collidable walls, doors, windows, roof, interior) with an
// optional tall block above it for skyline and a rooftop kit.
function building(k, cx, cz, w, d, o = {}) {
  const h = o.h ?? 3.4, key = o.key ?? 'stucco';
  k.room(cx, cz, w, d, { h, thick: 0.35, key, roof: true, roofKey: o.roofKey ?? 'slate', lintel: 2.7, doors: o.doors || {} });
  const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2;
  // interior partition + furniture
  if (o.rooms !== false && w >= 12 && d >= 12) {
    const px = cx + (o.split ?? 0);
    k.wall(px, z0 + 0.2, px, z1 - 0.2, { h, thick: 0.25, key, lintel: 2.7, gaps: [{ at: d * 0.3, w: 2.2 }, { at: d * 0.75, w: 2.2 }] });
    k.wall(x0 + 0.2, cz, px, cz, { h, thick: 0.25, key, lintel: 2.7, gaps: [{ at: (px - x0) * 0.5, w: 2.2 }] });
    k.crate(x0 + 2, z0 + 2, 1.0); k.crate(x1 - 2, z1 - 2, 1.1); k.crate(px + 2.2, z0 + 1.8, 0.9);
    k.solid(x1 - 4.5, 0, cz - 1, x1 - 1.5, 0.85, cz + 0.4, 'wood', 'barrier', { minimap: false });
    k.solid(x0 + 1.2, 0, z1 - 4, x0 + 2.0, 1.9, z1 - 1.2, 'dark', 'rack', { minimap: false });
  }
  // upper floors as a solid block (nobody can enter) with window bands
  if (o.tall) {
    const top = 3.65 + o.tall;
    k.solid(x0 - 0.1, 3.65, z0 - 0.1, x1 + 0.1, top, z1 + 0.1, key, 'wall', { minimap: false });
    for (let y = 4.9; y < top - 0.6; y += 2.6) {
      k.decoBox(w - 2.4, 1.2, 0.1, cx, y, z0 - 0.15, 'glass'); k.decoBox(w - 2.4, 1.2, 0.1, cx, y, z1 + 0.15, 'glass');
      k.decoBox(0.1, 1.2, d - 2.4, x0 - 0.15, y, cz, 'glass'); k.decoBox(0.1, 1.2, d - 2.4, x1 + 0.15, y, cz, 'glass');
    }
    k.decoBox(w + 0.6, 0.5, d + 0.6, cx, top + 0.25, cz, 'trim');
    k.solid(cx - 2, top + 0.5, cz - 1.5, cx + 2, top + 2, cz + 1.5, 'dark', 'roof', { minimap: false });
  } else {
    // low-rise parapet + roof clutter
    for (const [bx, bz, bw, bd] of [[cx, z0, w, 0.25], [cx, z1, w, 0.25], [x0, cz, 0.25, d], [x1, cz, 0.25, d]]) k.decoBox(bw, 0.5, bd, bx, h + 0.5, bz, 'trim');
    k.decoBox(2.2, 1.0, 1.6, cx - w * 0.2, h + 0.75, cz, 'steel'); k.decoBox(0.12, 3, 0.12, cx + w * 0.3, h + 1.7, cz + d * 0.2, 'dark');
  }
  // awning over each door that faces out
  if (o.awning) for (const s of Object.keys(o.doors || {})) {
    const at = (o.doors[s][0]?.at) || 0;
    if (s === 's') k.decoBox(3.6, 0.15, 1.4, cx + at, 2.9, z1 + 0.7, 'cloth0');
    if (s === 'n') k.decoBox(3.6, 0.15, 1.4, cx + at, 2.9, z0 - 0.7, 'cloth1');
    if (s === 'e') k.decoBox(1.4, 0.15, 3.6, x1 + 0.7, 2.9, cz + at, 'cloth2');
    if (s === 'w') k.decoBox(1.4, 0.15, 3.6, x0 - 0.7, 2.9, cz + at, 'cloth3');
  }
}

function outdoorScatter(k, spots) {
  for (const [t, x, z, a] of spots) {
    if (t === 'crate') k.crate(x, z, a || 1.2);
    else if (t === 'barrel') k.barrel(x, z);
    else if (t === 'bag') sandbags(k, x, z, !!a);
    else if (t === 'bar') k.barrier(x, z, !!a, 3.2, 1.1);
    else if (t === 'tree') k.tree(x, z, 'pine', a || 0.9);
    else if (t === 'lamp') lamp(k, x, z);
  }
}

// ====================================================================== CITY
export function buildCity(k) {
  mats(k);
  k.perimeter(7, 'concrete');
  // road network + sidewalks
  road(k, -7, -90, 7, 90);
  road(k, -70, 27, 70, 37); road(k, -70, -37, 70, -27);
  walk(k, 7, -90, 11, 90); walk(k, -11, -90, -7, 90);
  walk(k, -70, 37, 70, 40); walk(k, -70, 24, 70, 27); walk(k, -70, -40, 70, -37); walk(k, -70, -27, 70, -24);
  for (let z = -84; z <= 84; z += 14) { if (Math.abs(Math.abs(z) - 32) < 8) continue; lamp(k, 9, z); lamp(k, -9, z + 7); }
  // plaza fountain
  cylinder(k, 0, 0, 3.6, 0.9, 'walk', 'barrier');
  k.decoBox(0.6, 2.2, 0.6, 0, 1.6, 0, 'stucco'); k.decoBox(2.2, 0.15, 2.2, 0, 2.7, 0, 'stucco');
  for (const [px, pz] of [[-8, -8], [8, 8], [-8, 8], [8, -8]]) { k.solid(px - 1.2, 0, pz - 1.2, px + 1.2, 0.6, pz + 1.2, 'concrete', 'barrier'); k.tree(px, pz, 'pine', 0.7, false); }

  // ----- west side
  building(k, -35, 62, 36, 40, { key: 'brick', tall: 9, doors: { e: [{ at: -8 }, { at: 8, type: 'window', w: 2 }], n: [{ at: 6 }], s: [{ at: -10 }, { at: 8 }] }, awning: true });
  building(k, -35, -62, 36, 40, { key: 'stucco', doors: { e: [{ at: 6 }], s: [{ at: -8 }], n: [{ at: 8 }, { at: -9 }], w: [{ at: 0, w: 3 }] }, awning: true });
  building(k, -46, 10, 24, 28, { key: 'sandstone', tall: 5, doors: { e: [{ at: -6 }, { at: 6 }], n: [{ at: 0 }], s: [{ at: 0 }] } });
  building(k, -22, -10, 14, 20, { key: 'brick', doors: { n: [{ at: 0 }], s: [{ at: 0 }], e: [{ at: 4 }], w: [{ at: -4 }] } });
  building(k, -22, 20, 14, 5.5, { key: 'stucco', rooms: false, doors: { e: [{ at: 0 }] } });
  // ----- east side
  building(k, 35, 62, 36, 40, { key: 'stucco', doors: { w: [{ at: 8 }, { at: -8 }], n: [{ at: -6 }], s: [{ at: 10 }, { at: -8 }] }, awning: true });
  building(k, 35, -62, 36, 40, { key: 'slate', roofKey: 'dark', tall: 13, doors: { w: [{ at: -6 }, { at: 8, type: 'window', w: 2 }], s: [{ at: 8 }], n: [{ at: -8 }] } });
  building(k, 46, -8, 24, 30, { key: 'brick', doors: { w: [{ at: 4 }, { at: -9 }], s: [{ at: 0 }], n: [{ at: 0 }] }, awning: true });
  building(k, 22, 12, 14, 20, { key: 'sandstone', doors: { n: [{ at: 0 }], s: [{ at: 0 }], w: [{ at: 4 }], e: [{ at: -4 }] } });
  building(k, 22, -22, 14, 5.5, { key: 'stucco', rooms: false, doors: { w: [{ at: 0 }] } });
  // rooftop access ramp on the low brick building
  k.ramp(-15, -9, -20.4, -18.4, 'z', 0, 0.01);

  // street life
  const cars = [[3.5, 55, 1, 'carA'], [-3.5, 41, 1, 'carC'], [3.5, 17, 1, 'carB'], [-3.5, -20, 1, 'carD'], [3.5, -45, 1, 'carE'], [-3.5, -68, 1, 'carA'], [3.5, 74, 1, 'carD'],
    [-20, 32, 0, 'carB'], [26, 32, 0, 'carC'], [-45, -32, 0, 'carE'], [50, -32, 0, 'carA'], [-58, 32, 0, 'carD'], [62, 32, 0, 'carB']];
  for (const [x, z, az, m] of cars) car(k, x, z, !!az, m);
  car(k, -3.5, -2, true, 'carC', true); // stranded bus
  outdoorScatter(k, [['bag', -4, 24, 1], ['bag', 4, 24, 1], ['bag', -4, -24, 1], ['bag', 4, -24, 1], ['bar', -14, 33, 1], ['bar', 14, 31, 1], ['bar', -14, -31, 1], ['bar', 14, -33, 1],
    ['barrel', -14, 6], ['barrel', 14, -10], ['barrel', 30, 22], ['barrel', -30, -24], ['barrel', 60, -42], ['barrel', -60, 44],
    ['crate', -62, 60], ['crate', -62, 62.4, 1.0], ['crate', 62, -60], ['crate', 60.6, -60, 1.0], ['crate', -60, -20], ['crate', 62, 20],
    ['tree', -62, 12], ['tree', -62, -12], ['tree', 62, 4], ['tree', 62, -22], ['tree', -62, 80], ['tree', 62, -80]]);
  for (const s of [-1, 1]) { // alley dumpsters and stacks behind the big blocks
    k.solid(-59, 0, s * 45 - 0.9, -57.4, 1.3, s * 45 + 0.9, 'rust', 'barrier'); k.solid(58, 0, s * 52 - 0.9, 59.6, 1.3, s * 52 + 0.9, 'rust', 'barrier');
    k.container(-64, 0, s * 66, false, 0x2d4f7c); k.container(64, 0, -s * 70, false, 0x8a3324);
  }
  for (const [x, z] of [[0, 86], [-4, 86], [4, 86], [-10, 84], [10, 84], [-62, 76], [62, 76], [-62, 52], [62, 56], [0, 80], [-6, 80], [6, 80]]) k.spawnPair(x, z);
}

// ==================================================================== AIRBASE
export function buildAirbase(k) {
  mats(k);
  k.perimeter(5, 'concrete');
  // runway + taxiways
  road(k, -11, -92, 11, 92, false);
  for (let z = -88; z < 88; z += 14) line(k, 0, z + 3, 0.6, 7);
  for (const s of [-1, 1]) line(k, s * 9.6, 0, 0.3, 184);
  road(k, 11, 38, 62, 48, false); road(k, -62, -48, -11, -38, false); road(k, 11, -48, 62, -38, false); road(k, -62, 38, -11, 48, false);
  for (let x = 14; x < 60; x += 8) { line(k, x, 43, 4, 0.3); line(k, -x, -43, 4, 0.3); line(k, x, -43, 4, 0.3); line(k, -x, 43, 4, 0.3); }

  // hangars (open ends face the runway)
  const hangar = (cx, cz, faceX) => {
    const w = 30, d = 22, h = 7.5;
    const doors = faceX > 0 ? { e: [{ at: 0, w: 16 }], n: [{ at: 8 }], s: [{ at: -8 }] } : { w: [{ at: 0, w: 16 }], n: [{ at: -8 }], s: [{ at: 8 }] };
    k.room(cx, cz, d, w, { h, thick: 0.4, key: 'hangar', roof: true, roofKey: 'hangar', lintel: 6.5, doors: { ...doors } });
    k.decoBox(d + 1, 0.8, w + 1, cx, h + 0.7, cz, 'trim');
    for (let i = -3; i <= 3; i++) k.decoBox(0.5, 0.2, w, cx + i * 3, h + 0.35, cz, 'steel');
    // interior: workshop benches, tool racks, an engine on a stand
    k.solid(cx - 3, 0, cz - 9, cx + 3, 1.0, cz - 7.5, 'steel', 'rack', { minimap: false });
    k.solid(cx - 3, 0, cz + 7.5, cx + 3, 1.0, cz + 9, 'steel', 'rack', { minimap: false });
    k.crate(cx - faceX * 7, cz - 3, 1.4); k.crate(cx - faceX * 7, cz + 3, 1.0); k.barrel(cx - faceX * 8, cz + 6);
    k.solid(cx - 1.2, 0, cz - 1.2, cx + 1.2, 1.6, cz + 1.2, 'rust', 'vehicle');
  };
  hangar(-48, 60, 1); hangar(48, -60, -1); hangar(-48, -20, 1); hangar(48, 20, -1);

  // parked aircraft: low collider, fuselage + wings + tail as decoration
  const plane = (x, z) => {
    k.solid(x - 1.1, 0.5, z - 7, x + 1.1, 2.5, z + 7, 'jet', 'vehicle');
    const fus = new THREE.CylinderGeometry(1.15, 0.7, 14, 12); fus.rotateX(Math.PI / 2); fus.translate(x, 1.6, z); k.deco(fus, 'jet');
    const nose = new THREE.ConeGeometry(0.7, 3, 12); nose.rotateX(Math.PI / 2); nose.translate(x, 1.6, z + 8.5); k.deco(nose, 'jet');
    k.decoBox(11, 0.15, 3.6, x, 1.4, z + 1, 'jet'); k.decoBox(4.4, 0.15, 2, x, 1.9, z - 6, 'jet'); k.decoBox(0.15, 2.4, 2.2, x, 3.1, z - 6, 'jet');
    for (const sx of [-1, 1]) k.decoBox(0.5, 0.5, 2.6, x + sx * 2.6, 0.7, z + 1, 'dark');
  };
  for (const [x, z] of [[-24, 36], [24, -36], [-26, -8], [26, 6], [-24, 74], [24, -76]]) plane(x, z);

  // control tower + ops building
  building(k, 42, 4, 12, 12, { key: 'concrete', tall: 12, doors: { w: [{ at: 0 }], s: [{ at: 0 }] }, rooms: false });
  k.decoBox(14, 2.2, 14, 42, 18.2, 4, 'glass'); k.decoBox(15, 0.5, 15, 42, 19.5, 4, 'dark'); k.decoBox(0.15, 4, 0.15, 44, 21.8, 4, 'steel');
  building(k, 56, 12, 14, 16, { key: 'olive', roofKey: 'olive', doors: { w: [{ at: -4 }], n: [{ at: 0 }] } });
  building(k, -56, -50, 16, 14, { key: 'olive', roofKey: 'olive', doors: { e: [{ at: 0 }], s: [{ at: 4 }] } });
  building(k, -56, 18, 14, 22, { key: 'sandstone', doors: { e: [{ at: 0 }, { at: -6, type: 'window', w: 2 }], n: [{ at: 0 }] } });
  building(k, 56, 70, 18, 14, { key: 'sandstone', doors: { w: [{ at: 0 }], n: [{ at: -5 }] } });
  building(k, -56, -78, 16, 12, { key: 'olive', roofKey: 'olive', doors: { e: [{ at: 0 }], n: [{ at: 0 }] } });
  // fuel depot
  for (const [x, z] of [[-60, 40], [-60, 50], [-50, 45]]) cylinder(k, x, z, 3.4, 5, 'hangar');
  for (const [x, z] of [[58, -36], [58, -44], [50, -40]]) cylinder(k, x, z, 3.4, 5, 'hangar');
  // radar dish on a pylon beside the runway
  k.solid(-17, 0, -3, -13, 6, 1, 'concrete', 'pillar');
  const dish = new THREE.SphereGeometry(3, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2); dish.rotateX(Math.PI / 3); dish.translate(-15, 7, -1); k.deco(dish, 'jet');
  // defensive positions: sandbag nests & hesco walls along the runway edges
  for (const s of [-1, 1]) {
    for (const z of [-62, -30, 0, 30, 62]) { sandbags(k, s * 14, z, false, 4.5); sandbags(k, s * 14 - s * 2.4, z + 2.5, true, 3.2); }
    for (const x of [-68, 68]) k.barrier(x - s * 0, s * 20, false, 8, 1.6, 1.2, 'sand');
    k.barrier(s * 30, 56, true, 8, 1.6, 1.2, 'sand'); k.barrier(s * 30, -56, true, 8, 1.6, 1.2, 'sand');
    car(k, s * 36, 28, false, 'olive', false); car(k, s * 22, -50, true, 'olive', false);
    k.container(s * 32, 0, -4, false, 0x5a6670); k.container(s * 32, 0, 14, false, 0x3d6b3a);
  }
  car(k, 30, 60, true, 'olive', true); car(k, -30, -64, true, 'olive', true);
  outdoorScatter(k, [['barrel', -14, 20], ['barrel', 14, -20], ['barrel', 36, -14], ['barrel', -36, 14], ['crate', 20, 70], ['crate', 21.4, 70, 1.0], ['crate', -20, -70], ['crate', -21.4, -70, 1.0],
    ['crate', 46, 44], ['crate', -46, -44], ['lamp', 12.5, 30], ['lamp', -12.5, -30], ['lamp', 12.5, -60], ['lamp', -12.5, 60], ['tree', -72, 0], ['tree', 72, 30], ['tree', -72, -60]]);
  for (const [x, z] of [[0, 90], [-5, 90], [5, 90], [-9, 86], [9, 86], [-20, 88], [20, 88], [-64, 80], [64, 80], [-36, 84], [36, 84], [-5, 84], [5, 84]]) k.spawnPair(x, z);
}

// =================================================================== FOUNDRY
export function buildFoundry(k) {
  mats(k);
  k.perimeter(6, 'concrete');
  road(k, -65, -8, 65, 8, false); // the central yard apron
  walk(k, -65, 8, 65, 11); walk(k, -65, -11, 65, -8);
  // main factory hall
  const hall = (cx, cz, w, d, h) => {
    k.room(cx, cz, w, d, { h, thick: 0.5, key: 'rust', roof: true, roofKey: 'hangar', lintel: 5.5,
      doors: { n: [{ at: -9, w: 6 }, { at: 9, w: 6 }], s: [{ at: -9, w: 6 }, { at: 9, w: 6 }], e: [{ at: 0, w: 4 }], w: [{ at: 0, w: 4 }] } });
    // sawtooth roof ribs
    for (let x = cx - w / 2 + 3; x < cx + w / 2; x += 6) k.decoBox(0.4, 1.6, d, x, h + 1.2, cz, 'steel');
    // machine lines
    for (const dz of [-14, -5, 5, 14]) for (const dx of [-11, 0, 11]) {
      k.solid(cx + dx - 2.2, 0, cz + dz - 1.2, cx + dx + 2.2, 1.7, cz + dz + 1.2, dz % 2 ? 'steel' : 'paint', 'rack', { minimap: true });
      k.decoBox(1.2, 1.2, 1.2, cx + dx + 0.5, 2.3, cz + dz, 'dark');
    }
    // overhead gantry rails + hook block
    k.decoBox(w - 1, 0.5, 0.5, cx, h - 1.2, cz - d / 2 + 1.2, 'steel'); k.decoBox(w - 1, 0.5, 0.5, cx, h - 1.2, cz + d / 2 - 1.2, 'steel');
    k.decoBox(0.7, 0.7, d - 2, cx + 6, h - 1.0, cz, 'paint'); k.decoBox(0.25, 2.2, 0.25, cx + 6, h - 2.3, cz + 3, 'dark');
    // elevated catwalk (player reachable, bots stay on the floor)
    const cw = cx - w / 2 + 1.6;
    k.solid(cw - 1, 3.0, cz - d / 2 + 3, cw + 1, 3.2, cz + d / 2 - 3, 'steel', 'platform', { minimap: false });
    k.ramp(cw - 1, cw + 1, cz + d / 2 - 3 - 0.01, cz + d / 2 - 0.4, 'z', 3.2, 0.2);
    k.decoBox(0.1, 1, d - 6, cw - 1, 3.7, cz, 'steel'); k.decoBox(0.1, 1, d - 6, cw + 1, 3.7, cz, 'steel');
  };
  hall(0, 0, 44, 40, 8);
  // silos and tanks
  for (const [x, z] of [[-52, 52], [-44, 58], [-52, 64], [-44, 70]]) cylinder(k, x, z, 3.8, 14, 'hangar');
  k.solid(-56, 8, 48, -40, 8.4, 74, 'steel', 'roof', { minimap: false, collide: false });
  for (const [x, z] of [[50, -54], [50, -64], [42, -59]]) cylinder(k, x, z, 3.6, 9, 'rust');
  cylinder(k, 52, 56, 2.6, 34, 'brick'); // smokestack
  cylinder(k, -52, -56, 2.6, 30, 'brick');
  // pipe racks (walk under)
  for (const [x0, z0, z1] of [[-26, 24, 84], [26, -84, -24]]) {
    for (let z = z0; z <= z1; z += 8) { k.solid(x0 - 0.2, 0, z - 0.2, x0 + 0.2, 4.6, z + 0.2, 'steel', 'pillar', { minimap: false }); k.decoBox(2.6, 0.2, 0.3, x0, 4.5, z, 'steel'); }
    for (const dx of [-0.8, 0, 0.8]) k.solid(x0 + dx - 0.25, 4.2, z0, x0 + dx + 0.25, 4.7, z1, 'paint', 'roof', { minimap: false });
  }
  // offices & sheds
  building(k, -42, 28, 20, 16, { key: 'brick', roofKey: 'dark', doors: { e: [{ at: -3 }], s: [{ at: 4 }], n: [{ at: -4 }] }, awning: true });
  building(k, 42, -28, 20, 16, { key: 'brick', roofKey: 'dark', doors: { w: [{ at: 3 }], n: [{ at: -4 }], s: [{ at: 4 }] }, awning: true });
  building(k, 42, 30, 16, 12, { key: 'stucco', tall: 6, doors: { w: [{ at: 0 }], n: [{ at: 0 }] } });
  building(k, -42, -30, 16, 12, { key: 'stucco', tall: 6, doors: { e: [{ at: 0 }], s: [{ at: 0 }] } });
  building(k, 0, 70, 18, 10, { key: 'olive', roofKey: 'olive', doors: { n: [{ at: -4 }, { at: 4 }] } });
  building(k, 0, -70, 18, 10, { key: 'olive', roofKey: 'olive', doors: { s: [{ at: -4 }, { at: 4 }] } });
  // container yard (two stacks each end)
  const cols = [0x8a3324, 0x2d4f7c, 0x3d6b3a, 0xb5651d, 0x6f7378, 0x2f6f6f];
  for (const s of [-1, 1]) {
    let ci = s > 0 ? 0 : 3;
    for (const x of [-22, -14, 14, 22]) for (const z of [34, 42]) { k.container(x, 0, s * z, false, cols[ci++ % 6]); if ((x + z) % 3 === 0) k.container(x, 2.6, s * z, false, cols[ci++ % 6]); }
    k.container(-58, 0, s * 20, true, cols[2]); k.container(58, 0, -s * 24, true, cols[4]);
  }
  // rail spur
  for (const tx of [-58, 58]) {
    for (const dx of [-0.72, 0.72]) k.decoBox(0.08, 0.14, 150, tx + dx, 0.07, 0, 'steel');
    for (let z = -74.5; z <= 74.5; z += 0.9) k.decoBox(2.2, 0.08, 0.24, tx, 0.04, z, 'bark');
  }
  k.solid(-59.3, 0.4, -12, -56.7, 2.4, -2, 'rust', 'vehicle'); k.solid(-59.3, 0.4, 2, -56.7, 2.4, 12, 'rust', 'vehicle');
  k.solid(56.7, 0.4, -12, 59.3, 2.4, -2, 'steel', 'vehicle'); k.solid(56.7, 0.4, 2, 59.3, 2.4, 12, 'steel', 'vehicle');
  car(k, -33, 12, false, 'carE', false); car(k, 33, -12, false, 'carB', false); car(k, 12, 60, true, 'carD', true); car(k, -12, -60, true, 'carC', true);
  outdoorScatter(k, [['barrel', -18, 20], ['barrel', -18, 22], ['barrel', 18, -20], ['barrel', 18, -22], ['barrel', 34, 50], ['barrel', -34, -50], ['crate', 8, 52], ['crate', 8, 53.4, 1.0], ['crate', -8, -52], ['crate', -8, -53.4, 1.0],
    ['bag', -10, 20, 1], ['bag', 10, -20, 1], ['bag', 30, 14, 0], ['bag', -30, -14, 0], ['bar', 0, 26, 1], ['bar', 0, -26, 1], ['lamp', 12, 14], ['lamp', -12, -14], ['lamp', 24, 70], ['lamp', -24, -70], ['tree', 62, 40], ['tree', -62, -40]]);
  for (const [x, z] of [[0, 81], [-6, 81], [6, 81], [-14, 78], [14, 78], [-30, 78], [30, 78], [-62, 70], [62, 70], [-62, 56], [62, 56], [-36, 74]]) k.spawnPair(x, z);
}

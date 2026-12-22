// Old Town, Coral Bay and the Railyard, built from the kit in structures.js and props.js.
import * as THREE from 'three';
import { house, row, stairs, terrace, skyline, box } from './structures.js';
import { worldBox, mulberry } from './mapkit.js';
import { basics, paint } from './surfaces.js';
import * as P from './props.js';

const D = (at = 0, o = {}) => ({ at, ...o }), W = (at = 0, w = 1.6) => ({ at, w, type: 'window' });
export const paved = (k, x0, z0, x1, z1, y = 0.05) => { k.decoBox(x1 - x0, y, z1 - z0, (x0 + x1) / 2, y / 2, (z0 + z1) / 2, 'walk'); };
// mown grass with a few standing tufts
export function lawn(k, x0, z0, x1, z1, y = 0.055) {
  k.decoBox(x1 - x0, y, z1 - z0, (x0 + x1) / 2, y / 2, (z0 + z1) / 2, 'lawn'); if (k.quality.low) return; const r = mulberry((x0 * 31 + z0 * 17) | 0), n = Math.min(900, ((x1 - x0) * (z1 - z0) * 0.9) | 0), V = [], N = [], U = [], I = [];
  for (let i = 0; i < n; i++) { const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0), a = r() * 6.28, h = 0.07 + r() * 0.12; for (let q = 0; q < 3; q++) { const A = a + q * 2.1, dx = Math.cos(A) * 0.025, dz = Math.sin(A) * 0.025, l = V.length / 3; V.push(x - dz, y, z + dx, x + dz, y, z - dx, x + dx * 4, y + h, z + dz * 4); N.push(0, 1, 0, 0, 1, 0, 0, 1, 0); U.push(0, 0, 0, 0, 0, 0); I.push(l, l + 1, l + 2, l, l + 2, l + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); k.deco(g, 'foliageLight');
}
export const groundMats = (k) => { k.mat('asph', k.ground.material('asphalt', { color: 0xcfcdca, rough: 0.95, env: 0.6 })); k.mat('lawn', k.ground.material('grass', { color: k.theme.lawnColor ?? 0xffffff, rough: 1, env: 0.4 })); k.mat('walk', k.ground.material('pave', { color: k.theme.paveColor ?? 0xe6dcc8, rough: 0.95, env: 0.5 })); };
const dome = (k, x, y, z, r, key = 'chalk') => { const g = new THREE.SphereGeometry(r, 26, 12, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1, 1.12, 1); g.translate(x, y, z); k.deco(g, paint(k, key)); const c = new THREE.CylinderGeometry(r * 1.04, r * 1.06, r * 0.28, 26); c.translate(x, y, z); k.deco(c, paint(k, key)); k.pipe([x, y + r * 1.1, z], [x, y + r * 1.1 + 1.1, z], 0.05, 'steel', 6); };
// covered walk: a line of arches carrying a flat roof
export function arcade(k, x0, z0, x1, z1, h, key, side) {
  basics(k); paint(k, key); const ax = x1 - x0 > z1 - z0, L = ax ? x1 - x0 : z1 - z0, n = Math.max(2, Math.round(L / 3.4)), s = L / n, c = side === 's' ? z1 : side === 'n' ? z0 : side === 'e' ? x1 : x0, sg = side === 's' || side === 'e' ? -1 : 1, t = 0.5;
  for (let i = 0; i <= n; i++) { const a = (ax ? x0 : z0) + i * s, m = c + (sg * t) / 2; k.solid(ax ? a - 0.28 : m - t / 2, 0, ax ? m - t / 2 : a - 0.28, ax ? a + 0.28 : m + t / 2, h - 1.35, ax ? m + t / 2 : a + 0.28, key, 'pillar', { minimap: true }); if (ax) { box(k, 0.76, 0.18, t + 0.2, a, h - 1.3, m, 'trim'); box(k, 0.74, 0.3, t + 0.18, a, 0.15, m, 'trim'); } else { box(k, t + 0.2, 0.18, 0.76, m, h - 1.3, a, 'trim'); box(k, t + 0.18, 0.3, 0.74, m, 0.15, a, 'trim'); } }
  for (let i = 0; i < n; i++) {
    const w = s, r = (s - 0.56) / 2, sh = new THREE.Shape(); sh.moveTo(-w / 2, 0); sh.lineTo(-r, 0); sh.absellipse(0, 0, r, 1.0, Math.PI, 0, true); sh.lineTo(w / 2, 0); sh.lineTo(w / 2, 1.35); sh.lineTo(-w / 2, 1.35); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false, curveSegments: 12 }), q = g.attributes.position.count, id = new Uint32Array(q), uv = g.attributes.uv; for (let j = 0; j < q; j++) { id[j] = j; uv.setXY(j, uv.getX(j) / 3, uv.getY(j) / 3); } g.setIndex(new THREE.BufferAttribute(id, 1)); g.translate(0, h - 1.35, -t / 2); if (!ax) g.rotateY(Math.PI / 2);
    const a = (ax ? x0 : z0) + (i + 0.5) * s, m = c + (sg * t) / 2; g.translate(ax ? a : m, 0, ax ? m : a); k.deco(g, key);
  }
  k.physics.addBox(x0, h - 0.1, z0, x1, h + 0.25, z1, { type: 'roof' }); box(k, x1 - x0 + 0.3, 0.3, z1 - z0 + 0.3, (x0 + x1) / 2, h + 0.12, (z0 + z1) / 2, key); box(k, x1 - x0 + 0.5, 0.1, z1 - z0 + 0.5, (x0 + x1) / 2, h + 0.32, (z0 + z1) / 2, 'trim');
}

// ================================================================= OLD TOWN
export function buildOldtown(k) {
  basics(k); groundMats(k); k.perimeter(4.2, 'wall');
  const A = { vigas: true, t: 0.42, dep: 0.34, ww: 0.95, wh: 1.3, bay: 3.1, frame: 'frameWood', lintel: false, plinth: false, floor: 'floorTile', trim: 'sandstone', course: false, kit: 2, noKit: ['hatch'], doorKey: 'frameBlue' };
  const sh = ['frameBlue', 'frameGreen', 'frameWood'];
  // paved market square and the two streets that cross it
  paved(k, -15, -14, 15, 14); paved(k, -4, 14, 4, 60); paved(k, -4, -60, 4, -14); paved(k, -50, -3.2, -15, 3.2); paved(k, 15, -3.2, 50, 3.2);
  P.fountain(k, 0, 0, 3.0, 'sandstone');
  for (const s of [-1, 1]) {
    // arcades close the square on both long sides
    arcade(k, s > 0 ? 6 : -15, s > 0 ? 11 : -14, s > 0 ? 15 : -6, s > 0 ? 14 : -11, 3.5, 'sandstone', s > 0 ? 'n' : 's');
    P.stall(k, -8.5 * s, 7.6 * s, s > 0 ? 2 : 0, s > 0 ? 0 : 1, 'fruit'); P.stall(k, -12.2 * s, 3.8 * s, s > 0 ? 1 : 3, 2, 'pots'); P.stall(k, 9.2 * s, 4.6 * s, s > 0 ? 3 : 1, 3, 'cloth'); P.stall(k, 5.2 * s, -8.6 * s, s > 0 ? 0 : 2, s > 0 ? 2 : 0, 'fruit');
    P.cart(k, -4.6 * s, -10.6 * s, 1); P.pots(k, 13.6 * s, 8.6 * s, 3); P.rug(k, 9.4 * s, 7.4 * s, 2.4, 1.6, 1);
    // houses round the square
    house(k, 22.5 * s, 9.5 * s, 13, 11, { ...A, key: s > 0 ? 'stucco' : 'sandstone', floors: 1, shutter: sh[0], doors: { [s > 0 ? 'w' : 'e']: [D(-1 * s), W(3 * s)], [s > 0 ? 's' : 'n']: [D(2 * s)], [s > 0 ? 'n' : 's']: [D(-2.5 * s), W(3 * s)] }, walls: [['x', 0.5 * s, [2]]], use: ['shop', 'home'] });
    house(k, -23 * s, 10.5 * s, 14, 13, { ...A, key: 'stuccoPink', shutter: sh[1], doors: { [s > 0 ? 'e' : 'w']: [D(1 * s), W(-3.6 * s)], [s > 0 ? 'n' : 's']: [D(-2 * s)], [s > 0 ? 's' : 'n']: [D(3 * s), W(-3 * s)], [s > 0 ? 'w' : 'e']: [W(0)] }, walls: [['z', 0, [3]]], use: ['cafe', 'store'] });
    // side street blocks
    house(k, 40 * s, 10 * s, 12, 12, { ...A, key: 'stuccoYellow', floors: 1, shutter: sh[2], doors: { [s > 0 ? 'w' : 'e']: [D(1 * s)], [s > 0 ? 'n' : 's']: [D(0), W(4 * s)], [s > 0 ? 's' : 'n']: [D(-2 * s)] }, use: 'home', walls: [['z', 1 * s, [-3 * s]]] });
    house(k, -40 * s, 9.5 * s, 11, 11, { ...A, key: 'stucco', shutter: sh[0], doors: { [s > 0 ? 'e' : 'w']: [D(0)], [s > 0 ? 'n' : 's']: [D(-2.5 * s), W(2.5 * s)], [s > 0 ? 's' : 'n']: [W(0)] }, use: 'workshop' });
    // the long street towards each spawn, lined with houses
    house(k, 12 * s, 24 * s, 14, 10, { ...A, key: 'stuccoWhite', floors: 1, balcony: 3, shutter: sh[1], doors: { [s > 0 ? 'w' : 'e']: [D(0)], [s > 0 ? 'n' : 's']: [D(3 * s)], [s > 0 ? 'e' : 'w']: [D(1 * s)] }, use: 'home', walls: [['x', 1 * s, [0]]] });
    house(k, -11.5 * s, 26 * s, 13, 14, { ...A, key: 'sandstone', shutter: sh[2], doors: { [s > 0 ? 'e' : 'w']: [D(3 * s), W(-3 * s)], [s > 0 ? 'w' : 'e']: [D(-2 * s)], [s > 0 ? 's' : 'n']: [D(0)] }, use: ['shop', 'home'], walls: [['z', -1 * s, [-3 * s]]] });
    house(k, 12.5 * s, 42 * s, 13, 12, { ...A, key: 'stucco', shutter: sh[0], doors: { [s > 0 ? 'w' : 'e']: [D(-2 * s), W(3 * s)], [s > 0 ? 'n' : 's']: [D(1 * s)], [s > 0 ? 'e' : 'w']: [W(0)] }, use: 'cafe' });
    house(k, -12.5 * s, 45 * s, 13, 11, { ...A, key: 'stuccoYellow', floors: 1, shutter: sh[1], doors: { [s > 0 ? 'e' : 'w']: [D(0)], [s > 0 ? 'n' : 's']: [D(-3 * s)], [s > 0 ? 'w' : 'e']: [D(2 * s)] }, use: 'store', walls: [['x', -1 * s, [-2 * s]]] });
    // roofs you can fight from: low flat houses joined by steps
    const z0 = Math.min(22 * s, 30 * s), z1 = Math.max(22 * s, 30 * s), x0 = Math.min(28 * s, 38 * s), x1 = Math.max(28 * s, 38 * s);
    terrace(k, x0, z0, x1, z1, 2.7, { key: 'stucco', floor: 'floorTile', rail: 0.8, front: ['window', 'door'], shutter: 'frameBlue', gaps: { [s > 0 ? 'w' : 'e']: [Math.min(26 * s, 28.6 * s), Math.max(26 * s, 28.6 * s)] } });
    stairs(k, Math.min(23.4 * s, 28 * s), Math.max(23.4 * s, 28 * s), Math.min(26 * s, 28.6 * s), Math.max(26 * s, 28.6 * s), 'x', s > 0 ? 0 : 2.7, s > 0 ? 2.7 : 0, 'sandstone', false); P.pots(k, 36.6 * s, 23.2 * s, 2); k.crate(34 * s, 26.5 * s, 0.9, 2.7);
    const y0 = Math.min(20 * s, 28 * s), y1 = Math.max(20 * s, 28 * s), u0 = Math.min(-37 * s, -27 * s), u1 = Math.max(-37 * s, -27 * s);
    terrace(k, u0, y0, u1, y1, 2.7, { key: 'sandstone', floor: 'floorTile', rail: 0.8, front: ['door', 'window'], gaps: { [s > 0 ? 's' : 'n']: [Math.min(-35.6 * s, -33 * s), Math.max(-35.6 * s, -33 * s)] } });
    stairs(k, Math.min(-35.6 * s, -33 * s), Math.max(-35.6 * s, -33 * s), Math.min(28 * s, 32.6 * s), Math.max(28 * s, 32.6 * s), 'z', s > 0 ? 2.7 : 0, s > 0 ? 0 : 2.7, 'sandstone', false); k.crate(-30 * s, 24 * s, 1.0, 2.7);
    house(k, 35 * s, 43 * s, 12, 12, { ...A, key: 'stuccoPink', floors: 1, shutter: sh[0], doors: { [s > 0 ? 'w' : 'e']: [D(0)], [s > 0 ? 'n' : 's']: [D(2.5 * s), W(-3 * s)] }, use: 'home', walls: [['x', 1 * s, [2 * s]]] });
    house(k, -33 * s, 43 * s, 14, 11, { ...A, key: 'stucco', shutter: sh[2], doors: { [s > 0 ? 'e' : 'w']: [D(1 * s)], [s > 0 ? 'n' : 's']: [D(-3 * s), W(3 * s)], [s > 0 ? 's' : 'n']: [W(0)] }, use: ['store', 'workshop'], walls: [['x', 0, [-1 * s]]] });
    // edges of the town
    row(k, s > 0 ? 'n' : 's', 61.6 * s, -51, [[13, { key: 'stucco', floors: 1, ...A, front: ['window', 'door'] }], [11, { key: 'sandstone', floors: 2, ...A, front: ['door', 'window'] }], [14, { key: 'stuccoYellow', floors: 1, ...A, front: ['window', 'door', 'window'] }], [8, null], [15, { key: 'stuccoWhite', floors: 2, ...A, balcony: 2, front: ['door', 'window'] }], [12, { key: 'sandstone', floors: 1, ...A, front: ['window', 'door'] }], [13, { key: 'stuccoPink', floors: 2, ...A, front: ['window', 'door'] }], [16, { key: 'stucco', floors: 1, ...A, front: ['door', 'window'] }]], 5);
    row(k, s > 0 ? 'w' : 'e', 51.6 * s, -48, [[14, { key: 'stuccoYellow', floors: 1, ...A, front: ['door', 'window'] }], [12, { key: 'sandstone', floors: 2, ...A, front: ['window', 'door'] }], [13, { key: 'stucco', floors: 1, ...A, front: ['window', 'door'] }], [18, null], [13, { key: 'stuccoWhite', floors: 2, ...A, front: ['door', 'window'] }], [14, { key: 'sandstone', floors: 1, ...A, front: ['window', 'door'] }], [12, { key: 'stuccoPink', floors: 1, ...A, front: ['window', 'door'] }]], 4.5);
    // town gates in the gaps
    k.solid(48.4 * s - 0.6, 0, -5, 48.4 * s + 0.6, 6, -3.4, 'sandstone', 'pillar'); k.solid(48.4 * s - 0.6, 0, 3.4, 48.4 * s + 0.6, 6, 5, 'sandstone', 'pillar'); k.solid(48.4 * s - 0.7, 4.4, -3.4, 48.4 * s + 0.7, 6.2, 3.4, 'sandstone', 'roof', { minimap: false }); box(k, 0.2, 4.4, 6.8, 49.2 * s, 2.2, 0, paint(k, 'plankDark')); k.solid(49.1 * s - 0.1, 0, -3.4, 49.1 * s + 0.1, 4.4, 3.4, 'plankDark', 'wall');
    // cover and life in the streets
    P.overhead(k, -4.6, 20 * s, 5, 20.6 * s, 5.2, 'cloth', 6); P.overhead(k, -5, 31 * s, 5.4, 30 * s, 5.4, 'flags', 14); P.overhead(k, -6, 40 * s, 6, 40.5 * s, 4.7, 'cloth', 6); P.overhead(k, -15, -12 * s, 15, -11 * s, 5.8, 'lights', 14); P.shade(k, 31 * s, 0, 9, 7, 4.6, s > 0 ? 0 : 2); P.shade(k, -31 * s, 0, 8, 6.6, 4.6, s > 0 ? 3 : 1);
    P.cart(k, 1.8 * s, 34 * s, 0); P.cart(k, -29 * s, -1 * s, 1, false); P.hay(k, -2.2 * s, 24 * s, 1, 2); P.hay(k, 26 * s, 1.6 * s, 0, 2); k.barrier(2.0 * s, 19.6 * s, true, 3, 1.15, 0.9, 'sand'); k.barrier(-2 * s, 48 * s, true, 3.4, 1.15, 0.9, 'sand'); k.barrier(36 * s, -1.4 * s, false, 3, 1.15, 0.9, 'sand'); P.pallets(k, 21 * s, 18.6 * s, 6); P.drums(k, 4.8 * s, 37.4 * s, 3, 'plasticBlue');
    P.pots(k, -3.4 * s, 38 * s, 3); k.crate(24.6 * s, 34.6 * s, 1.2); k.crate(25.8 * s, 34.4 * s, 0.9); k.crate(-24 * s, 34 * s, 1.2); k.crate(-24 * s, 34 * s, 0.8, 1.2); k.barrel(-20.6 * s, 19.4 * s); k.barrel(30.6 * s, 17.6 * s); k.barrel(-45.6 * s, 30 * s); P.stall(k, -24.6 * s, 25 * s, s > 0 ? 1 : 3, 1, 'pots'); P.stall(k, 44 * s, 24 * s, s > 0 ? 3 : 1, 2, 'cloth'); P.well(k, 24 * s, 48 * s); P.pallets(k, -23 * s, 52 * s, 4, true);
    k.tree(5.6 * s, 13.4 * s + s * 2.2, 'palm', 0.85); k.tree(-24 * s, 1.0 * s + 19 * s, 'palm', 0.95); k.tree(44.6 * s, 34 * s, 'palm', 1.0); k.tree(24 * s, 41 * s, 'palm', 0.8); k.tree(-42.4 * s, 20 * s, 'palm', 0.9); k.tree(-22.4 * s, 47 * s, 'palm', 0.95); P.planter(k, 14 * s, -9.4 * s, 1.1, 2.6, 'bush', 'sandstone'); P.bench(k, -5.4 * s, 4.6 * s, s > 0 ? 3 : 1);
    for (const [x, z] of [[0, 55], [-3, 57], [3, 57], [-20, 55], [20, 56], [-28, 54], [28, 54], [-42, 50], [43, 50], [8, 52], [-7, 54], [40, 55], [-44, 40]]) k.spawn(x * s, z * s);
  }
  // old fortress and domes looking over the walls
  for (const [x, z, w, h] of [[-66, 40, 22, 13], [70, -30, 24, 15], [30, 84, 30, 12], [-34, -86, 28, 14]]) { box(k, w, h, w * 0.7, x, h / 2, z, paint(k, 'sandstone')); for (let i = -4; i <= 4; i++) for (const s of [-1, 1]) box(k, 1.1, 1.2, 0.8, x + (i * w) / 9, h + 0.5, z + s * w * 0.33, 'sandstone'); }
  dome(k, 70, 15, -30, 6.4, 'stuccoWhite'); dome(k, -66, 13, 40, 5.2, 'stuccoBlue'); dome(k, 30, 12, 84, 7, 'stuccoWhite');
  for (const [x, z, h] of [[84, -14, 30], [-78, 58, 27], [48, 88, 33]]) { const g = new THREE.CylinderGeometry(1.5, 2.1, h, 14); g.translate(x, h / 2, z); k.deco(g, 'sandstone'); const c = new THREE.CylinderGeometry(2.3, 2.0, 1.0, 14); c.translate(x, h * 0.86, z); k.deco(c, 'trim'); dome(k, x, h, z, 1.6, 'stuccoWhite'); }
  for (let i = 0; i < 46; i++) { const a = (i / 46) * 6.283 + 0.1, q = 1 + ((i * 7) % 5) * 0.12, w = 8 + ((i * 5) % 8), h = 4.5 + ((i * 3) % 6) * 1.4; const X = Math.cos(a) * 70 * q, Z = Math.sin(a) * 80 * q; box(k, w, h, w * 0.85, X, h / 2, Z, ['wall', 'sandstone', 'stucco'][i % 3]); box(k, w + 0.3, 0.4, w * 0.85 + 0.3, X, h, Z, 'trim'); }
  for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283 + 0.2, r = 150 + (i % 3) * 24, g = new THREE.CylinderGeometry(20 + (i % 4) * 8, 40 + (i % 4) * 9, 18 + (i % 5) * 8, 9); g.rotateY(i); g.translate(Math.cos(a) * r, 6, Math.sin(a) * r); k.deco(g, i % 2 ? 'far' : 'slate'); }
}

// ================================================================= CORAL BAY
export function buildResort(k) {
  basics(k); groundMats(k); const WD = k.W, DP = k.D;
  k.mat('sea', new THREE.MeshStandardMaterial({ color: 0x1d83a4, roughness: 0.12, metalness: 0.25, envMapIntensity: 1.25 })); k.mat('foam', new THREE.MeshStandardMaterial({ color: 0xeefaff, roughness: 0.8, transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  // open sea to the west: only an invisible edge there, garden walls on the other sides
  k.physics.addBox(-WD - 1, 0, -DP - 1, -WD, 8, DP + 1, { type: 'edge' }); k.deco(worldBox(330, 0.03, 420, -WD + 6 - 165, 0.035, 0, 20), 'sea'); for (let i = 0; i < 3; i++) for (let j = -5; j <= 5; j++) { const g = new THREE.PlaneGeometry(0.9 - i * 0.2, 13, 1, 8), p = g.attributes.position; for (let q = 0; q < p.count; q++) p.setX(q, p.getX(q) + Math.sin(p.getY(q) * 0.5 + j * 2 + i) * 0.5); g.rotateX(-Math.PI / 2); g.translate(-WD + 5.6 - i * 4.2, 0.06, j * 12.6); k.deco(g, 'foam'); }
  const wallE = (x0, z0, x1, z1) => { k.solid(x0, 0, z0, x1, 3.4, z1, paint(k, 'stuccoWhite'), 'perimeter'); box(k, x1 - x0 + 0.24, 0.16, z1 - z0 + 0.24, (x0 + x1) / 2, 3.48, (z0 + z1) / 2, paint(k, 'tileRed')); };
  wallE(-WD + 10, -DP - 1, WD + 1, -DP); wallE(-WD + 10, DP, WD + 1, DP + 1); wallE(WD, -DP, WD + 1, DP); for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) { const g = new THREE.DodecahedronGeometry(1.5 + (i % 3) * 0.6, 1); g.scale(1.2, 0.9, 1); g.rotateY(i * 1.7); g.translate(-WD + 1 + i * 1.8, 0.7, s * (DP - 0.2 + (i % 2) * 0.5)); k.deco(g, 'concrete'); } k.physics.addBox(-WD, 0, s > 0 ? DP - 1 : -DP - 1, -WD + 10, 8, s > 0 ? DP + 1 : -DP + 1, { type: 'edge' }); }
  // promenade, pool terrace and garden paths
  paved(k, -31, -DP, -25, DP); paved(k, -25, -17, 14, 17); paved(k, -25, -40, 40, -35); paved(k, -25, 35, 40, 40); paved(k, 14, -5, 40, 5);
  for (let z = -DP + 4; z < DP; z += 12) if (Math.abs(z) > 5) { k.lampPost(-25.4, z, { h: 4.6, dir: Math.PI, reach: 0.9, size: 1.5, glowOpacity: 0.35 }); }
  for (const s of [-1, 1]) for (const [a, b, c, d] of [[-25, 17, 40, 35], [-25, 40, 56, 64], [14, 5, 39, 17], [40, 17, 56, 40]]) lawn(k, a, s > 0 ? b : -d, c, s > 0 ? d : -b);
  // low sea wall with openings
  for (const [a, b] of [[-62, -44], [-38, -20], [-14, 14], [20, 38], [44, 62]]) { k.solid(-31.7, 0, a, -31.1, 0.95, b, 'stuccoWhite', 'barrier'); box(k, 0.8, 0.09, b - a + 0.1, -31.4, 0.99, (a + b) / 2, 'trim'); }
  // pools
  P.pool(k, -14, -9, -3, 4); P.pool(k, -1, 5, 7, 12); terrace(k, -1, -12, 7, -5, 0.4, { key: 'limestone', floor: 'plank', rail: 0, open: 'nsew' });
  const V = { pitch: true, roof: 'tileRed', frame: 'frameWhite', shutter: 'frameBlue', trim: 'chalk', floor: 'floorTile', lintel: false };
  // hotel along the east side: open lobby, tower above
  house(k, 47, 0, 16, 34, { key: 'stuccoWhite', floors: 5, fh: 3.1, h: 3.9, ww: 1.9, wh: 1.95, sill: 0.35, bay: 3.4, balcony: 1, trim: 'chalk', frame: 'frameDark', floor: 'floorTile', faces: 'nsw', cornice: false, doors: { w: [D(-10, { w: 2.6 }), W(-5, 2.6), D(0, { w: 3.4, awning: 'cloth1' }), W(5, 2.6), D(10, { w: 2.6 })], n: [D(-2)], s: [D(-2)] }, walls: [['z', -6, [-4]], ['z', 7, [-4]]], use: ['cafe', 'lobby', 'office'], sign: ['w', 'CORAL BAY HOTEL', '#fff4d8', 0, 4.35, 9] });
  for (const s of [-1, 1]) {
    // bars and bungalows round the pools
    house(k, 21 * s + (s < 0 ? 22 : 0), 22 * s, 13, 10, { ...V, key: s > 0 ? 'stuccoYellow' : 'stuccoPink', doors: { [s > 0 ? 'n' : 's']: [D(-2.5), W(3, 2.2)], w: [D(0)], e: [D(1.5 * s)], [s > 0 ? 's' : 'n']: [D(3)] }, use: ['cafe', 'store'], walls: [['x', 2, [1]]] });
    house(k, -11, 25 * s, 15, 10, { ...V, key: 'stuccoWhite', roof: 'tileBrown', doors: { [s > 0 ? 'n' : 's']: [D(-4), D(4), W(0, 2.4)], [s > 0 ? 's' : 'n']: [D(0)], w: [D(0)], e: [W(0)] }, use: ['shop', 'home'], walls: [['x', 0, [0]]] });
    // villas with gardens at each end
    house(k, -12, 50 * s, 14, 11, { ...V, key: 'stuccoBlue', floors: 1, doors: { [s > 0 ? 'n' : 's']: [D(2), W(-3.5, 1.8)], e: [D(0)], w: [D(-1 * s), W(3 * s)] }, use: ['home', 'bedroom'], walls: [['x', -1, [2 * s]]] });
    house(k, 12, 51 * s, 13, 11, { ...V, key: 'stuccoYellow', doors: { [s > 0 ? 'n' : 's']: [D(-2), W(3)], w: [D(0)], e: [D(1 * s)] }, use: ['home', 'bedroom'], walls: [['z', 0, [-3]]] });
    house(k, 36, 51 * s, 14, 12, { ...V, key: 'stuccoWhite', floors: 1, doors: { [s > 0 ? 'n' : 's']: [D(0), W(4.4), W(-4.4)], w: [D(0)] }, use: ['home', 'bedroom'], walls: [['x', 2.3, [2 * s]]] });
    house(k, 48, 28 * s, 13, 13, { ...V, key: 'stuccoPink', roof: 'tileBrown', doors: { w: [D(-2.5), W(3)], [s > 0 ? 'n' : 's']: [D(0)], [s > 0 ? 's' : 'n']: [D(-2)] }, use: ['office', 'store'], walls: [['z', 0, [-2]]] });
    for (const [x0, z0, x1, z1] of [[-21, 42, -20.2, 60], [3, 43.4, 3.8, 58], [22, 43, 22.8, 60], [-3, 43, 2, 43.8], [23, 43, 27, 43.8]]) P.hedge(k, x0, s > 0 ? z0 : -z1, x1, s > 0 ? z1 : -z0, 1.15);
    // beach
    for (let i = 0; i < 7; i++) { const z = s * (7 + i * 8), x = -39 + (i % 2) * 3.4; P.parasol(k, x, z, i % 2 ? 'cloth0' : 'cloth1'); P.lounger(k, x - 1.4, z, 3, i % 2 ? 'cloth0' : 'cloth2'); P.lounger(k, x - 1.2, z + 1.6, 3, 'cloth1'); }
    P.boat(k, -45, 18 * s, 1, 'plasticBlue'); P.boat(k, -43, 36 * s, 0, 'plasticRed'); P.boat(k, -44, 52 * s, 1, 'plasticWhite'); P.kiosk(k, -36, 27 * s, 1, s > 0 ? 'ICE CREAM' : 'SURF SHOP', s > 0 ? 'plasticWhite' : 'frameBlue'); P.watchtower(k, -40, 45 * s, 1, 3.4); k.crate(-35, 47 * s, 1.1); k.barrier(-37.4, 12 * s, false, 3, 1.1, 0.9, 'sand'); k.barrier(-36, 38 * s, true, 3, 1.1, 0.9, 'sand');
    // around the pools
    for (const [x, z, r] of [[-17, -6, 1], [-17, -2, 1], [-17, 2, 1], [9.6, 8, 3], [9.6, 11, 3]]) P.lounger(k, x, z * s, r, 'cloth1'); for (const [x, z, c] of [[-20, 8, 'cloth0'], [-20, 12.6, 'cloth2'], [10.6, 1.8, 'cloth0'], [3, 14.6, 'cloth1'], [-8, 14, 'cloth3']]) P.table(k, x, z * s, 0, { parasol: c, key: 'frameWhite' });
    P.planter(k, -23.8, 12 * s, 1.1, 4.2, 'bush'); P.planter(k, 16.5, 9.4 * s, 4.2, 1.1, 'bush'); P.planter(k, 28, 7 * s, 5, 1.2, 'bush'); P.planter(k, 34.6, 13 * s, 1.2, 5, 'bush'); P.planter(k, -2.4, 32.6 * s, 4, 1.2, 'bush'); P.planter(k, 14, 31.4 * s, 4, 1.2, 'bush');
    for (const [x, z, q] of [[-23, 17.6, 1], [-22, 33, 1.05], [-1, 18.4, 0.95], [11.6, 15.4, 1], [12, 31, 0.9], [33.6, 19, 1], [32, 33.4, 1.05], [-33.4, 8, 1.1], [-33.6, 33, 1.05], [-33.4, 56, 1.1], [25.6, 45, 1], [-1.4, 57, 1], [51, 40, 1], [38.4, 16.2, 0.95]]) k.tree(x, z * s, 'palm', q);
    P.bench(k, -26.2, 22 * s, 1); P.bench(k, -26.2, 46 * s, 1); P.trash(k, -26, 25 * s, 'frameBlue'); P.trash(k, 13.2, 6.4 * s, 'frameBlue'); P.vending(k, 38.2, 14.6 * s, 3, 'plasticBlue'); k.barrel(28, 28 * s); k.barrel(-4, 38.6 * s); k.crate(41, 38 * s, 1.2); k.crate(42.4, 38 * s, 1.0); k.crate(2, 31 * s, 1.1); P.overhead(k, -20, 15.6 * s, 12, 15.8 * s, 4.6, 'lights', 18); k.barrier(24, 1.6 * s + 0.4, false, 2.6, 1.1, 0.6); P.pallets(k, 29.6, 45 * s, 5); P.cart(k, 20, 33 * s, 1, false); k.barrier(-28, 6 * s, false, 3, 1.1, 0.6); k.barrier(-28, 40 * s, true, 3, 1.1, 0.6);
    for (const [x, z] of [[-28, 60], [-23, 61], [-35, 58], [-3, 61], [1, 60], [20, 60.5], [26, 61], [48, 58], [48, 46], [-44, 60], [44, 60], [-6, 41.4], [30, 41.6]]) k.spawn(x, z * s);
  }
  // headlands, islands and the town behind
  for (const [x, z, r, h] of [[-150, -170, 60, 26], [-90, 200, 80, 34], [-230, 40, 34, 14], [60, -190, 90, 44], [70, 190, 90, 40], [170, 20, 80, 50], [150, -110, 80, 42], [150, 120, 80, 46]]) { const g = new THREE.SphereGeometry(1, 18, 9, 0, 6.29, 0, 1.57); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const q = 1 + Math.sin(p.getX(i) * 7 + p.getZ(i) * 5 + x) * 0.13; p.setXYZ(i, p.getX(i) * q, p.getY(i) * q, p.getZ(i) * q); } g.scale(r, h, r * 0.8); g.computeVertexNormals(); g.translate(x, -1, z); k.deco(g, 'far'); }
  for (let i = 0; i < 26; i++) { const a = (i / 26) * 3.6 - 1.8, q = 1 + (i % 4) * 0.14; if (Math.cos(a) * 78 * q > 64 || Math.abs(Math.sin(a) * 88 * q) > 70) house(k, Math.round(Math.cos(a) * 78 * q), Math.round(Math.sin(a) * 88 * q), 10 + (i % 3) * 3, 9 + (i % 4) * 2, { closed: true, ...V, shutter: null, key: ['stuccoWhite', 'stuccoYellow', 'stuccoPink'][i % 3], floors: 1 + (i % 3), faces: Math.cos(a) > 0.5 ? 'w' : Math.sin(a) > 0 ? 'n' : 's', front: ['window'], chimney: false }); }
  for (let i = 0; i < 24; i++) { const a = (i / 24) * 3.8 - 1.9; k.tree(Math.cos(a) * (66 + (i % 3) * 5), Math.sin(a) * (74 + (i % 3) * 5), 'palm', 1 + (i % 4) * 0.1, false); }
}

// ================================================================= RAILYARD
export function buildRailyard(k) {
  basics(k); groundMats(k); k.perimeter(3.4, 'concrete');
  const B = { frame: 'frameDark', trim: 'limestone', lintel: true, floor: 'plankDark' };
  // six through tracks in the middle, sidings into the sheds
  for (const x of [-15, -9, -3, 3, 9, 15]) P.track(k, x, 0, 182); for (const x of [-38, -44]) P.track(k, x, 0, 60); for (const x of [38, 44]) P.track(k, x, 0, 60);
  k.decoBox(9, 0.04, 184, 24, 0.02, 0, 'asph'); k.decoBox(9, 0.04, 184, -24, 0.02, 0, 'asph'); k.decoBox(148, 0.045, 8, 0, 0.022, 46, 'asph'); k.decoBox(148, 0.045, 8, 0, 0.022, -46, 'asph'); for (const z of [46, -46]) for (const x of [-15, -9, -3, 3, 9, 15]) k.decoBox(2.0, 0.1, 7.6, x, 0.06, z, 'plankDark');
  // engine sheds each side of the tracks, trains standing half inside
  const shed = (cx, s) => {
    const X0 = cx - 14, X1 = cx + 14, Z = 21, h = 8, kk = paint(k, s > 0 ? 'brick' : 'brickTan'), t = 0.5;
    for (const z of [-Z, Z]) { for (const [a, b] of [[X0, cx - 9.4], [cx - 5.8 + 3, cx + 2.8], [cx + 9.4, X1]]) k.solid(a, 0, z - t / 2, b, h, z + t / 2, kk, 'wall'); k.solid(X0, 5.2, z - t / 2, X1, h, z + t / 2, kk, 'roof', { minimap: false }); for (const q of [-6.1, 6.1]) { box(k, 0.3, 5.2, 0.8, cx + q - 3.3, 2.6, z, 'limestone'); box(k, 0.3, 5.2, 0.8, cx + q + 3.3, 2.6, z, 'limestone'); box(k, 7.4, 0.5, 0.8, cx + q, 5.3, z, 'limestone'); } }
    for (const x of [X0, X1]) { const inn = (x < cx) === (s > 0); void inn; const gaps = [[-12, 3], [0, 3], [12, 3]]; let c = -Z; for (const [a, w] of [...gaps, [Z + 1.5, 3]]) { const e = Math.min(Z, a - w / 2); k.solid(x - t / 2, 0, c, x + t / 2, h, e, kk, 'wall'); if (a < Z) { k.solid(x - t / 2, 3, a - w / 2, x + t / 2, h, a + w / 2, kk, 'roof', { minimap: false }); box(k, 0.7, 0.34, w + 0.7, x, 3.1, a, 'limestone'); } c = a + w / 2; } for (let z = -18; z <= 18; z += 6) if (z % 12) { for (const sd of [-1, 1]) { box(k, 0.06, 2.6, 2.6, x + sd * 0.27, 5.6, z, 'pane'); for (const q of [-0.65, 0, 0.65]) box(k, 0.08, 2.6, 0.06, x + sd * 0.29, 5.6, z + q, 'frameDark'); for (const q of [-0.65, 0.65]) box(k, 0.08, 0.06, 2.6, x + sd * 0.29, 5.6 + q, z, 'frameDark'); } box(k, 0.8, 8.1, 0.7, x, 4.05, z + 3, kk); } }
    // saw-tooth glass roof on trusses
    k.physics.addBox(X0, h, -Z, X1, h + 0.3, Z, { type: 'roof' }); for (let i = 0; i < 6; i++) { const z = -Z + 3.5 + i * 7, L = Math.hypot(7, 2.6); const g = worldBox(28.8, 0.12, L, 0, 0, 0); g.rotateX(-Math.atan2(2.6, 7)); g.translate(cx, h + 1.3, z); k.deco(g, paint(k, 'tin')); box(k, 28, 2.3, 0.08, cx, h + 1.3, z + 3.46, 'pane'); for (let q = -14; q <= 14; q += 2) box(k, 0.08, 2.4, 0.12, cx + q, h + 1.3, z + 3.5, 'frameDark'); box(k, 28, 0.24, 0.24, cx, h - 0.2, z + 3.4, 'gun'); for (let q = -13; q < 13; q += 2.6) k.pipe([cx + q, h - 0.2, z + 3.4], [cx + q + 1.3, h + 1.1, z + 3.4], 0.05, 'gun', 5); box(k, 1.4, 0.1, 0.3, cx - 6, h - 0.5, z, 'lampCool'); box(k, 1.4, 0.1, 0.3, cx + 6, h - 0.5, z, 'lampCool'); }
    k.decoBox(27, 0.05, 41, cx, 0.03, 0, 'walk'); for (const q of [-6, 6]) for (const e of [-1, 1]) box(k, 0.1, 0.02, 41, cx + q + e * 0.75, 0.07, 0, 'steel'); box(k, 26.6, 0.4, 0.5, cx, 6.9, 9, 'plasticYellow'); box(k, 1.4, 0.7, 1.4, cx + 4, 6.4, 9, 'gun'); k.pipe([cx + 4, 6.2, 9], [cx + 4, 4.4, 9], 0.03, 'dark', 4);
    P.railcar(k, cx - 6, -6 * s, 'loco', s > 0 ? 'plasticBlue' : 'plasticRed', false, 13); P.railcar(k, cx + 6, 11 * s, 'loco', s > 0 ? 'plasticGreen' : 'orange', false, 13); P.railcar(k, cx + 6, -9 * s, 'open', 'tinRust', false, 10);
    for (const [x, z, r, q] of [[cx, -15, 0, 0], [cx, -4, 1, 1], [cx, 4, 0, 2], [cx, 15, 0, 0]]) P.machine(k, x, z, r, q); P.drums(k, cx - 12, 17, 3); P.pallets(k, cx + 12, -17, 5, true); P.shelf(k, cx - 13.2, 6, 1, 3); P.shelf(k, cx + 13.2, -6, 3, 3); P.spool(k, cx + 11.4, 18.6, 0);
  };
  shed(-41, 1); shed(41, -1);
  // standing trains make the lanes between the tracks; gaps let you cross
  const cars = [[-15, 30, 'box', 'tinRed'], [-15, 17, 'open', 'tinRust'], [-15, -4, 'tank', 'chalk'], [-15, -17, 'box', 'tinBlue'], [-15, -36, 'flat'], [-15, 62, 'hopper', 'tinRust'], [-15, -66, 'box', 'tinGreen'], [-9, 6, 'flat'], [-9, 34, 'hopper', 'tinGreen'], [-9, -30, 'box', 'tinRed'], [-9, 72, 'box', 'tinBlue'], [-9, -60, 'open', 'tinRed'],
    [-3, 20, 'box', 'tinGreen'], [-3, -14, 'open', 'tinBlue'], [-3, 58, 'tank', 'gun'], [-3, -74, 'hopper', 'tinRust'], [3, 14, 'open', 'tinRed'], [3, -20, 'box', 'tinRust'], [3, 74, 'hopper', 'tinGreen'], [3, -58, 'tank', 'chalk'], [9, 30, 'box', 'tinBlue'], [9, -6, 'flat'], [9, -34, 'hopper', 'tinRust'], [9, 60, 'open', 'tinGreen'], [9, -72, 'box', 'tinRed'], [15, 36, 'flat'], [15, 17, 'box', 'tinRust'], [15, 4, 'tank', 'gun'], [15, -17, 'open', 'tinGreen'], [15, -30, 'box', 'tinBlue'], [15, 66, 'box', 'tinRed'], [15, -62, 'hopper', 'tinGreen']];
  for (const [x, z, kind, key] of cars) P.railcar(k, x, z, kind, key || 'tinRed'); k.crate(-15, -38, 1.2, 1.2); k.crate(-9, 8, 1.1, 1.2); k.crate(9, -8.6, 1.1, 1.2); k.crate(15, 38, 1.2, 1.2); k.container(15, 1.2, 34, false, 0x2d4f7c, 0.7); k.container(-15, 1.2, -34, false, 0x8a3324, 0.7);
  for (const s of [-1, 1]) { for (const [x, z] of [[-12, 52], [0, 52], [12, 40], [-6, 40]]) P.railSignal(k, x, z * s, s > 0 ? 0 : 2); for (const x of [-15, -9, -3, 3, 9, 15]) P.buffer(k, x, 84 * s, s > 0 ? 2 : 0); for (const [a, b] of [[-12, 26], [-6, -22], [0, 34], [6, 22], [12, -2]]) k.barrier(a, b * s, true, 2.4, 1.1, 0.6); }
  // footbridge over all six tracks
  { const y = 5.4; for (const s of [-1, 1]) { const x = s * 20; k.solid(x - 1.3, 0, -1.3, x + 1.3, y, 1.3, paint(k, 'brick'), 'wall'); const a = Math.min(s * 21.3, s * 30), b = Math.max(s * 21.3, s * 30); stairs(k, a, b, -1.2, 1.2, 'x', s > 0 ? y : 0, s > 0 ? 0 : y, 'concrete'); } k.solid(-21.3, y - 0.3, -1.3, 21.3, y, 1.3, paint(k, 'plank'), 'roof', { minimap: false }); for (const z of [-1.3, 1.3]) { k.physics.addBox(-18.7, y, z - 0.06, 18.7, y + 1.1, z + 0.06, { type: 'railing', pass: true }); box(k, 42.6, 0.4, 0.14, 0, y - 0.2, z, 'plasticGreen'); box(k, 42.6, 0.08, 0.08, 0, y + 1.1, z, 'plasticGreen'); for (let x = -21; x < 21; x += 1.4) { k.pipe([x, y, z], [x + 1.4, y + 1.1, z], 0.03, 'plasticGreen', 5); k.pipe([x, y + 1.1, z], [x + 1.4, y, z], 0.03, 'plasticGreen', 5); } } for (const x of [-12, 0, 12]) { k.solid(x - 0.2, 0, -0.9, x + 0.2, y - 0.3, 0.9, 'gun', 'pillar'); } }
  for (const s of [-1, 1]) {
    // goods warehouse with a loading dock, station offices, signal box
    house(k, 50 * s, 66 * s, 34, 22, { ...B, key: s > 0 ? 'brickDark' : 'brick', h: 5.4, t: 0.45, frame: 'plasticGreen', kit: 5, doors: { [s > 0 ? 'w' : 'e']: [D(-6, { w: 3.4, head: 3.6 }), D(6, { w: 3.4, head: 3.6 })], [s > 0 ? 'n' : 's']: [D(-10, { w: 3.6, head: 3.8 }), D(0, { w: 3.6, head: 3.8 }), D(10, { w: 3.6, head: 3.8 })], [s > 0 ? 's' : 'n']: [D(-8), W(4, 2)] }, floor: 'floorTile', sign: [s > 0 ? 'n' : 's', s > 0 ? 'GOODS SHED A' : 'GOODS SHED B', '#f4e6c4', 0, 4.6, 8] });
    for (const x of [40, 50, 60]) for (const z of [62, 70]) P.rack(k, x * s, z * s, 0, 5); P.forklift(k, 45 * s, 74 * s, 1); P.pallets(k, 55 * s, 74.5 * s, 4, true); P.pallets(k, 37 * s, 58 * s, 5, true); k.crate(61 * s, 57.6 * s, 1.2);
    house(k, -48 * s, 66 * s, 24, 16, { ...B, key: 'brick', floors: 1, cornice: true, kit: 4, balcony: 0, doors: { [s > 0 ? 'e' : 'w']: [D(3 * s), W(-3 * s)], [s > 0 ? 'n' : 's']: [D(-6), W(0), D(7)], [s > 0 ? 's' : 'n']: [D(0)] }, walls: [['x', 0, [4 * s, -4 * s]], ['z', 0, [-6, 6]]], use: ['office', 'lobby', 'store', 'office'], sign: [s > 0 ? 'n' : 's', s > 0 ? 'NORTH DEPOT' : 'SOUTH DEPOT', '#ffe9b0', 0, 3.5, 7] });
    house(k, -30 * s, 30 * s, 6, 9, { ...B, key: 'brickTan', upKey: 'sidingGreen', floors: 1, ww: 1.7, bay: 2.1, wh: 1.5, sill: 0.8, pitch: true, roof: 'tileGrey', doors: { [s > 0 ? 'e' : 'w']: [D(0)], [s > 0 ? 'n' : 's']: [D(0)], [s > 0 ? 's' : 'n']: [W(0)] }, use: 'workshop' });
    // container corner and yard clutter
    const C = [0x8a3324, 0x2d4f7c, 0x3d6b3a, 0xb5651d, 0x6f7378, 0x2f6f6f]; let i = s > 0 ? 0 : 3; for (const [x, z, r] of [[-66, 34, 0], [-62, 34, 0], [-55, 40, 1], [-66, 41.6, 0], [32, 36, 1], [60, 32, 0], [64, 32, 0], [57, 40, 1], [32, 54, 0], [-32, 56, 0], [-29, 56, 0], [-32, 78, 1]]) { k.container(x * s, 0, z * s, !!r, C[i++ % 6]); if (i % 3 === 0) k.container(x * s, 2.6, z * s, !!r, C[(i + 2) % 6]); }
    P.waterTower(k, 66 * s, -40 * s, 0.9, s > 0 ? 'tinGreen' : 'tin'); P.generator(k, 30 * s, 27 * s, 0); P.generator(k, -58 * s, 52 * s, 1); P.spool(k, 27.4 * s, 42 * s, 0); P.spool(k, -22 * s, 38 * s, 1); P.pallets(k, 21 * s, 26 * s, 6); P.pallets(k, -27 * s, 14 * s, 5, true); P.drums(k, 28.6 * s, 9 * s, 4); P.drums(k, -20.6 * s, 58 * s, 3); P.portaloo(k, -65 * s, 58 * s, s > 0 ? 1 : 3); P.scaffold(k, 26 * s, 60 * s, 1, 3, 2); for (const [x, z] of [[22, 50], [23, 51], [24, 50], [-26, 42]]) P.cone(k, x * s, z * s);
    k.barrier(24 * s, 20 * s, true, 3.4, 1.1, 0.6); k.barrier(-24 * s, 24 * s, true, 3.4, 1.1, 0.6); k.barrier(24 * s, 70 * s, true, 3.4, 1.1, 0.6); k.barrier(-24 * s, 68 * s, false, 3.4, 1.1, 0.6); k.crate(20.6 * s, 38 * s, 1.3); k.crate(-21 * s, 12 * s, 1.2); k.crate(-21 * s, 12 * s, 0.9, 1.2); k.crate(27 * s, -30 * s, 1.3); k.crate(-60 * s, 26 * s, 1.2); k.barrel(28.6 * s, 33 * s); k.barrel(-28.4 * s, 46.6 * s); k.barrel(20 * s, 78 * s); k.barrel(-62 * s, 74 * s);
    for (const [x, z] of [[-20.6, 20], [20.6, 30], [-28.6, 64], [28.6, 80], [-20.6, -14], [28.6, -12]]) k.lampPost(x * s, z * s, { h: 8.4, dir: x * s > 0 ? Math.PI : 0, size: 2, glowOpacity: 0.3 }); for (const [x, z] of [[-70, 20], [-70, 48], [70, 50], [-34, 86], [70, 84], [-70, 86], [34, 87]]) P.oak(k, x * s, z * s, 1.1); P.fence(k, -72 * s, 26 * s, -57 * s, 26 * s, 2.4, { barb: true }); P.fence(k, 57 * s, 45 * s + s * 6, 72 * s, 45 * s + s * 6, 2.4, { barb: true });
    for (const [x, z] of [[0, 80], [-6, 80], [6, 80], [-12, 78], [12, 78], [-24, 84], [24, 84], [-40, 82], [42, 84], [-56, 82], [58, 84], [-20, 88], [20, 88], [-66, 68], [66, 88], [-32, 88], [32, 74]]) k.spawn(x * s, z * s);
    row(k, s > 0 ? 'w' : 'e', 86 * s, -84, [[30, { key: 'brick', floors: 2, front: ['window', 'roller'], cornice: true }], [24, { key: 'tinBlue', floors: 1, bay: 5, front: ['roller'] }], [34, { key: 'brickTan', floors: 3, front: ['window', 'door'], cornice: true }], [22, { key: 'brickDark', floors: 1, front: ['roller', 'window'] }], [30, { key: 'brick', floors: 3, front: ['window'], cornice: true }], [28, { key: 'tin', floors: 1, bay: 5, front: ['roller'] }]], 14);
    row(k, s > 0 ? 'n' : 's', 104 * s, -72, [[34, { key: 'brickTan', floors: 2, front: ['window', 'roller'] }], [36, { key: 'tinRust', floors: 2, bay: 6, front: ['roller'] }], [40, { key: 'brick', floors: 3, cornice: true, front: ['window', 'door'] }], [34, { key: 'brickDark', floors: 2, front: ['window'] }]], 14);
  }
  P.waterTower(k, -84, 100, 2, 'tinRust'); P.towerCrane(k, 104, 70, 1.3, 40); P.towerCrane(k, -110, -60, 0.4, 36); skyline(k, 34, 150, 165, 16, 62, { seed: 41 });
}

// Candlewick: an abandoned fairground at night, the third home of the Zombies mode. A striped big top with a carousel under
// it stands in the middle. SITE lists where everything the mode uses goes, like in maps_zombies.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, onFace } from './structures.js';
import { mulberry } from './mapkit.js';
import { basics, paint } from './surfaces.js';
import { useSite } from './maps_zombies.js';
import * as P from './props.js';

const H = 3.5, TALL = 6.0, PEAK = 12.4, WIN = 1.9, DOOR = 2.2, MID = [0, -2];
// x0, z0, x1, z1. South (+z) is the front.
const ROOMS = {
  gate: [-7, 8, 7, 18], arcade: [7, 8, 27, 18], fun: [-27, 8, -7, 18], top: [-13, -12, 13, 8], cages: [-27, -12, -13, 8], dress: [13, -12, 27, 8], yard: [-27, -30, 27, -12]
};
const SITE = {
  names: { gate: 'Front Gate', arcade: 'Arcade', fun: 'Funhouse', top: 'Big Top', cages: 'Beast Cages', dress: 'Dressing Rooms', yard: 'Midway' }, first: 'gate', title: 'Candlewick', yardZ: -12.6, fair: true,
  voice: 'zring', boss: 'The Ringmaster', bossTitle: 'THE RINGMASTER OF CANDLEWICK', watcher: ['THE ORGAN IS WAITING', 'Go back to the Big Top'], touch: 'PLAY THE LAST SONG', free: 'CANDLEWICK IS FREE', plaque: 'THE ORGAN',
  windows: [
    { x: -3.8, z: 18, nx: 0, nz: 1, room: 'gate' }, { x: 3.8, z: 18, nx: 0, nz: 1, room: 'gate' }, { x: 17, z: 18, nx: 0, nz: 1, room: 'arcade' }, { x: 27, z: 13.6, nx: 1, nz: 0, room: 'arcade' },
    { x: -17, z: 18, nx: 0, nz: 1, room: 'fun' }, { x: -27, z: 13.6, nx: -1, nz: 0, room: 'fun' }, { x: -27, z: -5, nx: -1, nz: 0, room: 'cages' }, { x: 27, z: -5, nx: 1, nz: 0, room: 'dress' },
    { x: -18.5, z: -12, nx: 0, nz: -1, room: 'cages', yard: true }, { x: 18.5, z: -12, nx: 0, nz: -1, room: 'dress', yard: true }, { x: -6, z: -12, nx: 0, nz: -1, room: 'top', yard: true }, { x: 6, z: -12, nx: 0, nz: -1, room: 'top', yard: true }
  ],
  doors: [
    { x: 0, z: 8, ax: true, cost: 750, a: 'gate', b: 'top' }, { x: 7, z: 13, ax: false, cost: 750, a: 'gate', b: 'arcade' }, { x: -7, z: 13, ax: false, cost: 1000, a: 'gate', b: 'fun' },
    { x: 20, z: 8, ax: true, cost: 1000, a: 'arcade', b: 'dress' }, { x: -20, z: 8, ax: true, cost: 1000, a: 'fun', b: 'cages' }, { x: 13, z: 3.6, ax: false, cost: 1000, a: 'top', b: 'dress' }, { x: -13, z: 3.6, ax: false, cost: 1000, a: 'top', b: 'cages' },
    { x: 0, z: -12, ax: true, cost: 1250, a: 'top', b: 'yard' }, { x: 24, z: -12, ax: true, cost: 1250, a: 'dress', b: 'yard' }, { x: -24, z: -12, ax: true, cost: 1250, a: 'cages', b: 'yard' }
  ],
  risers: [[-19, -24.6], [-8, -26.6], [8, -25.4], [19, -26], [-22.6, -17.4], [21.6, -17.2]].map(([x, z]) => ({ x, z, room: 'yard' })),
  guns: [
    { id: 'l96', cost: 500, x: -6.83, z: 10.4, r: 1 }, { id: 'skorpion', cost: 900, x: 6.83, z: 16.2, r: 3 }, { id: 'ump45', cost: 1200, x: 12.4, z: 17.83, r: 2 }, { id: 'm870', cost: 1200, x: -11.2, z: 8.17, r: 0 },
    { id: 'acr', cost: 1500, x: 7.2, z: 7.83, r: 2 }, { id: 'famas', cost: 1500, x: -4.4, z: 7.83, r: 2 }, { id: 'aa12', cost: 1600, x: 26.83, z: 1.4, r: 3 }, { id: 'scarh', cost: 1600, x: -13.17, z: -5.2, r: 3 }, { id: 'mpx', cost: 1400, x: -26.7, z: -21, r: 1 }, { id: 'frag', cost: 250, x: 4.4, z: 7.83, r: 2 }
  ],
  perks: [{ id: 'wind', x: 6.45, z: 9.7, r: 3 }, { id: 'iron', x: -12.45, z: -10.4, r: 1 }, { id: 'quick', x: 9.4, z: 17.45, r: 2 }, { id: 'twin', x: -9.4, z: 17.45, r: 2 }, { id: 'eye', x: -26.45, z: 4.8, r: 1 }, { id: 'stride', x: 26.1, z: -20, r: 3 },
    { id: 'arm', x: 13.55, z: -9.4, r: 1 }, { id: 'coat', x: -13.55, z: -9.4, r: 3 }, { id: 'spark', x: 26.45, z: 5, r: 3 }, { id: 'scav', x: 12.45, z: -10.4, r: 3 }],
  boxes: [{ x: -10, z: 7.3, r: 2, room: 'top' }, { x: 24.6, z: 8.75, r: 0, room: 'arcade' }, { x: -24.6, z: 8.75, r: 0, room: 'fun' }, { x: 15.6, z: 7.25, r: 2, room: 'dress' }, { x: -13, z: -29.1, r: 0, room: 'yard' }],
  power: { x: -26.75, z: 0.6, r: 1 }, forge: { x: 12, z: -28.6, r: 0 }, trap: { x: MID[0], z: MID[1], sx: 5.6, sz: 4.0, r: 0, spin: { r: 4.8, group: null, horses: [], boxes: [], wheel: null }, says: ['LET THE CAROUSEL LOOSE', 'THE CAROUSEL IS LOOSE', 'THE CAROUSEL IS CATCHING ITS BREATH'] },
  blade: { x: 26.8, z: -9.2, r: 3, cost: 3000 }, pads: [{ x: 15.2, z: -2.6, r: 0, yaw: -Math.PI / 2 }, { x: -23, z: -27.6, r: 0, yaw: -Math.PI / 2 }], carts: [{ x: -6.35, z: 16.1, r: 1 }, { x: 12.4, z: 6.6, r: 3 }],
  // the secret: an organ that plays a tune, a carousel that is hungry, and five candles that will not stay lit
  ravens: [], urns: [], statue: { x: -11.7, y: 2.2, z: -3.2 }, candles: [{ x: 25.9, z: 16.9 }, { x: -25.9, z: 16.9 }, { x: -15.3, z: 7.1 }, { x: 25.8, z: -1.9 }, { x: 0, z: -28.6 }],
  start: [[0, 13.5], [-2.6, 14.6], [2.6, 14.6], [0, 16]]
};
// every door and window on a stretch of wall, measured from where the stretch begins
function gaps(ax, c, a0, a1) {
  const on = (o) => Math.abs((ax ? o.z : o.x) - c) < 0.01 && (ax ? o.x : o.z) > a0 && (ax ? o.x : o.z) < a1, at = (o) => (ax ? o.x : o.z) - a0;
  return [...SITE.windows.filter((w) => !!w.nz === ax && on(w)).map((w) => ({ at: at(w), w: WIN, type: 'window', glass: false })), ...SITE.doors.filter((d) => d.ax === ax && on(d)).map((d) => ({ at: at(d), w: DOOR, type: 'door' }))].sort((p, q) => p.at - q.at);
}

const HUES = { ruby: 0x9c1f26, cream: 0xe2d4b0, teal: 0x1f7a68, mustard: 0xc48a22, plum: 0x4b2350, sky: 0x3f78a8 };
export function buildCandlewick(k) {
  useSite(SITE, ROOMS); basics(k); const r = mulberry(1899), std = (color, roughness = 0.6, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, envMapIntensity: 0.5, ...o });
  for (const c of ['plankDark', 'plank', 'brickDark', 'brickGrey', 'stuccoGreen', 'stuccoGrey', 'stuccoWhite', 'floorTile', 'floorWood', 'limestone', 'sidingRed', 'sidingBlue', 'logDark', 'tinRed', 'tin']) paint(k, c);
  for (const [n, c] of Object.entries(HUES)) { k.mat(n, std(c, 0.55, { emissive: c, emissiveIntensity: 0.07 })); k.mat(n + 'Cloth', std(c, 0.95, { side: THREE.DoubleSide, envMapIntensity: 0.25, emissive: c, emissiveIntensity: 0.05 })); }
  k.mat('dirtMound', std(0x2b2118, 1)); k.mat('brassPlate', std(0xb08a3e, 0.36, { metalness: 0.85, envMapIntensity: 1 })); k.mat('mirror', std(0xb8c4d0, 0.06, { metalness: 1, envMapIntensity: 1.5 })); k.mat('sawdust', std(0xb39a6c, 1, { envMapIntensity: 0.3 }));
  k.mat('toy', std(0xffffff, 0.55, { vertexColors: true, side: THREE.DoubleSide, emissive: 0x2a2018, emissiveIntensity: 0.25 }));
  const neon = (n, c, m = 2.2) => k.mat(n, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(m) })); neon('neonPink', 0xff3a86); neon('neonBlue', 0x36b8ff); neon('neonGold', 0xffb23a); neon('neonGreen', 0x5aff8a, 1.8); neon('bulb', 0xffc873, 2.6);
  const wall = (x0, z0, x1, z1, key, h = H) => { const ax = z0 === z1; k.wall(x0, z0, x1, z1, { h, thick: 0.3, key, lintel: 2.6, gaps: gaps(ax, ax ? z0 : x0, ax ? x0 : z0, ax ? x1 : z1) }); };

  // ---- walls: painted boards outside, taller around the big top
  wall(-27.15, 18, 27.15, 18, 'sidingRed'); for (const s of [-1, 1]) { wall(27 * s, 8.15, 27 * s, 17.85, 'sidingRed'); wall(27 * s, -12.15, 27 * s, 8.15, 'sidingBlue'); wall(7 * s, 8.15, 7 * s, 17.85, 'plank'); wall(13 * s, -12.15, 13 * s, 8.15, 'plank', TALL); wall(Math.min(13.15 * s, 27 * s), 8, Math.max(13.15 * s, 27 * s), 8, 'plank'); wall(Math.min(13.15 * s, 26.85 * s), -12, Math.max(13.15 * s, 26.85 * s), -12, 'sidingBlue'); }
  wall(-12.85, 8, 12.85, 8, 'plank', TALL); wall(-12.85, -12, 12.85, -12, 'plank', TALL);
  for (const [x0, z0, x1, z1] of [[-27, -30, 27, -30], [-27, -29.85, -27, -12.15], [27, -29.85, 27, -12.15]]) k.wall(x0, z0, x1, z1, { h: 3.2, thick: 0.3, key: 'plankDark' });
  for (let x = -26.5; x <= 26.6; x += 1.06) { const n = Math.round((x + 26.5) / 1.06); box(k, 0.5, 0.8, 0.06, x, 3.25, -29.82, n % 2 ? 'cream' : 'ruby'); }

  // ---- floors and roofs
  const floor = (n, key) => { const [a, b, c, d] = ROOMS[n]; box(k, c - a, 0.04, d - b, (a + c) / 2, 0.02, (b + d) / 2, key); };
  for (const [n, key] of [['gate', 'floorTile'], ['arcade', 'floorWood'], ['fun', 'floorWood'], ['cages', 'sawdust'], ['dress', 'floorWood'], ['top', 'sawdust']]) floor(n, key);
  (k.slabs ||= []).push({ minX: -27, maxX: 27, minZ: -12, maxZ: 18, maxY: 0.04, bare: true });
  const roof = (x0, z0, x1, z1, y) => k.solid(x0, y, z0, x1, y + 0.25, z1, 'plankDark', 'roof', { minimap: false });
  roof(-27.4, 8.2, 27.4, 18.4, H); roof(-27.4, -12.4, -13.15, 8.2, H); roof(13.15, -12.4, 27.4, 8.2, H);
  k.physics.addBox(-13.2, TALL, -12.2, 13.2, TALL + 0.2, 8.2, { type: 'roof' }); bigTop(k);

  trims(k); top(k, r); rooms(k, r); midway(k, r); front(k, r);
  SITE.trap.spin.group = carousel(k); SITE.trap.spin.wheel = ferris(k);

  // window reveals and door frames
  for (const w of SITE.windows) { const ax = !w.nx, f = ax ? 's' : 'e', c = ax ? w.z : w.x, a = ax ? w.x : w.z; for (const s of [-1, 1]) onFace(k, f, c, a + s * (WIN / 2 - 0.05), 1.58, 0, 0.1, 1.06, 0.42, 'plankDark'); onFace(k, f, c, a, 1.07, 0, WIN + 0.2, 0.07, 0.5, 'plankDark'); onFace(k, f, c, a, 2.12, 0, WIN + 0.2, 0.09, 0.42, 'plankDark'); k.physics.addBox(ax ? w.x - WIN / 2 : w.x - 0.15, 1.05, ax ? w.z - 0.15 : w.z - WIN / 2, ax ? w.x + WIN / 2 : w.x + 0.15, 2.6, ax ? w.z + 0.15 : w.z + WIN / 2, { type: 'wall', pass: true }); }
  for (const d of SITE.doors) { const f = d.ax ? 's' : 'e', c = d.ax ? d.z : d.x, a = d.ax ? d.x : d.z; for (const s of [-1, 1]) onFace(k, f, c, a + s * (DOOR / 2 + 0.03), 1.3, 0, 0.12, 2.6, 0.44, 'mustard'); onFace(k, f, c, a, 2.63, 0, DOOR + 0.18, 0.12, 0.44, 'mustard'); }

  // ---- light: one lamp a room, two in the big top
  const lamp = (x, z, y, color, i, d, key = 'lampWarm') => { const at = y - 0.6; k.pipe([x, y, z], [x, at + 0.05, z], 0.014, 'gun'); const g = new THREE.CylinderGeometry(0.06, 0.28, 0.17, 18, 1, true); g.translate(x, at, z); k.deco(g, 'gun'); const b = new THREE.SphereGeometry(0.08, 10, 8); b.translate(x, at - 0.07, z); k.deco(b, key); if (i) k.lightDefs.push({ x, y: at - 0.25, z, color, intensity: i, dist: d }); };
  lamp(0, 13, H, 0xffb066, 24, 15); lamp(17, 13, H, 0xff90c0, 28, 16, 'neonPink'); lamp(-17, 14.2, H, 0xa8dcff, 30, 16, 'lampCool'); lamp(-20, -3, H, 0xffb870, 32, 17); lamp(20, -3, H, 0xffdcb4, k.quality.low ? 0 : 30, 17);
  k.lightDefs.push({ x: 0, y: 5.2, z: MID[1] + 6.2, color: 0xffc888, intensity: 54, dist: 24 });
  k.lampPost(-14, -20, { h: 4.4, dir: 0, glowOpacity: 0.5, size: 1.5 }); k.lampPost(14.6, -21, { h: 4.4, dir: Math.PI, glowOpacity: 0.5, size: 1.5 }); k.lampPost(-9, 23.5, { h: 4.6, dir: 0, glowOpacity: 0.5, size: 1.5 }); k.lampPost(9, 23.5, { h: 4.6, dir: Math.PI, glowOpacity: 0.5, size: 1.5 });

  // the machines themselves are put there by the mode; here is what you bump into
  const lump = (o, w, d, h, type = 'prop') => { const t = o.r % 2, a = t ? d : w, b = t ? w : d; k.physics.addBox(o.x - a / 2, 0, o.z - b / 2, o.x + a / 2, h, o.z + b / 2, { type }); k.rects.push({ minX: o.x - a / 2, minZ: o.z - b / 2, maxX: o.x + a / 2, maxZ: o.z + b / 2, h, type: 'crate' }); };
  for (const o of SITE.perks) lump(o, 1.0, 0.76, 2); for (const o of SITE.carts) lump(o, 1.1, 0.7, 2); for (const o of SITE.candles) lump({ ...o, r: 0 }, 0.44, 0.44, 1.2); for (const o of SITE.boxes) { lump(o, 1.95, 0.84, 0.74, 'crateSpot'); box(k, 2.2, 0.05, 1.1, o.x, 0.065, o.z, 'plankDark', 1); } lump(SITE.forge, 2.6, 1.2, 2.8);
  for (const s of SITE.start) k.rawSpawns.push(s);
  P.fence(k, -39, 33, 39, 33, 2.4); k.physics.addBox(-40, 0, 32.8, 40, 6, 33.4, { type: 'wall' });
}

// The striped tent over the middle: a sagging cloth from the wall tops to one tall pole, with a scalloped edge and a flag.
function bigTop(k) {
  const [x0, z0, x1, z1] = [-13.7, -12.7, 13.7, 8.7], N = 40, L = 2 * (x1 - x0 + z1 - z0), edge = (i) => { let d = (((i % N) + N) % N) / N * L; const w = x1 - x0, h = z1 - z0; if (d < w) return [x0 + d, z0]; d -= w; if (d < h) return [x1, z0 + d]; d -= h; if (d < w) return [x1 - d, z1]; return [x0, z1 - (d - w)]; };
  const lay = (i, t) => { const [x, z] = edge(i); return [MID[0] + (x - MID[0]) * (1 - t) + 0, TALL - 0.05 + (PEAK - TALL) * (t * 0.62 + t * t * 0.38), MID[1] + (z - MID[1]) * (1 - t)]; };
  // corners must be corners, so the stripes meet there exactly
  const cut = [0]; let run = 0; const sides = [[x1 - x0, 12], [z1 - z0, 10], [x1 - x0, 12], [z1 - z0, 10]]; for (const [len, n] of sides) { for (let i = 1; i <= n; i++) cut.push(run + (len / L) * (i / n)); run += len / L; }
  for (let s = 0; s < 2; s++) { const pos = [], uv = [], quad = (a, b, c, d) => { pos.push(...a, ...b, ...c, ...a, ...c, ...d); uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1); };
    for (let i = s; i < cut.length - 1; i += 2) { const a = cut[i] * N, b = Math.min(N - 1e-6, cut[i + 1] * N), T = [0, 0.18, 0.4, 0.68, 0.985]; for (let j = 0; j < 4; j++) quad(lay(a, T[j]), lay(b, T[j]), lay(b, T[j + 1]), lay(a, T[j + 1])); const p = lay(a, 0), q = lay(b, 0), m = [(p[0] + q[0]) / 2, p[1] - 0.95, (p[2] + q[2]) / 2], lo = (v) => [v[0], v[1] - 0.5, v[2]]; quad(p, q, lo(q), lo(p)); pos.push(...lo(p), ...lo(q), ...m); uv.push(0, 0, 1, 0, 0.5, 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); k.deco(g, s ? 'creamCloth' : 'rubyCloth'); }
  k.pipe([MID[0], PEAK - 0.8, MID[1]], [MID[0], PEAK + 2.6, MID[1]], 0.07, 'brassPlate'); { const f = new THREE.BoxGeometry(1.5, 0.7, 0.03); f.translate(0.8, PEAK + 2.2, MID[1]); k.deco(f, 'mustardCloth'); }
  for (const [x, z] of [[-13.6, -12.6], [13.6, -12.6], [-13.6, 8.6], [13.6, 8.6]]) { k.pipe([x, TALL - 0.6, z], [x, TALL + 2, z], 0.05, 'brassPlate'); const g = new THREE.SphereGeometry(0.13, 12, 8); g.translate(x, TALL + 2.05, z); k.deco(g, 'brassPlate'); }
  // strings of bulbs from the pole to the corners, inside
  for (const [x, z] of [[-12.4, -11.4], [12.4, -11.4], [-12.4, 7.4], [12.4, 7.4]]) P.overhead(k, MID[0], MID[1], x, z, TALL - 0.2, 'lights', 9);
}

// Painted panels on the inside of every room, cut around doors and windows; stripes in the big top.
function trims(k) {
  const inner = { n: 's', s: 'n', w: 'e', e: 'w' }, look = { gate: ['ruby', 'stuccoWhite'], arcade: ['plum', 'plum'], fun: ['teal', 'stuccoWhite'], cages: ['plankDark', null], dress: ['mustard', 'stuccoGreen'], top: ['ruby', 'stripes'] };
  for (const [room, [low, up]] of Object.entries(look)) {
    const [x0, z0, x1, z1] = ROOMS[room], tall = room === 'top' ? TALL - 0.5 : H;
    for (const side of 'nsew') {
      const ax = side === 'n' || side === 's', c = { n: z0, s: z1, w: x0, e: x1 }[side], b0 = ax ? x0 : z0, b1 = ax ? x1 : z1; let cur = b0 + 0.16; const f = inner[side], put = (s0, s1, y0, y1, d, key) => { if (s1 - s0 > 0.04 && y1 > y0 && key) onFace(k, f, c, (s0 + s1) / 2, (y0 + y1) / 2, 0.15 + d / 2, s1 - s0, y1 - y0, d, key); };
      const high = (s0, s1, y0) => { if (up !== 'stripes') { put(s0, s1, y0, tall, 0.03, up); return; } const W = 1.0; for (let q = Math.floor((s0 - b0) / W); q * W + b0 < s1; q++) put(Math.max(s0, b0 + q * W), Math.min(s1, b0 + (q + 1) * W), y0, tall, 0.03, q % 2 ? 'cream' : 'ruby'); };
      const run = (s0, s1) => { high(s0, s1, 1.1); put(s0, s1, 0.04, 1.06, 0.05, low); put(s0, s1, 1.04, 1.12, 0.08, low && 'brassPlate'); put(s0, s1, 0.04, 0.2, 0.075, 'plankDark'); };
      for (const g of gaps(ax, c, b0, b1)) { const m = b0 + g.at; run(cur, m - g.w / 2 - 0.08); if (g.type === 'window') { put(m - g.w / 2 - 0.08, m + g.w / 2 + 0.08, 0.04, 1.02, 0.05, low); high(m - g.w / 2 - 0.08, m + g.w / 2 + 0.08, 2.18); } else high(m - g.w / 2 - 0.08, m + g.w / 2 + 0.08, 2.7); cur = m + g.w / 2 + 0.08; } run(cur, b1 - 0.16);
      onFace(k, f, c, (b0 + b1) / 2, tall - 0.06, 0.2, b1 - b0 - 0.32, 0.12, 0.1, room === 'top' ? 'mustard' : 'plankDark');
    }
    if (room !== 'top') for (let x = x0 + 2; x < x1 - 1; x += 3) box(k, 0.2, 0.22, z1 - z0 - 0.3, x, H - 0.11, (z0 + z1) / 2, 'plankDark');
  }
}

// ---------------------------------------------------------------- under the big top
function top(k, r) {
  // the ring curb around the carousel is flat on the floor; its colours alternate
  for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2, R = 5.15, g = new THREE.BoxGeometry(0.78, 0.07, 0.26); g.rotateY(-a + Math.PI / 2); g.translate(MID[0] + Math.cos(a) * R, 0.07, MID[1] + Math.sin(a) * R); k.deco(g, i % 2 ? 'cream' : 'ruby'); }
  organ(k); { const t = SITE.trap, p = P.at(k, t.sx, t.sz - 0.05); p.box(0.16, 1.7, 0.16, 'plankDark', 0, 0.85, -0.02); p.box(0.52, 0.12, 0.3, 'mustard', 0, 1.74, 0); p.cyl(0.24, 0.3, 0.12, 'gun', 0, 0.06, 0); p.hit(0.4, 1.8, 0.3, 'prop'); }
  // two rows of benches along the east wall
  for (let i = 0; i < 2; i++) { const x = 11.6 + i * 0.75; k.solid(x - 0.375, 0, -8.6, x + 0.375, 0.5 + i * 0.5, 0.8, 'plankDark', 'prop'); box(k, 0.68, 0.06, 9.3, x, 0.53 + i * 0.5, -3.9, i ? 'ruby' : 'cream', 1); }
  // tent poles in the corners, balls and a hoop, things the acts left behind
  for (const [x, z] of [[-8.6, -8.6], [8.6, -8.6], [-8.6, 5], [9.2, 5]]) { const p = P.at(k, x, z); p.cyl(0.11, 0.11, TALL + 1.4, 'cream', 0, (TALL + 1.4) / 2, 0, 0, 0, 14); for (let i = 0; i < 7; i++) p.cyl(0.116, 0.116, 0.34, 'ruby', 0, 0.5 + i * 0.9, 0, 0, 0, 14); p.cyl(0.28, 0.32, 0.16, 'gun', 0, 0.08, 0, 0, 0, 16); p.hit(0.3, TALL, 0.3, 'pillar'); }
  const ball = (x, z, R, a, b) => { const g = new THREE.SphereGeometry(R, 22, 14); g.translate(x, R + 0.04, z); k.deco(g, a); const t = new THREE.TorusGeometry(R * 0.99, R * 0.09, 8, 30); t.rotateX(1.2); t.translate(x, R + 0.04, z); k.deco(t, b); k.physics.addBox(x - R * 0.7, 0, z - R * 0.7, x + R * 0.7, R * 1.8, z + R * 0.7, { type: 'prop' }); };
  ball(-10.8, 1.2, 0.5, 'mustard', 'teal'); ball(9.8, -10.9, 0.42, 'teal', 'cream'); pedestal(k, -9.4, -11, 'ruby'); pedestal(k, 9.9, 7.2, 'teal'); P.textSign(k, 'THE GREAT CANDLEWICK', 0, 4.4, 7.78, 7, 0.9, 'n', '#ffe2a0', '#6a1418'); P.textSign(k, 'TO THE MIDWAY', 0, 3.2, -11.78, 3, 0.5, 's', '#ffe2a0', '#17383c');
}
function pedestal(k, x, z, key) { const p = P.at(k, x, z); p.cyl(0.46, 0.6, 0.6, key, 0, 0.34, 0, 0, 0, 20); p.cyl(0.5, 0.5, 0.06, 'cream', 0, 0.66, 0, 0, 0, 20); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; p.box(0.1, 0.4, 0.03, 'mustard', Math.sin(a) * 0.545, 0.34, Math.cos(a) * 0.545, 0, a); } p.hit(0.95, 0.7, 0.95, 'prop'); }
// a steam organ: carved front, a fan of brass pipes, a keyboard
function organ(k) {
  const o = SITE.statue, p = P.at(k, -12.3, o.z, 1); p.box(3.0, 1.0, 0.9, 'ruby', 0, 0.54, 0); p.box(3.2, 0.12, 1.0, 'mustard', 0, 0.1, 0); p.box(3.2, 0.1, 1.0, 'mustard', 0, 1.07, 0); p.box(3.0, 1.9, 0.5, 'plum', 0, 2.05, -0.16); p.box(3.3, 0.16, 0.7, 'mustard', 0, 3.04, -0.12);
  for (let i = 0; i < 15; i++) { const q = i - 7, h = 1.5 - Math.abs(q) * 0.13; p.cyl(0.075, 0.075, h, 'brassPlate', q * 0.185, 1.2 + h / 2, 0.2, 0, 0, 14); p.cyl(0.02, 0.075, 0.12, 'brassPlate', q * 0.185, 1.16, 0.2, 0, 0, 14); p.box(0.07, 0.05, 0.03, 'dark', q * 0.185, 1.42, 0.275); }
  p.box(1.7, 0.08, 0.34, 'plankDark', 0, 1.0, 0.56); for (let i = 0; i < 24; i++) p.box(0.06, 0.03, 0.22, 'cream', -0.77 + i * 0.067, 1.06, 0.58); for (const i of [1, 2, 4, 5, 6, 8, 9, 11, 12, 13, 15, 16, 18, 19, 20]) p.box(0.034, 0.03, 0.13, 'dark', -0.8 + i * 0.067, 1.085, 0.53);
  for (const s of [-1, 1]) { p.cyl(0.09, 0.09, 1.9, 'cream', s * 1.42, 2.05, 0.18, 0, 0, 14); for (let i = 0; i < 5; i++) p.cyl(0.1, 0.1, 0.1, 'teal', s * 1.42, 1.3 + i * 0.38, 0.18, 0, 0, 14); p.geo(new THREE.SphereGeometry(0.15, 16, 10), 'brassPlate', s * 1.42, 3.25, -0.1); }
  p.geo(new THREE.CylinderGeometry(0.75, 0.75, 0.12, 30, 1, false, 0, Math.PI), 'mustard', 0, 3.12, -0.1, Math.PI / 2, 0, Math.PI / 2 + Math.PI); p.geo(new THREE.SphereGeometry(0.2, 16, 10), 'bulb', 0, 3.36, 0.02); p.hit(3.1, 3.0, 1.0, 'prop'); k.glow(-11.6, 2.4, o.z, 0xffb050, 2.6, 0.35);
}

// ---------------------------------------------------------------- the rooms around it
function rooms(k, r) {
  // front gate: ticket booth, turnstiles, benches
  { const p = P.at(k, 4.6, 9.2); p.box(1.9, 1.05, 1.3, 'ruby', 0, 0.56, 0); p.box(2.1, 0.08, 1.5, 'mustard', 0, 1.12, 0); for (const x of [-0.88, 0.88]) for (const z of [-0.58, 0.58]) p.box(0.1, 1.5, 0.1, 'cream', x, 1.9, z); p.box(2.2, 0.14, 1.6, 'mustard', 0, 2.7, 0); p.box(1.7, 0.4, 0.05, 'cream', 0, 2.42, 0.68); p.hit(2.0, 2.7, 1.4, 'prop'); P.textSign(k, 'TICKETS', 4.6, 2.42, 9.92, 1.5, 0.34, 's', '#fff2cc', '#7a1a1e'); }
  for (const x of [-2.4, 2.0]) { const p = P.at(k, x, 10.4); p.cyl(0.1, 0.14, 1.0, 'gun', 0, 0.54, 0, 0, 0, 14); p.geo(new THREE.SphereGeometry(0.13, 14, 8), 'brassPlate', 0, 1.08, 0); for (let i = 0; i < 3; i++) p.box(0.62, 0.04, 0.04, 'steel', Math.cos(i * 2.09) * 0.3, 0.92, Math.sin(i * 2.09) * 0.3, 0, -i * 2.09); p.hit(0.36, 1.1, 0.36, 'prop'); }
  P.bench(k, 0, 17.3, 0); P.bench(k, -5.9, 13.4 - 5.2 + 0.55, 0); P.textSign(k, 'STEP RIGHT UP', 0, 3.1, 8.2, 3, 0.46, 's', '#ffe2a0', '#6a1418');
  // arcade: rows of cabinets with their screens still on, a claw machine, a change desk
  const cab = (x, z, t, c, s) => { const p = P.at(k, x, z, t); p.box(0.78, 1.0, 0.8, c, 0, 0.54, 0); p.box(0.78, 0.95, 0.5, c, 0, 1.5, -0.14); p.box(0.66, 0.5, 0.04, 'dark', 0, 1.46, 0.12, -0.22); p.box(0.56, 0.4, 0.03, s, 0, 1.46, 0.15, -0.22); p.box(0.74, 0.22, 0.06, s, 0, 1.9, 0.14); p.box(0.78, 0.08, 0.36, 'dark', 0, 1.06, 0.26, 0.2); p.cyl(0.012, 0.012, 0.12, 'steel', -0.18, 1.16, 0.28); p.geo(new THREE.SphereGeometry(0.03, 10, 8), 'plasticRed', -0.18, 1.23, 0.28); for (let i = 0; i < 3; i++) p.cyl(0.022, 0.022, 0.03, ['plasticYellow', 'plasticBlue', 'plasticRed'][i], 0.05 + i * 0.08, 1.12, 0.3); p.hit(0.8, 1.95, 0.82, 'prop'); }, body = ['ruby', 'teal', 'plum', 'sky', 'mustard'], scr = ['neonBlue', 'neonPink', 'neonGreen', 'neonGold'];
  for (let i = 0; i < 5; i++) { cab(11.4 + i * 1.02, 13.36, 0, body[i], scr[i % 4]); cab(11.4 + i * 1.02, 12.5, 2, body[(i + 2) % 5], scr[(i + 2) % 4]); } for (let i = 0; i < 3; i++) cab(20.4 + i * 1.05, 17.42, 2, body[(i + 3) % 5], scr[(i + 1) % 4]); for (let i = 0; i < 4; i++) cab(8.6 + i * 1.05, 8.6, 0, body[(i + 1) % 5], scr[i % 4]);
  { const p = P.at(k, 21.6, 12.6); p.box(1.2, 0.8, 1.2, 'ruby', 0, 0.44, 0); p.box(1.2, 0.3, 1.2, 'mustard', 0, 2.15, 0); for (const x of [-0.56, 0.56]) for (const z of [-0.56, 0.56]) p.box(0.06, 1.2, 0.06, 'brassPlate', x, 1.44, z); for (let i = 0; i < 22; i++) p.geo(new THREE.SphereGeometry(0.1, 8, 6), ['ruby', 'teal', 'mustard', 'sky', 'cream'][i % 5], (r() - 0.5) * 0.9, 0.9 + r() * 0.16, (r() - 0.5) * 0.9); p.cyl(0.015, 0.015, 0.45, 'steel', 0.1, 1.78, 0); for (let i = 0; i < 3; i++) p.box(0.02, 0.2, 0.05, 'steel', 0.1 + Math.cos(i * 2.1) * 0.07, 1.5, Math.sin(i * 2.1) * 0.07); p.hit(1.2, 2.3, 1.2, 'prop'); }
  const sign = (text, x, y, z, w, f, c) => P.textSign(k, text, x, y, z, w, 0.55, f, c, '#160c1c'); sign('ARCADE', 17, 3.0, 8.2, 3.2, 's', '#ff6aa8'); sign('HIGH SCORE', 13, 3.0, 17.8, 2.6, 'n', '#6ad8ff');
  for (const [x, z, w, key] of [[17, 8.24, 4.0, 'neonPink'], [13, 17.76, 3.2, 'neonBlue']]) for (const y of [2.66, 3.32]) box(k, w, 0.04, 0.04, x, y, z, key); k.glow(17, 3, 8.6, 0xff3a86, 3.2, 0.3);
  // funhouse: crooked walls, bent mirrors, a painted mouth over the door
  k.wall(-13, 8.15, -13, 11.4, { h: H, thick: 0.24, key: 'teal' }); k.wall(-13, 14.6, -13, 17.85, { h: H, thick: 0.24, key: 'ruby' }); k.wall(-22.8, 12.2, -17.6, 12.2, { h: H, thick: 0.24, key: 'mustard' });
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) box(k, 0.5, H - 0.1, 0.02, -22.3 + i * 1.04, H / 2, 12.2 + s * 0.13, i % 2 ? 'plum' : 'cream'); for (const [z0, n] of [[8.4, 3], [14.8, 3]]) for (let i = 0; i < n; i++) for (const s of [-1, 1]) box(k, 0.02, H - 0.1, 0.5, -13 + s * 0.13, H / 2, z0 + 0.3 + i * 1.0, 'cream');
  const mirror = (x, z, t, i) => { const p = P.at(k, x, z, t); p.box(1.06, 2.3, 0.07, 'mustard', 0, 1.35, 0); const g = new THREE.PlaneGeometry(0.88, 2.1, 6, 14), a = g.attributes.position; for (let q = 0; q < a.count; q++) a.setZ(q, 0.045 + 0.03 * Math.sin(a.getY(q) * (2 + i)) * Math.cos(a.getX(q) * 2)); g.computeVertexNormals(); p.geo(g, 'mirror', 0, 1.35, 0); for (const s of [-1, 1]) for (let q = 0; q < 6; q++) p.geo(new THREE.SphereGeometry(0.03, 8, 6), 'bulb', s * 0.49, 0.45 + q * 0.36, 0.05); };
  mirror(-20.2, 12.4, 0, 1); mirror(-20.2, 12.0, 2, 2); mirror(-26.78, 10.9, 1, 3); mirror(-12.8, 16.2, 1, 2); mirror(-13.2, 9.8, 3, 1); mirror(-21.6, 17.8, 2, 3);
  { const p = P.at(k, -7.2, 13, 3); for (const s of [-1, 1]) { p.geo(new THREE.SphereGeometry(0.2, 18, 12), 'cream', s * 0.5, 3.1, 0.02); p.geo(new THREE.SphereGeometry(0.09, 12, 8), 'dark', s * 0.46, 3.08, 0.16); } p.geo(new THREE.SphereGeometry(0.12, 14, 10), 'ruby', 0, 2.92, 0.12); }
  // beast cages: bars, straw, one of them bent open
  for (const [x, z, t, open] of [[-24.9, -9.6, 0, 0], [-16.4, -1.4, 3, 1], [-23.6, -1.9, 1, 0]]) cage(k, x, z, t, open, r); P.hay(k, -18.2, 6.6, 0, 3); P.hay(k, -14.2, -6.9, 1, 2); P.drums(k, -26.2, -8.0, 1, 'tinRed'); P.textSign(k, 'DO NOT FEED', -16.8, 2.9, 7.78, 2.4, 0.5, 'n', '#ffe2a0', '#17383c'); P.textSign(k, 'THE LAST LION', -13.22, 2.9, -1.4, 2.4, 0.5, 'w', '#ffe2a0', '#6a1418'); P.pallets(k, -22.4, 6.4, 3);
  for (let i = 0; i < 60; i++) { const g = new THREE.BoxGeometry(0.34, 0.012, 0.03); g.rotateY(r() * 6); g.translate(-26.4 + r() * 12.8, 0.05, -11.4 + r() * 18.8); k.deco(g, 'mustard'); }
  // dressing rooms: mirrors with bulbs, costume rails, trunks
  for (const [x, z, t] of [[17.5, 7.5, 2], [23.2, 7.5, 2]]) vanity(k, x, z, t); vanity(k, 21.8, -11.5, 0); for (const [x, z] of [[17.6, -5.4], [22.2, -5.4], [22.2, 1.2]]) rail(k, x, z, r); for (const [x, z, c] of [[14.0, 0.8, 'teal'], [19.4, 2.2, 'ruby'], [24.6, -2.0, 'plum']]) trunk(k, x, z, c); P.textSign(k, 'SMILE', 20.6, 2.9, -11.78, 1.8, 0.5, 's', '#6a1418', '#ffe2a0');
}
function cage(k, x, z, t, open, r) { const p = P.at(k, x, z, t); p.box(3.0, 0.16, 2.0, 'plankDark', 0, 0.36, 0); p.box(3.1, 0.16, 2.1, 'ruby', 0, 2.36, 0); p.box(3.1, 0.3, 0.05, 'mustard', 0, 2.56, 1.04); for (const s of [-1, 1]) { for (const q of [-1, 1]) p.cyl(0.28, 0.28, 0.08, 'mustard', s * 1.05, 0.3, q * 1.03, Math.PI / 2, 0, 18); for (let i = 0; i < 13; i++) { if (open && s > 0 && i > 5 && i < 9) continue; p.cyl(0.02, 0.02, 1.86, 'gun', -1.44 + i * 0.24, 1.36, s * 0.96, open && s > 0 ? (r() - 0.5) * 0.06 : 0, open && s > 0 && (i === 5 || i === 9) ? (i < 7 ? 0.14 : -0.14) : 0, 8); } for (let i = 1; i < 8; i++) p.cyl(0.02, 0.02, 1.86, 'gun', s * 1.44, 1.36, -0.96 + i * 0.24, 0, 0, 8); } for (let i = 0; i < 26; i++) p.box(0.32, 0.014, 0.03, 'mustard', (r() - 0.5) * 2.6, 0.45, (r() - 0.5) * 1.6, 0, r() * 6); p.hit(3.1, 2.7, 2.1, 'prop'); }
function vanity(k, x, z, t) { const p = P.at(k, x, z, t); p.box(1.5, 0.06, 0.5, 'plank', 0, 0.8, 0); for (const s of [-0.68, 0.68]) p.box(0.06, 0.78, 0.46, 'plank', s, 0.4, 0); p.box(1.3, 0.95, 0.05, 'plankDark', 0, 1.45, -0.2); p.box(1.12, 0.78, 0.02, 'mirror', 0, 1.45, -0.165); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) p.geo(new THREE.SphereGeometry(0.032, 8, 6), 'bulb', s * 0.61, 1.08 + i * 0.15, -0.15); for (let i = 0; i < 4; i++) p.cyl(0.03, 0.03, 0.1 + (i % 3) * 0.05, ['ruby', 'cream', 'teal', 'mustard'][i], -0.5 + i * 0.16, 0.9, 0.05); p.hit(1.5, 1.9, 0.52, 'prop'); }
function rail(k, x, z, r) { const p = P.at(k, x, z); for (const s of [-1, 1]) { p.cyl(0.025, 0.025, 1.75, 'steel', s * 0.95, 0.9, 0); p.box(0.05, 0.05, 0.6, 'steel', s * 0.95, 0.07, 0); } p.cyl(0.022, 0.022, 1.9, 'steel', 0, 1.76, 0, 0, Math.PI / 2); for (let i = 0; i < 11; i++) { const h = 0.8 + r() * 0.45; p.box(0.07, h, 0.44, ['rubyCloth', 'tealCloth', 'creamCloth', 'mustardCloth', 'plumCloth', 'skyCloth'][(r() * 6) | 0], -0.82 + i * 0.164, 1.7 - h / 2, 0, 0, (r() - 0.5) * 0.35); } p.hit(2.0, 1.8, 0.55, 'prop'); }
function trunk(k, x, z, c) { const p = P.at(k, x, z); p.box(1.0, 0.5, 0.6, c, 0, 0.3, 0); p.geo(new THREE.CylinderGeometry(0.3, 0.3, 1.0, 18, 1, false, 0, Math.PI), c, 0, 0.55, 0, 0, 0, Math.PI / 2); for (const s of [-0.36, 0.36]) p.box(0.07, 0.54, 0.63, 'brassPlate', s, 0.31, 0); p.box(0.12, 0.14, 0.03, 'brassPlate', 0, 0.5, 0.31); p.hit(1.0, 0.8, 0.62, 'prop'); }

// ---------------------------------------------------------------- outside
function midway(k, r) {
  for (const [x, z, t, c, g] of [[-9.6, -14.2, 0, 0, 'fruit'], [10.4, -14.2, 0, 1, 'cloth'], [-18.6, -28.4, 2, 2, 'fruit'], [19.6, -28.4, 2, 3, 'cloth']]) P.stall(k, x, z, t === 2 ? 0 : 2, c, g);
  // the high striker, a popcorn wagon, a fortune teller's tent
  { const p = P.at(k, -4.6, -20.6); p.box(0.9, 0.3, 1.2, 'ruby', 0, 0.17, 0.3); p.cyl(0.24, 0.26, 0.12, 'gun', 0, 0.38, 0.5, 0, 0, 18); p.box(0.6, 4.6, 0.14, 'cream', 0, 2.5, -0.2); for (let i = 0; i < 9; i++) p.box(0.62, 0.1, 0.15, ['ruby', 'mustard', 'teal'][i % 3], 0, 0.9 + i * 0.42, -0.2); p.geo(new THREE.SphereGeometry(0.3, 20, 14), 'brassPlate', 0, 4.9, -0.2); p.geo(new THREE.SphereGeometry(0.08, 10, 8), 'bulb', 0, 5.26, -0.2); p.hit(0.9, 4.6, 1.3, 'prop'); }
  { const p = P.at(k, 5.4, -20.4); p.box(1.6, 0.8, 1.1, 'ruby', 0, 0.8, 0); p.box(1.5, 0.8, 1.0, 'glassPane', 0, 1.6, 0); p.box(1.8, 0.12, 1.3, 'mustard', 0, 2.1, 0); for (const s of [-1, 1]) { for (const q of [-1, 1]) p.box(0.06, 0.8, 0.06, 'brassPlate', s * 0.76, 1.6, q * 0.5); p.cyl(0.42, 0.42, 0.06, 'mustard', s * 0.55, 0.46, 0.62, Math.PI / 2, 0, 22); for (let i = 0; i < 6; i++) p.box(0.03, 0.76, 0.03, 'ruby', s * 0.55, 0.46, 0.66, 0, 0, i * 0.524); } p.hit(1.7, 2.2, 1.3, 'prop'); P.textSign(k, 'POPCORN', 5.4, 1.0, -19.84, 1.3, 0.3, 's', '#fff2cc', '#7a1a1e'); }
  { const x = -14.6, z = -24.4, g = new THREE.ConeGeometry(2.0, 1.7, 8, 1, true); g.translate(x, 2.95, z); k.deco(g, 'plumCloth'); const w = new THREE.CylinderGeometry(1.7, 1.85, 2.2, 8, 1, true); w.translate(x, 1.1, z); k.deco(w, 'plumCloth'); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; k.pipe([x + Math.sin(a) * 1.72, 0, z + Math.cos(a) * 1.72], [x + Math.sin(a) * 1.72, 2.2, z + Math.cos(a) * 1.72], 0.035, 'brassPlate', 8); } k.physics.addBox(x - 1.6, 0, z - 1.6, x + 1.6, 2.8, z + 1.6, { type: 'prop' }); k.rects.push({ minX: x - 1.6, minZ: z - 1.6, maxX: x + 1.6, maxZ: z + 1.6, h: 2.8, type: 'crate' }); P.textSign(k, 'YOUR FORTUNE', x, 1.7, z + 1.72, 1.3, 0.3, 's', '#ffe2a0', '#2a1030'); }
  // strings of bulbs over the whole midway
  for (const [a, b, c, d] of [[-13, -12.4, -26.6, -29.6], [13, -12.4, 26.6, -29.6], [-6.4, -12.4, -4.6, -29.6], [6.4, -12.4, 5.4, -29.6], [-26.6, -21, 26.6, -21]]) P.overhead(k, a, b, c, d, 4.6, 'lights', 13); P.overhead(k, -26, -16, 26, -16, 4.2, 'flags', 30);
  P.pallets(k, 24.6, -26.6, 4); P.spool(k, 21.8, -23.2, 0); P.trash(k, -2.6, -14.0); P.trash(k, 8.2, -20.2); P.bench(k, 13.2, -17.4, 0); P.bench(k, -13.2, -17.4, 0);
  for (let i = 0; i < 80; i++) { const g = new THREE.PlaneGeometry(0.1 + r() * 0.12, 0.14 + r() * 0.1); g.rotateX(-Math.PI / 2); g.rotateY(r() * 6); g.translate(-26 + r() * 52, 0.03 + r() * 0.005, -29.4 + r() * 17); k.deco(g, ['cream', 'ruby', 'mustard', 'teal'][i % 4]); }
}
function front(k, r) {
  // an arch over the way in, with a grin
  { const p = P.at(k, 0, 18.7); for (const s of [-1, 1]) { p.box(0.9, 4.6, 0.7, 'ruby', s * 6.2, 2.3, 0); p.cyl(0.05, 0.62, 1.5, 'mustard', s * 6.2, 5.35, 0, 0, 0, 14); for (let i = 0; i < 6; i++) p.box(0.94, 0.3, 0.74, 'cream', s * 6.2, 0.6 + i * 0.75, 0); } p.box(12.4, 1.3, 0.4, 'ruby', 0, 4.9, 0); for (let i = 0; i < 31; i++) for (const y of [4.3, 5.5]) p.geo(new THREE.SphereGeometry(0.055, 8, 6), 'bulb', -6 + i * 0.4, y, 0.23); P.textSign(k, 'CANDLEWICK', 0, 4.9, 18.94, 7.6, 0.95, 's', '#ffe2a0', '#6a1418', false); k.glow(0, 4.9, 19.4, 0xffb050, 6, 0.3); }
  box(k, 3.0, 2.9, 0.25, 0, 1.45, 18.25, 'plank'); for (const y of [0.7, 1.3, 1.9, 2.4]) box(k, 3.4, 0.2, 0.08, 0, y, 18.42, 'plankDark', 1);
  // cloth awnings along the outside
  for (const [x, n] of [[-17, 10], [17, 10]]) for (let i = 0; i < n * 2; i++) { const g = new THREE.BoxGeometry(0.9, 0.05, 1.5); g.rotateX(0.42); g.translate(x - n * 0.9 + i * 0.9 + 0.45, 3.15, 18.85); k.deco(g, i % 2 ? 'creamCloth' : 'tealCloth'); }
  for (const [x, z, s] of [[-14, 28.5, 1.2], [-5, 30.6, 1.3], [6, 29.4, 1.2], [15, 28, 1.3], [25, 26, 1.3], [-25, 27, 1.4], [35, 18, 1.4], [-35, 19, 1.3], [36.5, -5, 1.5], [-36.5, -7, 1.4], [34, -20, 1.4], [-34, -19, 1.5]]) k.tree(x, z, 'pine', s, false);
  P.railcar(k, 33, 7, 'box', 'tinRed', false, 8); P.cart(k, -33, 6, 0);
}

// ---------------------------------------------------------------- what moves: the carousel and the big wheel. Plain colours share one mesh.
const PLAIN = /^(ruby|cream|teal|mustard|plum|sky)(Cloth)?$|^(dark|steel|gun)$/;
function loose(k, draw, shade = true) {
  const col = new Map(), fake = Object.assign(Object.create(k), { hasBasics: true, deco: (g, key) => { g = g.index ? g.toNonIndexed() : g; if (PLAIN.test(key)) { const c = k.mats.get(key).color, n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); key = 'toy'; } if (!col.has(key)) col.set(key, []); col.get(key).push(g); }, physics: { addBox() {} }, rects: [] }), gr = new THREE.Group(); draw(fake);
  for (const [key, geos] of col) { for (const g of geos) for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(n) || (n === 'color' && key !== 'toy')) g.deleteAttribute(n); const m = new THREE.Mesh(mergeGeometries(geos), k.mats.get(key)); m.castShadow = shade && !k.quality.low && !/^neon|^bulb/.test(key); m.receiveShadow = true; gr.add(m); } return gr;
}
// the five that sing are painted; the smaller ones inside are plain
export const SINGERS = [['ruby', 0xff4a4a], ['sky', 0x4ab4ff], ['teal', 0x4affb0], ['mustard', 0xffd04a], ['plum', 0xc070ff]];
function horse(f, coat, s) {
  const p = P.at(f, 0, 0), S = (a, b, c, key, x, y, z, rx = 0, rz = 0) => p.geo(new THREE.SphereGeometry(1, Math.max(a, c) > 0.2 ? 16 : 9, Math.max(a, c) > 0.2 ? 10 : 7).scale(a * s, b * s, c * s), key, x * s, y * s, z * s, rx, 0, rz), C = (a, b, h, key, x, y, z, rx = 0, rz = 0, n = 10) => p.cyl(a * s, b * s, h * s, key, x * s, y * s, z * s, rx, rz, n);
  S(0.24, 0.27, 0.56, coat, 0, 1.12, 0); S(0.23, 0.29, 0.26, coat, 0, 1.16, 0.38); S(0.25, 0.29, 0.28, coat, 0, 1.16, -0.36); C(0.11, 0.2, 0.62, coat, 0, 1.56, 0.62, 0.52, 0, 14); S(0.12, 0.13, 0.17, coat, 0, 1.84, 0.82); S(0.085, 0.09, 0.2, coat, 0, 1.75, 0.98, 0.45); for (const q of [-1, 1]) { C(0.008, 0.035, 0.12, coat, q * 0.06, 2.0, 0.76, 0, 0); S(0.018, 0.022, 0.022, 'dark', q * 0.105, 1.87, 0.88); }
  // legs caught in mid leap
  for (const q of [-1, 1]) { const a = q > 0 ? 0.95 : 0.55, b = q > 0 ? -0.8 : -0.35; for (const [z, sw, kn] of [[0.44, a, -1.1], [-0.44, b, 0.7]]) { const kx = q * 0.13, ky = 1.0 - Math.cos(sw) * 0.4, kz = z + Math.sin(sw) * 0.4; C(0.06, 0.09, 0.44, coat, kx, (1.0 + ky) / 2, (z + kz) / 2, -sw, 0); const w = sw + kn, fy = ky - Math.cos(w) * 0.36, fz = kz + Math.sin(w) * 0.36; C(0.035, 0.052, 0.38, coat, kx, (ky + fy) / 2, (kz + fz) / 2, -w, 0); C(0.05, 0.06, 0.09, 'brassPlate', kx, fy, fz, -w, 0); } }
  // mane, tail, saddle, bridle and the pole
  for (let i = 0; i < 7; i++) S(0.03, 0.1, 0.07, 'cream', 0, 1.42 + i * 0.085, 0.36 + i * 0.062, 0.5); for (let i = 0; i < 5; i++) S(0.05 - i * 0.004, 0.12, 0.06, 'cream', 0, 1.24 - i * 0.12, -0.66 - Math.sin(i * 0.7) * 0.1, -0.5 + i * 0.22);
  S(0.26, 0.1, 0.24, 'ruby' === coat ? 'teal' : 'ruby', 0, 1.34, -0.02); S(0.265, 0.2, 0.3, 'mustard', 0, 1.2, -0.02); for (const z of [0.3, -0.28]) p.geo(new THREE.TorusGeometry(0.275 * s, 0.022 * s, 6, 22), 'brassPlate', 0, 1.13 * s, z * s); p.geo(new THREE.TorusGeometry(0.11 * s, 0.014 * s, 6, 18), 'brassPlate', 0, 1.76 * s, 0.95 * s, 0.4); p.cyl(0.028, 0.028, 3.4, 'brassPlate', 0, 1.74, 0.02 * s, 0, 0, 10);
}
function carousel(k) {
  const T = SITE.trap.spin, all = new THREE.Group(); all.position.set(MID[0], 0, MID[1]); k.group.add(all); T.horses = []; T.boxes = [];
  // the deck, the canopy and its mirrors turn; the drum in the middle does not
  all.add(loose(k, (f) => {
    const p = P.at(f, 0, 0); p.cyl(4.7, 4.75, 0.08, 'plank', 0, 0.06, 0, 0, 0, 48); p.geo(new THREE.TorusGeometry(4.7, 0.05, 8, 60), 'brassPlate', 0, 0.09, 0, Math.PI / 2); p.cyl(4.75, 4.75, 0.1, 'plum', 0, 3.42, 0, 0, 0, 48);
    for (let i = 0; i < 20; i++) { const a = (i / 20) * 6.2832, g = new THREE.CylinderGeometry(0.3, 4.95, 1.25, 1, 1, true, 0, 6.2832 / 20); g.rotateY(a); g.translate(0, 4.1, 0); p.geo(g, i % 2 ? 'creamCloth' : 'rubyCloth'); const A = a + 6.2832 / 40; p.box(1.5, 0.46, 0.05, i % 2 ? 'mustard' : 'teal', Math.sin(A) * 4.88, 3.3, Math.cos(A) * 4.88, 0, A); p.box(0.7, 0.28, 0.02, 'mirror', Math.sin(A) * 4.92, 3.3, Math.cos(A) * 4.92, 0, A); p.geo(new THREE.SphereGeometry(0.055, 8, 6), 'bulb', Math.sin(a) * 4.97, 3.08, Math.cos(a) * 4.97); p.geo(new THREE.SphereGeometry(0.055, 8, 6), 'bulb', Math.sin(A) * 4.97, 3.56, Math.cos(A) * 4.97); }
    p.geo(new THREE.SphereGeometry(0.3, 18, 12), 'brassPlate', 0, 4.8, 0);
  }));
  const drum = loose(k, (f) => { const p = P.at(f, 0, 0); p.cyl(1.0, 1.0, 3.3, 'plum', 0, 1.72, 0, 0, 0, 10); p.cyl(1.12, 1.2, 0.4, 'mustard', 0, 0.24, 0, 0, 0, 10); p.cyl(1.2, 1.1, 0.3, 'mustard', 0, 3.2, 0, 0, 0, 10); for (let i = 0; i < 10; i++) { const a = ((i + 0.5) / 10) * 6.2832; p.box(0.44, 1.7, 0.04, 'mirror', Math.sin(a) * 0.965, 1.75, Math.cos(a) * 0.965, 0, a); p.geo(new THREE.SphereGeometry(0.05, 8, 6), 'bulb', Math.sin(a - 0.314) * 1.02, 2.8, Math.cos(a - 0.314) * 1.02); p.geo(new THREE.SphereGeometry(0.05, 8, 6), 'bulb', Math.sin(a - 0.314) * 1.02, 0.7, Math.cos(a - 0.314) * 1.02); } }); drum.position.copy(all.position); k.group.add(drum); k.physics.addBox(MID[0] - 0.95, 0, MID[1] - 0.95, MID[0] + 0.95, 3.4, MID[1] + 0.95, { type: 'wall' }); k.rects.push({ minX: MID[0] - 0.95, minZ: MID[1] - 0.95, maxX: MID[0] + 0.95, maxZ: MID[1] + 0.95, h: 3.4, type: 'crate' });
  const put = (i, R, off, coat, s, sings) => { const a = (i / 5) * 6.2832 + off, h = loose(k, (f) => horse(f, coat, s)); h.position.set(Math.sin(a) * R, 0, Math.cos(a) * R); h.rotation.y = a + Math.PI / 2; all.add(h); const x = MID[0] + h.position.x, z = MID[1] + h.position.z, c = 0.42 * s; T.boxes.push(k.physics.addBox(x - c, 0, z - c, x + c, 1.95 * s, z + c, { type: 'prop' })); T.horses.push({ g: h, a, R, sings, s, bob: i * 1.7 + off }); };
  for (let i = 0; i < 5; i++) put(i, 3.75, 0.3, SINGERS[i][0], 1.0, i); for (let i = 0; i < 5; i++) put(i, 2.2, 0.93, 'cream', 0.72, -1); return all;
}
function ferris(k) {
  const R = 11, w = loose(k, (f) => {
    const p = P.at(f, 0, 0); for (const z of [-0.9, 0.9]) { for (const q of [R, R * 0.62]) p.geo(new THREE.TorusGeometry(q, 0.09, 6, 64), 'steel', 0, 0, z); for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.2832; p.box(0.1, R, 0.1, 'ruby', -Math.sin(a) * R / 2, Math.cos(a) * R / 2, z, 0, 0, a); } }
    for (let i = 0; i < 48; i++) { const a = (i / 48) * 6.2832; p.geo(new THREE.SphereGeometry(0.13, 6, 5), ['neonGold', 'neonPink', 'neonBlue'][i % 3], Math.sin(a) * R, Math.cos(a) * R, 1.0); } p.cyl(0.7, 0.7, 2.2, 'mustard', 0, 0, 0, Math.PI / 2, 0, 20);
  }, false), at = [6, 13, -41]; w.position.set(...at); k.group.add(w); const cars = [];
  for (let i = 0; i < 12; i++) { const c = loose(k, (f) => { const p = P.at(f, 0, 0), key = ['ruby', 'teal', 'mustard', 'sky'][i % 4]; p.cyl(0.95, 0.6, 0.9, key, 0, -1.5, 0, 0, 0, 14); p.cyl(0.1, 1.05, 0.5, 'cream', 0, 0.05, 0, 0, 0, 14); for (const s of [-1, 1]) p.box(0.06, 1.3, 0.06, 'steel', s * 0.8, -0.6, 0); }, false); k.group.add(c); cars.push(c); }
  { const p = P.at(k, at[0], at[2]); for (const z of [-1.6, 1.6]) for (const s of [-1, 1]) p.box(0.4, 14.4, 0.4, 'gun', s * 3.0, 6.6, z, 0, 0, s * 0.43); }
  const wheel = { w, cars, R, at, a: 0, place() { w.rotation.z = -this.a; cars.forEach((c, i) => { const a = this.a + (i / 12) * 6.2832; c.position.set(at[0] + Math.sin(a) * R, at[1] + Math.cos(a) * R, at[2]); }); } }; wheel.place(); return wheel;
}

export const CANDLEWICK = {
  id: 'candlewick', name: 'Candlewick', desc: 'Zombies · an abandoned fairground at night', halfW: 40, halfD: 35, navCell: 1,
  theme: {
    skyTop: 0x100a24, skyMid: 0x33204e, horizon: 0x7a4258, skyBottom: 0x241830, sunDir: [-0.45, 0.55, 0.5], sunSky: 0xffe4d0, sunGlow: 0.4, sunColor: 0xc8b4ff, sunInt: 1.9,
    cloud: 0.42, cloudLit: 0x7a5a82, cloudShadow: 0x1c1230, cloudOpacity: 0.75, cloudScale: 0.9, stars: 0.9,
    fog: 0x382442, fogNear: 14, fogFar: 95, haze: 0.45, hemiSky: 0xc6c0ea, hemiGround: 0x76685a, hemiInt: 2.4, exposure: 1.3, envInt: 0.75, wallTex: 'concrete', wallColor: 0xb4a8a0, trimColor: 0x6d5f5a, dirtColor: 0x3a2e24,
    floorTex: 'dirt', floorTile: 10, floorColor: 0x9a8470, floorRough: 0.98, floorEnv: 0.3, floorNormal: 0.9, farColor: 0x3a2842, skylineColor: 0x3a2842, foliageColor: 0x3c4430, crateColor: 0xb59a74, dry: [[-27, -12, 27, 18.2]],
    cloth: [0x9c1f26, 0x1f6a6e, 0xc48a22, 0xd8caa4], moteColor: 0xffc890, bloom: 0.5, bloomThreshold: 0.95, ao: 0.6, aoScale: 1, aoRadius: 0.55, vignette: 0.42, saturation: 0.98, contrast: 1.08, shadowTint: 0xdcc8ff, highlightTint: 0xffe0b8, lift: 0.01
  },
  build(k) { buildCandlewick(k); }
};

// Ravenmoor: an abandoned infirmary on the moor at night, the home of the Zombies mode.
// Besides walls and furniture it lists where everything the mode uses goes.
import * as THREE from 'three';
import { box, onFace } from './structures.js';
import { mulberry } from './mapkit.js';
import { basics, paint } from './surfaces.js';
import * as P from './props.js';

const H = 3.5, WIN = 1.9, DOOR = 2.2;
// Rooms: x0, z0, x1, z1. South (+z) is the front.
const RAVEN_ROOMS = {
  lobby: [-8, 4, 8, 14], workshop: [8, 4, 22, 14], dorm: [-22, 4, -8, 14], hall: [-8, -14, 8, 4], power: [8, -14, 22, 4], archive: [-22, -14, -8, 4], yard: [-22, -32, 22, -14]
};
const NAMES = { lobby: 'Lobby', workshop: 'Workshop', dorm: 'Dormitory', hall: 'Main Hall', power: 'Generator Room', archive: 'Archive', yard: 'Courtyard' };
const RAVEN_SITE = {
  names: NAMES, first: 'lobby', title: 'Ravenmoor', yardZ: -14.6,
  voice: 'zwarden', boss: 'The Warden', bossTitle: 'THE WARDEN OF RAVENMOOR', watcher: ['THE STATUE IS WATCHING', 'Go to the Main Hall'], touch: 'TOUCH THE STATUE', free: 'RAVENMOOR IS FREE', plaque: 'THE PLAQUE',
  // boarded windows; nx, nz point outside
  windows: [
    { x: -4.6, z: 14, nx: 0, nz: 1, room: 'lobby' }, { x: 4.6, z: 14, nx: 0, nz: 1, room: 'lobby' }, { x: 15, z: 14, nx: 0, nz: 1, room: 'workshop' }, { x: 22, z: 8.6, nx: 1, nz: 0, room: 'workshop' },
    { x: -15, z: 14, nx: 0, nz: 1, room: 'dorm' }, { x: -22, z: 8.6, nx: -1, nz: 0, room: 'dorm' }, { x: -22, z: -5, nx: -1, nz: 0, room: 'archive' }, { x: 22, z: -5, nx: 1, nz: 0, room: 'power' },
    { x: -5.2, z: -14, nx: 0, nz: -1, room: 'hall', yard: true }, { x: 5.2, z: -14, nx: 0, nz: -1, room: 'hall', yard: true }
  ],
  doors: [
    { x: 0, z: 4, ax: true, cost: 750, a: 'lobby', b: 'hall' }, { x: 8, z: 9, ax: false, cost: 750, a: 'lobby', b: 'workshop' }, { x: -8, z: 9, ax: false, cost: 1000, a: 'lobby', b: 'dorm' },
    { x: 15, z: 4, ax: true, cost: 1000, a: 'workshop', b: 'power' }, { x: -15, z: 4, ax: true, cost: 1000, a: 'dorm', b: 'archive' }, { x: 8, z: -5, ax: false, cost: 1000, a: 'hall', b: 'power' }, { x: -8, z: -5, ax: false, cost: 1000, a: 'hall', b: 'archive' },
    { x: 0, z: -14, ax: true, cost: 1250, a: 'hall', b: 'yard' }, { x: 15, z: -14, ax: true, cost: 1250, a: 'power', b: 'yard' }
  ],
  risers: [[-14, -27], [-5, -29.2], [6, -29.2], [14, -26], [-16, -18.5], [9, -18]].map(([x, z]) => ({ x, z, room: 'yard' })),
  // things to buy; r: which way they face (0 = +z, 1 = +x, 2 = -z, 3 = -x)
  guns: [
    { id: 'kar98', cost: 500, x: -7.83, z: 6.3, r: 1 }, { id: 'ksg', cost: 900, x: 7.83, z: 12, r: 3 }, { id: 'uzi', cost: 1000, x: 21.83, z: 12.2, r: 3 }, { id: 'mp5', cost: 1200, x: -21.83, z: 5.8, r: 1 },
    { id: 'ak47', cost: 1500, x: 7.83, z: 1.2, r: 3 }, { id: 'm4', cost: 1500, x: -8.17, z: -0.8, r: 3 }, { id: 'tar21', cost: 1400, x: 8.17, z: 0.6, r: 1 }, { id: 'p90', cost: 1600, x: -21.7, z: -22, r: 1 }, { id: 'frag', cost: 250, x: -7.83, z: 1.4, r: 1 }
  ],
  perks: [{ id: 'wind', x: 7.45, z: 5.5, r: 3 }, { id: 'iron', x: -7.45, z: -11.8, r: 1 }, { id: 'quick', x: 9.4, z: 13.45, r: 2 }, { id: 'twin', x: -9.4, z: 13.45, r: 2 }, { id: 'eye', x: -21.45, z: -11.8, r: 1 }, { id: 'stride', x: 21.3, z: -20, r: 3 },
    { id: 'arm', x: -10.4, z: 4.62, r: 0 }, { id: 'coat', x: -21.35, z: -28, r: 1 }, { id: 'spark', x: 21.45, z: -8.4, r: 3 }, { id: 'scav', x: -8.6, z: -10.6, r: 3 }],
  boxes: [{ x: 0, z: -12.6, r: 0, room: 'hall', shift: 3 }, { x: 12.5, z: 5, r: 0, room: 'workshop' }, { x: -18.6, z: 13.2, r: 2, room: 'dorm' }, { x: -15, z: -13.2, r: 0, room: 'archive' }, { x: -10, z: -31, r: 0, room: 'yard' }],
  power: { x: 21.75, z: -11.5, r: 3 }, forge: { x: 14, z: -30.6, r: 0 }, trap: { x: 0, z: 4, sx: 1.7, sz: 4.21, r: 0 }, blade: { x: 21.8, z: 0.8, r: 3, cost: 3000 },
  pads: [{ x: -18.6, z: 0.6, r: 0, yaw: -Math.PI / 2 }, { x: 18.4, z: -28.6, r: 0, yaw: Math.PI / 2 }], carts: [{ x: -7.35, z: 11.7, r: 1 }, { x: 7.35, z: -11.3, r: 3 }],
  // the old secret: ravens that watch, urns that drink, the statue in the hall
  ravens: [{ x: -4.2, y: 3.02, z: 3.55, r: 2 }, { x: 21.4, y: 2.35, z: 10.6, r: 1 }, { x: -21.4, y: 2.35, z: 12.4, r: 3 }, { x: 19.6, y: 1.9, z: -0.6, r: 2 }, { x: -9, y: 4.04, z: -32, r: 2 }],
  urns: [{ x: 20.9, z: 2.9 }, { x: -9.0, z: -2.0 }, { x: -13.5, z: -16.2 }], statue: { x: 0, y: 2.52, z: -4.9 },
  start: [[0, 9.5], [-2.6, 10.6], [2.6, 10.6], [0, 12]]
};
RAVEN_SITE.boxes[0].x = 2.6;
// The Zombies map in use. Every module that imports these sees the change.
export let SITE = RAVEN_SITE, ROOMS = RAVEN_ROOMS;
export const useSite = (site, rooms) => { SITE = site; ROOMS = rooms; };

function openings(room, side) {
  const [x0, z0, x1, z1] = ROOMS[room], at = { n: z0, s: z1, w: x0, e: x1 }[side], ax = side === 'n' || side === 's', out = [];
  for (const w of SITE.windows) if (Math.abs((ax ? w.z : w.x) - at) < 0.01 && (ax ? w.x > x0 && w.x < x1 : w.z > z0 && w.z < z1)) out.push({ at: (ax ? w.x - x0 : w.z - z0), w: WIN, type: 'window', glass: false });
  for (const d of SITE.doors) if (d.ax === ax && Math.abs((ax ? d.z : d.x) - at) < 0.01 && (ax ? d.x > x0 && d.x < x1 : d.z > z0 && d.z < z1)) out.push({ at: (ax ? d.x - x0 : d.z - z0), w: DOOR, type: 'door' });
  return out;
}

export function buildRavenmoor(k) {
  useSite(RAVEN_SITE, RAVEN_ROOMS);
  basics(k); k.mat('dirtMound', new THREE.MeshStandardMaterial({ color: 0x2b241c, roughness: 1, envMapIntensity: 0.2 })); for (const c of ['tinGreen', 'plankDark', 'plank', 'brickDark', 'brickGrey', 'stuccoGreen', 'stuccoGrey', 'floorTile', 'floorWood', 'tileGrey', 'limestone', 'stuccoWhite']) paint(k, c);
  const r = mulberry(1917), wall = (x0, z0, x1, z1, key, gaps, h = H) => k.wall(x0, z0, x1, z1, { h, thick: 0.3, key, gaps, lintel: 2.6 });
  // outer walls, then the ones between rooms; every opening is asked for once
  wall(-22.15, 14, 22.15, 14, 'brickDark', ['dorm', 'lobby', 'workshop'].flatMap((n) => openings(n, 's').map((g) => ({ ...g, at: g.at + ROOMS[n][0] + 22.15 }))));
  wall(-22.15, -14, 22.15, -14, 'brickDark', ['archive', 'hall', 'power'].flatMap((n) => openings(n, 'n').map((g) => ({ ...g, at: g.at + ROOMS[n][0] + 22.15 }))));
  for (const [x, s] of [[-22, 'w'], [22, 'e']]) wall(x, -13.85, x, 13.85, 'brickDark', (s === 'w' ? ['archive', 'dorm'] : ['power', 'workshop']).flatMap((n) => openings(n, s).map((g) => ({ ...g, at: g.at + ROOMS[n][1] + 13.85 }))));
  wall(-21.85, 4, 21.85, 4, 'stuccoGrey', ['dorm', 'lobby', 'workshop'].flatMap((n) => openings(n, 'n').map((g) => ({ ...g, at: g.at + ROOMS[n][0] + 21.85 }))));
  for (const x of [-8, 8]) { const a = x < 0 ? 'dorm' : 'lobby', b = x < 0 ? 'archive' : 'hall'; wall(x, 4.15, x, 13.85, 'stuccoGrey', openings(a, 'e').map((g) => ({ ...g, at: g.at - 0.15 }))); wall(x, -13.85, x, 3.85, 'stuccoGrey', openings(b, 'e').map((g) => ({ ...g, at: g.at - 0.15 }))); }
  // plaster inside the brick, a tiled band and a skirting
  const line = (room, side, key) => { const [x0, z0, x1, z1] = ROOMS[room], ax = side === 'n' || side === 's', c = { n: z0, s: z1, w: x0, e: x1 }[side], a0 = (ax ? x0 : z0) + 0.15, a1 = (ax ? x1 : z1) - 0.15, face = { n: 's', s: 'n', w: 'e', e: 'w' }[side]; let cur = a0; const put = (s0, s1, y0, y1) => { if (s1 - s0 > 0.03 && y1 > y0) onFace(k, face, c, (s0 + s1) / 2, (y0 + y1) / 2, 0.165, s1 - s0, y1 - y0, 0.03, key); }; for (const g of openings(room, side).sort((p, q) => p.at - q.at)) { const m = (ax ? x0 : z0) + g.at; put(cur, m - g.w / 2, 0, H); put(m - g.w / 2, m + g.w / 2, g.type === 'window' ? 2.1 : 2.6, H); if (g.type === 'window') put(m - g.w / 2, m + g.w / 2, 0, 1.05); cur = m + g.w / 2; } put(cur, a1, 0, H); };
  for (const [room, sides, key] of [['lobby', 's', 'stuccoGreen'], ['dorm', 'sw', 'stuccoWhite'], ['workshop', 'se', 'stuccoGrey'], ['archive', 'nw', 'stuccoGreen'], ['hall', 'n', 'stuccoWhite'], ['power', 'ne', 'stuccoGrey']]) for (const s of sides) line(room, s, key);
  for (const [room, key] of [['lobby', 'floorTile'], ['dorm', 'floorWood'], ['hall', 'floorTile'], ['archive', 'floorWood'], ['workshop', 'concrete'], ['power', 'concrete']]) { const [x0, z0, x1, z1] = ROOMS[room]; box(k, x1 - x0, 0.04, z1 - z0, (x0 + x1) / 2, 0.02, (z0 + z1) / 2, key); }
  (k.slabs ||= []).push({ minX: -22, maxX: 22, minZ: -14, maxZ: 14, maxY: 0.04 });
  k.solid(-22.4, H, -14.4, 22.4, H + 0.25, 14.4, 'concrete', 'roof', { minimap: false });
  // ceiling beams and hanging pipes
  for (const [x0, z0, x1, z1] of Object.values(ROOMS).slice(0, 6)) for (let x = x0 + 2.6; x < x1 - 1; x += 3.4) box(k, 0.2, 0.22, z1 - z0 - 0.3, x, H - 0.11, (z0 + z1) / 2, 'plank');
  k.pipe([-21.6, 3.15, 3.6], [21.6, 3.15, 3.6], 0.07, 'rust'); k.pipe([8.5, 3.0, -13.6], [21.6, 3.0, -13.6], 0.1, 'rust');
  // window reveals and door frames
  for (const w of SITE.windows) { const ax = !w.nx, f = ax ? 's' : 'e'; for (const s of [-1, 1]) onFace(k, f, ax ? w.z : w.x, (ax ? w.x : w.z) + s * (WIN / 2 - 0.05), 1.58, 0, 0.1, 1.06, 0.42, 'plank'); onFace(k, f, ax ? w.z : w.x, ax ? w.x : w.z, 1.07, 0, WIN + 0.2, 0.07, 0.5, 'limestone'); onFace(k, f, ax ? w.z : w.x, ax ? w.x : w.z, 2.12, 0, WIN + 0.2, 0.09, 0.42, 'plank'); k.physics.addBox(ax ? w.x - WIN / 2 : w.x - 0.15, 1.05, ax ? w.z - 0.15 : w.z - WIN / 2, ax ? w.x + WIN / 2 : w.x + 0.15, 2.6, ax ? w.z + 0.15 : w.z + WIN / 2, { type: 'wall', pass: true }); }
  for (const d of SITE.doors) { const f = d.ax ? 's' : 'e', c = d.ax ? d.z : d.x, a = d.ax ? d.x : d.z; for (const s of [-1, 1]) onFace(k, f, c, a + s * (DOOR / 2 + 0.03), 1.3, 0, 0.12, 2.6, 0.44, 'plank'); onFace(k, f, c, a, 2.63, 0, DOOR + 0.18, 0.12, 0.44, 'plank'); }

  dressing(k, r);

  // ---- outside: front of the building, parapet, sign, dead garden, walls of the courtyard
  for (const z of [-14, 14]) box(k, 45, 0.55, 0.5, 0, H + 0.5, z, 'brickDark'); for (const x of [-22, 22]) box(k, 0.5, 0.55, 28.6, x, H + 0.5, 0, 'brickDark');
  box(k, 15, 3.4, 9, 0, H + 1.9, 8.5, 'brickDark'); box(k, 15.6, 0.3, 9.6, 0, H + 3.7, 8.5, 'limestone'); for (let i = -2; i <= 2; i++) { box(k, 1.1, 1.6, 0.06, i * 2.7, H + 1.95, 13.02, i === 1 ? 'windowGlow' : 'glass'); box(k, 1.4, 0.12, 0.2, i * 2.7, H + 1.08, 13.05, 'limestone'); }
  for (const s of [-1, 1]) { box(k, 6, 2.0, 7, s * 15, H + 1.2, -4, 'brickGrey'); box(k, 1.1, 2.6, 1.1, s * 10.5, H + 1.5, 9, 'brickDark'); }
  box(k, 3.0, 2.9, 0.25, 0, 1.45, 14.25, 'plank'); for (const y of [0.7, 1.3, 1.9, 2.4]) box(k, 3.4, 0.2, 0.08, 0, y, 14.42, 'plankDark', 1); box(k, 4.4, 0.2, 2.2, 0, 3.0, 15.2, 'limestone'); for (const s of [-1.9, 1.9]) k.solid(s - 0.16, 0, 15.9, s + 0.16, 3, 16.2, 'limestone', 'pillar');
  P.textSign(k, 'RAVENMOOR INFIRMARY', 0, 3.45, 16.35, 5.2, 0.62, 's', '#cfc8b0', '#1b1d1c', false);
  for (const [x0, z0, x1, z1] of [[-22, -32, 22, -32], [-22, -31.85, -22, -14.15], [22, -31.85, 22, -14.15]]) k.wall(x0, z0, x1, z1, { h: 3.4, thick: 0.4, key: 'brickGrey' });
  for (let x = -21; x <= 21; x += 6) { box(k, 0.7, 3.9, 0.7, x, 1.95, -32, 'brickDark'); box(k, 0.9, 0.16, 0.9, x, 3.96, -32, 'limestone'); }
  P.fountain(k, 0, -22.6, 2.5, 'limestone');
  for (const [x, z, s] of [[-12, -23, 1.2], [18, -24.5, 1.1], [-26.5, 20, 1.5], [26, 24, 1.6], [-12, 26, 1.3], [11, 29, 1.5], [28, -6, 1.2], [-28.5, -12, 1.4]]) deadTree(k, x, z, s, r);
  for (let i = 0; i < 16; i++) grave(k, -26 + (i % 8) * 7.2 + r() * 1.4, 23 + ((i / 8) | 0) * 5 + r(), r);
  P.fence(k, -31, 35, 31, 35, 2.4); P.fence(k, -31, -34, -31, 35, 2.4); P.fence(k, 31, -34, 31, 35, 2.4);
  k.physics.addBox(-32, 0, 34.8, 32, 6, 35.4, { type: 'wall' });

  // ---- furniture. Low, along the walls, and clear of everything you can buy
  const near = [...SITE.windows, ...SITE.guns, ...SITE.perks, ...SITE.boxes, ...SITE.pads, ...SITE.carts, ...SITE.urns, SITE.power, SITE.blade].map((o) => [o.x, o.z]), ways = [...near, ...SITE.doors.map((d) => [d.x, d.z])], rm = (n, m = 0.2) => { const [a, b, c, d] = ROOMS[n]; return [a + m, b + m, c - m, d - m]; };
  P.furnish(k, rm('workshop'), 'workshop', ways, r); P.furnish(k, rm('archive'), 'store', ways, r);
  desk(k, 0, 7.0); P.bench(k, -5.4, 9.8, 1); P.bench(k, 5.4, 9.8, 1);
  for (const [x, z] of [[-19.9, 11.2], [-12.0, 11.2], [-19.9, 7.0], [-12.0, 7.2]]) bed(k, x, z, r);
  P.generator(k, 15.5, -9.6, 1); P.drums(k, 10.2, -12.4, 3, 'plasticBlue'); k.solid(18.6, 0, -1.4, 20.6, 1.9, 0.2, 'tinGreen', 'prop'); k.pipe([16, 1.2, -9.6], [16, 3.2, -9.6], 0.09, 'steel');
  for (const [x, z] of [[-3.6, -1.6], [3.6, -1.6], [-3.6, -8.2], [3.6, -8.2]]) { k.solid(x - 0.35, 0, z - 0.35, x + 0.35, H, z + 0.35, 'stuccoWhite', 'pillar'); box(k, 0.9, 0.18, 0.9, x, 0.09, z, 'limestone'); }
  k.solid(-1.2, 0, -5.5, 1.2, 0.86, -4.3, 'limestone', 'barrier'); statue(k, 0, -4.9);
  for (const [x, z] of [[-15.6, -7.4], [-13, 0.4]]) P.table(k, x, z, 0, { round: false });
  // litter: papers and plaster
  for (let i = 0; i < 70; i++) { const g = new THREE.PlaneGeometry(0.21, 0.29); g.rotateX(-Math.PI / 2); g.rotateY(r() * 6); g.translate(-21 + r() * 42, 0.046 + r() * 0.004, -13 + r() * 26); k.deco(g, 'chalk'); }
  // light: six lamps that really shine, the rest only glow
  const lamp = (x, z, color = 0xffb066, i = 26, d = 15, key = 'lampWarm') => { k.pipe([x, H, z], [x, 2.95, z], 0.012, 'gun'); const g = new THREE.CylinderGeometry(0.05, 0.24, 0.16, 14, 1, true); g.translate(x, 2.9, z); k.deco(g, 'gun'); const b = new THREE.SphereGeometry(0.075, 10, 8); b.translate(x, 2.85, z); k.deco(b, key); if (i) k.lightDefs.push({ x, y: 2.7, z, color, intensity: i, dist: d }); };
  lamp(0, 9.2); lamp(0, -1.4, 0xffc080, 26, 17); lamp(0, -9.4, 0xffc080, 0); lamp(15, 9.2, 0xffa558, 22, 14); lamp(-15, 9.2, 0xffb878, 20, 14); lamp(15, -5, 0x9fd0ff, 22, 15, 'lampCool'); lamp(-15, -5, 0xffb066, 20, 15); lamp(-5, -11); lamp(5, -11);
  k.lampPost(-20.5, -16.5, { h: 4.2, dir: 0, glowOpacity: 0.5, size: 1.4 }); k.lampPost(20.5, -30.5, { h: 4.2, dir: Math.PI, glowOpacity: 0.5, size: 1.4 }); k.lampPost(-9, 19, { h: 4.6, dir: 0, glowOpacity: 0.5, size: 1.5 }); k.lampPost(10, 19, { h: 4.6, dir: Math.PI, glowOpacity: 0.5, size: 1.5 });
  // the machines themselves are put there by the mode; here is what you bump into
  const lump = (o, w, d, h, type = 'prop') => { const t = o.r % 2, a = t ? d : w, b = t ? w : d; k.physics.addBox(o.x - a / 2, 0, o.z - b / 2, o.x + a / 2, h, o.z + b / 2, { type }); k.rects.push({ minX: o.x - a / 2, minZ: o.z - b / 2, maxX: o.x + a / 2, maxZ: o.z + b / 2, h, type: 'crate' }); };
  for (const o of SITE.perks) lump(o, 1.0, 0.76, 2); for (const o of SITE.carts) lump(o, 1.1, 0.7, 2); for (const o of SITE.urns) lump({ ...o, r: 0 }, 0.5, 0.5, 1); for (const o of SITE.boxes) { lump(o, 1.95, 0.84, 0.74, 'crateSpot'); const t = o.r % 2; box(k, t ? 1.1 : 2.2, 0.05, t ? 2.2 : 1.1, o.x, 0.065, o.z, 'plankDark', 1); } lump(SITE.forge, 2.6, 1.2, 2.8);
  for (const s of SITE.start) k.rawSpawns.push(s);
}
// Everything that makes the rooms feel lived in, and then left in a hurry.
function dressing(k, r) {
  const cv = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.userData.own = true; return t; }, flat = { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 };
  // four stains on one sheet: a pool, a smear, a spray and a hand
  const gore = cv(512, 512, (g) => { const blot = (x, y, a, n, s) => { for (let i = 0; i < n; i++) { const q = r() * 6.28, d = r() * r() * s; g.globalAlpha = 0.25 + r() * 0.6; g.fillStyle = r() < 0.5 ? '#3a0806' : '#250403'; g.beginPath(); g.ellipse(x + Math.cos(q) * d, y + Math.sin(q) * d, a * (0.3 + r()), a * (0.3 + r() * 0.8), q, 0, 7); g.fill(); } }; blot(128, 128, 26, 60, 62); for (let i = 0; i < 9; i++) blot(290 + i * 24, 128 + Math.sin(i) * 16, 15 - i, 12, 26 - i * 2); for (let i = 0; i < 130; i++) { const a = r() * 6.28, d = 12 + r() * 104; g.globalAlpha = 0.8 - d / 190; g.fillStyle = '#35070a'; g.beginPath(); g.ellipse(128 + Math.cos(a) * d, 384 + Math.sin(a) * d, 1 + r() * 8, 1 + r() * 3, a, 0, 7); g.fill(); } g.globalAlpha = 0.72; g.fillStyle = '#3a0806'; g.strokeStyle = '#3a0806'; g.lineCap = 'round'; g.beginPath(); g.ellipse(384, 400, 26, 32, 0, 0, 7); g.fill(); [[-24, -30, -0.35], [-9, -36, -0.1], [6, -37, 0.08], [20, -31, 0.26]].forEach(([x, y, a]) => { g.lineWidth = 12; g.beginPath(); g.moveTo(384 + x, 400 + y * 0.6); g.lineTo(384 + x + Math.sin(a) * 60, 400 + y - 40); g.stroke(); }); g.beginPath(); g.moveTo(362, 404); g.lineTo(336, 378); g.stroke(); g.lineWidth = 9; for (const x of [368, 384, 398]) { g.globalAlpha = 0.4; g.beginPath(); g.moveTo(x, 420); g.lineTo(x + 2, 455 + r() * 40); g.stroke(); } });
  const web = cv(256, 256, (g) => { g.strokeStyle = 'rgba(215,225,235,.5)'; g.lineWidth = 1.3; const n = 7; for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI / 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 250, Math.sin(a) * 250); g.stroke(); } for (let d = 24; d < 236; d += 17 + r() * 9) { g.beginPath(); for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI / 2, x = Math.cos(a) * d, y = Math.sin(a) * d; if (!i) g.moveTo(x, y); else { const b = ((i - 0.5) / n) * Math.PI / 2; g.quadraticCurveTo(Math.cos(b) * d * 0.9, Math.sin(b) * d * 0.9, x, y); } } g.stroke(); } }); web.flipY = false;
  const beam = cv(64, 128, (g) => { const v = g.createLinearGradient(0, 0, 0, 128); v.addColorStop(0, 'rgba(150,185,255,.55)'); v.addColorStop(0.5, 'rgba(130,165,240,.2)'); v.addColorStop(1, 'rgba(120,150,230,0)'); g.fillStyle = v; g.fillRect(0, 0, 64, 128); g.globalCompositeOperation = 'destination-in'; const h = g.createLinearGradient(0, 0, 64, 0); h.addColorStop(0, 'rgba(0,0,0,0)'); h.addColorStop(0.25, '#000'); h.addColorStop(0.75, '#000'); h.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = h; g.fillRect(0, 0, 64, 128); });
  const faces = cv(512, 256, (g) => { for (let i = 0; i < 4; i++) { const x = i * 128; const b = g.createRadialGradient(x + 64, 120, 8, x + 64, 128, 130); b.addColorStop(0, ['#5a4a34', '#3f4a44', '#54402f', '#3a3c4c'][i]); b.addColorStop(1, '#0d0b09'); g.fillStyle = b; g.fillRect(x, 0, 128, 256); g.fillStyle = ['#16130f', '#1d1714', '#101418', '#1a1210'][i]; g.beginPath(); g.ellipse(x + 64, 262, 54, 104, 0, 0, 7); g.fill(); g.fillStyle = '#a58a6c'; g.beginPath(); g.ellipse(x + 64, 112, 23, 31, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(20,10,6,.75)'; for (const s of [-9, 9]) { g.beginPath(); g.ellipse(x + 64 + s, 108, 5, 4, 0, 0, 7); g.fill(); } g.fillRect(x + 56, 126, 16, 2); g.fillStyle = ['#2b2017', '#9a968c', '#1a120c', '#5a4632'][i]; g.beginPath(); g.ellipse(x + 64, 88, 26, 17, 0, Math.PI, 0); g.fill(); if (i !== 2) { g.fillStyle = '#d8d2c2'; g.fillRect(x + 58, 146, 12, 16); } if (i === 1) { g.strokeStyle = 'rgba(0,0,0,.8)'; g.lineWidth = 5; for (let q = 0; q < 6; q++) { g.beginPath(); g.moveTo(x + 40 + r() * 48, 92 + r() * 12); g.lineTo(x + 40 + r() * 48, 128 + r() * 12); g.stroke(); } } } });
  k.mat('txtGore', new THREE.MeshStandardMaterial({ map: gore, roughness: 0.92, envMapIntensity: 0.2, ...flat })); k.mat('txtWeb', new THREE.MeshBasicMaterial({ map: web, side: THREE.DoubleSide, transparent: true, depthWrite: false, opacity: 0.4 })); k.mat('lampShaft', new THREE.MeshBasicMaterial({ map: beam, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, opacity: 0.42, fog: false })); k.mat('txtFaces', new THREE.MeshStandardMaterial({ map: faces, roughness: 0.55 }));
  k.mat('frameMarble', new THREE.MeshStandardMaterial({ color: 0xa9a69b, roughness: 0.62, envMapIntensity: 0.6 })); k.mat('frameShade', new THREE.MeshStandardMaterial({ color: 0x0b0a0c, roughness: 1 })); k.mat('brassPlate', new THREE.MeshStandardMaterial({ color: 0x9a7a3a, roughness: 0.38, metalness: 0.85 })); k.mat('panelWood', new THREE.MeshStandardMaterial({ color: 0x4a3222, roughness: 0.62, envMapIntensity: 0.5 })); k.mat('wax', new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.5, emissive: 0x4a2a10, emissiveIntensity: 0.6 })); k.mat('lampFlame', new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.5, 0.4) }));
  const uv = (g, u0, v0, u1, v1) => { const a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, u0 + a.getX(i) * (u1 - u0), v0 + a.getY(i) * (v1 - v0)); return g; }, stain = (i) => uv(new THREE.PlaneGeometry(1, 1), (i % 2) * 0.5, i < 2 ? 0.5 : 0, (i % 2) * 0.5 + 0.5, i < 2 ? 1 : 0.5);
  // panelling, rails and skirting on every inside wall, cut around doors and windows
  const inner = { n: 's', s: 'n', w: 'e', e: 'w' };
  for (const [room, [x0, z0, x1, z1]] of Object.entries(ROOMS)) {
    if (room === 'yard') continue; const fine = ['lobby', 'hall', 'archive'].includes(room);
    for (const side of 'nsew') { const ax = side === 'n' || side === 's', c = { n: z0, s: z1, w: x0, e: x1 }[side], a0 = (ax ? x0 : z0) + 0.16, a1 = (ax ? x1 : z1) - 0.16, thick = 0.2; let cur = a0;
      const run = (s0, s1, low) => { const L = s1 - s0; if (L < 0.08) return; const m = (s0 + s1) / 2, put = (y, h, d, key) => onFace(k, inner[side], c, m, y, thick - 0.02, L, h, d, key, 1); put(0.1, 0.2, 0.05, 'plankDark'); if (low) return; if (fine) { onFace(k, inner[side], c, m, 0.56, thick - 0.03, L, 0.76, 0.025, 'panelWood'); const n = Math.max(1, Math.round(L / 0.62)); for (let i = 0; i <= n; i++) onFace(k, inner[side], c, s0 + 0.04 + (L - 0.08) * i / n, 0.56, thick - 0.012, 0.075, 0.74, 0.03, 'plankDark', 1); } put(0.98, 0.08, 0.055, 'plankDark'); };
      for (const g of openings(room, side).sort((p, q) => p.at - q.at)) { const m = (ax ? x0 : z0) + g.at; run(cur, m - g.w / 2 - 0.1); if (g.type === 'window') run(m - g.w / 2 - 0.1, m + g.w / 2 + 0.1, true); cur = m + g.w / 2 + 0.1; } run(cur, a1);
      onFace(k, inner[side], c, (a0 + a1) / 2, H - 0.07, thick - 0.02, a1 - a0, 0.12, 0.07, 'plankDark', 1);
    }
    // webs in the corners under the ceiling
    for (const [cx, cz, a] of [[x0 + 0.2, z0 + 0.2, 0], [x1 - 0.2, z0 + 0.2, -Math.PI / 2], [x1 - 0.2, z1 - 0.2, Math.PI], [x0 + 0.2, z1 - 0.2, Math.PI / 2]]) if (r() < 0.8) { const g = new THREE.PlaneGeometry(1.2, 1.2).translate(0.6, -0.6, 0), n = uv(g, 0, 1, 1, 0); n.rotateY(-Math.PI / 4 + a); n.translate(cx, H - 0.2, cz); k.deco(n, 'txtWeb'); }
  }
  // blood where it happened
  for (const [x, z, i, s] of [[-3.4, 11.4, 0, 1.6], [2.2, 5.1, 1, 2.1], [-6, 1.2, 0, 1.9], [5.6, -7.6, 1, 2.3], [-1.4, -11.8, 2, 2], [12.6, 11.2, 0, 1.5], [18.4, 6.2, 2, 2.2], [-15.8, 9.2, 1, 2.6], [-20.4, 4.9, 0, 1.4], [-11.4, -8.6, 0, 1.8], [-18.6, -8.4, 2, 1.9], [12.4, -3.4, 1, 2.2], [19.4, -11.2, 0, 1.7], [-15.6, 5.4, 2, 1.8]]) { const g = stain(i); g.scale(s, s, 1); g.rotateX(-Math.PI / 2); g.rotateY(r() * 6); g.translate(x, 0.047, z); k.deco(g, 'txtGore'); }
  const wallStain = (f, c, a, y, i, s) => { const g = stain(i), S = { s: [0, 0, 1], n: [Math.PI, 0, -1], e: [Math.PI / 2, 1, 0], w: [-Math.PI / 2, -1, 0] }[f]; g.scale(s, s, 1); g.rotateY(S[0]); if (S[1]) g.translate(c + S[1] * 0.2, y, a); else g.translate(a, y, c + S[2] * 0.2); k.deco(g, 'txtGore'); };
  wallStain('n', 14, 2.0, 1.75, 3, 0.75); wallStain('s', -14, 0.1 + 2.0, 2.1, 2, 1.5); wallStain('e', -22, -11.6 + 2.6, 1.8, 2, 1.7); wallStain('w', 22, 3.0 + 3.2, 1.6, 3, 0.8); wallStain('e', -22, 11.2, 1.7, 3, 0.7); wallStain('n', 4, 5.8, 1.8, 2, 1.4); wallStain('s', 4, -5.6, 1.7, 3, 0.75); wallStain('n', 14, -19.4, 1.9, 2, 1.6);
  // portraits; one of them has been scratched out
  const portrait = (f, c, a, i, s = 1) => { const ax = f === 'n' || f === 's', g = uv(new THREE.PlaneGeometry(0.62 * s, 0.86 * s), i / 4, 0, (i + 1) / 4, 1), S = { s: [0, 0, 1], n: [Math.PI, 0, -1], e: [Math.PI / 2, 1, 0], w: [-Math.PI / 2, -1, 0] }[f]; onFace(k, f, c, a, 2.08, 0.18, 0.78 * s, 1.02 * s, 0.05, 'brassPlate'); g.rotateZ((r() - 0.5) * 0.09); g.rotateY(S[0]); if (ax) g.translate(a, 2.08, c + S[2] * 0.215); else g.translate(c + S[1] * 0.215, 2.08, a); k.deco(g, 'txtFaces'); };
  portrait('n', 4, 3.6, 0); portrait('n', 4, -3.6, 1); portrait('s', -14, 0 - 2.6, 2, 1.1); portrait('w', 8, -10.6 + 1.6, 3); portrait('e', -8, -8.6, 0); portrait('s', 4, 3.4, 2); portrait('w', -8, 1.9, 1);
  // moonlight falling in through the gaps between the boards
  for (const w of SITE.windows) for (let i = 0; i < 3; i++) { const t = (i - 1) * 0.55, L = 3.4 + (i % 2) * 0.5, g = new THREE.PlaneGeometry(0.42, L); g.translate(0, -L / 2, 0); g.rotateX(0.98); g.rotateY(Math.atan2(w.nx, w.nz)); g.translate(w.x - w.nx * 0.25 + (w.nz ? t : 0), 2.0, w.z - w.nz * 0.25 + (w.nx ? t : 0)); k.deco(g, 'lampShaft'); }
  // candles on the desk, the plinth and the floor
  const candle = (x, y, z, h) => { const c = new THREE.CylinderGeometry(0.022, 0.028, h, 10); c.translate(x, y + h / 2, z); k.deco(c, 'wax'); const f = new THREE.SphereGeometry(0.013, 8, 8).scale(1, 2.3, 1); f.translate(x, y + h + 0.03, z); k.deco(f, 'lampFlame'); };
  for (const [x, y, z] of [[1.75, 1.09, 6.8], [1.62, 1.09, 7.05], [-1.0, 0.87, -4.42], [-0.86, 0.87, -4.56], [0.96, 0.87, -4.42], [1.05, 0.87, -4.62], [-0.5, 0.04, -3.9], [0.4, 0.04, -3.86], [-20.9, 0.04, -2.2], [-20.7, 0.04, -2.0], [-9.4, 0.04, 5.4]]) candle(x, y, z, 0.09 + r() * 0.12);
  // gurneys, a wheelchair, drip stands, screens
  gurney(k, -6.7, -0.9, 0, r); gurney(k, 6.6, -3.4, 0.35, r); gurney(k, -4.4, 5.05, 1, r); wheelchair(k, 5.6, 5.2, 2.4); wheelchair(k, -12.4, 9.4, 0.8); wheelchair(k, -6.9, -6.3, -0.7);
  for (const [x, z] of [[-18.7, 10.6], [-13.1, 6.4], [-7.0, -2.5]]) drip(k, x, z); for (const [x, z, a] of [[-18.0, 11.4, 0.2], [-13.9, 7.0, -0.25]]) screen(k, x, z, a);
}
export function gurney(k, x, z, a, r) { const p = P.at(k, x, z, a); for (const s of [-1, 1]) for (const q of [-0.7, 0.7]) { p.cyl(0.014, 0.014, 0.62, 'steel', s * 0.24, 0.42, q); p.cyl(0.055, 0.055, 0.03, 'gun', s * 0.24, 0.1, q, 0, Math.PI / 2, 14); } p.box(0.6, 0.04, 1.85, 'steel', 0, 0.74, 0); p.box(0.56, 0.09, 1.8, 'cloth3', 0, 0.8, 0); p.box(0.42, 0.08, 0.28, 'chalk', 0, 0.88, -0.68); for (const s of [-1, 1]) { p.cyl(0.012, 0.012, 0.9, 'steel', s * 0.31, 0.98, 0.1, Math.PI / 2); for (const q of [-0.3, 0.5]) p.cyl(0.01, 0.01, 0.24, 'steel', s * 0.31, 0.87, q); } p.box(0.62, 0.3, 0.7, 'cloth3', 0, 0.72, 0.42); p.hit(0.7, 0.9, 1.9, 'prop'); }
function wheelchair(k, x, z, a) { const p = P.at(k, x, z, a), T = (r, t) => new THREE.TorusGeometry(r, t, 6, 26); for (const s of [-1, 1]) { p.geo(T(0.29, 0.014).rotateY(Math.PI / 2), 'gun', s * 0.29, 0.3, 0.06); p.geo(T(0.25, 0.007).rotateY(Math.PI / 2), 'steel', s * 0.32, 0.3, 0.06); for (let i = 0; i < 4; i++) p.cyl(0.004, 0.004, 0.56, 'steel', s * 0.29, 0.3, 0.06, (i * Math.PI) / 4, 0, 5); p.geo(T(0.07, 0.014).rotateY(Math.PI / 2), 'gun', s * 0.22, 0.08, -0.36); p.cyl(0.012, 0.012, 0.95, 'steel', s * 0.24, 0.62, 0.22); p.cyl(0.012, 0.012, 0.44, 'steel', s * 0.24, 0.7, 0.0, Math.PI / 2); p.cyl(0.012, 0.012, 0.5, 'steel', s * 0.22, 0.28, -0.32, -0.5); } p.box(0.46, 0.035, 0.44, 'cloth0', 0, 0.48, 0); p.box(0.46, 0.46, 0.03, 'cloth0', 0, 0.8, 0.22); p.box(0.4, 0.02, 0.16, 'steel', 0, 0.12, -0.5); p.hit(0.66, 0.9, 0.9, 'prop'); }
function drip(k, x, z) { const p = P.at(k, x, z, 0); p.cyl(0.012, 0.012, 1.75, 'steel', 0, 0.9, 0); for (let i = 0; i < 5; i++) { const a = i * 1.257; p.geo(new THREE.CylinderGeometry(0.009, 0.009, 0.3, 8).rotateZ(Math.PI / 2).rotateY(-a), 'steel', Math.cos(a) * 0.14, 0.06, Math.sin(a) * 0.14); } p.cyl(0.008, 0.008, 0.3, 'steel', 0, 1.75, 0, 0, Math.PI / 2); p.box(0.11, 0.2, 0.03, 'chalk', 0.13, 1.62, 0); }
function screen(k, x, z, a) { const p = P.at(k, x, z, a); for (let i = -1; i <= 1; i++) { p.box(0.02, 1.5, 0.62, 'cloth3', Math.abs(i) * 0.06, 0.95, i * 0.66, 0, i * 0.18); for (const s of [-0.32, 0.32]) p.cyl(0.012, 0.012, 1.75, 'steel', Math.abs(i) * 0.06, 0.88, i * 0.66 + s); } p.hit(0.2, 1.7, 1.9, 'prop'); }
function desk(k, x, z) { k.solid(x - 2.2, 0, z - 0.35, x + 2.2, 1.02, z + 0.35, 'plank', 'barrier'); box(k, 4.7, 0.07, 0.95, x, 1.05, z, 'plankDark', 1); const p = P.at(k, x, z); p.box(0.46, 0.34, 0.4, 'gun', -1.2, 1.26, 0); p.box(0.3, 0.05, 0.22, 'chalk', 0.6, 1.11, 0); p.cyl(0.05, 0.07, 0.3, 'frameGreen', 1.7, 1.24, 0); }
function bed(k, x, z, r) { const p = P.at(k, x, z, 0), tip = r() < 0.3 ? 0.2 : 0; for (const a of [-0.42, 0.42]) for (const b of [-0.95, 0.95]) p.cyl(0.025, 0.025, b < 0 ? 1.05 : 0.8, 'steel', a, b < 0 ? 0.52 : 0.4, b); for (let i = 0; i < 5; i++) p.cyl(0.012, 0.012, 0.5, 'steel', -0.32 + i * 0.16, 0.78, -0.95); p.box(0.88, 0.05, 1.9, 'steel', 0, 0.42, 0); p.box(0.84, 0.16, 1.8, 'cloth3', tip, 0.53, 0, 0, tip); p.box(0.5, 0.1, 0.32, 'chalk', tip, 0.65, -0.68); p.hit(0.95, 0.72, 2.0, 'prop'); }
// a hooded mourner with folded wings and a raven on the wrist
function statue(k, x, z) {
  const p = P.at(k, x, z, 0, 0.86), M = 'frameMarble', robe = new THREE.LatheGeometry([[0, 0], [0.4, 0], [0.41, 0.05], [0.33, 0.3], [0.25, 0.62], [0.2, 0.9], [0.225, 1.12], [0.245, 1.28], [0.19, 1.4], [0.1, 1.47], [0, 1.48]].map((q) => new THREE.Vector2(...q)), 72), A = robe.attributes.position;
  for (let i = 0; i < A.count; i++) { const a = Math.atan2(A.getZ(i), A.getX(i)), y = A.getY(i), f = 1 + (0.085 * Math.sin(a * 11 + Math.sin(y * 3) * 1.4) + 0.04 * Math.sin(a * 23 + 1)) * Math.max(0.12, 1 - y / 1.15); A.setX(i, A.getX(i) * f); A.setZ(i, A.getZ(i) * f * 0.82); } robe.computeVertexNormals(); p.geo(robe, M);
  const hood = new THREE.SphereGeometry(0.155, 26, 20, 0, Math.PI * 2, 0, Math.PI * 0.82), B = hood.attributes.position; for (let i = 0; i < B.count; i++) { const zf = B.getZ(i), y = B.getY(i); if (zf > 0.05) B.setZ(i, zf * (1.05 + 0.25 * Math.max(0, y / 0.155))); } hood.computeVertexNormals(); p.geo(hood, M, 0, 1.6, 0, 0.16); p.geo(new THREE.SphereGeometry(0.105, 18, 14).scale(0.86, 1.1, 0.7), 'frameShade', 0, 1.575, 0.088);
  for (const s of [-1, 1]) { const w = new THREE.Shape(); w.moveTo(0, 0); w.bezierCurveTo(0.2, 0.34, 0.5, 0.44, 0.56, 0.2); w.bezierCurveTo(0.56, -0.24, 0.42, -0.72, 0.2, -1.12); w.bezierCurveTo(0.2, -0.72, 0.08, -0.34, 0, 0); const g = new THREE.ExtrudeGeometry(w, { depth: 0.045, bevelEnabled: true, bevelSize: 0.018, bevelThickness: 0.018, bevelSegments: 2, curveSegments: 16 }); if (s < 0) g.rotateY(Math.PI).translate(0, 0, 0.05); g.rotateY(s * 0.55); p.geo(g, M, s * 0.06, 1.24, -0.2); for (let i = 0; i < 5; i++) { const f = new THREE.CapsuleGeometry(0.026, 0.42 - i * 0.04, 4, 8); f.scale(1, 1, 0.45); p.geo(f, M, s * (0.2 + i * 0.062), 0.62 + i * 0.12, -0.3 - i * 0.03, 0.05, s * 0.55, s * (0.16 + i * 0.05)); } }
  for (const s of [-1, 1]) { const g = new THREE.CapsuleGeometry(0.056, 0.36, 5, 12); p.geo(g, M, s * 0.185, 1.12, 0.12, -0.95, 0, s * 0.42); } p.geo(new THREE.SphereGeometry(0.062, 14, 10), M, 0, 1.03, 0.27); box(k, 0.9, 0.3, 0.03, x, 0.52, z + 0.62, 'brassPlate');
  k.physics.addBox(x - 0.4, 0.86, z - 0.4, x + 0.4, 2.6, z + 0.4, { type: 'prop' }); }
export function deadTree(k, x, z, s, r) {
  const grow = (a, d, len, rad, n) => { const b = [a[0] + d[0] * len, a[1] + d[1] * len, a[2] + d[2] * len]; const g = new THREE.CylinderGeometry(rad * 0.62, rad, len, n > 2 ? 9 : 6); g.translate(0, len / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...d))); g.translate(...a); k.deco(g, 'bark'); if (n <= 0) return; const m = n > 2 ? 2 : 2 + (r() < 0.5 ? 1 : 0); for (let i = 0; i < m; i++) { const v = new THREE.Vector3(d[0] + (r() - 0.5) * 1.35, d[1] + (r() - 0.25) * 0.55, d[2] + (r() - 0.5) * 1.35).normalize(); grow(b, v.toArray(), len * (0.62 + r() * 0.2), rad * 0.6, n - 1); } };
  grow([x, 0, z], new THREE.Vector3((r() - 0.5) * 0.2, 1, (r() - 0.5) * 0.2).normalize().toArray(), 1.9 * s, 0.17 * s, k.quality.low ? 3 : 4); k.physics.addBox(x - 0.2 * s, 0, z - 0.2 * s, x + 0.2 * s, 3, z + 0.2 * s, { type: 'tree' });
}
export function grave(k, x, z, r) { const p = P.at(k, x, z, 0), a = (r() - 0.5) * 0.25; if (r() < 0.35) { p.box(0.14, 1.1, 0.12, 'limestone', 0, 0.55, 0, 0, 0, a); p.box(0.62, 0.14, 0.12, 'limestone', -a * 0.75, 0.8, 0, 0, 0, a); } else { p.box(0.62, 0.72, 0.14, 'limestone', 0, 0.36, 0, a * 0.6, 0, a * 0.5); p.cyl(0.31, 0.31, 0.14, 'limestone', 0, 0.72, 0, Math.PI / 2, 0, 18); } p.box(0.8, 0.1, 1.7, 'dirtMound', 0, 0.05, 1.0); }

export const RAVENMOOR = {
  id: 'ravenmoor', name: 'Ravenmoor', desc: 'Zombies · an old infirmary at night', halfW: 32, halfD: 36, navCell: 1,
  theme: {
    skyTop: 0x070b16, skyMid: 0x101a2c, horizon: 0x25324a, skyBottom: 0x0b0f18, sunDir: [-0.42, 0.62, 0.46], sunSky: 0xcfdcff, sunGlow: 0.35, sunColor: 0xa9c0ff, sunInt: 2.6,
    cloud: 0.55, cloudLit: 0x42506e, cloudShadow: 0x0d121e, cloudOpacity: 0.85, cloudScale: 0.8, stars: 0.8,
    fog: 0x141c2a, fogNear: 10, fogFar: 72, haze: 0.5, hemiSky: 0x8ea4d0, hemiGround: 0x6a5c4a, hemiInt: 2.6, exposure: 1.4, envInt: 0.8, wallTex: 'concrete', wallColor: 0xa8a49a, trimColor: 0x6d6a62,
    floorTex: 'dirt', floorTile: 10, floorColor: 0x8a8578, floorRough: 0.98, floorEnv: 0.3, floorNormal: 0.9, farColor: 0x1a2230, skylineColor: 0x1a2230, foliageColor: 0x2f3a22, crateColor: 0xb59a74,
    cloth: [0x5a2a24, 0x3a4a5a, 0x6d6040, 0x8d8a7c], moteColor: 0x9fb0c8, bloom: 0.5, ao: 0.6, aoScale: 1, aoRadius: 0.55, vignette: 0.46, saturation: 0.92, contrast: 1.1, shadowTint: 0xc8d6ff, highlightTint: 0xffe6c4, lift: 0.012
  },
  build: buildRavenmoor
};

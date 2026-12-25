// Frostholt: a snowed-in mountain station at night, the second home of the Zombies mode. A tall train shed with a live
// track runs through the middle of it. SITE lists where everything the mode uses goes, like in maps_zombies.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, onFace } from './structures.js';
import { mulberry } from './mapkit.js';
import { basics, paint } from './surfaces.js';
import { useSite, gurney, grave } from './maps_zombies.js';
import * as P from './props.js';

const H = 3.5, TALL = 6.2, WIN = 1.9, DOOR = 2.2, RAIL = -3, MOUTH = [-4.8, -1.2];
// x0, z0, x1, z1. South (+z) is the front.
const ROOMS = {
  tickets: [-7, 8, 7, 18], buffet: [7, 8, 21, 18], parcels: [-21, 8, -7, 18], shed: [-21, -6, 21, 8], boiler: [21, 0, 31, 12], signal: [-31, 0, -21, 12], yard: [-21, -26, 21, -6]
};
const shelves = [{ x: 3.6, y: 2.72, z: 8.4, r: 0 }, { x: 20.6, y: 2.5, z: 17.3, r: 3 }, { x: 9, y: 4.4, z: -5.6, r: 0 }, { x: -30.55, y: 2.5, z: 11.1, r: 1 }];
const SITE = {
  names: { tickets: 'Ticket Hall', buffet: 'Buffet', parcels: 'Parcel Office', shed: 'Platform', boiler: 'Boiler House', signal: 'Signal Room', yard: 'Freight Yard' }, first: 'tickets', title: 'Frostholt', yardZ: -6.6, frost: true,
  voice: 'zstation', boss: 'The Stationmaster', bossTitle: 'THE STATIONMASTER OF FROSTHOLT', watcher: ['THE CLOCK HAS STOPPED', 'Go to the Platform'], touch: 'TOUCH THE CLOCK', free: 'FROSTHOLT IS FREE', plaque: 'THE CLOCK',
  windows: [
    { x: -3.8, z: 18, nx: 0, nz: 1, room: 'tickets' }, { x: 3.8, z: 18, nx: 0, nz: 1, room: 'tickets' }, { x: 14, z: 18, nx: 0, nz: 1, room: 'buffet' }, { x: 21, z: 15.2, nx: 1, nz: 0, room: 'buffet' },
    { x: -14, z: 18, nx: 0, nz: 1, room: 'parcels' }, { x: -21, z: 15.2, nx: -1, nz: 0, room: 'parcels' }, { x: -31, z: 6, nx: -1, nz: 0, room: 'signal' }, { x: -26, z: 12, nx: 0, nz: 1, room: 'signal' },
    { x: 31, z: 6, nx: 1, nz: 0, room: 'boiler' }, { x: 26, z: 12, nx: 0, nz: 1, room: 'boiler' }, { x: -5, z: -6, nx: 0, nz: -1, room: 'shed', yard: true }, { x: 5, z: -6, nx: 0, nz: -1, room: 'shed', yard: true }
  ],
  doors: [
    { x: 0, z: 8, ax: true, cost: 750, a: 'tickets', b: 'shed' }, { x: 7, z: 13, ax: false, cost: 750, a: 'tickets', b: 'buffet' }, { x: -7, z: 13, ax: false, cost: 1000, a: 'tickets', b: 'parcels' },
    { x: 14, z: 8, ax: true, cost: 1000, a: 'buffet', b: 'shed' }, { x: -14, z: 8, ax: true, cost: 1000, a: 'parcels', b: 'shed' }, { x: 21, z: 4, ax: false, cost: 1000, a: 'shed', b: 'boiler' }, { x: -21, z: 4, ax: false, cost: 1000, a: 'shed', b: 'signal' },
    { x: 21, z: 10, ax: false, cost: 1000, a: 'buffet', b: 'boiler' }, { x: -21, z: 10, ax: false, cost: 1000, a: 'parcels', b: 'signal' }, { x: -12, z: -6, ax: true, cost: 1250, a: 'shed', b: 'yard' }, { x: 12, z: -6, ax: true, cost: 1250, a: 'shed', b: 'yard' }
  ],
  risers: [[-15, -21], [-6, -22.6], [7, -21.5], [16, -20], [-17, -11], [16.5, -10.5]].map(([x, z]) => ({ x, z, room: 'yard' })),
  guns: [
    { id: 'sawedoff', cost: 500, x: -6.83, z: 10.2, r: 1 }, { id: 'mp40', cost: 900, x: 6.83, z: 16.2, r: 3 }, { id: 'mp5', cost: 1200, x: 20.83, z: 12.7, r: 3 }, { id: 'thompson', cost: 1200, x: -20.83, z: 12.7, r: 1 },
    { id: 'ak74', cost: 1500, x: 6.5, z: 7.83, r: 2 }, { id: 'g36', cost: 1500, x: -6.5, z: 7.83, r: 2 }, { id: 'spas12', cost: 1400, x: 27, z: 0.17, r: 0 }, { id: 'vector', cost: 1600, x: -26, z: 0.17, r: 0 }, { id: 'fal', cost: 1500, x: 0, z: -6.17, r: 2 }, { id: 'frag', cost: 250, x: -3.4, z: 7.83, r: 2 }
  ],
  perks: [{ id: 'wind', x: 6.45, z: 9.7, r: 3 }, { id: 'iron', x: -20.45, z: 0.9, r: 1 }, { id: 'quick', x: 9.4, z: 17.45, r: 2 }, { id: 'twin', x: -9.4, z: 17.45, r: 2 }, { id: 'eye', x: -30.45, z: 1.6, r: 1 }, { id: 'stride', x: 20.3, z: -13, r: 3 },
    { id: 'arm', x: 20.45, z: 0.9, r: 3 }, { id: 'coat', x: -20.3, z: -16, r: 1 }, { id: 'spark', x: 30.45, z: 1.6, r: 3 }, { id: 'scav', x: 17.6, z: 7.45, r: 2 }],
  boxes: [{ x: -17.6, z: 7.3, r: 2, room: 'shed' }, { x: 17.6, z: 8.75, r: 0, room: 'buffet' }, { x: -17.6, z: 8.75, r: 0, room: 'parcels' }, { x: 23.3, z: 0.75, r: 0, room: 'boiler' }, { x: -8.5, z: -25.1, r: 0, room: 'yard' }],
  power: { x: 30.75, z: 9.4, r: 3 }, forge: { x: 1.5, z: -24.6, r: 0 }, trap: { x: 0, z: RAIL, sx: 6, sz: -0.52, r: 0, train: { cars: [] } }, blade: { x: -30.8, z: 8.6, r: 1, cost: 3000 },
  pads: [{ x: -23.4, z: 1.7, r: 0, yaw: Math.PI }, { x: 16.4, z: -23.2, r: 0, yaw: Math.PI / 2 }], carts: [{ x: -6.35, z: 16.1, r: 1 }, { x: -10, z: 7.35, r: 2 }],
  ravens: [...shelves, { x: 9, y: 3.5, z: -25.9, r: 0 }], urns: [{ x: 9.8, z: 1.2 }, { x: -29.9, z: 11.2 }, { x: -16.6, z: -8.2 }], statue: { x: 0, y: 2.46, z: 0.8 },
  start: [[0, 13.5], [-2.6, 14.6], [2.6, 14.6], [0, 16]]
};
// every door and window on a stretch of wall, measured from where the stretch begins
function gaps(ax, c, a0, a1) {
  const on = (o) => Math.abs((ax ? o.z : o.x) - c) < 0.01 && (ax ? o.x : o.z) > a0 && (ax ? o.x : o.z) < a1, at = (o) => (ax ? o.x : o.z) - a0;
  return [...SITE.windows.filter((w) => !!w.nz === ax && on(w)).map((w) => ({ at: at(w), w: WIN, type: 'window', glass: false })), ...SITE.doors.filter((d) => d.ax === ax && on(d)).map((d) => ({ at: at(d), w: DOOR, type: 'door' }))].sort((p, q) => p.at - q.at);
}

export function buildFrostholt(k) {
  useSite(SITE, ROOMS); basics(k); const r = mulberry(1931);
  for (const c of ['plankDark', 'plank', 'brickDark', 'brickGrey', 'stuccoGreen', 'stuccoGrey', 'stuccoWhite', 'floorTile', 'floorWood', 'limestone', 'tinGreen', 'tinRed', 'tin', 'sidingRed', 'logDark', 'sidingGreen']) paint(k, c);
  k.mat('dirtMound', new THREE.MeshStandardMaterial({ color: 0xc9d4e2, roughness: 1 })); k.mat('blackout', new THREE.MeshBasicMaterial({ color: 0x010203, fog: false })); k.mat('panelRed', new THREE.MeshStandardMaterial({ color: 0x5a2420, roughness: 0.6, envMapIntensity: 0.5 })); k.mat('panelGreen', new THREE.MeshStandardMaterial({ color: 0x24443a, roughness: 0.6, envMapIntensity: 0.5 })); k.mat('brassPlate', new THREE.MeshStandardMaterial({ color: 0x9a7a3a, roughness: 0.38, metalness: 0.85 })); k.mat('lampFlame', new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.4, 0.35) })); k.mat('clockFace', new THREE.MeshBasicMaterial({ map: clockTex() }));
  const wall = (x0, z0, x1, z1, key, h = H) => { const ax = z0 === z1; k.wall(x0, z0, x1, z1, { h, thick: 0.3, key, lintel: 2.6, gaps: gaps(ax, ax ? z0 : x0, ax ? x0 : z0, ax ? x1 : z1) }); };

  // ---- walls
  wall(-21.15, 18, 21.15, 18, 'brickDark'); wall(-21, 12.15, -21, 17.85, 'brickDark'); wall(21, 12.15, 21, 17.85, 'brickDark');
  wall(-21.15, 8, 21.15, 8, 'brickDark', TALL); wall(-7, 8.15, -7, 17.85, 'stuccoGrey'); wall(7, 8.15, 7, 17.85, 'stuccoGrey');
  for (const s of [-1, 1]) {
    const x = 21 * s; wall(x, -0.15, x, 7.85, 'brickDark', TALL); wall(x, 8.15, x, 12.15, 'brickDark');
    wall(31 * s, -0.15, 31 * s, 12.15, 'brickDark'); wall(Math.min(x, 31 * s) + 0.15, 12, Math.max(x, 31 * s) - 0.15, 12, 'brickDark'); wall(Math.min(x, 31 * s) + 0.15, 0, Math.max(x, 31 * s) - 0.15, 0, 'brickDark');
    // tunnel mouth: brick arch, blackness, and the tube the train waits in
    k.solid(x - 0.15, 0, -6.15, x + 0.15, TALL, MOUTH[0], 'brickDark', 'wall'); k.solid(x - 0.15, 0, MOUTH[1], x + 0.15, TALL, -0.15, 'brickDark', 'wall'); k.solid(x - 0.15, 4.4, MOUTH[0], x + 0.15, TALL, MOUTH[1], 'brickDark', 'wall', { minimap: false });
    k.physics.addBox(x - 0.1, 0, MOUTH[0], x + 0.1, 4.4, MOUTH[1], { type: 'wall' }); k.solid(Math.min(x + s * 0.15, x + s * 11), 0, -5.2, Math.max(x + s * 0.15, x + s * 11), 4.8, -0.2, 'brickGrey', 'wall');
    box(k, 0.04, 4.4, 3.6, x - s * 0.02, 2.2, RAIL, 'blackout'); for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI; box(k, 0.5, 0.34, 0.34, x - s * 0.05, 3.1 + Math.sin(a) * 1.5, RAIL + Math.cos(a) * 1.95, 'limestone'); } for (const z of MOUTH) box(k, 0.5, 3.1, 0.34, x - s * 0.05, 1.55, z + (z < RAIL ? -0.15 : 0.15), 'limestone');
    for (const y of [1.0, 2.2]) { box(k, 0.06, 0.12, 0.12, x - s * 0.2, y + 0.4, MOUTH[1] + 0.55, 'gun'); } k.glow(x - s * 0.4, 3.3, MOUTH[1] + 0.7, 0xff4030, 1.1, 0.7); box(k, 0.12, 0.3, 0.2, x - s * 0.24, 3.3, MOUTH[1] + 0.7, 'gun');
  }
  wall(-21.15, -6, 21.15, -6, 'brickDark', TALL);
  for (const [x0, z0, x1, z1] of [[-21, -26, 21, -26], [-21, -25.85, -21, -6.15], [21, -25.85, 21, -6.15]]) k.wall(x0, z0, x1, z1, { h: 3.4, thick: 0.4, key: 'brickGrey' });
  for (let x = -20; x <= 20; x += 5.7) { box(k, 0.7, 3.8, 0.7, x, 1.9, -26, 'brickDark'); box(k, 0.85, 0.2, 0.85, x, 3.88, -26, 'snow'); }

  // ---- floors, roofs and snow on top of everything
  const floor = (n, key, e = 0) => { const [a, b, c, d] = ROOMS[n]; box(k, c - a + e, 0.04, d - b, (a + c) / 2, 0.02, (b + d) / 2, key); };
  for (const [n, key] of [['tickets', 'floorTile'], ['buffet', 'floorWood'], ['parcels', 'floorWood'], ['boiler', 'concrete'], ['signal', 'floorWood'], ['shed', 'concrete']]) floor(n, key);
  (k.slabs ||= []).push({ minX: -21, maxX: 21, minZ: -6, maxZ: 18, maxY: 0.04, bare: true }, { minX: -31, maxX: -21, minZ: 0, maxZ: 12, maxY: 0.04, bare: true }, { minX: 21, maxX: 31, minZ: 0, maxZ: 12, maxY: 0.04, bare: true });
  const roof = (x0, z0, x1, z1, y) => { k.solid(x0, y, z0, x1, y + 0.25, z1, 'plankDark', 'roof', { minimap: false }); box(k, x1 - x0 + 0.5, 0.34, z1 - z0 + 0.5, (x0 + x1) / 2, y + 0.42, (z0 + z1) / 2, 'snow'); };
  roof(-21.4, 8.2, 21.4, 18.4, H); roof(-31.4, -0.4, -21.2, 12.4, H); roof(21.2, -0.4, 31.4, 12.4, H); roof(-21.4, -6.4, 21.4, 8.2, TALL);
  // the pitched roof you see from the yard and the front
  for (const s of [-1, 1]) { const g = new THREE.BoxGeometry(43.6, 0.3, 8.4); g.rotateX(s * 0.42); g.translate(0, TALL + 2.0, 1 + s * 3.7); k.deco(g, 'snow'); } for (const s of [-1, 1]) for (let i = 0; i < 6; i++) box(k, 0.3, 0.62, 14 - i * 2.4, s * 21.3, TALL + 0.6 + i * 0.6, 1, 'brickDark');
  for (const [x, z, h] of [[-26, 3, 2.4], [26, 3, 5.2], [12, 15, 2.6], [-12, 15, 2.6]]) { box(k, 1.1, h, 1.1, x, H + h / 2 + 0.4, z, 'brickDark'); box(k, 1.3, 0.22, 1.3, x, H + h + 0.45, z, 'snow'); }
  // drifts against the walls outside and in the yard corners
  const drift = (x, z, a, b, h) => { const g = new THREE.SphereGeometry(1, 18, 8, 0, 6.2832, 0, 1.571); g.scale(a, h, b); g.translate(x, 0, z); k.deco(g, 'snow'); };
  for (const [x, z, a, b, h] of [[-20, -25, 3, 2.4, 1.1], [20, -25, 3.4, 2, 1.2], [-20.4, -9, 1.4, 2.6, 0.7], [20.4, -18, 1.3, 3, 0.8], [10, -25.6, 4, 1.4, 0.7], [-3.6, -25.6, 2.4, 1.2, 0.8], [-9, 18.8, 2.6, 1.3, 0.7], [9, 18.9, 2.6, 1.4, 0.8], [0, 19.6, 1.6, 1.1, 0.35], [20, 19, 3, 1.6, 0.9], [-20, 19, 3, 1.6, 0.9], [32, 10.6, 1.4, 2, 0.8], [-32, 1.6, 1.4, 2, 0.8], [32, 1.6, 1.4, 2, 0.7], [30, 13, 2, 1.2, 0.6], [-30.4, 13, 2, 1.2, 0.6]]) drift(x, z, a, b, h);
  for (const [x, z] of [[-13.6, -6.4], [13.8, -6.4]]) drift(x, z, 1.0, 0.7, 0.25);

  trims(k); track(k); shed(k, r); rooms(k, r); yard(k, r); front(k, r);

  // window reveals, sills with snow, door frames
  for (const w of SITE.windows) { const ax = !w.nx, f = ax ? 's' : 'e', c = ax ? w.z : w.x, a = ax ? w.x : w.z, n = w.nx + w.nz; for (const s of [-1, 1]) onFace(k, f, c, a + s * (WIN / 2 - 0.05), 1.58, 0, 0.1, 1.06, 0.42, 'plank'); onFace(k, f, c, a, 1.07, 0, WIN + 0.2, 0.07, 0.5, 'limestone'); onFace(k, f, c, a, 1.15, n * 0.24, WIN + 0.1, 0.1, 0.2, 'snow'); onFace(k, f, c, a, 2.12, 0, WIN + 0.2, 0.09, 0.42, 'plank'); k.physics.addBox(ax ? w.x - WIN / 2 : w.x - 0.15, 1.05, ax ? w.z - 0.15 : w.z - WIN / 2, ax ? w.x + WIN / 2 : w.x + 0.15, 2.6, ax ? w.z + 0.15 : w.z + WIN / 2, { type: 'wall', pass: true }); }
  for (const d of SITE.doors) { const f = d.ax ? 's' : 'e', c = d.ax ? d.z : d.x, a = d.ax ? d.x : d.z; for (const s of [-1, 1]) onFace(k, f, c, a + s * (DOOR / 2 + 0.03), 1.3, 0, 0.12, 2.6, 0.44, 'plank'); onFace(k, f, c, a, 2.63, 0, DOOR + 0.18, 0.12, 0.44, 'plank'); }

  // ---- light: the shed is lit by big hanging lamps, the rooms by one each
  const lamp = (x, z, y = H, color = 0xffb066, i = 24, d = 15, key = 'lampWarm') => { const top = y > 4 ? TALL : H, at = y > 4 ? 4.3 : 2.9; k.pipe([x, top, z], [x, at + 0.05, z], 0.014, 'gun'); const w = y > 4 ? 0.46 : 0.26, g = new THREE.CylinderGeometry(0.06, w, w * 0.6, 18, 1, true); g.translate(x, at, z); k.deco(g, 'gun'); const b = new THREE.SphereGeometry(y > 4 ? 0.11 : 0.075, 10, 8); b.translate(x, at - 0.07, z); k.deco(b, key); if (i) k.lightDefs.push({ x, y: at - 0.25, z, color, intensity: i, dist: d }); };
  lamp(0, 13); lamp(14, 13, H, 0xffa558, 22, 14); lamp(-14, 13, H, 0xffb878, 20, 14); lamp(-10.5, 1.4, 6, 0xffc080, 46, 20); lamp(10.5, 1.4, 6, 0xffc080, 46, 20); lamp(0, 3.6, 6, 0xffc080, 0); lamp(26, 6, H, 0xff8a4a, 22, 13); lamp(-26, 6, H, 0x9fd0ff, k.quality.low ? 0 : 16, 12, 'lampCool');
  k.lampPost(-18.5, -9.4, { h: 4.4, dir: 0, glowOpacity: 0.5, size: 1.5 }); k.lampPost(19, -21.5, { h: 4.4, dir: Math.PI, glowOpacity: 0.5, size: 1.5 }); k.lampPost(-10, 23, { h: 4.6, dir: 0, glowOpacity: 0.5, size: 1.5 }); k.lampPost(10, 23, { h: 4.6, dir: Math.PI, glowOpacity: 0.5, size: 1.5 });

  // the machines themselves are put there by the mode; here is what you bump into
  const lump = (o, w, d, h, type = 'prop') => { const t = o.r % 2, a = t ? d : w, b = t ? w : d; k.physics.addBox(o.x - a / 2, 0, o.z - b / 2, o.x + a / 2, h, o.z + b / 2, { type }); k.rects.push({ minX: o.x - a / 2, minZ: o.z - b / 2, maxX: o.x + a / 2, maxZ: o.z + b / 2, h, type: 'crate' }); };
  for (const o of SITE.perks) lump(o, 1.0, 0.76, 2); for (const o of SITE.carts) lump(o, 1.1, 0.7, 2); for (const o of SITE.urns) lump({ ...o, r: 0 }, 0.5, 0.5, 1); for (const o of SITE.boxes) { lump(o, 1.95, 0.84, 0.74, 'crateSpot'); const t = o.r % 2; box(k, t ? 1.1 : 2.2, 0.05, t ? 2.2 : 1.1, o.x, 0.065, o.z, 'plankDark', 1); } lump(SITE.forge, 2.6, 1.2, 2.8);
  for (const s of SITE.start) k.rawSpawns.push(s);
  // the edge of the world: a fence in the woods
  P.fence(k, -39, 33, 39, 33, 2.4); k.physics.addBox(-40, 0, 32.8, 40, 6, 33.4, { type: 'wall' });
}

// Plaster above painted panelling on the inside of every room, cut around doors and windows.
function trims(k) {
  const inner = { n: 's', s: 'n', w: 'e', e: 'w' }, look = { tickets: ['panelGreen', 'stuccoWhite'], buffet: ['panelRed', 'stuccoGreen'], parcels: ['plankDark', 'stuccoGrey'], signal: ['panelGreen', 'stuccoGrey'], boiler: [null, null], shed: ['panelGreen', null] };
  for (const [room, [low, up]] of Object.entries(look)) {
    const [x0, z0, x1, z1] = ROOMS[room], top = room === 'shed' ? TALL : H;
    for (const side of 'nsew') {
      const ax = side === 'n' || side === 's', c = { n: z0, s: z1, w: x0, e: x1 }[side], b0 = ax ? x0 : z0, b1 = ax ? x1 : z1; let cur = b0 + 0.16; const f = inner[side], put = (s0, s1, y0, y1, d, key) => { if (s1 - s0 > 0.04 && y1 > y0 && key) onFace(k, f, c, (s0 + s1) / 2, (y0 + y1) / 2, 0.15 + d / 2, s1 - s0, y1 - y0, d, key); };
      const run = (s0, s1) => { put(s0, s1, 1.1, top, 0.03, up); put(s0, s1, 0.04, 1.06, 0.05, low); put(s0, s1, 1.04, 1.12, 0.08, low && 'plankDark'); put(s0, s1, 0.04, 0.2, 0.075, 'plankDark'); if (low) for (let q = s0 + 0.3; q < s1 - 0.1; q += 0.62) onFace(k, f, c, q, 0.62, 0.21, 0.05, 0.74, 0.02, 'plankDark'); };
      const list = gaps(ax, c, b0, b1); if (room === 'shed' && !ax) list.unshift({ at: RAIL - b0, w: MOUTH[1] - MOUTH[0] + 0.9, type: 'mouth' });
      for (const g of list) { const m = b0 + g.at; run(cur, m - g.w / 2 - 0.08); if (g.type === 'window') { put(m - g.w / 2 - 0.08, m + g.w / 2 + 0.08, 0.04, 1.02, 0.05, low); put(m - g.w / 2 - 0.08, m + g.w / 2 + 0.08, 2.18, top, 0.03, up); } else if (g.type === 'door') put(m - g.w / 2 - 0.08, m + g.w / 2 + 0.08, 2.7, top, 0.03, up); cur = m + g.w / 2 + 0.08; } run(cur, b1 - 0.16);
      if (room !== 'shed') onFace(k, f, c, (b0 + b1) / 2, H - 0.08, 0.2, b1 - b0 - 0.32, 0.14, 0.1, 'plankDark');
    }
    if (room !== 'shed') for (let x = x0 + 2; x < x1 - 1; x += 3) box(k, 0.2, 0.22, z1 - z0 - 0.3, x, H - 0.11, (z0 + z1) / 2, 'plankDark');
  }
}

// The live track, set into the floor, and the platform edge on both sides of it.
function track(k) {
  box(k, 41.7, 0.03, 3.3, 0, 0.045, RAIL, 'gravelBed'); for (const s of [-1, 1]) { box(k, 41.7, 0.07, 0.3, 0, 0.07, RAIL + s * 1.75, 'limestone'); box(k, 41.7, 0.012, 0.14, 0, 0.112, RAIL + s * 2.05, 'plasticYellow'); }
  for (let x = -20.6; x < 20.8; x += 0.68) box(k, 0.24, 0.05, 2.5, x, 0.075, RAIL, 'plankDark', 1); for (const s of [-0.72, 0.72]) { box(k, 41.7, 0.09, 0.07, 0, 0.14, RAIL + s, 'steel'); box(k, 41.7, 0.03, 0.15, 0, 0.1, RAIL + s, 'rust'); }
}

function clockTex() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#1a140c'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#ffe9b8'; g.beginPath(); g.arc(128, 128, 118, 0, 7); g.fill(); g.strokeStyle = '#2a1c10'; g.lineWidth = 7; g.stroke(); g.fillStyle = '#2a1c10'; g.font = '700 32px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((t, i) => { const a = (i * Math.PI) / 6; g.fillText(t, 128 + Math.sin(a) * 92, 130 - Math.cos(a) * 92); });
  const hand = (a, l, w) => { g.save(); g.translate(128, 128); g.rotate(a); g.fillRect(-w / 2, -l, w, l + 14); g.restore(); }; hand(5.76, 54, 10); hand(4.4, 82, 6); g.beginPath(); g.arc(128, 128, 9, 0, 7); g.fill(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.userData.own = true; return t;
}

function shed(k, r) {
  // iron columns on the platform and the roof trusses they carry
  const col = (x, z) => { const p = P.at(k, x, z); p.cyl(0.13, 0.16, 4.6, 'frameGreen', 0, 2.3, 0, 0, 0, 14); p.cyl(0.26, 0.3, 0.4, 'frameGreen', 0, 0.2, 0, 0, 0, 14); p.cyl(0.24, 0.14, 0.26, 'frameGreen', 0, 4.6, 0, 0, 0, 14); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const a = (i / 4) * 1.4; p.box(0.32, 0.07, 0.07, 'frameGreen', s * (0.24 + (1 - Math.cos(a)) * 0.9), 4.6 + Math.sin(a) * 1.05, 0, 0, 0, s * (1.45 - a)); } p.hit(0.42, 4.6, 0.42, 'pillar', 0, 0, { kind: 'wall' }); };
  for (const x of [-15.5, -6, 6, 15.5]) col(x, -0.72);
  for (const x of [-20, -15.5, -10.75, -6, 0, 6, 10.75, 15.5, 20]) { box(k, 0.14, 0.2, 13.7, x, 5.0, 1, 'frameGreen'); box(k, 0.14, 0.16, 13.7, x, 6.05, 1, 'frameGreen'); for (let i = 0; i < 8; i++) { const g = new THREE.BoxGeometry(0.08, 1.55, 0.08); g.rotateX((i % 2 ? 1 : -1) * 0.95); g.translate(x, 5.5, -4.9 + i * 1.7); k.deco(g, 'frameGreen'); } } for (const z of [-5.6, -0.72, 7.6]) box(k, 41.6, 0.16, 0.12, 0, 5.0, z, 'frameGreen');
  // the platform clock: four faces on a fluted post
  const c = SITE.statue, p = P.at(k, c.x, c.z); p.cyl(0.42, 0.5, 0.5, 'limestone', 0, 0.25, 0, 0, 0, 20); p.cyl(0.13, 0.2, 1.6, 'gun', 0, 1.25, 0, 0, 0, 16); p.cyl(0.24, 0.13, 0.18, 'brassPlate', 0, 2.0, 0, 0, 0, 16); p.box(0.92, 0.92, 0.3, 'gun', 0, 2.5, -0.06); p.cyl(0.02, 0.3, 0.34, 'brassPlate', 0, 3.12, -0.06, 0, 0, 14); for (const s of [1, -1]) { const g = new THREE.CircleGeometry(0.41, 32); if (s < 0) g.rotateY(Math.PI); g.translate(c.x, 2.5, c.z - 0.06 + s * 0.158); k.deco(g, 'clockFace'); const t = new THREE.TorusGeometry(0.42, 0.03, 8, 36); t.translate(c.x, 2.5, c.z - 0.06 + s * 0.16); k.deco(t, 'brassPlate'); } p.hit(0.9, 3, 0.9, 'prop'); k.glow(c.x, 2.5, c.z, 0xffd890, 1.7, 0.35);
  // the post with the switch that calls the train
  const t = SITE.trap, q = P.at(k, t.sx, t.sz - 0.02); q.box(0.4, 0.06, 0.1, 'gun', 0, 1.72, -0.02);
  for (const [x, z, a] of [[-9.4, 1.6, 0], [-4, 4.6, 0], [4.4, 4.6, 0], [12.6, 2.6, 0]]) P.bench(k, x, z, a);
  P.textSign(k, 'FROSTHOLT', -10.4, 4.1, -5.78, 3.8, 0.8, 's', '#f4ead0', '#17352c'); P.textSign(k, 'FROSTHOLT', 14.6, 4.1, -5.78, 3.8, 0.8, 's', '#f4ead0', '#17352c'); P.textSign(k, 'TICKETS', 0, 3.1, 7.8, 1.9, 0.42, 'n', '#f4ead0', '#17352c'); P.textSign(k, 'BUFFET', 14, 3.1, 7.8, 1.9, 0.42, 'n', '#f4ead0', '#5a2420'); P.textSign(k, 'PARCELS', -14, 3.1, 7.8, 1.9, 0.42, 'n', '#f4ead0', '#17352c'); P.textSign(k, 'STAY BEHIND THE LINE', 0, 3.4, -5.8, 3.2, 0.5, 's', '#e8c040', '#1c1a14');
  // luggage left behind
  trolley(k, -11.6, 4.6, 0, r); trolley(k, 9.6, 5.4, 1, r); for (const [x, z] of [[-4.9, 5.3], [3.2, 3.9], [16, 3.2], [-18.6, 3.0], [-8.2, 1.0], [11.2, 6.9]]) cases(k, x, z, 1 + ((r() * 3) | 0), r);
  for (const s of shelves) { const X = s.r === 1 ? 0.14 : s.r === 3 ? -0.14 : 0; box(k, 0.5, 0.05, 0.42, s.x - X, s.y - 0.03, s.z - (X ? 0 : 0.1), 'plankDark'); }
  // litter
  for (let i = 0; i < 70; i++) { const g = new THREE.PlaneGeometry(0.21, 0.29); g.rotateX(-Math.PI / 2); g.rotateY(r() * 6); g.translate(-20 + r() * 40, 0.046 + r() * 0.004, 0 + r() * 17); k.deco(g, 'chalk'); }
}
function trolley(k, x, z, a, r) { const p = P.at(k, x, z, a); p.box(1.1, 0.08, 2.0, 'plank', 0, 0.52, 0); for (const s of [-0.5, 0.5]) for (const q of [-0.7, 0.7]) p.cyl(0.2, 0.2, 0.06, 'gun', s, 0.22, q, 0, Math.PI / 2, 16); for (const s of [-0.5, 0.5]) p.cyl(0.025, 0.025, 0.9, 'gun', s, 0.95, -0.96); p.cyl(0.025, 0.025, 1.0, 'gun', 0, 1.4, -0.96, 0, Math.PI / 2); for (let i = 0; i < 4; i++) p.box(0.5 + r() * 0.3, 0.26 + r() * 0.12, 0.42, ['leather', 'tinGreen', 'panelRed', 'plankDark'][i], (r() - 0.5) * 0.3, 0.72 + (i > 1 ? 0.33 : 0), (i % 2 ? 0.45 : -0.35) + r() * 0.1, 0, (r() - 0.5) * 0.4); p.hit(1.15, 1.2, 2.1, 'prop'); }
function cases(k, x, z, n, r) { const p = P.at(k, x, z); let y = 0.04; for (let i = 0; i < n; i++) { const h = 0.2 + r() * 0.12, w = 0.62 - i * 0.07, a = (r() - 0.5) * 0.7; p.box(w, h, 0.4, ['leather', 'panelRed', 'panelGreen', 'fabric'][(r() * 4) | 0], 0, y + h / 2, 0, 0, a); p.box(0.14, 0.03, 0.05, 'brassPlate', 0, y + h + 0.015, 0, 0, a); y += h; } }

function rooms(k, r) {
  const near = [...SITE.windows, ...SITE.guns, ...SITE.perks, ...SITE.boxes, ...SITE.pads, ...SITE.carts, ...SITE.urns, SITE.power, SITE.blade, ...SITE.doors].map((o) => [o.x, o.z]);
  // ticket hall: the counter with its grilles, benches, a departures board that never changes again
  k.solid(-5.4, 0, 8.95, -1.6, 1.1, 9.5, 'plank', 'barrier'); box(k, 4.0, 0.07, 0.8, -3.5, 1.13, 9.22, 'plankDark', 1); for (let i = 0; i < 17; i++) k.pipe([-5.3 + i * 0.225, 1.16, 9.3], [-5.3 + i * 0.225, 2.3, 9.3], 0.012, 'brassPlate', 6); box(k, 4.0, 0.08, 0.12, -3.5, 2.34, 9.3, 'plankDark'); k.physics.addBox(-5.4, 1.1, 9.24, -1.6, 2.35, 9.36, { type: 'wall', pass: true });
  P.bench(k, 5.6, 13.6, 1); P.bench(k, 0, 17.3, 0); board(k);
  // buffet: counter, stools, tables, a samovar
  k.solid(9.4, 0, 9.0, 12.4, 1.06, 9.6, 'panelRed', 'barrier'); box(k, 3.2, 0.06, 0.86, 10.9, 1.09, 9.3, 'limestone', 1); for (let i = 0; i < 4; i++) { const p = P.at(k, 9.8 + i * 0.75, 10.15); p.cyl(0.17, 0.17, 0.06, 'leather', 0, 0.74); p.cyl(0.025, 0.025, 0.7, 'steel', 0, 0.37); p.cyl(0.18, 0.2, 0.03, 'gun', 0, 0.055); }
  { const p = P.at(k, 10.2, 9.3); p.cyl(0.13, 0.1, 0.36, 'brassPlate', 0, 1.34, 0, 0, 0, 18); p.cyl(0.05, 0.12, 0.16, 'brassPlate', 0, 1.6, 0, 0, 0, 18); for (let i = 0; i < 6; i++) p.cyl(0.035, 0.03, 0.09, 'plasticWhite', 0.5 + i * 0.16, 1.17, (i % 2) * 0.12); } P.shelf(k, 10.9, 8.42, 0, 2.4, 2.2);
  for (const [x, z] of [[12.2, 14.4], [16.6, 14.6], [17.6, 11.6]]) P.table(k, x, z, 0, {});
  // parcels: racks, sacks, scales
  P.shelf(k, -11, 8.55, 0, 2.6, 2.4); P.pallets(k, -9.0, 11.2, 3); P.furnish(k, [-20.7, 9, -7.3, 17.7], 'store', near, r); trolley(k, -13.4, 13.4, 1, r);
  // boiler house: a riveted boiler, pipes, a coal heap, the fire
  { const p = P.at(k, 27.6, 4.2, 1); p.cyl(0.95, 0.95, 3.0, 'rust', 0, 1.25, 0, Math.PI / 2, 0, 26); for (const s of [-1.4, -0.5, 0.5, 1.4]) p.cyl(0.99, 0.99, 0.1, 'gun', 0, 1.25, s, Math.PI / 2, 0, 26); p.cyl(0.42, 0.42, 0.12, 'gun', 0, 1.0, -1.54, Math.PI / 2, 0, 20); p.box(0.44, 0.24, 0.06, 'lampFlame', 0, 0.98, -1.6); for (const s of [-1, 1]) p.box(1.5, 0.5, 0.3, 'brickDark', 0, 0.25, s); p.cyl(0.24, 0.24, 1.4, 'gun', 0, 2.8, 0.7, 0, 0, 16); p.hit(2.0, 2.2, 3.3, 'prop'); k.glow(25.8, 1.0, 4.2, 0xff7a2a, 2.0, 0.5); }
  k.pipe([21.4, 3.1, 0.5], [30.7, 3.1, 0.5], 0.09, 'rust'); k.pipe([30.7, 3.1, 0.5], [30.7, 3.1, 11.6], 0.07, 'rust'); k.pipe([27.6, 3.1, 0.5], [27.6, 3.1, 4.2], 0.07, 'steel'); { const g = new THREE.SphereGeometry(1, 16, 8, 0, 6.29, 0, 1.57); g.scale(1.1, 0.7, 1.0); g.translate(29.6, 0, 11); k.deco(g, 'dark'); k.physics.addBox(28.7, 0, 10.4, 30.8, 0.6, 11.8, { type: 'prop' }); }
  // signal room: the lever frame, a map table, a desk
  { const p = P.at(k, -27.6, 3.4); p.box(3.4, 0.3, 0.7, 'gun', 0, 0.19, 0); for (let i = 0; i < 12; i++) { const a = r() < 0.4 ? 0.42 : -0.18; p.box(0.045, 1.15, 0.03, ['plasticRed', 'plasticBlue', 'plasticYellow', 'frameDark'][i % 4], -1.45 + i * 0.264, 0.85, a * 0.5, a); p.box(0.05, 0.2, 0.05, 'steel', -1.45 + i * 0.264, 1.45, a * 1.15, a); } p.hit(3.5, 1.3, 0.9, 'prop'); }
  P.table(k, -25.4, 8.6, 0, { round: false }); gurney(k, -28.6, 7.0, 1, r);
}
function board(k) { const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#0d1210'; g.fillRect(0, 0, 512, 256); g.fillStyle = '#f0e2b8'; g.font = '700 30px Rajdhani, Arial'; g.fillText('DEPARTURES', 18, 36); g.font = '600 25px monospace'; [['21:40', 'Low Valley', 'CANCELLED'], ['22:15', 'Harrow Pass', 'CANCELLED'], ['23:05', 'Stillwater', 'CANCELLED'], ['00:00', 'NOWHERE', 'ON TIME']].forEach((l, i) => { const y = 88 + i * 46; g.fillStyle = i === 3 ? '#ff6a4a' : '#e8dcb4'; g.fillText(l[0], 18, y); g.fillText(l[1], 120, y); g.fillText(l[2], 350, y); g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(12, y + 13, 488, 2); }); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.userData.own = true; k.mat('departures', new THREE.MeshBasicMaterial({ map: t })); const q = new THREE.PlaneGeometry(2.5, 1.25); q.translate(-3.6, 2.72, 8.4); k.deco(q, 'departures'); box(k, 2.64, 1.38, 0.18, -3.6, 2.72, 8.29, 'plankDark'); }

function yard(k, r) {
  // two dead tracks with wagons that will not move again
  for (const z of [-11.4, -18.2]) P.track(k, 0, z, 41, true);
  P.railcar(k, -6.6, -11.4, 'box', 'tinRed', true, 9); P.railcar(k, 8.4, -18.2, 'tank', 'tin', true, 9); P.railcar(k, -11, -18.2, 'hopper', 'tinGreen', true, 8);
  for (const [x, z, w] of [[-6.6, -11.4, 9.2], [-11, -18.2, 0]]) if (w) box(k, w, 0.24, 3.0, x, 4.1, z, 'snow');
  P.railSignal(k, 15.2, -14.8, 0); P.buffer(k, 19.2, -11.4, 1); P.drums(k, 3.4, -7.6, 3, 'plasticBlue'); P.spool(k, -14.6, -23.4, 0);
}
function front(k, r) {
  P.textSign(k, 'FROSTHOLT', 0, 4.9, 18.62, 5.6, 0.9, 's', '#f4ead0', '#17352c', false); box(k, 6, 1.2, 0.3, 0, 4.9, 18.42, 'plankDark'); box(k, 6.4, 0.2, 0.5, 0, 5.6, 18.46, 'snow');
  box(k, 3.0, 2.9, 0.25, 0, 1.45, 18.25, 'plank'); for (const y of [0.7, 1.3, 1.9, 2.4]) box(k, 3.4, 0.2, 0.08, 0, y, 18.42, 'plankDark', 1);
  for (const [x, z, s] of [[-14, 27, 1.2], [-6, 30, 1.4], [5, 28.6, 1.3], [16, 27, 1.5], [26, 25, 1.3], [-25, 26, 1.4], [36, 18, 1.4], [-36, 19, 1.3], [37, -5, 1.5], [-37, -7, 1.4], [28, -14, 1.4], [-27, -16, 1.5], [33, -24, 1.4], [-34, -26, 1.3], [-10, -31, 1.4], [4, -31.5, 1.5], [18, -31, 1.3]]) k.tree(x, z, 'pine', s, false);
  for (let i = 0; i < 7; i++) grave(k, -34 + r() * 5, 22 + i * 1.6, r);
}

// The night train, one group per vehicle so each can hide in the tunnel; Stage moves them. The front points to +x.
function nightTrain(k) {
  const make = (len, off, draw) => {
    const col = new Map(), fake = Object.assign(Object.create(k), { hasBasics: true, deco: (g, key) => { if (!col.has(key)) col.set(key, []); col.get(key).push(g.index ? g.toNonIndexed() : g); }, physics: { addBox() {} }, rects: [] }), gr = new THREE.Group(); draw(fake);
    for (const [key, geos] of col) { const m = new THREE.Mesh(mergeGeometries(geos), k.mats.get(key)); m.castShadow = !k.quality.low; gr.add(m); } gr.visible = false; k.group.add(gr); return { gr, len, off };
  };
  const loco = (f) => {
    const p = P.at(f, 0, 0, 1); p.cyl(0.95, 0.95, 4.6, 'dark', 0, 2.25, 1.3, Math.PI / 2, 0, 28); p.cyl(1.0, 1.0, 0.5, 'gun', 0, 2.25, 3.7, Math.PI / 2, 0, 28); for (const z of [-0.6, 0.6, 1.8, 3.0]) p.cyl(0.98, 0.98, 0.07, 'brassPlate', 0, 2.25, z, Math.PI / 2, 0, 28); p.cyl(0.62, 0.62, 0.08, 'steel', 0, 2.25, 3.98, Math.PI / 2, 0, 24);
    p.cyl(0.3, 0.2, 0.9, 'dark', 0, 3.6, 3.2, 0, 0, 18); p.cyl(0.36, 0.36, 0.1, 'brassPlate', 0, 4.05, 3.2, 0, 0, 18); p.cyl(0.3, 0.34, 0.5, 'brassPlate', 0, 3.3, 1.5, 0, 0, 18); p.cyl(0.24, 0.3, 0.4, 'dark', 0, 3.3, 0.2, 0, 0, 18);
    p.box(2.5, 2.2, 2.1, 'panelGreen', 0, 2.5, -2.3); p.box(2.8, 0.14, 2.6, 'dark', 0, 3.7, -2.4); for (const s of [-1, 1]) { p.box(0.04, 0.7, 0.9, 'lampWarm', s * 1.26, 2.9, -2.3); p.box(0.5, 0.08, 7.4, 'dark', s * 1.05, 1.25, 0.6); for (const z of [-1.4, 0.2, 1.8]) { p.cyl(0.68, 0.68, 0.12, 'panelRed', s * 0.78, 0.8, z, 0, Math.PI / 2, 24); p.cyl(0.72, 0.72, 0.05, 'steel', s * 0.72, 0.8, z, 0, Math.PI / 2, 24); p.cyl(0.12, 0.12, 0.16, 'steel', s * 0.8, 0.8, z, 0, Math.PI / 2); } p.box(0.06, 0.12, 3.6, 'steel', s * 0.9, 0.72, 0.2); for (const z of [3.1, 3.9]) p.cyl(0.36, 0.36, 0.1, 'gun', s * 0.76, 0.5, z, 0, Math.PI / 2, 18); p.box(0.7, 0.62, 1.0, 'dark', s * 0.95, 0.95, 3.3); p.cyl(0.17, 0.17, 0.3, 'gun', s * 0.8, 1.1, 4.55, Math.PI / 2, 0, 16); }
    p.box(2.4, 0.3, 0.2, 'panelRed', 0, 1.1, 4.35); for (let i = -4; i <= 4; i++) p.box(0.07, 0.75, 0.07, 'gun', i * 0.24, 0.55, 4.75 - Math.abs(i) * 0.09, -0.5); p.cyl(0.24, 0.24, 0.2, 'brassPlate', 0, 3.3, 3.95, Math.PI / 2, 0, 18); p.cyl(0.19, 0.19, 0.03, 'lampFlame', 0, 3.3, 4.07, Math.PI / 2, 0, 18); f.deco(new THREE.SphereGeometry(0.01, 4, 3), 'dark');
  };
  const coach = (f) => { const p = P.at(f, 0, 0, 1); p.box(2.5, 0.3, 8.6, 'dark', 0, 0.95, 0); p.box(2.6, 1.1, 8.6, 'panelGreen', 0, 1.65, 0); p.box(2.6, 0.7, 8.6, 'panelGreen', 0, 3.25, 0); p.box(2.4, 0.9, 8.4, 'lampWarm', 0, 2.5, 0); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) p.box(0.12, 0.96, 0.3, 'panelGreen', s * 1.25, 2.5, -4.1 + i * 1.025); for (const s of [-1, 1]) { p.box(0.04, 0.07, 8.6, 'brassPlate', s * 1.32, 2.0, 0); p.box(2.6, 0.96, 0.1, 'panelGreen', 0, 2.5, s * 4.25); } p.box(2.8, 0.16, 8.8, 'dark', 0, 3.68, 0); p.box(1.6, 0.26, 8.4, 'snow', 0, 3.85, 0); for (const b of [-2.9, 2.9]) for (const q of [-0.7, 0.7]) for (const s of [-1, 1]) p.cyl(0.42, 0.42, 0.12, 'gun', s * 0.74, 0.52, b + q, 0, Math.PI / 2, 18); };
  const cars = [make(9.6, 0, loco), make(9, 9.8, coach), make(9, 19, coach), make(9, 28.2, coach)], beam = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xffd9a0, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); beam.scale.setScalar(4.4); beam.position.set(4.2, 3.3, 0); cars[0].gr.add(beam); return cars;
}
function glowTex() { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), v = g.createRadialGradient(64, 64, 2, 64, 64, 64); v.addColorStop(0, 'rgba(255,255,255,1)'); v.addColorStop(0.2, 'rgba(255,255,255,.45)'); v.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = v; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.userData.own = true; return t; }

export const FROSTHOLT = {
  id: 'frostholt', name: 'Frostholt', desc: 'Zombies · a snowed-in station at night', halfW: 40, halfD: 35, navCell: 1,
  theme: {
    skyTop: 0x0a1226, skyMid: 0x1b2c4c, horizon: 0x43597c, skyBottom: 0x1a2438, sunDir: [0.4, 0.6, 0.5], sunSky: 0xdfeaff, sunGlow: 0.35, sunColor: 0xb8ceff, sunInt: 2.2,
    cloud: 0.5, cloudLit: 0x5a6c92, cloudShadow: 0x141d30, cloudOpacity: 0.8, cloudScale: 0.8, stars: 0.6,
    fog: 0x24334d, fogNear: 12, fogFar: 80, haze: 0.5, hemiSky: 0xa8bfe8, hemiGround: 0x6a6660, hemiInt: 2.1, exposure: 1.3, envInt: 0.75, wallTex: 'concrete', wallColor: 0xb4b8bc, trimColor: 0x6d727a, dirtColor: 0x3a3632,
    floorTex: 'snow', floorTile: 12, floorColor: 0xb2c0d8, floorRough: 0.9, floorEnv: 0.4, floorNormal: 0.85, farColor: 0x2a3a55, skylineColor: 0x2a3a55, foliageColor: 0x2c4638, crateColor: 0xb59a74, weather: 'snow', dry: [[-21, -6, 21, 18.2], [-31, 0, -21, 12], [21, 0, 31, 12]],
    cloth: [0x6a2a24, 0x2a4a6a, 0x7d7040, 0x9d9a8c], moteColor: 0xb8cbe8, bloom: 0.45, bloomThreshold: 0.95, ao: 0.6, aoScale: 1, aoRadius: 0.55, vignette: 0.42, saturation: 0.98, contrast: 1.08, shadowTint: 0xc4d6ff, highlightTint: 0xffe4c0, lift: 0.01
  },
  build(k) { k.mat('gravelBed', new THREE.MeshStandardMaterial({ color: 0x2e2c2a, roughness: 1 })); buildFrostholt(k); SITE.trap.train.cars = nightTrain(k); }
};

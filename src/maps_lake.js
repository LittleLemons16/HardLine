// Heronmere: a lake in a wooded valley, big enough to drive and sail across.
// Everything is mirrored over the x axis (z becomes -z), so both teams get the same ground;
// the fishing village in the west and the sawmill in the east belong to nobody.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { house } from './structures.js';
import { basics, paint, surface, weathered } from './surfaces.js';
import { mats, car } from './maps_big.js';
import { groundMats } from './maps_new.js';
import * as P from './props.js';

const D = (at = 0, o = {}) => ({ at, ...o }), W = (at = 0, w = 1.7) => ({ at, w, type: 'window' });
const rng = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const step = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// house() with z turned round for the northern half
const flip = { n: 's', s: 'n', e: 'e', w: 'w' };
const half = (k, s) => (x, z, w, d, o) => house(k, x, z * s, w, d, s > 0 ? o : {
  ...o, doors: Object.fromEntries(Object.entries(o.doors || {}).map(([f, l]) => [flip[f], l.map((g) => ({ ...g, at: f === 'e' || f === 'w' ? -(g.at || 0) : g.at || 0 }))])),
  walls: (o.walls || []).map(([a, p, g]) => (a === 'x' ? [a, p, (g || [0]).map((q) => -q)] : [a, -p, g])), sign: o.sign && [flip[o.sign[0]], ...o.sign.slice(1)], faces: o.faces && [...o.faces].map((f) => flip[f]).join('')
});

// A path along a list of points, with ragged soft edges. y keeps crossing paths apart.
function ribbon(k, pts, w, key, y, closed = false, seed = 5) {
  const c = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), closed, 'centripetal'), n = Math.max(8, Math.round(c.getLength() / 1.6)), V = [], N = [], U = [], C = [], I = [], r = rng(seed), t = new THREE.Vector3(), p = new THREE.Vector3(), line = [];
  const cols = [-1.18, -0.86, 0.86, 1.18];
  for (let i = 0; i <= n; i++) { c.getPointAt(i / n, p); c.getTangentAt(i / n, t); line.push([p.x, p.z]); const e = 1 + (r() - 0.5) * 0.1; cols.forEach((q, j) => { const a = (q * w * e) / 2 + (r() - 0.5) * 0.22; V.push(p.x - t.z * a, y, p.z + t.x * a); N.push(0, 1, 0); U.push(0, 0); C.push(1, 1, 1, j === 0 || j === 3 ? 0 : 1); if (i < n && j < 3) { const b = i * 4 + j; I.push(b, b + 1, b + 5, b, b + 5, b + 4); } }); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setIndex(I); k.deco(g, key); k.paths.push({ w, line });
}
// Tall plants as strips of pictures: rows of wheat, or reeds on a bank.
function cardTex(kind) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'), r = rng(kind === 'wheat' ? 91 : 92), wheat = kind === 'wheat';
  for (let i = 0; i < (wheat ? 190 : 95); i++) {
    const x = r() * 512, h = 256 * (wheat ? 0.72 + r() * 0.24 : 0.45 + r() ** 1.4 * 0.52), lean = (r() - 0.5) * 34, v = 0.62 + r() * 0.45; g.strokeStyle = wheat ? `rgb(${212 * v | 0},${172 * v | 0},${88 * v | 0})` : `rgb(${120 * v | 0},${146 * v | 0},${72 * v | 0})`; g.lineWidth = wheat ? 2.2 : 3 + r() * 3;
    g.beginPath(); g.moveTo(x, 257); g.quadraticCurveTo(x, 256 - h * 0.6, x + lean, 256 - h); g.stroke();
    if (wheat) { g.fillStyle = `rgb(${232 * v | 0},${192 * v | 0},${104 * v | 0})`; g.save(); g.translate(x + lean, 256 - h); g.rotate(lean * 0.014); g.beginPath(); g.ellipse(0, 0, 4.2, 15, 0, 0, 7); g.fill(); g.restore(); } else if (r() < 0.2) { g.fillStyle = `rgb(${104 * v | 0},${70 * v | 0},${42 * v | 0})`; g.beginPath(); g.ellipse(x + lean, 262 - h, 5, 19, lean * 0.01, 0, 7); g.fill(); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; t.userData.own = true; return t;
}
const strip = (x0, z0, x1, z1, h, tile, r) => {
  const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 2)), V = [], N = [], U = [], I = [], u0 = r(); for (let i = 0; i <= n; i++) { const t = i / n, x = x0 + (x1 - x0) * t + (r() - 0.5) * 0.24, z = z0 + (z1 - z0) * t + (r() - 0.5) * 0.24; V.push(x, -0.05, z, x, h * (0.92 + r() * 0.16), z); N.push(0, 1, 0, 0, 1, 0); U.push(u0 + (L * t) / tile, 0, u0 + (L * t) / tile, 1); if (i < n) { const b = i * 2; I.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
};
function wheat(k, x0, z0, x1, z1, seed) { const r = rng(seed), q = k.quality.low ? 1.1 : 0.62; for (let z = z0; z <= z1; z += q) k.deco(strip(x0 + r() * 0.5, z, x1 - r() * 0.5, z, 0.98, 2.2, r), 'leavesWheat'); for (let x = x0; x <= x1; x += k.quality.low ? 4 : 2.2) k.deco(strip(x, z0, x, z1, 0.94, 2.2, r), 'leavesWheat'); }
function reeds(k, lake, clear) {
  const r = rng(404), n = k.quality.low ? 90 : 210; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + r() * 0.05, clump = Math.sin(a * 9) + Math.sin(a * 23 + 1) * 0.7; if (clump < 0.1) continue; const [x, z] = lake.bank(a, -0.6 - r() * 2.2); if (clear(x, z)) continue; const t = r() * 3.14, l = 0.8 + r() * 0.8, h = 1.1 + r() * 0.7; for (const q of [0, 1.5]) { const g = strip(x - Math.cos(t + q) * l, z - Math.sin(t + q) * l, x + Math.cos(t + q) * l, z + Math.sin(t + q) * l, h, 2.4, r); g.translate(0, lake.f(x, z), 0); k.deco(g, 'leavesReed'); } }
}
function rock(k, x, z, s = 1, o = {}) {
  const r = rng(Math.round(x * 311 + z * 97) + 11), g = new THREE.IcosahedronGeometry(1, k.quality.low ? 1 : 2), p = g.attributes.position, a = r() * 6, b = r() * 6, sx = (1 + r() * 0.5) * s, sy = (o.h ?? 0.75 + r() * 0.35) * s, sz = (0.8 + r() * 0.4) * s;
  for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), q = 0.86 + 0.13 * Math.sin(X * 3.1 + a) * Math.sin(Z * 2.7 + b) + 0.09 * Math.sin(Y * 5 + X * 4 + a) + 0.05 * Math.sin(Z * 9 + Y * 7); p.setXYZ(i, X * q * sx, Math.max(-0.2, Y * q * sy + sy * 0.42), Z * q * sz); }
  g.computeVertexNormals(); const n = p.count, idx = new Uint32Array(n); for (let i = 0; i < n; i++) idx[i] = i; g.setIndex(new THREE.BufferAttribute(idx, 1)); g.translate(x, 0, z); k.deco(g, 'rock'); if (o.solid === false) return;
  k.physics.addBox(x - sx * 0.8, 0, z - sz * 0.8, x + sx * 0.8, sy * 1.18, z + sz * 0.8, { type: 'rock' }); k.rects.push({ minX: x - sx * 0.8, minZ: z - sz * 0.8, maxX: x + sx * 0.8, maxZ: z + sz * 0.8, h: sy * 1.2, type: 'rock' });
}
function stoneWall(k, x0, z0, x1, z1, h = 1.05) {
  const ax = Math.abs(x1 - x0) > Math.abs(z1 - z0), a = ax ? [Math.min(x0, x1), Math.max(x0, x1)] : [Math.min(z0, z1), Math.max(z0, z1)], c = ax ? z0 : x0, r = rng(Math.round(x0 * 7 + z0 * 13)); paint(k, 'sandstone');
  if (ax) k.solid(a[0], 0, c - 0.24, a[1], h, c + 0.24, 'sandstone', 'barrier'); else k.solid(c - 0.24, 0, a[0], c + 0.24, h, a[1], 'sandstone', 'barrier');
  for (let q = a[0] + 0.2; q < a[1]; q += 0.44) { const g = new THREE.BoxGeometry(ax ? 0.42 : 0.56, 0.16, ax ? 0.56 : 0.42); g.rotateY((r() - 0.5) * 0.16); g.rotateX((r() - 0.5) * 0.12); g.translate(ax ? q : c, h + 0.05 + r() * 0.03, ax ? c : q); k.deco(g, 'rock'); }
}
function logs(k, x, z, alongX, rows = 4, len = 5) {
  const R = 0.3; for (let j = 0; j < rows; j++) for (let i = 0; i < rows - j + 1; i++) { const o = (i - (rows - j) / 2) * R * 2.04, y = R + j * R * 1.76, a = alongX ? [x - len / 2, y, z + o] : [x + o, y, z - len / 2], b = alongX ? [x + len / 2, y, z + o] : [x + o, y, z + len / 2]; k.pipe(a, b, R, 'bark', 10); for (const [e, s] of [[a, -1], [b, 1]]) { const g = new THREE.CylinderGeometry(R * 0.93, R * 0.93, 0.02, 12); if (alongX) g.rotateZ(Math.PI / 2); else g.rotateX(Math.PI / 2); g.translate(e[0] + (alongX ? s * 0.012 : 0), e[1], e[2] + (alongX ? 0 : s * 0.012)); k.deco(g, 'cutWood'); } }
  const w = (rows + 1) * R * 1.02, h = R * 2 + (rows - 1) * R * 1.7; k.physics.addBox(x - (alongX ? len / 2 : w), 0, z - (alongX ? w : len / 2), x + (alongX ? len / 2 : w), h, z + (alongX ? w : len / 2), { type: 'logs' }); k.rects.push({ minX: x - (alongX ? len / 2 : w), minZ: z - (alongX ? w : len / 2), maxX: x + (alongX ? len / 2 : w), maxZ: z + (alongX ? w : len / 2), h, type: 'barrier' });
}
const lumber = (k, x, z, r = 0, n = 5) => { const p = P.at(k, x, z, r); for (let i = 0; i < n; i++) { p.big(1.5, 0.16, 3.4, 'plank', (i % 2) * 0.06, 0.24 + i * 0.22, 0); for (const q of [-1.2, 0, 1.2]) p.box(1.4, 0.06, 0.09, 'plankDark', 0, 0.13 + i * 0.22, q); } p.hit(1.55, 0.1 + n * 0.22, 3.4, 'barrier'); };
// Planks on posts over the water, low enough to step onto and to board a boat from.
function jetty(k, lake, x0, z0, x1, z1) {
  const X0 = Math.min(x0, x1), X1 = Math.max(x0, x1), Z0 = Math.min(z0, z1), Z1 = Math.max(z0, z1), ax = X1 - X0 > Z1 - Z0, y = 0.32, L = ax ? X1 - X0 : Z1 - Z0; k.physics.addBox(X0, y - 0.22, Z0, X1, y, Z1, { type: 'platform' }); k.rects.push({ minX: X0, minZ: Z0, maxX: X1, maxZ: Z1, h: 0.4, type: 'platform' }); paint(k, 'plank');
  for (let q = 0; q < L - 0.02; q += 0.3) k.decoBox(ax ? 0.27 : X1 - X0, 0.06, ax ? Z1 - Z0 : 0.27, ax ? X0 + q + 0.15 : (X0 + X1) / 2, y - 0.03, ax ? (Z0 + Z1) / 2 : Z0 + q + 0.15, q % 0.9 < 0.3 ? 'plankDark' : 'plank');
  for (const e of [0, 1]) { const c = ax ? (e ? Z1 - 0.12 : Z0 + 0.12) : (e ? X1 - 0.12 : X0 + 0.12); k.decoBox(ax ? L : 0.14, 0.16, ax ? 0.14 : L, ax ? (X0 + X1) / 2 : c, y - 0.14, ax ? c : (Z0 + Z1) / 2, 'plankDark'); for (let q = 0.4; q < L; q += 3) { const px = ax ? X0 + q : c, pz = ax ? c : Z0 + q, d = lake.f(px, pz); k.pipe([px, d - 0.1, pz], [px, y + ((q / 3 | 0) % 2 ? 0.05 : 0.62), pz], 0.09, 'bark', 7); } }
}
// Wooden road bridge, high enough in the middle for a boat to pass under.
function bridge(k, z0, z1, h = 2.3, w = 5.4) {
  const s = Math.sign(z0), a = Math.min(Math.abs(z0), Math.abs(z1)), b = Math.max(Math.abs(z0), Math.abs(z1)), ra = a + 8, rb = b - 9, X = w / 2, R = (p, q, u, v) => k.physics.addRamp(-X, X, Math.min(p * s, q * s), Math.max(p * s, q * s), 'z', s > 0 ? u : v, s > 0 ? v : u); paint(k, 'plank'); paint(k, 'plankDark');
  R(a, ra, 0, h); R(rb, b, h, 0); k.physics.addBox(-X, h - 0.34, Math.min(ra * s, rb * s), X, h, Math.max(ra * s, rb * s), { type: 'platform' }); k.rects.push({ minX: -X, maxX: X, minZ: Math.min(a * s, b * s), maxZ: Math.max(a * s, b * s), h: 0.9, type: 'ramp' });
  const hy = (d) => (d < ra ? (h * (d - a)) / (ra - a) : d > rb ? (h * (b - d)) / (b - rb) : h);
  for (let d = a + 0.2; d < b; d += 0.42) { const y = hy(d), g = new THREE.BoxGeometry(w, 0.09, 0.39); g.rotateX(Math.atan2(hy(d + 0.1) - hy(d - 0.1), 0.2) * -s); g.translate(0, y - 0.035, d * s); k.deco(g, Math.round(d * 7) % 5 === 0 ? 'plankDark' : 'plank'); }
  for (const e of [-1, 1]) {
    const x = e * (X - 0.08); for (const [p, q] of [[a, ra], [ra, rb], [rb, b]]) { for (const [dy, r] of [[1.02, 0.06], [0.55, 0.045], [-0.2, 0.13]]) k.pipe([x, hy(p + 0.001) + dy, p * s], [x, hy(q - 0.001) + dy, q * s], r, 'plankDark', 6); }
    for (let d = a + 0.3; d <= b; d += 2.2) { const y = hy(d), f = k.lake.f(x, d * s); k.decoBox(0.15, 1.15, 0.15, x, y + 0.5, d * s, 'plankDark'); if (y > 0.5) k.pipe([x, f - 0.1, d * s], [x, y, d * s], 0.13, 'bark', 7); }
    // rail: stops people and wheels, bullets pass
    for (const [p, q] of [[a + 1, ra], [ra, rb], [rb, b - 1]]) for (let d = p; d < q - 0.01; d += 2) { const e2 = Math.min(q, d + 2), y = Math.min(hy(d), hy(e2)); k.physics.addBox(Math.min(x, x + e * 0.12), y, Math.min(d * s, e2 * s), Math.max(x, x + e * 0.12), Math.max(hy(d), hy(e2)) + 1.02, Math.max(d * s, e2 * s), { type: 'railing', pass: true }); }
  }
}

// The valley sides: slopes with a pine forest, all outside the part you can reach.
const hillY = (k, x, z) => { const d = Math.max(Math.abs(x) - k.W, Math.abs(z) - k.D); if (d <= 0) return 0; const n = 0.5 + 0.28 * Math.sin(x * 0.031 + 1) * Math.cos(z * 0.027) + 0.17 * Math.sin(x * 0.071 + z * 0.053) + 0.1 * Math.sin(z * 0.13 - x * 0.09); return 1.5 * step(0, 3.2, d) + 34 * step(3, 95, d) * n + step(20, 120, d) * 9; };
function hills(k) {
  const far = 118, s = k.quality.low ? 6 : 4, nx = Math.ceil((k.W * 2 + far * 2) / s), nz = Math.ceil((k.D * 2 + far * 2) / s), V = [], I = [], at = (i, lim) => { // rows land exactly on the edge of the map
    const v = -lim - far + i * s; for (const e of [-lim, lim]) if (Math.abs(v - e) < s / 2) return e; return v; };
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = at(i, k.W), z = at(j, k.D); V.push(x, hillY(k, x, z) - 0.02, z); if (i < nx && j < nz) { const cx = (x + at(i + 1, k.W)) / 2, cz = (z + at(j + 1, k.D)) / 2; if (Math.abs(cx) < k.W && Math.abs(cz) < k.D) continue; const a = j * (nx + 1) + i; I.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((V.length / 3) * 2).fill(0), 2)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.Mesh(g, k.ground.material(undefined, { color: 0xb9c4a0, rough: 1, env: 0.4 })); m.receiveShadow = false; k.group.add(m);
  // one pine, drawn many times; sorted into slices of the compass so most of them are skipped
  const keep = k.decos, sets = []; for (const seed of [0.4, 3.1]) { k.decos = new Map(); k.tree(seed, 0, 'pine', 1, false); const o = new Map(); for (const [key, l] of k.decos) { const q = mergeGeometries(l); q.translate(-seed, 0, 0); o.set(key, q); } sets.push(o); } k.decos = keep;
  const r = rng(77), n = k.quality.low ? 260 : 620, S = 12, lists = Array.from({ length: S * 2 }, () => []), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < n * 3 && lists.reduce((a, l) => a + l.length, 0) < n; i++) { const side = r() < 0.5, d = 2.5 + r() ** 1.5 * 74, e = r() < 0.5 ? -1 : 1, x = side ? e * (k.W + d) : (r() * 2 - 1) * (k.W + 70), z = side ? (r() * 2 - 1) * (k.D + 70) : e * (k.D + d), y = hillY(k, x, z); if (y < 0.4 || Math.sin(x * 0.06) * Math.sin(z * 0.05 + 2) < -0.62) continue; const sc = 0.8 + r() * 0.95; Q.setFromAxisAngle(up, r() * 6.28); M.compose(new THREE.Vector3(x, y - 0.3, z), Q, new THREE.Vector3(sc, sc * (0.9 + r() * 0.35), sc)); lists[(((Math.atan2(z, x) / 6.2832 + 1) * S) | 0) % S + (i % 2) * S].push(M.clone()); }
  lists.forEach((l, i) => { if (l.length) for (const [key, geo] of sets[(i / S) | 0]) { const im = new THREE.InstancedMesh(geo, k.mats.get(key), l.length); l.forEach((q, j) => im.setMatrixAt(j, q)); im.castShadow = false; im.receiveShadow = false; im.computeBoundingSphere(); k.group.add(im); } });
  // two ridges of mountains behind, each one long uneven strip
  for (const [R, base, tall, key, f] of [[262, 26, 52, 'ridge', 1.3], [330, 44, 92, 'ridgeFar', 2.7]]) {
    const seg = 220, V2 = [], I2 = [], C2 = [], top = (a) => { let h = 0, w = 0; for (const [q, amp, ph] of [[3, 1, f], [7, 0.8, f * 2.1], [13, 0.5, f * 3.3], [29, 0.26, f], [53, 0.14, f * 1.7]]) { h += amp * (1 - Math.abs(Math.sin(a * q * 0.5 + ph))); w += amp; } return base + tall * (h / w) ** 1.5; };
    for (let i = 0; i <= seg; i++) { const a = (i / seg) * 6.2832, h = top(a % 6.2832), x = Math.cos(a), z = Math.sin(a); [[0, -8], [0.55, h * 0.5], [1, h]].forEach(([q, y], j) => { const jag = R + q * 46 + Math.sin(a * 41 + j * 2) * 5; V2.push(x * jag, y, z * jag * 1.06); C2.push(...(y > (key === 'ridge' ? 999 : 76) ? [1.5, 1.52, 1.56] : [1, 1, 1])); if (i < seg && j < 2) { const b = i * 3 + j; I2.push(b, b + 1, b + 3, b + 1, b + 4, b + 3); } }); }
    const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute(V2, 3)); g2.setAttribute('color', new THREE.Float32BufferAttribute(C2, 3)); g2.setIndex(I2); const flat = g2.toNonIndexed(); flat.computeVertexNormals(); const mm = new THREE.Mesh(flat, new THREE.MeshStandardMaterial({ color: key === 'ridge' ? 0x5f7f63 : 0x7f93a6, roughness: 1, envMapIntensity: 0.3, vertexColors: true, side: THREE.DoubleSide })); mm.name = key; k.group.add(mm);
  }
}

export function buildLake(k) {
  basics(k); mats(k); groundMats(k); const lake = k.lake, WX = k.W, DZ = k.D; k.paths = []; k.garage = [];
  k.mat('rock', weathered(surface('concrete', 0x99948a, { ns: 1.6 }), k.theme, { top: 0.3 })); k.mat('cutWood', new THREE.MeshStandardMaterial({ color: 0xc79c68, roughness: 0.9 })); k.mat('earth', k.ground.material('dirt', { color: 0xd8c8b0, rough: 1, env: 0.4 }));
  const soft = (key, color) => { const m = k.ground.material(key, { color, rough: 0.97, env: 0.45 }); m.transparent = true; m.vertexColors = true; m.depthWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2; return m; };
  k.mat('lawnTrack', soft('dirt', 0xe4d6bf)); k.mat('asphRoad', soft('asphalt', 0xc9c6bf));
  for (const [key, kind, tint] of [['leavesWheat', 'wheat', 0xffffff], ['leavesReed', 'reed', 0xe8f0d0]]) k.mat(key, new THREE.MeshStandardMaterial({ map: cardTex(kind), color: tint, alphaTest: 0.36, side: THREE.DoubleSide, roughness: 1, envMapIntensity: 0.4 }));
  for (const [a, b, c, d] of [[-WX - 1, -DZ - 1, WX + 1, -DZ], [-WX - 1, DZ, WX + 1, DZ + 1], [-WX - 1, -DZ, -WX, DZ], [WX, -DZ, WX + 1, DZ]]) k.physics.addBox(a, 0, b, c, 9, d, { type: 'edge' });

  // roads: a track all the way round the water, a main road north to south over the island, one to the village and one to the mill
  ribbon(k, Array.from({ length: 28 }, (_, i) => lake.bank((i / 28) * 6.2832, 8.5)), 5.6, 'lawnTrack', 0.018, true, 3);
  for (const [x0, x1] of [[-105, -59], [59, 105]]) ribbon(k, [[x0, 0], [(x0 + x1) / 2, 0.01], [x1, 0]], 6, 'asphRoad', 0.03, false, 8);
  ribbon(k, [[0, -9], [0.01, 0], [0, 9]], 4.6, 'lawnTrack', 0.018, false, 12);
  for (const s of [-1, 1]) {
    const H = half(k, s), t = (r) => (s > 0 ? r : (4 - r + 2) % 4), z = (v) => v * s, lo = (a, b) => Math.min(a * s, b * s), hi = (a, b) => Math.max(a * s, b * s);
    ribbon(k, [[0, z(44)], [0.01, z(84)], [0, z(123)]], 6.6, 'asphRoad', 0.034, false, 20 + s); for (let q = 52; q < 118; q += 6) { const g = new THREE.PlaneGeometry(0.18, 2.6).rotateX(-Math.PI / 2); g.translate(0, 0.045, z(q)); k.deco(g, 'lineWhite'); }
    ribbon(k, [[-3, z(92)], [-24, z(88)], [-50, z(85)], [-66, z(76)], [-70, z(56)], [-65, z(34)]], 4.4, 'lawnTrack', 0.022, false, 30 + s); ribbon(k, [[3, z(92)], [26, z(89)], [52, z(86)], [68, z(76)], [71, z(56)], [65, z(34)]], 4.4, 'lawnTrack', 0.022, false, 40 + s);
    bridge(k, z(8.4), z(46.4));

    // --- army camp at the end of the main road
    const camp = { trim: 'chalk', frame: 'frameDark', floor: 'floorTile', kit: 3 };
    H(-21, 111, 17, 11, { ...camp, key: s > 0 ? 'stuccoGrey' : 'brickTan', doors: { n: [D(-4), W(0), D(4.5)], e: [D(0)], s: [W(-3), W(3)] }, walls: [['x', 1, [-1]]], use: ['office', 'barracks'], sign: ['n', s > 0 ? 'SOUTH CAMP' : 'NORTH CAMP', '#e9ddb4', 0, 3.1, 5.4] });
    P.tent(k, 22, z(110), 6.4, 9.6); P.tent(k, 32, z(110), 6.4, 9.6); P.tent(k, -41, z(110), 6.4, 9.6); P.watchtower(k, 24.5, z(100), t(0)); P.watchtower(k, -56, z(100), t(0), 4.6); P.generator(k, -9.6, z(118), 0); P.pallets(k, 14, z(118), 5, true); P.drums(k, -33, z(117.6), 4, 'plasticBlue'); P.portaloo(k, 40, z(116), t(3)); P.portaloo(k, 40, z(114.4), t(3));
    for (const [x, q, n, ax] of [[-10, 93, 4, 1], [-20, 95.6, 4, 1], [19, 94, 4, 1], [30, 95.6, 4, 1], [42, 99, 3, 0], [-48, 98, 4, 1], [47, 108, 4, 0], [-11, 104, 2, 0]]) P.hesco(k, x, z(q), n, !!ax, ax && n > 3 && (x + q) % 2 < 1 ? 2 : 1); for (const [x, q] of [[7, 90], [-7, 90]]) k.barrier(x, z(q), false, 2.6, 1.1, 0.7, 'sand');
    k.decoBox(17, 0.03, 13, 12.5, 0.015, z(106), 'asph'); P.fence(k, 50, z(92), 50, z(122), 2.4, { barb: true }); P.fence(k, -62, z(92), -62, z(122), 2.4, { barb: true }); for (const [x, q] of [[5.4, 100], [-5.4, 112], [27, 103], [-34, 104]]) k.lampPost(x, z(q), { h: 5.4, dir: x > 0 ? Math.PI : 0, size: 1.6, glowOpacity: 0.3 }); k.crate(27, z(117), 1.2); k.crate(28.3, z(117), 1); k.crate(27.4, z(117), 0.9, 1.2); k.crate(-26, z(103), 1.2); car(k, -52, z(112), true, 'olive', true); k.barrel(16.5, z(97)); k.barrel(-36, z(101));
    for (const [x, v] of [[10, 0], [15.4, 0]]) k.garage.push({ kind: 'buggy', x, z: z(105), yaw: s > 0 ? 0 : Math.PI, side: s });

    // --- farm: barn, farmhouse, silo, wheat inside stone walls
    H(-84, 71, 14, 20, { key: 'sidingRed', h: 5.4, t: 0.3, pitch: true, roof: 'tileGrey', frame: 'frameWhite', trim: 'chalk', floor: 'plankDark', kit: 0, plinth: false, doors: { n: [D(0, { w: 4.4, head: 4.2 })], s: [D(0, { w: 4.4, head: 4.2 })], e: [D(0, { w: 3 }), W(6)], w: [W(-5), W(5)] }, use: null });
    for (const [x, q, r, n] of [[-88.6, 66, 0, 3], [-88.6, 68, 1, 2], [-79.4, 77, 0, 3], [-79.6, 75, 0, 1], [-88, 78, 1, 2]]) P.hay(k, x, z(q), r, n); P.cart(k, -84, z(74), 0, true);
    H(-98, 92, 13, 11, { key: 'stuccoWhite', floors: 1, pitch: true, roof: 'tileRed', frame: 'frameGreen', shutter: 'frameGreen', trim: 'sandstone', floor: 'floorWood', chimney: true, doors: { e: [D(1.5), W(-3)], n: [D(-3), W(3)], s: [D(2)] }, walls: [['x', 0, [2]]], use: ['home', 'bedroom'] });
    { const p = P.at(k, -72.4, z(84)); p.cyl(1.9, 1.9, 8, 'tin', 0, 4, 0, 0, 0, 20); const g = new THREE.SphereGeometry(1.92, 20, 8, 0, 6.29, 0, 1.57); p.geo(g, 'tin', 0, 8, 0); for (let y = 1; y < 8; y += 1.4) p.cyl(1.95, 1.95, 0.07, 'gun', 0, y, 0, 0, 0, 20); p.hit(3.5, 8, 3.5, 'tank'); }
    wheat(k, -48, lo(61, 77), -20, hi(61, 77), 60 + s); wheat(k, -104, lo(40, 53), -82, hi(40, 53), 70 + s);
    stoneWall(k, -50, z(59), -37, z(59)); stoneWall(k, -31, z(59), -12, z(59)); stoneWall(k, -52, z(62), -52, z(79)); stoneWall(k, -11, z(61), -11, z(68)); stoneWall(k, -11, z(73), -11, z(80)); stoneWall(k, -46, z(80), -33, z(80)); stoneWall(k, -26, z(80), -14, z(80)); stoneWall(k, -80, z(56), -96, z(56)); stoneWall(k, -78, z(97), -78, z(108)); stoneWall(k, -88, z(108), -104, z(108));
    P.hay(k, -30, z(57.4), 0, 1); P.hay(k, -16, z(84), 1, 2); P.hay(k, -56, z(66), 1, 1); car(k, -67.6, z(91), true, 'olive', false); P.well(k, -89, z(100)); P.trash(k, -90.6, z(88), 'frameGreen');

    // --- pine wood with a cabin and a camp site
    H(86, 78, 11, 9, { key: 'log', h: 3.2, pitch: true, roof: 'tileBrown', frame: 'frameWood', trim: 'frameWood', floor: 'floorWood', chimney: true, kit: 0, doors: { w: [D(1), W(-2.4)], n: [D(2), W(-2.6)], s: [W(0)] }, use: 'home' });
    P.tent(k, 98, z(98), 4.6, 6.6, true, 'canvas'); P.table(k, 93, z(94), 0); P.bench(k, 90, z(97), t(0)); logs(k, 78, z(90), false, 3, 4.4); logs(k, 96, z(66), true, 3, 5); { const p = P.at(k, 92, z(103)); for (let i = 0; i < 9; i++) p.geo(new THREE.DodecahedronGeometry(0.2, 0), 'rock', Math.cos(i * 0.7) * 0.8, 0.08, Math.sin(i * 0.7) * 0.8); for (let i = 0; i < 4; i++) p.cyl(0.06, 0.06, 0.9, 'bark', 0, 0.2, 0, 0.9, i * 0.8, 6); }
    for (const [x, q, c] of [[76, 64, 1], [81, 66, 1.15], [92, 64, 1.1], [100, 60, 1.2], [104, 70, 1.1], [97, 74, 0.95], [94, 84, 1.05], [79, 84, 1.1], [75, 72, 0.9], [84, 94, 1.2], [103, 86, 1.25], [88, 110, 1.15], [98, 112, 1.05], [78, 104, 1], [72, 98, 1.15], [66, 108, 1.1], [104, 104, 1], [83, 117, 1.2], [70, 118, 1], [58, 116, 0.95]]) k.tree(x, z(q), 'pine', c);
    for (const [x, q, c] of [[80, 58, 1.5], [90, 58.6, 1.1], [101, 77, 1.6], [82, 88, 1.2], [74, 112, 1.5], [93, 118, 1.3], [104, 95, 1.2]]) rock(k, x, z(q), c);

    // --- pasture on the right of the main road
    for (const [x, q, c] of [[20, 62, 1.5], [22.4, 63.6, 1], [38, 70, 1.8], [40.6, 68, 1], [54, 62, 1.3], [30, 80, 1.4], [14, 76, 1.1], [58, 74, 1.6], [48, 83, 1]]) rock(k, x, z(q), c); P.hedge(k, 12, lo(56, 56.9), 26, hi(56, 56.9), 1.2); P.hedge(k, 32, lo(56, 56.9), 46, hi(56, 56.9), 1.2); P.hedge(k, 45, lo(66, 78), 45.9, hi(66, 78), 1.2); stoneWall(k, 11, z(62), 11, z(70)); stoneWall(k, 18, z(84), 34, z(84));
    P.hay(k, 26, z(70), 1, 2); P.hay(k, 34, z(62), 0, 1); P.hay(k, 24, z(73), 0, 1); logs(k, 52, z(70), true, 3, 4.4); k.barrel(37, z(60)); k.barrel(-14, z(88));
    for (const [x, q, c] of [[16, 81, 1.1], [42, 61, 1], [60, 82, 1.15], [33, 75, 1.05], [-8.6, 57, 1], [-54, 58, 1.1], [-58, 90, 1.15], [-66, 100, 1], [-102, 80, 1.1], [-74, 46, 1.05], [-100, 34, 1], [-104, 62, 1.15], [-88, 118, 1.1], [-72, 116, 1], [44, 119, 1], [-44, 119, 1.05], [70, 40, 1.1], [80, 44, 1], [98, 44, 1.15], [104, 34, 1]]) P.oak(k, x, z(q), c);
    for (const [x, q] of [[18, 58.4], [56, 78], [36, 82], [-9, 82], [-60, 72], [-70, 40], [74, 48], [90, 50], [-86, 58], [-20, 90], [62, 96]]) P.bush(k, x, z(q), 1 + ((x * 7) & 3) * 0.12);
    // jumps for the buggies
    for (const [x, q, d] of [[-24, 53.4, 1], [30, 51.6, -1]]) { const a = x - 3.2, b = x + 3.2; k.ramp(a, b, lo(q - 2.2, q + 2.2), hi(q - 2.2, q + 2.2), 'x', d > 0 ? 0 : 1.3, d > 0 ? 1.3 : 0, 'earth'); }

    // --- shore: moored boats, sandbags, rocks
    jetty(k, lake, 24.4, z(38), 27, z(24)); const [bx, bz] = [22.4, 29]; k.garage.push({ kind: 'boat', x: bx, z: z(bz), yaw: s > 0 ? 0 : Math.PI, side: s }); P.kiosk(k, 31, z(43.4), t(0), 'BOAT HIRE', 'frameBlue');
    for (const [x, q, c] of [[-14, 42.4, 1.2], [-34, 38, 1.4], [44, 33, 1.3], [12, 41.6, 1]]) rock(k, x, z(q), c); k.barrier(-22, z(42.4), false, 3.4, 1.1, 0.9, 'sand'); k.barrier(6.4, z(50.6), true, 3, 1.1, 0.7, 'sand'); k.barrier(-6.4, z(50.6), true, 3, 1.1, 0.7, 'sand'); P.boat(k, 36.4, z(39.6), t(1), 'plasticRed'); logs(k, -44, z(38), true, 2, 3.4);

    // --- fishing village
    const V = { pitch: true, trim: 'chalk', floor: 'floorWood', chimney: true, kit: 0 };
    H(-77, 11.4, 12, 10, { ...V, key: 'sidingBlue', roof: 'tileGrey', floors: 1, frame: 'frameWhite', doors: { n: [D(-2.5), W(2.8)], e: [D(0)], s: [D(2.5), W(-2.5)] }, use: ['cafe', 'store'], walls: [['x', 0, [2]]], sign: ['n', s > 0 ? 'THE HERON' : 'NET LOFT', '#f3ead6', 0, 3.2, 4] }); H(-93, 14.6, 12, 11, { ...V, key: 'sidingWhite', roof: 'tileRed', frame: 'frameBlue', shutter: 'frameBlue', doors: { n: [D(2), W(-3)], e: [D(-1.6)], s: [D(0)] }, use: ['home', 'bedroom'], walls: [['x', -0.5, [-1]]] });
    H(-79, 28.6, 13, 10, { ...V, key: s > 0 ? 'stuccoYellow' : 'sidingGreen', roof: 'tileBrown', frame: 'frameWhite', doors: { n: [D(0), W(4)], w: [D(1)], e: [D(-1), W(3)] }, use: ['shop', 'store'], walls: [['z', 0, [3]]] }); H(-97, 31, 11, 10, { ...V, key: 'sidingRed', roof: 'tileGrey', floors: 1, frame: 'frameWhite', doors: { e: [D(1), W(-3)], n: [D(-2)], s: [W(0)] }, use: ['home', 'bedroom'] });
    P.stall(k, -65.6, z(8), t(1), s > 0 ? 0 : 2, 'fruit'); P.stall(k, -65.6, z(13), t(1), s > 0 ? 1 : 3, 'pots'); P.table(k, -69.6, z(5.4), 0, { parasol: 'cloth1' }); P.pots(k, -86, z(8.6), 3); P.pots(k, -84, z(19.6), 2); P.pallets(k, -70, z(20.6), 4, true); P.drums(k, -69.4, z(24), 3); P.bench(k, -56.6, z(9), 1); P.cart(k, -87.6, z(23), t(0), true); P.boat(k, -60, z(26), 1, s > 0 ? 'plasticBlue' : 'plasticWhite'); stoneWall(k, -70, z(35), -84, z(35)); stoneWall(k, -104, z(23), -104, z(8)); k.crate(-68.6, z(16.6), 1.1); k.crate(-85.4, z(26.4), 1.2); k.barrel(-88, z(5.2)); k.lampPost(-72, z(4.4), { h: 4.6, dir: 0, size: 1.4, glowOpacity: 0.3 }); k.lampPost(-88, z(4.2), { h: 4.6, dir: 0, size: 1.4, glowOpacity: 0.3 });

    // --- sawmill yard
    H(75, 20, 11, 9, { key: 'sidingGreen', roof: 'tileGrey', pitch: true, frame: 'frameWhite', trim: 'chalk', floor: 'floorWood', kit: 0, doors: { n: [D(-2), W(2.6)], e: [D(0)], w: [D(1), W(-2.6)] }, use: 'office', sign: ['n', s > 0 ? 'MILL OFFICE' : 'TOOL STORE', '#f3ead6', 0, 3.2, 4] }); H(97, 25, 13, 12, { key: 'tinRust', h: 4.6, pitch: true, roof: 'tileGrey', trim: 'frameDark', frame: 'frameDark', floor: 'plankDark', kit: 0, plinth: false, doors: { n: [D(0, { w: 3.8, head: 3.6 })], w: [D(0, { w: 3 })], e: [W(0)] }, use: null });
    lumber(k, 94, z(27), 0, 6); lumber(k, 100, z(28), 0, 4); logs(k, 86, z(17), true, 4, 6); logs(k, 86, z(22), true, 5, 6); logs(k, 86, z(32), true, 4, 6); lumber(k, 67.6, z(9), 0, 5); lumber(k, 69.6, z(9), 0, 7); lumber(k, 78, z(31), 1, 5); lumber(k, 66.6, z(27), 1, 4); P.forklift(k, 80, z(27.6), t(1)); P.pallets(k, 102, z(15.6), 5); P.drums(k, 90, z(36), 3); P.dumpster(k, 70, z(33), 0); k.barrel(82, z(12.4)); k.crate(72.6, z(12.6), 1.2); k.crate(104, z(19), 1.1); logs(k, 60, z(18), false, 3, 4.6); stoneWall(k, 74, z(38), 92, z(38));

    // spawns: camp first, then round the edges
    for (const [x, q] of [[0, 118], [-6, 116], [6, 116], [-12, 100], [18, 119], [27, 101], [36, 104], [-30, 101], [-30, 118], [-38, 102], [-48, 106], [44, 104], [22, 101], [3, 108], [-3, 112], [-54, 118], [36, 118]]) k.spawn(x, z(q));
    for (const [x, q] of [[-66, 84], [-90, 84], [-76, 100], [-94, 104], [-60, 60], [-96, 60], [66, 90], [92, 88], [78, 70], [100, 90], [64, 64], [88, 104], [-24, 84], [22, 78], [40, 88], [-40, 90], [-100, 42], [-72, 40], [70, 44], [96, 40], [56, 54], [-46, 54]]) k.spawn(x, z(q));
  }

  // fish hall at the head of the village, the mill itself opposite
  house(k, -100, 0, 12, 12, { key: 'brickWhite', h: 4.4, floors: 0, pitch: true, roof: 'tileGrey', frame: 'frameBlue', trim: 'chalk', floor: 'floorBlue', kit: 0, doors: { e: [D(0, { w: 4, head: 3.6 })], n: [D(-2)], s: [D(-2)], w: [W(0)] }, use: null, sign: ['e', 'FISH HALL', '#e9f2f6', 0, 4.2, 4.6] }); for (const q of [-3.4, 3.4]) { P.table(k, -102, q, 0); P.pallets(k, -97, q * 1.2, 3, true); }
  house(k, 89, 0, 24, 15, { key: 'plankDark', h: 5.8, t: 0.3, pitch: true, roof: 'tileGrey', frame: 'frameDark', trim: 'plank', floor: 'plank', kit: 0, plinth: false, doors: { w: [D(0, { w: 5, head: 4.4 })], e: [D(0, { w: 4, head: 4 })], n: [D(-7, { w: 3 }), W(0, 2.6), D(7, { w: 3 })], s: [D(-7, { w: 3 }), W(0, 2.6), D(7, { w: 3 })] }, use: null, sign: ['w', 'HERONMERE TIMBER', '#f3ead6', 0, 4.95, 7] });
  for (const q of [-1, 1]) { P.machine(k, 84, q * 3.6, 0, q > 0 ? 0 : 2); lumber(k, 91, q * 4, 1, 5); logs(k, 97, q * 4.6, true, 2, 4); } P.shelf(k, 80, 6.2, 2, 3); P.shelf(k, 80, -6.2, 0, 3);
  for (const x of [-1, 1]) { jetty(k, lake, x * 54.6, -1.5, x * 40, 1.5); jetty(k, lake, x * 43, 1.5, x * 40, 5.4); k.garage.push({ kind: 'boat', x: x * 47, z: 3.6, yaw: x > 0 ? Math.PI / 2 : -Math.PI / 2, side: 0 }, { kind: 'buggy', x: x * 64, z: x * 4.4, yaw: 0, side: 0 }); }

  // --- the island: a light tower and the walls of an old boathouse either side of the road
  { const p = P.at(k, -7.6, 0); paint(k, 'stuccoWhite'); for (let i = 0; i < 5; i++) p.geo(new THREE.CylinderGeometry(1.75 - i * 0.12, 1.87 - i * 0.12, 1.9, 22), i % 2 ? 'plasticRed' : 'stuccoWhite', 0, 0.95 + i * 1.9, 0); p.cyl(1.9, 1.5, 0.3, 'gun', 0, 9.6, 0, 0, 0, 22); p.cyl(1.0, 1.0, 1.5, 'glassPane', 0, 10.5, 0, 0, 0, 16); p.cyl(0.3, 0.3, 0.6, 'lampWarm', 0, 10.4); p.geo(new THREE.ConeGeometry(1.35, 1, 18), 'plasticRed', 0, 11.75, 0); for (let i = 0; i < 14; i++) p.box(0.04, 0.8, 0.04, 'gun', Math.cos(i * 0.449) * 1.8, 10.1, Math.sin(i * 0.449) * 1.8); p.geo(new THREE.TorusGeometry(1.8, 0.03, 5, 26).rotateX(Math.PI / 2), 'gun', 0, 10.5, 0); p.box(0.9, 2, 0.12, 'frameWood', 1.8, 1, 0, 0, Math.PI / 2); p.hit(3.3, 9.4, 3.3, 'tank'); }
  for (const s of [-1, 1]) { stoneWall(k, 4.2, s * 4.6, 10.6, s * 4.6, 2.2); stoneWall(k, 10.6, s * 4.6, 10.6, s * 1.6, 1.5); stoneWall(k, 3.8, s * 4.6, 3.8, s * 2.2, 1.1); rock(k, -3.8, s * 6.4, 0.9); k.spawn(7, s * 2); } logs(k, 7.4, 0, true, 2, 3); P.bush(k, -11, 3, 1.1); P.bush(k, -10.6, -3.4, 1); P.oak(k, 12.4, 0, 0.9); k.barrel(9.4, 2.8);
  reeds(k, lake, (x, z) => Math.abs(x) < 4.5 || Math.abs(z) < 7 && Math.abs(x) > 36 || (Math.abs(x - 25) < 6 && Math.abs(z) > 20));
  hills(k); k.lightDefs.push({ x: -100, y: 3.4, z: 0, color: 0xffd9a0, intensity: 6, dist: 12 }, { x: 89, y: 4.4, z: 0, color: 0xffd9a0, intensity: 8, dist: 16 });
}

export const HERONMERE = {
  id: 'heronmere', name: 'Heronmere', desc: 'Giant · a lake valley with buggies and boats', halfW: 108, halfD: 124, large: true, navCell: 1.5, vehicles: true,
  lake: { rx: 52, rz: 38, isle: 13 },
  theme: {
    skyTop: 0x3f74b4, skyMid: 0x8fb9de, horizon: 0xe6e6da, skyBottom: 0x8d9a86,
    sunDir: [0.5, 0.62, 0.38], sunSky: 0xfff4dc, sunGlow: 0.5, sunColor: 0xfff0d6, sunInt: 3.2,
    cloud: 0.5, cloudLit: 0xffffff, cloudShadow: 0x9db1c8, cloudOpacity: 0.85, cloudScale: 0.9,
    fog: 0xc4d3dc, fogNear: 130, fogFar: 460, haze: 0.14, hemiSky: 0xd6e6f5, hemiGround: 0x74805c, hemiInt: 1.25,
    exposure: 1.2, envInt: 0.95, wallTex: 'concrete', wallColor: 0xe6e2d8, trimColor: 0x9a948a,
    floorTex: 'grass', floorTile: 12, floorColor: 0xfffbe0, floorRough: 1, floorEnv: 0.4, floorNormal: 0.8, dirtColor: 0x5b5038,
    ground: { cover: -0.5, vary: 1.15, wall: 1.05, wear: 0.75, decals: 'soft', litter: { stone: [0x8f8a7c, 0.06, 0.5], tuft: [0x7f9a4a, 0.62, 0.95], leaf: [0x9a8a4a, 0.1, 0.3] } },
    farColor: 0x7d9aa8, skylineColor: 0x8b9aa6, foliageColor: 0x5a8a3a, crateColor: 0xe6d6b8,
    bloom: 0.3, ao: 0.5, aoScale: 1.0, aoRadius: 0.55, vignette: 0.22, saturation: 1.08, contrast: 1.05,
    shadowTint: 0xdbe8ff, highlightTint: 0xfff6e2, lift: 0.008
  },
  build: buildLake
};

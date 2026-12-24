// Maps that players build: a grid of 2 m squares with one piece on each, written as a short line of text.
// The id of a map is worked out from what is in it, so a code always leads to exactly the map that was shared.
import { MAPS } from './maps.js';
import { MAP_INFO, MAP_NAMES } from './mapinfo.js';
import { basics } from './surfaces.js';
import { skyline } from './structures.js';
import { CONT_L } from './mapkit.js';
import * as P from './props.js';

export const SIZES = [{ name: 'Small', c: 16, r: 24, max: 4 }, { name: 'Medium', c: 22, r: 34, max: 6 }, { name: 'Large', c: 28, r: 42, max: 8 }];
export const LOOKS = [
  { name: 'Harbour', from: 'dock', ground: '#5f6468', tree: 'pine', city: true }, { name: 'Forest', from: 'railyard', ground: '#5c5f42', tree: 'pine' }, { name: 'Desert', from: 'oldtown', ground: '#a48a62', tree: 'palm' },
  { name: 'Snow', from: 'whiteout', ground: '#a9b4be', tree: 'pine' }, { name: 'Beach', from: 'resort', ground: '#c0a877', tree: 'palm' }, { name: 'City', from: 'city', ground: '#55585c', tree: 'oak', city: true }
];
export const PIECES = {
  w: { name: 'Wall' }, n: { name: 'Window' }, d: { name: 'Doorway' }, b: { name: 'Barrier' }, s: { name: 'Sandbags' }, c: { name: 'Crate' }, C: { name: 'Crate stack' }, k: { name: 'Container' },
  p: { name: 'Platform' }, P: { name: 'Tall platform' }, r: { name: 'Ramp' }, t: { name: 'Tree' }, g: { name: 'Bushes' }, x: { name: 'Red barrel' }, i: { name: 'Lamp' }
};
export const BASE = 3, MAX_MAPS = 24; // rows at each end kept free for the teams
const WALLS = 'wnd', COLORS = [0x8a3324, 0x2d4f7c, 0x3d6b3a, 0xb5651d, 0x6f7378, 0x2f6f6f], LOW = 1.4, TALL = 2.8;

// ---------------------------------------------------------------- text form
export const cleanName = (s) => String(s || '').replace(/[^A-Za-z0-9 !?'-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 18) || 'My map';
export const blank = (size = 1, look = 0) => ({ size, look, cells: new Array(SIZES[size].c * SIZES[size].r).fill('.') });
export function encode(m) { return `1${m.look}${m.size}` + m.cells.join('').replace(/(.)\1+/g, (s, ch) => s.length + ch); }
// null for anything that is not a proper map
export function decode(text) {
  const t = /^1([0-5])([0-2])((?:\d{0,4}[.A-Za-z])+)$/.exec(String(text || '').slice(0, 3000)); if (!t) return null; const m = { look: +t[1], size: +t[2], cells: [] }, S = SIZES[m.size], n = S.c * S.r;
  for (const [, k, ch] of t[3].matchAll(/(\d*)([.A-Za-z])/g)) { if (ch !== '.' && !PIECES[ch]) return null; const len = k ? +k : 1; if (m.cells.length + len > n) return null; for (let i = 0; i < len; i++) m.cells.push(ch); }
  if (m.cells.length !== n) return null; for (let i = 0; i < n; i++) if (isBase(m, (i / S.c) | 0)) m.cells[i] = '.'; return m;
}
export const isBase = (m, r) => r < BASE || r >= SIZES[m.size].r - BASE;
const ABC = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export function codeOf(name, data) { let a = 0x811c9dc5, b = 5381; for (const ch of name + '|' + data) { const c = ch.charCodeAt(0); a = Math.imul(a ^ c, 0x01000193) >>> 0; b = (Math.imul(b, 33) + c) >>> 0; } let s = ''; for (let i = 0; i < 7; i++) { const v = i < 4 ? a : b; s += ABC[Math.floor(v / ABC.length ** (i % 4)) % ABC.length]; } return s; }
export const idOf = (e) => 'u-' + codeOf(e.n, e.d);
export const isCustom = (id) => /^u-[2-9A-Z]{7}$/.test(id || '');

// ---------------------------------------------------------------- checks
// Which squares you can get to from the bottom base, and whether that includes the other one.
export function check(m) {
  const S = SIZES[m.size], at = (c, r) => (c < 0 || r < 0 || c >= S.c || r >= S.r ? '#' : m.cells[r * S.c + c]), seen = new Set(), todo = [];
  const shut = (a, b) => 'wCkt#'.includes(b) || (a === 'P' && !'Ppr'.includes(b)) || (b === 'P' && !'Ppr'.includes(a));
  for (let c = 0; c < S.c; c++) { const i = (S.r - 1) * S.c + c; seen.add(i); todo.push(i); }
  while (todo.length) { const i = todo.pop(), c = i % S.c, r = (i / S.c) | 0; for (const [x, z] of [[c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]]) { const k = z * S.c + x, b = at(x, z); if (b === '#' || seen.has(k) || shut(m.cells[i], b)) continue; seen.add(k); todo.push(k); } }
  return { open: seen.has(0), seen };
}

// ---------------------------------------------------------------- building
const ways = [[0, -1], [0, 1], [-1, 0], [1, 0]];
// splits everything of one kind into straight strips, the longer direction first
function strips(at, S, kinds, longest = 99) {
  const done = new Set(), out = [], run = (c, r, dc, dr) => { let n = 0; while (kinds.includes(at(c + dc * n, r + dr * n)) && !done.has((r + dr * n) * S.c + c + dc * n)) n++; return n; };
  for (let r = 0; r < S.r; r++) for (let c = 0; c < S.c; c++) { if (done.has(r * S.c + c) || !kinds.includes(at(c, r))) continue; const h = run(c, r, 1, 0), v = run(c, r, 0, 1), ax = h >= v, n = Math.min(longest, ax ? h : v); for (let i = 0; i < n; i++) done.add((ax ? r : r + i) * S.c + (ax ? c + i : c)); out.push({ c, r, n, ax }); }
  return out;
}
export function build(k, m) {
  const S = SIZES[m.size], W = S.c, D = S.r, L = LOOKS[m.look], at = (c, r) => (c < 0 || r < 0 || c >= S.c || r >= S.r ? '#' : m.cells[r * S.c + c]), X = (c) => c * 2 - W, Z = (r) => r * 2 - D, wall = (c, r) => WALLS.includes(at(c, r)), H = 3.4;
  basics(k); k.perimeter(6, 'wall');
  // walls: every straight line of them becomes one wall with its doors and windows cut out
  const line = (c, r, n, ax) => {
    const cut = (i, dir) => { const x = ax ? c + i : c, z = ax ? r : r + i, corner = at(x, z) === 'w' && (ax ? wall(x, z - 1) || wall(x, z + 1) : wall(x - 1, z) || wall(x + 1, z)); return (ax ? X(c) : Z(r)) + i * 2 + 1 + dir * (corner ? 0.15 : 1); };
    const a0 = cut(0, -1), a1 = cut(n - 1, 1), q = (ax ? Z(r) : X(c)) + 1, gaps = []; for (let i = 0; i < n; i++) { const ch = at(ax ? c + i : c, ax ? r : r + i); if (ch !== 'w') gaps.push({ at: (ax ? X(c) : Z(r)) + i * 2 + 1 - a0, w: ch === 'd' ? 1.96 : 1.6, type: ch === 'd' ? 'door' : 'window' }); }
    k.wall(ax ? a0 : q, ax ? q : a0, ax ? a1 : q, ax ? q : a1, { h: H, gaps, lintel: 2.5 }); const o = ax ? 0 : 0.004; k.decoBox(ax ? a1 - a0 + 0.1 : 0.42, 0.14 + o, ax ? 0.42 : a1 - a0 + 0.1, ax ? (a0 + a1) / 2 : q, H + 0.05, ax ? q : (a0 + a1) / 2, 'trim');
  };
  for (let r = 0; r < S.r; r++) for (let c = 0; c < S.c; c++) {
    if (wall(c, r)) { if (!wall(c - 1, r)) { let n = 1; while (wall(c + n, r)) n++; if (n > 1) line(c, r, n, true); } if (!wall(c, r - 1)) { let n = 1; while (wall(c, r + n)) n++; if (n > 1) line(c, r, n, false); } if (!ways.some(([x, z]) => wall(c + x, r + z))) { if (at(c, r) === 'w') { k.solid(X(c) + 0.3, 0, Z(r) + 0.3, X(c) + 1.7, H, Z(r) + 1.7, 'wall', 'pillar'); k.decoBox(1.6, 0.14, 1.6, X(c) + 1, H + 0.05, Z(r) + 1, 'trim'); } else line(c, r, 1, true); } }
    const x = X(c) + 1, z = Z(r) + 1, one = Math.abs(Math.sin(c * 12.9 + r * 78.2) * 43758.5) % 1;
    switch (at(c, r)) {
      case 'c': k.crate(x, z, 1.4); break;
      case 'C': k.crate(x, z, 1.5); k.crate(x + one * 0.3 - 0.15, z, 1.1, 1.5); break;
      case 't': if (L.tree === 'oak') P.oak(k, x, z, 0.9); else k.tree(x, z, L.tree, 0.95 + one * 0.25); break;
      case 'g': P.bush(k, x - 0.45, z - 0.3, 1.25); P.bush(k, x + 0.45, z + 0.35, 1.35); break;
      case 'x': k.barrel(x, z); break;
      case 'i': k.lampPost(x, z); break;
      default:
    }
  }
  for (const [ch, sand] of [['b', false], ['s', true]]) for (const s of strips(at, S, ch)) k.barrier(X(s.c) + (s.ax ? s.n : 1), Z(s.r) + (s.ax ? 1 : s.n), s.ax, s.n * 2 - 0.1, 1.1, sand ? 0.8 : 0.6, sand ? 'sand' : 'concrete');
  strips(at, S, 'k', 4).forEach((s, i) => k.container(X(s.c) + (s.ax ? s.n : 1), 0, Z(s.r) + (s.ax ? 1 : s.n), s.ax, COLORS[(s.c * 7 + s.r * 3 + i) % COLORS.length], (s.n * 2 - 0.06) / CONT_L, s.n === 1 ? 0.8 : 1));
  // platforms: the biggest rectangles that fit
  const used = new Set(); for (let r = 0; r < S.r; r++) for (let c = 0; c < S.c; c++) {
    const ch = at(c, r); if ((ch !== 'p' && ch !== 'P') || used.has(r * S.c + c)) continue; const ok = (x, z) => at(x, z) === ch && !used.has(z * S.c + x); let w = 1, d = 1; while (ok(c + w, r)) w++; while (Array.from({ length: w }, (_, i) => ok(c + i, r + d)).every(Boolean)) d++;
    for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) used.add((r + z) * S.c + c + x); const h = ch === 'p' ? LOW : TALL; k.solid(X(c), 0, Z(r), X(c + w), h, Z(r + d), 'concrete', 'platform');
    k.decoBox(w * 2 + 0.06, 0.16, d * 2 + 0.06, X(c) + w, h - 0.14, Z(r) + d, 'trim');
  }
  // ramps climb to the platform they lead to; one that leads nowhere is a small jump
  const gone = new Set(), box = (c, r, n, ax) => [X(c), X(ax ? c + n : c + 1), Z(r), Z(ax ? r + 1 : r + n)];
  for (const tall of [true, false]) for (let r = 0; r < S.r; r++) for (let c = 0; c < S.c; c++) for (const [dc, dr] of ways) {
    if (at(c, r) !== 'r' || gone.has(r * S.c + c) || at(c + dc, r + dr) !== (tall ? 'P' : 'p')) continue; let n = 0; while (at(c - dc * n, r - dr * n) === 'r' && !gone.has((r - dr * n) * S.c + c - dc * n) && n < (tall ? 4 : 3)) { gone.add((r - dr * n) * S.c + c - dc * n); n++; }
    const h = tall ? TALL : LOW, up = dc + dr > 0; k.ramp(...box(up ? c - dc * (n - 1) : c, up ? r - dr * (n - 1) : r, n, !!dc), dc ? 'x' : 'z', up ? 0 : h, up ? h : 0);
  }
  for (let r = 0; r < S.r; r++) for (let c = 0; c < S.c; c++) if (at(c, r) === 'r' && !gone.has(r * S.c + c)) k.ramp(...box(c, r, 1, true), 'z', r < S.r / 2 ? 0 : 0.8, r < S.r / 2 ? 0.8 : 0);
  // outside the fence
  if (L.city) skyline(k, 20, W + 34, D + 40, 12, 46, { seed: 5 + m.look }); else for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2, q = 1.14 + ((i * 7) % 5) * 0.07; k.tree(Math.cos(a) * (W + 9) * q, Math.sin(a) * (D + 8) * q, L.tree, 1.3 + (i % 3) * 0.2, false); }
  // where people start, and where they come back
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const x = (i / 5 - 0.5) * (W * 2 - 6); k.spawn(x, s * (D - 1.8)); k.spawn(x * 0.86, s * (D - 4.2)); }
  const { seen } = check(m); for (let r = BASE; r < S.r - BASE; r++) for (let c = 1; c < S.c - 1; c++) if ((c * 2 + r * 5) % 11 === 0 && at(c, r) === '.' && seen.has(r * S.c + c)) k.spawn(X(c) + 1, Z(r) + 1);
}

// ---------------------------------------------------------------- the list of maps you have
const put = (o, id, v) => Object.defineProperty(o, id, { value: v, enumerable: false, configurable: true, writable: true }); // not one of the game's own maps, so lists of those skip it
// makes a map playable and gives back its id
export function register(e) {
  const n = cleanName(e && e.n), m = decode(e && e.d); if (!m) return ''; const d = encode(m), id = idOf({ n, d }); if (MAPS[id]) return id; const S = SIZES[m.size], from = MAPS[LOOKS[m.look].from];
  put(MAPS, id, { id, name: n, desc: 'Made by a player', halfW: S.c, halfD: S.r, theme: { ...from.theme }, pic: `maps/${LOOKS[m.look].from}.jpg`, own: { n, d }, build: (k) => build(k, m) }); put(MAP_INFO, id, { name: n, max: S.max }); put(MAP_NAMES, id, n); return id;
}
export const myMaps = (d) => (Array.isArray(d.maps) ? d.maps : []);
export function registerAll(d) { d.maps = myMaps(d).filter((e) => register(e)).slice(0, MAX_MAPS); }
export const mergeMaps = (a, b) => { const l = [], had = new Set(); for (const e of [...myMaps(a), ...myMaps(b)]) { const id = register(e); if (id && !had.has(id)) { had.add(id); l.push(e); } } return { maps: l.slice(0, MAX_MAPS) }; };
export const mapPic = (id) => (MAPS[id] && MAPS[id].pic) || `maps/${id}.jpg`;
// what a room needs to know about a player-made map
export const packed = (id) => (MAPS[id] && MAPS[id].own ? MAPS[id].own.n + '~' + MAPS[id].own.d : '');
export function unpack(s) { const i = String(s || '').indexOf('~'); return i > 0 ? register({ n: s.slice(0, i), d: s.slice(i + 1) }) : ''; }

// ---------------------------------------------------------------- sharing
const OFF = 'Can\'t connect right now. Try again in a moment.';
export async function share(acc, e) {
  if (!acc || !acc.cloudAvailable) return { error: OFF }; const code = codeOf(e.n, e.d), ref = acc.db.doc('names/map:' + code.toLowerCase());
  try { if (!(await ref.get()).exists) await ref.set({ uid: acc.uid, map: 1, n: e.n, d: e.d, by: acc.name || '', at: Date.now() }); return { code }; } catch (x) { return { error: OFF }; }
}
export async function fetchMap(acc, raw) {
  const code = String(raw || '').toUpperCase().replace(/[^2-9A-Z]/g, ''); if (code.length !== 7) return { error: 'A map code has 7 letters and numbers.' }; if (!acc || !acc.cloudAvailable) return { error: OFF };
  try { const s = await acc.db.doc('names/map:' + code.toLowerCase()).get(), d = s.exists && s.data(); if (!d || !d.map) return { error: 'There is no map with that code.' }; const m = decode(d.d), e = { n: cleanName(d.n), d: m && encode(m), by: String(d.by || '').replace(/[^A-Za-z0-9_]/g, '').slice(0, 14) }; return m && codeOf(e.n, e.d) === code ? { map: e } : { error: 'That map is broken.' }; } catch (x) { return { error: OFF }; }
}

// What a bullet can hit on a prop. Walking around needs one simple box per prop, but a shot
// under a table or over a car bonnet has to go through. So when a map is built, every prop box
// gets a list of smaller boxes cut from the pieces that are really drawn there.
import * as THREE from 'three';

const WHOLE = new Set(['crateSpot', 'wall', 'roof', 'platform', 'perimeter', 'edge', 'floor', 'container', 'railing', 'barrel']);
const SOFT = /^(leaves|foliage|puddle|water|sea|line|glow|txt|cobweb)/; // bullets fly through these
const OUT = 0.12, CELL = 4;
const out = (b) => (b.type === 'tank' ? 0.8 : OUT); // round tanks bulge well past the box you bump into

// cuts a polygon at one side of a plane across axis a
function cut(poly, a, at, keep) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length], dp = (p[a] - at) * keep, dq = (q[a] - at) * keep;
    if (dp >= 0) out.push(p);
    if (dp >= 0 !== dq >= 0) { const t = dp / (dp - dq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t]); }
  }
  return out;
}

// a drawn piece as one or more boxes: slanted and round pieces are sliced so the boxes stay close to the surface
function slices(g, b) {
  const p = g.attributes.position, idx = g.index, n = idx ? idx.count : p.count, e = 0.004; let square = p.count === 24;
  for (let i = 0; square && i < p.count; i++) for (let a = 0; a < 3; a++) { const v = p.getComponent(i, a); if (v > b.min.getComponent(a) + e && v < b.max.getComponent(a) - e) { square = false; break; } }
  if (square) return [b];
  const h = b.max.y - b.min.y, w = b.max.x - b.min.x, d = b.max.z - b.min.z, l = w > d ? 0 : 2, s = 2 - l, L = Math.max(w, d), S = Math.min(w, d);
  const ny = Math.max(1, Math.min(8, Math.round(h / 0.14))), nl = Math.max(1, Math.min(10, Math.round(L / 0.45))), ns = S > 1.2 ? Math.min(8, Math.round(S / 0.5)) : 1, sy = h / ny, sl = L / nl, ss = S / ns, y0 = b.min.y, l0 = l ? b.min.z : b.min.x, s0 = l ? b.min.x : b.min.z;
  if (ny * nl * ns === 1) return [b];
  const cells = Array.from({ length: ny * nl * ns }, () => new THREE.Box3()), v = new THREE.Vector3(), clampI = (x, m) => Math.max(0, Math.min(m - 1, x));
  for (let i = 0; i < n; i += 3) {
    const tri = [0, 1, 2].map((k) => { const j = idx ? idx.getX(i + k) : i + k; return [p.getX(j), p.getY(j), p.getZ(j)]; });
    const lo = Math.min(tri[0][1], tri[1][1], tri[2][1]), hi = Math.max(tri[0][1], tri[1][1], tri[2][1]), la = Math.min(tri[0][l], tri[1][l], tri[2][l]), lb = Math.max(tri[0][l], tri[1][l], tri[2][l]);
    for (let r = clampI(Math.floor((lo - y0) / sy), ny), r1 = clampI(Math.floor((hi - y0) / sy), ny); r <= r1; r++) {
      let row = tri; if (lo < y0 + r * sy) row = cut(row, 1, y0 + r * sy, 1); if (hi > y0 + (r + 1) * sy) row = cut(row, 1, y0 + (r + 1) * sy, -1); if (!row.length) continue;
      for (let c = clampI(Math.floor((la - l0) / sl), nl), c1 = clampI(Math.floor((lb - l0) / sl), nl); c <= c1; c++) {
        let bit = row; if (la < l0 + c * sl) bit = cut(bit, l, l0 + c * sl, 1); if (lb > l0 + (c + 1) * sl) bit = cut(bit, l, l0 + (c + 1) * sl, -1);
        if (!bit.length) continue; let sa = Infinity, sb = -Infinity; for (const q of bit) { sa = Math.min(sa, q[s]); sb = Math.max(sb, q[s]); }
        for (let m = clampI(Math.floor((sa - s0) / ss), ns), m1 = clampI(Math.floor((sb - s0) / ss), ns); m <= m1; m++) {
          let end = bit; if (sa < s0 + m * ss) end = cut(end, s, s0 + m * ss, 1); if (sb > s0 + (m + 1) * ss) end = cut(end, s, s0 + (m + 1) * ss, -1);
          for (const q of end) cells[(r * nl + c) * ns + m].expandByPoint(v.set(q[0], q[1], q[2]));
        }
      }
    }
  }
  return cells.filter((c) => !c.isEmpty());
}

// lists: maps of material key -> geometries, already in their place in the world
export function shapeProps(physics, lists) {
  const props = physics.boxes.filter((b) => !WHOLE.has(b.type) && !b.pass && !b.dynamic && b.crate === undefined && b.max.x - b.min.x < 16 && b.max.z - b.min.z < 16);
  if (!props.length) return;
  const cells = new Map(), key = (i, j) => (i + 4096) * 8192 + j + 4096;
  for (const b of props) { b._bits = []; for (let i = Math.floor((b.min.x - out(b)) / CELL); i <= Math.floor((b.max.x + out(b)) / CELL); i++) for (let j = Math.floor((b.min.z - out(b)) / CELL); j <= Math.floor((b.max.z + out(b)) / CELL); j++) { const k = key(i, j); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(b); } }
  const box = new THREE.Box3(), touch = (a, b) => a.max.x > b.min.x - out(b) && a.min.x < b.max.x + out(b) && a.max.z > b.min.z - out(b) && a.min.z < b.max.z + out(b) && a.max.y > b.min.y + 0.03 && a.min.y < b.max.y + OUT;
  for (const list of lists) for (const [mat, geos] of list) {
    if (SOFT.test(mat)) continue;
    for (const g of geos) {
      box.setFromBufferAttribute(g.attributes.position); if (box.max.y < 0.05 || box.max.x - box.min.x > 30 || box.max.z - box.min.z > 30) continue;
      const hit = new Set(); for (let i = Math.floor(box.min.x / CELL); i <= Math.floor(box.max.x / CELL); i++) for (let j = Math.floor(box.min.z / CELL); j <= Math.floor(box.max.z / CELL); j++) for (const b of cells.get(key(i, j)) || []) if (touch(box, b)) hit.add(b);
      if (!hit.size) continue; const bits = slices(g, box.clone()); for (const b of hit) for (const q of bits) if (touch(q, b)) b._bits.push(q);
    }
  }
  for (const b of props) {
    const parts = [], all = new THREE.Box3();
    for (const q of b._bits) {
      const c = { min: new THREE.Vector3(Math.max(q.min.x, b.min.x - out(b)), Math.max(q.min.y, b.min.y), Math.max(q.min.z, b.min.z - out(b))), max: new THREE.Vector3(Math.min(q.max.x, b.max.x + out(b)), Math.min(q.max.y, b.max.y + OUT), Math.min(q.max.z, b.max.z + out(b))) };
      const s = [c.max.x - c.min.x, c.max.y - c.min.y, c.max.z - c.min.z].sort((x, y) => x - y); if (s[1] < 0.03 || s[2] < 0.06) continue; parts.push(c); all.expandByPoint(c.min); all.expandByPoint(c.max);
    }
    delete b._bits; if (!parts.length) continue;
    // something else draws this prop (a machine, a crate that moves): keep the plain box
    const side = (a, k) => (Math.min(all.max[a], b.max[a]) - Math.max(all.min[a], b.min[a])) / (b.max[a] - b.min[a]) >= k; if (!side('x', 0.6) || !side('z', 0.6) || !side('y', 0.5)) continue;
    const inside = (a, o) => a.min.x >= o.min.x && a.min.y >= o.min.y && a.min.z >= o.min.z && a.max.x <= o.max.x && a.max.y <= o.max.y && a.max.z <= o.max.z;
    const vol = (o) => (o.max.x - o.min.x) * (o.max.y - o.min.y) * (o.max.z - o.min.z); parts.sort((x, y) => vol(y) - vol(x));
    const kept = []; for (const q of parts) if (!kept.some((o) => inside(q, o))) kept.push(q);
    b.parts = kept; b.hull = { min: all.min.clone(), max: all.max.clone() };
  }
}

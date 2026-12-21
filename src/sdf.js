// Smooth organic shapes from distance functions: blended limbs, hands and cloth
// are described as solids and turned into meshes with surface nets.
import * as THREE from 'three';

export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a + (b - a) * t;
// smooth union, subtraction and intersection
export function smin(a, b, k) { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; }
export const smax = (a, b, k) => -smin(-a, -b, k);

// tapered capsule from a to b, optionally flattened: s scales the cross-section along `flat`
export function limb(ax, ay, az, bx, by, bz, r0, r1) {
  const dx = bx - ax, dy = by - ay, dz = bz - az, l2 = dx * dx + dy * dy + dz * dz;
  return (x, y, z) => {
    const px = x - ax, py = y - ay, pz = z - az, t = clamp((px * dx + py * dy + pz * dz) / l2);
    const qx = px - dx * t, qy = py - dy * t, qz = pz - dz * t;
    return Math.sqrt(qx * qx + qy * qy + qz * qz) - (r0 + (r1 - r0) * t);
  };
}
export function ellipsoid(cx, cy, cz, rx, ry, rz) {
  return (x, y, z) => {
    const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz;
    const k0 = Math.sqrt(a * a + b * b + c * c), k1 = Math.sqrt((a * a) / (rx * rx) + (b * b) / (ry * ry) + (c * c) / (rz * rz));
    return k1 < 1e-9 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
  };
}
export function rbox(cx, cy, cz, hx, hy, hz, r, rot) {
  let inv = null;
  if (rot) inv = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)).invert().elements;
  return (x, y, z) => {
    let px = x - cx, py = y - cy, pz = z - cz;
    if (inv) { const a = px, b = py, c = pz; px = inv[0] * a + inv[4] * b + inv[8] * c; py = inv[1] * a + inv[5] * b + inv[9] * c; pz = inv[2] * a + inv[6] * b + inv[10] * c; }
    const qx = Math.abs(px) - hx + r, qy = Math.abs(py) - hy + r, qz = Math.abs(pz) - hz + r;
    const ox = Math.max(qx, 0), oy = Math.max(qy, 0), oz = Math.max(qz, 0);
    return Math.sqrt(ox * ox + oy * oy + oz * oz) + Math.min(Math.max(qx, qy, qz), 0) - r;
  };
}

// Surface nets over the box [x0,y0,z0,x1,y1,z1] with cell size h. Returns flat arrays.
export function polygonize(fn, b, h) {
  const nx = Math.ceil((b[3] - b[0]) / h) + 1, ny = Math.ceil((b[4] - b[1]) / h) + 1, nz = Math.ceil((b[5] - b[2]) / h) + 1;
  const V = new Float32Array(nx * ny * nz), sy = nx, sz = nx * ny;
  // blocks far from the surface are filled without being sampled
  for (let k = 0; k < nz; k += 4) for (let j = 0; j < ny; j += 4) for (let i = 0; i < nx; i += 4) {
    const d = fn(b[0] + (i + 1.5) * h, b[1] + (j + 1.5) * h, b[2] + (k + 1.5) * h), far = Math.abs(d) > h * 6;
    for (let c = k; c < Math.min(nz, k + 4); c++) for (let e = j; e < Math.min(ny, j + 4); e++) for (let a = i; a < Math.min(nx, i + 4); a++)
      V[a + e * sy + c * sz] = far ? d : fn(b[0] + a * h, b[1] + e * h, b[2] + c * h);
  }
  const id = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const O = [0, 1, sy, sy + 1, sz, sz + 1, sz + sy, sz + sy + 1], v = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const o = i + j * sy + k * sz;
    let m = 0;
    for (let q = 0; q < 8; q++) { v[q] = V[o + O[q]]; if (v[q] < 0) m |= 1 << q; }
    if (m === 0 || m === 255) continue;
    let x = 0, y = 0, z = 0, n = 0;
    for (const [p, q] of E) {
      if ((v[p] < 0) === (v[q] < 0)) continue;
      const t = v[p] / (v[p] - v[q]);
      x += (p & 1) + ((q & 1) - (p & 1)) * t; y += ((p >> 1) & 1) + (((q >> 1) & 1) - ((p >> 1) & 1)) * t; z += (p >> 2) + ((q >> 2) - (p >> 2)) * t; n++;
    }
    id[o] = pos.length / 3;
    pos.push(b[0] + (i + x / n) * h, b[1] + (j + y / n) * h, b[2] + (k + z / n) * h);
  }
  const quad = (p, q, r, s, flip) => { if (p < 0 || q < 0 || r < 0 || s < 0) return; if (flip) idx.push(p, r, q, q, r, s); else idx.push(p, q, r, q, s, r); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = i + j * sy + k * sz, a = V[o] < 0;
    if (a !== V[o + 1] < 0) quad(id[o - sy - sz], id[o - sz], id[o - sy], id[o], !a);
    if (a !== V[o + sy] < 0) quad(id[o - 1 - sz], id[o - 1], id[o - sz], id[o], !a);
    if (a !== V[o + sz] < 0) quad(id[o - 1 - sy], id[o - sy], id[o - 1], id[o], !a);
  }
  const P = new Float32Array(pos), N = new Float32Array(pos.length), g = [0, 0, 0], e = h * 0.45;
  const grad = (x, y, z) => { g[0] = fn(x + e, y, z) - fn(x - e, y, z); g[1] = fn(x, y + e, z) - fn(x, y - e, z); g[2] = fn(x, y, z + e) - fn(x, y, z - e); const l = Math.hypot(g[0], g[1], g[2]) || 1; g[0] /= l; g[1] /= l; g[2] /= l; };
  const P0 = P.slice(), area = (Q, t, o) => {
    const a = idx[t] * 3, q = idx[t + 1] * 3, c = idx[t + 2] * 3, ux = Q[q] - Q[a], uy = Q[q + 1] - Q[a + 1], uz = Q[q + 2] - Q[a + 2], vx = Q[c] - Q[a], vy = Q[c + 1] - Q[a + 1], vz = Q[c + 2] - Q[a + 2];
    o[0] = uy * vz - uz * vy; o[1] = uz * vx - ux * vz; o[2] = ux * vy - uy * vx;
  };
  for (let i = 0; i < P.length; i += 3) {
    grad(P[i], P[i + 1], P[i + 2]);
    const d = clamp(fn(P[i], P[i + 1], P[i + 2]), -h * 0.5, h * 0.5);
    P[i] -= g[0] * d; P[i + 1] -= g[1] * d; P[i + 2] -= g[2] * d;
  }
  // in sharp creases moving onto the surface can fold a triangle over; put those points back
  const n0 = [0, 0, 0], n1 = [0, 0, 0];
  for (let pass = 0; pass < 3; pass++) for (let t = 0; t < idx.length; t += 3) {
    area(P0, t, n0); area(P, t, n1);
    if (n0[0] * n1[0] + n0[1] * n1[1] + n0[2] * n1[2] < 0.25 * Math.hypot(...n0) * Math.hypot(...n1)) for (let k = 0; k < 3; k++) { const i = idx[t + k] * 3; P[i] = P0[i]; P[i + 1] = P0[i + 1]; P[i + 2] = P0[i + 2]; }
  }
  for (let i = 0; i < P.length; i += 3) { grad(P[i], P[i + 1], P[i + 2]); N[i] = g[0]; N[i + 1] = g[1]; N[i + 2] = g[2]; }
  // make sure triangles face outwards
  let face = 0;
  for (let t = 0; t < idx.length; t += Math.max(3, 3 * ((idx.length / 900) | 0))) {
    const a = idx[t] * 3, q = idx[t + 1] * 3, c = idx[t + 2] * 3, ux = P[q] - P[a], uy = P[q + 1] - P[a + 1], uz = P[q + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    face += Math.sign((uy * vz - uz * vy) * N[a] + (uz * vx - ux * vz) * N[a + 1] + (ux * vy - uy * vx) * N[a + 2]);
  }
  if (face < 0) for (let t = 0; t < idx.length; t += 3) { const q = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = q; }
  return { pos: P, nor: N, idx };
}

// Builds an indexed geometry with flat-projected texture coordinates (one projection per
// triangle, picked from its facing). vert(i, x, y, z, nx, ny, nz) returns
// { c: [r, g, b], b: [bone, ...], w: [weight, ...], m: material index }.
export function toGeometry(mesh, tile, vert, materials = 1) {
  const { pos, nor, idx } = mesh, n = pos.length / 3, info = new Array(n);
  for (let i = 0; i < n; i++) info[i] = vert(i, pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]);
  const map = new Map(), P = [], N = [], U = [], C = [], B = [], W = [], groups = Array.from({ length: materials }, () => []);
  for (let t = 0; t < idx.length; t += 3) {
    const T = [idx[t], idx[t + 1], idx[t + 2]];
    let nx = 0, ny = 0, nz = 0;
    for (const i of T) { nx += nor[i * 3]; ny += nor[i * 3 + 1]; nz += nor[i * 3 + 2]; }
    nx = Math.abs(nx); ny = Math.abs(ny) * 0.8; nz = Math.abs(nz);
    const ax = nx > ny && nx > nz ? 0 : ny > nz ? 1 : 2;
    const ms = T.map((i) => info[i].m || 0), mat = ms[0] === ms[1] || ms[0] === ms[2] ? ms[0] : ms[1];
    for (const i of T) {
      // a corner that belongs to the neighbouring material borrows this triangle's own colour
      const own = (info[i].m || 0) === mat ? info[i] : info[T.find((q) => (info[q].m || 0) === mat)];
      const key = (i * 3 + ax) * 8 + mat;
      let k = map.get(key);
      if (k === undefined) {
        k = P.length / 3; map.set(key, k);
        const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], f = info[i];
        P.push(x, y, z); N.push(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]);
        if (ax === 0) U.push(z / tile, y / tile); else if (ax === 1) U.push(x / tile, z / tile); else U.push(x / tile, y / tile);
        C.push(...own.c);
        for (let q = 0; q < 4; q++) { B.push(f.b?.[q] || 0); W.push(f.w?.[q] || 0); }
      }
      groups[mat].push(k);
    }
  }
  const g = new THREE.BufferGeometry(), all = [].concat(...groups);
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(B, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(W, 4));
  g.setIndex(all);
  if (materials > 1) { let s = 0; groups.forEach((l, i) => { if (l.length) g.addGroup(s, l.length, i); s += l.length; }); }
  return g;
}

// Occlusion estimate: how closed-in the surface is, from the distance a little way out.
export function occlusion(fn, x, y, z, nx, ny, nz, r) {
  const a = clamp(fn(x + nx * r, y + ny * r, z + nz * r) / r), b = clamp(fn(x + nx * r * 0.4, y + ny * r * 0.4, z + nz * r * 0.4) / (r * 0.4));
  return a * 0.6 + b * 0.4;
}

// Two-bone reach: writes the elbow position. Returns the shoulder pulled in if the target is out of reach.
const _d = new THREE.Vector3(), _p = new THREE.Vector3();
export function solveElbow(shoulder, wrist, l1, l2, pole, elbow, stretch = true) {
  _d.subVectors(wrist, shoulder);
  let len = _d.length();
  const max = (l1 + l2) * 0.985, min = Math.abs(l1 - l2) + 0.06;
  if (len > max) { if (stretch) shoulder.copy(wrist).addScaledVector(_d, -max / len); else wrist.copy(shoulder).addScaledVector(_d, max / len); }
  else if (len < min) { _d.setLength(min); if (stretch) shoulder.copy(wrist).sub(_d); }
  _d.subVectors(wrist, shoulder); len = _d.length(); _d.divideScalar(len);
  const a = (l1 * l1 - l2 * l2 + len * len) / (2 * len), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  _p.copy(pole).addScaledVector(_d, -pole.dot(_d)).normalize();
  return elbow.copy(shoulder).addScaledVector(_d, a).addScaledVector(_p, h);
}

// Orientation whose -Z runs along dir with +Y as close to `up` as possible.
const _m = new THREE.Matrix4(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();
export function aimQuat(dir, up, out = new THREE.Quaternion()) {
  _z.copy(dir).normalize().negate(); _x.crossVectors(up, _z);
  if (_x.lengthSq() < 1e-8) _x.set(1, 0, 0);
  _x.normalize(); _y.crossVectors(_z, _x);
  return out.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
}

// Gun surfaces. Every finish is a small stack of layers worked out per pixel: a
// micro texture (grain, tool marks, moulded pebble, wood pores), handling marks
// shared by the whole gun (oil, scratches, chips, grime), and a voxel copy of the
// gun itself that tells the shader where its edges and corners are. Edges chip to
// bare metal, corners collect dirt and lose light. Nothing here is a photo.
import * as THREE from 'three';

export const SKIN_OPT = { low: false };

// ---------------------------------------------------------------- noise tools
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const wrap = (v, S) => ((v % S) + S) % S;

// smooth tiling noise with px by py cells, added to out with the given strength
function noise(out, S, px, py, amp, seed) {
  const r = rng(seed), L = new Float32Array(px * py); for (let i = 0; i < L.length; i++) L[i] = r() * 2 - 1;
  const x0 = new Int32Array(S), x1 = new Int32Array(S), fx = new Float32Array(S);
  for (let x = 0; x < S; x++) { const u = x * px / S, i = Math.floor(u), f = u - i; x0[x] = i % px; x1[x] = (i + 1) % px; fx[x] = f * f * (3 - 2 * f); }
  for (let y = 0; y < S; y++) {
    const v = y * py / S, j = Math.floor(v), f = v - j, g = f * f * (3 - 2 * f), a = (j % py) * px, b = ((j + 1) % py) * px, o = y * S;
    for (let x = 0; x < S; x++) { const t = fx[x], p = L[a + x0[x]], q = L[b + x0[x]], m = p + (L[a + x1[x]] - p) * t, n = q + (L[b + x1[x]] - q) * t; out[o + x] += (m + (n - m) * g) * amp; }
  }
  return out;
}
function fbm(S, px, py, oct, seed, gain = 0.55) { const o = new Float32Array(S * S); let a = 1; for (let i = 0; i < oct; i++) { if (px << i > S || py << i > S) break; noise(o, S, px << i, py << i, a, seed + i * 17); a *= gain; } return o; }
function grain(S, amp, seed, soft = 0) {
  const r = rng(seed), o = new Float32Array(S * S); for (let i = 0; i < o.length; i++) o[i] = (r() * 2 - 1) * amp;
  if (!soft) return o; const b = new Float32Array(S * S), M = S - 1;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) b[y * S + x] = (o[y * S + x] * 2 + o[y * S + ((x + 1) & M)] + o[y * S + ((x - 1) & M)] + o[((y + 1) & M) * S + x] + o[((y - 1) & M) * S + x]) / 4;
  return b;
}
// distance to the nearest and second nearest of n by n scattered points, in cells
function cells(S, n, seed) {
  const r = rng(seed), P = new Float32Array(n * n * 2); for (let i = 0; i < P.length; i++) P[i] = 0.12 + r() * 0.76;
  const a = new Float32Array(S * S), b = new Float32Array(S * S), k = n / S;
  for (let y = 0; y < S; y++) { const v = y * k, j = Math.floor(v);
    for (let x = 0; x < S; x++) { const u = x * k, i = Math.floor(u); let d1 = 9, d2 = 9;
      for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const c = (((j + q + n) % n) * n + ((i + p + n) % n)) * 2, dx = i + p + P[c] - u, dy = j + q + P[c + 1] - v, d = dx * dx + dy * dy; if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
      a[y * S + x] = Math.sqrt(d1); b[y * S + x] = Math.sqrt(d2); } }
  return [a, b];
}
// a scratch: a tapering line that wraps around the tile
function scratch(out, S, x, y, ang, len, wide, depth, bend = 0) {
  const n = Math.ceil(len * 1.4); let a = ang;
  for (let i = 0; i < n; i++) { const t = i / n, w = Math.sin(Math.PI * Math.min(1, t * 1.15)) , px = Math.round(x), py = Math.round(y);
    for (let q = 0; q < wide; q++) { const o = wrap(py + (Math.abs(Math.cos(a)) > 0.7 ? q : 0), S) * S + wrap(px + (Math.abs(Math.cos(a)) > 0.7 ? 0 : q), S); if (w * depth > Math.abs(out[o])) out[o] = w * depth; }
    x += Math.cos(a) / 1.4; y += Math.sin(a) / 1.4; a += bend / n; }
}
// takes the stair steps out of thin lines
function soften(a, S) { const b = new Float32Array(a.length), M = S - 1; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) b[y * S + x] = a[y * S + x] * 0.44 + (a[y * S + ((x + 1) & M)] + a[y * S + ((x - 1) & M)] + a[((y + 1) & M) * S + x] + a[((y - 1) & M) * S + x]) * 0.2; return b; }
// spreads values out evenly between 0 and 1 (roughly)
function level(a, spread = 0.27) { let m = 0, v = 0; for (const x of a) m += x; m /= a.length; for (const x of a) v += (x - m) ** 2; const k = spread / (Math.sqrt(v / a.length) || 1); for (let i = 0; i < a.length; i++) a[i] = Math.min(1, Math.max(0, 0.5 + (a[i] - m) * k)); return a; }

function pack(S, height, rough, tone, bump) {
  const d = new Uint8Array(S * S * 4), M = S - 1, b = (v) => v <= 0 ? 0 : v >= 1 ? 255 : v * 255 + 0.5 | 0;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x, o = i * 4;
    d[o] = b(0.5 - (height[y * S + ((x + 1) & M)] - height[y * S + ((x - 1) & M)]) * bump); d[o + 1] = b(0.5 - (height[((y + 1) & M) * S + x] - height[((y - 1) & M) * S + x]) * bump);
    d[o + 2] = b(rough[i]); d[o + 3] = b(tone[i]); }
  return data(d, S);
}
function data(d, S) { const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; }

// ---------------------------------------------------------------- micro textures
// red and green: slope, blue: roughness, alpha: how far the tone sits between the
// finish's dark and light colour
const BAKE = {
  // phosphate and hard anodising: a dry crystalline grain
  phos() { const S = 512, h = grain(S, 0.5, 11, 1), m = fbm(S, 24, 24, 4, 12), c = fbm(S, 128, 128, 2, 13), r = new Float32Array(S * S), t = new Float32Array(S * S), g = grain(S, 0.5, 14);
    for (let i = 0; i < h.length; i++) { h[i] = h[i] * 0.55 + c[i] * 0.35 + m[i] * 0.12; r[i] = 0.5 + m[i] * 0.16 + c[i] * 0.12 + g[i] * 0.16; t[i] = 0.5 + m[i] * 0.09 + c[i] * 0.14 + g[i] * 0.32; } return pack(S, h, r, t, 0.6); },
  // machined and polished steel: fine tool lines running with the barrel, a few hairlines
  mach() { const S = 512, h = new Float32Array(S * S), r = new Float32Array(S * S), t = new Float32Array(S * S), a = noise(noise(new Float32Array(S * S), S, 3, 256, 0.6, 21), S, 6, 512, 0.7, 22), b = fbm(S, 5, 40, 3, 23), m = fbm(S, 10, 10, 4, 24), q = rng(25); let l = new Float32Array(S * S);
    for (let i = 0; i < 130; i++) scratch(l, S, q() * S, q() * S, (q() - 0.5) * 0.5, 20 + q() * 150, 1, 0.25 + q() * 0.75, (q() - 0.5) * 0.2); l = soften(l, S);
    for (let i = 0; i < h.length; i++) { h[i] = a[i] * 0.4 - l[i] * 0.9; r[i] = 0.5 + a[i] * 0.13 + b[i] * 0.1 + m[i] * 0.16 + l[i] * 0.12; t[i] = 0.5 + a[i] * 0.08 + b[i] * 0.05 + m[i] * 0.08 + l[i] * 0.25; } return pack(S, h, r, t, 0.45); },
  // moulded polymer: the even pebble of a spark-eroded mould
  poly() { const S = 512, [d, e] = cells(S, 104, 31), m = fbm(S, 12, 12, 3, 32), g = grain(S, 0.5, 33, 1), h = new Float32Array(S * S), r = new Float32Array(S * S), t = new Float32Array(S * S);
    for (let i = 0; i < h.length; i++) { const k = Math.min(1, (e[i] - d[i]) * 1.9), p = k * k * (3 - 2 * k); h[i] = p * 0.95 + g[i] * 0.16; r[i] = 0.62 - p * 0.2 + m[i] * 0.06 + g[i] * 0.12; t[i] = 0.4 + p * 0.22 + m[i] * 0.035 + g[i] * 0.18; } return pack(S, h, r, t, 0.55); },
  // forged and cast parts: shallow lumps under a sprayed coat
  cast() { const S = 512, a = fbm(S, 40, 40, 3, 41), b = fbm(S, 9, 9, 3, 42), g = grain(S, 0.5, 43, 1), h = new Float32Array(S * S), r = new Float32Array(S * S), t = new Float32Array(S * S);
    for (let i = 0; i < h.length; i++) { h[i] = a[i] * 0.95 + g[i] * 0.42 + b[i] * 0.3; r[i] = 0.52 + a[i] * 0.12 + g[i] * 0.16 + b[i] * 0.12; t[i] = 0.48 + a[i] * 0.14 + b[i] * 0.2 + g[i] * 0.2; } return pack(S, h, r, t, 0.55); },
  // checkered rubber: rows of little pyramids with worn tips
  check() { const S = 256, n = 10, h = new Float32Array(S * S), r = new Float32Array(S * S), t = new Float32Array(S * S), g = grain(S, 0.5, 51, 1), m = fbm(S, 5, 5, 3, 52), tri = (v) => Math.abs((v - Math.floor(v)) * 2 - 1);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x, u = (x + y) * n / S, v = (x - y + S) * n / S, k = Math.min(0.72, Math.min(1 - tri(u), 1 - tri(v)) * 1.25 + 0.02) / 0.72; h[i] = k * 5 + g[i] * 0.5; r[i] = 0.72 - k * 0.24 + g[i] * 0.12 + m[i] * 0.08; t[i] = 0.12 + k * 0.5 + m[i] * 0.12 + g[i] * 0.1; } return pack(S, h, r, t, 0.6); },
  // walnut and birch: growth rings pulled along the stock, dark open pores
  wood() { const S = 1024, w = fbm(S, 2, 4, 4, 61), f = noise(noise(noise(new Float32Array(S * S), S, 4, 128, 0.5, 62), S, 8, 256, 0.5, 63), S, 12, 512, 0.45, 66), c = fbm(S, 3, 5, 3, 64), q = rng(65), l = new Float32Array(S * S), h = new Float32Array(S * S), r = new Float32Array(S * S), t = new Float32Array(S * S), k = Math.PI * 2 * 15 / S;
    for (let i = 0; i < 9000; i++) scratch(l, S, q() * S, q() * S, (q() - 0.5) * 0.06, 6 + q() * 30, 1, 0.3 + q() * 0.7);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x, s = 0.5 + 0.5 * Math.sin(y * k + w[i] * 4.6 + f[i] * 0.9), ring = s * s; h[i] = f[i] * 0.3 - l[i] * 1.3 - ring * 0.3; r[i] = 0.46 + f[i] * 0.09 + l[i] * 0.3 + c[i] * 0.1; t[i] = 0.62 - ring * 0.26 + f[i] * 0.2 + c[i] * 0.2 - l[i] * 0.42; } return pack(S, h, r, t, 0.4); },
  // leather and cloth straps
  hide() { const S = 256, [d, e] = cells(S, 26, 71), m = fbm(S, 6, 6, 4, 72), g = grain(S, 0.5, 73, 1), h = new Float32Array(S * S), r = new Float32Array(S * S), t = new Float32Array(S * S);
    for (let i = 0; i < h.length; i++) { const k = Math.min(1, (e[i] - d[i]) * 3); h[i] = k * 1.8 + g[i] * 0.3; r[i] = 0.62 - k * 0.14 + m[i] * 0.12; t[i] = 0.2 + k * 0.36 + m[i] * 0.2 + g[i] * 0.1; } return pack(S, h, r, t, 0.5); },
  weave() { const S = 256, n = 32, h = new Float32Array(S * S), r = new Float32Array(S * S), t = new Float32Array(S * S), g = grain(S, 0.5, 81, 1), m = fbm(S, 5, 5, 3, 82);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x, u = x * n / S, v = y * n / S, o = (Math.floor(u) + Math.floor(v)) & 1, k = Math.sin(Math.PI * ((o ? v : u) % 1)); h[i] = k * 1.6 + g[i] * 0.5; r[i] = 0.7 - k * 0.1; t[i] = 0.2 + k * 0.4 + m[i] * 0.16 + g[i] * 0.2; } return pack(S, h, r, t, 0.55); }
};
export const warpField = (S, seed) => [0, 50].map((k) => { const a = fbm(S, 9, 9, 5, seed + k, 0.62); for (let i = 0; i < a.length; i++) a[i] *= 15; return a; });
const baked = new Map();
export function microTex(kind) { if (!baked.has(kind)) baked.set(kind, (BAKE[kind] || BAKE.phos)()); return baked.get(kind); }

// Marks from being carried. red: oil and finger smears, green: scratches,
// blue: where paint lets go first, alpha: large patches of grime and dust.
let marks = null;
function marksTex() {
  if (marks) return marks;
  const S = 512, d = new Uint8Array(S * S * 4), a = level(fbm(S, 7, 7, 5, 91), 0.24), c = level(fbm(S, 26, 34, 5, 92, 0.72), 0.25), e = level(fbm(S, 4, 4, 5, 93), 0.26), q = rng(94); let l = new Float32Array(S * S);
  for (let i = 0; i < 46; i++) { const x = q() * S, y = q() * S, a0 = q() * 6.28, w = 9 + q() * 13; for (let k = -3; k < 4; k++) for (let s = -1; s < 2; s += 0.045) { const u = s * w * 1.5, v = k * w * 0.26 + s * s * 3, X = Math.round(x + u * Math.cos(a0) - v * Math.sin(a0)), Y = Math.round(y + u * Math.sin(a0) + v * Math.cos(a0)); const o = wrap(Y, S) * S + wrap(X, S); a[o] = Math.min(1, a[o] + 0.16); } }
  for (let i = 0; i < 420; i++) { const long = q() < 0.14; scratch(l, S, q() * S, q() * S, (q() - 0.5) * (q() < 0.65 ? 0.7 : 3.1), long ? 50 + q() * 120 : 6 + q() * 34, 1, 0.15 + q() * q() * 0.85, (q() - 0.5) * 0.5); }
  for (let i = 0; i < 150; i++) { const x = q() * S | 0, y = q() * S | 0; l[y * S + x] = 1; l[y * S + wrap(x + 1, S)] = 0.7; if (q() < 0.4) l[wrap(y + 1, S) * S + x] = 0.8; }
  l = soften(l, S);
  for (let i = 0; i < S * S; i++) { d[i * 4] = a[i] * 255; d[i * 4 + 1] = Math.min(1, l[i] * 1.15) * 255; d[i * 4 + 2] = c[i] * 255; d[i * 4 + 3] = e[i] * 255; }
  return marks = data(d, S);
}

// ---------------------------------------------------------------- voxel copy of the gun
// Fills a grid with how much of each cell is solid, then blurs it two ways. Read back
// at the surface: half full is flat, less is an edge, more is a corner.
function blur(src, nx, ny, nz, r) {
  const n = 2 * r + 1, k = 1 / n, pass = (count, len, stride, start) => { const line = new Float32Array(len); for (let c = 0; c < count; c++) { const o = start(c); let s = 0; for (let i = 0; i < len; i++) line[i] = src[o + i * stride]; for (let i = 0; i <= r && i < len; i++) s += line[i]; for (let i = 0; i < len; i++) { src[o + i * stride] = s * k; const a = i + r + 1, b = i - r; if (a < len) s += line[a]; if (b >= 0) s -= line[b]; } } };
  pass(ny * nz, nx, 1, (c) => c * nx);
  pass(nx * nz, ny, nx, (c) => (c / nx | 0) * nx * ny + c % nx);
  pass(nx * ny, nz, nx * ny, (c) => c);
}
export function buildVolume(tris, cellsMax) {
  let ax = 9, ay = 9, az = 9, bx = -9, by = -9, bz = -9;
  for (const p of tris) for (let i = 0; i < p.length; i += 3) { const x = p[i], y = p[i + 1], z = p[i + 2]; if (x < ax) ax = x; if (x > bx) bx = x; if (y < ay) ay = y; if (y > by) by = y; if (z < az) az = z; if (z > bz) bz = z; }
  const pad = 0.014, W = bx - ax + pad * 2, H = by - ay + pad * 2, L = bz - az + pad * 2, v = Math.max(0.0024, Math.cbrt(W * H * L / cellsMax));
  const nx = Math.ceil(W / v), ny = Math.ceil(H / v), nz = Math.ceil(L / v); ax -= pad; ay -= pad; az -= pad;
  // two rays each way through every cell keep slanted faces smooth
  const Q = 2, my = ny * Q, mz = nz * Q, s = v / Q, head = new Int32Array(my * mz).fill(-1); let cap = 1 << 18, next = new Int32Array(cap), at = new Float32Array(cap), way = new Int8Array(cap), used = 0;
  const lo = new Float32Array(my * mz).fill(1e9), hi = new Float32Array(my * mz).fill(-1e9), hit = [], put = (c, x, dir) => {
    if (used === cap) { cap *= 2; const a = new Int32Array(cap); a.set(next); next = a; const b = new Float32Array(cap); b.set(at); at = b; const c = new Int8Array(cap); c.set(way); way = c; }
    at[used] = x; way[used] = dir; next[used] = head[c]; head[c] = used++;
  };
  for (const p of tris) { for (let i = 0; i < p.length; i += 9) {
    const x0 = p[i] - ax, y0 = (p[i + 1] - ay) / s - 0.5, z0 = (p[i + 2] - az) / s - 0.5, x1 = p[i + 3] - ax, y1 = (p[i + 4] - ay) / s - 0.5, z1 = (p[i + 5] - az) / s - 0.5, x2 = p[i + 6] - ax, y2 = (p[i + 7] - ay) / s - 0.5, z2 = (p[i + 8] - az) / s - 0.5;
    const area = (y1 - y0) * (z2 - z0) - (y2 - y0) * (z1 - z0); if (Math.abs(area) < 1e-9) continue;
    const ia = 1 / area, dir = area > 0 ? -1 : 1, Y0 = Math.max(0, Math.ceil(Math.min(y0, y1, y2))), Y1 = Math.min(my - 1, Math.floor(Math.max(y0, y1, y2))), Z0 = Math.max(0, Math.ceil(Math.min(z0, z1, z2))), Z1 = Math.min(mz - 1, Math.floor(Math.max(z0, z1, z2)));
    for (let z = Z0; z <= Z1; z++) for (let y = Y0; y <= Y1; y++) {
      const b1 = ((y - y0) * (z2 - z0) - (y2 - y0) * (z - z0)) * ia, b2 = ((y1 - y0) * (z - z0) - (y - y0) * (z1 - z0)) * ia; if (b1 < 0 || b2 < 0 || b1 + b2 > 1) continue;
      const c = z * my + y, x = (x0 + (x1 - x0) * b1 + (x2 - x0) * b2) / v; if (!p.fill) put(c, x, dir); else { if (lo[c] > 1e8) hit.push(c); if (x < lo[c]) lo[c] = x; if (x > hi[c]) hi[c] = x; }
    }
  }
  // tubes count as solid, or a scope body would look like nothing but edges
  for (const c of hit) { put(c, lo[c], 1); put(c, hi[c], -1); lo[c] = 1e9; hi[c] = -1e9; } hit.length = 0; }
  const occ = new Float32Array(nx * ny * nz), hx = [], hd = [], part = 1 / (Q * Q);
  for (let z = 0; z < mz; z++) for (let y = 0; y < my; y++) {
    let e = head[z * my + y]; if (e < 0) continue; let n = 0;
    for (; e >= 0; e = next[e]) { const x = at[e]; let j = n++; while (j > 0 && hx[j - 1] > x) { hx[j] = hx[j - 1]; hd[j] = hd[j - 1]; j--; } hx[j] = x; hd[j] = way[e]; }
    const o = ((z / Q | 0) * ny + (y / Q | 0)) * nx; let deep = 0, from = 0;
    for (let j = 0; j < n; j++) { const was = deep; deep += hd[j]; if (was <= 0 && deep > 0) from = hx[j]; else if (was > 0 && deep <= 0) { const a = Math.max(0, from), b = Math.min(nx, hx[j]); for (let i = a | 0; i < b; i++) occ[o + i] += Math.max(0, Math.min(b, i + 1) - Math.max(a, i)) * part; } }
  }
  for (let i = 0; i < occ.length; i++) if (occ[i] > 1) occ[i] = 1;
  const wide = occ.slice(), r1 = 1, r2 = Math.max(2, Math.round(0.0075 / v)); blur(occ, nx, ny, nz, r1); blur(occ, nx, ny, nz, r1); blur(wide, nx, ny, nz, r2); blur(wide, nx, ny, nz, Math.max(1, r2 >> 1));
  const d = new Uint8Array(occ.length * 2); for (let i = 0; i < occ.length; i++) { d[i * 2] = occ[i] * 255 + 0.5; d[i * 2 + 1] = wide[i] * 255 + 0.5; }
  const t = new THREE.Data3DTexture(d, nx, ny, nz); t.format = THREE.RGFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
  return { tex: t, min: new THREE.Vector3(ax, ay, az), inv: new THREE.Vector3(1 / (nx * v), 1 / (ny * v), 1 / (nz * v)), cell: v, dims: [nx, ny, nz] };
}
let blank = null;
const emptyVolume = () => { if (!blank) { const t = new THREE.Data3DTexture(new Uint8Array([128, 0]), 1, 1, 1); t.format = THREE.RGFormat; t.unpackAlignment = 1; t.needsUpdate = true; blank = { tex: t, min: new THREE.Vector3(), inv: new THREE.Vector3(1, 1, 1), cell: 0.003 }; } return blank; };

// ---------------------------------------------------------------- shader
const VERT_HEAD = /* glsl */`
attribute vec4 gpos; attribute vec3 gnor; varying vec4 vG; varying vec3 vGN;`;
const FRAG_HEAD = /* glsl */`
varying vec4 vG; varying vec3 vGN;
uniform sampler2D gMicro, gMarks; uniform highp sampler3D gVol; uniform vec3 gVolMin, gVolInv;
uniform vec3 gDark, gBare; uniform vec4 gTex; uniform vec4 gWear; uniform vec4 gBareP; uniform float gMuzzle; uniform vec2 gOpen;
#ifdef G_CAMO
uniform sampler2D gCamo; uniform vec3 gCamoT;
#endif
#ifdef G_MARKED
uniform sampler2D gPlate; uniform vec4 gPlateR, gPlateL; uniform vec2 gPlateX;
#endif
float gRough, gMetal, gAO, gConcave; vec3 gSlope, gDx, gDy, gGlow;
vec4 gPick(sampler2D t, vec3 p, vec3 dx, vec3 dy, vec3 n) {
  if (n.x >= n.y && n.x >= n.z) return textureGrad(t, p.zy, dx.zy, dy.zy);
  if (n.y >= n.z) return textureGrad(t, p.zx + 0.37, dx.zx, dy.zx);
  return textureGrad(t, p.xy + 0.71, dx.xy, dy.xy);
}`;
const FRAG_BODY = /* glsl */`
{
  vec3 gN = normalize(vGN), gA = abs(gN); gDx = dFdx(vG.xyz); gDy = dFdy(vG.xyz);
  // micro texture, projected from whichever sides face the surface
  vec3 w = gA * gA; w *= w; w *= w; w /= w.x + w.y + w.z; vec3 q = vG.xyz * gTex.x, qx = gDx * gTex.x, qy = gDy * gTex.x; vec4 m = vec4(0.0); vec3 g = vec3(0.0);
  #ifdef G_LOW
  w = step(max(w.x, max(w.y, w.z)), w);
  #endif
  if (w.x > 0.03) { vec4 a = textureGrad(gMicro, q.zy, qx.zy, qy.zy); m += a * w.x; g += vec3(0.0, a.y - 0.5, a.x - 0.5) * w.x; }
  if (w.y > 0.03) { vec4 a = textureGrad(gMicro, q.zx + 0.37, qx.zx, qy.zx); m += a * w.y; g += vec3(a.y - 0.5, 0.0, a.x - 0.5) * w.y; }
  if (w.z > 0.03) { vec4 a = textureGrad(gMicro, q.xy + 0.71, qx.xy, qy.xy); m += a * w.z; g += vec3(a.x - 0.5, a.y - 0.5, 0.0) * w.z; }
  vec4 k = gPick(gMarks, vG.xyz * 3.1, gDx * 3.1, gDy * 3.1, gA);
  #ifdef G_LOW
  float chip = k.b;
  #else
  vec4 k2 = gPick(gMarks, vG.xyz * 9.7 + 0.13, gDx * 9.7, gDy * 9.7, gA); float chip = k.b * 0.5 + k2.b * 0.5; k.g = max(k.g * 0.4, k2.g * 0.5);
  #endif
  // the shape around this point: edges, corners, and how much light can get in
  vec3 v0 = (vG.xyz - gVolMin) * gVolInv; float near = texture(gVol, v0).r, far = texture(gVol, v0 + gN * gVolInv * 0.0085).g;
  float inner = texture(gVol, v0 - gN * gVolInv * 0.0032).r, edge = max(smoothstep(0.42, 0.24, near) * smoothstep(0.34, 0.52, inner), vG.w * 0.9); gConcave = smoothstep(0.52, 0.78, near);
  gAO = 1.0 - smoothstep(0.1, 0.72, far) * 0.82;
  #ifdef G_LOW
  gAO *= 1.0 - gConcave * 0.3;
  #else
  gAO *= 1.0 - smoothstep(0.14, 0.62, texture(gVol, v0 + gN * gVolInv * 0.0032).r) * 0.5;
  #endif
  // aiming hides the stock, so the back of the receiver is in the open then
  float bare0 = gOpen.x * step(gOpen.y - 0.012, vG.z) * smoothstep(0.3, 0.7, gN.z); gAO = mix(gAO, 0.92, bare0); gConcave *= 1.0 - bare0;
  gAO = mix(gAO, max(gAO, 0.42), smoothstep(0.7, 0.95, far)); // inside another part: only seen when that part moves or the view cuts through it
  vec3 col = mix(gDark, diffuseColor.rgb, clamp(m.a * 1.3 - 0.15, 0.0, 1.0));
  #ifdef G_CAMO
  { vec3 c = gPick(gCamo, (vG.xyz + gCamoT) * 9.0, gDx * 9.0, gDy * 9.0, gA).rgb; gGlow = c; col = mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, 1.0 - gBareP.z * 0.24) * (1.0 - gBareP.z * 0.24) * mix(0.8, 1.12, m.a); }
  #endif
  gRough = roughness + (m.b - 0.5) * gTex.z; gMetal = metalness;
  // handling: oily smears shine, dust dulls, hairline scratches cut through
  gRough += (0.5 - k.r) * gWear.z; float up = smoothstep(0.35, 1.0, gN.y);
  float fine = k.g * gWear.y; col = mix(col, gBare, fine * 0.26 * gBareP.w); gRough = mix(gRough, gRough * 0.8, fine);
  // finish worn through on edges, breaking up along the chip pattern
  float rub = edge * (0.46 + 0.62 * k.a) * gWear.x + fine * 0.2; float worn = smoothstep(0.0, 0.15, rub + chip * 0.75 - 1.0), halo = smoothstep(0.0, 0.42, rub + chip * 0.75 - 0.74);
  col = mix(col, mix(col * 1.35 + 0.012, gBare, 0.22 * gBareP.w), halo * 0.6); gRough = mix(gRough, gRough * 0.86, halo);
  col = mix(col, gBare * (0.72 + 0.45 * m.a), worn); gRough = mix(gRough, gBareP.x + (m.b - 0.5) * 0.3 + (0.5 - k.r) * 0.2, worn); gMetal = mix(gMetal, gBareP.y, worn);
  // grime packed into corners, soot by the muzzle
  float dirt = clamp((1.0 - gAO) * 1.15 + gConcave * 0.55 + (k.a - 0.62) * 0.7, 0.0, 1.0) * gWear.w * (1.0 - worn * 0.6);
  col = mix(col, vec3(0.036, 0.031, 0.025), dirt * 0.55); gRough = mix(gRough, 0.86, dirt * 0.6); gMetal *= 1.0 - dirt * 0.55;
  float dust = up * smoothstep(0.5, 0.95, k.a) * 0.16 * gWear.w; col = mix(col, vec3(0.2, 0.17, 0.13), dust); gRough = mix(gRough, 0.9, dust * 1.6);
  float soot = smoothstep(gMuzzle + 0.05, gMuzzle - 0.002, vG.z) * (0.45 + 0.5 * k.b); col *= 1.0 - soot * 0.62; gRough = mix(gRough, 0.8, soot * 0.65);
  #ifdef G_MARKED
  if (gA.x > 0.9 && abs(abs(vG.x) - (vG.x > 0.0 ? gPlateX.x : gPlateX.y)) < 0.0024) { vec4 pr = vG.x > 0.0 ? gPlateR : gPlateL; vec2 u = vec2((vG.z - pr.x) * (vG.x > 0.0 ? -1.0 : 1.0), vG.y - pr.y) * pr.zw; if (vG.x > 0.0) u.x += 1.0;
    if (u.x > 0.0 && u.x < 1.0 && u.y > 0.0 && u.y < 1.0) { vec2 s = vec2(vG.x > 0.0 ? -1.0 : 1.0, 1.0) * pr.zw; float t = textureGrad(gPlate, vec2(u.x, u.y * 0.5 + (vG.x > 0.0 ? 0.5 : 0.0)), gDx.zy * s * vec2(1.0, 0.5), gDy.zy * s * vec2(1.0, 0.5)).r * (0.55 + 0.5 * chip) * (1.0 - worn); col = mix(col, mix(vec3(0.34, 0.33, 0.31), vec3(0.03), smoothstep(0.16, 0.3, dot(col, vec3(0.333)))), t * 0.66); gRough = mix(gRough, 0.7, t * 0.6); } }
  #endif
  gRough = clamp(gRough, 0.07, 1.0); gSlope = g * gTex.y * (1.0 - worn * 0.55) * (1.0 - dirt * 0.4);
  diffuseColor.rgb = col;
}`;
const FRAG_NORMAL = /* glsl */`
{ vec3 sx = dFdx(-vViewPosition) * 1e3, sy = dFdy(-vViewPosition) * 1e3, r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
  vec2 dh = vec2(dot(gSlope, gDx), dot(gSlope, gDy)) * 1e3; normal = normalize(abs(det) * normal + sign(det) * (dh.x * r1 + dh.y * r2)); }`;
const FRAG_AO = /* glsl */`
{ float nv = saturate(dot(geometryNormal, geometryViewDir)), so = saturate(pow(nv + gAO, exp2(-16.0 * material.roughness - 1.0)) - 1.0 + gAO);
  reflectedLight.indirectDiffuse *= gAO; reflectedLight.indirectSpecular *= mix(so, gAO, 0.5); reflectedLight.directDiffuse *= mix(1.0, gAO, 0.5); reflectedLight.directSpecular *= mix(1.0, gAO, 0.7);
  // small flat faces would flash pure white when they catch the sun
  reflectedLight.directSpecular = reflectedLight.directSpecular / (1.0 + 0.6 * max(max(reflectedLight.directSpecular.r, reflectedLight.directSpecular.g), reflectedLight.directSpecular.b));
  reflectedLight.indirectSpecular = reflectedLight.indirectSpecular / (1.0 + 0.22 * max(max(reflectedLight.indirectSpecular.r, reflectedLight.indirectSpecular.g), reflectedLight.indirectSpecular.b));
  #ifdef USE_CLEARCOAT
  clearcoatSpecularDirect = clearcoatSpecularDirect / (1.0 + 0.5 * max(max(clearcoatSpecularDirect.r, clearcoatSpecularDirect.g), clearcoatSpecularDirect.b)); clearcoatSpecularIndirect *= gAO; clearcoatSpecularDirect *= mix(1.0, gAO, 0.6);
  #endif
}`;
function compile(sh, u) {
  Object.assign(sh.uniforms, u);
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + VERT_HEAD).replace('#include <begin_vertex>', '#include <begin_vertex>\nvG = gpos; vGN = gnor;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + FRAG_HEAD).replace('#include <map_fragment>', FRAG_BODY)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gMetal;')
    .replace('#include <normal_fragment_maps>', FRAG_NORMAL).replace('#include <aomap_fragment>', FRAG_AO)
    .replace('#include <emissivemap_fragment>', '#ifdef G_GLOW\ntotalEmissiveRadiance *= gGlow;\n#endif');
}

const V3 = (hex) => { const c = new THREE.Color(hex); return new THREE.Vector3(c.r, c.g, c.b); };
// Makes one gun's own copy of a finish. o: { vol, muzzle, plate }
export function skinFor(base, o = {}) {
  const s = base.userData.skin || {}, coat = s.coat || 0, P = coat ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial, vol = o.vol || emptyVolume(), camo = s.camo || null;
  const m = new P({ color: s.color ?? base.color, metalness: s.metal ?? base.metalness, roughness: s.rough ?? base.roughness, envMapIntensity: s.env ?? 1, side: base.side, emissive: base.emissive, emissiveIntensity: base.emissiveIntensity });
  if (coat) { m.clearcoat = coat; m.clearcoatRoughness = s.coatRough ?? 0.25; }
  const bare = V3(s.bare ?? 0x8f8f8c), dark = s.dark !== undefined ? V3(s.dark) : V3(s.color ?? base.color.getHex()).multiplyScalar(0.55);
  const u = { gMicro: { value: microTex(s.kind || 'phos') }, gMarks: { value: marksTex() }, gVol: { value: vol.tex }, gVolMin: { value: vol.min }, gVolInv: { value: vol.inv }, gDark: { value: dark }, gBare: { value: bare },
    gTex: { value: new THREE.Vector4(1 / (s.tile || 0.07), s.bump ?? 0.6, s.vary ?? 0.4, 0) }, gWear: { value: new THREE.Vector4(s.wear ?? 1, s.scratch ?? 0.8, s.oil ?? 0.24, s.dirt ?? 0.8) }, gBareP: { value: new THREE.Vector4(s.bareRough ?? 0.34, s.bareMetal ?? 1, s.mute || 0, s.cut ?? 1) }, gMuzzle: { value: o.muzzle ?? -99 }, gOpen: { value: o.open || new THREE.Vector2(0, 9) } };
  m.defines = { ...m.defines }; if (SKIN_OPT.low) m.defines.G_LOW = 1;
  if (camo) { m.defines.G_CAMO = 1; u.gCamo = { value: camo }; u.gCamoT = { value: new THREE.Vector3() }; if (base.emissiveMap) m.defines.G_GLOW = 1; }
  if (o.plate && s.plate !== false && !coat) { m.defines.G_MARKED = 1; u.gPlate = { value: o.plate.tex }; u.gPlateR = { value: o.plate.right }; u.gPlateL = { value: o.plate.left }; u.gPlateX = { value: o.plate.x }; }
  m.onBeforeCompile = (sh) => compile(sh, u); m.customProgramCacheKey = () => 'gunskin';
  if (camo && base.emissiveMap) m.onBeforeRender = () => { m.emissiveIntensity = base.emissiveIntensity; const f = base.map.offset; u.gCamoT.value.set(f.x * 0.11, f.x * 0.11, f.y * 0.11); };
  m.userData = { base, u, camo };
  return m;
}

// ---------------------------------------------------------------- finishes
// color and dark are the two tones of the coat, bare is what shows where it is gone.
const STEEL = 0x9d9a95, ALU = 0xa3a5a8;
const poly = (color, dark, bare, o = {}) => ({ kind: 'poly', tile: 0.062, color, dark, bare, metal: 0, rough: 0.58, bump: 0.3, vary: 0.34, wear: 0.72, scratch: 0.6, oil: 0.26, dirt: 0.8, bareMetal: 0, bareRough: 0.4, cut: 0.55, env: 1, ...o });
const coat = (color, dark, o = {}) => ({ kind: 'phos', tile: 0.075, color, dark, bare: ALU, metal: 0.4, rough: 0.5, bump: 0.42, vary: 0.4, wear: 1, scratch: 0.8, oil: 0.17, dirt: 0.8, bareRough: 0.36, ...o });
const mill = (color, dark, o = {}) => ({ kind: 'mach', tile: 0.11, color, dark, bare: STEEL, metal: 1, rough: 0.3, bump: 0.1, vary: 0.42, wear: 1, scratch: 0.8, oil: 0.24, dirt: 0.75, bareRough: 0.3, ...o });
const wood = (color, dark, o = {}) => ({ kind: 'wood', tile: 0.19, color, dark, bare: 0x9c6c40, metal: 0, rough: 0.5, bump: 0.17, vary: 0.5, wear: 0.85, scratch: 0.55, oil: 0.2, dirt: 0.85, bareMetal: 0, bareRough: 0.72, cut: 0.6, coat: 0.42, coatRough: 0.28, ...o });
export const SKINS = {
  metal: coat(0x4c4f54, 0x3a3d41, { metal: 0.62, rough: 0.46, bare: STEEL }), dark: coat(0x3b3d41, 0x232528, { metal: 0.45, rough: 0.5 }), gray: { ...coat(0x54575b, 0x35373a, { metal: 0.5, rough: 0.5, bare: STEEL }), kind: 'cast', tile: 0.09 },
  blued: mill(0x5c5e61, 0x37393c), parked: { ...coat(0x4d4e48, 0x30312c, { metal: 0.35, rough: 0.64, bare: STEEL, bump: 0.7 }) }, chrome: mill(0xc9cbce, 0x9b9ea2, { rough: 0.13, bump: 0.05, vary: 0.26, bare: 0xb6b4ae, oil: 0.2, scratch: 0.5 }), nickel: mill(0xa9a59c, 0x7b7870, { rough: 0.25, bump: 0.07, vary: 0.32 }),
  polymer: poly(0x343538, 0x1a1b1d, 0x58595c), graypoly: poly(0x515457, 0x2f3134, 0x777a7d), tan: poly(0x7d6a4c, 0x62533b, 0x9b8765, { wear: 0.7, dirt: 1 }), sand: poly(0x8a7c5e, 0x6d624a, 0xa39474, { wear: 0.7, dirt: 1 }), olive: poly(0x444835, 0x323627, 0x656953, { wear: 0.75, dirt: 1 }), plum: poly(0x4a2530, 0x210e14, 0x6d4450, { rough: 0.36, bump: 0.12, vary: 0.24 }),
  // sprayed coats on metal receivers
  tanM: coat(0x7a6748, 0x615239, { dirt: 1, wear: 1.1, metal: 0.12, rough: 0.58 }), sandM: coat(0x86785a, 0x6b6048, { dirt: 1, wear: 1.1, metal: 0.12, rough: 0.6 }), oliveM: coat(0x424633, 0x313526, { dirt: 1, wear: 1.1, metal: 0.12, rough: 0.58 }),
  wood: wood(0x8a5128, 0x30180b), redwood: wood(0x773a1e, 0x2d1309, { coat: 0.5, coatRough: 0.24 }), walnut: wood(0x5f3820, 0x1d0e07), blond: wood(0x9a7040, 0x55371b),
  // small parts
  steel: mill(0xb4b2ad, 0x85837e, { rough: 0.24, wear: 0.4 }), alu: coat(0x7d8185, 0x565a5e, { metal: 0.85, rough: 0.42, wear: 0.6 }), brass: mill(0xd6a552, 0x8d6427, { rough: 0.24, bump: 0.15, wear: 0.3, bare: 0xe2bd77 }), copper: mill(0xc4774a, 0x7a4124, { rough: 0.27, bump: 0.12, wear: 0.3, bare: 0xd89871 }),
  blackPoly: poly(0x26272a, 0x111214, 0x424345), rubber: { ...poly(0x1f1f21, 0x080809, 0x343436), kind: 'check', tile: 0.0165, rough: 0.82, bump: 0.75, vary: 0.3, wear: 0.3, scratch: 0.25, dirt: 1, oil: 0.12 }, smoke: poly(0x3b332a, 0x1c1813, 0x5c5346, { rough: 0.24, bump: 0.06, vary: 0.16, coat: 0.5, coatRough: 0.12 }),
  shell: poly(0xa8221a, 0x6c120d, 0xc4564c, { rough: 0.4, bump: 0.1, vary: 0.2 }), red2: poly(0xa81f18, 0x6b110c, 0xc4564c, { rough: 0.42, bump: 0.12 }), fde: poly(0x7d6a4c, 0x62533b, 0x9b8765, { dirt: 1 }), bakelite: poly(0x8a3a16, 0x451607, 0xa9623b, { kind: 'cast', tile: 0.16, rough: 0.28, bump: 0.05, coat: 0.5, coatRough: 0.14 }), bakelite2: poly(0x4a2c1a, 0x24130a, 0x6d4a33, { rough: 0.42, bump: 0.1 }),
  leather: { ...poly(0x5a3820, 0x25140a, 0x8a6442), kind: 'hide', tile: 0.045, rough: 0.66, bump: 0.6, wear: 0.9 }, sleeveDark: { ...poly(0x545a49, 0x22251c, 0x6d7361), kind: 'weave', tile: 0.04, rough: 0.94, bump: 0.7, wear: 0.4, scratch: 0.1, oil: 0.06 },
  tubeSide: coat(0x1b1c1e, 0x0e0f10, { metal: 0.3, rough: 0.58, wear: 0, scratch: 0.15, plate: false })
};
// A camo is sprayed or dipped over whatever is underneath and wears through to metal.
export const camoSkin = (c, map) => ({ kind: c.metal > 0.5 ? 'mach' : 'phos', tile: 0.08, camo: map, metal: c.metal ?? 0.12, rough: c.rough ?? 0.56, bump: c.metal > 0.5 ? 0.14 : 0.3, vary: 0.3, wear: c.glow ? 0.35 : 0.96, mute: c.metal > 0.3 || c.glow || c.pattern === 'solid' ? 0 : 1, scratch: 0.6, oil: 0.22, dirt: c.metal > 0.5 ? 0.45 : 0.9, bare: STEEL, bareRough: 0.34, coat: c.metal > 0.5 ? 0.5 : 0, coatRough: 0.12, env: 1 });

// ---------------------------------------------------------------- markings
// The largest flat spot on each side of the receiver gets a small engraved plate:
// made-up maker, serial number and proof marks.
export function findPlate(tris, grip) {
  const S = 0.0012, z0 = grip[2] - 0.23, y0 = -0.075, nz = 230, ny = 108, H = [new Float32Array(nz * ny).fill(-1), new Float32Array(nz * ny).fill(-1)];
  for (const p of tris) for (let i = 0; i < p.length; i += 9) {
    const ay = (p[i + 1] - y0) / S, az = (p[i + 2] - z0) / S, by = (p[i + 4] - y0) / S, bz = (p[i + 5] - z0) / S, cy = (p[i + 7] - y0) / S, cz = (p[i + 8] - z0) / S, A = (by - ay) * (cz - az) - (cy - ay) * (bz - az); if (Math.abs(A) < 1e-6) continue;
    const Z0 = Math.max(0, Math.ceil(Math.min(az, bz, cz))), Z1 = Math.min(nz - 1, Math.floor(Math.max(az, bz, cz))), Y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy))), Y1 = Math.min(ny - 1, Math.floor(Math.max(ay, by, cy)));
    for (let z = Z0; z <= Z1; z++) for (let y = Y0; y <= Y1; y++) { const u = ((y - ay) * (cz - az) - (cy - ay) * (z - az)) / A, v = ((by - ay) * (z - az) - (y - ay) * (bz - az)) / A; if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue; const x = p[i] + (p[i + 3] - p[i]) * u + (p[i + 6] - p[i]) * v, h = x > 0 ? H[0] : H[1], a = Math.abs(x), o = z * ny + y; if (a > h[o]) h[o] = a; }
  }
  const spot = (h) => { for (const [w, t] of [[40, 11], [32, 9], [24, 7]]) { let best = null, score = 1e9;
      for (let z = 2; z + w < nz - 2; z += 2) for (let y = 2; y + t < ny - 2; y += 2) { const a = h[(z + (w >> 1)) * ny + y + (t >> 1)]; if (a < 0.008) continue; let ok = true; for (let i = -1; ok && i <= w; i += 1) for (let j = -1; j <= t; j += 2) if (Math.abs(h[(z + i) * ny + y + j] - a) > 0.0003) { ok = false; break; } if (!ok) continue; const cz = z0 + (z + w / 2) * S, cy = y0 + (y + t / 2) * S, d = Math.abs(cz - (grip[2] - 0.075)) + Math.abs(cy + 0.004) * 1.6; if (d < score) { score = d; best = [z0 + z * S, y0 + y * S, w * S, t * S, a]; } }
      if (best) return best; } return null; };
  return [spot(H[0]), spot(H[1])];
}
const plates = new Map();
export function plateTex(id) {
  if (plates.has(id)) return plates.get(id);
  const r = rng([...id].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7)), cv = document.createElement('canvas'); cv.width = 512; cv.height = 288; const g = cv.getContext('2d'), n = (k) => Array.from({ length: k }, () => r() * 10 | 0).join('');
  g.fillStyle = '#000'; g.fillRect(0, 0, 512, 288); g.fillStyle = g.strokeStyle = '#fff'; g.textBaseline = 'middle';
  g.font = '700 46px "Arial Narrow", Arial, sans-serif'; g.fillText('HARDLINE ARMS CO.', 10, 180, 440); g.font = '600 34px "Arial Narrow", Arial, sans-serif'; g.fillText(`SER. HL ${n(3)}-${n(5)}`, 10, 224, 330); g.font = '500 25px "Arial Narrow", Arial, sans-serif'; g.fillText(`LOT ${n(2)}-${'ABCDEFGH'[r() * 8 | 0]}   MOD ${1 + (r() * 9 | 0)}`, 10, 262, 300);
  const sq = (x, y, c, k) => { for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) if (i === 0 || j === k - 1 || r() < 0.48) g.fillRect(x + i * c, y + j * c, c - 0.6, c - 0.6); };
  sq(436, 208, 6.6, 10);
  g.font = '700 38px "Arial Narrow", Arial, sans-serif'; g.fillText('PROOF TESTED', 10, 36, 300); g.font = '600 30px "Arial Narrow", Arial, sans-serif'; g.fillText(`${n(4)} ${'KLMNPR'[r() * 6 | 0]} ${n(2)}`, 10, 80); g.font = '500 24px "Arial Narrow", Arial, sans-serif'; g.fillText('CAUTION: KEEP CLEAR OF MUZZLE', 10, 118, 330);
  g.lineWidth = 5; for (const [x, k] of [[392, 5], [462, 3]]) { g.beginPath(); g.arc(x, 62, 27, 0, 7); g.stroke(); g.beginPath(); for (let i = 0; i <= k * 2; i++) { const a = i * Math.PI / k - Math.PI / 2, q = i & 1 ? 7 : 18; g.lineTo(x + Math.cos(a) * q, 62 + Math.sin(a) * q); } g.fill(); }
  const t = new THREE.CanvasTexture(cv); t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; plates.set(id, t); return t;
}
// Flat numbers for the shader: where the plate starts, its size, and how far out the surface is.
export function plateFor(id, tris, grip) {
  const [r, l] = findPlate(tris, grip); if (!r && !l) return null; const q = (s) => s ? new THREE.Vector4(s[0], s[1], 1 / s[2], 1 / s[3]) : new THREE.Vector4(99, 99, 1, 1);
  return { tex: plateTex(id), right: q(r), left: q(l), x: new THREE.Vector2(r ? r[4] : 9, l ? l[4] : 9), found: [r, l] };
}

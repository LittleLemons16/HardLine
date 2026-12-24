// Ground for every map. Surfaces are baked at true scale (a few millimetres per pixel) and laid out
// in world space, so any flat mesh can use them. Two layers are blended by height, a second scale and
// slow colour drift hide the repeat, and a mask of the finished map adds grime along walls, wear and
// puddles. Decals and small 3D litter around the player finish it off.
// A map only names its surface: theme.floorTex = 'asphalt' | 'sand' | 'dirt' | 'snow' | 'pave'.
import * as THREE from 'three';

const rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const TAU = Math.PI * 2;

// ---------------------------------------------------------------- baking
// tileable fractal noise in 0..1
function noise(S, freq, oct, seed, gain = 0.5) {
  const out = new Float32Array(S * S), r = rng(seed); let amp = 1, sum = 0;
  for (let o = 0; o < oct; o++, freq *= 2, amp *= gain) {
    if (freq > S / 2) break; sum += amp;
    const f = freq, G = new Float32Array(f * f); for (let i = 0; i < G.length; i++) G[i] = r() * amp;
    const ix = new Int32Array(S), jx = new Int32Array(S), wx = new Float32Array(S);
    for (let x = 0; x < S; x++) { const u = (x * f) / S, i = u | 0, t = u - i; ix[x] = i; jx[x] = (i + 1) % f; wx[x] = t * t * (3 - 2 * t); }
    for (let y = 0; y < S; y++) {
      const a = ix[y] * f, b = jx[y] * f, wy = wx[y], row = y * S;
      for (let x = 0; x < S; x++) { const i = ix[x], j = jx[x], w = wx[x], p = G[a + i] + (G[a + j] - G[a + i]) * w, q = G[b + i] + (G[b + j] - G[b + i]) * w; out[row + x] += p + (q - p) * wy; }
    }
  }
  for (let i = 0; i < out.length; i++) out[i] /= sum;
  return out;
}

class Bake {
  constructor(S, seed) { this.S = S; this.k = S / 1024; this.r = rng(seed); const n = S * S; this.h = new Float32Array(n); this.c = new Float32Array(n * 3); this.ro = new Float32Array(n).fill(0.95); }
  // fn(i, x, y) returns [height, r, g, b, roughness?]
  fill(fn) { const { S, h, c, ro } = this; for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) { const v = fn(i, x, y); h[i] = v[0]; c[i * 3] = v[1]; c[i * 3 + 1] = v[2]; c[i * 3 + 2] = v[3]; if (v[4] !== undefined) ro[i] = v[4]; } }
  // Faceted stone: a pile of random half planes gives broken edges, round = 1 gives river pebbles.
  stone(cx, cy, rad, H, col, round = 0.3, sink = 0) {
    const { S, h, c, r, k } = this; cx *= S; cy *= S; rad *= k;
    if (rad < 0.45) return;
    const n = 6, cs = [], a0 = r() * TAU, el = 0.7 + r() * 0.5, tx = (r() - 0.5) * 0.5, ty = (r() - 0.5) * 0.5; for (let i = 0; i < n; i++) { const a = a0 + ((i + r() * 0.5) / n) * TAU; cs.push(Math.cos(a), Math.sin(a) * el, 0.78 + r() * 0.24); }
    const R = Math.ceil(rad * 1.45), X = Math.round(cx), Y = Math.round(cy);
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
      const u = x / rad, v = y / rad; let d = 0; for (let i = 0; i < n * 3; i += 3) { const q = (u * cs[i] + v * cs[i + 1]) / cs[i + 2]; if (q > d) d = q; }
      d += (Math.hypot(u, v / el) - d) * round; if (d >= 1) continue;
      const i = ((Y + y + S * 4) % S) * S + ((X + x + S * 4) % S), top = Math.min(1, (1 - d * d) * 1.9), z = H * top * (1 + u * tx + v * ty) - sink;
      if (z <= h[i] - 0.02) continue;
      h[i] = Math.max(h[i], z); const e = 0.62 + 0.38 * Math.min(1, (1 - d) * 5), g = e * (0.94 + r() * 0.12); c[i * 3] = col[0] * g; c[i * 3 + 1] = col[1] * g; c[i * 3 + 2] = col[2] * g;
    }
  }
  // Soft-edged stroke that raises (dh > 0) or cuts (dh < 0) the surface and tints it.
  stroke(pts, w, dh, col, a = 1, rough) {
    const { S, h, c, ro, k } = this; w = Math.max(0.6, w * k);
    for (let s = 0; s < pts.length - 1; s++) {
      const x0 = pts[s][0] * S, y0 = pts[s][1] * S, x1 = pts[s + 1][0] * S, y1 = pts[s + 1][1] * S, dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy || 1;
      for (let y = Math.floor(Math.min(y0, y1) - w - 1); y <= Math.max(y0, y1) + w + 1; y++) for (let x = Math.floor(Math.min(x0, x1) - w - 1); x <= Math.max(x0, x1) + w + 1; x++) {
        const t = clamp(((x - x0) * dx + (y - y0) * dy) / L2), d = Math.hypot(x - x0 - dx * t, y - y0 - dy * t) / w; if (d >= 1) continue;
        const i = ((y + S * 4) % S) * S + ((x + S * 4) % S), f = 1 - d * d, m = a * Math.min(1, f * 1.8);
        const nh = dh > 0 ? Math.max(h[i], h[i] * 0.4 + dh * f) : Math.min(h[i], h[i] + dh * f); h[i] = nh;
        if (col) { const g = dh > 0 ? 0.65 + 0.35 * f : 1; for (let q = 0; q < 3; q++) c[i * 3 + q] += (col[q] * g - c[i * 3 + q]) * m; } if (rough !== undefined) ro[i] += (rough - ro[i]) * m;
      }
    }
  }
  walk(x, y, a, n, step, turn) { const p = [[x, y]]; for (let i = 0; i < n; i++) { a += (this.r() - 0.5) * turn; x += Math.cos(a) * step; y += Math.sin(a) * step; p.push([x, y]); } return p; }
  // colour + height and normal + roughness + cavity shade. relief: slope strength
  textures(relief, aniso) {
    const { S, h, c, ro } = this, n = S * S, A = new Uint8Array(n * 4), N = new Uint8Array(n * 4); let lo = 1e9, hi = -1e9;
    for (let i = 0; i < n; i++) { if (h[i] < lo) lo = h[i]; if (h[i] > hi) hi = h[i]; } const inv = 1 / (hi - lo || 1), K = relief * this.k;
    // cavity: how far a point sits below its neighbourhood
    const B = blur(h, S, Math.max(2, Math.round(6 * this.k)));
    for (let y = 0, i = 0; y < S; y++) { const u = ((y + S - 1) % S) * S, d = ((y + 1) % S) * S; for (let x = 0; x < S; x++, i++) {
      const l = y * S + ((x + S - 1) % S), r = y * S + ((x + 1) % S), nx = (h[l] - h[r]) * K, ny = (h[u + x] - h[d + x]) * K, q = 1 / Math.sqrt(nx * nx + ny * ny + 1), j = i * 4;
      A[j] = clamp(c[i * 3], 0, 255); A[j + 1] = clamp(c[i * 3 + 1], 0, 255); A[j + 2] = clamp(c[i * 3 + 2], 0, 255); A[j + 3] = (h[i] - lo) * inv * 255;
      N[j] = (nx * q * 0.5 + 0.5) * 255; N[j + 1] = (ny * q * 0.5 + 0.5) * 255; N[j + 2] = clamp(ro[i]) * 255; N[j + 3] = clamp(1 - (B[i] - h[i]) * inv * 3.2, 0.25, 1) * 255;
    } }
    return [tex(A, S, true, aniso), tex(N, S, false, Math.min(4, aniso))];
  }
}
// wrapped box blur, twice
function blur(src, S, R) {
  let a = src, w = R * 2 + 1;
  for (let pass = 0; pass < 2; pass++) for (const v of [0, 1]) {
    const o = new Float32Array(S * S), st = v ? S : 1, ln = v ? 1 : S;
    for (let l = 0; l < S; l++) { const b = l * ln; let s = 0; for (let i = -R; i <= R; i++) s += a[b + ((i + S) % S) * st]; for (let i = 0; i < S; i++) { o[b + i * st] = s / w; s += a[b + ((i + R + 1) % S) * st] - a[b + ((i - R + S) % S) * st]; } }
    a = o;
  }
  return a;
}
function tex(data, S, srgb, aniso = 8) { const t = new THREE.DataTexture(data, S, S, THREE.RGBAFormat); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; return t; }
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const vary = (r, cols, d) => { const c = cols[(r() * cols.length) | 0], q = 1 + (r() - 0.5) * d; return [c[0] * q, c[1] * q, c[2] * q]; };

// Each surface: [size of one tile in metres, relief, painter]
const LAYERS = {
  asphalt: [2.7, 2.6, (b) => {
    const { S, r } = b, n = noise(S, 5, 4, 11), f = noise(S, 128, 3, 12, 0.7);
    b.fill((i) => { const v = 0.75 + n[i] * 0.4 + (f[i] - 0.5) * 0.5; return [f[i] * 0.45, 116 * v, 113 * v, 109 * v, 0.96]; });
    const C = [[142, 139, 134], [128, 126, 123], [156, 151, 142], [115, 113, 111], [147, 138, 126], [134, 136, 139]];
    for (let i = 0; i < 24000; i++) { const s = 1.5 + r() ** 3 * 4.2; b.stone(r(), r(), s, 0.35 + r() * 0.5, vary(r, C, 0.24), 0.25); }
  }],
  // loose grit, soil and broken stone that gathers over hard surfaces
  grit: [2.3, 2.2, (b) => {
    const { S, r } = b, n = noise(S, 6, 5, 21), f = noise(S, 200, 2, 22, 0.8);
    b.fill((i) => { const v = 0.72 + n[i] * 0.45 + (f[i] - 0.5) * 0.45; return [n[i] * 0.7 + f[i] * 0.35, 124 * v, 110 * v, 92 * v, 1]; });
    const C = [[142, 132, 118], [118, 112, 106], [164, 152, 134], [98, 90, 82], [136, 116, 94]];
    for (let i = 0; i < 9000; i++) b.stone(r(), r(), 1.4 + r() ** 2 * 3, 0.5 + r() * 0.4, vary(r, C, 0.4), 0.4);
    for (let i = 0; i < 620; i++) { const s = 5 + r() ** 3 * 20; b.stone(r(), r(), s, 0.8 + s * 0.045, vary(r, C, 0.35), 0.3); }
  }],
  sand: [3.2, 3.4, (b) => {
    const { S, r } = b, n = noise(S, 4, 4, 31), w = noise(S, 3, 3, 32), f = noise(S, 256, 2, 33, 0.8);
    b.fill((i, x, y) => {
      // wind ripples: steep on the lee side, bent by slow noise
      const u = (x * 5 + y * 21) / S + (w[i] - 0.5) * 6.5, t = u - Math.floor(u), rip = t < 0.68 ? t / 0.68 : (1 - t) / 0.32, soft = rip * rip * (3 - 2 * rip) * clamp(0.25 + (n[i] - 0.35) * 2.2, 0.12, 1);
      const v = 0.86 + n[i] * 0.16 + soft * 0.09 + (f[i] - 0.5) * 0.34; return [soft * 1.5 + n[i] * 1.6 + f[i] * 0.3, 212 * v, 182 * v, 136 * v, 0.98];
    });
    const C = [[176, 150, 116], [150, 130, 106], [206, 184, 150], [122, 106, 90], [186, 146, 110]];
    for (let i = 0; i < 5200; i++) b.stone(r(), r(), 1.1 + r() ** 2 * 1.8, 1.6 + r() * 0.9, vary(r, C, 0.4), 0.7);
    for (let i = 0; i < 130; i++) { const s = 4 + r() ** 3 * 13; b.stone(r(), r(), s, 2.4 + s * 0.09, vary(r, C, 0.3), 0.55); }
  }],
  // dried-out, cracked earth with stones pressed into it
  hardpan: [3.6, 2.6, (b) => {
    const { S, r } = b, n = noise(S, 5, 5, 41), f = noise(S, 200, 2, 42, 0.8), w = noise(S, 14, 3, 43), G = 13, cx = [], cy = [], ct = [];
    for (let i = 0; i < G * G; i++) { cx.push((i % G) + 0.12 + r() * 0.76); cy.push(((i / G) | 0) + 0.12 + r() * 0.76); ct.push(0.9 + r() * 0.2); }
    b.fill((i, x, y) => {
      const u = (x / S) * G + (w[i] - 0.5) * 0.9, v = (y / S) * G + (w[(i + S * 97) % (S * S)] - 0.5) * 0.9, gx = Math.floor(u), gy = Math.floor(v); let d1 = 9, d2 = 9, id = 0;
      for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const j = ((gy + q + G) % G) * G + ((gx + p + G) % G), ox = cx[j] - (j % G) + gx + p - u, oy = cy[j] - ((j / G) | 0) + gy + q - v, d = ox * ox + oy * oy; if (d < d1) { d2 = d1; d1 = d; id = j; } else if (d < d2) d2 = d; }
      const e = Math.sqrt(d2) - Math.sqrt(d1), k = clamp((e - 0.015) / (0.05 + n[i] * 0.12)), t = (0.8 + n[i] * 0.3 + (f[i] - 0.5) * 0.3) * ct[id] * (0.5 + 0.5 * k); return [k * 1.7 + n[i] * 0.7 + f[i] * 0.25, 188 * t, 158 * t, 120 * t, 0.97];
    });
    const C = [[170, 148, 120], [140, 124, 106], [196, 176, 146], [116, 102, 90]];
    for (let i = 0; i < 2600; i++) b.stone(r(), r(), 1.4 + r() ** 2 * 3.4, 2 + r() * 0.8, vary(r, C, 0.35), 0.45);
    for (let i = 0; i < 210; i++) { const s = 5 + r() ** 3 * 18; b.stone(r(), r(), s, 2.3 + s * 0.05, vary(r, C, 0.3), 0.35); }
  }],
  dirt: [3.0, 2.5, (b) => {
    const { S, r } = b, n = noise(S, 5, 6, 51, 0.6), m = noise(S, 22, 4, 52), f = noise(S, 220, 2, 53, 0.8);
    b.fill((i) => { const v = 0.6 + n[i] * 0.5 + (m[i] - 0.5) * 0.4 + (f[i] - 0.5) * 0.36; return [n[i] * 1.7 + m[i] * 1.1 + f[i] * 0.35, 132 * v, 106 * v, 78 * v, 0.98]; });
    const C = [[118, 96, 72], [98, 78, 58], [138, 116, 90], [84, 68, 54]], P = [[106, 90, 70], [92, 79, 63], [114, 98, 77], [82, 71, 58]];
    for (let i = 0; i < 6500; i++) b.stone(r(), r(), 1.6 + r() ** 2 * 5, 1.7 + r() * 0.9, vary(r, C, 0.4), 0.5);
    for (let i = 0; i < 220; i++) { const s = 3 + r() ** 4 * 15; b.stone(r(), r(), s, 2 + s * 0.06, vary(r, P, 0.3), 0.2, 0.25); }
    for (let i = 0; i < 90; i++) b.stroke(b.walk(r(), r(), r() * TAU, 3, 0.012, 0.7), 1.3 + r(), 2.6, vary(r, [[92, 70, 48], [150, 124, 86], [112, 88, 60]], 0.3), 0.95);
  }],
  // mown lawn: thousands of blades over dark soil
  grass: [2.4, 2.2, (b) => {
    const { S, r } = b, n = noise(S, 5, 5, 101), f = noise(S, 200, 2, 102, 0.8);
    b.fill((i) => { const v = 0.5 + n[i] * 0.4 + (f[i] - 0.5) * 0.4; return [n[i] * 0.8 + f[i] * 0.3, 78 * v, 92 * v, 44 * v, 1]; });
    const C = [[104, 134, 58], [88, 118, 48], [122, 146, 70], [76, 104, 42], [138, 148, 82], [96, 128, 60]];
    for (let i = 0; i < 9500; i++) { const l = 0.006 + r() * 0.014; b.stroke(b.walk(r(), r(), r() * TAU, 2, l, 0.6), 1 + r() * 0.8, 1.0 + r() * 1.4, vary(r, C, 0.4), 0.95); }
  }],
  // trodden dry grass and straw
  straw: [2.6, 2.0, (b) => {
    const { S, r } = b, n = noise(S, 6, 5, 61), f = noise(S, 200, 2, 62, 0.8);
    b.fill((i) => { const v = 0.55 + n[i] * 0.5 + (f[i] - 0.5) * 0.4; return [n[i] * 0.9 + f[i] * 0.3, 112 * v, 94 * v, 64 * v, 1]; });
    const C = [[150, 138, 84], [122, 122, 66], [172, 154, 104], [96, 102, 54], [138, 114, 72], [84, 96, 50]];
    for (let i = 0; i < 5200; i++) { const l = 0.008 + r() * 0.02; b.stroke(b.walk(r(), r(), r() * TAU, 2, l, 0.6), 1 + r() * 0.9, 0.9 + r() * 1.3, vary(r, C, 0.4), 0.92); }
  }],
  snow: [3.8, 3.2, (b) => {
    const { S, r } = b, n = noise(S, 4, 4, 71), m = noise(S, 15, 4, 72), f = noise(S, 200, 3, 73, 0.8);
    b.fill((i) => { const v = 0.93 + (n[i] - 0.5) * 0.1 + (m[i] - 0.5) * 0.09 + (f[i] - 0.5) * 0.07; return [n[i] * 3 + m[i] * 1.6 + f[i] * 0.5, 236 * v, 241 * v, 249 * v, 0.82 + (f[i] - 0.5) * 0.5]; });
    for (let i = 0; i < 1500; i++) b.stone(r(), r(), 1.5 + r() ** 2 * 6, 3 + r() * 0.8, vary(r, [[232, 238, 247], [240, 244, 250]], 0.04), 0.7);
  }],
  // walked-on snow: grey, icy, with grit and bare ground showing through
  slush: [3.0, 2.6, (b) => {
    const { S, r } = b, n = noise(S, 7, 5, 81, 0.6), m = noise(S, 30, 3, 82), f = noise(S, 200, 2, 83, 0.8);
    b.fill((i) => { const k = clamp((n[i] - 0.36) * 5), v = 0.86 + (m[i] - 0.5) * 0.3 + (f[i] - 0.5) * 0.14, c = mixc([112, 104, 96], [204, 211, 221], k); return [k * 1.6 + m[i] * 1.2 + f[i] * 0.3, c[0] * v, c[1] * v, c[2] * v, 0.42 + k * 0.32 + (f[i] - 0.5) * 0.3]; });
    for (let i = 0; i < 2600; i++) b.stone(r(), r(), 1.3 + r() ** 2 * 3.6, 1.6 + r() * 1.2, vary(r, [[120, 112, 104], [92, 86, 82], [150, 142, 134], [200, 206, 216]], 0.3), 0.45);
  }],
  // concrete paving slabs
  pave: [2.4, 2.4, (b) => {
    const { S, r } = b, n = noise(S, 6, 5, 91), f = noise(S, 220, 2, 92, 0.8), G = 4, t = Array.from({ length: G * G }, () => [0.88 + r() * 0.2, (r() - 0.5) * 0.4, (r() - 0.5) * 1.4, (r() - 0.5) * 1.4]);
    b.fill((i, x, y) => {
      const u = (x / S) * G, v = (y / S) * G, p = t[(v | 0) * G + (u | 0)], a = u % 1, q = v % 1, e = Math.min(a, 1 - a, q, 1 - q) * S / G, k = clamp((e - 3 * b.k - n[i] * 3 * b.k) / (4 * b.k)), g = (0.76 + n[i] * 0.34 + (f[i] - 0.5) * 0.2) * p[0] * (0.42 + 0.58 * k);
      return [k * 2.4 + p[1] + (a - 0.5) * p[2] * 0.3 + (q - 0.5) * p[3] * 0.3 + n[i] * 0.4 + f[i] * 0.35, 158 * g, 153 * g, 144 * g, 0.94];
    });
    for (let i = 0; i < 4200; i++) b.stone(r(), r(), 1.1 + r() ** 2 * 1.6, 2.6 + r() * 0.5, vary(r, [[146, 140, 130], [118, 114, 108], [170, 164, 152]], 0.3), 0.6, 0.25);
    for (let i = 0; i < 4; i++) b.stroke(b.walk(r(), r(), r() * TAU, 14, 0.014, 0.8), 1.8, -1.6, [62, 58, 53], 0.8);
  }]
};
const baked = new Map();
function layer(name, low) {
  const id = name + (low ? '-low' : ''); if (baked.has(id)) return baked.get(id);
  const [size, relief, paint] = LAYERS[name], b = new Bake(low ? 512 : 1024, name.length * 977 + name.charCodeAt(0)); paint(b);
  const [map, nrm] = b.textures(relief, low ? 2 : 8), out = { map, nrm, scale: 1 / size }; baked.set(id, out); return out;
}
let drift = null; // four unrelated slow noises, stretched to use the full range
export function driftTex() {
  if (drift) return drift; const S = 256, d = new Uint8Array(S * S * 4);
  [0, 1, 2, 3].forEach((c) => { const n = noise(S, [4, 6, 5, 9][c], 6, 300 + c, 0.55); for (let i = 0; i < n.length; i++) d[i * 4 + c] = clamp((n[i] - 0.5) * 2.1 + 0.5) * 255; });
  return drift = tex(d, S, false, 2);
}

// a, b: base and second layer. cover: how much of b shows, vary: how patchy, wall: extra along walls,
// wear: extra on tracks, macro: slow brightness drift, depth: parallax in metres, wet: rough pools of water
const SURFACES = {
  asphalt: { a: 'asphalt', b: 'grit', cover: -0.42, vary: 1.1, wall: 0.95, wear: 0, macro: 0.34, depth: 0.008, wet: 1, stain: 0.45, grime: 0.3, litter: { stone: [0x8c857a, 0.16, 0.7], tuft: [0x7d8248, 0, 0.5], leaf: [0x8a6a3a, 0.03, 0.3] }, decals: 'road' },
  sand: { a: 'sand', b: 'hardpan', cover: -0.12, vary: 1.5, wall: -0.45, wear: 0.7, macro: 0.2, depth: 0.014, wet: 0.7, stain: 0.12, grime: 0.12, litter: { stone: [0xb59a78, 0.3, 0.75], tuft: [0xb09a5a, 0.05, 0.4], leaf: [0x9a7b4a, 0.03, 0.15] }, decals: 'soft' },
  dirt: { a: 'dirt', b: 'straw', cover: -0.18, vary: 1.5, wall: 0.45, wear: -0.7, macro: 0.32, depth: 0.014, wet: 1, stain: 0.3, grime: 0.2, litter: { stone: [0x8f8678, 0.3, 0.6], tuft: [0x7c8a44, 0.14, 0.85], leaf: [0x8c6c3c, 0.12, 0.4] }, decals: 'soft' },
  snow: { a: 'snow', b: 'slush', cover: -0.42, vary: 1.2, wall: -0.5, wear: 1.15, macro: 0.07, depth: 0.02, wet: 0.5, stain: 0.08, grime: 0.05, litter: { stone: [0xe4ebf4, 0.2, 0.5], tuft: [0xa2946a, 0.04, 0.3], leaf: [0x7c6242, 0.03, 0.12] }, decals: 'snow' },
  grass: { a: 'grass', b: 'dirt', cover: -0.55, vary: 1.1, wall: 0.35, wear: 0, macro: 0.3, depth: 0.012, wet: 0.6, stain: 0.1, grime: 0.1 },
  pave: { a: 'pave', b: 'grit', cover: -0.62, vary: 1.0, wall: 0.7, wear: 0, macro: 0.22, depth: 0.005, wet: 0.8, stain: 0.35, grime: 0.3 }
};
const surfaceOf = (key, theme) => ({ ...(SURFACES[key] || SURFACES.asphalt), ...(theme?.ground || {}) });

const GLSL_COMMON = `
uniform sampler2D gA, gAn, gB, gBn, gNoise, gMask; uniform vec4 gMaskT, gBlend, gLook; uniform vec3 gScale; uniform vec2 gWet;
varying vec3 vGW, vGN; varying float vGUp;
const mat2 gRot = mat2(0.8, 0.6, -0.6, 0.8);
vec3 gNormal; float gRough;`;
const GLSL_MAP = `
{
  vec2 P = vGUp > 0.5 ? vGW.xz : vec2(vGW.x + vGW.z, vGW.y); float dist = distance(vGW, cameraPosition);
  vec4 nz = texture2D(gNoise, P * 0.043), nw = texture2D(gNoise, P * 0.0117 + 0.37), mk = texture2D(gMask, vGW.xz * gMaskT.xy + gMaskT.zw);
  vec2 ua = P * gScale.x;
#ifdef GROUND_HIGH
  vec3 V = normalize(cameraPosition - vGW);
  ua -= V.xz / max(V.y, 0.3) * (0.55 - texture2D(gA, ua).a) * gScale.z * gScale.x * (1.0 - smoothstep(3.0, 12.0, dist));
#endif
  vec2 u2 = gRot * P * gScale.x * 0.37 + 0.31, ub = P.yx * gScale.y + 0.17;
  vec4 a = texture2D(gA, ua), a2 = texture2D(gA, u2), an = texture2D(gAn, ua), b = texture2D(gB, ub), bn = texture2D(gBn, ub);
  // the larger copy takes over in the distance and in patches, so no repeat can be seen
  float far = max(smoothstep(0.55, 0.9, nw.a) * 0.45, smoothstep(6.0, 40.0, dist) * 0.6);
  vec3 col = mix(a.rgb, a2.rgb, far); vec2 nA = an.xy * 2.0 - 1.0; float hA = mix(a.a, a2.a, far);
#ifdef GROUND_HIGH
  vec4 a2n = texture2D(gAn, u2); nA = mix(nA, (a2n.xy * 2.0 - 1.0) * gRot, far * 0.8);
#endif
  float cover = gBlend.x + (nz.r * 0.6 + nw.g * 0.4 - 0.5) * gBlend.y + mk.r * gBlend.z + mk.g * gBlend.w;
  float k = smoothstep(0.0, 0.34, cover + (b.a - hA) * 0.55 + 0.1);
  col = mix(col, b.rgb, k); vec2 n = mix(nA, (bn.yx * 2.0 - 1.0), k); float h = mix(hA, b.a, k), cav = mix(an.a, bn.a, k); gRough = mix(an.b, bn.b, k);
  col *= mix(1.0, cav, 0.75 * (1.0 - smoothstep(8.0, 30.0, dist)));
  col *= 1.0 + (nw.b - 0.5) * gLook.x + (nz.a - 0.5) * gLook.x * 0.6;
  col *= mix(vec3(1.0), vec3(1.05, 1.0, 0.93), (nw.r - 0.5) * 1.4);
  col *= 1.0 - mk.g * gLook.y * (0.6 + nz.b * 0.8); col *= 1.0 - mk.r * mk.r * gLook.z;
  // water settles in the low parts first
  float pool = mk.b * 1.1 + (nz.g - 0.5) * 0.4 + (texture2D(gNoise, P * 0.19).b - 0.5) * 0.42 - 0.34, damp = smoothstep(-0.12, 0.22, pool) * step(0.02, mk.b) * gWet.x, wet = smoothstep(0.2, 0.27, pool - (h - 0.5) * 0.3) * gWet.x;
  col *= mix(1.0, 0.58, damp); col = mix(col, col * vec3(0.62, 0.68, 0.74), wet); gRough = mix(gRough * mix(1.0, 0.86, damp), 0.045, wet); n *= 1.0 - wet * 0.985;
  n *= 1.0 - smoothstep(18.0, 70.0, dist) * 0.65;
  gNormal = vec3(n.x, sqrt(max(0.05, 1.0 - dot(n, n))), n.y);
  diffuseColor.rgb *= col;
}`;

// Material for any flat surface. g: result of Ground.begin(); key: surface name
export function groundMaterial(g, key, o = {}) {
  const s = surfaceOf(key, o.theme), A = layer(s.a, g.low), B = layer(s.b, g.low);
  const m = new THREE.MeshStandardMaterial({ color: o.color ?? 0xffffff, roughness: o.rough ?? 0.97, metalness: 0, envMapIntensity: o.env ?? 0.6 });
  const U = { gA: { value: A.map }, gAn: { value: A.nrm }, gB: { value: B.map }, gBn: { value: B.nrm }, gNoise: { value: driftTex() }, gMask: g.mask, gMaskT: g.maskT, gBlend: { value: new THREE.Vector4(s.cover, s.vary, s.wall, s.wear) }, gLook: { value: new THREE.Vector4(s.macro, s.stain, s.grime, 0) }, gScale: { value: new THREE.Vector3(A.scale, B.scale, s.depth) }, gWet: { value: new THREE.Vector2(s.wet, 0) } };
  if (!g.low) m.defines = { ...m.defines, GROUND_HIGH: '' };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGW, vGN; varying float vGUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGW = (modelMatrix * vec4(transformed, 1.0)).xyz; vGN = (modelMatrix * vec4(objectNormal, 0.0)).xyz; vGUp = abs(vGN.y);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + GLSL_COMMON).replace('#include <map_fragment>', GLSL_MAP)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * gRough;')
      .replace('#include <normal_fragment_maps>', 'if (vGUp > 0.5) normal = normalize((viewMatrix * vec4(normalize(normalize(vGN) * gNormal.y + vec3(gNormal.x, 0.0, gNormal.z)), 0.0)).xyz);');
  };
  m.customProgramCacheKey = () => 'ground' + (g.low ? 0 : 1);
  return m;
}
// Road paint that has worn off the high stones and in patches.
export function wornPaint(g, m, key = 'asphalt') {
  const A = layer(SURFACES[key]?.a || 'asphalt', g.low);
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { gA: { value: A.map }, gNoise: { value: driftTex() }, gS: { value: A.scale } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vGP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGP = (modelMatrix * vec4(transformed, 1.0)).xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D gA, gNoise; uniform float gS; varying vec2 vGP;')
      .replace('#include <map_fragment>', 'vec4 gt = texture2D(gA, vGP * gS); float gw = texture2D(gNoise, vGP * 0.21).r * 0.7 + texture2D(gNoise, vGP * 0.031).g * 0.5;\ndiffuseColor.a *= smoothstep(0.24, 0.5, gw + gt.a * 0.35 - 0.12) * (0.78 + 0.22 * gt.a); diffuseColor.rgb *= 0.72 + gt.a * 0.42;');
  };
  m.customProgramCacheKey = () => 'groundpaint'; return m;
}

// ---------------------------------------------------------------- decals
// Sixteen drawings on one sheet; c paints colour, h paints height (mid grey = flat).
const line = (g, p, w, st) => { g.strokeStyle = st; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.stroke(); };
const dots = (g, r, n, R, s0, s1, col) => { for (let i = 0; i < n; i++) { const a = r() * TAU, d = R * Math.sqrt(r()); g.fillStyle = col(); g.beginPath(); g.ellipse(256 + Math.cos(a) * d, 256 + Math.sin(a) * d, s0 + r() * s1, (s0 + r() * s1) * 0.8, r() * 3, 0, 7); g.fill(); } };
const wander = (r, x, y, a, n, st, tn) => { const p = [[x, y]]; for (let i = 0; i < n; i++) { a += (r() - 0.5) * tn; x += Math.cos(a) * st; y += Math.sin(a) * st; if (x < 14 || x > 498 || y < 14 || y > 498) break; p.push([x, y]); } return p; };
const blob = (g, r, R, st) => { const q = g.createRadialGradient(256, 256, 0, 256, 256, R); st.forEach(([t, c]) => q.addColorStop(t, c)); g.fillStyle = q; g.beginPath(); for (let i = 0; i <= 40; i++) { const a = (i / 40) * TAU, d = R * (0.82 + 0.1 * Math.sin(a * 3 + r) + 0.07 * Math.sin(a * 7 + r * 2)); g.lineTo(256 + Math.cos(a) * d, 256 + Math.sin(a) * d); } g.fill(); };
const PAINT = {
  crack: (c, h, r) => { for (let i = 0; i < 2 + r() * 2; i++) { const p = wander(r, 20 + r() * 60, 80 + r() * 350, (r() - 0.5) * 0.7, 34, 15, 0.9); const br = [p]; for (let j = 5; j < p.length; j += 5) if (r() < 0.7) br.push(wander(r, ...p[j], r() * TAU, 9, 12, 1)); br.forEach((q, j) => { const w = j ? 2 : 4; line(c, q, w + 5, 'rgba(120,112,98,0.28)'); line(c, q, w, 'rgba(20,18,16,0.92)'); line(h, q, w + 6, 'rgb(105,105,105)'); line(h, q, w, 'rgb(20,20,20)'); }); } },
  tar: (c, h, r) => { for (let i = 0; i < 2; i++) { const p = wander(r, 16, 120 + r() * 270, (r() - 0.5) * 0.4, 40, 14, 0.5); line(c, p, 15, 'rgba(18,18,19,0.9)'); line(c, p, 7, 'rgba(30,30,32,0.9)'); line(h, p, 16, 'rgb(170,170,170)'); line(h, p, 7, 'rgb(190,190,190)'); } },
  patch: (c, h, r) => { const x = 60 + r() * 30, y = 90 + r() * 40, w = 512 - x * 2, d = 512 - y * 2; c.fillStyle = 'rgba(44,44,46,0.72)'; c.fillRect(x, y, w, d); c.strokeStyle = 'rgba(16,16,17,0.95)'; c.lineWidth = 9; c.strokeRect(x, y, w, d); h.fillStyle = 'rgb(150,150,150)'; h.fillRect(x, y, w, d); h.strokeStyle = 'rgb(60,60,60)'; h.lineWidth = 5; h.strokeRect(x, y, w, d); for (let i = 0; i < 5200; i++) { const X = x + r() * w, Y = y + r() * d, v = 40 + r() * 70; c.fillStyle = `rgba(${v},${v},${v},0.6)`; c.fillRect(X, Y, 3, 3); h.fillStyle = `rgba(${v * 2},${v * 2},${v * 2},0.5)`; h.fillRect(X, Y, 3, 3); } },
  manhole: (c, h) => { const ring = (g, R, f) => { g.fillStyle = f; g.beginPath(); g.arc(256, 256, R, 0, 7); g.fill(); }; ring(c, 236, 'rgba(58,56,54,0.8)'); ring(c, 206, 'rgba(22,21,20,1)'); ring(c, 198, 'rgba(84,80,76,1)'); ring(h, 236, 'rgb(140,140,140)'); ring(h, 206, 'rgb(40,40,40)'); ring(h, 198, 'rgb(130,130,130)'); for (let x = -7; x <= 7; x++) for (let y = -7; y <= 7; y++) { if (Math.hypot(x, y) > 6.9) continue; const X = 256 + x * 26, Y = 256 + y * 26, v = (x + y) & 1; for (const [g, a] of [[c, v ? 'rgba(122,117,110,1)' : 'rgba(104,99,94,1)'], [h, 'rgb(215,215,215)']]) { g.fillStyle = a; v ? g.fillRect(X - 9, Y - 3.5, 18, 7) : g.fillRect(X - 3.5, Y - 9, 7, 18); } } for (const s of [-1, 1]) { ring2(c, 256 + s * 150, 'rgba(12,12,12,1)'); ring2(h, 256 + s * 150, 'rgb(20,20,20)'); } },
  grate: (c, h) => { c.fillStyle = 'rgba(70,68,66,1)'; c.fillRect(46, 126, 420, 260); h.fillStyle = 'rgb(170,170,170)'; h.fillRect(46, 126, 420, 260); for (let i = 0; i < 13; i++) for (let j = 0; j < 2; j++) { c.fillStyle = 'rgba(8,8,9,1)'; c.fillRect(66 + i * 30, 146 + j * 116, 17, 102); h.fillStyle = 'rgb(20,20,20)'; h.fillRect(66 + i * 30, 146 + j * 116, 17, 102); } c.strokeStyle = 'rgba(28,27,26,0.9)'; c.lineWidth = 8; c.strokeRect(42, 122, 428, 268); },
  oil: (c, h, r) => { blob(c, r() * 9, 205, [[0, 'rgba(12,11,11,0.72)'], [0.55, 'rgba(18,16,15,0.5)'], [1, 'rgba(24,22,20,0)']]); dots(c, r, 60, 235, 2, 8, () => `rgba(16,14,13,${0.3 + r() * 0.4})`); },
  skid: (c, h, r) => { for (const y of [170, 342]) { const b = (r() - 0.5) * 90; for (let i = 0; i < 5; i++) { const q = c.createLinearGradient(0, 0, 512, 0); q.addColorStop(0, 'rgba(14,13,13,0)'); q.addColorStop(0.35, 'rgba(14,13,13,0.42)'); q.addColorStop(0.8, 'rgba(14,13,13,0.34)'); q.addColorStop(1, 'rgba(14,13,13,0)'); c.strokeStyle = q; c.lineWidth = 6; c.beginPath(); c.moveTo(4, y + i * 9); c.quadraticCurveTo(256, y + b + i * 9, 508, y + b * 0.6 + i * 9); c.stroke(); } } },
  leaves: (c, h, r) => { for (let i = 0; i < 46; i++) { const a = r() * TAU, d = 220 * r() ** 0.8, x = 256 + Math.cos(a) * d, y = 256 + Math.sin(a) * d, t = r() * TAU, L = 11 + r() * 12, col = [[132, 92, 44], [104, 70, 38], [150, 116, 58], [92, 84, 44], [122, 60, 34]][(r() * 5) | 0]; for (const [g, f, o] of [[c, 'rgba(10,9,8,0.35)', 3], [c, `rgba(${col},0.96)`, 0], [h, 'rgb(205,205,205)', 0]]) { g.save(); g.translate(x + o, y + o); g.rotate(t); g.fillStyle = f; g.beginPath(); g.moveTo(-L, 0); g.quadraticCurveTo(-L * 0.2, -L * 0.62, L, 0); g.quadraticCurveTo(-L * 0.2, L * 0.62, -L, 0); g.fill(); if (!o) { g.strokeStyle = g === c ? 'rgba(52,34,18,0.7)' : 'rgb(235,235,235)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-L, 0); g.lineTo(L, 0); g.stroke(); } g.restore(); } } },
  tyre: (c, h, r, t) => { for (const x of [138, 374]) { const q = c.createLinearGradient(0, 0, 0, 512); for (const [s, a] of [[0, 0], [0.12, 1], [0.88, 1], [1, 0]]) q.addColorStop(s, `rgba(${t.dark},${a * 0.45})`); c.fillStyle = q; c.fillRect(x - 40, 0, 80, 512); for (let i = 0; i < 32; i++) { const y = 26 + i * 14.8, f = Math.min(1, i / 5, (31 - i) / 5); for (const s of [-1, 1]) { line(h, [[x + s * 6, y], [x + s * 36, y + 13]], 7, `rgba(30,30,30,${f})`); line(c, [[x + s * 6, y], [x + s * 36, y + 13]], 6, `rgba(${t.dark},${f * 0.6})`); } } for (const s of [-46, 46]) { line(h, [[x + s, 60], [x + s, 452]], 9, 'rgba(205,205,205,0.8)'); line(c, [[x + s, 60], [x + s, 452]], 6, `rgba(${t.light},0.35)`); } } },
  steps: (c, h, r, t) => { for (let i = 0; i < 7; i++) { const x = 256 + (i % 2 ? 42 : -42) + (r() - 0.5) * 16, y = 42 + i * 70, a = (r() - 0.5) * 0.3; for (const [g, fill, hole] of [[c, `rgba(${t.dark},0.52)`, `rgba(${t.dark},0.5)`], [h, 'rgb(62,62,62)', 'rgb(20,20,20)']]) { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = fill; g.beginPath(); g.ellipse(0, -12, 15, 24, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(0, 24, 12, 14, 0, 0, 7); g.fill(); g.fillStyle = hole; for (let j = 0; j < 5; j++) g.fillRect(-11, -30 + j * 9, 22, 4); for (let j = 0; j < 3; j++) g.fillRect(-9, 16 + j * 7, 18, 3); g.restore(); } h.strokeStyle = 'rgba(190,190,190,0.7)'; h.lineWidth = 4; h.beginPath(); h.ellipse(x, y + 2, 21, 42, a, 0, 7); h.stroke(); } },
  twigs: (c, h, r) => { for (let i = 0; i < 15; i++) { const p = wander(r, 90 + r() * 330, 90 + r() * 330, r() * TAU, 5, 9 + r() * 14, 0.5), w = 2.5 + r() * 4; line(c, p.map(([x, y]) => [x + 3, y + 3]), w, 'rgba(10,9,8,0.35)'); line(c, p, w, ['rgba(92,68,44,0.97)', 'rgba(116,92,62,0.97)', 'rgba(70,54,38,0.97)'][(r() * 3) | 0]); line(h, p, w, 'rgb(215,215,215)'); } },
  pebbles: (c, h, r, t) => { for (let i = 0; i < 170; i++) { const a = r() * TAU, d = 225 * r() ** 0.7, x = 256 + Math.cos(a) * d, y = 256 + Math.sin(a) * d, s = 3 + r() ** 3 * 17, v = 0.7 + r() * 0.5, k = t.stone.map((q) => q * v), an = r() * 3; for (const [g, f, o] of [[c, 'rgba(10,9,8,0.4)', s * 0.22], [c, `rgba(${k},1)`, 0]]) { g.fillStyle = f; g.beginPath(); g.ellipse(x + o, y + o, s, s * 0.76, an, 0, 7); g.fill(); } const q = h.createRadialGradient(x, y, 0, x, y, s); q.addColorStop(0, 'rgb(255,255,255)'); q.addColorStop(0.7, 'rgb(205,205,205)'); q.addColorStop(1, 'rgb(128,128,128)'); h.fillStyle = q; h.beginPath(); h.ellipse(x, y, s, s * 0.76, an, 0, 7); h.fill(); } },
  bare: (c, h, r) => { blob(c, r() * 9, 220, [[0, 'rgba(92,82,70,0.85)'], [0.6, 'rgba(104,95,84,0.7)'], [1, 'rgba(130,124,118,0)']]); dots(c, r, 420, 190, 1.5, 5, () => { const v = 60 + r() * 100; return `rgba(${v},${v * 0.92},${v * 0.82},0.85)`; }); dots(h, r, 420, 190, 1.5, 5, () => 'rgba(200,200,200,0.8)'); },
  ice: (c, h, r) => { blob(c, r() * 9, 225, [[0, 'rgba(148,176,202,0.75)'], [0.7, 'rgba(170,194,216,0.6)'], [1, 'rgba(210,224,238,0)']]); for (let i = 0; i < 9; i++) line(c, wander(r, 256, 256, r() * TAU, 12, 15, 0.7), 1.6, 'rgba(238,246,255,0.7)'); },
  brass: (c, h, r) => { for (let i = 0; i < 26; i++) { const x = 130 + r() * 250, y = 130 + r() * 250, a = r() * TAU, L = 9, p = [[x, y], [x + Math.cos(a) * L, y + Math.sin(a) * L]]; line(c, p.map(([u, v]) => [u + 2, v + 2]), 5, 'rgba(8,7,6,0.4)'); line(c, p, 4.5, 'rgba(190,148,66,1)'); line(c, p, 1.4, 'rgba(246,216,140,1)'); line(h, p, 4.5, 'rgb(225,225,225)'); } }
};
function ring2(g, x, f) { g.fillStyle = f; g.beginPath(); g.arc(x, 256, 9, 0, 7); g.fill(); }
// [drawing, size in metres, how often, needs room]
const DECALS = {
  road: { tone: { dark: '26,24,22', light: '150,146,138', stone: [128, 122, 114] }, list: [['crack', 3.4, 5], ['crack', 2.6, 5], ['crack', 4.2, 4], ['crack', 3, 4], ['tar', 4, 3], ['tar', 3.2, 3], ['patch', 3, 2.4], ['patch', 2.2, 2], ['manhole', 0.86, 0.9], ['grate', 0.8, 0.9], ['oil', 1.7, 4], ['oil', 1.1, 3], ['skid', 5, 2.4], ['leaves', 1.6, 2.5], ['pebbles', 1.4, 4], ['brass', 0.9, 1.6]] },
  soft: { tone: { dark: '74,56,38', light: '214,190,150', stone: [158, 138, 112] }, list: [['tyre', 3.4, 5], ['tyre', 3.4, 5], ['steps', 2.5, 6], ['steps', 2.5, 6], ['pebbles', 1.5, 6], ['pebbles', 2.2, 5], ['pebbles', 1.1, 5], ['twigs', 1.3, 4], ['twigs', 1.7, 3], ['leaves', 1.4, 2], ['brass', 0.9, 2], ['crack', 2.6, 2], ['oil', 1.3, 0.8], ['pebbles', 1.8, 4], ['steps', 2.5, 4], ['twigs', 1, 2]] },
  snow: { tone: { dark: '128,142,164', light: '250,252,255', stone: [116, 110, 106] }, list: [['tyre', 3.4, 6], ['tyre', 3.4, 6], ['steps', 2.5, 8], ['steps', 2.5, 8], ['steps', 2.5, 6], ['bare', 2, 3], ['bare', 1.4, 3], ['bare', 2.8, 2], ['ice', 2.4, 3], ['ice', 1.6, 3], ['twigs', 1.3, 3], ['pebbles', 1.3, 2.5], ['twigs', 1, 2], ['brass', 0.9, 1.4], ['leaves', 1.2, 0.8], ['pebbles', 1.8, 1.5]] }
};
const sheets = new Map();
function decalSheet(kind, low) {
  const id = kind + (low ? '-low' : ''); if (sheets.has(id)) return sheets.get(id);
  const cell = low ? 256 : 512, S = cell * 4, mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c; }, C = mk(), H = mk(), c = C.getContext('2d'), h = H.getContext('2d', { willReadFrequently: true }), { list, tone } = DECALS[kind], r = rng(kind.length * 71);
  h.fillStyle = 'rgb(128,128,128)'; h.fillRect(0, 0, S, S);
  list.forEach(([n], i) => { for (const g of [c, h]) { g.save(); g.setTransform(cell / 512, 0, 0, cell / 512, (i % 4) * cell, ((i / 4) | 0) * cell); g.beginPath(); g.rect(0, 0, 512, 512); g.clip(); } PAINT[n](c, h, r, tone); c.restore(); h.restore(); });
  const src = h.getImageData(0, 0, S, S).data, N = new Uint8Array(S * S * 4), at = (x, y) => src[(clamp(y, 0, S - 1) * S + clamp(x, 0, S - 1)) * 4] / 255, q = low ? 1.6 : 2.6;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const nx = (at(x - 1, y) - at(x + 1, y)) * q, ny = (at(x, y + 1) - at(x, y - 1)) * q, l = 1 / Math.sqrt(nx * nx + ny * ny + 1), i = ((S - 1 - y) * S + x) * 4; N[i] = (nx * l * 0.5 + 0.5) * 255; N[i + 1] = (ny * l * 0.5 + 0.5) * 255; N[i + 2] = (l * 0.5 + 0.5) * 255; N[i + 3] = 255; }
  const map = new THREE.CanvasTexture(C); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = low ? 4 : 8; const nrm = tex(N, S, false, low ? 2 : 6);
  const out = { map, nrm }; sheets.set(id, out); return out;
}

// ---------------------------------------------------------------- the ground of one map
export class Ground {
  constructor(low, theme, W, D) {
    this.low = low; this.theme = theme; this.key = theme.floorTex || 'asphalt'; this.s = surfaceOf(this.key, theme); this.pools = []; this.time = { value: 0 };
    this.X = W + 5; this.Z = D + 5; const blank = tex(new Uint8Array(4), 1, false, 1);
    this.mask = { value: blank }; this.maskT = { value: new THREE.Vector4(0.5 / this.X, 0.5 / this.Z, 0.5, 0.5) };
  }
  material(key = this.key, o = {}) { return groundMaterial(this, key, { theme: key === this.key ? this.theme : null, ...o }); }
  pool(x, z, rx, rz, rot) { this.pools.push([x, z, rx, rz, rot]); }

  // rects: solid things standing on the ground. slabs: flat raised pieces (roads, pavements)
  finish(rects, slabs, seed, group) {
    const S = this.low ? 512 : 1024, r = rng(seed), { X, Z } = this, sx = S / (2 * X), sz = S / (2 * Z), n = S * S, open = [];
    const cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d', { willReadFrequently: true });
    const plane = (draw) => { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = '#000'; g.fillRect(0, 0, S, S); g.setTransform(sx, 0, 0, sz, S / 2, S / 2); draw(); const d = g.getImageData(0, 0, S, S).data, o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = d[i * 4] / 255; return o; };
    const boxes = (l, c) => { g.fillStyle = c; for (const b of l) g.fillRect(b.minX, b.minZ, b.maxX - b.minX, b.maxZ - b.minZ); };
    const trails = this.paths || [], solid = plane(() => boxes(rects, '#fff')), flat = slabs.length || trails.length ? plane(() => { boxes(slabs, '#fff'); g.strokeStyle = '#fff'; for (const p of trails) { g.lineWidth = p.w * 0.9; g.lineJoin = 'round'; g.beginPath(); for (const q of p.line) g.lineTo(q[0], q[1]); g.stroke(); } }) : new Float32Array(n);
    const near = edgeBlur(solid, S, Math.max(2, Math.round(0.9 * sx)), Math.max(2, Math.round(0.9 * sz)));
    // wear: paths between random open points, plus soft stains
    const lake = this.lake, free = (x, z, m) => { if (lake && lake.reach(x, z) > -m - 0.6) return false; for (let i = 0; i < 9; i++) { const u = Math.round((x + ((i % 3) - 1) * m) * sx + S / 2), v = Math.round((z + (((i / 3) | 0) - 1) * m) * sz + S / 2); if (u < 0 || v < 0 || u >= S || v >= S || solid[v * S + u] > 0.3) return false; } return Math.abs(x) < X - 5 && Math.abs(z) < Z - 5; };
    for (let i = 0; i < 4000 && open.length < 900; i++) { const x = (r() * 2 - 1) * X, z = (r() * 2 - 1) * Z; if (free(x, z, 0.5)) open.push([x, z]); }
    const wear = plane(() => {
      g.lineCap = g.lineJoin = 'round'; const trails = Math.min(26, 8 + Math.round((X * Z) / 260));
      for (let i = 0; i < trails; i++) { let [x, z] = open[(r() * open.length) | 0] || [0, 0], a = r() * TAU; const pts = [[x, z]]; for (let j = 0; j < 40; j++) { a += (r() - 0.5) * 0.7; const nx = x + Math.cos(a) * 1.6, nz = z + Math.sin(a) * 1.6; if (!free(nx, nz, 0.4)) { a += 1.3; continue; } x = nx; z = nz; pts.push([x, z]); } for (const [w, al] of [[1.7, 0.1], [1.1, 0.14], [0.6, 0.16]]) { g.globalAlpha = al; line(g, pts, w, '#fff'); } }
      for (let i = 0; i < 70; i++) { const p = open[(r() * open.length) | 0]; if (!p) break; const R = 0.4 + r() * 1.6, q = g.createRadialGradient(p[0], p[1], 0, p[0], p[1], R); q.addColorStop(0, `rgba(255,255,255,${0.25 + r() * 0.45})`); q.addColorStop(1, 'rgba(255,255,255,0)'); g.globalAlpha = 1; g.fillStyle = q; g.fillRect(p[0] - R, p[1] - R, R * 2, R * 2); }
    });
    const pools = plane(() => { for (const [x, z, a, b, rot] of this.pools) { g.save(); g.translate(x, z); g.rotate(-rot); g.scale(a * 1.8, b * 1.8); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, '#fff'); q.addColorStop(0.25, '#e8e8e8'); q.addColorStop(1, '#000'); g.globalCompositeOperation = 'lighten'; g.fillStyle = q; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore(); } });
    const d = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { d[i * 4] = clamp(near[i] * 1.7) * 255; d[i * 4 + 1] = wear[i] * 255; d[i * 4 + 2] = pools[i] * 255; d[i * 4 + 3] = solid[i] > 0.2 ? 255 : flat[i] > 0.4 ? 128 : 0; }
    // the bank turns to bare earth, and nothing grows under water
    if (lake) for (let j = 0; j < S; j++) { const z = (j + 0.5 - S / 2) / sz; if (z < lake.minZ || z > lake.maxZ) continue; for (let i = 0; i < S; i++) { const x = (i + 0.5 - S / 2) / sx; if (x < lake.minX || x > lake.maxX) continue; const q = lake.reach(x, z), o = (j * S + i) * 4; if (q > -3.4) d[o] = Math.max(d[o], 255 * clamp((q + 3.4) / 3)); if (q > -0.5) d[o + 3] = 255; } }
    this.mask.value.dispose(); const t = tex(d, S, false, 2); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; this.mask.value = t;
    this.decals(group, r, open, free, slabs); this.litter(group, r);
  }

  decals(group, r, open, free, slabs) {
    const { list } = DECALS[this.s.decals] || DECALS.road, sheet = decalSheet(this.s.decals, this.low), total = list.reduce((a, l) => a + l[2], 0), used = [], P = [], U = [], I = [];
    const want = Math.min(this.low ? 90 : 190, Math.round((this.X * this.Z) / 11));
    for (const [x, z] of open) {
      if (used.length >= want) break; let q = r() * total, k = 0; while (k < list.length - 1 && (q -= list[k][2]) > 0) k++;
      const size = list[k][1] * (0.85 + r() * 0.35), R = size * 0.5; if (!free(x, z, R * 0.75) || used.some((u) => Math.hypot(u[0] - x, u[1] - z) < (u[2] + R) * 0.8)) continue; used.push([x, z, R]);
      let y = 0.008; for (const s of slabs) if (x > s.minX - R && x < s.maxX + R && z > s.minZ - R && z < s.maxZ + R) { if (s.bare) { y = -1; break; } if (x > s.minX + R && x < s.maxX - R && z > s.minZ + R && z < s.maxZ - R) y = Math.max(y, s.maxY + 0.006); else if (s.maxY > 0) { y = -1; break; } } if (y < 0) continue;
      const a = ['manhole', 'grate', 'patch'].includes(list[k][0]) ? ((r() * 4) | 0) * Math.PI / 2 : r() * TAU, c = Math.cos(a) * R, s = Math.sin(a) * R, b = P.length / 3, u = (k % 4) / 4, v = 1 - ((k / 4) | 0) / 4;
      P.push(x - c + s, y, z - s - c, x + c + s, y, z + s - c, x + c - s, y, z + s + c, x - c - s, y, z - s + c); U.push(u, v, u + 0.25, v, u + 0.25, v - 0.25, u, v - 0.25); I.push(b, b + 2, b + 1, b, b + 3, b + 2);
    }
    if (!I.length) return;
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); geo.setIndex(I);
    const m = new THREE.MeshStandardMaterial({ map: sheet.map, normalMap: sheet.nrm, transparent: true, depthWrite: false, roughness: 0.82, metalness: 0, envMapIntensity: 0.5, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    const mesh = new THREE.Mesh(geo, m); mesh.receiveShadow = true; mesh.renderOrder = -0.5; mesh.name = 'ground-decals'; group.add(mesh);
  }

  // Pebbles, weeds and leaves. One small patch of instances follows the camera and wraps round it,
  // so there is litter everywhere for the price of a few metres of it.
  litter(group, r) {
    const L = this.s.litter; if (!L) return; const R = this.low ? 9 : 14;
    const kinds = { stone: [stoneGeo(), this.low ? 700 : 2600, 0.008, 0.03], tuft: [tuftGeo(r, this.low ? 5 : 9), this.low ? 260 : 900, 0.5, 0.85], leaf: [leafGeo(), this.low ? 120 : 420, 0.7, 0.7] };
    for (const k of Object.keys(L)) {
      const [src, count, s0, s1] = kinds[k], [color, open, wall] = L[k], geo = new THREE.InstancedBufferGeometry(); for (const a of Object.keys(src.attributes)) geo.setAttribute(a, src.attributes[a]); geo.setIndex(src.index); geo.instanceCount = count;
      const a = new Float32Array(count * 4), b = new Float32Array(count * 2); for (let i = 0; i < count; i++) { a[i * 4] = r(); a[i * 4 + 1] = r(); a[i * 4 + 2] = r() * TAU; a[i * 4 + 3] = s0 + r() ** 3 * s1; b[i * 2] = r(); b[i * 2 + 1] = 0.65 + r() * 0.6; }
      geo.setAttribute('aP', new THREE.InstancedBufferAttribute(a, 4)); geo.setAttribute('aQ', new THREE.InstancedBufferAttribute(b, 2));
      const m = new THREE.MeshStandardMaterial({ color, roughness: 0.96, metalness: 0, envMapIntensity: 0.45, side: k === 'stone' ? THREE.FrontSide : THREE.DoubleSide, vertexColors: true, flatShading: k === 'stone' });
      const U = { gMask: this.mask, gMaskT: this.maskT, gNoise: { value: driftTex() }, uR: { value: R }, uD: { value: new THREE.Vector3(open, wall, k === 'tuft' ? 0.4 : 0.9) }, uTime: this.time };
      m.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, U);
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aP; attribute vec2 aQ; uniform sampler2D gMask, gNoise; uniform vec4 gMaskT; uniform float uR, uTime; uniform vec3 uD;')
          .replace('#include <beginnormal_vertex>', 'float lc = cos(aP.z), ls = sin(aP.z); vec3 objectNormal = vec3(normal.x * lc + normal.z * ls, normal.y, normal.z * lc - normal.x * ls);')
          .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb *= aQ.y;')
          .replace('#include <begin_vertex>', `vec2 lw = cameraPosition.xz + mod(aP.xy * uR * 2.0 - cameraPosition.xz + uR, uR * 2.0) - uR; vec4 lm = textureLod(gMask, lw * gMaskT.xy + gMaskT.zw, 0.0); float ln = textureLod(gNoise, lw * 0.06, 0.0).r;
            float lk = aP.w * (1.0 - smoothstep(0.72, 1.0, distance(lw, cameraPosition.xz) / uR)) * step(lm.a, uD.z) * step(aQ.x, (uD.x + smoothstep(0.15, 0.8, lm.r) * uD.y) * smoothstep(0.2, 0.7, ln) * 1.6);
            vec3 transformed = vec3(position.x * lc + position.z * ls, position.y, position.z * lc - position.x * ls) * lk; transformed.xz += lw;
            ${k === 'tuft' ? 'transformed.xz += vec2(sin(uTime * 1.7 + lw.x * 0.8 + lw.y * 0.5), cos(uTime * 1.3 + lw.y)) * 0.035 * position.y * position.y * 9.0 * lk;' : ''}`);
      };
      m.customProgramCacheKey = () => 'litter-' + k;
      const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.name = 'ground-litter'; group.add(mesh);
    }
  }
  // Baked pictures are kept in memory so a map loads fast again; only their copies on the graphics card go.
  dispose() {
    this.mask.value.dispose(); drift?.dispose();
    for (const l of [...baked.values(), ...sheets.values()]) { l.map.dispose(); l.nrm.dispose(); }
  }
}
// distance-like falloff outside solid areas
function edgeBlur(a, S, Rx, Rz) {
  for (let pass = 0; pass < 2; pass++) for (const v of [0, 1]) { const o = new Float32Array(S * S), st = v ? S : 1, ln = v ? 1 : S, R = v ? Rz : Rx, w = R * 2 + 1; for (let l = 0; l < S; l++) { const b = l * ln; let s = 0; for (let i = -R; i <= R; i++) s += a[b + clamp(i, 0, S - 1) * st]; for (let i = 0; i < S; i++) { o[b + i * st] = s / w; s += a[b + Math.min(S - 1, i + R + 1) * st] - a[b + Math.max(0, i - R) * st]; } } a = o; }
  return a;
}
const white = (g, f) => { const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const v = f ? f(p.getX(i), p.getY(i), p.getZ(i)) : 1; c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = v; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
function stoneGeo() {
  const g = new THREE.IcosahedronGeometry(1, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), q = 0.82 + 0.3 * Math.abs(Math.sin(x * 5.1 + y * 3.7 + z * 7.3)); p.setXYZ(i, x * q * 1.15, y * q * 0.62 + 0.3, z * q * 0.85); } g.computeVertexNormals(); return white(g, (x, y) => 0.72 + y * 0.32);
}
function tuftGeo(r, blades) {
  const P = [], N = [], C = []; for (let i = 0; i < blades; i++) { const a = (i / blades) * TAU + r(), l = 0.16 + r() * 0.2, w = 0.006 + r() * 0.005, b = 0.05 + r() * 0.13, x = Math.cos(a), z = Math.sin(a), px = -z * w, pz = x * w, o = 0.015 + r() * 0.02, pt = (t, s, c) => { const d = o + b * t * t; P.push(x * d + px * s, l * t * (1 - t * 0.15), z * d + pz * s); N.push(x * 0.35, 0.94, z * 0.35); C.push(c, c, c * 0.9); }; pt(0, -1, 0.42); pt(0, 1, 0.42); pt(0.55, 0.8, 0.85); pt(0, -1, 0.42); pt(0.55, 0.8, 0.85); pt(0.55, -0.8, 0.85); pt(0.55, -0.8, 0.85); pt(0.55, 0.8, 0.85); pt(1, 0, 1.15); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g;
}
function leafGeo() { // a slightly curled leaf
  const g = new THREE.BufferGeometry(), s = 0.05, V = [[-1, 0.12, 0], [0, 0.1, 0.42], [0, 0.02, 0], [1, 0.3, 0], [0, 0.1, -0.42]], T = [0, 1, 2, 1, 3, 2, 0, 2, 4, 2, 3, 4], P = T.flatMap((i) => V[i].map((v) => v * s)); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); return white(g, (x) => 0.85 + x * 4);
}

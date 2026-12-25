// Map construction kit: procedural canvas textures (with generated normal and
// roughness maps), themed sky dome with clouds, weather, and a MapBuilder that
// collects static geometry per material (merged into one mesh each), detailed
// instanced containers/crates, explosive barrels, props, colliders, minimap
// rects and spawn points.
import * as THREE from 'three';
import { shapeProps } from './hitshapes.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Ground, wornPaint } from './ground.js';
import { Lake, lakeMeshes, floorAround } from './lake.js';

export const CONT_L = 6.06, CONT_H = 2.6, CONT_W = 2.44;

// ---------------------------------------------------------------- texture helpers
const texCache = new Map();
const nrmCache = new Map();
const roughCache = new Map();

export function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getCanvas(key, size, draw) {
  if (texCache.has(key)) return texCache.get(key);
      const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d', { willReadFrequently: true });
    draw(g, size);
    const entry = { canvas: c, tex: null };
  texCache.set(key, entry);
  return entry;
}

function makeTexture(key, size, draw, repeat = true) {
  const entry = getCanvas(key, size, draw);
  if (entry.tex) return entry.tex;
  const t = new THREE.CanvasTexture(entry.canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  entry.tex = t;
  return t;
}

function luminance(data, i) { return (data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11) / 255; }

function texNormal(key, size, draw, repeat, strength) {
  const ck = key + '|' + strength;
  if (nrmCache.has(ck)) return nrmCache.get(ck);
  const src = getCanvas(key, size, draw).canvas;
  const s = src.width;
  const data = src.getContext('2d').getImageData(0, 0, s, s).data;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  const img = g.createImageData(s, s);
  const out = img.data;
  const at = (x, y) => {
    if (repeat) { x = (x + s) % s; y = (y + s) % s; }
    else { x = Math.max(0, Math.min(s - 1, x)); y = Math.max(0, Math.min(s - 1, y)); }
    return luminance(data, (y * s + x) * 4);
  };
  const k = strength * 2.6;
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const dx = (at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1)) - (at(x - 1, y - 1) + 2 * at(x - 1, y) + at(x - 1, y + 1));
      const dy = (at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1)) - (at(x - 1, y - 1) + 2 * at(x, y - 1) + at(x + 1, y - 1));
      let nx = -dx * k, ny = dy * k, nz = 1;
      const l = Math.hypot(nx, ny, nz);
      nx /= l; ny /= l; nz /= l;
      const i = (y * s + x) * 4;
      out[i] = (nx * 0.5 + 0.5) * 255;
      out[i + 1] = (ny * 0.5 + 0.5) * 255;
      out[i + 2] = (nz * 0.5 + 0.5) * 255;
      out[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  nrmCache.set(ck, t);
  return t;
}

function texRough(key, size, draw, repeat) {
  if (roughCache.has(key)) return roughCache.get(key);
  const src = getCanvas(key, size, draw).canvas;
  const s = src.width;
  const data = src.getContext('2d').getImageData(0, 0, s, s).data;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  const img = g.createImageData(s, s);
  const out = img.data;
  for (let i = 0; i < data.length; i += 4) {
    const v = Math.max(0, Math.min(1, 0.74 + 0.3 * luminance(data, i))) * 255;
    out[i] = out[i + 1] = out[i + 2] = v;
    out[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  roughCache.set(key, t);
  return t;
}

// draw the same shape in the 8 neighbouring tiles so repeat textures stay seamless
export function wrap9(g, s, fn) {
  for (const ox of [-s, 0, s]) for (const oy of [-s, 0, s]) {
    g.save(); g.translate(ox, oy); fn(); g.restore();
  }
}

export function speckle(g, s, rnd, count, alpha, light, maxR = 2.2) {
  const v = light ? 255 : 0;
  for (let i = 0; i < count; i++) {
    g.fillStyle = `rgba(${v},${v},${v},${(rnd() * alpha).toFixed(3)})`;
    const r = rnd() * maxR + 0.5;
    g.fillRect(rnd() * s, rnd() * s, r, r);
  }
}

export function blotches(g, s, rnd, count, rgb, alpha, rMin, rMax, wrap = true) {
  for (let i = 0; i < count; i++) {
    const x = rnd() * s, y = rnd() * s, rx = rMin + rnd() * (rMax - rMin), ry = rx * (0.5 + rnd() * 0.6), rot = rnd() * 3, a = rnd() * alpha;
    const fn = () => { g.fillStyle = `rgba(${rgb},${a.toFixed(3)})`; g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); g.fill(); };
    if (wrap) wrap9(g, s, fn); else fn();
  }
}

export function cracks(g, s, rnd, n, alpha, lw = 1.4) {
  for (let i = 0; i < n; i++) {
    let x = rnd() * s, y = rnd() * s, a = rnd() * Math.PI * 2;
    g.strokeStyle = `rgba(24,22,20,${(alpha * (0.5 + rnd() * 0.5)).toFixed(3)})`;
    g.lineWidth = lw * (0.6 + rnd() * 0.8);
    g.beginPath(); g.moveTo(x, y);
    const pts = [[x, y]];
    for (let k = 0; k < 5 + (rnd() * 4 | 0); k++) {
      a += (rnd() - 0.5) * 1.3;
      x += Math.cos(a) * (10 + rnd() * 22); y += Math.sin(a) * (10 + rnd() * 22);
      g.lineTo(x, y); pts.push([x, y]);
    }
    g.stroke();
    if (rnd() < 0.5) { // small branch
      const [bx, by] = pts[1 + (rnd() * (pts.length - 2) | 0)];
      g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + (rnd() - 0.5) * 34, by + (rnd() - 0.5) * 34); g.stroke();
    }
  }
}

export function drip(g, x, y, len, w, rgb, a) {
  const grd = g.createLinearGradient(0, y, 0, y + len);
  grd.addColorStop(0, `rgba(${rgb},${a})`);
  grd.addColorStop(0.6, `rgba(${rgb},${a * 0.45})`);
  grd.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grd;
  g.fillRect(x - w / 2, y, w, len);
}

// ---------------------------------------------------------------- texture definitions
const TEXDEF = {
  concrete: {
    size: 512, n: 1.5,
    draw: (g, s) => {
      const r = mulberry(101);
      g.fillStyle = '#8b8780'; g.fillRect(0, 0, s, s);
      blotches(g, s, r, 26, '255,246,232', 0.07, 30, 120);
      blotches(g, s, r, 22, '42,40,36', 0.08, 24, 100);
      speckle(g, s, r, 6500, 0.13, false, 1.8);
      speckle(g, s, r, 4200, 0.1, true, 1.6);
      // precast panel seams (half-tile grid) with bevel shading
      for (const p of [0, s / 2]) {
        g.fillStyle = 'rgba(28,26,24,0.6)'; g.fillRect(p - 2, 0, 4, s); g.fillRect(0, p - 2, s, 4);
        g.fillStyle = 'rgba(255,255,255,0.11)'; g.fillRect(p + 2, 0, 2, s); g.fillRect(0, p + 2, s, 2);
        g.fillStyle = 'rgba(20,18,16,0.18)'; g.fillRect(p + 4, 0, 5, s); g.fillRect(0, p + 4, s, 5);
      }
      // form-tie holes
      for (const cx of [s * 0.25, s * 0.75]) for (const cy of [s * 0.25, s * 0.75]) {
        for (const [ox, oy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          const x = cx + ox * s * 0.17, y = cy + oy * s * 0.17;
          g.fillStyle = 'rgba(255,255,255,0.12)'; g.beginPath(); g.arc(x + 1, y + 1.5, 6.2, 0, 7); g.fill();
          g.fillStyle = 'rgba(30,27,24,0.72)'; g.beginPath(); g.arc(x, y, 4.6, 0, 7); g.fill();
          g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.arc(x, y, 2.4, 0, 7); g.fill();
        }
      }
      // water stains & streaks
      for (let i = 0; i < 16; i++) {
        const x = r() * s, y = r() * s, len = 50 + r() * 150, w = 5 + r() * 18, a = 0.05 + r() * 0.08;
        wrap9(g, s, () => drip(g, x, y, len, w, r() < 0.5 ? '52,42,30' : '40,42,38', a));
      }
      blotches(g, s, r, 24, '40,36,30', 0.1, 6, 26);
      cracks(g, s, r, 9, 0.42, 1.5);
    }
  },
  adobe: {
    size: 512, n: 1.3,
    draw: (g, s) => {
      const r = mulberry(202);
      g.fillStyle = '#c79f6e'; g.fillRect(0, 0, s, s);
      blotches(g, s, r, 40, '142,100,62', 0.22, 20, 80);
      blotches(g, s, r, 36, '244,218,176', 0.22, 16, 70);
      // mud-brick courses showing through worn plaster
      const bh = 42, bw = 84;
      for (let row = 0; row < s / bh; row++) {
        for (let col = -1; col < s / bw + 1; col++) {
          const x = col * bw + (row % 2 ? bw / 2 : 0), y = row * bh;
          if (r() < 0.55) {
            g.fillStyle = `rgba(${150 + r() * 45 | 0},${105 + r() * 35 | 0},${65 + r() * 25 | 0},${(0.12 + r() * 0.24).toFixed(2)})`;
            g.fillRect(x + 2, y + 2, bw - 5, bh - 5);
          }
          g.strokeStyle = 'rgba(102,74,46,0.3)'; g.lineWidth = 2;
          g.strokeRect(x + 1, y + 1, bw - 2, bh - 2);
        }
      }
      // plaster smears cover most of the brickwork again
      blotches(g, s, r, 46, '206,168,122', 0.42, 20, 75);
      blotches(g, s, r, 26, '226,194,150', 0.3, 12, 46);
      speckle(g, s, r, 5000, 0.14, false, 1.8); speckle(g, s, r, 3000, 0.12, true, 1.5);
      blotches(g, s, r, 30, '110,80,50', 0.12, 4, 18);
      cracks(g, s, r, 12, 0.5, 1.6);
      for (let i = 0; i < 8; i++) { const x = r() * s, y = r() * s, len = 40 + r() * 100; wrap9(g, s, () => drip(g, x, y, len, 6 + r() * 12, '86,62,38', 0.1)); }
    }
  },
  plywood: {
    size: 512, n: 1.1,
    draw: (g, s) => {
      const r = mulberry(303);
      g.fillStyle = '#b18a55'; g.fillRect(0, 0, s, s);
      // four plywood sheets per tile
      for (let sy = 0; sy < 2; sy++) for (let sx = 0; sx < 2; sx++) {
        const ox = sx * s / 2, oy = sy * s / 2, w = s / 2, h = s / 2;
        g.fillStyle = `rgba(${r() < 0.5 ? '255,230,190' : '70,45,20'},${(r() * 0.1).toFixed(2)})`;
        g.fillRect(ox, oy, w, h);
        for (let i = 0; i < 46; i++) {
          const y = oy + r() * h;
          g.strokeStyle = `rgba(${105 + r() * 45 | 0},${78 + r() * 30 | 0},${42 + r() * 22 | 0},${(0.12 + r() * 0.3).toFixed(2)})`;
          g.lineWidth = 0.8 + r() * 2.2;
          g.beginPath(); g.moveTo(ox, y);
          g.bezierCurveTo(ox + w * 0.33, y + (r() - 0.5) * 16, ox + w * 0.66, y + (r() - 0.5) * 16, ox + w, y + (r() - 0.5) * 6);
          g.stroke();
        }
        for (let k = 0; k < 2; k++) { // knots
          const kx = ox + 30 + r() * (w - 60), ky = oy + 30 + r() * (h - 60);
          g.fillStyle = 'rgba(86,56,28,0.55)'; g.beginPath(); g.ellipse(kx, ky, 9 + r() * 8, 5 + r() * 4, r() * 3, 0, 7); g.fill();
          g.strokeStyle = 'rgba(70,44,20,0.4)'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(kx, ky, 16 + r() * 8, 8 + r() * 4, 0.2, 0, 7); g.stroke();
        }
        // nails
        for (const nx of [ox + 12, ox + w - 12]) for (const ny of [oy + 12, oy + h - 12]) {
          g.fillStyle = 'rgba(40,36,32,0.78)'; g.beginPath(); g.arc(nx, ny, 3.4, 0, 7); g.fill();
          g.fillStyle = 'rgba(255,255,255,0.16)'; g.beginPath(); g.arc(nx - 1, ny - 1, 1.4, 0, 7); g.fill();
        }
        // sheet edge shadow
        g.strokeStyle = 'rgba(48,32,16,0.55)'; g.lineWidth = 3; g.strokeRect(ox + 1.5, oy + 1.5, w - 3, h - 3);
        g.strokeStyle = 'rgba(255,240,210,0.12)'; g.lineWidth = 1; g.strokeRect(ox + 4, oy + 4, w - 8, h - 8);
      }
      // spray stencils
      g.save(); g.translate(s * 0.52, s * 0.27); g.rotate(-0.04);
      g.fillStyle = 'rgba(40,36,32,0.5)'; g.font = 'bold 30px sans-serif'; g.fillText('RANGE 04', 0, 0);
      g.font = 'bold 15px sans-serif'; g.fillText('HARDLINE · 3/4 PLY', 2, 22); g.restore();
      g.save(); g.translate(s * 0.08, s * 0.79); g.rotate(0.03);
      g.fillStyle = 'rgba(170,42,30,0.55)'; g.font = 'bold 26px sans-serif'; g.fillText('KEEP CLEAR', 0, 0); g.restore();
      blotches(g, s, r, 8, '40,28,14', 0.3, 4, 16);
      speckle(g, s, r, 2600, 0.12, false, 1.6);
    }
  },
  metalSheet: {
    size: 512, n: 1.5,
    draw: (g, s) => {
      const r = mulberry(404);
      g.fillStyle = '#87919a'; g.fillRect(0, 0, s, s);
      const ribs = 24, rw = s / ribs;
      for (let i = 0; i < ribs; i++) {
        const x = i * rw;
        const grd = g.createLinearGradient(x, 0, x + rw, 0);
        grd.addColorStop(0, '#566069'); grd.addColorStop(0.18, '#6e7881'); grd.addColorStop(0.42, '#b9c2c9'); grd.addColorStop(0.62, '#9aa4ac'); grd.addColorStop(0.86, '#606a73'); grd.addColorStop(1, '#4d565e');
        g.fillStyle = grd; g.fillRect(x, 0, rw, s);
      }
      // horizontal sheet overlaps + bolts
      for (const y of [0, s / 2]) {
        g.fillStyle = 'rgba(22,26,30,0.5)'; g.fillRect(0, y - 2, s, 4);
        g.fillStyle = 'rgba(255,255,255,0.16)'; g.fillRect(0, y + 2, s, 2);
        for (let x = 10; x < s; x += 32) {
          g.fillStyle = 'rgba(25,28,32,0.75)'; g.beginPath(); g.arc(x, y + 11, 3.2, 0, 7); g.fill();
          g.fillStyle = 'rgba(255,255,255,0.3)'; g.beginPath(); g.arc(x - 1, y + 10, 1.2, 0, 7); g.fill();
          g.fillStyle = 'rgba(25,28,32,0.75)'; g.beginPath(); g.arc(x, y - 11, 3.2, 0, 7); g.fill();
        }
      }
      // rust, paint wear and streaks
      blotches(g, s, r, 34, '128,72,36', 0.3, 5, 26);
      blotches(g, s, r, 18, '60,40,26', 0.25, 3, 14);
      for (let i = 0; i < 20; i++) { const x = r() * s, y = r() * s, len = 30 + r() * 120; wrap9(g, s, () => drip(g, x, y, len, 2 + r() * 7, '120,66,32', 0.2)); }
      speckle(g, s, r, 2200, 0.14, false, 1.5);
      g.strokeStyle = 'rgba(30,34,38,0.35)'; g.lineWidth = 1.5;
      for (let i = 0; i < 14; i++) { const x = r() * s, y = r() * s; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 70, y + (r() - 0.5) * 26); g.stroke(); }
    }
  },
  asphalt: {
    size: 512, n: 1.0,
    draw: (g, s) => {
      const r = mulberry(505);
      g.fillStyle = '#77756f'; g.fillRect(0, 0, s, s);
      blotches(g, s, r, 22, '54,52,49', 0.16, 30, 110);
      blotches(g, s, r, 22, '164,160,152', 0.12, 24, 90);
      speckle(g, s, r, 11000, 0.13, false, 1.6);
      speckle(g, s, r, 8000, 0.11, true, 1.5);
      // aggregate stones
      for (let i = 0; i < 650; i++) {
        const light = r() < 0.55;
        g.fillStyle = light ? `rgba(196,190,178,${(0.1 + r() * 0.16).toFixed(2)})` : `rgba(40,38,36,${(0.1 + r() * 0.16).toFixed(2)})`;
        const x = r() * s, y = r() * s, rr = 0.7 + r() * 1.5;
        g.beginPath(); g.ellipse(x, y, rr * 1.3, rr, r() * 3, 0, 7); g.fill();
      }
      // repair patches
      for (let i = 0; i < 2; i++) {
        const x = r() * s, y = r() * s, w = 80 + r() * 130, h = 44 + r() * 70;
        g.fillStyle = r() < 0.5 ? 'rgba(30,30,30,0.12)' : 'rgba(170,166,158,0.1)';
        g.fillRect(x, y, w, h);
        g.strokeStyle = 'rgba(34,34,34,0.3)'; g.lineWidth = 3; g.strokeRect(x, y, w, h);
      }
      blotches(g, s, r, 7, '20,20,22', 0.16, 12, 46);
      cracks(g, s, r, 6, 0.3, 1.5);
    }
  },
  sand: {
    size: 512, n: 1.3,
    draw: (g, s) => {
      const r = mulberry(606);
      g.fillStyle = '#c6a06c'; g.fillRect(0, 0, s, s);
      blotches(g, s, r, 50, '166,126,80', 0.22, 24, 90);
      blotches(g, s, r, 36, '240,214,168', 0.22, 18, 70);
      // wind ripples
      for (let i = 0; i < 26; i++) {
        const y0 = r() * s, amp = 5 + r() * 11, k = 2 + (r() * 3 | 0);
        for (const [dy, col, w] of [[-4, 'rgba(120,88,52,0.15)', 5], [4, 'rgba(255,236,196,0.18)', 4]]) {
          g.strokeStyle = col; g.lineWidth = w; g.beginPath();
          for (let x = 0; x <= s; x += 16) {
            const y = y0 + dy + Math.sin((x / s) * Math.PI * 2 * k + i) * amp;
            if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
          }
          g.stroke();
        }
      }
      speckle(g, s, r, 13000, 0.14, false, 1.5); speckle(g, s, r, 8000, 0.14, true, 1.4);
      for (let i = 0; i < 180; i++) { // pebbles
        const x = r() * s, y = r() * s, rr = 1 + r() * 2.6;
        g.fillStyle = 'rgba(84,62,40,0.4)'; g.beginPath(); g.ellipse(x + 1, y + 1.4, rr * 1.3, rr, 0, 0, 7); g.fill();
        g.fillStyle = `rgba(${150 + r() * 60 | 0},${126 + r() * 46 | 0},${92 + r() * 36 | 0},0.85)`; g.beginPath(); g.ellipse(x, y, rr * 1.3, rr, r() * 3, 0, 7); g.fill();
      }
    }
  },
  dirt: {
    size: 512, n: 1.1,
    draw: (g, s) => {
      const r = mulberry(707);
      g.fillStyle = '#7f6d59'; g.fillRect(0, 0, s, s);
      blotches(g, s, r, 50, '58,48,38', 0.2, 18, 80);
      blotches(g, s, r, 40, '152,132,106', 0.2, 14, 60);
      speckle(g, s, r, 11000, 0.13, false, 1.6); speckle(g, s, r, 6000, 0.1, true, 1.6);
      // packed-earth scuffs (wrapped so the tile stays seamless)
      for (let i = 0; i < 12; i++) {
        const y0 = r() * s, bend = (r() - 0.5) * 40, bend2 = (r() - 0.5) * 40, end = (r() - 0.5) * 20, dark = r() < 0.5;
        const col = dark ? `rgba(34,28,22,${(0.06 + r() * 0.06).toFixed(3)})` : `rgba(176,158,132,${(0.05 + r() * 0.06).toFixed(3)})`;
        const lw = 3 + r() * 9;
        wrap9(g, s, () => {
          g.strokeStyle = col; g.lineWidth = lw;
          g.beginPath(); g.moveTo(0, y0); g.bezierCurveTo(s * 0.3, y0 + bend, s * 0.7, y0 + bend2, s, y0 + end); g.stroke();
        });
      }
      // muted earth-tone pebbles (two brown families, no hue drift)
      for (let i = 0; i < 130; i++) {
        const x = r() * s, y = r() * s, rr = 1 + r() * 2.3, rot = r() * 3, light = r() < 0.4;
        const cr = light ? 146 + r() * 14 : 108 + r() * 14, cg = light ? 130 + r() * 12 : 94 + r() * 12, cb = light ? 110 + r() * 9 : 78 + r() * 10;
        wrap9(g, s, () => {
          g.fillStyle = 'rgba(30,24,18,0.36)'; g.beginPath(); g.ellipse(x + 1.2, y + 1.5, rr * 1.3, rr, rot, 0, 7); g.fill();
          g.fillStyle = `rgba(${cr | 0},${cg | 0},${cb | 0},0.8)`; g.beginPath(); g.ellipse(x, y, rr * 1.2, rr * 0.9, rot, 0, 7); g.fill();
        });
      }
    }
  },
  snow: {
    size: 512, n: 1.0,
    draw: (g, s) => {
      const r = mulberry(808);
      g.fillStyle = '#e8eef5'; g.fillRect(0, 0, s, s);
      blotches(g, s, r, 44, '176,194,216', 0.3, 24, 100);
      blotches(g, s, r, 30, '255,255,255', 0.55, 18, 70);
      // wind-sculpted drifts
      for (let i = 0; i < 24; i++) {
        const y0 = r() * s, amp = 8 + r() * 16, k = 2 + (r() * 2 | 0);
        for (const [dy, col, w] of [[-6, 'rgba(140,162,192,0.2)', 8], [5, 'rgba(255,255,255,0.5)', 6]]) {
          g.strokeStyle = col; g.lineWidth = w; g.beginPath();
          for (let x = 0; x <= s; x += 16) {
            const y = y0 + dy + Math.sin((x / s) * Math.PI * 2 * k + i) * amp;
            if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
          }
          g.stroke();
        }
      }
      // icy patches
      blotches(g, s, r, 7, '164,190,216', 0.34, 14, 44);
      speckle(g, s, r, 6000, 0.08, false, 1.4);
      for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(255,255,255,${(0.4 + r() * 0.6).toFixed(2)})`; const x = r() * s, y = r() * s; g.fillRect(x, y, 1.5, 1.5); }
    }
  },
  container: {
    size: 512, repeat: false, n: 1.4,
    draw: (g, s) => {
      const r = mulberry(909);
      g.fillStyle = '#dcdcdc'; g.fillRect(0, 0, s, s);
      const ribs = 22, rw = s / ribs;
      for (let i = 0; i < ribs; i++) {
        const x = i * rw;
        const grd = g.createLinearGradient(x, 0, x + rw, 0);
        grd.addColorStop(0, '#8e8e8e'); grd.addColorStop(0.2, '#b4b4b4'); grd.addColorStop(0.45, '#f6f6f6'); grd.addColorStop(0.66, '#d0d0d0'); grd.addColorStop(0.88, '#909090'); grd.addColorStop(1, '#7c7c7c');
        g.fillStyle = grd; g.fillRect(x, 0, rw, s);
      }
      // top header + bottom sill
      let grd = g.createLinearGradient(0, 0, 0, 26);
      grd.addColorStop(0, '#a0a0a0'); grd.addColorStop(0.5, '#d8d8d8'); grd.addColorStop(1, '#6e6e6e');
      g.fillStyle = grd; g.fillRect(0, 0, s, 26);
      grd = g.createLinearGradient(0, s - 40, 0, s);
      grd.addColorStop(0, '#707070'); grd.addColorStop(0.4, '#b0b0b0'); grd.addColorStop(1, '#585858');
      g.fillStyle = grd; g.fillRect(0, s - 40, s, 40);
      g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(0, 28, s, 3);
      // door hardware bars
      for (const bx of [s * 0.2, s * 0.42, s * 0.58, s * 0.8]) {
        g.fillStyle = 'rgba(70,70,70,0.65)'; g.fillRect(bx - 4, 22, 8, s - 58);
        g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(bx - 4, 22, 2, s - 58);
        g.fillStyle = 'rgba(50,50,50,0.7)'; g.fillRect(bx - 12, s * 0.55, 24, 12);
        g.fillRect(bx - 10, 46, 20, 9); g.fillRect(bx - 10, s - 64, 20, 9);
      }
      // grime and rust concentrated near the bottom and edges
      grd = g.createLinearGradient(0, s * 0.55, 0, s);
      grd.addColorStop(0, 'rgba(70,50,30,0)'); grd.addColorStop(1, 'rgba(70,48,28,0.42)');
      g.fillStyle = grd; g.fillRect(0, s * 0.55, s, s * 0.45);
      for (let i = 0; i < 46; i++) {
        blotches(g, s, r, 1, '126,68,32', 0.35, 3, 15, false);
        const x = r() * s;
        g.fillStyle = `rgba(118,62,28,${(0.12 + r() * 0.25).toFixed(2)})`;
        g.beginPath(); g.ellipse(x, s * 0.65 + r() * s * 0.33, 4 + r() * 14, 4 + r() * 20, r() * 3, 0, 7); g.fill();
      }
      for (let i = 0; i < 12; i++) { const x = r() * s, y = r() * s * 0.6, len = 30 + r() * 90; drip(g, x, y, len, 3 + r() * 6, '116,62,28', 0.24); }
      // scratches & scuffs
      for (let i = 0; i < 40; i++) {
        g.strokeStyle = r() < 0.5 ? 'rgba(255,255,255,0.25)' : 'rgba(50,50,50,0.3)'; g.lineWidth = 1 + r() * 1.5;
        const x = r() * s, y = r() * s;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 60, y + (r() - 0.5) * 18); g.stroke();
      }
      // stencilled markings
      g.save(); g.translate(38, 96);
      g.fillStyle = 'rgba(45,45,45,0.62)'; g.font = 'bold 38px sans-serif'; g.fillText('HARDLINE', 0, 0);
      g.font = 'bold 16px sans-serif'; g.fillText('HLXU 402871 4', 2, 24); g.fillText('22G1', 148, 24); g.restore();
      g.save(); g.translate(s - 152, 92);
      g.fillStyle = 'rgba(45,45,45,0.5)'; g.font = 'bold 15px sans-serif'; g.fillText('MAX GR 30480 KG', 0, 0); g.fillText('TARE   3720 KG', 0, 20); g.fillText('NET   26760 KG', 0, 40); g.restore();
      g.fillStyle = 'rgba(255,255,255,0.55)'; g.font = 'bold 24px sans-serif'; g.fillText('HLXU', s * 0.66, s - 80);
    }
  },
  crate: {
    size: 512, repeat: false, n: 1.3,
    draw: (g, s) => {
      const r = mulberry(1212);
      g.fillStyle = '#8a693e'; g.fillRect(0, 0, s, s);
      const boards = 5, bh = s / boards;
      for (let i = 0; i < boards; i++) {
        const y = i * bh;
        g.fillStyle = ['#94724a', '#85653c', '#9a7850', '#80613a', '#8e6c43'][i % 5];
        g.fillRect(0, y, s, bh - 4);
        g.fillStyle = 'rgba(24,14,6,0.72)'; g.fillRect(0, y + bh - 4, s, 4);
        for (let k = 0; k < 40; k++) {
          g.strokeStyle = `rgba(${60 + r() * 50 | 0},${40 + r() * 30 | 0},${18 + r() * 18 | 0},${(0.15 + r() * 0.3).toFixed(2)})`;
          g.lineWidth = 0.8 + r() * 2;
          const yy = y + 6 + r() * (bh - 18);
          g.beginPath(); g.moveTo(0, yy); g.bezierCurveTo(s * 0.3, yy + (r() - 0.5) * 12, s * 0.7, yy + (r() - 0.5) * 12, s, yy); g.stroke();
        }
        g.fillStyle = 'rgba(255,230,190,0.12)'; g.fillRect(0, y, s, 3);
        for (const nx of [22, s - 22]) for (const dy of [18, bh - 22]) {
          g.fillStyle = 'rgba(34,28,22,0.8)'; g.beginPath(); g.arc(nx, y + dy, 4, 0, 7); g.fill();
          g.fillStyle = 'rgba(255,255,255,0.22)'; g.beginPath(); g.arc(nx - 1.2, y + dy - 1.2, 1.6, 0, 7); g.fill();
        }
      }
      // dark frame border & stencils
      g.strokeStyle = 'rgba(46,30,14,0.7)'; g.lineWidth = 22; g.strokeRect(11, 11, s - 22, s - 22);
      g.strokeStyle = 'rgba(255,228,184,0.16)'; g.lineWidth = 3; g.strokeRect(24, 24, s - 48, s - 48);
      g.save(); g.translate(s * 0.5, s * 0.52); g.rotate(-0.05);
      g.fillStyle = 'rgba(34,28,22,0.62)'; g.textAlign = 'center';
      g.font = 'bold 54px sans-serif'; g.fillText('FRAGILE', 0, 0);
      g.font = 'bold 22px sans-serif'; g.fillText('HARDLINE SUPPLY CO.', 0, 32);
      g.fillStyle = 'rgba(170,44,30,0.62)'; g.font = 'bold 24px sans-serif'; g.fillText('THIS SIDE UP ▲ ▲', 0, 72); g.restore();
      blotches(g, s, r, 20, '46,30,14', 0.22, 6, 26, false);
      speckle(g, s, r, 2500, 0.13, false, 1.8);
    }
  },
  hazard: {
    size: 128, n: 0.8,
    draw: (g, s) => {
      const r = mulberry(1313);
      g.fillStyle = '#e3b126'; g.fillRect(0, 0, s, s);
      g.fillStyle = '#161616';
      for (let i = -3; i < 5; i++) {
        g.beginPath();
        const x = i * 32;
        g.moveTo(x, 0); g.lineTo(x + 16, 0); g.lineTo(x + 16 + s, s); g.lineTo(x + s, s); g.closePath(); g.fill();
      }
      // wear
      for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,240,200' : '40,34,24'},${(r() * 0.3).toFixed(2)})`; g.fillRect(r() * s, r() * s, 1 + r() * 6, 1 + r() * 2); }
      blotches(g, s, r, 8, '60,50,36', 0.3, 4, 16, false);
    }
  },
  cloth: {
    size: 256, n: 0.8,
    draw: (g, s) => {
      const r = mulberry(1414);
      g.fillStyle = '#f2f2f2'; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 8; i++) {
        g.fillStyle = i % 2 ? 'rgba(0,0,0,0.16)' : 'rgba(255,255,255,0.1)';
        g.fillRect(i * s / 8, 0, s / 8, s);
      }
      for (let i = 0; i < 5000; i++) {
        const x = r() * s, y = r() * s;
        g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.08)';
        g.fillRect(x, y, (i % 3) ? 1 : 4, (i % 3) ? 4 : 1);
      }
      // fold shading
      for (let i = 0; i < 6; i++) {
        const x = r() * s;
        const grd = g.createLinearGradient(x - 26, 0, x + 26, 0);
        grd.addColorStop(0, 'rgba(0,0,0,0)'); grd.addColorStop(0.5, 'rgba(0,0,0,0.12)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = grd; g.fillRect(x - 26, 0, 52, s);
      }
      g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(0, 0, s, 5); g.fillRect(0, s - 5, s, 5);
    }
  },
  target: {
    size: 256, repeat: false, n: 0.6,
    draw: (g, s) => {
      const r = mulberry(1515);
      g.fillStyle = '#cdb88e'; g.fillRect(0, 0, s, s);
      speckle(g, s, r, 1600, 0.16, false, 2);
      blotches(g, s, r, 10, '150,126,88', 0.25, 8, 40, false);
      // silhouette target
      g.fillStyle = '#2b2a27';
      g.beginPath(); g.arc(s * 0.5, s * 0.24, 30, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.moveTo(s * 0.34, s * 0.36); g.quadraticCurveTo(s * 0.5, s * 0.31, s * 0.66, s * 0.36);
      g.lineTo(s * 0.72, s * 0.72); g.lineTo(s * 0.6, s * 0.9); g.lineTo(s * 0.4, s * 0.9); g.lineTo(s * 0.28, s * 0.72); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(220,210,190,0.7)'; g.lineWidth = 2.5;
      for (const rr of [16, 36, 58, 82]) { g.beginPath(); g.arc(s * 0.5, s * 0.6, rr, 0, Math.PI * 2); g.stroke(); }
      g.fillStyle = 'rgba(190,50,36,0.85)'; g.beginPath(); g.arc(s * 0.5, s * 0.6, 8, 0, Math.PI * 2); g.fill();
      // splattered chips
      for (let i = 0; i < 16; i++) { g.fillStyle = 'rgba(235,222,198,0.6)'; g.beginPath(); g.arc(s * (0.35 + r() * 0.3), s * (0.35 + r() * 0.45), 1 + r() * 4, 0, 7); g.fill(); }
      g.strokeStyle = 'rgba(40,30,20,0.4)'; g.lineWidth = 8; g.strokeRect(4, 4, s - 8, s - 8);
    }
  },
  tire: {
    size: 128, n: 1.2,
    draw: (g, s) => {
      const r = mulberry(2424);
      g.fillStyle = '#1b1b1d'; g.fillRect(0, 0, s, s);
      for (let x = 0; x < s; x += 16) {
        g.fillStyle = '#29292b'; g.fillRect(x, 0, 7, s);
        g.fillStyle = '#0b0b0d'; g.fillRect(x + 7, 0, 3, s);
        for (let y = 0; y < s; y += 16) { g.fillStyle = '#08080a'; g.fillRect(x + 1, y + 2, 5, 9); }
      }
      speckle(g, s, r, 600, 0.12, true, 1.4);
    }
  },
  jet: {
    size: 512, n: 0.65,
    draw: (g, s) => {
      const r = mulberry(3434);
      const grd = g.createLinearGradient(0, 0, 0, s);
      grd.addColorStop(0, '#97a0a8'); grd.addColorStop(0.55, '#858e97'); grd.addColorStop(1, '#747d86');
      g.fillStyle = grd; g.fillRect(0, 0, s, s);
      // riveted skin panels
      g.strokeStyle = 'rgba(26,30,34,0.55)'; g.lineWidth = 2;
      for (let i = 0; i < 4; i++) { const y = i * s / 4 + 14; g.beginPath(); g.moveTo(0, y); g.lineTo(s, y); g.stroke(); }
      for (let i = 0; i < 6; i++) { const x = i * s / 6 + 22; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, s); g.stroke(); }
      g.fillStyle = 'rgba(215,224,232,0.32)';
      for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) {
        const x = i * s / 6 + 22 + (j % 2 ? s / 12 : 0), y = (j + 1) * s / 4 + 14;
        for (let k = 0; k < 5; k++) { g.beginPath(); g.arc((x + k * 14) % s, y - 7, 1.7, 0, 7); g.fill(); }
      }
      // weathering streaks, grime and exhaust stains
      for (let i = 0; i < 34; i++) { const x = r() * s; g.fillStyle = `rgba(24,28,32,${(0.03 + r() * 0.08).toFixed(3)})`; g.fillRect(x, r() * s * 0.5, 1 + r() * 4, 40 + r() * 150); }
      blotches(g, s, r, 14, '40,46,52', 0.16, 14, 70);
      blotches(g, s, r, 10, '150,110,80', 0.1, 8, 40);
      speckle(g, s, r, 900, 0.12, false, 1.6);
    }
  },
  bark: {
    size: 256, n: 1.6,
    draw: (g, s) => {
      const r = mulberry(5151);
      g.fillStyle = '#5d4632'; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 70; i++) {
        const x = r() * s, w = 4 + r() * 12, y0 = r() * s, len = 60 + r() * 200, dark = r() < 0.5;
        for (const oy of [-s, 0, s]) {
          g.fillStyle = dark ? `rgba(30,20,12,${(0.3 + r() * 0.3).toFixed(2)})` : `rgba(132,106,80,${(0.2 + r() * 0.25).toFixed(2)})`;
          g.beginPath(); g.ellipse(x, y0 + oy + len / 2, w, len / 2, (r() - 0.5) * 0.12, 0, Math.PI * 2); g.fill();
        }
      }
      speckle(g, s, r, 1600, 0.16, false, 2);
      blotches(g, s, r, 12, '160,150,110', 0.16, 10, 34);
    }
  },
  foliage: {
    size: 256, n: 1.0,
    draw: (g, s) => {
      const r = mulberry(6161);
      g.fillStyle = '#d6dcc6'; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 460; i++) {
        const x = r() * s, y = r() * s, a = r() * Math.PI * 2, l = 7 + r() * 14, w = 2 + r() * 4;
        const v = 140 + r() * 115 | 0;
        g.fillStyle = `rgba(${(v * 0.8) | 0},${v},${(v * 0.72) | 0},${(0.3 + r() * 0.45).toFixed(2)})`;
        for (const ox of [-s, 0, s]) for (const oy of [-s, 0, s]) { g.beginPath(); g.ellipse(x + ox, y + oy, l, w, a, 0, 7); g.fill(); }
      }
      for (let i = 0; i < 26; i++) { const x = r() * s, y = r() * s; g.fillStyle = `rgba(40,52,34,${(0.08 + r() * 0.14).toFixed(2)})`; g.beginPath(); g.arc(x, y, 10 + r() * 26, 0, 7); g.fill(); }
      speckle(g, s, r, 900, 0.2, true, 2);
    }
  }
};

export const TEX = {};
const addTexture = (key) => { TEX[key] = () => makeTexture(key, TEXDEF[key].size, TEXDEF[key].draw, TEXDEF[key].repeat !== false); };
export function defineTextures(defs) { for (const key of Object.keys(defs)) { TEXDEF[key] = defs[key]; addTexture(key); } }
for (const key of Object.keys(TEXDEF)) addTexture(key);
export function normalOf(key, mul = 1) { const d = TEXDEF[key]; return texNormal(key, d.size, d.draw, d.repeat !== false, (d.n || 1) * mul); }
export function roughOf(key) { const d = TEXDEF[key]; return texRough(key, d.size, d.draw, d.repeat !== false); }

// Soft radial lamp halo. A screen-facing quad with an analytic falloff shader:
// the alpha is exactly zero at the quad edge, so no square seam can ever show.
let glowQuad = null;
const glowMats = new Map();
function getGlowMaterial(color, opacity) {
  const c = new THREE.Color(color);
  const key = c.getHexString() + '|' + opacity.toFixed(2);
  if (glowMats.has(key)) return glowMats.get(key);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uColor: { value: c }, uOpacity: { value: opacity } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float sx = length(modelMatrix[0].xyz);
        float sy = length(modelMatrix[1].xyz);
        mv.xy += position.xy * vec2(sx, sy);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uOpacity; varying vec2 vUv;
      void main() {
        float r = clamp(length(vUv - 0.5) * 2.0, 0.0, 1.0);
        float a = 1.0 - r;
        a = (a * a * (3.0 - 2.0 * a));
        a = pow(a, 2.4) * uOpacity;
        gl_FragColor = vec4(uColor * a, 1.0);
      }`
  });
  mat.userData.shared = true;
  glowMats.set(key, mat);
  return mat;
}

// ------------------------------------------------------------------- sky
const SKY_VS = `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const SKY_FS = `
uniform vec3 top; uniform vec3 mid; uniform vec3 bottom; uniform vec3 horizon;
uniform vec3 sunDir; uniform vec3 sunColor; uniform vec3 cloudLit; uniform vec3 cloudShadow;
uniform float sunStrength; uniform float haze; uniform float cloud; uniform float cloudScale;
uniform float cloudOpacity; uniform float time; uniform float stars; uniform float exposureScale;
varying vec3 vP;
float hash21(vec2 p){ p = fract(p * vec2(127.1, 311.7)); p += dot(p, p + 34.5); return fract(p.x * p.y); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p){
  float a = 0.5, s = 0.0; mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = m * p + vec2(3.1, 1.7); a *= 0.5; }
  return s;
}
void main(){
  vec3 d = normalize(vP);
  float h = d.y;
  vec3 col = mix(mid, top, pow(clamp(h, 0.0, 1.0), 0.5));
  // warm band hugging the horizon
  col = mix(col, horizon, pow(1.0 - clamp(h, 0.0, 1.0), 7.0) * 0.7);
  if (h < 0.0) col = mix(mid, bottom, clamp(-h * 5.0, 0.0, 1.0));

  float sd = max(dot(d, sunDir), 0.0);

  // sparse twinkling stars for dusk / night themes
  if (stars > 0.0 && h > 0.03) {
    vec2 sp = d.xz / (h + 0.35) * 46.0;
    vec2 cell = floor(sp);
    float rnd = hash21(cell);
    float st = smoothstep(0.965, 1.0, rnd) * (0.6 + 0.4 * sin(time * 1.4 + rnd * 60.0));
    vec2 f = fract(sp) - 0.5;
    float dot = 1.0 - smoothstep(0.05, 0.3, length(f));
    col += vec3(0.82, 0.88, 1.0) * st * dot * stars * 2.4 * smoothstep(0.04, 0.28, h) * (1.0 - pow(sd, 3.0));
  }

  // volumetric-looking cloud deck
  if (cloud > 0.0 && h > 0.0) {
    vec2 uv = d.xz / (h + 0.2) * cloudScale + vec2(time * 0.0045, time * 0.0018);
    float f = fbm(uv);
    float f2 = fbm(uv * 2.6 + vec2(11.3, 7.1));
    float dens = f * 0.72 + f2 * 0.28;
    float cov = smoothstep(1.0 - cloud, 1.0 - cloud + 0.24, dens);
    cov *= smoothstep(0.012, 0.16, h) * (1.0 - smoothstep(0.72, 1.0, h) * 0.5);
    float sunSide = pow(max(dot(normalize(vec3(d.x, h + 0.3, d.z)), sunDir), 0.0), 2.0);
    float thick = smoothstep(0.32, 0.85, dens);
    vec3 shade = mix(cloudLit, cloudShadow, 0.25 + thick * 0.65);
    vec3 lit = cloudLit + sunColor * (sunSide * 0.3 + pow(sd, 12.0) * 0.3);
    vec3 cc = mix(shade, lit, clamp(sunSide * 0.85 + (1.0 - thick) * 0.35, 0.0, 1.0));
    col = mix(col, cc, cov * cloudOpacity);
  }

  // sun disc, corona and wide warm scatter
  col += sunColor * sunStrength * (smoothstep(0.99945, 0.9998, sd) * 9.0 + pow(sd, 220.0) * 1.0 + pow(sd, 24.0) * 0.2 + pow(sd, 4.0) * 0.08);

  // horizon haze
  float band = 1.0 - smoothstep(0.0, 0.2, abs(h));
  col = mix(col, mix(mid, horizon, 0.4), haze * band * 0.6);

  // faint blue-noise dither so the gradient never bands
  col += (hash21(gl_FragCoord.xy) - 0.5) * 0.006;
  gl_FragColor = vec4(col * exposureScale, 1.0);
}`;

export function createSkyMaterial(th, opts = {}) {
  const sunDir = new THREE.Vector3(...(th.sunDir || [0.5, 0.75, -0.6])).normalize();
  const col = (hex) => new THREE.Color(hex);
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      top: { value: col(th.skyTop) },
      mid: { value: col(th.skyMid) },
      bottom: { value: col(th.skyBottom ?? th.fog) },
      horizon: { value: col(th.horizon ?? th.skyMid) },
      sunDir: { value: sunDir },
      sunColor: { value: col(th.sunSky ?? th.sunColor ?? 0xfff0d6) },
      sunStrength: { value: opts.sunStrength ?? th.sunGlow ?? 1.0 },
      cloudLit: { value: col(th.cloudLit ?? 0xfff6ea) },
      cloudShadow: { value: col(th.cloudShadow ?? 0x8898ad) },
      cloud: { value: opts.cloud ?? th.cloud ?? 0.52 },
      cloudScale: { value: opts.cloudScale ?? th.cloudScale ?? 0.85 },
      cloudOpacity: { value: opts.cloudOpacity ?? th.cloudOpacity ?? 0.85 },
      haze: { value: opts.haze ?? th.haze ?? 0 },
      stars: { value: opts.stars ?? th.stars ?? 0 },
      time: { value: 0 },
      exposureScale: { value: opts.exposureScale ?? 1 }
    },
    vertexShader: SKY_VS,
    fragmentShader: SKY_FS
  });
}

export function buildEnvironment(renderer, th) {
  const scene = new THREE.Scene();
  const mat = createSkyMaterial(th, {
    cloud: (th.cloud ?? 0.5) * 0.75, cloudOpacity: (th.cloudOpacity ?? 0.85) * 0.8, stars: 0, exposureScale: th.envSkyBoost ?? 1.25
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(40, 40, 20), mat);
  scene.add(sky);
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(38, 28),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(th.envGround ?? th.floorColor ?? 0x7d7468).multiplyScalar(0.55) })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.6;
  scene.add(ground);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(scene, 0.02);
  pmrem.dispose();
  sky.geometry.dispose(); mat.dispose(); ground.geometry.dispose(); ground.material.dispose();
  // Caller owns the render target and must call rt.dispose() when switching maps.
  return rt;
}

// Box geometry with UVs scaled to world size so textures tile uniformly.
export function worldBox(w, h, d, x, y, z, tile = 3) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) {
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v;
      uv.setXY(i, uv.getX(i) * dims[f][0] / tile, uv.getY(i) * dims[f][1] / tile);
    }
  }
  geo.translate(x, y, z);
  return geo;
}

// Triangular prism ramp: rises from h0 at min edge to h1 at max edge.
export function wedgeGeometry(minX, maxX, minZ, maxZ, axis, h0, h1) {
  const hAt = (x, z) => {
    const t = axis === 'z' ? (z - minZ) / (maxZ - minZ) : (x - minX) / (maxX - minX);
    return h0 + (h1 - h0) * t;
  };
  const c = [[minX, minZ], [maxX, minZ], [maxX, maxZ], [minX, maxZ]];
  const top = c.map(([x, z]) => [x, hAt(x, z), z]);
  const bot = c.map(([x, z]) => [x, 0, z]);
  const tris = [];
  const quad = (a, b, cc, d) => { tris.push(a, b, cc, a, cc, d); };
  quad(top[0], top[3], top[2], top[1]);
  quad(bot[0], bot[1], bot[2], bot[3]);
  quad(bot[0], top[0], top[1], bot[1]);
  quad(bot[1], top[1], top[2], bot[2]);
  quad(bot[2], top[2], top[3], bot[3]);
  quad(bot[3], top[3], top[0], bot[0]);
  const pos = new Float32Array(tris.length * 3);
  const uvs = new Float32Array(tris.length * 2);
  tris.forEach((p, i) => {
    pos[i * 3] = p[0]; pos[i * 3 + 1] = p[1]; pos[i * 3 + 2] = p[2];
    uvs[i * 2] = (axis === 'z' ? p[0] : p[2]) / 3 + p[1] / 3;
    uvs[i * 2 + 1] = (axis === 'z' ? p[2] : p[0]) / 3;
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

// ---------------------------------------------------------------- weather & air
// `dry`: roofed areas [x0, z0, x1, z1] with no weather in them
function makeWeather(kind, quality, dry = []) {
  const count = quality.low ? 800 : 2400;
  const B = 40;
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = Math.random() * B; pos[i * 3 + 1] = Math.random() * B; pos[i * 3 + 2] = Math.random() * B;
    seed[i] = Math.random();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const snow = kind === 'snow';
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    uniforms: {
      time: { value: 0 },
      cam: { value: new THREE.Vector3() },
      box: { value: B },
      vel: { value: snow ? new THREE.Vector3(0.55, -1.7, 0.3) : new THREE.Vector3(3.2, -0.18, 1.0) },
      size: { value: snow ? 0.08 : 0.055 },
      scale: { value: 600 },
      color: { value: new THREE.Color(snow ? 0xf4f8ff : 0xffe0b0) },
      alpha: { value: snow ? 0.55 : 0.3 },
      dry: { value: Array.from({ length: 4 }, (_, i) => new THREE.Vector4(...(dry[i] || [1, 1, 0, 0]))) }
    },
    vertexShader: `uniform float time; uniform vec3 cam; uniform float box; uniform vec3 vel; uniform float size; uniform float scale; uniform vec4 dry[4];
      attribute float seed; varying float vA;
      void main(){
        vec3 p = position + vel * time * (0.7 + seed * 0.6);
        p.x += sin(time * (0.6 + seed) + seed * 6.283) * 0.7;
        p.z += cos(time * (0.5 + seed * 0.7) + seed * 4.0) * 0.7;
        p = mod(p - cam + box * 0.5, box) + cam - box * 0.5;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float d = -mv.z;
        vA = clamp(1.0 - d / (box * 0.5), 0.0, 1.0) * clamp(d * 0.6, 0.0, 1.0);
        for (int i = 0; i < 4; i++) if (p.y < 6.3 && p.x > dry[i].x && p.x < dry[i].z && p.z > dry[i].y && p.z < dry[i].w) vA = 0.0;
        gl_PointSize = size * scale / max(d, 0.1) * (0.65 + seed * 0.7);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform vec3 color; uniform float alpha; varying float vA;
      void main(){ vec2 c = gl_PointCoord - 0.5; float r = dot(c, c) * 4.0; if (r > 1.0) discard;
        gl_FragColor = vec4(color, alpha * vA * pow(1.0 - r, 1.4)); }`
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 5;
  return {
    object: points,
    update(dt, camera, pixelHeight, fov) {
      mat.uniforms.time.value += dt;
      camera.getWorldPosition(mat.uniforms.cam.value);
      mat.uniforms.scale.value = pixelHeight / (2 * Math.tan(THREE.MathUtils.degToRad(fov) / 2));
    }
  };
}

// A few sunlit dust motes hang in the air of every map to add depth.
function makeMotes(quality, color = 0xffe9c4) {
  const count = quality.low ? 90 : 260;
  const B = 22;
  const pos = new Float32Array(count * 3), seed = new Float32Array(count);
  for (let i = 0; i < count; i++) { pos[i * 3] = Math.random() * B; pos[i * 3 + 1] = Math.random() * 9; pos[i * 3 + 2] = Math.random() * B; seed[i] = Math.random(); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    uniforms: { time: { value: 0 }, cam: { value: new THREE.Vector3() }, box: { value: B }, scale: { value: 600 }, color: { value: new THREE.Color(color) } },
    vertexShader: `uniform float time; uniform vec3 cam; uniform float box; uniform float scale; attribute float seed; varying float vA;
      void main(){
        vec3 p = position + vec3(sin(time * 0.21 + seed * 9.0) * 0.9, sin(time * 0.33 + seed * 5.0) * 0.5 + time * 0.08, cos(time * 0.17 + seed * 7.0) * 0.9);
        p = mod(p - cam + box * 0.5, box) + cam - box * 0.5;
        vec4 mv = modelViewMatrix * vec4(p, 1.0); float d = -mv.z;
        vA = clamp(1.0 - d / (box * 0.5), 0.0, 1.0) * smoothstep(0.4, 2.2, d) * (0.35 + 0.65 * fract(seed * 5.3));
        gl_PointSize = (0.035 + seed * 0.035) * scale / max(d, 0.2);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform vec3 color; varying float vA; void main(){ vec2 c = gl_PointCoord - 0.5; float r = dot(c, c) * 4.0; if (r > 1.0) discard; gl_FragColor = vec4(color, vA * (1.0 - r) * 0.34); }`
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 4;
  return {
    object: points,
    update(dt, camera, pixelHeight, fov) {
      mat.uniforms.time.value += dt;
      camera.getWorldPosition(mat.uniforms.cam.value);
      mat.uniforms.scale.value = pixelHeight / (2 * Math.tan(THREE.MathUtils.degToRad(fov) / 2));
    }
  };
}

// ---------------------------------------------------------------- builder
const _up = new THREE.Vector3(0, 1, 0);
function cylBetween(a, b, r, seg = 8) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const dir = new THREE.Vector3().subVectors(B, A);
  const len = dir.length();
  const g = new THREE.CylinderGeometry(r, r, len, seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(_up, dir.normalize()));
  g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
  return g;
}

export class MapBuilder {
  constructor(scene, physics, quality, def) {
    this.def = def;
    this.theme = def.theme;
    this.physics = physics;
    this.quality = quality;
    this.shadows = quality.shadows;
    this.group = new THREE.Group();
    this.group.name = 'map:' + def.id;
    scene.add(this.group);
    this.rects = [];
    this.solids = new Map();   // material key -> geometries (cast/receive shadow)
    this.decos = new Map();    // material key -> geometries (no collision)
    this.mats = new Map();
    this.containerDefs = [];
    this.crateDefs = []; this.paneDefs = [];
    this.barrelDefs = [];
    this.rawSpawns = [];
    this.lightDefs = [];
    this.skyMat = null;
    this.W = def.halfW;
    this.D = def.halfD;
    this.ground = new Ground(!!quality.low, this.theme, this.W, this.D);
    this.registerDefaultMaterials();
  }

  pbr(key, color, o = {}) {
    const map = TEX[key]();
    const m = new THREE.MeshStandardMaterial({
      map,
      normalMap: normalOf(key, o.nMul ?? 1),
      roughnessMap: roughOf(key),
      roughness: o.rough ?? 1,
      metalness: o.metal ?? 0.02,
      color: color ?? 0xffffff,
      envMapIntensity: o.env ?? 0.55
    });
    const ns = o.ns ?? 1;
    m.normalScale.set(ns, ns);
    if (o.extra) Object.assign(m, o.extra);
    this.mats.set(key, m);
    return m;
  }

  registerDefaultMaterials() {
    const th = this.theme, m = this.mats;
    const std = (o) => new THREE.MeshStandardMaterial(o);

    this.pbr('concrete', 0xd6d0c6, { rough: 1, metal: 0.02, env: 0.5 });
    // walls use whichever texture the theme asks for
    const wallTexKey = th.wallTex || 'concrete';
    const wm = new THREE.MeshStandardMaterial({
      map: TEX[wallTexKey](), normalMap: normalOf(wallTexKey), roughnessMap: roughOf(wallTexKey),
      roughness: 1, metalness: 0.02, color: th.wallColor ?? 0xffffff, envMapIntensity: 0.5
    });
    const wns = th.wallNormal ?? 1.15;
    wm.normalScale.set(wns, wns);
    m.set('wall', wm);
    // trim shares the wall's texture with a darker, contrasting tint
    const trim = new THREE.MeshStandardMaterial({ map: TEX[wallTexKey](), normalMap: normalOf(wallTexKey), roughnessMap: roughOf(wallTexKey), roughness: 1, metalness: 0.04, color: th.trimColor ?? 0x77736c, envMapIntensity: 0.55 });
    trim.normalScale.set(1.2, 1.2);
    m.set('trim', trim);

    this.pbr('snow', 0xffffff, { rough: 1, env: 0.35 });

    m.set('ramp', std({ map: TEX.hazard(), normalMap: normalOf('hazard'), roughness: 0.55, metalness: 0.32, envMapIntensity: 0.8, color: 0xb8b8b8 }));
    m.set('metal', std({ map: TEX.metalSheet(), normalMap: normalOf('metalSheet'), roughnessMap: roughOf('metalSheet'), roughness: 0.92, metalness: 0.62, color: th.metalColor ?? 0xb4bfc8, envMapIntensity: 1.05 }));
    m.set('wood', std({ map: TEX.crate(), normalMap: normalOf('crate'), roughnessMap: roughOf('crate'), roughness: 0.95, metalness: 0.02, color: th.crateColor ?? 0xffffff, envMapIntensity: 0.45 }));
    m.set('dark', std({ color: 0x24262a, roughness: 0.5, metalness: 0.55, envMapIntensity: 0.95 }));
    m.set('steel', std({ color: 0x8a929a, roughness: 0.4, metalness: 0.85, envMapIntensity: 1.15 }));
    m.set('paint', std({ color: th.paintColor ?? 0xd8952c, roughness: 0.48, metalness: 0.35, envMapIntensity: 0.85 }));
    m.set('rust', std({ color: 0x8b4c2c, roughness: 0.82, metalness: 0.35, envMapIntensity: 0.6 }));
    m.set('glass', std({ color: 0x16242f, roughness: 0.06, metalness: 0.92, envMapIntensity: 1.7 }));
    const folTex = TEX.foliage(), folN = normalOf('foliage', 0.85), folR = roughOf('foliage');
    const folBase = th.foliageColor ?? 0x4f6b35;
    m.set('foliage', std({ map: folTex, color: folBase, normalMap: folN, roughnessMap: folR, roughness: 0.92, envMapIntensity: 0.35, side: THREE.DoubleSide }));
    m.set('foliageDark', std({ map: folTex, color: new THREE.Color(folBase).multiplyScalar(0.62), normalMap: folN, roughnessMap: folR, roughness: 0.95, envMapIntensity: 0.3 }));
    m.set('foliageLight', std({ map: folTex, color: new THREE.Color(folBase).lerp(new THREE.Color(0xc7d78a), 0.3), normalMap: folN, roughnessMap: folR, roughness: 0.9, envMapIntensity: 0.35, side: THREE.DoubleSide }));
    m.set('bark', std({ map: TEX.bark(), normalMap: normalOf('bark'), roughnessMap: roughOf('bark'), color: 0xcbb59b, roughness: 0.95, envMapIntensity: 0.35 }));
    m.set('rubber', std({ map: TEX.tire(), normalMap: normalOf('tire'), roughnessMap: roughOf('tire'), roughness: 0.95, envMapIntensity: 0.45 }));
    m.set('line', std({ color: 0xe0b437, roughness: 0.88, metalness: 0.0, transparent: true, opacity: 0.82, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, envMapIntensity: 0.4 }));
    m.set('lineWhite', std({ color: 0xe6e3dc, roughness: 0.88, transparent: true, opacity: 0.78, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, envMapIntensity: 0.4 }));
    m.set('far', std({ color: th.farColor ?? 0x8a8c8e, roughness: 1, flatShading: true, envMapIntensity: 0.15 }));
    m.set('slate', std({ color: th.skylineColor ?? th.farColor ?? 0x8a8c8e, roughness: 1, flatShading: true, envMapIntensity: 0.12 }));
    m.set('puddle', std({ color: 0x202a34, roughness: 0.04, metalness: 0.72, envMapIntensity: 1.9, transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
    m.set('sandbag', std({ map: TEX.cloth(), normalMap: normalOf('cloth', 1.5), roughnessMap: roughOf('cloth'), color: th.sandbagColor ?? 0xb5a17a, roughness: 1, envMapIntensity: 0.3 }));
    m.set('target', std({ map: TEX.target(), normalMap: normalOf('target'), roughness: 0.95, envMapIntensity: 0.3 }));
    m.set('cloth', std({ map: TEX.cloth(), normalMap: normalOf('cloth', 1.1), roughnessMap: roughOf('cloth'), color: 0xffffff, roughness: 1, side: THREE.DoubleSide, envMapIntensity: 0.3 }));

    const clothColors = th.cloth || [0xa23a2a, 0x2a5a8a, 0xc7a23a, 0x3a7a4a];
    clothColors.forEach((c, i) => m.set('cloth' + i, std({ map: TEX.cloth(), normalMap: normalOf('cloth', 1.1), roughnessMap: roughOf('cloth'), color: c, roughness: 1, side: THREE.DoubleSide, envMapIntensity: 0.35 })));

    // HDR emissive colours bloom nicely in the post pipeline.
    const hdr = (r, g, b, o = {}) => { const mm = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(r, g, b), ...o }); return mm; };
    m.set('lampWarm', hdr(2.6, 1.7, 0.82));
    m.set('lampCool', hdr(1.85, 2.3, 3.2));
    m.set('lampRed', hdr(3.6, 0.42, 0.26));
    m.set('lampGreen', hdr(0.42, 2.8, 0.92));
    m.set('windowGlow', hdr(2.5, 1.55, 0.65));
    m.set('windowCool', hdr(0.75, 1.5, 2.1));
    m.set('furnace', hdr(5.0, 1.8, 0.45));
  }

  mat(key, material) { this.mats.set(key, material); return material; }

  _push(map, key, geo) {
    if (!geo.index) { const n = geo.attributes.position.count, a = new Uint32Array(n); for (let i = 0; i < n; i++) a[i] = i; geo.setIndex(new THREE.BufferAttribute(a, 1)); }
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(geo);
  }

  // Static solid box (collides, shows on the minimap).
  solid(minX, minY, minZ, maxX, maxY, maxZ, key = 'wall', type = 'wall', opts = {}) {
    const w = maxX - minX, h = maxY - minY, d = maxZ - minZ;
    if (w <= 0 || h <= 0 || d <= 0) return null;
    this._push(this.solids, key, worldBox(w, h, d, (minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2, opts.tile ?? 3));
    let box = null;
    if (opts.collide !== false) box = this.physics.addBox(minX, minY, minZ, maxX, maxY, maxZ, { type });
    if (opts.minimap !== false && minY < 2.0) this.rects.push({ minX, minZ, maxX, maxZ, h: maxY, type });
    return box;
  }

  barrier(x, z, alongX, len = 3, h = 1.1, thick = 0.6, key = 'concrete') {
    const hw = (alongX ? len : thick) / 2, hd = (alongX ? thick : len) / 2;
    if (key === 'sand') this._sandbagWall(x, z, alongX, len, h, thick);
    else if (key === 'snow') this._snowDrift(x, z, alongX, len, h, thick);
    else if (key === 'concrete') this._jerseyBarrier(x, z, alongX, len, h, thick);
    else return this.solid(x - hw, 0, z - hd, x + hw, h, z + hd, key, 'barrier');
    const box = this.physics.addBox(x - hw, 0, z - hd, x + hw, h, z + hd, { type: 'barrier' });
    this.rects.push({ minX: x - hw, minZ: z - hd, maxX: x + hw, maxZ: z + hd, h, type: 'barrier' });
    return box;
  }

  // Stacked, staggered sandbag courses filling an axis-aligned footprint.
  _sandbagWall(x, z, alongX, len, h, thick) {
    const base = new THREE.SphereGeometry(1, 14, 8), bp = base.attributes.position, sq = (v, e) => Math.sign(v) * Math.abs(v) ** e;
    for (let i = 0; i < bp.count; i++) { const px = sq(bp.getX(i), 0.55), pz = sq(bp.getZ(i), 0.7); bp.setXYZ(i, px, sq(bp.getY(i), 0.72) * (1 - 0.22 * Math.abs(px) ** 3), pz); }
    base.computeVertexNormals();
    { const uv = base.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.9, uv.getY(i) * 0.3); }
    const rnd = mulberry(((Math.abs(x * 73 + z * 131) | 0) + 17) % 9973);
    const rows = Math.max(2, Math.round(h / 0.21)), bh = h / rows;
    const bagLen = 0.58, across = thick > 0.7 ? 2 : 1, rowDepth = thick / across;
    for (let r = 0; r < rows; r++) {
      const y = bh * (r + 0.5), odd = r % 2 === 1;
      const usable = len + (odd ? bagLen * 0.45 : 0);
      const cnt = Math.max(2, Math.round(usable / bagLen));
      const step = usable / cnt;
      for (let d = 0; d < across; d++) {
        const depthOff = (d - (across - 1) / 2) * rowDepth + (rnd() - 0.5) * 0.03;
        for (let i = 0; i < cnt; i++) {
          const s = -len / 2 - (odd ? bagLen * 0.225 : 0) + step * (i + 0.5);
          const g = base.clone();
          g.scale(step * 0.52, bh * 0.6, rowDepth * 0.5);
          g.rotateZ((rnd() - 0.5) * 0.1);
          g.rotateY((alongX ? 0 : Math.PI / 2) + (rnd() - 0.5) * 0.22 + (odd ? 0.07 : -0.05));
          const along = s + (i > 0 && i < cnt - 1 ? (rnd() - 0.5) * 0.025 : 0);
          const jit = (rnd() - 0.5) * 0.03;
          g.translate(x + (alongX ? along : depthOff), y + (rnd() - 0.5) * 0.012, z + (alongX ? depthOff + jit : along));
          this.deco(g, 'sandbag');
        }
      }
    }
  }

  // Precast Jersey barrier: extruded safety profile with lifting loops.
  _jerseyBarrier(x, z, alongX, len, h, thick) {
    const T = thick / 2;
    const shape = new THREE.Shape();
    shape.moveTo(-T, 0); shape.lineTo(T, 0); shape.lineTo(T, h * 0.08); shape.lineTo(T * 0.44, h * 0.34);
    shape.lineTo(T * 0.3, h * 0.9); shape.lineTo(T * 0.27, h); shape.lineTo(-T * 0.27, h); shape.lineTo(-T * 0.3, h * 0.9);
    shape.lineTo(-T * 0.44, h * 0.34); shape.lineTo(-T, h * 0.08); shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: len, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.016, bevelSegments: 1, steps: 1, curveSegments: 1 });
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.33, uv.getY(i) * 0.33);
    geo.translate(0, 0, -len / 2);
    geo.rotateY(Math.PI / 2);
    if (!alongX) geo.rotateY(Math.PI / 2);
    geo.translate(x, 0, z);
    // keep the merged deco buffer indexed like every other primitive
    const idx = new Uint32Array(geo.attributes.position.count);
    for (let i = 0; i < idx.length; i++) idx[i] = i;
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    this.deco(geo, 'concrete');
    for (const s of [-0.28, 0.28]) {
      const loop = new THREE.TorusGeometry(0.05, 0.013, 6, 10, Math.PI);
      loop.rotateY(alongX ? 0 : Math.PI / 2);
      loop.translate(x + (alongX ? len * s : 0), h - 0.008, z + (alongX ? 0 : len * s));
      this.deco(loop, 'steel');
    }
  }

  // Ploughed snow drift: overlapping half-ellipsoid mounds.
  _snowDrift(x, z, alongX, len, h, thick) {
    const L = alongX ? len : thick, Wd = alongX ? thick : len;
    const base = new THREE.SphereGeometry(1, 16, 9, 0, Math.PI * 2, 0, Math.PI * 0.5);
    const rnd = mulberry(((Math.abs(x * 57 + z * 97) | 0) + 5) % 7919);
    const mk = (cx, cz, sx, sy, sz) => {
      const g = base.clone();
      g.scale(sx, sy, sz);
      g.rotateY(rnd() * 3);
      g.translate(cx, 0, cz);
      this.deco(g, 'snow');
    };
    mk(x, z, (alongX ? L : Wd) * 0.56, h * 1.02, (alongX ? Wd : L) * 0.6);
    const a1 = alongX ? -L * 0.38 : (rnd() - 0.5) * 0.35, b1 = alongX ? (rnd() - 0.5) * 0.35 : -L * 0.38;
    mk(x + a1, z + b1, (alongX ? L : Wd) * 0.28, h * (0.52 + rnd() * 0.18), (alongX ? Wd : L) * 0.52);
    const a2 = alongX ? L * 0.36 : (rnd() - 0.5) * 0.35, b2 = alongX ? (rnd() - 0.5) * 0.35 : L * 0.36;
    mk(x + a2, z + b2, (alongX ? L : Wd) * 0.3, h * (0.5 + rnd() * 0.2), (alongX ? Wd : L) * 0.5);
  }

  pillar(x, z, size = 0.6, h = 4, key = 'concrete') {
    return this.solid(x - size / 2, 0, z - size / 2, x + size / 2, h, z + size / 2, key, 'pillar');
  }

  ramp(minX, maxX, minZ, maxZ, axis, h0, h1, key = 'ramp') {
    this.physics.addRamp(minX, maxX, minZ, maxZ, axis, h0, h1);
    this._push(this.solids, key, wedgeGeometry(minX, maxX, minZ, maxZ, axis, h0, h1));
    this.rects.push({ minX, minZ, maxX, maxZ, h: Math.max(h0, h1) * 0.5, type: 'ramp' });
  }

  // Axis-aligned wall from (x0,z0) to (x1,z1) with door / window gaps.
  // gap: { at: distance from start, w: width, type: 'door' | 'window' }
  wall(x0, z0, x1, z1, opts = {}) {
    const h = opts.h ?? 3.2, t = opts.thick ?? 0.3, key = opts.key ?? 'wall';
    const lintel = opts.lintel ?? 2.6;
    const alongX = Math.abs(x1 - x0) >= Math.abs(z1 - z0);
    const a0 = alongX ? Math.min(x0, x1) : Math.min(z0, z1);
    const a1 = alongX ? Math.max(x0, x1) : Math.max(z0, z1);
    const c = alongX ? z0 : x0;
    const seg = (s0, s1, y0, y1, type = 'wall') => {
      if (s1 - s0 < 0.01) return;
      if (alongX) this.solid(s0, y0, c - t / 2, s1, y1, c + t / 2, key, type, { minimap: y0 < 2 });
      else this.solid(c - t / 2, y0, s0, c + t / 2, y1, s1, key, type, { minimap: y0 < 2 });
    };
    const gaps = (opts.gaps || []).map((g) => ({ ...g, s0: a0 + g.at - g.w / 2, s1: a0 + g.at + g.w / 2 })).sort((p, q) => p.s0 - q.s0);
    let cur = a0;
    for (const g of gaps) {
      seg(cur, g.s0, 0, h);
      if (g.type === 'window') {
        seg(g.s0, g.s1, 0, opts.sill ?? 1.05, 'barrier');
        if (h > 2.1) seg(g.s0, g.s1, 2.1, h);
        const sl = opts.sill ?? 1.05, m = (g.s0 + g.s1) / 2, top = Math.min(h, 2.1); if (g.glass !== false) this.pane(alongX ? m : c, (sl + top) / 2, alongX ? c : m, g.w, top - sl, alongX);
      } else if (h > lintel + 0.05 && !g.open) seg(g.s0, g.s1, lintel, h);
      cur = g.s1;
    }
    seg(cur, a1, 0, h);
  }

  // Rectangular room centred at (cx, cz). doors: { n, s, e, w } -> arrays of gaps
  // where `at` is measured from the side's centre (negative = towards -x / -z).
  room(cx, cz, w, d, opts = {}) {
    const hw = w / 2, hd = d / 2;
    const conv = (list, len) => (list || []).map((g) => ({ w: 2.4, type: 'door', ...g, at: len / 2 + (g.at ?? 0) }));
    const doors = opts.doors || {};
    const t = opts.thick ?? 0.3;
    this.wall(cx - hw, cz - hd, cx + hw, cz - hd, { ...opts, gaps: conv(doors.n, w) });
    this.wall(cx - hw, cz + hd, cx + hw, cz + hd, { ...opts, gaps: conv(doors.s, w) });
    this.wall(cx - hw, cz - hd + t / 2, cx - hw, cz + hd - t / 2, { ...opts, gaps: conv(doors.w, d - t) });
    this.wall(cx + hw, cz - hd + t / 2, cx + hw, cz + hd - t / 2, { ...opts, gaps: conv(doors.e, d - t) });
    const rh = opts.h ?? 3.2;
    // cornice band around the roof line gives every building a crisp silhouette
    if (opts.trim !== false) {
      const tk = opts.trimKey ?? 'trim', y = rh - 0.12, bw = t + 0.18;
      this.decoBox(w + t + 0.18, 0.26, bw, cx, y, cz - hd, tk);
      this.decoBox(w + t + 0.18, 0.26, bw, cx, y, cz + hd, tk);
      this.decoBox(bw, 0.26, d - t + 0.04, cx - hw, y, cz, tk);
      this.decoBox(bw, 0.26, d - t + 0.04, cx + hw, y, cz, tk);
    }
    if (opts.roof) {
      this.solid(cx - hw - 0.3, rh, cz - hd - 0.3, cx + hw + 0.3, rh + 0.25, cz + hd + 0.3, opts.roofKey ?? 'trim', 'roof', { minimap: false });
    }
  }

  // Boundary wall with a coping cap, pilasters and a darker band so it reads as built structure.
  perimeter(h = 6, key = 'wall') {
    const W = this.W, D = this.D;
    this.solid(-W - 1, 0, D, W + 1, h, D + 1, key, 'perimeter');
    this.solid(-W - 1, 0, -D - 1, W + 1, h, -D, key, 'perimeter');
    this.solid(W, 0, -D, W + 1, h, D, key, 'perimeter');
    this.solid(-W - 1, 0, -D, -W, h, D, key, 'perimeter');
    const trim = 'trim';
    // top cap and recessed shadow band
    for (const s of [-1, 1]) {
      this.decoBox(2 * W + 2.7, 0.24, 1.44, 0, h + 0.12, s * (D + 0.5), trim);
      this.decoBox(2 * W + 2.7, 0.3, 0.1, 0, h - 0.62, s * (D - 0.03), trim);
      this.decoBox(1.44, 0.24, 2 * D, s * (W + 0.5), h + 0.12, 0, trim);
      this.decoBox(0.1, 0.3, 2 * D, s * (W - 0.03), h - 0.62, 0, trim);
    }
    // inner pilasters break up the long flat faces
    const step = 6.5;
    for (let x = -W + 2.5; x <= W - 2.4; x += step) for (const s of [-1, 1]) {
      this.decoBox(0.52, h - 0.3, 0.26, x, (h - 0.3) / 2, s * (D - 0.12), trim);
      this.decoBox(0.72, 0.42, 0.34, x, 0.21, s * (D - 0.16), trim);
    }
    for (let z = -D + 2.5; z <= D - 2.4; z += step) for (const s of [-1, 1]) {
      this.decoBox(0.26, h - 0.3, 0.52, s * (W - 0.12), (h - 0.3) / 2, z, trim);
      this.decoBox(0.34, 0.42, 0.72, s * (W - 0.16), 0.21, z, trim);
    }
  }

  container(x, y, z, rot90, color, lenScale = 1, hScale = 1) {
    this.containerDefs.push({ x, y, z, rot90, color, lenScale, hScale });
    const L = CONT_L * lenScale, H = CONT_H * hScale;
    const hx = rot90 ? L / 2 : CONT_W / 2;
    const hz = rot90 ? CONT_W / 2 : L / 2;
    this.physics.addBox(x - hx, y, z - hz, x + hx, y + H, z + hz, { type: 'container' });
    this.rects.push({ minX: x - hx, minZ: z - hz, maxX: x + hx, maxZ: z + hz, h: y + H, type: 'container' });
  }

  crate(x, z, size = 1.2, y = 0) {
    this.crateDefs.push({ x, y, z, size });
    const h = size / 2;
    const def = this.crateDefs[this.crateDefs.length - 1];
    def.box = this.physics.addBox(x - h, y, z - h, x + h, y + size, z + h, { type: 'crate', crate: this.crateDefs.length - 1 });
    this.rects.push({ minX: x - h, minZ: z - h, maxX: x + h, maxZ: z + h, h: y + size, type: 'crate' });
  }

  barrel(x, z) { this.barrelDefs.push({ x, z }); }

  // Window glass. Some windows are already broken, always the same ones on a map.
  pane(x, y, z, w, h, alongX) {
    if (Math.abs(Math.sin(x * 57.3 + z * 91.7) * 4375.85) % 1 < 0.28) return;
    this.paneDefs.push({ x, y, z, w, h, alongX });
  }

  // Visual-only geometry (already positioned).
  deco(geo, key) { this._push(this.decos, key, geo); }
  decoBox(w, h, d, x, y, z, key, rotY = 0) {
    const g = new THREE.BoxGeometry(w, h, d);
    if (rotY) g.rotateY(rotY);
    g.translate(x, y, z);
    this.deco(g, key);
  }

  // Cylinder between two points (pipes, cables, rails).
  pipe(a, b, r = 0.08, key = 'steel', seg = 8) { this.deco(cylBetween(a, b, r, seg), key); }

  // Shallow reflective puddle. Purely visual.
  puddle(x, z, rx = 1.4, rz = 0.8, rot = 0, y = 0.022) {
    if (y < 0.06) { this.ground.pool(x, z, rx, rz, rot); return; } // on the ground: part of the floor itself
    const g = new THREE.CircleGeometry(1, 22);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const px = p.getX(i), py = p.getY(i);
      const a = Math.atan2(py, px), rr = Math.hypot(px, py);
      if (rr > 0.01) {
        const k = 1 + Math.sin(a * 3 + x * 1.7 + z) * 0.16 + Math.sin(a * 5 + z * 0.9) * 0.09;
        p.setXY(i, px * k, py * k);
      }
    }
    g.rotateX(-Math.PI / 2);
    g.scale(rx, 1, rz);
    g.rotateY(rot);
    g.translate(x, y, z);
    this.deco(g, 'puddle');
  }

  // Soft additive halo around light sources (billboarded in the vertex shader).
  glow(x, y, z, color = 0xffd9a0, size = 2.4, opacity = 0.8) {
    if (!glowQuad) glowQuad = new THREE.PlaneGeometry(1, 1);
    const sp = new THREE.Mesh(glowQuad, getGlowMaterial(color, opacity));
    sp.position.set(x, y, z);
    sp.scale.set(size, size, 1);
    sp.frustumCulled = false;
    sp.renderOrder = 6;
    this.group.add(sp);
  }

  // Street / yard lamp: pole, arm, housing, HDR bulb and glow halo.
  // opts: { h, dir (radians), cool, glow, light (PointLight intensity), dist, lightColor, size }
  lampPost(x, z, opts = {}) {
    const h = opts.h ?? 7, dir = opts.dir ?? 0, ax = Math.cos(dir), az = Math.sin(dir);
    if (opts.collide !== false) this.physics.addBox(x - 0.11, 0, z - 0.11, x + 0.11, h, z + 0.11, { type: 'pole' });
    // concrete footing, bolted base flange and a three-stage tapered shaft
    this.decoBox(0.46, 0.08, 0.46, x, 0.04, z, 'concrete');
    this.decoBox(0.34, 0.045, 0.34, x, 0.1, z, 'dark');
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) this.pipe([x + sx * 0.13, 0.12, z + sz * 0.13], [x + sx * 0.13, 0.19, z + sz * 0.13], 0.02, 'steel', 6);
    this.deco(cylBetween([x, 0.1, z], [x, 1.0, z], 0.125, 10), 'dark');
    this.deco(cylBetween([x, 1.0, z], [x, h * 0.58, z], 0.1, 10), 'steel');
    this.deco(cylBetween([x, h * 0.58, z], [x, h - 0.12, z], 0.078, 10), 'steel');
    this.decoBox(0.19, 0.06, 0.19, x, 1.02, z, 'dark');
    // curved outreach arm (sampled quadratic Bezier)
    const reach = opts.reach ?? 1.5, topY = h - 0.1;
    const P0 = new THREE.Vector3(x, h - 0.55, z), P1 = new THREE.Vector3(x, h + 0.24, z), P2 = new THREE.Vector3(x + ax * reach, topY + 0.1, z + az * reach);
    let prev = P0;
    for (let i = 1; i <= 6; i++) {
      const t = i / 6, u = 1 - t;
      const pt = new THREE.Vector3(u * u * P0.x + 2 * u * t * P1.x + t * t * P2.x, u * u * P0.y + 2 * u * t * P1.y + t * t * P2.y, u * u * P0.z + 2 * u * t * P1.z + t * t * P2.z);
      this.pipe([prev.x, prev.y, prev.z], [pt.x, pt.y, pt.z], 0.056 - i * 0.003, 'steel', 7);
      prev = pt;
    }
    const yaw = Math.atan2(ax, az);
    // cobra-head luminaire: housing, top cap, lens frame, warm/cool lens and photocell
    const hx = P2.x + ax * 0.2, hz = P2.z + az * 0.2, hy = topY - 0.03;
    this.decoBox(0.36, 0.14, 0.94, hx, hy, hz, 'dark', yaw);
    this.decoBox(0.27, 0.09, 0.56, hx - ax * 0.12, hy + 0.075, hz - az * 0.12, 'dark', yaw);
    this.decoBox(0.3, 0.05, 0.14, hx - ax * 0.43, hy + 0.02, hz - az * 0.43, 'dark', yaw);
    const cool = !!opts.cool;
    const bulb = cool ? 'lampCool' : 'lampWarm';
    this.decoBox(0.33, 0.02, 0.7, hx + ax * 0.03, hy - 0.064, hz + az * 0.03, 'steel', yaw);
    this.decoBox(0.29, 0.03, 0.62, hx + ax * 0.03, hy - 0.082, hz + az * 0.03, bulb, yaw);
    const pc = new THREE.CylinderGeometry(0.034, 0.044, 0.06, 8); pc.translate(hx - ax * 0.3, hy + 0.13, hz - az * 0.3); this.deco(pc, 'steel');
    const ex = P2.x + ax * 0.22, ez = P2.z + az * 0.22;
    if (opts.glow !== false) this.glow(ex, hy - 0.12, ez, opts.glowColor ?? (cool ? 0xbfe0ff : 0xffd08a), opts.size ?? 2.6, opts.glowOpacity ?? 0.7);
    if (opts.light) {
      this.lightDefs.push({ x: ex, y: hy - 0.22, z: ez, color: opts.lightColor ?? (cool ? 0xbfe0ff : 0xffc47a), intensity: opts.light, dist: opts.dist ?? 16 });
    }
  }

  // Glowing window pane, slightly proud of a wall face.
  window(x, y, z, w, h, face = 'z', cool = false, glow = true) {
    const key = glow ? (cool ? 'windowCool' : 'windowGlow') : 'glass';
    if (face === 'z') {
      this.decoBox(w, h, 0.06, x, y, z, key);
      this.decoBox(w + 0.16, 0.08, 0.1, x, y + h / 2 + 0.04, z, 'trim');
      this.decoBox(w + 0.16, 0.08, 0.1, x, y - h / 2 - 0.04, z, 'trim');
    } else {
      this.decoBox(0.06, h, w, x, y, z, key);
      this.decoBox(0.1, 0.08, w + 0.16, x, y + h / 2 + 0.04, z, 'trim');
      this.decoBox(0.1, 0.08, w + 0.16, x, y - h / 2 - 0.04, z, 'trim');
    }
  }

  // Cloth canopy on four thin poles (poles collide so bullets/players respect them).
  canopy(x, z, w, d, h, clothIndex = 0) {
    const g = new THREE.PlaneGeometry(w, d, 6, 4);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, Math.sin((p.getX(i) / w + 0.5) * Math.PI) * 0.24 + Math.sin((p.getZ(i) / d + 0.5) * Math.PI) * 0.1);
    g.computeVertexNormals();
    g.translate(x, h, z);
    this.deco(g, 'cloth' + (clothIndex % 4));
    // scalloped valance along the two long edges
    for (const sz of [-1, 1]) this.decoBox(w, 0.26, 0.03, x, h - 0.14, z + sz * (d / 2 - 0.02), 'cloth' + (clothIndex % 4));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const px = x + sx * (w / 2 - 0.1), pz = z + sz * (d / 2 - 0.1);
      this.solid(px - 0.06, 0, pz - 0.06, px + 0.06, h, pz + 0.06, 'bark', 'pole', { minimap: false });
    }
  }

  // Palm frond strip geometry: arcs out from the crown and droops at the tip.
  palmFrond(angle, len, width, droop) {
    const segs = 10, pos = [], uv = [], idx = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const x = t * len, y = Math.sin(t * Math.PI * 0.62) * len * 0.26 - t * t * droop;
      // alternating leaflet width breaks up the edge like real pinnate fronds
      const leaf = 0.58 + 0.42 * Math.abs(Math.sin(t * Math.PI * 8.5 + 0.4));
      const w = width * Math.pow(Math.sin(Math.min(1, t * 1.05 + 0.04) * Math.PI), 0.55) * (1 - t * 0.3) * leaf;
      pos.push(x, y, -w, x, y, w);
      uv.push(t, 0, t, 1);
      if (i < segs) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    g.rotateY(angle);
    return g;
  }

  // Tree with a thin trunk collider. kind: 'palm' | 'pine'
  tree(x, z, kind = 'pine', scale = 1, collide = true) {
    let hx = x, hz = z;
    if (kind === 'palm') {
      const H = 7.4 * scale;
      // gently curved trunk with ringed leaf scars
      const segs = 7;
      let px = x, py = 0, pz = z;
      hx = x + Math.sin(1.4 / 7 * 1.8 + (x + z) * 0.05) * 0.5 * scale; hz = z + 0.17 * scale; // where the leaning trunk is at chest height
      for (let i = 1; i <= segs; i++) {
        const t = i / segs;
        const nx = x + Math.sin(t * 1.8 + (x + z) * 0.05) * 0.6 * scale, nz = z + Math.cos(t * 1.3) * 0.22 * scale, ny = H * t;
        const r0 = (0.27 - (t - 1 / segs) * 0.12) * scale, r1 = (0.27 - t * 0.12) * scale;
        this.pipe([px, py, pz], [nx, ny, nz], (r0 + r1) / 2, 'bark', 8);
        const scar = new THREE.CylinderGeometry(r1 * 1.15, r1 * 1.22, 0.09, 8); scar.translate(nx, ny - 0.04, nz); this.deco(scar, 'bark');
        px = nx; py = ny; pz = nz;
      }
      const crown = new THREE.SphereGeometry(0.3 * scale, 9, 7); crown.translate(px, py, pz); this.deco(crown, 'bark');
      for (let i = 0; i < 13; i++) {
        const a = (i / 13) * Math.PI * 2 + i * 0.37 + x * 0.11;
        const upper = i % 3 === 0;
        const fr = this.palmFrond(a, (upper ? 2.5 : 3.1 + (i % 3) * 0.4) * scale, 0.47 * scale, (upper ? 1.05 : 1.95 + (i % 2) * 0.3) * scale);
        fr.translate(px, py + (upper ? 0.12 : 0) * scale, pz);
        this.deco(fr, i % 3 === 0 ? 'foliage' : 'foliageLight');
      }
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.5;
        const nut = new THREE.SphereGeometry(0.13 * scale, 8, 6);
        nut.translate(px + Math.cos(a) * 0.21 * scale, py - 0.18 * scale, pz + Math.sin(a) * 0.21 * scale);
        this.deco(nut, 'bark');
      }
    } else {
      const H = 8.4 * scale;
      this.deco(cylBetween([x, 0, z], [x, H * 0.3, z], 0.27 * scale, 9), 'bark');
      this.deco(cylBetween([x, H * 0.3, z], [x, H * 0.9, z], 0.14 * scale, 8), 'bark');
      // root flare
      for (let i = 0; i < 4; i++) {
        const a = i * 1.57 + x;
        this.deco(cylBetween([x + Math.cos(a) * 0.34 * scale, 0, z + Math.sin(a) * 0.34 * scale], [x + Math.cos(a) * 0.08 * scale, 0.44 * scale, z + Math.sin(a) * 0.08 * scale], 0.075 * scale, 6), 'bark');
      }
      // whorls of drooping boughs: each is a many-pointed star, long and short points alternating
      const layers = this.quality.low || !collide ? 7 : 12, B = collide && !this.quality.low ? 13 : 9;
      const whorl = (r, y, hh, i, key, grow = 1, lift = 0) => {
        const N = B * 2, V = [0, hh, 0], I = [], U = [0.5, 0.5];
        for (let k = 0; k < N; k++) {
          const a = (k / N) * Math.PI * 2 + i * 1.17 + x, tip = k % 2 === 0, w = 0.82 + 0.18 * Math.sin(k * 2.7 + i * 1.9 + z), R = r * (tip ? w : 0.5) * grow, m = 0.5;
          V.push(Math.cos(a) * R * m, hh * 0.42 + lift, Math.sin(a) * R * m, Math.cos(a) * R, (tip ? -0.13 * r * w : 0.1 * hh) + lift * (tip ? 0.3 : 1), Math.sin(a) * R); U.push(0.5, 0.7, 0.5, 1);
          const p0 = 1 + k * 2, p1 = 1 + ((k + 1) % N) * 2; I.push(0, p1, p0, p0, p1, p0 + 1, p1, p1 + 1, p0 + 1);
        }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); g.translate(x, y, z); this.deco(g, key);
      };
      for (let i = 0; i < layers; i++) {
        const t = i / (layers - 1), r = (2.5 * (1 - t) ** 0.85 + 0.28) * scale * (1 + 0.07 * Math.sin(i * 2.1 + x)), y = H * (0.17 + t * 0.76), hh = (H * 0.76 * 1.9) / layers;
        whorl(r, y, hh, i, i % 2 ? 'foliage' : 'foliageDark'); if (collide && !this.quality.low) whorl(r * 0.96, y - hh * 0.1, hh, i + 0.4, 'foliageDark', 0.86);
        if (this.theme.snowCaps) whorl(r, y + 0.05 * scale, hh, i, 'snow', 0.8, 0.05 * scale);
      }
    }
    if (collide) { const r = 0.23 * scale; this.physics.addBox(hx - r, 0, hz - r, hx + r, (kind === 'palm' ? 7.4 : 7.5) * scale, hz + r, { type: 'tree' }); }
    if (collide) this.rects.push({ minX: x - 0.3, minZ: z - 0.3, maxX: x + 0.3, maxZ: z + 0.3, h: 3, type: 'pillar' });
  }

  spawn(x, z) { this.rawSpawns.push([x, z]); }
  // Adds both (x, z) and (x, -z).
  spawnPair(x, z) { this.spawn(x, z); this.spawn(x, -z); }

  buildSky() {
    const mat = createSkyMaterial(this.theme);
    this.skyMat = mat;
    const sky = new THREE.Mesh(new THREE.SphereGeometry(380, 48, 24), mat);
    sky.renderOrder = -1;
    sky.frustumCulled = false;
    this.group.add(sky);
  }

  // The surface comes from theme.floorTex; everything else (blending, wear, puddles, litter) is shared.
  buildFloor() {
    const th = this.theme, fw = this.W * 2 + 120, fd = this.D * 2 + 140;
    if (this.def.lake) { this.lake = this.physics.bed = this.ground.lake = new Lake(this.def.lake); lakeMeshes(this, this.lake); }
    const floor = new THREE.Mesh(this.lake ? floorAround(fw, fd, this.lake) : new THREE.PlaneGeometry(fw, fd).rotateX(-Math.PI / 2), this.ground.material(undefined, { color: th.floorColor, rough: th.floorRough, env: th.floorEnv }));
    floor.receiveShadow = this.shadows;
    this.group.add(floor);
    if (th.floorTex === 'snow') this.mats.set('snow', this.ground.material('snow', { color: th.floorColor, rough: 0.9, env: 0.4 }));
    for (const k of ['line', 'lineWhite']) wornPaint(this.ground, this.mats.get(k));
  }

  finishGround() {
    const slabs = [...(this.slabs || [])], box = new THREE.Box3();
    for (const k of ['asph', 'walk']) for (const g of this.decos.get(k) || []) { box.setFromBufferAttribute(g.attributes.position); if (box.min.y < 0.05 && box.max.y < 0.3) slabs.push({ minX: box.min.x, maxX: box.max.x, minZ: box.min.z, maxZ: box.max.z, maxY: box.max.y }); }
    let seed = 7; for (const c of this.def.id) seed = (seed * 31 + c.charCodeAt(0)) >>> 0;
    this.ground.paths = this.paths; this.ground.finish(this.rects, slabs, seed, this.group);
  }

  // One mesh per material, or one per 52 m square of it when there is a lot, so what is behind you is not drawn.
  meshes(geos, mat) {
    let n = 0;
    for (const g of geos) n += g.attributes.position.count;
    if (n < 9000) return [new THREE.Mesh(mergeGeometries(geos), mat)];
    const cells = new Map();
    for (const g of geos) {
      const p = g.attributes.position, m = p.count >> 1, k = Math.round((p.getX(0) + p.getX(m)) / 104) + ',' + Math.round((p.getZ(0) + p.getZ(m)) / 104);
      if (!cells.has(k)) cells.set(k, []);
      cells.get(k).push(g);
    }
    return [...cells.values()].map((l) => new THREE.Mesh(mergeGeometries(l), mat));
  }

  finish() {
    for (const f of this.late || []) f();
    const group = this.group;
    shapeProps(this.physics, [this.solids, this.decos]);
    this.finishGround();
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    const col = new THREE.Color();

    const matOf = (key) => {
      const mm = this.mats.get(key);
      if (!mm) { this._warnedKeys = this._warnedKeys || new Set(); if (!this._warnedKeys.has(key)) { this._warnedKeys.add(key); console.warn('mapkit: unknown material key', key); } }
      return mm || this.mats.get('concrete');
    };
    for (const [key, geos] of this.solids) {
      if (!geos.length) continue;
      const mat = matOf(key);
      mat.shadowSide = THREE.FrontSide; // cast from the lit face, so no light leaks in under a wall
      for (const mesh of this.meshes(geos, mat)) {
        mesh.castShadow = this.shadows && key !== 'line' && key !== 'lineWhite';
        mesh.receiveShadow = this.shadows;
        group.add(mesh);
      }
    }
    for (const [key, geos] of this.decos) {
      if (!geos.length) continue;
      const mat = matOf(key);
      const flat = ['far', 'slate', 'towerface', 'puddle', 'line', 'lineWhite', 'foliageLight', 'pane', 'paneLit', 'glassPane', 'poolWater', 'water'].includes(key);
      for (const mesh of this.meshes(geos, mat)) {
        mesh.receiveShadow = this.shadows && key !== 'far' && key !== 'slate' && key !== 'towerface';
        mesh.castShadow = this.shadows && !flat && !/^frame|^txt|^lamp|^floor|^walk|^asph|^lawn|^cardboard|^target|^leavesW|^leavesR/.test(key);
        group.add(mesh);
      }
    }

    // ---- containers: corrugated body (instanced, tinted) + steel frame (instanced)
    if (this.containerDefs.length) {
      const w = CONT_W, h = CONT_H, l = CONT_L, post = 0.16;
      const bodyGeo = new THREE.BoxGeometry(w - 0.13, h - 0.17, l - 0.13).translate(0, h / 2, 0);
      const frames = [];
      // corrugation ridges on both long sides (thin raised ribs)
      const ribsN = 20;
      for (let i = 0; i < ribsN; i++) {
        const z = -l / 2 + 0.22 + i * (l - 0.44) / (ribsN - 1);
        for (const sx of [-1, 1]) frames.push(new THREE.BoxGeometry(0.05, h - 0.36, 0.085).translate(sx * (w / 2 - 0.068), h / 2, z));
      }
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) frames.push(new THREE.BoxGeometry(post, h, post).translate(sx * (w / 2 - post / 2), h / 2, sz * (l / 2 - post / 2)));
      for (const sy of [0.08, h - 0.08]) {
        for (const sx of [-1, 1]) frames.push(new THREE.BoxGeometry(0.15, 0.16, l).translate(sx * (w / 2 - 0.075), sy, 0));
        for (const sz of [-1, 1]) frames.push(new THREE.BoxGeometry(w, 0.16, 0.15).translate(0, sy, sz * (l / 2 - 0.075)));
      }
      // door locking bars and handles on the +Z end
      for (const bx of [-0.62, -0.22, 0.22, 0.62]) frames.push(new THREE.CylinderGeometry(0.045, 0.045, h - 0.32, 6).translate(bx, h / 2, l / 2 + 0.02));
      for (const bx of [-0.62, -0.22, 0.22, 0.62]) frames.push(new THREE.BoxGeometry(0.22, 0.07, 0.1).translate(bx, h * 0.46, l / 2 + 0.07));
      frames.push(new THREE.BoxGeometry(0.2, 0.26, 0.09).translate(0.02, h / 2, l / 2 + 0.08));
      // ISO corner castings, door hinge barrels, forklift pockets and roof ribs
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const sy of [0.09, h - 0.09]) frames.push(new THREE.BoxGeometry(0.3, 0.18, 0.3).translate(sx * (w / 2 - 0.1), sy, sz * (l / 2 - 0.1)));
      for (const sx of [-1, 1]) for (const hy of [0.46, 1.0, 1.6, 2.14]) frames.push(new THREE.CylinderGeometry(0.04, 0.04, 0.18, 6).translate(sx * (w / 2 - 0.26), hy, l / 2 + 0.022));
      for (const sx of [-1, 1]) for (const pz of [-1.15, 1.15]) frames.push(new THREE.BoxGeometry(0.06, 0.13, 0.46).translate(sx * (w / 2 - 0.015), 0.21, pz));
      for (let i = 0; i < 7; i++) frames.push(new THREE.BoxGeometry(w - 0.34, 0.045, 0.08).translate(0, h - 0.005, -l * 0.42 + i * l * 0.14));
      const frameGeo = mergeGeometries(frames);

      const bodyMat = new THREE.MeshStandardMaterial({ map: TEX.container(), normalMap: normalOf('container'), roughnessMap: roughOf('container'), roughness: 0.95, metalness: 0.4, envMapIntensity: 0.9, color: 0xffffff });
      bodyMat.normalScale.set(1.2, 1.2);
      const frameMat = new THREE.MeshStandardMaterial({ color: 0x4a4f55, roughness: 0.5, metalness: 0.62, envMapIntensity: 1.0 });
      const n = this.containerDefs.length;
      const bodies = new THREE.InstancedMesh(bodyGeo, bodyMat, n);
      const framesMesh = new THREE.InstancedMesh(frameGeo, frameMat, n);
      const caps = this.theme.snowCaps ? new THREE.InstancedMesh(new THREE.BoxGeometry(w + 0.06, 0.18, l + 0.04).translate(0, h + 0.06, 0), this.mats.get('snow'), n) : null;
      this.containerDefs.forEach((c, i) => {
        q.setFromAxisAngle(up, c.rot90 ? Math.PI / 2 : 0);
        m.compose(new THREE.Vector3(c.x, c.y, c.z), q, new THREE.Vector3(1, c.hScale, c.lenScale));
        bodies.setMatrixAt(i, m); framesMesh.setMatrixAt(i, m); if (caps) caps.setMatrixAt(i, m);
        bodies.setColorAt(i, col.setHex(c.color));
      });
      for (const mesh of [bodies, framesMesh, caps]) {
        if (!mesh) continue;
        mesh.castShadow = this.shadows; mesh.receiveShadow = this.shadows;
        group.add(mesh);
      }
    }

    // ---- crates: plank body (instanced) + wooden battens (instanced)
    if (this.crateDefs.length) {
      const body = mergeGeometries([new THREE.BoxGeometry(0.92, 0.92, 0.92).translate(0, 0.5, 0)]);
      const bt = 0.085, bd = 0.035, fg = [];
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) fg.push(new THREE.BoxGeometry(bt, 1, bt).translate(sx * 0.5, 0.5, sz * 0.5));
      for (const sy of [bt / 2, 1 - bt / 2]) {
        for (const sz of [-1, 1]) fg.push(new THREE.BoxGeometry(1, bt, bd).translate(0, sy, sz * 0.497));
        for (const sx of [-1, 1]) fg.push(new THREE.BoxGeometry(bd, bt, 1).translate(sx * 0.497, sy, 0));
      }
      // diagonal braces, centre battens, lid stringers and corner strapping
      for (const sz of [-1, 1]) {
        for (const s of [-1, 1]) { const d = new THREE.BoxGeometry(1.2, 0.075, 0.028); d.rotateZ(s * 0.74); d.translate(0, 0.5, sz * 0.502); fg.push(d); }
        fg.push(new THREE.BoxGeometry(0.075, 0.9, 0.03).translate(0, 0.5, sz * 0.5));
      }
      for (const sx of [-1, 1]) {
        for (const s of [-1, 1]) { const d = new THREE.BoxGeometry(0.028, 0.075, 1.2); d.rotateX(s * 0.74); d.translate(sx * 0.502, 0.5, 0); fg.push(d); }
        fg.push(new THREE.BoxGeometry(0.03, 0.9, 0.075).translate(sx * 0.5, 0.5, 0));
      }
      for (const dx of [-0.28, 0, 0.28]) fg.push(new THREE.BoxGeometry(0.075, 0.026, 1).translate(dx, 1.0, 0));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const sy of [0.06, 0.94]) fg.push(new THREE.BoxGeometry(0.13, 0.09, 0.13).translate(sx * 0.47, sy, sz * 0.47));
      const frameGeo = mergeGeometries(fg);
      const n = this.crateDefs.length;
      const bodyMat = new THREE.MeshStandardMaterial({ map: TEX.crate(), normalMap: normalOf('crate'), roughnessMap: roughOf('crate'), roughness: 0.95, metalness: 0.02, color: this.theme.crateColor ?? 0xffffff, envMapIntensity: 0.45 });
      const frameMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(0x8a6b42).multiply(new THREE.Color(this.theme.crateColor ?? 0xffffff)), roughness: 0.9, metalness: 0.02, envMapIntensity: 0.4 });
      const crates = new THREE.InstancedMesh(body, bodyMat, n);
      const frames = new THREE.InstancedMesh(frameGeo, frameMat, n);
      const caps = this.theme.snowCaps ? new THREE.InstancedMesh(new THREE.BoxGeometry(1.02, 0.12, 1.02).translate(0, 1.02, 0), this.mats.get('snow'), n) : null;
      this.crateDefs.forEach((c, i) => {
        // small deterministic yaw and tint variation so stacks do not look cloned
        const yaw = ((Math.sin(c.x * 12.9898 + c.z * 78.233) * 43758.5453) % 1) * 0.2 - 0.1;
        q.setFromAxisAngle(up, yaw);
        m.compose(new THREE.Vector3(c.x, c.y, c.z), q, new THREE.Vector3(c.size, c.size, c.size));
        c.matrix = m.clone(); crates.setMatrixAt(i, m); frames.setMatrixAt(i, m); if (caps) caps.setMatrixAt(i, m);
        const shade = 0.84 + ((Math.sin(c.x * 39.3 + c.z * 17.1) + 1) / 2) * 0.26;
        crates.setColorAt(i, col.setRGB(shade, shade, shade));
      });
      this.crateMeshes = [crates, frames, caps].filter(Boolean);
      for (const mesh of this.crateMeshes) {
        mesh.frustumCulled = false;
        mesh.castShadow = this.shadows; mesh.receiveShadow = this.shadows;
        group.add(mesh);
      }
    }

    // ---- glass panes, one draw call
    let paneMesh = null;
    if (this.paneDefs.length) {
      const mat = new THREE.MeshStandardMaterial({ color: 0xc6dde2, transparent: true, opacity: 0.27, roughness: 0.04, metalness: 0.15, envMapIntensity: 1.7, depthWrite: false });
      paneMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 0.014), mat, this.paneDefs.length);
      this.paneDefs.forEach((p, i) => { q.setFromAxisAngle(up, p.alongX ? 0 : Math.PI / 2); p.matrix = new THREE.Matrix4().compose(new THREE.Vector3(p.x, p.y, p.z), q, new THREE.Vector3(p.w, p.h, 1)); paneMesh.setMatrixAt(i, p.matrix); });
      paneMesh.frustumCulled = false; paneMesh.renderOrder = 2;
      group.add(paneMesh);
    }

    // ---- explosive barrels with rims, lid and hazard bands
    const barrels = [];
    const barrelGeo = new THREE.CylinderGeometry(0.4, 0.4, 1.2, 22, 1);
    barrelGeo.translate(0, 0.6, 0);
    const rimGeo = new THREE.CylinderGeometry(0.418, 0.418, 0.045, 22);
    const ribGeo = new THREE.CylinderGeometry(0.412, 0.412, 0.03, 22);
    const lidGeo = new THREE.CylinderGeometry(0.385, 0.385, 0.028, 22);
    const lidRingGeo = new THREE.TorusGeometry(0.372, 0.018, 6, 22); lidRingGeo.rotateX(Math.PI / 2);
    const bandGeo = new THREE.CylinderGeometry(0.406, 0.406, 0.17, 22, 1, true);
    const bungGeo = mergeGeometries([
      new THREE.CylinderGeometry(0.042, 0.042, 0.04, 10).translate(0.17, 1.235, 0.06),
      new THREE.CylinderGeometry(0.024, 0.024, 0.036, 8).translate(-0.18, 1.232, -0.05)
    ]);
    const barrelMat = new THREE.MeshStandardMaterial({ color: 0xcc2a22, map: TEX.metalSheet(), normalMap: normalOf('metalSheet', 0.9), roughnessMap: roughOf('metalSheet'), roughness: 0.82, metalness: 0.55, envMapIntensity: 1.05 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x54170f, roughness: 0.55, metalness: 0.62, envMapIntensity: 0.95 });
    const bandMat = new THREE.MeshStandardMaterial({ map: TEX.hazard(), roughness: 0.62, metalness: 0.2, side: THREE.DoubleSide, envMapIntensity: 0.7 });
    this.barrelDefs.forEach(({ x, z }, bi) => {
      const g = new THREE.Group();
      const body = new THREE.Mesh(barrelGeo, barrelMat);
      body.castShadow = this.shadows; body.receiveShadow = this.shadows;
      g.add(body);
      for (const y of [0.03, 0.6, 1.17]) { const rim = new THREE.Mesh(rimGeo, rimMat); rim.position.y = y; rim.castShadow = this.shadows; g.add(rim); }
      for (const y of [0.47, 0.73]) { const rib = new THREE.Mesh(ribGeo, rimMat); rib.position.y = y; g.add(rib); }
      const lid = new THREE.Mesh(lidGeo, rimMat); lid.position.y = 1.192; g.add(lid);
      const lidRing = new THREE.Mesh(lidRingGeo, rimMat); lidRing.position.y = 1.205; g.add(lidRing);
      const bungs = new THREE.Mesh(bungGeo, rimMat); bungs.castShadow = this.shadows; g.add(bungs);
      for (const y of [0.2, 0.99]) { const band = new THREE.Mesh(bandGeo, bandMat); band.position.y = y; g.add(band); }
      g.position.set(x, 0, z);
      g.rotation.y = Math.abs(Math.sin(x * 12.7 + z * 4.3 + bi)) * Math.PI * 2;
      group.add(g);
      const box = this.physics.addBox(x - 0.36, 0, z - 0.36, x + 0.36, 1.2, z + 0.36, { type: 'barrel', dynamic: true });
      { const V = (a, b, c) => new THREE.Vector3(a, b, c), P = (a, c) => ({ min: V(x - a, 0, z - c), max: V(x + a, 1.2, z + c) }); box.parts = [P(0.4, 0.17), P(0.17, 0.4), P(0.3, 0.3)]; box.hull = P(0.4, 0.4); } // round, for bullets
      const barrel = { mesh: g, box, x, z, hp: 30, alive: true, respawn: 0 };
      box.barrel = barrel;
      barrels.push(barrel);
    });

    // ---- dynamic point lights requested by props
    for (const l of this.lightDefs.slice(0, 6)) {
      const pl = new THREE.PointLight(l.color, l.intensity, l.dist, 1.7);
      pl.position.set(l.x, l.y, l.z);
      group.add(pl);
    }

    const spawnPoints = [];
    for (const [x, z] of this.rawSpawns) {
      if (this.physics.footprintBlocked(x, z, 0.5, 0, 1.8, 0.45)) continue;
      spawnPoints.push({ x, z, yaw: Math.atan2(x, z) });
    }

    let weather = null, motes = null;
    if (this.theme.weather) {
      weather = makeWeather(this.theme.weather, this.quality, this.theme.dry);
      group.add(weather.object);
    }
    if (this.theme.motes !== false) {
      motes = makeMotes(this.quality, this.theme.moteColor ?? 0xffe6bd);
      group.add(motes.object);
    }

    const skyMat = this.skyMat, ground = this.ground;
    return {
      ground,
      id: this.def.id,
      name: this.def.name,
      theme: this.theme,
      group,
      spawnPoints,
      barrels, panes: this.paneDefs, paneMesh, crates: this.crateDefs, crateMeshes: this.crateMeshes || [],
      minimapRects: this.rects, lake: this.lake || null, paths: this.paths || [], garage: this.garage || [],
      navCell: this.def.navCell,
      bounds: { minX: -this.W, maxX: this.W, minZ: -this.D, maxZ: this.D },
      weather,
      skyUpdate(time, dt, camera, pixelHeight, fov) {
        if (skyMat) skyMat.uniforms.time.value = time;
        ground.time.value = time;
        if (motes) motes.update(dt, camera, pixelHeight, fov);
      }
    };
  }
}

// Releases GPU resources of a previously built map (shared cached textures are kept).
export function disposeMap(map) {
  map.group.parent?.remove(map.group);
  map.ground?.dispose();
  map.group.traverse((o) => {
    if (o.geometry && o.geometry !== glowQuad) o.geometry.dispose();
    if (o.material) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (m.userData && m.userData.shared) continue;
        // Only cloned floor textures are owned by the map; cached textures are shared.
        for (const k of ['map', 'normalMap', 'roughnessMap']) {
          const t = m[k];
          if (t && t.userData && t.userData.own) t.dispose();
        }
        m.dispose();
      }
    }
  });
}

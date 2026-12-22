// Buildings. house() makes anything from a mud hut to a six-storey block: ground floor walls people can
// walk through, furnished rooms, recessed windows above, roofs with their clutter, and closed facades
// for the edges of a map. Sizes are in metres and everything stays axis-aligned so bots can use it.
import * as THREE from 'three';
import { worldBox, mulberry } from './mapkit.js';
import { paint, basics } from './surfaces.js';
import { furnish, textSign } from './props.js';

export const box = (k, w, h, d, x, y, z, key, tile = 3) => k.deco(worldBox(w, h, d, x, y, z, tile), key);
const DIR = { n: [0, -1, Math.PI], s: [0, 1, 0], w: [-1, 0, -Math.PI / 2], e: [1, 0, Math.PI / 2] };
const alongX = (f) => f === 'n' || f === 's';

// A box fixed to a wall face. a: position along the wall, out: how far its centre stands off the face.
export function onFace(k, f, c, a, y, out, len, h, dep, key) {
  const [dx, dz] = DIR[f];
  if (alongX(f)) box(k, len, h, dep, a, y, c + dz * out, key); else box(k, dep, h, len, c + dx * out, y, a, key);
}
function pane(k, f, c, a, y, out, len, h, cell, lit) {
  const g = new THREE.PlaneGeometry(len, h), uv = g.attributes.uv, i = cell % 4, j = lit ? 3 : (cell >> 2) % 3, [dx, dz, ry] = DIR[f];
  for (let q = 0; q < 4; q++) uv.setXY(q, (i + 0.03 + uv.getX(q) * 0.94) / 4, 1 - (j + 0.97 - uv.getY(q) * 0.94) / 4);
  g.rotateY(ry); if (alongX(f)) g.translate(a, y, c + dz * out); else g.translate(c + dx * out, y, a);
  k.deco(g, lit ? 'paneLit' : 'pane');
}
// window joinery around an opening: outer frame, a cross bar and a stone sill
function joinery(k, f, c, a, y, out, w, h, key, sill, full) {
  const t = 0.07;
  if (full) { for (const s of [-1, 1]) { onFace(k, f, c, a + s * (w / 2 - t / 2), y, out, t, h, 0.08, key); onFace(k, f, c, a, y + s * (h / 2 - t / 2), out, w, t, 0.08, key); } }
  if (full === false && k.quality.low) { if (sill) onFace(k, f, c, a, y - h / 2 - 0.05, 0.05, w + 0.24, 0.1, 0.24, sill); return; }
  onFace(k, f, c, a, y, out, 0.05, h, 0.06, key); if (h > 1) onFace(k, f, c, a, y + h * 0.18, out, w, 0.05, 0.06, key);
  if (sill) onFace(k, f, c, a, y - h / 2 - 0.05, 0.05, w + 0.24, 0.1, 0.24, sill);
}

// Upper-floor wall with real recessed windows, built from strips so the reveals catch the light.
function skin(k, f, c, a0, a1, y0, floors, o, r) {
  const { fh, key, trim, dep = 0.24, ww = 1.2, wh = 1.55, sill = 0.95, frame = 'frameWhite' } = o, len = a1 - a0, full = !k.quality.low && !o.far;
  const n = Math.max(1, Math.round((len - 0.6) / (o.bay ?? 2.7))), p = len / n; let y = y0;
  for (let j = 0; j < floors; j++) {
    const base = y0 + j * fh, ws = base + sill, wt = ws + wh;
    onFace(k, f, c, (a0 + a1) / 2, (y + ws) / 2, -dep / 2, len, ws - y, dep, key); y = wt;
    for (let i = 0; i <= n; i++) { const s0 = i ? a0 + (i - 0.5) * p + ww / 2 : a0, s1 = i < n ? a0 + (i + 0.5) * p - ww / 2 : a1; if (s1 - s0 > 0.02) onFace(k, f, c, (s0 + s1) / 2, (ws + wt) / 2, -dep / 2, s1 - s0, wh, dep, key); }
    for (let i = 0; i < n; i++) {
      const a = a0 + (i + 0.5) * p, lit = r() < (o.lit ?? 0.14), cy = (ws + wt) / 2, bal = o.balcony && (i + j) % o.balcony === 0;
      pane(k, f, c, a, cy, -dep + 0.02, ww, wh, (r() * 12) | 0, lit); joinery(k, f, c, a, cy, -dep + 0.05, ww, wh, frame, bal ? null : trim, full);
      if (o.lintel && !o.far) onFace(k, f, c, a, wt + 0.13, 0.03, ww + 0.34, 0.24, 0.1, trim);
      if (o.shutter) for (const s of [-1, 1]) onFace(k, f, c, a + s * (ww * 0.75 + 0.05), cy, 0.03, ww * 0.46, wh + 0.04, 0.05, o.shutter);
      if (bal) {
        const by = base + 0.02, bw = ww + 1.0; onFace(k, f, c, a, by, 0.5, bw, 0.14, 1.0, trim); onFace(k, f, c, a, by + 1.0, 0.98, bw, 0.05, 0.05, 'gun');
        for (const s of [-1, 1]) onFace(k, f, c, a + s * bw / 2, by + 1.0, 0.5, 0.05, 0.05, 1.0, 'gun');
        const bars = full ? Math.round(bw / 0.16) : 6; for (let q = 0; q <= bars; q++) onFace(k, f, c, a - bw / 2 + (q * bw) / bars, by + 0.53, 0.98, 0.022, 0.92, 0.022, 'gun');
      } else if (o.ac && r() < o.ac) { onFace(k, f, c, a, ws - 0.28, 0.24, 0.82, 0.5, 0.42, 'plasticWhite'); onFace(k, f, c, a - 0.1, ws - 0.28, 0.46, 0.46, 0.4, 0.02, 'gun'); }
    }
    if (o.course !== false && j) onFace(k, f, c, (a0 + a1) / 2, base - 0.02, 0.04, len + 0.08, 0.16, 0.12, trim);
  }
  const top = y0 + floors * fh; if (top - y > 0.02) onFace(k, f, c, (a0 + a1) / 2, (y + top) / 2, -dep / 2, len, top - y, dep, key);
}

// Ground-floor frontage that cannot be entered: doors, shop windows and shutters standing proud of a wall.
function frontage(k, f, c, a0, a1, h, o, r) {
  const n = Math.max(1, Math.round((a1 - a0) / (o.frontBay ?? 3.4))), p = (a1 - a0) / n, kinds = o.front || ['window', 'door', 'window'], trim = o.trim, fr = o.frame || 'frameWhite';
  for (let i = 0; i < n; i++) {
    const a = a0 + (i + 0.5) * p, kind = kinds[(i + (o.shift || 0)) % kinds.length];
    if (kind === 'door') {
      for (const s of [-1, 1]) onFace(k, f, c, a + s * 0.62, 1.2, 0.05, 0.14, 2.4, 0.12, trim); onFace(k, f, c, a, 2.46, 0.06, 1.5, 0.18, 0.16, trim);
      onFace(k, f, c, a, 1.16, 0.02, 1.1, 2.3, 0.06, o.doorKey || 'frameWood'); for (const y of [0.62, 1.6]) onFace(k, f, c, a, y, 0.055, 0.72, 0.72, 0.03, o.doorKey || 'frameWood'); onFace(k, f, c, a + 0.42, 1.1, 0.09, 0.05, 0.14, 0.06, 'steel'); onFace(k, f, c, a, 0.06, 0.3, 1.6, 0.12, 0.6, trim);
    } else if (kind === 'shop') {
      const w = p - 0.7; onFace(k, f, c, a, 0.3, 0.06, w, 0.6, 0.14, o.shopKey || 'frameDark'); pane(k, f, c, a, 1.55, 0.05, w - 0.1, 1.9, (r() * 12) | 0, r() < 0.4);
      for (let q = 0; q <= 3; q++) onFace(k, f, c, a - w / 2 + (q * w) / 3, 1.55, 0.08, 0.07, 1.9, 0.08, o.shopKey || 'frameDark'); onFace(k, f, c, a, 2.72, 0.09, w + 0.2, 0.44, 0.18, o.shopKey || 'frameDark');
      if (o.awning !== false) awning(k, f, c, a, 2.55, w, ['cloth0', 'cloth1', 'cloth2', 'cloth3'][(r() * 4) | 0]);
    } else if (kind === 'roller') {
      const w = p - 0.6; onFace(k, f, c, a, 1.35, 0.03, w, 2.7, 0.05, paint(k, 'tin')); for (const s of [-1, 1]) onFace(k, f, c, a + (s * w) / 2, 1.4, 0.07, 0.14, 2.8, 0.14, 'gun'); onFace(k, f, c, a, 2.86, 0.16, w + 0.2, 0.36, 0.32, 'gun');
    } else if (kind === 'window') {
      const w = 1.3; pane(k, f, c, a, 1.65, 0.02, w, 1.35, (r() * 12) | 0, r() < 0.2); joinery(k, f, c, a, 1.65, 0.05, w, 1.35, fr, trim, true); if (o.shutter) for (const s of [-1, 1]) onFace(k, f, c, a + s * 1.02, 1.65, 0.04, 0.6, 1.42, 0.05, o.shutter);
      if (o.lintel) onFace(k, f, c, a, 2.46, 0.03, w + 0.34, 0.24, 0.1, trim);
    }
  }
}

export function awning(k, f, c, a, y, w, key) {
  const [dx, dz, ry] = DIR[f], g = new THREE.BoxGeometry(w, 0.05, 1.5); g.rotateX(0.38); g.translate(0, y, 0.72); g.rotateY(ry); if (alongX(f)) g.translate(a, 0, c); else g.translate(c, 0, a); k.deco(g, key);
  onFace(k, f, c, a, y - 0.36, 1.42, w, 0.24, 0.03, key); for (const s of [-1, 1]) onFace(k, f, c, a + (s * w) / 2, y - 0.24, 0.7, 0.04, 0.04, 1.4, 'gun');
  void dx; void dz;
}

// Wall with openings. Each gap: { at (from the middle of the wall), w, type: 'door' | 'window' | 'open' }
export function wallWith(k, f, c, a0, a1, h, gaps, o) {
  const t = o.t ?? 0.35, [dx, dz] = DIR[f], mid = (a0 + a1) / 2, seg = (s0, s1, y0, y1, type = 'wall') => {
    if (s1 - s0 < 0.02 || y1 - y0 < 0.02) return; const lo = Math.min(c, c - (alongX(f) ? dz : dx) * t), hi = Math.max(c, c - (alongX(f) ? dz : dx) * t);
    if (alongX(f)) k.solid(s0, y0, lo, s1, y1, hi, o.key, type, { minimap: y0 < 2 }); else k.solid(lo, y0, s0, hi, y1, s1, o.key, type, { minimap: y0 < 2 });
    if (o.inner) onFace(k, f, c, (s0 + s1) / 2, (y0 + y1) / 2, -t - 0.012, s1 - s0, y1 - y0, 0.024, o.inner);
  };
  const list = gaps.map((g) => { const w = g.w ?? (g.type === 'window' ? 1.7 : 2.3); return { ...g, w, s0: mid + (g.at || 0) - w / 2, s1: mid + (g.at || 0) + w / 2 }; }).sort((p, q) => p.s0 - q.s0);
  let cur = a0;
  for (const g of list) {
    const a = (g.s0 + g.s1) / 2, head = Math.min(h, g.head ?? (g.type === 'window' ? 2.2 : 2.5)); seg(cur, g.s0, 0, h); cur = g.s1;
    if (g.type === 'window') {
      seg(g.s0, g.s1, 0, 1.0, 'barrier'); onFace(k, f, c, a, 1.02, -t / 2, g.w + 0.2, 0.07, t + 0.18, o.trim); (k.sills || (k.sills = [])).push({ x: alongX(f) ? a : c - dx * t / 2, z: alongX(f) ? c - dz * t / 2 : a });
      k.pane(alongX(f) ? a : c - dx * t / 2, (head + 1.02) / 2, alongX(f) ? c - dz * t / 2 : a, g.w - 0.06, head - 1.08, alongX(f));
      for (const s of [-1, 1]) onFace(k, f, c, a + s * (g.w / 2 - 0.03), (head + 1) / 2, -t / 2, 0.06, head - 1, 0.1, o.frame);
      onFace(k, f, c, a, head - 0.03, -t / 2, g.w, 0.06, 0.1, o.frame); if (o.lintel) onFace(k, f, c, a, head + 0.12, 0.03, g.w + 0.4, 0.24, 0.1, o.trim);
      if (o.shutter) for (const s of [-1, 1]) onFace(k, f, c, a + s * (g.w * 0.75 + 0.02), (head + 1) / 2, 0.03, g.w * 0.48, head - 0.94, 0.05, o.shutter);
    } else if (g.type !== 'open') {
      for (const s of [-1, 1]) onFace(k, f, c, a + s * (g.w / 2 - 0.05), head / 2, -t / 2, 0.1, head, t + 0.1, o.frame); onFace(k, f, c, a, head - 0.05, -t / 2, g.w, 0.1, t + 0.1, o.frame);
      if (o.lintel) onFace(k, f, c, a, head + 0.14, 0.03, g.w + 0.5, 0.28, 0.1, o.trim); if (g.awning) awning(k, f, c, a, head + 0.4, g.w + 1.2, g.awning);
      if (g.lamp !== false && o.lamps !== false) { onFace(k, f, c, a + g.w / 2 + 0.4, 2.35, 0.12, 0.1, 0.3, 0.24, 'gun'); onFace(k, f, c, a + g.w / 2 + 0.4, 2.22, 0.2, 0.16, 0.12, 0.16, 'lampWarm'); }
    }
    if (head < h) seg(g.s0, g.s1, head, h);
  }
  seg(cur, a1, 0, h);
}

// Sloped roof along the longer side, or a flat roof with a parapet and its clutter.
function gable(k, x, z, w, d, y, o) {
  const along = o.ridge ? o.ridge === 'x' : w >= d, L = (along ? w : d) + 1.0, S = (along ? d : w) / 2 + 0.55, rise = o.rise ?? S * 0.55, len = Math.hypot(S, rise), ang = Math.atan2(rise, S), key = paint(k, o.roof || 'tileRed');
  const put = (g, kk) => { if (!along) g.rotateY(Math.PI / 2); g.translate(x, y, z); k.deco(g, kk); };
  for (const s of [-1, 1]) {
    const g = worldBox(L, 0.14, len, 0, 0, 0); g.rotateX(s * ang); g.translate(0, rise / 2 + 0.02, (s * S) / 2); put(g, key);
    const fa = new THREE.BoxGeometry(L, 0.2, 0.06); fa.translate(0, -0.03, s * S); put(fa, o.trim); const gu = new THREE.CylinderGeometry(0.08, 0.08, L, 6); gu.rotateZ(Math.PI / 2); gu.translate(0, 0.02, s * (S + 0.09)); put(gu, 'gun');
    const tri = new THREE.BufferGeometry(), X = s * (along ? w : d) / 2, hw = S - 0.55, R = rise * (hw / S);
    tri.setAttribute('position', new THREE.Float32BufferAttribute([X, 0, -hw, X, 0, hw, X, R, 0], 3)); tri.setAttribute('uv', new THREE.Float32BufferAttribute([-hw / 3, 0, hw / 3, 0, 0, R / 3], 2)); tri.setIndex(s > 0 ? [0, 2, 1] : [0, 1, 2]); tri.computeVertexNormals(); put(tri, o.key);
    for (const q of [-1, 1]) { const b = new THREE.BoxGeometry(0.07, 0.24, len); b.rotateX(q * ang); b.translate(s * (L / 2 - 0.03), rise / 2 - 0.05, (q * S) / 2); put(b, o.trim); }
  }
  const cap = new THREE.CylinderGeometry(0.13, 0.13, L, 8); cap.rotateZ(Math.PI / 2); cap.translate(0, rise + 0.06, 0); put(cap, key);
  if (o.chimney !== false) { const g = worldBox(0.8, 2.0, 0.8, (along ? w : d) * 0.24, rise + 0.2, S * 0.3); put(g, paint(k, o.chimney || 'brickDark')); const c = new THREE.BoxGeometry(0.98, 0.14, 0.98); c.translate((along ? w : d) * 0.24, rise + 1.24, S * 0.3); put(c, o.trim); }
}
export function roofKit(k, x, z, w, d, y, r, n = 3, skip = []) {
  for (let i = 0; i < n; i++) {
    const kind = ['ac', 'vents', 'hatch', 'dish', 'mast', 'tank'][(r() * 6) | 0], px = x + (r() - 0.5) * (w - 3.4), pz = z + (r() - 0.5) * (d - 3.4); if (w < 4 || d < 4 || skip.includes(kind)) continue;
    if (kind === 'ac') { box(k, 1.7, 1.0, 1.1, px, y + 0.62, pz, 'plasticWhite'); box(k, 1.8, 0.12, 1.2, px, y + 0.1, pz, 'gun'); for (const s of [-0.42, 0.42]) { const g = new THREE.CylinderGeometry(0.34, 0.34, 0.06, 14); g.translate(px + s, y + 1.14, pz); k.deco(g, 'gun'); } k.pipe([px + 0.85, y + 0.4, pz], [px + 1.9, y + 0.1, pz + 0.3], 0.05, 'steel', 5); }
    else if (kind === 'vents') for (let q = 0; q < 3; q++) { k.pipe([px + q * 0.6, y, pz], [px + q * 0.6, y + 0.8, pz], 0.12, 'steel', 8); const g = new THREE.ConeGeometry(0.24, 0.18, 10); g.translate(px + q * 0.6, y + 0.92, pz); k.deco(g, 'steel'); }
    else if (kind === 'hatch') { box(k, 2.2, 2.1, 1.8, px, y + 1.05, pz, paint(k, 'stuccoGrey')); box(k, 2.4, 0.12, 2.0, px, y + 2.15, pz, 'gun'); box(k, 0.9, 1.8, 0.05, px, y + 0.92, pz + 0.92, 'frameDark'); }
    else if (kind === 'dish') { k.pipe([px, y, pz], [px, y + 0.9, pz], 0.04, 'steel', 6); const g = new THREE.SphereGeometry(0.5, 14, 6, 0, 6.29, 0, 0.9); g.rotateX(2.2); g.rotateY(r() * 6); g.translate(px, y + 1.1, pz); k.deco(g, 'chalk'); }
    else if (kind === 'mast') { k.pipe([px, y, pz], [px, y + 3.4, pz], 0.035, 'steel', 5); for (let q = 0; q < 4; q++) box(k, 1.1 - q * 0.2, 0.025, 0.025, px, y + 3.2 - q * 0.28, pz, 'steel'); }
    else { for (const sx of [-0.7, 0.7]) for (const sz of [-0.7, 0.7]) k.pipe([px + sx, y, pz + sz], [px + sx, y + 0.9, pz + sz], 0.05, 'steel', 5); const g = new THREE.CylinderGeometry(1.0, 1.0, 1.7, 18); g.translate(px, y + 1.75, pz); k.deco(g, paint(k, 'plank')); const c = new THREE.ConeGeometry(1.1, 0.5, 18); c.translate(px, y + 2.84, pz); k.deco(c, 'gun'); }
  }
}
function flat(k, x, z, w, d, y, o, r) {
  const ph = o.parapet ?? 0.75, t = 0.24;
  if (ph) for (const f of 'nsew') { const c = f === 'n' ? z - d / 2 : f === 's' ? z + d / 2 : f === 'w' ? x - w / 2 : x + w / 2, a = alongX(f) ? x : z, L = alongX(f) ? w : d - t * 2;
    onFace(k, f, c, a, y + ph / 2, -t / 2, L, ph, t, o.key); onFace(k, f, c, a, y + ph + 0.05, -t / 2, L + 0.12, 0.1, t + 0.14, o.trim);
    if (o.cornice) { onFace(k, f, c, a, y - 0.1, 0.1, L + 0.3, 0.2, 0.32, o.trim); onFace(k, f, c, a, y - 0.3, 0.05, L + 0.2, 0.2, 0.2, o.trim); if (!k.quality.low && !o.far) for (let q = a - L / 2 + 0.4; q < a + L / 2; q += 0.8) onFace(k, f, c, q, y - 0.3, 0.16, 0.16, 0.2, 0.2, o.trim); }
    if (o.vigas) for (let q = a - L / 2 + 0.7; q < a + L / 2 - 0.3; q += 1.15) onFace(k, f, c, q, y - 0.34, 0.16, 0.15, 0.15, 0.5, 'bark'); }
  roofKit(k, x, z, w, d, y + 0.02, r, o.kit ?? Math.min(5, 1 + Math.round((w * d) / 60)), o.noKit);
}

// x, z: centre. w, d: size. See the maps for examples of every option.
export function house(k, x, z, w, d, o = {}) {
  basics(k);
  if (o.closed && (Math.abs(x) > k.W + 16 || Math.abs(z) > k.D + 16)) o = { ...o, far: true, kit: 1 };
  const r = mulberry((Math.abs(x * 7919 + z * 104729 + w * 31) | 0) + (o.seed || 1)), h = o.h ?? 3.3, fh = o.fh ?? 3.1, up = o.floors ?? 0;
  const key = paint(k, o.key || 'stucco'), trim = o.trim ? paint(k, o.trim) : 'chalk', inner = paint(k, o.inner || 'inner'), t = o.t ?? 0.35, frame = o.frame || 'frameWhite';
  const st = { ...o, fh, key, trim, frame }, X0 = x - w / 2, X1 = x + w / 2, Z0 = z - d / 2, Z1 = z + d / 2, C = { n: Z0, s: Z1, w: X0, e: X1 }, A = (f) => (alongX(f) ? [X0, X1] : [Z0, Z1]), faces = o.faces || 'nsew', doors = o.doors || {};
  const upKey = o.upKey ? paint(k, o.upKey) : key;
  if (o.closed) {
    k.solid(X0, 0, Z0, X1, h, Z1, key, 'wall'); for (const f of faces) { const [a0, a1] = A(f); frontage(k, f, C[f], a0 + 0.3, a1 - 0.3, h, st, r); }
  } else {
    for (const f of 'nsew') { const [a0, a1] = A(f), q = alongX(f) ? 0 : t; wallWith(k, f, C[f], a0 + q, a1 - q, h, doors[f] || [], { ...st, t, inner }); }
    // closed windows on every long stretch of wall that has no opening of its own
    if (o.fill !== false) for (const f of faces) {
      const [a0, a1] = A(f), m = (a0 + a1) / 2, gaps = (doors[f] || []).map((g) => { const q = (g.w ?? 2.3) / 2 + (o.shutter ? 0.9 : 0.5); return [m + (g.at || 0) - q, m + (g.at || 0) + q]; }).sort((p, q) => p[0] - q[0]); let c0 = a0 + 0.4;
      for (const [s0, e0] of [...gaps, [a1 - 0.4, a1]]) { const L = s0 - c0, n = Math.floor(L / 3.1 + 0.25); for (let i = 0; i < n; i++) { const a = c0 + ((i + 0.5) * L) / n, ww = 1.15; pane(k, f, C[f], a, 1.65, 0.02, ww, 1.25, (r() * 12) | 0, r() < 0.16); joinery(k, f, C[f], a, 1.65, 0.05, ww, 1.25, frame, trim, true); if (o.lintel) onFace(k, f, C[f], a, 2.4, 0.03, ww + 0.34, 0.24, 0.1, trim); if (o.shutter) for (const e of [-1, 1]) onFace(k, f, C[f], a + e * 0.9, 1.65, 0.04, 0.55, 1.3, 0.05, o.shutter); onFace(k, f, C[f], a, 1.65, -t - 0.03, ww, 1.25, 0.03, 'glass'); joinery(k, f, C[f], a, 1.65, -t - 0.05, ww, 1.25, frame, null, true); } c0 = e0; }
    }
    const fl = paint(k, o.floor || 'floorWood'); box(k, w - t * 2, 0.05, d - t * 2, x, 0.035, z, fl); (k.slabs || (k.slabs = [])).push({ minX: X0 + t, maxX: X1 - t, minZ: Z0 + t, maxZ: Z1 - t, maxY: 0.06 });
    box(k, w - t * 2, 0.04, d - t * 2, x, h - 0.02, z, inner);
    // inside walls: [axis, position from the middle, [doorway positions]]
    const rooms = [[X0 + t, Z0 + t, X1 - t, Z1 - t]], ways = [];
    for (const f of 'nsew') for (const g of doors[f] || []) { const m = alongX(f) ? x : z, a = m + (g.at || 0); ways.push(alongX(f) ? [a, C[f]] : [C[f], a]); }
    for (const [ax, pos, gaps] of o.walls || []) {
      const c = (ax === 'x' ? x : z) + pos, f = ax === 'x' ? 'e' : 's', b = ax === 'x' ? [Z0 + t, Z1 - t] : [X0 + t, X1 - t];
      wallWith(k, f, c + 0.09, b[0], b[1], h, (gaps || [0]).map((q) => ({ at: q, w: 2.3, lamp: false })), { ...st, key: inner, t: 0.18, inner: null, lintel: false, frame, trim }); for (const q of gaps || [0]) { const m = (b[0] + b[1]) / 2 + q; ways.push(ax === 'x' ? [c, m] : [m, c]); }
      for (let i = rooms.length - 1; i >= 0; i--) { const R = rooms[i], v = ax === 'x' ? 0 : 1; if (c > R[v] + 1 && c < R[v + 2] - 1) { const N = [...R]; R[v + 2] = c - 0.1; N[v] = c + 0.1; rooms.push(N); } }
    }
    rooms.forEach((R, i) => {
      const cx = (R[0] + R[2]) / 2, cz = (R[1] + R[3]) / 2; box(k, 1.1, 0.06, 0.24, cx, h - 0.08, cz, 'lampWarm'); box(k, 1.2, 0.05, 0.34, cx, h - 0.045, cz, 'gun');
      const kind = Array.isArray(o.use) ? o.use[i % o.use.length] : o.use; if (kind) furnish(k, R, kind, ways, r);
    });
  }
  // plinth and the band between shop level and the floors above
  if (o.plinth !== false) for (const f of faces) { const [a0, a1] = A(f), gaps = o.closed ? [] : (doors[f] || []).filter((g) => g.type !== 'window').map((g) => { const m = (a0 + a1) / 2 + (g.at || 0), W = (g.w ?? 2.3) / 2; return [m - W, m + W]; }).sort((p, q) => p[0] - q[0]); let c0 = a0; for (const [s, e] of [...gaps, [a1, a1]]) { if (s - c0 > 0.05) onFace(k, f, C[f], (c0 + s) / 2, 0.2, 0.035, s - c0, 0.4, 0.07, o.closed && (o.front || []).includes('door') ? key : trim); c0 = e; } }
  const top = h + up * fh;
  if (up) {
    if (!o.far) k.physics.addBox(X0, h, Z0, X1, top, Z1, { type: 'wall' }); const dep = o.dep ?? 0.24;
    box(k, w - dep * 2, up * fh, d - dep * 2, x, h + (up * fh) / 2, z, upKey);
    for (const f of 'nsew') { const [a0, a1] = A(f), q = alongX(f) ? 0 : dep; if (faces.includes(f)) skin(k, f, C[f], a0 + q, a1 - q, h, up, { ...st, key: upKey, dep, wh: Math.min(o.wh ?? 1.55, fh - 1.1) }, r); else onFace(k, f, C[f], (a0 + a1) / 2, h + (up * fh) / 2, -dep / 2, a1 - a0 - q * 2, up * fh, dep, upKey); if (faces.includes(f)) onFace(k, f, C[f], (a0 + a1) / 2, h, 0.06, a1 - a0 + 0.12, 0.24, 0.16, trim); }
    if (o.fireEscape) fireEscape(k, o.fireEscape, C[o.fireEscape], (alongX(o.fireEscape) ? x : z) + (o.escapeAt || 0), h, up, fh);
  } else if (!o.closed) k.physics.addBox(X0, h, Z0, X1, h + 0.2, Z1, { type: 'roof' });
  if (o.pitch) { if (!up && !o.closed) box(k, w, 0.1, d, x, h + 0.05, z, key); gable(k, x, z, w, d, top + (up || o.closed ? 0 : 0.1), st); }
  else { box(k, w, 0.2, d, x, top + 0.1, z, o.roofKey ? paint(k, o.roofKey) : 'trim'); flat(k, x, z, w, d, top + 0.2, st, r); }
  if (!k.quality.low && faces.length > 1 && !o.pitch) k.pipe([X0 - 0.09, 0.1, Z1 - 0.3], [X0 - 0.09, top, Z1 - 0.3], 0.055, 'gun', 6);
  if (o.sign) { const [f, text, color, at = 0, sy = h + 0.02, sw = Math.min(7, 0.62 * text.length + 1)] = o.sign, [dx, dz] = DIR[f]; textSign(k, text, alongX(f) ? x + at : C[f] + dx * 0.24, sy, alongX(f) ? C[f] + dz * 0.24 : z + at, sw, 0.85, f, color); }
  return top;
}

function fireEscape(k, f, c, a, h, up, fh) {
  for (let j = 0; j < up; j++) {
    const y = h + j * fh + 0.1; onFace(k, f, c, a, y, 0.65, 3.6, 0.07, 1.2, 'gun'); for (const yy of [0.5, 1.0]) onFace(k, f, c, a, y + yy, 1.22, 3.6, 0.04, 0.04, 'gun');
    for (let q = -1.8; q <= 1.81; q += 0.45) onFace(k, f, c, a + q, y + 0.5, 1.22, 0.03, 1, 0.03, 'gun'); for (const s of [-1, 1]) onFace(k, f, c, a + s * 1.8, y + 1.0, 0.65, 0.04, 0.04, 1.2, 'gun');
    if (j < up - 1) { const n = 9, s = j % 2 ? 1 : -1; for (let q = 0; q < n; q++) onFace(k, f, c, a + s * (-1.2 + (q * 2.4) / n), y + ((q + 1) * fh) / n, 0.75, 0.3, 0.04, 0.6, 'gun'); }
  }
}

// A line of closed buildings along one edge of the map. f: the side of each building people see.
// list: [width, options] ...; the back stands on the map edge.
export function row(k, f, edge, from, list, depth = 7) {
  let a = from;
  for (const [w, o] of list) {
    if (o) { const c = a + w / 2, dep = o.depth ?? depth, off = (f === 's' || f === 'e' ? 1 : -1) * (dep / 2 - (o.set ?? 0)), opt = { closed: true, faces: f, ...o }; if (alongX(f)) house(k, c, edge - off, w, dep, opt); else house(k, edge - off, c, dep, w, opt); }
    a += w;
  }
}

// Steps people and bots can walk: a smooth ramp underneath, real treads on top.
export function stairs(k, x0, x1, z0, z1, axis, h0, h1, key = 'concrete', rail = true) {
  k.physics.addRamp(x0, x1, z0, z1, axis, h0, h1); k.rects.push({ minX: x0, minZ: z0, maxX: x1, maxZ: z1, h: Math.max(h0, h1) * 0.5, type: 'ramp' });
  const n = Math.max(3, Math.round(Math.abs(h1 - h0) / 0.2)), L = axis === 'z' ? z1 - z0 : x1 - x0, s = L / n; paint(k, key);
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, y = Math.max(0.1, h0 + (h1 - h0) * t + Math.abs(h1 - h0) / n / 2 - 0.04), a = (axis === 'z' ? z0 : x0) + s * (i + 0.5); if (axis === 'z') box(k, x1 - x0, y, s, (x0 + x1) / 2, y / 2, a, key); else box(k, s, y, z1 - z0, a, y / 2, (z0 + z1) / 2, key); }
  if (rail) for (const e of [0, 1]) { const P = (t, y) => (axis === 'z' ? [e ? x1 - 0.06 : x0 + 0.06, h0 + (h1 - h0) * t + y, z0 + L * t] : [x0 + L * t, h0 + (h1 - h0) * t + y, e ? z1 - 0.06 : z0 + 0.06]); k.pipe(P(0, 0.95), P(1, 0.95), 0.03, 'gun', 6); for (let i = 0; i <= 4; i++) k.pipe(P(i / 4, 0), P(i / 4, 0.95), 0.022, 'gun', 5); }
}
// Raised flat block with a wall or railing round the edges that are not listed in `open`.
export function terrace(k, x0, z0, x1, z1, h, o = {}) {
  basics(k); const key = paint(k, o.key || 'concrete'), rh = o.rail ?? 0.9, edge = (f, c, a0, a1) => {
    if ((o.open || '').includes(f)) return; for (const [s, e] of (o.gaps?.[f] ? split(a0, a1, o.gaps[f]) : [[a0, a1]])) { if (e - s < 0.05) continue; const [dx, dz] = DIR[f], i = 0.12;
      if (alongX(f)) k.physics.addBox(s, h, Math.min(c, c - dz * i), e, h + rh, Math.max(c, c - dz * i), { type: 'railing', pass: !!o.bars }); else k.physics.addBox(Math.min(c, c - dx * i), h, s, Math.max(c, c - dx * i), h + rh, e, { type: 'railing', pass: !!o.bars });
      if (o.bars) { onFace(k, f, c, (s + e) / 2, h + rh, -0.06, e - s, 0.05, 0.06, 'gun'); onFace(k, f, c, (s + e) / 2, h + rh * 0.5, -0.06, e - s, 0.04, 0.04, 'gun'); for (let q = s; q <= e + 0.01; q += Math.max(0.4, (e - s) / Math.round((e - s) / 1.2))) onFace(k, f, c, q, h + rh / 2, -0.06, 0.05, rh, 0.05, 'gun'); }
      else { onFace(k, f, c, (s + e) / 2, h + rh / 2, -0.1, e - s, rh, 0.2, key); onFace(k, f, c, (s + e) / 2, h + rh + 0.04, -0.1, e - s + 0.06, 0.08, 0.3, 'trim'); } } };
  k.solid(x0, 0, z0, x1, h, z1, key, 'platform'); box(k, x1 - x0, 0.03, z1 - z0, (x0 + x1) / 2, h + 0.015, (z0 + z1) / 2, o.floor ? paint(k, o.floor) : 'trim');
  if (o.front) { const r = mulberry((x0 * 91 + z0 * 7) | 0); for (const f of o.frontFaces || 'nsew') { const c = f === 'n' ? z0 : f === 's' ? z1 : f === 'w' ? x0 : x1, [a0, a1] = alongX(f) ? [x0, x1] : [z0, z1]; frontage(k, f, c, a0 + 0.2, a1 - 0.2, h, { trim: 'chalk', frame: 'frameWood', awning: false, ...o }, r); } }
  edge('n', z0, x0, x1); edge('s', z1, x0, x1); edge('w', x0, z0, z1); edge('e', x1, z0, z1);
}
function split(a0, a1, [s, e]) { return [[a0, s], [e, a1]]; }

// Distant towers with rows of windows, set in a ring outside the map.
export function skyline(k, n, rx, rz, hMin, hMax, o = {}) {
  basics(k); const r = mulberry(o.seed || 77);
  for (let i = 0; i < n; i++) {
    const a = ((i + r() * 0.6) / n) * Math.PI * 2; if (o.skip && o.skip(Math.cos(a), Math.sin(a))) continue; const q = 1 + r() * (o.spread ?? 0.6), w = 12 + r() * 16, d = 12 + r() * 14, h = hMin + r() ** 1.6 * (hMax - hMin), X = Math.cos(a) * rx * q, Z = Math.sin(a) * rz * q, ry = Math.round(r() * 3) * 0.2 - 0.3, key = o.key || 'towerface';
    const put = (W, H, D, y, kk, tile) => { const g = tile ? worldBox(W, H, D, 0, 0, 0, tile) : new THREE.BoxGeometry(W, H, D); g.rotateY(ry); g.translate(X, y, Z); k.deco(g, kk); };
    put(w, h, d, h / 2, key, 24); if (h > 30 && r() < 0.7) { const h2 = h * (0.2 + r() * 0.25); put(w * 0.68, h2, d * 0.68, h + h2 / 2, key, 24); if (r() < 0.6) { k.pipe([X, h + h2, Z], [X, h + h2 + 8, Z], 0.16, 'dark', 4); } } else put(w * 0.3, 2.4, d * 0.3, h + 1.2, 'slate'); put(w + 0.6, 0.6, d + 0.6, h, 'slate');
  }
}

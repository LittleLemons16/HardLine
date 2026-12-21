// Parametric gun builder: assembles a viewmodel (or gunsmith preview)
// from a gun's model parameters plus its attachments and camo.
// Convention: barrel points to -Z, origin near the receiver centre line.
import * as THREE from 'three';
import { CAMOS, ATTACHMENTS } from './weapondata.js';
import {
  std, MAT, finishMat, box, cyl, vcyl, xcyl, ball, ring, tube, rivet, hands, muzzleFlash, buildOptic, buildMuzzle,
  buildLaser, buildVGrip, buildAGrip, buildBipod, buildMag, triggerAssembly
} from './gunparts.js';

export { MAT };
const PISTOL_OPTICS = ['reddot', 'reflex', 'microdot'];

// ---------------------------------------------------------------- camo textures
const camoCache = new Map();
function camoTexture(c, seed = 1) {
  const S = 256;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d');
  const col = c.colors;
  let st = seed * 2654435761 >>> 0;
  const rnd = () => { st = (st + 0x6D2B79F5) >>> 0; let t = st; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  g.fillStyle = col[0];
  g.fillRect(0, 0, S, S);
  const pick = () => col[1 + ((rnd() * (col.length - 1)) | 0)];
  // draw a shape at wrapped positions so the texture tiles
  const wrap = (fn) => { for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { g.save(); g.translate(ox, oy); fn(); g.restore(); } };
  const p = c.pattern;
  if (p === 'digital') {
    const cell = c.cell || 8;
    for (let y = 0; y < S; y += cell) for (let x = 0; x < S; x += cell) {
      if (rnd() < 0.55) { g.fillStyle = pick(); g.fillRect(x, y, cell, cell); if (rnd() < 0.4) g.fillRect(x + cell, y, cell, cell); if (rnd() < 0.3) g.fillRect(x, y + cell, cell, cell); }
    }
  } else if (p === 'blobs') {
    for (let i = 0; i < (c.count || 44); i++) {
      g.fillStyle = pick();
      const x = rnd() * S, y = rnd() * S, rx = 10 + rnd() * 30, ry = 6 + rnd() * 16, a = rnd() * 3;
      wrap(() => { g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, Math.PI * 2); g.fill(); });
    }
  } else if (p === 'splinter') {
    for (let i = 0; i < 70; i++) {
      g.fillStyle = pick();
      const x = rnd() * S, y = rnd() * S, r = 14 + rnd() * 34, a0 = rnd() * 6.28;
      wrap(() => { g.beginPath(); for (let k = 0; k < 5; k++) { const a = a0 + k * 1.25 + rnd() * 0.5, rr = r * (0.4 + rnd() * 0.8); g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fill(); });
    }
  } else if (p === 'dots') {
    for (let i = 0; i < 260; i++) { g.fillStyle = pick(); const x = rnd() * S, y = rnd() * S, r = 2 + rnd() * 5; wrap(() => { g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); }); }
  } else if (p === 'stripes') {
    for (let i = -6; i < 20; i++) {
      g.fillStyle = col[1 + (i & 1 ? 0 : 0)];
      g.beginPath();
      const x = i * 20;
      g.moveTo(x, 0);
      for (let y = 0; y <= S; y += 16) g.lineTo(x + y * 0.5 + Math.sin(y * 0.2 + i) * 6, y);
      for (let y = S; y >= 0; y -= 16) g.lineTo(x + y * 0.5 + 6 + Math.cos(y * 0.25 + i) * 4, y);
      g.fill();
    }
  } else if (p === 'weave') {
    for (let y = 0; y < S; y += 8) for (let x = 0; x < S; x += 8) {
      const odd = ((x + y) / 8) % 2;
      const grd = odd ? g.createLinearGradient(x, y, x + 8, y) : g.createLinearGradient(x, y, x, y + 8);
      grd.addColorStop(0, col[0]); grd.addColorStop(0.5, col[1]); grd.addColorStop(1, col[0]);
      g.fillStyle = grd;
      g.fillRect(x, y, 8, 8);
    }
  } else if (p === 'scales') {
    for (let y = -10; y < S + 10; y += 11) for (let x = -10; x < S + 10; x += 15) {
      const ox = Math.round(y / 11) % 2 ? 7.5 : 0;
      const grd = g.createRadialGradient(x + ox, y, 1, x + ox, y, 10);
      grd.addColorStop(0, col[2]); grd.addColorStop(0.7, col[0]); grd.addColorStop(1, col[1]);
      g.fillStyle = grd;
      g.beginPath(); g.arc(x + ox, y, 10, 0, Math.PI); g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 1; g.stroke();
    }
  } else if (p === 'hex') {
    const r = 12, h = r * Math.sqrt(3);
    for (let row = -1; row < S / h + 1; row++) for (let cx = -1; cx < S / (r * 1.5) + 1; cx++) {
      const x = cx * r * 1.5, y = row * h + (cx & 1 ? h / 2 : 0);
      g.fillStyle = rnd() < 0.35 ? pick() : col[0];
      g.beginPath(); for (let k = 0; k < 6; k++) g.lineTo(x + Math.cos(k * 1.047) * (r - 1.2), y + Math.sin(k * 1.047) * (r - 1.2)); g.closePath(); g.fill();
    }
  } else if (p === 'marble') {
    for (let i = 0; i < 14; i++) {
      g.strokeStyle = pick(); g.lineWidth = 1 + rnd() * 5; g.globalAlpha = 0.5 + rnd() * 0.5;
      let x = rnd() * S, y = rnd() * S, a = rnd() * 6.28;
      wrap(() => { g.beginPath(); g.moveTo(x, y); let px = x, py = y, pa = a; for (let k = 0; k < 14; k++) { pa += (rnd() - 0.5) * 1.6; px += Math.cos(pa) * 18; py += Math.sin(pa) * 18; g.lineTo(px, py); } g.stroke(); });
    }
    g.globalAlpha = 1;
  } else if (p === 'topo') {
    for (let i = 1; i < 14; i++) {
      g.strokeStyle = col[1 + (i % (col.length - 1))]; g.lineWidth = 1.4;
      const cx = rnd() * S, cy = rnd() * S;
      for (let k = 1; k < 7; k++) wrap(() => { g.beginPath(); for (let a = 0; a <= 6.4; a += 0.2) { const rr = k * 6 + Math.sin(a * 3 + i) * 3 + Math.cos(a * 5 + k) * 2; g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.8); } g.stroke(); });
    }
  } else if (p === 'flames') {
    for (let i = 0; i < 26; i++) {
      const x = rnd() * S, h = 40 + rnd() * 110, w = 10 + rnd() * 22;
      const grd = g.createLinearGradient(0, S, 0, S - h);
      grd.addColorStop(0, col[1]); grd.addColorStop(0.6, col[2]); grd.addColorStop(1, col[3] || col[2]);
      g.fillStyle = grd;
      wrap(() => { g.beginPath(); g.moveTo(x - w, S); g.quadraticCurveTo(x - w * 0.2, S - h * 0.5, x + (rnd() - 0.5) * 10, S - h); g.quadraticCurveTo(x + w * 0.2, S - h * 0.4, x + w, S); g.fill(); });
    }
  } else if (p === 'grid') {
    g.strokeStyle = col[1]; g.lineWidth = 1.5;
    for (let i = 0; i <= S; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, S); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(S, i); g.stroke(); }
    g.fillStyle = col[2] || col[1];
    for (let i = 0; i < 24; i++) g.fillRect(Math.floor(rnd() * 16) * 16 + 4, Math.floor(rnd() * 16) * 16 + 4, 8, 8);
  } else if (p === 'stars') {
    for (let i = 0; i < 18; i++) { const grd = g.createRadialGradient(0, 0, 0, 0, 0, 70); grd.addColorStop(0, col[1] + 'aa'); grd.addColorStop(1, col[1] + '00'); const x = rnd() * S, y = rnd() * S; wrap(() => { g.save(); g.translate(x, y); g.fillStyle = grd; g.fillRect(-70, -70, 140, 140); g.restore(); }); }
    for (let i = 0; i < 160; i++) { g.fillStyle = col[2 + ((rnd() * (col.length - 2)) | 0)] || '#fff'; const r = rnd() * 1.6 + 0.4; g.beginPath(); g.arc(rnd() * S, rnd() * S, r, 0, 6.3); g.fill(); }
  } else if (p === 'chevron') {
    for (let y = -16; y < S + 16; y += 24) { g.strokeStyle = col[1 + ((y / 24) & 1 ? 1 : 0) % (col.length - 1)]; g.lineWidth = 9; g.beginPath(); for (let x = 0; x <= S; x += 32) { g.lineTo(x, y + (x / 32 & 1 ? 12 : 0)); } g.stroke(); }
  } else if (p === 'checker') {
    const cs = 16;
    for (let y = 0; y < S; y += cs) for (let x = 0; x < S; x += cs) if (((x + y) / cs) & 1) { g.fillStyle = col[1]; g.fillRect(x, y, cs, cs); }
  }
  // finishing: fine grain + soft vignette banding so large flat areas read as painted metal / cerakote
  const img = g.getImageData(0, 0, S, S), d = img.data;
  const gr = c.grain ?? 14;
  for (let i = 0; i < d.length; i += 4) { const n = (rnd() - 0.5) * gr; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

function camoMat(id) {
  if (camoCache.has(id)) return camoCache.get(id);
  const c = CAMOS[id];
  const seed = [...id].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7);
  let mat;
  if (c.pattern === 'solid') mat = std(new THREE.Color(c.colors[0]).getHex(), c.metal ?? 0.3, c.rough ?? 0.5);
  else {
    const map = camoTexture(c, seed);
    mat = new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: c.bump ?? 0.35, metalness: c.metal ?? 0.15, roughness: c.rough ?? 0.7, envMapIntensity: c.metal > 0.5 ? 1.3 : 1 });
    if (c.glow) { mat.emissive = new THREE.Color(c.glow); mat.emissiveMap = map; mat.emissiveIntensity = 0.5; }
  }
  camoCache.set(id, mat);
  return mat;
}

// ---------------------------------------------------------------- long guns
function buildLong(gun, att, M, out) {
  const m = gun.model;
  const g = out.group;
  const R = m.rec;
  const front = R.front, back = R.front + R.len;
  const rh = R.h, rw = R.w;

  const magSpec = m.mag, magZ = magSpec.z ?? -0.06;
  // ---- receiver: upper, lower with magwell, bevels and controls
  box(g, rw, rh, R.len, M.body, 0, 0, front + R.len / 2);
  box(g, rw * 0.9, rh * 0.28, R.len * 0.94, M.body, 0, rh * 0.46, front + R.len * 0.5 - 0.002);
  box(g, rw * 0.88, rh * 0.46, R.len * 0.66, M.body, 0, -rh * 0.5, front + R.len * 0.7);
  if (magSpec.type !== 'grip' && magSpec.type !== 'shell' && magSpec.type !== 'clip' && magSpec.type !== 'belt') {
    box(g, (magSpec.w || 0.03) + 0.02, rh * 0.52, (magSpec.d || 0.06) + 0.022, M.body, 0, -rh * 0.56, magZ);
    box(g, 0.006, rh * 0.1, (magSpec.d || 0.06) + 0.028, MAT.dark, 0, -rh * 0.8, magZ);
  }
  // stamped side panels and receiver pins
  box(g, 0.002, rh * 0.3, R.len * 0.36, M.body, rw / 2 + 0.0008, -rh * 0.16, front + R.len * 0.64);
  box(g, 0.002, rh * 0.3, R.len * 0.36, M.body, -rw / 2 - 0.0008, -rh * 0.16, front + R.len * 0.64);
  box(g, rw * 1.03, rh * 0.14, R.len * 0.16, MAT.dark, 0, -rh * 0.52, back - R.len * 0.1);
  for (const sz of [0.14, 0.8]) {
    xcyl(g, 0.0052, rw + 0.005, MAT.metal, 0, -rh * 0.14, front + R.len * sz, 10);
    for (const sx of [-1, 1]) rivet(g, 0.0038, MAT.metal, sx * (rw / 2 + 0.0026), -rh * 0.14, front + R.len * sz, 'x', 0.004);
  }
  // ejection port, bolt carrier, deflector and forward assist on the right side
  box(g, 0.002, rh * 0.34, R.len * 0.24, MAT.dark, rw / 2 + 0.0008, rh * 0.1, front + R.len * 0.44);
  box(g, 0.003, rh * 0.15, R.len * 0.13, MAT.steel, rw / 2 + 0.002, rh * 0.1, front + R.len * 0.47);
  box(g, 0.002, rh * 0.05, R.len * 0.28, MAT.metal, rw / 2 + 0.0012, rh * 0.31, front + R.len * 0.44);
  ball(g, 0.0085, M.body, rw / 2 + 0.002, rh * 0.08, front + R.len * 0.28).scale.set(0.55, 1, 1.4);
  box(g, 0.003, 0.008, 0.022, MAT.dark, rw / 2 + 0.004, rh * 0.2, front + R.len * 0.3, 0, 0, 0.3);
  xcyl(g, 0.0042, 0.01, MAT.dark, rw / 2 + 0.005, rh * 0.16, back - 0.045, 8);
  // controls on the left: bolt catch, selector, takedown pin
  box(g, 0.004, 0.024, 0.014, MAT.metal, -rw / 2 - 0.002, -rh * 0.04, front + R.len * 0.3);
  box(g, 0.004, 0.012, 0.024, MAT.metal, -rw / 2 - 0.002, -rh * 0.12, front + R.len * 0.3, 0.4);
  xcyl(g, 0.006, 0.006, MAT.dark, -rw / 2 - 0.0025, -rh * 0.26, back - R.len * 0.34, 10);
  box(g, 0.004, 0.007, 0.032, MAT.dark, -rw / 2 - 0.005, -rh * 0.26, back - R.len * 0.34 + 0.008, 0.55, 0.3, 0);
  box(g, 0.004, 0.009, 0.028, MAT.steel, -rw / 2 - 0.0025, -rh * 0.2, back - R.len * 0.2);
  // mag release button on the right
  xcyl(g, 0.0075, 0.006, MAT.dark, rw / 2 + 0.002, -rh * 0.3, magZ + 0.045, 10);
  box(g, 0.004, 0.008, 0.02, MAT.steel, rw / 2 + 0.0025, -rh * 0.03, front + R.len * 0.2);
  // rear end plate and charging handle
  box(g, rw * 0.94, rh * 0.9, 0.012, MAT.dark, 0, 0, back + 0.006);
  box(g, rw * 0.5, 0.011, 0.024, MAT.dark, 0, rh / 2 + 0.004, back + 0.006);
  box(g, 0.03, 0.009, 0.014, MAT.metal, 0.008, rh / 2 + 0.006, back + 0.02);
  box(g, 0.008, 0.01, 0.016, MAT.metal, -0.018, rh / 2 + 0.006, back + 0.02);
  for (const sz of [0.12, 0.84]) for (const sx of [-1, 1]) rivet(g, 0.0026, MAT.steel, sx * (rw / 2 + 0.0015), -rh * 0.42, front + R.len * sz, 'x', 0.003);
  box(g, rw * 0.7, 0.005, 0.03, MAT.dark, 0, -rh * 0.72, back - 0.075);
  let topY = rh / 2;
  const hasOptic = att.optic !== 'iron';
  if (m.rail || hasOptic) {
    const rl = R.len * 0.9;
    box(g, 0.03, 0.01, rl, MAT.dark, 0, rh / 2 + 0.005, front + R.len / 2);
    for (let i = 0; i < Math.floor(rl / 0.022); i++) box(g, 0.034, 0.004, 0.007, MAT.dark, 0, rh / 2 + 0.011, front + 0.02 + i * 0.022);
    topY = rh / 2 + 0.013;
  }
  if (m.feed) {
    box(g, rw * 0.92, 0.02, R.len * 0.72, M.body, 0, rh / 2 + 0.01, front + R.len * 0.46);
    box(g, rw * 0.5, 0.008, R.len * 0.5, MAT.dark, 0, rh / 2 + 0.022, front + R.len * 0.46);
    for (let i = 0; i < 4; i++) box(g, rw * 0.96, 0.004, 0.004, MAT.metal, 0, rh / 2 + 0.017, front + R.len * 0.2 + i * 0.05);
    topY = Math.max(topY, rh / 2 + 0.024);
  }
  if (m.carry && !hasOptic) {
    // FAMAS-style carry handle arching over the receiver
    const cz = front + R.len * 0.5;
    box(g, 0.014, 0.032, 0.026, MAT.dark, 0, rh / 2 + 0.04, cz - 0.13);
    box(g, 0.014, 0.032, 0.026, MAT.dark, 0, rh / 2 + 0.04, cz + 0.11);
    box(g, 0.02, 0.016, 0.29, MAT.dark, 0, rh / 2 + 0.058, cz - 0.01);
    box(g, 0.008, 0.03, 0.02, MAT.metal, 0, rh / 2 + 0.036, cz + 0.02);
  }

  // handguard
  const bMul = att.barrel === 'short' ? 0.55 : att.barrel === 'long' ? 1.4 : att.barrel === 'heavy' ? 1.12 : 1;
  const rMul = att.barrel === 'heavy' ? 1.35 : 1;
  const H = m.hg;
  const hgLen = H.len * (att.barrel === 'short' ? 0.82 : att.barrel === 'long' ? 1.08 : 1);
  const hgFront = front - hgLen;
  const hgH = H.h || 0.05, hgW = H.w || 0.05;
  if (H.style === 'quad') {
    box(g, hgW * 0.9, hgH * 0.9, hgLen, M.furn, 0, 0.004, front - hgLen / 2);
    box(g, hgW, hgH * 0.46, hgLen * 0.96, MAT.dark, 0, 0.004, front - hgLen / 2);
    box(g, hgW + 0.003, hgH * 0.16, hgLen, M.furn, 0, hgH / 2 - 0.004, front - hgLen / 2);
    for (let i = 0; i < Math.floor(hgLen / 0.026); i++) {
      const z = front - 0.016 - i * 0.026;
      box(g, hgW + 0.007, 0.005, 0.012, MAT.dark, 0, hgH / 2 + 0.006, z);
      box(g, hgW + 0.005, 0.006, 0.014, MAT.dark, 0, -hgH / 2 - 0.002, z);
      if (i % 2 === 0) {
        box(g, 0.006, 0.006, 0.014, MAT.dark, hgW / 2 + 0.004, 0.008, z);
        box(g, 0.006, 0.006, 0.014, MAT.dark, -hgW / 2 - 0.004, 0.008, z);
      }
    }
    for (let i = 0; i < Math.floor(hgLen / 0.07); i++) {
      const z = front - 0.05 - i * 0.07;
      box(g, hgW * 0.3, 0.006, 0.038, MAT.dark, 0, -hgH * 0.16, z);
      box(g, 0.004, hgH * 0.24, 0.038, MAT.dark, hgW / 2 + 0.003, -0.008, z);
      box(g, 0.004, hgH * 0.24, 0.038, MAT.dark, -hgW / 2 - 0.003, -0.008, z);
    }
    box(g, hgW + 0.008, hgH + 0.008, 0.014, MAT.dark, 0, 0.002, front - hgLen + 0.007);
    ring(g, hgH * 0.62, 0.005, MAT.metal, 0, 0.004, front - 0.004, 16);
  } else if (H.style === 'round') {
    const ry = -0.004;
    cyl(g, hgH / 2, hgLen, M.furn, 0, ry, front - hgLen / 2, 18, hgH / 2 * 0.9);
    for (let i = 0; i < Math.floor(hgLen / 0.05); i++) {
      const z = front - 0.035 - i * 0.05;
      cyl(g, hgH / 2 + 0.0022, 0.012, M.furn, 0, ry, z, 18, hgH / 2 + 0.0032);
      for (const sx of [-1, 1]) box(g, 0.005, hgH * 0.2, 0.026, MAT.dark, sx * (hgH / 2 - 0.001), ry + 0.004, z + 0.012);
    }
    ring(g, hgH / 2 + 0.003, 0.006, MAT.metal, 0, ry, front - 0.005, 18);
    cyl(g, hgH / 2 * 0.86, 0.018, MAT.dark, 0, ry, front - hgLen + 0.008, 16);
  } else if (H.style === 'wood') {
    box(g, hgW, hgH * 0.78, hgLen, M.furn, 0, -hgH * 0.12, front - hgLen / 2);
    box(g, hgW * 0.84, hgH * 0.34, hgLen * 0.72, M.furn, 0, hgH * 0.34, front - hgLen * 0.36);
    box(g, hgW * 0.92, hgH * 0.12, hgLen * 0.9, M.furn, 0, -hgH * 0.5, front - hgLen * 0.5);
    for (let i = 0; i < 3; i++) box(g, hgW * 0.86, 0.005, 0.05, MAT.dark, 0, -hgH * 0.56, front - hgLen * (0.28 + i * 0.2));
    box(g, hgW * 1.05, hgH * 0.9, 0.012, MAT.metal, 0, -hgH * 0.1, front - 0.012);
    box(g, hgW * 1.05, hgH * 0.9, 0.014, MAT.metal, 0, -hgH * 0.1, front - hgLen + 0.01);
    box(g, hgW * 0.9, 0.006, 0.02, MAT.metal, 0, -hgH * 0.1 - 0.036, front - hgLen + 0.03);
  } else if (H.style === 'slim') {
    const hm = gun.cat === 'sniper' ? M.furn : M.body;
    box(g, hgW, hgH, hgLen, hm, 0, -0.002, front - hgLen / 2);
    box(g, hgW * 0.86, hgH * 0.14, hgLen * 0.92, MAT.dark, 0, hgH / 2 - 0.002, front - hgLen / 2);
    for (let i = 0; i < Math.floor(hgLen / 0.045); i++) {
      if (i % 2 === 0) {
        const z = front - 0.03 - i * 0.045;
        box(g, 0.005, hgH * 0.3, 0.03, MAT.dark, hgW / 2 + 0.0005, 0.0, z);
        box(g, 0.005, hgH * 0.3, 0.03, MAT.dark, -hgW / 2 - 0.0005, 0.0, z);
      }
    }
    if (m.rail) {
      box(g, 0.03, 0.008, hgLen * 0.96, MAT.dark, 0, hgH / 2 + 0.004, front - hgLen / 2);
      for (let i = 0; i < Math.floor(hgLen / 0.024); i++) box(g, 0.034, 0.004, 0.008, MAT.dark, 0, hgH / 2 + 0.01, front - 0.02 - i * 0.024);
    }
    box(g, hgW * 1.03, hgH * 1.04, 0.012, MAT.dark, 0, -0.002, front - hgLen + 0.006);
    box(g, hgW * 1.02, hgH * 1.02, 0.01, MAT.dark, 0, -0.002, front - 0.005);
  } else if (H.style === 'pump') {
    out.pump = new THREE.Group();
    const pc = cyl(out.pump, hgH / 2, hgLen, M.furn, 0, 0, 0, 18);
    pc.scale.set(0.94, 0.94, 1);
    for (let i = 0; i < 7; i++) cyl(out.pump, hgH / 2 + 0.0025, 0.007, M.furn, 0, 0, -hgLen / 2 + 0.015 + i * (hgLen - 0.03) / 6, 18);
    for (let i = 0; i < 6; i++) cyl(out.pump, hgH / 2 + 0.0012, 0.012, MAT.dark, 0, 0, -hgLen / 2 + 0.03 + i * (hgLen - 0.06) / 5, 18);
    out.pump.position.set(0, -0.022, front - 0.05 - hgLen / 2);
    out.pumpHome = out.pump.position.z;
    g.add(out.pump);
    for (const sx of [-1, 1]) box(g, 0.005, 0.012, front - (out.pumpHome - hgLen / 2) + 0.02, MAT.metal, sx * 0.017, -0.004, (front + out.pumpHome - hgLen / 2) / 2);
  }
  if (H.style === 'slim' || H.style === 'quad') {
    // M-LOK slots along the bottom and a hand stop
    for (let i = 0; i < Math.floor(hgLen / 0.05) - 1; i++) box(g, hgW * 0.34, 0.003, 0.026, MAT.dark, 0, -hgH / 2 - 0.0005, front - 0.045 - i * 0.05);
    box(g, hgW * 0.8, 0.012, 0.012, MAT.dark, 0, -hgH / 2 - 0.004, front - hgLen * 0.34);
  }
  if (H.style !== 'none' && H.style !== 'pump') box(g, 0.022, 0.022, 0.03, MAT.dark, 0, 0.006, hgFront - 0.004);
  if (m.gas) cyl(g, 0.0075, hgLen * 0.92, M.body, 0, (H.style === 'wood' ? hgH * 0.55 : hgH / 2) + 0.006, front - hgLen * 0.48, 8);

  // barrel: stepped profile, chamber shoulder, muzzle crown and bore
  const bLen = m.barrel.len * bMul, br = m.barrel.r * rMul;
  const by = m.twin ? -0.012 : 0;
  const bStart = H.style === 'none' ? front + 0.02 : (H.style === 'pump' ? front : hgFront + 0.04);
  const bEnd = (H.style === 'pump' ? front - 0.1 - hgLen : hgFront) - bLen;
  const bMid = (bStart + bEnd) / 2, bFull = bStart - bEnd;
  for (const ty of (m.twin ? [by - 0.016, by + 0.016] : [by])) {
    cyl(g, br, bFull, MAT.metal, 0, ty, bMid, 18);
    cyl(g, br * 1.22, Math.min(0.085, bFull * 0.34), MAT.dark, 0, ty, bStart - Math.min(0.042, bFull * 0.17), 16);
    cyl(g, br * 1.45, 0.018, MAT.metal, 0, ty, bEnd + 0.012, 16);
    const bore = new THREE.Mesh(new THREE.CircleGeometry(br * 0.62, 14), MAT.tubeSide);
    bore.position.set(0, ty, bEnd - 0.0042); bore.rotation.y = Math.PI; g.add(bore);
  }
  if (H.style === 'wood' || H.style === 'none' || gun.cat === 'sniper') ring(g, br + 0.006, 0.006, MAT.dark, 0, by, bEnd + 0.05, 16);
  if (m.gas && bFull > 0.12) box(g, 0.024, 0.026, 0.028, MAT.dark, 0, (H.style === 'wood' ? hgH * 0.55 : hgH / 2) - 0.004, bStart - 0.05);
  if (m.tube) {
    cyl(g, 0.0125, front - (bEnd + 0.03), MAT.dark, 0, -0.03, (front + bEnd + 0.03) / 2, 14);
    cyl(g, 0.0165, 0.026, MAT.metal, 0, -0.03, front - 0.022, 14);
    ring(g, 0.024, 0.007, MAT.dark, 0, by, bStart - 0.01, 14);
  }
  if (m.bipod && att.under !== 'bipod') {
    for (const sx of [-1, 1]) box(g, 0.006, 0.006, 0.15, MAT.dark, sx * 0.012, by - br - 0.008, bEnd + 0.11);
  }

  // iron sights
  let sightY = topY + (m.iron ? m.iron.rise : 0.04), rearZ = back - 0.035;
  if (!hasOptic && !gun.noIrons) {
    const ir = m.iron || { rise: 0.04 };
    sightY = topY + ir.rise;
    rearZ = ir.rearZ ?? back - 0.035;
    const atMuzzle = H.style === 'wood' || H.style === 'pump' || H.style === 'none' || gun.cat === 'sniper';
    const frontZ = atMuzzle ? bEnd + 0.03 : hgFront + 0.015;
    const baseY = atMuzzle ? br + Math.abs(by) : (H.style === 'quad' ? hgH / 2 + 0.004 : hgH / 2);
    const postH = sightY - baseY;
    box(g, 0.018, 0.012, 0.036, MAT.dark, 0, baseY + 0.004, frontZ + 0.006);
    box(g, 0.011, Math.max(0.004, postH - 0.008), 0.01, MAT.dark, 0, baseY + (postH - 0.008) / 2, frontZ);
    box(g, 0.0026, 0.011, 0.0035, MAT.dark, 0, sightY - 0.0055, frontZ);
    ring(g, 0.0046, 0.0011, MAT.metal, 0, sightY - 0.0008, frontZ, 12);
    if (gun.cat !== 'shotgun') {
      for (const sx of [-1, 1]) {
        box(g, 0.0034, 0.022, 0.013, MAT.dark, sx * 0.0095, sightY - 0.006, frontZ, 0, 0, sx * 0.16);
        rivet(g, 0.0028, MAT.metal, sx * 0.0115, baseY + 0.004, frontZ + 0.002, 'x', 0.005);
      }
      const rearBase = (rearZ < front ? hgH / 2 : topY);
      const guardH = Math.max(0.02, sightY - rearBase + 0.002);
      box(g, 0.024, 0.01, 0.026, MAT.dark, 0, rearBase + 0.004, rearZ);
      box(g, 0.028, Math.max(0.004, sightY - rearBase - 0.008), 0.012, MAT.dark, 0, rearBase + (sightY - rearBase - 0.008) / 2 + 0.004, rearZ + 0.004);
      for (const sx of [-1, 1]) {
        box(g, 0.0045, guardH, 0.018, MAT.dark, sx * 0.0125, rearBase + guardH / 2 + 0.006, rearZ);
        box(g, 0.0035, 0.008, 0.008, MAT.dark, sx * 0.0125, rearBase + guardH + 0.006, rearZ, 0, 0, -sx * 0.35);
      }
      ring(g, 0.0078, 0.0022, MAT.dark, 0, sightY, rearZ, 22);
      ring(g, 0.0046, 0.0011, MAT.steel, 0, sightY, rearZ, 18);
      xcyl(g, 0.0056, 0.012, MAT.dark, 0.019, rearBase + 0.012, rearZ, 10);
      for (let i = 0; i < 3; i++) ring(g, 0.006, 0.0009, MAT.metal, 0.022 + i * 0.002, rearBase + 0.012, rearZ, 10).rotation.y = Math.PI / 2;
      box(g, 0.02, 0.006, 0.018, MAT.dark, 0, rearBase + guardH + 0.01, rearZ - 0.002);
    } else {
      // ventilated sighting rib and brass bead
      box(g, 0.009, 0.005, bFull * 0.92, MAT.dark, 0, (m.twin ? by + 0.016 : by) + br + 0.003, bMid);
      for (let i = 0; i < Math.floor(bFull / 0.07); i++) box(g, 0.012, 0.004, 0.03, MAT.metal, 0, (m.twin ? by + 0.016 : by) + br + 0.006, bStart - 0.06 - i * 0.07);
      const ribTop = (m.twin ? by + 0.016 : by) + br + 0.005;
      box(g, 0.005, Math.max(0.004, sightY - ribTop - 0.002), 0.01, MAT.dark, 0, (sightY + ribTop) / 2, frontZ);
      const bead = new THREE.Mesh(new THREE.SphereGeometry(0.0032, 10, 8), MAT.amber);
      bead.position.set(0, sightY - 0.001, frontZ);
      g.add(bead);
      box(g, 0.006, sightY - topY, R.len * 0.6, MAT.dark, 0, topY + (sightY - topY) / 2 - 0.001, front + R.len * 0.4);
      rearZ = back - 0.02;
    }
  }

  // muzzle device
  const muzzleZ = buildMuzzle(g, att.muzzle === 'none' && m.brake ? 'brake' : att.muzzle, bEnd, br, by);
  out.muzzle.position.set(0, by, muzzleZ);

  // magazine
  const magInfo = buildMag(magSpec, att.mag, M);
  out.mag = magInfo.group;
  out.magAnim = magInfo.anim;
  out.magIdleVisible = magInfo.idleVisible;
  if (magSpec.type === 'grip') out.mag.position.set(0, -rh / 2 - 0.005, (m.grip?.z ?? 0.04) + 0.005);
  else if (magSpec.type === 'shell') out.mag.position.set(0, -rh / 2 - 0.004, front + 0.05);
  else if (magSpec.type === 'clip') out.mag.position.set(0, rh / 2, front + R.len * 0.45);
  else out.mag.position.set(0, -rh / 2 + 0.004, magSpec.z ?? -0.06);
  g.add(out.mag);
  out.mag.visible = out.magIdleVisible;
  if (magSpec.type === 'stanag') box(g, (magSpec.w || 0.03) + 0.012, 0.016, (magSpec.d || 0.06) + 0.014, MAT.dark, 0, -rh / 2 - 0.002, magSpec.z ?? -0.06);

  // pistol grip + trigger guard
  const gz = m.grip?.z ?? 0.07;
  triggerAssembly(g, 0, -rh / 2 - 0.006, gz - 0.034);
  if (m.grip?.style === 'wrist') {
    box(g, 0.038, 0.07, 0.085, M.furn, 0, -rh / 2 - 0.02, gz + 0.036, -0.55);
    box(g, 0.04, 0.085, 0.05, M.furn, 0, -rh / 2 - 0.038, gz + 0.006, -0.35);
    box(g, 0.042, 0.018, 0.046, MAT.dark, 0, -rh / 2 - 0.078, gz + 0.03, -0.35);
    ring(g, 0.008, 0.0024, MAT.metal, -0.02, -rh / 2 - 0.06, gz + 0.045, 12).rotation.y = Math.PI / 2;
  } else if (magSpec.type === 'grip') {
    box(g, 0.032, 0.105, 0.044, M.body, 0, -rh / 2 - 0.05, gz, -0.12);
    box(g, 0.036, 0.022, 0.05, MAT.dark, 0, -rh / 2 - 0.006, gz - 0.004, -0.12);
    box(g, 0.034, 0.008, 0.048, MAT.rubber, 0, -rh / 2 - 0.1, gz - 0.002, -0.12);
    rivet(g, 0.003, MAT.steel, 0.017, -rh / 2 - 0.05, gz + 0.004, 'x', 0.004);
  } else {
    box(g, 0.03, 0.092, 0.042, M.furn, 0, -rh / 2 - 0.034, gz, -0.34);
    box(g, 0.036, 0.02, 0.06, MAT.dark, 0, -rh / 2 - 0.004, gz - 0.012, -0.18);
    for (const sx of [-1, 1]) {
      box(g, 0.0045, 0.068, 0.032, MAT.rubber, sx * 0.0165, -rh / 2 - 0.036, gz + 0.002, -0.34);
      for (let i = 0; i < 4; i++) box(g, 0.003, 0.004, 0.036, MAT.rubber, sx * 0.0175, -rh / 2 - 0.018 - i * 0.017, gz - 0.002 + i * 0.0055, -0.34);
    }
    box(g, 0.033, 0.008, 0.046, MAT.dark, 0, -rh / 2 - 0.082, gz - 0.001, -0.34);
    rivet(g, 0.0038, MAT.rubber, 0.0185, -rh / 2 - 0.036, gz + 0.002, 'x', 0.004);
  }

  // stock
  let st = m.stock;
  if (att.stock === 'none') st = 'none';
  else if (att.stock === 'light') st = 'skeleton';
  else if (att.stock === 'heavy') st = st === 'fixed' || st === 'sniper' ? 'sniper' : 'fixed';
  const furn = M.furn;
  const sg = new THREE.Group();
  g.add(sg);
  out.stock = sg;
  if (st === 'm4') {
    cyl(sg, 0.016, 0.165, MAT.dark, 0, 0.012, back + 0.082, 16);
    ring(sg, 0.02, 0.005, MAT.metal, 0, 0.012, back + 0.016, 16);
    box(sg, 0.03, 0.018, 0.02, MAT.dark, 0, 0.012, back + 0.012);
    box(sg, 0.044, 0.066, 0.15, furn, 0, 0.008, back + 0.175);
    box(sg, 0.047, 0.052, 0.135, furn, 0, -0.038, back + 0.195);
    box(sg, 0.05, 0.112, 0.018, MAT.rubber, 0, -0.015, back + 0.263);
    for (let i = 0; i < 4; i++) box(sg, 0.052, 0.006, 0.006, MAT.rubber, 0, -0.055 + i * 0.027, back + 0.272);
    box(sg, 0.03, 0.012, 0.085, MAT.dark, 0, 0.045, back + 0.19);
    box(sg, 0.02, 0.012, 0.03, MAT.dark, 0.024, -0.02, back + 0.14, 0, 0, 0.5);
    ring(sg, 0.008, 0.0025, MAT.metal, -0.023, -0.02, back + 0.215, 12).rotation.y = Math.PI / 2;
    box(sg, 0.028, 0.05, 0.04, furn, 0, -0.042, back + 0.12);
  } else if (st === 'skeleton') {
    for (const sx of [-1, 1]) {
      box(sg, 0.006, 0.008, 0.21, MAT.metal, sx * 0.018, 0.004, back + 0.105);
      box(sg, 0.006, 0.008, 0.15, MAT.metal, sx * 0.018, 0.03, back + 0.095, 0.3);
    }
    box(sg, 0.042, 0.012, 0.2, MAT.metal, 0, 0.044, back + 0.1);
    box(sg, 0.05, 0.085, 0.018, MAT.rubber, 0, -0.018, back + 0.21);
    for (let i = 0; i < 3; i++) box(sg, 0.052, 0.006, 0.006, MAT.rubber, 0, -0.042 + i * 0.024, back + 0.218);
    box(sg, 0.036, 0.03, 0.024, MAT.dark, 0, 0.0, back + 0.012);
    xcyl(sg, 0.005, 0.042, MAT.metal, 0, 0.0, back + 0.014, 8);
  } else if (st === 'wood') {
    box(sg, 0.04, 0.058, 0.12, furn, 0, -0.014, back + 0.06, 0.08);
    box(sg, 0.044, 0.1, 0.17, furn, 0, -0.036, back + 0.19, 0.12);
    box(sg, 0.03, 0.02, 0.12, furn, 0, 0.02, back + 0.17, 0.1);
    box(sg, 0.046, 0.105, 0.014, MAT.rubber, 0, -0.048, back + 0.278, 0.12);
    for (let i = 0; i < 3; i++) box(sg, 0.048, 0.006, 0.006, MAT.rubber, 0, -0.08 + i * 0.03, back + 0.286, 0.12);
    ring(sg, 0.009, 0.0024, MAT.metal, 0, -0.094, back + 0.13, 12);
  } else if (st === 'fixed') {
    box(sg, 0.045, 0.06, 0.12, furn, 0, -0.008, back + 0.06);
    box(sg, 0.047, 0.095, 0.14, furn, 0, -0.022, back + 0.18);
    box(sg, 0.03, 0.02, 0.11, furn, 0, 0.03, back + 0.15);
    box(sg, 0.049, 0.1, 0.014, MAT.rubber, 0, -0.024, back + 0.255);
    for (let i = 0; i < 3; i++) box(sg, 0.051, 0.006, 0.006, MAT.rubber, 0, -0.056 + i * 0.028, back + 0.263);
    ring(sg, 0.009, 0.0024, MAT.metal, -0.024, -0.05, back + 0.12, 12).rotation.y = Math.PI / 2;
    xcyl(sg, 0.0045, 0.05, MAT.metal, 0, 0.012, back + 0.02, 8);
  } else if (st === 'adj') {
    box(sg, 0.04, 0.04, 0.1, M.body, 0, -0.004, back + 0.05);
    for (const sx of [-1, 1]) box(sg, 0.007, 0.007, 0.16, MAT.metal, sx * 0.014, -0.012, back + 0.14);
    box(sg, 0.04, 0.03, 0.14, furn, 0, 0.026, back + 0.15);
    box(sg, 0.046, 0.1, 0.018, MAT.rubber, 0, -0.018, back + 0.235);
    for (let i = 0; i < 3; i++) box(sg, 0.048, 0.006, 0.006, MAT.rubber, 0, -0.048 + i * 0.026, back + 0.244);
    box(sg, 0.03, 0.01, 0.1, MAT.dark, 0, 0.046, back + 0.15);
    box(sg, 0.012, 0.03, 0.034, MAT.dark, -0.026, -0.008, back + 0.125, 0, 0, -0.4);
    rivet(sg, 0.0045, MAT.steel, 0.024, -0.004, back + 0.1, 'x', 0.006);
  } else if (st === 'sniper') {
    box(sg, 0.05, 0.07, 0.24, furn, 0, -0.01, back + 0.12);
    box(sg, 0.052, 0.045, 0.115, furn, 0, 0.04, back + 0.135);
    box(sg, 0.03, 0.018, 0.05, MAT.rubber, 0, 0.066, back + 0.135);
    vcyl(sg, 0.011, 0.02, MAT.dark, 0, 0.034, back + 0.105, 10);
    box(sg, 0.046, 0.13, 0.03, MAT.rubber, 0, -0.03, back + 0.25);
    for (let i = 0; i < 4; i++) box(sg, 0.048, 0.007, 0.007, MAT.rubber, 0, -0.075 + i * 0.03, back + 0.26);
    box(sg, 0.012, 0.02, 0.07, MAT.dark, 0, -0.1, back + 0.2);
    box(sg, 0.05, 0.022, 0.03, MAT.dark, 0, -0.056, back + 0.06);
    rivet(sg, 0.006, MAT.steel, 0.027, -0.004, back + 0.17, 'x', 0.006);
  } else if (st === 'thumbhole') {
    box(sg, 0.04, 0.02, 0.22, furn, 0, 0.012, back + 0.11);
    box(sg, 0.04, 0.025, 0.2, furn, 0, -0.07, back + 0.12, -0.25);
    box(sg, 0.044, 0.12, 0.05, furn, 0, -0.035, back + 0.23);
    box(sg, 0.046, 0.122, 0.016, MAT.rubber, 0, -0.035, back + 0.262);
    box(sg, 0.03, 0.06, 0.028, furn, 0, -0.004, back + 0.02);
  } else {
    box(sg, 0.03, 0.04, 0.02, MAT.dark, 0, 0, back + 0.01);
    rivet(sg, 0.006, MAT.metal, 0, 0, back + 0.02, 'z', 0.006);
  }

  // optic
  const oz = m.opticZ ?? (front + R.len * 0.42);
  if (hasOptic) {
    const o = buildOptic(g, att.optic, topY, oz);
    sightY = o.sightY;
    rearZ = o.rearZ;
  }

  // underbarrel
  const uz = (H.style === 'none' ? front + 0.02 : hgFront + Math.min(0.05, hgLen * 0.3));
  const ubY = H.style === 'none' ? -rh / 2 : -hgH / 2;
  let leftGrip = H.style === 'none' ? [-0.006, -rh / 2 - 0.01, front + 0.04] : [-0.005, -hgH / 2, front - hgLen * 0.5];
  if (H.style === 'pump') leftGrip = [-0.005, -0.04, out.pumpHome];
  if (att.under === 'vgrip') {
    buildVGrip(g, ubY, uz);
    leftGrip = [-0.004, ubY - 0.055, uz];
  } else if (att.under === 'agrip') {
    buildAGrip(g, ubY, uz);
    leftGrip = [-0.005, ubY - 0.025, uz + 0.026];
  } else if (att.under === 'laser') {
    out.laser = buildLaser(g, (hgW / 2) + 0.016, 0, uz + 0.02);
  } else if (att.under === 'bipod') {
    buildBipod(g, -br - 0.006, bEnd + 0.19, br);
  }

  // bolt handle
  if (m.boltHandle) {
    out.bolt = new THREE.Group();
    tube(out.bolt, [0, 0, 0], [0.044, -0.02, 0], 0.0048, 0.0042, MAT.metal, 8, false);
    ball(out.bolt, 0.012, MAT.dark, 0.048, -0.022, 0);
    for (let i = 0; i < 3; i++) ring(out.bolt, 0.0082 - i * 0.0006, 0.0013, MAT.metal, 0.038 + i * 0.004, -0.017 - i * 0.0018, 0, 12).rotation.z = Math.PI / 2 - 0.4;
    box(out.bolt, 0.022, 0.014, 0.028, MAT.metal, 0.0, 0.002, 0.004);
    rivet(out.bolt, 0.0032, MAT.steel, 0.0, 0.002, 0.004, 'x', 0.026);
    out.boltHome = front + R.len * 0.62;
    out.bolt.position.set(rw / 2, 0.012, out.boltHome);
    g.add(out.bolt);
  }

  out.sightY = sightY;
  const eye = hasOptic ? (['acog', 'sniper', 'scope6'].includes(att.optic) ? 0.2 : 0.3) : 0.2;
  out.adsZ = Math.min(-eye - rearZ, (hasOptic ? -0.06 : -0.12) - back);
  const longGun = gun.cat === 'sniper' || gun.cat === 'lmg' || gun.cat === 'marksman';
  out.hip = new THREE.Vector3(0.15, -0.165, longGun ? -0.58 : -0.5);
  out.eject.set(rw / 2 + 0.01, 0.02, front + R.len * 0.45);
  out.rightGrip = [0.005, -rh / 2 - 0.05, gz];
  out.leftGrip = leftGrip;
  out.flashSize = { shotgun: 0.24, sniper: 0.26, lmg: 0.2, marksman: 0.2, ar: 0.17, smg: 0.13 }[gun.cat] || 0.16;
}

// ---------------------------------------------------------------- handguns
function buildPistol(gun, att, M, out) {
  const m = gun.model;
  const g = out.group;
  const S = m.slide;
  const sFront = -S.len * 0.8, sBack = S.len * 0.2;
  const sy = 0.02;
  // slide: bevelled top, rounded nose, front and rear serrations
  box(g, S.w, S.h * 0.82, S.len, M.body, 0, sy - S.h * 0.09, (sFront + sBack) / 2);
  box(g, S.w * 0.86, S.h * 0.24, S.len, M.body, 0, sy + S.h * 0.36, (sFront + sBack) / 2);
  box(g, S.w * 0.92, S.h * 0.86, 0.006, MAT.metal, 0, sy - S.h * 0.06, sFront + 0.003);
  for (let i = 0; i < 7; i++) box(g, S.w + 0.002, S.h * 0.6, 0.0028, MAT.dark, 0, sy - 0.002, sBack - 0.012 - i * 0.0065);
  for (let i = 0; i < 4; i++) box(g, S.w + 0.002, S.h * 0.46, 0.0025, MAT.dark, 0, sy - 0.004, sFront + 0.02 + i * 0.006);
  // ejection port with barrel hood, extractor and slide-stop notch
  box(g, 0.002, S.h * 0.42, S.len * 0.21, MAT.dark, S.w / 2 + 0.0008, sy + S.h * 0.08, sFront + S.len * 0.38);
  box(g, 0.0024, S.h * 0.26, S.len * 0.12, MAT.steel, S.w / 2 + 0.0014, sy + S.h * 0.06, sFront + S.len * 0.4);
  box(g, 0.0022, 0.0035, S.len * 0.07, MAT.metal, S.w / 2 + 0.0016, sy + S.h * 0.2, sBack - S.len * 0.14);
  ball(g, 0.0045, MAT.metal, S.w / 2 + 0.002, sy - S.h * 0.26, sFront + S.len * 0.3);
  // slide stop lever, takedown lever and safety on the left
  box(g, 0.004, 0.006, 0.034, MAT.metal, -S.w / 2 - 0.0015, sy - S.h * 0.2, sBack - S.len * 0.24);
  box(g, 0.004, 0.01, 0.012, MAT.metal, -S.w / 2 - 0.0018, sy - S.h * 0.2, sBack - S.len * 0.24 + 0.016);
  xcyl(g, 0.0052, 0.005, MAT.dark, -S.w / 2 - 0.0018, sy - S.h * 0.12, sBack - S.len * 0.44, 10);
  box(g, 0.004, 0.007, 0.024, MAT.dark, -S.w / 2 - 0.0022, sy - S.h * 0.12, sBack - S.len * 0.44 + 0.008, 0.4, 0.2, 0);
  box(g, 0.003, 0.007, 0.022, MAT.steel, -S.w / 2 - 0.0015, sy + S.h * 0.02, sFront + S.len * 0.3);
  // frame, dust cover with accessory rail, beavertail and trigger housing
  box(g, S.w * 0.92, 0.026, S.len * 0.84, M.body, 0, -S.h * 0.5 - 0.002, sFront + S.len * 0.44);
  box(g, S.w * 0.7, 0.01, S.len * 0.56, M.body, 0, -S.h * 0.5 - 0.018, sFront + S.len * 0.3);
  for (let i = 0; i < 4; i++) box(g, S.w * 0.74, 0.005, 0.006, MAT.dark, 0, -S.h * 0.5 - 0.024, sFront + S.len * 0.14 + i * 0.014);
  box(g, S.w * 0.7, 0.012, 0.05, M.body, 0, -S.h * 0.5 - 0.008, sBack - S.len * 0.2);
  box(g, S.w * 0.8, 0.02, 0.03, M.body, 0, -S.h * 0.5 - 0.004, sBack + 0.002);
  triggerAssembly(g, 0, -0.014, -0.027, MAT.metal);
  box(g, 0.012, 0.006, S.len * 0.5, MAT.dark, 0, -0.019, sFront + S.len * 0.3);
  box(g, 0.003, 0.006, 0.026, MAT.steel, S.w / 2 + 0.0015, -0.004, -0.02);
  xcyl(g, 0.004, 0.004, MAT.dark, S.w / 2 + 0.002, -0.026, 0.006, 8);
  const top = sy + S.h / 2;
  let barrelEnd = sFront;
  if (att.barrel === 'long') {
    cyl(g, 0.0085, 0.05, MAT.metal, 0, sy - 0.004, sFront - 0.025, 16);
    barrelEnd = sFront - 0.05;
  } else cyl(g, 0.007, 0.012, MAT.dark, 0, sy - 0.004, sFront - 0.002, 12);
  const muzzleZ = buildMuzzle(g, att.muzzle, barrelEnd, 0.008, sy - 0.004, true);
  out.muzzle.position.set(0, sy - 0.004, muzzleZ);
  // grip: polymer frame with backstrap, removable panels, texture and base plate
  const ang = m.grip.angle;
  const gg = new THREE.Group(); gg.position.set(0, -0.01, 0.028); gg.rotation.x = -ang; g.add(gg);
  box(gg, S.w * 1.04, m.grip.len, 0.036, M.furn, 0, -m.grip.len / 2 + 0.006, 0.002);
  box(gg, S.w * 1.08, m.grip.len * 0.9, 0.016, M.furn, 0, -m.grip.len / 2 + 0.002, -0.02, 0.07);
  box(gg, S.w * 1.06, m.grip.len * 0.9, 0.018, M.furn, 0, -m.grip.len / 2 + 0.002, 0.022, -0.07);
  box(gg, S.w * 0.9, m.grip.len * 0.82, 0.007, M.furn, 0, -m.grip.len / 2, 0.03);
  for (let i = 0; i < 8; i++) box(gg, S.w * 0.92, 0.0022, 0.004, MAT.rubber, 0, -0.014 - i * 0.0085, 0.0335);
  box(gg, S.w * 1.1, 0.008, 0.054, MAT.dark, 0, -m.grip.len + 0.004, 0.002);
  box(gg, S.w * 0.5, 0.006, 0.012, MAT.dark, 0, -m.grip.len - 0.002, -0.012);
  for (const sx of [-1, 1]) {
    box(gg, 0.003, m.grip.len * 0.6, 0.03, MAT.rubber, sx * S.w * 0.555, -m.grip.len * 0.48, 0.0);
    for (let i = 0; i < 5; i++) box(gg, 0.0034, 0.003, 0.032, MAT.rubber, sx * S.w * 0.56, -m.grip.len * (0.24 + i * 0.115), 0.0);
    ball(gg, 0.0028, MAT.steel, sx * 0.0125, -m.grip.len * 0.46, 0.0);
  }
  if (m.hammer) {
    box(g, 0.01, 0.016, 0.012, MAT.dark, 0, top - 0.006, sBack + 0.008, 0.4);
    box(g, 0.012, 0.004, 0.016, MAT.dark, 0, top + 0.001, sBack + 0.014, 0.55);
    for (let i = 0; i < 4; i++) box(g, 0.0125, 0.002, 0.002, MAT.steel, 0, top + 0.0035 + i * 0.0008, sBack + 0.008 + i * 0.004, 0.55);
  }
  let sightY = top + 0.009, rearZ = sBack - 0.008;
  if (PISTOL_OPTICS.includes(att.optic)) {
    const o = buildOptic(g, att.optic, top, sBack - 0.05, true);
    sightY = o.sightY;
    rearZ = o.rearZ;
  } else {
    box(g, 0.005, 0.009, 0.007, MAT.dark, 0, top + 0.0045, sFront + 0.012);
    box(g, 0.0022, 0.0022, 0.002, MAT.white, 0, top + 0.0062, sFront + 0.0085);
    box(g, 0.009, 0.009, 0.007, MAT.dark, 0.0085, top + 0.0045, rearZ);
    box(g, 0.009, 0.009, 0.007, MAT.dark, -0.0085, top + 0.0045, rearZ);
    box(g, 0.0022, 0.0022, 0.002, MAT.white, 0.0085, top + 0.0062, rearZ + 0.0035);
    box(g, 0.0022, 0.0022, 0.002, MAT.white, -0.0085, top + 0.0062, rearZ + 0.0035);
  }
  if (att.under === 'laser') out.laser = buildLaser(g, 0, -0.026, sFront + 0.05);
  const magInfo = { group: new THREE.Group() };
  const ml = 0.09 + (att.mag === 'ext' ? (gun.id === 'g18' ? 0.09 : 0.03) : 0);
  box(magInfo.group, 0.022, ml, 0.034, MAT.metal, 0, -ml / 2, 0);
  box(magInfo.group, 0.026, 0.008, 0.038, MAT.dark, 0, -ml, 0);
  out.mag = magInfo.group;
  out.mag.position.set(0, -0.012, 0.026);
  out.mag.rotation.x = -ang;
  out.magAnim = 'drop';
  out.magIdleVisible = true;
  g.add(out.mag);
  out.sightY = sightY;
  out.adsZ = -0.34 - rearZ;
  out.hip = new THREE.Vector3(0.13, -0.15, -0.34);
  out.eject.set(0.02, 0.03, -0.04);
  out.rightGrip = [0.004, -0.06, 0.03];
  out.leftGrip = [-0.012, -0.07, 0.035];
  out.flashSize = gun.sound === 'magnum' ? 0.17 : 0.12;
}

function buildRevolver(gun, att, M, out) {
  const g = out.group;
  const bl = (gun.model.bl || 0.15) + (att.barrel === 'long' ? 0.05 : 0);
  const bzEnd = -0.03 - bl;
  // frame: standing breech, top strap, recoil shield and cylinder window
  box(g, 0.03, 0.05, 0.085, M.body, 0, 0.0, 0.0);
  box(g, 0.028, 0.012, 0.125, M.body, 0, 0.026, -0.03);
  box(g, 0.024, 0.036, 0.024, M.body, 0, 0.006, 0.032);
  ball(g, 0.022, M.body, 0, 0.002, 0.03).scale.set(0.7, 1.05, 0.42);
  box(g, 0.03, 0.018, 0.06, M.body, 0, -0.026, 0.042);
  box(g, 0.02, 0.012, 0.02, MAT.metal, 0, 0.034, 0.03);
  xcyl(g, 0.0042, 0.036, MAT.dark, 0, 0.016, 0.044, 10);
  box(g, 0.003, 0.018, 0.022, MAT.steel, 0.016, 0.004, 0.022);
  // cylinder: body, flutes, chambers, case rims and crane
  const cylG = new THREE.Group(); cylG.position.set(0, 0.004, -0.008); g.add(cylG);
  cyl(cylG, 0.022, 0.046, MAT.metal, 0, 0, 0, 26);
  ring(cylG, 0.0224, 0.0016, MAT.steel, 0, 0, 0.0226, 26);
  ring(cylG, 0.0224, 0.0016, MAT.steel, 0, 0, -0.0226, 26);
  const bore = new THREE.Mesh(new THREE.CircleGeometry(0.0048, 12), MAT.tubeSide);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const fx = Math.cos(a + Math.PI / 6) * 0.0198, fy = Math.sin(a + Math.PI / 6) * 0.0198;
    cyl(cylG, 0.005, 0.032, MAT.dark, fx, fy, 0.001, 12);
    const cx = Math.cos(a) * 0.0126, cy = Math.sin(a) * 0.0126;
    cyl(cylG, 0.0058, 0.002, MAT.steel, cx, cy, -0.0228, 14);
    const hole = bore.clone(); hole.position.set(cx, cy, -0.0242); hole.rotation.y = Math.PI; cylG.add(hole);
    cyl(cylG, 0.0052, 0.002, MAT.brass, cx, cy, 0.0226, 12);
    cyl(cylG, 0.0016, 0.001, MAT.dark, cx, cy, 0.0238, 8);
  }
  cyl(g, 0.0065, 0.052, MAT.metal, 0.0, 0.004, -0.014, 12);
  box(g, 0.008, 0.012, 0.034, MAT.metal, 0.0, -0.002, -0.03);
  // forcing cone, round barrel, top rib, ejector-rod underlug, muzzle crown
  cyl(g, 0.0112, 0.022, MAT.metal, 0, 0.014, -0.04, 18);
  cyl(g, 0.0088, bl, MAT.metal, 0, 0.014, -0.03 - bl / 2, 22);
  ring(g, 0.0093, 0.0016, MAT.steel, 0, 0.014, -0.035, 18);
  ring(g, 0.0096, 0.0022, MAT.metal, 0, 0.014, bzEnd + 0.005, 18);
  const mBore = new THREE.Mesh(new THREE.CircleGeometry(0.0052, 16), MAT.tubeSide);
  mBore.position.set(0, 0.014, bzEnd - 0.0032); mBore.rotation.y = Math.PI; g.add(mBore);
  box(g, 0.012, 0.007, bl, M.body, 0, 0.0255, -0.03 - bl / 2);
  for (let i = 0; i < Math.floor(bl / 0.012); i++) box(g, 0.014, 0.0015, 0.003, MAT.dark, 0, 0.0295, -0.046 - i * 0.012);
  box(g, 0.015, 0.014, bl * 0.94, M.body, 0, -0.001, -0.028 - bl * 0.47);
  cyl(g, 0.0042, bl * 0.9, MAT.steel, 0, -0.0105, -0.03 - bl * 0.45, 14);
  ring(g, 0.0056, 0.0018, MAT.metal, 0, -0.0105, bzEnd + 0.03, 12);
  for (let i = 0; i < 3; i++) ring(g, 0.0058, 0.001, MAT.metal, 0, -0.0105, bzEnd + 0.016 + i * 0.004, 12);
  const muzzleZ = buildMuzzle(g, att.muzzle, bzEnd, 0.009, 0.014, true);
  out.muzzle.position.set(0, 0.014, muzzleZ);
  // grip frame with wooden panels, medallions and a butt cap
  const grp = new THREE.Group(); grp.position.set(0, -0.02, 0.04); grp.rotation.x = -0.32; g.add(grp);
  box(grp, 0.03, 0.07, 0.03, M.body, 0, -0.03, 0.0);
  box(grp, 0.036, 0.088, 0.05, M.furn, 0, -0.044, 0.003);
  box(grp, 0.04, 0.092, 0.02, M.furn, 0, -0.046, 0.03, 0.1);
  box(grp, 0.038, 0.092, 0.018, M.furn, 0, -0.046, -0.02, -0.08);
  for (const sx of [-1, 1]) {
    ball(grp, 0.006, MAT.steel, sx * 0.0195, -0.034, 0.0).scale.set(0.3, 1, 1);
    for (let i = 0; i < 3; i++) box(grp, 0.002, 0.003, 0.034, MAT.dark, sx * 0.0192, -0.056 - i * 0.013, 0.002);
  }
  box(grp, 0.038, 0.008, 0.052, MAT.metal, 0, -0.09, 0.003);
  triggerAssembly(g, 0, -0.016, -0.014, MAT.metal);
  // hammer with checkered spur
  box(g, 0.01, 0.018, 0.014, MAT.dark, 0, 0.034, 0.048, 0.45);
  box(g, 0.012, 0.004, 0.024, MAT.rubber, 0, 0.043, 0.052, 0.45);
  for (let i = 0; i < 5; i++) box(g, 0.0125, 0.002, 0.002, MAT.metal, 0, 0.0445 + i * 0.0008, 0.044 + i * 0.004, 0.45);
  const top = 0.032;
  let sightY = top + 0.006, rearZ = 0.03;
  if (PISTOL_OPTICS.includes(att.optic)) {
    const o = buildOptic(g, att.optic, top, -0.07, true);
    sightY = o.sightY;
    rearZ = o.rearZ;
  } else {
    box(g, 0.004, 0.016, 0.016, MAT.dark, 0, top + 0.004, bzEnd + 0.022);
    box(g, 0.0042, 0.005, 0.003, MAT.white, 0, top + 0.008, bzEnd + 0.0135);
    box(g, 0.008, 0.009, 0.006, MAT.dark, 0.006, top + 0.0045, rearZ);
    box(g, 0.008, 0.009, 0.006, MAT.dark, -0.006, top + 0.0045, rearZ);
    for (const sx of [-1, 1]) rivet(g, 0.0022, MAT.white, sx * 0.006, top + 0.0058, rearZ + 0.003, 'z', 0.0012);
  }
  if (att.under === 'laser') out.laser = buildLaser(g, 0, -0.016, -0.1);
  const loader = new THREE.Group();
  cyl(loader, 0.02, 0.02, MAT.dark, 0, 0, 0, 10);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; cyl(loader, 0.004, 0.03, MAT.brass, Math.cos(a) * 0.012, Math.sin(a) * 0.012, -0.02, 6); }
  out.mag = loader;
  out.mag.position.set(0, 0.004, 0.03);
  out.magAnim = 'insert';
  out.magIdleVisible = false;
  g.add(loader);
  out.sightY = sightY;
  out.adsZ = -0.34 - rearZ;
  out.hip = new THREE.Vector3(0.13, -0.15, -0.34);
  out.eject.set(0.02, 0.02, -0.01);
  out.rightGrip = [0.004, -0.06, 0.05];
  out.leftGrip = [-0.012, -0.07, 0.055];
  out.flashSize = 0.16;
}

// Builds a gun. opts.arms: include first-person arms. opts.preview: no flash/arms.
// Per-part UVs stretch a pattern over every box; project it in gun space instead
// (triplanar-style: pick the axis the face points along) so camo is even and unbroken.
const CAMO_TILE = 0.1;
function projectCamoUV(root, mat) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const m = new THREE.Matrix4(), nm = new THREE.Matrix3(), p = new THREE.Vector3(), n = new THREE.Vector3();
  root.traverse((o) => {
    if (!o.isMesh || o.material !== mat) return;
    const geo = o.geometry;
    const pos = geo.attributes.position, nor = geo.attributes.normal;
    if (!nor) return;
    m.multiplyMatrices(inv, o.matrixWorld);
    nm.getNormalMatrix(m);
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(m);
      n.fromBufferAttribute(nor, i).applyMatrix3(nm);
      const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
      let u, v;
      if (ax >= ay && ax >= az) { u = p.z; v = p.y; }
      else if (ay >= az) { u = p.x + 0.37; v = p.z; }
      else { u = p.x + 0.71; v = p.y; }
      uv[i * 2] = u / CAMO_TILE;
      uv[i * 2 + 1] = v / CAMO_TILE;
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  });
}

export function buildGunModel(gun, build, opts = {}) {
  const camo = build.camo && build.camo !== 'none' ? camoMat(build.camo) : null;
  const fin = gun.model.finish;
  const M = { body: camo || finishMat(fin.body), furn: camo || finishMat(fin.furn) };
  const out = {
    group: new THREE.Group(), muzzle: new THREE.Object3D(), mag: null, magAnim: 'drop', magIdleVisible: true,
    bolt: null, boltHome: 0, stock: null, pump: null, pumpHome: 0, laser: null, flash: null,
    sightY: 0, hip: new THREE.Vector3(), adsZ: -0.25, eject: new THREE.Vector3(), magHome: new THREE.Vector3(), magHomeRot: new THREE.Euler(),
    rightGrip: [0, -0.08, 0.05], leftGrip: [0, -0.04, -0.25], handL: null, flashSize: 0.16
  };
  const att = { ...build.att };
  for (const slot of Object.keys(att)) { const look = ATTACHMENTS[slot]?.[att[slot]]?.look; if (look) att[slot] = look; }
  if (gun.model.kind === 'pistol') buildPistol(gun, att, M, out);
  else if (gun.model.kind === 'revolver') buildRevolver(gun, att, M, out);
  else buildLong(gun, att, M, out);
  out.group.add(out.muzzle);
  out.magHome.copy(out.mag.position);
  out.magHomeRot.copy(out.mag.rotation);
  if (opts.arms !== false) {
    hands(out.group, out.rightGrip, out.leftGrip);
    out.handL = out.group.userData.handL || null;
  }
  const suppressed = att.muzzle === 'suppressor';
  out.flash = muzzleFlash(out.muzzle, out.flashSize * (suppressed ? 0.45 : att.muzzle === 'flash' ? 0.35 : att.muzzle === 'comp' || att.muzzle === 'brake' ? 1.2 : 1));
  if (camo) projectCamoUV(out.group, camo);
  out.group.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
  return out;
}

// Frees per-model geometry (materials are shared and cached).
export function disposeGunModel(model) {
  model.group.traverse((o) => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
}

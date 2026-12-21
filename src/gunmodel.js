// Parametric gun builder: assembles a viewmodel (or gunsmith preview)
// from a gun's model parameters plus its attachments and camo.
// Convention: barrel points to -Z, origin near the receiver centre line.
import * as THREE from 'three';
import { CAMOS, ATTACHMENTS } from './weapondata.js';
import {
  std, MAT, finishMat, box, cyl, vcyl, xcyl, ball, ring, tube, hands, muzzleFlash, buildOptic, buildMuzzle,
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

  box(g, rw, rh, R.len, M.body, 0, 0, front + R.len / 2);
  box(g, 0.002, rh * 0.32, R.len * 0.28, MAT.dark, rw / 2 + 0.001, rh * 0.12, front + R.len * 0.45);
  box(g, rw * 0.7, rh * 0.25, 0.05, MAT.dark, 0, -rh / 2 - 0.012, back - 0.075);
  box(g, rw * 1.03, rh * 0.4, R.len * 0.5, MAT.dark, 0, -rh * 0.3, front + R.len * 0.74);
  box(g, 0.003, rh * 0.3, R.len * 0.2, MAT.dark, rw / 2 + 0.0015, rh * 0.14, front + R.len * 0.34);
  box(g, 0.0025, rh * 0.06, R.len * 0.26, MAT.metal, rw / 2 + 0.0012, rh * 0.31, front + R.len * 0.34);
  xcyl(g, 0.0036, 0.008, MAT.dark, rw / 2 + 0.004, -rh * 0.18, back - 0.045, 8);
  box(g, 0.0025, 0.008, 0.02, MAT.metal, rw / 2 + 0.007, -rh * 0.18, back - 0.045);
  box(g, rw * 0.5, 0.01, 0.022, MAT.dark, 0, rh / 2 + 0.004, back + 0.006);
  box(g, 0.008, 0.01, 0.016, MAT.metal, 0, rh / 2 + 0.004, back + 0.02);
  for (const sz of [0.12, 0.84]) cyl(g, 0.0024, 0.003, MAT.steel, 0, rh * 0.05, front + R.len * sz, 8).rotation.set(0, 0, 0);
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

  // handguard
  const bMul = att.barrel === 'short' ? 0.55 : att.barrel === 'long' ? 1.4 : att.barrel === 'heavy' ? 1.12 : 1;
  const rMul = att.barrel === 'heavy' ? 1.35 : 1;
  const H = m.hg;
  const hgLen = H.len * (att.barrel === 'short' ? 0.82 : att.barrel === 'long' ? 1.08 : 1);
  const hgFront = front - hgLen;
  const hgH = H.h || 0.05, hgW = H.w || 0.05;
  if (H.style === 'quad') {
    box(g, hgW, hgH, hgLen, M.furn, 0, 0.004, front - hgLen / 2);
    for (let i = 0; i < Math.floor(hgLen / 0.04); i++) box(g, hgW + 0.004, 0.006, 0.02, MAT.dark, 0, hgH / 2 - 0.0, front - 0.03 - i * 0.04);
  } else if (H.style === 'round') {
    cyl(g, hgH / 2, hgLen, M.furn, 0, -0.004, front - hgLen / 2, 14, hgH / 2 * 0.88);
  } else if (H.style === 'wood') {
    box(g, hgW, hgH * 0.75, hgLen, M.furn, 0, -hgH * 0.12, front - hgLen / 2);
    box(g, hgW * 0.8, hgH * 0.35, hgLen * 0.7, M.furn, 0, hgH * 0.38, front - hgLen * 0.35);
    box(g, hgW * 1.04, hgH * 0.95, 0.012, MAT.metal, 0, -hgH * 0.08, front - 0.012);
    box(g, hgW * 1.04, hgH * 0.95, 0.012, MAT.metal, 0, -hgH * 0.08, front - hgLen + 0.006);
  } else if (H.style === 'slim') {
    box(g, hgW, hgH, hgLen, gun.cat === 'sniper' ? M.furn : M.body, 0, -0.002, front - hgLen / 2);
    for (let i = 0; i < Math.floor(hgLen / 0.045); i++) {
      box(g, 0.002, hgH * 0.46, 0.028, MAT.dark, hgW / 2 + 0.0005, -0.002, front - 0.03 - i * 0.045);
      box(g, 0.002, hgH * 0.46, 0.028, MAT.dark, -hgW / 2 - 0.0005, -0.002, front - 0.03 - i * 0.045);
    }
    box(g, hgW * 1.02, hgH * 1.04, 0.01, MAT.dark, 0, -0.002, front - hgLen + 0.005);
  } else if (H.style === 'pump') {
    out.pump = new THREE.Group();
    const pc = cyl(out.pump, hgH / 2, hgLen, M.furn, 0, 0, 0, 14);
    pc.position.set(0, 0, 0);
    for (let i = 0; i < 6; i++) cyl(out.pump, hgH / 2 + 0.002, 0.008, MAT.dark, 0, 0, -hgLen / 2 + 0.02 + i * (hgLen - 0.04) / 5, 14);
    out.pump.position.set(0, -0.022, front - 0.05 - hgLen / 2);
    out.pumpHome = out.pump.position.z;
    g.add(out.pump);
  }
  if (H.style === 'slim' || H.style === 'quad') {
    // M-LOK slots along the bottom and a hand stop
    for (let i = 0; i < Math.floor(hgLen / 0.05) - 1; i++) box(g, hgW * 0.34, 0.003, 0.026, MAT.dark, 0, -hgH / 2 - 0.0005, front - 0.045 - i * 0.05);
    box(g, hgW * 0.8, 0.012, 0.012, MAT.dark, 0, -hgH / 2 - 0.004, front - hgLen * 0.34);
  }
  if (H.style !== 'none' && H.style !== 'pump') box(g, 0.022, 0.022, 0.03, MAT.dark, 0, 0.006, hgFront - 0.004);
  if (m.gas) cyl(g, 0.0075, hgLen * 0.92, M.body, 0, (H.style === 'wood' ? hgH * 0.55 : hgH / 2) + 0.006, front - hgLen * 0.48, 8);

  // barrel
  const bLen = m.barrel.len * bMul, br = m.barrel.r * rMul;
  const by = 0;
  const bStart = H.style === 'none' ? front + 0.02 : (H.style === 'pump' ? front : hgFront + 0.04);
  const bEnd = (H.style === 'pump' ? front - 0.1 - hgLen : hgFront) - bLen;
  cyl(g, br, bStart - bEnd, MAT.metal, 0, by, (bStart + bEnd) / 2);
  if (m.tube) cyl(g, 0.012, front - (bEnd + 0.03), MAT.dark, 0, -0.026, (front + bEnd + 0.03) / 2, 10);
  if (m.bipod && att.under !== 'bipod') {
    for (const sx of [-1, 1]) box(g, 0.006, 0.006, 0.15, MAT.dark, sx * 0.012, -br - 0.008, bEnd + 0.11);
  }

  // iron sights
  let sightY = topY + (m.iron ? m.iron.rise : 0.04), rearZ = back - 0.035;
  if (!hasOptic && !gun.noIrons) {
    const ir = m.iron || { rise: 0.04 };
    sightY = topY + ir.rise;
    rearZ = ir.rearZ ?? back - 0.035;
    const atMuzzle = H.style === 'wood' || H.style === 'pump' || H.style === 'none' || gun.cat === 'sniper';
    const frontZ = atMuzzle ? bEnd + 0.03 : hgFront + 0.015;
    const baseY = atMuzzle ? br : (H.style === 'quad' ? hgH / 2 + 0.004 : hgH / 2);
    const postH = sightY - baseY;
    box(g, 0.012, Math.max(0.004, postH - 0.008), 0.012, MAT.dark, 0, baseY + (postH - 0.008) / 2, frontZ);
    box(g, 0.0026, 0.011, 0.0035, MAT.dark, 0, sightY - 0.0055, frontZ);
    if (gun.cat !== 'shotgun') {
      box(g, 0.003, 0.016, 0.008, MAT.dark, 0.009, sightY - 0.004, frontZ);
      box(g, 0.003, 0.016, 0.008, MAT.dark, -0.009, sightY - 0.004, frontZ);
      const rearBase = (rearZ < front ? hgH / 2 : topY);
      box(g, 0.02, Math.max(0.004, sightY - rearBase - 0.008), 0.014, MAT.dark, 0, rearBase + (sightY - rearBase - 0.008) / 2, rearZ);
      ring(g, 0.0078, 0.0019, MAT.dark, 0, sightY, rearZ, 20);
    } else {
      const bead = new THREE.Mesh(new THREE.SphereGeometry(0.003, 8, 6), MAT.amber);
      bead.position.set(0, sightY - 0.001, frontZ);
      g.add(bead);
      box(g, 0.004, sightY - topY, R.len * 0.6, MAT.dark, 0, topY + (sightY - topY) / 2 - 0.001, front + R.len * 0.4);
      rearZ = back - 0.02;
    }
  }

  // muzzle device
  const muzzleZ = buildMuzzle(g, att.muzzle === 'none' && m.brake ? 'brake' : att.muzzle, bEnd, br, by);
  out.muzzle.position.set(0, by, muzzleZ);

  // magazine
  const magSpec = m.mag;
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
    box(g, 0.036, 0.075, 0.07, M.furn, 0, -rh / 2 - 0.02, gz + 0.03, -0.55);
  } else if (magSpec.type === 'grip') {
    box(g, 0.034, 0.11, 0.046, M.body, 0, -rh / 2 - 0.05, gz, -0.12);
  } else {
    box(g, 0.03, 0.095, 0.042, M.furn, 0, -rh / 2 - 0.035, gz, -0.35);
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
    cyl(sg, 0.016, 0.16, MAT.dark, 0, 0.012, back + 0.08);
    box(sg, 0.045, 0.1, 0.13, furn, 0, -0.012, back + 0.19);
    box(sg, 0.047, 0.11, 0.015, MAT.rubber, 0, -0.015, back + 0.26);
    box(sg, 0.03, 0.012, 0.1, MAT.dark, 0, 0.044, back + 0.2);
  } else if (st === 'skeleton') {
    for (const sx of [-1, 1]) box(sg, 0.006, 0.006, 0.21, MAT.metal, sx * 0.018, -0.006, back + 0.105);
    box(sg, 0.05, 0.085, 0.018, MAT.rubber, 0, -0.018, back + 0.21);
    box(sg, 0.006, 0.02, 0.02, MAT.dark, 0, -0.006, back + 0.012);
  } else if (st === 'wood') {
    box(sg, 0.04, 0.058, 0.12, furn, 0, -0.014, back + 0.06, 0.08);
    box(sg, 0.044, 0.1, 0.17, furn, 0, -0.036, back + 0.19, 0.12);
    box(sg, 0.046, 0.105, 0.014, MAT.rubber, 0, -0.048, back + 0.278, 0.12);
  } else if (st === 'fixed') {
    box(sg, 0.045, 0.06, 0.12, furn, 0, -0.008, back + 0.06);
    box(sg, 0.047, 0.095, 0.14, furn, 0, -0.022, back + 0.18);
    box(sg, 0.049, 0.1, 0.014, MAT.rubber, 0, -0.024, back + 0.255);
  } else if (st === 'adj') {
    box(sg, 0.04, 0.04, 0.1, M.body, 0, -0.004, back + 0.05);
    for (const sx of [-1, 1]) box(sg, 0.007, 0.007, 0.16, MAT.metal, sx * 0.014, -0.012, back + 0.14);
    box(sg, 0.04, 0.03, 0.14, furn, 0, 0.026, back + 0.15);
    box(sg, 0.046, 0.1, 0.018, MAT.rubber, 0, -0.018, back + 0.235);
    box(sg, 0.03, 0.01, 0.1, MAT.dark, 0, 0.046, back + 0.15);
  } else if (st === 'sniper') {
    box(sg, 0.05, 0.07, 0.24, furn, 0, -0.01, back + 0.12);
    box(sg, 0.04, 0.03, 0.12, MAT.dark, 0, 0.04, back + 0.14);
    box(sg, 0.046, 0.13, 0.03, MAT.rubber, 0, -0.03, back + 0.25);
    box(sg, 0.012, 0.02, 0.07, MAT.dark, 0, -0.1, back + 0.2);
  } else if (st === 'thumbhole') {
    box(sg, 0.04, 0.02, 0.22, furn, 0, 0.012, back + 0.11);
    box(sg, 0.04, 0.025, 0.2, furn, 0, -0.07, back + 0.12, -0.25);
    box(sg, 0.044, 0.12, 0.05, furn, 0, -0.035, back + 0.23);
  } else {
    box(sg, 0.03, 0.04, 0.02, MAT.dark, 0, 0, back + 0.01);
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
    tube(out.bolt, [0, 0, 0], [0.046, -0.014, 0], 0.0045, 0.0042, MAT.metal, 8, false);
    ball(out.bolt, 0.0115, MAT.dark, 0.052, -0.016, 0);
    box(out.bolt, 0.024, 0.014, 0.03, MAT.metal, 0.002, 0.002, 0.004);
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
  box(g, S.w, S.h, S.len, M.body, 0, sy, (sFront + sBack) / 2);
  for (let i = 0; i < 6; i++) box(g, S.w + 0.002, S.h * 0.7, 0.003, MAT.dark, 0, sy, sBack - 0.012 - i * 0.007);
  for (let i = 0; i < 4; i++) box(g, S.w + 0.002, S.h * 0.6, 0.0025, MAT.dark, 0, sy, sFront + 0.014 + i * 0.006);
  box(g, 0.002, S.h * 0.5, S.len * 0.2, MAT.dark, S.w / 2 + 0.0008, sy + S.h * 0.08, sFront + S.len * 0.4);
  box(g, 0.0022, 0.003, S.len * 0.18, MAT.metal, S.w / 2 + 0.0012, sy + S.h * 0.32, sFront + S.len * 0.4);
  box(g, S.w * 0.93, 0.02, S.len * 0.72, gun.model.finish.body === 'polymer' ? M.body : M.body, 0, -0.006, sFront + S.len * 0.38);
  const top = sy + S.h / 2;
  let barrelEnd = sFront;
  if (att.barrel === 'long') {
    cyl(g, 0.008, 0.05, MAT.metal, 0, sy - 0.004, sFront - 0.025, 10);
    barrelEnd = sFront - 0.05;
  } else cyl(g, 0.007, 0.012, MAT.dark, 0, sy - 0.004, sFront - 0.002, 10);
  const muzzleZ = buildMuzzle(g, att.muzzle, barrelEnd, 0.008, sy - 0.004, true);
  out.muzzle.position.set(0, sy - 0.004, muzzleZ);
  const ang = m.grip.angle;
  box(g, S.w * 1.07, m.grip.len, 0.046, M.furn, 0, -0.058, 0.025, -ang);
  triggerAssembly(g, 0, -0.014, -0.027, MAT.metal);
  box(g, 0.012, 0.006, S.len * 0.5, MAT.dark, 0, -0.019, sFront + S.len * 0.3);
  box(g, 0.003, 0.006, 0.026, MAT.steel, S.w / 2 + 0.0015, -0.004, -0.02);
  xcyl(g, 0.004, 0.004, MAT.dark, S.w / 2 + 0.002, -0.026, 0.006, 8);
  for (const sx of [-1, 1]) {
    box(g, 0.002, m.grip.len * 0.8, 0.036, MAT.rubber, sx * S.w * 0.55, -0.058, 0.026, -ang);
    ball(g, 0.0022, MAT.steel, sx * (S.w * 0.55 + 0.002), -0.044, 0.018);
  }
  if (m.hammer) box(g, 0.01, 0.014, 0.012, MAT.dark, 0, top - 0.004, sBack + 0.006, 0.4);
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
  out.mag.position.set(0, -0.012, 0.02);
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
  box(g, 0.03, 0.048, 0.085, M.body, 0, 0.0, 0.0);
  const cylG = cyl(g, 0.022, 0.044, MAT.metal, 0, 0.004, -0.008, 6);
  cylG.rotation.z = Math.PI / 6;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    cyl(g, 0.004, 0.046, MAT.dark, Math.cos(a) * 0.024, 0.004 + Math.sin(a) * 0.024, -0.008, 6);
  }
  const bl = (gun.model.bl || 0.15) + (att.barrel === 'long' ? 0.05 : 0);
  cyl(g, 0.009, bl, MAT.metal, 0, 0.014, -0.03 - bl / 2, 16);
  cyl(g, 0.0042, bl * 0.8, MAT.dark, 0, -0.009, -0.03 - bl * 0.42, 8);
  box(g, 0.016, 0.016, 0.02, MAT.dark, 0, -0.008, -0.03 - bl * 0.82);
  box(g, 0.012, 0.01, 0.03, MAT.dark, 0, 0.0, -0.034);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.52; box(g, 0.004, 0.003, 0.036, MAT.dark, Math.cos(a) * 0.0225, 0.004 + Math.sin(a) * 0.0225, -0.008, 0, 0, a); }
  box(g, 0.01, 0.008, bl, M.body, 0, 0.025, -0.03 - bl / 2);
  box(g, 0.014, 0.014, bl * 0.9, M.body, 0, 0.002, -0.03 - bl * 0.45);
  const muzzleZ = buildMuzzle(g, att.muzzle, -0.03 - bl, 0.009, 0.014, true);
  out.muzzle.position.set(0, 0.014, muzzleZ);
  box(g, 0.032, 0.095, 0.042, M.furn, 0, -0.06, 0.045, -0.3);
  for (const sx of [-1, 1]) ball(g, 0.0026, MAT.steel, sx * 0.0168, -0.04, 0.036);
  triggerAssembly(g, 0, -0.016, -0.014, MAT.metal);
  box(g, 0.01, 0.018, 0.016, MAT.dark, 0, 0.03, 0.046, 0.5);
  box(g, 0.012, 0.004, 0.02, MAT.rubber, 0, 0.037, 0.052, 0.5);
  const top = 0.029;
  let sightY = top + 0.006, rearZ = 0.03;
  if (PISTOL_OPTICS.includes(att.optic)) {
    const o = buildOptic(g, att.optic, top, -0.07, true);
    sightY = o.sightY;
    rearZ = o.rearZ;
  } else {
    box(g, 0.004, 0.012, 0.012, MAT.dark, 0, top + 0.004, -0.03 - bl + 0.01);
    box(g, 0.008, 0.008, 0.006, MAT.dark, 0.006, top + 0.004, rearZ);
    box(g, 0.008, 0.008, 0.006, MAT.dark, -0.006, top + 0.004, rearZ);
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
    sightY: 0, hip: new THREE.Vector3(), adsZ: -0.25, eject: new THREE.Vector3(), magHome: new THREE.Vector3(),
    rightGrip: [0, -0.08, 0.05], leftGrip: [0, -0.04, -0.25], flashSize: 0.16
  };
  const att = { ...build.att };
  for (const slot of Object.keys(att)) { const look = ATTACHMENTS[slot]?.[att[slot]]?.look; if (look) att[slot] = look; }
  if (gun.model.kind === 'pistol') buildPistol(gun, att, M, out);
  else if (gun.model.kind === 'revolver') buildRevolver(gun, att, M, out);
  else buildLong(gun, att, M, out);
  out.group.add(out.muzzle);
  out.magHome.copy(out.mag.position);
  if (opts.arms !== false) hands(out.group, out.rightGrip, out.leftGrip);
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

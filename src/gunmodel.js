// Gun builder: runs a weapon's recipe (gunrecipes.js) with its attachments and
// camo to make a viewmodel, a gunsmith preview or a soldier's weapon.
// Convention: barrel points to -Z, origin on the bore line.
import * as THREE from 'three';
import { CAMOS, RELICS, ATTACHMENTS } from './weapondata.js';
import { RECIPES2 } from './gunrecipes2.js';
import { std, MAT, finishMat, muzzleFlash } from './gunparts.js';
import { Arms } from './hands.js';
import { Kit, finishGun } from './gunkit.js';
import { camoSkin, warpField } from './gunskin.js';
import { RECIPES } from './gunrecipes.js';

export { MAT };

// ---------------------------------------------------------------- camo textures
const camoCache = new Map();
// printed army patterns: shapes get the uneven, ragged outline of a real screen print
const ORGANIC = new Set(['blobs', 'dots', 'splinter', 'stripes', 'topo']);
function ragged(d, R, seed) {
  const src = d.slice(), [u, v] = warpField(R, seed);
  for (let y = 0; y < R; y++) for (let x = 0; x < R; x++) { const i = y * R + x, a = (((y + Math.round(v[i])) & (R - 1)) * R + ((x + Math.round(u[i])) & (R - 1))) * 4; d[i * 4] = src[a]; d[i * 4 + 1] = src[a + 1]; d[i * 4 + 2] = src[a + 2]; }
}
function camoTexture(c, seed = 1) {
  // drawn in units of 256, at twice that resolution
  const S = 256, R = 512;
  const cv = document.createElement('canvas');
  cv.width = cv.height = R;
  const g = cv.getContext('2d', { willReadFrequently: true }); g.scale(2, 2);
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
  } else if (p === 'facets') {
    const n = 11, c1 = S / n, P = []; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) P.push([(x + 0.15 + rnd() * 0.7) * c1, (y + 0.15 + rnd() * 0.7) * c1]);
    const at = (x, y) => { const q = P[((y + n) % n) * n + ((x + n) % n)]; return [q[0] + (x < 0 ? -S : x >= n ? S : 0), q[1] + (y < 0 ? -S : y >= n ? S : 0)]; };
    for (let y = -1; y < n; y++) for (let x = -1; x < n; x++) for (const [u, T] of [[at(x, y), at(x + 1, y), at(x, y + 1)], [at(x + 1, y), at(x + 1, y + 1), at(x, y + 1)]].entries()) { const r = Math.abs(Math.sin(((x + n) % n) * 12.9 + ((y + n) % n) * 78.2 + u * 3.7)) * 43758.5; g.fillStyle = col[Math.floor((r % 1) * col.length)]; g.beginPath(); for (const q of T) g.lineTo(...q); g.closePath(); g.fill(); g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 0.8; g.stroke(); }
  } else if (p === 'flakes') {
    for (let i = 0; i < 46; i++) { const x = rnd() * S, y = rnd() * S, r = 4 + rnd() * rnd() * 20, a = rnd() * 6.28; g.strokeStyle = pick(); g.lineCap = 'round'; g.lineWidth = Math.max(1, r * 0.13); wrap(() => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); for (let k = 0; k < 6; k++) { g.rotate(Math.PI / 3); g.moveTo(0, 0); g.lineTo(0, -r); for (const q of [0.45, 0.72]) { g.moveTo(-r * 0.24, -r * (q + 0.22)); g.lineTo(0, -r * q); g.lineTo(r * 0.24, -r * (q + 0.22)); } } g.stroke(); g.restore(); }); }
    for (let i = 0; i < 90; i++) { g.fillStyle = pick(); g.beginPath(); g.arc(rnd() * S, rnd() * S, 0.6 + rnd() * 1.5, 0, 6.3); g.fill(); }
  } else if (p === 'petals') {
    for (let i = 0; i < 40; i++) { const x = rnd() * S, y = rnd() * S, r = 5 + rnd() * 11, a = rnd() * 6.28, f = pick(), whole = rnd() < 0.6; wrap(() => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = f; for (let k = 0; k < (whole ? 5 : 1); k++) { g.rotate(Math.PI * 0.4); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-r * 0.75, -r * 0.5, -r * 0.45, -r * 1.2, 0, -r * 0.95); g.bezierCurveTo(r * 0.45, -r * 1.2, r * 0.75, -r * 0.5, 0, 0); g.fill(); } if (whole) { g.fillStyle = col[0]; g.beginPath(); g.arc(0, 0, r * 0.16, 0, 6.3); g.fill(); } g.restore(); }); }
  } else if (p === 'circuit') {
    g.lineWidth = 2; g.lineJoin = 'round'; for (let i = 0; i < 62; i++) { let x = ((rnd() * 32) | 0) * 8, y = ((rnd() * 32) | 0) * 8; const P = [[x, y]]; for (let k = 0; k < 5; k++) { const l = (1 + ((rnd() * 5) | 0)) * 8 * (rnd() < 0.5 ? -1 : 1); if (k % 2) y += l; else x += l; P.push([x, y]); } g.strokeStyle = col[1]; const thin = 0.35 + rnd() * 0.65; wrap(() => { g.globalAlpha = thin; g.beginPath(); for (const [a, b] of P) g.lineTo(a, b); g.stroke(); g.globalAlpha = 1; for (const [a, b] of [P[0], P[5]]) { g.fillStyle = col[2]; g.beginPath(); g.arc(a, b, 3, 0, 6.3); g.fill(); g.fillStyle = col[0]; g.beginPath(); g.arc(a, b, 1.2, 0, 6.3); g.fill(); } }); }
  } else if (p === 'dunes') {
    for (let i = 0; i < 17; i++) { const y = (i / 16) * S, wide = 7 + rnd() * 9, a1 = 5 + rnd() * 7, a2 = 2 + rnd() * 4, s1 = rnd() * 6.28, s2 = rnd() * 6.28, at = (x) => Math.sin((x / S) * 6.283 + s1) * a1 + Math.sin((x / S) * 18.85 + s2) * a2; g.fillStyle = pick(); for (const o of [-S, 0, S]) { g.beginPath(); for (let x = 0; x <= S; x += 8) g.lineTo(x, o + y + at(x)); for (let x = S; x >= 0; x -= 8) g.lineTo(x, o + y + wide * (0.75 + 0.25 * Math.sin((x / S) * 12.566 + s2)) + at(x)); g.fill(); } }
  } else if (p === 'checker') {
    const cs = 16;
    for (let y = 0; y < S; y += cs) for (let x = 0; x < S; x += cs) if (((x + y) / cs) & 1) { g.fillStyle = col[1]; g.fillRect(x, y, cs, cs); }
  }
  // finishing: fine grain + soft vignette banding so large flat areas read as painted metal / cerakote
  const img = g.getImageData(0, 0, R, R), d = img.data;
  if (ORGANIC.has(p)) ragged(d, R, seed);
  const gr = c.grain ?? 14;
  for (let i = 0; i < d.length; i += 4) { const n = (rnd() - 0.5) * gr; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

export function camoMat(id) {
  if (camoCache.has(id)) return camoCache.get(id);
  const c = CAMOS[id] || RELICS[id];
  const seed = [...id].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7);
  let mat;
  if (c.pattern === 'solid') mat = std(new THREE.Color(c.colors[0]).getHex(), c.metal ?? 0.3, c.rough ?? 0.5);
  else {
    const map = camoTexture(c, seed);
    mat = new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: c.bump ?? 0.35, metalness: c.metal ?? 0.15, roughness: c.rough ?? 0.7, envMapIntensity: c.metal > 0.5 ? 1.3 : 1 });
    if (c.glow) { mat.emissive = new THREE.Color(c.glow); mat.emissiveMap = map; mat.emissiveIntensity = 0.5; if (c.shine) { mat.userData.glow = mat.emissiveIntensity = c.shine; map.wrapS = map.wrapT = THREE.RepeatWrapping; } }
  }
  mat.userData.skin = c.pattern === 'solid' ? { ...camoSkin(c, null), color: mat.color.getHex() } : camoSkin(c, mat.map);
  camoCache.set(id, mat);
  return mat;
}

// Builds a gun from its recipe. opts.arms: include first-person arms. opts.low: fewer
// polygons for guns carried by soldiers.
export function buildGunModel(gun, build, opts = {}) {
  const camo = build.camo && build.camo !== 'none' ? camoMat(build.camo) : null;
  const fin = gun.model.finish;
  const M = { body: camo || finishMat(fin.body, true), furn: camo || finishMat(fin.furn) };
  const out = {
    group: new THREE.Group(), muzzle: new THREE.Object3D(), mag: null, magAnim: 'drop', magIdleVisible: true, magLen: 0.15, magGrab: [0, -0.08, 0],
    bolt: null, stock: null, stockFixed: false, pump: null, slide: null, slideTravel: 0, charge: null, portBolt: null, trigger: null, hammer: null,
    reticle: null, scope: false, light: null, legL: null, legR: null, cover: null, belt: null, barrels: null, crane: null, cylinder: null, rounds: null, laser: null, flash: null,
    sightY: 0, hip: new THREE.Vector3(), adsZ: -0.25, eject: new THREE.Vector3(), magHomeRot: new THREE.Euler(),
    rightGrip: [0, -0.08, 0.05], leftGrip: [0, -0.04, -0.25], arms: null, vertGrip: false, magInGrip: false, beltFed: false, flashSize: 0.16, reload: 'ar', rack: null, travel: 0.06, recip: false
  };
  const att = { ...build.att };
  const recipe = RECIPES[gun.id] || RECIPES2[gun.id] || RECIPES[{ pistol: 'm1911', smg: 'mp5', lmg: 'm249', shotgun: 'm870', marksman: 'm14', sniper: 'm24' }[gun.cat]] || RECIPES.m4;
  recipe(new Kit(gun, att, M, out, !!opts.low));
  out.group.add(out.muzzle);
  out.magHomeRot.copy(out.mag.rotation);
  out.mag.visible = out.magIdleVisible;
  finishGun(out, camo, !!opts.low, gun.id, gun.id + JSON.stringify(att));
  out.magRounds = out.mag.children.filter((c) => { const b = c.material?.userData.base || c.material; return b === MAT.brass || b === MAT.copper; });
  out.magInGrip = Math.abs(out.mag.position.z - out.rightGrip[2]) < 0.035 && out.magIdleVisible;
  if (opts.arms !== false) out.arms = new Arms(out, gun.id + JSON.stringify(att), gun.cat === 'pistol');
  const FLASH = { suppressor: 0.4, monolith: 0.3, flash: 0.32, linear: 0.8, comp: 1.2, brake: 1.25, booster: 1.35 };
  out.flash = muzzleFlash(out.muzzle, out.flashSize * (FLASH[att.muzzle] ?? 1) * (att.barrel === 'ported' ? 1.12 : att.barrel === 'short' ? 1.25 : 1));
  out.group.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
  return out;
}

// Frees per-model geometry (materials are shared and cached).
export function disposeGunModel(model) {
  model.arms?.dispose();
  model.group.traverse((o) => { if (o.isMesh && !o.isSkinnedMesh && o.geometry) o.geometry.dispose(); });
}

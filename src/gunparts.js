// Shared building blocks for gun and soldier models: bevelled primitives,
// procedural surface textures, hands, optics, muzzle devices and magazines.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { SKINS } from './gunskin.js';

// ---------------------------------------------------------------- textures
function makeTex(size, draw, srgb = false) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  draw(g, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.userData.canvas = c;
  return t;
}

const rnd = (a, b) => a + Math.random() * (b - a);

const TEX = {};
export function tex(key) {
  if (TEX[key]) return TEX[key];
  let t;
  if (key === 'stipple') {
    t = makeTex(128, (g, s) => {
      g.fillStyle = '#808080'; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 2600; i++) {
        const v = Math.random() < 0.5 ? 60 : 200;
        g.fillStyle = `rgb(${v},${v},${v})`;
        g.beginPath(); g.arc(Math.random() * s, Math.random() * s, rnd(0.6, 1.4), 0, 7); g.fill();
      }
    });
  } else if (key === 'parker') {
    t = makeTex(256, (g, s) => {
      g.fillStyle = '#808080'; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 9000; i++) {
        const v = 90 + Math.random() * 90;
        g.fillStyle = `rgb(${v},${v},${v})`;
        g.fillRect(Math.random() * s, Math.random() * s, rnd(1, 3), 1);
      }
      for (let i = 0; i < 40; i++) {
        g.fillStyle = `rgba(${Math.random() < 0.5 ? 0 : 255},${Math.random() < 0.5 ? 0 : 255},255,0.05)`;
        g.fillRect(0, Math.random() * s, s, rnd(1, 3));
      }
    });
  } else if (key === 'woodMap' || key === 'woodBump') {
    const color = key === 'woodMap';
    t = makeTex(256, (g, s) => {
      g.fillStyle = color ? '#6a3f22' : '#808080'; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 160; i++) {
        const x = Math.random() * s;
        const v = color ? `rgba(${rnd(30, 70) | 0},${rnd(15, 35) | 0},8,${rnd(0.1, 0.35)})` : `rgba(${Math.random() < 0.5 ? 40 : 220},${Math.random() < 0.5 ? 40 : 220},120,0.18)`;
        g.strokeStyle = v; g.lineWidth = rnd(0.6, 2.4);
        g.beginPath(); g.moveTo(x, 0);
        for (let y = 0; y <= s; y += 32) g.lineTo(x + Math.sin(y * 0.03 + i) * 5, y);
        g.stroke();
      }
      if (color) {
        for (let i = 0; i < 14; i++) {
          const gr = g.createRadialGradient(0, 0, 1, 0, 0, 30);
          gr.addColorStop(0, 'rgba(25,10,0,0.35)'); gr.addColorStop(1, 'rgba(25,10,0,0)');
          g.save(); g.translate(Math.random() * s, Math.random() * s); g.scale(0.5, 1.8); g.fillStyle = gr;
          g.beginPath(); g.arc(0, 0, 30, 0, 7); g.fill(); g.restore();
        }
      }
    }, color);
  } else if (key === 'weave') {
    t = makeTex(64, (g, s) => {
      g.fillStyle = '#808080'; g.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 4) for (let x = 0; x < s; x += 4) {
        g.fillStyle = ((x + y) / 4) % 2 ? '#b0b0b0' : '#505050';
        g.fillRect(x, y, 4, 4);
      }
    });
  } else if (key === 'leather') {
    t = makeTex(128, (g, s) => {
      g.fillStyle = '#808080'; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 1800; i++) {
        const v = 70 + Math.random() * 120;
        g.fillStyle = `rgb(${v},${v},${v})`;
        g.beginPath(); g.arc(Math.random() * s, Math.random() * s, rnd(1, 2.6), 0, 7); g.fill();
      }
    });
  } else if (key === 'knurl') {
    t = makeTex(64, (g, s) => {
      g.fillStyle = '#808080'; g.fillRect(0, 0, s, s);
      g.strokeStyle = '#d0d0d0'; g.lineWidth = 1.5;
      for (let i = -s; i < s * 2; i += 6) {
        g.beginPath(); g.moveTo(i, 0); g.lineTo(i + s, s); g.stroke();
        g.beginPath(); g.moveTo(i, s); g.lineTo(i + s, 0); g.stroke();
      }
    });
  }
  TEX[key] = t;
  return t;
}

// ---------------------------------------------------------------- PBR maps
// Derive a tangent-space normal map and a roughness map from a bump canvas.
const NRM = {}, RGH = {};
export function normalFrom(key, strength = 1) {
  const ck = key + '|' + strength;
  if (NRM[ck]) return NRM[ck];
  const src = tex(key).userData.canvas;
  const s = src.width, data = src.getContext('2d').getImageData(0, 0, s, s).data;
  const c = document.createElement('canvas'); c.width = c.height = s;
  const g = c.getContext('2d'); const img = g.createImageData(s, s); const out = img.data;
  const lum = (x, y) => { x = (x + s) % s; y = (y + s) % s; const i = (y * s + x) * 4; return (data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11) / 255; };
  const k = strength * 2.2;
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const dx = lum(x + 1, y) - lum(x - 1, y), dy = lum(x, y + 1) - lum(x, y - 1);
    let nx = -dx * k, ny = dy * k, nz = 1; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    const i = (y * s + x) * 4;
    out[i] = (nx * 0.5 + 0.5) * 255; out[i + 1] = (ny * 0.5 + 0.5) * 255; out[i + 2] = (nz * 0.5 + 0.5) * 255; out[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  NRM[ck] = t; return t;
}
export function roughFrom(key, base = 0.88, span = 0.32) {
  const ck = key + '|' + base + '|' + span;
  if (RGH[ck]) return RGH[ck];
  const src = tex(key).userData.canvas;
  const s = src.width, data = src.getContext('2d').getImageData(0, 0, s, s).data;
  const c = document.createElement('canvas'); c.width = c.height = s;
  const g = c.getContext('2d'); const img = g.createImageData(s, s); const out = img.data;
  for (let i = 0; i < data.length; i += 4) {
    const v = Math.max(0, Math.min(1, base + ((data[i] + data[i + 1] + data[i + 2]) / 765 - 0.5) * span)) * 255;
    out[i] = out[i + 1] = out[i + 2] = v; out[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  RGH[ck] = t; return t;
}

// Coloured canvas maps for camouflage cloth, worn leather and parkerized metal.
const CMAP = {};
export function colorTex(kind) {
  if (CMAP[kind]) return CMAP[kind];
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  if (kind === 'parker') {
    g.fillStyle = '#eceef0'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 2600; i++) { const v = 170 + Math.random() * 80 | 0; g.fillStyle = `rgba(${v},${v},${v},${(0.1 + Math.random() * 0.25).toFixed(2)})`; g.fillRect(Math.random() * S, Math.random() * S, 1 + Math.random() * 4, 1); }
    for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? 70 : 255},${Math.random() < 0.5 ? 70 : 255},${Math.random() < 0.5 ? 70 : 255},0.07)`; const x = Math.random() * S, y = Math.random() * S; g.beginPath(); g.ellipse(x, y, 8 + Math.random() * 30, 4 + Math.random() * 14, Math.random() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 70; i++) { g.strokeStyle = Math.random() < 0.6 ? 'rgba(255,255,255,0.22)' : 'rgba(60,60,60,0.18)'; g.lineWidth = 0.6 + Math.random(); const x = Math.random() * S, y = Math.random() * S; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (Math.random() - 0.5) * 46, y + (Math.random() - 0.5) * 10); g.stroke(); }
  } else {
    const base = { weaveCamo: ['#d8d8d2', ['#b9bcae', '#efefe6', '#9ea391', '#cbc7b4']] }[kind] || ['#808080', ['#707070', '#909090']];
    g.fillStyle = base[0]; g.fillRect(0, 0, S, S);
    const cols = base[1];
    for (let i = 0; i < 110; i++) {
      const x = Math.random() * S, y = Math.random() * S, rx = 10 + Math.random() * 34, ry = 6 + Math.random() * 16, a = Math.random() * 3;
      g.fillStyle = cols[i % cols.length]; g.globalAlpha = 0.62 + Math.random() * 0.3;
      for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { g.beginPath(); g.ellipse(x + ox, y + oy, rx, ry, a, 0, 7); g.fill(); }
      g.globalAlpha = 1;
    }
    for (let y = 0; y < S; y += 2) { g.fillStyle = y % 4 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.05)'; g.fillRect(0, y, S, 1); }
    for (let x = 0; x < S; x += 2) { g.fillStyle = x % 4 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.04)'; g.fillRect(x, 0, 1, S); }
  }
  const img = g.getImageData(0, 0, S, S), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * 16; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  CMAP[kind] = t; return t;
}

export const std = (color, metalness, roughness, extra = {}) => new THREE.MeshStandardMaterial({ color, metalness, roughness, ...extra });

function texMat(color, metalness, roughness, bump, scale = 1, rep = 1, extra = {}) {
  const m = new THREE.MeshStandardMaterial({
    color, metalness, roughness,
    normalMap: normalFrom(bump, scale * 1.7), roughnessMap: roughFrom(bump, 0.88, 0.32), envMapIntensity: 1.2, ...extra
  });
  m.userData.tile = { stipple: 0.022, knurl: 0.016, leather: 0.05 }[bump] || 0.09;
  return m;
}

export const MAT = {
  metal: texMat(0x5a5e65, 0.88, 0.4, 'parker', 0.2, 1, { map: colorTex('parker'), envMapIntensity: 1.25 }),
  dark: texMat(0x383b41, 0.66, 0.46, 'parker', 0.2, 1, { map: colorTex('parker'), envMapIntensity: 1.15 }),
  steel: texMat(0xbcc2ca, 1, 0.24, 'parker', 0.25, 1, { envMapIntensity: 1.6 }),
  blackPoly: texMat(0x323438, 0.1, 0.62, 'stipple', 0.65, 1, { envMapIntensity: 0.95 }),
  rubber: texMat(0x18181a, 0, 0.93, 'knurl', 0.8, 1, { envMapIntensity: 0.4 }),
  sleeveDark: texMat(0x4a4f42, 0, 0.97, 'weave', 0.75, 1, { envMapIntensity: 0.4 }),
  skin: std(0x9a755b, 0, 0.78),
  lens: std(0x223344, 0.9, 0.1, { transparent: true, opacity: 0.55 }),
  lensClear: std(0x3b6a94, 0.95, 0.04, { transparent: true, opacity: 0.2, envMapIntensity: 1.8 }),
  red: new THREE.MeshBasicMaterial({ color: 0xff2020 }),
  amber: new THREE.MeshBasicMaterial({ color: 0xffa020 }),
  green: new THREE.MeshBasicMaterial({ color: 0x40ff60 }),
  white: new THREE.MeshBasicMaterial({ color: 0xe8e8e0 }),
  brass: std(0xc8a040, 0.9, 0.28),
  shell: std(0xa8221c, 0.15, 0.5),
  beam: new THREE.MeshBasicMaterial({ color: 0xff2a1a, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false })
};
// extra finishes for magazines, small parts and period furniture
Object.assign(MAT, {
  alu: texMat(0x5d6166, 0.75, 0.45, 'parker', 0.1, 1, { envMapIntensity: 1.1 }),
  blued: texMat(0x2d323c, 0.84, 0.33, 'parker', 0.07, 1, { envMapIntensity: 1.3 }),
  parked: texMat(0x323437, 0.6, 0.6, 'parker', 0.35, 1, { envMapIntensity: 0.95 }),
  copper: std(0xb4693c, 0.9, 0.3),
  fde: texMat(0x8a7452, 0.05, 0.7, 'stipple', 0.4, 1),
  olive: texMat(0x43492f, 0.05, 0.75, 'stipple', 0.4, 1),
  smoke: std(0x2f2a22, 0.05, 0.28, { envMapIntensity: 1.2 }),
  bakelite: std(0x6e2c12, 0.05, 0.36, { envMapIntensity: 1.1 }),
  bakelite2: std(0x3b2416, 0.05, 0.5),
  leather: texMat(0x3a2517, 0, 0.75, 'leather', 0.6, 1, { envMapIntensity: 0.6 }),
  red2: std(0xb3201a, 0.1, 0.5)
});
for (const m of ['metal', 'dark', 'blued', 'parked']) MAT[m].userData.wear = 1.7;
for (const m of ['steel', 'alu']) MAT[m].userData.wear = 0.5;
MAT.tubeSide = std(0x17181a, 0.55, 0.52, { side: THREE.DoubleSide, envMapIntensity: 0.6 });
// the close-up version of each material (gunskin.js); the plain one above is for guns seen from afar
for (const [k, m] of Object.entries(MAT)) if (SKINS[k]) m.userData.skin = SKINS[k];

const worn = (m, wear) => { m.userData.wear = wear; return m; };
const woodFin = (tint, rough = 0.5) => { const m = new THREE.MeshPhysicalMaterial({ color: tint, map: tex('woodMap'), normalMap: normalFrom('woodBump', 0.4), roughnessMap: roughFrom('woodBump', 0.8, 0.3), roughness: rough, metalness: 0.02, clearcoat: 0.35, clearcoatRoughness: 0.32, envMapIntensity: 0.9 }); m.userData.wood = true; m.userData.wear = 0.25; return m; };
export const FINISH = {
  metal: () => worn(texMat(0x464a51, 0.72, 0.46, 'parker', 0.13, 1, { envMapIntensity: 1.15 }), 1.9),
  dark: () => worn(texMat(0x34383f, 0.68, 0.46, 'parker', 0.13, 1, { envMapIntensity: 1.1 }), 2.1),
  blued: () => worn(texMat(0x2e3440, 0.84, 0.31, 'parker', 0.07, 1, { envMapIntensity: 1.4 }), 1.9),
  parked: () => worn(texMat(0x45474a, 0.58, 0.6, 'parker', 0.16, 1, { envMapIntensity: 0.95 }), 1.3),
  gray: () => worn(texMat(0x46494d, 0.55, 0.52, 'parker', 0.13, 1, { envMapIntensity: 1.05 }), 1.0),
  polymer: () => worn(texMat(0x323437, 0.05, 0.64, 'stipple', 0.3, 1), 0.5),
  graypoly: () => worn(texMat(0x3b3e3f, 0.05, 0.68, 'stipple', 0.3, 1), 0.35),
  tan: () => worn(texMat(0x786443, 0.08, 0.66, 'stipple', 0.35, 1), 0.35),
  sand: () => worn(texMat(0x857553, 0.08, 0.68, 'stipple', 0.35, 1), 0.3),
  olive: () => worn(texMat(0x454b34, 0.06, 0.7, 'stipple', 0.4, 1), 0.35),
  plum: () => worn(texMat(0x35202a, 0.05, 0.48, 'stipple', 0.25, 1), 0.4),
  wood: () => woodFin(0xd8c0b0), redwood: () => woodFin(0xc07050, 0.45), walnut: () => woodFin(0x7d6454, 0.55), blond: () => woodFin(0xffdca8, 0.5),
  chrome: () => worn(new THREE.MeshPhysicalMaterial({ color: 0x8b9096, metalness: 1, roughness: 0.2, normalMap: normalFrom('parker', 0.05), clearcoat: 0.4, clearcoatRoughness: 0.1, envMapIntensity: 1.15 }), 0.3),
  nickel: () => worn(new THREE.MeshPhysicalMaterial({ color: 0x74787d, metalness: 0.95, roughness: 0.32, normalMap: normalFrom('parker', 0.06), clearcoat: 0.25, clearcoatRoughness: 0.2, envMapIntensity: 1.1 }), 0.35)
};
// body: the metal receiver, where a coloured finish is paint over metal instead of moulded plastic
const finishCache = new Map();
export function finishMat(key, body = false) {
  const k = body && SKINS[key + 'M'] ? key + 'M' : key;
  if (!finishCache.has(k)) { const m = (FINISH[key] || FINISH.polymer)(); m.userData.skin = SKINS[k] || SKINS.polymer; finishCache.set(k, m); }
  return finishCache.get(k);
}

// ---------------------------------------------------------------- primitives
export function box(parent, w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
  const r = Math.min(0.0035, Math.min(w, h, d) * 0.32);
  // bevels on tiny parts are invisible, so those stay plain boxes
  const m = new THREE.Mesh(Math.min(w, h, d) < 0.0045 ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, r > 0.0025 ? 2 : 1, r), mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  parent.add(m);
  return m;
}

export function cyl(parent, r, len, mat, x, y, z, seg = 14, rTop = r) {
  const g = new THREE.CylinderGeometry(rTop, r, len, seg);
  g.rotateX(Math.PI / 2);
  const m = new THREE.Mesh(g, mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

export function vcyl(parent, r, h, mat, x, y, z, seg = 12, rTop = r) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, r, h, seg), mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

export function xcyl(parent, r, len, mat, x, y, z, seg = 12) {
  const g = new THREE.CylinderGeometry(r, r, len, seg);
  g.rotateZ(Math.PI / 2);
  const m = new THREE.Mesh(g, mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

export function ball(parent, r, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

export function ring(parent, r, tube, mat, x, y, z, seg = 24) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 6, seg), mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

// Hollow tube along Z so the sight picture stays open when looking through it.
export function openTube(parent, r, len, mat, x, y, z, seg = 22, rTop = r) {
  const g = new THREE.CylinderGeometry(rTop, r, len, seg, 1, true);
  g.rotateX(Math.PI / 2);
  const m = new THREE.Mesh(g, mat || MAT.tubeSide);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

const _y = new THREE.Vector3(0, 1, 0);
export function tube(parent, a, b, r0, r1, mat, seg = 10, caps = true) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const dir = new THREE.Vector3().subVectors(B, A);
  const len = dir.length();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, len, seg), mat);
  m.position.copy(A).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(_y, dir.normalize());
  parent.add(m);
  if (caps) {
    ball(parent, r0, mat, A.x, A.y, A.z);
    ball(parent, r1, mat, B.x, B.y, B.z);
  }
  return m;
}

// Rounded capsule between two points: organic fingers, limbs and muscle shapes.
export function capsule(parent, a, b, r, mat, radial = 7) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const dir = new THREE.Vector3().subVectors(B, A);
  const dist = dir.length();
  if (dist < 1e-5) return null;
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(0.0008, dist - r * 0.9), 3, radial), mat);
  m.position.copy(A).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(_y, dir.normalize());
  parent.add(m);
  return m;
}

// Small dome-shaped rivet / screw / pin head on any axis.
export function rivet(parent, r, mat, x, y, z, axis = 'x', h = 0.005) {
  if (axis === 'x') return xcyl(parent, r, h, mat, x, y, z, 8);
  if (axis === 'y') return vcyl(parent, r, h, mat, x, y, z, 8);
  return cyl(parent, r, h, mat, x, y, z, 8);
}

// ---------------------------------------------------------------- muzzle flash
let flashTexture = null;
function getFlashTexture() {
  if (flashTexture) return flashTexture;
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  // long irregular flame tongues radiating from a hot core
  g.globalCompositeOperation = 'lighter';
  const cx = S / 2, cy = S / 2;
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2 + (i % 3) * 0.21;
    const len = (i % 2 ? 0.4 : 0.98) * (S * 0.48);
    const w = (i % 2 ? 0.075 : 0.11) * S;
    const grad = g.createLinearGradient(cx, cy, cx + Math.cos(a) * len, cy + Math.sin(a) * len);
    grad.addColorStop(0, 'rgba(255,250,225,0.95)');
    grad.addColorStop(0.35, 'rgba(255,196,96,0.72)');
    grad.addColorStop(0.75, 'rgba(255,120,36,0.28)');
    grad.addColorStop(1, 'rgba(255,90,20,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(cx + Math.cos(a + 1.57) * w, cy + Math.sin(a + 1.57) * w);
    g.quadraticCurveTo(cx + Math.cos(a) * len * 0.45 + Math.cos(a + 1.57) * w * 0.55, cy + Math.sin(a) * len * 0.45 + Math.sin(a + 1.57) * w * 0.55, cx + Math.cos(a) * len, cy + Math.sin(a) * len);
    g.quadraticCurveTo(cx + Math.cos(a) * len * 0.45 - Math.cos(a + 1.57) * w * 0.55, cy + Math.sin(a) * len * 0.45 - Math.sin(a + 1.57) * w * 0.55, cx - Math.cos(a + 1.57) * w, cy - Math.sin(a + 1.57) * w);
    g.closePath(); g.fill();
  }
  const core = g.createRadialGradient(cx, cy, 0, cx, cy, S * 0.3);
  core.addColorStop(0, 'rgba(255,255,245,1)'); core.addColorStop(0.25, 'rgba(255,224,150,0.9)');
  core.addColorStop(0.6, 'rgba(255,150,60,0.35)'); core.addColorStop(1, 'rgba(255,110,30,0)');
  g.fillStyle = core; g.beginPath(); g.arc(cx, cy, S * 0.3, 0, 7); g.fill();
  // stray burning grains
  for (let i = 0; i < 16; i++) {
    const a = Math.random() * Math.PI * 2, r = S * (0.26 + Math.random() * 0.2);
    g.fillStyle = `rgba(255,${170 + Math.random() * 60 | 0},90,${0.4 + Math.random() * 0.4})`;
    g.beginPath(); g.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 1 + Math.random() * 2.4, 0, 7); g.fill();
  }
  flashTexture = new THREE.CanvasTexture(c);
  flashTexture.colorSpace = THREE.SRGBColorSpace;
  return flashTexture;
}

let flashMat = null;
export function muzzleFlash(parent, size) {
  if (!flashMat) flashMat = new THREE.MeshBasicMaterial({ map: getFlashTexture(), color: new THREE.Color(1.25, 0.95, 0.62), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const fg = new THREE.Group();
  // billboard star seen from the shooter, a second star turned 45 degrees, and a forward flame cone
  const star = new THREE.Mesh(new THREE.PlaneGeometry(size * 1.25, size * 1.25), flashMat);
  fg.add(star);
  const star2 = new THREE.Mesh(new THREE.PlaneGeometry(size * 0.95, size * 0.95), flashMat);
  star2.rotation.z = Math.PI / 4; star2.position.z = -0.001; fg.add(star2);
  const side1 = new THREE.Mesh(new THREE.PlaneGeometry(size * 0.7, size * 2.0), flashMat);
  side1.rotation.x = Math.PI / 2;
  side1.position.z = -size * 0.7;
  fg.add(side1);
  const side2 = side1.clone();
  side2.rotation.y = Math.PI / 2;
  fg.add(side2);
  const coneGeo = new THREE.ConeGeometry(size * 0.2, size * 1.5, 8, 1, true);
  coneGeo.rotateX(-Math.PI / 2);
  const cone = new THREE.Mesh(coneGeo, flashMat);
  cone.position.z = -size * 0.7;
  fg.add(cone);
  fg.visible = false;
  parent.add(fg);
  return fg;
}

// Shared building blocks for gun and soldier models: bevelled primitives,
// procedural surface textures, hands, optics, muzzle devices and magazines.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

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

export const std = (color, metalness, roughness, extra = {}) => new THREE.MeshStandardMaterial({ color, metalness, roughness, ...extra });

function texMat(color, metalness, roughness, bump, scale = 1, rep = 1, extra = {}) {
  const b = tex(bump);
  const m = std(color, metalness, roughness, { bumpMap: b, bumpScale: scale, ...extra });
  b.repeat.set(rep, rep);
  return m;
}

export const MAT = {
  metal: texMat(0x565b63, 0.88, 0.3, 'parker', 0.22, 1, { envMapIntensity: 1.5 }),
  dark: texMat(0x24262a, 0.6, 0.44, 'parker', 0.2, 1, { envMapIntensity: 1.15 }),
  steel: std(0xb4bac2, 1, 0.2, { envMapIntensity: 1.6 }),
  blackPoly: texMat(0x28292c, 0.12, 0.58, 'stipple', 0.3, 1, { envMapIntensity: 1.0 }),
  rubber: texMat(0x19191b, 0, 0.92, 'knurl', 0.5),
  sleeve: texMat(0x252e1d, 0, 1, 'weave', 0.35, 1, { envMapIntensity: 0.45 }),
  sleeveDark: texMat(0x171d12, 0, 1, 'weave', 0.35, 1, { envMapIntensity: 0.4 }),
  glove: texMat(0x2e2b28, 0.04, 0.78, 'leather', 0.45, 1, { envMapIntensity: 0.9 }),
  gloveAccent: std(0x1c1b1a, 0.12, 0.45, { envMapIntensity: 1.1 }),
  skin: std(0x9a755b, 0, 0.78),
  lens: std(0x223344, 0.9, 0.1, { transparent: true, opacity: 0.55 }),
  lensClear: std(0x3b6a94, 0.95, 0.04, { transparent: true, opacity: 0.2, envMapIntensity: 1.8 }),
  red: new THREE.MeshBasicMaterial({ color: 0xff2020 }),
  amber: new THREE.MeshBasicMaterial({ color: 0xffa020 }),
  green: new THREE.MeshBasicMaterial({ color: 0x40ff60 }),
  white: new THREE.MeshBasicMaterial({ color: 0xe8e8e0 }),
  brass: std(0xc8a040, 0.9, 0.3),
  shell: std(0xa8221c, 0.2, 0.5),
  beam: new THREE.MeshBasicMaterial({ color: 0xff2a1a, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false })
};
MAT.tubeSide = std(0x1b1c1e, 0.55, 0.48, { side: THREE.DoubleSide });

export const FINISH = {
  metal: () => texMat(0x474b51, 0.85, 0.36, 'parker', 0.22, 1, { envMapIntensity: 1.3 }),
  dark: () => texMat(0x222326, 0.5, 0.5, 'parker', 0.2, 1),
  polymer: () => texMat(0x2e2f31, 0.08, 0.62, 'stipple', 0.3),
  tan: () => texMat(0x8e7b57, 0.1, 0.72, 'stipple', 0.3),
  wood: () => std(0xffffff, 0.02, 0.5, { map: tex('woodMap'), bumpMap: tex('woodBump'), bumpScale: 0.3 }),
  chrome: () => std(0xc4c8ce, 1, 0.16, { envMapIntensity: 1.5 }),
  olive: () => texMat(0x4d5238, 0.08, 0.7, 'stipple', 0.3),
  nickel: () => std(0xa9adb3, 0.95, 0.25)
};
const finishCache = new Map();
export function finishMat(key) {
  if (!finishCache.has(key)) finishCache.set(key, (FINISH[key] || FINISH.polymer)());
  return finishCache.get(key);
}

// ---------------------------------------------------------------- primitives
export function box(parent, w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0) {
  const r = Math.min(0.0035, Math.min(w, h, d) * 0.32);
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, r), mat);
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
  const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 8, seg), mat);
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

// ---------------------------------------------------------------- hands & arms
// One hand holding the pistol grip, one under the handguard. mats override the
// sleeve/glove materials (soldier bodies pass team colours).
export function hands(g, R, L, mats = {}) {
  const sleeve = mats.sleeve || MAT.sleeve, glove = mats.glove || MAT.glove;
  const [rx, ry, rz] = R, [lx, ly, lz] = L;
  // ---- right hand on the pistol grip
  box(g, 0.05, 0.078, 0.056, glove, rx + 0.016, ry + 0.004, rz + 0.016, -0.3);
  box(g, 0.036, 0.02, 0.05, MAT.gloveAccent, rx + 0.036, ry + 0.034, rz + 0.012, -0.3);
  for (let i = 0; i < 3; i++) {
    const y = ry - 0.002 - i * 0.02;
    tube(g, [rx + 0.012, y, rz - 0.018], [rx - 0.022, y - 0.002, rz - 0.024], 0.0098, 0.0092, glove, 8);
  }
  tube(g, [rx + 0.012, ry + 0.04, rz - 0.012], [rx - 0.004, ry + 0.034, rz - 0.05], 0.0098, 0.0088, glove, 8);
  tube(g, [rx + 0.012, ry + 0.032, rz + 0.026], [rx - 0.022, ry + 0.026, rz - 0.004], 0.0115, 0.0098, glove, 8);
  if (!mats.noArm) tube(g, [rx + 0.03, ry - 0.016, rz + 0.032], [rx + 0.07, ry - 0.07, rz + 0.17], 0.028, 0.035, sleeve, 12, false);
  if (!mats.noArm) tube(g, [rx + 0.07, ry - 0.07, rz + 0.17], [rx + 0.13, ry - 0.13, rz + 0.42], 0.035, 0.044, sleeve, 12, false);
  tube(g, [rx + 0.03, ry - 0.016, rz + 0.032], [rx + 0.058, ry - 0.056, rz + 0.074], 0.034, 0.036, glove, 10, false);
  box(g, 0.06, 0.05, 0.05, glove, rx + 0.002, ry + 0.02, rz + 0.0, -0.3);
  // hardened knuckle guard + fingerless-pad seams
  box(g, 0.012, 0.034, 0.05, MAT.gloveAccent, rx + 0.041, ry + 0.012, rz + 0.004, -0.3);
  ring(g, 0.03, 0.004, MAT.gloveAccent, rx + 0.056, ry - 0.052, rz + 0.07, 12).rotation.set(0.9, 0.4, 0);
  // rolled glove cuff and pressed sleeve seam
  tube(g, [rx + 0.085, ry - 0.086, rz + 0.218], [rx + 0.103, ry - 0.104, rz + 0.262], 0.041, 0.042, MAT.gloveAccent, 12, false);
  tube(g, [rx + 0.114, ry - 0.114, rz + 0.355], [rx + 0.12, ry - 0.12, rz + 0.372], 0.041, 0.0415, MAT.sleeveDark, 12, false);
  // ---- left hand cupping the handguard
  box(g, 0.062, 0.036, 0.085, glove, lx - 0.002, ly - 0.022, lz + 0.004, 0, 0, 0.2);
  box(g, 0.05, 0.018, 0.06, MAT.gloveAccent, lx - 0.012, ly - 0.038, lz + 0.01, 0, 0, 0.2);
  for (let i = 0; i < 4; i++) {
    const z = lz + 0.036 - i * 0.021;
    tube(g, [lx - 0.028, ly - 0.022, z], [lx + 0.012, ly - 0.006, z], 0.0098, 0.0088, glove, 8);
    tube(g, [lx + 0.012, ly - 0.006, z], [lx + 0.02, ly + 0.014, z], 0.0088, 0.0078, glove, 8);
  }
  tube(g, [lx - 0.034, ly - 0.03, lz + 0.034], [lx - 0.026, ly + 0.004, lz - 0.01], 0.0112, 0.0095, glove, 8);
  if (!mats.noArm) tube(g, [lx - 0.04, ly - 0.034, lz + 0.05], [lx - 0.08, ly - 0.08, lz + 0.2], 0.028, 0.035, sleeve, 12, false);
  if (!mats.noArm) tube(g, [lx - 0.08, ly - 0.08, lz + 0.2], [lx - 0.17, ly - 0.15, lz + 0.46], 0.035, 0.045, sleeve, 12, false);
  tube(g, [lx - 0.04, ly - 0.034, lz + 0.05], [lx - 0.068, ly - 0.07, lz + 0.1], 0.034, 0.036, glove, 10, false);
  box(g, 0.075, 0.05, 0.1, glove, lx - 0.004, ly - 0.012, lz + 0.01, 0, 0, 0.2);
  // knuckle panel and cuff details on the support hand
  box(g, 0.058, 0.012, 0.036, MAT.gloveAccent, lx - 0.008, ly - 0.044, lz + 0.012, 0, 0, 0.2);
  tube(g, [lx - 0.088, ly - 0.088, lz + 0.226], [lx - 0.105, ly - 0.105, lz + 0.27], 0.041, 0.042, MAT.gloveAccent, 12, false);
  tube(g, [lx - 0.125, ly - 0.117, lz + 0.355], [lx - 0.131, ly - 0.123, lz + 0.372], 0.041, 0.0415, MAT.sleeveDark, 12, false);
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
  if (!flashMat) flashMat = new THREE.MeshBasicMaterial({ map: getFlashTexture(), color: new THREE.Color(3.4, 2.6, 1.7), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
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

// ---------------------------------------------------------------- optics
// Optic on a rail at height y (rail top), centre z. Returns the sight line.
export function buildOptic(g, type, y, z, small = false) {
  const s = small ? 0.78 : 1;
  if (type === 'reddot') {
    const sy = y + 0.034 * s;
    box(g, 0.03 * s, 0.01, 0.06 * s, MAT.dark, 0, y + 0.005, z);
    box(g, 0.012, sy - y - 0.016, 0.03 * s, MAT.dark, 0, y + (sy - y) / 2 - 0.004, z);
    openTube(g, 0.0175 * s, 0.062 * s, MAT.tubeSide, 0, sy, z, 24);
    ring(g, 0.0178 * s, 0.0026 * s, MAT.dark, 0, sy, z - 0.031 * s, 28);
    ring(g, 0.0178 * s, 0.0026 * s, MAT.dark, 0, sy, z + 0.031 * s, 28);
    openTube(g, 0.0182 * s, 0.014, MAT.dark, 0, sy, z - 0.044 * s, 24, 0.0215 * s);
    vcyl(g, 0.0048, 0.012, MAT.dark, 0, sy + 0.0215 * s, z - 0.004, 10);
    xcyl(g, 0.0042, 0.012, MAT.dark, 0.0215 * s, sy, z - 0.004, 10);
    box(g, 0.016 * s, 0.003, 0.03 * s, MAT.red, 0, sy + 0.0185 * s, z + 0.012);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.0165 * s, 24), MAT.lensClear);
    lens.position.set(0, sy, z - 0.002);
    g.add(lens);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.00085, 6, 6), MAT.red);
    dot.position.set(0, sy, z - 0.004);
    dot.userData.reticle = true;
    g.add(dot);
    return { sightY: sy, rearZ: z + 0.03 * s };
  }
  if (type === 'reflex') {
    // low-profile open reflex: slim base, forward shroud and an angled glass window
    const sy = y + 0.026 * s;
    box(g, 0.034 * s, 0.01, 0.062 * s, MAT.dark, 0, y + 0.005, z);
    box(g, 0.03 * s, 0.006, 0.05 * s, MAT.metal, 0, y + 0.011, z);
    box(g, 0.004, 0.034 * s, 0.05 * s, MAT.dark, 0.0185 * s, y + 0.028 * s, z - 0.004);
    box(g, 0.004, 0.034 * s, 0.05 * s, MAT.dark, -0.0185 * s, y + 0.028 * s, z - 0.004);
    box(g, 0.04 * s, 0.006, 0.054 * s, MAT.dark, 0, y + 0.046 * s, z - 0.004);
    box(g, 0.034 * s, 0.012, 0.01, MAT.dark, 0, y + 0.02, z - 0.03 * s);
    xcyl(g, 0.0042, 0.01, MAT.metal, 0.021 * s, y + 0.016, z + 0.012, 8);
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.033 * s, 0.03 * s), MAT.lensClear);
    win.position.set(0, sy, z - 0.026 * s);
    win.rotation.x = -0.18;
    g.add(win);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0009, 6, 6), MAT.red);
    dot.position.set(0, sy, z - 0.03 * s);
    dot.userData.reticle = true;
    g.add(dot);
    box(g, 0.012 * s, 0.003, 0.012, MAT.red, 0, y + 0.0235 * s, z - 0.018 * s);
    return { sightY: sy, rearZ: z + 0.03 * s };
  }
  if (type === 'microdot') {
    // compact enclosed micro red dot: round hood you look through, mount block, turrets
    const sy = y + 0.027;
    const r = 0.0135;
    box(g, 0.026, 0.008, 0.05, MAT.dark, 0, y + 0.004, z);
    box(g, 0.014, sy - y - 0.012, 0.03, MAT.dark, 0, y + 0.008 + (sy - y - 0.012) / 2 - 0.002, z + 0.002);
    openTube(g, r, 0.042, MAT.tubeSide, 0, sy, z, 22);
    ring(g, r, 0.0024, MAT.dark, 0, sy, z + 0.021, 24);
    ring(g, r, 0.0024, MAT.dark, 0, sy, z - 0.021, 24);
    openTube(g, r + 0.0012, 0.012, MAT.dark, 0, sy, z - 0.03, 22, r + 0.0042);
    vcyl(g, 0.004, 0.01, MAT.metal, 0, sy + r + 0.004, z + 0.003, 10);
    xcyl(g, 0.0036, 0.01, MAT.metal, r + 0.004, sy, z + 0.003, 10);
    box(g, 0.012, 0.003, 0.02, MAT.red, 0, sy + r + 0.001, z - 0.012);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(r - 0.0008, 22), MAT.lensClear);
    lens.position.set(0, sy, z - 0.012);
    g.add(lens);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0008, 6, 6), MAT.red);
    dot.position.set(0, sy, z - 0.014);
    dot.userData.reticle = true;
    g.add(dot);
    return { sightY: sy, rearZ: z + 0.024 };
  }
  if (type === 'hybrid') {
    // holographic sight with a flip-to-side magnifier behind it
    const r = buildOptic(g, 'holo', y, z - 0.03, small);
    box(g, 0.038, 0.012, 0.07, MAT.dark, 0, y + 0.006, z + 0.07);
    box(g, 0.004, 0.044, 0.07, MAT.dark, 0.0185, y + 0.028, z + 0.07);
    box(g, 0.004, 0.044, 0.07, MAT.dark, -0.0185, y + 0.028, z + 0.07);
    openTube(g, 0.0175, 0.02, MAT.tubeSide, 0, y + 0.036, z + 0.105, 18);
    ring(g, 0.0185, 0.002, MAT.metal, 0, y + 0.036, z + 0.114, 18);
    return { sightY: r.sightY, rearZ: z + 0.115 };
  }
  if (type === 'scope6') {
    const r = buildOptic(g, 'acog', y, z, small);
    cyl(g, 0.0185, 0.085, MAT.dark, 0, y + 0.042, z - 0.12, 20);
    cyl(g, 0.026, 0.035, MAT.dark, 0, y + 0.042, z - 0.17, 20);
    ring(g, 0.027, 0.002, MAT.metal, 0, y + 0.042, z - 0.188, 20);
    box(g, 0.026, 0.014, 0.034, MAT.dark, 0, y + 0.007, z - 0.12);
    return r;
  }
  if (type === 'holo') {
    const sy = y + 0.036;
    box(g, 0.04, 0.014, 0.085, MAT.dark, 0, y + 0.007, z);
    box(g, 0.036, 0.008, 0.07, MAT.metal, 0, y + 0.017, z + 0.002);
    box(g, 0.0055, 0.046, 0.05, MAT.dark, 0.0245, y + 0.04, z - 0.012);
    box(g, 0.0055, 0.046, 0.05, MAT.dark, -0.0245, y + 0.04, z - 0.012);
    box(g, 0.055, 0.008, 0.052, MAT.dark, 0, y + 0.064, z - 0.012);
    box(g, 0.05, 0.007, 0.012, MAT.dark, 0, y + 0.019, z - 0.036);
    box(g, 0.05, 0.016, 0.014, MAT.dark, 0, y + 0.03, z + 0.03);
    box(g, 0.036, 0.006, 0.01, MAT.metal, 0, y + 0.058, z - 0.039);
    xcyl(g, 0.006, 0.01, MAT.dark, 0.032, y + 0.02, z + 0.01, 8);
    const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.043, 0.04), MAT.lensClear);
    lens.position.set(0, sy, z - 0.034);
    g.add(lens);
    const ret = ring(g, 0.0065, 0.0005, MAT.red, 0, sy, z - 0.036, 28);
    ret.renderOrder = 2;
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0007, 6, 6), MAT.red);
    dot.position.set(0, sy, z - 0.036);
    dot.userData.reticle = true;
    g.add(dot);
    return { sightY: sy, rearZ: z + 0.035 };
  }
  if (type === 'acog') {
    const sy = y + 0.042;
    box(g, 0.032, 0.016, 0.07, MAT.dark, 0, y + 0.008, z);
    box(g, 0.012, 0.02, 0.05, MAT.dark, 0, y + 0.024, z);
    openTube(g, 0.0172, 0.13, MAT.tubeSide, 0, sy, z, 20);
    openTube(g, 0.0225, 0.04, MAT.tubeSide, 0, sy, z - 0.075, 20, 0.0172);
    openTube(g, 0.0205, 0.034, MAT.tubeSide, 0, sy, z + 0.076, 20, 0.0172);
    ring(g, 0.0192, 0.0024, MAT.metal, 0, sy, z - 0.026, 20);
    ring(g, 0.0192, 0.0024, MAT.metal, 0, sy, z + 0.03, 20);
    vcyl(g, 0.0058, 0.016, MAT.dark, 0, sy + 0.0205, z + 0.006, 10);
    xcyl(g, 0.0052, 0.014, MAT.dark, 0.0205, sy, z + 0.006, 10);
    box(g, 0.008, 0.006, 0.06, MAT.amber, 0, sy + 0.0225, z - 0.025);
    box(g, 0.014, 0.012, 0.09, MAT.dark, 0, sy + 0.03, z);
    const lensF = new THREE.Mesh(new THREE.CircleGeometry(0.0205, 22), MAT.lens);
    lensF.position.set(0, sy, z - 0.0955);
    lensF.rotation.y = Math.PI;
    g.add(lensF);
    // etched chevron reticle at the exact centre of the tube
    const ret = ring(g, 0.0042, 0.0004, MAT.red, 0, sy, z - 0.02, 20);
    ret.renderOrder = 2;
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0006, 6, 6), MAT.red);
    dot.position.set(0, sy, z - 0.02);
    dot.userData.reticle = true;
    g.add(dot);
    const glass = new THREE.Mesh(new THREE.CircleGeometry(0.0168, 22), MAT.lensClear);
    glass.position.set(0, sy, z - 0.03);
    g.add(glass);
    return { sightY: sy, rearZ: z + 0.093 };
  }
  // sniper scope
  const sy = y + 0.05;
  for (const dz of [-0.085, 0.07]) {
    box(g, 0.026, 0.014, 0.034, MAT.dark, 0, y + 0.007, z + dz);
    box(g, 0.022, sy - y - 0.014, 0.018, MAT.dark, 0, y + 0.014 + (sy - y - 0.014) / 2 - 0.004, z + dz);
    ring(g, 0.0245, 0.0045, MAT.dark, 0, sy, z + dz, 20);
    xcyl(g, 0.004, 0.016, MAT.metal, 0.03, y + 0.012, z + dz, 8);
  }
  openTube(g, 0.0215, 0.32, MAT.tubeSide, 0, sy, z, 20);
  openTube(g, 0.0215, 0.085, MAT.tubeSide, 0, sy, z - 0.2, 20, 0.034);
  openTube(g, 0.034, 0.06, MAT.tubeSide, 0, sy, z - 0.272, 20);
  ring(g, 0.0345, 0.003, MAT.metal, 0, sy, z - 0.3, 22);
  openTube(g, 0.027, 0.065, MAT.tubeSide, 0, sy, z + 0.18, 20, 0.0215);
  ring(g, 0.0275, 0.0022, MAT.metal, 0, sy, z + 0.215, 20);
  vcyl(g, 0.0095, 0.03, MAT.dark, 0, sy + 0.029, z, 12);
  vcyl(g, 0.0105, 0.012, MAT.metal, 0, sy + 0.048, z, 12);
  xcyl(g, 0.0095, 0.028, MAT.dark, 0.029, sy, z, 12);
  xcyl(g, 0.0105, 0.01, MAT.metal, 0.046, sy, z, 12);
  ring(g, 0.0112, 0.002, MAT.metal, 0, sy, z + 0.08, 16);
  const lensF = new THREE.Mesh(new THREE.CircleGeometry(0.0335, 22), MAT.lens);
  lensF.position.set(0, sy, z - 0.3025);
  lensF.rotation.y = Math.PI;
  g.add(lensF);
  return { sightY: sy, rearZ: z + 0.213 };
}

// ---------------------------------------------------------------- muzzle devices
// Device at barrel end z (pointing -Z). Returns the new muzzle z.
export function buildMuzzle(g, type, z, r, y, pistol = false) {
  if (type === 'suppressor') {
    const sr = Math.max(pistol ? 0.0165 : 0.0215, r * 1.8), len = pistol ? 0.14 : 0.21;
    cyl(g, sr * 0.78, 0.024, MAT.metal, 0, y, z + 0.004, 14);
    cyl(g, sr, len, MAT.blackPoly, 0, y, z - len / 2 + 0.012, 18);
    for (let i = 0; i < 4; i++) ring(g, sr * 1.006, 0.0016, MAT.metal, 0, y, z - 0.022 - i * (len - 0.04) / 3, 18);
    cyl(g, sr * 1.02, 0.014, MAT.metal, 0, y, z - len + 0.017, 18);
    const cap = new THREE.Mesh(new THREE.CircleGeometry(sr * 0.32, 14), MAT.dark);
    cap.position.set(0, y, z - len + 0.0105);
    cap.rotation.y = Math.PI;
    g.add(cap);
    return z - len + 0.005;
  }
  if (type === 'flash') {
    cyl(g, r * 1.5, 0.014, MAT.metal, 0, y, z - 0.006, 14);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      box(g, 0.0042, 0.0052, 0.05, MAT.dark, Math.cos(a) * r * 1.55, y + Math.sin(a) * r * 1.55, z - 0.037, 0, 0, a);
    }
    ring(g, r * 1.55, 0.0024, MAT.metal, 0, y, z - 0.062, 14);
    return z - 0.062;
  }
  if (type === 'comp') {
    cyl(g, r * 1.55, 0.062, MAT.dark, 0, y, z - 0.03, 14);
    for (let i = 0; i < 3; i++) box(g, r * 1.2, 0.0035, 0.007, MAT.metal, 0, y + r * 1.57, z - 0.014 - i * 0.015);
    for (let i = 0; i < 3; i++) box(g, r * 3.4, 0.0035, 0.007, MAT.metal, 0, y + r * 0.2, z - 0.014 - i * 0.015).scale.y = 0.2;
    ring(g, r * 1.56, 0.0025, MAT.metal, 0, y, z - 0.062, 14);
    return z - 0.062;
  }
  if (type === 'brake') {
    cyl(g, r * 1.6, 0.082, MAT.dark, 0, y, z - 0.04, 14);
    for (let i = 0; i < 3; i++) box(g, r * 3.5, r * 0.9, 0.0045, MAT.metal, 0, y, z - 0.018 - i * 0.02);
    ring(g, r * 1.62, 0.0028, MAT.metal, 0, y, z - 0.012, 14);
    ring(g, r * 1.62, 0.0028, MAT.metal, 0, y, z - 0.08, 14);
    return z - 0.082;
  }
  if (type === 'choke') {
    cyl(g, r * 1.2, 0.048, MAT.metal, 0, y, z - 0.024, 14, r * 1.45);
    ring(g, r * 1.45, 0.0022, MAT.dark, 0, y, z - 0.046, 14);
    return z - 0.048;
  }
  if (!pistol) {
    cyl(g, r * 1.28, 0.036, MAT.dark, 0, y, z - 0.016, 12);
    for (let i = 0; i < 3; i++) box(g, r * 2.9, r * 0.5, 0.004, MAT.metal, 0, y, z - 0.012 - i * 0.008).rotation.z = (i * Math.PI) / 3;
    return z - 0.034;
  }
  return z;
}

// ---------------------------------------------------------------- accessories
export function buildLaser(g, x, y, z) {
  box(g, 0.026, 0.026, 0.056, MAT.dark, x, y, z);
  box(g, 0.02, 0.004, 0.04, MAT.metal, x, y + 0.014, z);
  cyl(g, 0.0068, 0.012, MAT.metal, x, y, z - 0.031, 10);
  cyl(g, 0.0044, 0.003, MAT.red, x, y, z - 0.037, 10);
  xcyl(g, 0.0035, 0.01, MAT.dark, x + 0.0155, y + 0.004, z + 0.008, 8);
  const beamGeo = new THREE.BoxGeometry(0.0016, 0.0016, 4);
  beamGeo.translate(0, 0, -2);
  const beam = new THREE.Mesh(beamGeo, MAT.beam);
  beam.position.set(x, y, z - 0.038);
  beam.renderOrder = 3;
  g.add(beam);
  return beam;
}

export function buildVGrip(g, y, z) {
  box(g, 0.022, 0.008, 0.046, MAT.dark, 0, y - 0.004, z);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.0145, 0.0125, 0.088, 14), MAT.rubber);
  stem.position.set(0, y - 0.052, z);
  g.add(stem);
  for (let i = 0; i < 4; i++) ring(g, 0.0152 - i * 0.0006, 0.0013, MAT.dark, 0, y - 0.03 - i * 0.015, z, 14).rotation.x = Math.PI / 2;
  vcyl(g, 0.0125, 0.01, MAT.dark, 0, y - 0.098, z, 14);
}

export function buildAGrip(g, y, z) {
  box(g, 0.022, 0.008, 0.06, MAT.dark, 0, y - 0.004, z + 0.012);
  box(g, 0.026, 0.044, 0.07, MAT.rubber, 0, y - 0.027, z + 0.026, -0.5);
  for (let i = 0; i < 4; i++) box(g, 0.028, 0.003, 0.012, MAT.dark, 0, y - 0.019 - i * 0.004, z + 0.038 - i * 0.012, -0.5);
}

export function buildBipod(g, y, z, br) {
  box(g, 0.03, 0.018, 0.034, MAT.dark, 0, y - 0.004, z);
  for (const sx of [-1, 1]) {
    tube(g, [sx * 0.012, y - 0.014, z + 0.004], [sx * 0.03, y - 0.026, z - 0.058], 0.0042, 0.0036, MAT.metal, 8);
    tube(g, [sx * 0.03, y - 0.026, z - 0.058], [sx * 0.044, y - 0.036, z - 0.165], 0.0036, 0.0032, MAT.metal, 8);
    box(g, 0.01, 0.007, 0.018, MAT.rubber, sx * 0.0445, y - 0.0385, z - 0.17);
  }
  ring(g, 0.0042, 0.0014, MAT.metal, 0, y - 0.014, z + 0.004, 8).rotation.y = Math.PI / 2;
}

// ---------------------------------------------------------------- magazines
// Magazine group (origin at the receiver bottom). Returns { group, anim, idleVisible }.
export function buildMag(spec, magAtt, M) {
  const grp = new THREE.Group();
  const t = spec.type;
  if (t === 'shell') {
    cyl(grp, 0.0095, 0.03, MAT.shell, 0, -0.01, 0);
    cyl(grp, 0.0098, 0.008, MAT.brass, 0, -0.01, 0.018);
    return { group: grp, anim: 'insert', idleVisible: false };
  }
  if (t === 'clip') {
    box(grp, 0.012, 0.012, 0.05, MAT.brass, 0, 0.03, 0);
    for (let i = 0; i < 5; i++) cyl(grp, 0.0045, 0.05, MAT.brass, 0, 0.042, -0.02 + i * 0.01, 8).rotation.set(Math.PI / 2, 0, 0);
    return { group: grp, anim: 'insert', idleVisible: false };
  }
  if (t === 'belt') {
    const big = magAtt === 'ext' ? 1.3 : 1;
    box(grp, 0.075, 0.09 * big, 0.11, M.furn, -0.01, -0.045 * big - 0.005, 0);
    box(grp, 0.077, 0.012, 0.112, MAT.dark, -0.01, -0.004, 0);
    box(grp, 0.002, 0.05 * big, 0.07, MAT.dark, -0.0485, -0.05 * big, 0);
    for (let i = 0; i < 3; i++) box(grp, 0.077, 0.004, 0.112, MAT.metal, -0.01, -0.02 - i * 0.026 * big, 0);
    for (let i = 0; i < 6; i++) {
      box(grp, 0.012, 0.008, 0.014, MAT.brass, -0.042 + i * 0.003, 0.008 + i * 0.007, -0.02 + i * 0.004, 0, 0, 0.6);
      cyl(grp, 0.0042, 0.04, MAT.brass, -0.03 + i * 0.004, 0.012 + i * 0.003, -0.02 + i * 0.004, 8).rotation.set(0, 0, Math.PI / 2);
    }
    return { group: grp, anim: 'drop', idleVisible: true };
  }
  if (magAtt === 'drum' && t !== 'grip') {
    box(grp, spec.w || 0.03, 0.05, (spec.d || 0.06) * 0.8, MAT.dark, 0, -0.025, 0);
    const dr = cyl(grp, 0.058, 0.075, MAT.dark, 0, -0.1, 0.01, 28);
    dr.rotation.set(0, Math.PI / 2, 0);
    for (const sx of [-1, 1]) {
      const rg = ring(grp, 0.058, 0.004, MAT.metal, sx * 0.0375, -0.1, 0.01, 28);
      rg.rotation.y = Math.PI / 2;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        box(grp, 0.003, 0.006, 0.05, MAT.metal, sx * 0.0385, -0.1 + Math.sin(a) * 0.034, 0.01 + Math.cos(a) * 0.034, a);
      }
    }
    cyl(grp, 0.02, 0.082, MAT.metal, 0, -0.1, 0.01, 12).rotation.set(0, Math.PI / 2, 0);
    return { group: grp, anim: 'drop', idleVisible: true };
  }
  if (t === 'grip') {
    const len = (spec.len || 0.14) + (magAtt === 'ext' ? 0.07 : 0);
    box(grp, 0.026, len, 0.034, MAT.dark, 0, -len / 2, 0);
    for (let i = 0; i < 3; i++) box(grp, 0.027, 0.003, 0.035, MAT.metal, 0, -0.03 - i * 0.03, 0);
    box(grp, 0.032, 0.01, 0.042, MAT.dark, 0, -len, 0);
    return { group: grp, anim: 'drop', idleVisible: true };
  }
  // straight / curved box magazine, built from angled segments
  const len = (spec.len || 0.15) * (magAtt === 'ext' ? 1.35 : 1);
  const w = spec.w || 0.03, d = spec.d || 0.07, curve = spec.curve || 0;
  const n = 4, segLen = len / n;
  const body = spec.mat === 'poly' ? MAT.blackPoly : MAT.metal;
  let py = 0, pz = 0, a = 0;
  for (let i = 0; i < n; i++) {
    const dy = -Math.cos(a), dz = -Math.sin(a);
    const seg = box(grp, w, segLen + 0.002, d - i * 0.002, body, 0, py + dy * segLen / 2, pz + dz * segLen / 2, a);
    if (i < n - 1) {
      const rib = box(grp, w + 0.003, 0.0035, d * 0.96, MAT.dark, 0, py + dy * segLen, pz + dz * segLen, a);
      rib.visible = true;
    }
    seg.castShadow = false;
    py += dy * segLen; pz += dz * segLen;
    a += curve / n;
  }
  box(grp, w + 0.006, 0.011, d * 1.02, MAT.dark, 0, py - 0.005, pz, a);
  box(grp, 0.002, segLen * 1.4, d * 0.5, MAT.dark, w / 2 + 0.0004, -len * 0.3, -Math.sin(curve * 0.3) * len * 0.3, curve * 0.3);
  return { group: grp, anim: 'drop', idleVisible: true };
}

// ---------------------------------------------------------------- small detail helpers
export function triggerAssembly(g, x, y, z, mat = MAT.dark) {
  box(g, 0.004, 0.022, 0.008, mat, x, y - 0.006, z, 0.35);
  box(g, 0.005, 0.004, 0.056, mat, x, y - 0.024, z + 0.002);
  box(g, 0.005, 0.026, 0.004, mat, x, y - 0.011, z - 0.027);
  box(g, 0.005, 0.026, 0.004, mat, x, y - 0.011, z + 0.029);
}

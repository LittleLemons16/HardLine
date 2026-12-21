// Detailed low-poly soldiers. Every body part is built once per team, merged
// into a handful of meshes per material and then cloned for each bot.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GUNS, defaultBuild } from './weapondata.js';
import { buildGunModel } from './gunmodel.js';
import { box, vcyl, xcyl, ball, ring, tube, capsule, rivet, hands, colorTex, normalFrom } from './gunparts.js';

// Tileable camouflage cloth drawn straight to a canvas (no image files).
function camoTex(base, cols, seed = 7) {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  let s = seed;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  g.fillStyle = base; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 150; i++) {
    const x = rnd() * S, y = rnd() * S, rx = 9 + rnd() * 26, ry = 5 + rnd() * 12, a = rnd() * 3;
    g.fillStyle = cols[i % cols.length]; g.globalAlpha = 0.66 + rnd() * 0.28;
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { g.beginPath(); g.ellipse(x + ox, y + oy, rx, ry, a, 0, 7); g.fill(); }
  }
  g.globalAlpha = 1;
  for (let y = 0; y < S; y += 2) { g.fillStyle = y % 4 ? 'rgba(0,0,0,0.11)' : 'rgba(255,255,255,0.05)'; g.fillRect(0, y, S, 1); }
  for (let x = 0; x < S; x += 4) { g.fillStyle = 'rgba(0,0,0,0.07)'; g.fillRect(x, 0, 1, S); }
  const img = g.getImageData(0, 0, S, S), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const n = (rnd() - 0.5) * 18; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}

const TEAM_MATS = {};
function teamMats(team) {
  if (TEAM_MATS[team]) return TEAM_MATS[team];
  const ally = team === 'blue';
  // ally: bluish-olive woodland; enemy: dark urban / charcoal
  const camo = ally ? camoTex('#5a6642', ['#3d4730', '#76825a', '#6c5f43', '#8a8a68', '#2f3828'], 11) : camoTex('#34363b', ['#1f2126', '#4a4e57', '#56514a', '#181a1f', '#3f3a3d'], 23);
  const pantsMap = ally ? camoTex('#4f5a3b', ['#374029', '#687352', '#5f543c', '#77775a'], 37) : camoTex('#2e3035', ['#1c1e22', '#42464e', '#4b4741', '#15171b'], 41);
  const vestMap = ally ? camoTex('#6b5f45', ['#544a36', '#7e7053', '#463e2e', '#8a7c5e'], 53) : camoTex('#20221f', ['#171916', '#2b2e29', '#36332d', '#111310'], 59);
  const pouchMap = ally ? camoTex('#5c523b', ['#473f2d', '#6f654a', '#3a3527'], 61) : camoTex('#272925', ['#1c1e1b', '#33352f', '#3a3530'], 67);
  const helmMap = ally ? camoTex('#525b3d', ['#3b442e', '#6a7454', '#5f573f'], 71) : camoTex('#26282c', ['#16181b', '#383b41', '#302f2c'], 73);
  const clothMap = ally ? camoTex('#4b4c3c', ['#3a3b2f', '#5c5d4a', '#2e2f26'], 79) : camoTex('#17181a', ['#101113', '#212327', '#0c0d0f'], 83);
  const weaveN = normalFrom('weave', 0.95);
  const cloth = (map, rough = 0.95, ns = weaveN) => new THREE.MeshStandardMaterial({ map, roughness: rough, normalMap: ns, envMapIntensity: 0.45 });
  const solid = (color, metal, rough, key, ns = 0.9, extra = {}) => new THREE.MeshStandardMaterial({ color, metalness: metal, roughness: rough, normalMap: normalFrom(key, ns), envMapIntensity: 0.8, ...extra });
  const M = {
    uniform: cloth(camo, 0.96),
    pants: cloth(pantsMap, 0.96),
    vest: cloth(vestMap, 0.9),
    plate: cloth(pantsMap, 0.8, normalFrom('stipple', 0.7)),
    pouch: cloth(pouchMap, 0.92),
    webbing: solid(ally ? 0x4e4a3a : 0x222422, 0, 0.9, 'weave', 1.0),
    strap: solid(0x2a2b28, 0, 0.92, 'weave', 1.0),
    helmet: cloth(helmMap, 0.66),
    boot: solid(0x1b1713, 0.02, 0.68, 'leather', 1.0),
    sole: solid(0x111112, 0, 0.95, 'stipple', 0.6),
    glove: new THREE.MeshStandardMaterial({ map: colorTex('glove'), roughness: 0.84, normalMap: normalFrom('leather', 0.95), envMapIntensity: 0.55 }),
    gloveDark: solid(0x232220, 0.05, 0.74, 'leather', 0.9),
    gun: solid(0x202226, 0.62, 0.46, 'parker', 0.7, { envMapIntensity: 1.2 }),
    metal: solid(0x8a8f96, 0.9, 0.35, 'parker', 0.5, { envMapIntensity: 1.3 }),
    skin: solid(0x8f6b52, 0, 0.78, 'stipple', 0.22),
    cloth: cloth(clothMap, 0.97),
    accent: new THREE.MeshStandardMaterial({ color: ally ? 0x2a8cff : 0xc0281e, emissive: ally ? 0x0a3a80 : 0x7a0c08, emissiveIntensity: 0.7, roughness: 0.6 }),
    goggles: new THREE.MeshStandardMaterial({ color: ally ? 0x5fd0ff : 0xff6a35, emissive: ally ? 0x1090ff : 0xff3010, emissiveIntensity: 0.9, roughness: 0.12, metalness: 0.35, envMapIntensity: 1.6 }),
    lens: solid(0x0e141a, 0.9, 0.08, 'stipple', 0.12, { envMapIntensity: 1.7 }),
    rubber: solid(0x141416, 0, 0.92, 'knurl', 0.7)
  };
  TEAM_MATS[team] = M;
  return M;
}

// Bakes every visible mesh below root into one merged mesh per material.
function bake(root, shadows = true) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const byMat = new Map();
  const dead = [];
  root.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    let vis = true;
    for (let p = o; p; p = p.parent) if (!p.visible) vis = false;
    if (!vis || o.userData.skip || o.material.blending === THREE.AdditiveBlending) return;
    const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(k)) geo.deleteAttribute(k);
    geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    if (!byMat.has(o.material)) byMat.set(o.material, []);
    byMat.get(o.material).push(geo);
    dead.push(o.geometry);
  });
  const out = new THREE.Group();
  for (const [mat, list] of byMat) {
    const merged = mergeGeometries(list, false);
    list.forEach((g) => g.dispose());
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = shadows && !mat.transparent;
    out.add(mesh);
  }
  dead.forEach((g) => g.dispose());
  return out;
}

// Legs are split at the knee so the soldier can bend them while walking,
// crouching and falling. Thigh geometry runs from the hip pivot (y = 0) down to
// the knee at y = -0.435; shin geometry runs from the knee pivot (y = 0) down to
// the sole at y = -0.541 (0.435 further down from the hip). The model faces -Z.
export const LEG = { hip: 0.976, knee: 0.435, thigh: 0.435, shin: 0.541, torso: 0.956 };
const KNEE_Y = -LEG.thigh, KNEE_DROP = LEG.thigh;
function buildThigh(M, side) {
  const g = new THREE.Group();
  const s = side;
  // hip ball, tapered thigh muscle and fabric bunching
  ball(g, 0.086, M.pants, 0, -0.012, 0);
  tube(g, [0, -0.02, 0], [0, -0.4, 0.012], 0.088, 0.068, M.pants, 14, false);
  tube(g, [0, -0.12, 0.004], [0, -0.3, 0.012], 0.084, 0.077, M.pants, 12, false);
  const fold = ring(g, 0.071, 0.011, M.pants, 0, -0.385, 0.008, 14); fold.rotation.x = Math.PI / 2; fold.scale.set(1.04, 1.16, 1);
  // cargo pocket with flap and snap
  box(g, 0.03, 0.155, 0.12, M.pouch, s * 0.081, -0.255, 0.005);
  box(g, 0.034, 0.045, 0.126, M.pants, s * 0.084, -0.185, 0.005);
  ball(g, 0.0055, M.metal, s * 0.103, -0.185, -0.018);
  // right thigh: drop-leg holster; left thigh: utility pouch and tourniquet
  if (s > 0) {
    box(g, 0.036, 0.155, 0.08, M.plate, s * 0.1, -0.24, 0.03);
    box(g, 0.04, 0.052, 0.086, M.strap, s * 0.103, -0.172, 0.03);
    box(g, 0.026, 0.022, 0.055, M.gun, s * 0.108, -0.176, 0.012);
    box(g, 0.024, 0.05, 0.03, M.gun, s * 0.111, -0.148, 0.04, 0.28);
    box(g, 0.022, 0.02, 0.034, M.rubber, s * 0.111, -0.122, 0.048, 0.28);
    box(g, 0.012, 0.05, 0.032, M.strap, s * 0.122, -0.2, 0.055);
    ball(g, 0.005, M.metal, s * 0.121, -0.222, 0.072);
    for (const y of [-0.185, -0.3]) { const r = ring(g, 0.09 + y * 0.02, 0.008, M.strap, 0, y, 0.006, 16); r.rotation.x = Math.PI / 2; r.scale.set(1.04, 1.17, 1); }
  } else {
    box(g, 0.03, 0.105, 0.09, M.pouch, s * 0.083, -0.285, 0.005);
    box(g, 0.034, 0.03, 0.094, M.strap, s * 0.086, -0.24, 0.005);
    ball(g, 0.005, M.metal, s * 0.1, -0.24, -0.014);
    box(g, 0.03, 0.07, 0.06, M.strap, s * 0.085, -0.165, -0.01);
    box(g, 0.022, 0.035, 0.012, M.metal, s * 0.086, -0.165, -0.044);
  }
  // knee joint, knee pad with a rubber cap, strap and rivets
  ball(g, 0.067, M.pants, 0, KNEE_Y, 0.01);
  box(g, 0.12, 0.125, 0.05, M.pouch, 0, -0.44, -0.058, -0.1);
  box(g, 0.084, 0.088, 0.03, M.plate, 0, -0.44, -0.084, -0.1);
  box(g, 0.062, 0.064, 0.018, M.rubber, 0, -0.44, -0.098, -0.1);
  box(g, 0.05, 0.012, 0.02, M.rubber, 0, -0.397, -0.075, -0.1);
  { const r = ring(g, 0.068, 0.008, M.strap, 0, -0.398, 0.004, 16); r.rotation.x = Math.PI / 2; r.scale.set(1, 1.12, 1); }
  for (const sx of [-1, 1]) rivet(g, 0.0065, M.gun, sx * 0.045, -0.405, -0.083, 'z', 0.008);
  return g;
}

function buildShin(M, side) {
  const g = new THREE.Group();
  const o = KNEE_DROP;   // leg heights are measured from the hip; shift them to the knee pivot
  // knee strap, calf muscle, shin ridge and ankle
  { const r = ring(g, 0.068, 0.008, M.strap, 0, -0.485 + o, 0.004, 16); r.rotation.x = Math.PI / 2; r.scale.set(1, 1.12, 1); }
  tube(g, [0, -0.45 + o, 0.01], [0, -0.74 + o, -0.004], 0.066, 0.05, M.pants, 14, false);
  capsule(g, [0, -0.5 + o, -0.036], [0, -0.72 + o, -0.03], 0.034, M.pants, 10);
  ball(g, 0.05, M.pants, 0, -0.74 + o, -0.004);
  // trousers bloused over the boot with a drawstring hem
  vcyl(g, 0.058, 0.075, M.pants, 0, -0.785 + o, -0.004, 14);
  ring(g, 0.058, 0.009, M.pants, 0, -0.824 + o, -0.004, 14);
  ring(g, 0.056, 0.005, M.strap, 0, -0.812 + o, -0.004, 14);
  // combat boot: shaft, ankle, foot, toe cap, heel, rand, laces, sole
  tube(g, [0, -0.81 + o, -0.004], [0, -0.905 + o, -0.008], 0.052, 0.055, M.boot, 12, false);
  ball(g, 0.056, M.boot, 0, -0.912 + o, -0.02);
  capsule(g, [0, -0.922 + o, -0.03], [0, -0.922 + o, -0.115], 0.05, M.boot, 10);
  const toe = ball(g, 0.052, M.boot, 0, -0.92 + o, -0.152); toe.scale.set(0.96, 0.8, 1);
  box(g, 0.108, 0.062, 0.05, M.sole, 0, -0.931 + o, 0.05);
  box(g, 0.116, 0.036, 0.26, M.sole, 0, -0.956 + o, -0.05);
  box(g, 0.12, 0.022, 0.292, M.rubber, 0, -0.965 + o, -0.052);
  for (let i = 0; i < 5; i++) box(g, 0.126, 0.014, 0.014, M.rubber, 0, -0.96 + o, -0.165 + i * 0.055);
  box(g, 0.11, 0.02, 0.06, M.rubber, 0, -0.906 + o, -0.168);
  for (const sx of [-1, 1]) box(g, 0.012, 0.05, 0.2, M.rubber, sx * 0.056, -0.935 + o, -0.055);
  for (let i = 0; i < 4; i++) {
    const ly = -0.877 + o + i * 0.006, lz = -0.132 + i * 0.026;
    box(g, 0.06 - i * 0.003, 0.007, 0.012, M.strap, 0, ly, lz, 0.35 + i * 0.12);
    for (const sx of [-1, 1]) ball(g, 0.0042, M.metal, sx * (0.03 - i * 0.001), ly + 0.001, lz);
  }
  box(g, 0.05, 0.088, 0.016, M.boot, 0, -0.858 + o, -0.086, 0.22);
  return g;
}

// Torso geometry spans y = 0 (hips) to y = 0.82 (head pivot).
function buildTorso(M) {
  const g = new THREE.Group();
  // pelvis, belt with toothed buckle, belt loops
  box(g, 0.345, 0.2, 0.225, M.pants, 0, 0.085, 0);
  const hips = ball(g, 0.11, M.pants, 0, 0.13, 0); hips.scale.set(1.56, 0.92, 0.98);
  box(g, 0.37, 0.055, 0.245, M.strap, 0, 0.185, 0);
  box(g, 0.07, 0.045, 0.02, M.metal, 0, 0.185, -0.126);
  for (let i = 0; i < 4; i++) box(g, 0.006, 0.03, 0.01, M.strap, -0.024 + i * 0.016, 0.185, -0.137);
  for (const sx of [-1, 1]) for (const z of [-0.07, 0.07]) box(g, 0.014, 0.075, 0.03, M.pants, sx * 0.135, 0.19, z);
  // abdomen and chest
  const ab = tube(g, [0, 0.19, 0], [0, 0.43, 0.004], 0.168, 0.186, M.uniform, 16, false); ab.scale.set(1.06, 1, 0.72);
  box(g, 0.43, 0.3, 0.245, M.uniform, 0, 0.57, 0.0);
  ball(g, 0.085, M.uniform, 0.263, 0.56, 0.012);
  ball(g, 0.085, M.uniform, -0.263, 0.56, 0.012);
  box(g, 0.46, 0.1, 0.22, M.uniform, 0, 0.69, 0.004);
  // groin protector hanging from the belt
  box(g, 0.175, 0.125, 0.03, M.vest, 0, 0.105, -0.112);
  box(g, 0.115, 0.085, 0.022, M.plate, 0, 0.108, -0.128);
  for (const sx of [-1, 1]) ball(g, 0.006, M.metal, sx * 0.07, 0.15, -0.128);
  // collar and neck gaiter with soft folds
  vcyl(g, 0.078, 0.07, M.uniform, 0, 0.755, 0.0, 14);
  vcyl(g, 0.06, 0.1, M.cloth, 0, 0.79, -0.004, 14);
  for (const y of [0.755, 0.778, 0.8]) { const r = ring(g, 0.061 - (y - 0.755) * 0.08, 0.007, M.cloth, 0, y, -0.004, 14); r.rotation.x = Math.PI / 2; r.scale.set(1, 1.08, 1); }
  // plate carrier: cummerbund, front and back plate bags with MOLLE webbing
  box(g, 0.415, 0.17, 0.265, M.vest, 0, 0.42, 0.0);
  for (let i = 0; i < 3; i++) { box(g, 0.42, 0.012, 0.012, M.webbing, 0, 0.365 + i * 0.05, -0.135); box(g, 0.42, 0.012, 0.012, M.webbing, 0, 0.365 + i * 0.05, 0.135); }
  box(g, 0.305, 0.35, 0.05, M.vest, 0, 0.555, -0.142);
  box(g, 0.28, 0.3, 0.022, M.plate, 0, 0.56, -0.158);
  for (let i = 0; i < 4; i++) box(g, 0.27, 0.016, 0.007, M.webbing, 0, 0.63 + i * 0.03, -0.171);
  for (const sx of [-1, 1]) {
    box(g, 0.022, 0.3, 0.02, M.vest, sx * 0.066, 0.56, -0.166);
    box(g, 0.075, 0.17, 0.04, M.vest, sx * 0.208, 0.5, -0.055, 0, sx * 0.55, 0);
    box(g, 0.05, 0.11, 0.03, M.pouch, sx * 0.19, 0.455, -0.132, 0, sx * 0.45, 0);
  }
  box(g, 0.305, 0.35, 0.05, M.vest, 0, 0.555, 0.142);
  box(g, 0.28, 0.3, 0.022, M.plate, 0, 0.56, 0.158);
  // shoulder straps, pads and side-release buckles
  for (const sx of [-1, 1]) {
    box(g, 0.08, 0.032, 0.21, M.vest, sx * 0.115, 0.738, 0.004);
    box(g, 0.084, 0.065, 0.075, M.vest, sx * 0.115, 0.712, -0.118, 0.32);
    box(g, 0.084, 0.022, 0.07, M.strap, sx * 0.115, 0.697, -0.146, 0.32);
    box(g, 0.06, 0.034, 0.03, M.plate, sx * 0.115, 0.75, -0.07);
    box(g, 0.086, 0.03, 0.14, M.uniform, sx * 0.115, 0.72, 0.05);
  }
  // three magazine pouches with flaps, bungee retention and magazine tops
  for (const x of [-0.102, 0, 0.102]) {
    box(g, 0.088, 0.14, 0.046, M.pouch, x, 0.392, -0.176);
    box(g, 0.092, 0.042, 0.052, M.vest, x, 0.455, -0.178, 0.1);
    box(g, 0.094, 0.018, 0.056, M.webbing, x, 0.431, -0.178);
    box(g, 0.06, 0.026, 0.03, M.gun, x, 0.471, -0.17);
    box(g, 0.014, 0.034, 0.012, M.plate, x, 0.445, -0.206);
    for (const sx of [-1, 1]) tube(g, [x + sx * 0.034, 0.44, -0.201], [x + sx * 0.03, 0.36, -0.201], 0.0035, 0.0035, M.strap, 6, false);
  }
  // admin pouch, zipper, team patch and IR tab
  box(g, 0.17, 0.072, 0.026, M.pouch, 0.04, 0.505, -0.182);
  box(g, 0.172, 0.012, 0.03, M.strap, 0.04, 0.535, -0.183);
  box(g, 0.158, 0.005, 0.006, M.gun, 0.04, 0.496, -0.197);
  box(g, 0.046, 0.03, 0.006, M.accent, 0.088, 0.508, -0.197);
  // radio on the left chest with speaker grille, knobs, antenna and PTT
  box(g, 0.056, 0.125, 0.04, M.gun, -0.168, 0.63, -0.172, 0, 0.2);
  box(g, 0.042, 0.06, 0.008, M.plate, -0.172, 0.642, -0.194, 0, 0.2);
  for (let i = 0; i < 4; i++) box(g, 0.038, 0.004, 0.006, M.strap, -0.173, 0.622 + i * 0.008, -0.198, 0, 0.2);
  vcyl(g, 0.009, 0.014, M.strap, -0.186, 0.702, -0.166, 8);
  vcyl(g, 0.0045, 0.23, M.rubber, -0.192, 0.815, -0.166, 6);
  ball(g, 0.007, M.rubber, -0.192, 0.932, -0.166);
  box(g, 0.032, 0.062, 0.024, M.gun, -0.115, 0.705, -0.142, 0.32);
  tube(g, [-0.16, 0.69, -0.185], [-0.125, 0.715, -0.17], 0.004, 0.004, M.rubber, 6, false);
  // hydration pack: main bag, bladder bulge, compression straps, MOLLE, hose
  box(g, 0.3, 0.36, 0.14, M.pouch, 0, 0.53, 0.235);
  const bladder = ball(g, 0.13, M.pouch, 0, 0.5, 0.3); bladder.scale.set(1.08, 1.16, 0.46);
  box(g, 0.27, 0.06, 0.13, M.vest, 0, 0.7, 0.23);
  box(g, 0.2, 0.035, 0.045, M.strap, 0, 0.762, 0.222);
  box(g, 0.05, 0.04, 0.04, M.rubber, 0, 0.77, 0.252);
  for (const sx of [-1, 1]) {
    box(g, 0.028, 0.37, 0.15, M.strap, sx * 0.128, 0.53, 0.235);
    box(g, 0.036, 0.032, 0.06, M.plate, sx * 0.148, 0.585, 0.235);
    box(g, 0.036, 0.032, 0.06, M.plate, sx * 0.148, 0.455, 0.235);
  }
  for (let i = 0; i < 4; i++) box(g, 0.21, 0.014, 0.008, M.webbing, 0, 0.44 + i * 0.05, 0.305);
  box(g, 0.17, 0.1, 0.045, M.vest, 0, 0.41, 0.325);
  box(g, 0.172, 0.02, 0.05, M.strap, 0, 0.445, 0.326);
  box(g, 0.01, 0.32, 0.01, M.gun, 0.058, 0.555, 0.308);
  tube(g, [0.1, 0.725, 0.258], [0.142, 0.79, 0.1], 0.0075, 0.0075, M.rubber, 7, false);
  tube(g, [0.142, 0.79, 0.1], [0.108, 0.762, -0.06], 0.0075, 0.0075, M.rubber, 7, false);
  tube(g, [0.108, 0.762, -0.06], [0.13, 0.67, -0.145], 0.0075, 0.0075, M.rubber, 7, false);
  ball(g, 0.012, M.plate, 0.13, 0.66, -0.15);
  // frag grenades on the right hip, smoke grenade on the left
  for (let i = 0; i < 2; i++) {
    const gx = 0.135 + i * 0.046;
    vcyl(g, 0.024, 0.07, M.plate, gx, 0.235, 0.186, 10);
    const cap = ball(g, 0.024, M.plate, gx, 0.27, 0.186); cap.scale.set(1, 0.7, 1);
    vcyl(g, 0.012, 0.02, M.metal, gx, 0.292, 0.186, 8);
    box(g, 0.008, 0.052, 0.012, M.metal, gx + 0.018, 0.275, 0.186, 0, 0, 0.15);
    ring(g, 0.008, 0.0018, M.metal, gx - 0.014, 0.302, 0.186, 10);
    box(g, 0.03, 0.014, 0.05, M.strap, gx, 0.24, 0.186);
  }
  vcyl(g, 0.023, 0.088, M.pouch, -0.135, 0.232, 0.182, 10);
  vcyl(g, 0.01, 0.022, M.plate, -0.135, 0.287, 0.182, 8);
  box(g, 0.008, 0.046, 0.012, M.metal, -0.152, 0.272, 0.182, 0, 0, -0.15);
  ring(g, 0.008, 0.0018, M.metal, -0.12, 0.3, 0.182, 10);
  // dump pouch, carabiner and tourniquet on the belt
  box(g, 0.2, 0.11, 0.07, M.pouch, 0, 0.2, 0.185);
  box(g, 0.205, 0.03, 0.075, M.vest, 0, 0.252, 0.185);
  ring(g, 0.014, 0.004, M.metal, -0.17, 0.155, 0.095, 10).rotation.y = Math.PI / 2;
  box(g, 0.02, 0.1, 0.03, M.rubber, -0.186, 0.14, -0.03, 0.1);
  return g;
}

// Head geometry is built around the head pivot (neck top at y = -0.08).
function buildHead(M) {
  const g = new THREE.Group();
  // skull in a balaclava with an eye opening, nose and mask
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.104, 18, 14), M.cloth);
  skull.scale.set(0.9, 1.08, 1.0); skull.position.set(0, 0.045, 0.004); g.add(skull);
  const jaw = ball(g, 0.086, M.cloth, 0, -0.05, 0.0); jaw.scale.set(1.02, 0.95, 1.06);
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), M.skin);
  face.scale.set(0.82, 0.42, 0.98); face.position.set(0, 0.036, -0.012); g.add(face);
  const nose = ball(g, 0.02, M.skin, 0, 0.018, -0.103); nose.scale.set(0.85, 1.15, 0.9);
  box(g, 0.085, 0.055, 0.022, M.cloth, 0, -0.024, -0.088, 0.15);
  box(g, 0.07, 0.06, 0.03, M.cloth, 0, -0.075, -0.058, 0.3);
  // goggles: rubber frame, tinted lens, dark iris band, strap and side clips
  box(g, 0.185, 0.066, 0.03, M.rubber, 0, 0.05, -0.101);
  box(g, 0.168, 0.046, 0.016, M.goggles, 0, 0.05, -0.118);
  box(g, 0.094, 0.014, 0.007, M.lens, 0, 0.056, -0.127);
  for (const sx of [-1, 1]) {
    box(g, 0.022, 0.052, 0.036, M.rubber, sx * 0.097, 0.05, -0.09, 0, sx * 0.45);
    box(g, 0.014, 0.052, 0.052, M.rubber, sx * 0.104, 0.05, -0.028, 0, sx * 0.25);
  }
  const gstrap = ring(g, 0.1, 0.008, M.strap, 0, 0.05, 0.006, 18); gstrap.rotation.x = Math.PI / 2; gstrap.scale.set(1, 1.1, 1);
  // FAST helmet: high-cut dome, rim, retention band, side rails, NVG shroud, counterweight
  const helm = new THREE.Mesh(new THREE.SphereGeometry(0.136, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), M.helmet);
  helm.scale.set(1.0, 0.86, 1.08); helm.position.set(0, 0.062, 0.014); g.add(helm);
  const rim = ring(g, 0.134, 0.012, M.helmet, 0, 0.068, 0.014, 24); rim.rotation.x = Math.PI / 2; rim.scale.set(1, 1.08, 1);
  const band = ring(g, 0.129, 0.007, M.strap, 0, 0.106, 0.014, 24); band.rotation.x = Math.PI / 2; band.scale.set(1, 1.08, 1);
  for (const sx of [-1, 1]) {
    box(g, 0.018, 0.032, 0.115, M.gun, sx * 0.124, 0.108, 0.022);
    for (let i = 0; i < 4; i++) box(g, 0.021, 0.012, 0.016, M.strap, sx * 0.125, 0.108, -0.018 + i * 0.028);
    rivet(g, 0.0042, M.metal, sx * 0.126, 0.134, 0.07, 'x', 0.007);
    box(g, 0.006, 0.045, 0.05, M.accent, sx * 0.122, 0.09, 0.088, 0, sx * -0.35, 0);
    box(g, 0.008, 0.012, 0.05, M.strap, sx * 0.123, 0.15, 0.022);
  }
  box(g, 0.054, 0.05, 0.028, M.gun, 0, 0.146, -0.098, -0.52);
  box(g, 0.032, 0.02, 0.014, M.metal, 0, 0.158, -0.118, -0.52);
  for (const sx of [-1, 1]) rivet(g, 0.0032, M.metal, sx * 0.019, 0.136, -0.11, 'z', 0.006);
  box(g, 0.1, 0.008, 0.075, M.strap, 0, 0.177, 0.022);
  box(g, 0.108, 0.062, 0.036, M.pouch, 0, 0.115, 0.156);
  box(g, 0.112, 0.016, 0.04, M.vest, 0, 0.143, 0.156);
  ball(g, 0.005, M.metal, 0, 0.136, 0.176);
  // bungee cords over the helmet
  for (const sx of [-1, 1]) {
    tube(g, [sx * 0.124, 0.122, -0.02], [sx * 0.07, 0.17, 0.03], 0.0035, 0.0035, M.strap, 6, false);
    tube(g, [sx * 0.124, 0.122, 0.06], [sx * 0.06, 0.172, 0.05], 0.0035, 0.0035, M.strap, 6, false);
  }
  // headset: ear cups, pads, neckband, boom microphone and cable
  for (const sx of [-1, 1]) {
    xcyl(g, 0.036, 0.032, M.gun, sx * 0.112, 0.012, 0.014, 14);
    xcyl(g, 0.038, 0.012, M.rubber, sx * 0.097, 0.012, 0.014, 14);
    xcyl(g, 0.02, 0.012, M.plate, sx * 0.13, 0.012, 0.014, 10);
    box(g, 0.012, 0.06, 0.014, M.strap, sx * 0.108, 0.05, 0.014);
  }
  tube(g, [0.112, 0.0, 0.04], [0.09, -0.02, 0.092], 0.007, 0.007, M.gun, 7, false);
  tube(g, [0.09, -0.02, 0.092], [0, -0.024, 0.112], 0.007, 0.007, M.gun, 7, false);
  tube(g, [-0.09, -0.02, 0.092], [-0.112, 0.0, 0.04], 0.007, 0.007, M.gun, 7, false);
  tube(g, [-0.112, 0.0, -0.022], [-0.09, -0.052, -0.086], 0.0045, 0.0045, M.gun, 7, false);
  tube(g, [-0.09, -0.052, -0.086], [-0.032, -0.058, -0.11], 0.0045, 0.0045, M.gun, 7, false);
  ball(g, 0.011, M.rubber, -0.028, -0.058, -0.112);
  tube(g, [0.122, 0.0, 0.03], [0.118, -0.06, 0.06], 0.0035, 0.0035, M.rubber, 6, false);
  // chin strap
  for (const sx of [-1, 1]) {
    tube(g, [sx * 0.102, 0.06, -0.012], [sx * 0.064, -0.088, -0.03], 0.006, 0.006, M.strap, 6, false);
  }
  const chin = ball(g, 0.02, M.strap, 0, -0.098, -0.022); chin.scale.set(1.3, 0.55, 1.1);
  return g;
}

const partCache = {};
export function getSoldierParts(team) {
  if (partCache[team]) return partCache[team];
  const M = teamMats(team);
  const parts = {
    thighL: bake(buildThigh(M, -1)),
    thighR: bake(buildThigh(M, 1)),
    shinL: bake(buildShin(M, -1)),
    shinR: bake(buildShin(M, 1)),
    torso: bake(buildTorso(M)),
    head: bake(buildHead(M))
  };
  partCache[team] = parts;
  return parts;
}

const armCache = new Map();
// Arms, hands and a real gun model baked together in arms-group space.
export function getArmsAndGun(team, gunId) {
  const key = team + ':' + gunId;
  if (armCache.has(key)) return armCache.get(key);
  const M = teamMats(team);
  const gun = GUNS[gunId] || GUNS.m4;
  const model = buildGunModel(gun, defaultBuild(gun.id), { arms: false, low: true });
  const root = new THREE.Group();
  const holder = new THREE.Group();
  root.add(holder);
  holder.add(model.group);
  model.group.updateMatrixWorld(true);
  const bb = new THREE.Box3();
  model.group.traverse((o) => { if (o.isMesh && o.visible) bb.expandByObject(o); });
  const pistol = gun.cat === 'pistol';
  const G = new THREE.Vector3(pistol ? 0.06 : 0.1, pistol ? -0.14 : -0.1, pistol ? -0.34 : 0.04 - bb.max.z);
  holder.position.copy(G);
  hands(model.group, model.rightGrip, model.leftGrip, { sleeve: M.uniform, glove: M.glove, accent: M.gloveDark, sleeveDark: M.pouch, noArm: true });
  holder.updateMatrixWorld(true);
  const toRoot = (p) => new THREE.Vector3(...p).add(G);
  const rh = toRoot(model.rightGrip).add(new THREE.Vector3(0.02, 0.0, 0.03));
  const lh = toRoot(model.leftGrip).add(new THREE.Vector3(-0.03, -0.03, 0.04));
  const sR = [0.26, 0.0, 0.02], sL = [-0.26, 0.0, 0.02];
  const eR = [(sR[0] + rh.x) / 2 + 0.09, (sR[1] + rh.y) / 2 - 0.14, (sR[2] + rh.z) / 2 + 0.1];
  const eL = [(sL[0] + lh.x) / 2 - 0.06, (sL[1] + lh.y) / 2 - 0.15, (sL[2] + lh.z) / 2 + 0.08];
  const addArm = (s, e, h, side) => {
    // shoulder ball, upper arm, elbow, forearm and bloused cuff
    ball(root, 0.08, M.uniform, s[0] - side * 0.012, s[1] + 0.006, s[2] + 0.004);
    tube(root, s, e, 0.066, 0.055, M.uniform, 12, false);
    ball(root, 0.056, M.uniform, e[0], e[1], e[2]);
    tube(root, e, h, 0.055, 0.045, M.uniform, 12, false);
    const back = [h[0] - e[0], h[1] - e[1], h[2] - e[2]];
    const bl = Math.hypot(back[0], back[1], back[2]) || 1;
    const cuff = [e[0] + back[0] * (1 - 0.085 / bl), e[1] + back[1] * (1 - 0.085 / bl), e[2] + back[2] * (1 - 0.085 / bl)];
    capsule(root, cuff, [cuff[0] + back[0] * 0.035 / bl, cuff[1] + back[1] * 0.035 / bl, cuff[2] + back[2] * 0.035 / bl], 0.049, M.uniform, 9);
    // elbow pad on the back of the elbow
    box(root, 0.08, 0.085, 0.042, M.pouch, e[0] + side * 0.02, e[1] + 0.012, e[2] + 0.045, -0.5, side * 0.4, side * 0.22);
    box(root, 0.05, 0.055, 0.03, M.plate, e[0] + side * 0.026, e[1] + 0.017, e[2] + 0.062, -0.5, side * 0.4, side * 0.22);
    // shoulder pocket with flap and team patch
    const px = s[0] + side * 0.05, py = s[1] - 0.06, pz = s[2] + 0.004;
    box(root, 0.03, 0.085, 0.092, M.uniform, px, py, pz, 0, 0, side * 0.12);
    box(root, 0.032, 0.026, 0.096, M.pants, px + side * 0.002, py + 0.034, pz, 0, 0, side * 0.12);
    box(root, 0.006, 0.05, 0.05, M.accent, px + side * 0.014, py - 0.008, pz - 0.004, 0, 0, side * 0.12);
    // Velcro cuff tab at the wrist
    const wx = h[0] - back[0] * 0.06, wy = h[1] - back[1] * 0.06, wz = h[2] - back[2] * 0.06;
    box(root, 0.03, 0.026, 0.03, M.strap, wx + side * 0.036, wy + 0.01, wz);
  };
  addArm(sR, eR, [rh.x, rh.y, rh.z], 1);
  addArm(sL, eL, [lh.x, lh.y, lh.z], -1);
  const baked = bake(root);
  baked.userData.muzzle = model.muzzle.position.clone().add(G);
  baked.userData.flashSize = model.flashSize;
  armCache.set(key, baked);
  return baked;
}

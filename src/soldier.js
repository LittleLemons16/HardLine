// Detailed low-poly soldier bodies. Every body part is built once per team,
// merged into a handful of meshes per material and then cloned for each bot.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GUNS, defaultBuild } from './weapondata.js';
import { buildGunModel } from './gunmodel.js';
import { box, cyl, vcyl, xcyl, ball, tube, hands, std, tex } from './gunparts.js';

function bump(color, metalness, roughness, key, scale, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, metalness, roughness, bumpMap: tex(key), bumpScale: scale, ...extra });
}

const TEAM_MATS = {};
function teamMats(team) {
  if (TEAM_MATS[team]) return TEAM_MATS[team];
  const ally = team === 'blue';
  const m = {
    uniform: bump(ally ? 0x59663f : 0x34353a, 0, 0.95, 'weave', 0.28),
    pants: bump(ally ? 0x4b5239 : 0x3b3a34, 0, 0.97, 'weave', 0.28),
    vest: bump(ally ? 0x706348 : 0x1f211e, 0, 0.88, 'weave', 0.3),
    plate: bump(ally ? 0x3f4331 : 0x15171a, 0.2, 0.6, 'stipple', 0.8),
    pouch: bump(ally ? 0x5b5039 : 0x2a2c28, 0, 0.9, 'weave', 0.25),
    skin: std(0x8a6a52, 0, 0.8),
    cloth: bump(ally ? 0xb0a27a : 0x151515, 0, 0.95, 'weave', 0.25),
    helmet: bump(ally ? 0x4d5538 : 0x24262a, 0.2, 0.55, 'stipple', 0.7),
    boot: bump(0x1a1713, 0, 0.7, 'leather', 0.8),
    glove: bump(0x1d1c1a, 0, 0.82, 'leather', 0.8),
    gun: std(0x1a1a1a, 0.6, 0.45),
    accent: new THREE.MeshStandardMaterial({ color: ally ? 0x2a8cff : 0xc0281e, emissive: ally ? 0x08306a : 0x6a0805, roughness: 0.6 }),
    goggles: new THREE.MeshStandardMaterial({ color: ally ? 0x5fd0ff : 0xff3a2a, emissive: ally ? 0x1090ff : 0xff2010, emissiveIntensity: 1.2, roughness: 0.2 }),
    lens: std(0x10161c, 0.9, 0.12)
  };
  TEAM_MATS[team] = m;
  return m;
}

// Bakes every visible mesh below root into one merged mesh per material.
function bake(root, shadows = true) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const byMat = new Map();
  const dead = [];
  root.traverse((o) => {
    if (!o.isMesh) return;
    let vis = true;
    for (let p = o; p; p = p.parent) if (!p.visible) vis = false;
    if (!vis || o.material.blending === THREE.AdditiveBlending) return;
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

function buildLeg(M, side) {
  const g = new THREE.Group();
  const s = side;
  tube(g, [0, 0, 0], [0, -0.44, 0.01], 0.086, 0.068, M.pants, 10, false);
  ball(g, 0.086, M.pants, 0, 0, 0);
  tube(g, [0, -0.44, 0.01], [0, -0.8, -0.005], 0.068, 0.052, M.pants, 10, false);
  ball(g, 0.068, M.pants, 0, -0.44, 0.01);
  box(g, 0.13, 0.13, 0.07, M.plate, 0, -0.44, -0.07);
  box(g, 0.05, 0.16, 0.14, M.pouch, s * 0.085, -0.22, 0.0);
  box(g, 0.054, 0.02, 0.15, M.uniform, s * 0.085, -0.14, 0.0);
  box(g, 0.035, 0.2, 0.09, M.gun, s * 0.108, -0.24, 0.0);
  box(g, 0.14, 0.02, 0.075, M.plate, 0, -0.44, -0.082);
  for (let i = 0; i < 3; i++) box(g, 0.125, 0.008, 0.06, M.uniform, 0, -0.62 - i * 0.04, -0.005);
  tube(g, [0, -0.78, 0], [0, -0.9, -0.01], 0.058, 0.062, M.boot, 10, false);
  box(g, 0.125, 0.07, 0.27, M.boot, 0, -0.93, -0.05);
  box(g, 0.13, 0.025, 0.285, M.gun, 0, -0.965, -0.05);
  box(g, 0.11, 0.05, 0.1, M.boot, 0, -0.9, -0.13);
  return g;
}

function buildTorso(M) {
  const g = new THREE.Group();
  box(g, 0.38, 0.22, 0.23, M.pants, 0, 0.09, 0);
  box(g, 0.4, 0.05, 0.25, M.pouch, 0, 0.19, 0);
  box(g, 0.07, 0.1, 0.05, M.pouch, 0.1, 0.17, -0.14);
  box(g, 0.07, 0.1, 0.05, M.pouch, 0.17, 0.17, -0.1);
  box(g, 0.05, 0.14, 0.07, M.gun, -0.2, 0.08, -0.02);
  box(g, 0.44, 0.24, 0.26, M.uniform, 0, 0.36, 0);
  box(g, 0.47, 0.34, 0.275, M.uniform, 0, 0.58, 0);
  // plate carrier
  box(g, 0.45, 0.36, 0.29, M.vest, 0, 0.55, 0);
  box(g, 0.3, 0.3, 0.05, M.plate, 0, 0.55, -0.152);
  box(g, 0.3, 0.3, 0.05, M.plate, 0, 0.55, 0.152);
  for (const x of [-0.115, 0, 0.115]) {
    box(g, 0.1, 0.13, 0.06, M.pouch, x, 0.4, -0.16);
    box(g, 0.1, 0.02, 0.065, M.vest, x, 0.465, -0.162);
  }
  box(g, 0.2, 0.05, 0.03, M.accent, 0, 0.7, -0.158);
  box(g, 0.11, 0.045, 0.3, M.vest, 0.14, 0.72, 0);
  box(g, 0.11, 0.045, 0.3, M.vest, -0.14, 0.72, 0);
  box(g, 0.05, 0.1, 0.07, M.gun, -0.2, 0.67, -0.15);
  for (const sx of [-1, 1]) {
    ball(g, 0.07, M.uniform, sx * 0.265, 0.66, 0);
    box(g, 0.055, 0.13, 0.13, M.vest, sx * 0.275, 0.66, 0);
  }
  // radio, grenades, dump pouch, shoulder patches
  box(g, 0.06, 0.13, 0.05, M.gun, 0.16, 0.6, 0.18);
  cyl(g, 0.005, 0.26, M.gun, 0.17, 0.78, 0.19, 6);
  for (const sx of [-1, 1]) {
    cyl(g, 0.026, 0.07, M.plate, sx * 0.07, 0.36, -0.17, 10);
    box(g, 0.002, 0.04, 0.07, M.accent, sx * 0.283, 0.7, 0);
  }
  box(g, 0.2, 0.12, 0.08, M.pouch, 0, 0.2, 0.17);
  box(g, 0.04, 0.2, 0.012, M.pouch, 0.1, 0.5, -0.16);
  box(g, 0.04, 0.2, 0.012, M.pouch, -0.1, 0.5, -0.16);
  // pack
  box(g, 0.34, 0.38, 0.14, M.pouch, 0, 0.52, 0.215);
  box(g, 0.3, 0.2, 0.06, M.vest, 0, 0.48, 0.3);
  cyl(g, 0.055, 0.34, M.uniform, 0, 0.74, 0.215, 10).rotation.y = Math.PI / 2;
  vcyl(g, 0.054, 0.07, M.skin, 0, 0.77, -0.005, 10);
  return g;
}

function buildHead(M, team) {
  const g = new THREE.Group();
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.105, 16, 12), M.skin);
  skull.scale.set(0.92, 1.08, 1.0);
  skull.position.set(0, 0.04, 0);
  g.add(skull);
  box(g, 0.025, 0.03, 0.03, M.skin, 0, 0.03, -0.1);
  const mask = new THREE.Mesh(new THREE.CylinderGeometry(0.096, 0.083, 0.1, 14), M.cloth);
  mask.position.set(0, -0.045, -0.005);
  g.add(mask);
  box(g, 0.16, 0.07, 0.07, M.cloth, 0, -0.04, -0.07);
  const helm = new THREE.Mesh(new THREE.SphereGeometry(0.135, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), M.helmet);
  helm.scale.set(1, 0.92, 1.1);
  helm.position.set(0, 0.06, 0.012);
  g.add(helm);
  const brim = new THREE.Mesh(new THREE.TorusGeometry(0.133, 0.011, 6, 22), M.helmet);
  brim.rotation.x = Math.PI / 2;
  brim.scale.set(1, 1.1, 1);
  brim.position.set(0, 0.062, 0.012);
  g.add(brim);
  box(g, 0.05, 0.05, 0.035, M.gun, 0, 0.12, -0.14);
  for (const sx of [-1, 1]) { box(g, 0.14, 0.012, 0.012, M.gun, 0, 0, 0).position.set(sx * 0.075, -0.03, -0.045); box(g, 0.01, 0.1, 0.012, M.gun, sx * 0.095, -0.0, -0.06); }
  box(g, 0.09, 0.012, 0.02, M.gun, 0, -0.092, -0.05);
  for (const sx of [-1, 1]) xcyl(g, 0.034, 0.025, M.gun, sx * 0.13, 0.02, 0.0, 10);
  box(g, 0.012, 0.09, 0.012, M.gun, 0.12, 0.08, 0.0);
  box(g, 0.012, 0.09, 0.012, M.gun, -0.12, 0.08, 0.0);
  box(g, 0.22, 0.06, 0.03, M.gun, 0, 0.055, 0.14);
  box(g, 0.19, 0.05, 0.05, M.goggles, 0, 0.035, -0.112);
  box(g, 0.2, 0.012, 0.055, M.gun, 0, 0.065, -0.11);
  box(g, 0.21, 0.012, 0.055, M.gun, 0, 0.007, -0.108);
  for (const sx of [-1, 1]) box(g, 0.02, 0.07, 0.07, M.lens, sx * 0.11, 0.03, -0.05);
  return g;
}

const partCache = {};
export function getSoldierParts(team) {
  if (partCache[team]) return partCache[team];
  const M = teamMats(team);
  const parts = {
    legL: bake(buildLeg(M, -1)),
    legR: bake(buildLeg(M, 1)),
    torso: bake(buildTorso(M)),
    head: bake(buildHead(M, team))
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
  const model = buildGunModel(gun, defaultBuild(gun.id), { arms: false });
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
  const sleeve = M.uniform, glove = M.glove;
  hands(model.group, model.rightGrip, model.leftGrip, { sleeve, glove, noArm: true });
  holder.updateMatrixWorld(true);
  const toRoot = (p) => new THREE.Vector3(...p).add(G);
  const rh = toRoot(model.rightGrip).add(new THREE.Vector3(0.02, 0.0, 0.03));
  const lh = toRoot(model.leftGrip).add(new THREE.Vector3(-0.03, -0.03, 0.04));
  const sR = [0.26, 0.0, 0.02], sL = [-0.26, 0.0, 0.02];
  const eR = [(sR[0] + rh.x) / 2 + 0.09, (sR[1] + rh.y) / 2 - 0.14, (sR[2] + rh.z) / 2 + 0.1];
  const eL = [(sL[0] + lh.x) / 2 - 0.06, (sL[1] + lh.y) / 2 - 0.15, (sL[2] + lh.z) / 2 + 0.08];
  tube(root, sR, eR, 0.058, 0.05, sleeve, 10, true);
  tube(root, eR, [rh.x, rh.y, rh.z], 0.05, 0.04, sleeve, 10, true);
  tube(root, sL, eL, 0.058, 0.05, sleeve, 10, true);
  tube(root, eL, [lh.x, lh.y, lh.z], 0.05, 0.04, sleeve, 10, true);
  box(root, 0.07, 0.03, 0.1, M.accent, 0.31, 0.04, 0.0);
  const baked = bake(root);
  baked.userData.muzzle = model.muzzle.position.clone().add(G);
  baked.userData.flashSize = model.flashSize;
  armCache.set(key, baked);
  return baked;
}

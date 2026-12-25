// Soldiers. One continuous body is sculpted once - clothing, boots, helmet and kit - and
// skinned to a jointed skeleton. Legs step to real footfalls and both arms reach for the gun,
// so running, crouching, aiming and reloading all come from the same rig.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GUNS, defaultBuild } from './weapondata.js';
import { buildGunModel } from './gunmodel.js';
import { ball, ring, tube, capsule, xcyl, vcyl, normalFrom } from './gunparts.js';
import { limb, ellipsoid, rbox, smin, smax, sstep, clamp, mix, polygonize, toGeometry, occlusion, solveElbow, aimQuat } from './sdf.js';
import { Arms, frozenHand, gloveMaterial, handQuat } from './hands.js';
import { camoTex, FIELD_CAMO } from './cloth.js';
import { newPose, reloadPose, shellPose } from './gunanim.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------- cloth and materials
// material slots of the body mesh
const TOP = 0, PANTS = 1, KIT = 2, HELM = 3, TRIM = 4, LENS = 5, ACCENT = 6;
const TEAM = {};
const plainMat = (color, roughness, o = {}) => new THREE.MeshStandardMaterial({ color, vertexColors: true, roughness, envMapIntensity: 0.5, ...o });
const STYLE = {
  heavy: () => { const b = teamMats('red').slice(), kit = camoTex('#3a1f1a', ['#2a1512', '#4d2a22', '#1b1211'], 91); b[KIT] = new THREE.MeshStandardMaterial({ map: kit, vertexColors: true, roughness: 0.55, metalness: 0.35, normalMap: normalFrom('stipple', 0.25), envMapIntensity: 0.8 }); b[HELM] = b[KIT]; b[LENS] = new THREE.MeshStandardMaterial({ color: 0x3a0c06, emissive: 0xff3010, emissiveIntensity: 0.9, metalness: 0.6, roughness: 0.1 }); return b; },
  vip: () => { const b = teamMats('blue').slice(); b[TOP] = plainMat(0x9fb4c4, 0.95); b[PANTS] = plainMat(0x6e6252, 0.95); b[KIT] = plainMat(0xd8742a, 0.85); b[HELM] = plainMat(0xe9e6dc, 0.55); return b; }
};
// Seeing people far away: past about 10 metres a soldier slowly gets lighter, with an edge in the colour of their side, and
// fades less into clear-weather haze. It is part of the surface, so walls and smoke still hide them.
const SIGHT = { amount: { value: 1 }, blue: { value: new THREE.Color() }, red: { value: new THREE.Color() } };
export function setSight(amount, blue, red) { SIGHT.amount.value = amount; SIGHT.blue.value.set(blue); SIGHT.red.value.set(red); }
setSight(1, '#4fc3ff', '#ff5a4a');
function farSight(m, side) {
  if (m.userData.sight) return m; m.userData.sight = side;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uSee = SIGHT.amount; sh.uniforms.uSide = SIGHT[side];
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSee; uniform vec3 uSide;')
      .replace('#include <opaque_fragment>', `float seeK = uSee * smoothstep(8.0, 36.0, length(vViewPosition)), seeE = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 1.6);
        outgoingLight = mix(outgoingLight, outgoingLight * 0.6 + uSide * 0.75, min(0.85, seeK * (0.26 + 0.5 * seeE)));
        #include <opaque_fragment>`)
      .replace('#include <fog_fragment>', `#ifdef USE_FOG
        float seeFog = smoothstep(fogNear, fogFar, vFogDepth) * (1.0 - min(0.8, 0.55 * uSee) * smoothstep(60.0, 200.0, fogFar)); gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, seeFog);
        #endif`);
  };
  m.customProgramCacheKey = () => 'far-sight'; return m;
}
function teamMats(team) {
  if (TEAM[team]) return TEAM[team];
  if (STYLE[team]) return (TEAM[team] = STYLE[team]().map((m) => farSight(m, team === 'vip' ? 'blue' : 'red'))); const ally = team === 'blue';
  const weave = normalFrom('weave', 0.55).clone(); weave.repeat.set(26, 26); weave.needsUpdate = true;
  const cloth = (map, roughness) => new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness, normalMap: weave, envMapIntensity: 0.45 });
  const kit = ally ? camoTex('#6d6147', ['#5d523b', '#7b6e52', '#4c4331'], 53) : camoTex('#262823', ['#1d1f1b', '#30332d', '#3a3730'], 59);
  TEAM[team] = [
    cloth(ally ? FIELD_CAMO() : camoTex('#3a3c42', ['#2a2c31', '#4b4e56', '#514c46', '#1f2125'], 23), 0.95),
    cloth(ally ? camoTex('#586343', ['#414c32', '#6f7855', '#62573e', '#323a27'], 37) : camoTex('#33353a', ['#25272b', '#43464d', '#48443f', '#1b1d20'], 41), 0.95),
    cloth(kit, 0.9),
    new THREE.MeshStandardMaterial({ map: ally ? camoTex('#59633f', ['#444e30', '#6d7654', '#5f573d'], 71) : camoTex('#2b2d31', ['#1f2124', '#3a3d43', '#33312e'], 73), vertexColors: true, roughness: 0.72, normalMap: normalFrom('stipple', 0.25), envMapIntensity: 0.6 }),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, normalMap: normalFrom('leather', 0.35), envMapIntensity: 0.6 }),
    new THREE.MeshStandardMaterial({ color: ally ? 0x10202c : 0x2a120c, emissive: ally ? 0x0c3a5c : 0x5c1808, emissiveIntensity: 0.35, metalness: 0.7, roughness: 0.08, envMapIntensity: 1.7 }),
    new THREE.MeshStandardMaterial({ color: ally ? 0x2a7fd8 : 0xb0261c, emissive: ally ? 0x0a3a80 : 0x7a0c08, emissiveIntensity: 0.55, roughness: 0.7 })
  ].map((m) => farSight(m, ally ? 'blue' : 'red'));
  return TEAM[team];
}

// ---------------------------------------------------------------- skeleton
// Bind pose, in metres from the ground. The soldier faces -Z with the arms held out.
const HIP = [0.098, 0.955, 0.0], KNEE_Y = 0.505, ANKLE_Y = 0.092, THIGH = HIP[1] - KNEE_Y, SHIN = KNEE_Y - ANKLE_Y;
const PELVIS_Y = 1.0, TORSO_Y = 1.045, CHEST_Y = 1.24, HEAD_Y = 1.665;
const SHOULDER = [0.188, 1.492, 0.008], UP_LEN = 0.285, FORE_LEN = 0.262;
const ARM_DIR = V(0.66, -0.74, -0.12).normalize(), FORE_DIR = V(0.60, -0.74, -0.30).normalize();
const ELBOW = V(...SHOULDER).addScaledVector(ARM_DIR, UP_LEN), WRIST = ELBOW.clone().addScaledVector(FORE_DIR, FORE_LEN);
const B = { pelvis: 0, torso: 1, chest: 2, head: 3, legL: 4, shinL: 5, footL: 6, legR: 7, shinR: 8, footR: 9, armL: 10, foreL: 11, armR: 12, foreR: 13 };

function makeBones() {
  const b = Array.from({ length: 14 }, () => new THREE.Bone()), at = (i, p, x, y, z) => { b[p].add(b[i]); b[i].position.set(x, y, z); };
  b[B.pelvis].position.y = PELVIS_Y;
  at(B.torso, B.pelvis, 0, TORSO_Y - PELVIS_Y, 0); at(B.chest, B.torso, 0, CHEST_Y - TORSO_Y, 0); at(B.head, B.chest, 0, HEAD_Y - CHEST_Y, 0.004);
  for (const [s, l, k, f, a, w] of [[-1, B.legL, B.shinL, B.footL, B.armL, B.foreL], [1, B.legR, B.shinR, B.footR, B.armR, B.foreR]]) {
    at(l, B.pelvis, HIP[0] * s, HIP[1] - PELVIS_Y, HIP[2]); at(k, l, 0, -THIGH, 0); at(f, k, 0, -SHIN, 0);
    b[B.chest].add(b[a], b[w]); // both arm bones are placed in chest space by the reach solver
    b[a].position.set(SHOULDER[0] * s, SHOULDER[1] - CHEST_Y, SHOULDER[2]); b[w].position.set(ELBOW.x * s, ELBOW.y - CHEST_Y, ELBOW.z);
    aimQuat(V(ARM_DIR.x * s, ARM_DIR.y, ARM_DIR.z), V(0, 0, -1), b[a].quaternion); aimQuat(V(FORE_DIR.x * s, FORE_DIR.y, FORE_DIR.z), V(0, 0, -1), b[w].quaternion);
  }
  return b;
}

// ---------------------------------------------------------------- sculpting
const fold = (x) => { const s = Math.sin(x); return 1 - Math.abs(s); };
function buildBody(h) {
  // everything is symmetric, so shapes are written for +X and x is mirrored
  const calf = limb(HIP[0], KNEE_Y, 0.006, HIP[0], 0.30, 0.012, 0.064, 0.063), lower = limb(HIP[0], 0.31, 0.01, HIP[0], 0.20, 0.004, 0.061, 0.056);
  const thigh = limb(HIP[0] - 0.004, 0.94, 0.004, HIP[0], KNEE_Y, -0.004, 0.096, 0.067), seat = ellipsoid(0.055, 0.955, 0.036, 0.105, 0.10, 0.098), hips = ellipsoid(0, 0.995, 0.002, 0.172, 0.105, 0.118);
  const pants = (x, y, z) => {
    let d = smin(thigh(x, y, z), calf(x, y, z), 0.05); d = smin(d, lower(x, y, z), 0.03);
    d = smin(d, smin(hips(x, y, z), seat(x, y, z), 0.05), 0.045);
    const a = Math.atan2(z, x - HIP[0]);
    // creases: behind the knee, across the lap, and where the trousers gather over the boot
    const knee = Math.exp(-(((y - KNEE_Y) / 0.075) ** 2)), lap = Math.exp(-(((y - 0.90) / 0.06) ** 2)), hem = Math.exp(-(((y - 0.235) / 0.05) ** 2));
    d -= fold(y * 62 + Math.sin(a + 0.8) * 1.5) * (0.007 * knee + 0.005 * lap) + fold(y * 74 + Math.sin(a * 2) * 0.9) * 0.011 * hem + fold(y * 23 + a * 0.9) * 0.004 - 0.003;
    return smax(d, 0.178 - y, 0.012);
  };
  const chest = limb(0, 1.43, 0, 0, 1.24, 0, 0.168, 0.158), belly = limb(0, 1.25, 0, 0, 1.03, 0, 0.158, 0.160), yoke = limb(0.05, 1.505, 0.012, 0.175, 1.492, 0.006, 0.074, 0.070), trap = limb(0, 1.585, 0.026, 0.14, 1.535, 0.014, 0.060, 0.045), collar = limb(0, 1.56, 0.012, 0, 1.640, 0.000, 0.080, 0.074);
  const upper = limb(SHOULDER[0], SHOULDER[1], SHOULDER[2], ELBOW.x, ELBOW.y, ELBOW.z, 0.070, 0.053), fore = limb(ELBOW.x, ELBOW.y, ELBOW.z, WRIST.x, WRIST.y, WRIST.z, 0.054, 0.0415);
  const torso = (x, y, z) => { let d = smin(chest(x * 0.94, y, z * 1.42), belly(x * 0.96, y, z * 1.40), 0.05) * 0.8; d = smin(d, yoke(x, y, z), 0.05); return smin(smin(d, trap(x, y, z), 0.04), collar(x, y, z), 0.025); };
  const armAt = (x, y, z) => { const ax = x - ELBOW.x, ay = y - ELBOW.y, az = z - ELBOW.z; const u = ax * ARM_DIR.x + ay * ARM_DIR.y + az * ARM_DIR.z, f = ax * FORE_DIR.x + ay * FORE_DIR.y + az * FORE_DIR.z; return f > 0 ? f : u; }; // metres from the elbow, + towards the hand
  const arm = (x, y, z) => {
    let d = smin(upper(x, y, z), fore(x, y, z), 0.03);
    const t = armAt(x, y, z), a = z * 30;
    d -= fold(t * 58 + a * 0.5) * (0.0075 * Math.exp(-((t / 0.06) ** 2)) + 0.005 * Math.exp(-(((t + UP_LEN - 0.03) / 0.07) ** 2)) + 0.006 * Math.exp(-(((t - FORE_LEN + 0.03) / 0.035) ** 2))) + fold(t * 24 - a * 0.7) * 0.003 - 0.002;
    return smax(d, t - FORE_LEN + 0.004, 0.006);
  };
  const jacket = (x, y, z) => {
    let d = smin(torso(x, y, z), arm(x, y, z), 0.045);
    d -= fold(y * 40 + z * 9 + x * 5) * 0.006 * Math.exp(-(((y - 1.08) / 0.07) ** 2)) - 0.001;
    return smax(d, 0.945 - y, 0.01);
  };
  const shaft = limb(HIP[0], 0.235, 0.004, HIP[0], 0.095, 0.006, 0.052, 0.050), heel = limb(HIP[0], 0.085, 0.022, HIP[0], 0.055, 0.03, 0.047, 0.043), foot = limb(HIP[0], 0.088, -0.01, HIP[0] + 0.004, 0.047, -0.125, 0.050, 0.036), sole = rbox(HIP[0] + 0.002, 0.0155, -0.045, 0.047, 0.0155, 0.137, 0.014);
  const boots = (x, y, z) => {
    let d = smin(smin(shaft(x, y, z), foot(x, y, z), 0.035), heel(x, y, z), 0.03);
    // laces up the front
    if (z < 0.01 && y > 0.075) d -= 0.0028 * clamp(Math.sin((y - z * 0.6) * 330)) * sstep(0.03, 0.015, Math.abs(x - HIP[0]));
    return Math.min(smax(d, 0.02 - y, 0.01), sole(x, y, z) + 0.002 * (y < 0.012 && Math.sin(z * 210) > 0.2 ? 1 : 0));
  };
  const fn = (x, y, z) => { x = Math.abs(x); return Math.min(y > 0.93 ? jacket(x, y, z) : 1, y < 1.1 ? pants(x, y, z) : 1, y < 0.28 ? boots(x, y, z) : 1); };
  const m = polygonize(fn, [-0.58, -0.02, -0.24, 0.58, 1.72, 0.22], h);
  const mirrorBone = (b, s) => (s > 0 ? b : { [B.legR]: B.legL, [B.shinR]: B.shinL, [B.footR]: B.footL, [B.armR]: B.armL, [B.foreR]: B.foreL }[b] ?? b);
  const torsoWeights = (y) => {
    if (y < CHEST_Y - 0.06) { const t = sstep(0.985, 1.09, y); return [[B.pelvis, 1 - t], [B.torso, t]]; }
    if (y < 1.5) { const t = sstep(CHEST_Y - 0.06, CHEST_Y + 0.09, y); return [[B.torso, 1 - t], [B.chest, t]]; }
    const t = sstep(1.585, 1.66, y); return [[B.chest, 1 - t], [B.head, t]];
  };
  return toGeometry(m, 0.42, (_, x, y, z, nx, ny, nz) => {
    const s = x < 0 ? -1 : 1, ax = Math.abs(x), dj = y > 0.93 ? jacket(ax, y, z) : 1, dp = y < 1.1 ? pants(ax, y, z) : 1, db = y < 0.28 ? boots(ax, y, z) : 1;
    let mat = TOP, list, col = 1;
    if (db < dp && db < dj) {
      mat = TRIM; const t = sstep(ANKLE_Y + 0.045, ANKLE_Y - 0.02, y); list = [[B.shinR, 1 - t], [B.footR, t]];
      col = y < 0.032 ? [0.012, 0.012, 0.013] : [0.040, 0.033, 0.024];
    } else if (dp < dj) {
      mat = PANTS;
      const hip = sstep(1.0, 0.86, y) * (0.5 + 0.5 * sstep(-0.01, 0.05, ax)), knee = sstep(KNEE_Y + 0.055, KNEE_Y - 0.055, y);
      list = [[B.pelvis, 1 - hip], [B.legR, hip * (1 - knee)], [B.shinR, hip * knee]];
    } else {
      const da = arm(ax, y, z), dt = torso(ax, y, z), t = armAt(ax, y, z), own = sstep(-0.012, 0.022, dt - da) * sstep(-UP_LEN - 0.035, -UP_LEN + 0.075, t), el = sstep(-0.05, 0.05, t);
      list = [[B.armR, own * (1 - el)], [B.foreR, own * el], ...torsoWeights(y).map(([b, w]) => [b, w * (1 - own)])];
    }
    list = list.filter((e) => e[1] > 0.002);
    const ao = 0.4 + 0.6 * occlusion(fn, x, y, z, nx, ny, nz, 0.045), c = Array.isArray(col) ? col.map((v) => v * ao) : [ao, ao, ao];
    return { c, m: mat, b: list.map((e) => mirrorBone(e[0], s)), w: list.map((e) => e[1]) };
  }, 7);
}

// plate carrier: curved front and back plates, side panels and padded straps
function buildVest(h) {
  const front = rbox(0, 1.335, -0.128, 0.142, 0.165, 0.026, 0.022, [0.05, 0, 0]), back = rbox(0, 1.335, 0.118, 0.142, 0.17, 0.026, 0.022, [-0.04, 0, 0]);
  const strapA = limb(0.098, 1.475, -0.118, 0.112, 1.572, -0.028, 0.026, 0.026), strapB = limb(0.112, 1.572, -0.028, 0.100, 1.49, 0.112, 0.026, 0.026), side = limb(0, 1.262, 0, 0, 1.19, 0, 0.168, 0.168);
  const hyd = rbox(0, 1.33, 0.172, 0.105, 0.165, 0.045, 0.038);
  const fn = (x, y, z) => {
    x = Math.abs(x); const bend = x * x * 1.9;
    let d = Math.min(front(x, y, z - bend) * 0.86, back(x, y, z + bend) * 0.86);
    d = smin(d, smin(strapA(x * 0.92, y, z), strapB(x * 0.92, y, z), 0.012), 0.012);
    const wrap = smax(side(x * 0.93, y, z * 1.36) * 0.8, Math.abs(y - 1.225) - 0.058, 0.012) - 0.0025 * (Math.sin(y * 210) > 0.1 ? 1 : 0) * 0.6;
    d = smin(d, wrap, 0.008);
    return smin(d, hyd(x, y, z + bend * 0.5) - 0.0035 * fold(y * 28 + x * 8), 0.006);
  };
  const m = polygonize(fn, [-0.24, 1.12, -0.21, 0.24, 1.63, 0.26], h);
  return toGeometry(m, 0.42, (_, x, y, z, nx, ny, nz) => { const k = 0.45 + 0.55 * occlusion(fn, x, y, z, nx, ny, nz, 0.03), t = sstep(CHEST_Y - 0.09, CHEST_Y + 0.03, y); return { c: [k, k, k], m: KIT, b: [B.torso, B.chest], w: [1 - t, t] }; }, 7);
}

// Head in its own space (skull centre near the origin), fitted to the skeleton afterwards.
const HEAD_AT = [0, 1.708, -0.008], HEAD_SCALE = 0.95;
function buildHead(h) {
  const skull = ellipsoid(0, 0.048, 0.008, 0.079, 0.104, 0.098), jaw = ellipsoid(0, -0.032, -0.024, 0.062, 0.062, 0.068), neck = limb(0, -0.05, 0.022, 0, -0.14, 0.018, 0.058, 0.066);
  const nose = limb(0, 0.036, -0.094, 0, 0.004, -0.108, 0.010, 0.0145), brow = limb(0, 0.062, -0.086, 0.04, 0.058, -0.076, 0.012, 0.010), cheek = ellipsoid(0.038, 0.006, -0.062, 0.028, 0.024, 0.026), eye = ellipsoid(0.031, 0.040, -0.098, 0.017, 0.011, 0.014), mouth = ellipsoid(0, -0.032, -0.088, 0.03, 0.02, 0.016);
  const face = (x, y, z) => { let d = smin(smin(skull(x, y, z), jaw(x, y, z), 0.045), neck(x, y, z), 0.03); d = smin(d, cheek(x, y, z), 0.02); d = smin(d, brow(x, y, z), 0.014); d = smax(d, -eye(x, y, z), 0.012); return smin(smin(d, nose(x, y, z), 0.014), mouth(x, y, z), 0.02); };
  // the face covering is a layer over the skin with an opening for the eyes
  const open = (x, y) => Math.max(Math.abs(y - 0.036) - 0.026 - Math.min(0.006, x * 0.05), x - 0.066);
  const hood = (x, y, z) => { let d = face(x, y, z) - 0.0045; d -= fold(y * 95 + Math.sin(x * 40) * 0.7) * 0.0035 * sstep(-0.035, -0.09, y); return z < 0 ? smax(d, -open(x, y), 0.004) : d; };
  // high-cut helmet: brim over the brow, lifted over the ears, lower at the back
  const shell = ellipsoid(0, 0.062, 0.014, 0.116, 0.124, 0.139);
  const rim = (x, z) => 0.082 + 0.030 * Math.exp(-(((z - 0.012) / 0.05) ** 2)) * sstep(0.06, 0.1, x) - 0.070 * sstep(0.03, 0.12, z);
  const helmet = (x, y, z) => { let d = shell(x, y, z); d -= 0.0028 * sstep(0.010, 0.004, y - rim(x, z)); return smax(d, (rim(x, z) - y) * 0.9, 0.006); };
  const cup = ellipsoid(0.099, 0.030, 0.018, 0.019, 0.040, 0.032), pad = ellipsoid(0.088, 0.030, 0.018, 0.016, 0.043, 0.036);
  const parts = [[face, TRIM, [0.27, 0.15, 0.09]], [hood, TRIM, null], [helmet, HELM, [1, 1, 1]], [(x, y, z) => cup(x, y, z), TRIM, [0.03, 0.034, 0.026]], [pad, TRIM, [0.012, 0.012, 0.012]]];
  const fn = (x, y, z) => { x = Math.abs(x); let d = 1; for (const p of parts) { const e = p[0](x, y, z); if (e < d) d = e; } return d; };
  const m = polygonize(fn, [-0.135, -0.16, -0.15, 0.135, 0.2, 0.175], h);
  const g = toGeometry(m, 0.30, (_, x, y, z, nx, ny, nz) => {
    const ax = Math.abs(x); let best = 1, p = parts[0]; for (const q of parts) { const e = q[0](ax, y, z); if (e < best) { best = e; p = q; } }
    const k = 0.4 + 0.6 * occlusion(fn, x, y, z, nx, ny, nz, 0.018), c = p[2] || [0.040, 0.040, 0.036];
    const t = sstep(-0.13, -0.065, y); return { c: c.map((v) => v * k), m: p[1], b: [B.chest, B.head], w: [1 - t, t] };
  }, 7);
  g.applyMatrix4(new THREE.Matrix4().makeScale(HEAD_SCALE, HEAD_SCALE, HEAD_SCALE)); g.translate(...HEAD_AT);
  return g;
}

// ---- kit made of separate pieces: pouches, pads, straps, radio, helmet fittings
const T = (r, g, b) => ({ slot: TRIM, c: [r, g, b] }), STRAP = T(0.028, 0.028, 0.024), BLACK = T(0.014, 0.014, 0.016), PLASTIC = T(0.024, 0.026, 0.022), METAL = T(0.16, 0.165, 0.17), KITC = { slot: KIT, c: [1, 1, 1] }, KITD = { slot: KIT, c: [0.72, 0.72, 0.72] }, HELMC = { slot: HELM, c: [0.9, 0.9, 0.9] }, FLAG = { slot: ACCENT, c: [1, 1, 1] };
function soft(p, w, h, d, m, x, y, z, rx = 0, ry = 0, rz = 0, r = 0.3) {
  const o = new THREE.Mesh(Math.min(w, h, d) < 0.013 ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 1, Math.min(w, h, d) * r), m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); p.add(o); return o;
}
function buildKit() {
  const list = [];
  const on = (bone, fn) => { const g = new THREE.Group(); fn(g); g.updateMatrixWorld(true); list.push([bone, g]); };
  const front = (x) => -0.158 + x * x * 1.9; // how far out the front of the vest is
  on(B.torso, (g) => {
    // belt with a cobra buckle, dump pouch, first-aid pouch, grenades and a tool pouch
    const belt = ring(g, 0.168, 0.019, STRAP, 0, 1.035, 0.002, 36); belt.rotation.x = Math.PI / 2; belt.scale.set(1.02, 0.80, 1.15);
    soft(g, 0.055, 0.044, 0.018, METAL, 0, 1.035, -0.143); soft(g, 0.034, 0.03, 0.01, BLACK, 0, 1.035, -0.153);
    soft(g, 0.13, 0.12, 0.06, KITC, 0.05, 1.01, 0.158, 0.08); soft(g, 0.134, 0.034, 0.066, KITD, 0.05, 1.062, 0.158, 0.08);
    soft(g, 0.055, 0.11, 0.085, KITC, -0.186, 1.015, 0.045, 0, 0.1, -0.06); soft(g, 0.059, 0.032, 0.089, KITD, -0.188, 1.062, 0.045, 0, 0.1, -0.06);
    soft(g, 0.046, 0.085, 0.05, KITC, -0.165, 1.02, -0.072, 0, 0.7, -0.05); soft(g, 0.046, 0.085, 0.05, KITC, 0.165, 1.02, -0.072, 0, -0.7, 0.05);
    for (const x of [-0.045, -0.095]) { vcyl(g, 0.0225, 0.06, PLASTIC, x, 1.04, 0.162, 12); ball(g, 0.022, PLASTIC, x, 1.07, 0.162); vcyl(g, 0.009, 0.026, METAL, x, 1.093, 0.162, 8); soft(g, 0.006, 0.046, 0.011, METAL, x + 0.014, 1.074, 0.17, 0, 0, 0.18); }
  });
  on(B.chest, (g) => {
    // three rifle magazines in open-top pouches with bungee pulls
    for (const x of [-0.092, 0, 0.092]) {
      const z = front(x) - 0.028, ry = -x * 3.2;
      soft(g, 0.082, 0.118, 0.040, KITC, x, 1.238, z, 0, ry, 0); soft(g, 0.086, 0.024, 0.045, KITD, x, 1.292, z, 0, ry, 0); soft(g, 0.062, 0.05, 0.024, BLACK, x, 1.312, z + 0.002, 0.05, ry, 0);
      soft(g, 0.012, 0.062, 0.006, STRAP, x, 1.298, z - 0.0235, 0, ry, 0); soft(g, 0.022, 0.018, 0.010, BLACK, x, 1.266, z - 0.024, 0, ry, 0);
    }
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) soft(g, 0.122, 0.0135, 0.006, KITD, s * 0.064, 1.372 + i * 0.027, front(0.064) - 0.0005 + (i - 1) * -0.0012, 0.05, s * -0.24, 0);
    soft(g, 0.096, 0.046, 0.022, KITC, 0.048, 1.400, front(0.048) - 0.012, 0.05, -0.18); soft(g, 0.05, 0.028, 0.008, FLAG, 0.05, 1.402, front(0.05) - 0.025, 0.05, -0.18);
    // radio with antenna, push-to-talk and lead
    soft(g, 0.056, 0.105, 0.036, PLASTIC, -0.112, 1.402, front(0.112) - 0.020, 0.04, 0.42); soft(g, 0.044, 0.045, 0.008, BLACK, -0.119, 1.418, front(0.112) - 0.036, 0.04, 0.42);
    vcyl(g, 0.0075, 0.02, BLACK, -0.128, 1.462, front(0.12) - 0.014, 8); tube(g, [-0.13, 1.468, -0.145], [-0.150, 1.62, -0.105], 0.0036, 0.0028, BLACK, 6, false);
    tube(g, [-0.10, 1.452, -0.155], [-0.088, 1.505, -0.128], 0.0032, 0.0032, BLACK, 6, false); tube(g, [-0.088, 1.505, -0.128], [-0.105, 1.60, -0.02], 0.0032, 0.0032, BLACK, 6, false);
    soft(g, 0.03, 0.044, 0.02, BLACK, -0.094, 1.497, -0.142, -0.35, 0.1);
    // strap buckles, drag handle, drink tube and pack straps
    for (const s of [-1, 1]) { soft(g, 0.042, 0.026, 0.012, BLACK, s * 0.102, 1.488, -0.146, -0.42, 0, 0); soft(g, 0.022, 0.30, 0.012, KITD, s * 0.075, 1.335, 0.213, 0, 0, 0); }
    tube(g, [-0.035, 1.505, 0.165], [0.035, 1.505, 0.165], 0.009, 0.009, STRAP, 8, true);
    tube(g, [0.06, 1.48, 0.17], [0.118, 1.592, 0.06], 0.0068, 0.0068, BLACK, 7, true); tube(g, [0.118, 1.592, 0.06], [0.116, 1.582, -0.05], 0.0068, 0.0068, BLACK, 7, true); tube(g, [0.116, 1.582, -0.05], [0.098, 1.46, -0.156], 0.0068, 0.0068, BLACK, 7, true);
    soft(g, 0.10, 0.05, 0.012, FLAG, 0, 1.43, 0.2185);
  });
  for (const s of [-1, 1]) {
    on(s < 0 ? B.armL : B.armR, (g) => {
      // shoulder pocket and patch lie along the upper arm
      const q = aimQuat(V(ARM_DIR.x * s, ARM_DIR.y, ARM_DIR.z), V(s * 0.74, 0.66, 0)), p = V(SHOULDER[0] * s, SHOULDER[1], SHOULDER[2]).addScaledVector(V(ARM_DIR.x * s, ARM_DIR.y, ARM_DIR.z), 0.105), o = new THREE.Group(); o.position.copy(p); o.quaternion.copy(q); g.add(o);
      soft(o, 0.078, 0.014, 0.098, { slot: TOP, c: [0.92, 0.92, 0.92] }, 0, 0.062, 0); soft(o, 0.082, 0.015, 0.03, { slot: TOP, c: [0.75, 0.75, 0.75] }, 0, 0.064, 0.036); soft(o, 0.05, 0.005, 0.036, FLAG, 0, 0.0695, -0.014);
    });
    on(s < 0 ? B.foreL : B.foreR, (g) => {
      const e = V(ELBOW.x * s, ELBOW.y, ELBOW.z), back = V(s * 0.45, -0.1, 0.9).normalize(); const o = new THREE.Group(); o.position.copy(e).addScaledVector(back, 0.044); aimQuat(back, V(ARM_DIR.x * s, ARM_DIR.y, ARM_DIR.z), o.quaternion); g.add(o);
      const pad = ball(o, 0.045, PLASTIC, 0, 0.006, 0.004); pad.scale.set(0.95, 1.25, 0.5); const cap = ball(o, 0.034, BLACK, 0, 0.006, -0.010); cap.scale.set(0.95, 1.2, 0.5);
    });
    on(s < 0 ? B.shinL : B.shinR, (g) => {
      // knee pad: soft backing with a hard cap
      const x = HIP[0] * s, back = ball(g, 0.066, KITD, x, KNEE_Y - 0.012, -0.036); back.scale.set(0.98, 1.32, 0.62); const cap = ball(g, 0.052, PLASTIC, x, KNEE_Y - 0.008, -0.060); cap.scale.set(0.95, 1.22, 0.55);
      for (const y of [KNEE_Y - 0.062]) { const r = ring(g, 0.0665, 0.007, STRAP, x, y, 0.006, 22); r.rotation.x = Math.PI / 2; r.scale.set(1, 1, 1.5); }
      soft(g, 0.012, 0.03, 0.008, BLACK, x + s * 0.012, 0.150, -0.050, 0.1);
    });
    on(s < 0 ? B.legL : B.legR, (g) => {
      const x = HIP[0] * s;
      soft(g, 0.022, 0.145, 0.115, { slot: PANTS, c: [0.93, 0.93, 0.93] }, x + s * 0.082, 0.70, 0.006, 0, 0, s * -0.05); soft(g, 0.026, 0.04, 0.12, { slot: PANTS, c: [0.8, 0.8, 0.8] }, x + s * 0.085, 0.765, 0.006, 0, 0, s * -0.05);
      if (s > 0) {
        // sidearm in a drop holster
        soft(g, 0.032, 0.15, 0.07, PLASTIC, x + 0.100, 0.815, -0.006, 0.08, 0, -0.05); soft(g, 0.026, 0.06, 0.034, BLACK, x + 0.103, 0.905, 0.022, 0.35, 0, -0.05); soft(g, 0.022, 0.024, 0.075, BLACK, x + 0.103, 0.888, -0.012, 0.08, 0, -0.05);
        for (const y of [0.80, 0.86]) { const r = ring(g, 0.091, 0.0065, STRAP, x, y, 0.004, 24); r.rotation.x = Math.PI / 2; r.scale.set(1, 1, 1.7); }
      } else { soft(g, 0.034, 0.10, 0.075, KITC, x - 0.098, 0.845, -0.006, 0, 0, 0.05); const r = ring(g, 0.091, 0.0065, STRAP, x, 0.85, 0.004, 24); r.rotation.x = Math.PI / 2; r.scale.set(1, 1, 1.7); }
    });
  }
  on(B.head, (g) => {
    const o = new THREE.Group(); o.position.set(...HEAD_AT); o.scale.setScalar(HEAD_SCALE); g.add(o);
    // wraparound ballistic glasses: a curved lens with a brow bar and side arms
    for (const [y0, y1, r, m] of [[0.0165, 0.0565, 1, { slot: LENS, c: [1, 1, 1] }], [0.0545, 0.0635, 1.025, BLACK]]) {
      const n = 18, P = [], ix = []; const row = 3;
      for (let i = 0; i <= n; i++) for (let j = 0; j < row; j++) { const u = (i / n) * 2 - 1, a = u * 1.22, v = j / (row - 1), dip = m === BLACK ? 0 : 0.011 * Math.exp(-((u / 0.11) ** 2)) * (1 - v), y = mix(y0 + Math.abs(u) ** 3 * 0.008 * (m === BLACK ? 0 : 1) + dip, y1, v) - Math.abs(u) * 0.003, k = r * (1 - 0.05 * (1 - v)); P.push(Math.sin(a) * 0.087 * k, y, 0.002 - Math.cos(a) * 0.1125 * k); }
      for (let i = 0; i < n; i++) for (let j = 0; j < row - 1; j++) { const a = i * row + j, q = a + row; ix.push(a, a + 1, q, a + 1, q + 1, q); }
      const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setIndex(ix); q.computeVertexNormals(); o.add(new THREE.Mesh(q, m));
    }
    // helmet fittings: rails, night-vision mount, battery pack, cords and a marker strip
    for (const s of [-1, 1]) {
      soft(o, 0.012, 0.020, 0.088, BLACK, s * 0.1125, 0.118, 0.018, 0, s * 0.02, s * 0.28); for (let i = 0; i < 3; i++) soft(o, 0.015, 0.008, 0.012, PLASTIC, s * 0.114, 0.118, -0.008 + i * 0.026, 0, 0, s * 0.28);
      soft(o, 0.005, 0.030, 0.046, FLAG, s * 0.107, 0.128, 0.078, 0, s * -0.42, s * 0.34);
      tube(o, [s * 0.106, 0.09, -0.012], [s * 0.056, -0.066, -0.046], 0.0042, 0.0042, STRAP, 6, false); tube(o, [s * 0.098, 0.05, 0.07], [s * 0.072, -0.045, -0.02], 0.0042, 0.0042, STRAP, 6, false);
      tube(o, [s * 0.103, 0.065, 0.018], [s * 0.107, 0.11, 0.018], 0.005, 0.005, BLACK, 6, false);
    }
    const chin = capsule(o, [-0.034, -0.088, -0.056], [0.034, -0.088, -0.056], 0.008, STRAP, 8); if (chin) chin.scale.z = 1.4;
    soft(o, 0.046, 0.044, 0.018, BLACK, 0, 0.142, -0.106, -0.62); soft(o, 0.026, 0.026, 0.020, METAL, 0, 0.149, -0.118, -0.62); soft(o, 0.030, 0.015, 0.030, BLACK, 0, 0.166, -0.110, -0.35);
    soft(o, 0.082, 0.05, 0.028, HELMC, 0, 0.104, 0.150, 0.22); soft(o, 0.086, 0.012, 0.031, STRAP, 0, 0.128, 0.146, 0.22);
    tube(o, [-0.103, 0.012, -0.004], [-0.080, -0.036, -0.082], 0.0036, 0.0036, BLACK, 6, true); const mic = ball(o, 0.0105, BLACK, -0.066, -0.040, -0.096); mic.scale.set(1.2, 0.9, 0.9);
  });
  // merge into the same layout as the sculpted parts
  const geos = Array.from({ length: 7 }, () => []);
  const n = V(), c = V(), a = V(), b = V();
  for (const [bone, g] of list) g.traverse((o) => {
    if (!o.isMesh) return;
    const q = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); q.applyMatrix4(o.matrixWorld); o.geometry.dispose();
    const P = q.attributes.position, uv = new Float32Array(P.count * 2), col = new Float32Array(P.count * 3), si = new Uint16Array(P.count * 4), sw = new Float32Array(P.count * 4), M = o.material;
    for (let i = 0; i < P.count; i += 3) {
      a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, i + 1); c.fromBufferAttribute(P, i + 2); n.copy(b).sub(a).cross(c.sub(a)); const x = Math.abs(n.x), y = Math.abs(n.y), z = Math.abs(n.z);
      for (let k = i; k < i + 3; k++) { const X = P.getX(k), Y = P.getY(k), Z = P.getZ(k); uv[k * 2] = (x > y && x > z ? Z : X) / 0.42; uv[k * 2 + 1] = (y > x && y > z ? Z : Y) / 0.42; for (let e = 0; e < 3; e++) col[k * 3 + e] = M.c[e]; si[k * 4] = bone; sw[k * 4] = 1; }
    }
    const r = new THREE.BufferGeometry(); r.setAttribute('position', P); r.setAttribute('normal', q.attributes.normal);
    r.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); r.setAttribute('color', new THREE.BufferAttribute(col, 3)); r.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); r.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    geos[M.slot].push(r);
  });
  return geos;
}

// ---------------------------------------------------------------- finished body, one draw per material
// three levels of detail: 0 full, 1 for phones, 2 for soldiers far away
const LOD = [[0.0195, 0.0175, 0.0092], [0.025, 0.022, 0.012], [0.04, 0.034, 0.0185]], bodies = []; let legsGeo = null;
function bodyGeometry(low) {
  const lv = +low; if (bodies[lv]) return bodies[lv]; const [cb, cv, ch] = LOD[lv];
  const kit = buildKit(), parts = [buildBody(cb), buildVest(cv), buildHead(ch)];
  const slots = [];
  for (let s = 0; s < 7; s++) {
    const l = [...kit[s]];
    for (const g of parts) for (const gr of g.groups) if (gr.materialIndex === s) { const q = g.clone(); q.clearGroups(); q.setIndex(Array.from(g.index.array.slice(gr.start, gr.start + gr.count))); l.push(compact(q)); }
    slots.push(l.length ? mergeGeometries(l.map((g) => (g.index ? g : indexed(g))), false) : null);
    l.forEach((g) => g.dispose());
  }
  const used = slots.filter(Boolean);
  const bodyGeo = bodies[lv] = mergeGeometries(used, true); bodyGeo.groups.forEach((g, i) => { g.materialIndex = slots.indexOf(used[i]); });
  parts.forEach((g) => g.dispose());
  return bodyGeo;
}
function indexed(g) { g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i)); return g; }
// keeps only the vertices an index uses
function compact(g) {
  const map = new Map(), ix = g.index.array, order = [];
  const out = Array.from(ix, (i) => { let k = map.get(i); if (k === undefined) { k = order.length; map.set(i, k); order.push(i); } return k; });
  const r = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(g.attributes)) { const n = a.itemSize, arr = new a.array.constructor(order.length * n); order.forEach((v, k) => { for (let e = 0; e < n; e++) arr[k * n + e] = a.array[v * n + e]; }); r.setAttribute(name, new THREE.BufferAttribute(arr, n)); }
  r.setIndex(out); return r;
}
// the part of the body a player can see when looking down: no head and no arms
function lowerGeometry(low) {
  if (legsGeo) return legsGeo;
  const g = bodyGeometry(low), I = g.attributes.skinIndex, W = g.attributes.skinWeight, P = g.attributes.position, ix = g.index.array, keep = [], groups = [];
  const drop = (v) => { if (P.getY(v) > 1.6) return true; let w = 0; for (let k = 0; k < 4; k++) if ([B.head, B.armL, B.armR, B.foreL, B.foreR].includes(I.getComponent(v, k))) w += W.getComponent(v, k); return w > 0.4; };
  for (const gr of g.groups) { const s = keep.length; for (let i = gr.start; i < gr.start + gr.count; i += 3) if (!drop(ix[i]) && !drop(ix[i + 1]) && !drop(ix[i + 2])) keep.push(ix[i], ix[i + 1], ix[i + 2]); if (keep.length > s) groups.push([s, keep.length - s, gr.materialIndex]); }
  legsGeo = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(g.attributes)) legsGeo.setAttribute(n, a);
  legsGeo.setIndex(keep); for (const q of groups) legsGeo.addGroup(...q);
  return legsGeo;
}

// ---------------------------------------------------------------- the gun a soldier carries
const gunCache = new Map();
function soldierGun(id, low) {
  const had = gunCache.get(id); if (had) { gunCache.delete(id); gunCache.set(id, had); return had; } // the ones used last stay at the end
  const gun = GUNS[id] || GUNS.m4, m = buildGunModel(gun, defaultBuild(gun.id), { arms: false, low: true }), pistol = gun.cat === 'pistol';
  // hands are fitted with the same fingers the player sees, then frozen
  m.arms = new Arms(m, null, pistol, low ? 0.0078 : 0.0066); const arms = m.arms;
  for (const h of [arms.L, arms.R]) for (const o of [h.mesh, h.sleeve, h.fore, h.root, h.elbow, h.upper]) o.removeFromParent();
  m.mag.visible = m.magIdleVisible; m.group.updateMatrixWorld(true);
  const box = new THREE.Box3(), byMat = [new Map(), new Map()], inv = m.mag.matrixWorld.clone().invert();
  m.group.traverse((o) => {
    if (!o.isMesh || o.userData.skip || o.material.blending === THREE.AdditiveBlending) return;
    let inMag = false, vis = true; for (let p = o; p; p = p.parent) { if (p === m.mag) inMag = true; else if (!p.visible) vis = false; }
    if (!vis) return;
    const q = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) q.deleteAttribute(k);
    q.applyMatrix4(inMag ? new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld) : o.matrixWorld);
    if (!inMag) { q.computeBoundingBox(); box.union(q.boundingBox); }
    const key = byMat[inMag ? 1 : 0]; if (!key.has(o.material)) key.set(o.material, []); key.get(o.material).push(q);
  });
  const bake = (map) => { const g = new THREE.Group(); for (const [mat, l] of map) { const o = new THREE.Mesh(l.length > 1 ? mergeGeometries(l, false) : l[0], mat); o.castShadow = !mat.transparent; g.add(o); } return g; };
  const F = arms.fit, out = {
    pistol, back: box.max.z, body: bake(byMat[0]), mag: bake(byMat[1]), magIdle: m.magIdleVisible, magHome: m.magHome || m.mag.position.clone(), magRot: m.mag.rotation.clone(), muzzle: m.muzzle.position.clone(), fit: F,
    model: { reload: m.reload, rack: m.rack || [0, 0, 0], travel: m.travel, magHome: m.mag.position.clone(), magHomeRot: m.mag.rotation.clone(), magLen: m.magLen, sightY: m.sightY, coverTip: m.coverTip || [0, 0, -0.1], boltKnob: m.boltKnob || [0, 0, 0], magRounds: [], arms: { fit: F, holdL: arms.holdL, holdR: arms.holdR }, cover: m.cover ? { position: m.cover.position.clone(), rotation: new THREE.Euler() } : null, bolt: m.bolt ? { position: m.bolt.position.clone(), rotation: new THREE.Euler() } : null, boltHome: m.bolt ? m.bolt.position.clone() : V(), barrels: m.barrels ? { position: m.barrels.position.clone(), rotation: new THREE.Euler() } : null },
    hands: { R: frozenHand(1, F.right, low ? 0.0078 : 0.0066), L: frozenHand(-1, F.left, low ? 0.0078 : 0.0066), M: frozenHand(-1, F.mag, low ? 0.0078 : 0.0066) }
  };
  m.arms.dispose(); gunCache.set(id, out);
  return out;
}

// ---------------------------------------------------------------- rig
// Draws a mesh into the shadow map only: its draw range is empty except while shadows render.
function shadowOnly(o) {
  const g = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(o.geometry.attributes)) g.setAttribute(n, a);
  g.setIndex(o.geometry.index); g.setDrawRange(0, 0); o.geometry = g; o.castShadow = true; o.frustumCulled = false;
  o.onBeforeShadow = () => { g.drawRange.count = Infinity; }; o.onAfterShadow = () => { g.drawRange.count = 0; };
}

const damp = (c, t, l, dt) => c + (t - c) * (1 - Math.exp(-l * dt));
const _a = V(), _b = V(), _c = V(), _d = V(), _e = V(), _pole = V(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _eu = new THREE.Euler(), _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), ONE = V(1, 1, 1), DOWN = V(0, -1, 0);

// Every figure in the match, so distant ones can switch to lighter shapes and drop their shadow.
const RIGS = new Set(), _far = V();
// Between matches: guns nobody carries any more are let go, the longest unused first.
export function trimGuns(keep) {
  const used = new Set([...RIGS].map((r) => r.gunId));
  for (const [id, o] of [...gunCache]) {
    if (gunCache.size <= keep) return; if (used.has(id)) continue; gunCache.delete(id);
    for (const part of [o.body, o.mag]) part.traverse((q) => q.geometry?.dispose()); for (const h of Object.values(o.hands)) h.dispose();
  }
}
export function soldierDetail(camera) {
  const zoom = camera.fov / 70;
  for (const r of RIGS) {
    if (r.first || !r.group.parent) continue; const d = r.group.getWorldPosition(_far).distanceTo(camera.position) * zoom, far = d > (r.isFar ? 24 : 27), cast = r.shadows && d < 55;
    if (far !== r.isFar) { r.isFar = far; r.body.geometry = bodyGeometry(far ? 2 : r.low); }
    if (cast !== r.casts) { r.casts = cast; r.group.traverse((o) => { if (o.isMesh) { if (o.userData.cast === undefined) o.userData.cast = o.castShadow; o.castShadow = cast && o.userData.cast; } }); }
  }
}

export class SoldierRig {
  constructor(team, gunId, { shadows = true, low = false, first = false } = {}) {
    this.team = team; this.low = low; this.isFar = false; this.casts = shadows; RIGS.add(this); this.group = new THREE.Group();
    this.bones = makeBones(); this.group.add(this.bones[0]); this.group.updateMatrixWorld(true);
    const skeleton = new THREE.Skeleton(this.bones), mats = teamMats(team);
    const add = (geo, m, cast) => { const o = new THREE.SkinnedMesh(geo, m); o.bind(skeleton, new THREE.Matrix4()); o.castShadow = cast; o.boundingSphere = new THREE.Sphere(V(0, 0.9, 0), 1.7); if (first) o.frustumCulled = false; this.group.add(o); return o; };
    if (first) {
      this.body = add(lowerGeometry(low), mats, false);
      // casts the whole figure's shadow without being drawn itself
      if (shadows) shadowOnly(add(bodyGeometry(low), new THREE.MeshBasicMaterial(), true));
    } else { bodyGeometry(2); this.body = add(bodyGeometry(low), mats, shadows); } // the far shape is made now, not in the middle of a fight
    this.body.receiveShadow = false;
    this.first = first; this.shadows = shadows; this.skeleton = skeleton;
    this.gun = new THREE.Group(); this.group.add(this.gun); this.muzzle = new THREE.Object3D(); this.gun.add(this.muzzle);
    this.pose = newPose(); this.setGun(gunId); this.reset();
  }
  dispose() { RIGS.delete(this); this.skeleton.dispose(); }
  // other clothes: 'heavy' for armour, 'vip' for somebody without a gun, '' for the usual ones
  dress(name) { this.body.material = teamMats(name || this.team); this.gunBody.visible = name !== 'vip'; this.mag.visible = name !== 'vip' && this.G.magIdle; }
  setGun(id) {
    this.gunId = id;
    this.casts = this.shadows;
    const G = this.G = soldierGun(id, this.low), glove = gloveMaterial();
    for (const o of [this.gunBody, this.mag, this.handR, this.handL, this.handM]) o?.removeFromParent();
    const show = (o) => { o.traverse((q) => { if (q.isMesh) { q.castShadow = this.shadows && q.castShadow; } }); return o; };
    this.gunBody = show(G.body.clone()); this.mag = show(G.mag.clone()); this.mag.position.copy(G.model.magHome); this.mag.rotation.copy(G.model.magHomeRot); this.mag.visible = G.magIdle;
    const hand = (g) => { const m = new THREE.Mesh(g, glove); m.castShadow = this.shadows; return m; };
    this.handR = hand(G.hands.R); this.handL = hand(G.hands.L); this.handM = hand(G.hands.M); this.handM.visible = false;
    this.handR.position.copy(G.fit.right.pos); this.handR.quaternion.copy(G.fit.right.rot);
    this.gun.add(this.gunBody, this.mag, this.handR, this.handL, this.handM); this.muzzle.position.copy(G.muzzle);
    this.model = { ...G.model, mag: this.mag };
    if (this.first) for (const o of [this.gunBody, this.mag, this.handR, this.handL, this.handM]) { if (!this.shadows) o.visible = false; else o.traverse((q) => { if (q.isMesh) shadowOnly(q); }); }
  }
  reset() {
    Object.assign(this, { phase: 0, crouch: 0, prone: 0, climb: 0, move: 0, run: 0, aim: 0, kick: 0, kickV: 0, fwd: 0, side: 0, air: 0, slide: 0, rel: 0, sit: 0, t: Math.random() * 20, dead: null, drop: 0 });
    this.group.position.y = 0; this.gun.visible = true;
  }
  shot() { this.kickV += 5; }

  // Bends one leg so the ankle reaches (x, y, z) in body space; toe pitches the foot.
  leg(side, x, y, z, toe, out, toeOut, rise = 0, flat = 0) {
    const L = side < 0 ? B.legL : B.legR, b = this.bones, P = b[B.pelvis];
    _m.compose(P.position, P.quaternion, ONE); const hip = _a.copy(b[L].position).applyMatrix4(_m), ankle = _b.set(x, y, z);
    solveElbow(hip, ankle, THIGH, SHIN, _pole.set(out * side + flat * side, 0.12 + rise - flat * 0.2, -1 + flat * 0.8), _c, false);
    // thigh, shin and foot all keep their knees and toes facing the same way
    const face = _d.set(out * side, -flat, flat - 1); _q2.copy(P.quaternion).invert();
    const up = _e.subVectors(_c, hip); boneDown(up, face, _q); b[L].quaternion.copy(_q2).multiply(_q);
    const thighQ = _q.clone(); boneDown(_e.subVectors(ankle, _c), face, _q); b[L + 1].quaternion.copy(thighQ.invert()).multiply(_q);
    _q2.copy(_q).invert(); if (flat < 0.5) _q.setFromEuler(_eu.set(toe, -toeOut * side, 0, 'YXZ')); else _q.setFromEuler(_eu.set(toe - Math.PI / 2, 0, -0.45 * side, 'YXZ')); b[L + 2].quaternion.copy(_q2).multiply(_q);
  }
  // Places an arm between the shoulder and a wrist given in body space.
  arm(side, wrist, chestM, chestQ, pole) {
    const A = side < 0 ? B.armL : B.armR, b = this.bones, sh = _a.set(SHOULDER[0] * side, SHOULDER[1] - CHEST_Y, SHOULDER[2]).applyMatrix4(chestM);
    solveElbow(sh, wrist, UP_LEN, FORE_LEN, pole, _c, true);
    const inv = _m.copy(chestM).invert(); _q2.copy(chestQ).invert();
    const ref = _d.set(0, 0, -1).applyQuaternion(chestQ);
    b[A].position.copy(sh).applyMatrix4(inv); aimQuat(_e.subVectors(_c, sh), ref, _q); b[A].quaternion.copy(_q2).multiply(_q);
    b[A + 1].position.copy(_c).applyMatrix4(inv); aimQuat(_e.subVectors(wrist, _c), ref, _q); b[A + 1].quaternion.copy(_q2).multiply(_q);
  }

  // s: { speed, fwd, side, crouch, aiming, pitch, reload (0..1 or -1), empty, grounded, sprint }
  update(dt, s) {
    const b = this.bones, G = this.G; this.t += dt; const t = this.t;
    this.crouch = damp(this.crouch, s.crouch ? 1 : 0, 9, dt); this.aim = damp(this.aim, s.aiming ? 1 : 0, s.aiming ? 13 : 5, dt); this.slide = damp(this.slide, s.slide ? 1 : 0, 11, dt); const sl = this.slide; this.air = damp(this.air, s.grounded === false ? 1 : 0, 10, dt);
    this.prone = damp(this.prone, s.prone ? 1 : 0, 7, dt); this.climb = damp(this.climb, s.climb ? 1 : 0, 12, dt); this.sit = damp(this.sit, s.sit ? 1 : 0, 14, dt); const pn = this.prone, cb = this.climb, st = this.sit;
    this.fwd = damp(this.fwd, s.fwd || 0, 9, dt); this.side = damp(this.side, s.side || 0, 9, dt); this.rel = damp(this.rel, s.reload >= 0 ? 1 : 0, 9, dt);
    const speed = Math.hypot(this.fwd, this.side), mv = this.move = sstep(0.15, 1.1, speed) * (1 - sl) * (1 - cb), run = this.run = sstep(2.6, 5.6, speed), cr = this.crouch;
    this.kickV += (-this.kick * 260 - this.kickV * 24) * Math.min(dt, 0.03); this.kick += this.kickV * Math.min(dt, 0.03); const kick = Math.max(0, this.kick);

    // ---- gait: each foot is planted while the body passes over it, then swings through
    const duty = mix(0.62, 0.36, run), stride = mix((0.85 + speed * 0.36) * (1 - cr * 0.3), 0.9, pn); this.phase = (this.phase + (dt * speed) / stride) % 1;
    const dx = speed > 0.01 ? this.side / speed : 0, dz = speed > 0.01 ? -this.fwd / speed : -1, reach = Math.min(0.52, (stride * duty) / 2) * (1 - cr * 0.25), ph = this.phase * Math.PI * 2;
    const bounce = Math.cos(ph * 2 + 0.5) * mix(0.014, 0.034, run) * mv, sit = 0.385 * cr + mv * mix(0.022, 0.05, run) + 0.016;
    const lean = mv * mix(0.05, 0.20, run) * (this.fwd / Math.max(0.5, speed)) + cr * 0.16, P = b[B.pelvis];
    P.position.set(Math.sin(ph) * 0.018 * mv + this.side * 0.004, PELVIS_Y - sit + bounce - this.air * 0.02, cr * 0.05 - lean * 0.10);
    P.position.y = mix(P.position.y, 0.27, sl); P.position.z = mix(P.position.z, 0.20, sl);
    const twist = Math.sin(ph) * mix(0.07, 0.16, run) * mv, stand = (1 - mv) * -0.16;
    P.quaternion.setFromEuler(_eu.set(-lean * 0.45 + 0.42 * sl, stand * (1 - sl) + twist * (this.fwd >= 0 ? 1 : -1), Math.sin(ph) * -0.035 * mv, 'YXZ'));
    if (pn > 0.001) {
      // lying on the front: hips down, legs out behind, one knee drawn up in turn when crawling
      P.position.set(mix(P.position.x, Math.sin(ph) * 0.03 * mv, pn), mix(P.position.y, 0.135, pn), mix(P.position.z, 0.50, pn));
      P.quaternion.slerp(_q.setFromEuler(_eu.set(-1.50, 0, Math.sin(ph) * 0.13 * mv, 'YXZ')), pn);
    }
    if (st > 0.001) { // in the seat of a vehicle, leaning back a little
      P.position.set(mix(P.position.x, 0, st), mix(P.position.y, 0.45, st), mix(P.position.z, 0.10, st)); P.quaternion.slerp(_q.setFromEuler(_eu.set(0.12, 0, 0, 'YXZ')), st);
    }
    for (const sd of [-1, 1]) {
      const u = (this.phase + (sd < 0 ? 0 : 0.5)) % 1; let k, lift = 0, toe = 0;
      if (u < duty) { k = 1 - (2 * u) / duty; toe = sstep(-0.35, -1, k) * -mix(0.35, 0.6, run) + sstep(0.72, 1, k) * 0.24; lift = sstep(-0.45, -1, k) * mix(0.045, 0.075, run); }
      else { const w = (u - duty) / (1 - duty), e = w * w * (3 - 2 * w); k = -1 + 2 * e; const up = Math.sin(Math.PI * Math.pow(w, 0.8)); lift = mix(0.045, 0.075, run) * (1 - w) * (1 - w) + up * mix(0.075, 0.24, run); toe = -mix(0.35, 0.75, run) * (1 - w) * (1 - w) + 0.24 * sstep(0.6, 1, w); }
      // standing: left foot leads, right foot back and turned out
      const sx = sd * mix(0.135, 0.17, cr), sz = sd < 0 ? mix(-0.13, -0.25, cr) : mix(0.13, 0.20, cr), sToe = sd > 0 ? -0.75 * cr : 0, sLift = sd > 0 ? 0.055 * cr : 0;
      const x = mix(sx, sd * mix(0.10, 0.075, run) + dx * k * reach, mv), z = mix(sz, dz * k * reach + 0.01, mv), y = ANKLE_Y + mix(sLift, lift, mv) + this.air * (sd < 0 ? 0.20 : 0.08);
      if (pn > 0.01) {
        const pull = Math.max(0, Math.sin(ph + (sd < 0 ? 0 : Math.PI))) * mv, e = pn * pn * (3 - 2 * pn);
        this.leg(sd, mix(x, sd * (0.21 + pull * 0.13), e), mix(y, 0.075, e), mix(z, 1.30 - pull * 0.34 + (sd > 0 ? -0.05 : 0), e), mix(sToe, -0.25, e), 0.12, 0.2, 0, e); continue;
      }
      if (cb > 0.01) { // climbing: right knee up on the ledge, left leg trailing
        this.leg(sd, sd * 0.15, mix(y, sd > 0 ? 0.52 : 0.16, cb), mix(z, sd > 0 ? -0.20 : 0.34, cb), mix(sToe, sd > 0 ? -0.1 : -0.7, cb), 0.25, 0.2, cb * 0.4); continue;
      }
      if (st > 0.01) { // feet on the floor in front of the seat, whichever way the body is turned
        const tr = s.turn || 0, lx = sd * 0.16, lz = -0.46 + (sd > 0 ? 0.04 : 0), cs = Math.cos(tr), sn = Math.sin(tr);
        this.leg(sd, mix(x, lx * cs + lz * sn, st), mix(y, ANKLE_Y, st), mix(z, lz * cs - lx * sn, st), 0.1 * st, 0.2, 0.1, st * 1.5); continue;
      }
      if (sl > 0.01) { // sliding: left leg out in front, right leg folded underneath
        this.leg(sd, mix(x, sd < 0 ? -0.13 : 0.10, sl), mix(y, sd < 0 ? 0.13 : 0.10, sl), mix(z, sd < 0 ? -0.68 : -0.22, sl), mix(sToe, sd < 0 ? 0.75 : -0.5, sl), 0.12 + 0.5 * sl, 0.12, sl); continue;
      }
      this.leg(sd, x, y, z + this.air * (sd < 0 ? -0.12 : 0.1), mix(sToe, toe * (dz < 0 ? 1 : -0.6), mv) - this.air * 0.4, 0.12 + cr * 0.14, mix(sd < 0 ? 0.12 : 0.5, 0.08, mv));
    }

    // ---- spine: leans into a run, turns the gun shoulder back to aim, counters the hips
    const relW = this.rel, aim = Math.max(this.aim, relW * 0.35), carry = run * (1 - this.aim) * (1 - relW), rest = (1 - aim) * (1 - carry), pitch = (s.pitch || 0) * aim;
    const breathe = Math.sin(t * 1.7), blade = -0.30 * aim * (G.pistol ? 0.35 : 1) + 0.05 * rest;
    b[B.torso].quaternion.setFromEuler(_eu.set(-lean * 0.35 + pitch * 0.18 - relW * 0.05 - kick * 0.03, blade * 0.35 - twist * 0.8 - stand * 0.6, Math.sin(ph) * 0.03 * mv - this.side * 0.012, 'YXZ'));
    if (pn > 0.001) b[B.torso].quaternion.slerp(_q.setFromEuler(_eu.set(0.17, 0, -Math.sin(ph) * 0.10 * mv, 'YXZ')), pn); else if (cb > 0.01) b[B.torso].quaternion.multiply(_q.setFromEuler(_eu.set(-0.42 * cb, 0, 0)));
    b[B.chest].quaternion.setFromEuler(_eu.set(-lean * 0.25 + pitch * 0.22 + breathe * 0.008 - aim * 0.05 - relW * 0.05 + kick * 0.05, blade * 0.65 - twist * 0.9 - stand * 0.4, 0, 'YXZ'));
    if (pn > 0.001) b[B.chest].quaternion.slerp(_q.setFromEuler(_eu.set(0.27 + pitch * 0.2 + breathe * 0.006, 0, -Math.sin(ph) * 0.08 * mv, 'YXZ')), pn);
    b[B.chest].position.y = CHEST_Y - TORSO_Y + breathe * 0.0018;
    // chest in body space
    const M = _m2.compose(P.position, P.quaternion, ONE); for (const i of [B.torso, B.chest]) M.multiply(_m.compose(b[i].position, b[i].quaternion, ONE));
    const chestM = (this._cm ||= new THREE.Matrix4()).copy(M), chestQ = (this._cq ||= new THREE.Quaternion()).setFromRotationMatrix(M);
    // head stays level on the target; it drops to the sights when aiming and looks down to reload
    _q.setFromEuler(_eu.set((s.pitch || 0) * 0.85 - aim * 0.03 - relW * 0.38 + Math.sin(t * 0.6) * 0.02 * rest, Math.sin(t * 0.37 + 1) * 0.16 * rest * (1 - mv) - relW * 0.10, aim * (G.pistol ? 0.03 : 0.13) * (1 - relW), 'YXZ'));
    b[B.head].position.set(0.024 * aim * (1 - relW), HEAD_Y - CHEST_Y - 0.03 * aim, 0.004 - 0.035 * aim);
    b[B.head].quaternion.copy(chestQ).invert().multiply(_q);

    // ---- the gun: shouldered, carried low, or across the chest at a run
    const sh = _a.set(0.108, 0.262, -0.055).applyMatrix4(chestM), g = this.gun, sw = Math.sin(ph), aimP = (s.pitch || 0) * aim;
    if (G.pistol) g.position.set(mix(0.10, 0.02, aim), sh.y + mix(-0.17, 0.115, aim), -mix(0.27, 0.49, aim) + P.position.z);
    else g.position.set(sh.x - 0.018 * aim, sh.y + mix(-0.075, 0.088, aim), sh.z - G.back * mix(0.93, 1, aim));
    // turning about the shoulder keeps the butt in place
    const rx = aimP - rest * 0.52 - carry * 0.42 + kick * 0.10 + breathe * 0.004, ry = rest * 0.34 + carry * 0.85, rz = carry * 0.30 + rest * 0.12;
    _q.setFromEuler(_eu.set(rx, ry + sw * 0.06 * carry, rz + sw * 0.05 * carry, 'YXZ'));
    const piv = _b.set(0, 0.0, G.pistol ? 0.40 : G.back), off = _c.copy(piv).applyQuaternion(_q); g.position.add(piv).sub(off); g.quaternion.copy(_q);
    g.position.x += carry * 0.075; g.position.y += carry * -0.045 + Math.abs(sw) * 0.016 * carry; g.position.z += carry * -0.075 - 0.02 * rest + kick * 0.035;

    if (pn > 0.001) { // propped on the elbows, butt in the shoulder
      _q.setFromEuler(_eu.set((s.pitch || 0) + kick * 0.05, Math.sin(ph) * 0.10 * mv, Math.sin(ph) * 0.16 * mv + 0.12 * mv, 'YXZ'));
      _d.set(sh.x - 0.05, sh.y + (G.pistol ? 0.07 : 0.055), sh.z - (G.pistol ? 0.42 : G.back * 0.97) + 0.03).lerp(g.position, 1 - pn); g.position.copy(_d); g.quaternion.slerp(_q, pn);
    }

    // ---- reloading uses the same choreography as the first-person view
    const md = this.model, o = this.pose; let left = G.fit.left, inHand = false;
    if (s.reload >= 0) {
      this.posed = true; o.gun.fill(0);
      if (md.reload === 'shell' || md.reload === 'break') { const q = s.reload * 4; if (md.barrels) md.barrels.rotation.x = 0; shellPose(md, sstep(0, 0.12, s.reload) * (1 - sstep(0.9, 1, s.reload)), s.reload < 0.92 && s.reload > 0.05 && !md.barrels ? q % 1 : -1, o); }
      else reloadPose(md, s.reload, !!s.empty, o);
      _q.setFromEuler(_eu.set(o.gun[3] * 0.7 - 0.12, o.gun[4] * 0.8 + 0.10, o.gun[5] * 0.75, 'XYZ')); g.quaternion.multiply(_q);
      g.position.x += o.gun[0] * 0.6 - 0.02; g.position.y += o.gun[1] * 0.6 - 0.03; g.position.z += o.gun[2] - 0.05;
      if (o.left.on) { left = o.left; inHand = o.left.pose && md.mag.visible && o.left.pos.distanceTo(_d.copy(G.fit.mag.pos).applyEuler(md.mag.rotation).add(md.mag.position)) < 0.05; }
    } else if (this.posed) { this.posed = false; this.mag.position.copy(md.magHome); this.mag.rotation.copy(md.magHomeRot); this.mag.visible = G.magIdle; }
    this.handL.visible = !inHand; this.handM.visible = inHand;
    if (cb > 0.02) { // left hand flat on the ledge
      this._sill ||= { pos: V(), rot: new THREE.Quaternion() }; this._sillQ ||= handQuat([0, 0, -1], [0, -1, 0]); _q2.copy(g.quaternion).invert();
      this._sill.pos.set(-0.24, 0.62, -0.42).sub(g.position).applyQuaternion(_q2).lerp(left.pos, 1 - cb); this._sill.rot.copy(_q2).multiply(this._sillQ).slerp(left.rot, 1 - cb); left = this._sill;
    }
    if (!s.wheel !== !this.wheeled) { this.wheeled = !!s.wheel; this.gunBody.visible = !s.wheel; this.mag.visible = !s.wheel && G.magIdle; }
    if (s.wheel) { // both hands on the wheel, the gun put away
      const W = (this._wheel ||= { l: { pos: V(), rot: handQuat([0.25, 0.3, -1], [1, -0.15, 0]) }, r: { pos: V(), rot: handQuat([-0.25, 0.3, -1], [-1, -0.15, 0]) } }), a = (s.steer || 0) * 0.7, [wx, wy, wz] = s.wheel;
      g.position.set(0, 0, 0); g.quaternion.identity(); W.l.pos.set(wx - Math.cos(a) * 0.17, wy - Math.sin(a) * 0.12, wz + 0.05); W.r.pos.set(wx + Math.cos(a) * 0.17, wy + Math.sin(a) * 0.12, wz + 0.05); left = W.l;
    }
    for (const h of [this.handL, this.handM]) { h.position.copy(left.pos); h.quaternion.copy(left.rot); }
    const right = s.wheel ? this._wheel.r : o.right.on && s.reload >= 0 ? o.right : G.fit.right; this.handR.position.copy(right.pos); this.handR.quaternion.copy(right.rot);

    // ---- arms follow the hands
    const wr = (this._w ||= V());
    wr.copy(right.pos).applyQuaternion(g.quaternion).add(g.position); this.arm(1, wr, chestM, chestQ, _pole.set(0.75, -1, 0.35));
    wr.copy(left.pos).applyQuaternion(g.quaternion).add(g.position); this.arm(-1, wr, chestM, chestQ, _pole.set(-0.45, -1, 0.1));
    this.drop = PELVIS_Y - P.position.y;
  }

  // Falling after a fatal hit. t: seconds since, dir: +1 forwards, -1 backwards
  // how big the head is drawn
  wear(k = 1) { this.bones[B.head].scale.setScalar(k); }
  die(t, dir) {
    const b = this.bones, P = b[B.pelvis];
    this.drop ||= 0; if (!this.dead) {
      const w = (o) => ({ p: o.position.clone(), q: o.quaternion.clone() });
      this.dead = { from: b.map(w), gun: w(this.gun), side: Math.random() < 0.5 ? -1 : 1, r: Array.from({ length: 6 }, Math.random) };
      if (this.posed) { this.mag.visible = this.G.magIdle; this.mag.position.copy(this.model.magHome); this.mag.rotation.copy(this.model.magHomeRot); }
      this.handL.visible = this.handR.visible = this.handM.visible = false;
      this.handL.visible = true; this.group.add(this.handL, this.handR); this.handR.visible = true;
    }
    const D = this.dead, r = D.r, sd = D.side;
    // knees give first, then the body tips, lands, bounces a little and goes limp
    const buckle = sstep(0, 0.32, t), tip = Math.pow(clamp((t - 0.10) / 0.62), 1.9), hit = clamp((t - 0.72) / 0.35), limp = sstep(0.05, 0.75, t), settle = Math.sin(hit * Math.PI) * (1 - hit) * 0.07;
    const set = (i, x, y, z, k) => { b[i].quaternion.copy(D.from[i].q).slerp(_q.setFromEuler(_eu.set(x, y, z, 'YXZ')), k); };
    const ground = 0.13, height = mix(PELVIS_Y - this.drop, 0.56, buckle * (1 - tip) + tip) * (1 - tip) + ground * tip + settle;
    P.position.set(D.from[0].p.x + sd * 0.05 * tip, Math.min(D.from[0].p.y, height), D.from[0].p.z - dir * mix(0.05, 0.52, tip));
    // facing down for a forward fall, up for a backward one, turned slightly to one side
    P.quaternion.copy(D.from[0].q).slerp(_q.setFromEuler(_eu.set(-dir * (Math.PI / 2 - 0.05) , sd * 0.30 * tip, sd * (0.10 + r[0] * 0.22), 'YXZ')), Math.max(buckle * 0.18, tip));
    const flex = buckle * (1 - tip * 0.75), F = dir > 0, loose = sstep(0.04, 0.55, tip);
    // boots stay planted while the knees give, then the legs go slack
    for (const s of [-1, 1]) {
      const L = s < 0 ? B.legL : B.legR, k = s < 0 ? r[1] : r[2];
      if (!D['f' + s]) { _m.identity(); for (const i of [0, L, L + 1]) _m.multiply(_m2.compose(D.from[i].p, D.from[i].q, ONE)); D['f' + s] = V().copy(b[L + 2].position).applyMatrix4(_m); }
      const f = D['f' + s]; this.leg(s, f.x, Math.max(ANKLE_Y, f.y * (1 - buckle) + ANKLE_Y * buckle), f.z, 0, 0.25, 0.2);
      const limb3 = [[(F ? 0.03 : 0.2 + k * 0.3), 0.1 * -s, s * (0.10 + k * 0.18)], [-(0.18 + k * 0.45), 0, 0], [-0.5, 0.35 * -s, 0]];
      for (let i = 0; i < 3; i++) b[L + i].quaternion.slerp(_q.setFromEuler(_eu.set(...limb3[i], 'YXZ')), loose);
    }
    // whatever is lowest rests on the ground instead of sinking through it
    let low = 0;
    for (const L of [B.legL, B.legR]) {
      _m.compose(P.position, P.quaternion, ONE);
      for (let i = 0; i < 3; i++) { _m.multiply(_m2.compose(b[L + i].position, b[L + i].quaternion, ONE)); if (i) low = Math.max(low, (i === 1 ? 0.075 : 0.07) - _m.elements[13]); }
      low = Math.max(low, 0.03 - _a.set(0, -0.05, -0.14).applyMatrix4(_m).y, 0.03 - _a.set(0, -0.06, 0.06).applyMatrix4(_m).y);
    }
    P.position.y += low;
    set(B.torso, (F ? 0.05 : -0.05) - 0.3 * flex, 0.12 * sd * tip, 0.06 * sd * tip, limp); set(B.chest, -0.22 * flex + (F ? 0.06 : 0.02) * tip, 0.1 * sd * tip, 0, limp); set(B.head, F ? 0.25 : 0.12, sd * (0.4 + r[3] * 0.5) * tip, 0.12 * sd * tip, limp);
    // arms drop from the gun and trail behind the fall
    const M = _m2.compose(P.position, P.quaternion, ONE); for (const i of [B.torso, B.chest]) M.multiply(_m.compose(b[i].position, b[i].quaternion, ONE));
    const cm = (this._cm ||= new THREE.Matrix4()).copy(M), cq = (this._cq ||= new THREE.Quaternion()).setFromRotationMatrix(M), w = (this._w ||= V()); // a player who was already down when you joined has never been posed
    for (const s of [-1, 1]) {
      const h = s < 0 ? this.handL : this.handR, k = s < 0 ? r[4] : r[5], start = (this._ws ||= {})[s] ||= V();
      if (!D['w' + s]) { D['w' + s] = V().copy(h.position).applyQuaternion(D.gun.q).add(D.gun.p); D['q' + s] = D.gun.q.clone().multiply(h.quaternion); }
      start.copy(D['w' + s]); w.set(s * (0.40 + k * 0.10), 0.12 + k * 0.30, (F ? -0.04 : 0.03)).applyMatrix4(cm); w.lerpVectors(start, w, sstep(0, 0.6, t)); w.y = Math.max(0.045, w.y);
      this.arm(s, w, cm, cq, _pole.set(s, -0.2, F ? -0.3 : 0.6).applyQuaternion(cq)); h.position.copy(w);
      _e.set(0, 0, -1).applyQuaternion(b[s < 0 ? B.foreL : B.foreR].quaternion).applyQuaternion(cq); aimQuat(_e, _d.set(0, F ? 1 : 1, 0.15), _q); h.quaternion.copy(D['q' + s]).slerp(_q, sstep(0, 0.5, t));
    }
    // the gun slips out of the hands and lands flat beside the body
    const gd = clamp((t - 0.08) / 0.55), g = this.gun, land = V(0.42 * sd, 0.035, D.gun.p.z * 0.5 - dir * 0.25);
    g.position.lerpVectors(D.gun.p, land, gd); g.position.y = mix(D.gun.p.y, land.y, gd * gd) + Math.sin(clamp((t - 0.63) / 0.2) * Math.PI) * 0.03;
    g.quaternion.copy(D.gun.q).slerp(_q.setFromEuler(_eu.set(0, 0.7 * sd, 1.5 * sd, 'YXZ')), sstep(0, 1, gd));
  }
  // back on their feet: hands return to the gun
  revive() { this.gun.add(this.handR, this.handL); this.reset(); this.handR.visible = this.handL.visible = true; }
}
// orientation of a leg bone: -Y runs along dir, the front of the knee looks towards face
const _bx = V(), _by = V(), _bz = V();
function boneDown(dir, face, out) {
  _by.copy(dir).normalize().negate(); _bz.copy(face).negate(); _bz.addScaledVector(_by, -_bz.dot(_by));
  if (_bz.lengthSq() < 1e-6) _bz.set(0, 0, 1); _bz.normalize(); _bx.crossVectors(_by, _bz);
  return out.setFromRotationMatrix(_m.makeBasis(_bx, _by, _bz));
}

// shared with the other figures that use this skeleton
export { B, makeBones, buildBody, soldierGun, HEAD_AT, HEAD_SCALE, SHOULDER, ELBOW, WRIST, FORE_DIR, PELVIS_Y, TORSO_Y, CHEST_Y, HEAD_Y, ANKLE_Y, KNEE_Y, boneDown };

// Gloved hands and sleeved arms. One smooth skinned hand with fifteen finger joints is
// sculpted once, fitted around each weapon by closing every finger until it touches, and
// carried by arms that reach from the shoulders.
import * as THREE from 'three';
import { FIELD_CAMO } from './cloth.js';
import { MAT, normalFrom } from './gunparts.js';
import { limb, ellipsoid, smin, sstep, clamp, mix, polygonize, toGeometry, occlusion, solveElbow } from './sdf.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const RAD = Math.PI / 180;

// ---------------------------------------------------------------- anatomy
// Right hand, palm down: fingers along -Z, back of the hand +Y, thumb towards -X, wrist at 0.
const FINGERS = [
  { at: [-0.0300, 0.001, -0.0900], len: [0.0425, 0.0265, 0.0215], r: [0.0112, 0.0103, 0.0096, 0.0083], splay: 9 },
  { at: [-0.0088, 0.004, -0.0950], len: [0.0465, 0.0305, 0.0225], r: [0.0115, 0.0106, 0.0098, 0.0085], splay: 1.5 },
  { at: [0.0126, 0.002, -0.0895], len: [0.0430, 0.0285, 0.0220], r: [0.0110, 0.0102, 0.0094, 0.0081], splay: -6 },
  { at: [0.0325, -0.003, -0.0800], len: [0.0335, 0.0210, 0.0195], r: [0.0099, 0.0090, 0.0083, 0.0072], splay: -15 }
];
const THUMB = { at: [-0.0200, -0.0070, -0.0200], dir: V(-0.55, -0.26, -0.79).normalize(), curl: V(0.72, -0.66, 0), len: [0.0460, 0.0345, 0.0265], r: [0.0152, 0.0130, 0.0116, 0.0098] };
const FOREARM = 0.262, UPPER = 0.29;
const HAND = 1, FIRST = 2, THUMB0 = 14, NB = 17;

// joint angles, degrees: four fingers of [spread, knuckle, middle, tip], then the thumb's
// [away from palm, across palm, base, middle, tip]
const pose = (i, m, r, p, t) => Float32Array.from([...i, ...m, ...r, ...p, ...t]);
export const POSES = {
  relaxed: pose([2, 22, 30, 16], [0, 27, 35, 18], [0, 32, 38, 20], [-1, 36, 40, 20], [0, 8, 6, 14, 16]),
  open: pose([5, 8, 14, 8], [0, 10, 17, 9], [-3, 14, 20, 10], [-7, 18, 24, 12], [-12, -8, 0, 6, 8]),
  flat: pose([0, 2, 5, 3], [0, 2, 5, 3], [0, 3, 6, 4], [0, 4, 8, 5], [2, 0, 4, 8, 6]),
  fist: pose([0, 72, 88, 45], [0, 76, 92, 48], [0, 80, 92, 48], [0, 82, 90, 46], [10, 40, 18, 32, 40]),
  hook: pose([1, 38, 74, 34], [0, 42, 78, 36], [0, 58, 84, 40], [0, 66, 84, 40], [6, 26, 10, 26, 34]),
  pinch: pose([-1, 46, 44, 20], [0, 52, 50, 24], [0, 64, 62, 30], [0, 70, 66, 32], [2, 34, 12, 14, 18]),
  over: pose([2, 58, 44, 20], [0, 60, 46, 22], [0, 62, 46, 22], [0, 64, 46, 22], [-6, 26, 10, 16, 14]),
  press: pose([2, 26, 34, 18], [0, 30, 38, 20], [0, 38, 44, 22], [0, 44, 46, 24], [4, 20, 6, 4, -6])
};

// ---------------------------------------------------------------- skeleton
function buildBones(side) {
  const S = side, bones = Array.from({ length: NB }, () => new THREE.Bone());
  const rest = bones.map(() => new THREE.Quaternion());
  bones[0].add(bones[1]);
  FINGERS.forEach((f, i) => {
    const b = FIRST + i * 3;
    bones[HAND].add(bones[b]); bones[b].add(bones[b + 1]); bones[b + 1].add(bones[b + 2]);
    bones[b].position.set(f.at[0] * S, f.at[1], f.at[2]);
    rest[b].setFromAxisAngle(V(0, 1, 0), f.splay * RAD * S);
    bones[b + 1].position.z = -f.len[0]; bones[b + 2].position.z = -f.len[1];
  });
  bones[HAND].add(bones[THUMB0]); bones[THUMB0].add(bones[THUMB0 + 1]); bones[THUMB0 + 1].add(bones[THUMB0 + 2]);
  bones[THUMB0].position.set(THUMB.at[0] * S, THUMB.at[1], THUMB.at[2]);
  const z = THUMB.dir.clone().multiply(V(S, 1, 1)).negate(), y = THUMB.curl.clone().multiply(V(S, 1, 1)); y.addScaledVector(z, -y.dot(z)).normalize().negate();
  rest[THUMB0].setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(y, z), y, z));
  bones[THUMB0 + 1].position.z = -THUMB.len[0]; bones[THUMB0 + 2].position.z = -THUMB.len[1];
  bones.forEach((b, i) => b.quaternion.copy(rest[i]));
  return { bones, rest };
}
const _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
// bends the finger joints; the bind pose is splayed so the splay is taken out first
function applyPose(h, p) {
  const S = h.side;
  for (let i = 0; i < 4; i++) {
    const b = FIRST + i * 3, o = i * 4;
    h.bones[b].quaternion.setFromAxisAngle(Y, (p[o] + FINGERS[i].splay * 0.22) * RAD * S).multiply(_q1.setFromAxisAngle(X, -p[o + 1] * RAD));
    h.bones[b + 1].quaternion.setFromAxisAngle(X, -p[o + 2] * RAD); h.bones[b + 2].quaternion.setFromAxisAngle(X, -p[o + 3] * RAD);
  }
  h.bones[THUMB0].quaternion.copy(h.rest[THUMB0]).multiply(_q1.setFromAxisAngle(Y, -p[16] * RAD * S)).multiply(_q2.setFromAxisAngle(X, -p[17] * RAD)).multiply(_q3.setFromAxisAngle(Z, p[17] * 0.35 * RAD * S)).multiply(_q1.setFromAxisAngle(X, -p[18] * RAD));
  h.bones[THUMB0 + 1].quaternion.setFromAxisAngle(X, -p[19] * RAD); h.bones[THUMB0 + 2].quaternion.setFromAxisAngle(X, -p[20] * RAD);
}

// ---------------------------------------------------------------- the glove
const col = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const GLOVE = { back: col(0x5d543f), palm: col(0x3f3426), tip: col(0x4a3d2b), pad: col(0x2a2824), strap: col(0x1a1b1c), seam: 0.55 };

const geoCache = new Map();
function handGeometry(side, h) {
  const key = side + ':' + h;
  if (geoCache.has(key)) return geoCache.get(key);
  if (side < 0) { const g = mirror(handGeometry(1, h)); geoCache.set(key, g); return g; }
  // finger segments in the bind pose
  const segs = [], bonesOf = [];
  const chain = (at, dir, up, len, r, first) => {
    const a = V(...at), lat = V().crossVectors(dir, up).normalize(), out = [];
    len.forEach((l, j) => { const b = a.clone().addScaledVector(dir, l); out.push({ a: a.clone(), dir, up, lat, l, r0: r[j], r1: r[j + 1], bone: first + j, f: limb(a.x, a.y, a.z, b.x, b.y, b.z, r[j], r[j + 1]), end: j === 2 }); a.copy(b); });
    segs.push(out); bonesOf.push(first);
  };
  FINGERS.forEach((f, i) => { const s = f.splay * RAD; chain(f.at, V(-Math.sin(s), 0, -Math.cos(s)), V(0, 1, 0), f.len, f.r, FIRST + i * 3); });
  { const up = THUMB.curl.clone().addScaledVector(THUMB.dir, -THUMB.curl.dot(THUMB.dir)).normalize().negate(); chain(THUMB.at, THUMB.dir, up, THUMB.len, THUMB.r, THUMB0); }
  const palmParts = FINGERS.map((f) => limb(f.at[0] * 0.5, -0.001, -0.014, f.at[0], f.at[1] - 0.0015, f.at[2] + 0.004, 0.0142, f.r[0] + 0.0012));
  palmParts.push(ellipsoid(0.002, -0.004, -0.055, 0.039, 0.0135, 0.044), limb(0.017, -0.006, -0.012, 0.0335, -0.0075, -0.056, 0.014, 0.0118), limb(-0.012, -0.007, -0.012, -0.030, -0.011, -0.044, 0.0145, 0.0135));
  const wrist = limb(0, 0, 0.075, 0, 0, -0.012, 0.0268, 0.0222);
  // one finger: tapered segments, thicker joints, a flatter pad under the tip, crease grooves inside each joint
  const finger = (c, x, y, z) => {
    let d = 1;
    for (const s of c) {
      let e = s.f(x, y, z);
      const px = x - s.a.x, py = y - s.a.y, pz = z - s.a.z, t = (px * s.dir.x + py * s.dir.y + pz * s.dir.z) / s.l;
      if (e < 0.006 && t > -0.3 && t < 1.3) {
        const u = px * s.up.x + py * s.up.y + pz * s.up.z;
        // padded ribs along the back of the finger
        if (u > 0) e -= 0.0011 * sstep(0.2, 0.3, t) * (1 - sstep(0.7, 0.8, t)) * sstep(0.35, 0.75, u / s.r0) * (s.end ? 0.4 : 1);
        else e += 0.0011 * Math.exp(-(((t - 0.02) * s.l / 0.0022) ** 2)) * sstep(0.1, 0.8, -u / s.r0);
        if (s.end) e -= 0.0012 * Math.exp(-(((t - 0.62) / 0.35) ** 2)) * sstep(0.1, 0.9, -u / s.r0);
      }
      d = smin(d, e, 0.0035);
    }
    return d;
  };
  const palm = (x, y, z) => {
    let d = wrist(x * 0.8, y, z) * 0.95;
    // fabric gathers where the wrist bends, then the strap and the cuff
    if (z > -0.02) {
      d += 0.0011 * Math.sin(z * 620 + Math.sin(Math.atan2(y, x) * 2 + 1) * 1.6) * Math.exp(-(((z - 0.004) / 0.012) ** 2));
      d -= 0.0024 * sstep(0.0195, 0.0205, z) * (1 - sstep(0.0415, 0.0425, z)) + 0.0014 * sstep(0.055, 0.058, z);
    }
    for (const p of palmParts) d = smin(d, p(x, y, z), 0.013);
    return d;
  };
  const fn = (x, y, z) => {
    let d = palm(x, y, z);
    for (let i = 0; i < 4; i++) d = smin(d, finger(segs[i], x, y, z), 0.0055);
    return smin(d, finger(segs[4], x, y, z), 0.011);
  };
  const m = polygonize(fn, [-0.092, -0.056, -0.212, 0.066, 0.034, 0.072], h);
  const tmp = { t: 0, u: 0, v: 0, i: 0, s: null };
  const nearest = (x, y, z) => {
    let best = 1; tmp.s = null;
    for (let i = 0; i < 5; i++) for (const s of segs[i]) { const e = s.f(x, y, z); if (e < best) { best = e; tmp.s = s; tmp.i = i; } }
    const s = tmp.s, px = x - s.a.x, py = y - s.a.y, pz = z - s.a.z;
    tmp.t = px * s.dir.x + py * s.dir.y + pz * s.dir.z; tmp.u = px * s.up.x + py * s.up.y + pz * s.up.z; tmp.v = px * s.lat.x + py * s.lat.y + pz * s.lat.z;
    return best;
  };
  const g = toGeometry(m, 0.035, (_, x, y, z, nx, ny, nz) => {
    const df = nearest(x, y, z), s = tmp.s, i = tmp.i, thumb = i === 4;
    // ---- weights
    const b = [], w = [];
    const chn = segs[i], base = chn[0], px = x - base.a.x, py = y - base.a.y, pz = z - base.a.z, along = px * base.dir.x + py * base.dir.y + pz * base.dir.z;
    let own = thumb ? sstep(-0.004, 0.026, along) * (1 - sstep(0.004, 0.016, df)) : sstep(-0.011, 0.009, along) * (1 - sstep(0.004, 0.012, df));
    const fore = sstep(-0.006, 0.024, z);
    if (own > 0.001) {
      const k1 = sstep(-0.0075, 0.0075, along - base.l), k2 = sstep(-0.0065, 0.0065, along - base.l - chn[1].l);
      b.push(base.bone, base.bone + 1, base.bone + 2); w.push(own * (1 - k1), own * k1 * (1 - k2), own * k1 * k2);
      b.push(HAND); w.push(1 - own);
    } else { b.push(HAND, 0); w.push(1 - fore, fore); }
    // ---- colour
    const onFinger = df < 0.004 && (thumb ? along > 0.02 : along > 0.004), up = onFinger ? tmp.u / s.r0 : ny;
    let c = up > -0.12 ? GLOVE.back : GLOVE.palm;
    let k = 1;
    if (onFinger) {
      const t = tmp.t / s.l;
      if (s.end && t > 0.12) c = GLOVE.tip;
      if (up > 0.5 && t > 0.24 && t < 0.76 && !s.end) c = GLOVE.pad;
      k = 1 - (1 - GLOVE.seam) * Math.exp(-(((up + 0.12) / 0.16) ** 2)) * (s.end && t > 0.7 ? 0 : 1);
    } else if (z < 0.018) k = 1 - (1 - GLOVE.seam) * 0.8 * Math.exp(-(((ny + 0.12) / 0.14) ** 2));
    if (z > 0.0195 && z < 0.0425) { c = GLOVE.strap; k = 1; }
    const ao = 0.42 + 0.58 * occlusion(fn, x, y, z, nx, ny, nz, 0.008);
    k *= ao;
    return { c: [c[0] * k, c[1] * k, c[2] * k], b, w };
  });
  geoCache.set(key, g);
  return g;
}
function mirror(g) {
  const o = g.clone();
  for (const k of ['position', 'normal']) { const a = o.attributes[k]; for (let i = 0; i < a.count; i++) a.setX(i, -a.getX(i)); }
  const x = o.index.array;
  for (let i = 0; i < x.length; i += 3) { const t = x[i + 1]; x[i + 1] = x[i + 2]; x[i + 2] = t; }
  return o;
}
// moulded knuckle guard and hand-back plate, rigid with the hand
function guardGeometry(side) {
  const key = 'guard' + side;
  if (geoCache.has(key)) return geoCache.get(key);
  if (side < 0) { const g = mirror(guardGeometry(1)); geoCache.set(key, g); return g; }
  const knobs = FINGERS.map((f) => ellipsoid(f.at[0], f.at[1] + f.r[0] * 0.62, f.at[2] + 0.003, 0.0098, 0.0072, 0.0125));
  const bar = limb(-0.028, 0.0075, -0.082, 0.029, 0.0045, -0.073, 0.0058, 0.0052);
  const fn = (x, y, z) => { let d = bar(x, y, z); for (const k of knobs) d = smin(d, k(x, y, z), 0.004); return d; };
  const m = polygonize(fn, [-0.048, -0.008, -0.112, 0.048, 0.024, -0.03], 0.0019);
  const g = toGeometry(m, 0.02, (_, x, y, z, nx, ny, nz) => { const k = 0.5 + 0.5 * occlusion(fn, x, y, z, nx, ny, nz, 0.005); return { c: [k, k, k] }; });
  geoCache.set(key, g); return g;
}

// ---------------------------------------------------------------- sleeve
// Loose jacket sleeve, elbow at 0: forearm towards -Z, upper arm towards +Z.
const ridge = (x) => { const s = Math.abs(Math.sin(x)); return 1 - s * s * (3 - 2 * s); };
function sleeveGeometry(rings = 96, seg = 40) {
  const key = 'sleeve' + rings;
  if (geoCache.has(key)) return geoCache.get(key);
  const z0 = -(FOREARM - 0.036), z1 = 0.3, P = [], C = [], U = [], B = [], W = [], idx = [];
  const radius = (z) => mix(0.0368, 0.0478, sstep(z0, -0.09, z)) + 0.004 * sstep(-0.08, 0.02, z) + 0.006 * sstep(0.02, 0.2, z);
  const disp = (a, z) => {
    const cuff = Math.exp(-(((z - z0 - 0.045) / 0.028) ** 2)), elbow = Math.exp(-(((z - 0.005) / 0.075) ** 2));
    const f1 = ridge(z * 52 + 1.25 * Math.sin(a + 0.6) + 0.5 * Math.sin(a * 2 + 2)), f2 = ridge(z * 34 - 1.5 * Math.sin(a - 1.1) + 1.2), f3 = ridge(z * 16 + a * 1.0 + 0.7);
    return f1 * (0.0044 * cuff + 0.0062 * elbow) + f2 * (0.0018 + 0.003 * elbow) + f3 * 0.0022 - 0.0035;
  };
  const hem = z0 + 0.024;
  for (let i = 0; i <= rings; i++) {
    // two extra rings turn the cuff inwards so it reads as thick cloth
    const t = Math.max(0, i - 3) / (rings - 3), z = i < 3 ? z0 + [0.012, 0.0, -0.0015][i] : z0 + (z1 - z0) * t;
    for (let j = 0; j <= seg; j++) {
      const a = (j / seg) * Math.PI * 2, body = sstep(hem - 0.002, hem + 0.012, z), d = disp(a, z) * body;
      let r = radius(z) + d + (z < hem ? 0.0022 : 0.0022 * (1 - sstep(hem, hem + 0.003, z)));
      if (i < 3) r = [0.029, 0.0325, 0.0372][i];
      const stitch = Math.exp(-(((z - hem + 0.004) / 0.0011) ** 2)) + Math.exp(-(((z - z0 - 0.004) / 0.0011) ** 2));
      r -= stitch * 0.0008;
      P.push(Math.cos(a) * r * 1.04, Math.sin(a) * r * 0.97, z);
      const k = (i < 2 ? 0.3 : 1) * (0.62 + 0.38 * clamp((d + 0.004) / 0.006 + (1 - body))) * (1 - stitch * 0.3);
      C.push(k, k, k); U.push((j / seg), z / 0.3);
      const up = sstep(-0.05, 0.05, z); B.push(0, 1, 0, 0); W.push(1 - up, up, 0, 0);
    }
  }
  const n = seg + 1;
  for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { const a = i * n + j; idx.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(B, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(W, 4));
  g.setIndex(idx); g.computeVertexNormals();
  // weld the shading across the seam
  const N = g.attributes.normal, a = V(), b = V();
  for (let i = 0; i <= rings; i++) { a.fromBufferAttribute(N, i * n); b.fromBufferAttribute(N, i * n + seg); a.add(b).normalize(); N.setXYZ(i * n, a.x, a.y, a.z); N.setXYZ(i * n + seg, a.x, a.y, a.z); }
  geoCache.set(key, g); return g;
}

let mats = null;
function materials() {
  if (mats) return mats;
  const rep = (t, x, y = x) => { const c = t.clone(); c.repeat.set(x, y); c.needsUpdate = true; return c; };
  mats = {
    glove: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0, normalMap: normalFrom('leather', 0.55), envMapIntensity: 0.6 }),
    guard: new THREE.MeshStandardMaterial({ color: 0x2a2b2d, vertexColors: true, roughness: 0.5, normalMap: normalFrom('stipple', 0.5), envMapIntensity: 0.9 }),
    sleeve: new THREE.MeshStandardMaterial({ map: FIELD_CAMO(), color: 0xbfb79c, vertexColors: true, roughness: 0.96, normalMap: rep(normalFrom('weave', 0.45), 16, 18), envMapIntensity: 0.45 })
  };
  return mats;
}

// ---------------------------------------------------------------- live hand
export class Hand {
  constructor(side, group, detail) {
    this.side = side; this.group = group;
    Object.assign(this, buildBones(side));
    this.bones[0].updateMatrixWorld(true);
    const M = materials();
    this.mesh = new THREE.SkinnedMesh(handGeometry(side, detail), M.glove);
    this.mesh.bind(new THREE.Skeleton(this.bones), new THREE.Matrix4());
    this.mesh.frustumCulled = false;
    // the wrist bone carries the hand; the forearm bone follows the arm
    this.root = this.bones[HAND]; this.fore = this.bones[0];
    const guard = new THREE.Mesh(guardGeometry(side), M.guard); guard.frustumCulled = false; this.root.add(guard);
    this.elbow = new THREE.Bone(); this.upper = new THREE.Bone();
    this.sleeve = new THREE.SkinnedMesh(sleeveGeometry(), M.sleeve);
    this.sleeve.bind(new THREE.Skeleton([this.elbow, this.upper], [new THREE.Matrix4(), new THREE.Matrix4()]), new THREE.Matrix4());
    this.sleeve.frustumCulled = false;
    if (side < 0) this.fore.add(watch());
    // forearm and hand are independent in gun space, so the hand is not a child of the forearm here
    this.fore.remove(this.root);
    group.add(this.mesh, this.sleeve, this.fore, this.root, this.elbow, this.upper);
    this.pose = new Float32Array(21); this.setPose(POSES.relaxed);
    this.shoulder = V(); this.elbowPos = V();
  }
  setPose(p) { this.pose.set(p); applyPose(this, this.pose); }
  // arm from a shoulder point to wherever the hand has been put
  solve(shoulder, pole) {
    const w = this.root.position;
    solveElbow(this.shoulder.copy(shoulder), w, UPPER, FOREARM, pole, this.elbowPos);
    const z = _a.subVectors(this.elbowPos, w).normalize(), x = _b.set(1, 0, 0).applyQuaternion(this.root.quaternion);
    x.addScaledVector(z, -x.dot(z)).normalize();
    this.fore.quaternion.setFromRotationMatrix(_m4.makeBasis(x, _c.crossVectors(z, x), z)); this.fore.position.copy(w);
    this.elbow.quaternion.copy(this.fore.quaternion); this.elbow.position.copy(this.elbowPos);
    _d.subVectors(this.shoulder, this.elbowPos).normalize();
    this.upper.position.copy(this.elbowPos); this.upper.quaternion.setFromUnitVectors(z, _d).multiply(this.fore.quaternion);
  }
  // point between thumb and index, or inside the curled index finger, in hand space
  holdPoint(p, kind) {
    const keep = this.pose.slice(), P = this.root.position.clone(), Q = this.root.quaternion.clone();
    this.setPose(p); this.root.position.set(0, 0, 0); this.root.quaternion.identity();
    const g = this.root.parent; g.remove(this.root); this.root.updateMatrixWorld(true);
    const a = V(0, 0, -0.012).applyMatrix4(this.bones[FIRST + 2].matrixWorld), b = V(0, 0, -0.012).applyMatrix4(this.bones[THUMB0 + 2].matrixWorld);
    const out = kind === 'hook' ? V(0, -0.011, -0.012).applyMatrix4(this.bones[FIRST + 1].matrixWorld).add(V(0, -0.011, -0.012).applyMatrix4(this.bones[FIRST + 4].matrixWorld)).multiplyScalar(0.5) : kind === 'tips' ? a.add(V(0, 0, -0.012).applyMatrix4(this.bones[FIRST + 5].matrixWorld)).multiplyScalar(0.5) : a.add(b).multiplyScalar(0.5);
    g.add(this.root); this.root.position.copy(P); this.root.quaternion.copy(Q); this.setPose(keep);
    return out;
  }
}
const _a = V(), _b = V(), _c = V(), _d = V(), _m4 = new THREE.Matrix4();
const PALM = [0.003, -0.0165, -0.066];

function watch() {
  const g = new THREE.Group(), z = 0.0255;
  const add = (geo, mat, x, y, zz, rx = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, zz); m.rotation.x = rx; m.frustumCulled = false; g.add(m); };
  const band = new THREE.TorusGeometry(0.0305, 0.0028, 8, 36); band.scale(1.17, 0.96, 3.0);
  add(band, MAT.rubber, 0, 0, z);
  add(new THREE.CylinderGeometry(0.0168, 0.0178, 0.0085, 28), MAT.dark, 0, 0.0325, z);
  add(new THREE.TorusGeometry(0.0158, 0.0016, 8, 28), MAT.metal, 0, 0.0368, z, Math.PI / 2);
  add(new THREE.CylinderGeometry(0.0142, 0.0142, 0.0006, 24), new THREE.MeshStandardMaterial({ color: 0x0b1412, emissive: 0x1c5a40, emissiveIntensity: 0.35, roughness: 0.12, metalness: 0.2 }), 0, 0.0369, z);
  add(new THREE.CylinderGeometry(0.0022, 0.0022, 0.004, 8).rotateZ(Math.PI / 2), MAT.metal, 0.0185, 0.0325, z);
  return g;
}

// ---------------------------------------------------------------- closing a hand around something
// Triangles near the grip are sorted into small cells so contact tests stay cheap.
const CELL = 0.014, REACH = 0.017;
class Touch {
  constructor(centre, radius) { this.c = centre; this.r = radius; this.cells = new Map(); this.tris = []; this.balls = []; }
  add(mesh, toSpace) {
    const g = mesh.geometry, p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count;
    _m4.multiplyMatrices(toSpace, mesh.matrixWorld);
    const e = _m4.elements, c = this.c, R = this.r, T = new Float32Array(9);
    for (let i = 0; i < n; i += 3) {
      let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
      for (let k = 0; k < 3; k++) {
        const v = ix ? ix.getX(i + k) : i + k, x = p.getX(v), y = p.getY(v), z = p.getZ(v);
        const a = T[k * 3] = e[0] * x + e[4] * y + e[8] * z + e[12], b = T[k * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13], d = T[k * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
        if (a < x0) x0 = a; if (a > x1) x1 = a; if (b < y0) y0 = b; if (b > y1) y1 = b; if (d < z0) z0 = d; if (d > z1) z1 = d;
      }
      if (x1 < c.x - R || x0 > c.x + R || y1 < c.y - R || y0 > c.y + R || z1 < c.z - R || z0 > c.z + R) continue;
      const id = this.tris.push(T.slice()) - 1, f = (v, o) => Math.floor((clamp(v, o - R, o + R)) / CELL);
      for (let a = f(x0 - REACH, c.x); a <= f(x1 + REACH, c.x); a++) for (let b = f(y0 - REACH, c.y); b <= f(y1 + REACH, c.y); b++) for (let d = f(z0 - REACH, c.z); d <= f(z1 + REACH, c.z); d++) {
        const key = (a + 512) * 1048576 + (b + 512) * 1024 + d + 512; let l = this.cells.get(key); if (!l) this.cells.set(key, l = []); l.push(id);
      }
    }
  }
  dist(p) {
    let best = 1;
    for (const b of this.balls) { const d = Math.hypot(p.x - b[0], p.y - b[1], p.z - b[2]) - b[3]; if (d < best) best = d; }
    const l = this.cells.get((Math.floor(p.x / CELL) + 512) * 1048576 + (Math.floor(p.y / CELL) + 512) * 1024 + Math.floor(p.z / CELL) + 512);
    if (l) for (const i of l) { const d = triDist(p, this.tris[i]); if (d < best) best = d; }
    return best;
  }
}
const _tri = new THREE.Triangle(), _cp = V();
function triDist(p, t) { _tri.a.fromArray(t, 0); _tri.b.fromArray(t, 3); _tri.c.fromArray(t, 6); return _tri.closestPointToPoint(p, _cp).distanceTo(p); }

// hand orientation from the way the fingers point and the way the palm faces
export function handQuat(fingers, palm) {
  const z = V(...fingers).normalize().negate(), y = V(...palm).negate(); y.addScaledVector(z, -y.dot(z)).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(y, z), y, z));
}
const PALM_BALLS = [[-0.028, -0.001, -0.084, 0.0125], [-0.008, 0, -0.088, 0.0125], [0.013, -0.001, -0.083, 0.012], [0.031, -0.004, -0.074, 0.011], [-0.012, -0.004, -0.06, 0.0125], [0.012, -0.004, -0.056, 0.0125], [0.004, -0.004, -0.03, 0.0145], [0.026, -0.006, -0.034, 0.0125], [-0.027, -0.010, -0.042, 0.0135]];

// Puts the palm against the surface and closes each finger until it meets something.
function fit(hand, touch, at, quat, o = {}) {
  const S = hand.side, r = hand.root, n = V(0, -1, 0).applyQuaternion(quat), pt = V(), home = V(PALM[0] * S, PALM[1], PALM[2]).applyQuaternion(quat);
  r.quaternion.copy(quat);
  const from = o.from ?? 0.05, to = o.to ?? 0.03;
  let s = -from, found = false;
  for (; s < to; s += 0.002) {
    for (const b of PALM_BALLS) { pt.set(b[0] * S, b[1], b[2]).applyQuaternion(quat).add(at).sub(home).addScaledVector(n, s); if (touch.dist(pt) < b[3] - 0.0015) { found = true; break; } }
    if (found) break;
  }
  if (!found) s = 0;
  r.position.copy(at).sub(home).addScaledVector(n, s - 0.0005 - (o.gap || 0));
  const p = Float32Array.from(o.start || POSES.flat), par = r.parent; par.remove(r); r.updateMatrixWorld(true);
  const curl = (joint, slot, max, step, balls) => {
    const lim = p[slot] + max;
    for (; p[slot] < lim; p[slot] += step) {
      applyPose(hand, p); hand.bones[joint].updateWorldMatrix(true, true);
      let hit = false;
      for (const [bone, z, rad] of balls) { pt.set(0, 0, z).applyMatrix4(hand.bones[bone].matrixWorld); if (touch.dist(pt) < rad) { hit = true; break; } }
      if (hit) return true;
    }
    return false;
  };
  for (let i = 0; i < 4; i++) {
    if (o.skip?.includes(i)) continue;
    const f = FINGERS[i], b = FIRST + i * 3, k = i * 4, l = f.len, tight = 0.94;
    const c = o.max || [88, 100, 62];
    curl(b, k + 1, c[0], 4, [[b, -l[0] * 0.55, (f.r[0] + f.r[1]) / 2 * tight], [b + 1, 0, f.r[1] * tight]]);
    curl(b + 1, k + 2, c[1], 4, [[b + 1, -l[1] * 0.6, (f.r[1] + f.r[2]) / 2 * tight], [b + 2, 0, f.r[2] * tight]]);
    if (!curl(b + 2, k + 3, c[2], 4, [[b + 2, -l[2] * 0.55, f.r[2] * tight], [b + 2, -l[2], f.r[3] * tight]])) p[k + 3] = Math.min(p[k + 3], p[k + 2] * 0.62 + 6);
  }
  if (!o.keepThumb) {
    const b = THUMB0, l = THUMB.len;
    const t = o.thumb || [0, 0]; p[16] = t[0]; p[17] = t[1]; p[18] = 0; p[19] = 2; p[20] = 2;
    curl(b, 17, o.thumbMax ?? 60, 4, [[b, -l[0] * 0.8, 0.0115], [b + 1, 0, 0.0122], [b + 1, -l[1] * 0.6, 0.0115]]);
    curl(b + 1, 19, 48, 4, [[b + 1, -l[1] * 0.75, 0.0113], [b + 2, 0, 0.0109]]);
    curl(b + 2, 20, 50, 4, [[b + 2, -l[2] * 0.6, 0.0102], [b + 2, -l[2], 0.0092]]);
  }
  par.add(r);
  return { pos: r.position.clone(), rot: quat.clone(), pose: p };
}
// lays the index finger on a point (the trigger)
function reachIndex(hand, f, target) {
  const p = f.pose, par = hand.root.parent, r = hand.root; r.position.copy(f.pos); r.quaternion.copy(f.rot); par.remove(r);
  const tip = V(); let best = 1e9, pick = null;
  const test = (s, a, b) => {
    p[0] = s; p[1] = a; p[2] = b; p[3] = b * 0.45 + 4; applyPose(hand, p); r.updateMatrixWorld(true);
    const d = tip.set(0, -0.0085, -0.011).applyMatrix4(hand.bones[FIRST + 2].matrixWorld).distanceTo(target) + Math.abs(s) * 0.00004;
    if (d < best) { best = d; pick = [s, a, b]; }
  };
  for (let s = -14; s <= 26; s += 8) for (let a = -24; a <= 60; a += 12) for (let b = 4; b <= 100; b += 12) test(s, a, b);
  for (const st of [4, 1.5]) { const [s, a, b] = pick; for (const x of [-st, 0, st]) for (const y of [-st, 0, st]) for (const z of [-st, 0, st]) test(s + x, a + y, b + z); }
  test(...pick); par.add(r);
}
// lays the thumb on a point without letting it sink into the gun
function reachThumb(hand, touch, f, target) {
  const p = f.pose, r = hand.root, par = r.parent, tip = V(), q = V(); r.position.copy(f.pos); r.quaternion.copy(f.rot); par.remove(r);
  let best = 1e9, pick = null;
  const test = (v) => {
    for (let i = 0; i < 5; i++) p[16 + i] = v[i];
    applyPose(hand, p); r.updateMatrixWorld(true);
    let cost = tip.set(0, -0.004, -THUMB.len[2] * 0.8).applyMatrix4(hand.bones[THUMB0 + 2].matrixWorld).distanceTo(target);
    for (const [bone, z, rad] of [[0, -0.034, 0.0125], [1, 0, 0.0115], [1, -0.017, 0.0112], [2, 0, 0.0104], [2, -0.013, 0.0098], [2, -0.025, 0.0088]]) cost += Math.max(0, rad - 0.001 - touch.dist(q.set(0, 0, z).applyMatrix4(hand.bones[THUMB0 + bone].matrixWorld))) * 2.5;
    cost += Math.abs(v[0]) * 0.00004 + Math.abs(v[4] - 10) * 0.00005;
    if (cost < best) { best = cost; pick = v.slice(); }
  };
  for (let a = -45; a <= 45; a += 15) for (let b = -10; b <= 80; b += 15) for (let c = -10; c <= 30; c += 20) for (let d = 0; d <= 50; d += 16) test([a, b, c, d, 8]);
  for (const st of [7, 3]) for (let i = 0; i < 5; i++) for (const k of [-st, st, -st * 0.5, st * 0.5]) { const v = pick.slice(); v[i] += k; test(v); }
  test(pick); par.add(r);
}
function fingerBalls(hand, f, out = []) {
  const r = hand.root, par = r.parent; r.position.copy(f.pos); r.quaternion.copy(f.rot); applyPose(hand, f.pose); par.remove(r); r.updateMatrixWorld(true);
  const p = V(), S = hand.side;
  for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { const D = i < 4 ? FINGERS[i] : THUMB; for (const t of [0.1, 0.5, 0.9]) { p.set(0, 0, -D.len[j] * t).applyMatrix4(hand.bones[FIRST + i * 3 + j].matrixWorld); out.push([p.x, p.y, p.z, mix(D.r[j], D.r[j + 1], t)]); } }
  for (const b of PALM_BALLS) { p.set(b[0] * S, b[1], b[2]).applyMatrix4(r.matrixWorld); out.push([p.x, p.y, p.z, b[3]]); }
  par.add(r); return out;
}

// ---------------------------------------------------------------- arms on a gun
// Fits both hands to a finished gun model. Fits are remembered per gun and set of attachments.
const fits = new Map();
export function fitHands(L, R, m, key, pistol) {
  if (key && fits.has(key)) return fits.get(key);
  m.group.updateMatrixWorld(true);
  const inv = m.group.matrixWorld.clone().invert(), body = [], magM = [];
  const vis = m.mag.visible; m.mag.visible = true;
  m.group.traverse((o) => { if (!o.isMesh || o.isSkinnedMesh || o.material.blending === THREE.AdditiveBlending) return; let inMag = false; for (let p = o; p; p = p.parent) if (p === m.mag) inMag = true; (inMag ? magM : body).push(o); });
  m.mag.visible = vis;
  const out = {}, [rx, ry, rz] = m.rightGrip, rc = V(rx, ry + 0.010, rz + 0.017);
  // firing hand: web behind the grip, palm on the right, fingers round the front
  const tr = new Touch(rc, 0.15); for (const o of body) tr.add(o, inv);
  if (m.magInGrip) for (const o of magM) tr.add(o, inv);
  // on a pistol the web of the hand sits high behind the grip, so the palm turns in behind it
  out.right = pistol
    ? fit(R, tr, V(rx + 0.012, ry + 0.010, rz + 0.026), handQuat([0.60, -0.24, -0.77], [-0.78, 0.04, -0.62]), { from: 0.06, skip: [0], keepThumb: true })
    : fit(R, tr, rc, handQuat([0.16, -0.26, -0.95], [-0.96, 0.02, -0.2]), { skip: [0], thumb: [2, 6] });
  const ty = m.trigger ? m.trigger.position.y : ry + 0.046, tz = m.trigger ? m.trigger.position.z : rz - 0.05;
  // the middle finger sits hard under the guard; let it close with its neighbour instead of sticking out
  for (let j = 1; j < 4; j++) {
    const P = out.right.pose;
    if (pistol) { const c = Math.max(P[4 + j], P[8 + j], P[12 + j]); for (const i of [4, 8, 12]) P[i + j] = Math.max(P[i + j], c - 9); }
    else P[4 + j] = Math.max(P[4 + j], P[8 + j] - 5);
  }
  // finger laid straight along the frame, off the trigger, until it is time to shoot
  out.indexOff = [24, 3, 9, 6];
  if (pistol) {
    reachThumb(R, tr, out.right, V(-0.026, ty + 0.002, rz - 0.022));
    reachIndex(R, out.right, V(0.021, ty + 0.008, tz - 0.026));
    out.indexOff = Array.from(out.right.pose.slice(0, 4));
  }
  reachIndex(R, out.right, m.trigger ? V(0.004, ty - 0.0125, tz - 0.003) : V(0.004, ry + 0.034, rz - 0.052));
  // support hand
  const [lx, ly, lz] = m.leftGrip, lc = V(lx, ly, lz), tl = new Touch(lc, 0.15); for (const o of body) tl.add(o, inv);
  if (pistol) {
    for (const o of magM) tl.add(o, inv);
    fingerBalls(R, out.right, tl.balls);
    out.left = fit(L, tl, V(-0.004, ry + 0.002, rz + 0.004), handQuat([-0.02, -0.42, -0.91], [0.99, 0.02, -0.06]), { from: 0.07, thumb: [-2, 0], thumbMax: 34, max: [80, 80, 45] });
  } else if (m.vertGrip) out.left = fit(L, tl, lc, handQuat([0.12, -0.02, -0.99], [0.98, 0.05, 0.16]), { thumb: [0, 6] });
  else out.left = fit(L, tl, lc.clone().add(V(0, -0.004, 0)), handQuat([0.70, -0.08, -0.71], [0.34, 0.93, 0.12]), { from: 0.05, to: 0.05, thumb: [-10, -6], thumbMax: 46 });
  // magazine hold, kept in the magazine's own space
  const mi = m.mag.matrixWorld.clone().invert(), mc = V(...m.magGrab), tm = new Touch(mc, 0.14); for (const o of magM) tm.add(o, mi);
  out.mag = fit(L, tm, mc.clone().add(V(0, 0, 0.004)), handQuat(m.beltFed ? [0.5, -0.02, -0.86] : [0.05, 0.22, -0.97], m.beltFed ? [0.6, 0.8, 0.1] : [0.99, 0.04, 0.05]), { from: 0.085, to: 0.05, thumb: [0, 8] });
  if (key) fits.set(key, out);
  return out;
}

// where each kind of hold sits: orientation, finger pose and the part of the hand that touches
const HOLDS_L = {
  rack: { f: [0.86, 0.02, -0.5], n: [0.42, -0.05, 0.9], pose: 'hook', at: 'hook' },
  rackTop: { f: [0.62, -0.35, -0.7], n: [0.1, -0.85, 0.5], pose: 'hook', at: 'hook' },
  slap: { f: [0.12, 0.34, -0.93], n: [0.98, 0.0, 0.1], pose: 'flat', at: 'palm' },
  slapUp: { f: [0.78, -0.12, -0.61], n: [0.1, -0.99, 0.08], pose: 'flat', at: 'palm' },
  tap: { f: [0.52, 0.06, -0.85], n: [0.05, 0.99, 0.12], pose: 'flat', at: 'palm' },
  slide: { f: [0.72, -0.16, -0.68], n: [0.22, -0.95, 0.12], pose: 'over', at: 'palm' },
  cover: { f: [0.5, -0.3, -0.81], n: [0.3, -0.75, 0.5], pose: 'pinch', at: 'pinch' },
  coverTop: { f: [0.6, -0.1, -0.79], n: [0.05, -0.99, 0.05], pose: 'flat', at: 'palm' },
  belt: { f: [0.52, -0.34, -0.78], n: [0.35, -0.8, 0.45], pose: 'pinch', at: 'pinch' },
  cyl: { f: [0.3, 0.12, -0.95], n: [0.95, 0.05, 0.25], pose: 'press', at: 'tips' },
  rod: { f: [0.42, 0.2, -0.88], n: [0.7, 0.2, 0.68], pose: 'press', at: 'pinch' },
  loader: { f: [0.36, 0.16, -0.92], n: [0.85, 0.3, 0.3], pose: 'pinch', at: 'pinch' },
  clip: { f: [0.62, -0.3, -0.72], n: [0.28, -0.82, 0.5], pose: 'pinch', at: 'pinch' },
  shell: { f: [0.4, 0.2, -0.89], n: [0.7, 0.62, 0.3], pose: 'pinch', at: 'pinch' },
  pouch: { f: [0.12, -0.72, -0.68], n: [0.94, 0.0, 0.2], pose: 'relaxed', at: 'palm' }
};
const HOLDS_R = {
  rack: { f: [-0.72, 0.2, -0.66], n: [-0.55, -0.15, 0.82], pose: 'hook', at: 'hook' },
  bolt: { f: [-0.52, 0.18, -0.83], n: [-0.72, -0.45, 0.5], pose: 'pinch', at: 'pinch' }
};
function holds(hand, table) {
  const out = {};
  for (const [k, h] of Object.entries(table)) out[k] = { rot: handQuat(h.f, h.n), pose: POSES[h.pose], at: h.at === 'palm' ? V(PALM[0] * hand.side, PALM[1], PALM[2]) : hand.holdPoint(POSES[h.pose], h.at) };
  return out;
}
let holdL = null, holdR = null;

export class Arms {
  constructor(model, key, pistol, detail = 0.0021) {
    this.L = new Hand(-1, model.group, detail); this.R = new Hand(1, model.group, detail);
    if (!holdL) { holdL = holds(this.L, HOLDS_L); holdR = holds(this.R, HOLDS_R); }
    this.holdL = holdL; this.holdR = holdR;
    this.fit = fitHands(this.L, this.R, model, key, pistol);
    this.rest();
  }
  rest() {
    for (const [h, f] of [[this.L, this.fit.left], [this.R, this.fit.right]]) { h.root.position.copy(f.pos); h.root.quaternion.copy(f.rot); h.setPose(f.pose); }
  }
  dispose() { for (const h of [this.L, this.R]) { h.mesh.skeleton.dispose(); h.sleeve.skeleton.dispose(); } }
}

// A hand frozen in a pose, for soldiers seen from outside.
export function frozenHand(side, f, detail = 0.0045) {
  const g = handGeometry(side, detail).clone(), h = { side, ...buildBones(side) };
  h.bones[0].updateMatrixWorld(true); const inv = h.bones.map((b) => b.matrixWorld.clone().invert());
  applyPose(h, f.pose); h.bones[HAND].position.set(0, 0, 0); h.bones[0].updateMatrixWorld(true);
  const mat = h.bones.map((b, i) => new THREE.Matrix4().multiplyMatrices(b.matrixWorld, inv[i]));
  const P = g.attributes.position, N = g.attributes.normal, B = g.attributes.skinIndex, W = g.attributes.skinWeight, p = V(), n = V(), a = V(), b = V();
  for (let i = 0; i < P.count; i++) {
    a.set(0, 0, 0); b.set(0, 0, 0);
    for (let k = 0; k < 4; k++) { const w = W.getComponent(i, k); if (!w) continue; const M = mat[B.getComponent(i, k)]; a.addScaledVector(p.fromBufferAttribute(P, i).applyMatrix4(M), w); b.addScaledVector(n.fromBufferAttribute(N, i).transformDirection(M), w); }
    P.setXYZ(i, a.x, a.y, a.z); b.normalize(); N.setXYZ(i, b.x, b.y, b.z);
  }
  g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight');
  return g;
}
export const gloveMaterial = () => materials().glove;
export { Hand as HandTest, FOREARM, UPPER };

// The undead: their own body, face, walk and fall on the same skeleton the soldiers use.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { B, makeBones, buildBody, HEAD_AT, SHOULDER, ELBOW, WRIST, FORE_DIR, PELVIS_Y, TORSO_Y, CHEST_Y, HEAD_Y, ANKLE_Y, KNEE_Y, SoldierRig } from './soldier.js';
import { ellipsoid, limb, smin, smax, sstep, mix, polygonize, toGeometry, occlusion } from './sdf.js';
import { frozenHand, handQuat, POSES } from './hands.js';
import { normalFrom } from './gunparts.js';
import { SITE } from './maps_zombies.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), ONE = V(1, 1, 1), damp = (c, t, l, dt) => c + (t - c) * (1 - Math.exp(-l * dt));
export const noise = (() => {
  const h = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
  return (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = (t) => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j), w = f(z - k), l = (a, b, t) => a + (b - a) * t; return l(l(l(h(i, j, k), h(i + 1, j, k), u), l(h(i, j + 1, k), h(i + 1, j + 1, k), u), v), l(l(h(i, j, k + 1), h(i + 1, j, k + 1), u), l(h(i, j + 1, k + 1), h(i + 1, j + 1, k + 1), u), v), w); };
})();

// ---------------------------------------------------------------- shape
function buildHead(cell = 0.0098) {
  const skull = ellipsoid(0, 0.045, 0.012, 0.079, 0.096, 0.098), jaw = ellipsoid(0, -0.062, -0.036, 0.047, 0.040, 0.052), chin = ellipsoid(0, -0.088, -0.068, 0.024, 0.016, 0.018), nose = ellipsoid(0, 0.002, -0.094, 0.011, 0.021, 0.013), brow = ellipsoid(0.030, 0.053, -0.076, 0.032, 0.012, 0.020), cheek = ellipsoid(0.046, 0.002, -0.066, 0.020, 0.013, 0.020), ear = ellipsoid(0.083, 0.018, 0.012, 0.009, 0.030, 0.019), neck = limb(0, -0.17, 0.022, 0, -0.03, 0.016, 0.052, 0.050);
  const mouth = ellipsoid(0, -0.044, -0.092, 0.027, 0.021, 0.036), socket = ellipsoid(0.031, 0.030, -0.092, 0.019, 0.014, 0.020), hollow = ellipsoid(0.062, -0.030, -0.062, 0.017, 0.024, 0.032);
  const flesh = (x, y, z) => { let d = smin(skull(x, y, z), jaw(x, y, z), 0.035); d = smin(d, neck(x, y, z), 0.04); d = smin(d, brow(x, y, z), 0.014); d = smin(d, cheek(x, y, z), 0.02); d = smin(d, nose(x, y, z), 0.012); d = smin(d, chin(x, y, z), 0.02); d = smin(d, ear(x, y, z), 0.008); return smax(smax(d, -hollow(x, y, z), 0.02), -socket(x, y, z), 0.008); };
  const teeth = (x, y, z) => { const bite = Math.min(Math.abs(y + 0.029), Math.abs(y + 0.061)) - 0.0055; return smax(smax(Math.hypot(x, (z + 0.050) * 0.95) - 0.030, bite, 0.002), -(Math.abs(Math.sin(Math.atan2(x, -(z + 0.050)) * 9)) * 0.004 - 0.0008), 0.001); };
  const fn = (x, y, z) => { const ax = Math.abs(x); return Math.min(smax(flesh(ax, y, z), -mouth(ax, y, z), 0.006), teeth(ax, y, z)); };
  const g = toGeometry(polygonize(fn, [-0.115, -0.17, -0.135, 0.115, 0.16, 0.13], cell), 0.3, (_, x, y, z, nx, ny, nz) => {
    const ax = Math.abs(x), k = 0.35 + 0.65 * occlusion(fn, x, y, z, nx, ny, nz, 0.016), t = sstep(-0.13, -0.065, y), n = noise(x * 60 + 5, y * 60, z * 60), m = mouth(ax, y, z), so = socket(ax, y, z);
    let c = [0.17, 0.168, 0.12].map((v) => v * (0.75 + n * 0.5));
    if (teeth(ax, y, z) < 0.0015 && m < 0.012) c = [0.42, 0.36, 0.20]; else if (m < 0.004) c = [0.05, 0.006, 0.005]; else if (m < 0.026) { const q = sstep(0.026, 0.006, m) * (0.4 + n * 0.6); c = [mix(c[0], 0.13, q), mix(c[1], 0.012, q), mix(c[2], 0.010, q)]; }
    if (so < 0.012) { const q = sstep(0.012, 0.0, so); c = c.map((v) => v * (1 - q * 0.88)); }
    const hair = sstep(0.055, 0.075, y + (z > 0.02 ? 0.055 : 0) + n * 0.03 - 0.012) * sstep(0.35, 0.5, noise(x * 26 + 2, y * 22, z * 26 + 7)); c = c.map((v, i) => mix(v, [0.022, 0.019, 0.016][i], hair));
    return { c: c.map((v) => v * k), m: 0, b: [B.chest, B.head], w: [1 - t, t] };
  }, 1);
  g.translate(...HEAD_AT); return g;
}
const OUTFITS = [ // shirt, trousers, how torn, stains
  { top: [0.062, 0.078, 0.098], low: [0.055, 0.058, 0.066] }, { top: [0.19, 0.19, 0.155], low: [0.15, 0.155, 0.135] }, { top: [0.115, 0.075, 0.045], low: [0.075, 0.066, 0.05] }, { top: [0.05, 0.05, 0.055], low: [0.04, 0.04, 0.045] }
];
// three levels of detail: 0 full, 1 for slow devices, 2 for the ones far away
const LOD = [[0.023, 0.0098, 0.0066], [0.027, 0.0098, 0.0066], [0.042, 0.0175, 0.012]], sets = []; let mats = null;
function build(lv) {
  if (sets[lv]) return sets[lv]; let shapes;
  const body = buildBody(LOD[lv][0]), head = buildHead(LOD[lv][1]), attr = (g, n) => g.attributes[n], slot = new Uint8Array(attr(body, 'position').count);
  for (const gr of body.groups) for (let i = gr.start; i < gr.start + gr.count; i++) slot[body.index.array[i]] = gr.materialIndex;
  body.clearGroups(); head.clearGroups();
  const solid = (g, bone, fill) => { const n = attr(g, 'position').count, like = (name, size, f) => { const T = attr(body, name).array.constructor, a = new T(n * size); for (let i = 0; i < n; i++) f(a, i * size, i); g.setAttribute(name, new THREE.BufferAttribute(a, size, attr(body, name).normalized)); }; for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k); like('uv', 2, (a, o, i) => { a[o] = attr(g, 'position').getX(i) * 3; a[o + 1] = attr(g, 'position').getY(i) * 3; }); like('color', 3, (a, o, i) => { const c = fill(i); a[o] = c[0]; a[o + 1] = c[1]; a[o + 2] = c[2]; }); like('skinIndex', 4, (a, o) => { a[o] = bone; }); like('skinWeight', 4, (a, o) => { a[o] = 1; }); if (!g.index) g.setIndex(Array.from({ length: n }, (_, i) => i)); return g; };
  const claw = POSES.hook.map((v, i) => mix(POSES.open[i], v, 0.42)), hands = [-1, 1].map((s) => {
    const g = frozenHand(s, { pose: claw }, LOD[lv][2]), P = attr(g, 'position'), d = V(FORE_DIR.x * s, FORE_DIR.y, FORE_DIR.z); g.applyMatrix4(new THREE.Matrix4().compose(V(WRIST.x * s, WRIST.y, WRIST.z), handQuat(d.toArray(), [-s * 0.74, -0.66, 0.2]), V(1.03, 1.03, 1.08)));
    return solid(g, s < 0 ? B.foreL : B.foreR, (i) => { const n = noise(P.getX(i) * 70, P.getY(i) * 70, P.getZ(i) * 70), tip = sstep(0.09, 0.17, Math.hypot(P.getX(i) - WRIST.x * s, P.getY(i) - WRIST.y, P.getZ(i) - WRIST.z)); return [mix(0.15, 0.09, tip * n * 1.4), mix(0.15, 0.03, tip * n * 1.4), mix(0.108, 0.025, tip * n * 1.4)].map((v) => v * (0.7 + n * 0.5)); });
  });
  const eye = mergeGeometries([-1, 1].map((s) => new THREE.SphereGeometry(0.0118, 10, 8).translate(0.031 * s + HEAD_AT[0], 0.030 + HEAD_AT[1], -0.0735 + HEAD_AT[2]))); solid(eye, B.head, () => [1, 1, 1]);
  const norm = (g) => { for (const n of ['uv', 'color', 'skinIndex', 'skinWeight']) { const w = attr(body, n), a = attr(g, n); if (a.array.constructor !== w.array.constructor || a.normalized !== w.normalized) g.setAttribute(n, new THREE.BufferAttribute(w.array.constructor.from(a.array), a.itemSize, w.normalized)); } return g; };
  const skin = mergeGeometries([body, norm(head), ...hands], false), all = mergeGeometries([skin, eye], true), P = attr(all, 'position'), nb = slot.length, base = attr(all, 'color').array.slice(), seg = V(...ELBOW.toArray());
  shapes = OUTFITS.map((o, v) => {
    const c = base.slice();
    for (let i = 0; i < nb; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i), ao = slot[i] === 4 ? 1 : base[i * 3], n = noise(x * 13 + v * 9, y * 13, z * 13), f = noise(x * 48, y * 48 + v * 5, z * 48), gore = noise(x * 8 + v * 17, y * 7 + 3, z * 8);
      let q;
      if (slot[i] === 4) { q = [base[i * 3], base[i * 3 + 1], base[i * 3 + 2]].map((k) => k * 1.4); } else {
        const ax = Math.abs(x), along = (ax - seg.x) * FORE_DIR.x + (y - seg.y) * FORE_DIR.y + (z - seg.z) * FORE_DIR.z, sleeve = x < 0 === (v % 2 === 0) ? 0.03 : 0.12, armBare = slot[i] === 0 && ax > 0.24 && along > sleeve - 0.05 + n * 0.09, legBare = slot[i] === 1 && y < 0.36 + n * 0.12 && (x < 0) === (v < 2), hole = noise(x * 9 + v * 31, y * 9, z * 9 + 4) > 0.80;
        const bare = armBare || legBare || hole; q = bare ? [0.15, 0.15, 0.108].map((k) => k * (0.7 + f * 0.6)) : (slot[i] === 1 ? o.low : o.top).map((k) => k * (0.42 + n * 0.55 + f * 0.35) * (y < 0.9 || noise(x * 21, y * 17, z * 21 + v) > 0.3 ? 1 : 0.55));
        const stain = Math.max(sstep(0.62, 0.78, gore) * 0.85, z < 0 && y > 1.28 ? sstep(0.17, 0.03, ax) * sstep(1.2, 1.5, y) * (0.35 + n * 0.8) : 0, hole ? 0.45 : 0) * (0.6 + f * 0.6); q = [mix(q[0], 0.095, Math.min(1, stain)), mix(q[1], 0.010, Math.min(1, stain)), mix(q[2], 0.008, Math.min(1, stain))]; q = q.map((k) => k * ao);
      }
      c[i * 3] = q[0]; c[i * 3 + 1] = q[1]; c[i * 3 + 2] = q[2];
    }
    const g = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(all.attributes)) g.setAttribute(n, n === 'color' ? new THREE.BufferAttribute(c, 3) : a); g.setIndex(all.index); all.groups.forEach((k, i) => g.addGroup(k.start, k.count, i)); return g;
  });
  sets[lv] = shapes; if (mats) return shapes;
  const weave = normalFrom('weave', 0.5).clone(); weave.repeat.set(20, 20); weave.needsUpdate = true;
  mats = {
    body: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, normalMap: weave, envMapIntensity: 0.55 }), burnt: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, normalMap: weave, color: 0x5a3a30, emissive: 0x5a1600, emissiveIntensity: 0.3, envMapIntensity: 0.4 }), brute: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, normalMap: weave, color: 0xb08c86, envMapIntensity: 0.6 }),
boss: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, normalMap: weave, color: 0xa09db8, emissive: 0x0c0418, emissiveIntensity: 0.3, envMapIntensity: 0.8 }), ice: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.1, color: 0xb8ecff, emissive: 0x1f5a78, emissiveIntensity: 0.9, envMapIntensity: 1.6 }), fire: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, normalMap: weave, color: 0x4a2c20, emissive: 0xb83a08, emissiveIntensity: 0.55 }), ring: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, normalMap: weave, color: 0xc46a62, emissive: 0x1a0306, emissiveIntensity: 0.4, envMapIntensity: 0.7 }), violet: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 0.6, 3.4) }),
    eyes: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.5, 0.35) }), hot: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.7, 0.1) }), red: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.25, 0.2) })
  };
  // a thin edge of moonlight, so a dark shape in a dark room can still be read
  const rim = (m, c) => { m.onBeforeCompile = (sh) => { sh.uniforms.rimC = { value: new THREE.Color(...c) }; sh.fragmentShader = 'uniform vec3 rimC;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += rimC * pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 2.4) + diffuseColor.rgb * 0.10;'); }; m.customProgramCacheKey = () => 'rim'; };
  rim(mats.body, [0.075, 0.105, 0.15]); rim(mats.burnt, [0.5, 0.14, 0.03]); rim(mats.brute, [0.16, 0.07, 0.07]); rim(mats.boss, [0.055, 0.03, 0.12]); rim(mats.ring, [0.2, 0.05, 0.06]); rim(mats.ice, [0.25, 0.6, 0.8]); rim(mats.fire, [0.9, 0.3, 0.05]);
  return shapes;
}
export function warmUndead(low) { build(2); return build(low ? 1 : 0); }
const _far = new THREE.Vector3();

// ---------------------------------------------------------------- movement
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _p = V(), _w = V(), _w2 = V();
export class UndeadRig {
  constructor({ shadows = true, low = false } = {}) {
    this.group = new THREE.Group(); this.bones = makeBones(); this.group.add(this.bones[0]); this.group.updateMatrixWorld(true); this.skeleton = new THREE.Skeleton(this.bones);
    this.lv = low ? 1 : 0; const g = build(this.lv); this.body = new THREE.SkinnedMesh(g[0], [mats.body, mats.eyes]); this.body.bind(this.skeleton, new THREE.Matrix4()); this.body.castShadow = shadows; this.body.boundingSphere = new THREE.Sphere(V(0, 0.9, 0), 2); this.group.add(this.body);
    // the shared way of falling expects something in the hands
    const o = () => new THREE.Object3D(); Object.assign(this, { gun: o(), handL: o(), handR: o(), handM: o(), mag: o(), G: { magIdle: false }, model: { magHome: V(), magHomeRot: new THREE.Euler() }, _w: V(), _cm: new THREE.Matrix4(), _cq: new THREE.Quaternion() });
    this.leg = SoldierRig.prototype.leg; this.arm = SoldierRig.prototype.arm; this.fall = SoldierRig.prototype.die;
    this.dress(0, ''); this.reset();
  }
  dispose() { this.skeleton.dispose(); }
  // a coarser body once they are far away, unless a scope brings them close
  detail(cam) { const d = this.group.getWorldPosition(_far).distanceTo(cam.position) * cam.fov / 70, far = d > (this.far ? 11.5 : 13); if (far !== this.far) { this.far = far; this.body.geometry = build(far ? 2 : this.lv)[this.outfit]; } }
  dress(outfit, kind) { this.outfit = outfit % OUTFITS.length; this.body.geometry = build(this.far ? 2 : this.lv)[this.outfit]; this.body.material = kind === 'burner' ? [mats.burnt, mats.hot] : kind === 'brute' ? [mats.brute, mats.red] : kind === 'boss' ? (SITE.fair ? [mats.ring, mats.hot] : [mats.boss, mats.violet]) : kind === 'boss2' ? [mats.burnt, mats.hot] : kind === 'boss3' ? [mats.brute, mats.red] : [mats.body, mats.eyes]; this.plain = this.body.material; const big = kind.startsWith('boss'); if (big || this.regalia) this.crown(kind); this.glow(big ? 0 : 4, 0); }
  // the Warden's cap, collar, iron shoulders and the thing that burns in his chest
  crown(kind) {
    if (!this.regalia) {
      const iron = new THREE.MeshStandardMaterial({ color: 0x2c2a30, roughness: 0.42, metalness: 0.85 }), cloth = new THREE.MeshStandardMaterial({ color: 0x14131c, roughness: 0.8 }), gold = new THREE.MeshStandardMaterial({ color: 0xc09a4a, roughness: 0.3, metalness: 0.95 }), hx = HEAD_AT[0], hy = HEAD_AT[1], hz = HEAD_AT[2], F = (g) => (g.index ? g.toNonIndexed() : g), cone = (r, h) => F(new THREE.ConeGeometry(r, h, 10));
      const wear = (bone, parts, mat) => { const m = new THREE.Mesh(mergeGeometries(parts), mat); m.geometry.applyMatrix4(this.skeleton.boneInverses[bone]); m.castShadow = true; this.bones[bone].add(m); return m; };
      const cap = F(new THREE.LatheGeometry([[0.093, 0], [0.097, 0.045], [0.135, 0.085], [0.13, 0.1], [0, 0.108]].map((q) => new THREE.Vector2(...q)), 28)).rotateX(-0.08).translate(hx, hy + 0.092, hz + 0.012), peak = F(new THREE.CylinderGeometry(0.105, 0.11, 0.008, 24, 1, false, Math.PI * 0.68, Math.PI * 0.64)).rotateX(0.28).translate(hx, hy + 0.088, hz - 0.028);
      const spikes = [], plates = []; for (const s of [-1, 1]) { const x = SHOULDER[0] * s, y = SHOULDER[1], z = SHOULDER[2] || 0; plates.push(F(new THREE.SphereGeometry(0.115, 18, 10, 0, 6.2832, 0, 1.5)).scale(1.15, 0.8, 1.1).rotateZ(-s * 0.4).translate(x + s * 0.03, y + 0.01, z)); for (let i = 0; i < 3; i++) spikes.push(cone(0.021, 0.15).rotateZ(-s * (0.25 + i * 0.4)).translate(x + s * (0.02 + i * 0.055), y + 0.145 - i * 0.03, z)); }
      const ring = F(new THREE.TorusGeometry(0.082, 0.02, 8, 28)).rotateX(Math.PI / 2 - 0.15).translate(0, 1.475, 0.01), heart = F(new THREE.TorusGeometry(0.066, 0.012, 8, 28)).translate(0, 1.27, -0.142), bars = [-0.03, 0, 0.03].map((x) => F(new THREE.CylinderGeometry(0.005, 0.005, 0.125, 6)).translate(x, 1.27, -0.152));
      this.regalia = [wear(B.head, [cap, peak], cloth), wear(B.head, [F(new THREE.TorusGeometry(0.097, 0.006, 6, 30)).rotateX(Math.PI / 2 - 0.08).translate(hx, hy + 0.104, hz + 0.012), F(new THREE.SphereGeometry(0.02, 12, 8)).scale(1, 1.3, 0.5).translate(hx, hy + 0.146, hz - 0.112)], gold), wear(B.chest, [...plates, ...spikes, ring, heart, ...bars], iron), ];
      // the Furnace: two smoking stacks on its back and a grate of a mask; the Ram: a horned iron helmet and a studded collar
      const stack = [], ember = [], horn = [], tube = (r0, r1, h) => F(new THREE.CylinderGeometry(r0, r1, h, 14)); for (const s of [-1, 1]) { stack.push(tube(0.042, 0.05, 0.42).rotateX(0.22).rotateZ(-s * 0.18).translate(s * 0.13, 1.58, 0.2), F(new THREE.TorusGeometry(0.046, 0.011, 6, 18)).rotateX(Math.PI / 2 + 0.22).translate(s * 0.168, 1.785, 0.245)); ember.push(tube(0.036, 0.036, 0.012).rotateX(0.22).translate(s * 0.168, 1.792, 0.246)); for (let i = 0; i < 5; i++) { const a = i * 0.42; horn.push(tube(0.034 - i * 0.0068, 0.042 - i * 0.0066, 0.115).rotateZ(-s * (1.35 - a * 0.85)).translate(hx + s * (0.12 + Math.sin(1.35 - a * 0.4) * i * 0.052), hy + 0.05 + i * i * 0.0135, hz - 0.02 - i * 0.022)); } }
      const dome = F(new THREE.SphereGeometry(0.118, 22, 12, 0, 6.2832, 0, 1.45)).scale(1, 1.12, 1.12).translate(hx, hy + 0.02, hz + 0.012), mask = [-0.05, -0.025, 0, 0.025, 0.05].map((x) => tube(0.005, 0.005, 0.12).translate(hx + x, hy - 0.035, hz - 0.112 + Math.abs(x) * 0.3)), bone = new THREE.MeshStandardMaterial({ color: 0xcabf9f, roughness: 0.55 }), studs = [0, 1, 2, 3, 4, 5, 6].map((i) => cone(0.016, 0.07).rotateX(-1.1).translate(0, 0, -0.1).rotateY((i - 3) * 0.42).translate(0, 1.485, 0.0));
      // the Ringmaster: a tall hat with a red band, a curled moustache, a red tailcoat with gold braid
      const red = new THREE.MeshStandardMaterial({ color: 0x8e1520, roughness: 0.75, side: THREE.DoubleSide }), hat = F(new THREE.LatheGeometry([[0.165, 0], [0.168, 0.012], [0.1, 0.014], [0.098, 0.12], [0.118, 0.27], [0.116, 0.278], [0, 0.28]].map((q) => new THREE.Vector2(...q)), 32)).rotateX(-0.1).rotateZ(0.1).translate(hx, hy + 0.105, hz + 0.02), band = tube(0.104, 0.102, 0.045).rotateX(-0.1).rotateZ(0.1).translate(hx - 0.004, hy + 0.146, hz + 0.017), curls = [], braid = [], tails = []; for (const s of [-1, 1]) {
        curls.push(F(new THREE.TorusGeometry(0.03, 0.0075, 6, 16, 4.2)).rotateZ(s > 0 ? 2.6 : -0.55 - 3.1 + 0.6).translate(hx + s * 0.043, hy - 0.022, hz - 0.115)); tails.push(F(new THREE.CylinderGeometry(0.2, 0.3, 0.62, 10, 3, true, s > 0 ? 0.06 : -1.15, 1.09)).translate(0, 0.86, 0.0)); const x = SHOULDER[0] * s, y = SHOULDER[1]; tails.push(F(new THREE.SphereGeometry(0.1, 16, 8, 0, 6.2832, 0, 1.5)).scale(1.15, 0.6, 1.1).rotateZ(-s * 0.35).translate(x + s * 0.02, y + 0.03, 0)); for (let i = 0; i < 9; i++) braid.push(tube(0.006, 0.006, 0.07).translate(x + s * (0.12 + 0.008 * Math.sin(i)), y - 0.03, -0.08 + i * 0.02)); for (let i = 0; i < 4; i++) braid.push(tube(0.008, 0.008, 0.075).rotateZ(1.57).translate(s * 0.085, 1.4 - i * 0.075, -0.148)); }
      const ringer = [wear(B.head, [hat], cloth), wear(B.head, [band], red), wear(B.head, curls, cloth), wear(B.chest, braid, gold), wear(B.pelvis, tails.filter((_, i) => i % 2 === 0), red), wear(B.chest, [...tails.filter((_, i) => i % 2), F(new THREE.CylinderGeometry(0.212, 0.196, 0.24, 26, 2, true, -2.62, 5.24)).scale(1, 1, 0.78).translate(0, 1.33, 0.005), F(new THREE.SphereGeometry(0.212, 26, 6, 0.52 + Math.PI / 2 - 1.57 + 1.57, 5.24, 0.62, 0.95)).scale(1, 0.62, 0.78).translate(0, 1.45, 0.005)], red), wear(B.torso, [F(new THREE.CylinderGeometry(0.196, 0.2, 0.17, 26, 1, true, -2.62, 5.24)).scale(1, 1, 0.8).translate(0, 1.135, 0.005)], red)];
      this.own = { ring: ringer, boss: [this.regalia[0], this.regalia[1]], boss2: [wear(B.chest, stack, iron), wear(B.chest, ember, mats.hot), wear(B.head, mask, iron)], boss3: [wear(B.head, [dome], iron), wear(B.head, horn, bone), wear(B.chest, studs, iron)] };
    }
    const on = kind.startsWith('boss'), as = kind === 'boss' && SITE.fair ? 'ring' : kind; this.regalia[2].visible = on && as !== 'ring'; for (const [k, l] of Object.entries(this.own)) for (const m of l) m.visible = k === as;
  }
  // the glowing core: chest, then a shoulder, then a knee. 3 and up: none left
  glow(stage, t) {
    if (stage > 2) { if (this.core) this.core.visible = false; return; }
    if (!this.core) { this.core = new THREE.Mesh(new THREE.SphereGeometry(0.075, 20, 14), new THREE.MeshBasicMaterial({ color: 0xffffff })); const h = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 14), new THREE.MeshBasicMaterial({ color: 0xffc81e, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false })); this.core.add(h); this.coreStage = -1; }
    const c = this.core; c.visible = true; if (this.coreStage !== stage) { this.coreStage = stage; const [bone, x, y, z] = [[B.chest, 0, 1.27, -0.15], [B.chest, SHOULDER[0] + 0.05, SHOULDER[1] + 0.02, -0.07], [B.shinL, -0.1, 0.52, -0.08]][stage]; c.position.set(x, y, z).applyMatrix4(this.skeleton.boneInverses[bone]); this.bones[bone].add(c); }
    const p = 0.5 + 0.5 * Math.sin(t * 7); c.material.color.setRGB(2.4, 1.7 + p * 0.5, 0.35 + p * 0.5); c.children[0].scale.setScalar(1 + p * 0.35);
  }
  coreAt(o) { return this.core && this.core.visible ? this.core.getWorldPosition(o) : null; }
  glaze(k) { this.body.material = k ? [mats[k], this.plain[1]] : this.plain; }
  reset() {
    Object.assign(this, { phase: Math.random(), run: 0, move: 0, reachK: 0, crawl: 0, climbK: 0, hit: 0, t: Math.random() * 30, drop: 0, dead: null, posed: false, limp: Math.random() * 0.5, loll: (Math.random() - 0.5) * 0.5, bend: Math.random() * 0.14 });
    this.bones[B.head].scale.setScalar(1); this.body.geometry && (this.headless = false);
  }
  pop() { this.bones[B.head].scale.setScalar(0.001); this.headless = true; }
  flinch(k = 1) { this.hit = Math.min(1.4, this.hit + 0.6 * k); }
  // s: { speed, reach (0..1), swipe (0..1 or -1), hand, crawl, climb (0..1), rise (0..1) }
  update(dt, s) {
    const b = this.bones, P = b[B.pelvis], t = (this.t += dt), speed = s.speed || 0;
    this.run = damp(this.run, sstep(1.8, 3.4, speed), 6, dt); this.move = damp(this.move, sstep(0.1, 0.7, speed), 8, dt); this.reachK = damp(this.reachK, s.reach || 0, 5, dt); this.crawl = damp(this.crawl, s.crawl ? 1 : 0, 7, dt); this.climbK = damp(this.climbK, s.climb ? 1 : 0, 9, dt); this.hit = damp(this.hit, 0, 7, dt);
    const run = this.run, mv = this.move, pn = this.crawl, cb = this.climbK, stride = mix(0.62 + speed * 0.34, 0.8, pn); this.phase = (this.phase + dt * speed / stride) % 1; const ph = this.phase * Math.PI * 2, duty = mix(0.66, 0.40, run), reach = Math.min(0.5, stride * duty / 2), S = Math.sin(ph), limp = this.limp * (1 - run);
    const lean = 0.10 + this.bend + 0.24 * run + this.reachK * 0.10 - this.hit * 0.45, sway = S * mix(0.055, 0.03, run) * mv + Math.sin(t * 1.3) * 0.02;
    P.position.set(sway, PELVIS_Y - 0.05 - run * 0.05 - Math.abs(Math.cos(ph)) * 0.022 * mv - (S > 0 ? limp * 0.07 * S : 0), 0.05 - lean * 0.12); P.quaternion.setFromEuler(_e.set(-lean * 0.35, S * 0.12 * mv, -S * (0.05 + limp * 0.08) * mv, 'YXZ'));
    if (pn > 0.001) { P.position.set(mix(P.position.x, S * 0.04 * mv, pn), mix(P.position.y, 0.135, pn), mix(P.position.z, 0.30, pn)); P.quaternion.slerp(_q.setFromEuler(_e.set(-1.48, 0, S * 0.16 * mv, 'YXZ')), pn); }
    for (const d of [-1, 1]) {
      const u = (this.phase + (d < 0 ? 0 : 0.5)) % 1; let k, lift = 0, toe = 0; if (u < duty) { k = 1 - 2 * u / duty; toe = -0.3 * sstep(-0.3, -1, k); lift = 0.05 * sstep(-0.4, -1, k); } else { const w = (u - duty) / (1 - duty), e = w * w * (3 - 2 * w); k = -1 + 2 * e; lift = Math.sin(Math.PI * w) * mix(d > 0 ? 0.03 : 0.07, 0.20, run); toe = -0.4 * (1 - w); }
      const x = d * mix(0.13, 0.085, mv), y = ANKLE_Y + lift * mv, z = mix(d < 0 ? -0.08 : 0.10, -k * reach * (d > 0 ? 1 - limp * 0.5 : 1), mv);
      if (pn > 0.01) { this.leg(d, mix(x, d * 0.13, pn), mix(y, 0.075, pn), mix(z, 1.12 + Math.sin(ph * 2 + d) * 0.015, pn), mix(toe, -0.3, pn), 0.1, 0.2, 0, pn); continue; }
      if (cb > 0.01) { this.leg(d, d * 0.15, mix(y, d > 0 ? 0.56 : 0.18, cb), mix(z, d > 0 ? -0.24 : 0.36, cb), mix(toe, -0.5, cb), 0.3, 0.2, cb * 0.4); continue; }
      this.leg(d, x, y, z, toe * mv, 0.16, d < 0 ? 0.15 : 0.32);
    }
    b[B.torso].quaternion.setFromEuler(_e.set(mix(-lean * 0.5, 0.16, pn) - cb * 0.4, -S * 0.12 * mv, S * 0.07 * mv, 'YXZ'));
    const swipe = s.swipe >= 0 ? s.swipe : -1, side = s.hand || 1, sw = swipe < 0 ? 0 : swipe < 0.4 ? sstep(0, 0.4, swipe) * -0.45 : mix(-0.45, 0.6, sstep(0.4, 0.62, swipe)) * (1 - sstep(0.7, 1, swipe));
    b[B.chest].quaternion.setFromEuler(_e.set(mix(-lean * 0.45 + this.hit * 0.3, 0.3, pn), sw * side - S * 0.10 * mv + Math.sin(t * 0.9) * 0.05, Math.sin(t * 1.1) * 0.04, 'YXZ'));
    const M = _m2.compose(P.position, P.quaternion, ONE); for (const i of [B.torso, B.chest]) M.multiply(_m.compose(b[i].position, b[i].quaternion, ONE));
    const cm = this._cm.copy(M), cq = this._cq.setFromRotationMatrix(M);
    b[B.head].position.set(0, HEAD_Y - CHEST_Y, 0.004); b[B.head].quaternion.copy(cq).invert().multiply(_q.setFromEuler(_e.set(-0.10 + this.hit * 0.5 + Math.sin(t * 2.1) * 0.05 - run * 0.02, Math.sin(t * 0.7) * 0.14 * (1 - this.reachK) + sw * 0.3 * side, this.loll + Math.sin(t * 1.7) * 0.07, 'YXZ')));
    for (const d of [-1, 1]) {
      // hanging loose, reaching out, or crawling hand over hand
      const r = this.reachK * (d > 0 ? 1 : 0.86), osc = Math.sin(ph + (d < 0 ? 0 : Math.PI)), w = _w; w.set(SHOULDER[0] * d + d * 0.10, 1.03 + Math.abs(osc) * 0.04 * mv, -0.20 - osc * 0.16 * mv - run * 0.16);
      _w2.set(d * (0.13 + 0.03 * Math.sin(t * 2.3 + d)), 1.36 + 0.07 * Math.sin(t * 1.9 + d * 2) + (d < 0 ? 0.03 : -0.05), -0.58 - 0.05 * Math.sin(t * 2.7 + d)); w.lerp(_w2, r);
      if (swipe >= 0 && d === side) { const up = sstep(0, 0.36, swipe), dn = sstep(0.4, 0.62, swipe), bk = sstep(0.68, 1, swipe); _w2.set(d * mix(0.34, -0.06, dn), mix(1.36 + up * 0.42, 1.08, dn), mix(-0.34, -0.70, dn)); w.lerp(_w2, up * (1 - bk)); }
      if (pn > 0.001) { const u = Math.max(0, osc) * mv; _w2.set(d * (0.24 - 0.05 * osc), 0.05 + u * 0.12, P.position.z - 0.72 - osc * 0.22 - 0.12); w.lerp(_w2, pn); }
      if (cb > 0.01) w.lerp(_w2.set(d * 0.24, 0.98, -0.52), cb);
      if (s.rise >= 0 && s.rise < 1) w.lerp(_w2.set(d * 0.24, 1.95 + Math.sin(t * 6 + d) * 0.08, -0.12), sstep(0.9, 0.35, s.rise));
      this.arm(d, w, cm, cq, _p.set(d * 0.8, -0.8, 0.35)); this[d < 0 ? 'handL' : 'handR'].position.copy(w);
    }
    this.drop = mix(0, 1.12, pn);
    this.group.position.y = s.rise >= 0 && s.rise < 1 ? -1.85 * (1 - sstep(0, 1, s.rise)) : 0;
  }
  die(t, dir) { this.fall(t, dir); if (this.headless) this.bones[B.head].scale.setScalar(0.001); }
}

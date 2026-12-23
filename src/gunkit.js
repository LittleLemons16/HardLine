// Gun construction kit. Parts are drawn as side-view outlines and extruded into
// bevelled solids, so every weapon gets its own silhouette. Finished guns are
// merged down to a few meshes per moving part to keep draw calls low.
// Convention: barrel axis is y = 0 and points to -Z. Outlines are [z, y, radius?].
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { MAT, std, box, cyl, vcyl, xcyl, ball, ring, tube } from './gunparts.js';
import { SKIN_OPT, buildVolume, plateFor, skinFor } from './gunskin.js';
import { buildOptic, buildMuzzle, buildLaser, buildLight, buildGrip, buildBipod, buildStock, dressBarrel } from './attachments.js';

const lerp = (a, b, t) => a + (b - a) * t;
// rubber sleeve and pull loop on the base of a fast magazine
function pullTab(k, len, d, cv, w) {
  const R = MAT.rubber, a = cv, r = Math.abs(cv) < 0.01 ? 0 : len / cv, z = r ? -(1 - Math.cos(a)) * r : 0, y = r ? -Math.sin(a) * r : -len;
  k.part(null, [0, y, z], (g) => {
    g.rotation.x = cv; k.P([[-d * 0.54, 0.024, 0.003], [d * 0.54, 0.024, 0.003], [d * 0.56, -0.011, 0.005], [-d * 0.56, -0.011, 0.005]], w + 0.0068, R, { b: 0.0025, s: 2 });
    for (let i = 0; i < 4; i++) k.BB(0.0012, 0.0022, d * 0.8, MAT.dark, w / 2 + 0.0036, 0.017 - i * 0.0064, 0);
    k.P([[-0.013, -0.009, 0.004], [0.013, -0.009, 0.004], [0.0115, -0.032, 0.011], [-0.0115, -0.032, 0.011]], 0.0115, R, { b: 0.002, s: 2, holes: [[[-0.0085, -0.012, 0.003], [0.0085, -0.012, 0.003], [0.0075, -0.0275, 0.008], [-0.0075, -0.0275, 0.008]]] });
  });
}
const TIPS = { ap: MAT.dark, tracer: std(0xff5a1a, 0.1, 0.5), sub: MAT.alu };
const PISTOL_OPTICS = ['reddot', 'reflex', 'microdot'];

// Outline with optional corner radii.
function outline(pts, Klass = THREE.Shape) {
  // outer edges run counter-clockwise and holes clockwise, however they were written down
  let area = 0;
  for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; area += a[0] * b[1] - b[0] * a[1]; }
  if ((area < 0) === (Klass === THREE.Shape)) pts = [...pts].reverse();
  const s = new Klass(), n = pts.length;
  for (let i = 0; i < n; i++) {
    const [x, y, r = 0] = pts[i];
    if (!r) { if (i) s.lineTo(x, y); else s.moveTo(x, y); continue; }
    const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
    const da = Math.hypot(a[0] - x, a[1] - y) || 1, db = Math.hypot(b[0] - x, b[1] - y) || 1;
    const ra = Math.min(r, da * 0.49), rb = Math.min(r, db * 0.49);
    const ax = x + (a[0] - x) / da * ra, ay = y + (a[1] - y) / da * ra;
    if (i) s.lineTo(ax, ay); else s.moveTo(ax, ay);
    s.quadraticCurveTo(x, y, x + (b[0] - x) / db * rb, y + (b[1] - y) / db * rb);
  }
  s.closePath();
  return s;
}

// Large side faces keep their true normal, and the bevel blends into it, so long
// triangles don't show shading streaks.
function flattenSides(geo) {
  const p = geo.attributes.position, n = geo.attributes.normal, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), flat = new Map();
  const key = (i) => `${Math.round(p.getX(i) * 1e5)},${Math.round(p.getY(i) * 1e5)},${Math.round(p.getZ(i) * 1e5)}`;
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a); b.cross(c).normalize();
    if (Math.abs(b.x) > 0.985) for (let j = 0; j < 3; j++) flat.set(key(i + j), [b.x, b.y, b.z]);
  }
  for (let i = 0; i < p.count; i++) { const f = flat.get(key(i)); if (f && Math.abs(n.getX(i)) > 0.4) n.setXYZ(i, ...f); }
}

export class Kit {
  constructor(gun, att, M, out, low = false) {
    Object.assign(this, { gun, att, M, out, low, g: out.group, p: out.group });
    this.optic = att.optic && att.optic !== 'iron' ? att.optic : null;
    this.bMul = { short: 0.55, long: 1.4, heavy: 1.12, match: 1.3 }[att.barrel] || 1;
    this.rMul = { heavy: 1.3, match: 1.08 }[att.barrel] || 1;
    this.topY = 0.03; this.opticZ = 0; this.back = 0.1;
  }

  // ---- primitives (all go to the current parent)
  // Extruded outline, centred on x. o: x, b (bevel), s (bevel steps), holes, wf(z, y) width scale, smooth
  P(pts, w, mat, o = {}) {
    const b = this.low ? 0 : Math.min(o.b ?? 0.0022, w * 0.45);
    const shape = outline(pts);
    for (const h of o.holes || []) shape.holes.push(outline(h, THREE.Path));
    const depth = Math.max(0.0004, w - b * 2);
    let geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: o.s || 1, curveSegments: this.low ? 2 : 5 });
    geo.translate(0, 0, -depth / 2);
    geo.rotateY(-Math.PI / 2);
    if (o.wf) {
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) pos.setX(i, pos.getX(i) * o.wf(pos.getZ(i), pos.getY(i)));
      geo.computeVertexNormals();
    }
    if (!this.low && (o.smooth || o.s > 1)) { const g2 = toCreasedNormals(geo, 0.7); geo.dispose(); geo = g2; flattenSides(geo); }
    const m = new THREE.Mesh(geo, mat);
    m.position.x = o.x || 0;
    m.userData.edge = b > 0 && !(o.s > 1);
    this.p.add(m);
    return m;
  }
  // the same thin plate on both sides at +-x
  PP(pts, w, mat, x, o = {}) { for (const s of [-1, 1]) this.P(pts, w, mat, { ...o, x: s * x }); }
  B(w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0) { const m = box(this.p, w, h, d, mat, x, y, z, rx, ry, rz); m.userData.edge = true; return m; }
  BB(w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0) { for (const s of [-1, 1]) this.B(w, h, d, mat, s * x, y, z, rx, s * ry, s * rz); }
  // cylinder along Z between two z values
  Z(r, z0, z1, mat, y = 0, x = 0, seg = 16, r1 = r) { return cyl(this.p, r, Math.abs(z1 - z0), mat, x, y, (z0 + z1) / 2, this.low ? 8 : seg, r1); }
  X(r, len, mat, x, y, z, seg = 12) { return xcyl(this.p, r, len, mat, x, y, z, this.low ? 6 : seg); }
  V(r, h, mat, x, y, z, seg = 12, r1 = r) { return vcyl(this.p, r, h, mat, x, y, z, this.low ? 6 : seg, r1); }
  O(r, mat, x, y, z) { return ball(this.p, r, mat, x, y, z); }
  R(r, t, mat, x, y, z, seg = 18) { return ring(this.p, r, t, mat, x, y, z, seg); }
  T(a, b, r, mat, r1 = r) { return tube(this.p, a, b, r, r1, mat, 8, true); }
  // bent rod through a list of points
  rod(list, r, mat) { for (let i = 1; i < list.length; i++) this.T(list[i - 1], list[i], r, mat); }

  // ---- moving parts. Anything built inside fn moves with the group.
  part(name, pos, fn) {
    const g = new THREE.Group();
    g.position.set(...pos);
    g.userData.part = true;
    this.p.add(g);
    const prev = this.p; this.p = g; fn(g); this.p = prev;
    if (name) { this.out[name] = g; this.out[name + 'Home'] = g.position.clone(); }
    return g;
  }

  // ---- surface details
  // screw / pin heads on both sides
  pins(x, list, r = 0.0034, mat = MAT.metal) { for (const [z, y, rr] of list) this.X(rr || r, x * 2 + 0.0022, mat, 0, y, z, 10); }
  // vertical grooves on both sides (slide serrations, stamped ribs)
  serr(x, z, n, step, y, h, mat = MAT.dark, lean = 0, w = 0.0026) { for (let i = 0; i < n; i++) this.BB(0.0014, h, w, mat, x, y, z + i * step, lean); }
  // row of vents / slots on both sides
  slots(x, z, n, step, y, h, len, mat = MAT.dark) { for (let i = 0; i < n; i++) this.PP([[z + i * step, y - h / 2, h * 0.45], [z + i * step + len, y - h / 2, h * 0.45], [z + i * step + len, y + h / 2, h * 0.45], [z + i * step, y + h / 2, h * 0.45]], 0.0016, mat, x, { b: 0 }); }
  // picatinny rail; y is the surface it sits on. Returns the top surface height.
  rail(z0, z1, y, mat = MAT.dark, w = 0.0215) {
    const len = Math.abs(z1 - z0), mid = (z0 + z1) / 2;
    this.B(w * 0.72, 0.006, len, mat, 0, y + 0.002, mid);
    if (this.low) { this.B(w, 0.004, len, mat, 0, y + 0.006, mid); return y + 0.009; }
    this.B(w, 0.0032, len, mat, 0, y + 0.0056, mid);
    const n = Math.floor(len / 0.0102), z = Math.min(z0, z1) + (len - (n - 1) * 0.0102) / 2;
    for (let i = 0; i < n; i++) this.B(w * 0.9, 0.0026, 0.0056, mat, 0, y + 0.0082, z + i * 0.0102);
    return y + 0.0094;
  }
  // short rail blocks on the sides / bottom of a fore-end
  sideRail(x, y, z0, z1, mat = MAT.dark) {
    const len = Math.abs(z1 - z0), n = this.low ? 0 : Math.floor(len / 0.0102), z = Math.min(z0, z1) + 0.005;
    this.BB(0.005, 0.016, len, mat, x, y, (z0 + z1) / 2);
    for (let i = 0; i < n; i++) this.BB(0.0026, 0.019, 0.0056, mat, x + 0.0034, y, z + i * 0.0102);
  }
  underRail(y, z0, z1, mat = MAT.dark) {
    const len = Math.abs(z1 - z0), n = this.low ? 0 : Math.floor(len / 0.0102), z = Math.min(z0, z1) + 0.005;
    this.B(0.016, 0.005, len, mat, 0, y, (z0 + z1) / 2);
    for (let i = 0; i < n; i++) this.B(0.0195, 0.0026, 0.0056, mat, 0, y - 0.0034, z + i * 0.0102);
  }
  // where optics sit. always: the gun has this rail from the factory.
  mount(y, z0, z1, always = true, opticZ = (z0 + z1) / 2, mat = MAT.dark) {
    this.topY = always || this.optic ? this.rail(z0, z1, y, mat) : y;
    this.opticZ = opticZ;
  }
  // ejection port: a dark opening with a bolt face that slides back when the action cycles
  port(x, z0, z1, y0, y1, mat = MAT.steel) {
    const h = y1 - y0, len = z1 - z0;
    this.B(0.0016, h, len, MAT.tubeSide, x, (y0 + y1) / 2, (z0 + z1) / 2);
    this.part('portBolt', [x + 0.0009, (y0 + y1) / 2, z1 - 0.001], () => {
      this.B(0.0018, h * 0.8, len * 0.94, mat, 0, 0, -len * 0.47);
      this.B(0.0022, h * 0.16, len * 0.5, MAT.dark, 0, h * 0.18, -len * 0.62);
    });
  }
  // trigger with its guard. y: receiver underside
  trigger(z, y, o = {}) {
    const d = o.depth || 0.032, f = o.front ?? 0.036, r = o.rear ?? 0.028, t = 0.0036, mat = o.mat || MAT.dark;
    if (!o.noGuard) {
      this.P([[z - f, y + 0.009], [z - f, y - d * 0.7, 0.012], [z - f + 0.016, y - d, 0.01], [z + r - 0.008, y - d, 0.01], [z + r, y - d * 0.55, 0.008], [z + r, y + 0.009]], 0.0085, mat, {
        b: 0.0012, holes: [[[z - f + t, y + 0.002], [z + r - t, y + 0.002], [z + r - t, y - d * 0.52, 0.007], [z + r - 0.01, y - d + t, 0.008], [z - f + 0.018, y - d + t, 0.008], [z - f + t, y - d * 0.66, 0.01]]] });
    }
    for (const dz of o.twin ? [0, 0.016] : [0]) this.part(dz ? null : 'trigger', [0, y + 0.002, z + dz], () => {
      this.P([[-0.002, 0.002], [0.006, 0.002], [0.0045, -0.009, 0.006], [-0.0005, -0.018, 0.004], [-0.005, -0.0235], [-0.008, -0.0225], [-0.0045, -0.013, 0.006], [-0.003, -0.006, 0.004]], 0.0062, o.shoe || MAT.metal, { b: 0.001 });
    });
  }
  // pistol grip hanging from y at centre z
  grip(style, z, y, mat = this.M.furn) {
    const at = (l) => l.map(([a, b, r]) => [z + a, y + b, r]);
    const tex = MAT.rubber;
    if (style === 'a2') {
      this.P(at([[-0.024, 0.006], [0.026, 0.006], [0.028, -0.012, 0.01], [0.05, -0.09, 0.006], [0.012, -0.098, 0.006], [-0.002, -0.06, 0.004], [-0.0095, -0.047, 0.004], [-0.008, -0.032, 0.006], [-0.019, -0.012, 0.01]]), 0.03, mat, { b: 0.0075, s: 3 });
      this.PP(at([[-0.006, -0.022, 0.004], [0.022, -0.022, 0.004], [0.036, -0.078, 0.004], [0.011, -0.082, 0.004]]), 0.002, tex, 0.0148, { b: 0.0006 });
    } else if (style === 'moe') {
      this.P(at([[-0.024, 0.006], [0.034, 0.008], [0.03, -0.012, 0.012], [0.052, -0.088, 0.008], [0.044, -0.1, 0.006], [0.008, -0.1, 0.008], [-0.006, -0.05, 0.02], [-0.018, -0.016, 0.012]]), 0.032, mat, { b: 0.008, s: 3 });
      this.PP(at([[-0.008, -0.02, 0.006], [0.02, -0.02, 0.006], [0.037, -0.085, 0.006], [0.012, -0.087, 0.006]]), 0.0022, tex, 0.0157, { b: 0.0006 });
      for (let i = 0; i < 5; i++) this.B(0.012, 0.003, 0.003, tex, 0, y - 0.028 - i * 0.012, z + 0.0335 + i * 0.0033);
    } else if (style === 'ak') {
      this.P(at([[-0.018, 0.004], [0.018, 0.004], [0.02, -0.01, 0.008], [0.046, -0.088, 0.008], [0.016, -0.098, 0.008], [-0.002, -0.04, 0.02], [-0.014, -0.012, 0.01]]), 0.028, mat, { b: 0.0085, s: 3 });
      for (let i = 0; i < 6; i++) this.BB(0.0012, 0.0014, 0.024, MAT.dark, 0.0142, y - 0.03 - i * 0.008, z + 0.012 + i * 0.0025, 0.32);
      this.X(0.0036, 0.0295, MAT.steel, 0, y - 0.05, z + 0.016, 8);
    } else if (style === 'hk') {
      this.P(at([[-0.026, 0.008], [0.032, 0.008], [0.026, -0.016, 0.014], [0.034, -0.045, 0.02], [0.044, -0.096, 0.006], [0.006, -0.1, 0.006], [-0.002, -0.07, 0.006], [-0.008, -0.052, 0.006], [-0.006, -0.036, 0.008], [-0.02, -0.014, 0.01]]), 0.031, mat, { b: 0.007, s: 3 });
      this.PP(at([[-0.002, -0.026, 0.006], [0.02, -0.026, 0.006], [0.034, -0.086, 0.004], [0.01, -0.09, 0.004]]), 0.002, tex, 0.0152, { b: 0.0006 });
    } else if (style === 'slab') {
      this.P(at([[-0.02, 0.006], [0.024, 0.006], [0.044, -0.088, 0.004], [0.006, -0.096, 0.004]]), 0.03, mat, { b: 0.004, s: 2 });
      this.PP(at([[-0.01, -0.012], [0.018, -0.012], [0.035, -0.08], [0.01, -0.085]]), 0.0022, tex, 0.0148, { b: 0.0007 });
      this.pins(0.0155, [[z + 0.008, y - 0.03, 0.003], [z + 0.02, y - 0.07, 0.003]]);
    } else if (style === 'round') {
      this.P(at([[-0.016, 0.004], [0.016, 0.004], [0.02, -0.02, 0.012], [0.036, -0.074, 0.014], [0.024, -0.09, 0.012], [0.006, -0.084, 0.014], [-0.004, -0.04, 0.018]]), 0.032, mat, { b: 0.011, s: 4 });
    }
    this.out.rightGrip = [0.005, y - 0.045, z + 0.006];
  }

  // ---- barrel. from: hidden start, base: where the exposed part begins, tip: factory end
  barrel(o) {
    const y = o.y || 0, x = o.x || 0, r = o.r * this.rMul, mat = o.mat || MAT.metal;
    const kind = this.att.barrel, pistol = this.gun.cat === 'pistol';
    let end = o.base - (o.base - o.tip) * (o.fixed ? 1 : this.bMul);
    if (pistol && kind && kind !== 'stock') end = Math.min(o.tip, o.base) - { long: 0.034, ported: 0.026, match: 0.03 }[kind];
    const steps = o.steps || [[0, 1.3], [0.3, 1.3], [0.32, 1], [1, 1]];
    for (const xx of o.twin ? [-o.twin, o.twin] : [x]) {
      this.Z(r * 1.35, o.from, o.base - 0.004, mat, y, xx, 18);
      for (let i = 0; i < steps.length - 1; i++) {
        const [t0, r0] = steps[i], [t1, r1] = steps[i + 1];
        if (t1 - t0 < 0.03 && r0 !== r1) { const z = lerp(o.base, end, t0); this.Z(r * r0, z, z - 0.006, mat, y, xx, 18, r * r1); continue; }
        this.Z(r * r0, lerp(o.base, end, t0), lerp(o.base, end, t1), mat, y, xx, 18, r * r1);
      }
      if (o.flutes && !this.low) for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.5; this.Z(r * 0.2, lerp(o.base, end, 0.36), lerp(o.base, end, 0.92), MAT.dark, y + Math.sin(a) * r * 0.9, xx + Math.cos(a) * r * 0.9, 6); }
      dressBarrel(this, kind, lerp(o.base, end, pistol ? 0 : 0.34), end, r * steps[steps.length - 1][1], y, xx);
      const bore = new THREE.Mesh(new THREE.CircleGeometry(r * 0.55, 14), MAT.tubeSide);
      bore.position.set(xx, y, end - 0.0006); bore.rotation.y = Math.PI; this.p.add(bore);
    }
    this.bEnd = end; this.bR = r; this.bY = y;
    const type = this.att.muzzle || 'none';
    const mz = type === 'none' ? this.tip(o.muzzle || 'crown', end, r, y, o) : buildMuzzle(this, type, end, r, y, pistol);
    this.out.muzzle.position.set(0, y, mz);
    return end;
  }
  // factory muzzle devices
  tip(style, z, r, y, o) {
    const D = MAT.dark, S = MAT.metal;
    if (style === 'cage') {
      this.Z(r * 1.35, z + 0.004, z - 0.006, D, y); this.Z(r * 1.45, z - 0.006, z - 0.014, D, y, 0, 16);
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; this.Z(r * 0.36, z - 0.012, z - 0.038, D, y + Math.sin(a) * r * 1.1, Math.cos(a) * r * 1.1, 6); }
      this.Z(r * 0.95, z - 0.01, z - 0.036, MAT.tubeSide, y, 0, 10); this.R(r * 1.1, r * 0.36, D, 0, y, z - 0.039, 14); return z - 0.042;
    }
    if (style === 'prong') {
      this.Z(r * 1.35, z + 0.004, z - 0.012, D, y);
      for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + 0.5; this.Z(r * 0.5, z - 0.01, z - 0.05, D, y + Math.sin(a) * r * 0.95, Math.cos(a) * r * 0.95, 8, r * 0.36); } return z - 0.05;
    }
    if (style === 'slant') {
      this.Z(r * 1.35, z + 0.003, z - 0.012, D, y);
      this.P([[z - 0.01, y - r * 1.2], [z - 0.034, y - r * 1.2], [z - 0.016, y + r * 1.2], [z - 0.01, y + r * 1.2]], r * 2.2, D, { b: r * 0.6, s: 2 }); return z - 0.028;
    }
    if (style === 'ak74') {
      this.Z(r * 1.75, z + 0.004, z - 0.05, D, y, 0, 18); this.BB(0.002, r * 1.6, 0.012, MAT.tubeSide, r * 1.7, y, z - 0.024); this.BB(0.002, r * 1.2, 0.004, MAT.tubeSide, r * 1.72, y, z - 0.041);
      this.Z(r * 1.35, z - 0.05, z - 0.06, S, y, 0, 16); this.V(0.0022, 0.004, MAT.tubeSide, 0.004, y + r * 1.7, z - 0.012, 6); return z - 0.06;
    }
    if (style === 'long') {
      this.Z(r * 1.4, z + 0.004, z - 0.014, D, y); this.Z(r * 1.25, z - 0.014, z - 0.078, D, y, 0, 16);
      for (let i = 0; i < 3; i++) this.B(r * 2.6, 0.0022, 0.044, MAT.tubeSide, 0, y, z - 0.046, 0, 0, i * Math.PI / 3); this.Z(r * 1.42, z - 0.07, z - 0.078, S, y); return z - 0.078;
    }
    if (style === 'cone') { this.Z(r * 1.5, z + 0.006, z - 0.012, D, y); this.Z(r * 1.35, z - 0.012, z - 0.05, D, y, 0, 18, r * 2.5); this.R(r * 2.4, 0.0016, S, 0, y, z - 0.05, 18); return z - 0.05; }
    if (style === 'booster') { this.Z(r * 1.7, z + 0.012, z - 0.022, D, y, 0, 18); for (let i = 0; i < 4; i++) this.R(r * 1.72, 0.0012, S, 0, y, z + 0.006 - i * 0.007); this.Z(r * 1.5, z - 0.022, z - 0.056, D, y, 0, 18, r * 2.7); return z - 0.056; }
    if (style === 'cutts') { this.Z(r * 1.5, z + 0.006, z - 0.05, D, y, 0, 16); for (let i = 0; i < 4; i++) this.B(r * 1.7, r * 0.9, 0.0045, MAT.tubeSide, 0, y + r * 1.15, z - 0.008 - i * 0.0105); this.R(r * 1.5, 0.0014, S, 0, y, z - 0.049); return z - 0.05; }
    if (style === 'tank') {
      const w = r * 5.2; this.Z(r * 1.45, z + 0.01, z - 0.02, D, y, 0, 16);
      for (const dz of [0, 0.036]) this.PP([[z - 0.014 - dz, y - r * 1.5], [z - 0.03 - dz, y - r * 1.5], [z - 0.03 - dz, y + r * 1.5], [z - 0.014 - dz, y + r * 1.5]], w * 0.28, D, w * 0.36, { b: 0.0015 });
      this.B(w * 0.98, 0.006, 0.062, D, 0, y + r * 1.35, z - 0.04); this.B(w * 0.98, 0.006, 0.062, D, 0, y - r * 1.35, z - 0.04); this.Z(r * 1.2, z - 0.02, z - 0.07, D, y, 0, 14); return z - 0.074;
    }
    if (style === 'arrow') {
      this.Z(r * 1.4, z + 0.012, z - 0.012, D, y, 0, 16);
      for (const s of [-1, 1]) for (const dz of [0, 0.04]) { const m = this.B(0.045, r * 2.7, 0.009, D, s * 0.021, y, z - 0.028 - dz, 0, -s * 0.62); m.userData.edge = true; }
      this.B(0.03, r * 2.75, 0.088, D, 0, y, z - 0.05); this.BB(0.01, r * 1.4, 0.014, MAT.tubeSide, 0.0125, y, z - 0.044); this.BB(0.01, r * 1.4, 0.014, MAT.tubeSide, 0.0125, y, z - 0.082); return z - 0.096;
    }
    if (style === 'chamber2') {
      this.Z(r * 1.3, z + 0.004, z - 0.01, D, y); this.P([[z - 0.008, y - r * 1.5, 0.003], [z - 0.062, y - r * 1.5, 0.003], [z - 0.062, y + r * 1.5, 0.003], [z - 0.008, y + r * 1.5, 0.003]], r * 3.2, D, { b: 0.003, s: 2 });
      for (const dz of [0.022, 0.044]) this.BB(0.0016, r * 1.9, 0.011, MAT.tubeSide, r * 1.6, y, z - dz); return z - 0.062;
    }
    if (style === 'nut') { this.Z(r * 1.4, z + 0.016, z, D, y, 0, 14); for (let i = 0; i < 3; i++) this.R(r * 1.4, 0.0008, S, 0, y, z + 0.003 + i * 0.005); return z; }
    this.Z(r * 1.12, z + 0.008, z + 0.0005, o.crownMat || MAT.dark, y, 0, 16);
    return z;
  }

  // ---- iron sights. front / rear: { z, y (surface), style }
  irons(y, front, rear) {
    this.iron = { y, rear: rear.z };
    const f = front, q = rear, fz = f.onBarrel ? Math.max(f.z, this.bEnd + 0.018) : f.z; this.iron.front = fz;
    if (this.optic || this.gun.noIrons) return;
    const D = MAT.dark, h = y - f.y;
    const post = () => { this.V(0.0013, 0.012, D, 0, y - 0.006, fz, 8, 0.001); this.B(0.0018, 0.0018, 0.0004, MAT.white, 0, y - 0.0016, fz + 0.0013); };
    if (f.style === 'tower') {
      // A-frame block pinned to the barrel
      this.P([[fz - 0.02, f.y - 0.008], [fz + 0.022, f.y - 0.008], [fz + 0.018, f.y + 0.004], [fz + 0.0075, y - 0.012, 0.003], [fz - 0.007, y - 0.012, 0.003], [fz - 0.012, f.y + 0.004]], 0.012, D, { b: 0.0016, holes: [[[fz - 0.004, f.y + 0.008, 0.002], [fz + 0.0105, f.y + 0.008, 0.002], [fz + 0.003, y - 0.02, 0.002], [fz - 0.0015, y - 0.02, 0.002]]] });
      this.BB(0.002, 0.018, 0.012, D, 0.0068, y - 0.007, fz, 0, 0, -0.18); post();
    } else if (f.style === 'hood') {
      this.B(0.013, h - 0.008, 0.016, D, 0, f.y + (h - 0.012) / 2, fz); this.B(0.014, 0.006, 0.024, D, 0, f.y + 0.002, fz);
      const rr = this.R(0.0092, 0.0015, D, 0, y - 0.001, fz, 20); rr.scale.z = 4; post();
    } else if (f.style === 'ears') {
      this.B(0.015, 0.008, 0.02, D, 0, f.y + 0.003, fz); this.B(0.009, Math.max(0.004, h - 0.01), 0.012, D, 0, f.y + (h - 0.01) / 2, fz);
      this.PP([[fz - 0.005, f.y + 0.004], [fz + 0.007, f.y + 0.004], [fz + 0.003, y + 0.003, 0.002], [fz - 0.004, y + 0.003, 0.002]], 0.0022, D, 0.0082); post();
    } else if (f.style === 'ramp') {
      this.P([[fz - 0.008, f.y - 0.002], [fz + 0.03, f.y - 0.002], [fz, y - 0.004], [fz - 0.006, y - 0.004]], 0.006, D, { b: 0.0008 }); this.B(0.0022, 0.006, 0.006, D, 0, y - 0.003, fz - 0.002); this.B(0.0017, 0.0022, 0.0004, MAT.white, 0, y - 0.0014, fz + 0.0012);
    } else if (f.style === 'bead') {
      this.B(0.0045, Math.max(0.002, h - 0.002), 0.008, D, 0, f.y + h / 2 - 0.002, fz); const b = this.O(0.0022, MAT.brass, 0, y - 0.0016, fz); b.userData.edge = false;
    }
    // sights mounted on a hinged cover move with it
    const host = this.coverOptic && q.y >= this.topY - 0.001 ? this.host(this.out.cover) : null, prev = this.p;
    if (host) this.p = host;
    const qh = y - q.y;
    if (q.style === 'peep' || q.style === 'ghost') {
      const r = q.style === 'ghost' ? 0.0098 : 0.0082;
      this.B(0.022, 0.006, 0.022, D, 0, q.y + 0.002, q.z); this.B(0.014, Math.max(0.003, qh - r - 0.002), 0.006, D, 0, q.y + (qh - r) / 2, q.z);
      const a = this.R(r, 0.0013, D, 0, y, q.z, 24); a.scale.z = 1.6;
      if (q.style === 'peep') this.PP([[q.z - 0.012, q.y], [q.z + 0.01, q.y], [q.z + 0.005, y + 0.006, 0.003], [q.z - 0.005, y + 0.006, 0.003]], 0.0022, D, 0.0122);
      this.X(0.0042, 0.006, D, 0.0145, q.y + 0.008, q.z, 10);
    } else if (q.style === 'leaf') {
      // tangent leaf with a notch and a range slider
      this.P([[q.z - 0.05, q.y], [q.z + 0.004, q.y], [q.z + 0.004, q.y + 0.005], [q.z - 0.05, q.y + 0.008]], 0.015, D, { b: 0.001 });
      this.P([[q.z - 0.046, q.y + 0.006], [q.z + 0.002, y - 0.0085], [q.z + 0.002, y - 0.0055], [q.z - 0.046, q.y + 0.01]], 0.011, MAT.metal, { b: 0.0006 });
      this.B(0.017, 0.006, 0.008, D, 0, lerp(q.y + 0.008, y - 0.007, 0.45), q.z - 0.024); this.BB(0.0052, 0.0075, 0.0035, D, 0.0052, y - 0.0034, q.z + 0.001); this.B(0.0156, 0.003, 0.0035, D, 0, y - 0.0078, q.z + 0.001);
    } else if (q.style === 'notch') {
      this.B(0.018, Math.max(0.003, qh - 0.0055), 0.009, D, 0, q.y + (qh - 0.0055) / 2, q.z); this.BB(0.0058, 0.0065, 0.008, D, 0.0058, y - 0.0032, q.z);
    } else if (q.style === 'drum') {
      this.B(0.022, 0.007, 0.026, D, 0, q.y + 0.003, q.z); const m = this.Z(0.0112, q.z - 0.007, q.z + 0.007, D, y - 0.0185, 0, 18); m.rotation.x = 0.2;
      const a = this.R(0.0078, 0.0015, D, 0, y, q.z, 22); a.scale.z = 1.8; this.BB(0.003, 0.014, 0.018, D, 0.0118, q.y + 0.011, q.z);
    }
    this.p = prev;
  }
  // child group of a moving part that still uses gun coordinates
  host(part) { const h = new THREE.Group(); h.position.copy(part.position).negate(); part.add(h); return h; }

  // ---- magazines
  // piece of a curved magazine body. s: fraction along the length, t: fraction front(0)..rear(1)
  arc(len, d, curve, s0, s1, t0, t1, w, mat, o = {}) {
    const n = Math.max(1, Math.round((s1 - s0) * (this.low ? 4 : 10))), F = [], R = [];
    const at = (s) => { const a = curve * s; if (Math.abs(curve) < 0.01) return [0, -len * s, 0]; const r = len / curve; return [-(1 - Math.cos(a)) * r, -Math.sin(a) * r, a]; };
    for (let i = 0; i <= n; i++) {
      const s = lerp(s0, s1, i / n), [z, y, a] = at(s), cz = Math.cos(a), sy = -Math.sin(a);
      F.push([z + cz * (t0 - 0.5) * d, y + sy * (t0 - 0.5) * d]); R.push([z + cz * (t1 - 0.5) * d, y + sy * (t1 - 0.5) * d]);
    }
    return this.P([...F, ...R.reverse()], w, mat, { b: o.b ?? 0.0015, ...o });
  }
  round(x, y, z, r, len) { // cartridge pointing forward; the tip shows the ammunition type
    const tip = TIPS[this.att.ammo];
    this.Z(r, z + len * 0.5, z - len * 0.12, MAT.brass, y, x, 10); this.Z(r * 0.78, z - len * 0.12, z - len * 0.5, MAT.copper, y, x, 10, r * 0.2);
    if (tip) this.Z(r * 0.62, z - len * 0.3, z - len * 0.505, tip, y, x, 10, r * 0.2);
    else if (this.att.ammo === 'hp') this.Z(r * 0.5, z - len * 0.36, z - len * 0.502, MAT.tubeSide, y, x, 10, r * 0.4);
  }
  // o: z, y, len, w, d, curve, style, mat. style: gi, poly, steel, waffle, clear, stick, box
  mag(o) {
    const { out, att } = this, drum = att.mag === 'drum', quad = att.mag === 'quad', ext = att.mag === 'ext' ? 1.35 : quad ? 1.22 : 1;
    const mat = o.mat || MAT.metal, w = o.w || 0.024, d = o.d || 0.06, c = o.curve || 0, st = o.style || 'gi';
    const len = drum ? 0.055 : o.len * ext;
    this.part('mag', [o.x || 0, o.y, o.z], (g) => {
      g.rotation.x = o.lean || 0;
      const cv = c * (drum ? 0.2 : ext);
      this.arc(len, d, cv, -0.1, 1, 0, 1, w, mat, { b: 0.0024, s: 2 });
      const A = (s0, s1, t0, t1, ww, m) => this.arc(len, d, cv, s0, s1, t0, t1, ww, m, { b: 0.0006 });
      if (quad) { A(0.34, 0.99, 0.0, 1.0, w * 1.62, mat); A(0.26, 0.36, 0.03, 0.97, w * 1.32, mat); for (let i = 0; i < 4; i++) A(0.42 + i * 0.13, 0.455 + i * 0.13, 0.08, 0.92, w * 1.66, MAT.dark); }
      if (drum) this.drum(len, o);
      else if (!this.low) {
        if (st === 'gi') { A(0.16, 0.93, 0.2, 0.27, w + 0.0022, mat); A(0.16, 0.93, 0.68, 0.75, w + 0.0022, mat); A(0.1, 0.13, 0, 1, w + 0.0018, mat); }
        if (st === 'steel') { for (let i = 0; i < 3; i++) A(0.2 + i * 0.03, 0.94, 0.2 + i * 0.25, 0.27 + i * 0.25, w + 0.0028, mat); A(0.08, 0.96, 0.93, 1.05, w * 0.42, mat); A(0.06, 0.1, 0, 1, w + 0.002, mat); }
        if (st === 'poly') { for (let i = 0; i < 6; i++) A(0.38 + i * 0.09, 0.42 + i * 0.09, 0.03, 0.97, w + 0.0026, mat); A(0.12, 0.34, 0.2, 0.8, w + 0.0016, mat); A(0.02, 0.97, -0.03, 0.05, w * 0.6, mat); }
        if (st === 'waffle') for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) A(0.2 + i * 0.19, 0.34 + i * 0.19, 0.12 + j * 0.42, 0.46 + j * 0.42, w + 0.0024, mat);
        if (st === 'clear') { for (let i = 0; i < 7; i++) A(0.14 + i * 0.115, 0.18 + i * 0.115, 0.14, 0.9, w * 0.96 + 0.0014, MAT.brass); A(0.02, 0.97, 0.46, 0.52, w + 0.0024, MAT.dark); A(0.3, 0.36, -0.02, 1.02, w + 0.0036, MAT.dark); }
        if (st === 'stick') { for (let i = 0; i < 5; i++) { const s = 0.24 + i * 0.15; A(s, s + 0.03, 0.68, 0.82, w + 0.0012, MAT.tubeSide); } A(0.05, 0.96, 0.36, 0.44, w + 0.002, mat); }
        if (st === 'box') { A(0.18, 0.86, 0.12, 0.88, w + 0.002, mat); A(0.3, 0.74, 0.24, 0.76, w + 0.0034, mat); }
      }
      if (!drum && !o.noFloor) {
        const m2 = o.floor || (st === 'poly' || st === 'waffle' ? mat : MAT.dark);
        this.arc(len, d, cv, 1 - 0.006 / len, 1 + 0.008 / len, -0.04, 1.05, (quad ? w * 1.62 : w) + 0.0055, m2, { b: 0.0015 });
        if (att.mag === 'fast') pullTab(this, len, d, cv, w);
      }
      if (!this.low) { const r = o.rr || 0.0052; this.round(w * 0.16, len * 0.1 + r * 0.7, -0.002, r, d * 0.86); this.B(w * 0.8, 0.002, d * 0.8, MAT.dark, 0, len * 0.1, 0); }
    });
    out.magAnim = 'drop'; out.magIdleVisible = true; out.magLen = len; out.magGrab = [0, -len * 0.55, c ? -len * c * 0.15 : 0];
  }
  drum(len) {
    const m = MAT.dark, y = -len - 0.034, r = 0.056;
    this.X(r, 0.062, m, 0, y, 0.004, 30); this.X(r * 0.94, 0.068, MAT.blackPoly, 0, y, 0.004, 30); this.X(r * 0.3, 0.074, MAT.metal, 0, y, 0.004, 16);
    if (!this.low) for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; this.BB(0.002, 0.004, r * 0.48, m, 0.0345, y + Math.sin(a) * r * 0.6, 0.004 + Math.cos(a) * r * 0.6, -a); }
    this.B(0.03, 0.03, 0.05, m, 0, -len + 0.006, 0);
  }

  // ---- stocks. build(kit) draws the factory stock; attachments can replace it.
  stock(y, build, o = {}) {
    const a = this.att.stock, z = this.back;
    this.part('stock', [0, 0, 0], () => {
      if (a && a !== 'std') buildStock(this, a, z, y); else build(z, y);
    });
    if (o.fixed) this.out.stockFixed = true;
  }
  // rubber butt pad following a line from top to bottom
  pad(z0, y0, z1, y1, t = 0.014, w = 0.036, mat = MAT.rubber) { return this.P([[z0, y0, 0.005], [z0 + t, y0 - 0.002, 0.005], [z1 + t, y1, 0.005], [z1, y1, 0.005]], w, mat, { b: 0.004, s: 2 }); }

  // ---- under-barrel mount at surface y, centre z; hand: default support hand point
  under(y, z, x, hand) {
    const u = this.att.under; let lg = hand;
    if (['vgrip', 'stub', 'ergo', 'agrip'].includes(u)) { lg = buildGrip(this, u, y, z); this.out.vertGrip = u !== 'agrip'; }
    else if (u === 'laser') this.out.laser = buildLaser(this, x, y + 0.022, z);
    else if (u === 'flashlight') this.out.light = buildLight(this, x, y + 0.022, z);
    else if (u === 'bipod') buildBipod(this, (this.bY || 0) - this.bR - 0.006, Math.max(this.bEnd + 0.06, z - 0.12));
    this.out.leftGrip = lg;
  }

  // final numbers for the view model
  finish(o = {}) {
    const { out, gun } = this, small = gun.cat === 'pistol';
    let sightY = this.iron ? this.iron.y : this.topY + 0.03, rearZ = this.iron ? this.iron.rear : this.back - 0.02;
    if (this.optic && (!small || PISTOL_OPTICS.includes(this.optic))) {
      const on = small && out.slide && !this.fixedOptic ? out.slide : this.coverOptic ? out.cover : null;
      const prev = this.p; this.p = on ? this.host(on) : this.g;
      const r = buildOptic(this, this.optic, this.topY, this.opticZ, small); this.p = prev;
      sightY = r.sightY; rearZ = r.rearZ; out.reticle = r.reticle || null; out.scope = !!r.scope;
    }
    // the point the eye holds on target: front sight tip, or the middle of the optic
    out.sightY = sightY; out.frontZ = this.optic ? this.opticZ : this.iron?.front ?? this.bEnd ?? -0.3;
    if (small) { out.adsZ = (this.optic ? -0.3 : -0.44) - rearZ; out.hip.set(0.088, -0.118, -0.40); }
    else {
      const eye = this.optic ? ({ reddot: 0.115, microdot: 0.105, reflex: 0.125, holo: 0.115, hybrid: 0.075 }[this.optic] || 0.2) : 0.2;
      out.adsZ = Math.min(-eye - rearZ, (this.optic ? 0.02 : -0.12) - this.back);
      out.hip.set(0.15, -0.165, ['sniper', 'lmg', 'marksman'].includes(gun.cat) ? -0.55 : -0.5);
    }
    // keep the firing hand and forearm out of the sight picture on guns gripped far back
    out.adsZ = Math.min(out.adsZ, (this.optic ? -0.16 : -0.25) - out.rightGrip[2]);
    if (o.hip) out.hip.add(new THREE.Vector3(...o.hip));
    out.eject.set(...(o.eject || [0.025, 0.012, -0.03]));
    out.reload = o.reload || 'ar';
    out.rack = o.rack || null; // where the support hand grabs the charging handle
    out.travel = o.travel || 0.06;
    out.recip = !!o.recip;
    out.flashSize = o.flash || { shotgun: 0.24, sniper: 0.26, lmg: 0.2, marksman: 0.2, ar: 0.17, smg: 0.13, pistol: 0.12 }[gun.cat] || 0.16;
  }
}

// ---------------------------------------------------------------- finishing pass
// Merges meshes per moving part. Guns carried by others get plain projected textures.
// Guns seen up close also keep every point's place on the finished gun, which the
// surface shader (gunskin.js) uses for grain, wear, grime and corner shading.
const volumes = new Map();
function volumeFor(key, tris) {
  let v = volumes.get(key); if (v) { volumes.delete(key); volumes.set(key, v); return v; }
  v = buildVolume(tris, SKIN_OPT.low ? 260000 : 900000); volumes.set(key, v);
  if (volumes.size > 8) { const [k, old] = volumes.entries().next().value; volumes.delete(k); old.tex.dispose(); }
  return v;
}
const hash = (x, y, z) => { const s = Math.sin(x * 1271.3 + y * 3117.7 + z * 7457.1) * 43758.5; return s - Math.floor(s); };

export function finishGun(out, camo, low, id = '', key = '') {
  const root = out.group; root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), m4 = new THREE.Matrix4(), local = new THREE.Matrix4(), nm = new THREE.Matrix3(), p = new THREE.Vector3(), n = new THREE.Vector3(), tris = [], made = []; let back = 9;
  const plain = (o, mt) => {
    const tile = mt === camo ? [0.1, 0.1] : (mt.userData.wood ? [0.1, 0.24] : [mt.userData.tile || 0.09, mt.userData.tile || 0.09]), wood = !!mt.userData.wood, geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal') geo.deleteAttribute(k);
    const pos = geo.attributes.position, nor = geo.attributes.normal, cnt = pos.count, uv = new Float32Array(cnt * 2);
    for (let i = 0; i < cnt; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(m4); n.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize();
      const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z); let a, b;
      if (ax >= ay && ax >= az) { a = p.y; b = p.z; } else if (ay >= az) { a = p.x + 0.37; b = p.z; } else { a = p.x + 0.71; b = p.y; }
      if (wood) { uv[i * 2] = a / tile[0]; uv[i * 2 + 1] = b / tile[1]; } else { uv[i * 2] = b / tile[0]; uv[i * 2 + 1] = a / tile[1]; }
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return geo;
  };
  const close = (o) => {
    const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal') geo.deleteAttribute(k);
    const P = geo.attributes.position.array, N = geo.attributes.normal.array, cnt = P.length / 3, G = new Float32Array(cnt * 4), Q = new Float32Array(cnt * 3), T = new Float32Array(cnt * 3), edge = o.userData.edge, flip = m4.determinant() < 0;
    for (let i = 0; i < cnt; i++) {
      const j = i * 3, mx = Math.max(Math.abs(N[j]), Math.abs(N[j + 1]), Math.abs(N[j + 2]));
      p.set(P[j], P[j + 1], P[j + 2]).applyMatrix4(m4); n.set(N[j], N[j + 1], N[j + 2]).applyMatrix3(nm).normalize();
      G[i * 4] = p.x; G[i * 4 + 1] = p.y; G[i * 4 + 2] = p.z; G[i * 4 + 3] = edge && mx < 0.93 ? 0.7 + 0.3 * hash(Math.round(p.z * 40), Math.round(p.y * 60), 3) : 0;
      Q[j] = n.x; Q[j + 1] = n.y; Q[j + 2] = n.z; T[j] = p.x; T[j + 1] = p.y; T[j + 2] = p.z;
    }
    if (!flip) { T.fill = !!(o.userData.fill || o.geometry.parameters?.openEnded); tris.push(T); if (out.stock && !out.stockFixed) for (let q = o; q; q = q.parent) if (q === out.stock) { for (let i = 2; i < T.length; i += 3) if (T[i] < back) back = T[i]; break; } }
    geo.setAttribute('gpos', new THREE.BufferAttribute(G, 4)); geo.setAttribute('gnor', new THREE.BufferAttribute(Q, 3));
    return geo;
  };
  const visit = (part) => {
    const byMat = new Map(), kids = [], drop = [], partInv = new THREE.Matrix4().copy(part.matrixWorld).invert();
    const walk = (o) => {
      for (const c of o.children) {
        if (c.userData.part) { kids.push(c); continue; }
        if (c.isMesh) {
          const mt = c.material;
          if (mt.transparent || mt.isMeshBasicMaterial || c.renderOrder) continue;
          if (!byMat.has(mt)) byMat.set(mt, []);
          byMat.get(mt).push(c);
          drop.push(c);
        } else walk(c);
      }
    };
    walk(part);
    for (const [mt, list] of byMat) {
      const skin = !low && mt.userData.skin;
      const geos = list.map((o) => { m4.multiplyMatrices(inv, o.matrixWorld); nm.getNormalMatrix(m4); const geo = skin ? close(o) : plain(o, mt); geo.applyMatrix4(local.multiplyMatrices(partInv, o.matrixWorld)); return geo; });
      const merged = mergeGeometries(geos, false); geos.forEach((q) => q.dispose());
      const mesh = new THREE.Mesh(merged, mt); part.add(mesh); if (skin) made.push(mesh);
    }
    for (const o of drop) { o.parent.remove(o); o.geometry.dispose(); }
    kids.forEach(visit);
  };
  visit(root);
  if (low || !made.length) return;
  // one copy of each finish for this gun, all reading the same voxel copy of its shape
  const vol = volumeFor(key, tris), plate = plateFor(id, tris, out.rightGrip), mats = new Map(), muzzle = out.muzzle.position.z, open = out.skinOpen = new THREE.Vector2(0, back);
  for (const mesh of made) { const b = mesh.material; if (!mats.has(b)) mats.set(b, skinFor(b, { vol, plate, muzzle, open })); mesh.material = mats.get(b); mesh.castShadow = mesh.receiveShadow = true; }
}

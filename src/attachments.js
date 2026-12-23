// Every attachment that can be mounted on a gun. Round parts are turned from profiles,
// so tubes have real wall thickness, chamfers and grooves; ports are cut as gaps in the turning.
// All coordinates are in gun space: the barrel points to -Z. k is the gun's construction kit.
import * as THREE from 'three';
import { MAT } from './gunparts.js';

// anodised finish: same colour as the guns' dark parts with a much finer grain
const fine = (m, tile, k) => { const c = m.clone(); c.userData = { ...m.userData, tile }; if (c.normalScale) c.normalScale.multiplyScalar(k); return c; };
const D = fine(MAT.dark, 0.035, 0.4), ME = MAT.metal, S = MAT.steel, K = MAT.blackPoly, R = MAT.rubber, H = MAT.tubeSide, A = MAT.alu;
const TAU = Math.PI * 2, X = 'x', Y = 'y';

// ---------------------------------------------------------------- turning and extruding
// prof: closed outline [z, r] listed along the outside with z rising, then back along the inside.
// arc: [from, to] in radians for a partial turning (0 = right, PI / 2 = up). knurl: number of ridges.
function turn(k, prof, mat, x, y, z, o = {}) {
  const seg = o.knurl ? o.knurl * 2 : k.low ? 10 : o.seg || 30, arc = o.arc, a0 = arc ? arc[0] : 0, a1 = arc ? arc[1] : TAU;
  const n = arc ? Math.max(2, Math.round((seg * (a1 - a0)) / TAU)) : seg, P = [], N = [], m = prof.length, seq = o.open ? m - 1 : m;
  const nrm = []; for (let i = 0; i < seq; i++) { const a = prof[i], b = prof[(i + 1) % m], dz = b[0] - a[0], dr = b[1] - a[1], l = Math.hypot(dz, dr) || 1; nrm.push([-dr / l, dz / l]); }
  const blend = (i, j) => { const a = nrm[i], b = nrm[j]; if (!a || !b || a[0] * b[0] + a[1] * b[1] < 0.8) return a; const s = [a[0] + b[0], a[1] + b[1]], l = Math.hypot(...s); return [s[0] / l, s[1] / l]; };
  const rr = (r, i) => (o.knurl && i % 2 ? r - (o.cut || 0.0006) : r);
  for (let i = 0; i < seq; i++) {
    const p = prof[i], q = prof[(i + 1) % m]; if (p[1] <= 0 && q[1] <= 0) continue;
    const np = blend(i, o.open ? i - 1 : (i + m - 1) % m), nq = blend(i, o.open ? i + 1 : (i + 1) % m);
    for (let j = 0; j < n; j++) {
      const s = a0 + ((a1 - a0) * j) / n, t = a0 + ((a1 - a0) * (j + 1)) / n, cs = Math.cos(s), ss = Math.sin(s), ct = Math.cos(t), st = Math.sin(t);
      const p0 = rr(p[1], j), p1 = rr(p[1], j + 1), q0 = rr(q[1], j), q1 = rr(q[1], j + 1);
      const v = (r, c, w, zz, nn) => { P.push(r * c, r * w, zz); N.push(nn[1] * c, nn[1] * w, nn[0]); };
      v(p0, cs, ss, p[0], np); v(p1, ct, st, p[0], np); v(q1, ct, st, q[0], nq);
      v(p0, cs, ss, p[0], np); v(q1, ct, st, q[0], nq); v(q0, cs, ss, q[0], nq);
    }
  }
  if (arc) {
    const c2 = prof.map((p) => new THREE.Vector2(p[0], p[1])), tris = THREE.ShapeUtils.triangulateShape(c2, []);
    for (const [ang, sgn] of [[a0, -1], [a1, 1]]) {
      const c = Math.cos(ang), s = Math.sin(ang), nx = -s * sgn, ny = c * sgn;
      for (const t of tris) {
        const v = t.map((i) => [prof[i][1] * c, prof[i][1] * s, prof[i][0]]);
        const ux = v[1][0] - v[0][0], uy = v[1][1] - v[0][1], uz = v[1][2] - v[0][2], wx = v[2][0] - v[0][0], wy = v[2][1] - v[0][1], wz = v[2][2] - v[0][2];
        if ((uy * wz - uz * wy) * nx + (uz * wx - ux * wz) * ny < 0) v.reverse();
        for (const q of v) { P.push(...q); N.push(nx, ny, 0); }
      }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  if (o.knurl) g.computeVertexNormals();
  if (o.axis === Y) g.rotateX(-Math.PI / 2); else if (o.axis === X) g.rotateY(Math.PI / 2);
  const mesh = new THREE.Mesh(g, mat); mesh.position.set(x, y, z); mesh.userData.fill = !arc; k.p.add(mesh); return mesh;
}
// plain pipe with small chamfers
const pipe = (z0, z1, ro, ri, c = 0.0007) => [[z0, ro - c], [z0 + c, ro], [z1 - c, ro], [z1, ro - c], [z1, ri], [z0, ri]];
const rod = (z0, z1, r, c = 0.0006) => [[z0, 0], [z0, r - c], [z0 + c, r], [z1 - c, r], [z1, r - c], [z1, 0]];
// front view outline [x, y, corner radius] extruded between two depths
function plate(k, pts, z0, z1, mat, o = {}) {
  const path = (list, C) => {
    const s = new C(), n = list.length;
    list.forEach((p, i) => {
      const a = list[(i + n - 1) % n], b = list[(i + 1) % n], r = p[2] || 0;
      if (!r) { i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1]); return; }
      const la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]), q = Math.min(r, la * 0.49, lb * 0.49);
      const s0 = [p[0] + ((a[0] - p[0]) / la) * q, p[1] + ((a[1] - p[1]) / la) * q]; i ? s.lineTo(...s0) : s.moveTo(...s0);
      s.quadraticCurveTo(p[0], p[1], p[0] + ((b[0] - p[0]) / lb) * q, p[1] + ((b[1] - p[1]) / lb) * q);
    });
    s.closePath(); return s;
  };
  const sh = path(pts, THREE.Shape), b = k.low ? 0 : o.b ?? 0.0006; for (const h of o.holes || []) sh.holes.push(path(h, THREE.Path));
  const g = new THREE.ExtrudeGeometry(sh, { depth: Math.max(0.0003, z1 - z0 - b * 2), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 1, curveSegments: k.low ? 2 : 6 });
  g.translate(0, 0, z0 + b); const m = new THREE.Mesh(g, mat); m.userData.edge = b > 0; if (o.pos) m.position.set(...o.pos); if (o.rx) m.rotation.x = o.rx; k.p.add(m); return m;
}
const bolt = (k, x, y, z, r = 0.0032, axis = X, len = 0.004) => { // socket-head screw
  const f = axis === X ? Math.sign(x) || 1 : 1, m = turn(k, [[0, 0], [0, r], [len - 0.0005, r], [len, r - 0.0005], [len, r * 0.5], [len * 0.45, r * 0.5], [len * 0.45, 0]], ME, x, y, z, { axis, seg: 14 });
  if (f < 0) m.rotation.z = Math.PI; return m;
};

// ---------------------------------------------------------------- glass and reticles
const glassCache = {};
function radial(stops) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), q = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [t, s] of stops) q.addColorStop(t, s); g.fillStyle = q; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// see-through glass: clear in the middle, coating tint and shade gathering at the rim
function clearGlass(tint = '90,120,190') {
  return glassCache[tint] ||= new THREE.MeshBasicMaterial({ map: radial([[0, `rgba(${tint},0)`], [0.7, `rgba(${tint},0.02)`], [0.9, `rgba(${tint},0.1)`], [1, 'rgba(6,8,14,0.5)']]), transparent: true, depthWrite: false });
}
// coated objective lens as seen from the front
function coated(color) { return glassCache['c' + color] ||= new THREE.MeshPhysicalMaterial({ color, metalness: 0.85, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.9 }); }
const lens = (k, r, x, y, z, mat, front = false, seg = 32) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, k.low ? 12 : seg), mat); m.position.set(x, y, z); if (front) m.rotation.y = Math.PI; m.renderOrder = mat.transparent ? 1 : 0; k.p.add(m); return m; };

const reticles = {};
function reticleMat(type) {
  if (reticles[type]) return reticles[type];
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), col = type === 'green' ? '90,255,110' : '255,30,18', C = 128;
  const halo = (r, a) => { const q = g.createRadialGradient(C, C, 0, C, C, r); q.addColorStop(0, `rgba(${col},${a})`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.fillRect(0, 0, 256, 256); };
  const dot = (r) => { g.fillStyle = `rgb(${col})`; g.beginPath(); g.arc(C, C, r, 0, 7); g.fill(); g.fillStyle = 'rgba(255,120,90,0.9)'; g.beginPath(); g.arc(C, C, r * 0.45, 0, 7); g.fill(); };
  if (type === 'ring') { // 68-minute circle with four ticks and a one-minute dot
    g.shadowColor = `rgba(${col},0.9)`; g.shadowBlur = 8; g.strokeStyle = `rgb(${col})`; g.lineWidth = 11; g.beginPath(); g.arc(C, C, 88, 0, 7); g.stroke();
    for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2; g.beginPath(); g.moveTo(C + Math.cos(a) * 88, C + Math.sin(a) * 88); g.lineTo(C + Math.cos(a) * 118, C + Math.sin(a) * 118); g.stroke(); }
    g.shadowBlur = 5; dot(11);
  } else { halo(126, 0.5); g.shadowColor = `rgba(${col},0.9)`; g.shadowBlur = 10; dot(62); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return reticles[type] = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false });
}
// The reticle is focused at infinity: the weapon code slides it over the glass so it always
// marks the exact line the bullets take. size: angle it covers, w / h: half size of the window.
function reticle(k, type, size, y, z, w, h, round) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), reticleMat(type)); m.position.set(0, y, z); m.scale.setScalar(size * 0.3); m.renderOrder = 3;
  m.userData.skip = m.userData.reticle = true; k.p.add(m);
  return { mesh: m, size, x: 0, y, z, w, h, round };
}

// ---------------------------------------------------------------- mounts
// clamp that grips the rail: deck, dovetail jaws, cross bolts and a quick-release lever
function clamp(k, y, z, len, h, o = {}) {
  const w = o.w || 0.027, bolts = o.bolts || [0];
  plate(k, [[-w / 2, -0.0062, 0.001], [-w / 2, h - 0.001, 0.0015], [w / 2, h - 0.001, 0.0015], [w / 2, -0.0062, 0.001], [w / 2 - 0.0035, -0.0062], [w / 2 - 0.0022, -0.0008], [-w / 2 + 0.0022, -0.0008], [-w / 2 + 0.0035, -0.0062]], z - len / 2, z + len / 2, D, { pos: [0, y, 0] });
  for (const dz of bolts) {
    turn(k, rod(0, 0.0042, 0.0046, 0.0008), ME, w / 2, y - 0.0012, z + dz, { axis: X, seg: 6 });
    k.X(0.0019, w + 0.009, S, 0.0006, y - 0.0012, z + dz, 10);
  }
  if (o.lever) {
    const zz = z + (bolts[0] || 0);
    turn(k, rod(-0.0034, 0, 0.0058), D, -w / 2, y - 0.0012, zz, { axis: X, seg: 18 });
    k.P([[zz - 0.0045, y - 0.0055, 0.003], [zz + 0.026, y - 0.0044, 0.002], [zz + 0.031, y - 0.0002, 0.002], [zz + 0.026, y + 0.0028, 0.002], [zz - 0.0045, y + 0.0042, 0.003]], 0.0028, D, { x: -w / 2 - 0.0042, b: 0.0008 });
  }
}
const cap = (k, x, y, z, axis, r = 0.0072, h = 0.0085, mat = D) => { // knurled turret cap with a coin slot
  const f = axis === X && x < 0, a = [turn(k, [[0, 0], [0, r * 1.1], [0.0016, r * 1.1], [0.0016, r], [h * 0.3, r]], mat, x, y, z, { axis, open: true, seg: 22 }), turn(k, [[h * 0.3, 0], [h * 0.3, r * 1.02], [h - 0.0008, r * 1.02], [h, r * 0.9], [h, 0]], mat, x, y, z, { axis, knurl: k.low ? 6 : 22, cut: 0.0005 })];
  if (f) a.forEach((m) => { m.rotation.z = Math.PI; });
  if (axis === Y) k.B(r * 1.3, 0.0004, 0.0012, H, x, y + h + 0.0001, z); else k.B(0.0004, r * 1.3, 0.0012, H, x + (f ? -1 : 1) * (h + 0.0001), y, z);
};

// ---------------------------------------------------------------- optics
// y: top of the rail, z: centre. Returns the sight line, rear face and reticle.
export function buildOptic(k, type, y, z, small = false) {
  if (type === 'reddot') { // 30 mm tube sight
    const s = small ? 0.8 : 1, sy = y + 0.036 * s, ri = 0.0158 * s, ro = 0.0178 * s;
    clamp(k, y, z, 0.036 * s, 0.009, { lever: !small });
    k.P([[z - 0.017 * s, y + 0.006], [z + 0.017 * s, y + 0.006], [z + 0.012 * s, sy - ro * 0.72, 0.002], [z - 0.012 * s, sy - ro * 0.72, 0.002]], 0.017 * s, D, { b: 0.001 });
    turn(k, [[-0.05 * s, 0.0196 * s], [-0.0488 * s, 0.0205 * s], [-0.036 * s, 0.0205 * s], [-0.034 * s, 0.0192 * s], [-0.026 * s, 0.0192 * s], [-0.0245 * s, ro], [0.022 * s, ro], [0.0235 * s, 0.0192 * s], [0.0385 * s, 0.0192 * s], [0.04 * s, 0.018 * s], [0.04 * s, ri], [-0.05 * s, ri + 0.0012 * s]], D, 0, sy, z, { seg: 40 });
    for (let i = 0; i < 3; i++) turn(k, pipe(0.0265 + i * 0.0034, 0.0283 + i * 0.0034, 0.0197 * s, 0.019 * s, 0.0003), H, 0, sy, z + (s - 1) * 0.02, { seg: 32 });
    // clamp ring round the tube, two adjusters and the brightness dial
    turn(k, pipe(-0.008, 0.008, ro + 0.0022, ro - 0.0004), D, 0, sy, z, { seg: 34 });
    k.BB(0.004, 0.008, 0.013, D, ro + 0.0012, sy - 0.006, z); bolt(k, ro + 0.0032, sy - 0.006, z, 0.0024, X, 0.0022);
    cap(k, 0, sy + ro, z - 0.0145 * s, Y, 0.0062, 0.0072); cap(k, ro, sy + 0.002, z - 0.0145 * s, X, 0.0062, 0.0072);
    turn(k, rod(-0.0045, 0, 0.0112 * s), D, -ro + 0.001, sy + 0.001, z - 0.0145 * s, { axis: X }); const dial = turn(k, rod(-0.0105, -0.0045, 0.0106 * s), D, -ro + 0.001, sy + 0.001, z - 0.0145 * s, { axis: X, knurl: k.low ? 6 : 26, cut: 0.0007 }); dial.userData.edge = false;
    k.B(0.0004, 0.0016, 0.004, MAT.white, -ro - 0.0097, sy + 0.007 * s, z - 0.0145 * s);
    lens(k, ri + 0.0008, 0, sy, z - 0.043 * s, coated(0x7a2a18), true); lens(k, ri, 0, sy, z - 0.042 * s, clearGlass('90,120,200')); lens(k, ri, 0, sy, z + 0.036 * s, clearGlass('90,150,140'));
    return { sightY: sy, rearZ: z + 0.04 * s, reticle: reticle(k, 'dot', 0.0135, sy, z - 0.04 * s, ri, ri, true) };
  }
  if (type === 'microdot') { // small enclosed sight on a skeleton riser
    const h = small ? 0.004 : 0.012, r = 0.0128, sy = y + h + 0.0185;
    clamp(k, y, z, 0.034, small ? 0.004 : 0.006, { bolts: [small ? 0 : -0.007] });
    if (!small) k.P([[z - 0.017, y + 0.004], [z + 0.017, y + 0.004], [z + 0.015, y + h + 0.002, 0.001], [z - 0.015, y + h + 0.002, 0.001]], 0.022, D, { b: 0.0008, holes: [[[z - 0.009, y + 0.0062, 0.001], [z + 0.009, y + 0.0062, 0.001], [z + 0.007, y + h - 0.0008, 0.001], [z - 0.007, y + h - 0.0008, 0.001]]] });
    // squared lower body blending into the round tube
    plate(k, [[-0.0135, h, 0.002], [0.0135, h, 0.002], [0.0152, sy - y, 0.004], [0.0148, sy - y + 0.0152, 0.006], [-0.0148, sy - y + 0.0152, 0.006], [-0.0152, sy - y, 0.004]], z - 0.0125, z + 0.0125, D, { pos: [0, y, 0], b: 0.0004, holes: [Array.from({ length: 20 }, (_, i) => [Math.cos((i / 20) * TAU) * r * 1.02, sy - y + Math.sin((i / 20) * TAU) * r * 1.02])] });
    turn(k, [[-0.0215, 0.0148], [-0.0205, 0.0156], [-0.0135, 0.0156], [-0.012, 0.0146], [0.012, 0.0146], [0.0135, 0.0154], [0.0195, 0.0154], [0.0205, 0.0146], [0.0205, r], [-0.0215, r + 0.0008]], D, 0, sy, z, { seg: 36 });
    cap(k, 0, sy + 0.0146, z + 0.001, Y, 0.0052, 0.0048); turn(k, rod(0, 0.005, 0.0104), D, 0.0138, sy, z + 0.001, { axis: X }); turn(k, rod(0.005, 0.0092, 0.0098), D, 0.0138, sy, z + 0.001, { axis: X, knurl: k.low ? 6 : 20, cut: 0.0008 }); k.B(0.0004, 0.012, 0.0014, H, 0.0232, sy, z + 0.001);
    for (const s of [-1, 1]) for (const dz of [-0.009, 0.009]) bolt(k, s * 0.0132, y + h + 0.004, z + dz, 0.0017, X, 0.0012);
    lens(k, r + 0.0006, 0, sy, z - 0.0175, coated(0x5a2478), true); lens(k, r, 0, sy, z - 0.0168, clearGlass('120,100,200')); lens(k, r, 0, sy, z + 0.0175, clearGlass('90,150,140'));
    return { sightY: sy, rearZ: z + 0.021, reticle: reticle(k, 'dot', 0.0115, sy, z - 0.0155, r, r, true) };
  }
  if (type === 'reflex') { // open emitter sight with a single angled window
    const b = small ? 0.002 : 0.0085, w = 0.0152, wy = 0.0118, sy = y + b + 0.0098 + wy, zf = z - 0.017;
    if (small) plate(k, [[-0.0125, -0.001], [-0.0125, 0.0025, 0.001], [0.0125, 0.0025, 0.001], [0.0125, -0.001]], z - 0.024, z + 0.026, D, { pos: [0, y, 0] }); else clamp(k, y, z + 0.002, 0.042, b, { bolts: [-0.008] });
    k.P([[z - 0.022, y + b, 0.001], [z + 0.026, y + b, 0.002], [z + 0.026, y + b + 0.006, 0.003], [z + 0.012, y + b + 0.0088, 0.004], [z - 0.022, y + b + 0.0088]], 0.0262, D, { b: 0.0014, s: 2 });
    // hood: rounded window frame, thick at the shoulders
    const fr = [[-w - 0.0034, 0.004, 0.001], [-w - 0.0036, 0.0088 + wy * 2 - 0.002, 0.006], [-w + 0.004, 0.0132 + wy * 2, 0.004], [w - 0.004, 0.0132 + wy * 2, 0.004], [w + 0.0036, 0.0088 + wy * 2 - 0.002, 0.006], [w + 0.0034, 0.004, 0.001]];
    const hole = [[-w, 0.0098, 0.002], [-w, 0.0098 + wy * 2, 0.005], [w, 0.0098 + wy * 2, 0.005], [w, 0.0098, 0.002]];
    plate(k, fr, zf - 0.0045, zf + 0.0045, D, { pos: [0, y + b, 0], holes: [hole], b: 0.001 });
    for (const s of [-1, 1]) {
      k.P([[zf + 0.003, y + b + 0.004], [zf + 0.034, y + b + 0.004, 0.002], [zf + 0.03, y + b + 0.0095, 0.004], [zf + 0.011, y + b + 0.0135, 0.008], [zf + 0.0035, y + b + 0.027, 0.003]], 0.0026, D, { x: s * (w + 0.0014), b: 0.0008 });
      turn(k, rod(0, 0.0016, 0.0042, 0.0005), R, s * (w + 0.0024), y + b + 0.0082, z + 0.004, { axis: X }).rotation.z = s < 0 ? Math.PI : 0;
    }
    turn(k, rod(0, 0.0012, 0.0072, 0.0004), ME, 0.0025, y + b + 0.0082, z + 0.0075, { axis: Y }); k.B(0.0085, 0.0004, 0.0014, H, 0.0025, y + b + 0.0095, z + 0.0075);
    k.B(0.0052, 0.0022, 0.0045, H, 0, y + b + 0.0092, z + 0.0185); for (const s of [-1, 1]) bolt(k, s * 0.0092, y + b + 0.0072, z + 0.0155, 0.0019, Y, 0.0018);
    const wg = new THREE.PlaneGeometry(w * 2, wy * 2), win = new THREE.Mesh(wg, clearGlass('110,130,210')); win.position.set(0, sy, zf); win.renderOrder = 1; k.p.add(win);
    const f2 = new THREE.Mesh(new THREE.PlaneGeometry(w * 2, wy * 2), glassCache.front2 ||= new THREE.MeshStandardMaterial({ color: 0x6a2a6a, transparent: true, opacity: 0.42, metalness: 0.7, roughness: 0.05, envMapIntensity: 1.7, depthWrite: false })); f2.position.set(0, sy, zf - 0.0006); f2.rotation.y = Math.PI; k.p.add(f2);
    return { sightY: sy, rearZ: z + 0.026, reticle: reticle(k, 'dot', 0.0145, sy, zf + 0.0008, w, wy, false) };
  }
  if (type === 'holo') { // boxy holographic sight in a protective hood
    const w = 0.0172, wh = 0.0138, sy = y + 0.0405, f = z - 0.03, b = z + 0.018;
    clamp(k, y, z, 0.07, 0.007, { bolts: [0.018, -0.016], lever: true, w: 0.029 });
    k.P([[z - 0.041, y + 0.0055, 0.002], [z + 0.044, y + 0.0055, 0.002], [z + 0.046, y + 0.0205, 0.003], [z + 0.034, y + 0.0245, 0.003], [z - 0.041, y + 0.0245, 0.003]], 0.0385, D, { b: 0.0018, s: 2 });
    turn(k, rod(-0.0215, 0.0215, 0.0088, 0.001), D, 0, y + 0.0145, z - 0.0415, { axis: X }); turn(k, rod(0.0215, 0.0255, 0.0078), D, 0, y + 0.0145, z - 0.0415, { axis: X, knurl: k.low ? 6 : 18, cut: 0.0006 }); // battery tube
    const out = [[-0.0235, 0.022, 0.001], [-0.0235, 0.0585, 0.005], [-0.0185, 0.0605, 0.003], [0.0185, 0.0605, 0.003], [0.0235, 0.0585, 0.005], [0.0235, 0.022, 0.001]], inn = (o) => [[-w - o, 0.0405 - wh - o, 0.002], [-w - o, 0.0405 + wh + o, 0.0035], [w + o, 0.0405 + wh + o, 0.0035], [w + o, 0.0405 - wh - o, 0.002]];
    plate(k, out, f, b, D, { pos: [0, y, 0], holes: [inn(0.0008)], b: 0.0012 });
    plate(k, inn(0.0009), f + 0.004, f + 0.008, H, { pos: [0, y, 0], holes: [inn(-0.0004)], b: 0 }); plate(k, inn(0.0009), b - 0.008, b - 0.004, H, { pos: [0, y, 0], holes: [inn(-0.0004)], b: 0 });
    // hood relief cuts, screws, buttons and adjusters
    for (const s of [-1, 1]) { k.P([[f + 0.009, y + 0.031, 0.002], [b - 0.009, y + 0.031, 0.002], [b - 0.013, y + 0.05, 0.003], [f + 0.009, y + 0.05, 0.003]], 0.0012, K, { x: s * 0.0236, b: 0.0005 }); for (const dz of [f + 0.005, b - 0.005]) bolt(k, s * 0.0233, y + 0.0265, dz, 0.0021, X, 0.0014); }
    k.B(0.0385, 0.0016, 0.026, K, 0, y + 0.0607, (f + b) / 2); for (const x of [-0.0085, 0.0085]) { const p = k.P([[z + 0.0438, y + 0.0095, 0.002], [z + 0.0484, y + 0.0095, 0.001], [z + 0.0484, y + 0.0175, 0.001], [z + 0.0438, y + 0.0175, 0.002]], 0.0125, R, { x, b: 0.0008 }); p.userData.edge = false; }
    turn(k, rod(0, 0.0022, 0.0046), ME, 0.0192, y + 0.0165, z + 0.026, { axis: X }); turn(k, rod(0, 0.0022, 0.0046), ME, 0.0192, y + 0.0165, z + 0.037, { axis: X }); for (const dz of [0.026, 0.037]) k.B(0.0004, 0.0062, 0.0011, H, 0.0216, y + 0.0165, z + dz);
    for (const [zz, t] of [[f + 0.006, '100,130,190'], [b - 0.006, '90,150,150']]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w * 2, wh * 2), clearGlass(t)); m.position.set(0, sy, zz); m.renderOrder = 1; k.p.add(m); }
    const fg = new THREE.Mesh(new THREE.PlaneGeometry(w * 2, wh * 2), glassCache.front3 ||= new THREE.MeshStandardMaterial({ color: 0x2f5a4a, transparent: true, opacity: 0.5, metalness: 0.7, roughness: 0.05, envMapIntensity: 1.6, depthWrite: false })); fg.position.set(0, sy, f + 0.005); fg.rotation.y = Math.PI; k.p.add(fg);
    return { sightY: sy, rearZ: z + 0.047, reticle: reticle(k, 'ring', 0.05, sy, f + 0.0075, w, wh, false) };
  }
  if (type === 'hybrid') { // holographic sight with a flip-mount magnifier behind it
    const h = buildOptic(k, 'holo', y, z - 0.052), sy = h.sightY, c = z + 0.052, ri = 0.0158;
    clamp(k, y, c, 0.034, 0.007, { bolts: [0], lever: true });
    k.P([[c - 0.015, y + 0.005], [c + 0.015, y + 0.005], [c + 0.011, sy - 0.0125, 0.002], [c - 0.011, sy - 0.0125, 0.002]], 0.015, D, { b: 0.001 }); k.Z(0.0046, c - 0.019, c + 0.019, ME, y + 0.0105, 0.0135, 14); k.B(0.012, 0.007, 0.03, D, 0.0085, y + 0.0105, c);
    turn(k, [[-0.04, 0.0182], [-0.039, 0.019], [-0.03, 0.019], [-0.028, 0.0174], [0.012, 0.0174], [0.015, 0.0192], [0.036, 0.0192], [0.037, 0.0186], [0.037, ri], [-0.04, ri + 0.0008]], D, 0, sy, c, { seg: 40 });
    turn(k, pipe(-0.0095, 0.0095, 0.0204, 0.017), D, 0, sy, c - 0.004, { seg: 34 }); turn(k, pipe(0.0175, 0.0335, 0.0202, 0.019, 0.0004), R, 0, sy, c, { knurl: k.low ? 8 : 34, cut: 0.0006 }); turn(k, pipe(0.037, 0.0445, 0.0194, ri + 0.0006), R, 0, sy, c, { seg: 32 });
    cap(k, 0, sy + 0.0172, c - 0.0215, Y, 0.0048, 0.0042); lens(k, ri, 0, sy, c + 0.0345, clearGlass('90,120,170')); lens(k, ri + 0.0006, 0, sy, c - 0.037, clearGlass('110,100,190'));
    return { sightY: sy, rearZ: c + 0.0445, reticle: { ...h.reticle, tube: [c + 0.0445, ri] } };
  }
  if (type === 'acog') { // cast prism scope with a light-gathering fibre on top
    const sy = y + 0.0415;
    k.P([[z - 0.03, y - 0.005, 0.001], [z + 0.03, y - 0.005, 0.001], [z + 0.03, y + 0.008, 0.002], [z + 0.022, sy - 0.013, 0.004], [z - 0.022, sy - 0.013, 0.004], [z - 0.03, y + 0.008, 0.002]], 0.0255, D, { b: 0.0014, holes: [[[z - 0.014, y + 0.0095, 0.003], [z + 0.014, y + 0.0095, 0.003], [z + 0.009, sy - 0.019, 0.003], [z - 0.009, sy - 0.019, 0.003]]] });
    for (const dz of [-0.017, 0.017]) { turn(k, rod(0, 0.0105, 0.0072), ME, -0.0128, y + 0.0005, z + dz, { axis: X, knurl: k.low ? 6 : 18, cut: 0.0007 }).rotation.z = Math.PI; k.X(0.0032, 0.03, S, 0, y + 0.0005, z + dz, 6); }
    // tapered cast body, objective bell and rubber eyepiece
    turn(k, [[-0.078, 0.0218], [-0.0768, 0.0228], [-0.05, 0.0228], [-0.036, 0.0185], [-0.026, 0.0172], [0.022, 0.0165], [0.038, 0.0176], [0.05, 0.0198], [0.061, 0.0198], [0.062, 0.0188], [0.062, 0.0145], [0.02, 0.0125], [-0.05, 0.0175], [-0.078, 0.0205]], D, 0, sy, z, { seg: 42 });
    turn(k, [[0.0615, 0.0196], [0.0655, 0.0204], [0.0745, 0.0198], [0.0755, 0.0188], [0.0755, 0.016], [0.0615, 0.015]], R, 0, sy, z, { seg: 32 });
    plate(k, [[-0.0095, 0.0125], [-0.008, 0.0212, 0.002], [0.008, 0.0212, 0.002], [0.0095, 0.0125]], z - 0.03, z + 0.03, D, { pos: [0, sy, 0], b: 0.001 }); k.BB(0.004, 0.017, 0.044, D, 0.0162, sy - 0.001, z - 0.002);
    turn(k, rod(-0.052, 0.012, 0.0026, 0.0008), glassCache.fibre ||= new THREE.MeshStandardMaterial({ color: 0xff4a1a, emissive: 0xc42608, emissiveIntensity: 0.75, roughness: 0.18, metalness: 0 }), 0, sy + 0.0222, z, { seg: 14 }); for (const dz of [-0.053, -0.02, 0.014]) k.B(0.0095, 0.0062, 0.0045, D, 0, sy + 0.0215, z + dz);
    cap(k, 0, sy + 0.0205, z + 0.0255, Y, 0.0056, 0.0052); cap(k, 0.0178, sy, z + 0.0205, X, 0.0056, 0.0052);
    lens(k, 0.0205, 0, sy, z - 0.0715, coated(0x8a4a12), true); lens(k, 0.0146, 0, sy, z + 0.06, clearGlass('80,120,150'));
    return { sightY: sy, rearZ: z + 0.0755, scope: true };
  }
  if (type === 'scope6') { // low-power variable in a one-piece cantilever mount
    const sy = y + 0.0425, ring = (dz) => { turn(k, pipe(-0.0105, 0.0105, 0.0202, 0.0152), D, 0, sy, z + dz, { seg: 36 }); k.BB(0.0072, 0.0095, 0.021, D, 0.0202, sy, z + dz); for (const s of [-1, 1]) for (const q of [-0.0062, 0.0062]) bolt(k, s * 0.0203, sy + 0.0036, z + dz + q, 0.0021, Y, 0.0032); };
    clamp(k, y, z, 0.088, 0.0085, { bolts: [0.026, -0.026], lever: true, w: 0.029 });
    k.P([[z - 0.062, y + 0.0075, 0.002], [z + 0.044, y + 0.0075, 0.002], [z + 0.052, sy - 0.016, 0.004], [z + 0.03, sy - 0.015, 0.003], [z + 0.018, y + 0.0165, 0.005], [z - 0.034, y + 0.0165, 0.005], [z - 0.046, sy - 0.015, 0.003], [z - 0.068, sy - 0.016, 0.004]], 0.0175, D, { b: 0.0014 });
    ring(-0.057); ring(0.041);
    turn(k, [[-0.135, 0.0166], [-0.134, 0.0174], [-0.112, 0.0174], [-0.11, 0.0153], [0.066, 0.0153], [0.074, 0.0205], [0.079, 0.0216], [0.112, 0.0216], [0.122, 0.0204], [0.128, 0.0204], [0.129, 0.0194], [0.129, 0.0172], [0.07, 0.0128], [-0.135, 0.0142]], D, 0, sy, z, { seg: 44 });
    turn(k, pipe(0.082, 0.094, 0.0226, 0.0212, 0.0005), D, 0, sy, z, { knurl: k.low ? 8 : 40, cut: 0.0007 }); k.P([[z + 0.0835, sy + 0.02], [z + 0.0925, sy + 0.02], [z + 0.091, sy + 0.0355, 0.003], [z + 0.085, sy + 0.0355, 0.003]], 0.0062, D, { b: 0.0012 }); // zoom ring and throw lever
    turn(k, pipe(-0.017, 0.017, 0.0174, 0.015, 0.0012), D, 0, sy, z - 0.008, { seg: 36 }); cap(k, 0, sy + 0.0165, z - 0.008, Y, 0.0092, 0.0125); cap(k, 0.0165, sy, z - 0.008, X, 0.0092, 0.0125); turn(k, rod(-0.0125, 0, 0.0098), D, -0.0165, sy, z - 0.008, { axis: X, knurl: k.low ? 6 : 26, cut: 0.0006 });
    lens(k, 0.0144, 0, sy, z - 0.129, coated(0x2a6a4a), true); lens(k, 0.0174, 0, sy, z + 0.125, clearGlass('80,130,140'));
    return { sightY: sy, rearZ: z + 0.129, scope: true };
  }
  // 34 mm long-range scope with a sunshade, exposed turrets and flip-up covers
  const sy = y + 0.0475, r = 0.0172;
  for (const dz of [-0.078, 0.066]) {
    clamp(k, y, z + dz, 0.026, 0.013, { bolts: [0], w: 0.028 }); k.P([[z + dz - 0.012, y + 0.011], [z + dz + 0.012, y + 0.011], [z + dz + 0.011, sy - 0.013, 0.002], [z + dz - 0.011, sy - 0.013, 0.002]], 0.02, D, { b: 0.0012 });
    turn(k, pipe(-0.0115, 0.0115, 0.0222, r - 0.0002, 0.001), D, 0, sy, z + dz, { seg: 38 }); k.BB(0.0075, 0.0105, 0.023, D, 0.0225, sy, z + dz); for (const s of [-1, 1]) for (const q of [-0.0068, 0.0068]) bolt(k, s * 0.0226, sy + 0.004, z + dz + q, 0.0023, Y, 0.0036);
  }
  turn(k, [[-0.305, 0.0302], [-0.304, 0.031], [-0.242, 0.031], [-0.24, 0.0322], [-0.196, 0.0322], [-0.19, 0.0312], [-0.142, 0.0186], [-0.136, r], [0.096, r], [0.106, 0.0205], [0.112, 0.0226], [0.158, 0.0226], [0.164, 0.0216], [0.196, 0.0216], [0.197, 0.0206], [0.197, 0.0185], [0.1, 0.0142], [-0.14, 0.0146], [-0.196, 0.0275], [-0.305, 0.0288]], D, 0, sy, z, { seg: 48 });
  for (let i = 0; i < 3; i++) turn(k, pipe(-0.302 + i * 0.004, -0.3 + i * 0.004, 0.0316, 0.0308, 0.0003), D, 0, sy, z, { seg: 40 });
  turn(k, pipe(0.114, 0.13, 0.0238, 0.0222, 0.0005), D, 0, sy, z, { knurl: k.low ? 8 : 44, cut: 0.0008 }); turn(k, pipe(0.166, 0.19, 0.0224, 0.0214, 0.0005), R, 0, sy, z, { knurl: k.low ? 8 : 40, cut: 0.0006 }); turn(k, pipe(0.197, 0.206, 0.0218, 0.0196), R, 0, sy, z, { seg: 34 });
  // turret saddle with stepped, marked drums
  turn(k, pipe(-0.021, 0.021, 0.0208, r - 0.0002, 0.0015), D, 0, sy, z - 0.006, { seg: 38 });
  const drum = (x, yy, axis, flip) => {
    const o = { axis }, parts = [turn(k, [[0, 0], [0, 0.0125], [0.005, 0.0125], [0.006, 0.0118], [0.006, 0]], D, x, yy, z - 0.006, o), turn(k, rod(0.006, 0.0165, 0.0142, 0.0008), D, x, yy, z - 0.006, { ...o, seg: 34 }), turn(k, rod(0.0165, 0.0275, 0.0138, 0.001), D, x, yy, z - 0.006, { ...o, knurl: k.low ? 8 : 30, cut: 0.0009 })];
    if (flip) parts.forEach((m) => { m.rotation.z = Math.PI; });
    if (!k.low) for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU, c = Math.cos(a) * 0.01425, s = Math.sin(a) * 0.01425, l = i % 4 ? 0.0024 : 0.0046, u = 0.0068 + l / 2; const m = axis === Y ? k.B(0.0007, l, 0.0004, MAT.white, x + s, yy + u, z - 0.006 + c, 0, a, 0) : k.B(l, 0.0007, 0.0004, MAT.white, x + (flip ? -1 : 1) * u, yy + s, z - 0.006 + c, -a, 0, 0); m.userData.edge = false; }
  };
  drum(0, sy + 0.019, Y); drum(0.019, sy, X); drum(-0.019, sy, X, true);
  // open flip covers on both ends
  for (const [zz, rr, a] of [[-0.305, 0.0312, 0.24], [0.206, 0.0222, -0.2]]) { const c = turn(k, [[-0.002, 0], [-0.002, rr - 0.001], [0.0015, rr], [0.004, rr], [0.004, rr - 0.0018], [0.0004, rr - 0.0026], [0.0004, 0]], K, 0, sy + rr * 1.98, z + zz + (zz < 0 ? -0.002 : 0.002), { seg: 30 }); c.rotation.x = Math.PI / 2 * 0 + a; k.B(0.009, 0.006, 0.006, K, 0, sy + rr + 0.001, z + zz); }
  k.B(0.016, 0.0055, 0.008, D, 0, sy + 0.0245, z + 0.066); k.X(0.0019, 0.0115, glassCache.vial ||= new THREE.MeshStandardMaterial({ color: 0xa8e02a, emissive: 0x4a7a08, emissiveIntensity: 0.4, roughness: 0.2 }), 0, sy + 0.0268, z + 0.0665, 10); // level
  lens(k, 0.0284, 0, sy, z - 0.262, coated(0x3a2a7a), true); lens(k, 0.0186, 0, sy, z + 0.192, clearGlass('80,120,150'));
  return { sightY: sy, rearZ: z + 0.206, scope: true };
}

// ---------------------------------------------------------------- muzzle devices
// Device on a barrel that ends at z. Returns the new muzzle position.
export function buildMuzzle(k, type, z, r, y, pistol = false) {
  const T = (p, m, o) => turn(k, p.map(([a, b]) => [z - a, b]).reverse(), m, 0, y, 0, o), bore = r * 0.62; // depth measured forward from the barrel end
  const tube = (a, b, ro, ri, c = 0.0008) => [[a, ri], [a, ro - c], [a + c, ro], [b - c, ro], [b, ro - c], [b, ri]];
  const flats = (a, b, w) => { for (const s of [-1, 1]) k.B(0.0009, w * 1.1, b - a, ME, s * w, y, z - (a + b) / 2); };
  const nut = (R0) => { T([[-0.012, r * 0.9], [-0.012, R0 * 0.86], [-0.01, R0 * 0.9], [0.0005, R0 * 0.9], [0.0005, r * 0.9]], ME, { seg: 6 }); };
  if (type === 'suppressor' || type === 'monolith') {
    const mono = type === 'monolith', R0 = pistol ? (mono ? 0.0166 : 0.0152) : Math.max(mono ? 0.0228 : 0.0198, r * 1.75), L = pistol ? (mono ? 0.15 : 0.128) : mono ? 0.228 : 0.184;
    T([[-0.016, r * 1.02], [-0.016, R0 * 0.72], [-0.014, R0 * 0.76], [-0.004, R0 * 0.76], [0.003, R0 * 0.96], [0.006, R0 * 0.96], [0.006, r * 1.02]], ME, { seg: 34 });
    if (mono) { // one solid block: faceted sides with rows of machined cuts
      T([[0.006, bore * 1.3], [0.006, R0 * 0.97], [0.009, R0 * 1.03], [L - 0.012, R0 * 1.03], [L - 0.004, R0 * 0.92], [L - 0.004, bore * 1.3]], D, { seg: 10 });
      const rows = pistol ? 6 : 9; if (!k.low) for (let i = 0; i < rows; i++) for (let j = 0; j < 10; j++) { const a = (j / 10) * TAU + TAU / 20, zz = z - 0.02 - (i + (j % 2) * 0.5) * ((L - 0.045) / rows); const m = k.B(0.0012, R0 * 0.3, 0.0085, H, Math.cos(a) * R0 * 0.982, y + Math.sin(a) * R0 * 0.982, zz, 0, 0, a); m.userData.edge = false; }
    } else {
      T(tube(0.006, L - 0.008, R0, bore * 1.3, 0.0012), MAT.parked, { seg: 40 }); for (const a of [0.018, 0.0225, L - 0.03, L - 0.0255]) T(tube(a, a + 0.0018, R0 + 0.0003, R0 - 0.001, 0.0004), H, { seg: 36 });
    }
    // end cap: recessed face, bore and four spanner notches
    T([[L - 0.009, bore * 1.25], [L - 0.009, R0 * 0.99], [L - 0.003, R0 * 0.99], [L, R0 * 0.88], [L, R0 * 0.62], [L - 0.0025, R0 * 0.5], [L - 0.0025, bore * 1.25]], ME, { seg: 36 });
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.785; k.B(R0 * 0.24, R0 * 0.2, 0.003, H, Math.cos(a) * R0 * 0.78, y + Math.sin(a) * R0 * 0.78, z - L + 0.0008, 0, 0, a); }
    lens(k, bore * 1.27, 0, y, z - L + 0.012, H, true, 18); return z - L;
  }
  if (type === 'flash') { // long three-prong
    const R0 = r * 1.62; nut(R0); T(tube(0.0005, 0.017, R0, bore), D); flats(0.004, 0.014, R0 * 0.93);
    for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.52; T([[0.0165, R0 * 0.66], [0.0165, R0], [0.02, R0 * 0.97], [0.058, R0 * 0.94], [0.066, R0 * 0.78], [0.066, R0 * 0.7]], D, { arc: [a - 0.72, a + 0.72], seg: 30 }); }
    lens(k, bore, 0, y, z - 0.0172, H, true, 16); return z - 0.066;
  }
  if (type === 'comp') { // two big ports facing up
    const R0 = r * (pistol ? 1.55 : 1.72); nut(R0); T(tube(0.0005, 0.014, R0, bore), D); flats(0.003, 0.012, R0 * 0.93);
    const up = [Math.PI / 2 + 0.62, Math.PI / 2 + TAU - 0.62]; for (const a of [0.014, 0.03, 0.046]) { T(tube(a, a + 0.0112, R0, R0 * 0.72, 0.0003), D, { arc: up }); T(tube(a + 0.011, a + 0.0162, R0, bore * 1.15), D); }
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) turn(k, rod(0, 0.0006, r * 0.34, 0.0002), H, s * (R0 - 0.0002), y + r * 0.35, z - 0.0195 - i * 0.016, { axis: X, seg: 12 }).rotation.z = s < 0 ? Math.PI : 0;
    lens(k, bore, 0, y, z - 0.0145, H, true, 16); return z - 0.0622;
  }
  if (type === 'brake') { // three open side chambers with swept baffles
    const R0 = r * 1.8, w = R0 * 1.12, h = R0 * 0.92; nut(R0); T([[0.0005, bore], [0.0005, R0 * 0.9], [0.012, R0 * 1.02], [0.012, bore]], D);
    for (let i = 0; i < 4; i++) plate(k, [[-w, -h, 0.003], [-w, h, 0.003], [w, h, 0.003], [w, -h, 0.003]], z - 0.0165 - i * 0.02, z - 0.0115 - i * 0.02, D, { pos: [0, y, 0], b: 0.0009, holes: [Array.from({ length: 14 }, (_, j) => [Math.cos((j / 14) * TAU) * bore * 1.15, Math.sin((j / 14) * TAU) * bore * 1.15])] });
    for (const s of [-1, 1]) { k.B(w * 1.98, h * 0.3, 0.068, D, 0, y + s * h * 0.84, z - 0.044); } for (let i = 0; i < 3; i++) k.B(w * 0.24, 0.0009, 0.0062, H, 0, y + h * 1.0, z - 0.0245 - i * 0.02);
    return z - 0.0765;
  }
  if (type === 'linear') { // shroud that sends the blast straight ahead
    const R0 = r * (pistol ? 1.6 : 1.95), L = pistol ? 0.042 : 0.058; nut(R0); T([[0.0005, bore], [0.0005, R0 * 0.9], [0.005, R0], [L - 0.001, R0], [L, R0 * 0.95], [L, R0 * 0.82], [0.014, R0 * 0.82], [0.014, bore]], D, { seg: 36 }); T([[0.014, bore], [0.014, r * 1.05], [L - 0.007, r * 0.92], [L - 0.007, bore]], ME, { seg: 20 });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; k.B(0.001, r * 0.3, L * 0.55, H, Math.cos(a) * R0 * 0.998, y + Math.sin(a) * R0 * 0.998, z - L * 0.52, 0, 0, a).userData.edge = false; }
    lens(k, bore, 0, y, z - L + 0.0065, H, true, 16); return z - L;
  }
  if (type === 'booster') { // expansion cone
    const R0 = r * 1.7; nut(R0); T([[0.0005, bore], [0.0005, R0 * 0.92], [0.004, R0], [0.02, R0], [0.024, R0 * 0.9], [0.028, R0 * 0.9], [0.058, R0 * 1.42], [0.062, R0 * 1.42], [0.062, R0 * 1.24], [0.03, r * 0.8], [0.03, bore]], D, { seg: 38 });
    for (let i = 0; i < 3; i++) T(tube(0.006 + i * 0.0046, 0.0082 + i * 0.0046, R0 + 0.0006, R0 - 0.001, 0.0003), ME, { seg: 32 }); for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.785; k.B(0.0014, 0.0034, 0.013, H, Math.cos(a) * R0 * 1.11, y + Math.sin(a) * R0 * 1.11, z - 0.043, 0, 0, a); }
    lens(k, bore, 0, y, z - 0.031, H, true, 16); return z - 0.062;
  }
  // choke: ported tube with a knurled grip ring
  const R0 = r * 1.22; T([[-0.004, r * 0.8], [-0.004, R0 * 0.96], [0, R0], [0.036, R0 * 0.98], [0.036, r * 0.8]], ME, { seg: 34 }); T(tube(0.036, 0.05, R0 * 1.08, r * 0.76), D, { knurl: k.low ? 8 : 30, cut: 0.0007 });
  for (let i = 0; i < 18; i++) { const a = i * 0.93, m = turn(k, rod(0, 0.0005, 0.0019, 0.0001), H, Math.cos(a) * R0 * 0.99, y + Math.sin(a) * R0 * 0.99, z - 0.006 - i * 0.0015, { axis: X, seg: 10 }); m.rotation.z = a; }
  lens(k, r * 0.78, 0, y, z - 0.012, H, true, 20); return z - 0.05;
}

// ---------------------------------------------------------------- lights and lasers
// side: distance from the centre line to the rail it hangs on. 0 mounts it under the barrel.
export function buildLaser(k, side, y, z) {
  const u = side === 0, x = u ? 0 : side + 0.0165, w = u ? 0.0235 : 0.026, h = u ? 0.019 : 0.0275, L = u ? 0.052 : 0.078;
  if (!u) { k.B(0.012, 0.014, 0.032, D, side + 0.002, y, z + 0.006); bolt(k, x + w / 2 - 0.0004, y - 0.0078, z + 0.016, 0.0036); }
  k.P([[z - L / 2, y - h / 2, 0.003], [z + L / 2, y - h / 2, 0.003], [z + L / 2, y + h / 2 - 0.006, 0.002], [z + L / 2 - 0.012, y + h / 2, 0.003], [z - L / 2, y + h / 2, 0.003]], w, D, { x, b: 0.002, s: 2 });
  k.B(w * 0.82, 0.0014, L * 0.46, R, x, y + h / 2 + 0.0002, z - L * 0.12); for (let i = 0; i < 5; i++) k.B(w * 0.7, 0.0008, 0.0022, D, x, y + h / 2 + 0.001, z - L * 0.24 + i * 0.006);
  turn(k, rod(0, 0.0024, 0.0052), ME, x + w * 0.16, y + h / 2 - 0.002, z + L * 0.32, { axis: Y, knurl: k.low ? 6 : 14, cut: 0.0004 });
  // emitter and illuminator bezels at the front
  const ex = x + w * 0.2, ey = y + h * 0.12, f = z - L / 2; for (const [px, py, q] of [[ex, ey, 0.0052], [x - w * 0.22, y - h * 0.12, 0.0042]]) turn(k, pipe(-0.006, 0.002, q, q * 0.62, 0.0005), ME, px, py, f, { seg: 20 });
  lens(k, 0.0033, ex, ey, f - 0.0035, MAT.red, true, 16); lens(k, 0.0027, x - w * 0.22, y - h * 0.12, f - 0.0035, coated(0x401018), true, 14);
  if (!u) { const c = [[x - 0.004, y + 0.002, z + L / 2], [x - 0.006, y + 0.006, z + L / 2 + 0.012], [side + 0.002, y + 0.012, z + L / 2 + 0.03]]; k.rod(c, 0.0017, R); }
  const g = new THREE.BoxGeometry(0.0019, 0.0019, 1); g.translate(0, 0, -0.5); const beam = new THREE.Mesh(g, MAT.beam); beam.position.set(ex, ey, f - 0.006); beam.scale.z = 4; beam.renderOrder = 3; beam.userData.skip = true; k.p.add(beam);
  return beam;
}
export function buildLight(k, side, y, z) {
  const u = side === 0, x = u ? 0 : side + 0.0185, q = u ? 0.0098 : 0.0118, L = u ? 0.062 : 0.108, f = z - L / 2;
  if (u) { k.P([[z - 0.02, y + 0.004, 0.002], [z + 0.032, y + 0.004, 0.002], [z + 0.032, y - 0.01, 0.003], [z - 0.02, y - 0.01, 0.003]], 0.0225, D, { b: 0.0015 }); k.BB(0.0035, 0.007, 0.007, R, 0.0098, y - 0.004, z + 0.034); y -= 0.0045; }
  else { k.B(0.016, 0.013, 0.026, D, side + 0.003, y, z + 0.006); turn(k, pipe(-0.0085, 0.0085, q + 0.0026, q - 0.0004), D, x, y, z + 0.006, { seg: 28 }); bolt(k, x + q + 0.0016, y, z + 0.006, 0.0034); }
  turn(k, [[f + 0.03, q * 0.92], [f + 0.036, q], [f + L * 0.82, q], [f + L * 0.82 + 0.0015, q * 1.06], [f + L - 0.002, q * 1.06], [f + L, q * 0.9], [f + L, 0], [f + 0.03, 0]], D, x, y, 0, { seg: 30 });
  if (!u) { for (let i = 0; i < 6; i++) turn(k, pipe(f + 0.066 + i * 0.0032, f + 0.0678 + i * 0.0032, q + 0.0005, q - 0.0006, 0.0003), H, x, y, 0, { seg: 26 }); turn(k, rod(0, 0.0045, q * 0.62), R, x, y, f + L - 0.0005, { seg: 18 }); }
  // head with cooling fins, crenellated bezel, reflector and lens
  const b = q * 1.34; turn(k, [[f, b * 0.94], [f + 0.0015, b], [f + 0.012, b], [f + 0.013, b * 0.9], [f + 0.0145, b * 0.9], [f + 0.0155, b], [f + 0.0175, b], [f + 0.0185, b * 0.9], [f + 0.02, b * 0.9], [f + 0.021, b], [f + 0.0235, b], [f + 0.031, q * 0.92], [f + 0.031, 0], [f + 0.018, q * 0.2], [f + 0.004, b * 0.8], [f, b * 0.84]], D, x, y, 0, { seg: 34 });
  turn(k, [[f + 0.003, b * 0.8], [f + 0.016, q * 0.34], [f + 0.0165, q * 0.34], [f + 0.0035, b * 0.82]], glassCache.mirror ||= new THREE.MeshStandardMaterial({ color: 0xe8ecf0, metalness: 1, roughness: 0.08, side: THREE.DoubleSide, envMapIntensity: 1.6 }), x, y, 0, { open: true, seg: 26 });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; k.B(0.0024, 0.0044, 0.0024, D, x + Math.cos(a) * b * 0.9, y + Math.sin(a) * b * 0.9, f - 0.0006, 0, 0, a); }
  const glow = lens(k, b * 0.8, x, y, f + 0.002, glassCache.lamp ||= new THREE.MeshBasicMaterial({ map: radial([[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,250,235,0.9)'], [0.6, 'rgba(210,225,255,0.45)'], [1, 'rgba(180,200,255,0.25)']]), transparent: true, toneMapped: false, depthWrite: false }), true, 24);
  return glow;
}

// ---------------------------------------------------------------- grips and bipod. y: underside of the fore-end
export function buildGrip(k, type, y, z) {
  clamp2(k, y, z, type === 'agrip' ? 0.074 : 0.04);
  const at = (l) => l.map(([a, b, r]) => [z + a, y + b, r]), F = K;
  if (type === 'vgrip') {
    k.P(at([[-0.0165, -0.004, 0.003], [0.0165, -0.004, 0.003], [0.0145, -0.02, 0.008], [0.0135, -0.082, 0.004], [0.015, -0.096, 0.004], [-0.0145, -0.096, 0.004], [-0.013, -0.082, 0.004], [-0.0145, -0.02, 0.008]]), 0.027, F, { b: 0.0085, s: 4 });
    for (let i = 0; i < 9; i++) k.P(at([[-0.0145, -0.026 - i * 0.0062, 0.001], [0.0145, -0.026 - i * 0.0062, 0.001], [0.0145, -0.0288 - i * 0.0062, 0.001], [-0.0145, -0.0288 - i * 0.0062, 0.001]]), 0.0278, R, { b: 0.0085, s: 3 });
    turn(k, rod(-0.006, 0, 0.0142, 0.0014), D, 0, y - 0.0945, z, { axis: Y, knurl: k.low ? 8 : 24, cut: 0.0007 }); return [-0.004, y - 0.05, z];
  }
  if (type === 'stub') {
    k.P(at([[-0.0185, -0.004, 0.003], [0.0175, -0.004, 0.003], [0.0135, -0.018, 0.01], [0.0145, -0.05, 0.006], [0.0155, -0.061, 0.005], [-0.017, -0.061, 0.005], [-0.0155, -0.05, 0.006], [-0.0125, -0.02, 0.01]]), 0.03, F, { b: 0.009, s: 4 });
    k.PP(at([[-0.0085, -0.02, 0.004], [0.0085, -0.02, 0.004], [0.0095, -0.052, 0.004], [-0.0105, -0.052, 0.004]]), 0.0016, R, 0.0147, { b: 0.0005 }); for (let i = 0; i < 5; i++) k.BB(0.0008, 0.0014, 0.015, D, 0.0157, y - 0.025 - i * 0.0055, z); bolt(k, 0, y - 0.0615, z, 0.0034, Y, 0.0014); return [-0.004, y - 0.034, z];
  }
  if (type === 'ergo') { // leans forward with finger swells
    k.P(at([[-0.0205, -0.004, 0.003], [0.016, -0.004, 0.003], [0.009, -0.024, 0.01], [0.0035, -0.06, 0.012], [0.0005, -0.092, 0.006], [-0.031, -0.09, 0.006], [-0.0285, -0.075, 0.006], [-0.0305, -0.066, 0.006], [-0.0255, -0.055, 0.006], [-0.0275, -0.045, 0.006], [-0.0215, -0.034, 0.006], [-0.0235, -0.024, 0.006], [-0.017, -0.014, 0.005]]), 0.0295, F, { b: 0.0088, s: 4 });
    k.PP(at([[-0.013, -0.02, 0.005], [0.003, -0.022, 0.005], [-0.005, -0.08, 0.005], [-0.021, -0.078, 0.005]]), 0.0016, R, 0.0145, { b: 0.0005 }); return [-0.004, y - 0.05, z - 0.009];
  }
  // angled fore-grip: long ramp from the rail down to a flat rear face
  k.P(at([[-0.036, -0.003, 0.003], [0.05, -0.003, 0.003], [0.052, -0.036, 0.007], [0.044, -0.045, 0.006], [0.034, -0.043, 0.012], [-0.018, -0.014, 0.02]]), 0.03, F, { b: 0.0065, s: 4, holes: [[[z + 0.019, y - 0.0125, 0.004], [z + 0.039, y - 0.0125, 0.004], [z + 0.04, y - 0.026, 0.005], [z + 0.034, y - 0.0275, 0.005]]] });
  for (let i = 0; i < 6; i++) k.P(at([[-0.008 + i * 0.0072, -0.0195 - i * 0.004], [-0.005 + i * 0.0072, -0.0212 - i * 0.004], [-0.0056 + i * 0.0072, -0.0228 - i * 0.004], [-0.0088 + i * 0.0072, -0.021 - i * 0.004]]), 0.021, R, { b: 0.0004 }); return [-0.004, y - 0.024, z + 0.016];
}
function clamp2(k, y, z, len) { // rail clamp that hangs from the bottom rail
  k.B(0.0265, 0.0075, len, D, 0, y - 0.0012, z); for (const dz of len > 0.05 ? [-0.02, 0.022] : [0]) { bolt(k, 0.0131, y - 0.001, z + dz, 0.0032); turn(k, rod(0, 0.003, 0.0038), ME, -0.0131, y - 0.001, z + dz, { axis: X, seg: 6 }).rotation.z = Math.PI; }
}
// Folding bipod. The legs swing on their own groups so they can be lowered when crouching.
export function buildBipod(k, y, z) {
  k.P([[z - 0.02, y + 0.004, 0.003], [z + 0.022, y + 0.004, 0.003], [z + 0.018, y - 0.0125, 0.005], [z - 0.016, y - 0.0125, 0.005]], 0.028, D, { b: 0.0018 }); turn(k, rod(0, 0.007, 0.0068), ME, 0, y - 0.019, z + 0.002, { axis: Y, knurl: k.low ? 6 : 16, cut: 0.0006 }); k.X(0.0058, 0.05, D, 0, y - 0.008, z - 0.004, 16);
  for (const s of [-1, 1]) k.part(s < 0 ? 'legL' : 'legR', [s * 0.021, y - 0.008, z - 0.004], () => {
    // modelled hanging straight down; the group is folded forward by default
    k.X(0.0078, 0.008, D, 0, 0, 0, 18); k.P([[-0.0072, 0.002, 0.003], [0.0072, 0.002, 0.003], [0.006, -0.03, 0.002], [-0.006, -0.03, 0.002]], 0.0095, D, { b: 0.0012 });
    turn(k, pipe(-0.105, -0.02, 0.0056, 0.003, 0.0008), D, 0, 0, 0, { axis: Y, seg: 20 }); turn(k, pipe(-0.108, -0.096, 0.0068, 0.003, 0.0008), ME, 0, 0, 0, { axis: Y, knurl: k.low ? 6 : 16, cut: 0.0005 }); turn(k, rod(-0.158, -0.1, 0.0041), ME, 0, 0, 0, { axis: Y, seg: 16 });
    if (!k.low) for (let i = 0; i < 5; i++) k.B(0.0088, 0.0012, 0.0016, H, 0, -0.114 - i * 0.0075, 0); turn(k, [[-0.171, 0], [-0.171, 0.0078], [-0.166, 0.0092], [-0.1605, 0.0078], [-0.156, 0.0045], [-0.156, 0]], R, 0, 0, 0, { axis: Y, seg: 18 });
    if (!k.low) for (let i = 0; i < 10; i++) { const q = k.R(0.0062, 0.0007, ME, 0, -0.03 - i * 0.0026, 0, 10); q.rotation.x = Math.PI / 2; }
  });
  setBipod(k.out, 0);
}
// 0: legs folded forward along the barrel, 1: lowered and spread
export function setBipod(m, t) { for (const [n, s] of [['legL', -1], ['legR', 1]]) if (m[n]) m[n].rotation.set(-(1 - t) * 1.5 - t * 0.12, 0, s * (0.04 + t * 0.34)); }

// ---------------------------------------------------------------- barrels and stocks
// cuts worked into the exposed part of a barrel between z0 (rear) and z1 (muzzle)
export function dressBarrel(k, type, z0, z1, r, y, x) {
  const L = z0 - z1; if (L < 0.012 || k.low) return;
  if (type === 'ported') for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const a = Math.PI / 2 + s * 0.5, step = Math.min(0.0125, (L - 0.01) / 4), m = k.B(0.0008, r * 0.42, step * 0.62, H, x + Math.cos(a) * r * 1.03, y + Math.sin(a) * r * 1.03, z1 + 0.008 + i * step, 0, 0, a); m.userData.edge = false; }
  if (type === 'match' || type === 'heavy') { const n = type === 'heavy' ? 8 : 6; for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * TAU, m = k.B(0.001, r * (type === 'heavy' ? 0.3 : 0.42), L * 0.62, H, x + Math.cos(a) * r * 1.0, y + Math.sin(a) * r * 1.0, z1 + L * 0.42, 0, 0, a); m.userData.edge = false; } }
  if (type === 'match') turn(k, pipe(z1 + 0.0002, z1 + 0.012, r * 1.16, r * 0.6), S, x, y, 0, { seg: 26 });
  if (type === 'long') turn(k, pipe(z0 - L * 0.42, z0 - L * 0.42 + 0.012, r * 1.22, r * 0.9), D, x, y, 0, { seg: 26 });
}
// Replacement stocks. z: rear of the receiver, y: height of the stock's axis.
export function buildStock(k, type, z, y) {
  const F = k.M.furn, tube = (l) => { turn(k, rod(z - 0.002, z + l, 0.0142, 0.001), D, 0, y, 0, { seg: 26 }); turn(k, pipe(z + 0.002, z + 0.011, 0.0185, 0.013), ME, 0, y, 0, { seg: 8 }); };
  const pad = (a, t, b, w, n = 5) => { k.P([[z + a, y + t, 0.005], [z + a + 0.013, y + t - 0.003, 0.005], [z + a + 0.017, y + b, 0.005], [z + a + 0.004, y + b, 0.005]], w, R, { b: 0.004, s: 3 }); for (let i = 0; i < n; i++) k.B(w * 0.72, 0.0016, 0.001, D, 0, y + t - 0.016 - (i * (t - b - 0.032)) / (n - 1), z + a + 0.0145 + i * 0.0006); };
  const sling = (dz, dy) => { turn(k, rod(0, 0.0016, 0.0062), ME, 0.0002, 0, 0, { axis: X }).position.set(0.0185, y + dy, z + dz); k.X(0.0036, 0.0405, H, 0, y + dy, z + dz, 14); };
  if (type === 'none') {
    k.P([[z - 0.002, y - 0.02, 0.004], [z + 0.011, y - 0.016, 0.005], [z + 0.011, y + 0.014, 0.005], [z - 0.002, y + 0.018, 0.004]], 0.03, D, { b: 0.003, s: 2 }); bolt(k, 0, y, z + 0.0112, 0.004, 'z', 0.0025);
    const q = k.R(0.0085, 0.0018, ME, 0, y - 0.004, z + 0.018, 16); q.rotation.y = Math.PI / 2; k.B(0.012, 0.007, 0.008, D, 0, y + 0.004, z + 0.012);
  } else if (type === 'light') { // skeleton: buffer tube, thin strut and a slim butt
    tube(0.15);
    k.P([[z + 0.118, y + 0.0185, 0.004], [z + 0.206, y + 0.0185, 0.005], [z + 0.21, y - 0.09, 0.006], [z + 0.198, y - 0.092, 0.004], [z + 0.178, y - 0.05, 0.014], [z + 0.118, y - 0.0185, 0.006]], 0.0235, D, { b: 0.003, s: 2, holes: [[[z + 0.156, y + 0.01, 0.004], [z + 0.197, y + 0.01, 0.004], [z + 0.199, y - 0.062, 0.004], [z + 0.188, y - 0.044, 0.01], [z + 0.156, y - 0.013, 0.005]]] });
    k.B(0.0185, 0.007, 0.022, D, 0, y - 0.021, z + 0.136); pad(0.206, 0.022, -0.093, 0.031, 6);
  } else if (type === 'heavy') { // wide cheek weld with storage tubes
    tube(0.1);
    k.P([[z + 0.052, y + 0.018, 0.006], [z + 0.208, y + 0.02, 0.006], [z + 0.213, y - 0.094, 0.007], [z + 0.186, y - 0.095, 0.007], [z + 0.146, y - 0.046, 0.022], [z + 0.056, y - 0.026, 0.008]], 0.03, F, { b: 0.005, s: 3, holes: [[[z + 0.168, y - 0.034, 0.006], [z + 0.193, y - 0.034, 0.006], [z + 0.196, y - 0.072, 0.005], [z + 0.186, y - 0.07, 0.006]]] });
    for (const s of [-1, 1]) { turn(k, rod(z + 0.07, z + 0.204, 0.0125, 0.0018), F, s * 0.0185, y + 0.001, 0, { seg: 24 }); turn(k, rod(z + 0.064, z + 0.0725, 0.0116), D, s * 0.0185, y + 0.001, 0, { knurl: k.low ? 6 : 18, cut: 0.0006 }); }
    k.P([[z + 0.08, y - 0.024, 0.003], [z + 0.128, y - 0.034, 0.003], [z + 0.124, y - 0.043, 0.003], [z + 0.08, y - 0.034, 0.003]], 0.017, D, { b: 0.001 }); sling(0.158, -0.02); pad(0.208, 0.024, -0.097, 0.043, 7);
  } else if (type === 'balanced') { // slim carbine stock with an angled toe
    tube(0.13);
    k.P([[z + 0.06, y + 0.0195, 0.006], [z + 0.2, y + 0.021, 0.006], [z + 0.205, y - 0.088, 0.006], [z + 0.182, y - 0.088, 0.006], [z + 0.092, y - 0.03, 0.02], [z + 0.062, y - 0.025, 0.006]], 0.0345, F, { b: 0.006, s: 3, holes: [[[z + 0.128, y - 0.03, 0.006], [z + 0.188, y - 0.026, 0.005], [z + 0.19, y - 0.07, 0.005]]] });
    for (let i = 0; i < 5; i++) k.BB(0.0012, 0.0016, 0.046, D, 0.0172, y - 0.004 - i * 0.004, z + 0.098); k.P([[z + 0.07, y - 0.023, 0.003], [z + 0.112, y - 0.033, 0.004], [z + 0.108, y - 0.04, 0.003], [z + 0.07, y - 0.031, 0.003]], 0.015, D, { b: 0.001 }); sling(0.155, -0.012); pad(0.2, 0.024, -0.09, 0.037, 6);
  } else { // marksman: adjustable cheek riser and length spacers
    k.P([[z - 0.002, y + 0.014, 0.005], [z + 0.206, y + 0.012, 0.005], [z + 0.21, y - 0.1, 0.006], [z + 0.172, y - 0.1, 0.008], [z + 0.13, y - 0.052, 0.022], [z - 0.002, y - 0.026, 0.006]], 0.033, F, { b: 0.0055, s: 3, holes: [[[z + 0.07, y - 0.014, 0.007], [z + 0.146, y - 0.014, 0.007], [z + 0.18, y - 0.062, 0.007], [z + 0.165, y - 0.066, 0.01], [z + 0.124, y - 0.036, 0.012], [z + 0.07, y - 0.029, 0.005]]] });
    k.P([[z + 0.046, y + 0.021, 0.006], [z + 0.182, y + 0.021, 0.006], [z + 0.176, y + 0.039, 0.009], [z + 0.056, y + 0.037, 0.009]], 0.032, R, { b: 0.008, s: 4 }); for (const dz of [0.078, 0.152]) k.V(0.0032, 0.022, S, 0, y + 0.012, z + dz, 12); turn(k, rod(0, 0.007, 0.0085), D, 0.0158, y + 0.002, z + 0.115, { axis: X, knurl: k.low ? 6 : 20, cut: 0.0008 });
    for (let i = 0; i < 2; i++) k.P([[z + 0.2075 + i * 0.006, y + 0.018, 0.004], [z + 0.2115 + i * 0.006, y + 0.018, 0.004], [z + 0.2155 + i * 0.006, y - 0.102, 0.004], [z + 0.2115 + i * 0.006, y - 0.102, 0.004]], 0.037, i ? D : K, { b: 0.0008 }); pad(0.219, 0.024, -0.106, 0.042, 7); sling(0.03, -0.008); k.P([[z + 0.172, y - 0.1], [z + 0.206, y - 0.1], [z + 0.2, y - 0.112, 0.003], [z + 0.176, y - 0.112, 0.003]], 0.016, D, { b: 0.001 });
  }
}

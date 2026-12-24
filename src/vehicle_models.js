// The buggy and the patrol boat, built from simple shapes. Forward is -z, the origin is on the ground
// between the wheels (or on the water line), so the driving code can place them directly.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { normalOf } from './mapkit.js';

const std = (o) => new THREE.MeshStandardMaterial(o), V = (x, y, z) => new THREE.Vector3(x, y, z);
let MAT = null;
function mats() {
  if (MAT) return MAT; const cloth = { normalMap: normalOf('cloth', 0.7) };
  MAT = {
    paintA: std({ color: 0x4a5236, roughness: 0.58, metalness: 0.2 }), paintB: std({ color: 0x8f6c3d, roughness: 0.58, metalness: 0.2 }), paintC: std({ color: 0xa84c22, roughness: 0.5, metalness: 0.2 }),
    tube: std({ color: 0x23262a, roughness: 0.42, metalness: 0.6 }), dark: std({ color: 0x191b1e, roughness: 0.75, metalness: 0.2 }), steel: std({ color: 0x9aa0a6, roughness: 0.35, metalness: 0.85 }), seat: std({ color: 0x2c2b28, normalMap: cloth.normalMap, roughness: 0.96 }), tyre: std({ color: 0x1c1d1e, roughness: 0.94 }),
    rim: std({ color: 0x8d9298, roughness: 0.4, metalness: 0.8 }),
    lamp: std({ color: 0xfff6dc, emissive: 0xffe9b0, emissiveIntensity: 1.6, roughness: 0.2 }), tail: std({ color: 0x8c1410, emissive: 0xff2010, emissiveIntensity: 0.9, roughness: 0.4 }), glass: std({ color: 0xa8c4cc, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide }),
    cockpit: std({ color: 0x0d161b, roughness: 0.06, metalness: 0.5, envMapIntensity: 1.5 }), crate: std({ color: 0x6a5a38, normalMap: cloth.normalMap, roughness: 0.92 }), red: std({ color: 0xb3261b, roughness: 0.42, metalness: 0.15 }), paper: std({ color: 0xe4dcc4, roughness: 0.9 }), screen: std({ color: 0x0b1a16, emissive: 0x4dffb0, emissiveIntensity: 0.8, roughness: 0.3 }), yellow: std({ color: 0xd6a21c, roughness: 0.5, metalness: 0.15 }),
    rubber: std({ color: 0x3a4147, roughness: 0.6, metalness: 0.02 }), rubberB: std({ color: 0xc96a2a, roughness: 0.6, metalness: 0.02 }), deck: std({ color: 0x51575a, roughness: 0.9, metalness: 0.1 }), burnt: std({ color: 0x15130f, roughness: 0.95, metalness: 0.2 })
  };
  for (const m of Object.values(MAT)) m.userData.shared = true; return MAT;
}
// collects shapes by material and turns them into a few meshes
export class Kit {
  constructor() { this.m = new Map(); }
  add(g, key, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz); g.translate(x, y, z); if (g.index) g = g.toNonIndexed(); for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(n)) g.deleteAttribute(n); if (!this.m.has(key)) this.m.set(key, []); this.m.get(key).push(g); return this; }
  box(w, h, d, key, x, y, z, rx, ry, rz) { return this.add(new THREE.BoxGeometry(w, h, d), key, x, y, z, rx, ry, rz); }
  cyl(a, b, h, key, x, y, z, rx, rz, seg = 14) { return this.add(new THREE.CylinderGeometry(a, b, h, seg), key, x, y, z, rx, 0, rz); }
  tube(pts, r, key, seg = 7) { for (let i = 0; i < pts.length - 1; i++) { const a = V(...pts[i]), b = V(...pts[i + 1]), d = b.clone().sub(a), g = new THREE.CylinderGeometry(r, r, d.length(), seg); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); this.add(g, key); this.add(new THREE.SphereGeometry(r * 1.02, seg, 5), key, b.x, b.y, b.z); } return this; }
  // a side view cut out and given a width, with a small bevel
  slab(pts, w, key, x = 0, bevel = 0.03) { const s = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y))), g = new THREE.ExtrudeGeometry(s, { depth: w - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 6 }); g.translate(0, 0, -(w - bevel * 2) / 2); g.rotateY(-Math.PI / 2); return this.add(g, key, x); }
  both(f) { f(-1); f(1); return this; }
  build(shadows) { const M = mats(), g = new THREE.Group(); for (const [key, l] of this.m) { const o = new THREE.Mesh(mergeGeometries(l), M[key]); o.castShadow = shadows && key !== 'glass'; o.receiveShadow = shadows; o.name = key; g.add(o); } return g; }
}
const cache = new Map(), once = (key, f) => { if (!cache.has(key)) cache.set(key, f()); return cache.get(key).clone(); };

function wheel(shadows) {
  const k = new Kit(); k.add(new THREE.LatheGeometry([[0.25, -0.12], [0.3, -0.15], [0.37, -0.155], [0.415, -0.13], [0.43, -0.09], [0.43, 0.09], [0.415, 0.13], [0.37, 0.155], [0.3, 0.15], [0.25, 0.12]].map(([r, y]) => new THREE.Vector2(r, y)), 26), 'tyre', 0, 0, 0, 0, 0, Math.PI / 2);
  for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2; for (const s of [-1, 1]) { const g = new THREE.BoxGeometry(0.13, 0.05, 0.05); g.rotateY(s * 0.4); g.translate(s * 0.075, 0.435, 0); g.rotateX(a + (s > 0 ? 0.14 : 0)); k.add(g, 'dark'); } }
  k.add(new THREE.LatheGeometry([[0.0, -0.05], [0.09, -0.06], [0.2, -0.03], [0.235, -0.12], [0.262, -0.13], [0.262, 0.13], [0.235, 0.12], [0.2, 0.03], [0.09, 0.06], [0.0, 0.05]].map(([r, y]) => new THREE.Vector2(r, y)), 22), 'rim', 0, 0, 0, 0, 0, Math.PI / 2); for (const s of [-1, 1]) { k.cyl(0.06, 0.06, 0.06, 'dark', s * 0.075, 0, 0, 0, Math.PI / 2, 12); for (let i = 0; i < 6; i++) { const a = i * 1.047; k.cyl(0.034, 0.034, 0.02, 'dark', s * 0.046, Math.cos(a) * 0.15, Math.sin(a) * 0.15, 0, Math.PI / 2, 10); } }
  return k.build(shadows);
}
// the gun on its ring; the part that tilts is `barrel`
function mount(shadows) {
  const base = new Kit().cyl(0.13, 0.16, 0.08, 'tube', 0, 0.04, 0).cyl(0.045, 0.045, 0.14, 'steel', 0, 0.13, 0).box(0.2, 0.05, 0.12, 'tube', 0, 0.2, 0).both((s) => 0).build(shadows);
  const k = new Kit().box(0.11, 0.13, 0.5, 'tube', 0, 0, 0).box(0.09, 0.05, 0.36, 'dark', 0, 0.085, -0.02).cyl(0.034, 0.034, 0.56, 'dark', 0, 0.005, -0.5, Math.PI / 2, 0, 12).cyl(0.018, 0.018, 0.3, 'tube', 0, 0.005, -0.9, Math.PI / 2, 0, 10).cyl(0.03, 0.026, 0.09, 'tube', 0, 0.005, -1.06, Math.PI / 2, 0, 10).box(0.16, 0.18, 0.24, 'paintA', -0.15, -0.02, 0).box(0.035, 0.1, 0.03, 'dark', 0, 0.14, -0.2).both((s) => 0);
  for (let i = 0; i < 7; i++) k.cyl(0.043, 0.043, 0.016, 'tube', 0, 0.005, -0.32 - i * 0.065, Math.PI / 2, 0, 12); k.box(0.36, 0.24, 0.015, 'paintA', 0, 0.02, -0.17, 0.12);
  const barrel = k.build(shadows); barrel.position.y = 0.27; const g = new THREE.Group(); g.add(base, barrel); return g;
}

function buggyBody(paint, shadows) {
  const k = new Kit();
  // floor pan, nose and side panels
  k.slab([[-1.62, 0.5], [-1.5, 0.42], [-0.9, 0.34], [1.35, 0.34], [1.6, 0.44], [1.6, 0.5], [1.0, 0.47], [-0.62, 0.47], [-0.95, 0.74], [-1.38, 0.68]], 1.16, paint, 0, 0.035);
  k.slab([[-1.46, 0.66], [-0.86, 0.83], [-0.62, 0.9], [-0.6, 0.83], [-0.9, 0.7], [-1.44, 0.58]], 1.02, paint); k.box(0.5, 0.02, 0.36, 'dark', 0, 0.775, -1.12, 0.28); for (let i = 0; i < 5; i++) k.box(0.46, 0.015, 0.02, 'steel', 0, 0.79 + i * 0.018, -1.24 + i * 0.062, 0.28);
  k.both((s) => { k.slab([[-0.6, 0.4], [0.62, 0.4], [0.72, 0.66], [0.4, 0.72], [-0.4, 0.66], [-0.62, 0.78]], 0.05, paint, s * 0.66, 0.012); k.box(0.09, 0.09, 2.5, 'tube', s * 0.62, 0.38, 0); });
  // roll cage
  k.both((s) => { k.tube([[s * 0.6, 0.86, -0.64], [s * 0.56, 1.82, -0.2], [s * 0.56, 1.94, 0.42], [s * 0.6, 0.4, 0.62]], 0.035, 'tube'); k.tube([[s * 0.56, 1.94, 0.42], [s * 0.62, 0.86, 1.52], [s * 0.5, 0.46, 1.62]], 0.032, 'tube'); k.tube([[s * 0.64, 0.68, -0.55], [s * 0.68, 0.76, 0.52]], 0.028, 'tube'); k.tube([[s * 0.5, 0.52, -1.5], [s * 0.6, 0.86, -0.64]], 0.03, 'tube'); k.tube([[s * 0.61, 1.0, 1.35], [s * 0.6, 0.42, 0.62]], 0.024, 'tube'); });
  k.tube([[-0.56, 1.82, -0.2], [0.56, 1.82, -0.2]], 0.033, 'tube'); k.tube([[-0.56, 1.94, 0.42], [0.56, 1.94, 0.42]], 0.035, 'tube'); k.tube([[-0.6, 0.88, -0.63], [0.6, 0.88, -0.63]], 0.03, 'tube'); k.tube([[-0.56, 1.94, 0.42], [0.6, 0.45, 0.62]], 0.022, 'tube'); k.tube([[-0.62, 0.86, 1.52], [0.62, 0.86, 1.52]], 0.03, 'tube'); k.tube([[-0.45, 1.84, -0.1], [0.45, 1.93, 0.4]], 0.02, 'tube');
  k.box(1.02, 0.025, 0.5, paint, 0, 1.915, 0.12, -0.2); // small roof plate under the gun
  // bumper, winch, lights
  k.tube([[-0.5, 0.52, -1.5], [-0.52, 0.5, -1.72], [0.52, 0.5, -1.72], [0.5, 0.52, -1.5]], 0.036, 'tube'); k.tube([[-0.36, 0.5, -1.72], [-0.3, 0.78, -1.62], [0.3, 0.78, -1.62], [0.36, 0.5, -1.72]], 0.026, 'tube'); k.cyl(0.07, 0.07, 0.34, 'steel', 0, 0.55, -1.62, 0, Math.PI / 2);
  for (const x of [-0.38, 0.38]) { k.cyl(0.1, 0.085, 0.09, 'dark', x, 0.72, -1.48, Math.PI / 2); k.cyl(0.085, 0.085, 0.012, 'lamp', x, 0.72, -1.53, Math.PI / 2, 0, 18); } for (const x of [-0.3, -0.1, 0.1, 0.3]) { k.cyl(0.065, 0.055, 0.07, 'dark', x, 1.92, -0.24, Math.PI / 2); k.cyl(0.055, 0.055, 0.012, 'lamp', x, 1.92, -0.28, Math.PI / 2); }
  for (const x of [-0.5, 0.5]) k.box(0.14, 0.07, 0.03, 'tail', x, 0.78, 1.57);
  // seats: two in front, one raised behind them
  const seat = (x, y, z) => { k.box(0.5, 0.13, 0.5, 'seat', x, y + 0.31, z + 0.03, -0.1); k.box(0.48, 0.66, 0.12, 'seat', x, y + 0.66, z + 0.33, 0.2); k.both((s) => k.box(0.07, 0.62, 0.16, 'seat', x + s * 0.23, y + 0.66, z + 0.28, 0.2)); k.box(0.26, 0.17, 0.1, 'seat', x, y + 1.08, z + 0.43, 0.2); k.box(0.42, 0.2, 0.4, 'dark', x, y + 0.16, z + 0.05); for (const s of [-0.12, 0.12]) k.box(0.05, 0.56, 0.02, paint, x + s, y + 0.7, z + 0.26, 0.2); };
  seat(-0.33, 0.36, 0.02); seat(0.33, 0.36, 0.02); seat(0, 0.6, 0.92);
  // dashboard and wheel
  k.box(1.1, 0.16, 0.16, 'dark', 0, 0.84, -0.52, 0.3); for (const x of [-0.42, -0.32, -0.22]) k.cyl(0.035, 0.035, 0.02, 'steel', x, 0.89, -0.44, 1.2); k.cyl(0.018, 0.018, 0.26, 'tube', -0.33, 0.9, -0.4, 0.9); k.cyl(0.02, 0.02, 0.3, 'steel', 0, 0.62, -0.05, -0.2); k.add(new THREE.SphereGeometry(0.035, 10, 8), 'dark', 0, 0.78, -0.08);
  // engine and tank behind
  k.box(0.62, 0.4, 0.46, 'steel', 0, 0.66, 1.42).both((s) => { k.cyl(0.13, 0.13, 0.3, 'dark', s * 0.3, 0.8, 1.44, 0, s * 0.5); for (let i = 0; i < 4; i++) k.cyl(0.15, 0.15, 0.015, 'steel', s * (0.24 + i * 0.045), 0.72 + i * 0.05, 1.44, 0, s * 0.5); k.tube([[s * 0.24, 0.6, 1.62], [s * 0.26, 0.55, 1.8], [s * 0.34, 0.72, 1.92]], 0.04, 'steel'); }); k.cyl(0.17, 0.17, 0.12, 'dark', 0, 0.95, 1.42); k.cyl(0.15, 0.15, 0.62, paint, 0, 0.62, 0.52 + 0.98, 0, Math.PI / 2);
  // mudguards and suspension arms
  for (const z of [-1.15, 1.15]) k.both((s) => { const n = 7; for (let i = 0; i < n; i++) { const a = -0.95 + (i / (n - 1)) * 1.9; k.box(0.34, 0.025, 0.19, paint, s * 0.84, 0.43 + Math.cos(a) * 0.56, z + Math.sin(a) * 0.56, a); } k.tube([[s * 0.5, 0.46, z - 0.16], [s * 0.78, 0.43, z]], 0.026, 'tube'); k.tube([[s * 0.5, 0.46, z + 0.16], [s * 0.78, 0.43, z]], 0.026, 'tube'); k.cyl(0.05, 0.05, 0.4, 'paintC', s * 0.62, 0.68, z, 0, s * 0.5); });
  return k.build(shadows);
}

function boatBody(paint, shadows) {
  const k = new Kit(), rub = paint === 'paintC' ? 'rubberB' : 'rubber';
  // hull below, deck, and air tubes that meet at the bow
  const hull = new THREE.BufferGeometry(), P = [], ring = [[-2.55, 0.05, 0.12], [-2.0, 0.42, 0.0], [-1.2, 0.72, -0.18], [0, 0.82, -0.26], [2.2, 0.82, -0.26]];
  for (let i = 0; i < ring.length - 1; i++) { const [z0, w0, y0] = ring[i], [z1, w1, y1] = ring[i + 1]; for (const s of [-1, 1]) { const a = [0, y0 - 0.12, z0], b = [0, y1 - 0.12, z1], c = [s * w1, 0.2, z1], d = [s * w0, 0.2, z0], q = s > 0 ? [a, c, b, a, d, c] : [a, b, c, a, c, d]; for (const v of q) P.push(...v); } } P.push(-0.82, 0.2, 2.2, 0, -0.38, 2.2, 0.82, 0.2, 2.2);
  hull.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); hull.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((P.length / 3) * 2).fill(0), 2)); hull.computeVertexNormals(); k.add(hull, 'deck');
  k.box(1.6, 0.06, 3.3, 'deck', 0, 0.2, 0.55); k.slab([[-2.3, 0.17], [-1.1, 0.17], [-1.1, 0.23], [-2.3, 0.26]], 0.9, 'deck'); for (let i = 0; i < 12; i++) k.box(1.4, 0.012, 0.05, 'dark', 0, 0.236, -0.9 + i * 0.25);
  k.both((s) => { k.tube([[s * 0.88, 0.32, 2.5], [s * 0.9, 0.34, 0], [s * 0.86, 0.36, -1.1], [s * 0.6, 0.44, -1.95], [s * 0.2, 0.54, -2.5], [0, 0.56, -2.6]], 0.25, rub, 14); k.add(new THREE.SphereGeometry(0.25, 14, 8), 'dark', s * 0.88, 0.32, 2.5); k.tube([[s * 1.09, 0.42, 2.3], [s * 1.12, 0.43, 0], [s * 1.07, 0.45, -1.1], [s * 0.77, 0.54, -2.0]], 0.028, 'dark', 6); for (const z of [1.7, 0.7, -0.4]) k.box(0.52, 0.02, 0.1, 'dark', s * 0.89, 0.585, z); k.tube([[s * 0.9, 0.62, 1.3], [s * 0.9, 0.68, 1.1], [s * 0.9, 0.68, -0.5], [s * 0.9, 0.62, -0.7]], 0.014, 'tube', 5); });
  k.add(new THREE.SphereGeometry(0.27, 14, 10), rub, 0, 0.56, -2.56);
  // console with wheel and windscreen, driver's seat
  k.slab([[-0.02, 0.22], [0.5, 0.22], [0.46, 0.86], [0.26, 1.06], [0.02, 1.02], [-0.06, 0.8]], 0.78, paint, 0, 0.03); k.box(0.72, 0.42, 0.015, 'glass', 0, 1.2, 0.02, -0.42); k.tube([[-0.37, 1.0, -0.06], [-0.37, 1.42, 0.12], [0.37, 1.42, 0.12], [0.37, 1.0, -0.06]], 0.017, 'tube', 6); k.cyl(0.018, 0.018, 0.2, 'tube', 0, 0.98, 0.46, 1.1); k.cyl(0.05, 0.05, 0.03, 'steel', -0.2, 1.06, 0.3); k.cyl(0.05, 0.05, 0.03, 'steel', 0.2, 1.06, 0.3); k.cyl(0.013, 0.013, 0.2, 'steel', 0.29, 1.08, 0.4, 0.4);
  const pad = (x, z, w) => { k.box(w, 0.16, 0.46, 'seat', x, 0.52, z); k.box(w * 0.94, 0.28, 0.4, 'dark', x, 0.32, z); }; pad(0, 1.02, 0.62); k.box(0.6, 0.42, 0.1, 'seat', 0, 0.82, 1.28, 0.12); pad(-0.42, -0.62, 0.56); pad(0.42, -0.62, 0.56);
  // a frame at the back with lights, and the outboard motor
  k.tube([[-0.72, 0.5, 1.9], [-0.62, 1.78, 2.05], [0.62, 1.78, 2.05], [0.72, 0.5, 1.9]], 0.035, 'tube'); k.box(0.3, 0.05, 0.12, 'dark', 0, 1.84, 2.05); for (const s of [-0.42, 0.42]) { k.cyl(0.06, 0.05, 0.07, 'dark', s, 1.88, 2.02, Math.PI / 2); k.cyl(0.05, 0.05, 0.012, 'lamp', s, 1.88, 1.98, Math.PI / 2); } k.box(0.08, 0.06, 0.06, 'tail', -0.62, 1.86, 2.05); k.tube([[0.5, 1.78, 2.05], [0.5, 2.5, 2.1]], 0.008, 'tube', 4);
  k.slab([[2.18, 0.62], [2.3, 0.98], [2.75, 1.0], [2.84, 0.72], [2.72, 0.56], [2.3, 0.5]], 0.4, 'dark', 0, 0.05); k.slab([[2.28, 0.86], [2.78, 0.88], [2.78, 0.92], [2.28, 0.9]], 0.43, paint, 0, 0.01); k.box(0.14, 0.95, 0.2, 'dark', 0, 0.1, 2.52); k.box(0.05, 0.3, 0.32, 'dark', 0, -0.42, 2.56); k.cyl(0.07, 0.05, 0.32, 'steel', 0, -0.32, 2.6, Math.PI / 2); k.box(0.36, 0.05, 0.02, 'steel', 0, -0.32, 2.76, 0, 0, 0.5); k.box(0.36, 0.05, 0.02, 'steel', 0, -0.32, 2.76, 0, 0, -1.07);
  k.cyl(0.12, 0.17, 0.5, 'tube', 0, 0.46, -1.75); k.cyl(0.16, 0.16, 0.36, 'paintC', -0.52, 0.44, 0.35, Math.PI / 2, 0, 16); return k.build(shadows);
}

// Everything that differs between the two: seats are where the feet of whoever sits there would be.
export const KINDS = {
  buggy: { name: 'Buggy', hp: 460, half: [0.98, 1.85], tall: 1.9, circles: [-1.15, 0, 1.15], r: 0.92, top: 20, seats: [[-0.33, 0.36, 0.0], [0.33, 0.36, 0.0], [0, 0.6, 0.9]], mount: [0, 1.93, 0.14], wheels: [[-0.84, -1.15], [0.84, -1.15], [-0.84, 1.15], [0.84, 1.15]], rad: 0.45, gun: 'Buggy gun', cam: [6.4, 2.0] },
  boat: { name: 'Patrol boat', hp: 560, half: [1.12, 2.7], tall: 1.5, circles: [-1.75, 0, 1.75], r: 0.98, top: 17, seats: [[0, 0.2, 0.98], [-0.42, 0.2, -0.66], [0.42, 0.2, -0.66]], mount: [0, 0.7, -1.75], wheels: [], rad: 0, gun: 'Boat gun', cam: [7.4, 2.5] }
};
export function vehicleMesh(kind, paint, shadows) {
  const K = KINDS[kind], g = new THREE.Group(), body = once(kind + paint + shadows, () => (kind === 'boat' ? boatBody : buggyBody)(paint, shadows)); g.add(body);
  const steer = once('steer' + shadows, () => new Kit().add(new THREE.TorusGeometry(0.17, 0.019, 8, 26), 'dark').box(0.3, 0.03, 0.02, 'steel', 0, 0, 0).box(0.03, 0.16, 0.02, 'steel', 0, -0.08, 0).cyl(0.035, 0.035, 0.03, 'dark', 0, 0, 0, Math.PI / 2).build(shadows)), hub = new THREE.Group(); hub.add(steer); if (kind === 'boat') { hub.position.set(0, 1.04, 0.52); hub.rotation.x = -0.45; } else { hub.position.set(-0.33, 0.97, -0.31); hub.rotation.x = -0.65; } g.add(hub);
  const top = once('mount' + shadows, () => mount(shadows)); top.position.set(...K.mount); g.add(top);
  const wheels = K.wheels.map(([x, z]) => { const h = new THREE.Group(), w = once('wheel' + shadows, () => wheel(shadows)); h.position.set(x, K.rad, z); h.add(w); g.add(h); return { hub: h, spin: w }; });
  const flash = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshBasicMaterial({ color: 0xffc070, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); flash.position.set(0, 0, -1.16); flash.visible = false; top.children[1].add(flash);
  // from far away: everything in one piece with painted-on colours
  const near = g.children.slice(), far = once('far' + kind + paint + shadows, () => {
    const all = []; g.updateMatrixWorld(true); g.traverse((o) => { if (!o.isMesh || o === flash || o.name === 'glass') return; const q = o.geometry.clone().applyMatrix4(o.matrixWorld), n = q.attributes.position.count, c = o.material.color, C = new Float32Array(n * 3); for (let i = 0; i < n; i++) C.set([c.r, c.g, c.b], i * 3); q.setAttribute('color', new THREE.BufferAttribute(C, 3)); all.push(q); });
    const m = new THREE.Mesh(mergeGeometries(all), std({ vertexColors: true, roughness: 0.7, metalness: 0.15 })); m.castShadow = shadows; m.receiveShadow = shadows; return m;
  }); far.visible = false; g.add(far); const lod = (away) => { if (far.visible === away) return; far.visible = away; for (const o of near) o.visible = !away; };
  return { group: g, lod, body, steer, top, barrel: top.children[1], wheels, flash, burn: () => mats().burnt };
}

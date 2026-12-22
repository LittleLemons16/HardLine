// Glowing parts bolted onto forged guns and onto the three strange ones.
import * as THREE from 'three';
const lit = new Map(), glow = (hex, k = 1.35) => { const id = hex + ':' + k; if (!lit.has(id)) lit.set(id, new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k) })); return lit.get(id); };
const brass = new THREE.MeshStandardMaterial({ color: 0xb98a42, roughness: 0.32, metalness: 0.92 }), torus = (r, t) => new THREE.TorusGeometry(r, t, 8, 26);
function add(s, geo, mat, x, y, z) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.frustumCulled = false; s.model.group.add(m); return m; }
// where the barrel ends, in the gun's own space
const tip = (s) => { const g = s.model.group; g.updateMatrixWorld(true); return g.worldToLocal(s.model.muzzle.getWorldPosition(new THREE.Vector3())); };
export function ring(s, hex) { const p = tip(s); for (const [d, r] of [[0.035, 0.0165], [0.06, 0.0175]]) add(s, torus(r, 0.0022), glow(hex), p.x, p.y, p.z + d); }
export function jewel(s, id) {
  const p = tip(s);
  if (id === 'storm') { for (let i = 0; i < 5; i++) add(s, torus(0.026 - i * 0.0022, 0.0034), i % 2 ? brass : glow(0x5fd8ff, 1.5), p.x, p.y, p.z + 0.012 + i * 0.02); add(s, new THREE.SphereGeometry(0.0125, 16, 12), glow(0xbdf2ff, 1.7), p.x, p.y, p.z - 0.012); for (const q of [-1, 1]) { const m = add(s, new THREE.CylinderGeometry(0.0022, 0.0022, 0.062, 8), brass, p.x + q * 0.014, p.y, p.z + 0.014); m.rotation.x = Math.PI / 2; } }
  if (id === 'sun') { for (let i = 0; i < 3; i++) add(s, torus(0.021 - i * 0.003, 0.0036), brass, p.x, p.y, p.z + 0.02 - i * 0.016); add(s, new THREE.SphereGeometry(0.0105, 16, 12), glow(0x9dff6a, 1.8), p.x, p.y, p.z - 0.02); const v = add(s, new THREE.CapsuleGeometry(0.011, 0.05, 4, 14), glow(0x7dff5a, 1.2), p.x, p.y + 0.02, p.z + 0.12); v.rotation.x = Math.PI / 2; for (const q of [-0.032, 0.032]) add(s, torus(0.012, 0.003), brass, p.x, p.y + 0.02, p.z + 0.12 + q); }
  if (id === 'gale') { const horn = add(s, new THREE.LatheGeometry([[0.014, 0.16], [0.017, 0.1], [0.026, 0.05], [0.045, 0.015], [0.062, 0]].map((q) => new THREE.Vector2(...q)), 30), Object.assign(brass.clone(), { side: THREE.DoubleSide }), p.x, p.y, p.z - 0.03); horn.rotation.x = Math.PI / 2; add(s, torus(0.062, 0.0035), glow(0xb8e6ff, 1.2), p.x, p.y, p.z - 0.03); add(s, new THREE.CircleGeometry(0.03, 24), glow(0x9fdcff, 1.2), p.x, p.y, p.z + 0.012).rotation.y = 0; }
}

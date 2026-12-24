// What an infected player has instead of a gun: two bare hands with long nails, drawn in the same place as the gun would be.
import * as THREE from 'three';
import { Hand, POSES, gloveMaterial, handQuat } from './hands.js';
import { noise } from './undead.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), mix = (a, b, t) => a + (b - a) * t, ease = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const SWING = 0.46;
let mats = null;
function materials(h) {
  if (mats) return mats; const skin = gloveMaterial().clone(), cloth = h.sleeve.material.clone(); skin.roughness = 0.6; cloth.color.set(0x8d8a78);
  return (mats = { skin, cloth, nail: new THREE.MeshStandardMaterial({ color: 0x2b2216, roughness: 0.35, envMapIntensity: 0.9 }) });
}
// dead grey skin, dark round the nails and wherever the blood dried
function deaden(geo) {
  const g = geo.clone(), P = g.attributes.position, c = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), n = noise(x * 60, y * 60, z * 60), f = noise(x * 190 + 5, y * 190, z * 190), v = noise(x * 34 + 9, y * 34, z * 34), tip = Math.max(0, Math.min(1, (-z - 0.105) / 0.06)), stain = Math.max(v > 0.62 ? (v - 0.62) * 3.2 : 0, tip * (0.45 + n * 0.5)), k = 0.62 + n * 0.45 + (f - 0.5) * 0.22;
    [0.15, 0.168, 0.1].forEach((q, j) => { c[i * 3 + j] = mix(q * k, [0.13, 0.018, 0.012][j], Math.min(0.92, stain)); });
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
const pose = POSES.hook.map((v, i) => mix(POSES.open[i], v, 0.45)), grab = POSES.hook.map((v, i) => mix(POSES.open[i], v, 0.8));

export class Claws {
  constructor(root, low) {
    this.group = new THREE.Group(); root.add(this.group); this.t = 0; this.run = 0; this.side = 1; this.k = 1; this.up = 0; this._p = V(); this._q = new THREE.Quaternion(); this._s = V(); this._pole = V(); this._pose = new Float32Array(21);
    const nail = new THREE.ConeGeometry(0.0052, 0.03, 8).rotateX(-Math.PI / 2).translate(0, 0.001, -0.031);
    this.hands = [-1, 1].map((s) => {
      const h = new Hand(s, this.group, low ? 0.0036 : 0.0025), M = materials(h); h.mesh.geometry = deaden(h.mesh.geometry); h.mesh.material = M.skin; h.sleeve.material = M.cloth; for (const o of [...h.fore.children, ...h.root.children]) if (o.isGroup || (o.isMesh && !o.isSkinnedMesh)) o.visible = false; // no watch and no glove
      for (let f = 0; f < 5; f++) { const m = new THREE.Mesh(nail, M.nail); m.frustumCulled = false; h.bones[4 + f * 3].add(m); } return h;
    }); this.nail = nail;
  }
  swing() { this.side = -this.side; this.k = 0; }
  update(dt, p) {
    this.group.visible = p.alive; if (!p.alive) { this.up = 0; return; } this.t += dt; this.up = Math.min(1, this.up + dt * 2.2); this.k = Math.min(1, this.k + dt / SWING);
    this.run = damp(this.run, p.sprinting ? 1 : 0, 8, dt); const r = this.run, ph = p.bobPhase, walk = p.bobAmount * (1 - r), rise = 1 - ease(this.up);
    for (const h of this.hands) {
      const s = h.side, breathe = Math.sin(this.t * 1.7 + s) * 0.006, pump = Math.sin(ph * 0.5 + (s > 0 ? Math.PI : 0)), on = s === this.side ? this.k : 1, P = this._p.set(s * (0.215 - 0.03 * r), -0.175 + breathe - 0.05 * r + pump * 0.055 * r + Math.sin(ph + s) * 0.008 * walk, -0.43 - pump * 0.12 * r + Math.sin(this.t * 1.1 + s * 2) * 0.006);
      let f = [-s * 0.20, 0.42 - 0.3 * r, -0.86], w = [-s * 0.42, -0.62, -0.42], hook = 0; P.y -= rise * 0.35;
      if (on < 1) {
        // back over the shoulder, a rake across the middle, and home again
        const a = ease(on / 0.24), b = ease((on - 0.2) / 0.3), c = ease((on - 0.56) / 0.44); hook = a * (1 - c);
        const x = mix(mix(P.x, s * 0.30, a), -s * 0.10, b), y = mix(mix(P.y, 0.035, a), -0.13, b), z = mix(mix(P.z, -0.34, a), -0.60, b); P.set(mix(x, P.x, c), mix(y, P.y, c), mix(z, P.z, c)); const g = (1 - c) * b, u = a * (1 - b) * (1 - c); f = [mix(f[0], -s * 0.62, g), f[1] + u * 0.45 - g * 0.40, f[2]]; w = [w[0] - s * 0.35 * g, w[1] + 0.35 * g, w[2] - 0.45 * u];
      }
      h.root.position.copy(P); h.root.quaternion.copy(handQuat(f, w)); for (let i = 0; i < 21; i++) this._pose[i] = mix(pose[i], grab[i], hook) + (i < 16 && i % 4 ? Math.sin(this.t * 2.3 + i * 1.3 + s) * 2.2 : 0); h.setPose(this._pose);
      h.solve(this._s.set(s * 0.185, -0.30 - rise * 0.2, 0.09), this._pole.set(s * 0.7, -1, 0.1));
    }
  }
  dispose() { this.group.parent?.remove(this.group); this.nail.dispose(); for (const h of this.hands) { h.mesh.geometry.dispose(); h.mesh.skeleton.dispose(); h.sleeve.skeleton.dispose(); } }
}

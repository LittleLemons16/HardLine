// The helicopter that picks you up at the end of a mission: the model, the way in and the way out. Forward is -z.
import * as THREE from 'three';
import { Kit } from './vehicle_models.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), ease = (t) => t * t * (3 - 2 * t), cl = (v, a, b) => Math.max(a, Math.min(b, v));
const SEG = 40, IN = 11, POW = 2 / 2.7;
// [z, half width, bottom, top]: slices through the body from the nose to the tail
const SHELL = [[-3.75, 0.12, 0.98, 1.2], [-3.6, 0.42, 0.8, 1.42], [-3.3, 0.72, 0.66, 1.72], [-2.85, 0.95, 0.56, 2.12], [-2.3, 1.1, 0.5, 2.42], [-1.75, 1.18, 0.48, 2.56], [-1.05, 1.22, 0.47, 2.62], [-0.95, 1.22, 0.47, 2.62], [0.85, 1.22, 0.47, 2.62], [0.95, 1.22, 0.47, 2.62], [1.6, 1.14, 0.55, 2.6], [2.3, 0.86, 0.86, 2.5], [3.0, 0.5, 1.3, 2.36], [3.7, 0.3, 1.6, 2.24], [5.4, 0.21, 1.78, 2.14], [7.1, 0.15, 1.92, 2.12]];

function shell() {
  const at = (i, j) => { const [z, w, a, b] = SHELL[i], t = (j / SEG) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), h = (b - a) / 2; return [Math.sign(c) * Math.abs(c) ** POW * w, a + h + Math.sign(s) * Math.abs(s) ** POW * h, z]; }, out = { paint: [], glass: [], door: [] };
  for (let i = 0; i < SHELL.length - 1; i++) for (let j = 0; j < SEG; j++) {
    const up = j + 0.5, side = Math.min(up, SEG / 2 - up), key = i >= 1 && i <= 4 && side > 1 && side < 9.4 ? 'glass' : i === 7 && up < SEG / 2 + 5 && (side < 6 && (up < SEG / 2 || side > -5)) ? 'door' : i === 7 && up > SEG - 5 ? 'door' : 'paint';
    const a = at(i, j), b = at(i + 1, j), c = at(i + 1, j + 1), d = at(i, j + 1); out[key].push(...a, ...b, ...c, ...a, ...c, ...d);
  }
  return Object.fromEntries(Object.entries(out).map(([k, p]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((p.length / 3) * 2).fill(0), 2)); g.computeVertexNormals(); return [k, g]; }));
}

export function heliMesh(shadows) {
  const s = shell(), k = new Kit(), g = new THREE.Group(); k.add(s.paint, 'paintA').add(s.glass, 'cockpit').add(s.door, 'dark');
  // engine housing, exhausts and mast
  k.slab([[-1.3, 2.5], [-1.0, 2.92], [0.9, 3.0], [2.0, 2.72], [2.7, 2.4], [2.0, 2.3], [-1.2, 2.36]], 1.15, 'paintA', 0, 0.12); k.both((q) => { k.cyl(0.2, 0.16, 0.5, 'dark', q * 0.56, 2.78, 1.5, Math.PI / 2 - 0.2, 0, 14); k.cyl(0.24, 0.24, 0.3, 'dark', q * 0.42, 2.76, -1.02, Math.PI / 2, 0, 16); }); k.cyl(0.13, 0.17, 0.62, 'tube', 0, 3.2, 0);
  // tail fins, skids, step, door rails and the bench inside
  k.slab([[6.2, 2.05], [6.85, 3.35], [7.35, 3.4], [7.25, 1.75], [6.9, 1.35], [6.6, 1.4]], 0.1, 'paintA', 0, 0.03); k.box(2.1, 0.05, 0.46, 'paintA', 0, 2.05, 5.9); k.both((q) => { k.box(0.05, 0.5, 0.5, 'paintA', q * 1.05, 2.12, 5.92); k.tube([[q * 1.14, 0.06, 1.75], [q * 1.14, 0.05, -1.9], [q * 1.12, 0.13, -2.35], [q * 1.08, 0.3, -2.55]], 0.05, 'tube'); for (const z of [-1.2, 1.1]) k.tube([[q * 0.62, 0.6, z], [q * 1.02, 0.36, z], [q * 1.14, 0.08, z]], 0.045, 'tube'); k.box(0.24, 0.03, 1.5, 'dark', q * 1.2, 0.36, 0); k.box(0.03, 0.05, 3.1, 'dark', q * 1.215, 1.98, 0.7); });
  k.both((q) => { k.tube([[q * 1.17, 0.36, -1.2], [q * 1.17, 0.36, 1.1]], 0.03, 'tube'); k.box(0.02, 0.06, 1.7, 'seat', q * 1.235, 0.86, 0); k.box(0.02, 0.3, 1.66, 'seat', q * 1.235, 1.06, 0); }); k.cyl(0.09, 0.09, 0.05, 'lamp', 0, 0.62, -3.3, 1.2); k.box(0.1, 0.08, 0.1, 'tail', 0, 3.42, 7.1); k.tube([[0, 2.9, 2.4], [0, 3.35, 2.7]], 0.012, 'tube'); k.tube([[0.12, 0.85, -3.6], [0.12, 0.9, -4.3]], 0.014, 'steel');
  g.add(k.build(shadows));
  const blur = (r, o) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 48), new THREE.MeshBasicMaterial({ color: 0x14171a, transparent: true, opacity: o, side: THREE.DoubleSide, depthWrite: false })); return m; };
  const top = new Kit(); top.cyl(0.24, 0.28, 0.16, 'dark', 0, 0, 0); for (let i = 0; i < 4; i++) { const b = new THREE.BoxGeometry(0.3, 0.035, 5.1); b.translate(0, 0.03, -2.85); b.rotateZ(0.07); b.rotateY((i * Math.PI) / 2); top.add(b, 'dark'); const c = new THREE.BoxGeometry(0.1, 0.07, 0.7); c.translate(0, 0.02, -0.42); c.rotateY((i * Math.PI) / 2); top.add(c, 'steel'); }
  g.rotor = top.build(false); const disc = blur(5.4, 0.13); disc.rotation.x = -Math.PI / 2; disc.position.y = 0.05; g.rotor.add(disc); g.rotor.position.y = 3.52; g.add(g.rotor);
  const back = new Kit(); back.cyl(0.07, 0.07, 0.2, 'steel', 0, 0, 0, 0, Math.PI / 2); for (let i = 0; i < 4; i++) { const b = new THREE.BoxGeometry(0.025, 0.86, 0.11); b.translate(0, 0.45, 0); b.rotateX((i * Math.PI) / 2); back.add(b, 'dark'); } g.tail = back.build(false); const d2 = blur(0.9, 0.16); d2.rotation.y = Math.PI / 2; g.tail.add(d2); g.tail.position.set(0.2, 2.95, 7.02); g.add(g.tail); g.discs = [disc, d2]; g.rotation.order = 'YXZ'; return g;
}

export class Heli {
  // it comes in over `from` (a direction) and lands facing `yaw`
  constructor(game, at, yaw) {
    this.game = game; this.at = at.clone(); this.yaw = yaw; this.t = 0; this.out = 0; this.down = false; this.mesh = heliMesh(game.quality.shadows); game.scene.add(this.mesh); this.pos = this.mesh.position; this.dust = 0; this.spot(0);
    this.light = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3020 })); this.light.position.set(0, 0.42, 0.4); this.mesh.add(this.light);
  }
  // k: 0 far away, 1 on the ground. The way in is a long curve that ends straight down.
  spot(k) {
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), run = ease(cl(k / 0.78, 0, 1)), drop = ease(cl((k - 0.35) / 0.65, 0, 1)), far = (1 - run) * 120, side = Math.sin((1 - run) * 1.7) * 26, y = 34 * (1 - drop); this.pos.set(this.at.x + s * far + c * side, this.at.y + y, this.at.z + c * far - s * side);
    this.mesh.rotation.set(Math.sin(cl((k - 0.3) / 0.6, 0, 1) * Math.PI) * 0.2, this.yaw + (1 - run) * 0.42, (1 - run) * 0.2);
  }
  leave() { this.out = Math.max(this.out, 0.001); this.down = false; }
  update(dt) {
    const g = this.game, m = this.mesh, spin = 1; m.rotor.rotation.y += dt * 31 * spin; m.tail.rotation.x += dt * 44; this.light.visible = (g.time * 1.4) % 1 < 0.35;
    if (this.out) { this.out += dt; const t = this.out, s = Math.sin(this.yaw), c = Math.cos(this.yaw), f = Math.max(0, t - 1.2) ** 2 * 2.2; this.pos.set(this.at.x - s * f, this.at.y + Math.min(60, t * t * 1.3), this.at.z - c * f); m.rotation.set(-Math.min(0.24, Math.max(0, t - 1) * 0.16), this.yaw, Math.sin(t * 1.3) * 0.03); }
    else if (!this.down) { this.t += dt; const k = Math.min(1, this.t / IN); this.spot(k); if (k >= 1) this.down = true; }
    else { this.pos.y = this.at.y + Math.sin(g.time * 9) * 0.006; m.rotation.x = 0; m.rotation.z = Math.sin(g.time * 7) * 0.003; }
    const h = this.pos.y - this.at.y; if (h < 13 && (this.dust -= dt) <= 0) { this.dust = 0.05; const E = g.effects.smoke, snow = g.map.theme && g.map.theme.snowCaps, q = snow ? [0.86, 0.9, 0.95] : [0.5, 0.45, 0.38]; for (let i = 0; i < 2; i++) { const a = Math.random() * 6.283, r = 2.5 + Math.random() * 2.5; E.emit(this.at.x + Math.cos(a) * r, this.at.y + 0.2, this.at.z + Math.sin(a) * r, Math.cos(a) * 8, 0.5 + Math.random(), Math.sin(a) * 8, 1.1, 1 + Math.random(), ...q, 0.3 * (1 - h / 13), 0, 1.4, 2.2); } }
    g.audio.rotor(this.pos, 1); this.push(g.player); for (const b of g.ai.bots) if (b.alive) this.push(b);
  }
  // nobody walks through it
  push(o) {
    if (!this.down || !o.alive || Math.abs(o.pos.y - this.at.y) > 2.4) return; const s = Math.sin(this.yaw), c = Math.cos(this.yaw); for (const [z, r] of [[-2.6, 1.15], [-1.1, 1.45], [0.3, 1.45], [1.6, 1.3], [3.2, 0.8]]) { const x = this.at.x + s * z, w = this.at.z + c * z, dx = o.pos.x - x, dz = o.pos.z - w, d = Math.hypot(dx, dz), R = r + 0.3; if (d < R && d > 0.001) { o.pos.x = x + (dx / d) * R; o.pos.z = w + (dz / d) * R; } }
  }
  dispose() { this.game.audio.rotor(null); this.game.scene.remove(this.mesh); this.mesh.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && !o.material.userData.shared) o.material.dispose(); }); }
}

// Things that break: glass in window openings and wooden crates.
import * as THREE from 'three';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const GRAVITY = 13;

// A pool of small tumbling pieces drawn in one call.
class Pieces {
  constructor(scene, geo, mat, n) {
    this.mesh = new THREE.InstancedMesh(geo, mat, n);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.list = Array.from({ length: n }, () => ({ life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, wx: 0, wz: 0, sx: 1, sy: 1, sz: 1, floor: 0 }));
    this.next = 0; this.live = false;
    for (let i = 0; i < n; i++) this.mesh.setMatrixAt(i, ZERO);
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  add(x, y, z, vx, vy, vz, sx, sy, sz, floor, life) {
    const o = this.list[this.next]; this.next = (this.next + 1) % this.list.length;
    Object.assign(o, { life, x, y, z, vx, vy, vz, sx, sy, sz, floor, rx: Math.random() * 6, ry: Math.random() * 6, wx: (Math.random() - 0.5) * 14, wz: (Math.random() - 0.5) * 14 });
    this.live = this.mesh.visible = true;
  }

  update(dt) {
    if (!this.live) return;
    let any = false;
    this.list.forEach((o, i) => {
      if (o.life <= 0) return;
      o.life -= dt;
      if (o.life <= 0) { this.mesh.setMatrixAt(i, ZERO); any = true; return; }
      any = true;
      if (o.y > o.floor + 0.02 || o.vy > 0) {
        o.vy -= GRAVITY * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.rx += o.wx * dt; o.ry += o.wz * dt;
        if (o.y <= o.floor + 0.02) {
          o.y = o.floor + 0.02;
          if (o.vy < -2.2) { o.vy *= -0.28; o.vx *= 0.55; o.vz *= 0.55; o.wx *= 0.5; } else { o.vy = 0; o.rx = 0; }
        }
      }
      const k = Math.min(1, o.life * 2);
      _m.compose(_p.set(o.x, o.y, o.z), _q.setFromEuler(_e.set(o.rx, o.ry, 0)), _s.set(o.sx * k, o.sy * k, o.sz * k));
      this.mesh.setMatrixAt(i, _m);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    this.live = this.mesh.visible = any;
  }

  clear() { this.list.forEach((o, i) => { o.life = 0; this.mesh.setMatrixAt(i, ZERO); }); this.mesh.instanceMatrix.needsUpdate = true; this.live = this.mesh.visible = false; }
}

export class Breakables {
  constructor(game) {
    this.game = game;
    const few = game.quality.mobile;
    const shard = new THREE.BufferGeometry();
    shard.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, -0.4, 0.55, 0, -0.2, -0.1, 0, 0.6], 3));
    shard.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    this.shards = new Pieces(game.scene, shard, new THREE.MeshStandardMaterial({ color: 0xcfe4ea, transparent: true, opacity: 0.55, roughness: 0.08, metalness: 0.1, side: THREE.DoubleSide, envMapIntensity: 1.6 }), few ? 90 : 220);
    this.planks = new Pieces(game.scene, new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x9a7748, roughness: 0.92 }), few ? 50 : 120);
    this.panes = []; this.crates = [];
  }

  // Everything whole again, at the start of a match.
  reset() {
    const map = this.game.map;
    this.shards.clear(); this.planks.clear();
    this.panes = map.panes || []; this.paneMesh = map.paneMesh; this.crates = map.crates || []; this.crateMeshes = map.crateMeshes || [];
    let touched = false;
    this.panes.forEach((p, i) => { if (p.broken) { p.broken = false; this.paneMesh.setMatrixAt(i, p.matrix); touched = true; } });
    if (touched) this.paneMesh.instanceMatrix.needsUpdate = true;
    touched = false;
    this.crates.forEach((c, i) => { c.hp = c.size * 125; if (!c.broken) return; c.broken = false; c.box.active = true; touched = true; for (const m of this.crateMeshes) m.setMatrixAt(i, c.matrix); });
    if (touched) for (const m of this.crateMeshes) m.instanceMatrix.needsUpdate = true;
  }

  // Bullets go through glass and break it on the way.
  shot(o, d, dist) {
    for (let i = 0; i < this.panes.length; i++) {
      const p = this.panes[i]; if (p.broken) continue;
      const along = p.alongX, dn = along ? d.z : d.x; if (Math.abs(dn) < 1e-4) continue;
      const t = ((along ? p.z - o.z : p.x - o.x)) / dn; if (t < 0 || t > dist) continue;
      const u = along ? o.x + d.x * t - p.x : o.z + d.z * t - p.z, v = o.y + d.y * t - p.y;
      if (Math.abs(u) < p.w / 2 && Math.abs(v) < p.h / 2) this.shatter(i, d.x * 2.4, d.z * 2.4);
    }
  }

  // Bodies and thrown things push through it.
  touch(x, y0, y1, z, r, vx = 0, vz = 0) {
    for (let i = 0; i < this.panes.length; i++) {
      const p = this.panes[i]; if (p.broken) continue;
      const dx = Math.abs(x - p.x), dz = Math.abs(z - p.z), u = p.alongX ? dx : dz, n = p.alongX ? dz : dx;
      if (n < r && u < p.w / 2 && y1 > p.y - p.h / 2 && y0 < p.y + p.h / 2) this.shatter(i, vx * 0.6, vz * 0.6);
    }
  }

  blast(pos, radius, dmg) {
    this.panes.forEach((p, i) => { const dx = p.x - pos.x, dz = p.z - pos.z, d = Math.hypot(dx, p.y - pos.y, dz); if (!p.broken && d < radius * 1.7) this.shatter(i, (dx / (d + 0.1)) * 5, (dz / (d + 0.1)) * 5); });
    this.crates.forEach((c, i) => { const d = Math.hypot(c.x - pos.x, c.y + c.size / 2 - pos.y, c.z - pos.z) - c.size / 2; if (!c.broken && d < radius * 0.7) this.hitCrate(i, dmg * (1 - d / radius), pos); });
  }

  shatter(i, vx, vz) {
    const p = this.panes[i], g = this.game; if (!p || p.broken) return;
    p.broken = true;
    this.paneMesh.setMatrixAt(i, ZERO); this.paneMesh.instanceMatrix.needsUpdate = true;
    const n = g.quality.mobile ? 14 : 26, floor = g.physics.groundHeight(p.x + (p.alongX ? 0 : Math.sign(vx || 1) * 0.5), p.z + (p.alongX ? Math.sign(vz || 1) * 0.5 : 0), 0.05, p.y - p.h / 2 + 0.2);
    for (let k = 0; k < n; k++) {
      const u = (Math.random() - 0.5) * p.w, v = (Math.random() - 0.5) * p.h, s = 0.08 + Math.random() * 0.2;
      this.shards.add(p.x + (p.alongX ? u : 0), p.y + v, p.z + (p.alongX ? 0 : u), vx * Math.random() + (Math.random() - 0.5) * 1.4, Math.random() * 1.2, vz * Math.random() + (Math.random() - 0.5) * 1.4, s, 1, s * 1.3, floor, 5 + Math.random() * 4);
    }
    g.audio.glass(_p.set(p.x, p.y, p.z));
  }

  hitCrate(i, dmg, from) {
    const c = this.crates[i]; if (!c || c.broken) return;
    c.hp -= dmg;
    if (c.hp <= 0) { this.smash(i, from); if (this.game.online) this.game.net.sendBreak(i); }
  }

  smash(i, from = null) {
    const c = this.crates[i], g = this.game; if (!c || c.broken) return;
    c.broken = true; c.box.active = false;
    for (const m of this.crateMeshes) { m.setMatrixAt(i, ZERO); m.instanceMatrix.needsUpdate = true; }
    const floor = g.physics.groundHeight(c.x, c.z, 0.05, c.y + 0.3), n = g.quality.mobile ? 9 : 17, y = c.y + c.size / 2;
    for (let k = 0; k < n; k++) {
      const a = Math.random() * 6.28, sp = 0.8 + Math.random() * 2.6, long = c.size * (0.3 + Math.random() * 0.6);
      this.planks.add(c.x + Math.cos(a) * c.size * 0.35, c.y + Math.random() * c.size, c.z + Math.sin(a) * c.size * 0.35, Math.cos(a) * sp, 1.5 + Math.random() * 2.5, Math.sin(a) * sp, long, 0.03, 0.1 + Math.random() * 0.08, floor, 7 + Math.random() * 5);
    }
    for (let k = 0; k < 7; k++) g.effects.smoke.emit(c.x, y, c.z, (Math.random() - 0.5) * 3, Math.random() * 1.5, (Math.random() - 0.5) * 3, 0.9, 0.5, 0.52, 0.42, 0.3, 0.5, 0.4, 2, 2);
    g.audio.crate(_p.set(c.x, y, c.z));
    // whatever was standing on it comes down too
    this.crates.forEach((o, k) => { if (!o.broken && o.y > 0.1 && Math.abs(o.y - (c.y + c.size)) < 0.12 && Math.abs(o.x - c.x) < (o.size + c.size) / 2 - 0.05 && Math.abs(o.z - c.z) < (o.size + c.size) / 2 - 0.05) this.smash(k, from); });
  }

  update(dt) {
    this.shards.update(dt); this.planks.update(dt);
    if (!this.panes.length) return;
    const p = this.game.player;
    if (p.alive) this.touch(p.pos.x, p.pos.y + 0.3, p.pos.y + 1.6, p.pos.z, 0.42, p.vel.x, p.vel.z);
    for (const b of this.game.ai.bots) if (b.alive) this.touch(b.pos.x, b.pos.y + 0.3, b.pos.y + 1.6, b.pos.z, 0.36, b.vel.x, b.vel.z);
  }
}

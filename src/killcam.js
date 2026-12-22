// Kill cam: the last few seconds are kept in memory and played back from behind whoever got you.
import * as THREE from 'three';
import { SoldierRig } from './soldier.js';

const RATE = 1 / 30, KEEP = 150, BACK = 2.9, AFTER = 0.55, WAIT = 1.0;
export class KillCam {
  constructor(game) {
    this.game = game; this.frames = []; this.shots = []; this.clock = 0; this.on = false; this._a = new THREE.Vector3(); this._d = new THREE.Vector3();
    // tracers of the live match stay hidden while the replay runs
    const fx = game.effects, real = fx.tracer.bind(fx); this.real = real;
    fx.tracer = (s, e, c, sp, len) => { this.shots.push({ t: this.now, s: s.clone(), e: e.clone(), c, sp, len }); if (this.shots.length > 260) this.shots.shift(); if (!this.on) real(s, e, c, sp, len); };
  }
  get now() { return this.game.time; }
  reset() { this.stop(); if (this.game.quickChat) this.game.quickChat.toggle(false); this.frames.length = 0; this.shots.length = 0; this.wait = 0; }
  // what a bot's body was just told to do, noted down for later
  note(bot, params) { bot.act = params; }
  record() {
    const p = this.game.player, f = this.frames.length >= KEEP ? this.frames.shift() : { bots: new Map(), me: {} }; f.t = this.now; f.bots.clear();
    for (const b of this.game.ai.bots) if (!b.zombie && b.act) f.bots.set(b, { x: b.pos.x, y: b.pos.y, z: b.pos.z, yaw: b.yaw, on: b.alive, act: b.act });
    const s = Math.sin(p.yaw), c = Math.cos(p.yaw); f.me = { x: p.pos.x, y: p.pos.y, z: p.pos.z, yaw: p.yaw, on: p.alive, act: { fwd: -p.vel.x * s - p.vel.z * c, side: p.vel.x * c - p.vel.z * s, crouch: (p.crouching && !p.prone) || p.sliding, prone: p.prone, climb: p.climb ? 0.45 : 0, grounded: p.grounded, aiming: true, pitch: p.pitch, reload: -1, empty: false } }; this.frames.push(f);
  }
  died(killer) { this.killer = killer; this.at = this.now; this.wait = killer && killer.act && this.game.settings.killCam !== false && this.frames.length > 40 ? WAIT : 0; }
  start() {
    const g = this.game, id = g.weapons.def.id || 'm4'; this.on = true; this.t = Math.max(this.frames[0].t, this.at - BACK); this.fall = 0; this.i = 0; this.live = this.shots.slice();
    if (!this.me || this.meGun !== id) { this.drop(); this.me = new SoldierRig('blue', id, { shadows: g.quality.shadows && !g.quality.mobile, low: g.quality.mobile || g.quality.low }); this.meGun = id; this.box = new THREE.Group(); this.box.add(this.me.group); g.scene.add(this.box); }
    this.me.revive(); this.box.visible = true; for (const b of g.ai.bots) if (b.rig.dead && b.rig.revive) b.rig.revive(); g.hud.killcam(this.killer.name, this.killer.gunName || (this.killer.weapon && this.killer.weapon.name) || ''); this.lens = 0; this.snap = true;
  }
  stop() { if (this.box) this.box.visible = false; if (!this.on) return; this.on = false; this.game.hud.killcam(''); for (const b of this.game.ai.bots) if (!b.zombie) b.mesh.visible = b.alive || (b.dying && this.now - b.deathTime < 3.6); }
  drop() { if (this.box) { this.game.scene.remove(this.box); this.me.dispose(); this.box = this.me = null; } }
  // skipping also gets you back into the match as soon as a normal death would
  skip() { if (!this.on) return; this.stop(); const g = this.game; if (g.respawnTimer > 0) g.respawnTimer = Math.max(0.05, Math.min(g.respawnTimer, 3.5 - (this.now - this.at))); }
  update(dt) {
    const g = this.game; if (!this.on && (this.clock += dt) >= RATE && g.player.alive) { this.clock = 0; this.record(); } else if (!this.on && !g.player.alive && this.clock >= RATE && this.now - this.at < AFTER + 0.1) { this.clock = 0; this.record(); }
    if (g.player.alive) { if (this.on) this.stop(); this.wait = 0; return; }
    if (this.wait > 0 && (this.wait -= dt) <= 0) this.start();
    if (!this.on) return;
    // the moment itself plays a little slower
    this.t += dt * (this.at - this.t < 0.45 && this.t < this.at + 0.1 ? 0.55 : 1); if (this.t >= this.at + AFTER) { this.stop(); return; }
    const F = this.frames; while (this.i < F.length - 2 && F[this.i + 1].t < this.t) this.i++; const a = F[this.i], b = F[Math.min(F.length - 1, this.i + 1)], k = b.t > a.t ? Math.min(1, Math.max(0, (this.t - a.t) / (b.t - a.t))) : 0, L = (p, q) => p + (q - p) * k, turn = (p, q) => p + Math.atan2(Math.sin(q - p), Math.cos(q - p)) * k;
    for (const o of g.ai.bots) { if (o.zombie) continue; const p = a.bots.get(o), q = b.bots.get(o) || p; if (!p || !p.on || !q) { o.mesh.visible = false; continue; } o.mesh.visible = true; if (o.tag) o.tag.visible = false; const jump = Math.hypot(p.x - q.x, p.z - q.z) > 2; o.mesh.position.set(jump ? p.x : L(p.x, q.x), jump ? p.y : L(p.y, q.y), jump ? p.z : L(p.z, q.z)); o.mesh.rotation.set(0, turn(p.yaw, q.yaw), 0); o.rig.update(dt, p.act); }
    const m = a.me, n = b.me; this.box.position.set(L(m.x, n.x), L(m.y, n.y), L(m.z, n.z)); this.box.rotation.set(0, turn(m.yaw, n.yaw), 0); if (this.t < this.at) this.me.update(dt, m.act); else { this.fall += dt; this.me.die(this.fall, -1); }
    while (this.live.length && this.live[0].t <= this.t) { const s = this.live.shift(); if (this.t - s.t < 0.2) this.real(s.s, s.e, s.c, s.sp, s.len); }
    const cp = a.bots.get(this.killer), cq = b.bots.get(this.killer) || cp; if (!cp) { this.stop(); return; }
    // over their shoulder, pulled in when a wall is behind them
    const cam = g.camera, yaw = turn(cp.yaw, cq.yaw), s = Math.sin(yaw), c = Math.cos(yaw), A = this._a.set(L(cp.x, cq.x), L(cp.y, cq.y) + (cp.act.prone ? 0.75 : cp.act.crouch ? 1.35 : 1.72), L(cp.z, cq.z)), D = this._d.set(s * 1.9 + c * 0.62, 0.22, c * 1.9 - s * 0.62), len = D.length(); D.divideScalar(len);
    const hit = g.physics.raycast(A, D, len + 0.2); A.addScaledVector(D, hit ? Math.max(0.25, hit.t - 0.2) : len); const e = this.snap ? 1 : 1 - Math.exp(-14 * dt); const P = this.cp_ ||= new THREE.Vector3(), R = this.rot ||= { x: 0, y: 0 }; P.lerp(A, e); cam.position.copy(P); cam.rotation.order = 'YXZ'; R.y += Math.atan2(Math.sin(yaw - R.y), Math.cos(yaw - R.y)) * e; R.x += ((cp.act.pitch || 0) * 0.8 - 0.05 - R.x) * e; cam.rotation.set(R.x, R.y, 0); cam.updateMatrixWorld(); this.snap = false;
    // the lens slowly closes in, and jumps closer on the last shot
    const last = this.at - this.t < 0.45, fov = last ? 46 : 62; this.lens = this.lens ? this.lens + (fov - this.lens) * (1 - Math.exp(-(last ? 7 : 2) * dt)) : 68; cam.fov = this.lens; cam.updateProjectionMatrix(); g.hud.replayBar(1 - (this.at + AFTER - this.t) / (AFTER + BACK), last);
  }
}

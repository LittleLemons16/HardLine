// Kill cam: the last few seconds are kept in memory and played back from behind whoever got you.
import * as THREE from 'three';
import { SoldierRig } from './soldier.js';

const RATE = 1 / 30, KEEP = 240, BACK = 2.9, AFTER = 0.55, WAIT = 1.0, LEAD = 2.3, TAIL = 1.0; // the last two: seconds kept before and after the kill that is shown when a match ends
export class KillCam {
  constructor(game) {
    this.game = game; this.frames = []; this.shots = []; this.clock = 0; this.on = false; this._a = new THREE.Vector3(); this._d = new THREE.Vector3();
    // tracers of the live match stay hidden while the replay runs
    const fx = game.effects, real = fx.tracer.bind(fx); this.real = real;
    fx.tracer = (s, e, c, sp, len) => { this.shots.push({ t: this.now, s: s.clone(), e: e.clone(), c, sp, len }); if (this.shots.length > 420) this.shots.shift(); if (!this.on) real(s, e, c, sp, len); };
  }
  get now() { return this.game.time; }
  reset() { this.final = null; this.last = this.clip = null; this.stop(); if (this.game.quickChat) this.game.quickChat.toggle(false); this.frames.length = 0; this.shots.length = 0; this.wait = 0; }
  // what a bot's body was just told to do, noted down for later
  note(bot, params) { bot.act = params; }
  record() {
    const p = this.game.player, f = { t: this.now, bots: new Map(), me: null }; if (this.frames.length >= KEEP) { this.frames.shift(); if (this.i > 0) this.i--; }
    for (const b of this.game.ai.bots) if (!b.zombie && b.act) f.bots.set(b, { x: b.pos.x, y: b.pos.y, z: b.pos.z, yaw: b.yaw, on: b.alive, act: b.act });
    const s = Math.sin(p.yaw), c = Math.cos(p.yaw); f.me = { x: p.pos.x, y: p.pos.y, z: p.pos.z, yaw: p.yaw, on: p.alive, act: { fwd: -p.vel.x * s - p.vel.z * c, side: p.vel.x * c - p.vel.z * s, crouch: (p.crouching && !p.prone) || p.sliding, prone: p.prone, climb: p.climb ? 0.45 : 0, grounded: p.grounded, aiming: true, pitch: p.pitch, reload: -1, empty: false } }; this.frames.push(f);
  }
  died(killer) { this.killer = killer; this.at = this.now; this.wait = killer && killer.act && this.game.settings.killCam !== false && this.frames.length > 40 ? WAIT : 0; }
  start() {
    const g = this.game, id = g.weapons.def.id || 'm4'; this.on = true; this.t = Math.max(this.frames[0].t, this.at - BACK); this.fall = 0; this.i = 0; this.live = this.shots.slice(); this.body(id);
    this.me.revive(); this.box.visible = true; for (const b of g.ai.bots) if (b.rig.dead && b.rig.revive) b.rig.revive(); g.hud.killcam(this.killer.name, this.killer.gunName || (this.killer.weapon && this.killer.weapon.name) || ''); this.lens = 0; this.snap = true;
  }
  // your own body, for when you are in the picture
  body(id) {
    const g = this.game; if (!this.me || this.meGun !== id) { this.drop(); this.me = new SoldierRig('blue', id, { shadows: g.quality.shadows && !g.quality.mobile, low: g.quality.mobile || g.quality.low }); this.meGun = id; this.box = new THREE.Group(); this.box.add(this.me.group); g.scene.add(this.box); }
    this.me.wear(g.wild.head);
  }
  stop() { if (this.box) this.box.visible = false; if (!this.on) return; this.on = false; this.game.hud.killcam(''); for (const b of this.game.ai.bots) if (!b.zombie) b.mesh.visible = b.alive || (b.dying && this.now - b.deathTime < 3.6); }
  drop() { if (this.box) { this.game.scene.remove(this.box); this.me.dispose(); this.box = this.me = null; } }
  // skipping also gets you back into the match as soon as a normal death would
  skip() { if (this.final) { if (this.final.time > 0.4) this.final.over = true; return; } if (!this.on) return; this.stop(); const g = this.game; if (g.respawnTimer > 0) g.respawnTimer = Math.max(0.05, Math.min(g.respawnTimer, 3.5 - (this.now - this.at))); }
  update(dt) {
    const g = this.game; if ((this.clock += dt) >= RATE) { this.clock = 0; if (g.modeId !== 'zombies' && !g.training) this.record(); } if (this.last && this.now > this.last.at + TAIL) this.keep();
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

  // ------------------------------------------------------------ the last kill of the match, in slow motion
  // k and v: who did it and who it happened to; 'me' is you
  mark(k, v, gun = '', head = false) { if (this.game.endTimer > 0 || this.final) return; this.last = { k, v, gun, head, at: this.now, id: this.game.weapons.def.id || 'm4' }; }
  keep() { const l = this.last; if (!l) return; this.last = null; const frames = this.frames.filter((f) => f.t >= l.at - LEAD - 0.1 && f.t <= l.at + TAIL); if (frames.length > 20 && frames[0].t < l.at - 0.6) this.clip = { ...l, frames, shots: this.shots.filter((s) => s.t >= frames[0].t && s.t <= l.at + TAIL) }; }
  ready() { this.keep(); const c = this.clip, bots = this.game.ai.bots; return !!(c && (c.k === 'me' || bots.includes(c.k)) && (c.v === 'me' || bots.includes(c.v))); }
  startFinal() {
    const g = this.game, c = this.clip, F = c.frames, name = (o) => (o === 'me' ? g.myName() : o.name); this.stop(); this.wait = 0; this.clip = null; this.body(c.id); this.me.revive(); for (const b of g.ai.bots) if (b.rig.dead && b.rig.revive) b.rig.revive();
    // the moment everyone in the picture goes down
    const downs = new Map(); for (let i = 1; i < F.length; i++) { for (const [b, q] of F[i].bots) { const p = F[i - 1].bots.get(b); if (!q.on && p && p.on && !downs.has(b)) downs.set(b, F[i].t); } if (!F[i].me.on && F[i - 1].me.on && !downs.has('me')) downs.set('me', F[i].t); }
    this.final = { ...c, downs, i: 0, t: F[0].t, time: 0, live: c.shots.slice(), end: Math.min(c.at + TAIL, F[F.length - 1].t), snap: true, yaw: 0, pitch: 0, fov: 60, hit: false }; this.on = true; g.audio.gale?.();
    const e = document.getElementById('finale'), set = (s, t) => { e.querySelector(s).textContent = t; }; set('b', name(c.k)); set('span', `${c.gun ? c.gun + ' · ' : ''}took out ${c.v === 'me' && c.k !== 'me' ? 'you' : name(c.v)}`); set('em', g.touching ? 'Tap to skip' : `${g.key('jump')} to skip`); e.className = c.k === 'me' || c.k.team === 'blue' ? 'us' : 'them'; e.onpointerdown = () => this.skip(); document.body.classList.add('finale');
  }
  stopFinal() { if (!this.final) return; this.final = null; document.body.classList.remove('finale'); document.getElementById('finale').className = 'hidden'; this.stop(); }
  // false once it is over
  updateFinal(dt) {
    const g = this.game, f = this.final, F = f.frames, to = f.at - f.t; f.time += dt; if (f.over || f.t >= f.end) return false; const slow = to > 0.55 ? 1 : to > -0.35 ? 0.24 : 0.5, d = dt * slow; f.t += d;
    while (f.i < F.length - 2 && F[f.i + 1].t < f.t) f.i++; const a = F[f.i], b = F[Math.min(F.length - 1, f.i + 1)], k = b.t > a.t ? Math.min(1, Math.max(0, (f.t - a.t) / (b.t - a.t))) : 0, L = (p, q) => p + (q - p) * k, turn = (p, q) => p + Math.atan2(Math.sin(q - p), Math.cos(q - p)) * k;
    const at = (p, q, o) => { const jump = Math.hypot(p.x - q.x, p.z - q.z) > 2; return jump ? o.set(p.x, p.y, p.z) : o.set(L(p.x, q.x), L(p.y, q.y), L(p.z, q.z)); }, pose = (rig, p, id) => { const t = f.downs.get(id); if (t !== undefined && f.t >= t) rig.die(f.t - t, -1); else rig.update(d, p.act); };
    for (const o of g.ai.bots) { const p = a.bots.get(o), q = b.bots.get(o) || p, show = !!p && (p.on || (f.downs.has(o) && f.t >= f.downs.get(o))); o.mesh.visible = show; if (o.tag) o.tag.visible = false; if (!show) continue; at(p, q, o.mesh.position); o.mesh.rotation.set(0, turn(p.yaw, q.yaw), 0); pose(o.rig, p, o); }
    const m = a.me, n = b.me; this.box.visible = m.on || f.downs.has('me'); at(m, n, this.box.position); this.box.rotation.set(0, turn(m.yaw, n.yaw), 0); if (this.box.visible) pose(this.me, m, 'me'); if (g.player.body) g.player.body.group.visible = false;
    while (f.live.length && f.live[0].t <= f.t) { const s = f.live.shift(); this.real(s.s, s.e, s.c, s.sp * Math.max(0.3, slow), s.len); }
    if (!f.hit && f.t >= f.at) { f.hit = true; if (f.head) g.audio.headshot(); g.audio.killConfirm(); }
    // behind whoever did it, turning and closing in on whoever it happened to
    const get = (fr, o) => (o === 'me' ? fr.me : fr.bots.get(o)), kp = get(a, f.k), vp = get(a, f.v), kq = get(b, f.k) || kp, vq = get(b, f.v) || vp; if (!vp) return false; const V = at(vp, vq, this._v ||= new THREE.Vector3()), gone = !kp || (!kp.on && !(f.downs.has(f.k))), P = this._a; let yaw, pitch, fov = 58;
    if (gone) { const s = f.time * 0.4 + 1; this._d.set(Math.sin(s), 0.35, Math.cos(s)).normalize(); P.set(V.x, V.y + 1.2, V.z); yaw = s; } else { yaw = turn(kp.yaw, kq.yaw); const s = Math.sin(yaw), c = Math.cos(yaw); at(kp, kq, P); P.y += kp.act.prone ? 0.75 : kp.act.crouch ? 1.35 : 1.72; this._d.set(s * 1.75 + c * 0.66, 0.2, c * 1.75 - s * 0.66); }
    const len = gone ? 4 : this._d.length(); if (!gone) this._d.divideScalar(len); const wall = g.physics.raycast(P, this._d, len + 0.2); P.addScaledVector(this._d, wall ? Math.max(0.25, wall.t - 0.2) : len);
    const dx = V.x - P.x, dy = V.y + (f.t > f.at ? 0.7 : 1.25) - P.y, dz = V.z - P.z, far = Math.hypot(dx, dz), aimYaw = Math.atan2(-dx, -dz), aimPitch = Math.atan2(dy, far), mix = gone ? 1 : Math.min(1, Math.max(0, (0.9 - to) / 0.7)); pitch = (gone ? aimPitch : (kp.act.pitch || 0) * 0.8 - 0.05); yaw += Math.atan2(Math.sin(aimYaw - yaw), Math.cos(aimYaw - yaw)) * mix; pitch += (aimPitch - pitch) * mix; if (mix > 0.05) fov = 58 + (Math.max(9, Math.min(46, (2 * Math.atan(1.9 / Math.max(1.5, far)) * 180) / Math.PI)) - 58) * mix;
    const e = f.snap ? 1 : 1 - Math.exp(-11 * dt), cam = g.camera; (this.cp_ ||= new THREE.Vector3()).lerp(P, e); cam.position.copy(this.cp_); f.yaw += Math.atan2(Math.sin(yaw - f.yaw), Math.cos(yaw - f.yaw)) * e; f.pitch += (pitch - f.pitch) * e; cam.rotation.order = 'YXZ'; cam.rotation.set(f.pitch, f.yaw, 0); f.fov += (fov - f.fov) * (f.snap ? 1 : 1 - Math.exp(-5 * dt)); cam.fov = f.fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); f.snap = false; return true;
  }

  // ------------------------------------------------------------ the last kill of the match, in slow motion
  // k and v: who did it and who it happened to; 'me' is you
  mark(k, v, gun = '', head = false) { if (this.game.endTimer > 0 || this.final) return; this.last = { k, v, gun, head, at: this.now, id: this.game.weapons.def.id || 'm4' }; }
  keep() { const l = this.last; if (!l) return; this.last = null; const frames = this.frames.filter((f) => f.t >= l.at - LEAD - 0.1 && f.t <= l.at + TAIL); if (frames.length > 20 && frames[0].t < l.at - 0.6) this.clip = { ...l, frames, shots: this.shots.filter((s) => s.t >= frames[0].t && s.t <= l.at + TAIL) }; }
  ready() { this.keep(); const c = this.clip, bots = this.game.ai.bots; return !!(c && (c.k === 'me' || bots.includes(c.k)) && (c.v === 'me' || bots.includes(c.v))); }
  startFinal() {
    const g = this.game, c = this.clip, F = c.frames, name = (o) => (o === 'me' ? g.myName() : o.name); this.stop(); this.wait = 0; this.clip = null; this.body(c.id); this.me.revive(); for (const b of g.ai.bots) if (b.rig.dead && b.rig.revive) b.rig.revive();
    // the moment everyone in the picture goes down
    const downs = new Map(); for (let i = 1; i < F.length; i++) { for (const [b, q] of F[i].bots) { const p = F[i - 1].bots.get(b); if (!q.on && p && p.on && !downs.has(b)) downs.set(b, F[i].t); } if (!F[i].me.on && F[i - 1].me.on && !downs.has('me')) downs.set('me', F[i].t); }
    this.final = { ...c, downs, i: 0, t: F[0].t, time: 0, live: c.shots.slice(), end: Math.min(c.at + TAIL, F[F.length - 1].t), snap: true, yaw: 0, pitch: 0, fov: 60, hit: false }; this.on = true; g.audio.gale?.();
    const e = document.getElementById('finale'), set = (s, t) => { e.querySelector(s).textContent = t; }; set('b', name(c.k)); set('span', `${c.gun ? c.gun + ' · ' : ''}took out ${c.v === 'me' && c.k !== 'me' ? 'you' : name(c.v)}`); set('em', g.touching ? 'Tap to skip' : `${g.key('jump')} to skip`); e.className = c.k === 'me' || c.k.team === 'blue' ? 'us' : 'them'; e.onpointerdown = () => this.skip(); document.body.classList.add('finale');
  }
  stopFinal() { if (!this.final) return; this.final = null; document.body.classList.remove('finale'); document.getElementById('finale').className = 'hidden'; this.stop(); }
  // false once it is over
  updateFinal(dt) {
    const g = this.game, f = this.final, F = f.frames, to = f.at - f.t; f.time += dt; if (f.over || f.t >= f.end) return false; const slow = to > 0.55 ? 1 : to > -0.35 ? 0.24 : 0.5, d = dt * slow; f.t += d;
    while (f.i < F.length - 2 && F[f.i + 1].t < f.t) f.i++; const a = F[f.i], b = F[Math.min(F.length - 1, f.i + 1)], k = b.t > a.t ? Math.min(1, Math.max(0, (f.t - a.t) / (b.t - a.t))) : 0, L = (p, q) => p + (q - p) * k, turn = (p, q) => p + Math.atan2(Math.sin(q - p), Math.cos(q - p)) * k;
    const at = (p, q, o) => { const jump = Math.hypot(p.x - q.x, p.z - q.z) > 2; return jump ? o.set(p.x, p.y, p.z) : o.set(L(p.x, q.x), L(p.y, q.y), L(p.z, q.z)); }, pose = (rig, p, id) => { const t = f.downs.get(id); if (t !== undefined && f.t >= t) rig.die(f.t - t, -1); else rig.update(d, p.act); };
    for (const o of g.ai.bots) { const p = a.bots.get(o), q = b.bots.get(o) || p, show = !!p && (p.on || (f.downs.has(o) && f.t >= f.downs.get(o))); o.mesh.visible = show; if (o.tag) o.tag.visible = false; if (!show) continue; at(p, q, o.mesh.position); o.mesh.rotation.set(0, turn(p.yaw, q.yaw), 0); pose(o.rig, p, o); }
    const m = a.me, n = b.me; this.box.visible = m.on || f.downs.has('me'); at(m, n, this.box.position); this.box.rotation.set(0, turn(m.yaw, n.yaw), 0); if (this.box.visible) pose(this.me, m, 'me'); if (g.player.body) g.player.body.group.visible = false;
    while (f.live.length && f.live[0].t <= f.t) { const s = f.live.shift(); this.real(s.s, s.e, s.c, s.sp * Math.max(0.3, slow), s.len); }
    if (!f.hit && f.t >= f.at) { f.hit = true; if (f.head) g.audio.headshot(); g.audio.killConfirm(); }
    // behind whoever did it, turning and closing in on whoever it happened to
    const get = (fr, o) => (o === 'me' ? fr.me : fr.bots.get(o)), kp = get(a, f.k), vp = get(a, f.v), kq = get(b, f.k) || kp, vq = get(b, f.v) || vp; if (!vp) return false; const V = at(vp, vq, this._v ||= new THREE.Vector3()), gone = !kp || (!kp.on && !(f.downs.has(f.k))), P = this._a; let yaw, pitch, fov = 58;
    if (gone) { const s = f.time * 0.4 + 1; this._d.set(Math.sin(s), 0.35, Math.cos(s)).normalize(); P.set(V.x, V.y + 1.2, V.z); yaw = s; } else { yaw = turn(kp.yaw, kq.yaw); const s = Math.sin(yaw), c = Math.cos(yaw); at(kp, kq, P); P.y += kp.act.prone ? 0.75 : kp.act.crouch ? 1.35 : 1.72; this._d.set(s * 1.75 + c * 0.66, 0.2, c * 1.75 - s * 0.66); }
    const len = gone ? 4 : this._d.length(); if (!gone) this._d.divideScalar(len); const wall = g.physics.raycast(P, this._d, len + 0.2); P.addScaledVector(this._d, wall ? Math.max(0.25, wall.t - 0.2) : len);
    const dx = V.x - P.x, dy = V.y + (f.t > f.at ? 0.7 : 1.25) - P.y, dz = V.z - P.z, far = Math.hypot(dx, dz), aimYaw = Math.atan2(-dx, -dz), aimPitch = Math.atan2(dy, far), mix = gone ? 1 : Math.min(1, Math.max(0, (0.9 - to) / 0.7)); pitch = (gone ? aimPitch : (kp.act.pitch || 0) * 0.8 - 0.05); yaw += Math.atan2(Math.sin(aimYaw - yaw), Math.cos(aimYaw - yaw)) * mix; pitch += (aimPitch - pitch) * mix; if (mix > 0.05) fov = 58 + (Math.max(9, Math.min(46, (2 * Math.atan(1.9 / Math.max(1.5, far)) * 180) / Math.PI)) - 58) * mix;
    const e = f.snap ? 1 : 1 - Math.exp(-11 * dt), cam = g.camera; (this.cp_ ||= new THREE.Vector3()).lerp(P, e); cam.position.copy(this.cp_); f.yaw += Math.atan2(Math.sin(yaw - f.yaw), Math.cos(yaw - f.yaw)) * e; f.pitch += (pitch - f.pitch) * e; cam.rotation.order = 'YXZ'; cam.rotation.set(f.pitch, f.yaw, 0); f.fov += (fov - f.fov) * (f.snap ? 1 : 1 - Math.exp(-5 * dt)); cam.fov = f.fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); f.snap = false; return true;
  }
}

// One of the undead. On the host it thinks for itself; on everyone else's screen it is a copy that follows the host.
import { SITE } from './maps_zombies.js';
import * as THREE from 'three';
import { UndeadRig } from './undead.js';
import { BOARDS, HIT, ENC, healthFor } from './zm_data.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), rnd = (a, b) => a + Math.random() * (b - a), cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const KINDS = ['', 'burner', 'brute', 'boss'], PHASES = ['gone', 'rise', 'walk', 'climb', 'chase', 'dead'];
const two = (v) => { const n = cl(Math.round((v + 40) * 40), 0, 4095); return ENC[n >> 6] + ENC[n & 63]; }, back = (s, i) => ((ENC.indexOf(s[i]) << 6) + ENC.indexOf(s[i + 1])) / 40 - 40;

let shared = 0;
export class Zombie {
  constructor(z) {
    Object.assign(this, { z, game: z.game, name: 'Zombie', team: 'red', zombie: true, isPlayer: false, alive: false, prone: false, crouching: false, climbing: false, blind: 0, seeing: false, state: 'patrol', bodyScale: 1, pos: V(), vel: V(), lastKnown: V(), path: null, weapon: { name: 'Claws', gunId: '' }, kills: 0, deaths: 0, phase: 'gone', n: shared++, yaw: 0, aimPitch: 0, grounded: true, lastShotTime: -99, flash: { visible: false }, gen: 0, kind: '', win: null, t: 0, swing: -1, cold: 0, fire: 0, fling: V(), hp: 0, maxHp: 1, ghost: 0, to: V(), toYaw: 0, hitAt: -9 });
    const q = this.game.quality; this.rig = new UndeadRig({ shadows: q.shadows && !q.mobile, low: q.mobile || q.low }); this.mesh = new THREE.Group(); this.mesh.add(this.rig.group); this.mesh.visible = false; this.game.scene.add(this.mesh); this.s = { speed: 0, reach: 0, swipe: -1, hand: 1, crawl: false, climb: 0, rise: -1 };
  }
  get big() { return this.kind === 'brute' || this.kind === 'boss'; }
  eyePosition(o) { return o.set(this.pos.x, this.pos.y + 1.7 * this.bodyScale - this.rig.drop, this.pos.z); }
  chestPosition(o) { return o.set(this.pos.x, this.pos.y + Math.max(0.22, 1.38 * this.bodyScale - this.rig.drop), this.pos.z); }
  investigate() {}
  // the looks and strength that follow from the kind, the same on every screen
  look(kind, round) {
    this.kind = kind; const burner = kind === 'burner', g = this.gen; this.bodyScale = kind === 'boss' ? 1.5 : kind === 'brute' ? 1.24 : 0.95 + ((g * 7) % 11) / 100; const w = this.big ? 1.16 : 1; this.mesh.scale.set(this.bodyScale * w, this.bodyScale, this.bodyScale * w);
    const team = 1 + (this.z.crowd - 1) * 0.6; this.maxHp = healthFor(round) * (burner ? 0.55 : kind === 'brute' ? 6 : kind === 'boss' ? 24 * team + 6 : 1); this.dmg = kind === 'boss' ? 85 : kind === 'brute' ? 80 : burner ? 32 : 45;
    this.rig.reset(); this.rig.dress(g % 4, kind); this.rig.group.position.y = 0; Object.assign(this.s, { swipe: -1, climb: 0, crawl: false, rise: -1 }); Object.assign(this, { cold: 0, fire: 0, ghost: 0, swing: -1, headless: false, t: 0, crawl: false, crouching: false, slamT: 0 }); this.fling.set(0, 0, 0);
  }
  wake(spot, kind, round) {
    this.gen = (this.gen + 1) & 63; this.look(kind, round); this.hp = this.maxHp; const burner = kind === 'burner', brute = kind === 'brute';
    Object.assign(this, { alive: true, win: spot.win || null, slot: 0, cool: 0, blind: 0, far: 0, best: 1e9, hurtT: 0, inside: !spot.win, grow: rnd(2, 9), slamCool: 6, phase: spot.rise ? 'rise' : 'walk' });
    // slow walkers at first; joggers come in bit by bit, and runners only after round ten
    const r = Math.random() + (round - 1) * 0.035; this.speed = kind === 'boss' ? 2.1 : burner ? rnd(3.3, 3.9) : brute ? rnd(1.4, 1.8) : r > 1.3 ? rnd(2.9, 3.6) : r > 0.96 ? rnd(1.7, 2.3) : rnd(0.8, 1.2);
    this.pos.set(spot.x, 0, spot.z); this.vel.set(0, 0, 0); this.yaw = Math.random() * 6; this.s.rise = spot.rise ? 0 : -1; this.mesh.visible = true;
  }
  // a hit from this player's own gun, knife or blast; `attacker` is a bot teammate
  takeDamage(amount, headshot, def, from, attacker = null) {
    if (!this.alive) return false; const z = this.z, blast = z.blasting;
    if (attacker) amount *= Math.max(1, this.maxHp / (this.big ? 900 : 230)); else { if (z.timers.touch > 0 && !this.big) amount = this.hp + 1; if (headshot && z.has('eye')) amount *= 1.4; if (blast) amount *= (2 + z.round * 0.22) * (z.has('coat') ? 2 : 1); }
    this.hitAt = this.game.time; this.rig.flinch(this.big ? 0.25 : 1); this.hurtT = 0.16; if (!z.lead) z.link.hit(this, amount, headshot, blast);
    if (this.hp - amount > 0 && !attacker) z.earn(HIT); return this.harm(amount, headshot, from, blast, attacker);
  }
  harm(amount, headshot, from, blast) {
    const z = this.z; this.hp -= amount;
    if (this.hp <= 0) { if (z.lead) this.die(headshot, from); else this.drop(headshot, from); return true; }
    if (z.lead && blast && !this.crawl && this.kind === '' && this.phase === 'chase') { this.crawl = this.crouching = true; this.speed = rnd(0.9, 1.4); }
    if (Math.random() < 0.3) z.voice(this, 'pain'); return false;
  }
  fallen(headshot, from) {
    const z = this.z; this.alive = false; this.phase = 'dead'; this.t = 0; if (headshot && !this.big && !this.headless) { this.headless = true; this.rig.pop(); z.game.effects.blood(this.eyePosition(V()), V(0, 1, 0)); z.game.effects.blood(this.eyePosition(V()), V(0.6, 0.6, 0.2)); }
    const a = from ? Math.atan2(from.x - this.pos.x, from.z - this.pos.z) : 0; this.dir = this.crawl ? 1 : Math.cos(a - this.yaw - Math.PI) > 0 ? (Math.random() < 0.75 ? -1 : 1) : 1; if (z.gust && from) { const d = flat(this.pos, from) || 1; this.fling.set((this.pos.x - from.x) / d * rnd(9, 14), rnd(3.5, 6), (this.pos.z - from.z) / d * rnd(9, 14)); }
    z.voice(this, 'die'); if (this.kind === 'burner') z.burst(this.pos); if (this.kind === 'boss') z.bossDown(this);
  }
  die(headshot, from) { if (this.win) this.leave(); this.fallen(headshot, from); this.z.fell(this); }
  // a copy goes down at once when your own shot should have done it; the host has the last word
  drop(headshot, from) { this.ghost = 1.4; this.fallen(headshot, from); }
  leave() { const w = this.win; if (!w) return; if (w.climber === this) w.climber = null; const i = w.queue.indexOf(this); if (i >= 0) w.queue.splice(i, 1); this.win = null; }
  face(x, z, dt, k = 7) { const want = Math.atan2(-(x - this.pos.x), -(z - this.pos.z)); let d = want - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += cl(d, -k * dt, k * dt); }
  go(x, z, dt, slow = 1) {
    const dx = x - this.pos.x, dz = z - this.pos.z, d = Math.hypot(dx, dz) || 1, sp = this.speed * slow * (this.cold > 0 ? (this.big ? 0.6 : 0.14) : 1) * (this.blind > 0 ? 0.15 : 1) * (this.hurtT > 0 && !this.big ? 0.45 : 1), k = 1 - Math.exp(-7 * dt), m = Math.min(sp, d / Math.max(dt, 0.001));
    this.vel.x += ((dx / d) * m - this.vel.x) * k; this.vel.z += ((dz / d) * m - this.vel.z) * k; this.face(x, z, dt);
  }
  slide(dt) { const p = this.game.physics; this.vel.y = Math.max(-12, this.vel.y - 20 * dt); const r = p.moveCharacter(this.pos, this.vel, dt, 0.32, this.crawl ? 0.8 : 1.7, 0.5, this.grounded); this.grounded = r.grounded; if (r.grounded) this.vel.y = 0; }
  corpse(dt) {
    if (this.fling.lengthSq() > 0.01) { this.pos.addScaledVector(this.fling, dt); this.fling.y -= 16 * dt; const lim = this.z.inRoom(this.pos); if (lim) { this.pos.x = lim[0]; this.pos.z = lim[1]; this.fling.x = this.fling.z = 0; } if (this.pos.y <= 0) { this.pos.y = 0; this.fling.multiplyScalar(0); } }
    this.rig.die(this.t, this.dir || 1); this.mesh.position.set(this.pos.x, this.pos.y - Math.max(0, this.t - 3) * 0.45, this.pos.z); this.mesh.rotation.y = this.yaw; if (this.t > 4.2) { this.mesh.visible = false; if (this.z.lead) this.phase = 'gone'; }
  }
  dirt(dt) { if (this.t < 1.5 && Math.random() < dt * 22) this.game.effects.impact(V(this.pos.x + rnd(-0.4, 0.4), 0.05, this.pos.z + rnd(-0.4, 0.4)), V(0, 1, 0), 'dirt'); }
  overWindow(w, k) { const a = 0.75 - 1.65 * k; this.pos.set(w.x + w.nx * a, Math.sin(k * Math.PI) * 0.62, w.z + w.nz * a); this.yaw = w.face; this.s.climb = Math.sin(k * Math.PI); }
  // ice and flames, for everyone to see
  glaze(dt) { const want = this.cold > 0 ? 'ice' : this.fire > 0 ? 'fire' : ''; if (want !== this.glazed) { this.glazed = want; this.rig.glaze(want); } if (this.fire > 0 && this.mesh.visible && Math.random() < dt * 16) { const p = this.pos; this.game.effects.sparks.emit(p.x + rnd(-0.25, 0.25), p.y + rnd(0.4, 1.7), p.z + rnd(-0.25, 0.25), 0, rnd(1, 2.4), 0, 0.5, 0.13, 1, 0.45, 0.1, 1, -1.5, 1); } }

  update(dt) {
    const z = this.z, g = this.game, s = this.s; if (!z.lead) { this.copy(dt); return; } if (this.phase === 'gone') return; this.t += dt; this.hurtT -= dt; if (this.blind > 0) this.blind -= dt; if (this.cool > 0) this.cool -= dt; if (this.cold > 0) this.cold -= dt; this.glaze(dt);
    if (this.phase === 'dead') { this.corpse(dt); return; }
    if (this.fire > 0) { this.fire -= dt; if (this.big) this.hp -= this.maxHp * 0.012 * dt; else this.hp -= this.maxHp * 0.3 * dt; if (this.hp <= 0) { const o = this.lit; this.die(false, null); z.credit(o, this); return; } }
    if ((this.grow -= dt) <= 0) { this.grow = rnd(3, 9); z.voice(this, this.speed > 2.8 ? 'scream' : 'groan'); }
    s.climb = 0; s.rise = -1; let reach = 0, move = true;
    if (this.phase === 'rise') { s.rise = cl(this.t / 1.9); move = false; this.dirt(dt); if (this.t > 1.9) this.phase = this.win ? 'walk' : 'chase'; this.vel.set(0, 0, 0); }
    else if (this.phase === 'walk') this.toWindow(dt);
    else if (this.phase === 'climb') { move = false; const w = this.win, k = cl(this.t / (this.speed > 2.8 ? 1.0 : 1.5)); this.overWindow(w, k); if (k >= 1) { this.pos.y = 0; this.leave(); this.phase = 'chase'; this.inside = true; this.vel.set(0, 0, 0); this.best = 1e9; } }
    else reach = this.chase(dt);
    if (this.kind === 'boss' && this.phase === 'chase') this.rage(dt);
    if (this.swing >= 0) {
      this.swing += dt / (this.big ? 1.15 : 0.82) * (this.cold > 0 ? 0.35 : 1); reach = 1;
      if (!this.struck && this.swing > 0.48) { this.struck = true; const v = this.victim, far = this.kind === 'boss' ? 2.5 : this.big ? 2.0 : 1.65; if (v && v.alive && !v.down && flat(v.pos, this.pos) < far && Math.abs(v.pos.y - this.pos.y) < 1.7 && this.blind <= 0) z.claw(this, v); else g.audio.whoosh(0.4, this.pos); }
      if (this.swing >= 1) { this.swing = -1; this.cool = 0.35; }
    }
    s.swipe = this.swing >= 0 ? Math.min(1, this.swing) : -1; if (move) this.slide(dt); this.show(dt, reach);
  }
  show(dt, reach) { const s = this.s; s.speed = Math.hypot(this.vel.x, this.vel.z) / this.bodyScale; s.reach = reach; s.crawl = this.crawl; this.rig.update(dt, s); this.mesh.position.copy(this.pos); this.mesh.rotation.y = this.yaw; this.rig.detail(this.game.camera); }
  hit(v) { this.swing = 0; this.struck = false; this.victim = v; this.s.hand = Math.random() < 0.5 ? -1 : 1; this.z.voice(this, 'attack'); }
  // the Warden: stamps the ground now and then, and speeds up once badly hurt
  rage(dt) {
    const z = this.z; this.speed = this.hp < this.maxHp * 0.4 ? 3.1 : 2.3; this.slamCool -= dt;
    if (this.slamT > 0) { this.slamT -= dt; this.vel.x *= 0.7; this.vel.z *= 0.7; if (this.slamT <= 0) z.tell('slam', { x: this.pos.x, z: this.pos.z }); return; }
    if (this.slamCool <= 0 && z.live().some((p) => flat(p.pos, this.pos) < 6)) { this.slamCool = this.hp < this.maxHp * 0.4 ? 5 : 8; this.slamT = 1.0; this.swing = 0; this.struck = true; z.tell('wind', { x: this.pos.x, z: this.pos.z }); }
  }
  toWindow(dt) {
    const w = this.win, z = this.z; if (!w.queue.includes(this)) w.queue.push(this);
    if (w.yard && z.open.has('yard') && z.live().some((p) => p.pos.z < SITE.yardZ)) { this.leave(); this.phase = 'chase'; return; }
    const i = w.queue.indexOf(this), side = [0, -0.62, 0.62][i % 3], far = 0.78 + ((i / 3) | 0) * 0.85, tx = w.x + w.nx * far + (w.nx ? 0 : side), tz = w.z + w.nz * far + (w.nz ? 0 : side), d = Math.hypot(tx - this.pos.x, tz - this.pos.z);
    if (d > 0.4) { this.go(tx, tz, dt); if (d < 1.6 && this.t > 25) this.pos.set(tx, 0, tz); }
    else { this.vel.x *= 0.8; this.vel.z *= 0.8; this.face(w.x, w.z, dt); }
    if (i < 3 && d < 0.75 && this.cold <= 0) {
      if (w.boards > 0) { const p = z.live().find((q) => flat(q.pos, this.pos) < 1.75); if (this.swing < 0 && this.cool <= 0 && p) this.hit(p); else if (this.swing < 0 && w.pull <= 0) { w.pull = Math.max(0.45, 1.5 - z.round * 0.05); this.hit(null); this.struck = true; z.tear(w); } }
      else if (!w.climber && this.swing < 0) { w.climber = this; this.phase = 'climb'; this.t = 0; }
    }
  }
  chase(dt) {
    const z = this.z, n = z.flow, lure = z.lures.find((l) => l.t > 0); let tgt = null, bd = 1e9; if (lure && !this.big) { tgt = lure; bd = flat(lure.pos, this.pos); if (bd < 1.5) { this.vel.x *= 0.8; this.vel.z *= 0.8; this.face(lure.pos.x, lure.pos.z, dt); return 1; } } else for (const p of z.live()) { const d = flat(p.pos, this.pos) + Math.abs(p.pos.y - this.pos.y); if (d < bd) { bd = d; tgt = p; } }
    if (!tgt) { this.vel.x *= 0.9; this.vel.z *= 0.9; return 0; }
    const range = this.kind === 'boss' ? 2.1 : this.big ? 1.75 : 1.35, body = tgt !== lure;
    if (body && bd < range && this.blind <= 0) { this.vel.x *= 0.75; this.vel.z *= 0.75; this.face(tgt.pos.x, tgt.pos.z, dt, 9); if (this.swing < 0 && this.cool <= 0) this.hit(tgt); this.far = 0; return 1; }
    const nav = this.game.ai.nav, k = nav.nearest(this.pos.x, this.pos.z, this.pos.y), slow = this.swing >= 0 ? 0.45 : 1;
    if (bd < 3.2 && (n.dist[k] < 5.5)) this.go(tgt.pos.x, tgt.pos.z, dt, slow);
    else if (k >= 0 && n.next[k] >= 0) { let q = n.next[k]; if (n.next[q] >= 0) { const e = nav.pos(n.next[q], z._a); if (nav.segmentWalkable(this.pos.x, this.pos.z, this.pos.y, e.x, e.z)) q = n.next[q]; } const e = nav.pos(q, z._a), j = (this.n % 5 - 2) * 0.12; this.go(e.x + j, e.z - j, dt, slow); }
    else this.go(tgt.pos.x, tgt.pos.z, dt, slow);
    // someone who gets nowhere for a while is sent round again
    const left = k >= 0 && n.dist[k] < 1e8 ? n.dist[k] : 99; if (left < this.best - 0.8 || left < 4 || this.cold > 0) { this.best = left; this.far = 0; } else this.far += dt; if (left > this.best + 5) this.best = left;
    if (this.far > (left > 98 ? 4 : 11)) z.recycle(this);
    return bd < 9 ? 1 : 0.55;
  }

  // ------------------------------------------------------------ sharing with other players
  // nine letters: which one, kind and phase, flags, place (2 + 2), heading, health
  pack() { if (this.phase === 'gone') return '.'; const f = (this.crawl ? 1 : 0) | (this.swing >= 0 ? 2 : 0) | (this.headless ? 4 : 0) | (this.cold > 0 ? 8 : 0) | (this.fire > 0 ? 16 : 0) | (this.s.hand > 0 ? 32 : 0), y = ((this.yaw / (Math.PI * 2)) % 1 + 1) % 1; return ENC[this.gen] + ENC[KINDS.indexOf(this.kind) * 8 + PHASES.indexOf(this.phase)] + ENC[f] + two(this.pos.x) + two(this.pos.z) + ENC[Math.round(y * 63) & 63] + ENC[cl(Math.ceil((this.hp / this.maxHp) * 63), 0, 63)]; }
  // reads one copy out of the host's message and returns where the next one starts
  unpack(s, i, first) {
    if (s[i] === '.' || s[i] === undefined) { if (this.phase !== 'gone' && !(this.phase === 'dead' && this.t < 4.2)) { this.phase = 'gone'; this.alive = false; this.mesh.visible = false; } return i + 1; }
    const E = (k) => ENC.indexOf(s[i + k]), gen = E(0), kp = E(1), f = E(2), ph = PHASES[kp & 7], kind = KINDS[kp >> 3] || '', x = back(s, i + 3), z = back(s, i + 5), hp = E(8) / 63;
    if (gen !== this.gen || kind !== this.kind || this.phase === 'gone') { if (ph === 'dead' && this.phase === 'gone') return i + 9; this.gen = gen; this.look(kind, this.z.round); this.phase = ph; this.alive = ph !== 'dead'; this.hp = hp * this.maxHp; this.pos.set(x, 0, z); this.vel.set(0, 0, 0); this.mesh.visible = true; this.yaw = this.toYaw = E(7) / 63 * Math.PI * 2; if (first) this.t = 9; }
    this.to.set(x, 0, z); this.toYaw = E(7) / 63 * Math.PI * 2; this.crawl = this.crouching = !!(f & 1); this.cold = f & 8 ? 1 : 0; this.fire = f & 16 ? 1 : 0; this.s.hand = f & 32 ? 1 : -1; if ((f & 2) && this.swing < 0 && !this.swung) { this.swing = 0; this.z.voice(this, 'attack'); } this.swung = !!(f & 2);
    if (ph === 'dead') { if (this.phase !== 'dead') { this.hp = 0; this.fallen(!!(f & 4), null); } this.ghost = 0; } else if (this.phase === 'dead') { if (this.ghost <= 0) { this.look(kind, this.z.round); this.alive = true; this.phase = ph; this.hp = hp * this.maxHp; this.mesh.visible = true; } }
    else { if (ph !== this.phase) { this.phase = ph; this.t = 0; } if (this.game.time - this.hitAt > 0.5) this.hp = hp * this.maxHp; else this.hp = Math.min(this.hp, hp * this.maxHp); }
    return i + 9;
  }
  copy(dt) {
    if (this.phase === 'gone') return; this.t += dt; this.ghost -= dt; this.glaze(dt); const s = this.s, k = 1 - Math.exp(-11 * dt); if (this.phase === 'dead') { this.corpse(dt); return; }
    if ((this.grow = (this.grow || rnd(2, 8)) - dt) <= 0) { this.grow = rnd(3, 9); this.z.voice(this, 'groan'); }
    s.climb = 0; s.rise = -1; const ox = this.pos.x, oz = this.pos.z, far = flat(this.to, this.pos); if (this.phase === 'rise') { s.rise = cl(this.t / 1.9); this.dirt(dt); this.pos.copy(this.to); }
    else if (this.phase === 'climb') { let w = null, bd = 9; for (const q of this.z.windows) { const d = Math.hypot(q.x - this.to.x, q.z - this.to.z); if (d < bd) { bd = d; w = q; } } if (w) this.overWindow(w, cl(this.t / 1.35)); }
    else { if (far > 3.5) this.pos.copy(this.to); else { this.pos.x += (this.to.x - this.pos.x) * k; this.pos.z += (this.to.z - this.pos.z) * k; } this.pos.y = 0; let d = this.toYaw - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * k; }
    const q = 1 - Math.exp(-8 * dt), vx = (this.pos.x - ox) / Math.max(dt, 1e-3), vz = (this.pos.z - oz) / Math.max(dt, 1e-3); if (far <= 3.5) { this.vel.x += (vx - this.vel.x) * q; this.vel.z += (vz - this.vel.z) * q; }
    if (this.swing >= 0) { this.swing += dt / (this.big ? 1.15 : 0.82); if (this.swing >= 1) this.swing = -1; } s.swipe = this.swing; const near = this.z.live().some((p) => flat(p.pos, this.pos) < 9); this.show(dt, this.phase === 'chase' ? (near ? 1 : 0.55) : 0);
  }
  // this screen has just become the host: carry on from what the copy knew
  adopt() { if (this.phase === 'gone') return; if (this.phase === 'dead') return; Object.assign(this, { cool: 0.3, blind: 0, far: 0, best: 1e9, hurtT: 0, inside: this.phase === 'chase', slamCool: 5, slamT: 0, speed: this.kind === 'boss' ? 2.1 : this.kind === 'burner' ? 3.6 : this.kind === 'brute' ? 1.6 : cl(Math.hypot(this.vel.x, this.vel.z) || 1, 0.8, 3.6) }); if (this.phase === 'walk' || this.phase === 'climb') { let w = null, bd = 1e9; for (const q of this.z.windows) { const d = Math.hypot(q.x - this.pos.x, q.z - this.pos.z); if (d < bd) { bd = d; w = q; } } this.win = w; if (this.phase === 'climb') { if (w.climber) this.phase = 'walk'; else w.climber = this; } } if (this.phase === 'rise' && !this.win) this.inside = true; }
}
export const PACKED = 9, FULL = BOARDS;

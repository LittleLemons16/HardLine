// Infection: one of you turns, and everybody the infected catch turns too. Whoever is still human when the time is up wins.
// Side 0 is human, side 1 infected. `side` sits on every soldier, `me` says which one you are; your own side is always blue.
import * as THREE from 'three';
import { Objective } from './objectives.js';
import { UndeadRig, warmUndead } from './undead.js';
import { Claws } from './claws.js';
import { HOW } from './bots_net.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), rnd = (a, b) => a + Math.random() * (b - a), cl = (v, a, b) => Math.max(a, Math.min(b, v));
const WAIT = 12, HP = 100, HP0 = 210, REACH = 1.9, BITE = 52, MINE = 100, HOLD = 26, FOE = '#ff5a4a', US = '#5ab8ff';

export class Infection extends Objective {
  constructor(game, group) {
    super(game, group); const g = game;
    Object.assign(this, { noKillScore: true, ownEnd: true, noVehicles: true, flip: true, me: false, first: false, phase: 0, clock: WAIT, len: g.limit * 60, zero: [], lastSaid: 99, aliveT: 0, cool: 0, hitT: 0, tick: 0, spots: [], spotT: 0, over: false, won: undefined });
    g.matchTime = this.clock + 1; warmUndead(g.quality.mobile || g.quality.low); this.veil = document.getElementById('feral'); for (const b of g.ai.bots) { b.side = b.side || 0; b.zero = false; } this.count();
  }
  // how many bots there should be on each side; asked before the mode is even there
  static squads(link) {
    const c = link.cfg, o = link.game.modes.obj, n = [0, 0]; for (const b of link.list.values()) n[b.side ? 1 : 0]++; let people = 0; for (const p of link.net.roster()) if (p.isMe || p.presence.im || link.age < 30) people++;
    const more = (c.bots > 0 ? c.bots : Math.max(0, c.fill * 2 - people)) - n[0] - n[1], late = o && o.phase ? 1 : 0; if (more > 0) n[late] += more; else if (more < 0) { const k = Math.min(n[1], -more); n[1] -= k; n[0] -= -more - k; } return n;
  }

  // ---------------- who is what
  here(o) { return o.isPlayer || !o.peerId || !!o.netId || !!(o.net && o.net.im); }
  sick(o) { return o.isPlayer ? this.me : !!o.side; }
  get left() { return this.people.filter((o) => this.here(o) && !this.sick(o)); }
  get horde() { return this.people.filter((o) => this.here(o) && this.sick(o)); }
  id(o) { const g = this.game; return o.isPlayer ? (g.online ? g.net.myId : 'me') : o.netId || o.peerId || o.name; }
  scary(o) { return o.isPlayer ? this.me : !!o.beast; }
  count() {
    const g = this.game, h = this.left.length, z = this.horde.length; g.teamScore = this.me ? z : h; g.enemyScore = this.me ? h : z; g.limit = Math.max(1, h + z); g.hud.setScore(g.teamScore, g.enemyScore, g.limit);
    if (this.phase === 1 && h !== this.lastSaid) { if (h <= 3 && h > 0 && h < this.lastSaid) this.few(h); this.lastSaid = h; } return h;
  }
  few(n) {
    const g = this.game, last = n === 1 && this.left[0]; if (last) g.hud.notify(last.isPlayer ? 'YOU ARE THE LAST ONE' : `${last.name.toUpperCase()} IS THE LAST ONE`, last.isPlayer ? 'Your shots hit harder. Stay alive!' : this.me ? 'Hunt them down' : '', 3, last.isPlayer ? 'streak' : ''); else g.hud.notify(`${n} LEFT`, this.me ? 'Find them' : 'Stay together', 2, this.me ? 'streak' : 'bad');
    if (last && last.isPlayer) { this.reward('Last One Standing', 300); this.wasLast = true; }
  }
  // teams and bodies follow from who is infected
  sides() {
    const g = this.game, my = this.me ? 1 : 0;
    for (const b of g.ai.bots) {
      if (b.peerId && !b.netId && b.net) b.side = b.net.t | 0; const team = (b.side | 0) === my ? 'blue' : 'red'; if (b.team !== team) g.ai.setTeam(b, team);
      if (b.side && b.alive && !b.beast) this.grow(b); else if (!b.side && b.beast) this.shed(b);
    }
  }
  grow(b) {
    const g = this.game, q = g.quality, r = b.beast = new UndeadRig({ shadows: q.shadows, low: q.mobile || q.low }); let h = 7; for (const c of b.name) h = (h * 31 + c.charCodeAt(0)) >>> 0; b.look = { speed: 0, reach: 0, swipe: -1, hand: 1, crawl: false, climb: 0, rise: -1 }; r.dress(h % 4, b.zero ? 'brute' : '');
    b.swipeT = b.bite = b.hitT = 0; b.crouching = b.prone = false; b.rig.group.visible = false; b.flash.visible = false; b.mesh.add(r.group); b.path = null; b.boarding = null; if (this.phase) { g.audio.undead(b.pos, 'scream', rnd(0.9, 1.15)); g.effects.blood(b.chestPosition(V()), V(0, 1, 0)); g.effects.blood(b.chestPosition(V()), V(0.5, 0.6, -0.4)); }
  }
  shed(b) { b.mesh.remove(b.beast.group); b.beast.dispose(); b.beast = null; b.rig.group.visible = true; }
  spawned(b) { if (b.side) b.hp = b.zero ? HP0 : HP; }

  // ---------------- turning
  choose() {
    const all = this.people.filter((o) => this.here(o)), n = all.length > 11 ? 2 : 1, out = []; while (out.length < n && all.length) out.push(...all.splice((Math.random() * all.length) | 0, 1)); return out.map((o) => this.id(o));
  }
  begin(ids) {
    const g = this.game; this.phase = 1; this.clock = this.len; this.zero = ids; this.lastSaid = 99; let who = '';
    for (const id of ids) { const o = this.people.find((q) => this.id(q) === id); if (!o) continue; who = o.isPlayer ? '' : o.name; if (o.isPlayer) this.turnMe(true); else { o.zero = true; if (!o.remote) this.turn(o); } }
    this.sides(); if (!this.me) g.hud.notify(ids.length > 1 ? 'TWO OF YOU HAVE TURNED' : `${(who || 'SOMEBODY').toUpperCase()} HAS TURNED`, 'Do not let them touch you', 3, 'bad'); g.audio.sting?.('burner'); this.count();
  }
  turn(b) { b.side = 1; this.sides(); if (b.alive) { this.spawned(b); b.path = null; b.reloadT = 0; b.setState('patrol'); } }
  turnMe(first, late) {
    const g = this.game, p = g.player; if (this.me) return; this.me = true; this.first = first; if (g.online) g.net.setPresence(p.alive ? { t: 1 } : { t: 1, a: 0 });
    g.weapons.cancelReload(); g.weapons.hidden = true; g.uavTime = 0; g.streak = 0; g.uavEarned = g.mortarEarned = true; g.mortarReady = false; this.claws ||= new Claws(g.weapons.root, g.quality.mobile || g.quality.low); this.claws.up = 0; document.body.classList.add('feral'); this.sides(); this.jobs.clear(); g.audio.undead(p.pos, 'scream', 1);
    if (p.alive) { p.health = 100; g.hud.notify(first ? 'YOU ARE THE FIRST ONE' : 'YOU ARE INFECTED', late ? 'You joined late. Catch the ones who are left' : 'Catch the others before the time runs out', 3.4, 'streak'); }
  }
  // somebody died: a human who falls gets up again as one of them
  onBotFall(b) { if (this.phase === 1 && !b.remote && b.side) b.respawnAt += 1.5; else if (this.phase === 1 && !b.remote) { b.side = 1; this.sides(); this.count(); } }
  onPlayerFall() {
    const g = this.game; this.how = this.me ? 'Killed by' : 'Caught by'; if (this.phase === 1 && !this.me) { this.turnMe(false); this.count(); g.hud.notify('YOU ARE ONE OF THEM NOW', 'Catch the ones who are left', 3, 'bad'); }
  }
  respawned() { this.cool = 0.5; if (this.me && this.claws) this.claws.up = 0; }

  // ---------------- each frame
  update(dt) {
    const g = this.game, p = g.player, lead = g.modes.leads, was = this.clock; if (!this.over) this.clock = Math.max(0, this.clock - dt); g.matchTime = this.clock + 1;
    if (lead && !this.over) {
      if (!this.phase) { if (this.clock <= 0 && this.people.length > 1) this.begin(this.choose()); }
      else if (!this.left.length) this.end(3); else if (this.clock <= 0) this.end(2); else if (!this.horde.length) this.begin(this.choose()); // the last infected player left
    }
    if (!this.phase && Math.ceil(was) !== Math.ceil(this.clock) && this.clock < 5 && this.clock > 0) g.audio.tick(); this.sides(); if ((this.tick -= dt) <= 0) { this.tick = 0.4; this.count(); this.plan(); }
    this.prompt = !this.phase ? `SOMEBODY TURNS IN ${Math.ceil(this.clock)}` : ''; this.veil.classList.toggle('on', this.me && p.alive);
    if (this.me) { this.maul(dt); this.claws.update(dt, p); if (this.phase === 1 && p.alive && (this.moanT = (this.moanT ?? 5) - dt) <= 0) { this.moanT = rnd(6, 11); g.audio.undead(p.pos, 'groan', 0.95); } if (!p.alive && g.respawnTimer > 3) g.respawnTimer = 3; }
    else if (this.phase === 1 && p.alive && !this.over && (this.aliveT += dt) >= 15) { this.aliveT = 0; this.reward('Still Human', 60); }
  }
  end(phase) {
    const g = this.game; if (this.over) return; this.over = true; this.phase = phase; const humans = phase === 2; this.won = humans ? !this.me : this.me && !this.wasLast; this.count(); g.decided = true; g.endTimer = 2.6;
    if (humans && !this.me) this.reward('Survivor', 600); g.hud.notify(humans ? (this.me ? 'THEY GOT AWAY' : 'YOU MADE IT') : 'NOBODY IS LEFT', humans ? `${this.left.length} still human` : 'Everyone is infected', 3, this.won ? 'streak' : 'bad');
  }
  verdict() { return this.phase === 2 ? (this.me ? 'Somebody was still human at the end' : 'You were still human when the time ran out') : this.won ? 'Your horde caught everybody' : 'You were the last one, but they got you'; }

  // ---------------- playing as one of them
  input(dt, c) {
    if (!this.me) return; const p = this.game.player; this.cool = Math.max(0, this.cool - dt);
    if ((c.fire || c.firePressed || c.knifePressed) && this.cool <= 0 && p.alive && !p.climb && !this.over) this.swing();
    c.fire = c.firePressed = c.ads = c.fragPressed = c.tacPressed = c.fragHeld = c.tacHeld = c.knifePressed = c.reloadPressed = c.swapPressed = c.inspectPressed = c.killstreakPressed = false; c.weaponSelect = -1; this.game.controls.touchAds = false;
  }
  swing() {
    const g = this.game, p = g.player, t = g.gear.pick(4.8, 0.8); this.cool = 0.62; this.hitT = 0.15; this.claws.swing(); g.audio.whoosh(); if (g.online) g.net.onShot(); if (Math.random() < 0.35) g.audio.undead(p.pos, 'attack', 1);
    if (t && t.dist > 1.3) { const k = Math.min(12, (t.dist - 1) / 0.13) / t.dist; p.vel.x = (t.bot.pos.x - p.pos.x) * k; p.vel.z = (t.bot.pos.z - p.pos.z) * k; }
  }
  maul(dt) { if (this.hitT > 0 && (this.hitT -= dt) <= 0 && this.game.player.alive) { const g = this.game; g.hitTag = 'claw'; g.gear.stab({ range: 2.7, cone: 0.5, dmg: MINE, name: HOW.claw }); g.hitTag = ''; } }
  hurt(amount) { return this.me ? amount * (this.first ? 0.42 : 0.72) : amount; }
  tune(d) { if (this.wasLast) d.damage *= 1.35; return d; }
  get mobility() { return this.me ? (this.first ? 1.14 : 1.1) : 0; }

  // ---------------- bots
  // humans hold a place in small groups and move on before they are swamped
  plan() {
    const g = this.game, nav = g.ai.nav, b = g.map.bounds; this.jobs.clear(); if (this.phase !== 1) return; const men = this.left.filter((o) => !o.isPlayer && !o.remote && o.alive); if (!men.length) return;
    if ((this.spotT -= 0.4) <= 0 || !this.spots.length) {
      this.spotT = HOLD + Math.random() * 14; this.spots = []; const bad = this.horde.filter((o) => o.alive), p = V();
      for (let n = Math.max(1, Math.ceil(men.length / 3)); n > 0; n--) { let best = null, bs = -1e9; for (let i = 0; i < 24; i++) { nav.pos(nav.validList[(Math.random() * nav.validList.length) | 0], p); if (Math.abs(p.x) > b.maxX * 0.85 || Math.abs(p.z) > b.maxZ * 0.85 || (g.map.lake && g.map.lake.reach(p.x, p.z) > -2)) continue; let s = Math.min(40, ...bad.map((o) => flat(o.pos, p))) + p.y * 5 + Math.random() * 8; for (const q of this.spots) s -= Math.max(0, 20 - flat(q, p)); if (s > bs) { bs = s; best = p.clone(); } } if (best) this.spots.push(best); }
    }
    const pl = g.player, buddy = !this.me && pl.alive && this.left.length <= 4; for (const m of men) { if (!buddy && !this.spots.length) break; const at = buddy ? pl.pos : this.near(this.spots.map((pos) => ({ pos })), m.pos).pos, d = flat(at, m.pos); this.jobs.set(m, { pos: buddy ? at.clone() : at, r: 5, urgent: d > 14 && !m.seeing, hunt: d > 7, stop: 4 }); }
  }
  // an infected bot: run at the closest human and claw
  drive(b, dt) {
    const g = this.game, ai = g.ai, v = b._v2.set(0, 0, 0); b.repathTimer -= dt; if (b.blind > 0) b.blind -= dt; b.bite = Math.max(0, b.bite - dt); if (b.climb) { b.updateClimb(dt); b.animate(dt, 0); return; }
    if (g.time - b.lastDamaged > 5 && b.hp < HP) b.hp = Math.min(HP, b.hp + 25 * dt);
    if ((b.pickT = (b.pickT || 0) - dt) <= 0 || !b.target || !b.target.alive || this.sick(b.target)) {
      b.pickT = rnd(0.5, 0.9); let best = null, bs = 1e9; for (const t of this.people) { if (!t.alive || this.sick(t) || !this.here(t) || t.spawnProtect > 0) continue; let s = flat(t.pos, b.pos) + Math.abs(t.pos.y - b.pos.y) * 3 - (t === b.target ? 6 : 0); for (const o of ai.bots) if (o !== b && o.beast && o.target === t) s += 5; if (s < bs) { bs = s; best = t; } } b.target = best;
    }
    if ((b.growlT = (b.growlT ?? rnd(1, 5)) - dt) <= 0) { b.growlT = rnd(2.5, 5); if (Math.random() < 0.6) g.audio.undead(b.pos, 'groan', rnd(0.85, 1.15)); ai.notifyNoise(b.pos, 24, b.team); }
    const t = b.target; let speed = 0, face = null, d = 99;
    if (t && this.phase < 2) {
      const dx = t.pos.x - b.pos.x, dz = t.pos.z - b.pos.z, dy = Math.abs(t.pos.y - b.pos.y); d = Math.hypot(dx, dz); speed = (b.zero ? 6.3 : 5.5) + (d < 6 ? 0.6 : 0);
      if ((b.lineT = (b.lineT || 0) - dt) <= 0) { b.lineT = 0.2; b.line = d < 8 && dy < 1.2 && ai.nav.segmentWalkable(b.pos.x, b.pos.z, b.pos.y, t.pos.x, t.pos.z); }
      if (b.line) { v.set(dx, 0, dz); face = Math.atan2(-dx, -dz); b.path = null; } else { if (!b.path || b.repathTimer <= 0) { b.setPathTo(t.pos); b.repathTimer = cl(d / 14, 0.45, 2); } if (b.followPath(v) && d > 2) b.path = null; if (b.climb) return; }
      if (d < 1.0 && dy < 1.2) speed = 0;
      if (d < REACH && dy < 1.7 && b.bite <= 0) { b.bite = 1.2; b.swipeT = 0.5; b.look.hand = -b.look.hand; b.hitT = 0.2; b.prey = t; b.sc = ((b.sc || 0) + 1) % 1000; g.audio.undead(b.pos, 'attack', rnd(0.9, 1.1)); }
    } else { speed = 2; if (!b.path || b.pathIdx >= b.path.length) { const k = ai.openGround(b); if (k >= 0) b.setPathTo(ai.nav.pos(k, b._target)); } if (b.followPath(v)) b.path = null; if (b.climb) return; }
    if (b.hitT > 0 && (b.hitT -= dt) <= 0) this.claw(b); if (b.blind > 0) speed *= 0.3;
    // the same way of moving every soldier has
    speed *= g.wild.speed; const n = Math.hypot(v.x, v.z), k = 1 - Math.exp(-9 * dt); b.vel.x += ((n > 0.001 ? (v.x / n) * speed : 0) - b.vel.x) * k; b.vel.z += ((n > 0.001 ? (v.z / n) * speed : 0) - b.vel.z) * k; b.grounded = g.physics.moveCharacter(b.pos, b.vel, dt, 0.35, 1.78, 0.45, b.grounded).grounded; ai.separate(b);
    b.stuckTimer += dt; if (b.stuckTimer > 1.2) { if (b.pos.distanceTo(b.stuckRef) < 0.4 && speed > 0) { b.path = null; b.repathTimer = 0; b.line = false; b.lineT = 1.5; } b.stuckTimer = 0; b.stuckRef.copy(b.pos); }
    const hs = Math.hypot(b.vel.x, b.vel.z); if (face === null && hs > 0.4) face = Math.atan2(-b.vel.x, -b.vel.z); if (face !== null) { const q = Math.atan2(Math.sin(face - b.yaw), Math.cos(face - b.yaw)); b.yaw += cl(q, -8 * dt, 8 * dt); }
    if (hs > 2.5 && b.grounded && (b.footTimer -= dt * hs) <= 0) { b.footTimer = 2.4; g.audio.footstep(b.pos, 0.9); } b.look.reach = d < 7 ? 1 : 0.25; b.animate(dt, hs);
  }
  claw(b) {
    const g = this.game, t = b.prey; if (!t || !t.alive || !b.alive || this.sick(t) || flat(t.pos, b.pos) > REACH + 0.5 || Math.abs(t.pos.y - b.pos.y) > 1.9) return; g.audio.claw(t.pos); const at = t.chestPosition ? t.chestPosition(V()) : V(t.pos.x, t.pos.y + 1.3, t.pos.z); g.effects.blood(at, V(t.pos.x - b.pos.x, 0.3, t.pos.z - b.pos.z).normalize());
    if (t.isPlayer) { if (b.netId) g.net.lastAttacker = { id: b.netId, name: b.name, w: 'claw', hs: false, at: g.time }; g.fragKill = HOW.claw; t.takeDamage(BITE, b.pos, b.name); g.fragKill = null; return; }
    g.hitTag = 'claw'; if (t.takeDamage(BITE, false, null, b.pos, b)) g.onBotKilledByBot(b, t, HOW.claw); g.hitTag = '';
  }
  spawnScore(team, sp) { let d = 99; for (const o of this.people) if (o.alive && this.sick(o) !== ((team === 'blue') === this.me)) d = Math.min(d, Math.hypot(o.pos.x - sp.x, o.pos.z - sp.z)); return d > 46 ? -(d - 46) * 0.8 : 0; } // out of sight, but not at the other end of the map

  // ---------------- what you see
  get hot() { return this.phase === 1 && (this.clock < 30 || this.lastSaid <= 2); }
  // the infected smell the living; the living only notice what is right behind them
  seen(o) { const d = flat(o.pos, this.game.player.pos); return this.me ? !this.sick(o) && (d < 32 || this.hot) : this.sick(o) && d < 9; }
  marks(out) { if (this.me && this.hot) for (const o of this.left) if (!o.isPlayer && o.alive) out.push({ x: o.pos.x, y: o.pos.y + 2.2, z: o.pos.z, icon: '◆', text: 'HUMAN', color: FOE, dist: true }); if (!this.me && this.phase === 1 && this.lastSaid <= 3) for (const o of this.left) if (!o.isPlayer && o.alive) out.push({ x: o.pos.x, y: o.pos.y + 2.4, z: o.pos.z, icon: '◆', text: 'HUMAN', color: US, dist: true }); }
  get sideNames() { return this.me ? ['Infected', 'Humans'] : ['Humans', 'Infected']; }

  // ---------------- online: [phase, time left, who was first]
  pack() { return [this.phase, Math.round(this.clock * 10) / 10, this.zero.join(',')]; }
  apply(o, my, us, them, first) {
    const ph = +o[0] | 0, t = +o[1] || 0, ids = String(o[2] || '').split(',').filter(Boolean); if (Math.abs(t - this.clock) > 1) this.clock = t;
    if (ph >= 1 && (!this.phase || (ph === 1 && ids.join() !== this.zero.join()))) { if (first && this.len - t > 20) { this.phase = 1; this.zero = ids; this.turnMe(false, true); } else this.begin(ids); this.clock = t; }
    if (ph >= 2) this.end(ph);
  }
  clear() {
    const g = this.game; document.body.classList.remove('feral'); this.veil.classList.remove('on'); g.weapons.hidden = false; if (this.claws) { this.claws.dispose(); this.claws = null; } super.clear();
  }
}

// Co-op missions: a short story told in steps, against soldiers who guard places, raise the alarm and call for more. The leader's game
// decides what is done and who comes next; everybody plants, carries and flies out together. What happens where is in missioninfo.js.
import * as THREE from 'three';
import { Objective, openSpot } from './objectives.js';
import { MISSIONS, MS_POWER, noteMission, starGoals } from './missioninfo.js';
import { Kit } from './vehicle_models.js';
import { Heli } from './heli.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), rnd = (a, b) => a + Math.random() * (b - a), cl = (v, a, b) => Math.max(a, Math.min(b, v)), r1 = (v) => Math.round(v * 10) / 10;
const GOLD = '#ffd34d', US = '#5ab8ff', HOT = '#ff7a45', INTRO = 3.2, EXIT_R = 7, VIP_SOAK = 0.14, HEAVY_HP = 320, UP = V(0, 1, 0);
const mins = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

// ---------------------------------------------------------------- things to blow up, take and carry
const PROPS = {
  stack: (k) => { k.box(2.1, 0.14, 1.7, 'seat', 0, 0.07, 0); for (const [x, y, z, w] of [[-0.52, 0.47, -0.3, 0.94], [0.52, 0.47, -0.36, 0.94], [-0.48, 0.42, 0.5, 0.8], [0.5, 0.4, 0.48, 0.8], [-0.1, 1.24, -0.28, 0.9]]) { const h = w * 0.68; k.box(w, h, w * 0.78, 'crate', x, y + 0.02, z); for (const s of [-1, 1]) { k.box(w * 1.02, 0.05, 0.06, 'dark', x, y + s * h * 0.42, z + w * 0.39); k.box(0.05, h * 0.96, 0.05, 'dark', x + s * w * 0.47, y, z + w * 0.39); } k.box(0.16, 0.03, 0.03, 'steel', x, y + 0.04, z + w * 0.41); } k.cyl(0.29, 0.29, 0.84, 'red', 0.78, 1.18, 0.3).cyl(0.3, 0.3, 0.03, 'dark', 0.78, 1.4, 0.3).cyl(0.3, 0.3, 0.03, 'dark', 0.78, 0.98, 0.3); },
  burnt: (k) => { k.box(2.1, 0.12, 1.7, 'burnt', 0, 0.06, 0); for (const [x, y, z, r] of [[-0.6, 0.24, -0.3, 0.3], [0.5, 0.2, -0.5, -0.4], [0.1, 0.18, 0.5, 0.9], [-0.9, 0.14, 0.7, 1.3], [1.1, 0.12, 0.3, 0.2]]) k.box(0.7, 0.2, 0.5, 'burnt', x, y, z, r * 0.5, r, r * 0.4); k.cyl(0.29, 0.24, 0.6, 'burnt', 0.9, 0.3, 0.9, 1.4, 0.3); },
  desk: (k) => { k.box(1.6, 0.05, 0.8, 'crate', 0, 0.76, 0); for (const x of [-0.72, 0.72]) for (const z of [-0.34, 0.34]) k.box(0.05, 0.76, 0.05, 'dark', x, 0.38, z); k.box(0.42, 0.02, 0.3, 'dark', -0.4, 0.795, 0.04).box(0.42, 0.28, 0.015, 'dark', -0.4, 0.94, -0.13, -0.18).box(0.38, 0.24, 0.005, 'screen', -0.4, 0.94, -0.12, -0.18); k.cyl(0.05, 0.07, 0.03, 'dark', 0.62, 0.8, -0.24).cyl(0.008, 0.008, 0.34, 'dark', 0.62, 0.95, -0.24).cyl(0.04, 0.09, 0.09, 'lamp', 0.58, 1.12, -0.2, 0.4); },
  plans: (k) => { k.box(0.36, 0.012, 0.5, 'paper', 0.12, 0.792, 0.06, 0, 0.15).box(0.3, 0.012, 0.42, 'paper', 0.2, 0.802, 0.02, 0, -0.2).cyl(0.035, 0.035, 0.56, 'paper', 0.42, 0.83, 0.06, Math.PI / 2 - 0.02, 0, 12); },
  can: (k) => { k.box(0.17, 0.42, 0.36, 'red', 0, 0.23, 0).box(0.18, 0.02, 0.3, 'dark', 0, 0.1, 0).both((s) => k.box(0.012, 0.03, 0.4, 'dark', s * 0.088, 0.23, 0, 0.75).box(0.012, 0.03, 0.4, 'dark', s * 0.088, 0.23, 0, -0.75)); k.tube([[0, 0.44, -0.12], [0, 0.51, -0.1], [0, 0.51, 0.08], [0, 0.44, 0.1]], 0.014, 'dark'); k.cyl(0.035, 0.035, 0.06, 'dark', 0, 0.46, 0.15, 0.5); },
  radio: (k) => { k.box(1.7, 0.05, 0.72, 'crate', 0, 0.8, 0); for (const x of [-0.78, 0.78]) for (const z of [-0.3, 0.3]) k.box(0.05, 0.8, 0.05, 'dark', x, 0.4, z); k.box(0.62, 0.42, 0.4, 'paintA', -0.36, 1.04, -0.06).box(0.24, 0.12, 0.01, 'screen', -0.5, 1.12, 0.145).box(0.5, 0.3, 0.34, 'dark', 0.36, 0.98, -0.08); for (let i = 0; i < 4; i++) k.cyl(0.025, 0.025, 0.02, 'steel', -0.3 + i * 0.07, 1.12, 0.15, Math.PI / 2); for (let i = 0; i < 5; i++) k.box(0.4, 0.012, 0.01, 'steel', 0.36, 0.88 + i * 0.045, 0.095); k.tube([[-0.6, 1.24, -0.2], [-0.62, 2.9, -0.24]], 0.012, 'steel'); k.cyl(0.03, 0.03, 0.12, 'dark', 0.02, 0.88, 0.16, 0, Math.PI / 2);
    k.box(0.62, 0.5, 0.95, 'yellow', 1.4, 0.44, 0).box(0.66, 0.07, 1.0, 'dark', 1.4, 0.14, 0).box(0.64, 0.05, 0.97, 'dark', 1.4, 0.72, 0).cyl(0.06, 0.06, 0.05, 'red', 1.4, 0.77, 0.25).cyl(0.04, 0.04, 0.4, 'dark', 1.4, 0.9, -0.3); for (let i = 0; i < 5; i++) k.box(0.01, 0.03, 0.5, 'dark', 1.086, 0.34 + i * 0.07, 0); k.tube([[1.1, 0.3, 0.3], [0.8, 0.03, 0.4], [0.4, 0.05, 0.2], [0.1, 0.8, 0.1]], 0.014, 'dark'); }
};

export class Mission extends Objective {
  constructor(game, group) {
    super(game, group); const g = game, id = g.modes.id, M = MISSIONS[id];
    Object.assign(this, { noKillScore: true, ownEnd: true, noVehicles: true, id, M, i: -1, phase: 1, T: 0, wait: INTRO, bits: [], fuse: [], items: [], props: [], posts: new Map(), left: 0, gapT: 0, heavies: 0, alarm: false, clock: 0, inT: 0, lostT: 0, useT: 0, sent: -1, seed: -1, why: '', shown: '', vip: null, mateT: 0, power: MS_POWER[(g.online ? g.onlineCfg.bd : g.settings.difficulty)] || 1 });
    this.panel = document.getElementById('ms-panel'); document.body.classList.add('mission'); g.matchTime = 999; g.limit = 1; g.hud.setScore(0, 0, 1);
    this.lz = openSpot(g, ...M.lz, 11, 5); this.point = null; if (M.base) { this.base = this.inside(M.base); this.table = this.prop('radio', this.base, 0.4); }
    this.lamp = new THREE.PointLight(0xffd34d, 0, 14, 1.8); this.group.add(this.lamp); this.link = { recv: (d) => this.recv(d) };
    for (const b of g.ai.bots) { if (b.remote) this.welcome(b); else if (b.team === 'blue') { if (M.vip && !this.vip) this.captive(b); } else this.rest(b); } this.show(); this.gather();
  }
  // everybody starts side by side, and not wherever the map has room
  gather() {
    const g = this.game, z = g.map.bounds.maxZ * 0.5, at = g.map.spawnPoints.filter((p) => p.z > z).sort((a, b) => Math.abs(a.x) - Math.abs(b.x))[0]; if (!at) return;
    const row = [[0, 0], [2, 0.8], [-2, 0.8], [4, 1.6], [-4, 1.6]], put = (o, n) => { const q = row[n % row.length], p = openSpot(g, at.x + q[0], at.z + q[1], 3, 0.6); o.pos.copy(p); o.vel.set(0, 0, 0); o.yaw = Math.atan2(at.x, at.z); };
    const ids = g.online ? g.net.roster().map((p) => p.peer).sort() : ['me']; put(g.player, Math.max(0, ids.indexOf(g.online ? g.net.myId : 'me'))); let n = ids.length; for (const b of g.ai.allies) if (!b.remote && b !== this.vip) put(b, n++);
  }
  // how many bots an online mission needs on each side
  static squads(link) { const c = link.cfg, M = MISSIONS[link.game.modes.id]; let n = 0; for (const p of link.net.roster()) if (p.isMe || p.presence.im || link.age < 30) n++; const pals = Math.max(0, (c.fill | 0) - n); return [pals + (M.vip ? 1 : 0), Mission.foes(n + pals)]; }
  static foes(squad) { return 4 + Math.min(4, squad); }

  // ---------------- who is there
  get step() { return this.M.steps[this.i] || null; }
  get leads() { return this.game.modes.leads; }
  isMan(o) { return o.isPlayer || (!!o.peerId && !o.netId && o.team === 'blue'); }
  get men() { return this.people.filter((o) => this.isMan(o)); }
  get up() { return this.men.filter((o) => o.alive); }
  idOf(o) { const g = this.game; return o.isPlayer ? (g.online ? g.net.myId : 'me') : o.peerId; }
  closest(p, l = this.up) { return this.near(l, p); }
  // ---------------- lives: shared by the people, one more for every step; bots do not use any
  get used() { let n = this.game.stats.deaths; for (const o of this.men) if (!o.isPlayer) n += (o.net && o.net.d) | 0; return n; }
  get lives() { return Math.max(0, 4 + Math.min(4, this.men.length) + Math.max(0, this.i) - this.used); }
  // the time left where there is a limit, and otherwise how long you have been at it
  get clock() { return this.runsUp ? this.T : this.wait_; }
  set clock(v) { this.wait_ = v; }
  get runsUp() { const s = this.step; return !s || !(s.time || s.secs); }
  get noRespawn() { return this.phase !== 1 || (this.lives <= 0 && !this.back); }
  get outNote() { return 'Out of lives. You are back at the next step'; }

  // ---------------- places
  inside(at) { const nav = this.game.ai.nav; return nav.pos(nav.nearest(at[0], at[1]), V()); }
  roofed(p) { return !!this.game.physics.raycast(V(p.x, p.y + 1.9, p.z), UP, 30); }
  // ground out of sight, between lo and hi metres from c
  hide(c, lo, hi, eyes, best = (lo + hi) / 2) {
    const g = this.game, nav = g.ai.nav, p = V(), e = V(), b = g.map.bounds; let out = null, bs = -1e9;
    for (let i = 0; i < 260 && (i < 90 || !out); i++) {
      nav.pos(nav.validList[(Math.random() * nav.validList.length) | 0], p); const d = flat(p, c); if (d < lo || d > hi || p.y > 0.3 || Math.abs(p.x) > b.maxX - 2.5 || Math.abs(p.z) > b.maxZ - 2.5) continue;
      let s = Math.random() * 8 - Math.abs(d - best) * 0.4; for (const o of eyes) { const q = flat(o.pos, p); if (q < 13) s -= 60; else if (q < 70) { p.y += 1.5; if (g.physics.lineOfSight(p, o.eyePosition(e))) s -= 45; p.y -= 1.5; } } if (s < bs + 0.01) continue; if (this.roofed(p)) s -= 25; if (s > bs) { bs = s; out = p.clone(); }
    }
    return out;
  }
  // where somebody appears; the start of a mission is left to the map
  place(team, who) {
    if (this.i < 0 && team === 'blue') return null; const reds = this.alive('red'); let p, c; if (team === 'red') { c = this.focus(who); p = this.hide(c, 16, 46, this.up, 27); } else { const l = this.closest(this.point || this.lz, this.up.filter((o) => o !== who)); c = l ? l.pos : this.point || this.lz; p = this.hide(c, l ? 4 : 0, 22, reds, l ? 9 : 4); }
    return p && { x: p.x, z: p.z, yaw: Math.atan2(-(c.x - p.x), -(c.z - p.z)) };
  }
  focus(who) { const s = this.step, l = this.up; if (!s) return this.lz; const at = this.goals(); if (who && l.length && (s.k === 'exit' || s.k === 'lead' || Math.random() < 0.55)) return l[(Math.random() * l.length) | 0].pos; return at.length ? at[(Math.random() * at.length) | 0] : this.lz; }
  // the places that still matter in this step
  goals() {
    const s = this.step; if (!s) return []; if (s.k === 'use' || s.k === 'find') return this.sites.filter((q, n) => !this.bits[n]).map((q) => q.pos); if (s.k === 'carry') return this.items.filter((q) => !q.done).map((q) => (q.by ? this.base : q.pos)); return [s.k === 'hold' && s.base ? this.base : this.lz];
  }

  // ---------------- the steps
  enter(i, first) {
    const g = this.game, s = this.M.steps[i], old = this.i; this.i = i; this.sites = []; this.bits = []; this.fuse = []; this.clock = s.time || s.secs || 0; this.inT = 0; this.useT = 0; this.sent = -1; this.hot = !!s.loud; if (this.ringMesh) { this.group.remove(this.ringMesh); this.ringMesh = null; }
    if (old >= 0) { const near = this.closest(this.point || this.lz); if (near) this.point = near.pos.clone(); if (!first) { this.reward('Step done', 250); g.audio.power(); if (!g.player.alive) this.back = true; } }
    if (s.k === 'find') { this.sites = s.at.map((a) => ({ pos: this.inside(a) })); this.bits = this.sites.map(() => 0); }
    if (s.k === 'use') { this.sites = (s.at === 'vip' ? [{ pos: this.vip ? this.vip.pos.clone() : this.lz.clone() }] : s.at.map((a) => ({ pos: s.prop === 'desk' ? this.inside(a) : openSpot(g, ...a, 9, 2.4) }))); this.bits = this.sites.map(() => 0); this.sites.forEach((q, n) => { if (s.prop) q.mesh = this.prop(s.prop, q.pos, n * 1.9 + 0.3); if (s.prop === 'desk') q.extra = this.prop('plans', q.pos, n * 1.9 + 0.3, true); }); }
    if (s.k === 'carry') { this.items = s.at.map((a, n) => { const pos = this.inside(a); return { n, pos, by: '', done: false, mesh: this.prop('can', pos, n, true) }; }); this.bits = this.items.map(() => 0); }
    if (s.k === 'hold' || s.k === 'lead' || s.k === 'exit') this.ringMesh = this.ring(s.k === 'hold' && s.base ? this.base : this.lz, s.k === 'exit' ? EXIT_R : s.r);
    if (s.k === 'exit') this.fly(); if (this.vip && s.k === 'lead') this.vip.free = true;
    if (this.vip && s.at === 'vip') this.vip.found = true;
    if (!first) g.hud.notify(s.say.toUpperCase(), s.tip, 4, 'streak'); g.audio.radio(); if (this.leads) this.deal(s); this.show();
  }
  go(i) { if (i >= this.M.steps.length) this.finish(2); else this.enter(i); }
  fly() { if (!this.heli) { const z = this.lz.z > 0 ? 1 : -1; this.heli = new Heli(this.game, this.lz, z > 0 ? 0.5 : Math.PI - 0.5); this.game.hud.notify('THE HELICOPTER IS COMING', '', 2.4); } }
  update(dt) {
    const g = this.game, p = g.player; g.matchTime = 999; if (this.heli) this.heli.update(dt); if (this.phase !== 1) { this.after(dt); return; } this.T += dt; const s = this.step, lead = this.leads, up = this.up;
    if (!s) { this.prompt = ''; if (lead && (this.wait -= dt) <= 0) this.go(0); return; }
    // the clock only runs while it should
    this.inside_ = 0; if (s.k === 'hold') { const c = s.base ? this.base : this.lz; this.inside_ = up.filter((o) => flat(o.pos, c) < s.r && Math.abs(o.pos.y - c.y) < 4).length; if (this.inside_) this.clock = Math.max(0, this.clock - dt); if (s.call && this.clock < 10.5) this.fly(); } else if (s.time) this.clock = Math.max(0, this.clock - dt);
    this.fuses(dt); if (lead) this.rule(s, up, dt); if (this.phase !== 1 || s !== this.step) return;
    this.act(dt); this.carryCans(dt); this.push(p); for (const b of g.ai.bots) if (b.alive && !b.remote && b.kind !== 'vip') this.push(b); this.hint(s, up); this.enemies(dt); if ((this.jobT -= dt) <= 0) { this.jobT = 0.5; this.plan(); this.show(); }
    if (this.vip && this.vip.alive && this.vip.free) this.vipT = 0; if (this.ringMesh) { const m = this.ringMesh; m.rim.material.opacity = 0.65 + Math.sin(g.time * 4) * 0.2; }
    const mark = this.goals()[0]; this.lamp.intensity = mark && (s.k === 'use' || s.k === 'carry') ? 5 : 0; if (mark) { const q = this.near(this.goals().map((pos) => ({ pos })), p.pos).pos; this.lamp.position.set(q.x, q.y + 2.1, q.z); }
  }
  // the leader decides what is done
  rule(s, up, dt) {
    const all = this.bits.length && this.bits.every((b) => b >= (s.boom ? 2 : 1)), next = () => this.go(this.i + 1);
    if (s.k === 'use' && all) { next(); return; }
    if (s.k === 'find') { if (this.seed < 0) this.seed = (Math.random() * this.sites.length) | 0; if (this.vip && !this.vip.put) this.seat(); for (const [n, q] of this.sites.entries()) if (!this.bits[n] && up.some((o) => flat(o.pos, q.pos) < 4.2 && Math.abs(o.pos.y - q.pos.y) < 1.8)) { if (n === this.seed) { next(); return; } this.bits[n] = 1; this.searched(); } }
    if (s.k === 'carry') { for (const q of this.items) { if (q.done) continue; const h = q.by && up.find((o) => this.idOf(o) === q.by); if (q.by && !h) { q.by = ''; q.pos.y = this.game.physics.groundHeight(q.pos.x, q.pos.z, 0.3, q.pos.y + 1); } if (h) { q.pos.copy(h.pos); if (flat(h.pos, this.base) < 3.4) { q.by = ''; q.done = true; this.bits[q.n] = 1; this.brought(h); } } else { const o = up.find((m) => flat(m.pos, q.pos) < 1.5 && Math.abs(m.pos.y - q.pos.y) < 1.6 && !this.items.some((t) => t.by === this.idOf(m))); if (o) { q.by = this.idOf(o); this.took(o); } } } if (this.bits.every(Boolean)) { next(); return; } }
    if (s.k === 'lead' && this.vip && flat(this.vip.pos, this.lz) < s.r && up.some((o) => flat(o.pos, this.lz) < s.r + 8)) { next(); return; }
    if (s.k === 'hold' && this.clock <= 0) { next(); return; }
    if (s.k === 'exit' && this.heli && this.heli.down) { const here = up.filter((o) => flat(o.pos, this.lz) < EXIT_R), vip = !this.vip || flat(this.vip.pos, this.lz) < EXIT_R + 2; this.inT = here.length && vip ? this.inT + dt : 0; if (this.inT > 0.6 && (here.length === up.length || this.inT > 12)) { this.finish(2); return; } }
    if (s.time && this.clock <= 0) { this.finish(3, 'time'); return; } this.lostT = !up.length && this.lives <= 0 ? this.lostT + dt : 0; if (this.lostT > 2) this.finish(3, 'lives');
  }
  searched() { this.game.hud.notify('NOBODY HERE', 'Try the next house', 2); this.game.audio.uiClick(); }
  took(o) { const g = this.game; if (o.isPlayer) { g.hud.notify('YOU HAVE THE FUEL', 'Bring it to the radio', 2.4, 'streak'); g.audio.pin(); } }
  brought(o) { const g = this.game, n = this.bits.filter(Boolean).length; if (o && o.isPlayer) this.reward('Fuel Delivered', 200); g.hud.notify(`FUEL ${n} OF ${this.bits.length}`, n < this.bits.length ? 'Keep going' : '', 2); g.audio.radio(); }

  // ---------------- planting, freeing and taking: hold still until the bar is full
  act(dt) {
    const g = this.game, p = g.player, s = this.step; this.prompt = ''; this.canUse = false; if (s.k !== 'use' || !p.alive || this.vipLost) { this.stop(); return; }
    const n = this.sites.findIndex((q, k) => !this.bits[k] && this.sent !== k && flat(q.pos, p.pos) < (s.prop === 'stack' ? 2.7 : 2.3) && Math.abs(q.pos.y - p.pos.y) < 1.8); if (n < 0) { this.stop(); return; }
    this.canUse = !g.gear.busy; if (!g.controls.useHeld || !this.canUse) { this.prompt = g.touching ? `HOLD ✋ TO ${s.act}` : `HOLD ${g.key('use')} TO ${s.act}`; this.stop(); return; }
    if (!this.useT) g.audio.pin(); p.vel.x = p.vel.z = 0; p.frozen = 0.1; this.useT += dt; this.bar = true; g.hud.setUse(s.doing, this.useT / s.need); if (this.useT < s.need) return;
    this.stop(); this.reward(s.boom ? 'Charge Planted' : s.at === 'vip' ? 'Captive Free' : 'Plans Taken', 200); if (this.leads) this.did(this.i, n); else { this.sent = n; setTimeout(() => { if (this.sent === n) this.sent = -1; }, 1500); try { g.net.room.emit('zm', { k: 'ms', i: this.i, n }); } catch (e) { /* they can try again */ } }
  }
  stop() { this.useT = 0; if (this.bar) { this.bar = false; this.game.hud.setUse('', -1); } }
  recv(d) { if (d && d.k === 'ms' && this.leads) this.did(d.i | 0, d.n | 0); }
  did(i, n) { if (i !== this.i || this.phase !== 1 || !this.step || this.step.k !== 'use' || this.bits[n] !== 0) return; this.mark(n, 1); this.alert(); }
  // a place changes: 1 = done or about to blow, 2 = gone
  mark(n, v) {
    const g = this.game, s = this.step, q = this.sites[n]; if (!q || this.bits[n] === v) return; const was = this.bits[n]; this.bits[n] = v;
    if (v === 1 && s.boom) { this.fuse[n] = { t: s.boom, beep: 0 }; q.charge = this.charge(q); g.hud.notify('CHARGE SET', 'Get back!', 2, 'bad'); } if (v === 1 && q.extra) q.extra.visible = false; if (v === 1 && s.at === 'vip' && this.vip) this.vip.free = true;
    if (v === 2 && was !== 2) this.blow(q, n);
  }
  charge(q) { const k = new Kit(); k.box(0.3, 0.16, 0.22, 'dark', 0, 0.08, 0).box(0.1, 0.02, 0.1, 'screen', 0, 0.17, 0); const m = k.build(false), p = this.closest(q.pos, this.up), d = p ? V(p.pos.x - q.pos.x, 0, p.pos.z - q.pos.z) : V(1, 0, 0); if (d.lengthSq() < 0.01) d.set(1, 0, 0); d.normalize().multiplyScalar(1.25); m.position.set(q.pos.x + d.x, q.pos.y + 0.02, q.pos.z + d.z); this.group.add(m); return m; }
  fuses(dt) { const g = this.game; this.fuse.forEach((f, n) => { if (!f || f.off) return; f.t -= dt; if ((f.beep -= dt) <= 0) { f.beep = Math.max(0.1, f.t * 0.16); g.audio.beep(this.sites[n].pos); } if (f.t <= 0) { f.off = true; if (this.leads) this.mark(n, 2); } }); }
  blow(q, n) {
    const g = this.game, at = q.pos.clone(), lead = this.leads; if (this.fuse[n]) this.fuse[n].off = true; at.y += 0.5; if (q.charge) q.charge.visible = false; if (q.mesh) q.mesh.visible = false; q.wreck = this.prop('burnt', q.pos, n * 1.9 + 0.3); this.fire(q);
    g.explode(at, 9, 260, 'Bomb', { team: 'blue', name: 'The charge', pos: at }, !lead); g.explode(at.clone().add(V(1.2, 0.8, 0.6)), 4, 10, 'Bomb', { team: 'blue', name: 'The charge', pos: at }, true); const left = this.bits.filter((b) => b < 2).length; if (left) g.hud.notify('SUPPLIES GONE', `${left} more to go`, 2.2, 'streak'); this.alert();
  }
  fire(q) { (this.fires ||= []).push({ pos: q.pos, t: 0 }); }
  carryCans(dt) {
    const g = this.game; for (const q of this.items) { const o = q.by && this.men.find((m) => this.idOf(m) === q.by); if (!q.mesh) continue; if (o && o.isPlayer) { q.mesh.visible = false; continue; } q.mesh.visible = true; if (q.done) { q.mesh.position.set(this.base.x + 2.1, this.base.y, this.base.z - 0.7 + q.n * 0.5); q.mesh.rotation.set(0, 0.2, 0); } else if (o) { const s = Math.sin(o.yaw), c = Math.cos(o.yaw); q.mesh.position.set(o.pos.x + s * 0.3, o.pos.y + 0.95, o.pos.z + c * 0.3); q.mesh.rotation.set(0, o.yaw, 0); } else { q.mesh.position.set(q.pos.x, q.pos.y + 0.04 + Math.abs(Math.sin(g.time * 2.2)) * 0.07, q.pos.z); q.mesh.rotation.y += 0.012; } }
    if (this.fires) for (const f of this.fires) if ((f.t -= dt) <= 0 && flat(f.pos, g.player.pos) < 60) { f.t = 0.12; const x = f.pos.x + rnd(-0.6, 0.6), z = f.pos.z + rnd(-0.6, 0.6); g.effects.sparks.emit(x, f.pos.y + 0.3, z, rnd(-0.3, 0.3), rnd(1.2, 2.4), rnd(-0.3, 0.3), 0.6, 0.7, 1, 0.5, 0.12, 0.8, -0.4, 0.8, 0.6); if (Math.random() < 0.4) g.effects.smoke.emit(x, f.pos.y + 1.2, z, rnd(-0.2, 0.4), rnd(1, 1.8), rnd(-0.2, 0.2), 2.6, 1, 0.12, 0.12, 0.12, 0.4, -0.2, 0.3, 2.4); }
  }
  get carrying() { return this.items.some((q) => q.by && q.by === this.idOf(this.game.player)); }
  hint(s, up) {
    const p = this.game.player; if (this.prompt || !p.alive) return; const c = s.k === 'hold' && s.base ? this.base : this.lz, d = flat(p.pos, c);
    if (s.k === 'hold' && !this.inside_) this.prompt = s.base ? 'GET BACK TO THE RADIO' : 'GET BACK TO THE LANDING PLACE'; else if (s.k === 'carry' && this.carrying) this.prompt = 'BRING THE FUEL TO THE RADIO';
    else if (s.k === 'exit' && d < EXIT_R) this.prompt = this.heli && !this.heli.down ? 'IT IS LANDING, HOLD ON' : up.length > 1 && up.some((o) => flat(o.pos, this.lz) >= EXIT_R) ? 'WAITING FOR THE OTHERS' : this.vip && flat(this.vip.pos, this.lz) > EXIT_R + 2 ? 'WAITING FOR DR. AMARI' : '';
  }

  // ---------------- the other side
  rest(b) { b.alive = false; b.dying = true; b.deathTime = -99; b.respawnAt = 0; b.mesh.visible = false; b.post = null; if (b.kind) this.plain(b); }
  // everybody still standing gets a new post, and whoever is missing is sent in
  deal(s) {
    const g = this.game, reds = this.side('red').filter((b) => !b.remote), size = this.men.length + this.side('blue').filter((b) => !b.isPlayer && b.kind !== 'vip' && !this.isMan(b)).length, k = (0.62 + size * 0.13) * (0.8 + this.power * 0.2), at = this.goals(); this.left = Math.round((s.more || 0) * k); this.gapT = s.loud ? 1.5 : 4; this.heavies = s.heavy || 0; this.alarm = !!s.loud; this.posts.clear(); if (!at.length) return;
    reds.sort((a, b) => b.alive - a.alive); const n = Math.min(reds.length, Math.round((s.guards || 0) * Math.min(1.25, k)));
    reds.forEach((b, i) => { b.post = null; b.path = null; if (i >= n && !b.alive) return; const c = at[i % at.length]; b.post = this.guard(c); if (!b.alive && this.i === 0) this.send(b, b.post); else if (!b.alive) { const p = this.hide(c, 6, 34, this.up, 14); if (p) this.send(b, p); } });
  }
  guard(c) { const nav = this.game.ai.nav, p = V(); for (let i = 0; i < 12; i++) { const a = Math.random() * 6.283, r = rnd(3.2, 9); nav.pos(nav.nearest(c.x + Math.cos(a) * r, c.z + Math.sin(a) * r, c.y), p); if (p.y < 0.6 && flat(p, c) < 12 && flat(p, c) > 2) return p.clone(); } return c.clone(); }
  send(b, p) { b.dying = false; b.spawn({ x: p.x, z: p.z, yaw: Math.random() * 6.283 }); b.pos.y = p.y; this.spawned(b); }
  // may this one come back now? The game asks for every bot that is down
  ready(b) {
    if (this.phase !== 1 || !this.leads) return false; if (b.kind === 'vip') return false; if (b.team === 'blue') return this.game.time > b.deathTime + 9; if (!this.step || !this.alarm || this.left <= 0 || this.gapT > 0) return false; this.left--; this.gapT = this.step.gap * rnd(0.8, 1.25) / (0.75 + this.men.length * 0.1 + this.power * 0.15); return true;
  }
  spawned(b) { if (b.team !== 'red' || b.remote) return; const want = this.heavies > 0 && this.alarm && Math.random() < 0.4; if (want) { this.heavies--; this.armour(b); } else if (b.kind) this.plain(b); if (this.alarm) b.post = null; }
  armour(b) { b.kind = 'heavy'; b.arm('lmg'); b.rig.setGun(b.weapon.gunId); b.hp = HEAVY_HP; this.dress(b); if (!this.toldHeavy) { this.toldHeavy = true; this.game.hud.notify('ARMOURED SOLDIER', 'Aim for the head', 2.6, 'bad'); } }
  plain(b) { b.kind = ''; b.rig.dress(''); b.bodyScale = 1; b.mesh.scale.setScalar(1); }
  dress(b) { if (b.kind === 'heavy') { b.rig.dress('heavy'); b.bodyScale = 1.1; b.mesh.scale.setScalar(1.1); } if (b.kind === 'vip') { b.rig.dress('vip'); b.bodyScale = 1; b.mesh.scale.setScalar(1); } }
  welcome(b) { if (b.kind === 'vip') { this.vip = b; this.dress(b); b.safe = !b.free; } else if (b.kind) this.dress(b); if (!b.remote && b.team === 'red' && !b.kind) this.rest(b); }
  onBotFall(b) { if (b === this.vip) { this.vipLost = true; if (this.leads) this.finish(3, 'vip'); } else if (b.team === 'red') this.alert(); }
  alert() { if (!this.alarm && this.leads) { this.alarm = true; this.gapT = 3; } }
  enemies(dt) {
    const g = this.game; if (!this.leads) return; if (this.gapT > 0) this.gapT -= dt; if (!this.alarm && this.alive('red').some((b) => b.seeing && b.engageTime > 0.8)) { this.alert(); if (this.i === 0) { g.hud.notify('THEY KNOW YOU ARE HERE', 'More of them are coming', 2.4, 'bad'); g.audio.alarm?.(); } }
  }
  // there are many of them, so each shot hurts less than in other modes
  hurt(n) { return n * (0.45 + this.power * 0.15); }
  // armour, and a captive nobody wants dead
  soak(b, n) { return b.kind === 'vip' ? (b.free && this.phase === 1 ? n * VIP_SOAK : 0) : n; }

  // ---------------- the captive
  captive(b) { this.game.ai.rename(b, this.M.vip); b.kind = 'vip'; this.vip = b; b.safe = true; b.free = b.found = b.put = false; b.crouching = true; this.dress(b); b.mesh.visible = false; b.pos.set(this.lz.x, this.lz.y, this.lz.z); }
  seat() { const v = this.vip, q = this.sites[this.seed]; if (!q || v.remote) return; v.put = true; v.pos.copy(q.pos); v.yaw = Math.random() * 6.283; v.vel.set(0, 0, 0); v.mesh.visible = true; }
  drive(b, dt) {
    if (b.kind !== 'vip') return; const g = this.game, ai = g.ai, v = b._v2.set(0, 0, 0); b.safe = !b.free || g.time % 9 > 3.5; // most of the time they would rather shoot at you
    b.prone = false; if (b.climb) { b.updateClimb(dt); b.animate(dt, 0); return; } if (g.time - b.lastDamaged > 4 && b.hp < 100) b.hp = Math.min(100, b.hp + 18 * dt);
    let speed = 0, to = null; b.repathTimer -= dt; const s = this.step; if (b.free && this.phase === 1) { const near = this.closest(b.pos), keep = b.guide && b.guide.alive && this.up.includes(b.guide) ? b.guide : null; b.guide = keep && near && flat(keep.pos, b.pos) < flat(near.pos, b.pos) + 8 ? keep : near; to = s && (s.k === 'exit' || s.k === 'hold' || (s.k === 'lead' && flat(b.pos, this.lz) < 16)) ? this.lz : b.guide && b.guide.pos; }
    if (to) { const d = flat(to, b.pos), stop = to === this.lz ? (s.k === 'hold' ? 4.2 : 3.6) : 2.6; if (d > stop + (b.going ? 0 : 1)) { b.going = true; speed = d > 9 ? 6.7 : 5.3; if (!b.path || b.repathTimer <= 0) { b.setPathTo(to); b.repathTimer = cl(d / 12, 0.4, 1.6); } if (b.followPath(v)) b.path = null; if (b.climb) return; } else b.going = false; b.crouching = !b.going && (s.k === 'hold' || (b.guide && b.guide.crouching)); } else if (b.free) b.crouching = true;
    const n = Math.hypot(v.x, v.z), k = 1 - Math.exp(-10 * dt); b.vel.x += ((n > 0.001 ? (v.x / n) * speed : 0) - b.vel.x) * k; b.vel.z += ((n > 0.001 ? (v.z / n) * speed : 0) - b.vel.z) * k; b.grounded = g.physics.moveCharacter(b.pos, b.vel, dt, 0.35, 1.78, 0.45, b.grounded).grounded; if (b.free) ai.separate(b); if (this.heli) this.heli.push(b);
    b.stuckTimer += dt; if (b.stuckTimer > 1.2) { if (b.pos.distanceTo(b.stuckRef) < 0.3 && speed > 0) { b.path = null; b.repathTimer = 0; } b.stuckTimer = 0; b.stuckRef.copy(b.pos); } const hs = Math.hypot(b.vel.x, b.vel.z); if (hs > 0.5) { const q = Math.atan2(-b.vel.x, -b.vel.z) - b.yaw; b.yaw += cl(Math.atan2(Math.sin(q), Math.cos(q)), -8 * dt, 8 * dt); } b.seeing = false; b.alert = 0; b.animate(dt, hs);
  }

  // ---------------- where bots go
  plan() {
    this.jobs.clear(); const s = this.step, g = this.game; if (!s || !this.leads) return; const up = this.up, at = this.goals(), lead = up.find((o) => o.isPlayer) || up[0];
    this.alive('red').forEach((b, i) => { if (b.remote) return; const prey = this.closest(b.pos); if (!this.alarm && b.post) { this.jobs.set(b, { pos: b.post, r: 2.6, hunt: false, stop: 1.5 }); return; } if (!prey) return; const goal = at.length && i % 3 === 0 && (s.k === 'hold' || s.k === 'use' || s.k === 'carry') ? at[i % at.length] : prey.pos; this.jobs.set(b, { pos: goal.clone(), r: b.kind === 'heavy' ? 7 : 9, hunt: true, stop: 5 }); });
    if (!lead) return; const goal = at.length ? this.near(at.map((pos) => ({ pos })), lead.pos).pos : lead.pos, close = flat(goal, lead.pos) < 18;
    for (const b of this.alive('blue')) { if (b.isPlayer || b.remote || b.kind === 'vip') continue; const c = close ? goal : lead.pos, d = flat(c, b.pos), away = flat(lead.pos, b.pos); this.jobs.set(b, { pos: c.clone(), r: 6, hunt: away > 9, urgent: away > 24 && !b.seeing, stop: 6 }); }
  }

  // ---------------- the end
  finish(phase, why = '') { if (this.phase !== 1) return; this.phase = phase; this.why = why; this.closeUp(); }
  closeUp() {
    const g = this.game, win = this.phase === 2; if (this.over) return; this.over = true; this.stop(); this.won = win; g.decided = true; g.endTimer = win ? 6 : 3.4; this.time = this.T; this.prompt = ''; this.show(); g.audio.radio();
    const goals = win ? [1, this.used <= 1 ? 1 : 0, this.T <= this.M.par ? 1 : 0] : [0, 0, 0], stars = goals.filter(Boolean).length, first = win ? noteMission(g.profile.data, this.id, goals, this.T) : 0, k = this.power * (0.75 + 0.25 * Math.min(4, this.men.length)); g.profile.save();
    this.result = { id: this.id, win, goals, stars, fresh: first, time: this.T, used: this.used, xp: Math.round((win ? 1000 + stars * 200 : 150 + Math.max(0, this.i) * 150) * k + first * 250), texts: starGoals(this.id) }; g.msResult = this.result;
    if (win) { this.outT = 0; if (this.heli) this.heli.leave(); g.hud.notify('MISSION COMPLETE', `${stars} of 3 stars`, 4, 'streak'); g.audio.killConfirm(); document.body.classList.add('ms-out'); g.weapons.hidden = true; } else g.hud.notify('MISSION FAILED', this.verdict(), 3.4, 'bad');
  }
  verdict() { return this.phase === 2 ? this.M.win : this.why === 'time' ? 'The helicopter had to leave without you' : this.why === 'vip' ? `${this.M.vip} did not make it` : 'Your squad ran out of lives'; }
  // the view as it flies away with everybody in it
  after(dt) {
    const g = this.game, p = g.player; this.prompt = ''; if (this.phase !== 2) return; this.outT += dt; p.spawnProtect = 60; p.frozen = 0.2; for (const b of g.ai.bots) if (b.team === 'blue') b.mesh.visible = false; if (!this.heli) return; const h = this.heli, a = h.yaw + 0.9 + this.outT * 0.09, c = g.camera, r = 15; c.position.set(this.lz.x + Math.sin(a) * r, this.lz.y + 2.4 + this.outT * 0.5, this.lz.z + Math.cos(a) * r); c.lookAt(h.pos.x, h.pos.y + 1.6, h.pos.z);
  }
  input(dt, c) { if (this.phase === 2) { c.fire = c.firePressed = c.ads = c.fragPressed = c.tacPressed = c.knifePressed = c.reloadPressed = c.jumpPressed = c.usePressed = c.killstreakPressed = c.inspectPressed = false; c.weaponSelect = -1; } }
  respawned() { this.back = false; }

  // ---------------- what you see
  prop(kind, pos, yaw, loose) { const k = new Kit(); PROPS[kind](k); const m = k.build(this.game.quality.shadows && !loose), q = pos; m.position.copy(q); m.rotation.y = yaw || 0; this.group.add(m); if (!loose && kind !== 'burnt') this.props.push({ pos: q.clone(), r: kind === 'stack' ? 1.25 : 0.95 }); return m; }
  ring(pos, r) { const mat = (o) => new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...o }), g = new THREE.Group(); g.rim = new THREE.Mesh(new THREE.RingGeometry(r - 0.22, r, 72).rotateX(-Math.PI / 2), mat({ opacity: 0.8 })); g.add(g.rim, new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1.2, 56, 1, true).translate(0, 0.6, 0), mat({ opacity: 0.09, blending: THREE.AdditiveBlending }))); g.position.set(pos.x, pos.y + 0.07, pos.z); this.group.add(g); return g; }
  push(o) { for (const q of this.props) { const dx = o.pos.x - q.pos.x, dz = o.pos.z - q.pos.z, d = Math.hypot(dx, dz), R = q.r + 0.32; if (d < R && d > 0.001 && Math.abs(o.pos.y - q.pos.y) < 1.4) { o.pos.x = q.pos.x + (dx / d) * R; o.pos.z = q.pos.z + (dz / d) * R; } } }
  count() { const s = this.step, n = this.bits.length; if (!s || !n || s.at === 'vip' || s.k === 'find') return ''; const d = this.bits.filter((b) => b >= 1).length; return n > 1 ? `${d}/${n}` : ''; }
  show() {
    const s = this.step, n = this.M.steps.length, v = this.vip && this.vip.free && this.vip.alive ? Math.round(this.vip.hp) : -1, html = this.phase !== 1 ? '' : `<small>${s ? `Step ${this.i + 1} of ${n}` : this.M.kind}</small><b>${s ? s.say : this.M.name}</b>${this.count() ? `<em>${this.count()}</em>` : ''}<span class="lv${this.lives <= 1 ? ' low' : ''}">♥ ${this.lives}</span>${v >= 0 ? `<span class="vip"><u style="width:${v}%"></u></span>` : ''}`; if (html !== this.shown) { this.shown = html; this.panel.innerHTML = html; }
  }
  marks(out) {
    const s = this.step, p = this.game.player; if (!s || this.phase !== 1) return; const add = (q, text, o = {}) => out.push({ x: q.x, y: q.y + 2.4, z: q.z, icon: '◆', text, color: GOLD, dist: true, ...o });
    if (s.k === 'use' && s.at !== 'vip') this.sites.forEach((q, n) => { if (this.fuse[n] && !this.fuse[n].off) add(q.pos, 'GET BACK', { color: HOT, ping: true }); else if (!this.bits[n]) add(q.pos, s.word); }); if (s.k === 'find') this.sites.forEach((q, n) => { if (!this.bits[n]) add(q.pos, s.word); });
    if (s.k === 'carry') { if (this.carrying) add(this.base, s.to, { ping: true }); else for (const q of this.items) if (!q.done && !q.by) add(q.pos, s.word); } if (s.k === 'hold') { const c = s.base ? this.base : this.lz; if (flat(p.pos, c) > s.r * 0.7) add(c, s.word, { ping: !this.inside_ }); } if (s.k === 'lead' || s.k === 'exit') { if (flat(p.pos, this.lz) > EXIT_R) add(this.lz, s.k === 'exit' ? 'HELICOPTER' : s.word, { ping: s.k === 'exit', y: this.lz.y + 4.4 }); }
    const v = this.vip; if (v && v.alive && (v.free || s.at === 'vip') && flat(v.pos, p.pos) > 3) out.push({ x: v.pos.x, y: v.pos.y + 2.3, z: v.pos.z, icon: '♥', text: 'DR. AMARI', color: v.hp < 45 ? HOT : US, dist: true, ping: v.hp < 45 });
  }
  chart(c, X, Z) {
    const s = this.step; if (!s) return; const dot = (q, col) => { c.fillStyle = col; c.strokeStyle = '#11161a'; c.lineWidth = 1; c.beginPath(); c.arc(X(q.x), Z(q.z), 4, 0, 7); c.fill(); c.stroke(); }; for (const q of this.goals()) dot(q, GOLD); if (this.vip && this.vip.alive && this.vip.free) dot(this.vip.pos, '#ffffff');
  }
  get sideNames() { return ['Your squad', 'Enemy']; }

  // ---------------- online: [step, how it stands, time, clock, places, things to carry, captive, reason]
  pack() { const v = this.vip; return [this.i, this.phase, Math.round(this.T), r1(this.wait_), this.bits, this.items.map((q) => [r1(q.pos.x), r1(q.pos.y), r1(q.pos.z), q.by, q.done ? 1 : 0]), v ? [Math.round(v.hp), v.free ? 1 : 0] : 0, this.why, this.left]; }
  apply(o, my, us, them, first) {
    const i = +o[0] | 0, ph = +o[1] || 1; if (Math.abs(+o[2] - this.T) > 1.5) this.T = +o[2] || 0; if (Array.isArray(o[6]) && this.vip) { this.vip.hp = +o[6][0] || 0; this.vip.free = !!o[6][1]; }
    if (i >= 0 && i !== this.i && this.M.steps[i]) { if (this.fuse.length) this.sites.forEach((q, n) => { if (this.bits[n] === 1 && this.fuse[n]) this.mark(n, 2); }); this.enter(i, first); if (first) { const p = this.place('blue', this.game.player), o = this.game.player; if (p) { o.pos.set(p.x, 0, p.z); o.yaw = p.yaw; } } } if (Math.abs(+o[3] - this.wait_) > 0.8) this.clock = +o[3] || 0; const bits = Array.isArray(o[4]) ? o[4] : [], s = this.step; this.left = +o[8] || 0;
    if (s && i === this.i) { if (s.k === 'use') bits.forEach((b, n) => { if (b > (this.bits[n] | 0)) { if (first) { this.bits[n] = b; const q = this.sites[n]; if (q && q.mesh && b === 2) { q.mesh.visible = false; this.prop('burnt', q.pos, n); } } else this.mark(n, b); } }); else if (s.k === 'find') bits.forEach((b, n) => { if (b && !this.bits[n]) { this.bits[n] = 1; if (!first) this.searched(); } });
      if (s.k === 'carry' && Array.isArray(o[5])) o[5].forEach((q, n) => { const t = this.items[n]; if (!t) return; const by = String(q[3] || ''), me = this.idOf(this.game.player); if (by && by === me && t.by !== me) this.took(this.game.player); const was = t.by; t.by = by; if (q[4] && !t.done) { t.done = true; this.bits[n] = 1; if (!first) this.brought(was === me ? this.game.player : null); } if (!by || by !== me) t.pos.set(+q[0], +q[1], +q[2]); }); }
    if (ph > 1 && this.phase === 1) this.finish(ph, String(o[7] || ''));
  }
  clear() { const g = this.game; document.body.classList.remove('mission', 'ms-out'); this.panel.innerHTML = ''; g.weapons.hidden = false; if (this.heli) { this.heli.dispose(); this.heli = null; } super.clear(); }
}

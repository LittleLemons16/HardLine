// Zombies: hold out in Ravenmoor for as many rounds as you can. Undead tear through the boarded windows,
// kills earn points, and points buy doors, guns, perks and upgrades. The numbers live at the top.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { UndeadRig, warmUndead } from './undead.js';
import { SITE } from './maps_zombies.js';
import { GUNS, defaultBuild } from './weapondata.js';
import { soldierGun } from './soldier.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), rnd = (a, b) => a + Math.random() * (b - a), pick = (l) => l[(Math.random() * l.length) | 0];
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (t) => { t = cl(t); return t * t * (3 - 2 * t); };
const START_POINTS = 500, HIT = 10, KILL = 60, HEAD = 100, KNIFE = 130, BOARD = 10, BOARDS = 6, BOX_COST = 950, FORGE_COST = 5000, TRAP_COST = 1000, BLEED = 45;
const countFor = (r, team) => Math.round([0, 6, 9, 13, 18, 22, 25, 27, 29, 32][Math.min(r, 9)] * 1 + Math.max(0, r - 9) * 2.6) * (1 + (team - 1) * 0.45);
export const healthFor = (r) => (r < 10 ? 100 + (r - 1) * 80 : 740 * Math.pow(1.1, r - 9));

export const ZPERKS = {
  iron: { name: 'Iron Hide', cost: 2500, color: '#e2473a', glyph: '✚', desc: 'Take far less damage' },
  quick: { name: 'Quick Hands', cost: 3000, color: '#4fc46a', glyph: '↻', desc: 'Reload twice as fast' },
  twin: { name: 'Twin Shot', cost: 2000, color: '#e8a23a', glyph: '»', desc: 'Shoot faster and harder' },
  wind: { name: 'Second Wind', cost: 500, color: '#58b8ff', glyph: '♥', desc: 'Get back up when you go down', free: true },
  stride: { name: 'Long Stride', cost: 2000, color: '#f0e05a', glyph: '➤', desc: 'Run faster and never tire' },
  eye: { name: 'Dead Eye', cost: 1500, color: '#b07cff', glyph: '◎', desc: 'Steadier aim and bigger headshots' }
};
const POWERUPS = {
  touch: { name: 'DEATH TOUCH', sub: 'One hit kills for 30 seconds', glyph: '☠', t: 30 }, double: { name: 'DOUBLE POINTS', sub: 'For 30 seconds', glyph: '×2', t: 30 },
  ammo: { name: 'FULL AMMO', sub: 'Every gun and grenade refilled', glyph: '▮▮▮' }, blast: { name: 'CLEAN SWEEP', sub: 'Every zombie dropped', glyph: '✸' }, boards: { name: 'PATCH UP', sub: 'All windows boarded again', glyph: '▤' }
};
const BOX_GUNS = ['ak47', 'fal', 'scarh', 'g36', 'aug', 'famas', 'acr', 'mp7', 'vector', 'mac10', 'thompson', 'skorpion', 'm249', 'pkm', 'rpk', 'mg42', 'negev', 'aa12', 'spas12', 'm1014', 'svd', 'm82', 'l96', 'deagle', 'python', 'g18'];
const WONDER = 'storm';

function glyphTex(text, color, w = 128, h = 128, size = 84, bg = null) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.shadowColor = color; g.shadowBlur = 16; const lines = [].concat(text); lines.forEach((l, i) => { let s = Array.isArray(size) ? size[i] : size; g.font = `700 ${s}px Rajdhani, Arial, sans-serif`; const m = g.measureText(l).width; if (m > w * 0.88) { s *= (w * 0.88) / m; g.font = `700 ${s}px Rajdhani, Arial, sans-serif`; } g.fillText(l, w / 2, (h * (i + 0.5)) / lines.length + s * 0.05); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const bx = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z).toNonIndexed(), cy = (a, b, h, x = 0, y = 0, z = 0, s = 14) => new THREE.CylinderGeometry(a, b, h, s).translate(x, y, z).toNonIndexed();

// ---------------------------------------------------------------- one of the undead
let shared = 0;
class Zombie {
  constructor(z) {
    Object.assign(this, { z, game: z.game, name: 'Zombie', team: 'red', zombie: true, isPlayer: false, alive: false, prone: false, crouching: false, climbing: false, blind: 0, seeing: false, state: 'patrol', bodyScale: 1, pos: V(), vel: V(), lastKnown: V(), path: null, weapon: { name: 'Claws', gunId: '' }, kills: 0, deaths: 0, phase: 'gone', n: shared++, yaw: 0, aimPitch: 0, grounded: true, lastShotTime: -99, flash: { visible: false } });
    const q = this.game.quality; this.rig = new UndeadRig({ shadows: q.shadows && !q.mobile, low: q.mobile || q.low }); this.mesh = new THREE.Group(); this.mesh.add(this.rig.group); this.mesh.visible = false; this.game.scene.add(this.mesh); this.s = { speed: 0, reach: 0, swipe: -1, hand: 1, crawl: false, climb: 0, rise: -1 };
  }
  eyePosition(o) { return o.set(this.pos.x, this.pos.y + 1.7 * this.bodyScale - this.rig.drop, this.pos.z); }
  chestPosition(o) { return o.set(this.pos.x, this.pos.y + Math.max(0.22, 1.38 * this.bodyScale - this.rig.drop), this.pos.z); }
  investigate() {}
  wake(spot, kind, round) {
    const burner = kind === 'burner', brute = kind === 'brute';
    Object.assign(this, { alive: true, kind, crawl: false, crouching: false, win: spot.win || null, slot: 0, t: 0, swing: -1, cool: 0, blind: 0, far: 0, best: 1e9, hurtT: 0, inside: !spot.win, dieT: 0, grow: rnd(2, 9), phase: spot.rise ? 'rise' : 'walk' });
    this.bodyScale = brute ? 1.24 : rnd(0.95, 1.05); this.mesh.scale.set(this.bodyScale * (brute ? 1.16 : 1), this.bodyScale, this.bodyScale * (brute ? 1.16 : 1));
    this.maxHp = this.hp = healthFor(round) * (burner ? 0.55 : brute ? 6 : 1); this.dmg = brute ? 80 : burner ? 32 : 45;
    const r = Math.random() + round * 0.055; this.speed = burner ? rnd(4.4, 5.1) : brute ? rnd(1.7, 2.3) : r > 1.02 ? rnd(4.0, 4.9) : r > 0.72 ? rnd(2.3, 3.1) : rnd(0.95, 1.45);
    this.pos.set(spot.x, 0, spot.z); this.vel.set(0, 0, 0); this.yaw = Math.random() * 6; this.rig.reset(); this.rig.dress((Math.random() * 4) | 0, kind); this.rig.group.position.y = 0; Object.assign(this.s, { swipe: -1, climb: 0, crawl: false, rise: spot.rise ? 0 : -1 }); this.mesh.visible = true;
  }
  takeDamage(amount, headshot, def, from, attacker = null) {
    if (!this.alive) return false; const z = this.z;
    if (attacker) amount *= Math.max(1, this.maxHp / (this.kind === 'brute' ? 900 : 230)); else { if (z.timers.touch > 0 && this.kind !== 'brute') amount = this.hp + 1; if (headshot && z.has('eye')) amount *= 1.4; if (z.blasting) amount *= 2 + z.round * 0.22; }
    this.hp -= amount; this.rig.flinch(this.kind === 'brute' ? 0.25 : 1); this.hurtT = 0.16;
    if (this.hp <= 0) { this.die(headshot, from); return true; }
    if (!attacker) z.earn(HIT);
    if (z.blasting && !this.crawl && this.kind === '' && this.phase === 'chase') { this.crawl = this.crouching = true; this.speed = rnd(0.9, 1.4); }
    if (Math.random() < 0.3) z.voice(this, 'pain'); return false;
  }
  die(headshot, from) {
    const z = this.z; this.alive = false; this.phase = 'dead'; this.t = 0; if (headshot && this.kind !== 'brute') { this.rig.pop(); z.game.effects.blood(this.eyePosition(V()), V(0, 1, 0)); }
    const a = from ? Math.atan2(from.x - this.pos.x, from.z - this.pos.z) : 0; this.dir = this.crawl ? 1 : Math.cos(a - this.yaw - Math.PI) > 0 ? (Math.random() < 0.75 ? -1 : 1) : 1; if (this.win) this.leave(); z.voice(this, 'die');
    if (this.kind === 'burner') { z.burst(this.pos); }
    z.fell(this);
  }
  leave() { const w = this.win; if (!w) return; if (w.climber === this) w.climber = null; const i = w.queue.indexOf(this); if (i >= 0) w.queue.splice(i, 1); this.win = null; }
  face(x, z, dt, k = 7) { const want = Math.atan2(-(x - this.pos.x), -(z - this.pos.z)); let d = want - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += cl(d, -k * dt, k * dt); }
  go(x, z, dt, slow = 1) {
    const dx = x - this.pos.x, dz = z - this.pos.z, d = Math.hypot(dx, dz) || 1, sp = this.speed * slow * (this.blind > 0 ? 0.15 : 1) * (this.hurtT > 0 && this.kind !== 'brute' ? 0.45 : 1), k = 1 - Math.exp(-7 * dt), m = Math.min(sp, d / Math.max(dt, 0.001));
    this.vel.x += ((dx / d) * m - this.vel.x) * k; this.vel.z += ((dz / d) * m - this.vel.z) * k; this.face(x, z, dt);
  }
  slide(dt) { const p = this.game.physics; this.vel.y = Math.max(-12, this.vel.y - 20 * dt); const r = p.moveCharacter(this.pos, this.vel, dt, 0.32, this.crawl ? 0.8 : 1.7, 0.5, this.grounded); this.grounded = r.grounded; if (r.grounded) this.vel.y = 0; }
  update(dt) {
    const z = this.z, g = this.game, s = this.s; if (this.phase === 'gone') return; this.t += dt; this.hurtT -= dt; if (this.blind > 0) this.blind -= dt; if (this.cool > 0) this.cool -= dt;
    if (this.phase === 'dead') {
      this.rig.die(this.t, this.dir); this.mesh.position.set(this.pos.x, this.pos.y - Math.max(0, this.t - 3) * 0.45, this.pos.z); if (this.t > 4.2) { this.mesh.visible = false; this.phase = 'gone'; } return;
    }
    if ((this.grow -= dt) <= 0) { this.grow = rnd(3, 9); z.voice(this, this.speed > 3.5 ? 'scream' : 'groan'); }
    s.climb = 0; s.rise = -1; let reach = 0, move = true;
    if (this.phase === 'rise') { s.rise = cl(this.t / 1.9); move = false; if (this.t < 1.5 && Math.random() < dt * 22) g.effects.impact(V(this.pos.x + rnd(-0.4, 0.4), 0.05, this.pos.z + rnd(-0.4, 0.4)), V(0, 1, 0), 'dirt'); if (this.t > 1.9) this.phase = this.win ? 'walk' : 'chase'; this.vel.set(0, 0, 0); }
    else if (this.phase === 'walk') this.toWindow(dt);
    else if (this.phase === 'climb') { move = false; const w = this.win, k = cl(this.t / (this.speed > 3.5 ? 0.85 : 1.35)), a = 0.75 - 1.65 * k; this.pos.set(w.x + w.nx * a, Math.sin(k * Math.PI) * 0.62, w.z + w.nz * a); this.yaw = w.face; s.climb = Math.sin(k * Math.PI); if (k >= 1) { this.pos.y = 0; this.leave(); this.phase = 'chase'; this.inside = true; this.vel.set(0, 0, 0); this.best = 1e9; } }
    else reach = this.chase(dt);
    if (this.swing >= 0) {
      this.swing += dt / (this.kind === 'brute' ? 1.15 : 0.82); s.swipe = Math.min(1, this.swing); reach = 1;
      if (!this.struck && this.swing > 0.48) { this.struck = true; const v = this.victim, far = this.kind === 'brute' ? 2.0 : 1.65; if (v && v.alive && !v.down && flat(v.pos, this.pos) < far && Math.abs(v.pos.y - this.pos.y) < 1.7 && this.blind <= 0) z.claw(this, v); else g.audio.whoosh(0.4, this.pos); }
      if (this.swing >= 1) { this.swing = -1; s.swipe = -1; this.cool = 0.35; }
    }
    if (move) this.slide(dt);
    s.speed = Math.hypot(this.vel.x, this.vel.z) / this.bodyScale; s.reach = reach; s.crawl = this.crawl; this.rig.update(dt, s); this.mesh.position.copy(this.pos); this.mesh.rotation.y = this.yaw;
  }
  hit(v) { this.swing = 0; this.struck = false; this.victim = v; this.s.hand = Math.random() < 0.5 ? -1 : 1; this.z.voice(this, 'attack'); }
  toWindow(dt) {
    const w = this.win, z = this.z; if (!w.queue.includes(this)) w.queue.push(this);
    if (w.yard && z.open.has('yard') && z.people().some((p) => p.alive && !p.down && p.pos.z < -14.6)) { this.leave(); this.phase = 'chase'; return; }
    const i = w.queue.indexOf(this), side = [0, -0.62, 0.62][i % 3], back = 0.78 + ((i / 3) | 0) * 0.85, tx = w.x + w.nx * back + (w.nx ? 0 : side), tz = w.z + w.nz * back + (w.nz ? 0 : side), d = Math.hypot(tx - this.pos.x, tz - this.pos.z);
    if (d > 0.4) { this.go(tx, tz, dt); if (d < 1.6 && this.t > 25) this.pos.set(tx, 0, tz); }
    else { this.vel.x *= 0.8; this.vel.z *= 0.8; this.face(w.x, w.z, dt); }
    if (i < 3 && d < 0.75) {
      if (w.boards > 0) { const p = z.people().find((q) => q.alive && !q.down && flat(q.pos, this.pos) < 1.75); if (this.swing < 0 && this.cool <= 0 && p) this.hit(p); else if (this.swing < 0 && w.pull <= 0) { w.pull = Math.max(0.45, 1.5 - z.round * 0.05); this.hit(null); this.struck = true; z.tear(w); } }
      else if (!w.climber && this.swing < 0) { w.climber = this; this.phase = 'climb'; this.t = 0; }
    }
  }
  chase(dt) {
    const z = this.z, n = z.flow; let tgt = null, bd = 1e9; for (const p of z.people()) { if (!p.alive || p.down) continue; const d = flat(p.pos, this.pos) + Math.abs(p.pos.y - this.pos.y); if (d < bd) { bd = d; tgt = p; } }
    if (!tgt) { this.vel.x *= 0.9; this.vel.z *= 0.9; return 0; }
    const range = this.kind === 'brute' ? 1.75 : 1.35;
    if (bd < range && this.blind <= 0) { this.vel.x *= 0.75; this.vel.z *= 0.75; this.face(tgt.pos.x, tgt.pos.z, dt, 9); if (this.swing < 0 && this.cool <= 0) this.hit(tgt); this.far = 0; return 1; }
    const nav = this.game.ai.nav, k = nav.nearest(this.pos.x, this.pos.z, this.pos.y), slow = this.swing >= 0 ? 0.45 : 1;
    if (bd < 3.2 && (n.dist[k] < 5.5)) this.go(tgt.pos.x, tgt.pos.z, dt, slow);
    else if (k >= 0 && n.next[k] >= 0) { let q = n.next[k]; if (n.next[q] >= 0) { const e = nav.pos(n.next[q], z._a); if (nav.segmentWalkable(this.pos.x, this.pos.z, this.pos.y, e.x, e.z)) q = n.next[q]; } const e = nav.pos(q, z._a), j = (this.n % 5 - 2) * 0.12; this.go(e.x + j, e.z - j, dt, slow); }
    else this.go(tgt.pos.x, tgt.pos.z, dt, slow);
    // someone who gets nowhere for a while is sent round again
    const left = k >= 0 && n.dist[k] < 1e8 ? n.dist[k] : 99; if (left < this.best - 0.8 || left < 4) { this.best = left; this.far = 0; } else this.far += dt; if (left > this.best + 5) this.best = left;
    if (this.far > (left > 98 ? 4 : 11)) z.recycle(this);
    return bd < 9 ? 1 : 0.55;
  }
}

// ---------------------------------------------------------------- the mode
export class Zombies {
  constructor(game, group) {
    this.game = game; const g = game; this.root = new THREE.Group(); group.add(this.root); this._a = V(); this._b = V();
    Object.assign(this, { noKillScore: true, noRespawn: true, clock: undefined, prompt: '', canUse: false, over: 0, round: 0, points: START_POINTS, spent: 0, left: 0, spawnT: 0, breakT: 4, timers: { touch: 0, double: 0 }, perks: new Set(), power: false, drops: [], open: new Set(['lobby']), knifeDamage: 150, knifePoints: KNIFE, useT: 0, using: null, flowT: 0, blasting: false, dropsMade: 0, kills: 0, arcs: [], noKillStreak: true, bodies: [], held: false, time: 0, killsSinceXp: 0, voiceT: 0, wonders: 0 });
    g.modes.noBotGrenades = true; g.teamScore = g.enemyScore = 0; g.matchTime = 9999; g.noXp = false;
    warmUndead(g.quality.mobile || g.quality.low);
    this.max = g.quality.mobile || g.quality.low ? 14 : 22; for (let i = 0; i < this.max; i++) { const b = new Zombie(this); this.bodies.push(b); g.ai.bots.push(b); g.ai.enemies.push(b); }
    this.closed = []; this.windows = SITE.windows.map((w) => ({ ...w, boards: BOARDS, pull: 0, queue: [], climber: null, face: Math.atan2(w.nx, w.nz), pos: V(w.x - w.nx * 0.9, 0, w.z - w.nz * 0.9), k: new Array(BOARDS).fill(1), last: 0 }));
    this.mats = { plank: new THREE.MeshStandardMaterial({ color: 0x6d5236, roughness: 0.9 }), dark: new THREE.MeshStandardMaterial({ color: 0x1d1f22, roughness: 0.55, metalness: 0.5 }), chalk: new THREE.MeshBasicMaterial({ color: 0xd8e4ea, transparent: true, opacity: 0.62, fog: true }), glow: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.25, 1.5, 2.6) }), brass: new THREE.MeshStandardMaterial({ color: 0x8a6a34, roughness: 0.4, metalness: 0.8 }) };
    this.makeBoards(); this.makeDoors(); this.makeWall(); this.makeMachines(); this.makeBox(); this.makeForge(); this.makeTrap(); this.makeStorm();
    this.flow = { dist: new Float32Array(g.ai.nav.valid.length), next: new Int32Array(g.ai.nav.valid.length) }; this.field();
    // everyone starts together in the lobby with a sidearm
    const p = g.player, st = SITE.start; p.reset({ x: st[0][0], z: st[0][1], yaw: 0 }); p.down = false; g.ai.allies.forEach((b, i) => { const s = st[(i + 1) % st.length]; b.spawn({ x: s[0], z: s[1], yaw: 0 }); this.home(b); }); if (p.body) p.buildBody();
    g.weapons.tune = (d, s) => this.tune(d, s); g.weapons.setLoadout(this.build('m1911')); g.gear.refill(); g.gear.tacs = 1;
    this.el = document.getElementById('zm'); this.el.classList.remove('hidden'); document.getElementById('hud').classList.add('zmode'); this.paint(true);
  }
  people() { return (this._people ||= [this.game.player, ...this.game.ai.allies]); }
  has(id) { return this.perks.has(id); }
  perkOn(id) { return id === 'quickfix' ? this.has('wind') : id === 'marathon' || id === 'lightweight' ? this.has('stride') : id === 'silence'; }
  hurt(n) { return this.has('iron') ? n * 0.42 : n; }
  build(id) { const b = this.game.getBuild(id) || defaultBuild(id); return b; }
  home(b) { b.hp = 100 + this.round * 12; }
  tune(d, s) {
    if (s.mk) { d.damage *= 2.3; if (d.minDamage) d.minDamage *= 2.3; if (d.mag > 2) d.mag = Math.round(d.mag * 1.5); d.reserve = Math.round(d.reserve * 1.6); d.name = `${d.name} Mk II`; }
    if (s.storm) { Object.assign(d, { name: s.mk ? 'Storm Coil Mk II' : 'Storm Coil', damage: s.mk ? 2600 : 1100, minDamage: s.mk ? 2600 : 1100, rpm: 150, mode: 'semi', mag: s.mk ? 16 : 10, reserve: s.mk ? 80 : 50, pellets: 1, hipSpread: 0.6, tracerEvery: 1, tracerAll: true, quiet: true, bolt: false, pump: false }); d.onHit = (at, bot) => this.chain(at, bot, s.mk); d.beam = 0x5fd8ff; }
    else d.reserve = Math.round(d.reserve * 1.35);
    if (this.has('quick')) { for (const k of ['reload', 'reloadEmpty', 'reloadStart', 'reloadPer', 'reloadEnd']) if (d[k]) d[k] *= 0.5; d.swapTime *= 0.6; }
    if (this.has('twin')) { d.rpm *= 1.25; d.damage *= 1.3; if (d.minDamage) d.minDamage *= 1.3; if (d.boltTime) d.boltTime *= 0.7; }
    if (this.has('eye')) { d.hipSpread *= 0.55; d.recoilV *= 0.75; d.recoilH *= 0.75; d.adsTime *= 0.8; }
    return d;
  }

  // ------------------------------------------------------------ building the pieces
  mesh(parts, mat, parent = this.root) { const m = new THREE.Mesh(parts.length > 1 ? mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p))) : parts[0], mat); (this.trash ||= []).push(m.geometry); m.castShadow = m.receiveShadow = this.game.quality.shadows; parent.add(m); return m; }
  makeBoards() {
    const n = this.windows.length * BOARDS, geo = new THREE.BoxGeometry(2.25, 0.17, 0.045); this.boards = new THREE.InstancedMesh(geo, this.mats.plank, n); this.boards.castShadow = this.boards.receiveShadow = true; this.boards.frustumCulled = false; this.root.add(this.boards);
    this.nails = this.windows.map((w, i) => Array.from({ length: BOARDS }, (_, j) => ({ y: 1.17 + j * 0.175 + ((i * 7 + j * 13) % 5) * 0.012, tilt: (((i * 31 + j * 17) % 9) / 8 - 0.5) * 0.34, out: j % 2 ? -0.17 : -0.215 }))); this.windows.forEach((w) => this.placeBoards(w));
  }
  placeBoards(w) {
    const i = this.windows.indexOf(w), m = this._m ||= new THREE.Matrix4(), q = this._q ||= new THREE.Quaternion(), e = this._e ||= new THREE.Euler(), p = this._a, s = this._b, t = [-w.nz, w.nx];
    for (let j = 0; j < BOARDS; j++) { const b = this.nails[i][j], k = w.k[j], f = 1 - k; p.set(w.x + w.nx * (b.out + f * 1.3) + t[0] * f * 0.5, k > 0.02 ? b.y * k + 0.04 - f * f * 0.3 + Math.sin(f * 3.1) * 0.5 : -1, w.z + w.nz * (b.out + f * 1.3) + t[1] * f * 0.5); if (p.y < 0.03 && k > 0.02) p.y = 0.03; e.set(f * 2.1, w.nx ? Math.PI / 2 : 0, b.tilt + f * 1.4 * (j % 2 ? 1 : -1), 'YXZ'); s.setScalar(k > 0.02 ? 1 : 0.0001); m.compose(p, q.setFromEuler(e), s); this.boards.setMatrixAt(i * BOARDS + j, m); }
    this.boards.instanceMatrix.needsUpdate = true; w.moving = w.k.some((k, j) => k !== (j < w.boards ? 1 : 0));
  }
  tear(w) { if (w.boards <= 0) return; w.boards--; w.moving = true; this.game.audio.crate(V(w.x, 1.5, w.z)); }
  makeDoors() {
    const nav = this.game.ai.nav, A = V(), C = V();
    this.doors = SITE.doors.map((d) => {
      const gr = new THREE.Group(); gr.position.set(d.x, 0, d.z); if (!d.ax) gr.rotation.y = Math.PI / 2; this.root.add(gr); const parts = []; for (let i = 0; i < 9; i++) { const b = bx(2.4, 0.2, 0.07); b.rotateZ(((i * 37) % 11) / 11 * 0.5 - 0.25); b.translate(0, 0.2 + i * 0.27, i % 2 ? 0.16 : 0.24); parts.push(b); } for (const s of [-1, 1]) { const b = bx(0.2, 2.9, 0.08); b.rotateZ(s * 0.62); b.translate(0, 1.3, 0.3 * s); parts.push(b); } parts.push(bx(1.1, 0.9, 0.6, -0.45, 0.45, -0.02), bx(0.8, 0.7, 0.55, 0.5, 0.35, 0), bx(0.7, 0.6, 0.5, -0.1, 1.2, 0)); this.mesh(parts, this.mats.plank, gr);
      const o = { ...d, gr, kind: 'door', pos: V(d.x, 0, d.z), box: this.game.physics.addBox(d.x - (d.ax ? 1.12 : 0.2), 0, d.z - (d.ax ? 0.2 : 1.12), d.x + (d.ax ? 1.12 : 0.2), 2.6, d.z + (d.ax ? 0.2 : 1.12), { type: 'wall' }), cut: [], shut: true };
      // routes through a shut door are cut, and put back when it opens
      for (const k of nav.validList) { nav.pos(k, A); if (Math.abs(A.x - d.x) > 3 || Math.abs(A.z - d.z) > 3) continue; const nb = nav.neighbors[k]; if (!nb) continue; const keep = []; for (let q = 0; q < nb.length; q += 2) { nav.pos(nb[q], C); const a = d.ax ? A.z - d.z : A.x - d.x, b = d.ax ? C.z - d.z : C.x - d.x; if (a * b <= 0 && Math.abs((d.ax ? (A.x + C.x) / 2 - d.x : (A.z + C.z) / 2 - d.z)) < 1.4) continue; keep.push(nb[q], nb[q + 1]); } if (keep.length !== nb.length) { o.cut.push([k, nb.filter((_, i) => { const q = i - (i % 2); return !keep.some((v, j) => j % 2 === 0 && v === nb[q]); })]); nav.neighbors[k] = keep; } }
      return o;
    });
  }
  openDoor(d) {
    if (!d.shut) return; d.shut = false; d.t = 0; d.box.active = false; const nav = this.game.ai.nav; for (const [k, l] of d.cut) nav.neighbors[k] = nav.neighbors[k].concat(l); d.cut = []; this.game.audio.crate(d.pos); this.flowT = 0; this.reach();
  }
  // rooms you can walk to from the lobby through open doors
  reach() { const o = new Set(['lobby']); for (let n = 0; n < 8; n++) for (const d of this.doors) if (!d.shut && (o.has(d.a) || o.has(d.b))) { o.add(d.a); o.add(d.b); } const fresh = [...o].filter((r) => !this.open.has(r)); this.open = o; if (fresh.length && this.round) this.game.hud.notify(SITE.names[fresh[0]].toUpperCase(), 'New area open', 2); }
  makeWall() {
    this.buys = SITE.guns.map((s) => {
      const gr = new THREE.Group(); gr.position.set(s.x, 1.45, s.z); gr.rotation.y = (s.r * Math.PI) / 2; this.root.add(gr);
      if (s.id === 'frag') { for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new THREE.CircleGeometry(0.09, 16), this.mats.chalk); m.position.set((i - 1) * 0.26, 0, 0.03); gr.add(m); } } else { const m = soldierGun(s.id, true).body.clone(); m.traverse((o) => { if (o.isMesh) { o.material = this.mats.chalk; o.castShadow = o.receiveShadow = false; } }); const hold = new THREE.Group(); m.rotation.y = Math.PI / 2; hold.add(m); hold.scale.set(1.35, 1.35, 0.06); const c = new THREE.Box3().setFromObject(hold).getCenter(V()); hold.position.set(-c.x, -c.y, 0.03 - c.z); gr.add(hold); }
      return { ...s, kind: 'gun', pos: V(s.x, 0, s.z) };
    });
    const b = SITE.blade, gr = new THREE.Group(); gr.position.set(b.x, 1.5, b.z); gr.rotation.y = (b.r * Math.PI) / 2; this.root.add(gr); const sh = new THREE.Shape([[-0.42, -0.03], [-0.12, -0.03], [0.4, -0.07], [0.46, 0.05], [-0.12, 0.05], [-0.42, 0.03]].map((q) => new THREE.Vector2(...q))); gr.add(new THREE.Mesh(new THREE.ShapeGeometry(sh).translate(0, 0, 0.03), this.mats.chalk)); this.buys.push({ ...b, kind: 'blade', pos: V(b.x, 0, b.z) });
  }
  makeMachines() {
    this.machines = SITE.perks.map((s) => {
      const P = ZPERKS[s.id], gr = new THREE.Group(), col = new THREE.Color(P.color); gr.position.set(s.x, 0, s.z); gr.rotation.y = (s.r * Math.PI) / 2; this.root.add(gr);
      this.mesh([bx(0.98, 1.75, 0.66, 0, 0.98, 0), bx(1.06, 0.12, 0.76, 0, 0.06, 0), bx(1.06, 0.1, 0.76, 0, 1.9, 0), bx(0.5, 0.36, 0.1, 0, 0.62, 0.34)], new THREE.MeshStandardMaterial({ color: col.clone().multiplyScalar(0.45), roughness: 0.42, metalness: 0.45 }), gr);
      this.mesh([cy(0.05, 0.05, 1.78, -0.5, 0.98, 0.34), cy(0.05, 0.05, 1.78, 0.5, 0.98, 0.34), bx(0.3, 0.05, 0.12, 0, 0.5, 0.4), cy(0.36, 0.4, 0.16, 0, 2.02, 0)], this.mats.brass, gr);
      const lit = new THREE.MeshBasicMaterial({ map: glyphTex([P.glyph, ...P.name.toUpperCase().split(' ')], '#fff6dc', 256, 300, [130, 52, 52], P.color) }), face = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.98), lit); face.position.set(0, 1.32, 0.336); gr.add(face); const halo = new THREE.Sprite(new THREE.SpriteMaterial({ color: col, map: this.haloTex(), blending: THREE.AdditiveBlending, transparent: true, opacity: 0.35, depthWrite: false })); halo.scale.setScalar(2.4); halo.position.set(0, 1.4, 0.55); gr.add(halo);
      return { ...s, kind: 'perk', pos: V(s.x, 0, s.z), lit, halo, P };
    }); this.showPower();
  }
  haloTex() { if (this.halo) return this.halo; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(0.4, 'rgba(255,255,255,.28)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return (this.halo = new THREE.CanvasTexture(c)); }
  showPower() { for (const m of this.machines) { const on = this.power || m.P.free; m.lit.color.setScalar(on ? 1.5 : 0.1); m.halo.visible = on; } }
  makeBox() {
    this.crateG = new THREE.Group(); this.root.add(this.crateG); this.mesh([bx(1.9, 0.62, 0.78, 0, 0.33, 0), bx(1.98, 0.08, 0.86, 0, 0.05, 0)], this.mats.plank, this.crateG); this.lid = new THREE.Group(); this.lid.position.set(0, 0.66, -0.39); this.crateG.add(this.lid); this.mesh([bx(1.94, 0.12, 0.82, 0, 0.06, 0.41)], this.mats.plank, this.lid); this.mesh([bx(0.1, 0.66, 0.8, -0.7, 0.33, 0), bx(0.1, 0.66, 0.8, 0.7, 0.33, 0)].map((g) => g.scale(1, 1, 1.02)), this.mats.brass, this.crateG);
    const t = new THREE.MeshBasicMaterial({ map: glyphTex('? ✦ ?', '#7fe4ff', 512, 128, 110), transparent: true, color: new THREE.Color(1.6, 1.6, 1.6), depthWrite: false }), f = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.34), t); f.position.set(0, 0.36, 0.405); this.crateG.add(f);
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.75, 26, 16, 1, true).translate(0, 13.4, 0), new THREE.MeshBasicMaterial({ color: 0x3fb8ff, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false, fog: false })); this.crateG.add(this.beam); this.shown = new THREE.Group(); this.crateG.add(this.shown); this.box = { kind: 'box', pos: V(), state: 'idle', t: 0, uses: 0, spot: 0 }; this.moveBox(1);
  }
  moveBox(i) { const s = SITE.boxes[i], b = this.box; b.spot = i; b.uses = 0; b.state = 'idle'; b.pos.set(s.x, 0, s.z); this.crateG.position.set(s.x, 0, s.z); this.crateG.rotation.y = (s.r * Math.PI) / 2; this.crateG.visible = true; this.showGun(null); }
  showGun(id) { if (this.shownId === id) return; this.shownId = id; this.shown.clear(); if (!id) return; if (id === 'raven') { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.ravenTex ||= glyphTex('✖', '#ff5a4a') })); s.scale.setScalar(0.6); this.shown.add(s); return; } const m = soldierGun(id === WONDER ? 'p90' : id, true).body.clone(); m.rotation.y = Math.PI / 2; if (id === WONDER) m.traverse((o) => { if (o.isMesh) o.material = this.mats.glow; }); this.shown.add(m); }
  makeForge() {
    const s = SITE.forge, gr = new THREE.Group(); gr.position.set(s.x, 0, s.z); this.root.add(gr); this.mesh([bx(2.3, 1.0, 1.1, 0, 0.5, 0), bx(2.5, 0.14, 1.25, 0, 1.05, 0), bx(0.4, 2.6, 0.9, -1.05, 1.3, 0), bx(0.4, 2.6, 0.9, 1.05, 1.3, 0), bx(2.6, 0.4, 1.0, 0, 2.7, 0)], this.mats.dark, gr); this.mesh([cy(0.16, 0.16, 2.1, 0, 2.2, 0).rotateZ(0), cy(0.24, 0.3, 0.3, 0, 1.4, 0), cy(0.09, 0.09, 2.4, -1.05, 1.4, 0.5), cy(0.09, 0.09, 2.4, 1.05, 1.4, 0.5)], this.mats.brass, gr);
    const lit = new THREE.MeshBasicMaterial({ map: glyphTex('THE FORGE', '#ffb35a', 512, 90, 78), transparent: true }), f = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.32), lit); f.position.set(0, 2.7, 0.51); gr.add(f); this.coil = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.045, 8, 28).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.0, 0.25) })); this.coil.position.set(0, 1.5, 0); gr.add(this.coil); this.forge = { kind: 'forge', pos: V(s.x, 0, s.z + 0.4), t: 0, state: 'idle', lit };
    const w = SITE.power, sw = new THREE.Group(); sw.position.set(w.x, 1.4, w.z); sw.rotation.y = (w.r * Math.PI) / 2; this.root.add(sw); this.mesh([bx(0.6, 0.85, 0.12, 0, 0, 0.06), bx(0.12, 0.5, 0.03, 0, 0, 0.13)], this.mats.dark, sw); this.lever = this.mesh([bx(0.05, 0.36, 0.05, 0, 0.18, 0), bx(0.24, 0.06, 0.06, 0, 0.36, 0)], new THREE.MeshStandardMaterial({ color: 0xc23a2a, roughness: 0.4 }), sw); this.lever.position.set(0, 0, 0.17); this.lever.rotation.x = 0.5; this.switch = { kind: 'power', pos: V(w.x, 0, w.z) };
  }
  makeTrap() {
    const s = SITE.trap, n = 7 * 9, geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); this.sparks = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: new THREE.Color(0.9, 2.2, 3.4), transparent: true })); this.sparks.frustumCulled = false; this.sparks.visible = false; this.root.add(this.sparks); this.trapLight = new THREE.PointLight(0x7fd8ff, 0, 9, 2); this.trapLight.position.set(s.x, 1.6, s.z); this.root.add(this.trapLight);
    const gr = new THREE.Group(); gr.position.set(s.sx, 1.35, s.sz); this.root.add(gr); this.mesh([bx(0.32, 0.46, 0.1)], this.mats.dark, gr); this.trapLamp = this.mesh([cy(0.045, 0.045, 0.05, 0, 0, 0).rotateX(Math.PI / 2).translate(0, 0.12, 0.06)], new THREE.MeshBasicMaterial({ color: 0x441111 }), gr); this.trap = { kind: 'trap', pos: V(s.sx, 0, s.sz), on: 0, cool: 0 };
  }
  makeStorm() { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(8 * 8 * 6), 3)); this.bolt = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: new THREE.Color(0.8, 2.4, 3.6), transparent: true })); this.bolt.frustumCulled = false; this.bolt.visible = false; this.root.add(this.bolt); this.boltT = 0; }
  zigzag(attr, at, a, b, n, amp) { const P = V().copy(a), Q = V(); for (let i = 1; i <= n; i++) { Q.lerpVectors(a, b, i / n); if (i < n) { Q.x += rnd(-amp, amp); Q.y += rnd(-amp, amp); Q.z += rnd(-amp, amp); } attr.setXYZ(at++, P.x, P.y, P.z); attr.setXYZ(at++, Q.x, Q.y, Q.z); P.copy(Q); } return at; }
  // lightning that jumps from the first one hit to others close by
  chain(at, first, mk) {
    if (this.chaining) return; this.chaining = true; const g = this.game, A = this.bolt.geometry.attributes.position; let from = at.clone(), n = 0, i = 0; const hit = new Set([first]); A.array.fill(0); g.effects.flashAt(at, 6, 0.12, 0x7fd8ff, 9); g.audio.zap(at);
    while (n < (mk ? 8 : 5)) { let b = null, bd = 4.2; for (const z of this.bodies) { if (!z.alive || hit.has(z)) continue; const d = z.chestPosition(this._a).distanceTo(from); if (d < bd) { bd = d; b = z; } } if (!b) break; hit.add(b); const to = b.chestPosition(V()); i = this.zigzag(A, i, from, to, 8, 0.16); from = to; n++; if (b.takeDamage(mk ? 2600 : 1100, false, null, at)) g.onBotKilled(b, { headshot: false, weapon: 'Storm Coil', distance: 1 }); }
    A.needsUpdate = true; this.bolt.visible = n > 0; this.boltT = 0.14; this.chaining = false;
  }

  // ------------------------------------------------------------ money, kills, drops
  earn(n) { n *= this.timers.double > 0 ? 2 : 1; this.points += n; this.total = (this.total || 0) + n; this.game.stats.score += n; this.gained = (this.gained || 0) + n; this.gainT = 0.9; }
  pay(n) { if (this.points < n) { this.game.audio.deny(); return false; } this.points -= n; this.game.audio.buy(); return true; }
  // called by the game for every kill of yours
  onKill(b, info) {
    const g = this.game, st = g.stats; st.kills++; this.kills++; g.profile.data.zmKills = (g.profile.data.zmKills || 0) + 1; if (info.headshot) st.headshots++; g.streak++; st.bestStreak = Math.max(st.bestStreak, g.streak);
    const knife = info.weapon === 'Knife'; this.earn(info.nuke ? 0 : knife ? this.knifePoints : info.headshot ? HEAD : KILL); g.lastKillTime = g.time;
    if (b.kind === 'brute') { this.earn(440); g.hud.medal('Brute Down', 500); }
    const xp = b.kind === 'brute' ? 150 : info.headshot ? 25 : 15; g.awardXp(xp); if (g.challenges) g.challenges.kill({ zombie: true, ...info });
    const id = info.gunId || Object.keys(GUNS).find((k) => GUNS[k].name === info.weapon); if (id && ++this.killsSinceXp % 4 === 0) { const got = g.profile.addGunKill(id); if (info.headshot) got.push(...g.profile.addGunHead(id)); if (got.length) g.hud.notify('WEAPON UNLOCK', `${GUNS[id].name}: ${got.join(', ')}`, 3, 'streak'); }
  }
  onBotKill(killer) { killer.kills = (killer.kills || 0) + 1; }
  fell(b) {
    // the last burner always leaves ammo; the rest now and then leave something
    const last = this.left <= 0 && !this.bodies.some((z) => z.alive), here = b.inside || b.phase === 'chase', P = POWERUPS;
    if (this.burners) { if (last) this.drop(here ? b.pos : V(0, 0, 9), 'ammo'); return; }
    if (this.dropsMade < 4 && here && this.drops.length < 4 && (Math.random() < 0.032 || (this.total || 0) > (this.nextDrop ||= 2200))) { if (this.total > this.nextDrop) this.nextDrop = this.total + 2400 + this.round * 350; this.dropsMade++; const bag = this.bag && this.bag.length ? this.bag : (this.bag = Object.keys(P).sort(() => Math.random() - 0.5)); this.drop(b.pos, bag.pop()); }
  }
  drop(at, id) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: (this.dropTex ||= {})[id] ||= glyphTex(POWERUPS[id].glyph, '#8dffb0'), color: new THREE.Color(1.5, 1.8, 1.5), fog: false })), h = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.haloTex(), color: 0x3dff7a, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.55, depthWrite: false })); s.scale.setScalar(0.72); h.scale.setScalar(1.7); const gr = new THREE.Group(); gr.add(h, s); gr.position.set(at.x, 1.1, at.z); this.root.add(gr); this.drops.push({ id, gr, t: 28, pos: V(at.x, 0, at.z) }); this.game.audio.sparkle(gr.position); }
  take(d) {
    const g = this.game, P = POWERUPS[d.id]; g.hud.notify(P.name, P.sub, 2.4, 'streak'); g.audio.power(); if (P.t) this.timers[d.id] = P.t;
    if (d.id === 'ammo') { for (const s of g.weapons.slots) { s.reserve = s.def.reserve; if (s.reloadTimer <= 0) s.mag = s.def.mag; } g.gear.frags = g.gear.fragMax; g.gear.tacs = Math.max(1, g.gear.tacs); }
    if (d.id === 'boards') { for (const w of this.windows) { w.boards = BOARDS; w.moving = true; } this.earn(200); }
    if (d.id === 'blast') { g.effects.flashAt(g.player.pos, 20, 0.4, 0xfff0c0, 40); g.player.addShake(1); this.earn(400); let i = 0; for (const b of this.bodies) if (b.alive && b.kind !== 'brute') { b.hp = 0; b.die(i++ % 3 === 0, null); this.onKill(b, { nuke: true, weapon: 'Sweep' }); } }
  }
  burst(p) { const g = this.game, at = V(p.x, 0.6, p.z); g.effects.explosion(at); g.audio.explosion(at); for (const q of this.people()) if (q.alive && !q.down && flat(q.pos, p) < 2.3) { if (q.isPlayer !== false && q === g.player) g.player.takeDamage(28, at, 'Burner'); else if (q.takeDamage(18, false, null, at, this.bodies[0])) this.allyDown(q); } }
  claw(z, v) { const g = this.game; g.audio.claw(z.pos); if (v === g.player) { g.player.takeDamage(z.dmg, z.pos, 'Zombie'); g.player.addShake(0.35); } else { if (v.takeDamage(z.dmg * 0.55, false, null, z.pos, z)) this.allyDown(v); } }
  voice(z, k) { const t = this.game.time; if (k !== 'attack' && k !== 'die' && t < this.voiceT) return; this.voiceT = t + 0.22; if (z.pos.distanceTo(this.game.player.pos) < 26) this.game.audio.undead(z.eyePosition(this._a), k, z.kind === 'brute' ? 0.62 : 0.85 + (z.n % 7) * 0.07); }

  // ------------------------------------------------------------ going down and getting up
  // true when the hit only knocks you down
  onDown() {
    const g = this.game, p = g.player; if (p.down) return true; g.stats.deaths++; const self = this.has('wind') && this.winds !== 0, mates = g.ai.allies.some((b) => b.alive);
    p.down = true; p.downT = BLEED; p.upT = 0; p.selfUp = self ? 9 : 0; p.health = 1; p.lieDown(); this.perks.clear(); g.weapons.retune(); g.streak = 0; g.audio.downed(); g.hud.setScope(null);
    if (!self && !mates) { this.end(); return true; }
    if (self) this.winds = (this.winds ?? 3) - 1; g.hud.notify('YOU ARE DOWN', self ? 'Second Wind will get you back up' : 'A teammate has to reach you', 3, 'bad'); return true;
  }
  getUp() { const g = this.game, p = g.player; p.down = false; p.health = 100; p.spawnProtect = 2.2; p.standUp(); g.hud.setUse('', -1); g.audio.power(); g.hud.notify('BACK ON YOUR FEET', '', 1.8, 'streak'); for (const b of this.bodies) if (b.alive && b.phase === 'chase' && flat(b.pos, p.pos) < 3) b.blind = 1.4; }
  allyDown(b) { b.downT = BLEED; b.upT = 0; this.game.hud.notify(`${b.name.toUpperCase()} IS DOWN`, 'Hold use next to them to help', 2.6, 'bad'); }
  end() { if (this.over) return; this.over = 4.2; const g = this.game; g.hud.notify('YOU WERE OVERRUN', `You survived ${Math.max(0, this.round - 1)} round${this.round === 2 ? '' : 's'}`, 4, 'bad'); g.audio.sting('lose'); }

  // ------------------------------------------------------------ rounds
  nextRound() {
    const g = this.game; this.round++; this.burners = this.round > 4 && (this.round - 5) % 6 === 0; this.left = Math.round(countFor(this.round, 1 + g.ai.allies.length) * (this.burners ? 0.6 : 1)); this.brutes = !this.burners && this.round >= 8 ? 1 + ((this.round - 8) / 4 | 0) : 0; this.spawnT = 2.2; this.dropsMade = 0; g.gear.frags = Math.min(g.gear.fragMax = 4, g.gear.frags + 2);
    g.hud.notify(this.burners ? 'BURNER ROUND' : `ROUND ${this.round}`, this.burners ? 'They are fast and they explode' : this.round === 1 ? 'Hold the windows. Earn points. Survive.' : '', 3, this.burners ? 'bad' : 'round'); g.audio.sting(this.burners ? 'burner' : 'round'); if (this.round > 1) { g.awardXp(Math.min(1500, 120 * (this.round - 1))); if (g.challenges) g.challenges.note('zround', this.round - 1); }
    for (const b of g.ai.allies) if (!b.alive && !(b.downT > 0)) { const s = SITE.start[1 + (g.ai.allies.indexOf(b) % 3)]; b.spawn({ x: s[0], z: s[1], yaw: 0 }); this.home(b); }
  }
  spots() {
    const g = this.game, live = this.people().filter((p) => p.alive && !p.down), near = live.length ? pick(live) : g.player, out = []; let sum = 0;
    const add = (o, x, z) => { const d = Math.hypot(near.pos.x - x, near.pos.z - z), w = 1 / Math.pow(3 + d, 1.7); sum += w; out.push([o, w]); };
    for (const w of this.windows) if (this.open.has(w.room) && w.queue.length < 7) add(w, w.x, w.z); if (this.open.has('yard')) for (const r of SITE.risers) add(r, r.x, r.z);
    let k = Math.random() * sum; for (const [o, w] of out) if ((k -= w) <= 0) return o; return out.length ? out[0][0] : this.windows[0];
  }
  place(b, kind) {
    const s = this.spots(); if (!s.queue) { b.wake({ x: s.x + rnd(-1, 1), z: s.z + rnd(-0.6, 0.6), rise: true }, kind, this.round); return; }
    if (s.yard) { b.wake({ x: s.x + rnd(-1.6, 1.6), z: s.z - rnd(3.6, 5.2), rise: true, win: s }, kind, this.round); return; }
    const d = rnd(6.5, 8.6), a = rnd(-3, 3); b.wake({ x: cl(s.x + s.nx * d + (s.nx ? 0 : a), -30, 30), z: s.z + s.nz * d + (s.nz ? 0 : a), win: s }, kind, this.round);
  }
  recycle(b) { const hp = b.hp, sp = b.speed, c = b.crawl; b.leave(); this.place(b, b.kind); b.hp = hp; b.speed = sp; b.crawl = b.crouching = c; }
  spawn(dt) {
    if (this.left <= 0 || (this.spawnT -= dt) > 0) return; const b = this.bodies.find((z) => z.phase === 'gone'), live = this.bodies.filter((z) => z.alive).length; if (!b || live >= this.max - 2) { this.spawnT = 0.4; return; }
    let kind = this.burners ? 'burner' : ''; if (this.brutes > 0 && Math.random() < 0.18) { this.brutes--; kind = 'brute'; } this.left--; this.place(b, kind); this.spawnT = Math.max(0.18, 1.9 * Math.pow(0.92, this.round)) * rnd(0.7, 1.4);
  }
  // distance to the nearest living person from everywhere, for the whole horde at once
  field() {
    const nav = this.game.ai.nav, { dist, next } = this.flow, q = this._queue ||= []; q.length = 0; dist.fill(1e9); next.fill(-1); for (const p of this.people()) { if (!p.alive || p.down) continue; const k = nav.nearest(p.pos.x, p.pos.z, p.pos.y); if (k >= 0) { dist[k] = 0; q.push(k); } }
    for (let i = 0; i < q.length && i < 40000; i++) { const k = q[i], nb = nav.neighbors[k]; if (!nb) continue; const d0 = dist[k]; for (let j = 0; j < nb.length; j += 2) { const c = nb[j + 1]; if (c > 1.5) continue; const n = nb[j], d = d0 + c; if (d < dist[n] - 0.01) { dist[n] = d; next[n] = k; q.push(n); } } }
  }

  // ------------------------------------------------------------ buying and using
  things() { return (this._things ||= [...this.doors, ...this.buys, ...this.machines, this.box, this.forge, this.switch, this.trap]); }
  // what you could do right here: { label, cost, hold, act }
  offer() {
    const g = this.game, p = g.player, w = g.weapons, gun = w.slot, D = (o, r = 2) => flat(o.pos, p.pos) < r;
    for (const b of g.ai.allies) if (!b.alive && b.downT > 0 && D(b, 1.9)) return { id: b, label: `REVIVE ${b.name.toUpperCase()}`, hold: this.has('wind') ? 1.6 : 3.2, act: () => this.lift(b) };
    let best = null, bd = 9; for (const o of this.things()) { const d = flat(o.pos, p.pos), r = o.kind === 'door' ? 2.1 : o.kind === 'box' || o.kind === 'forge' ? 2.3 : 1.9; if (d < r && d < bd && !(o.kind === 'door' && !o.shut)) { const fx = o.pos.x - p.pos.x, fz = o.pos.z - p.pos.z; if (d > 0.9 && (-Math.sin(p.yaw) * fx - Math.cos(p.yaw) * fz) / d < 0.25) continue; bd = d; best = o; } }
    if (best) { const o = this.deal(best, gun); if (o) return { id: best, hold: 0.22, ...o }; }
    for (const q of this.windows) if (D(q, 1.7) && q.boards < BOARDS && !q.climber) return { id: q, label: 'BOARD UP THE WINDOW', hold: 0.75, act: () => { q.boards++; q.moving = true; g.audio.hammer(q.pos); if ((this.boardPay = (this.boardPay || 0) + 1) <= 6 + this.round * 4) this.earn(BOARD); } };
    return null;
  }
  deal(o, gun) {
    const g = this.game, w = g.weapons;
    if (o.kind === 'door') return { label: 'CLEAR THE WAY', cost: o.cost, act: () => this.openDoor(o) };
    if (o.kind === 'gun') { if (o.id === 'frag') return g.gear.frags >= 4 ? null : { label: 'FRAG GRENADES', cost: o.cost, act: () => { g.gear.frags = g.gear.fragMax = 4; } }; const s = w.slots.find((q) => q.id === o.id && !q.storm); if (s) { const c = s.mk ? 4500 : Math.round(o.cost / 20) * 10; return s.reserve >= s.def.reserve ? null : { label: `${s.def.name.toUpperCase()} AMMO`, cost: c, act: () => { s.reserve = s.def.reserve; } }; } return { label: GUNS[o.id].name.toUpperCase(), cost: o.cost, act: () => this.give(o.id) }; }
    if (o.kind === 'blade') return this.blade ? null : { label: 'BONE SAW: STRONGER KNIFE', cost: o.cost, act: () => { this.blade = true; this.knifeDamage = 1100; g.hud.notify('BONE SAW', 'Your knife now hits far harder', 2.4, 'streak'); } };
    if (o.kind === 'perk') { if (this.has(o.id)) return null; if (!this.power && !o.P.free) return { label: 'NEEDS POWER' }; if (o.id === 'wind' && this.winds === 0) return { label: 'SECOND WIND IS EMPTY' }; if (this.perks.size >= 4) return { label: 'YOU CAN CARRY 4 PERKS' }; return { label: `${o.P.name.toUpperCase()}: ${o.P.desc.toUpperCase()}`, cost: o.P.cost, act: () => { this.perks.add(o.id); w.retune(); g.audio.power(); g.hud.notify(o.P.name.toUpperCase(), o.P.desc, 2.4, 'streak'); } }; }
    if (o.kind === 'power') return this.power ? null : { label: 'TURN ON THE POWER', act: () => { this.power = true; this.showPower(); g.audio.powerOn(); g.hud.notify('POWER IS ON', 'Perks, the Forge and the trap work now', 3, 'streak'); } };
    if (o.kind === 'trap') { if (!this.power) return { label: 'NEEDS POWER' }; if (o.on > 0 || o.cool > 0) return { label: o.on > 0 ? 'TRAP IS RUNNING' : 'TRAP IS COOLING DOWN' }; return { label: 'SHOCK TRAP', cost: TRAP_COST, act: () => { o.on = 25; g.audio.powerOn(); } }; }
    if (o.kind === 'box') { const b = o; if (b.state === 'ready') { const s = w.slots.some((q) => (b.gun === WONDER ? q.storm : q.id === b.gun && !q.storm)); return { label: s ? 'TAKE THE AMMO' : `TAKE ${(b.gun === WONDER ? 'Storm Coil' : GUNS[b.gun].name).toUpperCase()}`, act: () => { this.give(b.gun === WONDER ? 'p90' : b.gun, b.gun === WONDER); b.state = 'close'; b.t = 0; this.showGun(null); } }; } return b.state === 'idle' ? { label: 'MYSTERY CRATE', cost: BOX_COST, act: () => { b.state = 'roll'; b.t = 0; b.uses++; g.audio.chime(this.crateG.position); } } : null; }
    if (o.kind === 'forge') { if (!this.power) return { label: 'NEEDS POWER' }; if (gun.mk) return { label: 'ALREADY FORGED' }; return { label: `FORGE ${gun.def.name.toUpperCase()}`, cost: FORGE_COST, act: () => { gun.mk = true; w.retune(); gun.mag = gun.def.mag; gun.reserve = gun.def.reserve; g.audio.powerOn(); o.glow = 2.5; g.effects.flashAt(this.coil.getWorldPosition(V()), 10, 0.4, 0xffa040, 12); g.hud.notify(gun.def.name.toUpperCase(), 'Hits much harder and holds more', 2.8, 'streak'); } }; }
    return null;
  }
  give(id, storm = false) { const w = this.game.weapons, s = w.slots.find((q) => q.id === id && !!q.storm === storm); if (s) { s.reserve = s.def.reserve; s.mag = s.def.mag; return; } w.giveGun(this.build(id), { storm }); }
  lift(b) { b.downT = 0; const yaw = b.yaw; b.spawn({ x: b.pos.x, z: b.pos.z, yaw }); this.home(b); this.game.audio.power(); this.earn(100); this.game.hud.medal('Teammate Up', 100); this.game.awardXp(50); }
  use(dt) {
    const g = this.game, p = g.player, c = g.controls; this.prompt = ''; this.canUse = false;
    if (p.down || !p.alive || g.gear.busy || this.over) { this.useT = 0; this.using = null; return; }
    const o = this.offer(); if (!c.useHeld) this.lock = false; if (!o || !o.act) { this.useT = 0; this.using = null; if (this.barOn) { this.barOn = false; g.hud.setUse('', -1); } if (o) this.prompt = o.label; return; }
    const poor = o.cost && this.points < o.cost; this.canUse = !poor; this.prompt = `${g.isTouchUI() ? 'HOLD ✋' : 'HOLD F'}: ${o.label}${o.cost ? ` [${o.cost}]` : ''}`;
    if (!c.useHeld || this.lock) { this.useT = 0; if (this.barOn) { this.barOn = false; g.hud.setUse('', -1); } return; }
    if (this.using !== o.id) { this.using = o.id; this.useT = 0; } this.useT += dt; if (o.hold > 0.5) { this.barOn = true; g.hud.setUse(o.label, this.useT / o.hold); }
    if (this.useT < o.hold) return; this.useT = 0; if (this.barOn) { this.barOn = false; g.hud.setUse('', -1); } if (o.hold < 0.5) this.lock = true; if (o.cost && !this.pay(o.cost)) return; o.act();
  }

  // ------------------------------------------------------------ every frame
  update(dt) {
    const g = this.game, p = g.player; this.time += dt;
    if (this.over) { this.over -= dt; p.vel.x = p.vel.z = 0; p.frozen = 0.2; if (this.over <= 0) { const n = Math.max(0, this.round - 1); this.finish(n); } this.paint(); return; }
    for (const k of Object.keys(this.timers)) if (this.timers[k] > 0) this.timers[k] -= dt;
    if (!this.bodies.some((b) => b.alive) && this.left <= 0) { if (this.breakT <= 0) { this.breakT = this.round ? 8 : 4; if (this.round) { g.audio.sting('clear'); this.boardPay = 0; } } this.breakT -= dt; if (this.breakT <= 0) this.nextRound(); }
    this.spawn(dt); if ((this.flowT -= dt) <= 0) { this.flowT = 0.22; this.field(); }
    // they shoulder each other apart so the crowd spreads out
    const L = this.bodies; for (let i = 0; i < L.length; i++) { const a = L[i]; if (!a.alive || a.phase === 'climb' || a.phase === 'rise') continue; for (let j = i + 1; j < L.length; j++) { const b = L[j]; if (!b.alive || b.phase === 'climb' || b.phase === 'rise') continue; const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d2 = dx * dx + dz * dz, m = a.kind === 'brute' || b.kind === 'brute' ? 0.95 : 0.66; if (d2 < m * m && d2 > 1e-5) { const d = Math.sqrt(d2), k = ((m - d) / d) * 2.6; a.vel.x -= dx * k; a.vel.z -= dz * k; b.vel.x += dx * k; b.vel.z += dz * k; } } }
    for (const w of this.windows) { if (w.pull > 0) w.pull -= dt; if (!w.moving) continue; for (let j = 0; j < BOARDS; j++) { const to = j < w.boards ? 1 : 0; w.k[j] = to > w.k[j] ? Math.min(1, w.k[j] + dt * 3.4) : Math.max(to, w.k[j] - dt * 1.8); } this.placeBoards(w); }
    for (const d of this.doors) if (!d.shut && d.gr.visible) { d.t += dt; const k = smooth(d.t / 0.9); d.gr.position.y = k * 3.2; d.gr.rotation.z = k * 0.2; d.gr.scale.setScalar(1 - k * 0.7); if (k >= 1) d.gr.visible = false; }
    this.tickBox(dt); this.tickTrap(dt); this.tickDown(dt); this.use(dt);
    this.coil.rotation.y += dt * (this.power ? 2 : 0); this.forge.glow = Math.max(0, (this.forge.glow || 0) - dt); this.coil.material.color.setRGB(2.4, 1, 0.25).multiplyScalar(this.power ? 1 + this.forge.glow : 0.06); this.forge.lit.color.setScalar(this.power ? 1.6 : 0.3); this.lever.rotation.x += ((this.power ? 2.6 : 0.5) - this.lever.rotation.x) * Math.min(1, dt * 7);
    if (this.boltT > 0) { this.boltT -= dt; this.bolt.material.opacity = Math.max(0, this.boltT / 0.14); if (this.boltT <= 0) this.bolt.visible = false; }
    for (let i = this.drops.length - 1; i >= 0; i--) { const d = this.drops[i]; d.t -= dt; d.gr.position.y = 1.1 + Math.sin(this.time * 2.4) * 0.09; d.gr.visible = d.t > 7 || Math.sin(d.t * (d.t < 3 ? 22 : 11)) > -0.2; const got = p.alive && !p.down && flat(d.pos, p.pos) < 1.15; if (got || d.t <= 0) { this.root.remove(d.gr); d.gr.children.forEach((c) => c.material.dispose()); this.drops.splice(i, 1); if (got) this.take(d); } }
    this.paint();
  }
  tickBox(dt) {
    const b = this.box, g = this.game; b.t += dt; const open = b.state === 'roll' || b.state === 'ready' || b.state === 'raven'; this.lid.rotation.x += ((open ? -1.9 : 0) - this.lid.rotation.x) * Math.min(1, dt * 6); this.beam.material.opacity = 0.07 + 0.03 * Math.sin(this.time * 2); this.shown.rotation.y = 0;
    if (b.state === 'roll') {
      const k = cl(b.t / 3.8), n = Math.floor(13 * Math.sqrt(k)); if (n !== b.n) { b.n = n; this.showGun(BOX_GUNS[(n * 5 + b.uses * 3) % BOX_GUNS.length]); g.audio.tick(); } this.shown.position.set(0, 0.7 + k * 0.55, 0);
      if (k >= 1) { const leave = b.uses > 3 && Math.random() < 0.3; if (leave) { b.state = 'raven'; b.t = 0; this.showGun('raven'); this.points += BOX_COST; g.audio.sting('lose'); g.hud.notify('THE CRATE IS MOVING', 'Points returned. Follow the blue light.', 2.8); } else { const mine = g.weapons.slots.map((s) => s.id); b.gun = Math.random() < 0.07 && !g.weapons.slots.some((s) => s.storm) ? WONDER : pick(BOX_GUNS.filter((i) => !mine.includes(i))); this.showGun(b.gun); b.state = 'ready'; b.t = 0; g.audio.sparkle(this.crateG.position); } }
    } else if (b.state === 'ready') { this.shown.position.y = 1.25 - 0.45 * cl((b.t - 4) / 6); if (b.t > 10) { b.state = 'close'; b.t = 0; this.showGun(null); } }
    else if (b.state === 'raven') { this.shown.position.y = 1.25 + b.t * b.t * 0.8; if (b.t > 2.4) { const o = SITE.boxes.map((_, i) => i).filter((i) => i !== b.spot); this.moveBox(pick(o)); } }
    else if (b.state === 'close' && b.t > 1) b.state = 'idle';
  }
  tickTrap(dt) {
    const t = this.trap, s = SITE.trap; if (t.cool > 0) t.cool -= dt; this.trapLamp.material.color.set(!this.power ? 0x331111 : t.on > 0 ? 0x66ddff : t.cool > 0 ? 0xaa3322 : 0x33ff66); if (t.on <= 0) { this.sparks.visible = false; this.trapLight.intensity = 0; return; }
    t.on -= dt; if (t.on <= 0) t.cool = 45; this.sparks.visible = true; this.trapLight.intensity = rnd(5, 16); const A = this.sparks.geometry.attributes.position; let i = 0; for (let j = 0; j < 7; j++) i = this.zigzag(A, i, this._a.set(s.x - 1.05, rnd(0.2, 2.4), s.z + rnd(-0.2, 0.2)).clone(), this._b.set(s.x + 1.05, rnd(0.2, 2.4), s.z + rnd(-0.2, 0.2)).clone(), 9, 0.14); A.needsUpdate = true; if (Math.random() < dt * 9) this.game.audio.zap(t.pos, 0.35);
    const inTrap = (q) => Math.abs(q.x - s.x) < 1.15 && Math.abs(q.z - s.z) < 0.55; for (const b of this.bodies) if (b.alive && inTrap(b.pos)) { if (b.kind === 'brute') b.hp -= 1200 * dt; else b.hp = 0; if (b.hp <= 0) { b.die(Math.random() < 0.4, null); this.kills++; } } const p = this.game.player; if (p.alive && !p.down && inTrap(p.pos) && this.time > (t.bite || 0)) { t.bite = this.time + 0.5; p.takeDamage(30, V(s.x, 1, s.z), 'Shock Trap'); }
  }
  tickDown(dt) {
    const g = this.game, p = g.player;
    for (const b of g.ai.allies) if (!b.alive && b.downT > 0) { b.downT -= dt; b.deathTime = Math.max(b.deathTime, g.time - 2.3); if (b.downT <= 0) { b.downT = 0; g.hud.notify(`${b.name.toUpperCase()} IS OUT`, 'Back next round', 2.2); } else { const m = g.ai.allies.find((o) => o.alive && flat(o.pos, b.pos) < 1.9 && Math.abs(o.pos.y - b.pos.y) < 1); if (m && this.jobFor(m) === b) { b.upT += dt; if (b.upT > 4) this.lift(b); } else b.upT = Math.max(0, b.upT - dt); } }
    if (!p.down) return; p.health = 1; p.prone = true; p.downT -= dt; const m = g.ai.allies.find((o) => o.alive && flat(o.pos, p.pos) < 1.9); if (p.selfUp > 0) { p.upT += dt; g.hud.setUse('SECOND WIND', p.upT / p.selfUp); if (p.upT >= p.selfUp) this.getUp(); return; }
    if (m) { p.upT += dt; g.hud.setUse(`${m.name.toUpperCase()} IS HELPING YOU`, p.upT / 4); if (p.upT >= 4) this.getUp(); } else { p.upT = 0; g.hud.setUse('BLEEDING OUT', p.downT / BLEED); if (p.downT <= 0 || !g.ai.allies.some((o) => o.alive)) this.end(); }
  }
  // teammates: help whoever is down, otherwise stay close to you
  jobFor(b) { const p = this.game.player, live = this.game.ai.allies.filter((o) => o.alive), near = (q) => live.reduce((a, o) => (!a || flat(o.pos, q) < flat(a.pos, q) ? o : a), null); if (p.down && near(p.pos) === b) return p; for (const d of this.game.ai.allies) if (!d.alive && d.downT > 0 && near(d.pos) === b && !(p.down)) return d; return null; }
  job(b) { if (b.zombie) return null; const d = this.jobFor(b); if (d) return { pos: d.pos, urgent: true, use: true, stop: 1.1 }; return { pos: this.game.player.pos, r: 6, hunt: false }; }
  marks(out) {
    const p = this.game.player; for (const b of this.game.ai.allies) if (!b.alive && b.downT > 0) out.push({ x: b.pos.x, y: b.pos.y + 1.1, z: b.pos.z, icon: '✚', text: 'DOWN', color: '#ff5a4a', dist: true, ping: true });
    for (const d of this.drops) out.push({ x: d.pos.x, y: 1.9, z: d.pos.z, icon: '★', color: '#8dffb0', text: '', size: 'small' });
    const left = this.bodies.filter((b) => b.alive); if (this.left <= 0 && left.length && left.length <= 2 && this.round > 1) for (const b of left) if (flat(b.pos, p.pos) > 12) out.push({ x: b.pos.x, y: b.pos.y + 2.1, z: b.pos.z, icon: '▾', color: '#ff7a5a', text: '', size: 'small' });
  }
  finish(n) { const g = this.game, d = g.profile.data; this.result = { rounds: n, points: this.total || 0, best: Math.max(d.zmBest || 0, n), record: n > (d.zmBest || 0) }; d.zmBest = this.result.best; g.zmResult = this.result; g.player.alive = true; g.endMatch(false, `You survived ${n} round${n === 1 ? '' : 's'}`); }
  // points, round, perks and running power-ups
  paint(force) {
    const e = this.els ||= { round: this.el.querySelector('.zr'), pts: this.el.querySelector('.zp b'), gain: this.el.querySelector('.zp i'), perks: this.el.querySelector('.zk'), up: this.el.querySelector('.zu') }, r = this.round;
    if (this.wasRound !== r || force) { this.wasRound = r; e.round.innerHTML = r > 10 ? `<b>${r}</b>` : Array.from({ length: Math.ceil(r / 5) }, (_, i) => { const n = Math.min(5, r - i * 5); return `<span class="tally">${'<s></s>'.repeat(Math.min(4, n))}${n === 5 ? '<em></em>' : ''}</span>`; }).join(''); }
    if (this.wasPts !== this.points || force) { this.wasPts = this.points; e.pts.textContent = Math.round(this.points).toLocaleString(); } if (this.gainT > 0) { this.gainT -= 0.016; const t = this.gainT > 0 ? '+' + this.gained : ''; if (e.gain.textContent !== t) e.gain.textContent = t; if (this.gainT <= 0) this.gained = 0; }
    const pk = [...this.perks].join(); if (this.wasPk !== pk || force) { this.wasPk = pk; e.perks.innerHTML = [...this.perks].map((id) => `<span style="--c:${ZPERKS[id].color}" title="${ZPERKS[id].name}">${ZPERKS[id].glyph}</span>`).join(''); }
    const up = Object.keys(this.timers).filter((k) => this.timers[k] > 0).map((k) => `${POWERUPS[k].glyph} ${Math.ceil(this.timers[k])}`).join('  '); if (this.wasUp !== up) { this.wasUp = up; e.up.textContent = up; }
    const dn = !!this.game.player.down; if (this.wasDn !== dn) { this.wasDn = dn; this.el.classList.toggle('down', dn); document.getElementById('hud').classList.toggle('zdown', dn); }
  }
  clear() {
    const g = this.game; g.modes.noBotGrenades = false; g.weapons.tune = null; g.player.down = false; g.gear.fragMax = 2; this.el.classList.add('hidden'); document.getElementById('hud').classList.remove('zmode', 'zdown'); g.hud.setUse('', -1); this.shown.clear();
    this.root.parent?.remove(this.root); this.boards.dispose(); for (const t of this.trash) t.dispose(); this.root.traverse((o) => { if (o.material && o.material.map && o.material.map.isCanvasTexture) o.material.map.dispose(); }); g.mapStale = true;
    g.ai.bots = g.ai.bots.filter((b) => !b.zombie); g.ai.enemies = g.ai.enemies.filter((b) => !b.zombie); for (const b of this.bodies) { g.scene.remove(b.mesh); b.rig.dispose(); }
  }
}

// Buggies and patrol boats: getting in and out, driving, the gun on top, damage, bots at the wheel and keeping
// everyone in an online match in step. Whoever drove a vehicle last is the one whose game decides where it is.
import * as THREE from 'three';
import { KINDS, vehicleMesh } from './vehicle_models.js';
import { SoldierRig } from './soldier.js';
const damp = (c, t, l, dt) => c + (t - c) * (1 - Math.exp(-l * dt));

const V = () => new THREE.Vector3(), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const PAINT = { 1: 'paintA', '-1': 'paintB', 0: 'paintC' }, BACK = 25, STRAY = 50, GRAVITY = 15;
const GUN = { name: 'Vehicle gun', damage: 27, vehicle: true }, RAM = { name: 'Run over', vehicle: true };
const _a = V(), _b = V(), _c = V(), _d = V(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), UP = new THREE.Vector3(0, 1, 0);

class Vehicle {
  constructor(id, o, game) {
    this.id = id; this.kind = o.kind; this.K = KINDS[o.kind]; this.home = o; this.game = game; this.boat = o.kind === 'boat';
    this.mesh = vehicleMesh(o.kind, PAINT[o.side || 0], game.renderer.shadowMap.enabled); this.group = this.mesh.group; this.group.rotation.order = 'YXZ'; game.scene.add(this.group);
    this.skins = this.mesh.body.children.map((m) => [m, m.material]); this.pos = V(); this.seats = [null, null, null]; this.rev = 0; this.owner = ''; this.reset();
  }
  reset() {
    const h = this.home; this.pos.set(h.x, this.boat ? this.game.physics.bed.level : this.game.physics.groundHeight(h.x, h.z, 0.4, 1), h.z); this.yaw = h.yaw; this.vx = this.vz = this.vy = 0; this.pitch = this.roll = this.lift = this.sway = 0; this.steer = 0; this.hp = this.K.hp; this.dead = 0; this.away = 0;
    this.heat = 0; this.jam = false; this.cool = 0; this.flash = 0; this.net = null; this.ai = null; this.by = null; this.byPeer = ''; this.hitAt = new Map(); this.spin = 0; this.speed = 0; this.air = 0; this.aimYaw = this.yaw; this.aimPitch = 0; this.wet = 0; this.thr = 0; this.dust = 0; this.still = 0;
    this.group.visible = true; for (const [m, mat] of this.skins) m.material = mat; this.mesh.top.visible = this.mesh.steer.visible = true; this.place(0);
  }
  get driver() { return this.seats[0]; }
  get atHome() { return Math.hypot(this.pos.x - this.home.x, this.pos.z - this.home.z) < 3; }
  // puts the model where the driving code says it is
  place(dt) {
    const g = this.group, M = this.mesh, eye = this.game.camera.position; if (!this.dead) M.lod(Math.hypot(eye.x - this.pos.x, eye.z - this.pos.z) * (this.game.camera.fov / 70) > 42); g.position.copy(this.pos); if (this.boat) { const t = this.game.time + this.id; g.position.y += Math.sin(t * 1.3) * 0.035; _e.set(this.pitch + Math.sin(t * 1.1) * 0.012, this.yaw, this.roll + Math.sin(t * 0.83) * 0.02); } else _e.set(this.pitch + this.lift, this.yaw, this.roll + this.sway); g.quaternion.setFromEuler(_e); g.updateMatrixWorld();
    M.steer.rotation.z = -this.steer * 0.9 * (this.boat ? 1.6 : 2.2);
    if (M.wheels.length) { this.spin -= (this.fwd() * dt) / this.K.rad; M.wheels.forEach((w, i) => { w.spin.rotation.x = this.spin; w.hub.rotation.y = i < 2 ? -this.steer * 0.42 : 0; }); }
    // the gun looks where its gunner does
    _d.set(-Math.sin(this.aimYaw) * Math.cos(this.aimPitch), Math.sin(this.aimPitch), -Math.cos(this.aimYaw) * Math.cos(this.aimPitch)).applyQuaternion(_q.copy(g.quaternion).invert()); M.top.rotation.y = Math.atan2(-_d.x, -_d.z); M.barrel.rotation.x = clamp(Math.asin(clamp(_d.y, -1, 1)), -0.55, 0.95);
    if (this.flash > 0) { this.flash -= dt; if (this.flash <= 0) M.flash.visible = false; }
  }
  fwd() { return -this.vx * Math.sin(this.yaw) - this.vz * Math.cos(this.yaw); }
  toWorld(x, z, out) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw); return out.set(this.pos.x + x * c + z * s, this.pos.y, this.pos.z - x * s + z * c); }
  toLocal(x, z) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw), dx = x - this.pos.x, dz = z - this.pos.z; return [dx * c - dz * s, dx * s + dz * c]; }
  // metres from a point to the side of it
  gap(p) { const [x, z] = this.toLocal(p.x, p.z), [w, l] = this.K.half; return Math.hypot(Math.max(0, Math.abs(x) - w), Math.max(0, Math.abs(z) - l)); }
  muzzle(out) { return out.set(0, 0.005, -1.1).applyMatrix4(this.mesh.barrel.matrixWorld); }
}

export class Vehicles {
  constructor(game) { this.game = game; this.list = []; this.offer = null; this.me = null; this.tag = ''; }
  get on() { return this.list.length > 0; }
  get mine() { const r = this.game.player.ride; return r ? r.v : null; }
  get driving() { const r = this.game.player.ride; return !!r && r.seat === 0; }

  // ---------------- match ----------------
  reset() {
    this.clear(); const g = this.game, spots = g.map.garage || []; if (!spots.length || (g.modes.obj && (g.modes.obj.zombies || g.modes.obj.noVehicles))) return;
    this.list = spots.map((o, i) => new Vehicle(i, o, g)); this.routes = this.plan(); this.recruitT = 6;
  }
  clear() { this.quiet(); for (const v of this.list) this.game.scene.remove(v.group); this.list = []; this.offer = null; if (this.game.player) this.game.player.ride = null; for (const b of this.game.ai ? this.game.ai.bots : []) b.ride = b.boarding = null; if (this.me) this.me.group.visible = false; document.body.classList.remove('riding', 'driving'); }
  // the loops bots drive: round the lake on land, and round the island by boat
  plan() {
    const L = this.game.map.lake; if (!L) return { buggy: [], boat: [] }; const ring = (n, f) => Array.from({ length: n }, (_, i) => f((i / n) * Math.PI * 2));
    return { buggy: ring(40, (a) => L.bank(a, 8.5)), boat: ring(26, (a) => [Math.cos(a) * (L.isle + L.rx) * 0.5, Math.sin(a) * (L.isle + L.rz) * 0.5]) };
  }
  quiet() { if (this.game.audio) { for (const v of this.list) this.game.audio.engine(v.id, null); } }

  // ---------------- seats ----------------
  tally() {
    const g = this.game, p = g.player; for (const v of this.list) v.seats.fill(null);
    const sit = (who) => { const r = who.ride; if (!r) return; if (r.v.dead || r.v.seats[r.seat]) { const o = r.v.seats[r.seat]; if (o && !who.remote && o.remote) { const n = r.v.seats.indexOf(null); if (n > 0) { r.seat = n; r.v.seats[n] = who; return; } } if (!who.remote) this.leave(who); return; } r.v.seats[r.seat] = who; };
    for (const b of g.ai.bots) if (b.remote) { b.ride = b.alive ? this.rideOf(b.net && b.net.vh) : null; sit(b); } else if (b.ride) { if (b.alive) sit(b); else b.ride = null; }
    if (p.ride) { if (p.alive) sit(p); else p.ride = null; }
  }
  rideOf(s) { if (!s) return null; const [i, n] = String(s).split('.').map(Number), v = this.list[i]; return v && n >= 0 && n < 3 ? { v, seat: n } : null; }
  team(v) { for (const w of v.seats) if (w) return w.isPlayer ? 'blue' : w.team; return ''; }
  near(pos) {
    let best = null, bd = 1.7; for (const v of this.list) { if (v.dead || Math.abs(v.pos.y - pos.y) > 2.2 || v.seats.indexOf(null) < 0) continue; const t = this.team(v); if (t && t !== 'blue') continue; const d = v.gap(pos); if (d < bd) { bd = d; best = v; } }
    return best && { v: best, seat: best.seats.indexOf(null) };
  }
  enter(who, v, seat = v.seats.indexOf(null)) {
    if (seat < 0 || v.dead) return false; const g = this.game; who.ride = { v, seat }; v.seats[seat] = who; who.boarding = null; if (seat === 0) this.take(v);
    if (who.isPlayer) {
      const p = who; p.sprinting = p.tacSprint = p.sliding = p.prone = p.crouching = false; p.climb = null; p.vel.set(0, 0, 0); p.rideYaw = v.yaw; p.lookT = 0; g.weapons.cancelReload(); g.controls.touchAds = false; g.audio.door(null); p.camR = 0; if (seat === 0) { p.yaw = v.yaw; p.pitch = -0.12; }
      if (!this.told) { this.told = true; g.hud.notify(v.K.name.toUpperCase(), g.touching ? 'Stick to drive, fire for the gun on top.' : `${g.key('fire')} fires the gun on top. ${g.key('use')} to get out.`, 4.5); }
    } else { who.prone = who.crouching = who.climbing = false; who.climb = null; who.path = null; }
    return true;
  }
  // this device is now the one that moves it
  take(v) { v.rev++; v.owner = this.game.online ? this.game.net.myId || 'me' : ''; v.net = null; }
  own(v) { return !this.game.online || !v.owner || v.owner === this.game.net.myId; }
  leave(who, dead = false) {
    const r = who.ride; if (!r) return; const v = r.v; who.ride = null; if (v.seats[r.seat] === who) v.seats[r.seat] = null;
    if (!dead) { const s = this.spot(v, r.seat); who.pos.copy(s); who.vel.set(v.vx * 0.3, 0, v.vz * 0.3); who.grounded = true; }
    if (who.isPlayer) { this.game.audio.door(null); who.lean = 0; if (!dead) who.pitch = clamp(who.pitch, -0.6, 0.6); } else if (!who.remote) { who.setState('patrol'); who.path = null; who.stuckRef && who.stuckRef.copy(who.pos); who.rideT = this.game.time + 25; }
  }
  // free ground beside it, dry land first when getting off a boat
  spot(v, seat = 0) {
    const g = this.game, ph = g.physics, [w, l] = v.K.half, side = v.K.seats[seat][0] > 0 ? 1 : -1, out = V(), b = g.map.bounds, tries = [[side * (w + 0.55), 0], [side * (w + 0.55), -1], [-side * (w + 0.55), 0], [-side * (w + 0.55), -1], [0, l + 0.6], [0, -l - 0.6], [side * (w + 1.1), 1.4], [-side * (w + 1.1), 1.4]];
    if (v.boat) for (const r of [2.4, 3.4, 4.6]) for (let i = 0; i < 10; i++) tries.push([Math.cos(i * 0.628) * r, Math.sin(i * 0.628) * (r + 1)]);
    let best = null, bs = Infinity; tries.forEach(([x, z], i) => {
      v.toWorld(x, z, _a); if (_a.x < b.minX + 0.6 || _a.x > b.maxX - 0.6 || _a.z < b.minZ + 0.6 || _a.z > b.maxZ - 0.6) return; const y = ph.groundHeight(_a.x, _a.z, 0.34, v.pos.y + (v.boat ? 1.4 : 0.9)); if (y < v.pos.y - 2.6 || ph.footprintBlocked(_a.x, _a.z, 0.42, y, 1.8, 0.4)) return;
      for (const o of this.list) if (o !== v && !o.dead && o.gap(_a) < 0.4) return; const s = i * 0.1 + ph.water(_a.x, _a.z, y) * 6; if (s < bs) { bs = s; best = [_a.x, y, _a.z]; }
    });
    return best ? out.set(...best) : out.set(v.pos.x, ph.groundHeight(v.pos.x, v.pos.z, 0.3, v.pos.y + 1), v.pos.z);
  }
  // where the feet of whoever sits there are
  seatPos(v, seat, out) { const [x, y, z] = v.K.seats[seat]; return out.set(x, y, z).applyMatrix4(v.group.matrixWorld); }
  swap(who) { const r = who.ride, v = r.v; for (let i = 1; i < 3; i++) { const n = (r.seat + i) % 3; if (v.seats[n]) continue; v.seats[r.seat] = null; v.seats[n] = who; r.seat = n; if (n === 0) this.take(v); if (who.isPlayer) { this.game.audio.cloth(); who.camR = 0; if (n > 0) who.pitch = 0; } return true; } return false; }
  // the body of someone in a seat: turned with the vehicle, legs forward, hands on the wheel or the gun
  pose(b, act) {
    const { v, seat } = b.ride, q = v.group.quaternion, rel = seat ? clamp(wrap(b.yaw - v.yaw), -2.4, 2.4) : 0; b.mesh.position.copy(b.pos); b.mesh.quaternion.copy(q).multiply(_q.setFromAxisAngle(UP, rel));
    this.act(v, seat, act); act.turn = rel; if (!seat) act.pitch = 0;
  }
  act(v, seat, act) { act.sit = 1; act.fwd = act.side = 0; act.crouch = act.prone = act.slide = false; act.climb = 0; act.grounded = true; if (seat) return act; const [sx, sy, sz] = v.K.seats[0], h = v.mesh.steer.parent.position; act.wheel = [h.x - sx, h.y - sy, h.z - sz]; act.steer = v.steer; act.reload = -1; act.aiming = false; return act; }

  // ---------------- each frame ----------------
  update(dt, c) {
    if (!this.on) return; const g = this.game, p = g.player; if (g.online) this.sync(); this.tally(); this.offer = null; const riding = p.alive && p.ride;
    if (riding) {
      if (c.usePressed) this.leave(p); else if (c.crouchPressed || c.pronePressed) this.swap(p); c.usePressed = c.crouchPressed = c.pronePressed = false; c.crouchAt = 0;
    } else if (p.alive && !p.climb && !p.down && !(g.modes.obj && g.modes.obj.canUse)) { this.offer = this.near(p.pos); if (this.offer && c.usePressed) { this.enter(p, this.offer.v); c.usePressed = false; this.offer = null; } }
    for (const v of this.list) {
      if (v.dead) { this.rest(v, dt); continue; } const w = v.driver;
      if (v.heat > 0 && !(w && w.isPlayer)) { v.heat = Math.max(0, v.heat - dt * 0.36); if (v.heat < 0.28) v.jam = false; }
      if (!this.own(v)) this.follow(v, dt);
      else { let k = [0, 0, false]; if (w && w.isPlayer) k = this.input(c); else if (w && !w.remote) k = this.think(v, w, dt); this.drive(v, dt, ...k); if (!g.online && !w && !v.atHome && !v.seats.some(Boolean)) { v.away += dt; if (v.away > STRAY && p.pos.distanceTo(v.pos) > 22) v.reset(); } else v.away = 0; if (g.online && v.owner && !v.seats.some(Boolean) && !v.atHome) { v.away += dt; if (v.away > STRAY && p.pos.distanceTo(v.pos) > 22) { v.reset(); v.rev++; } } }
      if (w && !w.isPlayer) { v.aimYaw += wrap(w.yaw - v.aimYaw) * (1 - Math.exp(-9 * dt)); v.aimPitch = damp(v.aimPitch, w.remote ? (w.net && w.net.p) || 0 : w.aimPitch || 0, 9, dt); } else if (!w) { v.aimYaw += wrap(v.yaw - v.aimYaw) * (1 - Math.exp(-3 * dt)); v.aimPitch = damp(v.aimPitch, 0, 3, dt); }
      if (!g.killcam.on) v.place(dt); this.smoke(v, dt);
    }
    if (p.ride && p.ride.seat === 0) { this.gun(p.ride.v, dt, c); c.fire = c.firePressed = c.ads = c.fragPressed = c.tacPressed = c.knifePressed = c.reloadPressed = c.swapPressed = c.fragHeld = c.tacHeld = false; c.weaponSelect = -1; g.controls.touchAds = false; } else if (p.ride) c.knifePressed = false;
    for (const v of this.list) for (let i = 0; i < 3; i++) { const w = v.seats[i]; if (!w) continue; this.seatPos(v, i, w.pos); w.vel.set(v.vx, 0, v.vz); w.grounded = true; }
    this.driverBody(dt); this.sounds(); if (!g.online || g.net.bots.led) this.recruit(dt);
  }
  // stick or keys to throttle, steering and handbrake. A stick pushed fully sideways still drives on.
  input(c) {
    const stick = c.touchMode || (this.game.pad.on && (this.game.pad.move.x || this.game.pad.move.y)); if (!stick) return [Math.sign(c.moveY), Math.sign(c.moveX), this.brake(c)];
    const m = Math.min(1, Math.hypot(c.moveX, c.moveY)), back = c.moveY < -0.45; return [m < 0.12 ? 0 : back ? -m : m, clamp(c.moveX * 1.15, -1, 1), this.brake(c)];
  }
  brake(c) { const g = this.game; if (c.jumpPressed) this.brakeT = 0.45; else this.brakeT = Math.max(0, (this.brakeT || 0) - (this.game.lastDt || 1 / 60)); return this.brakeT > 0 || c.keys.has('Space') || !!g.pad.held.jump || !!c.touchHeld.jump; }

  // ---------------- driving ----------------
  drive(v, dt, thr, st, hand) {
    const K = v.K, n = Math.max(1, Math.ceil((Math.hypot(v.vx, v.vz) * dt) / 0.3)); v.thr = thr; v.steer = damp(v.steer, st, v.boat ? 5 : 8, dt); const before = v.fwd();
    for (let i = 0; i < n; i++) (v.boat ? this.sail(v, dt / n, thr) : this.roll(v, dt / n, thr, hand));
    const f = v.fwd(); v.speed = Math.hypot(v.vx, v.vz); v.hand = hand; const push = clamp((f - before) / Math.max(dt, 0.004), -22, 22); v.lift = damp(v.lift, v.boat ? 0 : push * 0.0032, 7, dt); v.sway = damp(v.sway, v.boat || v.air > 0.1 ? 0 : clamp(v.steer * f * 0.0042, -0.07, 0.07), 7, dt);
    if (v.driver || v.speed > 3) this.runOver(v); if (!v.boat && v.wet > 0.75 && (v.flood = (v.flood || 0) + dt) > 1.2) this.hurt(v, 45 * dt, null); else if (v.wet < 0.4) v.flood = 0;
    if (K.top && v.speed > 40) { v.vx *= 40 / v.speed; v.vz *= 40 / v.speed; }
  }
  roll(v, dt, thr, hand) {
    const g = this.game, ph = g.physics, K = v.K, s = Math.sin(v.yaw), c = Math.cos(v.yaw), ground = v.air < 0.06; let f = -v.vx * s - v.vz * c, r = v.vx * c - v.vz * s;
    const wet = v.wet = ph.water(v.pos.x, v.pos.z, v.pos.y), top = K.top * (1 - Math.min(0.72, wet * 0.8));
    if (ground) {
      if (hand) f -= Math.sign(f) * Math.min(Math.abs(f), 11 * dt); else if (thr > 0) f += (f < -0.5 ? 20 : 12.5 * Math.max(0, 1 - f / top)) * thr * dt; else if (thr < 0) f += (f > 0.8 ? 21 : 9 * Math.max(0, 1 + f / 8)) * thr * dt; else f -= f * (v.driver ? 0.55 : 2.4) * dt;
      f -= f * (0.08 + wet * 0.9) * dt; if (Math.abs(f) < 0.12 && !thr) f = 0; if (f > top) f -= (f - top) * 3 * dt; r *= Math.exp(-(hand ? 1.9 : 7.5) * dt);
      const lock = 0.56 / (1 + Math.abs(f) * 0.115), rate = clamp((f / 2.3) * Math.tan(lock) * (hand ? 1.75 : 1), -2.5, 2.5); v.yaw -= v.steer * rate * dt;
    } else v.yaw -= v.steer * 0.35 * dt;
    v.vx = -s * f + c * r; v.vz = -c * f - s * r; v.pos.x += v.vx * dt; v.pos.z += v.vz * dt; this.walls(v);
    // wheels follow the ground, and leave it at the top of a ramp
    const H = K.wheels.map(([x, z]) => { v.toWorld(x, z, _a); return ph.groundHeight(_a.x, _a.z, 0.16, v.pos.y + 0.62); }), front = (H[0] + H[1]) / 2, rear = (H[2] + H[3]) / 2, y = Math.max((front + rear) / 2, Math.max(...H) - 0.55);
    const fall = v.vy - GRAVITY * dt, free = v.pos.y + fall * dt;
    if (free > y + 0.03) { v.vy = fall; v.pos.y = free; v.air += dt; v.pitch = damp(v.pitch, clamp(Math.atan2(v.vy, Math.max(6, Math.abs(f))) * 0.8, -0.4, 0.4), 1.6, dt); v.roll = damp(v.roll, 0, 1.2, dt); } else {
      if (v.air > 0.22) { const hit = -v.vy; g.audio.crash(v.pos, clamp(hit / 14, 0.1, 0.7), false); if (this.mine === v) g.player.addShake(clamp(hit / 12, 0.1, 0.8)); this.puff(v, 5); if (hit > 12) this.hurt(v, (hit - 12) * 9, null); }
      v.vy = clamp((y - v.pos.y) / dt, -8, 9.5); if (y - v.pos.y > 0.12) v.vy = Math.min(v.vy, 3); v.pos.y = damp(v.pos.y, y, y > v.pos.y ? 38 : 34, dt); v.air = 0; v.vy = Math.min(v.vy, Math.abs(f) * 0.42);
      v.pitch = damp(v.pitch, Math.atan2(front - rear, 2.3), 13, dt); v.roll = damp(v.roll, Math.atan2((H[1] + H[3] - H[0] - H[2]) / 2, 1.68), 13, dt);
    }
  }
  sail(v, dt, thr) {
    const g = this.game, bed = g.physics.bed, K = v.K, s = Math.sin(v.yaw), c = Math.cos(v.yaw); let f = -v.vx * s - v.vz * c, r = v.vx * c - v.vz * s;
    if (thr > 0) f += 7.6 * thr * Math.max(0, 1 - f / K.top) * dt; else if (thr < 0) f += (f > 0 ? 8 : 4.5 * Math.max(0, 1 + f / 5)) * thr * dt; f -= f * (thr ? 0.1 : v.driver ? 0.42 : 1.5) * dt; r *= Math.exp(-1.7 * dt); if (!v.driver && Math.abs(f) < 0.05) f = 0;
    v.yaw -= v.steer * clamp(f * 0.13 + (thr ? Math.sign(thr) * 0.35 : 0), -1.25, 1.25) * dt; v.vx = -s * f + c * r; v.vz = -c * f - s * r; v.pos.x += v.vx * dt; v.pos.z += v.vz * dt; v.pos.y = bed.level; this.walls(v);
    // the bank and the shallows stop it
    for (const [x, z] of [[0, -2.5], [0, 2.2], [0.8, -1.2], [-0.8, -1.2], [0.9, 1.2], [-0.9, 1.2]]) {
      v.toWorld(x, z, _a); const w = bed.reach(_a.x, _a.z); if (w > 1.5) continue; const e = 0.5, nx = bed.reach(_a.x + e, _a.z) - bed.reach(_a.x - e, _a.z), nz = bed.reach(_a.x, _a.z + e) - bed.reach(_a.x, _a.z - e), l = Math.hypot(nx, nz) || 1; this.shove(v, (nx / l) * Math.min(0.5, 1.5 - w), (nz / l) * Math.min(0.5, 1.5 - w), _a, 0.05);
    }
    v.pitch = damp(v.pitch, clamp(f * 0.0052 + (thr > 0 ? 0.03 : 0), -0.02, 0.13), 3, dt); v.roll = damp(v.roll, -v.steer * clamp(f / K.top, -1, 1) * 0.17, 4, dt);
  }
  // pushed out of something: moved back, the part of the speed going into it gone, and turned a little
  shove(v, dx, dz, at, bounce = 0.18) {
    const l = Math.hypot(dx, dz); if (l < 1e-5) return 0; const nx = dx / l, nz = dz / l, into = v.vx * nx + v.vz * nz; v.pos.x += dx; v.pos.z += dz; if (into >= 0) return 0;
    v.vx -= nx * into * (1 + bounce); v.vz -= nz * into * (1 + bounce); const rx = at.x - v.pos.x, rz = at.z - v.pos.z; v.yaw += clamp((rz * nx - rx * nz) * -into * 0.012, -0.05, 0.05); return -into;
  }
  bang(v, hit, at) {
    if (hit < 3 || this.game.time - (v.bangT || 0) < 0.25) return; v.bangT = this.game.time; const g = this.game; g.audio.crash(at, clamp(hit / 16, 0.15, 1), true); if (this.mine === v) { g.player.addShake(clamp(hit / 14, 0.1, 1)); g.pad.rumble(160, clamp(hit / 14, 0.2, 1), 0.5); } if (hit > 9) this.hurt(v, (hit - 9) * 6, null);
    for (let i = 0; i < Math.min(14, hit); i++) g.effects.sparks.emit(at.x, v.pos.y + 0.6, at.z, (Math.random() - 0.5) * 6, Math.random() * 4, (Math.random() - 0.5) * 6, 0.4, 0.03, 1, 0.7, 0.3, 1, 9, 1, 0);
  }
  walls(v) {
    const g = this.game, ph = g.physics, K = v.K, B = g.map.bounds, r = K.r;
    for (const z of K.circles) {
      const up = v.boat ? 0 : -z * Math.tan(v.pitch), y0 = v.pos.y + up + (v.boat ? 0.25 : 0.66), y1 = v.pos.y + up + K.tall - 0.1; // nose up on a slope, tail down
      v.toWorld(0, z, _b);
      for (const b of ph.near(_b.x, _b.z)) {
        if (!b.active || b.max.y <= y0 || b.min.y >= y1) continue; const px = clamp(_b.x, b.min.x, b.max.x), pz = clamp(_b.z, b.min.z, b.max.z); let dx = _b.x - px, dz = _b.z - pz, d = Math.hypot(dx, dz); if (d >= r) continue;
        const sp = v.speed || Math.hypot(v.vx, v.vz); if (b.crate !== undefined && sp > 4) { g.breakables.hitCrate(b.crate, 999, v.pos); v.vx *= 0.86; v.vz *= 0.86; continue; } if (b.barrel && sp > 5) { g.damageBarrel(b.barrel, 999); continue; }
        if (d < 1e-4) { const ex = [_b.x - b.min.x, b.max.x - _b.x, _b.z - b.min.z, b.max.z - _b.z], m = ex.indexOf(Math.min(...ex)); dx = m === 0 ? -1 : m === 1 ? 1 : 0; dz = m === 2 ? -1 : m === 3 ? 1 : 0; const q = r + ex[m]; _c.set(px, 0, pz); this.bang(v, this.shove(v, dx * q, dz * q, _c), _c); } else { const q = (r - d) / d; _c.set(px, 0, pz); this.bang(v, this.shove(v, dx * q, dz * q, _c), _c); }
        v.toWorld(0, z, _b);
      }
      for (const q of ph.ramps) { // the side of a ramp or bridge is a wall, its foot is not
        const px = clamp(_b.x, q.minX, q.maxX), pz = clamp(_b.z, q.minZ, q.maxZ), dx = _b.x - px, dz = _b.z - pz, d = Math.hypot(dx, dz); if (d >= r || ph.rampHeight(q, px, pz) <= y0) continue;
        _c.set(px, 0, pz); if (d > 1e-4) this.bang(v, this.shove(v, (dx / d) * (r - d), (dz / d) * (r - d), _c), _c); else { const a = _b.x - q.minX, b = q.maxX - _b.x, e = _b.z - q.minZ, f = q.maxZ - _b.z, m = Math.min(a, b, e, f); this.bang(v, this.shove(v, m === a ? -a - r : m === b ? b + r : 0, m === a || m === b ? 0 : m === e ? -e - r : f + r, _c), _c); } v.toWorld(0, z, _b);
      }
      _b.x < B.minX + r && this.shove(v, B.minX + r - _b.x, 0, _b); _b.x > B.maxX - r && this.shove(v, B.maxX - r - _b.x, 0, _b); _b.z < B.minZ + r && this.shove(v, 0, B.minZ + r - _b.z, _b); _b.z > B.maxZ - r && this.shove(v, 0, B.maxZ - r - _b.z, _b);
    }
    for (const o of this.list) {
      if (o === v || (o.dead && !o.group.visible) || Math.abs(o.pos.y - v.pos.y) > 1.6 || Math.hypot(o.pos.x - v.pos.x, o.pos.z - v.pos.z) > 6.5) continue;
      for (const z of K.circles) for (const q of o.K.circles) { v.toWorld(0, z, _b); o.toWorld(0, q, _d); const dx = _b.x - _d.x, dz = _b.z - _d.z, d = Math.hypot(dx, dz), m = r + o.K.r; if (d >= m || d < 1e-4) continue; const k = ((m - d) / d) * (o.dead ? 1 : 0.6), hit = this.shove(v, dx * k, dz * k, _c.copy(_b).lerp(_d, 0.5)); this.bang(v, hit, _c); if (!o.dead && this.own(o) && !(o.driver && o.driver.remote)) { o.vx -= (dx / d) * hit * 0.6; o.vz -= (dz / d) * hit * 0.6; o.pos.x -= dx * k * 0.6; o.pos.z -= dz * k * 0.6; } }
    }
  }
  // keeps people on foot out of it
  pushOut(pos, r) {
    for (const v of this.list) {
      if ((v.dead && !v.group.visible) || pos.y > v.pos.y + v.K.tall || pos.y < v.pos.y - 1.5) continue; if (Math.hypot(pos.x - v.pos.x, pos.z - v.pos.z) > 4) continue;
      for (const z of v.K.circles) { v.toWorld(0, z, _b); const dx = pos.x - _b.x, dz = pos.z - _b.z, d = Math.hypot(dx, dz), m = v.K.r + r * 0.6; if (d < m && d > 1e-4) { pos.x = _b.x + (dx / d) * m; pos.z = _b.z + (dz / d) * m; } }
    }
  }
  runOver(v) {
    if (v.speed < 4.5) return; const g = this.game, w = v.driver, mine = !!w && w.isPlayer, team = w ? (mine ? 'blue' : w.team) : '', [hw, hl] = v.K.half, dmg = Math.min(mine ? 200 : 80, (v.speed - 3) * (mine ? 13 : 8));
    const caught = (o) => { if (!o.alive || o.ride || Math.abs(o.pos.y - v.pos.y) > 1.3 || g.time - (v.hitAt.get(o) || -9) < 0.6) return false; const [x, z] = v.toLocal(o.pos.x, o.pos.z); if (Math.abs(x) > hw + 0.25 || Math.abs(z) > hl + 0.35) return false; if ((o.pos.x - v.pos.x) * v.vx + (o.pos.z - v.pos.z) * v.vz < 0) return false; v.hitAt.set(o, g.time); return true; };
    for (const b of g.ai.bots) {
      if (!team || b.team === team || !caught(b)) continue; _a.set(b.pos.x, b.pos.y + 1, b.pos.z); g.effects.blood(_a, _b.set(v.vx, 2, v.vz).normalize()); g.audio.thud(b.pos);
      if (mine) { this.tag = 'ram'; g.stats.shots++; g.weapons.applyBotHit(b, dmg, false, _a.clone(), v.speed, RAM); this.tag = ''; g.player.addShake(0.3); } else if (!w.remote && b.takeDamage(dmg, false, null, v.pos, w)) g.onBotKilledByBot(w, b, 'Run over');
    }
    if (team === 'red' && w && !w.remote && caught(g.player)) { g.fragKill = 'Run over'; g.player.takeDamage(dmg, v.pos, w.name); g.fragKill = null; g.audio.thud(null); }
  }

  // ---------------- the gun ----------------
  gun(v, dt, c) {
    const g = this.game, p = g.player, cam = g.camera; v.cool -= dt; if (v.heat >= 1) { if (!v.jam) g.audio.hiss(v.pos); v.jam = true; } else if (v.jam && v.heat < 0.28) v.jam = false;
    // what the crosshair is on, seen from the camera behind the vehicle
    cam.getWorldDirection(_d); const skip = cam.position.distanceTo(v.pos) + 1.5; _a.copy(cam.position).addScaledVector(_d, skip); const wall = g.physics.raycast(_a, _d, 230), man = g.ai.raycastBots(_a, _d, wall ? wall.t : 230), far = man ? man.t : wall ? wall.t : 230; _c.copy(_a).addScaledVector(_d, Math.max(4, far));
    v.muzzle(_b); _d.subVectors(_c, _b).normalize(); v.aimYaw = Math.atan2(-_d.x, -_d.z); v.aimPitch = Math.asin(clamp(_d.y, -1, 1));
    if (!c.fire || v.jam || v.cool > 0) { if (v.cool < -0.12) v.heat = Math.max(0, v.heat - dt * 0.36); return; }
    v.cool = 0.104; v.heat = Math.min(1, v.heat + 0.032); const w = g.weapons, o = _b.clone(); _d.x += (Math.random() - 0.5) * 0.011; _d.y += (Math.random() - 0.5) * 0.011; _d.z += (Math.random() - 0.5) * 0.011; const dir = _d.normalize().clone(), res = w.traceRay(o, dir, 240); g.stats.shots++; this.tag = 'veh';
    if (res.kind === 'bot') { const h = res.hit, dmg = GUN.damage * (h.region === 'head' ? 1.7 : h.region === 'legs' ? 0.85 : 1) * (h.t > 80 ? 0.75 : 1); g.effects.blood(h.point, dir); w.applyBotHit(h.bot, dmg, h.region === 'head', h.point.clone(), h.t, GUN); } else if (res.kind === 'vehicle') this.shot(res.hit, GUN.damage); else if (res.kind === 'world') w.worldImpact(GUN, res.hit, GUN.damage); this.tag = '';
    g.effects.tracer(o, w._end, 0xffd27a, 460, 8); this.bark(v, o); p.addShake(0.05); g.notifyNoise(v.pos, 45); if (g.online) g.net.onShot(); g.pad.rumble(60, 0.25, 0.35);
  }
  bark(v, at) { const g = this.game; g.audio.gunshot('lmg', false, this.mine === v ? null : at); const f = v.mesh.flash, s = (0.8 + Math.random() * 0.5) * Math.sqrt(g.settings.muzzleFlash); f.visible = s > 0; f.scale.setScalar(Math.max(0.01, s)); f.rotation.z = Math.random() * 3; v.flash = 0.045; }
  // the first vehicle a bullet meets: { v, t, point, normal }
  raycast(o, d, max) {
    if (!this.on) return null; let best = max, hit = null; const mine = this.mine;
    for (const v of this.list) {
      if (v.dead || v === mine) continue; _a.subVectors(v.pos, o); const along = _a.dot(d); if (along < -3 || along > best + 3 || _a.lengthSq() - along * along > 10) continue;
      _q.copy(v.group.quaternion).invert(); const lo = _b.subVectors(o, v.group.position).applyQuaternion(_q), ld = _c.copy(d).applyQuaternion(_q), [w, l] = v.K.half;
      for (const [x0, y0, z0, x1, y1, z1] of v.boat ? [[-w, -0.1, -l + 0.3, w, 0.58, l - 0.2], [-0.4, 0.5, -0.1, 0.4, 1.1, 0.55], [-0.24, 0.5, 2.1, 0.24, 1.02, 2.9]] : [[-w, 0.12, -l + 0.1, w, 0.78, l - 0.2], [-0.45, 0.7, 1.1, 0.45, 1.05, l - 0.1], [-0.55, 0.7, -1.5, 0.55, 0.92, -0.55]]) {
        let t0 = 0, t1 = best, ax = 0, ok = true; for (const [k, a, b] of [['x', x0, x1], ['y', y0, y1], ['z', z0, z1]]) { const i = 1 / (Math.abs(ld[k]) < 1e-9 ? 1e-9 : ld[k]); let p = (a - lo[k]) * i, q = (b - lo[k]) * i; if (p > q) [p, q] = [q, p]; if (p > t0) { t0 = p; ax = k; } t1 = Math.min(t1, q); if (t0 > t1) { ok = false; break; } }
        if (!ok || !ax || t0 >= best) continue; best = t0; const n = V(); n[ax] = -Math.sign(ld[ax]); hit = { v, t: t0, point: V().copy(o).addScaledVector(d, t0), normal: n.applyQuaternion(v.group.quaternion) };
      }
    }
    return hit;
  }
  // a bullet of yours in the bodywork
  shot(h, dmg) { const g = this.game; g.effects.impact(h.point, h.normal, 'metal'); if (this.team(h.v) === 'blue') return; if (this.team(h.v)) { g.hud.hit(false, false); if (g.settings.hitSounds !== false) g.audio.hitmarker(); } g.audio.barrelHit(h.point); this.hurt(h.v, dmg * 0.55, g.player); }
  // someone inside is hit: the vehicle takes part of it
  shield(who, amount, by) { this.hurt(who.ride.v, amount * 0.55, by); return amount * 0.55; }
  blast(pos, radius, dmg, by, ghost) { if (ghost) return; for (const v of [...this.list]) { if (v.dead) continue; const d = Math.max(0, v.gap(pos) + Math.max(0, Math.abs(pos.y - v.pos.y) - 1.4)); if (d > radius) continue; const t = this.team(v); if (t && t === (by ? by.team : 'blue')) continue; if (t && !by) this.game.hud.hit(false, false); this.hurt(v, dmg * 2.1 * Math.pow(1 - d / radius, 0.7), by || this.game.player); } }
  hurt(v, dmg, by) {
    if (v.dead || dmg <= 0) return; const g = this.game; if (g.online) { if (v.owner && v.owner !== g.net.myId) { if (by) g.net.sendFx({ k: 'v', i: v.id, d: Math.round(dmg) }); return; } if (!v.owner && by === g.player) g.net.sendFx({ k: 'v', i: v.id, d: Math.round(dmg) }); }
    v.hp -= dmg; if (by) { v.by = by; if (by === g.player) v.byPeer = ''; } if (v.hp <= 0) this.wreck(v);
  }
  // online: another player hit it
  netHurt(v, dmg, from, id) { if (!v || v.dead) return; v.byPeer = id; v.by = from || null; if (this.own(v)) { v.hp -= dmg; if (v.hp <= 0) this.wreck(v); } }
  wreck(v) {
    if (v.dead) return; const g = this.game, by = v.by, me = by === g.player, riders = v.seats.slice(); v.hp = 0; v.dead = g.time || 0.01; v.vx = v.vz = 0; const at = v.pos.clone(); at.y += 0.8; for (const w of riders) if (w) { w.ride = null; w.pos.copy(this.spot(v, Math.max(0, riders.indexOf(w)))); } v.seats.fill(null);
    for (const w of riders) {
      if (!w || !w.alive || w.remote) continue; if (w.isPlayer) { if (g.online && v.byPeer) { const f = g.net.who(v.byPeer); if (f) g.net.lastAttacker = { id: v.byPeer, name: f.name, w: 'veh', hs: false, at: g.time }; } w.spawnProtect = 0; g.fragKill = 'Explosion'; w.takeDamage(999, at, by && !me ? by.name : 'Wreck'); g.fragKill = null; } else if (me) { if (w.takeDamage(999, false, null, at)) g.onBotKilled(w, { headshot: false, weapon: 'Vehicle blast', distance: g.player.pos.distanceTo(at) }); } else if (by && by.team !== w.team) { if (w.takeDamage(999, false, null, at, by)) g.onBotKilledByBot(by, w, 'Vehicle blast'); } else if (w.alive) w.die(false);
    }
    g.explode(at, 6.5, 130, 'Vehicle blast', me ? null : by && by.team ? by : null, !by || !!by.remote); if (me && riders.some((w) => w && !w.isPlayer && w.team === 'red')) { g.hud.medal('Vehicle Destroyed', 100); g.stats.score += 100; g.awardXp(100); }
    const M = v.mesh, burnt = M.burn(); M.lod(false); for (const [m] of v.skins) if (m.name !== 'glass') m.material = burnt; M.top.visible = M.steer.visible = false; g.audio.engine(v.id, null);
  }
  // burnt out for a while, gone, and back at its place later
  rest(v, dt) {
    const g = this.game, t = g.time - v.dead; if (t < 11 && v.group.visible) { if (!v.boat && v.pos.y > 0.01) v.pos.y = Math.max(g.physics.groundHeight(v.pos.x, v.pos.z, 0.3, v.pos.y + 0.3), v.pos.y - 6 * dt); if (v.boat) v.pos.y -= dt * 0.13; v.place(0); if (Math.random() < dt * 14) { const e = g.effects; e.smoke.emit(v.pos.x + Math.random() - 0.5, v.pos.y + 0.9, v.pos.z + Math.random() - 0.5, 0.2, 1.4 + Math.random(), 0.1, 1.8, 0.5, 0.07, 0.07, 0.07, 0.5, -0.4, 0.8, 1.5); if (t < 8) e.sparks.emit(v.pos.x + (Math.random() - 0.5) * 1.2, v.pos.y + 0.7, v.pos.z + (Math.random() - 0.5) * 1.2, 0, 1.6, 0, 0.5, 0.22, 1, 0.5, 0.12, 0.9, -1, 1, -0.3); } } else v.group.visible = false;
    if (t > BACK && (g.player.pos.x - v.home.x) ** 2 + (g.player.pos.z - v.home.z) ** 2 > 16) { const r = v.rev; v.reset(); v.rev = r; v.owner = ''; }
  }

  // ---------------- looks and sound ----------------
  puff(v, n) { const e = this.game.effects.smoke; for (let i = 0; i < n; i++) { v.toWorld((i % 2 ? 0.8 : -0.8) + (Math.random() - 0.5) * 0.3, 1.2, _a); e.emit(_a.x, _a.y + 0.15, _a.z, -v.vx * 0.05 + (Math.random() - 0.5), 0.5 + Math.random() * 0.6, -v.vz * 0.05 + (Math.random() - 0.5), 0.9 + Math.random() * 0.6, 0.42, 0.6, 0.53, 0.42, 0.12, -0.15, 1.6, 2.6); } }
  smoke(v, dt) {
    const g = this.game, e = g.effects.smoke, far = v.pos.distanceTo(g.camera.position); if (far > 110) return; v.dust -= dt * (g.quality.low ? 10 : 30) * Math.min(1, v.speed / 12);
    if (v.dust < 0 && v.speed > 3) { v.dust = 1; const f = v.fwd(); if (v.boat) { for (const s of [-1, 1]) { v.toWorld(s * 0.5, 2.6, _a); e.emit(_a.x, _a.y + 0.1, _a.z, v.vx * 0.15 + s, 0.9 + v.speed * 0.09, v.vz * 0.15, 0.8, 0.34, 0.93, 0.97, 1, 0.17, 5, 1, 2.4); if (v.speed > 7) { v.toWorld(s * 1.0, -1.2, _a); e.emit(_a.x, _a.y + 0.1, _a.z, v.vx * 0.4 + Math.cos(v.yaw) * s * 2.4, 1.2, v.vz * 0.4 - Math.sin(v.yaw) * s * 2.4, 0.5, 0.2, 0.95, 0.98, 1, 0.18, 7, 1, 2); } } } else if (v.air < 0.05) { if (v.wet > 0.1) { for (const s of [-1, 1]) { v.toWorld(s * 0.95, -0.9, _a); e.emit(_a.x, g.physics.bed.level + 0.05, _a.z, v.vx * 0.4 + Math.cos(v.yaw) * s * 2, 2.2, v.vz * 0.4 - Math.sin(v.yaw) * s * 2, 0.6, 0.24, 0.93, 0.97, 1, 0.35, 7, 1, 1.4); } } else if (Math.abs(f) > 5 || v.hand) this.puff(v, v.hand ? 3 : 1); } }
    const q = v.hp / v.K.hp; if (q < 0.5 && Math.random() < dt * (q < 0.22 ? 16 : 7)) { v.toWorld(0, v.boat ? 2.4 : 1.4, _a); const s = q < 0.22 ? 0.1 : 0.45; e.emit(_a.x, _a.y + 1, _a.z, v.vx * 0.3, 1.2, v.vz * 0.3, 1.1, 0.3, s, s, s, 0.4, -0.5, 1, 1.8); if (q < 0.22) g.effects.sparks.emit(_a.x, _a.y + 0.95, _a.z, v.vx * 0.6, 1.2, v.vz * 0.6, 0.35, 0.16, 1, 0.5, 0.12, 0.9, -1, 1, -0.2); }
  }
  // your own body at the wheel, seen from behind
  driverBody(dt) {
    const g = this.game, r = g.player.ride, show = !!r && r.seat === 0 && g.player.alive && !g.killcam.on; if (!show) { if (this.me) this.me.group.visible = false; return; }
    if (!this.me) { this.me = new SoldierRig('blue', g.weapons.def.id || 'm4', { shadows: g.renderer.shadowMap.enabled, low: g.quality.low }); g.scene.add(this.me.group); } const m = this.me; if (m.group.parent !== g.scene) g.scene.add(m.group); m.group.visible = true; m.group.position.copy(g.player.pos); m.group.quaternion.copy(r.v.group.quaternion); m.update(dt, this.act(r.v, 0, { pitch: 0, reload: -1 })); if (r.fresh !== m) { r.fresh = m; for (let i = 0; i < 6; i++) m.update(0.1, this.act(r.v, 0, { pitch: 0, reload: -1 })); }
  }
  sounds() {
    const g = this.game, L = g.camera.position, live = this.list.filter((v) => !v.dead && v.driver).map((v) => [v === this.mine ? -1 : v.pos.distanceTo(L), v]).sort((a, b) => a[0] - b[0]).slice(0, 3); for (const v of this.list) if (!live.some((l) => l[1] === v)) g.audio.engine(v.id, null);
    for (const [d, v] of live) { if (d > 90) { g.audio.engine(v.id, null); continue; } const f = Math.min(1, Math.abs(v.fwd()) / v.K.top), gear = v.boat ? f : (f * 3.4) % 1 * 0.55 + f * 0.6; g.audio.engine(v.id, { boat: v.boat, rev: clamp(0.12 + gear * 0.8 + Math.abs(v.thr) * 0.14, 0, 1.2), load: Math.abs(v.thr), pos: d < 0 ? null : v.pos }); }
  }

  // ---------------- bots ----------------
  free(v, b) { const t = this.team(v); return !v.dead && v.seats.indexOf(null) >= 0 && (!t || t === b.team); }
  // now and then someone near a parked vehicle takes it out, and people close by climb in with whoever drives
  recruit(dt) {
    this.recruitT -= dt; if (this.recruitT > 0) return; this.recruitT = 0.7; const g = this.game, p = g.player, bots = g.ai.bots, fit = (b) => b.alive && !b.remote && !b.ride && !b.boarding && !b.seeing && !b.climb && g.time > (b.rideT || 0) && !b.dummy;
    for (const v of this.list) {
      if (v.dead || v.seats.indexOf(null) < 0) continue; const w = v.driver;
      if (w) { if (v.speed < 3 && v.hp > v.K.hp * 0.35 && (!w.isPlayer || (v.still += 0.7) > 0.6)) { let n = v.seats.filter((s) => !s).length - bots.filter((b) => b.boarding === v).length; for (const b of bots) if (n > 0 && b.team === (w.isPlayer ? 'blue' : w.team) && fit(b) && v.gap(b.pos) < 9) { b.boarding = v; b.boardT = g.time + 4; n--; } } else v.still = 0; continue; }
      if (v.hp < v.K.hp * 0.6 || v.seats.some(Boolean) || Math.random() > 0.3 || bots.some((b) => b.boarding === v)) continue; const b = bots.find((o) => fit(o) && v.gap(o.pos) < 26 && !(g.modes.obj && g.modes.obj.busy && g.modes.obj.busy(o)) && (!v.home.side || v.home.side === (o.team === 'blue' ? 1 : -1)) && Math.abs(o.pos.y - v.pos.y) < 1); if (!b) continue;
      // one of each kind for a team at a time, and the last one near you is yours
      if (this.list.some((o) => o !== v && o.kind === v.kind && (this.team(o) === b.team || bots.some((q) => q.boarding === o && q.team === b.team)) && !(o.driver && o.driver.isPlayer))) continue; if (b.team === 'blue' && p.alive && !p.ride && v.gap(p.pos) < 30 && !this.list.some((o) => o !== v && o.kind === v.kind && o.home.side === v.home.side && !o.dead && o.atHome && !o.driver)) continue;
      b.boarding = v; b.boardT = g.time + 11; b.repathTimer = 0; b.path = null;
    }
  }
  // follow the loop, back up when stuck, slow down to shoot, get out when it is falling apart or after a while
  think(v, b, dt) {
    const g = this.game, R = this.routes[v.kind]; if (!R.length) return [0, 0, true]; const nearest = () => { let k = 0, d = Infinity; R.forEach(([x, z], i) => { const q = (x - v.pos.x) ** 2 + (z - v.pos.z) ** 2; if (q < d) { d = q; k = i; } }); return k; };
    let a = v.ai; if (!a || a.b !== b) { a = v.ai = { b, t: 0, wait: 2.2, end: 45 + Math.random() * 45, dir: Math.random() < 0.5 ? 1 : -1, i: -1, lead: [], stuck: 0, back: 0, n: 0 }; if (!v.boat && Math.abs(v.pos.z) > 70) { const s = Math.sign(v.pos.z); a.lead = [[1.5, s * 95], [1, s * 78], [1, s * 60]]; } }
    a.t += dt; if (a.wait > 0) { a.wait -= dt; if (!v.seats.includes(null)) a.wait = 0; return [0, 0, true]; }
    if (v.hp < v.K.hp * 0.25 || a.n > 4 || (a.t > a.end && !b.seeing)) { if (v.speed < 3 || a.n > 4) { for (const w of v.seats.slice()) if (w && !w.isPlayer) this.leave(w); v.ai = null; } return [0, 0, true]; }
    if (a.back > 0) { a.back -= dt; return [-0.8, a.turn, false]; }
    const job = g.modes.job(b), gap = job && job.zone ? Math.hypot(job.pos.x - v.pos.x, job.pos.z - v.pos.z) : 99, isle = v.boat && job && job.zone && g.map.lake.reach(job.pos.x, job.pos.z) < 0 && Math.hypot(job.pos.x, job.pos.z) < g.map.lake.isle;
    if (gap < (isle ? 17 : 13) || (isle && gap < 24 && a.stuck > 0.8)) { a.t = Math.max(a.t, a.end + 1); a.n = Math.max(a.n, v.boat ? 5 : 0); return [0, 0, true]; } // there: everybody out
    let to = isle && gap < 34 ? [job.pos.x, job.pos.z] : a.lead[0]; if (to && to !== a.lead[0]) a.i = -1; else if (to) { if (Math.hypot(to[0] - v.pos.x, to[1] - v.pos.z) < 7) { a.lead.shift(); return [0.5, 0, false]; } } else { if (a.i < 0) { a.i = nearest(); const n = R.length, q = R[(a.i + 1) % n], o = R[a.i], tx = q[0] - o[0], tz = q[1] - o[1]; if (-Math.sin(v.yaw) * tx - Math.cos(v.yaw) * tz < 0) a.dir = -1; else a.dir = 1; } const n = R.length; for (let k = 0; k < 3 && Math.hypot(R[a.i][0] - v.pos.x, R[a.i][1] - v.pos.z) < (v.boat ? 11 : 9); k++) a.i = (a.i + a.dir + n) % n; to = R[a.i]; }
    let turn = wrap(Math.atan2(-(to[0] - v.pos.x), -(to[1] - v.pos.z)) - v.yaw), slow = 1; for (const o of this.list) { if (o === v || o.dead) continue; const [x, z] = v.toLocal(o.pos.x, o.pos.z); if (z < 0 && z > -11 && Math.abs(x) < 2.6) { turn += x > 0 ? 0.5 : -0.5; slow = 0.6; } }
    if (v.speed < 0.9) { a.stuck += dt; if (a.stuck > 1.4) { a.stuck = 0; a.back = 1.1; a.turn = Math.sign(turn) || 1; a.n++; } } else { a.stuck = 0; if (a.t % 12 < dt) a.n = Math.max(0, a.n - 1); }
    const want = (b.seeing ? 6.5 : v.boat ? 11 : 12) * slow / (1 + Math.abs(turn) * 1.4), f = v.fwd(); return [f < want ? 0.85 : f > want + 3 ? -0.5 : 0.1, clamp(-turn * 2.1, -1, 1), false];
  }

  // ---------------- online ----------------
  fields() {
    if (!this.on) return null; const r = this.game.player.ride, me = this.game.net.myId, R = (n, k) => Math.round(n * k);
    return { vh: r ? `${r.v.id}.${r.seat}` : '', vs: this.list.filter((v) => v.owner && v.owner === me).map((v) => [v.id, v.rev, R(v.pos.x, 20), R(v.pos.y, 20), R(v.pos.z, 20), R(wrap(v.yaw), 100), Math.max(0, Math.ceil(v.hp)), R(v.steer, 10)].join()).join('|') };
  }
  sync() {
    const g = this.game, me = g.net.myId, here = g.net.remotes; for (const v of this.list) if (v.owner && v.owner !== me && !here.has(v.owner)) v.owner = '';
    for (const [id, b] of here) {
      const s = b.net && b.net.vs; if (typeof s !== 'string' || !s) continue;
      for (const part of s.split('|').slice(0, 12)) {
        const [i, rev, x, y, z, yaw, hp, st] = part.split(',').map(Number), v = this.list[i]; if (!v || ![rev, x, y, z, yaw, hp].every(Number.isFinite) || rev < v.rev || (rev === v.rev && v.owner !== id && v.owner && v.owner > id)) continue;
        if (rev === v.rev && v.owner !== id && v.owner === me && this.driving && this.mine === v) { v.rev++; continue; } if (v.dead) { if (hp > 0 && rev > v.deadRev) v.reset(); else continue; } const fresh = v.owner !== id; v.rev = rev; v.owner = id; v.hp = hp; v.net = { x: x / 20, y: y / 20, z: z / 20, yaw: yaw / 100, st: (st || 0) / 10 }; if (fresh && Math.hypot(v.net.x - v.pos.x, v.net.z - v.pos.z) > 12) { v.pos.set(v.net.x, v.net.y, v.net.z); v.yaw = v.net.yaw; } if (hp <= 0) { v.deadRev = rev; this.wreck(v); }
      }
    }
  }
  follow(v, dt) {
    const n = v.net; if (!n) return; const k = 1 - Math.exp(-11 * dt), ox = v.pos.x, oz = v.pos.z; if (Math.hypot(n.x - ox, n.z - oz) > 14) { v.pos.set(n.x, n.y, n.z); v.yaw = n.yaw; } v.pos.x += (n.x - v.pos.x) * k; v.pos.y += (n.y - v.pos.y) * k; v.pos.z += (n.z - v.pos.z) * k; v.yaw += wrap(n.yaw - v.yaw) * k; v.steer = damp(v.steer, n.st, 8, dt);
    const q = 1 - Math.exp(-8 * dt), i = 1 / Math.max(dt, 1e-3); v.vx += ((v.pos.x - ox) * i - v.vx) * q; v.vz += ((v.pos.z - oz) * i - v.vz) * q; v.speed = Math.hypot(v.vx, v.vz); v.thr = v.driver ? 0.6 : 0;
    if (v.boat) { v.pitch = damp(v.pitch, clamp(v.speed * 0.006, 0, 0.12), 3, dt); v.roll = damp(v.roll, -v.steer * Math.min(1, v.speed / v.K.top) * 0.17, 4, dt); return; }
    const ph = this.game.physics, H = v.K.wheels.map(([x, z]) => { v.toWorld(x, z, _a); return ph.groundHeight(_a.x, _a.z, 0.16, v.pos.y + 0.62); }), up = v.pos.y > Math.max(...H) + 0.25; v.air = up ? 0.2 : 0; v.pitch = damp(v.pitch, up ? 0 : Math.atan2((H[0] + H[1] - H[2] - H[3]) / 2, 2.3), 9, dt); v.roll = damp(v.roll, up ? 0 : Math.atan2((H[1] + H[3] - H[0] - H[2]) / 2, 1.68), 9, dt); v.wet = ph.water(v.pos.x, v.pos.z, v.pos.y);
  }

  // ---------------- replays, signs and map ----------------
  snap() { return this.on ? this.list.map((v) => [v.group.position.x, v.group.position.y, v.group.position.z, v.group.quaternion.x, v.group.quaternion.y, v.group.quaternion.z, v.group.quaternion.w, v.group.visible && !v.dead]) : null; }
  show(a, b, k) { if (!a) return; this.list.forEach((v, i) => { const p = a[i], q = (b && b[i]) || p; if (!p) return; _a.set(p[0], p[1], p[2]); _b.set(q[0], q[1], q[2]); if (_a.distanceTo(_b) < 4) _a.lerp(_b, k); v.group.position.copy(_a); v.group.quaternion.set(p[3], p[4], p[5], p[6]).slerp(_q2.set(q[3], q[4], q[5], q[6]), k); v.group.visible = p[7]; }); }
  marks(list) { const p = this.game.player; if (!this.on || p.ride || !p.alive) return; for (const v of this.list) { const d = v.pos.distanceTo(p.pos); if (v.dead || v.seats.some(Boolean) || d > 48 || d < 3.4) continue; list.push({ x: v.pos.x, y: v.pos.y + 2.3, z: v.pos.z, icon: '▾', color: '#ffe08a', text: v.K.name, dist: true, size: 'none' }); } }
  chart(g, X, Z, unit, uav) {
    for (const v of this.list) { if (v.dead) continue; const t = this.team(v); if (t === 'red' && !uav && !v.seats.some((w) => w && this.game.time - (w.lastShotTime || -9) < 1.5)) continue; g.save(); g.translate(X(v.pos.x), Z(v.pos.z)); g.rotate(-v.yaw); g.globalAlpha = 1; g.fillStyle = t === 'blue' ? '#5fd0ff' : t === 'red' ? '#ff3b30' : '#f2f2ee'; g.strokeStyle = 'rgba(0,0,0,.7)'; g.lineWidth = unit * 0.9; g.beginPath(); if (v.boat) { g.moveTo(0, -unit * 6); g.quadraticCurveTo(unit * 3.4, -unit * 2, unit * 2.8, unit * 5); g.lineTo(-unit * 2.8, unit * 5); g.quadraticCurveTo(-unit * 3.4, -unit * 2, 0, -unit * 6); } else g.roundRect(-unit * 2.8, -unit * 4.6, unit * 5.6, unit * 9.2, unit * 1.4); g.fill(); g.stroke(); g.restore(); }
  }
  prompt() { const g = this.game, o = this.offer; if (!o) return ''; const what = o.seat === 0 ? `DRIVE ${o.v.boat ? 'BOAT' : 'BUGGY'}` : 'RIDE ALONG'; return g.touching ? `TAP ✋ TO ${what}` : `${g.key('use')} TO ${what}`; }
}

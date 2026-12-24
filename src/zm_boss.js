// The three bosses of Zombies: what they do, where their glowing core sits, and the guns they leave behind.
import { THREE, V, flat, rnd, SITE } from './zm_stage.js';
import { healthFor } from './zm_data.js';
import { trick } from './zm_fair.js';

export const EVERY = 7, BOSS_KINDS = ['boss', 'boss2', 'boss3'];
export const BOSS = {
  boss: { get name() { return SITE.boss; }, tip: 'Get out of the red ring when it stamps', hex: 0xa060ff, prize: 'lance' },
  boss2: { name: 'The Furnace', tip: 'It throws fire. Keep moving and leave the red circles', hex: 0xff7a2a, prize: 'pyre' },
  boss3: { name: 'The Ram', tip: 'Step aside when it charges and let it hit a wall', hex: 0xff4a3a, prize: 'pull' }
};
export const bossRound = (r) => r > 0 && r % EVERY === 0, bossesIn = (r) => (!bossRound(r) ? 0 : r >= EVERY * 4 ? 2 : 1);
export const kindFor = (r, i = 0) => BOSS_KINDS[(Math.max(1, Math.round(r / EVERY)) - 1 + i) % 3];
// how badly hurt it is; the core moves each time it cracks, and in the end everything hurts it
export const stageOf = (b) => { const k = b.hp / b.maxHp; return k > 0.7 ? 0 : k > 0.42 ? 1 : k > 0.16 ? 2 : 3; };

// a bullet of yours: the core takes three times as much, the hide very little until the core is gone
export function weigh(b, dmg, point, from) {
  const s = stageOf(b); if (s > 2) return dmg * 1.5; const c = b.rig.coreAt(b._core ||= V()); if (!c) return dmg; const dx = point.x - from.x, dy = point.y - from.y, dz = point.z - from.z, len = Math.hypot(dx, dy, dz) || 1, k = ((c.x - from.x) * dx + (c.y - from.y) * dy + (c.z - from.z) * dz) / len, off = Math.sqrt(Math.max(0, c.distanceToSquared(from) - k * k));
  if (off < 0.36 && k - len < 0.62) { b.z.burstOf(c, 0xffe14a, 7, 4); b.game.audio.zap(c, 0.25); return dmg * 3; } return dmg * 0.6;
}

// ------------------------------------------------------------ thinking (only where the horde is run). True while it is too busy to chase
export function act(b, dt) {
  const z = b.z, low = b.hp < b.maxHp * 0.42, stage = stageOf(b); if (stage > b.stage) { b.stage = stage; b.wind = 0; b.charge = null; if (stage < 4) { b.stun = 2.6; b.specialCool = Math.max(b.specialCool, 3.4); z.tell('crack', { n: z.bodies.indexOf(b), x: b.pos.x, z: b.pos.z }); } }
  if (SITE.fair && b.kind === 'boss' && !b.charge && b.stun <= 0 && !(b.wind > 0) && trick(b, dt, low)) return true;
  if (b.stun > 0) { b.swing = -1; b.vel.x *= 0.7; b.vel.z *= 0.7; return true; }
  if (b.charge) return charging(b, dt);
  if (b.wind > 0) { b.wind -= dt; b.vel.x *= 0.7; b.vel.z *= 0.7; if (b.aim) b.face(b.aim.x, b.aim.z, dt, 6); if (b.wind <= 0) strike(b, low); return true; }
  b.speed = b.kind === 'boss2' ? (low ? 2.4 : 1.8) : low ? 3.0 : 2.2; if ((b.specialCool -= dt) > 0 || b.swing >= 0) return false;
  const near = z.live().map((p) => [flat(p.pos, b.pos), p]).sort((x, y) => x[0] - y[0]); if (!near.length) return false;
  if (b.kind === 'boss') { if (near[0][0] < 6) { b.specialCool = low ? 5 : 8; b.wind = 1; b.aim = null; b.swing = 0; b.struck = true; z.tell('wind', { x: b.pos.x, z: b.pos.z }); } return false; }
  const eye = V(b.pos.x, 1.3, b.pos.z), min = b.kind === 'boss2' ? 3 : 4, hit = near.find(([d, p]) => d > min && d < 24 && b.game.physics.lineOfSight(eye, V(p.pos.x, p.pos.y + 1.2, p.pos.z))); if (!hit) return false;
  const p = hit[1]; b.aim = V(p.pos.x, 0, p.pos.z); b.wind = 0.95;
  if (b.kind === 'boss2') { b.specialCool = low ? 4 : 6; b.swing = 0; b.struck = true; b.mark = p; z.tell('brew', { x: b.pos.x, z: b.pos.z }); return true; }
  // the Ram picks its line now and sticks to it
  const dx = p.pos.x - b.pos.x, dz = p.pos.z - b.pos.z, d = Math.hypot(dx, dz) || 1, wall = b.game.physics.raycast(V(b.pos.x, 0.9, b.pos.z), V(dx / d, 0, dz / d), 24); b.dash = { x: dx / d, z: dz / d, left: Math.min(24, (wall ? wall.t : 24) + 0.5), t: 0, still: 0, hit: new Set() }; b.specialCool = low ? 6 : 8.5; z.tell('roar', { x: b.pos.x, z: b.pos.z, dx: +(dx / d).toFixed(3), dz: +(dz / d).toFixed(3), l: +b.dash.left.toFixed(1) }); return true;
}
function strike(b, low) {
  const z = b.z; if (b.kind === 'boss') { z.tell('slam', { x: b.pos.x, z: b.pos.z }); return; } if (b.kind === 'boss3') { b.charge = b.dash; b.dash = null; return; }
  const p = b.mark && b.mark.alive ? b.mark.pos : b.aim, balls = [[p.x, p.z]]; if (low) for (const s of [-1, 1]) { const a = Math.atan2(p.x - b.pos.x, p.z - b.pos.z) + s * 0.45, d = flat(p, b.pos); balls.push([b.pos.x + Math.sin(a) * d, b.pos.z + Math.cos(a) * d]); }
  z.tell('ball', { x: b.pos.x, z: b.pos.z, l: balls.map((q) => q.map((v) => +v.toFixed(1))) });
}
function charging(b, dt) {
  const z = b.z, c = b.charge, sp = b.cold > 0 ? 6 : 11.5, moved = c.px === undefined ? 9 : Math.hypot(b.pos.x - c.px, b.pos.z - c.pz); c.t += dt; c.left -= c.px === undefined ? 0 : moved; c.still = moved < sp * dt * 0.35 ? c.still + dt : 0; c.px = b.pos.x; c.pz = b.pos.z;
  b.swing = -1; b.vel.x = c.x * sp; b.vel.z = c.z * sp; b.yaw = Math.atan2(-c.x, -c.z);
  for (const p of z.live()) if (!c.hit.has(p) && flat(p.pos, b.pos) < 1.7 && Math.abs(p.pos.y - b.pos.y) < 1.6) { c.hit.add(p); const was = b.dmg; b.dmg = 75; z.claw(b, p); b.dmg = was; if (p === b.game.player) { p.vel.x += c.x * 11; p.vel.z += c.z * 11; p.vel.y = 4; p.grounded = false; } }
  // anything small in the way goes flying
  for (const o of z.bodies) if (o !== b && o.alive && !o.big && o.phase === 'chase' && flat(o.pos, b.pos) < 1.4) { o.hp = 0; o.die(false, null); o.fling.set(c.x * 11 + rnd(-3, 3), rnd(4, 6), c.z * 11 + rnd(-3, 3)); }
  if (c.still > 0.09 || c.left <= 0.4 || c.t > 2.6) { const wall = c.still > 0.09 || c.left <= 0.4; b.charge = null; b.vel.x = b.vel.z = 0; if (wall) { b.stun = 2.8; z.tell('crash', { n: z.bodies.indexOf(b), x: b.pos.x + c.x * 0.8, z: b.pos.z + c.z * 0.8 }); } } return true;
}

// ------------------------------------------------------------ what everybody sees, and what it does to you. True if it was one of these
export function hear(z, k, e, P, far) {
  const g = z.game, p = g.player, hurt = (r, dmg, at, by) => { if (p.alive && !p.down && flat(p.pos, at) < r && p.pos.y < 1.4) p.takeDamage(dmg, at, by); if (z.lead) for (const b of g.ai.allies) if (!b.remote && b.alive && flat(b.pos, at) < r && b.takeDamage(dmg * 0.5, false, null, at, z.bodies[0])) z.allyDown(b); };
  const boom = (z.booms ||= []), body = z.bodies[e.n];
  if (k === 'crack') { const at = V(e.x, 1.9, e.z); z.burstOf(at, 0xffe14a, 60, 9); g.effects.flashAt(at, 22, 0.35, 0xffe14a, 18); g.audio.explosion(at); g.audio.undead(at, 'scream', 0.4); if (body) { body.stun = 2.6; } p.addShake(Math.max(0, 0.8 - far * 0.05)); if (body && stageOf(body) > 2) z.speak('zcrack', 3, 0.5); g.hud.notify('THE CORE CRACKED', body && stageOf(body) > 2 ? 'Now shoot it anywhere' : 'It is stunned. The core has moved', 2.2, 'streak'); }
  else if (k === 'crash') { const at = V(e.x, 1, e.z); g.audio.slam(at); for (let i = 0; i < 22; i++) g.effects.impact(V(e.x + rnd(-0.8, 0.8), rnd(0.1, 2.4), e.z + rnd(-0.8, 0.8)), V(rnd(-1, 1), 0.5, rnd(-1, 1)), 'concrete'); p.addShake(Math.max(0, 1.2 - far * 0.08)); if (body) body.stun = 2.8; }
  else if (k === 'brew') { const at = V(e.x, 2.4, e.z); g.audio.undead(at, 'scream', 0.6); g.effects.flashAt(at, 14, 0.9, 0xff7a2a, 12); z.burstOf(at, 0xff7a2a, 30, 4); }
  else if (k === 'roar') { g.audio.undead(V(e.x, 2, e.z), 'scream', 0.4); const m = z.kit.pool(0xff3a2a, 4.4, e.l * 1.25, z.root, e.x + e.dx * e.l / 2, e.z + e.dz * e.l / 2, 0.95); m.material.color.setRGB(3, 0.35, 0.2); m.rotation.y = Math.atan2(e.dx, e.dz); z.rings ||= []; z.rings.push({ m, t: 1.3, full: 1.3 }); }
  else if (k === 'ball') { g.audio.whoosh(1, P); for (const [x, y] of e.l || []) { const s = z.kit.sprite(0xff8a35, 1.5, z.root, e.x, 2.6, e.z, 1), c = z.kit.sprite(0xffe0a0, 0.7, z.root, e.x, 2.6, e.z, 1), T = Math.min(1.5, 0.85 + Math.hypot(x - e.x, y - e.z) * 0.03), m = z.kit.pool(0xff3a2a, 6.4, 6.4, z.root, x, y, 0.9); m.material.color.setRGB(2.6, 0.4, 0.2); z.rings ||= []; z.rings.push({ m, t: T, full: T, hold: true }); boom.push({ s, c, t: 0, T, from: V(e.x, 2.1, e.z), to: V(x, 0.15, y), hurt }); } }
  else if (k === 'vort') { const at = V(e.x, 1.1, e.z), s = z.kit.sprite(0xb060ff, 4.4, z.root, e.x, 1.1, e.z, 0.9), c = z.kit.sprite(0x120020, 1.4, z.root, e.x, 1.1, e.z, 1); z.holes ||= []; z.holes.push({ at, s, c, t: 1.7, mk: e.mk | 0, mine: e.by === z.link.me }); g.audio.rift(at); }
  else return false; return true;
}
export function tick(z, dt) {
  const g = z.game, p = g.player, fx = g.effects, gone = (o) => { for (const s of [o.s, o.c]) if (s) { z.root.remove(s); s.material.dispose(); } };
  if (z.booms) for (let i = z.booms.length - 1; i >= 0; i--) {
    const b = z.booms[i]; b.t += dt; if (b.T) { const k = Math.min(1, b.t / b.T); b.s.position.lerpVectors(b.from, b.to, k); b.s.position.y += Math.sin(k * Math.PI) * 0.8; b.c.position.copy(b.s.position); if (Math.random() < dt * 60) fx.sparks.emit(b.s.position.x, b.s.position.y, b.s.position.z, rnd(-1, 1), rnd(-0.5, 1), rnd(-1, 1), 0.4, 0.2, 1, 0.5, 0.12, 1, 0, 1);
      if (k >= 1) { fx.flashAt(V(b.to.x, 0.8, b.to.z), 24, 0.25, 0xff8a35, 14); z.burstOf(V(b.to.x, 0.4, b.to.z), 0xff7a2a, 40, 7); for (let n = 0; n < 16; n++) { const a = Math.random() * 6.28, s = rnd(1, 4); fx.sparks.emit(b.to.x, 0.3, b.to.z, Math.cos(a) * s, rnd(1, 5), Math.sin(a) * s, rnd(0.3, 0.6), rnd(0.3, 0.6), 1, rnd(0.3, 0.6), 0.08, 0.7, 2, 2, 1.5); } g.audio.explosion(b.to); b.hurt(2.7, 42, b.to, 'Fireball'); p.addShake(Math.max(0, 0.9 - flat(p.pos, b.to) * 0.08)); z.root.remove(b.s, b.c); b.s.material.dispose(); b.c.material.dispose(); b.s = z.kit.pool(0xff6a1a, 4.6, 4.6, z.root, b.to.x, b.to.z, 0.8); b.c = null; b.T = 0; b.t = 0; b.bite = 0.5; } continue; }
    // the floor keeps burning for a while
    b.s.material.opacity = Math.min(0.8, (5 - b.t) * 0.5) * (0.8 + Math.random() * 0.2); for (let n = 0; n < 2; n++) if (Math.random() < dt * 40) { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * 1.9; fx.sparks.emit(b.to.x + Math.cos(a) * r, 0.1, b.to.z + Math.sin(a) * r, 0, rnd(1.2, 2.8), 0, 0.55, 0.22, 1, 0.45, 0.1, 1, -1.5, 1); }
    if ((b.bite -= dt) <= 0) { b.bite = 0.5; b.hurt(1.9, 11, b.to, 'Fireball'); } if (b.t > 5) { gone(b); z.booms.splice(i, 1); }
  }
  if (z.beams) for (let i = z.beams.length - 1; i >= 0; i--) { const b = z.beams[i]; b.t -= dt; const k = Math.max(0, b.t / 0.32); b.gr.children[0].material.opacity = k; b.gr.children[1].material.opacity = k * 0.5; b.gr.children[1].scale.set(1 + (1 - k) * 1.6, 1 + (1 - k) * 1.6, 1); if (b.t <= 0) { z.root.remove(b.gr); for (const m of b.gr.children) { m.geometry.dispose(); m.material.dispose(); } z.beams.splice(i, 1); } }
  if (z.holes) for (let i = z.holes.length - 1; i >= 0; i--) {
    const h = z.holes[i]; h.t -= dt; const k = 1 + Math.sin(h.t * 26) * 0.1; h.s.scale.setScalar(4.4 * k * Math.min(1, h.t * 2 + 0.2)); h.s.material.rotation += dt * 5; for (let n = 0; n < 3; n++) if (Math.random() < dt * 60) { const a = Math.random() * 6.28, r = rnd(2, 5); fx.sparks.emit(h.at.x + Math.cos(a) * r, h.at.y + rnd(-0.8, 1.4), h.at.z + Math.sin(a) * r, -Math.cos(a) * r * 2.4, 0, -Math.sin(a) * r * 2.4, 0.38, 0.13, 0.9, 0.45, 1.5, 1, 0, 0); }
    if (z.lead) for (const b of z.bodies) if (b.alive && !b.big && b.phase === 'chase') { const d = flat(b.pos, h.at); if (d < 7 && d > 0.5) { b.blind = Math.max(b.blind, 0.3); const f = 70 * dt / d; b.vel.x += (h.at.x - b.pos.x) * f; b.vel.z += (h.at.z - b.pos.z) * f; } }
    if (h.t > 0) continue; gone(h); z.holes.splice(i, 1); fx.flashAt(h.at, 30, 0.35, 0xb060ff, 20); z.burstOf(h.at, 0xb060ff, 60, 11); g.audio.explosion(h.at); p.addShake(Math.max(0, 0.8 - flat(p.pos, h.at) * 0.06));
    if (h.mine) { z.chaining = true; for (const b of z.bodies) if (b.alive && flat(b.pos, h.at) < 3.6 + h.mk * 0.6) z.smite(b, b.big ? healthFor(z.round) * (2.5 + h.mk * 2.5) : b.hp + 1, 'Undertow', h.at); z.chaining = false; }
  }
}

// ------------------------------------------------------------ the guns they leave
function ray(z, from, end) {
  const gr = new THREE.Group(), len = from.distanceTo(end), mk = (r, c, o) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 10, 1, true).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false })); m.frustumCulled = false; gr.add(m); }; mk(0.018, [3, 2.4, 4], 1); mk(0.06, [1.1, 0.5, 2.2], 0.5);
  gr.position.lerpVectors(from, end, 0.5); gr.lookAt(end); z.root.add(gr); (z.beams ||= []).push({ gr, t: 0.32 });
}
export const PRIZES = {
  // straight through everything up to the wall
  lance(z, mk) {
    const g = z.game, eye = g.camera.getWorldPosition(V()), f = g.camera.getWorldDirection(V()), w = g.physics.raycast(eye, f, 70), end = eye.clone().addScaledVector(f, w ? w.t : 70), from = g.weapons._muzzleWorld.clone(); g.audio.toll(); p_kick(g); const len = eye.distanceTo(end);
    ray(z, from, end); for (let s = 1; s < len; s += 0.8) g.effects.sparks.emit(from.x + (end.x - from.x) * s / len, from.y + (end.y - from.y) * s / len, from.z + (end.z - from.z) * s / len, rnd(-0.4, 0.4), rnd(-0.2, 0.6), rnd(-0.4, 0.4), 0.45, 0.09, 1.3, 0.8, 1.9, 1, 0, 1); g.effects.flashAt(end, 10, 0.2, 0xa060ff, 9);
    z.chaining = true; const c = V(); for (const b of z.bodies) { if (!b.alive) continue; b.chestPosition(c); const k = c.sub(eye).dot(f); if (k < 0 || k > len + 0.5 || c.lengthSq() - k * k > (b.big ? 1.7 : 0.75)) continue; z.smite(b, healthFor(z.round) * (b.big ? [2.2, 4.4, 8] : [1.6, 3, 6])[mk], 'Bell Lance', eye); } z.chaining = false;
  },
  // a sheet of flame
  pyre(z, mk) {
    const g = z.game, eye = g.camera.getWorldPosition(V()), f = g.camera.getWorldDirection(V()), at = g.weapons._muzzleWorld, reach = 8.5 + mk, n = g.quality.mobile || g.quality.low ? 10 : 18; for (let i = 0; i < n; i++) { const s = rnd(9, 17); g.effects.sparks.emit(at.x, at.y, at.z, f.x * s + rnd(-2.2, 2.2), f.y * s + rnd(-1, 2), f.z * s + rnd(-2.2, 2.2), rnd(0.3, 0.55), rnd(0.1, 0.22), 1, rnd(0.3, 0.6), 0.08, 0.6, -1, 1.5, rnd(1.4, 2.6)); } if (z.time > (z.pyreT || 0)) { z.pyreT = z.time + 0.22; g.audio.whoosh(0.7, at); g.effects.flashAt(at, 8, 0.12, 0xff8a35, 8); }
    z.chaining = true; let lit = null; const c = V(); for (const b of z.bodies) { if (!b.alive) continue; b.chestPosition(c); const d = c.distanceTo(eye); if (d > reach + (b.big ? 1 : 0) || (d > 1.4 && c.sub(eye).dot(f) / d < 0.9) || !g.physics.lineOfSight(eye, b.chestPosition(c))) continue; if (!(b.fire > 0)) lit = b; z.smite(b, healthFor(z.round) * (b.big ? [0.32, 0.62, 1.1] : [0.3, 0.55, 1])[mk], 'Pyre', eye); } z.chaining = false; if (lit && lit.alive && z.time > (z.litT || 0)) { z.litT = z.time + 0.3; z.ask('mod', { n: z.bodies.indexOf(lit), g: lit.gen, m: 'ember' }); }
  },
  pull(z, mk, at) { z.ask('vort', { x: +at.x.toFixed(1), z: +at.z.toFixed(1), mk }); }
};
const p_kick = (g) => g.player.addShake(0.4);

// Training: a short course that teaches the controls one step at a time, with the right button names for a mouse,
// touch buttons or a controller. Practice soldiers stand still and never shoot.
import * as THREE from 'three';
import * as P from './props.js';
import { basics, paint } from './surfaces.js';

const WALL_Z = 11, BEAM = [3.4, 4.8], LINE = -1.5, $ = (id) => document.getElementById(id);

export function buildTraining(k) {
  basics(k); for (const c of ['plank', 'plankDark', 'tinGreen', 'concrete']) paint(k, c); k.perimeter(4.2, 'concrete');
  const sign = (t, z, y = 3.2) => { P.textSign(k, t, 0, y, z, 4.6, 0.8, 's'); for (const s of [-1, 1]) k.decoBox(0.12, y + 0.4, 0.12, s * 2.2, (y + 0.4) / 2, z - 0.08, 'steel'); };
  // sprint lane
  for (const x of [-3.2, 3.2]) k.decoBox(0.14, 0.012, 16, x, 0.012, 21, 'lineWhite'); for (let i = 0; i < 3; i++) k.decoBox(6.4, 0.012, 0.3, 0, 0.012, 28.6 - i * 0.7, 'lineWhite');
  sign('SPRINT', 28); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) P.cone(k, s * 3.7, 27 - i * 3.6);
  // a wall to climb, right across the yard
  k.solid(-12, 0, WALL_Z - 0.2, 12, 1.15, WALL_Z + 0.2, 'plank', 'barrier'); k.decoBox(24, 0.08, 0.56, 0, 1.17, WALL_Z, 'plankDark'); for (let x = -10; x <= 10; x += 4) k.decoBox(0.16, 1.15, 0.56, x, 0.57, WALL_Z, 'plankDark'); sign('CLIMB', WALL_Z - 0.5, 3.4);
  // a low passage to crouch through
  k.solid(-12, 1.38, BEAM[0], 12, 3.1, BEAM[1], 'plank', 'wall'); for (let x = -11; x <= 11; x += 5.5) k.solid(x - 0.12, 0, BEAM[0], x + 0.12, 1.38, BEAM[1], 'plankDark', 'wall'); k.decoBox(24, 0.18, 0.04, 0, 1.5, BEAM[1] + 0.03, 'paint'); P.textSign(k, 'CROUCH', 2.75, 2.4, BEAM[1] + 0.04, 3.4, 0.7, 's');
  // firing line and range
  for (const x of [-7.4, 0, 7.4]) { k.solid(x - 2.4, 0, LINE - 0.3, x + 2.4, 0.95, LINE + 0.3, 'plank', 'barrier'); k.decoBox(5, 0.07, 0.8, x, 0.98, LINE, 'plankDark'); }
  P.textSign(k, 'SHOOTING RANGE', 0, 3.3, -38.7, 9, 1.4, 's'); for (const z of [-12, -20, -28]) k.decoBox(20, 0.012, 0.12, 0, 0.012, z - 0.8, 'lineWhite');
  for (const [x, z] of [[-7.5, -14], [7.5, -17], [-7, -24], [7, -29]]) { k.decoBox(0.66, 0.94, 0.045, x, 1.3, z, 'target'); k.decoBox(0.06, 0.86, 0.06, x, 0.43, z, 'bark'); }
  P.hesco(k, -7, -36.6, 4, true); P.hesco(k, 7, -36.6, 4, true); k.barrier(-9, -19, true, 3, 1.1, 0.7, 'sand'); k.barrier(9, -24, true, 3, 1.1, 0.7, 'sand');
  // odds and ends along the sides
  for (const [x, z] of [[-10.6, 33], [10.6, 31], [10.7, -6]]) k.crate(x, z, 1.2); k.crate(-10.6, 33, 0.8, 1.2); P.pallets(k, 10.2, 24, 5); P.drums(k, -10.4, 23, 3); P.bench(k, -10.8, 28.5, 1); P.generator(k, 10.4, 17.6, 0); P.tent(k, -8, 17, 5, 5); P.spool(k, 9.8, 7.6, 0); for (const [x, z] of [[-11, 7.8], [11, -12], [-11, -30]]) k.lampPost(x, z);
  for (const [x, z] of [[-18, -30], [19, -22], [-19, 4], [18, 14], [-18, 30], [20, 36], [-6, -48], [9, -50], [2, 48]]) k.tree(x, z, 'pine', 1.3, false);
  k.spawn(0, 36); k.spawn(-1.5, 36.5); k.spawn(1.5, 36.5); k.spawn(0, -34);
}

// what to say: [mouse and keyboard, touch, controller]. {name} becomes the button on what you are using.
const STEPS = [
  { t: 'Look around', say: ['Move the mouse.', 'Drag your thumb on the right side of the screen.', 'Use the {look}.'], on: (s) => { s.turned = 0; }, ok: (s) => s.turned > 2.2 },
  { t: 'Walk to the marker', say: ['Use {move}.', 'Use your left thumb.', 'Use the {move}.'], at: [0, 30], ok: (s, p) => p.pos.z < 31.2 },
  { t: 'Sprint down the lane', say: ['Hold {sprint} while you walk forward.', 'Push your left thumb up past the ring.', 'Walk forward and press {sprint}: push the left stick in.'], at: [0, 13], on: (s) => { s.ran = 0; }, ok: (s, p) => s.ran > 1.1 || (p.pos.z < 14.5 && s.ran > 0.5) },
  { t: 'Climb over the wall', say: ['Walk up to it and press {jump}.', 'Walk up to it and tap jump when it lights up.', 'Walk up to it and press {jump}.'], at: [0, WALL_Z], glow: 'jump', ok: (s, p) => p.pos.z < WALL_Z - 0.4 && !p.climb },
  { t: 'Crouch under the beam', say: ['Press {crouch} to crouch, then walk through.', 'Tap crouch, then walk through.', 'Press {crouch} to crouch, then walk through.'], at: [-2.75, 2.4], glow: 'crouch', ok: (s, p) => p.pos.z < BEAM[0] - 0.4 },
  { t: 'Shoot the three soldiers', say: ['Hold {ads} to aim and press {fire} to shoot. They will not shoot back.', 'Tap the aim button, then hold fire. They will not shoot back.', 'Hold {ads} to aim and {fire} to shoot. They will not shoot back.'], glow: 'fire', on: (s) => s.stand([[-4, -12], [4, -12], [0, -20]]), ok: (s) => s.down >= 3 },
  { t: 'Reload', say: ['Press {reload}.', 'Tap reload.', 'Tap {reload}.'], glow: 'reload', on: (s, p, w) => { w.slot.mag = Math.min(w.slot.mag, Math.max(1, Math.ceil(w.slot.def.mag * 0.3))); s.loaded = false; }, ok: (s, p, w) => { if (w.reloading) s.loaded = true; return s.loaded && !w.reloading; } },
  { t: 'Switch to your pistol', say: ['Press {swap}, or turn the mouse wheel. It is quicker than a reload.', 'Tap swap. It is quicker than a reload.', 'Press {swap}. It is quicker than a reload.'], glow: 'swap', on: (s, p, w) => { s.gun = w.current; }, ok: (s, p, w) => w.current !== s.gun && !w.swapping },
  { t: 'Throw a grenade', say: ['Hold {frag}, aim a little high and let go.', 'Hold the grenade button, aim a little high and let go.', 'Hold {frag}, aim a little high and let go.'], glow: 'frag', on: (s) => { s.stand([[0, -14], [-1.6, -15], [1.6, -15]]); s.game.gear.refill(); s.frags = s.game.gear.frags; s.wait = 0; }, ok: (s, p, w, dt) => { if (s.game.gear.frags < s.frags) s.wait += dt; return s.wait > 3.4; } },
  { t: 'Use your knife', say: ['Walk up to the soldier and press {knife}.', 'Walk up to the soldier and tap the knife.', 'Walk up to the soldier and press {knife}: push the right stick in.'], glow: 'knife', on: (s) => { s.stand([[-3.7, -7]]); s.cut = false; }, ok: (s) => s.cut }
];

export class Training {
  constructor(game) {
    this.game = game; this.noRespawn = true; this.noKillScore = true; this.prompt = ''; this.i = -1; this.over = 0; this.turned = 0; this.down = 0; this.late = 0; this.dummies = game.ai.enemies.slice();
    for (const b of this.dummies) { b.dummy = true; b.name = 'Practice soldier'; b.alive = false; b.dying = false; b.mesh.visible = false; b.pos.set(0, -50, 0); b.update = (dt) => { if (b.alive) { b.vel.set(0, 0, 0); b.animate(dt, 0); } else if (b.dying) b.updateDeath(dt); }; }
    this.el = $('train'); this.el.classList.remove('hidden'); document.body.classList.add('training');
    this.onKey = (e) => { if (e.code === 'KeyN' && game.state === 'playing') this.next(); }; window.addEventListener('keydown', this.onKey); this.el.onclick = (e) => { if (e.target.closest('button')) this.next(); };
    this.next();
  }
  stand(spots) { this.down = 0; this.dummies.forEach((b, i) => { const s = spots[i]; if (s) b.spawn({ x: s[0], z: s[1], yaw: Math.PI }); else { b.alive = b.dying = false; b.mesh.visible = false; b.pos.set(0, -50, 0); } }); }
  hurt() { return 0; }
  onKill(b, info) {
    const g = this.game; this.down++; g.hud.medal(info.headshot ? 'Headshot' : 'Good hit', 0); if (info.weapon === 'Knife') this.cut = true;
    // the knife step needs someone to use it on
    else if (this.step && this.step.glow === 'knife') this.again = 1.2;
  }
  get step() { return STEPS[this.i]; }
  next() {
    if (this.over) return; const g = this.game; if (this.i >= 0) g.audio.killConfirm(); this.i++; this.late = 0; this.last = g.player.yaw; this.again = 0; this.shown = '';
    // nothing to teach about a button your touch layout does not have
    while (g.touching && this.step && this.step.glow && document.querySelector(`#touch-ui [data-action="${this.step.glow}"]`)?.classList.contains('off')) this.i++;
    if (this.i >= STEPS.length) { this.finish(); return; } if (this.step.on) this.step.on(this, g.player, g.weapons); this.draw();
  }
  finish() {
    const g = this.game, d = g.profile.data, first = !d.trained; this.over = 4.5; this.glow(''); d.trained = 1; g.profile.save(); if (g.account) g.account.markDirty();
    this.el.innerHTML = `<b>Training complete</b><span>${first ? 'You earned 500 XP. ' : ''}You are ready for a real match.</span>`; g.audio.radio(); if (first) g.awardXp(500);
  }
  glow(name) { for (const b of document.querySelectorAll('#touch-ui .train-glow')) b.classList.remove('train-glow'); if (name) document.querySelector(`#touch-ui [data-action="${name}"]`)?.classList.add('train-glow'); }
  draw() {
    const g = this.game, kind = g.touching ? 1 : g.pad.on ? 2 : 0, skip = this.late > 20, key = `${this.i}/${kind}/${g.pad.sony}/${skip}`; if (this.shown === key) return; this.shown = key; const s = this.step;
    this.el.innerHTML = `<i>Step ${this.i + 1} of ${STEPS.length}</i><b>${s.t}</b><span>${s.say[kind].replace(/\{(\w+)\}/g, (m, n) => `<kbd>${g.key(n)}</kbd>`)}</span>${kind === 1 ? '<button type="button">Skip</button>' : skip ? `<em>Stuck? Press ${kind === 2 ? 'the View or Share button' : 'N'} to skip this step.</em>` : ''}`;
    this.glow(kind === 1 ? s.glow : '');
  }
  update(dt) {
    const g = this.game, p = g.player; if (this.over) { if ((this.over -= dt) <= 0) { this.over = 1e9; g.quitToMenu(); } return; }
    this.late += dt; this.turned += Math.abs(p.yaw - this.last); this.last = p.yaw; if (p.sprinting) this.ran = (this.ran || 0) + dt; if (this.again > 0 && (this.again -= dt) <= 0) this.stand([[-3.7, -7]]);
    if (g.pad.on && g.pad.hit(8)) { this.next(); return; }
    // practice never runs dry
    const w = g.weapons; if (w.getAmmoInfo().reserve < 10) w.addReserve(1);
    if (this.step.ok(this, p, w, dt)) this.next(); else this.draw();
  }
  marks(out) { if (this.over) return; const a = this.step.at; if (a) out.push({ x: a[0], y: 1.9, z: a[1], icon: '▼', text: 'GO HERE', color: '#ffd34d', dist: true, ping: true }); else for (const b of this.dummies) if (b.alive) out.push({ x: b.pos.x, y: 2.3, z: b.pos.z, icon: '▼', text: '', color: '#ff5a4a' }); }
  clear() { window.removeEventListener('keydown', this.onKey); this.el.onclick = null; this.el.classList.add('hidden'); this.glow(''); document.body.classList.remove('training'); this.game.training = false; }
}

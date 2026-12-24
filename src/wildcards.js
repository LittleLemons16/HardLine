// Wild cards: one silly rule on top of any mode. Alone you pick it, in a room everybody votes for it.
import * as THREE from 'three';
import { GUNS } from './weapondata.js';
import { icon } from './icons.js';

export const WILD = {
  none: { name: 'Normal rules', icon: 'none', desc: 'No surprises.' },
  moon: { name: 'Low Gravity', icon: 'moon', desc: 'Jump over cars and float back down.', g: 5.2 },
  heads: { name: 'Giant Heads', icon: 'head', desc: 'Every head is huge and easy to hit.', head: 2.4 },
  glass: { name: 'One Shot', icon: 'Crosshair', desc: 'Any hit drops you. Any hit drops them.' },
  boom: { name: 'Explosive Bullets', icon: 'burst', desc: 'Every bullet goes off where it lands.' },
  turbo: { name: 'Turbo', icon: 'marathon', desc: 'Everyone runs, shoots and reloads much faster.', speed: 1.4 },
  grab: { name: 'Grab Bag', icon: 'dice', desc: 'Every kill puts a random gun in your hands.' },
  sharp: { name: 'Headshots Only', icon: 'headhunter', desc: 'Body shots barely hurt. Aim high.' }
};
export const WILD_IDS = Object.keys(WILD);
const RELOADS = ['reload', 'reloadEmpty', 'reloadStart', 'reloadPer', 'reloadEnd'], NO = { gungame: ['grab'], infect: ['grab', 'heads', 'boom'] }; // cards that would break a mode
export const wildFits = (mode, id) => !(NO[mode] || []).includes(id);
export const wildFor = (mode) => WILD_IDS.filter((id) => wildFits(mode, id));
export const luckyCard = (mode) => { const l = wildFor(mode).filter((i) => i !== 'none'); return l[(Math.random() * l.length) | 0]; };

export class WildCard {
  constructor(game) { this.game = game; this.id = 'none'; this._a = new THREE.Vector3(); this.popAt = -9; }
  get card() { return WILD[this.id]; }
  get on() { return this.id !== 'none'; }
  set(id, mode) {
    const g = this.game; this.id = WILD[id] && wildFits(mode, id) ? id : 'none'; this.popAt = -9; const c = this.card, tag = document.getElementById('wild-tag');
    g.physics.gravity = c.g || 18; this.head = c.head || 1; this.speed = c.speed || 1; this.glass = this.id === 'glass'; this.boom = this.id === 'boom'; this.sharp = this.id === 'sharp';
    tag.innerHTML = this.on ? icon(c.icon) + c.name : ''; tag.classList.toggle('hidden', !this.on);
  }
  // your own guns
  tune(d) {
    if (this.id === 'turbo') { d.rpm *= 1.3; if (d.boltTime) d.boltTime *= 0.6; d.swapTime *= 0.6; for (const k of RELOADS) if (d[k]) d[k] *= 0.55; }
    if (this.id === 'boom') { d.reserve = Math.round(d.reserve * 1.5); } return d;
  }
  // what a hit is worth to a soldier. `bullet`: from a gun, not a blade or a blast
  hit(amount, head, bullet) { if (this.glass) return 999; if (this.sharp && bullet) return head ? amount * 1.6 : amount * 0.12; return amount; }
  // what a hit is worth to you. Bots do not say where they hit, so under Headshots Only one in five of their shots counts.
  hurt(amount, by) { if (by === 'Gravity') return this.id === 'moon' ? 0 : amount; if (this.glass) return 999; if (this.sharp && !this.game.fragKill && !(this.game.online && this.game.net.lastAttacker)) return Math.random() < 0.2 ? amount * 2.4 : amount * 0.25; return amount; }
  bullet(at, first) {
    const g = this.game, t = g.time, loud = t - this.popAt > 0.085; if (!loud) return; this.popAt = t; const p = g.player, from = this._a.copy(at); this.pop(from);
    for (const b of g.ai.bots) {
      if (!b.alive || b === first || b.team === 'blue') continue; const c = b.chestPosition(new THREE.Vector3()), d = c.distanceTo(from); if (d > 2.7 || !g.physics.lineOfSight(this.lift(from), c)) continue;
      const dmg = 62 * (1 - d / 3.4), dead = b.takeDamage(dmg, false, null, from); g.hud.hit(dead, false); g.hud.damageNumber(c, dmg, false, dead); if (dead) { g.audio.killConfirm(); g.onBotKilled(b, { headshot: false, weapon: 'Explosive Bullet', gunId: g.weapons.def.id, distance: p.pos.distanceTo(b.pos) }); }
    }
    // shoot the floor to jump higher
    const dx = p.pos.x - from.x, dy = p.pos.y + 0.9 - from.y, dz = p.pos.z - from.z, d = Math.hypot(dx, dy, dz); if (p.alive && d < 2.4) { const k = (1 - d / 2.6) * 7 / (d || 1); p.vel.x += dx * k; p.vel.z += dz * k; p.vel.y = Math.min(8, Math.max(p.vel.y, dy * k)); p.grounded = false; }
  }
  lift(v) { return (this._b ||= new THREE.Vector3()).set(v.x, v.y + 0.15, v.z); }
  // bots' bullets go off too, and sting a little when they land beside you
  botBullet(at, bot) { const p = this.game.player; if (Math.random() < 0.55) this.pop(at); if (bot.team === 'red' && p.alive && p.chestPosition(this._a).distanceTo(at) < 2) p.takeDamage(7, at, bot.name); }
  pop(at) {
    const g = this.game, fx = g.effects, n = g.quality.mobile || g.quality.low ? 7 : 14; fx.flashAt(this.lift(at), 9, 0.09, 0xff9a40, 9);
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = 2 + Math.random() * 5; fx.sparks.emit(at.x, at.y + 0.08, at.z, Math.cos(a) * s, 1 + Math.random() * 4, Math.sin(a) * s, 0.16 + Math.random() * 0.2, 0.22 + Math.random() * 0.25, 1, 0.55 + Math.random() * 0.3, 0.15, 1, 4, 2); }
    for (let i = 0; i < 3; i++) fx.smoke.emit(at.x, at.y + 0.1, at.z, Math.random() - 0.5, 0.8 + Math.random(), Math.random() - 0.5, 0.5, 0.35, 0.35, 0.33, 0.3, 0.35, -0.3, 1, 2); g.audio.pop(at);
  }
  randomGun() { const g = this.game, lock = g.modes.def.lockCats, own = (g.weapons.slot || {}).id, l = Object.values(GUNS).filter((q) => q.id !== own && (lock ? lock.includes(q.cat) : q.cat !== 'pistol')); return l[(Math.random() * l.length) | 0].id; }
  deal() { if (this.id !== 'grab') return; const g = this.game, id = this.randomGun(); g.weapons.setLoadout(g.getBuild(id), g.getBuild(g.settings.secondary)); g.hud.notify(GUNS[id].name.toUpperCase(), 'From the grab bag', 1.4); }
}

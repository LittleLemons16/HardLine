// Everything points can buy in Ravenmoor, and everything that makes a gun stranger.
import { Stage, V, flat, rnd, pick, cl, SITE } from './zm_stage.js';
import { GUNS, defaultBuild } from './weapondata.js';
import { boon, page } from './zm_story.js';
import { ZPERKS, POWERUPS, MODS, MOD_IDS, TONICS, TONIC_BAG, TONIC_COST, WONDERS, FORGED, FORGE_COST, BOX_COST, BOX_GUNS, TRAP_COST, PAD_COST, PERK_LIMIT, BOARD, BOARDS, healthFor } from './zm_data.js';
import { camoMat } from './gunmodel.js';
import { ring, jewel } from './zm_relics.js';
import { PRIZES } from './zm_boss.js';
import { candle } from './zm_fair.js';

const HARDER = [1, 2.3, 4.6];
export class Shop extends Stage {
  // ------------------------------------------------------------ what your guns do
  tune(d, s) {
    const W = WONDERS[s.wonder], mk = s.mk || 0, up = (k) => { d.damage *= k; d.damageFar *= k; };
    if (W) { Object.assign(d, { name: mk ? W.up + (mk > 1 ? ' ★' : '') : W.name, mode: 'semi', pellets: 1, hipSpread: 0.6, tracerEvery: 1, quiet: true, bolt: false, pump: false, ...W.tune([1, 2.2, 4][mk]) }); d.onHit = (at, bot) => (s.wonder === 'storm' ? this.chain(at, bot, mk) : s.wonder === 'sun' ? this.flare(at, bot, d.damage) : s.wonder === 'pull' ? PRIZES.pull(this, mk, at) : 0); if (s.wonder === 'gale') d.onShot = () => this.blow(mk); if (s.wonder === 'lance' || s.wonder === 'pyre') d.onShot = () => PRIZES[s.wonder](this, mk); }
    else if (s.saw) Object.assign(d, { name: 'Meat Grinder', damage: healthFor(Math.max(8, this.round)) * 0.4, damageFar: healthFor(Math.max(8, this.round)) * 0.4, mag: 999, reserve: 999, beam: 0xff5a3a, tracerAll: true, recoilV: d.recoilV * 0.4, recoilH: d.recoilH * 0.4, swapTime: 0.3 });
    else d.reserve = Math.round(d.reserve * 1.35);
    if (mk && !W) { up(HARDER[mk]); if (d.mag > 2) d.mag = Math.round(d.mag * (mk > 1 ? 1.8 : 1.5)); d.reserve = Math.round(d.reserve * (mk > 1 ? 2 : 1.6)); d.name = (FORGED[s.id] || `${d.name} Reborn`) + (mk > 1 ? ' ★' : ''); d.tracerAll = true; d.beam = MODS[s.mod] ? MODS[s.mod].hex : 0xffa050; }
    if (this.has('quick')) { for (const k of ['reload', 'reloadEmpty', 'reloadStart', 'reloadPer', 'reloadEnd']) if (d[k]) d[k] *= 0.5; d.swapTime *= 0.6; }
    if (this.has('twin')) { d.rpm *= 1.25; up(1.3); if (d.boltTime) d.boltTime *= 0.7; }
    if (this.has('eye')) { d.hipSpread *= 0.55; d.recoilV *= 0.75; d.recoilH *= 0.75; d.adsTime *= 0.8; }
    if (!W && !s.saw) d.reserve = Math.round(d.reserve * boon(this.game, 'ammo', 1));
    return d;
  }
  build(id) { return this.game.getBuild(id) || defaultBuild(id); }
  // a gun won from a boss does not take up a place
  get slots() { return (this.has('arm') ? 3 : 2) + this.game.weapons.slots.filter((s) => WONDERS[s.wonder] && WONDERS[s.wonder].prize).length; }
  give(id) {
    const w = this.game.weapons, W = WONDERS[id], s = w.slots.find((q) => (W ? q.wonder === id : q.id === id && !q.wonder && !q.saw)); if (s) { s.reserve = s.def.reserve; s.mag = s.def.mag; return; }
    w.giveGun(W ? { ...defaultBuild(W.base), camo: W.camo } : this.build(id), W ? { wonder: id } : {}, this.slots + (W && W.prize ? 1 : 0)); if (W) { jewel(w.slot, id); this.game.hud.notify(W.name.toUpperCase(), { storm: 'Lightning that jumps between them', sun: 'Every bolt bursts', gale: 'One blast clears the whole room' }[id] || POWERUPS[id].sub, 3, 'streak'); }
  }
  fill() { const g = this.game; for (const s of g.weapons.slots) { s.reserve = s.def.reserve; if (s.reloadTimer <= 0) s.mag = s.def.mag; } g.gear.frags = g.gear.fragMax; if (g.gear.tacs) g.gear.tacs = 3; }

  // ------------------------------------------------------------ the Forge
  forgeable(s) { return !s.saw && !s.loan; }
  // the gun leaves your hands, spins in the fire and comes out better
  startForge(s, mk, mod) { const g = this.game, f = this.forge, w = g.weapons; if (w.slots.length < 2) w.giveGun(this.build('m1911'), { loan: true }, 3); w.takeOut(s); f.state = 'work'; f.t = 0; f.slot = s; f.mk = mk; f.mod = mod; f.gun.clear(); f.gun.add(this.kit.gun(s.id, s.wonder ? camoMat(s.build.camo) : null)); g.audio.forge(); g.effects.flashAt(this.forgeAt(), 10, 0.5, 0xffa040, 12); }
  forgeAt() { return this.forge.gr.localToWorld(V(0, 1.6, 0.4)); }
  // a gun made better on the spot; used by the Forge and by Hot Hands
  bless(s, mk, mod) { const W = WONDERS[s.wonder], w = this.game.weapons; s.mk = mk; s.mod = W ? null : mod; w.refit(s, { ...s.build, camo: W ? W.camo : mk > 1 ? 'zforge3' : 'zforge' }); if (W) jewel(s, s.wonder); else ring(s, MODS[mod].hex); s.mag = s.def.mag; s.reserve = s.def.reserve; }
  tickForge(dt) {
    const f = this.forge, g = this.game; if (f.state === 'idle') return; f.t += dt;
    if (f.state === 'work' && f.t > 3.4) { this.speak('zforge', 1, 0.5); f.state = 'ready'; f.t = 0; this.bless(f.slot, f.mk, f.mod); f.gun.clear(); f.gun.add(this.kit.gun(f.slot.id, camoMat(f.slot.build.camo))); this.kit.sprite(MODS[f.mod] ? MODS[f.mod].hex : 0xffa040, 1.7, f.gun, 0, 0, 0, 0.5); g.audio.powerOn(); g.audio.sparkle(this.forgeAt()); g.effects.flashAt(this.forgeAt(), 16, 0.4, 0xffc070, 14); }
    // forgotten guns come back by themselves
    if (f.state === 'ready' && f.t > 22 && g.player.alive && !g.player.down) this.collect();
  }
  collect() { const f = this.forge, s = f.slot, w = this.game.weapons; f.state = 'idle'; f.gun.clear(); f.slot = null; const loan = w.slots.find((q) => q.loan); w.putBack(s, this.slots + (WONDERS[s.wonder] && WONDERS[s.wonder].prize ? 1 : 0), loan); this.game.hud.notify(s.def.name.toUpperCase(), s.mod ? `${MODS[s.mod].name}: ${MODS[s.mod].desc}` : 'Hits much harder and holds more', 3, 'streak'); this.game.challenges.note?.('forge'); }
  newMod(old) { return pick(MOD_IDS.filter((m) => m !== old)); }
  // now and then a forged bullet does something extra
  special(b, amount) {
    const g = this.game, s = g.weapons.slot; if (!s || !s.mod || this.chaining || g.gear.knifeT > 0 || this.time < (this.modT || 0) || Math.random() > 0.16) return amount; this.modT = this.time + 3.2; const at = b.chestPosition(V()), M = MODS[s.mod]; g.effects.flashAt(at, 9, 0.22, M.hex, 9); this.burstOf(at, M.hex, 22); g.audio.zap(at, 0.7);
    if (s.mod === 'arc') this.chain(at, b, s.mk, healthFor(this.round) * 0.8); else if (s.mod === 'grave') return b.big ? amount * 6 : b.hp + 1; else this.ask('mod', { n: this.bodies.indexOf(b), g: b.gen, m: s.mod }); return amount;
  }
  applyMod(b, m, by) { const r = m === 'frost' ? 3 : 2.4; for (const z of this.bodies) if (z.alive && flat(z.pos, b.pos) < r) { if (m === 'frost') z.cold = Math.max(z.cold, 4.5); else { z.fire = 5; z.lit = by; } } }
  burstOf(at, hex, n = 18, sp = 6) { const c = [(hex >> 16) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255]; for (let i = 0; i < n; i++) this.game.effects.sparks.emit(at.x, at.y, at.z, rnd(-sp, sp), rnd(-1, sp), rnd(-sp, sp), 0.5, 0.09, c[0] * 1.6, c[1] * 1.6, c[2] * 1.6, 1, 6, 2); }

  // ------------------------------------------------------------ strange guns
  // damage from something other than a bullet, with the kill counted properly
  smite(b, amount, weapon, from) { if (b.alive && b.takeDamage(amount, false, null, from)) this.game.onBotKilled(b, { headshot: false, weapon, distance: 1, gunId: '-' }); }
  // lightning that jumps from the first one hit to others close by
  chain(at, first, mk = 0, dmg = 0) {
    if (this.chaining) return; this.chaining = true; const g = this.game, A = this.bolt.geometry.attributes.position; let from = at.clone(), n = 0, i = 0; const hit = new Set([first]); A.array.fill(0); g.effects.flashAt(at, 6, 0.12, 0x7fd8ff, 9); g.audio.zap(at); dmg ||= Math.max([1100, 2600, 6000][mk], healthFor(this.round) * [0.5, 1, 1.5][mk]);
    while (n < [5, 8, 8][mk]) { let b = null, bd = 4.4; for (const z of this.bodies) { if (!z.alive || hit.has(z)) continue; const d = z.chestPosition(this._a).distanceTo(from); if (d < bd) { bd = d; b = z; } } if (!b) break; hit.add(b); const to = b.chestPosition(V()); i = this.zigzag(A, i, from, to, 8, 0.16); from = to; n++; this.smite(b, dmg, 'Lightning', at); }
    A.needsUpdate = true; this.bolt.visible = n > 0; this.boltT = 0.14; this.chaining = false;
  }
  flare(at, first, dmg) { const g = this.game; g.effects.flashAt(at, 9, 0.16, 0x7dff5a, 10); this.burstOf(at, 0x7dff5a, 26, 7); g.audio.zap(at, 0.5); this.chaining = true; for (const b of this.bodies) if (b.alive && b !== first) { const d = b.chestPosition(this._a).distanceTo(at); if (d < 2.7) this.smite(b, dmg * (1 - d / 4), 'Sunspitter', at); } this.chaining = false; }
  // a wall of air: whatever is in front of you leaves the ground
  blow(mk) {
    const g = this.game, p = g.player, f = g.camera.getWorldDirection(V()), eye = g.camera.getWorldPosition(V()), range = 11 + mk * 2, k = Math.hypot(f.x, f.z) || 1; this.gust = true; this.chaining = true; g.audio.gale(); p.addShake(0.9); p.vel.x -= f.x * 4; p.vel.z -= f.z * 4;
    for (let i = 0; i < 40; i++) { const s = rnd(9, 24), a = rnd(-0.4, 0.4), c = Math.cos(a), q = Math.sin(a); g.effects.smoke.emit(eye.x + f.x * 0.7, eye.y - 0.25, eye.z + f.z * 0.7, (f.x * c - f.z * q) * s, f.y * s + rnd(-1.5, 2.5), (f.z * c + f.x * q) * s, rnd(0.35, 0.7), 0.3, 0.85, 0.95, 1, 0.2, 0, 1.6, 5); }
    for (const b of this.bodies) { if (!b.alive) continue; const dx = b.pos.x - p.pos.x, dz = b.pos.z - p.pos.z, d = Math.hypot(dx, dz); if (d > range || (d > 1.2 && (dx * f.x + dz * f.z) / (d * k) < 0.84) || !g.physics.lineOfSight(eye, b.chestPosition(this._a))) continue; this.smite(b, b.big ? healthFor(this.round) * (2 + mk * 2) : b.hp + 1, 'Gale Horn', p.pos); } this.gust = false; this.chaining = false;
  }
  // Static Skin: the emptier the gun, the bigger the shock
  onReload(empty) { if (!this.has('spark') || this.time < (this.sparkT || 0)) return; this.sparkT = this.time + 2.5; const g = this.game, p = g.player, r = 2.2 + empty * 1.8; let n = 0; this.chaining = true; for (const b of this.bodies) if (b.alive && flat(b.pos, p.pos) < r) { n++; b.hurtT = 0.7; this.smite(b, healthFor(Math.min(this.round, 14)) * empty * 0.95 + 20, 'Static', p.pos); } this.chaining = false; const at = V(p.pos.x, 0.9, p.pos.z); g.effects.flashAt(at, 5, 0.18, 0x7fd8ff, 7); this.burstOf(at, 0x7fd8ff, 14 + n * 4, 7); g.audio.zap(at, 0.6); }

  // ------------------------------------------------------------ the music box
  lureOn(at, ghost) { const g = this.game, r = this.kit.sprite(0xffd36a, 1.6, this.root, at.x, at.y + 0.25, at.z, 0.5); this.lures.push({ pos: at.clone(), t: 7, s: r, ghost, beat: 0, n: 0 }); }
  tickLures(dt) { for (let i = this.lures.length - 1; i >= 0; i--) { const l = this.lures[i], g = this.game; l.t -= dt; if ((l.beat -= dt) <= 0) { l.beat = 0.26; g.audio.note(l.pos, l.n++); } l.s.material.opacity = 0.35 + 0.25 * Math.sin(l.t * 12); if (l.t > 0) continue; this.root.remove(l.s); l.s.material.dispose(); this.lures.splice(i, 1); g.explode(V(l.pos.x, l.pos.y + 0.3, l.pos.z), 7.5, 420, 'Music Box', null, l.ghost); } }

  // ------------------------------------------------------------ perks and tonics
  drink(color) { this.game.weapons.cancelReload(); this.game.gear.sip(color); this.game.audio.gulp(); }
  perk(id, sip = true) { const g = this.game, P = ZPERKS[id]; this.perks.add(id); g.weapons.retune(); if (sip) this.drink(P.color); g.audio.power(); g.hud.notify(P.name.toUpperCase(), P.desc, 2.4, 'streak'); }
  luckyPerk() { const l = Object.keys(ZPERKS).filter((i) => !this.has(i)); if (l.length) this.perk(pick(l), false); else this.earn(1000); }
  tonicPrice() { return TONIC_COST[Math.min(this.drinks || 0, TONIC_COST.length - 1)]; }
  useTonic() {
    const g = this.game, id = this.tonic, p = g.player; if (!id || p.down || !p.alive || g.gear.busy || this.over) return; if (id === 'again') { g.hud.notify('NOT TODAY', 'It works by itself when you go down', 1.8); return; } if (id === 'hot' && (!this.forgeable(g.weapons.slot) || (g.weapons.slot.mk || 0) > 1)) { g.audio.deny(); g.hud.notify('HOT HANDS', 'Hold a gun that can still be forged', 1.8); return; }
    this.tonic = ''; this.drink(TONICS[id].color); g.audio.power(); g.hud.notify(TONICS[id].name.toUpperCase(), TONICS[id].desc, 2.4, 'streak');
    if (id === 'ammo') this.fill(); if (id === 'walk') this.hidden = 12; if (id === 'steel') this.steel = 10; if (id === 'gold') this.ask('pow', { id: 'double' }); if (id === 'fair') this.ask('pow', { id: 'sale' }); if (id === 'sweep') this.ask('pow', { id: 'blast' }); if (id === 'sip') this.luckyPerk(); if (id === 'hot') { const s = g.weapons.slot; this.bless(s, (s.mk || 0) + 1, this.newMod(s.mod)); }
  }

  // ------------------------------------------------------------ power-ups, for everyone at once
  take(e, mine) {
    const g = this.game, id = e.id, P = POWERUPS[id]; if (!P) return; if (P.prize) { g.audio.power(); if (g.player.alive && !this.out) this.give(id); else this.earn(1000); return; } this.speak('z' + id, 2, 0.3); g.hud.notify(P.name, P.sub, 2.4, 'streak'); g.audio.power(); if (P.t && id !== 'saw') this.timers[id] = P.t + boon(g, 'long', 0); if (id === 'ammo') this.fill(); if (id === 'bonus') this.earn(500); if (id === 'sip') this.luckyPerk();
    if (id === 'boards') { for (const w of this.windows) { w.boards = BOARDS; w.moving = true; } this.earn(200); } if (id === 'saw' && mine) this.grind();
    if (id === 'blast') { g.effects.flashAt(g.player.pos, 20, 0.4, 0xfff0c0, 40); g.player.addShake(1); this.earn(400); if (this.lead) { let i = 0; for (const b of this.bodies) if (b.alive && !b.big) { b.hp = 0; b.die(i++ % 3 === 0, null); } } }
  }
  grind() { const w = this.game.weapons, old = w.slots.find((s) => s.saw); if (old) w.takeOut(old, true); w.giveGun(defaultBuild('minigun' in GUNS ? 'minigun' : 'mg42'), { saw: true }, 9); this.saw = 30; this.game.audio.powerOn(); }

  // ------------------------------------------------------------ buying and using
  things() { return (this._things ||= [...this.doors, ...this.buys, ...this.machines, ...this.pads, ...this.carts, this.box, this.forge, this.switch, this.trap, this.statue, ...this.candles, ...this.pages]); }
  // what you could do right here: { label, cost, hold, act }
  offer() {
    const g = this.game, p = g.player, gun = g.weapons.slot, D = (o, r = 2) => flat(o.pos, p.pos) < r;
    for (const b of g.ai.allies) if (!b.away && (b.remote ? b.alive && b.down : !b.alive && b.downT > 0) && D(b, 1.9)) return { id: b, help: b, label: `REVIVE ${b.name.toUpperCase()}`, hold: (this.has('wind') ? 1.6 : 3.2) * boon(g, 'hands', 1), act: () => this.lift(b, true) };
    let best = null, bd = 9; for (const o of this.things()) { const d = flat(o.pos, p.pos), r = o.kind === 'door' ? 2.1 : o.kind === 'box' || o.kind === 'forge' || o.kind === 'statue' ? 2.3 : o.kind === 'pad' ? 1.15 : 1.9; if (d < r && d < bd && !(o.kind === 'door' && !o.shut)) { const fx = o.pos.x - p.pos.x, fz = o.pos.z - p.pos.z; if (o.kind !== 'pad' && d > 0.9 && (-Math.sin(p.yaw) * fx - Math.cos(p.yaw) * fz) / d < 0.25) continue; bd = d; best = o; } }
    if (best) { const o = this.deal(best, gun); if (o) return { id: best, hold: 0.22, ...o }; }
    for (const q of this.windows) if (D(q, 1.7) && q.boards < BOARDS && !q.climber) return { id: q, label: 'BOARD UP THE WINDOW', hold: 0.75 * boon(g, 'hammer', 1), act: () => { q.boards++; q.moving = true; q.held = 0.7; g.audio.hammer(q.pos); this.ask('brd', { i: this.windows.indexOf(q) }, true); if ((this.boardPay = (this.boardPay || 0) + 1) <= 6 + this.round * 4) this.earn(BOARD); } };
    return null;
  }
  deal(o, gun) {
    const g = this.game, w = g.weapons, dark = { label: 'NEEDS POWER' };
    if (o.kind === 'door') return { label: 'CLEAR THE WAY', cost: o.cost, act: () => { this.ask('door', { i: this.doors.indexOf(o), c: o.cost }); this.openDoor(o); } };
    if (o.kind === 'gun') { if (o.id === 'frag') return g.gear.frags >= 4 ? null : { label: 'FRAG GRENADES', cost: o.cost, act: () => { g.gear.frags = g.gear.fragMax = 4; } }; const s = w.slots.find((q) => q.id === o.id && !q.wonder && !q.saw); if (s) { const c = s.mk ? 4500 : Math.round(o.cost / 20) * 10; return s.reserve >= s.def.reserve ? null : { label: `${s.def.name.toUpperCase()} AMMO`, cost: c, act: () => { s.reserve = s.def.reserve; } }; } return { label: GUNS[o.id].name.toUpperCase(), cost: o.cost, act: () => this.give(o.id) }; }
    if (o.kind === 'blade') return this.blade ? null : { label: 'BONE SAW: STRONGER KNIFE', cost: o.cost, act: () => { this.blade = true; this.knifeDamage = 1100 * boon(g, 'blade', 1); g.hud.notify('BONE SAW', 'Your knife now hits far harder', 2.4, 'streak'); } };
    if (o.kind === 'perk') { if (this.has(o.id)) return null; if (!this.power && !o.P.free) return dark; if (o.id === 'wind' && this.winds === 0) return { label: 'SECOND WIND IS EMPTY' }; if (this.perks.size >= PERK_LIMIT && !this.blessed) return { label: `YOU CAN CARRY ${PERK_LIMIT} PERKS` }; return { label: `${o.P.name.toUpperCase()}: ${o.P.desc.toUpperCase()}`, cost: o.P.cost, act: () => this.perk(o.id) }; }
    if (o.kind === 'power') return this.power ? null : { label: 'TURN ON THE POWER', act: () => { this.ask('pw', {}); this.powerUp(); } };
    if (o.kind === 'trap') { if (!this.power) return dark; if (o.on > 0 || o.cool > 0) return { label: SITE.trap.says ? SITE.trap.says[o.on > 0 ? 1 : 2] : o.on > 0 ? (SITE.trap.train ? 'THE TRAIN IS COMING' : 'TRAP IS RUNNING') : SITE.trap.train ? 'THE NEXT TRAIN IS FAR AWAY' : 'TRAP IS COOLING DOWN' }; return { label: SITE.trap.says ? SITE.trap.says[0] : SITE.trap.train ? 'CALL THE NIGHT TRAIN' : 'SHOCK TRAP', cost: TRAP_COST, act: () => { this.ask('trap', { c: TRAP_COST }); o.on = 25; g.audio.powerOn(); } }; }
    if (o.kind === 'pad') { if (!this.power) return dark; if (o.cool > 0) return { label: `RIFT IS CALMING DOWN: ${Math.ceil(o.cool)}` }; return { label: 'STEP THROUGH THE RIFT', cost: PAD_COST, hold: 0.5, act: () => this.jump(o) }; }
    if (o.kind === 'cart') { if (this.tonic) return { label: `YOU ALREADY CARRY ${TONICS[this.tonic].name.toUpperCase()}` }; return { label: 'A SURPRISE TONIC', cost: this.tonicPrice(), act: () => { this.drinks = (this.drinks || 0) + 1; const id = this.tonic = pick(TONIC_BAG); g.audio.power(); g.hud.notify(TONICS[id].name.toUpperCase(), `${TONICS[id].desc}${id === 'again' ? '' : g.isTouchUI() ? '. Tap the bottle to drink.' : '. Press 4 to drink.'}`, 3.6, 'streak'); } }; }
    if (o.kind === 'box') return this.boxDeal(o);
    if (o.kind === 'statue') return this.riddle(); if (o.kind === 'candle') return candle(this, o); if (o.kind === 'page') return page(this, o);
    if (o.kind === 'forge') {
      if (!this.power) return dark; if (o.state === 'work') return { label: 'THE FORGE IS WORKING' }; if (o.state === 'ready') return { label: `TAKE ${o.slot.def.name.toUpperCase()}`, act: () => this.collect() }; if (!this.forgeable(gun)) return { label: 'HOLD A GUN OF YOUR OWN' };
      const mk = gun.mk || 0, name = gun.def.name.toUpperCase(); if (mk > 1 && gun.wonder) return { label: 'ALREADY PERFECT' }; return { label: mk > 1 ? `NEW EFFECT FOR ${name}` : mk ? `FORGE ${name} AGAIN` : `FORGE ${name}`, cost: FORGE_COST[mk], act: () => this.startForge(gun, Math.min(2, mk + 1), gun.wonder ? null : this.newMod(gun.mod)) };
    }
    return null;
  }
  boxDeal(b) {
    const g = this.game, me = this.link.me, price = this.timers.sale > 0 ? 10 : BOX_COST - boon(g, 'luck', 0); if (b.state === 'ready') { if (b.user !== me) return { label: 'THIS ONE IS FOR SOMEONE ELSE' }; const W = WONDERS[b.gun], have = g.weapons.slots.some((q) => (W ? q.wonder === b.gun : q.id === b.gun && !q.wonder)); return { label: b.gun === 'lure' ? 'TAKE THE MUSIC BOXES' : have ? 'TAKE THE AMMO' : `TAKE ${(W ? W.name : GUNS[b.gun].name).toUpperCase()}`, act: () => { const id = b.gun; if (id === 'lure') { g.gear.tacs = 3; g.hud.notify('MUSIC BOX', 'Throw it: they all want to hear the tune', 3, 'streak'); } else this.give(id); this.ask('take', {}); this.boxTo('close'); } }; }
    return b.state === 'idle' ? { label: 'MYSTERY CRATE', cost: price, act: () => { const own = g.weapons.slots.map((s) => s.wonder || s.id); if (g.gear.tacs >= 3) own.push('lure'); this.ask('box', { own, c: price }); } } : null;
  }
  // the host rolls the crate for whoever paid
  roll(e, from) { const b = this.box; if (b.state !== 'idle') { this.refund(from, e.c); return; } b.user = from ? from.peerId : this.link.me; b.own = Array.isArray(e.own) ? e.own : []; b.paid = e.c; b.uses++; this.boxTo('roll'); }
  settle() {
    const b = this.box, own = b.own || []; if (this.timers.sale <= 0 && b.uses > 3 && Math.random() < 0.3) { this.refund(this.link.peer(b.user), b.paid || BOX_COST); this.boxTo('raven'); return; }
    let r = Math.random(), id = ''; for (const [k, W] of Object.entries(WONDERS)) { if (!id && W.odds && r < W.odds && !own.includes(k)) id = k; r -= W.odds; } if (!id && r < 0.07 && r > 0 && !own.includes('lure')) id = 'lure'; b.gun = id || pick(BOX_GUNS.filter((i) => !own.includes(i))); this.boxTo('ready');
  }
  get reel() { return (this._reel ||= [...BOX_GUNS, ...Object.keys(WONDERS).filter((k) => WONDERS[k].odds), 'lure']); }
  jump(o) { const g = this.game, p = g.player, to = this.pads[1 - o.i], from = p.pos.clone(); this.whirl(from); p.pos.set(to.x, 0.12, to.z); p.vel.set(0, 0, 0); p.yaw = p.pitch = 0; p.yaw = to.yaw; p.spawnProtect = 0.8; for (const q of this.pads) q.cool = 25; this.whirl(p.pos); this.link.send('rift', { x: from.x, z: from.z, i: to.i }); this.warp = 1; for (const b of g.ai.allies) if (!b.remote && b.alive && flat(b.pos, from) < 6) { b.pos.set(to.x + rnd(-0.8, 0.8), 0.1, to.z + rnd(-0.8, 0.8)); b.path = null; } }
  whirl(p) { const g = this.game, at = V(p.x, 1, p.z); g.effects.flashAt(at, 14, 0.4, 0xa88aff, 14); this.burstOf(at, 0xa88aff, 40, 7); g.audio.rift(at); }
  use(dt) {
    const g = this.game, p = g.player, c = g.controls; this.prompt = ''; this.canUse = false; this.helping = '';
    if (p.down || !p.alive || g.gear.busy || this.over) { this.useT = 0; this.using = null; return; }
    const o = this.offer(); if (!c.useHeld) this.lock = false; if (!o || !o.act) { this.useT = 0; this.using = null; if (this.barOn) { this.barOn = false; g.hud.setUse('', -1); } if (o) this.prompt = o.label; return; }
    const poor = o.cost && this.points < o.cost; this.canUse = !poor; this.prompt = `${g.touching ? 'HOLD ✋' : 'HOLD ' + g.key('use')}: ${o.label}${o.cost ? ` [${o.cost}]` : ''}`;
    if (!c.useHeld || this.lock) { this.useT = 0; if (this.barOn) { this.barOn = false; g.hud.setUse('', -1); } return; }
    if (this.using !== o.id) { this.using = o.id; this.useT = 0; } this.useT += dt; if (o.help) this.helping = o.help.peerId || ''; if (o.hold > 0.4) { this.barOn = true; g.hud.setUse(o.label, this.useT / o.hold); }
    if (this.useT < o.hold) return; this.useT = 0; if (this.barOn) { this.barOn = false; g.hud.setUse('', -1); } if (o.hold < 0.7 || o.help) this.lock = true; if (o.cost && !this.pay(o.cost)) return; o.act();
  }
}
export { V, flat, rnd, pick, cl, SITE };

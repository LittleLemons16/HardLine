// Zombies: hold out in Ravenmoor for as many rounds as you can, alone, with bots or with friends online. Undead tear
// through the boarded windows, kills earn points, and points buy doors, guns, perks and upgrades. Numbers: zm_data.js.
import { warmUndead } from './undead.js';
import { sign } from './icons.js';
import { GUNS } from './weapondata.js';
import { Zombie } from './zm_body.js';
import { Link } from './zm_link.js';
import { THREE } from './zm_stage.js';
import * as fair from './zm_fair.js';
import { Shop, V, flat, rnd, pick, cl, SITE } from './zm_shop.js';
import { BOSS, bossRound, bossesIn, kindFor, stageOf, hear as bossHear, tick as bossTick } from './zm_boss.js';
import * as story from './zm_story.js';
import { START_POINTS, KILL, HEAD, KNIFE, BOARDS, BLEED, POWERUPS, ZPERKS, TONICS, COLORS, countFor, healthFor } from './zm_data.js';
export { ZPERKS, healthFor };

const RIDDLES = ['"WAKE THE LIGHTS AND MY WITNESSES WILL LOOK AT YOU"', '"FIVE RAVENS SAW IT HAPPEN. SILENCE THEM"', '"THREE URNS ARE THIRSTY. LET THEM DIE CLOSE BY"'];
const el = (id) => document.getElementById(id);
export class Zombies extends Shop {
  constructor(game, group) {
    super(); this.game = game; const g = game; this.root = new THREE.Group(); group.add(this.root); this._a = V(); this._b = V();
    Object.assign(this, { noKillScore: true, noRespawn: true, clock: undefined, prompt: '', canUse: false, over: 0, round: 0, coins: 0, points: START_POINTS + story.boon(game, 'purse', 0), left: 0, spawnT: 0, breakT: 4, timers: { touch: 0, double: 0, sale: 0 }, perks: new Set(), power: false, drops: [], bits: [], lures: [], grabbed: new Set(), nextN: 1, open: new Set([SITE.first]), knifeDamage: 150 * story.boon(game, 'blade', 1), knifePoints: KNIFE, useT: 0, using: null, flowT: 0, blasting: false, dropsMade: 0, kills: 0, noKillStreak: true, bodies: [], time: 0, killsSinceXp: 0, voiceT: 0, crowd: 1, lead: true, tonic: '', tactical: 'lure', helping: '', hidden: 0, steel: 0, saw: 0, warp: 0, out: false, gains: [] });
    g.modes.noBotGrenades = true; g.teamScore = g.enemyScore = 0; g.matchTime = 9999; g.noXp = false; warmUndead(g.quality.mobile || g.quality.low); this.link = new Link(this); if (!this.link.on) this.crowd = 1 + g.ai.allies.length;
    this.max = this.link.on ? 18 : g.quality.mobile || g.quality.low ? 14 : 22; for (let i = 0; i < this.max; i++) { const b = new Zombie(this); this.bodies.push(b); g.ai.bots.push(b); g.ai.enemies.push(b); }
    this.build3d(); story.hang(this); this.flow = { dist: new Float32Array(g.ai.nav.valid.length), next: new Int32Array(g.ai.nav.valid.length) }; this.field();
    // everyone starts together in the lobby with a sidearm
    const p = g.player, st = SITE.start, mine = this.link.on ? this.seat() : 0; p.reset({ x: st[mine][0], z: st[mine][1], yaw: 0 }); p.down = false; g.ai.allies.forEach((b, i) => { if (b.remote) return; const s = st[(i + 1) % st.length]; b.spawn({ x: s[0], z: s[1], yaw: 0 }); this.home(b); }); if (p.body) p.buildBody();
    g.weapons.tune = (d, s) => this.tune(d, s); g.weapons.setLoadout(this.build('m1911')); g.gear.refill(); g.gear.tacs = 0;
    this.el = el('zm'); this.el.classList.remove('hidden'); el('hud').classList.add('zmode'); this.bossEl = el('zboss'); el('zboss-name').textContent = SITE.boss; this.tap = (e) => { e.preventDefault(); e.stopPropagation(); this.useTonic(); }; el('zt').addEventListener('pointerdown', this.tap); this.paint(true); this.link.tick = ''; this.link.peers();
  }
  seat() { const ids = this.link.net.peers.filter((p) => p.presence && p.presence.n).map((p) => p.peer).sort(); return Math.max(0, ids.indexOf(this.link.net.myId)) % SITE.start.length; }
  people() { return (this._people ||= [this.game.player, ...this.game.ai.allies.filter((b) => !b.away)]); }
  // the ones a zombie would go for
  live() { const l = this._live ||= []; l.length = 0; const p = this.game.player; for (const q of this.people()) if (q.alive && !q.down && !(q === p ? this.hidden > 0 : q.hidden)) l.push(q); return l; }
  has(id) { return this.perks.has(id); }
  perkOn(id) { return id === 'quickfix' ? this.has('wind') : id === 'marathon' || id === 'lightweight' ? this.has('stride') : id === 'silence'; }
  hurt(n, by) { if (this.steel > 0 || this.over) return 0; if (this.has('coat') && ['Burner', 'Frag', 'Barrel', 'Slam', 'Fireball', 'Music Box', 'Your own grenade'].includes(by)) return 0; return (this.has('iron') ? n * 0.42 : n) * story.boon(this.game, 'hide', 1); }
  home(b) { b.hp = 100 + this.round * 12; }

  // ------------------------------------------------------------ asking and telling
  // `done`: this game has already done its half
  ask(k, d, done = false) { if (this.lead) { if (!done) this.asked(k, d, null); } else this.link.send(k, d); }
  tell(k, d) { this.link.send(k, d); this.hear(k, d, null); }
  refund(from, c) { if (!c) return; if (!from) this.points += c; else if (!from.gone) this.link.send('back', { to: from.peerId, c }); }
  // only the player running the game answers these; `from` is null when it was their own doing
  asked(k, e, from) {
    const g = this.game, b = this.bodies[e.n];
    if (k === 'hit') { if (!b || !b.alive || b.gen !== e.g) return; b.rig.flinch(b.big ? 0.25 : 1); b.hurtT = 0.16; this.gust = !!e.u; const at = from.pos, dead = b.harm(Math.max(0, +e.d || 0), !!e.h, at, !!e.b); this.gust = false; if (dead) this.link.send('cr', { to: from.peerId, n: e.n, g: e.g, h: e.h }); }
    else if (k === 'mod') { if (b && b.alive && b.gen === e.g) this.applyMod(b, e.m, from); }
    else if (k === 'door') { const d = this.doors[e.i]; if (!d) return; if (d.shut) this.openDoor(d); else if (from) this.refund(from, e.c); }
    else if (k === 'pw') this.powerUp(); else if (k === 'brd') { const w = this.windows[e.i]; if (w && w.boards < BOARDS) { w.boards++; w.moving = true; } }
    else if (k === 'trap') { const t = this.trap; if (t.on > 0 || t.cool > 0) this.refund(from, e.c); else { t.on = 25; g.audio.powerOn(); } }
    else if (k === 'box') this.roll(e, from); else if (k === 'take') { if (this.box.state === 'ready') this.boxTo('close'); }
    else if (k === 'pow') this.tell('pow', { id: e.id, by: from ? from.peerId : this.link.me });
    else if (k === 'grab') { const i = this.drops.findIndex((d) => d.n === e.n); if (i < 0) return; const id = this.drops[i].id; this.cutDrop(i); this.tell('pow', { id, by: from ? from.peerId : this.link.me }); }
    else if (k === 'rav') { const q = this.quest; if (q.step === 1 && !(q.mask & (1 << e.i))) { const mask = q.mask | (1 << e.i); this.questTo(mask === 31 ? 2 : 1, mask, q.urn); } }
    else if (k === 'vort') this.tell('vort', { x: +e.x, z: +e.z, mk: e.mk | 0, by: from ? from.peerId : this.link.me });
    else if (SITE.fair && (k === 'sing' || k === 'horse' || k === 'flame')) fair.asked(this, k, e);
    else if (k === 'rit') { if (this.quest.step === 3) { this.questTo(4, 31, [1, 1, 1]); this.bossSoon = 2.6; this.ritual = true; } }
  }
  // everyone hears these
  hear(k, e, from) {
    const g = this.game, p = g.player, P = e.x !== undefined ? V(e.x, 0, e.z) : null, far = P ? flat(P, p.pos) : 99;
    if (bossHear(this, k, e, P, far) || (SITE.fair && fair.hear(this, k, e))) return;
    if (k === 'claw') { g.audio.claw(P); p.takeDamage(e.d, P, 'Zombie'); p.addShake(0.35); }
    else if (k === 'cr') { const b = this.bodies[e.n]; if (b && b.paid !== e.g) this.onKill(b, { headshot: !!e.h, weapon: g.weapons.def.name }); }
    else if (k === 'pow') this.take(e, e.by === this.link.me); else if (k === 'back') this.points += +e.c || 0;
    else if (k === 'rev') { if (p.down) this.getUp(from ? from.name : ''); }
    else if (k === 'wind') { this.ringAt(P, 1); g.audio.undead(V(e.x, 2, e.z), 'scream', 0.45); }
    else if (k === 'slam') { const at = V(e.x, 0.2, e.z); this.ringAt(P, 0); g.audio.slam(at); g.effects.flashAt(V(e.x, 1, e.z), 12, 0.25, 0xa060ff, 14); for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; g.effects.impact(V(e.x + Math.cos(a) * 2.4, 0.05, e.z + Math.sin(a) * 2.4), V(Math.cos(a), 0.6, Math.sin(a)), 'dirt'); } p.addShake(Math.max(0, 1.3 - far * 0.1)); if (far < 5.4 && p.grounded !== false) { p.takeDamage(70 * (1 - far / 9), at, 'Slam'); p.vel.x += (p.pos.x - e.x) / (far || 1) * 9; p.vel.z += (p.pos.z - e.z) / (far || 1) * 9; } if (this.lead) for (const b of g.ai.allies) if (!b.remote && b.alive && flat(b.pos, P) < 4.6 && b.takeDamage(40, false, null, at, this.bodies[0])) this.allyDown(b); }
    else if (k === 'soul') { const u = this.urns[e.u]; if (u) this.soul(P, u.pos); }
    else if (k === 'bossd') { story.earned(this, 'boss'); this.speak('zfall', 3, 0.8); this.earn(1000); g.hud.medal(`${(BOSS[e.b] || BOSS.boss).name} Falls`, 1000); g.hud.notify('IT LEFT SOMETHING BEHIND', 'Pick it up: everyone gets one', 3, 'streak'); g.awardXp(600); g.audio.power(); }
    else if (k === 'won') this.reward(); else if (k === 'rift') { this.whirl(P); const q = this.pads[e.i]; if (q) { this.whirl(q.pos); for (const o of this.pads) o.cool = 25; } }
  }
  // the ground lights up where a stamp is about to land
  ringAt(P, warn) { const m = this.kit.pool(warn ? 0xff3a2a : 0xa060ff, warn ? 10.8 : 13, warn ? 10.8 : 13, this.root, P.x, P.z, 0.9); this.rings ||= []; this.rings.push({ m, t: warn ? 1 : 0.5, full: warn ? 1 : 0.5 }); }
  powerUp(quiet) { if (this.power) return; this.power = true; this.showPower(); this.game.audio.powerOn(); if (this.lead && !this.quest.step) this.questTo(1, 0, [0, 0, 0]); if (!quiet) this.speak('zpower', 3, 0.7); if (!quiet) this.game.hud.notify('POWER IS ON', 'Perks, the Forge, the rift and the trap work now', 3, 'streak'); }

  // ------------------------------------------------------------ the secret
  speak(id, weight = 1, wait = 0) { if (id) this.game.announcer.say(id, weight, wait); }
  questTo(step, mask, urn, quiet) {
    const q = this.quest, was = q.step, old = q.mask, g = this.game; q.step = step; q.mask = mask; q.urn = urn; if (quiet) { for (const r of this.ravens) if (mask & (1 << r.i)) { r.gone = 2; r.gr.visible = false; } return; } if (mask !== old) for (const r of this.ravens) if ((mask & ~old) & (1 << r.i)) { g.audio.caw(r.at); this.burstOf(r.at, 0xff5a3a, 18, 4); g.hud.notify('A RAVEN FALLS SILENT', `${[...mask.toString(2)].filter((c) => c === '1').length} of 5`, 2, ''); }
    if (SITE.fair) fair.told(this, was, old); if (step === was) return; if (step === 2 && !SITE.fair) g.hud.notify('THREE URNS WAKE UP', 'They hunger for souls. Fight close to them.', 4, 'streak'); if (step === 3) { g.audio.toll(); g.hud.notify(...SITE.watcher, 4, 'streak'); } if (step === 4) { this.speak(SITE.voice, 4, 1.2); g.audio.toll(); g.hud.notify(SITE.bossTitle, 'It remembers you', 4, 'bad'); }
  }
  riddle() { if (SITE.fair) return fair.riddle(this); const s = this.quest.step; if (s < 3) return { label: `${SITE.plaque}: ${RIDDLES[s]}` }; if (s === 3) return { label: SITE.touch, hold: 1.6, act: () => this.ask('rit', {}) }; return s === 5 ? { label: `${SITE.plaque}: "AT LAST, REST"` } : null; }
  onBullet(from, dir, end) { if (SITE.fair) { fair.bullet(this, from, dir, end); return; } if (this.quest.step !== 1) return; const reach = from.distanceTo(end) + 0.5; for (const r of this.ravens) { if (this.quest.mask & (1 << r.i)) continue; const d = this._a.subVectors(r.at, from), k = d.dot(dir); if (k > 0 && k < reach && d.lengthSq() - k * k < 0.05) { this.ask('rav', { i: r.i }); return; } } }
  reward() { const g = this.game; story.earned(this, 'secret'); story.freed(g); this.speak('zfree', 5, 1.6); this.questTo(5, 31, [1, 1, 1], false); this.blessed = true; for (const id of Object.keys(ZPERKS)) this.perks.add(id); g.weapons.retune(); this.earn(5000); this.fill(); g.awardXp(5000); const d = g.profile.data; d.zmSecret = (d.zmSecret || 0) + 1; g.audio.power(); g.audio.toll(); g.hud.notify(SITE.free, 'Every perk is yours to keep, and 5,000 points', 6, 'streak'); g.hud.medal(`${SITE.boss} Rests`, 5000); }

  // ------------------------------------------------------------ money, kills, drops
  earn(n) { if (!n) return; n *= this.timers.double > 0 ? 2 : 1; this.points += n; this.total = (this.total || 0) + n; this.game.stats.score += n; const l = this.gains, q = l[l.length - 1]; if (q && this.time - q.at < 0.09) q.n += n; else l.push({ n, at: this.time }); }
  pay(n) { if (this.points < n) { this.game.audio.deny(); return false; } this.points -= n; this.game.audio.buy(); this.gains.push({ n: -n, at: this.time }); return true; }
  // called by the game for every kill of yours
  onKill(b, info) {
    const g = this.game, st = g.stats; if (b.paid === b.gen && b.zombie) return; b.paid = b.gen; st.kills++; this.kills++; g.profile.data.zmKills = (g.profile.data.zmKills || 0) + 1; if (info.headshot) st.headshots++; g.streak++; st.bestStreak = Math.max(st.bestStreak, g.streak);
    const knife = info.weapon === 'Knife'; this.earn(info.nuke ? 0 : knife ? this.knifePoints : info.headshot ? HEAD : KILL); g.lastKillTime = g.time; if (b.kind === 'brute') { this.earn(440); g.hud.medal('Brute Down', 500); }
    const xp = b.big ? 150 : info.headshot ? 25 : 15; g.awardXp(xp); if (g.challenges) g.challenges.kill({ zombie: true, ...info }); if (this.has('scav') && !info.nuke && Math.random() < 0.13) this.scrap(b.pos);
    const id = info.gunId === '-' ? '' : info.gunId || Object.keys(GUNS).find((k) => GUNS[k].name === info.weapon); if (id && GUNS[id] && ++this.killsSinceXp % 4 === 0) { const got = g.profile.addGunKill(id); if (info.headshot) got.push(...g.profile.addGunHead(id)); if (got.length) g.hud.notify('WEAPON UNLOCK', `${GUNS[id].name}: ${got.join(', ')}`, 3, 'streak'); }
  }
  onBotKill(killer) { killer.kills = (killer.kills || 0) + 1; }
  // a kill that came later than the shot that caused it
  credit(o, b) { if (!o) this.onKill(b, { weapon: 'Wildfire', gunId: '-' }); else if (o.peerId) this.link.send('cr', { to: o.peerId, n: this.bodies.indexOf(b), g: b.gen, h: 0 }); }
  bossDown(b) { const g = this.game, at = V(b.pos.x, 1.4, b.pos.z), hex = BOSS[b.kind].hex; b.rig.glow(4, 0); g.effects.flashAt(at, 30, 0.6, hex, 24); this.burstOf(at, hex, 70, 10); g.player.addShake(1); g.audio.explosion(at); }
  fell(b) {
    // the last burner always leaves ammo; the rest now and then leave something
    const last = this.left <= 0 && !this.bossDue && !this.bodies.some((z) => z.alive), here = b.inside || b.phase === 'chase', q = this.quest;
    if (q.step === 2 && !SITE.fair && here !== false) { let u = null, bd = 6.5; for (const o of this.urns) if (q.urn[o.i] < 1) { const d = flat(o.pos, b.pos); if (d < bd) { bd = d; u = o; } } if (u) { this.tell('soul', { x: +b.pos.x.toFixed(1), z: +b.pos.z.toFixed(1), u: u.i }); const urn = q.urn.slice(); urn[u.i] = Math.min(1, urn[u.i] + 1 / (9 + this.crowd * 3)); if (urn[u.i] > 0.985) urn[u.i] = 1; this.questTo(urn.every((k) => k >= 1) ? 3 : 2, q.mask, urn); } }
    if (b.isBoss) { this.drop(b.pos, BOSS[b.kind].prize); const [x, z] = this.beside(b.pos); this.drop({ x, z }, this.time - (this.sipAt ?? -99) > 60 ? 'sip' : 'ammo'); this.sipAt = this.time; this.tell('bossd', { b: b.kind }); if (q.step === 4 && b.kind === 'boss') this.tell('won', {}); return; }
    if (this.burners) { if (last) this.drop(here ? b.pos : V(SITE.start[0][0], 0, SITE.start[0][1]), 'ammo'); return; }
    if (this.dropsMade < 4 && here && this.drops.length < 4 && (Math.random() < 0.03 || (this.total || 0) * this.crowd > (this.nextDrop ||= 2200))) { if (this.total * this.crowd > this.nextDrop) this.nextDrop = this.total * this.crowd + 2400 + this.round * 350; this.dropsMade++; if (!this.bag || !this.bag.length) this.bag = Object.keys(POWERUPS).filter((k) => !POWERUPS[k].prize && (!POWERUPS[k].rare || (this.round > 4 && Math.random() < 0.4))).sort(() => Math.random() - 0.5); this.drop(b.pos, this.bag.pop()); }
  }
  // a free spot next to a drop
  beside(p) { const nav = this.game.ai.nav; for (const [x, z] of [[1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]]) if (nav.segmentWalkable(p.x, p.z, 0, p.x + x, p.z + z)) return [p.x + x, p.z + z]; return [p.x + 0.8, p.z]; }
  drop(at, id) { this.putDrop(this.nextN++, id, +at.x.toFixed(1), +at.z.toFixed(1)); }
  // Scrounger's own little finds
  scrap(at) { const ammo = Math.random() < 0.55, s = this.kit.sprite(ammo ? 0xffc86a : 0xffe08a, 0.8, this.root, at.x, 0.45, at.z, 0.7), m = new THREE.Sprite(new THREE.SpriteMaterial({ map: this[ammo ? 'ammoTex' : 'coinTex'] ||= this.tag(ammo ? '▮▮' : '+', ammo ? '#ffd9a0' : '#ffe48a') })); m.scale.setScalar(0.3); m.position.copy(s.position); this.root.add(m); this.bits.push({ s, m, ammo, t: 15, pos: V(at.x, 0, at.z) }); }
  tag(t, c) { const k = document.createElement('canvas'); k.width = k.height = 64; const g = k.getContext('2d'); g.font = '700 46px Rajdhani, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = c; g.fillText(t, 32, 34); return new THREE.CanvasTexture(k); }
  burst(p) { const g = this.game, at = V(p.x, 0.6, p.z); g.effects.explosion(at); g.audio.explosion(at); for (const q of this.people()) if (q.alive && !q.down && flat(q.pos, p) < 2.3) { if (q === g.player) g.player.takeDamage(28, at, 'Burner'); else if (!q.remote && this.lead && q.takeDamage(18, false, null, at, this.bodies[0])) this.allyDown(q); } }
  claw(z, v) { const g = this.game; if (v === g.player) { g.audio.claw(z.pos); v.takeDamage(z.dmg, z.pos, 'Zombie'); v.addShake(0.35); } else if (v.remote) this.link.send('claw', { to: v.peerId, d: z.dmg, x: +z.pos.x.toFixed(1), z: +z.pos.z.toFixed(1) }); else { g.audio.claw(z.pos); if (v.takeDamage(z.dmg * 0.55, false, null, z.pos, z)) this.allyDown(v); } }
  voice(z, k) { const t = this.game.time; if (k !== 'attack' && k !== 'die' && t < this.voiceT) return; this.voiceT = t + 0.22; if (z.pos.distanceTo(this.game.player.pos) < 26) this.game.audio.undead(z.eyePosition(this._a), k, z.isBoss ? 0.48 : z.big ? 0.62 : 0.85 + (z.n % 7) * 0.07); }

  // ------------------------------------------------------------ going down and getting up
  // everyone in the game, for the scoreboard
  team() { const g = this.game; return [{ me: true, name: g.myName(), pts: this.total || 0, k: g.stats.kills, d: g.stats.deaths }, ...g.ai.allies.filter((b) => !b.away).map((b) => ({ name: b.name, pts: b.remote ? b.earned | 0 : null, k: b.remote ? (b.net && b.net.k) | 0 : b.kills | 0, d: b.remote ? (b.net && b.net.d) | 0 : b.deaths | 0 }))]; }
  mates() { return this.game.ai.allies.some((b) => b.alive && !b.away && (!b.down || b.safe)); }
  // true when the hit only knocks you down
  onDown() {
    const g = this.game, p = g.player, solo = !this.link.on; if (p.down) return true; g.stats.deaths++; const again = this.tonic === 'again', self = again || (solo && this.has('wind') && this.winds !== 0), mates = this.mates();
    p.down = true; p.downT = BLEED; p.upT = 0; p.selfUp = again ? 3.5 : self ? 9 : 0; p.health = 1; p.lieDown(); if (!this.blessed) this.perks.clear(); this.trim(); g.weapons.retune(); g.streak = 0; g.audio.downed(); this.speak('zdown', 3, 0.8); g.hud.setScope(null); this.useT = 0;
    if (solo && !self && !mates) { this.end(); return true; }
    if (again) this.tonic = ''; else if (self) this.winds = (this.winds ?? 3) - 1; g.hud.notify('YOU ARE DOWN', again ? 'Not today' : self ? 'Second Wind will get you back up' : 'A teammate has to reach you', 3, 'bad'); return true;
  }
  // without Third Arm the third gun goes
  trim() { const w = this.game.weapons; while (w.slots.filter((s) => !s.saw).length > this.slots) { const s = w.slots.filter((q) => !q.saw && q !== w.slot).pop(); if (!s) break; w.takeOut(s, true); } }
  getUp(by = '') { const g = this.game, p = g.player; p.down = false; p.health = 100; p.spawnProtect = 2.2; p.standUp(); g.hud.setUse('', -1); g.audio.power(); g.hud.notify('BACK ON YOUR FEET', by ? `${by} got to you in time` : '', 1.8, 'streak'); if (this.lead) for (const b of this.bodies) if (b.alive && !b.big && b.phase === 'chase' && flat(b.pos, p.pos) < 3) b.blind = 1.4; }
  allyDown(b) { this.speak('zmate', 2); b.downT = BLEED; b.upT = 0; this.game.hud.notify(`${b.name.toUpperCase()} IS DOWN`, 'Hold use next to them to help', 2.6, 'bad'); }
  // bled out: watch the others until the next round
  leaveBody() { const g = this.game, p = g.player; this.out = true; p.down = false; p.alive = false; p.deathTime = g.time; g.respawnTimer = 0; this.tonic = ''; if (this.forge.state !== 'idle') { if (this.forge.slot) g.weapons.scrap(this.forge.slot); this.forge.state = 'idle'; this.forge.gun.clear(); this.forge.slot = null; } g.hud.setUse('', -1); g.hud.setScope(null); g.hud.showDeath(true, { how: 'You bled out', killer: '', gun: '', facts: [], total: 0 }); }
  comeBack() { const g = this.game, p = g.player, s = SITE.start[this.seat()]; this.out = false; p.reset({ x: s[0], z: s[1], yaw: 0 }); p.down = false; g.hud.showDeath(false); this.winds = undefined; if (!this.blessed) this.perks.clear(); g.weapons.setLoadout(this.build('m1911')); g.gear.refill(); g.gear.tacs = 0; g.hud.notify('BACK IN THE FIGHT', '', 1.8, 'streak'); }
  end() { if (this.over) return; this.speak('zover', 9, 0.9); this.over = 4.2; const g = this.game; g.hud.showDeath(false); g.hud.notify(this.link.on ? 'EVERYONE IS DOWN' : 'YOU WERE OVERRUN', `You survived ${Math.max(0, this.round - 1)} round${this.round === 2 ? '' : 's'}`, 4, 'bad'); g.audio.sting('lose'); }

  // ------------------------------------------------------------ rounds
  nextRound() {
    const r = this.round + 1; this.bossDue = bossesIn(r); this.burners = r > 4 && (r - 5) % 6 === 0 && !this.bossDue; this.left = Math.round(countFor(r, this.crowd) * (this.burners ? 0.6 : this.bossDue ? 0.7 : 1)); this.brutes = !this.burners && r >= 8 && !this.bossDue ? 1 + ((r - 8) / 4 | 0) : 0; this.spawnT = 2.2; this.dropsMade = 0; if (this.bossDue) this.bossSoon = 6; this.enterRound(r);
    for (const b of this.game.ai.allies) if (!b.remote && !b.alive && !(b.downT > 0)) { const s = SITE.start[1 + (this.game.ai.allies.indexOf(b) % 3)]; b.spawn({ x: s[0], z: s[1], yaw: 0 }); this.home(b); }
  }
  calm() { this.game.audio.sting('clear'); if (this.round % 2) this.speak('zclear', 1, 1.8); }
  enterRound(r, first) {
    const g = this.game, was = this.round; this.round = r; this.drinks = 0; this.boardPay = 0; g.gear.frags = Math.min(g.gear.fragMax = 4, g.gear.frags + 2); const boss = bossRound(r), kind = BOSS[kindFor(r)]; if (r) g.hud.notify(this.burners ? 'BURNER ROUND' : boss ? `ROUND ${r}: ${kind.name.toUpperCase()}` : `ROUND ${r}`, this.burners ? 'They are fast and they explode' : boss ? `Shoot the glowing core. ${kind.tip}` : r === 1 ? 'Hold the windows. Earn points. Survive.' : first ? 'You joined a game in progress' : bossRound(r + 1) ? 'A boss comes next round' : '', boss ? 5 : 3, this.burners || boss ? 'bad' : 'round'); g.audio.sting(this.burners || boss ? 'burner' : 'round'); if (r) this.speak(boss ? { boss2: 'zfurnace', boss3: 'zram' }[kindFor(r)] || SITE.voice : this.burners ? 'zburn' : r === 1 ? 'z1' : r % 3 === 0 ? 'zround' : '', 3, 1.4);
    if (first && !was) { this.joined = r; this.points = Math.max(this.points, 500 + (r - 1) * 400); return; } if (r > 1) { const c = r > 11 ? 2 : 1; this.coins += c; story.gain(g, c); g.awardXp(Math.min(1500, 120 * (r - 1))); if (g.challenges) g.challenges.note('zround', r - 1); } if (this.out) this.comeBack();
  }
  spots() {
    const g = this.game, live = this.live(), near = live.length ? pick(live) : g.player, out = []; let sum = 0;
    const add = (o, x, z) => { const d = Math.hypot(near.pos.x - x, near.pos.z - z), w = 1 / Math.pow(3 + d, 1.7); sum += w; out.push([o, w]); };
    for (const w of this.windows) if (this.open.has(w.room) && w.queue.length < 7) add(w, w.x, w.z); if (this.open.has('yard')) for (const r of SITE.risers) add(r, r.x, r.z);
    let k = Math.random() * sum; for (const [o, w] of out) if ((k -= w) <= 0) return o; return out.length ? out[0][0] : this.windows[0];
  }
  place(b, kind) {
    const s = this.spots(); if (!s.queue) { b.wake({ x: s.x + rnd(-1, 1), z: s.z + rnd(-0.6, 0.6), rise: true }, kind, this.round); return; }
    if (s.yard) { b.wake({ x: s.x + rnd(-1.6, 1.6), z: s.z - rnd(3.6, 5.2), rise: true, win: s }, kind, this.round); return; }
    const d = rnd(6.5, 8.6), a = rnd(-3, 3); b.wake({ x: cl(s.x + s.nx * d + (s.nx ? 0 : a), -38.5, 38.5), z: s.z + s.nz * d + (s.nz ? 0 : a), win: s }, kind, this.round);
  }
  // somewhere open on the floor, out of reach but close by, for the ones too big for a window
  clearing() { const g = this.game, nav = g.ai.nav, live = this.live(), p = live.length ? pick(live) : g.player; let best = null, score = 1e9; for (let i = 0; i < 80; i++) { const k = nav.validList[(Math.random() * nav.validList.length) | 0], a = nav.pos(k, this._a); if (a.y > 0.4 || this.flow.dist[k] > 60 || (nav.neighbors[k] || []).length < 12) continue; const s = Math.abs(flat(a, p.pos) - 9); if (s < score) { score = s; best = { x: a.x, z: a.z, rise: true }; } } return best || { x: p.pos.x, z: p.pos.z, rise: true }; }
  recycle(b) { const hp = b.hp, sp = b.speed, c = b.crawl, n = b.gen; b.leave(); if (b.isBoss) b.wake(this.clearing(), b.kind, this.round); else this.place(b, b.kind); b.gen = (n + 1) & 63; b.hp = hp; b.speed = sp; b.crawl = b.crouching = c; if (b.isBoss) b.stage = stageOf(b); }
  spawn(dt) {
    if (this.bossSoon > 0 && (this.bossSoon -= dt) <= 0) { const b = this.bodies.find((z) => z.phase === 'gone'); if (b) { b.wake(this.clearing(), this.ritual || !this.bossDue ? 'boss' : kindFor(this.round, bossesIn(this.round) - this.bossDue), Math.max(6, this.round)); if (this.ritual) this.ritual = false; else if (this.bossDue) this.bossDue--; if (this.bossDue) this.bossSoon = 14; } else this.bossSoon = 0.3; }
    if (this.left <= 0 || (this.spawnT -= dt) > 0) return; const b = this.bodies.find((z) => z.phase === 'gone'), live = this.bodies.filter((z) => z.alive).length; if (!b || live >= this.max - 2) { this.spawnT = 0.4; return; }
    let kind = this.burners ? 'burner' : ''; if (this.brutes > 0 && Math.random() < 0.18) { this.brutes--; kind = 'brute'; } this.left--; this.place(b, kind); this.spawnT = Math.max(0.18, 1.9 * Math.pow(0.92, this.round)) * rnd(0.7, 1.4);
  }
  // distance to the nearest living person from everywhere, for the whole horde at once
  field() {
    const nav = this.game.ai.nav, { dist, next } = this.flow, q = this._queue ||= []; q.length = 0; dist.fill(1e9); next.fill(-1); const lure = this.lures.find((l) => l.t > 0); for (const p of lure ? [lure] : this.live()) { const k = nav.nearest(p.pos.x, p.pos.z, p.pos.y); if (k >= 0) { dist[k] = 0; q.push(k); } }
    for (let i = 0; i < q.length && i < 40000; i++) { const k = q[i], nb = nav.neighbors[k]; if (!nb) continue; const d0 = dist[k]; for (let j = 0; j < nb.length; j += 2) { const c = nb[j + 1]; if (c > 1.5) continue; const n = nb[j], d = d0 + c; if (d < dist[n] - 0.01) { dist[n] = d; next[n] = k; q.push(n); } } }
  }

  // ------------------------------------------------------------ every frame
  update(dt) {
    const g = this.game, p = g.player; this.time += dt; this.link.frame(dt);
    if (this.over) { this.over -= dt; p.vel.x = p.vel.z = 0; p.frozen = 0.2; if (this.over <= 0) { this.finish(Math.max(0, this.round - 1)); return; } this.animate(dt); this.paint(); return; }
    for (const k of Object.keys(this.timers)) if (this.timers[k] > 0) this.timers[k] -= dt; if (this.hidden > 0) this.hidden -= dt; if (this.steel > 0) this.steel -= dt; if (this.warp > 0) this.warp -= dt * 1.6; if (this.saw > 0) { this.saw -= dt; const s = g.weapons.slots.find((q) => q.saw); if (s) { s.mag = 999; s.reserve = 999; } if (this.saw <= 0 && s) g.weapons.takeOut(s, true); }
    if (this.lead) {
      if (this.round && this.link.on && !this.people().some((q) => (q === p ? !this.out && (!p.down || p.selfUp > 0) && p.alive : q.alive && !q.out && (!q.down || q.safe)))) { this.allT = (this.allT || 0) + dt; if (this.allT > 0.6) this.end(); } else this.allT = 0;
      if (!this.bodies.some((b) => b.alive) && this.left <= 0 && !this.bossDue && !(this.bossSoon > 0)) { if (this.breakT <= 0) { this.breakT = this.round ? 8 : 4; if (this.round) this.calm(); } this.breakT -= dt; if (this.breakT <= 0) this.nextRound(); }
      this.spawn(dt); if ((this.flowT -= dt) <= 0) { this.flowT = 0.22; this.field(); } this.shove();
    }
    bossTick(this, dt); this.animate(dt); this.tickForge(dt); this.tickLures(dt); this.tickDown(dt); this.use(dt); this.tickDrops(dt);
    if (this.rings) for (let i = this.rings.length - 1; i >= 0; i--) { const r = this.rings[i]; r.t -= dt; r.m.material.opacity = r.hold ? 0.55 + 0.35 * Math.sin(r.t * 22) : Math.max(0, r.t / r.full) * 0.9; if (r.t <= 0) { this.root.remove(r.m); r.m.material.dispose(); this.rings.splice(i, 1); } }
    this.paint();
  }
  // they shoulder each other apart so the crowd spreads out
  shove() { const L = this.bodies; for (let i = 0; i < L.length; i++) { const a = L[i]; if (!a.alive || a.phase === 'climb' || a.phase === 'rise') continue; for (let j = i + 1; j < L.length; j++) { const b = L[j]; if (!b.alive || b.phase === 'climb' || b.phase === 'rise') continue; const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d2 = dx * dx + dz * dz, m = a.big || b.big ? 0.95 : 0.66; if (d2 < m * m && d2 > 1e-5) { const d = Math.sqrt(d2), k = ((m - d) / d) * 2.6; a.vel.x -= dx * k; a.vel.z -= dz * k; b.vel.x += dx * k; b.vel.z += dz * k; } } } }
  tickDrops(dt) {
    const g = this.game, p = g.player, ok = p.alive && !p.down; for (let i = this.drops.length - 1; i >= 0; i--) { const d = this.drops[i]; d.t -= dt; d.gr.position.y = 1.1 + Math.sin(this.time * 2.4) * 0.09; d.gr.visible = d.t > 7 || Math.sin(d.t * (d.t < 3 ? 22 : 11)) > -0.2; if (ok && flat(d.pos, p.pos) < 1.15) { if (!this.lead) { this.grabbed.add(d.n); this.cutDrop(i); } this.ask('grab', { n: d.n }); } else if (d.t <= 0 && this.lead) this.cutDrop(i); }
    for (let i = this.bits.length - 1; i >= 0; i--) { const b = this.bits[i]; b.t -= dt; b.m.position.y = b.s.position.y = 0.45 + Math.sin(this.time * 3 + i) * 0.05; const got = ok && flat(b.pos, p.pos) < 1.1; if (got) { g.audio.sparkle(b.m.position); if (b.ammo) { const s = g.weapons.slot; s.reserve = Math.min(s.def.reserve, s.reserve + Math.max(1, s.def.mag)); } else this.earn(pick([50, 100, 150, 250])); } if (got || b.t <= 0) { this.root.remove(b.s, b.m); b.s.material.dispose(); b.m.material.dispose(); this.bits.splice(i, 1); } }
  }
  tickDown(dt) {
    const g = this.game, p = g.player, bots = g.ai.allies.filter((b) => !b.remote);
    for (const b of bots) if (!b.alive && b.downT > 0) { b.downT -= dt; b.deathTime = Math.max(b.deathTime, g.time - 2.3); if (b.downT <= 0) { b.downT = 0; g.hud.notify(`${b.name.toUpperCase()} IS OUT`, 'Back next round', 2.2); } else { const m = bots.find((o) => o.alive && flat(o.pos, b.pos) < 1.9 && Math.abs(o.pos.y - b.pos.y) < 1); if (m && this.jobFor(m) === b) { b.upT += dt; if (b.upT > 4) this.lift(b); } else b.upT = Math.max(0, b.upT - dt); } }
    if (this.link.on) for (const b of g.ai.allies) { if (b.remote && b.down && !b.wasDown && !b.away) this.speak('zmate', 2); if (b.remote && b.down && !b.wasDown && !b.away) g.hud.notify(`${b.name.toUpperCase()} IS DOWN`, 'Hold use next to them to help', 2.6, 'bad'); b.wasDown = b.down; }
    if (!p.down) return; p.health = 1; p.prone = true; const m = this.link.on ? g.ai.allies.find((o) => o.remote && o.helping === this.link.me) : bots.find((o) => o.alive && flat(o.pos, p.pos) < 1.9); if (!m) p.downT -= dt; if (p.selfUp > 0) { p.upT += dt; g.hud.setUse('GETTING BACK UP', p.upT / p.selfUp); if (p.upT >= p.selfUp) { p.selfUp = 0; this.getUp(); } return; }
    if (m) { p.upT += dt; g.hud.setUse(`${m.name.toUpperCase()} IS HELPING YOU`, Math.min(1, p.upT / 3.4)); if (!m.remote && p.upT >= 4) this.getUp(m.name); return; } p.upT = 0; g.hud.setUse('BLEEDING OUT', p.downT / BLEED); if (this.link.on) { if (p.downT <= 0) this.leaveBody(); } else if (p.downT <= 0 || !bots.some((o) => o.alive)) this.end();
  }
  // helping someone back up; `mine` when it was you
  lift(b, mine) { if (b.remote) this.link.send('rev', { to: b.peerId }); else { b.downT = 0; const yaw = b.yaw; b.spawn({ x: b.pos.x, z: b.pos.z, yaw }); this.home(b); } if (!mine) return; this.game.audio.power(); this.earn(100); this.game.hud.medal('Teammate Up', 100); this.game.awardXp(50); }
  // bot teammates: help whoever is down, otherwise stay close to you
  jobFor(b) { const p = this.game.player, all = this.game.ai.allies.filter((o) => !o.remote), live = all.filter((o) => o.alive), near = (q) => live.reduce((a, o) => (!a || flat(o.pos, q) < flat(a.pos, q) ? o : a), null); if (p.down && near(p.pos) === b) return p; for (const d of all) if (!d.alive && d.downT > 0 && near(d.pos) === b && !(p.down)) return d; return null; }
  job(b) { if (b.zombie || b.remote) return null; const d = this.jobFor(b); if (d) return { pos: d.pos, urgent: true, use: true, stop: 1.1 }; return { pos: this.game.player.pos, r: 6, hunt: false }; }
  marks(out) {
    const p = this.game.player; for (const b of this.game.ai.allies) if (!b.away && (b.remote ? b.down : !b.alive && b.downT > 0)) out.push({ x: b.pos.x, y: b.pos.y + 1.1, z: b.pos.z, icon: '✚', text: 'DOWN', color: '#ff5a4a', dist: true, ping: true });
    for (const d of this.drops) out.push({ x: d.pos.x, y: 1.9, z: d.pos.z, icon: '★', color: '#8dffb0', text: '', size: 'small' }); if (this.forge.state === 'ready') out.push({ x: this.forge.pos.x, y: 2.4, z: this.forge.pos.z, icon: '⚒', color: '#ffb35a', text: 'READY', size: 'small' }); if (SITE.fair) fair.marks(this, out);
    const left = this.bodies.filter((b) => b.alive); if (this.left <= 0 && left.length && left.length <= 2 && this.round > 1) for (const b of left) if (flat(b.pos, p.pos) > 12) out.push({ x: b.pos.x, y: b.pos.y + 2.1, z: b.pos.z, icon: '▾', color: '#ff7a5a', text: '', size: 'small' });
  }
  // joining late: only the rounds you were there for count for your record and XP
  ownRounds(n) { return this.joined > 2 ? Math.max(0, n - this.joined + 1) : n; }
  finish(n) {
    const g = this.game, d = g.profile.data, team = this.team();
    const own = this.ownRounds(n); this.result = { rounds: n, own, points: this.total || 0, best: Math.max(d.zmBest || 0, own), record: own > (d.zmBest || 0), coins: this.coins, team, online: this.link.on, secret: this.quest.step === 5 }; d.zmBest = this.result.best; g.zmResult = this.result; g.player.alive = true; g.player.down = false; g.endMatch(false, `You survived ${n} round${n === 1 ? '' : 's'}`);
  }
  // points, round, perks, tonic, running power-ups, teammates and the Warden's health
  paint(force) {
    const q = (s) => this.el.querySelector(s), e = this.els ||= { round: q('.zr'), pts: q('.zp b'), fly: q('.zf'), perks: q('.zk'), up: q('.zu'), mates: q('.zo'), tonic: el('zt') }, r = this.round, was = this.was ||= {}, set = (k, v, fn) => { if (was[k] !== v || force) { was[k] = v; fn(v); } };
    set('round', r, () => { e.round.innerHTML = r > 10 ? `<b>${r}</b>` : Array.from({ length: Math.ceil(r / 5) }, (_, i) => { const n = Math.min(5, r - i * 5); return `<span class="tally">${'<s></s>'.repeat(Math.min(4, n))}${n === 5 ? '<em></em>' : ''}</span>`; }).join(''); e.round.classList.remove('new'); void e.round.offsetWidth; e.round.classList.add('new'); });
    set('pts', Math.round(this.points), (v) => { e.pts.textContent = v.toLocaleString(); }); for (const x of this.gains.splice(0)) { if (e.fly.childElementCount > 6) e.fly.firstChild.remove(); const i = document.createElement('i'); i.textContent = (x.n > 0 ? '+' : '−') + Math.abs(x.n); if (x.n < 0) i.className = 'less'; i.style.setProperty('--x', `${rnd(10, 46)}px`); i.style.setProperty('--y', `${rnd(-26, 20)}px`); i.onanimationend = () => i.remove(); e.fly.append(i); }
    set('pk', [...this.perks].join(), () => { e.perks.innerHTML = [...this.perks].map((id) => `<span style="--c:${ZPERKS[id].color}" title="${ZPERKS[id].name}">${sign(ZPERKS[id].glyph)}</span>`).join(''); });
    const run = Object.keys(this.timers).filter((k) => this.timers[k] > 0).map((k) => [POWERUPS[k].glyph, this.timers[k], 30]); if (this.saw > 0) run.push([POWERUPS.saw.glyph, this.saw, 30]); if (this.hidden > 0) run.push([TONICS.walk.glyph, this.hidden, 12]); if (this.steel > 0) run.push([TONICS.steel.glyph, this.steel, 10]); set('up', run.map((x) => x[0] + Math.ceil(x[1])).join(), () => { e.up.innerHTML = run.map(([g, t, f]) => `<span class="${t < 6 ? 'low' : ''}" style="--k:${Math.min(1, t / f) * 360}deg"><b>${sign(g)}</b></span>`).join(''); });
    set('tonic', this.tonic, (id) => { e.tonic.classList.toggle('gone', !id); if (id) { e.tonic.style.setProperty('--c', TONICS[id].color); e.tonic.innerHTML = `<b>${sign(TONICS[id].glyph)}</b><span>${TONICS[id].name}</span>${this.game.isTouchUI() || id === 'again' ? '' : '<kbd>4</kbd>'}`; } });
    const m = this.link.on ? this.game.ai.allies.filter((b) => !b.away) : []; set('mates', m.map((b) => b.name + b.points + (b.out ? 'o' : b.down ? 'd' : '')).join(), () => { e.mates.innerHTML = m.map((b, i) => `<div class="${b.out ? 'out' : b.down ? 'dn' : ''}" style="--c:${COLORS[(i + 1) % COLORS.length]}"><b></b><span></span></div>`).join(''); [...e.mates.children].forEach((d, i) => { d.firstChild.textContent = m[i].name; d.lastChild.textContent = m[i].out ? 'Out' : m[i].down ? 'Down!' : (m[i].points | 0).toLocaleString(); }); });
    const boss = this.bodies.find((b) => b.alive && b.isBoss); if (boss) set('bossn', boss.kind, (k) => { el('zboss-name').textContent = BOSS[k].name; this.bossEl.className = k; }); set('boss', boss ? Math.ceil((boss.hp / boss.maxHp) * 100) : -1, (k) => { this.bossEl.classList.toggle('gone', k < 0); if (k >= 0) this.bossEl.querySelector('i').style.width = k + '%'; }); const hud = el('hud'), dn = !!this.game.player.down; set('dn', dn, () => { this.el.classList.toggle('down', dn); hud.classList.toggle('zdown', dn); }); set('hid', this.hidden > 0, (v) => hud.classList.toggle('zhid', v)); set('warp', this.warp > 0, (v) => hud.classList.toggle('zwarp', v)); set('steel', this.steel > 0, (v) => hud.classList.toggle('zsteel', v));
  }
  clear() {
    const g = this.game; story.put(this); while (this.drops.length) this.cutDrop(0); if (this.forge.slot) { g.weapons.scrap(this.forge.slot); this.forge.slot = null; } this.link.stop(); g.modes.noBotGrenades = false; g.weapons.tune = null; g.player.down = false; g.gear.fragMax = 2; g.gear.reset(); this.el.classList.add('hidden'); this.bossEl.classList.add('gone'); el('zt').classList.add('gone'); el('zt').removeEventListener('pointerdown', this.tap); el('hud').classList.remove('zmode', 'zdown', 'zhid', 'zwarp', 'zsteel'); g.hud.setUse('', -1); this.strike(); g.mapStale = true;
    g.ai.bots = g.ai.bots.filter((b) => !b.zombie); g.ai.enemies = g.ai.enemies.filter((b) => !b.zombie); for (const b of this.bodies) { g.scene.remove(b.mesh); b.rig.dispose(); }
  }
}

// Bots that everybody in an online match sees in the same place. The host's game moves them and writes them into what it sends
// anyway; for everyone else they are remote soldiers called `bot:1`, `bot:2`… When the host leaves, the next host's game takes the
// same bots over where they stand.
// host presence: bl = who they are, bt = where they are and what they do.
import { GUNS } from './weapondata.js';
import { isZm, isMs } from './mapinfo.js';

const R = (v, k) => Math.round((v || 0) * k), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// ways to hurt somebody that are not the gun in your hands
export const HOW = { veh: 'Vehicle gun', ram: 'Run over', frag: 'Frag', blast: 'Vehicle blast', barrel: 'Barrel', mortar: 'Mortar', knife: 'Knife', wreck: 'Wreck', claw: 'Claws' };
const CODE = Object.fromEntries(Object.entries(HOW).map(([k, v]) => [v, k])), gunId = (name) => Object.keys(GUNS).find((k) => GUNS[k].name === name) || '';
export const howCode = (name) => CODE[name] || gunId(name), howName = (w) => HOW[w] || (GUNS[w] ? GUNS[w].name : 'Rifle');

export class BotLink {
  constructor(net) { this.net = net; this.game = net.game; this.list = new Map(); this.on = this.led = false; this.cfg = {}; }
  get lead() { return this.on && this.net.isHost; }

  // before a match begins
  start(cfg) {
    this.stop(); this.cfg = cfg; this.on = !isZm(cfg.gm) && ((cfg.bots | 0) > 0 || (cfg.fill | 0) > 0 || isMs(cfg.gm)); this.n = 0; this.levelT = 1; this.over = this.age = 0; this.who = this.raw = this.gone = ''; this.odd = false;
    this.led = this.lead; if (this.led) this.level(true);
  }
  stop() { for (const b of this.list.values()) this.game.ai.removeRemote(b); this.list.clear(); this.on = this.led = false; }

  // ---------------- who is there (host)
  want() {
    const c = this.cfg, M = this.game.modes.def.obj; if (M && M.squads) return M.squads(this); if (c.bots > 0) return [0, c.bots];
    const n = [0, 0]; for (const p of this.net.roster()) if (p.isMe || p.presence.im || this.age < 30) n[this.net.sideOf(p) ? 1 : 0]++; return n.map((k) => Math.max(0, c.fill - k));
  }
  level(first) {
    const want = this.want(); let extra = false;
    for (const side of [0, 1]) {
      const l = [...this.list.values()].filter((b) => b.side === side);
      for (let i = l.length; i < want[side]; i++) this.add(side);
      if (l.length > want[side]) { extra = true; const b = l.find((q) => !q.alive) || (this.over > 6 ? l[l.length - 1] : null); if (b) { this.game.ai.removeRemote(b); this.list.delete(b.netId); this.over = 0; } }
    }
    if (!first) this.over = extra ? this.over + 1 : 0;
  }
  add(side) {
    const ai = this.game.ai, o = this.game.modes.obj, used = new Set([...this.list.values()].map((b) => b.name)), b = ai.addLocal(ai.freeName(side, used), side === this.net.mySide() ? 'blue' : 'red', this.cfg.bd);
    b.side = side; b.netId = 'bot:' + ++this.n; this.list.set(b.netId, b); ai.respawnBot(b, true); if (o && o.welcome) o.welcome(b);
  }

  // ---------------- each frame
  frame(dt) {
    if (!this.on) return; const lead = this.lead; this.age += dt; // for the first half minute people still loading have their place kept
    if (lead !== this.led) { this.led = lead; if (lead) this.adopt(); else { for (const b of this.list.values()) this.game.ai.removeRemote(b); this.list.clear(); this.who = this.raw = ''; this.net.setPresence({ bl: '', bt: '' }); this.sync(); } }
    if (lead && (this.levelT -= dt) <= 0) { this.levelT = 1; this.level(); }
  }
  // the last host is gone: their bots are ours now
  adopt() { for (const [id, b] of this.list) { this.n = Math.max(this.n, +id.slice(4) || 0); this.game.ai.takeOver(b, this.cfg.bd); } }

  // ---------------- what the host sends, and what everyone else makes of it
  fields() {
    if (!this.led) return null; const l = [...this.list.values()], out = { bl: l.map((b) => [b.netId.slice(4), b.name, b.side, b.weapon.gunId, b.kind || ''].join('~')).join('|') };
    this.odd = !this.odd; if (l.length > 6 && this.odd) return out; // many bots go out every other time
    out.bt = l.map((b) => [b.netId.slice(4), R(b.pos.x, 10), R(b.pos.y, 10), R(b.pos.z, 10), R(wrap(b.yaw), 50), R(b.aimPitch, 50), (b.alive ? 1 : 0) + (b.climbing ? 3 : b.prone ? 2 : b.crouching ? 1 : 0) * 2, b.sc || 0, b.kills || 0, b.deaths || 0, b.ride ? `${b.ride.v.id}.${b.ride.seat}` : ''].join()).join('|'); return out;
  }
  sync() {
    if (!this.on || this.led) return; const h = this.net.host(); if (!h || h.isMe || !h.presence.im) return; const ai = this.game.ai, { bl, bt } = h.presence, my = this.net.mySide();
    if (typeof bl === 'string' && bl !== this.who) {
      this.who = bl; const seen = new Set(); this.raw = '';
      for (const s of bl ? bl.split('|') : []) {
        const [n, name, side, gun, kind] = s.split('~'), id = 'bot:' + (n | 0), team = (side | 0) === my ? 'blue' : 'red'; seen.add(id); let b = this.list.get(id);
        const live = this.game.modes.obj; if (b && live && live.flip) b.side = side | 0; else if (b && (b.team !== team || (b.kind || '') !== (kind || ''))) { ai.removeRemote(b); this.list.delete(id); b = null; }
        if (!b) { b = ai.addRemote(id, String(name).slice(0, 14), team, GUNS[gun] ? gun : 'm4'); b.netId = id; b.side = side | 0; b.kind = kind || ''; this.list.set(id, b); const o = this.game.modes.obj; if (o && o.welcome) o.welcome(b); }
      }
      for (const [id, b] of this.list) if (!seen.has(id)) { ai.removeRemote(b); this.list.delete(id); }
    }
    if (typeof bt === 'string' && bt !== this.raw) {
      this.raw = bt;
      for (const s of bt.split('|')) {
        const q = s.split(','), [n, x, y, z, yw, p, f, sc, k, d] = q.map(Number), b = this.list.get('bot:' + n); if (!b || ![x, y, z, yw, p, f].every(Number.isFinite)) continue;
        b.netUpdate({ x: x / 10, y: y / 10, z: z / 10, yw: yw / 50, p: p / 50, a: f & 1, c: f >> 1, sc: sc | 0, k: k | 0, d: d | 0, vh: q[10] || '' });
      }
    }
  }
  kills(side) { let n = 0, top = 0; for (const b of this.list.values()) if (b.side === side) { const k = b.remote ? (b.net && b.net.k) | 0 : b.kills || 0; n += k; top = Math.max(top, k); } return [n, top]; }

  // ---------------- hits and kills (host)
  // somebody else's game says they hit one of ours
  hit(d) {
    const g = this.game, b = this.list.get(d.to), from = this.net.who(d.f); if (!b || b.remote || !b.alive || !from || from.team === b.team) return;
    if (!b.hurt(Math.max(0, Math.min(400, +d.dmg || 0)), !!d.hs, from.pos, from)) return; const name = howName(HOW[d.w] ? d.w : from.netGun || d.w), hs = !!d.hs;
    b.deaths = (b.deaths || 0) + 1; this.tell(d.f, from.name, b, d.w, hs); g.modes.onBotDeath(b, from); g.killcam.mark(from, b, name, hs); g.hud.feed(from.name, b.name, name, hs, from.team === 'blue' ? 'ally' : 'enemy');
  }
  tell(id, name, b, w, hs) { try { this.net.room.emit('kill', { k: id, v: b.netId, kn: name, vn: b.name, w: w || '', hs: !!hs, f: this.net.myId }); } catch (e) { /* the next position says it too */ } }
  // you or another bot took one down, here on the host
  mine(b, info) { this.net.myK++; this.tell(this.net.myId, this.net.name, b, info.gunId || howCode(info.weapon), info.headshot); }
  bots(killer, victim, how) { if (this.led && victim.netId && !victim.remote) this.tell(killer.netId || killer.peerId || '', killer.name, victim, how ? howCode(how) : killer.weapon.gunId, false); }
}

// Zombies with friends. One player's game runs the horde and the building; everybody else sees a copy of it and asks for things.
// All lasting state sits in presence, so anyone can join late, and anyone can take over when the one in charge leaves.
import { SITE } from './maps_zombies.js';
import { BOARDS } from './zm_data.js';
import { V } from './zm_stage.js';
import { boon } from './zm_story.js';

const STALE = 3.6, STATES = ['idle', 'roll', 'ready', 'raven', 'close'], r1 = (v) => Math.round(v * 10) / 10, step = (t) => (t > 0 ? Math.ceil(t / 5) * 5 : 0);
export class Link {
  constructor(z) {
    this.z = z; this.net = z.game.net; this.on = !!z.game.online; Object.assign(this, { out: [], hits: new Map(), wait: 0, epoch: 0, seq: 0, quiet: 0, tick: '', top: null, sent: '', seenWorld: '', heard: false }); if (!this.on) { z.lead = true; return; }
    z.lead = false; this.peers(); z.lead = this.net.isHost && !this.top; if (z.lead) this.epoch = 1; this.stamp = performance.now(); if (!this.net.zmOn) { this.net.zmOn = true; } this.net.setPresence({ zi: 1, za: this.epoch, dn: 0, pt: 0, zs: '', zw: '', hv: '', gh: 0 });
  }
  get me() { return this.on ? this.net.myId || 'me' : 'me'; }
  peer(id) { return !id || id === this.me ? null : this.net.remotes.get(id) || { peerId: id, gone: true }; }

  // ------------------------------------------------------------ sending
  send(k, d = {}) { if (this.on) this.out.push({ k, ...d }); }
  hit(b, amount, headshot, blast) { const n = this.z.bodies.indexOf(b), h = this.hits.get(n); if (h && h.g === b.gen) { h.d += amount; if (headshot) h.h = 1; if (blast) h.b = 1; } else this.hits.set(n, { k: 'hit', n, g: b.gen, d: amount, h: headshot ? 1 : 0, b: blast ? 1 : 0, u: this.z.gust ? 1 : 0 }); }
  frame(dt) {
    if (!this.on) return; const z = this.z; if ((this.wait -= dt) <= 0 && (this.out.length || this.hits.size)) { this.wait = 0.08; const e = [...this.hits.values()].map((h) => ({ ...h, d: Math.round(h.d) })).concat(this.out); this.hits.clear(); this.out = []; try { this.net.room.emit('zm', { f: this.net.myId, e }); } catch (err) { /* the room has closed */ } }
    // nobody is running things: whoever is next in line does
    if (!z.lead && !z.over) { const ids = this.net.peers.filter((p) => p.presence && p.presence.zi && !(this.top && p.peer === this.top.id)).map((p) => p.peer).sort(), wait = (this.heard ? STALE : 7) + ids.indexOf(this.net.myId) * 1.3; if ((performance.now() - this.stamp) / 1000 > wait) this.lead(); }
  }
  // merged into the message every player sends twelve times a second
  fields() {
    const z = this.z, p = z.game.player, o = { dn: z.out ? 2 : p.down ? (p.selfUp > 0 ? 3 : 1) : 0, pt: Math.round(z.points), te: Math.round(z.total || 0), gh: z.hidden > 0 ? 1 : 0, hv: z.helping || '', k: z.game.stats.kills, d: z.game.stats.deaths };
    if (z.lead) { o.za = this.epoch; o.zt = this.seq = (this.seq + 1) % 1000; o.zs = z.bodies.map((b) => b.pack()).join(''); const w = this.world(); if (w !== this.sent) o.zw = this.sent = w; } return o;
  }
  world() {
    const z = this.z, b = z.box, q = z.quest, T = z.timers; return JSON.stringify({ r: z.round, l: z.left, bu: z.burners ? 1 : 0, p: z.breakT > 0 ? 1 : 0, pw: z.power ? 1 : 0, d: z.doors.map((d) => (d.shut ? 0 : 1)).join(''), o: z.windows.map((w) => w.boards).join(''), x: [STATES.indexOf(b.state), b.spot, b.gun || '', b.user || '', b.uses], t: z.trap.on > 0 ? 1 : z.trap.cool > 0 ? 2 : 0, m: [step(T.touch), step(T.double), step(T.sale)], g: z.drops.map((d) => [d.n, d.id, r1(d.pos.x), r1(d.pos.z)]), q: [q.step, q.mask, ...q.urn.map((u) => Math.round(u * 100))], v: z.over ? 1 : 0, bs: z.bossDue || 0 });
  }

  // ------------------------------------------------------------ receiving
  peers(list = this.net.peers) {
    if (!this.on) return; const z = this.z; let top = null, n = 0;
    for (const p of list) { const q = p.presence; if (!q || !q.n) continue; if (p.isMe) { n++; continue; } if (q.zi) n++; const b = this.net.remotes.get(p.peer); if (b) { b.away = !q.zi; b.down = q.dn === 1 || q.dn === 3; b.safe = q.dn === 3; b.out = q.dn === 2; b.hidden = !!q.gh; b.points = q.pt | 0; b.earned = q.te | 0; b.helping = q.hv || ''; } if (q.zi && q.za > 0 && (!top || q.za > top.za || (q.za === top.za && p.peer < top.id))) top = { id: p.peer, za: q.za, q }; }
    z.crowd = Math.max(1, n); z._people = null; if (!top) { this.top = null; return; }
    if (z.lead) { if (top.za > this.epoch || (top.za === this.epoch && top.id < this.net.myId)) this.follow(); else return; }
    const now = `${top.id}:${top.za}:${top.q.zt}`; if (this.top && this.top.id === top.id && now === this.tick) return; this.top = top; if (now === this.tick || !z.bodies.length) return; const first = !this.heard; this.tick = now; this.stamp = performance.now(); this.heard = true;
    if (top.q.zw && top.q.zw !== this.seenWorld) { this.seenWorld = top.q.zw; try { this.apply(JSON.parse(top.q.zw), first); } catch (e) { console.warn('zombies state', e); } }
    if (typeof top.q.zs === 'string') { let i = 0; for (const b of z.bodies) i = b.unpack(top.q.zs, i, first); }
  }
  apply(w, first) {
    const z = this.z, g = z.game, b = z.box; this.last = w; z.left = w.l; z.burners = !!w.bu; z.bossDue = w.bs; if (w.r !== z.round) z.enterRound(w.r, first); else if (w.p && !this.paused && z.round) z.calm(); this.paused = !!w.p;
    if (w.pw && !z.power) z.powerUp(first); [...w.d].forEach((c, i) => { if (c === '1') z.openDoor(z.doors[i]); }); [...w.o].forEach((c, i) => { const q = z.windows[i], n = +c; if (!q || q.boards === n || q.held > 0) return; if (n < q.boards && !first) z.splinter(q); q.boards = n; q.moving = true; });
    const [st, spot, gun, user, uses] = w.x, state = STATES[st] || 'idle'; if (spot !== b.spot && SITE.boxes[spot]) z.moveBox(spot); b.gun = gun; b.user = user; b.uses = uses; if (!(b.state === 'close' && state === 'ready')) z.boxTo(state);
    if (w.t === 1 && z.trap.on <= 0) z.trap.on = 25; if (w.t !== 1 && z.trap.on > 0 && z.trap.on < 23) z.trap.on = 0; if (w.t === 2 && z.trap.cool <= 0) z.trap.cool = 45; if (!w.t) z.trap.cool = 0;
    ['touch', 'double', 'sale'].forEach((k, i) => { const own = boon(z.game, 'long', 0); if (!w.m[i]) { if (z.timers[k] > own + 1) z.timers[k] = own; } else if (Math.abs(z.timers[k] - w.m[i]) > 6 + own) z.timers[k] = w.m[i]; });
    for (let i = z.drops.length - 1; i >= 0; i--) if (!w.g.some((d) => d[0] === z.drops[i].n)) z.cutDrop(i); for (const d of w.g) if (!z.drops.some((o) => o.n === d[0]) && !z.grabbed.has(d[0])) z.putDrop(...d);
    if (w.q[0] >= z.quest.step) z.questTo(w.q[0], w.q[1], w.q.slice(2).map((u) => u / 100), first); if (w.v) z.end();
  }
  recv(d) {
    if (!this.on || !d || d.f === this.net.myId || !Array.isArray(d.e)) return; const z = this.z, from = this.net.remotes.get(d.f) || { peerId: d.f, name: 'A teammate', pos: V(), gone: true };
    for (const e of d.e) { if (!e || (e.to && e.to !== this.net.myId)) continue; if (HEAR.includes(e.k) && !(e.k === 'vort' && !e.by)) z.hear(e.k, e, from); else if (z.lead) z.asked(e.k, e, from); }
  }

  // ------------------------------------------------------------ taking over and giving way
  lead() { const z = this.z, w = this.last; this.epoch = ((this.top && this.top.za) || 0) + 1; z.lead = true; for (const b of z.bodies) b.adopt(); if (w) { z.left = w.l; z.breakT = w.p ? 5 : 0; } else z.breakT = 4; z.flowT = 0; if (z.bossDue > 0 || (z.quest.step === 4 && !z.bodies.some((b) => b.alive && b.kind === 'boss'))) { z.bossSoon = 3; z.ritual = z.quest.step === 4 && !z.bodies.some((b) => b.alive && b.kind === 'boss'); } // the Warden still has to come
    z.windows.forEach((q) => { q.queue.length = 0; if (q.climber && !q.climber.alive) q.climber = null; }); if (z.box.state === 'roll' || z.box.state === 'ready') z.box.t = Math.min(z.box.t, 3); z.nextN = 1000 * this.epoch; if (w) z.game.hud.notify('YOU ARE THE HOST NOW', 'The game goes on', 2.2); }
  follow() { const z = this.z; z.lead = false; this.epoch = 0; this.heard = false; this.tick = ''; this.seenWorld = ''; for (const b of z.bodies) { b.leave(); b.to.copy(b.pos); b.toYaw = b.yaw; } for (const w of z.windows) { w.queue.length = 0; w.climber = null; } this.net.setPresence({ za: 0, zs: '', zw: '' }); this.sent = ''; }
  stop() { if (this.on && this.net.room) this.net.setPresence({ zi: 0, za: 0, zs: '', zw: '', dn: 0, hv: '', gh: 0 }); this.on = false; }
}
const HEAR = ['claw', 'cr', 'rev', 'pow', 'slam', 'wind', 'back', 'soul', 'won', 'bossd', 'crack', 'crash', 'brew', 'roar', 'ball', 'vort', 'rift', 'say', 'tune', 'neigh', 'wick', 'poof'];
export { BOARDS };

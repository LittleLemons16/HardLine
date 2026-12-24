// "Find match": a game with other people who are looking for one, without a code.
// Everyone who searches, and the host of every open match, stands in one shared room and says what they have:
//   { q: what they want to play, r: room code, c: people in it, l: already playing, u: account }
// Whoever finds nothing opens a room and waits there. Two people who both wait see each other, and the rule for which room is
// better is the same for everybody, so one moves and the other stays. Bots fill the empty places, so nobody waits long.
import { MAP_ORDER } from './maps.js';
import { ZMAPS, isMs } from './mapinfo.js';
import { MISSION_ORDER } from './missioninfo.js';

const VERSION = 1, ALONE = 20, SOON = 15, LOOK = 2.5, pick = (l) => l[(Math.random() * l.length) | 0];
export const KINDS = {
  vs: { name: 'Versus', desc: 'Two teams, a different mode every match', max: 10, fill: 5 },
  zm: { name: 'Zombies', desc: 'Survive together', max: 4, fill: 0 },
  ms: { name: 'Missions', desc: 'A mission for up to four', max: 4, fill: 4 }
};
const MODES_VS = ['tdm', 'tdm', 'line', 'zones', 'infect', 'ctf', 'hardpoint', 'kc'];
// the better of two open rooms: people in it or already playing first, then the fuller one, then the lower code
const better = (a, b) => (b.c > 1 || b.l ? 1 : 0) - (a.c > 1 || a.l ? 1 : 0) || b.c - a.c || (a.r < b.r ? -1 : 1);

export class Matchmaker {
  constructor(game) { this.game = game; this.hall = null; this.kind = ''; this.state = ''; this.t = 0; this.bad = new Set(); this.onChange = null; setInterval(() => this.tick(), 1000); }
  get net() { return this.game.net; }
  // in a match (or its lobby) that strangers can come into
  get open() { const h = this.net.host(); return !!(this.net.room && h && h.presence.pub); }
  get searching() { return this.state === 'look' || this.state === 'try'; }
  // the line to show in the lobby
  get text() {
    if (this.state === 'look') return 'Looking for players…'; if (this.state === 'try') return 'Joining a match…'; if (!this.open) return '';
    const h = this.net.host(), n = this.net.roster().length, cd = h.presence.cd; if (h.presence.live) return 'A match is running. Joining…';
    return cd > 0 ? (n > 1 ? `${n} players here. Starts in ${cd} s` : `Looking for players… Starts with bots in ${cd} s`) : n > 1 ? `${n} players here` : 'Nobody else here right now';
  }

  async find(kind) {
    if (this.searching || !KINDS[kind]) return; const net = this.net, g = this.game; this.kind = kind; this.state = 'look'; this.t = 0; this.bad.clear(); this.tell(); await net.connect(); if (this.state !== 'look') return;
    // a room with friends in it stays together and is opened to others
    if (net.room && net.isHost && net.roster().length > 1) { this.state = ''; this.publish(false); } else if (net.room) net.leave(true);
    this.enter(); g.audio.uiClick(); this.tell();
  }
  // out of the search and out of the room
  stop() { const was = this.open; this.state = ''; this.exit(); if (was || this.net.mine?.pub) this.net.leave(); this.tell(); }
  tell() { if (this.onChange) this.onChange(); }

  // ---------------- the shared room
  enter() {
    if (this.hall) return; this.hall = this.net.openRoom('mm' + VERSION); this.hall.onPeers(() => {}); this.say = ''; this.shout({ q: this.kind, r: '', c: 0, l: 0, u: (this.game.account && this.game.account.uid) || '' });
  }
  exit() { if (this.hall) { try { this.hall.leave(); } catch (e) { /* gone already */ } } this.hall = null; }
  shout(p) { const s = JSON.stringify(p); if (s === this.say) return; this.say = s; this.hall.presence(p); }
  ads() {
    const m = this.game.mutes, l = []; for (const p of this.hall.peers()) { const a = p.presence; if (p.isMe || !a || a.q !== this.kind || typeof a.r !== 'string' || !/^[a-z]{5,8}$/.test(a.r) || this.bad.has(a.r) || m.has(a.u) || !((a.c | 0) >= 1 && a.c < KINDS[this.kind].max)) continue; l.push(a); }
    return l.sort(better);
  }

  // ---------------- once a second
  tick() {
    const net = this.net; if (!this.state && !this.open) { if (this.hall) this.exit(); return; } this.t++;
    if (this.state === 'look') { if (this.t < LOOK || !this.hall) return; const a = this.ads()[0]; if (a) this.go(a.r); else this.host(); return; }
    if (this.state === 'try') {
      if (net.room && net.host()) { const others = net.roster().filter((p) => !p.isMe).length; if (others >= KINDS[this.kind].max) this.reject(); else { this.state = ''; this.exit(); this.tell(); } } else if (this.t > 7) this.reject(); return;
    }
    if (!this.open) return; if (!net.isHost) { this.exit(); this.cd = 0; if (this.game.state === 'menu') this.tell(); return; } // only the host keeps the door
    if (!this.kind) this.kind = this.kindOf(net.mine.gm); this.enter(); const all = net.roster(), n = all.length, live = net.inMatch;
    this.shout({ q: this.kind, r: n < KINDS[this.kind].max ? net.code : '', c: n, l: live ? 1 : 0, u: (this.game.account && this.game.account.uid) || '' });
    if (live) { this.cd = 0; this.played = true; return; }
    if (n === 1 && !this.played) { const a = this.ads().find((q) => better(q, { r: net.code, c: 1, l: 0 }) < 0); if (a) { this.go(a.r); return; } }
    this.countdown(all, n);
  }
  kindOf(gm) { return Object.values(ZMAPS).includes(gm) ? 'zm' : isMs(gm) ? 'ms' : 'vs'; }
  go(code) { this.state = 'try'; this.t = 0; this.target = code; this.net.join(code, this.game.ui.playerName(), false); this.tell(); }
  reject() { this.bad.add(this.target); this.net.leave(true); this.state = 'look'; this.t = 0; this.enter(); this.tell(); }

  // ---------------- a room of our own
  async host() {
    this.state = ''; const a = 'abcdefghjkmnpqrstuvwxyz', code = Array.from({ length: 6 }, () => pick(a)).join(''); await this.net.join(code, this.game.ui.playerName(), true); this.publish(true); this.tell();
  }
  publish(fresh) {
    const net = this.net, k = KINDS[this.kind]; this.played = false; this.cd = 0; this.last = 0;
    if (fresh || this.kindOf(net.mine.gm) !== this.kind) this.deal(true); net.setPresence({ pub: 1, fill: k.fill, bots: 0, bd: this.kind === 'ms' ? 'regular' : 'mixed', cd: 0 }); net.onPeers(net.room.peers());
  }
  // what is played next
  deal(map) { const net = this.net; net.setPresence({ limit: 30, tod: 'map', wx: 'map', ...(this.kind === 'zm' ? { gm: pick(Object.values(ZMAPS)) } : this.kind === 'ms' ? { gm: pick(MISSION_ORDER) } : { gm: pick(MODES_VS.filter((m) => m !== (net.mine.gm || 'tdm'))).replace('tdm', ''), ...(map && { map: pick(MAP_ORDER.filter((m) => m !== 'heronmere')) }) }) }); }
  countdown(all, n) {
    const net = this.net, g = this.game; if (net.vote.active || g.state === 'loading') { this.cd = 0; return; }
    if (this.played) { this.played = false; this.again = true; if (this.kind === 'vs') this.deal(false); } // a new mode after every match
    if (n < 2 && this.again && g.state !== 'menu') { this.cd = 0; if (net.mine.cd) net.setPresence({ cd: 0 }); return; } // nobody left, and still on the results: no new match by itself
    if (!this.cd) { this.cd = n > 1 ? SOON : ALONE; this.last = n; } else if (n > 1 && this.last < 2) { this.cd = Math.max(this.cd, 8); this.last = n; } else this.cd--;
    if (n >= KINDS[this.kind].max || all.every((p) => p.presence.rdy)) this.cd = Math.min(this.cd, 3);
    if (this.cd <= 0) { this.cd = 0; this.again = false; net.setPresence({ cd: 0 }); net.hostStart(); return; } net.setPresence({ cd: this.cd }); this.tell();
  }
}

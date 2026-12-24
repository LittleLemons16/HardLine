// After an online match everyone in the room picks the next map. The host's game offers the maps, counts the votes and sets the winner.
// host presence: vm = "id|mapA,mapB,…"; everyone's presence: vt = "id|map".
import { MAPS, MAP_ORDER } from './maps.js';
import { ZMAPS, isZm, isMs, zmMap } from './mapinfo.js';
import { MISSIONS, MISSION_ORDER, msOfMap } from './missioninfo.js';

const TIME = 20, shuffle = (l) => { for (let i = l.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [l[i], l[j]] = [l[j], l[i]]; } return l; };

export class MapVote {
  constructor(net) { this.net = net; this.id = ''; this.maps = []; this.ends = 0; this.winner = ''; setInterval(() => this.check(), 250); }
  get zm() { const h = this.net.host(); return !!(h && isZm(h.presence.gm)); }
  get ms() { return this.net.onMission; }
  get left() { return Math.max(0, Math.ceil((this.ends - performance.now()) / 1000)); }
  get active() { return !!this.id; }
  get mine() { const m = this.net.me(), [i, v] = String((m && m.presence.vt) || '').split('|'); return i === this.id ? v : ''; }

  // host only, right after a match
  open(last) {
    const n = this.net; if (!n.room || !n.isHost) return; const zm = isZm(n.mine.gm);
    const maps = zm ? Object.keys(ZMAPS) : isMs(n.mine.gm) ? MISSION_ORDER.map((id) => MISSIONS[id].map) : [...shuffle(MAP_ORDER.filter((m) => m !== last)).slice(0, 3), last];
    n.setPresence({ vm: Math.random().toString(36).slice(2, 7) + '|' + maps.join(',') }); this.sync();
  }
  set(h) { return (isZm(h.presence.gm) ? zmMap(h.presence.gm) : isMs(h.presence.gm) ? MISSIONS[h.presence.gm].map : h.presence.map) || ''; }
  sync() {
    const n = this.net, h = n.room && n.host(), raw = h ? String(h.presence.vm || '') : '', [id, list] = raw.split('|');
    if (id && !h.presence.live) { if (id !== this.id) { this.id = id; this.maps = (list || '').split(',').filter((m) => MAP_ORDER.includes(m) || ZMAPS[m] || (MAPS[m] && MAPS[m].own)).slice(0, 4); this.ends = performance.now() + TIME * 1000; this.winner = ''; this.full = 0; } return; }
    if (this.id) { this.id = ''; this.winner = h && !h.presence.live ? this.set(h) : ''; }
    if (!h || h.presence.live || this.winner !== this.set(h)) this.winner = ''; // also when the host picks something else afterwards
  }
  pick(map) { if (this.active && this.maps.includes(map)) this.net.setPresence({ vt: this.id + '|' + map }); }
  votes(map) { return this.net.roster().filter((p) => p.presence.vt === this.id + '|' + map).map((p) => String(p.presence.n)); }
  // the host closes the vote when the time is up or everybody has chosen
  check() {
    const n = this.net; if (!this.active || !n.room) { if (this.active) this.sync(); return; } if (this.shown !== this.left) { this.shown = this.left; if (n.onVote) n.onVote(); }
    if (!n.isHost) return; const all = n.roster().length, cast = this.maps.reduce((s, m) => s + this.votes(m).length, 0);
    if (cast >= all) { this.full ||= performance.now(); if (performance.now() - this.full > 1500) this.finish(); } else this.full = 0; if (this.active && this.left <= 0) this.finish();
  }
  finish(early) {
    const n = this.net; if (!this.active || !n.isHost) return; const c = this.maps.map((m) => this.votes(m).length), top = Math.max(0, ...c);
    if (!this.maps.length || (early && !top)) { n.setPresence({ vm: '' }); this.sync(); return; } // nobody chose: play what the lobby shows
    const best = this.maps.filter((m, i) => c[i] === top), map = best[(Math.random() * best.length) | 0];
    n.setPresence({ vm: '', ...(isZm(n.mine.gm) ? { gm: ZMAPS[map] } : isMs(n.mine.gm) ? { gm: msOfMap(map) || n.mine.gm } : { map }) }); n.onPeers(n.room.peers());
  }
}

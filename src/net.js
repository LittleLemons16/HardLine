// Online play. Transport is the artifact `room` capability when the page runs
// inside the artifact host (friends who have the page open), otherwise a
// same-device BroadcastChannel room (two tabs). All state travels as presence.
import { lookOfMine } from './looks.js';
import { MapVote } from './mapvote.js';
import { isZm, isMs } from './mapinfo.js';
import { WILD, wildFor } from './wildcards.js';
import { tagged } from './clan.js';
import { packed, unpack, isCustom } from './custommap.js';
import { QUICK } from './quickchat.js';
import { BotLink, HOW, howName } from './bots_net.js';

const SEND_HZ = 12, QUIET = 5; // seconds without a sign of life before someone else takes the match over
const above = (a, b) => (a.presence.ht | 0) - (b.presence.ht | 0) || (a.peer < b.peer ? 1 : -1); // of two hosts, the later one stays
const TOPICS = ['start', 'hit', 'kill'];

class LocalRoom {
  constructor(name) {
    this.name = name;
    this.id = 'l' + Math.random().toString(36).slice(2, 8);
    this.mine = {};
    this.seen = new Map();
    this.handlers = new Map();
    this.peerFns = [];
    this.ch = new BroadcastChannel('hardline-' + name);
    this.ch.onmessage = (e) => this.recv(e.data);
    this.post({ t: 'hello' });
    this.timer = setInterval(() => { this.post({ t: 'p', d: this.mine }); this.prune(); }, 1000);
  }
  post(m) { m.id = this.id; try { this.ch.postMessage(m); } catch (e) { /* closed */ } }
  recv(m) {
    if (!m || m.id === this.id) return;
    if (m.t === 'hello') this.post({ t: 'p', d: this.mine });
    else if (m.t === 'p') { this.seen.set(m.id, { d: m.d, at: performance.now() }); this.notify(); }
    else if (m.t === 'bye') { this.seen.delete(m.id); this.notify(); }
    else if (m.t === 'e') { const fs = this.handlers.get(m.topic); if (fs) for (const f of fs) f(m.data, m.id); }
  }
  prune() {
    const now = performance.now();
    let ch = false;
    for (const [k, v] of this.seen) if (now - v.at > 4000) { this.seen.delete(k); ch = true; }
    if (ch) this.notify();
  }
  peers() {
    const list = [{ peer: this.id, isMe: true, presence: this.mine }];
    for (const [k, v] of this.seen) list.push({ peer: k, isMe: false, presence: v.d });
    return list;
  }
  notify() { const l = this.peers(); for (const f of this.peerFns) f(l); }
  presence(p) { Object.assign(this.mine, p); this.post({ t: 'p', d: this.mine }); this.notify(); }
  emit(topic, data) { this.post({ t: 'e', topic, data }); }
  on(topic, fn) { if (!this.handlers.has(topic)) this.handlers.set(topic, []); this.handlers.get(topic).push(fn); }
  onPeers(fn) { this.peerFns.push(fn); }
  leave() { this.post({ t: 'bye' }); clearInterval(this.timer); this.ch.close(); }
}

const r1 = (v) => Math.round(v * 10) / 10;

export class Net {
  constructor(game) {
    this.game = game;
    this.root = null;
    this.room = null;
    this.mode = 'none'; // 'artifact' | 'local'
    this.code = '';
    this.name = '';
    this.myId = '';
    this.peers = [];
    this.inMatch = false;
    this.isHost = false;
    this.sendT = 0;
    this.shots = 0;
    this.myK = 0; this.myD = 0;
    this.pendingHits = new Map();
    this.hitT = 0;
    this.remotes = new Map();
    this.lastAttacker = null;
    this.onChange = null;
    this.vote = new MapVote(this); this.onVote = null;
    this.bots = new BotLink(this);
    this.status = '';
  }

  get active() { return !!this.room; }
  get online() { return this.inMatch && !!this.room; }

  // one connection attempt at a time; a failed attempt on the shared page can be retried later
  connect() {
    if (this.root || (this.mode !== 'none' && !this.retry)) return Promise.resolve(this.mode);
    if (!this.connecting) this.connecting = this.doConnect().finally(() => { this.connecting = null; });
    return this.connecting;
  }

  async doConnect() {
    this.status = 'Connecting…';
    let root = null;
    let kind = 'artifact';
    this.retry = false;
    try {
      if (window.claude && window.claude.use) {
        // the account system may already hold the room connection
        const acc = this.game.account;
        root = (acc && acc.lobby) || await Promise.race([window.claude.use('room'), new Promise((r) => setTimeout(() => r(null), 10000))]);
        if (!root) this.retry = true;
      } else {
        // first sign-in can be slow on a weak connection, so give it a long time and retry later if it fails
        const be = await Promise.race([import('./firebase.js').then((m) => m.backend()), new Promise((r) => setTimeout(() => r(null), 25000))]);
        if (be) { root = be.room; kind = 'firebase'; } else this.retry = true;
      }
    } catch (e) { root = null; }
    if (root) { this.root = root; this.mode = kind; } else this.mode = 'local';
    this.status = this.mode === 'local' ? 'Same-device mode' : 'Online';
    return this.mode;
  }

  static makeCode() {
    const a = 'abcdefghjkmnpqrstuvwxyz';
    let s = '';
    for (let i = 0; i < 4; i++) s += a[(Math.random() * a.length) | 0];
    return s;
  }

  openRoom(name) { const rn = 'hl-' + name; return this.mode === 'local' ? new LocalRoom(rn) : this.root.join(rn); }
  async join(code, name, host) {
    await this.connect();
    this.leave(true);
    this.code = code.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12);
    this.name = (name || 'Player').slice(0, 14);
    this.room = this.openRoom(this.code); this.placed = !!host;
    this.myId = this.mode === 'artifact' ? '' : this.room.id;
    this.isHost = !!host;
    this.lobbyOpen = true; // follow the host into a match that is already running
    this.myK = 0; this.myD = 0;
    this.room.onPeers((l) => this.onPeers(l));
    this.room.on('start', (d, from) => this.onStart(d));
    this.room.on('hit', (d) => this.onHit(d));
    this.room.on('kill', (d) => this.onKill(d));
    if (this.room.onLink) this.room.onLink((ok) => { if (this.inMatch) this.game.hud.notify(ok ? 'BACK ONLINE' : 'CONNECTION LOST', ok ? '' : 'Trying to reconnect', ok ? 1.6 : 4, ok ? 'streak' : 'bad'); });
    this.chat = [];
    try { this.room.on('zm', (d) => { const z = this.game.modes.obj; if (this.inMatch && z && z.link) z.link.recv(d); }); } catch (e) { /* optional */ }
    try { this.room.on('fx', (d) => this.onFx(d)); } catch (e) { /* optional */ }
    try { this.room.on('chat', (d, from) => this.onChat(d, from)); } catch (e) { this.chatOff = true; } // chat is optional
    const s = this.game.settings;
    this.mine = { n: this.name, t: 0, host: host ? 1 : 0, live: 0, a: 0, rdy: 0, ct: this.game.clan.tag, u: (this.game.account && this.game.account.uid) || '', lv: this.game.profile.level, sk: this.game.skill.rank, g: s.primary, bg: lookOfMine(this.game.profile.data).b, nc: lookOfMine(this.game.profile.data).c };
    if (host) { this.mine.map = s.map; this.mine.md = packed(s.map); this.mine.limit = s.scoreLimit; this.mine.bots = 0; this.mine.bd = s.difficulty; }
    this.room.presence(this.mine);
    if (this.game.account) this.game.account.setRoom(this.code);
    this.onPeers(this.room.peers());
  }

  leave(quiet) {
    if (this.room) { try { this.room.leave(); } catch (e) { /* ignore */ } }
    this.room = null; clearTimeout(this.heirT); this.heirT = 0; this.hadHost = '';
    this.peers = [];
    this.chat = [];
    if (this.game.account) this.game.account.setRoom('');
    this.clearRemotes();
    const was = this.inMatch;
    this.inMatch = false;
    if (was && !quiet) this.game.leaveOnline();
    if (this.onChange) this.onChange();
  }

  // a map somebody built travels with the host, so everyone in the room can build it too
  setPresence(p) { if (p.map) p = { ...p, md: packed(p.map) }; Object.assign(this.mine, p); if (this.room) this.room.presence(p); }

  me() { return this.peers.find((p) => p.isMe); }
  host() { let b = null; for (const p of this.peers) if (p.presence && p.presence.host && (!b || above(p, b) > 0)) b = p; return b || undefined; }
  // the soldier behind an id: another player, or a bot
  who(id) { return this.remotes.get(id) || this.bots.list.get(id) || null; }
  roster() { return this.peers.filter((p) => p.presence && p.presence.n); }

  onPeers(list) {
    this.peers = Array.from(list); { const h = this.host(); if (h && isCustom(h.presence.map) && h.presence.md) unpack(h.presence.md); } this.vote.sync();
    const me = this.me();
    if (me) this.myId = me.peer;
    if (me && !this.inMatch && this.botsOn && this.sideOf(me) !== 0) { this.mine.t = 0; this.room.presence({ t: 0 }); }
    // team against team with everybody on one side: every other player goes to the other one, once for each group of people, so you can still choose yourself
    if (me && !this.inMatch) { const all = this.roster(), ids = all.map((p) => p.peer).sort(), key = this.botsOn || all.length < 2 || all.some((p) => p.presence.pub) ? '' : ids.join(); if (key !== this.sorted) { this.sorted = key; if (key && all.every((p) => this.sideOf(p) === this.sideOf(me)) && ids.indexOf(me.peer) % 2) { const t = this.sideOf(me) ? 0 : 1; this.mine.t = t; this.room.presence({ t }); } } }
    this.place(me);
    this.keepHost(me);
    if (this.inMatch) this.syncRemotes();
    else {
      const h = this.host();
      if (h && !h.presence.live) this.lobbyOpen = true;
      if (this.lobbyOpen && h && h.presence.live && !h.isMe && !this.joining) {
        this.joinLive();
      }
    }
    if (this.onChange) this.onChange();
  }

  // whoever comes in later goes to the team with fewer people
  place(me) {
    const h = this.host(); if (this.placed || !me || !h || h.isMe) return; this.placed = true; if (this.botsOn || !(h.presence.live || h.presence.pub)) return;
    const n = [0, 0]; for (const p of this.roster()) if (!p.isMe) n[this.sideOf(p) ? 1 : 0]++; const t = n[1] < n[0] ? 1 : n[1] > n[0] ? 0 : 1 - this.sideOf(h); if (t !== this.sideOf(me)) { this.mine.t = t; this.room.presence({ t }); }
  }

  // A room always has exactly one host. When the host leaves, in the lobby or in the middle of a match, the next person takes
  // the room over with the same settings; if an old host comes back from a lost connection, one of the two steps down.
  keepHost(me) {
    const best = this.host(), h = best && !best.isMe ? best : this.peers.find((p) => !p.isMe && p.presence && p.presence.host);
    if (this.isHost) { if (h && me && h === best) { this.isHost = false; this.setPresence({ host: 0, live: 0 }); } return; }
    if (h) { clearTimeout(this.heirT); this.heirT = 0; this.hadHost = this.code; const q = h.presence; this.hostCfg = { map: q.map, limit: q.limit, bots: q.bots, bd: q.bd, tod: q.tod, wx: q.wx, gm: q.gm, wc: q.wc, fill: q.fill, pub: q.pub, ht: q.ht }; return; }
    if (this.heirT || this.hadHost !== this.code || !me) return;
    this.heirT = setTimeout(() => {
      this.heirT = 0; if (!this.room || this.isHost || this.host()) return; const all = this.roster(), busy = all.filter((p) => p.presence.im), ids = (busy.length ? busy : all).map((p) => p.peer).sort();
      if (ids[0] !== this.myId) { this.keepHost(this.me()); return; } // the one in line may be gone too, so look again
      this.claim();
    }, 2500);
  }
  // this device is the host from now on, with the settings of the last one
  claim() {
    const c = this.hostCfg || {}, s = this.game.settings; this.isHost = true;
    this.setPresence({ host: 1, ht: (c.ht | 0) + 1, rdy: 0, live: this.inMatch ? 1 : 0, map: c.map || s.map, limit: +c.limit || s.scoreLimit, bots: c.bots | 0, fill: c.fill | 0, pub: c.pub ? 1 : 0, bd: c.bd || s.difficulty, tod: c.tod || 'map', wx: c.wx || 'map', gm: c.gm || '', wc: c.wc || 'none' }); this.onPeers(this.room.peers());
  }
  // a host whose game stands still (a hidden tab, a locked phone) holds everyone up, so the next in line takes over
  watch(dt) {
    const h = this.host(); if (!h || h.isMe || !h.presence.im || h.presence.hb === undefined) { this.still = 0; return; }
    if (h.presence.hb !== this.hbSeen || h.peer !== this.hbOf) { this.hbSeen = h.presence.hb; this.hbOf = h.peer; this.still = 0; return; }
    this.still += dt; const ids = this.roster().filter((p) => p.presence.im && p.peer !== h.peer).map((p) => p.peer).sort(); if (this.still > QUIET + ids.indexOf(this.myId) * 1.5) { this.still = 0; this.claim(); }
  }

  // the host is on a map this game could not get
  refused() { this.lobbyOpen = false; this.pushChat('Hardline', 'Could not load the map this room is playing on. Try joining again.', false); if (this.onChange) this.onChange(); }

  joinLive() {
    const p = this.host().presence;
    this.joining = true;
    this.game.startOnline({ map: p.map, limit: p.limit || 20, bots: p.bots | 0, fill: p.fill | 0, pub: p.pub | 0, bd: p.bd, tod: p.tod, wx: p.wx, gm: p.gm, wc: p.wc, late: true });
    this.joining = false;
  }

  // ----- host actions
  hostStart() {
    if (!this.room || !this.isHost || this.game.state === 'loading') return;
    this.vote.finish(true); // starting early ends the vote
    const s = this.game.settings;
    const cfg = { map: this.mine.map || s.map, limit: this.mine.limit || s.scoreLimit, bots: this.mine.bots | 0, fill: this.mine.fill | 0, pub: this.mine.pub | 0, bd: this.mine.bd || s.difficulty, tod: this.mine.tod || 'map', wx: this.mine.wx || 'map', gm: this.mine.gm || '' }; const top = this.wildPick(); cfg.wc = isZm(cfg.gm) || isMs(cfg.gm) ? 'none' : top[(Math.random() * top.length) | 0] || 'none';
    this.setPresence({ live: 1, map: cfg.map, limit: cfg.limit, wc: cfg.wc });
    try { this.room.emit('start', cfg); } catch (e) { /* players already in the lobby will see the live room */ }
    this.game.startOnline(cfg);
  }
  // ----- wild cards: how many people want each, and which are ahead
  wildCount() { const c = {}; for (const p of this.roster()) if (WILD[p.presence.wv]) c[p.presence.wv] = (c[p.presence.wv] || 0) + 1; return c; }
  wildPick() { const c = this.wildCount(), h = this.host(), l = wildFor((h && h.presence.gm) || 'tdm').filter((id) => c[id]), top = Math.max(0, ...l.map((id) => c[id])); return l.filter((id) => c[id] === top); }
  // ----- lobby helpers
  setConfig(map, limit, bots, bd, tod = 'map', wx = 'map', gm = '', fill = 0) { if (!this.isHost) return; const m = this.mine, picked = this.vote.active && (isZm(gm) || isZm(m.gm) || isMs(gm) || isMs(m.gm) ? gm !== m.gm : map !== m.map);
    this.setPresence({ map, limit, bots: bots | 0, fill: fill | 0, bd, tod, wx, gm, ...(picked && { vm: '' }) }); if (picked) this.onPeers(this.room.peers()); // the host chose one, so there is nothing left to vote on
  }
  // Zombies with friends: everyone on one side against the horde
  get undead() { const h = this.host(); return !!(h && isZm(h.presence.gm)); }
  get onMission() { const h = this.host(); return !!(h && isMs(h.presence.gm)); }
  // with bots in the room everybody plays on one team against them
  get botsOn() { const h = this.host(); return !!(h && (h.presence.bots > 0 || isZm(h.presence.gm) || isMs(h.presence.gm))); }
  toggleReady() { const me = this.me(); this.setPresence({ rdy: me && me.presence.rdy ? 0 : 1 }); }
  // Things others should see happen: thrown grenades and smashed crates.
  sendFx(d) { if (!this.room || !this.inMatch) return; try { this.room.emit('fx', { f: this.myId, ...d }); } catch (e) { /* optional */ } }
  sendGrenade(kind, p, v, fuse, by) { const r = (n) => Math.round(n * 100) / 100; this.sendFx({ ...(by && { f: by }), k: 'g', g: kind, p: [r(p.x), r(p.y), r(p.z)], v: [r(v.x), r(v.y), r(v.z)], t: r(fuse) }); }
  sendBreak(i) { this.sendFx({ k: 'b', i }); }
  onFx(d) {
    if (!this.inMatch || !d || d.f === this.myId) return;
    const g = this.game, from = this.who(d.f); if (from && !from.remote) return; // our own bot
    if (d.k === 'b') { g.breakables.smash(d.i | 0); return; }
    if (d.k === 'v') { const n = +d.d; if (Number.isFinite(n) && n > 0) g.vehicles.netHurt(g.vehicles.list[d.i | 0], Math.min(700, n), from, d.f); return; }
    if (d.k !== 'g' || !from || !['frag', 'smoke', 'flash', 'lure'].includes(d.g) || !Array.isArray(d.p) || !Array.isArray(d.v)) return;
    const n = [...d.p, ...d.v, d.t].map(Number); if (!n.every(Number.isFinite)) return;
    // the thrower's own game deals the damage; this copy is only seen and heard
    g.gear.spawn(d.g, g.gear._a.set(n[0], n[1], n[2]).clone(), g.gear._b.set(n[3], n[4], n[5]).clone(), Math.max(0.1, Math.min(5, n[6])), from.team, from, true);
  }

  sendChat(text) {
    const t = String(text || '').trim().slice(0, 120);
    if (!t || !this.room) return;
    try { this.room.emit('chat', { n: this.name, t, f: this.myId }); } catch (e) { /* chat unavailable */ }
    this.pushChat(this.name, t, true);
  }
  onChat(d, from) { const p = d && this.peers.find((q) => q.peer === (typeof from === 'string' && from ? from : d.f)); if (d && d.t && this.game.mutes.hears(p) && this.fit(p, d.t)) this.pushChat(String(d.n || '?').slice(0, 14), String(d.t).slice(0, 120), false); }
  // between strangers only the ready-made messages come through
  fit(p, t) { return !this.game.finder.open || QUICK.has(t) || !!(p && p.presence.u && this.game.account && this.game.account.friends.includes(p.presence.u)); }
  pushChat(n, t, mine) {
    this.chat.push({ n, t, mine });
    if (this.chat.length > 40) this.chat.shift();
    if (this.inMatch) this.game.quickChat.show(n, t, mine);
    if (this.onChange) this.onChange();
  }

  onStart(d) {
    if (!d || this.inMatch) return;
    this.game.startOnline({ map: d.map, limit: d.limit || 20, bots: d.bots | 0, fill: d.fill | 0, pub: d.pub | 0, bd: d.bd, tod: d.tod, wx: d.wx, gm: d.gm, wc: d.wc });
  }

  // ----- match lifecycle
  beginMatch(cfg) {
    this.inMatch = true;
    this.cfg = cfg;
    this.coop = (cfg.bots | 0) > 0; this.zm = isZm(cfg.gm); this.hb = 0; this.still = 0;
    this.myK = 0; this.myD = 0;
    this.shots = 0;
    this.setPresence({ k: 0, d: 0, a: 1, rdy: 0, im: 1, wv: '', vh: '', vs: '', ...(this.isHost && { live: 1 }) }); // someone who took the room over while the map was loading runs the match too
    this.syncRemotes();
  }
  endMatchNet() {
    this.inMatch = false; this.zm = false;
    this.lobbyOpen = false; // whoever quits stays out until they ask to rejoin or the next match starts
    this.clearRemotes(); this.bots.stop();
    if (this.isHost) this.setPresence({ live: 0 });
    this.setPresence({ a: 0, im: 0, ob: '', vh: '', vs: '', bl: '', bt: '' });
  }

  mySide() { const me = this.me(); return me ? this.sideOf(me) : 0; }
  sideOf(peer) { return (peer.presence && peer.presence.t) | 0; }

  syncRemotes() {
    const me = this.me();
    if (!me) return;
    const ai = this.game.ai;
    const mySide = this.sideOf(me);
    const ids = new Set(), flip = this.game.modes.obj && this.game.modes.obj.flip ? this.game.modes.obj : null; // there people change sides in the middle of a match
    for (const p of this.peers) {
      if (p.isMe || !p.presence || !p.presence.n) continue;
      ids.add(p.peer);
      let b = this.remotes.get(p.peer);
      const team = this.zm || this.sideOf(p) === mySide ? 'blue' : 'red';
      if (b && b.team !== team && !(flip && flip.phase)) { ai.removeRemote(b); this.remotes.delete(p.peer); b = null; }
      if (!b) { b = ai.addRemote(p.peer, tagged(p.presence.n, p.presence.ct), team, p.presence.g || 'm4'); this.remotes.set(p.peer, b); }
      b.netUpdate(p.presence);
    }
    for (const [id, b] of this.remotes) if (!ids.has(id)) { ai.removeRemote(b); this.remotes.delete(id); }
    this.bots.sync();
    const z = this.zm && this.game.modes.obj; if (z && z.link) z.link.peers(this.peers);
  }
  clearRemotes() {
    if (this.game.ai) for (const b of this.remotes.values()) this.game.ai.removeRemote(b);
    this.remotes.clear();
  }

  totals() {
    const me = this.me();
    if (!me) return [0, 0];
    const side = this.sideOf(me);
    let mine = 0, theirs = 0; const race = this.game.modeId === 'gungame';
    for (const p of this.peers) {
      const k = p.isMe ? this.myK : (p.presence && p.presence.k) | 0;
      if (race) { if (this.sideOf(p) === side) mine = Math.max(mine, k); else theirs = Math.max(theirs, k); continue; } // everybody climbs their own ladder
      if (this.sideOf(p) === side) mine += k; else theirs += k;
    }
    if (this.bots.on) { const a = this.bots.kills(side), b = this.bots.kills(1 - side); if (race) { mine = Math.max(mine, a[1]); theirs = Math.max(theirs, b[1]); } else { mine += a[0]; theirs += b[0]; } }
    return [mine, theirs];
  }

  // ----- per-frame
  update(dt) {
    if (!this.room || !this.inMatch) return;
    this.sendT -= dt; this.hb += dt; this.watch(dt); this.bots.frame(dt);
    const g = this.game, p = g.player;
    if (this.sendT <= 0) {
      this.sendT = 1 / SEND_HZ;
      this.room.presence({
        x: r1(p.pos.x), y: r1(p.pos.y), z: r1(p.pos.z), yw: Math.round(p.yaw * 100) / 100, p: Math.round(p.pitch * 100) / 100,
        g: g.weapons.def.id, a: p.alive ? 1 : 0, sc: this.shots, k: this.myK, d: this.myD,
        c: p.climb ? 3 : p.prone ? 2 : p.crouching ? 1 : 0, sp: r1(Math.hypot(p.vel.x, p.vel.z)), ...g.vehicles.fields(), ...(this.isHost && { hb: this.hb | 0 }), ...this.bots.fields(), ...(this.zm && g.modes.obj && g.modes.obj.link ? g.modes.obj.link.fields() : g.modes.link ? g.modes.link.fields() : null)
      });
    }
    this.hitT -= dt;
    if (this.hitT <= 0 && this.pendingHits.size) {
      this.hitT = 0.08;
      for (const h of this.pendingHits.values()) this.room.emit('hit', { to: h.to, f: h.f, dmg: Math.round(h.dmg), hs: h.hs, w: h.w, n: this.name });
      this.pendingHits.clear();
    }
    if (this.zm || g.modes.link) return; // these keep their own score
    // remote bots follow presence between peer updates
    const [a, b] = this.totals();
    g.teamScore = a; g.enemyScore = b;
    g.hud.setScore(a, g.enemyScore, g.limit);
    if ((a >= g.limit || g.enemyScore >= g.limit) && g.endTimer <= 0) g.endTimer = 1.4;
  }

  onShot() { this.shots = (this.shots + 1) % 100000; }

  // `by` is one of our bots, or nobody when it was you
  sendHit(bot, dmg, hs, weapon, by = '') {
    if (!this.room || !bot.peerId) return; const key = by + '>' + bot.peerId;
    const h = this.pendingHits.get(key) || { to: bot.peerId, f: by || this.myId, dmg: 0, hs: false, w: weapon };
    h.dmg += dmg; h.hs = h.hs || hs; h.w = weapon;
    this.pendingHits.set(key, h);
  }

  onHit(d) {
    if (!this.inMatch || !d) return; if (d.to !== this.myId) { if (this.bots.led) this.bots.hit(d); return; }
    const g = this.game, from = this.who(d.f);
    if (!from || from.team === 'blue' || !g.player.alive) return; // no friendly fire, and a late bullet does not count for the next life
    const dmg = Math.max(0, Math.min(250, +d.dmg || 0));
    this.lastAttacker = { id: d.f, name: from.name, w: HOW[d.w] ? d.w : from.netGun || d.w, hs: !!d.hs, at: g.time };
    if (HOW[d.w]) g.fragKill = HOW[d.w];
    if (g.player.alive) g.player.takeDamage(dmg, from.pos, from.name); if (HOW[d.w]) g.fragKill = null;
  }

  // whoever hit you last, if that was just now
  shooter() { const a = this.lastAttacker; return a && this.game.time - a.at < 8 ? a : null; }

  // called by Game.onPlayerKilled
  onLocalDeath(attackerName) {
    if (!this.room) return;
    this.myD++;
    const a = this.shooter();
    const gun = a ? a.w : '';
    this.room.emit('kill', { k: a ? a.id : '', v: this.myId, kn: a ? a.name : attackerName, vn: this.name, w: gun, hs: a ? a.hs : false });
    this.lastAttacker = null;
  }

  onKill(d) {
    if (!this.inMatch || !d || d.f === this.myId) return;
    const g = this.game, victim = this.who(d.v);
    if (victim && victim.remote && victim.alive) victim.netDie();
    const gunName = howName(d.w);
    if (d.k === this.myId) {
      this.myK++;
      if (victim) g.onBotKilled(victim, { headshot: !!d.hs, weapon: gunName, distance: g.player.pos.distanceTo(victim.pos) });
    } else if (d.v !== this.myId) {
      const killer = this.who(d.k); if (killer && killer.netId && !killer.remote) killer.kills = (killer.kills || 0) + 1;
      if (victim) { g.modes.onBotDeath(victim, killer); if (killer) g.killcam.mark(killer, victim, gunName, !!d.hs); }
      const cls = killer && killer.team === 'blue' ? 'ally' : 'enemy';
      const none = !killer && { Gravity: 'Fall', Wreck: 'Explosion' }[d.kn]; g.hud.feed(none ? '' : d.kn || '?', d.vn || '?', none || gunName, !!d.hs, cls);
    }
  }
}

// In-game account: a callsign, optional cloud save and a friends list.
// Cloud features use the artifact host's `db`, `user` and `room` capabilities and
// quietly fall back to device-only play when they are not available.
import { Profile, favouriteGun, kdOf } from './progression.js';
import { isGfx } from './graphics.js';
import { newHud } from './hudlayout.js';
import { mergeEvents } from './event.js';
import { mergeStory } from './zm_story.js';
import { mergeBattle } from './battle.js';
import { mergeMissions } from './missioninfo.js';
import { mergeRanked, rankCard } from './ranked.js';
import { mergeSeason } from './season.js';
import { lookOfMine } from './looks.js';
import { mergeMaps, registerAll, idOf } from './custommap.js';

const KEY = 'hardline-account-v1';
const NAME_RE = /^[A-Za-z0-9_]{3,14}$/;
const STAMP = 'hardline-updated';

// today's challenge from two devices: the newer day, or the better run of the same day
const laterDaily = (a, b) => (!a || !b ? a || b : a.d !== b.d ? (a.d > b.d ? a : b) : { d: a.d, best: Math.max(a.best, b.best), tries: Math.max(a.tries, b.tries), medal: Math.max(a.medal, b.medal) });

export class Account {
  constructor(game) {
    this.game = game;
    this.data = { name: '' };
    try { Object.assign(this.data, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* none */ }
    this.db = null; this.user = null; this.uid = null; this.lobby = null;
    this.ready = false;
    this.loaded = false;        // true once the online save and name have been looked up
    this.friends = [];          // uids
    this.profiles = new Map();  // uid -> { name, level }
    this.incoming = [];         // { id, from, fromName }
    this.accepted = [];         // requests I sent that were accepted
    this.online = new Map();    // uid -> peer id
    this.info = new Map();      // uid -> presence of that friend in the lobby (room code, name)
    this.roomCode = '';
    this.status = 'Checking cloud…';
    this.listeners = [];
    this.dirtyTimer = 0;
    this.onChange = null;
    this.onInvite = null;
  }

  get name() { return this.data.name; }
  get hasName() { return !!this.data.name; }
  get cloudAvailable() { return !!(this.db && this.uid); }
  get loggedIn() { return !!(this.authApi && this.authApi.email()); }
  // saving is automatic: any connected player's progress goes to their own account
  get cloudOn() { return this.cloudAvailable; }

  persist() { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch (e) { /* storage unavailable */ } }
  changed() { if (this.onChange) this.onChange(); }

  async init() {
    // leaving the page or switching app saves whatever is still waiting
    const leave = () => { if (document.visibilityState === 'hidden') this.saveNow(); else if (this.stale && this.game.state === 'menu') this.pullSave(); };
    document.addEventListener('visibilitychange', leave);
    window.addEventListener('pagehide', () => this.saveNow());
    window.addEventListener('online', () => this.saveNow());
    await this.connectCloud();
    this.loaded = true;
    this.changed();
  }

  async connectCloud() {
    try {
      if (!window.claude || !window.claude.use) {
        // standalone site: use the Firebase backend when it is configured and reachable
        const be = await Promise.race([import('./firebase.js').then((m) => m.backend()), new Promise((r) => setTimeout(() => r(null), 25000))]).catch(() => null);
        if (be) {
          this.db = be.db; this.user = be.user; this.lobby = be.room; this.authApi = be.auth;
          this.uid = await be.user.id();
        } else { this.status = 'Can\'t connect right now, so progress is saved on this device.'; this.ready = true; return; }
      }
      if (!this.db) {
      const [db, user] = await Promise.all([
        Promise.race([window.claude.use('db'), new Promise((r) => setTimeout(() => r(null), 6000))]),
        Promise.race([window.claude.use('user'), new Promise((r) => setTimeout(() => r(null), 6000))])
      ]);
      this.db = db; this.user = user;
      if (user && user.id) this.uid = await user.id();
      this.lobby = await Promise.race([window.claude.use('room'), new Promise((r) => setTimeout(() => r(null), 6000))]).catch(() => null);
      }
    } catch (e) { this.db = null; }
    this.ready = true;
    this.status = this.cloudAvailable ? 'Your progress saves by itself.' : 'Can\'t connect right now, so progress is saved on this device.';
    if (this.cloudAvailable) {
      await Promise.all([this.pullSave(), this.pullName()]);
      this.watchSocial(); this.game.clan.fetch(true);
      if (this.hasName) { this.claimName(); this.publishPlayer(); }
    }
    this.joinLobby();
    this.changed();
  }

  // ---------------------------------------------------------------- callsign
  validName(n) { return NAME_RE.test(n); }

  async setName(raw) {
    const n = (raw || '').trim();
    if (!this.validName(n)) return 'Use 3–14 letters, numbers or underscores.';
    const lower = n.toLowerCase();
    if (this.cloudAvailable) {
      try {
        const snap = await this.db.doc('names/' + lower).get();
        if (snap.exists && snap.data().uid !== this.uid) return 'That name is taken.';
        if (this.data.name && this.data.name.toLowerCase() !== lower) { try { await this.db.doc('names/' + this.data.name.toLowerCase()).delete(); } catch (e) { /* ignore */ } }
        await this.db.doc('names/' + lower).set({ uid: this.uid });
      } catch (e) { return 'Can\'t connect right now. Try again.'; }
    }
    this.data.name = n;
    this.persist();
    if (this.cloudAvailable) { this.publishPlayer(); this.markDirty(); }
    this.changed();
    return '';
  }

  // a callsign chosen before the cloud was reachable gets reserved once it is
  async claimName() {
    try {
      const ref = this.db.doc('names/' + this.data.name.toLowerCase());
      const snap = await ref.get();
      if (!snap.exists) await ref.set({ uid: this.uid });
    } catch (e) { /* retry next launch */ }
  }

  // ---------------------------------------------------------------- cloud save
  snapshot() {
    // graphics options belong to the device, not the player
    const settings = Object.fromEntries(Object.entries(this.game.ownSettings).filter(([k]) => !isGfx(k)));
    return JSON.stringify({ settings, profile: this.game.profile.data });
  }

  markDirty() {
    try { localStorage.setItem(STAMP, String(Date.now())); } catch (e) { /* ignore */ }
    this.dirty = true;
    if (!this.cloudOn) return;
    clearTimeout(this.dirtyTimer);
    this.dirtyTimer = setTimeout(() => this.pushSave(), 4000);
  }

  // Saves straight away if anything changed since the last save.
  saveNow() {
    if (!this.dirty || !this.cloudOn || !this.pulled) return;
    clearTimeout(this.dirtyTimer);
    this.pushSave();
  }

  async pushSave() {
    // never write before the online copy has been read, or a new device could wipe it
    if (!this.cloudOn || !this.pulled) return false;
    try {
      // another device may have saved in the meantime: take that in first, or it would be lost
      if (this.stale) { await this.pull(); clearTimeout(this.dirtyTimer); }
      this.dirty = false;
      const updated = Date.now(); try { localStorage.setItem(STAMP, String(updated)); } catch (e) { /* ignore */ }
      await this.db.doc(`data/users/${this.uid}/save`).set({ blob: this.snapshot(), friends: this.friends, updated });
      this.cloudAt = updated; this.synced = Date.now();
      this.publishPlayer();
      this.status = 'Saved to your account at ' + new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) + '.';
      this.changed();
      return true;
    } catch (e) {
      this.dirty = true;
      this.status = 'Could not save just now. Trying again soon.';
      clearTimeout(this.dirtyTimer);
      this.dirtyTimer = setTimeout(() => this.pushSave(), 20000);
      this.changed();
      return false;
    }
  }

  // true when this device has not talked to the online save for a while
  get stale() { return this.cloudOn && this.pulled && Date.now() - (this.synced || 0) > 9e4; }

  async pullSave() { try { await this.pull(); } catch (e) { setTimeout(() => this.pullSave(), 30000); } }

  // Reads the online save. Whoever got further wins; everything that can be collected is kept from both.
  async pull() {
    const snap = await this.db.doc(`data/users/${this.uid}/save`).get();
    this.pulled = true; this.synced = Date.now();
    if (!snap.exists) { this.markDirty(); return; }
    const d = snap.data();
    this.friends = Array.isArray(d.friends) ? d.friends.slice(0, 200) : [];
    if (!d.blob || (this.cloudAt && d.updated === this.cloudAt)) return; // still what this device saved or read last
    this.cloudAt = d.updated;
    const parsed = JSON.parse(d.blob), g = this.game, mine = g.profile.data, local = Number(localStorage.getItem(STAMP)) || 0;
    const far = (q) => ((q && q.prestige) || 0) * 1e9 + ((q && q.xp) || 0), there = far(parsed.profile), here = far(mine), ahead = there > here || (there === here && d.updated > local);
    const theirs = Profile.upgrade({ kept: undefined, goldKept: undefined, ...parsed.profile }), most = (a = {}, b = {}) => { const o = { ...a }; for (const [id, n] of Object.entries(b)) o[id] = Math.max(o[id] || 0, n); return o; };
    const both = { gunKills: most(theirs.gunKills, mine.gunKills), gunHeads: most(theirs.gunHeads, mine.gunHeads), zmBest: Math.max(mine.zmBest || 0, theirs.zmBest || 0), daily: laterDaily(mine.daily, theirs.daily), skill: (theirs.skill.games || 0) < (mine.skill.games || 0) ? mine.skill : theirs.skill, ...mergeEvents(mine, theirs), ...mergeRanked(mine, theirs), ...mergeStory(mine, theirs), ...mergeMissions(mine, theirs), ...mergeSeason(mine, theirs), ...mergeBattle(mine, theirs), ...mergeMaps(mine, theirs) };
    g.profile.data = ahead ? { ...mine, ...theirs, ...both } : { ...theirs, ...mine, ...both }; registerAll(g.profile.data);
    if (!ahead) { g.profile.save(true); if (here > there || this.dirty) this.markDirty(); return; }
    for (const [k, v] of Object.entries(parsed.settings || {})) if (!isGfx(k)) g.settings[k] = v;
    if (parsed.settings) newHud(g.settings, parsed.settings);
    if (g.settings.map.startsWith('u-') && !g.profile.data.maps.some((e) => idOf(e) === g.settings.map)) g.settings.map = 'dock';
    g.saveSettings(true); g.profile.save(true);
    try { localStorage.setItem(STAMP, String(d.updated)); } catch (e) { /* ignore */ }
    g.ui.afterCloudLoad();
  }

  // a player who logs in on a new device gets their name back
  async pullName() {
    if (this.hasName) return;
    try {
      const snap = await this.db.doc('players/' + this.uid).get();
      if (snap.exists && !this.hasName && this.validName(snap.data().name || '')) { this.data.name = snap.data().name; this.persist(); }
    } catch (e) { /* offline */ }
  }

  // After logging in to another account the page reloads; this makes that account's save and name load.
  switchAccount() {
    clearTimeout(this.dirtyTimer); this.cloudAt = 0;
    this.uid = null;
    this.data = { name: '' };
    this.persist();
    try { localStorage.removeItem(STAMP); localStorage.removeItem('hardline-callsign'); } catch (e) { /* ignore */ }
  }

  // Saves online first, then clears this device so the next player starts fresh.
  async logOut() {
    if (this.cloudOn) {
      clearTimeout(this.dirtyTimer);
      if (!await this.pushSave()) return 'Could not save your progress. Check your internet and try again.';
      this.game.profile.reset();
    }
    await this.authApi.signOut();
    this.switchAccount();
    return '';
  }

  // What friends can see about you.
  publicStats() { const p = this.game.profile, d = p.data, look = lookOfMine(d); return { bg: look.b, nc: look.c, ...this.game.clan.card(), ...rankCard(d), level: p.level, skill: this.game.skill.rank, prestige: d.prestige || 0, kills: d.kills || 0, kd: kdOf(d), acc: d.shots ? Math.round((d.hits / d.shots) * 100) : 0, zm: d.zmBest || 0, gun: favouriteGun(d), dd: d.daily && d.daily.best ? d.daily.d : '', ds: (d.daily && d.daily.best) || 0 }; }
  publishPlayer() {
    if (!this.cloudAvailable || !this.hasName) return;
    this.db.doc('players/' + this.uid).set({ name: this.data.name, nameLower: this.data.name.toLowerCase(), uid: this.uid, ...this.publicStats() }).catch(() => {});
  }

  // ---------------------------------------------------------------- friends
  watchSocial() {
    const q1 = this.db.collection('requests').where('to', '==', this.uid);
    const q2 = this.db.collection('requests').where('from', '==', this.uid);
    this.unsub = [
      q1.onSnapshot((s) => { this.incoming = s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((r) => r.status === 'pending' && !this.game.mutes.has(r.from)); this.changed(); }),
      q2.onSnapshot((s) => {
        this.sent = s.docs.map((d) => ({ id: d.id, ...d.data() }));
        let add = false;
        for (const r of this.sent) if (r.status === 'accepted' && !this.friends.includes(r.to)) { this.friends.push(r.to); add = true; }
        if (add) this.pushFriends();
        this.changed();
      })
    ];
  }

  async pushFriends() {
    if (!this.cloudAvailable) return;
    try {
      const ref = this.db.doc(`data/users/${this.uid}/save`);
      const snap = await ref.get();
      const cur = snap.exists ? snap.data() : {};
      await ref.set({ ...cur, friends: this.friends, updated: cur.updated || Date.now() });
    } catch (e) { /* retry on next change */ }
    this.loadProfiles();
  }

  async loadProfiles() {
    const ids = [...new Set([...this.friends, ...this.incoming.map((r) => r.from)])];
    await Promise.all(ids.map(async (id) => {
      if (this.profiles.has(id) && Date.now() - this.profiles.get(id).at < 6e4) { return; }
      try {
        const s = await this.db.doc('players/' + id).get();
        if (s.exists) { const p = s.data(); this.profiles.set(id, { at: Date.now(), name: p.name, level: p.level, skill: p.skill ?? -1, prestige: p.prestige | 0, kills: +p.kills || 0, kd: +p.kd || 0, acc: +p.acc || 0, zm: +p.zm || 0, dd: String(p.dd || ''), ds: Math.max(0, Math.round(+p.ds) || 0), gun: String(p.gun || '') }); }
      } catch (e) { /* ignore */ }
    }));
    this.changed();
  }

  async search(q) {
    q = (q || '').trim().toLowerCase();
    if (!this.cloudAvailable || q.length < 2) return [];
    try {
      const s = await this.db.collection('players').where('nameLower', '>=', q).where('nameLower', '<=', q + '').limit(8).get();
      return s.docs.map((d) => d.data()).filter((p) => p.uid && p.uid !== this.uid);
    } catch (e) { return []; }
  }

  async addFriend(p) {
    if (!this.cloudAvailable || !this.hasName) return 'Pick a name first (tap your player at the top).';
    if (this.friends.includes(p.uid)) return 'Already friends.';
    try {
      await this.db.doc(`requests/${p.uid}_${this.uid}`).set({ from: this.uid, to: p.uid, fromName: this.data.name, status: 'pending', at: Date.now() });
    } catch (e) { return 'Could not send the request.'; }
    this.profiles.set(p.uid, { name: p.name, level: p.level });
    return '';
  }

  async acceptRequest(r) {
    try {
      await this.db.doc(`requests/${r.id}`).update({ status: 'accepted' });
      if (!this.friends.includes(r.from)) this.friends.push(r.from);
      this.profiles.set(r.from, { name: r.fromName, level: (this.profiles.get(r.from) || {}).level || 1 });
      await this.pushFriends();
    } catch (e) { /* ignore */ }
    this.changed();
  }

  async declineRequest(r) { try { await this.db.doc(`requests/${r.id}`).update({ status: 'declined' }); } catch (e) { /* ignore */ } }

  async removeFriend(uid) {
    this.friends = this.friends.filter((f) => f !== uid);
    this.pushFriends();
    try { await this.db.doc(`requests/${uid}_${this.uid}`).delete(); } catch (e) { /* ignore */ }
    try { await this.db.doc(`requests/${this.uid}_${uid}`).delete(); } catch (e) { /* ignore */ }
    this.changed();
  }

  // ---------------------------------------------------------------- presence & invites
  joinLobby() {
    const r = this.lobby;
    if (!r) return;
    const announce = () => { if (this.uid && this.hasName) r.presence({ uid: this.uid, n: this.data.name, lv: this.game.profile.level, rc: this.roomCode || '' }); };
    this.announce = announce;
    announce();
    r.onPeers((peers) => {
      this.online.clear(); this.info.clear();
      for (const p of peers) if (!p.isMe && p.presence && p.presence.uid) { this.online.set(p.presence.uid, p.peer); this.info.set(p.presence.uid, p.presence); }
      this.changed();
    });
    r.on('invite', (d) => {
      if (!d || d.to !== this.uid || !this.friends.includes(d.fromUid) || this.game.mutes.has(d.fromUid)) return;
      if (this.onInvite) this.onInvite({ from: String(d.from || 'A friend').slice(0, 14), code: String(d.code || '').slice(0, 8) });
    });
  }

  isOnline(uid) { return this.online.has(uid); }

  // room code a friend is currently in (empty when they are not in a room)
  roomOf(uid) { const i = this.info.get(uid); return i && i.rc ? String(i.rc) : ''; }

  setRoom(code) { this.roomCode = code || ''; if (this.announce) this.announce(); }

  invite(uid, code) {
    if (!this.lobby) return false;
    this.lobby.emit('invite', { to: uid, from: this.data.name, fromUid: this.uid, code });
    return true;
  }
}

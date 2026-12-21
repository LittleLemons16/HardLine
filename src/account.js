// In-game account: a callsign, optional cloud save and a friends list.
// Cloud features use the artifact host's `db`, `user` and `room` capabilities and
// quietly fall back to device-only play when they are not available.
const KEY = 'hardline-account-v1';
const NAME_RE = /^[A-Za-z0-9_]{3,14}$/;
const STAMP = 'hardline-updated';

export class Account {
  constructor(game) {
    this.game = game;
    this.data = { name: '', cloud: false };
    try { Object.assign(this.data, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* none */ }
    this.db = null; this.user = null; this.uid = null; this.lobby = null;
    this.ready = false;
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
  get cloudOn() { return this.cloudAvailable && this.data.cloud; }

  persist() { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch (e) { /* storage unavailable */ } }
  changed() { if (this.onChange) this.onChange(); }

  async init() {
    try {
      if (!window.claude || !window.claude.use) {
        // standalone site: use the Firebase backend when it is configured and reachable
        const be = await Promise.race([import('./firebase.js').then((m) => m.backend()), new Promise((r) => setTimeout(() => r(null), 25000))]).catch(() => null);
        if (be) {
          this.db = be.db; this.user = be.user; this.lobby = be.room; this.authApi = be.auth;
          this.uid = await be.user.id();
        } else { this.status = 'Cloud features are not available here — saving on this device.'; this.ready = true; this.changed(); return; }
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
    this.status = this.cloudAvailable ? 'Signed in — cloud save and friends are available.' : 'Cloud features need a signed-in viewer of the shared page — saving on this device.';
    if (this.cloudAvailable) {
      await this.pullSave();
      this.watchSocial();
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
        if (snap.exists && snap.data().uid !== this.uid) return 'That callsign is taken.';
        if (this.data.name && this.data.name.toLowerCase() !== lower) { try { await this.db.doc('names/' + this.data.name.toLowerCase()).delete(); } catch (e) { /* ignore */ } }
        await this.db.doc('names/' + lower).set({ uid: this.uid });
      } catch (e) { return 'Could not reach the cloud — try again.'; }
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

  setCloud(on) {
    this.data.cloud = !!on && this.cloudAvailable;
    this.persist();
    if (this.data.cloud) { this.markDirty(); this.pushSave(); }
    this.changed();
  }

  // ---------------------------------------------------------------- cloud save
  snapshot() {
    return JSON.stringify({ settings: this.game.settings, profile: this.game.profile.data });
  }

  markDirty() {
    try { localStorage.setItem(STAMP, String(Date.now())); } catch (e) { /* ignore */ }
    if (!this.cloudOn) return;
    clearTimeout(this.dirtyTimer);
    this.dirtyTimer = setTimeout(() => this.pushSave(), 4000);
  }

  async pushSave() {
    if (!this.cloudOn) return;
    try {
      const updated = Number(localStorage.getItem(STAMP)) || Date.now();
      await this.db.doc(`data/users/${this.uid}/save`).set({ blob: this.snapshot(), friends: this.friends, updated });
      this.publishPlayer();
      this.status = 'Cloud save updated ' + new Date().toLocaleTimeString();
      this.changed();
    } catch (e) { this.status = 'Cloud save failed — will retry on the next change.'; this.changed(); }
  }

  async pullSave() {
    try {
      const snap = await this.db.doc(`data/users/${this.uid}/save`).get();
      if (!snap.exists) return;
      const d = snap.data();
      this.friends = Array.isArray(d.friends) ? d.friends.slice(0, 200) : [];
      const local = Number(localStorage.getItem(STAMP)) || 0;
      if (this.data.cloud && d.updated > local && d.blob) {
        const parsed = JSON.parse(d.blob);
        const g = this.game;
        // never let an older cloud copy overwrite more progress made on this device
        if ((parsed.profile?.xp || 0) >= (g.profile.data.xp || 0)) {
          Object.assign(g.settings, parsed.settings);
          const kills = { ...(parsed.profile?.gunKills || {}) };
          for (const [id, n] of Object.entries(g.profile.data.gunKills || {})) kills[id] = Math.max(kills[id] || 0, n);
          g.profile.data = { ...g.profile.data, ...parsed.profile, gunKills: kills };
          g.saveSettings(true); g.profile.save(true);
          try { localStorage.setItem(STAMP, String(d.updated)); } catch (e) { /* ignore */ }
          g.ui.afterCloudLoad();
        }
      }
    } catch (e) { /* offline */ }
  }

  publishPlayer() {
    if (!this.cloudAvailable || !this.hasName) return;
    const info = this.game.profile.info;
    this.db.doc('players/' + this.uid).set({ name: this.data.name, nameLower: this.data.name.toLowerCase(), level: info.level, uid: this.uid }).catch(() => {});
  }

  // ---------------------------------------------------------------- friends
  watchSocial() {
    const q1 = this.db.collection('requests').where('to', '==', this.uid);
    const q2 = this.db.collection('requests').where('from', '==', this.uid);
    this.unsub = [
      q1.onSnapshot((s) => { this.incoming = s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((r) => r.status === 'pending'); this.changed(); }),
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
      if (this.profiles.has(id)) { return; }
      try {
        const s = await this.db.doc('players/' + id).get();
        if (s.exists) this.profiles.set(id, { name: s.data().name, level: s.data().level });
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
    if (!this.cloudAvailable || !this.hasName) return 'Set a callsign first.';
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
      if (!d || d.to !== this.uid || !this.friends.includes(d.fromUid)) return;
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

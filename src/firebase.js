// Firebase backend used when the game runs on its own site (Firebase Hosting, GitHub Pages…)
// instead of inside the artifact host. It exposes the same three small interfaces the game
// already uses: `db` (Firestore), `user` (anonymous auth) and `room` (Realtime Database).
import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth, signInAnonymously, EmailAuthProvider, linkWithCredential, signInWithEmailAndPassword,
  sendPasswordResetEmail, signOut
} from 'firebase/auth';
import {
  getFirestore, doc as fsDoc, getDoc, setDoc, updateDoc, deleteDoc,
  collection as fsCollection, query as fsQuery, where as fsWhere, limit as fsLimit, orderBy as fsOrderBy, getDocs, onSnapshot
} from 'firebase/firestore';
import {
  getDatabase, ref, set, update, remove, push, get, onValue, onChildAdded, onDisconnect,
  query as dbQuery, orderByKey, startAfter, limitToLast, serverTimestamp
} from 'firebase/database';
import { firebaseConfig, databaseURL } from './firebase-config.js';

const warn = (what) => (e) => { try { console.warn('[hardline] ' + what + ':', e && (e.code || e.message || e)); } catch (x) { /* ignore */ } };
const clean = (o) => JSON.parse(JSON.stringify(o ?? {}));
let cached = null;

function makeQuery(col, cons) {
  const wrap = (s) => s.docs.map((d) => ({ id: d.id, data: () => d.data() }));
  return {
    where: (f, op, v) => makeQuery(col, [...cons, fsWhere(f, op, v)]),
    orderBy: (f, dir) => makeQuery(col, [...cons, fsOrderBy(f, dir)]),
    limit: (n) => makeQuery(col, [...cons, fsLimit(n)]),
    get: async () => ({ docs: wrap(await getDocs(fsQuery(col, ...cons))) }),
    onSnapshot: (cb) => onSnapshot(fsQuery(col, ...cons), (s) => cb({ docs: wrap(s) }))
  };
}

function makeDb(fs) {
  return {
    doc(path) {
      const r = fsDoc(fs, path);
      return {
        get: async () => { const s = await getDoc(r); return { exists: s.exists(), data: () => s.data() }; },
        set: (d) => setDoc(r, clean(d)),
        update: (d) => updateDoc(r, clean(d)),
        delete: () => deleteDoc(r)
      };
    },
    collection: (name) => makeQuery(fsCollection(fs, name), [])
  };
}

// A room over the Realtime Database: presence nodes (removed automatically on disconnect)
// plus a short-lived event log for hit / kill / start / invite messages.
function makeRoom(rtdb, name) {
  const id = 'f' + Math.random().toString(36).slice(2, 9);
  const myRef = ref(rtdb, `rooms/${name}/p/${id}`);
  const evRef = ref(rtdb, `rooms/${name}/e`);
  const mine = {};
  const others = new Map();
  const peerFns = [];
  const handlers = new Map();
  const unsubs = [];
  let closed = false;

  const list = () => {
    const l = [{ peer: id, isMe: true, presence: mine }];
    for (const [k, v] of others) l.push({ peer: k, isMe: false, presence: v });
    return l;
  };
  const notify = () => { const l = list(); for (const f of peerFns) f(l); };

  // The server deletes this player when the connection drops. Every time it comes back (weak wifi, a locked phone),
  // ask for that again and put the whole player back, not only the parts that change.
  let up = false, known = false, sent = {}; const linkFns = [];
  unsubs.push(onValue(ref(rtdb, '.info/connected'), (s) => {
    const was = up; up = !!s.val(); if (closed) return; if (was !== up && known) for (const f of linkFns) f(up); if (!up) return; known = true;
    onDisconnect(myRef).remove().catch(warn('onDisconnect'));
    if (Object.keys(mine).length) { sent = { ...mine }; set(myRef, clean(mine)).catch(warn('presence write')); }
  }));
  unsubs.push(onValue(ref(rtdb, `rooms/${name}/p`), (snap) => {
    others.clear();
    snap.forEach((c) => { if (c.key !== id) others.set(c.key, c.val()); });
    notify();
  }, warn('presence listener')));

  // only listen for events that arrive after we joined
  (async () => {
    let q = evRef;
    try {
      const last = await get(dbQuery(evRef, orderByKey(), limitToLast(1)));
      let lastKey = '';
      last.forEach((c) => { lastKey = c.key; });
      if (lastKey) q = dbQuery(evRef, orderByKey(), startAfter(lastKey));
    } catch (e) { /* listen to everything */ }
    if (closed) return;
    unsubs.push(onChildAdded(q, (c) => {
      const v = c.val();
      if (!v || v.from === id) return;
      const fs = handlers.get(v.topic);
      if (fs) for (const f of fs) f(v.data, v.from);
    }, warn('event listener')));
  })();

  return {
    id,
    peers: list,
    onPeers(fn) { peerFns.push(fn); },
    onLink(fn) { linkFns.push(fn); },
    presence(p) { 
      Object.assign(mine, p); notify(); if (!up) return; // everything goes out in one go once connected
      const d = {}; let n = 0; for (const k of Object.keys(p)) if (p[k] !== sent[k]) { d[k] = sent[k] = p[k]; n++; } // only what changed
      if (n) update(myRef, clean(d)).catch(warn('presence write'));
    },
    emit(topic, data) {
      const r = push(evRef);
      set(r, { topic, data: clean(data), from: id, ts: serverTimestamp() }).catch(warn('event write'));
      setTimeout(() => remove(r).catch(() => {}), 8000);
    },
    on(topic, fn) { if (!handlers.has(topic)) handlers.set(topic, []); handlers.get(topic).push(fn); },
    leave() {
      closed = true;
      for (const u of unsubs) { try { u(); } catch (e) { /* ignore */ } }
      remove(myRef).catch(() => {});
    }
  };
}

const AUTH_ERRORS = {
  'auth/invalid-email': 'That email address does not look right.',
  'auth/email-already-in-use': 'That email already has an account — use Log in.',
  'auth/weak-password': 'Password must be at least 6 characters.',
  'auth/missing-password': 'Enter a password.',
  'auth/invalid-credential': 'Wrong email or password.',
  'auth/wrong-password': 'Wrong email or password.',
  'auth/user-not-found': 'No account with that email.',
  'auth/too-many-requests': 'Too many tries — wait a minute and try again.',
  'auth/operation-not-allowed': 'Email sign-in is not switched on for this game yet.',
  'auth/network-request-failed': 'No connection — try again.'
};
const authMsg = (e) => AUTH_ERRORS[e && e.code] || 'Something went wrong — try again.';

// email accounts: a guest account is upgraded in place, so its progress and friends are kept
function makeAuthApi(auth) {
  return {
    email: () => (auth.currentUser && auth.currentUser.email) || '',
    isGuest: () => !!(auth.currentUser && auth.currentUser.isAnonymous),
    async saveToEmail(email, pw) {
      try {
        const cred = EmailAuthProvider.credential(email.trim(), pw);
        if (auth.currentUser && auth.currentUser.isAnonymous) await linkWithCredential(auth.currentUser, cred);
        else return 'You are already signed in with an email.';
        return '';
      } catch (e) { return authMsg(e); }
    },
    async signIn(email, pw) {
      try { await signInWithEmailAndPassword(auth, email.trim(), pw); return ''; } catch (e) { return authMsg(e); }
    },
    async reset(email) {
      try { await sendPasswordResetEmail(auth, email.trim()); return ''; } catch (e) { return authMsg(e); }
    },
    async signOut() { try { await signOut(auth); } catch (e) { /* ignore */ } }
  };
}

// Resolves to { db, user, room, auth } or null when Firebase cannot be reached / is not set up.
export function backend() {
  if (cached) return cached;
  cached = (async () => {
    try {
      if (!firebaseConfig.apiKey) return null;
      const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
      const auth = getAuth(app);
      // the saved login loads in the background; signing in as a guest before then would replace it
      await auth.authStateReady();
      if (!auth.currentUser) await signInAnonymously(auth);
      const uid = auth.currentUser.uid;
      const fs = getFirestore(app);
      const rtdb = getDatabase(app, databaseURL);
      const lobby = makeRoom(rtdb, 'lobby');
      lobby.join = (name) => makeRoom(rtdb, name);
      return { db: makeDb(fs), user: { id: async () => uid }, room: lobby, auth: makeAuthApi(auth) };
    } catch (e) {
      return null;
    }
  })().then((r) => { if (!r) cached = null; return r; }); // a failed attempt can be retried
  return cached;
}

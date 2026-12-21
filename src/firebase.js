// Firebase backend used when the game runs on its own site (Firebase Hosting, GitHub Pages…)
// instead of inside the artifact host. It exposes the same three small interfaces the game
// already uses: `db` (Firestore), `user` (anonymous auth) and `room` (Realtime Database).
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously } from 'firebase/auth';
import {
  getFirestore, doc as fsDoc, getDoc, setDoc, updateDoc, deleteDoc,
  collection as fsCollection, query as fsQuery, where as fsWhere, limit as fsLimit, getDocs, onSnapshot
} from 'firebase/firestore';
import {
  getDatabase, ref, set, update, remove, push, get, onValue, onChildAdded, onDisconnect,
  query as dbQuery, orderByKey, startAfter, limitToLast, serverTimestamp
} from 'firebase/database';
import { firebaseConfig, databaseURL } from './firebase-config.js';

const clean = (o) => JSON.parse(JSON.stringify(o ?? {}));
let cached = null;

function makeQuery(col, cons) {
  const wrap = (s) => s.docs.map((d) => ({ id: d.id, data: () => d.data() }));
  return {
    where: (f, op, v) => makeQuery(col, [...cons, fsWhere(f, op, v)]),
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

  onDisconnect(myRef).remove().catch(() => {});
  unsubs.push(onValue(ref(rtdb, `rooms/${name}/p`), (snap) => {
    others.clear();
    snap.forEach((c) => { if (c.key !== id) others.set(c.key, c.val()); });
    notify();
  }, () => {}));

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
    }, () => {}));
  })();

  return {
    id,
    peers: list,
    onPeers(fn) { peerFns.push(fn); },
    presence(p) { Object.assign(mine, p); update(myRef, clean(p)).catch(() => {}); notify(); },
    emit(topic, data) {
      const r = push(evRef);
      set(r, { topic, data: clean(data), from: id, ts: serverTimestamp() }).catch(() => {});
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

// Resolves to { db, user, room } or null when Firebase cannot be reached / is not set up.
export function backend() {
  if (cached) return cached;
  cached = (async () => {
    try {
      if (!firebaseConfig.apiKey) return null;
      const app = initializeApp(firebaseConfig);
      const auth = getAuth(app);
      if (!auth.currentUser) await signInAnonymously(auth);
      const uid = auth.currentUser.uid;
      const fs = getFirestore(app);
      const rtdb = getDatabase(app, databaseURL);
      const lobby = makeRoom(rtdb, 'lobby');
      lobby.join = (name) => makeRoom(rtdb, name);
      return { db: makeDb(fs), user: { id: async () => uid }, room: lobby };
    } catch (e) {
      return null;
    }
  })();
  return cached;
}

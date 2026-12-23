// Reload choreography. Every action type has its own timeline: gun pose, both
// hands, the magazine and the working parts are keyframed, and the hands hold on
// to the parts they move. Times are fractions of the whole reload.
import * as THREE from 'three';
import { POSES } from './hands.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const soft = (t) => t * t * (3 - 2 * t);
export const bump = (x, c, w) => { const t = (x - c) / w; return Math.exp(-t * t); };

// value on a [t, v, t, v, ...] track
export function track(p, k) {
  if (p <= k[0]) return k[1];
  for (let i = 2; i < k.length; i += 2) if (p < k[i]) return k[i - 1] + (k[i + 1] - k[i - 1]) * ease((p - k[i - 2]) / (k[i] - k[i - 2]));
  return k[k.length - 1];
}
// rows of [t, a, b, c, ...] into out
function rows(p, r, out) {
  let i = 0;
  while (i < r.length - 1 && p >= r[i + 1][0]) i++;
  const a = r[i], b = r[Math.min(i + 1, r.length - 1)];
  const t = b === a ? 0 : soft(clamp01((p - a[0]) / (b[0] - a[0])));
  for (let j = 1; j < a.length; j++) out[j - 1] = a[j] + (b[j] - a[j]) * t;
  return out;
}

// ---------------------------------------------------------------- hand placement
const POUCH = V(-0.14, -0.36, 0.15);
const _a = V(), _b = V(), _q = new THREE.Quaternion(), _off = V(), _m = [];
const spot = () => ({ pos: V(), rot: new THREE.Quaternion(), pose: null });

// a hold from the table: the touching part of the hand goes on the point in s.pos
function grab(s, h) { s.rot.copy(h.rot); s.pose = h.pose; s.pos.sub(_a.copy(h.at).applyQuaternion(h.rot)); return s; }
const fitted = (s, f) => { s.pos.copy(f.pos); s.rot.copy(f.rot); s.pose = f.pose; return s; };

// Places are resolved every frame, so a hand follows whatever it is holding.
function place(m, name, c, s) {
  const A = m.arms, H = A.holdL, pos = s.pos;
  switch (name) {
    case 'mag': fitted(s, A.fit.mag); s.pos.applyEuler(m.mag.rotation).add(m.mag.position); s.rot.premultiply(_q.setFromEuler(m.mag.rotation)); return s;
    case 'pouch': pos.copy(m.magHome).add(POUCH); return grab(s, H.pouch);
    case 'rack': pos.set(...m.rack); pos.z += c.charge * m.travel; return grab(s, c.rackRot === 'over' ? H.rackTop : H.rack);
    case 'slap': pos.set(-0.018, -0.006, -0.03); return grab(s, H.slap);
    case 'slapUp': pos.set(...m.rack); pos.z += c.charge * m.travel; pos.x += 0.008; pos.y += 0.075; return grab(s, H.slapUp);
    case 'slapDown': pos.set(...m.rack); pos.z += c.charge * m.travel; pos.x += 0.008; pos.y += 0.012; return grab(s, H.slapUp);
    case 'tap': pos.copy(m.magHome); pos.y -= m.magLen + 0.012; return grab(s, H.tap);
    case 'tapOff': pos.copy(m.magHome); pos.y -= m.magLen + 0.075; pos.x -= 0.02; return grab(s, H.tap);
    case 'slide': pos.set(-0.012, m.sightY - 0.004, 0.026 + (m.slide ? m.slide.position.z : 0)); return grab(s, H.slide);
    case 'cover': pos.set(...m.coverTip).applyAxisAngle(_b.set(1, 0, 0), m.cover.rotation.x).add(m.cover.position); pos.y += 0.004; return grab(s, H.cover);
    case 'coverTop': pos.set(0, 0.014, m.coverTip[2] * 0.55).applyAxisAngle(_b.set(1, 0, 0), m.cover.rotation.x).add(m.cover.position); return grab(s, H.coverTop);
    case 'belt': pos.set(-0.014, m.cover.position.y + 0.012, m.magHome.z); return grab(s, H.belt);
    case 'cyl': pos.set(-0.022, 0.0, -0.012); return grab(s, H.cyl);
    case 'rod': pos.copy(c.cyl).add(_b.set(-0.002, 0, -0.05)); return grab(s, H.rod);
    case 'loader': pos.copy(m.mag.position).add(_b.set(-0.003, 0, 0.018)); return grab(s, H.loader);
    case 'clip': pos.copy(m.mag.position).add(_b.set(-0.002, m.clipH ? m.clipH * (1 - 0.8 * (c.press || 0)) : 0.04, 0.012)); return grab(s, H.clip);
    case 'shell': pos.copy(m.mag.position).add(_b.set(0, -0.002, 0.012)); return grab(s, H.shell);
    case 'barrels': fitted(s, A.fit.left); if (m.barrels) { pos.sub(m.barrels.position).applyAxisAngle(_b.set(1, 0, 0), m.barrels.rotation.x).add(m.barrels.position); s.rot.premultiply(_q.setFromAxisAngle(_b, m.barrels.rotation.x * 0.8)); } return s;
    case 'away': fitted(s, A.fit.left); pos.x -= 0.1; pos.y -= 0.24; pos.z += 0.14; s.pose = POSES.relaxed; return s;
    default: return fitted(s, A.fit.left);
  }
}
function placeR(m, name, c, s) {
  const A = m.arms, pos = s.pos;
  if (name === 'rack') { pos.set(...m.rack); pos.z += c.charge * m.travel; return grab(s, A.holdR.rack); }
  if (name === 'bolt') { pos.set(...m.boltKnob).applyAxisAngle(_b.set(0, 0, 1), m.bolt.rotation.z).add(m.bolt.position); return grab(s, A.holdR.bolt); }
  return fitted(s, A.fit.right);
}
const _s0 = spot(), _s1 = spot();
// Fingers do not move as one: the index leads and the little finger trails, and the
// hand opens on the way so it arrives ready to take hold.
const LAG = [0.0, 0.05, 0.1, 0.15, 0.03];
export function blendPose(out, a, b, t, open) {
  for (let f = 0; f < 5; f++) {
    const k = ease(clamp01((t - LAG[f]) / 0.84)), o = f * 4, n = f < 4 ? 4 : 5, e = clamp01(open * (1.12 - LAG[f]));
    for (let i = 0; i < n; i++) { const v = a[o + i] + (b[o + i] - a[o + i]) * k; out[o + i] = v + (POSES.open[o + i] - v) * e; }
  }
  return out;
}
// keys: [time, place, open 0..1]
function hand(m, keys, p, c, out, fn, lift = 0.03) {
  let i = 0;
  while (i < keys.length - 1 && p >= keys[i + 1][0]) i++;
  const a = keys[i], b = keys[Math.min(i + 1, keys.length - 1)], moves = a[1] !== b[1];
  const u = b === a ? 0 : clamp01((p - a[0]) / (b[0] - a[0]));
  fn(m, a[1], c, _s0); fn(m, b[1], c, _s1);
  // quick to leave, gentle to arrive; the wrist turns a little ahead of the arm
  const t = moves ? reachEase(u) : ease(u);
  out.pos.lerpVectors(_s0.pos, _s1.pos, t);
  if (moves) { const s = Math.sin(t * Math.PI), l = Math.min(1, _s0.pos.distanceTo(_s1.pos) / 0.18); out.pos.x -= (fn === place ? s : -s) * lift * 0.9 * l; out.pos.y -= s * lift * l; }
  out.rot.slerpQuaternions(_s0.rot, _s1.rot, moves ? reachEase(clamp01(u * 1.15)) : t);
  const travel = moves ? Math.sin(clamp01(u * 1.04) * Math.PI) ** 1.4 * 0.5 : 0;
  blendPose(out.pose, _s0.pose, _s1.pose, u, Math.max((a[2] || 0) + ((b[2] || 0) - (a[2] || 0)) * t, travel));
}
const reachEase = (t) => { const e = t * t * (3 - 2 * t); return e + (ease(Math.sqrt(t)) - e) * 0.35; };

// ---------------------------------------------------------------- timelines
// gun rows: [t, x, y, z, rx, ry, rz]. mag rows: [t, along, x, y, z, rx, rz] (along = down the magazine's own axis)
const OUT = [0.12, -0.02, -0.02, 0.01, 0.1, 0.05], FAR = [0.1, -0.13, -0.36, 0.13, 0.75, 0.3];
// squeezes a tactical timeline into the first part of an empty reload
const at = (k, r) => r.map((x) => [x[0] * k, ...x.slice(1)]);

// The gun is never still: it rises to be worked on, jerks as the magazine is stripped, sinks while
// the hand is away at the pouch, comes back up to meet the fresh magazine and rides up as it seats.
const WORK = [
  [0, 0, 0, 0, 0, 0, 0], [0.11, -0.03, 0.04, 0.03, 0.26, -0.05, -0.4], [0.17, -0.034, 0.052, 0.036, 0.34, -0.09, -0.62], [0.2, -0.034, 0.04, 0.036, 0.29, -0.08, -0.58], [0.25, -0.03, 0.066, 0.034, 0.37, -0.07, -0.66],
  [0.37, -0.018, 0.026, 0.022, 0.19, 0.0, -0.42], [0.5, -0.036, 0.05, 0.04, 0.31, -0.07, -0.58], [0.6, -0.036, 0.054, 0.042, 0.34, -0.1, -0.68], [0.665, -0.034, 0.048, 0.04, 0.31, -0.09, -0.64], [0.715, -0.032, 0.074, 0.034, 0.4, -0.07, -0.58], [0.79, -0.028, 0.05, 0.03, 0.29, -0.05, -0.46], [0.87, -0.014, 0.022, 0.014, 0.12, -0.02, -0.16], [1, 0, 0, 0, 0, 0, 0]
];
function magTimeline(o) {
  const { empty, rock = 0, cut } = o, k = empty ? cut : 1, drop = empty && !o.held;
  const mag = [[0, 0, 0, 0, 0, 0, 0]];
  if (drop) mag.push([0.13, 0, 0, 0, 0, 0, 0], [0.165, 0.045, 0, 0, 0, 0.02 + rock, 0], [0.22, 0.17, 0, -0.04, -0.01, 0.22 + rock, 0.1], [0.3, 0.3, 0.02, -0.4, -0.02, 0.8 + rock, 0.4]);
  else mag.push([0.18, 0, 0, 0, 0, 0, 0], [0.205, 0.014, 0, 0, 0, rock * 0.85, 0], [0.255, OUT[0], OUT[1], OUT[2], OUT[3], OUT[4] + rock, OUT[5]], [0.35, ...FAR]);
  mag.push([0.37, ...FAR], [0.5, 0.1, -0.035, -0.035, rock ? -0.03 : 0.016, 0.26 + rock * 1.1, 0.1], [0.575, 0.066, -0.004, -0.004, rock ? -0.012 : 0.003, 0.09 + rock * 1.1, 0.02], [0.625, 0.042, 0, 0, 0, 0.015 + rock, 0], [0.665, 0.034, 0, 0, 0, rock * 0.9, 0], [0.705, 0, 0, 0, 0, 0, 0]);
  const left = drop ? [[0, 'home', 0], [0.045, 'home', 0.2], [0.24, 'pouch', 0.5], [0.33, 'pouch', 0.3]] : [[0, 'home', 0], [0.035, 'home', 0], [0.145, 'mag', 0.7], [0.18, 'mag', 0], [0.348, 'mag', 0], [0.354, 'pouch', 0.2], [0.362, 'pouch', 0.2]];
  left.push([0.37, 'mag', 0], [0.7, 'mag', 0]);
  if (o.tap) left.push([0.725, 'mag', 0.5], [0.765, 'tapOff', 0.2], [0.79, 'tap', 0], [0.805, 'tap', 0.1]);
  if (!empty) left.push([o.tap ? 0.825 : 0.745, 'mag', 0.6], [0.93, 'home', 0]);
  const gun = o.gun || (o.tap ? WORK.map((r) => (r[0] === 0.79 ? [0.795, -0.028, 0.066, 0.03, 0.33, -0.05, -0.5] : r[0] === 0.87 ? [0.89, ...r.slice(1)] : r)) : WORK);
  const events = [[(drop ? 0.145 : 0.19) * k, 'magOut'], [0.63 * k, 'magSlide'], [0.697 * k, 'magIn']];
  if (o.tap) events.push([0.785 * k, 'slap']);
  const hideMag = [(drop ? 0.31 : 0.352) * k, 0.368 * k];
  // empty: whatever comes next takes over from the seated magazine
  return { k, gun: at(k, empty ? gun.filter((r) => r[0] < 0.8) : gun), mag: at(k, mag), left: at(k, left), events, hideMag, seat: 0.705 * k, pull: (drop ? 0.15 : 0.2) * k };
}
const finish = (tl, extra) => { if (extra.gun) tl.gun.push(...extra.gun); if (extra.left) tl.left.push(...extra.left); if (extra.events) tl.events.push(...extra.events); return Object.assign(tl, { charge: extra.charge, right: extra.right, slide: extra.slide, bolt: extra.bolt, rackRot: extra.rackRot }); };

const TIMELINES = {
  // press the bolt catch with the support hand after a fresh magazine
  ar(empty) {
    const t = magTimeline({ empty, cut: 0.92, tap: !empty });
    if (!empty) return t;
    return finish(t, { left: [[0.7, 'mag', 0.6], [0.775, 'slap', 0.7], [0.8, 'slap', 0.2], [0.83, 'slap', 0.6], [0.97, 'home', 0]], gun: [[0.78, -0.035, 0.035, 0.0, 0.22, -0.04, -0.3], [0.81, -0.03, 0.026, 0.004, 0.19, -0.05, -0.36], [1, 0, 0, 0, 0, 0, 0]], events: [[0.79, 'boltFwd']], charge: null });
  },
  // rock the magazine in, then work the handle on the right with the firing hand
  ak(empty) {
    const t = magTimeline({ empty, cut: 0.83, rock: 0.42, held: true });
    if (!empty) return t;
    return finish(t, { left: [[0.64, 'mag', 0.6], [0.74, 'home', 0], [1, 'home', 0]], right: [[0, 'home', 0], [0.66, 'home', 0], [0.765, 'rack', 0.4], [0.79, 'rack', 0], [0.845, 'rack', 0], [0.862, 'rack', 0.8], [0.96, 'home', 0]], charge: [0.785, 0, 0.84, 1, 0.852, 1, 0.878, 0], gun: [[0.74, -0.06, 0.02, 0.0, 0.14, 0.12, 0.26], [0.79, -0.065, 0.022, 0.0, 0.16, 0.14, 0.34], [0.845, -0.055, 0.016, 0.03, 0.12, 0.08, 0.4], [0.885, -0.05, 0.014, -0.004, 0.11, 0.05, 0.22], [1, 0, 0, 0, 0, 0, 0]], events: [[0.8, 'boltBack'], [0.868, 'boltFwd']] });
  },
  // left-side handle pulled with the support hand
  left(empty) {
    const t = magTimeline({ empty, cut: 0.85 });
    if (!empty) return t;
    return finish(t, { rackRot: 'side', left: [[0.65, 'mag', 0.6], [0.77, 'rack', 0.4], [0.795, 'rack', 0], [0.855, 'rack', 0], [0.872, 'rack', 0.9], [0.97, 'home', 0]], charge: [0.79, 0, 0.848, 1, 0.86, 1, 0.885, 0], gun: [[0.77, -0.03, 0.03, 0.0, 0.16, -0.12, -0.24], [0.85, -0.022, 0.022, 0.03, 0.13, -0.09, -0.3], [0.89, -0.024, 0.024, -0.006, 0.14, -0.08, -0.2], [1, 0, 0, 0, 0, 0, 0]], events: [[0.805, 'boltBack'], [0.875, 'boltFwd']] });
  },
  // handle on top of the receiver
  top(empty) {
    const t = TIMELINES.left(empty);
    if (empty) { t.rackRot = 'over'; t.gun = t.gun.map((r) => (r[0] > 0.76 && r[0] < 1 ? [r[0], r[1] - 0.02, r[2] - 0.02, r[3], r[4] + 0.06, r[5], r[6] + 0.42] : r)); }
    return t;
  },
  // lock the bolt open first, swap, then slap the handle down
  hk(empty) {
    if (!empty) return magTimeline({ empty, held: true });
    const t = magTimeline({ empty, cut: 0.8, held: true }), s = 0.16, sh = (r) => r.map((x) => (x[0] ? [s + x[0] * 0.93, ...x.slice(1)] : x));
    t.mag = sh(t.mag); t.left = sh(t.left).slice(3); t.gun = sh(t.gun).slice(1); t.events = t.events.map(([a, b]) => [s + a * 0.93, b]); t.hideMag = t.hideMag.map((a) => s + a * 0.93); t.seat = s + t.seat * 0.93; t.pull = s + t.pull * 0.93;
    t.left.unshift([0, 'home', 0], [0.075, 'rack', 0.3], [0.095, 'rack', 0], [0.15, 'rack', 0], [0.175, 'rack', 0.6]);
    t.gun.unshift([0, 0, 0, 0, 0, 0, 0], [0.09, -0.02, 0.03, 0.0, 0.18, -0.1, -0.22], [0.15, -0.016, 0.022, 0.028, 0.14, -0.08, -0.28]);
    return finish(t, { rackRot: 'side', left: [[0.79, 'mag', 0.6], [0.872, 'slapUp', 0.1], [0.897, 'slapUp', 0.1], [0.918, 'slapDown', 0], [0.935, 'slapDown', 0], [0.985, 'home', 0]], charge: [0.092, 0, 0.145, 1, 0.915, 1, 0.932, 0], gun: [[0.87, -0.025, 0.034, 0.0, 0.18, -0.1, -0.24], [0.918, -0.025, 0.03, 0.0, 0.19, -0.1, -0.22], [0.94, -0.02, 0.004, 0.0, 0.07, -0.06, -0.12], [1, 0, 0, 0, 0, 0, 0]], events: [[0.105, 'boltBack'], [0.918, 'slap'], [0.93, 'boltFwd']] });
  },
  // magazine sits behind the grip, so the whole gun comes up and forward
  bullpup(empty) {
    const gun = [[0, 0, 0, 0, 0, 0, 0], [0.13, -0.05, 0.085, -0.12, 0.42, -0.02, -0.55], [0.18, -0.05, 0.1, -0.12, 0.48, -0.05, -0.68], [0.21, -0.05, 0.088, -0.12, 0.42, -0.04, -0.62], [0.26, -0.05, 0.112, -0.12, 0.5, -0.04, -0.7], [0.37, -0.04, 0.07, -0.1, 0.34, 0.02, -0.44], [0.5, -0.05, 0.095, -0.115, 0.44, -0.03, -0.6], [0.6, -0.05, 0.1, -0.12, 0.48, -0.05, -0.7], [0.715, -0.05, 0.118, -0.12, 0.54, -0.03, -0.6], [0.79, -0.05, 0.085, -0.11, 0.4, -0.02, -0.5], [0.89, -0.025, 0.04, -0.05, 0.18, -0.01, -0.2], [1, 0, 0, 0, 0, 0, 0]];
    const t = magTimeline({ empty, cut: 0.86, gun, tap: !empty });
    if (!empty) return t;
    return finish(t, { rackRot: 'side', left: [[0.67, 'mag', 0.6], [0.79, 'rack', 0.4], [0.81, 'rack', 0], [0.865, 'rack', 0], [0.882, 'rack', 0.9], [0.975, 'home', 0]], charge: [0.806, 0, 0.858, 1, 0.87, 1, 0.893, 0], gun: [[0.79, -0.03, 0.034, -0.03, 0.18, -0.12, -0.24], [0.86, -0.022, 0.026, 0.004, 0.14, -0.09, -0.3], [0.9, -0.024, 0.028, -0.03, 0.15, -0.08, -0.2], [1, 0, 0, 0, 0, 0, 0]], events: [[0.82, 'boltBack'], [0.885, 'boltFwd']] });
  },
  // sidearms: the gun comes up into the eye line and rolls so the open grip faces the free hand,
  // the magazine drops out by itself, the fresh one is driven home with the palm, and on an
  // empty gun the thumb lets the slide go
  pistol(empty) {
    const k = empty ? 0.86 : 1;
    const gun = [[0, 0, 0, 0, 0, 0, 0], [0.09, -0.035, 0.05, 0.035, 0.3, 0.1, -0.3], [0.14, -0.042, 0.066, 0.05, 0.4, 0.14, -0.5], [0.175, -0.042, 0.05, 0.052, 0.32, 0.14, -0.46], [0.25, -0.046, 0.05, 0.06, 0.34, 0.2, -0.36], [0.4, -0.046, 0.062, 0.07, 0.42, 0.22, -0.5], [0.52, -0.046, 0.066, 0.07, 0.45, 0.22, -0.56], [0.6, -0.044, 0.06, 0.066, 0.42, 0.2, -0.52], [0.655, -0.04, 0.09, 0.058, 0.52, 0.18, -0.44], [0.72, -0.036, 0.056, 0.05, 0.34, 0.14, -0.34], [0.85, -0.014, 0.014, 0.018, 0.08, 0.04, -0.1], [1, 0, 0, 0, 0, 0, 0]];
    const t = {
      k, seat: 0.645 * k, pull: 0.13 * k, hideMag: [0.27 * k, 0.275 * k], gun: at(k, empty ? gun.slice(0, -2) : gun),
      mag: at(k, [[0, 0, 0, 0, 0, 0, 0], [0.115, 0, 0, 0, 0, 0, 0], [0.15, 0.05, 0, 0, 0, 0.02, 0], [0.2, 0.19, 0, -0.05, 0, 0.2, 0.08], [0.265, 0.3, 0.02, -0.42, 0, 0.8, 0.3], [0.275, 0.1, -0.12, -0.3, 0.09, 0.5, 0.35], [0.43, 0.135, -0.035, -0.03, 0.02, 0.22, 0.12], [0.52, 0.098, -0.002, -0.002, 0.002, 0.04, 0.01], [0.585, 0.062, 0, 0, 0, 0, 0], [0.61, 0.054, 0, 0, 0, 0, 0], [0.645, 0, 0, 0, 0, 0, 0]]),
      left: at(k, [[0, 'home', 0], [0.05, 'home', 0.3], [0.2, 'pouch', 0.5], [0.268, 'pouch', 0.2], [0.275, 'mag', 0], [0.59, 'mag', 0], [0.615, 'tap', 0.3], [0.645, 'tap', 0], [0.7, 'tap', 0.15]]),
      events: [[0.12 * k, 'magOut'], [0.57 * k, 'magSlide'], [0.638 * k, 'magIn']]
    };
    if (!empty) { t.left.push([0.9, 'home', 0]); return t; }
    return finish(t, { left: [[0.77, 'home', 0.1], [0.8, 'home', 0], [1, 'home', 0]], slide: [0, 1, 0.8, 1, 0.812, 0], gun: [[0.76, -0.03, 0.044, 0.045, 0.22, 0.1, -0.16], [0.8, -0.028, 0.042, 0.045, 0.2, 0.09, -0.12], [0.825, -0.026, 0.028, 0.03, 0.11, 0.07, -0.05], [1, 0, 0, 0, 0, 0, 0]], events: [[0.805, 'boltFwd']] });
  },
  // heavier slides: turned in towards the chest, taken from above and pulled back by hand
  sling(empty) {
    const t = TIMELINES.pistol(empty);
    if (!empty) return t;
    const q = (r) => r.map((x) => [x[0] * 0.9, ...x.slice(1)]), keep = 0.72 * 0.86 * 0.9;
    t.gun = q(t.gun).filter((r) => r[0] <= keep + 1e-6); t.mag = q(t.mag); t.left = q(t.left).filter((r) => r[0] < 0.55); t.events = t.events.slice(0, 3).map(([a, b]) => [a * 0.9, b]); t.hideMag = t.hideMag.map((a) => a * 0.9); t.seat *= 0.9; t.pull *= 0.9;
    return finish(t, { left: [[0.7, 'slide', 0.6], [0.735, 'slide', 0], [0.79, 'slide', 0], [0.805, 'slide', 0.9], [0.94, 'home', 0]], slide: [0, 1, 0.74, 1, 0.785, 1.14, 0.797, 1.14, 0.815, 0], gun: [[0.7, -0.05, 0.03, 0.06, 0.12, 0.46, -0.1], [0.74, -0.05, 0.026, 0.055, 0.1, 0.48, -0.06], [0.79, -0.044, 0.024, 0.08, 0.13, 0.46, -0.1], [0.82, -0.044, 0.022, 0.03, 0.03, 0.4, -0.02], [1, 0, 0, 0, 0, 0, 0]], events: [[0.75, 'boltBack'], [0.8, 'boltFwd']] });
  },
  // magazine through the grip on a small submachine gun: same hands, but a handle on top
  gripmag(empty) {
    const t = TIMELINES.pistol(false);
    if (!empty) return t;
    const q = (r) => r.map((x) => [x[0] * 0.86, ...x.slice(1)]);
    t.k = 0.86; t.gun = q(t.gun.slice(0, -2)); t.mag = q(t.mag); t.left = q(t.left.slice(0, -1)); t.events = t.events.map(([a, b]) => [a * 0.86, b]); t.hideMag = t.hideMag.map((a) => a * 0.86); t.seat *= 0.86; t.pull *= 0.86;
    return finish(t, { rackRot: 'over', left: [[0.73, 'rack', 0.4], [0.755, 'rack', 0], [0.81, 'rack', 0], [0.825, 'rack', 0.9], [0.95, 'home', 0]], charge: [0.755, 0, 0.8, 1, 0.812, 1, 0.832, 0], gun: [[0.73, -0.04, 0.03, 0.03, 0.12, 0.1, 0.12], [0.8, -0.034, 0.022, 0.055, 0.1, 0.08, 0.16], [0.84, -0.034, 0.024, 0.015, 0.05, 0.06, 0.06], [1, 0, 0, 0, 0, 0, 0]], events: [[0.765, 'boltBack'], [0.82, 'boltFwd']] });
  },
  // flat magazine on top of the receiver: hinged up at the back, lifted away over the shoulder
  topmag(empty) {
    const k = empty ? 0.8 : 1;
    const t = {
      k, seat: 0.7 * k, pull: -1, hideMag: [0.36 * k, 0.385 * k],
      gun: at(k, [[0, 0, 0, 0, 0, 0, 0], [0.12, -0.03, 0.0, 0.0, 0.06, -0.12, 0.2], [0.2, -0.034, -0.012, 0.0, -0.02, -0.14, 0.28], [0.27, -0.034, -0.02, 0.004, -0.05, -0.16, 0.3], [0.4, -0.024, -0.03, 0.0, 0.02, -0.08, 0.16], [0.54, -0.034, -0.014, 0.004, -0.03, -0.14, 0.26], [0.66, -0.034, -0.012, 0.004, -0.02, -0.12, 0.24], [0.71, -0.032, -0.034, 0.004, -0.09, -0.1, 0.2], [0.78, -0.026, -0.01, 0.0, 0.0, -0.06, 0.12]]),
      mag: at(k, [[0, 0, 0, 0, 0, 0, 0], [0.18, 0, 0, 0, 0, 0, 0], [0.215, 0, 0, 0.008, 0.006, -0.12, 0], [0.265, 0, -0.03, 0.05, 0.05, -0.3, 0.16], [0.355, 0, -0.26, -0.24, 0.16, -0.5, 0.7], [0.39, 0, -0.26, -0.24, 0.16, -0.5, 0.7], [0.52, 0, -0.03, 0.06, 0.03, -0.26, 0.14], [0.6, 0, -0.002, 0.022, 0.006, -0.13, 0.02], [0.655, 0, 0, 0.012, 0.002, -0.08, 0], [0.7, 0, 0, 0, 0, 0, 0]]),
      left: at(k, [[0, 'home', 0], [0.035, 'home', 0], [0.145, 'mag', 0.7], [0.18, 'mag', 0], [0.7, 'mag', 0], [0.74, 'mag', 0.6]]),
      events: [[0.2 * k, 'magOut'], [0.62 * k, 'magSlide'], [0.692 * k, 'magIn']]
    };
    if (!empty) { t.left.push([0.93, 'home', 0]); t.gun.push([1, 0, 0, 0, 0, 0, 0]); return t; }
    return finish(t, { rackRot: 'side', left: [[0.7, 'rack', 0.4], [0.725, 'rack', 0], [0.8, 'rack', 0], [0.815, 'rack', 0.9], [0.95, 'home', 0]], charge: [0.725, 0, 0.785, 1, 0.8, 1, 0.825, 0], gun: [[0.72, -0.03, 0.02, 0.0, 0.14, -0.12, -0.2], [0.79, -0.022, 0.016, 0.03, 0.12, -0.09, -0.26], [0.83, -0.024, 0.018, -0.008, 0.12, -0.08, -0.16], [1, 0, 0, 0, 0, 0, 0]], events: [[0.735, 'boltBack'], [0.812, 'boltFwd']] });
  },
  // magazine sticks out to the left: pulled straight out sideways, then the handle on the right
  sidemag(empty) {
    const k = empty ? 0.8 : 1;
    const t = {
      k, seat: 0.7 * k, pull: -1, hideMag: [0.355 * k, 0.38 * k],
      gun: at(k, [[0, 0, 0, 0, 0, 0, 0], [0.12, -0.02, 0.03, 0.0, 0.14, -0.06, 0.24], [0.19, -0.014, 0.036, 0.0, 0.16, -0.02, 0.3], [0.23, -0.034, 0.03, 0.0, 0.14, -0.1, 0.22], [0.38, -0.02, 0.014, 0.0, 0.08, -0.04, 0.1], [0.54, -0.02, 0.034, 0.0, 0.16, -0.05, 0.28], [0.66, -0.026, 0.034, 0.0, 0.16, -0.08, 0.27], [0.71, -0.002, 0.034, 0.0, 0.14, 0.03, 0.32], [0.78, -0.016, 0.022, 0.0, 0.1, -0.02, 0.16]]),
      mag: at(k, [[0, 0, 0, 0, 0, 0, 0], [0.18, 0, 0, 0, 0, 0, 0], [0.205, 0, -0.02, 0, 0, 0, 0], [0.26, 0, -0.1, -0.02, 0.02, 0.1, 0.16], [0.35, 0, -0.2, -0.36, 0.14, 0.3, 0.9], [0.385, 0, -0.2, -0.36, 0.14, 0.3, 0.9], [0.52, 0, -0.1, -0.03, 0.02, 0.06, 0.2], [0.6, 0, -0.05, -0.002, 0.002, 0.0, 0.03], [0.65, 0, -0.03, 0, 0, 0, 0], [0.7, 0, 0, 0, 0, 0, 0]]),
      left: at(k, [[0, 'home', 0], [0.035, 'home', 0], [0.145, 'mag', 0.7], [0.18, 'mag', 0], [0.7, 'mag', 0], [0.745, 'mag', 0.6]]),
      events: [[0.19 * k, 'magOut'], [0.62 * k, 'magSlide'], [0.692 * k, 'magIn']]
    };
    if (!empty) { t.left.push([0.93, 'home', 0]); t.gun.push([1, 0, 0, 0, 0, 0, 0]); return t; }
    return finish(t, { left: [[0.72, 'home', 0], [1, 'home', 0]], right: [[0, 'home', 0], [0.62, 'home', 0], [0.735, 'rack', 0.4], [0.76, 'rack', 0], [0.835, 'rack', 0], [0.852, 'rack', 0.8], [0.96, 'home', 0]], charge: [0.755, 0, 0.82, 1, 0.835, 1, 0.862, 0], gun: [[0.74, -0.06, 0.02, 0.0, 0.14, 0.12, 0.26], [0.82, -0.055, 0.016, 0.03, 0.12, 0.08, 0.4], [0.87, -0.05, 0.014, -0.004, 0.11, 0.05, 0.22], [1, 0, 0, 0, 0, 0, 0]], events: [[0.77, 'boltBack'], [0.848, 'boltFwd']] });
  },
  tec(empty) { const t = TIMELINES.left(empty); return t; },
  // open the cover, change the ammunition box, lay the belt, close up
  belt(empty) {
    const L = [[0, 'home', 0], [0.07, 'cover', 0.5], [0.09, 'cover', 0], [0.165, 'cover', 0.1], [0.25, 'mag', 0.7], [0.28, 'mag', 0], [0.4, 'mag', 0], [0.405, 'pouch', 0.2], [0.43, 'pouch', 0.2], [0.445, 'mag', 0], [0.585, 'mag', 0], [0.61, 'mag', 0.6], [0.66, 'belt', 0], [0.725, 'belt', 0], [0.775, 'cover', 0.5], [0.82, 'coverTop', 0.8], [0.85, 'coverTop', 0.9]];
    const t = {
      k: 1, seat: 0.575, pull: 0.29, hideMag: [0.4, 0.44], magRot: 'box', beltBox: true, left: L,
      gun: [[0, 0, 0, 0, 0, 0, 0], [0.08, -0.04, 0.02, 0.0, 0.08, -0.04, 0.06], [0.16, -0.05, 0.0, 0.0, 0.03, -0.03, 0.1], [0.28, -0.045, 0.05, -0.01, 0.2, -0.04, -0.3], [0.36, -0.045, 0.06, -0.01, 0.18, -0.04, -0.28], [0.5, -0.045, 0.048, -0.01, 0.18, -0.02, -0.24], [0.575, -0.045, 0.056, -0.01, 0.2, -0.04, -0.3], [0.68, -0.055, -0.002, -0.01, 0.0, -0.02, 0.1], [0.78, -0.05, 0.002, -0.01, 0.02, -0.02, 0.08], [0.83, -0.05, -0.014, -0.006, -0.03, -0.02, 0.06]],
      mag: [[0, 0, 0, 0, 0, 0, 0], [0.285, 0, 0, 0, 0, 0, 0], [0.315, 0.012, 0, 0, 0, 0.12, 0], [0.35, 0.07, -0.02, -0.01, 0, 0.2, 0.1], [0.4, 0.1, -0.13, -0.3, 0.12, 0.4, 0.25], [0.44, 0.1, -0.13, -0.3, 0.12, 0.4, 0.25], [0.525, 0.07, -0.015, -0.01, 0, 0.14, 0.06], [0.56, 0.024, 0, 0, 0, 0.05, 0], [0.58, 0, 0, 0, 0, 0, 0]],
      cover: [0.085, 0, 0.165, 1.22, 0.765, 1.22, 0.808, 0], beltHide: [0.24, 0.655],
      events: [[0.09, 'latch'], [0.155, 'coverOpen'], [0.29, 'boxOff'], [0.575, 'boxOn'], [0.67, 'belt'], [0.72, 'belt'], [0.808, 'coverClose']]
    };
    if (!empty) { t.left.push([0.97, 'home', 0]); t.gun.push([1, 0, 0, 0, 0, 0, 0]); return t; }
    t.left.push([0.93, 'home', 0]);
    t.right = [[0, 'home', 0], [0.8, 'home', 0], [0.865, 'rack', 0.4], [0.88, 'rack', 0], [0.92, 'rack', 0], [0.93, 'rack', 0.8], [0.985, 'home', 0]];
    t.charge = [0.878, 0, 0.915, 1, 0.922, 1, 0.945, 0]; t.events.push([0.89, 'boltBack'], [0.935, 'boltFwd']);
    t.gun.push([0.88, -0.055, 0.01, 0.0, 0.08, 0.06, 0.2], [0.92, -0.045, 0.006, 0.03, 0.06, 0.04, 0.24], [1, 0, 0, 0, 0, 0, 0]);
    return t;
  },
  // swing out the cylinder, dump the brass muzzle-up, drop in a speed loader, flick shut
  revolver() {
    return {
      k: 1, seat: 0.7, pull: -1, hideMag: null, left: [[0, 'home', 0], [0.06, 'home', 0], [0.13, 'cyl', 0.4], [0.18, 'cyl', 0.5], [0.24, 'rod', 0.6], [0.3, 'rod', 0.1], [0.34, 'rod', 0.4], [0.44, 'pouch', 0.5], [0.48, 'loader', 0.1], [0.7, 'loader', 0.05], [0.74, 'loader', 0.6], [0.82, 'cyl', 0.7], [0.875, 'cyl', 0.7], [0.97, 'home', 0]],
      gun: [[0, 0, 0, 0, 0, 0, 0], [0.12, -0.04, 0.02, -0.01, 0.12, 0.12, -0.12], [0.19, -0.045, 0.02, -0.01, 0.2, 0.16, 0.2], [0.27, -0.04, 0.05, 0.01, 0.95, 0.1, 0.26], [0.305, -0.04, 0.034, 0.012, 1.02, 0.1, 0.28], [0.35, -0.04, 0.045, 0.01, 0.9, 0.1, 0.24], [0.48, -0.06, 0.085, -0.05, -0.1, 0.24, 0.12], [0.7, -0.06, 0.085, -0.05, -0.12, 0.26, 0.14], [0.79, -0.05, 0.05, -0.02, 0.08, 0.16, 0.2], [0.845, -0.035, 0.012, 0, 0.12, 0.08, -0.14], [0.9, -0.02, 0.01, 0, 0.1, 0.04, 0.05], [1, 0, 0, 0, 0, 0, 0]],
      crane: [0.13, 0, 0.19, 1.72, 0.8, 1.72, 0.85, 0], eject: [0.27, 0.31], loader: [[0.46, -0.1, -0.36, 0.16], [0.6, -0.01, 0.0, 0.05], [0.7, 0, 0, 0.0], [0.745, 0, 0, 0.002], [0.8, -0.03, -0.12, 0.09], [0.84, -0.06, -0.4, 0.12]],
      events: [[0.135, 'cylOpen'], [0.285, 'rod'], [0.3, 'brass'], [0.69, 'loader'], [0.73, 'latch'], [0.845, 'cylClose']]
    };
  },
  // stripper clip pushed down into an open action
  clip(empty, m) {
    const bolt = !!m.bolt, hold = [0.1, 0, 0.2, 1, 0.82, 1, 0.9, 0];
    return {
      k: 1, seat: 0.6, pull: -1, hideMag: null, clip: true, left: [[0, 'home', 0], [0.17, 'home', 0], [0.33, 'pouch', 0.5], [0.37, 'clip', 0.1], [0.56, 'clip', 0.1], [0.72, 'clip', 0.15], [0.76, 'clip', 0.7], [0.9, 'home', 0]],
      right: [[0, 'home', 0], [0.02, 'home', 0], [0.09, bolt ? 'bolt' : 'rack', 0.4], [0.11, bolt ? 'bolt' : 'rack', 0], [0.21, bolt ? 'bolt' : 'rack', 0], [0.3, 'home', 0], [0.68, 'home', 0], [0.79, bolt ? 'bolt' : 'rack', 0.4], [0.81, bolt ? 'bolt' : 'rack', 0], [bolt ? 0.92 : 0.85, bolt ? 'bolt' : 'rack', 0.1], [0.985, 'home', 0]],
      charge: hold, bolt: bolt ? [0.1, 0.2, 0.82, 0.92] : null,
      gun: [[0, 0, 0, 0, 0, 0, 0], [0.1, -0.03, -0.012, 0.01, 0.08, 0.02, 0.18], [0.2, -0.028, -0.018, 0.035, 0.06, 0.02, 0.22], [0.36, -0.06, -0.03, 0.02, -0.04, -0.06, 0.16], [0.58, -0.06, -0.026, 0.02, -0.02, -0.06, 0.16], [0.7, -0.06, -0.05, 0.02, -0.06, -0.06, 0.18], [0.76, -0.055, -0.034, 0.02, -0.02, -0.05, 0.18], [0.83, -0.03, -0.018, 0.03, 0.06, 0.02, 0.22], [0.92, -0.024, -0.012, 0.005, 0.06, 0.02, 0.18], [1, 0, 0, 0, 0, 0, 0]],
      // some rifles swallow the clip whole, the others only the rounds from it
      loader: [[0.36, -0.12, -0.28, 0.12], [0.5, -0.02, 0.07, 0.02], [0.58, 0, 0.0, 0], ...(m.clipH ? [[0.75, 0, 0, 0], [0.79, 0.05, 0.1, 0.03], [0.84, 0.16, 0.02, 0.05]] : [[0.63, 0, -0.012, 0], [0.71, 0, -0.05, 0], [0.84, 0, -0.05, 0]])],
      events: [[0.12, 'boltBack'], [0.57, 'clipIn'], [0.66, 'clipPush'], [0.7, 'clipPush'], [0.77, 'clipOut'], [0.89, 'boltFwd']]
    };
  },
  // detachable magazine, then run the bolt with the firing hand
  boltmag(empty) {
    const t = magTimeline({ empty: true, cut: empty ? 0.8 : 1, held: true });
    if (!empty) { t.gun.push([1, 0, 0, 0, 0, 0, 0]); t.left.push([0.745, 'mag', 0.6], [0.93, 'home', 0]); return t; }
    return finish(t, { left: [[0.62, 'mag', 0.6], [0.72, 'home', 0], [1, 'home', 0]], right: [[0, 'home', 0], [0.62, 'home', 0], [0.735, 'bolt', 0.4], [0.75, 'bolt', 0], [0.93, 'bolt', 0], [0.99, 'home', 0]], bolt: [0.75, 0.83, 0.85, 0.93], gun: [[0.73, -0.03, -0.012, 0.015, 0.08, 0.04, 0.22], [0.83, -0.026, -0.016, 0.04, 0.05, 0.04, 0.28], [0.92, -0.024, -0.012, 0.008, 0.06, 0.03, 0.2], [1, 0, 0, 0, 0, 0, 0]], events: [[0.765, 'boltBack'], [0.91, 'boltFwd']] });
  }
};

const cache = new Map();
export function timeline(m, empty) {
  const key = m.reload + (empty ? 1 : 0) + (m.bolt ? 'b' : '');
  if (!cache.has(key)) cache.set(key, (TIMELINES[m.reload] || TIMELINES.ar)(empty, m));
  return cache.get(key);
}

// ---------------------------------------------------------------- evaluation
export const newPose = () => ({ gun: [0, 0, 0, 0, 0, 0], left: { pos: V(), rot: new THREE.Quaternion(), pose: new Float32Array(21), on: false }, right: { pos: V(), rot: new THREE.Quaternion(), pose: new Float32Array(21), on: false }, c: { charge: 0, cyl: V(), magRot: null, rackRot: null } });

// turn-bolt cycle on [start, back, forward, end]: lift, pull, push, drop
export function boltCycle(m, p, [a, b, c, d]) {
  const s = (b - a) * 0.38, e = (d - c) * 0.38;
  const lift = track(p, [a, 0, a + s, 1, d - e, 1, d, 0]), pull = track(p, [a + s, 0, b, 1, c, 1, d - e, 0]);
  m.bolt.rotation.z = lift * 1.05; m.bolt.position.z = m.boltHome.z + pull * m.travel;
}

// poses the whole gun for a magazine-style reload at progress p
export function reloadPose(m, p, empty, o) {
  const t = timeline(m, empty), c = o.c;
  rows(p, t.gun, o.gun);
  // weight: a short dip when the magazine lets go, a knock when it seats
  if (t.pull > 0) { const d = bump(p, t.pull + 0.03, 0.025); o.gun[1] -= d * 0.008; o.gun[3] -= d * 0.05; }
  const knock = bump(p, t.seat + 0.008, 0.014), ring = bump(p, t.seat + 0.045, 0.02);
  o.gun[1] += knock * 0.014 - ring * 0.005; o.gun[3] += knock * 0.045 - ring * 0.018; o.gun[5] += ring * 0.02;
  c.charge = t.charge ? track(p, t.charge) : 0; c.magRot = t.magRot || null; c.rackRot = t.rackRot || null;
  if (m.charge && t.charge) m.charge.position.z = m.chargeHome.z + c.charge * m.travel;
  if (t.bolt && m.bolt) boltCycle(m, p, t.bolt);
  if (m.slide && t.slide) m.slide.position.z = track(p, t.slide) * m.slideTravel;
  if (m.cover && t.cover) m.cover.rotation.x = track(p, t.cover);
  if (m.belt && t.beltHide) { m.belt.visible = p < t.beltHide[0] ? !empty : p > t.beltHide[1]; m.belt.position.x = p > t.beltHide[1] ? -0.03 * (1 - track(p, [t.beltHide[1], 0, 0.725, 1])) : 0; }
  if (m.crane && t.crane) {
    m.crane.rotation.z = track(p, t.crane);
    c.cyl.copy(m.cylinderHome).applyAxisAngle(_b.set(0, 0, 1), m.crane.rotation.z).add(m.crane.position);
    const e = clamp01((p - t.eject[0]) / (t.eject[1] - t.eject[0])), fall = clamp01((p - t.eject[1]) / 0.09);
    m.rounds.visible = p < t.eject[1] + 0.085 || p > t.seat;
    m.rounds.position.z = p > t.seat ? 0 : soft(e) * 0.022 + fall * (0.05 + fall * 0.5);
    m.cylinder.rotation.z = p > t.seat + 0.05 ? 0 : p * 1.3;
  }
  if (t.loader) {
    const r = rows(p, t.loader, _m), base = m.crane ? _a.copy(c.cyl).setZ(m.magHome.z - 0.03) : _a.copy(m.magHome);
    m.mag.position.set(base.x + r[0], base.y + r[1], base.z + r[2]);
    m.mag.rotation.set(m.crane ? 0 : clamp01((p - 0.77) * 12) * 1.4, 0, m.crane ? 0.4 * clamp01((p - t.seat) * 25) : 0);
    if (t.clip || m.crane) for (const q of m.magRounds) q.visible = p < (t.clip ? 0.715 : t.seat + 0.02);
    // the thumb strips the rounds down out of the clip; the empty clip stays put until it is flicked away
    if (t.clip && m.clipH) { c.press = track(p, [0.6, 0, 0.645, 0.4, 0.665, 0.42, 0.712, 1]); for (const q of m.magRounds) q.position.y = -c.press * m.clipH; }
    m.mag.visible = p > t.loader[0][0] && p < t.loader[t.loader.length - 1][0];
  } else {
    const r = rows(p, t.mag, _m), lean = m.magHomeRot.x;
    _off.set(r[1], r[2] - Math.cos(lean) * r[0], r[3] - Math.sin(lean) * r[0]);
    m.mag.position.copy(m.magHome).add(_off); m.mag.rotation.set(lean + r[4], 0, r[5]);
    m.mag.visible = p < t.hideMag[0] || p > t.hideMag[1];
    if (empty && !t.beltBox) for (const q of m.magRounds) q.visible = p > t.hideMag[0];
  }
  hand(m, t.left, p, c, o.left, place); o.left.on = true;
  if (t.right) { hand(m, t.right, p, c, o.right, placeR, 0.018); o.right.on = true; } else o.right.on = false;
}

// shell-by-shell loading. e: how far the gun is turned over, q: progress of the current shell (-1: none)
export function shellPose(m, e, q, o) {
  const brk = m.reload === 'break', c = o.c, g = o.gun;
  c.charge = 0; o.left.on = true; o.right.on = false;
  if (brk) { g[0] = -0.07 * e; g[1] = 0.05 * e; g[2] = -0.05 * e; g[3] = 0.16 * e; g[4] = 0.1 * e; g[5] = -0.12 * e; m.barrels.rotation.x = -0.62 * e; }
  else { g[0] = -0.03 * e; g[1] = 0.06 * e; g[2] = -0.01 * e; g[3] = 0.26 * e; g[4] = -0.04 * e; g[5] = -0.8 * e; }
  m.mag.visible = false;
  const home = brk ? 'barrels' : 'home';
  if (q < 0) { hand(m, [[0, home, 0]], 0, c, o.left, place); return; }
  // fetch a shell from the belt, line it up, thumb it home
  const at0 = brk ? V().set(0, 0.024, 0.036).applyAxisAngle(_b.set(1, 0, 0), m.barrels.rotation.x).add(m.barrels.position) : m.magHome;
  const push = track(q, [0, 0, 0.52, 0, 0.8, 1]), near = track(q, [0.12, 0, 0.5, 1]);
  const dir = brk ? _b.set(0, 0, -1).applyAxisAngle(_a.set(1, 0, 0), m.barrels.rotation.x) : _b.set(0, 0.35, -0.94);
  m.mag.position.copy(at0).addScaledVector(dir, push * 0.05 - 0.05);
  m.mag.position.x -= (1 - near) * 0.07; m.mag.position.y -= (1 - near) * 0.2; m.mag.position.z += (1 - near) * 0.05;
  m.mag.rotation.set((brk ? m.barrels.rotation.x : 0.35) + (1 - near) * 0.5, 0, 0);
  m.mag.visible = q > 0.08 && q < 0.8;
  hand(m, [[0, 'shell', 0.4], [0.12, 'shell', 0], [0.78, 'shell', 0.15], [1, 'shell', 0.4]], q, c, o.left, place);
  const k = bump(q, 0.76, 0.06); g[1] += k * 0.007; g[3] += k * 0.03; g[5] -= k * 0.02;
}

// right hand working a turn bolt between shots; b: 0..1 through the cycle
export function boltHandPose(m, b, o) { hand(m, [[0, 'home', 0], [0.16, 'bolt', 0.3], [0.2, 'bolt', 0], [0.8, 'bolt', 0], [0.98, 'home', 0]], b, o.c, o.right, placeR, 0.012); o.right.on = true; }

// support hand on its way to or from the gun; k: 0 on the gun, 1 down at the belt
export function awayPose(m, k, o) { hand(m, [[0, 'home', 0], [1, 'away', 0.3]], k, o.c, o.left, place); o.left.on = true; }

// Emotes: short moves a soldier makes in the lobby and on the winners' stage. Each one says where the hands, hips and head are
// at a given second; the gun waits on the back meanwhile. Body space: x to the right, y up, -z ahead.
import * as THREE from 'three';
import { B } from './soldier.js';
import { frozenHand, handQuat, POSES } from './hands.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), ONE = V(1, 1, 1), ease = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const { sin, cos, abs, PI } = Math;
const like = (base, first, thumb) => { const p = Float32Array.from(POSES[base]); if (first) p.set(POSES[first].slice(0, 4), 0); if (thumb) p.set(thumb, p.length - 5); return p; };
const HANDS = { ...POSES, point: like('fist', 'flat'), thumb: like('fist', null, [-34, -26, 0, -6, -10]) };
const both = (f) => ({ R: f(1), L: f(-1) });
const HIP = { at: [-0.27, 1.03, 0.0], to: [0.75, -0.55, -0.35], palm: [0.55, 0.3, 0.75], hand: 'flat', pole: [-1, 0.1, 0.55] };

// name, seconds, picture, and the move itself
export const EMOTES = {
  salute: { name: 'Salute', secs: 2.6, move: () => ({ R: { at: [0.215, 1.69, -0.105], to: [-0.72, 0.52, -0.12], palm: [-0.35, -0.75, -0.55], hand: 'flat', pole: [1, -0.25, 0.15] }, chest: [0.06, 0, 0], head: [0.04, 0, 0] }) },
  wave: { name: 'Wave', secs: 2.8, move: (t) => ({ R: { at: [0.36 + sin(t * 9) * 0.05, 1.83, -0.12], to: [sin(t * 9) * 0.55, 1, -0.05], palm: [0, 0.05, -1], hand: 'open', pole: [1, -0.7, 0.1] }, head: [0.03, -0.1, sin(t * 2) * 0.06], chest: [0, 0, -0.03] }) },
  clap: { name: 'Clap', secs: 3, move: (t) => { const o = abs(sin(t * 11)) * 0.13; return { ...both((s) => ({ at: [s * (0.052 + o), 1.33 + (s > 0 ? 0.012 : -0.012), -0.33], to: [-s * 0.16, 0.75, -0.66], palm: [-s, 0.05, 0], hand: 'flat', pole: [s, -0.9, 0.2] })), chest: [-0.03, 0, 0], head: [0.02, 0, sin(t * 3) * 0.04] }; } },
  thumbs: { name: 'Thumbs up', secs: 2.4, move: (t) => ({ R: { at: [0.17, 1.34 + sin(Math.min(1, t * 2.4) * PI) * 0.04, -0.40], to: [-0.05, 0.05, -1], palm: [-1, 0, 0], hand: 'thumb', pole: [0.7, -1, 0.2] }, head: [ease(0.4, 0.7, t) * 0.10 - ease(0.8, 1.1, t) * 0.10, 0, 0.05] }) },
  point: { name: 'Point', secs: 2.4, move: () => ({ R: { at: [0.15, 1.50, -0.47], to: [-0.06, 0.04, -1], palm: [-0.8, -0.6, 0], hand: 'point', pole: [0.8, -0.8, 0.2] }, L: HIP, chest: [0, 0.18, 0], head: [0, -0.10, 0] }) },
  shrug: { name: 'Shrug', secs: 2.4, move: (t) => { const u = ease(0.15, 0.5, t) * (1 - ease(1.5, 1.9, t)); return { ...both((s) => ({ at: [s * 0.40, 1.16 + u * 0.13, -0.27], to: [s * 0.62, 0.12, -0.78], palm: [-s * 0.12, 1, 0.1], hand: 'open', pole: [s * 0.6, -1, 0.4] })), head: [0.05, 0, u * 0.24], chest: [-0.05 * u, 0, 0] }; } },
  flex: { name: 'Flex', secs: 3, move: (t) => { const u = 0.5 - cos(t * 5.2) * 0.5; return { ...both((s) => ({ at: [s * (0.43 - u * 0.10), 1.80 + u * 0.03, -0.07], to: [-s * (0.22 + u * 0.20), 0.95, 0.08], palm: [-s * 0.5, -0.1, 0.8], hand: 'fist', pole: [s, 0.10, 0] })), chest: [0.08, 0, sin(t * 2.6) * 0.07], head: [0.02, sin(t * 2.6) * 0.4, 0] }; } },
  bow: { name: 'Take a bow', secs: 3.2, move: (t) => { const u = ease(0.25, 0.9, t) * (1 - ease(2.0, 2.7, t)); return { R: { at: [-0.02, 1.17 - u * 0.06, -0.20 - u * 0.20], to: [-1, 0.02, -0.1], palm: [0, -0.1 - u * 0.8, 1 - u * 0.4], hand: 'flat', pole: [1, -0.4, 0.1] }, L: { at: [-0.46, 1.16 + u * 0.10, 0.10 + u * 0.12], to: [-0.85, -0.35, 0.3], palm: [0, -0.8, -0.6], hand: 'open', pole: [-0.4, -1, 0.8] }, torso: [-0.62 * u, 0, 0], chest: [-0.28 * u, 0, 0], head: [-0.55 * u, 0, 0], hips: [0, -0.02 * u, 0.10 * u] }; } },
  groove: { name: 'Groove', secs: 4.8, move: (t) => { const b = t * 2 * PI * 1.05, d = sin(b), k = abs(cos(b)); return { ...both((s) => ({ at: [s * 0.30 + d * 0.06, 1.24 + s * d * 0.13, -0.30 - s * cos(b) * 0.08], to: [-s * 0.45, 0.35, -0.8], palm: [-s * 0.6, -0.8, 0], hand: 'fist', pole: [s, -0.55, 0.35] })), hips: [d * 0.085, -0.05 - k * 0.05, 0], turn: d * 0.16, torso: [0, -d * 0.10, d * 0.09], chest: [-0.04, -d * 0.16, d * 0.06], head: [sin(b * 2) * 0.08, d * 0.12, -d * 0.08] }; } },
  robot: { name: 'Robot', secs: 4.8, move: (t) => { const q = t / 0.6, i = Math.floor(q), f = ease(0, 0.22, q - i), v = (n) => [0, 1, 1, 0, 1, 0, 0, 1][((n % 8) + 8) % 8], a = v(i - 1) + (v(i) - v(i - 1)) * f, w = v(i + 2) + (v(i + 3) - v(i + 2)) * f, arm = (s, u) => ({ at: [s * 0.40, 1.42 + (u * 2 - 1) * 0.235, -0.13], to: [0, u * 2 - 1, -0.12], palm: [-s, 0, 0], hand: 'flat', pole: [s, 0.02, 0.25] }); return { R: arm(1, a), L: arm(-1, 1 - a), head: [0, (w * 2 - 1) * 0.5, 0], torso: [0, (a * 2 - 1) * 0.16, 0], hips: [(w * 2 - 1) * 0.03, -0.02, 0] }; } },
  guitar: { name: 'Air guitar', secs: 4.4, move: (t) => { const b = sin(t * 13), n = sin(t * 6.5); return { R: { at: [0.10 + b * 0.02, 1.07 + b * 0.10, -0.25], to: [-0.8, -0.35, -0.35], palm: [0.1, 0, 1], hand: 'pinch', pole: [1, -0.5, 0.35] }, L: { at: [-0.42, 1.38 + sin(t * 3) * 0.05, -0.27], to: [0.15, 0.92, -0.3], palm: [0.9, -0.1, 0.45], hand: 'hook', pole: [-0.7, -1, 0.1] }, hips: [0, -0.06 - abs(n) * 0.03, -0.03], torso: [0.10 + n * 0.05, 0.12, 0], chest: [0.08, 0, 0], head: [-0.10 + n * 0.24, -0.15, 0] }; } }
};
export const EMOTE_ORDER = Object.keys(EMOTES), STARTERS = EMOTE_ORDER.slice(0, 6);
export const myEmotes = (data) => EMOTE_ORDER.filter((id) => STARTERS.includes(id) || (data.items || []).includes('e-' + id));

const geos = new Map(), geoOf = (side, id, low) => { const k = id + side + low; let g = geos.get(k); if (!g) geos.set(k, g = frozenHand(side, { pose: HANDS[id] }, low ? 0.0078 : 0.0066)); return g; };
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _qi = new THREE.Quaternion(), _e = new THREE.Euler(), _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _p = V(), _w = V(), _pole = V();
const BACK_Q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0.55)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(PI / 2, 0, 0))).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, PI / 2)));

export function startEmote(rig, id) { if (!EMOTES[id]) return false; stopEmote(rig); rig.emote = { id, t: 0 }; return true; }
export function stopEmote(rig) { if (!rig.emote) return; rig.emote = null; rig.handR.geometry = rig.G.hands.R; rig.handL.geometry = rig.G.hands.L; }

// Call after rig.update(): bends the pose the soldier already has towards the emote.
export function emoteStep(rig, dt) {
  const E = rig.emote; if (!E) return; const M = EMOTES[E.id]; E.t += dt; if (E.t >= M.secs) { stopEmote(rig); return; }
  const k = ease(0, 0.34, E.t) * (1 - ease(M.secs - 0.38, M.secs, E.t)), P = M.move(E.t), b = rig.bones, hips = b[B.pelvis], g = rig.gun;
  const turn = (i, r) => { if (r) b[i].quaternion.multiply(_q.setFromEuler(_e.set(r[0] * k, r[1] * k, r[2] * k, 'YXZ'))); };
  // where the hands are now, holding the gun
  const hand = {}; for (const [n, h] of [['R', rig.handR], ['L', rig.handL]]) hand[n] = { p: h.position.clone().applyQuaternion(g.quaternion).add(g.position), q: g.quaternion.clone().multiply(h.quaternion) };
  if (P.hips || P.turn) {
    const d = P.hips || [0, 0, 0]; hips.position.x += d[0] * k; hips.position.y += d[1] * k; hips.position.z += d[2] * k; if (P.turn) hips.quaternion.multiply(_q.setFromEuler(_e.set(0, P.turn * k, 0)));
    for (const s of [-1, 1]) rig.leg(s, s * 0.135, 0.092, s * 0.13, 0, 0.14, s < 0 ? 0.12 : 0.5);
  }
  turn(B.torso, P.torso); turn(B.chest, P.chest); turn(B.head, P.head);
  const C = _m2.compose(hips.position, hips.quaternion, ONE); for (const i of [B.torso, B.chest]) C.multiply(_m.compose(b[i].position, b[i].quaternion, ONE));
  const cm = rig._cm.copy(C), cq = rig._cq.setFromRotationMatrix(C), bend = _qi.copy(cq);
  // the gun swings round the side and hangs on the back
  _p.set(0.03, 0.10, 0.235).applyMatrix4(cm); g.position.lerp(_p, k); g.position.x += sin(k * PI) * 0.34; g.position.z += sin(k * PI) * 0.05; g.quaternion.slerp(_q.copy(bend).multiply(BACK_Q), k);
  const inv = _q2.copy(g.quaternion).invert();
  for (const [n, side, h] of [['R', 1, rig.handR], ['L', -1, rig.handL]]) {
    const w = P[n] || { at: [side * 0.29, 0.94, -0.06], to: [side * 0.06, -1, -0.22], palm: [-side, 0, 0.1], hand: 'relaxed', pole: [side * 0.6, -0.4, 1] }; w.rot ||= handQuat(w.to, w.palm);
    _w.fromArray(w.at).lerpVectors(hand[n].p, _w, k); _q.copy(hand[n].q).slerp(w.rot, k); rig.arm(side, _w, cm, cq, _pole.fromArray(w.pole));
    h.position.copy(_w).sub(g.position).applyQuaternion(inv); h.quaternion.copy(inv).multiply(_q); h.visible = true; const geo = k > 0.45 ? geoOf(side, w.hand, rig.low) : rig.G.hands[n]; if (h.geometry !== geo) h.geometry = geo;
  }
  rig.handM.visible = false;
}

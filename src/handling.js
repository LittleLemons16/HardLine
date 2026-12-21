// How a gun feels in the hands: weight, inertia, recoil through the shoulder, footfalls,
// breathing and keeping the muzzle clear of walls. Everything is spring driven, so motions
// carry over into each other and settle instead of snapping.
import * as THREE from 'three';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const damp = (c, t, l, dt) => c + (t - c) * (1 - Math.exp(-l * dt));

// k: stiffness, c: damping. Stepped finely so slow frames cannot make it blow up.
class Spring {
  constructor(k, c) { this.k = k; this.c = c; this.x = 0; this.v = 0; }
  step(target, dt, m = 1) {
    const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n;
    for (let i = 0; i < n; i++) { this.v += ((target - this.x) * this.k / m - this.v * this.c / Math.sqrt(m)) * h; this.x += this.v * h; }
    return this.x;
  }
  reset(x = 0) { this.x = x; this.v = 0; }
}

// weight slows everything down; rise and push shape the recoil
const FEEL = {
  pistol: { mass: 0.62, rise: 1.75, push: 0.75, len: 0.35, roll: 1.1 },
  smg: { mass: 0.82, rise: 0.8, push: 0.85, len: 0.7, roll: 1.1 },
  ar: { mass: 1, rise: 1, push: 1, len: 1, roll: 1 },
  marksman: { mass: 1.18, rise: 1.15, push: 1.1, len: 1.1, roll: 0.8 },
  shotgun: { mass: 1.12, rise: 1.25, push: 1.2, len: 1.05, roll: 0.8 },
  sniper: { mass: 1.4, rise: 1.2, push: 1.25, len: 1.2, roll: 0.6 },
  lmg: { mass: 1.6, rise: 0.75, push: 1.15, len: 1.1, roll: 1.2 }
};
// push given to the gun by each moment of a reload: [y, z, pitch, yaw, roll, view]
const CUES = {
  magOut: [-0.10, 0, -0.7, 0.15, 0.55, 0.5], boxOff: [0.12, 0, 0.5, 0, 0.5, 0.5], magSlide: [0.03, 0, 0.2, -0.1, -0.2, 0.2], magIn: [0.26, 0, 1.35, -0.2, -0.75, 1], boxOn: [0.2, 0, 0.8, 0, -0.6, 1],
  slap: [0.16, 0, 0.8, 0.3, -0.5, 0.7], boltBack: [0, 0.2, 0.5, -0.35, 0.5, 0.4], boltFwd: [0.02, -0.26, -0.8, 0.2, -0.4, 0.8], coverOpen: [-0.05, 0, -0.3, 0, 0.3, 0.3], coverClose: [-0.2, 0, -1.0, 0, 0.3, 0.9],
  cylOpen: [-0.03, 0, 0.2, -0.3, 0.5, 0.3], cylClose: [0.05, 0, 0.3, 0.5, -0.9, 0.7], rod: [-0.12, 0.05, -0.5, 0, 0, 0.4], loader: [-0.1, -0.08, -0.4, 0, 0.2, 0.4], clipIn: [-0.12, 0, -0.5, 0, 0, 0.4], clipPush: [-0.12, 0, -0.5, 0, 0.1, 0.4], shell: [0.09, -0.05, 0.4, 0, -0.35, 0.3]
};

export class Handling {
  constructor() {
    this.yaw = new Spring(120, 13); this.pitch = new Spring(130, 14);
    this.mx = new Spring(70, 11); this.my = new Spring(90, 12); this.mz = new Spring(70, 11); this.tilt = new Spring(60, 10);
    this.kz = new Spring(240, 21); this.kp = new Spring(250, 19); this.ky = new Spring(230, 17); this.kr = new Spring(230, 15);
    // free impulses: hits on the gun from working it, footfalls, landing
    this.iy = new Spring(190, 15); this.iz = new Spring(200, 16); this.ip = new Spring(170, 13); this.iw = new Spring(160, 13); this.ir = new Spring(170, 12);
    this.view = new Spring(90, 11); this.viewRoll = new Spring(80, 10);
    this.work = Array.from({ length: 6 }, (_, i) => new Spring(i < 3 ? 330 : 300, i < 3 ? 28 : 25));
    this.springs = Object.values(this).filter((s) => s instanceof Spring).concat(this.work);
    this.wall = 0; this.crouch = 0; this.sustain = 0; this.idle = 0; this.regrip = 0; this.nextFidget = 7; this.finger = 0;
    this.lastYaw = null; this.lastPitch = 0; this.step = 0; this.t = Math.random() * 50; this.wasAds = false;
    this.pos = new THREE.Vector3(); this.rot = [0, 0, 0];
    this._o = new THREE.Vector3(); this._d = new THREE.Vector3();
  }
  reset() { for (const s of this.springs) s.reset(); this.lastYaw = null; this.wall = this.sustain = this.idle = this.regrip = 0; }

  shot(d, cat, ads) {
    const f = FEEL[cat] || FEEL.ar, k = Math.pow(d.kick, 0.8), hip = 1 - ads, r = () => Math.random() - 0.5;
    this.kz.v += 0.85 * k * f.push * (0.75 + 0.25 * hip);
    this.kp.v += 1.55 * k * f.rise * (0.22 + 0.78 * hip) * (0.85 + Math.random() * 0.3);
    this.ky.v += r() * 1.0 * k * (0.15 + 0.85 * hip);
    this.kr.v += (r() * 2.2 + 0.35) * k * f.roll * (0.3 + 0.7 * hip);
    this.sustain = Math.min(1, this.sustain + 0.13);
    this.idle = 0;
  }
  cue(name, strength = 1) {
    const c = CUES[name]; if (!c) return;
    const s = strength * (0.85 + Math.random() * 0.3);
    this.iy.v += c[0] * s; this.iz.v += c[1] * s; this.ip.v += c[2] * s; this.iw.v += c[3] * s; this.ir.v += c[4] * s;
    this.view.v += c[5] * 0.085 * s; this.viewRoll.v += c[4] * 0.05 * s;
  }
  // the reload choreography goes through springs, so the gun's weight rounds it off
  follow(gun, cat, dt) { const mass = (FEEL[cat] || FEEL.ar).mass; for (let i = 0; i < 6; i++) gun[i] = this.work[i].step(gun[i], dt, 0.75 + mass * 0.25); }

  // Adds up all handling motion into pos and rot for this frame.
  update(dt, o) {
    const { player, cat, ads, busy, firing, sway, game, camera, sprint } = o, f = FEEL[cat] || FEEL.ar, m = f.mass, hip = 1 - ads;
    const P = this.pos.set(0, 0, 0), R = this.rot; R[0] = R[1] = R[2] = 0;
    this.t += dt; const t = this.t;

    // ---- turning: the muzzle trails the view, then swings through and settles
    const yaw = player.yaw || 0, pitch = player.pitch || 0;
    let wy = 0, wp = 0;
    if (this.lastYaw !== null && dt > 0) { const d = yaw - this.lastYaw; wy = clamp(Math.atan2(Math.sin(d), Math.cos(d)) / dt, -9, 9); wp = clamp((pitch - this.lastPitch) / dt, -7, 7); }
    this.lastYaw = yaw; this.lastPitch = pitch;
    const ly = this.yaw.step(clamp(-wy * 0.024 * m, -0.15, 0.15), dt, m), lp = this.pitch.step(clamp(-wp * 0.02 * m, -0.11, 0.11), dt, m), lk = (hip * 0.94 + 0.06) * sway;
    R[1] += ly * lk; R[0] += lp * lk; R[2] += ly * 0.55 * lk;
    P.x += -ly * 0.10 * lk; P.y += lp * 0.09 * lk;

    // ---- moving: the body leads and the gun follows; strafing leans it
    const s = Math.sin(yaw), c = Math.cos(yaw), v = player.vel, side = v.x * c - v.z * s, fwd = -v.x * s - v.z * c, speed = Math.hypot(v.x, v.z), g = player.grounded && !player.sliding ? 1 : 0;
    const mk = (hip * 0.9 + 0.1) * sway;
    P.x += this.mx.step(clamp(-side * 0.0032, -0.02, 0.02), dt, m) * mk; P.z += this.mz.step(clamp(fwd * 0.0032, -0.012, 0.02), dt, m) * mk;
    P.y += this.my.step(-Math.min(1, speed / 6) * 0.008, dt, m) * mk; R[2] += this.tilt.step(clamp(-side * 0.014, -0.075, 0.075), dt, m) * mk;

    // ---- walking: a loose figure of eight, with a small knock as each foot lands
    const ph = player.bobPhase || 0, mv = g * Math.min(1, speed / 5.5), b = mv * (hip * 0.94 + 0.06) * sway * (1 + sprint * 0.9);
    P.x += Math.sin(ph) * 0.0105 * b; P.y += -(0.5 + 0.5 * Math.cos(ph * 2 - 0.5)) * 0.0095 * b; P.z += Math.sin(ph * 2 + 0.6) * 0.0035 * b;
    R[2] += Math.sin(ph - 0.5) * 0.020 * b; R[1] += Math.sin(ph - 0.9) * 0.011 * b; R[0] += Math.sin(ph * 2 - 1.1) * 0.0075 * b;
    const st = Math.floor(ph / Math.PI);
    if (st !== this.step) { this.step = st; if (mv > 0.2) { const k = b * (0.6 + sprint * 0.7); this.iy.v -= 0.075 * k * m; this.ip.v -= 0.24 * k; this.ir.v += (st % 2 ? 0.28 : -0.28) * k; } }

    // ---- standing still: breathing and small muscle tremor
    const calm = (0.35 + 0.65 * hip) * (player.crouching ? 0.7 : 1);
    P.y += (Math.sin(t * 1.55) * 0.0019 + Math.sin(t * 0.67 + 1) * 0.0009) * hip; P.x += Math.sin(t * 0.83) * 0.0013 * hip;
    R[0] += (Math.sin(t * 1.55 + 0.8) * 0.0034 + Math.sin(t * 4.7) * Math.sin(t * 1.13) * 0.0009) * calm * hip; R[1] += (Math.sin(t * 0.71 + 2) * 0.0026 + Math.sin(t * 5.3 + 1) * Math.sin(t * 0.9) * 0.0008) * calm * hip; R[2] += Math.sin(t * 0.52) * 0.0045 * hip;

    // ---- crouching tucks the gun in and cants it a little
    this.crouch = damp(this.crouch, player.crouching && !player.sliding ? 1 : 0, 8, dt);
    P.x -= 0.012 * this.crouch * hip; P.y += 0.006 * this.crouch * hip; P.z += 0.018 * this.crouch * hip; R[2] += 0.10 * this.crouch * hip;

    // ---- close to a wall the muzzle is pulled back and up instead of poking through
    let want = 0;
    if (camera && game.physics && player.alive) { camera.getWorldDirection(this._d); const hit = game.physics.raycast(this._o.copy(camera.position), this._d, 1.1); if (hit) want = clamp((0.42 + 0.5 * f.len - hit.t) / 0.5, 0, 1); }
    this.wall = damp(this.wall, want * (busy ? 0.3 : firing ? 0.3 : 1) * (1 - ads * 0.75) * (1 - sprint * 0.8), 9, dt);
    const w = this.wall * f.len; P.z += 0.15 * w; P.y -= 0.035 * w; P.x -= 0.02 * w; R[0] += 0.42 * w; R[1] += 0.24 * w; R[2] += 0.16 * w;

    // ---- bringing the sights up and dropping them again nudges the gun
    const aiming = o.wantAds;
    if (aiming !== this.wasAds) { this.wasAds = aiming; this.ir.v += aiming ? -0.75 : 0.5; this.ip.v += aiming ? 0.3 : -0.35; this.iy.v += aiming ? 0.05 : -0.05; }

    // ---- recoil: turns about the shoulder rather than the middle of the gun
    this.sustain = damp(this.sustain, 0, 5, dt);
    const kz = this.kz.step(0, dt), kp = this.kp.step(0, dt), ky = this.ky.step(0, dt), kr = this.kr.step(0, dt), shake = this.sustain * hip;
    P.z += kz * 0.95 + this.sustain * 0.010; P.y += this.sustain * 0.004 * hip;
    R[0] += kp + Math.sin(t * 61) * 0.0035 * shake; R[1] += ky + Math.sin(t * 47 + 1) * 0.003 * shake; R[2] += kr * 0.7;
    const piv = cat === 'pistol' ? 0.06 : 0.16; P.y += piv * kp * (1 - ads * 0.5); P.x += piv * ky;

    // ---- knocks from working the gun
    const ik = ads > 0 ? 1 - ads * 0.92 : 1;
    P.y += this.iy.step(0, dt, m) * ik; P.z += this.iz.step(0, dt, m) * ik; R[0] += this.ip.step(0, dt, m) * 0.6 * ik; R[1] += this.iw.step(0, dt, m) * 0.6 * ik; R[2] += this.ir.step(0, dt, m) * 0.6 * ik;

    // ---- left alone for a while, the support hand eases off and takes hold again
    this.idle = speed > 0.4 || ads > 0.02 || busy || firing || sprint > 0.05 || Math.abs(wy) > 0.6 ? 0 : this.idle + dt;
    if (this.idle > this.nextFidget) { this.idle = 0; this.nextFidget = 6 + Math.random() * 7; this.regrip = 1; }
    if (this.regrip > 0) { const q = 1 - this.regrip; this.regrip = Math.max(0, this.regrip - dt / 0.9); if (q < 0.55 && 1 - this.regrip >= 0.55) { this.iy.v += 0.05; this.ir.v -= 0.25; } }
    this.finger = damp(this.finger, firing || ads > 0.25 ? 1 : 0, firing ? 45 : 11, dt);

    // ---- the view gives slightly with the work of a reload
    player.workPitch = this.view.step(busy ? -0.011 : 0, dt); player.workRoll = this.viewRoll.step(busy ? 0.009 : 0, dt);
  }
}

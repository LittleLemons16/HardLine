// Enemy bots: procedural soldier meshes, nav-grid A* pathfinding,
// perception (vision cone + LOS raycast + hearing) and a state machine
// (Patrol / Chase / Engage = strafe & shoot / Take Cover).
// Two teams: 'blue' (player + allies) and 'red' (enemies); bots fight
// whichever opponent they can see, so allies and enemies battle each other.
import * as THREE from 'three';
import { SoldierRig } from './soldier.js';
import { Physics } from './physics.js';
import { GUNS } from './weapondata.js';

export const DIFFICULTY = {
  recruit: { label: 'Recruit', iq: 0.15, reaction: 0.75, accuracy: 0.24, viewDist: 45, fov: 100, burst: [2, 4], pause: [0.6, 1.1], damageMul: 0.75, strafe: 2.2, coverChance: 0.3 },
  regular: { label: 'Regular', iq: 0.45, reaction: 0.45, accuracy: 0.36, viewDist: 62, fov: 120, burst: [3, 6], pause: [0.4, 0.8], damageMul: 0.9, strafe: 2.8, coverChance: 0.5 },
  skilled: { label: 'Skilled', iq: 0.65, reaction: 0.35, accuracy: 0.43, viewDist: 73, fov: 132, burst: [3, 7], pause: [0.32, 0.65], damageMul: 0.95, strafe: 3.05, coverChance: 0.6 },
  veteran: { label: 'Veteran', iq: 0.9, reaction: 0.26, accuracy: 0.5, viewDist: 85, fov: 145, burst: [4, 8], pause: [0.25, 0.55], damageMul: 1.0, strafe: 3.3, coverChance: 0.7 },
  // every bot rolls its own skill: some Regular, some Skilled, some Veteran-level
  mixed: { label: 'Mixed', iq: 0.45, mixed: true, reaction: 0.45, accuracy: 0.36, viewDist: 62, fov: 120, burst: [3, 6], pause: [0.4, 0.8], damageMul: 0.9, strafe: 2.8, coverChance: 0.5 }
};

// Skill block for one bot. For 'mixed' each bot is its own tier with a little personal jitter.
export function skillFor(id) {
  const base = DIFFICULTY[id] || DIFFICULTY.regular;
  if (!base.mixed) return base;
  const r = Math.random();
  const tier = r < 0.34 ? DIFFICULTY.regular : r < 0.68 ? DIFFICULTY.skilled : DIFFICULTY.veteran;
  const j = () => 0.93 + Math.random() * 0.14;
  const s = { ...tier, label: tier.label };
  s.iq = Math.max(0.05, Math.min(1, tier.iq + (Math.random() - 0.5) * 0.2));
  s.reaction *= j(); s.accuracy *= j(); s.viewDist *= j(); s.strafe *= j();
  s.burst = [...tier.burst]; s.pause = [...tier.pause];
  return s;
}

// Bot weapon classes. Each bot picks a variant (shown in the kill feed).
const BOT_WEAPONS = {
  ar: { interval: 0.1, damage: 21, falloff: 70, weight: 0.33, variants: [['M4A1', 'ar', 'm4'], ['AK-47', 'ak', 'ak47'], ['G36C', 'ar', 'g36'], ['SCAR-H', 'battle', 'scarh'], ['AUG', 'ar', 'aug'], ['AK-74', 'ak', 'ak74'], ['M16A4', 'ar', 'm16'], ['HK416', 'ar', 'hk416'], ['AK-12', 'ak', 'ak12'], ['TAR-21', 'ar', 'tar21'], ['L85A2', 'ar', 'l85'], ['Galil', 'ak', 'galil']] },
  smg: { interval: 0.08, damage: 16, falloff: 28, weight: 0.3, variants: [['MP5', 'smg', 'mp5'], ['MP7', 'smg', 'mp7'], ['UZI', 'smg', 'uzi'], ['UMP45', 'smgHeavy', 'ump45'], ['Vector', 'smgHeavy', 'vector'], ['MPX', 'smg', 'mpx'], ['P90', 'smg', 'p90'], ['EVO 3', 'smg', 'evo3'], ['Bizon', 'smg', 'bizon']] },
  lmg: { interval: 0.09, damage: 22, falloff: 75, weight: 0.12, variants: [['M249', 'lmg', 'm249'], ['PKM', 'lmg', 'pkm'], ['RPK', 'lmg', 'rpk'], ['M60', 'lmg', 'm60'], ['MG4', 'lmg', 'mg4'], ['RPD', 'lmg', 'rpd']] },
  shotgun: { interval: 0.85, damage: 55, falloff: 12, close: true, weight: 0.1, variants: [['M870', 'shotgun', 'm870'], ['AA-12', 'shotgun', 'aa12'], ['SPAS-12', 'shotgun', 'spas12'], ['Saiga-12', 'shotgun', 'saiga12'], ['KSG', 'shotgun', 'ksg'], ['M1014', 'shotgun', 'm1014']] },
  marksman: { interval: 0.55, damage: 45, falloff: 110, weight: 0.15, variants: [['SKS', 'marksman', 'sks'], ['FAL', 'battle', 'fal'], ['M14', 'marksman', 'm14'], ['SR-25', 'marksman', 'sr25'], ['M1 Garand', 'marksman', 'garand']] }
};

const MAGS = { ar: 30, smg: 32, lmg: 80, shotgun: 8, marksman: 10 };
const RELOAD = { ar: 2.1, smg: 1.9, lmg: 4.2, shotgun: 3.0, marksman: 2.4 };
// preferred fighting distance per weapon class
const RANGE = { ar: [10, 38], smg: [4, 22], lmg: [14, 50], shotgun: [0, 12], marksman: [22, 70] };

function pickBotWeapon() {
  let r = Math.random();
  for (const [k, w] of Object.entries(BOT_WEAPONS)) { r -= w.weight; if (r <= 0) return k; }
  return 'ar';
}

const NAMES = ['Razor', 'Havoc', 'Nomad', 'Bishop', 'Kestrel', 'Ronin', 'Sable', 'Draco', 'Talon', 'Wolfe', 'Vandal', 'Cipher', 'Onyx', 'Viper', 'Drifter', 'Mantis'];
const ALLY_NAMES = ['Hawk', 'Mercer', 'Juno', 'Brick', 'Echo', 'Saber', 'Atlas', 'Rook', 'Falcon', 'Miller', 'Ivy', 'Tank', 'Delta', 'Piper', 'Bear', 'Scout'];
const RADIUS = 0.35, HEIGHT = 1.8, STEP = 0.45;
const rand = (a, b) => a + Math.random() * (b - a);

// ---------------- Navigation grid ----------------
class NavGrid {
  constructor(physics, bounds, cell = 1.25) {
    this.physics = physics;
    this.cell = cell;
    this.minX = bounds.minX; this.minZ = bounds.minZ;
    this.nx = Math.floor((bounds.maxX - bounds.minX) / cell);
    this.nz = Math.floor((bounds.maxZ - bounds.minZ) / cell);
    const n = this.nx * this.nz;
    this.valid = new Uint8Array(n);
    this.height = new Float32Array(n);
    this.neighbors = new Array(n);
    this.validList = [];
    this.build();
  }

  idx(i, j) { return j * this.nx + i; }
  cx(i) { return this.minX + (i + 0.5) * this.cell; }
  cz(j) { return this.minZ + (j + 0.5) * this.cell; }

  build() {
    const p = this.physics;
    for (let j = 0; j < this.nz; j++) {
      for (let i = 0; i < this.nx; i++) {
        const x = this.cx(i), z = this.cz(j);
        const k = this.idx(i, j);
        const { maxTop, minTop } = p.topSurface(x, z, 0.45);
        const ok = maxTop - minTop < 0.75 && maxTop < 3.0 && maxTop > -0.35 && !p.footprintBlocked(x, z, RADIUS, maxTop, HEIGHT, 0.1);
        this.valid[k] = ok ? 1 : 0;
        this.height[k] = maxTop;
        if (ok) this.validList.push(k);
      }
    }
    for (const k of this.validList) {
      const i = k % this.nx, j = (k / this.nx) | 0;
      const list = [];
      for (let dj = -1; dj <= 1; dj++) {
        for (let di = -1; di <= 1; di++) {
          if (!di && !dj) continue;
          const ni = i + di, nj = j + dj;
          if (ni < 0 || nj < 0 || ni >= this.nx || nj >= this.nz) continue;
          const nk = this.idx(ni, nj);
          if (!this.valid[nk]) continue;
          if (this.segmentWalkable(this.cx(i), this.cz(j), this.height[k], this.cx(ni), this.cz(nj))) {
            list.push(nk, di && dj ? 1.414 : 1);
          }
        }
      }
      this.neighbors[k] = list;
    }
    this.linkClimbs();
  }

  // Low walls, window sills and crates can be climbed: extra links that cost more than walking.
  linkClimbs() {
    const p = this.physics, n = this.valid.length;
    this.climbs = new Map();
    for (const k of this.validList) {
      const i = k % this.nx, j = (k / this.nx) | 0, list = this.neighbors[k], x0 = this.cx(i), z0 = this.cz(j), h0 = this.height[k];
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        for (let r = 1; r <= 2; r++) {
          const ni = i + di * r, nj = j + dj * r; if (ni < 0 || nj < 0 || ni >= this.nx || nj >= this.nz) break;
          const nk = this.idx(ni, nj); if (!this.valid[nk]) continue;
          let linked = false; for (let q = 0; q < list.length; q += 2) if (list[q] === nk) linked = true;
          if (linked || (r === 2 && this.segmentWalkable(x0, z0, h0, this.cx(ni), this.cz(nj)))) break;
          const top = this.climbTop(x0, z0, h0, this.cx(ni), this.cz(nj), this.height[nk]);
          if (top > 0) { list.push(nk, 1.8 + r); this.climbs.set(k * n + nk, top); }
          break;
        }
      }
    }
  }

  // Height to get over between two spots, or 0 when it cannot be climbed.
  climbTop(x0, z0, h0, x1, z1, h1) {
    const p = this.physics; if (h1 - h0 > 1.35 || h0 - h1 > 2.4) return 0;
    let top = Math.max(h0, h1);
    for (let s = 0; s <= 10; s++) {
      const x = x0 + (x1 - x0) * s / 10, z = z0 + (z1 - z0) * s / 10;
      for (let y = h0 + 1.36; ; y -= 0.09) { if (y <= Math.min(h0, h1) + 0.1) break; if (p.boxAt(x, z, 0.2, y - 0.08, y)) { top = Math.max(top, y); break; } }
    }
    if (top - h0 < 0.55 || top - h0 > 1.34) return 0;
    for (let s = 0; s <= 10; s++) if (p.boxAt(x0 + (x1 - x0) * s / 10, z0 + (z1 - z0) * s / 10, 0.24, top + 0.04, top + 0.86)) return 0;
    return top;
  }

  // Sampled walk test: small steps up, drops allowed, no blocking boxes.
  segmentWalkable(x0, z0, h0, x1, z1) {
    const p = this.physics;
    const dx = x1 - x0, dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    const steps = Math.max(1, Math.ceil(len / 0.3));
    let h = h0;
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const x = x0 + dx * t, z = z0 + dz * t;
      const nh = p.groundHeight(x, z, 0.2, h + STEP);
      if (nh - h > STEP) return false;
      if (h - nh > 2.8) return false;
      if (p.footprintBlocked(x, z, RADIUS, nh, HEIGHT - 0.2, STEP)) return false;
      h = nh;
    }
    return true;
  }

  nearest(x, z, y = 0) {
    let i = Math.floor((x - this.minX) / this.cell), j = Math.floor((z - this.minZ) / this.cell);
    i = Math.max(0, Math.min(this.nx - 1, i));
    j = Math.max(0, Math.min(this.nz - 1, j));
    let best = -1, bestD = Infinity;
    for (let r = 0; r < 6 && best < 0; r++) {
      for (let dj = -r; dj <= r; dj++) {
        for (let di = -r; di <= r; di++) {
          if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
          const ni = i + di, nj = j + dj;
          if (ni < 0 || nj < 0 || ni >= this.nx || nj >= this.nz) continue;
          const k = this.idx(ni, nj);
          if (!this.valid[k]) continue;
          const d = (this.cx(ni) - x) ** 2 + (this.cz(nj) - z) ** 2 + Math.abs(this.height[k] - y) * 4;
          if (d < bestD) { bestD = d; best = k; }
        }
      }
    }
    return best;
  }

  pos(k, out) {
    const i = k % this.nx, j = (k / this.nx) | 0;
    return out.set(this.cx(i), this.height[k], this.cz(j));
  }

  // `heat` (optional) makes ground that teammates already cover cost more, so squads split up
  // and use every route instead of walking in a line.
  findPath(start, goal, heat = null) {
    if (start < 0 || goal < 0) return null;
    if (start === goal) return [goal];
    const n = this.valid.length;
    if (!this.g || this.g.length !== n) {
      this.g = new Float32Array(n);
      this.came = new Int32Array(n);
      this.stamp = new Uint32Array(n);
      this.closed = new Uint32Array(n);
      this.iter = 0;
    }
    this.iter++;
    const it = this.iter;
    const gx = goal % this.nx, gz = (goal / this.nx) | 0;
    const h = (k) => { const i = k % this.nx, j = (k / this.nx) | 0; const dx = Math.abs(i - gx), dz = Math.abs(j - gz); return Math.max(dx, dz) + 0.414 * Math.min(dx, dz); };
    const heap = [];
    const push = (k, f) => {
      heap.push([f, k]);
      let c = heap.length - 1;
      while (c > 0) { const pa = (c - 1) >> 1; if (heap[pa][0] <= heap[c][0]) break; [heap[pa], heap[c]] = [heap[c], heap[pa]]; c = pa; }
    };
    const pop = () => {
      const top = heap[0];
      const last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        let c = 0;
        for (;;) {
          const l = c * 2 + 1, r = l + 1;
          let m = c;
          if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
          if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
          if (m === c) break;
          [heap[m], heap[c]] = [heap[c], heap[m]];
          c = m;
        }
      }
      return top;
    };
    this.g[start] = 0; this.stamp[start] = it; this.came[start] = -1;
    push(start, h(start));
    let expanded = 0;
    while (heap.length) {
      const [, k] = pop();
      if (this.closed[k] === it) continue;
      this.closed[k] = it;
      if (k === goal) break;
      if (++expanded > 9000) return null;
      const nb = this.neighbors[k];
      if (!nb) continue;
      for (let q = 0; q < nb.length; q += 2) {
        const nk = nb[q];
        if (this.closed[nk] === it) continue;
        const ng = this.g[k] + nb[q + 1] * (heat ? 1 + heat[nk] : 1);
        if (this.stamp[nk] !== it || ng < this.g[nk]) {
          this.stamp[nk] = it;
          this.g[nk] = ng;
          this.came[nk] = k;
          push(nk, ng + h(nk));
        }
      }
    }
    if (this.closed[goal] !== it) return null;
    const path = [];
    for (let k = goal; k !== -1; k = this.came[k]) path.push(k);
    path.reverse();
    return path;
  }
}

// ---------------- Bot ----------------
function nameTag(text) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.font = 'bold 34px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 6;
  g.strokeStyle = 'rgba(0,0,0,0.85)';
  g.strokeText(text, 128, 34);
  g.fillStyle = '#5fd0ff';
  g.fillText(text, 128, 34);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, depthWrite: false, transparent: true, fog: false }));
  s.scale.set(1.1, 0.275, 1);
  s.position.y = 2.26;
  s.renderOrder = 20;
  return s;
}
// a soldier leaves the game for good
function dropBot(game, b) { game.scene.remove(b.mesh); b.rig.dispose(); if (b.beast) b.beast.dispose(); if (b.tag) { b.tag.material.map.dispose(); b.tag.material.dispose(); } }

class Bot {
  constructor(mgr, name, weaponKey, team) {
    this.mgr = mgr;
    this.game = mgr.game;
    this.name = name;
    this.team = team;
    this.skill = mgr.diff;
    this.isPlayer = false;
    this.arm(weaponKey);
    this.reloadT = 0;
    const close = weaponKey === 'shotgun' || weaponKey === 'smg', far = weaponKey === 'marksman' || weaponKey === 'lmg';
    const rr = Math.random();
    // each bot fights its own way: rushers push, flankers circle round, anchors hold ground
    this.role = close ? (rr < 0.65 ? 'rusher' : 'flanker') : far ? (rr < 0.7 ? 'anchor' : 'flanker') : (rr < 0.34 ? 'rusher' : rr < 0.68 ? 'flanker' : 'anchor');
    this.posTimer = 0;
    this.holding = false;
    this.flankPoint = null;
    this.lastAttacker = null;
    this.visibleCount = 0;
    this._v3 = new THREE.Vector3();
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.aimPitch = 0;
    this.alive = false;
    this.hp = 100;
    this.lastShotTime = -10;
    this.crouching = false; this.prone = false; this.climbing = false; this.sliding = false; this.tacSprint = false; this.grounded = true;
    this.target = null;
    this.buildMesh();
    this._v = new THREE.Vector3();
    this._v2 = new THREE.Vector3();
    this._eye = new THREE.Vector3();
    this._target = new THREE.Vector3();
    this.lastKnown = new THREE.Vector3();
    this.path = null;
    this.pathIdx = 0;
  }

  // a gun of that kind, or exactly `gunId`
  arm(weaponKey, gunId = '') {
    const wb = BOT_WEAPONS[weaponKey] || BOT_WEAPONS.ar, v = (gunId && wb.variants.find((o) => o[2] === gunId)) || wb.variants[(Math.random() * wb.variants.length) | 0];
    this.weapon = { ...wb, key: weaponKey, name: gunId && GUNS[gunId] ? GUNS[gunId].name : v[0], sound: gunId && GUNS[gunId] ? GUNS[gunId].sound || v[1] : v[1], gunId: gunId || v[2] };
    if (wb.close) this.weapon.interval = wb.interval * (this.weapon.gunId === 'aa12' ? 0.4 : 1);
    this.mag = this.ammo = MAGS[weaponKey] || 30;
  }

  buildMesh() {
    const q = this.game.quality;
    this.rig = new SoldierRig(this.team, this.weapon.gunId || 'm4', { shadows: q.shadows, low: q.mobile });
    const g = new THREE.Group();
    g.add(this.rig.group);
    this.muzzle = this.rig.muzzle;
    const flashMat = new THREE.MeshBasicMaterial({ color: 0xffc070, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
    this.flash = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 4), flashMat);
    this.flash.scale.set(1, 1, 2.2);
    this.flash.visible = false;
    this.muzzle.add(this.flash);
    if (this.team === 'blue') {
      this.tag = nameTag(this.name);
      g.add(this.tag);
    }
    // each soldier is built to a slightly different height so squads do not look cloned
    this.bodyScale = 0.96 + Math.random() * 0.07;
    g.scale.setScalar(this.bodyScale);
    g.visible = false;
    this.mesh = g;
    this.game.scene.add(g);
  }

  spawn(sp) {
    this.pos.set(sp.x, sp.y || 0, sp.z);
    this.vel.set(0, 0, 0);
    this.yaw = sp.yaw;
    this.hp = 100;
    this.alive = true;
    this.dying = false;
    this.grounded = true;
    this.state = 'patrol';
    this.stateTime = 0;
    this.path = null;
    this.pathIdx = 0;
    this.repathTimer = 0;
    this.ammo = this.mag;
    this.reloadT = 0;
    this.holding = false;
    this.flankPoint = null;
    this.ride = this.boarding = null; this.rideT = 0; this.lastAttacker = null; this.blind = 0; this.shotPause = 0; this.climb = null; this.climbing = this.crouching = this.prone = false; this.stanceT = 0; this.noProne = 0;
    this.posTimer = rand(0.5, 2);
    this.seeing = false;
    this.target = null;
    this.reaction = 0;
    this.engageTime = 0;
    this.lostTime = 0;
    this.alert = 0;
    this.hasLastKnown = false;
    this.perceiveTimer = Math.random() * 0.12;
    this.fireCooldown = 0;
    this.burstLeft = 0;
    this.burstPause = rand(0.2, 0.6);
    this.strafeDir = Math.random() < 0.5 ? -1 : 1;
    this.strafeTimer = rand(0.5, 1.2);
    this.lastDamaged = -100;
    this.coverCooldown = 0;
    this.stuckTimer = 0;
    this.stuckRef = this.pos.clone();
    this.flashTimer = 0;
    this.footTimer = 0;
    this.mesh.visible = true;
    this.mesh.rotation.set(0, this.yaw, 0);
    this.mesh.position.copy(this.pos);
    this.rig.revive(); if (this.beast) this.beast.reset();
    this.reloadTotalT = 0;
  }

  eye(out) { return out.set(this.pos.x, this.pos.y + (this.ride ? 1.22 : this.prone ? 0.42 : this.crouching ? 1.18 : 1.72) * (this.bodyScale || 1), this.pos.z); }
  eyePosition(out) { return this.eye(out); }
  chestPosition(out) { return out.set(this.pos.x, this.pos.y + (this.ride ? 0.92 : this.prone ? 0.26 : this.crouching ? 0.95 : 1.42) * (this.bodyScale || 1), this.pos.z); }

  get accuracyMul() { return this.team === 'red' ? this.mgr.accuracyMul : 0.9; }
  get reactionMul() { return this.team === 'red' ? this.mgr.reactionMul : 1.05; }

  takeDamage(amount, headshot, weaponDef, fromPos, attacker = null) {
    if (!this.alive) return false;
    amount = this.game.wild.hit(amount, headshot, !!weaponDef || !!attacker);
    if (this.remote) {
      const g = this.game;
      if (attacker === null) { if (this.team === 'red') g.net.sendHit(this, amount, headshot, g.vehicles.tag || g.hitTag || g.weapons.def.id); }
      else if (attacker.netId && !attacker.remote && attacker.team !== this.team) g.net.sendHit(this, amount, headshot, g.hitTag || (attacker.ride && attacker.ride.seat === 0 ? 'veh' : attacker.weapon.gunId), attacker.netId);
      return false;
    }
    return this.hurt(amount, headshot, fromPos, attacker || this.game.player);
  }
  // what is left after armour and wild cards; `src` is whoever did it
  hurt(amount, headshot, fromPos, src) {
    if (this.ride) amount = this.game.vehicles.shield(this, amount, src); if (this.kind) amount = this.game.modes.obj?.soak?.(this, amount) ?? amount;
    this.hp -= amount; if (!this.alive) return false;
    this.lastDamaged = this.game.time;
    this.lastAttacker = src;
    this.lastKnown.copy(src.pos);
    this.hasLastKnown = true;
    this.alert = 6;
    if (!this.seeing) {
      // snap attention towards the shooter
      const dx = fromPos.x - this.pos.x, dz = fromPos.z - this.pos.z;
      this.yaw = Math.atan2(-dx, -dz);
      this.reaction = Math.max(this.reaction, this.skill.reaction * 0.5);
      if (src.alive && src.team !== this.team) this.target = src;
    }
    if (this.hp <= 0) {
      this.die(headshot);
      return true;
    }
    if (this.hp < 50 && this.coverCooldown <= 0 && Math.random() < this.skill.coverChance) {
      this.enterCover();
    }
    return false;
  }

  die(headshot) {
    if (this.ride && !this.remote) this.game.vehicles.leave(this); this.ride = this.boarding = null;
    if (this.climb) { this.climb = null; this.climbing = false; this.pos.y = this.game.physics.groundHeight(this.pos.x, this.pos.z, 0.2, this.pos.y + 0.3); }
    this.alive = false;
    this.dying = true;
    this.seeing = false;
    this.target = null;
    this.deathTime = this.game.time;
    this.mgr.deathSpots.push({ x: this.pos.x, z: this.pos.z, t: this.game.time, team: this.team });
    if (this.mgr.deathSpots.length > 24) this.mgr.deathSpots.shift();
    this.deathDir = headshot ? -1 : (Math.random() < 0.5 ? -1 : 1);
    this.respawnAt = this.game.time + 4.5;
    this.flash.visible = false;
  }

  setState(s) {
    if (this.state === s) return;
    this.state = s;
    this.stateTime = 0;
    this.path = null;
    this.holding = false;
    this.flankPoint = null;
    if (s === 'chase' && this.hasLastKnown && this.role === 'flanker' && (this.skill.iq ?? 0.5) > 0.4 && Math.random() < 0.75) this.pickFlank();
  }

  // Circle round to the side of where the enemy was last seen instead of walking straight at them.
  pickFlank() {
    const dx = this.lastKnown.x - this.pos.x, dz = this.lastKnown.z - this.pos.z;
    const d = Math.hypot(dx, dz);
    if (d < 14) return;
    const fx = dx / d, fz = dz / d;
    const side = Math.random() < 0.5 ? -1 : 1, off = rand(9, 15);
    const nav = this.mgr.nav;
    const k = nav.nearest(this.lastKnown.x - fx * rand(0, 5) - fz * side * off, this.lastKnown.z - fz * rand(0, 5) + fx * side * off);
    if (k >= 0) this.flankPoint = nav.pos(k, new THREE.Vector3());
  }

  // Decide where to fight from: close in or back off to the weapon's range, else slip into a spot
  // that can see the enemy while a low wall covers us.
  pickPosition(tgt, dist, range) {
    const iq = this.skill.iq ?? 0.5;
    if (Math.random() > 0.3 + iq * 0.65) return;
    const nav = this.mgr.nav, phys = this.game.physics;
    let dmid = (range[0] + range[1]) / 2;
    if (this.role === 'rusher') dmid = range[0] + (range[1] - range[0]) * 0.25;
    if (this.role === 'anchor') dmid = range[0] + (range[1] - range[0]) * 0.7;
    if (Math.abs(dist - dmid) > 9 && !(this.role === 'anchor' && dist < dmid && dist > range[0])) {
      const fx = (tgt.pos.x - this.pos.x) / Math.max(0.01, dist), fz = (tgt.pos.z - this.pos.z) / Math.max(0.01, dist);
      const k = nav.nearest(tgt.pos.x - fx * dmid, tgt.pos.z - fz * dmid);
      if (k >= 0 && this.setPathTo(nav.pos(k, this._v3))) { this.holding = false; return; }
    }
    const ci = Math.floor((this.pos.x - nav.minX) / nav.cell), cj = Math.floor((this.pos.z - nav.minZ) / nav.cell);
    const teye = tgt.eyePosition(this._v);
    const from = this._eye, low = this._target;
    let best = -1, bestScore = Infinity;
    const R = 9;
    for (let n = 0; n < 8; n++) {
      const i = ci + ((Math.random() * 2 - 1) * R | 0), j = cj + ((Math.random() * 2 - 1) * R | 0);
      if (i < 0 || j < 0 || i >= nav.nx || j >= nav.nz) continue;
      const k = nav.idx(i, j);
      if (!nav.valid[k]) continue;
      const p = nav.pos(k, this._v2);
      const dp = Math.hypot(p.x - tgt.pos.x, p.z - tgt.pos.z);
      if (dp < range[0] * 0.7 || dp > range[1] * 1.15) continue;
      const db = Math.hypot(p.x - this.pos.x, p.z - this.pos.z);
      if (db < 1.5) continue;
      from.set(p.x, p.y + 1.62, p.z);
      if (!phys.lineOfSight(from, teye)) continue;
      low.set(p.x, p.y + 0.95, p.z);
      const covered = !phys.lineOfSight(low, teye);
      const score = db * 0.5 + (covered ? -7 : 0) + Math.abs(dp - dmid) * 0.2;
      if (score < bestScore) { bestScore = score; best = k; }
    }
    if (best >= 0 && this.setPathTo(nav.pos(best, this._v3))) this.holding = true;
  }

  startReload() {
    const key = this.weapon.key;
    this.reloadT = (RELOAD[key] || 2.2) * rand(0.9, 1.1);
    this.reloadTotalT = this.reloadT;
    this.burstLeft = 0;
    const iq = this.skill.iq ?? 0.5;
    // caught mid-fight with an empty gun: get behind something to reload
    if (this.seeing && this.state === 'engage' && Math.random() < 0.25 + iq * 0.7) {
      this.coverCooldown = 0;
      this.enterCover();
    }
  }

  enterCover() {
    const node = this.mgr.findCoverNode(this);
    if (node >= 0) {
      this.setState('cover');
      this.coverNode = node;
      this.setPathTo(this.mgr.nav.pos(node, this._target));
      this.coverCooldown = 8;
    }
  }

  setPathTo(target) {
    const nav = this.mgr.nav;
    const s = nav.nearest(this.pos.x, this.pos.z, this.pos.y);
    const g = nav.nearest(target.x, target.z, target.y);
    const path = nav.findPath(s, g, this.state === 'cover' || this.state === 'engage' ? null : this.mgr.teamHeat(this));
    this.path = path;
    this.pathIdx = path && path.length > 1 ? 1 : 0;
    this.repathTimer = 1.5 + Math.random();
    return !!path;
  }

  canSee(t, diff, fx, fz, cosHalf) {
    const dx = t.pos.x - this.pos.x, dz = t.pos.z - this.pos.z;
    const dist = Math.hypot(dx, dz);
    const vd = diff.viewDist * (this.game.sight || 1) * (t === this.game.player && this.game.perkOn('ghost') ? 0.7 : 1);
    if (dist > vd) return -1;
    const cos = (dx * fx + dz * fz) / Math.max(0.001, dist);
    const inCone = cos > cosHalf;
    // crouched players are harder to spot at range
    const stealthDist = t.prone && this.alert <= 0 ? vd * 0.38 : t.crouching && this.alert <= 0 ? vd * 0.55 : vd;
    const canNotice = (inCone && dist < stealthDist) || dist < 6 || (this.alert > 0 && (inCone || dist < 25));
    if (!canNotice) return -1;
    const phys = this.game.physics;
    if (this.game.gear.smoke.blocks(this._eye, t.eyePosition(this._v))) return -1;
    if (phys.lineOfSight(this._eye, t.eyePosition(this._v))) return dist;
    if (phys.lineOfSight(this._eye, t.chestPosition(this._v))) return dist;
    return -1;
  }

  perceive() {
    const diff = this.skill;
    const prev = this.target;
    this.seeing = false;
    if (this.blind > 0) return; // dazzled by a flash
    this.eye(this._eye);
    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
    const cosHalf = Math.cos(THREE.MathUtils.degToRad(diff.fov / 2));
    let best = null, bestD = Infinity;
    this.visibleCount = 0;
    // keep tracking the current target first (cheaper, and avoids flip-flopping)
    if (prev && prev.alive) {
      const d = this.canSee(prev, diff, fx, fz, cosHalf);
      if (d >= 0) { best = prev; bestD = d * 0.8; this.visibleCount++; }
    }
    for (const t of this.mgr.hostilesOf(this.team)) {
      if (t === prev || !t.alive) continue;
      const rough = Math.abs(t.pos.x - this.pos.x) + Math.abs(t.pos.z - this.pos.z);
      if (rough * 0.71 >= bestD) continue;
      let d = this.canSee(t, diff, fx, fz, cosHalf);
      if (d >= 0) this.visibleCount++;
      // whoever just shot us is the biggest threat
      if (d >= 0 && t === this.lastAttacker && this.game.time - this.lastDamaged < 5) d *= 0.65;
      if (d >= 0 && d < bestD) { best = t; bestD = d; }
    }
    if (!best) return;
    if (best !== prev) this.reaction *= 0.5;
    if (best !== prev && !prev) this.callout(best);
    this.target = best;
    this.seeing = true;
    this.lastKnown.copy(best.pos);
    this.hasLastKnown = true;
    this.alert = 5;
    if (this.lostTime > 1.2) this.reaction = 0;
  }

  // Spotting: tell nearby teammates where the enemy is so the whole team converges.
  callout(enemy) {
    const game = this.game;
    if (game.time - (this.lastCallout || -10) < 2.5 || (this.skill.iq ?? 0.5) < 0.3) return;
    this.lastCallout = game.time;
    // only the closest free teammate comes to help, and from the side
    let help = null, hd = 32;
    for (const f of this.mgr.friendsOf(this.team)) {
      if (f === this || f.isPlayer || !f.alive || f.remote || f.seeing || f.state !== 'patrol') continue;
      const d = Math.hypot(f.pos.x - this.pos.x, f.pos.z - this.pos.z);
      if (d < hd) { hd = d; help = f; }
    }
    if (!help || this.mgr.chasers(enemy.pos, this.team, help) >= 2) return;
    help.investigate(enemy.pos.x + (Math.random() - 0.5) * 4, enemy.pos.y, enemy.pos.z + (Math.random() - 0.5) * 4, true);
  }

  // Go and look at a spot, straight at it or circling round to one side.
  investigate(x, y, z, side) {
    this.lastKnown.set(x, y, z);
    this.hasLastKnown = true;
    this.alert = Math.max(this.alert, 4);
    if (this.state === 'patrol') this.setState('chase');
    if (side && !this.flankPoint) { this.pickFlank(); this.path = null; }
  }

  // ---- remote (human) players: driven by network presence
  setGun(id) {
    if (!GUNS[id] || this.netGun === id) return;
    this.netGun = id;
    this.weapon.gunId = id;
    this.weapon.sound = GUNS[id].sound || 'ar';
    this.weapon.name = GUNS[id].name;
    this.rig.setGun(id);
  }

  netUpdate(p) {
    this.net = p;
    if (p.g) this.setGun(p.g);
    if (p.x === undefined) return;
    if (!this.netInit) {
      this.netInit = true;
      this.pos.set(p.x, p.y, p.z);
      this.yaw = p.yw || 0;
      this.shotSeen = p.sc | 0;
    }
    if (p.a && !this.alive) this.netSpawn(p);
    else if (!p.a && this.alive) this.netDie();
    if (p.sc !== undefined && p.sc !== this.shotSeen) {
      const wide = this.netId ? 1000 : 100000, n = (p.sc - this.shotSeen + wide) % wide;
      this.shotSeen = p.sc;
      if (n > 0 && n < 50 && this.alive) this.netShot();
    }
  }

  netSpawn(p) {
    this.alive = true; this.dying = false;
    this.pos.set(p.x, p.y, p.z); this.yaw = p.yw || 0;
    this.mesh.visible = true;
    this.mesh.rotation.set(0, this.yaw, 0);
    this.lastNetPos = null;
    this.rig.revive(); if (this.beast) this.beast.reset();
  }

  netDie() {
    if (!this.alive) return;
    this.die(false);
    this.respawnAt = Infinity;
  }

  netShot() {
    const game = this.game; if (this.beast) { this.swipeT = 0.5; this.look.hand = -this.look.hand; game.audio.undead(this.pos, 'attack', 1); return; }
    this.mesh.updateMatrixWorld(true);
    const car = this.ride && this.ride.seat === 0 ? this.ride.v : null, muzzle = car ? car.muzzle(this._v) : this.muzzle.getWorldPosition(this._v);
    const pitch = this.net.p || 0;
    const dir = this._v2.set(-Math.sin(this.yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(this.yaw) * Math.cos(pitch));
    if (car) game.vehicles.bark(car, muzzle);
    const hit = game.physics.raycast(this.eye(this._eye), dir, 150);
    const end = hit ? hit.point.clone() : this.eye(this._eye).clone().addScaledVector(dir, 150);
    game.effects.tracer(muzzle, end, this.team === 'red' ? 0xff8a5a : 0x9fd8ff, 380, 4);
    if (game.net.bots.led) this.mgr.notifyNoise(this.pos, 35, this.team); // bots on this device hear it
    if (car) { this.lastShotTime = game.time; return; }
    game.audio.gunshot(this.weapon.sound, false, muzzle);
    this.flash.visible = true;
    this.flash.rotation.z = Math.random() * 3;
    this.flashTimer = 0.05;
    this.rig.shot();
  }

  updateRemote(dt) {
    if (this.dying) { this.updateDeath(dt); return; }
    if (!this.alive || !this.net) return;
    const p = this.net;
    const k = 1 - Math.exp(-14 * dt);
    const ox = this.pos.x, oz = this.pos.z;
    if (!this.ride) { this.pos.x += (p.x - this.pos.x) * k; this.pos.y += (p.y - this.pos.y) * k; this.pos.z += (p.z - this.pos.z) * k; }
    let dy = p.yw - this.yaw;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    this.yaw += dy * k;
    this.vel.set((this.pos.x - ox) / Math.max(dt, 1e-3), 0, (this.pos.z - oz) / Math.max(dt, 1e-3));
    this.crouching = p.c === 1 || p.c === 2; this.prone = p.c === 2; this.climbing = p.c === 3;
    const hs = Math.min(8, Math.hypot(this.vel.x, this.vel.z));
    this.aimPitch += ((p.p || 0) - this.aimPitch) * k;
    this.animate(dt, hs);
  }

  update(dt) {
    if (this.remote) { this.updateRemote(dt); return; }
    const game = this.game;
    if (this.dying) { this.updateDeath(dt); return; }
    if (!this.alive) return; if (this.beast || this.kind === 'vip') { game.modes.obj?.drive?.(this, dt); return; }
    const diff = this.skill;

    this.stateTime += dt;
    if (this.alert > 0) this.alert -= dt;
    if (this.blind > 0) this.blind -= dt;
    if (this.shotPause > 0) this.shotPause -= dt;
    if (this.coverCooldown > 0) this.coverCooldown -= dt;
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.repathTimer > 0) this.repathTimer -= dt;
    if (game.time - this.lastDamaged > 4 && this.hp < 100) this.hp = Math.min(100, this.hp + 30 * dt);

    if (this.target && !this.target.alive) {
      this.target = null;
      this.seeing = false;
      this.hasLastKnown = false;
      if (this.state === 'engage' || this.state === 'chase') this.setState('patrol');
    }

    this.perceiveTimer -= dt;
    if (this.perceiveTimer <= 0) { this.perceiveTimer = 0.12; this.perceive(); }
    if (this.seeing) {
      this.reaction += dt;
      this.engageTime += dt;
      this.lostTime = 0;
    } else {
      this.engageTime = Math.max(0, this.engageTime - dt * 2);
      this.lostTime += dt;
      if (this.lostTime > 1.2) this.reaction = 0;
    }

    if (this.ride) { this.updateRide(dt); return; }

    // ----- state transitions -----
    if (this.seeing && this.state !== 'cover' && this.state !== 'engage') this.setState('engage');
    if (this.state === 'engage' && !this.seeing && this.lostTime > 0.7) this.setState('chase');
    if (this.state === 'patrol' && this.hasLastKnown && this.alert > 0) this.setState('chase');

    let speed = 0;
    const desired = this._v2.set(0, 0, 0);
    let faceYaw = null;
    const tgt = this.target;
    const job = this.game.modes.job(this);

    if (job && job.urgent && this.state !== 'cover') {
      // carrying a flag or a bomb: keep going, shoot on the way
      const d = Math.hypot(job.pos.x - this.pos.x, job.pos.z - this.pos.z);
      if (d > (job.stop || 0.4)) {
        if (!this.path || this.repathTimer <= 0 || this.jobX !== job.pos.x) { this.jobX = job.pos.x; this.setPathTo(job.pos); }
        speed = 5.4; if (this.followPath(desired)) desired.set(job.pos.x - this.pos.x, 0, job.pos.z - this.pos.z);
      }
      if (this.seeing && tgt) faceYaw = Math.atan2(-(tgt.pos.x - this.pos.x), -(tgt.pos.z - this.pos.z));
      if (this.state === 'chase') this.setState('patrol');
    } else if (this.state === 'patrol') {
      if (job && this.path && this.repathTimer <= 0 && job.hunt) this.path = null;
      if (!this.path || this.pathIdx >= this.path.length) {
        const nav = this.mgr.nav;
        let target = -1;
        const roll = job ? 2 : Math.random();
        if (job) { const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * (job.r || 1); target = nav.nearest(job.pos.x + Math.cos(a) * r, job.pos.z + Math.sin(a) * r, job.pos.y || 0); this.repathTimer = 2; }
        const hostiles = this.mgr.hostilesOf(this.team);
        if (roll < (game.modes.zone ? 0.2 : this.mgr.nav.validList.length > 5000 ? 0.62 : 0.42) && hostiles.length) {
          // hunt: head toward the area of an opponent nobody else is after
          let h = hostiles[(Math.random() * hostiles.length) | 0];
          for (let i = 0; i < 3 && this.mgr.chasers(h.pos, this.team, this); i++) h = hostiles[(Math.random() * hostiles.length) | 0];
          const a = Math.random() * Math.PI * 2, r = rand(4, 18);
          target = nav.nearest(h.pos.x + Math.cos(a) * r, h.pos.z + Math.sin(a) * r);
        } else if (roll < 0.75 && game.modes.zone) {
          // hardpoint: contest the zone
          const z = game.modes.zone;
          target = nav.nearest(z.x + (Math.random() - 0.5) * 16, z.z + (Math.random() - 0.5) * 16);
        } else if (roll > 0.92 && roll < 1 && this.team === 'blue' && game.player.alive && !this.mgr.allies.some((f) => f !== this && f.escort && f.alive)) {
          // one ally at a time pushes up with the player, off to one side
          const p = game.player.pos;
          const a = Math.random() * Math.PI * 2, r = rand(9, 16);
          target = nav.nearest(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r);
          this.escort = true;
        }
        if (target < 0) { target = this.mgr.openGround(this); this.escort = false; }
        // Kill Confirmed: go and collect the dog tags that score for this team
        const tags = game.modes.tags;
        if (tags && tags.length && (diff.iq ?? 0.5) > 0.25 && Math.random() < 0.85) {
          let bt = null, bd = 45;
          for (const tg of tags) {
            if (this.team === 'red' ? !tg.friend : tg.friend) continue;
            const d = Math.hypot(tg.mesh.position.x - this.pos.x, tg.mesh.position.z - this.pos.z);
            if (d < bd) { bd = d; bt = tg; }
          }
          if (bt) { const k = nav.nearest(bt.mesh.position.x, bt.mesh.position.z); if (k >= 0) target = k; }
        }
        // steer clear of spots where teammates just died
        for (let tries = 0; tries < 3 && target >= 0 && (diff.iq ?? 0.5) > 0.4; tries++) {
          const q = nav.pos(target, this._v3);
          if (!this.mgr.dangerNear(q.x, q.z, this.team)) break;
          target = this.mgr.openGround(this);
        }
        if (target >= 0) this.setPathTo(nav.pos(target, this._target));
      }
      speed = job && job.hunt ? 4.8 : 3.6;
      this.followPath(desired);
    } else if (this.state === 'chase') {
      const iq = diff.iq ?? 0.5;
      if (this.flankPoint && Math.hypot(this.flankPoint.x - this.pos.x, this.flankPoint.z - this.pos.z) < 4) { this.flankPoint = null; this.path = null; }
      if (!this.path || this.repathTimer <= 0) this.setPathTo(this.flankPoint || this.lastKnown);
      speed = 5.0;
      const arrived = this.followPath(desired);
      if (this.hp < 45 && this.coverCooldown <= 0 && iq > 0.35) this.enterCover();
      else if ((arrived || (!this.path && this.stateTime > 1)) && this.stateTime > 0.5) {
        if (this.flankPoint) { this.flankPoint = null; this.path = null; }
        else { this.hasLastKnown = false; this.setState('patrol'); }
      }
      if (this.stateTime > 14) { this.hasLastKnown = false; this.setState('patrol'); }
    } else if (this.state === 'engage' && tgt) {
      const dx = tgt.pos.x - this.pos.x, dz = tgt.pos.z - this.pos.z;
      const dist = Math.hypot(dx, dz);
      const iq = diff.iq ?? 0.5;
      const range = RANGE[this.weapon.key] || [8, 35];
      faceYaw = Math.atan2(-dx, -dz);
      const fx = dx / Math.max(0.01, dist), fz = dz / Math.max(0.01, dist);
      const rx = -fz, rz = fx;
      this.posTimer -= dt;
      if (this.posTimer <= 0) { this.posTimer = rand(2, 3.8); this.pickPosition(tgt, dist, range); }
      let moved = false;
      if (this.path && this.pathIdx < this.path.length) {
        const d2 = this._v3.set(0, 0, 0);
        if (!this.followPath(d2)) { desired.copy(d2); speed = diff.strafe * 1.3; moved = true; } else this.path = null;
      }
      if (!moved) {
        this.strafeTimer -= dt;
        if (this.strafeTimer <= 0) {
          this.strafeTimer = rand(0.5, 1.4);
          this.strafeDir = Math.random() < (this.holding ? 0.55 : 0.3) ? 0 : (Math.random() < 0.5 ? -1 : 1);
        }
        // never strafe into a wall or off a ledge
        if (this.strafeDir !== 0) {
          const nav = this.mgr.nav;
          if (!nav.segmentWalkable(this.pos.x, this.pos.z, this.pos.y, this.pos.x + rx * this.strafeDir * 1.8, this.pos.z + rz * this.strafeDir * 1.8)) {
            this.strafeDir = -this.strafeDir;
            if (!nav.segmentWalkable(this.pos.x, this.pos.z, this.pos.y, this.pos.x + rx * this.strafeDir * 1.8, this.pos.z + rz * this.strafeDir * 1.8)) this.strafeDir = 0;
          }
        }
        let adv = 0;
        if (dist > range[1]) adv = 0.8; else if (dist < Math.max(3, range[0] * 0.6)) adv = -0.7;
        const sk = this.holding ? 0.5 : 1;
        desired.set(rx * this.strafeDir * sk + fx * adv, 0, rz * this.strafeDir * sk + fz * adv);
        speed = diff.strafe;
      }
      // outnumbered or hurt: fall back behind cover instead of trading to the death
      const beast = game.modes.obj?.scary?.(tgt); // no point hiding from claws: keep away from them instead
      if (beast) { if (dist < 11) { const nav = this.mgr.nav, ok = (x, z) => nav.segmentWalkable(this.pos.x, this.pos.z, this.pos.y, this.pos.x + x * 2, this.pos.z + z * 2), s = this.strafeDir || 1; if (ok(-fx, -fz)) desired.set(-fx, 0, -fz); else if (ok(rx * s, rz * s)) desired.set(rx * s, 0, rz * s); else desired.set(-rx * s, 0, -rz * s); speed = 4.3; this.path = null; } }
      else if (this.coverCooldown <= 0 && this.stateTime > 1.2) {
        if (this.hp < 40 && Math.random() < dt * (0.3 + diff.coverChance)) this.enterCover();
        else if (this.visibleCount >= 3 && this.hp < 65 && Math.random() < dt * iq * 0.6) this.enterCover();
      }
    } else if (this.state === 'cover') {
      speed = 5.2;
      const arrived = this.followPath(desired);
      if (this.seeing && tgt) {
        const dx = tgt.pos.x - this.pos.x, dz = tgt.pos.z - this.pos.z;
        faceYaw = Math.atan2(-dx, -dz);
      }
      if (arrived || !this.path) {
        speed = 0;
        if ((this.hp > 70 && this.stateTime > 1.4 && this.reloadT <= 0) || this.stateTime > 4.5) {
          this.setState(this.hasLastKnown ? 'chase' : 'patrol');
        }
      }
    } else if (this.state === 'engage') {
      this.setState('patrol');
    }

    // on the way to a seat in a vehicle
    if (this.boarding) {
      const v = this.boarding, dx = v.pos.x - this.pos.x, dz = v.pos.z - this.pos.z; if (!game.vehicles.free(v, this) || game.time > this.boardT || (this.seeing && v.gap(this.pos) > 4)) this.boarding = null; else if (v.gap(this.pos) < 1.5) { if (game.vehicles.enter(this, v)) return; } else {
        speed = 6.2; faceYaw = null; if (v.gap(this.pos) < 4) { desired.set(dx, 0, dz); this.path = null; } else { if (!this.path || this.repathTimer <= 0) { this.repathTimer = 2; if (!this.setPathTo(v.pos)) this.boarding = null; } desired.set(0, 0, 0); if (this.path) this.followPath(desired); }
      }
    }

    // incoming mortar shells: run out of the blast radius
    if (game.mortars && game.mortars.length) {
      for (const m of game.mortars) {
        const mdx = this.pos.x - m.pos.x, mdz = this.pos.z - m.pos.z;
        if (Math.hypot(mdx, mdz) < 11 && (diff.iq ?? 0.5) > 0.2) { desired.set(mdx, 0, mdz); speed = 6.2; faceYaw = null; this.path = null; break; }
      }
    }

    // keep a few metres between teammates on the move
    if (speed > 0 && this.state !== 'engage' && (desired.x || desired.z)) {
      const n = Math.hypot(desired.x, desired.z);
      let ax = desired.x / n, az = desired.z / n;
      for (const f of this.mgr.bots) {
        if (f === this || !f.alive || f.team !== this.team) continue;
        const ox = this.pos.x - f.pos.x, oz = this.pos.z - f.pos.z, d = Math.hypot(ox, oz);
        if (d < 5 && d > 0.05) {
          ax += (ox / d) * (1 - d / 5) * 0.8; az += (oz / d) * (1 - d / 5) * 0.8;
          // the one behind hangs back instead of trailing on someone's heels
          if ((desired.x * -ox + desired.z * -oz) / (n * d) > 0.6) speed *= 0.8;
        }
      }
      const m = Math.hypot(ax, az) || 1;
      if (this.mgr.nav.segmentWalkable(this.pos.x, this.pos.z, this.pos.y, this.pos.x + (ax / m) * 1.2, this.pos.z + (az / m) * 1.2)) desired.set(ax, 0, az);
    }

    if (this.climb) { this.updateClimb(dt); this.animate(dt, 0); return; }
    this.pickStance(dt, speed, tgt);
    if (this.prone) speed = Math.min(speed, 0.35); else if (this.crouching) speed = Math.min(speed, 1.9);

    // ----- movement -----
    const dl = Math.hypot(desired.x, desired.z);
    let tvx = 0, tvz = 0;
    speed *= this.game.wild.speed; if (dl > 0.001 && speed > 0) { tvx = desired.x / dl * speed; tvz = desired.z / dl * speed; }
    const k = 1 - Math.exp(-10 * dt);
    this.vel.x += (tvx - this.vel.x) * k;
    this.vel.z += (tvz - this.vel.z) * k;
    const res = game.physics.moveCharacter(this.pos, this.vel, dt, RADIUS, HEIGHT, STEP, this.grounded);
    this.grounded = res.grounded;
    if (res.hitWall && this.state === 'engage') this.strafeDir = -this.strafeDir;
    this.mgr.separate(this); game.vehicles.pushOut(this.pos, RADIUS);

    // stuck detection
    this.stuckTimer += dt;
    if (this.stuckTimer > 1.5) {
      const moved = this.pos.distanceTo(this.stuckRef);
      if (moved < 0.4 && speed > 0 && this.state === 'engage') { this.path = null; this.posTimer = 0; this.strafeDir = -this.strafeDir; }
      if (moved < 0.4 && speed > 0 && this.state !== 'engage') { this.path = null; this.repathTimer = 0; if (this.state === 'cover') this.setState('chase'); }
      this.stuckTimer = 0;
      this.stuckRef.copy(this.pos);
    }

    // facing
    const hs = Math.hypot(this.vel.x, this.vel.z);
    if (faceYaw === null && hs > 0.4) faceYaw = Math.atan2(-this.vel.x, -this.vel.z);
    if (faceYaw !== null) {
      let d = faceYaw - this.yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      const turn = (this.seeing ? 7 : 5) * dt;
      this.yaw += Math.max(-turn, Math.min(turn, d));
    }

    // ----- ammo -----
    if (this.reloadT > 0) {
      this.reloadT -= dt;
      if (this.reloadT <= 0) this.ammo = this.mag;
    } else if (this.ammo <= 0) this.startReload();
    else if (this.ammo < this.mag * 0.3 && !this.seeing && (diff.iq ?? 0.5) > 0.4) this.startReload();

    // ----- shooting -----
    if (this.seeing && tgt && tgt.alive && this.reaction >= diff.reaction * this.reactionMul) {
      this.updateFire(dt);
    }

    // footsteps (only audible near the listener)
    if (hs > 2.5 && this.grounded) {
      this.footTimer -= dt * hs;
      if (this.footTimer <= 0) { this.footTimer = 2.4; game.audio.footstep(this.pos, this.team === 'red' ? 1.0 : 0.6); }
    }

    this.animate(dt, hs);
  }

  // In a vehicle: look for targets and shoot, everything else is up to the driver.
  updateRide(dt) {
    const g = this.game, t = this.target, r = this.ride, diff = this.skill; let want = r.v.yaw, up = 0;
    if (this.seeing && t && t.alive) { const dx = t.pos.x - this.pos.x, dz = t.pos.z - this.pos.z; want = Math.atan2(-dx, -dz); up = Math.atan2(t.pos.y + 1 - this.pos.y - (r.seat ? 1.2 : 2), Math.hypot(dx, dz)); }
    const d = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw)), turn = 6 * dt; this.yaw += Math.max(-turn, Math.min(turn, d)); this.aimPitch += (up - this.aimPitch) * (1 - Math.exp(-9 * dt));
    if (this.reloadT > 0) { this.reloadT -= dt; if (this.reloadT <= 0) this.ammo = this.mag; } else if (this.ammo <= 0) this.startReload();
    if (this.seeing && t && t.alive && this.reaction >= diff.reaction * this.reactionMul) this.updateFire(dt);
    this.stuckRef.copy(this.pos); this.stuckTimer = 0; this.animate(dt, 0);
  }

  followPath(desired) {
    if (!this.path || this.pathIdx >= this.path.length) return true;
    const nav = this.mgr.nav;
    if (this.pathIdx > 0) {
      const top = nav.climbs.get(this.path[this.pathIdx - 1] * nav.valid.length + this.path[this.pathIdx]);
      if (top) {
        const a = nav.pos(this.path[this.pathIdx - 1], this._target), ax = a.x - this.pos.x, az = a.z - this.pos.z;
        if (Math.hypot(ax, az) > 0.5) { desired.set(ax, 0, az); return false; }
        const to = nav.pos(this.path[this.pathIdx], new THREE.Vector3());
        this.climb = { x: this.pos.x, y: this.pos.y, z: this.pos.z, to, top, t: 0 }; this.prone = this.crouching = false;
        this.pathIdx++;
        return false;
      }
    }
    const p = nav.pos(this.path[this.pathIdx], this._target);
    const dx = p.x - this.pos.x, dz = p.z - this.pos.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.6) {
      this.pathIdx++;
      // string-pull: skip ahead to farther nodes when directly walkable
      let skips = 0;
      while (this.pathIdx + 1 < this.path.length && skips < 3) {
        const q = nav.pos(this.path[this.pathIdx + 1], this._v);
        if (!nav.segmentWalkable(this.pos.x, this.pos.z, this.pos.y, q.x, q.z)) break;
        this.pathIdx++;
        skips++;
      }
      if (this.pathIdx >= this.path.length) return true;
    }
    desired.set(dx, 0, dz);
    return false;
  }

  // Over a wall or through a window: hands up, body across, drop down the other side.
  updateClimb(dt) {
    const c = this.climb, sm = (a, b, x) => { const q = Math.max(0, Math.min(1, (x - a) / (b - a))); return q * q * (3 - 2 * q); };
    c.t += dt / (this.climbTime || 0.85); const t = Math.min(1, c.t), along = sm(0.2, 0.9, t);
    this.pos.x = c.x + (c.to.x - c.x) * along; this.pos.z = c.z + (c.to.z - c.z) * along;
    this.pos.y = t < 0.62 ? c.y + (c.top - c.y) * sm(0, 0.45, t) : c.top + (c.to.y - c.top) * sm(0.68, 1, t) ** 1.5;
    this.vel.set(0, 0, 0); this.climbing = t < 0.8;
    const want = Math.atan2(-(c.to.x - c.x), -(c.to.z - c.z)), d = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw)); this.yaw += Math.max(-9 * dt, Math.min(9 * dt, d));
    if (c.t >= 1) { this.climb = null; this.climbing = false; this.grounded = true; this.stuckTimer = 0; this.stuckRef.copy(this.pos); if (Math.random() < 0.7) this.game.audio.footstep(this.pos, 1.2); }
  }

  // Kneel to steady a shot, lie down for long ones, get up to move.
  pickStance(dt, speed, tgt) {
    this.stanceT -= dt; if (this.noProne > 0) this.noProne -= dt;
    if (this.prone && !this.seeing) { if ((this.lowBlind = (this.lowBlind || 0) + dt) > 0.7) { this.noProne = 7; this.stanceT = 0; } } else this.lowBlind = 0;
    if (this.stanceT > 0) return;
    let crouch = false, prone = false; const iq = this.skill.iq ?? 0.5, phys = this.game.physics;
    if (this.game.modes.job(this)?.urgent) { this.prone = this.crouching = false; return; }
    if (this.state === 'engage' && tgt && this.seeing && (this.holding || speed < 0.3 || this.strafeDir === 0)) {
      const d = Math.hypot(tgt.pos.x - this.pos.x, tgt.pos.z - this.pos.z), see = (y) => phys.lineOfSight(this._v.set(this.pos.x, this.pos.y + y, this.pos.z), tgt.chestPosition(this._v3));
      if (d > 24 && this.noProne <= 0 && iq > 0.35 && !this.path && Math.random() < (this.role === 'anchor' ? 0.75 : 0.3) && see(0.42)) prone = true;
      else if (d > 10 && Math.random() < 0.3 + iq * 0.45 && see(1.18)) crouch = true;
    } else if (this.state === 'cover' && speed === 0) crouch = true;
    if (prone !== this.prone || crouch !== this.crouching) { this.prone = prone; this.crouching = crouch; if (prone) { this.path = null; } this.stanceT = prone ? 3 + Math.random() * 3 : crouch ? 1.2 + Math.random() * 1.6 : 0.8; } else this.stanceT = 0.5;
  }

  updateFire(dt) {
    const diff = this.skill;
    if (this.burstLeft <= 0) {
      this.burstPause -= dt;
      if (this.burstPause <= 0) {
        this.burstLeft = Math.round(rand(diff.burst[0], diff.burst[1]));
        this.burstPause = rand(diff.pause[0], diff.pause[1]);
      }
      return;
    }
    if (this.reloadT > 0 || this.ammo <= 0 || this.shotPause > 0) return;
    // must roughly face the target
    const t = this.target;
    const dx = t.pos.x - this.pos.x, dz = t.pos.z - this.pos.z;
    let d = Math.atan2(-dx, -dz) - this.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    if (Math.abs(d) > 0.35) return;
    if (this.fireCooldown > 0) return;
    this.fireCooldown = this.weapon.interval * rand(0.9, 1.25);
    this.burstLeft--;
    this.ammo--;
    this.shoot();
  }

  shoot() {
    const game = this.game;
    const t = this.target;
    const diff = this.skill;
    this.mesh.updateMatrixWorld(true);
    const car = this.ride && this.ride.seat === 0 ? this.ride.v : null, muzzle = car ? car.muzzle(this._v) : this.muzzle.getWorldPosition(this._v);
    t.chestPosition(this._target);
    const dist = muzzle.distanceTo(this._target);

    let p = diff.accuracy * this.accuracyMul;
    p *= Math.max(0.25, Math.min(1.1, 1.15 - dist / this.weapon.falloff));
    const hs = Math.hypot(t.vel.x, t.vel.z);
    p *= 1 - Math.min(0.4, (hs / 8) * 0.4) * (1 - (diff.iq ?? 0.5) * 0.5);
    if (t.sliding) p *= 0.6;
    if (!t.grounded) p *= 0.8;
    if (t.tacSprint) p *= 0.7;
    if (t.prone) p *= 0.72; else if (t.crouching) p *= 0.85;
    const bs = Math.hypot(this.vel.x, this.vel.z);
    if (this.state !== 'engage' && bs > 3) p *= 0.55; else if (bs > 1) p *= 0.9;
    p *= Math.min(1, 0.45 + this.engageTime * 0.4);

    const end = this._v2;
    if (Math.random() < p) {
      end.copy(this._target);
      end.x += (Math.random() - 0.5) * 0.3;
      end.y += (Math.random() - 0.5) * 0.5;
      end.z += (Math.random() - 0.5) * 0.3;
      const w = this.weapon;
      const fall = w.close ? Math.max(0.15, 1 - Math.max(0, dist - w.falloff * 0.5) / w.falloff) : (dist > w.falloff ? 0.8 : 1);
      const dmg = w.damage * (w.close && w.name === 'AA-12' ? 0.55 : 1) * diff.damageMul * fall;
      if (t.isPlayer) {
        if (this.netId) game.net.lastAttacker = { id: this.netId, name: this.name, w: car ? 'veh' : w.gunId, hs: false, at: game.time };
        t.takeDamage(dmg, this.pos, this.name);
      } else {
        if (t.takeDamage(dmg, Math.random() < 0.15, null, this.pos, this)) game.onBotKilledByBot(this, t);
        game.effects.blood(end, this._eye.subVectors(end, muzzle).normalize());
      }
    } else {
      // miss: offset perpendicular to the shot then continue into the world
      const dir = end.subVectors(this._target, muzzle).normalize();
      const off = rand(0.5, 1.8) * (Math.random() < 0.5 ? -1 : 1);
      const rx = -dir.z, rz = dir.x;
      const missPoint = this._eye.set(this._target.x + rx * off, this._target.y + rand(-0.6, 0.9), this._target.z + rz * off);
      dir.subVectors(missPoint, muzzle).normalize();
      const hit = game.physics.raycast(muzzle, dir, 120);
      if (hit) {
        end.copy(hit.point);
        if (Math.random() < 0.5) game.effects.impact(hit.point, hit.normal, hit.collider.type === 'container' ? 'metal' : 'concrete');
      } else end.copy(muzzle).addScaledVector(dir, 120);
      if (t.isPlayer && Math.abs(off) < 1.2) {
        const s = game.audio.spatial(this.pos);
        game.audio.bulletWhiz(s.pan);
      }
    }
    if (game.wild.boom) game.wild.botBullet(end.clone(), this);
    game.breakables.shot(muzzle, this._eye.subVectors(end, muzzle).normalize(), muzzle.distanceTo(end));
    game.effects.tracer(muzzle, end, this.team === 'red' ? 0xff8a5a : 0x9fd8ff, 380, 4);
    if (!car) game.audio.gunshot(this.weapon.sound, false, muzzle);
    this.lastShotTime = game.time; this.sc = ((this.sc || 0) + 1) % 1000;
    this.mgr.notifyNoise(this.pos, 35, this.team); if (car) { game.vehicles.bark(car, muzzle); return; }
    this.flash.visible = true;
    this.flash.rotation.z = Math.random() * 3;
    this.flashTimer = 0.05;
    this.rig.shot();
  }

  // turned into one of the infected
  prowl(dt, hs) {
    const s = this.look, r = this.beast, m = this.mesh; m.position.copy(this.pos); m.rotation.set(0, this.yaw, 0); s.speed = hs; s.climb = this.climbing ? 1 : 0; if (this.remote) s.reach = hs > 4 ? 0.7 : 0.25;
    if (this.swipeT > 0) { this.swipeT -= dt; s.swipe = 1 - Math.max(0, this.swipeT) / 0.5; } else s.swipe = -1; r.update(dt, s); r.detail(this.game.camera); this.showTag(r.drop);
  }
  animate(dt, hs) {
    if (this.beast) { this.prowl(dt, hs); return; }
    const m = this.mesh, rig = this.rig, cam = this.game.killcam;
    m.position.copy(this.pos);
    m.rotation.set(0, this.yaw, 0);
    // movement seen from the soldier's own facing, so they side-step and back-pedal properly
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), vx = this.animX ?? this.vel.x, vz = this.animZ ?? this.vel.z, v = Math.hypot(vx, vz), k = v > 0.05 ? hs / v : 0;
    const shooting = this.game.time - this.lastShotTime < 1.6;
    const act = {
      fwd: (-vx * s - vz * c) * k, side: (vx * c - vz * s) * k,
      crouch: (this.crouching && !this.prone) || this.sliding, prone: this.prone, climb: this.climbing ? 0.45 : 0, grounded: this.grounded,
      aiming: shooting || this.state === 'engage' || this.seeing || (this.alert > 0 && hs < 3.2) || (this.remote && hs < 5.6),
      pitch: this.aimPitch,
      reload: this.reloadT > 0 && this.reloadTotalT > 0 ? 1 - this.reloadT / this.reloadTotalT : -1, empty: this.ammo <= 0
    };
    if (this.headK !== this.game.wild.head) rig.wear(this.headK = this.game.wild.head);
    if (this.ride) this.game.vehicles.pose(this, act);
    cam.note(this, act); if (!cam.on) rig.update(dt, act);
    this.showTag(rig.drop);
    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0) this.flash.visible = false;
    }
  }

  showTag(drop) { if (!this.tag) return; const p = this.game.player.pos; this.tag.visible = !(this.safe && !this.free) && this.game.settings.showNames !== false && Math.hypot(p.x - this.pos.x, p.z - this.pos.z) < 45; this.tag.position.y = 2.2 - drop; }

  updateDeath(dt) {
    const t = this.game.time - this.deathTime;
    if (!this.game.killcam.on) {
      (this.beast || this.rig).die(t, this.deathDir);
      this.mesh.position.set(this.pos.x, this.pos.y - Math.max(0, t - 2.6) * 0.5, this.pos.z);
      if (this.tag) this.tag.visible = false;
      if (t > 3.6) this.mesh.visible = false;
    }
    const o = this.game.modes.obj; if (!this.remote && this.game.time >= this.respawnAt && !(o && (o.ready ? !o.ready(this) : o.noRespawn))) {
      this.dying = false;
      this.mgr.respawnBot(this);
    }
  }
}

export class AIManager {
  constructor(game) {
    this.game = game;
    this.bots = [];
    this.enemies = [];
    this.allies = [];
    this.nav = null;
    this.diff = DIFFICULTY.regular;
    this.deathSpots = [];
    this.accuracyMul = 1;
    this.reactionMul = 1;
    this._redTargets = [];
    this._blueTargets = [];
    this._hitRes = { axis: 0, sign: 0, tExit: 0 };
    this._hmin = new THREE.Vector3();
    this._hmax = new THREE.Vector3();
    this._bmin = new THREE.Vector3();
    this._bmax = new THREE.Vector3();
    this._hit = { bot: null, t: 0, region: '', point: new THREE.Vector3() };
    this._v = new THREE.Vector3();
    this._v2 = new THREE.Vector3();
  }

  buildNav() {
    this.nav = new NavGrid(this.game.physics, this.game.map.bounds, this.game.map.navCell);
  }

  setup(enemyCount, allyCount, difficulty, allies = difficulty) {
    this.clear();
    this.diff = DIFFICULTY[difficulty] || DIFFICULTY.regular;
    for (let i = 0; i < allyCount; i++) {
      const bot = new Bot(this, ALLY_NAMES[i % ALLY_NAMES.length], this.forceKey || pickBotWeapon(), 'blue');
      bot.skill = skillFor(allies);
      this.bots.push(bot);
      this.allies.push(bot);
    }
    for (let i = 0; i < enemyCount; i++) {
      const bot = new Bot(this, NAMES[i % NAMES.length], this.forceKey || pickBotWeapon(), 'red');
      bot.skill = skillFor(difficulty);
      this.bots.push(bot);
      this.enemies.push(bot);
    }
    this.refreshTargets();
    for (const b of this.bots) this.respawnBot(b, true);
  }

  freeName(side, used) { const l = side ? NAMES : ALLY_NAMES, s = (Math.random() * l.length) | 0; for (let i = 0; i < l.length; i++) { const n = l[(s + i) % l.length]; if (!used.has(n)) return n; } return l[s] + ' ' + (used.size + 1); }
  // online: a bot this device moves for everybody
  addLocal(name, team, difficulty) {
    const bot = new Bot(this, name, this.forceKey || pickBotWeapon(), team); bot.skill = skillFor(difficulty);
    this.bots.push(bot); (team === 'blue' ? this.allies : this.enemies).push(bot); return bot;
  }
  // a bot another device moved until now carries on here, from the same spot
  takeOver(b, difficulty) {
    const y = b.pos.y, n = b.net || {}, id = b.weapon.gunId; b.remote = false; b.peerId = ''; b.skill = skillFor(difficulty); b.kills = n.k | 0; b.deaths = n.d | 0; b.sc = n.sc | 0;
    b.arm(Object.keys(BOT_WEAPONS).find((k) => BOT_WEAPONS[k].variants.some((v) => v[2] === id)) || 'ar', id); this.refreshTargets();
    if (b.alive) { b.spawn({ x: b.pos.x, z: b.pos.z, yaw: b.yaw }); b.pos.y = y; } else { b.dying = true; b.deathTime = Math.min(b.deathTime || 0, this.game.time); b.respawnAt = this.game.time + 2; }
  }
  addRemote(peerId, name, team, gunId) {
    const bot = new Bot(this, name, 'ar', team);
    bot.remote = true; bot.peerId = peerId;
    bot.setGun(gunId);
    this.bots.push(bot);
    (team === 'blue' ? this.allies : this.enemies).push(bot);
    return bot;
  }

  // somebody changes sides in the middle of a match
  setTeam(b, team) {
    if (b.team === team) return; b.team = team; for (const l of [this.allies, this.enemies]) { const i = l.indexOf(b); if (i >= 0) l.splice(i, 1); } (team === 'blue' ? this.allies : this.enemies).push(b); b.target = null; b.seeing = b.hasLastKnown = false;
    if (team === 'blue') { if (!b.tag) { b.tag = nameTag(b.name); b.mesh.add(b.tag); } } else if (b.tag) { b.mesh.remove(b.tag); b.tag.material.map.dispose(); b.tag.material.dispose(); b.tag = null; } this.refreshTargets();
  }

  rename(b, name) { b.name = name; if (b.tag) { b.mesh.remove(b.tag); b.tag.material.map.dispose(); b.tag.material.dispose(); b.tag = nameTag(name); b.mesh.add(b.tag); } }

  removeRemote(bot) {
    dropBot(this.game, bot);
    for (const l of [this.bots, this.allies, this.enemies]) { const i = l.indexOf(bot); if (i >= 0) l.splice(i, 1); }
  }

  clear() {
    this.deathSpots = [];
    for (const b of this.bots) dropBot(this.game, b);
    this.bots = [];
    this.enemies = [];
    this.allies = [];
  }

  respawnBot(bot, initial = false) {
    const sp = this.game.chooseSpawn(bot.team, bot, initial);
    bot.spawn(sp); this.game.modes.obj?.spawned?.(bot);
  }

  // Everything a team can shoot at.
  hostilesOf(team) { return team === 'red' ? this._redTargets : this._blueTargets; }
  friendsOf(team) { return team === 'red' ? this._blueTargets : this._redTargets; }

  refreshTargets() {
    const red = this._redTargets, blue = this._blueTargets;
    red.length = 0; blue.length = 0;
    const p = this.game.player;
    if (p.alive) red.push(p);
    for (const b of this.allies) if (b.alive && !b.safe) red.push(b); // somebody tied up is no target
    for (const b of this.enemies) if (b.alive) blue.push(b);
  }

  // Adaptive difficulty: enemy bots sharpen up when the player dominates.
  updateAdaptive() {
    const st = this.game.stats;
    const kd = (st.kills + 1) / (st.deaths + 1);
    const streak = this.game.streak;
    const k = Math.max(0.8, Math.min(1.3, 0.9 + (kd - 1) * 0.08 + streak * 0.02));
    this.accuracyMul = k;
    this.reactionMul = 1 / k;
  }

  update(dt) {
    this.updateAdaptive();
    this.refreshTargets();
    for (const b of this.bots) b.update(dt);
  }

  separate(bot) {
    for (const o of this.bots) {
      if (o === bot || !o.alive || o.ride) continue;
      const dx = bot.pos.x - o.pos.x, dz = bot.pos.z - o.pos.z;
      const d2 = dx * dx + dz * dz;
      const min = RADIUS * 2;
      if (d2 < min * min && d2 > 1e-6) {
        const d = Math.sqrt(d2);
        const push = (min - d) * 0.5;
        bot.pos.x += (dx / d) * push;
        bot.pos.z += (dz / d) * push;
      }
    }
    const p = this.game.player;
    if (p.alive && !p.ride) {
      const dx = bot.pos.x - p.pos.x, dz = bot.pos.z - p.pos.z;
      const d2 = dx * dx + dz * dz, min = RADIUS + p.radius;
      if (d2 < min * min && d2 > 1e-6) {
        const d = Math.sqrt(d2);
        bot.pos.x += (dx / d) * (min - d) * 0.5;
        bot.pos.z += (dz / d) * (min - d) * 0.5;
      }
    }
  }

  pushOutOfBots(pos, radius) {
    for (const b of this.bots) {
      if (!b.alive || b.ride) continue;
      const dx = pos.x - b.pos.x, dz = pos.z - b.pos.z;
      const d2 = dx * dx + dz * dz, min = radius + RADIUS;
      if (Math.abs(pos.y - b.pos.y) > 1.6) continue;
      if (d2 < min * min && d2 > 1e-6) {
        const d = Math.sqrt(d2);
        pos.x += (dx / d) * (min - d) * 0.5;
        pos.z += (dz / d) * (min - d) * 0.5;
      }
    }
  }

  // A noise made by `team` alerts nearby bots of the other team.
  dangerNear(x, z, team) {
    const now = this.game.time;
    for (const s of this.deathSpots) {
      if (s.team === team && now - s.t < 45 && Math.hypot(s.x - x, s.z - z) < 9) return true;
    }
    return false;
  }

  notifyNoise(pos, radius, team = 'blue') {
    const near = [];
    for (const b of this.bots) {
      if (!b.alive || b.seeing || b.team === team) continue;
      const d = Math.hypot(b.pos.x - pos.x, b.pos.z - pos.z);
      if (d > radius) continue;
      if (b.state === 'chase' && Math.hypot(b.lastKnown.x - pos.x, b.lastKnown.z - pos.z) < 14) { b.alert = Math.max(b.alert, 4); continue; }
      near.push([d, b]);
    }
    if (!near.length) return;
    // the two closest go and check it out, the rest keep covering their own part of the map
    near.sort((p, q) => p[0] - q[0]);
    let n = this.chasers(pos, near[0][1].team);
    for (const [d, b] of near) {
      if (n >= 2) break;
      b.investigate(pos.x + (Math.random() - 0.5) * d * 0.15, pos.y, pos.z + (Math.random() - 0.5) * d * 0.15, n > 0);
      n++;
    }
  }

  // How many of this team are already heading for (or fighting at) a spot.
  chasers(pos, team, not = null) {
    let n = 0;
    for (const b of this.bots) {
      if (b === not || !b.alive || b.team !== team || b.state === 'patrol') continue;
      if (b.hasLastKnown && Math.hypot(b.lastKnown.x - pos.x, b.lastKnown.z - pos.z) < 12) n++;
    }
    return n;
  }

  // Extra walking cost around teammates and along the routes they are taking.
  teamHeat(bot) {
    const nav = this.nav, size = nav.valid.length;
    if (!this._heat || this._heat.length !== size) { this._heat = new Float32Array(size); this._hot = []; }
    const heat = this._heat, hot = this._hot;
    for (const k of hot) heat[k] = 0;
    hot.length = 0;
    const add = (k, r, v) => {
      const i = k % nav.nx, j = (k / nav.nx) | 0;
      for (let y = Math.max(0, j - r); y <= Math.min(nav.nz - 1, j + r); y++) {
        for (let x = Math.max(0, i - r); x <= Math.min(nav.nx - 1, i + r); x++) {
          const q = nav.idx(x, y);
          if (!heat[q]) hot.push(q);
          heat[q] = Math.min(3, heat[q] + v);
        }
      }
    };
    for (const f of this.bots) {
      if (f === bot || !f.alive || f.team !== bot.team || f.remote) continue;
      const k = nav.nearest(f.pos.x, f.pos.z, f.pos.y);
      if (k >= 0) add(k, 3, 1.2);
      if (f.path) for (let i = f.pathIdx; i < f.path.length; i += 3) add(f.path[i], 2, 0.5);
    }
    return heat;
  }

  // A patrol spot away from where teammates are and where they are heading.
  openGround(bot) {
    const nav = this.nav, v = this._v, mates = [];
    for (const f of this.bots) {
      if (f === bot || !f.alive || f.team !== bot.team) continue;
      mates.push(f.pos.x, f.pos.z);
      if (f.path && f.path.length) { nav.pos(f.path[f.path.length - 1], v); mates.push(v.x, v.z); }
    }
    let best = -1, bestScore = -Infinity;
    for (let n = 0; n < 14; n++) {
      const k = nav.validList[(Math.random() * nav.validList.length) | 0];
      nav.pos(k, v);
      let gap = 26;
      for (let i = 0; i < mates.length; i += 2) gap = Math.min(gap, Math.hypot(mates[i] - v.x, mates[i + 1] - v.z));
      const far = Math.hypot(v.x - bot.pos.x, v.z - bot.pos.z);
      const score = gap - Math.max(0, far - 45) * 0.35 - (far < 10 ? 12 : 0) + Math.random() * 5;
      if (score > bestScore) { bestScore = score; best = k; }
    }
    return best;
  }

  findCoverNode(bot) {
    const nav = this.nav;
    const threat = bot.target && bot.target.alive ? bot.target : null;
    const eye = threat ? threat.eyePosition(this._v) : this._v.copy(bot.lastKnown).setY(bot.lastKnown.y + 1.6);
    const tp = threat ? threat.pos : bot.lastKnown;
    let best = -1, bestScore = Infinity;
    const ci = Math.floor((bot.pos.x - nav.minX) / nav.cell), cj = Math.floor((bot.pos.z - nav.minZ) / nav.cell);
    const R = 10;
    for (let tries = 0; tries < 45; tries++) {
      const i = ci + ((Math.random() * 2 - 1) * R | 0), j = cj + ((Math.random() * 2 - 1) * R | 0);
      if (i < 0 || j < 0 || i >= nav.nx || j >= nav.nz) continue;
      const k = nav.idx(i, j);
      if (!nav.valid[k]) continue;
      const p = nav.pos(k, this._v2);
      const dp = Math.hypot(p.x - tp.x, p.z - tp.z);
      if (dp < 7) continue;
      p.y += 1.3;
      if (this.game.physics.lineOfSight(eye, p)) continue;
      const db = Math.hypot(p.x - bot.pos.x, p.z - bot.pos.z);
      const score = db - dp * 0.15;
      if (score < bestScore) { bestScore = score; best = k; }
    }
    return best;
  }

  // Player bullets: only enemy bots are hit (allies are no-collide, no friendly fire).
  // Lying down: head, chest and legs are three boxes along the body.
  rayProne(b, o, d, best, res) {
    const s = Math.sin(b.yaw), c = Math.cos(b.yaw); let out = null;
    for (const [z, r, h, region] of [[-0.42, 0.17, 0.52, 'head'], [0, 0.30, 0.42, 'chest'], [0.48, 0.28, 0.34, 'stomach'], [0.98, 0.28, 0.28, 'legs']]) {
      const x = b.pos.x + s * z, q = b.pos.z + c * z; this._hmin.set(x - r, b.pos.y, q - r); this._hmax.set(x + r, b.pos.y + h, q + r);
      const t = Physics.rayAABB(o, d, this._hmin, this._hmax, best, res); if (t >= 0 && t < best) { best = t; out = { t, region }; }
    }
    return out;
  }

  raycastBots(o, d, maxT, team = 'red') {
    let best = maxT, hitBot = null, region = '';
    const res = this._hitRes, hugeHeads = this.game.wild.head > 1;
    for (const b of this.bots) {
      if (!b.alive || b.team !== team) continue;
      const px = b.pos.x - o.x, py = b.pos.y + 1 - o.y, pz = b.pos.z - o.z;
      const along = px * d.x + py * d.y + pz * d.z;
      if (along < 0 || along > best + 1) continue;
      const perp2 = px * px + py * py + pz * pz - along * along;
      if (perp2 > (hugeHeads || b.bodyScale > 1.2 ? 7 : 2.0)) continue;
      if (b.prone) { const q = this.rayProne(b, o, d, best, res); if (q) { best = q.t; hitBot = b; region = q.region; } continue; }
      const bs = b.bodyScale || 1, dr = b.ride ? 0.5 : b.crouching ? b.rig.drop * bs : 0;
      const wide = bs > 1.2 ? bs : 1, hk = b.zombie ? wide : this.game.wild.head, hw = 0.15 * hk;
      this._hmin.set(b.pos.x - hw, b.pos.y + 1.62 * bs - dr, b.pos.z - hw);
      this._hmax.set(b.pos.x + hw, b.pos.y + (1.62 + 0.32 * (b.zombie ? 1 : hk)) * bs - dr, b.pos.z + hw);
      const th = Physics.rayAABB(o, d, this._hmin, this._hmax, best, res);
      if (th >= 0 && th < best) { best = th; hitBot = b; region = 'head'; }
      this._bmin.set(b.pos.x - 0.3 * wide, b.pos.y, b.pos.z - 0.3 * wide);
      this._bmax.set(b.pos.x + 0.3 * wide, b.pos.y + 1.62 * bs - dr, b.pos.z + 0.3 * wide);
      const tb = Physics.rayAABB(o, d, this._bmin, this._bmax, best, res);
      if (tb >= 0 && tb < best) {
        best = tb; hitBot = b;
        const y = o.y + d.y * tb - b.pos.y + dr;
        region = y >= 1.15 * bs ? 'chest' : y >= 0.85 * bs ? 'stomach' : 'legs';
      }
    }
    if (!hitBot) return null;
    const h = this._hit;
    h.bot = hitBot; h.t = best; h.region = region;
    h.point.copy(d).multiplyScalar(best).add(o);
    return h;
  }
}

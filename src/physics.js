// Lightweight custom physics: static AABB colliders, wedge ramps,
// character movement with step-up / snapping, and analytic raycasts.
import * as THREE from 'three';

const EPS = 1e-4;
const CELL = 4, REACH = 1.2, NONE = [];
// People are round, not square: true when a circle stays clear of a box, so corners can be brushed past.
const clear = (b, x, z, r) => { const dx = Math.max(b.min.x - x, 0, x - b.max.x), dz = Math.max(b.min.z - z, 0, z - b.max.z); return dx * dx + dz * dz >= r * r; };
const cellKey = (i, j) => (i + 4096) * 8192 + j + 4096;

export class Physics {
  constructor() {
    this.boxes = [];
    this.ramps = [];
    this.gravity = 18;
    this.bed = null; // a lake (lake.js) that dips below the flat ground
    this.cells = new Map(); // boxes sorted into map squares, so lookups only touch what is nearby
    this._ray = 0;
    this._hit = { t: 0, point: new THREE.Vector3(), normal: new THREE.Vector3(), collider: null };
  }

  clear() {
    this.boxes.length = 0;
    this.ramps.length = 0;
    this.cells.clear(); this.bed = null;
  }

  // Bare ground: 0, or the bottom of the lake.
  floor(x, z) { return this.bed ? this.bed.f(x, z) : 0; }
  // Metres of water over a spot at this height.
  water(x, z, y) { return this.bed ? Math.max(0, this.bed.f(x, z) < this.bed.level ? this.bed.level - y : 0) : 0; }

  addBox(minX, minY, minZ, maxX, maxY, maxZ, data = {}) {
    const box = {
      kind: 'box',
      min: new THREE.Vector3(minX, minY, minZ),
      max: new THREE.Vector3(maxX, maxY, maxZ),
      active: true,
      ...data
    };
    this.boxes.push(box);
    box.ray = 0;
    for (let i = Math.floor((minX - REACH) / CELL); i <= Math.floor((maxX + REACH) / CELL); i++) {
      for (let j = Math.floor((minZ - REACH) / CELL); j <= Math.floor((maxZ + REACH) / CELL); j++) {
        const k = cellKey(i, j), list = this.cells.get(k);
        if (list) list.push(box); else this.cells.set(k, [box]);
      }
    }
    return box;
  }

  // Every box that could touch something up to REACH metres around a point.
  near(x, z) { return this.cells.get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL))) || NONE; }

  // Ramp rises from h0 at the min edge to h1 at the max edge along `axis`.
  addRamp(minX, maxX, minZ, maxZ, axis, h0, h1, data = {}) {
    const ramp = {
      kind: 'ramp', minX, maxX, minZ, maxZ, axis, h0, h1, active: true,
      min: new THREE.Vector3(minX, 0, minZ),
      max: new THREE.Vector3(maxX, Math.max(h0, h1), maxZ),
      ...data
    };
    this.ramps.push(ramp);
    return ramp;
  }

  rampHeight(r, x, z) {
    let t = r.axis === 'z' ? (z - r.minZ) / (r.maxZ - r.minZ) : (x - r.minX) / (r.maxX - r.minX);
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    return r.h0 + (r.h1 - r.h0) * t;
  }

  inRamp(r, x, z) {
    return x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ;
  }

  // Highest walkable surface below maxY under a square footprint.
  groundHeight(x, z, radius, maxY) {
    let h = this.floor(x, z);
    const list = this.near(x, z);
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      if (!b.active) continue;
      if (x + radius <= b.min.x || x - radius >= b.max.x || z + radius <= b.min.z || z - radius >= b.max.z) continue;
      if (b.max.y <= maxY + EPS && b.max.y > h) h = b.max.y;
    }
    for (let i = 0; i < this.ramps.length; i++) {
      const r = this.ramps[i];
      if (!this.inRamp(r, x, z)) continue;
      const rh = this.rampHeight(r, x, z);
      if (rh <= maxY + EPS && rh > h) h = rh;
    }
    return h;
  }

  // Highest surface of anything at a point (used for nav-grid generation).
  topSurface(x, z, radius) {
    let maxTop = this.floor(x, z);
    let minTop = Infinity;
    const list = this.near(x, z);
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      if (!b.active || b.dynamic || b.min.y > 2.0) continue;
      if (x + radius <= b.min.x || x - radius >= b.max.x || z + radius <= b.min.z || z - radius >= b.max.z) continue;
      if (b.max.y > maxTop) maxTop = b.max.y;
    }
    // sample footprint corners to detect edges
    const samples = [[0, 0], [radius, radius], [-radius, radius], [radius, -radius], [-radius, -radius]];
    for (const [sx, sz] of samples) {
      const h = this.pointTop(x + sx, z + sz);
      if (h < minTop) minTop = h;
      if (h > maxTop) maxTop = h;
    }
    return { maxTop, minTop };
  }

  pointTop(x, z) {
    let h = this.floor(x, z);
    const list = this.near(x, z);
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      if (!b.active || b.dynamic || b.min.y > 2.0) continue;
      if (x < b.min.x || x > b.max.x || z < b.min.z || z > b.max.z) continue;
      if (b.max.y > h) h = b.max.y;
    }
    for (let i = 0; i < this.ramps.length; i++) {
      const r = this.ramps[i];
      if (!this.inRamp(r, x, z)) continue;
      const rh = this.rampHeight(r, x, z);
      if (rh > h) h = rh;
    }
    return h;
  }

  // True when a character footprint at (x,z) with feet at feetY intersects a blocking box.
  footprintBlocked(x, z, radius, feetY, height, stepHeight) {
    const list = this.near(x, z);
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      if (!b.active) continue;
      if (x + radius <= b.min.x || x - radius >= b.max.x || z + radius <= b.min.z || z - radius >= b.max.z) continue;
      if (b.max.y > feetY + stepHeight && b.min.y < feetY + height && !clear(b, x, z, radius)) return true;
    }
    for (let i = 0; i < this.ramps.length; i++) {
      const r = this.ramps[i];
      if (!this.inRamp(r, x, z)) continue;
      if (this.rampHeight(r, x, z) > feetY + stepHeight) return true;
    }
    return false;
  }

  // The tallest blocking box over a spot whose body lies between two heights.
  boxAt(x, z, r, y0, y1) {
    let best = null;
    for (const b of this.near(x, z)) {
      if (!b.active || x + r <= b.min.x || x - r >= b.max.x || z + r <= b.min.z || z - r >= b.max.z || b.max.y <= y0 || b.min.y >= y1) continue;
      if (!best || b.max.y > best.max.y) best = b;
    }
    return best;
  }

  _resolveAxis(pos, axis, prev, radius, height, stepHeight) {
    let blocked = false;
    const list = this.near(pos.x, pos.z);
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      if (!b.active) continue;
      if (b.max.y <= pos.y + stepHeight || b.min.y >= pos.y + height) continue;
      if (pos.x + radius <= b.min.x || pos.x - radius >= b.max.x || pos.z + radius <= b.min.z || pos.z - radius >= b.max.z || clear(b, pos.x, pos.z, radius)) continue;
      if (axis === 'x') {
        const cx = (b.min.x + b.max.x) * 0.5, o = Math.max(b.min.z - pos.z, 0, pos.z - b.max.z), r = Math.sqrt(radius * radius - o * o);
        pos.x = prev < cx ? b.min.x - r - EPS : b.max.x + r + EPS;
      } else {
        const cz = (b.min.z + b.max.z) * 0.5, o = Math.max(b.min.x - pos.x, 0, pos.x - b.max.x), r = Math.sqrt(radius * radius - o * o);
        pos.z = prev < cz ? b.min.z - r - EPS : b.max.z + r + EPS;
      }
      blocked = true;
    }
    for (let i = 0; i < this.ramps.length; i++) {
      const r = this.ramps[i];
      if (!this.inRamp(r, pos.x, pos.z)) continue;
      if (this.rampHeight(r, pos.x, pos.z) > pos.y + stepHeight) {
        if (axis === 'x') pos.x = prev; else pos.z = prev;
        blocked = true;
      }
    }
    return blocked;
  }

  // Moves a character (feet position) in place. Returns collision info.
  moveCharacter(pos, vel, dt, radius, height, stepHeight, wasGrounded) {
    const out = { grounded: false, hitWall: false, landed: false, impactSpeed: 0 };
    const disp = Math.hypot(vel.x, vel.z) * dt;
    const steps = Math.max(1, Math.ceil(disp / 0.25));
    const sdt = dt / steps;
    for (let s = 0; s < steps; s++) {
      const px = pos.x;
      pos.x += vel.x * sdt;
      if (this._resolveAxis(pos, 'x', px, radius, height, stepHeight)) { out.hitWall = true; }
      const pz = pos.z;
      pos.z += vel.z * sdt;
      if (this._resolveAxis(pos, 'z', pz, radius, height, stepHeight)) { out.hitWall = true; }
    }

    const prevY = pos.y;
    vel.y -= this.gravity * dt;
    pos.y += vel.y * dt;
    const ground = this.groundHeight(pos.x, pos.z, radius * 0.85, Math.max(prevY, pos.y) + stepHeight);
    if (pos.y <= ground) {
      if (!wasGrounded) { out.landed = true; out.impactSpeed = -vel.y; }
      pos.y = ground;
      vel.y = 0;
      out.grounded = true;
    } else if (wasGrounded && vel.y <= 0 && pos.y - ground < stepHeight + 0.05) {
      pos.y = ground;
      vel.y = 0;
      out.grounded = true;
    }
    // ceiling
    if (vel.y > 0) {
      const list = this.near(pos.x, pos.z);
      for (let i = 0; i < list.length; i++) {
        const b = list[i];
        if (!b.active) continue;
        if (pos.x + radius <= b.min.x || pos.x - radius >= b.max.x || pos.z + radius <= b.min.z || pos.z - radius >= b.max.z) continue;
        if (b.min.y > prevY + height - EPS && b.min.y < pos.y + height) {
          pos.y = b.min.y - height - EPS;
          vel.y = 0;
        }
      }
    }
    // map floor safety
    const low = this.floor(pos.x, pos.z); if (pos.y < low) { pos.y = low; vel.y = 0; out.grounded = true; }
    return out;
  }

  // Slab test. Returns entry distance or -1, writes axis/sign of the entry face.
  static rayAABB(o, d, min, max, maxT, res) {
    let tmin = -Infinity, tmax = Infinity, axis = 0, sign = 0;
    for (let a = 0; a < 3; a++) {
      const oa = a === 0 ? o.x : a === 1 ? o.y : o.z;
      const da = a === 0 ? d.x : a === 1 ? d.y : d.z;
      const mn = a === 0 ? min.x : a === 1 ? min.y : min.z;
      const mx = a === 0 ? max.x : a === 1 ? max.y : max.z;
      if (Math.abs(da) < 1e-9) {
        if (oa < mn || oa > mx) return -1;
        continue;
      }
      const inv = 1 / da;
      let t1 = (mn - oa) * inv, t2 = (mx - oa) * inv;
      let s = -1;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; s = 1; }
      if (t1 > tmin) { tmin = t1; axis = a; sign = s; }
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) return -1;
    }
    if (tmax < 0 || tmin > maxT) return -1;
    if (res) { res.axis = axis; res.sign = sign; res.tExit = tmax; }
    return tmin < 0 ? 0 : tmin;
  }

  // A prop with its own shape (hitshapes.js) is tested piece by piece.
  rayBox(o, d, b, maxT, res) {
    if (!b.parts) return Physics.rayAABB(o, d, b.min, b.max, maxT, res);
    if (Physics.rayAABB(o, d, b.hull.min, b.hull.max, maxT, null) < 0) return -1;
    let best = -1, axis = 0, sign = 0;
    for (let i = 0; i < b.parts.length; i++) { const p = b.parts[i], t = Physics.rayAABB(o, d, p.min, p.max, best < 0 ? maxT : best, res); if (t >= 0 && (best < 0 || t < best)) { best = t; axis = res.axis; sign = res.sign; } }
    if (best >= 0) { res.axis = axis; res.sign = sign; }
    return best;
  }

  _rayRamp(o, d, r, maxT, res) {
    const box = { axis: 0, sign: 0, tExit: 0 };
    const tEnter = Physics.rayAABB(o, d, r.min, r.max, maxT, box);
    if (tEnter < 0) return -1;
    const L = r.axis === 'z' ? r.maxZ - r.minZ : r.maxX - r.minX;
    const k = (r.h1 - r.h0) / L;
    const base = r.axis === 'z' ? r.minZ : r.minX;
    const f = (t) => {
      const y = o.y + d.y * t;
      const a = r.axis === 'z' ? o.z + d.z * t : o.x + d.x * t;
      return y - r.h0 - k * (a - base);
    };
    if (f(tEnter) <= 0) {
      res.axis = box.axis; res.sign = box.sign; res.plane = false;
      return tEnter;
    }
    const da = r.axis === 'z' ? d.z : d.x;
    const df = d.y - k * da;
    if (df >= 0) return -1;
    const ts = tEnter - f(tEnter) / df;
    if (ts > box.tExit || ts > maxT) return -1;
    res.plane = true;
    res.k = k;
    return ts;
  }

  // Nearest hit against world geometry. Boxes marked `pass` (wire fences) stop people, not bullets. Returns shared hit object or null.
  raycast(origin, dir, maxDist, ignore = null) {
    let best = maxDist;
    let bestCol = null, bestAxis = 0, bestSign = 0, bestPlane = false, bestK = 0;
    const res = { axis: 0, sign: 0, tExit: 0, plane: false, k: 0 };
    // walk the map squares the ray crosses and stop at the first one that holds a hit
    const id = ++this._ray, sx = dir.x > 0 ? 1 : -1, sz = dir.z > 0 ? 1 : -1;
    const ax = Math.abs(dir.x) > 1e-9 ? CELL / Math.abs(dir.x) : Infinity, az = Math.abs(dir.z) > 1e-9 ? CELL / Math.abs(dir.z) : Infinity;
    let ci = Math.floor(origin.x / CELL), cj = Math.floor(origin.z / CELL);
    let tx = ax === Infinity ? Infinity : ((ci + (sx > 0 ? 1 : 0)) * CELL - origin.x) / dir.x;
    let tz = az === Infinity ? Infinity : ((cj + (sz > 0 ? 1 : 0)) * CELL - origin.z) / dir.z;
    for (let n = 0, tIn = 0; n < 400 && tIn <= best; n++) {
      const list = this.cells.get(cellKey(ci, cj));
      if (list) for (let i = 0; i < list.length; i++) {
        const b = list[i];
        if (b.ray === id) continue;
        b.ray = id;
        if (!b.active || b.pass || b === ignore) continue;
        const t = this.rayBox(origin, dir, b, best, res);
        if (t >= 0 && t < best) { best = t; bestCol = b; bestAxis = res.axis; bestSign = res.sign; bestPlane = false; }
      }
      if (tx === Infinity && tz === Infinity) break;
      if (tx < tz) { tIn = tx; tx += ax; ci += sx; } else { tIn = tz; tz += az; cj += sz; }
    }
    for (let i = 0; i < this.ramps.length; i++) {
      const r = this.ramps[i];
      const t = this._rayRamp(origin, dir, r, best, res);
      if (t >= 0 && t < best) { best = t; bestCol = r; bestAxis = res.axis; bestSign = res.sign; bestPlane = res.plane; bestK = res.k; }
    }
    // ground plane
    if (dir.y < -1e-6) {
      let tg = -origin.y / dir.y, kind = 'ground';
      if (this.bed && (tg < 0 || (tg < best && this.bed.f(origin.x + dir.x * tg, origin.z + dir.z * tg) < 0))) {
        // over the lake: down to the water, or to the bank if that comes first
        const L = this.bed, y = origin.y > L.level ? L.level : -L.deep, t0 = Math.max(0, tg); let a = t0, b = (y - origin.y) / dir.y; const under = (t) => origin.y + dir.y * t < L.f(origin.x + dir.x * t, origin.z + dir.z * t);
        tg = b; kind = 'water'; if (under(b)) { for (let i = 0; i < 6; i++) { const m = (a + b) / 2; if (under(m)) b = m; else a = m; } tg = b; kind = 'ground'; }
      }
      if (tg >= 0 && tg < best) { best = tg; bestCol = { kind }; bestAxis = 1; bestSign = 1; bestPlane = false; }
    }
    if (!bestCol) return null;
    const hit = this._hit;
    hit.t = best;
    hit.collider = bestCol;
    hit.point.copy(dir).multiplyScalar(best).add(origin);
    if (bestPlane) {
      if (bestCol.axis === 'z') hit.normal.set(0, 1, -bestK).normalize();
      else hit.normal.set(-bestK, 1, 0).normalize();
    } else {
      hit.normal.set(0, 0, 0);
      if (bestAxis === 0) hit.normal.x = bestSign; else if (bestAxis === 1) hit.normal.y = bestSign; else hit.normal.z = bestSign;
    }
    return hit;
  }

  lineOfSight(a, b, ignore = null) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (dist < 1e-4) return true;
    _dir.set(dx / dist, dy / dist, dz / dist);
    const hit = this.raycast(a, _dir, dist, ignore);
    return !hit || hit.t >= dist - 0.05;
  }
}

const _dir = new THREE.Vector3();

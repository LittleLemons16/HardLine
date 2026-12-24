// What you carry besides guns: frag, smoke and flash grenades and a knife.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { POSES, handQuat } from './hands.js';
import { blendPose } from './gunanim.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const TACTICALS = { smoke: 'Smoke', flash: 'Flash' };
export const GEAR_NAMES = { frag: 'Frag', smoke: 'Smoke', flash: 'Flash', lure: 'Music box' };
const PER_LIFE = 2, FRAG_FUSE = 3.4, KNIFE_TIME = 0.62, GRAVITY = 15;
export const SMOKE_R = 4.4, SMOKE_LIFE = 15;

// ---------------------------------------------------------------- models
function paint(geo, hex) {
  const c = new THREE.Color(hex), n = geo.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); geo.deleteAttribute('uv');
  return geo.index ? geo.toNonIndexed() : geo;
}
const lathe = (pts, seg = 16) => new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), seg);
const box = (w, h, d, x, y, z, rx = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); return g.translate(x, y, z); };
const spoon = (y) => [paint(box(0.012, 0.012, 0.016, 0, y + 0.006, 0.006), 0x8d8f88), paint(box(0.011, 0.004, 0.03, 0, y + 0.012, 0.018), 0x9a9c94), paint(box(0.011, 0.052, 0.003, 0, y - 0.016, 0.034, 0.12), 0x9a9c94)];
let geos = null, mats = null;
function models() {
  if (geos) return geos;
  const can = (r, h) => lathe([[0, -h / 2], [r * 0.92, -h / 2], [r, -h / 2 + 0.004], [r, h / 2 - 0.004], [r * 0.9, h / 2], [r * 0.45, h / 2 + 0.003], [r * 0.4, h / 2 + 0.014], [0, h / 2 + 0.014]]);
  const holes = []; for (let i = 0; i < 8; i++) for (const y of [-0.026, 0, 0.026]) { const a = i / 8 * 6.283; holes.push(paint(new THREE.CylinderGeometry(0.0055, 0.0055, 0.004, 8).rotateX(Math.PI / 2).rotateY(a).translate(Math.sin(a) * 0.0235, y, Math.cos(a) * 0.0235), 0x0b0c0d)); }
  const blade = new THREE.BufferGeometry(), B = [[-0.013, 0], [0.013, 0], [0.013, 0.105], [0.004, 0.158], [-0.011, 0.118]], pos = [], tri = (...p) => pos.push(...p.flat());
  for (const s of [1, -1]) { const P = B.map(([x, y]) => [x, y, x > 0.01 ? s * 0.0005 : s * 0.0021]); for (let i = 1; i < 4; i++) s > 0 ? tri(P[0], P[i], P[i + 1]) : tri(P[0], P[i + 1], P[i]); }
  for (const [i, j] of [[4, 3], [0, 4]]) { const a = [B[i][0], B[i][1], 0.0021], b = [B[j][0], B[j][1], 0.0021], c = [B[i][0], B[i][1], -0.0021], d = [B[j][0], B[j][1], -0.0021]; tri(a, c, b); tri(b, c, d); }
  blade.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); blade.computeVertexNormals();
  geos = {
    frag: mergeGeometries([paint(lathe([[0, -0.031], [0.014, -0.031], [0.026, -0.021], [0.0315, -0.004], [0.0305, 0.012], [0.022, 0.026], [0.012, 0.031], [0.0115, 0.04], [0, 0.04]], 20), 0x46502f), paint(new THREE.TorusGeometry(0.0318, 0.0012, 5, 22).rotateX(Math.PI / 2).translate(0, -0.002, 0), 0xb59b32), ...spoon(0.036)]),
    smoke: mergeGeometries([paint(can(0.0275, 0.118), 0x59625c), paint(new THREE.CylinderGeometry(0.0279, 0.0279, 0.014, 18, 1, true).translate(0, 0.028, 0), 0xd8dcd6), ...spoon(0.07)]),
    flash: mergeGeometries([paint(can(0.0235, 0.1), 0x2c3033), paint(new THREE.CylinderGeometry(0.027, 0.027, 0.012, 6).translate(0, 0.046, 0), 0x3a3f43), paint(new THREE.CylinderGeometry(0.027, 0.027, 0.012, 6).translate(0, -0.046, 0), 0x3a3f43), ...holes, ...spoon(0.06)]),
    bottle: lathe([[0, -0.06], [0.021, -0.06], [0.0225, -0.055], [0.0225, 0.012], [0.017, 0.032], [0.0088, 0.045], [0.0088, 0.074], [0.0108, 0.075], [0.0108, 0.082], [0, 0.082]], 20),
    lure: mergeGeometries([paint(box(0.074, 0.044, 0.058, 0, -0.01, 0), 0x6a2a1e), paint(box(0.079, 0.006, 0.063, 0, 0.014, 0), 0xc89a4a), paint(box(0.079, 0.006, 0.063, 0, -0.032, 0), 0xc89a4a), paint(lathe([[0, 0.05], [0.006, 0.048], [0.012, 0.03], [0.02, 0.018], [0, 0.018]], 14), 0xe8c06a), paint(new THREE.CylinderGeometry(0.003, 0.003, 0.03, 8).rotateZ(Math.PI / 2).translate(0.05, -0.008, 0), 0xc89a4a), paint(new THREE.CylinderGeometry(0.003, 0.003, 0.022, 8).translate(0.064, 0.002, 0), 0xc89a4a), paint(new THREE.SphereGeometry(0.006, 10, 8).translate(0.064, 0.014, 0), 0xf0e0b0)]),
    knife: mergeGeometries([paint(blade.translate(0, 0.012, 0), 0xb9bec4), paint(box(0.05, 0.008, 0.014, 0, 0.008, 0), 0x2b2d30), paint(new THREE.CapsuleGeometry(0.0125, 0.088, 4, 10).scale(1, 1, 0.8).translate(0, -0.052, 0), 0x1d1e20), ...[-0.03, -0.05, -0.07].map((y) => paint(new THREE.TorusGeometry(0.0125, 0.0018, 5, 12).rotateX(Math.PI / 2).scale(1, 1, 0.82).translate(0, y, 0), 0x303236))])
  };
  mats = { body: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.52, metalness: 0.38, envMapIntensity: 1 }), blade: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.72, envMapIntensity: 1.2 }) };
  return geos;
}
export function gearMesh(kind) { const g = models()[kind], m = new THREE.Mesh(g, kind === 'bottle' ? new THREE.MeshStandardMaterial({ roughness: 0.15, metalness: 0.1, envMapIntensity: 1.4 }) : kind === 'knife' ? mats.blade : mats.body); m.frustumCulled = false; return m; }

// ---------------------------------------------------------------- smoke clouds
const PUFFS = 26, CLOUDS = 5;
class SmokeField {
  constructor(scene) {
    const n = PUFFS * CLOUDS, g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1);
    g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage); // place and size
    this.look = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage); // alpha, spin, shade
    g.setAttribute('at', this.at); g.setAttribute('look', this.look); g.instanceCount = 0;
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { color: { value: new THREE.Color(0.7, 0.71, 0.72) } },
      vertexShader: 'attribute vec4 at; attribute vec3 look; varying vec2 vUv; varying vec2 vL; void main(){ vUv = uv; vL = vec2(look.x, look.z); float c = cos(look.y), s = sin(look.y); vec2 p = mat2(c, s, -s, c) * position.xy * at.w; vec4 m = viewMatrix * vec4(at.xyz, 1.0); m.xy += p; gl_Position = projectionMatrix * m; }',
      fragmentShader: 'uniform vec3 color; varying vec2 vUv; varying vec2 vL; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9, 78.2))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); } void main(){ vec2 c = vUv - 0.5; float d = length(c) * 2.0; float w = n(vUv * 4.0 + vL.y * 40.0) * 0.6 + n(vUv * 9.0) * 0.4; float a = smoothstep(1.0, 0.25, d + (w - 0.5) * 0.55) * vL.x; if (a < 0.004) discard; gl_FragColor = vec4(color * (0.72 + 0.32 * w + 0.2 * vL.y + c.y * 0.25), a); }'
    });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.visible = false;
    scene.add(this.mesh);
    this.clouds = [];
  }
  add(pos, floor) {
    if (this.clouds.length >= CLOUDS) this.clouds.shift();
    const puffs = Array.from({ length: PUFFS }, (_, i) => { const a = i * 2.4, r = Math.sqrt((i + 0.5) / PUFFS) * SMOKE_R * 0.78; return { x: Math.cos(a) * r, z: Math.sin(a) * r, y: 0.5 + ((i * 7) % 5) / 5 * 2.1 * (1.15 - r / SMOKE_R * 0.6), s: 2.5 + Math.random() * 1.5, spin: Math.random() * 6, w: (Math.random() - 0.5) * 0.22, d: Math.random() }; });
    this.clouds.push({ x: pos.x, y: floor, z: pos.z, t: 0, puffs });
  }
  update(dt, cam) {
    if (!this.clouds.length) { this.mesh.visible = false; return; }
    for (const c of this.clouds) c.t += dt;
    this.clouds = this.clouds.filter((c) => c.t < SMOKE_LIFE);
    const all = [];
    for (const c of this.clouds) {
      const open = 1 - Math.exp(-c.t * 1.5), fade = Math.min(1, c.t * 1.6) * Math.min(1, (SMOKE_LIFE - c.t) / 3.5);
      for (const p of c.puffs) { const x = c.x + p.x * open + Math.sin(c.t * 0.3 + p.d * 9) * 0.25, y = c.y + 0.2 + p.y * open + c.t * 0.015, z = c.z + p.z * open + Math.cos(c.t * 0.27 + p.d * 7) * 0.25; all.push([x, y, z, p.s * (0.3 + 0.7 * open), fade * 0.62, p.spin + c.t * p.w, p.d, (x - cam.x) ** 2 + (y - cam.y) ** 2 + (z - cam.z) ** 2]); }
    }
    all.sort((a, b) => b[7] - a[7]);
    all.forEach((a, i) => { this.at.setXYZW(i, a[0], a[1], a[2], a[3]); this.look.setXYZ(i, a[7] < 1 ? a[4] * a[7] : a[4], a[5], a[6]); });
    this.at.needsUpdate = this.look.needsUpdate = true;
    this.mesh.geometry.instanceCount = all.length; this.mesh.visible = all.length > 0;
  }
  // How much of a straight line is lost in smoke (metres).
  depth(a, b) {
    let sum = 0;
    for (const c of this.clouds) {
      if (c.t < 0.6 || c.t > SMOKE_LIFE - 1.6) continue;
      const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L = Math.hypot(dx, dy, dz) || 1, ux = dx / L, uy = dy / L, uz = dz / L;
      const ox = c.x - a.x, oy = c.y + 1.2 - a.y, oz = c.z - a.z, m = ox * ux + oy * uy + oz * uz, r = SMOKE_R * 0.86, q = r * r - (ox * ox + oy * oy + oz * oz - m * m);
      if (q <= 0) continue;
      const h = Math.sqrt(q); sum += Math.max(0, Math.min(L, m + h) - Math.max(0, m - h));
    }
    return sum;
  }
  blocks(a, b) { return this.clouds.length > 0 && this.depth(a, b) > 1.6; }
  inside(p) { let k = 0; for (const c of this.clouds) { const d = Math.hypot(p.x - c.x, (p.y - c.y - 1.2) * 1.2, p.z - c.z); k = Math.max(k, Math.min(1, Math.max(0, (SMOKE_R - d) / 1.8)) * Math.min(1, c.t) * Math.min(1, (SMOKE_LIFE - c.t) / 3)); } return k; }
  clear() { this.clouds.length = 0; this.mesh.visible = false; }
}

// ---------------------------------------------------------------- the lot
export class Gear {
  constructor(game) {
    this.game = game;
    this.smoke = new SmokeField(game.scene);
    this.live = []; this.pool = { frag: [], smoke: [], flash: [], lure: [] };
    this.held = {};
    this.hand = { on: 0, pos: V(), quat: new THREE.Quaternion(), pose: POSES.hook };
    this._a = V(); this._b = V(); this._o = V(); this._d = V(); this._q = new THREE.Quaternion(); this._q2 = new THREE.Quaternion(); this._pose = POSES.hook.slice();
    this.refill(); this.reset();
  }

  get tactical() { const z = this.game.modes && this.game.modes.obj; if (z && z.tactical) return z.tactical; return TACTICALS[this.game.settings.tactical] ? this.game.settings.tactical : 'smoke'; }
  refill() { this.frags = this.fragMax = PER_LIFE; this.tacs = PER_LIFE; }
  reset() {
    this.phase = ''; this.t = 0; this.cook = 0; this.kind = 'frag'; this.knifeT = 0; this.struck = false; this.flashT = 0; this.flashMax = 1; this.botTimer = 9 + Math.random() * 6; this.hand.on = 0;
    for (const g of this.live) this.stash(g);
    this.live.length = 0; this.smoke.clear();
  }
  // Both hands are taken: no shooting, aiming or reloading.
  get busy() { return this.phase !== '' || this.knifeT > 0; }
  stash(g) { g.mesh.visible = false; this.pool[g.kind].push(g.mesh); }

  update(dt, c) {
    const g = this.game, p = g.player;
    if (this.flashT > 0) this.flashT -= dt;
    if (p.alive && !p.down) this.useHands(dt, c); else { this.phase = ''; this.knifeT = 0; }
    this.fly(dt);
    this.smoke.update(dt, g.camera.position);
    this.botThrows(dt);
    this.animateHand(dt);
  }

  useHands(dt, c) {
    const g = this.game, p = g.player, w = g.weapons;
    if (this.knifeT > 0) {
      this.knifeT -= dt;
      if (!this.struck && this.knifeT < KNIFE_TIME - 0.13) { this.struck = true; this.stab(); }
      if (this.knifeT <= 0) this.knifeT = 0;
    }
    if (c.knifePressed && !this.busy && !p.climb) { w.cancelReload(); this.knifeT = KNIFE_TIME; this.struck = false; this.lunge(); g.audio.whoosh(); }
    if (this.phase === 'sip') { this.t += dt; if (this.t > 1.05) this.phase = ''; return; }
    if (this.phase === '') {
      const kind = c.fragPressed ? 'frag' : c.tacPressed ? this.tactical : '';
      if (!kind || this.busy || p.climb) return;
      if ((kind === 'frag' ? this.frags : this.tacs) <= 0) { g.audio.dryFire(); return; }
      w.cancelReload();
      this.kind = kind; this.phase = 'prime'; this.t = 0; this.cook = 0; g.audio.pin();
      return;
    }
    this.t += dt;
    if (this.phase === 'prime') {
      const holding = this.kind === 'frag' ? c.fragHeld : c.tacHeld;
      if (this.kind === 'frag' && this.t > 0.28) { if (Math.floor(this.cook + dt) !== Math.floor(this.cook)) g.audio.tick(); this.cook += dt; }
      if (this.t > 0.28 && (!holding || this.cook > FRAG_FUSE - 0.6)) { this.phase = 'throw'; this.t = 0; this.gone = false; g.audio.whoosh(0.7); }
    } else {
      if (!this.gone && this.t > 0.09) { this.gone = true; this.release(); }
      if (this.t > 0.34) this.phase = '';
    }
  }

  // a quick drink: the bottle comes up, tips, and goes
  sip(color) { if (this.knifeT > 0) return; this.phase = 'sip'; this.t = 0; const b = this.held.bottle ||= gearMesh('bottle'); b.material.color.set(color); b.material.emissive.set(color).multiplyScalar(0.22); }
  release() {
    const g = this.game, p = g.player, cam = g.camera, o = this._o, d = this._d;
    if (this.kind === 'frag') this.frags--; else this.tacs--;
    cam.getWorldPosition(o); cam.getWorldDirection(d);
    const vel = d.clone().multiplyScalar(17); vel.y += 3.2; vel.x += p.vel.x * 0.6; vel.z += p.vel.z * 0.6;
    const fuse = this.kind === 'frag' ? Math.max(0.35, FRAG_FUSE - this.cook) : this.kind === 'flash' ? 1.5 : this.kind === 'lure' ? 1.3 : 1.7;
    // never start inside a wall you are standing against
    const hit = g.physics.raycast(o, d, 0.5), at = o.clone().addScaledVector(d, hit ? Math.max(0, hit.t - 0.1) : 0.4);
    this.spawn(this.kind, at, vel, fuse, 'blue', null);
    if (g.online) g.net.sendGrenade(this.kind, at, vel, fuse);
  }

  // `by` is the soldier who threw it, null for you. `ghost` ones are other players' copies and only hurt you.
  spawn(kind, pos, vel, fuse, team, by, ghost = null) {
    const mesh = this.pool[kind].pop() || gearMesh(kind);
    mesh.scale.setScalar(1.25); mesh.visible = true; mesh.position.copy(pos); if (!mesh.parent || mesh.parent !== this.game.scene) this.game.scene.add(mesh);
    this.live.push({ kind, mesh, pos: pos.clone(), vel: vel.clone(), fuse, team, by, ghost, spin: V(Math.random() * 9 - 4, Math.random() * 6 - 3, 11), still: 0, clink: 0 });
  }

  fly(dt) {
    const g = this.game, phys = g.physics, d = this._d;
    for (let i = this.live.length - 1; i >= 0; i--) {
      const n = this.live[i];
      n.fuse -= dt; n.clink -= dt;
      if (n.still < 0.4) {
        n.vel.y -= GRAVITY * dt;
        let left = dt;
        for (let b = 0; b < 3 && left > 1e-4; b++) {
          const sp = n.vel.length(); if (sp < 0.01) break;
          d.copy(n.vel).divideScalar(sp);
          const dist = sp * left, hit = phys.raycast(n.pos, d, dist + 0.06);
          g.breakables.shot(n.pos, d, hit ? hit.t : dist);
          if (!hit) { n.pos.addScaledVector(d, dist); break; }
          n.pos.addScaledVector(d, Math.max(0, hit.t - 0.05)); left *= Math.max(0, 1 - hit.t / (dist + 0.06));
          const vn = n.vel.dot(hit.normal);
          n.vel.addScaledVector(hit.normal, -1.42 * vn); n.vel.multiplyScalar(hit.normal.y > 0.6 ? 0.72 : 0.8); n.spin.multiplyScalar(0.7);
          if (vn < -1.4 && n.clink <= 0) { n.clink = 0.09; g.audio.clink(n.pos, Math.min(1, -vn / 9)); }
          if (hit.normal.y > 0.6 && n.vel.length() < 1.0) { n.vel.set(0, 0, 0); n.still = 1; break; }
        }
        if (n.pos.y < -2) n.pos.y = 0.1;
        n.mesh.rotation.x += n.spin.x * dt; n.mesh.rotation.y += n.spin.y * dt; n.mesh.rotation.z += n.spin.z * dt;
      }
      n.mesh.position.copy(n.pos);
      if (n.fuse <= 0) { this.live.splice(i, 1); this.stash(n); this.burst(n); }
    }
  }

  burst(n) {
    const g = this.game, at = n.pos.clone();
    if (n.kind === 'smoke') { g.audio.hiss(at); this.smoke.add(at, g.physics.groundHeight(at.x, at.z, 0.1, at.y + 0.3)); return; }
    if (n.kind === 'lure') { g.modes.obj?.lureOn?.(at, n.ghost); return; }
    if (n.kind === 'frag') { at.y += 0.1; g.explode(at, 7, 175, 'Frag', n.by, n.ghost); g.ai.notifyNoise(at, 50, n.team); return; }
    // flash: how bright depends on distance and on whether you were looking
    g.effects.flashAt(at, 60, 0.18, 0xffffff, 30); g.audio.flashbang(at);
    for (let i = 0; i < 16; i++) g.effects.sparks.emit(at.x, at.y, at.z, (Math.random() - 0.5) * 9, Math.random() * 7, (Math.random() - 0.5) * 9, 0.3, 0.12, 1, 1, 0.9, 1, 9, 2);
    at.y += 0.25;
    const p = g.player, eye = g.camera.getWorldPosition(this._o);
    if (p.alive && g.physics.lineOfSight(eye, at)) {
      const dir = this._a.subVectors(at, eye), dist = dir.length(), face = g.camera.getWorldDirection(this._b).dot(dir.normalize());
      const k = Math.max(0, 1 - dist / 20) * (face > 0.55 ? 1 : face > 0 ? 0.6 : 0.22);
      if (k > 0.06) { this.flashT = Math.max(this.flashT, 0.7 + k * 3.2); this.flashMax = this.flashT; g.audio.ring(k); }
    }
    for (const b of g.ai.bots) {
      if (!b.alive || b.remote || b.team === n.team) continue;
      const e = b.eyePosition(this._a), d = e.distanceTo(at); if (d > 16 || !g.physics.lineOfSight(e, at)) continue;
      const f = (-(at.x - b.pos.x) * Math.sin(b.yaw) - (at.z - b.pos.z) * Math.cos(b.yaw)) / Math.max(0.1, d), k = (1 - d / 18) * (f > 0.3 ? 1 : 0.5);
      b.blind = Math.max(b.blind || 0, 1.2 + k * 3.6);
      if (!n.by && !n.ghost) g.hud.hit(false, false);
    }
  }

  // ---------------- knife
  pick(range, cone) {
    const g = this.game, p = g.player, f = g.camera.getWorldDirection(this._d), eye = g.camera.getWorldPosition(this._o); let best = null, bd = range;
    for (const b of g.ai.bots) {
      if (!b.alive || b.team !== 'red' || Math.abs(b.pos.y - p.pos.y) > 1.7) continue;
      const dx = b.pos.x - p.pos.x, dz = b.pos.z - p.pos.z, d = Math.hypot(dx, dz) || 0.01, h = Math.hypot(f.x, f.z) || 0.01;
      if (d > bd || (dx * f.x + dz * f.z) / (d * h) < (d < 1.1 ? 0.2 : cone) || !g.physics.lineOfSight(eye, b.chestPosition(this._a))) continue;
      best = b; bd = d;
    }
    return best ? { bot: best, dist: bd } : null;
  }
  lunge() {
    const t = this.pick(3.3, 0.8), p = this.game.player; if (!t || t.dist < 1.2) return;
    const k = Math.min(9, (t.dist - 0.9) / 0.13) / t.dist; p.vel.x = (t.bot.pos.x - p.pos.x) * k; p.vel.z = (t.bot.pos.z - p.pos.z) * k;
  }
  stab({ range = 2.5, cone = 0.6, dmg: power = 0, name = 'Knife' } = {}) {
    const g = this.game, t = this.pick(range, cone);
    if (t) {
      const b = t.bot, at = b.chestPosition(this._a).clone(), dmg = power || g.modes.obj && g.modes.obj.knifeDamage || 200, killed = b.takeDamage(dmg, false, null, g.player.pos);
      g.effects.blood(at, this._d); g.audio.stab(); g.hud.hit(killed, false); g.hud.damageNumber(at, dmg, false, killed); g.stats.knifeHits = (g.stats.knifeHits || 0) + 1;
      if (killed) { g.audio.killConfirm(); g.onBotKilled(b, { headshot: false, weapon: name, distance: t.dist }); }
      return;
    }
    g.camera.getWorldPosition(this._o); g.camera.getWorldDirection(this._d);
    const hit = g.physics.raycast(this._o, this._d, 1.9);
    g.breakables.shot(this._o, this._d, hit ? hit.t : 1.7);
    if (hit) { g.effects.impact(hit.point, hit.normal, hit.collider.type === 'crate' ? 'wood' : 'concrete'); g.audio.clink(hit.point, 0.8); if (hit.collider.crate !== undefined) g.breakables.hitCrate(hit.collider.crate, 90, this._o); }
  }

  // ---------------- enemy and teammate throws
  botThrows(dt) {
    const g = this.game; if (g.modes.noBotGrenades || g.endTimer > 0) return;
    this.botTimer -= dt; if (this.botTimer > 0) return;
    this.botTimer = 1.2;
    for (const b of g.ai.bots) {
      if (!b.alive || b.remote || b.zombie || b.blind > 0 || !b.hasLastKnown || !(b.state === 'engage' || b.state === 'chase')) continue;
      const iq = b.skill.iq ?? 0.5, d = Math.hypot(b.lastKnown.x - b.pos.x, b.lastKnown.z - b.pos.z);
      if (d < 9 || d > 27 || Math.random() > 0.05 + iq * 0.22 || b.stateTime < 1.5) continue;
      const flash = Math.random() < 0.3, from = b.eyePosition(V()), T = Math.max(0.75, d / 15), aim = b.lastKnown, spread = (1 - iq) * 4 + 1;
      const vel = V((aim.x + (Math.random() - 0.5) * spread - from.x) / T, 0, (aim.z + (Math.random() - 0.5) * spread - from.z) / T); vel.y = (aim.y - from.y) / T + GRAVITY * T / 2;
      // needs a clear throw: test the first part of the arc
      const probe = from.clone().addScaledVector(vel, 0.35); if (!g.physics.lineOfSight(from, probe)) continue;
      this.spawn(flash ? 'flash' : 'frag', from, vel, flash ? T + 0.3 : T + 1.5, b.team, b); if (b.netId) g.net.sendGrenade(flash ? 'flash' : 'frag', from, vel, flash ? T + 0.3 : T + 1.5, b.netId);
      b.shotPause = 0.7; g.audio.whoosh(0.4, from);
      this.botTimer = b.team === 'red' ? 9 + Math.random() * 9 + (1 - iq) * 9 : 7;
      return;
    }
  }
  // The nearest live frag that could hurt you, for the warning.
  get danger() { let best = null, bd = 8.5; for (const n of this.live) { if (n.kind !== 'frag' || n.team === 'blue') continue; const d = n.pos.distanceTo(this.game.player.pos); if (d < bd) { bd = d; best = n; } } return best; }

  // ---------------- the left hand, in camera space
  animateHand(dt) {
    const H = this.hand; let want = 0, pos, fingers, palm, pose = POSES.hook, show = '';
    if (this.knifeT > 0) {
      const k = 1 - this.knifeT / KNIFE_TIME, s = k < 0.2 ? k / 0.2 : k < 0.45 ? 1 + (k - 0.2) / 0.25 : 2 + (k - 0.45) / 0.55, m = (a, b, q) => a + (b - a) * q * q * (3 - 2 * q);
      want = k > 0.86 ? 0 : 1; show = 'knife'; pose = POSES.fist;
      // up beside the shoulder, a slash across the middle, then away low
      const P = [[-0.24, -0.17, -0.3], [-0.2, 0.0, -0.33], [0.07, -0.045, -0.52], [-0.05, -0.28, -0.36]], i = Math.min(2, Math.floor(s)), q = Math.min(1, s - i);
      pos = this._a.set(m(P[i][0], P[i + 1][0], q), m(P[i][1], P[i + 1][1], q), m(P[i][2], P[i + 1][2], q));
      fingers = [m(0.75, 0.95, Math.min(1, s / 2)), 0.15, -0.6]; palm = [-0.35, -0.55 + 0.3 * Math.min(1, s / 2), -0.6];
    } else if (this.phase === 'sip') {
      const e = (q) => { q = Math.max(0, Math.min(1, q)); return q * q * (3 - 2 * q); }, up = e(this.t / 0.28), tip = e((this.t - 0.24) / 0.2), off = e((this.t - 0.74) / 0.3); want = this.t > 0.9 ? 0 : 1; show = 'bottle'; pose = POSES.over;
      pos = this._a.set(-0.21 + 0.13 * up - 0.12 * off, -0.3 + 0.2 * up + 0.035 * tip - 0.22 * off, -0.34 + 0.05 * tip); fingers = [0.55, 0.45 + 0.35 * tip, -0.4 + 0.5 * tip]; palm = [0.7, -0.15, 0.4 - 0.5 * tip];
    } else if (this.phase) {
      want = this.phase === 'throw' && this.t > 0.24 ? 0 : 1; show = this.phase === 'throw' && this.gone ? '' : this.kind;
      const up = this.phase === 'prime' ? Math.min(1, this.t / 0.22) : 1, sw = this.phase === 'throw' ? Math.min(1, this.t / 0.15) : 0, e = up * up * (3 - 2 * up), hold = Math.sin((this.cook || 0) * 9) * 0.0015;
      pos = this._a.set(-0.2 + 0.045 * e + 0.09 * sw, -0.24 + 0.14 * e + Math.sin(sw * Math.PI) * 0.13 - sw * 0.05 + hold, -0.33 - 0.05 * e + (sw < 0.4 ? sw * 0.25 : 0.1 - (sw - 0.4) * 0.48));
      fingers = [0.45, 0.62 - sw * 0.7, -0.55]; palm = [0.72, -0.12 - sw * 0.5, 0.35 - sw]; pose = show ? POSES.over : POSES.open;
    }
    H.on += (want - H.on) * (1 - Math.exp(-(want ? 22 : 13) * dt)); if (H.on < 0.01 && !want) H.on = 0;
    if (pos) { H.pos.copy(pos); H.quat.copy(handQuat(fingers, palm)); H.pose = pose; }
    this.show = show;
  }

  // Called by the weapon view once the hands are on the gun: takes the left one off it.
  place(L, m, from) {
    const H = this.hand;
    for (const k in this.held) this.held[k].visible = false;
    if (H.on <= 0) return;
    const inv = this._inv ||= new THREE.Matrix4(); inv.copy(m.group.matrix).invert();
    const k = H.on; this._b.copy(H.pos).applyMatrix4(inv);
    L.root.position.lerp(this._b, k);
    this._q.setFromRotationMatrix(inv).multiply(H.quat); L.root.quaternion.slerp(this._q, k);
    blendPose(this._pose, from, H.pose, k, 0); L.setPose(this._pose);
    if (!this.show) return;
    const h = this.held[this.show] ||= gearMesh(this.show);
    if (h.parent !== L.root) L.root.add(h);
    h.visible = true; h.renderOrder = 0;
    if (this.show === 'knife') { h.position.set(0.004, -0.031, -0.074); h.rotation.set(0.1, Math.PI / 2, Math.PI / 2, 'ZYX'); h.scale.setScalar(1.15); }
    else { h.position.set(-0.004, -0.041, -0.078); h.rotation.set(0.2, 0.4, 1.25); h.scale.setScalar(1); if (this.show === 'lure') h.rotation.set(0.15, 0.5, -1.7); }
  }
}

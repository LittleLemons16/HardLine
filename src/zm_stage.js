// Ravenmoor's moving parts: boards, barricades, machines, the crate, the trap, rift pads and the old secret.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SITE, ROOMS } from './maps_zombies.js';
import { soldierGun } from './soldier.js';
import { Kit, bx, cy, glyphTex } from './zm_models.js';
import { ZPERKS, WONDERS, BOARDS, POWERUPS } from './zm_data.js';
import { camoMat } from './gunmodel.js';
import { gearMesh } from './gear.js';
import * as fair from './zm_fair.js';
import { tick as pages } from './zm_story.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), rnd = (a, b) => a + Math.random() * (b - a), pick = (l) => l[(Math.random() * l.length) | 0], cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (t) => { t = cl(t); return t * t * (3 - 2 * t); };

export class Stage {
  build3d() {
    const g = this.game; this.kit = new Kit(g.quality); this.closed = []; this.windows = SITE.windows.map((w) => ({ ...w, boards: BOARDS, pull: 0, queue: [], climber: null, face: Math.atan2(w.nx, w.nz), pos: V(w.x - w.nx * 0.9, 0, w.z - w.nz * 0.9), k: new Array(BOARDS).fill(1), last: 0 }));
    this.mats = { plank: new THREE.MeshStandardMaterial({ color: 0x9a7c5a, roughness: 0.9, map: this.kit.grain }), chalk: new THREE.MeshBasicMaterial({ color: 0xd8e4ea, transparent: true, opacity: 0.62, fog: true }) };
    this.makeBoards(); this.makeDoors(); this.makeWall(); this.makeMachines(); this.makeBox(); this.makeForge(); this.makeTrap(); this.makeStorm(); this.makePads(); this.makeCart(); this.makeQuest();
  }
  stand(m, s) { m.gr.position.set(s.x, s.y || 0, s.z); m.gr.rotation.y = ((s.r || 0) * Math.PI) / 2; this.root.add(m.gr); return m; }
  mesh(parts, mat, parent = this.root) { const m = new THREE.Mesh(parts.length > 1 ? mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p))) : parts[0], mat); (this.trash ||= []).push(m.geometry); m.castShadow = m.receiveShadow = this.game.quality.shadows; parent.add(m); return m; }
  makeBoards() {
    const n = this.windows.length * BOARDS, geo = new THREE.BoxGeometry(2.25, 0.17, 0.045); this.boards = new THREE.InstancedMesh(geo, this.mats.plank, n); this.boards.castShadow = this.boards.receiveShadow = true; this.boards.frustumCulled = false; this.root.add(this.boards);
    this.nails = this.windows.map((w, i) => Array.from({ length: BOARDS }, (_, j) => ({ y: 1.17 + j * 0.175 + ((i * 7 + j * 13) % 5) * 0.012, tilt: (((i * 31 + j * 17) % 9) / 8 - 0.5) * 0.34, out: j % 2 ? -0.17 : -0.215 }))); this.windows.forEach((w) => this.placeBoards(w));
  }
  placeBoards(w) {
    const i = this.windows.indexOf(w), m = this._m ||= new THREE.Matrix4(), q = this._q ||= new THREE.Quaternion(), e = this._e ||= new THREE.Euler(), p = this._a, s = this._b, t = [-w.nz, w.nx];
    for (let j = 0; j < BOARDS; j++) { const b = this.nails[i][j], k = w.k[j], f = 1 - k; p.set(w.x + w.nx * (b.out + f * 1.3) + t[0] * f * 0.5, k > 0.02 ? b.y * k + 0.04 - f * f * 0.3 + Math.sin(f * 3.1) * 0.5 : -1, w.z + w.nz * (b.out + f * 1.3) + t[1] * f * 0.5); if (p.y < 0.03 && k > 0.02) p.y = 0.03; e.set(f * 2.1, w.nx ? Math.PI / 2 : 0, b.tilt + f * 1.4 * (j % 2 ? 1 : -1), 'YXZ'); s.setScalar(k > 0.02 ? 1 : 0.0001); m.compose(p, q.setFromEuler(e), s); this.boards.setMatrixAt(i * BOARDS + j, m); }
    this.boards.instanceMatrix.needsUpdate = true; w.moving = w.k.some((k, j) => k !== (j < w.boards ? 1 : 0));
  }
  tear(w) { if (w.boards <= 0) return; w.boards--; w.moving = true; this.splinter(w); }
  splinter(w) { this.game.audio.crate(V(w.x, 1.5, w.z)); for (let i = 0; i < 3; i++) this.game.effects.impact(V(w.x + rnd(-0.5, 0.5), rnd(1.2, 2), w.z + rnd(-0.5, 0.5)), V(-w.nx, 0.4, -w.nz), 'wood'); }
  makeDoors() {
    const nav = this.game.ai.nav, A = V(), C = V();
    this.doors = SITE.doors.map((d) => {
      const gr = new THREE.Group(); gr.position.set(d.x, 0, d.z); if (!d.ax) gr.rotation.y = Math.PI / 2; this.root.add(gr); const parts = []; for (let i = 0; i < 9; i++) { const b = bx(2.4, 0.2, 0.07); b.rotateZ(((i * 37) % 11) / 11 * 0.5 - 0.25); b.translate(0, 0.2 + i * 0.27, i % 2 ? 0.16 : 0.24); parts.push(b); } for (const s of [-1, 1]) { const b = bx(0.2, 2.9, 0.08); b.rotateZ(s * 0.62); b.translate(0, 1.3, 0.3 * s); parts.push(b); } parts.push(bx(1.1, 0.9, 0.6, -0.45, 0.45, -0.02), bx(0.8, 0.7, 0.55, 0.5, 0.35, 0), bx(0.7, 0.6, 0.5, -0.1, 1.2, 0)); this.mesh(parts, this.mats.plank, gr);
      const o = { ...d, gr, kind: 'door', pos: V(d.x, 0, d.z), box: this.game.physics.addBox(d.x - (d.ax ? 1.12 : 0.2), 0, d.z - (d.ax ? 0.2 : 1.12), d.x + (d.ax ? 1.12 : 0.2), 2.6, d.z + (d.ax ? 0.2 : 1.12), { type: 'wall' }), cut: [], shut: true };
      // routes through a shut door are cut, and put back when it opens
      for (const k of nav.validList) { nav.pos(k, A); if (Math.abs(A.x - d.x) > 3 || Math.abs(A.z - d.z) > 3) continue; const nb = nav.neighbors[k]; if (!nb) continue; const keep = []; for (let q = 0; q < nb.length; q += 2) { nav.pos(nb[q], C); const a = d.ax ? A.z - d.z : A.x - d.x, b = d.ax ? C.z - d.z : C.x - d.x; if (a * b <= 0 && Math.abs((d.ax ? (A.x + C.x) / 2 - d.x : (A.z + C.z) / 2 - d.z)) < 1.4) continue; keep.push(nb[q], nb[q + 1]); } if (keep.length !== nb.length) { o.cut.push([k, nb.filter((_, i) => { const q = i - (i % 2); return !keep.some((v, j) => j % 2 === 0 && v === nb[q]); })]); nav.neighbors[k] = keep; } }
      return o;
    });
  }
  openDoor(d) {
    if (!d.shut) return; d.shut = false; d.t = 0; d.box.active = false; const nav = this.game.ai.nav; for (const [k, l] of d.cut) nav.neighbors[k] = nav.neighbors[k].concat(l); d.cut = []; this.game.audio.crate(d.pos); this.flowT = 0; this.reach();
  }
  reach() { const o = new Set([SITE.first]); for (let n = 0; n < 8; n++) for (const d of this.doors) if (!d.shut && (o.has(d.a) || o.has(d.b))) { o.add(d.a); o.add(d.b); } const fresh = [...o].filter((r) => !this.open.has(r)); this.open = o; if (fresh.length && this.round && this.bodies.length) this.game.hud.notify(SITE.names[fresh[0]].toUpperCase(), 'New area open', 2); }
  makeWall() {
    this.buys = SITE.guns.map((s) => {
      const gr = new THREE.Group(); gr.position.set(s.x, 1.45, s.z); gr.rotation.y = (s.r * Math.PI) / 2; this.root.add(gr);
      if (s.id === 'frag') { for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new THREE.CircleGeometry(0.09, 16), this.mats.chalk); m.position.set((i - 1) * 0.26, 0, 0.03); gr.add(m); } } else { const m = soldierGun(s.id, true).body.clone(); m.traverse((o) => { if (o.isMesh) { o.material = this.mats.chalk; o.castShadow = o.receiveShadow = false; } }); const hold = new THREE.Group(); m.rotation.y = Math.PI / 2; hold.add(m); hold.scale.set(1.35, 1.35, 0.06); const c = new THREE.Box3().setFromObject(hold).getCenter(V()); hold.position.set(-c.x, -c.y, 0.03 - c.z); gr.add(hold); }
      return { ...s, kind: 'gun', pos: V(s.x, 0, s.z) };
    });
    const b = SITE.blade, gr = new THREE.Group(); gr.position.set(b.x, 1.5, b.z); gr.rotation.y = (b.r * Math.PI) / 2; this.root.add(gr); const sh = new THREE.Shape([[-0.42, -0.03], [-0.12, -0.03], [0.4, -0.07], [0.46, 0.05], [-0.12, 0.05], [-0.42, 0.03]].map((q) => new THREE.Vector2(...q))); gr.add(new THREE.Mesh(new THREE.ShapeGeometry(sh).translate(0, 0, 0.03), this.mats.chalk)); this.buys.push({ ...b, kind: 'blade', pos: V(b.x, 0, b.z) });
  }
  makeMachines() { this.machines = SITE.perks.map((s) => ({ ...s, kind: 'perk', pos: V(s.x, 0, s.z), P: ZPERKS[s.id], ...this.stand(this.kit.perk(ZPERKS[s.id]), s) })); this.showPower(); }
  showPower() { for (const m of this.machines) m.on(this.power || m.P.free ? 1 : 0); const map = this.game.map; if (!this.lights) { this.lights = []; map.group.traverse((o) => { if (o.isPointLight) { o.userData.full ??= o.intensity; this.lights.push(o); } }); } }
  makeBox() { this.crate = this.kit.crate(); this.root.add(this.crate.gr); this.shown = this.crate.shown; this.box = { kind: 'box', pos: V(), state: 'idle', t: 0, uses: 0, spot: 0, gun: '', user: '' }; this.moveBox(1); }
  moveBox(i) { const s = SITE.boxes[i], b = this.box; b.spot = i; b.uses = 0; b.state = 'idle'; b.pos.set(s.x, 0, s.z); this.crate.gr.position.set(s.x, 0, s.z); this.crate.gr.rotation.y = (s.r * Math.PI) / 2; this.crate.gr.visible = true; this.showGun(null);
    // only the spot the crate stands on is solid
    for (const c of this.game.physics.boxes) { const n = c.type === 'crateSpot' ? SITE.boxes.findIndex((o) => Math.hypot(o.x - (c.min.x + c.max.x) / 2, o.z - (c.min.z + c.max.z) / 2) < 0.1) : -1; if (n >= 0) c.active = n === i; } }
  // the gun turning over the open crate, or the raven that flies off with it
  showGun(id) {
    if (this.shownId === id) return; this.shownId = id; this.shown.clear(); if (!id) return; if (id === 'raven') { const r = this.kit.raven(); r.gr.scale.setScalar(2.4); r.gr.rotation.y = Math.PI; this.shown.add(r.gr); return; }
    if (id === 'lure') { const m = gearMesh('lure'); m.scale.setScalar(4); this.shown.add(m); return; } const W = WONDERS[id], m = this.kit.gun(W ? W.base : id, W ? camoMat(W.camo) : null); this.shown.add(m); if (W) this.kit.sprite(W.tune(1).beam, 1.1, this.shown, 0, 0, -0.1, 0.16);
  }
  makeForge() {
    const s = SITE.forge, w = SITE.power; this.forge = { kind: 'forge', pos: V(s.x, 0, s.z + 0.5), state: 'idle', t: 0, ...this.stand(this.kit.forge(), s) };
    const sw = new THREE.Group(), m = this.kit.m; sw.position.set(w.x, 1.35, w.z); sw.rotation.y = (w.r * Math.PI) / 2; this.root.add(sw); this.mesh([bx(1.5, 1.5, 0.14, 0, 0.05, 0.05), bx(1.6, 0.06, 0.2, 0, 0.82, 0.07), bx(0.1, 1.2, 0.1, -0.5, -0.4, 0.1)], m.iron, sw); this.mesh([bx(0.34, 0.62, 0.05, 0.28, 0, 0.14), ...[-0.62, 0.62].flatMap((x) => [-0.55, 0.65].map((y) => cy(0.03, 0.03, 0.03).rotateX(Math.PI / 2).translate(x, y, 0.13))), cy(0.02, 0.02, 1.6, -0.45, 1.5, 0.08), cy(0.02, 0.02, 1.6, -0.3, 1.5, 0.08)], m.brass, sw);
    const dial = (x) => { const c = this.kit.plane(0.3, 0.3, new THREE.MeshBasicMaterial({ map: this.dialTex ||= gauge() }), sw, x, 0.4, 0.13), n = this.mesh([bx(0.012, 0.11, 0.01, 0, 0.045, 0)], new THREE.MeshBasicMaterial({ color: 0xc22a1a }), sw); n.position.set(x, 0.4, 0.145); n.rotation.z = 0.9; return [c, n]; }; this.dials = [dial(-0.42), dial(-0.05)]; this.lamps = [-0.45, -0.25, -0.05].map((x) => { const l = this.mesh([cy(0.035, 0.035, 0.04).rotateX(Math.PI / 2)], new THREE.MeshBasicMaterial({ color: 0x551008 }), sw); l.position.set(x, 0.05, 0.14); return l; });
    this.lever = this.mesh([bx(0.06, 0.42, 0.06, 0, 0.21, 0), bx(0.3, 0.08, 0.08, 0, 0.42, 0)], new THREE.MeshStandardMaterial({ color: 0xd23a28, roughness: 0.4, emissive: 0x3a0803 }), sw); this.lever.position.set(0.28, 0, 0.19); this.lever.rotation.x = 0.5; this.switchHalo = this.kit.sprite(0xff5a3a, 1.8, sw, 0.1, 0.1, 0.4, 0.22); this.switch = { kind: 'power', pos: V(w.x, 0, w.z) };
  }
  makeTrap() {
    const s = SITE.trap, n = 7 * 9, geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); this.sparks = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: new THREE.Color(0.9, 2.2, 3.4), transparent: true })); this.sparks.frustumCulled = false; this.sparks.visible = false; this.root.add(this.sparks); this.trapHalo = this.kit.sprite(0x7fd8ff, 4.4, this.root, s.x, 1.5, s.z, 0); this.trapPool = this.kit.pool(0x7fd8ff, 5, 4, this.root, s.x, s.z, 0); const coils = [];
    const wired = !s.train && !s.spin; if (wired) for (const q of [-1.2, 1.2]) for (let i = 0; i < 7; i++) coils.push(cy(0.075, 0.075, 0.05, s.x + q, 0.35 + i * 0.32, s.z, 12)); if (wired) this.mesh(coils, this.kit.m.brass); if (wired) this.mesh([-1.2, 1.2].map((q) => cy(0.035, 0.035, 2.5, s.x + q, 1.25, s.z, 10)), this.kit.m.dark);
    const gr = new THREE.Group(); gr.position.set(s.sx, 1.35, s.sz); this.root.add(gr); this.mesh([bx(0.36, 0.52, 0.1), bx(0.4, 0.05, 0.14, 0, 0.27, 0)], this.kit.m.iron, gr); this.mesh([bx(0.05, 0.2, 0.05, 0, -0.08, 0.09)], this.kit.m.brass, gr); this.trapLamp = this.mesh([cy(0.045, 0.045, 0.05, 0, 0, 0).rotateX(Math.PI / 2).translate(0, 0.14, 0.06)], new THREE.MeshBasicMaterial({ color: 0x441111 }), gr); this.trap = { kind: 'trap', pos: V(s.sx, 0, s.sz), on: 0, cool: 0 }; this.trapHalo.visible = this.trapPool.visible = wired;
  }
  makeStorm() { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(8 * 8 * 6), 3)); this.bolt = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: new THREE.Color(0.8, 2.4, 3.6), transparent: true })); this.bolt.frustumCulled = false; this.bolt.visible = false; this.root.add(this.bolt); this.boltT = 0; }
  zigzag(attr, at, a, b, n, amp) { const P = V().copy(a), Q = V(); for (let i = 1; i <= n; i++) { Q.lerpVectors(a, b, i / n); if (i < n) { Q.x += rnd(-amp, amp); Q.y += rnd(-amp, amp); Q.z += rnd(-amp, amp); } attr.setXYZ(at++, P.x, P.y, P.z); attr.setXYZ(at++, Q.x, Q.y, Q.z); P.copy(Q); } return at; }
  makePads() { this.pads = SITE.pads.map((s, i) => ({ ...s, i, kind: 'pad', pos: V(s.x, 0, s.z), cool: 0, ...this.stand(this.kit.pad(), s) })); }
  makeCart() { this.carts = SITE.carts.map((s) => ({ ...s, kind: 'cart', pos: V(s.x, 0, s.z), ...this.stand(this.kit.cart(), s) })); }
  // ravens that watch, urns that drink, and a statue that waits
  makeQuest() {
    this.quest = { step: 0, mask: 0, urn: [0, 0, 0] }; this.ravens = SITE.ravens.map((s, i) => ({ ...s, i, at: V(s.x, s.y + 0.16, s.z), gone: 0, ...this.stand(this.kit.raven(), s) })); this.urns = SITE.urns.map((s, i) => ({ ...s, i, pos: V(s.x, 0, s.z), k: 0, ...this.stand(this.kit.urn(), s) })); this.statue = { kind: 'statue', pos: V(SITE.statue.x, 0, SITE.statue.z) };
    this.eyes = [-1, 1].map((s) => this.kit.sprite(0x9a5aff, 0.3, this.root, SITE.statue.x + s * 0.055, SITE.statue.y, SITE.statue.z + 0.16, 0)); this.souls = []; this.candles = []; if (SITE.fair) fair.build(this);
  }
  // a kill's soul flying into an urn
  soul(from, to) { const s = this.kit.sprite(0x5affc0, 0.55, this.root, from.x, from.y + 1, from.z, 0.9); this.souls.push({ s, a: V(from.x, 1, from.z), b: V(to.x, 1.05, to.z), t: 0 }); }
  // the edge of whichever room this spot is in, for bodies thrown through the air
  inRoom(p) { for (const [x0, z0, x1, z1] of Object.values(ROOMS)) if (p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1) { const x = cl(p.x, x0 + 0.4, x1 - 0.4), z = cl(p.z, z0 + 0.4, z1 - 0.4); return x !== p.x || z !== p.z ? [x, z] : null; } return null; }

  // ------------------------------------------------------------ moving all of it
  animate(dt) {
    const g = this.game, t = this.time, near = (o, r = 24) => Math.abs(o.pos.x - g.player.pos.x) < r && Math.abs(o.pos.z - g.player.pos.z) < r; this.kit.time.value = t; pages(this, t);
    for (const w of this.windows) { if (w.pull > 0) w.pull -= dt; if (w.held > 0) w.held -= dt; if (!w.moving) continue; for (let j = 0; j < BOARDS; j++) { const to = j < w.boards ? 1 : 0; w.k[j] = to > w.k[j] ? Math.min(1, w.k[j] + dt * 3.4) : Math.max(to, w.k[j] - dt * 1.8); } this.placeBoards(w); }
    for (const d of this.doors) if (!d.shut && d.gr.visible) { d.t += dt; const k = smooth(d.t / 0.9); d.gr.position.y = k * 3.2; d.gr.rotation.z = k * 0.2; d.gr.scale.setScalar(1 - k * 0.7); if (k >= 1) d.gr.visible = false; }
    if (this.power) this.machines.forEach((m, i) => { if (near(m)) m.tick(t, i); }); else this.machines.forEach((m, i) => { if (m.P.free && near(m)) m.tick(t, i); }); for (const c of this.carts) if (near(c)) c.tick(t);
    this.forge.tick(dt, this.power, this.forge.state === 'work', g.effects); this.lever.rotation.x += ((this.power ? 2.6 : 0.5) - this.lever.rotation.x) * Math.min(1, dt * 7); this.dials.forEach(([, n], i) => { n.rotation.z += ((this.power ? -0.7 + Math.sin(t * (5 + i * 3)) * 0.06 : 0.9) - n.rotation.z) * Math.min(1, dt * 3); }); this.lamps.forEach((l, i) => l.material.color.setHex(this.power ? 0x58ff7a : Math.sin(t * 4 + i) > 0 ? 0xd02a12 : 0x3a0a06)); this.switchHalo.material.color.setHex(this.power ? 0x5aff8a : 0xff5a3a);
    for (const p of this.pads) { if (p.cool > 0) p.cool -= dt; p.tick(dt, !this.power ? 0 : p.cool > 0 ? 0.18 : 1); }
    if (this.boltT > 0) { this.boltT -= dt; this.bolt.material.opacity = Math.max(0, this.boltT / 0.14); if (this.boltT <= 0) this.bolt.visible = false; }
    const q = this.quest; for (const r of this.ravens) { const dead = q.mask & (1 << r.i); r.halo.material.opacity = this.power ? 0.3 + 0.15 * Math.sin(t * 3 + r.i) : 0.04; if (dead && r.gone < 1.6) { r.gone += dt; r.gr.position.y = r.y + r.gone * r.gone * 1.2; r.gr.rotation.y += dt * 9; r.gr.scale.setScalar(Math.max(0.01, 1 - r.gone / 1.6)); if (r.gone >= 1.6) r.gr.visible = false; } } for (const u of this.urns) { u.k += (q.urn[u.i] - u.k) * Math.min(1, dt * 3); u.tick(t, u.k, q.step === 2 && q.urn[u.i] < 1); } for (const e of this.eyes) e.material.opacity = q.step === 3 ? 0.7 + 0.3 * Math.sin(t * 4) : 0;
    for (let i = this.souls.length - 1; i >= 0; i--) { const s = this.souls[i]; s.t += dt * 1.15; s.s.position.lerpVectors(s.a, s.b, smooth(s.t)); s.s.position.y += Math.sin(cl(s.t) * Math.PI) * 1.3; if (s.t >= 1) { this.root.remove(s.s); s.s.material.dispose(); this.souls.splice(i, 1); } }
    // the building runs on its last bit of battery until someone finds the switch
    this.glowK = (this.glowK ?? 0.5) + ((this.power ? 1.08 : 0.5) - (this.glowK ?? 0.5)) * Math.min(1, dt * 2.2); this.lights.forEach((l, i) => { const dip = Math.sin(t * 1.7 + i * 5) + Math.sin(t * 4.3 + i * 9) > (this.power ? 1.985 : 1.72) ? 0.25 + Math.random() * 0.5 : 1; l.intensity = l.userData.full * this.glowK * dip; });
    if (SITE.fair) fair.tick(this, dt); this.tickBox(dt); this.tickTrap(dt); if (this.spin) { this.spin.t -= dt; if (this.spin.t <= 0) this.spin = null; } for (const m of ['zforge', 'zforge3', 'zstorm', 'zsun', 'zgale']) { const c = camoMat(m); if (c.map) { c.map.offset.set(Math.sin(t * 0.13) * 0.2, t * 0.06); c.emissiveIntensity = (c.userData.glow || 1) * (0.8 + 0.25 * Math.sin(t * 2.6)); } }
  }
  tickBox(dt) {
    const b = this.box, g = this.game; b.t += dt; this.crate.tick(dt, this.time, b.state === 'roll' || b.state === 'ready' || b.state === 'raven');
    if (b.state === 'roll') { const k = cl(b.t / 3.8), n = Math.floor(15 * Math.sqrt(k)); if (n !== b.n) { b.n = n; this.showGun(this.reel[(n * 5 + b.uses * 3) % this.reel.length]); if (n < 15) g.audio.tick(); } this.shown.position.set(0, 0.7 + k * 0.55, 0); this.shown.rotation.y = Math.sin(b.t * 2) * 0.08; if (k >= 1 && this.lead) this.settle(); }
    else if (b.state === 'ready') { this.shown.position.y = 1.25 - 0.45 * cl((b.t - 4) / 6); this.shown.rotation.y = Math.sin(b.t * 1.3) * 0.3; if (b.t > 10 && this.lead) this.boxTo('close'); }
    else if (b.state === 'raven') { this.shown.position.y = 1.25 + b.t * b.t * 0.8; this.shown.rotation.y += dt * 5; if (b.t > 2.4 && this.lead) { const o = SITE.boxes.map((_, i) => i).filter((i) => i !== b.spot); this.moveBox(pick(o)); } }
    else if (b.state === 'close') { this.showGun(null); if (b.t > 1 && this.lead) this.boxTo('idle'); }
  }
  boxTo(state) { const b = this.box, g = this.game; if (b.state === state) return; b.state = state; b.t = 0; b.n = -1; if (state === 'roll') g.audio.chime(this.crate.gr.position); if (state === 'ready') { this.showGun(b.gun); g.audio.sparkle(this.crate.gr.position); } if (state === 'raven') { this.speak('zcrate', 1, 0.8); this.showGun('raven'); g.audio.sting('lose'); g.hud.notify('THE CRATE IS MOVING', 'Points returned. Follow the blue light.', 2.8); } if (state === 'close' || state === 'idle') this.showGun(null); }
  // the night train: three runs through the shed, and nothing on the rails survives one
  tickTrain(dt) {
    const t = this.trap, s = SITE.trap, g = this.game, cars = s.train.cars, p = g.player; this.trapLamp.material.color.set(!this.power ? 0x331111 : t.on > 0 ? 0xffcc44 : t.cool > 0 ? 0xaa3322 : 0x33ff66);
    if (t.on <= 0) { if (t.ran) { t.ran = false; for (const c of cars) c.gr.visible = false; } return; }
    const was = 25 - t.on; t.on -= dt; if (t.on <= 0) t.cool = 45; const e = 25 - t.on; if (!t.ran) { t.ran = true; g.audio.toll(); g.hud.notify('THE NIGHT TRAIN IS COMING', 'Stay off the rails', 2.6, 'bad'); }
    let run = -1; [2.6, 10.2, 17.8].forEach((at, i) => { if (was < at - 1.4 && e >= at - 1.4) g.audio.trainHorn(this._a.set(i % 2 ? 24 : -24, 2, s.z)); if (e >= at && e < at + 6) run = i; if (was < at && e >= at) g.audio.trainPass(this._a.set(0, 1, s.z)); });
    const dir = run % 2 ? -1 : 1, head = run < 0 ? 0 : dir * (-34 + (e - [2.6, 10.2, 17.8][run]) * 19), hits = [];
    cars.forEach((c) => { const x = head - dir * c.off; c.gr.visible = run >= 0 && Math.abs(x) < 27; if (!c.gr.visible) return; c.gr.position.set(x, 0, s.z); c.gr.rotation.y = dir > 0 ? 0 : Math.PI; hits.push([x - c.len / 2 - 0.3, x + c.len / 2 + 0.3]); });
    if (run < 0) return; const on = (q) => Math.abs(q.z - s.z) < 1.75 && hits.some(([a, b]) => q.x > a && q.x < b), far = Math.abs(p.pos.z - s.z) + Math.max(0, Math.abs(p.pos.x) - 21); if (far < 14) p.addShake(dt * (1.6 - far * 0.1));
    if (this.lead) { for (const b of this.bodies) if (b.alive && on(b.pos)) { if (b.big) b.hp -= 5200 * dt; else b.hp = 0; g.effects.blood && g.effects.blood(b.chestPosition(V()), V(dir, 0.3, 0)); if (b.hp <= 0) b.die(false, null); } for (const b of g.ai.allies) if (!b.remote && b.alive && on(b.pos)) { b.pos.z = s.z + (b.pos.z > s.z ? 1.95 : -1.95); } }
    if (p.alive && !p.down && on(p.pos)) { const side = p.pos.z > s.z ? 1 : -1; p.vel.z = side * 9; p.vel.x += dir * 4; p.pos.z = s.z + side * 1.8; if (this.time > (t.bite || 0)) { t.bite = this.time + 0.8; p.takeDamage(60, V(p.pos.x - dir * 3, 1, s.z), 'The night train'); p.addShake(1.2); } }
  }
  tickTrap(dt) {
    if (SITE.trap.train) { if (this.trap.cool > 0) this.trap.cool -= dt; this.tickTrain(dt); return; } if (SITE.trap.spin) { fair.spin(this, dt); return; }
    const t = this.trap, s = SITE.trap; if (t.cool > 0) t.cool -= dt; this.trapLamp.material.color.set(!this.power ? 0x331111 : t.on > 0 ? 0x66ddff : t.cool > 0 ? 0xaa3322 : 0x33ff66); const f = t.on > 0 ? rnd(0.4, 0.8) : 0; this.trapHalo.material.opacity = f; this.trapPool.material.opacity = f; if (t.on <= 0) { this.sparks.visible = false; return; }
    t.on -= dt; if (t.on <= 0) t.cool = 45; this.sparks.visible = true; const A = this.sparks.geometry.attributes.position; let i = 0; for (let j = 0; j < 7; j++) i = this.zigzag(A, i, this._a.set(s.x - 1.05, rnd(0.2, 2.4), s.z + rnd(-0.2, 0.2)).clone(), this._b.set(s.x + 1.05, rnd(0.2, 2.4), s.z + rnd(-0.2, 0.2)).clone(), 9, 0.14); A.needsUpdate = true; if (Math.random() < dt * 9) this.game.audio.zap(t.pos, 0.35);
    const inTrap = (q) => Math.abs(q.x - s.x) < 1.15 && Math.abs(q.z - s.z) < 0.55; if (this.lead) for (const b of this.bodies) if (b.alive && inTrap(b.pos)) { if (b.big) b.hp -= 1200 * dt; else b.hp = 0; if (b.hp <= 0) b.die(Math.random() < 0.4, null); } const p = this.game.player; if (p.alive && !p.down && inTrap(p.pos) && this.time > (t.bite || 0)) { t.bite = this.time + 0.5; p.takeDamage(30, V(s.x, 1, s.z), 'Shock Trap'); }
  }
  // the green sign floating where a power-up lies; `n` is the number everyone knows it by
  putDrop(n, id, x, z) { const G = glyphTex(POWERUPS[id].glyph, '#8dffb0'), gr = new THREE.Group(), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: G, color: new THREE.Color(1.5, 1.8, 1.5), fog: false })); s.scale.setScalar(0.72); this.kit.sprite(0x3dff7a, 1.9, gr, 0, 0, 0, 0.55); gr.add(s); const pool = this.kit.pool(0x3dff7a, 2.4, 2.4, gr, 0, 0, 0.5); pool.position.y = -1.03; gr.position.set(x, 1.1, z); this.root.add(gr); this.drops.push({ n, id, gr, tex: G, t: POWERUPS[id].prize ? 90 : 28, pos: V(x, 0, z) }); this.game.audio.sparkle(gr.position); }
  cutDrop(i) { const d = this.drops[i]; this.root.remove(d.gr); d.tex.dispose(); d.gr.children.forEach((c) => c.material.dispose()); this.drops.splice(i, 1); }
  strike() { for (const l of this.lights) l.intensity = l.userData.full; this.shown.clear(); this.root.parent?.remove(this.root); this.boards.dispose(); for (const t of this.trash) t.dispose(); this.root.traverse((o) => { if (o.material && o.material.map && o.material.map.isCanvasTexture) o.material.map.dispose(); if (o.isInstancedMesh) o.dispose(); }); this.kit.dispose(); }
}
function gauge() { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#14100c'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#e8dfc4'; g.beginPath(); g.arc(64, 64, 56, 0, 7); g.fill(); g.strokeStyle = '#3a2a1a'; g.lineWidth = 6; g.stroke(); g.lineWidth = 4; for (let i = 0; i <= 8; i++) { const a = Math.PI * (0.85 + i * 0.1625); g.strokeStyle = i > 6 ? '#c22a1a' : '#2a2018'; g.beginPath(); g.moveTo(64 + Math.cos(a) * 36, 64 + Math.sin(a) * 36); g.lineTo(64 + Math.cos(a) * 48, 64 + Math.sin(a) * 48); g.stroke(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
export { SITE, ROOMS, soldierGun, mergeGeometries, THREE };

// The Hardline: one glowing line across the map. Kills, holding ground next to it and surges push it; whoever shoves it into the other
// team's base wins. On your own side of it you reload faster and heal sooner, so stepping over is a gamble.
import * as THREE from 'three';
import { Objective, openSpot } from './objectives.js';

const BLUE = '#5ab8ff', RED = '#ff5a4a', GOLD = '#ffd34d', flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), cl = (v, a, b) => Math.max(a, Math.min(b, v));
const NEAR = 11, SURGE_R = 4, SURGE_T = 5, SURGE_LIFE = 40, SURGE_PUSH = 0.12, sum = (l) => l.reduce((a, b) => a + b, 0);

export class Hardline extends Objective {
  constructor(game, group) {
    super(game, group);
    const b = game.map.bounds, base = game.settings.scoreLimit;
    this.noKillScore = true; this.reach = b.maxZ * 0.74;
    this.dir = game.online && game.net.mySide() === 1 ? -1 : 1; // which way your own base lies
    this.k = 0; this.shown = 0; // how far the line has gone towards the enemy base: -1 yours, 1 theirs
    this.kill = base <= 20 ? 0.055 : base <= 30 ? 0.04 : 0.028; this.hold = base <= 20 ? 0.0042 : base <= 30 ? 0.0032 : 0.0024;
    this.surge = null; this.surgeT = 20; this.surgeN = 0; this.side_ = 0; this.said = 0; this.home = true;
    this.wall = this.curtain(b); this.ring = this.surgeMesh(); this.tellScore(); this.place();
  }
  // a low curtain of light: brightest on the ground, in the colour of whoever holds the far side
  curtain(b) {
    const w = b.maxX - b.minX + 6, h = 5, m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { t: { value: 0 }, front: { value: new THREE.Color() }, back: { value: new THREE.Color() }, hot: { value: 0 }, span: { value: w } },
      vertexShader: 'varying vec2 p; void main(){ p = vec2(uv.x, position.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 p; uniform float t, hot, span; uniform vec3 front, back;
        void main(){ float y = max(0.0, p.y), x = p.x * span; vec3 c = gl_FrontFacing ? front : back; float wave = 0.75 + 0.25 * sin(x * 1.7 + t * 2.1) * sin(x * 0.63 - t * 1.3), top = smoothstep(4.6, 0.6, y);
        float core = smoothstep(0.09, 0.03, abs(y - 0.13)), halo = exp(-abs(y - 0.13) * 3.4), rail = smoothstep(0.03, 0.008, abs(y - 2.6)), rise = smoothstep(0.93, 1.0, fract(y * 0.5 - t * 0.4)) * smoothstep(0.25, 0.0, abs(fract(x * 0.5) - 0.5));
        float a = clamp(core + halo * 0.62 + rail * 0.55 + rise * top * 0.6 + top * wave * (0.13 + hot * 0.16), 0.0, 1.0); gl_FragColor = vec4(mix(c * (1.7 + hot), vec3(2.6), core) + c * rail, a); }`
    });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 1, 1).translate((b.minX + b.maxX) / 2, h / 2 - 0.02, 0), m); q.frustumCulled = false; q.renderOrder = 5; this.group.add(q);
    // the plane faces +z: seen from there you look towards -z
    const blue = new THREE.Color(0x2f8fe0), red = new THREE.Color(0xe0402c); m.uniforms.front.value.copy(this.dir > 0 ? red : blue); m.uniforms.back.value.copy(this.dir > 0 ? blue : red);
    // light on the ground either side of it
    const c = document.createElement('canvas'); c.width = 4; c.height = 128; const x = c.getContext('2d'), gr = x.createLinearGradient(0, 0, 0, 128), up = this.dir > 0 ? '224,64,44' : '47,143,224', dn = this.dir > 0 ? '47,143,224' : '224,64,44'; gr.addColorStop(0, `rgba(${up},0)`); gr.addColorStop(0.44, `rgba(${up},0.55)`); gr.addColorStop(0.49, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.51, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.56, `rgba(${dn},0.55)`); gr.addColorStop(1, `rgba(${dn},0)`); x.fillStyle = gr; x.fillRect(0, 0, 4, 128); const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.own = true;
    const mat = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }); mat.color.setScalar(1.5); const floor = new THREE.Mesh(new THREE.PlaneGeometry(w, 5).rotateX(-Math.PI / 2).translate((b.minX + b.maxX) / 2, 0.035, 0), mat); floor.renderOrder = 4; floor.frustumCulled = false; q.add(floor); return q;
  }
  surgeMesh() {
    const g = new THREE.Group(), mat = (o) => new THREE.MeshBasicMaterial({ color: 0xffd34d, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...o });
    g.rim = new THREE.Mesh(new THREE.RingGeometry(SURGE_R - 0.22, SURGE_R, 56).rotateX(-Math.PI / 2), mat({ opacity: 0.85 })); g.fill = new THREE.Mesh(new THREE.CircleGeometry(SURGE_R - 0.3, 48).rotateX(-Math.PI / 2), mat({ opacity: 0.3 }));
    g.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 30, 8, 1, true).translate(0, 15, 0), mat({ opacity: 0.35, blending: THREE.AdditiveBlending })); g.core = new THREE.Mesh(new THREE.OctahedronGeometry(0.34).translate(0, 1.5, 0), mat({ opacity: 1 }));
    g.add(g.rim, g.fill, g.beam, g.core); g.visible = false; this.group.add(g); return g;
  }
  get z() { return -this.dir * this.shown * this.reach; }
  // metres past the line, counted from a team's own side: below zero is home ground
  past(o, team) { return (this.z - o.pos.z) * this.dir * (team === 'blue' ? 1 : -1); }
  onOwn(o, team) { return this.past(o, team) < 0; }
  place() { this.wall.position.z = this.z; }
  tellScore() { const g = this.game, us = cl(Math.round(50 + this.k * 50), 0, 100); g.teamScore = us; g.enemyScore = 100 - us; g.hud.setScore(g.teamScore, g.enemyScore, g.limit); }
  push(by, why) {
    const g = this.game; if (!g.modes.leads || g.endTimer > 0) return; this.k = cl(this.k + by * (1 + Math.max(0, g.time - 210) / 130), // long matches speed up
      -1, 1); if (why) this.flash = 1; this.tellScore();
    if (Math.abs(this.k) >= 1) { g.endTimer = 1.6; }
  }
  // called for everyone who goes down, whoever did it
  onDeath(team) { this.push(team === 'red' ? this.kill : -this.kill, true); }
  // people come back on their own ground, a safe way behind the line
  spawnScore(team, sp) { const d = this.past({ pos: sp }, team); return d > -2 ? -150 - d * 3 : d > -12 ? -45 : d < -48 ? -12 : 0; }
  // quicker reloads at home
  tune(d) { if (this.home) for (const k of ['reload', 'reloadEmpty', 'reloadStart', 'reloadPer', 'reloadEnd']) if (d[k]) d[k] *= 0.65; return d; }
  heals() { return this.home; }
  newSurge() {
    const g = this.game, b = g.map.bounds, at = openSpot(g, (Math.random() - 0.5) * b.maxX * 1.1, cl(this.z + (Math.random() - 0.5) * 8, -b.maxZ * 0.8, b.maxZ * 0.8), 14); this.setSurge({ n: ++this.surgeN, pos: at, by: 0, t: SURGE_LIFE });
  }
  setSurge(s, quiet) { this.surge = s; this.ring.visible = !!s; if (!s) return; this.ring.position.set(s.pos.x, s.pos.y + 0.06, s.pos.z); if (!quiet) { this.game.hud.notify('SURGE', 'Hold it to throw the line forward', 2.4, 'streak'); this.game.audio.radio(); } }
  took(team) {
    const g = this.game, us = team === 'blue', p = g.player; g.effects.flashAt(this.ring.position, 14, 0.5, us ? 0x5ab8ff : 0xff5a4a, 18); g.audio.power(); this.flash = 1.6;
    if (us && p.alive && flat(p.pos, this.surge.pos) < SURGE_R + 1.5) this.reward('Surge Taken', 250); g.hud.notify(us ? 'WE TOOK THE SURGE' : 'THEY TOOK THE SURGE', us ? 'The line jumps forward' : 'Push them back', 2.2, us ? 'streak' : 'bad'); this.setSurge(null);
  }
  updateSurge(dt) {
    const g = this.game, s = this.surge, lead = g.modes.leads;
    if (!s) { if (lead && g.endTimer <= 0 && (this.surgeT -= dt) <= 0) { this.newSurge(); this.surgeT = 30; } return; }
    s.t -= dt; const n = [0, 0]; for (const o of this.people) if (o.alive && flat(o.pos, s.pos) < SURGE_R && Math.abs(o.pos.y - s.pos.y) < 2.5) n[o.isPlayer || o.team === 'blue' ? 0 : 1]++;
    const way = Math.sign(n[0] - n[1]); if (n[0] && n[1]) { /* fought over: nothing moves */ } else if (way) s.by = cl(s.by + (way * dt * Math.min(1.6, 0.75 + 0.25 * sum(n))) / SURGE_T, -1, 1); else s.by -= Math.sign(s.by) * Math.min(Math.abs(s.by), dt / 9);
    if (lead) { if (Math.abs(s.by) >= 1) { const us = s.by > 0; this.took(us ? 'blue' : 'red'); this.push(us ? SURGE_PUSH : -SURGE_PUSH, true); return; } if (s.t <= 0 && Math.abs(s.by) < 0.05) { this.setSurge(null); this.surgeT = 12; return; } }
    const c = s.by > 0.03 ? BLUE : s.by < -0.03 ? RED : GOLD, R = this.ring; for (const m of R.children) m.material.color.set(c); R.fill.scale.setScalar(Math.max(0.02, Math.abs(s.by))); R.core.rotation.y += dt * 2.2; R.core.position.y = Math.sin(g.time * 2.4) * 0.12;
  }
  update(dt) {
    const g = this.game, p = g.player, u = this.wall.material.uniforms; this.updateSurge(dt);
    // more boots next to the line push it slowly
    let n = 0; for (const o of this.people) if (o.alive && Math.abs(o.pos.z - this.z) < NEAR) n += o.isPlayer || o.team === 'blue' ? 1 : -1; if (n && g.time > 6) this.push(cl(n, -3, 3) * this.hold * dt);
    this.shown += (this.k - this.shown) * (1 - Math.exp(-3.2 * dt)); this.place(); u.t.value = g.time % 600; this.flash = Math.max(0, (this.flash || 0) - dt * 1.4); u.hot.value = this.flash;
    const home = this.onOwn(p, 'blue'); if (home !== this.home && Math.abs(this.past(p, 'blue')) > 0.35) { this.home = home; g.weapons.retune(); if (p.alive && g.time > 3) { g.hud.notify(home ? 'HOME GROUND' : 'ENEMY GROUND', home ? 'Faster reloads and healing' : 'You are on their radar. No boosts here.', 1.8, home ? 'streak' : 'bad'); g.audio.zap(p.pos, 0.25); } }
    for (const b of g.ai.bots) if (b.alive && !b.remote && b.hp < 100 && g.time - b.lastDamaged > 2 && this.onOwn(b, b.team)) b.hp = Math.min(100, b.hp + 14 * dt);
    const w = this.k > 0.6 ? 1 : this.k < -0.6 ? -1 : Math.abs(this.k) < 0.45 ? 0 : this.said; if (w !== this.said) { this.said = w; if (w) g.hud.notify(w > 0 ? 'THEIR BASE IS CLOSE' : 'THE LINE IS AT OUR BASE', w > 0 ? 'One more push!' : 'Hold them here!', 2.6, w > 0 ? 'streak' : 'bad'); }
    this.prompt = p.alive && this.surge && flat(p.pos, this.surge.pos) < SURGE_R ? 'TAKING THE SURGE' : '';
    if ((this.jobT -= dt) <= 0) { this.jobT = 0.7; this.plan(); }
  }
  plan() {
    const g = this.game, b = g.map.bounds, s = this.surge; this.jobs.clear();
    for (const team of ['blue', 'red']) {
      const bots = this.alive(team).filter((o) => !o.isPlayer && !o.remote), fwd = this.dir * (team === 'blue' ? -1 : 1);
      if (s) bots.sort((a, c) => flat(a.pos, s.pos) - flat(c.pos, s.pos)).slice(0, Math.ceil(bots.length / 2)).forEach((o, i) => this.jobs.set(o, { pos: s.pos, r: 2.4, urgent: i < 2 && flat(o.pos, s.pos) > 2.6 && !o.seeing, hunt: true, stop: 2 }));
      for (const o of bots) { if (this.jobs.has(o)) continue; o.lane ??= (Math.random() - 0.5) * 1.5; this.jobs.set(o, { pos: { x: o.lane * b.maxX, y: 0, z: cl(this.z + fwd * 2, b.minZ + 4, b.maxZ - 4) }, r: 8, hunt: true }); }
    }
  }
  marks(out) { const s = this.surge; if (s) out.push({ x: s.pos.x, y: s.pos.y + 2.4, z: s.pos.z, icon: 'ϟ', text: 'SURGE', color: s.by > 0.03 ? BLUE : s.by < -0.03 ? RED : GOLD, dist: true, ping: s.t > SURGE_LIFE - 4 }); }
  // the minimap: whose ground is whose
  chart(c, X, Z) {
    const b = this.game.map.bounds, x0 = X(b.minX), w = X(b.maxX) - x0, top = Z(b.minZ), end = Z(b.maxZ), at = Z(this.z), up = this.dir > 0 ? 'rgba(255,70,50,0.24)' : 'rgba(70,160,255,0.24)', dn = this.dir > 0 ? 'rgba(70,160,255,0.24)' : 'rgba(255,70,50,0.24)';
    c.fillStyle = up; c.fillRect(x0, top, w, at - top); c.fillStyle = dn; c.fillRect(x0, at, w, end - at); c.fillStyle = '#ffffff'; c.fillRect(x0, at - 1, w, 2);
    if (this.surge) { c.fillStyle = GOLD; c.beginPath(); c.arc(X(this.surge.pos.x), Z(this.surge.pos.z), 5, 0, 7); c.fill(); }
  }
  // someone on the wrong side gives themselves away
  seen(o) { return o.team === 'red' && this.past(o, 'red') > 0.5; }
  verdict(win) { return Math.abs(this.k) >= 0.999 ? (win ? 'You pushed the line into their base' : 'They pushed the line into your base') : 'Time ran out'; }
  // online: how far the line is, seen from side 0, and the surge
  pack(my) { const m = my ? -1 : 1, s = this.surge, r = (v) => Math.round(v * 1000) / 1000; return [r(this.k * m), s ? [s.n, r(s.pos.x), r(s.pos.y), r(s.pos.z), r(s.by * m), Math.ceil(s.t)] : 0, this.surgeN]; }
  apply(o, my, us, them, first) {
    const m = my ? -1 : 1, k = cl(+o[0] || 0, -1, 1) * m, jump = k - this.k; if (Math.abs(jump) > 0.02) this.flash = 1; this.k = k; if (first) this.shown = k; const q = o[1], s = this.surge; this.surgeN = +o[2] || 0;
    if (q && (!s || s.n !== q[0])) { if (s) this.gone(jump); this.setSurge({ n: q[0], pos: new THREE.Vector3(+q[1], +q[2], +q[3]), by: q[4] * m, t: +q[5] }, first); } else if (q) { s.by = q[4] * m; s.t = +q[5]; } else if (s) this.gone(jump);
  }
  gone(jump) { if (Math.abs(this.surge.by) > 0.6 && Math.abs(jump) > SURGE_PUSH * 0.4) this.took(jump > 0 ? 'blue' : 'red'); else this.setSurge(null); this.surgeT = 20; }
}

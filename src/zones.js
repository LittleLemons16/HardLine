// Three Zones: A, B and C are open to both teams. Stand in one to take it; every zone you hold keeps scoring, so holding two of the three wins.
import * as THREE from 'three';
import { Objective, openSpot } from './objectives.js';

const BLUE = '#5ab8ff', RED = '#ff5a4a', FREE = '#ffd34d', NAMES = ['A', 'B', 'C'], R = 6.5, TAKE = 7, TICK = 3, cl = (v, a, b) => Math.max(a, Math.min(b, v)), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), r1 = (v) => Math.round(v * 10) / 10;

export class ThreeZones extends Objective {
  constructor(game, group) {
    super(game, group);
    this.noKillScore = true; this.tick = TICK; this.said = 0; this.bar = document.getElementById('zone-bar');
    const b = game.map.bounds, L = game.map.lake, far = b.maxZ * (L ? 0.62 : 0.56), side = b.maxX * 0.28, spots = [openSpot(game, side, far, 15, 3, 14), L ? this.island(L) : openSpot(game, 0, 0, 16, 3, 14), openSpot(game, -side, -far, 15, 3, 14)];
    // seen from side 0, which starts at +z: A is close to them, C close to side 1
    this.zones = spots.map((pos, i) => { const z = { i, n: NAMES[i], pos, by: 0, own: 0, us: 0, them: 0 }; z.mesh = this.ring(z); return z; });
    this.bar.innerHTML = this.zones.map((z) => `<div><i></i><b>${z.n}</b></div>`).join(''); document.body.classList.add('zones'); this.show();
  }
  // the middle of the island, reached by boat or by wading
  island(L) { const nav = this.game.ai.nav, p = new THREE.Vector3(); let best = null, bs = 1e9; for (const k of nav.validList) { nav.pos(k, p); const d = Math.hypot(p.x, p.z); if (d > 9 || p.y > 0.6 || L.reach(p.x, p.z) > -2) continue; let shut = 0; for (let a = 0; a < 8; a++) if (this.game.physics.footprintBlocked(p.x + Math.cos(a * 0.785) * 2.6, p.z + Math.sin(a * 0.785) * 2.6, 0.35, p.y, 1.7, 0.45)) shut++; const s = d + shut * 2; if (s < bs) { bs = s; best = p.clone(); } } return best || openSpot(this.game, 0, 0, 20); }
  ring(z) {
    const mat = (o) => new THREE.MeshBasicMaterial({ color: FREE, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...o }), g = new THREE.Group();
    g.rim = new THREE.Mesh(new THREE.RingGeometry(R - 0.28, R, 72).rotateX(-Math.PI / 2), mat({ opacity: 0.85 })); g.fill = new THREE.Mesh(new THREE.CircleGeometry(R - 0.34, 56).rotateX(-Math.PI / 2), mat({ opacity: 0.16 }));
    g.wall = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 1.5, 56, 1, true).translate(0, 0.75, 0), mat({ opacity: 0.1, blending: THREE.AdditiveBlending })); g.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 34, 8, 1, true).translate(0, 17, 0), mat({ opacity: 0.3, blending: THREE.AdditiveBlending }));
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.font = '700 104px Teko, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#ffffff'; x.fillText(z.n, 64, 74); const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.own = true;
    g.sign = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4).rotateX(-Math.PI / 2).translate(0, 0.02, 0), mat({ map, opacity: 0.55 })); g.add(g.rim, g.fill, g.wall, g.beam, g.sign); g.position.set(z.pos.x, z.pos.y + 0.07, z.pos.z); this.group.add(g); return g;
  }
  clear() { document.body.classList.remove('zones'); this.bar.innerHTML = ''; super.clear(); }

  // ---------------- the rules
  inside(o, z) { return o.alive && flat(o.pos, z.pos) < R && Math.abs(o.pos.y - z.pos.y) < 3; }
  update(dt) {
    const g = this.game, p = g.player, lead = g.modes.leads; let here = null;
    for (const z of this.zones) {
      let us = 0, them = 0; for (const o of this.people) if (this.inside(o, z)) { if (o.isPlayer || o.team === 'blue') us++; else them++; } z.us = us; z.them = them; const way = us && them ? 0 : Math.sign(us - them), n = Math.min(3, us + them);
      if (way) z.by = cl(z.by + (way * dt * (0.7 + 0.3 * n)) / TAKE, -1, 1); else if (!us && !them) z.by += Math.sign(z.own - z.by) * Math.min(Math.abs(z.own - z.by), dt / 14); // left alone it goes back to whoever holds it
      if (lead && g.endTimer <= 0) { if (z.own && Math.sign(z.by) !== z.own && Math.abs(z.by) > 0.02) this.owner(z, 0); if (Math.abs(z.by) >= 1 && z.own !== Math.sign(z.by)) this.owner(z, Math.sign(z.by)); }
      if (this.inside(p, z)) { here = z; if (us && them && Math.floor(g.time) !== Math.floor(g.time - dt)) g.awardXp(5); }
      this.paint(z);
    }
    if (lead && g.endTimer <= 0 && (this.tick -= dt) <= 0) { this.tick += TICK; const n = [0, 0]; for (const z of this.zones) if (z.own) n[z.own > 0 ? 0 : 1]++; if (n[0]) this.score('blue', n[0]); if (n[1] && g.endTimer <= 0) this.score('red', n[1]); }
    this.prompt = !here || !p.alive ? '' : here.us && here.them ? `${here.n} IS CONTESTED` : here.own > 0 && here.by >= 1 ? '' : here.own > 0 ? `SECURING ${here.n}` : `TAKING ${here.n}`;
    if ((this.showT = (this.showT || 0) - dt) <= 0) { this.showT = 0.1; this.show(); }
    if ((this.jobT -= dt) <= 0) { this.jobT = 0.8; this.plan(); }
  }
  owner(z, own) {
    const g = this.game, was = z.own; z.own = own; if (!own) { if (was > 0) { g.hud.notify(`WE ARE LOSING ${z.n}`, 'Someone is standing in it', 1.8, 'bad'); g.audio.radio(); } return; }
    const us = own > 0, held = this.zones.filter((q) => q.own === own).length; g.effects.flashAt(new THREE.Vector3(z.pos.x, z.pos.y + 1, z.pos.z), 12, 0.45, us ? 0x5ab8ff : 0xff5a4a, 16); if (us) g.audio.power(); else g.audio.radio();
    if (us && this.inside(g.player, z)) { this.reward('Zone Taken', 200); g.stats.captures = (g.stats.captures || 0) + 1; }
    g.hud.notify(us ? `WE HOLD ${z.n}` : `THEY TOOK ${z.n}`, held === 3 ? (us ? 'All three are ours!' : 'They have all three. Take one back!') : us ? `${held} of 3 zones` : 'Take it back', 2, us ? 'streak' : 'bad');
  }
  paint(z) {
    const g = this.game, fight = z.us > 0 && z.them > 0, c = fight ? '#ffffff' : z.own > 0 ? BLUE : z.own < 0 ? RED : FREE, m = z.mesh, lit = Math.abs(z.by) > 0.02 ? (z.by > 0 ? BLUE : RED) : FREE; m.rim.material.color.set(c); m.wall.material.color.set(c); m.beam.material.color.set(c); m.sign.material.color.set(c); m.fill.material.color.set(lit);
    const k = z.own && Math.abs(z.by) >= 1 ? 1 : Math.max(0.02, Math.abs(z.by)); m.fill.scale.setScalar(k); m.fill.material.opacity = z.us || z.them ? 0.24 + 0.08 * Math.sin(g.time * 6) : 0.15; m.wall.material.opacity = fight ? 0.16 + 0.08 * Math.sin(g.time * 9) : 0.1; m.beam.material.opacity = 0.3 * cl((flat(g.player.pos, z.pos) - R) / 9, 0, 1); // not in your face
  }
  show() {
    this.zones.forEach((z, i) => {
      const el = this.bar.children[i]; if (!el) return; const cls = `${z.own > 0 ? 'us' : z.own < 0 ? 'them' : ''}${z.us && z.them ? ' fight' : ''}`, w = Math.round(Math.abs(z.by) * 100), key = cls + w + (z.by > 0); if (z.key === key) return; z.key = key; el.className = cls; el.firstChild.style.width = w + '%'; el.firstChild.className = z.by > 0 ? 'us' : 'them';
    });
  }

  // ---------------- bots
  plan() {
    this.jobs.clear();
    for (const team of ['blue', 'red']) {
      const s = team === 'blue' ? 1 : -1, bots = this.alive(team).filter((o) => !o.isPlayer && !o.remote), sent = [0, 0, 0]; if (!this.game.player.remote && team === 'blue') this.zones.forEach((z, i) => { if (this.inside(this.game.player, z)) sent[i] += 0.6; });
      const todo = bots.map((b) => { const near = this.zones.map((z) => flat(b.pos, z.pos)); return { b, near, m: Math.min(...near) }; }).sort((a, c) => a.m - c.m);
      for (const { b, near } of todo) {
        let best = 0, bs = Infinity; this.zones.forEach((z, i) => { const mine = z.own === s, foe = s > 0 ? z.them : z.us, v = near[i] + sent[i] * 26 + (mine && !foe && Math.abs(z.by) >= 1 ? 58 : 0) - (mine && foe ? 14 : 0) - (b.goal === i ? 9 : 0); if (v < bs) { bs = v; best = i; } });
        sent[best]++; b.goal = best; const z = this.zones[best], d = near[best]; this.jobs.set(b, { pos: z.pos, r: R * 0.72, urgent: d > R * 0.7 && d < 24 && !b.seeing, hunt: d > R, stop: R * 0.5, zone: z });
      }
    }
  }
  // too close to what they are doing to bother with a vehicle
  busy(b) { const j = this.jobs.get(b); return !!j && flat(b.pos, j.pos) < 34; }
  // people come back near what they hold and away from what the others hold
  spawnScore(team, sp) { const s = team === 'blue' ? 1 : -1; let v = 0; for (const z of this.zones) { const d = Math.hypot(sp.x - z.pos.x, sp.z - z.pos.z); if (d < 11) v -= 40; else if (z.own === s && d < 42) v += 14; else if (z.own === -s && d < 26) v -= 24; } return v; }

  // ---------------- what you see
  marks(out) {
    const p = this.game.player; for (const z of this.zones) { if (p.alive && this.inside(p, z)) continue; const fight = z.us && z.them, ours = z.own > 0; out.push({ x: z.pos.x, y: z.pos.y + 2.8, z: z.pos.z, icon: z.n, text: fight ? 'FIGHT' : ours ? (z.them ? 'DEFEND' : 'HOLD') : 'TAKE', color: ours ? BLUE : z.own < 0 ? RED : FREE, dist: true, ping: ours && z.them > 0 }); }
  }
  chart(c, X, Z) {
    const k = Math.abs(X(R) - X(0)); for (const z of this.zones) { const x = X(z.pos.x), y = Z(z.pos.z), col = z.own > 0 ? '70,160,255' : z.own < 0 ? '255,70,50' : '255,211,77'; c.fillStyle = `rgba(${col},0.32)`; c.strokeStyle = `rgba(${col},0.95)`; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, Math.max(6, k), 0, 7); c.fill(); c.stroke(); }
    c.save(); c.font = '700 11px Rajdhani, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; for (const z of this.zones) { c.save(); c.translate(X(z.pos.x), Z(z.pos.z)); c.rotate(-this.game.player.yaw); c.fillStyle = '#ffffff'; c.fillText(z.n, 0, 0.5); c.restore(); } c.restore();
  }
  verdict(win) { const g = this.game; return Math.max(g.teamScore, g.enemyScore) >= g.limit ? (win ? 'Your team held more of the map' : 'They held more of the map') : 'Time ran out'; }

  // ---------------- online: every zone as [x, y, z, how far it is taken, who holds it], seen from side 0
  pack(my) { const m = my ? -1 : 1; return this.zones.map((z) => [r1(z.pos.x), r1(z.pos.y), r1(z.pos.z), Math.round(z.by * m * 100), z.own * m]); }
  apply(o, my, us, them, first) {
    const m = my ? -1 : 1; o.forEach((q, i) => {
      const z = this.zones[i]; if (!z || !Array.isArray(q)) return; const [x, y, w, by, own] = q.map(Number); if (![x, y, w, by, own].every(Number.isFinite)) return;
      if (Math.hypot(x - z.pos.x, w - z.pos.z) > 0.2) { z.pos.set(x, y, w); z.mesh.position.set(x, y + 0.07, w); } z.by = cl((by / 100) * m, -1, 1); const now = Math.sign(own) * m; if (now !== z.own) { if (first) z.own = now; else this.owner(z, now || 0); }
    });
  }
}

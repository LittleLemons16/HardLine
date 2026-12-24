// Shooting range: soldiers that stand, walk and run at known distances, and numbers for every hit.
import * as P from './props.js';
import { basics, paint } from './surfaces.js';
import { damageAt } from './weapons.js';

const LINE = 48, $ = (id) => document.getElementById(id);
// metres from the line, how far left and right they go, and how fast
const TARGETS = [
  { m: 10, x: -8 }, { m: 25, x: -5 }, { m: 50, x: -9 }, { m: 100, x: -4 },
  { m: 15, x: 1.5, to: 10, v: 1.7 }, { m: 30, x: -1, to: 10.5, v: 3.2 }, { m: 50, x: -5, to: 10, v: 2.4 }, { m: 75, x: -10, to: 10, v: 4.6, run: true }
];
const HOLD = ['primary', 'secondary', 'loadout', 'perks', 'builds', 'loadouts'], FAR = [10, 25, 50, 75, 100], PAGE = 0.42; // the last: a pause this long starts a new spray
const PACE = [['Moving', 1], ['Fast', 1.6], ['Still', 0]];

export function buildRange(k) {
  basics(k); for (const c of ['plank', 'plankDark', 'tinGreen', 'concrete']) paint(k, c); k.perimeter(4.6, 'concrete');
  for (const x of [-9, -3, 3, 9]) { k.solid(x - 2.2, 0, LINE - 0.3, x + 2.2, 0.95, LINE + 0.3, 'plank', 'barrier'); k.decoBox(4.6, 0.07, 0.8, x, 0.98, LINE, 'plankDark'); }
  for (const x of [-12, -6, 6, 12]) k.decoBox(0.16, 3.1, 0.16, x, 1.55, LINE + 0.35, 'steel'); for (const x of [-12, -6, 6, 12]) k.decoBox(0.16, 3.1, 0.16, x, 1.55, LINE + 7, 'steel'); k.decoBox(26, 0.12, 8, 0, 3.15, LINE + 3.6, 'tinGreen');
  P.textSign(k, 'SHOOTING RANGE', 0, 3.75, LINE + 0.2, 8, 0.8, 's');
  for (const m of [10, 25, 50, 75, 100]) { const z = LINE - m; k.decoBox(26, 0.012, 0.14, 0, 0.012, z, 'lineWhite'); P.textSign(k, m + ' m', -12.6, 1.9, z, 2, 0.8, 's'); k.decoBox(0.1, 1.5, 0.1, -12.6, 0.75, z - 0.08, 'steel'); }
  for (const [x, z] of [[-6.5, LINE - 18], [8, LINE - 38], [-1.5, LINE - 62], [5, LINE - 90]]) { k.decoBox(0.66, 0.94, 0.045, x, 1.3, z, 'target'); k.decoBox(0.06, 0.86, 0.06, x, 0.43, z, 'bark'); }
  P.hesco(k, -7, -57, 4, true); P.hesco(k, 0, -57, 4, true); P.hesco(k, 7, -57, 4, true); k.crate(-12, 57, 1.2); k.crate(12, 56.5, 1.2); P.pallets(k, 11, 53, 4); P.bench(k, -11, 53, 1);
  for (const [x, z] of [[-13, 30], [13, 8], [-13, -14], [13, -36]]) k.lampPost(x, z); for (const [x, z] of [[-20, 30], [21, 12], [-21, -12], [20, -34], [-20, -50], [-8, -68], [9, -70]]) k.tree(x, z, 'pine', 1.3, false);
  k.spawn(0, 52); k.spawn(-3, 53); k.spawn(3, 53); k.spawn(0, -50);
}

export class Range {
  constructor(game) {
    this.game = game; game.trying = JSON.parse(JSON.stringify(Object.fromEntries(HOLD.map((k) => [k, game.settings[k]])))); this.info = $('range-info'); this.more = !game.touching || game.pad.on; this.spray = []; this.counted = 0; this.noRespawn = true; this.noKillScore = true; this.prompt = ''; this.pace = 0; this.el = $('range-panel'); this.el.classList.remove('hidden'); document.body.classList.add('training');
    this.men = game.ai.enemies.slice(0, TARGETS.length); this.men.forEach((b, i) => this.own(b, TARGETS[i])); this.fragT = 0; this.held = JSON.stringify(game.loadoutBuilds());
    this.onKey = (e) => { if (game.state !== 'playing') return; if (e.code === 'KeyN') this.clearNumbers(); else if (e.code === 'KeyM') this.nextPace(); else if (e.code === 'KeyL') this.guns(); else if (e.code === 'KeyJ') this.toggle(); }; window.addEventListener('keydown', this.onKey);
    this.el.onclick = (e) => { const b = e.target.closest('[data-do]'); if (!b) return; e.stopPropagation(); if (b.dataset.do === 'pace') this.nextPace(); else if (b.dataset.do === 'clear') this.clearNumbers(); else if (b.dataset.do === 'more') this.toggle(); else this.guns(); };
    this.clearNumbers();
  }
  own(b, t) {
    b.dummy = true; b.name = 'Target'; b.spot = t; b.dir = 1; b.first = 0; b.took = 0;
    const hurt = b.takeDamage.bind(b); b.takeDamage = (n, head, ...rest) => { const real = Math.min(n, Math.max(0, b.hp)), down = hurt(n, head, ...rest); this.note(b, n, real, !!head, down); return down; };
    b.update = (dt) => {
      if (!b.alive) { if (b.dying) b.updateDeath(dt); if ((b.back -= dt) <= 0) this.place(b); return; }
      const t2 = b.spot, v = (t2.v || 0) * PACE[this.pace][1]; if (b.took && this.game.time - b.lastDamaged > 4) { b.hp = 100; b.took = 0; }
      if (v) { b.pos.x += b.dir * v * dt; if (b.pos.x > t2.to) { b.pos.x = t2.to; b.dir = -1; } else if (b.pos.x < t2.x) { b.pos.x = t2.x; b.dir = 1; } b.vel.set(b.dir * v, 0, 0); } else b.vel.set(0, 0, 0);
      const want = v && t2.run ? -b.dir * Math.PI / 2 : Math.PI; b.yaw += Math.atan2(Math.sin(want - b.yaw), Math.cos(want - b.yaw)) * Math.min(1, dt * 8); b.alert = 0; b.seeing = false; b.animate(dt, v);
    };
    this.place(b);
  }
  place(b) { const t = b.spot; b.spawn({ x: t.v ? t.x + Math.random() * (t.to - t.x) : t.x, z: LINE - t.m, yaw: Math.PI }); b.back = 1.6; b.took = 0; b.animate(1 / 60, 0); }
  note(b, n, real, head, down) {
    const g = this.game, at = g.time; if (!b.took) b.first = at; b.took++; this.hits++; if (head) this.heads++; this.damage += real;
    this.last = { n: Math.round(n), head, far: Math.round(b.pos.distanceTo(g.player.pos)) }; if (down) { this.down++; this.kill = { shots: b.took, time: at - b.first }; }
  }
  onKill() { /* targets give no points */ }
  hurt() { return 0; }
  clearNumbers() { const s = this.game.stats; s.shots = s.hits = this.counted = 0; this.spray = []; this.board = ''; this.hits = this.heads = this.down = this.damage = 0; this.last = this.kill = null; this.shown = ''; this.draw(); }
  nextPace() { this.pace = (this.pace + 1) % PACE.length; this.game.audio.uiClick(); this.draw(); }
  guns() { const g = this.game; g.pause(); g.ui.gunsmith.open(0); }
  // back from the pause menu, maybe with another gun
  resumed() { const g = this.game, now = JSON.stringify(g.loadoutBuilds()); if (now === this.held) return; this.held = now; g.newLoadout = false; g.weapons.setLoadout(...g.loadoutBuilds()); g.weapons.refill(); this.clearNumbers(); }
  draw() {
    const g = this.game, s = g.stats, w = g.weapons.def, l = this.last, k = this.kill, touch = g.touching && !g.pad.on;
    const cells = [['Last hit', l ? `${l.n}${l.head ? ' head' : ''}` : '-'], ['Distance', l ? l.far + ' m' : '-'], ['Accuracy', s.shots ? Math.min(100, Math.round((s.hits / s.shots) * 100)) + '%' : '-'], ['Hits to drop', k ? k.shots : '-'], ['Time to drop', k ? (k.time < 0.02 ? 'instant' : k.time.toFixed(2) + ' s') : '-'], ['Dropped', this.down]];
    const html = `<b class="rg-gun">${w ? w.name : ''}</b><div class="rg-row">${cells.map(([a, b]) => `<span><b>${b}</b>${a}</span>`).join('')}</div><div class="rg-btns"><button type="button" data-do="pace">Targets: ${PACE[this.pace][0]}${touch ? '' : ' <kbd>M</kbd>'}</button><button type="button" data-do="clear">Clear${touch ? '' : ' <kbd>N</kbd>'}</button><button type="button" data-do="more" class="${this.more ? 'on' : ''}">Recoil${touch ? '' : ' <kbd>J</kbd>'}</button><button type="button" data-do="guns">Try any gun${touch ? '' : ' <kbd>L</kbd>'}</button></div>`;
    if (html !== this.shown) { this.shown = html; this.el.innerHTML = html; }
  }
  toggle() { this.more = !this.more; this.board = ''; this.game.audio.uiClick(); this.draw(); }
  // every shot of the last spray, in degrees from where the first one went
  watch() {
    const g = this.game, p = g.player, n = g.stats.shots, was = this.aim; this.aim = { x: -(p.yaw - p.recoilYaw), y: p.pitch + p.recoilPitch, t: g.time }; if (n === this.counted || !was) return; if (n < this.counted) { this.counted = n; return; } this.counted = n;
    if (!this.spray.length || g.time - this.spray[this.spray.length - 1].t > Math.max(PAGE, 90 / (g.weapons.def.rpm || 600))) this.spray = [{ ...was, x: 0, y: 0, x0: was.x, y0: was.y, t: g.time }]; else { const o = this.spray[0], r = 180 / Math.PI; this.spray.push({ x: Math.atan2(Math.sin(was.x - o.x0), Math.cos(was.x - o.x0)) * r, y: (was.y - o.y0) * r, t: g.time }); if (this.spray.length > 120) this.spray.pop(); }
  }
  // what the gun does by itself, if nobody held it down
  natural(d) { const l = [[0, 0]], k = d.recoilAds; let x = 0, y = 0; for (let i = 1; i < Math.min(d.mag, 30); i++) { y += d.recoilV * (i <= 3 ? 1.25 : 1) * k; x += Math.sin(i * 0.75 + 1.3) * 0.7 * d.recoilH * k; l.push([x, y]); } return l; }
  details() {
    const d = this.game.weapons.def, e = this.info; e.classList.toggle('hidden', !this.more || !d); if (!this.more || !d) return; const key = [d.name, d.damage, d.recoilV, d.recoilH, d.mag, this.spray.length, this.spray.length ? this.spray[0].t : 0].join(); if (key === this.board) return; this.board = key;
    if (!e.firstChild) e.innerHTML = '<div><b>Recoil</b><canvas width="300" height="300"></canvas><small><i></i>you <i class="n"></i>the gun alone</small></div><table></table>';
    const body = (m) => damageAt(d, m) * (d.chestMult || 1) * (d.pellets || 1), hits = (v) => Math.max(1, Math.ceil(100 / v - 1e-6)); e.querySelector('table').innerHTML = `<tr><th></th><th>Damage</th><th>Hits</th><th>Time</th></tr>${FAR.map((m) => { const n = hits(body(m)); return `<tr><td>${m} m</td><td>${Math.round(body(m))}</td><td>${n}</td><td>${n === 1 ? 'instant' : (((n - 1) * 60) / d.rpm).toFixed(2) + ' s'}</td></tr>`; }).join('')}<tr><td>Head</td><td>×${+(d.headMult || 1).toFixed(2)}</td><td>${hits(damageAt(d, 10) * (d.headMult || 1) * (d.pellets || 1))}</td><td></td></tr>`;
    const c = e.querySelector('canvas'), g = c.getContext('2d'), N = this.natural(d), all = [...N.map(([x, y]) => ({ x, y })), ...this.spray], top = Math.max(2.5, ...all.map((p) => p.y)) * 1.12, wide = Math.max(1.2, ...all.map((p) => Math.abs(p.x))) * 1.2, low = Math.min(0, ...all.map((p) => p.y)), k = Math.min(262 / (top - low), 140 / wide), X = (x) => 150 + x * k, Y = (y) => 280 - (y - low) * k;
    g.clearRect(0, 0, 300, 300); g.strokeStyle = 'rgba(255,255,255,0.13)'; g.lineWidth = 1; for (let q = 0; q < 40; q++) { if (Y(q) < 0) break; g.beginPath(); g.moveTo(0, Y(q)); g.lineTo(300, Y(q)); g.stroke(); } g.beginPath(); g.moveTo(150, 0); g.lineTo(150, 300); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.5)'; g.lineWidth = 3; g.setLineDash([7, 7]); g.beginPath(); N.forEach(([x, y], i) => (i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y)))); g.stroke(); g.setLineDash([]); g.strokeStyle = 'rgba(255,211,77,0.45)'; g.lineWidth = 2; g.beginPath(); this.spray.forEach((p, i) => (i ? g.lineTo(X(p.x), Y(p.y)) : g.moveTo(X(p.x), Y(p.y)))); g.stroke(); g.fillStyle = '#ffd34d'; for (const p of this.spray) { g.beginPath(); g.arc(X(p.x), Y(p.y), 5.5, 0, 7); g.fill(); }
  }
  update(dt) {
    this.watch(); this.details(); const g = this.game, w = g.weapons; if (w.getAmmoInfo().reserve < 60) w.addReserve(1); if (!g.gear.frags || !g.gear.tacs) { if ((this.fragT += dt) > 2.5) { this.fragT = 0; g.gear.refill(); } }
    if (g.player.pos.y < -5 || g.player.health < 100) g.player.health = 100; if (g.pad.on && g.pad.hit(8)) this.nextPace(); this.draw();
  }
  clear() { window.removeEventListener('keydown', this.onKey); this.info.classList.add('hidden'); Object.assign(this.game.settings, this.game.trying || {}); this.game.trying = null; this.game.saveSettings(true); this.el.onclick = null; this.el.classList.add('hidden'); document.body.classList.remove('training'); this.game.training = false; }
}

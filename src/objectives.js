// Capture the Flag and Search and Destroy.
import * as THREE from 'three';
import { r1 } from './modes_net.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const BLUE = '#5ab8ff', RED = '#ff5a4a', GOLD = '#ffd34d', other = (t) => (t === 'blue' ? 'red' : 'blue');

// Open, reachable ground near a wished-for spot.
export function openSpot(g, x, z, reach = 9, room = 2.2, low = 0) {
  const nav = g.ai.nav, p = V(); let best = null, bs = -1e9;
  for (const k of nav.validList) {
    nav.pos(k, p); const d = Math.hypot(p.x - x, p.z - z); if (d > reach || p.y > 1.2 || (g.map.lake && g.map.lake.reach(p.x, p.z) > -2)) continue;
    let open = 0; for (let a = 0; a < 8; a++) if (!g.physics.footprintBlocked(p.x + Math.cos(a * 0.785) * room, p.z + Math.sin(a * 0.785) * room, 0.35, p.y, 1.7, 0.45)) open++;
    const nb = nav.neighbors[k].length, s = open * 1.6 + nb * 0.12 - d * 0.55 - Math.abs(p.y) * low; if (s > bs) { bs = s; best = p.clone(); }
  }
  return best || nav.pos(nav.nearest(x, z), V());
}
// Spots at a team's end of the map; blue starts at +z.
const homeZ = (g, team) => g.map.bounds.maxZ * 0.72 * ((team === 'blue') !== (g.online && g.net.mySide() === 1) ? 1 : -1);
const nameOf = (o) => (o.isPlayer ? 'You' : o.name);

export class Objective {
  constructor(game, group) { this.game = game; this.group = new THREE.Group(); group.add(this.group); this.prompt = ''; this.jobT = 0; this.jobs = new Map(); }
  get people() { return [this.game.player, ...this.game.ai.bots]; }
  side(team) { return this.people.filter((o) => (o.isPlayer ? 'blue' : o.team) === team); }
  alive(team) { return this.side(team).filter((o) => o.alive); }
  job(bot) { return this.jobs.get(bot) || null; }
  score(team, n = 1) { const g = this.game; if (g.endTimer > 0) return; if (team === 'blue') g.teamScore += n; else g.enemyScore += n; g.hud.setScore(g.teamScore, g.enemyScore, g.limit); if ((g.teamScore >= g.limit || g.enemyScore >= g.limit) && g.endTimer <= 0) g.endTimer = 2; }
  near(list, p) { let b = null, bd = Infinity; for (const o of list) { const d = flat(o.pos, p); if (d < bd) { bd = d; b = o; } } return b; }
  reward(label, xp) { const g = this.game; if (xp >= 150) g.challenges.note('obj'); g.hud.medal(label, xp); g.awardXp(xp); g.stats.score += xp; }
  clear() { this.group.parent?.remove(this.group); this.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && !o.material.userData.shared) { if (o.material.map && o.material.map.isCanvasTexture && o.material.map.own) o.material.map.dispose(); o.material.dispose(); } }); this.game.hud.setUse('', -1); }
}

// ---------------------------------------------------------------- capture the flag
const FLAG_BACK = 25;
export class CaptureFlag extends Objective {
  constructor(game, group) {
    super(game, group);
    this.noKillScore = true;
    this.flags = {};
    for (const team of ['blue', 'red']) {
      const home = openSpot(game, 0, homeZ(game, team), 14), mesh = this.build(team);
      mesh.position.copy(home);
      this.flags[team] = { team, home, mesh, pos: home.clone(), state: 'home', by: null, t: 0 };
      const pad = new THREE.Mesh(new THREE.RingGeometry(1.35, 1.55, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: team === 'blue' ? BLUE : RED, transparent: true, opacity: 0.75, depthWrite: false })); pad.position.copy(home); pad.position.y += 0.05; this.group.add(pad); this.flags[team].pad = pad;
    }
  }
  build(team) {
    const g = new THREE.Group(), pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 2.5, 8).translate(0, 1.25, 0), new THREE.MeshStandardMaterial({ color: 0xb9bdc2, metalness: 0.7, roughness: 0.4 }));
    const geo = new THREE.PlaneGeometry(1.15, 0.72, 14, 4).translate(0.58, 2.08, 0), cloth = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: team === 'blue' ? 0x2f86d8 : 0xd23a2c, side: THREE.DoubleSide, roughness: 0.85, emissive: team === 'blue' ? 0x0d2c4a : 0x4a120c }));
    pole.castShadow = cloth.castShadow = true; g.add(pole, cloth, new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8).translate(0, 2.52, 0), pole.material)); g.cloth = cloth; g.rest = geo.attributes.position.array.slice();
    this.group.add(g); return g;
  }
  wave(f, t) {
    const P = f.mesh.cloth.geometry.attributes.position, R = f.mesh.rest;
    for (let i = 0; i < P.count; i++) { const x = R[i * 3]; P.setZ(i, Math.sin(x * 5 - t * 6) * 0.09 * x); P.setY(i, R[i * 3 + 1] - x * x * 0.07 + Math.sin(x * 4 - t * 5) * 0.02 * x); } P.needsUpdate = true;
  }
  drop(f) { const by = f.by, g = this.game; f.state = 'dropped'; f.t = FLAG_BACK; f.pos.set(by.pos.x, g.physics.groundHeight(by.pos.x, by.pos.z, 0.3, by.pos.y + 1), by.pos.z); f.by = null; f.mesh.rotation.set(0, 0, 0.35); if (f.team === 'red' && by.isPlayer) g.hud.notify('FLAG DROPPED', 'It goes back in 25 seconds', 2); }
  // Everything that can happen to a flag; the leader's rules and the news from a leader both end up here.
  take(f, o) {
    const g = this.game, team = other(f.team); f.state = 'taken'; f.by = o; g.audio.radio(); g.hud.feed(nameOf(o), 'took the flag', '⚑', false, team === 'blue' ? 'ally' : 'enemy');
    if (o.isPlayer) { g.hud.notify('YOU HAVE THE FLAG', 'Bring it to your base', 2.4, 'streak'); this.reward('Flag Taken', 50); } else g.hud.notify(team === 'blue' ? 'WE HAVE THEIR FLAG' : 'THEY TOOK YOUR FLAG', team === 'blue' ? `Protect ${o.name}` : 'Stop the runner!', 2.2);
  }
  back(f, o) { const g = this.game; this.reset(f); if (o) g.audio.uiClick(); g.hud.notify(f.team === 'blue' ? (o ? 'YOUR FLAG IS SAFE' : 'YOUR FLAG IS BACK') : 'ENEMY FLAG IS BACK', '', 1.8); if (o && o.isPlayer) this.reward('Flag Returned', 100); }
  scored(f, o) { const g = this.game, us = f.team === 'red'; this.reset(f); g.audio.killConfirm(); g.hud.notify(us ? 'FLAG CAPTURED!' : 'THEY SCORED', o ? (o.isPlayer ? 'You did it!' : `by ${o.name}`) : '', 2.6, 'streak'); if (o && o.isPlayer) { this.reward('Flag Capture', 400); g.stats.captures = (g.stats.captures || 0) + 1; } }
  // online: [state, carrier, x, y, z] for side 0 and side 1
  pack(my) { const id = (o) => (!o ? '' : o.isPlayer ? this.game.net.myId : o.netId || o.peerId || ''); return [0, 1].map((s) => { const f = this.flags[s === my ? 'blue' : 'red'], p = f.state === 'home' ? f.home : f.pos; return [['home', 'taken', 'dropped'].indexOf(f.state), id(f.by), ...(f.state === 'taken' ? [0, 0, 0] : [r1(p.x), r1(p.y), r1(p.z)])]; }); }
  apply(list, my, us, them, first) {
    const g = this.game;
    list.forEach((q, s) => {
      const f = this.flags[s === my ? 'blue' : 'red'], st = ['home', 'taken', 'dropped'][q[0]], was = f.state, by = f.by; if (!st) return;
      if (st === 'taken') { const o = q[1] === g.net.myId ? g.player : g.net.who(q[1]); if (!o || (was === 'taken' && by === o)) return; if (first) { f.state = 'taken'; f.by = o; } else this.take(f, o); }
      else if (st === 'dropped') { if (was === 'taken' && by) this.drop(f); f.state = 'dropped'; f.t = FLAG_BACK; f.by = null; f.pos.set(+q[2], +q[3], +q[4]); f.mesh.rotation.set(0, 0, 0.35); }
      else if (was !== 'home') { if (first) this.reset(f); else if (was === 'taken' && (f.team === 'red' ? us > g.teamScore : them > g.enemyScore)) this.scored(f, by); else this.back(f, was === 'dropped' && g.player.alive && f.team === 'blue' && flat(g.player.pos, f.pos) < 2.4 ? g.player : null); }
      if (st === 'home' && Math.hypot(f.home.x - q[2], f.home.z - q[4]) > 0.2) { f.home.set(+q[2], +q[3], +q[4]); f.pos.copy(f.home); f.pad.position.set(f.home.x, f.home.y + 0.05, f.home.z); }
    });
  }
  reset(f) { f.state = 'home'; f.by = null; f.pos.copy(f.home); f.mesh.rotation.set(0, 0, 0); }
  update(dt) {
    const g = this.game;
    for (const f of Object.values(this.flags)) {
      if (g.modes.leads) this.rules(f, dt);
      const o = f.by; f.mesh.visible = !(o && o.isPlayer);
      if (o) { const yaw = o.yaw || 0; f.pos.copy(o.pos); f.mesh.position.set(o.pos.x + Math.sin(yaw) * 0.32, o.pos.y + (o.prone ? 0 : 0.35), o.pos.z + Math.cos(yaw) * 0.32); f.mesh.rotation.set(0.12, yaw + Math.PI, 0); } else f.mesh.position.copy(f.pos);
      this.wave(f, g.time);
    }
    const mine = this.flags.blue, theirs = this.flags.red;
    this.prompt = theirs.by === g.player ? (mine.state === 'home' ? 'BRING THE FLAG HOME' : 'YOUR FLAG IS GONE. GET IT BACK FIRST') : '';
    this.jobT -= dt; if (this.jobT <= 0) { this.jobT = 0.5; this.plan(); }
  }
  rules(f, dt) {
    const g = this.game;
      if (f.state === 'taken' && (!f.by.alive || !this.people.includes(f.by))) this.drop(f);
      if (f.state === 'dropped') { f.t -= dt; if (f.t <= 0) this.back(f, null); }
      if (f.state !== 'taken' && g.endTimer <= 0) for (const o of this.people) {
        if (!o.alive || flat(o.pos, f.pos) > 1.7 || Math.abs(o.pos.y - f.pos.y) > 2) continue;
        const team = o.isPlayer ? 'blue' : o.team;
        if (team !== f.team) {
          this.take(f, o); break;
        }
        if (f.state === 'dropped') { this.back(f, o); break; }
      }
      if (f.state === 'taken') {
        const o = f.by, team = other(f.team), home = this.flags[team];
        if (home.state === 'home' && flat(o.pos, home.home) < 2.2 && g.endTimer <= 0) {
          this.scored(f, o); this.score(team);
        }
      }
  }
  plan() {
    this.jobs.clear();
    for (const team of ['blue', 'red']) {
      const own = this.flags[team], foe = this.flags[other(team)], bots = this.alive(team).filter((o) => !o.isPlayer && !o.remote); if (!bots.length) continue;
      const free = bots.filter((b) => foe.by !== b).sort((a, b) => flat(a.pos, foe.pos) - flat(b.pos, foe.pos));
      if (foe.by && !foe.by.isPlayer) this.jobs.set(foe.by, { pos: own.state === 'home' ? own.home : openWait(own), urgent: true });
      if (own.state === 'dropped') { const b = this.near(free, own.pos); if (b) { this.jobs.set(b, { pos: own.pos, urgent: true }); free.splice(free.indexOf(b), 1); } }
      if (own.state === 'taken') for (const b of free.slice().sort((a, c) => flat(a.pos, own.pos) - flat(c.pos, own.pos)).slice(0, Math.ceil(free.length / 2))) { this.jobs.set(b, { pos: own.pos, r: 2, hunt: true }); free.splice(free.indexOf(b), 1); }
      const guards = Math.floor(bots.length / 3); free.forEach((b, i) => {
        if (i >= free.length - guards) this.jobs.set(b, { pos: own.home, r: 13 });
        else if (foe.state !== 'taken') this.jobs.set(b, { pos: foe.pos, r: 1.2, urgent: flat(b.pos, foe.pos) < 20, hunt: true });
        else this.jobs.set(b, { pos: foe.pos, r: 7 });
      });
    }
  }
  marks(out) {
    const g = this.game;
    for (const f of Object.values(this.flags)) {
      const ours = f.team === 'blue'; if (f.by === g.player) { out.push({ x: this.flags.blue.home.x, y: this.flags.blue.home.y + 2.4, z: this.flags.blue.home.z, icon: '⌂', text: 'BASE', color: BLUE, dist: true }); continue; }
      const text = ours ? (f.state === 'home' ? 'DEFEND' : f.state === 'taken' ? 'STOP' : 'RETURN') : (f.state === 'home' ? 'TAKE' : f.state === 'taken' ? 'ESCORT' : 'TAKE');
      out.push({ x: f.pos.x, y: f.pos.y + 2.7, z: f.pos.z, icon: '⚑', text, color: ours ? BLUE : RED, dist: true, ping: ours && f.state !== 'home' });
    }
  }
}
const openWait = (own) => ({ x: own.home.x + 3, y: own.home.y, z: own.home.z });

// ---------------------------------------------------------------- search and destroy
const PLANT = 4, DEFUSE = 6, FUSE = 40, ROUND = 120;
export class SearchDestroy extends Objective {
  constructor(game, group) {
    super(game, group);
    this.noKillScore = true; this.noRespawn = true; this.round = 0;
    this.spots = {};
    const w = game.map.bounds.maxX;
    for (const def of ['blue', 'red']) { const z = homeZ(game, def) * 0.55; this.spots[def] = [openSpot(game, -w * 0.42, z, 13), openSpot(game, w * 0.42, z, 13)]; }
    this.sites = [0, 1].map((i) => this.siteMesh(i ? 'B' : 'A'));
    this.bomb = this.bombMesh(); this.bomb.visible = false;
    this.wait = 0; this.startRound();
  }
  siteMesh(letter) {
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
    x.strokeStyle = x.fillStyle = '#ffd34d'; x.lineWidth = 12; x.strokeRect(14, 14, 228, 228); x.font = 'bold 170px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.globalAlpha = 0.9; x.fillText(letter, 128, 138);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(5, 5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); this.group.add(m); return { mesh: m, letter, pos: V() };
  }
  bombMesh() {
    const g = new THREE.Group(), m = (geo, color, o = {}) => { const q = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.2, ...o })); q.castShadow = true; g.add(q); return q; };
    m(new THREE.BoxGeometry(0.52, 0.2, 0.36).translate(0, 0.1, 0), 0x2b2f2a); for (const x of [-0.15, 0, 0.15]) m(new THREE.CylinderGeometry(0.055, 0.055, 0.3, 12).rotateX(Math.PI / 2).translate(x, 0.25, 0), 0xb8893c); m(new THREE.BoxGeometry(0.2, 0.05, 0.13).translate(0, 0.33, 0), 0x15181a);
    g.light = m(new THREE.BoxGeometry(0.12, 0.012, 0.05).translate(0, 0.36, 0), 0xff2a1a, { emissive: 0xff2a1a, emissiveIntensity: 2 }); this.group.add(g); return g;
  }
  startRound() {
    const g = this.game;
    this.round++; this.attack = Math.floor((this.round - 1) / 2) % 2 ? 'red' : 'blue'; this.defend = other(this.attack);
    this.sites.forEach((s, i) => { s.pos.copy(this.spots[this.defend][i]); s.mesh.position.copy(s.pos); s.mesh.position.y += 0.04; });
    this.time = ROUND; this.state = 'live'; this.planted = null; this.holder = null; this.useT = 0; this.user = null; this.over = false; this.site = Math.random() < 0.5 ? 0 : 1; this.jobs.clear(); this.jobT = 0;
    if (this.round > 1) {
      g.player.reset(g.chooseSpawn('blue', g.player, true)); g.weapons.setLoadout(...g.loadoutBuilds()); g.newLoadout = false; g.weapons.refill(); g.gear.reset(); g.gear.refill(); g.hud.showDeath(false); g.hud.setScope(false); g.controls.touchAds = false; g.streak = 0;
      for (const b of g.ai.bots) { b.dying = false; g.ai.respawnBot(b, true); }
    }
    const team = this.side(this.attack); this.give(this.attack === 'blue' && (team.length === 1 || Math.random() < 0.6) ? g.player : team.filter((o) => !o.isPlayer)[0] || g.player);
    this.fresh = 3;
    if (this.round > 1) this.intro();
  }
  intro() { const a = this.attack === 'blue'; this.game.hud.notify(`ROUND ${this.round}: ${a ? 'ATTACK' : 'DEFEND'}`, a ? (this.holder === this.game.player ? 'You carry the bomb. Plant it at A or B.' : 'Help plant the bomb at A or B.') : 'Stop them from planting the bomb.', 3.4, 'streak'); }
  give(o) { this.holder = o; this.bomb.visible = !o.isPlayer; }
  win(team, why) {
    if (this.over) return; this.over = true; this.wait = 4; const g = this.game, us = team === 'blue'; g.hud.setUse('', -1); this.prompt = '';
    g.hud.notify(us ? 'ROUND WON' : 'ROUND LOST', why, 3.4, 'streak'); if (us) { g.awardXp(150); g.audio.killConfirm(); } else g.audio.radio(); this.score(team);
  }
  update(dt) {
    const g = this.game, p = g.player;
    if (this.over) { this.wait -= dt; if (this.wait <= 0 && g.endTimer <= 0) this.startRound(); return; }
    if (this.fresh > 0) { this.fresh -= dt; if (this.fresh <= 0 && this.round === 1) this.intro(); }
    if (!this.planted) this.time -= dt;
    this.clock = this.planted ? this.planted.t : this.time;
    // carrying and dropping
    if (!this.planted) {
      if (this.holder && !this.holder.alive) { const h = this.holder; this.holder = null; this.bomb.visible = true; this.bomb.position.set(h.pos.x, g.physics.groundHeight(h.pos.x, h.pos.z, 0.3, h.pos.y + 1), h.pos.z); this.bomb.rotation.set(0, 1, 0); if (this.attack === 'blue') g.hud.notify('BOMB DROPPED', 'Someone pick it up', 1.8); }
      if (!this.holder) { for (const o of this.alive(this.attack)) if (flat(o.pos, this.bomb.position) < 1.6) { this.give(o); if (o.isPlayer) g.hud.notify('YOU HAVE THE BOMB', 'Plant it at A or B', 2); break; } }
      else if (!this.holder.isPlayer) { const h = this.holder; this.bomb.position.set(h.pos.x + Math.sin(h.yaw) * 0.3, h.pos.y + (h.prone ? 0.4 : 1.12), h.pos.z + Math.cos(h.yaw) * 0.3); this.bomb.rotation.set(Math.PI / 2, h.yaw, 0, 'YXZ'); this.bomb.scale.setScalar(0.7); }
    } else {
      const b = this.planted; b.t -= dt; b.beep -= dt; this.bomb.light.visible = b.beep < 0.12;
      if (b.beep <= 0) { b.beep = Math.max(0.12, Math.min(1, b.t / 26)); g.audio.beep(b.pos); }
      if (b.t <= 0) { this.boom(); return; }
    }
    this.act(dt);
    if (this.over) return;
    const atk = this.alive(this.attack).length, def = this.alive(this.defend).length;
    if (!def) this.win(this.attack, `All ${this.defend === 'blue' ? 'of your team' : 'enemies'} are down`);
    else if (!atk && !this.planted) this.win(this.defend, `All ${this.attack === 'blue' ? 'of your team' : 'enemies'} are down`);
    else if (this.time <= 0 && !this.planted && !this.user) this.win(this.defend, 'Time ran out');
    this.jobT -= dt; if (this.jobT <= 0 && !this.over) { this.jobT = 0.4; this.plan(); }
  }
  boom() { const g = this.game, at = this.planted.pos.clone(); at.y += 0.4; this.bomb.visible = false; this.planted = null; g.explode(at, 12, 400, 'Bomb', { team: this.attack, name: 'The bomb', pos: at }); g.explode(at.clone().add(V(1.5, 0.5, 1)), 5, 10, 'Bomb', { team: this.attack, name: 'The bomb', pos: at }); this.win(this.attack, 'The bomb went off'); }
  // Planting and defusing: hold still until the bar fills.
  act(dt) {
    const g = this.game, p = g.player, mine = p.alive && !g.gear.busy; let user = null, need = PLANT, label = ''; this.prompt = ''; this.canUse = false;
    if (!this.planted) {
      const h = this.holder, s = h && h.alive && this.sites.find((q) => flat(q.pos, h.pos) < 2.9 && Math.abs(q.pos.y - h.pos.y) < 2);
      if (s) { this.at = s; if (h.isPlayer) { this.canUse = mine; if (g.controls.useHeld && mine) { user = h; label = 'PLANTING'; } else this.prompt = g.touching ? 'HOLD ✋ TO PLANT THE BOMB' : `HOLD ${g.key('use')} TO PLANT THE BOMB`; } else if (!h.climb && Math.hypot(h.vel.x, h.vel.z) < 0.6) user = h; }
    } else {
      need = DEFUSE; const b = this.planted.pos, close = (o) => o.alive && flat(o.pos, b) < 1.9;
      if (this.defend === 'blue' && close(p)) { this.canUse = mine; if (g.controls.useHeld && mine) { user = p; label = 'DEFUSING'; } else this.prompt = g.touching ? 'HOLD ✋ TO DEFUSE' : `HOLD ${g.key('use')} TO DEFUSE`; }
      if (!user) user = this.alive(this.defend).find((o) => !o.isPlayer && close(o) && this.jobs.get(o)?.use) || null;
    }
    if (user !== this.user) { this.user = user; this.useT = 0; if (user && user.isPlayer) g.audio.pin(); }
    if (!user) { g.hud.setUse('', -1); return; }
    if (user.isPlayer) { p.vel.x = p.vel.z = 0; p.frozen = 0.1; }
    this.useT += dt; g.hud.setUse(user.isPlayer ? label : '', user.isPlayer ? this.useT / need : -1);
    if (this.useT < need) return;
    this.useT = 0; this.user = null; g.hud.setUse('', -1);
    if (this.planted) { if (user.isPlayer) this.reward('Bomb Defused', 300); this.planted = null; this.win(this.defend, `${nameOf(user)} defused the bomb`); return; }
    this.planted = { pos: V(user.pos.x - Math.sin(user.yaw) * 0.4, user.pos.y, user.pos.z - Math.cos(user.yaw) * 0.4), t: FUSE, beep: 0, site: this.at }; this.holder = null; this.bomb.scale.setScalar(1); this.bomb.visible = true; this.bomb.rotation.set(0, user.yaw, 0); this.bomb.position.copy(this.planted.pos);
    if (user.isPlayer) this.reward('Bomb Planted', 200); g.audio.radio(); g.hud.notify('BOMB PLANTED', this.attack === 'blue' ? `Guard it for ${FUSE} seconds` : 'Defuse it!', 2.6, 'streak');
  }
  plan() {
    this.jobs.clear();
    const A = this.alive(this.attack).filter((o) => !o.isPlayer), D = this.alive(this.defend).filter((o) => !o.isPlayer), sites = this.sites;
    if (this.planted) {
      const b = this.planted.pos; A.forEach((o) => this.jobs.set(o, { pos: b, r: 10 }));
      const n = this.near(D, b); D.forEach((o) => this.jobs.set(o, o === n && !(this.user && this.user.isPlayer) ? { pos: b, urgent: true, use: true, stop: 1.2 } : { pos: b, r: 6, hunt: true })); return;
    }
    const h = this.holder, goal = sites[this.site].pos;
    if (!h) { const n = this.near(A, this.bomb.position); if (n) this.jobs.set(n, { pos: this.bomb.position, urgent: true }); }
    A.forEach((o) => { if (this.jobs.has(o)) return; if (o === h) this.jobs.set(o, { pos: goal, urgent: flat(o.pos, goal) < 14 && !(o.seeing && flat(o.pos, goal) > 2.6 && this.time > 25), hunt: true, stop: 1.1, r: 1 }); else this.jobs.set(o, { pos: h && !h.isPlayer ? goal : h && h.isPlayer ? h.pos : goal, r: 9 }); });
    D.forEach((o, i) => this.jobs.set(o, { pos: sites[i % 2].pos, r: 9 }));
  }
  marks(out) {
    const atk = this.attack === 'blue', p = this.game.player;
    if (this.over) return;
    if (this.planted) out.push({ x: this.planted.pos.x, y: this.planted.pos.y + 1.2, z: this.planted.pos.z, icon: '✸', text: atk ? 'GUARD' : 'DEFUSE', color: RED, dist: true, ping: true });
    else for (const s of this.sites) out.push({ x: s.pos.x, y: s.pos.y + 1.7, z: s.pos.z, icon: s.letter, text: atk ? 'ATTACK' : 'DEFEND', color: atk ? GOLD : BLUE, dist: true });
    if (!this.planted && atk && this.holder !== p) out.push({ x: this.bomb.position.x, y: this.bomb.position.y + 1, z: this.bomb.position.z, icon: '✸', text: 'BOMB', color: GOLD, size: 'small' });
  }
}

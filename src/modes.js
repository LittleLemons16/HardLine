// Game modes layered on the team-deathmatch core. Each mode decides what the
// score means, which weapons are allowed and what extra objects exist.
import { Training } from './training.js';
import { Range } from './range.js';
import * as THREE from 'three';
import { GUNS } from './weapondata.js';
import { CaptureFlag, SearchDestroy } from './objectives.js';
import { Hardline } from './frontline.js';
import { Daily } from './daily.js';
import { ThreeZones } from './zones.js';
import { Infection } from './infection.js';
import { Mission } from './missions.js';
import { MISSIONS, MISSION_ORDER } from './missioninfo.js';
import { Zombies } from './zombies.js';
import { ModeLink, r1 } from './modes_net.js';

export const MODES = {
  zombies: { name: 'Zombies', short: 'ZM', desc: 'Hold out against endless rounds of the undead. Earn points, buy guns and perks, open the place up.', obj: Zombies, alone: true },
  line: { name: 'Hardline', short: 'HL', desc: 'Push the glowing line into their base. Kills, holding ground and surges move it. Your own side gives faster reloads and healing.', obj: Hardline, aims: ['Short', 'Normal', 'Long'] },
  zones: { name: 'Three Zones', short: '3Z', desc: 'Take zones A, B and C and hold on to them. The more you hold, the faster you score.', obj: ThreeZones, limits: [100, 150, 200], of: 'points' },
  infect: { name: 'Infection', short: 'INF', desc: 'One of you turns. Everyone they catch turns too. Stay human until the time runs out.', obj: Infection, aims: ['2 minutes', '3 minutes', '4 minutes'], one: true },
  tdm: { name: 'Team Deathmatch', short: 'TDM', desc: 'First team to the kill limit.' },
  hardpoint: { name: 'Hardpoint', short: 'HP', desc: 'Hold the moving zone to score. Kills do not count.' },
  kc: { name: 'Kill Confirmed', short: 'KC', desc: 'Collect dog tags to score. Grab your allies\' tags to deny.' },
  ctf: { name: 'Capture the Flag', short: 'CTF', desc: 'Steal their flag and bring it to your base. Your own flag has to be home to score.', obj: CaptureFlag, limits: [3, 5, 7], of: 'captures' },
  snd: { name: 'Search and Destroy', short: 'S&D', desc: 'Plant the bomb or stop it. One life each round.', obj: SearchDestroy, limits: [3, 4, 6], of: 'rounds' },
  gungame: { name: 'Gun Game', short: 'GG', desc: 'Every kill upgrades your weapon. Finish the ladder first.' },
  snipers: { name: 'Snipers Only', short: 'SNP', desc: 'Bolt-action and marksman rifles only.', lockCats: ['sniper'], botKey: 'marksman' },
  shotguns: { name: 'Shotguns Only', short: 'SG', desc: 'Close quarters, pump and auto shotguns only.', lockCats: ['shotgun'], botKey: 'shotgun' }
};
// what you pick in the menu, and the missions themselves
MODES.mission = { name: 'Missions', short: 'MS', desc: 'Short missions for you and up to three others against bots.', obj: Mission, alone: true };
for (const id of MISSION_ORDER) MODES[id] = { name: `${MISSIONS[id].kind}: ${MISSIONS[id].name}`, short: 'MS', desc: MISSIONS[id].desc, obj: Mission, mission: true, one: true };
// the tutorial, started from the main menu
MODES.training = { name: 'Training', short: 'TR', desc: 'Learn the controls step by step.', obj: Training };
MODES.range = { name: 'Shooting Range', short: 'SR', desc: 'Try your guns on standing and moving targets.', obj: Range };
MODES.daily = { name: 'Daily Challenge', short: 'DC', desc: 'The same map, gun and goal for everyone today.', obj: Daily };
export const MODE_ORDER = ['zombies', 'mission', 'line', 'zones', 'infect', 'tdm', 'ctf', 'snd', 'hardpoint', 'kc', 'gungame', 'snipers', 'shotguns'];

// what friends can play against each other online, and what has a leader to keep everyone in step
export const ONLINE_MODES = ['line', 'zones', 'infect', 'tdm', 'ctf', 'hardpoint', 'kc', 'gungame', 'snipers', 'shotguns'];
const LED = ['line', 'zones', 'infect', 'ctf', 'hardpoint', 'kc', ...MISSION_ORDER];

export const GUN_LADDER = ['mp5', 'uzi', 'p90', 'm4', 'ak47', 'tar21', 'fal', 'ksg', 'm249', 'svd', 'kar98', 'ax50'];

const ZONE_R = 7.5;
const TAG_LIFE = 9;

export class ModeSystem {
  constructor(game) {
    this.game = game;
    this.id = 'tdm';
    this.zone = null;
    this.tags = [];
    this.ladder = 0;
    this.group = new THREE.Group();
    game.scene.add(this.group);
    const tagGeo = new THREE.BoxGeometry(0.34, 0.5, 0.05);
    this.tagMats = {
      enemy: new THREE.MeshBasicMaterial({ color: 0xff4a3a }),
      friend: new THREE.MeshBasicMaterial({ color: 0x4aa8ff })
    };
    this.tagGeo = tagGeo;
    const ringGeo = new THREE.RingGeometry(ZONE_R - 0.35, ZONE_R, 64);
    ringGeo.rotateX(-Math.PI / 2);
    this.ringMat = new THREE.MeshBasicMaterial({ color: 0xffd34d, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false });
    this.ring = new THREE.Mesh(ringGeo, this.ringMat);
    this.disc = new THREE.Mesh(new THREE.CircleGeometry(ZONE_R, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd34d, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false }));
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 40, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd34d, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    beam.position.y = 20;
    this.zoneObj = new THREE.Group();
    this.zoneObj.add(this.ring, this.disc, beam);
    this.zoneObj.visible = false;
    this.group.add(this.zoneObj);
  }

  get def() { return MODES[this.id] || MODES.tdm; }
  // in the other modes the score is not a count of kills
  get killScores() { return !(this.obj && this.obj.noKillScore) && this.id !== 'hardpoint' && this.id !== 'kc'; }
  get leads() { return !this.link || this.link.lead; }

  // Effective score limit for a mode.
  limitFor(id, base) {
    if (id === 'line') return 100; if (id === 'infect') return base <= 20 ? 2 : base <= 30 ? 3 : 4;
    if (id === 'hardpoint') return base * 4;
    const own = MODES[id].limits; if (own) return own[base <= 20 ? 0 : base <= 30 ? 1 : 2];
    if (id === 'gungame') return this.game.online ? GUN_LADDER.length : Math.max(base, GUN_LADDER.length);
    return base;
  }

  start(id) {
    this.id = MODES[id] ? id : 'tdm';
    this.clear();
    this.link = this.game.online && LED.includes(this.id) ? new ModeLink(this) : null; this.tagN = 0;
    this.ladder = 0; if (this.def.one && this.game.online) { const n = this.game.net; this.homeSide = n.mySide(); if (this.homeSide) n.setPresence({ t: 0 }); } // everybody starts on the same side
    this.hpTeam = this.hpEnemy = 0;
    this.hpTick = 0;
    this.kcTeam = this.kcEnemy = 0;
    this.zoneTimer = 0;
    if (this.id === 'hardpoint') { this.zoneObj.visible = true; this.moveZone(true); }
  }

  clear() {
    this.link = null; this.game.weapons.tune = null;
    if (this.obj) { this.obj.clear(); this.obj = null; } if (this.homeSide !== undefined) { const n = this.game.net; if (n.room && n.mySide() !== this.homeSide) n.setPresence({ t: this.homeSide }); this.homeSide = undefined; }
    this.hint = '';
    for (const t of this.tags) this.group.remove(t.mesh);
    this.tags.length = 0;
    this.zone = null;
    this.zoneObj.visible = false;
  }

  // Weapon restriction for the player's primary (null = free choice).
  allowedPrimary(gunId) {
    const lock = this.def.lockCats;
    return !lock || lock.includes(GUNS[gunId]?.cat);
  }

  // ---------------------------------------------------------- hardpoint
  moveZone(first = false) {
    const g = this.game, nav = g.ai.nav, b = g.map.bounds;
    let best = null;
    for (let i = 0; i < 40; i++) {
      const k = nav.validList[(Math.random() * nav.validList.length) | 0];
      const p = nav.pos(k, new THREE.Vector3());
      if (Math.abs(p.z) > b.maxZ * 0.55 || Math.abs(p.x) > b.maxX * 0.7 || (g.map.lake && g.map.lake.reach(p.x, p.z) > -4.5)) continue;
      // keep the zone clear of walls: need open ground in a ring around it
      let open = 0;
      for (let a = 0; a < 8; a++) if (!g.physics.footprintBlocked(p.x + Math.cos(a * 0.785) * 4.5, p.z + Math.sin(a * 0.785) * 4.5, 0.4, p.y, 1.6, 0.45)) open++;
      const prev = this.zone ? Math.hypot(p.x - this.zone.x, p.z - this.zone.z) : 99;
      const score = open * 2 + Math.min(prev, 40) * 0.1 + Math.random();
      if (!best || score > best.score) best = { p, score };
    }
    const p = best ? best.p : new THREE.Vector3(0, 0, 0);
    this.setZone(p.x, p.y, p.z, first);
    this.zoneTimer = 45;
  }
  setZone(x, y, z, quiet) {
    const g = this.game; this.zone = { x, z, y };
    this.zoneObj.position.set(x, y + 0.06, z);
    if (!quiet) g.hud.notify('HARDPOINT MOVED', 'A new zone is live — go go go', 2.4, 'streak');
  }

  updateHardpoint(dt) {
    const g = this.game; let z = this.zone;
    this.zoneTimer -= dt;
    if (this.zoneTimer <= 0 && this.leads) { this.moveZone(); z = this.zone; }
    let mine = 0, theirs = 0;
    const inZ = (o) => o.alive && Math.hypot(o.pos.x - z.x, o.pos.z - z.z) < ZONE_R && Math.abs(o.pos.y - z.y) < 3;
    if (inZ(g.player)) mine++;
    for (const b of g.ai.bots) if (inZ(b)) (b.team === 'blue' ? mine++ : theirs++);
    const state = mine > theirs ? 1 : theirs > mine ? -1 : (mine ? 0 : 2);
    this.ringMat.color.setHex(state === 1 ? 0x4aa8ff : state === -1 ? 0xff4a3a : state === 0 ? 0xffffff : 0xffd34d);
    this.zoneObj.children[1].material.color.copy(this.ringMat.color);
    this.hpTick += dt;
    if (this.hpTick >= 1) {
      this.hpTick -= 1;
      if (state === 1) { if (this.leads) this.hpTeam++; if (inZ(g.player)) g.awardXp(5); }
      else if (state === -1 && this.leads) this.hpEnemy++;
    }
    g.teamScore = this.hpTeam;
    g.enemyScore = this.hpEnemy;
    g.hud.setScore(g.teamScore, g.enemyScore, g.limit);
    this.hint = state === 1 ? 'HOLDING THE ZONE' : state === -1 ? 'ENEMY HOLDS THE ZONE' : state === 0 ? 'ZONE CONTESTED' : 'CAPTURE THE ZONE';
    if ((g.teamScore >= g.limit || g.enemyScore >= g.limit) && g.endTimer <= 0) g.endTimer = 1.2;
  }

  // ---------------------------------------------------------- kill confirmed
  dropTag(victim, byPlayerSide) {
    const g = this.game;
    const friend = victim.isPlayer || victim.team === 'blue';
    const mesh = new THREE.Mesh(this.tagGeo, this.tagMats[friend ? 'friend' : 'enemy']);
    mesh.position.set(victim.pos.x, victim.pos.y + 0.9, victim.pos.z);
    mesh.userData.y0 = mesh.position.y;
    this.group.add(mesh);
    // bots confirm on their own after a short delay; the player must walk over player-side kills
    const auto = this.link ? Infinity : friend ? 3 + Math.random() * 3 : (byPlayerSide ? Infinity : 3 + Math.random() * 3);
    this.tags.push({ n: `${this.link ? this.link.epoch : 0}.${++this.tagN}`, mesh, friend, life: this.link ? TAG_LIFE * 2 : TAG_LIFE, auto, t: 0 });
  }

  bagged(friend) { const g = this.game; if (friend) { g.hud.medal('Kill Denied', 50); g.awardXp(50); } else { g.hud.medal('Kill Confirmed', 100); g.awardXp(100); g.stats.score += 100; } g.audio.uiClick(); }

  updateTags(dt) {
    const g = this.game, p = g.player;
    for (let i = this.tags.length - 1; i >= 0; i--) {
      const t = this.tags[i];
      t.t += dt; t.life -= dt;
      t.mesh.rotation.y += dt * 3;
      t.mesh.position.y = t.mesh.userData.y0 + Math.sin(t.t * 4) * 0.08;
      let done = false; if (!this.leads) continue;
      for (const b of g.ai.bots) {
        if (!b.alive || (b.remote && !this.link) || Math.hypot(b.pos.x - t.mesh.position.x, b.pos.z - t.mesh.position.z) > 1.7) continue;
        if (b.team === 'red' && t.friend) { this.kcEnemy++; done = true; break; }
        if (b.team === 'blue' && !t.friend) { this.kcTeam++; done = true; break; }
      }
      if (!done && p.alive && Math.hypot(p.pos.x - t.mesh.position.x, p.pos.z - t.mesh.position.z) < 1.7 && Math.abs(p.pos.y + 0.9 - t.mesh.position.y) < 2) {
        if (!t.friend) this.kcTeam++; this.bagged(t.friend);
        done = true;
      } else if (!done && t.t >= t.auto) { if (t.friend) this.kcEnemy++; else this.kcTeam++; done = true; }
      else if (!done && t.life <= 0) done = true;
      if (done) { this.group.remove(t.mesh); this.tags.splice(i, 1); }
    }
    g.teamScore = this.kcTeam; g.enemyScore = this.kcEnemy;
    g.hud.setScore(g.teamScore, g.enemyScore, g.limit);
    if ((g.teamScore >= g.limit || g.enemyScore >= g.limit) && g.endTimer <= 0) g.endTimer = 1.2;
  }

  // ---------------------------------------------------------- hooks from Game
  onBotDeath(victim, killer) {
    if (this.obj && this.obj.onDeath) this.obj.onDeath(victim.team); this.obj?.onBotFall?.(victim, killer);
    if (this.id !== 'kc' || !this.leads) return;
    this.dropTag(victim, killer === 'player' || (killer && killer.team === 'blue'));
  }

  onPlayerDeath() {
    if (this.obj && this.obj.onDeath) this.obj.onDeath('blue'); this.obj?.onPlayerFall?.();
    if (this.id === 'kc' && this.leads) this.dropTag(this.game.player, false);
  }

  onPlayerKill() {
    if (this.id !== 'gungame') return;
    const g = this.game;
    this.ladder++;
    if (this.ladder >= GUN_LADDER.length) { g.hud.notify('FINAL KILL', 'You finished the gun ladder', 2, 'streak'); g.endTimer = g.endTimer > 0 ? g.endTimer : 1.2; return; }
    this.equipLadder();
  }

  ladderGun() { return GUN_LADDER[Math.min(this.ladder, GUN_LADDER.length - 1)]; }

  equipLadder() {
    const g = this.game, id = this.ladderGun();
    g.weapons.setLoadout(g.getBuild(id), g.getBuild(g.settings.secondary));
    g.weapons.current = 0;
    g.hud.notify(GUNS[id].name.toUpperCase(), `Weapon ${this.ladder + 1} of ${GUN_LADDER.length}`, 1.6);
  }

  // ---------------------------------------------------------- online
  // Sides are written down as 0 and 1, because everybody sees their own team as blue.
  pack() {
    const g = this.game, my = g.net.mySide(), us = this.id === 'kc' ? this.kcTeam : this.id === 'hardpoint' ? this.hpTeam : g.teamScore, them = this.id === 'kc' ? this.kcEnemy : this.id === 'hardpoint' ? this.hpEnemy : g.enemyScore, o = { s: my ? [them, us] : [us, them] };
    if (this.zone) o.z = [r1(this.zone.x), r1(this.zone.y), r1(this.zone.z), Math.max(0, Math.ceil(this.zoneTimer))];
    if (this.id === 'kc') o.g = this.tags.map((t) => [t.n, r1(t.mesh.position.x), r1(t.mesh.userData.y0), r1(t.mesh.position.z), t.friend ? my : 1 - my]);
    if (this.obj && this.obj.pack) o.f = this.obj.pack(my);
    return o;
  }
  apply(o, first) {
    const g = this.game, my = g.net.mySide(), us = +o.s[my] || 0, them = +o.s[1 - my] || 0;
    if (this.id === 'hardpoint') { this.hpTeam = us; this.hpEnemy = them; if (Array.isArray(o.z)) { const [x, y, z, t] = o.z.map(Number); if (Math.hypot(x - this.zone.x, z - this.zone.z) > 0.2) this.setZone(x, y, z, first); this.zoneTimer = t; } }
    if (this.id === 'kc' && Array.isArray(o.g)) {
      const p = g.player, up = us > this.kcTeam; this.kcTeam = us; this.kcEnemy = them;
      for (let i = this.tags.length - 1; i >= 0; i--) { const t = this.tags[i]; if (o.g.some((q) => q[0] === t.n)) continue; const m = t.mesh.position; if (p.alive && Math.hypot(p.pos.x - m.x, p.pos.z - m.z) < 2.8 && (t.friend || up)) this.bagged(t.friend); this.group.remove(t.mesh); this.tags.splice(i, 1); }
      for (const [n, x, y, z, side] of o.g) if (!this.tags.some((t) => t.n === n)) { this.dropTag({ pos: { x: +x, y: y - 0.9, z: +z }, team: side === my ? 'blue' : 'red' }, true); this.tags[this.tags.length - 1].n = n; }
    }
    if (this.obj && this.obj.apply && Array.isArray(o.f)) this.obj.apply(o.f, my, us, them, first);
    if (this.obj && !this.obj.ownEnd) { g.teamScore = us; g.enemyScore = them; g.hud.setScore(us, them, g.limit); if ((us >= g.limit || them >= g.limit) && g.endTimer <= 0) g.endTimer = 1.4; }
  }

  // Once everyone is in place: what the mode puts on the map.
  begin() { if (this.def.obj) this.obj = new this.def.obj(this.game, this.group); }
  get prompt() { return this.obj ? this.obj.prompt : this.hint || ''; }
  marks(out) { if (this.obj && this.obj.marks) this.obj.marks(out); if (this.zone) out.push({ x: this.zone.x, y: this.zone.y + 2.6, z: this.zone.z, icon: '◆', text: 'ZONE', color: '#' + this.ringMat.color.getHexString(), dist: true }); }
  job(bot) { return this.obj && this.obj.job ? this.obj.job(bot) : this.id === 'kc' && this.link ? this.tagJob(bot) : null; }
  // online nobody gets a tag for free, so the closest bots run for them
  tagJob(bot) {
    const g = this.game; if (g.time > (this.tagT || 0) || g.time < this.tagT - 2) {
      this.tagT = g.time + 0.6; this.runs = new Map();
      for (const t of this.tags) for (const team of ['blue', 'red']) { let b = null, bd = 26; for (const o of g.ai.bots) { if (!o.alive || o.remote || o.ride || o.team !== team || this.runs.has(o)) continue; const d = Math.hypot(o.pos.x - t.mesh.position.x, o.pos.z - t.mesh.position.z); if (d < bd) { bd = d; b = o; } } if (b) this.runs.set(b, { pos: t.mesh.position, r: 0.6, urgent: !b.seeing, hunt: true, stop: 0.3 }); }
    }
    return this.runs.get(bot) || null;
  }

  update(dt) {
    if (this.link) this.link.frame(dt);
    if (this.obj) this.obj.update(dt);
    if (this.id === 'hardpoint' && this.zone) this.updateHardpoint(dt);
    else if (this.id === 'kc') this.updateTags(dt);
    else if (this.id === 'gungame' && !this.game.online) {
      const g = this.game;
      g.teamScore = this.ladder;
      g.hud.setScore(g.teamScore, g.enemyScore, GUN_LADDER.length);
    }
  }
}

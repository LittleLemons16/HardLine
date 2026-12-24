// Weapons: build-driven firing profiles, procedural viewmodels, hitscan
// (single-ball and multi-pellet), recoil, bloom, mag / shell-by-shell
// reloads, bolt & pump cycling, tracers, muzzle flash, brass and lasers.
import { setBipod } from './attachments.js';
import * as THREE from 'three';
import { GUNS, computeStats, sanitizeBuild } from './weapondata.js';
import { applyPerks } from './progression.js';
import { buildGunModel, disposeGunModel, MAT } from './gunmodel.js';
import { newPose, timeline, reloadPose, shellPose, boltCycle, boltHandPose, awayPose, blendPose, track } from './gunanim.js';
import { POSES, handQuat } from './hands.js';
import { Handling } from './handling.js';

export const WEAPONS = GUNS;

const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const damp = (cur, target, lambda, dt) => cur + (target - cur) * (1 - Math.exp(-lambda * dt));
// actions that stay open after the last round
const HOLDS_OPEN = new Set(['ar', 'left', 'pistol', 'sling', 'shell', 'clip']);

export function damageAt(d, dist) {
  if (dist <= d.range0) return d.damage;
  if (dist >= d.range1) return d.damageFar;
  return d.damage + (d.damageFar - d.damage) * ((dist - d.range0) / (d.range1 - d.range0));
}

const FORWARD = new THREE.Vector3(0, 0, -1), LOOK_TIME = 4.2; // seconds to look a gun over
function dotTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  q.addColorStop(0, '#fff'); q.addColorStop(0.18, 'rgba(255,255,255,0.95)'); q.addColorStop(0.35, 'rgba(255,255,255,0.3)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export class WeaponManager {
  constructor(game, vmScene) {
    this.game = game;
    this.vmScene = vmScene;
    this.root = new THREE.Group();
    vmScene.add(this.root);
    this.slots = [];
    this.current = 0;
    this.adsProgress = 0;
    this.adsEase = 0;
    this.bloom = 0;
    this.shotIndex = 0;
    this.lastShotTime = -10;
    this.readyTimer = 0;
    this.swapTimer = 0;
    this.swapTotal = 0;
    this.swapTarget = -1;
    this.swapSwitched = false;
    this.queued = 0;
    this.prevSprinting = false;
    this.prevTac = false;
    this.breath = 1;
    this.holdingBreath = false;
    this.scopeT = 0;
    this.scoped = false;
    this.scopeType = null;

    this.sprintBlend = 0;
    this.tacBlend = 0;
    this.slideBlend = 0;
    this.feel = new Handling();
    this._handPose = new Float32Array(21);
    this._inv = new THREE.Matrix4(); this._sh = new THREE.Vector3(); this._pole = new THREE.Vector3();
    this.flashTimer = 0;
    this.lock = 1; this.legs = 0; this.torch = null; this.laserDot = null;

    this.muzzleLight = new THREE.PointLight(0xffb060, 0, 2, 2);
    vmScene.add(this.muzzleLight);

    this.brass = [];
    const bGeo = new THREE.CylinderGeometry(0.004, 0.004, 0.022, 6);
    const sGeo = new THREE.CylinderGeometry(0.009, 0.009, 0.03, 8);
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(bGeo, MAT.brass);
      m.visible = false;
      m.frustumCulled = false;
      vmScene.add(m);
      this.brass.push({ mesh: m, vel: new THREE.Vector3(), spin: new THREE.Vector3(), life: 0 });
    }
    this._brassGeo = bGeo;
    this._shellGeo = sGeo;
    this.brassCursor = 0;

    this._origin = new THREE.Vector3();
    this._dir = new THREE.Vector3();
    this._pdir = new THREE.Vector3();
    this._right = new THREE.Vector3();
    this._up = new THREE.Vector3();
    this._fwd = new THREE.Vector3();
    this._muzzleWorld = new THREE.Vector3();
    this._end = new THREE.Vector3();
    this._tmp = new THREE.Vector3();
    this._pelletHits = new Map();
  }

  // builds: { id, att, camo } for the primary and secondary.
  setLoadout(primaryBuild, secondaryBuild) {
    for (const s of this.slots) { this.root.remove(s.model.group); disposeGunModel(s.model); }
    const builds = [sanitizeBuild(primaryBuild, 'm4')]; if (secondaryBuild) builds.push(sanitizeBuild(secondaryBuild, 'm1911'));
    this.slots = builds.map((b) => this.makeSlot(b));
    this.current = 0;
    this.setupLights();
    this.resetState();
  }

  makeSlot(b, extra = {}) {
      const base = applyPerks(computeStats(b), (id) => this.game.perkOn(id)), def = this.tune ? this.tune({ ...base }, { id: b.id, ...extra }) : base;
      const model = buildGunModel(GUNS[b.id], b);
      model.group.visible = false;
      this.root.add(model.group);
      return {
        id: b.id, build: b, base, ...extra, def, model, mag: def.mag, reserve: def.reserve, cooldown: 0, reloadTimer: 0, reloadTotal: 0, reloadEmpty: false, reloadStage: 0,
        boltTimer: 0, boltStage: 0, phase: '', phaseT: 0, cancel: false, suppressed: def.suppressed,
        pose: newPose(), shotAge: 9, turns: 0, pull: 0, open: 0
      };
  }

  // Picks a gun up: into the free slot, or in place of the one in your hands.
  giveGun(build, extra = {}, max = 2) {
    this.cancelReload(); this.slot.model.flash.visible = false; this.slot.model.group.visible = false; const s = this.makeSlot(sanitizeBuild(build, 'm4'), extra);
    this.swapTimer = 0; this.swapTarget = -1; if (this.slots.length < max) this.slots.push(s); else { const old = this.slot; this.root.remove(old.model.group); disposeGunModel(old.model); this.slots[this.current] = s; }
    this.current = this.slots.indexOf(s); s.model.group.visible = true; this.adsProgress = this.adsEase = 0; this.queued = 0; this.scoped = false; this.resetMagVisual(s); this.setupLights(); this.beginRaise(s); this.game.audio.weaponSwap();
  }
  // Works every gun's numbers out again after a perk or an upgrade.
  // ---- guns that leave your hands for a while, come back changed, or go for good (Zombies)
  scrap(s) { this.root.remove(s.model.group); disposeGunModel(s.model); }
  show(i) { const s = this.slots[this.current = i]; s.model.group.visible = true; this.adsProgress = this.adsEase = 0; this.queued = 0; this.scoped = false; this.swapTimer = 0; this.swapTarget = -1; this.resetMagVisual(s); this.setupLights(); this.beginRaise(s); this.game.audio.weaponSwap(); }
  takeOut(s, gone = false) { const i = this.slots.indexOf(s), held = this.slot; if (i < 0 || this.slots.length < 2) return; if (held === s) this.cancelReload(); s.model.flash.visible = s.model.group.visible = false; this.slots.splice(i, 1); if (gone) this.scrap(s); if (held === s) this.show(Math.min(i, this.slots.length - 1)); else this.current = this.slots.indexOf(held); }
  putBack(s, max, instead) { this.cancelReload(); this.slot.model.flash.visible = this.slot.model.group.visible = false; const old = instead || (this.slots.length >= max ? this.slot : null); if (old) { this.slots[this.slots.indexOf(old)] = s; this.scrap(old); } else this.slots.push(s); this.retune(); this.show(this.slots.indexOf(s)); }
  refit(s, b) { const seen = s.model.group.visible, n = this.makeSlot(sanitizeBuild(b, s.id), { mk: s.mk, mod: s.mod, wonder: s.wonder }); s.reloadTimer = 0; s.phase = ''; this.scrap(s); Object.assign(s, { build: n.build, base: n.base, def: n.def, model: n.model }); s.model.group.visible = seen; if (this.slot === s) { this.resetMagVisual(s); this.setupLights(); } }
  retune() { for (const s of this.slots) { const d = this.tune ? this.tune({ ...s.base }, s) : s.base; s.def = d; s.mag = Math.min(s.mag, d.mag); } }

  // Scavenger: tops up reserve ammo by a fraction of each magazine.
  addReserve(frac) {
    for (const s of this.slots) {
      const cap = s.def.reserve;
      s.reserve = Math.min(cap, s.reserve + Math.ceil(s.def.mag * frac));
    }
  }

  // Puts every moving part back where it rests.
  resetMagVisual(s) {
    const m = s.model;
    m.mag.position.copy(m.magHome);
    m.mag.rotation.copy(m.magHomeRot);
    m.mag.visible = m.magIdleVisible;
    for (const q of m.magRounds) { q.visible = true; if (m.clipH) q.position.y = 0; }
    for (const k of ['pump', 'bolt', 'charge', 'charge2', 'slide', 'belt']) if (m[k]) m[k].position.copy(m[k + 'Home']);
    if (m.bolt) m.bolt.rotation.z = 0;
    if (m.cover) m.cover.rotation.x = 0;
    if (m.barrels) m.barrels.rotation.x = 0;
    if (m.crane) { m.crane.rotation.z = 0; m.rounds.position.z = 0; m.rounds.visible = true; }
    if (m.belt) m.belt.visible = s.mag > 0;
    if (m.portBolt) m.portBolt.scale.z = 1;
    m.arms.rest();
  }

  resetState() {
    for (const s of this.slots) {
      s.mag = s.def.mag; s.reserve = s.def.reserve; s.cooldown = 0; s.reloadTimer = 0; s.boltTimer = 0; s.phase = '';
      s.model.group.visible = false;
      s.model.flash.visible = false;
      this.resetMagVisual(s);
    }
    this.current = 0;
    if (this.slots[0]) this.slots[0].model.group.visible = true;
    this.adsProgress = 0; this.adsEase = 0; this.bloom = 0; this.shotIndex = 0;
    this.readyTimer = 0; this.swapTimer = 0; this.swapTarget = -1; this.queued = 0;
    this.feel.reset();
    this.breath = 1;
    this.scoped = false;
    this.beginRaise(this.slots[0]);
  }

  refill() {
    for (const s of this.slots) { s.mag = s.def.mag; s.reserve = s.def.reserve; s.reloadTimer = 0; s.boltTimer = 0; s.phase = ''; }
    this.current = 0;
    for (let i = 0; i < this.slots.length; i++) { this.slots[i].model.group.visible = i === 0; this.slots[i].model.flash.visible = false; }
    this.adsProgress = 0; this.adsEase = 0; this.swapTimer = 0; this.swapTarget = -1;
    this.feel.reset();
    for (const s of this.slots) this.resetMagVisual(s);
    this.beginRaise(this.slots[0]);
  }

  beginRaise(slot) {
    this.swapTotal = slot.def.swapTime * 0.6;
    this.swapTimer = this.swapTotal;
    this.swapSwitched = true;
    this.swapTarget = -1;
  }

  get slot() { return this.slots[this.current]; }
  get def() { return this.slots[this.current].def; }
  get reloading() { return this.slot.reloadTimer > 0; }
  get swapping() { return this.swapTimer > 0; }

  // Looking your gun over. Anything that needs the gun ends it at once.
  startInspect() {
    const p = this.game.player; if (this.look > 0 || !p.alive || this.reloading || this.swapping || this.adsProgress > 0.05 || p.climb || p.sprinting || p.ride || this.game.gear.busy || this.slot.saw || this.slot.boltTimer > 0) return;
    this.look = this.lookAt = 0.001; this.game.audio.weaponSwap();
  }
  updateInspect(dt, input, player) {
    if (input.inspectPressed || (input.reloadPressed && !this.reloading && this.slot.mag >= this.def.mag)) this.startInspect();
    if (!(this.look > 0)) return; this.look += dt / LOOK_TIME;
    if (this.look >= 1 || input.fire || input.firePressed || input.ads || this.reloading || this.swapping || player.sprinting || player.climb || player.sliding || player.ride || !player.alive || this.game.gear.busy) this.look = 0; else this.lookAt = this.look;
  }

  cancelReload() {
    const s = this.slot; if (s.reloadTimer <= 0) return;
    s.reloadTimer = 0; s.phase = ''; this.resetMagVisual(s);
  }

  startReload() {
    const s = this.slot;
    const d = s.def;
    if (s.reloadTimer > 0 || s.mag >= d.mag || s.reserve <= 0 || this.swapping || this.game.player.climb || this.game.gear.busy) return;
    s.reloadEmpty = s.mag === 0;
    this.game.modes.obj?.onReload?.(1 - s.mag / d.mag);
    s.boltTimer = 0;
    s.reloadStage = 0;
    if (d.reloadType === 'single') {
      s.reloadTimer = 1;
      s.phase = 'start';
      s.phaseT = d.reloadStart;
      s.cancel = false;
      return;
    }
    s.reloadTotal = s.reloadEmpty ? d.reloadEmpty : d.reload;
    s.reloadTimer = s.reloadTotal;
  }

  startSwap(target) {
    if (this.slot.saw) return;
    if (target === this.current || target < 0 || target >= this.slots.length) return;
    if (this.swapTimer > 0 && this.swapTarget === target) return;
    const s = this.slot;
    s.reloadTimer = 0;
    s.phase = '';
    s.model.flash.visible = false;
    this.flashTimer = 0;
    this.muzzleLight.intensity = 0;
    this.resetMagVisual(s);
    this.swapTarget = target;
    const outT = 0.22;
    this.swapTotal = outT + this.slots[target].def.swapTime * 0.6;
    this.swapTimer = this.swapTotal;
    this.swapSwitched = false;
    this.game.audio.weaponSwap();
  }

  spreadDeg(player) {
    const d = this.def;
    const speed = Math.hypot(player.vel.x, player.vel.z);
    let s = d.hipSpread * (1 + Math.min(1, speed / 6) * 0.6);
    if (!player.grounded) s *= 1.8;
    if (player.sliding) s *= 1.35;
    if (player.prone) s *= 0.55; else if (player.crouching) s *= 0.8;
    s += this.bloom;
    // a settled, aimed first shot goes exactly where the sight points; movement and rapid fire open it up
    const loose = Math.min(1, this.bloom / Math.max(0.2, d.bloomMax * 0.6)) + Math.min(1, speed / 5) * 0.6 + (player.grounded ? 0 : 1);
    const ads = d.adsSpread * Math.min(1.5, loose) + this.bloom * 0.1;
    if (d.scope === 'sniper' && this.adsProgress < 0.96) return s;
    return s + (ads - s) * this.adsEase;
  }

  // Crosshair size for shotguns reflects the pellet cone.
  crosshairDeg(player) {
    const d = this.def;
    const base = this.spreadDeg(player);
    return d.pellets > 1 ? base + d.pelletSpread * (1 - this.adsEase * 0.3) : base;
  }

  canFire(player) {
    const s = this.slot;
    return !this.game.gear.busy && !player.sprinting && !player.climb && this.readyTimer <= 0 && s.cooldown <= 0 && s.reloadTimer <= 0 &&
      s.boltTimer <= 0 && this.swapTimer <= 0 && player.alive;
  }

  updateSingleReload(s, dt, input) {
    const d = s.def;
    const audio = this.game.audio;
    if (input.firePressed && s.mag > 0 && s.phase === 'load') s.cancel = true;
    s.phaseT -= dt;
    if (s.phase === 'start' && s.reloadStage === 0 && s.model.reload === 'break' && s.phaseT < d.reloadStart * 0.45) {
      // the action drops open and kicks out the fired cases
      s.reloadStage = 1;
      audio.cylinder(true);
      for (let i = 0; i < d.mag - s.mag && i < 2; i++) this.ejectBrass(s, 'back');
    }
    if (s.phase === 'start' && s.phaseT <= 0) { s.phase = 'load'; s.phaseT = d.reloadPer; }
    else if (s.phase === 'load' && s.phaseT <= 0) {
      if (s.reserve > 0 && s.mag < d.mag) { s.mag++; s.reserve--; audio.shellIn(); this.feel.cue('shell'); }
      if (s.cancel || s.mag >= d.mag || s.reserve <= 0) { s.phase = 'end'; s.phaseT = d.reloadEnd; }
      else s.phaseT += d.reloadPer;
    } else if (s.phase === 'end' && s.phaseT <= 0) {
      if (s.reloadEmpty && d.pump) { s.boltTimer = d.boltTime; s.boltStage = 0; }
      else if (s.model.reload === 'break') audio.cylinder(false);
      else if (s.reloadEmpty) audio.boltSnap();
      s.phase = '';
      s.reloadTimer = 0;
      if (input.fire && s.cancel) this.queued = 0.18;
    }
  }

  // Sound and loose brass for one moment of a reload.
  reloadCue(s, cue) {
    const a = this.game.audio;
    this.feel.cue(cue);
    switch (cue) {
      case 'magOut': case 'boxOff': a.magOut(); break;
      case 'magIn': case 'boxOn': case 'loader': a.magIn(); break;
      case 'magSlide': case 'belt': case 'clipPush': a.scrape(); break;
      case 'boltBack': a.boltPull(); if (s.def.bolt && s.reloadEmpty) this.ejectBrass(s); break;
      case 'boltFwd': a.boltSnap(); break;
      case 'coverOpen': a.cover(true); break;
      case 'coverClose': a.cover(false); break;
      case 'cylOpen': a.cylinder(true); break;
      case 'cylClose': a.cylinder(false); break;
      case 'clipIn': a.shellIn(); break;
      case 'clipOut': a.casing(); break;
      case 'brass': a.casing(); break;
      default: a.slap();
    }
  }

  update(dt, input, player, camera) {
    const s = this.slot;
    const d = s.def;
    const audio = this.game.audio;

    if (this.prevSprinting && !player.sprinting) this.readyTimer = d.sprintToFire * (this.prevTac ? 1.7 : 1);
    this.prevSprinting = player.sprinting;
    this.prevTac = player.tacSprint;
    if (this.readyTimer > 0) this.readyTimer -= dt;
    if (s.cooldown > 0) s.cooldown -= dt;
    if (this.queued > 0) this.queued -= dt;

    if (player.alive) {
      if (input.weaponSelect >= 0) this.startSwap(input.weaponSelect);
      if (input.swapPressed) this.startSwap(((this.swapTarget >= 0 ? this.swapTarget : this.current) + 1) % this.slots.length);
    }
    if (this.swapTimer > 0) {
      this.swapTimer -= dt;
      if (!this.swapSwitched && this.swapTarget >= 0 && this.swapTimer <= this.swapTotal - 0.22) {
        this.slot.model.group.visible = false;
        this.current = this.swapTarget;
        this.slot.model.group.visible = true;
        this.swapSwitched = true;
        this.adsProgress = Math.min(this.adsProgress, 0.3);
      }
      if (this.swapTimer <= 0) { this.swapTimer = 0; this.swapTarget = -1; }
    }

    const cur = this.slot;
    const cd = cur.def;

    // reload
    if (input.reloadPressed && player.alive) this.startReload();
    if (cur.reloadTimer > 0) {
      if (cd.reloadType === 'single') this.updateSingleReload(cur, dt, input);
      else {
        cur.reloadTimer -= dt;
        const p = 1 - cur.reloadTimer / cur.reloadTotal;
        const ev = timeline(cur.model, cur.reloadEmpty).events;
        while (cur.reloadStage < ev.length && p >= ev[cur.reloadStage][0]) this.reloadCue(cur, ev[cur.reloadStage++][1]);
        if (cur.reloadTimer <= 0) {
          cur.reloadTimer = 0;
          const take = Math.min(cd.mag - cur.mag, cur.reserve);
          cur.mag += take;
          cur.reserve -= take;
        }
      }
    }

    // bolt / pump cycling
    if (cur.boltTimer > 0) {
      cur.boltTimer -= dt;
      const b = 1 - cur.boltTimer / cd.boltTime;
      if (cur.boltStage === 0 && b >= 0.2) { cur.boltStage = 1; if (cd.pump) audio.pump(); else audio.boltCycle(cd.boltTime); }
      if (cur.boltStage === 1 && b >= 0.45) { cur.boltStage = 2; this.ejectBrass(cur); }
      if (cur.boltTimer < 0) cur.boltTimer = 0;
    }

    // ADS
    const wantAds = input.ads && player.alive && !this.game.gear.busy && !player.sprinting && !player.climb && (cur.reloadTimer <= 0 || cd.reloadType === 'single') && this.swapTimer <= 0;
    const rate = 1 / cd.adsTime;
    this.adsProgress = Math.max(0, Math.min(1, this.adsProgress + (wantAds ? rate : -rate * 1.3) * dt));
    this.adsEase = smooth(0, 1, this.adsProgress);
    this.scopeType = cd.scope;
    this.scoped = !!cd.scope && this.adsProgress > 0.92;

    // hold breath while using a sniper scope
    const sniper = this.scoped && cd.scope === 'sniper';
    if (sniper && input.holdBreath && this.breath > 0) {
      this.holdingBreath = true;
      this.breath = Math.max(0, this.breath - dt / 4);
    } else {
      this.holdingBreath = false;
      this.breath = Math.min(1, this.breath + dt / (sniper ? 5 : 2.5));
    }
    if (this.scoped) {
      this.scopeT += dt;
      const base = sniper ? (this.holdingBreath ? 0.03 : 0.32) : 0.08;
      const amp = THREE.MathUtils.degToRad(base) * (player.prone ? 0.3 : player.crouching ? 0.6 : 1);
      player.swayYaw = Math.sin(this.scopeT * 0.9) * amp + Math.sin(this.scopeT * 2.1) * amp * 0.3;
      player.swayPitch = Math.sin(this.scopeT * 1.4) * amp * 0.7;
    } else {
      player.swayYaw *= 0.85; player.swayPitch *= 0.85;
    }

    // firing
    const now = this.game.time;
    if (now - this.lastShotTime > 0.25) this.shotIndex = 0;
    this.bloom = Math.max(0, this.bloom - dt * (cd.bloomMax * 2.5 + 0.5));
    if (input.firePressed && !cd.auto) this.queued = 0.18;
    let wantShot = cd.auto ? input.fire : (input.firePressed || this.queued > 0);
    if (input.firePressed && cur.mag === 0 && cur.reloadTimer <= 0 && player.alive && this.swapTimer <= 0) {
      audio.dryFire();
      if (cur.reserve > 0) this.startReload();
      wantShot = false;
    }
    if (wantShot && this.canFire(player) && cur.mag > 0) {
      this.fire(player, camera);
      this.queued = 0;
    }
    if (cur.mag === 0 && cur.reserve > 0 && cur.reloadTimer <= 0 && cur.cooldown <= 0 && cur.boltTimer <= 0 && this.swapTimer <= 0 && player.alive) {
      this.startReload();
    }

    this.updateInspect(dt, input, player);
    this.animate(dt, input, player, camera, wantAds);
    this.updateBrass(dt);
  }

  // Traces one ray; returns { kind: 'bot' | 'world' | 'none', ... } and fills _end.
  traceRay(origin, dir, range) {
    const game = this.game;
    const wHit = game.physics.raycast(origin, dir, range);
    const wDist = wHit ? wHit.t : range;
    game.breakables.shot(origin, dir, wDist);
    const bHit = game.ai.raycastBots(origin, dir, wDist);
    const vHit = game.vehicles.raycast(origin, dir, bHit ? bHit.t : wDist); if (vHit) { this._end.copy(vHit.point); return { kind: 'vehicle', hit: vHit }; }
    if (bHit) { this._end.copy(bHit.point); return { kind: 'bot', hit: bHit }; }
    if (wHit) { this._end.copy(wHit.point); return { kind: 'world', hit: wHit }; }
    this._end.copy(origin).addScaledVector(dir, Math.min(range, 160));
    return { kind: 'none' };
  }

  regionMult(d, region) {
    return region === 'head' ? d.headMult : region === 'chest' ? d.chestMult : region === 'stomach' ? d.stomachMult : d.legMult;
  }

  worldImpact(d, wHit, dmg, sparks = true) {
    const game = this.game;
    const col = wHit.collider;
    if (col.type === 'barrel' && col.barrel) {
      game.damageBarrel(col.barrel, dmg * (d.bolt ? 2 : 1));
      game.effects.impact(wHit.point, wHit.normal, 'metal');
      return;
    }
    if (col.crate !== undefined) game.breakables.hitCrate(col.crate, dmg, wHit.point);
    if (!sparks || !col.active && col.crate !== undefined) return;
    const kind = col.type === 'container' || col.kind === 'ramp' || col.type === 'vehicle' || col.type === 'tank' || col.type === 'rack' ? 'metal'
      : col.type === 'crate' || col.type === 'tree' || col.type === 'pole' ? 'wood' : 'concrete';
    game.effects.impact(wHit.point, wHit.normal, kind);
    game.effects.decal(wHit.point, wHit.normal);
    if (Math.random() < 0.35) game.audio.impact(wHit.point);
  }

  fire(player, camera) {
    const s = this.slot;
    const d = s.def;
    const game = this.game;
    s.mag--;
    s.cooldown = Math.max(-0.05, s.cooldown) + 60 / d.rpm; // carries over what was left of the last frame, so slow screens fire just as fast
    s.shotAge = 0; s.turns++;
    if ((d.bolt || d.pump) && s.mag > 0) { s.boltTimer = d.boltTime; s.boltStage = 0; }
    this.lastShotTime = game.time;
    this.shotIndex++;
    game.stats.shots++;

    camera.getWorldPosition(this._origin);
    camera.getWorldDirection(this._fwd);
    this._right.set(1, 0, 0).applyQuaternion(camera.quaternion);
    this._up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    const spread = THREE.MathUtils.degToRad(this.spreadDeg(player));
    const r = Math.tan(spread) * Math.sqrt(Math.random());
    const th = Math.random() * Math.PI * 2;
    this._dir.copy(this._fwd).addScaledVector(this._right, Math.cos(th) * r).addScaledVector(this._up, Math.sin(th) * r).normalize();
    this.bloom = Math.min(d.bloomMax, this.bloom + d.bloom);

    s.model.muzzle.getWorldPosition(this._muzzleWorld);
    camera.localToWorld(this._muzzleWorld);
    const tc = { red: 0xff5a4a, green: 0x7dff7a, cyan: 0x6fe6ff, purple: 0xc58aff, white: 0xffffff }[this.game.settings.tracerColor];
    const tracerColor = d.beam || tc || (s.suppressed ? 0xbfd6ff : 0xffd88a);
    const showTracer = !d.noTracer && (d.tracerAll || this.shotIndex % d.tracerEvery === 0 || d.tracerEvery === 1);

    if (d.pellets > 1) {
      // shotgun: accumulate pellet damage per target, then apply once
      const hits = this._pelletHits;
      hits.clear(); const zm = game.modes.obj;
      const cone = THREE.MathUtils.degToRad(d.pelletSpread * (1 - this.adsEase * 0.3));
      let impacts = 0;
      for (let i = 0; i < d.pellets; i++) {
        const pr = Math.tan(cone) * Math.sqrt(Math.random());
        const pt = Math.random() * Math.PI * 2;
        this._pdir.copy(this._dir).addScaledVector(this._right, Math.cos(pt) * pr).addScaledVector(this._up, Math.sin(pt) * pr).normalize();
        const res = this.traceRay(this._origin, this._pdir, d.maxRange); if (zm && zm.onBullet) zm.onBullet(this._origin, this._pdir, this._end);
        if (res.kind === 'bot') {
          const bh = res.hit;
          const dmg = damageAt(d, bh.t) * this.regionMult(d, bh.region);
          let e = hits.get(bh.bot);
          if (!e) { e = { dmg: 0, head: false, point: bh.point.clone(), dist: bh.t }; hits.set(bh.bot, e); }
          e.dmg += dmg;
          if (bh.region === 'head') e.head = true;
          if (impacts < 3) game.effects.blood(bh.point, this._pdir);
        } else if (res.kind === 'world') {
          this.worldImpact(d, res.hit, damageAt(d, res.hit.t), impacts < 4);
        } else if (res.kind === 'vehicle') game.vehicles.shot(res.hit, damageAt(d, res.hit.t));
        if (game.wild.boom && i === 0 && res.kind !== 'none') game.wild.bullet(this._end.clone(), null);
        impacts++;
        if (showTracer && i < 3) game.effects.tracer(this._muzzleWorld, this._end, tracerColor, 420, 3);
      }
      for (const [bot, e] of hits) this.applyBotHit(bot, e.dmg, e.head, e.point, e.dist, d);
    } else {
      const res = this.traceRay(this._origin, this._dir, d.maxRange);
      if (res.kind === 'bot') {
        const bh = res.hit;
        const dmg = damageAt(d, bh.t) * this.regionMult(d, bh.region);
        game.effects.blood(bh.point, this._dir);
        this.applyBotHit(bh.bot, dmg, bh.region === 'head', bh.point, bh.t, d);
      } else if (res.kind === 'world') {
        this.worldImpact(d, res.hit, d.damage);
      } else if (res.kind === 'vehicle') game.vehicles.shot(res.hit, damageAt(d, res.hit.t) * (d.bolt ? 1.6 : 1));
      if (d.onShot) d.onShot(); const zm = game.modes.obj; if (zm && zm.onBullet) zm.onBullet(this._origin, this._dir, this._end);
      if (game.wild.boom && res.kind !== 'none') game.wild.bullet(this._end.clone(), res.kind === 'bot' ? res.hit.bot : null);
      if (d.onHit) d.onHit(this._end, res.kind === 'bot' ? res.hit.bot : null);
      if (showTracer) game.effects.tracer(this._muzzleWorld, this._end, tracerColor, 480, d.bolt ? 9 : 5);
    }

    // muzzle flash
    const flash = s.model.flash;
    flash.rotation.z = Math.random() * Math.PI;
    // small and short, and smaller still when aiming, so the target stays in view
    const fb = game.settings.muzzleFlash, fs = (0.55 + Math.random() * 0.3) * (1 - this.adsEase * 0.5) * Math.sqrt(fb);
    flash.visible = fb > 0;
    flash.scale.set(fs, fs, fs);
    this.flashTimer = 0.036;
    const dim = s.suppressed || d.hideFlash;
    this.muzzleLight.intensity = (dim ? 0.15 : 0.6) * fb;
    this.muzzleLight.position.set(0.1, -0.1, -0.6);
    if (!dim) game.effects.flashAt(this._muzzleWorld, 2 * fb, 0.05);
    // muzzle smoke wisp and a few burning grains
    {
      const mw = this._muzzleWorld, fx = this._fwd.x, fy = this._fwd.y, fz = this._fwd.z;
      const sm = game.effects.smoke, sp = game.effects.sparks;
      const puffs = dim || this.adsEase > 0.5 ? 1 : 2;
      for (let i = 0; i < puffs; i++) {
        const spread = dim ? 0.15 : 0.55;
        sm.emit(mw.x + fx * 0.12, mw.y + fy * 0.12, mw.z + fz * 0.12,
          fx * (0.7 + Math.random() * 0.8) + (Math.random() - 0.5) * spread,
          fy * 0.7 + 0.16 + Math.random() * 0.22,
          fz * (0.7 + Math.random() * 0.8) + (Math.random() - 0.5) * spread,
          0.4 + Math.random() * 0.36, 0.075 + Math.random() * 0.06,
          0.74, 0.74, 0.77, dim || this.adsEase > 0.5 ? 0.07 : 0.14, -0.25, 2.4, 3.6);
      }
      if (!dim) {
        for (let i = 0; i < 2; i++) {
          sp.emit(mw.x, mw.y, mw.z,
            fx * (5 + Math.random() * 5) + (Math.random() - 0.5) * 2.2,
            fy * 4 + 0.4 + Math.random() * 1.2,
            fz * (5 + Math.random() * 5) + (Math.random() - 0.5) * 2.2,
            0.14 + Math.random() * 0.14, 0.035, 1, 0.76, 0.34, 1, 11, 1);
        }
      }
    }

    // recoil
    const ads = this.adsEase;
    let recoilMul = (1 - ads + ads * d.recoilAds) * (player.prone ? 0.7 : player.crouching ? 0.85 : 1);
    if (d.bipod && player.crouching) recoilMul *= 0.6;
    const first = this.shotIndex <= 3 ? 1.25 : 1;
    const v = d.recoilV * first * (0.85 + Math.random() * 0.3) * recoilMul;
    const h = (Math.sin(this.shotIndex * 0.75 + 1.3) * 0.7 + (Math.random() - 0.5) * 0.8) * d.recoilH * recoilMul;
    player.applyRecoil(THREE.MathUtils.degToRad(v), THREE.MathUtils.degToRad(h));
    this.feel.shot(d, d.cat, ads);

    if (!d.bolt && !d.pump && !s.model.crane && !s.model.barrels) this.ejectBrass(s);
    game.audio.gunshot(d.sound, s.suppressed || d.quiet);
    game.onPlayerFired(s.suppressed || d.quiet);
  }

  applyBotHit(bot, dmg, headshot, point, dist, d) {
    const game = this.game;
    if (bot.weak) dmg = bot.weak(dmg, point, this._origin);
    const killed = bot.takeDamage(dmg, headshot, d, this._origin);
    game.stats.hits++;
    game.hud.hit(killed, headshot);
    game.hud.damageNumber(point, dmg, headshot, killed);
    if (game.settings.hitSounds !== false) { if (headshot) game.audio.headshot(); else game.audio.hitmarker(); }
    if (killed) {
      game.audio.killConfirm();
      game.onBotKilled(bot, { headshot, weapon: d.name, distance: dist, ...(bot.zombie ? { gunId: this.slot.wonder || this.slot.saw ? '-' : this.slot.id } : null) });
    }
  }

  ejectBrass(slot, way = 'side') {
    const b = this.brass[this.brassCursor];
    this.brassCursor = (this.brassCursor + 1) % this.brass.length;
    const g = slot.model.group;
    b.mesh.geometry = slot.def.pellets > 1 ? this._shellGeo : this._brassGeo;
    b.mesh.material = slot.def.pellets > 1 ? MAT.shell : MAT.brass;
    b.mesh.position.copy(slot.model.eject).applyMatrix4(g.matrixWorld);
    b.vel.set(0.9 + Math.random() * 0.5, 0.9 + Math.random() * 0.5, 0.2 + Math.random() * 0.2);
    if (way === 'back') b.vel.set((Math.random() - 0.4) * 0.6, 0.8 + Math.random() * 0.4, 0.9 + Math.random() * 0.4);
    b.spin.set(Math.random() * 20, Math.random() * 20, Math.random() * 20);
    b.life = 0.55;
    b.mesh.visible = true;
  }

  updateBrass(dt) {
    for (const b of this.brass) {
      if (b.life <= 0) continue;
      b.life -= dt;
      b.vel.y -= 6 * dt;
      b.mesh.position.addScaledVector(b.vel, dt);
      b.mesh.rotation.x += b.spin.x * dt;
      b.mesh.rotation.y += b.spin.y * dt;
      b.mesh.rotation.z += b.spin.z * dt;
      if (b.life <= 0) b.mesh.visible = false;
    }
  }

  animate(dt, input, player, camera, wantAds) {
    const s = this.slot;
    const m = s.model;
    const g = m.group;
    const d = s.def;

    // while reloading on the move the gun comes up into a working position instead of hanging low
    const rl = s.reloadTimer > 0 ? 0.18 : 1;
    this.sprintBlend = damp(this.sprintBlend, player.sprinting && !player.tacSprint ? rl : 0, 9, dt);
    this.tacBlend = damp(this.tacBlend, player.tacSprint ? rl : 0, 9, dt);
    this.slideBlend = damp(this.slideBlend, player.sliding ? 1 : 0, 10, dt);

    const ads = this.adsEase;
    const hipAmt = 1 - ads;
    const st = this.game.settings;
    const ws = st.weaponSway ?? 1;
    const pos = this._tmp.set((m.hip.x + (st.viewX || 0)) * hipAmt, (m.hip.y + (st.viewY || 0)) * hipAmt + (-m.sightY) * ads, (m.hip.z + (st.viewZ || 0)) * hipAmt + m.adsZ * ads);
    let rx = 0, ry = 0, rz = 0;

    const ph = player.bobPhase;
    const cat = d.cat;
    const feel = this.feel, sb = this.sprintBlend, tb = this.tacBlend;
    feel.update(dt, { player, camera, cat, ads, wantAds, sway: ws, game: this.game, sprint: Math.min(1, sb + tb), busy: s.reloadTimer > 0, firing: s.shotAge < 0.35 || !!input.fire });
    pos.add(feel.pos); rx += feel.rot[0]; ry += feel.rot[1]; rz += feel.rot[2];

    // sprint carries: gun drops across the body and pumps with each stride
    pos.x += 0.065 * sb; pos.y += -0.045 * sb; pos.z += 0.015 * sb;
    ry += 0.62 * sb; rx += -0.16 * sb; rz += 0.36 * sb;
    pos.y += Math.sin(ph) * 0.016 * sb;
    pos.x += Math.cos(ph * 0.5) * 0.012 * sb;
    rz += Math.sin(ph) * 0.06 * sb;
    pos.x += 0.04 * tb; pos.y += -0.085 * tb; pos.z += 0.08 * tb;
    rx += 1.02 * tb; rz += -0.42 * tb; ry += 0.3 * tb;
    pos.y += Math.sin(ph) * 0.014 * tb;
    rz += Math.sin(ph) * 0.05 * tb;
    const slb = this.slideBlend;
    rz += 0.45 * slb * (1 - ads * 0.95);
    pos.y += -0.015 * slb;
    pos.x += -0.02 * slb;

    // climbing: the gun is held away in one hand while the other takes your weight
    const cl = player.climb, ck = this.climbK = cl ? smooth(0, 0.16, cl.t) * (1 - smooth(0.74, 1, cl.t)) : damp(this.climbK || 0, 0, 14, dt);
    pos.x += 0.09 * ck; pos.y -= 0.10 * ck; pos.z += 0.05 * ck; rx += 0.55 * ck; ry -= 0.12 * ck; rz -= 0.62 * ck;
    // crawling: the gun rocks from elbow to elbow
    this.proneK = damp(this.proneK || 0, player.prone ? 1 : 0, 7, dt);
    const crawl = this.proneK * player.bobAmount * (1 - ads * 0.9); rz += (0.30 + Math.sin(ph) * 0.13) * crawl; pos.x += Math.sin(ph) * 0.018 * crawl; pos.y -= (0.03 + Math.abs(Math.cos(ph)) * 0.012) * crawl; pos.z += Math.cos(ph) * 0.016 * crawl;
    const dive = Math.sin(this.proneK * Math.PI) * (1 - ads * 0.7); pos.y -= 0.05 * dive; rx -= 0.22 * dive; rz += 0.18 * dive;

    // throwing or stabbing with the other hand
    const gk = this.gearK = damp(this.gearK || 0, this.game.gear.busy ? 1 : 0, 13, dt);
    pos.x += 0.055 * gk; pos.y -= 0.05 * gk; pos.z += 0.03 * gk; rx += 0.16 * gk; ry -= 0.1 * gk; rz -= 0.34 * gk;

    // jumping and landing
    const vy = cl ? 0 : Math.max(-1, Math.min(1, player.vel.y / 8));
    pos.y += -vy * 0.028 * (1 - ads * 0.95);
    rx += vy * 0.07 * (1 - ads * 0.9);
    pos.y -= player.landDip * 0.45;
    rx -= player.landDip * 0.9;

    // the gun cants a little while the sight comes up, then squares away
    const settle = ads * (1 - ads) * 4;
    rz += -0.07 * settle;
    pos.y += -0.008 * settle;
    pos.x += 0.01 * settle;

    // working parts, hands and the gun's own movement while it is being worked
    const pose = s.pose, gp = pose.gun;
    let pumpPull = 0;
    s.shotAge += dt;
    if (s.reloadTimer > 0) {
      let weight = 1;
      if (d.reloadType === 'single') {
        const inT = s.phase === 'start' ? 1 - s.phaseT / d.reloadStart : 1;
        const outT = s.phase === 'end' ? s.phaseT / d.reloadEnd : 1;
        shellPose(m, smooth(0, 1, Math.min(inT, outT)), s.phase === 'load' ? 1 - s.phaseT / d.reloadPer : -1, pose);
        // hand travels to and from the fore-end while the gun turns over
        if (s.phase !== 'load' && m.reload !== 'break') awayPose(m, Math.min(inT, outT), pose);
        weight = 1 - ads * 0.6;
      } else reloadPose(m, 1 - s.reloadTimer / s.reloadTotal, s.reloadEmpty, pose);
      feel.follow(gp, cat, dt);
      pos.x += gp[0] * weight; pos.y += gp[1] * weight; pos.z += gp[2] * weight;
      rx += gp[3] * weight; ry += gp[4] * weight; rz += gp[5] * weight;
      s.posed = true;
    } else {
      if (s.posed) { s.posed = false; this.resetMagVisual(s); }
      pose.left.on = pose.right.on = false;
      // whatever movement is left from the last reload settles out
      gp.fill(0); feel.follow(gp, cat, dt);
      pos.x += gp[0]; pos.y += gp[1]; pos.z += gp[2]; rx += gp[3]; ry += gp[4]; rz += gp[5];
      if (s.boltTimer > 0) {
        const b = 1 - s.boltTimer / d.boltTime;
        if (m.bolt) {
          boltCycle(m, b, [0.18, 0.44, 0.52, 0.82]);
          boltHandPose(m, b, pose);
          const back = track(b, [0.28, 0, 0.44, 1, 0.52, 1, 0.74, 0]);
          pos.z += back * 0.012; rx += back * 0.03 * (1 - ads * 0.8);
        }
        if (m.pump) {
          pumpPull = track(b, [0.1, 0, 0.32, 1, 0.44, 1, 0.7, 0]);
          m.pump.position.z = m.pumpHome.z + pumpPull * 0.085;
          pos.z += pumpPull * 0.018; rx += pumpPull * 0.035 * (1 - ads * 0.8);
        }
        const cant = Math.sin(Math.min(1, b) * Math.PI);
        rz += (m.pump ? 0.12 : 0.2) * cant * (1 - ads * 0.8);
        pos.y += -0.016 * cant * (1 - ads * 0.6);
        pos.x += -0.012 * cant * (1 - ads * 0.8);
      } else {
        if (m.bolt) { m.bolt.rotation.z = 0; m.bolt.position.z = m.boltHome.z; }
        if (m.pump) m.pump.position.z = m.pumpHome.z;
      }
    }

    // the action cycles with every shot and stays open on an empty magazine
    const cyc = Math.min(0.1, (60 / d.rpm) * 0.85), age = s.shotAge / cyc;
    let open = age < 1 ? track(age, [0, 0, 0.3, 1, 0.45, 1, 1, 0]) : 0;
    const busy = s.reloadTimer > 0 && d.reloadType !== 'single';
    if (s.mag === 0 && age > 0.3 && HOLDS_OPEN.has(m.reload) && !d.bolt && !d.pump) {
      const seat = busy ? timeline(m, true).events.find((e) => e[1] === 'boltFwd') : null;
      const p = busy ? 1 - s.reloadTimer / s.reloadTotal : 0;
      if (!seat || p < seat[0]) open = 1;
    }
    if (m.slide && !(busy && s.reloadEmpty)) m.slide.position.z = open * m.slideTravel;
    if (m.portBolt) {
      const hand = busy ? pose.c.charge : d.bolt || d.pump ? pumpPull : 0;
      m.portBolt.scale.z = 1 - 0.78 * Math.max(open, hand);
    }
    if (m.recip && m.charge && !busy) { m.charge.position.z = m.chargeHome.z + open * m.travel; if (m.charge2) m.charge2.position.z = m.charge2Home.z + open * m.travel; }
    else if (m.charge2 && busy) m.charge2.position.z = m.charge2Home.z + pose.c.charge * m.travel;
    if (m.belt && s.reloadTimer <= 0) { m.belt.visible = s.mag > 0; m.belt.position.y = age < 1 ? -0.006 * (1 - age) : 0; }
    s.pull = damp(s.pull, s.shotAge < 0.09 || (input.fire && s.mag > 0 && s.reloadTimer <= 0 && !player.sprinting) ? 1 : 0, 38, dt);
    if (m.trigger) m.trigger.rotation.x = -0.26 * s.pull;
    if (m.crane) {
      // falls on the round, then cocks again as the cylinder turns to the next chamber
      const cock = track(s.shotAge, [0.05, 0, 0.2, 1]);
      if (m.hammer) m.hammer.rotation.x = 0.62 * cock;
      if (!busy) m.cylinder.rotation.z = (s.turns - 1 + cock) * (Math.PI / 3);
    } else if (m.hammer) {
      const h = m.barrels ? (d.mag - s.mag > 0 ? 0 : 1) : Math.max(open, s.mag > 0 || open ? 0.8 : 0);
      m.hammer.rotation.x = 0.6 * (s.shotAge < 0.02 ? 0 : h);
      if (m.hammer2) m.hammer2.rotation.x = 0.6 * (s.mag > 0 ? 1 : 0);
    }

    // swap animation (lower / raise): the gun rolls away as it drops, then comes back up
    if (this.swapTimer > 0) {
      let lower;
      if (!this.swapSwitched) lower = 1 - (this.swapTimer - (this.swapTotal - 0.22)) / 0.22;
      else {
        const raiseTotal = this.swapTarget >= 0 ? this.swapTotal - 0.22 : this.swapTotal;
        lower = Math.min(1, this.swapTimer / Math.max(0.01, raiseTotal));
      }
      const raw = Math.max(0, Math.min(1, lower));
      lower = smooth(0, 1, raw);
      if (!this.swapSwitched) {
        // muzzle drops and the gun rolls out of the way
        pos.y -= lower * 0.34; pos.x += lower * 0.05; pos.z += lower * 0.04;
        rx -= lower * 0.7; rz += lower * 0.55; ry -= lower * 0.25;
      } else {
        // comes up muzzle-high, swings past level and settles; the support hand catches it late
        const over = Math.sin(Math.min(1, (1 - raw) * 1.05) * Math.PI) * (1 - raw);
        pos.y -= lower * 0.36 - over * 0.012; pos.x += lower * 0.07; pos.z += lower * 0.08;
        rx += lower * 0.55 - over * 0.07; rz -= lower * 0.6 - over * 0.09; ry += lower * 0.35;
        const late = smooth(0.12, 0.62, raw);
        if (!pose.left.on && late > 0) awayPose(m, late, pose);
      }
    }

    // looking it over: first one side, then roll it across to see the other
    const lk = this.lookK = damp(this.lookK || 0, this.look > 0 ? 1 : 0, this.look > 0 ? 8 : 13, dt);
    if (lk > 0.002) {
      const q = this.lookAt, small = cat === 'pistol' ? 1 : 0, long = Math.max(0, -m.muzzle.position.z - 0.55), K = (a, b) => track(q, [0, 0, 0.13, a, 0.40, a * 0.92, 0.55, b, 0.86, b * 0.94, 1, 0]) * lk, live = Math.sin(q * 21) * 0.02 * lk;
      pos.x += K(-0.06 - long * 0.05, 0.015 - small * 0.02); pos.y += K(0.035, 0.045); pos.z += K(-0.05 - long * 0.16, -0.10 - long * 0.10);
      rx += K(0.30, 0.20) + live; ry += K(0.86, -0.66) + live * 0.7; rz += K(0.34, 0.62);
      const off = track(q, [0.40, 0, 0.52, 1, 0.84, 1, 0.97, 0]) * lk; if (off > 0.01) awayPose(m, off, pose); // the other hand lets go, so nothing is in the way
    }

    if (!player.alive) pos.y -= 0.5;

    g.position.copy(pos);
    g.rotation.set(rx, ry, rz);
    // aiming: the eye keeps the front sight (or the optic's window) on the line of fire
    this.lock = damp(this.lock, s.reloadTimer > 0 || this.swapTimer > 0 || !player.alive ? 0 : 1, 12, dt);
    const hold = ads * ads * this.lock;
    if (hold > 0.001) {
      const f = this._pole.set(0, m.sightY, m.frontZ).applyEuler(g.rotation).add(pos), w = hold * (m.reticle || m.scope ? 0.8 : 1);
      pos.x -= f.x * w; pos.y -= f.y * w; g.position.copy(pos);
    }
    g.scale.setScalar((this.game.settings.viewScale || 0.85) * (1 - ads) + ads);
    g.visible = !this.scoped && !this.hidden;
    // the stock sits under the cheek when aiming; keep it out of the sight picture
    if (m.stock) { m.stock.visible = ads < 0.55; if (m.skinOpen) m.skinOpen.x = m.stock.visible ? 0 : 1; }

    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0) { m.flash.visible = false; this.muzzleLight.intensity = 0; }
    }
    g.updateMatrix();
    if (m.legL) { this.legs = damp(this.legs, player.crouching && !player.sliding && !player.sprinting ? 1 : 0, 9, dt); setBipod(m, this.legs); }
    this.placeArms(s, pumpPull, ads);
    g.updateMatrixWorld(true);
    this.placeReticle(m);
    this.updateLights(m, player, camera, ads);
  }

  // A collimated reticle appears on the target, not on the glass: slide it to wherever the line
  // of fire (the middle of the view) crosses the window, and hide it once that is off the glass.
  placeReticle(m) {
    const q = m.reticle; if (!q) return;
    const o = q.mesh, inv = this._inv.copy(o.parent.matrixWorld).invert(), e = this._sh.set(0, 0, 0).applyMatrix4(inv), d = this._pole.set(0, 0, -1).transformDirection(inv);
    const t = (q.z - e.z) / d.z, x = e.x + d.x * t, y = e.y + d.y * t;
    let on = d.z < -0.5 && t > 0.02 && (q.round ? Math.hypot(x, y - q.y) < q.w : Math.abs(x) < q.w && Math.abs(y - q.y) < q.h);
    if (on && q.tube) { const u = (q.tube[0] - e.z) / d.z; on = u > 0 && Math.hypot(e.x + d.x * u, e.y + d.y * u - q.y) < q.tube[1]; }
    o.visible = on; if (!on) return;
    o.position.set(x, y, q.z); o.scale.setScalar(q.size * t); o.updateMatrixWorld(true);
  }

  // Laser: beam and dot meet on the line of fire. Tac light: a real spotlight in the world.
  updateLights(m, player, camera, ads) {
    const on = player.alive && !player.sprinting && this.swapTimer <= 0, reach = 60;
    let dot = false;
    if (m.laser) {
      const show = m.laser.visible = on && ads < 0.6 && this.slot.reloadTimer <= 0;
      if (show) {
        camera.getWorldPosition(this._sh); camera.getWorldDirection(this._pole);
        const wall = this.game.physics.raycast(this._sh, this._pole, reach), bot = this.game.ai.raycastBots(this._sh, this._pole, wall ? wall.t : reach), t = bot ? bot.t : wall ? wall.t : reach;
        const par = m.laser.parent, inv = this._inv.copy(par.matrixWorld).invert(), aim = this._tmp.set(0, 0, -t).applyMatrix4(inv).sub(m.laser.position), len = aim.length();
        m.laser.quaternion.setFromUnitVectors(FORWARD, aim.normalize()); m.laser.scale.set(1, 1, Math.min(len, 6)); m.laser.updateMatrixWorld(true);
        if (bot || wall) { dot = true; this.laserDot.position.copy(this._sh).addScaledVector(this._pole, t - 0.03); this.laserDot.scale.setScalar(0.07 + t * 0.013); }
      }
    }
    if (this.laserDot) this.laserDot.visible = dot;
    if (this.torch) {
      const k = m.light && player.alive ? 1 : 0; this.torch.intensity = damp(this.torch.intensity, k * 260, 18, 1 / 60);
      camera.getWorldPosition(this._sh); this._right.set(1, 0, 0).applyQuaternion(camera.quaternion); this._up.set(0, 1, 0).applyQuaternion(camera.quaternion); camera.getWorldDirection(this._pole);
      this.torch.position.copy(this._sh).addScaledVector(this._right, 0.12).addScaledVector(this._up, -0.1); this.torch.target.position.copy(this._sh).addScaledVector(this._pole, 12);
      if (!on && k) this.torch.target.position.y -= 9;
      this.torch.updateMatrixWorld(); this.torch.target.updateMatrixWorld();
    }
  }

  // World-side parts of the lights exist only while the loadout uses them.
  setupLights() {
    const sc = this.game.scene, has = (k) => this.slots.some((s) => s.model[k]);
    if (!sc) return;
    if (has('laser') && !this.laserDot) { this.laserDot = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTexture(), color: 0xff3020, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); this.laserDot.renderOrder = 5; sc.add(this.laserDot); }
    if (this.laserDot) this.laserDot.visible = false;
    if (has('light') && !this.torch) { this.torch = new THREE.SpotLight(0xf2f6ff, 0, 42, 0.34, 0.65, 1.6); sc.add(this.torch, this.torch.target); }
    else if (!has('light') && this.torch) { sc.remove(this.torch, this.torch.target); this.torch.dispose(); this.torch = null; }
  }

  // Puts both hands where the action needs them and lets the arms follow from the shoulders.
  // The left hand goes flat on the ledge and stays there while the body moves past it.
  plantHand(L, m, from) {
    const p = this.game.player, c = p.climb || this.lastClimb, cam = this.game.camera; if (!c) return;
    this.lastClimb = c; const k = smooth(0.1, 0.9, this.climbK), inv = this._inv.copy(m.group.matrix).invert(), v = this._sh;
    v.set(c.mx - c.dx * 0.06 + c.dz * 0.17, c.top + 0.035, c.mz - c.dz * 0.06 - c.dx * 0.17).applyMatrix4(cam.matrixWorldInverse);
    // stay within an arm's length and in front of the body
    v.z = Math.max(-0.56, Math.min(-0.40, v.z)); v.x = Math.max(-0.30, Math.min(-0.13, v.x)); v.y = Math.max(0.47 * v.z, Math.min(0.02, v.y)); v.applyMatrix4(inv);
    this._camQ ||= new THREE.Quaternion(); this._sillQ ||= new THREE.Quaternion();
    this._camQ.setFromRotationMatrix(m.group.matrix).invert().multiply(this._camQ2 ? this._camQ2.copy(cam.quaternion).invert() : (this._camQ2 = cam.quaternion.clone().invert()));
    this._sillQ.copy(this._camQ).multiply(handQuat([c.dx - c.dz * 0.25, 0.05, c.dz + c.dx * 0.25], [0, -1, 0]));
    L.root.position.lerp(v, k); L.root.quaternion.slerp(this._sillQ, k); blendPose(this._handPose, from, POSES.flat, k, 0); L.setPose(this._handPose);
  }

  placeArms(s, pumpPull, ads) {
    const m = s.model, A = m.arms, F = A.fit, pose = s.pose, feel = this.feel, P = this._handPose;
    const L = A.L, R = A.R;
    if (pose.left.on) { L.root.position.copy(pose.left.pos); L.root.quaternion.copy(pose.left.rot); L.setPose(pose.left.pose); }
    else {
      L.root.position.copy(F.left.pos); L.root.quaternion.copy(F.left.rot);
      if (feel.regrip > 0) { const q = Math.sin((1 - feel.regrip) * Math.PI); blendPose(P, F.left.pose, F.left.pose, 0, q * 0.45); L.setPose(P); L.root.position.y -= q * 0.006; L.root.position.z += Math.sin((1 - feel.regrip) * Math.PI * 2) * 0.004; }
      else L.setPose(F.left.pose);
    }
    if (this.climbK > 0.01) this.plantHand(L, m, F.left.pose);
    this.game.gear.place(L, m, pose.left.on ? pose.left.pose : F.left.pose);
    if (pumpPull) L.root.position.z += pumpPull * 0.085;
    if (m.reticle && !m.vertGrip && !pose.left.on) L.root.position.y -= 0.012 * ads; // thumb drops below the optic's window
    if (pose.right.on) { R.root.position.copy(pose.right.pos); R.root.quaternion.copy(pose.right.rot); P.set(pose.right.pose); }
    else { R.root.position.copy(F.right.pos); R.root.quaternion.copy(F.right.rot); P.set(F.right.pose); }
    // trigger discipline: the finger rests along the frame and only goes in to shoot
    if (!pose.right.on) for (let i = 0; i < 4; i++) P[i] = F.indexOff[i] + (F.right.pose[i] - F.indexOff[i]) * feel.finger + (i === 2 ? 9 * s.pull : 0);
    R.setPose(P);
    // shoulders stay with the body while the gun moves about
    const inv = this._inv.copy(m.group.matrix).invert(), sh = this._sh, pole = this._pole;
    const sway = Math.sin(this.feel.t * 1.55) * 0.003 - (s.def.cat === 'pistol' ? 0.075 : 0);
    R.solve(sh.set(0.185, -0.245 + sway, 0.10 - ads * 0.02).applyMatrix4(inv), pole.set(0.62 - ads * 0.5, -1, 0.12 - ads * 0.1).transformDirection(inv));
    L.solve(sh.set(-0.165, -0.255 + sway, 0.03).applyMatrix4(inv), pole.set(-0.5, -1, 0.05).transformDirection(inv));
  }

  getAmmoInfo() {
    const s = this.slot;
    return { id: s.id, name: s.def.name, mag: s.mag, magSize: s.def.mag, reserve: s.reserve, mode: s.def.mode };
  }
}

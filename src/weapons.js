// Weapons: build-driven firing profiles, procedural viewmodels, hitscan
// (single-ball and multi-pellet), recoil, bloom, mag / shell-by-shell
// reloads, bolt & pump cycling, tracers, muzzle flash, brass and lasers.
import * as THREE from 'three';
import { GUNS, computeStats, sanitizeBuild } from './weapondata.js';
import { applyPerks } from './progression.js';
import { buildGunModel, disposeGunModel, MAT } from './gunmodel.js';
import { newPose, timeline, reloadPose, shellPose, boltCycle, boltHandPose, setHand, setFingers, track } from './gunanim.js';

export const WEAPONS = GUNS;

const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const damp = (cur, target, lambda, dt) => cur + (target - cur) * (1 - Math.exp(-lambda * dt));
// actions that stay open after the last round
const HOLDS_OPEN = new Set(['ar', 'left', 'pistol', 'shell', 'clip']);

export function damageAt(d, dist) {
  if (dist <= d.range0) return d.damage;
  if (dist >= d.range1) return d.damageFar;
  return d.damage + (d.damageFar - d.damage) * ((dist - d.range0) / (d.range1 - d.range0));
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
    this.kickZ = 0; this.kickRot = 0; this.kickVelZ = 0; this.kickVelRot = 0;
    this.kickRoll = 0; this.kickVelRoll = 0; this.lagX = 0; this.lagY = 0;
    this.swayX = 0; this.swayY = 0;
    this.flashTimer = 0;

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
    const builds = [sanitizeBuild(primaryBuild, 'm4'), sanitizeBuild(secondaryBuild, 'm1911')];
    this.slots = builds.map((b) => {
      const def = applyPerks(computeStats(b), (id) => this.game.perkOn(id));
      const model = buildGunModel(GUNS[b.id], b);
      model.group.visible = false;
      this.root.add(model.group);
      return {
        def, model, mag: def.mag, reserve: def.reserve, cooldown: 0, reloadTimer: 0, reloadTotal: 0, reloadEmpty: false, reloadStage: 0,
        boltTimer: 0, boltStage: 0, phase: '', phaseT: 0, cancel: false, suppressed: def.suppressed,
        pose: newPose(), shotAge: 9, turns: 0, pull: 0, open: 0
      };
    });
    this.current = 0;
    this.resetState();
  }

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
    for (const q of m.magRounds) q.visible = true;
    for (const k of ['pump', 'bolt', 'charge', 'charge2', 'slide', 'belt']) if (m[k]) m[k].position.copy(m[k + 'Home']);
    if (m.bolt) m.bolt.rotation.z = 0;
    if (m.cover) m.cover.rotation.x = 0;
    if (m.barrels) m.barrels.rotation.x = 0;
    if (m.crane) { m.crane.rotation.z = 0; m.rounds.position.z = 0; m.rounds.visible = true; }
    if (m.belt) m.belt.visible = s.mag > 0;
    if (m.portBolt) m.portBolt.scale.z = 1;
    setHand(m.handL); setHand(m.handR); setFingers(m.fingers, 0, 0, 0);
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
    this.kickZ = this.kickRot = this.kickVelZ = this.kickVelRot = 0;
    this.kickRoll = this.kickVelRoll = this.lagX = this.lagY = 0;
    this.breath = 1;
    this.scoped = false;
    this.beginRaise(this.slots[0]);
  }

  refill() {
    for (const s of this.slots) { s.mag = s.def.mag; s.reserve = s.def.reserve; s.reloadTimer = 0; s.boltTimer = 0; s.phase = ''; }
    this.current = 0;
    for (let i = 0; i < this.slots.length; i++) { this.slots[i].model.group.visible = i === 0; this.slots[i].model.flash.visible = false; }
    this.adsProgress = 0; this.adsEase = 0; this.swapTimer = 0; this.swapTarget = -1;
    this.kickZ = this.kickRot = this.kickRoll = this.kickVelZ = this.kickVelRot = this.kickVelRoll = this.lagX = this.lagY = 0;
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

  startReload() {
    const s = this.slot;
    const d = s.def;
    if (s.reloadTimer > 0 || s.mag >= d.mag || s.reserve <= 0 || this.swapping) return;
    s.reloadEmpty = s.mag === 0;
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
    if (player.crouching) s *= 0.8;
    s += this.bloom;
    const ads = d.adsSpread + this.bloom * 0.12 + (speed > 0.5 ? d.adsSpread * 0.5 : 0);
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
    return !player.sprinting && this.readyTimer <= 0 && s.cooldown <= 0 && s.reloadTimer <= 0 &&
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
      if (s.reserve > 0 && s.mag < d.mag) { s.mag++; s.reserve--; audio.shellIn(); }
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
      if (input.swapPressed) this.startSwap(this.swapTarget >= 0 ? 1 - this.swapTarget : 1 - this.current);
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
    const wantAds = input.ads && player.alive && !player.sprinting && (cur.reloadTimer <= 0 || cd.reloadType === 'single') && this.swapTimer <= 0;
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
      const amp = THREE.MathUtils.degToRad(base) * (player.crouching ? 0.6 : 1);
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
    if (cur.mag === 0 && cur.reserve > 0 && cur.reloadTimer <= 0 && !input.fire && cur.cooldown <= 0 && cur.boltTimer <= 0 && this.swapTimer <= 0 && player.alive) {
      this.startReload();
    }

    this.animate(dt, input, player);
    this.updateBrass(dt);
  }

  // Traces one ray; returns { kind: 'bot' | 'world' | 'none', ... } and fills _end.
  traceRay(origin, dir, range) {
    const game = this.game;
    const wHit = game.physics.raycast(origin, dir, range);
    const wDist = wHit ? wHit.t : range;
    const bHit = game.ai.raycastBots(origin, dir, wDist);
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
    if (!sparks) return;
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
    s.cooldown = 60 / d.rpm;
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
    const tracerColor = tc || (s.suppressed ? 0xbfd6ff : 0xffd88a);
    const showTracer = !d.noTracer && (d.tracerAll || this.shotIndex % d.tracerEvery === 0 || d.tracerEvery === 1);

    if (d.pellets > 1) {
      // shotgun: accumulate pellet damage per target, then apply once
      const hits = this._pelletHits;
      hits.clear();
      const cone = THREE.MathUtils.degToRad(d.pelletSpread * (1 - this.adsEase * 0.3));
      let impacts = 0;
      for (let i = 0; i < d.pellets; i++) {
        const pr = Math.tan(cone) * Math.sqrt(Math.random());
        const pt = Math.random() * Math.PI * 2;
        this._pdir.copy(this._dir).addScaledVector(this._right, Math.cos(pt) * pr).addScaledVector(this._up, Math.sin(pt) * pr).normalize();
        const res = this.traceRay(this._origin, this._pdir, d.maxRange);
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
        }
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
      }
      if (showTracer) game.effects.tracer(this._muzzleWorld, this._end, tracerColor, 480, d.bolt ? 9 : 5);
    }

    // muzzle flash
    const flash = s.model.flash;
    flash.visible = true;
    flash.rotation.z = Math.random() * Math.PI;
    const fs = 0.8 + Math.random() * 0.5;
    flash.scale.set(fs, fs, fs);
    this.flashTimer = 0.045;
    const dim = s.suppressed || d.hideFlash;
    this.muzzleLight.intensity = dim ? 0.6 : 3;
    this.muzzleLight.position.set(0.1, -0.1, -0.6);
    if (!dim) game.effects.flashAt(this._muzzleWorld, 5, 0.05);
    // muzzle smoke wisp and a few burning grains
    {
      const mw = this._muzzleWorld, fx = this._fwd.x, fy = this._fwd.y, fz = this._fwd.z;
      const sm = game.effects.smoke, sp = game.effects.sparks;
      const puffs = dim ? 1 : 3;
      for (let i = 0; i < puffs; i++) {
        const spread = dim ? 0.15 : 0.55;
        sm.emit(mw.x + fx * 0.12, mw.y + fy * 0.12, mw.z + fz * 0.12,
          fx * (0.7 + Math.random() * 0.8) + (Math.random() - 0.5) * spread,
          fy * 0.7 + 0.16 + Math.random() * 0.22,
          fz * (0.7 + Math.random() * 0.8) + (Math.random() - 0.5) * spread,
          0.4 + Math.random() * 0.36, 0.075 + Math.random() * 0.06,
          0.74, 0.74, 0.77, dim ? 0.14 : 0.24, -0.25, 2.4, 3.6);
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
    let recoilMul = (1 - ads + ads * d.recoilAds) * (player.crouching ? 0.85 : 1);
    if (d.bipod && player.crouching) recoilMul *= 0.6;
    const first = this.shotIndex <= 3 ? 1.25 : 1;
    const v = d.recoilV * first * (0.85 + Math.random() * 0.3) * recoilMul;
    const h = (Math.sin(this.shotIndex * 0.75 + 1.3) * 0.7 + (Math.random() - 0.5) * 0.8) * d.recoilH * recoilMul;
    player.applyRecoil(THREE.MathUtils.degToRad(v), THREE.MathUtils.degToRad(h));
    this.kickVelZ += 0.9 * d.kick;
    this.kickVelRot += 3.2 * d.kick * (0.5 + 0.5 * (1 - ads));
    this.kickVelRoll += (Math.random() - 0.5) * 5 * d.kick * (0.35 + 0.65 * (1 - ads));

    if (!d.bolt && !d.pump && !s.model.crane && !s.model.barrels) this.ejectBrass(s);
    game.audio.gunshot(d.sound, s.suppressed || d.quiet);
    game.onPlayerFired(s.suppressed || d.quiet);
  }

  applyBotHit(bot, dmg, headshot, point, dist, d) {
    const game = this.game;
    const killed = bot.takeDamage(dmg, headshot, d, this._origin);
    game.stats.hits++;
    game.hud.hit(killed, headshot);
    game.hud.damageNumber(point, dmg, headshot, killed);
    if (game.settings.hitSounds !== false) { if (headshot) game.audio.headshot(); else game.audio.hitmarker(); }
    if (killed) {
      game.audio.killConfirm();
      game.onBotKilled(bot, { headshot, weapon: d.name, distance: dist });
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

  animate(dt, input, player) {
    const s = this.slot;
    const m = s.model;
    const g = m.group;
    const d = s.def;

    // while reloading on the move the gun comes up into a working position instead of hanging low
    const rl = s.reloadTimer > 0 ? 0.18 : 1;
    this.sprintBlend = damp(this.sprintBlend, player.sprinting && !player.tacSprint ? rl : 0, 9, dt);
    this.tacBlend = damp(this.tacBlend, player.tacSprint ? rl : 0, 9, dt);
    this.slideBlend = damp(this.slideBlend, player.sliding ? 1 : 0, 10, dt);

    this.kickVelZ += (-this.kickZ * 220 - this.kickVelZ * 22) * dt;
    this.kickZ += this.kickVelZ * dt;
    this.kickVelRot += (-this.kickRot * 260 - this.kickVelRot * 20) * dt;
    this.kickRot += this.kickVelRot * dt;
    this.kickVelRoll += (-this.kickRoll * 240 - this.kickVelRoll * 18) * dt;
    this.kickRoll += this.kickVelRoll * dt;

    const sens = 0.00035;
    this.swayX = damp(this.swayX, -input.lookDX * sens * 6, 8, dt);
    this.swayY = damp(this.swayY, input.lookDY * sens * 6, 8, dt);
    this.swayX = Math.max(-0.05, Math.min(0.05, this.swayX));
    this.swayY = Math.max(-0.05, Math.min(0.05, this.swayY));
    // the gun trails a quick turn for a moment before it catches up
    this.lagX = damp(this.lagX, -input.lookDX * 0.00002, 6, dt);
    this.lagY = damp(this.lagY, input.lookDY * 0.00002, 6, dt);

    const ads = this.adsEase;
    const hipAmt = 1 - ads;
    const st = this.game.settings;
    const ws = st.weaponSway ?? 1;
    const pos = this._tmp.set((m.hip.x + (st.viewX || 0)) * hipAmt, (m.hip.y + (st.viewY || 0)) * hipAmt + (-m.sightY) * ads, (m.hip.z + (st.viewZ || 0)) * hipAmt + m.adsZ * ads);
    let rx = 0, ry = 0, rz = 0;

    const speed = Math.hypot(player.vel.x, player.vel.z);
    const moveK = player.grounded && !player.sliding ? Math.min(1, speed / 6) : 0;
    const bobAmt = (0.012 + this.sprintBlend * 0.012) * moveK * (1 - ads * 0.96) * ws;
    const ph = player.bobPhase;
    pos.x += Math.sin(ph) * bobAmt;
    pos.y += -Math.abs(Math.cos(ph)) * bobAmt * 0.9;
    rz += Math.sin(ph) * bobAmt * 1.5;
    rx += Math.cos(ph * 2) * bobAmt * 0.5;
    const t = this.game.time;
    // slow breathing drift
    pos.y += Math.sin(t * 1.6) * 0.002 * hipAmt;
    pos.x += Math.sin(t * 0.8) * 0.0014 * hipAmt;
    rx += Math.sin(t * 1.6 + 0.7) * 0.003 * hipAmt;

    // while aiming the sight must stay on the crosshair, so sway fades out almost completely
    const swayFade = 1 - ads * 0.96;
    pos.x += this.swayX * swayFade * ws;
    pos.y += this.swayY * swayFade * ws;
    ry += this.swayX * 2.2 * (1 - ads * 0.95) * ws + this.lagX * 2.2;
    rx += this.swayY * 1.6 * (1 - ads * 0.95) * ws + this.lagY * 2.2;
    rz += -this.lagX * 1.6;
    pos.x += -this.lagX * 0.7;
    pos.y += this.lagY * 0.7;

    // sprint carries: gun drops across the body and pumps with each stride
    const sb = this.sprintBlend;
    pos.x += 0.10 * sb; pos.y += -0.12 * sb; pos.z += 0.05 * sb;
    ry += 0.62 * sb; rx += -0.3 * sb; rz += 0.42 * sb;
    pos.y += Math.sin(ph) * 0.016 * sb;
    pos.x += Math.cos(ph * 0.5) * 0.012 * sb;
    rz += Math.sin(ph) * 0.06 * sb;
    const tb = this.tacBlend;
    pos.x += 0.04 * tb; pos.y += -0.085 * tb; pos.z += 0.08 * tb;
    rx += 1.02 * tb; rz += -0.42 * tb; ry += 0.3 * tb;
    pos.y += Math.sin(ph) * 0.014 * tb;
    rz += Math.sin(ph) * 0.05 * tb;
    const slb = this.slideBlend;
    rz += 0.45 * slb * (1 - ads * 0.95);
    pos.y += -0.015 * slb;
    pos.x += -0.02 * slb;

    // jumping and landing
    const vy = Math.max(-1, Math.min(1, player.vel.y / 8));
    pos.y += -vy * 0.028 * (1 - ads * 0.95);
    rx += vy * 0.07 * (1 - ads * 0.9);
    pos.y -= player.landDip * 0.45;
    rx -= player.landDip * 0.9;

    // firing recoil: pushes the gun back, tips the muzzle up and rolls it slightly
    pos.z += this.kickZ * 0.055;
    rx += this.kickRot * 0.06;
    pos.y += this.kickRot * 0.003;
    rz += this.kickRoll * 0.055;
    ry += this.kickRoll * 0.028;
    pos.x += this.kickRoll * 0.004;

    // the gun cants a little while the sight comes up, then squares away
    const settle = ads * (1 - ads) * 4;
    rz += -0.07 * settle;
    pos.y += -0.008 * settle;
    pos.x += 0.01 * settle;

    // working parts, hands and the gun's own movement while it is being worked
    const pose = s.pose, gp = pose.gun;
    let left = 0, right = 0, pumpPull = 0;
    s.shotAge += dt;
    if (s.reloadTimer > 0) {
      let weight = 1;
      if (d.reloadType === 'single') {
        const inT = s.phase === 'start' ? 1 - s.phaseT / d.reloadStart : 1;
        const outT = s.phase === 'end' ? s.phaseT / d.reloadEnd : 1;
        shellPose(m, smooth(0, 1, Math.min(inT, outT)), s.phase === 'load' ? 1 - s.phaseT / d.reloadPer : -1, pose);
        // hand travels to and from the fore-end while the gun turns over
        const w = smooth(0.1, 1, Math.min(inT, outT));
        if (s.phase !== 'load' && m.reload !== 'break') { pose.left.open = w * 0.6; pose.left.pos.y -= w * 0.16; pose.left.pos.x -= w * 0.05; pose.left.pos.z += w * 0.1; }
        weight = 1 - ads * 0.6;
      } else reloadPose(m, 1 - s.reloadTimer / s.reloadTotal, s.reloadEmpty, pose);
      pos.x += gp[0] * weight; pos.y += gp[1] * weight; pos.z += gp[2] * weight;
      rx += gp[3] * weight; ry += gp[4] * weight; rz += gp[5] * weight;
      left = pose.left.open; right = pose.right.on ? pose.right.open : 0;
      s.posed = true;
    } else {
      if (s.posed) { s.posed = false; this.resetMagVisual(s); }
      pose.left.on = pose.right.on = false;
      if (s.boltTimer > 0) {
        const b = 1 - s.boltTimer / d.boltTime;
        if (m.bolt) {
          boltCycle(m, b, [0.18, 0.44, 0.52, 0.82]);
          boltHandPose(m, b, pose); right = pose.right.open;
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
        if (!pose.left.on && late > 0 && m.handL) {
          pose.left.on = true; pose.left.rot.identity();
          pose.left.pos.set(m.leftGrip[0] - late * 0.09, m.leftGrip[1] - late * 0.2, m.leftGrip[2] + late * 0.12);
          left = Math.min(1, late * 1.6);
        }
      }
    }

    setHand(m.handL, m.leftGrip, pose.left);
    setHand(m.handR, m.rightGrip, pose.right);
    if (pumpPull && m.handL) m.handL.position.z += pumpPull * 0.085;
    setFingers(m.fingers, left, right, s.pull);

    if (!player.alive) pos.y -= 0.5;

    g.position.copy(pos);
    g.rotation.set(rx, ry, rz);
    g.scale.setScalar((this.game.settings.viewScale || 0.85) * (1 - ads) + ads);
    g.visible = !this.scoped;
    if (m.laser) m.laser.visible = ads < 0.6 && !player.sprinting;
    // the stock sits under the cheek when aiming; keep it out of the sight picture
    if (m.stock) m.stock.visible = ads < 0.55;

    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0) { m.flash.visible = false; this.muzzleLight.intensity = 0; }
    }
    g.updateMatrixWorld(true);
  }

  getAmmoInfo() {
    const s = this.slot;
    return { name: s.def.name, mag: s.mag, magSize: s.def.mag, reserve: s.reserve, mode: s.def.mode };
  }
}

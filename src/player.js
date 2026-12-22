// First-person controller: walk / sprint / tactical sprint / slide /
// crouch / jump, camera bob, ADS FOV, recoil, flinch, health regen.
import * as THREE from 'three';
import { SoldierRig } from './soldier.js';

const STAND_EYE = 1.62, CROUCH_EYE = 1.05, SLIDE_EYE = 0.82;
const STAND_H = 1.8, CROUCH_H = 1.2;
const RADIUS = 0.35, STEP = 0.45;
const damp = (cur, target, lambda, dt) => cur + (target - cur) * (1 - Math.exp(-lambda * dt));

export class Player {
  constructor(game, camera) {
    this.game = game;
    this.camera = camera;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.yaw = 0; this.pitch = 0;
    this.radius = RADIUS;
    this.isPlayer = true;
    this.team = 'blue';
    this.reset({ x: 0, z: 30, yaw: 0 });
    this._wish = new THREE.Vector3();
    this._fwd = new THREE.Vector3();
    this._right = new THREE.Vector3();
    this._slideDir = new THREE.Vector3();
  }

  // Your own body: legs and vest when you look down, and a full soldier's shadow on the ground.
  buildBody() {
    if (this.body) return;
    const q = this.game.quality;
    this.body = new SoldierRig('blue', 'm4', { shadows: q.shadows, low: q.mobile, first: true });
    this.body.group.scale.setScalar(0.95);
    this.game.scene.add(this.body.group);
  }

  updateBody(dt) {
    const b = this.body, w = this.game.weapons;
    if (!b) return;
    b.group.visible = this.alive;
    if (!this.alive) return;
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), v = this.vel;
    b.update(dt, {
      fwd: -v.x * s - v.z * c, side: v.x * c - v.z * s, crouch: this.crouching, slide: this.sliding, grounded: this.grounded,
      aiming: !this.sprinting, pitch: Math.max(-0.35, Math.min(0.5, this.pitch)), reload: -1
    });
    // the body stands a little behind the eyes, as a neck and shoulders would put it
    const back = 0.25 + b.run * 0.08 + b.crouch * 0.10 + b.slide * 0.12 + Math.max(0, -this.pitch) * 0.05, side = this.leanOffset * 0.5;
    b.group.position.set(this.pos.x + s * back + c * side, this.pos.y, this.pos.z + c * back - s * side);
    b.group.rotation.set(0, this.yaw, 0);
  }

  reset(spawn) {
    this.pos.set(spawn.x, 0, spawn.z);
    this.vel.set(0, 0, 0);
    this.yaw = spawn.yaw || 0;
    this.pitch = 0;
    this.health = 100;
    this.alive = true;
    this.grounded = true;
    this.crouching = false;
    this.sliding = false;
    this.slideTimer = 0;
    this.slideCooldown = 0;
    this.sprinting = false;
    this.tacSprint = false;
    this.tacMeter = 1;
    this.tacRecharge = 0;
    this.eyeHeight = STAND_EYE;
    this.lastDamageTime = -100;
    this.recoilPitch = 0; this.recoilYaw = 0;
    this.flinchPitch = 0; this.flinchYaw = 0;
    this.swayPitch = 0; this.swayYaw = 0;
    this.workPitch = 0; this.workRoll = 0;
    this.shake = 0;
    this.bobPhase = 0;
    this.bobAmount = 0;
    this.landDip = 0;
    this.roll = 0;
    this.lean = 0;
    this.leanOffset = 0;
    this._leanDir = new THREE.Vector3();
    this._leanFrom = new THREE.Vector3();
    this.fov = this.game.settings.fov;
    this.deathTime = 0;
    this.lastStepPhase = 0;
    this.spawnProtect = 1.5;
  }

  get height() { return this.crouching || this.sliding ? CROUCH_H : STAND_H; }

  eyePosition(out) {
    return out.set(this.pos.x + this._right.x * this.leanOffset, this.pos.y + this.eyeHeight, this.pos.z + this._right.z * this.leanOffset);
  }

  chestPosition(out) {
    return out.set(this.pos.x, this.pos.y + this.eyeHeight * 0.75, this.pos.z);
  }

  applyRecoil(pitchRad, yawRad) {
    // 70% recovers automatically once firing stops, 30% stays as aim drift
    this.recoilPitch += pitchRad * 0.7;
    this.recoilYaw += yawRad * 0.7;
    this.pitch += pitchRad * 0.3;
    this.yaw -= yawRad * 0.3;
  }

  addShake(amount) { this.shake = Math.min(1.5, this.shake + amount); }

  takeDamage(amount, fromPos, attackerName) {
    if (!this.alive || this.spawnProtect > 0) return false;
    this.health -= amount * (this.game.perkOn('plate') ? 0.88 : 1) * (this.game.perkOn('flak') ? (this.health < 40 ? 0.8 : 0.93) : 1);
    this.lastDamageTime = this.game.time;
    this.flinchPitch += (Math.random() * 0.6 + 0.4) * 0.02 * Math.min(2, amount / 20);
    this.flinchYaw += (Math.random() - 0.5) * 0.03 * Math.min(2, amount / 20);
    this.game.hud.damageFrom(fromPos, amount);
    this.game.audio.hurt();
    if (this.health <= 0) {
      this.health = 0;
      this.alive = false;
      this.deathTime = this.game.time;
      this.sprinting = false; this.sliding = false; this.tacSprint = false;
      this.game.onPlayerKilled(attackerName);
      return true;
    }
    return false;
  }

  update(dt, input) {
    const game = this.game;
    const settings = game.settings;
    const weapons = game.weapons;
    const physics = game.physics;
    if (this.spawnProtect > 0) this.spawnProtect -= dt;

    if (!this.alive) {
      if (this.body) this.body.group.visible = false;
      this.updateDeathCamera(dt);
      return;
    }

    // ----- look -----
    const fovRatio = this.fov / settings.fov;
    const adsK = weapons.adsEase > 0.5 ? (settings.adsSens * fovRatio + (1 - weapons.adsEase) * 0.2) : 1;
    let lookScale;
    if (input.touchMode) lookScale = 0.0042 * settings.touchSens * adsK;
    else lookScale = 0.0022 * (settings.sens / 5) * adsK;
    this.yaw -= input.lookDX * lookScale;
    this.pitch -= input.lookDY * lookScale * (settings.invertY ? -1 : 1);
    this.pitch = Math.max(-1.5, Math.min(1.5, this.pitch));

    // ----- timers -----
    if (this.slideCooldown > 0) this.slideCooldown -= dt;

    // ----- sprint logic -----
    const forward = input.moveY > 0.35;
    const wantsFireOrAds = input.fire || input.ads && !input.touchMode || weapons.adsProgress > 0.3;
    if (input.sprintPressed && forward && !this.sliding && !wantsFireOrAds) {
      this.sprinting = true;
      this.crouching = false;
      if ((input.tacRequest || settings.autoTac) && this.tacMeter > 0.15) this.tacSprint = true;
    } else if (input.tacRequest && this.sprinting && this.tacMeter > 0.15) {
      this.tacSprint = true;
    }
    if (input.sprintHeld && forward && !this.sprinting && !this.sliding && !wantsFireOrAds && this.grounded && !settings.toggleSprint) {
      this.sprinting = true;
      this.crouching = false;
      if (settings.autoTac && this.tacMeter > 0.15) this.tacSprint = true;
    }
    if (this.sprinting) {
      const fireCancel = input.fire || (input.ads && !input.touchMode) || input.firePressed;
      if (!forward || fireCancel || (!input.sprintHeld && !input.touchMode && !settings.toggleSprint) || (input.touchMode && !input.sprintHeld)) {
        this.sprinting = false;
        this.tacSprint = false;
      }
    }
    if (this.sprinting && input.touchMode && game.controls.touchAds && !input.fire) game.controls.touchAds = false;
    if (this.tacSprint) {
      if (!game.perkOn('marathon')) this.tacMeter -= dt / 3.2;
      this.tacRecharge = 1.2;
      if (this.tacMeter <= 0) { this.tacMeter = 0; this.tacSprint = false; }
    } else {
      if (this.tacRecharge > 0) this.tacRecharge -= dt;
      else this.tacMeter = Math.min(1, this.tacMeter + dt / 4);
    }

    // ----- crouch / slide / jump -----
    if (input.crouchPressed) {
      if (this.sliding) {
        this.sliding = false;
        this.crouching = false;
      } else if (this.sprinting && this.grounded && this.slideCooldown <= 0) {
        this.startSlide();
      } else {
        this.crouching = !this.crouching;
        if (this.crouching) { this.sprinting = false; this.tacSprint = false; }
      }
    }
    if (input.jumpPressed && this.grounded) {
      if (this.crouching && !this.sliding) {
        this.crouching = false;
      } else {
        // slide-cancel jump keeps part of the momentum
        if (this.sliding) {
          this.sliding = false;
          this.crouching = false;
          this.vel.x *= 0.85; this.vel.z *= 0.85;
        }
        this.vel.y = 5.6;
        this.grounded = false;
      }
    }

    // ----- movement -----
    this._fwd.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    this._right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const mobility = weapons.def.mobility;
    let speed;
    if (this.tacSprint) speed = 8.3;
    else if (this.sprinting) speed = 6.9;
    else if (this.crouching) speed = 2.3;
    else speed = 4.6;
    speed *= mobility * (game.perkOn('lightweight') ? 1.08 : 1) * (this.rushT > 0 ? 1.15 : 1);
    if (this.rushT > 0) this.rushT -= dt;
    speed *= 1 - weapons.adsEase * (weapons.def.scope ? 0.6 : 0.45);
    if (game.weapons.reloading && !this.sprinting) speed *= 0.92;

    if (this.sliding) {
      this.slideTimer += dt;
      const sp = Math.hypot(this.vel.x, this.vel.z);
      const decel = this.slideTimer < 0.25 ? 2.5 : 10;
      const ns = Math.max(0, sp - decel * dt);
      this.vel.x = this._slideDir.x * ns;
      this.vel.z = this._slideDir.z * ns;
      // slight steering
      this._slideDir.addScaledVector(this._right, input.moveX * dt * 0.6).normalize();
      if (ns < 3.2 || this.slideTimer > 1.1 || !this.grounded && this.slideTimer > 0.3) {
        this.sliding = false;
        this.crouching = true;
        this.slideCooldown = 0.35;
      }
    } else {
      this._wish.set(0, 0, 0)
        .addScaledVector(this._fwd, input.moveY)
        .addScaledVector(this._right, input.moveX * (this.sprinting ? 0.6 : 1));
      if (this._wish.lengthSq() > 1) this._wish.normalize();
      this._wish.multiplyScalar(speed);
      const accel = this.grounded ? 55 : 10;
      const dvx = this._wish.x - this.vel.x, dvz = this._wish.z - this.vel.z;
      const dl = Math.hypot(dvx, dvz);
      const maxDv = accel * dt;
      if (dl > maxDv) {
        this.vel.x += (dvx / dl) * maxDv;
        this.vel.z += (dvz / dl) * maxDv;
      } else {
        this.vel.x = this._wish.x;
        this.vel.z = this._wish.z;
      }
    }

    const wasGrounded = this.grounded;
    const res = physics.moveCharacter(this.pos, this.vel, dt, RADIUS, this.height, STEP, wasGrounded);
    this.grounded = res.grounded;
    if (res.landed && res.impactSpeed > 4) {
      this.landDip = Math.min(0.12, res.impactSpeed * 0.012);
      game.audio.land();
      if (res.impactSpeed > 13) this.takeDamage((res.impactSpeed - 13) * 8, this.pos, 'Gravity');
    }
    if (!this.alive) return;
    game.ai.pushOutOfBots(this.pos, RADIUS);
    const b = game.map.bounds;
    this.pos.x = Math.max(b.minX + RADIUS, Math.min(b.maxX - RADIUS, this.pos.x));
    this.pos.z = Math.max(b.minZ + RADIUS, Math.min(b.maxZ - RADIUS, this.pos.z));

    // ----- health regen -----
    const qf = game.perkOn('quickfix');
    if (game.time - this.lastDamageTime > (qf ? 1.8 : 4.0) && this.health < 100) {
      this.health = Math.min(100, this.health + (qf ? 70 : 45) * dt);
    }

    // ----- footsteps / bob -----
    const hs = Math.hypot(this.vel.x, this.vel.z);
    if (this.grounded && !this.sliding && hs > 0.5) {
      this.bobPhase += dt * hs * 1.45;
      const step = Math.floor(this.bobPhase / Math.PI);
      if (step !== this.lastStepPhase) {
        this.lastStepPhase = step;
        if (!this.crouching) {
          const quiet = game.perkOn('silence');
          game.audio.footstep(null, (this.sprinting ? 1.2 : 0.8) * (quiet ? 0.2 : 1));
          if (this.sprinting && !quiet) game.notifyNoise(this.pos, this.tacSprint ? 16 : 12);
        }
      }
    }
    const bobTarget = this.grounded && !this.sliding ? Math.min(1, hs / 6) : 0;
    this.bobAmount = damp(this.bobAmount, bobTarget, 8, dt);
    this.landDip = damp(this.landDip, 0, 8, dt);

    this.updateCamera(dt, input);
    this.updateBody(dt);
  }

  startSlide() {
    this.sliding = true;
    this.sprinting = false;
    this.tacSprint = false;
    this.crouching = false;
    this.slideTimer = 0;
    const sp = Math.max(Math.hypot(this.vel.x, this.vel.z), 6.5);
    const boost = Math.min(11.5, sp + 3.2);
    this._slideDir.set(this.vel.x, 0, this.vel.z);
    if (this._slideDir.lengthSq() < 0.01) this._slideDir.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    this._slideDir.normalize();
    this.vel.x = this._slideDir.x * boost;
    this.vel.z = this._slideDir.z * boost;
    this.game.audio.slide();
  }

  updateCamera(dt, input) {
    const weapons = this.game.weapons;
    const settings = this.game.settings;
    const firing = this.game.time - weapons.lastShotTime < 0.12;
    if (!firing) {
      const k = 1 - Math.exp(-7 * dt);
      this.recoilPitch -= this.recoilPitch * k;
      this.recoilYaw -= this.recoilYaw * k;
    }
    this.flinchPitch = damp(this.flinchPitch, 0, 9, dt);
    this.flinchYaw = damp(this.flinchYaw, 0, 9, dt);
    this.shake = damp(this.shake, 0, 4, dt);

    const eyeTarget = this.sliding ? SLIDE_EYE : this.crouching ? CROUCH_EYE : STAND_EYE;
    this.eyeHeight = damp(this.eyeHeight, eyeTarget, 12, dt);

    const ads = weapons.adsEase;
    const bobA = this.bobAmount * (this.sprinting ? 0.05 : 0.03) * (1 - ads * 0.8) * (settings.headBob ?? 1);
    const bobY = Math.abs(Math.sin(this.bobPhase)) * bobA - bobA * 0.5;
    const bobX = Math.cos(this.bobPhase) * bobA * 0.5;

    const rollTarget = this.sliding ? 0.08 : this.tacSprint ? -0.015 * input.moveX : -0.01 * input.moveX;
    this.roll = damp(this.roll, rollTarget, 8, dt);

    // lean: shift the head sideways (stopped by walls) and tilt the view
    let leanWant = this.sprinting || this.sliding || !this.alive ? 0 : (input.lean || 0);
    this.lean = damp(this.lean, leanWant, 11, dt);
    let room = 0.42;
    if (Math.abs(this.lean) > 0.02) {
      const dirX = this._right.x * Math.sign(this.lean), dirZ = this._right.z * Math.sign(this.lean);
      this._leanDir.set(dirX, 0, dirZ);
      this._leanFrom.set(this.pos.x, this.pos.y + this.eyeHeight, this.pos.z);
      const hit = this.game.physics.raycast(this._leanFrom, this._leanDir, 0.7);
      if (hit) room = Math.max(0, Math.min(room, hit.t - 0.22));
    }
    this.leanOffset = this.lean * room;
    const shake = this.shake * (settings.screenShake ?? 1);
    const sx = (Math.random() - 0.5) * shake * 0.04;
    const sy = (Math.random() - 0.5) * shake * 0.04;

    const cam = this.camera;
    cam.position.set(
      this.pos.x + this._right.x * (bobX + this.leanOffset),
      this.pos.y + this.eyeHeight + bobY - this.landDip - Math.abs(this.lean) * 0.04,
      this.pos.z + this._right.z * (bobX + this.leanOffset)
    );
    cam.rotation.order = 'YXZ';
    cam.rotation.set(
      this.pitch + this.recoilPitch + this.flinchPitch + this.swayPitch + this.workPitch * (settings.headBob ?? 1) + sy,
      this.yaw - this.recoilYaw + this.flinchYaw + this.swayYaw + sx,
      this.roll - this.lean * 0.2 + this.workRoll * (settings.headBob ?? 1)
    );

    // FOV
    const base = settings.fov;
    let target = base;
    const fk = settings.fovKick ?? 1;
    if (this.tacSprint) target = base + 9 * fk;
    else if (this.sprinting) target = base + 4 * fk;
    else if (this.sliding) target = base + 6 * fk;
    target += (base * weapons.def.adsFov - target) * ads;
    this.fov = damp(this.fov, target, 14, dt);
    if (Math.abs(cam.fov - this.fov) > 0.01) {
      cam.fov = this.fov;
      cam.updateProjectionMatrix();
    }
    cam.updateMatrixWorld();
  }

  updateDeathCamera(dt) {
    const cam = this.camera;
    const t = Math.min(1, (this.game.time - this.deathTime) / 0.8);
    const e = t * t * (3 - 2 * t);
    cam.position.set(this.pos.x, this.pos.y + this.eyeHeight * (1 - e) + 0.25 * e, this.pos.z);
    cam.rotation.order = 'YXZ';
    cam.rotation.set(this.pitch * (1 - e) - 0.3 * e, this.yaw, 0.9 * e);
    cam.updateMatrixWorld();
  }
}

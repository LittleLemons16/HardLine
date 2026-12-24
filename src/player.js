// First-person controller: walk / sprint / tactical sprint / slide /
// crouch / prone / jump / climb, camera bob, ADS FOV, recoil, flinch, health regen.
import * as THREE from 'three';
import { SoldierRig } from './soldier.js';

const STAND_EYE = 1.62, CROUCH_EYE = 1.05, SLIDE_EYE = 0.82, PRONE_EYE = 0.42, CLIMB_EYE = 0.72;
const STAND_H = 1.8, CROUCH_H = 1.2, PRONE_H = 0.62;
const CLIMB_MAX = 1.55, CLIMB_GAP = 1.0; // highest ledge you can pull yourself over, and the opening you fit through
const RADIUS = 0.35, STEP = 0.45, RIDE_EYE = 1.08;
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
    if (!this.alive || this.ride) { b.group.visible = false; return; }
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), v = this.vel;
    b.update(dt, {
      fwd: -v.x * s - v.z * c, side: v.x * c - v.z * s, crouch: this.crouching && !this.prone, prone: this.prone, climb: this.climb ? this.climb.t : 0, slide: this.sliding, grounded: this.grounded,
      aiming: !this.sprinting, pitch: Math.max(-0.35, Math.min(0.5, this.pitch)), reload: -1
    });
    // the body stands a little behind the eyes, as a neck and shoulders would put it
    const back = 0.25 + b.run * 0.08 + b.crouch * 0.10 + b.slide * 0.12 + Math.max(0, -this.pitch) * 0.05 + b.prone * 0.55, side = this.leanOffset * 0.5;
    b.body.visible = b.climb < 0.05; // only its shadow while climbing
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
    this.prone = false; this.down = false;
    this.climb = null; this.ledge = null; this.ledgeT = 0; this.ride = null;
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

  get height() { return this.prone ? PRONE_H : this.crouching || this.sliding ? CROUCH_H : STAND_H; }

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
    if (this.ride) amount = this.game.vehicles.shield(this, amount, this.game.ai.bots.find((b) => b.name === attackerName) || null); if (!this.alive) return true;
    const obj = this.game.modes.obj; if (this.down) return false; if (obj && obj.hurt) { amount = obj.hurt(amount, attackerName); if (amount <= 0) return false; } amount = this.game.wild.hurt(amount, attackerName); if (amount <= 0) return false;
    this.health -= amount * (this.game.perkOn('plate') ? 0.88 : 1) * (this.game.perkOn('flak') ? (this.health < 40 ? 0.8 : 0.93) : 1);
    this.lastDamageTime = this.game.time;
    this.flinchPitch += (Math.random() * 0.6 + 0.4) * 0.02 * Math.min(2, amount / 20);
    this.flinchYaw += (Math.random() - 0.5) * 0.03 * Math.min(2, amount / 20);
    this.game.hud.damageFrom(fromPos, amount); this.game.pad.rumble(170, Math.min(1, 0.25 + amount / 70), 0.4);
    this.game.audio.hurt();
    if (this.health <= 0 && obj && obj.onDown) return obj.onDown(attackerName) && false;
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

    if (this.frozen > 0) { this.frozen -= dt; input.moveX = input.moveY = 0; input.jumpPressed = false; }
    if (this.ride) { this.updateRide(dt, input); return; }
    if (this.climb) { this.updateClimb(dt, input); return; }
    // up to the knees in water there is no lying down, and no crouching once it reaches the waist
    const wet = physics.water(this.pos.x, this.pos.z, this.pos.y); if (wet > 0.3) { input.pronePressed = false; if (this.prone) this.standUp(); if (wet > 0.55) { input.crouchPressed = false; if (this.crouching && !this.prone) this.crouching = !this.fits(STAND_H); } }

    // ----- look -----
    const fovRatio = this.fov / settings.fov;
    const adsK = weapons.adsEase > 0.5 ? (settings.adsSens * fovRatio + (1 - weapons.adsEase) * 0.2) : 1;
    const padK = weapons.adsEase > 0.5 ? settings.padAds * fovRatio + (1 - weapons.adsEase) * 0.2 : 1;
    let lookScale;
    if (input.touchMode) lookScale = 0.0042 * settings.touchSens * adsK;
    else lookScale = 0.0022 * (settings.sens / 5) * adsK;
    this.yaw -= input.lookDX * lookScale + input.padYaw * padK;
    this.pitch -= input.lookDY * lookScale * (settings.invertY ? -1 : 1) + input.padPitch * padK;
    const lo = this.prone ? -0.42 : -1.5, hi = this.prone ? 0.85 : 1.5;
    if (this.pitch < lo || this.pitch > hi) this.pitch += (Math.max(lo, Math.min(hi, this.pitch)) - this.pitch) * (this.prone ? 1 - Math.exp(-14 * dt) : 1);

    // ----- timers -----
    if (this.slideCooldown > 0) this.slideCooldown -= dt;

    // ----- sprint logic -----
    const forward = input.moveY > 0.35;
    const wantsFireOrAds = input.fire || input.ads && !input.touchMode || weapons.adsProgress > 0.3;
    if (this.prone && (input.sprintPressed || input.sprintHeld && !input.touchMode) && forward && !wantsFireOrAds) this.standUp();
    if (input.sprintPressed && forward && !this.sliding && !wantsFireOrAds && !this.prone) {
      this.sprinting = true;
      this.crouching = false;
      if ((input.tacRequest || settings.autoTac) && this.tacMeter > 0.15) this.tacSprint = true;
    } else if (input.tacRequest && this.sprinting && this.tacMeter > 0.15) {
      this.tacSprint = true;
    }
    if (input.sprintHeld && forward && !this.sprinting && !this.sliding && !this.prone && !wantsFireOrAds && this.grounded && !settings.toggleSprint) {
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
    if (input.pronePressed && this.grounded) {
      if (this.prone) this.standUp(); else this.lieDown();
    } else if (input.crouchPressed) {
      if (this.prone) {
        if (this.fits(CROUCH_H)) { this.prone = false; this.crouching = true; game.audio.cloth(); }
      } else if (this.sliding) {
        this.sliding = false;
        this.crouching = false;
      } else if (this.sprinting && this.grounded && this.slideCooldown <= 0) {
        this.startSlide();
      } else {
        this.crouching = !this.crouching || !this.fits(STAND_H);
        if (this.crouching) { this.sprinting = false; this.tacSprint = false; }
      }
    }
    this.findLedge(dt);
    if (input.jumpPressed && this.ledge && !this.prone) { this.startClimb(this.ledge); return; }
    if (input.jumpPressed && this.grounded) {
      if (this.prone) this.standUp();
      else if (this.crouching && !this.sliding) {
        if (this.fits(STAND_H)) this.crouching = false;
      } else {
        // slide-cancel jump keeps part of the momentum
        if (this.sliding) {
          this.sliding = false;
          this.crouching = false;
          this.vel.x *= 0.85; this.vel.z *= 0.85;
        }
        this.vel.y = 5.6 * (1 - Math.min(0.3, wet * 0.3));
        this.grounded = false;
      }
    }

    // ----- movement -----
    this._fwd.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    this._right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const mobility = (game.modes.obj && game.modes.obj.mobility) || weapons.def.mobility;
    let speed;
    if (this.tacSprint) speed = 8.3;
    else if (this.sprinting) speed = 6.9;
    else if (this.prone) speed = 1.05;
    else if (this.crouching) speed = 2.3;
    else speed = 4.6;
    speed *= mobility * (game.perkOn('lightweight') ? 1.08 : 1) * (this.rushT > 0 ? 1.15 : 1) * game.wild.speed;
    if (this.rushT > 0) this.rushT -= dt;
    speed *= 1 - weapons.adsEase * (weapons.def.scope ? 0.6 : 0.45);
    if (game.weapons.reloading && !this.sprinting) speed *= 0.92;
    speed *= 1 - Math.min(0.6, wet * 0.58);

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
      const accel = this.prone ? 9 : this.grounded ? 55 : 10;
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
    game.ai.pushOutOfBots(this.pos, RADIUS); game.vehicles.pushOut(this.pos, RADIUS);
    const b = game.map.bounds;
    this.pos.x = Math.max(b.minX + RADIUS, Math.min(b.maxX - RADIUS, this.pos.x));
    this.pos.z = Math.max(b.minZ + RADIUS, Math.min(b.maxZ - RADIUS, this.pos.z));

    // ----- health regen -----
    const field = game.modes.obj, qf = game.perkOn('quickfix') || !!(field && field.heals && field.heals());
    if (game.time - this.lastDamageTime > (qf ? 1.8 : 4.0) && this.health < 100) {
      this.health = Math.min(100, this.health + (qf ? 70 : 45) * dt);
    }

    // ----- footsteps / bob -----
    const hs = Math.hypot(this.vel.x, this.vel.z);
    if (this.grounded && !this.sliding && hs > 0.5) {
      this.bobPhase += dt * hs * (this.prone ? 3.1 : 1.45);
      const step = Math.floor(this.bobPhase / Math.PI);
      if (step !== this.lastStepPhase) {
        this.lastStepPhase = step;
        if (wet > 0.06) { game.audio.splash(null, Math.min(1, 0.35 + wet * 0.6)); for (let i = 0; i < 5; i++) game.effects.smoke.emit(this.pos.x + (Math.random() - 0.5) * 0.5, physics.bed.level + 0.02, this.pos.z + (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 1.6 + this.vel.x * 0.3, 1 + Math.random(), (Math.random() - 0.5) * 1.6 + this.vel.z * 0.3, 0.4, 0.07, 0.93, 0.97, 1, 0.4, 8, 1, 0.8); }
        else if (this.prone) game.audio.cloth(0.5);
        else if (!this.crouching) {
          const quiet = game.perkOn('silence');
          game.audio.footstep(null, (this.sprinting ? 1.2 : 0.8) * (quiet ? 0.2 : 1));
          if (this.sprinting && !quiet) game.notifyNoise(this.pos, this.tacSprint ? 16 : 12);
        }
      }
    }
    const bobTarget = this.grounded && !this.sliding ? Math.min(1, hs / (this.prone ? 1.6 : 6)) : 0;
    this.bobAmount = damp(this.bobAmount, bobTarget, 8, dt);
    this.landDip = damp(this.landDip, 0, 8, dt);

    this.updateCamera(dt, input);
    this.updateBody(dt);
  }

  // In a vehicle: at the wheel you see it from behind and look around freely, in the other seats you see and shoot as on foot.
  updateRide(dt, input) {
    const g = this.game, s = g.settings, v = this.ride.v, w = g.weapons, wheel = this.ride.seat === 0, moved = Math.abs(input.lookDX) + Math.abs(input.lookDY) + Math.abs(input.padYaw) * 400 + Math.abs(input.padPitch) * 400, ads = wheel ? 0 : w.adsEase, k = (input.touchMode ? 0.0042 * s.touchSens : 0.0022 * (s.sens / 5)) * (ads > 0.5 ? s.adsSens : 1);
    const turned = v.yaw - this.rideYaw; this.rideYaw = v.yaw; if (Math.abs(turned) < 1) this.yaw += turned;
    this.yaw -= input.lookDX * k + input.padYaw * (ads > 0.5 ? s.padAds : 1); this.pitch = Math.max(wheel ? -0.85 : -1.3, Math.min(wheel ? 0.6 : 1.3, this.pitch - input.lookDY * k * (s.invertY ? -1 : 1) - input.padPitch * (ads > 0.5 ? s.padAds : 1)));
    this.sprinting = this.tacSprint = this.sliding = this.prone = this.crouching = false; this.ledge = null; this.grounded = true; this.lookT = moved > 0.5 || g.time - (v.cool > -0.6 ? g.time : -9) < 0.6 ? 0 : (this.lookT || 0) + dt; this.bobAmount = damp(this.bobAmount, 0, 10, dt); this.landDip = damp(this.landDip, 0, 8, dt);
    if (g.time - this.lastDamageTime > (g.perkOn('quickfix') ? 1.8 : 4) && this.health < 100) this.health = Math.min(100, this.health + 45 * dt);
    this._fwd.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); this._right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)); if (this.body) this.body.group.visible = false;
    if (!wheel) { input.sprintHeld = input.sprintPressed = false; this.updateCamera(dt, input); return; }
    // left alone, the view swings back behind the vehicle
    if (this.lookT > (input.touchMode || g.pad.on ? 1.1 : 2.6) && v.speed > 4) { const back = v.fwd() < -2 ? 0 : 1; this.yaw += Math.atan2(Math.sin(v.yaw - this.yaw), Math.cos(v.yaw - this.yaw)) * (1 - Math.exp(-2.4 * dt)) * back; this.pitch = damp(this.pitch, -0.14, 2, dt); }
    this.shake = damp(this.shake, 0, 4, dt); this.recoilPitch = damp(this.recoilPitch, 0, 7, dt); this.recoilYaw = damp(this.recoilYaw, 0, 7, dt); this.flinchPitch = damp(this.flinchPitch, 0, 9, dt); this.flinchYaw = damp(this.flinchYaw, 0, 9, dt); this.eyeHeight = damp(this.eyeHeight, RIDE_EYE, 12, dt);
    const cam = this.camera, [far, up] = v.K.cam, A = this._ca ||= new THREE.Vector3(), D = this._cd ||= new THREE.Vector3(), c = Math.cos(this.pitch), L = far + Math.min(1.6, v.speed * 0.07); A.set(v.pos.x, v.pos.y + up, v.pos.z); this.camY = damp(this.camY === undefined || Math.abs(this.camY - A.y) > 4 ? A.y : this.camY, A.y, 9, dt); A.y = this.camY;
    D.set(Math.sin(this.yaw) * c, -Math.sin(this.pitch) + 0.1, Math.cos(this.yaw) * c).normalize(); const hit = g.physics.raycast(A, D, L + 0.3), room = hit ? Math.max(1.4, hit.t - 0.3) : L; this.camR = !this.camR || room < this.camR ? room : damp(this.camR, room, 3, dt); cam.position.copy(A).addScaledVector(D, this.camR);
    const low = g.physics.groundHeight(cam.position.x, cam.position.z, 0.1, cam.position.y) + 0.35; if (cam.position.y < Math.max(low, g.physics.bed ? g.physics.bed.level + 0.3 : 0)) cam.position.y = Math.max(low, g.physics.bed ? g.physics.bed.level + 0.3 : 0);
    const q = this.shake * (s.screenShake ?? 1) * 0.035; cam.rotation.order = 'YXZ'; cam.rotation.set(this.pitch + this.flinchPitch + (Math.random() - 0.5) * q, this.yaw + this.flinchYaw + (Math.random() - 0.5) * q, -v.steer * Math.min(1, v.speed / 18) * 0.03);
    this.fov = damp(this.fov, s.fov + Math.min(12, v.speed * 0.55) * (s.fovKick ?? 1), 5, dt); if (Math.abs(cam.fov - this.fov) > 0.01) { cam.fov = this.fov; cam.updateProjectionMatrix(); } cam.updateMatrixWorld();
  }

  // Room above for a body of this height where you are.
  fits(h) { return !this.game.physics.footprintBlocked(this.pos.x, this.pos.z, RADIUS - 0.05, this.pos.y, h, STEP); }
  lieDown() {
    this.prone = true; this.crouching = true; this.sliding = false; this.sprinting = false; this.tacSprint = false;
    this.vel.x *= 0.4; this.vel.z *= 0.4; this.shake = Math.min(1.5, this.shake + 0.12);
    this.game.weapons.readyTimer = Math.max(this.game.weapons.readyTimer, 0.38);
    this.game.audio.land(); this.game.audio.cloth();
  }
  standUp() {
    if (!this.prone || this.down || !this.fits(CROUCH_H)) return;
    this.prone = false; this.crouching = !this.fits(STAND_H); this.game.audio.cloth();
  }

  // Looks for a window sill, low wall or crate straight ahead that can be climbed.
  findLedge(dt) {
    this.ledgeT -= dt; if (this.ledgeT > 0) return;
    this.ledgeT = 0.06; this.ledge = null; if (this.prone || this.sliding) return;
    const ph = this.game.physics, y = this.pos.y, dx = -Math.sin(this.yaw), dz = -Math.cos(this.yaw), b = this.game.map.bounds;
    // square up to the wall: climbs go along the nearest map axis unless you face it at a slant
    let top = 0, at = 0;
    for (let d = RADIUS + 0.05; d <= 0.95; d += 0.1) {
      const box = ph.boxAt(this.pos.x + dx * d, this.pos.z + dz * d, 0.06, y + STEP, y + 1.9); if (!box) continue;
      if (box.type === 'perimeter' || box.type === 'edge') return;
      top = box.max.y; at = d; break;
    }
    const h = top - y; if (!at || h > CLIMB_MAX || h < 0.62) return;
    const free = (d, feet, tall, r) => !ph.footprintBlocked(this.pos.x + dx * d, this.pos.z + dz * d, r, feet, tall, 0.04);
    if (!free(at, top, CLIMB_GAP, 0.24)) return;
    // over it and down the other side if it is thin enough, otherwise up on top of it
    for (let d = at + 0.45; d <= at + 1.45; d += 0.1) {
      const x = this.pos.x + dx * d, z = this.pos.z + dz * d; if (Math.abs(x) > b.maxX - RADIUS || Math.abs(z) > b.maxZ - RADIUS) return;
      const g = ph.groundHeight(x, z, RADIUS * 0.85, top - 0.35); if (!free(d, Math.max(g, top - 1.2), CROUCH_H, RADIUS)) continue;
      if (g > top - 0.35 + 0.01) continue;
      this.ledge = { kind: 'over', at, top, h, x, z, y: Math.max(g, top - 1.2), dx, dz }; return;
    }
    const d = at + 0.42; if (!free(d, top, CROUCH_H, RADIUS - 0.06)) return;
    const x = this.pos.x + dx * d, z = this.pos.z + dz * d; if (ph.groundHeight(x, z, 0.1, top + 0.1) < top - 0.1) return;
    this.ledge = { kind: 'up', at, top, h, x, z, y: top, dx, dz };
  }
  startClimb(l) {
    const w = this.game.weapons;
    this.climb = { ...l, fx: this.pos.x, fz: this.pos.z, fy: this.pos.y, mx: this.pos.x + l.dx * l.at, mz: this.pos.z + l.dz * l.at, t: 0, dur: (l.kind === 'over' ? 0.66 : 0.6) + Math.max(0, l.h - 0.9) * 0.34, stage: 0 };
    this.sprinting = false; this.tacSprint = false; this.sliding = false; this.crouching = false; this.ledge = null; this.vel.set(0, 0, 0);
    this.game.controls.touchAds = false; w.cancelReload(); this.game.audio.cloth();
  }
  updateClimb(dt, input) {
    const c = this.climb, game = this.game, s = game.settings, k = input.touchMode ? 0.0042 * s.touchSens : 0.0022 * (s.sens / 5);
    this.yaw -= (input.lookDX * k + input.padYaw) * 0.6; this.pitch = Math.max(-1.2, Math.min(1.2, this.pitch - (input.lookDY * k * (s.invertY ? -1 : 1) + input.padPitch) * 0.6));
    c.t = Math.min(1, c.t + dt / c.dur); const t = c.t, ease = (a, b) => { const q = Math.max(0, Math.min(1, (t - a) / (b - a))); return q * q * (3 - 2 * q); };
    // pull up, swing the legs across, drop down
    const up = ease(0, 0.52), across = ease(0.3, 0.98), down = ease(0.62, 1), px = this.pos.x, pz = this.pos.z;
    this.pos.x = c.fx + (c.x - c.fx) * across; this.pos.z = c.fz + (c.z - c.fz) * across;
    this.pos.y = c.fy + (c.top + 0.02 - c.fy) * up + (c.y - c.top - 0.02) * (c.kind === 'over' ? down * down : down);
    if (c.stage === 0 && t > 0.14) { c.stage = 1; game.audio.slap(); this.shake = Math.min(1.5, this.shake + 0.1); }
    if (c.stage === 1 && t > 0.55) { c.stage = 2; game.audio.cloth(); }
    this._fwd.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); this._right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    this.workPitch = -0.30 * Math.sin(Math.min(1, t * 1.25) * Math.PI); this.workRoll = 0.11 * Math.sin(t * Math.PI);
    this.vel.set((this.pos.x - px) / Math.max(dt, 1e-3), 0, (this.pos.z - pz) / Math.max(dt, 1e-3)); this.bobAmount = damp(this.bobAmount, 0, 12, dt); this.landDip = damp(this.landDip, 0, 8, dt);
    this.updateCamera(dt, input); this.updateBody(dt);
    if (t < 1) return;
    this.climb = null; this.crouching = !this.fits(STAND_H); this.workPitch = this.workRoll = 0; this.landDip = 0.06; this.grounded = false; this.vel.set(c.dx * 2.2, 0, c.dz * 2.2); game.audio.land();
    game.notifyNoise(this.pos, game.perkOn('silence') ? 4 : 11);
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

    const eyeTarget = this.ride ? RIDE_EYE : this.climb ? CLIMB_EYE + (STAND_EYE - CLIMB_EYE) * Math.max(0, 1 - this.climb.t * 3.2, this.climb.t * 4 - 3) : this.prone ? PRONE_EYE : this.sliding ? SLIDE_EYE : this.crouching ? CROUCH_EYE : STAND_EYE;
    this.eyeHeight = damp(this.eyeHeight, eyeTarget, this.prone ? 8 : 12, dt);

    const ads = weapons.adsEase;
    const bobA = this.bobAmount * (this.sprinting ? 0.05 : 0.03) * (1 - ads * 0.8) * (settings.headBob ?? 1);
    const bobY = Math.abs(Math.sin(this.bobPhase)) * bobA - bobA * 0.5;
    const bobX = Math.cos(this.bobPhase) * bobA * 0.5;

    const rollTarget = this.ride ? (this.ride.v.roll + this.ride.v.sway) * 0.6 : this.prone ? Math.sin(this.bobPhase) * 0.035 * this.bobAmount : this.sliding ? 0.08 : this.tacSprint ? -0.015 * input.moveX : -0.01 * input.moveX;
    this.roll = damp(this.roll, rollTarget, 8, dt);

    // lean: shift the head sideways (stopped by walls) and tilt the view
    let leanWant = this.sprinting || this.sliding || this.climb || !this.alive ? 0 : (input.lean || 0);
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
    const w = this.game.spectator.target;
    if (w) {
      // over a teammate's shoulder, pulled in when there is a wall behind
      const cam = this.camera, a = this._wa ||= new THREE.Vector3(), d = this._wd ||= new THREE.Vector3(), s = Math.sin(w.yaw), c = Math.cos(w.yaw);
      a.set(w.pos.x, w.pos.y + (w.prone ? 0.7 : 1.75), w.pos.z); d.set(s * 2.4 + c * 0.55, 0.35, c * 2.4 - s * 0.55); const L = d.length(); d.divideScalar(L);
      const hit = this.game.physics.raycast(a, d, L + 0.2), far = hit ? Math.max(0.2, hit.t - 0.2) : L; a.addScaledVector(d, far);
      if (cam.position.distanceTo(a) > 6) cam.position.copy(a); else cam.position.lerp(a, 1 - Math.exp(-9 * dt));
      cam.rotation.order = 'YXZ'; const turn = Math.atan2(Math.sin(w.yaw - cam.rotation.y), Math.cos(w.yaw - cam.rotation.y)); cam.rotation.set(-0.1, cam.rotation.y + turn * (1 - Math.exp(-7 * dt)), 0); cam.updateMatrixWorld(); return;
    }
    const cam = this.camera, k = this.game.killer;
    const t = Math.min(1, (this.game.time - this.deathTime) / 0.8);
    const e = t * t * (3 - 2 * t);
    // once down, the head turns to whoever fired
    if (k && k.alive && t > 0.55) { const want = Math.atan2(this.pos.x - k.pos.x, this.pos.z - k.pos.z), d = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw)); this.yaw += d * (1 - Math.exp(-3.5 * dt)); this.pitch = damp(this.pitch, 0.35, 3, dt); }
    cam.position.set(this.pos.x, this.pos.y + this.eyeHeight * (1 - e) + 0.25 * e, this.pos.z);
    cam.rotation.order = 'YXZ';
    cam.rotation.set(this.pitch * (1 - e * 0.5) - 0.1 * e, this.yaw, (0.62 - 0.40 * Math.max(0, Math.min(1, (this.game.time - this.deathTime - 0.8) / 1.2))) * e);
    cam.updateMatrixWorld();
  }
}

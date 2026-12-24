// Unified input: PC (Pointer Lock + keyboard/mouse) and Mobile
// (floating joystick, drag-to-look, multi-touch action buttons).

export class Controls {
  constructor(game) {
    this.game = game;
    this.keys = new Set();
    this.moveX = 0; this.moveY = 0;
    this.lookDX = 0; this.lookDY = 0;
    this.fire = false; this.firePressed = false;
    this.ads = false;
    this.sprintHeld = false; this.sprintPressed = false; this.tacRequest = false;
    this.jumpPressed = false; this.crouchPressed = false; this.pronePressed = false; this.crouchAt = 0;
    this.reloadPressed = false; this.swapPressed = false;
    this.weaponSelect = -1;
    this.killstreakPressed = false;
    this.fragPressed = this.tacPressed = this.knifePressed = this.usePressed = this.chatPressed = this.inspectPressed = false;
    this.fragHeld = this.tacHeld = this.useHeld = false; this.touchHeld = {};
    this.holdBreath = false;
    this.mouseFire = false; this.mouseAds = false;
    this.touchFire = 0; this.touchAds = false;
    this.lastShiftTap = 0;
    this.locked = false;
    this.wasLocked = false;
    this.touchMode = false;
    this.padYaw = this.padPitch = 0; // how far the controller turned the view this frame

    this.joy = { id: null, baseX: 0, baseY: 0, x: 0, y: 0, sprint: false };
    this.lookTouches = new Map(); // touch id -> {x, y}
    this.buttonTouches = new Map(); // touch id -> action
    this.lastJoySprintTime = 0;

    this._bindKeyboard();
    this._bindMouse();
    this._bindTouch();
  }

  get active() { return this.game.state === 'playing'; }

  _bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      if (!this.active) {
        if (e.code === 'Escape' && this.game.state === 'paused' && !this.game.isTouchUI()) return;
        return;
      }
      if (e.repeat) return;
      this.keys.add(e.code);
      if (!this.game.player.alive && /^Digit[1-5]$/.test(e.code)) { this.game.pickNextLoadout(+e.code[5] - 1); return; }
      switch (e.code) {
        case 'ShiftLeft': case 'ShiftRight': {
          const now = performance.now();
          if (now - this.lastShiftTap < 320) this.tacRequest = true;
          this.lastShiftTap = now;
          this.sprintPressed = true;
          break;
        }
        case 'Space': this.jumpPressed = true; e.preventDefault(); break;
        case 'KeyZ': this.pronePressed = true; break;
        case 'KeyC': case 'ControlLeft': this.crouchPressed = true; this.crouchAt = performance.now(); e.preventDefault(); break;
        case 'KeyR': this.reloadPressed = true; break;
        case 'Digit1': this.weaponSelect = 0; break;
        case 'Digit2': this.weaponSelect = 1; break;
        case 'KeyX': this.swapPressed = true; break;
        case 'Digit4': this.killstreakPressed = true; break;
        case 'KeyG': this.fragPressed = true; break;
        case 'KeyT': this.tacPressed = true; break;
        case 'KeyV': this.knifePressed = true; break;
        case 'KeyF': this.usePressed = true; break;
        case 'KeyB': this.chatPressed = true; break;
        case 'KeyI': this.inspectPressed = true; break;
        case 'KeyP': this.game.pause(); break;
        default: break;
      }
    });
    window.addEventListener('keyup', (e) => { this.keys.delete(e.code); if (e.code === 'KeyC' || e.code === 'ControlLeft') this.crouchAt = 0; });
    window.addEventListener('blur', () => { this.keys.clear(); this.mouseFire = false; this.mouseAds = false; this.crouchAt = 0; });
  }

  _bindMouse() {
    const canvas = this.game.renderer.domElement;
    document.addEventListener('mousemove', (e) => {
      if (!this.active || this.touchMode) return;
      if (!this.locked) return;
      if (this.spike(e.movementX || 0, e.movementY || 0)) return;
      this.lookDX += e.movementX || 0;
      this.lookDY += e.movementY || 0;
    });
    canvas.addEventListener('mousedown', (e) => {
      if (!this.active || this.touchMode) return;
      // clicking the game view captures the mouse and enters fullscreen
      // (pointer lock has to be requested first or Chrome refuses it)
      if (!this.locked) { this.requestLock(); this.game.tryFullscreen(); return; }
      this.game.tryFullscreen();
      if (e.button === 0) { this.mouseFire = true; this.firePressed = true; }
      if (e.button === 2) this.mouseAds = this.game.settings.adsToggle ? !this.mouseAds : true;
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouseFire = false;
      if (e.button === 2 && !this.game.settings.adsToggle) this.mouseAds = false;
    });
    // no right-click menu anywhere in the game, also when the match ends with the button still held; text boxes keep theirs
    window.addEventListener('contextmenu', (e) => { if (!e.target.closest || !e.target.closest('input, textarea')) e.preventDefault(); }, true);
    canvas.addEventListener('wheel', (e) => {
      if (!this.active || this.touchMode) return;
      if (Math.abs(e.deltaY) > 4) this.swapPressed = true;
    }, { passive: true });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
      if (this.locked) { this.wasLocked = true; this.lockedAt = performance.now(); this.pace = 0; }
      if (!this.locked && this.wasLocked && this.game.state === 'playing' && !this.touchMode) {
        this.mouseFire = false; this.mouseAds = false; this.keys.clear();
        this.game.pause();
      }
    });
    document.addEventListener('pointerlockerror', () => { this.locked = false; });
  }

  // Browsers now and then report one huge mouse movement that never happened, which throws the view to one side.
  // A real fast turn builds up over several reports, so a lone leap is thrown away.
  spike(x, y) {
    const m = Math.hypot(x, y);
    if (performance.now() - (this.lockedAt || 0) < 60) return true;
    if (m > 250 && m > (this.pace || 0) * 4 + 100) { this.pace = m / 3; return true; } // a second big one right after is a real flick
    this.pace = (this.pace || 0) * 0.6 + m * 0.4;
    return false;
  }

  requestLock() {
    if (this.touchMode) return;
    const canvas = this.game.renderer.domElement;
    if (!canvas.requestPointerLock) return;
    try {
      const p = canvas.requestPointerLock();
      if (p && p.catch) p.catch(() => { this.locked = false; });
    } catch (err) { this.locked = false; }
  }

  exitLock() {
    this.wasLocked = false;
    if (document.pointerLockElement) document.exitPointerLock();
  }

  // ---------------- Touch ----------------
  _bindTouch() {
    const root = document.getElementById('touch-ui');
    this.touchRoot = root;
    this.joyBase = document.getElementById('joy-base');
    this.joyKnob = document.getElementById('joy-knob');
    const joyZone = document.getElementById('joy-zone');
    const lookZone = document.getElementById('look-zone');
    const opts = { passive: false };

    joyZone.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (this.editing) return;
      if (!this.active) return;
      for (const t of e.changedTouches) {
        if (this.joy.id !== null) {
          this.lookTouches.set(t.identifier, { x: t.clientX, y: t.clientY });
          continue;
        }
        this.joy.id = t.identifier;
        const r = joyZone.getBoundingClientRect();
        const R = this.joyRadius();
        this.joy.baseX = Math.max(r.left + R, Math.min(r.right - R, t.clientX));
        this.joy.baseY = Math.max(r.top + R, Math.min(r.bottom - R, t.clientY));
        this.joy.x = t.clientX; this.joy.y = t.clientY;
        this._updateJoy();
      }
    }, opts);

    lookZone.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (this.editing) return;
      if (!this.active) return;
      for (const t of e.changedTouches) this.lookTouches.set(t.identifier, { x: t.clientX, y: t.clientY, t: performance.now(), far: 0 });
    }, opts);

    root.querySelectorAll('[data-action]').forEach((btn) => {
      btn.addEventListener('touchstart', (e) => {
        e.preventDefault();
        if (this.editing) return;
        e.stopPropagation();
        if (!this.active && btn.dataset.action !== 'pause') return;
        for (const t of e.changedTouches) {
          const action = btn.dataset.action;
          this.buttonTouches.set(t.identifier, { action, btn, x: t.clientX, y: t.clientY });
          btn.classList.add('pressed');
          this._buttonDown(action);
        }
      }, opts);
    });

    const move = (e) => {
      if (!this.touchMode) return;
      let handled = false;
      for (const t of e.changedTouches) {
        if (t.identifier === this.joy.id) {
          this.joy.x = t.clientX; this.joy.y = t.clientY;
          this._updateJoy();
          handled = true;
        } else if (this.lookTouches.has(t.identifier)) {
          const p = this.lookTouches.get(t.identifier);
          this.lookDX += (t.clientX - p.x);
          this.lookDY += (t.clientY - p.y);
          p.far += Math.abs(t.clientX - p.x) + Math.abs(t.clientY - p.y);
          p.x = t.clientX; p.y = t.clientY;
          handled = true;
        } else if (this.buttonTouches.has(t.identifier)) {
          const b = this.buttonTouches.get(t.identifier);
          if (b.action === 'fire' || b.action === 'fire2' || b.action === 'ads' || b.action === 'frag' || b.action === 'tac') {
            // drag-to-aim while holding a combat button
            this.lookDX += (t.clientX - b.x);
            this.lookDY += (t.clientY - b.y);
          }
          b.x = t.clientX; b.y = t.clientY;
          handled = true;
        }
      }
      if (handled) e.preventDefault();
    };
    const end = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.joy.id) {
          this.joy.id = null;
          this.moveX = 0; this.moveY = 0;
          this.joy.sprint = false;
          this.joyBase.classList.remove('active', 'sprint');
          this.game.applyHudLayout();
          this.joyKnob.style.transform = 'translate(-50%, -50%)';
        }
        // tap to aim: a quick tap that did not turn the view
        const lk = this.lookTouches.get(t.identifier);
        if (lk && lk.t && e.type === 'touchend' && this.game.settings.tapAim && this.active && performance.now() - lk.t < 230 && lk.far < 12) this.touchAds = !this.touchAds;
        this.lookTouches.delete(t.identifier);
        const b = this.buttonTouches.get(t.identifier);
        if (b) {
          this.buttonTouches.delete(t.identifier);
          let stillHeld = false;
          for (const o of this.buttonTouches.values()) if (o.btn === b.btn) stillHeld = true;
          if (!stillHeld) b.btn.classList.remove('pressed');
          this._buttonUp(b.action);
        }
      }
    };
    // a tap anywhere in-game (re)enters fullscreen; touchend counts as a user gesture
    root.addEventListener('touchend', () => { if (this.active) this.game.tryFullscreen(); });
    window.addEventListener('touchmove', move, opts);
    window.addEventListener('touchend', end, opts);
    window.addEventListener('touchcancel', end, opts);
  }

  joyRadius() { return this.joyBase.offsetWidth / 2 || 58; }

  _updateJoy() {
    const R = this.joyRadius();
    let dx = this.joy.x - this.joy.baseX;
    let dy = this.joy.y - this.joy.baseY;
    const len = Math.hypot(dx, dy);
    // Dragging far upward past the ring engages sprint (and drags the base along).
    const sprintZone = dy < -R * 1.05 && Math.abs(dx) < R * 0.9;
    if (len > R) {
      const k = R / len;
      dx *= k; dy *= k;
    }
    this.moveX = dx / R;
    this.moveY = -dy / R;
    const wasSprint = this.joy.sprint;
    this.joy.sprint = sprintZone || (this.moveY > 0.92 && len > R * 1.0);
    if (this.joy.sprint && !wasSprint) {
      const now = performance.now();
      if (now - this.lastJoySprintTime < 450) this.tacRequest = true;
      this.lastJoySprintTime = now;
      this.sprintPressed = true;
    }
    this.joyBase.classList.add('active');
    this.joyBase.classList.toggle('sprint', this.joy.sprint);
    this.joyBase.style.left = this.joy.baseX + 'px';
    this.joyBase.style.top = this.joy.baseY + 'px';
    this.joyKnob.style.transform = `translate(calc(-50% + ${dx.toFixed(1)}px), calc(-50% + ${dy.toFixed(1)}px))`;
  }

  _buttonDown(action) {
    switch (action) {
      case 'fire': case 'fire2': this.touchFire++; this.firePressed = true; break;
      case 'ads': this.touchAds = this.game.settings.touchAdsHold ? true : !this.touchAds; break;
      case 'jump': this.jumpPressed = true; break;
      case 'crouch': this.crouchPressed = true; this.crouchAt = performance.now(); break;
      case 'prone': this.pronePressed = true; break;
      case 'reload': this.reloadPressed = true; break;
      case 'swap': this.swapPressed = true; break;
      case 'leanl': this.touchLeanL = true; break;
      case 'leanr': this.touchLeanR = true; break;
      case 'streak': this.killstreakPressed = true; break;
      case 'frag': this.fragPressed = this.touchHeld.frag = true; break;
      case 'tac': this.tacPressed = this.touchHeld.tac = true; break;
      case 'knife': this.knifePressed = true; break;
      case 'use': this.usePressed = this.touchHeld.use = true; break;
      case 'chat': this.chatPressed = true; break;
      case 'sprint': this.sprintPressed = true; this.tacRequest = this.game.player.sprinting; break;
      case 'pause': this.game.pause(); break;
      default: break;
    }
  }

  _buttonUp(action) {
    if (action === 'ads' && this.game.settings.touchAdsHold) this.touchAds = false;
    if (action in this.touchHeld) this.touchHeld[action] = false;
    if (action === 'crouch') this.crouchAt = 0;
    if (action === 'leanl') this.touchLeanL = false;
    if (action === 'leanr') this.touchLeanR = false;
    if (action === 'fire' || action === 'fire2') this.touchFire = Math.max(0, this.touchFire - 1);
  }

  setTouchMode(on) {
    this.touchMode = on;
    this.touchRoot.classList.toggle('hidden', !on);
    if (on) this.exitLock();
  }

  // Poll keyboard state into axes. Call once per frame before gameplay update.
  poll() {
    // holding crouch lies down
    if (this.crouchAt && performance.now() - this.crouchAt > 420) { this.crouchAt = 0; const p = this.game.player; if (!p.prone && !p.sliding) this.pronePressed = true; }
    this.lean = ((this.keys.has('KeyE') || this.touchLeanR) ? 1 : 0) - ((this.keys.has('KeyQ') || this.touchLeanL) ? 1 : 0);
    this.fragHeld = this.keys.has('KeyG') || !!this.touchHeld.frag; this.tacHeld = this.keys.has('KeyT') || !!this.touchHeld.tac; this.useHeld = this.keys.has('KeyF') || !!this.touchHeld.use;
    if (!this.touchMode) {
      let x = 0, y = 0;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
      const l = Math.hypot(x, y);
      this.moveX = l > 1 ? x / l : x;
      this.moveY = l > 1 ? y / l : y;
      this.sprintHeld = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
      this.holdBreath = this.sprintHeld;
      this.fire = this.mouseFire;
      this.ads = this.mouseAds;
    } else {
      this.sprintHeld = this.joy.sprint;
      this.holdBreath = this.touchAds && this.joy.sprint;
      this.fire = this.touchFire > 0;
      this.ads = this.touchAds;
    }
    const pad = this.game.pad; if (!pad || !pad.on) return;
    const h = pad.held; if (pad.move.x || pad.move.y) { this.moveX = pad.move.x; this.moveY = pad.move.y; }
    this.fire ||= !!h.fire; this.ads ||= !!h.ads; this.sprintHeld ||= pad.sprint; this.holdBreath ||= !!h.breath;
    this.fragHeld ||= !!h.frag; this.tacHeld ||= !!h.tac; this.useHeld ||= !!h.use; this.lean = this.lean || h.lean || 0;
  }

  // Clear one-frame edges after gameplay consumed them.
  consume() {
    this.lookDX = 0; this.lookDY = 0; this.padYaw = this.padPitch = 0;
    this.firePressed = false;
    this.sprintPressed = false;
    this.tacRequest = false;
    this.jumpPressed = false;
    this.crouchPressed = false;
    this.pronePressed = false;
    this.reloadPressed = false;
    this.swapPressed = false;
    this.weaponSelect = -1;
    this.killstreakPressed = false;
    this.fragPressed = this.tacPressed = this.knifePressed = this.usePressed = this.chatPressed = this.inspectPressed = false;
  }

  resetAll() {
    this.consume();
    this.keys.clear();
    this.mouseFire = false; this.mouseAds = false;
    this.touchFire = 0; this.touchAds = false;
    this.touchLeanL = false; this.touchLeanR = false; this.lean = 0; this.touchHeld = {};
    this.joy.id = null; this.joy.sprint = false;
    this.moveX = 0; this.moveY = 0;
    this.lookTouches.clear();
    for (const b of this.buttonTouches.values()) b.btn.classList.remove('pressed');
    this.buttonTouches.clear();
    if (this.joyBase) { this.joyBase.classList.remove('active', 'sprint'); }
  }
}

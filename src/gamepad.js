// Game controllers (Xbox, PlayStation and anything else the browser reports with the standard layout).
// In a match it feeds the same inputs as the keyboard; in the menus it moves a highlight from button to button.
const A = 0, B = 1, X = 2, Y = 3, LB = 4, RB = 5, LT = 6, RT = 7, VIEW = 8, START = 9, L3 = 10, R3 = 11, UP = 12, DOWN = 13, LEFT = 14, RIGHT = 15;
const XBOX = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L3', 'R3', 'D-pad up', 'D-pad down', 'D-pad left', 'D-pad right'];
const SONY = ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'L3', 'R3', 'D-pad up', 'D-pad down', 'D-pad left', 'D-pad right'];
const NORMAL = { jump: A, crouch: B, use: X, swap: Y, tac: LB, frag: RB, ads: LT, fire: RT, sprint: L3, knife: R3, streak: UP };
export const LAYOUTS = {
  normal: { name: 'Normal', map: NORMAL }, tactical: { name: 'Tactical: crouch on the right stick', map: { ...NORMAL, crouch: R3, knife: B } },
  jumper: { name: 'Jumper: jump on the left bumper', map: { ...NORMAL, jump: LB, tac: A } }, bumpers: { name: 'Bumpers: fire and aim with the bumpers', map: { ...NORMAL, fire: RB, ads: LB, frag: RT, tac: LT } },
  back: { name: 'Knife on the right bumper', map: { ...NORMAL, knife: RB, frag: R3 } }
};
const DOES = [['fire', 'Fire'], ['ads', 'Aim'], ['frag', 'Frag grenade'], ['tac', 'Smoke or flash'], ['jump', 'Jump and climb'], ['crouch', 'Crouch and slide'], ['use', 'Reload, hold to use'], ['swap', 'Switch weapon'], ['sprint', 'Sprint'], ['knife', 'Knife'], ['streak', 'Mortar Strike']];
const KEYS = { use: 'F', reload: 'R', jump: 'SPACE', crouch: 'C', swap: 'X', fire: 'Left click', ads: 'Right click', frag: 'G', tac: 'T', knife: 'V', sprint: 'Shift', streak: '4', move: 'W A S D', look: 'Mouse' };
const HOLD = 260;
// front to back: the first one showing gets the highlight
const SCREENS = ['podium', 'progress', 'armory', 'welcome', 'exit-screen', 'gameover', 'pause', 'menu', 'title-screen'];
const BACK = { progress: 'progress-close', armory: 'arm-done', 'exit-screen': 'exit-back', gameover: 'btn-menu', pause: 'btn-resume' };
const $ = (id) => document.getElementById(id);

// a stick with its middle ignored and a gentle start, so small moves are precise
export function stick(x, y, power = 1, DEAD = 0.14) {
  const l = Math.hypot(x, y); if (l < DEAD) return { x: 0, y: 0, l: 0 };
  const m = Math.min(1, (l - DEAD) / (0.96 - DEAD)), k = Math.pow(m, power) / l; return { x: x * k, y: y * k, l: m };
}

export class Gamepads {
  constructor(game) {
    this.game = game; this.on = false; this.was = []; this.down = []; this.move = { x: 0, y: 0 }; this.held = {}; this.sprint = false; this.full = 0; this.repeat = 0; this.mouse = 0; this.at = { x: 0, y: 0 };
    // whichever was used last is in charge
    window.addEventListener('mousemove', (e) => { this.mouse += Math.abs(e.movementX || 0) + Math.abs(e.movementY || 0); if (this.mouse > 24) this.use(false); });
    for (const t of ['mousedown', 'touchstart', 'keydown']) window.addEventListener(t, (e) => { if (e.isTrusted) this.use(false); }, { capture: true, passive: true });
    window.addEventListener('gamepadconnected', () => { this.fresh = true; });
  }

  // the name of a button on whatever you are playing with
  get map() { return (LAYOUTS[this.game.settings.padLayout] || LAYOUTS.normal).map; }
  get names() { return this.sony ? SONY : XBOX; }
  key(what) { if (!this.on) return KEYS[what]; if (what === 'move' || what === 'look') return (what === 'move') === !this.game.settings.padSwap ? 'Left stick' : 'Right stick'; return this.names[this.map[what === 'reload' ? 'use' : what]]; }
  chart() { const n = this.names, w = this.game.settings.padSwap; return [...DOES.map(([k, t]) => [n[this.map[k]], t]), [n[VIEW], 'Scoreboard (hold)'], ['D-pad down', 'Quick chat'], ['D-pad sides', 'Lean'], ['Left stick', w ? 'Look' : 'Move'], ['Right stick', w ? 'Move' : 'Look'], [n[START], 'Pause']]; }

  use(on) {
    if (on) this.mouse = 0; if (this.on === on) return;
    this.on = on; document.body.classList.toggle('pad-mode', on); this.held = {}; this.sprint = false; this.move = { x: 0, y: 0 }; this.pick(null);
    const g = this.game; if (g.state === 'playing') { g.controls.crouchAt = 0; g.controls.setTouchMode(g.isTouchUI() && !on); }
  }

  read() {
    let best = null; const list = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of list) if (p && p.connected && p.axes.length >= 4 && p.buttons.length >= 10 && (!best || p.timestamp > best.timestamp)) best = p;
    return best;
  }

  update(dt) {
    let p = null; try { p = this.read(); } catch (e) { return; }
    if (!p) { if (this.on) { this.use(false); if (this.game.state === 'playing' && !this.game.online) this.game.pause(); } return; }
    this.pad = p; this.was = this.down; this.down = p.buttons.map((b) => b.pressed || b.value > 0.35);
    // what is already held when it is plugged in is not a press
    if (this.fresh) { this.fresh = false; this.was = this.down; }
    const busy = this.down.some((b, i) => b && !this.was[i]) || Math.hypot(p.axes[0], p.axes[1]) > 0.45 || Math.hypot(p.axes[2], p.axes[3]) > 0.45;
    if (busy) { this.sony = /054c|dualsense|dualshock|playstation|^wireless controller/i.test(p.id); const first = !this.on; this.use(true); if (first && this.game.state !== 'playing') { this.menu(0, true); return; } }
    if (!this.on || document.hidden) return;
    if (this.game.state === 'playing') { this.pick(null); this.play(dt); } else { this.calm(); if (this.game.state !== 'loading') this.menu(dt); }
  }
  calm() { this.target = null; this.held = {}; this.sprint = false; this.move = { x: 0, y: 0 }; this.useAt = 0; }
  hit(i) { return this.down[i] && !this.was[i]; }
  left(i) { return !this.down[i] && this.was[i]; }

  // ---------------- in a match ----------------
  play(dt) {
    const g = this.game, c = g.controls, p = this.pad, s = g.settings, pl = g.player, now = performance.now(), h = this.held, k = this.map, w = s.padSwap ? 2 : 0;
    if (this.hit(START)) { g.pause(); return; }
    if (g.quickChat.open && this.chat()) return;
    if (!pl.alive) { const n = g.loadoutList.length; if (n > 1) for (const [b, d] of [[LEFT, -1], [RIGHT, 1]]) if (this.hit(b)) g.pickNextLoadout((s.loadout + d + n) % n); }
    const m = stick(p.axes[w], p.axes[w + 1], 1, s.padDead); this.move = { x: m.x, y: -m.y };
    // look: slow in the middle, and quicker still when the stick is held right over
    const l = stick(p.axes[2 - w], p.axes[3 - w], 1.9, s.padDead), help = s.padAssist === true ? 'full' : s.padAssist; this.full = l.l > 0.97 && !this.down[k.ads] ? Math.min(1, this.full + dt * 2.6) : 0;
    const speed = 0.72 * s.padSens * (1 + this.full * 0.45) * (help && help !== 'off' ? this.friction(dt, help === 'full' && (l.l > 0 || m.l > 0)) : 1);
    c.padYaw = l.x * speed * dt; c.padPitch = l.y * speed * 0.68 * dt * (s.padInvert ? -1 : 1);
    h.fire = this.down[k.fire]; h.ads = this.down[k.ads]; if (this.hit(k.fire)) c.firePressed = true;
    h.board = this.down[VIEW]; if (this.hit(VIEW) && g.modes.obj && g.modes.obj.guns) { g.modes.obj.guns(); return; }
    if (this.hit(k.jump)) c.jumpPressed = true; if (this.hit(k.swap)) c.swapPressed = true; if (this.hit(k.knife)) c.knifePressed = true; if (this.hit(UP)) c.killstreakPressed = true; if (this.hit(DOWN)) c.chatPressed = true;
    if (this.hit(k.crouch)) { c.crouchPressed = true; c.crouchAt = now; } if (this.left(k.crouch)) c.crouchAt = 0;
    if (this.hit(k.frag)) c.fragPressed = true; if (this.hit(k.tac)) c.tacPressed = true; h.frag = this.down[k.frag]; h.tac = this.down[k.tac];
    // one button for both: a tap reloads, holding it uses what is in front of you
    if (pl.ride && pl.ride.seat > 0) { if (this.hit(X)) this.useAt = now; if (this.useAt && this.down[X] && now - this.useAt > HOLD) { c.usePressed = true; this.useAt = 0; } }
    else if (this.hit(X)) { this.useAt = now; c.usePressed = true; if (!(g.modes.obj && g.modes.obj.canUse) && !g.vehicles.offer && !pl.ride) { c.reloadPressed = true; this.useAt = 0; } }
    h.use = this.down[X] && this.useAt > 0; if (this.left(X) && this.useAt) { if (now - this.useAt < HOLD) c.reloadPressed = true; this.useAt = 0; }
    // sprint: press once, it lasts until you stop or shoot; press again for the fastest sprint
    h.breath = this.down[L3]; if (this.hit(L3) && !h.ads) { if (pl.sprinting) c.tacRequest = true; this.sprint = true; c.sprintPressed = true; }
    if (this.sprint && (this.move.y < 0.35 || h.fire || h.ads)) this.sprint = false;
    h.lean = pl.alive ? (this.down[RIGHT] ? 1 : 0) - (this.down[LEFT] ? 1 : 0) : 0;
  }
  // the view turns slower while the crosshair is on or right beside an enemy you can see. With `follow` it also goes along with part of their movement,
  // but only while you are moving or aiming yourself
  friction(dt, follow) {
    const g = this.game, pl = g.player; if (!pl.alive) return 1; const e = pl.eyePosition(this._e ||= pl.pos.clone()), q = this._q ||= pl.pos.clone(), f = this._f ||= pl.pos.clone(); g.camera.getWorldDirection(f); const ads = this.down[this.map.ads], was = this.target; this.target = null;
    for (const b of g.ai.bots) {
      if (!b.alive || b.team !== 'red') continue; b.chestPosition(q); const dx = q.x - e.x, dy = q.y - e.y, dz = q.z - e.z, d = Math.hypot(dx, dy, dz); if (d < 1.5 || d > 60) continue;
      const along = (dx * f.x + dy * f.y + dz * f.z) / d; if (along < 0.9 || Math.acos(Math.min(1, along)) > 0.012 + 0.85 / d) continue;
      if (!g.physics.lineOfSight(e, q)) continue; const yaw = Math.atan2(-dx, -dz), up = Math.atan2(dy, Math.hypot(dx, dz)); this.target = { b, yaw, up };
      if (follow && was && was.b === b) { const t = Math.atan2(Math.sin(yaw - was.yaw), Math.cos(yaw - was.yaw)), v = up - was.up, n = ads ? 0.5 : 0.35; if (Math.abs(t) < 0.12) pl.yaw += t * n; if (Math.abs(v) < 0.08) pl.pitch += v * n * 0.5; } return ads ? 0.55 : 0.65;
    }
    return 1;
  }
  chat() {
    const el = $('quick-chat'), list = [...el.querySelectorAll('button')]; let i = list.findIndex((b) => b.classList.contains('pad-on')); const go = this.hit(DOWN) ? 1 : this.hit(UP) ? -1 : 0;
    if (i < 0 || go) { list[i]?.classList.remove('pad-on'); i = i < 0 ? 0 : (i + go + list.length) % list.length; list[i].classList.add('pad-on'); }
    if (this.hit(A)) this.game.quickChat.send(i); else if (this.hit(B)) this.game.quickChat.toggle(false); else return go !== 0;
    list[i].classList.remove('pad-on'); return true;
  }

  rumble(ms, strong, weak) {
    if (!this.on || !this.game.settings.padRumble || !this.pad) return; const v = this.pad.vibrationActuator; if (!v || !v.playEffect) return;
    try { const r = v.playEffect('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak }); if (r && r.catch) r.catch(() => {}); } catch (e) { /* this controller cannot */ }
  }

  // ---------------- in the menus ----------------
  get screen() { return SCREENS.map($).find((e) => e && !e.classList.contains('hidden')); }
  options() {
    const root = this.screen; if (!root) return []; const extra = ['invite-toast', 'update-banner'].map($).filter((e) => e && !e.classList.contains('hidden')), out = [];
    for (const r of [root, ...extra]) for (const el of [...(r.tagName === 'BUTTON' ? [r] : []), ...r.querySelectorAll('button, input, select, summary, [data-val]')]) {
      if (el.disabled || el.classList.contains('gone') || (el.tagName !== 'SUMMARY' && el.closest('details:not([open])'))) continue; const q = el.getBoundingClientRect(); if (q.width < 4 || q.height < 4 || getComputedStyle(el).visibility === 'hidden') continue; out.push({ el, x: q.left + q.width / 2, y: q.top + q.height / 2, q });
    }
    return out;
  }
  pick(el, center = true) {
    if (this.cur && this.cur !== el) this.cur.classList.remove('pad-on'); this.cur = el; if (!el) return; el.classList.add('pad-on');
    if (center) el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); const q = el.getBoundingClientRect(); this.at = { x: q.left + q.width / 2, y: q.top + q.height / 2 };
  }
  // where to start on a screen: what is already chosen, or its main button
  start(list) { const has = (f) => list.find((o) => !o.el.closest('.topbar, header') && f(o.el)); return has((e) => e.classList.contains('primary-btn') && e.id !== 'w-login') || has((e) => e.classList.contains('ts-btn')) || has((e) => e.classList.contains('selected')) || has(() => true) || list[0]; }

  menu(dt, first = false) {
    const p = this.pad, root = this.screen; if (!root) return; const stale = first || this.seen !== root || !this.cur || !this.cur.isConnected || !this.cur.offsetParent, act = this.down.some((b, i) => b && (i >= UP || !this.was[i])) || Math.hypot(p.axes[0], p.axes[1]) > 0.55;
    // nothing going on: do not measure the page every frame
    const list = stale || act ? this.options() : null; if (list && !list.length) return;
    if (first || this.seen !== root) { this.seen = root; this.pick(this.start(list).el); return; }
    // lists are redrawn after a click: carry on from the same place
    if (stale || list && !list.some((o) => o.el === this.cur)) { let best = list[0], bd = 1e9; for (const o of list) { const d = Math.hypot(o.x - this.at.x, o.y - this.at.y); if (d < bd) { bd = d; best = o; } } this.pick(best.el); }
    const ax = p.axes[0], ay = p.axes[1]; let dx = this.down[LEFT] ? -1 : this.down[RIGHT] ? 1 : 0, dy = this.down[UP] ? -1 : this.down[DOWN] ? 1 : 0;
    if (!dx && !dy && Math.hypot(ax, ay) > 0.55) { if (Math.abs(ax) > Math.abs(ay)) dx = Math.sign(ax); else dy = Math.sign(ay); }
    if (!dx && !dy) this.repeat = 0; else if ((this.repeat -= dt) <= 0) { this.repeat = this.moved ? 0.13 : 0.34; this.moved = true; this.step(dx, dy, list); } if (!dx && !dy) this.moved = false;
    const sy = p.axes[3]; if (Math.abs(sy) > 0.25) { let e = this.cur; while (e && e !== document.body && !(e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY))) e = e.parentElement; if (e && e !== document.body) e.scrollTop += sy * 900 * dt; }
    if (this.hit(A)) this.press(); else if (this.hit(B)) this.back(root); else if (this.hit(START)) { if (root.id === 'pause') this.game.resume(); else if (root.id === 'title-screen') $('ts-single').click(); else if (root.id === 'menu') { const b = ['btn-deploy', 'on-start', 'on-ready'].map($).find((x) => x && x.offsetParent); if (b) b.click(); } }
    else if (this.hit(LB) || this.hit(RB)) this.tab(root, this.hit(RB) ? 1 : -1);
  }
  step(dx, dy, list) {
    const e = this.cur; if (dx && this.change(dx)) return; const me = list.find((o) => o.el === e); if (!me) return; let best = null, bs = 1e9;
    for (const o of list) {
      if (o.el === e || e.contains(o.el) || o.el.contains(e)) continue;
      // how far on, and how far to the side (nothing when they overlap)
      const on = dx ? dx * (o.x - me.x) : dy * (o.y - me.y), gap = dx ? Math.max(0, o.q.top - me.q.bottom, me.q.top - o.q.bottom) : Math.max(0, o.q.left - me.q.right, me.q.left - o.q.right), clear = dx ? (dx > 0 ? o.q.left - me.q.right : me.q.left - o.q.right) : (dy > 0 ? o.q.top - me.q.bottom : me.q.top - o.q.bottom); if (on < 3 || clear < -6) continue;
      const off = dx ? Math.abs(o.y - me.y) : Math.abs(o.x - me.x), sc = Math.max(0, clear) + gap * 3 + off * 0.25 + (o.el.closest('.mfoot, .go-foot') && !e.closest('.mfoot, .go-foot') ? 2000 : 0); if (sc < bs) { bs = sc; best = o; }
    }
    if (best) this.pick(best.el);
  }
  // sliders and lists change with left and right
  change(d) {
    const e = this.cur; if (e.tagName === 'INPUT' && e.type === 'range') { if (d > 0) e.stepUp(); else e.stepDown(); e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); return true; }
    if (e.tagName === 'SELECT') { const n = e.options.length; e.selectedIndex = (e.selectedIndex + d + n) % n; e.dispatchEvent(new Event('change', { bubbles: true })); return true; }
    return false;
  }
  press() { const e = this.cur; if (e.tagName === 'SELECT') this.change(1); else if (e.tagName === 'INPUT' && e.type !== 'checkbox') e.focus(); else e.click(); }
  back(root) {
    const g = this.game, id = root.id; g.ui.click(); if (id === 'menu') { g.ui.showTitle(); return; } if (id === 'welcome') { const b = $('w-back'); if (b && b.offsetParent) b.click(); return; } if (BACK[id]) $(BACK[id]).click();
  }
  tab(root, d) { const all = [...root.querySelectorAll(root.id === 'menu' ? '.mtab' : root.id === 'armory' ? '#arm-loadout-tabs .seg-btn' : '.set-tab')].filter((b) => b.offsetParent); if (!all.length) return; this.seen = null; const i = all.findIndex((b) => b.classList.contains('on') || b.classList.contains('selected')); const b = all[(i + d + all.length) % all.length]; b.click(); }
}

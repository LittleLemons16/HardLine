// DOM/Canvas tactical HUD: crosshair, hitmarkers, damage numbers,
// directional damage, killfeed, minimap with UAV sweep, banners, medals.
import * as THREE from 'three';
import { Markers } from './markers.js';
import { GEAR_NAMES } from './gear.js';
import { icon, signs, gunShape, gunPic, gunIdOf } from './icons.js';
import { badge, cardCss } from './looks.js';

const $ = (id) => document.getElementById(id);

export class HUD {
  constructor(game) {
    this.game = game;
    this.root = $('hud');
    this.crosshair = $('crosshair');
    this.hitmarker = $('hitmarker');
    this.scope = $('scope');
    this.scopeAcog = $('scope-acog');
    this.scopeTac = $('scope-tac');
    this.vignette = $('vignette');
    this.lowhp = $('lowhp');
    this.healthFill = $('health-fill');
    this.healthText = $('health-text');
    this.weaponName = $('weapon-name');
    this.ammoMag = $('ammo-mag');
    this.ammoReserve = $('ammo-reserve');
    this.fireMode = $('fire-mode');
    this.killfeed = $('killfeed');
    this.scoreYou = $('score-you');
    this.scoreEnemy = $('score-enemy');
    this.scoreLimit = $('score-limit');
    this.barYou = $('bar-you');
    this.barEnemy = $('bar-enemy');
    this.timer = $('match-timer');
    this.banner = $('banner');
    this.bannerTitle = $('banner-title');
    this.bannerSub = $('banner-sub');
    this.medals = $('medals');
    this.prompt = $('prompt');
    this.fps = $('fps');
    this.deathScreen = $('death-screen');
    this.deathKiller = $('death-killer');
    this.deathTimer = $('death-timer');
    this.deathArc = $('death-arc');
    this.uavAt = 3; this.mortarAt = 5;
    this.ksUav = $('ks-uav');
    this.ksMortar = $('ks-mortar');
    this.tacBar = $('tac-bar');
    this.tacFill = $('tac-fill');
    this.breath = $('breath');
    this.indicatorRoot = $('dmg-indicators');
    this.numberRoot = $('dmg-numbers');
    this.minimap = $('minimap');
    this.mctx = this.minimap.getContext('2d');

    this.hitTimer = 0;
    this.bannerTimer = 0;
    this.vignetteAlpha = 0;
    this.fpsAcc = 0; this.fpsFrames = 0;
    this.promptText = '';
    this.uavPings = [];
    this.uavSweep = 0;

    this.numbers = [];
    for (let i = 0; i < 24; i++) {
      const el = document.createElement('div');
      el.className = 'dmg-num';
      this.numberRoot.appendChild(el);
      this.numbers.push({ el, pos: new THREE.Vector3(), t: 0, active: false });
    }
    this.indicators = [];
    for (let i = 0; i < 5; i++) {
      const el = document.createElement('div');
      el.className = 'dmg-ind';
      el.innerHTML = '<div class="dmg-arc"></div>';
      this.indicatorRoot.appendChild(el);
      this.indicators.push({ el, pos: new THREE.Vector3(), t: 0, active: false });
    }
    this.markers = new Markers($('markers'));
    this.gearEls = { frag: $('gear-frag'), tac: $('gear-tac'), tf: $('t-frag'), tt: $('t-tac'), white: $('flash-white'), veil: $('smoke-veil') };
    this.indCursor = 0;
    this._v = new THREE.Vector3();
  }

  // Bar for holding the use button. k below 0 hides it.
  setUse(label, k) {
    const e = this.useEl ||= $('use-bar'), on = k >= 0; if (on !== this.useOn) { this.useOn = on; e.classList.toggle('hidden', !on); }
    if (!on) return; if (this.useLabel !== label) e.children[0].textContent = this.useLabel = label; e.children[1].firstChild.style.width = Math.min(100, k * 100) + '%';
  }

  // Grenade counts, and what a flash or smoke does to your view.
  setGear(g, dt) {
    const e = this.gearEls, key = g.frags + '|' + g.tacs + '|' + g.tactical;
    if (key !== this.gearKey) {
      this.gearKey = key;
      e.frag.innerHTML = `${icon('frag')}<b>${g.frags}</b>`; e.tac.innerHTML = `${icon(g.tactical)}<b>${g.tacs}</b>`; e.tac.title = GEAR_NAMES[g.tactical];
      for (const [el, n] of [[e.frag, g.frags], [e.tac, g.tacs], [e.tf, g.frags], [e.tt, g.tacs]]) el.classList.toggle('none', n <= 0);
      e.tf.dataset.n = g.frags; e.tt.dataset.n = g.tacs; e.tt.classList.toggle('fl', g.tactical === 'flash');
    }
    const white = g.flashT > 0 ? Math.min(1, g.flashT / Math.max(0.6, g.flashMax * 0.62)) : 0, veil = g.smoke.inside(this.game.camera.position) * 0.8;
    if (white !== this.wasWhite) { this.wasWhite = white; e.white.style.opacity = white.toFixed(3); }
    this.veil = (this.veil || 0) + (veil - (this.veil || 0)) * Math.min(1, dt * 5); if (this.veil < 0.004) this.veil = 0;
    if (this.veil !== this.wasVeil) { this.wasVeil = this.veil; e.veil.style.opacity = this.veil.toFixed(3); }
  }

  show(on) { this.root.classList.toggle('hidden', !on); }

  buildMinimap(rects, bounds, map = {}) {
    this.mapScale = 4; // px per meter on the offscreen canvas
    const pad = 4;
    const w = (bounds.maxX - bounds.minX + pad * 2) * this.mapScale;
    const h = (bounds.maxZ - bounds.minZ + pad * 2) * this.mapScale;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    this.mapOrigin = { x: bounds.minX - pad, z: bounds.minZ - pad };
    g.clearRect(0, 0, w, h);
    const at = (x, z) => [(x - this.mapOrigin.x) * this.mapScale, (z - this.mapOrigin.z) * this.mapScale];
    for (const p of map.paths || []) { g.strokeStyle = 'rgba(226,214,180,0.2)'; g.lineWidth = p.w * this.mapScale; g.lineJoin = 'round'; g.beginPath(); for (const q of p.line) g.lineTo(...at(...q)); g.stroke(); }
    if (map.lake) { const l = map.lake; g.fillStyle = 'rgba(64,140,190,0.5)'; for (let z = l.minZ; z < l.maxZ; z += 0.5) for (let x = l.minX; x < l.maxX; x += 0.5) if (l.f(x, z) < l.level) g.fillRect(...at(x, z), this.mapScale / 2, this.mapScale / 2); }
    const sorted = [...rects].sort((a, b) => a.h - b.h);
    for (const r of sorted) {
      // low cover is faint, walls you cannot see over are bright
      g.fillStyle = r.type === 'ramp' ? 'rgba(255,255,255,0.16)' : `rgba(226,232,228,${Math.min(0.62, 0.14 + r.h * 0.13).toFixed(2)})`;
      g.fillRect((r.minX - this.mapOrigin.x) * this.mapScale, (r.minZ - this.mapOrigin.z) * this.mapScale,
        (r.maxX - r.minX) * this.mapScale, (r.maxZ - r.minZ) * this.mapScale);
    }
    this.mapImage = c;
  }

  drawMinimap(player, bots, uavActive, dt) {
    const g = this.mctx;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = this.minimap.clientWidth || 170;
    if (this.minimap.width !== Math.round(size * dpr)) {
      this.minimap.width = this.minimap.height = Math.round(size * dpr);
    }
    const S = this.minimap.width;
    const zoom = (S / 170) * 0.9; // canvas px per offscreen px
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, S, S);
    g.save();
    const corner = 12 * S / 164;
    g.beginPath();
    g.roundRect(0, 0, S, S, corner);
    g.clip();
    g.fillStyle = 'rgba(12,17,18,0.6)';
    g.fillRect(0, 0, S, S);
    g.translate(S / 2, S / 2);
    g.rotate(player.yaw);
    g.scale(zoom, zoom);
    const px = (player.pos.x - this.mapOrigin.x) * this.mapScale;
    const pz = (player.pos.z - this.mapOrigin.z) * this.mapScale;
    if (this.mapImage) g.drawImage(this.mapImage, -px, -pz);

    const field = this.game.modes.obj; if (field && field.chart) field.chart(g, (x) => (x - this.mapOrigin.x) * this.mapScale - px, (z) => (z - this.mapOrigin.z) * this.mapScale - pz);
    // barrels
    g.fillStyle = '#c0392b';
    for (const b of this.game.map.barrels) {
      if (!b.alive) continue;
      g.fillRect((b.x - this.mapOrigin.x) * this.mapScale - px - 2, (b.z - this.mapOrigin.z) * this.mapScale - pz - 2, 4, 4);
    }

    // UAV sweep refresh
    if (uavActive) {
      this.uavSweep += dt;
      if (this.uavSweep > 2.0) {
        this.uavSweep = 0;
        this.uavPings.length = 0;
        for (const b of bots) if (b.alive && b.team === 'red') this.uavPings.push({ x: b.pos.x, z: b.pos.z, t: 2.0 });
        this.game.audio.uavPing();
      }
    } else {
      this.uavSweep = 2.0;
      this.uavPings.length = 0;
    }

    const now = this.game.time;
    const dot = (x, z, alpha, r = 2.6) => {
      g.globalAlpha = alpha;
      g.beginPath();
      g.arc((x - this.mapOrigin.x) * this.mapScale - px, (z - this.mapOrigin.z) * this.mapScale - pz, (r * dpr) / zoom, 0, Math.PI * 2);
      g.fill();
    };
    g.fillStyle = '#ff3b30';
    for (const p of this.uavPings) {
      p.t -= dt;
      dot(p.x, p.z, Math.max(0.25, p.t / 2.0));
    }
    // enemies that fired unsuppressed recently show up
    for (const b of bots) {
      if (b.alive && b.team === 'red' && now - b.lastShotTime < 1.5) dot(b.pos.x, b.pos.z, 1 - (now - b.lastShotTime) / 1.5); else if (field && field.seen && b.alive && field.seen(b)) dot(b.pos.x, b.pos.z, 0.85);
    }
    // flags, bombs and zones
    for (const m of this.game.marks) {
      if (m.size === 'none') continue; const x = (m.x - this.mapOrigin.x) * this.mapScale - px, z = (m.z - this.mapOrigin.z) * this.mapScale - pz, R = (S * 0.42) / zoom, d = Math.hypot(x, z), q = d > R ? R / d : 1;
      g.save(); g.globalAlpha = 1; g.translate(x * q, z * q); g.rotate(-player.yaw); g.fillStyle = m.color; g.font = `bold ${(13 * dpr) / zoom}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(m.icon, 0, 0); g.restore();
    }
    // teammates are always visible
    this.game.vehicles.chart(g, (x) => (x - this.mapOrigin.x) * this.mapScale - px, (z) => (z - this.mapOrigin.z) * this.mapScale - pz, dpr / zoom, uavActive); g.fillStyle = '#5fd0ff';
    for (const b of bots) if (b.alive && b.team === 'blue' && !b.ride && (b.kind !== 'vip' || b.found)) dot(b.pos.x, b.pos.z, 1, 3);
    g.globalAlpha = 1;
    g.restore();

    g.save();
    g.beginPath(); g.roundRect(0, 0, S, S, corner); g.clip();
    g.translate(S / 2, S / 2);
    // what you are looking at
    const cone = g.createRadialGradient(0, 0, 0, 0, 0, S * 0.42);
    cone.addColorStop(0, 'rgba(255,255,255,0.2)'); cone.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = cone;
    g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, S * 0.42, -Math.PI / 2 - 0.62, -Math.PI / 2 + 0.62); g.closePath(); g.fill();
    if (uavActive) {
      const r = ((now * 0.5) % 1) * S * 0.72;
      g.strokeStyle = `rgba(111,224,138,${(0.55 * (1 - r / (S * 0.72))).toFixed(2)})`;
      g.lineWidth = 2 * dpr;
      g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke();
    }
    g.fillStyle = '#ffd34d';
    const a = 5.5 * dpr;
    g.beginPath();
    g.moveTo(0, -a); g.lineTo(a * 0.72, a * 0.8); g.lineTo(0, a * 0.42); g.lineTo(-a * 0.72, a * 0.8);
    g.closePath(); g.fill();
    g.restore();
  }

  setCrosshair(spreadPx, visible) {
    this.crosshair.style.setProperty('--gap', `${Math.max(4, spreadPx)}px`);
    this.crosshair.classList.toggle('hidden', !visible);
  }

  // type: 'sniper' | 'acog' | null
  setScope(type) {
    this.scope.classList.toggle('hidden', type !== 'sniper');
    this.scopeAcog.classList.toggle('hidden', type !== 'acog');
    this.scopeTac.classList.toggle('hidden', type !== 'tac');
  }

  hit(kill, headshot) {
    const h = this.hitmarker;
    h.classList.remove('show', 'kill', 'head');
    void h.offsetWidth;
    h.classList.add('show');
    if (kill) h.classList.add('kill');
    if (headshot) h.classList.add('head');
    this.hitTimer = kill ? 0.35 : 0.18;
  }

  damageNumber(worldPos, amount, headshot, kill) {
    if (!this.game.settings.damageNumbers) return;
    const n = this.numbers.find((x) => !x.active) || this.numbers[0];
    n.active = true;
    n.t = 0;
    n.pos.copy(worldPos);
    n.pos.x += (Math.random() - 0.5) * 0.3;
    n.el.textContent = Math.round(amount);
    n.el.className = 'dmg-num' + (headshot ? ' head' : '') + (kill ? ' kill' : '');
    n.el.style.display = 'block';
  }

  damageFrom(worldPos, amount) {
    this.vignetteAlpha = Math.min(1, this.vignetteAlpha + 0.25 + amount / 60);
    const ind = this.indicators[this.indCursor];
    this.indCursor = (this.indCursor + 1) % this.indicators.length;
    ind.active = true;
    ind.t = 1.6;
    ind.pos.copy(worldPos);
    ind.el.style.display = 'block';
  }

  setHealth(h) {
    const pct = Math.max(0, Math.min(100, h));
    this.healthFill.style.width = pct + '%';
    this.healthFill.classList.toggle('low', pct < 35);
    this.healthText.textContent = Math.ceil(pct);
    this.lowhp.style.opacity = pct < 60 ? ((60 - pct) / 60).toFixed(2) : '0';
  }

  setAmmo(name, mag, magSize, reserve, mode, id) {
    if (id !== this.gunShown) { this.gunShown = id; this.gunPic ||= $('gun-pic'); this.gunPic.style.setProperty('--gun', `url(${gunPic(id)})`); }
    this.weaponName.textContent = name;
    this.ammoMag.textContent = mag;
    this.ammoMag.classList.toggle('low', mag <= Math.ceil(magSize * 0.25));
    this.ammoReserve.textContent = reserve;
    this.fireMode.textContent = mode;
  }

  setPrompt(text) {
    if (text === this.promptText) return;
    this.promptText = text;
    this.prompt.innerHTML = signs(text);
    this.prompt.classList.toggle('hidden', !text);
  }

  setScore(you, enemy, limit) {
    this.scoreYou.textContent = you;
    this.scoreEnemy.textContent = enemy;
    this.scoreLimit.textContent = limit; const own = !!(this.game && this.game.modes && this.game.modes.obj && this.game.modes.obj.ownEnd); if (own !== this.noLimit) { this.noLimit = own; this.scoreLimit.parentNode.classList.toggle('hidden', own); }
    this.barYou.style.width = Math.min(100, (you / limit) * 100) + '%';
    this.barEnemy.style.width = Math.min(100, (enemy / limit) * 100) + '%';
  }

  // up: it counts what has gone by instead of what is left
  setTimer(sec, up) {
    const s = Math.max(0, up ? Math.floor(sec) : Math.ceil(sec));
    this.timer.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    this.timer.classList.toggle('low', !up && s <= 30);
  }

  setStreak(count, uavReady, mortarReady, uavActive) {
    this.pips(this.ksUav, count, this.uavAt); this.pips(this.ksMortar, count, this.mortarAt);
    this.ksUav.classList.toggle('ready', uavReady);
    this.ksUav.classList.toggle('active', uavActive);
    this.ksMortar.classList.toggle('ready', mortarReady);
  }

  // one mark per kill needed, lit as the streak grows
  pips(el, count, need) {
    const key = need * 100 + Math.min(count, need);
    if (el._pips === key) return;
    el._pips = key;
    el.querySelector('.ks-pips').innerHTML = Array.from({ length: need }, (_, i) => `<i${i < count ? ' class="on"' : ''}></i>`).join('');
  }

  setStreakReqs(uavAt, mortarAt) {
    this.uavAt = uavAt; this.mortarAt = mortarAt;
  }

  setTac(frac, visible) {
    this.tacBar.classList.toggle('hidden', !visible);
    this.tacFill.style.width = (frac * 100).toFixed(1) + '%';
  }

  setBreath(visible, frac) {
    this.breath.classList.toggle('hidden', !visible);
    if (visible) this.breath.style.setProperty('--breath', frac.toFixed(2));
  }

  notify(title, sub = '', dur = 2.6, cls = '') {
    this.bannerTitle.textContent = title; this.game.announcer?.banner(title);
    this.bannerSub.innerHTML = signs(sub);
    this.banner.className = 'banner show ' + cls;
    this.bannerTimer = dur;
  }

  medal(text, points) {
    const el = document.createElement('div');
    el.className = 'medal';
    el.innerHTML = `<span class="medal-pts">+${points}</span> ${text}`;
    this.medals.appendChild(el);
    setTimeout(() => el.remove(), 1900);
    while (this.medals.children.length > 4) this.medals.firstChild.remove();
  }

  feed(killer, victim, weapon, headshot, playerInvolved) {
    const row = document.createElement('div');
    const cls = { killer: ' mine', victim: ' died', ally: ' ally', enemy: ' died enemy' }[playerInvolved] || '';
    row.className = 'feed-row' + cls;
    const k = document.createElement('span');
    k.className = 'feed-killer';
    k.textContent = killer;
    const w = document.createElement('span');
    w.className = 'feed-weapon'; const gun = gunIdOf(weapon); if (gun) w.innerHTML = gunShape(gun); else w.innerHTML = signs(weapon);
    if (headshot) w.insertAdjacentHTML('beforeend', icon('headhunter', 'hs'));
    const v = document.createElement('span');
    v.className = 'feed-victim';
    v.textContent = victim;
    row.append(k, w, v);
    this.killfeed.prepend(row);
    setTimeout(() => row.remove(), 5200);
    while (this.killfeed.children.length > 5) this.killfeed.lastChild.remove();
  }

  // The wait after a death: who got you and how, how you are doing, what you come back with.
  showDeath(on, d = null) {
    this.deathScreen.classList.toggle('hidden', !on);
    document.body.classList.toggle('dead', on); 
    if (!on || !d) return;
    const text = (id, t) => { const el = document.getElementById(id); el.textContent = t; el.classList.toggle('hidden', !t); };
    const look = d.look || {}; document.getElementById('death-badge').innerHTML = badge(look.bg, 46); const box = document.querySelector('.dc-who'); box.style.cssText = cardCss(look.nc, 0.6); box.classList.toggle('dressed', !!(look.nc || look.bg)); text('death-how', d.how); this.deathKiller.textContent = d.killer; text('death-gun', d.gun);
    document.getElementById('death-facts').innerHTML = d.facts.map(([k, v, c]) => `<div${c ? ` class="${c}"` : ''}><b>${v}</b><span>${k}</span></div>`).join('');
    this.deathTotal = d.total;
  }
  replayBar(k, last) { const t = $('replay-tag'), i = t.querySelector('i'); if (i) i.style.transform = `scaleX(${Math.min(1, Math.max(0, k)).toFixed(3)})`; $('death-screen').classList.toggle('last', last); }
  killcam(name, gun) { const e = $('death-screen'), on = !!name; e.classList.toggle('replay', on); $('replay-tag').classList.toggle('on', on); $('replay-tag').innerHTML = ''; if (on) { const b = document.createElement('b'); b.textContent = 'KILL CAM'; const s = document.createElement('span'); const n = document.createElement('strong'); n.textContent = name; const u = document.createElement('i'); s.textContent = `${gun ? gun + ' · ' : ''}${this.game.isTouchUI() ? 'tap here to skip' : 'Space to skip'}`; $('replay-tag').append(b, n, s, u); } }
  deathTick(t) {
    const n = String(Math.max(1, Math.ceil(t))); if (this.deathTimer.textContent !== n) this.deathTimer.textContent = n;
    this.deathArc.style.strokeDashoffset = (131.9 * (1 - Math.max(0, t) / this.deathTotal)).toFixed(1);
  }
  // loadout buttons on the death screen; the numbers are the keys to press on a keyboard
  deathLoadouts(names, now, keys, pick) {
    const el = document.getElementById('death-loads'); el.innerHTML = '';
    names.forEach((n, i) => {
      const b = document.createElement('button'); b.className = i === now ? 'on' : ''; if (keys) { const k = document.createElement('kbd'); k.textContent = i + 1; b.append(k); }
      b.append(n); b.addEventListener('click', () => pick(i)); el.append(b);
    });
  }

  clearTransient() {
    this.killfeed.innerHTML = '';
    this.medals.innerHTML = '';
    for (const n of this.numbers) { n.active = false; n.el.style.display = 'none'; }
    for (const d of this.indicators) { d.active = false; d.el.style.display = 'none'; }
    this.vignetteAlpha = 0;
    this.vignette.style.opacity = '0';
    this.banner.className = 'banner';
    this.setPrompt('');
    this.uavPings.length = 0;
  }

  update(dt, camera, player) {
    if (this.hitTimer > 0) {
      this.hitTimer -= dt;
      if (this.hitTimer <= 0) this.hitmarker.classList.remove('show', 'kill', 'head');
    }
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.banner.classList.remove('show');
    }
    if (this.vignetteAlpha > 0) {
      this.vignetteAlpha = Math.max(0, this.vignetteAlpha - dt * 0.9);
      this.vignette.style.opacity = this.vignetteAlpha.toFixed(3);
    }
    const w = window.innerWidth, h = window.innerHeight;
    for (const n of this.numbers) {
      if (!n.active) continue;
      n.t += dt;
      if (n.t > 0.9) { n.active = false; n.el.style.display = 'none'; continue; }
      this._v.copy(n.pos);
      this._v.y += n.t * 0.6;
      this._v.project(camera);
      if (this._v.z > 1) { n.el.style.display = 'none'; continue; }
      n.el.style.display = 'block';
      const x = (this._v.x * 0.5 + 0.5) * w, y = (-this._v.y * 0.5 + 0.5) * h;
      n.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%) scale(${(1.15 - n.t * 0.3).toFixed(2)})`;
      n.el.style.opacity = (1 - Math.max(0, n.t - 0.5) / 0.4).toFixed(2);
    }
    for (const d of this.indicators) {
      if (!d.active) continue;
      d.t -= dt;
      if (d.t <= 0) { d.active = false; d.el.style.display = 'none'; continue; }
      const dx = d.pos.x - player.pos.x, dz = d.pos.z - player.pos.z;
      const worldAng = Math.atan2(-dx, -dz);
      const rel = player.yaw - worldAng;
      d.el.style.transform = `rotate(${rel.toFixed(3)}rad)`;
      d.el.style.opacity = Math.min(1, d.t).toFixed(2);
    }
    if (this.game.settings.showFps) {
      this.fpsAcc += dt; this.fpsFrames++;
      if (this.fpsAcc >= 0.5) {
        this.fps.textContent = `${Math.round(this.fpsFrames / this.fpsAcc)} FPS`;
        this.fpsAcc = 0; this.fpsFrames = 0;
      }
    }
    this.fps.classList.toggle('hidden', !this.game.settings.showFps);
  }
}

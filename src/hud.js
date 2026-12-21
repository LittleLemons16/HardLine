// DOM/Canvas tactical HUD: crosshair, hitmarkers, damage numbers,
// directional damage, killfeed, minimap with UAV sweep, banners, medals.
import * as THREE from 'three';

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
    this.streakCount = $('streak-count');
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
    this.indCursor = 0;
    this._v = new THREE.Vector3();
  }

  show(on) { this.root.classList.toggle('hidden', !on); }

  buildMinimap(rects, bounds) {
    this.mapScale = 4; // px per meter on the offscreen canvas
    const pad = 4;
    const w = (bounds.maxX - bounds.minX + pad * 2) * this.mapScale;
    const h = (bounds.maxZ - bounds.minZ + pad * 2) * this.mapScale;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    this.mapOrigin = { x: bounds.minX - pad, z: bounds.minZ - pad };
    g.fillStyle = 'rgba(28,34,30,0.92)';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,0.05)';
    for (let x = 0; x < w; x += 20) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (let y = 0; y < h; y += 20) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    const sorted = [...rects].sort((a, b) => a.h - b.h);
    for (const r of sorted) {
      const shade = Math.min(1, 0.35 + r.h * 0.11);
      const base = r.type === 'container' ? [150, 158, 150] : r.type === 'ramp' ? [120, 120, 100] : [175, 175, 170];
      g.fillStyle = `rgba(${base[0] * shade | 0},${base[1] * shade | 0},${base[2] * shade | 0},0.95)`;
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
    g.beginPath();
    g.arc(S / 2, S / 2, S / 2 - 2, 0, Math.PI * 2);
    g.clip();
    g.fillStyle = '#121614';
    g.fillRect(0, 0, S, S);
    g.translate(S / 2, S / 2);
    g.rotate(player.yaw);
    g.scale(zoom, zoom);
    const px = (player.pos.x - this.mapOrigin.x) * this.mapScale;
    const pz = (player.pos.z - this.mapOrigin.z) * this.mapScale;
    if (this.mapImage) g.drawImage(this.mapImage, -px, -pz);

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
      if (b.alive && b.team === 'red' && now - b.lastShotTime < 1.5) dot(b.pos.x, b.pos.z, 1 - (now - b.lastShotTime) / 1.5);
    }
    // teammates are always visible
    g.fillStyle = '#5fd0ff';
    for (const b of bots) if (b.alive && b.team === 'blue') dot(b.pos.x, b.pos.z, 1, 3);
    g.globalAlpha = 1;
    g.restore();

    // UAV sweep line
    if (uavActive) {
      g.save();
      g.translate(S / 2, S / 2);
      g.rotate((now * 2.4) % (Math.PI * 2));
      const grd = g.createLinearGradient(0, 0, S / 2, 0);
      grd.addColorStop(0, 'rgba(80,255,140,0.0)');
      grd.addColorStop(1, 'rgba(80,255,140,0.45)');
      g.strokeStyle = grd;
      g.lineWidth = 2 * dpr;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(S / 2, 0); g.stroke();
      g.restore();
    }
    // player arrow
    g.save();
    g.translate(S / 2, S / 2);
    g.fillStyle = '#ffd34d';
    g.beginPath();
    const a = 7 * dpr;
    g.moveTo(0, -a); g.lineTo(a * 0.7, a * 0.8); g.lineTo(0, a * 0.4); g.lineTo(-a * 0.7, a * 0.8);
    g.closePath(); g.fill();
    g.restore();
    g.strokeStyle = 'rgba(255,255,255,0.35)';
    g.lineWidth = 2 * dpr;
    g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 2, 0, Math.PI * 2); g.stroke();
    // north marker
    g.save();
    g.translate(S / 2, S / 2);
    g.rotate(player.yaw);
    g.fillStyle = 'rgba(255,255,255,0.8)';
    g.font = `${10 * dpr}px sans-serif`;
    g.textAlign = 'center';
    g.fillText('N', 0, -S / 2 + 13 * dpr);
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

  setAmmo(name, mag, magSize, reserve, mode) {
    this.weaponName.textContent = name;
    this.ammoMag.textContent = mag;
    this.ammoMag.classList.toggle('low', mag <= Math.ceil(magSize * 0.25));
    this.ammoReserve.textContent = reserve;
    this.fireMode.textContent = mode;
  }

  setPrompt(text) {
    if (text === this.promptText) return;
    this.promptText = text;
    this.prompt.textContent = text;
    this.prompt.classList.toggle('hidden', !text);
  }

  setScore(you, enemy, limit) {
    this.scoreYou.textContent = you;
    this.scoreEnemy.textContent = enemy;
    this.scoreLimit.textContent = limit;
    this.barYou.style.width = Math.min(100, (you / limit) * 100) + '%';
    this.barEnemy.style.width = Math.min(100, (enemy / limit) * 100) + '%';
  }

  setTimer(sec) {
    const s = Math.max(0, Math.ceil(sec));
    this.timer.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    this.timer.classList.toggle('low', s <= 30);
  }

  setStreak(count, uavReady, mortarReady, uavActive) {
    this.streakCount.textContent = count;
    this.ksUav.classList.toggle('ready', uavReady);
    this.ksUav.classList.toggle('active', uavActive);
    this.ksUav.classList.toggle('earned', count >= this.uavAt || uavActive);
    this.ksMortar.classList.toggle('ready', mortarReady);
    this.ksMortar.classList.toggle('earned', count >= this.mortarAt || mortarReady);
  }

  setStreakReqs(uavAt, mortarAt) {
    this.uavAt = uavAt; this.mortarAt = mortarAt;
    this.ksUav.querySelector('.ks-req').textContent = uavAt;
    this.ksMortar.querySelector('.ks-req').textContent = mortarAt;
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
    this.bannerTitle.textContent = title;
    this.bannerSub.textContent = sub;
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
    w.className = 'feed-weapon';
    w.textContent = `[${weapon}]${headshot ? ' ✜' : ''}`;
    const v = document.createElement('span');
    v.className = 'feed-victim';
    v.textContent = victim;
    row.append(k, w, v);
    this.killfeed.prepend(row);
    setTimeout(() => row.remove(), 5200);
    while (this.killfeed.children.length > 5) this.killfeed.lastChild.remove();
  }

  showDeath(on, killer = '', time = 0) {
    this.deathScreen.classList.toggle('hidden', !on);
    if (on) {
      this.deathKiller.textContent = killer;
      this.deathTimer.textContent = time > 0 ? `Redeploying in ${time.toFixed(1)}s` : 'Redeploying…';
    }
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

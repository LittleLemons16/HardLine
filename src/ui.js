// Menus: loadout / match setup, settings panels, pause and game-over screens.
import { Net } from './net.js';
import { MODES, MODE_ORDER } from './modes.js';
import { GUNS, SLOTS, ATTACHMENTS, CAMOS, slotDefault, attachmentCount, computeStats } from './weapondata.js';
import { DIFFICULTY } from './ai.js';
import { DEFAULT_SETTINGS } from './main.js';
import { MAPS, MAP_ORDER } from './maps.js';
import { Gunsmith } from './gunsmith.js';
import { PERKS, PERK_TIERS, MAX_LEVEL, rankName, unlockLevel, unlocksAt } from './progression.js';

const $ = (id) => document.getElementById(id);

const SETTINGS_GROUPS = ['Controls', 'Display', 'Crosshair', 'HUD', 'View', 'Audio', 'Touch', 'Game'];
const COLOR_OPTS = [['#ffffff', 'White'], ['#7dff7a', 'Green'], ['#6fe6ff', 'Cyan'], ['#ffd34d', 'Yellow'], ['#ff5a4a', 'Red'], ['#ff7ad9', 'Pink']];
const SETTINGS_SCHEMA = [
  { group: 'Controls', key: 'hudMode', label: 'Control HUD', type: 'select', options: [['auto', 'Auto-detect'], ['pc', 'PC — Mouse & Keyboard'], ['mobile', 'Mobile — Touch Controls']] },
  { group: 'Controls', key: 'sens', label: 'Mouse Sensitivity', type: 'range', min: 1, max: 10, step: 0.1 },
  { group: 'Controls', key: 'adsSens', label: 'ADS Sensitivity Multiplier', type: 'range', min: 0.3, max: 1.5, step: 0.05 },
  { group: 'Controls', key: 'touchSens', label: 'Touch Look Sensitivity', type: 'range', min: 0.3, max: 3, step: 0.05 },
  { group: 'Controls', key: 'adsToggle', label: 'Toggle Aim (right-click) instead of Hold', type: 'toggle' },
  { group: 'Controls', key: 'autoTac', label: 'Auto Tactical Sprint', type: 'toggle' },
  { group: 'Controls', key: 'toggleSprint', label: 'Toggle Sprint (PC)', type: 'toggle' },
  { group: 'Controls', key: 'invertY', label: 'Invert Look Y', type: 'toggle' },
  { group: 'Display', key: 'autoFullscreen', label: 'Fullscreen on Click / Tap', type: 'toggle' },
  { group: 'Display', key: 'fov', label: 'Field of View', type: 'range', min: 65, max: 105, step: 1 },
  { group: 'Display', key: 'brightness', label: 'Brightness', type: 'range', min: 0.7, max: 1.4, step: 0.05 },
  { group: 'Display', key: 'colorblind', label: 'Colorblind Team Colors', type: 'select', options: [['off', 'Off'], ['deut', 'Red-Green (blue / orange)'], ['trit', 'Blue-Yellow (teal / pink)']] },
  { group: 'Display', key: 'showFps', label: 'Show FPS Counter', type: 'toggle' },
  { group: 'Crosshair', key: 'crosshairStyle', label: 'Style', type: 'select', options: [['cross', 'Cross'], ['tee', 'T-Shape'], ['circle', 'Circle'], ['dot', 'Dot only']] },
  { group: 'Crosshair', key: 'crosshairColor', label: 'Color', type: 'select', options: COLOR_OPTS },
  { group: 'Crosshair', key: 'crosshairSize', label: 'Size', type: 'range', min: 0.6, max: 2, step: 0.05 },
  { group: 'Crosshair', key: 'crosshairOpacity', label: 'Opacity', type: 'range', min: 0.2, max: 1, step: 0.05 },
  { group: 'Crosshair', key: 'crosshairDot', label: 'Center Dot', type: 'toggle' },
  { group: 'HUD', key: 'showMinimap', label: 'Show Minimap', type: 'toggle' },
  { group: 'HUD', key: 'showKillfeed', label: 'Show Kill Feed', type: 'toggle' },
  { group: 'HUD', key: 'showNames', label: 'Show Teammate Names', type: 'toggle' },
  { group: 'HUD', key: 'damageNumbers', label: 'Floating Damage Numbers', type: 'toggle' },
  { group: 'HUD', key: 'tracerColor', label: 'Your Tracer Color', type: 'select', options: [['default', 'Default (amber)'], ['red', 'Red'], ['green', 'Green'], ['cyan', 'Cyan'], ['purple', 'Purple'], ['white', 'White']] },
  { group: 'View', key: 'viewScale', label: 'Weapon Size', type: 'range', min: 0.6, max: 1.1, step: 0.05 },
  { group: 'View', key: 'viewX', label: 'Weapon Offset — Left / Right', type: 'range', min: -0.08, max: 0.08, step: 0.005 },
  { group: 'View', key: 'viewY', label: 'Weapon Offset — Down / Up', type: 'range', min: -0.06, max: 0.06, step: 0.005 },
  { group: 'View', key: 'viewZ', label: 'Weapon Offset — Back / Forward', type: 'range', min: -0.1, max: 0.1, step: 0.005 },
  { group: 'View', key: 'weaponSway', label: 'Weapon Sway & Bob', type: 'range', min: 0, max: 1.5, step: 0.05 },
  { group: 'View', key: 'headBob', label: 'Camera Head Bob', type: 'range', min: 0, max: 1.5, step: 0.05 },
  { group: 'View', key: 'screenShake', label: 'Screen Shake', type: 'range', min: 0, max: 1.5, step: 0.05 },
  { group: 'View', key: 'fovKick', label: 'Sprint FOV Kick', type: 'range', min: 0, max: 2, step: 0.1 },
  { group: 'Audio', key: 'volume', label: 'Master Volume', type: 'range', min: 0, max: 1, step: 0.05 },
  { group: 'Audio', key: 'footstepVol', label: 'Footstep Volume', type: 'range', min: 0, max: 2, step: 0.1 },
  { group: 'Audio', key: 'hitSounds', label: 'Hit Marker Sounds', type: 'toggle' },
  { group: 'Touch', key: 'btnOpacity', label: 'Touch Button Opacity', type: 'range', min: 0.15, max: 1, step: 0.05 },
  { group: 'Touch', key: 'btnScale', label: 'Touch Button Scale', type: 'range', min: 0.7, max: 1.4, step: 0.05 },
  { group: 'Touch', type: 'button', action: 'hudEditor', label: 'Customize Touch Layout' },
  { group: 'Game', key: 'unlockAll', label: 'Unlock Everything (skip leveling)', type: 'toggle' },
  { group: 'Game', type: 'button', action: 'resetSettings', label: 'Reset All Settings to Default' }
];

export class UI {
  constructor(game) {
    this.game = game;
    this.menu = $('menu');
    this.pauseEl = $('pause');
    this.over = $('gameover');
    this.gunsmith = new Gunsmith(this);
    this.setupUpdateCheck();
    this.buildLoadout();
    this.buildMatchOptions();
    this.renderSettings($('menu-settings'));
    this.renderSettings($('pause-settings'));
    this.renderProgress();
    $('btn-progress').addEventListener('click', () => { this.click(); this.showRoadmap(); });
    $('progress-close').addEventListener('click', () => { this.click(); $('progress').classList.add('hidden'); });

    $('btn-deploy').addEventListener('click', () => { this.click(); this.game.startMatch(); });
    $('btn-resume').addEventListener('click', () => { this.click(); this.game.resume(); });
    $('btn-quit').addEventListener('click', () => { this.click(); this.game.quitToMenu(); });
    $('btn-again').addEventListener('click', () => { this.click(); this.game.startMatch(); });
    $('btn-menu').addEventListener('click', () => { this.click(); this.game.quitToMenu(); });
    $('btn-hud-toggle').addEventListener('click', () => {
      this.click();
      const s = this.game.settings;
      s.hudMode = this.game.isTouchUI() ? 'pc' : 'mobile';
      this.game.applySettings();
      this.renderSettings($('pause-settings'));
      this.renderSettings($('menu-settings'));
      this.updateHudToggleLabel();
    });
    document.querySelectorAll('.mtab').forEach((b) => b.addEventListener('click', () => { this.click(); this.setTab(b.dataset.tab); }));
    this.setupOnline();
    this.setupSocial();
    // keyboard shortcut to resume from pause
    window.addEventListener('keydown', (e) => {
      if (this.game.state === 'paused' && (e.code === 'Enter')) this.game.resume();
    });
  }

  click() { this.game.audio.init(); this.game.audio.uiClick(); }

  buildLoadout() {
    $('loadout-primary').addEventListener('click', () => { this.click(); this.gunsmith.open(0); });
    $('loadout-secondary').addEventListener('click', () => { this.click(); this.gunsmith.open(1); });
    $('btn-gunsmith').addEventListener('click', () => { this.click(); this.gunsmith.open(0); });
    this.renderLoadout();
  }

  // Rank card, perk picker and the lock state of the map cards.
  renderProgress() {
    const pr = this.game.profile, info = pr.info;
    const up = pr.upcoming(2).map((u) => `${u.label} (LV ${u.level})`).join(' · ');
    const pct = info.need ? Math.round((info.into / info.need) * 100) : 100;
    $('rank-card').innerHTML = `<div class="rank-badge"><div><b>${info.level}</b><span>LEVEL</span></div></div>
      <div class="rank-info"><div class="rank-name">${rankName(info.level)}${pr.all ? ' · ALL UNLOCKED' : ''}</div>
      <div class="rank-xp"><i style="width:${pct}%"></i></div>
      <div class="rank-sub">${info.need ? `${info.into.toLocaleString()} / ${info.need.toLocaleString()} XP` : 'MAX LEVEL'}${up && !pr.all ? ' · NEXT: ' + up : ''}</div></div>`;
    this.renderPerks();
    if ($('opt-map').children.length) this.buildMatchOptions();
  }

  renderPerks() {
    const g = this.game, s = g.settings, pr = g.profile;
    g.loadoutBuilds();
    const wrap = $('perk-panel');
    wrap.innerHTML = '';
    const desc = document.createElement('div');
    desc.className = 'perk-desc';
    const showDesc = (id) => { desc.textContent = id ? PERKS[id].desc : 'Pick one perk in each tier. They apply from your next deployment.'; };
    PERK_TIERS.forEach((tier, ti) => {
      const box = document.createElement('div');
      box.className = 'perk-tier';
      box.innerHTML = `<div class="perk-tier-name">${tier.name} · ${tier.sub}</div>`;
      const row = document.createElement('div');
      row.className = 'perk-row';
      for (const [id, p] of Object.entries(PERKS)) {
        if (p.tier !== ti) continue;
        const locked = !pr.isUnlocked('perk', id);
        const b = document.createElement('button');
        b.className = 'perk-btn' + (s.perks[ti] === id ? ' selected' : '') + (locked ? ' locked' : '');
        b.innerHTML = `<span class="pi">${p.icon}</span><span class="pn">${p.name}</span>${locked ? `<span class="lv">LV ${p.level}</span>` : ''}`;
        b.addEventListener('mouseenter', () => showDesc(id));
        b.addEventListener('mouseleave', () => showDesc(null));
        b.addEventListener('click', () => {
          this.click();
          showDesc(id);
          if (locked) return;
          s.perks[ti] = s.perks[ti] === id ? null : id;
          g.saveSettings();
          this.renderPerks();
        });
        row.appendChild(b);
      }
      box.appendChild(row);
      wrap.appendChild(box);
    });
    showDesc(null);
    wrap.appendChild(desc);
    $('perk-note').textContent = `${s.perks.filter(Boolean).length}/3 equipped`;
  }

  showRoadmap() {
    const pr = this.game.profile;
    $('progress-sub').textContent = `You are level ${pr.level} of ${MAX_LEVEL}${pr.all ? ' · everything is unlocked' : ''}`;
    let html = '';
    for (let l = 1; l <= MAX_LEVEL; l++) {
      const list = unlocksAt(l);
      if (!list.length) continue;
      const cls = pr.level > l ? 'done' : pr.level === l ? 'now' : '';
      html += `<div class="pr-row ${cls}"><span class="pl">LV ${l}</span><span class="pu">${list.map((u) => `${u.label} <small style="opacity:.55">${u.tag}</small>`).join(' · ')}</span></div>`;
    }
    $('progress-list').innerHTML = html;
    $('progress').classList.remove('hidden');
    const now = $('progress-list').querySelector('.now');
    if (now) now.scrollIntoView({ block: 'center' });
  }

  renderLoadout() {
    const [pb, sb] = this.game.loadoutBuilds();
    this.renderLoadoutCard($('loadout-primary'), pb);
    this.renderLoadoutCard($('loadout-secondary'), sb);
  }

  renderLoadoutCard(el, build) {
    const g = GUNS[build.id];
    const d = computeStats(build);
    const parts = [];
    for (const [slot] of SLOTS) {
      const v = build.att[slot];
      if (v && v !== slotDefault(g, slot)) parts.push(ATTACHMENTS[slot][v].name);
    }
    if (build.camo !== 'none') parts.push(CAMOS[build.camo].name + ' camo');
    const keys = [['damage', 'Damage'], ['rate', 'Rate'], ['range', 'Range'], ['control', 'Control'], ['mobility', 'Mobility'], ['handling', 'Handling']];
    const bars = keys.map(([k, label]) => `<div class="stat"><span>${label}</span><div class="bar"><i style="width:${Math.round(d.stats[k] * 100)}%"></i></div></div>`).join('');
    el.innerHTML = `<div class="lc-top"><span class="lc-name">${g.name}</span><span class="lc-type">${g.type} · ${d.mag} RND · ${d.mode}</span></div>
      <div class="lc-att">${parts.length ? `<b>${attachmentCount(build)}/5</b> · ${parts.join(' · ')}` : 'Factory configuration — tap to customize'}</div><div class="stats">${bars}</div>`;
  }

  buildMatchOptions() {
    const seg = (containerId, key, options) => {
      const el = $(containerId);
      el.innerHTML = '';
      for (const [val, label] of options) {
        const b = document.createElement('button');
        b.className = 'seg-btn';
        b.textContent = label;
        b.dataset.val = String(val);
        b.addEventListener('click', () => {
          this.click();
          this.game.settings[key] = val;
          this.game.saveSettings();
          el.querySelectorAll('.seg-btn').forEach((x) => x.classList.toggle('selected', x.dataset.val === String(val)));
        });
        if (String(this.game.settings[key]) === String(val)) b.classList.add('selected');
        el.appendChild(b);
      }
    };
    seg('opt-mode', 'mode', MODE_ORDER.map((id) => [id, MODES[id].short]));
    const mdesc = () => { const m = MODES[this.game.settings.mode] || MODES.tdm; $('mode-desc').textContent = m.name + ' — ' + m.desc; };
    $('opt-mode').addEventListener('click', mdesc);
    mdesc();
    seg('opt-difficulty', 'difficulty', Object.entries(DIFFICULTY).map(([k, v]) => [k, v.label]));
    seg('opt-team', 'teamSize', [[1, '1v1'], [2, '2v2'], [3, '3v3'], [4, '4v4'], [6, '6v6'], [8, '8v8']]);
    const label = () => { const n = this.game.settings.teamSize; $('team-size-label').textContent = n > 1 ? `you + ${n - 1} bot${n > 2 ? 's' : ''} vs ${n} enemies` : 'you vs 1 enemy'; };
    $('opt-team').onclick = label;
    label();
    const maps = $('opt-map');
    maps.innerHTML = '';
    for (const id of MAP_ORDER) {
      const m = MAPS[id];
      const th = m.theme;
      const hex = (c) => '#' + c.toString(16).padStart(6, '0');
      const b = document.createElement('button');
      const need = unlockLevel('map', id);
      const locked = !this.game.profile.isUnlocked('map', id);
      b.className = 'map-card' + (this.game.settings.map === id ? ' selected' : '') + (locked ? ' locked' : '');
      b.style.background = `linear-gradient(160deg, ${hex(th.skyTop)} 0%, ${hex(th.skyMid)} 55%, ${hex(th.fog)} 100%)`;
      b.innerHTML = `<b>${m.name.toUpperCase()}</b><span>${locked ? '🔒 UNLOCKS AT LEVEL ' + need : m.desc}</span>`;
      b.addEventListener('click', () => {
        if (locked) { this.click(); return; }
        this.click();
        this.game.settings.map = id;
        this.game.saveSettings();
        this.game.loadMap(id);
        maps.querySelectorAll('.map-card').forEach((x) => x.classList.toggle('selected', x === b));
      });
      maps.appendChild(b);
    }
    seg('opt-score', 'scoreLimit', [[20, '20'], [30, '30'], [50, '50']]);
  }

  renderSettings(container) {
    const s = this.game.settings;
    const groups = SETTINGS_GROUPS.filter((g) => SETTINGS_SCHEMA.some((i) => i.group === g));
    const id = container.id;
    this.setGroup = this.setGroup || {};
    if (!groups.includes(this.setGroup[id])) this.setGroup[id] = groups[0];
    container.innerHTML = '';
    const bar = document.createElement('div');
    bar.className = 'set-tabs';
    const body = document.createElement('div');
    body.className = 'set-body';
    container.append(bar, body);
    const draw = () => {
      bar.innerHTML = '';
      for (const g of groups) {
        const b = document.createElement('button');
        b.className = 'set-tab' + (g === this.setGroup[id] ? ' on' : '');
        b.textContent = g.toUpperCase();
        b.addEventListener('click', () => { this.click(); this.setGroup[id] = g; draw(); });
        bar.appendChild(b);
      }
      body.innerHTML = '';
      for (const item of SETTINGS_SCHEMA) if (item.group === this.setGroup[id]) body.appendChild(this.settingRow(item, s));
    };
    draw();
  }

  settingRow(item, s) {
    if (item.type === 'button') {
      const b = document.createElement('button');
      b.className = 'ghost-btn set-btn-row';
      b.textContent = item.label.toUpperCase() + ' ▸';
      b.addEventListener('click', () => { this.click(); if (item.action === 'resetSettings') this.resetSettings(); else this.openHudEditor(); });
      return b;
    }
    const row = document.createElement('label');
    row.className = 'set-row';
    const name = document.createElement('span');
    name.className = 'set-label';
    name.textContent = item.label;
    row.appendChild(name);
    let input;
    if (item.type === 'range') {
      input = document.createElement('input');
      input.type = 'range';
      input.min = item.min; input.max = item.max; input.step = item.step;
      input.value = s[item.key];
      const val = document.createElement('span');
      val.className = 'set-val';
      val.textContent = Number(s[item.key]).toFixed(item.step < 1 ? 2 : 0);
      input.addEventListener('input', () => {
        s[item.key] = parseFloat(input.value);
        val.textContent = Number(s[item.key]).toFixed(item.step < 1 ? 2 : 0);
        this.game.applySettings();
      });
      row.appendChild(input);
      row.appendChild(val);
    } else if (item.type === 'toggle') {
      input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = !!s[item.key];
      input.addEventListener('change', () => { s[item.key] = input.checked; this.game.applySettings(); if (item.key === 'unlockAll') this.renderProgress(); });
      row.appendChild(input);
    } else {
      input = document.createElement('select');
      for (const [v, l] of item.options) {
        const o = document.createElement('option');
        o.value = v; o.textContent = l;
        if (s[item.key] === v) o.selected = true;
        input.appendChild(o);
      }
      input.addEventListener('change', () => { s[item.key] = input.value; this.game.applySettings(); this.updateHudToggleLabel(); });
      row.appendChild(input);
    }
    return row;
  }

  resetSettings() {
    const s = this.game.settings;
    for (const item of SETTINGS_SCHEMA) if (item.key && item.key !== 'unlockAll' && item.key in DEFAULT_SETTINGS) s[item.key] = DEFAULT_SETTINGS[item.key];
    s.hudLayout = {};
    this.game.applySettings();
    this.renderSettings($('menu-settings'));
    this.renderSettings($('pause-settings'));
    this.updateHudToggleLabel();
  }

  // ---------------- update notice ----------------
  // Looks for a newer build (a different hashed script name in index.html) and, only while
  // the main menu is showing, offers a banner that reloads the page.
  setupUpdateCheck() {
    const banner = $('update-banner');
    const cur = [...document.scripts].map((s) => (s.src.match(/assets\/([^/]+\.js)/) || [])[1]).find(Boolean);
    this.updateReady = false;
    banner.addEventListener('click', () => location.reload());
    const check = async () => {
      if (!cur || this.updateReady) return;
      try {
        const res = await fetch(location.pathname + '?v=' + Date.now(), { cache: 'no-store' });
        if (!res.ok) return;
        const m = (await res.text()).match(/assets\/([^"'/]+\.js)/);
        if (m && m[1] !== cur) this.updateReady = true;
      } catch (e) { /* offline or blocked: try again later */ }
    };
    setInterval(check, 60000);
    setTimeout(check, 8000);
    setInterval(() => {
      const show = this.updateReady && this.game.state === 'menu';
      banner.classList.toggle('hidden', !show);
    }, 500);
  }

  // ---------------- Touch HUD editor ----------------
  setupHudEditor() {
    this.he = { open: false, layout: {}, saved: null, sel: null, drag: null };
    const root = $('touch-ui');
    const size = $('he-size');
    const sync = () => {
      const c = this.he.sel && this.he.layout[this.he.sel.id];
      size.disabled = !this.he.sel;
      size.value = c ? c.s : 1;
      $('he-size-val').textContent = this.he.sel ? Math.round((c ? c.s : 1) * 100) + '%' : '—';
      root.querySelectorAll('.tbtn').forEach((b) => b.classList.toggle('sel', b === this.he.sel));
    };
    this.heSync = sync;
    // Make sure a button has a stored entry (starting from where it sits now).
    const ensure = (el) => {
      let c = this.he.layout[el.id];
      if (!c) {
        const r = el.getBoundingClientRect();
        c = this.he.layout[el.id] = { x: (r.left + r.width / 2) / innerWidth, y: (r.top + r.height / 2) / innerHeight, s: 1 };
      }
      return c;
    };
    root.querySelectorAll('.tbtn').forEach((el) => {
      el.addEventListener('pointerdown', (e) => {
        if (!this.he.open) return;
        e.preventDefault();
        const c = ensure(el);
        this.game.applyHudLayout(this.he.layout);
        this.he.sel = el;
        this.he.drag = { el, id: e.pointerId, dx: e.clientX / innerWidth - c.x, dy: e.clientY / innerHeight - c.y };
        el.setPointerCapture(e.pointerId);
        sync();
      });
      el.addEventListener('pointermove', (e) => {
        const d = this.he.drag;
        if (!d || d.el !== el || d.id !== e.pointerId) return;
        const c = this.he.layout[el.id];
        c.x = Math.max(0.03, Math.min(0.97, e.clientX / innerWidth - d.dx));
        c.y = Math.max(0.1, Math.min(0.97, e.clientY / innerHeight - d.dy));
        this.game.applyHudLayout(this.he.layout);
      });
      const up = (e) => { if (this.he.drag && this.he.drag.id === e.pointerId) this.he.drag = null; };
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
    });
    size.addEventListener('input', () => {
      if (!this.he.sel) return;
      ensure(this.he.sel).s = parseFloat(size.value);
      this.game.applyHudLayout(this.he.layout);
      sync();
    });
    $('he-reset-one').addEventListener('click', () => {
      if (!this.he.sel) return;
      delete this.he.layout[this.he.sel.id];
      this.game.applyHudLayout(this.he.layout);
      sync();
    });
    $('he-reset').addEventListener('click', () => {
      this.he.layout = {};
      this.game.applyHudLayout(this.he.layout);
      sync();
    });
    $('he-cancel').addEventListener('click', () => this.closeHudEditor(false));
    $('he-done').addEventListener('click', () => this.closeHudEditor(true));
  }

  openHudEditor() {
    if (!this.he) this.setupHudEditor();
    const root = $('touch-ui');
    const he = this.he;
    he.open = true;
    he.saved = JSON.parse(JSON.stringify(this.game.settings.hudLayout || {}));
    he.layout = JSON.parse(JSON.stringify(he.saved));
    he.sel = null;
    he.wasHidden = root.classList.contains('hidden');
    root.classList.remove('hidden');
    root.classList.add('editing');
    this.game.controls.editing = true;
    $('hud-editor').classList.remove('hidden');
    this.game.applyHudLayout(he.layout);
    this.heSync();
  }

  closeHudEditor(save) {
    const he = this.he;
    if (!he || !he.open) return;
    he.open = false;
    const root = $('touch-ui');
    root.classList.remove('editing');
    if (he.wasHidden) root.classList.add('hidden');
    this.game.controls.editing = false;
    $('hud-editor').classList.add('hidden');
    this.game.settings.hudLayout = save ? he.layout : he.saved;
    this.game.applyHudLayout();
    if (save) this.game.saveSettings();
    root.querySelectorAll('.tbtn').forEach((b) => b.classList.remove('sel'));
  }

  updateHudToggleLabel() {
    $('btn-hud-toggle').textContent = this.game.isTouchUI() ? 'Switch to PC HUD' : 'Switch to Mobile HUD';
  }

  hideAll() {
    this.menu.classList.add('hidden');
    this.pauseEl.classList.add('hidden');
    this.over.classList.add('hidden');
  }

  setTab(t) {
    this.tab = t;
    document.querySelectorAll('.mtab').forEach((b) => b.classList.toggle('on', b.dataset.tab === t));
    document.querySelectorAll('.tabpane').forEach((p) => p.classList.toggle('hidden', p.id !== 'tab-' + t));
  }

  // ---------------- account & friends ----------------
  setupSocial() {
    const acc = () => this.game.account;
    $('acc-save').addEventListener('click', async () => {
      this.click();
      $('acc-msg').textContent = 'Saving…';
      const err = await acc().setName($('acc-name').value);
      $('acc-msg').textContent = err || 'Callsign saved.';
      $('acc-msg').className = 'acc-msg ' + (err ? 'bad' : 'ok');
    });
    $('acc-cloud').addEventListener('change', (e) => { this.click(); acc().setCloud(e.target.checked); });
    const search = async () => {
      this.click();
      const box = $('fr-results');
      box.textContent = 'Searching…';
      const res = await acc().search($('fr-search').value);
      box.innerHTML = '';
      if (!res.length) { box.textContent = acc().cloudAvailable ? 'No players found.' : 'Friends need a signed-in viewer of the shared page.'; return; }
      for (const p of res) {
        const row = document.createElement('div');
        row.className = 'fr-row';
        const sent = (acc().sent || []).some((r) => r.to === p.uid) || acc().friends.includes(p.uid);
        row.innerHTML = '<b></b><i></i>';
        row.querySelector('b').textContent = p.name;
        row.querySelector('i').textContent = 'LV ' + p.level;
        const btn = document.createElement('button');
        btn.className = 'ghost-btn small';
        btn.textContent = sent ? 'ADDED' : 'ADD';
        btn.disabled = sent;
        btn.addEventListener('click', async () => { this.click(); const err = await acc().addFriend(p); btn.textContent = err || 'SENT'; btn.disabled = true; });
        row.appendChild(btn);
        box.appendChild(row);
      }
    };
    $('fr-go').addEventListener('click', search);
    $('fr-search').addEventListener('keydown', (e) => { if (e.key === 'Enter') search(); });
    $('invite-dismiss').addEventListener('click', () => $('invite-toast').classList.add('hidden'));
    $('invite-join').addEventListener('click', async () => {
      const i = this.pendingInvite;
      $('invite-toast').classList.add('hidden');
      if (!i) return;
      const net = this.game.net;
      this.game.quitToMenu();
      this.showOnline();
      await net.join(i.code, acc().name || 'Player', false);
      net.lobbyOpen = true;
      this.renderOnline();
    });
    this.renderSocial();
  }

  showInvite(i) {
    this.pendingInvite = i;
    $('invite-text').textContent = `${i.from} invited you to their lobby (room ${i.code.toUpperCase()}).`;
    $('invite-toast').classList.remove('hidden');
    this.game.audio.init(); this.game.audio.radio();
    clearTimeout(this.inviteT);
    this.inviteT = setTimeout(() => $('invite-toast').classList.add('hidden'), 30000);
  }

  afterCloudLoad() {
    this.game.applySettings();
    this.renderLoadout(); this.buildMatchOptions(); this.renderProgress(); this.renderSettings($('menu-settings'));
  }

  renderSocial() {
    const a = this.game.account;
    if (!a || !$('acc-status')) return;
    const nm = $('acc-name');
    if (document.activeElement !== nm && !nm.value) nm.value = a.name;
    const cloud = $('acc-cloud');
    cloud.checked = a.data.cloud && a.cloudAvailable;
    cloud.disabled = !a.cloudAvailable;
    $('acc-status').textContent = a.status;
    const info = this.game.profile.info;
    $('acc-card').textContent = `${a.name || 'Unnamed'} · Level ${info.level} · ${this.game.profile.data.kills} kills · ${this.game.profile.data.wins} wins`;
    const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    // requests
    const rq = $('fr-requests');
    rq.innerHTML = '';
    for (const r of a.incoming) {
      const row = document.createElement('div');
      row.className = 'fr-row req';
      row.innerHTML = `<b>${esc(r.fromName || 'Player')}</b><i>wants to be friends</i>`;
      const ok = document.createElement('button'); ok.className = 'primary-btn small'; ok.textContent = 'ACCEPT';
      ok.addEventListener('click', () => { this.click(); a.acceptRequest(r); });
      const no = document.createElement('button'); no.className = 'ghost-btn small'; no.textContent = 'DECLINE';
      no.addEventListener('click', () => { this.click(); a.declineRequest(r); });
      row.append(ok, no);
      rq.appendChild(row);
    }
    const list = $('fr-list');
    list.innerHTML = '';
    if (!a.friends.length) list.innerHTML = `<div class="fr-empty">${a.cloudAvailable ? 'No friends yet — search for a callsign below.' : 'Friends need a signed-in viewer of the shared page.'}</div>`;
    for (const uid of a.friends) {
      const p = a.profiles.get(uid) || { name: 'Player', level: '?' };
      const on = a.isOnline(uid);
      const row = document.createElement('div');
      row.className = 'fr-row';
      row.innerHTML = `<span class="dot ${on ? 'on' : ''}"></span><b>${esc(p.name)}</b><i>LV ${esc(p.level)} · ${on ? 'online' : 'offline'}</i>`;
      const inv = document.createElement('button'); inv.className = 'ghost-btn small'; inv.textContent = 'INVITE'; inv.disabled = !on;
      inv.addEventListener('click', async () => {
        this.click();
        const net = this.game.net;
        if (!net.room) { await net.join(Net.makeCode(), a.name || 'Player', true); }
        a.invite(uid, net.code);
        net.lobbyOpen = true;
        this.showOnline();
      });
      const rm = document.createElement('button'); rm.className = 'ghost-btn small danger'; rm.textContent = '✕';
      rm.addEventListener('click', () => { this.click(); a.removeFriend(uid); });
      row.append(inv, rm);
      list.appendChild(row);
    }
  }

  // ---------------- online lobby ----------------
  setupOnline() {
    const net = this.game.net;
    const nm = $('on-name');
    nm.value = this.game.account?.name || localStorage.getItem('hardline-callsign') || '';
    const callsign = () => {
      const v = (nm.value.trim() || 'Player' + ((Math.random() * 900 + 100) | 0)).slice(0, 14);
      localStorage.setItem('hardline-callsign', v);
      return v;
    };
    const enter = async (code, host) => {
      this.click();
      this.onlineBusy(true);
      await net.join(code, callsign(), host);
      this.onlineBusy(false);
      net.lobbyOpen = true;
      this.renderOnline();
    };
    $('btn-online').addEventListener('click', () => { this.click(); this.showOnline(); });
    $('on-host').addEventListener('click', () => enter(Net.makeCode(), true));
    $('on-join').addEventListener('click', () => {
      const c = $('on-code').value.trim();
      if (c.length < 3) { $('online-status').textContent = 'Enter the room code your friend gave you.'; return; }
      enter(c, false);
    });
    $('on-team').addEventListener('click', () => {
      this.click();
      const me = net.me();
      net.setPresence({ t: me ? (net.sideOf(me) ? 0 : 1) : 0 });
    });
    $('on-start').addEventListener('click', () => { this.click(); net.hostStart(); });
    $('on-leave').addEventListener('click', () => { this.click(); net.leave(); this.renderOnline(); });
    $('on-close').addEventListener('click', () => { this.click(); net.lobbyOpen = false; $('online').classList.add('hidden'); });
    net.onChange = () => { if (!$('online').classList.contains('hidden')) this.renderOnline(); };
  }

  onlineBusy(b) { $('online-status').textContent = b ? 'Connecting…' : ''; }

  showOnline() {
    const net = this.game.net;
    net.lobbyOpen = !!net.room;
    $('online').classList.remove('hidden');
    $('online-status').textContent = '';
    this.renderOnline();
    net.connect().then(() => this.renderOnline());
  }

  renderOnline() {
    const net = this.game.net;
    const inRoom = !!net.room;
    $('online-connect').classList.toggle('hidden', inRoom);
    $('online-lobby').classList.toggle('hidden', !inRoom);
    const st = $('online-status');
    if (net.mode === 'artifact') st.textContent = 'Connected — anyone with this page open (and invited as a contributor) can join your room.';
    else if (net.mode === 'local') st.textContent = 'Same-device mode — rooms work between tabs/windows on this device. Open the shared artifact link to play with friends.';
    else st.textContent = '';
    if (!inRoom) return;
    $('on-room').textContent = net.code.toUpperCase();
    const me = net.me();
    const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const rows = [0, 1].map((side) => {
      const list = net.roster().filter((p) => net.sideOf(p) === side);
      return `<div class="on-team t${side}"><h4>TEAM ${side ? 'RED' : 'BLUE'}</h4>${list.map((p) => `<div class="on-p">${esc(p.presence.n)}${p.isMe ? ' <i>(you)</i>' : ''}${p.presence.host ? ' <i>★ host</i>' : ''}</div>`).join('') || '<div class="on-p dim">—</div>'}</div>`;
    });
    $('on-roster').innerHTML = rows.join('');
    $('on-start').classList.toggle('hidden', !net.isHost);
    $('on-hint').textContent = net.isHost
      ? 'Share the room code. Everyone picks a team, then you press START. Map and score limit come from your PLAY tab.'
      : 'Waiting for the host to start the match…';
    if (!me) return;
  }

  showMenu() {
    $('online').classList.add('hidden');
    this.setTab(this.tab || 'play');
    this.hideAll();
    this.renderLoadout();
    this.buildMatchOptions();
    this.renderProgress();
    this.renderSettings($('menu-settings'));
    $('controls-pc').classList.toggle('hidden', this.game.isTouchUI());
    $('controls-mobile').classList.toggle('hidden', !this.game.isTouchUI());
    this.menu.classList.remove('hidden');
  }

  showPause() {
    this.renderSettings($('pause-settings'));
    this.updateHudToggleLabel();
    this.pauseEl.classList.remove('hidden');
  }

  showGameOver(win, reason) {
    const g = this.game, st = g.stats;
    $('go-title').textContent = win ? 'VICTORY' : 'DEFEAT';
    $('go-title').className = win ? 'win' : 'lose';
    $('go-reason').textContent = `${reason} · ${g.teamScore} – ${g.enemyScore}`;
    $('go-score').innerHTML = `<span class="gs-blue">${g.teamScore}</span><i>${(MODES[g.modeId] || MODES.tdm).short}</i><span class="gs-red">${g.enemyScore}</span>`;
    const acc = st.shots ? Math.round((st.hits / st.shots) * 100) : 0;
    const kd = (st.kills / Math.max(1, st.deaths)).toFixed(2);
    const rows = [
      ['Score', st.score], ['Kills', st.kills], ['Deaths', st.deaths], ['K/D', kd],
      ['Accuracy', acc + '%'], ['Headshots', st.headshots], ['Best Streak', st.bestStreak]
    ];
    $('go-stats').innerHTML = rows.map(([k, v]) => `<div class="go-stat"><span>${k}</span><b>${v}</b></div>`).join('');
    const r = g.lastResult;
    if (r) {
      const info = g.profile.info;
      const unlocked = r.gained.flatMap((x) => x.unlocks.map((u) => u.label));
      $('go-xp').innerHTML = `<div class="xl"><span>Kill & medal XP</span><b>+${Math.max(0, r.killXp).toLocaleString()}</b></div>
        <div class="xl"><span>${win ? 'Victory' : 'Match'} bonus</span><b>+${r.bonus.toLocaleString()}</b></div>
        <div class="xl"><span>Level</span><b>${r.levelBefore}${r.levelAfter > r.levelBefore ? ' → ' + r.levelAfter : ''}${info.need ? '' : ' (MAX)'}</b></div>
        ${unlocked.length ? `<div class="newu">NEW UNLOCKS: ${unlocked.slice(0, 12).join(', ')}${unlocked.length > 12 ? '…' : ''}</div>` : ''}`;
    } else $('go-xp').innerHTML = '';
    this.over.classList.remove('hidden');
  }
}

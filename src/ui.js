// Menus: title, first-play login, top bar tabs, lobby, settings, pause and results.
import { Net } from './net.js';
import { MODES, MODE_ORDER } from './modes.js';
import { GUNS, SLOTS, ATTACHMENTS, CAMOS, slotDefault, computeStats } from './weapondata.js';
import { DIFFICULTY } from './ai.js';
import { DEFAULT_SETTINGS } from './main.js';
import { MAPS, MAP_ORDER } from './maps.js';
import { Gunsmith } from './gunsmith.js';
import { usePreset, isGfx } from './graphics.js';
import { PERKS, PERK_TIERS, MAX_LEVEL, rankName, unlockLevel, unlocksAt } from './progression.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* storage unavailable */ } }
};
const START_KEY = 'hardline-start'; // how this device first chose to play: 'guest' or 'login'
// Only touches the page when something changed, so a button is never swapped out mid-click.
function setHTML(el, html) {
  if (el._html === html) return false;
  el._html = html;
  el.innerHTML = html;
  return true;
}
const mapCard = (id, cls = '', note = '') => `<button class="map-card ${cls}" data-val="${id}" style="background-image:url(maps/${id}.jpg)"><span><b>${MAPS[id].name}</b><small>${note}</small></span></button>`;

const pct = (v) => Math.round(v * 100) + '%';
const num1 = (v) => v.toFixed(1);
const shift = (v) => (v > 0 ? '+' : '') + Math.round(v * 100);
const OFF_ON = [['off', 'Off'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High']];
const COLOR_OPTS = [['#ffffff', 'White'], ['#7dff7a', 'Green'], ['#6fe6ff', 'Cyan'], ['#ffd34d', 'Yellow'], ['#ff5a4a', 'Red'], ['#ff7ad9', 'Pink']];
const SETTINGS_GROUPS = ['Graphics', 'Display', 'Controls', 'Touch', 'Crosshair', 'HUD', 'Weapon view', 'Audio', 'How to play', 'Reset'];
// range | toggle | select (dropdown) | seg (row of buttons) | button
const SETTINGS_SCHEMA = [
  { group: 'Graphics', key: 'gfxPreset', label: 'Quality', type: 'seg', options: [['auto', 'Auto'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['ultra', 'Ultra']], note: 'Pick Low if the game feels slow. Changing anything below makes it your own mix.' },
  { group: 'Graphics', key: 'gfxFps', label: 'FPS limit', type: 'select', options: [['0', 'No limit'], ['30', '30 FPS'], ['45', '45 FPS'], ['60', '60 FPS'], ['90', '90 FPS'], ['120', '120 FPS'], ['144', '144 FPS'], ['165', '165 FPS'], ['240', '240 FPS']], note: 'Lower saves battery and keeps your device cool.' },
  { group: 'Graphics', key: 'showFps', label: 'Show FPS', type: 'toggle' },
  { group: 'Graphics', key: 'gfxScale', label: 'Resolution', type: 'range', min: 0.5, max: 1, step: 0.05, fmt: pct, onRelease: true, note: 'Lower is faster but blurrier.' },
  { group: 'Graphics', key: 'gfxShadows', label: 'Shadows', type: 'seg', options: OFF_ON },
  { group: 'Graphics', key: 'gfxAA', label: 'Smooth edges', type: 'seg', options: [['0', 'Off'], ['4', '4x'], ['8', '8x']], note: 'Anti-aliasing.' },
  { group: 'Graphics', key: 'gfxAO', label: 'Corner shading', type: 'toggle', note: 'Soft shadows where things touch. Costs the most speed.' },
  { group: 'Graphics', key: 'gfxWorld', label: 'World detail', type: 'seg', options: [['low', 'Low'], ['high', 'High']], note: 'Ground, litter and weather. In a match it changes next game.' },
  { group: 'Graphics', key: 'muzzleFlash', label: 'Muzzle flash', type: 'range', min: 0, max: 1.5, step: 0.1, fmt: pct },
  { group: 'Graphics', key: 'gfxBloom', label: 'Glow', type: 'range', min: 0, max: 1.5, step: 0.1, fmt: pct },
  { group: 'Graphics', key: 'gfxSharpen', label: 'Sharpness', type: 'range', min: 0, max: 0.6, step: 0.05, fmt: pct },
  { group: 'Graphics', key: 'gfxColor', label: 'Color strength', type: 'range', min: 0.7, max: 1.4, step: 0.05, fmt: pct },
  { group: 'Graphics', key: 'gfxGrain', label: 'Film grain', type: 'toggle' },
  { group: 'Display', key: 'fov', label: 'Field of view', type: 'range', min: 65, max: 105, step: 1, fmt: (v) => Math.round(v) + '°' },
  { group: 'Display', key: 'brightness', label: 'Brightness', type: 'range', min: 0.7, max: 1.4, step: 0.05, fmt: pct },
  { group: 'Display', key: 'autoFullscreen', label: 'Go fullscreen on click or tap', type: 'toggle' },
  { group: 'Display', key: 'colorblind', label: 'Colorblind team colors', type: 'select', options: [['off', 'Off'], ['deut', 'Red-green (blue / orange)'], ['trit', 'Blue-yellow (teal / pink)']] },
  { group: 'Display', key: 'screenShake', label: 'Screen shake', type: 'range', min: 0, max: 1.5, step: 0.05, fmt: pct },
  { group: 'Display', key: 'headBob', label: 'Camera bob when moving', type: 'range', min: 0, max: 1.5, step: 0.05, fmt: pct },
  { group: 'Display', key: 'fovKick', label: 'Wider view when sprinting', type: 'range', min: 0, max: 2, step: 0.1, fmt: pct },
  { group: 'Controls', key: 'hudMode', label: 'Play with', type: 'select', options: [['auto', 'Auto-detect'], ['pc', 'Mouse and keyboard'], ['mobile', 'Touch buttons']] },
  { group: 'Controls', key: 'sens', label: 'Mouse sensitivity', type: 'range', min: 1, max: 10, step: 0.1, fmt: num1 },
  { group: 'Controls', key: 'touchSens', label: 'Touch sensitivity', type: 'range', min: 0.3, max: 3, step: 0.05, fmt: pct },
  { group: 'Controls', key: 'adsSens', label: 'Sensitivity while aiming', type: 'range', min: 0.3, max: 1.5, step: 0.05, fmt: pct },
  { group: 'Controls', key: 'invertY', label: 'Invert up and down', type: 'toggle' },
  { group: 'Controls', key: 'adsToggle', label: 'Click once to aim', type: 'toggle', note: 'Off: hold right-click to aim.' },
  { group: 'Controls', key: 'toggleSprint', label: 'Press once to sprint', type: 'toggle', note: 'Off: hold Shift.' },
  { group: 'Controls', key: 'autoTac', label: 'Always use the fastest sprint', type: 'toggle' },
  { group: 'Touch', type: 'button', action: 'hudEditor', label: 'Move and resize buttons', note: 'Drag the touch buttons where you want them.' },
  { group: 'Touch', key: 'btnScale', label: 'Button size', type: 'range', min: 0.7, max: 1.4, step: 0.05, fmt: pct },
  { group: 'Touch', key: 'btnOpacity', label: 'Button opacity', type: 'range', min: 0.15, max: 1, step: 0.05, fmt: pct },
  { group: 'Crosshair', key: 'crosshairStyle', label: 'Style', type: 'seg', options: [['cross', 'Cross'], ['tee', 'T-shape'], ['circle', 'Circle'], ['dot', 'Dot']] },
  { group: 'Crosshair', key: 'crosshairColor', label: 'Color', type: 'select', options: COLOR_OPTS },
  { group: 'Crosshair', key: 'crosshairSize', label: 'Size', type: 'range', min: 0.6, max: 2, step: 0.05, fmt: pct },
  { group: 'Crosshair', key: 'crosshairOpacity', label: 'Opacity', type: 'range', min: 0.2, max: 1, step: 0.05, fmt: pct },
  { group: 'Crosshair', key: 'crosshairDot', label: 'Center dot', type: 'toggle' },
  { group: 'HUD', key: 'showMinimap', label: 'Minimap', type: 'toggle' },
  { group: 'HUD', key: 'showKillfeed', label: 'Kill feed', type: 'toggle' },
  { group: 'HUD', key: 'showNames', label: 'Teammate names', type: 'toggle' },
  { group: 'HUD', key: 'damageNumbers', label: 'Damage numbers', type: 'toggle' },
  { group: 'HUD', key: 'tracerColor', label: 'Your tracer color', type: 'select', options: [['default', 'Amber'], ['red', 'Red'], ['green', 'Green'], ['cyan', 'Cyan'], ['purple', 'Purple'], ['white', 'White']] },
  { group: 'Weapon view', key: 'viewScale', label: 'Weapon size', type: 'range', min: 0.6, max: 1.1, step: 0.05, fmt: pct },
  { group: 'Weapon view', key: 'viewX', label: 'Move left or right', type: 'range', min: -0.08, max: 0.08, step: 0.01, fmt: shift },
  { group: 'Weapon view', key: 'viewY', label: 'Move down or up', type: 'range', min: -0.06, max: 0.06, step: 0.01, fmt: shift },
  { group: 'Weapon view', key: 'viewZ', label: 'Move back or forward', type: 'range', min: -0.1, max: 0.1, step: 0.01, fmt: shift },
  { group: 'Weapon view', key: 'weaponSway', label: 'Weapon sway and bob', type: 'range', min: 0, max: 1.5, step: 0.05, fmt: pct },
  { group: 'Audio', key: 'volume', label: 'Volume', type: 'range', min: 0, max: 1, step: 0.05, fmt: pct },
  { group: 'Audio', key: 'footstepVol', label: 'Footsteps', type: 'range', min: 0, max: 2, step: 0.1, fmt: pct },
  { group: 'Audio', key: 'hitSounds', label: 'Hit marker sounds', type: 'toggle' },
  { group: 'Reset', key: 'unlockAll', label: 'Unlock everything', type: 'toggle', note: 'Use any gun, map or perk without leveling up.' },
  { group: 'Reset', type: 'button', action: 'resetSettings', label: 'Reset all settings', note: 'Your level, guns and progress stay.' }
];

export class UI {
  constructor(game) {
    this.game = game;
    this.menu = $('menu');
    this.titleEl = $('title-screen');
    this.pauseEl = $('pause');
    this.over = $('gameover');
    this.tab = 'play';
    this.group = 'Graphics';
    this.invited = new Map(); // friend uid -> when I last invited them
    this.gunsmith = new Gunsmith(this);
    this.setupUpdateCheck();
    const on = (id, fn) => $(id).addEventListener('click', (e) => { this.click(); fn(e); });
    this.on = on;

    // title
    on('ts-single', () => this.showMenu('play'));
    on('ts-multi', () => this.showMenu('lobby'));
    on('ts-loadout', () => this.showMenu('loadout'));
    on('ts-friends', () => this.showMenu('social'));
    on('ts-settings', () => this.showMenu('settings'));
    on('ts-card', () => this.showMenu('account'));
    on('ts-exit', () => {
      try { window.close(); } catch (e) { /* tabs the page did not open cannot be closed */ }
      this.hideAll();
      $('exit-screen').classList.remove('hidden');
    });
    on('exit-back', () => this.showTitle());

    // top bar
    document.querySelectorAll('.mtab').forEach((b) => b.addEventListener('click', () => { this.click(); this.setTab(b.dataset.tab); }));
    on('btn-back-title', () => this.showTitle());
    on('rank-card', () => this.setTab('account'));

    // play, loadout, pause, results
    on('btn-deploy', () => this.game.startMatch());
    on('loadout-primary', () => this.gunsmith.open(0));
    on('loadout-secondary', () => this.gunsmith.open(1));
    on('btn-progress', () => this.showRoadmap());
    on('progress-close', () => $('progress').classList.add('hidden'));
    on('btn-resume', () => this.game.resume());
    on('btn-quit', () => this.game.quitToMenu());
    on('btn-again', () => { if (this.game.net.room) this.game.quitToMenu(); else this.game.startMatch(); });
    on('btn-menu', () => { this.game.quitToMenu(); if (this.game.net.room) this.setTab('play'); });
    on('btn-hud-toggle', () => {
      this.game.settings.hudMode = this.game.isTouchUI() ? 'pc' : 'mobile';
      this.game.applySettings();
      this.renderSettings($('pause-settings'));
    });
    window.addEventListener('keydown', (e) => {
      if (/^(INPUT|SELECT)$/.test(e.target.tagName)) return;
      if (e.code === 'Enter' && this.game.state === 'paused') this.game.resume();
      if (e.code === 'Escape' && !$('progress').classList.contains('hidden')) $('progress').classList.add('hidden');
    });
    // typing a name, code or message must never reach the game's own keys
    document.querySelectorAll('input.txt').forEach((i) => i.addEventListener('keydown', (e) => e.stopPropagation()));
    // buttons inside lists that are redrawn: friends, requests, search results
    this.menu.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]');
      if (b) { this.click(); this.friendAction(b.dataset.act, b.dataset.id); }
    });

    this.renderProgress();
    this.setupOnline();
    this.setupSocial();
    this.setupWelcome();
    this.checkRoomLink();
  }

  click() { this.game.audio.init(); this.game.audio.uiClick(); }
  onEnter(id, fn) { $(id).addEventListener('keydown', (e) => { if (e.key === 'Enter') fn(); }); }
  showing(tab) { return this.tab === tab && !this.menu.classList.contains('hidden'); }

  // A row of buttons where one is chosen. Buttons are made once, then only the choice moves.
  seg(el, options, value, pick) {
    const key = JSON.stringify(options);
    if (el._opts !== key) {
      el._opts = key;
      el.innerHTML = options.map(([v, l]) => `<button type="button" class="seg-btn" data-val="${v}">${l}</button>`).join('');
    }
    this.choices(el, value, pick);
  }

  choices(el, value, pick) {
    for (const b of el.children) b.classList.toggle('selected', b.dataset.val === String(value));
    el.onclick = (e) => {
      const b = e.target.closest('[data-val]');
      if (!b) return;
      this.click();
      if (b.classList.contains('locked')) return;
      for (const x of el.children) x.classList.toggle('selected', x === b);
      pick(b.dataset.val);
    };
  }

  // ---------------- player chip ----------------
  updateChip() {
    const a = this.game.account, pr = this.game.profile, info = pr.info;
    const loading = a && !a.loaded && !a.name && store.get(START_KEY) === 'login';
    const html = `<span class="me-lv">${info.level}</span><span class="me-in"><b>${loading ? 'Loading…' : esc((a && a.name) || 'Guest')}</b>` +
      `<span class="xp"><i style="width:${info.need ? Math.round((info.into / info.need) * 100) : 100}%"></i></span>` +
      `<small>${rankName(info.level)}${info.need ? ` · ${(info.need - info.into).toLocaleString()} XP to level ${info.level + 1}` : ' · max level'}</small></span>`;
    setHTML($('rank-card'), html);
    setHTML($('ts-card'), html);
    const req = a ? a.incoming.length : 0;
    for (const id of ['ts-badge', 'nav-badge']) { $(id).textContent = req; $(id).classList.toggle('hidden', !req); }
    const net = this.game.net;
    $('nav-room').textContent = net.room ? net.code.toUpperCase() : '';
    $('nav-room').classList.toggle('hidden', !net.room);
  }

  renderProgress() {
    this.updateChip();
    this.renderPerks();
    this.renderLoadout();
    this.buildMatchOptions();
  }

  // ---------------- loadout ----------------
  renderPerks() {
    const g = this.game, s = g.settings, pr = g.profile;
    g.loadoutBuilds();
    const wrap = $('perk-panel');
    wrap.innerHTML = PERK_TIERS.map((tier, ti) => `<div class="perk-tier"><div class="perk-tier-name">${tier.sub}</div><div class="perk-row">` +
      Object.entries(PERKS).filter(([, p]) => p.tier === ti).map(([id, p]) => {
        const locked = !pr.isUnlocked('perk', id);
        return `<button class="perk-btn${s.perks[ti] === id ? ' selected' : ''}${locked ? ' locked' : ''}" data-perk="${id}"><span class="pi">${p.icon}</span><span class="pn">${p.name}</span>${locked ? `<span class="lv">🔒 Level ${p.level}</span>` : ''}</button>`;
      }).join('') + '</div></div>').join('') + '<div class="perk-desc"></div>';
    const desc = wrap.querySelector('.perk-desc');
    const show = (id) => { desc.innerHTML = id ? `<b>${PERKS[id].name}:</b> ${PERKS[id].desc}` : '<span class="note">Tap a perk to see what it does. You can use one from each row.</span>'; };
    show(this.lastPerk);
    wrap.querySelectorAll('.perk-btn').forEach((b) => {
      const id = b.dataset.perk, ti = PERKS[id].tier;
      b.addEventListener('mouseenter', () => show(id));
      b.addEventListener('mouseleave', () => show(this.lastPerk));
      b.addEventListener('click', () => {
        this.click();
        this.lastPerk = id;
        show(id);
        if (b.classList.contains('locked')) return;
        s.perks[ti] = s.perks[ti] === id ? null : id;
        g.saveSettings();
        this.renderPerks();
      });
    });
    $('perk-note').textContent = `${s.perks.filter(Boolean).length} of 3 on`;
  }

  showRoadmap() {
    const pr = this.game.profile;
    $('progress-sub').textContent = `You are level ${pr.level} of ${MAX_LEVEL}${pr.all ? ' · everything is unlocked' : ''}. Attachments and camos unlock with kills.`;
    let html = '';
    for (let l = 1; l <= MAX_LEVEL; l++) {
      const list = unlocksAt(l);
      if (!list.length) continue;
      html += `<div class="pr-row ${pr.level > l ? 'done' : pr.level === l ? 'now' : ''}"><span class="pl">Level ${l}</span><span>${list.map((u) => `${u.label} <small>${u.tag.toLowerCase()}</small>`).join(' · ')}</span></div>`;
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
    const g = GUNS[build.id], d = computeStats(build), parts = [];
    for (const [slot] of SLOTS) {
      const v = build.att[slot];
      if (v && v !== slotDefault(g, slot)) parts.push(ATTACHMENTS[slot][v].name);
    }
    if (build.camo !== 'none') parts.push(CAMOS[build.camo].name + ' camo');
    const keys = [['damage', 'Damage'], ['rate', 'Fire rate'], ['range', 'Range'], ['control', 'Control'], ['mobility', 'Mobility'], ['handling', 'Handling']];
    const bars = keys.map(([k, label]) => `<div class="stat"><span>${label}</span><div class="bar"><i style="width:${Math.round(d.stats[k] * 100)}%"></i></div></div>`).join('');
    el.innerHTML = `<div class="lc-top"><span class="lc-name">${g.name}</span><span class="lc-type">${g.type}</span><span class="lc-go">Change ›</span></div>
      <div class="lc-att">${parts.length ? parts.join(' · ') : 'No attachments yet'}</div><div class="stats">${bars}</div>`;
  }

  // ---------------- single player setup ----------------
  buildMatchOptions() {
    const g = this.game, s = g.settings;
    const pick = (key, num) => (v) => { s[key] = num ? +v : v; g.saveSettings(); summary(); };
    const summary = () => {
      const m = MODES[s.mode] || MODES.tdm, n = s.teamSize;
      $('mode-desc').textContent = m.desc;
      $('team-size-label').textContent = n > 1 ? `you and ${n - 1} bot${n > 2 ? 's' : ''} against ${n}` : 'you against 1';
      $('play-sum').innerHTML = `<b>${MAPS[s.map].name}</b> · ${m.name} · ${n}v${n} · ${DIFFICULTY[s.difficulty].label} bots`;
    };
    this.seg($('opt-mode'), MODE_ORDER.map((id) => [id, MODES[id].name]), s.mode, pick('mode'));
    this.seg($('opt-difficulty'), Object.entries(DIFFICULTY).map(([k, v]) => [k, v.label]), s.difficulty, pick('difficulty'));
    this.seg($('opt-team'), [1, 2, 3, 4, 6, 8].map((n) => [n, `${n}v${n}`]), s.teamSize, pick('teamSize', true));
    this.seg($('opt-score'), [[20, '20'], [30, '30'], [50, '50']], s.scoreLimit, pick('scoreLimit', true));
    setHTML($('opt-map'), MAP_ORDER.map((id) => {
      const locked = !g.profile.isUnlocked('map', id);
      return mapCard(id, locked ? 'locked' : '', locked ? '🔒 Level ' + unlockLevel('map', id) : MAPS[id].desc);
    }).join(''));
    this.choices($('opt-map'), s.map, (id) => { pick('map')(id); g.loadMap(id); });
    summary();
  }

  // ---------------- settings ----------------
  renderSettings(container) {
    const s = this.game.settings, touch = this.game.isMobileDevice || this.game.isTouchUI();
    const groups = SETTINGS_GROUPS.filter((g) => g !== 'Touch' || touch);
    if (!groups.includes(this.group)) this.group = groups[0];
    container.innerHTML = '';
    const bar = document.createElement('div');
    bar.className = 'set-tabs';
    const body = document.createElement('div');
    body.className = 'set-body';
    container.append(bar, body);
    for (const g of groups) {
      const b = document.createElement('button');
      b.className = 'set-tab' + (g === this.group ? ' on' : '');
      b.textContent = g;
      b.addEventListener('click', () => {
        this.click();
        const at = bar.scrollLeft;
        this.group = g;
        this.renderSettings(container);
        container.firstChild.scrollLeft = at;
        container.scrollTop = 0;
      });
      bar.appendChild(b);
    }
    if (this.group === 'How to play') {
      body.innerHTML = $(this.game.isTouchUI() ? 'controls-mobile' : 'controls-pc').innerHTML + $('keys-help').querySelector('.hint').outerHTML;
      return;
    }
    for (const item of SETTINGS_SCHEMA) if (item.group === this.group) body.appendChild(this.settingRow(item, s, container));
  }

  settingRow(item, s, container) {
    const row = document.createElement(item.type === 'seg' || item.type === 'button' ? 'div' : 'label');
    row.className = 'set-row';
    row.innerHTML = `<span class="set-label">${item.label}${item.note ? `<small>${item.note}</small>` : ''}</span><span class="set-ctl"></span>`;
    const ctl = row.lastChild;
    const change = (v) => {
      s[item.key] = v;
      if (item.key === 'gfxPreset') usePreset(s, v, this.game.isMobileDevice);
      else if (isGfx(item.key) && !['gfxFps', 'gfxColor'].includes(item.key) && s.gfxPreset !== 'custom') {
        s.gfxPreset = 'custom';
        container.querySelectorAll('[data-key="gfxPreset"] .selected').forEach((b) => b.classList.remove('selected'));
      }
      this.game.applySettings();
      if (item.key === 'gfxPreset' || item.key === 'hudMode') this.renderSettings(container);
      if (item.key === 'unlockAll') this.renderProgress();
      this.updateHudToggleLabel();
    };
    if (item.type === 'button') {
      ctl.innerHTML = `<button class="ghost-btn small">${item.action === 'hudEditor' ? 'Open editor' : 'Reset'}</button>`;
      ctl.firstChild.addEventListener('click', () => { this.click(); if (item.action === 'resetSettings') this.resetSettings(container); else this.openHudEditor(); });
    } else if (item.type === 'seg') {
      row.dataset.key = item.key;
      ctl.innerHTML = '<div class="seg"></div>';
      this.seg(ctl.firstChild, item.options, s[item.key], change);
    } else if (item.type === 'range') {
      ctl.innerHTML = `<input type="range" min="${item.min}" max="${item.max}" step="${item.step}"><span class="set-val"></span>`;
      const input = ctl.firstChild, val = ctl.lastChild;
      input.value = s[item.key];
      val.textContent = item.fmt(s[item.key]);
      input.addEventListener('input', () => { val.textContent = item.fmt(+input.value); if (!item.onRelease) change(+input.value); });
      if (item.onRelease) input.addEventListener('change', () => change(+input.value));
    } else if (item.type === 'toggle') {
      ctl.innerHTML = '<input type="checkbox" class="switch">';
      ctl.firstChild.checked = !!s[item.key];
      ctl.firstChild.addEventListener('change', (e) => { this.click(); change(e.target.checked); });
    } else {
      ctl.innerHTML = `<select>${item.options.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select>`;
      ctl.firstChild.value = s[item.key];
      ctl.firstChild.addEventListener('change', (e) => change(e.target.value));
    }
    return row;
  }

  resetSettings(container) {
    const s = this.game.settings;
    for (const item of SETTINGS_SCHEMA) if (item.key && item.key !== 'unlockAll' && item.key in DEFAULT_SETTINGS) s[item.key] = DEFAULT_SETTINGS[item.key];
    usePreset(s, 'auto', this.game.isMobileDevice);
    s.hudLayout = {};
    this.game.applySettings();
    this.renderSettings(container);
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
    $('btn-hud-toggle').textContent = this.game.isTouchUI() ? 'Use mouse and keyboard' : 'Use touch buttons';
  }

  // ---------------- moving between screens ----------------
  hideAll() {
    if (this.gunsmith.isOpen) this.gunsmith.close();
    for (const el of [this.menu, this.titleEl, this.pauseEl, this.over, $('exit-screen'), $('progress'), $('welcome')]) el.classList.add('hidden');
  }

  showTitle() {
    this.hideAll();
    this.updateChip();
    this.titleEl.classList.remove('hidden');
  }

  // With no tab given (after a match) it returns to the lobby you are in, or the tab you left.
  showMenu(tab, auto = true) {
    this.hideAll();
    this.menu.classList.remove('hidden');
    this.renderProgress();
    this.setTab(tab || (this.game.net.room ? 'lobby' : this.tab), auto);
  }

  setTab(t, auto = true) {
    this.tab = t;
    this.menu.dataset.tab = t;
    document.querySelectorAll('.mtab').forEach((b) => b.classList.toggle('on', b.dataset.tab === t));
    document.querySelectorAll('.tabpane').forEach((p) => p.classList.toggle('hidden', p.id !== 'tab-' + t));
    $('rank-card').classList.toggle('on', t === 'account');
    this.menu.querySelector('.mbody').scrollTop = 0;
    if (t === 'settings') this.renderSettings($('menu-settings'));
    if (t === 'lobby') this.openLobby(auto);
    if (t === 'social' || t === 'account') this.renderSocial();
  }

  // ---------------- account & friends ----------------
  setupSocial() {
    const acc = () => this.game.account;
    const say = (id, t, cls = '') => { $(id).textContent = t; $(id).className = 'acc-msg ' + cls; };
    this.say = say;
    const saveName = async () => {
      say('acc-msg', 'Saving…');
      const err = await acc().setName($('acc-name').value);
      say('acc-msg', err || 'Name saved.', err ? 'bad' : 'ok');
    };
    this.on('acc-save', saveName);
    this.onEnter('acc-name', saveName);
    this.on('em-in', () => this.logIn('em'));
    this.onEnter('em-pass', () => this.logIn('em'));
    this.on('em-save', () => this.createAccount('em').then((ok) => { if (ok) this.renderSocial(); }));
    this.on('em-forgot', () => this.forgotPassword('em'));
    this.on('em-out', async () => {
      say('em-msg', 'Saving your progress…');
      const err = await acc().logOut();
      if (err) { say('em-msg', err, 'bad'); return; }
      store.set(START_KEY, '');
      location.reload();
    });
    $('acc-cloud').addEventListener('change', (e) => { this.click(); acc().setCloud(e.target.checked); });
    const search = async () => {
      const q = $('fr-search').value.trim();
      if (q.length < 2) { setHTML($('fr-results'), '<div class="fr-empty">Type at least 2 letters of their name.</div>'); return; }
      setHTML($('fr-results'), '<div class="fr-empty">Searching…</div>');
      this.found = await acc().search(q);
      this.renderFound();
    };
    this.on('fr-go', search);
    this.onEnter('fr-search', search);
    this.on('invite-dismiss', () => $('invite-toast').classList.add('hidden'));
    this.on('invite-join', () => { $('invite-toast').classList.add('hidden'); if (this.pendingInvite) this.joinRoom(this.pendingInvite.code); });
    this.renderSocial();
  }

  // Email login, shared by the first-play screen ('w') and the account page ('em').
  async emailAct(pre, fn) {
    const acc = this.game.account;
    const mail = $(pre + '-email').value.trim(), pass = $(pre + '-pass').value;
    this.say(pre + '-msg', 'Connecting…');
    if (!acc.authApi) await acc.loading;
    if (!acc.authApi) { this.say(pre + '-msg', 'Can\'t connect right now. You can play as a guest and log in later.', 'bad'); return false; }
    const err = !mail ? 'Type your email first.' : await fn(acc.authApi, mail, pass);
    this.say(pre + '-msg', err, 'bad');
    return !err;
  }

  async logIn(pre) {
    if (!await this.emailAct(pre, (api, e, p) => api.signIn(e, p))) return;
    this.say(pre + '-msg', 'Logged in. Loading your account…', 'ok');
    this.game.account.switchAccount();
    store.set(START_KEY, 'login');
    setTimeout(() => location.reload(), 500);
  }

  async createAccount(pre) {
    if (!await this.emailAct(pre, (api, e, p) => api.saveToEmail(e, p))) return false;
    this.say(pre + '-msg', 'Account created. Your progress is now saved online.', 'ok');
    this.game.account.setCloud(true);
    store.set(START_KEY, 'login');
    return true;
  }

  async forgotPassword(pre) {
    if (await this.emailAct(pre, (api, e) => api.reset(e))) this.say(pre + '-msg', 'We sent you an email to reset your password.', 'ok');
  }

  showInvite(i) {
    this.pendingInvite = i;
    $('invite-text').textContent = `${i.from} invited you to play (room ${i.code.toUpperCase()})`;
    $('invite-toast').classList.remove('hidden');
    this.game.audio.init(); this.game.audio.radio();
    clearTimeout(this.inviteT);
    this.inviteT = setTimeout(() => $('invite-toast').classList.add('hidden'), 30000);
  }

  afterCloudLoad() {
    usePreset(this.game.settings, this.game.settings.gfxPreset, this.game.isMobileDevice);
    this.game.applySettings(true);
    this.renderProgress();
    if (this.showing('settings')) this.renderSettings($('menu-settings'));
  }

  async friendAction(act, id) {
    const a = this.game.account, net = this.game.net;
    if (act === 'join') { this.joinRoom(id); return; }
    if (act === 'accept' || act === 'decline') {
      const r = a.incoming.find((x) => x.id === id);
      if (r) await (act === 'accept' ? a.acceptRequest(r) : a.declineRequest(r));
    } else if (act === 'invite') {
      if (!net.room) await this.enterRoom(Net.makeCode(), true);
      a.invite(id, net.code);
      this.invited.set(id, Date.now());
      setTimeout(() => this.renderSocial(), 15500); // then the button can be used again
      if (this.tab !== 'lobby') this.setTab('lobby', false);
    } else if (act === 'remove') {
      this.removing = id;
      setTimeout(() => { if (this.removing === id) { this.removing = null; this.renderSocial(); } }, 4000);
    } else if (act === 'remove-yes') { this.removing = null; a.removeFriend(id); }
    else if (act === 'add') {
      const p = this.found.find((x) => x.uid === id);
      p.note = 'Sending…'; this.renderFound();
      p.note = (await a.addFriend(p)) || 'Request sent';
      this.renderFound();
      return;
    }
    this.renderSocial();
  }

  renderFound() {
    const a = this.game.account;
    setHTML($('fr-results'), (this.found || []).map((p) => {
      const note = p.note || (a.friends.includes(p.uid) ? 'Friend' : (a.sent || []).some((r) => r.to === p.uid && r.status === 'pending') ? 'Request sent' : '');
      return `<div class="fr-row"><b>${esc(p.name)}</b><i>Level ${esc(p.level)}</i>${note ? `<i>${esc(note)}</i>` : `<button class="primary-btn" data-act="add" data-id="${esc(p.uid)}">Add</button>`}</div>`;
    }).join('') || `<div class="fr-empty">${a.cloudAvailable ? 'No players found with that name.' : 'Can\'t connect right now. Try again in a moment.'}</div>`);
  }

  friendRows(inLobby) {
    const a = this.game.account, code = this.game.net.room ? this.game.net.code : '';
    return [...a.friends].sort((x, y) => a.isOnline(y) - a.isOnline(x)).map((uid) => {
      const p = a.profiles.get(uid) || { name: 'Player', level: '?' }, on = a.isOnline(uid), rc = a.roomOf(uid), id = esc(uid);
      const here = code && rc === code;
      let tail = here ? '<i>In your room</i>' : on ? '' : '<i>Offline</i>';
      if (rc && !here && !inLobby) tail += `<button class="primary-btn" data-act="join" data-id="${esc(rc)}">Join</button>`;
      if (on && !here) tail += Date.now() - (this.invited.get(uid) || 0) < 15000 ? '<i>Invited</i>' : `<button class="ghost-btn" data-act="invite" data-id="${id}">Invite</button>`;
      if (!inLobby) tail += this.removing === uid ? `<button class="ghost-btn danger" data-act="remove-yes" data-id="${id}">Remove?</button>` : `<button class="ghost-btn" data-act="remove" data-id="${id}" aria-label="Remove friend">✕</button>`;
      return `<div class="fr-row"><span class="dot ${on ? 'on' : ''}"></span><b>${esc(p.name)}</b>${inLobby ? '' : `<i>Level ${esc(p.level)}</i>`}${tail}</div>`;
    }).join('');
  }

  renderSocial() {
    const a = this.game.account;
    this.updateChip();
    if (!a) return;
    // keep the lobby's friend list fresh as friends and their online state load
    if (this.showing('lobby')) this.renderOnline();
    if (this.showing('account')) {
      const nm = $('acc-name');
      if (document.activeElement !== nm) nm.value = nm.value || a.name;
      $('acc-cloud').checked = a.cloudOn;
      $('acc-cloud').disabled = !a.cloudAvailable;
      $('acc-status').textContent = a.status;
      $('acc-email-box').classList.toggle('hidden', !a.authApi);
      if (a.authApi) {
        const em = a.authApi.email();
        $('acc-email-state').textContent = em ? 'Logged in as ' + em : 'You are playing as a guest, so your progress is only on this device. Create an account to keep it and play anywhere.';
        $('acc-email-form').classList.toggle('hidden', !!em);
        $('em-out').classList.toggle('hidden', !em);
      }
      const pr = this.game.profile;
      setHTML($('acc-card'), [['Level', pr.level], ['Kills', pr.data.kills], ['Wins', pr.data.wins]].map(([k, v]) => `<div><b>${v}</b><span>${k}</span></div>`).join(''));
    }
    if (this.showing('social')) {
      setHTML($('fr-requests'), a.incoming.map((r) => `<div class="fr-row req"><b>${esc(r.fromName || 'Player')}</b><button class="primary-btn" data-act="accept" data-id="${esc(r.id)}">Accept</button><button class="ghost-btn" data-act="decline" data-id="${esc(r.id)}">Decline</button></div>`).join(''));
      setHTML($('fr-list'), this.friendRows(false) || `<div class="fr-empty">${a.cloudAvailable ? 'No friends yet. Search for their name to add them.' : a.loaded ? 'Can\'t connect right now. Check your internet and reload.' : 'Loading…'}</div>`);
    }
  }

  // ---------------- multiplayer lobby ----------------
  setupOnline() {
    const net = this.game.net;
    this.on('on-host', () => this.enterRoom(Net.makeCode(), true));
    const join = (id) => () => {
      const c = $(id).value.trim();
      if (c.length < 3) { $(id).focus(); return; }
      $(id).value = '';
      this.enterRoom(c, false);
    };
    for (const [btn, box] of [['on-join', 'on-code'], ['on-join2', 'on-code2']]) { this.on(btn, join(box)); this.onEnter(box, join(box)); }
    this.on('on-team', () => { const me = net.me(); net.setPresence({ t: me && !net.sideOf(me) ? 1 : 0 }); });
    this.on('on-start', () => net.hostStart());
    this.on('on-ready', () => { if (this.canJoinLive()) net.joinLive(); else net.toggleReady(); });
    this.on('on-leave', () => { net.leave(); this.renderOnline(); });
    this.on('on-copy', async () => {
      let ok = false;
      try { await navigator.clipboard.writeText(this.roomLink(net.code)); ok = true; } catch (e) { /* clipboard unavailable */ }
      $('on-copy').textContent = ok ? 'Link copied ✓' : 'Share the code ' + net.code.toUpperCase();
      setTimeout(() => { $('on-copy').textContent = 'Copy invite link'; }, 2500);
    });
    const send = () => { net.sendChat($('on-chat-in').value); $('on-chat-in').value = ''; };
    this.on('on-chat-send', send);
    this.onEnter('on-chat-in', send);
    net.onChange = () => { this.updateChip(); if (this.showing('lobby')) this.renderOnline(); };
  }

  playerName() {
    const v = ((this.game.account && this.game.account.name) || $('on-name').value.trim() || store.get('hardline-callsign') || 'Player' + ((Math.random() * 900 + 100) | 0)).slice(0, 14);
    store.set('hardline-callsign', v);
    return v;
  }

  async enterRoom(code, host) {
    this.connecting = true;
    this.renderOnline();
    await this.game.net.join(code, this.playerName(), host);
    this.connecting = false;
    this.renderOnline();
  }

  openLobby(auto) {
    const net = this.game.net;
    if (!$('on-name').value) $('on-name').value = store.get('hardline-callsign') || '';
    this.connecting = !net.room;
    this.renderOnline();
    net.connect().then(() => {
      // opening Multiplayer makes a room straight away, so there is a code to share
      if (auto && !net.room && this.showing('lobby')) return this.enterRoom(Net.makeCode(), true);
      if (auto) this.connecting = false;
      this.renderOnline();
      return null;
    });
  }

  canJoinLive() { const h = this.game.net.host(); return !!(h && !h.isMe && h.presence.live); }

  renderOnline() {
    const net = this.game.net, a = this.game.account, inRoom = !!net.room;
    this.menu.classList.toggle('in-room', inRoom);
    $('online-connect').classList.toggle('hidden', inRoom || this.connecting);
    $('online-lobby').classList.toggle('hidden', !inRoom);
    $('on-name-box').classList.toggle('hidden', !!(a && a.name));
    $('online-status').textContent = this.connecting ? 'Connecting…'
      : net.mode === 'local' ? 'You are offline. Rooms only work between tabs on this device until you are connected.' : '';
    if (!inRoom) return;
    $('on-room').textContent = net.code.toUpperCase();
    const me = net.me(), hostPeer = net.host(), hp = (hostPeer && hostPeer.presence) || net.mine, s = this.game.settings;
    const people = net.roster();
    const map = MAPS[hp.map] ? hp.map : s.map, limit = +hp.limit || s.scoreLimit, bots = hp.bots | 0, bd = DIFFICULTY[hp.bd] ? hp.bd : s.difficulty;

    // players
    const row = (p) => `<div class="on-p${p.isMe ? ' mine' : ''}"><i class="av">${esc(String(p.presence.n)[0].toUpperCase())}</i><b>${esc(p.presence.n)}</b>${p.isMe ? '<small>you</small>' : ''}` +
      (p.presence.host ? '<i class="rdy no">Host</i>' : p.presence.rdy ? '<i class="rdy">Ready ✓</i>' : '<i class="rdy no">Not ready</i>') + '</div>';
    const team = (side) => {
      const list = people.filter((p) => net.sideOf(p) === side);
      const open = '<div class="on-p open">Open spot</div>'.repeat(Math.max(0, (bots ? 4 : 3) - list.length));
      return `<div class="on-team t${side}"><h4>${bots ? 'Your team' : side ? 'Red team' : 'Blue team'}</h4>${list.map(row).join('')}${open}</div>`;
    };
    setHTML($('on-roster'), team(0) + (bots ? `<div class="on-team t1"><h4>Enemy bots</h4><div class="on-p"><i class="av">${bots}</i><b>${DIFFICULTY[bd].label} bots</b></div></div>` : team(1)));
    $('on-count').textContent = people.length === 1 ? 'just you so far' : people.length + ' here';
    $('on-team').classList.toggle('hidden', bots > 0);

    // match options: the host picks, everyone else sees them
    $('on-cfg').classList.toggle('hidden', !net.isHost);
    $('on-cfg-view').classList.toggle('hidden', net.isHost);
    $('on-cfg-who').textContent = net.isHost ? 'you choose' : 'the host chooses';
    if (net.isHost) {
      const set = (c) => net.setConfig(...Object.values({ map, limit, bots, bd, ...c }));
      setHTML($('on-map'), MAP_ORDER.map((id) => mapCard(id)).join(''));
      this.choices($('on-map'), map, (v) => set({ map: v }));
      this.seg($('on-limit'), [10, 20, 30, 50].map((n) => [n, n + ' kills']), limit, (v) => set({ limit: +v }));
      this.seg($('on-bots'), [[0, 'None'], [4, '4'], [8, '8'], [12, '12']], bots, (v) => set({ bots: +v }));
      this.seg($('on-bdiff'), Object.entries(DIFFICULTY).map(([k, d]) => [k, d.label]), bd, (v) => set({ bd: v }));
      $('on-bdiff-box').classList.toggle('hidden', !bots);
    } else {
      setHTML($('on-cfg-view'), `<div class="map-card" style="background-image:url(maps/${map}.jpg)"><span><b>${MAPS[map].name}</b></span></div><div><p>First team to <b>${limit}</b> kills</p><p>${bots ? `All of you against <b>${bots}</b> ${DIFFICULTY[bd].label} bots` : 'Players only, no bots'}</p></div>`);
    }

    // bottom bar
    const others = people.filter((p) => !p.presence.host), ready = others.filter((p) => p.presence.rdy).length;
    const live = this.canJoinLive(), isReady = !!(me && me.presence.rdy);
    $('on-start').classList.toggle('hidden', !net.isHost);
    $('on-ready').classList.toggle('hidden', net.isHost || !hostPeer);
    $('on-ready').classList.toggle('on', isReady && !live);
    $('on-ready').textContent = live ? 'Join match' : isReady ? 'Ready ✓' : 'Ready up';
    setHTML($('on-hint'), net.isHost
      ? (others.length ? `<b>${ready} of ${others.length}</b> ready` : bots ? 'Friends can join any time.' : '<b>Send your friends the code or link.</b> No friends on? Add enemy bots.')
      : !hostPeer ? '<b>There is no host in this room.</b> Check the code, or leave and make your own.' : live ? 'The match has already started.' : 'The host starts the match when everyone is ready.');

    setHTML($('on-friends'), (a && this.friendRows(true)) || '<div class="fr-empty">Add friends in the Friends tab and you can invite them here.</div>');
    const ch = $('on-chat');
    if (setHTML(ch, net.chat.map((m) => `<div class="${m.mine ? 'me-msg' : ''}"><b>${esc(m.n)}</b> ${esc(m.t)}</div>`).join('') || '<span class="note">No messages yet</span>')) ch.scrollTop = ch.scrollHeight;
  }

  roomLink(code) { return location.origin + location.pathname + '?room=' + code; }

  joinRoom(code) {
    if (this.game.state !== 'menu') this.game.quitToMenu();
    this.showMenu('lobby', false);
    return this.enterRoom(code, false);
  }

  // opening a shared ?room= link drops the player straight into that lobby
  checkRoomLink() {
    const code = this.linkCode();
    if (code) setTimeout(() => this.joinRoom(code), 600);
  }

  linkCode() {
    const c = (new URLSearchParams(location.search).get('room') || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12);
    return c.length >= 3 ? c : '';
  }

  // ---------------- first play: log in or guest, then a name ----------------
  setupWelcome() {
    const box = $('welcome');
    const step = (name) => {
      box.querySelectorAll('[data-step]').forEach((el) => el.classList.toggle('hidden', el.dataset.step !== name));
      box.classList.remove('hidden');
    };
    const close = () => box.classList.add('hidden');
    this.on('w-login', () => step('login'));
    this.on('w-guest', () => { store.set(START_KEY, 'guest'); step('name'); });
    this.on('w-back', () => step('choose'));
    this.on('w-in', () => this.logIn('w'));
    this.onEnter('w-pass', () => this.logIn('w'));
    this.on('w-new', () => this.createAccount('w').then((ok) => { if (ok) step('name'); }));
    this.on('w-forgot', () => this.forgotPassword('w'));
    const save = async () => {
      this.say('cs-msg', 'Saving…');
      const err = await this.game.account.setName($('cs-name').value);
      this.say('cs-msg', err, 'bad');
      if (err) return;
      store.set('hardline-callsign', this.game.account.name);
      close();
    };
    this.on('cs-save', save);
    this.onEnter('cs-name', save);
    this.on('cs-skip', () => { store.set('hardline-cs-skip', '1'); close(); });

    if (this.linkCode()) return; // came from a friend's link: straight to the lobby
    setTimeout(async () => {
      const acc = this.game.account;
      if (acc.hasName) return;
      const start = store.get(START_KEY), shared = !!(window.claude && window.claude.use);
      if (!start && !shared && !store.get('hardline-cs-skip')) { step('choose'); return; }
      if (start === 'login') await acc.loading; // the account's own name may still be on its way
      if (!acc.hasName && !store.get('hardline-cs-skip') && this.game.state === 'menu') step('name');
    }, 0);
  }

  // ---------------- pause and results ----------------
  showPause() {
    this.renderSettings($('pause-settings'));
    this.updateHudToggleLabel();
    this.pauseEl.classList.remove('hidden');
  }

  showGameOver(win, reason) {
    const g = this.game, st = g.stats;
    $('go-title').textContent = win ? 'Victory' : 'Defeat';
    $('go-title').className = win ? 'win' : 'lose';
    $('go-reason').textContent = reason;
    $('go-score').innerHTML = `<span class="gs-blue">${g.teamScore}</span><i>${(MODES[g.modeId] || MODES.tdm).name}</i><span class="gs-red">${g.enemyScore}</span>`;
    const rows = [
      ['Kills', st.kills], ['Deaths', st.deaths], ['K/D', (st.kills / Math.max(1, st.deaths)).toFixed(2)], ['Score', st.score],
      ['Accuracy', (st.shots ? Math.round((st.hits / st.shots) * 100) : 0) + '%'], ['Headshots', st.headshots], ['Best streak', st.bestStreak], ['Level', g.profile.level]
    ];
    $('go-stats').innerHTML = rows.map(([k, v]) => `<div class="go-stat"><span>${k}</span><b>${v}</b></div>`).join('');
    const r = g.lastResult;
    const unlocked = r ? r.gained.flatMap((x) => x.unlocks.map((u) => u.label)) : [];
    $('go-xp').innerHTML = !r ? '' : `<div class="xl"><span>Kills and medals</span><b>+${Math.max(0, r.killXp).toLocaleString()} XP</b></div>
        <div class="xl"><span>${win ? 'Win' : 'Match'} bonus</span><b>+${r.bonus.toLocaleString()} XP</b></div>
        ${r.levelAfter > r.levelBefore ? `<div class="xl"><span>Level up!</span><b>${r.levelBefore} → ${r.levelAfter}</b></div>` : ''}
        ${unlocked.length ? `<div class="newu">Unlocked: ${unlocked.slice(0, 12).join(', ')}${unlocked.length > 12 ? '…' : ''}</div>` : ''}`;
    $('btn-again').textContent = g.net.room ? 'Back to lobby' : 'Play again';
    this.over.classList.remove('hidden');
  }
}

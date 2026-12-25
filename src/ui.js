// Menus: title, first-play login, top bar tabs, lobby, settings, pause and results.
import { TACTICALS } from './gear.js';
import { Net } from './net.js';
import { KINDS } from './matchmaking.js';
import { QUICK } from './quickchat.js';
import { MODES, MODE_ORDER, ONLINE_MODES } from './modes.js';
import { GUNS, SLOTS, ATTACHMENTS, CAMOS, slotDefault, computeStats } from './weapondata.js';
import { DIFFICULTY } from './ai.js';
import { DEFAULT_SETTINGS } from './main.js';
import { renderCareer, renderBoard, renderDaily, dailyRows } from './career.js';
import { WILD, wildFor } from './wildcards.js';
import { renderClan, tagged } from './clan.js';
import { mapPic, myMaps, idOf } from './custommap.js';
import { Maker } from './maker.js';
import { renderEvent, eventLine, eventNow, eventPic, spanText } from './event.js';
import { icon, gunPic, at } from './icons.js';
import { renderStory } from './zm_story.js';
import { renderSeason, seasonButton, seasonResult } from './season.js';
import { badge, cardCss, lookOfMine } from './looks.js';
import { renderRanked, fetchBoard, rankLine, rankResult, rankOf, emblem, rankRecord } from './ranked.js';
import { plan as dailyPlan, board as dailyBoard, lineOf, MEDALS } from './daily.js';
import { TIMES, SKIES, lookOf, lookName } from './weather.js';
import { MAPS, MAP_ORDER } from './maps.js';
import { LAYOUTS } from './gamepad.js';
import { HEAR, muteButton, renderPlayers } from './players.js';
import { teamTable, zombieTable } from './board.js';
import { Gunsmith } from './gunsmith.js';
import { usePreset, isGfx } from './graphics.js';
import { PARTS, PRESETS, SLOTS as HUD_SLOTS, slotName, resolveLayout, layoutPreview } from './hudlayout.js';
import { SKILLS, PLACEMENT, skillLabel, tooEasy } from './skill.js';
import { MAP_INFO, sizesFor, ZMAPS, isZm, zmMap } from './mapinfo.js';
import { MISSIONS, MISSION_ORDER, isMs, msOfMap, starsOf, allStars, starRow, starGoals } from './missioninfo.js';
import { prestigeBadge, PERKS, PERK_TIERS, MAX_LEVEL, rankName, unlockLevel, unlocksAt } from './progression.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* storage unavailable */ } }
};
const ZNOTES = { ravenmoor: 'Infirmary', frostholt: 'Railway station', candlewick: 'Fairground' };
const START_KEY = 'hardline-start'; // how this device first chose to play: 'guest' or 'login'
// Only touches the page when something changed, so a button is never swapped out mid-click.
function setHTML(el, html) {
  if (el._html === html) return false;
  el._html = html;
  el.innerHTML = html;
  return true;
}
const mapCard = (id, cls = '', note = '') => `<button class="map-card ${cls}" data-val="${id}" style="background-image:url(${mapPic(id)})"><span><b>${esc(MAPS[id].name)}</b><small>${note}</small></span></button>`;

const missionCard = (d, id, cls = '') => { const m = MISSIONS[id]; return `<button class="ms-card ${cls}" data-val="${id}" style="--pic:url(${mapPic(m.map)})"><small>${m.kind} · ${MAPS[m.map].name}</small><b>${m.name}</b><span>${m.desc}</span>${starRow(starsOf(d, id))}</button>`; };

// What the score in a mode is made of, and how much of it wins.
const goals = (modes, id) => (id === 'gungame' ? [] : [...new Set((MODES[id].limits || MODES[id].aims ? [20, 30, 50] : [10, 20, 30, 50]))].map((n) => [n, goalText(modes, id, n)]));
const goalText = (modes, id, n) => MODES[id].aims ? MODES[id].aims[n <= 20 ? 0 : n <= 30 ? 1 : 2] : `${modes.limitFor(id, n)} ${MODES[id].of || (id === 'hardpoint' ? 'points' : id === 'kc' ? 'tags' : 'kills')}`;

const pct = (v) => Math.round(v * 100) + '%';
const num1 = (v) => v.toFixed(1);
const shift = (v) => (v > 0 ? '+' : '') + Math.round(v * 100);
const OFF_ON = [['off', 'Off'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High']];
const COLOR_OPTS = [['#ffffff', 'White'], ['#7dff7a', 'Green'], ['#6fe6ff', 'Cyan'], ['#ffd34d', 'Yellow'], ['#ff5a4a', 'Red'], ['#ff7ad9', 'Pink']];
const SETTINGS_GROUPS = ['Graphics', 'Display', 'Controls', 'Controller', 'Touch', 'Crosshair', 'HUD', 'Weapon view', 'Audio', 'Players', 'How to play', 'Reset'];
// range | toggle | select (dropdown) | seg (row of buttons) | button
const SETTINGS_SCHEMA = [
  { group: 'Graphics', key: 'gfxPreset', label: 'Quality', type: 'seg', options: [['auto', 'Auto'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['ultra', 'Ultra']], note: 'Auto turns itself down if the game gets slow on your device. Changing anything below makes it your own mix.' },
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
  { group: 'Display', key: 'seeFar', label: 'Highlight far soldiers', type: 'seg', options: [['off', 'Off'], ['normal', 'Normal'], ['strong', 'Strong']], note: 'Soldiers far away get lighter, with an edge in their team color.' },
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
  { group: 'Controller', key: 'padSens', label: 'Controller sensitivity', type: 'range', min: 1, max: 10, step: 0.5, fmt: num1 },
  { group: 'Controller', key: 'padAds', label: 'Sensitivity while aiming', type: 'range', min: 0.3, max: 1.5, step: 0.05, fmt: pct },
  { group: 'Controller', key: 'padAssist', label: 'Aim help', type: 'seg', options: [['off', 'Off'], ['slow', 'Slow down'], ['full', 'Follow']], note: 'Slow down: turning is slower on an enemy. Follow: your aim also moves along with them a little.' },
  { group: 'Controller', key: 'padLayout', label: 'Buttons', type: 'select', options: Object.entries(LAYOUTS).map(([id, l]) => [id, l.name]) },
  { group: 'Controller', key: 'padSwap', label: 'Swap sticks', type: 'toggle', note: 'Move with the right stick and look with the left.' },
  { group: 'Controller', key: 'padDead', label: 'Dead zone', type: 'range', min: 0.04, max: 0.35, step: 0.01, fmt: pct, note: 'Raise it if your view moves by itself.' },
  { group: 'Controller', key: 'padInvert', label: 'Invert up and down', type: 'toggle' },
  { group: 'Controller', key: 'padRumble', label: 'Vibration', type: 'toggle' },
  { group: 'Touch', type: 'layouts' },
  { group: 'Touch', type: 'button', action: 'hudEditor', label: 'Make your own', note: 'Move, resize or hide any button, starting from the layout you picked.' },
  { group: 'Touch', key: 'tapAim', label: 'Tap to aim', type: 'toggle', note: 'Tap the screen once to aim, tap again to stop.' },
  { group: 'Touch', key: 'touchAdsHold', label: 'Aim button', type: 'seg', options: [['false', 'Tap'], ['true', 'Hold']] },
  { group: 'Touch', key: 'btnScale', label: 'Button size', type: 'range', min: 0.7, max: 1.4, step: 0.05, fmt: pct },
  { group: 'Touch', key: 'btnOpacity', label: 'Button opacity', type: 'range', min: 0.15, max: 1, step: 0.05, fmt: pct },
  { group: 'Crosshair', key: 'crosshairStyle', label: 'Style', type: 'seg', options: [['cross', 'Cross'], ['tee', 'T-shape'], ['circle', 'Circle'], ['dot', 'Dot']] },
  { group: 'Crosshair', key: 'crosshairColor', label: 'Color', type: 'select', options: COLOR_OPTS },
  { group: 'Crosshair', key: 'crosshairSize', label: 'Size', type: 'range', min: 0.6, max: 2, step: 0.05, fmt: pct },
  { group: 'Crosshair', key: 'crosshairOpacity', label: 'Opacity', type: 'range', min: 0.2, max: 1, step: 0.05, fmt: pct },
  { group: 'Crosshair', key: 'crosshairDot', label: 'Center dot', type: 'toggle' },
  { group: 'HUD', key: 'hudScale', label: 'HUD size', type: 'range', min: 0.7, max: 1.4, step: 0.05, fmt: pct, note: 'The game picks the right size for your screen. This makes it bigger or smaller.' },
  { group: 'HUD', key: 'showMinimap', label: 'Minimap', type: 'toggle' },
  { group: 'HUD', key: 'showKillfeed', label: 'Kill feed', type: 'toggle' },
  { group: 'HUD', key: 'finalCam', label: 'Last kill replay', type: 'toggle', note: 'Every match ends with the last kill in slow motion.' },
  { group: 'HUD', key: 'podium', label: 'Top three after a match', type: 'toggle', note: 'The best players step forward before the results.' },
  { group: 'HUD', key: 'killCam', label: 'Kill cam', type: 'toggle', note: 'After you die, see it from the view of whoever got you.' },
  { group: 'HUD', key: 'showNames', label: 'Teammate names', type: 'toggle' },
  { group: 'HUD', key: 'damageNumbers', label: 'Damage numbers', type: 'toggle' },
  { group: 'HUD', key: 'tracerColor', label: 'Your tracer color', type: 'select', options: [['default', 'Amber'], ['red', 'Red'], ['green', 'Green'], ['cyan', 'Cyan'], ['purple', 'Purple'], ['white', 'White']] },
  { group: 'Weapon view', key: 'viewScale', label: 'Weapon size', type: 'range', min: 0.6, max: 1.1, step: 0.05, fmt: pct },
  { group: 'Weapon view', key: 'viewX', label: 'Move left or right', type: 'range', min: -0.08, max: 0.08, step: 0.01, fmt: shift },
  { group: 'Weapon view', key: 'viewY', label: 'Move down or up', type: 'range', min: -0.06, max: 0.06, step: 0.01, fmt: shift },
  { group: 'Weapon view', key: 'viewZ', label: 'Move back or forward', type: 'range', min: -0.1, max: 0.1, step: 0.01, fmt: shift },
  { group: 'Weapon view', key: 'weaponSway', label: 'Weapon sway and bob', type: 'range', min: 0, max: 1.5, step: 0.05, fmt: pct },
  { group: 'Audio', key: 'volume', label: 'Volume', type: 'range', min: 0, max: 1, step: 0.05, fmt: pct },
  { group: 'Audio', key: 'musicVol', label: 'Music', type: 'range', min: 0, max: 1, step: 0.05, fmt: pct },
  { group: 'Audio', key: 'announcerVol', label: 'Announcer', type: 'range', min: 0, max: 1, step: 0.05, fmt: pct },
  { group: 'Audio', key: 'announcerVoice', label: 'Announcer voice', type: 'seg', options: [['man', 'Man'], ['woman', 'Woman']], note: 'Tap one to hear it.' },
  { group: 'Audio', key: 'footstepVol', label: 'Footsteps', type: 'range', min: 0, max: 2, step: 0.1, fmt: pct },
  { group: 'Audio', key: 'hitSounds', label: 'Hit marker sounds', type: 'toggle' },
  { group: 'Players', key: 'chatFrom', label: 'Show messages from', type: 'seg', options: HEAR, note: 'Chat and quick messages in online rooms.' },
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
    on('ts-single', () => { const s = this.game.settings; if ((MODES[s.mode] || MODES.tdm).alone) { s.mode = this.vsMode || 'tdm'; this.game.saveSettings(); this.buildMatchOptions(); } this.showMenu('play'); });
    on('ts-zombies', () => { this.showMenu('play', false); this.playZombies(); });
    on('ts-missions', () => { this.showMenu('play', false); this.playMode('mission'); });
    on('ts-daily', () => this.showMenu('daily')); on('play-daily', () => this.setTab('daily')); on('ts-event', () => this.showMenu('event')); on('ts-ranked', () => this.showMenu('ranked')); on('ts-season', () => this.showMenu('season')); on('play-season', () => this.setTab('season')); on('zm-story', () => this.setTab('story')); on('play-ranked', () => this.setTab('ranked')); on('play-event', () => this.setTab('event')); for (const b of $('soc-seg').children) b.addEventListener('click', () => { this.click(); this.socTab = b.dataset.v; this.renderSocial(); if (b.dataset.v === 'clan') this.game.clan.fetch(); });
    on('ts-train', () => this.game.startTraining());
    for (const id of ['ts-range', 'lo-range']) on(id, () => this.game.startTraining('range'));
    on('btn-guns', () => this.gunsmith.open(0));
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
    on('btn-deploy', () => this.game.launch());
    on('loadout-primary', () => this.gunsmith.open(0));
    on('loadout-secondary', () => this.gunsmith.open(1));
    on('lo-rename', () => this.renameLoadout());
    on('btn-progress', () => this.showRoadmap());
    on('progress-close', () => $('progress').classList.add('hidden'));
    on('btn-resume', () => this.game.resume());
    on('btn-quit', () => this.game.quitToMenu());
    on('btn-again', () => { if (this.game.net.room) this.game.quitToMenu(); else this.game.launch(); });
    on('btn-menu', () => { if (this.game.finder.open) this.game.finder.stop(); this.game.quitToMenu(); if (this.game.net.room) this.setTab('play'); });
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

    this.maker = new Maker(this.game);
    this.renderProgress();
    this.setupOnline();
    this.setupSocial();
    this.setupWelcome();
    this.checkRoomLink();
    setTimeout(() => this.maker.fromLink(), 700);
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

  // ---------------- skill rank ----------------
  skillTag(rank, note = '') { return SKILLS[rank] ? `<i class="sk sk${rank}">${skillLabel(rank)}${note}</i>` : ''; }

  // Tells the player, before they start, when a bot level is below their rank.
  diffNote(el, bd) {
    const sk = this.game.skill, easy = tooEasy(sk, bd);
    el.className = 'diff-note' + (easy ? ' warn' : '');
    setHTML(el, easy ? `<b>You are ranked ${skillLabel(sk.rank)}.</b> ${DIFFICULTY[bd].label} bots are below that, so you will not get XP and kills will not count for your guns.`
      : sk.rank < 0 ? `<b>Finding your rank:</b> match ${sk.games + 1} of ${PLACEMENT}. After that you get a skill rank based on how well you play.` : '');
  }

  diffOptions() {
    const sk = this.game.skill;
    return Object.entries(DIFFICULTY).map(([k, v]) => [k, v.label + (tooEasy(sk, k) ? '<small>No XP</small>' : '')]);
  }

  // ---------------- player chip ----------------
  updateChip() {
    const a = this.game.account, pr = this.game.profile, info = pr.info;
    const loading = a && !a.loaded && !a.name && store.get(START_KEY) === 'login';
    const look = lookOfMine(pr.data); setHTML($('ts-season'), seasonButton(pr.data)); for (const id of ['rank-card', 'ts-card']) $(id).style.cssText = cardCss(look.c, 0.72);
    const html = `<span class="me-lv">${info.level}</span>${badge(look.b, 34)}<span class="me-in"><b>${prestigeBadge(pr.data.prestige)}${loading ? 'Loading…' : esc((a && a.name) || 'Guest')}</b>` +
      `<span class="xp"><i style="width:${info.need ? Math.round((info.into / info.need) * 100) : 100}%"></i></span>` +
      `<small>${this.game.skill.rank >= 0 ? skillLabel(this.game.skill.rank) + ' player' : rankName(info.level)}${info.need ? ` · ${(info.need - info.into).toLocaleString()} XP to level ${info.level + 1}` : ' · max level'}</small></span>`;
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

  // Zombies has its own map and rules, so most of the match options go away.
  // zombies and missions have a page of their own; a mission still asks how good the bots are
  aloneMode(kind) {
    const on = !!kind; for (const id of ['opt-score', 'opt-wild', 'wild-note', 'opt-difficulty', 'diff-note', 'opt-time', 'opt-sky']) { if (kind === 'mission' && /diff/.test(id)) { $(id).classList.remove('gone'); $(id).previousElementSibling.classList.remove('gone'); continue; } const e = $(id), h = e.previousElementSibling; e.classList.toggle('gone', on); if (h && h.tagName === 'H3') h.classList.toggle('gone', on); }
    $('opt-more').classList.toggle('gone', on); $('opt-map').classList.toggle('gone', on); $('zm-info').classList.toggle('gone', kind !== 'zombies'); $('ms-info').classList.toggle('gone', kind !== 'mission'); $('opt-map').previousElementSibling.textContent = kind === 'mission' ? 'Mission' : 'Map';
  }
  missionOptions(m, pick) {
    const s = this.game.settings, d = this.game.profile.data, n = Math.min(4, s.teamSize), id = isMs(s.mission) ? s.mission : 'raid', M = MISSIONS[id]; $('mode-desc').textContent = m.desc; $('team-size-label').textContent = n > 1 ? `you and ${n - 1} bot teammate${n > 2 ? 's' : ''}` : 'on your own';
    this.seg($('opt-team'), [1, 2, 3, 4].map((k) => [k, k === 1 ? 'Solo' : `${k} players`]), n, pick('teamSize', true)); $('opt-team').classList.remove('many'); this.diffNote($('diff-note'), s.difficulty);
    const got = (d.ms && d.ms[id] && d.ms[id].g) || []; if (setHTML($('ms-info'), `<div class="ms-cards">${MISSION_ORDER.map((q) => missionCard(d, q, q === id ? 'selected' : '')).join('')}</div><ul class="ms-goals">${starGoals(id).map((t, i) => `<li class="${got[i] ? 'on' : ''}"><i>★</i>${t}</li>`).join('')}</ul><p class="hint">Stars add up over several tries. Host a room in Multiplayer and pick Missions to play with friends.</p>`)) this.choices($('ms-info').firstChild, id, pick('mission'));
    $('play-sum').innerHTML = `<b>${M.name}</b> · ${M.kind} · ${n > 1 ? `you + ${n - 1}` : 'solo'} · ${DIFFICULTY[s.difficulty].label} bots`;
  }
  zombieOptions(m, pick) {
    const s = this.game.settings, n = Math.min(4, s.teamSize), best = this.game.profile.data.zmBest || 0; $('mode-desc').textContent = m.desc; $('team-size-label').textContent = n > 1 ? `you and ${n - 1} bot teammate${n > 2 ? 's' : ''}` : 'on your own';
    this.seg($('opt-team'), [1, 2, 3, 4].map((k) => [k, k === 1 ? 'Solo' : `${k} players`]), n, pick('teamSize', true)); $('opt-team').classList.remove('many');
    setHTML($('zm-map'), Object.keys(ZMAPS).map((id) => mapCard(id, '', ZNOTES[id])).join('')); this.choices($('zm-map'), ZMAPS[s.zmap] ? s.zmap : 'ravenmoor', pick('zmap'));
    $('play-sum').innerHTML = `<b>${MAPS[ZMAPS[s.zmap] ? s.zmap : 'ravenmoor'].name}</b> · Zombies · ${n > 1 ? `you + ${n - 1}` : 'solo'}${best ? ` · best: round ${best}` : ''}`;
  }

  // ---------------- loadout ----------------
  renderPerks() {
    const g = this.game, s = g.settings, pr = g.profile;
    g.loadoutBuilds();
    const wrap = $('perk-panel');
    wrap.innerHTML = PERK_TIERS.map((tier, ti) => `<div class="perk-tier"><div class="perk-tier-name">${tier.sub}</div><div class="perk-row">` +
      Object.entries(PERKS).filter(([, p]) => p.tier === ti).map(([id, p]) => {
        const locked = !pr.isUnlocked('perk', id);
        return `<button class="perk-btn${s.perks[ti] === id ? ' selected' : ''}${locked ? ' locked' : ''}" data-perk="${id}"><span class="pi">${icon(id)}</span><span class="pn">${p.name}</span>${locked ? `<span class="lv">${icon('lock')}Level ${p.level}</span>` : ''}</button>`;
      }).join('') + '</div></div>').join('') + `<div class="perk-tier"><div class="perk-tier-name">Special grenade</div><div class="perk-row">${Object.entries(TACTICALS).map(([id, n]) => `<button class="perk-btn tac-btn${(s.tactical || 'smoke') === id ? ' selected' : ''}" data-tac="${id}"><span class="pi">${icon(id)}</span><span class="pn">${n}</span></button>`).join('')}</div></div>` + '<div class="perk-desc"></div>';
    wrap.querySelectorAll('.tac-btn').forEach((b) => b.addEventListener('click', () => { this.click(); s.tactical = b.dataset.tac; g.saveSettings(); this.renderPerks(); wrap.querySelector('.perk-desc').innerHTML = s.tactical === 'smoke' ? '<b>Smoke:</b> A thick cloud that enemies cannot see through.' : '<b>Flash:</b> Blinds everyone who is looking. That includes you!'; }));
    const desc = wrap.querySelector('.perk-desc');
    const show = (id) => { desc.innerHTML = id ? `<b>${PERKS[id].name}:</b> ${PERKS[id].desc}` : '<span class="note">Tap a perk to see what it does. You can use one from each row.</span>'; };
    show(this.lastPerk);
    wrap.querySelectorAll('.perk-btn[data-perk]').forEach((b) => {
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

  loadoutName(i) { return this.game.loadoutList[i].name || 'Loadout ' + (i + 1); }

  renderLoadoutTabs() {
    const g = this.game, list = g.loadoutList;
    this.seg($('lo-tabs'), list.map((l, i) => [i, esc(this.loadoutName(i))]), g.settings.loadout, (v) => { g.switchLoadout(+v); this.renderProgress(); });
    this.seg($('lo-pause'), list.map((l, i) => [i, i + 1]), g.settings.loadout, (v) => {
      g.switchLoadout(+v);
      $('lo-note').textContent = this.loadoutName(+v) + ' is ready when you respawn.';
    });
  }

  renameLoadout() {
    const i = this.game.settings.loadout, tab = $('lo-tabs').children[i];
    if (tab.querySelector('input')) return;
    tab.innerHTML = `<input class="txt lo-name" maxlength="14" value="${esc(this.loadoutName(i))}" aria-label="Loadout name" />`;
    const box = tab.firstChild;
    const done = () => {
      const v = box.value.trim();
      this.game.loadoutList[i].name = v === 'Loadout ' + (i + 1) ? '' : v.slice(0, 14);
      this.game.saveSettings();
      $('lo-tabs')._opts = null;
      this.renderLoadoutTabs();
    };
    box.addEventListener('blur', done);
    box.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') box.blur(); });
    box.addEventListener('click', (e) => e.stopPropagation());
    box.focus(); box.select();
  }

  renderLoadout() {
    this.renderLoadoutTabs();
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
    const key = JSON.stringify(build), pics = this.gunShots ||= new Map();
    el.innerHTML = `<div class="lc-top"><span class="lc-name">${g.name}</span><span class="lc-type">${g.type}</span><span class="lc-go">Customize</span></div>
      <div class="lc-pic"><img alt="" src="${pics.get(key) || gunPic(build.id)}"></div>
      <div class="lc-att">${parts.length ? parts.map((p) => `<i>${p}</i>`).join('') : '<span>No attachments yet</span>'}</div><div class="stats">${bars}</div>`;
    el.dataset.build = pics.has(key) || !parts.length ? '' : key; if (this.showing('loadout')) this.gunPictures();
  }

  // Guns with attachments or a camo get their own picture, made once each.
  gunPictures() {
    clearTimeout(this.picWait); this.picWait = setTimeout(() => {
      if (!this.showing('loadout') || this.gunsmith.isOpen) return; for (const id of ['loadout-primary', 'loadout-secondary']) { const el = $(id), key = el.dataset.build; if (!key) continue; el.dataset.build = '';
        try { const pic = this.gunsmith.shot(JSON.parse(key)); this.gunShots.set(key, pic); el.querySelector('.lc-pic img').src = pic; } catch (e) { console.warn('gun picture', e); } }
    }, 120);
  }

  // ---------------- single player setup ----------------
  ownMaps() { return myMaps(this.game.profile.data).map(idOf).filter((id) => MAPS[id]); }
  buildMatchOptions() {
    const g = this.game, s = g.settings; if (!MAPS[s.map] || (MAPS[s.map].own && !this.ownMaps().includes(s.map))) s.map = 'dock';
    const pick = (key, num) => (v) => { s[key] = num ? +v : v; g.saveSettings(); summary(); };
    const summary = () => {
      const m = MODES[s.mode] || MODES.tdm; this.aloneMode(m.alone ? (MODES[s.mode] ? s.mode : '') : ''); if (m.alone) { if (s.mode === 'mission') this.missionOptions(m, pick); else this.zombieOptions(m, pick); return; }
      this.seg($('opt-score'), [20, 30, 50].map((v, i) => [v, m.aims ? m.aims[i] : m.limits ? `${m.limits[i]} ${m.of}` : String(v)]), s.scoreLimit, pick('scoreLimit', true));
      const n = Math.min(s.teamSize, MAP_INFO[s.map].max);
      $('mode-desc').textContent = m.desc; const cards = [...wildFor(s.mode).map((id) => [id, id === 'none' ? 'Off' : WILD[id].name]), ['luck', 'Surprise me']], wild = cards.some(([id]) => id === s.wild) ? s.wild : 'none';
      this.seg($('opt-wild'), cards, wild, pick('wild')); $('wild-note').textContent = wild === 'luck' ? 'A different silly rule every match.' : wild === 'none' ? 'Add one silly rule to the match.' : WILD[wild].desc;
      $('team-size-label').textContent = n > 1 ? `you and ${n - 1} bot${n > 2 ? 's' : ''} against ${n}` : 'you against 1';
      $('play-sum').innerHTML = `<b>${esc(MAPS[s.map].name)}</b> · ${m.name} · ${n}v${n} · ${DIFFICULTY[s.difficulty].label} bots${wild === 'none' ? '' : ` · <em class="wc">${wild === 'luck' ? 'Surprise card' : WILD[wild].name}</em>`}${lookName(lookOf(s.time, s.sky)) ? ' · ' + lookName(lookOf(s.time, s.sky)) : ''}${tooEasy(g.skill, s.difficulty) ? ' · <em>no XP</em>' : ''}`;
      this.diffNote($('diff-note'), s.difficulty); const sky = lookName(lookOf(s.time, s.sky)); $('more-sum').textContent = [m.aims || m.limits ? '' : `first to ${s.scoreLimit}`, wild === 'none' ? '' : wild === 'luck' ? 'surprise card' : WILD[wild].name, sky].filter(Boolean).join(', ');
      this.seg($('opt-time'), TIMES, s.time, pick('time')); this.seg($('opt-sky'), SKIES, s.sky, pick('sky'));
      const sizes = sizesFor(s.map);
      this.seg($('opt-team'), sizes.map((k) => [k, `${k}v${k}`]), n, pick('teamSize', true));
      $('opt-team').classList.toggle('many', sizes.length > 6);
    };
    this.seg($('opt-mode'), MODE_ORDER.map((id) => [id, `${icon(id)}<span>${MODES[id].name}</span>`]), s.mode, (v) => { if (!MODES[v].alone) this.vsMode = v; pick('mode')(v); });
    this.seg($('opt-difficulty'), this.diffOptions(), s.difficulty, pick('difficulty'));

    setHTML($('opt-map'), MAP_ORDER.map((id) => {
      const locked = !g.profile.isUnlocked('map', id);
      return mapCard(id, locked ? 'locked' : '', locked ? icon('lock') + 'Level ' + unlockLevel('map', id) : MAPS[id].desc);
    }).join('') + this.ownMaps().map((id) => mapCard(id, 'own', 'Your map')).join('') + `<button class="map-card make" data-maker="1">${icon('edit')}<span><b>Map maker</b><small>Build your own</small></span></button>`);
    $('opt-map').querySelector('[data-maker]').onclick = () => { this.click(); this.setTab('maker'); };
    this.choices($('opt-map'), s.map, pick('map'));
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
      b.innerHTML = `${icon(g)}<span>${g}</span>`;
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
      body.innerHTML = $(this.game.pad.on ? 'controls-pad' : this.game.isTouchUI() ? 'controls-mobile' : 'controls-pc').innerHTML + $('keys-help').querySelector('.hint').outerHTML;
      return;
    }
    for (const item of SETTINGS_SCHEMA) if (item.group === this.group) body.appendChild(this.settingRow(item, s, container));
    if (this.group === 'Controller') this.padChart(body); else if (this.group === 'Players') renderPlayers(this, body);
  }
  // which button does what, with the layout you picked
  padChart(body) {
    let el = body.querySelector('.pad-chart'); if (!el) { el = document.createElement('div'); el.className = 'pad-chart'; body.appendChild(el); }
    el.innerHTML = this.game.pad.chart().map(([b, t]) => `<div><kbd>${b}</kbd><span>${t}</span></div>`).join('');
  }

  // Cards with a picture of each ready-made layout, then the player's own ones.
  layoutCards(s, container) {
    const g = this.game, el = document.createElement('div');
    el.className = 'hud-cards';
    const own = HUD_SLOTS.filter((id) => s.huds[id]);
    el.innerHTML = [...Object.keys(PRESETS), ...own].map((id) => `<button class="hud-card${s.hudPreset === id ? ' selected' : ''}" data-val="${id}">${layoutPreview(resolveLayout({ ...s, hudPreset: id }, g.fit.w > g.fit.h ? g.fit : { ...g.fit, w: g.fit.h, h: g.fit.w }))}<b>${PRESETS[id] ? PRESETS[id].name : slotName(id)}</b><small>${PRESETS[id] ? PRESETS[id].desc : 'Made by you.'}</small></button>`).join('');
    this.choices(el, s.hudPreset, (id) => { s.hudPreset = id; g.applySettings(); });
    return el;
  }

  settingRow(item, s, container) {
    if (item.type === 'layouts') return this.layoutCards(s, container);
    const row = document.createElement(item.type === 'seg' || item.type === 'button' ? 'div' : 'label');
    row.className = 'set-row';
    row.innerHTML = `<span class="set-label">${item.label}${item.note ? `<small>${item.note}</small>` : ''}</span><span class="set-ctl"></span>`;
    const ctl = row.lastChild;
    const body = () => container.querySelector('.set-body'), change = (v) => {
      if (item.key === 'touchAdsHold') v = v === 'true';
      s[item.key] = v;
      if (item.key === 'gfxPreset') { s.gfxEase = s.gfxLite = 0; this.game.autoTune.stuck = false; this.game.autoTune.rest(); }
      if (item.key === 'gfxPreset') usePreset(s, v, this.game.isMobileDevice);
      else if (isGfx(item.key) && !['gfxFps', 'gfxColor'].includes(item.key) && s.gfxPreset !== 'custom') {
        s.gfxPreset = 'custom';
        container.querySelectorAll('[data-key="gfxPreset"] .selected').forEach((b) => b.classList.remove('selected'));
      }
      this.game.applySettings();
      if (item.key === 'announcerVoice') this.game.announcer.sample();
      if (item.key === 'gfxPreset' || item.key === 'hudMode') this.renderSettings(container); if (this.group === 'Controller') this.padChart(body());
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
      val.textContent = item.fmt(s[item.key]); const fill = () => input.style.setProperty('--v', ((input.value - item.min) / (item.max - item.min)) * 100 + '%'); fill();
      input.addEventListener('input', () => { fill(); val.textContent = item.fmt(+input.value); if (!item.onRelease) change(+input.value); });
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
    s.hudPreset = DEFAULT_SETTINGS.hudPreset;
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

  // ---------------- HUD editor ----------------
  setupHudEditor() {
    const he = this.he = { open: false, at: {}, sel: null, drag: null }, g = this.game;
    const part = (el) => el.closest && Object.keys(PARTS).find((id) => el.closest('#' + id));
    he.layout = () => resolveLayout({ hudPreset: 'my1', huds: { my1: { base: he.base, at: he.at } } }, g.fit);
    he.draw = () => {
      const l = he.layout(), c = he.sel && l[he.sel];
      g.applyHudLayout(l);
      for (const id of Object.keys(PARTS)) $(id).classList.toggle('sel', id === he.sel);
      $('he-part').textContent = c ? PARTS[he.sel] + (c.off ? ' (hidden)' : '') : 'Tap a button, then drag it';
      $('he-size').disabled = $('he-hide').disabled = !c;
      $('he-size').value = c ? c.s : 1;
      $('he-hide').textContent = c && c.off ? 'Show' : 'Hide';
      $('he-base').value = he.base;
    };
    const set = (o) => { he.at[he.sel] = { ...he.layout()[he.sel], ...he.at[he.sel], ...o }; he.draw(); };
    const down = (e) => {
      if (!he.open) return;
      const id = part(e.target);
      if (!id) return;
      e.preventDefault(); e.stopPropagation();
      he.sel = id;
      const c = he.layout()[id];
      he.drag = { id: e.pointerId, dx: e.clientX / innerWidth - c.x, dy: e.clientY / innerHeight - c.y };
      he.draw();
    };
    $('touch-ui').addEventListener('pointerdown', down);
    $('hud').addEventListener('pointerdown', down);
    window.addEventListener('pointermove', (e) => {
      const d = he.drag;
      if (!he.open || !d || d.id !== e.pointerId) return;
      if (d.box) { d.box.style.left = e.clientX - d.dx + 'px'; d.box.style.top = e.clientY - d.dy + 'px'; return; }
      set({ x: Math.max(0.02, Math.min(0.98, e.clientX / innerWidth - d.dx)), y: Math.max(0.03, Math.min(0.97, e.clientY / innerHeight - d.dy)) });
    });
    const up = (e) => { if (he.drag && he.drag.id === e.pointerId) he.drag = null; };
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    // the control box can be dragged out of the way by its title
    $('he-title').addEventListener('pointerdown', (e) => {
      const box = $('he-box'), z = g.fit.ui, r = box.getBoundingClientRect();
      e.preventDefault();
      box.style.transform = 'none';
      const at = (v) => v / z;
      box.style.left = at(r.left) + 'px'; box.style.top = at(r.top) + 'px';
      he.drag = { id: e.pointerId, box: { style: { set left(v) { box.style.left = at(parseFloat(v)) + 'px'; }, set top(v) { box.style.top = at(parseFloat(v)) + 'px'; } } }, dx: e.clientX - r.left, dy: e.clientY - r.top };
    });
    $('he-base').innerHTML = Object.entries(PRESETS).map(([id, p]) => `<option value="${id}">${p.name}</option>`).join('');
    $('he-base').addEventListener('change', (e) => { he.base = e.target.value; he.at = {}; he.sel = null; he.draw(); });
    $('he-size').addEventListener('input', (e) => { if (he.sel) set({ s: +e.target.value }); });
    $('he-hide').addEventListener('click', () => { if (he.sel) set({ off: !he.layout()[he.sel].off }); });
    $('he-reset').addEventListener('click', () => { he.at = {}; he.draw(); });
    $('he-cancel').addEventListener('click', () => this.closeHudEditor(false));
    $('he-done').addEventListener('click', () => this.closeHudEditor(true));
  }

  openHudEditor() {
    if (!this.he) this.setupHudEditor();
    const he = this.he, g = this.game, s = g.settings, mine = s.huds[s.hudPreset];
    Object.assign(he, { open: true, sel: null, drag: null, base: mine ? mine.base : s.hudPreset, at: mine ? JSON.parse(JSON.stringify(mine.at)) : {} });
    // editing one of your own changes it; editing a ready-made one makes a new one (or replaces the last)
    he.slot = mine ? s.hudPreset : HUD_SLOTS.find((id) => !s.huds[id]) || HUD_SLOTS[HUD_SLOTS.length - 1];
    he.wasHidden = [$('touch-ui').classList.contains('hidden'), $('hud').classList.contains('hidden')];
    $('he-title').textContent = slotName(he.slot);
    $('he-box').removeAttribute('style');
    for (const id of ['touch-ui', 'hud']) { $(id).classList.remove('hidden'); $(id).classList.add('editing'); }
    document.body.classList.add('touch-mode');
    g.controls.editing = true;
    $('hud-editor').classList.remove('hidden');
    he.draw();
  }

  closeHudEditor(save) {
    const he = this.he, g = this.game;
    if (!he || !he.open) return;
    he.open = false;
    ['touch-ui', 'hud'].forEach((id, i) => { $(id).classList.remove('editing'); $(id).classList.toggle('hidden', he.wasHidden[i]); });
    for (const id of Object.keys(PARTS)) $(id).classList.remove('sel');
    g.controls.editing = false;
    $('hud-editor').classList.add('hidden');
    if (save) { g.settings.huds = { ...g.settings.huds, [he.slot]: { base: he.base, at: he.at } }; g.settings.hudPreset = he.slot; }
    g.applySettings(!save);
    const box = $(g.state === 'paused' ? 'pause-settings' : 'menu-settings');
    this.renderSettings(box);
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
    this.updateChip(); const ev = eventNow(); $('ts-event').classList.toggle('gone', !ev.live); this.titleTiles(ev); const d = this.game.profile.data; $('ts-new').classList.toggle('hidden', !!d.trained || this.game.profile.level > 3);
    this.titleEl.classList.remove('hidden');
  }

  titleTiles(ev) {
    const d = this.game.profile.data, day = dailyPlan(), s = this.game.settings, set = (id, ic, text, pic) => { const el = $('ts-' + id); setHTML(el.querySelector('.tile-ic'), ic); el.querySelector('small').textContent = text; if (pic) el.style.setProperty('--pic', `url(${at(pic)})`); };
    set('ranked', emblem(rankRecord(d).p, 34), rankOf(rankRecord(d).p)); set('zombies', icon('zombies'), d.zmBest ? `Best: round ${d.zmBest}` : 'How long can you last?', `maps/${ZMAPS[s.zmap] ? s.zmap : 'ravenmoor'}.jpg`);
    set('missions', icon('mission'), `${allStars(d)} of ${MISSION_ORDER.length * 3} stars`, `maps/${MISSIONS[isMs(s.mission) ? s.mission : 'raid'].map}.jpg`);
    if (ev.live) set('event', icon('event'), `${ev.name}, ${spanText(ev.left)} left`, eventPic(ev)); set('daily', icon('daily'), `${GUNS[day.gun].name} on ${MAPS[day.map].name}`, `maps/${day.map}.jpg`);
    set('train', icon('How to play'), 'Learn the controls', 'maps/outpost.jpg'); set('range', icon('range'), 'Try any gun', 'maps/killhouse.jpg');
  }

  // With no tab given (after a match) it returns to the lobby you are in, or the tab you left.
  showMenu(tab, auto = true) {
    this.hideAll();
    this.menu.classList.remove('hidden');
    this.renderProgress();
    this.setTab(tab || (this.game.net.room ? 'lobby' : this.tab), auto);
  }

  playZombies() { this.playMode('zombies'); }
  playMode(id) { this.game.settings.mode = id; this.game.saveSettings(); this.buildMatchOptions(); this.setTab('play'); }
  setTab(t, auto = true) {
    this.tab = t;
    this.menu.dataset.tab = t;
    document.querySelectorAll('.mtab').forEach((b) => b.classList.toggle('on', b.dataset.tab === t));
    document.querySelectorAll('.tabpane').forEach((p) => p.classList.toggle('hidden', p.id !== 'tab-' + t));
    $('rank-card').classList.toggle('on', t === 'account');
    this.menu.querySelector('.mbody').scrollTop = 0;
    if (t === 'settings') this.renderSettings($('menu-settings'));
    if (t === 'lobby') this.openLobby(auto);
    if (t === 'daily') { renderDaily(this, $('tab-daily')); if (this.game.account) this.game.account.loadProfiles(); }
    if (t === 'maker') this.maker.render($('tab-maker'));
    if (t === 'story') renderStory(this, $('tab-story')); if (t === 'event') renderEvent(this, $('tab-event')); if (t === 'season') renderSeason(this, $('tab-season')); if (t === 'ranked') { renderRanked(this, $('tab-ranked')); fetchBoard(this.game); }
    if (t === 'play') $('play-season').innerHTML = seasonButton(this.game.profile.data);
    if (t === 'play') { const [n, d] = rankLine(this.game.profile.data); $('play-ranked').innerHTML = `${emblem(rankRecord(this.game.profile.data).p, 38)}<b>${n}</b><span>${d}</span>`; }
    if (t === 'play') { const [n, d] = eventLine(); $('play-event').innerHTML = `${icon('event')}<b>${n}</b><span>${d}</span>`; $('play-event').classList.toggle('off', !eventNow().live); }
    if (t === 'play') $('play-daily').innerHTML = `${icon('daily')}<b>Daily challenge</b><span>${lineOf(dailyPlan())}</span>`; if (t === 'loadout') this.gunPictures();
    if (t === 'career') { this.pzAsk = false; renderCareer(this, $('tab-career')); }
    if (t === 'social' || t === 'account') { this.renderSocial(); if (t === 'social' && this.game.account) this.game.account.loadProfiles(); if (t === 'social' && this.socTab === 'clan') this.game.clan.fetch(); }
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
    this.game.account.markDirty();
    this.game.account.saveNow();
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
      return `<div class="fr-row"><b>${esc(p.name)}</b>${this.skillTag(p.skill ?? -1)}<i class="fr-lv">Level ${esc(p.level)}</i>${note ? `<i>${esc(note)}</i>` : `<button class="primary-btn" data-act="add" data-id="${esc(p.uid)}">Add</button>`}</div>`;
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
      return `<div class="fr-row" style='${cardCss(p.nc, 0.72)}'><span class="dot ${on ? 'on' : ''}"></span>${badge(p.bg, 26)}<b>${prestigeBadge(p.prestige)}${esc(p.name)}</b>${this.skillTag(p.skill ?? -1)}${inLobby ? '' : `<i class="fr-lv">Level ${esc(p.level)}</i>`}${tail}</div>`;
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
      $('acc-status').textContent = a.status;
      $('acc-email-box').classList.toggle('hidden', !a.authApi);
      if (a.authApi) {
        const em = a.authApi.email();
        $('acc-email-state').textContent = em ? 'Logged in as ' + em : 'You are playing as a guest, so your progress can be lost if you clear this browser. Create an account to keep it and play anywhere.';
        $('acc-email-form').classList.toggle('hidden', !!em);
        $('em-out').classList.toggle('hidden', !em);
      }
      const pr = this.game.profile;
      setHTML($('acc-card'), [['Level', pr.level], ['Kills', pr.data.kills], ['Wins', pr.data.wins], ['Matches', pr.data.matches]].map(([k, v]) => `<div><b>${v}</b><span>${k}</span></div>`).join(''));
      const sk = this.game.skill;
      setHTML($('acc-rank'), sk.rank >= 0
        ? `<span>Skill rank</span><b class="sk sk${sk.rank}">${skillLabel(sk.rank)}</b><p>You play best against ${skillLabel(sk.rank)} bots. Everyone can see this rank on your profile. ${sk.rank < 3 ? 'Play well and it goes up.' : 'This is the highest rank.'}</p>`
        : `<span>Skill rank</span><b class="sk">Not ranked yet</b><p>Finish ${PLACEMENT - sk.games} more match${PLACEMENT - sk.games === 1 ? '' : 'es'} against bots to get your rank.</p>`);
    }
    if (this.showing('daily')) renderDaily(this, $('tab-daily'));
    if (this.showing('social')) {
      const clan = this.socTab === 'clan'; for (const b of $('soc-seg').children) b.classList.toggle('selected', (b.dataset.v === 'clan') === clan); $('soc-friends').classList.toggle('gone', clan); $('soc-clan').classList.toggle('gone', !clan); if (clan) renderClan(this, $('soc-clan'));
      setHTML($('fr-requests'), a.incoming.map((r) => `<div class="fr-row req"><b>${esc(r.fromName || 'Player')}</b><button class="primary-btn" data-act="accept" data-id="${esc(r.id)}">Accept</button><button class="ghost-btn" data-act="decline" data-id="${esc(r.id)}">Decline</button></div>`).join(''));
      setHTML($('fr-list'), this.friendRows(false) || `<div class="fr-empty">${a.cloudAvailable ? 'No friends yet. Search for their name to add them.' : a.loaded ? 'Can\'t connect right now. Check your internet and reload.' : 'Loading…'}</div>`);
      renderBoard(this, $('fr-board'));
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
    const F = this.game.finder; F.onChange = () => { if (this.showing('lobby')) this.renderOnline(); };
    $('on-find').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; this.click(); if (b.dataset.kind) F.find(b.dataset.kind); else { F.stop(); this.openLobby(true); } });
    $('on-quick').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { this.click(); net.sendChat(b.textContent); } });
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
    $('on-roster').addEventListener('click', (e) => { const b = e.target.closest('[data-mute]'); if (b) { this.click(); this.game.mutes.toggle(b.dataset.mute, b.dataset.name); this.renderOnline(); } });
    net.onChange = () => { this.updateChip(); if (this.showing('lobby')) this.renderOnline(); this.renderVote(); };
    net.onVote = () => this.renderVote();
    for (const id of ['go-vote', 'on-wild']) $(id).addEventListener('click', (e) => { const b = e.target.closest('[data-card]'); if (b) { this.click(); const me = net.me(); net.setPresence({ wv: me && me.presence.wv === b.dataset.card ? '' : b.dataset.card }); this.renderVote(); } });
    for (const id of ['go-vote', 'on-vote']) $(id).addEventListener('click', (e) => { const b = e.target.closest('[data-val]'); if (b) { this.click(); net.vote.pick(b.dataset.val); this.renderVote(); } });
  }

  // The vote for the next map: on the results screen, and in the lobby for whoever is back there already.
  renderVote() {
    const net = this.game.net, v = net.vote, here = !!net.room && !net.inMatch && this.game.state !== 'playing', mine = v.mine;
    const html = !here ? '' : v.active ? `<h2>Vote for the next ${v.ms ? 'mission' : 'map'} <span class="note">${v.left} s</span></h2><div class="vote-row">${v.maps.map((id) => { const who = v.votes(id); return `<button class="map-card${id === mine ? ' selected' : ''}" data-val="${id}" style="background-image:url(maps/${id}.jpg)"><span><b>${v.ms && msOfMap(id) ? MISSIONS[msOfMap(id)].name : MAPS[id].name}</b><em>${who.length ? who.map((n) => `<i>${esc(n)}</i>`).join('') : 'No votes yet'}</em></span></button>`; }).join('')}</div>` : v.winner && MAPS[v.winner] ? `<p class="vote-won">Next map: <b>${MAPS[v.winner].name}</b></p>` : '';
    const rules = here && !net.undead && !net.onMission ? this.wildVote() : ''; setHTML($('on-wild'), rules); $('on-wild').classList.toggle('gone', !rules); setHTML($('go-vote'), html + rules); $('go-vote').classList.toggle('gone', !(html + rules));
    for (const id of ['on-vote']) { setHTML($(id), html); $(id).classList.toggle('gone', !html); }
  }

  // Everyone in the room can vote for the next match's wild card.
  wildVote() {
    const net = this.game.net, h = net.host(), gm = (h && h.presence.gm) || 'tdm', c = net.wildCount(), me = net.me(), mine = (me && me.presence.wv) || '', top = net.wildPick();
    return `<h2>Wild card <span class="note">${mine ? 'tap again to take your vote back' : 'everyone can vote'}</span></h2><div class="wild-row">${wildFor(gm).map((id) => `<button class="wild-card${id === mine ? ' selected' : ''}${top.includes(id) && c[id] ? ' top' : ''}" data-card="${id}" title="${WILD[id].desc}"><i>${icon(WILD[id].icon)}</i><b>${WILD[id].name}</b><em>${c[id] ? `${c[id]} vote${c[id] > 1 ? 's' : ''}` : ''}</em></button>`).join('')}</div>${mine ? `<p class="hint">${WILD[mine].desc}</p>` : ''}`;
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
      if (auto && !net.room && this.showing('lobby') && !this.game.finder.searching) return this.enterRoom(Net.makeCode(), true);
      if (auto) this.connecting = false;
      this.renderOnline();
      return null;
    });
  }

  canJoinLive() { const h = this.game.net.host(); return !!(h && !h.isMe && h.presence.live); }

  renderOnline() {
    const net = this.game.net, a = this.game.account, F = this.game.finder, seek = F.searching, inRoom = !!net.room && !seek, pub = F.open || seek;
    this.menu.classList.toggle('in-room', inRoom); this.renderFinder(pub);
    $('online-connect').classList.toggle('hidden', inRoom || this.connecting || seek);
    $('online-lobby').classList.toggle('hidden', !inRoom);
    $('on-name-box').classList.toggle('hidden', !!(a && a.name));
    $('online-status').textContent = this.connecting ? 'Connecting…'
      : net.mode === 'local' ? 'You are offline. Rooms only work between tabs on this device until you are connected.' : '';
    if (!inRoom) return; const boss = net.isHost && !pub; $('on-head').classList.toggle('gone', pub); $('on-say').classList.toggle('gone', pub); $('on-quick').classList.toggle('gone', !pub); if (pub) setHTML($('on-quick'), [...QUICK].slice(0, 8).map((t) => `<button class="chip">${t}</button>`).join(''));
    $('on-room').textContent = net.code.toUpperCase();
    const me = net.me(), hostPeer = net.host(), hp = (hostPeer && hostPeer.presence) || net.mine, s = this.game.settings;
    const people = net.roster();
    const map = MAPS[hp.map] ? hp.map : s.map, limit = +hp.limit || s.scoreLimit, bots = hp.bots | 0, fill = hp.fill | 0, bd = DIFFICULTY[hp.bd] ? hp.bd : s.difficulty, { time: tod, sky: wx } = lookOf(hp.tod, hp.wx), look = lookName({ time: tod, sky: wx }), zm = isZm(hp.gm), ms = isMs(hp.gm), one = zm || ms, kind = zm ? 'zm' : ms ? 'ms' : bots ? 'co' : 'vs', gm = !zm && ONLINE_MODES.includes(hp.gm) ? hp.gm : 'tdm', zmId = zmMap(hp.gm);

    this.game.stage.bar($('on-emotes')); $('on-stage').parentElement.classList.remove('gone');
    // players
    const row = (p) => `<div class="on-p${p.isMe ? ' mine' : ''}" style='${cardCss(p.presence.nc, 0.7)}'>${badge(p.presence.bg, 28) || `<i class="av">${esc(String(p.presence.n)[0].toUpperCase())}</i>`}<b>${esc(tagged(p.presence.n, p.presence.ct))}</b>${p.isMe ? '<small>you</small>' : ''}${this.skillTag(Number(p.presence.sk ?? -1))}` +
      (p.presence.host ? '<i class="rdy no">Host</i>' : p.presence.rdy ? '<i class="rdy">Ready ✓</i>' : '<i class="rdy no">Not ready</i>') + (p.isMe ? '' : muteButton(this.game, p)) + '</div>';
    const team = (side) => {
      const list = people.filter((p) => net.sideOf(p) === side);
      const open = `<div class="on-p open">${fill ? 'Bot, until someone joins' : 'Open spot'}</div>`.repeat(Math.max(0, (fill || (bots || one ? 4 : 3)) - list.length));
      return `<div class="on-team t${side}"><h4>${zm ? 'Survivors' : ms ? 'Your squad' : bots ? 'Your team' : side ? 'Red team' : 'Blue team'}</h4>${list.map(row).join('')}${open}</div>`;
    };
    setHTML($('on-roster'), team(0) + (zm ? `<div class="on-team t1"><h4>The horde</h4><div class="on-p"><i class="av">${icon('skull')}</i><b>Grows with your team</b></div></div>` : ms ? `<div class="on-team t1"><h4>The other side</h4><div class="on-p"><i class="av">${icon('skull')}</i><b>${DIFFICULTY[bd].label} bots</b></div></div>` : bots ? `<div class="on-team t1"><h4>Enemy bots</h4><div class="on-p"><i class="av">${bots}</i><b>${DIFFICULTY[bd].label} bots</b></div></div>` : team(1)));
    $('on-count').textContent = people.length === 1 ? 'just you so far' : people.length + ' here';
    $('on-team').classList.toggle('hidden', bots > 0 || one);

    // match options: the host picks, everyone else sees them
    $('on-cfg').classList.toggle('hidden', !boss);
    $('on-cfg-view').classList.toggle('hidden', boss);
    $('on-cfg-who').textContent = pub ? 'a new mode every time' : boss ? 'you choose' : 'the host chooses';
    if (boss) {
      const set = (c) => net.setConfig(...Object.values({ map, limit, bots, bd, tod, wx, gm: hp.gm || '', fill, ...c }));
      setHTML($('on-mode'), [['vs', 'Versus', 'Team against team'], ['co', 'Co-op', 'All of you against bots'], ['zm', 'Zombies', 'Survive together'], ['ms', 'Missions', 'Up to four of you']].map(([v, n, d]) => `<button data-v="${v}" class="${v === kind ? 'on' : ''}"><b>${n}</b><span>${d}</span></button>`).join(''));
      $('on-mode').querySelectorAll('button').forEach((el) => { el.onclick = () => { this.game.audio.uiClick(); const v = el.dataset.v; set(v === 'zm' ? { gm: zm ? hp.gm : 'zm', bots: 0, fill: 0 } : v === 'ms' ? { gm: ms ? hp.gm : 'raid', bots: 0, fill: 4 } : { gm: one ? '' : hp.gm || '', bots: v === 'co' ? bots || 6 : 0, fill: v === 'co' || ms ? 0 : fill }); }; });
      $('on-gm-box').classList.toggle('gone', one); $('on-ms').classList.toggle('gone', !ms); if (ms && setHTML($('on-mission'), MISSION_ORDER.map((q) => missionCard(this.game.profile.data, q, q === hp.gm ? 'selected' : '')).join(''))) this.choices($('on-mission'), hp.gm, (v) => set({ gm: v })); this.seg($('on-gm'), ONLINE_MODES.map((id) => [id, `${icon(id)}<span>${MODES[id].name}</span>`]), gm, (v) => set({ gm: v === 'tdm' ? '' : v })); $('on-gm-desc').textContent = MODES[gm].desc;
      setHTML($('on-zmap'), Object.keys(ZMAPS).map((id) => mapCard(id, '', ZNOTES[id])).join('')); this.choices($('on-zmap'), zmId, (v) => set({ gm: ZMAPS[v] }));
      $('on-zm').classList.toggle('gone', !zm); $('on-vs').classList.toggle('gone', one); $('on-bots-box').classList.toggle('gone', kind !== 'co'); $('on-fill-box').classList.toggle('gone', kind !== 'vs'); this.seg($('on-fill'), [[0, 'Off'], [3, '3 v 3'], [4, '4 v 4'], [5, '5 v 5'], [6, '6 v 6']], fill, (v) => set({ fill: +v }));
      this.seg($('on-time'), TIMES, tod, (v) => set({ tod: v })); this.seg($('on-sky'), SKIES, wx, (v) => set({ wx: v }));
      setHTML($('on-map'), [...new Set([...MAP_ORDER, ...this.ownMaps(), map])].map((id) => mapCard(id)).join(''));
      this.choices($('on-map'), map, (v) => set({ map: v }));
      const aims = goals(this.game.modes, gm); $('on-limit-box').classList.toggle('gone', !aims.length); $('on-limit-box').firstElementChild.textContent = MODES[gm].aims ? 'Match length' : 'First team to'; this.seg($('on-limit'), aims, aims.some(([n]) => n === limit) ? limit : 20, (v) => set({ limit: +v }));
      this.seg($('on-bots'), [[2, '2'], [3, '3'], [4, '4'], [6, '6'], [8, '8'], [12, '12']], bots, (v) => set({ bots: +v }));
      this.seg($('on-bdiff'), this.diffOptions(), bd, (v) => set({ bd: v }));
      this.diffNote($('on-diff-note'), bd);
      $('on-bdiff-box').classList.toggle('hidden', !bots && !fill && !ms);
    } else {
      setHTML($('on-cfg-view'), zm ? `<div class="map-card" style="background-image:url(maps/${zmId}.jpg)"><span><b>${MAPS[zmId].name}</b></span></div><div><p><b>Zombies</b></p><p>All of you against the horde. Friends can join while you play.</p></div>` : ms ? `<div class="map-card" style="background-image:url(maps/${MISSIONS[hp.gm].map}.jpg)"><span><b>${MISSIONS[hp.gm].name}</b></span></div><div><p><b>${MISSIONS[hp.gm].kind}</b></p><p>${MISSIONS[hp.gm].desc}</p><p>${fill ? 'Bots fill the squad up to four' : 'No bot teammates'}, against ${DIFFICULTY[bd].label} bots</p></div>` : `<div class="map-card" style="background-image:url(${mapPic(map)})"><span><b>${esc(MAPS[map].name)}</b></span></div><div><p><b>${MODES[gm].name}</b></p><p>${MODES[gm].desc}</p>${gm === 'gungame' ? '' : `<p>${MODES[gm].aims ? 'Match length:' : 'First team to'} <b>${goalText(this.game.modes, gm, limit)}</b></p>`}${look ? `<p>${look}</p>` : ''}<p>${bots ? `All of you against <b>${bots}</b> ${DIFFICULTY[bd].label} bots` : fill ? `Two teams of ${fill}. Bots fill the empty places` : 'Players only, no bots'}</p></div>`);
    }

    // bottom bar
    const others = people.filter((p) => !p.presence.host), ready = others.filter((p) => p.presence.rdy).length;
    const live = this.canJoinLive(), isReady = !!(me && me.presence.rdy);
    $('on-start').classList.toggle('hidden', !boss);
    $('on-ready').classList.toggle('hidden', boss || !hostPeer);
    $('on-ready').classList.toggle('on', isReady && !live);
    $('on-ready').textContent = live ? 'Join match' : isReady ? 'Ready ✓' : 'Ready up';
    setHTML($('on-hint'), pub ? 'Everyone ready? Then it starts sooner.' : net.isHost
      ? (others.length ? `<b>${ready} of ${others.length}</b> ready` : bots || one || fill ? 'Friends can join any time.' : '<b>Send your friends the code or link.</b> No friends on? Use Find match or add bots.')
      : !hostPeer ? '<b>There is no host in this room.</b> Check the code, or leave and make your own.' : live ? 'The match has already started.' : 'The host starts the match when everyone is ready.');

    setHTML($('on-friends'), (a && this.friendRows(true)) || '<div class="fr-empty">Add friends in the Friends tab and you can invite them here.</div>');
    const ch = $('on-chat');
    if (setHTML(ch, net.chat.map((m) => `<div class="${m.mine ? 'me-msg' : ''}"><b>${esc(m.n)}</b> ${esc(m.t)}</div>`).join('') || '<span class="note">No messages yet</span>')) ch.scrollTop = ch.scrollHeight;
  }

  // the panel at the top of Multiplayer: play with whoever is looking right now
  renderFinder(on) {
    const F = this.game.finder, busy = this.connecting && !on; setHTML($('on-find'), on ? `<i class="fm-spin"></i><div><b>${esc(F.text || 'Public match')}</b><span>${KINDS[F.kind] ? KINDS[F.kind].name : 'Public match'}. Anyone who is looking can come in.</span></div><button class="ghost-btn danger">${F.searching ? 'Cancel' : 'Leave'}</button>`
      : `<div><b>Find match</b><span>Play with other people who are online. Bots fill the empty places.</span></div>${Object.entries(KINDS).map(([k, v], i) => `<button class="${i ? 'ghost' : 'primary'}-btn" data-kind="${k}"${busy || (this.game.net.room && !this.game.net.isHost) ? ' disabled' : ''}>${v.name}</button>`).join('')}`);
    $('on-find').classList.toggle('on', on);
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

    if (this.linkCode() || /[?&]map=/.test(location.search)) return; // came from a friend's link: straight to the lobby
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
    $('btn-guns').classList.toggle('gone', this.game.modeId !== 'range' || !this.game.training);
    $('lo-note').textContent = this.loadoutName(this.game.settings.loadout);
    this.renderLoadoutTabs();
    this.renderSettings($('pause-settings'));
    this.updateHudToggleLabel();
    this.pauseEl.classList.remove('hidden');
  }

  showGameOver(win, reason) {
    const g = this.game, st = g.stats, r = g.lastResult, sk = g.skill, move = r && r.rankMove, lv = g.profile.info;
    const zm = g.zmResult, draw = !zm && g.tied, mode = (MODES[g.modeId] || MODES.tdm).name;
    $('go-title').textContent = zm ? 'Overrun' : draw ? 'Draw' : win ? 'Victory' : 'Defeat';
    $('go-title').className = draw ? '' : win ? 'win' : 'lose';
    $('go-reason').textContent = `${mode} on ${g.map.name}. ${reason}.`;
    $('go-score').innerHTML = `<div class="gs-blue"><b>${g.teamScore}</b><span>${(r && r.names || ["Your team"])[0]}</span></div><div class="gs-red"><b>${g.enemyScore}</b><span>${(r && r.names || ["", "Enemy"])[1]}</span></div>`;
    if (zm) $('go-score').innerHTML = `<div class="gs-blue"><b>${zm.rounds}</b><span>Rounds survived</span></div><div class="gs-red"><b>${zm.best}</b><span>${zm.record ? 'New best!' : 'Your best'}</span></div><div class="gs-coin"><b>+${zm.coins || 0}</b><span>Grave coins</span></div>`;

    const ms = g.msResult; if (ms) {
      $('go-title').textContent = ms.win ? 'Mission complete' : 'Mission failed'; $('go-title').className = ms.win ? 'win' : 'lose'; $('go-reason').textContent = `${mode}. ${reason}.`;
      $('go-score').innerHTML = `<div class="gs-stars">${starRow(ms.stars)}<span>${ms.fresh ? `${ms.fresh} new star${ms.fresh > 1 ? 's' : ''}` : 'Stars'}</span></div><div class="gs-blue"><b>${Math.floor(ms.time / 60)}:${String(Math.floor(ms.time % 60)).padStart(2, '0')}</b><span>Time</span></div><div class="gs-red"><b>${ms.used}</b><span>Lives lost</span></div>`;
    }
    const day = g.dailyResult; if (day) {
      const p = dailyPlan(), rows = dailyBoard(g); $('go-title').textContent = day.medal ? `${MEDALS[day.medal]} medal` : 'No medal yet'; $('go-title').className = day.medal ? 'win' : 'lose'; $('go-reason').textContent = `${reason}. ${p.text.split('.')[0]} with the ${GUNS[p.gun].name} on ${g.map.name}.`;
      $('go-score').innerHTML = `<div class="gs-blue"><b>${day.score.toLocaleString()}</b><span>${p.unit}</span></div><div class="gs-red"><b>${Math.max(0, ...rows.filter((q) => q.me).map((q) => q.score)).toLocaleString()}</b><span>${day.record ? 'New best!' : 'Your best today'}</span></div>`;
    }

    // level bar: runs from where you started the match to where you are now
    const up = r.levelAfter > r.levelBefore, from = !up && r.xpBefore.need ? r.xpBefore.into / r.xpBefore.need : 0, to = lv.need ? lv.into / lv.need : 1, gained = r.bonus + Math.max(0, r.killXp);
    $('go-level').innerHTML = `<div class="gl-num">${lv.level}</div><div class="gl-mid"><div class="gl-line"><b>${up ? `Level up! ${r.levelBefore} to ${r.levelAfter}` : `Level ${lv.level}`}</b><span>${r.practice ? 'No XP: practice match' : `+${gained.toLocaleString()} XP`}</span></div>
      <div class="gl-bar"><i style="width:${from * 100}%"></i></div><small>${lv.need ? `${(lv.need - lv.into).toLocaleString()} XP to level ${lv.level + 1}` : 'Highest level reached'}</small></div>`;
    $('go-rank').innerHTML = rankResult(g.rankMove); $('go-season').innerHTML = r.practice ? '' : seasonResult(g, r.seasonFrom);
    setTimeout(() => { const bar = $('go-level').querySelector('.gl-bar i'); if (bar) bar.style.width = to * 100 + '%'; }, 350);

    const rows = [['Kills', st.kills], [g.zmResult ? 'Downs' : 'Deaths', st.deaths], ['K/D', (st.kills / Math.max(1, st.deaths)).toFixed(2)], ['Accuracy', (st.shots ? Math.round((st.hits / st.shots) * 100) : 0) + '%'], ['Headshots', st.headshots], ['Best streak', st.bestStreak]];
    $('go-stats').innerHTML = rows.map(([k, v]) => `<div><b>${v}</b><span>${k}</span></div>`).join('');

    const unlocked = r.gained.flatMap((x) => x.unlocks.map((u) => u.label)), bits = [];
    if (unlocked.length) bits.push(`<div class="go-new"><span>New</span>${unlocked.slice(0, 6).map((u) => `<i>${esc(u)}</i>`).join('')}${unlocked.length > 6 ? `<i>+${unlocked.length - 6} more</i>` : ''}</div>`);
    if (g.botLevel && move) bits.push(`<p>${move === 'placed' ? 'You are ranked' : move === 'up' ? 'Rank up! You are now' : 'Your rank is now'} ${this.skillTag(sk.rank)}</p>`);
    else if (g.botLevel && sk.rank < 0) bits.push(`<p>Finding your skill rank: ${sk.games} of ${PLACEMENT} matches played</p>`);
    if (r.practice) bits.push(`<p>These bots are below your rank ${this.skillTag(sk.rank)}. Pick ${skillLabel(sk.rank)} or harder to earn XP and gun kills.</p>`);
    $('go-xp').innerHTML = bits.join('');

    $('go-board').innerHTML = zm ? zombieTable(zm.team) : teamTable(r.board, 'blue', (r.names || ['Your team'])[0]) + teamTable(r.board, 'red', (r.names || ['', 'Enemy'])[1]); if (day) { const p = dailyPlan(), next = p.marks[day.medal]; $('go-board').innerHTML = `<h2>Today's leaderboard</h2>${dailyRows(dailyBoard(g))}${next ? `<p class="hint">${MEDALS[day.medal + 1]} needs ${next.toLocaleString()} ${p.unit}.</p>` : ''}`; } if (ms) $('go-board').innerHTML = `<ul class="ms-goals">${ms.texts.map((t, i) => `<li class="${ms.goals[i] ? 'on' : ''}"><i>★</i>${t}</li>`).join('')}</ul>${teamTable(r.board, 'blue', 'Your squad')}`; $('go-board').classList.toggle('one', !!zm || !!day || !!ms);
    $('btn-again').textContent = g.net.room ? 'Back to lobby' : 'Play again'; this.renderVote();
    this.over.classList.remove('hidden'); this.over.scrollTop = 0;
  }
}

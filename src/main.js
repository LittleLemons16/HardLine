// HARDLINE — entry point: renderer, scene, lighting, game loop,
// match state (menu / playing / paused / game over), scoring, killstreaks.
import { setSight, soldierDetail, trimGuns } from './soldier.js';
import { Net } from './net.js';
import { Mutes } from './players.js';
import { Stage } from './stage.js';
import { Account } from './account.js';
import { Fit } from './fit.js';
import { resolveLayout, placeHud, newHud } from './hudlayout.js';
import { MAP_INFO, ZMAPS, isZm, zmMap } from './mapinfo.js';
import { MISSIONS, isMs } from './missioninfo.js';
import { Mission } from './missions.js';
import { SKILLS, addMatch, tooEasy, skillLabel } from './skill.js';
import { Gear } from './gear.js';
import { Breakables } from './breakables.js';
import { Vehicles } from './vehicles.js';
import { ModeSystem, MODES, GUN_LADDER, ONLINE_MODES } from './modes.js';
import * as THREE from 'three';
import { Physics } from './physics.js';
import { buildMap, MAPS } from './maps.js';
import { disposeMap, buildEnvironment } from './mapkit.js';
import { Loading, paint } from './loading.js';
import { Announcer } from './announcer.js';
import { Spectator } from './spectate.js';
import { usePreset, applyGraphics, pixelRatio, FrameLimiter, AutoTune } from './graphics.js';
import { PostFX } from './postfx.js';
import { Effects } from './effects.js';
import { AudioSys } from './audio.js';
import { HUD } from './hud.js';
import { Controls } from './controls.js';
import { Gamepads } from './gamepad.js';
import { Board } from './board.js';
import { Player } from './player.js';
import { WeaponManager, WEAPONS } from './weapons.js';
import { GUNS, defaultBuild, sanitizeBuild } from './weapondata.js';
import { AIManager, DIFFICULTY } from './ai.js';
import { UI } from './ui.js';
import { KillCam } from './killcam.js';
import { Highlights } from './highlights.js';
import { rankedSetup, begin as beginRanked, settle as settleRanked, isOpen as rankedOpen, rankOf, rankRecord } from './ranked.js';
import { WILD, WildCard, luckyCard } from './wildcards.js';
import { Clan } from './clan.js';
import { registerAll, unpack, isCustom } from './custommap.js';
import { eventSetup, eventKill, eventNow } from './event.js';
import { noteSeason, seasonRecord, seasonTier } from './season.js';
import { plan as dailyPlan, dailyBuilds, lineOf } from './daily.js';
import { Music } from './music.js';
import { QuickChat } from './quickchat.js';
import { Rain, lookOf, lookName, sightOf } from './weather.js';
import { Challenges } from './challenges.js';
import { howCode } from './bots_net.js';
import { Matchmaker } from './matchmaking.js';
import { MenuScene } from './menuscene.js';
import { Profile, DEFAULT_PERKS, PERKS, unlockLevel } from './progression.js';
import { GunLight } from './gunlight.js';

const SETTINGS_KEY = 'hardline.settings.v1';

export const LOADOUTS = 5;
export const DEFAULT_SETTINGS = {
  primary: 'm4',
  secondary: 'm1911',
  builds: {},
  loadout: 0,
  loadouts: [],
  difficulty: 'regular',
  teamSize: 6,
  map: 'dock',
  autoFullscreen: true,
  scoreLimit: 30,
  mode: 'tdm',
  zmap: 'ravenmoor', // which Zombies map
  mission: 'raid', // which co-op mission
  time: 'map',
  sky: 'map',
  killCam: true,
  finalCam: true, // the last kill again when a match ends
  wild: 'none',
  musicVol: 0.5,
  sens: 5,
  padSens: 5,
  padInvert: false,
  padAssist: 'full',
  padAds: 0.8,
  padDead: 0.14,
  padLayout: 'normal',
  padSwap: false,
  padRumble: true,
  adsSens: 0.85,
  touchSens: 1,
  fov: 80,
  viewScale: 0.85,
  unlockAll: false,
  perks: DEFAULT_PERKS.slice(),
  volume: 0.8,
  announcerVol: 0.8,
  announcerVoice: 'man',
  btnOpacity: 0.55,
  btnScale: 1,
  damageNumbers: true,
  autoTac: false,
  toggleSprint: false,
  invertY: false,
  showFps: false,
  gfxPreset: 'auto',
  gfxFps: '0',
  gfxColor: 1,
  muzzleFlash: 1,
  hudMode: 'auto',
  hudPreset: 'starter',
  hudMoved: 1,
  huds: {},
  hudScale: 1,
  tapAim: false,
  touchAdsHold: false,
  crosshairStyle: 'cross',
  crosshairColor: '#ffffff',
  crosshairSize: 1,
  crosshairOpacity: 0.9,
  crosshairDot: true,
  showMinimap: true,
  showKillfeed: true,
  showNames: true,
  brightness: 1,
  colorblind: 'off',
  seeFar: 'normal',
  screenShake: 1,
  headBob: 1,
  fovKick: 1,
  weaponSway: 1,
  viewX: 0,
  viewY: 0,
  viewZ: 0,
  adsToggle: false,
  hitSounds: true,
  footstepVol: 1,
  tracerColor: 'default',
  tactical: 'smoke',
  chatFrom: 'all',
  podium: true,
  muted: {}
};

const MATCH_TIME = 600;
const RESPAWN_TIME = 3.5, REPLAY_TIME = 5.1;
const DOWN = new THREE.Vector3(0, -1, 0);
const UAV_TIME = 30;

function detectMobile() {
  const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const touch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  const ua = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  return (coarse && touch) || ua;
}

class Game {
  constructor() {
    this.fit = new Fit(); // first of all, so nothing is ever drawn at the wrong size
    this.settings = this.loadSettings();
    this.isMobileDevice = detectMobile();
    if (this.isMobileDevice && localStorage.getItem(SETTINGS_KEY) === null) this.settings.autoTac = true;
    usePreset(this.settings, this.settings.gfxPreset, this.isMobileDevice);
    this.quality = { mobile: this.isMobileDevice, shadows: true, low: this.settings.gfxWorld === 'low' };
    this.limiter = new FrameLimiter(); this.autoTune = new AutoTune(this);
    this.state = 'menu';
    this.time = 0;
    this.menuTime = 0;
    this.stats = this.freshStats();
    this.streak = 0;

    // ---------- renderer ----------
    // Antialiasing comes from the HDR composer target (MSAA) instead of the default framebuffer.
    const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(pixelRatio(this.settings, this.isMobileDevice));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = this.quality.shadows;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.autoClear = false;
    renderer.domElement.id = 'game-canvas';
    document.getElementById('app').prepend(renderer.domElement);
    this.renderer = renderer;

    // ---------- scenes & cameras ----------
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0xb9b2a2, 60, 230);
    this.camera = new THREE.PerspectiveCamera(this.settings.fov, window.innerWidth / window.innerHeight, 0.05, 500);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);
    this.vmScene = new THREE.Scene();
    this.vmCamera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.01, 10);

    this.setupLights();

    // Post-processing: HDR + ambient occlusion + bloom + film grade.
    this.postfx = new PostFX(renderer, this.scene, this.camera);
    this.worldTime = 0;

    // The gun in your hands is lit by the map around you (gunlight.js).
    this.gunLight = new GunLight(this, this.vmScene); this.postfx.setGun(this.vmScene, this.vmCamera);

    // ---------- systems ----------
    this.physics = new Physics(); this.wild = new WildCard(this);
    this.effects = new Effects(this.scene, this.quality);
    this.audio = new AudioSys();
    this.audio.setVolume(this.settings.volume);
    this.profile = new Profile(this); this.clan = new Clan(this); registerAll(this.profile.data); if (!MAPS[this.settings.map]) this.settings.map = 'dock'; this.challenges = new Challenges(this); this.music = new Music(this);
    this.pendingLevels = [];
    this.levelAtStart = 1;
    this.hud = new HUD(this);
    this.player = new Player(this, this.camera);
    this.weapons = new WeaponManager(this, this.vmScene);
    this.weapons.setLoadout(...this.loadoutBuilds());
    this.ai = new AIManager(this);
    this.mutes = new Mutes(this); this.net = new Net(this); this.finder = new Matchmaker(this);
    this.gear = new Gear(this);
    this.breakables = new Breakables(this); this.vehicles = new Vehicles(this);
    this.loading = new Loading(); this.announcer = new Announcer(this); this.spectator = new Spectator(this);
    this.modes = new ModeSystem(this); this.killcam = new KillCam(this); this.highlights = new Highlights(this); this.quickChat = new QuickChat(this); this.board = new Board(this);
    this.audio.blocked = (p) => { const L = this.audio.listener, a = this._fa ||= new THREE.Vector3(), b = this._fb ||= new THREE.Vector3(); return !this.physics.lineOfSight(a.set(L.x, L.y, L.z), b.set(p.x, p.y + 1, p.z)); };
    this.limit = 30;
    this.online = false;
    this.map = null;
    this.loadMap(this.settings.map);
    this.pad = new Gamepads(this); this.controls = new Controls(this);
    this.stage = new Stage(this); this.ui = new UI(this);
    this.account = new Account(this); if (rankedOpen()) this.leftRanked();
    this.account.onChange = () => this.ui.renderSocial();
    this.account.onInvite = (i) => this.ui.showInvite(i);
    this.account.loading = this.account.init();

    this.mortars = [];
    this.marks = [];
    this.pendingExplosions = [];
    this.applySettings(true);

    // On phones, any tap while in a match (re)enters fullscreen. Pointer events still fire when the
    // touch controls cancel touchstart/touchend, so they are the reliable user-gesture source.
    const tapFullscreen = () => { if ((this.state === 'playing' || this.state === 'paused') && this.isTouchUI()) this.tryFullscreen(); };
    document.addEventListener('pointerup', tapFullscreen, true);
    document.addEventListener('touchend', tapFullscreen, true);
    // the very first click or tap anywhere (title screen included) enters fullscreen; after that the
    // player stays in control, so leaving fullscreen with Esc is not fought
    const firstGesture = () => {
      document.removeEventListener('pointerup', firstGesture, true);
      document.removeEventListener('keydown', firstGesture, true);
      this.tryFullscreen();
    };
    document.addEventListener('pointerup', firstGesture, true);
    document.addEventListener('keydown', firstGesture, true);
    document.addEventListener('fullscreenchange', () => { if (!this.isFullscreen()) this.fsLost = true; });
    this.fit.watch(() => this.onResize());
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.state === 'playing') this.pause(); });

    this.last = performance.now();
    this.ui.showTitle();
    renderer.setAnimationLoop((t) => this.loop(t));
  }

  // Saved gunsmith build for a gun (or its factory build).
  getBuild(id) {
    const b = this.settings.builds[id];
    const build = b ? sanitizeBuild(b, id) : defaultBuild(id);
    return this.stripLocked(build);
  }

  // Locked attachments and camos fall back to the factory part.
  stripLocked(build) {
    const def = defaultBuild(build.id);
    const pr = this.profile;
    for (const slot of Object.keys(build.att)) {
      if (!pr.isUnlocked('att', build.att[slot], slot, build.id)) build.att[slot] = def.att[slot];
    }
    if (!pr.isUnlocked('camo', build.camo, undefined, build.id)) build.camo = 'none';
    return build;
  }

  perkOn(id) {
    if (this.daily) return false; // the same for everybody
    const o = this.modes && this.modes.obj; if (o && o.perkOn) return o.perkOn(id);
    const s = this.settings;
    return Array.isArray(s.perks) && s.perks.includes(id) && this.profile.isUnlocked('perk', id);
  }

  // Skill rank in words, or how far along the placement matches are.
  get skill() { return this.profile.data.skill; }

  // fromSeason: a season reward, which does not fill the season again
  awardXp(amount, fromSeason = false) {
    if (this.noXp) return; if (!fromSeason) noteSeason(this, amount);
    if (this.stats) this.stats.xp += amount; this.clan.earned(amount);
    const r = this.profile.addXp(amount);
    if (r.gained.length) {
      const last = r.gained[r.gained.length - 1];
      const names = r.gained.flatMap((g) => g.unlocks.map((u) => u.label)).slice(0, 3).join(', ');
      this.hud.notify('LEVEL UP', `Level ${last.level}${names ? ' — unlocked ' + names : ''}`, 3.6, 'streak');
      this.audio.radio();
      this.pendingLevels.push(...r.gained);
    }
  }

  setBuild(build) {
    this.settings.builds[build.id] = sanitizeBuild(build, build.id);
    this.saveSettings();
  }

  // The loadout in use lives in primary / secondary / perks / builds; the others wait in `loadouts`.
  get loadoutList() {
    const s = this.settings, list = s.loadouts;
    while (list.length < LOADOUTS) list.push({ name: '' });
    return list;
  }

  switchLoadout(i) {
    const s = this.settings, list = this.loadoutList;
    if (i === s.loadout || !list[i]) return;
    const copy = (o) => JSON.parse(JSON.stringify(o));
    Object.assign(list[s.loadout], copy({ primary: s.primary, secondary: s.secondary, perks: s.perks, builds: s.builds }));
    const to = list[i];
    // a loadout that was never opened starts as a copy of the one you were using
    if (to.primary) Object.assign(s, copy({ primary: to.primary, secondary: to.secondary, perks: to.perks, builds: to.builds }));
    s.loadout = i;
    this.saveSettings();
    if (this.state === 'paused' || this.state === 'playing') this.newLoadout = true; // picked up at the next respawn
  }

  // Changing loadout while waiting to come back.
  pickNextLoadout(i) {
    if (this.modeId === 'gungame' || !this.loadoutList[i]) return;
    if (i !== this.settings.loadout) { this.switchLoadout(i); this.audio.uiClick(); }
    this.showDeathLoadouts();
  }
  showDeathLoadouts() {
    const list = this.modeId === 'gungame' ? [] : this.loadoutList.map((l, i) => this.ui.loadoutName(i));
    this.hud.deathLoadouts(list, this.settings.loadout, !this.isTouchUI(), (i) => this.pickNextLoadout(i));
  }

  loadoutBuilds() {
    if (this.daily) return dailyBuilds();
    const s = this.settings;
    if (!GUNS[s.primary] || GUNS[s.primary].cat === 'pistol' || !this.profile.isUnlocked('gun', s.primary)) s.primary = 'm4';
    if (!GUNS[s.secondary] || GUNS[s.secondary].cat !== 'pistol' || !this.profile.isUnlocked('gun', s.secondary)) s.secondary = 'm1911';
    if (!this.online && !this.profile.isUnlocked('map', s.map)) s.map = 'dock';
    if (!Array.isArray(s.perks)) s.perks = DEFAULT_PERKS.slice();
    for (let i = 0; i < 3; i++) {
      const p = s.perks[i];
      if (p && (!PERKS[p] || PERKS[p].tier !== i || !this.profile.isUnlocked('perk', p))) s.perks[i] = null;
    }
    let primary = s.primary;
    if (this.modes && !this.modes.allowedPrimary(primary)) {
      const lock = this.modes.def.lockCats;
      const pick = Object.values(GUNS).filter((g) => lock.includes(g.cat) && this.profile.isUnlocked('gun', g.id)).map((g) => g.id);
      primary = pick.includes(s.primary) ? s.primary : (pick[0] || Object.values(GUNS).find((g) => lock.includes(g.cat)).id);
    }
    return [this.getBuild(primary), this.getBuild(s.secondary)];
  }

  freshStats() { return { kills: 0, deaths: 0, shots: 0, hits: 0, headshots: 0, bestStreak: 0, score: 0, xp: 0 }; }

  loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        const merged = { ...DEFAULT_SETTINGS, ...saved, builds: { ...(saved.builds || {}) }, loadouts: saved.loadouts || [], huds: saved.huds || {} };
        // earlier versions stored a single suppressor toggle
        if (saved.suppressor && !saved.builds && GUNS[merged.primary]) {
          const b = defaultBuild(merged.primary);
          b.att.muzzle = 'suppressor';
          merged.builds[merged.primary] = b;
        }
        delete merged.suppressor;
        // a layout made in the old editor becomes the player's first own HUD
        if (merged.hudLayout) {
          const old = Object.fromEntries(Object.entries(merged.hudLayout).filter(([id]) => id.startsWith('t-')));
          if (Object.keys(old).length) { merged.huds = { my1: { base: 'thumbs', at: old } }; merged.hudPreset = 'my1'; }
          delete merged.hudLayout;
        }
        newHud(merged, saved);
        return merged;
      }
    } catch (e) { /* storage unavailable */ }
    return { ...DEFAULT_SETTINGS, builds: {}, loadouts: [], huds: {} };
  }

  // on the shooting range you can hold anything; what you really own stays safe in `trying` until you leave
  get ownSettings() { return this.trying ? { ...this.settings, ...this.trying } : this.settings; }
  saveSettings(quiet = false) {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.ownSettings)); } catch (e) { /* storage unavailable */ }
    if (!quiet && this.account) this.account.markDirty();
  }

  isTouchUI() {
    const m = this.settings.hudMode;
    return m === 'mobile' || (m === 'auto' && this.isMobileDevice);
  }

  // touch buttons are in use right now: not while a controller is
  get touching() { return this.isTouchUI() && !this.pad.on; }
  // the name of a button on the keyboard or controller you are using
  key(what) { return this.pad.key(what); }

  // Puts the touch buttons and HUD pieces where the chosen layout wants them on this screen.
  applyHudLayout(layout = null) {
    placeHud(layout || resolveLayout(this.settings, this.fit), this.fit, this.isTouchUI());
  }

  // quiet: applied by the game itself, so it does not count as a change to save online
  applySettings(quiet = false) {
    const s = this.settings;
    this.audio.setVolume(s.volume);
    const root = document.documentElement;
    root.style.setProperty('--btn-opacity', s.btnOpacity);
    this.fit.btnScale = s.btnScale; this.fit.hudScale = s.hudScale;
    this.fit.touch = this.isTouchUI();
    this.fit.measure();
    root.style.setProperty('--ch-color', s.crosshairColor);
    root.style.setProperty('--ch-size', s.crosshairSize);
    root.style.setProperty('--ch-opacity', s.crosshairOpacity);
    const cb = { off: ['#4fc3ff', '#ff5a4a'], deut: ['#3aa0ff', '#ffb000'], trit: ['#00d0a8', '#ff4d6d'] }[s.colorblind] || null;
    if (cb) { root.style.setProperty('--friend', cb[0]); root.style.setProperty('--enemy', cb[1]); setSight({ off: 0, normal: 0.75, strong: 1.35 }[s.seeFar] ?? 0.75, ...cb); }
    const b = document.body.classList;
    for (const c of ['cross', 'dot', 'circle', 'tee']) b.toggle('ch-' + c, s.crosshairStyle === c);
    b.toggle('ch-centerdot', !!s.crosshairDot);
    b.toggle('no-minimap', !s.showMinimap);
    b.toggle('no-killfeed', !s.showKillfeed);
    this.renderer.domElement.style.filter = s.brightness && s.brightness !== 1 ? `brightness(${s.brightness})` : '';
    this.audio.footVol = s.footstepVol;
    applyGraphics(this);
    const touch = this.isTouchUI();
    document.body.classList.toggle('touch-mode', touch);
    this.applyHudLayout();
    if (this.state === 'playing' || this.state === 'paused') this.controls.setTouchMode(this.touching);
    else this.controls.touchMode = touch;
    this.saveSettings(quiet);
  }

  // Builds (or rebuilds) the arena: geometry, colliders, theme, minimap, nav grid.
  loadMap(id) { for (const step of this.mapSteps(id)); }
  // the co-op mission that is about to be played, if it is one
  get task() { const s = this.rules, id = this.online ? this.onlineCfg.gm : !this.training && !this.daily && s.mode === 'mission' ? (isMs(s.mission) ? s.mission : 'raid') : ''; return isMs(id) ? id : ''; }
  mapLook(id) { const m = this.task; if (m) return lookOf(MISSIONS[m].look.time, MISSIONS[m].look.sky); return ZMAPS[id] || this.daily ? lookOf() : this.online ? lookOf(this.onlineCfg.tod, this.onlineCfg.wx) : lookOf(this.settings.time, this.settings.sky); }
  hasMap(id) { const look = this.mapLook(id); return !!this.map && !this.mapStale && this.mapKey === id + look.time + look.sky; }
  *mapSteps(id) {
    if (!MAPS[id]) id = 'dock';
    if (this.hasMap(id)) return;
    const look = this.mapLook(id); this.mapKey = id + look.time + look.sky; this.look = look; this.sight = sightOf(look); if (this.rain) { this.scene.remove(this.rain.object); this.rain.dispose(); this.rain = null; }
    this.mapStale = false;
    if (this.map) disposeMap(this.map);
    this.physics.clear();
    yield [0.08, 'Laying out the ground'];
    this.map = yield* buildMap(id, this.scene, this.physics, this.quality, look);
    yield [0.72, 'Planning routes for the bots'];
    if (this.map.theme.rain) { this.rain = new Rain(this.physics, this.map.bounds, this.quality.low); this.scene.add(this.rain.object); }
    this.applyTheme(this.map.theme);
    this.hud.buildMinimap(this.map.minimapRects, this.map.bounds, this.map);
    this.ai.buildNav();
  }

  applyTheme(th) {
    this.scene.fog.color.setHex(th.fog);
    this.scene.fog.near = th.fogNear;
    this.scene.fog.far = th.fogFar;
    this.hemi.color.setHex(th.hemiSky);
    this.hemi.groundColor.setHex(th.hemiGround);
    this.hemi.intensity = th.hemiInt;
    this.sun.color.setHex(th.sunColor);
    this.sun.intensity = th.sunInt;
    const dir = new THREE.Vector3(...th.sunDir).normalize();
    this.sun.position.copy(dir).multiplyScalar(90);
    this.renderer.toneMappingExposure = th.exposure;
    this.renderer.setClearColor(th.fog);

    // Image-based lighting generated from this map's own sky, so metal, glass
    // and puddles reflect the right colours.
    const envRT = buildEnvironment(this.renderer, th);
    this.scene.environment = envRT.texture;
    if (this.sceneEnvRT) this.sceneEnvRT.dispose();
    this.sceneEnvRT = envRT;
    this.scene.environmentIntensity = th.envInt ?? 0.75;

    if (this.postfx) this.postfx.setTheme(th);
    this.gunLight.setTheme(th);

    const big = this.map && this.map.bounds && this.map.bounds.maxZ > 60;
    const sc = this.sun.shadow.camera, r = big ? 44 : 42;
    sc.left = -r; sc.right = r; sc.top = r; sc.bottom = -r; sc.updateProjectionMatrix();
    this.sunOffset = dir.clone().multiplyScalar(90);
    this.sun.target.position.set(0, 0, 0);
  }

  setupLights() {
    const hemi = new THREE.HemisphereLight(0xd2deec, 0x6b604f, 1.0);
    this.scene.add(hemi);
    this.hemi = hemi;
    const sun = new THREE.DirectionalLight(0xfff0d6, 2.8);
    const dir = new THREE.Vector3(0.5, 0.75, -0.6).normalize();
    sun.position.copy(dir).multiplyScalar(90);
    sun.target.position.set(0, 0, 0);
    const sc = sun.shadow.camera;
    sc.left = -42; sc.right = 42; sc.top = 42; sc.bottom = -42; sc.near = 10; sc.far = 200;
    sun.shadow.bias = -0.00035;
    sun.shadow.normalBias = 0.035;
    this.scene.add(sun);
    this.scene.add(sun.target);
    this.sun = sun;
  }

  onResize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setPixelRatio(pixelRatio(this.settings, this.isMobileDevice));
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.vmCamera.aspect = w / h;
    this.vmCamera.updateProjectionMatrix();
    if (this.postfx) this.postfx.setSize(w, h);
    this.applyHudLayout();
  }

  get state() { return this._state; }
  set state(v) { this._state = v; document.body.classList.toggle('in-game', v === 'playing'); }

  // ---------------- match flow ----------------
  // The settings a match is played with: yours, with whatever a special match changes about them.
  get rules() { return this.special && !this.online ? { ...this.settings, ...this.special } : this.settings; }
  // Which map the next match is played on.
  nextMap() {
    if (this.daily) return dailyPlan().map;
    const s = this.rules; if (this.training) return this.training === 'range' ? 'range' : 'training';
    if (this.online ? isZm(this.onlineCfg.gm) : s.mode === 'zombies') return this.online ? zmMap(this.onlineCfg.gm) : ZMAPS[s.zmap] ? s.zmap : 'ravenmoor';
    if (this.task) return MISSIONS[this.task].map;
    return !this.online && !this.special && !this.profile.isUnlocked('map', s.map) ? 'dock' : MAPS[s.map] ? s.map : 'dock';
  }
  // Starts a match, with a loading screen while its map is built.
  async launch() {
    if (this.state === 'loading') return; if (this.special && this.special.event && eventNow().live) this.special = this.eventRules(); if (this.special && this.special.ranked) this.special = rankedSetup(this);
    this.audio.init(); const id = this.nextMap(), net = this.online; if (this.hasMap(id)) { this.startMatch(); return; }
    this.state = 'loading'; this.ui.hideAll();
    // these two only work right after a click
    if (!this.isTouchUI() && !this.pad.on) this.controls.requestLock();
    this.tryFullscreen();
    const L = this.loading, mode = this.daily ? MODES.daily : this.training ? MODES[id] : ZMAPS[id] ? MODES.zombies : MODES[this.task || (net ? this.onlineCfg.gm || 'tdm' : this.rules.mode)] || MODES.tdm; L.show(id, mode === MODES[id] ? '' : mode.name); await paint();
    try {
      for (const [k, text] of this.mapSteps(id)) { L.set(k, text); await paint(); }
      L.set(0.86, 'Warming up'); await paint(); this.updateMenuCamera(0); this.render(); L.set(1, 'Ready'); await paint();
    } catch (e) { console.error(e); this.mapKey = ''; this.abortLaunch(); return; }
    // the room may have closed, or the match may have ended, in the meantime
    const host = this.net.room && this.net.host(); if (net && (!this.online || !this.net.room || (host && !host.isMe && !host.presence.live))) { this.abortLaunch(); return; }
    // mouse let go with Escape, or another tab opened, while it was loading: do not start fighting without the player
    const away = document.hidden || (!this.controls.touchMode && this.controls.wasLocked && !this.controls.locked);
    this.state = 'menu'; this.startMatch(); if (away) this.pause(); await paint(); await paint(); L.hide();
  }
  abortLaunch() { this.state = 'menu'; this.special = null; this.training = this.daily = false; this.leaveOnline(); this.controls.exitLock(); this.ui.showMenu(); this.loading.hide(); }

  startMatch() {
    if (this.menuScene) this.menuScene.hide(); this.stage.close(); this.stage.hide();
    if (this.online) { this.training = this.daily = false; this.special = null; }
    this.audio.init();
    const s = this.rules;
    this.stats = this.freshStats();
    this.pendingLevels = [];
    this.levelAtStart = this.profile.level;
    this.xpAtStart = this.profile.info; this.seasonAtStart = seasonTier(seasonRecord(this.profile.data)); this.seasonWon = [];
    this.streak = 0;
    this.enemyScore = 0;
    this.teamScore = 0;
    this.lastKillTime = -10;
    this.multiKill = 0;
    this.matchTime = MATCH_TIME;
    this.uavTime = 0;
    this.uavEarned = false;
    this.mortarEarned = false;
    this.mortarReady = false;
    this.mortars.length = 0;
    this.pendingExplosions.length = 0;
    this.respawnTimer = 0;
    this.endTimer = 0; this.decided = false; // set by a mode that knows who won without looking at the score
    this.time = 0;
    this.highlights.drop(); this.effects.clear(); this.killcam.reset(); this.killcam.drop();
    this.hud.clearTransient();
    const undead = this.online ? isZm(this.onlineCfg.gm) : !this.training && !this.daily && s.mode === 'zombies'; this.zmResult = this.dailyResult = null;
    const task = this.task, site = undead || task ? this.nextMap() : ''; this.msResult = null;
    this.loadMap(this.nextMap()); this.spectator.reset();
    for (const b of this.map.barrels) this.resetBarrel(b);
    this.breakables.reset(); this.vehicles.clear(); this.gear.reset(); this.gear.refill();

    this.finale = null; this.modeId = this.daily ? 'daily' : this.training ? this.nextMap() : undead ? 'zombies' : task ? task : this.online ? this.onlineCfg.gm || 'tdm' : (MODES[s.mode] ? s.mode : 'tdm');
    this.limit = this.daily ? dailyPlan().marks[2] : this.modes.limitFor(this.modeId, s.scoreLimit);
    this.modes.start(this.modeId);
    this.wild.set(undead || task || this.training ? 'none' : this.daily ? dailyPlan().wild : this.online ? this.onlineCfg.wc : s.wild === 'luck' ? luckyCard(this.modeId) : s.wild, this.modeId);
    this.weapons.tune = (d) => { this.wild.tune(d); const o = this.modes.obj; return o && o.tune ? o.tune(d) : d; };
    this.weapons.setLoadout(...this.loadoutBuilds());
    this.hud.setStreakReqs(this.perkOn('hardline') ? 2 : 3, this.perkOn('hardline') ? 4 : 5);
    const homeZ = this.map.bounds.maxZ * 0.75;
    const sideB = this.online && this.net.mySide() === 1;
    const homeSpawns = this.map.spawnPoints.filter((p) => (sideB ? p.z < -homeZ : p.z > homeZ));
    const sp = homeSpawns[(Math.random() * homeSpawns.length) | 0] || this.map.spawnPoints[0];
    this.player.reset(sp);
    // teams are always even: you + (size - 1) teammates vs size enemies
    const size = Math.max(1, Math.min(s.teamSize | 0, (MAP_INFO[site || s.map] || MAP_INFO.dock).max));
    this.ai.forceKey = MODES[this.modeId].botKey || null;
    if (this.online) { this.ai.setup(0, 0, this.onlineCfg.bd); this.net.bots.start(this.onlineCfg); }
    else if (this.daily) this.ai.setup(5, 0, 'regular');
    else if (this.training) this.ai.setup(this.modeId === 'range' ? 8 : 3, 0, 'recruit');
    else if (task) { const pals = Math.min(4, size) - 1; this.ai.setup(Mission.foes(pals + 1), pals + (MISSIONS[task].vip ? 1 : 0), s.difficulty, 'skilled'); }
    else if (MODES[this.modeId].one) this.ai.setup(0, size * 2 - 1, s.difficulty);
    else this.ai.setup(undead ? 0 : size, size - 1, s.difficulty, s.allies);
    this.ranked = !this.online && !!s.ranked; if (this.ranked) beginRanked();
    // bots below your skill rank are practice: no XP and no gun kills
    this.botLevel = undead || task || this.training || this.daily || this.ranked ? '' : this.online ? (this.onlineCfg.bots || (this.onlineCfg.fill && !this.onlineCfg.pub) ? this.onlineCfg.bd : '') : s.difficulty;
    this.noXp = !!this.botLevel && tooEasy(this.skill, this.botLevel);
    this.player.buildBody(); trimGuns(this.isMobileDevice ? 12 : 24);
    this.modes.begin(); this.vehicles.reset(); if (!undead) this.weapons.retune(); this.wild.deal();
    if (this.modeId === 'gungame') this.modes.equipLadder();
    if (this.online) this.net.beginMatch(this.onlineCfg);

    this.state = 'playing';
    this.controls.resetAll();
    this.controls.setTouchMode(this.touching);
    // pointer lock must be requested before fullscreen within the same click
    if (!this.isTouchUI() && !this.pad.on) this.controls.requestLock();
    this.tryFullscreen();
    this.hud.show(true);
    this.hud.setScore(this.teamScore, this.enemyScore, this.limit);
    this.ui.hideAll();
    if (this.training) this.hud.show(true);
    else if (this.daily) this.hud.notify('DAILY CHALLENGE', lineOf(dailyPlan()), 5);
    else if (undead) this.hud.notify(this.map.name.toUpperCase(), this.online ? `Room ${this.net.code.toUpperCase()}. Stay together.` : 'Find the power. Hold the windows.', 2.6);
    else if (task) this.hud.notify(`${MISSIONS[task].kind}: ${MISSIONS[task].name}`.toUpperCase(), MISSIONS[task].desc, 3.4);
    else if (this.ranked) this.hud.notify(`RANKED: ${rankOf(rankRecord(this.profile.data).p).toUpperCase()}`, `${MODES[this.modeId].name} on ${this.map.name}. ${MODES[this.modeId].desc}`, 4);
    else this.hud.notify(this.online && this.modeId === 'tdm' ? 'ONLINE MATCH' : MODES[this.modeId].name.toUpperCase(), this.online ? `${this.map.name} · room ${this.net.code.toUpperCase()}. ${this.onlineCfg.bots ? 'Co-op vs ' + this.onlineCfg.bots + ' bots: team needs ' + this.limit + ' kills' : MODES[this.modeId].desc}` : `${this.map.name} · ${MODES[this.modeId].one ? `${size * 2} players` : `${size} vs ${size}`}. ${MODES[this.modeId].desc}`, 3.4);
    if (this.wild.on && !this.daily) this.hud.notify(`WILD CARD: ${this.wild.card.name.toUpperCase()}`, this.wild.card.desc, 3.4, 'streak');
    if (this.noXp) this.hud.notify('PRACTICE MATCH', `You are ranked ${skillLabel(this.skill.rank)}. ${DIFFICULTY[this.botLevel].label} bots give no XP or gun kills.`, 4.2);
    this.audio.radio(); this.announcer.start();
    this.last = performance.now();
  }

  startTraining(kind = true) { this.special = null; this.training = kind; this.daily = false; this.launch(); }
  startDaily() { this.special = null; this.training = false; this.daily = true; this.launch(); }
  // a match on a map somebody built, with the rest of your settings
  startCustom(id) { if (!MAPS[id] || this.online) return; const s = this.settings; this.training = this.daily = false; this.special = { map: id, mode: (MODES[s.mode] || MODES.tdm).alone ? 'tdm' : s.mode, teamSize: Math.min(s.teamSize, MAP_INFO[id].max) }; this.launch(); }
  // only builds a map and shows it from above, for the map maker
  async showMap(id) {
    if (this.state !== 'menu') return false; this.state = 'loading'; this.ui.hideAll(); const L = this.loading; L.show(id, 'Map maker'); await paint(); let ok = true;
    try { for (const [k, text] of this.mapSteps(id)) { L.set(k, text); await paint(); } this.state = 'menu'; this.updateMenuCamera(0); this.render(); } catch (e) { console.error(e); this.mapKey = ''; this.loadMap('dock'); ok = false; }
    this.state = 'menu'; L.hide(); return ok;
  }
  startRanked() { this.training = this.daily = false; this.special = rankedSetup(this); this.launch(); }
  // a ranked match you walk away from is lost
  leftRanked() { const m = rankedOpen() ? settleRanked(this, false, false) : null; this.ranked = false; return m; }
  startEvent() { if (!eventNow().live) return; this.training = this.daily = false; this.special = this.eventRules(); this.launch(); }
  // bots below your rank would not count, so an event never uses them
  eventRules() { const e = eventSetup(this); if (tooEasy(this.skill, this.settings.difficulty)) e.difficulty = SKILLS[this.skill.rank]; return e; }

  // Begin a match inside the current online room.
  startOnline(cfg) {
    if (this.state === 'playing' || this.state === 'paused' || this.state === 'loading') return;
    if (isCustom(cfg.map) && !MAPS[cfg.map]) { const h = this.net.host(); if (!h || unpack(h.presence.md) !== cfg.map) { this.net.refused(); return; } }
    this.training = this.daily = false; this.saved = { map: this.settings.map, limit: this.settings.scoreLimit };
    this.settings.map = cfg.map && this.maps_ok(cfg.map) ? cfg.map : 'dock';
    this.settings.scoreLimit = cfg.limit || 20;
    this.onlineCfg = { map: this.settings.map, limit: this.settings.scoreLimit, bots: Math.max(0, Math.min(16, cfg.bots | 0)), fill: Math.max(0, Math.min(8, cfg.fill | 0)), pub: cfg.pub ? 1 : 0, bd: DIFFICULTY[cfg.bd] ? cfg.bd : this.settings.difficulty, tod: cfg.tod, wx: cfg.wx, gm: isZm(cfg.gm) || isMs(cfg.gm) || (ONLINE_MODES.includes(cfg.gm) && cfg.gm !== 'tdm') ? cfg.gm : '', wc: WILD[cfg.wc] ? cfg.wc : 'none' }; if (isZm(cfg.gm)) this.onlineCfg.bots = this.onlineCfg.fill = 0; if (isMs(cfg.gm)) this.onlineCfg.bots = 0;
    this.online = true;
    this.launch();
  }
  myName() { return (this.account && this.account.name) || 'You'; }
  maps_ok(id) { return !!MAPS[id]; }

  // Called after a match ends or the player leaves it.
  leaveOnline() {
    if (!this.online) return;
    this.online = false;
    if (this.saved) { this.settings.map = this.saved.map; this.settings.scoreLimit = this.saved.limit; this.saved = null; }
  }

  isFullscreen() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }

  // Must be called from a user gesture (click / tap / key).
  tryFullscreen() {
    if (!this.settings.autoFullscreen || this.isFullscreen()) return;
    const el = document.documentElement;
    const req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (!req) return;
    const lockOrientation = () => {
      if (this.isTouchUI() && screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {});
    };
    const attempt = (opts) => {
      const p = opts ? req.call(el, opts) : req.call(el);
      if (p && p.then) return p.then(lockOrientation);
      lockOrientation();
      return Promise.resolve();
    };
    try {
      // some mobile browsers reject the options form; retry plain within the same gesture
      attempt({ navigationUI: 'hide' }).catch(() => { try { attempt(null).catch(() => {}); } catch (e) { /* not allowed */ } });
    } catch (e) { try { attempt(null).catch(() => {}); } catch (e2) { /* fullscreen not allowed here */ } }
  }

  pause() {
    if (this.state !== 'playing') return;
    this.state = 'paused'; if (!this.online) this.vehicles.quiet();
    this.controls.resetAll();
    this.controls.exitLock();
    this.ui.showPause();
  }

  resume() {
    if (this.state !== 'paused') return;
    this.audio.init();
    this.state = 'playing';
    this.controls.resetAll();
    this.controls.setTouchMode(this.touching);
    this.ui.hideAll();
    this.hud.show(true); this.modes.obj?.resumed?.();
    // pointer lock must be requested before fullscreen within the same click
    if (!this.isTouchUI() && !this.pad.on) this.controls.requestLock();
    this.tryFullscreen();
    this.last = performance.now();
  }

  quitToMenu() {
    if (this.modeId === 'zombies' && this.modes.obj && this.modes.obj.round > 1 && this.state !== 'gameover' && this.state !== 'menu') { const o = this.modes.obj, d = this.profile.data; d.zmBest = Math.max(d.zmBest || 0, o.ownRounds(o.round - 1)); this.profile.save(); } // a run you leave still counts for your best
    if (this.ranked && this.state !== 'gameover') this.leftRanked(); this.ranked = false;
    this.stage.close(); this.state = 'menu'; this.daily = false; this.special = null; this.finale = null; this.highlights.drop(); this.killcam.stopFinal(); this.killcam.reset(); this.wild.set('none'); this.spectator.reset(); this.announcer.quiet(); this.audio.setRain(false);
    this.modes.clear(); this.modes.id = 'tdm'; this.vehicles.clear();
    if (this.online) { const out = this.finder.open; this.net.endMatchNet(); this.leaveOnline(); if (out) this.finder.stop(); } // leaving a match with strangers leaves their room too
    this.ai.clear();
    this.effects.clear();
    this.hud.show(false);
    this.hud.clearTransient();
    this.hud.setScope(false);
    this.hud.showDeath(false);
    this.controls.resetAll();
    this.controls.setTouchMode(false);
    this.controls.exitLock();
    if (this.settings.gfxPreset === 'auto') applyGraphics(this); // what Auto left for between matches
    this.ui.showMenu(); this.ui.maker.wake();
  }

  // The match is decided: first the last kill once more, then the results.
  finish(win, reason) {
    if (this.settings.finalCam !== false && this.modeId !== 'zombies' && !this.training && this.killcam.ready()) { this.finale = { win, reason }; this.endTimer = 0; this.player.spawnProtect = 60; this.spectator.reset(); this.hud.setScope(null); this.hud.showDeath(false); this.quickChat.toggle(false); this.killcam.startFinal(); return; }
    this.endMatch(win, reason);
  }
  updateFinale(dt, c) {
    if (c.jumpPressed || c.usePressed) this.killcam.skip(); this.effects.update(dt * 0.6); this.audio.setListener(this.camera.position.x, this.camera.position.y, this.camera.position.z, this.camera.rotation.y);
    if (!this.killcam.updateFinal(dt)) { const f = this.finale; this.finale = null; this.killcam.stopFinal(); this.endMatch(f.win, f.reason); } c.consume();
  }

  endMatch(win, reason) {
    if (this.state !== 'playing' && !(this.state === 'paused' && this.online)) return;
    if (this.state === 'paused') this.ui.hideAll();
    this.state = 'gameover'; this.finale = null; this.killcam.stopFinal(); this.spectator.reset(); if (this.modeId !== 'zombies') this.announcer.end(this.tied ? 'draw' : win ? 'victory' : 'defeat');
    const voteOn = this.online && this.net.isHost, played = this.online && isZm(this.onlineCfg.gm) ? '' : this.settings.map;
    const board = this.scoreboard(), names = this.modes.obj && this.modes.obj.sideNames; this.vehicles.quiet();
    this.modes.clear(); this.modes.id = 'tdm';
    if (this.online) { this.net.endMatchNet(); this.leaveOnline(); if (voteOn) this.net.vote.open(played); }
    this.controls.resetAll();
    this.controls.setTouchMode(false);
    this.controls.exitLock();
    this.hud.setScope(false);
    this.hud.showDeath(false);
    this.hud.show(false);
    this.audio.radio();
    const st = this.stats;
    const zm = this.zmResult, day = this.dailyResult, ms = this.msResult, bonus = ms ? ms.xp : day ? 400 + st.kills * 10 + day.xp : zm ? Math.min(12000, 200 + zm.own * 250) : (win ? 1500 : 600) + st.kills * 10;
    const practice = this.noXp;
    this.awardXp(bonus); this.rankMove = this.ranked ? settleRanked(this, win, this.tied, st) : null;
    if (!practice && !zm && !day) this.profile.recordMatch(win, st.kills, st.headshots, st);
    this.challenges.note('match'); if (win && !zm && !day) this.challenges.note('win');
    const rankMove = this.botLevel ? addMatch(this.skill, this.botLevel, st, win) : '';
    if (this.botLevel) this.profile.save();
    // once ranked, the next match starts on bots that count
    if (rankMove && !this.online && tooEasy(this.skill, this.settings.difficulty)) { this.settings.difficulty = SKILLS[this.skill.rank]; this.saveSettings(true); }
    this.account.saveNow(); if (this.clan.tag && !day) this.account.publishPlayer(); if (day) { this.account.publishPlayer(); this.account.loadProfiles(); }
    this.killcam.stop(); this.quickChat.toggle(false); this.audio.setRain(false); if (!zm) this.music.end(win);
    this.lastResult = { board, names, seasonFrom: this.seasonAtStart, xpBefore: this.xpAtStart, practice, rankMove, bonus: practice ? 0 : bonus, killXp: practice ? 0 : st.xp - bonus, levelBefore: this.levelAtStart, levelAfter: this.profile.level, gained: this.pendingLevels.slice() }; this.wild.set('none');
    this.highlights.take(); this.ui.showGameOver(win, reason); this.highlights.show();
    if (!zm && !day && !practice && !(ms && !ms.win)) { const draw = this.tied; this.stage.start(ms ? board.filter((r) => r.team === 'blue') : board, ms ? 'Mission complete' : draw ? 'Draw' : win ? 'Victory' : 'Defeat', draw ? '' : win ? 'win' : 'lose', ms ? 'Good work, everyone made it out.' : ''); }
  }

  get tied() { return !this.decided && this.teamScore === this.enemyScore; }

  // Everyone in the match, best first.
  scoreboard() {
    const st = this.stats, rows = [{ me: true, name: this.myName(), team: 'blue', k: st.kills, d: st.deaths, gun: this.settings.primary }];
    for (const b of this.ai.bots) if (!b.zombie && b.kind !== 'vip') rows.push({ name: b.name, team: b.team, k: b.remote ? (b.net && b.net.k) | 0 : b.kills || 0, d: b.remote ? (b.net && b.net.d) | 0 : b.deaths || 0, id: (!b.netId && b.peerId) || '', bot: this.online && !!b.netId, gun: b.rig ? b.rig.gunId : 'm4' });
    return rows.sort((a, b) => b.k - a.k || a.d - b.d);
  }

  // Team-aware spawn selection: far from (and hidden from) opponents,
  // close to teammates, never on top of anyone.
  chooseSpawn(team, self = null, initial = false) {
    const own = this.modes.obj?.place?.(team, self); if (own) return own; const pts = this.map.spawnPoints;
    const hostiles = [], friends = [];
    const p = this.player;
    if (p.alive && p !== self) (team === 'blue' ? friends : hostiles).push(p);
    for (const b of this.ai.bots) {
      if (!b.alive || b === self) continue;
      (b.team === team ? friends : hostiles).push(b);
    }
    const tmp = new THREE.Vector3(), eye = new THREE.Vector3();
    let best = pts[0], bestScore = -Infinity;
    for (const sp of pts) {
      let score = Math.random() * 6;
      tmp.set(sp.x, 1.6, sp.z);
      let dMin = 60, seen = false;
      for (const h of hostiles) {
        const d = Math.hypot(h.pos.x - sp.x, h.pos.z - sp.z);
        dMin = Math.min(dMin, d);
        if (!seen && d < 60) seen = this.physics.lineOfSight(tmp, h.eyePosition(eye));
      }
      score += Math.min(dMin, 40) - (dMin < 12 ? 60 : 0) - (seen ? 35 : 0);
      let fMin = 60;
      for (const f of friends) {
        const d = Math.hypot(f.pos.x - sp.x, f.pos.z - sp.z);
        fMin = Math.min(fMin, d);
        if (d < 3) score -= 20;
      }
      if (fMin < 9) score -= 14; // spread out: nobody should appear in a bunch
      if (this.time >= sp.used && this.time - sp.used < 8) score -= 18;
      const half = this.map.bounds.maxZ * 0.5;
      if (initial) score += ((team === 'red') !== (this.online && this.net.mySide() === 1) ? sp.z < -half : sp.z > half) ? 60 : -20;
      const field = !initial && this.modes.obj; if (field && field.spawnScore) score += field.spawnScore(team, sp);
      if (score > bestScore) { bestScore = score; best = sp; }
    }
    best.used = this.time;
    return best;
  }

  respawnPlayer() {
    const sp = this.chooseSpawn('blue', this.player);
    this.player.reset(sp);
    if (this.newLoadout && this.modeId !== 'gungame') this.weapons.setLoadout(...this.loadoutBuilds());
    this.newLoadout = false;
    this.weapons.refill(); this.gear.refill(); this.modes.obj?.respawned?.();
    this.hud.showDeath(false);
    this.hud.setScope(false);
    this.controls.touchAds = false;
  }

  notifyNoise(pos, radius) { this.ai.notifyNoise(pos, radius, 'blue'); }

  onPlayerFired(suppressed) {
    this.pad.rumble(55, 0.12, 0.35);
    if (this.online) this.net.onShot();
    this.notifyNoise(this.player.pos, suppressed ? 14 : 65);
  }

  onBotKilled(bot, info) {
    if (bot.zombie || bot.dummy) { this.modes.obj?.onKill(bot, info); return; }
    const st = this.stats;
    st.kills++;
    this.streak++;
    st.bestStreak = Math.max(st.bestStreak, this.streak);
    if (info.headshot) st.headshots++;
    this.challenges.kill(info); this.challenges.note('streak', this.streak);
    const gunId = info.gunId || Object.keys(GUNS).find((k) => GUNS[k].name === info.weapon);
    if (gunId && !this.noXp) {
      const got = this.profile.addGunKill(gunId);
      if (info.headshot) got.push(...this.profile.addGunHead(gunId));
      if (got.length) this.hud.notify('WEAPON UNLOCK', `${GUNS[gunId].name}: ${got.join(', ')}`, 3, 'streak');
    }
    let pts = 100;
    this.hud.medal(info.weapon === 'Mortar' ? 'Mortar Kill' : info.weapon === 'Frag' ? 'Grenade Kill' : info.weapon === 'Knife' ? 'Knife Kill' : info.weapon === 'Barrel' ? 'Explosive Kill' : info.weapon === 'Claws' ? 'Caught One' : 'Enemy Down', 100);
    if (info.headshot) { this.hud.medal('Headshot', 50); pts += 50; }
    if (info.distance > 40) { this.hud.medal('Longshot', 50); pts += 50; }
    if (this.time - this.lastKillTime < 4) {
      this.multiKill++;
      const names = ['Double Kill', 'Triple Kill', 'Fury Kill', 'Frenzy Kill', 'Mega Kill'];
      this.hud.medal(names[Math.min(names.length - 1, this.multiKill - 1)], 50 * this.multiKill);
      pts += 50 * this.multiKill; this.announcer.multi(this.multiKill);
    } else this.multiKill = 0;
    this.lastKillTime = this.time;
    st.score += pts;
    this.awardXp(pts);
    if (this.perkOn('scavenger')) this.weapons.addReserve(0.5);
    if (this.perkOn('rush')) this.player.rushT = 4;
    if (this.perkOn('adrenaline')) this.player.health = Math.min(100, this.player.health + 35);
    eventKill(this); this.modes.onPlayerKill(); this.modes.obj?.onScore?.(info); this.wild.deal(); this.killcam.mark('me', bot, info.weapon, info.headshot, info.distance || 0);
    bot.deaths = (bot.deaths || 0) + 1;
    this.modes.onBotDeath(bot, 'player');
    const own = !this.modes.killScores;
    if (!own && this.endTimer <= 0) this.teamScore++;
    if (this.online && bot.netId && !bot.remote) this.net.bots.mine(bot, info);
    this.hud.feed(this.myName(), bot.name, info.weapon, info.headshot, 'killer');
    this.hud.setScore(this.teamScore, this.enemyScore, this.limit);

    // killstreaks
    const uavAt = this.perkOn('hardline') ? 2 : 3, mortarAt = this.perkOn('hardline') ? 4 : 5;
    if (this.streak >= uavAt && !this.uavEarned) {
      this.uavEarned = true;
      this.uavTime = UAV_TIME;
      this.hud.notify('UAV ONLINE', 'Enemy positions revealed on the minimap', 2.8, 'streak');
      this.audio.radio();
    }
    if (this.streak >= mortarAt && !this.mortarEarned) {
      this.mortarEarned = true;
      this.mortarReady = true;
      this.hud.notify('MORTAR STRIKE READY', `${this.touching ? 'Tap ✸' : 'Press ' + this.key('streak')} to call it on your crosshair`, 3.2, 'streak');
      this.audio.radio();
    }
    if (!own && this.teamScore >= this.limit && this.endTimer <= 0) this.endTimer = 1.4;
  }

  // Bot-on-bot kill (ally killed an enemy or the reverse).
  onBotKilledByBot(killer, victim, how = '') {
    if (this.state !== 'playing') return;
    if (victim.zombie) { this.modes.obj?.onBotKill(killer); return; }
    killer.kills = (killer.kills || 0) + 1; victim.deaths = (victim.deaths || 0) + 1; if (this.online) this.net.bots.bots(killer, victim, how);
    this.modes.onBotDeath(victim, killer); this.killcam.mark(killer, victim, how || killer.weapon.name);
    const own = !this.modes.killScores;
    if (killer.team === 'blue') {
      if (!own && this.endTimer <= 0) this.teamScore++;
      this.hud.feed(killer.name, victim.name, how || killer.weapon.name, false, 'ally');
    } else {
      if (!own && this.endTimer <= 0) this.enemyScore++;
      this.hud.feed(killer.name, victim.name, how || killer.weapon.name, false, 'enemy');
    }
    this.hud.setScore(this.teamScore, this.enemyScore, this.limit);
    if (!own && (this.teamScore >= this.limit || this.enemyScore >= this.limit) && this.endTimer <= 0) this.endTimer = 1.4;
  }

  onPlayerKilled(attacker) {
    const st = this.stats;
    st.deaths++;
    const byFrag = this.fragKill; this.fragKill = null;
    // `env`: nobody did it. Online the shooter is known by id, as two players may have the same name.
    const fell = attacker === 'Gravity', env = fell || attacker === 'Barrel' || attacker === 'Mortar' || attacker === 'Wreck', shot = this.online && !fell ? this.net.shooter() : null;
    if (!env && this.modes.killScores && this.endTimer <= 0) this.enemyScore++;
    const lost = this.streak;
    this.streak = 0;
    this.uavEarned = false;
    this.mortarEarned = false;
    const killerBot = (shot && this.net.who(shot.id)) || this.ai.bots.find((b) => b.name === attacker); if (killerBot) this.killcam.mark(killerBot, 'me', byFrag || killerBot.gunName || killerBot.weapon.name);
    this.modes.onPlayerDeath();
    this.killcam.died(killerBot); const total = this.killcam.wait > 0 ? REPLAY_TIME : RESPAWN_TIME; this.respawnTimer = total;
    const netGun = shot && GUNS[shot.w];
    if (this.online) this.net.onLocalDeath(attacker);
    if (killerBot) killerBot.kills = (killerBot.kills || 0) + 1;
    this.killer = killerBot || null;
    const gun = byFrag ? byFrag : netGun ? netGun.name : killerBot ? killerBot.weapon.name : '', far = killerBot ? Math.round(killerBot.pos.distanceTo(this.player.pos)) : 0;
    const facts = [];
    if (killerBot && !killerBot.remote) facts.push(['their health', Math.max(1, Math.ceil(killerBot.hp)), 'hp']);
    facts.push(['kills', st.kills], ['deaths', st.deaths], ['score', st.score]);
    if (lost > 1) facts.push(['streak lost', lost]);
    this.hud.showDeath(true, { how: (this.modes.obj && this.modes.obj.how) || 'Killed by', killer: fell ? 'a long fall' : attacker === 'Wreck' ? 'the wreck' : env ? `your own ${attacker.toLowerCase()}` : attacker, gun: gun ? `${gun} · ${far} m` : '', facts, total, look: killerBot && killerBot.peerId && !killerBot.netId ? (this.net.roster().find((p) => p.peer === killerBot.peerId) || {}).presence : null });
    if (this.weapons.hidden) document.getElementById('death-loads').innerHTML = ''; else this.showDeathLoadouts();
    this.hud.feed(env ? '' : attacker, this.myName(), fell ? 'Fall' : env ? 'Explosive' : byFrag || (killerBot ? killerBot.weapon.name : 'Rifle'), false, 'victim');
    this.hud.setScore(this.teamScore, this.enemyScore, this.limit);
    this.hud.setScope(false);
    if (this.modes.killScores && this.enemyScore >= this.limit && this.endTimer <= 0) this.endTimer = 1.8;
  }

  // ---------------- explosives & killstreaks ----------------
  resetBarrel(b) {
    b.alive = true; b.hp = 30; b.box.active = true; b.mesh.visible = true; b.respawn = 0;
  }

  damageBarrel(b, dmg) {
    if (!b.alive) return;
    b.hp -= dmg;
    this.audio.barrelHit(new THREE.Vector3(b.x, 0.6, b.z));
    if (b.hp <= 0) {
      b.alive = false;
      b.box.active = false;
      b.mesh.visible = false;
      b.respawn = this.time + 40;
      this.explode(new THREE.Vector3(b.x, 0.5, b.z), 7, 160, 'Barrel');
    }
  }

  // `by`: the soldier behind it, or nothing when it is yours. `ghost`: another player's, whose own game counts the hits.
  explode(pos, radius, maxDmg, source, by = null, ghost = false) {
    this.effects.explosion(pos);
    this.audio.explosion(pos);
    const player = this.player;
    const dP = player.pos.distanceTo(pos);
    player.addShake(Math.max(0, 1.2 - dP / 25));
    const from = new THREE.Vector3(pos.x, pos.y + 0.6, pos.z);
    const tmp = new THREE.Vector3();
    let anyHit = false;
    const zm = this.modes.obj; if (zm) zm.blasting = true; this.hitTag = howCode(source);
    for (const b of this.ai.bots) {
      if (ghost || !b.alive || b.team === (by ? by.team : 'blue')) continue;
      tmp.set(b.pos.x, b.pos.y + 1.1, b.pos.z);
      const d = tmp.distanceTo(from);
      if (d > radius || !this.physics.lineOfSight(from, tmp)) continue;
      const dmg = maxDmg * Math.pow(1 - d / radius, 0.6);
      if (by) { if (b.takeDamage(dmg, false, null, pos, by)) this.onBotKilledByBot(by, b, source); continue; }
      const killed = b.takeDamage(dmg, false, null, pos);
      anyHit = true;
      this.hud.damageNumber(tmp, dmg, false, killed);
      if (killed) this.onBotKilled(b, { headshot: false, weapon: source, distance: d });
    }
    if (zm) zm.blasting = false; this.hitTag = '';
    if (anyHit) { this.hud.hit(false, false); this.audio.hitmarker(); }
    this.breakables.blast(pos, radius, maxDmg); this.vehicles.blast(pos, radius, maxDmg, by, ghost);
    // enemy grenades hurt; your own mortars, grenades and barrel blasts never do (only the shake reaches you)
    if (by && !ghost && by.team === 'red' && player.alive) {
      const d = player.chestPosition(tmp).distanceTo(from);
      if (d < radius && this.physics.lineOfSight(from, tmp)) { this.fragKill = source; player.takeDamage(maxDmg * 0.8 * Math.pow(1 - d / radius, 0.8), pos, by.name); this.fragKill = null; }
    }
    for (const b of this.map.barrels) {
      if (!b.alive) continue;
      const d = Math.hypot(b.x - pos.x, b.z - pos.z);
      if (d < radius * 0.75 && d > 0.1) this.pendingExplosions.push({ barrel: b, t: this.time + 0.12 + Math.random() * 0.15 });
    }
  }

  callMortar() {
    if (!this.mortarReady || !this.player.alive) return;
    const cam = this.camera;
    const o = cam.getWorldPosition(new THREE.Vector3());
    const d = cam.getWorldDirection(new THREE.Vector3());
    const hit = this.physics.raycast(o, d, 200);
    const target = new THREE.Vector3();
    if (hit) target.copy(hit.point);
    else target.copy(o).addScaledVector(d.setY(0).normalize(), 40);
    const b = this.map.bounds;
    target.x = Math.max(b.minX + 2, Math.min(b.maxX - 2, target.x));
    target.z = Math.max(b.minZ + 2, Math.min(b.maxZ - 2, target.z));
    this.mortarReady = false;
    for (let i = 0; i < 7; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 7;
      const p = new THREE.Vector3(target.x + Math.cos(a) * r, 0, target.z + Math.sin(a) * r);
      p.y = this.physics.groundHeight(p.x, p.z, 0.1, 10);
      this.mortars.push({ pos: p, t: this.time + 1.6 + i * 0.42, whistled: false });
    }
    this.hud.notify('MORTAR INBOUND', 'Rounds landing on target', 2.2, 'streak');
    this.audio.radio();
  }

  updateWorld(dt) {
    // barrel chain reactions
    for (let i = this.pendingExplosions.length - 1; i >= 0; i--) {
      const e = this.pendingExplosions[i];
      if (this.time >= e.t) { this.pendingExplosions.splice(i, 1); this.damageBarrel(e.barrel, 999); }
    }
    // barrel respawn
    for (const b of this.map.barrels) {
      if (b.alive || this.time < b.respawn) continue;
      let clear = Math.hypot(this.player.pos.x - b.x, this.player.pos.z - b.z) > 3;
      for (const bot of this.ai.bots) if (bot.alive && Math.hypot(bot.pos.x - b.x, bot.pos.z - b.z) < 1.5) clear = false;
      if (clear) this.resetBarrel(b);
    }
    // mortars
    for (let i = this.mortars.length - 1; i >= 0; i--) {
      const m = this.mortars[i];
      if (!m.whistled && this.time >= m.t - 1.1) { m.whistled = true; this.audio.mortarWhistle(m.pos, 1.1); }
      if (this.time >= m.t) {
        this.mortars.splice(i, 1);
        this.explode(m.pos, 8, 200, 'Mortar');
      }
    }
    if (this.uavTime > 0) this.uavTime = Math.max(0, this.uavTime - dt);
  }

  // ---------------- loop ----------------
  loop(now) {
    if (!this.limiter.due(now, +this.settings.gfxFps)) return;
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000)); this.autoTune.frame(now - this.last);
    this.last = now;
    this.lastDt = this.state === 'paused' && !this.online ? 0 : dt;
    this.worldTime += dt;
    if (this.net.online) this.net.update(dt);
    this.pad.update(dt); this.board.update(dt); this.music.update(); this.announcer.tick();
    if (this.state === 'loading') return;
    if (this.state === 'playing') this.updatePlaying(dt);
    // a match with other people does not stop because one of them opened the menu
    else if (this.state === 'paused' && this.online) { this.controls.resetAll(); this.updatePlaying(dt); }
    else if (this.highlights.on) this.highlights.update(dt);
    else if (this.state === 'menu' || this.state === 'gameover') this.updateMenuCamera(dt);
    // the gunsmith has its own preview renderer; skip the arena behind it
    if (this.ui && this.ui.gunsmith.isOpen) return;
    // behind a full page of buttons the picture hardly shows, so it is drawn less often
    if (this.state === 'menu' && this.ui && !this.ui.menu.classList.contains('hidden')) { if (now - (this.menuDrawn || 0) < (this.stage.on ? 30 : 66)) return; this.menuDrawn = now; }
    this.render(); this.stage.copy(); if (this.highlights.on) this.highlights.drawn();
  }

  updateMenuCamera(dt) {
    this.menuTime += dt;
    if (this.player.body) this.player.body.group.visible = false;
    this.menuScene ||= new MenuScene(this); if (this.state === 'gameover' && this.stage.podium) { this.menuScene.hide(); this.stage.update(dt); return; }
    if (this.state === 'menu') { this.effects.update(dt); if (this.stage.wanted && this.stage.squad(dt)) { this.menuScene.hide(); return; } this.stage.hide(); if (this.menuScene.update(dt)) return; } this.menuScene.hide(); this.stage.hide();
    const a = this.menuTime * 0.06;
    const b = this.map.bounds;
    const x = Math.sin(a) * b.maxX * 0.82, z = Math.cos(a) * b.maxZ * 0.82;
    // glide over tall buildings instead of through them
    this._up ||= new THREE.Vector3(); const roof = this.physics.raycast(this._up.set(x, 60, z), DOWN, 60), want = Math.max(15 + b.maxZ * 0.09, (roof ? roof.point.y : 0) + 5);
    this.menuY = dt > 0.2 || !this.menuY || this.menuMap !== this.map ? want : this.menuY + (want - this.menuY) * (1 - Math.exp(-0.9 * dt)); this.menuMap = this.map;
    this.camera.position.set(x, this.menuY + Math.sin(this.menuTime * 0.2) * 1.5, z);
    this.camera.lookAt(0, 1, 0);
    if (this.camera.fov !== 60) { this.camera.fov = 60; this.camera.updateProjectionMatrix(); }
    this.effects.update(dt);
  }

  updatePlaying(dt) {
    this.time += dt;
    const c = this.controls;
    c.poll(); this.modes.obj?.input?.(dt, c); if (this.finale) { this.vehicles.quiet(); this.updateFinale(dt, c); return; }
    this.vehicles.update(dt, c);
    this.player.update(dt, c);
    this.gear.update(dt, c);
    this.weapons.update(dt, c, this.player, this.camera);
    this.breakables.update(dt);
    if (c.killstreakPressed) { const z = this.modes.obj; if (z && z.useTonic) z.useTonic(); else this.callMortar(); }
    this.ai.update(dt);
    this.modes.update(dt);
    this.updateWorld(dt);
    this.spectator.update(c); this.announcer.watch();
    if (this.killcam.on && (c.jumpPressed || c.usePressed)) this.killcam.skip();
    this.killcam.update(dt); this.quickChat.update(c);
    this.effects.update(dt);

    // match timer & end conditions
    const obj = this.modes.obj;
    if (!(obj && obj.noRespawn)) this.matchTime -= dt;
    if (this.endTimer > 0) {
      this.endTimer -= dt;
      if (this.endTimer <= 0) {
        const win = this.decided ? !!obj.won : this.teamScore >= this.enemyScore;
        this.finish(win, obj && obj.verdict ? obj.verdict(win) : win ? 'Your team reached the score limit' : 'Enemy team reached the score limit');
        c.consume();
        return;
      }
    } else if (this.matchTime <= 0) {
      this.finish(this.teamScore > this.enemyScore, obj && obj.verdict ? obj.verdict(false) : 'Time limit reached');
      c.consume();
      return;
    }

    // death & respawn
    if (!this.player.alive) {
      this.respawnTimer -= dt;
      this.hud.deathTick(this.respawnTimer);
      if (this.respawnTimer <= 0 && !(obj && obj.noRespawn) && this.endTimer <= 0 && !this.spectator.free) this.respawnPlayer();
    }

    // audio listener
    const p = this.player, ear = this.spectator.target;
    this.listen(dt);
    if (ear) this.audio.setListener(ear.pos.x, ear.pos.y + 1.6, ear.pos.z, ear.yaw); else this.audio.setListener(p.pos.x, p.pos.y + p.eyeHeight, p.pos.z, p.yaw);
    this.audio.heartbeat(dt, p.alive && p.health < 35 ? (35 - p.health) / 35 : 0);

    this.updateHUD(dt);
    c.consume();
  }

  // Works out whether you stand indoors, for echoes, rain and thunder.
  listen(dt) {
    this.roomT = (this.roomT || 0) - dt; this.audio.setRain(!!this.rain);
    if (this.rain) { this.stormT = (this.stormT ?? 14) - dt; if (this.stormT <= 0) { this.stormT = 18 + Math.random() * 30; this.flash = 0.35; this.audio.thunder(0.7 + Math.random() * 1.6); } if (this.flash > 0) { this.flash -= dt; this.hemi.intensity = this.map.theme.hemiInt * (this.flash > 0 ? 1 + 2.2 * Math.max(0, Math.sin(this.flash * 26)) : 1); } }
    if (this.roomT > 0) return; this.roomT = 0.3; const p = this.player, o = p.eyePosition(this._ro ||= new THREE.Vector3()), d = this._rd ||= new THREE.Vector3(), up = this.physics.raycast(o, d.set(0, 1, 0), 9); let near = 0;
    if (up) for (let i = 0; i < 6; i++) { const h = this.physics.raycast(o, d.set(Math.cos(i * 1.047), 0, Math.sin(i * 1.047)), 14); near += h ? 1 - h.t / 20 : 0; } this.audio.setRoom(up ? Math.min(1, near / 5) : 0);
  }

  // health, speed and the heat of the gun while you are in a vehicle
  hudRide() {
    const v = this.vehicles.mine, E = this.rideEls ||= { box: document.getElementById('ride'), name: document.getElementById('ride-name'), hp: document.getElementById('ride-hp'), kmh: document.getElementById('ride-kmh'), heat: document.getElementById('ride-heat'), tip: document.getElementById('ride-tip') }, key = v ? `${v.id}|${this.vehicles.driving}|${this.pad.on}|${this.touching}` : '';
    if (key !== this.rideKey) { this.rideKey = key; document.body.classList.toggle('riding', !!v); document.body.classList.toggle('driving', this.vehicles.driving); if (v) { E.name.textContent = v.K.name; E.tip.textContent = this.touching ? '' : `${this.key('use')} exit · ${this.key('crouch')} seat${this.vehicles.driving ? ` · ${this.key('jump')} brake` : ''}`; } }
    if (!v) return; const q = Math.max(0, v.hp / v.K.hp); E.hp.style.transform = `scaleX(${q.toFixed(3)})`; E.hp.classList.toggle('low', q < 0.35); const n = String(Math.round(v.speed * 3.6)); if (E.kmh.textContent !== n) E.kmh.textContent = n; E.heat.style.transform = `scaleX(${v.heat.toFixed(3)})`; E.heat.classList.toggle('jam', v.jam);
  }
  updateHUD(dt) {
    const hud = this.hud, w = this.weapons, p = this.player;
    hud.setHealth(p.health);
    const a = w.getAmmoInfo();
    hud.setAmmo(a.name, a.mag, a.magSize, a.reserve, a.mode, a.id);
    const mo = this.modes.obj; hud.setTimer(mo && mo.clock !== undefined ? mo.clock : this.matchTime, !!mo && mo.runsUp);
    hud.setScope(w.scoped && p.alive ? w.scopeType : null);
    hud.setBreath(w.scoped && p.alive && w.scopeType === 'sniper', w.breath);
    const spread = w.crosshairDeg(p);
    const h = window.innerHeight;
    const px = Math.tan(THREE.MathUtils.degToRad(spread)) / Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * (h / 2);
    hud.setCrosshair(this.vehicles.driving ? 9 : px, p.alive && w.adsEase < 0.5 && !p.sprinting && !w.swapping);
    hud.setStreak(this.streak, this.uavTime > 0, this.mortarReady, this.uavTime > 0);
    hud.setTac(p.tacMeter, p.tacSprint || p.tacMeter < 1);
    hud.setGear(this.gear, dt);
    let prompt = '';
    const c0 = this.controls;
    prompt = this.modes.prompt;
    (this.useBtn ||= document.getElementById('t-use')).classList.toggle('ready', !!((this.modes.obj && this.modes.obj.canUse || this.vehicles.offer || p.ride) && p.alive)); this.hudRide(); const ride = this.vehicles.prompt();
    if (!this.isTouchUI() && !this.controls.locked && !this.pad.on) prompt = 'Click to play';
    else if (p.alive) {
      if (this.modes.obj && this.modes.obj.prompt) prompt = this.modes.obj.prompt; else if (ride) prompt = ride; else if (this.vehicles.driving) prompt = '';
      else if (w.reloading) prompt = 'RELOADING';
      else if (a.mag === 0 && a.reserve === 0) prompt = 'NO AMMO — SWAP WEAPON';
      else if (p.ledge && p.ledge.h > 0.85 && c0.moveY > -0.2) prompt = this.touching ? 'TAP JUMP TO CLIMB' : `${this.key('jump')} TO CLIMB`;
      else if (a.mag <= Math.ceil(a.magSize * 0.25)) prompt = this.touching ? 'LOW AMMO — TAP RELOAD' : `LOW AMMO — PRESS ${this.key('reload')}`;
    }
    hud.setPrompt(prompt);
    const adsBtn = document.getElementById('t-ads');
    if (adsBtn) adsBtn.classList.toggle('on', this.controls.touchAds);
    const jb = this.jumpBtn ||= document.getElementById('t-jump'), pb = this.proneBtn ||= document.getElementById('t-prone');
    jb.classList.toggle('on', !!p.ledge && p.ledge.h > 0.85); pb.classList.toggle('on', p.prone);
    const ksBtn = document.getElementById('t-streak');
    if (ksBtn) ksBtn.classList.toggle('ready', this.mortarReady);
    if (this.touching) {
      const near = p.alive && this.ai.enemies.some((b) => b.alive && Math.hypot(b.pos.x - p.pos.x, b.pos.z - p.pos.z) < 2.7 && Math.abs(b.pos.y - p.pos.y) < 1.6);
      (this.reloadBtn ||= document.getElementById('t-reload')).classList.toggle('ready', p.alive && !w.reloading && a.reserve > 0 && a.mag <= a.magSize * 0.5); (this.knifeBtn ||= document.getElementById('t-knife')).classList.toggle('ready', near); (this.fragBtn ||= document.getElementById('t-frag')).classList.toggle('ready', p.alive && (this.gear.frags > 0 || !!this.gear.phase));
    }
    this.marks.length = 0;
    const frag = p.alive && this.gear.danger; if (frag) this.marks.push({ x: frag.pos.x, y: frag.pos.y + 0.35, z: frag.pos.z, icon: '✹', color: '#ff5a4a', text: 'GRENADE', ping: true });
    if (this.modes.marks) this.modes.marks(this.marks); this.vehicles.marks(this.marks);
    hud.markers.draw(this.camera, this.marks, p.pos);
    hud.drawMinimap(p, this.ai.bots, this.uavTime > 0, dt);
    hud.update(dt, this.camera, p);
  }

  render() {
    const r = this.renderer;
    if (this.sunOffset && this.map.bounds.maxZ > 60) {
      // large maps: keep the shadow frustum centred on the player (snapped to avoid shimmer)
      const c = this.state !== 'playing' && this.state !== 'paused' || this.spectator.on || this.finale ? this.camera.position : this.player.pos;
      const sx = Math.round(c.x / 4) * 4, sz = Math.round(c.z / 4) * 4;
      this.sun.target.position.set(sx, 0, sz);
      this.sun.position.set(sx + this.sunOffset.x, this.sunOffset.y, sz + this.sunOffset.z);
    }
    const fovTarget = 62 - this.weapons.adsEase * 12;
    if (Math.abs(this.vmCamera.fov - fovTarget) > 0.05) { this.vmCamera.fov = fovTarget; this.vmCamera.updateProjectionMatrix(); }
    this.effects.setPointScale(r.domElement.height, this.camera.fov);
    if (this.rain) this.rain.update(this.lastDt || 0, this.camera, r.domElement.height);
    if (this.map.weather) this.map.weather.update(this.lastDt || 0, this.camera, r.domElement.height, this.camera.fov);
    if (this.map.skyUpdate) this.map.skyUpdate(this.worldTime, this.lastDt || 0, this.camera, r.domElement.height, this.camera.fov);
    soldierDetail(this.camera);
    // the scene is drawn more than once a frame, its shadows only need drawing once (every other frame on light settings)
    r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = !this.quality.low || (this.frameNo = (this.frameNo || 0) + 1) % 2 === 0;
    const gun = (this.state === 'playing' || this.state === 'paused') && this.player.alive && !this.weapons.scoped && !this.finale && !this.vehicles.driving;
    if (gun) this.gunLight.update(this.lastDt || 1 / 60, this.camera);
    if (this.postfx) {
      this.postfx.gun.enabled = gun;
      this.postfx.grade.uniforms.uTime.value = this.worldTime;
      this.postfx.render();
    } else {
      r.clear();
      r.render(this.scene, this.camera);
      if (gun) { r.clearDepth(); r.render(this.vmScene, this.vmCamera); }
    }
  }
}

window.addEventListener('DOMContentLoaded', () => {
  try {
    window.game = new Game();
  } catch (err) {
    const el = document.getElementById('fatal');
    if (el) { el.textContent = 'Failed to start: ' + err.message + ' — WebGL is required.'; el.classList.remove('hidden'); }
    throw err;
  }
});

export { WEAPONS };

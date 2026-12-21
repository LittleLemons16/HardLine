// Player progression: XP and levels, the unlock tables for weapons, attachments,
// camos, maps and perks, plus the perk effects applied to a weapon's stats.
import { GUNS, ATTACHMENTS, CAMOS, SLOTS, slotOptions, slotDefault } from './weapondata.js';

export const MAX_LEVEL = 55;
export const xpForLevel = (level) => 1000 + level * 150;

export function levelFromXp(xp) {
  let level = 1, rem = xp;
  while (level < MAX_LEVEL && rem >= xpForLevel(level)) { rem -= xpForLevel(level); level++; }
  return { level, into: level >= MAX_LEVEL ? 0 : rem, need: level >= MAX_LEVEL ? 0 : xpForLevel(level) };
}

const RANKS = [
  [1, 'Recruit'], [4, 'Private'], [8, 'Corporal'], [13, 'Sergeant'], [19, 'Staff Sergeant'], [26, 'Lieutenant'],
  [33, 'Captain'], [40, 'Major'], [47, 'Colonel'], [54, 'General']
];
export function rankName(level) {
  let name = RANKS[0][1];
  for (const [l, n] of RANKS) if (level >= l) name = n;
  return name;
}

// ---------------------------------------------------------------- unlock tables
export const GUN_LEVELS = {
  m4: 1,
  mp5: 1,
  m870: 1,
  m1911: 1,
  ak47: 2,
  uzi: 3,
  sks: 4,
  g36: 5,
  ak74: 6,
  deagle: 7,
  fal: 8,
  mp7: 9,
  spas12: 10,
  thompson: 11,
  m249: 12,
  m9: 13,
  aug: 14,
  kar98: 15,
  ump45: 16,
  p226: 17,
  scarh: 18,
  m1014: 19,
  famas: 20,
  ax50: 21,
  pkm: 22,
  python: 23,
  mp40: 24,
  aa12: 25,
  usp: 26,
  acr: 27,
  vector: 28,
  tec9: 29,
  svd: 30,
  mpx: 31,
  ebr: 32,
  rpk: 33,
  g18: 34,
  m14: 35,
  negev: 36,
  saiga12: 37,
  fiveseven: 38,
  skorpion: 39,
  mac10: 40,
  rhino: 41,
  mg42: 42,
  sawedoff: 43,
  anaconda: 44,
  m24: 45,
  l96: 46,
  m60: 47,
  m82: 48
};

export const ATT_LEVELS = {
  optic: { iron: 1, reddot: 2, reflex: 3, microdot: 4, holo: 6, hybrid: 9, acog: 12, scope6: 15, sniper: 18 },
  muzzle: { none: 1, flash: 3, choke: 5, comp: 8, linear: 9, suppressor: 10, brake: 14, booster: 18, monolith: 24 },
  barrel: { stock: 1, short: 4, ported: 7, long: 9, match: 13, heavy: 16 },
  under: { none: 1, vgrip: 3, stub: 5, agrip: 7, ergo: 9, laser: 11, flashlight: 13, bipod: 15 },
  mag: { std: 1, ext: 5, fast: 13, quad: 16, drum: 20 },
  stock: { std: 1, light: 6, balanced: 9, heavy: 12, marksman: 15, none: 17 },
  ammo: { std: 1, fmj: 8, hp: 12, tracer: 15, ap: 17, sub: 19 }
};

export const CAMO_LEVELS = {
  none: 1, desert: 5, woodland: 8, flecktarn: 9, urban: 11, sandstorm: 13, arctic: 15, multicam: 17, tiger: 20, splinter: 22, bluedigital: 24, crimson: 25, topo: 27, cobalt: 30, hexcell: 32, carbon: 35, viper: 37, midnight: 39, hazard: 40, dragon: 42, checkmate: 44, lava: 46, cyber: 48, gold: 50, chrome: 51, obsidian: 52, galaxy: 53, rosegold: 54, platinum: 55, plasma: 55
};

export const MAP_LEVELS = { dock: 1, outpost: 4, killhouse: 9, city: 12, whiteout: 15, foundry: 18, airbase: 22 };

// ---------------------------------------------------------------- perks
export const PERK_TIERS = [
  { name: 'Perk 1', sub: 'Gear' },
  { name: 'Perk 2', sub: 'Movement' },
  { name: 'Perk 3', sub: 'Tactics' }
];

export const PERKS = {
  scavenger: { tier: 0, level: 1, icon: '◆', name: 'Scavenger', desc: 'Kills refill half a magazine of reserve ammo for both weapons.' },
  flak: { tier: 0, level: 6, icon: '✹', name: 'Flak Jacket', desc: 'Take 7% less bullet damage, and 20% less once you are below 40 health.' },
  plate: { tier: 0, level: 14, icon: '▣', name: 'Armor Plate', desc: 'Take 12% less damage from every bullet.' },
  bandolier: { tier: 0, level: 22, icon: '▤', name: 'Bandolier', desc: '50% more reserve ammunition.' },
  marathon: { tier: 1, level: 1, icon: '»', name: 'Marathon', desc: 'Tactical sprint never runs out.' },
  fasthands: { tier: 1, level: 8, icon: '✋', name: 'Fast Hands', desc: 'Reload 25% faster and swap weapons much quicker.' },
  quickfix: { tier: 1, level: 15, icon: '✚', name: 'Quick Fix', desc: 'Health regeneration starts sooner and heals faster.' },
  silence: { tier: 1, level: 24, icon: '◌', name: 'Dead Silence', desc: 'Your footsteps are nearly silent and bots do not hear you move.' },
  lightweight: { tier: 1, level: 32, icon: '↟', name: 'Lightweight', desc: '8% faster movement speed.' },
  hardline: { tier: 2, level: 5, icon: '≡', name: 'Hardline', desc: 'Killstreaks cost one less kill.' },
  ghost: { tier: 2, level: 12, icon: '◍', name: 'Ghost', desc: 'Bots spot you from 30% less distance.' },
  quickdraw: { tier: 2, level: 20, icon: '◎', name: 'Quickdraw', desc: 'Aim down sights 22% faster and fire sooner after sprinting.' },
  adrenaline: { tier: 2, level: 30, icon: '♥', name: 'Adrenaline', desc: 'Each kill restores 35 health.' },
  steady: { tier: 2, level: 40, icon: '⌖', name: 'Steady Aim', desc: '15% less recoil on every weapon.' }
};

export const DEFAULT_PERKS = ['scavenger', 'marathon', null];

// Mutates and returns a weapon stat block with the equipped perks applied.
export function applyPerks(def, has) {
  if (has('fasthands')) {
    for (const k of ['reload', 'reloadEmpty', 'reloadStart', 'reloadPer', 'reloadEnd']) if (def[k]) def[k] *= 0.75;
    def.swapTime *= 0.6;
  }
  if (has('quickdraw')) { def.adsTime *= 0.78; def.sprintToFire *= 0.6; }
  if (has('steady')) { def.recoilV *= 0.85; def.recoilH *= 0.85; }
  if (has('bandolier')) def.reserve = Math.round(def.reserve * 1.5);
  return def;
}

// ---------------------------------------------------------------- unlock queries
export function unlockLevel(kind, id, slot) {
  if (kind === 'gun') return GUN_LEVELS[id] || 1;
  if (kind === 'att') return (ATT_LEVELS[slot] && ATT_LEVELS[slot][id]) || 1;
  if (kind === 'camo') return CAMO_LEVELS[id] || 1;
  if (kind === 'map') return MAP_LEVELS[id] || 1;
  if (kind === 'perk') return PERKS[id] ? PERKS[id].level : 1;
  return 1;
}

// Attachments and camos unlock per weapon: by kills made with that very gun.
const _unlockCache = {};
// Each gun has one ordered track of attachments and one of camos. The Nth item on a track
// costs more kills than the one before it, so every unlock takes noticeably longer than the last.
function unlockTracks(gunId) {
  if (_unlockCache[gunId]) return _unlockCache[gunId];
  const gun = GUNS[gunId];
  const atts = [];
  if (gun) {
    SLOTS.forEach(([slot], si) => {
      for (const id of slotOptions(gun, slot)) {
        const l = unlockLevel('att', id, slot);
        if (l > 1 && slotDefault(gun, slot) !== id) atts.push({ key: slot + ':' + id, l, si });
      }
    });
  }
  atts.sort((x, y) => x.l - y.l || x.si - y.si);
  const camos = Object.keys(CAMO_LEVELS).filter((id) => CAMO_LEVELS[id] > 1).sort((x, y) => CAMO_LEVELS[x] - CAMO_LEVELS[y]);
  const t = { att: {}, camo: {} };
  atts.forEach((o, i) => { const n = i + 1; t.att[o.key] = Math.round(12 * n + 0.3 * n * n); });
  camos.forEach((id, i) => { const n = i + 1; t.camo[id] = Math.round(24 * n + 0.9 * n * n); });
  return (_unlockCache[gunId] = t);
}

export function unlockKills(kind, id, slot, gunId) {
  if (!GUNS[gunId]) return 0;
  const t = unlockTracks(gunId);
  if (kind === 'camo') return t.camo[id] || 0;
  return t.att[slot + ':' + id] || 0;
}

// Everything that becomes available at exactly this level.
export function unlocksAt(level) {
  const out = [];
  for (const [id, l] of Object.entries(GUN_LEVELS)) if (l === level && GUNS[id]) out.push({ kind: 'gun', id, label: GUNS[id].name, tag: 'Weapon' });
  for (const [id, l] of Object.entries(MAP_LEVELS)) if (l === level) out.push({ kind: 'map', id, label: id.charAt(0).toUpperCase() + id.slice(1), tag: 'Map' });
  for (const [id, p] of Object.entries(PERKS)) if (p.level === level) out.push({ kind: 'perk', id, label: p.name, tag: PERK_TIERS[p.tier].name });
  return out;
}

// ---------------------------------------------------------------- saved profile
const PROFILE_KEY = 'hardline-profile-v1';

export class Profile {
  constructor(game) {
    this.game = game;
    this.data = { xp: 0, kills: 0, matches: 0, wins: 0, headshots: 0, gunKills: {} };
    try {
      const raw = localStorage.getItem(PROFILE_KEY);
      if (raw) this.data = { ...this.data, ...JSON.parse(raw) };
    } catch (e) { /* storage unavailable */ }
  }

  save(quiet = false) {
    try { localStorage.setItem(PROFILE_KEY, JSON.stringify(this.data)); } catch (e) { /* storage unavailable */ }
    if (!quiet && this.game.account) this.game.account.markDirty();
  }

  get info() { return levelFromXp(this.data.xp); }
  get level() { return this.info.level; }
  get all() { return !!this.game.settings.unlockAll; }

  // Guns, maps and perks unlock by level; a gun's attachments and camos by kills with that gun.
  isUnlocked(kind, id, slot, gunId) {
    if (this.all) return true;
    if (kind === 'att' && GUNS[gunId] && slotDefault(GUNS[gunId], slot) === id) return true;
    if (kind === 'att' || kind === 'camo') return this.gunKills(gunId) >= unlockKills(kind, id, slot, gunId);
    return this.level >= unlockLevel(kind, id, slot);
  }

  gunKills(gunId) { return (this.data.gunKills && this.data.gunKills[gunId]) || 0; }

  // Returns the attachments/camos this kill just unlocked for the gun.
  addGunKill(gunId) {
    if (!gunId) return [];
    if (!this.data.gunKills) this.data.gunKills = {};
    const before = this.gunKills(gunId);
    const after = before + 1;
    this.data.gunKills[gunId] = after;
    this.save(true);
    const gun = GUNS[gunId];
    const out = [];
    if (!gun) return out;
    for (const [slot] of SLOTS) {
      if (!ATT_LEVELS[slot] || !ATTACHMENTS[slot]) continue;
      for (const id of Object.keys(ATT_LEVELS[slot])) {
        const need = unlockKills('att', id, slot, gunId);
        if (need === after && need > 0 && slotOptions(gun, slot).includes(id)) out.push(ATTACHMENTS[slot][id].name);
      }
    }
    for (const id of Object.keys(CAMO_LEVELS)) {
      const need = unlockKills('camo', id, undefined, gunId);
      if (need === after && need > 0 && CAMOS[id]) out.push(CAMOS[id].name + ' camo');
    }
    return out;
  }

  // Adds XP and returns the levels that were gained (with what each unlocked).
  addXp(amount) {
    const before = this.level;
    this.data.xp += Math.max(0, Math.round(amount));
    const after = this.level;
    this.save();
    const gained = [];
    for (let l = before + 1; l <= after; l++) gained.push({ level: l, unlocks: unlocksAt(l) });
    return { gained, level: after };
  }

  recordMatch(win, kills, headshots) {
    this.data.matches++;
    if (win) this.data.wins++;
    this.data.kills += kills;
    this.data.headshots += headshots;
    this.save();
  }

  // Next few things to look forward to.
  upcoming(count = 3) {
    const out = [];
    for (let l = this.level + 1; l <= MAX_LEVEL && out.length < count; l++) {
      for (const u of unlocksAt(l)) { out.push({ ...u, level: l }); if (out.length >= count) break; }
    }
    return out;
  }
}

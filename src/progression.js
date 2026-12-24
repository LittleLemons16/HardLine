// Player progression: XP and levels, the unlock tables for weapons, attachments,
// camos, maps and perks, plus the perk effects applied to a weapon's stats.
import { newSkill } from './skill.js';
import { MAP_NAMES } from './mapinfo.js';
import { GUNS, ATTACHMENTS, CAMOS, SLOTS, slotOptions, slotDefault } from './weapondata.js';

export const MAX_LEVEL = 100;
// The first levels take a fraction of a match, the last ones several good matches each.
export const xpForLevel = (level) => Math.round((600 + level * 70 + level * level * 3.5) / 10) * 10;

export function levelFromXp(xp) {
  let level = 1, rem = xp;
  while (level < MAX_LEVEL && rem >= xpForLevel(level)) { rem -= xpForLevel(level); level++; }
  return { level, into: level >= MAX_LEVEL ? 0 : rem, need: level >= MAX_LEVEL ? 0 : xpForLevel(level) };
}

const RANKS = [
  [1, 'Recruit'], [5, 'Private'], [10, 'Corporal'], [16, 'Sergeant'], [23, 'Staff Sergeant'], [30, 'Warrant Officer'], [37, 'Lieutenant'],
  [45, 'Captain'], [53, 'Major'], [61, 'Lieutenant Colonel'], [70, 'Colonel'], [79, 'Brigadier'], [88, 'General'], [95, 'Commander'], [100, 'Legend']
];
// Prestige: starting again from level 1 for a badge.
export const MAX_PRESTIGE = 10, ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
export const prestigeBadge = (n, big = false) => { n = Math.max(0, Math.min(MAX_PRESTIGE, n | 0)); return n ? `<i class="pz p${n}${big ? ' big' : ''}" title="Prestige ${n}">${ROMAN[n]}</i>` : ''; };
export const kdOf = (d) => Math.round(((d.kdKills || 0) / Math.max(1, d.deaths || 0)) * 100) / 100;
export const favouriteGun = (d) => { let best = '', n = 0; for (const [id, k] of Object.entries(d.gunKills || {})) if (GUNS[id] && k > n) { n = k; best = id; } return best; };
export const GOLD_HEADS = 50, DIAMOND_GUNS = 3;
export function rankName(level) {
  let name = RANKS[0][1];
  for (const [l, n] of RANKS) if (level >= l) name = n;
  return name;
}

// ---------------------------------------------------------------- unlock tables
// One entry per level, so every level gives something. Maps come early to keep matches fresh,
// perks sit about eight levels apart, and each class of gun turns up about every seven levels
// with the easy all-rounders first and the hard-hitting or very fast guns last.
const LADDER = [
  'm4 mp5 m870 m1911 map:dock perk:scavenger perk:marathon', 'm9 map:heronmere', 'map:outpost', 'sks', 'ak47', 'perk:hardline', 'uzi', 'map:killhouse', 'p226', 'mosin',
  'm249', 'perk:flak', 'm16', 'map:oldtown', 'spas12', 'makarov', 'thompson', 'perk:fasthands', 'garand', 'g36',
  'map:city', 'usp', 'rpk', 'perk:ghost', 'sten', 'kar98', 'overunder', 'map:whiteout', 'ak74', 'deagle',
  'perk:plate', 'ump45', 'svd', 'pkm', 'map:resort', 'galil', 'luger', 'perk:quickfix', 'm1014', 'mp40',
  'fal', 'map:foundry', 'aug', 'python', 'perk:quickdraw', 'rpd', 'm24', 'evo3', 'map:railyard', 'l85',
  'glock17', 'perk:bandolier', 'ksg', 'ebr', 'mp7', 'map:airbase', 'scarh', 'g18', 'perk:silence', 'negev',
  'wa2000', 'bizon', 'cz75', 'famas', 'aa12', 'perk:adrenaline', 'vss', 'mpx', 'fiveseven', 'ak12',
  'bar', 'perk:lightweight', 'l96', 'tar21', 'vector', 'tec9', 'saiga12', 'perk:headhunter', 'm14', 'hk416',
  'mg42', 'p90', 'rhino', 'perk:steady', 'sr25', 'ax50', 'f2000', 'skorpion', 'sawedoff', 'perk:deepmags',
  'm60', 'm93r', 'mac10', 'acr', 'perk:rush', 'striker', 'anaconda', 'mp9 mg4', 'm82', 'm200'
];
const LEVEL_OF = { gun: {}, map: {}, perk: {} };
LADDER.forEach((row, i) => { for (const e of row.split(' ')) { const [k, id] = e.includes(':') ? e.split(':') : ['gun', e]; LEVEL_OF[k][id] = i + 1; } });
export const GUN_LEVELS = LEVEL_OF.gun;
export const MAP_LEVELS = LEVEL_OF.map;

// What each level used to unlock before the 100-level rework: anyone who had earned a gun, map
// or perk back then keeps it.
const OLD_LEVELS = 'm9 2 sks 3 uzi 4 ak47 5 p226 7 spas12 8 mp7 9 m249 10 g36 11 usp 12 kar98 13 ax50 14 thompson 15 m1014 16 ak74 17 pkm 18 deagle 19 ump45 21 python 22 fal 23 aa12 24 svd 25 rpk 26 mp40 27 tec9 28 ebr 29 aug 30 g18 32 vector 33 saiga12 34 negev 35 m24 36 scarh 37 fiveseven 38 mpx 39 m14 40 rhino 42 mg42 43 famas 44 skorpion 45 sawedoff 46 l96 47 anaconda 48 mac10 50 acr 51 m60 52 m82 54 ' +
  'outpost 4 killhouse 9 city 12 whiteout 15 foundry 18 airbase 22 flak 6 plate 14 bandolier 22 fasthands 8 quickfix 15 silence 24 lightweight 32 hardline 5 ghost 12 quickdraw 20 adrenaline 30 steady 40';
function earnedBefore(xp) {
  let level = 1;
  while (level < 55 && xp >= 1000 + level * 150) { xp -= 1000 + level * 150; level++; }
  const t = OLD_LEVELS.split(' '), out = [];
  for (let i = 0; i < t.length; i += 2) if (+t[i + 1] <= level) out.push(t[i]);
  return out;
}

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
  none: 1, desert: 5, woodland: 8, flecktarn: 9, urban: 11, sandstorm: 13, arctic: 15, multicam: 17, tiger: 20, splinter: 22, bluedigital: 24, crimson: 25, topo: 27, cobalt: 30, hexcell: 32, carbon: 35, viper: 37, midnight: 39, hazard: 40, dragon: 42, checkmate: 44, lava: 46, cyber: 48, gold: 50, chrome: 51, obsidian: 52, galaxy: 53, rosegold: 54, platinum: 55, plasma: 55, diamond: 56
};

// ---------------------------------------------------------------- perks
export const PERK_TIERS = [
  { name: 'Perk 1', sub: 'Gear' },
  { name: 'Perk 2', sub: 'Movement' },
  { name: 'Perk 3', sub: 'Tactics' }
];

export const PERKS = {
  scavenger: { tier: 0, icon: '◆', name: 'Scavenger', desc: 'Kills refill half a magazine of reserve ammo for both weapons.' },
  flak: { tier: 0, icon: '✹', name: 'Flak Jacket', desc: 'Take 7% less bullet damage, and 20% less once you are below 40 health.' },
  plate: { tier: 0, icon: '▣', name: 'Armor Plate', desc: 'Take 12% less damage from every bullet.' },
  bandolier: { tier: 0, icon: '▤', name: 'Bandolier', desc: '50% more reserve ammunition.' },
  deepmags: { tier: 0, icon: '▥', name: 'Deep Magazines', desc: 'Every magazine holds 15% more rounds.' },
  marathon: { tier: 1, icon: '»', name: 'Marathon', desc: 'Tactical sprint never runs out.' },
  fasthands: { tier: 1, icon: '✋', name: 'Fast Hands', desc: 'Reload 25% faster and swap weapons much quicker.' },
  quickfix: { tier: 1, icon: '✚', name: 'Quick Fix', desc: 'Health regeneration starts sooner and heals faster.' },
  silence: { tier: 1, icon: '◌', name: 'Dead Silence', desc: 'Your footsteps are nearly silent and bots do not hear you move.' },
  lightweight: { tier: 1, icon: '↟', name: 'Lightweight', desc: '8% faster movement speed.' },
  rush: { tier: 1, icon: '➤', name: 'Rush', desc: 'Each kill makes you 15% faster for 4 seconds.' },
  hardline: { tier: 2, icon: '≡', name: 'Hardline', desc: 'Killstreaks cost one less kill.' },
  ghost: { tier: 2, icon: '◍', name: 'Ghost', desc: 'Bots spot you from 30% less distance.' },
  quickdraw: { tier: 2, icon: '◎', name: 'Quickdraw', desc: 'Aim down sights 22% faster and fire sooner after sprinting.' },
  adrenaline: { tier: 2, icon: '♥', name: 'Adrenaline', desc: 'Each kill restores 35 health.' },
  headhunter: { tier: 2, icon: '✜', name: 'Headhunter', desc: 'Headshots do 15% more damage.' },
  steady: { tier: 2, icon: '⌖', name: 'Steady Aim', desc: '15% less recoil on every weapon.' }
};

for (const id of Object.keys(PERKS)) PERKS[id].level = LEVEL_OF.perk[id];

export const DEFAULT_PERKS = ['scavenger', 'marathon', null];

// Mutates and returns a weapon stat block with the equipped perks applied.
export function applyPerks(def, has) {
  if (has('fasthands')) {
    for (const k of ['reload', 'reloadEmpty', 'reloadStart', 'reloadPer', 'reloadEnd']) if (def[k]) def[k] *= 0.75;
    def.swapTime *= 0.6;
  }
  if (has('quickdraw')) { def.adsTime *= 0.78; def.sprintToFire *= 0.6; }
  if (has('steady')) { def.recoilV *= 0.85; def.recoilH *= 0.85; }
  if (has('deepmags') && def.mag > 2) def.mag = Math.max(def.mag + 1, Math.round(def.mag * 1.15));
  if (has('headhunter')) def.headMult *= 1.15;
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
  atts.forEach((o, i) => { const n = i + 1; t.att[o.key] = Math.round(6 * n + 0.1 * n * n); });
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
  for (const [id, l] of Object.entries(MAP_LEVELS)) if (l === level) out.push({ kind: 'map', id, label: MAP_NAMES[id], tag: 'Map' });
  for (const [id, p] of Object.entries(PERKS)) if (p.level === level) out.push({ kind: 'perk', id, label: p.name, tag: PERK_TIERS[p.tier].name });
  return out;
}

// ---------------------------------------------------------------- saved profile
const PROFILE_KEY = 'hardline-profile-v1';

export class Profile {
  constructor(game) {
    this.game = game;
    this.data = Profile.blank();
    try {
      const raw = localStorage.getItem(PROFILE_KEY);
      if (raw) this.data = Profile.upgrade({ ...this.data, kept: undefined, goldKept: undefined, ...JSON.parse(raw) });
    } catch (e) { /* storage unavailable */ }
  }

  static blank() { return { prestige: 0, deaths: 0, shots: 0, hits: 0, bestStreak: 0, zmBest: 0, zmKills: 0, gunHeads: {}, goldKept: [], xp: 0, kills: 0, matches: 0, wins: 0, headshots: 0, gunKills: {}, kept: [], skill: newSkill() }; }

  // saves made before the 100-level rework get a list of what they had already earned
  static upgrade(d) {
    if (!Array.isArray(d.kept)) d.kept = earnedBefore(d.xp || 0);
    d.skill = { ...newSkill(), ...(d.skill || {}) }; d.gunHeads ||= {};
    // gold used to come with kills: whoever had it keeps it
    if (!Array.isArray(d.goldKept)) d.goldKept = Object.keys(d.gunKills || {}).filter((id) => GUNS[id] && d.gunKills[id] >= unlockKills('camo', 'gold', undefined, id));
    return d;
  }

  reset() { this.data = Profile.blank(); this.save(true); }

  save(quiet = false) {
    try { localStorage.setItem(PROFILE_KEY, JSON.stringify(this.data)); } catch (e) { /* storage unavailable */ }
    if (!quiet && this.game.account) this.game.account.markDirty();
  }

  get info() { return levelFromXp(this.data.xp); }
  get level() { return this.info.level; }
  get all() { return !!this.game.settings.unlockAll; }

  // Guns, maps and perks unlock by level; a gun's attachments and camos by kills with that gun.
  isUnlocked(kind, id, slot, gunId) {
    if (this.game.trying && (kind === 'gun' || kind === 'att' || kind === 'camo')) return true;
    if (kind === 'camo' && CAMOS[id] && CAMOS[id].event) return !!(this.data.evc && this.data.evc.includes(id));
    if (kind === 'map' && id.startsWith('u-')) return true; // built by a player
    if (this.all) return true;
    if (kind === 'att' && GUNS[gunId] && slotDefault(GUNS[gunId], slot) === id) return true;
    if (kind === 'camo' && (id === 'gold' || id === 'diamond')) return this.camoNeed(id, gunId)[0] >= this.camoNeed(id, gunId)[1];
    if (kind === 'att' || kind === 'camo') return this.gunKills(gunId) >= unlockKills(kind, id, slot, gunId);
    return this.level >= unlockLevel(kind, id, slot) || this.data.kept.includes(id);
  }

  // Gold and diamond are earned by skill, not by the number of kills: [have, need, what].
  hasGold(gunId) { return (this.data.gunHeads[gunId] || 0) >= GOLD_HEADS || this.data.goldKept.includes(gunId); }
  camoNeed(id, gunId) {
    if (CAMOS[id] && CAMOS[id].event) return [this.isUnlocked('camo', id) ? 1 : 0, 1, ''];
    if (id === 'gold') return this.hasGold(gunId) ? [GOLD_HEADS, GOLD_HEADS, 'headshots'] : [this.data.gunHeads[gunId] || 0, GOLD_HEADS, 'headshots'];
    if (id === 'diamond') { const c = GUNS[gunId] && GUNS[gunId].cat; return [this.hasGold(gunId) || !gunId ? Object.keys(GUNS).filter((q) => GUNS[q].cat === c && this.hasGold(q)).length : Math.min(DIAMOND_GUNS - 1, Object.keys(GUNS).filter((q) => GUNS[q].cat === c && this.hasGold(q)).length), DIAMOND_GUNS, 'gold guns of this class']; }
    return [this.gunKills(gunId), unlockKills('camo', id, undefined, gunId), 'kills'];
  }
  // Returns the name of what this headshot unlocked, if anything.
  addGunHead(gunId) {
    if (!GUNS[gunId] || this.hasGold(gunId)) { if (GUNS[gunId]) this.data.gunHeads[gunId] = (this.data.gunHeads[gunId] || 0) + 1; return []; }
    this.data.gunHeads[gunId] = (this.data.gunHeads[gunId] || 0) + 1; if (!this.hasGold(gunId)) return [];
    const [have, need] = this.camoNeed('diamond', gunId); return ['Gold camo', ...(have === need ? ['Diamond camo'] : [])];
  }
  goPrestige() { const d = this.data; if (this.level < MAX_LEVEL || (d.prestige || 0) >= MAX_PRESTIGE) return false; d.prestige = (d.prestige || 0) + 1; d.xp = 0; d.kept = []; this.save(); return true; }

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
      if (id === 'gold' || id === 'diamond') continue;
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

  recordMatch(win, kills, headshots, st = {}) {
    // older saves have no deaths, so K/D only uses kills from matches that counted both
    const d = this.data; d.deaths = (d.deaths || 0) + (st.deaths | 0); d.kdKills = (d.kdKills || 0) + kills; d.shots = (d.shots || 0) + (st.shots | 0); d.hits = (d.hits || 0) + (st.hits | 0); d.bestStreak = Math.max(d.bestStreak || 0, st.bestStreak | 0);
    this.data.matches++;
    if (win) this.data.wins++;
    this.data.kills += kills;
    this.data.headshots += headshots;
    this.save();
  }
}

// Everything in Zombies that is a name, a price or a number.
export const START_POINTS = 500, HIT = 10, KILL = 60, HEAD = 100, KNIFE = 130, BOARD = 10, BOARDS = 6, BOX_COST = 950, TRAP_COST = 1000, BLEED = 45, PAD_COST = 1500, PERK_LIMIT = 4;
// what the Forge asks for Mk II, Mk III, and for swapping the ammo effect afterwards
export const FORGE_COST = [5000, 15000, 2500];
export const countFor = (r, team) => Math.round([0, 6, 9, 13, 18, 22, 25, 27, 29, 32][Math.min(r, 9)] + Math.max(0, r - 9) * 2.6) * (1 + (team - 1) * 0.45);
export const healthFor = (r) => (r < 10 ? 100 + (r - 1) * 80 : 740 * Math.pow(1.1, r - 9));

export const ZPERKS = {
  iron: { name: 'Iron Hide', cost: 2500, color: '#e2473a', glyph: '✚', desc: 'Take far less damage' },
  quick: { name: 'Quick Hands', cost: 3000, color: '#4fc46a', glyph: '↻', desc: 'Reload twice as fast' },
  twin: { name: 'Twin Shot', cost: 2000, color: '#e8a23a', glyph: '»', desc: 'Shoot faster and harder' },
  wind: { name: 'Second Wind', cost: 500, color: '#58b8ff', glyph: '♥', desc: 'Revive faster, or get back up alone', free: true },
  stride: { name: 'Long Stride', cost: 2000, color: '#f0d84a', glyph: '➤', desc: 'Run faster and never tire' },
  eye: { name: 'Dead Eye', cost: 1500, color: '#b07cff', glyph: '◎', desc: 'Steadier aim and bigger headshots' },
  arm: { name: 'Third Arm', cost: 4000, color: '#3fd0b8', glyph: '⫼', desc: 'Carry three guns' },
  coat: { name: 'Blast Coat', cost: 2000, color: '#ff7a3d', glyph: '✹', desc: 'Explosions never hurt you, and yours hit twice as hard' },
  spark: { name: 'Static Skin', cost: 2000, color: '#6fd6ff', glyph: 'ϟ', desc: 'Reloading shocks everything close to you' },
  scav: { name: 'Scrounger', cost: 3000, color: '#c8a05a', glyph: '✦', desc: 'Zombies drop ammo and points only you can see' }
};
export const POWERUPS = {
  touch: { name: 'DEATH TOUCH', sub: 'One hit kills for 30 seconds', glyph: '☠', t: 30 }, double: { name: 'DOUBLE POINTS', sub: 'For 30 seconds', glyph: '×2', t: 30 },
  ammo: { name: 'FULL AMMO', sub: 'Every gun and grenade refilled', glyph: '▮▮▮' }, blast: { name: 'CLEAN SWEEP', sub: 'Every zombie dropped', glyph: '✸' }, boards: { name: 'PATCH UP', sub: 'All windows boarded again', glyph: '▤' },
  sale: { name: 'CRATE FAIR', sub: 'The mystery crate costs 10 for 30 seconds', glyph: '?', t: 30 }, saw: { name: 'MEAT GRINDER', sub: 'A gun that never runs dry, for 30 seconds', glyph: '✇', t: 30 }, bonus: { name: 'BONUS POINTS', sub: '+500 for everyone', glyph: '+' }, sip: { name: 'FREE PERK', sub: 'On the house, even past the limit', glyph: '♛', rare: true },
  // left behind by bosses
  lance: { name: 'BELL LANCE', sub: 'One shot goes through everything', glyph: '✦', prize: true }, pyre: { name: 'PYRE', sub: 'Burns everything in front of you', glyph: '♨', prize: true }, pull: { name: 'UNDERTOW', sub: 'Drags them together, then crushes them', glyph: '◉', prize: true }
};
// what forged bullets can do on top of hitting harder
export const MODS = {
  frost: { name: 'Frostbite', color: '#8fe4ff', hex: 0x8fe4ff, glyph: '❄', desc: 'Freezes them to a crawl' }, ember: { name: 'Wildfire', color: '#ff9a45', hex: 0xff8a35, glyph: '♨', desc: 'Sets them alight' },
  arc: { name: 'Live Wire', color: '#7fb8ff', hex: 0x7fb8ff, glyph: 'ϟ', desc: 'Lightning jumps through the crowd' }, grave: { name: 'Grave Call', color: '#c58aff', hex: 0xc58aff, glyph: '✝', desc: 'Drops one on the spot' }
};
export const MOD_IDS = Object.keys(MODS);
// one-use drinks from the Tonic Cart, kept until you press 4 (or tap the bottle)
export const TONICS = {
  ammo: { name: 'Full Pockets', glyph: '▮▮', color: '#8dd97c', desc: 'Refills every gun you hold' }, walk: { name: 'Grave Walk', glyph: '◌', color: '#b9c4d8', desc: 'Zombies ignore you for 12 seconds' }, steel: { name: 'Steel Skin', glyph: '⛨', color: '#a9b7c4', desc: 'Nothing hurts you for 10 seconds' },
  gold: { name: 'Golden Hour', glyph: '×2', color: '#ffd34d', desc: 'Starts Double Points' }, fair: { name: 'Fair Ticket', glyph: '?', color: '#7fe4ff', desc: 'Starts a Crate Fair' }, sweep: { name: 'Clean Slate', glyph: '✸', color: '#fff0c0', desc: 'Drops every zombie' },
  sip: { name: 'Lucky Sip', glyph: '♛', color: '#ff9ad0', desc: 'A random perk, even past the limit' }, hot: { name: 'Hot Hands', glyph: '⚒', color: '#ff8a45', desc: 'Forges the gun in your hands for free' }, again: { name: 'Not Today', glyph: '♥', color: '#ff6a5a', desc: 'Works by itself: gets you up when you go down' }
};
export const TONIC_BAG = ['ammo', 'ammo', 'walk', 'walk', 'steel', 'steel', 'gold', 'fair', 'sweep', 'sip', 'hot', 'again'];
export const TONIC_COST = [500, 1500, 4000, 9000];
export const BOX_GUNS = ['ak47', 'fal', 'scarh', 'g36', 'aug', 'famas', 'acr', 'mp7', 'vector', 'mac10', 'thompson', 'skorpion', 'm249', 'pkm', 'rpk', 'mg42', 'negev', 'aa12', 'spas12', 'm1014', 'svd', 'm82', 'l96', 'deagle', 'python', 'g18'];
// guns from somewhere else: what they are built on and how they look and hit
export const WONDERS = {
  storm: { name: 'Storm Coil', up: 'Tempest Coil', base: 'p90', camo: 'zstorm', odds: 0.035, tune: (k) => ({ damage: 1100 * k, damageFar: 1100 * k, rpm: 150, mag: k > 1 ? 16 : 10, reserve: k > 1 ? 80 : 50, tracerAll: true, beam: 0x5fd8ff }) },
  sun: { name: 'Sunspitter', up: 'Daybreaker', base: 'deagle', camo: 'zsun', odds: 0.045, tune: (k) => ({ damage: 900 * k, damageFar: 900 * k, rpm: 210, mag: k > 1 ? 40 : 20, reserve: k > 1 ? 200 : 160, tracerAll: true, beam: 0x7dff5a }) },
  gale: { name: 'Gale Horn', up: 'Hurricane Horn', base: 'spas12', camo: 'zgale', odds: 0.03, tune: (k) => ({ damage: 200, damageFar: 200, rpm: 70, mag: k > 1 ? 4 : 2, reserve: k > 1 ? 24 : 12, reloadType: 'mag', reload: 2.6, reloadEmpty: 2.6, noTracer: true, beam: 0xffffff }) },
  lance: { name: 'Bell Lance', up: 'Cathedral Lance', base: 'l96', camo: 'zlance', odds: 0, prize: true, tune: (k) => ({ damage: 200, damageFar: 200, rpm: 85, mag: k > 1 ? 10 : 6, reserve: k > 1 ? 80 : 48, reload: 2.2, reloadEmpty: 2.2, noTracer: true, beam: 0xc090ff }) },
  pyre: { name: 'Pyre', up: 'Funeral Pyre', base: 'aa12', camo: 'zpyre', odds: 0, prize: true, tune: (k) => ({ mode: 'auto', damage: 20, damageFar: 20, rpm: 420, mag: k > 1 ? 120 : 70, reserve: k > 1 ? 600 : 350, noTracer: true, recoilV: 0.12, recoilH: 0.1, beam: 0xff8a35 }) },
  pull: { name: 'Undertow', up: 'Maelstrom', base: 'ksg', camo: 'zpull', odds: 0, prize: true, tune: (k) => ({ damage: 200, damageFar: 200, rpm: 55, mag: k > 1 ? 5 : 3, reserve: k > 1 ? 30 : 18, reloadType: 'mag', reload: 2.6, reloadEmpty: 2.6, tracerAll: true, beam: 0xb060ff }) }
};
// what the Forge renames things to
export const FORGED = { m1911: 'Widow and Son', ak47: 'Red Winter', m4: 'Four Horsemen', mp5: 'Hush Now', uzi: 'Uncle Uzi', ksg: 'Knock Knock', kar98: 'Last Letter', tar21: 'Tarnation', p90: 'Ninety Winks', deagle: 'Judge and Jury', python: 'Snakebite', m249: 'Long Speech', mg42: 'Bone Zipper', aa12: 'Door Prize', spas12: 'Spasm', m82: 'Far Away Friend', fal: 'Fallen Angel', scarh: 'Scar Tissue', vector: 'Vexed', thompson: 'Speakeasy', g18: 'Hail Mary', negev: 'Sandstorm', pkm: 'Pack of Lies', svd: 'Cold Shoulder', l96: 'Whisper' };
export const ENC = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_';
export const COLORS = ['#ffffff', '#6fc3ff', '#ffd34d', '#8dd97c', '#ff9ad0', '#ff9a45'];

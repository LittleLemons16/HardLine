// Weapon database: base guns, attachments, camos and the stat pipeline
// that turns a build (gun + attachments) into the final firing profile.

export const CATEGORIES = [
  ['ar', 'Assault Rifles'], ['smg', 'SMGs'], ['lmg', 'LMGs'], ['shotgun', 'Shotguns'],
  ['marksman', 'Marksman'], ['sniper', 'Snipers'], ['pistol', 'Pistols']
];

const base = {
  headMult: 1.4, chestMult: 1.0, stomachMult: 0.9, legMult: 0.8, pellets: 1, pelletSpread: 0,
  bolt: false, pump: false, auto: false, reloadType: 'mag', tracerEvery: 2, maxRange: 220, bloom: 0.3, bloomMax: 2.2
};

// Gameplay stats + `model` parameters consumed by gunmodel.js.
export const GUNS = {
  // ---------------------------------------------------------------- assault rifles
  m4: { ...base, id: 'm4', cat: 'ar', name: 'M4A1', type: 'Assault Rifle', sound: 'ar', auto: true, mode: 'AUTO',
    rpm: 800, damage: 28, damageFar: 21, range0: 28, range1: 60, mags: { std: 30, ext: 45, drum: 60 }, reserve: 150, reload: 2.1, reloadEmpty: 2.6,
    adsTime: 0.24, adsFov: 0.78, hipSpread: 3.2, adsSpread: 0.1, recoilV: 0.72, recoilH: 0.3, recoilAds: 0.72, kick: 1.0, sprintToFire: 0.22, mobility: 1.0, swapTime: 0.5,
    model: { finish: { body: 'metal', furn: 'polymer' }, rec: { len: 0.26, h: 0.07, w: 0.05, front: -0.15 }, rail: true, hg: { len: 0.26, h: 0.06, w: 0.058, style: 'quad' },
      barrel: { len: 0.2, r: 0.011 }, mag: { type: 'stanag', z: -0.07, len: 0.16, w: 0.03, d: 0.07, curve: 0.14 }, grip: { z: 0.075 }, stock: 'm4', iron: { rise: 0.042 } } },
  ak47: { ...base, id: 'ak47', cat: 'ar', name: 'AK-47', type: 'Assault Rifle', sound: 'ak', auto: true, mode: 'AUTO',
    rpm: 600, damage: 34, damageFar: 26, range0: 26, range1: 55, mags: { std: 30, ext: 40, drum: 75 }, reserve: 150, reload: 2.4, reloadEmpty: 2.9,
    adsTime: 0.26, adsFov: 0.78, hipSpread: 3.4, adsSpread: 0.12, bloom: 0.35, bloomMax: 2.4, recoilV: 0.95, recoilH: 0.42, recoilAds: 0.72, kick: 1.15, sprintToFire: 0.25, mobility: 0.97, swapTime: 0.52,
    model: { finish: { body: 'dark', furn: 'wood' }, rec: { len: 0.28, h: 0.066, w: 0.05, front: -0.13 }, hg: { len: 0.2, h: 0.062, w: 0.058, style: 'wood' }, gas: true,
      barrel: { len: 0.25, r: 0.011 }, mag: { type: 'stanag', z: -0.05, len: 0.2, w: 0.03, d: 0.07, curve: 0.28 }, grip: { z: 0.085 }, stock: 'wood', iron: { rise: 0.032, rearZ: -0.12 } } },
  fal: { ...base, id: 'fal', cat: 'ar', name: 'FAL', type: 'Battle Rifle', sound: 'battle', mode: 'SEMI',
    rpm: 420, damage: 49, damageFar: 40, range0: 35, range1: 75, maxRange: 260, mags: { std: 20, ext: 30 }, reserve: 100, reload: 2.3, reloadEmpty: 2.8,
    adsTime: 0.28, adsFov: 0.74, hipSpread: 3.6, adsSpread: 0.06, bloom: 0.5, bloomMax: 2.4, recoilV: 1.6, recoilH: 0.45, recoilAds: 0.7, kick: 1.5, sprintToFire: 0.26, mobility: 0.96, swapTime: 0.55, tracerEvery: 1,
    model: { finish: { body: 'dark', furn: 'polymer' }, rec: { len: 0.3, h: 0.075, w: 0.052, front: -0.16 }, rail: true, hg: { len: 0.24, h: 0.064, w: 0.06, style: 'slim' },
      barrel: { len: 0.26, r: 0.012 }, mag: { type: 'stanag', z: -0.06, len: 0.11, w: 0.034, d: 0.08, curve: 0.05 }, grip: { z: 0.08 }, stock: 'fixed', iron: { rise: 0.04 } } },
  scarh: { ...base, id: 'scarh', cat: 'ar', name: 'SCAR-H', type: 'Battle Rifle', sound: 'battle', auto: true, mode: 'AUTO',
    rpm: 580, damage: 41, damageFar: 33, range0: 32, range1: 68, maxRange: 250, mags: { std: 20, ext: 30 }, reserve: 120, reload: 2.4, reloadEmpty: 2.9,
    adsTime: 0.27, adsFov: 0.76, hipSpread: 3.5, adsSpread: 0.08, bloom: 0.45, bloomMax: 2.4, recoilV: 1.25, recoilH: 0.4, recoilAds: 0.7, kick: 1.35, sprintToFire: 0.25, mobility: 0.96, swapTime: 0.54, tracerEvery: 1,
    model: { finish: { body: 'tan', furn: 'tan' }, rec: { len: 0.3, h: 0.074, w: 0.052, front: -0.15 }, rail: true, hg: { len: 0.22, h: 0.064, w: 0.058, style: 'slim' },
      barrel: { len: 0.2, r: 0.012 }, mag: { type: 'stanag', z: -0.06, len: 0.12, w: 0.03, d: 0.076, curve: 0.05, mat: 'poly' }, grip: { z: 0.08 }, stock: 'adj', iron: { rise: 0.042 } } },
  g36: { ...base, id: 'g36', cat: 'ar', name: 'G36C', type: 'Assault Rifle', sound: 'ar', auto: true, mode: 'AUTO',
    rpm: 750, damage: 26, damageFar: 19, range0: 24, range1: 52, mags: { std: 30, ext: 40, drum: 60 }, reserve: 150, reload: 1.95, reloadEmpty: 2.4,
    adsTime: 0.22, adsFov: 0.78, hipSpread: 3.0, adsSpread: 0.1, recoilV: 0.62, recoilH: 0.34, recoilAds: 0.72, kick: 0.9, sprintToFire: 0.2, mobility: 1.03, swapTime: 0.48,
    model: { finish: { body: 'polymer', furn: 'polymer' }, rec: { len: 0.25, h: 0.078, w: 0.05, front: -0.14 }, rail: true, hg: { len: 0.2, h: 0.062, w: 0.056, style: 'round' },
      barrel: { len: 0.12, r: 0.0105 }, mag: { type: 'stanag', z: -0.05, len: 0.15, w: 0.03, d: 0.068, curve: 0.1, mat: 'poly' }, grip: { z: 0.075 }, stock: 'adj', iron: { rise: 0.044 } } },
  aug: { ...base, id: 'aug', cat: 'ar', name: 'AUG', type: 'Bullpup Rifle', sound: 'ar', auto: true, mode: 'AUTO',
    rpm: 700, damage: 27, damageFar: 21, range0: 28, range1: 62, mags: { std: 30, ext: 42, drum: 60 }, reserve: 150, reload: 2.2, reloadEmpty: 2.7,
    adsTime: 0.24, adsFov: 0.74, hipSpread: 3.0, adsSpread: 0.08, recoilV: 0.66, recoilH: 0.3, recoilAds: 0.7, kick: 0.95, sprintToFire: 0.22, mobility: 1.0, swapTime: 0.5,
    model: { finish: { body: 'olive', furn: 'polymer' }, rec: { len: 0.48, h: 0.088, w: 0.054, front: -0.26 }, rail: true, hg: { len: 0.06, h: 0.06, w: 0.056, style: 'slim' },
      barrel: { len: 0.2, r: 0.0105 }, mag: { type: 'stanag', z: 0.08, len: 0.14, w: 0.03, d: 0.068, curve: 0.04, mat: 'poly' }, grip: { z: -0.08 }, stock: 'fixed', iron: { rise: 0.036 } } },
  famas: { ...base, id: 'famas', cat: 'ar', name: 'FAMAS', type: 'Bullpup Rifle', sound: 'ar', auto: true, mode: 'AUTO',
    rpm: 950, damage: 23, damageFar: 17, range0: 24, range1: 54, mags: { std: 25, ext: 30, drum: 50 }, reserve: 150, reload: 2.05, reloadEmpty: 2.5,
    adsTime: 0.23, adsFov: 0.78, hipSpread: 3.2, adsSpread: 0.1, recoilV: 0.6, recoilH: 0.36, recoilAds: 0.72, kick: 0.8, sprintToFire: 0.2, mobility: 1.02, swapTime: 0.48,
    model: { finish: { body: 'polymer', furn: 'polymer' }, rec: { len: 0.46, h: 0.094, w: 0.052, front: -0.25 }, hg: { len: 0.05, h: 0.06, w: 0.054, style: 'slim' }, carry: true,
      barrel: { len: 0.2, r: 0.0105 }, mag: { type: 'stanag', z: 0.07, len: 0.12, w: 0.028, d: 0.064, curve: 0.04, mat: 'poly' }, grip: { z: -0.08 }, stock: 'fixed', iron: { rise: 0.04 } } },
  ak74: { ...base, id: 'ak74', cat: 'ar', name: 'AK-74', type: 'Assault Rifle', sound: 'ak', auto: true, mode: 'AUTO',
    rpm: 650, damage: 29, damageFar: 22, range0: 27, range1: 58, mags: { std: 30, ext: 45, drum: 60 }, reserve: 150, reload: 2.3, reloadEmpty: 2.8,
    adsTime: 0.25, adsFov: 0.78, hipSpread: 3.2, adsSpread: 0.1, recoilV: 0.8, recoilH: 0.36, recoilAds: 0.72, kick: 1.05, sprintToFire: 0.24, mobility: 0.99, swapTime: 0.5,
    model: { finish: { body: 'dark', furn: 'polymer' }, rec: { len: 0.28, h: 0.066, w: 0.05, front: -0.13 }, hg: { len: 0.2, h: 0.062, w: 0.058, style: 'wood' }, gas: true,
      barrel: { len: 0.24, r: 0.0105 }, mag: { type: 'stanag', z: -0.05, len: 0.2, w: 0.03, d: 0.068, curve: 0.28, mat: 'poly' }, grip: { z: 0.085 }, stock: 'wood', iron: { rise: 0.032, rearZ: -0.12 } } },
  acr: { ...base, id: 'acr', cat: 'ar', name: 'ACR', type: 'Assault Rifle', sound: 'ar', auto: true, mode: 'AUTO',
    rpm: 720, damage: 29, damageFar: 22, range0: 28, range1: 62, mags: { std: 30, ext: 40, drum: 60 }, reserve: 150, reload: 2.1, reloadEmpty: 2.6,
    adsTime: 0.23, adsFov: 0.78, hipSpread: 3.0, adsSpread: 0.09, recoilV: 0.7, recoilH: 0.3, recoilAds: 0.72, kick: 1.0, sprintToFire: 0.21, mobility: 1.01, swapTime: 0.5,
    model: { finish: { body: 'tan', furn: 'tan' }, rec: { len: 0.27, h: 0.074, w: 0.05, front: -0.14 }, rail: true, hg: { len: 0.24, h: 0.064, w: 0.058, style: 'slim' },
      barrel: { len: 0.2, r: 0.011 }, mag: { type: 'stanag', z: -0.06, len: 0.15, w: 0.03, d: 0.07, curve: 0.12, mat: 'poly' }, grip: { z: 0.075 }, stock: 'adj', iron: { rise: 0.042 } } },
  // ---------------------------------------------------------------- SMGs
  mp5: { ...base, id: 'mp5', cat: 'smg', name: 'MP5', type: 'Submachine Gun', sound: 'smg', auto: true, mode: 'AUTO', headMult: 1.35, stomachMult: 0.95, legMult: 0.85,
    rpm: 900, damage: 23, damageFar: 15, range0: 13, range1: 32, maxRange: 160, mags: { std: 30, ext: 40, drum: 50 }, reserve: 180, reload: 1.9, reloadEmpty: 2.35,
    adsTime: 0.18, adsFov: 0.84, hipSpread: 1.9, adsSpread: 0.22, bloom: 0.18, bloomMax: 1.4, recoilV: 0.42, recoilH: 0.36, recoilAds: 0.75, kick: 0.7, sprintToFire: 0.15, mobility: 1.08, swapTime: 0.42,
    model: { finish: { body: 'metal', furn: 'polymer' }, rec: { len: 0.3, h: 0.064, w: 0.048, front: -0.2 }, hg: { len: 0.14, h: 0.058, w: 0.06, style: 'round' },
      barrel: { len: 0.06, r: 0.01 }, mag: { type: 'stanag', z: -0.12, len: 0.15, w: 0.024, d: 0.042, curve: 0.42 }, grip: { z: 0.05 }, stock: 'skeleton', iron: { rise: 0.034 } } },
  mp7: { ...base, id: 'mp7', cat: 'smg', name: 'MP7', type: 'Submachine Gun', sound: 'smg', auto: true, mode: 'AUTO', headMult: 1.35, stomachMult: 0.95, legMult: 0.85,
    rpm: 950, damage: 21, damageFar: 14, range0: 12, range1: 28, maxRange: 150, mags: { std: 40, ext: 60 }, reserve: 200, reload: 1.85, reloadEmpty: 2.2,
    adsTime: 0.17, adsFov: 0.84, hipSpread: 1.8, adsSpread: 0.24, bloom: 0.16, bloomMax: 1.3, recoilV: 0.38, recoilH: 0.3, recoilAds: 0.78, kick: 0.6, sprintToFire: 0.14, mobility: 1.1, swapTime: 0.4,
    model: { finish: { body: 'polymer', furn: 'polymer' }, rec: { len: 0.22, h: 0.07, w: 0.046, front: -0.12 }, rail: true, hg: { len: 0.07, h: 0.05, w: 0.046, style: 'slim' },
      barrel: { len: 0.07, r: 0.009 }, mag: { type: 'grip', len: 0.14 }, grip: { z: 0.035 }, stock: 'skeleton', iron: { rise: 0.036 } } },
  uzi: { ...base, id: 'uzi', cat: 'smg', name: 'UZI', type: 'Submachine Gun', sound: 'smg', auto: true, mode: 'AUTO', headMult: 1.3, stomachMult: 0.95, legMult: 0.9,
    rpm: 650, damage: 30, damageFar: 19, range0: 9, range1: 24, maxRange: 130, mags: { std: 32, ext: 50 }, reserve: 192, reload: 1.8, reloadEmpty: 2.2,
    adsTime: 0.2, adsFov: 0.84, hipSpread: 2.2, adsSpread: 0.3, bloom: 0.2, bloomMax: 1.6, recoilV: 0.5, recoilH: 0.45, recoilAds: 0.8, kick: 0.8, sprintToFire: 0.13, mobility: 1.06, swapTime: 0.42,
    model: { finish: { body: 'dark', furn: 'polymer' }, rec: { len: 0.26, h: 0.072, w: 0.05, front: -0.16 }, hg: { len: 0, style: 'none' },
      barrel: { len: 0.06, r: 0.01 }, mag: { type: 'grip', len: 0.16 }, grip: { z: -0.01 }, stock: 'skeleton', iron: { rise: 0.03 } } },
  ump45: { ...base, id: 'ump45', cat: 'smg', name: 'UMP45', type: 'Submachine Gun', sound: 'smgHeavy', auto: true, mode: 'AUTO', headMult: 1.3, stomachMult: 0.95, legMult: 0.85,
    rpm: 700, damage: 31, damageFar: 22, range0: 14, range1: 34, maxRange: 160, mags: { std: 25, ext: 35, drum: 45 }, reserve: 175, reload: 2.0, reloadEmpty: 2.4,
    adsTime: 0.2, adsFov: 0.82, hipSpread: 2.0, adsSpread: 0.2, bloom: 0.2, bloomMax: 1.5, recoilV: 0.52, recoilH: 0.32, recoilAds: 0.75, kick: 0.8, sprintToFire: 0.16, mobility: 1.05, swapTime: 0.44,
    model: { finish: { body: 'polymer', furn: 'polymer' }, rec: { len: 0.3, h: 0.076, w: 0.05, front: -0.18 }, rail: true, hg: { len: 0.12, h: 0.066, w: 0.056, style: 'slim' },
      barrel: { len: 0.05, r: 0.011 }, mag: { type: 'stanag', z: -0.1, len: 0.15, w: 0.03, d: 0.055, curve: 0.02 }, grip: { z: 0.06 }, stock: 'skeleton', iron: { rise: 0.036 } } },
  vector: { ...base, id: 'vector', cat: 'smg', name: 'Vector', type: 'Submachine Gun', sound: 'smgHeavy', auto: true, mode: 'AUTO', headMult: 1.3, stomachMult: 0.95, legMult: 0.85,
    rpm: 1200, damage: 20, damageFar: 12, range0: 11, range1: 26, maxRange: 140, mags: { std: 25, ext: 33, drum: 50 }, reserve: 175, reload: 1.8, reloadEmpty: 2.15,
    adsTime: 0.18, adsFov: 0.84, hipSpread: 2.0, adsSpread: 0.24, bloom: 0.15, bloomMax: 1.3, recoilV: 0.36, recoilH: 0.3, recoilAds: 0.78, kick: 0.55, sprintToFire: 0.14, mobility: 1.08, swapTime: 0.4,
    model: { finish: { body: 'polymer', furn: 'tan' }, rec: { len: 0.28, h: 0.092, w: 0.052, front: -0.18 }, rail: true, hg: { len: 0.07, h: 0.07, w: 0.05, style: 'slim' },
      barrel: { len: 0.08, r: 0.0105 }, mag: { type: 'grip', len: 0.14 }, grip: { z: 0.02 }, stock: 'skeleton', iron: { rise: 0.036 } } },
  mac10: { ...base, id: 'mac10', cat: 'smg', name: 'MAC-10', type: 'Machine Pistol', sound: 'smg', auto: true, mode: 'AUTO', headMult: 1.3, stomachMult: 0.95, legMult: 0.9,
    rpm: 1100, damage: 22, damageFar: 11, range0: 8, range1: 20, maxRange: 120, mags: { std: 32, ext: 50 }, reserve: 192, reload: 1.7, reloadEmpty: 2.05,
    adsTime: 0.17, adsFov: 0.85, hipSpread: 2.3, adsSpread: 0.34, bloom: 0.2, bloomMax: 1.7, recoilV: 0.5, recoilH: 0.55, recoilAds: 0.82, kick: 0.8, sprintToFire: 0.11, mobility: 1.1, swapTime: 0.36,
    model: { finish: { body: 'dark', furn: 'polymer' }, rec: { len: 0.22, h: 0.076, w: 0.054, front: -0.14 }, hg: { len: 0, style: 'none' },
      barrel: { len: 0.05, r: 0.0105 }, mag: { type: 'grip', len: 0.15 }, grip: { z: -0.01 }, stock: 'skeleton', iron: { rise: 0.03 } } },
  mpx: { ...base, id: 'mpx', cat: 'smg', name: 'MPX', type: 'Submachine Gun', sound: 'smg', auto: true, mode: 'AUTO', headMult: 1.35, stomachMult: 0.95, legMult: 0.85,
    rpm: 850, damage: 24, damageFar: 16, range0: 14, range1: 34, maxRange: 165, mags: { std: 30, ext: 40, drum: 50 }, reserve: 180, reload: 1.9, reloadEmpty: 2.3,
    adsTime: 0.19, adsFov: 0.83, hipSpread: 1.9, adsSpread: 0.2, bloom: 0.17, bloomMax: 1.4, recoilV: 0.4, recoilH: 0.3, recoilAds: 0.76, kick: 0.65, sprintToFire: 0.15, mobility: 1.06, swapTime: 0.42,
    model: { finish: { body: 'polymer', furn: 'polymer' }, rec: { len: 0.3, h: 0.068, w: 0.048, front: -0.18 }, rail: true, hg: { len: 0.14, h: 0.06, w: 0.054, style: 'slim' },
      barrel: { len: 0.08, r: 0.0098 }, mag: { type: 'stanag', z: -0.1, len: 0.15, w: 0.026, d: 0.05, curve: 0.03, mat: 'poly' }, grip: { z: 0.06 }, stock: 'adj', iron: { rise: 0.04 } } },
  thompson: { ...base, id: 'thompson', cat: 'smg', name: 'Thompson', type: 'Submachine Gun', sound: 'smgHeavy', auto: true, mode: 'AUTO', headMult: 1.3, stomachMult: 0.95, legMult: 0.85,
    rpm: 720, damage: 31, damageFar: 20, range0: 13, range1: 32, maxRange: 150, mags: { std: 30, ext: 50, drum: 50 }, reserve: 180, reload: 2.1, reloadEmpty: 2.6,
    adsTime: 0.22, adsFov: 0.84, hipSpread: 2.2, adsSpread: 0.24, bloom: 0.2, bloomMax: 1.5, recoilV: 0.55, recoilH: 0.4, recoilAds: 0.76, kick: 0.9, sprintToFire: 0.17, mobility: 1.0, swapTime: 0.48,
    model: { finish: { body: 'dark', furn: 'wood' }, rec: { len: 0.28, h: 0.07, w: 0.05, front: -0.18 }, hg: { len: 0.14, h: 0.06, w: 0.06, style: 'wood' },
      barrel: { len: 0.1, r: 0.0115 }, mag: { type: 'stanag', z: -0.1, len: 0.16, w: 0.03, d: 0.06, curve: 0.0 }, grip: { z: 0.07 }, stock: 'wood', iron: { rise: 0.034 } } },
  mp40: { ...base, id: 'mp40', cat: 'smg', name: 'MP40', type: 'Submachine Gun', sound: 'smg', auto: true, mode: 'AUTO', headMult: 1.3, stomachMult: 0.95, legMult: 0.85,
    rpm: 520, damage: 28, damageFar: 17, range0: 12, range1: 30, maxRange: 140, mags: { std: 32, ext: 48 }, reserve: 192, reload: 2.0, reloadEmpty: 2.5,
    adsTime: 0.2, adsFov: 0.84, hipSpread: 2.2, adsSpread: 0.22, bloom: 0.18, bloomMax: 1.4, recoilV: 0.45, recoilH: 0.4, recoilAds: 0.78, kick: 0.75, sprintToFire: 0.15, mobility: 1.05, swapTime: 0.44,
    model: { finish: { body: 'dark', furn: 'polymer' }, rec: { len: 0.3, h: 0.064, w: 0.05, front: -0.2 }, hg: { len: 0.0, style: 'none' },
      barrel: { len: 0.1, r: 0.0095 }, mag: { type: 'stanag', z: -0.12, len: 0.16, w: 0.024, d: 0.044, curve: 0.0 }, grip: { z: 0.05 }, stock: 'skeleton', iron: { rise: 0.036 } } },
  skorpion: { ...base, id: 'skorpion', cat: 'smg', name: 'Skorpion', type: 'Machine Pistol', sound: 'smg', auto: true, mode: 'AUTO', headMult: 1.3, stomachMult: 0.95, legMult: 0.9,
    rpm: 850, damage: 21, damageFar: 11, range0: 8, range1: 20, maxRange: 110, mags: { std: 20, ext: 30 }, reserve: 160, reload: 1.6, reloadEmpty: 1.95,
    adsTime: 0.15, adsFov: 0.86, hipSpread: 2.1, adsSpread: 0.3, bloom: 0.2, bloomMax: 1.6, recoilV: 0.46, recoilH: 0.5, recoilAds: 0.82, kick: 0.7, sprintToFire: 0.1, mobility: 1.1, swapTime: 0.34,
    model: { finish: { body: 'dark', furn: 'polymer' }, rec: { len: 0.2, h: 0.064, w: 0.044, front: -0.12 }, hg: { len: 0, style: 'none' },
      barrel: { len: 0.05, r: 0.009 }, mag: { type: 'grip', len: 0.12 }, grip: { z: 0.0 }, stock: 'skeleton', iron: { rise: 0.028 } } },
  // ---------------------------------------------------------------- LMGs
  m249: { ...base, id: 'm249', cat: 'lmg', name: 'M249', type: 'Light Machine Gun', sound: 'lmg', auto: true, mode: 'AUTO',
    rpm: 750, damage: 30, damageFar: 24, range0: 30, range1: 65, maxRange: 230, mags: { std: 100, ext: 150 }, reserve: 200, reload: 5.2, reloadEmpty: 5.8,
    adsTime: 0.42, adsFov: 0.76, hipSpread: 4.2, adsSpread: 0.14, bloom: 0.25, bloomMax: 2.8, recoilV: 0.62, recoilH: 0.4, recoilAds: 0.7, kick: 1.0, sprintToFire: 0.38, mobility: 0.86, swapTime: 0.7,
    model: { finish: { body: 'dark', furn: 'polymer' }, rec: { len: 0.34, h: 0.085, w: 0.064, front: -0.18 }, rail: true, hg: { len: 0.2, h: 0.06, w: 0.066, style: 'quad' },
      barrel: { len: 0.3, r: 0.013 }, mag: { type: 'belt', z: -0.05 }, grip: { z: 0.09 }, stock: 'fixed', iron: { rise: 0.04 }, bipod: true } },
  pkm: { ...base, id: 'pkm', cat: 'lmg', name: 'PKM', type: 'Light Machine Gun', sound: 'lmg', auto: true, mode: 'AUTO',
    rpm: 650, damage: 37, damageFar: 29, range0: 34, range1: 70, maxRange: 240, mags: { std: 100, ext: 150 }, reserve: 200, reload: 5.6, reloadEmpty: 6.2,
    adsTime: 0.46, adsFov: 0.76, hipSpread: 4.5, adsSpread: 0.13, bloom: 0.3, bloomMax: 3.0, recoilV: 0.85, recoilH: 0.5, recoilAds: 0.68, kick: 1.2, sprintToFire: 0.4, mobility: 0.84, swapTime: 0.75,
    model: { finish: { body: 'dark', furn: 'wood' }, rec: { len: 0.34, h: 0.08, w: 0.06, front: -0.17 }, hg: { len: 0.12, h: 0.05, w: 0.05, style: 'slim' }, gas: true,
      barrel: { len: 0.4, r: 0.013 }, mag: { type: 'belt', z: -0.05 }, grip: { z: 0.09 }, stock: 'wood', iron: { rise: 0.036 }, bipod: true } },
  rpk: { ...base, id: 'rpk', cat: 'lmg', name: 'RPK', type: 'Light Machine Gun', sound: 'lmg', auto: true, mode: 'AUTO',
    rpm: 650, damage: 34, damageFar: 27, range0: 32, range1: 68, maxRange: 235, mags: { std: 45, ext: 75 }, reserve: 180, reload: 3.6, reloadEmpty: 4.1,
    adsTime: 0.36, adsFov: 0.76, hipSpread: 3.8, adsSpread: 0.12, bloom: 0.28, bloomMax: 2.6, recoilV: 0.82, recoilH: 0.45, recoilAds: 0.7, kick: 1.1, sprintToFire: 0.3, mobility: 0.9, swapTime: 0.62,
    model: { finish: { body: 'dark', furn: 'wood' }, rec: { len: 0.28, h: 0.066, w: 0.05, front: -0.13 }, hg: { len: 0.2, h: 0.062, w: 0.058, style: 'wood' }, gas: true,
      barrel: { len: 0.32, r: 0.0125 }, mag: { type: 'stanag', z: -0.05, len: 0.22, w: 0.03, d: 0.07, curve: 0.3 }, grip: { z: 0.085 }, stock: 'wood', iron: { rise: 0.034, rearZ: -0.12 }, bipod: true } },
  mg42: { ...base, id: 'mg42', cat: 'lmg', name: 'MG42', type: 'General Purpose MG', sound: 'lmg', auto: true, mode: 'AUTO',
    rpm: 1150, damage: 25, damageFar: 17, range0: 26, range1: 58, maxRange: 220, mags: { std: 75, ext: 120 }, reserve: 225, reload: 5.4, reloadEmpty: 6.0,
    adsTime: 0.45, adsFov: 0.76, hipSpread: 4.8, adsSpread: 0.18, bloom: 0.3, bloomMax: 3.2, recoilV: 0.7, recoilH: 0.6, recoilAds: 0.68, kick: 1.0, sprintToFire: 0.4, mobility: 0.85, swapTime: 0.75,
    model: { finish: { body: 'dark', furn: 'wood' }, rec: { len: 0.34, h: 0.082, w: 0.06, front: -0.17 }, feed: true, hg: { len: 0.2, h: 0.07, w: 0.07, style: 'round' },
      barrel: { len: 0.3, r: 0.0125 }, mag: { type: 'belt', z: -0.05 }, grip: { z: 0.09 }, stock: 'fixed', iron: { rise: 0.04 }, bipod: true } },
  m60: { ...base, id: 'm60', cat: 'lmg', name: 'M60', type: 'General Purpose MG', sound: 'lmg', auto: true, mode: 'AUTO',
    rpm: 560, damage: 41, damageFar: 33, range0: 36, range1: 74, maxRange: 250, mags: { std: 100, ext: 150 }, reserve: 200, reload: 6.0, reloadEmpty: 6.6,
    adsTime: 0.5, adsFov: 0.76, hipSpread: 4.6, adsSpread: 0.13, bloom: 0.3, bloomMax: 3.0, recoilV: 0.95, recoilH: 0.5, recoilAds: 0.66, kick: 1.3, sprintToFire: 0.42, mobility: 0.82, swapTime: 0.8,
    model: { finish: { body: 'dark', furn: 'polymer' }, rec: { len: 0.35, h: 0.084, w: 0.062, front: -0.18 }, feed: true, hg: { len: 0.14, h: 0.056, w: 0.056, style: 'slim' }, gas: true,
      barrel: { len: 0.36, r: 0.0135 }, mag: { type: 'belt', z: -0.05 }, grip: { z: 0.09 }, stock: 'fixed', iron: { rise: 0.04 }, bipod: true } },
  negev: { ...base, id: 'negev', cat: 'lmg', name: 'Negev', type: 'Light Machine Gun', sound: 'lmg', auto: true, mode: 'AUTO',
    rpm: 850, damage: 28, damageFar: 21, range0: 28, range1: 62, maxRange: 230, mags: { std: 150, ext: 200 }, reserve: 300, reload: 5.8, reloadEmpty: 6.4,
    adsTime: 0.44, adsFov: 0.76, hipSpread: 4.4, adsSpread: 0.15, bloom: 0.28, bloomMax: 3.0, recoilV: 0.66, recoilH: 0.5, recoilAds: 0.7, kick: 1.0, sprintToFire: 0.4, mobility: 0.85, swapTime: 0.75,
    model: { finish: { body: 'polymer', furn: 'polymer' }, rec: { len: 0.34, h: 0.086, w: 0.064, front: -0.18 }, feed: true, rail: true, hg: { len: 0.18, h: 0.06, w: 0.064, style: 'quad' },
      barrel: { len: 0.28, r: 0.013 }, mag: { type: 'belt', z: -0.05 }, grip: { z: 0.09 }, stock: 'fixed', iron: { rise: 0.04 }, bipod: true } },
  // ---------------------------------------------------------------- shotguns
  m870: { ...base, id: 'm870', cat: 'shotgun', name: 'M870', type: 'Pump Shotgun', sound: 'shotgun', pump: true, mode: 'PUMP', headMult: 1.2, legMult: 0.9,
    pellets: 8, pelletSpread: 4.4, rpm: 70, damage: 16, damageFar: 6, range0: 7, range1: 18, maxRange: 70, mags: { std: 6, ext: 8 }, reserve: 36,
    reloadType: 'single', reloadStart: 0.35, reloadPer: 0.48, reloadEnd: 0.35, reload: 2.5, reloadEmpty: 3.0, boltTime: 0.68,
    adsTime: 0.25, adsFov: 0.86, hipSpread: 0.8, adsSpread: 0.3, bloom: 0, bloomMax: 0, recoilV: 3.2, recoilH: 1.0, recoilAds: 0.85, kick: 2.2, sprintToFire: 0.2, mobility: 1.0, swapTime: 0.5, tracerEvery: 1,
    model: { finish: { body: 'dark', furn: 'wood' }, rec: { len: 0.24, h: 0.07, w: 0.05, front: -0.14 }, hg: { len: 0.16, h: 0.05, w: 0.05, style: 'pump' }, tube: true,
      barrel: { len: 0.46, r: 0.013 }, mag: { type: 'shell' }, grip: { z: 0.08 }, stock: 'wood', iron: { rise: 0.018 } } },
  aa12: { ...base, id: 'aa12', cat: 'shotgun', name: 'AA-12', type: 'Auto Shotgun', sound: 'shotgun', auto: true, mode: 'AUTO', headMult: 1.15, legMult: 0.9,
    pellets: 7, pelletSpread: 5.2, rpm: 300, damage: 12, damageFar: 4, range0: 6, range1: 15, maxRange: 60, mags: { std: 8, ext: 12, drum: 20 }, reserve: 40, reload: 2.8, reloadEmpty: 3.3,
    adsTime: 0.3, adsFov: 0.86, hipSpread: 1.0, adsSpread: 0.4, bloom: 0, bloomMax: 0, recoilV: 1.7, recoilH: 0.8, recoilAds: 0.85, kick: 1.5, sprintToFire: 0.25, mobility: 0.95, swapTime: 0.55, tracerEvery: 1,
    model: { finish: { body: 'polymer', furn: 'polymer' }, rec: { len: 0.36, h: 0.092, w: 0.06, front: -0.2 }, rail: true, hg: { len: 0.14, h: 0.07, w: 0.062, style: 'slim' },
      barrel: { len: 0.2, r: 0.016 }, mag: { type: 'stanag', z: -0.05, len: 0.1, w: 0.05, d: 0.09, curve: 0 }, grip: { z: 0.09 }, stock: 'fixed', iron: { rise: 0.04 } } },
  spas12: { ...base, id: 'spas12', cat: 'shotgun', name: 'SPAS-12', type: 'Semi-Auto Shotgun', sound: 'shotgun', mode: 'SEMI', headMult: 1.2, legMult: 0.9,
    pellets: 8, pelletSpread: 4.2, rpm: 190, damage: 15, damageFar: 5, range0: 8, range1: 20, maxRange: 75, mags: { std: 8, ext: 10 }, reserve: 40,
    reloadType: 'single', reloadStart: 0.35, reloadPer: 0.42, reloadEnd: 0.3, reload: 2.5, reloadEmpty: 3.0,
    adsTime: 0.26, adsFov: 0.86, hipSpread: 0.9, adsSpread: 0.3, bloom: 0, bloomMax: 0, recoilV: 2.6, recoilH: 0.9, recoilAds: 0.85, kick: 1.9, sprintToFire: 0.2, mobility: 0.98, swapTime: 0.5, tracerEvery: 1,
    model: { finish: { body: 'dark', furn: 'polymer' }, rec: { len: 0.26, h: 0.074, w: 0.05, front: -0.14 }, hg: { len: 0.2, h: 0.054, w: 0.054, style: 'slim' }, tube: true,
      barrel: { len: 0.4, r: 0.0135 }, mag: { type: 'shell' }, grip: { z: 0.08 }, stock: 'fixed', iron: { rise: 0.02 } } },
  saiga12: { ...base, id: 'saiga12', cat: 'shotgun', name: 'Saiga-12', type: 'Auto Shotgun', sound: 'shotgun', auto: true, mode: 'AUTO', headMult: 1.15, legMult: 0.9,
    pellets: 8, pelletSpread: 4.6, rpm: 270, damage: 13, damageFar: 4, range0: 7, range1: 17, maxRange: 65, mags: { std: 8, ext: 12, drum: 20 }, reserve: 40, reload: 2.6, reloadEmpty: 3.1,
    adsTime: 0.28, adsFov: 0.86, hipSpread: 1.0, adsSpread: 0.36, bloom: 0, bloomMax: 0, recoilV: 1.8, recoilH: 0.8, recoilAds: 0.85, kick: 1.5, sprintToFire: 0.24, mobility: 0.97, swapTime: 0.52, tracerEvery: 1,
    model: { finish: { body: 'dark', furn: 'wood' }, rec: { len: 0.3, h: 0.074, w: 0.054, front: -0.15 }, hg: { len: 0.16, h: 0.06, w: 0.058, style: 'wood' }, gas: true,
      barrel: { len: 0.28, r: 0.0145 }, mag: { type: 'stanag', z: -0.06, len: 0.12, w: 0.046, d: 0.09, curve: 0.04 }, grip: { z: 0.085 }, stock: 'wood', iron: { rise: 0.03 } } },
  m1014: { ...base, id: 'm1014', cat: 'shotgun', name: 'M1014', type: 'Semi-Auto Shotgun', sound: 'shotgun', mode: 'SEMI', headMult: 1.2, legMult: 0.9,
    pellets: 8, pelletSpread: 4.0, rpm: 210, damage: 14, damageFar: 5, range0: 8, range1: 20, maxRange: 75, mags: { std: 7, ext: 9 }, reserve: 42,
    reloadType: 'single', reloadStart: 0.33, reloadPer: 0.4, reloadEnd: 0.28, reload: 2.4, reloadEmpty: 2.9,
    adsTime: 0.25, adsFov: 0.86, hipSpread: 0.9, adsSpread: 0.28, bloom: 0, bloomMax: 0, recoilV: 2.4, recoilH: 0.8, recoilAds: 0.85, kick: 1.8, sprintToFire: 0.2, mobility: 0.99, swapTime: 0.5, tracerEvery: 1,
    model: { finish: { body: 'dark', furn: 'polymer' }, rec: { len: 0.25, h: 0.07, w: 0.05, front: -0.14 }, hg: { len: 0.2, h: 0.05, w: 0.052, style: 'slim' }, tube: true,
      barrel: { len: 0.4, r: 0.0125 }, mag: { type: 'shell' }, grip: { z: 0.08 }, stock: 'fixed', iron: { rise: 0.02 } } },
  sawedoff: { ...base, id: 'sawedoff', cat: 'shotgun', name: 'Sawed-Off', type: 'Double Barrel', sound: 'shotgun', mode: 'SEMI', headMult: 1.2, legMult: 0.9,
    pellets: 10, pelletSpread: 6.5, rpm: 160, damage: 17, damageFar: 4, range0: 5, range1: 13, maxRange: 50, mags: { std: 2 }, reserve: 30,
    reloadType: 'single', reloadStart: 0.3, reloadPer: 0.45, reloadEnd: 0.25, reload: 1.6, reloadEmpty: 1.9,
    adsTime: 0.2, adsFov: 0.88, hipSpread: 1.2, adsSpread: 0.5, bloom: 0, bloomMax: 0, recoilV: 3.6, recoilH: 1.2, recoilAds: 0.85, kick: 2.6, sprintToFire: 0.15, mobility: 1.04, swapTime: 0.42, tracerEvery: 1,
    model: { finish: { body: 'dark', furn: 'wood' }, rec: { len: 0.14, h: 0.06, w: 0.05, front: -0.06 }, twin: true, hg: { len: 0.08, h: 0.04, w: 0.05, style: 'wood' },
      barrel: { len: 0.22, r: 0.0125 }, mag: { type: 'shell' }, grip: { z: 0.05, style: 'wrist' }, stock: 'wood', iron: { rise: 0.02 } } },
  // ---------------------------------------------------------------- marksman
  sks: { ...base, id: 'sks', cat: 'marksman', name: 'SKS', type: 'Marksman Rifle', sound: 'marksman', mode: 'SEMI', headMult: 1.6,
    rpm: 380, damage: 52, damageFar: 44, range0: 40, range1: 90, maxRange: 300, mags: { std: 10, ext: 20 }, reserve: 80, reload: 2.3, reloadEmpty: 2.7,
    adsTime: 0.3, adsFov: 0.7, hipSpread: 4.5, adsSpread: 0.03, bloom: 0.6, bloomMax: 2.5, recoilV: 1.9, recoilH: 0.5, recoilAds: 0.72, kick: 1.6, sprintToFire: 0.27, mobility: 0.97, swapTime: 0.55, tracerEvery: 1,
    model: { finish: { body: 'metal', furn: 'wood' }, rec: { len: 0.24, h: 0.06, w: 0.045, front: -0.12 }, hg: { len: 0.3, h: 0.055, w: 0.05, style: 'wood' }, gas: true,
      barrel: { len: 0.22, r: 0.011 }, mag: { type: 'stanag', z: -0.04, len: 0.055, w: 0.03, d: 0.07, curve: 0 }, grip: { z: 0.08, style: 'wrist' }, stock: 'wood', iron: { rise: 0.03 } } },
  kar98: { ...base, id: 'kar98', cat: 'marksman', name: 'Kar98k', type: 'Bolt-Action Rifle', sound: 'sniper', bolt: true, mode: 'BOLT', headMult: 2.2, stomachMult: 0.9, legMult: 0.75,
    rpm: 55, damage: 96, damageFar: 80, range0: 60, range1: 150, maxRange: 400, mags: { std: 5 }, reserve: 30, reload: 3.0, reloadEmpty: 3.4, boltTime: 0.95,
    adsTime: 0.32, adsFov: 0.64, hipSpread: 6.5, adsSpread: 0, bloom: 0, bloomMax: 0, recoilV: 3.5, recoilH: 0.7, recoilAds: 0.8, kick: 2.2, sprintToFire: 0.3, mobility: 0.95, swapTime: 0.55, tracerEvery: 1,
    model: { finish: { body: 'metal', furn: 'wood' }, rec: { len: 0.24, h: 0.046, w: 0.04, front: -0.11 }, hg: { len: 0.4, h: 0.05, w: 0.048, style: 'wood' },
      barrel: { len: 0.2, r: 0.011 }, mag: { type: 'clip' }, grip: { z: 0.08, style: 'wrist' }, stock: 'wood', iron: { rise: 0.026 }, boltHandle: true } },
  m14: { ...base, id: 'm14', cat: 'marksman', name: 'M14', type: 'Battle Rifle', sound: 'marksman', mode: 'SEMI', headMult: 1.6,
    rpm: 340, damage: 58, damageFar: 48, range0: 44, range1: 95, maxRange: 320, mags: { std: 10, ext: 20 }, reserve: 80, reload: 2.4, reloadEmpty: 2.8,
    adsTime: 0.31, adsFov: 0.7, hipSpread: 4.8, adsSpread: 0.03, bloom: 0.7, bloomMax: 2.6, recoilV: 2.1, recoilH: 0.55, recoilAds: 0.72, kick: 1.8, sprintToFire: 0.28, mobility: 0.95, swapTime: 0.58, tracerEvery: 1,
    model: { finish: { body: 'metal', furn: 'wood' }, rec: { len: 0.26, h: 0.06, w: 0.046, front: -0.13 }, hg: { len: 0.32, h: 0.056, w: 0.05, style: 'wood' }, gas: true,
      barrel: { len: 0.2, r: 0.0115 }, mag: { type: 'stanag', z: -0.04, len: 0.07, w: 0.03, d: 0.07, curve: 0 }, grip: { z: 0.08, style: 'wrist' }, stock: 'wood', iron: { rise: 0.03 } } },
  ebr: { ...base, id: 'ebr', cat: 'marksman', name: 'EBR', type: 'Battle Rifle', sound: 'marksman', mode: 'SEMI', headMult: 1.6,
    rpm: 400, damage: 54, damageFar: 46, range0: 42, range1: 92, maxRange: 320, mags: { std: 20, ext: 30 }, reserve: 100, reload: 2.4, reloadEmpty: 2.8,
    adsTime: 0.3, adsFov: 0.68, hipSpread: 4.6, adsSpread: 0.03, bloom: 0.6, bloomMax: 2.5, recoilV: 1.9, recoilH: 0.5, recoilAds: 0.72, kick: 1.6, sprintToFire: 0.27, mobility: 0.96, swapTime: 0.56, tracerEvery: 1,
    model: { finish: { body: 'dark', furn: 'polymer' }, rec: { len: 0.28, h: 0.07, w: 0.05, front: -0.15 }, rail: true, hg: { len: 0.3, h: 0.062, w: 0.058, style: 'slim' },
      barrel: { len: 0.26, r: 0.0115 }, mag: { type: 'stanag', z: -0.05, len: 0.1, w: 0.03, d: 0.075, curve: 0.04, mat: 'poly' }, grip: { z: 0.08 }, stock: 'adj', iron: { rise: 0.042 } } },
  // ---------------------------------------------------------------- snipers
  ax50: { ...base, id: 'ax50', cat: 'sniper', name: 'AX-50', type: 'Sniper Rifle', sound: 'sniper', bolt: true, mode: 'BOLT', headMult: 2.0, stomachMult: 0.85, legMult: 0.7,
    rpm: 60, damage: 120, damageFar: 110, range0: 90, range1: 180, maxRange: 400, mags: { std: 5, ext: 8 }, reserve: 25, reload: 3.2, reloadEmpty: 3.8, boltTime: 1.05,
    adsTime: 0.42, adsFov: 0.6, hipSpread: 7.5, adsSpread: 0, bloom: 0, bloomMax: 0, recoilV: 4.2, recoilH: 0.9, recoilAds: 0.8, kick: 2.6, sprintToFire: 0.36, mobility: 0.88, swapTime: 0.62, tracerEvery: 1,
    defaultOptic: 'sniper', noIrons: true,
    model: { finish: { body: 'metal', furn: 'tan' }, rec: { len: 0.32, h: 0.07, w: 0.055, front: -0.18 }, rail: true, hg: { len: 0.34, h: 0.066, w: 0.062, style: 'slim' },
      barrel: { len: 0.3, r: 0.014 }, mag: { type: 'stanag', z: -0.04, len: 0.085, w: 0.05, d: 0.1, curve: 0 }, grip: { z: 0.09 }, stock: 'sniper', boltHandle: true } },
  svd: { ...base, id: 'svd', cat: 'sniper', name: 'Dragunov', type: 'Semi-Auto Sniper', sound: 'sniper', mode: 'SEMI', headMult: 2.0, stomachMult: 0.9, legMult: 0.75,
    rpm: 200, damage: 78, damageFar: 68, range0: 70, range1: 160, maxRange: 400, mags: { std: 10, ext: 15 }, reserve: 50, reload: 2.8, reloadEmpty: 3.3,
    adsTime: 0.38, adsFov: 0.66, hipSpread: 6.5, adsSpread: 0.03, bloom: 0.8, bloomMax: 3, recoilV: 2.6, recoilH: 0.6, recoilAds: 0.8, kick: 2.0, sprintToFire: 0.32, mobility: 0.92, swapTime: 0.6, tracerEvery: 1,
    defaultOptic: 'sniper',
    model: { finish: { body: 'dark', furn: 'wood' }, rec: { len: 0.28, h: 0.06, w: 0.046, front: -0.14 }, hg: { len: 0.26, h: 0.056, w: 0.05, style: 'wood' }, gas: true,
      barrel: { len: 0.36, r: 0.011 }, mag: { type: 'stanag', z: -0.05, len: 0.1, w: 0.03, d: 0.075, curve: 0.12 }, grip: { z: 0.085 }, stock: 'thumbhole', iron: { rise: 0.03 } } },
  m82: { ...base, id: 'm82', cat: 'sniper', name: 'M82', type: 'Anti-Materiel Rifle', sound: 'sniper', mode: 'SEMI', headMult: 2.0, stomachMult: 0.9, legMult: 0.8,
    rpm: 110, damage: 108, damageFar: 100, range0: 90, range1: 180, maxRange: 420, mags: { std: 10, ext: 12 }, reserve: 30, reload: 4.0, reloadEmpty: 4.6,
    adsTime: 0.52, adsFov: 0.6, hipSpread: 8.5, adsSpread: 0.02, bloom: 1.2, bloomMax: 3.5, recoilV: 4.6, recoilH: 1.0, recoilAds: 0.8, kick: 3.0, sprintToFire: 0.42, mobility: 0.8, swapTime: 0.78, tracerEvery: 1,
    defaultOptic: 'sniper', noIrons: true,
    model: { finish: { body: 'dark', furn: 'tan' }, rec: { len: 0.4, h: 0.086, w: 0.058, front: -0.22 }, rail: true, hg: { len: 0.1, h: 0.07, w: 0.062, style: 'slim' }, brake: true, bipod: true,
      barrel: { len: 0.4, r: 0.0175 }, mag: { type: 'stanag', z: -0.08, len: 0.09, w: 0.05, d: 0.12, curve: 0 }, grip: { z: 0.1 }, stock: 'sniper' } },
  l96: { ...base, id: 'l96', cat: 'sniper', name: 'L96', type: 'Bolt-Action Sniper', sound: 'sniper', bolt: true, mode: 'BOLT', headMult: 2.2, stomachMult: 0.9, legMult: 0.75,
    rpm: 50, damage: 128, damageFar: 120, range0: 100, range1: 200, maxRange: 420, mags: { std: 5, ext: 8 }, reserve: 30, reload: 3.4, reloadEmpty: 3.8, boltTime: 0.98,
    adsTime: 0.4, adsFov: 0.6, hipSpread: 8, adsSpread: 0, bloom: 0, bloomMax: 0, recoilV: 3.6, recoilH: 0.7, recoilAds: 0.8, kick: 2.2, sprintToFire: 0.34, mobility: 0.92, swapTime: 0.6, tracerEvery: 1,
    defaultOptic: 'sniper', noIrons: true,
    model: { finish: { body: 'metal', furn: 'olive' }, rec: { len: 0.27, h: 0.058, w: 0.044, front: -0.14 }, rail: true, hg: { len: 0.36, h: 0.058, w: 0.054, style: 'slim' },
      barrel: { len: 0.34, r: 0.0125 }, mag: { type: 'stanag', z: -0.04, len: 0.06, w: 0.03, d: 0.08, curve: 0 }, grip: { z: 0.09 }, stock: 'adj', boltHandle: true } },
  m24: { ...base, id: 'm24', cat: 'sniper', name: 'M24', type: 'Bolt-Action Sniper', sound: 'sniper', bolt: true, mode: 'BOLT', headMult: 2.2, stomachMult: 0.9, legMult: 0.75,
    rpm: 52, damage: 122, damageFar: 114, range0: 95, range1: 190, maxRange: 420, mags: { std: 5, ext: 7 }, reserve: 30, reload: 3.3, reloadEmpty: 3.7, boltTime: 0.95,
    adsTime: 0.38, adsFov: 0.6, hipSpread: 8, adsSpread: 0, bloom: 0, bloomMax: 0, recoilV: 3.5, recoilH: 0.7, recoilAds: 0.8, kick: 2.1, sprintToFire: 0.33, mobility: 0.93, swapTime: 0.58, tracerEvery: 1,
    defaultOptic: 'sniper', noIrons: true,
    model: { finish: { body: 'metal', furn: 'wood' }, rec: { len: 0.26, h: 0.056, w: 0.042, front: -0.13 }, hg: { len: 0.34, h: 0.054, w: 0.05, style: 'wood' },
      barrel: { len: 0.3, r: 0.0122 }, mag: { type: 'stanag', z: -0.04, len: 0.05, w: 0.028, d: 0.07, curve: 0 }, grip: { z: 0.09, style: 'wrist' }, stock: 'wood', boltHandle: true } },
  // ---------------------------------------------------------------- pistols
  m1911: { ...base, id: 'm1911', cat: 'pistol', name: '1911', type: 'Pistol', sound: 'pistol', mode: 'SEMI', headMult: 1.5, stomachMult: 0.95, legMult: 0.85,
    rpm: 450, damage: 34, damageFar: 24, range0: 10, range1: 26, maxRange: 120, mags: { std: 8, ext: 12 }, reserve: 64, reload: 1.5, reloadEmpty: 1.8,
    adsTime: 0.15, adsFov: 0.86, hipSpread: 2.0, adsSpread: 0.25, bloom: 0.6, bloomMax: 2.0, recoilV: 1.5, recoilH: 0.5, recoilAds: 0.8, kick: 1.3, sprintToFire: 0.12, mobility: 1.05, swapTime: 0.35, tracerEvery: 1,
    model: { kind: 'pistol', finish: { body: 'metal', furn: 'wood' }, slide: { len: 0.2, h: 0.033, w: 0.03 }, grip: { len: 0.1, angle: 0.22 }, hammer: true } },
  deagle: { ...base, id: 'deagle', cat: 'pistol', name: 'Desert Eagle', type: 'Hand Cannon', sound: 'magnum', mode: 'SEMI', headMult: 1.6, legMult: 0.85,
    rpm: 220, damage: 62, damageFar: 45, range0: 14, range1: 35, maxRange: 140, mags: { std: 7, ext: 10 }, reserve: 42, reload: 1.7, reloadEmpty: 2.1,
    adsTime: 0.18, adsFov: 0.84, hipSpread: 2.6, adsSpread: 0.2, bloom: 1.2, bloomMax: 3, recoilV: 3.5, recoilH: 1.0, recoilAds: 0.85, kick: 2.2, sprintToFire: 0.14, mobility: 1.02, swapTime: 0.38, tracerEvery: 1,
    model: { kind: 'pistol', finish: { body: 'chrome', furn: 'polymer' }, slide: { len: 0.25, h: 0.042, w: 0.036 }, grip: { len: 0.11, angle: 0.2 }, hammer: true } },
  python: { ...base, id: 'python', cat: 'pistol', name: '.357 Revolver', type: 'Revolver', sound: 'magnum', mode: 'SEMI', headMult: 1.6, legMult: 0.85,
    rpm: 180, damage: 58, damageFar: 42, range0: 16, range1: 36, maxRange: 140, mags: { std: 6 }, reserve: 36, reload: 2.4, reloadEmpty: 2.4,
    adsTime: 0.18, adsFov: 0.84, hipSpread: 2.2, adsSpread: 0.18, bloom: 1.0, bloomMax: 2.8, recoilV: 3.0, recoilH: 0.8, recoilAds: 0.85, kick: 2.0, sprintToFire: 0.13, mobility: 1.03, swapTime: 0.4, tracerEvery: 1,
    model: { kind: 'revolver', finish: { body: 'metal', furn: 'wood' } } },
  g18: { ...base, id: 'g18', cat: 'pistol', name: 'G18', type: 'Machine Pistol', sound: 'pistol', auto: true, mode: 'AUTO', headMult: 1.35, legMult: 0.85,
    rpm: 1100, damage: 19, damageFar: 12, range0: 8, range1: 20, maxRange: 110, mags: { std: 17, ext: 33 }, reserve: 136, reload: 1.5, reloadEmpty: 1.8,
    adsTime: 0.14, adsFov: 0.86, hipSpread: 2.4, adsSpread: 0.35, bloom: 0.25, bloomMax: 2.2, recoilV: 0.55, recoilH: 0.5, recoilAds: 0.85, kick: 0.7, sprintToFire: 0.1, mobility: 1.08, swapTime: 0.32,
    model: { kind: 'pistol', finish: { body: 'polymer', furn: 'polymer' }, slide: { len: 0.18, h: 0.032, w: 0.028 }, grip: { len: 0.1, angle: 0.2 } } },
  m9: { ...base, id: 'm9', cat: 'pistol', name: 'M9', type: 'Pistol', sound: 'pistol', mode: 'SEMI', headMult: 1.5, stomachMult: 0.95, legMult: 0.85,
    rpm: 420, damage: 30, damageFar: 21, range0: 11, range1: 28, maxRange: 120, mags: { std: 15, ext: 20 }, reserve: 90, reload: 1.55, reloadEmpty: 1.85,
    adsTime: 0.15, adsFov: 0.86, hipSpread: 2.0, adsSpread: 0.25, bloom: 0.55, bloomMax: 2.0, recoilV: 1.2, recoilH: 0.45, recoilAds: 0.8, kick: 1.1, sprintToFire: 0.12, mobility: 1.05, swapTime: 0.35, tracerEvery: 1,
    model: { kind: 'pistol', finish: { body: 'metal', furn: 'polymer' }, slide: { len: 0.215, h: 0.034, w: 0.03 }, grip: { len: 0.1, angle: 0.2 }, hammer: true } },
  usp: { ...base, id: 'usp', cat: 'pistol', name: 'USP .45', type: 'Pistol', sound: 'pistol', mode: 'SEMI', headMult: 1.5, stomachMult: 0.95, legMult: 0.85,
    rpm: 400, damage: 36, damageFar: 26, range0: 11, range1: 28, maxRange: 120, mags: { std: 12, ext: 18 }, reserve: 72, reload: 1.6, reloadEmpty: 1.9,
    adsTime: 0.16, adsFov: 0.86, hipSpread: 2.1, adsSpread: 0.25, bloom: 0.6, bloomMax: 2.0, recoilV: 1.6, recoilH: 0.5, recoilAds: 0.8, kick: 1.35, sprintToFire: 0.12, mobility: 1.04, swapTime: 0.36, tracerEvery: 1,
    model: { kind: 'pistol', finish: { body: 'dark', furn: 'polymer' }, slide: { len: 0.21, h: 0.036, w: 0.031 }, grip: { len: 0.1, angle: 0.2 } } },
  fiveseven: { ...base, id: 'fiveseven', cat: 'pistol', name: 'Five-seveN', type: 'Pistol', sound: 'pistol', mode: 'SEMI', headMult: 1.6, stomachMult: 0.95, legMult: 0.85,
    rpm: 500, damage: 27, damageFar: 22, range0: 14, range1: 36, maxRange: 140, mags: { std: 20, ext: 30 }, reserve: 120, reload: 1.5, reloadEmpty: 1.8,
    adsTime: 0.14, adsFov: 0.86, hipSpread: 1.9, adsSpread: 0.22, bloom: 0.45, bloomMax: 1.8, recoilV: 0.9, recoilH: 0.4, recoilAds: 0.8, kick: 0.9, sprintToFire: 0.11, mobility: 1.06, swapTime: 0.34, tracerEvery: 1,
    model: { kind: 'pistol', finish: { body: 'polymer', furn: 'polymer' }, slide: { len: 0.2, h: 0.033, w: 0.028 }, grip: { len: 0.105, angle: 0.18 } } },
  anaconda: { ...base, id: 'anaconda', cat: 'pistol', name: '.44 Anaconda', type: 'Revolver', sound: 'magnum', mode: 'SEMI', headMult: 1.7, legMult: 0.85,
    rpm: 150, damage: 72, damageFar: 54, range0: 16, range1: 38, maxRange: 150, mags: { std: 6 }, reserve: 30, reload: 2.5, reloadEmpty: 2.5,
    adsTime: 0.2, adsFov: 0.84, hipSpread: 2.4, adsSpread: 0.18, bloom: 1.2, bloomMax: 3.2, recoilV: 3.8, recoilH: 0.9, recoilAds: 0.85, kick: 2.4, sprintToFire: 0.15, mobility: 1.0, swapTime: 0.42, tracerEvery: 1,
    model: { kind: 'revolver', finish: { body: 'chrome', furn: 'wood' }, bl: 0.22 } },
  p226: { ...base, id: 'p226', cat: 'pistol', name: 'P226', type: 'Pistol', sound: 'pistol', mode: 'SEMI', headMult: 1.5, stomachMult: 0.95, legMult: 0.85,
    rpm: 430, damage: 31, damageFar: 22, range0: 11, range1: 28, maxRange: 120, mags: { std: 15, ext: 20 }, reserve: 90, reload: 1.55, reloadEmpty: 1.85,
    adsTime: 0.15, adsFov: 0.86, hipSpread: 2.0, adsSpread: 0.24, bloom: 0.55, bloomMax: 2.0, recoilV: 1.25, recoilH: 0.45, recoilAds: 0.8, kick: 1.1, sprintToFire: 0.12, mobility: 1.05, swapTime: 0.35, tracerEvery: 1,
    model: { kind: 'pistol', finish: { body: 'nickel', furn: 'polymer' }, slide: { len: 0.21, h: 0.035, w: 0.03 }, grip: { len: 0.1, angle: 0.2 }, hammer: true } },
  tec9: { ...base, id: 'tec9', cat: 'pistol', name: 'TEC-9', type: 'Machine Pistol', sound: 'smg', auto: true, mode: 'AUTO', headMult: 1.3, legMult: 0.9,
    rpm: 950, damage: 20, damageFar: 11, range0: 7, range1: 18, maxRange: 100, mags: { std: 32, ext: 50 }, reserve: 192, reload: 1.7, reloadEmpty: 2.05,
    adsTime: 0.14, adsFov: 0.86, hipSpread: 2.4, adsSpread: 0.38, bloom: 0.25, bloomMax: 2.2, recoilV: 0.5, recoilH: 0.55, recoilAds: 0.85, kick: 0.7, sprintToFire: 0.1, mobility: 1.08, swapTime: 0.32,
    model: { kind: 'pistol', finish: { body: 'dark', furn: 'polymer' }, slide: { len: 0.2, h: 0.04, w: 0.032 }, grip: { len: 0.1, angle: 0.1 } } },
  rhino: { ...base, id: 'rhino', cat: 'pistol', name: 'Rhino .357', type: 'Revolver', sound: 'magnum', mode: 'SEMI', headMult: 1.6, legMult: 0.85,
    rpm: 200, damage: 54, damageFar: 40, range0: 14, range1: 34, maxRange: 140, mags: { std: 6 }, reserve: 36, reload: 2.2, reloadEmpty: 2.2,
    adsTime: 0.15, adsFov: 0.84, hipSpread: 2.0, adsSpread: 0.16, bloom: 0.9, bloomMax: 2.6, recoilV: 2.6, recoilH: 0.7, recoilAds: 0.85, kick: 1.8, sprintToFire: 0.12, mobility: 1.04, swapTime: 0.38, tracerEvery: 1,
    model: { kind: 'revolver', finish: { body: 'dark', furn: 'polymer' }, bl: 0.12 } }
};

export const PRIMARY_IDS = Object.keys(GUNS).filter((id) => GUNS[id].cat !== 'pistol');
export const SECONDARY_IDS = Object.keys(GUNS).filter((id) => GUNS[id].cat === 'pistol');

// ---------------------------------------------------------------- attachments
// mods: multiplicative stat changes. set: assigned values. Every option's
// mods are applied relative to the slot default, so defaults cost nothing.
export const SLOTS = [
  ['optic', 'Optic'], ['muzzle', 'Muzzle'], ['barrel', 'Barrel'], ['under', 'Underbarrel'],
  ['mag', 'Magazine'], ['stock', 'Stock'], ['ammo', 'Ammunition']
];
export const MAX_ATTACHMENTS = 5;

export const ATTACHMENTS = {
  optic: {
    iron: { name: 'Iron Sights', desc: 'Factory sights', mods: {} },
    reddot: { name: 'Red Dot', desc: 'Clean dot reticle, 1.3x', mods: { adsTime: 1.03 }, set: { adsFov: 0.74 } },
    holo: { name: 'Holographic', desc: 'Wide window ring reticle, 1.4x', mods: { adsTime: 1.05 }, set: { adsFov: 0.7 } },
    acog: { name: '3x Combat Scope', desc: 'Magnified chevron optic', mods: { adsTime: 1.14, sprintToFire: 1.05 }, set: { adsFov: 0.42, scope: 'acog' } },
    reflex: { name: 'Reflex Sight', desc: 'Tiny open window, fastest aim of any optic', mods: { adsTime: 0.99 }, set: { adsFov: 0.78 } },
    microdot: { name: 'Micro Dot', desc: 'Compact enclosed dot, barely changes handling', mods: { adsTime: 0.98 }, set: { adsFov: 0.8 } },
    hybrid: { name: 'Hybrid Holo', desc: 'Holographic sight with a magnifier, 2x', mods: { adsTime: 1.1 }, set: { adsFov: 0.52 } },
    scope6: { name: '6x Tactical Scope', desc: 'Long-range magnified chevron optic', mods: { adsTime: 1.2, sprintToFire: 1.08 }, set: { adsFov: 0.3, scope: 'acog' } },
    sniper: { name: '8x Sniper Scope', desc: 'High zoom, hold breath to steady', mods: { adsTime: 1.28, sprintToFire: 1.1 }, set: { adsFov: 0.22, scope: 'sniper' } }
  },
  muzzle: {
    none: { name: 'Standard', desc: 'No muzzle device', mods: {} },
    suppressor: { name: 'Suppressor', desc: 'Quiet shots, hidden from the minimap', mods: { damage: 0.97, damageFar: 0.97, recoilV: 0.94, adsTime: 1.06, mobility: 0.99 }, set: { suppressed: true } },
    flash: { name: 'Flash Guard', desc: 'Hides muzzle flash, steadier side-to-side', mods: { recoilH: 0.88 }, set: { hideFlash: true } },
    comp: { name: 'Compensator', desc: 'Strong vertical control', mods: { recoilV: 0.84, recoilH: 1.08 } },
    brake: { name: 'Muzzle Brake', desc: 'Balanced recoil reduction', mods: { recoilV: 0.9, recoilH: 0.9, adsTime: 1.04 } },
    monolith: { name: 'Monolithic Suppressor', desc: 'Heavier, quieter and a bit more accurate', mods: { damage: 0.95, damageFar: 0.96, recoilV: 0.9, recoilH: 0.92, adsTime: 1.1, mobility: 0.97 }, set: { suppressed: true }, look: 'suppressor' },
    linear: { name: 'Linear Comp', desc: 'Flatter shots, lighter than a brake', mods: { recoilV: 0.88, recoilH: 0.94, adsTime: 1.02 }, look: 'comp' },
    booster: { name: 'Recoil Booster', desc: 'Faster follow-up shots, a little sharper kick', mods: { sprintToFire: 0.9, recoilV: 1.05, adsTime: 0.97 }, look: 'brake' },
    choke: { name: 'Choke', desc: 'Tighter pellet spread, more range', mods: { pelletSpread: 0.64, range0: 1.2, range1: 1.2 } }
  },
  barrel: {
    stock: { name: 'Factory Barrel', desc: 'Balanced', mods: {} },
    short: { name: 'Short Barrel', desc: 'Faster handling, less range', mods: { range0: 0.8, range1: 0.8, adsTime: 0.9, hipSpread: 0.9, mobility: 1.03, recoilV: 1.08, sprintToFire: 0.9 } },
    long: { name: 'Long Barrel', desc: 'More range and damage at distance', mods: { range0: 1.25, range1: 1.25, damageFar: 1.06, recoilV: 0.95, adsTime: 1.1, mobility: 0.97 } },
    ported: { name: 'Ported Barrel', desc: 'Less vertical kick, a touch more flash', mods: { recoilV: 0.93, adsTime: 1.02 }, look: 'stock' },
    match: { name: 'Match Barrel', desc: 'Tighter spread, longer reach, slow to raise', mods: { range0: 1.15, range1: 1.15, adsSpread: 0.8, recoilH: 0.92, adsTime: 1.08 }, look: 'long' },
    heavy: { name: 'Heavy Barrel', desc: 'Much steadier, slower to aim', mods: { recoilV: 0.86, recoilH: 0.86, range0: 1.1, range1: 1.1, adsTime: 1.15, mobility: 0.95, sprintToFire: 1.1 } }
  },
  under: {
    none: { name: 'None', desc: 'Nothing mounted', mods: {} },
    vgrip: { name: 'Vertical Grip', desc: 'Less vertical recoil', mods: { recoilV: 0.88, adsTime: 1.04 } },
    agrip: { name: 'Angled Grip', desc: 'Faster aim, light recoil control', mods: { adsTime: 0.9, recoilV: 0.95, recoilH: 0.95 } },
    laser: { name: 'Tac Laser', desc: 'Tighter hip-fire, faster aim', mods: { hipSpread: 0.74, adsTime: 0.94 }, set: { laser: true } },
    stub: { name: 'Stubby Grip', desc: 'Quick to aim, mild recoil control', mods: { adsTime: 0.94, recoilV: 0.96 }, look: 'vgrip' },
    ergo: { name: 'Ergo Grip', desc: 'Comfortable, steady horizontal aim', mods: { recoilH: 0.86, adsTime: 1.03 }, look: 'agrip' },
    flashlight: { name: 'Tac Light', desc: 'Tight hip-fire, slightly slower aim', mods: { hipSpread: 0.8, adsTime: 0.98 }, set: { laser: true }, look: 'laser' },
    bipod: { name: 'Bipod', desc: 'Huge recoil reduction while crouched', mods: { adsTime: 1.03 }, set: { bipod: true } }
  },
  mag: {
    std: { name: 'Standard Mag', desc: 'Factory capacity', mods: {} },
    ext: { name: 'Extended Mag', desc: 'More rounds, slower reload', mods: { reload: 1.12, reloadEmpty: 1.12, reloadPer: 1.0, adsTime: 1.05, mobility: 0.99 }, magKey: 'ext' },
    fast: { name: 'Fast Mag', desc: 'Much faster reloads', mods: { reload: 0.72, reloadEmpty: 0.72, reloadPer: 0.75 } },
    quad: { name: 'Quad Stack Mag', desc: 'Big capacity, fast to swap', mods: { reload: 0.92, reloadEmpty: 0.92, adsTime: 1.03 }, magKey: 'ext', look: 'ext' },
    drum: { name: 'Drum Mag', desc: 'Huge capacity, heavy', mods: { reload: 1.35, reloadEmpty: 1.35, adsTime: 1.12, mobility: 0.96, sprintToFire: 1.1 }, magKey: 'drum' }
  },
  stock: {
    std: { name: 'Factory Stock', desc: 'Balanced', mods: {} },
    light: { name: 'Skeleton Stock', desc: 'Lighter and quicker', mods: { adsTime: 0.92, mobility: 1.03, recoilV: 1.08, sprintToFire: 0.95 } },
    heavy: { name: 'Combat Stock', desc: 'Steadier aim and recoil', mods: { recoilV: 0.9, recoilH: 0.85, adsTime: 1.06, mobility: 0.98 } },
    balanced: { name: 'Balanced Stock', desc: 'Good at everything, great at nothing', mods: { recoilV: 0.95, recoilH: 0.95, adsTime: 0.97 }, look: 'std' },
    marksman: { name: 'Marksman Stock', desc: 'Very steady, slow to aim', mods: { recoilV: 0.84, recoilH: 0.8, adsTime: 1.1, mobility: 0.97 }, look: 'heavy' },
    none: { name: 'No Stock', desc: 'Run-and-gun speed, big recoil', mods: { adsTime: 0.82, mobility: 1.06, recoilV: 1.25, recoilH: 1.25, sprintToFire: 0.85 } }
  },
  ammo: {
    std: { name: 'Standard Rounds', desc: 'Factory ammunition', mods: {} },
    fmj: { name: 'FMJ Rounds', desc: 'Keeps damage at longer range', mods: { range0: 1.15, range1: 1.15, damage: 0.97 } },
    hp: { name: 'Hollow Points', desc: 'More close-range damage', mods: { damage: 1.1, damageFar: 0.9, range0: 0.85, range1: 0.85 } },
    ap: { name: 'Armor Piercing', desc: 'More damage at range, less close up', mods: { damageFar: 1.1, range0: 1.1, range1: 1.1, recoilV: 1.04 } },
    tracer: { name: 'Tracer Rounds', desc: 'Every round lights up; slightly less damage', mods: { damage: 0.98 }, set: { tracerAll: true } },
    sub: { name: 'Subsonic Rounds', desc: 'Quieter, no tracers, less range', mods: { damage: 0.95, range0: 0.9, range1: 0.9 }, set: { quiet: true, noTracer: true } }
  }
};

const ALLOW = {
  ar: { optic: ['iron', 'reddot', 'holo', 'acog', 'reflex', 'microdot', 'hybrid', 'scope6'], muzzle: ['none', 'suppressor', 'flash', 'comp', 'brake', 'monolith', 'linear', 'booster'], barrel: ['stock', 'short', 'long', 'heavy', 'ported', 'match'], under: ['none', 'vgrip', 'agrip', 'laser', 'bipod', 'stub', 'ergo', 'flashlight'], mag: ['std', 'ext', 'fast', 'drum', 'quad'], stock: ['std', 'light', 'heavy', 'none', 'balanced', 'marksman'], ammo: ['std', 'fmj', 'hp', 'sub', 'ap', 'tracer'] },
  smg: { optic: ['iron', 'reddot', 'holo', 'acog', 'reflex', 'microdot', 'hybrid'], muzzle: ['none', 'suppressor', 'flash', 'comp', 'brake', 'monolith', 'linear', 'booster'], barrel: ['stock', 'short', 'long', 'heavy', 'ported', 'match'], under: ['none', 'vgrip', 'agrip', 'laser', 'stub', 'ergo', 'flashlight'], mag: ['std', 'ext', 'fast', 'drum', 'quad'], stock: ['std', 'light', 'heavy', 'none', 'balanced', 'marksman'], ammo: ['std', 'fmj', 'hp', 'sub', 'ap', 'tracer'] },
  lmg: { optic: ['iron', 'reddot', 'holo', 'acog', 'reflex', 'hybrid', 'scope6'], muzzle: ['none', 'suppressor', 'flash', 'comp', 'brake', 'monolith', 'linear', 'booster'], barrel: ['stock', 'short', 'long', 'heavy', 'ported', 'match'], under: ['none', 'vgrip', 'agrip', 'laser', 'bipod', 'stub', 'ergo', 'flashlight'], mag: ['std', 'ext', 'fast'], stock: ['std', 'light', 'heavy', 'balanced', 'marksman'], ammo: ['std', 'fmj', 'hp', 'ap', 'tracer'] },
  shotgun: { optic: ['iron', 'reddot', 'holo', 'reflex', 'microdot'], muzzle: ['none', 'choke', 'suppressor', 'brake'], barrel: ['stock', 'short', 'long'], under: ['none', 'vgrip', 'laser', 'stub', 'ergo', 'flashlight'], mag: ['std', 'ext', 'fast', 'drum'], stock: ['std', 'light', 'heavy', 'none', 'balanced', 'marksman'], ammo: ['std', 'hp', 'ap', 'tracer'] },
  marksman: { optic: ['iron', 'reddot', 'holo', 'acog', 'sniper', 'reflex', 'hybrid', 'scope6'], muzzle: ['none', 'suppressor', 'flash', 'brake', 'monolith', 'linear', 'booster'], barrel: ['stock', 'short', 'long', 'heavy', 'ported', 'match'], under: ['none', 'vgrip', 'laser', 'bipod', 'stub', 'ergo', 'flashlight'], mag: ['std', 'ext', 'fast', 'quad'], stock: ['std', 'light', 'heavy', 'balanced', 'marksman'], ammo: ['std', 'fmj', 'hp', 'sub', 'ap', 'tracer'] },
  sniper: { optic: ['iron', 'reddot', 'acog', 'sniper', 'scope6'], muzzle: ['none', 'suppressor', 'flash', 'brake', 'monolith', 'linear', 'booster'], barrel: ['stock', 'short', 'long', 'heavy', 'ported', 'match'], under: ['none', 'laser', 'bipod'], mag: ['std', 'ext', 'fast'], stock: ['std', 'light', 'heavy', 'balanced', 'marksman'], ammo: ['std', 'fmj', 'hp', 'ap', 'tracer'] },
  pistol: { optic: ['iron', 'reddot', 'reflex', 'microdot'], muzzle: ['none', 'suppressor', 'comp', 'monolith', 'linear'], barrel: ['stock', 'long', 'ported', 'match'], under: ['none', 'laser', 'flashlight'], mag: ['std', 'ext', 'fast'], stock: [], ammo: ['std', 'fmj', 'hp', 'sub', 'ap', 'tracer'] }
};

export function slotDefault(gun, slot) {
  if (slot === 'optic') return gun.defaultOptic || 'iron';
  return Object.keys(ATTACHMENTS[slot])[0];
}

// Options available for one slot of one gun (respecting mag sizes / sights).
export function slotOptions(gun, slot) {
  let list = (ALLOW[gun.cat] || ALLOW.ar)[slot] || [];
  if (slot === 'mag') list = list.filter((id) => !ATTACHMENTS.mag[id].magKey || gun.mags[ATTACHMENTS.mag[id].magKey]);
  if (slot === 'optic' && gun.noIrons) list = list.filter((id) => id !== 'iron');
  if (slot === 'optic' && gun.defaultOptic && !list.includes(gun.defaultOptic)) list = [gun.defaultOptic, ...list];
  if (slot === 'mag' && gun.reloadType === 'single') list = list.filter((id) => id !== 'drum');
  return list;
}

export function defaultBuild(id) {
  const gun = GUNS[id];
  const att = {};
  for (const [slot] of SLOTS) att[slot] = slotDefault(gun, slot);
  return { id, att, camo: 'none' };
}

// Repairs a stored build (unknown ids, disallowed options, too many attachments).
export function sanitizeBuild(build, fallbackId) {
  const id = build && GUNS[build.id] ? build.id : fallbackId;
  const gun = GUNS[id];
  const out = defaultBuild(id);
  if (build && build.id === id && build.att) {
    let count = 0;
    for (const [slot] of SLOTS) {
      const v = build.att[slot];
      if (v && slotOptions(gun, slot).includes(v) && v !== slotDefault(gun, slot) && count < MAX_ATTACHMENTS) { out.att[slot] = v; count++; }
    }
  }
  if (build && CAMOS[build.camo]) out.camo = build.camo;
  return out;
}

export function attachmentCount(build) {
  const gun = GUNS[build.id];
  let n = 0;
  for (const [slot] of SLOTS) if (build.att[slot] && build.att[slot] !== slotDefault(gun, slot)) n++;
  return n;
}

const MUL_KEYS = ['damage', 'damageFar', 'range0', 'range1', 'adsTime', 'hipSpread', 'recoilV', 'recoilH', 'mobility', 'reload', 'reloadEmpty', 'reloadPer', 'sprintToFire', 'pelletSpread'];

// Final firing profile for a build.
export function computeStats(build) {
  const gun = GUNS[build.id];
  const d = { ...gun, build, suppressed: false, hideFlash: false, laser: false, bipod: false, quiet: false, noTracer: false, scope: null };
  delete d.model;
  d.mag = gun.mags.std;
  const opticDefault = ATTACHMENTS.optic[slotDefault(gun, 'optic')];
  if (opticDefault.set) Object.assign(d, opticDefault.set);
  // the base adsFov describes iron sights / the default optic
  d.adsFov = gun.defaultOptic ? opticDefault.set.adsFov : gun.adsFov;
  for (const [slot] of SLOTS) {
    const choice = build.att[slot] || slotDefault(gun, slot);
    const def = slotDefault(gun, slot);
    if (choice === def) continue;
    const a = ATTACHMENTS[slot][choice];
    const b = ATTACHMENTS[slot][def];
    if (!a) continue;
    for (const k of MUL_KEYS) {
      const m = (a.mods[k] ?? 1) / (b.mods[k] ?? 1);
      if (m !== 1 && d[k] !== undefined) d[k] *= m;
    }
    if (slot === 'optic') { d.scope = null; d.adsFov = gun.adsFov; }
    if (a.set) Object.assign(d, a.set);
    if (a.magKey && gun.mags[a.magKey]) d.mag = gun.mags[a.magKey];
  }
  if (d.range1 <= d.range0) d.range1 = d.range0 + 1;
  d.reserve = Math.max(gun.reserve, d.mag * 3);
  if (d.bolt || d.pump) d.mode = d.bolt ? 'BOLT' : 'PUMP';
  d.stats = statBars(d);
  return d;
}

const clamp01 = (x) => Math.max(0.02, Math.min(1, x));

export function statBars(d) {
  return {
    damage: clamp01((d.damage * d.pellets * (d.pellets > 1 ? 0.7 : 1)) / 110),
    rate: clamp01(d.rpm / 1100),
    range: clamp01(d.range1 / 170),
    accuracy: clamp01(1.05 - d.hipSpread / 7.5 - d.adsSpread * 0.6),
    control: clamp01(1.12 - d.recoilV * 0.22 - d.recoilH * 0.3),
    mobility: clamp01((d.mobility - 0.8) / 0.32),
    handling: clamp01(1 - (d.adsTime - 0.12) / 0.42)
  };
}

export const STAT_LABELS = [
  ['damage', 'Damage'], ['rate', 'Fire Rate'], ['range', 'Range'], ['accuracy', 'Accuracy'],
  ['control', 'Control'], ['mobility', 'Mobility'], ['handling', 'Handling']
];

// Close-range chest time-to-kill against 100 HP, in milliseconds.
export function ttkMs(d) {
  const per = d.damage * d.chestMult * d.pellets * (d.pellets > 1 ? 0.75 : 1);
  const shots = Math.ceil(100 / Math.max(1, per));
  const interval = (d.bolt || d.pump) ? Math.max(60 / d.rpm, d.boltTime || 0) : 60 / d.rpm;
  return Math.round((shots - 1) * interval * 1000);
}

// ---------------------------------------------------------------- camos
export const CAMOS = {
  none: { name: 'Factory', colors: null },
  desert: { name: 'Desert Digital', pattern: 'digital', colors: ['#c7ad7f', '#a48660', '#7d6646', '#d9c49c'] },
  woodland: { name: 'Woodland', pattern: 'blobs', colors: ['#4d5a36', '#2f3524', '#6b5a3a', '#1f2219'] },
  arctic: { name: 'Arctic', pattern: 'digital', colors: ['#e6ebef', '#b7c2cc', '#8c99a6', '#ffffff'] },
  urban: { name: 'Urban', pattern: 'blobs', colors: ['#7b7f84', '#4b4f54', '#a3a7ab', '#2c2f33'] },
  tiger: { name: 'Tiger Stripe', pattern: 'stripes', colors: ['#c47a2c', '#1d1a16', '#d99a45', '#1d1a16'] },
  crimson: { name: 'Crimson', pattern: 'solid', colors: ['#8e1d1d'], metal: 0.35, rough: 0.45 },
  cobalt: { name: 'Cobalt', pattern: 'solid', colors: ['#1e4c8f'], metal: 0.45, rough: 0.4 },
  carbon: { name: 'Carbon Fiber', pattern: 'weave', colors: ['#1a1b1d', '#2e3033'], metal: 0.3, rough: 0.35 },
  dragon: { name: 'Dragon Scale', pattern: 'scales', colors: ['#1f5f3a', '#0d2a1a', '#3fa86a'], metal: 0.5, rough: 0.35 },
  gold: { name: 'Gold', pattern: 'solid', colors: ['#d4a73a'], metal: 1.0, rough: 0.22 },
  flecktarn: { name: 'Flecktarn', pattern: 'dots', colors: ['#6f7a4a', '#2d3a22', '#8a6f45', '#1a1d16'], grain: 18 },
  multicam: { name: 'Multicam', pattern: 'blobs', count: 70, colors: ['#8a8362', '#5d6a43', '#a99a72', '#3f4a30', '#6e5a3c'] },
  splinter: { name: 'Splinter', pattern: 'splinter', colors: ['#7a8260', '#3f4a33', '#a79a6a', '#232b1f'] },
  bluedigital: { name: 'Blue Digital', pattern: 'digital', cell: 10, colors: ['#2a3f66', '#445f96', '#1b2740', '#7d97c8'] },
  sandstorm: { name: 'Sandstorm', pattern: 'digital', cell: 6, colors: ['#bda57a', '#9b8359', '#d8c59b', '#7a6542'] },
  midnight: { name: 'Midnight Marble', pattern: 'marble', colors: ['#0d1018', '#28324d', '#4a5a86', '#1b2238'], metal: 0.6, rough: 0.3 },
  topo: { name: 'Topographic', pattern: 'topo', colors: ['#2c4033', '#7aa07f', '#4f7b58', '#a6c8a2'], metal: 0.2, rough: 0.55 },
  hexcell: { name: 'Hex Cell', pattern: 'hex', colors: ['#16181c', '#3b4352', '#596579', '#8d9ab0'], metal: 0.65, rough: 0.3 },
  lava: { name: 'Magma', pattern: 'flames', colors: ['#150a06', '#7c1a06', '#e0560a', '#ffc23a'], metal: 0.3, rough: 0.45, glow: '#c24a08' },
  viper: { name: 'Viper', pattern: 'scales', colors: ['#6d4a12', '#241604', '#d49a2a'], metal: 0.55, rough: 0.35 },
  cyber: { name: 'Neon Grid', pattern: 'grid', colors: ['#0a0f16', '#0fbfd6', '#ff3fb0'], metal: 0.5, rough: 0.3, glow: '#0a8fa0', grain: 8 },
  galaxy: { name: 'Galaxy', pattern: 'stars', colors: ['#080a1c', '#5a2aa0', '#ffffff', '#9bb6ff', '#ffd6f2'], metal: 0.5, rough: 0.35, glow: '#2a1670', grain: 6 },
  hazard: { name: 'Hazard Chevron', pattern: 'chevron', colors: ['#1a1a1a', '#e8b816', '#1a1a1a'], metal: 0.3, rough: 0.5 },
  checkmate: { name: 'Checkmate', pattern: 'checker', colors: ['#d9d9d6', '#16171a'], metal: 0.4, rough: 0.35 },
  chrome: { name: 'Chrome', pattern: 'solid', colors: ['#d7dbe0'], metal: 1.0, rough: 0.1 },
  obsidian: { name: 'Obsidian', pattern: 'solid', colors: ['#0b0b0d'], metal: 0.9, rough: 0.12 },
  rosegold: { name: 'Rose Gold', pattern: 'solid', colors: ['#c98c7c'], metal: 1.0, rough: 0.2 },
  platinum: { name: 'Platinum', pattern: 'weave', colors: ['#cfd3d8', '#9ea6b0'], metal: 1.0, rough: 0.18 },
  plasma: { name: 'Plasma Prestige', pattern: 'marble', colors: ['#14052e', '#7b2cff', '#00e0ff', '#ff3df0'], metal: 0.7, rough: 0.22, glow: '#5a1fd0' }
};

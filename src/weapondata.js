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

// Gameplay stats plus each gun's factory finish. Shapes live in gunrecipes.js.
export const GUNS = {
  // ---------------------------------------------------------------- assault rifles
  m4: { ...base, id: 'm4', cat: 'ar', name: 'M4A1', type: 'Assault Rifle', sound: 'ar', auto: true, mode: 'AUTO',
    rpm: 800, damage: 28, damageFar: 21, range0: 28, range1: 60, mags: { std: 30, ext: 45, drum: 60 }, reserve: 150, reload: 2.1, reloadEmpty: 2.6,
    adsTime: 0.24, adsFov: 0.78, hipSpread: 3.2, adsSpread: 0.1, recoilV: 0.72, recoilH: 0.3, recoilAds: 0.72, kick: 1.0, sprintToFire: 0.22, mobility: 1.0, swapTime: 0.5,
    model: { finish: { body: 'dark', furn: 'polymer' } } },
  ak47: { ...base, id: 'ak47', cat: 'ar', name: 'AK-47', type: 'Assault Rifle', sound: 'ak', auto: true, mode: 'AUTO',
    rpm: 600, damage: 34, damageFar: 26, range0: 26, range1: 55, mags: { std: 30, ext: 40, drum: 75 }, reserve: 150, reload: 2.4, reloadEmpty: 2.9,
    adsTime: 0.26, adsFov: 0.78, hipSpread: 3.4, adsSpread: 0.12, bloom: 0.35, bloomMax: 2.4, recoilV: 0.95, recoilH: 0.42, recoilAds: 0.72, kick: 1.15, sprintToFire: 0.25, mobility: 0.97, swapTime: 0.52,
    model: { finish: { body: 'blued', furn: 'redwood' } } },
  fal: { ...base, id: 'fal', cat: 'ar', name: 'FAL', type: 'Battle Rifle', sound: 'battle', mode: 'SEMI',
    rpm: 500, damage: 49, damageFar: 40, range0: 35, range1: 75, maxRange: 260, mags: { std: 20, ext: 30 }, reserve: 100, reload: 2.3, reloadEmpty: 2.8,
    adsTime: 0.25, adsFov: 0.74, hipSpread: 3.6, adsSpread: 0.06, bloom: 0.5, bloomMax: 2.4, recoilV: 1.35, recoilH: 0.45, recoilAds: 0.7, kick: 1.5, sprintToFire: 0.26, mobility: 0.96, swapTime: 0.55, tracerEvery: 1,
    model: { finish: { body: 'parked', furn: 'polymer' } } },
  scarh: { ...base, id: 'scarh', cat: 'ar', name: 'SCAR-H', type: 'Battle Rifle', sound: 'battle', auto: true, mode: 'AUTO',
    rpm: 580, damage: 41, damageFar: 33, range0: 32, range1: 68, maxRange: 250, mags: { std: 20, ext: 30 }, reserve: 120, reload: 2.4, reloadEmpty: 2.9,
    adsTime: 0.27, adsFov: 0.76, hipSpread: 3.5, adsSpread: 0.08, bloom: 0.45, bloomMax: 2.4, recoilV: 1.25, recoilH: 0.4, recoilAds: 0.7, kick: 1.35, sprintToFire: 0.25, mobility: 0.96, swapTime: 0.54, tracerEvery: 1,
    model: { finish: { body: 'tan', furn: 'tan' } } },
  g36: { ...base, id: 'g36', cat: 'ar', name: 'G36C', type: 'Assault Rifle', sound: 'ar', auto: true, mode: 'AUTO',
    rpm: 750, damage: 26, damageFar: 19, range0: 24, range1: 52, mags: { std: 30, ext: 40, drum: 60 }, reserve: 150, reload: 1.95, reloadEmpty: 2.4,
    adsTime: 0.22, adsFov: 0.78, hipSpread: 3.0, adsSpread: 0.1, recoilV: 0.62, recoilH: 0.34, recoilAds: 0.72, kick: 0.9, sprintToFire: 0.2, mobility: 1.03, swapTime: 0.48,
    model: { finish: { body: 'polymer', furn: 'polymer' } } },
  aug: { ...base, id: 'aug', cat: 'ar', name: 'AUG', type: 'Bullpup Rifle', sound: 'ar', auto: true, mode: 'AUTO',
    rpm: 700, damage: 27, damageFar: 21, range0: 28, range1: 62, mags: { std: 30, ext: 42, drum: 60 }, reserve: 150, reload: 2.2, reloadEmpty: 2.7,
    adsTime: 0.24, adsFov: 0.74, hipSpread: 3.0, adsSpread: 0.08, recoilV: 0.66, recoilH: 0.3, recoilAds: 0.7, kick: 0.95, sprintToFire: 0.22, mobility: 1.0, swapTime: 0.5,
    model: { finish: { body: 'olive', furn: 'polymer' } } },
  famas: { ...base, id: 'famas', cat: 'ar', name: 'FAMAS', type: 'Bullpup Rifle', sound: 'ar', auto: true, mode: 'AUTO',
    rpm: 950, damage: 23, damageFar: 17, range0: 24, range1: 54, mags: { std: 25, ext: 30, drum: 50 }, reserve: 150, reload: 2.05, reloadEmpty: 2.5,
    adsTime: 0.23, adsFov: 0.78, hipSpread: 3.2, adsSpread: 0.1, recoilV: 0.6, recoilH: 0.36, recoilAds: 0.72, kick: 0.8, sprintToFire: 0.2, mobility: 1.02, swapTime: 0.48,
    model: { finish: { body: 'polymer', furn: 'polymer' } } },
  ak74: { ...base, id: 'ak74', cat: 'ar', name: 'AK-74', type: 'Assault Rifle', sound: 'ak', auto: true, mode: 'AUTO',
    rpm: 700, damage: 30, damageFar: 22, range0: 27, range1: 58, mags: { std: 30, ext: 45, drum: 60 }, reserve: 150, reload: 2.3, reloadEmpty: 2.8,
    adsTime: 0.25, adsFov: 0.78, hipSpread: 3.2, adsSpread: 0.1, recoilV: 0.74, recoilH: 0.36, recoilAds: 0.72, kick: 1.05, sprintToFire: 0.24, mobility: 0.99, swapTime: 0.5,
    model: { finish: { body: 'dark', furn: 'plum' } } },
  acr: { ...base, id: 'acr', cat: 'ar', name: 'ACR', type: 'Assault Rifle', sound: 'ar', auto: true, mode: 'AUTO',
    rpm: 720, damage: 29, damageFar: 22, range0: 28, range1: 62, mags: { std: 30, ext: 40, drum: 60 }, reserve: 150, reload: 2.1, reloadEmpty: 2.6,
    adsTime: 0.23, adsFov: 0.78, hipSpread: 3.0, adsSpread: 0.09, recoilV: 0.7, recoilH: 0.3, recoilAds: 0.72, kick: 1.0, sprintToFire: 0.21, mobility: 1.01, swapTime: 0.5,
    model: { finish: { body: 'sand', furn: 'graypoly' } } },
  // ---------------------------------------------------------------- SMGs
  mp5: { ...base, id: 'mp5', cat: 'smg', name: 'MP5', type: 'Submachine Gun', sound: 'smg', auto: true, mode: 'AUTO', headMult: 1.35, stomachMult: 0.95, legMult: 0.85,
    rpm: 900, damage: 23, damageFar: 15, range0: 13, range1: 32, maxRange: 160, mags: { std: 30, ext: 40, drum: 50 }, reserve: 180, reload: 1.9, reloadEmpty: 2.35,
    adsTime: 0.18, adsFov: 0.84, hipSpread: 1.9, adsSpread: 0.22, bloom: 0.18, bloomMax: 1.4, recoilV: 0.42, recoilH: 0.36, recoilAds: 0.75, kick: 0.7, sprintToFire: 0.15, mobility: 1.08, swapTime: 0.42,
    model: { finish: { body: 'dark', furn: 'polymer' } } },
  mp7: { ...base, id: 'mp7', cat: 'smg', name: 'MP7', type: 'Submachine Gun', sound: 'smg', auto: true, mode: 'AUTO', headMult: 1.35, stomachMult: 0.95, legMult: 0.85,
    rpm: 900, damage: 21, damageFar: 14, range0: 12, range1: 28, maxRange: 150, mags: { std: 40, ext: 60 }, reserve: 200, reload: 1.85, reloadEmpty: 2.2,
    adsTime: 0.17, adsFov: 0.84, hipSpread: 1.8, adsSpread: 0.24, bloom: 0.16, bloomMax: 1.3, recoilV: 0.38, recoilH: 0.3, recoilAds: 0.78, kick: 0.6, sprintToFire: 0.14, mobility: 1.1, swapTime: 0.4,
    model: { finish: { body: 'polymer', furn: 'graypoly' } } },
  uzi: { ...base, id: 'uzi', cat: 'smg', name: 'UZI', type: 'Submachine Gun', sound: 'smg', auto: true, mode: 'AUTO', headMult: 1.3, stomachMult: 0.95, legMult: 0.9,
    rpm: 690, damage: 30, damageFar: 19, range0: 9, range1: 24, maxRange: 130, mags: { std: 32, ext: 50 }, reserve: 192, reload: 1.8, reloadEmpty: 2.2,
    adsTime: 0.2, adsFov: 0.84, hipSpread: 2.2, adsSpread: 0.3, bloom: 0.2, bloomMax: 1.6, recoilV: 0.5, recoilH: 0.45, recoilAds: 0.8, kick: 0.8, sprintToFire: 0.13, mobility: 1.06, swapTime: 0.42,
    model: { finish: { body: 'parked', furn: 'polymer' } } },
  ump45: { ...base, id: 'ump45', cat: 'smg', name: 'UMP45', type: 'Submachine Gun', sound: 'smgHeavy', auto: true, mode: 'AUTO', headMult: 1.3, stomachMult: 0.95, legMult: 0.85,
    rpm: 700, damage: 31, damageFar: 22, range0: 14, range1: 34, maxRange: 160, mags: { std: 25, ext: 35, drum: 45 }, reserve: 175, reload: 2.0, reloadEmpty: 2.4,
    adsTime: 0.2, adsFov: 0.82, hipSpread: 2.0, adsSpread: 0.2, bloom: 0.2, bloomMax: 1.5, recoilV: 0.52, recoilH: 0.32, recoilAds: 0.75, kick: 0.8, sprintToFire: 0.16, mobility: 1.05, swapTime: 0.44,
    model: { finish: { body: 'polymer', furn: 'polymer' } } },
  vector: { ...base, id: 'vector', cat: 'smg', name: 'Vector', type: 'Submachine Gun', sound: 'smgHeavy', auto: true, mode: 'AUTO', headMult: 1.3, stomachMult: 0.95, legMult: 0.85,
    rpm: 1100, damage: 20, damageFar: 12, range0: 11, range1: 26, maxRange: 140, mags: { std: 25, ext: 33, drum: 50 }, reserve: 175, reload: 1.8, reloadEmpty: 2.15,
    adsTime: 0.18, adsFov: 0.84, hipSpread: 2.0, adsSpread: 0.24, bloom: 0.15, bloomMax: 1.3, recoilV: 0.36, recoilH: 0.3, recoilAds: 0.78, kick: 0.55, sprintToFire: 0.14, mobility: 1.08, swapTime: 0.4,
    model: { finish: { body: 'polymer', furn: 'graypoly' } } },
  mac10: { ...base, id: 'mac10', cat: 'smg', name: 'MAC-10', type: 'Machine Pistol', sound: 'smg', auto: true, mode: 'AUTO', headMult: 1.3, stomachMult: 0.95, legMult: 0.9,
    rpm: 1100, damage: 22, damageFar: 11, range0: 8, range1: 20, maxRange: 120, mags: { std: 32, ext: 50 }, reserve: 192, reload: 1.7, reloadEmpty: 2.05,
    adsTime: 0.17, adsFov: 0.85, hipSpread: 2.3, adsSpread: 0.34, bloom: 0.2, bloomMax: 1.7, recoilV: 0.5, recoilH: 0.55, recoilAds: 0.82, kick: 0.8, sprintToFire: 0.11, mobility: 1.1, swapTime: 0.36,
    model: { finish: { body: 'parked', furn: 'polymer' } } },
  mpx: { ...base, id: 'mpx', cat: 'smg', name: 'MPX', type: 'Submachine Gun', sound: 'smg', auto: true, mode: 'AUTO', headMult: 1.35, stomachMult: 0.95, legMult: 0.85,
    rpm: 850, damage: 24, damageFar: 16, range0: 14, range1: 34, maxRange: 165, mags: { std: 30, ext: 40, drum: 50 }, reserve: 180, reload: 1.9, reloadEmpty: 2.3,
    adsTime: 0.19, adsFov: 0.83, hipSpread: 1.9, adsSpread: 0.2, bloom: 0.17, bloomMax: 1.4, recoilV: 0.4, recoilH: 0.3, recoilAds: 0.76, kick: 0.65, sprintToFire: 0.15, mobility: 1.06, swapTime: 0.42,
    model: { finish: { body: 'gray', furn: 'polymer' } } },
  thompson: { ...base, id: 'thompson', cat: 'smg', name: 'Thompson', type: 'Submachine Gun', sound: 'smgHeavy', auto: true, mode: 'AUTO', headMult: 1.3, stomachMult: 0.95, legMult: 0.85,
    rpm: 720, damage: 31, damageFar: 20, range0: 13, range1: 32, maxRange: 150, mags: { std: 30, ext: 50, drum: 50 }, reserve: 180, reload: 2.1, reloadEmpty: 2.6,
    adsTime: 0.22, adsFov: 0.84, hipSpread: 2.2, adsSpread: 0.24, bloom: 0.2, bloomMax: 1.5, recoilV: 0.55, recoilH: 0.4, recoilAds: 0.76, kick: 0.9, sprintToFire: 0.17, mobility: 1.0, swapTime: 0.48,
    model: { finish: { body: 'blued', furn: 'walnut' } } },
  mp40: { ...base, id: 'mp40', cat: 'smg', name: 'MP40', type: 'Submachine Gun', sound: 'smg', auto: true, mode: 'AUTO', headMult: 1.3, stomachMult: 0.95, legMult: 0.85,
    rpm: 630, damage: 34, damageFar: 20, range0: 12, range1: 30, maxRange: 140, mags: { std: 32, ext: 48 }, reserve: 192, reload: 2.0, reloadEmpty: 2.5,
    adsTime: 0.2, adsFov: 0.84, hipSpread: 2.2, adsSpread: 0.22, bloom: 0.18, bloomMax: 1.4, recoilV: 0.45, recoilH: 0.4, recoilAds: 0.78, kick: 0.75, sprintToFire: 0.15, mobility: 1.05, swapTime: 0.44,
    model: { finish: { body: 'blued', furn: 'plum' } } },
  skorpion: { ...base, id: 'skorpion', cat: 'smg', name: 'Skorpion', type: 'Machine Pistol', sound: 'smg', auto: true, mode: 'AUTO', headMult: 1.3, stomachMult: 0.95, legMult: 0.9,
    rpm: 950, damage: 21, damageFar: 12, range0: 10, range1: 24, maxRange: 110, mags: { std: 20, ext: 30 }, reserve: 160, reload: 1.6, reloadEmpty: 1.95,
    adsTime: 0.15, adsFov: 0.86, hipSpread: 2.1, adsSpread: 0.3, bloom: 0.2, bloomMax: 1.6, recoilV: 0.46, recoilH: 0.5, recoilAds: 0.82, kick: 0.7, sprintToFire: 0.1, mobility: 1.1, swapTime: 0.34,
    model: { finish: { body: 'dark', furn: 'redwood' } } },
  // ---------------------------------------------------------------- LMGs
  m249: { ...base, id: 'm249', cat: 'lmg', name: 'M249', type: 'Light Machine Gun', sound: 'lmg', auto: true, mode: 'AUTO',
    rpm: 800, damage: 30, damageFar: 24, range0: 30, range1: 65, maxRange: 230, mags: { std: 100, ext: 150 }, reserve: 200, reload: 5.2, reloadEmpty: 5.8,
    adsTime: 0.38, adsFov: 0.76, hipSpread: 4.2, adsSpread: 0.14, bloom: 0.25, bloomMax: 2.8, recoilV: 0.62, recoilH: 0.4, recoilAds: 0.7, kick: 1.0, sprintToFire: 0.38, mobility: 0.86, swapTime: 0.7,
    model: { finish: { body: 'dark', furn: 'olive' } } },
  pkm: { ...base, id: 'pkm', cat: 'lmg', name: 'PKM', type: 'Light Machine Gun', sound: 'lmg', auto: true, mode: 'AUTO',
    rpm: 650, damage: 37, damageFar: 29, range0: 34, range1: 70, maxRange: 240, mags: { std: 100, ext: 150 }, reserve: 200, reload: 5.6, reloadEmpty: 6.2,
    adsTime: 0.42, adsFov: 0.76, hipSpread: 4.5, adsSpread: 0.13, bloom: 0.3, bloomMax: 3.0, recoilV: 0.85, recoilH: 0.5, recoilAds: 0.68, kick: 1.2, sprintToFire: 0.4, mobility: 0.84, swapTime: 0.75,
    model: { finish: { body: 'parked', furn: 'blond' } } },
  rpk: { ...base, id: 'rpk', cat: 'lmg', name: 'RPK', type: 'Light Machine Gun', sound: 'lmg', auto: true, mode: 'AUTO',
    rpm: 650, damage: 34, damageFar: 27, range0: 32, range1: 68, maxRange: 235, mags: { std: 45, ext: 75 }, reserve: 180, reload: 3.6, reloadEmpty: 4.1,
    adsTime: 0.36, adsFov: 0.76, hipSpread: 3.8, adsSpread: 0.12, bloom: 0.28, bloomMax: 2.6, recoilV: 0.88, recoilH: 0.45, recoilAds: 0.7, kick: 1.1, sprintToFire: 0.3, mobility: 0.9, swapTime: 0.62,
    model: { finish: { body: 'dark', furn: 'walnut' } } },
  mg42: { ...base, id: 'mg42', cat: 'lmg', name: 'MG42', type: 'General Purpose MG', sound: 'lmg', auto: true, mode: 'AUTO',
    rpm: 1150, damage: 25, damageFar: 17, range0: 26, range1: 58, maxRange: 220, mags: { std: 75, ext: 120 }, reserve: 225, reload: 5.4, reloadEmpty: 6.0,
    adsTime: 0.42, adsFov: 0.76, hipSpread: 4.8, adsSpread: 0.18, bloom: 0.3, bloomMax: 3.2, recoilV: 0.7, recoilH: 0.6, recoilAds: 0.68, kick: 1.0, sprintToFire: 0.4, mobility: 0.85, swapTime: 0.75,
    model: { finish: { body: 'gray', furn: 'wood' } } },
  m60: { ...base, id: 'm60', cat: 'lmg', name: 'M60', type: 'General Purpose MG', sound: 'lmg', auto: true, mode: 'AUTO',
    rpm: 620, damage: 41, damageFar: 33, range0: 36, range1: 74, maxRange: 250, mags: { std: 100, ext: 150 }, reserve: 200, reload: 6.0, reloadEmpty: 6.6,
    adsTime: 0.44, adsFov: 0.76, hipSpread: 4.6, adsSpread: 0.13, bloom: 0.3, bloomMax: 3.0, recoilV: 0.95, recoilH: 0.5, recoilAds: 0.66, kick: 1.3, sprintToFire: 0.42, mobility: 0.82, swapTime: 0.8,
    model: { finish: { body: 'parked', furn: 'polymer' } } },
  negev: { ...base, id: 'negev', cat: 'lmg', name: 'Negev', type: 'Light Machine Gun', sound: 'lmg', auto: true, mode: 'AUTO',
    rpm: 880, damage: 28, damageFar: 21, range0: 28, range1: 62, maxRange: 230, mags: { std: 150, ext: 200 }, reserve: 300, reload: 5.8, reloadEmpty: 6.4,
    adsTime: 0.4, adsFov: 0.76, hipSpread: 4.4, adsSpread: 0.15, bloom: 0.28, bloomMax: 3.0, recoilV: 0.66, recoilH: 0.5, recoilAds: 0.7, kick: 1.0, sprintToFire: 0.4, mobility: 0.85, swapTime: 0.75,
    model: { finish: { body: 'graypoly', furn: 'polymer' } } },
  // ---------------------------------------------------------------- shotguns
  m870: { ...base, id: 'm870', cat: 'shotgun', name: 'M870', type: 'Pump Shotgun', sound: 'shotgun', pump: true, mode: 'PUMP', headMult: 1.2, legMult: 0.9,
    pellets: 8, pelletSpread: 4, rpm: 70, damage: 20, damageFar: 6, range0: 7, range1: 18, maxRange: 70, mags: { std: 6, ext: 8 }, reserve: 36,
    reloadType: 'single', reloadStart: 0.35, reloadPer: 0.48, reloadEnd: 0.35, reload: 2.5, reloadEmpty: 3.0, boltTime: 0.68,
    adsTime: 0.25, adsFov: 0.86, hipSpread: 0.8, adsSpread: 0.3, bloom: 0, bloomMax: 0, recoilV: 3.2, recoilH: 1.0, recoilAds: 0.85, kick: 2.2, sprintToFire: 0.2, mobility: 1.0, swapTime: 0.5, tracerEvery: 1,
    model: { finish: { body: 'blued', furn: 'walnut' } } },
  aa12: { ...base, id: 'aa12', cat: 'shotgun', name: 'AA-12', type: 'Auto Shotgun', sound: 'shotgun', auto: true, mode: 'AUTO', headMult: 1.15, legMult: 0.9,
    pellets: 7, pelletSpread: 4.6, rpm: 300, damage: 13, damageFar: 4, range0: 6, range1: 15, maxRange: 60, mags: { std: 8, ext: 12, drum: 20 }, reserve: 40, reload: 2.8, reloadEmpty: 3.3,
    adsTime: 0.3, adsFov: 0.86, hipSpread: 1.0, adsSpread: 0.4, bloom: 0, bloomMax: 0, recoilV: 1.7, recoilH: 0.8, recoilAds: 0.85, kick: 1.5, sprintToFire: 0.25, mobility: 0.95, swapTime: 0.55, tracerEvery: 1,
    model: { finish: { body: 'polymer', furn: 'graypoly' } } },
  spas12: { ...base, id: 'spas12', cat: 'shotgun', name: 'SPAS-12', type: 'Semi-Auto Shotgun', sound: 'shotgun', mode: 'SEMI', headMult: 1.2, legMult: 0.9,
    pellets: 8, pelletSpread: 4.2, rpm: 190, damage: 16, damageFar: 5, range0: 8, range1: 20, maxRange: 75, mags: { std: 8, ext: 10 }, reserve: 40,
    reloadType: 'single', reloadStart: 0.35, reloadPer: 0.42, reloadEnd: 0.3, reload: 2.5, reloadEmpty: 3.0,
    adsTime: 0.26, adsFov: 0.86, hipSpread: 0.9, adsSpread: 0.3, bloom: 0, bloomMax: 0, recoilV: 2.6, recoilH: 0.9, recoilAds: 0.85, kick: 1.9, sprintToFire: 0.2, mobility: 0.98, swapTime: 0.5, tracerEvery: 1,
    model: { finish: { body: 'parked', furn: 'polymer' } } },
  saiga12: { ...base, id: 'saiga12', cat: 'shotgun', name: 'Saiga-12', type: 'Auto Shotgun', sound: 'shotgun', auto: true, mode: 'AUTO', headMult: 1.15, legMult: 0.9,
    pellets: 8, pelletSpread: 4.6, rpm: 270, damage: 13, damageFar: 4, range0: 7, range1: 17, maxRange: 65, mags: { std: 8, ext: 12, drum: 20 }, reserve: 40, reload: 2.6, reloadEmpty: 3.1,
    adsTime: 0.28, adsFov: 0.86, hipSpread: 1.0, adsSpread: 0.36, bloom: 0, bloomMax: 0, recoilV: 1.8, recoilH: 0.8, recoilAds: 0.85, kick: 1.5, sprintToFire: 0.24, mobility: 0.97, swapTime: 0.52, tracerEvery: 1,
    model: { finish: { body: 'dark', furn: 'polymer' } } },
  m1014: { ...base, id: 'm1014', cat: 'shotgun', name: 'M1014', type: 'Semi-Auto Shotgun', sound: 'shotgun', mode: 'SEMI', headMult: 1.2, legMult: 0.9,
    pellets: 8, pelletSpread: 4.0, rpm: 210, damage: 15, damageFar: 5, range0: 8, range1: 20, maxRange: 75, mags: { std: 7, ext: 9 }, reserve: 42,
    reloadType: 'single', reloadStart: 0.33, reloadPer: 0.4, reloadEnd: 0.28, reload: 2.4, reloadEmpty: 2.9,
    adsTime: 0.25, adsFov: 0.86, hipSpread: 0.9, adsSpread: 0.28, bloom: 0, bloomMax: 0, recoilV: 2.4, recoilH: 0.8, recoilAds: 0.85, kick: 1.8, sprintToFire: 0.2, mobility: 0.99, swapTime: 0.5, tracerEvery: 1,
    model: { finish: { body: 'dark', furn: 'polymer' } } },
  sawedoff: { ...base, id: 'sawedoff', cat: 'shotgun', name: 'Sawed-Off', type: 'Double Barrel', sound: 'shotgun', mode: 'SEMI', headMult: 1.2, legMult: 0.9,
    pellets: 10, pelletSpread: 5.6, rpm: 160, damage: 17, damageFar: 4, range0: 6, range1: 14, maxRange: 50, mags: { std: 2 }, reserve: 30,
    reloadType: 'single', reloadStart: 0.3, reloadPer: 0.45, reloadEnd: 0.25, reload: 1.6, reloadEmpty: 1.9,
    adsTime: 0.2, adsFov: 0.88, hipSpread: 1.2, adsSpread: 0.5, bloom: 0, bloomMax: 0, recoilV: 3.6, recoilH: 1.2, recoilAds: 0.85, kick: 2.6, sprintToFire: 0.15, mobility: 1.04, swapTime: 0.42, tracerEvery: 1,
    model: { finish: { body: 'nickel', furn: 'walnut' } } },
  // ---------------------------------------------------------------- marksman
  sks: { ...base, id: 'sks', cat: 'marksman', name: 'SKS', type: 'Marksman Rifle', sound: 'marksman', mode: 'SEMI', headMult: 1.6,
    rpm: 380, damage: 52, damageFar: 44, range0: 40, range1: 90, maxRange: 300, mags: { std: 10, ext: 20 }, reserve: 80, reload: 2.3, reloadEmpty: 2.7,
    adsTime: 0.3, adsFov: 0.7, hipSpread: 4.5, adsSpread: 0.03, bloom: 0.6, bloomMax: 2.5, recoilV: 1.9, recoilH: 0.5, recoilAds: 0.72, kick: 1.6, sprintToFire: 0.27, mobility: 0.97, swapTime: 0.55, tracerEvery: 1,
    model: { finish: { body: 'blued', furn: 'blond' } } },
  kar98: { ...base, id: 'kar98', cat: 'marksman', name: 'Kar98k', type: 'Bolt-Action Rifle', sound: 'sniper', bolt: true, mode: 'BOLT', headMult: 2.2, stomachMult: 0.9, legMult: 0.75,
    rpm: 55, damage: 101, damageFar: 84, range0: 30, range1: 90, maxRange: 400, mags: { std: 5 }, reserve: 30, reload: 3.0, reloadEmpty: 3.4, boltTime: 0.95,
    adsTime: 0.32, adsFov: 0.64, hipSpread: 6.5, adsSpread: 0, bloom: 0, bloomMax: 0, recoilV: 3.5, recoilH: 0.7, recoilAds: 0.8, kick: 2.2, sprintToFire: 0.3, mobility: 0.95, swapTime: 0.55, tracerEvery: 1,
    model: { finish: { body: 'blued', furn: 'walnut' } } },
  m14: { ...base, id: 'm14', cat: 'marksman', name: 'M14', type: 'Battle Rifle', sound: 'marksman', mode: 'SEMI', headMult: 1.6,
    rpm: 360, damage: 58, damageFar: 48, range0: 44, range1: 95, maxRange: 320, mags: { std: 10, ext: 20 }, reserve: 80, reload: 2.4, reloadEmpty: 2.8,
    adsTime: 0.31, adsFov: 0.7, hipSpread: 4.8, adsSpread: 0.03, bloom: 0.7, bloomMax: 2.6, recoilV: 2.1, recoilH: 0.55, recoilAds: 0.72, kick: 1.8, sprintToFire: 0.28, mobility: 0.95, swapTime: 0.58, tracerEvery: 1,
    model: { finish: { body: 'parked', furn: 'wood' } } },
  ebr: { ...base, id: 'ebr', cat: 'marksman', name: 'EBR', type: 'Battle Rifle', sound: 'marksman', mode: 'SEMI', headMult: 1.6,
    rpm: 380, damage: 54, damageFar: 46, range0: 42, range1: 92, maxRange: 320, mags: { std: 20, ext: 30 }, reserve: 100, reload: 2.4, reloadEmpty: 2.8,
    adsTime: 0.3, adsFov: 0.68, hipSpread: 4.6, adsSpread: 0.03, bloom: 0.6, bloomMax: 2.5, recoilV: 1.9, recoilH: 0.5, recoilAds: 0.72, kick: 1.6, sprintToFire: 0.27, mobility: 0.96, swapTime: 0.56, tracerEvery: 1,
    model: { finish: { body: 'gray', furn: 'polymer' } } },
  // ---------------------------------------------------------------- snipers
  ax50: { ...base, id: 'ax50', cat: 'sniper', name: 'AX-50', type: 'Sniper Rifle', sound: 'sniper', bolt: true, mode: 'BOLT', headMult: 2.0, stomachMult: 0.85, legMult: 0.7,
    rpm: 60, damage: 120, damageFar: 110, range0: 90, range1: 180, maxRange: 400, mags: { std: 5, ext: 8 }, reserve: 25, reload: 3.2, reloadEmpty: 3.8, boltTime: 1.05,
    adsTime: 0.42, adsFov: 0.6, hipSpread: 7.5, adsSpread: 0, bloom: 0, bloomMax: 0, recoilV: 4.2, recoilH: 0.9, recoilAds: 0.8, kick: 2.6, sprintToFire: 0.36, mobility: 0.88, swapTime: 0.62, tracerEvery: 1,
    defaultOptic: 'sniper', noIrons: true,
    model: { finish: { body: 'dark', furn: 'sand' } } },
  svd: { ...base, id: 'svd', cat: 'sniper', name: 'Dragunov', type: 'Semi-Auto Sniper', sound: 'sniper', mode: 'SEMI', headMult: 2.0, stomachMult: 0.9, legMult: 0.75,
    rpm: 260, damage: 78, damageFar: 68, range0: 70, range1: 160, maxRange: 400, mags: { std: 10, ext: 15 }, reserve: 50, reload: 2.8, reloadEmpty: 3.3,
    adsTime: 0.34, adsFov: 0.66, hipSpread: 6.5, adsSpread: 0.03, bloom: 0.8, bloomMax: 3, recoilV: 2.6, recoilH: 0.6, recoilAds: 0.8, kick: 2.0, sprintToFire: 0.32, mobility: 0.92, swapTime: 0.6, tracerEvery: 1,
    defaultOptic: 'sniper',
    model: { finish: { body: 'blued', furn: 'redwood' } } },
  m82: { ...base, id: 'm82', cat: 'sniper', name: 'M82', type: 'Anti-Materiel Rifle', sound: 'sniper', mode: 'SEMI', headMult: 2.0, stomachMult: 0.9, legMult: 0.8,
    rpm: 110, damage: 108, damageFar: 100, range0: 90, range1: 180, maxRange: 420, mags: { std: 10, ext: 12 }, reserve: 30, reload: 4.0, reloadEmpty: 4.6,
    adsTime: 0.52, adsFov: 0.6, hipSpread: 8.5, adsSpread: 0.02, bloom: 1.2, bloomMax: 3.5, recoilV: 4.6, recoilH: 1.0, recoilAds: 0.8, kick: 3.0, sprintToFire: 0.42, mobility: 0.8, swapTime: 0.78, tracerEvery: 1,
    defaultOptic: 'sniper', noIrons: true,
    model: { finish: { body: 'parked', furn: 'polymer' } } },
  l96: { ...base, id: 'l96', cat: 'sniper', name: 'L96', type: 'Bolt-Action Sniper', sound: 'sniper', bolt: true, mode: 'BOLT', headMult: 2.2, stomachMult: 0.9, legMult: 0.75,
    rpm: 50, damage: 128, damageFar: 120, range0: 100, range1: 200, maxRange: 420, mags: { std: 5, ext: 8 }, reserve: 30, reload: 3.4, reloadEmpty: 3.8, boltTime: 0.98,
    adsTime: 0.4, adsFov: 0.6, hipSpread: 8, adsSpread: 0, bloom: 0, bloomMax: 0, recoilV: 3.6, recoilH: 0.7, recoilAds: 0.8, kick: 2.2, sprintToFire: 0.34, mobility: 0.92, swapTime: 0.6, tracerEvery: 1,
    defaultOptic: 'sniper', noIrons: true,
    model: { finish: { body: 'dark', furn: 'olive' } } },
  m24: { ...base, id: 'm24', cat: 'sniper', name: 'M24', type: 'Bolt-Action Sniper', sound: 'sniper', bolt: true, mode: 'BOLT', headMult: 2.2, stomachMult: 0.9, legMult: 0.75,
    rpm: 52, damage: 122, damageFar: 114, range0: 95, range1: 190, maxRange: 420, mags: { std: 5, ext: 7 }, reserve: 30, reload: 3.3, reloadEmpty: 3.7, boltTime: 0.95,
    adsTime: 0.38, adsFov: 0.6, hipSpread: 8, adsSpread: 0, bloom: 0, bloomMax: 0, recoilV: 3.5, recoilH: 0.7, recoilAds: 0.8, kick: 2.1, sprintToFire: 0.33, mobility: 0.93, swapTime: 0.58, tracerEvery: 1,
    defaultOptic: 'sniper', noIrons: true,
    model: { finish: { body: 'dark', furn: 'graypoly' } } },
  // ---------------------------------------------------------------- pistols
  m1911: { ...base, id: 'm1911', cat: 'pistol', name: '1911', type: 'Pistol', sound: 'pistol', mode: 'SEMI', headMult: 1.5, stomachMult: 0.95, legMult: 0.85,
    rpm: 450, damage: 34, damageFar: 24, range0: 10, range1: 26, maxRange: 120, mags: { std: 8, ext: 12 }, reserve: 64, reload: 1.5, reloadEmpty: 1.8,
    adsTime: 0.15, adsFov: 0.86, hipSpread: 2.0, adsSpread: 0.25, bloom: 0.6, bloomMax: 2.0, recoilV: 1.5, recoilH: 0.5, recoilAds: 0.8, kick: 1.3, sprintToFire: 0.12, mobility: 1.05, swapTime: 0.35, tracerEvery: 1,
    model: { finish: { body: 'blued', furn: 'walnut' } } },
  deagle: { ...base, id: 'deagle', cat: 'pistol', name: 'Desert Eagle', type: 'Hand Cannon', sound: 'magnum', mode: 'SEMI', headMult: 1.6, legMult: 0.85,
    rpm: 220, damage: 62, damageFar: 45, range0: 14, range1: 35, maxRange: 140, mags: { std: 7, ext: 10 }, reserve: 42, reload: 1.7, reloadEmpty: 2.1,
    adsTime: 0.18, adsFov: 0.84, hipSpread: 2.6, adsSpread: 0.2, bloom: 1.2, bloomMax: 3, recoilV: 3.5, recoilH: 1.0, recoilAds: 0.85, kick: 2.2, sprintToFire: 0.14, mobility: 1.02, swapTime: 0.38, tracerEvery: 1,
    model: { finish: { body: 'chrome', furn: 'polymer' } } },
  python: { ...base, id: 'python', cat: 'pistol', name: '.357 Revolver', type: 'Revolver', sound: 'magnum', mode: 'SEMI', headMult: 1.6, legMult: 0.85,
    rpm: 180, damage: 58, damageFar: 42, range0: 16, range1: 36, maxRange: 140, mags: { std: 6 }, reserve: 36, reload: 2.4, reloadEmpty: 2.4,
    adsTime: 0.18, adsFov: 0.84, hipSpread: 2.2, adsSpread: 0.18, bloom: 1.0, bloomMax: 2.8, recoilV: 3.0, recoilH: 0.8, recoilAds: 0.85, kick: 2.0, sprintToFire: 0.13, mobility: 1.03, swapTime: 0.4, tracerEvery: 1,
    model: { finish: { body: 'blued', furn: 'walnut' } } },
  g18: { ...base, id: 'g18', cat: 'pistol', name: 'G18', type: 'Machine Pistol', sound: 'pistol', auto: true, mode: 'AUTO', headMult: 1.35, legMult: 0.85,
    rpm: 1100, damage: 19, damageFar: 12, range0: 8, range1: 20, maxRange: 110, mags: { std: 17, ext: 33 }, reserve: 136, reload: 1.5, reloadEmpty: 1.8,
    adsTime: 0.14, adsFov: 0.86, hipSpread: 2.4, adsSpread: 0.35, bloom: 0.25, bloomMax: 2.2, recoilV: 0.55, recoilH: 0.5, recoilAds: 0.85, kick: 0.7, sprintToFire: 0.1, mobility: 1.08, swapTime: 0.32,
    model: { finish: { body: 'dark', furn: 'polymer' } } },
  m9: { ...base, id: 'm9', cat: 'pistol', name: 'M9', type: 'Pistol', sound: 'pistol', mode: 'SEMI', headMult: 1.5, stomachMult: 0.95, legMult: 0.85,
    rpm: 420, damage: 34, damageFar: 21, range0: 7, range1: 28, maxRange: 120, mags: { std: 15, ext: 20 }, reserve: 90, reload: 1.55, reloadEmpty: 1.85,
    adsTime: 0.15, adsFov: 0.86, hipSpread: 2.0, adsSpread: 0.25, bloom: 0.55, bloomMax: 2.0, recoilV: 1.05, recoilH: 0.45, recoilAds: 0.8, kick: 1.1, sprintToFire: 0.12, mobility: 1.05, swapTime: 0.35, tracerEvery: 1,
    model: { finish: { body: 'dark', furn: 'polymer' } } },
  usp: { ...base, id: 'usp', cat: 'pistol', name: 'USP .45', type: 'Pistol', sound: 'pistol', mode: 'SEMI', headMult: 1.5, stomachMult: 0.95, legMult: 0.85,
    rpm: 420, damage: 36, damageFar: 26, range0: 11, range1: 28, maxRange: 120, mags: { std: 12, ext: 18 }, reserve: 72, reload: 1.6, reloadEmpty: 1.9,
    adsTime: 0.16, adsFov: 0.86, hipSpread: 2.1, adsSpread: 0.25, bloom: 0.6, bloomMax: 2.0, recoilV: 1.6, recoilH: 0.5, recoilAds: 0.8, kick: 1.35, sprintToFire: 0.12, mobility: 1.04, swapTime: 0.36, tracerEvery: 1,
    model: { finish: { body: 'gray', furn: 'polymer' } } },
  fiveseven: { ...base, id: 'fiveseven', cat: 'pistol', name: 'Five-seveN', type: 'Pistol', sound: 'pistol', mode: 'SEMI', headMult: 1.6, stomachMult: 0.95, legMult: 0.85,
    rpm: 500, damage: 27, damageFar: 22, range0: 14, range1: 36, maxRange: 140, mags: { std: 20, ext: 30 }, reserve: 120, reload: 1.5, reloadEmpty: 1.8,
    adsTime: 0.14, adsFov: 0.86, hipSpread: 1.9, adsSpread: 0.22, bloom: 0.45, bloomMax: 1.8, recoilV: 0.9, recoilH: 0.4, recoilAds: 0.8, kick: 0.9, sprintToFire: 0.11, mobility: 1.06, swapTime: 0.34, tracerEvery: 1,
    model: { finish: { body: 'graypoly', furn: 'polymer' } } },
  anaconda: { ...base, id: 'anaconda', cat: 'pistol', name: '.44 Anaconda', type: 'Revolver', sound: 'magnum', mode: 'SEMI', headMult: 1.7, legMult: 0.85,
    rpm: 175, damage: 72, damageFar: 54, range0: 16, range1: 38, maxRange: 150, mags: { std: 6 }, reserve: 30, reload: 2.5, reloadEmpty: 2.5,
    adsTime: 0.2, adsFov: 0.84, hipSpread: 2.4, adsSpread: 0.18, bloom: 1.2, bloomMax: 3.2, recoilV: 3.8, recoilH: 0.9, recoilAds: 0.85, kick: 2.4, sprintToFire: 0.15, mobility: 1.0, swapTime: 0.42, tracerEvery: 1,
    model: { finish: { body: 'chrome', furn: 'polymer' } } },
  p226: { ...base, id: 'p226', cat: 'pistol', name: 'P226', type: 'Pistol', sound: 'pistol', mode: 'SEMI', headMult: 1.5, stomachMult: 0.95, legMult: 0.85,
    rpm: 400, damage: 34, damageFar: 22, range0: 9, range1: 28, maxRange: 120, mags: { std: 15, ext: 20 }, reserve: 90, reload: 1.55, reloadEmpty: 1.85,
    adsTime: 0.15, adsFov: 0.86, hipSpread: 2.0, adsSpread: 0.24, bloom: 0.55, bloomMax: 2.0, recoilV: 1.25, recoilH: 0.45, recoilAds: 0.8, kick: 1.1, sprintToFire: 0.12, mobility: 1.05, swapTime: 0.35, tracerEvery: 1,
    model: { finish: { body: 'nickel', furn: 'polymer' } } },
  tec9: { ...base, id: 'tec9', cat: 'pistol', name: 'TEC-9', type: 'Machine Pistol', sound: 'smg', auto: true, mode: 'AUTO', headMult: 1.3, legMult: 0.9,
    rpm: 950, damage: 20, damageFar: 13, range0: 7, range1: 22, maxRange: 100, mags: { std: 32, ext: 50 }, reserve: 192, reload: 1.7, reloadEmpty: 2.05,
    adsTime: 0.14, adsFov: 0.86, hipSpread: 2.4, adsSpread: 0.38, bloom: 0.25, bloomMax: 2.2, recoilV: 0.5, recoilH: 0.55, recoilAds: 0.85, kick: 0.7, sprintToFire: 0.1, mobility: 1.08, swapTime: 0.32,
    model: { finish: { body: 'parked', furn: 'polymer' } } },
  rhino: { ...base, id: 'rhino', cat: 'pistol', name: 'Rhino .357', type: 'Revolver', sound: 'magnum', mode: 'SEMI', headMult: 1.6, legMult: 0.85,
    rpm: 200, damage: 54, damageFar: 40, range0: 14, range1: 34, maxRange: 140, mags: { std: 6 }, reserve: 36, reload: 2.2, reloadEmpty: 2.2,
    adsTime: 0.15, adsFov: 0.84, hipSpread: 2.0, adsSpread: 0.16, bloom: 0.9, bloomMax: 2.6, recoilV: 2.6, recoilH: 0.7, recoilAds: 0.85, kick: 1.8, sprintToFire: 0.12, mobility: 1.04, swapTime: 0.38, tracerEvery: 1,
    model: { finish: { body: 'gray', furn: 'redwood' } } }
};

// Later additions. Each starts from the gun it plays most like and changes what makes it its own.
const like = (src, id, o) => { GUNS[id] = { ...GUNS[src], id, defaultOptic: undefined, noIrons: undefined, ...o }; };
const look = (body, furn) => ({ finish: { body, furn } });
like('m4', 'm16', { name: 'M16A4', rpm: 780, damage: 31, damageFar: 25, range0: 36, range1: 76, maxRange: 250, mags: { std: 30, ext: 45, drum: 60 }, adsTime: 0.27, hipSpread: 3.6, adsSpread: 0.06, recoilV: 0.7, recoilH: 0.24, mobility: 0.97, sprintToFire: 0.25, model: look('dark', 'polymer') });
like('m4', 'hk416', { name: 'HK416', rpm: 800, damage: 28, damageFar: 22, range0: 27, range1: 58, reload: 2.0, reloadEmpty: 2.5, recoilV: 0.74, recoilH: 0.34, kick: 1.05, model: look('tan', 'sand') });
like('ak47', 'galil', { name: 'Galil', rpm: 690, damage: 32, damageFar: 26, range0: 32, range1: 68, mags: { std: 35, ext: 50 }, reserve: 175, reload: 2.5, reloadEmpty: 3.0, recoilV: 0.82, recoilH: 0.3, mobility: 0.95, adsTime: 0.25, model: look('parked', 'polymer') });
like('ak74', 'ak12', { name: 'AK-12', rpm: 700, damage: 31, damageFar: 24, range0: 30, range1: 64, reload: 2.2, reloadEmpty: 2.7, adsTime: 0.24, recoilV: 0.7, recoilH: 0.28, model: look('gray', 'graypoly') });
like('aug', 'tar21', { name: 'TAR-21', rpm: 790, damage: 26, damageFar: 20, range0: 26, range1: 56, mags: { std: 30, ext: 42 }, recoilV: 0.6, recoilH: 0.4, sprintToFire: 0.18, mobility: 1.03, model: look('sand', 'polymer') });
like('aug', 'l85', { name: 'L85A2', rpm: 690, damage: 32, damageFar: 27, range0: 34, range1: 74, mags: { std: 30, ext: 42 }, reload: 2.4, reloadEmpty: 2.95, adsTime: 0.25, adsSpread: 0.05, recoilV: 0.58, recoilH: 0.22, mobility: 0.95, model: look('parked', 'olive') });
like('famas', 'f2000', { name: 'F2000', rpm: 780, damage: 25, damageFar: 18, range0: 25, range1: 54, mags: { std: 30, ext: 40 }, recoilV: 0.6, recoilH: 0.42, hipSpread: 2.6, sprintToFire: 0.17, mobility: 1.04, model: look('olive', 'polymer') });
like('mp7', 'p90', { name: 'P90', rpm: 900, damage: 22, damageFar: 15, range0: 14, range1: 32, mags: { std: 50, ext: 64 }, reserve: 200, reload: 2.4, reloadEmpty: 2.85, adsTime: 0.19, recoilV: 0.4, recoilH: 0.26, mobility: 1.06, model: look('dark', 'polymer') });
like('mp5', 'bizon', { name: 'Bizon', rpm: 700, damage: 25, damageFar: 17, range0: 14, range1: 34, mags: { std: 64, ext: 84 }, reserve: 192, reload: 2.6, reloadEmpty: 3.1, adsTime: 0.21, recoilV: 0.42, recoilH: 0.26, mobility: 1.0, model: look('dark', 'graypoly') });
like('mp40', 'sten', { name: 'Sten', rpm: 630, damage: 33, damageFar: 21, range0: 14, range1: 34, mags: { std: 32, ext: 42 }, reload: 2.0, reloadEmpty: 2.5, recoilV: 0.44, recoilH: 0.24, mobility: 1.06, model: look('parked', 'polymer') });
like('mpx', 'evo3', { name: 'EVO 3', rpm: 1020, damage: 20, damageFar: 13, range0: 12, range1: 28, mags: { std: 30, ext: 40, drum: 50 }, adsTime: 0.17, recoilV: 0.36, recoilH: 0.32, mobility: 1.08, model: look('polymer', 'graypoly') });
like('mac10', 'mp9', { name: 'MP9', rpm: 1050, damage: 21, damageFar: 12, range0: 10, range1: 24, mags: { std: 30, ext: 45 }, hipSpread: 1.7, recoilV: 0.46, recoilH: 0.36, mobility: 1.12, model: look('dark', 'olive') });
like('pkm', 'rpd', { name: 'RPD', rpm: 700, damage: 35, damageFar: 27, mags: { std: 100, ext: 150 }, reload: 4.8, reloadEmpty: 5.4, adsTime: 0.4, recoilV: 0.8, recoilH: 0.42, mobility: 0.88, model: look('blued', 'redwood') });
like('rpk', 'bar', { name: 'M1918 BAR', rpm: 500, damage: 48, damageFar: 40, range0: 40, range1: 84, maxRange: 260, mags: { std: 20, ext: 30 }, reserve: 140, reload: 2.9, reloadEmpty: 3.5, adsTime: 0.36, recoilV: 1.15, recoilH: 0.36, kick: 1.4, mobility: 0.88, model: look('blued', 'walnut') });
like('m249', 'mg4', { name: 'MG4', rpm: 890, damage: 28, damageFar: 22, mags: { std: 100, ext: 150 }, reload: 4.9, reloadEmpty: 5.5, adsTime: 0.38, recoilV: 0.62, recoilH: 0.36, mobility: 0.9, model: look('gray', 'polymer') });
like('m870', 'ksg', { name: 'KSG', pellets: 8, pelletSpread: 3.8, rpm: 75, damage: 18, damageFar: 6, range0: 8, range1: 20, mags: { std: 12, ext: 14 }, reserve: 42, adsTime: 0.24, mobility: 1.0, model: look('polymer', 'graypoly') });
like('spas12', 'striker', { name: 'Striker-12', pelletSpread: 4.8, rpm: 230, damage: 15, damageFar: 4, range0: 7, range1: 17, mags: { std: 12, ext: 12 }, reloadPer: 0.4, recoilV: 2.0, mobility: 0.93, model: look('parked', 'polymer') });
like('sawedoff', 'overunder', { name: 'Over-Under', pellets: 9, pelletSpread: 3.6, rpm: 200, damage: 16, damageFar: 9, range0: 11, range1: 28, maxRange: 90, adsTime: 0.27, hipSpread: 1.4, recoilV: 3.0, mobility: 0.98, model: look('nickel', 'walnut') });
like('sks', 'garand', { name: 'M1 Garand', rpm: 340, damage: 64, damageFar: 56, range0: 50, range1: 110, mags: { std: 8 }, reserve: 80, reload: 2.1, reloadEmpty: 2.3, recoilV: 2.2, kick: 1.8, model: look('parked', 'walnut') });
like('ebr', 'vss', { name: 'VSS', auto: true, mode: 'AUTO', suppressed: true, rpm: 640, damage: 38, damageFar: 28, range0: 30, range1: 64, maxRange: 220, mags: { std: 20, ext: 30 }, reload: 2.2, reloadEmpty: 2.7, adsTime: 0.26, recoilV: 1.0, recoilH: 0.35, kick: 1.0, model: look('blued', 'redwood') });
like('ebr', 'sr25', { name: 'SR-25', rpm: 390, damage: 60, damageFar: 54, range0: 52, range1: 115, maxRange: 340, mags: { std: 20, ext: 25 }, adsTime: 0.32, recoilV: 1.8, recoilH: 0.4, model: look('dark', 'tan') });
like('m24', 'mosin', { name: 'Mosin', rpm: 48, damage: 118, damageFar: 110, mags: { std: 5 }, reload: 3.0, reloadEmpty: 3.3, boltTime: 1.05, adsTime: 0.38, mobility: 0.95, defaultOptic: 'sniper', model: look('blued', 'redwood') });
like('svd', 'wa2000', { name: 'WA2000', rpm: 280, damage: 84, damageFar: 76, mags: { std: 6, ext: 10 }, reserve: 42, reload: 2.7, reloadEmpty: 3.2, recoilV: 2.2, defaultOptic: 'sniper', noIrons: true, adsTime: 0.34, model: look('blued', 'walnut') });
like('l96', 'm200', { name: 'M200', rpm: 42, damage: 150, damageFar: 145, range0: 130, range1: 260, maxRange: 460, mags: { std: 7, ext: 9 }, reload: 3.6, reloadEmpty: 4.1, boltTime: 1.1, adsTime: 0.46, mobility: 0.84, recoilV: 4.0, defaultOptic: 'sniper', noIrons: true, model: look('gray', 'polymer') });
like('m9', 'glock17', { name: 'G17', rpm: 480, damage: 34, damageFar: 22, mags: { std: 17, ext: 24 }, reserve: 102, reload: 1.35, reloadEmpty: 1.65, recoilV: 1.0, range0: 7, model: look('dark', 'polymer') });
like('p226', 'makarov', { name: 'Makarov', rpm: 520, damage: 36, damageFar: 21, range0: 8, range1: 20, mags: { std: 8, ext: 12 }, reserve: 64, reload: 1.3, reloadEmpty: 1.6, adsTime: 0.12, mobility: 1.12, model: look('blued', 'redwood') });
like('m1911', 'luger', { name: 'Luger', rpm: 380, damage: 35, damageFar: 28, range0: 13, range1: 32, mags: { std: 8, ext: 12 }, reload: 1.45, reloadEmpty: 1.85, recoilV: 1.05, model: look('blued', 'walnut') });
like('p226', 'cz75', { name: 'CZ 75', rpm: 440, damage: 34, damageFar: 24, range0: 8, range1: 30, mags: { std: 16, ext: 22 }, reserve: 96, adsSpread: 0.14, recoilV: 0.95, model: look('nickel', 'polymer') });
like('g18', 'm93r', { name: '93R', rpm: 850, damage: 23, damageFar: 15, range0: 10, range1: 25, mags: { std: 20, ext: 32 }, reserve: 120, recoilV: 0.5, recoilH: 0.4, model: look('dark', 'walnut') });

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
    scope6: { name: '6x Tactical Scope', desc: 'Long-range magnified chevron optic', mods: { adsTime: 1.2, sprintToFire: 1.08 }, set: { adsFov: 0.3, scope: 'tac' } },
    sniper: { name: '8x Sniper Scope', desc: 'High zoom, hold breath to steady', mods: { adsTime: 1.28, sprintToFire: 1.1 }, set: { adsFov: 0.22, scope: 'sniper' } }
  },
  muzzle: {
    none: { name: 'Standard', desc: 'No muzzle device', mods: {} },
    suppressor: { name: 'Suppressor', desc: 'Quiet shots, hidden from the minimap', mods: { damage: 0.97, damageFar: 0.97, recoilV: 0.94, adsTime: 1.06, mobility: 0.99 }, set: { suppressed: true } },
    flash: { name: 'Flash Guard', desc: 'Hides muzzle flash, steadier side-to-side', mods: { recoilH: 0.88 }, set: { hideFlash: true } },
    comp: { name: 'Compensator', desc: 'Strong vertical control', mods: { recoilV: 0.84, recoilH: 1.08 } },
    brake: { name: 'Muzzle Brake', desc: 'Balanced recoil reduction', mods: { recoilV: 0.9, recoilH: 0.9, adsTime: 1.04 } },
    monolith: { name: 'Monolithic Suppressor', desc: 'Heavier, quieter and a bit more accurate', mods: { damage: 0.95, damageFar: 0.96, recoilV: 0.9, recoilH: 0.92, adsTime: 1.1, mobility: 0.97 }, set: { suppressed: true } },
    linear: { name: 'Linear Comp', desc: 'Flatter shots, lighter than a brake', mods: { recoilV: 0.88, recoilH: 0.94, adsTime: 1.02 } },
    booster: { name: 'Recoil Booster', desc: 'Faster follow-up shots, a little sharper kick', mods: { sprintToFire: 0.9, recoilV: 1.05, adsTime: 0.97 } },
    choke: { name: 'Choke', desc: 'Tighter pellet spread, more range', mods: { pelletSpread: 0.64, range0: 1.2, range1: 1.2 } }
  },
  barrel: {
    stock: { name: 'Factory Barrel', desc: 'Balanced', mods: {} },
    short: { name: 'Short Barrel', desc: 'Faster handling, less range', mods: { range0: 0.8, range1: 0.8, adsTime: 0.9, hipSpread: 0.9, mobility: 1.03, recoilV: 1.08, sprintToFire: 0.9 } },
    long: { name: 'Long Barrel', desc: 'More range and damage at distance', mods: { range0: 1.25, range1: 1.25, damageFar: 1.06, recoilV: 0.95, adsTime: 1.1, mobility: 0.97 } },
    ported: { name: 'Ported Barrel', desc: 'Less vertical kick, a touch more flash', mods: { recoilV: 0.93, adsTime: 1.02 } },
    match: { name: 'Match Barrel', desc: 'Tighter spread, longer reach, slow to raise', mods: { range0: 1.15, range1: 1.15, adsSpread: 0.8, recoilH: 0.92, adsTime: 1.08 } },
    heavy: { name: 'Heavy Barrel', desc: 'Much steadier, slower to aim', mods: { recoilV: 0.86, recoilH: 0.86, range0: 1.1, range1: 1.1, adsTime: 1.15, mobility: 0.95, sprintToFire: 1.1 } }
  },
  under: {
    none: { name: 'None', desc: 'Nothing mounted', mods: {} },
    vgrip: { name: 'Vertical Grip', desc: 'Less vertical recoil', mods: { recoilV: 0.88, adsTime: 1.04 } },
    agrip: { name: 'Angled Grip', desc: 'Faster aim, light recoil control', mods: { adsTime: 0.9, recoilV: 0.95, recoilH: 0.95 } },
    laser: { name: 'Tac Laser', desc: 'Tighter hip-fire, faster aim', mods: { hipSpread: 0.74, adsTime: 0.94 }, set: { laser: true } },
    stub: { name: 'Stubby Grip', desc: 'Quick to aim, mild recoil control', mods: { adsTime: 0.94, recoilV: 0.96 } },
    ergo: { name: 'Ergo Grip', desc: 'Comfortable, steady horizontal aim', mods: { recoilH: 0.86, adsTime: 1.03 } },
    flashlight: { name: 'Tac Light', desc: 'Lights up dark corners, tighter hip-fire', mods: { hipSpread: 0.8, adsTime: 0.98 }, set: { light: true } },
    bipod: { name: 'Bipod', desc: 'Huge recoil reduction while crouched', mods: { adsTime: 1.03 }, set: { bipod: true } }
  },
  mag: {
    std: { name: 'Standard Mag', desc: 'Factory capacity', mods: {} },
    ext: { name: 'Extended Mag', desc: 'More rounds, slower reload', mods: { reload: 1.12, reloadEmpty: 1.12, reloadPer: 1.0, adsTime: 1.05, mobility: 0.99 }, magKey: 'ext' },
    fast: { name: 'Fast Mag', desc: 'Much faster reloads', mods: { reload: 0.72, reloadEmpty: 0.72, reloadPer: 0.75 } },
    quad: { name: 'Quad Stack Mag', desc: 'Big capacity, fast to swap', mods: { reload: 0.92, reloadEmpty: 0.92, adsTime: 1.03 }, magKey: 'ext' },
    drum: { name: 'Drum Mag', desc: 'Huge capacity, heavy', mods: { reload: 1.35, reloadEmpty: 1.35, adsTime: 1.12, mobility: 0.96, sprintToFire: 1.1 }, magKey: 'drum' }
  },
  stock: {
    std: { name: 'Factory Stock', desc: 'Balanced', mods: {} },
    light: { name: 'Skeleton Stock', desc: 'Lighter and quicker', mods: { adsTime: 0.92, mobility: 1.03, recoilV: 1.08, sprintToFire: 0.95 } },
    heavy: { name: 'Combat Stock', desc: 'Steadier aim and recoil', mods: { recoilV: 0.9, recoilH: 0.85, adsTime: 1.06, mobility: 0.98 } },
    balanced: { name: 'Balanced Stock', desc: 'Good at everything, great at nothing', mods: { recoilV: 0.95, recoilH: 0.95, adsTime: 0.97 } },
    marksman: { name: 'Marksman Stock', desc: 'Very steady, slow to aim', mods: { recoilV: 0.84, recoilH: 0.8, adsTime: 1.1, mobility: 0.97 } },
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
  if (build && (CAMOS[build.camo] || RELICS[build.camo])) out.camo = build.camo;
  return out;
}

export function attachmentCount(build) {
  const gun = GUNS[build.id];
  let n = 0;
  for (const [slot] of SLOTS) if (build.att[slot] && build.att[slot] !== slotDefault(gun, slot)) n++;
  return n;
}

const MUL_KEYS = ['damage', 'damageFar', 'range0', 'range1', 'adsTime', 'hipSpread', 'recoilV', 'recoilH', 'mobility', 'reload', 'reloadEmpty', 'reloadPer', 'sprintToFire', 'pelletSpread', 'adsSpread'];

// Final firing profile for a build.
export function computeStats(build) {
  const gun = GUNS[build.id];
  const d = { ...gun, build, suppressed: !!gun.suppressed, hideFlash: false, laser: false, light: false, bipod: false, quiet: false, noTracer: false, scope: null };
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
// looks that only the Zombies machines can give a gun
export const RELICS = {
  zforge: { name: 'Forged', pattern: 'marble', colors: ['#120806', '#3a1206', '#ff5a12', '#ffb040'], metal: 0.75, rough: 0.3, glow: '#ff7a2a', shine: 1.5 }, zforge3: { name: 'Twice forged', pattern: 'marble', colors: ['#0c0616', '#241046', '#8a3cff', '#ffd27a'], metal: 0.85, rough: 0.22, glow: '#b06aff', shine: 1.8 },
  zstorm: { name: 'Storm', pattern: 'marble', colors: ['#0a1016', '#1c2a36', '#2f86b8', '#bff2ff'], metal: 0.9, rough: 0.24, glow: '#4fc8ff', shine: 1.0 }, zsun: { name: 'Sun', pattern: 'marble', colors: ['#3a1210', '#7a1f1a', '#b8402a', '#e8c07a'], metal: 0.7, rough: 0.28, glow: '#ff6a3a', shine: 0.35 }, zgale: { name: 'Gale', pattern: 'marble', colors: ['#2a2418', '#6a5228', '#a8843c', '#e8dcb0'], metal: 0.95, rough: 0.26, glow: '#bfe8ff', shine: 0.3 },
  zlance: { name: 'Lance', pattern: 'marble', colors: ['#0c0a16', '#241c40', '#6a4ab0', '#e0c8ff'], metal: 0.9, rough: 0.22, glow: '#a060ff', shine: 1.0 }, zpyre: { name: 'Pyre', pattern: 'marble', colors: ['#140a06', '#33150a', '#d04a12', '#ffcf6a'], metal: 0.7, rough: 0.34, glow: '#ff6a1a', shine: 1.2 }, zpull: { name: 'Undertow', pattern: 'marble', colors: ['#050309', '#160a26', '#4a1a7a', '#c08aff'], metal: 0.85, rough: 0.2, glow: '#b060ff', shine: 1.1 }
};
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
  diamond: { name: 'Diamond', pattern: 'facets', colors: ['#bfe9ff', '#e9fbff', '#8fcdf2', '#ffffff', '#6fb4e6', '#d6f3ff'], metal: 0.9, rough: 0.12, grain: 4, bump: 0.8, glow: '#2f5f7a' },
  plasma: { name: 'Plasma Prestige', pattern: 'marble', colors: ['#14052e', '#7b2cff', '#00e0ff', '#ff3df0'], metal: 0.7, rough: 0.22, glow: '#5a1fd0' },
  // only from weekend events (see event.js)
  moondust: { name: 'Moon Dust', event: 'Moon Line', pattern: 'marble', colors: ['#3a3f4c', '#8d97ad', '#dfe6f5', '#5b6478'], metal: 0.5, rough: 0.4, glow: '#26304a' },
  bubblegum: { name: 'Bubblegum', event: 'Big Head Bash', pattern: 'dots', colors: ['#f07fb8', '#ffd3ea', '#7fd8f0', '#d94f98'], metal: 0.1, rough: 0.3, grain: 6 },
  blueblaze: { name: 'Blue Blaze', event: 'Boom Town', pattern: 'flames', colors: ['#060a18', '#0b2f8a', '#1f8cff', '#bff0ff'], metal: 0.4, rough: 0.35, glow: '#0b4fb0' },
  racer: { name: 'Racer', event: 'Fast Lane', pattern: 'checker', colors: ['#d8281e', '#f4f1ea'], metal: 0.35, rough: 0.25 },
  confetti: { name: 'Confetti', event: 'Lucky Dip', pattern: 'splinter', colors: ['#f2f0e8', '#ff5a4a', '#ffd34d', '#3fc4d8', '#8a5cf0', '#58c46a'], metal: 0.1, rough: 0.45 },
  nightowl: { name: 'Night Owl', event: 'Night Owls', pattern: 'hex', colors: ['#0a1014', '#12343a', '#1f6f74', '#53e0d0'], metal: 0.6, rough: 0.3, glow: '#0c4a4a' },
  // for winning a clan battle (see battle.js)
  warbanner: { name: 'War Banner', event: 'Clan battles: win a weekend', way: '', pattern: 'chevron', colors: ['#5a0f16', '#d9a531', '#1a0d10'], metal: 0.6, rough: 0.3, glow: '#4a0c10' },
  // for reading the whole Zombies story (see zm_story.js)
  candlelight: { name: 'Candlelight', event: 'Zombies: find all 15 pages', way: '', pattern: 'marble', colors: ['#17110c', '#4a2f16', '#e0a040', '#ffe9b0'], metal: 0.45, rough: 0.35, glow: '#8a4e10' },
  // one for each season of Ranked (see ranked.js), and one for reaching the top
  aurora: { name: 'Aurora', event: 'Ranked: reach Gold in December or June', way: '', pattern: 'marble', colors: ['#061a24', '#0f7f6e', '#5df2b0', '#7a5cff'], metal: 0.55, rough: 0.28, glow: '#0a6a58' },
  ember: { name: 'Ember', event: 'Ranked: reach Gold in January or July', way: '', pattern: 'splinter', colors: ['#160a08', '#5a1408', '#c93a0c', '#ff9a2e'], metal: 0.4, rough: 0.4, glow: '#8a2606' },
  jade: { name: 'Jade', event: 'Ranked: reach Gold in February or August', way: '', pattern: 'marble', colors: ['#0b3a2c', '#1f7d5c', '#8fe0b8', '#d7f5e2'], metal: 0.3, rough: 0.18 },
  stormglass: { name: 'Storm Glass', event: 'Ranked: reach Gold in March or September', way: '', pattern: 'facets', colors: ['#1d2a3a', '#3f5f80', '#8fb7d6', '#dff1ff', '#2b4058'], metal: 0.75, rough: 0.16, grain: 4, glow: '#1c3f5e' },
  royal: { name: 'Royal', event: 'Ranked: reach Gold in April or October', way: '', pattern: 'scales', colors: ['#3a1466', '#1d0838', '#d8a93a'], metal: 0.7, rough: 0.25 },
  solar: { name: 'Solar', event: 'Ranked: reach Gold in May or November', way: '', pattern: 'flames', colors: ['#3a1200', '#d86a00', '#ffc21f', '#fff3b8'], metal: 0.5, rough: 0.3, glow: '#a85a00' },
  frontrunner: { name: 'Front Runner', event: 'Ranked: reach Hardline', way: '', pattern: 'chevron', colors: ['#101114', '#ff5a44', '#101114'], metal: 0.8, rough: 0.2, glow: '#6a1408' },
  // season rewards (see season.js): Cold Front, Night Market and High Noon
  snowfall: { name: 'Snowfall', event: 'Season rewards: Cold Front', way: '', pattern: 'flakes', colors: ['#1d3a5c', '#e9f5fc', '#9cc8e4'], metal: 0.15, rough: 0.5 },
  frostbite: { name: 'Frostbite', event: 'Season rewards: Cold Front', way: '', pattern: 'facets', colors: ['#eef8fd', '#bfe2f2', '#7fb9d6', '#d8eef8', '#4f8db2'], metal: 0.5, rough: 0.2, grain: 4 },
  glacier: { name: 'Glacier', event: 'Season rewards: Cold Front', way: '', pattern: 'marble', colors: ['#0f5a74', '#2f9ab8', '#bdeaf4', '#ffffff'], metal: 0.45, rough: 0.22, grain: 6 },
  icebreaker: { name: 'Icebreaker', event: 'Season rewards: Cold Front', way: '', pattern: 'splinter', colors: ['#e8eef2', '#ff6a2a', '#22333f', '#a9bfcc'], metal: 0.2, rough: 0.42 },
  coldfire: { name: 'Coldfire', event: 'Season rewards: Cold Front', way: '', pattern: 'flames', colors: ['#04101c', '#0a4f7a', '#39c8ff', '#f0fcff'], metal: 0.55, rough: 0.25, glow: '#1486c8' },
  blossom: { name: 'Blossom', event: 'Season rewards: Night Market', way: '', pattern: 'petals', colors: ['#241a34', '#ffb3d2', '#ff7fb0', '#fff0f6'], metal: 0.15, rough: 0.45 },
  arcade: { name: 'Arcade', event: 'Season rewards: Night Market', way: '', pattern: 'digital', colors: ['#120a2a', '#ff3fa8', '#28d8e8', '#ffd23f', '#3a1f7a'], metal: 0.25, rough: 0.35, grain: 6 },
  nightrain: { name: 'Night Rain', event: 'Season rewards: Night Market', way: '', pattern: 'circuit', colors: ['#06151a', '#19e0b8', '#c8ff5a'], metal: 0.6, rough: 0.28, glow: '#0c6a58' },
  lasertag: { name: 'Laser Tag', event: 'Season rewards: Night Market', way: '', pattern: 'splinter', colors: ['#0a0a10', '#ff2d6f', '#1b1b28', '#22e0ff', '#14141e'], metal: 0.4, rough: 0.3, glow: '#7a1a4a' },
  overdrive: { name: 'Overdrive', event: 'Season rewards: Night Market', way: '', pattern: 'circuit', colors: ['#1a0533', '#ff4fd0', '#ffd86b'], metal: 0.8, rough: 0.18, glow: '#a81f9a' },
  dustdevil: { name: 'Dust Devil', event: 'Season rewards: High Noon', way: '', pattern: 'dunes', colors: ['#c99a5c', '#a8743c', '#e6c48c', '#8a5a2c'], metal: 0.1, rough: 0.6 },
  redrock: { name: 'Red Rock', event: 'Season rewards: High Noon', way: '', pattern: 'dunes', colors: ['#7a2614', '#b4492a', '#4a160c', '#e07a48'], metal: 0.15, rough: 0.55 },
  turquoise: { name: 'Turquoise', event: 'Season rewards: High Noon', way: '', pattern: 'marble', colors: ['#1fa39a', '#0f6f6c', '#6fd8cc', '#4a2f16'], metal: 0.25, rough: 0.25, grain: 8 },
  rattler: { name: 'Rattler', event: 'Season rewards: High Noon', way: '', pattern: 'scales', colors: ['#8a5a26', '#2c1808', '#efcf8a'], metal: 0.35, rough: 0.35 },
  goldrush: { name: 'Gold Rush', event: 'Season rewards: High Noon', way: '', pattern: 'facets', colors: ['#ffcb45', '#d9921e', '#fff0b0', '#a8640f', '#ffdf80'], metal: 0.95, rough: 0.16, grain: 4, glow: '#8a5208' }
};

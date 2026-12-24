// Facts about each map that menus and progression need without building the map itself.
// `max` is the largest team size that still leaves room to move; small maps stop at 8.
export const MAP_INFO = {
  dock: { name: 'Dry Dock', max: 8 },
  outpost: { name: 'Outpost', max: 8 },
  killhouse: { name: 'Killhouse', max: 6 },
  oldtown: { name: 'Old Town', max: 12 },
  city: { name: 'Midtown', max: 12 },
  whiteout: { name: 'Whiteout', max: 12 },
  resort: { name: 'Coral Bay', max: 12 },
  foundry: { name: 'Foundry', max: 12 },
  railyard: { name: 'Railyard', max: 16 },
  airbase: { name: 'Airbase', max: 16 },
  heronmere: { name: 'Heronmere', max: 16, giant: true },
  ravenmoor: { name: 'Ravenmoor', max: 4 },
  frostholt: { name: 'Frostholt', max: 4 },
  candlewick: { name: 'Candlewick', max: 4 }
};
// Zombies maps, with the word a room uses for each
export const ZMAPS = { ravenmoor: 'zm', frostholt: 'zm2', candlewick: 'zm3' };
export { isMs } from './missioninfo.js';
export const isZm = (gm) => Object.values(ZMAPS).includes(gm);
export const zmMap = (gm) => Object.keys(ZMAPS).find((k) => ZMAPS[k] === gm) || 'ravenmoor';
export const MAP_NAMES = Object.fromEntries(Object.entries(MAP_INFO).map(([id, m]) => [id, m.name]));
export const TEAM_SIZES = [1, 2, 3, 4, 6, 8, 10, 12, 16];
export const sizesFor = (map) => TEAM_SIZES.filter((n) => n <= (MAP_INFO[map] || MAP_INFO.dock).max);

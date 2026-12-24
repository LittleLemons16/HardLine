// Every small picture in the menus and the HUD, drawn as thin lines on a 24 by 24 grid, and
// the side-on gun pictures (made by tools/gun-pictures.cjs).
import { GUNS } from './weapondata.js';

const P = {
  // modes
  zombies: '<path d="M12 3a7.5 7.5 0 0 0-4.5 13.5V20h9v-3.5A7.5 7.5 0 0 0 12 3zM10.3 20v-2.5M13.7 20v-2.5"/><circle cx="9.2" cy="11" r="1.5"/><circle cx="14.8" cy="11" r="1.5"/>',
  line: '<path d="M12 3v3.5M12 10.2v3.6M12 17.5V21M3.5 7.5 8 12l-4.5 4.5M20.5 7.5 16 12l4.5 4.5"/>',
  season: '<path d="M6 3h12v18l-6-4-6 4z"/><path d="m12 6.6 1.2 2.4 2.6.4-1.9 1.8.5 2.6-2.4-1.2-2.4 1.2.5-2.6-1.9-1.8 2.6-.4z"/>', emote: '<circle cx="12" cy="5" r="2"/><path d="M5 4l4 6v11M19 4l-4 6v11M9 10h6M9 16h6"/>',
  mission: '<path d="M6 21V4M6 5c3-1.6 5.2 1.6 8.4.4 1.4-.5 2.6-.8 3.6-.4v8c-1-.4-2.2-.1-3.6.4C11.2 14.6 9 11.4 6 13"/><path d="M4 21h4"/>',
  infect: '<circle cx="12" cy="12" r="2.6"/><path d="M12 9.4c-3.4-.6-4.6-3.2-3.6-6M12 9.4c3.4-.6 4.6-3.2 3.6-6M9.7 13.3c-1.2 3.2-4 3.9-6.3 2.1M14.3 13.3c1.2 3.2 4 3.9 6.3 2.1M10.6 14.3c-2.1 2.6-1.3 5.3.6 6.6M13.4 14.3c2.1 2.6 1.3 5.3-.6 6.6"/>',
  zones: '<circle cx="12" cy="6.5" r="3.4"/><circle cx="5.9" cy="17" r="3.4"/><circle cx="18.1" cy="17" r="3.4"/><path d="M10.3 9.5 7.6 14M13.7 9.5l2.7 4.5M9.3 17h5.4"/>',
  tdm: '<circle cx="8.5" cy="8" r="3"/><circle cx="16.5" cy="9" r="2.3"/><path d="M2.8 19.5c.5-4 2.7-6 5.7-6s5.2 2 5.7 6M16.8 14.2c2.5 0 4 1.7 4.4 4.8"/>',
  ctf: '<path d="M6 21V3.5M6 4.5h12.5l-3.3 4.2 3.3 4.3H6"/>',
  snd: '<circle cx="10" cy="14.5" r="6"/><path d="m14.3 10.2 2.2-2.2M16.5 8c1.2-2.4 2.7-1.2 4.5-3M7.3 13.2a3 3 0 0 1 2-1.8"/>',
  hardpoint: '<path d="M12 21c-4.5-4.6-6.7-7.8-6.7-10.9a6.7 6.7 0 0 1 13.4 0c0 3.1-2.2 6.3-6.7 10.9z"/><circle cx="12" cy="10" r="2.5"/>',
  kc: '<path d="M8 10.5h8V18a3 3 0 0 1-3 3h-2a3 3 0 0 1-3-3zM9.5 10.5C7 6 9.5 3 12 3s5 3 2.5 7.5M10.5 15h3M10.5 17.8h3"/>',
  gungame: '<path d="M3.5 20.5h4.5V16h4.5v-4.5H17V7h3.5M17 3.5 20.5 7 17 10.5"/>',
  snipers: '<circle cx="12" cy="12" r="8"/><path d="M12 4v6M12 14v6M4 12h6M14 12h6"/>',
  shotguns: '<path d="M5 21V7.5a3 3 0 0 1 6 0V21zM5 16.5h6M13 21V7.5a3 3 0 0 1 6 0V21zM13 16.5h6"/>',
  // perks
  scavenger: '<path d="M6 11a6 6 0 0 1 12 0v9.5H6zM9.3 5.5V3.3h5.4v2.2M9 20.5V15h6v5.5M9.5 10.5h5"/>',
  flak: '<path d="M12 3l7.5 2.8v5.7c0 4.8-3.2 7.8-7.5 9.5-4.3-1.7-7.5-4.7-7.5-9.5V5.8z"/><path d="M12 8v3.2M12 14v2.4M8.5 9.8l2 1.4M15.5 9.8l-2 1.4"/>',
  plate: '<path d="M8 3 5 6v14.5h14V6l-3-3a4 3.6 0 0 1-8 0zM8.5 12h7v5h-7z"/>',
  bandolier: '<path d="M4 20V10l2-4.5L8 10v10zM10 20V10l2-4.5 2 4.5v10zM16 20V10l2-4.5 2 4.5v10zM4 16.5h4M10 16.5h4M16 16.5h4"/>',
  deepmags: '<path d="M7.5 3h8.3l-.8 9 2.2 9H8.8l-2-9zM7.2 7h8.2M7.4 16h8.4"/>',
  marathon: '<path d="m5 5.5 6.5 6.5L5 18.5M12.5 5.5 19 12l-6.5 6.5"/>',
  fasthands: '<path d="M13.5 2.5 5 13.5h6l-1 8 8.5-11h-6z"/>',
  quickfix: '<path d="M9 3.5h6V9h5.5v6H15v5.5H9V15H3.5V9H9z"/>',
  silence: '<path d="M3.5 9.5v5h4l5 4.5V5l-5 4.5zM16 9.5l5 5M21 9.5l-5 5"/>',
  lightweight: '<path d="M20.5 3.5C12 4 7 8 7 14.5v2c7.5 0 12.5-4 13.5-13zM3.5 20.5 14 10M10 14h5.5"/>',
  rush: '<path d="M3 8.5h8M2 12h9M3 15.5h8M13.5 5.5 20.5 12l-7 6.5"/>',
  hardline: '<path d="M5 20v-5M12 20V10M19 20V4M2.5 9.5 9 5l0 0 3.5 1.5"/>',
  ghost: '<path d="M5 20.5V11a7 7 0 0 1 14 0v9.5l-2.3-2-2.4 2-2.3-2-2.3 2-2.4-2z"/><path d="M9.7 10.5v1.5M14.3 10.5v1.5"/>',
  quickdraw: '<circle cx="12" cy="12" r="5"/><path d="M12 2.5V7M12 17v4.5M2.5 12H7M17 12h4.5"/>',
  heart: '<path d="M12 20.3C6 15.8 3 12.7 3 9a4.9 4.9 0 0 1 9-2.6A4.9 4.9 0 0 1 21 9c0 3.7-3 6.8-9 11.3z"/>',
  adrenaline: '<path d="M12 20.3C6 15.8 3 12.7 3 9a4.9 4.9 0 0 1 9-2.6A4.9 4.9 0 0 1 21 9c0 3.7-3 6.8-9 11.3z"/><path d="M6.5 11.8h3l1.5-3 2 5.2 1.3-2.2h3.2"/>',
  headhunter: '<circle cx="12" cy="10.5" r="5"/><path d="M12 2.5v4M12 14.5v3M4 10.5h4M16 10.5h4M6.5 21c.8-2.3 2.7-3.5 5.5-3.5s4.7 1.2 5.5 3.5"/>',
  steady: '<path d="M4 6.5h16M12 6.5V13M12 13l-6 7.5M12 13l6 7.5M12 13v7.5M8 4v5M16 4v5"/>',
  smoke: '<path d="M7 18.5a4 4 0 0 1-.6-8A6 6 0 0 1 18 9.9a4.3 4.3 0 0 1-.4 8.6zM8.5 21.5h7"/>',
  flash: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4M5.3 5.3l2.8 2.8M15.9 15.9l2.8 2.8M18.7 5.3l-2.8 2.8M8.1 15.9l-2.8 2.8"/>',
  // settings
  Graphics: '<path d="M3 5h18v14H3zM3 16l5-5 4.5 4.5L15.5 13l5.5 5"/><circle cx="16" cy="9" r="1.5"/>',
  Display: '<path d="M3 4.5h18v12H3zM8 20h8M12 16.5V20"/>',
  Controls: '<path d="M12 3a5.5 5.5 0 0 1 5.5 5.5v7a5.5 5.5 0 0 1-11 0v-7A5.5 5.5 0 0 1 12 3zM12 6.5v3.5"/>',
  Controller: '<path d="M7 7h10a4.8 4.8 0 0 1 4.7 5.9l-1 4.3a2.6 2.6 0 0 1-4.4 1.2L14 16h-4l-2.3 2.4a2.6 2.6 0 0 1-4.4-1.2l-1-4.3A4.8 4.8 0 0 1 7 7zM8 9.8v3.4M6.3 11.5h3.4M15.5 10.5v0M17.5 12.5v0"/>',
  Touch: '<path d="M9 12.5v-7a1.5 1.5 0 0 1 3 0V11l5 1a2.5 2.5 0 0 1 2 2.7l-.6 4.1a2 2 0 0 1-2 1.7h-4.7a3 3 0 0 1-2.5-1.3l-3.6-5c-.8-1.3.8-2.6 1.9-1.6z"/>',
  Crosshair: '<path d="M12 3v6M12 15v6M3 12h6M15 12h6"/>',
  HUD: '<path d="M3 5h18v14H3zM6 8h4.5v3.5H6zM14 16h4.2M6 16h3"/>',
  'Weapon view': '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  Audio: '<path d="M3.5 9.5v5h4l5 4.5V5l-5 4.5zM16 9a4.2 4.2 0 0 1 0 6M18.5 6.5a7.8 7.8 0 0 1 0 11"/>',
  Players: '<circle cx="9" cy="8" r="3.2"/><path d="M3 19.5c.5-4 2.8-6 6-6s5.5 2 6 6M15 5.2a3 3 0 0 1 0 5.6M17.2 13.9c2 .6 3.3 2.3 3.8 5.1"/>',
  'How to play': '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.7 2.2c-.8.5-1.2 1-1.2 2M12 16.8v0"/>',
  Reset: '<path d="M20 12a8 8 0 1 1-2.4-5.7M20 3v4.5h-4.5"/>',
  // the rest
  lock: '<path d="M6 11h12v9.5H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3"/>',
  daily: '<path d="M4 5.5h16v15H4zM4 10h16M8 3v4M16 3v4M9 15.3l2.2 2.2 4-4"/>',
  event: '<path d="m12 3 2.6 5.7 6.2.7-4.6 4.2 1.3 6.1-5.5-3.1-5.5 3.1 1.3-6.1L3.2 9.4l6.2-.7z"/>',
  edit: '<path d="M4 20h4L19.5 8.5l-4-4L4 16zM13 7l4 4"/>',
  range: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".6"/>',
  lure: '<path d="M9 18.5V5.5l10-2v12.5"/><circle cx="6.5" cy="18.5" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
  coin: '<circle cx="12" cy="12" r="8.5"/><path d="M14.7 9.3C14 8.3 13 8 12 8c-1.5 0-2.7.7-2.7 2 0 2.8 5.4 1.2 5.4 4 0 1.3-1.2 2-2.7 2-1.2 0-2.3-.4-2.9-1.4M12 6.2V8M12 16v1.8"/>',
  hammer: '<path d="m13.5 10.5-9 9M11 8l5 5 2-2-1.5-1.5 3-1.5-4-4-1.5 3L12.5 5.5z"/>',
  box: '<path d="M4 9.5h16v10.5H4zM4 9.5 6 5h12l2 4.5M9.5 13.5a2.5 2.5 0 1 1 3.5 2.2c-.7.4-1 .7-1 1.3"/>',
  timer: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.7 1.7M9.5 3h5M12 3v3"/>',
  knife: '<path d="m4 20 5-5M8 12.5l3.5 3.5M9.5 14l9-10c1.3 3 .5 6.5-2 9l-3.5 3"/>',
  hand: '<path d="M8 12V6.5a1.5 1.5 0 0 1 3 0V11M11 10.5V5a1.5 1.5 0 0 1 3 0v6M14 11V6.5a1.5 1.5 0 0 1 3 0V15c0 3.5-2 6-5 6-2.5 0-3.8-1-5-3l-2.3-4a1.4 1.4 0 0 1 2.3-1.5L8 14"/>',
  burst: '<path d="m12 2.5 2.2 5.7 5.5-2.7-2.7 5.5 4.5 2.5-5.2 1.2.7 5.8-4.5-3.7-4.5 3.7.5-5.8-5.2-1.2L8 11 5.2 5.5l5 2.7z"/>',
  home: '<path d="M4 11.5 12 4.5l8 7M6.5 10v10h11V10M10 20v-5.5h4V20"/>',
  down: '<path d="m5 9 7 7 7-7"/>',
  gem: '<path d="M12 3.5 19 12l-7 8.5L5 12z"/>',
  alert: '<path d="M12 4 21 19.5H3zM12 10v4.5M12 17v0"/>',
  shield: '<path d="M12 3l7.5 2.8v5.7c0 4.8-3.2 7.8-7.5 9.5-4.3-1.7-7.5-4.7-7.5-9.5V5.8z"/>',
  door: '<path d="M6.5 20.5v-17h11v17M4 20.5h16M14 12v1"/>',
  one: '<circle cx="12" cy="12" r="8.5"/><path d="M10 9.5 12.3 8v8"/>',
  moon: '<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/>',
  head: '<circle cx="12" cy="10" r="7"/><path d="M9.5 9.5v0M14.5 9.5v0M9.3 12.5a3.5 3.5 0 0 0 5.4 0M8 21.5h8M12 17v4.5"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><path d="M12 12v0M12 1.5V6M12 18v4.5M1.5 12H6M18 12h4.5"/>',
  none: '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 12h7"/>',
  dice: '<path d="M4.5 4.5h15v15h-15zM8.5 8.5v0M15.5 8.5v0M12 12v0M8.5 15.5v0M15.5 15.5v0"/>',
  spark: '<path d="M12 2.5c.7 5.7 3.8 8.8 9.5 9.5-5.7.7-8.8 3.8-9.5 9.5-.7-5.7-3.8-8.8-9.5-9.5 5.7-.7 8.8-3.8 9.5-9.5z"/>',
  crown: '<path d="M4 18.5 3 7.5l5 4 4-6.5 4 6.5 5-4-1 11z"/>',
  flame: '<path d="M12 21.5c-4 0-6.5-2.7-6.5-6.3 0-4.2 4-6 4.5-12.7 3.5 1.7 5.3 4.5 5.3 7.5 1-.5 1.5-1.3 1.7-2.5 1.2 2 1.5 4.5 1.5 6.7 0 4.3-2.5 7.3-6.5 7.3z"/>',
  snow: '<path d="M12 2.5v19M3.8 7.2l16.4 9.6M20.2 7.2 3.8 16.8M9.5 4 12 6.5 14.5 4M9.5 20l2.5-2.5 2.5 2.5"/>',
  soul: '<path d="M12 3v18M6.5 8.5h11"/>',
  skull: '<path d="M12 3a7.5 7.5 0 0 0-4.5 13.5V20h9v-3.5A7.5 7.5 0 0 0 12 3z"/><circle cx="9.2" cy="11" r="1.5"/><circle cx="14.8" cy="11" r="1.5"/>',
  frag: '<circle cx="11" cy="14.5" r="6.2"/><path d="M9 8.5V5.5h4v3M13 6h3.5l2.5 3.5M9 5.5 7.5 3.5"/>'
};
export const icon = (id, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[id] || ''}</svg>`;

// the text signs the game uses as names for pictures
const SIGNS = { '✹': 'frag', '✸': 'burst', '⚑': 'ctf', '⌂': 'home', '◆': 'hardpoint', '▼': 'down', '▾': 'down', '✚': 'quickfix', '★': 'event', '⚒': 'hammer', '♦': 'gem', '◎': 'target', '⟲': 'Reset', '▲': 'alert', '➤': 'marathon', '⛨': 'shield', '♥': 'heart', '▯': 'door', '▤': 'hammer', '①': 'one', '↻': 'Reset', '⫼': 'bandolier', '✦': 'spark', '☠': 'skull', '▮▮▮': 'bandolier', '▮▮': 'bandolier', '✇': 'lure', '♛': 'crown', '♨': 'flame', '❄': 'snow', '✝': 'soul', '◌': 'ghost', '◉': 'target', '?': 'box' };
export const sign = (text) => (SIGNS[text] ? icon(SIGNS[text]) : String(text ?? '').replace(/[&<>]/g, ''));
// a line of text in which the odd sign (a hand, a burst, a flag) becomes a picture
export const signs = (text) => String(text ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]).replace(/[✋✸⚑]/g, (c) => icon(c === '✋' ? 'hand' : SIGNS[c]));
export const hasIcon = (id) => !!P[id];

const BY_NAME = new Map(Object.values(GUNS).map((g) => [g.name, g.id]));
// full addresses, because the style sheet that shows them lives in another folder
export const at = (path) => new URL(path, document.baseURI).href;
export const gunPic = (id) => at(`guns/${id}.webp`);
// the outline of a gun in the colour of the text around it
export const gunShape = (id) => `<i class="gun-shape" style="--gun:url(${gunPic(id)})"></i>`;
export const gunIdOf = (name) => BY_NAME.get(name) || null;

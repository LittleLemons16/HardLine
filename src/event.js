// Weekend events: from Friday noon to Monday noon (UTC) one odd mix of a mode and a wild card, with a camo you can only win then.
import { MODES } from './modes.js';
import { WILD } from './wildcards.js';
import { MAP_INFO, ZMAPS } from './mapinfo.js';
import { CAMOS } from './weapondata.js';
import { at } from './icons.js';

const WEEK = 6048e5, OPEN = 2592e5, FIRST = Date.UTC(2026, 0, 2, 12);
const LIST = [
  { id: 'moonline', name: 'Moon Line', mode: 'line', wild: 'moon', camo: 'moondust', text: 'Push the line in low gravity.' },
  { id: 'bigheads', name: 'Big Head Bash', mode: 'tdm', wild: 'heads', camo: 'bubblegum', text: 'Everyone has a giant head. You know what to do.' },
  { id: 'boomtown', name: 'Boom Town', mode: 'hardpoint', wild: 'boom', camo: 'blueblaze', text: 'Hold the zone while every bullet explodes.' },
  { id: 'fastlane', name: 'Fast Lane', mode: 'gungame', wild: 'turbo', camo: 'racer', text: 'Race up the gun ladder at double speed.' },
  { id: 'lucky', name: 'Lucky Dip', mode: 'kc', wild: 'grab', camo: 'confetti', text: 'Every kill hands you another gun. Do not forget the tags.' },
  { id: 'owls', name: 'Night Owls', mode: 'snipers', wild: 'sharp', camo: 'nightowl', text: 'Sniper rifles only, and only heads count.' }
];
export const EVENT_CAMOS = Object.fromEntries(LIST.map((e) => [e.camo, e]));
// [kills, xp, camo?]
export const EVENT_GOALS = [[15, 1000], [40, 0, true], [100, 4000]];
export function eventNow(t = Date.now()) { const n = Math.floor((t - FIRST) / WEEK), start = FIRST + n * WEEK, live = t < start + OPEN, k = live ? n : n + 1; return { ...LIST[((k % LIST.length) + LIST.length) % LIST.length], key: k, live, left: live ? start + OPEN - t : start + WEEK - t }; }
export const spanText = (ms) => { const h = Math.floor(ms / 36e5), m = Math.max(1, Math.floor((ms % 36e5) / 6e4)); return h >= 48 ? `${Math.floor(h / 24)} days` : h ? `${h} h ${m} min` : `${m} min`; };
export const eventRecord = (d, e = eventNow()) => (d.ev && d.ev.k === e.key ? d.ev : { k: e.key, n: 0 });
export const hasCamo = (d, id) => Array.isArray(d.evc) && d.evc.includes(id);
// two devices: whichever got further
export const mergeEvents = (a, b) => ({ ev: !a.ev || !b.ev ? a.ev || b.ev : a.ev.k !== b.ev.k ? (a.ev.k > b.ev.k ? a.ev : b.ev) : a.ev.n > b.ev.n ? a.ev : b.ev, evc: [...new Set([...(a.evc || []), ...(b.evc || [])])], wk: !a.wk || !b.wk ? a.wk || b.wk : a.wk.k !== b.wk.k ? (a.wk.k > b.wk.k ? a.wk : b.wk) : { k: a.wk.k, xp: Math.max(a.wk.xp, b.wk.xp), ...(a.wk.paid || b.wk.paid ? { paid: 1 } : {}) } });

// what the next event match is played on: any map you like, a different one each time
export function eventSetup(game) {
  const e = eventNow(), l = Object.keys(MAP_INFO).filter((m) => !ZMAPS[m] && !MAP_INFO[m].giant && m !== game.lastEventMap && MAP_INFO[m].max >= 6 && !(e.mode === 'snipers' && m === 'killhouse')), map = l[(Math.random() * l.length) | 0]; game.lastEventMap = map;
  return { event: e.name, map, mode: e.mode, wild: e.wild, teamSize: 6, scoreLimit: 30 };
}
// a kill while this weekend's mix is being played, alone or online
export function eventKill(game) {
  const e = eventNow(); if (!e.live || game.noXp || game.modeId !== e.mode || game.wild.id !== e.wild) return; const d = game.profile.data, r = { ...eventRecord(d, e) }; r.n++; d.ev = r;
  for (const [need, xp, camo] of EVENT_GOALS) { if (r.n !== need) continue; if (camo) { d.evc = [...new Set([...(d.evc || []), e.camo])]; game.hud.notify('EVENT CAMO WON', `${CAMOS[e.camo].name}, for every gun you own`, 4, 'streak'); game.audio.power(); } else { game.awardXp(xp); game.hud.notify('EVENT GOAL REACHED', `+${xp.toLocaleString()} XP`, 3, 'streak'); } game.profile.save(); }
}

const swatch = (id) => { const c = CAMOS[id].colors; return `linear-gradient(135deg, ${c.map((x, i) => `${x} ${(i / c.length) * 100}%, ${x} ${((i + 1) / c.length) * 100}%`).join(', ')})`; };
export const eventPic = (e) => at(`maps/${{ line: 'oldtown', tdm: 'resort', hardpoint: 'city', gungame: 'killhouse', kc: 'dock', snipers: 'whiteout' }[e.mode]}.jpg`);
export function renderEvent(ui, el) {
  const g = ui.game, e = eventNow(), r = eventRecord(g.profile.data, e), card = WILD[e.wild], own = (g.profile.data.evc || []).filter((id) => EVENT_CAMOS[id]);
  const html = `<div class="dc ev panel" style="--pic:url(${eventPic(e)})"><div class="dc-main"><span class="dc-day">Weekend event <em>${e.live ? `ends in ${spanText(e.left)}` : `starts in ${spanText(e.left)}`}</em></span><h1>${e.name}</h1>
      <div class="dc-kit"><span><small>Mode</small><b>${MODES[e.mode].name}</b></span><span class="wc"><small>Wild card</small><b>${card.name}</b></span></div><p>${e.text} A new map every match. ${e.live ? 'Online rooms with the same mode and card count too.' : 'Every event runs from Friday to Monday.'}</p>
      <button id="ev-go" class="primary-btn go" ${e.live ? '' : 'disabled'}>${e.live ? 'Play' : 'Opens soon'}</button></div></div>
    <div class="cols"><div class="panel"><h2>Goals <span class="note">${r.n} kill${r.n === 1 ? '' : 's'} so far</span></h2>${EVENT_GOALS.map(([n, xp, camo]) => `<div class="ev-goal${r.n >= n ? ' got' : ''}">${camo ? `<i style="background:${swatch(e.camo)}"></i>` : `<i class="x">XP</i>`}<div><b>${camo ? `${CAMOS[e.camo].name} camo` : `+${xp.toLocaleString()} XP`}</b><div class="xp"><i style="width:${Math.min(100, (r.n / n) * 100)}%"></i></div></div><span>${r.n >= n ? 'Done' : `${r.n} of ${n}`}</span></div>`).join('')}</div>
    <div class="panel"><h2>Event camos <span class="note">${own.length} of ${LIST.length}</span></h2><p class="hint">Win one and you can put it on every gun. Each event comes back every ${LIST.length} weeks.</p><div class="ev-camos">${LIST.map((q) => `<div class="${own.includes(q.camo) ? 'got' : ''}"><i style="background:${swatch(q.camo)}"></i><b>${CAMOS[q.camo].name}</b><span>${own.includes(q.camo) ? 'Won' : q.name}</span></div>`).join('')}</div></div></div>`;
  if (el._html === html) return; el._html = html; el.innerHTML = html; el.querySelector('#ev-go').addEventListener('click', () => { ui.click(); g.startEvent(); });
}
export const eventLine = () => { const e = eventNow(); return [e.live ? `Weekend event: ${e.name}` : `Next event: ${e.name}`, e.live ? `${e.text} Ends in ${spanText(e.left)}.` : `${MODES[e.mode].name} with ${WILD[e.wild].name}. Starts in ${spanText(e.left)}.`]; };

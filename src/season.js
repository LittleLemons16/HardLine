// Season rewards: a free row of thirty tiers that fills up with the XP you earn anyway. A new theme starts every month (UTC),
// and the three themes take turns, so anything you miss comes back later. What you win is yours for good.
import { CAMOS } from './weapondata.js';
import { EMOTES } from './emotes.js';
import { BADGES, CARDS, badge, cardPic, cardCss, myBadges, myCards, lookOfMine, wear, has } from './looks.js';
import { at, icon } from './icons.js';

export const TIERS = 30, STEP = 2500, AGAIN = 750;
const FIRST = 2026 * 12 + 12; // January 2027; the first one started a little before that
const C = (id) => ['camo', id], B = (id) => ['badge', id], N = (id) => ['card', id], E = (id) => ['emote', id], X = (n) => ['xp', n];
// what each theme gives, from the first tier to the last
export const THEMES = [
  { id: 'cold', name: 'Cold Front', map: 'whiteout', color: '#8fdcff', row: [B('snow'), N('frost'), C('snowfall'), X(500), B('peak'), X(750), N('range'), X(750), C('frostbite'), X(1000), E('bow'), B('fox'), X(1000), N('cabin'), C('glacier'), X(1250), B('axe'), X(1250), X(1250), N('icefall'), X(1500), C('icebreaker'), X(1500), E('flex'), B('north'), X(1750), X(1750), N('lights'), X(2500), C('coldfire')] },
  { id: 'neon', name: 'Night Market', map: 'city', color: '#ff7ad1', row: [B('lantern'), N('skyline'), C('blossom'), X(500), B('bolt'), X(750), N('rain'), X(750), C('arcade'), X(1000), E('robot'), B('five'), X(1000), N('board'), C('nightrain'), X(1250), B('skull'), X(1250), X(1250), N('marquee'), X(1500), C('lasertag'), X(1500), E('groove'), B('crown'), X(1750), X(1750), N('retro'), X(2500), C('overdrive')] },
  { id: 'canyon', name: 'High Noon', map: 'oldtown', color: '#ffb35c', row: [B('cactus'), N('dunes'), C('dustdevil'), X(500), B('shoe'), X(750), N('mesa'), X(750), C('redrock'), X(1000), X(2000), B('noon'), X(1000), N('plaid'), C('turquoise'), X(1250), B('snake'), X(1250), X(1250), N('sunburst'), X(1500), C('rattler'), X(1500), E('guitar'), B('law'), X(1750), X(1750), N('dusk'), X(2500), C('goldrush')] }
];
const num = (n) => Math.round(+n || 0).toLocaleString(), $ = (id) => document.getElementById(id);

export function seasonNow(t = Date.now()) { const d = new Date(t), m = Math.max(FIRST, d.getUTCFullYear() * 12 + d.getUTCMonth()); return { key: `${Math.floor(m / 12)}-${String((m % 12) + 1).padStart(2, '0')}`, theme: THEMES[(m - FIRST) % THEMES.length], left: Date.UTC(Math.floor(m / 12), (m % 12) + 1, 1) - t }; }
// x: XP earned this season, c: tiers handed out
export function seasonRecord(d) { const k = seasonNow().key; return d.ss && d.ss.k === k ? d.ss : (d.ss = { k, x: 0, c: 0 }); }
export const seasonTier = (r) => Math.min(TIERS, Math.floor(r.x / STEP));
export const mergeSeason = (a, b) => ({ items: [...new Set([...(a.items || []), ...(b.items || [])])], ss: !a.ss || !b.ss ? a.ss || b.ss : a.ss.k !== b.ss.k ? (a.ss.k > b.ss.k ? a.ss : b.ss) : { k: a.ss.k, x: Math.max(a.ss.x, b.ss.x), c: Math.max(a.ss.c, b.ss.c) } });

const KIND = { camo: 'Camo', badge: 'Badge', card: 'Name card', emote: 'Emote', xp: 'XP' };
const nameOf = ([k, id]) => (k === 'camo' ? CAMOS[id].name : k === 'badge' ? BADGES[id][0] : k === 'card' ? CARDS[id][0] : k === 'emote' ? EMOTES[id].name : `+${num(id)}`), say = (q) => `${nameOf(q)} ${KIND[q[0]].toLowerCase()}`.replace(' xp', ' XP');
const owns = (d, [k, id]) => (k === 'camo' ? (d.evc || []).includes(id) : k === 'xp' ? false : has(d, { badge: 'b-', card: 'n-', emote: 'e-' }[k] + id));
// hands out one reward; XP from here does not count for the season
function give(game, q) {
  const d = game.profile.data, [k, id] = q; if (k === 'xp') { game.awardXp(id, true); return say(q); } if (owns(d, q)) { game.awardXp(AGAIN, true); return `+${num(AGAIN)} XP`; }
  if (k === 'camo') d.evc = [...(d.evc || []), id]; else d.items = [...(d.items || []), { badge: 'b-', card: 'n-', emote: 'e-' }[k] + id]; if (k === 'badge' && !lookOfMine(d).b) wear(game, { b: id }); if (k === 'card' && !lookOfMine(d).c) wear(game, { c: id }); return say(q);
}
export function noteSeason(game, xp) {
  const r = seasonRecord(game.profile.data), T = seasonNow().theme; r.x += Math.max(0, xp); const to = seasonTier(r), won = []; while (r.c < to) won.push(give(game, T.row[r.c++])); if (!won.length) return;
  (game.seasonWon ||= []).push(...won); if (game.state === 'playing') { game.hud.notify(`${T.name.toUpperCase()} TIER ${to}`, won.join(', '), 3.4, 'streak'); game.audio.radio(); }
}

// ---------------------------------------------------------------- pictures and pages
const swatch = (id) => { const c = CAMOS[id].colors; return `linear-gradient(135deg, ${c.map((x, i) => `${x} ${(i / c.length) * 100}%, ${x} ${((i + 1) / c.length) * 100}%`).join(', ')})`; };
const picture = ([k, id]) => (k === 'camo' ? `<i class="ss-camo" data-camo="${id}" style="background:${swatch(id)}"></i>` : k === 'badge' ? badge(id, 58) : k === 'card' ? `<i class="ss-card" style='background:${cardPic(id)} center/cover'></i>` : k === 'emote' ? `<i class="ss-em">${icon('emote')}</i>` : `<i class="ss-xp">XP</i>`);
export const seasonLine = (d) => { const s = seasonNow(), r = seasonRecord(d), t = seasonTier(r); return { s, r, t, name: s.theme.name, k: t >= TIERS ? 1 : (r.x % STEP) / STEP, next: s.theme.row[t], text: t >= TIERS ? 'All tiers done' : `Tier ${t} of ${TIERS}` }; };
export const daysLeft = (ms) => { const n = Math.max(1, Math.ceil(ms / 864e5)); return `${n} day${n > 1 ? 's' : ''} left`; };
export function renderSeason(ui, el) {
  const g = ui.game, d = g.profile.data, L = seasonLine(d), T = L.s.theme, l = lookOfMine(d), Bs = myBadges(d), Cs = myCards(d);
  const cell = (q, i) => `<div class="ss-cell k-${q[0]}${i < L.t ? ' got' : i === L.t ? ' now' : ''}"><small>${i + 1}</small><div>${picture(q)}</div><b>${nameOf(q)}</b><span>${i < L.t ? '✓ Yours' : owns(d, q) ? `Owned, +${num(AGAIN)} XP` : KIND[q[0]]}</span></div>`;
  const html = `<div class="ss-hero panel" style="--pic:url(${at(`maps/${T.map}.jpg`)});--tone:${T.color}"><div><small>Season rewards, ${daysLeft(L.s.left)}</small><h1>${T.name}</h1><div class="xp"><i style="width:${L.k * 100}%"></i></div><p><b>${L.text}</b>${L.next ? `<span>${num(STEP - (L.r.x % STEP))} XP to ${say(L.next)}</span>` : '<span>You have everything from this season</span>'}</p></div></div>
    <div class="panel ss-wrap"><h2>Rewards <span class="note">free, for the XP you earn in any mode</span></h2><div class="ss-track">${T.row.map(cell).join('')}</div></div>
    <div class="cols"><div class="panel"><h2>Your badge</h2><div class="ss-pick b">${['', ...Bs].map((id) => `<button data-b="${id}" class="${id === l.b ? 'on' : ''}">${id ? badge(id, 52) : '<i class="ss-none"></i>'}<span>${id ? BADGES[id][0] : 'None'}</span></button>`).join('')}</div></div>
    <div class="panel"><h2>Your name card</h2><div class="ss-pick c">${['', ...Cs].map((id) => `<button data-c="${id}" class="${id === l.c ? 'on' : ''}"><i style='${id ? `background:${cardPic(id)} center/cover` : ''}'></i><span>${id ? CARDS[id][0] : 'None'}</span></button>`).join('')}</div><p class="hint">Others see both in rooms, in their friends list and when you get them.</p></div></div>`;
  if (el._html === html) return; const x = el.querySelector('.ss-track')?.scrollLeft; el._html = html; el.innerHTML = html;
  const tr = el.querySelector('.ss-track'), cur = tr.children[Math.min(TIERS - 1, L.t)]; tr.scrollLeft = x ?? Math.max(0, cur.offsetLeft - tr.offsetLeft - tr.clientWidth * 0.3);
  el.querySelectorAll('[data-b],[data-c]').forEach((b) => b.addEventListener('click', () => { ui.click(); wear(g, 'b' in b.dataset ? { b: b.dataset.b } : { c: b.dataset.c }); renderSeason(ui, el); }));
}
// the button on the title page and on the Play page
export function seasonButton(d) { const L = seasonLine(d); return `${icon('season')}<b>${L.name}</b><span>${L.text}, ${daysLeft(L.s.left)}</span><u><i style="width:${L.k * 100}%;background:${L.s.theme.color}"></i></u>`; }
// what the last match did for it, on the results page
export function seasonResult(game, from) { const L = seasonLine(game.profile.data), won = game.seasonWon || []; game.seasonWon = []; return `<div class="ss-res" style="--tone:${L.s.theme.color}">${icon('season')}<div><b>${L.name}${L.t > from ? `, tier ${from} to ${L.t}` : `, tier ${L.t}`}</b><div class="xp"><i style="width:${L.k * 100}%"></i></div>${won.length ? `<small>Won: ${won.join(', ')}</small>` : ''}</div></div>`; }
export { cardCss, badge };

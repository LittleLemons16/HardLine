// Ranked: 5 against 5 with fixed rules. Winning moves you up from Bronze to Hardline. A season is one calendar month (UTC).
import { MODES } from './modes.js';
import { MAP_INFO, ZMAPS } from './mapinfo.js';
import { CAMOS } from './weapondata.js';

export const TIERS = [['Bronze', '#c98350', '#6d3f20'], ['Silver', '#c3ced9', '#5f6b77'], ['Gold', '#ffcb45', '#8a5f0c'], ['Platinum', '#62dccb', '#17695f'], ['Diamond', '#84bdff', '#27529a'], ['Elite', '#cb93ff', '#5b2b94'], ['Hardline', '#ff6350', '#8a1c10']];
const STEP = 100, TOP = 6, ROMAN = ['III', 'II', 'I'], BOTS = ['recruit', 'regular', 'regular', 'skilled', 'skilled', 'veteran', 'veteran'], PLAY = ['tdm', 'hardpoint', 'kc', 'line'], KEY = 'hardline-ranked-open';
const CAMO = ['aurora', 'ember', 'jade', 'stormglass', 'royal', 'solar'], FIRST = 2026 * 12 + 11;
// [tier, xp, camo?]
export const RANK_REWARDS = [[1, 2000], [2, 0, 'season'], [3, 6000], [4, 10000], [6, 0, 'frontrunner']];
const $ = (id) => document.getElementById(id), num = (n) => Math.round(+n || 0).toLocaleString(), esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function season(t = Date.now()) { const d = new Date(t), m = d.getUTCFullYear() * 12 + d.getUTCMonth(), n = m - FIRST; return { key: d.toISOString().slice(0, 7), n: n + 1, camo: CAMO[((n % CAMO.length) + CAMO.length) % CAMO.length], left: Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1) - t }; }
export const seasonOf = (key) => { const [y, m] = String(key).split('-').map(Number); return y * 12 + m - 1 - FIRST + 1; };
export const tierOf = (p) => Math.min(TOP, Math.max(0, Math.floor(p / (STEP * 3)))), stepOf = (p) => (tierOf(p) === TOP ? 0 : Math.floor((p % (STEP * 3)) / STEP));
export const rankOf = (p) => TIERS[tierOf(p)][0] + (tierOf(p) === TOP ? '' : ' ' + ROMAN[stepOf(p)]);
// this month's record; a new month starts you at half of what you had
export function rankRecord(d) {
  const k = season().key, r = d.rk; if (r && r.k === k) return r; const p = r ? Math.floor((r.p || 0) / 2 / STEP) * STEP : 0;
  return (d.rk = { k, p, top: p, w: 0, l: 0, got: [], ...(r ? { last: { k: r.k, p: r.top || r.p || 0 } } : {}) });
}
export const mergeRanked = (a, b) => ({ rk: !a.rk || !b.rk ? a.rk || b.rk : a.rk.k !== b.rk.k ? (a.rk.k > b.rk.k ? a.rk : b.rk) : (a.rk.w || 0) + (a.rk.l || 0) >= (b.rk.w || 0) + (b.rk.l || 0) ? a.rk : b.rk });
export const rankCard = (d) => { const r = rankRecord(d); return { rs: r.w + r.l ? r.k : '', rp: r.p }; };

// ---------------------------------------------------------------- a match
export function rankedSetup(game) {
  const t = tierOf(rankRecord(game.profile.data).p), was = game.lastRanked || [], maps = Object.keys(MAP_INFO).filter((m) => !ZMAPS[m] && !MAP_INFO[m].giant && m !== was[0] && MAP_INFO[m].max >= 5), modes = PLAY.filter((m) => m !== was[1]), map = maps[(Math.random() * maps.length) | 0], mode = modes[(Math.random() * modes.length) | 0]; game.lastRanked = [map, mode];
  return { ranked: true, map, mode, wild: 'none', teamSize: 5, scoreLimit: 30, difficulty: BOTS[t], allies: t === TOP ? 'skilled' : BOTS[t] };
}
// what a match is worth: more for playing well, and losing hurts more the higher you are
export function points(p, win, draw, st) { const t = tierOf(p), kd = (st.kills + 1) / (st.deaths + 1), play = Math.max(0, Math.min(1, Math.log2(kd) / 2 + 0.35)); return draw ? 5 : win ? Math.round(26 - t + play * 14) : -Math.round(Math.max(3, 9 + t * 3 - play * 8)); }
const LEFT = { kills: 0, deaths: 9 };
export const begin = () => { try { localStorage.setItem(KEY, season().key); } catch (e) { /* private window */ } };
export const isOpen = () => { try { return localStorage.getItem(KEY) === season().key; } catch (e) { return false; } };
const close = () => { try { localStorage.removeItem(KEY); } catch (e) { /* private window */ } };
// adds a finished match and hands out what it won
export function settle(game, win, draw, st = LEFT) {
  if (!isOpen()) return null; close(); const d = game.profile.data, r = rankRecord(d), from = r.p, floor = tierOf(r.top) * STEP * 3; if (!draw) r[win ? 'w' : 'l']++; r.p = Math.max(floor, from + points(from, win, draw, st)); r.top = Math.max(r.top || 0, r.p); const won = [];
  for (const [t, xp, camo] of RANK_REWARDS) { if (tierOf(r.top) < t || r.got.includes(t)) continue; r.got.push(t); if (camo) { const id = camo === 'season' ? season().camo : camo; if (!(d.evc || []).includes(id)) { d.evc = [...(d.evc || []), id]; won.push(CAMOS[id].name + ' camo'); } } else { game.awardXp(xp); won.push(`+${num(xp)} XP`); } }
  game.profile.save(); if (game.account) { game.account.publishPlayer(); game.account.markDirty(); } return { from, to: r.p, won, up: r.p > from && rankOf(r.p) !== rankOf(from), down: r.p < from && rankOf(r.p) !== rankOf(from) };
}

// ---------------------------------------------------------------- pictures and pages
// a six-sided badge: one to three chevrons, or a star at the very top
export function emblem(p, size = 64) {
  const t = tierOf(p), [, hi, lo] = TIERS[t], id = 'rk' + t, chev = (y) => `<path d="M19 ${y}l13-8 13 8" fill="none" stroke="#fff" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>`, n = stepOf(p) + 1;
  const mark = t === TOP ? '<path d="m32 17 4.5 9.300 10.200 1.400-7.5 7.100 1.900 10.200L32 40l-9.100 5 1.900-10.200-7.500-7.100 10.200-1.400z" fill="#fff"/>' : Array.from({ length: n }, (_, i) => chev(36 + (n - 1) * 4.5 - i * 9)).join('');
  return `<svg class="emblem" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${hi}"/><stop offset="1" stop-color="${lo}"/></linearGradient></defs><path d="M32 2 58 17v30L32 62 6 47V17z" fill="${lo}"/><path d="M32 5.5 55 18.800v26.400L32 58.5 9 45.200V18.800z" fill="url(#${id})"/><path d="M32 5.5 55 18.800v13.200L9 32V18.800z" fill="#fff" opacity="0.13"/>${mark}</svg>`;
}
const bar = (p) => (tierOf(p) === TOP ? 100 : p % STEP);
export function rankLine(d) { const r = rankRecord(d), s = season(); return [`Ranked: ${rankOf(r.p)}`, `Season ${s.n} ends in ${Math.max(1, Math.ceil(s.left / 864e5))} days`]; }

const board = { at: 0, rows: [], k: '' };
export async function fetchBoard(game) {
  const a = game.account, k = season().key; if (!a || !a.cloudAvailable || (board.k === k && Date.now() - board.at < 12e4)) return; board.at = Date.now(); board.k = k;
  try { const s = await a.db.collection('players').where('rs', '==', k).limit(400).get(); board.rows = s.docs.map((d) => d.data()).filter((p) => p.uid !== a.uid && p.name && p.rp >= 0 && p.rp < 1e5).map((p) => ({ name: String(p.name).slice(0, 14), p: +p.rp })); } catch (e) { board.at = Date.now() - 1e5; } const ui = game.ui; if (ui.showing('ranked')) renderRanked(ui, $('tab-ranked'));
}
export function renderRanked(ui, el) {
  const g = ui.game, d = g.profile.data, r = rankRecord(d), s = season(), a = g.account, t = tierOf(r.p), next = t === TOP ? '' : rankOf((Math.floor(r.p / STEP) + 1) * STEP), sw = (id) => { const c = CAMOS[id].colors; return `linear-gradient(135deg, ${c.map((x, i) => `${x} ${(i / c.length) * 100}%, ${x} ${((i + 1) / c.length) * 100}%`).join(', ')})`; };
  const rows = [...board.rows]; if (r.w + r.l) rows.push({ name: (a && a.name) || 'You', p: r.p, me: true }); rows.sort((x, y) => y.p - x.p); const at = rows.findIndex((q) => q.me);
  const row = (q, i) => `<div class="${q.me ? 'mine' : ''}"><i>${i + 1}</i>${emblem(q.p, 26)}<b>${esc(q.name)} <small>${rankOf(q.p)}</small></b><span>${num(q.p)}</span></div>`;
  const html = `<div class="rk-hero panel">${emblem(r.p, 132)}<div class="rk-now"><small>Season ${s.n}, ${Math.max(1, Math.ceil(s.left / 864e5))} days left</small><h1>${rankOf(r.p)}</h1><div class="xp"><i style="width:${bar(r.p)}%;background:${TIERS[t][1]}"></i></div><p>${next ? `${STEP - (r.p % STEP)} points to ${next}` : `${num(r.p)} points`}<span>${r.w} won, ${r.l} lost</span></p></div>
      <div class="rk-go"><button id="rk-go" class="primary-btn go">Play ranked</button><p>5 vs 5 on a random map and mode. The bots get better as you climb. Leaving counts as a loss.</p></div></div>
    <div class="cols"><div class="panel"><h2>Rewards this season</h2><div class="rk-rew">${RANK_REWARDS.map(([q, xp, camo]) => { const id = camo === 'season' ? s.camo : camo, got = r.got.includes(q); return `<div class="${got ? 'got' : ''}">${emblem(q * STEP * 3, 40)}<div><b>${camo ? CAMOS[id].name + ' camo' : `+${num(xp)} XP`}</b><span>Reach ${TIERS[q][0]}</span></div>${camo ? `<i style="background:${sw(id)}"></i>` : ''}<em>${got ? 'Yours' : ''}</em></div>`; }).join('')}</div>${r.last ? `<p class="hint">Last season you reached ${rankOf(r.last.p)}.</p>` : ''}</div>
    <div class="panel"><h2>Leaderboard</h2>${rows.length ? `<div class="dc-board rk-board">${rows.slice(0, 15).map(row).join('')}${at >= 15 ? row(rows[at], at) : ''}</div>` : `<p class="hint">${a && a.cloudAvailable ? 'Nobody is on the board yet this season.' : 'Go online to see the best players.'}</p>`}</div></div>`;
  if (el._html === html) return; el._html = html; el.innerHTML = html; $('rk-go').onclick = () => { ui.click(); g.startRanked(); };
}
// the bar on the results screen
export function rankResult(m) {
  if (!m) return ''; const n = m.to - m.from, t = tierOf(m.to); return `${emblem(m.to, 58)}<div><b>${m.up ? 'Promoted to ' : m.down ? 'Down to ' : ''}${rankOf(m.to)}</b><div class="gl-bar"><i style="width:${bar(m.to)}%;background:${TIERS[t][1]}"></i></div>${m.won.length ? `<small>Won: ${m.won.join(', ')}</small>` : `<small>${t === TOP ? num(m.to) + ' points' : `${STEP - (m.to % STEP)} points to ${rankOf((Math.floor(m.to / STEP) + 1) * STEP)}`}</small>`}</div><em class="${n < 0 ? 'bad' : ''}">${n > 0 ? '+' : ''}${n}</em>`;
}

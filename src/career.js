// The Career page: challenges, prestige and your numbers. Also the friends leaderboard.
import { GUNS } from './weapondata.js';
import { plan, record, board, msLeft, MEDALS, MEDAL_XP } from './daily.js';
import { WILD } from './wildcards.js';
import { renderClips } from './highlights.js';
import { MAP_NAMES } from './mapinfo.js';
import { at } from './icons.js';
import { MAX_LEVEL, MAX_PRESTIGE, rankName, prestigeBadge, favouriteGun, kdOf } from './progression.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (n) => Math.round(+n || 0).toLocaleString(), left = (ms) => { const h = Math.max(1, Math.ceil(ms / 36e5)); return h > 48 ? `${Math.ceil(h / 24)} days left` : `${h} hour${h > 1 ? 's' : ''} left`; };

const ring = (k, big, small, cls = '') => `<div class="ring ${cls}"><svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="35"/><circle class="v" cx="40" cy="40" r="35" pathLength="100" stroke-dasharray="${Math.max(0, Math.min(100, k * 100)).toFixed(1)} 100"/></svg><div><b>${big}</b>${small ? `<span>${small}</span>` : ''}</div></div>`;

export function renderCareer(ui, el) {
  const g = ui.game, pr = g.profile, d = pr.data, L = g.challenges.list(), now = new Date(), night = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1), week = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 7 - ((now.getDay() + 6) % 7));
  const row = (c) => `<div class="ch-card${c.done ? ' done' : ''}">${ring(c.have / c.goal, c.done ? '✓' : `${Math.floor((c.have / c.goal) * 100)}<small>%</small>`, '', 'sm')}<div><b>${c.text}</b><span>${c.done ? 'Finished' : `${num(c.have)} of ${num(c.goal)}`}</span></div><em>+${c.xp.toLocaleString()} XP</em></div>`;
  const p = d.prestige || 0, can = pr.level >= MAX_LEVEL && p < MAX_PRESTIGE, guns = Object.entries(d.gunKills || {}).filter(([id]) => GUNS[id]).sort((a, b) => b[1] - a[1]).slice(0, 5), top = guns.length ? guns[0][1] : 1, s = (k, v) => `<div><b>${v}</b><span>${k}</span></div>`, inf = pr.info, pct = (a, b) => (b ? Math.round((a / b) * 100) : 0), kd = d.kdKills ? kdOf(d) : 0, name = (g.account && g.account.name) || 'Guest';
  el.innerHTML = `<div class="cr-hero panel">
      ${ring(inf.need ? inf.into / inf.need : 1, pr.level, 'Level', 'lv')}
      <div class="cr-who"><h2>${prestigeBadge(p)}${esc(name)}</h2><p>${rankName(pr.level)} ${ui.skillTag(g.skill.rank)}</p><p class="cr-xp">${inf.need ? `${num(inf.need - inf.into)} XP to level ${pr.level + 1}` : 'Highest level reached'}</p></div>
      <div class="cr-pz"><div class="cr-medals">${Array.from({ length: MAX_PRESTIGE }, (_, i) => prestigeBadge(i + 1).replace('class="pz', `class="pz${i < p ? '' : ' off'}`)).join('')}</div><p>${p >= MAX_PRESTIGE ? 'You have reached the highest prestige there is.' : `At level ${MAX_LEVEL} you can prestige: start again from level 1 for a new badge. Kills, attachments, camos and stats stay. Guns, maps and perks unlock again.`}</p>
      ${p >= MAX_PRESTIGE ? '' : `<button id="pz-go" class="${can ? 'primary-btn' : 'ghost-btn'}" ${can ? '' : 'disabled'}>${ui.pzAsk ? 'Yes, start again from level 1' : can ? `Go to Prestige ${p + 1}` : `Prestige opens at level ${MAX_LEVEL}`}</button>`}</div></div>
    <div class="cols"><div class="panel"><h2>Today <span class="note">${left(night - now)}</span></h2><div class="ch-list">${L.day.map(row).join('')}</div><h2 class="gap">This week <span class="note">${left(week - now)}</span></h2><div class="ch-list">${L.week.map(row).join('')}</div></div>
    <div class="panel"><h2>Your numbers</h2><div class="cr-rings">${ring(kd / 3, d.kdKills ? kd.toFixed(2) : '0', 'K/D')}${ring(pct(d.hits, d.shots) / 100, pct(d.hits, d.shots) + '%', 'Accuracy', 'blue')}${ring(pct(d.headshots, d.kills) / 100, pct(d.headshots, d.kills) + '%', 'Headshots', 'red')}${ring(pct(d.wins, d.matches) / 100, pct(d.wins, d.matches) + '%', 'Wins', 'green')}</div>
      <div class="stat-grid tiles">${s('Kills', num(d.kills))}${s('Deaths', num(d.deaths))}${s('Best streak', num(d.bestStreak))}${s('Matches', num(d.matches))}</div>
      <div class="cr-zm"><img src="./maps/ravenmoor.jpg" alt=""><div><b>Zombies</b>${d.zmBest ? `<span>Best round <strong>${num(d.zmBest)}</strong></span><span>Dropped <strong>${num(d.zmKills)}</strong></span>` : '<span>Survive a night at Ravenmoor and your best round shows here.</span>'}</div><button id="cr-story" class="ghost-btn small">Story and upgrades</button></div>
      <h3>Favourite guns</h3>${guns.length ? guns.map(([id, n], i) => `<div class="cg-row"><i>${i + 1}</i><b>${GUNS[id].name}</b><div class="xp"><i style="width:${(n / top) * 100}%"></i></div><span>${num(n)}</span></div>`).join('') : '<p class="hint">Play a match and your guns show up here.</p>'}</div></div><div class="panel" id="cr-clips"></div>`; renderClips(ui, el.querySelector('#cr-clips')); el.querySelector('#cr-story').onclick = () => { ui.click(); ui.setTab('story'); };
  const b = el.querySelector('#pz-go'); if (b) b.addEventListener('click', () => { ui.click(); if (!ui.pzAsk) { ui.pzAsk = true; renderCareer(ui, el); setTimeout(() => { if (ui.pzAsk) { ui.pzAsk = false; renderCareer(ui, el); } }, 6000); return; } ui.pzAsk = false; if (pr.goPrestige()) { g.audio.init(); g.audio.power(); if (g.account) g.account.saveNow(); ui.refresh?.(); ui.updateChip(); renderCareer(ui, el); } });
}

const BOARDS = { xp: ['Level', (p) => (p.prestige || 0) * 1e3 + (p.level || 0), (p) => `${prestigeBadge(p.prestige)} ${num(p.level || 1)}`], kills: ['Kills', (p) => p.kills, (p) => num(p.kills)], kd: ['K/D', (p) => p.kd, (p) => (+p.kd || 0).toFixed(2)], acc: ['Accuracy', (p) => p.acc, (p) => (p.acc ? p.acc + '%' : '0%')], zm: ['Zombies', (p) => p.zm, (p) => 'Round ' + num(p.zm)] };
// Today's challenge: what it is, what it takes, how you did, and how your friends did.
export function renderDaily(ui, el) {
  const g = ui.game, p = plan(), r = record(g.profile), rows = board(g), left_ = msLeft(), h = Math.floor(left_ / 36e5), m = Math.floor((left_ % 36e5) / 6e4), a = g.account;
  const html = `<div class="dc panel" style="--pic:url(${at(`maps/${p.map}.jpg`)})"><div class="dc-main"><span class="dc-day">Daily challenge <em>new one in ${h ? `${h} h ` : ''}${m} min</em></span><h1>${p.text}</h1>
      <div class="dc-kit"><span><small>Gun</small><b>${GUNS[p.gun].name}</b></span><span><small>Map</small><b>${MAP_NAMES[p.map]}</b></span>${p.wild !== 'none' ? `<span class="wc"><small>Wild card</small><b>${WILD[p.wild].name}</b></span>` : ''}</div>
      <p>Everyone gets the same today: no perks, no attachments, five bots. Try as often as you like, your best run counts.</p><button id="dc-go" class="primary-btn go">${r.tries ? 'Try again' : 'Play'}</button></div></div>
    <div class="cols"><div class="panel"><h2>Medals</h2><div class="dc-medals">${p.marks.map((n, i) => `<div class="m${i + 1}${r.medal > i ? ' got' : ''}"><i></i><b>${MEDALS[i + 1]}</b><span>${num(n)} ${p.unit}</span><em>${r.medal > i ? 'Earned' : `+${MEDAL_XP[i + 1].toLocaleString()} XP`}</em></div>`).join('')}</div>
      <div class="stat-grid tiles two"><div><b>${r.tries ? num(r.best) : '–'}</b><span>Your best today</span></div><div><b>${num(r.tries)}</b><span>Tries</span></div></div></div>
    <div class="panel"><h2>Leaderboard <span class="note">you and your friends, today</span></h2>${dailyRows(rows)}${a && !a.friends.length ? '<p class="hint">Add friends in the Friends tab to see who does best.</p>' : ''}</div></div>`;
  if (el._html === html) return; el._html = html; el.innerHTML = html; el.querySelector('#dc-go').addEventListener('click', () => { ui.click(); g.startDaily(); });
}
export const dailyRows = (rows) => rows.length ? `<div class="dc-board">${rows.slice(0, 20).map((q, i) => `<div class="${q.me ? 'mine' : ''}"><i>${i + 1}</i><b>${esc(q.name)}</b><span>${num(q.score)}</span></div>`).join('')}</div>` : '<p class="hint">Nobody has played today yet. Be the first.</p>';

export function renderBoard(ui, el) {
  const a = ui.game.account, by = ui.boardBy ||= 'xp', [, val, show] = BOARDS[by], me = { ...a.publicStats(), name: a.name || 'You', me: true }, rows = [me, ...a.friends.map((id) => a.profiles.get(id)).filter(Boolean)].sort((p, q) => (+val(q) || 0) - (+val(p) || 0));
  el.innerHTML = `<div class="seg board-seg">${Object.entries(BOARDS).map(([k, b]) => `<button class="seg-btn${k === by ? ' selected' : ''}" data-by="${k}">${b[0]}</button>`).join('')}</div>` + (rows.length > 1 ? `<div class="podium">${[1, 0, 2].map((i) => { const p = rows[i]; return p ? `<div class="pl${i + 1}${p.me ? ' mine' : ''}"><i class="av">${esc(String(p.name)[0].toUpperCase())}</i><b>${esc(p.name)}</b><strong>${show(p)}</strong><em>${i + 1}</em></div>` : ''; }).join('')}</div>` : '') + rows.map((p, i) => (rows.length > 1 && i < 3 ? '' : `<div class="fr-row bd${p.me ? ' me-row' : ''}"><span class="place">${i + 1}</span><b>${esc(p.name)}</b>${p.gun && GUNS[p.gun] ? `<i>${GUNS[p.gun].name}</i>` : ''}<strong>${show(p)}</strong></div>`)).join('') + (rows.length < 2 ? '<p class="hint">Add friends and you can see who is on top.</p>' : '');
  el.querySelectorAll('[data-by]').forEach((b) => b.addEventListener('click', () => { ui.click(); ui.boardBy = b.dataset.by; renderBoard(ui, el); }));
}

// The Career page: challenges, prestige and your numbers. Also the friends leaderboard.
import { GUNS } from './weapondata.js';
import { MAX_LEVEL, MAX_PRESTIGE, prestigeBadge, favouriteGun, kdOf } from './progression.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (n) => Math.round(+n || 0).toLocaleString(), left = (ms) => { const h = Math.max(1, Math.ceil(ms / 36e5)); return h > 48 ? `${Math.ceil(h / 24)} days left` : `${h} hour${h > 1 ? 's' : ''} left`; };

export function renderCareer(ui, el) {
  const g = ui.game, pr = g.profile, d = pr.data, L = g.challenges.list(), now = new Date(), night = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1), week = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 7 - ((now.getDay() + 6) % 7));
  const row = (c) => `<div class="ch-row${c.done ? ' done' : ''}"><div><b>${c.text}</b><div class="xp"><i style="width:${(c.have / c.goal) * 100}%"></i></div></div><span>${c.done ? '✓ Done' : `${c.have} / ${c.goal}`}<small>${c.xp.toLocaleString()} XP</small></span></div>`;
  const p = d.prestige || 0, can = pr.level >= MAX_LEVEL && p < MAX_PRESTIGE, fav = favouriteGun(d), s = (k, v) => `<div><b>${v}</b><span>${k}</span></div>`, guns = Object.entries(d.gunKills || {}).filter(([id]) => GUNS[id]).sort((a, b) => b[1] - a[1]).slice(0, 5), top = guns.length ? guns[0][1] : 1;
  el.innerHTML = `<div class="cols">
    <div class="panel"><h2>Today <span class="note">${left(night - now)}</span></h2>${L.day.map(row).join('')}<h2 class="gap">This week <span class="note">${left(week - now)}</span></h2>${L.week.map(row).join('')}<p class="hint">Challenges count in every mode, except practice matches that give no XP.</p></div>
    <div class="panel"><h2>Prestige</h2><div class="pz-box">${prestigeBadge(p, true) || '<i class="pz none">0</i>'}<div><b>${p ? `Prestige ${p}` : 'Not prestiged yet'}</b><p>${p >= MAX_PRESTIGE ? 'You have reached the highest prestige there is.' : `At level ${MAX_LEVEL} you can start again from level 1 and earn a badge everyone sees. You keep your kills, attachments, camos and stats. Guns, maps and perks unlock again.`}</p>
      ${p >= MAX_PRESTIGE ? '' : `<button id="pz-go" class="primary-btn" ${can ? '' : 'disabled'}>${ui.pzAsk ? 'Yes, start again from level 1' : can ? `Go to Prestige ${p + 1}` : `Level ${pr.level} of ${MAX_LEVEL}`}</button>`}</div></div>
      <h2 class="gap">Your numbers</h2><div class="stat-grid">${s('Kills', num(d.kills))}${s('Deaths', num(d.deaths))}${s('K/D', d.kdKills ? kdOf(d).toFixed(2) : 'None yet')}${s('Accuracy', d.shots ? Math.round((d.hits / d.shots) * 100) + '%' : 'None yet')}${s('Headshots', num(d.headshots))}${s('Best streak', num(d.bestStreak))}${s('Matches', num(d.matches))}${s('Wins', d.matches ? `${num(d.wins)} <small>${Math.round((d.wins / d.matches) * 100)}%</small>` : 0)}${s('Zombies: best round', num(d.zmBest))}${s('Zombies dropped', num(d.zmKills))}</div>
      <h3>Favourite guns</h3>${guns.length ? guns.map(([id, n]) => `<div class="cg-row"><b>${GUNS[id].name}</b><div class="xp"><i style="width:${(n / top) * 100}%"></i></div><span>${num(n)}</span></div>`).join('') : `<p class="hint">Play a match and your guns show up here.</p>`}</div></div>`;
  const b = el.querySelector('#pz-go'); if (b) b.addEventListener('click', () => { ui.click(); if (!ui.pzAsk) { ui.pzAsk = true; renderCareer(ui, el); setTimeout(() => { if (ui.pzAsk) { ui.pzAsk = false; renderCareer(ui, el); } }, 6000); return; } ui.pzAsk = false; if (pr.goPrestige()) { g.audio.init(); g.audio.power(); if (g.account) g.account.saveNow(); ui.refresh?.(); ui.updateChip(); renderCareer(ui, el); } });
}

const BOARDS = { xp: ['Level', (p) => (p.prestige || 0) * 1e3 + (p.level || 0), (p) => `${prestigeBadge(p.prestige)} ${p.level || 1}`], kills: ['Kills', (p) => p.kills, (p) => num(p.kills)], kd: ['K/D', (p) => p.kd, (p) => (+p.kd || 0).toFixed(2)], acc: ['Accuracy', (p) => p.acc, (p) => (p.acc ? p.acc + '%' : '0%')], zm: ['Zombies', (p) => p.zm, (p) => 'Round ' + num(p.zm)] };
export function renderBoard(ui, el) {
  const a = ui.game.account, by = ui.boardBy ||= 'xp', [, val, show] = BOARDS[by], me = { ...a.publicStats(), name: a.name || 'You', me: true }, rows = [me, ...a.friends.map((id) => a.profiles.get(id)).filter(Boolean)].sort((p, q) => (+val(q) || 0) - (+val(p) || 0));
  el.innerHTML = `<div class="seg board-seg">${Object.entries(BOARDS).map(([k, b]) => `<button class="seg-btn${k === by ? ' selected' : ''}" data-by="${k}">${b[0]}</button>`).join('')}</div>` + rows.map((p, i) => `<div class="fr-row bd${p.me ? ' me-row' : ''}"><span class="place">${i + 1}</span><b>${esc(p.name)}</b>${p.gun && GUNS[p.gun] ? `<i>${GUNS[p.gun].name}</i>` : ''}<strong>${show(p)}</strong></div>`).join('') + (rows.length < 2 ? '<p class="hint">Add friends and you can see who is on top.</p>' : '');
  el.querySelectorAll('[data-by]').forEach((b) => b.addEventListener('click', () => { ui.click(); ui.boardBy = b.dataset.by; renderBoard(ui, el); }));
}

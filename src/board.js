// The scoreboard during a match: hold Tab, hold the View button, or tap the score on a phone.
import { MODES } from './modes.js';
import { MAPS } from './maps.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])), $ = (id) => document.getElementById(id);
const row = (p, i, cells) => `<tr${p.me ? ' class="me-row"' : ''}><td>${i + 1}</td><td>${esc(p.name)}${p.bot ? '<em>bot</em>' : ''}</td>${cells.map((c) => `<td>${c}</td>`).join('')}</tr>`;
export const teamTable = (list, team, name) => `<table class="${team}"><tr><th></th><th>${name}</th><th>Kills</th><th>Deaths</th><th>K/D</th></tr>${list.filter((p) => p.team === team).map((p, i) => row(p, i, [p.k, p.d, (p.k / Math.max(1, p.d)).toFixed(1)])).join('')}</table>`;
export const zombieTable = (team) => `<table class="blue"><tr><th></th><th>${team.length > 1 ? 'Survivors' : 'You'}</th><th>Points</th><th>Kills</th><th>Downs</th></tr>${team.slice().sort((a, b) => b.k - a.k).map((p, i) => row(p, i, [p.pts === null ? '' : p.pts.toLocaleString(), p.k, p.d])).join('')}</table>`;

export class Board {
  constructor(game) {
    this.game = game; this.el = $('board'); this.held = this.open = false; this.t = 0; const tap = (e) => { if (game.state !== 'playing' || !game.touching) return; e.preventDefault(); e.stopPropagation(); this.held = !this.held; };
    for (const t of ['touchstart', 'mousedown']) this.el.addEventListener(t, tap, { passive: false });
    // the area you look around with lies over the score, so go by where the finger lands
    const spots = [$('scorebar'), document.querySelector('#zm .zr')]; for (const t of ['touchstart', 'pointerdown']) window.addEventListener(t, (e) => { const f = e.changedTouches ? e.changedTouches[0] : e; if (game.state !== 'playing' || !game.touching || !f || (t === 'pointerdown' && 'ontouchstart' in window)) return; if (spots.some((s) => { const q = s.getBoundingClientRect(); return q.width > 4 && f.clientX > q.left - 6 && f.clientX < q.right + 6 && f.clientY < q.bottom + 8 && f.clientY > q.top - 14; })) tap(e); }, { capture: true, passive: false });
    window.addEventListener('keydown', (e) => { if (e.code === 'Tab' && game.state === 'playing' && !game.typing) { e.preventDefault(); this.held = true; } }); window.addEventListener('keyup', (e) => { if (e.code === 'Tab') this.held = false; }); window.addEventListener('blur', () => { this.held = false; });
  }
  update(dt) {
    const g = this.game, z = g.modeId === 'zombies' ? g.modes.obj : null, any = g.state === 'playing' && !g.finale && !g.daily && (!g.modes.def.alone || z), on = any && (this.held || (g.pad.on && !!g.pad.held.board)); if (!any) this.held = false;
    if (on !== this.open) { this.open = on; this.t = 0; this.el.classList.toggle('hidden', !on); document.body.classList.toggle('board-on', on); } if (!on || (this.t -= dt) > 0) return; this.t = 0.4;
    const ms = g.modes.def.mission ? g.modes.obj : null, list = z ? null : g.scoreboard(), m = MODES[g.modeId], names = (g.modes.obj && g.modes.obj.sideNames) || ['Your team', 'Enemy'], html = `<header><div><b>${m.name}</b><span>${esc((MAPS[g.nextMap()] || {}).name || '')}</span></div>${z ? `<p><b>${z.round}</b><span>Round</span></p>` : ms ? `<p><b>${ms.lives}</b><span>${ms.lives === 1 ? 'Life' : 'Lives'} left</span></p>` : `<p><b class="us">${g.teamScore}</b><span>${g.modeId === 'gungame' || (g.modes.obj && g.modes.obj.ownEnd) ? '' : `to ${g.limit}`}</span><b class="them">${g.enemyScore}</b></p>`}</header><div class="bd-cols${z || ms ? ' one' : ''}">${z ? zombieTable(z.team()) : ms ? teamTable(list, 'blue', 'Your squad') : teamTable(list, 'blue', names[0]) + teamTable(list, 'red', names[1])}</div>`;
    if (html !== this.html) { this.html = html; this.el.innerHTML = html; }
  }
}

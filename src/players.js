// The people you play with: who they are, and who you would rather not hear from.
// Muting hides somebody's chat, quick messages and invites on your side only; they are not told.
import { icon } from './icons.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const HEAR = [['all', 'Everyone'], ['friends', 'Friends'], ['none', 'Nobody']];

export class Mutes {
  constructor(game) { this.game = game; }
  get list() { return this.game.settings.muted || {}; }
  has(key) { return !!key && Object.hasOwn(this.list, key); }
  toggle(key, name) {
    if (!key) return false; const l = { ...this.list }, on = !this.has(key);
    if (on) { l[key] = String(name || 'Player').slice(0, 14); for (const k of Object.keys(l).slice(0, -100)) delete l[k]; } else delete l[key];
    this.game.settings.muted = l; this.game.saveSettings(); return on;
  }
  // A player keeps the same key from room to room when they are signed in.
  keyOf(peer) { return peer ? (peer.presence && peer.presence.u) || peer.peer : ''; }
  // May a message from this player be shown?
  hears(peer) {
    const how = this.game.settings.chatFrom, key = this.keyOf(peer); if (this.has(key) || how === 'none') return false;
    return how !== 'friends' || !!(this.game.account && this.game.account.friends.includes(key));
  }
}

export function muteButton(game, peer) {
  const key = game.mutes.keyOf(peer), off = game.mutes.has(key), name = peer.presence.n;
  return `<button class="mute-btn${off ? ' on' : ''}" data-mute="${esc(key)}" data-name="${esc(name)}" aria-label="${off ? 'Unmute' : 'Mute'} ${esc(name)}" title="${off ? 'Unmute' : 'Mute'}">${icon(off ? 'silence' : 'Audio')}</button>`;
}

// The Players page in the settings: everyone in the room, then the people you muted before.
export function renderPlayers(ui, body) {
  const g = ui.game, net = g.net, m = g.mutes, here = net.room ? net.roster().filter((p) => !p.isMe) : [], keys = new Set(here.map((p) => m.keyOf(p))), away = Object.entries(m.list).filter(([k]) => !keys.has(k));
  const box = document.createElement('div'); box.className = 'set-players'; body.appendChild(box);
  const draw = () => {
    box.innerHTML = (net.room ? `<h3>In this room</h3>${here.map((p) => `<div class="fr-row"><b>${esc(p.presence.n)}</b>${ui.skillTag(Number(p.presence.sk ?? -1))}<i class="fr-lv">Level ${esc(p.presence.lv ?? 1)}</i>${muteButton(g, p)}</div>`).join('') || '<div class="fr-empty">Nobody else is here yet.</div>'}` : '')
      + (away.length ? `<h3>Muted players</h3>${away.map(([k, n]) => `<div class="fr-row"><b>${esc(n)}</b><button class="mute-btn${m.has(k) ? ' on' : ''}" data-mute="${esc(k)}" data-name="${esc(n)}" aria-label="${m.has(k) ? 'Unmute' : 'Mute'} ${esc(n)}">${icon(m.has(k) ? 'silence' : 'Audio')}</button></div>`).join('')}` : '')
      + '<p class="hint">Muting hides somebody\'s messages and invites. They are not told.</p>';
  };
  draw(); box.addEventListener('click', (e) => { const b = e.target.closest('[data-mute]'); if (!b) return; ui.click(); m.toggle(b.dataset.mute, b.dataset.name); draw(); });
}

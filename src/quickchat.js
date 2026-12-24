// Ready-made messages you can send with two taps in an online match.
import { sign } from './icons.js';

const MATCH = ['Nice shot!', 'Behind you!', 'Enemy ahead', 'Follow me', 'Need help!', 'Cover me', 'Thanks!', 'Good game'], HORDE = ['Come to me!', 'Behind you!', 'Opening a door', 'Fix the windows', 'Need help!', 'Leave one alive', 'Thanks!', 'Good game'];
export const QUICK = new Set([...MATCH, ...HORDE]);
const ICONS = { 'Nice shot!': '◎', 'Behind you!': '⟲', 'Enemy ahead': '▲', 'Follow me': '➤', 'Need help!': '✚', 'Cover me': '⛨', 'Thanks!': '♥', 'Good game': '★', 'Come to me!': '➤', 'Opening a door': '▯', 'Fix the windows': '▤', 'Leave one alive': '①' };
export class QuickChat {
  constructor(game) {
    this.game = game; this.open = false; this.last = -9; this.el = document.getElementById('quick-chat'); this.lines = document.getElementById('chat-lines');
    this.fill();
    this.el.addEventListener('pointerdown', (e) => { const b = e.target.closest('[data-i]'); e.stopPropagation(); if (b) { e.preventDefault(); this.send(+b.dataset.i); } });
    // above the touch buttons, so a tap lands on the message and not on a button behind it
    this.tag = document.getElementById('replay-tag'); document.getElementById('touch-ui').after(this.el, this.tag);
    // while the list is open the number keys pick a message instead of a gun
    window.addEventListener('keydown', (e) => { if (!this.open) return; const n = /^Digit([1-8])$/.exec(e.code); if (n) { e.preventDefault(); e.stopImmediatePropagation(); this.send(n[1] - 1); } else if (e.code === 'Escape') this.toggle(false); }, true);
    this.tag.addEventListener('pointerdown', (e) => { e.stopPropagation(); game.killcam.skip(); });
  }
  // Zombies has its own things to say
  get list() { return this.game.modeId === 'zombies' ? HORDE : MATCH; }
  fill() { const l = this.list; if (this.shown === l) return; this.shown = l; this.el.innerHTML = l.map((t, i) => `<button data-i="${i}"><i>${sign(ICONS[t])}</i>${t}<kbd>${i + 1}</kbd></button>`).join(''); }
  get usable() { return !!this.game.online; }
  toggle(on) { if (on) this.fill(); this.open = on && this.usable; this.el.classList.toggle('hidden', !this.open); }
  send(i) { this.toggle(false); const t = performance.now(); if (t - this.last < 1200 || !this.list[i]) return; this.last = t; this.game.net.sendChat(this.list[i]); }
  show(name, text, mine) {
    const d = document.createElement('div'), ic = Object.hasOwn(ICONS, text) && ICONS[text]; if (mine) d.className = 'mine'; const b = document.createElement('b'); b.textContent = name; d.append(b, text); if (ic) { const i = document.createElement('i'); i.innerHTML = sign(ic); d.prepend(i); } this.lines.append(d); while (this.lines.children.length > 4) this.lines.firstChild.remove(); if (!mine) this.game.audio.message(); setTimeout(() => { d.style.opacity = 0; }, 5200); setTimeout(() => d.remove(), 5700);
  }
  update(c) { const on = this.usable; if (on !== this.was) { this.was = on; (this.btn ||= document.getElementById('t-chat')).classList.toggle('ready', on); if (!on) this.toggle(false); } if (c.chatPressed && on) this.toggle(!this.open); }
}

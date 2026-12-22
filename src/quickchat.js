// Ready-made messages you can send with two taps in an online match.
const LINES = ['Nice shot!', 'Behind you!', 'Enemy ahead', 'Follow me', 'Need help!', 'Cover me', 'Thanks!', 'Good game'];
export class QuickChat {
  constructor(game) {
    this.game = game; this.open = false; this.last = -9; this.el = document.getElementById('quick-chat'); this.lines = document.getElementById('chat-lines');
    this.el.innerHTML = LINES.map((t, i) => `<button data-i="${i}"><kbd>${i + 1}</kbd>${t}</button>`).join('');
    this.el.addEventListener('pointerdown', (e) => { const b = e.target.closest('[data-i]'); e.stopPropagation(); if (b) { e.preventDefault(); this.send(+b.dataset.i); } });
    // above the touch buttons, so a tap lands on the message and not on a button behind it
    this.tag = document.getElementById('replay-tag'); document.getElementById('touch-ui').after(this.el, this.tag);
    // while the list is open the number keys pick a message instead of a gun
    window.addEventListener('keydown', (e) => { if (!this.open) return; const n = /^Digit([1-8])$/.exec(e.code); if (n) { e.preventDefault(); e.stopImmediatePropagation(); this.send(n[1] - 1); } else if (e.code === 'Escape') this.toggle(false); }, true);
    this.tag.addEventListener('pointerdown', (e) => { e.stopPropagation(); game.killcam.skip(); });
  }
  get usable() { return !!this.game.online; }
  toggle(on) { this.open = on && this.usable; this.el.classList.toggle('hidden', !this.open); }
  send(i) { this.toggle(false); const t = performance.now(); if (t - this.last < 1200 || !LINES[i]) return; this.last = t; this.game.net.sendChat(LINES[i]); }
  show(name, text, mine) {
    const d = document.createElement('div'), b = document.createElement('b'); b.textContent = name; d.append(b, text); this.lines.append(d); while (this.lines.children.length > 4) this.lines.firstChild.remove(); if (!mine) this.game.audio.message(); setTimeout(() => { d.style.opacity = 0; }, 5200); setTimeout(() => d.remove(), 5700);
  }
  update(c) { const on = this.usable; if (on !== this.was) { this.was = on; (this.btn ||= document.getElementById('t-chat')).classList.toggle('ready', on); if (!on) this.toggle(false); } if (c.chatPressed && on) this.toggle(!this.open); }
}

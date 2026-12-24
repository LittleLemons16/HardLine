// Watching teammates while you are down: by choice in modes where you come back, and always when you are out for the round.
const $ = (id) => document.getElementById(id);

export class Spectator {
  constructor(game) {
    this.game = game; this.free = false; this.target = null; this.wasAds = false; this.el = $('spec-bar'); this.btn = $('spec-open');
    $('touch-ui').after(this.el); // above the touch controls, so a tap lands here
    const tap = (id, fn) => $(id).addEventListener('click', (e) => { e.stopPropagation(); fn(); });
    tap('spec-prev', () => this.step(-1)); tap('spec-next', () => this.step(1)); tap('spec-back', () => this.leave()); tap('spec-open', () => this.start());
  }
  get people() { return this.game.ai.bots.filter((b) => b.team === 'blue' && b.alive && !b.zombie && !b.away && !b.dummy); }
  // no coming back until the next round
  get out() { const g = this.game, o = g.modes.obj; return !!(o && o.noRespawn && !g.training && !g.player.alive && g.respawnTimer <= 0); }
  get on() { return !!this.target; }
  reset() { this.free = false; this.target = null; this.draw(); }
  start() {
    const g = this.game; if (g.player.alive || this.free || this.out || !this.people.length) return;
    g.killcam.skip(); g.killcam.wait = 0; this.free = true; this.target = this.people[0]; g.audio.uiClick(); this.draw();
  }
  leave() { if (this.free && this.game.respawnTimer <= 0) this.reset(); }
  step(d) { const l = this.people; if (!this.target || l.length < 2) return; this.target = l[(l.indexOf(this.target) + d + l.length) % l.length]; this.game.audio.uiClick(); this.draw(); }
  update(c) {
    const g = this.game, ads = !!c.ads, aim = ads && !this.wasAds; this.wasAds = ads;
    if (g.player.alive) { if (this.free || this.target) this.reset(); if (this.offered) { this.offered = false; this.btn.classList.add('hidden'); } return; }
    const list = this.people, offer = !this.free && !this.out && list.length > 0; if (offer !== this.offered) { this.offered = offer; this.btn.classList.toggle('hidden', !offer); }
    if (offer && c.usePressed) { this.start(); c.usePressed = false; }
    if (this.out) this.free = false; // the round decides when you are back
    if (this.free || this.out) { if (!list.includes(this.target)) this.target = list[0] || null; if (this.free && !this.target) this.free = false; } else this.target = null;
    if (this.target) { if (c.firePressed) this.step(1); else if (aim) this.step(-1); if (this.free && c.jumpPressed) this.leave(); }
    this.draw();
  }
  draw() {
    const g = this.game, t = this.target, show = (!!t || this.out) && !$('death-screen').classList.contains('hidden'), left = Math.max(0, g.respawnTimer), n = Math.ceil(left), round = !this.free || !!g.modes.obj?.noRespawn, many = this.people.length > 1, keys = !g.isTouchUI() || (g.pad && g.pad.on);
    const key = show ? [t ? t.name : '', round ? 'r' : n, many, keys && g.key('jump')].join('|') : ''; if (key === this.key) return; this.key = key;
    this.el.classList.toggle('hidden', !show); $('death-screen').classList.toggle('watch', show); document.body.classList.toggle('spectating', show); if (!show) return;
    $('spec-name').textContent = t ? t.name : 'Nobody left to watch'; $('spec-prev').classList.toggle('gone', !many); $('spec-next').classList.toggle('gone', !many);
    $('spec-note').textContent = round ? g.modes.obj?.outNote || 'You are back next round' : n > 0 ? `You can come back in ${n}` : ''; const b = $('spec-back'); b.classList.toggle('gone', round || n > 0); b.textContent = keys ? `Come back (${g.key('jump')})` : 'Come back';
    $('spec-keys').textContent = keys && many ? `${g.key('fire')}: next · ${g.key('ads')}: previous` : '';
  }
}

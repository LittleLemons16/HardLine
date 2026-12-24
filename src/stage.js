// Soldiers standing together: everyone in your room above the lobby, and the best three after a match. Both can do emotes.
import * as THREE from 'three';
import { SoldierRig } from './soldier.js';
import { MenuScene } from './menuscene.js';
import { GUNS } from './weapondata.js';
import { tagged } from './clan.js';
import { EMOTES, EMOTE_ORDER, myEmotes, startEmote, emoteStep } from './emotes.js';
import { cardCss, lookOfMine } from './looks.js';

const $ = (id) => document.getElementById(id), DIST = 4.1, WIDE = 2.4, STAND = { fwd: 0, side: 0, crouch: false, prone: false, climb: 0, slide: false, grounded: true, aiming: false, pitch: 0.02, reload: -1 };
const tan = (deg) => Math.tan(deg * Math.PI / 360), esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export class Stage {
  constructor(game) {
    this.game = game; this.men = new Map(); this.t = 0; this.look = new THREE.Vector3(); this.on = false; this.podium = null; this.n = 0; this.canvas = $('on-stage'); this.pen = this.canvas.getContext('2d');
    for (const id of ['on-emotes', 'pd-emotes']) $(id).addEventListener('click', (e) => { const b = e.target.closest('[data-em]'); if (b) { $('on-emotes').classList.add('gone'); this.emote(b.dataset.em); } });
    $('on-em').addEventListener('click', () => { game.ui.click(); $('on-emotes').classList.toggle('gone'); });
    $('pd-go').addEventListener('click', () => { game.ui.click(); this.leave(); });
  }
  bar(el) { const html = myEmotes(this.game.profile.data).map((id) => `<button class="em-btn" data-em="${id}">${EMOTES[id].name}</button>`).join(''); if (el._html !== html) { el._html = html; el.innerHTML = html; } }
  // your own soldier does it here, and the others in the room see it too
  emote(id) {
    const g = this.game, m = this.men.get('me'); if (!m || !myEmotes(g.profile.data).includes(id)) return; g.audio.uiClick(); startEmote(m.rig, id); if (g.net.room) g.net.setPresence({ em: id + ':' + ++this.n });
    if (this.podium) this.podium.left = Math.max(this.podium.left, Math.min(EMOTES[id].secs + 1.5, 24 - this.podium.t));
  }
  spot() { const g = this.game; if (this.map !== g.map) { this.map = g.map; const s = g.menuScene ||= new MenuScene(g); this.place = null; for (const [d, w] of [[DIST, WIDE], [3.1, 1.6], [2.75, 0]]) if ((this.place = s.find(d, w))) { this.dist = d; break; } } return this.place; }

  // list: [{ key, name, side: 'blue' | 'red', gun, em }], put in rows with the first in the middle
  cast(list) {
    const g = this.game, o = { shadows: g.quality.shadows, low: g.quality.mobile || g.quality.low }, keys = new Set(list.map((p) => p.key));
    for (const [k, m] of this.men) if (!keys.has(k)) this.drop(k, m);
    for (const p of list) {
      const gun = GUNS[p.gun] ? p.gun : 'm4'; let m = this.men.get(p.key); if (m && m.side !== p.side) { this.drop(p.key, m); m = null; }
      if (!m) { this.men.set(p.key, m = { rig: new SoldierRig(p.side, gun, o), side: p.side, em: p.em }); g.scene.add(m.rig.group); }
      if (m.rig.gunId !== gun && !m.rig.emote) m.rig.setGun(gun); m.name = p.name; m.rig.group.visible = true;
      if (p.em !== m.em) { m.em = p.em; const id = String(p.em || '').split(':')[0]; if (p.key !== 'me' && Object.hasOwn(EMOTES, id)) startEmote(m.rig, id); }
    }
    this.on = true; return list.map((p) => this.men.get(p.key));
  }
  drop(k, m) { this.game.scene.remove(m.rig.group); m.rig.dispose(); this.men.delete(k); }
  hide() { if (!this.on) return; this.on = false; for (const [k, m] of [...this.men]) this.drop(k, m); this.game.effects.flash.intensity = 0; }

  put(m, p, x, back, dt) {
    const s = Math.sin(p.a), c = Math.cos(p.a), r = m.rig; r.group.position.set(p.x + c * x - s * back, 0, p.z - s * x - c * back); r.group.rotation.set(0, p.a + Math.PI - x * 0.07 + (r.emote ? 0 : 0.16), 0); r.update(Math.min(dt, 0.05), STAND); emoteStep(r, Math.min(dt, 0.05));
  }
  film(p, wide, lookY, dt, high = 0) {
    // far enough away to fit everyone, or a wider view where there is no room to step back
    const g = this.game, cam = g.camera, s = Math.sin(p.a), c = Math.cos(p.a), room = this.dist; let fov = 36, d = wide / (2 * tan(fov) * cam.aspect); if (d > room) { d = room; fov = Math.min(75, Math.atan(wide / (2 * d * cam.aspect)) * 360 / Math.PI); }
    this.t += dt; const sway = Math.sin(this.t * 0.2) * 0.05; cam.position.set(p.x + Math.sin(p.a + sway) * d, lookY + high, p.z + Math.cos(p.a + sway) * d); this.look.set(p.x, lookY, p.z); cam.lookAt(this.look); if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
    const f = g.effects.flash; f.position.set(p.x + s * 2.4 + c * 1.6, 2.4, p.z + c * 2.4 - s * 1.6); f.color.setHex(0xffe6c4); f.distance = 11; f.intensity = 9; cam.updateMatrixWorld();
  }

  // ---------------- above the lobby: a strip cut out of the picture behind the menu
  get wanted() { const g = this.game; return g.state === 'menu' && !!g.net.room && g.ui.showing('lobby') && g.fit.w > g.fit.h && this.canvas.offsetParent !== null && !g.ui.gunsmith.isOpen; }
  squad(dt) {
    const p = this.spot(); if (!p) { this.canvas.parentElement.classList.add('gone'); return false; } const g = this.game, net = g.net, me = net.me(), mine = me ? net.sideOf(me) : 0;
    if (net.mine.g !== g.settings.primary) net.setPresence({ g: g.settings.primary });
    const all = net.roster().slice().sort((a, b) => b.isMe - a.isMe || (a.peer < b.peer ? -1 : 1)).slice(0, 8), men = this.cast(all.map((q) => ({ key: q.isMe ? 'me' : q.peer, name: tagged(q.presence.n, q.presence.ct), side: net.botsOn || net.sideOf(q) === mine ? 'blue' : 'red', gun: q.presence.g, em: q.presence.em })));
    const q = this.canvas.getBoundingClientRect(), a = q.width / Math.max(1, q.height), front = men.length > 5 ? Math.ceil(men.length / 2) : men.length; this.wide = Math.max(front * 0.98 + 0.6, 1.12 * a); const top = 2.14;
    // you in the middle, the others left and right of you
    men.forEach((m, i) => { const row = i < front ? 0 : 1, j = i - row * front, off = (j % 2 ? 1 : -1) * Math.ceil(j / 2), even = row ? 0.5 : 0; m.x = (off + even) * 0.98; this.put(m, p, m.x, row * 0.85, dt); m.row = row; });
    if (front % 2 === 0) for (const m of men) m.rig.group.position.add(this.look.set(-Math.cos(p.a) * 0.49, 0, Math.sin(p.a) * 0.49));
    this.film(p, this.wide, top - this.wide / a / 2, dt); return true;
  }
  // straight after the picture is drawn, while it is still there
  copy() {
    if (!this.on || this.podium) return; const g = this.game, c = this.canvas, src = g.renderer.domElement, box = c.getBoundingClientRect(), k = Math.min(2, window.devicePixelRatio || 1), w = Math.round(box.width * k), h = Math.round(box.height * k); if (!w || !h) return; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const pen = this.pen, sh = Math.min(src.height, (src.width * h) / w); pen.drawImage(src, 0, (src.height - sh) / 2, src.width, sh, 0, 0, w, h); const shade = pen.createLinearGradient(0, h * 0.62, 0, h); shade.addColorStop(0, 'rgba(8,12,13,0)'); shade.addColorStop(1, 'rgba(8,12,13,0.85)'); pen.fillStyle = shade; pen.fillRect(0, h * 0.62, w, h * 0.38);
    pen.font = `700 ${Math.round(14.5 * k * (h / k > 150 ? 1.1 : 1))}px Rajdhani, sans-serif`; pen.textAlign = 'center'; const v = this.look;
    for (const [key, m] of this.men) { v.copy(m.rig.group.position); v.y = 1; v.project(g.camera); const x = (v.x * 0.5 + 0.5) * w, y = h - (m.row ? 26 : 9) * k; pen.fillStyle = 'rgba(0,0,0,0.7)'; pen.fillText(m.name, x + k, y + k); pen.fillStyle = key === 'me' ? '#ffd34d' : m.side === 'blue' ? '#a9dcff' : '#ffb1a6'; pen.fillText(m.name, x, y); }
  }

  // ---------------- after a match: the best three, then the results
  start(board, title, cls, note = '') {
    const g = this.game; if (g.settings.podium === false || !this.spot() || board.length < 2) return false; const best = board.slice(0, 3); this.hide();
    this.hid = g.ai.bots.map((b) => [b, b.mesh.visible]); for (const b of g.ai.bots) { b.mesh.visible = false; if (b.tag) b.tag.visible = false; }
    this.podium = { t: 0, left: g.net.room ? 7 : 9, who: best.map((r, i) => ({ key: r.me ? 'me' : r.id || 'b' + i, id: r.id, name: r.name, side: r.team, gun: r.gun, bot: !r.me && !r.id, next: 0.9 + i * 1.7 })) };
    const here = best.some((r) => r.me), place = board.findIndex((r) => r.me) + 1; $('pd-title').textContent = title; $('pd-title').className = cls; $('pd-note').textContent = note || (here ? 'You made the top three. Take a moment.' : `You finished in place ${place} of ${board.length}.`);
    const look = (r) => (r.me ? { nc: lookOfMine(g.profile.data).c } : (r.id && g.net.room && g.net.roster().find((p) => p.peer === r.id) || { presence: {} }).presence);
    $('pd-names').innerHTML = best.map((r, i) => `<div class="pd-card${r.me ? ' mine' : ''} ${r.team}" style='${cardCss(look(r).nc, 0.7)}'><i>${i + 1}</i><b>${esc(r.name)}</b><small>${r.k} kill${r.k === 1 ? '' : 's'}, ${r.d} death${r.d === 1 ? '' : 's'}</small></div>`).join(''); $('pd-emotes').classList.toggle('gone', !here); this.bar($('pd-emotes'));
    g.ui.over.classList.add('hidden'); $('podium').classList.remove('hidden'); return true;
  }
  update(dt) {
    const P = this.podium, g = this.game, p = this.spot(); P.t += dt; P.left -= dt; if (P.left <= 0) { this.leave(); return; } g.effects.update(dt);
    const peers = g.net.room ? g.net.peers : [], men = this.cast(P.who.map((w) => ({ ...w, em: w.id ? (peers.find((q) => q.peer === w.id) || { presence: {} }).presence.em : '' })));
    const wide = g.fit.w > g.fit.h, gap = wide ? 1.2 : 0.74; men.forEach((m, i) => { const w = P.who[i]; if (w.bot && P.t > w.next) { startEmote(m.rig, EMOTE_ORDER[(Math.random() * EMOTE_ORDER.length) | 0]); w.next = P.t + 5 + Math.random() * 2; } this.put(m, p, [0, -gap, gap][i], i ? 0.45 : 0, dt); });
    this.film(p, wide ? Math.max(4.6, 2.5 * g.camera.aspect) - Math.min(0.4, P.t * 0.05) : 2.5, 1.04, dt, 0.18);
    const v = this.look, cards = $('pd-names').children; men.forEach((m, i) => { v.copy(m.rig.group.position); v.y = 0; v.project(g.camera); cards[i].style.left = (v.x * 50 + 50).toFixed(2) + '%'; });
  }
  leave() { if (!this.podium) return; this.close(); this.game.ui.over.classList.remove('hidden'); }
  close() { if (!this.podium) return; this.podium = null; for (const [b, v] of this.hid) b.mesh.visible = v; this.hid = null; this.hide(); $('podium').classList.add('hidden'); }
}

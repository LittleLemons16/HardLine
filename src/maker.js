// The map maker: paint pieces on a grid seen from above, look at the result, play on it and share it with a code.
import { SIZES, LOOKS, PIECES, BASE, MAX_MAPS, blank, encode, decode, isBase, cleanName, check, register, myMaps, share, fetchMap } from './custommap.js';
import { MapFeed } from './mapfeed.js';
const $ = (id) => document.getElementById(id), esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// one square, seen from above; x, y is its corner and s its size
function piece(g, ch, x, y, s, near = {}) {
  const box = (a, b, w, h, c) => { g.fillStyle = c; g.fillRect(x + a * s, y + b * s, w * s, h * s); }, dot = (r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x + s / 2, y + s / 2, r * s, 0, 7); g.fill(); }, cross = (c) => { g.strokeStyle = c; g.lineWidth = Math.max(1, s * 0.08); g.beginPath(); g.moveTo(x + s * 0.2, y + s * 0.2); g.lineTo(x + s * 0.8, y + s * 0.8); g.moveTo(x + s * 0.8, y + s * 0.2); g.lineTo(x + s * 0.2, y + s * 0.8); g.stroke(); };
  if (ch === 'w' || ch === 'n' || ch === 'd') {
    const c = ch === 'w' ? '#f1eadb' : ch === 'n' ? '#7fd0ff' : '#ffd34d', any = near.l || near.r || near.u || near.d; if (!any && ch === 'w') { box(0.1, 0.1, 0.8, 0.8, c); return; }
    const t = ch === 'd' ? 0.12 : 0.3, o = (1 - t) / 2; if (near.l || !any) box(0, o, 0.5 + t / 2, t, c); if (near.r || !any) box(0.5 - t / 2, o, 0.5 + t / 2, t, c); if (near.u) box(o, 0, t, 0.5 + t / 2, c); if (near.d) box(o, 0.5 - t / 2, t, 0.5 + t / 2, c);
  } else if (ch === 'b' || ch === 's') { const up = (near.u2 || near.d2) && !(near.l2 || near.r2), c = ch === 'b' ? '#b9bdc0' : '#c9a86a'; if (up) box(0.32, 0, 0.36, 1, c); else box(0, 0.32, 1, 0.36, c); }
  else if (ch === 'c') { box(0.15, 0.15, 0.7, 0.7, '#a9793f'); cross('#6e4a20'); } else if (ch === 'C') { box(0.06, 0.06, 0.88, 0.88, '#7d5426'); box(0.2, 0.2, 0.6, 0.6, '#c08c4b'); cross('#6e4a20'); }
  else if (ch === 'k') { box(0, 0, 1, 1, '#2f7f86'); box(0.12, 0, 0.1, 1, '#23626a'); box(0.45, 0, 0.1, 1, '#23626a'); box(0.78, 0, 0.1, 1, '#23626a'); }
  else if (ch === 'p') box(0, 0, 1, 1, '#8c9196'); else if (ch === 'P') { box(0, 0, 1, 1, '#c8ccd0'); box(0.3, 0.3, 0.4, 0.4, '#8c9196'); }
  else if (ch === 'r') { box(0, 0, 1, 1, '#6d7277'); for (const a of [0.12, 0.42, 0.72]) box(0.1, a, 0.8, 0.14, '#ffd34d'); }
  else if (ch === 't') { dot(0.46, '#2f6b34'); dot(0.16, '#5a4024'); } else if (ch === 'g') { dot(0.4, '#6fae4c'); dot(0.2, '#8fce66'); } else if (ch === 'x') { dot(0.34, '#d8332a'); dot(0.16, '#ffd34d'); } else if (ch === 'i') { dot(0.3, 'rgba(255, 236, 160, 0.45)'); dot(0.15, '#fff3c0'); }
}
// the whole map, with its long side across and your base on the left, or standing up with your base at the bottom
export function draw(g, m, x0, y0, s, grid, tall) {
  const S = SIZES[m.size], at = (c, r) => (c < 0 || r < 0 || c >= S.c || r >= S.r ? '' : m.cells[r * S.c + c]), wall = (c, r) => !!at(c, r) && 'wnd'.includes(at(c, r)), w = (tall ? S.c : S.r) * s, h = (tall ? S.r : S.c) * s, b = BASE * s;
  g.fillStyle = LOOKS[m.look].ground; g.fillRect(x0, y0, w, h); g.fillStyle = 'rgba(60, 140, 255, 0.4)'; if (tall) g.fillRect(x0, y0 + h - b, w, b); else g.fillRect(x0, y0, b, h); g.fillStyle = 'rgba(255, 70, 50, 0.4)'; if (tall) g.fillRect(x0, y0, w, b); else g.fillRect(x0 + w - b, y0, b, h);
  if (grid) { g.strokeStyle = 'rgba(0, 0, 0, 0.16)'; g.lineWidth = 1; g.beginPath(); for (let i = 0; i <= w + 1; i += s) { g.moveTo(x0 + i, y0); g.lineTo(x0 + i, y0 + h); } for (let i = 0; i <= h + 1; i += s) { g.moveTo(x0, y0 + i); g.lineTo(x0 + w, y0 + i); } g.stroke(); g.strokeStyle = 'rgba(255, 255, 255, 0.35)'; g.setLineDash([4, 6]); g.beginPath(); if (tall) { g.moveTo(x0, y0 + h / 2); g.lineTo(x0 + w, y0 + h / 2); } else { g.moveTo(x0 + w / 2, y0); g.lineTo(x0 + w / 2, y0 + h); } g.stroke(); g.setLineDash([]); }
  for (let r = 0; r < S.r; r++) for (let c = 0; c < S.c; c++) { const ch = at(c, r); if (ch === '.') continue; const same = (a, b) => at(a, b) === ch, L = tall ? [c - 1, r] : [c, r + 1], R = tall ? [c + 1, r] : [c, r - 1], U = tall ? [c, r - 1] : [c - 1, r], D = tall ? [c, r + 1] : [c + 1, r]; piece(g, ch, x0 + (tall ? c : S.r - 1 - r) * s, y0 + (tall ? r : c) * s, s, { l: wall(...L), r: wall(...R), u: wall(...U), d: wall(...D), l2: same(...L), r2: same(...R), u2: same(...U), d2: same(...D) }); }
}
const thumbs = new Map();
export function thumb(d) { if (thumbs.has(d)) return thumbs.get(d); const m = decode(d); if (!m) return ''; const S = SIZES[m.size], s = 12, c = document.createElement('canvas'); c.width = S.r * s; c.height = S.c * s; draw(c.getContext('2d'), m, 0, 0, s); const u = c.toDataURL(); thumbs.set(d, u); return u; }

// ---------------------------------------------------------------- a map from nothing
export function surprise() {
  const R = (a, b) => a + ((Math.random() * (b - a + 1)) | 0);
  for (let tries = 0; tries < 60; tries++) {
    const m = blank(R(0, 1), R(0, LOOKS.length - 1)), S = SIZES[m.size], half = S.r / 2, set = (c, r, ch) => { if (c < 0 || r < 0 || c >= S.c || r >= S.r || isBase(m, r)) return; m.cells[r * S.c + c] = ch; m.cells[(S.r - 1 - r) * S.c + S.c - 1 - c] = ch; }, free = (c, r, w, d) => { for (let z = r - 1; z <= r + d; z++) for (let x = c - 1; x <= c + w; x++) if (x >= 0 && x < S.c && (z >= S.r || (z >= 0 && m.cells[z * S.c + x] !== '.'))) return false; return true; };
    const spot = (w, d, fn) => { for (let i = 0; i < 30; i++) { const c = R(0, S.c - w), r = R(BASE + 1, half - d); if (r > BASE && free(c, r, w, d)) { fn(c, r); return; } } };
    for (let i = 0; i < 1 + m.size; i++) { const w = R(5, 7), d = R(4, 6); spot(w, d, (c, r) => room(m, c, r, c + w - 1, r + d - 1, set)); }
    if (Math.random() < 0.6) spot(3, 5, (c, r) => { for (let x = 0; x < 3; x++) for (let z = 1; z < 4; z++) set(c + x, r + z, 'p'); set(c + 1, r, 'r'); set(c + 1, r + 4, 'r'); });
    for (let i = 0; i < 2 + m.size * 2; i++) { const ax = Math.random() < 0.5; spot(ax ? 3 : 1, ax ? 1 : 3, (c, r) => { for (let q = 0; q < 3; q++) set(c + (ax ? q : 0), r + (ax ? 0 : q), 'k'); }); }
    for (let i = 0; i < 4 + m.size * 3; i++) { const ch = Math.random() < 0.5 ? 'b' : 's'; spot(2, 1, (c, r) => { set(c, r, ch); set(c + 1, r, ch); }); }
    for (const ch of 'cccCCttggxi') spot(1, 1, (c, r) => set(c, r, ch)); if (check(m).open) return m;
  }
  return blank(0, 0);
}
// walls around a rectangle, with doors and windows where they make sense
function room(m, c0, r0, c1, r1, set) {
  const w = c1 - c0, d = r1 - r0, mc = (c0 + c1) >> 1, mr = (r0 + r1) >> 1; for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) { if (c > c0 && c < c1 && r > r0 && r < r1) continue; set(c, r, 'w'); }
  if (w < 2 || d < 2) return; set(mc, r0, 'd'); set(mc, r1, 'd'); if (d >= 3) { set(c0, mr, 'd'); set(c1, mr, d >= 4 ? 'd' : 'n'); } for (const c of [c0 + 1, c1 - 1]) if (Math.abs(c - mc) > 0) { set(c, r0, 'n'); set(c, r1, 'n'); }
}

// ---------------------------------------------------------------- the editor
export class Maker {
  constructor(game) {
    this.game = game; this.feed = new MapFeed(this); this.view_ = 'all'; this.el = $('maker'); this.cv = $('mk-canvas'); this.g = this.cv.getContext('2d'); this.m = null; this.tool = 'w'; this.mirror = true; this.undo = []; this.back = -1; this.view = { s: 1, x: 0, y: 0 }; this.ptr = new Map(); this.msg = ''; this.ask = '';
    $('mk-tools').innerHTML = [['room', 'Room'], ['.', 'Eraser'], ...Object.entries(PIECES).map(([id, p]) => [id, p.name])].map(([id, n]) => `<button data-t="${id}"><canvas width="44" height="44"></canvas><span>${n}</span></button>`).join('');
    for (const b of $('mk-tools').children) { const g = b.firstChild.getContext('2d'), t = b.dataset.t; g.translate(6, 6); if (t === '.') { g.strokeStyle = '#ff7a6a'; g.lineWidth = 5; g.beginPath(); g.moveTo(5, 5); g.lineTo(27, 27); g.moveTo(27, 5); g.lineTo(5, 27); g.stroke(); } else if (t === 'room') { g.strokeStyle = '#f1eadb'; g.lineWidth = 5; g.strokeRect(3, 3, 26, 26); g.fillStyle = '#ffd34d'; g.fillRect(10, 26, 12, 6); } else piece(g, t, 0, 0, 32); b.onclick = () => { game.ui.click(); this.pick(t); }; }
    const on = (id, fn) => { $(id).onclick = () => { game.ui.click(); fn(); }; };
    on('mk-back', () => this.close()); on('mk-undo', () => this.revert()); on('mk-mirror', () => { this.mirror = !this.mirror; this.bar(); }); on('mk-clear', () => { if (this.ask !== 'clear') { this.confirm('clear'); return; } this.ask = ''; this.keep(); this.m.cells.fill('.'); this.draw(); this.bar(); }); on('mk-zoom', () => { this.zoom(this.view.s > 1 ? 1 : 2); }); on('mk-look3', () => this.look()); on('mk-play', () => this.play());
    $('mk-size').innerHTML = SIZES.map((s, i) => `<option value="${i}">${s.name}</option>`).join(''); $('mk-size').onchange = (e) => this.resize(+e.target.value); $('mk-look').innerHTML = LOOKS.map((s, i) => `<option value="${i}">${s.name}</option>`).join(''); $('mk-look').onchange = (e) => { this.keep(); this.m.look = +e.target.value; this.draw(); };
    $('mk-name').onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') e.target.blur(); }; window.addEventListener('keydown', (e) => { if (this.open && (e.ctrlKey || e.metaKey) && e.code === 'KeyZ' && document.activeElement !== $('mk-name')) { e.preventDefault(); this.revert(); } }); new ResizeObserver(() => { if (this.open) this.fit(); }).observe(this.cv.parentElement);
    this.pointers(); on('mk-return', () => this.unlook());
  }
  get open() { return !this.el.classList.contains('hidden'); }
  get data() { return this.game.profile.data; }
  start(entry, i = -1) { this.m = entry ? decode(entry.d) : surprise(); this.back = i; this.undo = []; this.view = { s: 1, x: 0, y: 0 }; $('mk-name').value = entry ? entry.n : 'My map'; this.base = entry ? entry.n + entry.d : ''; this.el.classList.remove('hidden'); this.pick(this.tool); this.fit(); this.bar(); }
  confirm(k) { this.ask = k; this.bar(); setTimeout(() => { if (this.ask === k) { this.ask = ''; this.bar(); } }, 3500); }
  pick(t) { this.tool = t; for (const b of $('mk-tools').children) b.classList.toggle('on', b.dataset.t === t); }
  bar() { if (!this.m) return; $('mk-size').value = this.m.size; $('mk-look').value = this.m.look; $('mk-undo').disabled = !this.undo.length; $('mk-mirror').classList.toggle('on', this.mirror); $('mk-clear').textContent = this.ask === 'clear' ? 'Sure?' : 'Clear'; $('mk-zoom').textContent = this.view.s > 1 ? 'Zoom out' : 'Zoom in'; const ok = check(this.m).open; $('mk-note').textContent = ok ? (this.frame().tall ? 'Blue starts at the bottom, red at the top.' : 'Blue starts on the left, red on the right.') : 'There is no way through from blue to red. Open a path.'; $('mk-note').classList.toggle('bad', !ok); $('mk-play').disabled = !ok; }
  keep() { this.undo.push({ ...this.m, cells: this.m.cells.slice() }); if (this.undo.length > 60) this.undo.shift(); }
  revert() { const u = this.undo.pop(); if (u) { this.m = u; this.draw(); this.bar(); } }
  // a new size keeps what is in the middle
  resize(size) { this.keep(); const a = this.m, A = SIZES[a.size], B = SIZES[size], n = blank(size, a.look), dc = (B.c - A.c) / 2, dr = (B.r - A.r) / 2; for (let r = 0; r < B.r; r++) for (let c = 0; c < B.c; c++) { const x = c - dc, z = r - dr; if (x >= 0 && z >= 0 && x < A.c && z < A.r && !isBase(n, r)) n.cells[r * B.c + c] = a.cells[z * A.c + x]; } this.m = n; this.zoom(1); this.bar(); }

  // ----- painting
  fit() { const p = this.cv.parentElement, r = Math.min(2, window.devicePixelRatio || 1), w = p.clientWidth, h = p.clientHeight; if (!w || !h || !this.m) return; this.cv.width = Math.round(w * r); this.cv.height = Math.round(h * r); this.draw(); }
  frame() { const S = SIZES[this.m.size], W = this.cv.width, H = this.cv.height, v = this.view, tall = H > W, X = tall ? S.c : S.r, Y = tall ? S.r : S.c, s = Math.min((W - 12) / X, (H - 12) / Y) * v.s, w = X * s, h = Y * s, cl = (o, full, room) => (full <= room ? (room - full) / 2 : Math.max(room - full - 6, Math.min(6, (room - full) / 2 + o))); return { s, x: cl(v.x, w, W), y: cl(v.y, h, H), S, tall }; }
  zoom(s) { this.view = { s, x: 0, y: 0 }; this.draw(); this.bar(); }
  draw() { const { s, x, y, tall } = this.frame(), g = this.g; g.clearRect(0, 0, this.cv.width, this.cv.height); draw(g, this.m, x, y, s, true, tall); if (this.box) { const [a, b, c, d] = this.box, S = SIZES[this.m.size]; g.strokeStyle = '#ffd34d'; g.lineWidth = 3; const lo = tall ? [Math.min(a, c), Math.min(b, d)] : [S.r - 1 - Math.max(b, d), Math.min(a, c)], n = [Math.abs(a - c) + 1, Math.abs(b - d) + 1]; if (!tall) n.reverse(); g.strokeRect(x + lo[0] * s, y + lo[1] * s, n[0] * s, n[1] * s); } }
  at(e) { const b = this.cv.getBoundingClientRect(), { s, x, y, S, tall } = this.frame(), px = ((e.clientX - b.left) / b.width) * this.cv.width, py = ((e.clientY - b.top) / b.height) * this.cv.height, i = Math.floor((px - x) / s), j = Math.floor((py - y) / s); return tall ? [i, j] : [j, S.r - 1 - i]; }
  set(c, r, ch) { const m = this.m, S = SIZES[m.size]; if (c < 0 || r < 0 || c >= S.c || r >= S.r || isBase(m, r)) return; m.cells[r * S.c + c] = ch; if (this.mirror) m.cells[(S.r - 1 - r) * S.c + S.c - 1 - c] = ch; }
  line(a, b, ch) { const n = Math.max(1, Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])); for (let i = 0; i <= n; i++) this.set(Math.round(a[0] + ((b[0] - a[0]) * i) / n), Math.round(a[1] + ((b[1] - a[1]) * i) / n), ch); }
  pointers() {
    const cv = this.cv, P = this.ptr; cv.oncontextmenu = (e) => e.preventDefault(); const mid = () => { const l = [...P.values()]; return { x: (l[0].x + l[1].x) / 2, y: (l[0].y + l[1].y) / 2, d: Math.hypot(l[0].x - l[1].x, l[0].y - l[1].y) }; };
    cv.onpointerdown = (e) => { e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (x) { /* made-up pointer */ } P.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (document.activeElement === $('mk-name')) $('mk-name').blur();
      if (P.size === 2) { if (this.stroke) { this.stroke = null; this.box = null; this.revert(); } this.pinch = { ...mid(), s: this.view.s, vx: this.view.x, vy: this.view.y }; return; } if (P.size > 2) return; this.keep(); const p = this.at(e); this.stroke = { last: p, ch: e.button === 2 ? '.' : this.tool }; if (this.stroke.ch === 'room') this.box = [...p, ...p]; else this.set(...p, this.stroke.ch); this.draw(); };
    cv.onpointermove = (e) => { if (!P.has(e.pointerId)) return; P.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (P.size === 2 && this.pinch) { const q = mid(), k = this.cv.width / this.cv.getBoundingClientRect().width; this.view.s = Math.max(1, Math.min(4, (this.pinch.s * q.d) / Math.max(20, this.pinch.d))); this.view.x = this.pinch.vx + (q.x - this.pinch.x) * k; this.view.y = this.pinch.vy + (q.y - this.pinch.y) * k; this.draw(); return; } const t = this.stroke; if (!t) return; const p = this.at(e); if (p[0] === t.last[0] && p[1] === t.last[1]) return; if (t.ch === 'room') { this.box[2] = p[0]; this.box[3] = p[1]; } else this.line(t.last, p, t.ch); t.last = p; this.draw(); };
    const up = (e) => { if (!P.delete(e.pointerId)) return; this.pinch = null; if (this.stroke && !P.size) { if (this.box) { const [a, b, c, d] = this.box, S = SIZES[this.m.size], cl = (v, lo, hi) => Math.max(lo, Math.min(hi, v)); this.box = null; room(this.m, cl(Math.min(a, c), 0, S.c - 1), cl(Math.min(b, d), BASE, S.r - BASE - 1), cl(Math.max(a, c), 0, S.c - 1), cl(Math.max(b, d), BASE, S.r - BASE - 1), (x, z, ch) => this.set(x, z, ch)); } this.stroke = null; const u = this.undo[this.undo.length - 1]; if (u && u.cells.join('') === this.m.cells.join('')) this.undo.pop(); this.draw(); } this.bar(); }; cv.onpointerup = up; cv.onpointercancel = up;
    cv.onwheel = (e) => { e.preventDefault(); this.zoom(e.deltaY < 0 ? Math.min(3, this.view.s + 0.5) : Math.max(1, this.view.s - 0.5)); };
  }

  // ----- keeping, looking, playing
  save() {
    const e = { n: cleanName($('mk-name').value), d: encode(this.m) }, l = myMaps(this.data).slice(); if (this.back < 0 && !this.undo.length && e.n + e.d === this.base) return e; if (this.back >= 0 && l[this.back]) { if (l[this.back].n === e.n && l[this.back].d === e.d) return l[this.back]; if (l[this.back].by) { l.unshift(e); this.back = 0; } else l[this.back] = e; } else { l.unshift(e); this.back = 0; }
    register(e); const had = l.findIndex((x, i) => i !== this.back && x.n === e.n && x.d === e.d); if (had >= 0) { l.splice(had, 1); if (had < this.back) this.back--; } this.data.maps = l.slice(0, MAX_MAPS); this.game.profile.save(); return e;
  }
  close() { this.save(); this.view_ = 'mine'; this.el.classList.add('hidden'); this.game.ui.buildMatchOptions(); this.game.ui.setTab('maker'); }
  play() { const e = this.save(); this.resume = true; this.el.classList.add('hidden'); this.game.startCustom(register(e)); }
  // back from a match that was started here
  wake() { if (this.backTo) { this.backTo = false; this.game.ui.setTab('maker'); return; } if (!this.resume) return; this.resume = false; this.game.ui.showMenu('maker'); this.el.classList.remove('hidden'); this.fit(); this.bar(); }
  async look() { const e = this.save(); this.el.classList.add('hidden'); if (await this.game.showMap(register(e))) { this.game.ui.hideAll(); $('mk-return').classList.remove('hidden'); } else this.el.classList.remove('hidden'); }
  unlook() { $('mk-return').classList.add('hidden'); this.game.ui.showMenu('maker'); this.el.classList.remove('hidden'); this.fit(); }

  // ----- the page with all your maps
  render(el) {
    const seg = `<div class="seg soc-seg mk-seg">${[['all', 'Community maps'], ['mine', 'My maps']].map(([k, n]) => `<button class="seg-btn${this.view_ === k ? ' selected' : ''}" data-v="${k}">${n}</button>`).join('')}</div>`, tabs = () => { for (const b of el.querySelectorAll('[data-v]')) b.onclick = () => { this.game.ui.click(); this.view_ = b.dataset.v; this.render(el); }; };
    if (this.view_ === 'all') { this.feed.fetch(); const h = seg + this.feed.html(thumb); if (el._html === h) return; el._html = h; el.innerHTML = h; tabs(); this.feed.wire(el); return; }
    const l = myMaps(this.data), html = seg + `<div class="mk-top panel"><div><h2>Map maker</h2><p class="hint">Build a map from walls, crates and platforms, play it with bots or friends, and share it with a code.</p><div class="mk-row"><button id="mk-new" class="primary-btn">New map</button><button id="mk-rand" class="ghost-btn">Surprise me</button></div></div>
      <div><h2>Got a code?</h2><p class="hint">Type the code of a friend's map.</p><div class="field"><input id="mk-code" class="txt" maxlength="9" placeholder="Map code" autocomplete="off" autocapitalize="characters" /><button id="mk-get" class="primary-btn">Get map</button></div></div></div>${this.msg ? `<p class="cl-msg">${this.msg}</p>` : ''}
      <div class="mk-list">${l.map((e, i) => `<div class="mk-card"><img src="${thumb(e.d)}" alt="" /><div class="mk-info"><b>${esc(e.n)}</b><small>${e.by ? `by ${esc(e.by)}` : `${SIZES[+e.d[2]].name}, ${LOOKS[+e.d[1]].name.toLowerCase()}`}</small></div><div class="mk-row"><button class="primary-btn" data-a="play" data-i="${i}">Play</button><button class="ghost-btn" data-a="edit" data-i="${i}">${e.by ? 'Copy and edit' : 'Edit'}</button><button class="ghost-btn" data-a="share" data-i="${i}">Share</button>${e.by ? '' : `<button class="ghost-btn${this.feed.isOut(e) ? ' on' : ''}" data-a="pub" data-i="${i}">${this.feed.isOut(e) ? 'Unpublish' : 'Publish'}</button>`}<button class="ghost-btn${this.ask === 'del' + i ? ' danger' : ''}" data-a="del" data-i="${i}">${this.ask === 'del' + i ? 'Sure?' : 'Delete'}</button></div></div>`).join('') || '<p class="hint">You have no maps yet. Make one, or tap Surprise me and change what you get.</p>'}</div>`;
    if (el._html === html) return; const code = $('mk-code') ? $('mk-code').value : ''; el._html = html; el.innerHTML = html; tabs(); if (code) $('mk-code').value = code; const ui = this.game.ui, show = () => this.render(el), full = () => { if (l.length < MAX_MAPS) return false; this.msg = `You can keep ${MAX_MAPS} maps. Delete one first.`; show(); return true; };
    $('mk-new').onclick = () => { ui.click(); this.msg = ''; if (!full()) { this.start({ n: 'My map', d: encode(blank(0, 0)) }); this.base = ''; } }; $('mk-rand').onclick = () => { ui.click(); this.msg = ''; if (!full()) this.start(); };
    const get = async () => { ui.click(); if (full()) return; this.msg = 'Looking for it…'; show(); const r = await fetchMap(this.game.account, $('mk-code').value); if (r.map) $('mk-code').value = ''; this.msg = r.error || this.add(r.map); show(); }; $('mk-get').onclick = get; $('mk-code').onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') get(); };
    for (const b of el.querySelectorAll('[data-a]')) b.onclick = async () => { ui.click(); const i = +b.dataset.i, e = myMaps(this.data)[i], a = b.dataset.a; this.msg = ''; if (a === 'edit') this.start(e, i); else if (a === 'play') this.game.startCustom(register(e)); else if (a === 'del') { if (this.ask !== 'del' + i) { this.ask = 'del' + i; setTimeout(() => { if (this.ask === 'del' + i) { this.ask = ''; show(); } }, 3500); } else { this.ask = ''; this.data.maps = l.filter((x) => x !== e); this.game.profile.save(); ui.buildMatchOptions(); } show(); } else { this.msg = 'One moment…'; show(); this.msg = a === 'pub' ? await this.feed.publish(e, !this.feed.isOut(e)) : await this.shared(e); show(); } };
  }
  add(e) { const id = register(e), l = myMaps(this.data); if (!id) return 'That map is broken.'; if (l.some((x) => x.n === e.n && x.d === e.d)) return `You already have ${esc(e.n)}.`; if (e.by === this.game.account.name) delete e.by; this.data.maps = [e, ...l].slice(0, MAX_MAPS); this.game.profile.save(); this.game.ui.buildMatchOptions(); return `You got <b>${esc(e.n)}</b>${e.by ? ` by ${esc(e.by)}` : ''}.`; }
  async shared(e) { const r = await share(this.game.account, e); if (r.error) return r.error; let copied = ''; try { await navigator.clipboard.writeText(location.origin + location.pathname + '?map=' + r.code); copied = ' A link to it is copied too.'; } catch (x) { /* no clipboard */ } return `The code for ${esc(e.n)} is <b class="mk-code">${r.code}</b>.${copied} If you change the map it gets a new code.`; }
  // ?map=CODE
  async fromLink() { const c = new URLSearchParams(location.search).get('map'); if (!c) return; this.view_ = 'mine'; this.game.ui.showMenu('maker'); this.msg = 'Getting the map…'; this.game.ui.setTab('maker'); const a = this.game.account; for (let i = 0; i < 60 && !a.cloudAvailable; i++) await new Promise((r) => setTimeout(r, 250)); const r = await fetchMap(a, c); this.msg = r.error || this.add(r.map); if (this.game.ui.tab === 'maker') this.render($('tab-maker')); }
}

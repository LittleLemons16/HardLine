// Community maps: every map its maker has published, with the ones people liked most lately at the top.
// A published map is its names/map:<code> page with a `pub` time on it. A like is a page of its own, names/like:<code>:<uid>, so anyone can add or take back theirs.
import { SIZES, LOOKS, decode, encode, cleanName, codeOf, register, myMaps } from './custommap.js';

const WEEK = 6048e5, FRESH = 12e4, OFF = 'Can\'t connect right now. Try again in a moment.', CODE = /^[2-9A-Z]{7}$/;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5C5.500 16 2.500 12.6 2.500 8.900 2.500 6 4.700 3.900 7.400 3.900c1.900 0 3.500 1 4.600 2.700 1.100-1.700 2.700-2.700 4.600-2.700 2.700 0 4.900 2.100 4.900 5 0 3.700-3 7.100-9.500 11.600z"/></svg>'.replace(/(\.\d)00/g, '$1');

export class MapFeed {
  constructor(maker) { this.maker = maker; this.game = maker.game; this.maps = new Map(); this.likes = new Map(); this.at = 0; this.sort = 'top'; this.msg = ''; this.busy = false; }
  get acc() { return this.game.account; }
  get data() { return this.game.profile.data; }
  get hidden() { return Array.isArray(this.data.hid) ? this.data.hid : []; }
  // only maps that are whole, and whose code fits what is in them
  read(doc) { const d = doc && doc.map ? doc : null, m = d && d.pub > 0 && decode(d.d); if (!m) return; const e = { n: cleanName(d.n), d: encode(m), by: String(d.by || '').replace(/[^A-Za-z0-9_]/g, '').slice(0, 14), uid: d.uid, pub: +d.pub }; e.code = codeOf(e.n, e.d); if (e.n === d.n && e.d === d.d && !this.hidden.includes(e.code)) this.maps.set(e.code, e); }
  async fetch(now) {
    const a = this.acc; if (!a || !a.cloudAvailable || this.busy || (!now && Date.now() - this.at < FRESH)) return; this.busy = true; this.at = Date.now();
    try {
      const col = () => a.db.collection('names'), [pub, liked] = await Promise.all([col().orderBy('pub', 'desc').limit(120).get(), col().orderBy('la', 'desc').limit(500).get()]); this.maps.clear(); this.likes.clear(); for (const s of pub.docs) this.read(s.data());
      for (const s of liked.docs) { const l = s.data(), c = String(l.like || ''); if (!CODE.test(c) || !l.uid) continue; const q = this.likes.get(c) || { n: 0, week: 0, me: false }; q.n++; if (Date.now() - l.la < WEEK) q.week++; if (l.uid === a.uid) q.me = true; this.likes.set(c, q); }
      // liked maps that are too old to be in the list of new ones
      const more = [...this.likes].filter(([c]) => !this.maps.has(c)).sort((x, y) => y[1].n - x[1].n).slice(0, 15); await Promise.all(more.map(async ([c]) => { try { const s = await a.db.doc('names/map:' + c.toLowerCase()).get(); if (s.exists) this.read(s.data()); } catch (e) { /* gone */ } })); this.msg = '';
    } catch (e) { this.msg = OFF; this.at = Date.now() - FRESH + 5000; } this.busy = false; this.show();
  }
  heart(c) { return this.likes.get(c) || { n: 0, week: 0, me: false }; }
  async like(code) {
    const a = this.acc; if (!a || !a.cloudAvailable) { this.msg = OFF; this.show(); return; } const q = { ...this.heart(code) }, ref = a.db.doc(`names/like:${code.toLowerCase()}:${a.uid}`), was = q.me; q.me = !was; q.n = Math.max(0, q.n + (was ? -1 : 1)); q.week = Math.max(0, q.week + (was ? -1 : 1)); this.likes.set(code, q); this.show();
    try { if (was) await ref.delete(); else await ref.set({ uid: a.uid, like: code, la: Date.now() }); } catch (e) { this.at = 0; this.fetch(true); }
  }
  // puts one of your own maps on the page, or takes it off again
  async publish(e, on = true) {
    const a = this.acc; if (!a || !a.cloudAvailable) return OFF; if (!a.hasName) return 'Pick a name first: tap your player at the top.'; if (e.by) return 'Only the player who made this map can publish it.';
    const m = decode(e.d); if (on && m && m.cells.filter((c) => c !== '.').length < 12) return 'Build a bit more first: this map is nearly empty.';
    const code = codeOf(e.n, e.d), ref = a.db.doc('names/map:' + code.toLowerCase()); try { const s = await ref.get(); if (s.exists && s.data().uid !== a.uid) return 'Somebody else already shared exactly this map.'; if (s.exists) await ref.update({ pub: on ? Date.now() : 0, by: a.name }); else if (on) await ref.set({ uid: a.uid, map: 1, n: e.n, d: e.d, by: a.name, at: Date.now(), pub: Date.now() }); } catch (x) { return OFF; }
    this.data.pub = [...new Set([...(this.data.pub || []).filter((c) => c !== code), ...(on ? [code] : [])])].slice(-60); this.game.profile.save(); this.at = 0; return on ? `${esc(e.n)} is on the community page now. Everybody can play it.` : `${esc(e.n)} is off the community page.`;
  }
  isOut(e) { return !e.by && (this.data.pub || []).includes(codeOf(e.n, e.d)); }
  list() { const l = [...this.maps.values()]; if (this.sort === 'new') return l.sort((x, y) => y.pub - x.pub); if (this.sort === 'liked') return l.filter((e) => this.heart(e.code).me); const v = (e) => this.heart(e.code).week * 3 + this.heart(e.code).n; return l.sort((x, y) => v(y) - v(x) || y.pub - x.pub); }
  play(e) { this.maker.backTo = true; this.game.startCustom(register(e)); }
  hide(e) { this.data.hid = [...this.hidden, e.code].slice(-200); this.maps.delete(e.code); this.game.profile.save(); this.show(); }
  show() { const ui = this.game.ui; if (ui && ui.showing && ui.showing('maker')) this.maker.render(document.getElementById('tab-maker')); }
  html(thumb) {
    const a = this.acc, l = this.list(), top = this.sort === 'top' && l.length > 3 && this.heart(l[0].code).n ? l[0] : null, kept = new Set(myMaps(this.data).map((e) => e.n + e.d));
    const likes = (e) => { const q = this.heart(e.code); return `<button class="mf-like${q.me ? ' on' : ''}" data-like="${e.code}" aria-pressed="${q.me}" aria-label="Like">${HEART}<b>${q.n}</b></button>`; }, info = (e) => `<div class="mk-info"><b>${esc(e.n)}</b><small>${e.by ? `by ${esc(e.by)}, ` : ''}${SIZES[+e.d[2]].name.toLowerCase()}, ${LOOKS[+e.d[1]].name.toLowerCase()}</small></div>`, keep = (e) => (e.uid === (a && a.uid) ? '' : `<button class="ghost-btn" data-keep="${e.code}" ${kept.has(e.n + e.d) ? 'disabled' : ''}>${kept.has(e.n + e.d) ? 'Kept' : 'Keep'}</button>`);
    return (top ? `<div class="mf-top panel"><img src="${thumb(top.d)}" alt="" /><div><small>Featured map</small><h2>${esc(top.n)}</h2><p>${top.by ? `by ${esc(top.by)}. ` : ''}The most liked map right now.</p><div class="mk-row"><button class="primary-btn" data-play="${top.code}">Play</button>${keep(top)}${likes(top)}</div></div></div>` : '')
      + `<div class="seg mf-seg">${[['top', 'Popular'], ['new', 'New'], ['liked', 'Liked by you']].map(([k, n]) => `<button class="seg-btn${this.sort === k ? ' selected' : ''}" data-sort="${k}">${n}</button>`).join('')}</div>${this.msg ? `<p class="cl-msg">${this.msg}</p>` : ''}`
      + `<div class="mk-list">${l.filter((e) => e !== top).slice(0, 60).map((e) => `<div class="mk-card"><img src="${thumb(e.d)}" alt="" /><div class="mf-head">${info(e)}${likes(e)}</div><div class="mk-row"><button class="primary-btn" data-play="${e.code}">Play</button>${keep(e)}<button class="ghost-btn mf-hide" data-hide="${e.code}">Hide</button></div></div>`).join('') || (top ? '' : `<p class="hint">${!a || !a.cloudAvailable ? 'Go online to see maps from other players.' : this.busy || !this.at ? 'Loading maps…' : this.sort === 'liked' ? 'Tap the heart on a map you like and you can find it here.' : 'No maps here yet. Publish one of yours and be the first.'}</p>`)}</div>`;
  }
  wire(el) {
    const ui = this.game.ui, each = (k, fn) => { for (const b of el.querySelectorAll(`[data-${k}]`)) b.onclick = () => { ui.click(); const v = b.dataset[k]; fn(this.maps.get(v), v); }; };
    each('sort', (_, v) => { this.sort = v; this.show(); }); each('like', (e, v) => this.like(v)); each('play', (e) => e && this.play(e)); each('hide', (e) => e && this.hide(e)); each('keep', (e) => { if (e) { this.msg = this.maker.add({ n: e.n, d: e.d, by: e.by }); this.show(); } });
  }
}

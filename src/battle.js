// Clan battles: from Friday noon to Monday noon (UTC) two clans race for the most XP.
// Signing up is a page of its own, names/war:<weekend>:<tag>. Whoever signs up next is your rival, so every player works out the same pairs.
import { spanText } from './event.js';
import { CAMOS } from './weapondata.js';

const WEEK = 6048e5, OPEN = 2592e5, FIRST = Date.UTC(2026, 0, 2, 12), TAG = /^[A-Z0-9]{2,5}$/, HOUSE = { tag: 'GHST', name: 'Ghost Company', house: true }, PACE = 4500;
export const SHARE = 1500, WIN_XP = 5000, LOSE_XP = 2000, CAMO = 'warbanner';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])), num = (n) => Math.round(+n || 0).toLocaleString();

// k: this weekend while it runs, and otherwise the one that just ended
export function weekend(t = Date.now()) { const k = Math.floor((t - FIRST) / WEEK), start = FIRST + k * WEEK, live = t < start + OPEN; return { k, live, left: live ? start + OPEN - t : start + WEEK - t, done: Math.min(1, (t - start) / OPEN), next: live ? k : k + 1 }; }
// what you added yourself; it only counts for the clan you earned it in
export const mine = (d) => { const w = weekend(), b = d.bt; return b && b.k === w.k && b.t === (d.clan || '') ? b : { k: w.k, t: d.clan || '', xp: 0 }; };
export function earn(d, n) { if (!d.clan || !weekend().live) return; const b = { ...mine(d) }; b.xp += Math.round(n); d.bt = b; }
export const battleCard = (d) => { const b = mine(d); return { bw: b.xp ? b.k : 0, bx: b.xp }; };
export const mergeBattle = (a, b) => ({ bt: !a.bt || !b.bt ? a.bt || b.bt : a.bt.k !== b.bt.k ? (a.bt.k > b.bt.k ? a.bt : b.bt) : { ...(a.bt.xp >= b.bt.xp ? a.bt : b.bt), ...(a.bt.paid || b.bt.paid ? { paid: a.bt.paid || b.bt.paid } : {}) }, bwon: Math.max(a.bwon || 0, b.bwon || 0) });

export class Battle {
  constructor(clan) { this.clan = clan; this.at = 0; this.sides = null; this.in = false; this.old = null; }
  get db() { return this.clan.acc.db; }
  get data() { return this.clan.data; }
  // everyone who signed up for a weekend, in the order they did
  async list(k) { const s = await this.db.collection('names').where('war', '==', k).limit(200).get(), had = new Set(); return s.docs.map((d) => d.data()).filter((e) => TAG.test(e.tag || '') && e.uid).map((e) => ({ tag: e.tag, name: String(e.name || e.tag).slice(0, 20), at: +e.at || 0 })).sort((a, b) => a.at - b.at || (a.tag < b.tag ? -1 : 1)).filter((e) => !had.has(e.tag) && had.add(e.tag)); }
  rivalIn(l, tag) { const i = l.findIndex((e) => e.tag === tag); return i < 0 ? null : l[i ^ 1] || HOUSE; }
  async score(tag, k) { const l = await this.clan.people(tag); return { n: l.length, xp: l.reduce((n, p) => n + (p.bw === k && p.uid !== this.clan.acc.uid ? p.bx : 0), 0), top: l }; }
  async load(k, over) {
    const tag = this.clan.tag, l = await this.list(k), r = this.rivalIn(l, tag); if (!r) return null; const us = await this.score(tag, k), them = r.house ? { n: us.n, xp: Math.round(PACE * Math.max(1, us.n) * (over ? 1 : weekend().done)) } : await this.score(r.tag, k), own = mine(this.data); if (own.k === k) us.xp += own.xp; return { k, us: us.xp, them: them.xp, rival: r, own: own.k === k ? own.xp : 0 };
  }
  async fetch(now) {
    const c = this.clan; if (!c.tag || !c.acc.cloudAvailable || (!now && Date.now() - this.at < 12e4)) return; this.at = Date.now(); const w = weekend();
    try { this.ask = w.next; this.in = (await this.list(w.next)).some((e) => e.tag === c.tag); this.sides = w.live && this.in ? await this.load(w.k) : null; this.old = w.live ? null : await this.load(w.k, true); if (this.old) this.settle(); } catch (e) { this.at = Date.now() - 1e5; } c.show();
  }
  enter() {
    const c = this.clan; return c.run(async () => { const w = weekend(), tag = c.tag, ref = this.db.doc(`names/war:${w.next}:${tag.toLowerCase()}`); if (!(await ref.get()).exists) await ref.set({ uid: c.acc.uid, war: w.next, tag, name: c.info ? c.info.name : tag, at: Date.now() }); await this.fetch(true); return w.live ? 'You are in. Every XP your clan earns until Monday counts.' : 'You are in. The battle starts on Friday.'; });
  }
  // the prize, once, for everyone who did their part
  settle() {
    const o = this.old, d = this.data, b = mine(d), g = this.clan.game; if (b.k !== o.k || b.paid || b.xp < SHARE) return; const won = o.us > o.them; d.bt = { ...b, paid: won ? 2 : 1 }; const was = g.stats; g.noXp = false; g.stats = null; g.awardXp(won ? WIN_XP : LOSE_XP); g.stats = was;
    if (won) { d.bwon = (d.bwon || 0) + 1; d.evc = [...new Set([...(d.evc || []), CAMO])]; } g.profile.save(); g.account.markDirty(); this.clan.msg = won ? `Your clan won the battle! +${num(WIN_XP)} XP and the ${CAMOS[CAMO].name} camo.` : `The battle is over. +${num(LOSE_XP)} XP for fighting.`;
  }
  html() {
    const c = this.clan, w = weekend(), side = (t, n, xp, cls) => `<div class="${cls}"><span class="cl-tag">${esc(t)}</span><div><b>${num(xp)}</b><small>${esc(n)}</small></div></div>`, name = c.info ? c.info.name : c.tag;
    const vs = (o, text) => `<div class="bt-vs">${side(c.tag, name, o.us, 'us')}<em>vs</em>${side(o.rival.tag, o.rival.name, o.them, 'them')}</div><div class="bt-bar"><i style="width:${o.us + o.them ? Math.max(4, Math.min(96, (o.us / (o.us + o.them)) * 100)) : 50}%"></i></div><p class="hint">${text}</p>`;
    const body = !c.tag ? '<p class="hint">Join a clan or start one, and fight another clan every weekend.</p>' : w.live && this.sides ? vs(this.sides, `${spanText(w.left)} left. You added ${num(this.sides.own)} XP. ${this.sides.rival.house ? 'No other clan is free yet, so you fight a clan of bots until one signs up.' : ''}`)
      : (this.old ? vs(this.old, this.old.us > this.old.them ? 'Your clan won the last battle.' : 'You lost the last battle. Next time!') : '') + (this.in ? `<p>You are signed up. The battle starts in ${spanText(w.left)}.</p>` : `<button id="bt-go" class="primary-btn">Sign up for ${w.live ? 'this' : 'the next'} battle</button>`);
    return `<div class="panel bt"><h2>Clan battle <span class="note">${w.live ? `ends in ${spanText(w.left)}` : `starts in ${spanText(w.left)}`}</span></h2>${body}<div class="bt-prize"><i style="background:linear-gradient(135deg, ${CAMOS[CAMO].colors.map((x, i, l) => `${x} ${(i / l.length) * 100}%, ${x} ${((i + 1) / l.length) * 100}%`).join(', ')})"></i><p>The clan with the most XP from Friday to Monday wins the <b>${CAMOS[CAMO].name}</b> camo and ${num(WIN_XP)} XP each. Earn at least ${num(SHARE)} XP yourself to get the prize.${this.data.bwon ? ` Battles won: ${this.data.bwon}.` : ''}</p></div></div>`;
  }
}

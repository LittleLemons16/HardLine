// Clans: a group of friends with a short tag by their names, and a race between clans that starts again every Monday.
// What a clan is sits in names/clan:<tag>, owned by its leader. Who is in it, and what they earned this week, is on each player's own card.
import { Battle, battleCard, earn } from './battle.js';
const TAG = /^[A-Z0-9]{2,5}$/, NAME = /^[A-Za-z0-9][A-Za-z0-9 ]{1,18}[A-Za-z0-9]$/, DAY = 864e5;
export const CLAN_GOAL = 60000, CLAN_SHARE = 1500, CLAN_XP = 3000, CLAN_MAX = 40;
export const weekKey = (t = Date.now()) => { const d = new Date(t); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - ((d.getUTCDay() + 6) % 7) * DAY).toISOString().slice(0, 10); };
export const weekLeft = (t = Date.now()) => Date.parse(weekKey(t)) + 7 * DAY - t;
// a player's name with their clan in front of it
export const tagged = (name, tag) => (TAG.test(tag || '') ? `[${tag}] ${name}` : name);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (n) => Math.round(+n || 0).toLocaleString();

export class Clan {
  constructor(game) { this.game = game; this.battle = new Battle(this); this.info = null; this.members = []; this.table = []; this.at = 0; this.msg = ''; this.busy = false; this.asked = ''; }
  get acc() { return this.game.account; }
  get data() { return this.game.profile.data; }
  get tag() { const t = this.data.clan; return TAG.test(t || '') ? t : ''; }
  get leads() { return !!(this.info && this.acc && this.info.uid === this.acc.uid); }
  doc(tag) { return this.acc.db.doc('names/clan:' + tag.toLowerCase()); }
  // XP you earned this week
  week() { const w = this.data.wk, k = weekKey(); return w && w.k === k ? w : { k, xp: 0 }; }
  earned(n) { if (!(n > 0)) return; const w = { ...this.week() }; w.xp += Math.round(n); this.data.wk = w; earn(this.data, n); }
  // the part of it other players can see
  card() { const t = this.tag, w = this.week(); return { ct: t, cw: t ? w.k : '', cx: w.xp, ...battleCard(this.data) }; }
  wear(tag) { this.data.clan = tag; this.game.profile.save(); const a = this.acc; a.publishPlayer(); a.markDirty(); const n = this.game.net; if (n && n.room) n.setPresence({ ct: tag }); }

  async run(fn) {
    if (this.busy) return; const a = this.acc; this.msg = ''; if (!a || !a.cloudAvailable) this.msg = 'Can\'t connect right now. Try again in a moment.'; else if (!a.hasName) this.msg = 'Pick a name first: tap your player at the top.';
    if (this.msg) { this.show(); return; } this.busy = true; this.show(); try { this.msg = (await fn()) || ''; } catch (e) { this.msg = 'That did not work. Try again in a moment.'; } this.busy = false; this.show();
  }
  create(tag, name) {
    tag = String(tag || '').trim().toUpperCase(); name = String(name || '').trim().replace(/\s+/g, ' ');
    return this.run(async () => {
      if (!TAG.test(tag)) return 'The tag needs 2 to 5 letters or numbers.'; if (!NAME.test(name)) return 'The name needs 3 to 20 letters or numbers.';
      if ((await this.doc(tag).get()).exists) return `The tag ${tag} is already taken.`; await this.doc(tag).set({ uid: this.acc.uid, clan: 1, tag, name, out: [], at: Date.now() }); this.wear(tag); await this.fetch(true); return '';
    });
  }
  join(tag) {
    tag = String(tag || '').trim().toUpperCase().replace(/[[\]]/g, '');
    return this.run(async () => {
      if (!TAG.test(tag)) return 'Type the clan\'s tag: 2 to 5 letters or numbers.'; const s = await this.doc(tag).get(); if (!s.exists || !s.data().clan) return `There is no clan with the tag ${tag}.`;
      if ((s.data().out || []).includes(this.acc.uid)) return 'The leader of this clan has removed you.'; if ((await this.people(tag)).length >= CLAN_MAX) return 'This clan is full.'; this.wear(tag); await this.fetch(true); return '';
    });
  }
  // a leader who goes hands the clan to whoever earned the most
  leave() { return this.run(async () => { const tag = this.tag; if (this.leads) { const next = this.members.find((m) => m.uid !== this.acc.uid); if (next) await this.doc(tag).update({ uid: next.uid }); else await this.doc(tag).delete(); } this.gone(); return ''; }); }
  gone() { this.info = null; this.members = []; this.at = 0; this.wear(''); }
  kick(uid) { return this.run(async () => { if (!this.leads || uid === this.acc.uid) return ''; const out = [...(this.info.out || []), uid].slice(-200); await this.doc(this.tag).update({ out }); this.info.out = out; this.members = this.members.filter((m) => m.uid !== uid); return ''; }); }
  async people(tag) { const s = await this.acc.db.collection('players').where('ct', '==', tag).limit(60).get(), k = weekKey(); return s.docs.map((d) => d.data()).filter((p) => p.uid && p.name).map((p) => ({ uid: String(p.uid), name: String(p.name).slice(0, 14), level: +p.level || 1, xp: p.cw === k ? Math.max(0, +p.cx || 0) : 0, bw: +p.bw || 0, bx: Math.max(0, +p.bx || 0) })); }

  // looks everything up; at most every two minutes unless something changed
  async fetch(now) {
    this.battle.fetch(now); const a = this.acc, tag = this.tag; if (!a || !a.cloudAvailable || (!now && Date.now() - this.at < 12e4)) return; this.at = Date.now(); const k = weekKey();
    try {
      if (tag) {
        const s = await this.doc(tag).get(); if (this.tag !== tag) return; if (!s.exists || !s.data().clan || (s.data().out || []).includes(a.uid)) { this.gone(); this.at = Date.now(); this.msg = s.exists ? 'You were removed from your clan.' : 'Your clan does not exist any more.'; }
        else { const d = s.data(); this.info = { uid: d.uid, tag, name: String(d.name || tag).slice(0, 20), out: Array.isArray(d.out) ? d.out : [] }; const l = (await this.people(tag)).filter((p) => p.uid !== a.uid && !this.info.out.includes(p.uid)); l.push({ uid: a.uid, name: a.name, level: this.game.profile.level, xp: this.week().xp, me: true }); this.members = l.sort((x, y) => y.xp - x.xp).slice(0, CLAN_MAX); this.reward(); }
      } else { this.info = null; this.members = []; }
      const all = await a.db.collection('players').where('cw', '==', k).limit(400).get(), sum = new Map(); for (const d of all.docs) { const p = d.data(); if (!TAG.test(p.ct || '') || p.uid === a.uid) continue; const e = sum.get(p.ct) || { tag: p.ct, xp: 0, n: 0 }; e.xp += Math.max(0, +p.cx || 0); e.n++; sum.set(p.ct, e); }
      if (this.tag) sum.set(this.tag, { tag: this.tag, xp: this.total, n: this.members.length, mine: true }); this.table = [...sum.values()].filter((e) => e.xp > 0 || e.mine).sort((x, y) => y.xp - x.xp).slice(0, 25);
    } catch (e) { this.at = Date.now() - 1e5; } this.show();
  }
  get total() { return this.members.reduce((n, m) => n + m.xp, 0); }
  // everyone who did their part gets the week's bonus once
  reward() { const w = this.week(), g = this.game; if (w.paid || this.total < CLAN_GOAL || w.xp < CLAN_SHARE) return; this.data.wk = { ...w, paid: 1 }; g.noXp = false; const was = g.stats; g.stats = null; g.awardXp(CLAN_XP); g.stats = was; g.profile.save(); g.account.markDirty(); this.msg = `Your clan reached this week's goal. You got ${num(CLAN_XP)} XP!`; g.ui.updateChip(); }
  show() { const ui = this.game.ui; if (ui && ui.showing && ui.showing('social')) renderClan(ui, document.getElementById('soc-clan')); }
}

export function renderClan(ui, el) {
  const c = ui.game.clan, a = c.acc, w = c.week(), h = Math.ceil(weekLeft() / 36e5), left = h > 48 ? `${Math.ceil(h / 24)} days left` : `${h} hour${h > 1 ? 's' : ''} left`, note = c.busy ? '<p class="cl-msg">One moment…</p>' : c.msg ? `<p class="cl-msg">${esc(c.msg)}</p>` : '';
  const keep = [...el.querySelectorAll('input')].map((i) => [i.id, i.value]), had = document.activeElement && el.contains(document.activeElement) ? document.activeElement.id : '';
  const table = c.table.length ? `<div class="dc-board">${c.table.map((t, i) => `<div class="${t.mine ? 'mine' : ''}"><i>${i + 1}</i><b>[${esc(t.tag)}] <small>${t.n} player${t.n === 1 ? '' : 's'}</small></b><span>${num(t.xp)}</span></div>`).join('')}</div>` : `<p class="hint">${a && a.cloudAvailable ? 'No clan has earned anything yet this week.' : 'Can\'t connect right now.'}</p>`;
  const mine = c.tag ? `<div class="cl-head"><span class="cl-tag">${esc(c.tag)}</span><div><h2>${esc(c.info ? c.info.name : 'Your clan')}</h2><p>${c.members.length || 1} of ${CLAN_MAX} players. Friends can join with the tag <b>${esc(c.tag)}</b>.</p></div></div>${note}
      <div class="cl-goal"><div><b>Weekly goal</b><span>${num(c.total)} of ${num(CLAN_GOAL)} XP</span></div><div class="xp"><i style="width:${Math.min(100, (c.total / CLAN_GOAL) * 100)}%"></i></div><small>${w.paid ? 'Reached! You have your bonus.' : `Reach it together and everyone who earned ${num(CLAN_SHARE)} XP gets ${num(CLAN_XP)} more. You: ${num(w.xp)}.`}</small></div>
      <div>${c.members.map((m, i) => `<div class="fr-row bd${m.me ? ' me-row' : ''}"><span class="place">${i + 1}</span><b>${esc(m.name)}</b>${c.info && m.uid === c.info.uid ? '<i>Leader</i>' : ''}<i>Level ${num(m.level)}</i><strong>${num(m.xp)}</strong>${c.leads && !m.me ? `<button class="ghost-btn${c.asked === m.uid ? ' danger' : ''}" data-kick="${esc(m.uid)}" aria-label="Remove from clan">${c.asked === m.uid ? 'Remove?' : '✕'}</button>` : ''}</div>`).join('')}</div>
      <button id="cl-leave" class="ghost-btn${c.asked === 'leave' ? ' danger' : ''}">${c.asked === 'leave' ? 'Yes, leave the clan' : 'Leave clan'}</button>`
    : `<h2>Join a clan</h2><p class="hint">Ask a friend for their clan's tag.</p>${note}<div class="field"><input id="cl-join" class="txt" maxlength="5" placeholder="Tag" autocomplete="off" autocapitalize="characters" /><button id="cl-join-go" class="primary-btn">Join</button></div>
      <h2 class="gap">Start your own</h2><p class="hint">The tag shows up in front of your name in every match.</p><div class="field"><input id="cl-tag" class="txt short" maxlength="5" placeholder="Tag" autocomplete="off" autocapitalize="characters" /><input id="cl-name" class="txt" maxlength="20" placeholder="Clan name" autocomplete="off" /><button id="cl-new" class="primary-btn">Create</button></div>`;
  const html = `${c.battle.html()}<div class="cols"><div class="panel">${mine}</div><div class="panel"><h2>Clans this week <span class="note">${left}</span></h2><p class="hint">All XP that members earn counts. It starts again every Monday.</p>${table}</div></div>`; if (el._html === html) return; el._html = html; el.innerHTML = html;
  for (const [id, v] of keep) { const i = document.getElementById(id); if (i) { i.value = v; if (id === had) i.focus(); } }
  const on = (id, fn) => { const b = document.getElementById(id); if (b) b.onclick = () => { ui.click(); fn(); }; }, val = (id) => document.getElementById(id).value, ask = (k, fn) => { if (c.asked === k) { c.asked = ''; fn(); } else { c.asked = k; setTimeout(() => { if (c.asked === k) { c.asked = ''; c.show(); } }, 4000); } c.show(); };
  on('bt-go', () => c.battle.enter()); on('cl-join-go', () => c.join(val('cl-join'))); on('cl-new', () => c.create(val('cl-tag'), val('cl-name'))); on('cl-leave', () => ask('leave', () => c.leave())); for (const b of el.querySelectorAll('[data-kick]')) b.onclick = () => { ui.click(); ask(b.dataset.kick, () => c.kick(b.dataset.kick)); };
  for (const [id, go] of [['cl-join', 'cl-join-go'], ['cl-name', 'cl-new'], ['cl-tag', 'cl-new']]) { const i = document.getElementById(id); if (i) i.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') document.getElementById(go).click(); }; }
}

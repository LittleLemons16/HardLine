// The daily challenge: the same map, gun and goal for everybody, a new one each day. Play it as often as you like; your best run counts.
import { Objective } from './objectives.js';
import { GUNS, defaultBuild } from './weapondata.js';
import { MAP_INFO, ZMAPS } from './mapinfo.js';
import { WILD } from './wildcards.js';

const GOALS = {
  kills: { text: 'Most kills in 3 minutes', unit: 'kills', time: 180, marks: [9, 16, 24] },
  heads: { text: 'Most headshots in 3 minutes', unit: 'headshots', time: 180, marks: [4, 8, 13] },
  life: { text: 'Most kills on one life', unit: 'kills', time: 300, marks: [5, 10, 17] },
  far: { text: 'Add up the distance of your kills. You have 3 minutes', unit: 'metres', time: 180, marks: [130, 260, 420] }
};
const HARD = { sniper: 0.6, marksman: 0.75, shotgun: 0.7, pistol: 0.7, lmg: 0.9 }, CARDS = ['moon', 'heads', 'turbo', 'boom'];
export const MEDALS = ['', 'Bronze', 'Silver', 'Gold'], MEDAL_XP = [0, 600, 1200, 2500];
// everyone's day changes at the same moment, so friends always play the same one
export const today = (d = new Date()) => d.toISOString().slice(0, 10);
export const msLeft = (d = new Date()) => Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1) - d;

let made = null;
export function plan(key = today()) {
  if (made && made.key === key) return made; let h = 2166136261; for (const c of 'daily' + key) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  const roll = (l) => { h = Math.imul(h ^ (h >>> 15), 2246822519) + 0x9e3779b9; h ^= h >>> 13; return l[(h >>> 0) % l.length]; };
  const map = roll(Object.keys(MAP_INFO).filter((m) => !ZMAPS[m] && !MAP_INFO[m].giant)), kind = roll(Object.keys(GOALS)), gun = roll(Object.values(GUNS).filter((g) => g.id !== 'minigun' && !(kind === 'far' && g.cat === 'shotgun')).map((g) => g.id)), wild = roll([0, 1, 2]) === 0 ? roll(CARDS) : 'none', G = GOALS[kind], k = (HARD[GUNS[gun].cat] || 1) * (kind === 'far' ? Math.min(1.5, MAP_INFO[map].max / 9) : 1);
  return (made = { key, map, kind, gun, wild, ...G, marks: G.marks.map((n) => (kind === 'far' ? Math.round((n * k) / 10) * 10 : Math.max(2, Math.round(n * k)))) });
}
export const medalOf = (p, score) => p.marks.filter((m) => score >= m).length;
export const dailyBuilds = () => [defaultBuild(plan().gun), defaultBuild(plan().gun === 'm1911' ? 'm9' : 'm1911')];
export const lineOf = (p) => `${GUNS[p.gun].name} on ${MAP_INFO[p.map].name}. ${p.text}.${p.wild !== 'none' ? ` ${WILD[p.wild].name}.` : ''}`;

// your runs today: { d, best, tries, medal }
export function record(profile) { const p = profile.data, k = today(); if (!p.daily || p.daily.d !== k) return { d: k, best: 0, tries: 0, medal: 0 }; return p.daily; }
// you and your friends, best first; only those who played today
export function board(game) {
  const a = game.account, r = record(game.profile), k = today(), rows = a ? a.friends.map((id) => a.profiles.get(id)).filter((p) => p && p.dd === k && p.ds > 0).map((p) => ({ name: p.name, score: p.ds })) : [];
  if (r.tries) rows.push({ name: game.myName(), score: r.best, me: true }); return rows.sort((x, y) => y.score - x.score || (x.me ? -1 : 1));
}

export class Daily extends Objective {
  constructor(game, group) {
    super(game, group); this.p = plan(); this.noKillScore = true; this.points = 0; this.clock = this.p.time; this.done = false; this.medal = 0;
    const r = record(game.profile), ahead = board(game).filter((q) => !q.me)[0]; this.old = r.best; this.beat = Math.max(r.best, ahead ? ahead.score : 0); this.rival = ahead && ahead.score > r.best ? ahead.name : ''; this.show();
  }
  perkOn() { return false; }
  show() { const g = this.game; g.teamScore = Math.round(this.points); g.enemyScore = Math.round(this.beat); g.hud.setScore(g.teamScore, g.enemyScore, g.limit); }
  onScore(info) {
    if (this.done) return; const k = this.p.kind, was = this.points, g = this.game; this.points += k === 'heads' ? (info.headshot ? 1 : 0) : k === 'far' ? Math.round(info.distance || 0) : 1; if (this.points === was) return;
    if (this.beat && was <= this.beat && this.points > this.beat) { g.hud.notify(this.rival ? `YOU PASSED ${this.rival.toUpperCase()}` : 'NEW PERSONAL BEST', 'Keep going!', 2.2, 'streak'); g.audio.power(); }
    const m = medalOf(this.p, this.points); if (m > this.medal) { this.medal = m; g.hud.medal(`${MEDALS[m]} Medal`, 0); g.audio.power(); } this.show();
  }
  onDeath(team) { if (team === 'blue' && this.p.kind === 'life') this.finish(2.2); }
  finish(wait) { if (this.done) return; this.done = true; this.wait = wait; }
  update(dt) {
    const g = this.game; if (!this.done && (this.clock = Math.max(0, this.clock - dt)) <= 0) this.finish(0.6);
    if (this.done && (this.wait -= dt) <= 0 && !this.told) { this.told = true; this.save(); g.finish(this.result.medal > 0, this.p.kind === 'life' && this.clock > 0 ? 'That was your one life' : 'Time is up'); }
  }
  save() {
    const g = this.game, d = g.profile.data, r = { ...record(g.profile) }, score = Math.round(this.points), medal = medalOf(this.p, score); let xp = 0; for (let m = r.medal + 1; m <= medal; m++) xp += MEDAL_XP[m];
    this.result = { score, medal, record: score > r.best && r.tries > 0, xp }; r.tries++; r.best = Math.max(r.best, score); r.medal = Math.max(r.medal, medal); d.daily = r; g.profile.save(); g.dailyResult = this.result;
  }
}

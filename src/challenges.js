// Daily and weekly challenges. Three of each, the same all day (or week), picked by date.
import { GUNS } from './weapondata.js';

const cat = (c) => (k) => k.cat === c;
// id: [text, goal for the day, goal for the week, what counts]
const LIST = {
  kills: ['Get # kills', 40, 300, () => true], heads: ['Get # headshots', 12, 80, (k) => k.headshot], ar: ['Get # kills with assault rifles', 20, 120, cat('ar')], smg: ['Get # kills with SMGs', 18, 110, cat('smg')], lmg: ['Get # kills with machine guns', 15, 90, cat('lmg')],
  shotgun: ['Get # kills with shotguns', 12, 70, cat('shotgun')], sniper: ['Get # kills with snipers or marksman rifles', 12, 70, (k) => k.cat === 'sniper' || k.cat === 'marksman'], pistol: ['Get # kills with pistols', 8, 45, cat('pistol')], knife: ['Get # knife kills', 5, 30, (k) => k.weapon === 'Knife'], frag: ['Get # grenade kills', 5, 30, (k) => k.weapon === 'Frag'],
  long: ['Get # kills from over 40 metres', 6, 35, (k) => k.distance > 40], undead: ['Drop # zombies', 60, 450, (k) => k.zombie]
};
const EVENTS = { win: ['Win # matches', 2, 10], match: ['Finish # matches', 3, 15], streak: ['Reach a streak of # kills', 5, 9, true], zround: ['Survive # rounds of Zombies in one game', 6, 12, true], obj: ['Capture a flag, plant or defuse # times', 3, 14] };
const ALL = { ...LIST, ...EVENTS };
export const DAY_XP = 1500, WEEK_XP = 6000;

const dayOf = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
function weekOf(d = new Date()) { const m = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)); return 'w' + dayOf(m); }
function choose(key, not = []) {
  let h = 2166136261; for (const c of key) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } const left = Object.keys(ALL).filter((k) => !not.includes(k)), out = [];
  while (out.length < 3) { h = Math.imul(h ^ (h >>> 15), 2246822519) + 0x9e3779b9; h ^= h >>> 13; out.push(left.splice((h >>> 0) % left.length, 1)[0]); } return out;
}

export class Challenges {
  constructor(game) { this.game = game; }
  // progress is kept with the profile, so it follows the player's account
  get data() {
    const p = this.game.profile.data, d = dayOf(), w = weekOf(), c = (p.ch ||= {}); if (c.d !== d) { c.d = d; c.dp = [0, 0, 0]; } if (c.w !== w) { c.w = w; c.wp = [0, 0, 0]; } if (this.key !== d + w) { this.key = d + w; this.day = choose('day' + d); this.week = choose('week' + w, this.day); } return c;
  }
  list() { const c = this.data, row = (ids, prog, wk) => ids.map((id, i) => { const goal = ALL[id][wk ? 2 : 1]; return { id, text: ALL[id][0].replace('#', goal), goal, have: Math.min(goal, prog[i]), done: prog[i] >= goal, xp: wk ? WEEK_XP : DAY_XP }; }); return { day: row(this.day, c.dp, false), week: row(this.week, c.wp, true) }; }
  get done() { const l = this.list(); return [...l.day, ...l.week].filter((c) => c.done).length; }
  kill(k) { const id = k.gunId || Object.keys(GUNS).find((q) => GUNS[q].name === k.weapon); const info = { ...k, cat: id && GUNS[id] ? GUNS[id].cat : '' }; this.bump((q) => LIST[q] && LIST[q][3](info) ? 1 : 0); }
  note(what, n = 1) { this.bump((q) => (q === what ? n : 0)); }
  bump(amount) {
    const g = this.game; if (g.noXp) return; const c = this.data; let hit = false;
    for (const [ids, prog, wk] of [[this.day, c.dp, false], [this.week, c.wp, true]]) ids.forEach((id, i) => {
      const a = amount(id), goal = ALL[id][wk ? 2 : 1]; if (!a || prog[i] >= goal) return; hit = true; prog[i] = ALL[id][3] === true ? Math.max(prog[i], a) : prog[i] + a; if (prog[i] < goal) return;
      const xp = wk ? WEEK_XP : DAY_XP; g.awardXp(xp); g.hud.notify(wk ? 'WEEKLY CHALLENGE DONE' : 'DAILY CHALLENGE DONE', `${ALL[id][0].replace('#', goal)}: +${xp.toLocaleString()} XP`, 3.4, 'streak'); g.audio.power();
    });
    if (hit) g.profile.save(true);
  }
}

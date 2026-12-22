// Skill rank: the first few bot matches place the player on one of the bot difficulties. From then
// on, matches against easier bots than that still work but earn no XP and no gun kills.
export const SKILLS = ['recruit', 'regular', 'skilled', 'veteran'];
export const PLACEMENT = 3;
const LABEL = { recruit: 'Recruit', regular: 'Regular', skilled: 'Skilled', veteran: 'Veteran' };
const WORTH = { recruit: 0, regular: 1, skilled: 2, veteran: 3, mixed: 1.9 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const newSkill = () => ({ games: 0, rating: 0, rank: -1 });
export const skillLabel = (rank) => LABEL[SKILLS[rank]] || '';

// How strong this match says the player is, on the same scale as WORTH.
export function matchRating(diff, st, win) {
  const kd = (st.kills + 0.5) / (st.deaths + 0.5);
  const acc = st.shots > 20 ? st.hits / st.shots : 0.25;
  const r = WORTH[diff] + clamp(Math.log2(kd) * 0.62, -1.5, 1.6) + clamp((acc - 0.25) * 1.6, -0.25, 0.35) +
    clamp((st.headshots / Math.max(4, st.kills) - 0.2) * 0.6, -0.1, 0.25) + (win ? 0.1 : -0.1);
  return clamp(r, -0.5, 3.6);
}

// Adds a finished match. Returns what changed: 'placed', 'up', 'down', or '' for no change.
export function addMatch(sk, diff, st, win) {
  if (WORTH[diff] === undefined || st.kills + st.deaths < 5) return '';
  const r = matchRating(diff, st, win);
  sk.games++;
  if (sk.rank < 0) {
    sk.rating += (r - sk.rating) / sk.games;
    if (sk.games < PLACEMENT) return '';
    sk.rank = clamp(Math.floor(sk.rating + 0.35), 0, 3);
    return 'placed';
  }
  sk.rating += (r - sk.rating) * 0.15;
  // it takes a clear run of good or bad matches to move, so the rank does not flicker
  if (sk.rank < 3 && sk.rating > sk.rank + 1.15) { sk.rank++; return 'up'; }
  if (sk.rank > 0 && sk.rating < sk.rank - 0.75) { sk.rank--; return 'down'; }
  return '';
}

// True when bots this easy no longer count for this player.
export const tooEasy = (sk, diff) => sk.rank > 0 && WORTH[diff] < sk.rank - 0.15;

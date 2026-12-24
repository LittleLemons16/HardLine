// The co-op missions: where they are played, what happens in them, and the stars you have earned. The rules are in missions.js.
// Steps: use = hold the button at each place, find = search the places, carry = bring things somewhere, lead = walk somebody there,
// hold = stay close until the clock runs out, exit = everybody into the helicopter.
// guards wait at the places, more = how many come after the alarm, gap = seconds between them, heavy = how many of those wear armour.
export const MISSIONS = {
  raid: {
    name: 'Night Shift', kind: 'Raid', map: 'foundry', look: { time: 'night', sky: 'map' }, par: 330, desc: 'Blow up their supplies, take the plans and get out before the whole place is after you.', win: 'The supplies are gone and we have their plans',
    lz: [47, 1], steps: [
      { k: 'use', say: 'Blow up the supplies', tip: 'Plant a charge on all three stacks', word: 'SUPPLIES', at: [[-45, -12], [2, -24], [42, -44]], prop: 'stack', boom: 5, need: 2.2, act: 'PLANT THE CHARGE', doing: 'PLANTING', guards: 7, more: 7, gap: 3.5 },
      { k: 'use', say: 'Take the plans', tip: 'They are in the office at the far end', word: 'PLANS', at: [[4, -70]], prop: 'desk', need: 1.8, act: 'TAKE THE PLANS', doing: 'TAKING THE PLANS', guards: 4, more: 6, gap: 4, heavy: 1 },
      { k: 'exit', say: 'Get to the helicopter', tip: 'It cannot wait for long', time: 95, more: 40, gap: 3, heavy: 1, loud: true }
    ]
  },
  rescue: {
    name: 'Safe Return', kind: 'Rescue', map: 'oldtown', look: { time: 'sunset', sky: 'map' }, par: 360, desc: 'Find the captive, set them free and keep them alive until help lands.', win: 'You brought the doctor home', vip: 'Dr. Amari',
    lz: [-33, 24], steps: [
      { k: 'find', say: 'Find Dr. Amari', tip: 'Search the three marked houses', word: 'SEARCH', at: [[-36, -43], [12, -45], [23, -11]], guards: 8, more: 6, gap: 4.5 },
      { k: 'use', say: 'Set Dr. Amari free', tip: 'Cut the ropes', word: 'DR. AMARI', at: 'vip', need: 2.6, act: 'CUT THE ROPES', doing: 'CUTTING THE ROPES', guards: 0, more: 5, gap: 4 },
      { k: 'lead', say: 'Bring Dr. Amari to the landing place', tip: 'The doctor follows whoever is closest', word: 'LANDING', r: 8, more: 12, gap: 4, heavy: 1, loud: true },
      { k: 'hold', say: 'Hold on until the helicopter lands', tip: 'Stay close to Dr. Amari', word: 'HOLD', secs: 40, r: 13, more: 40, gap: 2.4, heavy: 2, loud: true, call: true },
      { k: 'exit', say: 'Get in!', tip: 'Everybody to the helicopter', time: 45, more: 20, gap: 3, loud: true }
    ]
  },
  escape: {
    name: 'Whiteout', kind: 'Escape', map: 'whiteout', look: { time: 'map', sky: 'snow' }, par: 390, desc: 'Cut off in a snowstorm. Get the radio running, call for help and fight your way out.', win: 'You made it out of the storm',
    lz: [32, -30], base: [-15, 4], steps: [
      { k: 'carry', say: 'Bring fuel to the radio', tip: 'Walk over a can to pick it up', word: 'FUEL', at: [[-36, -9], [18, 27], [33, 12]], to: 'RADIO', prop: 'can', guards: 6, more: 9, gap: 4 },
      { k: 'hold', say: 'Send the signal', tip: 'Stay close to the radio until it is through', word: 'RADIO', secs: 50, r: 12, more: 40, gap: 2.4, heavy: 2, loud: true, base: true },
      { k: 'exit', say: 'Run for the helicopter', tip: 'The storm is closing in', time: 80, more: 40, gap: 2.8, heavy: 1, loud: true }
    ]
  }
};
export const MISSION_ORDER = Object.keys(MISSIONS);
export const isMs = (gm) => Object.prototype.hasOwnProperty.call(MISSIONS, gm);
export const msOfMap = (map) => MISSION_ORDER.find((id) => MISSIONS[id].map === map) || '';
export const MS_POWER = { recruit: 0.7, regular: 1, skilled: 1.25, veteran: 1.5, mixed: 1.2 };
// what each star asks for
export const starGoals = (id) => { const p = MISSIONS[id].par; return ['Finish the mission', 'Lose one life at most', `Be done in ${Math.floor(p / 60)}:${String(p % 60).padStart(2, '0')}`]; };
const own = (d) => (d && d.ms) || {};
export const starsOf = (d, id) => { const r = own(d)[id]; return r ? r.g.filter(Boolean).length : 0; };
export const allStars = (d) => MISSION_ORDER.reduce((n, id) => n + starsOf(d, id), 0);
export const starRow = (n, of = 3) => `<span class="stars">${Array.from({ length: of }, (_, i) => `<i class="${i < n ? 'on' : ''}">★</i>`).join('')}</span>`;
const both = (a, b) => (!a || !b ? a || b : { g: [0, 1, 2].map((i) => (a.g[i] || b.g[i] ? 1 : 0)), t: Math.min(a.t || 1e9, b.t || 1e9) });
// stars add up over several runs; returns how many are new
export function noteMission(d, id, g, t) { const was = starsOf(d, id); d.ms = { ...own(d), [id]: both(own(d)[id], { g, t: Math.round(t) }) }; return starsOf(d, id) - was; }
export const mergeMissions = (a, b) => ({ ms: Object.fromEntries(MISSION_ORDER.map((id) => [id, both(own(a)[id], own(b)[id])]).filter(([, r]) => r)) });

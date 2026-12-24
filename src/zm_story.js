// The story behind the three Zombies maps, told on pages pinned to their walls, and small upgrades that stay with you.
// Pages and upgrades belong to a player, not to a game, so nothing here is shared with the others in a room.
import { THREE, V, flat, SITE, ROOMS } from './zm_stage.js';
import { CAMOS } from './weapondata.js';
import { icon } from './icons.js';

export const PAGES = {
  candlewick: { name: 'Candlewick', by: 'Diary of Ambrose Vane, ringmaster', list: [
    ['The Organ', 'I bought the organ from a man who would not touch it. He asked for one coin, and a promise never to play the last song. I laughed. People pay well for a good story.'],
    ['Small Crowds', 'Every evening fewer visitors go home than came in. The girl at the gate counted twice to be sure. We have told her to stop counting.'],
    ['Five Candles', 'The old fire-eater puts five candles around the ring each night. She says they keep the listeners outside. On the ninth of October the wind blew them out.'],
    ['The Last Song', 'They begged for one more, and I had played all the others. It is a beautiful tune. I do not remember my hands stopping.'],
    ['After the Fire', 'Note from the constable: forty burned tents and not one body. The ones we found all hum the same tune. We are putting them on the night train north. Nobody else will have them.']] },
  frostholt: { name: 'Frostholt', by: 'Log of Osric Pell, stationmaster', list: [
    ['Night Train', '22:40. Special train from Candlewick. Six wagons, with the doors nailed shut from the outside. I have been told not to ask.'],
    ['Snow on the Line', '23:15. The pass is closed. The train has to wait at my platform. The passengers do not knock. They hum.'],
    ['The Clock', '01:30. I stopped the big clock so nobody would see how long we have been waiting. It strikes anyway.'],
    ['An Open Door', '04:00. The porter opened a wagon because he heard his wife inside. His wife has been dead for eleven years.'],
    ['One Wagon', '05:10. One wagon got through before the rest came out. It is on its way to the infirmary at Ravenmoor. I sent a telegram ahead. God forgive me, I wrote "harmless".']] },
  ravenmoor: { name: 'Ravenmoor', by: 'Notes of Ida Crane, night nurse', list: [
    ['New Patients', 'Twelve patients from Frostholt. No fever, no pulse, very polite. The doctor says the pulse must be a mistake.'],
    ['The Warden', 'The Warden has locked the gates and dropped the key down the well. It is for their own good, he says. This morning I heard him humming.'],
    ['Five Ravens', 'Five ravens have sat on the roof since the wagon came. They never eat. I think they are counting us.'],
    ['A Cure', 'I found it in an old song book: the last song has to be answered by the one who played it. The organ is still at the fair, where all of this began.'],
    ['To Whoever Reads This', 'I am walking back to Candlewick with my last candle. If I do not make it, someone has to give all three their rest: the Warden, the Stationmaster and the Ringmaster.']] }
};
export const LAST = ['Ida\'s Candle', 'The Ringmaster sat at his organ in the dark. He did not turn around. "How many came tonight?" he asked. "Nobody," I said. "They have all gone home." He nodded, closed the lid, and blew out my candle. When I lit it again, the chair was empty. I still hum the tune sometimes. It is only a tune now.'];
const ORDER = ['candlewick', 'frostholt', 'ravenmoor'], ALL = 15, COINS = { page: 8, boss: 5, secret: 25, all: 100 };

// name, what each of the three levels does, and the text for a level
export const UPGRADES = {
  purse: ['Deep Pockets', [150, 300, 500], (v) => `Start with ${v} more points`, 'coin'], hide: ['Thick Skin', [0.94, 0.88, 0.8], (v) => `Take ${Math.round((1 - v) * 100)}% less damage`, 'plate'],
  ammo: ['Extra Pouches', [1.12, 1.25, 1.4], (v) => `Carry ${Math.round((v - 1) * 100)}% more ammo`, 'bandolier'], hammer: ['Carpenter', [0.82, 0.66, 0.5], (v) => `Board windows ${Math.round((1 / v - 1) * 100)}% faster`, 'hammer'],
  hands: ['Field Medic', [0.88, 0.76, 0.62], (v) => `Revive friends ${Math.round((1 / v - 1) * 100)}% faster`, 'quickfix'], luck: ['Regular Customer', [50, 100, 200], (v) => `The mystery crate costs ${v} less`, 'box'],
  long: ['Slow Burn', [3, 6, 10], (v) => `Power-ups last ${v} seconds longer`, 'timer'], blade: ['Sharp Edge', [1.3, 1.7, 2.2], (v) => `Your knife hits ${Math.round((v - 1) * 100)}% harder`, 'knife']
};
export const PRICE = [15, 40, 80];
const lvl = (d, id) => Math.max(0, Math.min(3, (d.zup && d.zup[id]) | 0)), spent = (d) => Object.keys(UPGRADES).reduce((n, id) => n + PRICE.slice(0, lvl(d, id)).reduce((a, b) => a + b, 0), 0);
// what an upgrade is worth to this player, or `none` without it
export const boon = (game, id, none) => { const l = lvl(game.profile.data, id); return l ? UPGRADES[id][1][l - 1] : none; };
export const coins = (d) => Math.max(0, (d.zct || 0) - spent(d));
export const pagesOf = (d) => (Array.isArray(d.zpg) ? d.zpg : []);
export function gain(game, n) { const d = game.profile.data; d.zct = (d.zct || 0) + n; }
export function buy(game, id) { const d = game.profile.data, l = lvl(d, id); if (l > 2 || coins(d) < PRICE[l]) return false; d.zup = { ...(d.zup || {}), [id]: l + 1 }; game.profile.save(); if (game.account) game.account.markDirty(); return true; }
export const mergeStory = (a, b) => ({ zct: Math.max(a.zct || 0, b.zct || 0), zpg: [...new Set([...pagesOf(a), ...pagesOf(b)])], zup: Object.fromEntries(Object.keys(UPGRADES).map((id) => [id, Math.max(lvl(a, id), lvl(b, id))])), zfree: { ...(a.zfree || {}), ...(b.zfree || {}) } });

// ---------------------------------------------------------------- pages on the walls
let paper = null;
function sheet() {
  if (paper) return paper; const c = document.createElement('canvas'); c.width = 128; c.height = 176; const g = c.getContext('2d'); g.fillStyle = '#d9c79d'; g.beginPath(); g.moveTo(6, 4); for (let i = 0; i < 9; i++) g.lineTo(14 + i * 12.5, 3 + (i % 2) * 4); for (let i = 0; i < 12; i++) g.lineTo(124 - (i % 3) * 3, 10 + i * 13.5); for (let i = 0; i < 9; i++) g.lineTo(116 - i * 12.5, 172 - (i % 2) * 5); g.closePath(); g.fill(); g.save(); g.clip();
  const s = g.createRadialGradient(40, 130, 5, 40, 130, 70); s.addColorStop(0, 'rgba(110,70,30,0.42)'); s.addColorStop(1, 'rgba(110,70,30,0)'); g.fillStyle = s; g.fillRect(0, 0, 128, 176); g.strokeStyle = '#3a2a1c'; g.lineWidth = 2.2; for (let y = 34; y < 156; y += 13) { g.beginPath(); g.moveTo(16, y); const e = y > 140 ? 60 : 96 + ((y * 7) % 14); for (let x = 16; x < e; x += 4) g.lineTo(x, y + Math.sin(x * 1.7 + y) * 2.4); g.stroke(); } g.lineWidth = 4; g.beginPath(); g.moveTo(30, 18); g.lineTo(92, 17); g.stroke(); g.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return (paper = new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.4, roughness: 0.95, emissive: 0xffe2a8, emissiveMap: t, emissiveIntensity: 0.28, side: THREE.DoubleSide }));
}
// Looks for five free bits of wall, in five different rooms. Nothing is left to chance, so every game has them in the same places.
export function places(game) {
  const nav = game.ai.nav, ray = game.physics, out = [], rooms = Object.entries(ROOMS).filter(([r]) => r !== 'yard'), from = V(), dir = V(), used = [...SITE.windows, ...SITE.doors, ...SITE.perks, ...SITE.boxes, ...SITE.guns, SITE.power, SITE.blade], rail = SITE.trap.train ? SITE.trap.z : null;
  // can you walk from this spot to a door of the room?
  const reached = (x, z, room) => {
    const i = Math.floor((x - nav.minX) / nav.cell), j = Math.floor((z - nav.minZ) / nav.cell), k = nav.idx(i, j); if (!nav.valid[k]) return false; const doors = SITE.doors.filter((d) => d.a === room || d.b === room), seen = new Set([k]), q = [k];
    for (let n = 0; n < q.length && n < 6000; n++) { const c = q[n], cx = nav.minX + ((c % nav.nx) + 0.5) * nav.cell, cz = nav.minZ + (Math.floor(c / nav.nx) + 0.5) * nav.cell; if (doors.some((d) => Math.hypot(d.x - cx, d.z - cz) < 1.7)) return true; const nb = nav.neighbors[c]; if (nb) for (let m = 0; m < nb.length; m += 2) if (nb[m + 1] <= 1.5 && !seen.has(nb[m])) { seen.add(nb[m]); q.push(nb[m]); } } return false;
  };
  const test = (room, x, z, dx, dz) => {
    // flat wall behind it at three spots, nothing in front, and somewhere to stand
    let at = 0; for (const [s, y] of [[0, 1.5], [-0.26, 1.72], [0.26, 1.72], [0, 1.25], [0, 1.85]]) { from.set(x + dz * s, y, z + dx * s); const h = ray.raycast(from, dir.set(dx, 0, dz), 3); if (!h || (at && Math.abs(h.t - at) > 0.015)) return null; at ||= h.t; } if (at < 0.75 || at > 2.6) return null;
    const px = x + dx * at, pz = z + dz * at, sx = px - dx * 0.9, sz = pz - dz * 0.9; if (rail !== null && Math.abs(pz - rail) < 2.6) return null; if (used.some((o) => Math.hypot(o.x - px, o.z - pz) < 1.9)) return null; from.set(x, 0.5, z); const low = ray.raycast(from, dir, 3); if (low && low.t < at - 0.1) return null; if (!reached(sx, sz, room)) return null; return { x: px - dx * 0.07, z: pz - dz * 0.07, r: Math.atan2(-dx, -dz), sx, sz };
  };
  for (const [room, [x0, z0, x1, z1]] of rooms) {
    if (out.length === 5) break; let best = null; const w = x1 - x0, d = z1 - z0;
    for (const f of [0.18, 0.82, 0.33, 0.67, 0.5, 0.1, 0.9]) { for (const c of [[x0 + 1.4, z0 + d * f, -1, 0], [x1 - 1.4, z0 + d * f, 1, 0], [x0 + w * f, z0 + 1.4, 0, -1], [x0 + w * f, z1 - 1.4, 0, 1]]) { best = test(room, ...c); if (best) break; } if (best) break; } if (best) out.push({ ...best, room });
  }
  return out;
}
export function hang(z) {
  const id = z.game.map.id, B = PAGES[id]; z.pages = []; if (!B) return; const have = new Set(pagesOf(z.game.profile.data));
  places(z.game).forEach((p, i) => { const key = `${id}:${i}`; if (have.has(key)) return; const gr = new THREE.Group(); gr.position.set(p.x, 1.55, p.z); gr.rotation.y = p.r; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.46), sheet()); m.rotation.z = ((i * 37) % 11 - 5) * 0.018; gr.add(m); z.root.add(gr); const glow = z.kit.sprite(0xffd890, 0.9, gr, 0, 0, 0.12, 0.35); z.pages.push({ kind: 'page', key, i, gr, glow, pos: V(p.x, 0, p.z), room: p.room }); });
}
export function page(z, o) { const t = PAGES[z.game.map.id].list[o.i][0]; return { label: `READ THE PAGE: ${t.toUpperCase()}`, hold: 0.15, act: () => read(z, o) }; }
function read(z, o) {
  const g = z.game, d = g.profile.data, id = g.map.id, [title, text] = PAGES[id].list[o.i]; z.root.remove(o.gr); z.pages = z.pages.filter((q) => q !== o); z._things = null; if (pagesOf(d).includes(o.key)) return; d.zpg = [...pagesOf(d), o.key]; gain(g, COINS.page); g.audio.cloth(1.2); const n = pagesOf(d).filter((k) => k.startsWith(id + ':')).length; show(title, text, `${PAGES[id].name}, page ${n} of 5. +${COINS.page} grave coins`);
  if (pagesOf(d).length >= ALL && !(d.evc || []).includes('candlelight')) { d.evc = [...(d.evc || []), 'candlelight']; gain(g, COINS.all); g.awardXp(5000); setTimeout(() => { if (g.state === 'playing') g.hud.notify('ALL 15 PAGES FOUND', `${CAMOS.candlelight.name} camo, and the last page is in your book`, 6, 'streak'); }, 6000); } g.profile.save(); if (g.account) g.account.markDirty();
}
let timer = 0;
function show(title, text, foot) { const e = document.getElementById('zpage'); e.innerHTML = '<b></b><p></p><small></small>'; e.children[0].textContent = title; e.children[1].textContent = text; e.children[2].textContent = foot; e.classList.remove('gone'); clearTimeout(timer); timer = setTimeout(() => e.classList.add('gone'), 5000 + text.length * 45); }
export function put(z) { clearTimeout(timer); document.getElementById('zpage').classList.add('gone'); z.pages = []; }
export function tick(z, t) { for (const p of z.pages) p.glow.material.opacity = 0.26 + Math.sin(t * 2.4 + p.i) * 0.14; }
// what a game pays: a coin for every round, more after ten, and extra for bosses and the secret
export const forRounds = (n) => n + Math.max(0, n - 10);
export function earned(z, what) { gain(z.game, COINS[what]); z.coins = (z.coins || 0) + COINS[what]; }
export function freed(game) { const d = game.profile.data; d.zfree = { ...(d.zfree || {}), [game.map.id]: 1 }; }

// ---------------------------------------------------------------- the page in the menu
export function renderStory(ui, el) {
  const g = ui.game, d = g.profile.data, have = new Set(pagesOf(d)), bank = coins(d), all = have.size >= ALL, open = ui.zmPage;
  const up = Object.entries(UPGRADES).map(([id, [name, v, say, glyph]]) => { const l = lvl(d, id), full = l > 2, cost = PRICE[l]; return `<div class="zu${full ? ' full' : ''}"><i>${icon(glyph)}</i><div><b>${name}</b><span>${say(v[Math.min(2, l)])}</span><em>${[0, 1, 2].map((k) => `<u class="${k < l ? 'on' : ''}"></u>`).join('')}</em></div>${full ? '<strong>Full</strong>' : `<button class="${bank >= cost ? 'primary-btn' : 'ghost-btn'}" data-buy="${id}" ${bank >= cost ? '' : 'disabled'}><s class="coin"></s>${cost}</button>`}</div>`; }).join('');
  const book = ORDER.map((id) => `<div class="zb"><img src="./maps/${id}.jpg" alt=""><div><h3>${PAGES[id].name}${d.zfree && d.zfree[id] ? '<em>Set free</em>' : ''}</h3><p>${PAGES[id].by}</p><div class="zb-list">${PAGES[id].list.map(([t], i) => { const k = `${id}:${i}`; return have.has(k) ? `<button data-page="${k}" class="${open === k ? 'on' : ''}">${t}</button>` : `<button disabled>Page ${i + 1}</button>`; }).join('')}</div></div></div>`).join(''), cur = open === 'last' ? LAST : open ? PAGES[open.split(':')[0]].list[+open.split(':')[1]] : null;
  const html = `<div class="zs-top panel"><div><h1>Zombies</h1><p>Find the pages hidden in the three maps, and spend grave coins on upgrades that always stay with you.</p></div><div class="zs-coins"><s class="coin"></s><b>${bank.toLocaleString()}</b><span>grave coins</span></div><button id="zs-play" class="primary-btn go">Play Zombies</button></div>
    <div class="cols"><div class="panel"><h2>Upgrades</h2><p class="hint">One coin for every round, two after round 10. ${COINS.boss} for a boss, ${COINS.page} for a page and ${COINS.secret} for a map's secret.</p><div class="zu-list">${up}</div></div>
    <div class="panel"><h2>The story <span class="note">${have.size} of ${ALL} pages</span></h2>${cur ? `<div class="zs-read"><b>${cur[0]}</b><p>${cur[1]}</p></div>` : `<p class="hint">${have.size ? 'Tap a page to read it.' : 'Look for torn pages on the walls while you play.'}</p>`}${book}<button class="zb-last${open === 'last' ? ' on' : ''}" data-page="last" ${all ? '' : 'disabled'}>${all ? LAST[0] : 'Find all 15 pages to read how it ends'}</button></div></div>`;
  if (el._html === html) return; el._html = html; el.innerHTML = html; const again = () => renderStory(ui, el);
  document.getElementById('zs-play').onclick = () => { ui.click(); ui.playZombies(); }; for (const b of el.querySelectorAll('[data-buy]')) b.onclick = () => { if (buy(g, b.dataset.buy)) { g.audio.init(); g.audio.power(); } again(); }; for (const b of el.querySelectorAll('[data-page]')) b.onclick = () => { ui.click(); ui.zmPage = ui.zmPage === b.dataset.page ? '' : b.dataset.page; again(); };
}

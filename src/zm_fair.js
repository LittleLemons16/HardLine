// Candlewick's own parts: a carousel that throws off whatever stands on it, and the secret of the five singing horses.
import { THREE, V, flat, rnd, SITE } from './zm_stage.js';
import { SINGERS } from './maps_fair.js';

const RUN = 25, SPIN = (9 * Math.PI * 2) / 22, TIME = 70, TUNES = 3, BEAT = 0.55, PITCH = [7, 0, 1, 2, 10], ROLL = [0, 2, 4, 2, 1, 3, 10, 3, 0, 2, 4, 2, 6, 5, 7, 5];
// how far round it is after so many seconds: it winds up, races, and stops exactly where it began
const angle = (e) => (e < 3 ? (SPIN * e * e) / 6 : e < RUN - 3 ? SPIN * (e - 1.5) : SPIN * (RUN - 3) - (SPIN * Math.max(0, RUN - e) ** 2) / 6);
export const need = (z) => 9 + z.crowd * 3;
const fed = (z) => Math.round(z.quest.urn[0] * need(z)), lit = (z) => z.quest.step > 1 && z.quest.urn[0] >= 1;

export function build(z) {
  const T = SITE.trap.spin, F = z.fair = { play: null, order: [], left: 0, note: 0, noteT: 0, ang: 0, flash: [] }; T.group.rotation.y = 0; for (const b of T.boxes) b.active = true;
  T.horses.forEach((h) => { h.g.position.y = Math.sin(h.bob) * 0.12; }); F.horses = T.horses.filter((h) => h.sings >= 0); F.glow = F.horses.map((h) => z.kit.sprite(SINGERS[h.sings][1], 2.4, h.g, 0, 1.4, 0, 0)); F.k = [0, 0, 0, 0, 0]; F.halo = z.kit.sprite(0xffb050, 9, z.root, SITE.trap.x, 3.5, SITE.trap.z, 0); F.pool = z.kit.pool(0xffb050, 12, 12, z.root, SITE.trap.x, SITE.trap.z, 0);
  const iron = z.kit.m.dark, wax = new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.6 }), C = (a, b, h, x, y, w = 0) => new THREE.CylinderGeometry(a, b, h, 14).translate(x, y, w);
  z.candles = SITE.candles.map((s, i) => {
    const gr = new THREE.Group(); gr.position.set(s.x, 0.04, s.z); z.root.add(gr); z.mesh([C(0.05, 0.05, 0.9, 0, 0.5), C(0.2, 0.24, 0.08, 0, 0.04), C(0.22, 0.12, 0.08, 0, 0.98)], iron, gr); z.mesh([C(0.085, 0.09, 0.5, 0, 1.26), C(0.045, 0.05, 0.24, 0.13, 1.13, 0.05), C(0.045, 0.05, 0.17, -0.12, 1.1, 0.07)], wax, gr);
    const fire = [[0, 1.6, 0, 0.16], [0.13, 1.31, 0.05, 0.1], [-0.12, 1.24, 0.07, 0.1]].map(([x, y, w, k]) => z.kit.sprite(0xffc060, k * 2, gr, x, y, w, 0)), halo = z.kit.sprite(0xff9a3a, 2.6, gr, 0, 1.6, 0, 0); return { kind: 'candle', i, pos: V(s.x, 0, s.z), gr, fire, halo, k: 0 };
  });
}
export const spot = (z, h) => h.g.getWorldPosition(V()).setY(1.3);

// ------------------------------------------------------------ what you can do with the organ and the candles
export function riddle(z) {
  const q = z.quest, F = z.fair, say = (t) => ({ label: `THE ORGAN: ${t}` }); if (!q.step) return say('"I NEED POWER TO SING"'); if (z.trap.on > 0 && q.step < 3) return say('"HOLD ON TIGHT"');
  if (q.step === 1) return F.play ? say('LISTEN, AND WATCH THE HORSES') : { label: 'THE ORGAN: HEAR THE TUNE', act: () => z.ask('sing', {}) };
  if (q.step === 2) return !lit(z) ? say(`"MY CAROUSEL IS HUNGRY" ${fed(z)} OF ${need(z)}`) : say('"LIGHT MY FIVE CANDLES BEFORE THEY DIE"');
  if (q.step === 3) return { label: SITE.touch, hold: 1.6, act: () => z.ask('rit', {}) }; return q.step === 5 ? say('"TAKE A BOW"') : null;
}
export function candle(z, o) { if (!lit(z) || z.quest.step !== 2 || z.quest.mask & (1 << o.i)) return null; return { label: 'LIGHT THE CANDLE', hold: 0.5, act: () => z.ask('flame', { i: o.i }) }; }
export function bullet(z, from, dir, end) {
  if (z.quest.step !== 1 || z.trap.on > 0 || z.fair.play) return; const reach = from.distanceTo(end) + 0.9; let best = null, bd = 1e9; for (const h of z.fair.horses) { const d = spot(z, h).sub(from), k = d.dot(dir); if (k > 0 && k < reach && d.lengthSq() - k * k < 0.36 && k < bd) { bd = k; best = h; } }
  if (best && z.time > (z.fair.wait || 0)) { z.fair.wait = z.time + 0.28; z.ask('horse', { i: best.sings }); }
}
// ------------------------------------------------------------ only where the game is run. The verse and how far you are in it share one number
export function asked(z, k, e) {
  const q = z.quest, F = z.fair, verse = q.mask >> 3, at = q.mask & 7, len = 3 + verse;
  if (k === 'sing') { if (q.step !== 1 || F.play || z.trap.on > 0) return; tune(z, len); if (at) z.questTo(1, verse << 3, q.urn); }
  else if (k === 'horse') {
    if (q.step !== 1 || F.play || z.trap.on > 0) return; if (F.order.length < len) { z.tell('neigh', { i: e.i, ok: 0 }); return; }
    if (F.order[at] !== e.i) { z.tell('neigh', { i: e.i, ok: 0 }); z.questTo(1, verse << 3, q.urn); return; }
    z.tell('neigh', { i: e.i, ok: 1, d: at + 1 === len ? verse + 1 : 0 }); if (at + 1 < len) z.questTo(1, (verse << 3) | (at + 1), q.urn); else if (verse + 1 < TUNES) { z.questTo(1, (verse + 1) << 3, q.urn); F.soon = 2; } else z.questTo(2, 0, [0, 0, 0]);
  } else if (k === 'flame') { if (!lit(z) || q.step !== 2) return; const mask = q.mask | (1 << e.i); if (mask === q.mask) return; if (!q.mask) F.left = TIME; z.tell('wick', { i: e.i }); z.questTo(mask === 31 ? 3 : 2, mask, q.urn); }
}
function tune(z, len) { const F = z.fair; while (F.order.length < len) { let n; do n = (Math.random() * 5) | 0; while (n === F.order[F.order.length - 1]); F.order.push(n); } z.tell('tune', { l: F.order.slice(0, len).join('') }); }
function feed(z) { const q = z.quest; if (q.step !== 2 || q.urn[0] >= 1) return; const n = need(z), c = fed(z) + 1; z.questTo(2, 0, [c >= n ? 1 : c / n, 0, 0]); }

// ------------------------------------------------------------ what everybody sees. True if it was one of these
export function hear(z, k, e) {
  const g = z.game, F = z.fair, organ = V(SITE.statue.x, 2, SITE.statue.z);
  if (k === 'tune') { F.play = { l: [...String(e.l || '')].map(Number), t: -0.5, n: -1 }; }
  else if (k === 'neigh') { const h = F.horses.find((o) => o.sings === e.i); if (!h) return true; const at = spot(z, h); if (e.ok) { ring(z, h.sings); if (e.d) { g.audio.sparkle(at); g.hud.notify(e.d >= TUNES ? 'THE ORGAN SMILES' : `TUNE ${e.d} OF ${TUNES}`, e.d >= TUNES ? '' : 'The next one is longer', 2.2, 'streak'); } } else { g.audio.deny(); z.burstOf(at, 0xff3a2a, 14, 4); if (z.quest.mask & 7) g.hud.notify('WRONG HORSE', 'Start the tune again. The organ will play it once more', 2.4, 'bad'); } }
  else if (k === 'wick') { const c = z.candles[e.i]; if (c) { g.audio.whoosh(0.6, c.pos); g.audio.sparkle(c.pos); } }
  else if (k === 'poof') { for (const [x, y] of [[e.x, e.z], [e.u, e.w]]) { const at = V(x, 1.2, y); z.burstOf(at, 0xff4a5a, 46, 6); z.burstOf(at, 0xffd070, 26, 3); g.effects.flashAt(at, 18, 0.35, 0xff5a6a, 12); } g.audio.rift(V(e.x, 1, e.z)); g.audio.chime(V(e.u, 1, e.w)); const b = z.bodies[e.n]; if (b) { b.pos.set(e.u, 0, e.w); b.to.copy(b.pos); b.vel.set(0, 0, 0); } }
  else return false; return true;
}
function ring(z, i) { const F = z.fair, h = F.horses.find((o) => o.sings === i); if (!h) return; F.k[F.horses.indexOf(h)] = 1; z.game.audio.note(spot(z, h), PITCH[i]); }
// the quest moved on: `was` and `old` are what it was before
export function told(z, was, old) {
  const g = z.game, q = z.quest, n = need(z); if (q.step === 2 && was === 1) { g.audio.toll(); g.hud.notify('THE CAROUSEL IS HUNGRY', `Let it loose and lure ${n} of them onto it`, 4.5, 'streak'); }
  else if (q.step === 2 && q.urn[0] < 1 && fed(z) && fed(z) % 5 === 0 && fed(z) !== z.fair.toldAt) { z.fair.toldAt = fed(z); g.hud.notify('THE CAROUSEL IS FEEDING', `${fed(z)} of ${n}`, 1.8, ''); }
  if (q.step === 2 && q.urn[0] >= 1 && !z.fair.woken) { z.fair.woken = true; g.audio.toll(); g.hud.notify('FIVE CANDLES ARE WAITING', `Light the first and you have ${TIME} seconds for the rest`, 5, 'streak'); }
  if (q.step === 2 && lit(z) && q.mask !== old) { if (!q.mask) { g.audio.whoosh(1, null); g.audio.deny(); g.hud.notify('THE CANDLES WENT OUT', 'Light all five in one go', 3, 'bad'); } else { if (!old) z.fair.left = TIME; g.hud.notify('A CANDLE BURNS', `${[...q.mask.toString(2)].filter((c) => c === '1').length} of 5`, 1.8, ''); } }
}
export function marks(z, out) { const q = z.quest; if (q.step === 2 && lit(z) && q.mask) for (const c of z.candles) if (!(q.mask & (1 << c.i))) out.push({ x: c.pos.x, y: 1.9, z: c.pos.z, icon: '♦', color: z.fair.left < 15 ? '#ff6a4a' : '#ffc060', text: `${Math.ceil(z.fair.left)}`, size: 'small', dist: true }); }

// ------------------------------------------------------------ every frame
export function tick(z, dt) {
  const F = z.fair, q = z.quest, T = SITE.trap.spin, t = z.time;
  if (F.play) { const p = F.play; p.t += dt; const n = Math.floor(p.t / BEAT); if (n !== p.n && p.t >= 0) { p.n = n; if (n < p.l.length) ring(z, p.l[n]); else if (n > p.l.length) F.play = null; } }
  if (F.soon > 0 && (F.soon -= dt) <= 0 && z.lead && q.step === 1 && !F.play && z.trap.on <= 0) tune(z, 3 + (q.mask >> 3));
  F.glow.forEach((s, i) => { F.k[i] = Math.max(0, F.k[i] - dt * 2.1); s.material.opacity = Math.min(1, F.k[i] * 1.4) + (q.step === 1 ? 0.1 + 0.05 * Math.sin(t * 3 + i) : 0); s.scale.setScalar(2.2 + F.k[i] * 1.4); });
  // the candles, and the wind that wants them out
  if (F.left > 0 && q.step === 2 && q.mask) { F.left -= dt; if (F.left <= 0) { F.left = 0; if (z.lead) z.questTo(2, 0, q.urn); } } else if (z.lead && q.step === 2 && q.mask) F.left = TIME * 0.6;
  for (const c of z.candles) { const on = q.step > 2 || (q.step === 2 && lit(z) && q.mask & (1 << c.i)); c.k += ((on ? 1 : 0) - c.k) * Math.min(1, dt * 5); const f = c.k * (0.8 + 0.2 * Math.sin(t * 13 + c.i * 2) * Math.sin(t * 7.3)); for (const s of c.fire) s.material.opacity = f; c.halo.material.opacity = f * 0.4 + (on || !(q.step === 2 && lit(z)) ? 0 : 0.1 + 0.08 * Math.sin(t * 4)); }
  if (z.power && T.wheel) { T.wheel.a += dt * 0.07; T.wheel.place(); }
}
// the trap: everything on the turning deck is thrown off it
export function spin(z, dt) {
  const t = z.trap, S = SITE.trap, T = S.spin, F = z.fair, g = z.game, p = g.player; if (t.cool > 0) t.cool -= dt; z.trapLamp.material.color.set(!z.power ? 0x331111 : t.on > 0 ? 0xffcc44 : t.cool > 0 ? 0xaa3322 : 0x33ff66);
  if (t.on <= 0) { if (F.ran) { F.ran = false; T.group.rotation.y = 0; for (const h of T.horses) h.g.position.y = Math.sin(h.bob) * 0.12; F.halo.material.opacity = F.pool.material.opacity = 0; for (const b of T.boxes) b.active = true; if (p.alive && flat(p.pos, S) < T.r) out(p, S, T.r + 0.3); for (const b of g.ai.allies) if (!b.remote && b.alive && flat(b.pos, S) < T.r) out(b, S, T.r + 0.3); } return; }
  if (!F.ran) { F.ran = true; F.noteT = 0; F.note = 0; for (const b of T.boxes) b.active = false; g.hud.notify('THE CAROUSEL IS LOOSE', 'Stay off it. Lure them on', 2.4, 'bad'); }
  t.on -= dt; if (t.on <= 0) { t.on = 0; t.cool = 45; } const e = RUN - t.on, k = Math.min(1, e / 3, t.on / 3); T.group.rotation.y = angle(e); for (const h of T.horses) h.g.position.y = Math.sin(h.bob + e * 5) * 0.12 + 0.1 * k; F.halo.material.opacity = 0.16 * k; F.pool.material.opacity = 0.4 * k;
  if ((F.noteT -= dt) <= 0 && t.on > 1) { F.noteT = 0.34 - 0.14 * k; g.audio.note(V(S.x, 3, S.z), ROLL[F.note++ % ROLL.length]); }
  if (k < 0.45) return; const on = (o) => flat(o.pos, S) < T.r && o.pos.y < 1.6, away = (o, s) => { const d = flat(o.pos, S) || 1, x = (o.pos.x - S.x) / d, y = (o.pos.z - S.z) / d; return [(x + y * 0.7) * s, (y - x * 0.7) * s]; };
  if (z.lead) { for (const b of z.bodies) if (b.alive && on(b)) { const [x, y] = away(b, rnd(7, 10)); if (b.big) { b.hp -= (b.isBoss ? 1500 : 4200) * dt; if (b.hp > 0) continue; } b.hp = 0; b.die(false, null); if (!b.isBoss) b.fling.set(x, rnd(3.5, 5.5), y); g.effects.impact(b.chestPosition(V()), V(x, 3, y).normalize(), 'dirt'); feed(z); } for (const b of g.ai.allies) if (!b.remote && b.alive && on(b)) out(b, S, T.r + 0.3); }
  if (p.alive && !p.down && on(p)) { const [x, y] = away(p, 9); p.vel.x = x; p.vel.z = y; if (z.time > (t.bite || 0)) { t.bite = z.time + 0.6; p.vel.y = 4; p.grounded = false; p.takeDamage(38, V(S.x, 1, S.z), 'The Carousel'); p.addShake(0.9); } }
}
function out(o, S, r) { const d = flat(o.pos, S) || 1, x = d > 0.1 ? (o.pos.x - S.x) / d : 1, y = d > 0.1 ? (o.pos.z - S.z) / d : 0; o.pos.x = S.x + x * r; o.pos.z = S.z + y * r; }

// ------------------------------------------------------------ the Ringmaster's trick: gone in a puff of red smoke, and behind you
export function trick(b, dt, low) {
  const z = b.z; if ((b.trickT = (b.trickT ?? 9) - dt) > 0 || b.swing >= 0) return false; const far = z.live().reduce((m, p) => Math.min(m, flat(p.pos, b.pos)), 99); b.trickT = low ? 8 : 13; if (far > 40) return false;
  const c = z.clearing(); z.tell('poof', { n: z.bodies.indexOf(b), x: +b.pos.x.toFixed(1), z: +b.pos.z.toFixed(1), u: +c.x.toFixed(1), w: +c.z.toFixed(1) }); b.specialCool = Math.max(b.specialCool, 1.6); return true;
}

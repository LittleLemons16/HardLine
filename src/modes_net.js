// Objective modes between friends. One player's game, the leader's, runs the rules and writes the result into what it sends
// anyway; everyone else follows. When the leader goes quiet the next player in line carries on from the last known state.
const LOST = 4.5, r1 = (v) => Math.round(v * 10) / 10;

export class ModeLink {
  constructor(modes) { this.modes = modes; this.net = modes.game.net; this.lead = this.net.isHost; this.epoch = this.lead ? 1 : 0; this.raw = ''; this.wait = 0; this.heard = false; this.cache = new Map(); this.beat = 0; }
  // the highest epoch leads; on a tie the smaller id does
  top() {
    let best = null;
    for (const p of this.net.peers) {
      const raw = !p.isMe && p.presence && p.presence.im && p.presence.ob; if (!raw || typeof raw !== 'string') continue;
      let c = this.cache.get(p.peer); if (!c || c.raw !== raw) { let s = null; try { s = JSON.parse(raw); } catch (e) { /* not ours */ } this.cache.set(p.peer, c = { raw, s, id: p.peer }); }
      if (!c.s || c.s.m !== this.modes.id || !(c.s.e > 0) || !Array.isArray(c.s.s)) continue;
      if (!best || c.s.e > best.s.e || (c.s.e === best.s.e && c.id < best.id)) best = c;
    }
    return best;
  }
  frame(dt) {
    this.beat += dt; const t = this.top();
    if (this.lead) { if (!t || t.s.e < this.epoch || (t.s.e === this.epoch && t.id > this.net.myId)) return; this.lead = false; this.raw = ''; }
    if (this.net.bots.led && this.heard) { this.lead = true; this.epoch = Math.max(this.epoch, t ? t.s.e : 0) + 1; return; } // whoever moves the bots also runs the rules
    if (t && t.raw !== this.raw) { this.raw = t.raw; this.epoch = t.s.e; this.wait = 0; try { this.modes.apply(t.s, !this.heard); } catch (e) { console.warn('mode state', e); } this.heard = true; } else this.wait += dt;
    const ids = this.net.peers.filter((p) => p.presence && p.presence.im && !(t && p.peer === t.id)).map((p) => p.peer).sort(), turn = Math.max(0, ids.indexOf(this.net.myId));
    if (this.wait > (t || !this.heard ? LOST : 1.5) + turn * 1.5) { this.lead = true; this.epoch = (t ? Math.max(t.s.e, this.epoch) : this.epoch) + 1; }
  }
  // merged into the message every player sends
  fields() { if (!this.lead) return { ob: '' }; return { ob: JSON.stringify({ m: this.modes.id, e: this.epoch, b: Math.floor(this.beat), ...this.modes.pack() }) }; }
}
export { r1 };

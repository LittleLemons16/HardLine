// Original music made on the spot: a slow, tense loop for the menus and short pieces for how a match ends.
const HZ = (n) => 440 * Math.pow(2, (n - 69) / 12), BPM = 76, STEP = 60 / BPM / 4;
// four bars each: root note, chord above it and the tune (step in the bar, note, length in steps)
const BARS = [
  [38, [50, 57, 65], [[0, 74, 6], [8, 77, 3], [12, 76, 4]]], [34, [46, 58, 62], [[2, 74, 8], [12, 70, 4]]], [41, [53, 57, 60], [[0, 72, 6], [8, 69, 6]]], [36, [48, 55, 64], [[0, 67, 5], [6, 69, 5], [12, 72, 4]]],
  [38, [50, 57, 65], [[0, 81, 6], [8, 77, 3], [12, 76, 4]]], [43, [55, 58, 62], [[2, 74, 6], [10, 79, 6]]], [34, [46, 53, 62], [[0, 77, 8], [10, 74, 5]]], [45, [49, 57, 64], [[0, 73, 8], [8, 76, 8]]]
];
export class Music {
  constructor(game) { this.game = game; this.step = 0; this.next = 0; this.on = false; }
  get vol() { return this.game.settings.musicVol ?? 0.5; }
  bus() { const a = this.game.audio, c = a.ctx; if (!this.out) { this.out = c.createGain(); this.out.gain.value = 0; this.out.connect(a.master); const s = c.createGain(); s.gain.value = 0.5; this.out.connect(s); s.connect(a.reverb); } return this.out; }
  // called every frame; plays in the menus and fades away in a match
  update() {
    const g = this.game, c = g.audio.ctx; if (!c || c.state !== 'running') return; const want = (g.state === 'menu' || g.state === 'gameover') && !(this.hold > c.currentTime) && this.vol > 0 && !document.hidden;
    if (want !== this.on) { this.on = want; const o = this.bus(), t = c.currentTime; o.gain.cancelScheduledValues(t); o.gain.setTargetAtTime(want ? this.vol * 0.5 : 0, t, want ? 1.2 : 0.35); if (want && this.next < t) { this.next = t + 0.1; this.step = 0; } }
    if (!this.on) return; if (this.set !== this.vol) { this.set = this.vol; this.bus().gain.setTargetAtTime(this.vol * 0.5, c.currentTime, 0.2); }
    if (this.next < c.currentTime - 1) this.next = c.currentTime + 0.1; while (this.next < c.currentTime + 0.35) { this.beat(this.step++, this.next); this.next += STEP; }
  }
  beat(n, t) {
    const a = this.game.audio, o = this.out, s = n % 16, bar = ((n / 16) | 0) % 16, [root, chord, tune] = BARS[bar % 8], full = bar >= 4;
    if (s === 0) { chord.forEach((k, i) => { for (const d of [-0.06, 0.05]) this.pad(HZ(k + d), t, STEP * 17, 0.05 - i * 0.008); }); a._tone(o, t, 'sine', HZ(root - 12), HZ(root - 12), STEP * 13, 0.36, 0.03); }
    if (s % 2 === 0 && full) this.pluck(HZ(root + (s % 8 === 6 ? 7 : 0)), t, s % 4 === 0 ? 0.16 : 0.1);
    for (const [at, note, len] of tune) if (at === s && bar >= 2) { a._tone(o, t, 'triangle', HZ(note), HZ(note), STEP * len * 1.3, 0.12, 0.02); a._tone(o, t, 'sine', HZ(note + 12), HZ(note + 12), STEP * len, 0.04, 0.02); }
    if (bar >= 8) { if (s === 0 || s === 10) { a._tone(o, t, 'sine', 96, 40, 0.34, 0.6, 0.002); a._noise(o, t, 0.05, 'lowpass', 500, 1, 0.3); } if (s === 8) a._noise(o, t, 0.22, 'bandpass', 1500, 0.7, 0.3); if (s % 4 === 2) a._noise(o, t, 0.035, 'highpass', 7000, 1, 0.12); }
  }
  pad(f, t, len, k) { const c = this.game.audio.ctx, o = c.createOscillator(), l = c.createBiquadFilter(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.value = f; l.type = 'lowpass'; l.frequency.setValueAtTime(380, t); l.frequency.linearRampToValueAtTime(900, t + len * 0.5); l.frequency.linearRampToValueAtTime(400, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(k, t + len * 0.25); g.gain.setValueAtTime(k, t + len * 0.75); g.gain.linearRampToValueAtTime(0, t + len); o.connect(l); l.connect(g); g.connect(this.out); o.start(t); o.stop(t + len + 0.05); }
  pluck(f, t, k) { const c = this.game.audio.ctx, o = c.createOscillator(), l = c.createBiquadFilter(), g = c.createGain(); o.type = 'square'; o.frequency.value = f; l.type = 'lowpass'; l.Q.value = 5; l.frequency.setValueAtTime(1100, t); l.frequency.exponentialRampToValueAtTime(180, t + 0.16); g.gain.setValueAtTime(k, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.22); o.connect(l); l.connect(g); g.connect(this.out); o.start(t); o.stop(t + 0.25); }
  // the few seconds after a match: the menu theme waits for it to finish
  end(win) {
    const a = this.game.audio, c = a.ctx; if (!c || this.vol <= 0) return; const t = c.currentTime + 0.15, o = a._out(this.vol * 0.6, 0, 0.5); this.hold = t + 5;
    const play = (list, type, k, atk) => { for (const [at, note, len] of list) { a._tone(o, t + at, type, HZ(note), HZ(note), len, k, atk); a._tone(o, t + at, 'sine', HZ(note - 12), HZ(note - 12), len, k * 0.8, atk); } };
    if (win) { play([[0, 62, 0.3], [0.2, 66, 0.3], [0.4, 69, 0.5], [0.8, 74, 2.6], [0.8, 69, 2.6], [0.8, 66, 2.6], [1.7, 76, 0.5], [2.1, 78, 2]], 'sawtooth', 0.17, 0.02); for (const d of [0, 0.4, 0.8]) { a._tone(o, t + d, 'sine', 110, 42, 0.5, 0.8, 0.002); a._noise(o, t + d, 0.3, 'bandpass', 1800, 0.6, 0.3); } a._noise(o, t + 0.8, 1.6, 'highpass', 5200, 0.6, 0.18, 0.01); }
    else { play([[0, 69, 0.7], [0.6, 65, 0.7], [1.2, 64, 0.7], [1.8, 62, 2.6], [1.8, 57, 2.6], [1.8, 53, 2.6]], 'triangle', 0.24, 0.05); a._tone(o, t + 1.8, 'sine', 73, 36, 2.2, 0.7, 0.01); }
  }
}

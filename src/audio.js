// Procedural Web Audio synthesizer: every sound is generated at runtime
// from oscillators and filtered noise buffers — no audio files.

const PROFILES = {
  ar:     { crackHP: 2200, crack: 0.55, bodyLP: 2600, body: 0.9, bodyDecay: 0.16, thumpF0: 150, thumpF1: 48, thump: 0.9, thumpDecay: 0.12, tail: 0.35 },
  smg:    { crackHP: 3000, crack: 0.45, bodyLP: 3200, body: 0.7, bodyDecay: 0.1, thumpF0: 190, thumpF1: 70, thump: 0.6, thumpDecay: 0.08, tail: 0.25 },
  sniper: { crackHP: 1500, crack: 0.8, bodyLP: 1800, body: 1.2, bodyDecay: 0.45, thumpF0: 110, thumpF1: 30, thump: 1.3, thumpDecay: 0.3, tail: 0.9 },
  pistol: { crackHP: 2600, crack: 0.5, bodyLP: 3000, body: 0.75, bodyDecay: 0.12, thumpF0: 170, thumpF1: 60, thump: 0.7, thumpDecay: 0.09, tail: 0.3 },
  ak:     { crackHP: 1900, crack: 0.6, bodyLP: 2200, body: 1.0, bodyDecay: 0.19, thumpF0: 130, thumpF1: 42, thump: 1.0, thumpDecay: 0.14, tail: 0.42 },
  battle: { crackHP: 1700, crack: 0.7, bodyLP: 2000, body: 1.1, bodyDecay: 0.26, thumpF0: 120, thumpF1: 36, thump: 1.15, thumpDecay: 0.2, tail: 0.6 },
  lmg:    { crackHP: 2000, crack: 0.6, bodyLP: 2300, body: 1.0, bodyDecay: 0.17, thumpF0: 125, thumpF1: 40, thump: 1.05, thumpDecay: 0.13, tail: 0.45 },
  smgHeavy: { crackHP: 2600, crack: 0.45, bodyLP: 2600, body: 0.8, bodyDecay: 0.12, thumpF0: 160, thumpF1: 55, thump: 0.75, thumpDecay: 0.1, tail: 0.3 },
  shotgun: { crackHP: 1200, crack: 0.75, bodyLP: 1500, body: 1.35, bodyDecay: 0.38, thumpF0: 95, thumpF1: 28, thump: 1.4, thumpDecay: 0.26, tail: 0.75 },
  marksman: { crackHP: 1600, crack: 0.75, bodyLP: 1900, body: 1.1, bodyDecay: 0.32, thumpF0: 115, thumpF1: 34, thump: 1.15, thumpDecay: 0.22, tail: 0.7 },
  magnum: { crackHP: 2000, crack: 0.7, bodyLP: 2100, body: 1.05, bodyDecay: 0.24, thumpF0: 130, thumpF1: 40, thump: 1.1, thumpDecay: 0.18, tail: 0.55 }
};

export class AudioSys {
  constructor() {
    this.ctx = null;
    this.volume = 0.8;
    this.listener = { x: 0, y: 0, z: 0, yaw: 0 };
    this._heartbeatT = 0;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.comp = ctx.createDynamicsCompressor();
    this.comp.threshold.value = -14;
    this.comp.knee.value = 10;
    this.comp.ratio.value = 6;
    this.comp.attack.value = 0.002;
    this.comp.release.value = 0.15;
    this.master = ctx.createGain();
    this.master.gain.value = this.volume;
    this.master.connect(this.comp);
    this.comp.connect(ctx.destination);

    // procedural reverb impulse
    const len = Math.floor(ctx.sampleRate * 1.6);
    const imp = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = imp.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
    }
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = imp;
    this.reverbGain = ctx.createGain();
    this.reverbGain.gain.value = 0.35;
    this.reverb.connect(this.reverbGain);
    this.reverbGain.connect(this.master);

    const nlen = ctx.sampleRate * 2;
    this.noise = ctx.createBuffer(1, nlen, ctx.sampleRate);
    const nd = this.noise.getChannelData(0);
    for (let i = 0; i < nlen; i++) nd[i] = Math.random() * 2 - 1;
    this.brown = ctx.createBuffer(1, nlen, ctx.sampleRate);
    const bd = this.brown.getChannelData(0);
    let last = 0;
    for (let i = 0; i < nlen; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; bd[i] = last * 3.5; }
  }

  setVolume(v) {
    this.volume = v;
    if (this.master) this.master.gain.value = v;
  }

  setListener(x, y, z, yaw) {
    this.listener.x = x; this.listener.y = y; this.listener.z = z; this.listener.yaw = yaw;
  }

  // distance + stereo pan from listener for a world position
  spatial(pos) {
    const L = this.listener;
    const dx = pos.x - L.x, dz = pos.z - L.z;
    const dist = Math.hypot(dx, dz, pos.y - L.y);
    if (!Number.isFinite(dist)) return { dist: 30, pan: 0 };
    // listener right vector = (cos yaw, 0, -sin yaw)
    const rx = Math.cos(L.yaw), rz = -Math.sin(L.yaw);
    const pan = dist > 0.01 ? Math.max(-1, Math.min(1, (dx * rx + dz * rz) / dist)) : 0;
    return { dist, pan };
  }

  _out(gain = 1, pan = 0, reverbSend = 0.2, lowpass = 0) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    g.gain.value = gain;
    let node = g;
    if (lowpass > 0) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = lowpass;
      g.connect(lp);
      node = lp;
    }
    if (ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      node.connect(p);
      node = p;
    }
    node.connect(this.master);
    if (reverbSend > 0) {
      const s = ctx.createGain();
      s.gain.value = reverbSend;
      node.connect(s);
      s.connect(this.reverb);
    }
    return g;
  }

  _noise(dest, t, dur, type, freq, q, peak, attack = 0.001, buffer = null) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = buffer || this.noise;
    src.playbackRate.value = 0.9 + Math.random() * 0.2;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(dest);
    src.start(t, Math.random() * 1.5);
    src.stop(t + dur + 0.05);
    return f;
  }

  _tone(dest, t, type, f0, f1, dur, peak, attack = 0.002) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  gunshot(kind, suppressed, worldPos = null) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const p = PROFILES[kind] || PROFILES.ar;
    let gain = 0.75, pan = 0, lp = 0, delay = 0;
    if (worldPos) {
      const s = this.spatial(worldPos);
      if (s.dist > 120) return;
      gain = 0.9 / (1 + s.dist * 0.09);
      pan = s.pan * 0.85;
      lp = Math.max(700, 9000 - s.dist * 110);
      delay = Math.min(0.2, s.dist / 343);
    }
    const t = ctx.currentTime + delay;
    if (suppressed) {
      const out = this._out(gain * 0.55, pan, 0.08, lp);
      this._noise(out, t, 0.09, 'bandpass', 1400, 1.2, 0.8);
      this._noise(out, t, 0.04, 'highpass', 4000, 0.7, 0.25);
      this._tone(out, t, 'sine', p.thumpF0 * 0.8, p.thumpF1, 0.06, 0.45);
      this._tone(out, t + 0.012, 'square', 2400, 1800, 0.018, 0.08);
      return;
    }
    const out = this._out(gain, pan, p.tail * (worldPos ? 0.5 : 0.35), lp);
    this._noise(out, t, 0.055, 'highpass', p.crackHP, 0.7, p.crack);
    this._noise(out, t, p.bodyDecay, 'lowpass', p.bodyLP, 0.8, p.body, 0.002);
    this._tone(out, t, 'sine', p.thumpF0, p.thumpF1, p.thumpDecay, p.thump);
    if (kind === 'sniper' || kind === 'shotgun' || kind === 'battle') {
      this._noise(out, t + 0.02, 0.9, 'lowpass', 500, 0.5, 0.5, 0.02, this.brown);
    }
  }

  dryFire() {
    if (!this.ctx) return;
    const out = this._out(0.4, 0, 0);
    const t = this.ctx.currentTime;
    this._tone(out, t, 'square', 1800, 900, 0.02, 0.3);
    this._noise(out, t, 0.03, 'bandpass', 3000, 3, 0.4);
  }

  magOut() {
    if (!this.ctx) return;
    const out = this._out(0.5, 0.2, 0.05);
    const t = this.ctx.currentTime;
    this._noise(out, t, 0.04, 'bandpass', 2500, 4, 0.6);
    this._noise(out, t + 0.06, 0.12, 'bandpass', 900, 2, 0.4);
  }

  magIn() {
    if (!this.ctx) return;
    const out = this._out(0.6, 0.15, 0.05);
    const t = this.ctx.currentTime;
    this._noise(out, t, 0.06, 'lowpass', 800, 1, 0.6);
    this._tone(out, t, 'triangle', 320, 200, 0.06, 0.4);
    this._noise(out, t + 0.07, 0.03, 'bandpass', 3800, 5, 0.7);
  }

  pump() {
    if (!this.ctx) return;
    const out = this._out(0.6, 0.1, 0.06);
    const t = this.ctx.currentTime;
    const f = this._noise(out, t, 0.1, 'bandpass', 900, 2, 0.5, 0.01);
    f.frequency.linearRampToValueAtTime(1800, t + 0.1);
    this._noise(out, t + 0.1, 0.04, 'bandpass', 3400, 4, 0.7);
    const f2 = this._noise(out, t + 0.16, 0.09, 'bandpass', 1800, 2, 0.45, 0.01);
    f2.frequency.linearRampToValueAtTime(900, t + 0.25);
    this._noise(out, t + 0.26, 0.05, 'bandpass', 4000, 5, 0.8);
  }

  shellIn() {
    if (!this.ctx) return;
    const out = this._out(0.45, 0.15, 0.04);
    const t = this.ctx.currentTime;
    this._noise(out, t, 0.05, 'bandpass', 1600, 3, 0.5);
    this._tone(out, t + 0.02, 'triangle', 520, 300, 0.04, 0.25);
  }

  // one half of working a bolt or slide: drawn back, then let go
  boltPull() {
    if (!this.ctx) return;
    const out = this._out(0.5, 0.1, 0.05), t = this.ctx.currentTime;
    this._noise(out, t, 0.03, 'bandpass', 3000, 4, 0.5);
    const f = this._noise(out, t + 0.02, 0.1, 'bandpass', 1100, 3, 0.4, 0.01);
    f.frequency.linearRampToValueAtTime(2300, t + 0.12);
    this._noise(out, t + 0.12, 0.035, 'bandpass', 2700, 5, 0.6);
  }

  boltSnap() {
    if (!this.ctx) return;
    const out = this._out(0.62, 0.1, 0.06), t = this.ctx.currentTime;
    this._noise(out, t, 0.05, 'bandpass', 2000, 2, 0.4);
    this._noise(out, t + 0.035, 0.05, 'bandpass', 4200, 5, 0.85);
    this._tone(out, t + 0.035, 'triangle', 420, 210, 0.05, 0.35);
  }

  // turn bolt: lift, draw, push, lock, spread over the time the bolt takes
  boltCycle(time = 1) {
    if (!this.ctx) return;
    const out = this._out(0.55, 0.12, 0.06), t = this.ctx.currentTime;
    this._noise(out, t, 0.03, 'bandpass', 3400, 5, 0.6);
    const f = this._noise(out, t + time * 0.1, time * 0.12, 'bandpass', 1000, 3, 0.35, 0.01);
    f.frequency.linearRampToValueAtTime(2200, t + time * 0.22);
    this._noise(out, t + time * 0.23, 0.04, 'bandpass', 2600, 5, 0.65);
    const g = this._noise(out, t + time * 0.34, time * 0.13, 'bandpass', 2000, 3, 0.35, 0.01);
    g.frequency.linearRampToValueAtTime(1000, t + time * 0.47);
    this._noise(out, t + time * 0.52, 0.045, 'bandpass', 4000, 5, 0.8);
  }

  scrape() {
    if (!this.ctx) return;
    const out = this._out(0.32, -0.05, 0.03), t = this.ctx.currentTime;
    const f = this._noise(out, t, 0.09, 'bandpass', 1500, 2, 0.4, 0.02);
    f.frequency.linearRampToValueAtTime(2400, t + 0.09);
  }

  // Fabric and gear moving: going prone, crawling, climbing.
  cloth(loud = 1) {
    if (!this.ctx) return;
    const out = this._out(0.4 * loud, 0, 0.05), t = this.ctx.currentTime;
    this._noise(out, t, 0.16, 'bandpass', 800 + Math.random() * 500, 0.8, 0.7, 0.05);
    this._noise(out, t + 0.09, 0.13, 'bandpass', 1500, 1.2, 0.35, 0.04);
  }

  slap() {
    if (!this.ctx) return;
    const out = this._out(0.5, -0.05, 0.04), t = this.ctx.currentTime;
    this._noise(out, t, 0.05, 'lowpass', 900, 1, 0.8);
    this._noise(out, t + 0.006, 0.025, 'bandpass', 3200, 4, 0.45);
  }

  cover(open) {
    if (!this.ctx) return;
    const out = this._out(0.6, 0, 0.07), t = this.ctx.currentTime;
    if (open) { this._noise(out, t, 0.03, 'bandpass', 3600, 5, 0.6); this._noise(out, t + 0.05, 0.12, 'bandpass', 1300, 3, 0.3, 0.02); return; }
    this._noise(out, t, 0.07, 'lowpass', 1100, 1, 0.9);
    this._tone(out, t, 'triangle', 260, 130, 0.09, 0.5);
    this._noise(out, t + 0.02, 0.04, 'bandpass', 3900, 5, 0.7);
  }

  cylinder(open) {
    if (!this.ctx) return;
    const out = this._out(0.5, 0, 0.05), t = this.ctx.currentTime;
    this._noise(out, t, 0.03, 'bandpass', open ? 3000 : 2200, 5, 0.6);
    this._noise(out, t + 0.05, 0.035, 'bandpass', open ? 2200 : 4200, 6, open ? 0.35 : 0.8);
    if (!open) this._tone(out, t + 0.05, 'triangle', 480, 260, 0.04, 0.3);
  }

  // loose brass tinkling on the floor
  casing() {
    if (!this.ctx) return;
    const out = this._out(0.22, 0.1, 0.12), t = this.ctx.currentTime;
    for (let i = 0; i < 5; i++) this._tone(out, t + 0.12 + i * 0.05 + Math.random() * 0.03, 'sine', 3600 + Math.random() * 1800, 3200, 0.05, 0.3);
  }

  // ---------------- grenades, knife and breaking things
  _at(pos, gain, send, near = 0.12, low = 0) { if (!pos) return this._out(gain, 0, send, low); const s = this.spatial(pos); return this._out(gain / (1 + s.dist * near), s.pan * 0.85, send, low || Math.max(900, 12000 - s.dist * 260)); }
  glass(pos) {
    if (!this.ctx) return; const o = this._at(pos, 0.55, 0.25), t = this.ctx.currentTime;
    this._noise(o, t, 0.16, 'highpass', 3200, 0.8, 0.9); this._noise(o, t + 0.03, 0.4, 'bandpass', 6200, 2.5, 0.35, 0.01);
    for (let i = 0; i < 9; i++) { const f = 2200 + Math.random() * 5200; this._tone(o, t + 0.04 + Math.random() * 0.45, 'sine', f, f * 0.97, 0.05 + Math.random() * 0.12, 0.12); }
  }
  crate(pos) {
    if (!this.ctx) return; const o = this._at(pos, 0.7, 0.2), t = this.ctx.currentTime;
    this._noise(o, t, 0.2, 'lowpass', 900, 1, 1.1); for (let i = 0; i < 6; i++) this._noise(o, t + 0.02 + Math.random() * 0.3, 0.05, 'bandpass', 500 + Math.random() * 1300, 5, 0.9);
  }
  whoosh(k = 1, pos = null) { if (!this.ctx) return; const o = this._at(pos, 0.3 * k, 0.03), t = this.ctx.currentTime, f = this._noise(o, t, 0.24, 'bandpass', 700, 1.3, 0.8, 0.07); f.frequency.exponentialRampToValueAtTime(2600, t + 0.1); f.frequency.exponentialRampToValueAtTime(500, t + 0.24); }
  pin() { if (!this.ctx) return; const o = this._out(0.4, -0.2, 0.03), t = this.ctx.currentTime; this._noise(o, t, 0.025, 'bandpass', 4200, 7, 0.8); this._tone(o, t + 0.06, 'triangle', 3100, 2900, 0.12, 0.13); this._noise(o, t + 0.2, 0.03, 'bandpass', 2600, 6, 0.7); }
  tick() { if (!this.ctx) return; const o = this._out(0.3, 0, 0); this._tone(o, this.ctx.currentTime, 'square', 1500, 1500, 0.03, 0.12); }
  clink(pos, k = 1) { if (!this.ctx) return; const o = this._at(pos, 0.4 * k, 0.08), t = this.ctx.currentTime; this._tone(o, t, 'triangle', 1900 + Math.random() * 700, 1500, 0.07, 0.4); this._noise(o, t, 0.04, 'bandpass', 2400, 3, 0.6); }
  beep(pos) { if (!this.ctx) return; const o = this._at(pos, 0.5, 0.15, 0.1), t = this.ctx.currentTime; this._tone(o, t, 'square', 1850, 1850, 0.07, 0.22); }
  hiss(pos) { if (!this.ctx) return; const o = this._at(pos, 0.4, 0.1, 0.14), t = this.ctx.currentTime; this._noise(o, t, 0.12, 'lowpass', 700, 1, 1); this._noise(o, t + 0.05, 2.6, 'bandpass', 3400, 0.6, 0.5, 0.1); }
  flashbang(pos) { if (!this.ctx) return; const o = this._at(pos, 1.2, 0.5, 0.05), t = this.ctx.currentTime; this._noise(o, t, 0.09, 'highpass', 1500, 0.7, 1.3); this._noise(o, t, 0.5, 'lowpass', 1500, 0.8, 1); }
  ring(k) { if (!this.ctx) return; const o = this._out(0.11 * k, 0, 0), t = this.ctx.currentTime; this._tone(o, t, 'sine', 3950, 3900, 1 + k * 2.6, 0.9, 0.01); this._tone(o, t, 'sine', 5230, 5200, 0.8 + k * 1.8, 0.4, 0.01); }
  stab() { if (!this.ctx) return; const o = this._out(0.6, -0.1, 0.05), t = this.ctx.currentTime; this._noise(o, t, 0.09, 'lowpass', 900, 1.4, 1.1); this._noise(o, t + 0.02, 0.07, 'bandpass', 2600, 2, 0.5); }

  weaponSwap() {
    if (!this.ctx) return;
    const out = this._out(0.35, 0, 0.02);
    const t = this.ctx.currentTime;
    this._noise(out, t, 0.18, 'bandpass', 700, 0.8, 0.35, 0.03);
    this._noise(out, t + 0.12, 0.03, 'bandpass', 3500, 6, 0.5);
  }

  footstep(worldPos = null, loud = 1) {
    if (!this.ctx) return;
    loud *= this.footVol ?? 1;
    let gain = 0.22 * loud, pan = 0;
    if (worldPos) {
      const s = this.spatial(worldPos);
      if (s.dist > 30) return;
      gain = (0.35 * loud) / (1 + s.dist * 0.35);
      pan = s.pan;
    }
    const out = this._out(gain, pan, 0.03);
    const t = this.ctx.currentTime;
    this._noise(out, t, 0.09, 'lowpass', 420 + Math.random() * 200, 1.2, 0.9, 0.004);
    this._noise(out, t + 0.01, 0.05, 'bandpass', 2200 + Math.random() * 800, 2, 0.15);
  }

  land() {
    if (!this.ctx) return;
    const out = this._out(0.45, 0, 0.05);
    const t = this.ctx.currentTime;
    this._noise(out, t, 0.14, 'lowpass', 300, 1, 0.9, 0.004);
    this._noise(out, t, 0.08, 'bandpass', 1500, 1.5, 0.25);
  }

  slide() {
    if (!this.ctx) return;
    const out = this._out(0.3, 0, 0.02);
    const t = this.ctx.currentTime;
    const f = this._noise(out, t, 0.6, 'bandpass', 1800, 0.9, 0.5, 0.03);
    f.frequency.exponentialRampToValueAtTime(500, t + 0.6);
  }

  hitmarker() {
    if (!this.ctx) return;
    const out = this._out(0.5, 0, 0);
    const t = this.ctx.currentTime;
    this._noise(out, t, 0.03, 'bandpass', 3600, 3, 0.7);
    this._tone(out, t, 'triangle', 2300, 2000, 0.025, 0.25);
  }

  headshot() {
    if (!this.ctx) return;
    const out = this._out(0.45, 0, 0.12);
    const t = this.ctx.currentTime;
    this._tone(out, t, 'sine', 1900, 1900, 0.4, 0.55);
    this._tone(out, t, 'sine', 2850, 2850, 0.3, 0.25);
    this._tone(out, t, 'sine', 4100, 4100, 0.18, 0.1);
  }

  killConfirm() {
    if (!this.ctx) return;
    const out = this._out(0.55, 0, 0.05);
    const t = this.ctx.currentTime;
    this._noise(out, t, 0.04, 'bandpass', 3000, 2, 0.8);
    this._tone(out, t, 'sine', 520, 300, 0.12, 0.5);
  }

  hurt() {
    if (!this.ctx) return;
    const out = this._out(0.5, 0, 0.05);
    const t = this.ctx.currentTime;
    this._tone(out, t, 'sine', 140, 60, 0.18, 0.9);
    this._noise(out, t, 0.1, 'lowpass', 900, 1, 0.5);
  }

  bulletWhiz(pan) {
    if (!this.ctx) return;
    const out = this._out(0.25, pan, 0.02);
    const t = this.ctx.currentTime;
    const f = this._noise(out, t, 0.12, 'bandpass', 5000, 6, 0.5, 0.02);
    f.frequency.exponentialRampToValueAtTime(1800, t + 0.12);
  }

  heartbeat(dt, lowHealth) {
    if (!this.ctx || lowHealth <= 0) { this._heartbeatT = 0; return; }
    this._heartbeatT -= dt;
    if (this._heartbeatT > 0) return;
    this._heartbeatT = 0.75;
    const out = this._out(0.5 * lowHealth, 0, 0);
    const t = this.ctx.currentTime;
    this._tone(out, t, 'sine', 70, 45, 0.12, 0.9, 0.01);
    this._tone(out, t + 0.18, 'sine', 62, 40, 0.12, 0.6, 0.01);
  }

  explosion(worldPos) {
    if (!this.ctx) return;
    const s = this.spatial(worldPos);
    const gain = 1.4 / (1 + s.dist * 0.05);
    const out = this._out(gain, s.pan * 0.7, 0.6, Math.max(500, 8000 - s.dist * 70));
    const t = this.ctx.currentTime + Math.min(0.25, s.dist / 343);
    this._noise(out, t, 0.08, 'highpass', 1200, 0.6, 0.8);
    const f = this._noise(out, t, 1.4, 'lowpass', 1800, 0.7, 1.2, 0.005, this.brown);
    f.frequency.exponentialRampToValueAtTime(120, t + 1.2);
    this._tone(out, t, 'sine', 90, 25, 0.9, 1.4);
    this._noise(out, t + 0.05, 1.6, 'lowpass', 400, 0.5, 0.6, 0.05);
  }

  mortarWhistle(worldPos, dur) {
    if (!this.ctx) return;
    const s = this.spatial(worldPos);
    const out = this._out(0.3 / (1 + s.dist * 0.02), s.pan * 0.6, 0.2);
    const t = this.ctx.currentTime;
    this._tone(out, t, 'sine', 2600, 600, dur, 0.4, dur * 0.6);
  }

  radio() {
    if (!this.ctx) return;
    const out = this._out(0.35, 0, 0.02);
    const t = this.ctx.currentTime;
    this._noise(out, t, 0.12, 'bandpass', 2000, 1, 0.3);
    this._tone(out, t + 0.1, 'square', 1200, 1200, 0.08, 0.15);
    this._tone(out, t + 0.22, 'square', 1600, 1600, 0.1, 0.15);
  }

  uavPing() {
    if (!this.ctx) return;
    const out = this._out(0.18, 0, 0.3);
    this._tone(out, this.ctx.currentTime, 'sine', 1320, 1300, 0.25, 0.3);
  }

  uiClick() {
    if (!this.ctx) return;
    const out = this._out(0.25, 0, 0);
    this._tone(out, this.ctx.currentTime, 'triangle', 900, 1400, 0.05, 0.3);
  }

  barrelHit(worldPos) {
    if (!this.ctx) return;
    const s = this.spatial(worldPos);
    const out = this._out(0.4 / (1 + s.dist * 0.1), s.pan, 0.1);
    const t = this.ctx.currentTime;
    this._tone(out, t, 'triangle', 420, 380, 0.25, 0.35);
    this._noise(out, t, 0.05, 'bandpass', 2500, 3, 0.4);
  }

  impact(worldPos) {
    if (!this.ctx) return;
    const s = this.spatial(worldPos);
    if (s.dist > 40) return;
    const out = this._out(0.18 / (1 + s.dist * 0.12), s.pan, 0.05);
    this._noise(out, this.ctx.currentTime, 0.05, 'bandpass', 1800 + Math.random() * 1500, 2, 0.6);
  }
}

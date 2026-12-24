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

const MAX_VOICES = 48;
export class AudioSys {
  constructor() {
    this.ctx = null;
    this.volume = 0.8;
    this.listener = { x: 0, y: 0, z: 0, yaw: 0 };
    this._heartbeatT = 0;
  }

  init() {
    if (this.ctx) { this.wake(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    // a slightly longer buffer rides out busy moments that would otherwise drop the sound
    let ctx; try { ctx = new AC({ latencyHint: 'balanced' }); } catch { ctx = new AC(); }
    this.ctx = ctx; this.voices = new Set();
    for (const e of ['pointerdown', 'keydown', 'touchend', 'focus', 'pageshow']) window.addEventListener(e, () => this.wake(), { passive: true, capture: true });
    document.addEventListener('visibilitychange', () => this.wake()); ctx.addEventListener?.('statechange', () => this.wake());
    this._seen = -1; setInterval(() => this.watch(), 1000);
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
    this.reverb = ctx.createGain(); const open = ctx.createConvolver(); open.buffer = imp;
    this.openGain = ctx.createGain(); this.reverb.connect(open); open.connect(this.openGain);
    // a second, tighter echo for standing indoors
    const rl = Math.floor(ctx.sampleRate * 0.9), ri = ctx.createBuffer(2, rl, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ri.getChannelData(ch); for (let i = 0; i < rl; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / rl, 2.2) * 0.8; for (let k = 1; k < 9; k++) { const at = Math.floor(ctx.sampleRate * (0.008 + k * 0.011 + ch * 0.003 + Math.random() * 0.004)); d[at] += (k % 2 ? 1 : -1) * 0.9 / k * 3; } }
    const room = ctx.createConvolver(); room.buffer = ri; this.roomGain = ctx.createGain(); this.roomGain.gain.value = 0; this.reverb.connect(room); room.connect(this.roomGain);
    this.reverbGain = ctx.createGain();
    this.reverbGain.gain.value = 0.35;
    this.openGain.connect(this.reverbGain); this.roomGain.connect(this.reverbGain);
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

  // Browsers pause sound on a call, a headset change or a tab switch and do not always start it again.
  wake() { const c = this.ctx; if (!c || document.hidden || c.state === 'running' || c.state === 'closed') return; const p = c.resume(); if (p && p.catch) p.catch(() => {}); }
  // Runs every second: restarts a sound clock that says it is running but stands still, and clears finished sounds away.
  watch() {
    const c = this.ctx; if (!c) return; const t = c.currentTime; for (const v of this.voices) if (v.end < t - 0.1) this._drop(v);
    if (document.hidden) { this._seen = -1; return; } if (c.state !== 'running') { this.wake(); this._seen = -1; return; }
    if (t === this._seen && c.suspend) c.suspend().then(() => c.resume()).catch(() => {}); this._seen = t;
  }
  _drop(v) { this.voices.delete(v); for (const n of v.nodes) n.disconnect(); }
  // Room for one more sound? Past the limit the quietest one gives way, so a big fight never overloads the speakers' thread.
  _room() {
    if (this.voices.size < MAX_VOICES) return; const t = this.ctx.currentTime; let low = null; for (const v of this.voices) { if (v.end < t - 0.1) { this._drop(v); continue; } if (!v.fading && (!low || v.loud < low.loud)) low = v; }
    if (this.voices.size < MAX_VOICES || !low) return; low.fading = true; low.nodes[0].gain.setTargetAtTime(0, t, 0.012); low.end = t + 0.08;
  }
  // how long the sound behind this output still has to run
  _until(dest, end) { if (dest.voice && !dest.voice.fading && end > dest.voice.end) dest.voice.end = end; }

  // 0 outdoors, 1 in a small room
  setRoom(k) {
    if (!this.ctx || Math.abs(k - (this.room || 0)) < 0.02) return; this.room = k; const t = this.ctx.currentTime; this.openGain.gain.setTargetAtTime(1 - k * 0.75, t, 0.15); this.roomGain.gain.setTargetAtTime(k * 1.9, t, 0.15); if (this.rainLow) { this.rainLow.frequency.setTargetAtTime(k > 0.3 ? 480 : 6500, t, 0.25); this.rainGain.gain.setTargetAtTime(k > 0.3 ? 0.04 : 0.02, t, 0.25); }
  }
  setRain(on) {
    if (!this.ctx || !!this.rain === on) return; if (!on) { const r = this.rain; this.rain = null; this.rainGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.3); r.stop(this.ctx.currentTime + 1.5); this.rainLow = null; return; }
    const c = this.ctx; this.rain = c.createBufferSource(); this.rain.buffer = this.noise; this.rain.loop = true; this.rainLow = c.createBiquadFilter(); this.rainLow.type = 'lowpass'; this.rainLow.frequency.value = 6500; this.rainGain = c.createGain(); this.rainGain.gain.value = 0.02; this.rain.connect(this.rainLow); this.rainLow.connect(this.rainGain); this.rainGain.connect(this.master); this.rain.start(); this.room = -1;
  }
  thunder(d) { if (!this.ctx) return; const o = this._out(0.7, Math.random() - 0.5, 0.6), t = this.ctx.currentTime + d; this._noise(o, t, 2.8, 'lowpass', 150, 0.8, 1.4, 0.15, this.brown); this._noise(o, t + 0.3, 1.8, 'lowpass', 320, 0.7, 0.7, 0.1, this.brown); this._noise(o, t + 1, 2.6, 'lowpass', 110, 0.8, 1, 0.3, this.brown); }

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
    const ctx = this.ctx; this._room();
    const g = ctx.createGain(), nodes = [g];
    if (!Number.isFinite(gain)) gain = 0; if (!Number.isFinite(pan)) pan = 0; // one bad number would silence everything after it
    g.gain.value = gain;
    let node = g;
    if (lowpass > 0) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = lowpass;
      g.connect(lp);
      node = lp; nodes.push(lp);
    }
    if (ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      node.connect(p);
      node = p; nodes.push(p);
    }
    node.connect(this.master);
    if (reverbSend > 0) {
      const s = ctx.createGain();
      s.gain.value = reverbSend;
      node.connect(s);
      s.connect(this.reverb); nodes.push(s);
    }
    g.voice = { nodes, loud: gain, end: ctx.currentTime + 0.5, fading: false }; this.voices.add(g.voice);
    return g;
  }

  _noise(dest, t, dur, type, freq, q, peak, attack = 0.001, buffer = null) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = buffer || this.noise; src.loop = true; // the recording is two seconds long, some sounds are longer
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
    src.stop(t + dur + 0.05); this._until(dest, t + dur + 0.05);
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
    o.stop(t + dur + 0.05); this._until(dest, t + dur + 0.05);
  }

  // a running engine: two buzzing tones and some air, kept going until it is given null
  engine(id, o) {
    const E = (this.engines ||= new Map()), c = this.ctx; let e = E.get(id); if (!o || !c) { if (e) { E.delete(id); e.g.gain.setTargetAtTime(0, c.currentTime, 0.12); for (const s of e.src) s.stop(c.currentTime + 0.8); } return; }
    const t = c.currentTime; if (!e) {
      const osc = (type) => { const s = c.createOscillator(); s.type = type; s.start(); return s; }, vol = (v) => { const g = c.createGain(); g.gain.value = v; return g; }, a = osc('sawtooth'), b = osc('square'), n = c.createBufferSource(); n.buffer = this.noise; n.loop = true; n.start(); const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 1.1; const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.7; const g = vol(0), pan = c.createStereoPanner ? c.createStereoPanner() : vol(1), ng = vol(0), ga = vol(0.34), gb = vol(0.3);
      a.connect(ga).connect(lp); b.connect(gb).connect(lp); n.connect(bp).connect(ng).connect(g); lp.connect(g); g.connect(pan).connect(this.master); e = { a, b, lp, bp, ng, g, pan, src: [a, b, n] }; E.set(id, e);
    }
    const s = o.pos ? this.spatial(o.pos) : { dist: 0, pan: 0 }, hz = (o.boat ? 46 : 38) + o.rev * (o.boat ? 74 : 104), near = o.pos ? 1 / (1 + s.dist * 0.075) : 0.62, wob = 1 + (Math.random() - 0.5) * 0.03, k = 0.07;
    e.a.frequency.setTargetAtTime(hz * wob, t, k); e.b.frequency.setTargetAtTime(hz * 0.5 * wob, t, k); e.lp.frequency.setTargetAtTime((240 + o.rev * 620 + o.load * 420) * (o.pos ? Math.max(0.35, 1 - s.dist / 100) : 1), t, k); e.bp.frequency.setTargetAtTime(o.boat ? 700 : 1500 + o.rev * 900, t, k); e.ng.gain.setTargetAtTime(0.05 + o.rev * (o.boat ? 0.26 : 0.1), t, k); e.g.gain.setTargetAtTime(0.27 * near * (0.6 + o.load * 0.4), t, k); if (e.pan.pan) e.pan.pan.setTargetAtTime(s.pan * 0.8, t, k);
  }
  // the blades of a helicopter: thumping air, kept going until it is given null
  rotor(pos, k = 1) {
    const c = this.ctx; let r = this.blades; if (!pos || !c) { if (r) { this.blades = null; r.g.gain.setTargetAtTime(0, c.currentTime, 0.25); for (const s of r.src) s.stop(c.currentTime + 1.5); } return; }
    const t = c.currentTime; if (!r) {
      const n = c.createBufferSource(), lp = c.createBiquadFilter(), chop = c.createGain(), lfo = c.createOscillator(), depth = c.createGain(), hum = c.createOscillator(), hg = c.createGain(), g = c.createGain(), pan = c.createStereoPanner ? c.createStereoPanner() : c.createGain(); n.buffer = this.brown || this.noise; n.loop = true; lp.type = 'lowpass'; lp.frequency.value = 420; chop.gain.value = 0.5; lfo.type = 'sawtooth'; lfo.frequency.value = 12.5; depth.gain.value = -0.5; hum.type = 'triangle'; hum.frequency.value = 94; hg.gain.value = 0.05; g.gain.value = 0;
      n.connect(lp).connect(chop).connect(g); lfo.connect(depth).connect(chop.gain); hum.connect(hg).connect(g); g.connect(pan).connect(this.master); n.start(); lfo.start(); hum.start(); r = this.blades = { g, lp, pan, src: [n, lfo, hum] };
    }
    const s = this.spatial(pos); r.g.gain.setTargetAtTime((1.5 * k) / (1 + s.dist * 0.055), t, 0.12); r.lp.frequency.setTargetAtTime(Math.max(150, 900 - s.dist * 8), t, 0.12); if (r.pan.pan) r.pan.pan.setTargetAtTime(s.pan * 0.6, t, 0.12);
  }
  door(pos) { if (!this.ctx) return; const o = this._at(pos, 0.5, 0.05), t = this.ctx.currentTime; this._noise(o, t, 0.05, 'bandpass', 1700, 2, 0.5); this._tone(o, t + 0.02, 'triangle', 190, 90, 0.09, 0.5); this._noise(o, t + 0.09, 0.08, 'lowpass', 420, 1, 0.7); }
  crash(pos, k, metal) { if (!this.ctx) return; const o = this._at(pos, 0.9 * k + 0.1, 0.25), t = this.ctx.currentTime; this._tone(o, t, 'sine', 120, 42, 0.2, 0.9); this._noise(o, t, 0.16 + k * 0.2, 'lowpass', 900, 0.8, 0.9); if (metal) { this._noise(o, t, 0.22, 'bandpass', 2600, 2, 0.5); this._tone(o, t + 0.01, 'triangle', 540, 330, 0.24, 0.2); } }
  thud(pos) { if (!this.ctx) return; const o = this._at(pos, 0.9, 0.05), t = this.ctx.currentTime; this._tone(o, t, 'sine', 130, 48, 0.16, 1); this._noise(o, t, 0.09, 'lowpass', 700, 1, 0.9); }
  splash(pos, k = 1) { if (!this.ctx) return; const o = this._at(pos, 0.42 * k, 0.05), t = this.ctx.currentTime; this._noise(o, t, 0.13, 'bandpass', 900 + Math.random() * 500, 0.8, 0.6); this._noise(o, t + 0.05, 0.22, 'highpass', 2400, 0.7, 0.22, 0.03); }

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

  message() { if (!this.ctx) return; const o = this._out(0.22, 0, 0.05), t = this.ctx.currentTime; this._tone(o, t, 'sine', 1040, 1040, 0.09, 0.5); this._tone(o, t + 0.09, 'sine', 1390, 1390, 0.14, 0.5); }

  // ---- the Zombies mode
  zap(pos, k = 1) { if (!this.ctx) return; const o = this._at(pos, 0.6 * k, 0.2), t = this.ctx.currentTime; this._tone(o, t, 'sawtooth', 1800, 90, 0.22, 0.4); for (let i = 0; i < 5; i++) this._noise(o, t + i * 0.035, 0.03, 'highpass', 2500 + Math.random() * 3000, 1, 0.8); }
  deny() { if (!this.ctx) return; const o = this._out(0.3, 0, 0.02), t = this.ctx.currentTime; this._tone(o, t, 'square', 190, 180, 0.1, 0.4); this._tone(o, t + 0.13, 'square', 150, 140, 0.16, 0.4); }
  buy() { if (!this.ctx) return; const o = this._out(0.32, 0, 0.08), t = this.ctx.currentTime; this._noise(o, t, 0.04, 'bandpass', 3000, 3, 0.8); this._tone(o, t + 0.05, 'triangle', 1318, 1318, 0.18, 0.5); this._tone(o, t + 0.12, 'triangle', 1975, 1975, 0.4, 0.5); }
  hammer(pos) { if (!this.ctx) return; const o = this._at(pos, 0.8, 0.2), t = this.ctx.currentTime; for (const d of [0, 0.13]) { this._noise(o, t + d, 0.05, 'lowpass', 1400, 1, 1.1); this._tone(o, t + d, 'triangle', 310, 170, 0.07, 0.6); } }
  sparkle(pos) { if (!this.ctx) return; const o = this._at(pos, 0.4, 0.4, 0.08), t = this.ctx.currentTime; [880, 1175, 1480, 1760].forEach((f, i) => this._tone(o, t + i * 0.07, 'sine', f, f, 0.4, 0.3, 0.01)); }
  power() { if (!this.ctx) return; const o = this._out(0.32, 0, 0.35), t = this.ctx.currentTime; [294, 370, 440, 587, 740].forEach((f, i) => this._tone(o, t + i * 0.055, 'triangle', f, f, 0.55, 0.32, 0.01)); }
  powerOn() { if (!this.ctx) return; const o = this._out(0.6, 0, 0.4), t = this.ctx.currentTime; this._noise(o, t, 0.1, 'lowpass', 700, 1, 1.3); this._tone(o, t + 0.08, 'sawtooth', 30, 96, 1.6, 0.35, 0.3); this._tone(o, t + 0.3, 'sine', 60, 192, 1.6, 0.4, 0.3); }
  forge() { if (!this.ctx) return; const o = this._out(0.5, 0, 0.4), t = this.ctx.currentTime; this._tone(o, t, 'sawtooth', 48, 130, 3.2, 0.28, 0.4); this._noise(o, t, 3.3, 'bandpass', 900, 0.8, 0.35, 0.5); for (const d of [0.5, 1.1, 1.7, 2.3, 2.9]) { this._tone(o, t + d, 'triangle', 620, 590, 0.35, 0.8); this._tone(o, t + d, 'square', 1870, 1840, 0.16, 0.18); this._noise(o, t + d, 0.05, 'highpass', 3000, 1, 0.8); } }
  gulp() { if (!this.ctx) return; const o = this._out(0.5, 0, 0.02), t = this.ctx.currentTime; this._noise(o, t + 0.05, 0.05, 'highpass', 4200, 1, 0.7); this._noise(o, t + 0.1, 0.25, 'highpass', 6500, 1, 0.16); for (const d of [0.4, 0.58, 0.76]) this._tone(o, t + d, 'sine', 210, 95, 0.11, 0.8, 0.015); }
  gale() { if (!this.ctx) return; const o = this._out(0.8, 0, 0.5), t = this.ctx.currentTime; this._noise(o, t, 1.1, 'bandpass', 420, 0.6, 1.5, 0.02); this._noise(o, t, 0.5, 'lowpass', 260, 1, 1.4); this._tone(o, t, 'sine', 92, 34, 0.7, 1, 0.01); this._tone(o, t, 'sawtooth', 233, 220, 0.5, 0.16, 0.03); }
  slam(pos) { if (!this.ctx) return; const o = this._at(pos, 1.2, 0.4), t = this.ctx.currentTime; this._tone(o, t, 'sine', 74, 24, 0.8, 1.5, 0.004); this._noise(o, t, 0.7, 'lowpass', 420, 0.8, 1.3); }
  note(pos, n) { if (!this.ctx) return; const o = this._at(pos, 0.55, 0.35, 0.06), t = this.ctx.currentTime, f = [659, 784, 988, 880, 784, 659, 740, 587, 659, 784, 1175, 988][n % 12]; this._tone(o, t, 'sine', f, f, 0.5, 0.5, 0.003); this._tone(o, t, 'sine', f * 3, f * 3, 0.18, 0.12, 0.003); }
  rift(pos) { if (!this.ctx) return; const o = this._at(pos, 0.9, 0.5), t = this.ctx.currentTime; this._tone(o, t, 'sine', 180, 1500, 0.35, 0.5, 0.02); this._tone(o, t + 0.3, 'sine', 1500, 120, 0.7, 0.5, 0.02); this._noise(o, t, 0.8, 'bandpass', 2200, 1.4, 0.4, 0.2); }
  caw(pos) { if (!this.ctx) return; const o = this._at(pos, 0.9, 0.5), t = this.ctx.currentTime; for (const d of [0, 0.26]) { this._tone(o, t + d, 'sawtooth', 760, 520, 0.18, 0.35, 0.02); this._noise(o, t + d, 0.18, 'bandpass', 1700, 2.2, 0.8, 0.02); } }
  trainHorn(pos) { if (!this.ctx) return; const o = this._at(pos, 1.5, 0.7, 0.03), t = this.ctx.currentTime; for (const [d, l] of [[0, 0.5], [0.7, 1.5]]) for (const [f, k] of [[220, 0.5], [277, 0.4], [330, 0.35], [415, 0.2]]) { this._tone(o, t + d, 'sawtooth', f * 0.97, f, l, k * 0.5, 0.06); this._tone(o, t + d, 'triangle', f * 0.97, f, l, k, 0.06); } this._noise(o, t, 2.2, 'bandpass', 900, 0.8, 0.25, 0.1); }
  trainPass(pos) { if (!this.ctx) return; const o = this._at(pos, 1.4, 0.5, 0.02), t = this.ctx.currentTime; this._noise(o, t, 5, 'lowpass', 260, 0.8, 1.6, 0.8, this.brown); for (let i = 0; i < 22; i++) { const d = 0.9 + i * 0.17; this._noise(o, t + d, 0.07, 'bandpass', 420 + (i % 2) * 160, 1.2, 0.9, 0.004); this._tone(o, t + d, 'sine', 86, 40, 0.1, 0.8, 0.003); } }
  toll() { if (!this.ctx) return; const o = this._out(0.55, 0, 0.8), t = this.ctx.currentTime; for (const d of [0, 1.5]) [[98, 0.8, 3], [196, 0.45, 2.4], [235, 0.4, 2], [294, 0.24, 1.6], [470, 0.14, 1]].forEach(([f, k, l]) => this._tone(o, t + d, 'sine', f, f, l, k, 0.004)); }
  downed() { if (!this.ctx) return; const o = this._out(0.6, 0, 0.4), t = this.ctx.currentTime; this._tone(o, t, 'sine', 160, 38, 1.4, 0.9, 0.01); this._noise(o, t, 0.7, 'lowpass', 500, 1, 0.8); }
  claw(pos) { if (!this.ctx) return; const o = this._at(pos, 0.8, 0.1), t = this.ctx.currentTime; this._noise(o, t, 0.13, 'bandpass', 1500, 0.9, 1.1); this._noise(o, t + 0.04, 0.12, 'lowpass', 700, 1.2, 1); }
  chime(pos) { if (!this.ctx) return; const o = this._at(pos, 0.5, 0.4, 0.08), t = this.ctx.currentTime; [523, 622, 784, 932, 784, 1046, 1244, 1046, 1568].forEach((f, i) => { this._tone(o, t + i * 0.36, 'sine', f, f, 0.6, 0.3, 0.004); this._tone(o, t + i * 0.36, 'triangle', f * 2, f * 2, 0.25, 0.1, 0.004); }); }
  sting(kind) {
    if (!this.ctx) return; const o = this._out(0.4, 0, 0.6), t = this.ctx.currentTime, L = { round: [[73.4, 0], [87.3, 0.5], [69.3, 1.0], [110, 1.5]], clear: [[146.8, 0], [138.6, 0.4], [110, 0.8]], burner: [[65.4, 0], [92.5, 0.3], [65.4, 0.6], [98, 0.9], [61.7, 1.2]], lose: [[110, 0], [103.8, 0.6], [82.4, 1.2], [55, 1.8]] }[kind];
    for (const [f, d] of L) { this._tone(o, t + d, 'sawtooth', f, f * 0.995, 1.5, 0.22, 0.03); this._tone(o, t + d, 'sine', f * 2, f * 2, 1.7, 0.3, 0.02); this._tone(o, t + d, 'triangle', f * 3.01, f * 3, 0.9, 0.12, 0.01); }
  }
  // a throat made of a rough buzz through two shifting vowels
  undead(pos, kind, pitch = 1) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime, K = { groan: [82, 66, 1.3, 420, 760, 0.5], scream: [190, 130, 0.8, 760, 1500, 0.6], attack: [150, 95, 0.42, 620, 1250, 0.7], pain: [170, 120, 0.25, 560, 1100, 0.4], die: [130, 48, 0.95, 640, 380, 0.65] }[kind], o = this._at(pos, K[5], 0.18, 0.16), v = 0.9 + Math.random() * 0.25, d = K[2] * v;
    const s = c.createOscillator(), w = c.createOscillator(), wg = c.createGain(), g = c.createGain(); s.type = 'sawtooth'; s.frequency.setValueAtTime(K[0] * pitch * v, t); s.frequency.linearRampToValueAtTime(K[0] * pitch * v * 1.18, t + d * 0.3); s.frequency.exponentialRampToValueAtTime(K[1] * pitch * v, t + d); w.type = 'square'; w.frequency.value = 23 + Math.random() * 14; wg.gain.value = 24 * pitch; w.connect(wg); wg.connect(s.frequency);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(1, t + Math.min(0.12, d * 0.25)); g.gain.setValueAtTime(1, t + d * 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    for (const [f0, f1, q, k] of [[K[3], K[4], 5, 1], [K[3] * 2.4, K[4] * 1.7, 7, 0.6], [2700, 2300, 5, 0.25]]) { const b = c.createBiquadFilter(), bg = c.createGain(); b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f0 * pitch, t); b.frequency.linearRampToValueAtTime(f1 * pitch, t + d * 0.5); b.frequency.linearRampToValueAtTime(f0 * pitch * 0.9, t + d); bg.gain.value = k * 1.6; s.connect(b); b.connect(bg); bg.connect(g); }
    g.connect(o); this._noise(o, t, d * 0.8, 'bandpass', 1300 * pitch, 1.2, 0.22, 0.05); s.start(t); w.start(t); s.stop(t + d + 0.05); w.stop(t + d + 0.05); this._until(o, t + d + 0.05);
  }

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
    let gain = 0.5 * loud, pan = 0;
    if (worldPos) {
      const s = this.spatial(worldPos);
      if (s.dist > 34) return;
      // loud enough to follow, dull when there is a wall between you, a little softer behind you
      const wall = this.blocked ? this.blocked(worldPos) : false, L = this.listener, ahead = ((worldPos.x - L.x) * -Math.sin(L.yaw) + (worldPos.z - L.z) * -Math.cos(L.yaw)) / Math.max(0.5, s.dist);
      gain = ((loud > 0.8 ? 3.6 : 1.1) * loud * (wall ? 0.55 : 1) * (0.86 + 0.14 * ahead)) / (1 + s.dist * 0.2);
      const out = this._out(gain, s.pan * 0.95, 0.06 + s.dist * 0.004, wall ? 520 : Math.max(1500, 7500 - s.dist * 170) * (ahead < -0.2 ? 0.7 : 1)), t = this.ctx.currentTime;
      this._noise(out, t, 0.1, 'lowpass', 380 + Math.random() * 180, 1.3, 1, 0.003); this._noise(out, t + 0.012, 0.05, 'bandpass', 1900 + Math.random() * 900, 1.8, 0.4); this._noise(out, t + 0.07, 0.05, 'bandpass', 900, 2, 0.22); return;
    }
    const out = this._out(gain, pan, 0.03 + 0.12 * Math.max(0, this.room || 0));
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

  // an explosive bullet
  pop(worldPos) { if (!this.ctx) return; const s = this.spatial(worldPos); if (s.dist > 60) return; const o = this._out(0.55 / (1 + s.dist * 0.07), s.pan * 0.8, 0.25, Math.max(700, 6000 - s.dist * 70)), t = this.ctx.currentTime; this._noise(o, t, 0.05, 'highpass', 1500, 0.7, 0.6); this._noise(o, t, 0.32, 'lowpass', 900 + Math.random() * 500, 0.7, 1); this._tone(o, t, 'sine', 120, 38, 0.22, 0.9); }
  impact(worldPos) {
    if (!this.ctx) return;
    const s = this.spatial(worldPos);
    if (s.dist > 40) return;
    const out = this._out(0.18 / (1 + s.dist * 0.12), s.pan, 0.05);
    this._noise(out, this.ctx.currentTime, 0.05, 'bandpass', 1800 + Math.random() * 1500, 2, 0.6);
  }
}

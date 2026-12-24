// The voice on the radio during a match. All lines sit in one small sound file and are played through the
// game's own sound system, so they never interrupt anything else.
// where each line starts in announcer.mp3 and how long it is, in seconds
const CLIPS = { start: [0, 1.243], lead: [1.493, 1.245], behind: [2.989, 1.298], tied: [4.537, 0.972], half: [5.759, 1.319], usone: [7.328, 0.929], themone: [8.507, 1.666], min1: [10.423, 1.154], sec30: [11.827, 1.31], uav: [13.387, 2.166], mortar: [15.803, 1.341], inbound: [17.394, 1.451], double: [19.095, 0.866], triple: [20.211, 0.92], fury: [21.381, 0.863], frenzy: [22.494, 0.904], mega: [23.648, 0.708], zone: [24.606, 1.126], ourflag: [25.982, 1.748], gotflag: [27.98, 1.31], capture: [29.54, 1.418], lostcap: [31.208, 2.031], flagback: [33.489, 1.162], plant: [34.901, 1.443], bomb: [36.594, 0.923], dropped: [37.767, 1.163], attack: [39.18, 1.184], defend: [40.615, 1.303], rwon: [42.168, 0.829], rlost: [43.247, 0.845], victory: [44.342, 1.291], defeat: [45.883, 1.882], draw: [48.015, 1.271] };
// banners that are read out when they appear
const BANNERS = {
  'UAV ONLINE': 'uav', 'MORTAR STRIKE READY': 'mortar', 'MORTAR INBOUND': 'inbound', 'HARDPOINT MOVED': 'zone',
  'YOU HAVE THE FLAG': 'gotflag', 'WE HAVE THEIR FLAG': 'gotflag', 'THEY TOOK YOUR FLAG': 'ourflag', 'FLAG CAPTURED!': 'capture', 'THEY SCORED': 'lostcap', 'YOUR FLAG IS SAFE': 'flagback', 'YOUR FLAG IS BACK': 'flagback',
  'BOMB PLANTED': 'plant', 'YOU HAVE THE BOMB': 'bomb', 'BOMB DROPPED': 'dropped', 'ROUND WON': 'rwon', 'ROUND LOST': 'rlost'
};
const MULTI = ['double', 'triple', 'fury', 'frenzy', 'mega'];
const STALE = 5.5, GAP = 0.25;

export class Announcer {
  constructor(game) { this.game = game; this.queue = []; this.busy = 0; this.quiet(); }
  // Zombies, training and the range have no announcer
  get on() { const g = this.game; return !g.training && !g.daily && g.modeId !== 'zombies' && g.settings.announcerVol > 0; }
  quiet() { this.queue.length = 0; this.side = 0; this.sideAt = -99; this.half = this.us1 = this.them1 = false; this.clock = 1e9; }

  load() {
    const c = this.game.audio.ctx; if (this.buffer || this.loading || !c) return;
    this.loading = fetch('./announcer.mp3').then((r) => { if (!r.ok) throw new Error('no announcer'); return r.arrayBuffer(); }).then((b) => new Promise((ok, no) => { c.decodeAudioData(b, ok, no); }))
      .then((b) => { this.buffer = b; }).catch(() => { setTimeout(() => { this.loading = null; }, 20000); });
  }

  // weight decides what is kept when several things happen at once
  say(id, weight = 1, wait = 0) {
    if (!this.on || !CLIPS[id] || this.queue.some((q) => q.id === id)) return;
    const now = performance.now() / 1000; this.queue.push({ id, weight, from: now + wait, until: now + wait + STALE }); this.queue.sort((a, b) => b.weight - a.weight); if (this.queue.length > 3) this.queue.pop();
  }
  banner(title) { const id = BANNERS[title] || (/^ROUND \d+: ATTACK/.test(title) ? 'attack' : /^ROUND \d+: DEFEND/.test(title) ? 'defend' : ''); if (id) this.say(id, 2); }
  multi(n) { this.say(MULTI[Math.min(MULTI.length, n) - 1], 3); }

  // runs all the time, also on the results screen
  tick() {
    const a = this.game.audio, c = a.ctx, now = performance.now() / 1000; if (!this.queue.length || !c) return;
    this.queue = this.queue.filter((q) => q.until > now); if (now < this.busy || !this.buffer || c.state !== 'running') return;
    const i = this.queue.findIndex((q) => q.from <= now); if (i < 0) return; const [q] = this.queue.splice(i, 1), [at, len] = CLIPS[q.id];
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = this.buffer; g.gain.value = this.game.settings.announcerVol * 1.1; s.connect(g); g.connect(a.master); s.start(0, at, len + 0.12); s.onended = () => { s.disconnect(); g.disconnect(); };
    this.busy = now + len + GAP; this.last = q.id;
  }

  // what the score and the clock have to say
  watch() {
    const g = this.game; if (!this.on || !g.limit || g.endTimer > 0) return;
    const us = g.teamScore, them = g.enemyScore, L = g.modeId === 'gungame' ? g.modes.limitFor('gungame', g.settings.scoreLimit) : g.limit, few = L < 10, close = g.modeId === 'hardpoint' ? 10 : 1;
    const line = g.modeId === 'line', side = line && Math.abs(us - them) < 16 ? this.side : Math.sign(us - them), round = !!(g.modes.obj && g.modes.obj.noRespawn);
    if (!line && L > 3 && us === L - close && !this.us1 || (close > 1 && us >= L - close && !this.us1)) { this.us1 = true; if (close === 1) this.say('usone', 4); }
    if (!line && L > 3 && them >= L - close && them < L && !this.them1) { this.them1 = true; this.say('themone', 4); }
    if (!round && !this.us1 && !this.them1 && Math.max(us, them) >= (few ? 1 : 3)) {
      if (side && side !== this.side && g.time - this.sideAt > 9) { if (this.side || g.time > 8) this.say(side > 0 ? 'lead' : 'behind', 2); this.side = side; this.sideAt = g.time; }
    }
    if (!line && !few && !this.half && us >= L / 2) { this.half = true; if (us < L * 0.7) this.say('half', 1); }
    const t = g.matchTime; if (!round) { if (this.clock > 60 && t <= 60 && t > 55) this.say('min1', 3); if (this.clock > 30 && t <= 30 && t > 25) this.say('sec30', 3); } this.clock = t;
  }
  start() { this.quiet(); this.load(); if (!(this.game.modes.obj && this.game.modes.obj.noRespawn)) this.say('start', 1, 1); }
  end(result) { this.queue.length = 0; this.say(result, 9, 0.9); }
}

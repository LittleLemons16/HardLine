// The voice on the radio during a match. All lines sit in one small sound file and are played through the
// game's own sound system, so they never interrupt anything else.
// where each line sits in announcer-<voice>.mp3: one or two takes, each [start, length] in seconds
const VOICES = {
  man: { start: [[0.1, 1.325], [1.675, 2.149]], lead: [[4.073, 1.188], [5.511, 1.402]], behind: [[7.163, 1.81], [9.223, 2.156]], tied: [[11.629, 1.085]], half: [[12.964, 1.704]], usone: [[14.918, 1.5]], themone: [[16.667, 1.432]], min1: [[18.349, 1.019]], sec30: [[19.618, 1.915]], uav: [[21.784, 2.457]], mortar: [[24.491, 1.413]], inbound: [[26.154, 1.71]], double: [[28.114, 0.842], [29.206, 0.789]], triple: [[30.245, 0.839], [31.334, 0.873]], fury: [[32.458, 1.225]], frenzy: [[33.933, 1.581]], mega: [[35.764, 1.12]], zone: [[37.134, 1.988]], ourflag: [[39.373, 1.722]], gotflag: [[41.345, 1.148]], capture: [[42.743, 1.526]], lostcap: [[44.519, 1.725]], flagback: [[46.493, 1.347]], plant: [[48.091, 1.221]], bomb: [[49.562, 1.084]], dropped: [[50.896, 1.267]], attack: [[52.413, 1.43]], defend: [[54.092, 2.351]], rwon: [[56.693, 1.241]], rlost: [[58.185, 1.88]], victory: [[60.315, 2.357], [62.922, 1.992]], defeat: [[65.164, 2.419], [67.833, 2.049]], draw: [[70.132, 1.46]] },
  woman: { start: [[0.1, 1.248], [1.598, 1.999]], lead: [[3.847, 1.117], [5.214, 1.298]], behind: [[6.762, 1.771], [8.784, 1.794]], tied: [[10.827, 1.008]], half: [[12.086, 1.59]], usone: [[13.926, 1.347]], themone: [[15.523, 1.407]], min1: [[17.179, 0.961]], sec30: [[18.39, 1.792]], uav: [[20.432, 2.063]], mortar: [[22.745, 1.375]], inbound: [[24.369, 1.583]], double: [[26.203, 0.731], [27.184, 0.679]], triple: [[28.112, 0.773], [29.136, 0.716]], fury: [[30.102, 1.113]], frenzy: [[31.465, 1.593]], mega: [[33.308, 0.986]], zone: [[34.544, 1.804]], ourflag: [[36.597, 1.779]], gotflag: [[38.627, 1.023]], capture: [[39.9, 1.431]], lostcap: [[41.581, 1.567]], flagback: [[43.398, 1.23]], plant: [[44.878, 1.095]], bomb: [[46.223, 0.912]], dropped: [[47.384, 1.151]], attack: [[48.786, 1.188]], defend: [[50.223, 2.016]], rwon: [[52.489, 1.072]], rlost: [[53.811, 1.794]], victory: [[55.855, 2.049], [58.155, 1.9]], defeat: [[60.305, 2.245], [62.8, 1.8]], draw: [[64.849, 1.266]] },
  night: { z1: [[0.1, 1.3], [1.65, 1.373]], zround: [[3.273, 1.554], [5.076, 1.959], [7.285, 1.9]], zclear: [[9.435, 2.121], [11.806, 2.079]], zburn: [[14.134, 2.622]], zwarden: [[17.007, 1.549]], zstation: [[18.806, 2.719]], zring: [[21.774, 2.438]], zfurnace: [[24.463, 2.021]], zram: [[26.734, 2.915]], zfall: [[29.899, 2.712], [32.861, 2.115]], zcrack: [[35.226, 2.786]], zpower: [[38.262, 3.205]], ztouch: [[41.717, 1.739]], zdouble: [[43.705, 1.183]], zammo: [[45.138, 1.254]], zblast: [[46.642, 2.384]], zboards: [[49.276, 2.351]], zsale: [[51.877, 3.355]], zsaw: [[55.482, 2.084]], zbonus: [[57.816, 1.339]], zsip: [[59.405, 2.168]], zdown: [[61.823, 1.413], [63.486, 1.315]], zmate: [[65.052, 1.928]], zcrate: [[67.23, 2.298]], zforge: [[69.778, 1.882]], zfree: [[71.91, 1.848]], zover: [[74.008, 2.27], [76.528, 2.002]] }
};
// banners that are read out when they appear
const BANNERS = {
  'UAV ONLINE': 'uav', 'MORTAR STRIKE READY': 'mortar', 'MORTAR INBOUND': 'inbound', 'HARDPOINT MOVED': 'zone',
  'YOU HAVE THE FLAG': 'gotflag', 'WE HAVE THEIR FLAG': 'gotflag', 'THEY TOOK YOUR FLAG': 'ourflag', 'FLAG CAPTURED!': 'capture', 'THEY SCORED': 'lostcap', 'YOUR FLAG IS SAFE': 'flagback', 'YOUR FLAG IS BACK': 'flagback',
  'BOMB PLANTED': 'plant', 'YOU HAVE THE BOMB': 'bomb', 'BOMB DROPPED': 'dropped', 'ROUND WON': 'rwon', 'ROUND LOST': 'rlost'
};
const MULTI = ['double', 'triple', 'fury', 'frenzy', 'mega'];
const STALE = 5.5, GAP = 0.25;

export class Announcer {
  constructor(game) { this.game = game; this.queue = []; this.took = {}; this.busy = 0; this.quiet(); }
  // training and the range have no announcer; Zombies has a voice of its own
  get on() { const g = this.game; return !g.training && !g.daily && g.settings.announcerVol > 0; }
  quiet() { this.queue.length = 0; this.side = 0; this.sideAt = -99; this.half = this.us1 = this.them1 = false; this.clock = 1e9; }

  get night() { return this.game.modeId === 'zombies'; }
  get voice() { return this.night ? 'night' : VOICES[this.game.settings.announcerVoice] ? this.game.settings.announcerVoice : 'man'; }
  load() {
    const c = this.game.audio.ctx, v = this.voice; if (!c || (this.for === v && (this.buffer || this.loading))) return; this.for = v; this.buffer = null;
    this.loading = fetch(`./announcer-${v}.mp3`).then((r) => { if (!r.ok) throw new Error('no announcer'); return r.arrayBuffer(); }).then((b) => new Promise((ok, no) => { c.decodeAudioData(b, ok, no); }))
      .then((b) => { if (this.for === v) this.buffer = b; }).catch(() => { setTimeout(() => { if (this.for === v) this.loading = null; }, 20000); });
  }

  // a taste of the voice you just picked in Settings
  sample() { if (this.game.state !== 'menu' && this.night) return; this.load(); const v = this.for; if (this.loading) this.loading.then(() => { if (this.buffer && this.for === v) this.play('victory'); }); }
  play(id) {
    const a = this.game.audio, c = a.ctx, takes = VOICES[this.for][id]; let i = (Math.random() * takes.length) | 0; if (takes.length > 1 && this.took[id] === i) i = 1 - i; this.took[id] = i; const [at, len] = takes[i];
    if (this.now) { try { this.now.stop(); } catch (e) { /* already over */ } }
    const s = c.createBufferSource(), g = c.createGain(); this.now = s; s.buffer = this.buffer; g.gain.value = this.game.settings.announcerVol * 1.1; s.connect(g); g.connect(a.master); s.start(0, at, len + 0.1); s.onended = () => { s.disconnect(); g.disconnect(); if (this.now === s) this.now = null; };
    this.busy = performance.now() / 1000 + len + GAP; this.last = id;
  }

  // weight decides what is kept when several things happen at once
  say(id, weight = 1, wait = 0) {
    if (!this.on || !VOICES[this.voice][id] || this.queue.some((q) => q.id === id)) return;
    const now = performance.now() / 1000; this.queue.push({ id, weight, from: now + wait, until: now + wait + STALE }); this.queue.sort((a, b) => b.weight - a.weight); if (this.queue.length > 3) this.queue.pop();
  }
  banner(title) { const id = BANNERS[title] || (/^ROUND \d+: ATTACK/.test(title) ? 'attack' : /^ROUND \d+: DEFEND/.test(title) ? 'defend' : ''); if (id) this.say(id, 2); }
  multi(n) { this.say(MULTI[Math.min(MULTI.length, n) - 1], 3); }

  // runs all the time, also on the results screen
  tick() {
    const a = this.game.audio, c = a.ctx, now = performance.now() / 1000; if (!this.queue.length || !c) return;
    this.queue = this.queue.filter((q) => q.until > now); if (now < this.busy || !this.buffer || c.state !== 'running') return;
    const i = this.queue.findIndex((q) => q.from <= now); if (i < 0) return; const [q] = this.queue.splice(i, 1); this.play(q.id);
  }

  // what the score and the clock have to say
  watch() {
    const g = this.game; if (!this.on || this.night || !g.limit || g.endTimer > 0) return; const own = !!(g.modes.obj && g.modes.obj.ownEnd);
    if (own) { const t = g.matchTime; if (g.modes.obj.phase === 1) { if (this.clock > 60 && t <= 60 && t > 55) this.say('min1', 3); if (this.clock > 30 && t <= 30 && t > 25) this.say('sec30', 3); } this.clock = t; return; }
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

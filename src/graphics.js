// Graphics options: presets, and applying them to the running game without a reload.
// Values live in the settings as gfx* keys. They belong to the device, so they are never cloud-saved.
import { SKIN_OPT } from './gunskin.js';

export const GFX_PRESETS = {
  low: { gfxScale: 0.7, gfxShadows: 'off', gfxAO: false, gfxAA: '0', gfxBloom: 0.5, gfxWorld: 'low', gfxSharpen: 0, gfxGrain: false },
  medium: { gfxScale: 1, gfxShadows: 'low', gfxAO: false, gfxAA: '0', gfxBloom: 0.7, gfxWorld: 'low', gfxSharpen: 0, gfxGrain: false },
  high: { gfxScale: 1, gfxShadows: 'medium', gfxAO: true, gfxAA: '4', gfxBloom: 1, gfxWorld: 'high', gfxSharpen: 0.2, gfxGrain: true },
  ultra: { gfxScale: 1, gfxShadows: 'high', gfxAO: true, gfxAA: '8', gfxBloom: 1, gfxWorld: 'high', gfxSharpen: 0.25, gfxGrain: true }
};
const SHADOW_SIZE = { off: 0, low: 1024, medium: 2048, high: 4096 };

export const isGfx = (key) => key.startsWith('gfx');

// 'auto' follows the device; choosing any single option by hand turns the preset into 'custom'.
export function usePreset(s, preset, mobile) {
  s.gfxPreset = preset;
  if (preset !== 'custom') Object.assign(s, GFX_PRESETS[preset] || GFX_PRESETS[mobile ? 'medium' : 'high']);
  if (preset === 'auto') easeOff(s, s.gfxEase | 0);
}

// How far Auto has turned things down on this device: 0 is the normal look, 5 the lightest.
// The first four can change in the middle of a match without a hiccup; the last waits for the next one.
export const EASE_MAX = 5;
function easeOff(s, n) {
  if (n > 0) s.gfxScale *= [1, 0.86, 0.74, 0.64, 0.56, 0.56][n];
  if (n > 1) { s.gfxAO = false; s.gfxAA = '0'; s.gfxSharpen = Math.max(s.gfxSharpen, 0.12); }
  if (n > 2) { s.gfxBloom = Math.min(s.gfxBloom, 0.5); s.gfxGrain = false; }
  if (n > 4 || s.gfxLite) { s.gfxShadows = 'off'; s.gfxWorld = 'low'; }
}

// Watches how smoothly a match runs. Two slow spells in a row turn Auto down one step; a step that did not help is taken back.
const SPELL = 3.5, SETTLE = 6;
export class AutoTune {
  constructor(game) { this.game = game; this.stuck = false; this.rest(); }
  rest(wait = SETTLE) { this.wait = wait; this.frames = []; this.sum = 0; this.slow = 0; }
  get on() { const s = this.game.settings; return s.gfxPreset === 'auto' && !this.stuck; }
  // `later`: shadows and world detail only change between matches
  step(n, later = n >= EASE_MAX) { const g = this.game, s = g.settings; s.gfxEase = Math.max(0, Math.min(EASE_MAX, n)); usePreset(s, 'auto', g.isMobileDevice); if (!later) applyGraphics(g); g.saveSettings(true); }
  // `ms` is the time since the last frame
  frame(ms) {
    if (!this.on || this.game.state !== 'playing' || document.hidden || ms > 400) { if (this.frames.length || ms > 400) this.rest(2); return; }
    if (this.wait > 0) { this.wait -= ms / 1000; return; }
    this.frames.push(ms); this.sum += ms; if (this.sum < SPELL * 1000) return;
    const l = this.frames.sort((a, b) => a - b), mid = l[l.length >> 1], fps = 1000 / mid, s = this.game.settings, cap = +this.game.settings.gfxFps || 60, want = Math.min(60, cap) * 0.75; this.frames = []; this.sum = 0; this.fps = fps;
    if (this.tried) { const t = this.tried; this.tried = null; if (fps < t.fps * 1.06 && fps < want) { this.stuck = true; if (fps < want * 0.6) s.gfxLite = 1; this.step(t.from, !!s.gfxLite); return; } }
    if (fps >= want) { this.slow = 0; return; } const n = this.game.settings.gfxEase | 0; if (++this.slow < 2 || n >= EASE_MAX) return;
    this.slow = 0; this.step(n + 1); if (n + 1 < EASE_MAX) this.tried = { from: n, fps }; this.rest(2.5);
  }
}

export function pixelRatio(s, mobile) {
  return Math.min(window.devicePixelRatio || 1, mobile ? 1.75 : 2) * s.gfxScale;
}

export function applyGraphics(game) {
  const s = game.settings, r = game.renderer, sun = game.sun;
  const size = Math.min(SHADOW_SIZE[s.gfxShadows] ?? 2048, r.capabilities.maxTextureSize);
  sun.castShadow = size > 0;
  if (size && sun.shadow.mapSize.x !== size) {
    sun.shadow.mapSize.set(size, size);
    if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  }
  game.postfx.setOptions(s); game.gunLight.quality(size > 1024 && !game.isMobileDevice);
  if (Math.abs(r.getPixelRatio() - pixelRatio(s, game.isMobileDevice)) > 1e-3) game.onResize();
  // ground, litter and weather are built with the map: swap them at once in the menu, otherwise next match
  const low = s.gfxWorld === 'low'; SKIN_OPT.low = low;
  if (game.quality.low !== low) { game.quality.low = low; game.mapStale = true; }
  if (game.mapStale && game.state === 'menu') game.loadMap(game.map.id);
}

// Frame limiter: true when the next frame is due. Keeps an even beat instead of drifting.
export class FrameLimiter {
  constructor() { this.next = 0; }
  due(now, fps) {
    if (!fps) return true;
    const step = 1000 / fps, late = now - this.next;
    if (late < -1.5) { if (late < -step * 2) this.next = now; else return false; }
    this.next = late > step ? now + step : this.next + step;
    return true;
  }
}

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

// Highlights: the best kill of the match, played again on the results screen, filmed while it plays, and kept as a clip.
import * as THREE from 'three';
import { SoldierRig } from './soldier.js';

const KEEP = 6, WIDE = 1280, TALL = 720, TYPES = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
const MULTI = ['', '', 'Double kill', 'Triple kill', 'Fury kill', 'Frenzy kill', 'Mega kill'], $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// how good a run of kills looks: more of them, further away, to the head, or with something unusual
export const worth = (hits) => hits.reduce((n, h, i) => n + 100 + i * 130 + (h.head ? 55 : 0) + Math.min(110, Math.max(0, h.far - 12) * 1.6) + (h.odd ? 70 : 0) + (h.air ? 60 : 0), 0);
export const titleOf = (c) => (c.hits.length > 1 ? MULTI[Math.min(6, c.hits.length)] : c.hits[0].head ? 'Headshot' : c.hits[0].far > 40 ? 'Long shot' : c.hits[0].odd ? c.gun + ' kill' : 'Best kill');

// ---------------------------------------------------------------- clips kept on this device
let db_ = null;
const open = () => (db_ ||= new Promise((ok, no) => { const r = indexedDB.open('hardline-clips', 1); r.onupgradeneeded = () => r.result.createObjectStore('clips', { keyPath: 'at' }); r.onsuccess = () => ok(r.result); r.onerror = () => { db_ = null; no(r.error); }; }));
const run = async (mode, fn) => { const d = await open(); return new Promise((ok, no) => { const t = d.transaction('clips', mode), q = fn(t.objectStore('clips')); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => no(t.error); }); };
export const clips = async () => { try { return ((await run('readonly', (s) => s.getAll())) || []).sort((a, b) => b.at - a.at); } catch (e) { return []; } };
const drop = (at) => run('readwrite', (s) => s.delete(at)).catch(() => {});
async function store(c) { try { await run('readwrite', (s) => s.put(c)); const l = await clips(); for (const o of l.slice(KEEP)) await drop(o.at); return true; } catch (e) { return false; } }

const fileOf = (c) => new File([c.blob], `hardline-${c.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${/mp4/.test(c.blob.type) ? 'mp4' : 'webm'}`, { type: c.blob.type.split(';')[0] });
export const canShare = (c) => { try { return !!(navigator.canShare && navigator.canShare({ files: [fileOf(c)] })); } catch (e) { return false; } };
export function download(c) { const a = document.createElement('a'), u = URL.createObjectURL(c.blob); a.href = u; a.download = fileOf(c).name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 6e4); }
export async function send(c) { if (!canShare(c)) { download(c); return; } try { await navigator.share({ files: [fileOf(c)], title: 'HARDLINE' }); } catch (e) { if (e && e.name !== 'AbortError') download(c); } }

// ---------------------------------------------------------------- filming what is on the screen, with a caption
class Camera {
  constructor(game, title, sub) {
    this.game = game; this.title = title; this.sub = sub; const low = game.quality.mobile || game.quality.low, k = low ? 0.75 : 1; this.type = window.MediaRecorder ? TYPES.find((t) => MediaRecorder.isTypeSupported(t)) : ''; this.ok = false;
    const c = this.canvas = document.createElement('canvas'); c.width = WIDE * k; c.height = TALL * k; this.k = k; this.g = c.getContext('2d', { alpha: false }); if (!this.type || !c.captureStream) return;
    try {
      const s = c.captureStream(30), a = game.audio; if (a.ctx && a.comp) { this.ear = a.ctx.createMediaStreamDestination(); a.comp.connect(this.ear); for (const t of this.ear.stream.getAudioTracks()) s.addTrack(t); }
      this.parts = []; this.rec = new MediaRecorder(s, { mimeType: this.type, videoBitsPerSecond: low ? 4e6 : 7e6 }); this.rec.ondataavailable = (e) => { if (e.data && e.data.size) this.parts.push(e.data); }; this.done = new Promise((r) => { this.rec.onstop = r; this.rec.onerror = r; }); this.rec.start(500); this.ok = true;
    } catch (e) { this.ok = false; }
  }
  frame(t, left) {
    if (!this.ok) return; const { g, k, canvas: c } = this, src = this.game.renderer.domElement, w = src.width, h = src.height, cw = Math.min(w, (h * 16) / 9), ch = (cw * 9) / 16; g.drawImage(src, (w - cw) / 2, (h - ch) / 2, cw, ch, 0, 0, c.width, c.height);
    const G = g.createLinearGradient(0, c.height * 0.66, 0, c.height); G.addColorStop(0, 'rgba(5,7,9,0)'); G.addColorStop(1, 'rgba(5,7,9,0.82)'); g.fillStyle = G; g.fillRect(0, c.height * 0.66, c.width, c.height * 0.34);
    const text = (s, x, y, size, color, weight = 700, right) => { g.font = `${weight} ${size * k}px Teko, Rajdhani, "Arial Narrow", sans-serif`; g.textAlign = right ? 'right' : 'left'; g.fillStyle = color; g.fillText(s, right ? c.width - x * k : x * k, c.height - y * k); };
    text(this.title, 48, 78, 62, '#fff'); text(this.sub, 50, 40, 27, '#ffd34d', 600); text('HARDLINE', 48, 44, 34, 'rgba(255,255,255,0.85)', 700, true);
    const dark = Math.max(0, 1 - t / 0.35, 1 - left / 0.4); if (dark > 0) { g.fillStyle = `rgba(0,0,0,${Math.min(1, dark)})`; g.fillRect(0, 0, c.width, c.height); }
  }
  async stop(use) { if (this.ear) { try { this.game.audio.comp.disconnect(this.ear); } catch (e) { /* already gone */ } } if (!this.ok) return null; try { if (this.rec.state !== 'inactive') this.rec.stop(); } catch (e) { return null; } await Promise.race([this.done, new Promise((r) => setTimeout(r, 4000))]); for (const t of this.rec.stream.getTracks()) t.stop(); return use && this.parts.length ? new Blob(this.parts, { type: this.type }) : null; }
}

// ---------------------------------------------------------------- the results screen
export class Highlights {
  constructor(game) { this.game = game; this.play_ = this.clip = this.saved = null; this.on = false; }
  // called once the match is over, before anything is cleared away
  take() { const k = this.game.killcam; this.drop(); this.saved = null; this.clip = this.game.modeId === 'zombies' || this.game.training ? null : k.best(); return this.clip; }
  drop() { if (this.on) this.end(false); this.clip = null; }
  get gun() { return this.clip.gun; }
  sub() { const c = this.clip, far = Math.round(c.hits[c.hits.length - 1].far); return `${this.game.myName()}  ·  ${c.gun}${far > 3 ? `  ·  ${far} m` : ''}`; }
  watch() {
    const g = this.game, c = this.clip; if (!c || this.on || g.state !== 'gameover') return; this.on = true; this.hid = g.ai.bots.map((b) => [b, b.mesh.visible]); for (const b of g.ai.bots) { b.mesh.visible = false; if (b.tag) b.tag.visible = false; }
    // stand-ins wear what everyone wore; the real ones may have left the room by now
    this.cast = new Map(); const o = { shadows: g.quality.shadows && !g.quality.mobile, low: g.quality.mobile || g.quality.low }; for (const [b, [team, gun]] of c.kit) { const rig = new SoldierRig(team, gun, o), mesh = new THREE.Group(); mesh.add(rig.group); g.scene.add(mesh); this.cast.set(b, { mesh, rig }); }
    g.ui.over.classList.add('hidden'); g.killcam.startReel(c, this.cast, { title: titleOf(c), sub: this.sub() }); this.cam = this.saved ? null : new Camera(g, titleOf(c), this.sub()); $('finale').onpointerdown = () => { if (g.killcam.final && g.killcam.final.time > 0.4) g.killcam.final.over = true; };
  }
  update(dt) {
    const g = this.game, c = g.controls; c.poll(); if (c.jumpPressed || c.usePressed) g.killcam.skip(); g.effects.update(dt * 0.6); const p = g.camera.position; g.audio.setListener(p.x, p.y, p.z, g.camera.rotation.y); c.consume(); if (!g.killcam.updateFinal(dt)) this.end(true);
  }
  // right after the picture was drawn
  drawn() { const f = this.game.killcam.final; if (this.cam && f) this.cam.frame(f.time, f.end - f.t); }
  end(show) {
    const g = this.game, f = g.killcam.final, whole = !!f && f.t >= f.end - 0.05; this.on = false; g.killcam.stopFinal(); for (const [, a] of this.cast) { g.scene.remove(a.mesh); a.rig.dispose(); } this.cast.clear(); for (const [b, v] of this.hid) b.mesh.visible = v;
    const cam = this.cam, c = this.clip; this.cam = null; if (cam) { this.busy = show && whole && cam.ok; cam.stop(whole).then(async (blob) => { this.busy = false; if (blob && c) { const clip = { at: Date.now(), title: titleOf(c), gun: c.gun, far: Math.round(c.hits[c.hits.length - 1].far), map: g.map.name, blob }; await store(clip); if (this.clip === c) this.saved = clip; } this.show(); }); }
    if (show && g.state === 'gameover') { g.ui.over.classList.remove('hidden'); this.show(); }
  }
  show() {
    const e = $('go-reel'); if (!e) return; const c = this.clip; e.classList.toggle('gone', !c); if (!c) return; const s = this.saved;
    e.innerHTML = `<button class="rl-play" data-do="watch" aria-label="Watch your best play"><i></i></button><div><small>Your best play</small><b>${esc(titleOf(c))}</b><span>${esc(c.gun)}${c.hits[c.hits.length - 1].far > 3 ? `, ${Math.round(c.hits[c.hits.length - 1].far)} m` : ''}</span></div>${this.busy ? '<em>Saving…</em>' : s ? `<button class="ghost-btn small" data-do="send">${canShare(s) ? 'Share' : 'Download'}</button>` : ''}`;
    e.onclick = (ev) => { const b = ev.target.closest('[data-do]'); if (!b) return; this.game.ui.click(); if (b.dataset.do === 'send') send(this.saved); else this.watch(); };
  }
}

// ---------------------------------------------------------------- your clips, on the Career page
let urls = [];
export async function renderClips(ui, el) {
  const l = await clips(); for (const u of urls) URL.revokeObjectURL(u); urls = l.map((c) => URL.createObjectURL(c.blob));
  el.innerHTML = `<h2>Your clips <span class="note">the last ${KEEP}, on this device</span></h2>` + (l.length ? `<div class="clips">${l.map((c, i) => `<figure><video src="${urls[i]}#t=1.2" controls playsinline preload="metadata"></video><figcaption><div><b>${esc(c.title)}</b><span>${esc(c.gun)}, ${esc(c.map)}</span></div><button class="ghost-btn small" data-send="${i}">${canShare(c) ? 'Share' : 'Download'}</button><button class="ghost-btn small" data-drop="${i}">Delete</button></figcaption></figure>`).join('')}</div>` : '<p class="hint">After a match, press play on "Your best play". It is saved here so you can share it.</p>');
  for (const b of el.querySelectorAll('[data-send]')) b.onclick = () => { ui.click(); send(l[+b.dataset.send]); }; for (const b of el.querySelectorAll('[data-drop]')) b.onclick = async () => { ui.click(); await drop(l[+b.dataset.drop].at); renderClips(ui, el); };
}

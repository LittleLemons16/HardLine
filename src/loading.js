// The screen shown while a map is being put together: a picture of it, how far along it is, and a tip.
import { MAPS } from './maps.js';
import { mapPic } from './custommap.js';

const TIPS = [
  'Reloading takes a moment. Switching to your pistol is quicker.', 'Fire in short bursts. Long sprays climb away from your target.', 'Crouching or lying down makes your gun kick less.',
  'Suppressed guns keep you off the enemy minimap when you shoot.', 'Three kills without dying brings up a UAV. Five gets you a mortar strike.', 'Red barrels explode. Do not hide behind them.',
  'You can shoot through wire fences.', 'Lean around a corner to show less of yourself.', 'Slide by crouching while you sprint.',
  'Try a new gun in the shooting range before you take it into a match.', 'Each gun earns its own attachments. Use it to unlock more.', 'Smoke blocks the view of bots as well as people.',
  'When you are down, you can watch a teammate instead of the kill cam.', 'You can change your loadout while you wait to come back.', 'A headshot does much more damage than a shot to the body.',
  'Move your touch buttons to where your thumbs are in Settings.', 'Stay near your team. Two guns win more fights than one.'
];
const PIC = { training: 'killhouse', range: 'killhouse' }, $ = (id) => document.getElementById(id);
// lets the browser show what changed before the next heavy piece of work; a hidden tab gets no frames, so do not wait for one there
export const paint = () => new Promise((ok) => { let done = false; const go = () => { if (!done) { done = true; setTimeout(ok, 0); } }; requestAnimationFrame(go); setTimeout(go, 150); });

export class Loading {
  constructor() { this.el = $('loading'); this.bar = this.el.querySelector('.ld-bar i'); this.n = (Math.random() * TIPS.length) | 0; }
  show(id, mode) {
    clearTimeout(this.gone); this.n = (this.n + 1) % TIPS.length; this.el.style.backgroundImage = `url(${mapPic(PIC[id] || id)})`;
    $('ld-map').textContent = MAPS[id].name; $('loading').classList.toggle('own', !!MAPS[id].own); $('ld-mode').textContent = mode; $('ld-tip').textContent = TIPS[this.n]; this.set(0.04, 'Getting ready'); this.el.classList.remove('hidden', 'out');
  }
  set(k, text) { this.k = k; this.bar.style.transform = `scaleX(${k})`; $('ld-step').textContent = text; this.el.setAttribute('aria-valuenow', Math.round(k * 100)); }
  hide() { this.el.classList.add('out'); this.gone = setTimeout(() => this.el.classList.add('hidden'), 260); }
}

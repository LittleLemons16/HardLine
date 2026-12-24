// Touch HUD layouts. A spot is [side, x, edge, y, size]: x from the left, right or centre and y from
// the top or bottom, on a grid that Fit scales to the screen, so every layout lands in reach of
// the thumbs on any phone or tablet. `null` hides that button.
export const PARTS = {
  't-fire': 'Fire', 't-fire2': 'Fire (left)', 't-ads': 'Aim', 't-jump': 'Jump', 't-crouch': 'Crouch and slide', 't-prone': 'Lie down', 't-reload': 'Reload', 't-swap': 'Swap gun',
  't-leanl': 'Lean left', 't-leanr': 'Lean right', 't-sprint': 'Fast sprint', 't-streak': 'Killstreak', 't-frag': 'Frag grenade', 't-tac': 'Smoke or flash', 't-knife': 'Knife', 't-use': 'Use (shows when needed)', 't-chat': 'Quick chat (online)', 't-pause': 'Pause', 'joy-base': 'Move stick',
  minimap: 'Minimap', streaks: 'Streaks', scorebar: 'Score', bottomleft: 'Health', ammo: 'Ammo', killfeed: 'Kill feed'
};

const base = {
  'joy-base': ['l', 108, 'b', 104, 1],
  't-fire': ['r', 82, 'b', 130, 1],
  't-ads': ['r', 180, 'b', 88, 1],
  't-jump': ['r', 50, 'b', 44, 1],
  't-crouch': ['r', 118, 'b', 42, 1],
  't-prone': ['r', 177, 'b', 29, 0.95],
  't-reload': ['r', 178, 'b', 158, 1],
  't-swap': ['r', 130, 'b', 206, 1],
  't-streak': ['r', 62, 'b', 212, 1],
  't-fire2': ['l', 50, 'b', 208, 0.85],
  't-leanl': ['l', 118, 'b', 208, 1],
  't-leanr': ['l', 172, 'b', 208, 1],
  't-sprint': ['l', 206, 'b', 78, 1],
  't-knife': ['r', 234, 'b', 122, 0.95],
  't-frag': ['r', 226, 'b', 176, 0.95],
  't-tac': ['r', 184, 'b', 212, 0.9],
  't-use': ['r', 246, 'b', 64, 1.05],
  't-chat': ['l', 226, 't', 38, 0.85],
  't-pause': ['c', 128, 't', 24, 1],
  minimap: ['l', 62, 't', 60, 1],
  streaks: ['l', 160, 't', 38, 1],
  scorebar: ['c', 0, 't', 24, 1],
  bottomleft: ['c', 0, 'b', 24, 1],
  ammo: ['r', 78, 't', 34, 1],
  killfeed: ['l', 330, 'b', 64, 1]
};

// Everyone moves to the extra simple layout once. `from` is the save it came from; own layouts stay in their slots.
export function newHud(s, from) { if (typeof s.padAssist === 'boolean') s.padAssist = s.padAssist ? 'full' : 'off'; if (!from.hudMoved) { s.hudPreset = 'starter'; s.hudMoved = 1; } }

// `smart` buttons stay out of sight until they are of use
export const PRESETS = {
  starter: { name: 'Extra simple', desc: 'Move, look, fire, aim, jump, crouch and swap. The rest shows up when you need it.', smart: ['t-reload', 't-knife', 't-frag'], at: { ...base, 'joy-base': ['l', 112, 'b', 108, 1.1], 't-fire': ['r', 96, 'b', 124, 1.35], 't-ads': ['r', 214, 'b', 84, 1.2], 't-jump': ['r', 60, 'b', 230, 1.15], 't-crouch': ['r', 106, 'b', 36, 1], 't-swap': ['r', 166, 'b', 194, 1.05], 't-reload': ['r', 244, 'b', 160, 1.1], 't-knife': ['r', 226, 'b', 224, 1], 't-streak': ['r', 134, 'b', 252, 1], 't-use': ['r', 292, 'b', 98, 1.1], 't-prone': null, 't-fire2': null, 't-leanl': null, 't-leanr': null, 't-sprint': null, 't-frag': ['r', 304, 'b', 166, 0.95], 't-tac': null, streaks: null, killfeed: null } },
  thumbs: { name: 'Two thumbs', desc: 'Everything within reach of two thumbs.', at: base },
  simple: { name: 'Simple', desc: 'Only the buttons you need, nice and clean.', at: { ...base, 't-fire': ['r', 88, 'b', 126, 1.15], 't-ads': ['r', 196, 'b', 74, 1.1], 't-jump': ['r', 58, 'b', 226, 1], 't-crouch': ['r', 88, 'b', 42, 0.95], 't-reload': ['r', 190, 'b', 152, 1], 't-swap': ['r', 134, 'b', 212, 1], 't-streak': ['r', 206, 'b', 212, 1], 't-knife': ['r', 110, 'b', 266, 0.95], 't-frag': ['r', 248, 'b', 134, 0.95], 't-tac': ['r', 262, 'b', 186, 0.9], 't-use': ['r', 264, 'b', 66, 1.05], 't-prone': null, 't-fire2': null, 't-leanl': null, 't-leanr': null, 't-sprint': null } },
  big: { name: 'Big buttons', desc: 'Larger buttons that are easy to hit.', at: { ...base, 't-fire': ['r', 92, 'b', 142, 1.3], 't-ads': ['r', 210, 'b', 92, 1.3], 't-jump': ['r', 56, 'b', 48, 1.2], 't-crouch': ['r', 134, 'b', 46, 1.2], 't-reload': ['r', 212, 'b', 176, 1.3], 't-swap': ['r', 152, 'b', 230, 1.3], 't-streak': ['r', 72, 'b', 238, 1.2], 't-knife': ['r', 284, 'b', 150, 1.1], 't-frag': ['r', 278, 'b', 214, 1.1], 't-tac': ['r', 218, 'b', 246, 1.05], 't-use': ['r', 290, 'b', 84, 1.15], 't-prone': null, 't-fire2': ['l', 58, 'b', 214, 1.05], 't-leanl': null, 't-leanr': null, 't-sprint': null } },
  claw3: { name: '3-finger claw', desc: 'Left index finger fires while your thumbs move and aim.', at: { ...base, 't-fire2': ['l', 60, 't', 62, 1.3], minimap: ['l', 172, 't', 60, 1], streaks: ['l', 270, 't', 38, 1], 't-chat': ['l', 252, 't', 92, 0.85], 't-ads': ['r', 84, 'b', 130, 1.15], 't-fire': ['r', 184, 'b', 84, 0.8], 't-reload': ['r', 176, 'b', 154, 1], 't-leanl': ['l', 46, 'b', 200, 1], 't-leanr': ['l', 100, 'b', 208, 1] } },
  claw4: { name: '4-finger claw', desc: 'Index fingers fire and aim, thumbs only move and look.', at: { ...base, 't-fire2': ['l', 60, 't', 62, 1.3], minimap: ['l', 172, 't', 60, 1], streaks: ['l', 270, 't', 38, 1], 't-chat': ['l', 252, 't', 92, 0.85], 't-ads': ['r', 60, 't', 62, 1.25], ammo: ['r', 176, 't', 34, 1], 't-fire': ['r', 74, 'b', 118, 0.95], 't-jump': ['r', 150, 'b', 66, 1.05], 't-crouch': ['r', 66, 'b', 38, 1], 't-prone': ['r', 113, 'b', 23, 0.85], 't-reload': ['r', 156, 'b', 138, 1], 't-swap': ['r', 112, 'b', 190, 1], 't-streak': ['r', 52, 'b', 198, 1], 't-leanl': ['l', 46, 'b', 200, 1], 't-leanr': ['l', 100, 'b', 208, 1] } }
};
export const SLOTS = ['my1', 'my2', 'my3'];
export const slotName = (id) => 'My HUD ' + (SLOTS.indexOf(id) + 1);

// The layout in use as { id: { x, y, s, off } }, x and y being fractions of the screen.
export function resolveLayout(s, fit) {
  const mine = SLOTS.includes(s.hudPreset) ? s.huds && s.huds[s.hudPreset] : null;
  const from = PRESETS[mine ? mine.base : s.hudPreset] || PRESETS.thumbs;
  const out = {}, smart = from.smart || [];
  for (const id of Object.keys(PARTS)) out[id] = toFraction(from.at[id] || base[id], fit, !from.at[id]);
  for (const id of smart) out[id].smart = true;
  if (mine) for (const [id, c] of Object.entries(mine.at)) if (out[id]) out[id] = { ...out[id], ...c };
  return out;
}

function toFraction([side, x, edge, y, size], fit, off) {
  const { w, h, k, safe } = fit;
  const px = side === 'l' ? safe.l + x * k : side === 'r' ? w - safe.r - x * k : w / 2 + x * k;
  const py = edge === 't' ? safe.t + y * k : h - safe.b * 0.6 - y * k;
  return { x: px / w, y: py / h, s: size, off };
}

// Puts every part in place, always fully on screen. Widgets that only show information are
// placed in touch mode alone; with a mouse they keep their desktop corners.
export function placeHud(layout, fit, touch) {
  for (const id of Object.keys(PARTS)) {
    const el = document.getElementById(id), c = layout[id], button = id.startsWith('t-') || id === 'joy-base';
    if (!button && !touch) { el.classList.remove('placed', 'off'); el.style.left = el.style.top = ''; el.style.removeProperty('--s'); continue; }
    el.classList.add('placed');
    el.classList.toggle('off', !!c.off);
    el.classList.toggle('smart', !!c.smart);
    el.style.setProperty('--s', c.s);
    const half = button ? ({ 't-fire': 42, 't-fire2': 36, 't-ads': 33, 'joy-base': 58 }[id] || 26) * fit.k * fit.btnScale * c.s : 0;
    const X = Math.max(half + fit.safe.l * 0.6, Math.min(fit.w - half - fit.safe.r * 0.6, c.x * fit.w)), Y = Math.max(half, Math.min(fit.h - half, c.y * fit.h));
    el.style.left = (X / fit.w) * 100 + '%';
    el.style.top = (Y / fit.h) * 100 + '%';
  }
}

// Little picture of a layout for the picker.
export function layoutPreview(layout, w = 160, h = 74) {
  const r = { 't-fire': 7.4, 't-fire2': 6, 't-ads': 5.8, 'joy-base': 10.5, 't-jump': 5, 't-crouch': 5, minimap: 0 };
  let s = '';
  for (const [id, c] of Object.entries(layout)) {
    if (c.off || c.smart) continue;
    const x = (c.x * w).toFixed(1), y = (c.y * h).toFixed(1);
    if (id === 'minimap') s += `<rect x="${x - 8}" y="${y - 8}" width="16" height="16" rx="2" class="w"/>`;
    else if (id === 'scorebar') s += `<rect x="${x - 16}" y="${y - 3}" width="32" height="6" rx="2" class="w"/>`;
    else if (id === 'ammo' || id === 'bottomleft') s += `<rect x="${x - 10}" y="${y - 2}" width="20" height="4" rx="2" class="w"/>`;
    else if (id.startsWith('t-') || id === 'joy-base') s += `<circle cx="${x}" cy="${y}" r="${((r[id] || 4) * c.s).toFixed(1)}" class="${id.includes('fire') ? 'f' : id === 't-ads' ? 'a' : ''}"/>`;
  }
  return `<svg viewBox="0 0 ${w} ${h}">${s}</svg>`;
}

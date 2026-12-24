// Gunsmith: weapon browser, attachment editor with stat deltas, camo
// picker and a rotating 3D preview rendered by its own small renderer.
import { unlockLevel, unlockKills } from './progression.js';
import * as THREE from 'three';
import { studioEnv, studioLights } from './gunlight.js';
import {
  GUNS, CATEGORIES, SLOTS, ATTACHMENTS, CAMOS, MAX_ATTACHMENTS, STAT_LABELS,
  slotOptions, slotDefault, defaultBuild, attachmentCount, computeStats, ttkMs
} from './weapondata.js';
import { buildGunModel, disposeGunModel } from './gunmodel.js';
import { FrameLimiter } from './graphics.js';
import { gunPic, icon } from './icons.js';

const $ = (id) => document.getElementById(id);
const clone = (b) => ({ id: b.id, att: { ...b.att }, camo: b.camo });

export class Gunsmith {
  constructor(ui) {
    this.ui = ui;
    this.game = ui.game;
    this.el = $('armory');
    this.slotIndex = 0;
    this.cat = 'ar';
    this.build = null;
    this.activeSlot = 'optic';
    this.hoverBuild = null;
    this.previewGun = false;
    this.previewBuild = null;
    this.note = '';
    this.renderer = null;
    this.model = null;
    this.rotY = -0.6;
    this.rotX = 0.12;
    this.dragging = false;
    this.autoSpin = true;
    this.isOpen = false;
    this.limiter = new FrameLimiter();

    $('arm-done').addEventListener('click', () => { this.ui.click(); this.close(); });
    $('arm-reset').addEventListener('click', () => {
      this.ui.click();
      const b = defaultBuild(this.build.id);
      b.camo = this.build.camo;
      this.apply(b);
    });
    document.querySelectorAll('#arm-loadout-tabs button').forEach((btn) => {
      btn.addEventListener('click', () => { this.ui.click(); this.setLoadoutSlot(Number(btn.dataset.slot)); });
    });
    window.addEventListener('keydown', (e) => { if (this.isOpen && e.code === 'Escape') this.close(); });
    window.addEventListener('resize', () => { if (this.isOpen) this.resizePreview(); });
  }

  open(slotIndex = 0) {
    this.isOpen = true;
    this.el.classList.remove('hidden');
    this.initPreview();
    this.setLoadoutSlot(slotIndex);
    this.loop();
  }

  close() {
    this.isOpen = false;
    this.previewGun = false;
    this.previewBuild = null;
    this.el.classList.add('hidden');
    cancelAnimationFrame(this.raf);
    this.ui.renderLoadout();
  }

  setLoadoutSlot(i) {
    this.slotIndex = i;
    document.querySelectorAll('#arm-loadout-tabs button').forEach((b) => b.classList.toggle('selected', Number(b.dataset.slot) === i));
    const s = this.game.settings;
    this.game.loadoutBuilds();
    const id = i === 0 ? s.primary : s.secondary;
    this.cat = GUNS[id].cat;
    this.selectGun(id, false);
  }

  selectGun(id, sound = true) {
    if (sound) this.ui.click();
    this.previewBuild = null;
    if (!this.game.profile.isUnlocked('gun', id)) {
      // locked guns can still be inspected, just not equipped
      this.previewGun = true;
      this.build = defaultBuild(id);
      this.cat = GUNS[id].cat;
      this.activeSlot = slotOptions(GUNS[id], this.activeSlot).length || this.activeSlot === 'camo' ? this.activeSlot : 'optic';
      this.renderAll();
      this.rebuildModel();
      return;
    }
    this.previewGun = false;
    const s = this.game.settings;
    if (this.slotIndex === 0) s.primary = id; else s.secondary = id;
    this.game.saveSettings();
    this.build = this.game.getBuild(id);
    this.cat = GUNS[id].cat;
    if (!slotOptions(GUNS[id], this.activeSlot).length && this.activeSlot !== 'camo') this.activeSlot = 'optic';
    this.renderAll();
    this.rebuildModel();
  }

  apply(build) {
    this.build = build;
    this.previewBuild = null;
    if (!this.previewGun) this.game.setBuild(build);
    this.hoverBuild = null;
    this.renderAll();
    this.rebuildModel();
  }

  renderAll() {
    this.renderCats();
    this.renderGuns();
    this.renderHeader();
    this.renderSlots();
    this.renderOptions();
    this.renderStats();
  }

  renderHeader() {
    const g = GUNS[this.build.id];
    $('arm-type').textContent = g.type;
    $('arm-name').textContent = g.name;
    const n = attachmentCount(this.build);
    const lvl = this.game.profile.level;
    if (this.previewGun) {
      $('arm-count').textContent = `Preview · unlocks at level ${unlockLevel('gun', this.build.id)} (you are ${lvl})`;
    } else if (this.previewBuild) {
      $('arm-count').textContent = `Preview · ${this.note}`;
    } else {
      $('arm-count').textContent = `${n} of ${MAX_ATTACHMENTS} attachments`;
    }
    $('arm-count').classList.toggle('full', n >= MAX_ATTACHMENTS || this.previewGun || !!this.previewBuild);
  }

  renderCats() {
    const wrap = $('arm-cats');
    wrap.innerHTML = '';
    const cats = CATEGORIES.filter(([c]) => (this.slotIndex === 0 ? c !== 'pistol' : c === 'pistol'));
    for (const [c, label] of cats) {
      const b = document.createElement('button');
      b.className = 'arm-cat' + (c === this.cat ? ' selected' : '');
      b.textContent = label;
      b.addEventListener('click', () => { this.ui.click(); this.cat = c; this.renderCats(); this.renderGuns(); });
      wrap.appendChild(b);
    }
  }

  renderGuns() {
    const wrap = $('arm-guns');
    wrap.innerHTML = '';
    const byLevel = Object.keys(GUNS).filter((id) => GUNS[id].cat === this.cat).sort((a, b) => unlockLevel('gun', a) - unlockLevel('gun', b));
    for (const id of byLevel) {
      const g = GUNS[id];
      const d = computeStats(this.game.getBuild(id));
      const b = document.createElement('button');
      const locked = !this.game.profile.isUnlocked('gun', id);
      b.className = 'arm-gun' + (id === this.build.id ? (this.previewGun ? ' selected previewing' : ' selected') : '') + (locked ? ' locked' : '');
      const n = attachmentCount(this.game.getBuild(id));
      b.innerHTML = `<img src="${gunPic(id)}" alt="" loading="lazy"><b>${g.name}</b>${locked ? `<span class="lock">${icon('lock')} Level ${unlockLevel('gun', id)}</span>` : `<span>${d.mag} rounds · ${d.mode.toLowerCase()}</span>`}${n && !locked ? `<em>${n} on</em>` : ''}`;
      b.addEventListener('click', () => this.selectGun(id));
      wrap.appendChild(b);
    }
  }

  renderSlots() {
    const wrap = $('arm-slots');
    wrap.innerHTML = '';
    const gun = GUNS[this.build.id];
    const rows = SLOTS.filter(([slot]) => slotOptions(gun, slot).length > 1).concat([['camo', 'Camo']]);
    for (const [slot, label] of rows) {
      const b = document.createElement('button');
      const val = slot === 'camo' ? CAMOS[this.build.camo].name : ATTACHMENTS[slot][this.build.att[slot]].name;
      const changed = slot === 'camo' ? this.build.camo !== 'none' : this.build.att[slot] !== slotDefault(gun, slot);
      b.className = 'arm-slot' + (slot === this.activeSlot ? ' selected' : '') + (changed ? ' changed' : '');
      b.innerHTML = `<span>${label}</span><b>${val}</b>`;
      b.addEventListener('click', () => { this.ui.click(); this.activeSlot = slot; this.renderSlots(); this.renderOptions(); });
      wrap.appendChild(b);
    }
    const k = document.createElement('div');
    k.className = 'arm-kills';
    k.textContent = `${this.game.profile.gunKills(this.build.id)} kills with this gun. More kills unlock more parts and camos.`;
    wrap.appendChild(k);
  }

  killsLeft(need) { return `${Math.min(need, this.game.profile.gunKills(this.build.id))} / ${need} kills`; }

  lockTag(need) {
    const have = this.game.profile.gunKills(this.build.id);
    return `<span class="lock">${icon('lock')} ${this.killsLeft(need)}<div class="xp"><i style="width:${Math.min(100, (have / need) * 100)}%"></i></div></span>`;
  }

  camoLeft(id) { if (CAMOS[id].event) return (CAMOS[id].way ?? 'Weekend event: ') + CAMOS[id].event; const [have, need, what] = this.game.profile.camoNeed(id, this.build.id); return `${Math.min(have, need)} / ${need} ${what}`; }
  camoTag(id) { if (CAMOS[id].event) return `<span class="lock">${icon('lock')} ${this.camoLeft(id)}</span>`; const [have, need] = this.game.profile.camoNeed(id, this.build.id); return `<span class="lock">${icon('lock')} ${this.camoLeft(id)}<div class="xp"><i style="width:${Math.min(100, (have / need) * 100)}%"></i></div></span>`; }

  renderOptions() {
    const wrap = $('arm-options');
    wrap.innerHTML = '';
    const gun = GUNS[this.build.id];
    const slot = this.activeSlot;
    if (slot === 'camo') {
      const camos = Object.entries(CAMOS).sort((a, b) => !!a[1].event - !!b[1].event || unlockKills('camo', a[0], undefined, this.build.id) - unlockKills('camo', b[0], undefined, this.build.id));
      for (const [id, c] of camos) {
        const b = document.createElement('button');
        const locked = !this.game.profile.isUnlocked('camo', id, undefined, this.build.id);
        const pv = this.previewBuild && this.previewBuild.camo === id;
        b.className = 'arm-opt camo' + (this.build.camo === id && !this.previewBuild ? ' selected' : '') + (pv ? ' previewing' : '') + (locked ? ' locked' : '');
        const sw = c.colors ? `linear-gradient(135deg, ${c.colors.map((x, i) => `${x} ${(i / c.colors.length) * 100}%, ${x} ${((i + 1) / c.colors.length) * 100}%`).join(', ')})` : 'linear-gradient(135deg,#3a3d41,#2c2d2f)';
        b.innerHTML = `<i class="swatch" style="background:${sw}"></i><b>${c.name}</b>${locked ? this.camoTag(id) : ''}`;
        b.addEventListener('click', () => {
          this.ui.click();
          const nb = clone(this.build); nb.camo = id;
          const pbld = clone(this.previewBuild || this.build); pbld.camo = id;
          if (locked || this.previewGun) { this.togglePreview(pbld, `${c.name} camo · ${this.camoLeft(id)}`, pv); return; }
          this.apply(nb);
        });
        wrap.appendChild(b);
      }
      return;
    }
    const count = attachmentCount(this.build);
    const opts = slotOptions(gun, slot);
    const dflt = slotDefault(gun, slot);
    opts.sort((a, b) => (a === dflt ? -1 : b === dflt ? 1 : unlockKills('att', a, slot, this.build.id) - unlockKills('att', b, slot, this.build.id)));
    for (const opt of opts) {
      const a = ATTACHMENTS[slot][opt];
      const b = document.createElement('button');
      const selected = this.build.att[slot] === opt;
      const isDefault = opt === slotDefault(gun, slot);
      const blocked = !selected && !isDefault && this.build.att[slot] === slotDefault(gun, slot) && count >= MAX_ATTACHMENTS;
      const locked = !this.game.profile.isUnlocked('att', opt, slot, this.build.id);
      const pv = this.previewBuild && this.previewBuild.att[slot] === opt && this.previewBuild.att[slot] !== this.build.att[slot];
      b.className = 'arm-opt' + (selected && !this.previewBuild ? ' selected' : '') + (pv ? ' previewing' : '') + (blocked ? ' blocked' : '') + (locked ? ' locked' : '');
      b.innerHTML = `<b>${a.name}</b>${locked ? this.lockTag(unlockKills('att', opt, slot, this.build.id)) : `<span>${blocked ? 'You already have 5 parts on' : a.desc}</span>`}`;
      const nb = clone(this.build);
      nb.att[slot] = opt;
      b.addEventListener('mouseenter', () => { if (!blocked) { this.hoverBuild = nb; this.renderStats(); } });
      b.addEventListener('mouseleave', () => { this.hoverBuild = null; this.renderStats(); });
      b.addEventListener('click', () => {
        if (locked || (this.previewGun && !blocked)) {
          this.ui.click();
          const pbld = clone(this.previewBuild || this.build); pbld.att[slot] = opt;
          this.togglePreview(pbld, `${a.name} · ${locked ? this.killsLeft(unlockKills('att', opt, slot, this.build.id)) : 'locked gun'}`, pv);
          return;
        }
        if (blocked) { this.ui.click(); this.flashLimit(); return; }
        this.ui.click();
        this.apply(nb);
      });
      wrap.appendChild(b);
    }
  }

  // Shows a locked part on the gun without equipping it; tapping it again clears the preview.
  togglePreview(nb, note, off) {
    this.previewBuild = off ? null : nb;
    this.note = note;
    this.hoverBuild = null;
    this.renderAll();
    this.rebuildModel();
  }

  flashLimit() {
    const el = $('arm-count');
    el.classList.remove('pulse');
    void el.offsetWidth;
    el.classList.add('pulse');
  }

  // Bars show the shown build; the delta compares against the current build
  // while hovering an option, otherwise against the factory build.
  renderStats() {
    const shown = computeStats(this.hoverBuild || this.build);
    const ref = computeStats(this.hoverBuild ? this.build : defaultBuild(this.build.id));
    const wrap = $('arm-stats');
    let html = '';
    for (const [k, label] of STAT_LABELS) {
      const v = shown.stats[k], r = ref.stats[k];
      const lo = Math.min(v, r), hi = Math.max(v, r);
      const cls = v > r + 0.005 ? 'up' : v < r - 0.005 ? 'down' : '';
      html += `<div class="gs-stat"><span>${label}</span><div class="gs-bar"><i class="base" style="width:${(lo * 100).toFixed(1)}%"></i>` +
        (cls ? `<i class="${cls}" style="left:${(lo * 100).toFixed(1)}%;width:${((hi - lo) * 100).toFixed(1)}%"></i>` : '') + '</div></div>';
    }
    const num = (label, a, b, fmt, better) => {
      const diff = a - b;
      const good = better === 'high' ? diff > 0 : diff < 0;
      const tag = Math.abs(diff) > 1e-6 ? `<em class="${good ? 'up' : 'down'}">${diff > 0 ? '▲' : '▼'}</em>` : '';
      return `<div class="gs-num"><span>${label}</span><b>${fmt(a)}${tag}</b></div>`;
    };
    const dmgTxt = (d) => (d.pellets > 1 ? `${Math.round(d.damage)}×${d.pellets}` : `${Math.round(d.damage)}`);
    html += '<div class="gs-nums">' +
      `<div class="gs-num"><span>Damage</span><b>${dmgTxt(shown)}</b></div>` +
      num('Fire Rate', shown.rpm, ref.rpm, (x) => `${Math.round(x)} RPM`, 'high') +
      num('Magazine', shown.mag, ref.mag, (x) => `${x}`, 'high') +
      num('Reload', shown.reloadType === 'single' ? shown.reloadPer : shown.reload, ref.reloadType === 'single' ? ref.reloadPer : ref.reload, (x) => `${x.toFixed(2)}s${shown.reloadType === 'single' ? '/rd' : ''}`, 'low') +
      num('ADS Time', shown.adsTime * 1000, ref.adsTime * 1000, (x) => `${Math.round(x)} ms`, 'low') +
      num('Close TTK', ttkMs(shown), ttkMs(ref), (x) => `${x} ms`, 'low') +
      num('Range', shown.range1, ref.range1, (x) => `${Math.round(x)} m`, 'high') +
      '</div>';
    wrap.innerHTML = html;
  }

  // ---------------------------------------------------------------- preview
  initPreview() {
    if (this.renderer) { this.resizePreview(); return; }
    const canvas = $('arm-canvas');
    const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.28;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    this.renderer = r;
    this.scene = new THREE.Scene();
    this.scene.environment = studioEnv(r);
    studioLights(this.scene);
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.01, 20);
    this.pivot = new THREE.Group();
    this.scene.add(this.pivot);

    let lastX = 0, lastY = 0;
    canvas.addEventListener('pointerdown', (e) => {
      this.dragging = true; this.autoSpin = false;
      lastX = e.clientX; lastY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      this.rotY += (e.clientX - lastX) * 0.01;
      this.rotX = Math.max(-0.6, Math.min(0.6, this.rotX + (e.clientY - lastY) * 0.006));
      lastX = e.clientX; lastY = e.clientY;
    });
    const end = () => { this.dragging = false; };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    this.resizePreview();
  }

  // A side-on picture of one build with its attachments and camo, for the loadout page.
  shot(build, w = 720, h = 300) {
    this.initPreview(); const r = this.renderer, was = this.build, wasP = this.previewBuild, ratio = r.getPixelRatio(); this.build = build; this.previewBuild = null; this.rebuildModel();
    r.setPixelRatio(1); r.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); this.frameModel(); this.camera.position.z *= 1.04; this.pivot.rotation.set(0.05, -Math.PI / 2 + 0.16, 0); r.render(this.scene, this.camera);
    const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(r.domElement, 0, 0); this.build = was; this.previewBuild = wasP; r.setPixelRatio(ratio); return c.toDataURL('image/webp', 0.9);
  }

  resizePreview() {
    const canvas = $('arm-canvas');
    const w = canvas.parentElement.clientWidth || 400, h = canvas.parentElement.clientHeight || 220;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.frameModel();
  }

  rebuildModel() {
    if (!this.renderer) return;
    if (this.model) { this.pivot.remove(this.model.group); disposeGunModel(this.model); }
    this.model = buildGunModel(GUNS[this.build.id], this.previewBuild || this.build, { arms: false });
    this.model.flash.visible = false;
    if (this.model.laser) this.model.laser.scale.z = 0.12;
    this.model.mag.visible = this.model.magIdleVisible;
    const g = this.model.group;
    // frame the gun itself, not the hidden muzzle flash in front of it
    const flash = this.model.flash, tip = flash.parent;
    tip.remove(flash);
    const bb = new THREE.Box3().setFromObject(g);
    tip.add(flash);
    const c = bb.getCenter(new THREE.Vector3());
    g.position.set(-c.x, -c.y, -c.z);
    this.size = bb.getSize(new THREE.Vector3());
    this.pivot.add(g);
    this.frameModel();
  }

  frameModel() {
    if (!this.size) return;
    const len = Math.max(this.size.z, this.size.y * 1.6, 0.2);
    const fovH = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * this.camera.aspect);
    const dist = Math.max((len * 0.56) / Math.tan(fovH / 2), (this.size.y * 0.8) / Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)));
    this.camera.position.set(0, 0, dist);
    this.camera.lookAt(0, 0, 0);
  }

  loop() {
    if (!this.isOpen) return;
    this.raf = requestAnimationFrame((now) => {
      if (this.limiter.due(now, +this.game.settings.gfxFps)) {
        if (this.autoSpin) this.rotY += Math.min(0.05, (now - (this.lastDraw || now)) / 1000) * 0.36;
        this.lastDraw = now;
        this.pivot.rotation.set(this.rotX, this.rotY + Math.PI / 2, 0);
        this.renderer.render(this.scene, this.camera);
      }
      this.loop();
    });
  }
}

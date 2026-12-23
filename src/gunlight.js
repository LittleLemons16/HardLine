// Light for guns seen up close: a photo studio for the gunsmith, and in a match the
// real place you are standing in. Reflections turn with your view, the sun comes from
// where it is in the sky, shade and nearby lamps count, and the gun shades itself.
import * as THREE from 'three';
import { createSkyMaterial } from './mapkit.js';

const lit = (color, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide });
function bake(renderer, scene, blur) {
  const p = new THREE.PMREMGenerator(renderer), rt = p.fromScene(scene, blur); p.dispose();
  scene.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  return rt;
}
const panel = (scene, w, h, x, y, z, color, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lit(color, k)); m.position.set(x, y, z); m.lookAt(0, 0, 0); scene.add(m); return m; };

// Dark room with soft boxes: long strips draw clean highlights along the barrel.
export function studioEnv(renderer) {
  const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.BoxGeometry(14, 9, 14), new THREE.MeshBasicMaterial({ color: 0x1a1c20, side: THREE.BackSide })));
  panel(s, 9, 1.5, 0, 4, 1.6, 0xfff6e8, 9); panel(s, 7, 0.5, 0, 3.6, -2.8, 0xdfeaff, 7); panel(s, 1.5, 4.6, -5.4, 1, 2.8, 0xd4e2fa, 3.4); panel(s, 1.1, 4.6, 5.6, 0.6, 2.2, 0xffd9b0, 3.8); panel(s, 12, 2.2, 0, 3.4, 5.2, 0xf6f4f0, 2.6); panel(s, 12, 2.4, 0, 1.2, 6.6, 0xf0ede8, 1.05); panel(s, 12, 3, 0, -1.6, 6.6, 0xd2cec8, 0.36); panel(s, 10, 6, 0, -4.2, 0.6, 0x9a9fa8, 0.16);
  return bake(renderer, s, 0.012).texture;
}
export function studioLights(scene, shadows = true) {
  scene.add(new THREE.HemisphereLight(0xdfe8f4, 0x4a443e, 1.1));
  const key = new THREE.DirectionalLight(0xfff0dc, 2.5); key.position.set(0.9, 2.2, 1.7); scene.add(key);
  const rim = new THREE.DirectionalLight(0xc4d6f6, 1.5); rim.position.set(-1.8, 1.1, -1.6); scene.add(rim);
  if (shadows) shade(key, 0.75, 2048);
  return key;
}
function shade(light, half, size) {
  const c = light.shadow.camera; light.castShadow = true; c.left = c.bottom = -half; c.right = c.top = half; c.near = 0.2; c.far = 6; c.updateProjectionMatrix(); light.shadow.mapSize.set(size, size); light.shadow.bias = -0.0012; light.shadow.normalBias = 0.0035; light.shadow.radius = 2.2;
}

// Black steel mirroring a deep blue sky reads as blue paint, so guns see a paler sky.
const greyer = (hex, k) => { const c = new THREE.Color(hex), l = c.r * 0.3 + c.g * 0.59 + c.b * 0.11; return c.lerp(new THREE.Color(l, l, l), k).getHex(); };
// Sky, ground and a rough skyline of the current map, as a gun would mirror them.
function placeEnv(renderer, th) {
  const s = new THREE.Scene(), pale = { ...th, skyTop: greyer(th.skyTop, 0.62), skyMid: greyer(th.skyMid, 0.5), skyBottom: greyer(th.skyBottom ?? th.fog, 0.35) }, sky = new THREE.Mesh(new THREE.SphereGeometry(40, 40, 20), createSkyMaterial(pale, { cloud: (th.cloud ?? 0.5) * 0.8, cloudOpacity: (th.cloudOpacity ?? 0.85) * 0.9, stars: 0, exposureScale: (th.envSkyBoost ?? 1.25) * 1.15 })); s.add(sky);
  const g = new THREE.Mesh(new THREE.CircleGeometry(38, 28), new THREE.MeshBasicMaterial({ color: new THREE.Color(th.envGround ?? th.floorColor ?? 0x7d7468).multiplyScalar(0.34) })); g.rotation.x = -Math.PI / 2; g.position.y = -1.4; s.add(g);
  const wall = new THREE.Color(th.wallColor ?? 0xb0aca2).multiply(new THREE.Color(th.horizon ?? th.fog)); let q = 7;
  const r = () => { q = (q * 16807) % 2147483647; return q / 2147483647; };
  for (let i = 0; i < 17; i++) { const a = i / 17 * Math.PI * 2 + r() * 0.2, d = 13 + r() * 12, h = 3 + r() * 8, m = new THREE.Mesh(new THREE.BoxGeometry(2.4 + r() * 4, h, 3), new THREE.MeshBasicMaterial({ color: wall.clone().multiplyScalar(0.2 + r() * 0.45) })); m.position.set(Math.cos(a) * d, h / 2 - 1.6, Math.sin(a) * d); m.lookAt(0, m.position.y, 0); s.add(m); }
  // a broad soft patch of open sky overhead keeps a clean line of light on top edges
  const top = new THREE.Color(th.skyMid ?? 0xbcd0e4).lerp(new THREE.Color(0xffffff), 0.45); panel(s, 11, 3, 3, 17, 4, top.getHex(), 1.7); panel(s, 3, 9, -15, 7, 5, top.getHex(), 1.2);
  return bake(renderer, s, 0.012);
}

export class GunLight {
  constructor(game, scene) {
    this.game = game; this.scene = scene; this.t = 0; this.sun = 1; this.sky = 1; this.goal = { sun: 1, sky: 1, lamp: 0 }; this.rt = null; this.sunDir = new THREE.Vector3(0, 1, 0);
    this.fill = new THREE.HemisphereLight(0xcfe0f2, 0x4a4036, 0.5); this.key = new THREE.DirectionalLight(0xfff0d8, 2); this.rim = new THREE.DirectionalLight(0x9fbfe8, 0.6); this.lamp = new THREE.DirectionalLight(0xffc890, 0); this.face = new THREE.DirectionalLight(0xf2efe8, 0.5); this.face.position.set(-0.5, 0.9, 1); // from over the shoulder, so the side you see never goes black
    this.rim.position.set(-2.2, 1.1, -1); this.key.target.position.set(0.08, -0.15, -0.55); shade(this.key, 0.8, 1024); this.key.castShadow = false;
    scene.add(this.fill, this.key, this.key.target, this.rim, this.lamp, this.face);
    this.lampDir = new THREE.Vector3(0, 1, 0); this.lampAim = new THREE.Vector3(0, 1, 0); this.lampHue = new THREE.Color(1, 0.8, 0.6); this._q = new THREE.Quaternion(); this._v = new THREE.Vector3(); this._o = new THREE.Vector3(); this._u = new THREE.Vector3(0, 1, 0); this.lamps = [];
  }
  // called with every map: its colours, sun and lamps
  setTheme(th) {
    const old = this.rt; this.rt = placeEnv(this.game.renderer, th); this.scene.environment = this.rt.texture; old?.dispose(); this.th = th;
    this.sunDir.set(...th.sunDir).normalize(); this.key.color.setHex(th.sunColor); this.fill.color.setHex(greyer(th.hemiSky, 0.6)); this.fill.groundColor.setHex(th.hemiGround); this.rim.color.setHex(greyer(th.skyMid ?? 0x9fbfe8, 0.5)).lerp(new THREE.Color(0xcfe2ff), 0.5);
    this.sunPow = Math.min(3.6, th.sunInt * 1.05); this.fillPow = Math.min(2.2, 0.8 + th.hemiInt * 0.45); const c = new THREE.Color(th.horizon ?? th.fog), dark = Math.min(1, Math.max(0, 1 - (c.r * 0.3 + c.g * 0.59 + c.b * 0.11) / 0.2)); this.facePow = 0.45 + dark * 0.9; this.envPow = 1.45 + dark * 1.5; this.lamps = null;
  }
  quality(shadows) { this.key.castShadow = shadows; }
  look(eye) {
    const g = this.game, P = g.physics, w = this.goal; w.sun = P.raycast(eye, this.sunDir, 60) ? 0 : 1; w.sky = P.raycast(eye, this._u, 14) ? 0 : 1;
    if (!this.lamps) { this.lamps = []; g.scene.traverse((o) => { if (o.isPointLight || o.isSpotLight) this.lamps.push(o); }); }
    let best = null, top = 0.05; for (const l of this.lamps) { if (!l.visible || l.intensity < 0.01) continue; l.getWorldPosition(this._v); const d = Math.max(0.6, this._v.distanceTo(eye)); if (l.distance && d > l.distance) continue; const e = l.intensity / (d * d) * (l.distance ? (1 - (d / l.distance) ** 4) ** 2 : 1); if (e > top) { top = e; best = l; } }
    w.lamp = best ? Math.min(2.4, top * 0.9) : 0; if (best) { best.getWorldPosition(this._v); this.lampAim.copy(this._v).sub(eye).normalize(); this.lampHue.copy(best.color); }
  }
  update(dt, camera) {
    if (!this.rt) return; const eye = camera.getWorldPosition(this._o);
    if ((this.t -= dt) <= 0) { this.t = 0.13; this.look(eye); }
    const k = 1 - Math.exp(-dt * 7), w = this.goal; this.sun += (w.sun - this.sun) * k; this.sky += (w.sky - this.sky) * k; this.lamp.intensity += (w.lamp - this.lamp.intensity) * k; this.lamp.color.lerp(this.lampHue, k); this.lampDir.lerp(this.lampAim, k);
    // the world as seen from the camera
    camera.getWorldQuaternion(this._q).invert(); this.scene.environmentRotation.setFromQuaternion(this._q);
    this.key.position.copy(this.sunDir).applyQuaternion(this._q).multiplyScalar(2.6).add(this.key.target.position); this.lamp.position.copy(this.lampDir).applyQuaternion(this._q);
    this.key.intensity = this.sunPow * (0.1 + 0.9 * this.sun); this.fill.position.copy(this._u).applyQuaternion(this._q); this.fill.intensity = this.fillPow * (0.72 + 0.28 * this.sky); this.rim.intensity = 0.55 + 0.35 * this.sky; this.face.intensity = this.facePow * (1.25 - 0.25 * this.sky);
    this.scene.environmentIntensity = this.envPow * (0.66 + 0.34 * this.sky);
  }
}

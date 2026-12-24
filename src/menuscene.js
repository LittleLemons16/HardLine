// What you see behind the menus: your soldier with the gun from your loadout, standing in a
// good-looking corner of the map that is loaded.
import * as THREE from 'three';
import { SoldierRig } from './soldier.js';
import { ZMAPS } from './mapinfo.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), DOWN = V(0, -1, 0), UP = V(0, 1, 0), FAR = 60, DIST = 2.75;
const CALM = { fwd: 0, side: 0, crouch: false, prone: false, climb: 0, slide: false, grounded: true, aiming: false, pitch: 0.02, reload: -1 };

export class MenuScene {
  constructor(game) { this.game = game; this.rig = null; this.map = null; this.t = 0; this.on = false; this.look = V(0, 0, 0); }

  // The place with the longest view behind the soldier, open sky above and the sun in the face. `dist` is how much room
  // the camera needs in front, `wide` how much there must be to either side.
  find(DIST_ = DIST, wide = 0) {
    const g = this.game, P = g.physics, B = g.map.bounds, sun = V(...g.map.theme.sunDir).setY(0).normalize(), pts = g.map.spawnPoints.map((p) => [p.x, p.z]); let best = null;
    const inside = Object.keys(ZMAPS).some((id) => g.mapKey.startsWith(id)); for (let i = 0; i < 26 && !inside; i++) pts.push([((i * 0.618034) % 1 * 1.5 - 0.75) * B.maxX, ((i * 0.7548777) % 1 * 1.5 - 0.75) * B.maxZ]);
    const from = V(0, 0, 0), dir = V(0, 0, 0), clear = (x, y, z, a, d) => { const h = P.raycast(from.set(x, y, z), dir.set(Math.sin(a), 0, Math.cos(a)), d); return h ? h.t : d; };
    for (const [x, z] of pts) {
      const floor = P.raycast(from.set(x, 2.4, z), DOWN, 5); if (floor && floor.point.y > 0.25 || g.map.lake && g.map.lake.reach(x, z) > -1) continue;
      const open = !P.raycast(from.set(x, 2, z), UP, 14); let near = 9; for (let k = 0; k < 8; k++) near = Math.min(near, clear(x, 0.7, z, k * 0.785, 1.2)); if (near < 1.1) continue;
      for (let k = 0; k < 16; k++) {
        const a = k * Math.PI / 8, s = Math.sin(a), c = Math.cos(a); if (clear(x, 1.4, z, a, DIST_ + 0.8) < DIST_ + 0.7 || clear(x, 0.5, z, a, DIST_ + 0.6) < DIST_ + 0.5) continue;
        if (wide && [-1, 1].some((o) => [0.3, 1.2].some((h) => clear(x, h, z, a + o * Math.PI / 2, wide) < wide - 0.05 || clear(x + s, h, z + c, a + o * Math.PI / 2, wide) < wide - 0.05))) continue;
        const cx = x + s * DIST_, cz = z + c * DIST_; let view = 0, tight = 9; for (const o of [-0.5, -0.32, -0.16, 0, 0.16, 0.32, 0.5]) { const d = clear(cx, 1.5, cz, a + Math.PI + o, FAR); view += Math.min(d, 45) * (Math.abs(o) > 0.4 ? 0.5 : 1); tight = Math.min(tight, d); } if (tight < 4) continue;
        const face = s * sun.x + c * sun.z, inward = -(s * x + c * z) / Math.hypot(x, z, 1), score = view + (open !== inside ? 60 : 0) + (face > 0.95 ? 20 : face * 55) - inward * 26; if (!best || score > best.score) best = { score, x, z, a, y: 0 };
      }
    }
    return best;
  }

  // false when this map has no good spot, and the old view from above is used instead
  update(dt) {
    const g = this.game, cam = g.camera; if (this.map !== g.map) { this.map = g.map; this.spot = this.find(); } const p = this.spot; if (!p) { this.hide(); return false; }
    const id = g.settings.primary || 'm4'; if (!this.rig) { this.rig = new SoldierRig('blue', id, { shadows: g.quality.shadows, low: g.quality.mobile }); g.scene.add(this.rig.group); } if (this.rig.gunId !== id) this.rig.setGun(id);
    this.t += dt; const t = this.t, r = this.rig, wide = cam.aspect > 1, s = Math.sin(p.a), c = Math.cos(p.a), sway = Math.sin(t * 0.21) * 0.10, side = wide ? Math.min(0.62, cam.aspect * 0.27) : 0.14;
    r.group.visible = this.on = true; r.group.position.set(p.x, 0, p.z); r.group.rotation.set(0, p.a + Math.PI + 0.42 + Math.sin(t * 0.13) * 0.05, 0); r.update(Math.min(dt, 0.05), CALM);
    // the soldier stands right of the middle, next to the buttons
    const d = wide ? DIST : DIST + 0.4, x = p.x + Math.sin(p.a + sway) * d, z = p.z + Math.cos(p.a + sway) * d; cam.position.set(x, 1.22 + Math.sin(t * 0.17) * 0.04, z); this.look.set(p.x - c * side, wide ? 1.25 : 1.3, p.z + s * side); cam.lookAt(this.look);
    if (cam.fov !== 36) { cam.fov = 36; cam.updateProjectionMatrix(); } const f = g.effects.flash; f.position.set(p.x + s * 2.2 + c * 1.6, 2.3, p.z + c * 2.2 - s * 1.6); f.color.setHex(0xffe6c4); f.distance = 9; f.intensity = 7; return true;
  }
  hide() { if (!this.on) return; this.on = false; this.rig.group.visible = false; this.game.effects.flash.intensity = 0; }
}

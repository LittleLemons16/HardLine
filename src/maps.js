// Map registry. Every map is symmetric-ish along Z: the blue team starts
// on the +Z end, the red team on the -Z end.
import * as THREE from 'three';
import { buildCity, buildAirbase, buildFoundry } from './maps_big.js';
import { MapBuilder, CONT_H, CONT_W, CONT_L } from './mapkit.js';

const PALETTE = [0x8a3324, 0x2d4f7c, 0x3d6b3a, 0xb5651d, 0x6f7378, 0x2f6f6f, 0xa8862b, 0x5a2e4a];
const zr = (s, a, b) => [Math.min(s * a, s * b), Math.max(s * a, s * b)];
// side names facing the map centre (inner) and the team's base (outer)
const inner = (s) => (s > 0 ? 'n' : 's');
const outer = (s) => (s > 0 ? 's' : 'n');

// ------------------------------------------------------------------ DRY DOCK
function buildDock(k) {
  // painted lane markings
  const addLine = (x, z, w, d, rz = 0) => {
    const g = new THREE.PlaneGeometry(w, d);
    if (rz) g.rotateZ(rz);
    g.rotateX(-Math.PI / 2);
    g.translate(x, 0.012, z);
    k.deco(g, 'line');
  };
  for (const sx of [-1, 1]) { addLine(sx * 10.2, 0, 0.18, 62); addLine(sx * 13.9, 0, 0.18, 62); }
  for (const sz of [-1, 1]) {
    addLine(0, sz * 31.5, 58, 0.25);
    for (let i = -5; i <= 5; i++) addLine(i * 2.6, sz * 33.6, 0.5, 3.5, 0.6);
  }

  k.perimeter(6, 'concrete');
  k.solid(-3, 0, -3, 3, 1.0, 3, 'concrete', 'platform');
  k.ramp(-2, 2, 3, 6, 'z', 1.0, 0);
  k.ramp(-2, 2, -6, -3, 'z', 0, 1.0);

  // east compound
  const CH = 3.0;
  k.solid(16, 0, -7, 16.3, CH, -2.2, 'concrete');
  k.solid(16, 0, 2.2, 16.3, CH, 7, 'concrete');
  k.solid(27.7, 0, -7, 28, CH, -2, 'concrete');
  k.solid(27.7, 0, -2, 28, 1.1, 2, 'concrete', 'barrier');
  k.solid(27.7, 0, 2, 28, CH, 7, 'concrete');
  for (const s of [-1, 1]) {
    const z0 = s > 0 ? 6.7 : -7, z1 = s > 0 ? 7 : -6.7;
    k.solid(16, 0, z0, 20, CH, z1, 'concrete');
    k.solid(23, 0, z0, 28, CH, z1, 'concrete');
  }
  k.barrier(22, 0, false, 2.6, 1.1, 0.6);

  for (const s of [-1, 1]) {
    k.barrier(-5.5, s * 11, true);
    k.barrier(5.5, s * 15, true);
    k.barrier(0, s * 21, true);
    k.barrier(0, s * 28, true, 5, 1.2);
    k.barrier(21.5, s * 14, true);
    k.barrier(-20, s * 34, true);
    k.barrier(20, s * 34, true);
    k.solid(-29.2, 0, s * 6 - 0.6, -28, 4, s * 6 + 0.6, 'concrete', 'pillar');
    k.solid(28, 0, s * 13 - 0.6, 29.2, 4, s * 13 + 0.6, 'concrete', 'pillar');
  }
  k.ramp(-25.22, -22.78, 3.03, 9.03, 'z', CONT_H, 0);
  k.ramp(-25.22, -22.78, -9.03, -3.03, 'z', 0, CONT_H);

  for (const s of [-1, 1]) {
    const ci = s > 0 ? 0 : 3;
    for (const sx of [-1, 1]) {
      k.container(sx * 12, 0, s * 28, false, PALETTE[(ci + 1) % 8]);
      k.container(sx * 12, CONT_H, s * 28, false, PALETTE[(ci + 4) % 8]);
      k.container(sx * 12, 0, s * 21.94, false, PALETTE[(ci + 2 + (sx > 0 ? 1 : 0)) % 8]);
      k.container(sx * 12, 0, s * 8, false, PALETTE[(ci + 5) % 8]);
    }
    k.container(-21, 0, s * 17, true, PALETTE[(ci + 6) % 8]);
    k.container(22, 0, s * 27, true, PALETTE[(ci + 7) % 8]);
  }
  k.container(-24, 0, 0, false, PALETTE[0]);

  for (const s of [-1, 1]) {
    k.crate(-16, s * 4); k.crate(-28.5, s * 12); k.crate(-17.5, s * 27); k.crate(-17.5, s * 27, 1.2, 1.2);
    k.crate(-27, s * 26, 1.4); k.crate(6.5, s * 5); k.crate(-7, s * 18); k.crate(26.5, s * 18, 1.4);
    k.crate(17.5, s * 21); k.crate(-8, s * 35); k.crate(8, s * 35, 1.4); k.crate(26.5, s * 34);
  }
  k.crate(24.5, -4, 1.2); k.crate(19.5, 4, 1.2); k.crate(19.5, 4, 0.8, 1.2);

  for (const s of [-1, 1]) {
    k.barrel(-9.5, s * 13.5); k.barrel(8.5, s * 2); k.barrel(-19, s * 9.5);
    k.barrel(25.5, s * 11); k.barrel(3.5, s * 25); k.barrel(26.5, s * 5.5);
  }

  // scenery: gantry cranes, stacked containers beyond the walls, flood lights
  const crane = (x, z, rot) => {
    const parts = [];
    for (const dx of [-3, 3]) for (const dz of [-3, 3]) parts.push(new THREE.BoxGeometry(0.8, 28, 0.8).translate(dx, 14, dz));
    parts.push(new THREE.BoxGeometry(8, 1.5, 8).translate(0, 28, 0));
    parts.push(new THREE.BoxGeometry(1.4, 1.4, 44).translate(0, 30, -10));
    parts.push(new THREE.BoxGeometry(3, 3, 3).translate(0, 28.5, 6));
    for (const p of parts) { p.rotateY(rot); p.translate(x, 0, z); k.deco(p, 'paint'); }
  };
  crane(-55, 10, 0.3); crane(58, -25, -0.5); crane(10, 72, 1.4);
  for (let i = 0; i < 26; i++) {
    const ang = (i / 26) * Math.PI * 2;
    const r = 70 + Math.random() * 30;
    const x = Math.cos(ang) * r, z = Math.sin(ang) * r * 1.15;
    const stack = 1 + Math.floor(Math.random() * 3);
    for (let n = 0; n < stack; n++) k.deco(new THREE.BoxGeometry(CONT_W * 4, CONT_H, CONT_L).rotateY(ang).translate(x, CONT_H / 2 + n * CONT_H, z), 'steel');
  }
  for (const s of [-1, 1]) for (const xx of [-20, 0, 20]) {
    k.decoBox(0.3, 6, 0.3, xx, 9, s * 40.5, 'steel');
    k.decoBox(1.6, 0.5, 0.6, xx, 12, s * 40.3, 'steel');
  }

  for (const s of [-1, 1]) {
    for (const [x, z] of [[-24, 37], [-4, 37.5], [5, 37], [24, 37.5], [0, 33], [-27, 21], [27.5, 24], [-15.5, 13], [17, 10.5], [22, 3.5], [-18.5, 1], [0, 15], [-4, 25], [8, 23]]) k.spawn(x, s * z);
  }
}

// ------------------------------------------------------------------ OUTPOST
function buildOutpost(k) {
  k.perimeter(5, 'wall');
  // battlement caps on the perimeter (visual)
  for (const s of [-1, 1]) for (let x = -30; x <= 30; x += 3) k.decoBox(1.4, 0.6, 1.1, x, 5.3, s * 36.5, 'trim');

  // plaza: well + market stalls
  k.solid(-0.9, 0, -0.9, 0.9, 1.0, 0.9, 'trim', 'barrier');
  k.decoBox(0.12, 1.6, 0.12, -0.8, 1.8, 0, 'bark');
  k.decoBox(0.12, 1.6, 0.12, 0.8, 1.8, 0, 'bark');
  k.decoBox(1.8, 0.12, 0.12, 0, 2.6, 0, 'bark');
  for (const s of [-1, 1]) {
    k.canopy(-6, s * 5, 3.6, 2.6, 2.5, s > 0 ? 0 : 1);
    k.crate(-6.7, s * 5, 1.0); k.crate(-5.4, s * 5.3, 0.8);
    k.canopy(7, s * 3, 3.2, 2.4, 2.4, s > 0 ? 2 : 3);
    k.crate(7, s * 3.2, 0.9);
  }

  for (const s of [-1, 1]) {
    // big two-room house (west)
    const H = 3.4;
    k.room(-20, s * 14, 11, 8, {
      h: H, thick: 0.35,
      doors: {
        e: [{ at: 0 }],
        [inner(s)]: [{ at: -2.8, type: 'window', w: 1.8 }, { at: 2.6 }],
        [outer(s)]: [{ at: -3, type: 'window', w: 2 }],
        w: [{ at: 0, type: 'window', w: 1.6 }]
      }
    });
    const [zA, zB] = zr(s, 10.2, 17.8);
    k.wall(-20, zA, -20, zB, { h: H, thick: 0.3, gaps: [{ at: 3.8, w: 2.4 }] });
    k.crate(-23.5, s * 16.5, 1.0); k.crate(-15.8, s * 16.5, 0.9);

    // east house
    k.room(19, s * 16, 9, 8, {
      h: H, thick: 0.35,
      doors: {
        w: [{ at: 0 }],
        [inner(s)]: [{ at: 1.5, type: 'window', w: 2 }],
        e: [{ at: s * 1.5 }],
        [outer(s)]: [{ at: -1.5, type: 'window', w: 1.8 }]
      }
    });
    k.solid(20.5, 0, Math.min(s * 18.6, s * 19.4), 22.5, 0.9, Math.max(s * 18.6, s * 19.4), 'wood', 'barrier');

    // climbable rooftop block with ramp stairs
    const [rz0, rz1] = zr(s, 18, 24);
    k.solid(2, 0, rz0, 9, 2.6, rz1, 'wall', 'platform');
    k.solid(2, 2.6, rz0, 9, 3.2, rz0 + 0.3, 'trim', 'parapet', { minimap: false });
    k.solid(2, 2.6, rz1 - 0.3, 9, 3.2, rz1, 'trim', 'parapet', { minimap: false });
    k.solid(8.7, 2.6, rz0, 9, 3.2, rz1, 'trim', 'parapet', { minimap: false });
    const [qz0, qz1] = zr(s, 18.3, 21.3);
    k.ramp(-3, 2, qz0, qz1, 'x', 0, 2.6);
    k.crate(6.5, s * 21, 0.9, 2.6);

    // low mud walls and alley cover
    k.barrier(-8, s * 13, true, 4, 1.1, 0.5, 'trim');
    k.barrier(11, s * 9.5, false, 3, 1.1, 0.5, 'trim');
    k.barrier(26, s * 5, true, 3.5, 1.1, 0.5, 'trim');
    k.barrier(0, s * 30, true, 5, 1.2, 0.6, 'trim');
    k.barrier(-27, s * 28, true, 3, 1.1, 0.5, 'trim');
    k.barrier(20, s * 28.5, true, 4, 1.1, 0.5, 'trim');
    k.barrier(-12, s * 22, false, 3, 1.1, 0.5, 'trim');
    k.wall(-30, s * 3.2, -25, s * 3.2, { h: 3, thick: 0.4, gaps: [{ at: 2.5, w: 1.6, type: 'window' }] });

    k.container(-4, 0, s * 27, true, s > 0 ? 0xb5651d : 0x8a3324);
    k.tree(-10, s * 25.5, 'palm', 1);
    k.tree(27, s * 31, 'palm', 0.9);
    k.tree(-28, s * 9, 'palm', 1.1);
    k.tree(12.5, s * 5, 'palm', 0.85);

    k.barrel(-12, s * 8.5); k.barrel(9.5, s * 13); k.barrel(24.5, s * 23.5);
  }

  // burnt-out truck in the east lane
  k.solid(24.8, 0, -3, 27.2, 1.5, 1.4, 'steel', 'vehicle');
  k.solid(24.8, 0, 1.4, 27.2, 2.3, 3.6, 'paint', 'vehicle');
  for (const z of [-2, 0.5, 2.8]) for (const x of [24.7, 27.3]) {
    const w = new THREE.CylinderGeometry(0.45, 0.45, 0.3, 12);
    w.rotateZ(Math.PI / 2); w.translate(x, 0.45, z);
    k.deco(w, 'rubber');
  }

  // scenery: dunes, distant compounds and a minaret
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2, r = 80 + Math.random() * 40;
    const g = new THREE.SphereGeometry(18 + Math.random() * 18, 10, 6);
    g.scale(1.6, 0.35, 1);
    g.rotateY(a);
    g.translate(Math.cos(a) * r, -2, Math.sin(a) * r * 1.1);
    k.deco(g, 'far');
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + 0.2, r = 46 + Math.random() * 16;
    const w = 6 + Math.random() * 8, h = 3 + Math.random() * 5;
    k.decoBox(w, h, w * 0.8, Math.cos(a) * r, h / 2, Math.sin(a) * r * 1.15, 'wall', a);
  }
  const tower = new THREE.CylinderGeometry(1.6, 2, 22, 10); tower.translate(-50, 11, 30); k.deco(tower, 'wall');
  const dome = new THREE.SphereGeometry(2.2, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2); dome.translate(-50, 22, 30); k.deco(dome, 'trim');

  for (const [x, z] of [[-26, 33], [-14, 33], [-2, 33.5], [10, 33], [22, 33.5], [28.5, 25], [-22, 26], [14, 25], [-8, 18], [25.6, 11], [-21, 4], [16, 2.5]]) k.spawnPair(x, z);
}

// ------------------------------------------------------------------ KILLHOUSE
function buildKillhouse(k) {
  k.perimeter(5, 'concrete');
  const H = 3.2, t = 0.25;
  const o = { h: H, thick: t, key: 'wall' };

  // central shoot house: 4 rooms around an open crossing
  k.wall(-12, -10, 12, -10, { ...o, gaps: [{ at: 6, w: 2.4 }, { at: 18, w: 2.4 }, { at: 2, w: 1.6, type: 'window' }, { at: 22, w: 1.6, type: 'window' }] });
  k.wall(-12, 10, 12, 10, { ...o, gaps: [{ at: 6, w: 2.4 }, { at: 18, w: 2.4 }, { at: 2, w: 1.6, type: 'window' }, { at: 22, w: 1.6, type: 'window' }] });
  k.wall(-12, -9.875, -12, 9.875, { ...o, gaps: [{ at: 4.875, w: 2.4 }, { at: 14.875, w: 2.4 }] });
  k.wall(12, -9.875, 12, 9.875, { ...o, gaps: [{ at: 4.875, w: 2.4 }, { at: 14.875, w: 2.4 }] });
  k.wall(-11.875, 0, -2, 0, { ...o, gaps: [{ at: 4.9, w: 2.4 }] });
  k.wall(2, 0, 11.875, 0, { ...o, gaps: [{ at: 4.9, w: 2.4 }] });
  k.wall(0, -9.875, 0, -2, { ...o, gaps: [{ at: 3.9, w: 2.4 }] });
  k.wall(0, 2, 0, 9.875, { ...o, gaps: [{ at: 3.9, w: 2.4 }] });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    k.crate(sx * 9.5, sz * 7.5, 1.0);
    k.barrier(sx * 5, sz * 4, true, 2, 0.95, 0.8, 'wood');
  }
  k.crate(-9.5, -6.5, 0.7, 0);
  k.solid(-1, 0, -1, 1, 1.0, 1, 'wood', 'barrier');

  for (const s of [-1, 1]) {
    // roofed huts
    k.room(-16, s * 18, 6, 6, { h: H, thick: t, roof: true, roofKey: 'metal', doors: { e: [{ at: 0 }], [inner(s)]: [{ at: -1, type: 'window', w: 1.6 }] } });
    k.room(16, s * 18, 6, 6, { h: H, thick: t, roof: true, roofKey: 'metal', doors: { w: [{ at: 0 }], [inner(s)]: [{ at: 1, w: 2.4 }] } });

    // watch tower with ramp and railing
    const [pz0, pz1] = zr(s, 19, 23);
    k.solid(-2, 0, pz0, 2, 2.6, pz1, 'wood', 'platform');
    const far = s > 0 ? pz1 - 0.15 : pz0;
    k.solid(-2, 2.6, far, 2, 3.5, far + 0.15, 'wood', 'railing', { minimap: false });
    k.solid(-2, 2.6, pz0, -1.85, 3.5, pz1, 'wood', 'railing', { minimap: false });
    k.solid(1.85, 2.6, pz0, 2, 3.5, pz1, 'wood', 'railing', { minimap: false });
    if (s > 0) k.ramp(-1.5, 1.5, 15, 19, 'z', 0, 2.6); else k.ramp(-1.5, 1.5, -19, -15, 'z', 2.6, 0);
    for (const px of [-1.9, 1.9]) k.decoBox(0.15, 2.4, 0.15, px, 4.7, (pz0 + pz1) / 2 + s * 1.8, 'bark');
    k.decoBox(4.4, 0.15, 4.4, 0, 5.9, (pz0 + pz1) / 2, 'metal');

    // tyre stacks
    for (const [x, z] of [[-7, 14.5], [7.5, 15], [-19, 10.5], [19.5, 11], [-10.5, 26]]) {
      const zz = s * z;
      k.physics.addBox(x - 0.6, 0, zz - 0.6, x + 0.6, 1.05, zz + 0.6, { type: 'tyres' });
      k.rects.push({ minX: x - 0.6, minZ: zz - 0.6, maxX: x + 0.6, maxZ: zz + 0.6, h: 1.05, type: 'crate' });
      for (let i = 0; i < 4; i++) {
        const tg = new THREE.TorusGeometry(0.42, 0.17, 6, 14);
        tg.rotateX(Math.PI / 2); tg.translate(x, 0.17 + i * 0.24, zz);
        k.deco(tg, 'rubber');
      }
    }
    // plywood barricades
    k.barrier(-8, s * 22, true, 3, 1.3, 0.2, 'wall');
    k.barrier(8, s * 13, true, 3, 1.3, 0.2, 'wall');
    k.barrier(-19.5, s * 25, true, 3, 1.3, 0.2, 'wall');
    k.barrier(19.5, s * 24, false, 3, 1.3, 0.2, 'wall');
    k.container(9, 0, s * 22.5, true, s > 0 ? 0x3d6b3a : 0x2d4f7c);
    k.barrel(-14, s * 12.5); k.barrel(4.5, s * 12);
    // side lanes
    k.pillar(15, s * 6, 0.8, 3, 'concrete');
    k.pillar(-15, s * 6, 0.8, 3, 'concrete');
    k.crate(-19.5, s * 4, 1.2); k.crate(-19.5, s * 4, 0.8, 1.2);
    k.crate(19.5, -s * 4, 1.2);
  }
  k.barrier(-17, 0, false, 3, 1.2, 0.6);
  k.barrier(17, 0, false, 3, 1.2, 0.6);

  // target stands (visual)
  for (const [x, z] of [[-6, -5], [6, 5], [-6, 6], [6, -6]]) {
    k.decoBox(0.5, 0.8, 0.04, x, 1.2, z, 'cloth0');
    k.decoBox(0.05, 0.8, 0.05, x, 0.4, z, 'bark');
  }
  // scenery: flood light towers, fence, bleachers, tree line
  for (const [x, z] of [[-26, -31], [26, -31], [-26, 31], [26, 31]]) {
    k.decoBox(0.4, 14, 0.4, x, 7, z, 'steel');
    k.decoBox(2.4, 1.2, 0.5, x, 14.2, z, 'steel');
  }
  for (let i = 0; i < 5; i++) k.decoBox(10, 0.5, 1.2, -40 - i * 0.9, 0.25 + i * 0.5, 0, 'steel', Math.PI / 2);
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2, r = 55 + Math.random() * 25;
    k.tree(Math.cos(a) * r, Math.sin(a) * r * 1.2, 'pine', 0.9 + Math.random() * 0.6, false);
  }

  for (const [x, z] of [[-18, 26], [-6, 26], [6, 26.5], [18, 27], [-5, 17], [12, 11.5], [-19, 14], [20, 15]]) k.spawnPair(x, z);
}

// ------------------------------------------------------------------ WHITEOUT
function buildWhiteout(k) {
  k.perimeter(6, 'concrete');
  // rail tracks
  for (const tx of [-6, 6]) {
    for (const dx of [-0.72, 0.72]) k.decoBox(0.08, 0.14, 80, tx + dx, 0.07, 0, 'steel');
    for (let z = -39.5; z <= 39.5; z += 0.9) k.decoBox(2.2, 0.08, 0.24, tx, 0.04, z, 'bark');
  }
  k.container(-6, 0, 11, false, 0x7a2e22, 2, 1.15);
  k.container(-6, 0, -11, false, 0x2d4f7c, 2, 1.15);
  k.container(6, 0, 0, false, 0x5a6670, 2, 1.15);
  k.container(6, 0, 26, false, 0x3d6b3a, 2, 1.15);
  k.container(6, 0, -26, false, 0xa8862b, 2, 1.15);

  // station platform with shelter
  k.solid(-2, 0, -14, 2, 0.9, 14, 'concrete', 'platform');
  k.ramp(-2, 2, 14, 17, 'z', 0.9, 0);
  k.ramp(-2, 2, -17, -14, 'z', 0, 0.9);
  k.solid(-2.2, 3.6, -5, 2.2, 3.85, 5, 'metal', 'roof', { minimap: false });
  for (const z of [-4.6, 4.6]) for (const x of [-1.7, 1.7]) k.pillar(x, z, 0.2, 3.6, 'steel');
  for (const z of [-11, 11]) k.pillar(0, z, 0.22, 4.6, 'steel');
  k.barrier(0, 8, true, 2.2, 0.9 + 0.9, 0.5, 'wood');
  k.barrier(0, -8, true, 2.2, 0.9 + 0.9, 0.5, 'wood');

  // warehouse (west)
  const wo = { h: 5, thick: 0.3, key: 'metal', lintel: 3.4 };
  k.wall(-14, -12, -14, 12, { ...wo, gaps: [{ at: 6, w: 3.2 }, { at: 18, w: 3.2 }, { at: 12, w: 2, type: 'window' }] });
  k.wall(-28, -12, -14, -12, { ...wo, gaps: [{ at: 7, w: 3 }] });
  k.wall(-28, 12, -14, 12, { ...wo, gaps: [{ at: 7, w: 3 }] });
  k.wall(-28, -11.85, -28, 11.85, { ...wo, gaps: [{ at: 11.85, w: 2.4 }] });
  k.solid(-28.4, 5, -12.4, -13.6, 5.3, 12.4, 'metal', 'roof', { minimap: false });
  for (const s of [-1, 1]) {
    k.solid(-25.5, 0, Math.min(s * 3, s * 8.5), -24.5, 2.2, Math.max(s * 3, s * 8.5), 'steel', 'rack');
    k.solid(-20.5, 0, Math.min(s * 3, s * 8.5), -19.5, 2.2, Math.max(s * 3, s * 8.5), 'steel', 'rack');
    k.crate(-17, s * 9, 1.2); k.crate(-17, s * 9, 0.9, 1.2); k.crate(-22.5, s * 10.5, 1.0);
  }
  k.crate(-22, 0, 1.3);

  for (const s of [-1, 1]) {
    // fuel tanks
    const tz = s * 9;
    k.physics.addBox(20.4, 0, tz - 1.6, 23.6, 4.2, tz + 1.6, { type: 'tank' });
    k.rects.push({ minX: 20.1, minZ: tz - 1.9, maxX: 23.9, maxZ: tz + 1.9, h: 4.2, type: 'container' });
    const tank = new THREE.CylinderGeometry(1.95, 1.95, 4.2, 16); tank.translate(22, 2.1, tz); k.deco(tank, 'snow');
    // control shed
    k.room(23, s * 26, 7, 6, { h: 3.2, thick: 0.3, key: 'concrete', roof: true, roofKey: 'metal', doors: { w: [{ at: 0 }], [inner(s)]: [{ at: 1.5, type: 'window', w: 1.8 }] } });
    // flatcar with cargo
    k.solid(-7.3, 0, Math.min(s * 25, s * 35), -4.7, 1.1, Math.max(s * 25, s * 35), 'steel', 'vehicle');
    k.crate(-6, s * 27, 1.1, 1.1); k.crate(-6, s * 31.5, 1.3, 1.1);
    // snow banks
    k.barrier(-12, s * 21, true, 4, 1.0, 1.2, 'snow');
    k.barrier(14, s * 15, false, 4, 1.0, 1.2, 'snow');
    k.barrier(0, s * 24, true, 5, 1.1, 1.2, 'snow');
    k.barrier(-19, s * 30, true, 4, 1.0, 1.2, 'snow');
    k.barrier(15, s * 33, true, 4, 1.0, 1.2, 'snow');
    k.barrier(27, s * 3, false, 3, 1.0, 1.0, 'snow');
    k.tree(-25, s * 21, 'pine', 0.6);
    k.tree(27.5, s * 17, 'pine', 0.55);
    k.tree(-11, s * 34, 'pine', 0.55);
    k.barrel(10, s * 12); k.barrel(-16, s * 16); k.barrel(17.5, s * 21.5);
  }
  k.barrel(-10, 2.5);

  // scenery: mountains and a pine forest
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2, r = 150 + Math.random() * 60;
    const c = new THREE.ConeGeometry(40 + Math.random() * 30, 50 + Math.random() * 40, 7);
    c.translate(Math.cos(a) * r, 20, Math.sin(a) * r);
    k.deco(c, 'far');
  }
  for (let i = 0; i < 60; i++) {
    const a = Math.random() * Math.PI * 2, r = 48 + Math.random() * 35;
    k.tree(Math.cos(a) * r, Math.sin(a) * r * 1.2, 'pine', 0.9 + Math.random() * 0.7, false);
  }

  for (const [x, z] of [[-24, 37], [-12, 37], [0, 37.5], [12, 37], [24, 37.5], [-20, 26], [14, 29], [3.5, 20], [18, 14], [-10, 5], [12, -2.5]]) k.spawnPair(x, z);
}

export const MAPS = {
  dock: {
    id: 'dock', name: 'Dry Dock', desc: 'Three-lane container yard', halfW: 30, halfD: 40,
    theme: {
      skyTop: 0x5d7fa3, skyMid: 0xc9b99b, skyBottom: 0x8f8576, fog: 0xb9b2a2, fogNear: 60, fogFar: 230,
      hemiSky: 0xd2deec, hemiGround: 0x6b604f, hemiInt: 1.25, sunColor: 0xfff0d6, sunInt: 2.6, sunDir: [0.5, 0.75, -0.6],
      exposure: 1.05, envInt: 0.35, wallTex: 'concrete', floorTex: 'asphalt', floorTile: 13.3
    },
    build: buildDock
  },
  outpost: {
    id: 'outpost', name: 'Outpost', desc: 'Sun-baked desert village', halfW: 32, halfD: 36,
    theme: {
      skyTop: 0x6f9cc8, skyMid: 0xf0d3a4, skyBottom: 0xc6a47a, fog: 0xe0c9a4, fogNear: 45, fogFar: 190, haze: 0.3,
      hemiSky: 0xf2e6d2, hemiGround: 0x8a6a48, hemiInt: 1.3, sunColor: 0xffe0b0, sunInt: 3.0, sunDir: [-0.55, 0.8, 0.4],
      exposure: 1.0, envInt: 0.35, wallTex: 'adobe', wallColor: 0xe8d4b4, trimColor: 0xb89870, floorTex: 'sand', floorTile: 10,
      farColor: 0xc8a676, foliageColor: 0x5f7a3a, crateColor: 0xd8c0a0, cloth: [0xa83a2a, 0x2a5a8a, 0xc79a2a, 0x3a7a5a], weather: 'dust'
    },
    build: buildOutpost
  },
  killhouse: {
    id: 'killhouse', name: 'Killhouse', desc: 'Close-quarters plywood training facility', halfW: 22, halfD: 28,
    theme: {
      skyTop: 0x7e8a98, skyMid: 0xb4b8bd, skyBottom: 0x707274, fog: 0x9da3a8, fogNear: 40, fogFar: 160, haze: 0.5, sunGlow: 0.3,
      hemiSky: 0xdfe4ea, hemiGround: 0x5a554e, hemiInt: 1.55, sunColor: 0xe8ecf2, sunInt: 1.9, sunDir: [0.3, 0.85, 0.35],
      exposure: 1.1, envInt: 0.45, wallTex: 'plywood', wallColor: 0xffffff, floorTex: 'dirt', floorTile: 9, foliageColor: 0x34482c, metalColor: 0x8e969c
    },
    build: buildKillhouse
  },
  whiteout: {
    id: 'whiteout', name: 'Whiteout', desc: 'Snowbound rail depot', halfW: 30, halfD: 40,
    theme: {
      skyTop: 0x9fb0c4, skyMid: 0xdfe6ee, skyBottom: 0xc8d0d8, fog: 0xd6dee7, fogNear: 22, fogFar: 135, haze: 0.6, sunGlow: 0.5,
      hemiSky: 0xe6eefa, hemiGround: 0x8f99a5, hemiInt: 1.6, sunColor: 0xf0f6ff, sunInt: 1.8, sunDir: [-0.4, 0.55, 0.6],
      exposure: 1.0, envInt: 0.45, wallTex: 'concrete', wallColor: 0xd8dde2, floorTex: 'snow', floorTile: 11, metalColor: 0x8fa3b8,
      farColor: 0xe8eef4, foliageColor: 0x2f4a38, weather: 'snow'
    },
    build: buildWhiteout
  }
};

MAPS.city = {
  id: 'city', name: 'Midtown', desc: 'Large · city blocks, plaza and rooftops', halfW: 70, halfD: 90, large: true,
  theme: {
    skyTop: 0x5f86b0, skyMid: 0xd9d0bd, skyBottom: 0x9a9384, fog: 0xc7c4b8, fogNear: 90, fogFar: 300, haze: 0.2,
    hemiSky: 0xdbe6f2, hemiGround: 0x6d665a, hemiInt: 1.3, sunColor: 0xfff0d2, sunInt: 2.7, sunDir: [0.45, 0.7, -0.5],
    exposure: 1.05, envInt: 0.35, wallTex: 'concrete', floorTex: 'asphalt', floorTile: 13.3, floorColor: 0x9a9a98, farColor: 0x7f8794, crateColor: 0xd0b890
  },
  build: buildCity
};
MAPS.airbase = {
  id: 'airbase', name: 'Airbase', desc: 'Large · hangars, runway and control tower', halfW: 80, halfD: 95, large: true,
  theme: {
    skyTop: 0x4f86c2, skyMid: 0xe8dcc0, skyBottom: 0xb09c78, fog: 0xdccfb2, fogNear: 100, fogFar: 330, haze: 0.3,
    hemiSky: 0xe4eef8, hemiGround: 0x8a7a5a, hemiInt: 1.3, sunColor: 0xffe8c0, sunInt: 3.0, sunDir: [-0.5, 0.78, 0.35],
    exposure: 1.02, envInt: 0.35, wallTex: 'concrete', floorTex: 'sand', floorTile: 11, farColor: 0xbba67a, weather: 'dust'
  },
  build: buildAirbase
};
MAPS.foundry = {
  id: 'foundry', name: 'Foundry', desc: 'Large · factory hall, silos and rail yard', halfW: 65, halfD: 85, large: true,
  theme: {
    skyTop: 0x6b7480, skyMid: 0xc0b49f, skyBottom: 0x7d7468, fog: 0xa59d90, fogNear: 70, fogFar: 260, haze: 0.45, sunGlow: 0.5,
    hemiSky: 0xc9d0d8, hemiGround: 0x5a5148, hemiInt: 1.35, sunColor: 0xffd9a8, sunInt: 2.3, sunDir: [0.55, 0.5, -0.4],
    exposure: 1.05, envInt: 0.4, wallTex: 'concrete', floorTex: 'asphalt', floorTile: 12, floorColor: 0x8a8782, farColor: 0x6d7076, metalColor: 0x8a929a
  },
  build: buildFoundry
};

export const MAP_ORDER = ['dock', 'outpost', 'killhouse', 'city', 'whiteout', 'foundry', 'airbase'];

export function buildMap(id, scene, physics, quality) {
  const def = MAPS[id] || MAPS.dock;
  const k = new MapBuilder(scene, physics, quality, def);
  k.buildSky();
  k.buildFloor();
  def.build(k);
  return k.finish();
}

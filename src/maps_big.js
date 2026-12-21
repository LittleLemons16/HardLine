// Large maps: a city district, an airbase and a foundry. Shared prop helpers
// keep the builders short; everything is axis-aligned so bots can navigate it.
import * as THREE from 'three';
import { TEX, normalOf, roughOf } from './mapkit.js';

const std = (o) => new THREE.MeshStandardMaterial(o);
// Extruded shapes arrive non-indexed; give them an index so they merge with the
// indexed box / cylinder / sphere geometry in the builder's deco buffers.
const indexed = (g) => {
  if (!g.index) {
    const n = g.attributes.position.count, a = new Uint32Array(n);
    for (let i = 0; i < n; i++) a[i] = i;
    g.setIndex(new THREE.BufferAttribute(a, 1));
  }
  return g;
};

export function mats(k) {
  const cn = normalOf('concrete'), cr = roughOf('concrete');
  const tint = (key, color, rough = 0.9, metal = 0.02) => k.mat(key, std({ map: TEX.concrete(), normalMap: cn, roughnessMap: cr, roughness: rough, metalness: metal, color, envMapIntensity: 0.6 }));
  tint('brick', 0xb86c54); tint('stucco', 0xe9e1cf); tint('slate', 0x828c9a); tint('sandstone', 0xd9c7a0);
  tint('olive', 0x6b7450, 0.78, 0.18); tint('oliveDark', 0x4a5238, 0.8, 0.18); tint('hangar', 0x9ca9b4, 0.55, 0.5); tint('rust', 0x9c5834, 0.7, 0.4);
  k.mat('sand', std({ map: TEX.sand(), normalMap: normalOf('sand'), roughnessMap: roughOf('sand'), color: 0xe0cfa8, roughness: 0.95, envMapIntensity: 0.4 }));
  k.mat('glass', std({ color: 0x101c26, roughness: 0.05, metalness: 0.92, envMapIntensity: 1.8 }));
  k.mat('glassDark', std({ color: 0x0a1116, roughness: 0.04, metalness: 0.86, transparent: true, opacity: 0.86, envMapIntensity: 2.0 }));
  k.mat('canopy', new THREE.MeshPhysicalMaterial({ color: 0x3a2c18, roughness: 0.06, metalness: 0.75, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.9 }));
  k.mat('tire', std({ map: TEX.tire(), normalMap: normalOf('tire', 1.1), roughnessMap: roughOf('tire'), color: 0xffffff, roughness: 0.95, metalness: 0, envMapIntensity: 0.45 }));
  k.mat('rim', std({ color: 0xaeb4ba, roughness: 0.32, metalness: 0.88, envMapIntensity: 1.35 }));
  k.mat('chrome', std({ color: 0xd4d8dd, roughness: 0.12, metalness: 1, envMapIntensity: 1.7 }));
  k.mat('trimDark', std({ color: 0x17191c, roughness: 0.62, metalness: 0.25, envMapIntensity: 0.9 }));
  k.mat('plate', std({ color: 0xd9d6c8, roughness: 0.55, metalness: 0.1, envMapIntensity: 0.8 }));
  ['carA', 'carB', 'carC', 'carD', 'carE'].forEach((n, i) => {
    k.mat(n, new THREE.MeshPhysicalMaterial({ color: [0xa82626, 0x25509a, 0xa9adb2, 0x33363a, 0xc79c24][i], roughness: 0.34, metalness: 0.6, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.3 }));
  });
  k.mat('jet', std({ map: TEX.jet(), normalMap: normalOf('jet', 0.95), roughnessMap: roughOf('jet'), color: 0xffffff, roughness: 0.55, metalness: 0.62, envMapIntensity: 1.25 }));
  k.mat('jetDark', std({ map: TEX.jet(), normalMap: normalOf('jet', 0.95), roughnessMap: roughOf('jet'), color: 0x4d555d, roughness: 0.5, metalness: 0.7, envMapIntensity: 1.2 }));
  k.mat('asph', std({ map: TEX.asphalt(), normalMap: normalOf('asphalt'), roughnessMap: roughOf('asphalt'), color: 0xb0aeae, roughness: 0.95, envMapIntensity: 0.6 }));
  k.mat('walk', std({ map: TEX.concrete(), normalMap: cn, roughnessMap: cr, color: 0xcfcac0, roughness: 0.95, envMapIntensity: 0.5 }));
}

// Charred-metal palette for wrecks (used by the outpost burnt truck).
export function wreckMats(k) {
  const cn = normalOf('metalSheet'), cr = roughOf('metalSheet');
  k.mat('burn', std({ map: TEX.metalSheet(), normalMap: cn, roughnessMap: cr, color: 0x8a7364, roughness: 0.95, metalness: 0.35, envMapIntensity: 0.6 }));
  k.mat('oliveDark', std({ map: TEX.metalSheet(), normalMap: cn, roughnessMap: cr, color: 0x7a6e60, roughness: 0.92, metalness: 0.35, envMapIntensity: 0.6 }));
  k.mat('olive', std({ map: TEX.metalSheet(), normalMap: cn, roughnessMap: cr, color: 0x958573, roughness: 0.9, metalness: 0.35, envMapIntensity: 0.6 }));
  k.mat('trimDark', std({ color: 0x2a2622, roughness: 0.85, metalness: 0.3 }));
  k.mat('tire', std({ map: TEX.tire(), normalMap: normalOf('tire', 1.1), roughnessMap: roughOf('tire'), color: 0xd2cabf, roughness: 0.95, envMapIntensity: 0.35 }));
  k.mat('rim', std({ color: 0x766d62, roughness: 0.75, metalness: 0.55, envMapIntensity: 0.55 }));
  k.mat('chrome', std({ color: 0x8a8175, roughness: 0.55, metalness: 0.8, envMapIntensity: 0.65 }));
  k.mat('plate', std({ color: 0xa89e8a, roughness: 0.85, metalness: 0.1 }));
  k.mat('glassDark', std({ color: 0x121518, roughness: 0.35, metalness: 0.6, transparent: true, opacity: 0.74 }));
}

const line = (k, x, z, w, d) => { const g = new THREE.PlaneGeometry(w, d); g.rotateX(-Math.PI / 2); g.translate(x, 0.03, z); k.deco(g, 'line'); };
const stripe = (k, x, z, w, d, key = 'lineWhite') => { const g = new THREE.PlaneGeometry(w, d); g.rotateX(-Math.PI / 2); g.translate(x, 0.032, z); k.deco(g, key); };
const road = (k, x0, z0, x1, z1, mark = true) => {
  k.decoBox(x1 - x0, 0.03, z1 - z0, (x0 + x1) / 2, 0.015, (z0 + z1) / 2, 'asph');
  if (!mark) return;
  if (z1 - z0 > x1 - x0) for (let z = z0 + 2; z < z1 - 3; z += 6) line(k, (x0 + x1) / 2, z + 1.5, 0.25, 3);
  else for (let x = x0 + 2; x < x1 - 3; x += 6) line(k, x + 1.5, (z0 + z1) / 2, 3, 0.25);
};
const walk = (k, x0, z0, x1, z1) => k.decoBox(x1 - x0, 0.1, z1 - z0, (x0 + x1) / 2, 0.05, (z0 + z1) / 2, 'walk');

function lamp(k, x, z, h = 6.4, dir = 0, opts = {}) {
  k.lampPost(x, z, { h, dir, glowOpacity: opts.glowOpacity ?? 0.55, size: opts.size ?? 2.2, light: opts.light, dist: opts.dist, cool: opts.cool });
}

// Vehicles are modelled facing +Z, then turned to face along Z or X.
// big=true builds an armoured military truck (olive/paint) or a city bus.
export function car(k, x, z, alongZ = true, mat = 'carA', big = false) {
  const put = (g, key, lx = 0, ly = 0, lz = 0, rx = 0, ry = 0, rz = 0) => {
    indexed(g);
    if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz);
    g.translate(lx, ly, lz);
    if (!alongZ) g.rotateY(Math.PI / 2);
    g.translate(x, 0, z);
    k.deco(g, key);
  };
  const B = (w, h, d, key, lx, ly, lz, rx = 0, ry = 0, rz = 0) => put(new THREE.BoxGeometry(w, h, d), key, lx, ly, lz, rx, ry, rz);
  const addCollider = (w, l, h) => {
    const [hx, hz] = alongZ ? [w, l] : [l, w];
    k.physics.addBox(x - hx / 2, 0.2, z - hz / 2, x + hx / 2, h, z + hz / 2, { type: 'vehicle' });
    k.rects.push({ minX: x - hx / 2, minZ: z - hz / 2, maxX: x + hx / 2, maxZ: z + hz / 2, h: Math.min(h, 2.4), type: 'vehicle' });
  };
  if (big) {
    const wreck = mat === 'burn' || mat === 'burnDark';
    const W = 2.5, L = 8.8, mil = wreck || mat === 'olive' || mat === 'oliveDark' || mat === 'paint';
    const hkey = wreck || mat === 'oliveDark' ? 'dark' : 'lampWarm';
    addCollider(W, L, 3.05);
    const wheel = (side, az, r) => {
      const tx = side * (W / 2 - (mil ? 0.08 : 0.06));
      const t = new THREE.TorusGeometry(r - 0.16, 0.16, 8, 18); t.rotateY(Math.PI / 2); put(t, 'tire', tx, r, az);
      const rim = new THREE.CylinderGeometry(r * 0.62, r * 0.62, 0.2, 16); rim.rotateZ(Math.PI / 2); put(rim, mil ? 'oliveDark' : 'rim', tx, r, az);
      const hub = new THREE.CylinderGeometry(r * 0.24, r * 0.28, 0.24, 10); hub.rotateZ(Math.PI / 2); put(hub, 'chrome', tx + side * 0.005, r, az);
      for (let i = 0; i < 6; i++) { const b = new THREE.BoxGeometry(0.03, 0.05, 0.05); b.translate(0, r * 0.38, 0); b.rotateX(i * Math.PI / 3); put(b, 'rim', tx + side * 0.1, r, az); }
    };
    const axles = mil ? [3.05, -1.5, -2.85] : [2.95, -2.6];
    for (const az of axles) for (const side of [-1, 1]) wheel(side, az, mil ? 0.52 : 0.47);
    if (mil) {
      // ladder chassis, fuel tank, tool box and exhaust stack
      for (const sx of [-1, 1]) B(0.16, 0.22, 7.9, 'trimDark', sx * 0.72, 0.88, -0.1);
      for (const az of [-3.4, -1.8, 0, 1.8, 3.2]) B(1.5, 0.16, 0.16, 'trimDark', 0, 0.88, az);
      B(0.5, 0.42, 1.3, 'oliveDark', -0.95, 0.92, 0.5); B(0.06, 0.16, 1.2, 'trimDark', -1.22, 0.92, 0.5);
      B(0.46, 0.36, 0.7, 'oliveDark', 0.98, 0.92, 0.25);
      const ex = new THREE.CylinderGeometry(0.07, 0.07, 1.7, 8); put(ex, 'trimDark', 1.14, 2.45, 1.78);
      // armoured cab: body, roof, sloped windshield, doors, mirrors and bumper
      B(2.34, 1.64, 1.85, mat, 0, 1.74, 2.95);
      B(2.3, 0.14, 1.6, mat, 0, 2.64, 2.9);
      B(2.44, 0.28, 0.32, 'trimDark', 0, 1.0, 3.9);
      B(1.62, 0.56, 0.06, 'glassDark', 0, 2.12, 3.89, -0.1);
      B(0.09, 0.62, 0.1, mat, 0.82, 2.12, 3.87, -0.1); B(0.09, 0.62, 0.1, mat, -0.82, 2.12, 3.87, -0.1); B(0.09, 0.62, 0.1, mat, 0, 2.12, 3.87, -0.1);
      B(1.42, 0.5, 0.06, 'trimDark', 0, 1.56, 3.88);
      for (let i = 0; i < 5; i++) B(1.34, 0.035, 0.03, 'oliveDark', 0, 1.38 + i * 0.09, 3.915);
      for (const sx of [-1, 1]) {
        B(0.05, 0.56, 0.82, 'glassDark', sx * 1.18, 2.12, 3.05);
        B(0.04, 0.06, 1.1, 'trimDark', sx * 1.18, 1.88, 2.9);
        B(0.035, 0.05, 0.16, 'chrome', sx * 1.19, 1.62, 2.75);
        B(0.07, 0.36, 0.2, 'trimDark', sx * 1.4, 2.15, 3.62); B(0.03, 0.28, 0.15, 'glass', sx * 1.36, 2.15, 3.62);
        B(0.06, 0.06, 0.22, 'trimDark', sx * 1.28, 2.3, 3.62);
        const hl = new THREE.CylinderGeometry(0.135, 0.15, 0.1, 14); hl.rotateX(Math.PI / 2); put(hl, hkey, sx * 0.86, 1.58, 3.9);
        B(0.36, 0.05, 0.05, 'trimDark', sx * 0.86, 1.58, 3.95); B(0.05, 0.36, 0.05, 'trimDark', sx * 0.86, 1.58, 3.95);
        B(0.16, 0.09, 0.05, hkey, sx * 1.02, 1.24, 3.9);
        B(0.3, 0.08, 0.1, 'chrome', sx * 0.45, 1.0, 4.07);
      }
      // cargo bed: floor, dropsides with ribs, headboard, tailgate and stowed canvas bows
      B(2.44, 0.2, 5.0, 'oliveDark', 0, 1.12, -1.25);
      for (const sx of [-1, 1]) {
        B(0.1, 0.82, 5.0, mat, sx * 1.2, 1.62, -1.25);
        for (let i = 0; i < 5; i++) B(0.06, 0.7, 0.1, 'oliveDark', sx * 1.26, 1.62, -3.55 + i * 1.15);
        B(0.12, 0.1, 5.05, 'oliveDark', sx * 1.2, 2.04, -1.25);
        for (const az of [-2.6, -1.2, 0.2]) B(0.05, 0.3, 0.12, 'trimDark', sx * 1.26, 1.12, az);
      }
      B(2.44, 0.92, 0.12, mat, 0, 1.66, -3.76); B(2.5, 0.1, 0.16, 'oliveDark', 0, 2.14, -3.76);
      B(2.44, 0.8, 0.1, mat, 0, 1.6, 1.26); B(0.06, 0.76, 0.14, 'oliveDark', 0, 1.6, 1.28);
      for (const sx of [-1, 1]) B(0.06, 0.9, 0.08, 'oliveDark', sx * 1.02, 1.66, 1.22);
      for (const az of [-3.5, -2.2, -0.9, 0.4, 1.05]) { const arc = new THREE.TorusGeometry(1.18, 0.045, 6, 12, Math.PI); put(arc, 'oliveDark', 0, 2.02, az); }
      const tarp = new THREE.CylinderGeometry(0.18, 0.18, 2.2, 10); tarp.rotateZ(Math.PI / 2); put(tarp, 'oliveDark', 0, 2.16, -1.2);
      const spare = new THREE.TorusGeometry(0.42, 0.15, 8, 16); spare.rotateY(Math.PI / 2); put(spare, 'tire', 0, 1.72, 1.8);
    } else {
      // city bus: long body, window band with pillars, roof units, doors and destination sign
      B(W - 0.08, 2.5, L - 0.3, mat, 0, 1.75, 0);
      B(W - 0.3, 0.14, L - 0.5, 'trimDark', 0, 3.03, 0);
      B(W - 0.1, 0.28, L - 0.12, 'trimDark', 0, 0.62, 0);
      for (const sx of [-1, 1]) {
        B(0.05, 0.86, L - 2.2, 'glassDark', sx * (W / 2 - 0.035), 2.15, 0.1);
        for (let i = 0; i < 9; i++) B(0.06, 0.9, 0.12, mat, sx * (W / 2 - 0.02), 2.15, -3.5 + i * 0.9);
        B(0.07, 0.1, L - 1.6, 'trimDark', sx * (W / 2 - 0.02), 1.68, 0.0);
        B(0.06, 0.42, 1.2, 'trimDark', sx * (W / 2 - 0.03), 1.05, 2.9);
        B(0.03, 0.7, 0.9, 'glassDark', sx * (W / 2 - 0.055), 2.15, 1.35);
      }
      B(2.2, 0.95, 0.06, 'glassDark', 0, 2.12, L / 2 - 0.13); B(2.2, 0.8, 0.06, 'glassDark', 0, 2.1, -L / 2 + 0.13);
      for (const sx of [-1, 1]) { B(0.08, 1.0, 0.1, mat, sx * 1.12, 2.12, L / 2 - 0.14); B(0.5, 0.1, 0.06, 'lampWarm', sx * 0.72, 1.12, L / 2 - 0.11); B(0.44, 0.24, 0.06, 'lampRed', sx * 0.78, 1.55, -L / 2 + 0.11); B(0.06, 0.34, 0.2, 'trimDark', sx * (W / 2 + 0.1), 2.3, L / 2 - 0.7); B(0.05, 0.28, 0.16, 'glassDark', sx * (W / 2 + 0.08), 2.3, L / 2 - 0.7); }
      B(1.5, 0.26, 0.06, 'lampWarm', 0, 2.72, L / 2 - 0.11);
      B(W - 0.12, 0.3, 0.22, 'trimDark', 0, 0.74, L / 2 - 0.1); B(W - 0.12, 0.3, 0.22, 'trimDark', 0, 0.74, -L / 2 + 0.1);
      B(0.5, 0.12, 0.03, 'plate', 0, 0.8, -L / 2 + 0.02); B(0.5, 0.12, 0.03, 'plate', 0, 0.8, L / 2 - 0.02);
      B(1.7, 0.3, 2.2, 'trimDark', 0, 3.22, -1.6); B(1.4, 0.24, 1.5, 'trimDark', 0, 3.2, 1.4);
    }
    return;
  }
  // ---- sedan: extruded lower body and glass greenhouse, painted roof, pillars, trim and wheels
  const W = 1.82, L = 4.36, R = 0.33, track = W / 2 - 0.05;
  addCollider(W - 0.06, L - 0.08, 1.42);
  const lower = new THREE.Shape();
  [[-2.1, 0.3], [-2.17, 0.42], [-2.14, 0.72], [-2.0, 0.88], [-1.45, 0.96], [-0.2, 0.97], [0.95, 0.95], [1.55, 0.9], [2.0, 0.82], [2.15, 0.68], [2.18, 0.5], [2.1, 0.32], [1.86, 0.26], [-1.86, 0.26]].forEach(([pz, py], i) => { if (i === 0) lower.moveTo(pz, py); else lower.lineTo(pz, py); });
  lower.closePath();
  const body = new THREE.ExtrudeGeometry(lower, { depth: W - 0.12, bevelEnabled: true, bevelThickness: 0.055, bevelSize: 0.045, bevelSegments: 2, steps: 1, curveSegments: 1 });
  body.translate(0, 0, -(W - 0.12) / 2); body.rotateY(-Math.PI / 2);
  put(body, mat);
  const cab = new THREE.Shape();
  [[-1.52, 0.94], [-1.06, 1.3], [-0.76, 1.4], [0.2, 1.42], [0.62, 1.34], [1.14, 0.93]].forEach(([pz, py], i) => { if (i === 0) cab.moveTo(pz, py); else cab.lineTo(pz, py); });
  cab.closePath();
  const glass = new THREE.ExtrudeGeometry(cab, { depth: W - 0.42, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.055, bevelSegments: 2, steps: 1, curveSegments: 1 });
  glass.translate(0, 0, -(W - 0.42) / 2); glass.rotateY(-Math.PI / 2);
  put(glass, 'glassDark');
  B(W - 0.3, 0.08, 1.5, mat, 0, 1.485, -0.24);               // roof panel
  B(W - 0.4, 0.05, 1.28, mat, 0, 1.545, -0.26);               // roof crown
  for (const sx of [-1, 1]) {
    // A, B and C pillars, chrome beltline, door shut lines and handles
    B(0.05, 0.71, 0.1, mat, sx * 0.775, 1.2, 0.87, -0.785);
    B(0.05, 0.69, 0.12, mat, sx * 0.775, 1.2, -1.275, 0.73);
    B(0.055, 0.48, 0.11, 'trimDark', sx * 0.775, 1.19, -0.2);
    B(0.02, 0.025, 1.45, 'chrome', sx * 0.905, 0.965, -0.2);
    B(0.05, 0.12, 2.5, 'trimDark', sx * 0.88, 0.3, 0);
    for (const dz of [0.42, -0.36, -1.12]) B(0.014, 0.48, 0.016, 'trimDark', sx * 0.9, 0.68, dz);
    for (const dz of [0.18, -0.72]) B(0.028, 0.038, 0.17, 'chrome', sx * 0.915, 0.88, dz);
    // door mirror on a short stalk
    B(0.11, 0.05, 0.06, 'trimDark', sx * (W / 2 - 0.02), 0.99, 0.72);
    B(0.17, 0.1, 0.1, mat, sx * (W / 2 + 0.1), 1.02, 0.7);
    B(0.14, 0.07, 0.012, 'chrome', sx * (W / 2 + 0.1), 1.02, 0.646);
    // wheel well liner and arch lip
    for (const az of [1.34, -1.34]) {
      const disc = new THREE.CylinderGeometry(0.375, 0.375, 0.03, 20); disc.rotateZ(Math.PI / 2); put(disc, 'trimDark', sx * 0.902, R + 0.035, az);
      const arch = new THREE.TorusGeometry(0.385, 0.035, 6, 18, Math.PI); arch.rotateY(Math.PI / 2); put(arch, 'trimDark', sx * 0.9, R + 0.035, az);
    }
  }
  for (const az of [1.34, -1.34]) for (const sx of [-1, 1]) {
    const wx = sx * track;
    const tire = new THREE.TorusGeometry(R - 0.085, 0.085, 8, 20); tire.rotateY(Math.PI / 2); put(tire, 'tire', wx, R, az);
    const rim = new THREE.CylinderGeometry(0.225, 0.225, 0.17, 18); rim.rotateZ(Math.PI / 2); put(rim, 'rim', wx, R, az);
    const dish = new THREE.CylinderGeometry(0.195, 0.195, 0.02, 18); dish.rotateZ(Math.PI / 2); put(dish, 'trimDark', wx + sx * 0.082, R, az);
    for (let i = 0; i < 5; i++) { const sp = new THREE.BoxGeometry(0.03, 0.37, 0.05); sp.rotateX(i * Math.PI / 5); put(sp, 'rim', wx + sx * 0.09, R, az); }
    const hub = new THREE.CylinderGeometry(0.062, 0.062, 0.05, 12); hub.rotateZ(Math.PI / 2); put(hub, 'chrome', wx + sx * 0.1, R, az);
    for (let i = 0; i < 5; i++) { const nut = new THREE.CylinderGeometry(0.014, 0.014, 0.02, 6); nut.rotateZ(Math.PI / 2); nut.translate(0, 0.095, 0); nut.rotateX(i * Math.PI * 2 / 5); put(nut, 'chrome', wx + sx * 0.108, R, az); }
  }
  // front: grille, chrome bars, headlights, fog lamps, plate, lower intake and badge
  B(0.86, 0.14, 0.06, 'trimDark', 0, 0.68, 2.16);
  for (let i = 0; i < 3; i++) B(0.8, 0.016, 0.03, 'chrome', 0, 0.64 + i * 0.045, 2.195);
  B(0.92, 0.022, 0.03, 'chrome', 0, 0.755, 2.18);
  B(1.18, 0.15, 0.07, 'trimDark', 0, 0.4, 2.16);
  for (let i = 0; i < 4; i++) B(1.08, 0.014, 0.03, 'trimDark', 0, 0.35 + i * 0.035, 2.2);
  B(0.42, 0.12, 0.025, 'plate', 0, 0.5, 2.215);
  B(0.13, 0.06, 0.03, 'chrome', 0, 0.68, 2.2);
  for (const sx of [-1, 1]) {
    B(0.42, 0.095, 0.08, 'dark', sx * 0.6, 0.735, 2.13);
    B(0.38, 0.072, 0.04, 'lampWarm', sx * 0.6, 0.735, 2.165);
    B(0.36, 0.03, 0.05, 'chrome', sx * 0.6, 0.79, 2.13);
    B(0.14, 0.07, 0.05, 'lampWarm', sx * 0.7, 0.43, 2.185);
    B(0.1, 0.06, 0.05, 'trimDark', sx * 0.7, 0.43, 2.17);
  }
  // rear: tail lamp clusters, garnish bar, plate, lower valance and exhaust
  for (const sx of [-1, 1]) {
    B(0.44, 0.11, 0.06, 'dark', sx * 0.6, 0.78, -2.13);
    B(0.4, 0.085, 0.04, 'lampRed', sx * 0.6, 0.78, -2.165);
    B(0.15, 0.07, 0.04, 'lampRed', sx * 0.73, 0.56, -2.17);
  }
  B(0.78, 0.045, 0.04, 'chrome', 0, 0.78, -2.16);
  B(0.52, 0.05, 0.03, 'trimDark', 0, 0.62, -2.165);
  B(0.44, 0.13, 0.03, 'plate', 0, 0.62, -2.18);
  B(1.3, 0.16, 0.08, 'trimDark', 0, 0.4, -2.14);
  const exhaust = new THREE.CylinderGeometry(0.035, 0.035, 0.16, 10); exhaust.rotateX(Math.PI / 2); put(exhaust, 'chrome', 0.48, 0.3, -2.14);
  // dark underbody and floor pan so the car never floats
  B(W - 0.34, 0.1, L - 0.6, 'trimDark', 0, 0.27, 0);
  B(W - 0.5, 0.06, 0.7, 'trimDark', 0, 0.22, 1.95);
  B(W - 0.5, 0.06, 0.7, 'trimDark', 0, 0.22, -1.95);
}

// Emissive canvas sign (bulletin or neon) for building facades.
let signCount = 0;
function textSign(k, text, x, y, z, w, h, face = 'z', color = '#ffd34d', bg = '#12141a', boost = 1.5) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 512, 128);
  g.strokeStyle = color; g.lineWidth = 6; g.strokeRect(8, 8, 496, 112);
  g.fillStyle = color; g.font = 'bold 74px Rajdhani, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = color; g.shadowBlur = 18; g.fillText(text, 256, 68);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.userData.own = true;
  const key = 'sign' + (signCount++);
  k.mat(key, new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(boost, boost, boost) }));
  const geo = new THREE.PlaneGeometry(w, h);
  if (face === 'z') geo.rotateY(Math.PI);
  else if (face === 'x') geo.rotateY(Math.PI / 2);
  else if (face === '-x') geo.rotateY(-Math.PI / 2);
  geo.translate(x, y, z);
  k.deco(geo, key);
}

function sandbags(k, x, z, alongX, len = 3.5, h = 1.15) { k.barrier(x, z, alongX, len, h, 0.9, 'sand'); }

function cylinder(k, x, z, r, h, key, type = 'tank') {
  k.physics.addBox(x - r * 0.8, 0, z - r * 0.8, x + r * 0.8, h, z + r * 0.8, { type });
  k.rects.push({ minX: x - r, minZ: z - r, maxX: x + r, maxZ: z + r, h, type: 'container' });
  const g = new THREE.CylinderGeometry(r, r, h, 20); g.translate(x, h / 2, z); k.deco(g, key);
  const cap = new THREE.CylinderGeometry(r * 0.96, r, 0.5, 20); cap.translate(x, h + 0.25, z); k.deco(cap, 'dark');
}

// A one-storey shell (collidable walls, doors, windows, roof, interior) with an
// optional tall block above it for skyline and a rooftop kit.
function building(k, cx, cz, w, d, o = {}) {
  const h = o.h ?? 3.4, key = o.key ?? 'stucco';
  k.room(cx, cz, w, d, { h, thick: 0.35, key, roof: true, roofKey: o.roofKey ?? 'slate', lintel: 2.7, doors: o.doors || {} });
  const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2;
  // interior partition + furniture
  if (o.rooms !== false && w >= 12 && d >= 12) {
    const px = cx + (o.split ?? 0);
    k.wall(px, z0 + 0.2, px, z1 - 0.2, { h, thick: 0.25, key, lintel: 2.7, gaps: [{ at: d * 0.3, w: 2.2 }, { at: d * 0.75, w: 2.2 }] });
    k.wall(x0 + 0.2, cz, px, cz, { h, thick: 0.25, key, lintel: 2.7, gaps: [{ at: (px - x0) * 0.5, w: 2.2 }] });
    k.crate(x0 + 2, z0 + 2, 1.0); k.crate(x1 - 2, z1 - 2, 1.1); k.crate(px + 2.2, z0 + 1.8, 0.9);
    k.solid(x1 - 4.5, 0, cz - 1, x1 - 1.5, 0.85, cz + 0.4, 'wood', 'barrier', { minimap: false });
    k.solid(x0 + 1.2, 0, z1 - 4, x0 + 2.0, 1.9, z1 - 1.2, 'dark', 'rack', { minimap: false });
  }
  // upper floors as a solid block (nobody can enter) with window bands
  if (o.tall) {
    const top = 3.65 + o.tall;
    k.solid(x0 - 0.1, 3.65, z0 - 0.1, x1 + 0.1, top, z1 + 0.1, key, 'wall', { minimap: false });
    for (let y = 4.9; y < top - 0.6; y += 2.6) {
      k.decoBox(w - 2.4, 1.2, 0.1, cx, y, z0 - 0.15, 'glass'); k.decoBox(w - 2.4, 1.2, 0.1, cx, y, z1 + 0.15, 'glass');
      k.decoBox(0.1, 1.2, d - 2.4, x0 - 0.15, y, cz, 'glass'); k.decoBox(0.1, 1.2, d - 2.4, x1 + 0.15, y, cz, 'glass');
    }
    k.decoBox(w + 0.6, 0.5, d + 0.6, cx, top + 0.25, cz, 'trim');
    k.solid(cx - 2, top + 0.5, cz - 1.5, cx + 2, top + 2, cz + 1.5, 'dark', 'roof', { minimap: false });
  } else {
    // low-rise parapet + roof clutter
    for (const [bx, bz, bw, bd] of [[cx, z0, w, 0.25], [cx, z1, w, 0.25], [x0, cz, 0.25, d], [x1, cz, 0.25, d]]) k.decoBox(bw, 0.5, bd, bx, h + 0.5, bz, 'trim');
    k.decoBox(2.2, 1.0, 1.6, cx - w * 0.2, h + 0.75, cz, 'steel'); k.decoBox(0.12, 3, 0.12, cx + w * 0.3, h + 1.7, cz + d * 0.2, 'dark');
  }
  // awning over each door that faces out
  if (o.awning) for (const s of Object.keys(o.doors || {})) {
    const at = (o.doors[s][0]?.at) || 0;
    if (s === 's') k.decoBox(3.6, 0.15, 1.4, cx + at, 2.9, z1 + 0.7, 'cloth0');
    if (s === 'n') k.decoBox(3.6, 0.15, 1.4, cx + at, 2.9, z0 - 0.7, 'cloth1');
    if (s === 'e') k.decoBox(1.4, 0.15, 3.6, x1 + 0.7, 2.9, cz + at, 'cloth2');
    if (s === 'w') k.decoBox(1.4, 0.15, 3.6, x0 - 0.7, 2.9, cz + at, 'cloth3');
  }
}

function outdoorScatter(k, spots) {
  for (const [t, x, z, a] of spots) {
    if (t === 'crate') k.crate(x, z, a || 1.2);
    else if (t === 'barrel') k.barrel(x, z);
    else if (t === 'bag') sandbags(k, x, z, !!a);
    else if (t === 'bar') k.barrier(x, z, !!a, 3.2, 1.1);
    else if (t === 'tree') k.tree(x, z, 'pine', a || 0.9);
    else if (t === 'lamp') lamp(k, x, z);
  }
}

// ====================================================================== CITY
export function buildCity(k) {
  mats(k);
  k.perimeter(7, 'concrete');
  // road network + sidewalks
  road(k, -7, -90, 7, 90);
  road(k, -70, 27, 70, 37); road(k, -70, -37, 70, -27);
  walk(k, 7, -90, 11, 90); walk(k, -11, -90, -7, 90);
  walk(k, -70, 37, 70, 40); walk(k, -70, 24, 70, 27); walk(k, -70, -40, 70, -37); walk(k, -70, -27, 70, -24);
  for (let z = -84; z <= 84; z += 14) { if (Math.abs(Math.abs(z) - 32) < 8) continue; lamp(k, 9, z); lamp(k, -9, z + 7); }
  // plaza fountain
  cylinder(k, 0, 0, 3.6, 0.9, 'walk', 'barrier');
  k.decoBox(0.6, 2.2, 0.6, 0, 1.6, 0, 'stucco'); k.decoBox(2.2, 0.15, 2.2, 0, 2.7, 0, 'stucco');
  for (const [px, pz] of [[-8, -8], [8, 8], [-8, 8], [8, -8]]) { k.solid(px - 1.2, 0, pz - 1.2, px + 1.2, 0.6, pz + 1.2, 'concrete', 'barrier'); k.tree(px, pz, 'pine', 0.7, false); }

  // ----- west side
  building(k, -35, 62, 36, 40, { key: 'brick', tall: 9, doors: { e: [{ at: -8 }, { at: 8, type: 'window', w: 2 }], n: [{ at: 6 }], s: [{ at: -10 }, { at: 8 }] }, awning: true });
  building(k, -35, -62, 36, 40, { key: 'stucco', doors: { e: [{ at: 6 }], s: [{ at: -8 }], n: [{ at: 8 }, { at: -9 }], w: [{ at: 0, w: 3 }] }, awning: true });
  building(k, -46, 10, 24, 28, { key: 'sandstone', tall: 5, doors: { e: [{ at: -6 }, { at: 6 }], n: [{ at: 0 }], s: [{ at: 0 }] } });
  building(k, -22, -10, 14, 20, { key: 'brick', doors: { n: [{ at: 0 }], s: [{ at: 0 }], e: [{ at: 4 }], w: [{ at: -4 }] } });
  building(k, -22, 20, 14, 5.5, { key: 'stucco', rooms: false, doors: { e: [{ at: 0 }] } });
  // ----- east side
  building(k, 35, 62, 36, 40, { key: 'stucco', doors: { w: [{ at: 8 }, { at: -8 }], n: [{ at: -6 }], s: [{ at: 10 }, { at: -8 }] }, awning: true });
  building(k, 35, -62, 36, 40, { key: 'slate', roofKey: 'dark', tall: 13, doors: { w: [{ at: -6 }, { at: 8, type: 'window', w: 2 }], s: [{ at: 8 }], n: [{ at: -8 }] } });
  building(k, 46, -8, 24, 30, { key: 'brick', doors: { w: [{ at: 4 }, { at: -9 }], s: [{ at: 0 }], n: [{ at: 0 }] }, awning: true });
  building(k, 22, 12, 14, 20, { key: 'sandstone', doors: { n: [{ at: 0 }], s: [{ at: 0 }], w: [{ at: 4 }], e: [{ at: -4 }] } });
  building(k, 22, -22, 14, 5.5, { key: 'stucco', rooms: false, doors: { w: [{ at: 0 }] } });
  // rooftop access ramp on the low brick building
  k.ramp(-15, -9, -20.4, -18.4, 'z', 0, 0.01);

  // ---------- city dressing: neon signs, puddles, crossings, plaza, rooftop kit, skyline
  textSign(k, 'MIDTOWN', -16.76, 7.4, 50, 7.2, 1.5, 'x', '#ffd34d', '#131519', 1.6);
  textSign(k, 'OPEN 24H', -16.76, 10.1, 68, 5.6, 1.2, 'x', '#8dff9a', '#0f1812', 1.6);
  textSign(k, 'HARDLINE', 16.76, 11.0, -54, 8.4, 1.7, '-x', '#ff8a4a', '#161316', 1.7);
  textSign(k, 'ARENA', 16.76, 13.9, -70, 4.8, 1.3, '-x', '#ff5fa8', '#190f18', 1.6);
  textSign(k, 'HOTEL', -33.7, 5.95, 10, 5.0, 1.3, 'x', '#6fe2ff', '#101820', 1.6);
  textSign(k, 'CAFE', -14.76, 2.7, -1.5, 2.8, 0.85, 'x', '#ff6a6a', '#1a1414', 1.5);
  textSign(k, 'PAWN', 33.8, 2.65, 8, 2.8, 0.85, '-x', '#ffb44d', '#1a1510', 1.5);
  // crosswalks and stop bars
  for (const z of [25.4, 38.6, -25.4, -38.6]) for (let x = -5.6; x <= 5.6; x += 1.6) stripe(k, x, z, 0.8, 2.2);
  for (const s of [-1, 1]) for (const x of [12.4, -12.4]) for (let z = 28.2; z <= 35.8; z += 1.3) stripe(k, x, s * z, 2.2, 0.8);
  stripe(k, 3.3, 22.4, 6.0, 0.35); stripe(k, -3.3, 41.6, 6.0, 0.35); stripe(k, -3.3, -22.4, 6.0, 0.35); stripe(k, 3.3, -41.6, 6.0, 0.35);
  // rain puddles reflecting the golden sky
  // (y = 0.036 keeps them above the 0.03 thick road surface)
  for (const [x, z, rx, rz, rot] of [[-3.6, 8, 1.7, 0.8, 0.2], [4.0, -10, 1.9, 0.9, -0.2], [2.8, 31, 2.1, 1.0, 0.05], [-22, 33.5, 2.6, 1.0, 0.08], [30, -31, 2.2, 0.9, -0.1], [-4.5, 58, 1.6, 0.8, 0.3], [3.2, -64, 1.8, 0.8, 0.1], [-40, -33, 2.4, 0.9, 0.0], [48, 31.5, 2.0, 0.9, 0.15], [-1.5, -44, 1.5, 0.7, 0.0], [1.8, 78, 1.4, 0.7, 0.2], [-2.4, -80, 1.5, 0.7, -0.1], [-34, 27.5, 1.6, 0.7, 0.1], [36, -27.5, 1.6, 0.7, -0.1]]) k.puddle(x, z, rx, rz, rot, 0.036);
  // plaza: fountain water, upper bowl, benches and warm lamps
  k.puddle(0, 0, 3.06, 3.06, 0, 0.925);
  k.puddle(0, 0, 0.86, 0.86, 0, 2.79);
  const finial = new THREE.SphereGeometry(0.3, 10, 8); finial.translate(0, 3.05, 0); k.deco(finial, 'stucco');
  for (const [bx, bz, rot] of [[5.2, 5.2, 0], [-5.2, -5.2, 0], [5.2, -5.2, 0], [-5.2, 5.2, 0]]) {
    const ca = Math.cos(rot + Math.PI / 4), sa = Math.sin(rot + Math.PI / 4);
    k.decoBox(1.9, 0.1, 0.55, bx, 0.48, bz, 'wood', rot + Math.PI / 4);
    k.decoBox(1.9, 0.5, 0.1, bx + ca * 0.28, 0.78, bz - sa * 0.28, 'wood', rot + Math.PI / 4);
    for (const q of [-0.7, 0.7]) k.decoBox(0.12, 0.46, 0.5, bx + ca * q, 0.23, bz - sa * q, 'dark', rot + Math.PI / 4);
  }
  for (const [sx, sz] of [[1, -1], [-1, 1]]) {
    k.lampPost(sx * 9.2, sz * 12.5, { h: 5.8, dir: sx > 0 ? Math.PI : 0, glowOpacity: 0.6, size: 2.1, light: 9, dist: 17 });
  }
  for (const s of [-1, 1]) for (const z of [-66, -44, 46, 68]) k.tree(s * 9.4, z, 'pine', 0.78);
  // rooftop water tower + antenna on the tall blocks
  for (const [lx, lz] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) k.pipe([-47 + lx * 1.15, 12.65, 72 + lz * 1.15], [-47 + lx, 17.7, 72 + lz], 0.09, 'steel', 6);
  { const tank = new THREE.CylinderGeometry(2.4, 2.4, 4.0, 16); tank.translate(-47, 19.7, 72); k.deco(tank, 'wood');
    const lid = new THREE.ConeGeometry(2.6, 1.5, 16); lid.translate(-47, 22.45, 72); k.deco(lid, 'rust'); }
  k.pipe([35, 16.65, -56], [35, 25.5, -56], 0.09, 'steel', 6);
  k.decoBox(0.28, 0.28, 0.28, 35, 25.6, -56, 'lampRed'); k.glow(35, 25.6, -56, 0xff4a3a, 2.6, 0.8);
  k.pipe([16.9, 12.65, 78], [16.9, 20.5, 78], 0.08, 'steel', 6); k.decoBox(0.24, 0.24, 0.24, 16.9, 20.6, 78, 'lampRed'); k.glow(16.9, 20.6, 78, 0xff4a3a, 2.2, 0.7);
  // hazy skyline ring around the district
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * Math.PI * 2 + 0.07;
    const rx = 88 + (i % 4) * 14, rz = 108 + ((i * 3) % 5) * 13;
    const bw = 11 + (i * 7) % 16, bd = 11 + (i * 5) % 15, bh = 18 + ((i * 13) % 46);
    const x = Math.cos(a) * rx, z = Math.sin(a) * rz;
    k.decoBox(bw, bh, bd, x, bh / 2, z, i % 3 ? 'slate' : 'far', a);
    if (bh > 36 && i % 2 === 0) {
      for (let y = 6; y < bh - 4; y += 5.2) {
        k.decoBox(bw * 0.84, 0.85, bd + 0.14, x, y, z, i % 4 ? 'glass' : 'windowCool', a);
        k.decoBox(bw + 0.14, 0.85, bd * 0.84, x, y, z, i % 4 ? 'glass' : 'windowCool', a);
      }
    }
    if (i % 6 === 0) { k.pipe([x, bh, z], [x, bh + 9, z], 0.12, 'dark', 4); k.decoBox(0.4, 0.4, 0.4, x, bh + 9.1, z, 'lampRed'); k.glow(x, bh + 9.1, z, 0xff4030, 3.4, 0.6); }
  }

  // street life
  const cars = [[3.5, 55, 1, 'carA'], [-3.5, 41, 1, 'carC'], [3.5, 17, 1, 'carB'], [-3.5, -20, 1, 'carD'], [3.5, -45, 1, 'carE'], [-3.5, -68, 1, 'carA'], [3.5, 74, 1, 'carD'],
    [-20, 32, 0, 'carB'], [26, 32, 0, 'carC'], [-45, -32, 0, 'carE'], [50, -32, 0, 'carA'], [-58, 32, 0, 'carD'], [62, 32, 0, 'carB']];
  for (const [x, z, az, m] of cars) car(k, x, z, !!az, m);
  car(k, -3.5, -2, true, 'carC', true); // stranded bus
  outdoorScatter(k, [['bag', -4, 24, 1], ['bag', 4, 24, 1], ['bag', -4, -24, 1], ['bag', 4, -24, 1], ['bar', -14, 33, 1], ['bar', 14, 31, 1], ['bar', -14, -31, 1], ['bar', 14, -33, 1],
    ['barrel', -14, 6], ['barrel', 14, -10], ['barrel', 30, 22], ['barrel', -30, -24], ['barrel', 60, -42], ['barrel', -60, 44],
    ['crate', -62, 60], ['crate', -62, 62.4, 1.0], ['crate', 62, -60], ['crate', 60.6, -60, 1.0], ['crate', -60, -20], ['crate', 62, 20],
    ['tree', -62, 12], ['tree', -62, -12], ['tree', 62, 4], ['tree', 62, -22], ['tree', -62, 80], ['tree', 62, -80]]);
  for (const s of [-1, 1]) { // alley dumpsters and stacks behind the big blocks
    k.solid(-59, 0, s * 45 - 0.9, -57.4, 1.3, s * 45 + 0.9, 'rust', 'barrier'); k.solid(58, 0, s * 52 - 0.9, 59.6, 1.3, s * 52 + 0.9, 'rust', 'barrier');
    k.container(-64, 0, s * 66, false, 0x2d4f7c); k.container(64, 0, -s * 70, false, 0x8a3324);
  }
  for (const [x, z] of [[0, 86], [-4, 86], [4, 86], [-10, 84], [10, 84], [-62, 76], [62, 76], [-62, 52], [62, 56], [0, 80], [-6, 80], [6, 80]]) k.spawnPair(x, z);
}

// Parked twin-engine fighter: lathe-turned fuselage, bubble canopy, swept wing
// and tail surfaces, intakes, missiles, exhaust nozzles and landing gear.
export function plane(k, x, z) {
  const put = (g, key, lx, ly, lz, rx = 0, ry = 0, rz = 0) => {
    indexed(g);
    if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz);
    g.translate(x + lx, ly, z + lz);
    k.deco(g, key);
  };
  const yc = 1.68;
  k.physics.addBox(x - 1.15, 0.4, z - 7, x + 1.15, 2.5, z + 7.4, { type: 'vehicle' });
  k.rects.push({ minX: x - 1.15, minZ: z - 7, maxX: x + 1.15, maxZ: z + 7.4, h: 2.2, type: 'vehicle' });
  // fuselage (lathe profile from tail to nose, then swung onto the Z axis)
  const prof = [[0.05, -7.05], [0.66, -6.95], [0.86, -6.5], [0.93, -5.4], [1.02, -3.8], [1.12, -1.8], [1.2, 0.2], [1.22, 2.0], [1.12, 3.8], [0.88, 5.3], [0.58, 6.6], [0.3, 7.6], [0.03, 8.35]].map(([r, len]) => new THREE.Vector2(r, len));
  const fus = new THREE.LatheGeometry(prof, 20); fus.rotateX(Math.PI / 2); put(fus, 'jet', 0, yc, 0);
  // radome and pitot tube
  const rad = new THREE.LatheGeometry([[0.05, 8.34], [0.29, 7.62], [0.56, 6.62], [0.6, 6.35]].map(([r, len]) => new THREE.Vector2(r, len + 0.012)), 18); rad.rotateX(Math.PI / 2); put(rad, 'jetDark', 0, yc, 0);
  const pitot = new THREE.CylinderGeometry(0.022, 0.04, 0.8, 8); pitot.rotateX(Math.PI / 2); put(pitot, 'jetDark', 0, yc, 8.72);
  // dorsal spine, tinted bubble canopy, windscreen bow and headrest fairing
  put(new THREE.BoxGeometry(0.3, 0.16, 4.4), 'jet', 0, yc + 1.14, -2.6);
  const can = new THREE.SphereGeometry(1, 20, 12); can.scale(0.56, 0.46, 2.0); put(can, 'canopy', 0, yc + 0.86, 4.05);
  const bow = new THREE.TorusGeometry(0.52, 0.035, 6, 14, Math.PI); bow.scale(1, 0.86, 1); put(bow, 'jet', 0, yc + 0.62, 5.35);
  const bow2 = new THREE.TorusGeometry(0.5, 0.03, 6, 14, Math.PI); bow2.scale(1, 0.88, 1); put(bow2, 'jet', 0, yc + 0.62, 2.55);
  put(new THREE.BoxGeometry(0.36, 0.22, 1.3), 'jet', 0, yc + 1.14, 4.55);
  // intakes under the wing roots
  for (const sx of [-1, 1]) {
    put(new THREE.BoxGeometry(0.6, 0.56, 2.6), 'jet', sx * 1.06, yc - 0.34, 1.75);
    put(new THREE.BoxGeometry(0.5, 0.44, 0.06), 'trimDark', sx * 1.06, yc - 0.34, 3.07);
    put(new THREE.BoxGeometry(0.66, 0.06, 2.5), 'jetDark', sx * 1.06, yc - 0.04, 1.7);
  }
  // swept wings (extruded planform), pylons, missiles, wingtip rails and nav lights
  for (const sx of [-1, 1]) {
    const pts = [[0.8, 2.7], [5.3, -1.35], [5.3, -2.45], [0.8, -4.35]].map(([px, pz]) => [px * sx, pz]);
    if (sx < 0) pts.reverse();
    const ws = new THREE.Shape();
    pts.forEach(([px, pz], i) => { if (i === 0) ws.moveTo(px, pz); else ws.lineTo(px, pz); });
    ws.closePath();
    const wg = new THREE.ExtrudeGeometry(ws, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 1, steps: 1, curveSegments: 1 });
    wg.rotateX(Math.PI / 2);
    put(wg, 'jet', 0, yc - 0.24, 0);
    // flap and aileron hinge lines
    put(new THREE.BoxGeometry(3.6, 0.03, 0.05), 'jetDark', sx * 2.9, yc - 0.3, -2.55, 0, sx * -0.35, 0);
    // pylon and underwing missile with fins
    put(new THREE.BoxGeometry(0.1, 0.26, 1.3), 'jetDark', sx * 2.9, yc - 0.5, 0.2);
    const mis = new THREE.CylinderGeometry(0.11, 0.11, 2.6, 12); mis.rotateX(Math.PI / 2); put(mis, 'plate', sx * 2.9, yc - 0.76, 0.3);
    const mnose = new THREE.ConeGeometry(0.11, 0.5, 12); mnose.rotateX(Math.PI / 2); put(mnose, 'trimDark', sx * 2.9, yc - 0.76, 1.85);
    for (let i = 0; i < 4; i++) put(new THREE.BoxGeometry(0.38, 0.38, 0.02), 'jetDark', sx * 2.9, yc - 0.76, -0.8, 0, 0, i * Math.PI / 4 + Math.PI / 4);
    // wingtip rail and navigation light
    const rail = new THREE.CylinderGeometry(0.045, 0.045, 1.9, 8); rail.rotateX(Math.PI / 2); put(rail, 'jetDark', sx * 5.36, yc - 0.24, -1.6);
    put(new THREE.BoxGeometry(0.08, 0.07, 0.12), sx < 0 ? 'lampRed' : 'lampGreen', sx * 5.36, yc - 0.24, -2.5);
  }
  // horizontal stabilisers
  for (const sx of [-1, 1]) {
    const pts = [[0.62, -5.35], [2.95, -6.65], [2.95, -7.35], [0.62, -7.1]].map(([px, pz]) => [px * sx, pz]);
    if (sx < 0) pts.reverse();
    const hs = new THREE.Shape();
    pts.forEach(([px, pz], i) => { if (i === 0) hs.moveTo(px, pz); else hs.lineTo(px, pz); });
    hs.closePath();
    const hg = new THREE.ExtrudeGeometry(hs, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.018, bevelSegments: 1, steps: 1, curveSegments: 1 });
    hg.rotateX(Math.PI / 2);
    put(hg, 'jet', 0, yc - 0.1, 0);
  }
  // twin canted vertical tails
  for (const sx of [-1, 1]) {
    const fs = new THREE.Shape();
    [[-4.3, 0], [-6.5, 2.5], [-7.05, 2.5], [-7.05, 0]].forEach(([pz, py], i) => { if (i === 0) fs.moveTo(pz, py); else fs.lineTo(pz, py); });
    fs.closePath();
    const fg = new THREE.ExtrudeGeometry(fs, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1, steps: 1, curveSegments: 1 });
    fg.translate(0, 0, -0.05); fg.rotateY(-Math.PI / 2); fg.rotateZ(-sx * 0.24);
    put(fg, 'jet', sx * 0.88, yc - 0.22, 0);
    put(new THREE.BoxGeometry(0.07, 0.5, 0.5), 'lampRed', sx * 1.38, yc + 2.0, -7.1);
  }
  // exhaust nozzle, flame holder and turbine ring
  const noz = new THREE.CylinderGeometry(0.72, 0.9, 1.0, 18, 1, true); noz.rotateX(Math.PI / 2); put(noz, 'jetDark', 0, yc, -7.25);
  const flame = new THREE.CircleGeometry(0.68, 18); flame.rotateY(Math.PI); put(flame, 'trimDark', 0, yc, -6.78);
  put(new THREE.TorusGeometry(0.72, 0.05, 6, 18), 'trimDark', 0, yc, -7.74);
  put(new THREE.BoxGeometry(0.5, 0.12, 0.04), 'steel', 0, yc, -6.8); put(new THREE.BoxGeometry(0.12, 0.5, 0.04), 'steel', 0, yc, -6.8);
  // landing gear: nose strut and wheel, main struts, wheels and doors
  put(new THREE.CylinderGeometry(0.055, 0.055, 0.95, 8), 'steel', 0, yc - 1.05, 5.4);
  const nt = new THREE.TorusGeometry(0.19, 0.085, 8, 16); nt.rotateY(Math.PI / 2); put(nt, 'tire', 0, 0.27, 5.4);
  const nr = new THREE.CylinderGeometry(0.11, 0.11, 0.13, 12); nr.rotateZ(Math.PI / 2); put(nr, 'rim', 0, 0.27, 5.4);
  for (const sx of [-1, 1]) {
    put(new THREE.CylinderGeometry(0.065, 0.065, 1.15, 8), 'steel', sx * 1.22, yc - 1.15, -1.1);
    const mt = new THREE.TorusGeometry(0.3, 0.13, 8, 18); mt.rotateY(Math.PI / 2); put(mt, 'tire', sx * 1.36, 0.43, -1.1);
    const mr = new THREE.CylinderGeometry(0.17, 0.17, 0.2, 14); mr.rotateZ(Math.PI / 2); put(mr, 'rim', sx * 1.36, 0.43, -1.1);
    put(new THREE.BoxGeometry(0.05, 0.5, 0.95), 'jet', sx * 1.14, yc - 0.7, -1.1);
  }
}

// ==================================================================== AIRBASE
export function buildAirbase(k) {
  mats(k);
  k.perimeter(5, 'concrete');
  // runway + taxiways
  road(k, -11, -92, 11, 92, false);
  for (let z = -88; z < 88; z += 14) line(k, 0, z + 3, 0.6, 7);
  for (const s of [-1, 1]) line(k, s * 9.6, 0, 0.3, 184);
  road(k, 11, 38, 62, 48, false); road(k, -62, -48, -11, -38, false); road(k, 11, -48, 62, -38, false); road(k, -62, 38, -11, 48, false);
  for (let x = 14; x < 60; x += 8) { line(k, x, 43, 4, 0.3); line(k, -x, -43, 4, 0.3); line(k, x, -43, 4, 0.3); line(k, -x, 43, 4, 0.3); }

  // hangars (open ends face the runway)
  const hangar = (cx, cz, faceX) => {
    const w = 30, d = 22, h = 7.5;
    const doors = faceX > 0 ? { e: [{ at: 0, w: 16 }], n: [{ at: 8 }], s: [{ at: -8 }] } : { w: [{ at: 0, w: 16 }], n: [{ at: -8 }], s: [{ at: 8 }] };
    k.room(cx, cz, d, w, { h, thick: 0.4, key: 'hangar', roof: true, roofKey: 'hangar', lintel: 6.5, doors: { ...doors } });
    k.decoBox(d + 1, 0.8, w + 1, cx, h + 0.7, cz, 'trim');
    for (let i = -3; i <= 3; i++) k.decoBox(0.5, 0.2, w, cx + i * 3, h + 0.35, cz, 'steel');
    // skylights, door portal frame and interior lamps
    for (const sx of [-6, 0, 6]) k.decoBox(4.2, 0.12, 1.0, cx + sx, h + 1.13, cz, 'windowCool');
    const fx = cx + faceX * (d / 2 + 0.05);
    k.decoBox(0.6, h - 0.6, 0.6, fx, (h - 0.6) / 2, cz - 8.3, 'paint'); k.decoBox(0.6, h - 0.6, 0.6, fx, (h - 0.6) / 2, cz + 8.3, 'paint');
    k.decoBox(0.7, 0.7, 17.2, fx, 6.9, cz, 'paint');
    k.glow(cx - faceX * 3, 6.4, cz - 4.5, 0xffd9a8, 3.4, 0.5); k.glow(cx - faceX * 3, 6.4, cz + 4.5, 0xffd9a8, 3.4, 0.5);
    // interior: workshop benches, tool racks, an engine on a stand
    k.solid(cx - 3, 0, cz - 9, cx + 3, 1.0, cz - 7.5, 'steel', 'rack', { minimap: false });
    k.solid(cx - 3, 0, cz + 7.5, cx + 3, 1.0, cz + 9, 'steel', 'rack', { minimap: false });
    k.crate(cx - faceX * 7, cz - 3, 1.4); k.crate(cx - faceX * 7, cz + 3, 1.0); k.barrel(cx - faceX * 8, cz + 6);
    k.solid(cx - 1.2, 0, cz - 1.2, cx + 1.2, 1.6, cz + 1.2, 'rust', 'vehicle');
  };
  hangar(-48, 60, 1); hangar(48, -60, -1); hangar(-48, -20, 1); hangar(48, 20, -1);

  // parked aircraft
  for (const [x, z] of [[-24, 36], [24, -36], [-26, -8], [26, 6], [-24, 74], [24, -76]]) plane(k, x, z);

  // control tower + ops building
  building(k, 42, 4, 12, 12, { key: 'concrete', tall: 12, doors: { w: [{ at: 0 }], s: [{ at: 0 }] }, rooms: false });
  k.decoBox(14, 2.2, 14, 42, 18.2, 4, 'glass'); k.decoBox(14.08, 0.6, 14.08, 42, 18.25, 4, 'windowCool'); k.decoBox(15, 0.5, 15, 42, 19.5, 4, 'dark'); k.decoBox(0.15, 4, 0.15, 44, 21.8, 4, 'steel');
  for (const [cx, cz] of [[-7, -7], [7, -7], [-7, 7], [7, 7]]) k.decoBox(0.22, 2.2, 0.22, 42 + cx, 18.2, 4 + cz, 'dark');
  k.decoBox(0.3, 0.3, 0.3, 44, 23.9, 4, 'lampRed'); k.glow(44, 23.9, 4, 0xff4a3a, 2.8, 0.8);

  // ---------- airbase dressing: runway lights, apron lamps, fuel farm piping, horizon peaks, silhouettes
  for (let z = -84; z <= 84; z += 12) for (const s of [-1, 1]) {
    k.decoBox(0.3, 0.1, 0.6, s * 10.85, 0.07, z, 'lampCool');
    if ((z / 12 + 7) % 2 === 0) k.glow(s * 10.85, 0.22, z, 0xa8d4ff, 1.5, 0.55);
  }
  for (let x = -10; x <= 10; x += 2.5) {
    k.decoBox(0.35, 0.1, 0.5, x, 0.07, 90.4, 'lampGreen'); k.decoBox(0.35, 0.1, 0.5, x, 0.07, -90.4, 'lampRed');
  }
  for (const x of [-8, 0, 8]) { k.glow(x, 0.24, 90.4, 0x7dffa6, 1.9, 0.6); k.glow(x, 0.24, -90.4, 0xff6250, 1.9, 0.6); }
  // piano-key touchdown markings at both runway ends
  for (const s of [-1, 1]) for (const z of [58, 62, 66, 70, 74]) for (const x of [-3.3, 3.3]) stripe(k, x, s * z, 1.25, 2.3);
  for (const s of [-1, 1]) for (const z of [54, 78]) stripe(k, 0, s * z, 10.5, 0.5);
  // apron flood lamps (some carry real point lights)
  for (const s of [-1, 1]) for (const [z, lit] of [[-78, 0], [-46, 0], [-14, 1], [14, 0], [46, 1], [78, 0]]) {
    lamp(k, s * 12.6, z, 7.6, s > 0 ? Math.PI : 0, { glowOpacity: 0.6, size: 2.5, light: lit ? 22 : undefined, dist: 30 });
  }
  // fuel farm piping and hazard rails
  k.pipe([-60, 5.0, 40], [-60, 5.0, 50], 0.17, 'paint'); k.pipe([-60, 5.0, 50], [-50, 5.0, 45], 0.17, 'paint'); k.pipe([-60, 5.2, 40], [-64, 3.4, 36], 0.12, 'steel');
  k.pipe([58, 5.0, -36], [58, 5.0, -44], 0.17, 'paint'); k.pipe([58, 5.0, -44], [50, 5.0, -40], 0.17, 'paint');
  for (const [x, z] of [[-60, 40], [-60, 50], [-50, 45], [58, -36], [58, -44], [50, -40]]) {
    const band = new THREE.CylinderGeometry(3.44, 3.44, 0.7, 20); band.translate(x, 3.4, z); k.deco(band, 'paint');
    k.decoBox(0.2, 1.2, 0.2, x, 5.9, z, 'lampRed'); k.glow(x, 6.1, z, 0xff5a48, 1.9, 0.55);
  }
  // windsock
  k.pipe([16.2, 0, 78], [16.2, 7.2, 78], 0.08, 'steel', 6);
  { const sock = new THREE.ConeGeometry(0.46, 1.9, 9, 1, true); sock.rotateZ(-Math.PI / 2); sock.translate(17.2, 6.8, 78); k.deco(sock, 'paint'); }
  k.solid(16.0, 0, 77.8, 16.4, 7.2, 78.2, 'steel', 'pole', { minimap: false });
  // distant ridges and far silhouettes beyond the walls
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2 + 0.17, r = 138 + (i % 4) * 17;
    const rad = 42 + (i % 5) * 10, hgt = 15 + (i % 6) * 4.5;
    const c = new THREE.ConeGeometry(rad, hgt, 9);
    c.rotateY(a * 1.3 + i * 0.7); c.scale(1.4, 1, 0.9);
    c.translate(Math.cos(a) * r, hgt / 2 - 2, Math.sin(a) * r * 1.08); k.deco(c, i % 2 ? 'far' : 'slate');
  }
  k.decoBox(30, 10, 34, 98, 5, -18, 'slate'); k.decoBox(32, 0.8, 36, 98, 10.3, -18, 'steel');
  k.decoBox(26, 9, 30, -98, 4.5, 34, 'slate'); k.decoBox(28, 0.8, 32, -98, 9.3, 34, 'steel');
  k.decoBox(7, 20, 7, -78, 10, -78, 'far'); k.decoBox(10, 3.2, 10, -78, 21.4, -78, 'slate'); k.pipe([-78, 23, -78], [-78, 31, -78], 0.14, 'dark', 4); k.glow(-78, 31.1, -78, 0xff4a3a, 3.0, 0.6);
  k.decoBox(8, 24, 8, 84, 12, 88, 'far'); k.decoBox(11, 3.4, 11, 84, 25.5, 88, 'slate'); k.pipe([84, 27, 88], [84, 35, 88], 0.14, 'dark', 4); k.glow(84, 35.1, 88, 0xff4a3a, 3.0, 0.6);
  car(k, -28, 64, true, 'paint', true);
  building(k, 56, 12, 14, 16, { key: 'olive', roofKey: 'olive', doors: { w: [{ at: -4 }], n: [{ at: 0 }] } });
  building(k, -56, -50, 16, 14, { key: 'olive', roofKey: 'olive', doors: { e: [{ at: 0 }], s: [{ at: 4 }] } });
  building(k, -56, 18, 14, 22, { key: 'sandstone', doors: { e: [{ at: 0 }, { at: -6, type: 'window', w: 2 }], n: [{ at: 0 }] } });
  building(k, 56, 70, 18, 14, { key: 'sandstone', doors: { w: [{ at: 0 }], n: [{ at: -5 }] } });
  building(k, -56, -78, 16, 12, { key: 'olive', roofKey: 'olive', doors: { e: [{ at: 0 }], n: [{ at: 0 }] } });
  // fuel depot
  for (const [x, z] of [[-60, 40], [-60, 50], [-50, 45]]) cylinder(k, x, z, 3.4, 5, 'hangar');
  for (const [x, z] of [[58, -36], [58, -44], [50, -40]]) cylinder(k, x, z, 3.4, 5, 'hangar');
  // radar dish on a pylon beside the runway
  k.solid(-17, 0, -3, -13, 6, 1, 'concrete', 'pillar');
  const dish = new THREE.SphereGeometry(3, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2); dish.rotateX(Math.PI / 3); dish.translate(-15, 7, -1); k.deco(dish, 'jet');
  // defensive positions: sandbag nests & hesco walls along the runway edges
  for (const s of [-1, 1]) {
    for (const z of [-62, -30, 0, 30, 62]) { sandbags(k, s * 14, z, false, 4.5); sandbags(k, s * 14 - s * 2.4, z + 2.5, true, 3.2); }
    for (const x of [-68, 68]) k.barrier(x - s * 0, s * 20, false, 8, 1.6, 1.2, 'sand');
    k.barrier(s * 30, 56, true, 8, 1.6, 1.2, 'sand'); k.barrier(s * 30, -56, true, 8, 1.6, 1.2, 'sand');
    car(k, s * 36, 28, false, 'olive', false); car(k, s * 22, -50, true, 'olive', false);
    k.container(s * 32, 0, -4, false, 0x5a6670); k.container(s * 32, 0, 14, false, 0x3d6b3a);
  }
  car(k, 30, 60, true, 'olive', true); car(k, -30, -64, true, 'olive', true);
  outdoorScatter(k, [['barrel', -14, 20], ['barrel', 14, -20], ['barrel', 36, -14], ['barrel', -36, 14], ['crate', 20, 70], ['crate', 21.4, 70, 1.0], ['crate', -20, -70], ['crate', -21.4, -70, 1.0],
    ['crate', 46, 44], ['crate', -46, -44], ['lamp', 12.5, 30], ['lamp', -12.5, -30], ['lamp', 12.5, -60], ['lamp', -12.5, 60], ['tree', -72, 0], ['tree', 72, 30], ['tree', -72, -60]]);
  for (const [x, z] of [[0, 90], [-5, 90], [5, 90], [-9, 86], [9, 86], [-20, 88], [20, 88], [-66, 80], [64, 80], [-36, 84], [36, 84], [-5, 84], [5, 84]]) k.spawnPair(x, z);
}

// =================================================================== FOUNDRY
export function buildFoundry(k) {
  mats(k);
  k.perimeter(6, 'concrete');
  road(k, -65, -8, 65, 8, false); // the central yard apron
  walk(k, -65, 8, 65, 11); walk(k, -65, -11, 65, -8);
  // main factory hall
  const hall = (cx, cz, w, d, h) => {
    k.room(cx, cz, w, d, { h, thick: 0.5, key: 'rust', roof: true, roofKey: 'hangar', lintel: 5.5,
      doors: { n: [{ at: -9, w: 6 }, { at: 9, w: 6 }], s: [{ at: -9, w: 6 }, { at: 9, w: 6 }], e: [{ at: 0, w: 4 }], w: [{ at: 0, w: 4 }] } });
    // sawtooth roof ribs
    for (let x = cx - w / 2 + 3; x < cx + w / 2; x += 6) k.decoBox(0.4, 1.6, d, x, h + 1.2, cz, 'steel');
    // machine lines
    for (const dz of [-14, -5, 5, 14]) for (const dx of [-11, 0, 11]) {
      k.solid(cx + dx - 2.2, 0, cz + dz - 1.2, cx + dx + 2.2, 1.7, cz + dz + 1.2, dz % 2 ? 'steel' : 'paint', 'rack', { minimap: true });
      k.decoBox(1.2, 1.2, 1.2, cx + dx + 0.5, 2.3, cz + dz, 'dark');
    }
    // overhead gantry rails + hook block
    k.decoBox(w - 1, 0.5, 0.5, cx, h - 1.2, cz - d / 2 + 1.2, 'steel'); k.decoBox(w - 1, 0.5, 0.5, cx, h - 1.2, cz + d / 2 - 1.2, 'steel');
    k.decoBox(0.7, 0.7, d - 2, cx + 6, h - 1.0, cz, 'paint'); k.decoBox(0.25, 2.2, 0.25, cx + 6, h - 2.3, cz + 3, 'dark');
    // elevated catwalk (player reachable, bots stay on the floor)
    const cw = cx - w / 2 + 1.6;
    k.solid(cw - 1, 3.0, cz - d / 2 + 3, cw + 1, 3.2, cz + d / 2 - 3, 'steel', 'platform', { minimap: false });
    k.ramp(cw - 1, cw + 1, cz + d / 2 - 3 - 0.01, cz + d / 2 - 0.4, 'z', 3.2, 0.2);
    k.decoBox(0.1, 1, d - 6, cw - 1, 3.7, cz, 'steel'); k.decoBox(0.1, 1, d - 6, cw + 1, 3.7, cz, 'steel');
  };
  hall(0, 0, 44, 40, 8);
  // silos and tanks
  for (const [x, z] of [[-52, 52], [-44, 58], [-52, 64], [-44, 70]]) cylinder(k, x, z, 3.8, 14, 'hangar');
  k.solid(-56, 8, 48, -40, 8.4, 74, 'steel', 'roof', { minimap: false, collide: false });
  for (const [x, z] of [[50, -54], [50, -64], [42, -59]]) cylinder(k, x, z, 3.6, 9, 'rust');
  cylinder(k, 52, 56, 2.6, 34, 'brick'); // smokestack
  cylinder(k, -52, -56, 2.6, 30, 'brick');
  // pipe racks (walk under)
  for (const [x0, z0, z1] of [[-26, 24, 84], [26, -84, -24]]) {
    for (let z = z0; z <= z1; z += 8) { k.solid(x0 - 0.2, 0, z - 0.2, x0 + 0.2, 4.6, z + 0.2, 'steel', 'pillar', { minimap: false }); k.decoBox(2.6, 0.2, 0.3, x0, 4.5, z, 'steel'); }
    for (const dx of [-0.8, 0, 0.8]) k.solid(x0 + dx - 0.25, 4.2, z0, x0 + dx + 0.25, 4.7, z1, 'paint', 'roof', { minimap: false });
  }
  // offices & sheds
  building(k, -42, 28, 20, 16, { key: 'brick', roofKey: 'dark', doors: { e: [{ at: -3 }], s: [{ at: 4 }], n: [{ at: -4 }] }, awning: true });
  building(k, 42, -28, 20, 16, { key: 'brick', roofKey: 'dark', doors: { w: [{ at: 3 }], n: [{ at: -4 }], s: [{ at: 4 }] }, awning: true });
  building(k, 42, 30, 16, 12, { key: 'stucco', tall: 6, doors: { w: [{ at: 0 }], n: [{ at: 0 }] } });
  building(k, -42, -30, 16, 12, { key: 'stucco', tall: 6, doors: { e: [{ at: 0 }], s: [{ at: 0 }] } });
  building(k, 0, 70, 18, 10, { key: 'olive', roofKey: 'olive', doors: { n: [{ at: -4 }, { at: 4 }] } });
  building(k, 0, -70, 18, 10, { key: 'olive', roofKey: 'olive', doors: { s: [{ at: -4 }, { at: 4 }] } });
  // container yard (two stacks each end)
  const cols = [0x8a3324, 0x2d4f7c, 0x3d6b3a, 0xb5651d, 0x6f7378, 0x2f6f6f];
  for (const s of [-1, 1]) {
    let ci = s > 0 ? 0 : 3;
    for (const x of [-22, -14, 14, 22]) for (const z of [34, 42]) { k.container(x, 0, s * z, false, cols[ci++ % 6]); if ((x + z) % 3 === 0) k.container(x, 2.6, s * z, false, cols[ci++ % 6]); }
    k.container(-58, 0, s * 20, true, cols[2]); k.container(58, 0, -s * 24, true, cols[4]);
  }
  // rail spur
  for (const tx of [-58, 58]) {
    for (const dx of [-0.72, 0.72]) k.decoBox(0.08, 0.14, 150, tx + dx, 0.07, 0, 'steel');
    for (let z = -74.5; z <= 74.5; z += 0.9) k.decoBox(2.2, 0.08, 0.24, tx, 0.04, z, 'bark');
  }
  k.solid(-59.3, 0.4, -12, -56.7, 2.4, -2, 'rust', 'vehicle'); k.solid(-59.3, 0.4, 2, -56.7, 2.4, 12, 'rust', 'vehicle');
  k.solid(56.7, 0.4, -12, 59.3, 2.4, -2, 'steel', 'vehicle'); k.solid(56.7, 0.4, 2, 59.3, 2.4, 12, 'steel', 'vehicle');
  for (const tx of [-58, 58]) for (const [z0, z1] of [[-12, -2], [2, 12]]) {
    k.decoBox(2.86, 0.5, 10, tx, 2.72, (z0 + z1) / 2, 'steel');
    k.decoBox(3.0, 0.2, 10.3, tx, 2.98, (z0 + z1) / 2, 'dark');
  }
  car(k, -33, 12, false, 'carE', false); car(k, 33, -12, false, 'carB', false); car(k, 12, 60, true, 'carD', true); car(k, -12, -60, true, 'carC', true);

  // ---------- foundry dressing: glowing furnace mouths, dusk puddles, lit offices, conveyor towers, industrial skyline
  // furnace mouths stand against the inner north and south walls (doorways stay open) and light the interior orange
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const fx = sx * 15.5, fz = sz * 18.55;
    k.solid(fx - 2.9, 0, fz - 0.65, fx + 2.9, 4.2, fz + 0.65, 'rust', 'wall', { minimap: true });
    const pz = fz - sz * 0.68;
    k.decoBox(3.7, 2.45, 0.1, fx, 1.55, pz, 'furnace');
    k.decoBox(4.3, 0.34, 0.24, fx, 2.98, pz, 'dark'); k.decoBox(0.34, 2.9, 0.24, fx - 1.98, 1.5, pz, 'dark'); k.decoBox(0.34, 2.9, 0.24, fx + 1.98, 1.5, pz, 'dark');
    k.decoBox(5.6, 0.24, 1.7, fx, 4.3, fz, 'dark');
    k.glow(fx, 2.1, pz - sz * 0.25, 0xff8a3a, 5.2, 0.42);
    k.lightDefs.push({ x: fx, y: 2.4, z: fz - sz * 3.6, color: 0xff9a55, intensity: 24, dist: 24 });
  }
  // two lit yard lamps (first 6 lightDefs are used, these two are 5 and 6)
  lamp(k, 12, 14, 7.4, Math.PI, { light: 16, dist: 26, glowOpacity: 0.65, size: 2.6 });
  lamp(k, -12, -14, 7.4, 0, { light: 16, dist: 26, glowOpacity: 0.65, size: 2.6 });
  lamp(k, 25, -62, 7.2, Math.PI / 2, { glowOpacity: 0.5, size: 2.3 }); lamp(k, -25, 62, 7.2, Math.PI / 2, { glowOpacity: 0.5, size: 2.3 });
  // smokestack tops: hazard band, ladder, red beacons, second stacks
  for (const [x, z, h] of [[52, 56, 34], [-52, -56, 30]]) {
    const band = new THREE.CylinderGeometry(2.66, 2.66, 2.2, 16); band.translate(x, h - 4.6, z); k.deco(band, 'paint');
    k.pipe([x + 2.9, 0, z + 0.6], [x + 2.9, h + 2.2, z + 0.6], 0.06, 'dark', 5);
    k.decoBox(0.3, 0.3, 0.3, x, h + 2.9, z, 'lampRed'); k.glow(x, h + 2.9, z, 0xff4a3a, 3.0, 0.85);
    k.glow(x, h + 0.9, z, 0xff8a48, 7.5, 0.22);
    const sx2 = x - Math.sign(x) * 7, sz2 = z - Math.sign(z) * 5;
    const s2 = new THREE.CylinderGeometry(1.25, 1.5, 24, 12); s2.translate(sx2, 12, sz2); k.deco(s2, 'steel');
    k.decoBox(0.24, 0.24, 0.24, sx2, 24.2, sz2, 'lampRed'); k.glow(sx2, 24.2, sz2, 0xff4a3a, 2.2, 0.6);
  }
  // lit office windows
  for (const x of [-48, -44.5, -41, -36.5]) k.window(x, 1.85, 36.2, 1.5, 1.0, 'z', false);
  for (const x of [-49.4, -42.4]) k.window(x, 1.85, 19.8, 1.5, 1.0, 'z', false);
  for (const z of [-31.5, -26.5, -22]) k.window(52.2, 1.85, z, 1.5, 1.0, 'x', false);
  for (const x of [41, 44.5, 48, 49.3]) k.window(x, 1.85, -36.2, 1.5, 1.0, 'z', true);
  for (const x of [42.4, 47.2]) k.window(x, 1.85, -19.8, 1.5, 1.0, 'z', false);
  for (const [x, z] of [[33.72, 28.5], [33.72, 31.5], [-33.72, -28.5], [-33.72, -31.5]]) k.decoBox(0.1, 1.05, 1.7, x, 5.25, z, 'windowGlow');
  // rain puddles on the apron reflecting dusk sky
  // (apron puddles sit on the road slab at y = 0.036, the rest on bare ground)
  for (const [x, z, rx, rz, rot] of [[-44, 3, 2.6, 1.1, 0.1], [-28, -4, 2.0, 0.9, -0.2], [-11, 2.5, 2.4, 1.0, 0.05], [6, -3, 2.2, 0.9, 0.15], [20, 4, 2.6, 1.0, -0.1], [36, -2, 2.0, 0.9, 0.2], [52, 3, 2.0, 0.8, 0.0], [-56, -3, 2.0, 0.8, 0.1], [0, 15, 1.5, 0.7, 0.2], [-14, -20, 1.4, 0.7, -0.2], [16, 22, 1.4, 0.7, 0.1], [-16, 46, 1.8, 0.8, 0.1], [16, -46, 1.8, 0.8, -0.1], [40, 68, 2.2, 0.9, 0.1], [-40, -68, 2.2, 0.9, -0.1]]) k.puddle(x, z, rx, rz, rot, Math.abs(z) <= 4.5 ? 0.036 : 0.022);
  // conveyor galleries and transfer towers (mirrored)
  for (const s of [-1, 1]) {
    const sx0 = Math.min(s * 41, s * 47), sx1 = Math.max(s * 41, s * 47), sz0 = Math.min(s * 44, s * 50), sz1 = Math.max(s * 44, s * 50);
    k.solid(sx0, 0, sz0, sx1, 11, sz1, 'rust', 'wall');
    k.decoBox(6.8, 0.4, 6.8, s * 44, 11.2, s * 47, 'hangar'); k.decoBox(0.12, 0.9, 4.4, s * 40.94, 9.3, s * 47, 'windowGlow');
    const gx0 = Math.min(s * 22, s * 41), gx1 = Math.max(s * 22, s * 41), gz0 = Math.min(s * 45, s * 48), gz1 = Math.max(s * 45, s * 48);
    k.solid(gx0, 6.4, gz0, gx1, 8.2, gz1, 'steel', 'roof', { minimap: false });
    k.decoBox(19, 0.22, 0.16, s * 31.5, 8.26, s * 45.02, 'paint'); k.decoBox(19, 0.22, 0.16, s * 31.5, 8.26, s * 47.98, 'paint');
    for (const px of [28, 35]) { const cx0 = Math.min(s * px, s * px) - 0.22, cz0 = Math.min(s * 46.5, s * 46.5) - 0.22; k.solid(s * px - 0.22, 0, s * 46.5 - 0.22, s * px + 0.22, 6.4, s * 46.5 + 0.22, 'steel', 'pillar', { minimap: false }); }
    for (let x = 24; x <= 40; x += 4) { k.pipe([s * x, 6.5, s * 45.05], [s * (x + 4), 8.2, s * 45.05], 0.05, 'dark', 4); k.pipe([s * (x + 4), 6.5, s * 45.05], [s * x, 8.2, s * 45.05], 0.05, 'dark', 4); }
  }
  // skyline: distant plants, cooling towers, stacks and blocks
  for (const [x, z, r, h] of [[86, 62, 10, 28], [-92, -70, 11, 30], [62, -108, 9, 25], [-58, 108, 9, 26]]) {
    const ct = new THREE.CylinderGeometry(r * 0.72, r, h, 16, 1, true); ct.translate(x, h / 2, z); k.deco(ct, 'slate');
    const tr = new THREE.TorusGeometry(r * 0.72, 0.35, 6, 16); tr.rotateX(Math.PI / 2); tr.translate(x, h, z); k.deco(tr, 'far');
  }
  for (const [x, z, h] of [[92, -24, 46], [-88, 34, 42], [26, 116, 50], [-40, -114, 44], [74, 96, 38]]) {
    const st = new THREE.CylinderGeometry(1.5, 2.0, h, 10); st.translate(x, h / 2, z); k.deco(st, 'slate'); k.decoBox(0.34, 0.34, 0.34, x, h + 0.3, z, 'lampRed'); k.glow(x, h + 0.3, z, 0xff4a3a, 4.2, 0.65);
  }
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2 + 0.19, r = 84 + (i % 4) * 14;
    const bw = 12 + (i * 7) % 16, bd = 12 + (i * 5) % 14, bh = 12 + ((i * 11) % 30);
    k.decoBox(bw, bh, bd, Math.cos(a) * r, bh / 2, Math.sin(a) * r * 1.15, i % 3 ? 'slate' : 'far', a);
  }
  outdoorScatter(k, [['barrel', -18, 20], ['barrel', -18, 22], ['barrel', 18, -20], ['barrel', 18, -22], ['barrel', 34, 50], ['barrel', -34, -50], ['crate', 8, 52], ['crate', 8, 53.4, 1.0], ['crate', -8, -52], ['crate', -8, -53.4, 1.0],
    ['bag', -10, 20, 1], ['bag', 10, -20, 1], ['bag', 30, 14, 0], ['bag', -30, -14, 0], ['bar', 0, 26, 1], ['bar', 0, -26, 1], ['lamp', 24, 70, 0, 1], ['lamp', -24, -70, 0, 1], ['tree', 62, 40], ['tree', -62, -40]]);
  for (const [x, z] of [[0, 81], [-6, 81], [6, 81], [-14, 78], [14, 78], [-30, 78], [30, 78], [-62, 70], [62, 70], [-62, 56], [62, 56], [-36, 74]]) k.spawnPair(x, z);
}

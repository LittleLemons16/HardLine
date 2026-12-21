// Map construction kit: procedural canvas textures, themed sky and
// weather, and a MapBuilder that collects static geometry per material
// (merged into one mesh each), containers/crates (instanced), explosive
// barrels, colliders, minimap rects and spawn points.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const CONT_L = 6.06, CONT_H = 2.6, CONT_W = 2.44;

// ---------------------------------------------------------------- textures
const texCache = new Map();

function canvasTex(key, size, draw, repeat = true) {
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  draw(g, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  texCache.set(key, t);
  return t;
}

function speckle(g, s, count, alpha, light, maxR = 2.5) {
  for (let i = 0; i < count; i++) {
    const v = light ? 255 : 0;
    g.fillStyle = `rgba(${v},${v},${v},${Math.random() * alpha})`;
    const r = Math.random() * maxR + 0.5;
    g.fillRect(Math.random() * s, Math.random() * s, r, r);
  }
}

function blotches(g, s, count, rgb, alpha, rMin, rMax) {
  for (let i = 0; i < count; i++) {
    g.fillStyle = `rgba(${rgb},${Math.random() * alpha})`;
    g.beginPath();
    g.ellipse(Math.random() * s, Math.random() * s, rMin + Math.random() * (rMax - rMin), rMin * 0.7 + Math.random() * (rMax - rMin) * 0.6, Math.random() * 3, 0, Math.PI * 2);
    g.fill();
  }
}

function cracks(g, s, n, alpha) {
  for (let i = 0; i < n; i++) {
    g.strokeStyle = `rgba(30,30,30,${alpha * (0.5 + Math.random() * 0.5)})`;
    g.lineWidth = 1 + Math.random();
    g.beginPath();
    let x = Math.random() * s, y = Math.random() * s;
    g.moveTo(x, y);
    for (let k = 0; k < 5; k++) { x += (Math.random() - 0.5) * 40; y += (Math.random() - 0.5) * 40; g.lineTo(x, y); }
    g.stroke();
  }
}

export const TEX = {
  concrete: () => canvasTex('concrete', 256, (g, s) => {
    g.fillStyle = '#8d8a84'; g.fillRect(0, 0, s, s);
    speckle(g, s, 4000, 0.18, false); speckle(g, s, 2500, 0.12, true);
    g.strokeStyle = 'rgba(40,40,40,0.35)'; g.lineWidth = 2; g.strokeRect(1, 1, s - 2, s - 2);
    cracks(g, s, 6, 0.25);
  }),
  adobe: () => canvasTex('adobe', 256, (g, s) => {
    g.fillStyle = '#c29f73'; g.fillRect(0, 0, s, s);
    blotches(g, s, 40, '150,110,70', 0.25, 10, 40);
    blotches(g, s, 30, '230,205,170', 0.2, 8, 30);
    speckle(g, s, 3000, 0.15, false, 2); speckle(g, s, 1500, 0.12, true, 2);
    // faint brick courses showing through plaster
    g.strokeStyle = 'rgba(110,75,45,0.18)'; g.lineWidth = 1.5;
    for (let y = 0; y < s; y += 32) {
      g.beginPath(); g.moveTo(0, y); g.lineTo(s, y); g.stroke();
      for (let x = (y / 32) % 2 ? 0 : 32; x < s; x += 64) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 32); g.stroke(); }
    }
    cracks(g, s, 5, 0.3);
  }),
  plywood: () => canvasTex('plywood', 256, (g, s) => {
    g.fillStyle = '#b8935c'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 70; i++) {
      g.strokeStyle = `rgba(${120 + Math.random() * 40 | 0},${85 + Math.random() * 30 | 0},${45 + Math.random() * 20 | 0},0.35)`;
      g.lineWidth = 1 + Math.random() * 2;
      g.beginPath();
      const y = Math.random() * s;
      g.moveTo(0, y);
      g.bezierCurveTo(s * 0.3, y + (Math.random() - 0.5) * 20, s * 0.7, y + (Math.random() - 0.5) * 20, s, y);
      g.stroke();
    }
    blotches(g, s, 6, '90,60,30', 0.25, 4, 10);
    g.fillStyle = 'rgba(60,40,20,0.6)'; g.fillRect(0, 0, 4, s); g.fillRect(s / 2 - 2, 0, 4, s);
    for (let y = 16; y < s; y += 48) for (const x of [10, s / 2 + 8, s - 10]) { g.fillStyle = 'rgba(40,40,40,0.8)'; g.fillRect(x, y, 3, 3); }
    // spray-painted marks
    g.fillStyle = 'rgba(200,40,30,0.55)'; g.font = 'bold 40px sans-serif';
    g.fillText(['A', 'B', 'C', '→', 'X'][(Math.random() * 5) | 0], s * 0.62, s * 0.4);
  }),
  metalSheet: () => canvasTex('metalSheet', 256, (g, s) => {
    g.fillStyle = '#7d8790'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 16; i++) {
      const x = (i / 16) * s;
      const grd = g.createLinearGradient(x, 0, x + s / 16, 0);
      grd.addColorStop(0, '#5f6870'); grd.addColorStop(0.4, '#a5aeb6'); grd.addColorStop(1, '#5a636b');
      g.fillStyle = grd; g.fillRect(x, 0, s / 16, s);
    }
    blotches(g, s, 30, '120,70,40', 0.22, 3, 14);
    speckle(g, s, 1500, 0.12, false);
  }),
  asphalt: () => canvasTex('asphalt', 512, (g, s) => {
    g.fillStyle = '#6e6b66'; g.fillRect(0, 0, s, s);
    speckle(g, s, 14000, 0.16, false); speckle(g, s, 8000, 0.08, true);
    g.strokeStyle = 'rgba(25,25,25,0.45)'; g.lineWidth = 3;
    for (let i = 0; i <= 2; i++) {
      g.beginPath(); g.moveTo(i * s / 2, 0); g.lineTo(i * s / 2, s); g.stroke();
      g.beginPath(); g.moveTo(0, i * s / 2); g.lineTo(s, i * s / 2); g.stroke();
    }
    blotches(g, s, 12, '20,18,15', 0.18, 10, 50);
  }),
  sand: () => canvasTex('sand', 512, (g, s) => {
    g.fillStyle = '#c9a877'; g.fillRect(0, 0, s, s);
    blotches(g, s, 60, '170,135,90', 0.25, 20, 80);
    blotches(g, s, 40, '225,200,160', 0.2, 15, 60);
    speckle(g, s, 16000, 0.14, false, 1.5); speckle(g, s, 9000, 0.12, true, 1.5);
    for (let i = 0; i < 30; i++) {
      g.strokeStyle = 'rgba(140,105,65,0.12)'; g.lineWidth = 2;
      g.beginPath(); const y = Math.random() * s; g.moveTo(0, y);
      g.bezierCurveTo(s * 0.3, y + 12, s * 0.6, y - 12, s, y + 4); g.stroke();
    }
  }),
  dirt: () => canvasTex('dirt', 512, (g, s) => {
    g.fillStyle = '#5b5045'; g.fillRect(0, 0, s, s);
    blotches(g, s, 70, '40,34,28', 0.3, 15, 60);
    blotches(g, s, 40, '120,105,85', 0.18, 10, 40);
    speckle(g, s, 16000, 0.2, false, 1.5); speckle(g, s, 6000, 0.1, true, 1.5);
    for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(150,140,125,${Math.random() * 0.4})`; g.fillRect(Math.random() * s, Math.random() * s, 2 + Math.random() * 3, 2 + Math.random() * 3); }
  }),
  snow: () => canvasTex('snow', 512, (g, s) => {
    g.fillStyle = '#e9eef3'; g.fillRect(0, 0, s, s);
    blotches(g, s, 70, '190,202,215', 0.3, 20, 90);
    blotches(g, s, 30, '255,255,255', 0.5, 15, 60);
    speckle(g, s, 9000, 0.08, false, 1.5); speckle(g, s, 9000, 0.4, true, 1.2);
    for (let i = 0; i < 40; i++) {
      g.strokeStyle = 'rgba(150,165,185,0.18)'; g.lineWidth = 3;
      g.beginPath(); const x = Math.random() * s; g.moveTo(x, 0); g.lineTo(x + (Math.random() - 0.5) * 60, s); g.stroke();
    }
  }),
  container: () => canvasTex('container', 256, (g, s) => {
    g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, s, s);
    const ribs = 16;
    for (let i = 0; i < ribs; i++) {
      const x = (i / ribs) * s;
      const grd = g.createLinearGradient(x, 0, x + s / ribs, 0);
      grd.addColorStop(0, '#9a9a9a'); grd.addColorStop(0.3, '#f2f2f2'); grd.addColorStop(0.6, '#c8c8c8'); grd.addColorStop(1, '#8a8a8a');
      g.fillStyle = grd; g.fillRect(x, 0, s / ribs, s);
    }
    g.fillStyle = 'rgba(60,60,60,0.8)'; g.fillRect(0, 0, s, 8); g.fillRect(0, s - 8, s, 8);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(110,60,30,${Math.random() * 0.25})`; g.fillRect(Math.random() * s, Math.random() * s, Math.random() * 4, Math.random() * 6); }
  }, false),
  crate: () => canvasTex('crate', 128, (g, s) => {
    g.fillStyle = '#8a6a3e'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#7d5f36' : '#93724a'; g.fillRect(0, i * s / 4, s, s / 4 - 2); }
    for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(50,30,10,${Math.random() * 0.25})`; g.fillRect(Math.random() * s, Math.random() * s, Math.random() * 18, 1); }
    g.strokeStyle = '#4e3a1f'; g.lineWidth = 10; g.strokeRect(5, 5, s - 10, s - 10);
    g.beginPath(); g.moveTo(8, 8); g.lineTo(s - 8, s - 8); g.stroke();
  }, false),
  hazard: () => canvasTex('hazard', 64, (g, s) => {
    g.fillStyle = '#e0b020'; g.fillRect(0, 0, s, s);
    g.fillStyle = '#1a1a1a';
    for (let i = -2; i < 4; i++) {
      g.beginPath(); g.moveTo(i * 24, 0); g.lineTo(i * 24 + 12, 0); g.lineTo(i * 24 + 12 + s, s); g.lineTo(i * 24 + s, s); g.fill();
    }
  }),
  cloth: () => canvasTex('cloth', 128, (g, s) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? 'rgba(0,0,0,0.12)' : 'rgba(0,0,0,0)'; g.fillRect(i * s / 8, 0, s / 8, s); }
    speckle(g, s, 1500, 0.1, false, 1.5);
  })
};

// Box geometry with UVs scaled to world size so textures tile uniformly.
export function worldBox(w, h, d, x, y, z, tile = 3) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) {
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v;
      uv.setXY(i, uv.getX(i) * dims[f][0] / tile, uv.getY(i) * dims[f][1] / tile);
    }
  }
  geo.translate(x, y, z);
  return geo;
}

// Triangular prism ramp: rises from h0 at min edge to h1 at max edge.
export function wedgeGeometry(minX, maxX, minZ, maxZ, axis, h0, h1) {
  const hAt = (x, z) => {
    const t = axis === 'z' ? (z - minZ) / (maxZ - minZ) : (x - minX) / (maxX - minX);
    return h0 + (h1 - h0) * t;
  };
  const c = [[minX, minZ], [maxX, minZ], [maxX, maxZ], [minX, maxZ]];
  const top = c.map(([x, z]) => [x, hAt(x, z), z]);
  const bot = c.map(([x, z]) => [x, 0, z]);
  const tris = [];
  const quad = (a, b, cc, d) => { tris.push(a, b, cc, a, cc, d); };
  quad(top[0], top[3], top[2], top[1]);
  quad(bot[0], bot[1], bot[2], bot[3]);
  quad(bot[0], top[0], top[1], bot[1]);
  quad(bot[1], top[1], top[2], bot[2]);
  quad(bot[2], top[2], top[3], bot[3]);
  quad(bot[3], top[3], top[0], bot[0]);
  const pos = new Float32Array(tris.length * 3);
  const uvs = new Float32Array(tris.length * 2);
  tris.forEach((p, i) => {
    pos[i * 3] = p[0]; pos[i * 3 + 1] = p[1]; pos[i * 3 + 2] = p[2];
    uvs[i * 2] = (axis === 'z' ? p[0] : p[2]) / 2 + p[1] / 3;
    uvs[i * 2 + 1] = (axis === 'z' ? p[2] : p[0]) / 2;
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

// ---------------------------------------------------------------- weather
// Camera-following particle volume; wrapping is done in the vertex shader
// so the CPU never touches the buffer after creation.
function makeWeather(kind, quality) {
  const count = quality.mobile ? 900 : 2200;
  const B = 40;
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = Math.random() * B; pos[i * 3 + 1] = Math.random() * B; pos[i * 3 + 2] = Math.random() * B;
    seed[i] = Math.random();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const snow = kind === 'snow';
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    uniforms: {
      time: { value: 0 },
      cam: { value: new THREE.Vector3() },
      box: { value: B },
      vel: { value: snow ? new THREE.Vector3(0.6, -1.6, 0.3) : new THREE.Vector3(4.5, -0.25, 1.2) },
      size: { value: snow ? 0.09 : 0.05 },
      scale: { value: 600 },
      color: { value: new THREE.Color(snow ? 0xffffff : 0xd8b88a) },
      alpha: { value: snow ? 0.85 : 0.35 }
    },
    vertexShader: `uniform float time; uniform vec3 cam; uniform float box; uniform vec3 vel; uniform float size; uniform float scale;
      attribute float seed; varying float vA;
      void main(){
        vec3 p = position + vel * time * (0.7 + seed * 0.6);
        p.x += sin(time * (0.6 + seed) + seed * 6.283) * 0.6;
        p.z += cos(time * (0.5 + seed * 0.7) + seed * 4.0) * 0.6;
        p = mod(p - cam + box * 0.5, box) + cam - box * 0.5;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float d = -mv.z;
        vA = clamp(1.0 - d / (box * 0.5), 0.0, 1.0) * clamp(d * 0.6, 0.0, 1.0);
        gl_PointSize = size * scale / max(d, 0.1);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform vec3 color; uniform float alpha; varying float vA;
      void main(){ vec2 c = gl_PointCoord - 0.5; float r = dot(c, c); if (r > 0.25) discard;
        gl_FragColor = vec4(color, alpha * vA * (1.0 - r * 4.0)); }`
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 5;
  return {
    object: points,
    update(dt, camera, pixelHeight, fov) {
      mat.uniforms.time.value += dt;
      camera.getWorldPosition(mat.uniforms.cam.value);
      mat.uniforms.scale.value = pixelHeight / (2 * Math.tan(THREE.MathUtils.degToRad(fov) / 2));
    }
  };
}

// ---------------------------------------------------------------- builder
export class MapBuilder {
  constructor(scene, physics, quality, def) {
    this.def = def;
    this.theme = def.theme;
    this.physics = physics;
    this.quality = quality;
    this.shadows = quality.shadows;
    this.group = new THREE.Group();
    this.group.name = 'map:' + def.id;
    scene.add(this.group);
    this.rects = [];
    this.solids = new Map();   // material key -> geometries (cast/receive shadow)
    this.decos = new Map();    // material key -> geometries (no collision)
    this.mats = new Map();
    this.containerDefs = [];
    this.crateDefs = [];
    this.barrelDefs = [];
    this.rawSpawns = [];
    this.W = def.halfW;
    this.D = def.halfD;
    this.registerDefaultMaterials();
  }

  registerDefaultMaterials() {
    const th = this.theme;
    const std = (o) => { const m = new THREE.MeshStandardMaterial(o); if (o.map && !o.side && !o.transparent) { m.bumpMap = o.map; m.bumpScale = 1.4; } return m; };
    const wallTex = TEX[th.wallTex || 'concrete']();
    this.mats.set('wall', std({ map: wallTex, roughness: 0.92, metalness: 0.02, color: th.wallColor ?? 0xc9c4bb }));
    this.mats.set('trim', std({ map: wallTex, roughness: 0.9, metalness: 0.05, color: th.trimColor ?? 0x8a8780 }));
    this.mats.set('concrete', std({ map: TEX.concrete(), roughness: 0.92, metalness: 0.02, color: 0xc9c4bb }));
    this.mats.set('ramp', std({ color: 0x77797c, roughness: 0.6, metalness: 0.5, map: TEX.hazard() }));
    this.mats.set('metal', std({ map: TEX.metalSheet(), color: th.metalColor ?? 0xaab4bd, roughness: 0.55, metalness: 0.55 }));
    this.mats.set('wood', std({ map: TEX.crate(), color: 0xb08a5a, roughness: 0.85 }));
    this.mats.set('dark', std({ color: 0x2c2e31, roughness: 0.7, metalness: 0.3 }));
    this.mats.set('steel', std({ color: 0x6b6f73, roughness: 0.8, metalness: 0.3 }));
    this.mats.set('paint', std({ color: 0xc98a1f, roughness: 0.6, metalness: 0.4 }));
    this.mats.set('snow', std({ map: TEX.snow(), color: 0xffffff, roughness: 0.95 }));
    this.mats.set('foliage', std({ color: th.foliageColor ?? 0x4f6b35, roughness: 0.9, flatShading: true }));
    this.mats.set('bark', std({ color: 0x6b4c34, roughness: 0.95 }));
    this.mats.set('rubber', std({ color: 0x1d1d1f, roughness: 0.95 }));
    this.mats.set('line', std({ color: 0xd4a72c, roughness: 0.9, transparent: true, opacity: 0.75, depthWrite: false }));
    this.mats.set('far', std({ color: th.farColor ?? 0x8a8c8e, roughness: 1, flatShading: true }));
    const clothColors = th.cloth || [0xa23a2a, 0x2a5a8a, 0xc7a23a, 0x3a7a4a];
    clothColors.forEach((c, i) => this.mats.set('cloth' + i, std({ map: TEX.cloth(), color: c, roughness: 1, side: THREE.DoubleSide })));
  }

  mat(key, material) { this.mats.set(key, material); return material; }

  _push(map, key, geo) {
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(geo);
  }

  // Static solid box (collides, shows on the minimap).
  solid(minX, minY, minZ, maxX, maxY, maxZ, key = 'wall', type = 'wall', opts = {}) {
    const w = maxX - minX, h = maxY - minY, d = maxZ - minZ;
    if (w <= 0 || h <= 0 || d <= 0) return null;
    this._push(this.solids, key, worldBox(w, h, d, (minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2, opts.tile ?? 3));
    let box = null;
    if (opts.collide !== false) box = this.physics.addBox(minX, minY, minZ, maxX, maxY, maxZ, { type });
    if (opts.minimap !== false && minY < 2.0) this.rects.push({ minX, minZ, maxX, maxZ, h: maxY, type });
    return box;
  }

  barrier(x, z, alongX, len = 3, h = 1.1, thick = 0.6, key = 'concrete') {
    const hw = (alongX ? len : thick) / 2, hd = (alongX ? thick : len) / 2;
    return this.solid(x - hw, 0, z - hd, x + hw, h, z + hd, key, 'barrier');
  }

  pillar(x, z, size = 0.6, h = 4, key = 'concrete') {
    return this.solid(x - size / 2, 0, z - size / 2, x + size / 2, h, z + size / 2, key, 'pillar');
  }

  ramp(minX, maxX, minZ, maxZ, axis, h0, h1, key = 'ramp') {
    this.physics.addRamp(minX, maxX, minZ, maxZ, axis, h0, h1);
    this._push(this.solids, key, wedgeGeometry(minX, maxX, minZ, maxZ, axis, h0, h1));
    this.rects.push({ minX, minZ, maxX, maxZ, h: Math.max(h0, h1) * 0.5, type: 'ramp' });
  }

  // Axis-aligned wall from (x0,z0) to (x1,z1) with door / window gaps.
  // gap: { at: distance from start, w: width, type: 'door' | 'window' }
  wall(x0, z0, x1, z1, opts = {}) {
    const h = opts.h ?? 3.2, t = opts.thick ?? 0.3, key = opts.key ?? 'wall';
    const lintel = opts.lintel ?? 2.6;
    const alongX = Math.abs(x1 - x0) >= Math.abs(z1 - z0);
    const a0 = alongX ? Math.min(x0, x1) : Math.min(z0, z1);
    const a1 = alongX ? Math.max(x0, x1) : Math.max(z0, z1);
    const c = alongX ? z0 : x0;
    const seg = (s0, s1, y0, y1, type = 'wall') => {
      if (s1 - s0 < 0.01) return;
      if (alongX) this.solid(s0, y0, c - t / 2, s1, y1, c + t / 2, key, type, { minimap: y0 < 2 });
      else this.solid(c - t / 2, y0, s0, c + t / 2, y1, s1, key, type, { minimap: y0 < 2 });
    };
    const gaps = (opts.gaps || []).map((g) => ({ ...g, s0: a0 + g.at - g.w / 2, s1: a0 + g.at + g.w / 2 })).sort((p, q) => p.s0 - q.s0);
    let cur = a0;
    for (const g of gaps) {
      seg(cur, g.s0, 0, h);
      if (g.type === 'window') {
        seg(g.s0, g.s1, 0, opts.sill ?? 1.05, 'barrier');
        if (h > 2.1) seg(g.s0, g.s1, 2.1, h);
      } else if (h > lintel + 0.05 && !g.open) seg(g.s0, g.s1, lintel, h);
      cur = g.s1;
    }
    seg(cur, a1, 0, h);
  }

  // Rectangular room centred at (cx, cz). doors: { n, s, e, w } -> arrays of gaps
  // where `at` is measured from the side's centre (negative = towards -x / -z).
  room(cx, cz, w, d, opts = {}) {
    const hw = w / 2, hd = d / 2;
    const conv = (list, len) => (list || []).map((g) => ({ w: 2.4, type: 'door', ...g, at: len / 2 + (g.at ?? 0) }));
    const doors = opts.doors || {};
    this.wall(cx - hw, cz - hd, cx + hw, cz - hd, { ...opts, gaps: conv(doors.n, w) });
    this.wall(cx - hw, cz + hd, cx + hw, cz + hd, { ...opts, gaps: conv(doors.s, w) });
    const t = opts.thick ?? 0.3;
    this.wall(cx - hw, cz - hd + t / 2, cx - hw, cz + hd - t / 2, { ...opts, gaps: conv(doors.w, d - t) });
    this.wall(cx + hw, cz - hd + t / 2, cx + hw, cz + hd - t / 2, { ...opts, gaps: conv(doors.e, d - t) });
    if (opts.roof) {
      const rh = opts.h ?? 3.2;
      this.solid(cx - hw - 0.3, rh, cz - hd - 0.3, cx + hw + 0.3, rh + 0.25, cz + hd + 0.3, opts.roofKey ?? 'trim', 'roof', { minimap: false });
    }
  }

  perimeter(h = 6, key = 'wall') {
    const W = this.W, D = this.D;
    this.solid(-W - 1, 0, D, W + 1, h, D + 1, key, 'perimeter');
    this.solid(-W - 1, 0, -D - 1, W + 1, h, -D, key, 'perimeter');
    this.solid(W, 0, -D, W + 1, h, D, key, 'perimeter');
    this.solid(-W - 1, 0, -D, -W, h, D, key, 'perimeter');
  }

  container(x, y, z, rot90, color, lenScale = 1, hScale = 1) {
    this.containerDefs.push({ x, y, z, rot90, color, lenScale, hScale });
    const L = CONT_L * lenScale, H = CONT_H * hScale;
    const hx = rot90 ? L / 2 : CONT_W / 2;
    const hz = rot90 ? CONT_W / 2 : L / 2;
    this.physics.addBox(x - hx, y, z - hz, x + hx, y + H, z + hz, { type: 'container' });
    this.rects.push({ minX: x - hx, minZ: z - hz, maxX: x + hx, maxZ: z + hz, h: y + H, type: 'container' });
  }

  crate(x, z, size = 1.2, y = 0) {
    this.crateDefs.push({ x, y, z, size });
    const h = size / 2;
    this.physics.addBox(x - h, y, z - h, x + h, y + size, z + h, { type: 'crate' });
    this.rects.push({ minX: x - h, minZ: z - h, maxX: x + h, maxZ: z + h, h: y + size, type: 'crate' });
  }

  barrel(x, z) { this.barrelDefs.push({ x, z }); }

  // Visual-only geometry (already positioned).
  deco(geo, key) { this._push(this.decos, key, geo); }
  decoBox(w, h, d, x, y, z, key, rotY = 0) {
    const g = new THREE.BoxGeometry(w, h, d);
    if (rotY) g.rotateY(rotY);
    g.translate(x, y, z);
    this.deco(g, key);
  }

  // Cloth canopy on four thin poles (poles collide so bullets/players respect them).
  canopy(x, z, w, d, h, clothIndex = 0) {
    const g = new THREE.PlaneGeometry(w, d, 4, 4);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, Math.sin((p.getX(i) / w + 0.5) * Math.PI) * 0.25);
    g.computeVertexNormals();
    g.translate(x, h, z);
    this.deco(g, 'cloth' + (clothIndex % 4));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const px = x + sx * (w / 2 - 0.1), pz = z + sz * (d / 2 - 0.1);
      this.solid(px - 0.06, 0, pz - 0.06, px + 0.06, h, pz + 0.06, 'bark', 'pole', { minimap: false });
    }
  }

  // Tree with a thin trunk collider. kind: 'palm' | 'pine'
  tree(x, z, kind = 'pine', scale = 1, collide = true) {
    const H = (kind === 'palm' ? 7 : 8) * scale;
    const trunk = new THREE.CylinderGeometry(0.16 * scale, 0.26 * scale, H, 7);
    trunk.translate(x, H / 2, z);
    this.deco(trunk, 'bark');
    if (kind === 'palm') {
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const f = new THREE.ConeGeometry(0.5 * scale, 3.4 * scale, 4, 1, true);
        f.translate(0, 1.7 * scale, 0);
        f.rotateZ(Math.PI / 2 + 0.5);
        f.rotateY(a);
        f.translate(x, H, z);
        this.deco(f, 'foliage');
      }
    } else {
      for (let i = 0; i < 4; i++) {
        const r = (2.4 - i * 0.5) * scale, hh = 2.6 * scale;
        const c = new THREE.ConeGeometry(r, hh, 8);
        c.translate(x, H * 0.3 + i * 1.5 * scale + hh / 2, z);
        this.deco(c, 'foliage');
      }
    }
    if (collide) this.physics.addBox(x - 0.25, 0, z - 0.25, x + 0.25, H, z + 0.25, { type: 'tree' });
    if (collide) this.rects.push({ minX: x - 0.3, minZ: z - 0.3, maxX: x + 0.3, maxZ: z + 0.3, h: 3, type: 'pillar' });
  }

  spawn(x, z) { this.rawSpawns.push([x, z]); }
  // Adds both (x, z) and (x, -z).
  spawnPair(x, z) { this.spawn(x, z); this.spawn(x, -z); }

  buildSky() {
    const th = this.theme;
    const sunDir = new THREE.Vector3(...(th.sunDir || [0.5, 0.75, -0.6])).normalize();
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        top: { value: new THREE.Color(th.skyTop) },
        mid: { value: new THREE.Color(th.skyMid) },
        bottom: { value: new THREE.Color(th.skyBottom) },
        sunDir: { value: new THREE.Vector3(sunDir.x, Math.max(0.05, sunDir.y * 0.6), sunDir.z).normalize() },
        sunStr: { value: th.sunGlow ?? 1.2 },
        haze: { value: th.haze ?? 0 }
      },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 bottom; uniform vec3 sunDir; uniform float sunStr; uniform float haze; varying vec3 vP;
        void main(){ float h = vP.y; vec3 c = h > 0.0 ? mix(mid, top, pow(clamp(h*1.6,0.0,1.0),0.7)) : mix(mid, bottom, clamp(-h*4.0,0.0,1.0));
        float sd = max(dot(vP, sunDir), 0.0);
        c += vec3(1.0,0.85,0.6) * (pow(sd, 120.0) * sunStr + pow(sd, 8.0) * 0.15 * sunStr);
        c = mix(c, mid, haze * (1.0 - clamp(abs(h) * 3.0, 0.0, 1.0)));
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(380, 24, 12), skyMat);
    sky.renderOrder = -1;
    this.group.add(sky);
  }

  buildFloor() {
    const th = this.theme;
    const tex = TEX[th.floorTex || 'asphalt']().clone();
    tex.needsUpdate = true;
    const fw = this.W * 2 + 100, fd = this.D * 2 + 120;
    tex.repeat.set(fw / (th.floorTile || 13.3), fd / (th.floorTile || 12.5));
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(fw, fd),
      new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: 1.6, roughness: 0.95, metalness: 0, color: th.floorColor ?? 0xffffff })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = this.shadows;
    this.group.add(floor);
  }

  finish() {
    const group = this.group;
    for (const [key, geos] of this.solids) {
      if (!geos.length) continue;
      const mesh = new THREE.Mesh(mergeGeometries(geos), this.mats.get(key));
      mesh.castShadow = this.shadows && key !== 'line';
      mesh.receiveShadow = this.shadows;
      group.add(mesh);
    }
    for (const [key, geos] of this.decos) {
      if (!geos.length) continue;
      const mesh = new THREE.Mesh(mergeGeometries(geos), this.mats.get(key));
      mesh.receiveShadow = this.shadows && key !== 'far';
      mesh.castShadow = this.shadows && key !== 'far' && key !== 'line';
      group.add(mesh);
    }

    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    const col = new THREE.Color();
    if (this.containerDefs.length) {
      const contGeo = new THREE.BoxGeometry(CONT_W, CONT_H, CONT_L);
      contGeo.translate(0, CONT_H / 2, 0);
      const containers = new THREE.InstancedMesh(contGeo, new THREE.MeshStandardMaterial({ map: TEX.container(), bumpMap: TEX.container(), bumpScale: 2.2, roughness: 0.6, metalness: 0.4 }), this.containerDefs.length);
      this.containerDefs.forEach((c, i) => {
        q.setFromAxisAngle(up, c.rot90 ? Math.PI / 2 : 0);
        m.compose(new THREE.Vector3(c.x, c.y, c.z), q, new THREE.Vector3(1, c.hScale, c.lenScale));
        containers.setMatrixAt(i, m);
        containers.setColorAt(i, col.setHex(c.color));
      });
      containers.castShadow = this.shadows;
      containers.receiveShadow = this.shadows;
      group.add(containers);
    }
    if (this.crateDefs.length) {
      const crateGeo = new THREE.BoxGeometry(1, 1, 1);
      crateGeo.translate(0, 0.5, 0);
      const crates = new THREE.InstancedMesh(crateGeo, new THREE.MeshStandardMaterial({ map: TEX.crate(), bumpMap: TEX.crate(), bumpScale: 2, roughness: 0.85, color: this.theme.crateColor ?? 0xffffff }), this.crateDefs.length);
      this.crateDefs.forEach((c, i) => {
        m.compose(new THREE.Vector3(c.x, c.y, c.z), q.identity(), new THREE.Vector3(c.size, c.size, c.size));
        crates.setMatrixAt(i, m);
      });
      crates.castShadow = this.shadows;
      crates.receiveShadow = this.shadows;
      group.add(crates);
    }

    // explosive barrels
    const barrels = [];
    const barrelGeo = new THREE.CylinderGeometry(0.4, 0.4, 1.2, 14);
    barrelGeo.translate(0, 0.6, 0);
    const bandGeo = new THREE.CylinderGeometry(0.41, 0.41, 0.16, 14);
    const barrelMat = new THREE.MeshStandardMaterial({ color: 0xb3261e, roughness: 0.5, metalness: 0.4 });
    const bandMat = new THREE.MeshStandardMaterial({ map: TEX.hazard(), roughness: 0.6 });
    for (const { x, z } of this.barrelDefs) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(barrelGeo, barrelMat);
      body.castShadow = this.shadows;
      body.receiveShadow = this.shadows;
      g.add(body);
      for (const y of [0.3, 0.9]) { const band = new THREE.Mesh(bandGeo, bandMat); band.position.y = y; g.add(band); }
      g.position.set(x, 0, z);
      g.rotation.y = Math.random() * Math.PI;
      group.add(g);
      const box = this.physics.addBox(x - 0.38, 0, z - 0.38, x + 0.38, 1.2, z + 0.38, { type: 'barrel', dynamic: true });
      const barrel = { mesh: g, box, x, z, hp: 30, alive: true, respawn: 0 };
      box.barrel = barrel;
      barrels.push(barrel);
    }

    const spawnPoints = [];
    for (const [x, z] of this.rawSpawns) {
      if (this.physics.footprintBlocked(x, z, 0.5, 0, 1.8, 0.45)) continue;
      spawnPoints.push({ x, z, yaw: Math.atan2(x, z) });
    }

    let weather = null;
    if (this.theme.weather) {
      weather = makeWeather(this.theme.weather, this.quality);
      group.add(weather.object);
    }

    return {
      id: this.def.id,
      name: this.def.name,
      theme: this.theme,
      group,
      spawnPoints,
      barrels,
      minimapRects: this.rects,
      bounds: { minX: -this.W, maxX: this.W, minZ: -this.D, maxZ: this.D },
      weather
    };
  }
}

// Releases GPU resources of a previously built map (shared cached textures are kept).
export function disposeMap(map) {
  map.group.parent?.remove(map.group);
  map.group.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) m.dispose();
    }
  });
}

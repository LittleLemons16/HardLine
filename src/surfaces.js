// Building surfaces: brick, plaster, cut stone, roof tiles, siding, corrugated iron, floors, window
// panes and distant tower faces. All are drawn close to white so a material's colour does the painting,
// and share one weathering pass: dirt along the ground, slow colour drift, dust or snow on top faces.
import * as THREE from 'three';
import { TEX, defineTextures, normalOf, roughOf, mulberry, speckle, blotches, cracks, drip, wrap9 } from './mapkit.js';
import { driftTex } from './ground.js';

const small = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
const S = small ? 512 : 1024;
const grey = (v, a = 1) => `rgba(${v | 0},${v | 0},${v | 0},${a})`;

defineTextures({
  // 3 m square: 40 courses of 13 bricks, running bond
  brick: { size: S, n: 1.7, draw: (g, s) => {
    const r = mulberry(711), rows = 40, cols = 13, h = s / rows, w = s / cols, m = Math.max(1.2, s / 380);
    g.fillStyle = '#b9b3a8'; g.fillRect(0, 0, s, s); speckle(g, s, r, 5000, 0.16, false, 1.4);
    for (let j = 0; j < rows; j++) for (let i = -1; i <= cols; i++) {
      const seed = mulberry(j * 97 + ((i + cols) % cols) * 13 + 5), v = 168 + seed() * 62, t = seed();
      g.fillStyle = `rgb(${v | 0},${(v * (0.93 + t * 0.07)) | 0},${(v * (0.88 + t * 0.1)) | 0})`;
      const x = i * w + (j % 2 ? w / 2 : 0) + m, y = j * h + m, bw = w - m * 2, bh = h - m * 2;
      g.fillRect(x, y, bw, bh);
      g.fillStyle = 'rgba(255,255,255,0.2)'; g.fillRect(x, y, bw, Math.max(1, bh * 0.12));
      g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(x, y + bh * 0.86, bw, Math.max(1, bh * 0.14));
      if (t > 0.93) { g.fillStyle = 'rgba(40,30,26,0.35)'; g.fillRect(x, y, bw, bh); }
    }
    speckle(g, s, r, 7000, 0.12, false, 1.3); speckle(g, s, r, 4000, 0.1, true, 1.2); blotches(g, s, r, 18, '50,40,34', 0.09, s * 0.05, s * 0.16);
  } },
  // trowelled render with hairline cracks and a few worn-through spots
  plaster: { size: S, n: 1.0, draw: (g, s) => {
    const r = mulberry(722); g.fillStyle = '#e4e0d8'; g.fillRect(0, 0, s, s);
    blotches(g, s, r, 60, '255,252,244', 0.13, s * 0.03, s * 0.14); blotches(g, s, r, 50, '120,108,92', 0.07, s * 0.02, s * 0.12);
    g.lineWidth = Math.max(1, s / 700);
    for (let i = 0; i < 260; i++) { const x = r() * s, y = r() * s, R = s * (0.02 + r() * 0.05), a = r() * 6; g.strokeStyle = r() < 0.5 ? 'rgba(255,255,255,0.1)' : 'rgba(70,60,50,0.07)'; wrap9(g, s, () => { g.beginPath(); g.arc(x, y, R, a, a + 1.4); g.stroke(); }); }
    speckle(g, s, r, 9000, 0.08, false, 1.3); speckle(g, s, r, 5000, 0.08, true, 1.2);
    for (let i = 0; i < 14; i++) { const x = r() * s, y = r() * s, l = s * (0.08 + r() * 0.2), w = s * (0.006 + r() * 0.02); wrap9(g, s, () => drip(g, x, y, l, w, '86,74,58', 0.08)); }
    cracks(g, s, r, 7, 0.32, s / 640);
  } },
  // cut sandstone blocks
  ashlar: { size: S, n: 1.6, draw: (g, s) => {
    const r = mulberry(733), rows = 8, h = s / rows; g.fillStyle = '#8f8674'; g.fillRect(0, 0, s, s);
    for (let j = 0; j < rows; j++) { const n = j % 2 ? 4 : 5, off = j % 2 ? s / 9 : 0; for (let i = 0; i <= n; i++) {
      const q = mulberry(j * 31 + (i % n) * 7 + 3), v = 192 + q() * 42, w = s / n, m = s / 220, x = i * w - off, y = j * h;
      g.fillStyle = `rgb(${v | 0},${(v * 0.965) | 0},${(v * 0.9) | 0})`; g.fillRect(x + m, y + m, w - m * 2, h - m * 2);
      g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(x + m, y + m, w - m * 2, m * 1.4); g.fillStyle = 'rgba(50,40,28,0.24)'; g.fillRect(x + m, y + h - m * 2.6, w - m * 2, m * 1.6);
      for (let c = 0; c < 26; c++) { g.fillStyle = q() < 0.5 ? 'rgba(90,74,52,0.13)' : 'rgba(255,248,230,0.13)'; g.fillRect(x + m + q() * (w - m * 5), y + m + q() * (h - m * 5), s * 0.004 + q() * s * 0.014, s * 0.003); }
    } }
    speckle(g, s, r, 9000, 0.11, false, 1.5); speckle(g, s, r, 5000, 0.1, true, 1.4); blotches(g, s, r, 26, '96,76,50', 0.09, s * 0.03, s * 0.13); cracks(g, s, r, 6, 0.3, s / 600);
  } },
  // rounded clay roof tiles, 12 across and 8 courses in 3 m
  rooftile: { size: S, n: 2.4, draw: (g, s) => {
    const cols = 12, rows = 8, w = s / cols, h = s / rows;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const q = mulberry(j * 53 + i * 11 + 1), v = 176 + q() * 60, x = i * w, y = j * h, gr = g.createLinearGradient(x, 0, x + w, 0);
      const c = (k) => `rgb(${Math.min(255, v * k) | 0},${Math.min(255, v * k * 0.95) | 0},${Math.min(255, v * k * 0.9) | 0})`;
      gr.addColorStop(0, c(0.42)); gr.addColorStop(0.16, c(0.78)); gr.addColorStop(0.45, c(1.12)); gr.addColorStop(0.8, c(0.86)); gr.addColorStop(1, c(0.4));
      g.fillStyle = gr; g.fillRect(x, y, w + 1, h + 1);
      const sh = g.createLinearGradient(0, y, 0, y + h); sh.addColorStop(0, 'rgba(0,0,0,0.5)'); sh.addColorStop(0.14, 'rgba(0,0,0,0.04)'); sh.addColorStop(0.9, 'rgba(255,255,255,0.1)'); sh.addColorStop(1, 'rgba(0,0,0,0.25)');
      g.fillStyle = sh; g.fillRect(x, y, w + 1, h + 1);
    }
    const r = mulberry(744); speckle(g, s, r, 5000, 0.12, false, 1.6); blotches(g, s, r, 30, '60,62,44', 0.13, s * 0.02, s * 0.08);
  } },
  // overlapping boards, 16 to 3 m
  siding: { size: S, n: 1.8, draw: (g, s) => {
    const rows = 16, h = s / rows, r = mulberry(755);
    for (let j = 0; j < rows; j++) { const v = 214 + r() * 22, y = j * h; g.fillStyle = grey(v); g.fillRect(0, y, s, h);
      const q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, 'rgba(0,0,0,0.46)'); q.addColorStop(0.1, 'rgba(0,0,0,0.05)'); q.addColorStop(0.85, 'rgba(255,255,255,0.12)'); q.addColorStop(1, 'rgba(255,255,255,0.2)'); g.fillStyle = q; g.fillRect(0, y, s, h);
      const jx = r() * s; g.fillStyle = 'rgba(0,0,0,0.34)'; g.fillRect(jx, y, Math.max(1, s / 500), h);
      for (let i = 0; i < 26; i++) { g.fillStyle = r() < 0.5 ? 'rgba(80,68,54,0.08)' : 'rgba(255,255,255,0.08)'; g.fillRect(r() * s, y + r() * h, s * (0.04 + r() * 0.2), 1 + r() * 1.6); } }
    blotches(g, s, r, 24, '70,60,46', 0.08, s * 0.02, s * 0.1);
  } },
  // rough round logs, 10 to 3 m
  logs: { size: S, n: 2.4, draw: (g, s) => {
    const rows = 10, h = s / rows, r = mulberry(766);
    for (let j = 0; j < rows; j++) { const v = 176 + r() * 40, y = j * h, q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, grey(v * 0.34)); q.addColorStop(0.2, grey(v * 0.86)); q.addColorStop(0.45, grey(v * 1.15)); q.addColorStop(0.8, grey(v * 0.8)); q.addColorStop(1, grey(v * 0.3)); g.fillStyle = q; g.fillRect(0, y, s, h + 1);
      for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(50,34,20,${0.06 + r() * 0.14})`; g.fillRect(r() * s, y + h * (0.12 + r() * 0.76), s * (0.03 + r() * 0.22), 1 + r() * 1.5); } for (let i = 0; i < 2; i++) { g.fillStyle = 'rgba(46,30,18,0.45)'; g.beginPath(); g.ellipse(r() * s, y + h * (0.3 + r() * 0.4), s * 0.007, s * 0.005, 0, 0, 7); g.fill(); } }
  } },
  // corrugated iron with rust creeping up from the sheet ends
  corrug: { size: S, n: 2.2, draw: (g, s) => {
    const n = 32, w = s / n, r = mulberry(777);
    for (let i = 0; i < n; i++) { const q = g.createLinearGradient(i * w, 0, i * w + w, 0); q.addColorStop(0, grey(112)); q.addColorStop(0.35, grey(206)); q.addColorStop(0.55, grey(226)); q.addColorStop(1, grey(112)); g.fillStyle = q; g.fillRect(i * w, 0, w + 1, s); }
    for (const y of [0, s / 2]) { g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(0, y, s, s / 260); for (let i = 0; i < n; i += 4) { g.fillStyle = grey(70); g.beginPath(); g.arc(i * w + w / 2, y + s * 0.02, s / 240, 0, 7); g.fill(); drip(g, i * w + w / 2, y + s * 0.02, s * (0.04 + r() * 0.12), s * 0.008, '110,62,32', 0.35); } }
    for (let i = 0; i < 26; i++) { const x = r() * s, y = (r() < 0.5 ? 0 : s / 2) - r() * s * 0.03; wrap9(g, s, () => drip(g, x, y, s * (0.04 + r() * 0.16), s * (0.008 + r() * 0.03), '124,68,34', 0.2)); }
    blotches(g, s, r, 20, '130,76,40', 0.1, s * 0.01, s * 0.06); speckle(g, s, r, 3000, 0.1, false, 1.6);
  } },
  boards: { size: small ? 512 : 1024, n: 1.2, draw: (g, s) => {
    const n = 18, w = s / n, r = mulberry(788);
    for (let i = 0; i < n; i++) { const off = r() * s; for (let k = 0; k < 2; k++) { const v = 150 + r() * 62, y = off + (k * s) / 2; for (const o of [-s, 0]) { g.fillStyle = `rgb(${v | 0},${(v * 0.8) | 0},${(v * 0.58) | 0})`; g.fillRect(i * w, y + o, w, s / 2); g.fillStyle = 'rgba(20,12,6,0.6)'; g.fillRect(i * w, y + o, w, s / 420); } }
      for (let q = 0; q < 34; q++) { g.fillStyle = `rgba(60,36,16,${0.05 + r() * 0.12})`; g.fillRect(i * w + r() * w, r() * s, 1 + r() * 1.2, s * (0.05 + r() * 0.3)); } g.fillStyle = 'rgba(16,10,5,0.65)'; g.fillRect(i * w, 0, Math.max(1.5, s / 420), s); }
    blotches(g, s, r, 24, '30,20,12', 0.1, s * 0.03, s * 0.12);
  } },
  tiles: { size: 512, n: 1.0, draw: (g, s) => {
    const n = 8, w = s / n, r = mulberry(799); g.fillStyle = '#75716a'; g.fillRect(0, 0, s, s);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const v = (i + j) % 2 ? 214 + r() * 22 : 158 + r() * 20; g.fillStyle = `rgb(${v | 0},${(v * 0.98) | 0},${(v * 0.94) | 0})`; g.fillRect(i * w + 1.5, j * w + 1.5, w - 3, w - 3); g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(i * w + 1.5, j * w + 1.5, w - 3, 1.5); }
    speckle(g, s, r, 2500, 0.12, false, 1.6); blotches(g, s, r, 22, '60,52,40', 0.12, 12, 60); cracks(g, s, r, 4, 0.4, 1);
  } },
  // 4 x 4 window panes: dark rooms, blinds, curtains and a few lit ones (bottom row)
  panes: { size: 1024, repeat: false, n: 0.2, draw: (g, s) => {
    const w = s / 4, r = mulberry(812);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      const x = i * w, y = j * w, lit = j === 3; g.save(); g.beginPath(); g.rect(x, y, w, w); g.clip();
      const q = g.createLinearGradient(x, y, x, y + w); if (lit) { q.addColorStop(0, '#f6cf8c'); q.addColorStop(1, '#b77d3c'); } else { q.addColorStop(0, '#3c4c5a'); q.addColorStop(0.55, '#1b242c'); q.addColorStop(1, '#10161b'); } g.fillStyle = q; g.fillRect(x, y, w, w);
      const kind = (i + j * 3) % 4, cloth = lit ? 'rgba(236,190,128,0.85)' : ['#8b8578', '#6d5a50', '#5b6873', '#8a7f69'][(i + j) % 4];
      if (kind === 0) for (let k = 0; k < 13; k++) { g.fillStyle = lit ? 'rgba(255,226,170,0.75)' : `rgba(${150 + r() * 20 | 0},${148 + r() * 14 | 0},140,0.75)`; g.fillRect(x, y + k * w * 0.052, w, w * 0.034); }
      else if (kind === 1 || kind === 2) for (const sd of [0, 1]) { const cw = w * (kind === 1 ? 0.3 : 0.2); for (let k = 0; k < 6; k++) { g.fillStyle = cloth; g.globalAlpha = 0.72 + (k % 2) * 0.28; g.fillRect(x + (sd ? w - cw + (k * cw) / 6 : (k * cw) / 6), y, cw / 6 + 1, w); } g.globalAlpha = 1; }
      else { g.fillStyle = lit ? 'rgba(120,70,30,0.5)' : 'rgba(0,0,0,0.4)'; g.fillRect(x + w * 0.12, y + w * 0.55, w * 0.34, w * 0.45); g.fillRect(x + w * 0.6, y + w * 0.4, w * 0.1, w * 0.6); }
      if (!lit) { const k = g.createLinearGradient(x, y + w, x + w, y); k.addColorStop(0.3, 'rgba(190,214,236,0)'); k.addColorStop(0.45, 'rgba(190,214,236,0.24)'); k.addColorStop(0.52, 'rgba(190,214,236,0.04)'); k.addColorStop(0.6, 'rgba(190,214,236,0.18)'); k.addColorStop(0.7, 'rgba(190,214,236,0)'); g.fillStyle = k; g.fillRect(x, y, w, w); }
      g.restore();
    }
  } },
  // 24 m of distant tower: 8 bays by 8 floors
  tower: { size: 512, n: 0.6, draw: (g, s) => {
    const n = 8, w = s / n, r = mulberry(823); g.fillStyle = '#c9c6c0'; g.fillRect(0, 0, s, s);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const v = 62 + r() * 46; g.fillStyle = r() < 0.04 ? '#d9bd92' : `rgb(${v + 34 | 0},${(v * 1.08 + 36) | 0},${(v * 1.18 + 38) | 0})`; g.fillRect(i * w + w * 0.1, j * w + w * 0.24, w * 0.8, w * 0.5); g.fillStyle = 'rgba(200,198,192,0.8)'; g.fillRect(i * w + w * 0.47, j * w + w * 0.24, w * 0.06, w * 0.5); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(i * w, j * w + w * 0.93, w, w * 0.05); }
  } },
  // a spray of leaves on a clear background, used on crossed cards for tree crowns and bushes
  leafcard: { size: 512, repeat: false, n: 0.5, draw: (g, s) => {
    g.clearRect(0, 0, s, s); const r = mulberry(834);
    for (let i = 0; i < 230; i++) { const a = r() * 6.283, R = Math.sqrt(r()) * s * 0.43, x = s / 2 + Math.cos(a) * R, y = s / 2 + Math.sin(a) * R, l = s * (0.03 + r() * 0.034), v = 120 + r() * 110 + (y < s / 2 ? 18 : -14);
      g.save(); g.translate(x, y); g.rotate(r() * 6.283); g.fillStyle = `rgb(${(v * 0.9) | 0},${v | 0},${(v * 0.72) | 0})`; g.beginPath(); g.ellipse(0, 0, l, l * 0.42, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(30,40,20,0.3)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-l, 0); g.lineTo(l, 0); g.stroke(); g.restore(); }
  } },
  wire: { size: 256, n: 0.6, draw: (g, s) => { g.clearRect(0, 0, s, s); g.strokeStyle = '#a9adb0'; g.lineWidth = 5; g.beginPath(); const n = 4, w = s / n; for (let i = -n; i <= n * 2; i++) { g.moveTo(i * w, 0); g.lineTo(i * w + s, s); g.moveTo(i * w, 0); g.lineTo(i * w - s, s); } g.stroke(); } }
});

// Dirt, colour drift and dust or snow in world space, on top of whatever the material already does.
export function weathered(m, th, o = {}) {
  if (m.userData.weathered || m.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile) return m;
  m.userData.weathered = true;
  const snow = !!th.snowCaps, sand = th.floorTex === 'sand';
  const U = { wNoise: { value: driftTex() }, wDirt: { value: new THREE.Color(snow ? 0xe4ecf5 : sand ? 0xc7a472 : th.dirtColor ?? 0x4b4238) }, wTop: { value: new THREE.Color(snow ? 0xf2f6fb : sand ? 0xd9bb88 : 0x8a8272) }, wK: { value: new THREE.Vector4(o.dirt ?? (sand ? 0.5 : 0.62), o.drift ?? 0.3, snow ? 1 : sand ? 0.34 : o.top ?? 0.12, 0) } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wPos, wNor;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wq = vec4(transformed, 1.0); vec3 wn = objectNormal;
        #ifdef USE_INSTANCING
          wq = instanceMatrix * wq; wn = mat3(instanceMatrix) * wn;
        #endif
        wPos = (modelMatrix * wq).xyz; wNor = normalize(mat3(modelMatrix) * wn);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 wPos, wNor; uniform sampler2D wNoise; uniform vec3 wDirt, wTop; uniform vec4 wK;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec2 wuv = abs(wNor.y) > 0.6 ? wPos.xz : vec2(wPos.x + wPos.z, wPos.y);
        float wa = texture2D(wNoise, wuv * 0.045).r, wb = texture2D(wNoise, wuv * vec2(0.31, 0.12) + 0.37).r;
        diffuseColor.rgb *= 1.0 + (wa - 0.5) * wK.y * 1.6 + (wb - 0.5) * wK.y * 0.7;
        float wall = 1.0 - smoothstep(0.35, 0.7, abs(wNor.y));
        float low = (1.0 - smoothstep(0.02, 0.35 + wb * 1.5, wPos.y)) * wall;
        diffuseColor.rgb = mix(diffuseColor.rgb, wDirt * (0.55 + 0.45 * wa) * mix(0.8, 1.0, wK.z), low * wK.x);
        float topf = smoothstep(0.62, 0.86, wNor.y + (wa - 0.5) * 0.35) * step(0.12, wPos.y);
        diffuseColor.rgb = mix(diffuseColor.rgb, wTop, topf * min(1.0, wK.z * (0.55 + wb * 0.9)));`);
  };
  m.customProgramCacheKey = () => 'weathered';
  return m;
}

const std = (o) => new THREE.MeshStandardMaterial(o);
export function surface(tex, color, o = {}) {
  const m = std({ map: TEX[tex](), normalMap: normalOf(tex), roughnessMap: roughOf(tex), color, roughness: o.rough ?? 0.97, metalness: o.metal ?? 0.02, envMapIntensity: o.env ?? 0.5 });
  m.normalScale.setScalar(o.ns ?? 1.1);
  return m;
}

// Named materials every map can build with. A theme may recolour any of them through `paints`.
const PAINTS = {
  brick: ['brick', 0xb07a66], brickDark: ['brick', 0x85605a], brickTan: ['brick', 0xc9a27a], brickWhite: ['brick', 0xe4ddd2], brickGrey: ['brick', 0x8d8c8b],
  stucco: ['plaster', 0xe6dcc6], stuccoWhite: ['plaster', 0xf3f0e8], stuccoYellow: ['plaster', 0xdfb56f], stuccoPink: ['plaster', 0xd9a088], stuccoBlue: ['plaster', 0x9db6c0], stuccoGreen: ['plaster', 0xa7b28c], stuccoGrey: ['plaster', 0xa9a8a4],
  sandstone: ['ashlar', 0xdcc096], limestone: ['ashlar', 0xd8d3c6], inner: ['plaster', 0xd8d2c4], innerGreen: ['plaster', 0xa9b7a2],
  tileRed: ['rooftile', 0xb5603c], tileBrown: ['rooftile', 0x84604a], tileGrey: ['rooftile', 0x6d7074],
  sidingWhite: ['siding', 0xe6e4dd], sidingBlue: ['siding', 0x7c93a3], sidingGreen: ['siding', 0x7f8d72], sidingRed: ['siding', 0x93463a], log: ['logs', 0x9a6f48], logDark: ['logs', 0x6b4a31],
  tin: ['corrug', 0xb9c0c4, { metal: 0.45, rough: 0.8, env: 0.8 }], tinRust: ['corrug', 0xa8714e, { metal: 0.35, rough: 0.9 }], tinBlue: ['corrug', 0x5b7d97, { metal: 0.4, rough: 0.8, env: 0.8 }], tinGreen: ['corrug', 0x67806a, { metal: 0.4, rough: 0.8, env: 0.8 }], tinRed: ['corrug', 0x9b4636, { metal: 0.35, rough: 0.85 }],
  floorWood: ['boards', 0xc6a985], plank: ['boards', 0xa98e6c], plankDark: ['boards', 0x6d5844], floorTile: ['tiles', 0xe3dccf], floorBlue: ['tiles', 0x9dbccb]
};
export function paint(k, key) {
  if (k.mats.has(key)) return key;
  const p = (k.theme.paints && k.theme.paints[key]) || PAINTS[key];
  if (p) k.mat(key, weathered(surface(p[0], p[1], p[2]), k.theme));
  return key;
}
export function basics(k) {
  if (k.hasBasics) return; k.hasBasics = true;
  const m = k.mats, put = (key, mat) => { if (!m.has(key)) k.mat(key, mat); };
  const glow = std({ map: TEX.panes(), emissiveMap: TEX.panes(), emissive: 0xffffff, emissiveIntensity: k.theme.windowLight ?? 0.7, roughness: 0.12, metalness: 0.1, envMapIntensity: 1.3 });
  put('paneLit', glow); put('pane', std({ map: TEX.panes(), roughness: 0.08, metalness: 0.25, envMapIntensity: 1.5 }));
  put('frameWhite', std({ color: 0xe6e3db, roughness: 0.6 })); put('frameDark', std({ color: 0x2d3033, roughness: 0.5, metalness: 0.3 })); put('frameWood', std({ color: 0x5d4029, roughness: 0.8 })); put('frameGreen', std({ color: 0x3f5c49, roughness: 0.7 })); put('frameBlue', std({ color: 0x3c6078, roughness: 0.7 }));
  put('chalk', std({ color: 0xe9e6df, roughness: 0.75 })); put('gun', std({ color: 0x55595e, roughness: 0.6, metalness: 0.5 })); put('plasticRed', std({ color: 0xb8322a, roughness: 0.45 })); put('plasticBlue', std({ color: 0x2a5f9a, roughness: 0.45 })); put('plasticGreen', std({ color: 0x3f7a48, roughness: 0.5 })); put('plasticYellow', std({ color: 0xd9a92e, roughness: 0.5 })); put('plasticWhite', std({ color: 0xe8e8e6, roughness: 0.4 })); put('orange', std({ color: 0xe0652a, roughness: 0.6 }));
  put('leather', std({ color: 0x5a3b2a, roughness: 0.62 })); put('fabric', std({ map: TEX.cloth(), normalMap: normalOf('cloth', 1.1), color: 0x7d8890, roughness: 1 })); put('fabricRed', std({ map: TEX.cloth(), normalMap: normalOf('cloth', 1.1), color: 0x9a4a40, roughness: 1 }));
  put('wire', std({ map: TEX.wire(), alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.6, metalness: 0.6 }));
  const leaf = new THREE.Color(k.theme.foliageColor ?? 0x5d7a3c); for (const [n, t] of [['leaves', 0], ['leavesLight', 0.22]]) put(n, std({ map: TEX.leafcard(), alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.9, envMapIntensity: 0.35, color: leaf.clone().lerp(new THREE.Color(0xd8dc8c), t).multiplyScalar(1.25) }));
  put('pottery', std({ map: TEX.plaster(), normalMap: normalOf('plaster'), color: 0xb5693f, roughness: 0.85 })); put('chalkCloth', std({ map: TEX.cloth(), normalMap: normalOf('cloth', 1.1), color: 0xefe9dc, roughness: 1, side: THREE.DoubleSide })); put('canvas', std({ map: TEX.cloth(), normalMap: normalOf('cloth', 1.1), color: k.theme.canvasColor ?? 0x8c8460, roughness: 1, side: THREE.DoubleSide }));
  put('cardboard', std({ map: TEX.plaster(), color: 0xb58c5c, roughness: 0.95 })); put('hay', std({ map: TEX.cloth(), normalMap: normalOf('cloth', 1.8), color: 0xd2ac58, roughness: 1 })); put('hazardBand', std({ map: TEX.hazard(), roughness: 0.6 })); put('sand', std({ map: TEX.sand(), normalMap: normalOf('sand'), color: 0xe0cfa8, roughness: 0.95 }));
  put('water', std({ color: 0xbfe0ea, roughness: 0.05, transparent: true, opacity: 0.55 })); put('glassPane', std({ color: 0xa9c2c9, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.3, envMapIntensity: 1.6 })); put('poolWater', std({ color: 0x2fa9c0, roughness: 0.06, metalness: 0.15, transparent: true, opacity: 0.86, envMapIntensity: 1.4 }));
  put('towerface', std({ map: TEX.tower(), roughness: 0.85, envMapIntensity: 0.35, color: k.theme.skylineColor ? new THREE.Color(k.theme.skylineColor).lerp(new THREE.Color(0xffffff), 0.45) : 0xc4c8cf }));
}

// dirt, drift and dust on everything textured, so nothing on the map looks freshly made
export function weatherAll(k) { for (const key of ['wall', 'trim', 'concrete', 'metal', 'wood', 'slate', 'hangar', 'rust', 'olive', 'oliveDark', 'pottery', 'brick', 'stucco', 'sandstone', 'canvas']) { const m = k.mats.get(key); if (m && m.map) weathered(m, k.theme); } }

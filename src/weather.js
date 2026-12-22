// Time of day and weather, laid over any map's own look.
import * as THREE from 'three';

export const TIMES = [['map', 'Normal'], ['day', 'Day'], ['sunset', 'Sunset'], ['night', 'Night']], SKIES = [['map', 'Normal'], ['clear', 'Clear'], ['rain', 'Rain'], ['fog', 'Fog'], ['snow', 'Snow']];
const has = (l, v) => l.some(([k]) => k === v);
export const lookOf = (time, sky) => ({ time: has(TIMES, time) ? time : 'map', sky: has(SKIES, sky) ? sky : 'map' });
export const lookName = (o) => [o.time !== 'map' && TIMES.find((t) => t[0] === o.time)[1], o.sky !== 'map' && SKIES.find((t) => t[0] === o.sky)[1]].filter(Boolean).join(', ');
const TIME = {
  day: { skyTop: 0x2b74c4, skyMid: 0x86bfe8, horizon: 0xe6eff2, skyBottom: 0x93a6b0, sunDir: [-0.4, 0.78, 0.36], sunSky: 0xfff8e6, sunGlow: 0.5, sunColor: 0xfff3dc, sunInt: 3.4, cloudLit: 0xffffff, cloudShadow: 0xa3b7ce, stars: 0, hemiSky: 0xdcebff, hemiInt: 1.25, exposure: 1.05, envInt: 0.92, shadowTint: 0xdde9ff, highlightTint: 0xfff6e6, night: 0 },
  sunset: { skyTop: 0x34406e, skyMid: 0xc0705c, horizon: 0xffb469, skyBottom: 0x5b4650, sunDir: [0.78, 0.2, 0.34], sunSky: 0xffd08c, sunGlow: 1.2, sunColor: 0xffa35e, sunInt: 3.3, cloudLit: 0xffb98a, cloudShadow: 0x5b4668, stars: 0.05, fog: 0xd49878, hemiSky: 0xd8bcc0, hemiGround: 0x8a6a52, hemiInt: 1.5, exposure: 1.12, envInt: 0.85, shadowTint: 0xece4f4, highlightTint: 0xffe6c4, night: 0.25 },
  night: { skyTop: 0x050a18, skyMid: 0x0f1b33, horizon: 0x2a3a58, skyBottom: 0x0a0f1a, sunDir: [-0.46, 0.66, -0.4], sunSky: 0xd6e2ff, sunGlow: 0.35, sunColor: 0x9fbaff, sunInt: 1.7, cloudLit: 0x465576, cloudShadow: 0x0c1220, stars: 0.9, fog: 0x18233a, hemiSky: 0x7f98cc, hemiGround: 0x4a4a52, hemiInt: 1.5, exposure: 1.3, envInt: 0.6, bloom: 0.5, shadowTint: 0xc8d6ff, highlightTint: 0xffeacc, night: 1 }
};
const mixHex = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), k).getHex();

export function dress(th, look) {
  if (!look || (look.time === 'map' && look.sky === 'map')) return th; const t = { ...th, ...(TIME[look.time] || {}) }, dark = t.night || 0, grey = dark > 0.6 ? 0x18202e : dark > 0.1 ? 0x8c7672 : 0x9aa5ac;
  if (look.time === 'day') t.fog = 0xcfdfe8;
  if (look.sky !== 'map') t.weather = undefined;
  if (look.sky === 'clear') { t.cloud = 0.3; t.fogNear = (t.fogNear || 60) * 1.2; t.fogFar = (t.fogFar || 260) * 1.2; }
  if (look.sky === 'rain' || look.sky === 'fog' || look.sky === 'snow') {
    const heavy = look.sky === 'fog' ? 0.85 : 0.72; for (const k of ['skyTop', 'skyMid', 'horizon', 'cloudLit']) t[k] = mixHex(t[k], grey, heavy); t.cloudShadow = mixHex(t.cloudShadow, grey, 0.5); t.fog = mixHex(t.fog, grey, heavy); t.cloud = 0.95; t.cloudOpacity = 0.96; t.stars = 0; t.sunGlow = 0.12; t.sunSky = mixHex(t.sunSky, grey, 0.8);
    t.sunInt *= look.sky === 'snow' ? 0.6 : 0.36; t.hemiInt *= 1.12; t.saturation = (t.saturation || 1) * 0.86; t.haze = 0.6;
    if (look.sky === 'fog') { t.fogNear = 3; t.fogFar = 46; } else { t.fogNear = 12; t.fogFar = look.sky === 'rain' ? 120 : 95; }
    if (look.sky === 'snow') t.weather = 'snow'; if (look.sky === 'rain') t.rain = true; t.motes = false; if (dark < 0.6) { t.shadowTint = 0xe6eef6; t.highlightTint = 0xf3f6f8; t.sunColor = mixHex(t.sunColor, 0xdfe6ec, 0.75); t.hemiSky = mixHex(t.hemiSky, 0xd4dde6, 0.7); }
  }
  return t;
}
// how far bots can see compared with a clear day
export const sightOf = (look) => ({ night: 0.62, sunset: 0.95 }[look.time] || 1) * ({ fog: 0.5, rain: 0.82, snow: 0.8 }[look.sky] || 1);

// Rain that stops at roofs: the map's height, seen from above, is kept in a small picture.
export class Rain {
  constructor(physics, bounds, low) {
    const S = 192, w = bounds.maxX - bounds.minX, d = bounds.maxZ - bounds.minZ, top = new Float32Array(S * S);
    for (const b of physics.boxes) { if (b.pass || b.max.y > 60) continue; const i0 = Math.max(0, Math.floor(((b.min.x - bounds.minX) / w) * S)), i1 = Math.min(S - 1, Math.ceil(((b.max.x - bounds.minX) / w) * S) - 1), j0 = Math.max(0, Math.floor(((b.min.z - bounds.minZ) / d) * S)), j1 = Math.min(S - 1, Math.ceil(((b.max.z - bounds.minZ) / d) * S) - 1); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) top[j * S + i] = Math.max(top[j * S + i], b.max.y); }
    this.map = new THREE.DataTexture(top, S, S, THREE.RedFormat, THREE.FloatType); this.map.needsUpdate = true;
    const n = low ? 900 : 2600, off = new Float32Array(n * 6), end = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const a = [Math.random(), Math.random(), Math.random()]; off.set(a, i * 6); off.set(a, i * 6 + 3); end[i * 2 + 1] = 1; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(off, 3)); geo.setAttribute('tail', new THREE.BufferAttribute(end, 1));
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { cam: { value: new THREE.Vector3() }, time: { value: 0 }, top: { value: this.map }, area: { value: new THREE.Vector4(bounds.minX, bounds.minZ, w, d) }, color: { value: new THREE.Color(0.62, 0.7, 0.8) } },
      vertexShader: 'attribute float tail; uniform vec3 cam; uniform float time; uniform sampler2D top; uniform vec4 area; varying float vA; void main() { vec3 B = vec3(26.0, 18.0, 26.0); float sp = 15.0 + fract(position.x * 91.7) * 6.0; vec3 q = position * B; q.y -= time * sp; q.x += time * 1.4; vec3 p = cam + mod(q - cam, B) - B * 0.5; vec2 uv = (p.xz - area.xy) / area.zw; float h = uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0 ? texture2D(top, uv).r : 0.0; vec3 e = p + vec3(-0.045, 0.5, 0.0) * tail; vA = p.y < h - 0.05 || p.y < 0.0 ? 0.0 : (1.0 - tail * 0.85) * smoothstep(13.0, 5.0, distance(p.xz, cam.xz)); gl_Position = vA <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(e, 1.0); }',
      fragmentShader: 'uniform vec3 color; varying float vA; void main() { gl_FragColor = vec4(color, vA * 0.55); }' });
    this.object = new THREE.LineSegments(geo, this.mat); this.object.frustumCulled = false; this.t = 0;
    // little crowns of water where the drops land
    const m = low ? 260 : 900, at = new Float32Array(m * 3); for (let i = 0; i < m * 3; i++) at[i] = Math.random(); const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(at, 3));
    this.splash = new THREE.Points(sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...this.mat.uniforms, px: { value: 700 } },
      vertexShader: 'uniform vec3 cam; uniform float time; uniform float px; uniform sampler2D top; uniform vec4 area; varying float vK; varying float vA; void main() { float n = time * 2.6 + position.z * 9.0, c = floor(n); vK = fract(n); vec2 r = fract(position.xy + vec2(c * 0.377, c * 0.619)); vec2 p = cam.xz + mod(r * 22.0 - cam.xz, 22.0) - 11.0; vec2 uv = (p - area.xy) / area.zw; float h = uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0 ? texture2D(top, uv).r : 0.0; vec4 v = viewMatrix * vec4(p.x, h + 0.035, p.y, 1.0); vA = (1.0 - vK) * smoothstep(11.0, 6.0, length(p - cam.xz)); gl_Position = projectionMatrix * v; gl_PointSize = px * (0.05 + vK * 0.10) / max(0.4, -v.z); }',
      fragmentShader: 'uniform vec3 color; varying float vK; varying float vA; void main() { vec2 q = (gl_PointCoord - 0.5) * vec2(2.0, 5.0); float d = length(q), ringA = smoothstep(0.24, 0.0, abs(d - 0.72)); vec2 u = gl_PointCoord - vec2(0.5, 0.5 - vK * (1.0 - vK) * 1.4); float drop = smoothstep(0.09, 0.03, length(u)); gl_FragColor = vec4(color * 1.25, (ringA * 0.75 + drop * 0.8) * vA); }' })); this.splash.frustumCulled = false; this.object.add(this.splash);
  }
  update(dt, camera, h = 720) { this.t += dt; this.splash.material.uniforms.px.value = h / (2 * Math.tan((camera.fov * Math.PI) / 360)); this.mat.uniforms.time.value = this.t % 600; camera.getWorldPosition(this.mat.uniforms.cam.value); }
  dispose() { this.map.dispose(); this.mat.dispose(); this.splash.material.dispose(); this.splash.geometry.dispose(); this.object.geometry.dispose(); }
}

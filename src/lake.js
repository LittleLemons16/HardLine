// A lake: the shape of its bed (used by walking, bullets, bots and boats) and how it is drawn.
import * as THREE from 'three';
import { driftTex } from './ground.js';

const step = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// An uneven oval round the middle of the map, the same on both sides of the x axis so neither team has it easier.
export class Lake {
  constructor(o) {
    Object.assign(this, { rx: 52, rz: 38, isle: 12, deep: 1.3, level: -0.2 }, o);
    const m = 1.2; this.minX = -this.rx * m; this.maxX = this.rx * m; this.minZ = -this.rz * m; this.maxZ = this.rz * m;
  }
  edge(a) { return 1 + 0.075 * Math.cos(3 * a) - 0.05 * Math.cos(5 * a) + 0.03 * Math.cos(8 * a); }
  // metres of water between here and the nearest bank; below zero on dry land
  reach(x, z) {
    const u = x / this.rx, w = z / this.rz, a = Math.atan2(w, u), out = (this.edge(a) - Math.hypot(u, w)) * Math.min(this.rx, this.rz) * 1.1;
    const b = Math.atan2(z, x), isle = Math.hypot(x, z) - this.isle * (1 + 0.12 * Math.cos(2 * b) + 0.07 * Math.cos(5 * b));
    return Math.min(out, isle);
  }
  // height of the bed, 0 on land
  f(x, z) { if (x <= this.minX || x >= this.maxX || z <= this.minZ || z >= this.maxZ) return 0; const r = this.reach(x, z); return r <= 0 ? 0 : -this.deep * step(-1, 8, r) * Math.min(1, r / 1.6); }
  // a point on the bank, `off` metres out from the water, for reeds, roads and jetties
  bank(a, off = 0) { const e = this.edge(a), x = Math.cos(a) * this.rx * e, z = Math.sin(a) * this.rz * e, l = Math.hypot(x / this.rx ** 2, z / this.rz ** 2); return [x + (x / this.rx ** 2 / l) * off, z + (z / this.rz ** 2 / l) * off]; }
}

// The bed as part of the ground, and the water over it.
export function lakeMeshes(k, lake) {
  const low = k.quality.low, s = low ? 1.7 : 1, W = lake.maxX - lake.minX, H = lake.maxZ - lake.minZ, nx = Math.ceil(W / s), nz = Math.ceil(H / s);
  const bed = new THREE.PlaneGeometry(W, H, nx, nz).rotateX(-Math.PI / 2), p = bed.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, lake.f(p.getX(i), p.getZ(i))); bed.computeVertexNormals();
  const floor = new THREE.Mesh(bed, k.ground.material(undefined, { color: k.theme.floorColor, rough: k.theme.floorRough, env: k.theme.floorEnv })); floor.receiveShadow = k.shadows; k.group.add(floor);
  const geo = new THREE.PlaneGeometry(W, H, nx, nz).rotateX(-Math.PI / 2), q = geo.attributes.position, d = new Float32Array(q.count); for (let i = 0; i < q.count; i++) d[i] = lake.f(q.getX(i), q.getZ(i));
  geo.setAttribute('bed', new THREE.BufferAttribute(d, 1)); geo.translate(0, lake.level, 0);
  const time = k.ground.time, noise = { value: driftTex() }, m = new THREE.MeshStandardMaterial({ color: 0x2a6672, roughness: 0.16, metalness: 0, envMapIntensity: 0.62, transparent: true, depthWrite: false });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { wTime: time, wNoise: noise });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float bed; varying float vBed; varying vec3 vWP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBed = bed; vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vBed; varying vec3 vWP; uniform float wTime; uniform sampler2D wNoise;\nvec3 wRip(vec2 p) { return texture2D(wNoise, p).rgb - 0.5; }')
      .replace('#include <map_fragment>', `
        float dep = clamp((${lake.level.toFixed(2)} - vBed) / ${(lake.deep + lake.level).toFixed(2)}, 0.0, 1.0), wn = texture2D(wNoise, vWP.xz * 0.21 + vec2(wTime * 0.012, -wTime * 0.009)).r;
        float lap = sin(wTime * 0.8 + wn * 9.0) * 0.012, froth = smoothstep(0.075 + lap, 0.02, dep - (wn - 0.5) * 0.06) * smoothstep(0.32, 0.6, texture2D(wNoise, vWP.xz * 0.9 + wTime * 0.02).g + 0.12);
        diffuseColor.rgb = mix(vec3(0.24, 0.42, 0.36), diffuseColor.rgb * 0.55, smoothstep(0.0, 0.75, dep)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.92, 0.92), froth * 0.7);
        diffuseColor.a = mix(0.28, 0.93, smoothstep(0.0, 0.6, dep)) + froth * 0.4;`)
      .replace('#include <normal_fragment_maps>', `
        float wd = distance(vWP, cameraPosition), wf = 1.0 - smoothstep(12.0, 90.0, wd) * 0.72; vec2 wp = vWP.xz;
        vec2 r1 = (wRip(wp * 0.09 + vec2(wTime * 0.011, wTime * 0.007)).rg * 0.16 + wRip(wp.yx * vec2(0.62, 0.3) - vec2(wTime * 0.026, wTime * 0.008)).gb * 0.5 + wRip(wp * vec2(1.1, 1.9) + vec2(-wTime * 0.03, wTime * 0.04)).rb * 0.55) * 0.3 * wf;
        normal = normalize((viewMatrix * vec4(normalize(vec3(r1.x, 1.0, r1.y)), 0.0)).xyz);`);
  };
  m.customProgramCacheKey = () => 'lake';
  const water = new THREE.Mesh(geo, m); water.receiveShadow = false; water.renderOrder = 1; water.name = 'water'; k.group.add(water); return water;
}

// The flat ground round a lake: one sheet with a square hole where the bed goes.
export function floorAround(fw, fd, l) {
  const P = [], I = []; for (const [a, b, c, d] of [[-fw / 2, -fd / 2, fw / 2, l.minZ], [-fw / 2, l.maxZ, fw / 2, fd / 2], [-fw / 2, l.minZ, l.minX, l.maxZ], [l.maxX, l.minZ, fw / 2, l.maxZ]]) { const n = P.length / 3; P.push(a, 0, b, a, 0, d, c, 0, d, c, 0, b); I.push(n, n + 1, n + 2, n, n + 2, n + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((P.length / 3) * 2).fill(0), 2)); g.setIndex(I); return g;
}

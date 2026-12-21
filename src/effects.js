// Pooled visual effects: bullet tracers, GPU point particles,
// bullet-hole decals and a shared flash light. No per-shot allocations.
import * as THREE from 'three';

const PARTICLE_VS = `
attribute float size;
attribute float alpha;
attribute vec3 pcolor;
varying float vAlpha;
varying vec3 vColor;
uniform float uScale;
void main() {
  vAlpha = alpha;
  vColor = pcolor;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = size * uScale / max(0.1, -mv.z);
  gl_Position = projectionMatrix * mv;
}`;
const PARTICLE_FS = `
varying float vAlpha;
varying vec3 vColor;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = dot(c, c) * 4.0;
  if (d > 1.0) discard;
  gl_FragColor = vec4(vColor, vAlpha * (1.0 - d));
}`;

class ParticlePool {
  constructor(scene, count, additive) {
    this.count = count;
    this.pos = new Float32Array(count * 3);
    this.col = new Float32Array(count * 3);
    this.size = new Float32Array(count);
    this.alpha = new Float32Array(count);
    this.vel = new Float32Array(count * 3);
    this.life = new Float32Array(count);
    this.maxLife = new Float32Array(count);
    this.baseSize = new Float32Array(count);
    this.grow = new Float32Array(count);
    this.gravity = new Float32Array(count);
    this.drag = new Float32Array(count);
    this.baseAlpha = new Float32Array(count);
    this.cursor = 0;
    this.alive = 0;
    const geo = new THREE.BufferGeometry();
    this.posAttr = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage);
    this.colAttr = new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage);
    this.sizeAttr = new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage);
    this.alphaAttr = new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', this.posAttr);
    geo.setAttribute('pcolor', this.colAttr);
    geo.setAttribute('size', this.sizeAttr);
    geo.setAttribute('alpha', this.alphaAttr);
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    this.material = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 500 } },
      vertexShader: PARTICLE_VS,
      fragmentShader: PARTICLE_FS,
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending
    });
    this.points = new THREE.Points(geo, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    scene.add(this.points);
  }

  emit(x, y, z, vx, vy, vz, life, size, r, g, b, alpha = 1, gravity = 0, drag = 0, grow = 0) {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.count;
    const i3 = i * 3;
    this.pos[i3] = x; this.pos[i3 + 1] = y; this.pos[i3 + 2] = z;
    this.vel[i3] = vx; this.vel[i3 + 1] = vy; this.vel[i3 + 2] = vz;
    this.col[i3] = r; this.col[i3 + 1] = g; this.col[i3 + 2] = b;
    this.life[i] = life; this.maxLife[i] = life;
    this.baseSize[i] = size; this.size[i] = size;
    this.baseAlpha[i] = alpha; this.alpha[i] = alpha;
    this.gravity[i] = gravity; this.drag[i] = drag; this.grow[i] = grow;
  }

  update(dt) {
    for (let i = 0; i < this.count; i++) {
      if (this.life[i] <= 0) { this.alpha[i] = 0; continue; }
      this.life[i] -= dt;
      const i3 = i * 3;
      const k = Math.max(0, 1 - this.drag[i] * dt);
      this.vel[i3] *= k; this.vel[i3 + 1] = this.vel[i3 + 1] * k - this.gravity[i] * dt; this.vel[i3 + 2] *= k;
      this.pos[i3] += this.vel[i3] * dt;
      this.pos[i3 + 1] += this.vel[i3 + 1] * dt;
      this.pos[i3 + 2] += this.vel[i3 + 2] * dt;
      if (this.pos[i3 + 1] < 0.02 && this.gravity[i] > 0) { this.pos[i3 + 1] = 0.02; this.vel[i3 + 1] *= -0.3; }
      const t = Math.max(0, this.life[i] / this.maxLife[i]);
      this.alpha[i] = this.baseAlpha[i] * t;
      this.size[i] = this.baseSize[i] * (1 + this.grow[i] * (1 - t));
    }
    this.posAttr.needsUpdate = true;
    this.colAttr.needsUpdate = true;
    this.sizeAttr.needsUpdate = true;
    this.alphaAttr.needsUpdate = true;
  }

  clear() { this.life.fill(0); this.alpha.fill(0); }
}

export class Effects {
  constructor(scene, quality) {
    this.scene = scene;
    this.quality = quality;
    const pCount = quality.mobile ? 500 : 1200;
    this.sparks = new ParticlePool(scene, pCount, true);
    this.smoke = new ParticlePool(scene, Math.floor(pCount * 0.6), false);

    // tracers
    this.tracers = [];
    const tGeo = new THREE.BoxGeometry(0.025, 0.025, 1);
    for (let i = 0; i < 48; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffd88a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
      const mesh = new THREE.Mesh(tGeo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      scene.add(mesh);
      this.tracers.push({ mesh, start: new THREE.Vector3(), dir: new THREE.Vector3(), dist: 0, traveled: 0, speed: 0, len: 0, active: false });
    }
    this.tracerCursor = 0;

    // decals: chipped crater with a dusty rim and fine radial cracks
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const halo = g.createRadialGradient(64, 64, 8, 64, 64, 62);
    halo.addColorStop(0, 'rgba(175,166,154,0.5)');
    halo.addColorStop(0.45, 'rgba(120,112,100,0.28)');
    halo.addColorStop(1, 'rgba(90,84,76,0)');
    g.fillStyle = halo; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = 'rgba(28,24,20,0.7)'; g.lineWidth = 1.6;
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + Math.random() * 0.5, len = 26 + Math.random() * 30;
      g.beginPath(); g.moveTo(64 + Math.cos(a) * 9, 64 + Math.sin(a) * 9);
      g.lineTo(64 + Math.cos(a + 0.12) * len * 0.55, 64 + Math.sin(a + 0.12) * len * 0.55);
      g.lineTo(64 + Math.cos(a - 0.08) * len, 64 + Math.sin(a - 0.08) * len);
      g.stroke();
    }
    const rim = g.createRadialGradient(64, 64, 10, 64, 64, 34);
    rim.addColorStop(0, 'rgba(235,228,216,0.45)'); rim.addColorStop(0.85, 'rgba(90,84,76,0.3)'); rim.addColorStop(1, 'rgba(60,55,50,0)');
    g.fillStyle = rim; g.beginPath(); g.arc(64, 64, 34, 0, 7); g.fill();
    const grd = g.createRadialGradient(64, 64, 2, 64, 64, 24);
    grd.addColorStop(0, 'rgba(6,6,6,1)');
    grd.addColorStop(0.45, 'rgba(18,16,14,0.98)');
    grd.addColorStop(0.8, 'rgba(44,40,36,0.75)');
    grd.addColorStop(1, 'rgba(60,55,50,0)');
    g.fillStyle = grd;
    g.beginPath();
    for (let i = 0; i < 15; i++) {
      const a = (i / 15) * Math.PI * 2, rr = i % 2 ? 17 : 23 + Math.random() * 4;
      g.lineTo(64 + Math.cos(a) * rr, 64 + Math.sin(a) * rr);
    }
    g.closePath(); g.fill();
    const decalTex = new THREE.CanvasTexture(c);
    decalTex.colorSpace = THREE.SRGBColorSpace;
    decalTex.anisotropy = 4;
    const decalMat = new THREE.MeshBasicMaterial({ map: decalTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    const decalGeo = new THREE.PlaneGeometry(0.14, 0.14);
    this.decals = [];
    const nDecals = quality.mobile ? 50 : 120;
    for (let i = 0; i < nDecals; i++) {
      const m = new THREE.Mesh(decalGeo, decalMat);
      m.visible = false;
      m.matrixAutoUpdate = false;
      scene.add(m);
      this.decals.push(m);
    }
    this.decalCursor = 0;

    // shared flash light (always in the scene to avoid shader recompiles)
    this.flash = new THREE.PointLight(0xffb060, 0, 14, 2);
    this.flash.position.set(0, -50, 0);
    scene.add(this.flash);
    this.flashTime = 0;
    this.flashPeak = 0;
    this.flashDur = 0.05;

    this._v = new THREE.Vector3();
    this._q = new THREE.Quaternion();
    this._z = new THREE.Vector3(0, 0, 1);
    this._m = new THREE.Matrix4();
    this._s = new THREE.Vector3(1, 1, 1);
  }

  setPointScale(heightPx, fovDeg) {
    const s = heightPx / (2 * Math.tan(THREE.MathUtils.degToRad(fovDeg) / 2));
    this.sparks.material.uniforms.uScale.value = s;
    this.smoke.material.uniforms.uScale.value = s;
  }

  tracer(start, end, color = 0xffd88a, speed = 420, len = 5) {
    const t = this.tracers[this.tracerCursor];
    this.tracerCursor = (this.tracerCursor + 1) % this.tracers.length;
    t.start.copy(start);
    t.dir.subVectors(end, start);
    t.dist = t.dir.length();
    if (t.dist < 0.5) { t.active = false; t.mesh.visible = false; return; }
    t.dir.divideScalar(t.dist);
    t.traveled = 0;
    t.speed = speed;
    t.len = len;
    t.active = true;
    t.mesh.material.color.setHex(color);
    t.mesh.visible = true;
    this._v.copy(start).add(t.dir);
    t.mesh.position.copy(start);
    t.mesh.lookAt(this._v);
  }

  flashAt(pos, intensity = 6, dur = 0.05, color = 0xffb060, distance = 14) {
    if (intensity < this.flashPeak * (this.flashTime / Math.max(1e-3, this.flashDur))) return;
    this.flash.position.copy(pos);
    this.flash.color.setHex(color);
    this.flash.distance = distance;
    this.flashPeak = intensity;
    this.flashTime = dur;
    this.flashDur = dur;
  }

  decal(point, normal) {
    const m = this.decals[this.decalCursor];
    this.decalCursor = (this.decalCursor + 1) % this.decals.length;
    this._v.copy(point).addScaledVector(normal, 0.012);
    this._q.setFromUnitVectors(this._z, normal);
    const s = 0.7 + Math.random() * 0.6;
    this._s.set(s, s, s);
    this._m.compose(this._v, this._q, this._s);
    m.matrix.copy(this._m);
    m.visible = true;
  }

  impact(point, normal, kind = 'concrete') {
    const n = normal;
    const sparkCount = kind === 'metal' ? 8 : 4;
    for (let i = 0; i < sparkCount; i++) {
      const sp = 3 + Math.random() * 5;
      this.sparks.emit(point.x, point.y, point.z,
        (n.x + (Math.random() - 0.5) * 1.4) * sp, (n.y + Math.random() * 0.8) * sp, (n.z + (Math.random() - 0.5) * 1.4) * sp,
        0.15 + Math.random() * 0.2, 0.05, 1, 0.75 + Math.random() * 0.2, 0.35, 1, 14, 2);
    }
    const dust = kind === 'metal' ? [0.45, 0.45, 0.45] : kind === 'wood' ? [0.5, 0.4, 0.28] : [0.62, 0.6, 0.56];
    for (let i = 0; i < 4; i++) {
      this.smoke.emit(point.x, point.y, point.z,
        n.x * 1.5 + (Math.random() - 0.5), n.y * 1.5 + Math.random() * 0.6, n.z * 1.5 + (Math.random() - 0.5),
        0.5 + Math.random() * 0.4, 0.22, dust[0], dust[1], dust[2], 0.55, 0.5, 3, 2.5);
    }
  }

  blood(point, dir) {
    for (let i = 0; i < 10; i++) {
      const sp = 1.5 + Math.random() * 3;
      this.smoke.emit(point.x, point.y, point.z,
        dir.x * sp + (Math.random() - 0.5) * 2, dir.y * sp + Math.random() * 1.5, dir.z * sp + (Math.random() - 0.5) * 2,
        0.35 + Math.random() * 0.3, 0.12 + Math.random() * 0.1, 0.55, 0.03, 0.03, 0.9, 6, 2, 1.5);
    }
  }

  explosion(pos) {
    const fireN = this.quality.mobile ? 30 : 60;
    for (let i = 0; i < fireN; i++) {
      const th = Math.random() * Math.PI * 2, ph = Math.random() * Math.PI * 0.5;
      const sp = 2 + Math.random() * 9;
      this.sparks.emit(pos.x, pos.y + 0.4, pos.z,
        Math.cos(th) * Math.cos(ph) * sp, Math.sin(ph) * sp + 2, Math.sin(th) * Math.cos(ph) * sp,
        0.35 + Math.random() * 0.45, 0.7 + Math.random() * 0.9, 1, 0.45 + Math.random() * 0.35, 0.1, 1, 2, 2.5, 1.2);
    }
    for (let i = 0; i < fireN / 2; i++) {
      const th = Math.random() * Math.PI * 2;
      const sp = 8 + Math.random() * 14;
      this.sparks.emit(pos.x, pos.y + 0.5, pos.z,
        Math.cos(th) * sp, 3 + Math.random() * 10, Math.sin(th) * sp,
        0.5 + Math.random() * 0.8, 0.08, 1, 0.8, 0.4, 1, 18, 0.5);
    }
    for (let i = 0; i < fireN / 2; i++) {
      this.smoke.emit(pos.x + (Math.random() - 0.5) * 1.5, pos.y + 0.5 + Math.random(), pos.z + (Math.random() - 0.5) * 1.5,
        (Math.random() - 0.5) * 3, 1.5 + Math.random() * 3, (Math.random() - 0.5) * 3,
        1.8 + Math.random() * 1.5, 1.4 + Math.random(), 0.16, 0.15, 0.14, 0.7, -0.6, 0.9, 2.5);
    }
    // rolling ground dust ring
    for (let i = 0; i < 16; i++) {
      const th = (i / 16) * Math.PI * 2 + Math.random() * 0.3, sp = 2.5 + Math.random() * 3.5;
      this.smoke.emit(pos.x + Math.cos(th) * 0.4, pos.y + 0.25, pos.z + Math.sin(th) * 0.4,
        Math.cos(th) * sp, 0.25 + Math.random() * 0.4, Math.sin(th) * sp,
        1.1 + Math.random() * 0.9, 0.9 + Math.random() * 0.6, 0.42, 0.36, 0.3, 0.42, 0, 0.75, 2.6);
    }
    this._v.copy(pos); this._v.y += 1.5;
    this.flashAt(this._v, 40, 0.35, 0xff8a30, 26);
  }

  update(dt) {
    this.sparks.update(dt);
    this.smoke.update(dt);
    for (const t of this.tracers) {
      if (!t.active) continue;
      t.traveled += t.speed * dt;
      const head = Math.min(t.traveled, t.dist);
      const tail = Math.min(t.dist, Math.max(0, t.traveled - t.len));
      if (tail >= t.dist - 1e-3 || head - tail < 1e-3) { t.active = false; t.mesh.visible = false; continue; }
      const mid = (head + tail) * 0.5;
      t.mesh.position.copy(t.start).addScaledVector(t.dir, mid);
      t.mesh.scale.set(1, 1, Math.max(0.05, head - tail));
    }
    if (this.flashTime > 0) {
      this.flashTime -= dt;
      this.flash.intensity = Math.max(0, this.flashPeak * (this.flashTime / this.flashDur));
    } else if (this.flash.intensity !== 0) {
      this.flash.intensity = 0;
      this.flashPeak = 0;
    }
  }

  clear() {
    this.sparks.clear();
    this.smoke.clear();
    for (const t of this.tracers) { t.active = false; t.mesh.visible = false; }
    for (const d of this.decals) d.visible = false;
  }
}

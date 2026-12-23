// Post-processing pipeline: HDR render -> ambient occlusion (GTAO) ->
// bloom -> ACES tone mapping / sRGB -> film grade (color grade, sharpening,
// vignette, grain). Desktop gets the full stack; phones get a lighter one.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { Pass } from 'three/addons/postprocessing/Pass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uTexel: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
    uVignette: { value: 0.42 },
    uGrain: { value: 0.028 },
    uSharpen: { value: 0.22 },
    uSaturation: { value: 1.08 },
    uContrast: { value: 1.06 },
    uTint: { value: new THREE.Vector3(1, 1, 1) },
    uShadowTint: { value: new THREE.Vector3(0.96, 0.99, 1.05) },
    uHighlightTint: { value: new THREE.Vector3(1.04, 1.0, 0.95) },
    uLift: { value: 0.012 }
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform float uTime, uVignette, uGrain, uSharpen, uSaturation, uContrast, uLift;
    uniform vec2 uTexel;
    uniform vec3 uTint, uShadowTint, uHighlightTint;
    varying vec2 vUv;

    float hash(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    void main() {
      vec3 col = texture2D(tDiffuse, vUv).rgb;

      // Mild unsharp mask keeps textures crisp after bloom.
      vec3 blur = texture2D(tDiffuse, vUv + vec2(uTexel.x, 0.0)).rgb
                + texture2D(tDiffuse, vUv - vec2(uTexel.x, 0.0)).rgb
                + texture2D(tDiffuse, vUv + vec2(0.0, uTexel.y)).rgb
                + texture2D(tDiffuse, vUv - vec2(0.0, uTexel.y)).rgb;
      col = clamp(col + (col - blur * 0.25) * uSharpen, 0.0, 1.0);

      // Contrast around mid grey, then saturation, then white balance.
      col = clamp((col - 0.5) * uContrast + 0.5, 0.0, 1.0);
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma), col, uSaturation);
      col *= uTint;

      // Split toning: cool shadows, warm highlights, tiny lifted blacks.
      float l2 = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col *= mix(uShadowTint, uHighlightTint, smoothstep(0.05, 0.75, l2));
      col += (1.0 - smoothstep(0.0, 0.35, l2)) * uLift * vec3(0.55, 0.72, 1.0);

      // Lens vignette.
      vec2 q = vUv - 0.5;
      q.x *= 1.25;
      float vig = smoothstep(0.34, 0.86, length(q));
      col *= 1.0 - vig * uVignette;
      col = mix(col, col * vec3(0.92, 0.96, 1.04), vig * uVignette * 0.8);

      // Fine film grain (stronger in shadows), animated at ~24 fps.
      float t = floor(uTime * 24.0);
      float n = hash(vUv * vec2(1920.0, 1080.0) + t * 37.7) - 0.5;
      col += n * uGrain * (1.0 - l2 * 0.7);

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }`
};

// Draws the gun and arms over the finished scene, before bloom and grading, so they get
// the same smoothing, glow and colour as everything else.
class GunPass extends Pass {
  constructor() { super(); this.needsSwap = false; this.enabled = false; this.scene = this.camera = null; }
  render(renderer, writeBuffer, readBuffer) {
    const clear = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(readBuffer); renderer.clearDepth();
    renderer.shadowMap.needsUpdate = true; renderer.render(this.scene, this.camera); renderer.autoClear = clear;
  }
}

export class PostFX {
  constructor(renderer, scene, camera) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());

    // HDR, multisampled target for the main scene.
    const rt = new THREE.WebGLRenderTarget(size.x, size.y, {
      type: THREE.HalfFloatType,
      samples: 0
    });
    this.composer = new EffectComposer(renderer, rt);
    this.composer.setPixelRatio(renderer.getPixelRatio());

    this.renderPass = new RenderPass(scene, camera);
    this.composer.addPass(this.renderPass);

    this.gtao = null; // made on demand by setOptions

    this.gun = new GunPass(); this.composer.addPass(this.gun);

    // Bloom picks up the sun, lamps, muzzle flashes and explosions.
    this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.42, 0.62, 0.92);
    this.composer.addPass(this.bloom);

    this.output = new OutputPass();
    this.composer.addPass(this.output);

    this.grade = new ShaderPass(GradeShader);
    this.grade.renderToScreen = true;
    this.composer.addPass(this.grade);

    this.setSize(window.innerWidth, window.innerHeight);
  }

  setGun(scene, camera) { this.gun.scene = scene; this.gun.camera = camera; }

  setSize(width, height) {
    const pr = this.renderer.getPixelRatio();
    this.composer.setPixelRatio(pr);
    this.composer.setSize(width, height);
    const w = Math.max(1, Math.floor(width * pr));
    const h = Math.max(1, Math.floor(height * pr));
    this.grade.uniforms.uTexel.value.set(1 / w, 1 / h);
  }

  // Ambient occlusion adds contact shading under boxes, walls and props.
  makeAO() {
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    const gtao = new GTAOPass(this.scene, this.camera, size.x, size.y);
    gtao.output = GTAOPass.OUTPUT.Default;
    gtao.updateGtaoMaterial({ distanceExponent: 1.6, thickness: 1.4, samples: 16, distanceFallOff: 0.9, screenSpaceRadius: false });
    gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 4, radiusExponent: 1.4, rings: 2, samples: 16 });
    // glows, name tags and other see-through things cast no contact shadow
    const hide = gtao._overrideVisibility;
    if (hide) gtao._overrideVisibility = function () { hide.call(this); this.scene.traverseVisible((o) => { if (o.isSprite || (o.isMesh && !Array.isArray(o.material) && o.material.depthWrite === false && o.children.length === 0)) this._late.push(o); }); for (const o of this._late) { o.visible = false; this._visibilityCache.push(o); } this._late.length = 0; };
    gtao._late = [];
    this.gtao = gtao;
    this.composer.insertPass(gtao, 1);
  }

  // The player's graphics options (see graphics.js).
  setOptions(s) {
    this.opt = s;
    if (s.gfxAO && !this.gtao) this.makeAO();
    if (this.gtao) this.gtao.enabled = s.gfxAO;
    const samples = Math.min(+s.gfxAA, this.renderer.capabilities.maxSamples);
    for (const rt of [this.composer.renderTarget1, this.composer.renderTarget2]) if (rt.samples !== samples) { rt.samples = samples; rt.dispose(); }
    this.grade.uniforms.uSharpen.value = s.gfxSharpen;
    if (this.theme) this.setTheme(this.theme);
  }

  // Per-map look: exposure, bloom, vignette, grade and optional AO tune.
  setTheme(th) {
    this.theme = th;
    const o = this.opt || { gfxBloom: 1, gfxColor: 1, gfxGrain: true };
    if (this.bloom) {
      this.bloom.enabled = o.gfxBloom > 0;
      this.bloom.strength = (th.bloom ?? 0.42) * o.gfxBloom;
      this.bloom.radius = th.bloomRadius ?? 0.62;
      this.bloom.threshold = th.bloomThreshold ?? 0.92;
    }
    if (this.gtao) {
      this.gtao.blendIntensity = th.ao ?? 0.82;
      this.gtao.updateGtaoMaterial({ radius: th.aoRadius ?? 0.55, scale: th.aoScale ?? 1.25 });
    }
    const u = this.grade.uniforms;
    u.uVignette.value = th.vignette ?? 0.42;
    u.uSaturation.value = (th.saturation ?? 1.1) * o.gfxColor;
    u.uContrast.value = th.contrast ?? 1.07;
    u.uGrain.value = o.gfxGrain ? (th.grain ?? 0.028) : 0;
    const tint = new THREE.Color(th.gradeTint ?? 0xffffff);
    u.uTint.value.set(tint.r, tint.g, tint.b);
    const sh = new THREE.Color(th.shadowTint ?? 0xdce6ff);
    u.uShadowTint.value.set(sh.r, sh.g, sh.b);
    const hl = new THREE.Color(th.highlightTint ?? 0xfff2dd);
    u.uHighlightTint.value.set(hl.r, hl.g, hl.b);
    u.uLift.value = th.lift ?? 0.012;
  }

  render() {
    this.composer.render();
  }
}

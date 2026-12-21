// Printed uniform cloth, shared by the soldiers and the player's own sleeves.
import * as THREE from 'three';

// Irregular blotches built from clusters of discs, tileable, with a fine woven grain.
export function camoTex(base, cols, seed) {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d', { willReadFrequently: true });
  let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  g.fillStyle = base; g.fillRect(0, 0, S, S);
  cols.forEach((col, k) => {
    g.fillStyle = col; const big = k < 2;
    for (let i = 0; i < (big ? 26 : 44); i++) {
      let x = rnd() * S, y = rnd() * S; const a = rnd() * 6.3, n = big ? 9 : 5;
      for (let j = 0; j < n; j++) {
        const r = (big ? 16 : 8) * (0.5 + rnd());
        for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { g.beginPath(); g.ellipse(x + ox, y + oy, r * 1.3, r * 0.8, a, 0, 7); g.fill(); }
        x += Math.cos(a) * r * 1.1 + (rnd() - 0.5) * r; y += Math.sin(a) * r * 1.1 + (rnd() - 0.5) * r;
      }
    }
  });
  const img = g.getImageData(0, 0, S, S), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const n = (rnd() - 0.5) * 22; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}

let field = null;
export const FIELD_CAMO = () => (field ||= camoTex('#5f6a48', ['#465236', '#77805b', '#6b5f43', '#363f2a'], 11));

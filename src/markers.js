// Signs that float over places in the world and slide along the screen edge when they are out of view.
import * as THREE from 'three';
import { sign } from './icons.js';

const _v = new THREE.Vector3();
export class Markers {
  constructor(root) { this.root = root; this.els = []; }
  // list: { x, y, z, text, color, icon, dist (show metres), ping, size }
  draw(camera, list, me) {
    const w = window.innerWidth, h = window.innerHeight, mx = Math.min(w, h) * 0.09 + 20;
    list.forEach((m, i) => {
      let el = this.els[i];
      if (!el) { el = document.createElement('div'); el.className = 'mark'; el.innerHTML = '<i></i><b></b><s></s>'; this.root.appendChild(el); el.k = ''; this.els.push(el); }
      _v.set(m.x, m.y, m.z).applyMatrix4(camera.matrixWorldInverse); const behind = _v.z > -0.1;
      _v.applyMatrix4(camera.projectionMatrix); let x = _v.x, y = _v.y; if (behind) { x = -x; y = -Math.abs(y) - 1; }
      let px = (x * 0.5 + 0.5) * w, py = (0.5 - y * 0.5) * h, off = behind || px < mx || px > w - mx || py < mx || py > h - mx * 1.4;
      if (off) { const cx = w / 2, cy = h / 2, dx = px - cx, dy = py - cy, k = Math.min((w / 2 - mx) / Math.max(1, Math.abs(dx)), (h / 2 - mx * 1.2) / Math.max(1, Math.abs(dy))); px = cx + dx * k; py = cy + dy * k; }
      const d = Math.round(Math.hypot(m.x - me.x, m.z - me.z)), key = `${m.icon}|${m.text}|${m.color}|${m.dist ? d : ''}|${off}|${m.ping}|${m.size}`;
      if (el.k !== key) { el.k = key; el.className = `mark${off ? ' off' : ''}${m.ping ? ' ping' : ''}${m.size ? ' ' + m.size : ''}`; el.style.setProperty('--c', m.color || '#fff'); el.children[0].innerHTML = m.icon ? sign(m.icon) : ''; el.children[1].textContent = m.text || ''; el.children[2].textContent = m.dist ? d + ' m' : ''; el.style.display = ''; }
      el.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) translate(-50%, -50%)`;
    });
    for (let i = list.length; i < this.els.length; i++) if (this.els[i].k !== 'x') { this.els[i].k = 'x'; this.els[i].style.display = 'none'; }
  }
}

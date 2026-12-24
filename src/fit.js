// Screen fit: measures the screen the moment the game opens and after every resize, rotation or
// fullscreen change, then sets the scale every menu, HUD and touch button is drawn at.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Fit {
  constructor() {
    this.probe = document.createElement('div');
    this.probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
    document.body.appendChild(this.probe);
    this.hudScale = 1;
    this.touch = matchMedia('(pointer: coarse)').matches;
    this.btnScale = 1;
    this.measure();
  }

  // Returns true when anything changed.
  measure() {
    // a phone keyboard shrinks the window while typing: that is not a new screen
    if (this.w && /^(INPUT|TEXTAREA)$/.test((document.activeElement || {}).tagName) && window.innerWidth === this.w) return false;
    const w = window.innerWidth, h = window.innerHeight, cs = getComputedStyle(this.probe);
    const px = (v) => parseFloat(v) || 0;
    this.safe = { t: px(cs.paddingTop), r: px(cs.paddingRight), b: px(cs.paddingBottom), l: px(cs.paddingLeft) };
    this.w = w; this.h = h;
    const tall = h > w, small = tall ? w <= 540 : h <= 520, // the same limit as the compact layout in menu.css
      room = w - this.safe.l - this.safe.r;
    const big = this.touch ? Math.min(w / 1100, h / 680) : Math.min(w / 1280, h / 720);
    const ui = small ? (tall ? clamp(w / 400, 0.78, 1.35) : clamp(Math.min(room / 740, h / 368), 0.7, 1.35))
      : tall ? clamp(w / 800, 0.8, 1.6) : big < 1 ? Math.max(0.74, big) : Math.min(2.4, Math.pow(big, 0.75));
    this.ui = Math.round(ui * 1000) / 1000;
    // one step on the touch layout grid (see hudlayout.js), sized for thumbs on any screen
    this.k = clamp(Math.min(room / 800, h / 375), 0.72, 1.5);
    this.hud = (this.touch ? clamp(this.k, 0.72, 1.35) : small ? clamp(Math.min(room / 800, h / 375), 0.72, 1.3) : tall ? clamp(w / 900, 0.8, 1.5) : big < 1 ? Math.max(0.75, big) : Math.min(2.4, Math.pow(big, 0.75))) * this.hudScale;
    const key = [w, h, this.ui, this.hud, this.k, this.btnScale, ...Object.values(this.safe)].join();
    if (key === this.key) return false;
    this.key = key;
    const st = document.documentElement.style;
    st.setProperty('--ui', this.ui);
    st.setProperty('--hud', this.hud.toFixed(3));
    st.setProperty('--bk', (this.k * this.btnScale).toFixed(3));
    st.setProperty('--k', this.k.toFixed(3));
    st.setProperty('--vw', (w / 100 / this.ui).toFixed(3) + 'px');
    st.setProperty('--vh', (h / 100 / this.ui).toFixed(3) + 'px');
    document.body.classList.toggle('fit-small', small);
    document.body.classList.toggle('fit-tall', tall);
    return true;
  }

  // Calls back whenever the screen changes size, including the late changes phones make after rotating.
  watch(fn) {
    let t = 0;
    const go = () => { if (this.measure()) fn(); };
    const soon = () => { go(); clearTimeout(t); t = setTimeout(go, 350); };
    window.addEventListener('resize', soon);
    window.addEventListener('orientationchange', () => { soon(); setTimeout(go, 800); });
    document.addEventListener('fullscreenchange', soon);
    document.addEventListener('focusout', soon);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', soon);
  }
}

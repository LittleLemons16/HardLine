// Makes the side-on gun pictures in public/guns that the menus, the kill feed and the ammo
// counter use. Run it again after changing a gun's shape or adding one:
//   npx vite --port 5174        (in another window)
//   node tools/gun-pictures.cjs [gun id, ...]      needs Playwright with Chromium
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
(async () => {
  const only = process.argv.slice(2), out = path.join(__dirname, '../public/guns'); fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await (await b.newContext({ viewport: { width: 900, height: 520 } })).newPage();
  await p.route(/googleapis|firebase(io|app|database)|apis\.google/, (r) => r.abort());
  await p.goto('http://localhost:5174/', { waitUntil: 'domcontentloaded' }); await p.waitForFunction('window.game', null, { timeout: 30000 });
  const ids = await p.evaluate(async () => { game.renderer.setAnimationLoop(null); const { GUNS, defaultBuild } = await import('/src/weapondata.js'), G = game.ui.gunsmith; G.open(0); G.isOpen = false; cancelAnimationFrame(G.raf); G.renderer.setPixelRatio(1); window.shoot = (id) => {
    G.build = defaultBuild(id); G.previewBuild = null; G.rebuildModel(); G.renderer.setSize(1280, 560, false); G.camera.aspect = 1280 / 560; G.camera.updateProjectionMatrix(); G.frameModel(); G.camera.position.z *= 1.25; G.pivot.rotation.set(0, -Math.PI / 2, 0); G.renderer.toneMappingExposure = 1.7; G.renderer.render(G.scene, G.camera);
    const c = document.createElement('canvas'); c.width = 1280; c.height = 560; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(G.renderer.domElement, 0, 0); const d = x.getImageData(0, 0, 1280, 560).data; let l = 1280, r = 0, t = 560, m = 0;
    for (let j = 0; j < 560; j++) for (let i = 0; i < 1280; i++) if (d[(j * 1280 + i) * 4 + 3] > 40) { if (i < l) l = i; if (i > r) r = i; if (j < t) t = j; if (j > m) m = j; }
    const w = r - l + 1, h = m - t + 1, k = Math.min(360 / w, 150 / h), o = document.createElement('canvas'); o.width = Math.round(w * k); o.height = Math.round(h * k); const y = o.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(c, l, t, w, h, 0, 0, o.width, o.height); return o.toDataURL('image/webp', 0.84); };
  return Object.keys(GUNS); });
  for (const id of ids) { if (only.length && !only.includes(id)) continue; const u = await p.evaluate((i) => window.shoot(i), id); fs.writeFileSync(path.join(out, id + '.webp'), Buffer.from(u.split(',')[1], 'base64')); }
  console.log(ids.length, 'guns', ids.join(' ')); await b.close();
})();

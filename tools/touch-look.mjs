// MAGICIAN: the touch light and the world answering a fingertip (touch.js). Made-up hands through the hands' own
// source: the right index (not casting) pointed at grass, then at the nearest tree; shots/touch-grass.png, touch-tree.png.
import { chromium } from 'playwright-core';
const port = process.env.PORT ?? 5561;
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: false, args: ['--mute-audio', '--window-position=-2400,0', '--ignore-gpu-blocklist', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
try {
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message.slice(0, 160)));
  await p.goto(`http://127.0.0.1:${port}/?sandbox&nomusic&nopad&cam`);
  await p.evaluate(() => localStorage.setItem('magician.intro', '2'));
  await p.waitForFunction(() => !document.getElementById('begin')?.hidden, null, { timeout: 240000 });
  await p.waitForFunction(() => window.__hands?.source === 'mediapipe', null, { timeout: 120000 });
  await p.mouse.click(800, 450); await p.waitForTimeout(1500);
  if (await p.evaluate(() => /PAUSED/.test(document.body.innerText))) { await p.keyboard.press('Enter'); await p.waitForTimeout(500); }
  const aim = await p.evaluate(() => {
    const H = (x, y) => ({ shape: 'other', palm: { x, y: y + 0.1 }, tip: { x, y } });
    window.__aimAt = { x: 0.5, y: 0.75 }; let t = 0;
    window.__hands.use({ name: 'mediapipe', read(dt) { t += dt; const a = window.__aimAt; return { left: null, right: H(a.x + 0.04 * Math.sin(t * 5), a.y) }; } });
    return true;
  });
  await p.waitForTimeout(2500);
  console.log('grass:', JSON.stringify(await p.evaluate(() => { const o = window.__touch.on.find(Boolean); return o ? { tree: Boolean(o.tree), water: o.water, dist: +o.dist.toFixed(1) } : null; })));
  await p.screenshot({ path: 'shots/touch-grass.png' });
  // the nearest tree on screen: look along the view for one
  const found = await p.evaluate(() => {
    const L = window.lab, cam = L.camera, v = new L.THREE.Vector3();
    for (let y = 0.2; y < 0.7; y += 0.03) for (let x = 0.1; x < 0.9; x += 0.03) { v.set(x * 2 - 1, -(y * 2 - 1), 0.5).unproject(cam).sub(cam.position).normalize(); const h = L.world.aim(cam.position, v, 18); if (h.tree) { window.__aimAt = { x, y }; return { x: +x.toFixed(2), y: +y.toFixed(2), dist: +h.dist.toFixed(1) }; } }
    return null;
  });
  console.log('tree on screen:', JSON.stringify(found));
  await p.waitForTimeout(2000);
  console.log('tree:', JSON.stringify(await p.evaluate(() => { const o = window.__touch.on.find(Boolean); return o ? { tree: Boolean(o.tree), dist: +o.dist.toFixed(1) } : null; })));
  await p.screenshot({ path: 'shots/touch-tree.png' });
  console.log(errs.length ? 'errors: ' + errs.join(' | ') : 'no errors');
} finally { await b.close(); }

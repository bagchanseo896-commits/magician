// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: the spellbook in the first person (book3d.js), on a made-up camera (no webcam): at rest; a page held by a
// left pinch and dragged (curling); let go past a third (turning over); turned by the ] key. Shots in shots/book.
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
mkdirSync('shots/book', { recursive: true });
const port = process.env.PORT ?? 5561;
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: false, args: ['--mute-audio', '--window-position=-2400,0', '--ignore-gpu-blocklist', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message.slice(0, 200)));
  await p.goto(`http://127.0.0.1:${port}/?sandbox&nomusic&nopad&cam&allpages${process.env.EXTRA ?? ''}`);
  await p.waitForFunction(() => !document.getElementById('begin')?.hidden, null, { timeout: 240000 });
  await p.waitForFunction(() => window.__hands?.source === 'mediapipe', null, { timeout: 120000 });
  await p.mouse.click(640, 360); await p.waitForTimeout(1200);
  await p.evaluate(() => {
    window.__intro?.hide?.(); const c = document.getElementById('wm-cam'); if (c) c.style.display = 'none';
    window.__fake = { x: 0.3, pinch: 0.9, show: false };
    const H = (x, y, pinch) => ({ shape: 'open', palm: { x, y }, tip: { x, y: y - 0.08 }, pinch });
    window.__hands.use({ name: 'mediapipe', read() { const f = window.__fake; return { left: f.show ? H(f.x, 0.6, f.pinch) : null, right: null, pose: null }; } });
  });
  await p.waitForTimeout(6000);   // (the calibration's words gone)
  await p.screenshot({ path: 'shots/book/1-at-rest.jpg', quality: 88 });
  // held by a left pinch and dragged left
  await p.evaluate(() => Object.assign(window.__fake, { show: true, x: 0.45, pinch: 0.1 }));
  await p.waitForTimeout(400);
  for (let i = 0; i < 10; i++) { await p.evaluate((x) => { window.__fake.x = x; }, 0.45 - i * 0.008); await p.waitForTimeout(60); }
  await p.screenshot({ path: 'shots/book/2-held-curling.jpg', quality: 88 });
  console.log('held', JSON.stringify(await p.evaluate(() => ({ curl: +(window.__hands.curl ?? 0).toFixed(2), paging: window.__hands.paging }))));
  for (let i = 10; i < 22; i++) { await p.evaluate((x) => { window.__fake.x = x; }, 0.45 - i * 0.008); await p.waitForTimeout(60); }
  const before = await p.evaluate(() => document.querySelector('#wm-name')?.textContent);
  await p.evaluate(() => { window.__fake.pinch = 0.9; });
  await p.waitForTimeout(150);
  await p.screenshot({ path: 'shots/book/3-turning-over.jpg', quality: 88 });
  await p.waitForTimeout(600);
  await p.screenshot({ path: 'shots/book/4-turned.jpg', quality: 88 });
  console.log('page', before, '->', await p.evaluate(() => document.querySelector('#wm-name')?.textContent));
  await p.evaluate(() => { window.__fake.show = false; });
  await p.keyboard.press('BracketLeft'); await p.waitForTimeout(170);
  await p.screenshot({ path: 'shots/book/5-key-back.jpg', quality: 88 });
  await p.waitForTimeout(600);
  console.log('after [', await p.evaluate(() => document.querySelector('#wm-name')?.textContent));
  // frames with the book shown
  const fr = await p.evaluate(() => new Promise((done) => { const ts = []; const t0 = performance.now(); const f = (t) => { ts.push(t); if (t - t0 < 5000) requestAnimationFrame(f); else { const d = ts.slice(1).map((v, i) => v - ts[i]).sort((a, b) => a - b); done({ p50: +d[d.length >> 1].toFixed(1), p95: +d[Math.floor(d.length * 0.95)].toFixed(1) }); } }; requestAnimationFrame(f); }));
  console.log('frames', JSON.stringify(fr));
  console.log(errs.length ? 'errors: ' + errs.join(' | ') : 'no errors');
} finally { await b.close(); }

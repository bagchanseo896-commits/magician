// MAGICIAN: the step-by-step lesson after the first calibration (gone through with made-up hands and W to walk), the webcam control line, and no missing files.
// Browser's fake camera (no real webcam). Saves shots/intro-1.png, intro-3.png, hint.png.
import { chromium } from 'playwright-core';
const port = process.env.PORT ?? 5561;
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: false, args: ['--mute-audio', '--window-position=-2400,0', '--ignore-gpu-blocklist', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
try {
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  const errs = [], bad = []; p.on('pageerror', (e) => errs.push(e.message.slice(0, 160))); p.on('response', (r) => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url().split('/').pop()); });
  await p.goto(`http://127.0.0.1:${port}/?sandbox&nomusic&nopad&cam`);
  await p.waitForFunction(() => !document.getElementById('begin')?.hidden, null, { timeout: 240000 });
  await p.waitForFunction(() => window.__hands?.source === 'mediapipe', null, { timeout: 120000 });
  await p.mouse.click(800, 450);
  await p.waitForFunction(() => window.__intro?.shown, null, { timeout: 20000 });
  await p.waitForTimeout(800); if (await p.evaluate(() => /PAUSED/.test(document.body.innerText))) { await p.keyboard.press('Enter'); await p.waitForTimeout(500); }
  await p.waitForTimeout(800); await p.screenshot({ path: 'shots/intro-1.png' });
  // made-up hands, through the hands' own source, to go through each step as a player would
  await p.evaluate(() => {
    const H = (shape, x, y, more = {}) => ({ shape, palm: { x, y }, tip: { x, y: y - 0.08 }, ...more });
    let t = 0; const fake = { name: 'mediapipe', read(dt) { t += dt; const s = window.__intro.step, k = (t % 1.2) / 1.2;
      if (s === 0) { const a = Math.min(0.6, k * 2); return { left: H('fist', 0.5 - 0.2 * Math.cos(a), 0.45 - 0.2 * Math.sin(a)), right: H('fist', 0.5 + 0.2 * Math.cos(a), 0.45 + 0.2 * Math.sin(a)) }; }
      if (s === 2) { const c = t % 2.4; if (c < 0.6) return { left: null, right: H('point', 0.4, 0.4, { pinch: 1.2 }) }; if (c < 1.8) return { left: null, right: H('point', 0.4 + (c - 0.6) * 0.3, 0.4, { pinch: 0.1 }) }; return { left: null, right: H('point', 0.76, 0.4, { pinch: 1.2 }) }; }
      if (s === 3) return { left: H('point', 0.5 - 0.25 * Math.min(1, k / 0.8), 0.5, { pinch: k < 0.8 ? 0.1 : 0.9 }), right: null };   // pinched, dragged, let go
      return { left: null, right: null }; } };
    window.__hands.use(fake);
  });
  await p.waitForFunction(() => window.__intro.step === 1, null, { timeout: 20000 }); console.log('step 1 (look) done');
  await p.waitForTimeout(600); await p.screenshot({ path: 'shots/intro-2.png' });
  await p.keyboard.down('KeyW'); await p.waitForFunction(() => window.__intro.step !== 1, null, { timeout: 30000 }).catch(() => {}); await p.keyboard.up('KeyW');
  console.log('after walking: step', await p.evaluate(() => window.__intro.step));
  await p.waitForTimeout(600); await p.screenshot({ path: 'shots/intro-3.png' });
  await p.waitForFunction(() => window.__intro.step === 3 || !window.__intro.shown, null, { timeout: 30000 }).catch(() => {}); console.log('after the cut: step', await p.evaluate(() => window.__intro.step));
  await p.waitForFunction(() => window.__intro.step === 4 || !window.__intro.shown, null, { timeout: 30000 }).catch(() => {}); console.log('after the page: step', await p.evaluate(() => window.__intro.step));
  await p.keyboard.down('Space'); await p.waitForTimeout(2600); await p.keyboard.up('Space'); await p.waitForFunction(() => window.__intro.step === 5 || !window.__intro.shown, null, { timeout: 15000 }).catch(() => {}); console.log('after floating: step', await p.evaluate(() => window.__intro.step));
  await p.keyboard.down('KeyX'); await p.waitForFunction(() => !window.__intro?.shown, null, { timeout: 20000 }); await p.keyboard.up('KeyX'); console.log('after the crouch: done');
  await p.waitForTimeout(800); await p.screenshot({ path: 'shots/hint.png' });
  console.log(bad.join(', ') || 'no failed requests'); console.log(errs.length ? 'errors: ' + errs.join(' | ') : 'no errors');
} finally { await b.close(); }

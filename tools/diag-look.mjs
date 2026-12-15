// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: the play log's numbers (main.js, Shift+F) on a made-up camera (no webcam), after a few seconds of play with
// made-up hands: open hands swung (a march, from the body: no body here, so no steps), the wheel turned, the water.
// Checks the log fills: each part's ms a frame, the wheel, the walking's counts, the hands' glitches.
import { chromium } from 'playwright-core';
const port = process.env.PORT ?? 5561;
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: false, args: ['--mute-audio', '--window-position=-2400,0', '--ignore-gpu-blocklist', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message.slice(0, 200)));
  await p.goto(`http://127.0.0.1:${port}/?sandbox&nomusic&nopad&cam&allpages`);
  await p.waitForFunction(() => !document.getElementById('begin')?.hidden, null, { timeout: 240000 });
  await p.waitForFunction(() => window.__hands?.source === 'mediapipe', null, { timeout: 120000 });
  await p.mouse.click(640, 360); await p.waitForTimeout(1500);
  await p.evaluate(() => {
    window.__intro?.hide?.();
    const H = (shape, x, y) => ({ shape, palm: { x, y }, tip: { x, y: y - 0.08 }, pts: Array.from({ length: 21 }, (_, i) => ({ x: x + (i % 4) * 0.01, y: y - Math.floor(i / 4) * 0.02, z: 0 })) });
    let t0 = performance.now();
    window.__hands.use({ name: 'mediapipe', read() { const t = (performance.now() - t0) / 1000; if (t < 3) return { left: H('open', 0.3, 0.6), right: H('open', 0.7, 0.6), pose: null }; const a = Math.min(0.4, (t - 3) * 0.3); return { left: H('fist', 0.5 - 0.2 * Math.cos(a), 0.5 + 0.2 * Math.sin(a)), right: H('fist', 0.5 + 0.2 * Math.cos(a), 0.5 - 0.2 * Math.sin(a)), pose: null }; } });
  });
  await p.waitForTimeout(6000);
  const rows = await p.evaluate(() => window.__playLog.rows.slice(-4));
  for (const r of rows) console.log(JSON.stringify(r));
  console.log(errs.length ? 'errors: ' + errs.join(' | ') : 'no errors');
} finally { await b.close(); }

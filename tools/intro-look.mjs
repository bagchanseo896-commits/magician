// MAGICIAN: the how-to-play cards after the first calibration, the webcam control line, and no missing files.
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
  await p.waitForTimeout(1600); await p.screenshot({ path: 'shots/intro-1.png' });
  await p.waitForTimeout(3200); await p.screenshot({ path: 'shots/intro-2.png' }); await p.waitForTimeout(3200); await p.screenshot({ path: 'shots/intro-3.png' });
  await p.waitForFunction(() => !window.__intro?.shown, null, { timeout: 20000 });
  await p.waitForTimeout(800); await p.screenshot({ path: 'shots/hint.png' });
  console.log(bad.join(', ') || 'no failed requests'); console.log(errs.length ? 'errors: ' + errs.join(' | ') : 'no errors');
} finally { await b.close(); }

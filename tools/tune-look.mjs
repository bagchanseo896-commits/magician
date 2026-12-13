// MAGICIAN: the calibration and the tuning panel with the browser's fake camera (no real webcam). Saves
// shots/calibrate.png and shots/tune.png and prints the console's [magician] lines.
import { chromium } from 'playwright-core';
const port = process.env.PORT ?? 5561;
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: false, args: ['--mute-audio', '--window-position=-2400,0', '--ignore-gpu-blocklist', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
try {
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  const errs = [], lines = []; p.on('pageerror', (e) => errs.push(e.message.slice(0, 160))); p.on('console', (m) => { if (m.text().includes('[magician]')) lines.push(m.text()); });
  await p.goto(`http://127.0.0.1:${port}/?sandbox&nomusic&nopad&cam`);
  await p.waitForFunction(() => !document.getElementById('begin')?.hidden, null, { timeout: 240000 });
  await p.waitForFunction(() => window.__hands?.source === 'mediapipe', null, { timeout: 120000 });
  await p.mouse.click(800, 450); await p.waitForTimeout(3000);
  await p.screenshot({ path: 'shots/calibrate.png' });
  await p.waitForTimeout(5000); await p.keyboard.press('KeyT'); await p.waitForTimeout(800);
  await p.screenshot({ path: 'shots/tune.png' });
  await p.waitForTimeout(6000);
  console.log(lines.join('\n') || 'no lines'); console.log(errs.length ? 'errors: ' + errs.join(' | ') : 'no errors');
} finally { await b.close(); }

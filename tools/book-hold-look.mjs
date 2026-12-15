// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: the spellbook held in the first person (book3d.js, the left hand holding it drawn by hand3d.js), on a made-up
// camera (no webcam), the left hand not seen. SET='{"at":[..],"tilt":..}' tries other places. Shots in shots/book.
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
mkdirSync('shots/book', { recursive: true });
const port = process.env.PORT ?? 5561, name = process.env.NAME ?? 'held';
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: false, args: ['--mute-audio', '--window-position=-2400,0', '--ignore-gpu-blocklist', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message.slice(0, 200)));
  await p.goto(`http://127.0.0.1:${port}/?sandbox&nomusic&nopad&cam&allpages${process.env.EXTRA ?? ''}`);
  await p.waitForFunction(() => !document.getElementById('begin')?.hidden, null, { timeout: 240000 });
  await p.waitForFunction(() => window.__hands?.source === 'mediapipe', null, { timeout: 120000 });
  await p.mouse.click(640, 360); await p.waitForTimeout(1200);
  await p.evaluate((set) => {
    window.__intro?.hide?.(); const c = document.getElementById('wm-cam'); if (c) c.style.display = 'none';
    for (const id of ['hint', 'camcheck', 'wm-check']) { const e = document.getElementById(id); if (e) e.style.display = 'none'; }
    window.__hands.use({ name: 'mediapipe', read() { return { left: null, right: null, pose: null }; } });
    if (set) Object.assign(window.__book3d.T, JSON.parse(set));
  }, process.env.SET ?? '');
  await p.waitForTimeout(6000);
  await p.evaluate(() => { for (const e of document.querySelectorAll('#hint, .hint, #camhint')) e.style.display = 'none'; });
  await p.screenshot({ path: `shots/book/${name}.jpg`, quality: 88 });
  console.log(errs.length ? errs.join('\n') : 'no errors');
} finally { await b.close(); }

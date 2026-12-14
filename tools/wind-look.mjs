// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: Wind (no webcam): the ledge on the hill; stepped off it, the fall caught by the wind into a glide, down to
// the foot, and Wind known. Then Wind's page open, levitation (made-up palms up) up to 12 m, let go, a glide down.
// Shots in shots/wind; heights and speeds printed.
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
mkdirSync('shots/wind', { recursive: true });
const port = process.env.PORT ?? 5561;
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: false, args: ['--mute-audio', '--window-position=-2400,0', '--ignore-gpu-blocklist', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message.slice(0, 200)));
  await p.goto(`http://127.0.0.1:${port}/?sandbox&nomusic&nopad&cam`);
  await p.waitForFunction(() => !document.getElementById('begin')?.hidden, null, { timeout: 240000 });
  await p.waitForFunction(() => window.__hands?.source === 'mediapipe', null, { timeout: 120000 });
  await p.mouse.click(640, 360); await p.waitForTimeout(1200);
  await p.evaluate(() => {
    window.__intro?.hide?.(); const c = document.getElementById('wm-cam'); if (c) c.style.display = 'none';
    window.__g = { l: null, r: null };
    window.__hands.use({ name: 'mediapipe', read() { return { left: window.__g.l, right: window.__g.r, pose: null }; } });
    window.lab.teleport(-4, 72, -30, 72);
  });
  await p.waitForTimeout(2500);
  const st = () => p.evaluate(() => { const w = window.lab.walker, f = w.feet; return { x: +f.x.toFixed(1), y: +f.y.toFixed(1), above: +(f.y - window.__reach.world.ground(f.x, f.z)).toFixed(1), vy: +(w.vel?.y ?? 0).toFixed(1), grounded: w.grounded, lift: +(w.lift ?? 0).toFixed(1), wind: window.__nature.places.find((q) => q.key === 'wind').phase }; });
  console.log('on the ledge', JSON.stringify(await st()));
  await p.screenshot({ path: 'shots/wind/1-ledge.jpg', quality: 86 });
  // (stepped off: moved out past the lip)
  await p.evaluate(() => { window.lab.walker.feet.x = -9.6; });
  const log = [];
  for (let i = 0; i < 24; i++) { await p.waitForTimeout(250); const s = await st(); log.push(`${s.above}m vy${s.vy}`); if (i === 4) await p.screenshot({ path: 'shots/wind/2-caught.jpg', quality: 86 }); if (s.grounded && i > 2) break; }
  console.log('falling', log.join(' | '));
  await p.waitForTimeout(4500); console.log('landed', JSON.stringify(await st()));
  await p.screenshot({ path: 'shots/wind/3-known.jpg', quality: 86 });
  console.log(errs.length ? 'errors: ' + errs.join(' | ') : 'no errors');
} finally { await b.close(); }

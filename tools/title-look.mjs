// MAGICIAN: screenshots of the title (loading and ready, with the camera icon), and the HUD in play. No real webcam
// (a fake one, for the camera line). Saves shots/title-loading.png, shots/title.png, shots/play.png.
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';
guard(chromium);
const port = process.env.PORT ?? 5561;
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
try {
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  const errors = []; p.on('pageerror', (e) => errors.push(e.message.slice(0, 200)));
  await p.goto(`http://127.0.0.1:${port}/?sandbox&nomusic&nopad&cam`);
  await p.waitForTimeout(1200); await p.screenshot({ path: 'shots/title-loading.png' });
  await p.waitForFunction(() => !document.getElementById('begin')?.hidden, null, { timeout: 180000 });
  await p.waitForTimeout(1500); await p.screenshot({ path: 'shots/title.png' });
  const q = await b.newPage({ viewport: { width: 1600, height: 900 } });
  q.on('pageerror', (e) => errors.push(e.message.slice(0, 200)));
  await q.goto(`http://127.0.0.1:${port}/?sandbox&capture&nopad&nomusic&demo`);
  await q.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
  await q.evaluate(() => { window.lab.teleport(17.5, -3.2, 20, 8); while (window.__demoT() < 2.05) window.lab.step(1 / 60, 1); });
  await q.waitForTimeout(200); await q.screenshot({ path: 'shots/play.png' });
  console.log(errors.length ? `errors: ${errors.join(' | ')}` : 'no errors');
} finally { await b.close(); }

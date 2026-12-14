// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: the ledge's cliff, seen from below and from its top (no webcam). Shots in shots/wind.
import { chromium } from 'playwright-core';
const port = process.env.PORT ?? 5561;
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: false, args: ['--mute-audio', '--window-position=-2400,0', '--ignore-gpu-blocklist'] });
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message.slice(0, 200)));
  await p.goto(`http://127.0.0.1:${port}/?sandbox&nomusic&nopad`);
  await p.waitForFunction(() => !document.getElementById('begin')?.hidden, null, { timeout: 240000 });
  await p.mouse.click(640, 360); await p.waitForTimeout(1500);
  await p.evaluate(() => { window.__intro?.hide?.(); window.lab.teleport(-32, 66, -8, 73); }); await p.waitForTimeout(2500);
  await p.screenshot({ path: 'shots/wind/6-cliff-below.jpg', quality: 86 });
  await p.evaluate(() => window.lab.teleport(0, 72, -30, 72)); await p.waitForTimeout(2500);
  await p.screenshot({ path: 'shots/wind/7-cliff-top.jpg', quality: 86 });
  console.log(errs.length ? 'errors: ' + errs.join(' | ') : 'no errors');
} finally { await b.close(); }

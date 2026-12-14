// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: Fire, the spell, with made-up hands on a made-up camera (no webcam), no staff: Fire's page open, the right
// index pointed (aim), then the hand opened (thrown). What the hands' stages were, and a shot of it leaving the hand.
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
mkdirSync('shots/fire', { recursive: true });
const port = process.env.PORT ?? 5561;
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: false, args: ['--mute-audio', '--window-position=-2400,0', '--ignore-gpu-blocklist', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message.slice(0, 200)));
  await p.goto(`http://127.0.0.1:${port}/?sandbox&nomusic&nopad&cam&allpages`);
  await p.waitForFunction(() => !document.getElementById('begin')?.hidden, null, { timeout: 240000 });
  await p.waitForFunction(() => window.__hands?.source === 'mediapipe', null, { timeout: 120000 });
  await p.mouse.click(640, 360); await p.waitForTimeout(1200);
  await p.evaluate(() => {
    window.__intro?.hide?.(); const c = document.getElementById('wm-cam'); if (c) c.style.display = 'none';
    const hand = (shape, x, y, s = 0.15) => { const w = { x, y: y + s * 0.5, z: 0 }, pts = [w], bx = [0.3, 0.14, 0, -0.13, -0.25], curl = shape === 'point' ? [1, 0, 1, 1, 1] : [0, 0, 0, 0, 0]; for (let f = 0; f < 5; f++) for (let j = 1; j <= 4; j++) pts.push({ x: x - bx[f] * s, y: y + s * 0.5 - s * (f === 0 ? 0.3 : 0.95) - 0.3 * s * j * (curl[f] ? 0.35 : 1), z: -0.02 * j * s }); return { shape, pts, palm: { x, y }, tip: { x: pts[8].x, y: pts[8].y } }; };
    window.__g = null; window.__mk = hand;
    window.__hands.use({ name: 'mediapipe', read() { return { left: null, right: window.__g, pose: null }; } });
    window.lab.teleport(0, 30, 0, 60);
  });
  await p.keyboard.press('BracketRight'); await p.waitForTimeout(1500);
  console.log('page', await p.evaluate(() => [window.__spells?.key, window.__spells?.known]));
  const stages = new Set(); const watch = setInterval(() => p.evaluate(() => window.__hands.stage).then((s) => stages.add(s)).catch(() => {}), 60);
  await p.evaluate(() => { window.__g = window.__mk('point', 0.6, 0.55); }); await p.waitForTimeout(2200);
  await p.screenshot({ path: 'shots/fire/4-aim.jpg', quality: 86 });
  await p.evaluate(() => { window.__g = window.__mk('open', 0.6, 0.55); }); await p.waitForTimeout(250);
  await p.screenshot({ path: 'shots/fire/5-thrown.jpg', quality: 86 });
  await p.waitForTimeout(1500); clearInterval(watch);
  console.log('stages', [...stages].join(' > '));
  console.log(errs.length ? 'errors: ' + errs.join(' | ') : 'no errors');
} finally { await b.close(); }

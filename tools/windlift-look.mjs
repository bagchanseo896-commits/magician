// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: Wind, the spell (no webcam): its page open, made-up palms turned up and raised lift them up to 12 m; the
// hands put down, they glide down. Heights printed, a shot from up there.
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
mkdirSync('shots/wind', { recursive: true });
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
    // (a flat open hand, palm up: its points spread across and away, at one height; sg turns it over)
    window.__mk = (side, x, y, sg) => { const pts = []; const s = 0.12, d = side === 'right' ? 1 : -1; pts.push({ x, y, z: 0 }); for (let f = 0; f < 5; f++) for (let j = 1; j <= 4; j++) pts.push({ x: x + d * (f - 2) * 0.03 * sg, y: y - 0.004 * j, z: -0.04 * j - 0.02 }); return { shape: 'open', pts, palm: { x, y }, tip: { x: pts[8].x, y: pts[8].y } }; };
    window.__g = { l: null, r: null };
    window.__hands.use({ name: 'mediapipe', read() { return { left: window.__g.l, right: window.__g.r, pose: null }; } });
    window.lab.teleport(0, 30, 0, 60);
  });
  // (to Wind's page: water, fire, then wind)
  for (let k = 0; k < 6 && (await p.evaluate(() => window.__spells.key)) !== 'wind'; k++) { await p.keyboard.press('BracketRight'); await p.waitForTimeout(500); }
  console.log('page', await p.evaluate(() => window.__spells.key));
  let sg = 1;
  for (const s of [1, -1]) { await p.evaluate(([s]) => { window.__g.l = window.__mk('left', 0.35, 0.7, s); window.__g.r = window.__mk('right', 0.65, 0.7, s); }, [s]); await p.waitForTimeout(600); const d = await p.evaluate(() => [window.__lev.dots, window.__lev.mode]); console.log('palms', s, JSON.stringify(d)); if (d[1] === 'float') { sg = s; break; } }
  for (let i = 0; i <= 30; i++) { const y = 0.7 - 0.5 * i / 30; await p.evaluate(([y, s]) => { window.__g.l = window.__mk('left', 0.35, y, s); window.__g.r = window.__mk('right', 0.65, y, s); }, [y, sg]); await p.waitForTimeout(60); }
  await p.waitForTimeout(3500);
  const h = () => p.evaluate(() => { const w = window.lab.walker; return { lift: +(w.lift ?? 0).toFixed(1), x: +w.feet.x.toFixed(1), z: +w.feet.z.toFixed(1), mode: window.__lev.mode }; });
  console.log('raised', JSON.stringify(await h()));
  await p.screenshot({ path: 'shots/wind/4-high.jpg', quality: 86 });
  await p.evaluate(() => { window.__g.l = null; window.__g.r = null; });
  const log = []; for (let i = 0; i < 10; i++) { await p.waitForTimeout(700); log.push(JSON.stringify(await h())); }
  console.log('let go', log.join(' '));
  console.log(errs.length ? 'errors: ' + errs.join(' | ') : 'no errors');
} finally { await b.close(); }

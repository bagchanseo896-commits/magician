// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: Growth, the spell, with made-up hands (no webcam): its page open, the right index pointed (aim), the palm
// turned up (growth poured), a fist (vines bind there), the hand opened (let go). Stages and shots in shots/plant.
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
mkdirSync('shots/plant', { recursive: true });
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
    window.__mk = (shape, x, y, face = 'cam', s = 0.15) => {
      const w = { x, y: y + s * 0.5, z: 0 }, pts = [w], bx = [0.3, 0.14, 0, -0.13, -0.25], curl = shape === 'fist' ? [1, 1, 1, 1, 1] : shape === 'point' ? [1, 0, 1, 1, 1] : [0, 0, 0, 0, 0];
      for (let f = 0; f < 5; f++) for (let j = 1; j <= 4; j++) pts.push({ x: x - bx[f] * s, y: y + s * 0.5 - s * (f === 0 ? 0.3 : 0.95) - 0.3 * s * j * (curl[f] ? 0.35 : 1), z: -0.02 * j * s });
      if (face === 'up') { pts.length = 0; pts.push({ x, y, z: 0 }); for (let f = 0; f < 5; f++) for (let j = 1; j <= 4; j++) pts.push({ x: x + (f - 2) * 0.03 * -1, y: y - 0.004 * j, z: -0.04 * j - 0.02 }); }
      return { shape, pts, palm: { x, y }, tip: { x: pts[8].x, y: pts[8].y } };
    };
    window.__g = null;
    window.__hands.use({ name: 'mediapipe', read() { return { left: null, right: window.__g, pose: null }; } });
    window.__spells.select(window.__SPELLS.findIndex((s) => s.key === 'growth'));
    window.lab.teleport(-15, 0, -15, 20);
  });
  await p.waitForTimeout(2500);
  const set = (shape, x, y, face) => p.evaluate(([s, x, y, f]) => { window.__g = window.__mk(s, x, y, f); }, [shape, x, y, face]);
  const st = () => p.evaluate(() => ({ key: window.__spells.key, stage: window.__growSpell.stage, vines: +window.__growSpell.vines.grown.toFixed(2), lev: window.__lev.mode }));
  await set('point', 0.55, 0.7); await p.waitForTimeout(800); console.log('pointed', JSON.stringify(await st()));
  await set('open', 0.55, 0.7, 'up'); await p.waitForTimeout(1500); console.log('palm up', JSON.stringify(await st()));
  await p.screenshot({ path: 'shots/plant/5-growth.jpg', quality: 86 });
  await set('fist', 0.55, 0.7); await p.waitForTimeout(1500); console.log('fist', JSON.stringify(await st()));
  await p.screenshot({ path: 'shots/plant/6-vines.jpg', quality: 86 });
  await set('open', 0.55, 0.7); await p.waitForTimeout(1200); console.log('opened', JSON.stringify(await st()));
  await set('point', 0.55, 0.7); await p.waitForTimeout(800); await set('fist', 0.55, 0.7); await p.waitForTimeout(1200); console.log('aim then fist', JSON.stringify(await st()));
  await set('open', 0.55, 0.7); await p.waitForTimeout(1000); console.log('opened', JSON.stringify(await st()));
  console.log(errs.length ? 'errors: ' + errs.join(' | ') : 'no errors');
} finally { await b.close(); }

// MAGICIAN (float-look): levitation (levitate.js) with made-up hands: both palms up held, raised (rising), lowered,
// turned (sinking down and landing); both fists the same (nothing); both palms pressed down low (a crouch). The
// height and the frame times, and shots/float-*.png (the game only; no camera picture).
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
const port = process.env.PORT ?? 5561;
mkdirSync('shots', { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: false, args: ['--mute-audio', '--window-position=-2400,0', '--ignore-gpu-blocklist', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
try {
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message.slice(0, 200)));
  await p.goto(`http://127.0.0.1:${port}/?sandbox&nomusic&nopad&cam`);
  await p.evaluate(() => localStorage.setItem('magician.intro', '2'));
  await p.waitForFunction(() => !document.getElementById('begin')?.hidden, null, { timeout: 240000 });
  await p.waitForFunction(() => window.__hands?.source === 'mediapipe', null, { timeout: 120000 });
  await p.mouse.click(800, 450); await p.waitForTimeout(1500);
  if (await p.evaluate(() => /PAUSED/.test(document.body.innerText))) { await p.keyboard.press('Enter'); await p.waitForTimeout(500); }
  await p.evaluate(() => { window.lab.teleport(19, 11, 19, 5); window.lab.walker.pitch = 0.1; });
  await p.evaluate(() => {
    // a hand as the camera gives it: the player's side, which way the palm faces, its height, its shape
    const hand = (side, face, y, shape = 'open') => {
      const x = side === 'right' ? 0.7 : 0.3, s = side === 'right' ? 1 : -1, w = { x, y, z: 0 };
      const off = face === 'up' ? [[0.05 * s, 0, -0.08], [-0.05 * s, 0, -0.08]] : face === 'down' ? [[-0.05 * s, 0, -0.08], [0.05 * s, 0, -0.08]] : [[-0.03 * s, -0.08, 0], [0.03 * s, -0.08, 0]];
      const pts = Array.from({ length: 21 }, () => ({ ...w }));
      pts[5] = { x: x + off[0][0], y: y + off[0][1], z: off[0][2] }; pts[17] = { x: x + off[1][0], y: y + off[1][1], z: off[1][2] };
      pts[8] = { x, y: y - 0.1, z: -0.1 }; pts[9] = { x, y, z: -0.08 };
      return { shape, pts, palm: { x, y }, tip: { x, y: y - 0.1 } };
    };
    window.__plan = null;
    window.__hands.use({ name: 'mediapipe', read() { const a = window.__plan; return a ? { left: hand('left', a.face, a.y, a.shape), right: hand('right', a.face, a.y, a.shape) } : { left: null, right: null }; } });
  });
  const M = async () => { const ts = []; await new Promise((ok) => { const f = (t) => { ts.push(t); if (ts.length < 240) requestAnimationFrame(f); else ok(); }; requestAnimationFrame(f); }); const d = ts.slice(1).map((t, i) => t - ts[i]).sort((a, b) => a - b); return { p50: +d[d.length >> 1].toFixed(1), p95: +d[Math.floor(d.length * 0.95)].toFixed(1), p99: +d[Math.floor(d.length * 0.99)].toFixed(1) }; };
  const set = (o) => p.evaluate((o) => { window.__plan = o; }, o);
  const st = () => p.evaluate(() => ({ lift: +(window.lab.walker.lift ?? 0).toFixed(2), duck: +(window.lab.walker.duck ?? 0).toFixed(2), mode: window.__lev.mode }));
  await p.waitForTimeout(5000); console.log('no hands', JSON.stringify(await p.evaluate(M)));
  await set({ face: 'up', y: 0.62, shape: 'fist' }); await p.waitForTimeout(1500); console.log('both fists up', JSON.stringify(await st()));
  await set({ face: 'cam', y: 0.62 }); await p.waitForTimeout(1500); console.log('open hands to the camera', JSON.stringify(await st()));
  await set({ face: 'up', y: 0.62 }); await p.waitForTimeout(600); console.log('palms up, held', JSON.stringify(await st()));
  for (let y = 0.62; y >= 0.4; y -= 0.01) { await set({ face: 'up', y }); await p.waitForTimeout(30); }
  await p.waitForTimeout(1500); console.log('raised 0.22', JSON.stringify(await st()));
  console.log('floating, frames', JSON.stringify(await p.evaluate(M)));
  await p.screenshot({ path: 'shots/float-up.png' });
  for (let y = 0.4; y <= 0.52; y += 0.01) { await set({ face: 'up', y }); await p.waitForTimeout(30); }
  await p.waitForTimeout(1500); console.log('lowered to 0.52', JSON.stringify(await st()));
  await set({ face: 'cam', y: 0.52 }); await p.waitForTimeout(300); console.log('turned 0.3 s', JSON.stringify(await st()));
  await p.waitForTimeout(2500); console.log('turned 2.8 s (landed)', JSON.stringify(await st()));
  await set({ face: 'down', y: 0.8 }); await p.waitForTimeout(800); console.log('palms down low', JSON.stringify(await st()));
  await set({ face: 'down', y: 0.45 }); await p.waitForTimeout(800); console.log('palms brought up', JSON.stringify(await st()));
  await set(null);
  await p.keyboard.down('Space'); await p.waitForTimeout(1500); console.log('Space held 1.5 s', JSON.stringify(await st())); await p.keyboard.up('Space');
  await p.waitForTimeout(2500); console.log('let go', JSON.stringify(await st()));
  console.log('at the end, frames', JSON.stringify(await p.evaluate(M)));
  console.log(errs.length ? errs : 'no errors');
} finally { await b.close(); }

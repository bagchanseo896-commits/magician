// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: where a made-up right hand lands in the world at a few places in the picture, against the fruit (checks)
import { chromium } from 'playwright-core';
const port = process.env.PORT ?? 5561;
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: false, args: ['--mute-audio', '--window-position=-2400,0', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto(`http://127.0.0.1:${port}/?sandbox&nomusic&nopad&cam`);
  await p.waitForFunction(() => !document.getElementById('begin')?.hidden, null, { timeout: 240000 });
  await p.waitForFunction(() => window.__hands?.source === 'mediapipe', null, { timeout: 120000 });
  await p.mouse.click(640, 360); await p.waitForTimeout(1200);
  await p.evaluate(() => {
    window.__intro?.hide?.();
    window.__mk = (x, y, s = 0.15) => { const w = { x, y: y + s * 0.5, z: 0 }, pts = [w], bx = [0.3, 0.14, 0, -0.13, -0.25]; for (let f = 0; f < 5; f++) for (let j = 1; j <= 4; j++) pts.push({ x: x - bx[f] * s, y: y + s * 0.5 - s * (f === 0 ? 0.3 : 0.95) - 0.3 * s * j, z: -0.02 * j * s }); return { shape: 'open', pts, palm: { x, y }, tip: { x: pts[8].x, y: pts[8].y } }; };
    window.__hands.use({ name: 'mediapipe', read() { return { left: null, right: window.__g, pose: null }; } });
    const P = window.__nature.fruitPlace; window.__P = P; const B = P.bush.getWorldPosition(P.bush.position.clone()); window.lab.teleport(B.x, B.z + 0.8, B.x, B.z - 6);
  });
  await p.waitForTimeout(3000);
  console.log('eye', await p.evaluate(() => window.__reach.eye.toArray().map((v) => +v.toFixed(2))));
  console.log('fruit', await p.evaluate(() => window.__P.fruits.map((f) => f.m.getWorldPosition(f.m.position.clone()).toArray().map((v) => +v.toFixed(2)))));
  for (const [x, y] of [[0.5, 0.5], [0.5, 0.8], [0.5, 1.0], [0.3, 0.8]]) {
    await p.evaluate(([x, y]) => { window.__g = window.__mk(x, y); }, [x, y]); await p.waitForTimeout(500);
    console.log('hand at', x, y, await p.evaluate(() => { const r = window.__reach; const pa = r.pts[1][0].clone().add(r.pts[1][9]).multiplyScalar(0.5); return pa.toArray().map((v) => +v.toFixed(2)); }));
  }
} finally { await b.close(); }

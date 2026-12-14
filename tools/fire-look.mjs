// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: the Fire place (nature.js) with made-up 3D hands on a made-up camera (no webcam): standing by the cold
// campfire, a hand brought down onto the flint again and again until the tinder catches, then fanned over the fire
// until Fire is known. Shots in shots/fire.
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
mkdirSync('shots/fire', { recursive: true });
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
    const hand = (x, y, s = 0.15) => { const w = { x, y: y + s * 0.5, z: 0 }, pts = [w], bx = [0.3, 0.14, 0, -0.13, -0.25]; for (let f = 0; f < 5; f++) for (let j = 1; j <= 4; j++) pts.push({ x: x - bx[f] * s, y: y + s * 0.5 - s * (f === 0 ? 0.3 : 0.95) - 0.3 * s * j, z: -0.02 * j * s }); return { shape: 'open', pts, palm: { x, y }, tip: { x: pts[8].x, y: pts[8].y } }; };
    window.__g = null; window.__mk = hand;
    window.__hands.use({ name: 'mediapipe', read() { return { left: null, right: window.__g, pose: null }; } });
    // (stood 1.3 m back from the flint, facing it)
    const f = window.__nature.places.find((q) => q.key === 'fire'), fx = f.x + 0.95, fz = f.z + 0.35;
    window.__fl = { x: fx, z: fz };
    window.lab.teleport(fx - 1.3, fz - 0.4, fx, fz);
  });
  await p.waitForTimeout(4000);
  const set = (x, y) => p.evaluate(([x, y]) => { window.__g = window.__mk(x, y); }, [x, y]);
  const fire = () => p.evaluate(() => { const f = window.__nature.places.find((q) => q.key === 'fire'); const r = window.__reach, pts = r.on[1] ? r.pts[1] : []; let low = 99, dfl = 99; for (const q of pts) { low = Math.min(low, q.y - r.world.ground(q.x, q.z)); dfl = Math.min(dfl, Math.hypot(q.x - window.__fl.x, q.z - window.__fl.z)); } return { lit: +f.lit.toFixed(2), off: +Math.min(9, f.off).toFixed(2), was: f.was, low: +low.toFixed(2), dfl: +dfl.toFixed(2), phase: f.phase, lean: +(window.__reach.lean).toFixed(2) }; });
  // (where on the view a low hand lands on the flint: looked for)
  let best = null;
  for (const y of [0.74, 0.8, 0.86, 0.92]) for (const x of [0.42, 0.5, 0.58, 0.66]) {
    await set(x, y); await p.waitForTimeout(700);
    const d = await p.evaluate(() => { const r = window.__reach; if (!r.on[1]) return 99; let m = 99; for (const q of r.pts[1]) m = Math.min(m, Math.hypot(q.x - window.__fl.x, q.z - window.__fl.z) + Math.max(0, q.y - window.__reach.world.ground(q.x, q.z)) * 2); return m; });
    if (!best || d < best.d) best = { x, y, d };
  }
  console.log('flint is under', JSON.stringify(best), JSON.stringify(await p.evaluate(() => ({ fr: Boolean(window.__hands.frame?.right), pts: window.__hands.frame?.right?.pts?.length, on: window.__reach.on, lean: window.__reach.lean, want: window.__reach.want }))));
  for (let k = 0; k < 3; k++) { await set(best.x, best.y - 0.3); await p.waitForTimeout(600); console.log('  up', JSON.stringify(await fire())); await set(best.x, best.y); await p.waitForTimeout(600); console.log('struck', k + 1, JSON.stringify(await fire())); if (k === 0) await p.screenshot({ path: 'shots/fire/1-struck.jpg', quality: 86 }); }
  await p.screenshot({ path: 'shots/fire/2-caught.jpg', quality: 86 });
  for (let i = 0; i < 700 && (await fire()).phase === 'play'; i++) { await set(best.x - 0.12 + 0.12 * Math.sin(i / 2), best.y - 0.02); await p.waitForTimeout(40); }
  console.log('fanned', JSON.stringify(await fire()));
  await p.screenshot({ path: 'shots/fire/3-fanned.jpg', quality: 86 });
  await p.waitForTimeout(4500); console.log('then', JSON.stringify(await fire()), await p.evaluate(() => window.__spells?.known ?? null));
  console.log(errs.length ? 'errors: ' + errs.join(' | ') : 'no errors');
} finally { await b.close(); }

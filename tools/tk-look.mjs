// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: Water, the spell (tk.js, tkwater.js), on a made-up camera (no webcam) with made-up hands, its page open:
// gathered away from water (small, out of the air) and by the pond (a stream drawn up, bigger); carried (on the hand,
// the same frame); a fist (a ball); pushed (thrown); pointed again (let fall). Shots in shots/tk; the hand's lag.
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
mkdirSync('shots/tk', { recursive: true });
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
    const hand = (shape, x, y, s = 0.15) => {
      const w = { x, y: y + s * 0.5, z: 0 }, pts = [w], bx = [-0.3, -0.14, 0, 0.13, 0.25], curl = shape === 'fist' ? [1, 1, 1, 1, 1] : shape === 'point' ? [1, 0, 1, 1, 1] : [0, 0, 0, 0, 0];
      for (let f = 0; f < 5; f++) for (let j = 1; j <= 4; j++) { const len = (f === 0 ? 0.25 : 0.3) * s * j * (curl[f] ? 0.35 : 1); pts.push({ x: x + bx[f] * s + (f === 0 ? -0.1 * s * j : 0), y: y + s * 0.5 - s * (f === 0 ? 0.3 : 0.95) - len, z: -0.02 * j * s }); }
      return { shape, pts, palm: { x, y }, tip: { x: pts[8].x, y: pts[8].y } };
    };
    window.__g = null; window.__mk = hand;
    window.__hands.use({ name: 'mediapipe', read() { return { left: null, right: window.__g, pose: null }; } });
    window.__spells.select(window.__SPELLS.findIndex((s) => s.key === 'water'));
  });
  const set = (shape, x, y, s) => p.evaluate(([a, x, y, s]) => { window.__g = a ? window.__mk(a, x, y, s) : null; }, [shape, x, y, s]);
  const st = () => p.evaluate(() => ({ tk: window.__tk.state, form: window.__tk.form, water: window.__tkw.phase, strength: +window.__tkw.strength.toFixed(2), r: +window.__tkw.radius.toFixed(3) }));
  const shot = (n) => p.screenshot({ path: `shots/tk/${n}.jpg`, quality: 86 });
  // how far the water is from the drawn hand, frame by frame, the hand moving
  const lag = () => p.evaluate(() => new Promise((done) => { let n = 0, worst = 0; const f = () => { const w = window.__tkw; if (w.phase === 'held') { /* the water and the palm drawn */ const d = window.__tkLag?.() ?? 0; worst = Math.max(worst, d); } if (++n < 60) requestAnimationFrame(f); else done(+worst.toFixed(4)); }; requestAnimationFrame(f); }));
  const run = async (where, tag) => {
    await p.evaluate((w) => { window.lab.teleport(...w); }, where); await p.waitForTimeout(2500);
    await set('point', 0.62, 0.6); await p.waitForTimeout(620); await shot(`${tag}-1-gathering`); await p.waitForTimeout(400);
    await set('open', 0.62, 0.6); await p.waitForTimeout(500); console.log(tag, 'gathered', JSON.stringify(await st())); await shot(`${tag}-2-held`);
    for (let i = 0; i < 40; i++) { await set('open', 0.6 + 0.08 * Math.sin(i / 6), 0.6 + 0.04 * Math.cos(i / 5)); await p.waitForTimeout(30); }
    console.log(tag, 'carried, worst gap water-hand (m):', await lag());
    await set('fist', 0.6, 0.6); await p.waitForTimeout(150); console.log(tag, 'fist', JSON.stringify(await st())); await shot(`${tag}-3-ball`);
    for (let i = 0; i < 6; i++) { await set('fist', 0.6 - i * 0.07, 0.6 - i * 0.01); await p.waitForTimeout(25); }
    await p.waitForTimeout(150); console.log(tag, 'pushed', JSON.stringify(await st()), 'peak', await p.evaluate(() => window.__tk.peak.toFixed(2))); await shot(`${tag}-4-thrown`);
    await p.waitForTimeout(1500); await set(null); await p.waitForTimeout(700);
    await set('point', 0.62, 0.6); await p.waitForTimeout(1000); await set('open', 0.62, 0.6); await p.waitForTimeout(600); await set('point', 0.62, 0.6); await p.waitForTimeout(500);
    console.log(tag, 'pointed again', JSON.stringify(await st())); await p.waitForTimeout(1200); await set(null); await p.waitForTimeout(700);
  };
  const pond = await p.evaluate(() => { const w = window.__reach.world; let s = 0; for (; s < 20; s += 0.1) if (w.ground(19, -4 + s) < w.water) break; return [19, -4 + s - 2, 19, 5]; });
  // (somewhere with no water within 9 m)
  const dry = await p.evaluate(() => { const w = window.__reach.world; for (let x = -40; x <= 40; x += 4) for (let z = -10; z <= 60; z += 4) { let wet = false; for (let a = 0; a < 16 && !wet; a++) for (let d = 0; d <= 9 && !wet; d += 1) wet = w.ground(x + Math.cos(a) * d, z + Math.sin(a) * d) < w.water; if (!wet) return [x, z, x, z + 20]; } return null; });
  console.log('dry place', dry);
  await run(dry, 'dry');
  await run(pond, 'pond');
  // and the pond touched with no spell: crouched (X; one gesture, one thing: no leaning for a hand held low), leaning to it, an open hand in, moved through it, taken out
  await p.evaluate((w) => { window.lab.teleport(w[0], w[1] + 1.2, w[2], w[3]); }, pond); await p.waitForTimeout(2000);
  await p.keyboard.down('KeyX'); for (let i = 0; i < 70; i++) { await set('open', 0.55, 0.95, 0.1); await p.waitForTimeout(40); }
  const tipsIn = () => p.evaluate(() => { const r = window.__reach, w = r.world; return r.on[1] ? [4, 8, 12, 16, 20].filter((i) => r.pts[1][i].y < w.water).length : -1; });
  console.log('touch: tip', await p.evaluate(() => { const r = window.__reach, w = r.world, q = r.pts[1][8]; return [q.x, q.y, q.z, w.water, w.ground(q.x, q.z), r.eye.y].map((v) => +v.toFixed(2)); }));
  console.log('touch: lean', await p.evaluate(() => window.__reach.lean.toFixed(2)), 'tips in the water', await tipsIn(), 'wet', JSON.stringify(await p.evaluate(() => window.__wave?.wet?.map((x) => +x.toFixed(2)))));
  await shot('touch-1-in');
  for (let i = 0; i < 30; i++) { await set('open', 0.45 + 0.25 * (i / 30), 0.95, 0.1); await p.waitForTimeout(30); }
  await shot('touch-2-moved'); await p.keyboard.up('KeyX'); await p.waitForTimeout(800);
  for (let i = 0; i < 12; i++) { await set('open', 0.6, 0.95 - i * 0.03, 0.1); await p.waitForTimeout(40); }
  await p.waitForTimeout(300); console.log('touch: out, tips in the water', await tipsIn(), 'wet', JSON.stringify(await p.evaluate(() => window.__wave?.wet?.map((x) => +x.toFixed(2)))));
  await shot('touch-3-out');
  console.log(errs.length ? 'errors: ' + errs.join(' | ') : 'no errors');
} finally { await b.close(); }

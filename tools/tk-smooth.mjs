// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: (from the owner: the water held by the hand went in jerks) the water held in an open right hand carried in a
// circle, the hand's pictures coming 12 a second as on the battery, through the game's own easing between pictures
// (camera.js smoothed()). Per frame: how far the drawn palm and the water moved; even steps are smooth, steps of
// nothing then a jump are jerks. RAW=1: the pictures as they came, for comparison.
import { chromium } from 'playwright-core';
const port = process.env.PORT ?? 5561, raw = Boolean(process.env.RAW), hz = Number(process.env.HZ ?? 12);
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: false, args: ['--mute-audio', '--window-position=-2400,0', '--ignore-gpu-blocklist', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message.slice(0, 200)));
  await p.goto(`http://127.0.0.1:${port}/?sandbox&nomusic&nopad&cam&probe&allpages`);
  await p.waitForFunction(() => !document.getElementById('begin')?.hidden, null, { timeout: 240000 });
  await p.waitForFunction(() => window.__hands?.source === 'mediapipe' && window.__smoothed, null, { timeout: 120000 });
  await p.mouse.click(640, 360); await p.waitForTimeout(1200);
  await p.evaluate(([raw, hz]) => {
    window.__intro?.hide?.();
    const hand = (shape, x, y, s = 0.15) => {
      const w = { x, y: y + s * 0.5, z: 0 }, pts = [w], bx = [-0.3, -0.14, 0, 0.13, 0.25], curl = shape === 'point' ? [1, 0, 1, 1, 1] : [0, 0, 0, 0, 0];
      for (let f = 0; f < 5; f++) for (let j = 1; j <= 4; j++) { const len = (f === 0 ? 0.25 : 0.3) * s * j * (curl[f] ? 0.35 : 1); pts.push({ x: x + bx[f] * s + (f === 0 ? -0.1 * s * j : 0), y: y + s * 0.5 - s * (f === 0 ? 0.3 : 0.95) - len, z: -0.02 * j * s }); }
      return { shape, pts, palm: { x, y }, tip: { x: pts[8].x, y: pts[8].y } };
    };
    const sm = window.__smoothed(); let pic = null, stamp = 0, next = 0;
    window.__plan = { shape: 'point', t0: performance.now() };
    window.__hands.use({ name: 'mediapipe', read() {
      const now = performance.now(), P = window.__plan;
      if (now >= next) { const t = (now - P.t0) / 1000, mv = P.shape === 'open' && P.move; pic = hand(P.shape, 0.6 + (mv ? 0.12 * Math.sin(t * 2.4) : 0), 0.6 + (mv ? 0.08 * Math.cos(t * 2.4) : 0)); stamp = now; next = now + 1000 / hz * (0.85 + 0.3 * Math.random()); }
      return raw ? { left: null, right: pic, pose: null } : { ...sm({ left: null, right: pic }, stamp, now), pose: null };
    } });
    window.__spells.select(window.__SPELLS.findIndex((s) => s.key === 'water'));
  }, [raw, hz]);
  await p.waitForTimeout(1500);
  await p.waitForTimeout(900);
  await p.evaluate(() => { window.__plan.shape = 'open'; }); await p.waitForTimeout(800);
  await p.evaluate(() => { window.__plan.move = true; }); await p.waitForTimeout(800);
  const r = await p.evaluate(() => new Promise((done) => {
    const W = [], H = [], gaps = []; let lw = null, lh = null, lt = 0, n = 0;
    const f = (t) => {
      const w = window.__tkw, at = w.at.clone(), pts = window.__reach.pts[1], pa = pts[0].clone().add(pts[9]).multiplyScalar(0.5);
      if (lw && w.phase === 'held') { W.push(at.distanceTo(lw)); H.push(pa.distanceTo(lh)); gaps.push(t - lt); }
      lw = at; lh = pa; lt = t;
      if (++n < 150) requestAnimationFrame(f); else done({ W, H, gaps, phase: w.phase });
    };
    requestAnimationFrame(f);
  }));
  const st = (a) => { const s = [...a].sort((x, y) => x - y), m = a.reduce((x, y) => x + y, 0) / a.length; const still = a.filter((x) => x < m * 0.25).length / a.length; return { mean: +(m * 1000).toFixed(2), p95: +(s[Math.floor(s.length * 0.95)] * 1000).toFixed(2), still: +(still * 100).toFixed(0), jerk: +(Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length) / m).toFixed(2) }; };
  console.log(raw ? 'RAW' : 'EASED', hz + '/s', 'phase', r.phase, 'frames', r.W.length, 'frame ms', +(r.gaps.reduce((x, y) => x + y, 0) / r.gaps.length).toFixed(1));
  console.log(' palm  mm/frame', JSON.stringify(st(r.H)), '(still: % frames not moving; jerk: spread of steps / mean, 0 = even)');
  console.log(' water mm/frame', JSON.stringify(st(r.W)));
  console.log(errs.length ? errs.join('\n') : 'no errors');
} finally { await b.close(); }

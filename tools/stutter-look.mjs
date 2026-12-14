// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: where the frames hitch, with made-up hands (no webcam): each new thing done for the first time and again
// (the water lifted, made a ball, thrown; the vines; the book's pages), the frames around it, and how much memory the
// page makes and throws away a second (what the collector must clear: its pauses are hitches). node tools/stutter-look.mjs
import { chromium } from 'playwright-core';
const port = process.env.PORT ?? 5561;
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: false, args: ['--mute-audio', '--window-position=-2400,0', '--ignore-gpu-blocklist', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--enable-precise-memory-info', '--js-flags=--expose-gc'] });
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const cdp = await p.context().newCDPSession(p); await cdp.send('Performance.enable');
  const errs = []; p.on('pageerror', (e) => errs.push(e.message.slice(0, 200)));
  await p.goto(`http://127.0.0.1:${port}/?sandbox&nomusic&nopad&cam&allpages`);
  await p.waitForFunction(() => !document.getElementById('begin')?.hidden, null, { timeout: 240000 });
  await p.waitForFunction(() => window.__hands?.source === 'mediapipe', null, { timeout: 120000 });
  await p.mouse.click(640, 360); await p.waitForTimeout(1200);
  await p.evaluate(() => {
    window.__intro?.hide?.(); const c = document.getElementById('wm-cam'); if (c) c.style.display = 'none';
    const hand = (side, shape, x, y, face = 'cam', s = 0.15) => {
      const sg = side === 'right' ? 1 : -1, w = { x, y: y + s * 0.5, z: 0 }, pts = [w];
      const bx = [-0.3 * sg, -0.14 * sg, 0, 0.13 * sg, 0.25 * sg], curl = shape === 'fist' ? [1, 1, 1, 1, 1] : shape === 'point' ? [1, 0, 1, 1, 1] : [0, 0, 0, 0, 0];
      for (let f = 0; f < 5; f++) for (let j = 1; j <= 4; j++) { const len = (f === 0 ? 0.25 : 0.3) * s * j * (curl[f] ? 0.35 : 1); pts.push({ x: x + bx[f] * s + (f === 0 ? -0.1 * sg * s * j : 0), y: y + s * 0.5 - s * (f === 0 ? 0.3 : 0.95) - len, z: -0.02 * j * s }); }
      if (face === 'down') { pts[5] = { ...pts[5], z: -0.08, y }; pts[17] = { ...pts[17], z: -0.08, y }; pts[5].x = x - 0.05 * sg; pts[17].x = x + 0.05 * sg; }
      if (face === 'up') { pts.length = 0; pts.push({ x, y, z: 0 }); for (let f = 0; f < 5; f++) for (let j = 1; j <= 4; j++) pts.push({ x: x - (f - 2) * 0.03, y: y - 0.004 * j, z: -0.04 * j - 0.02 }); }
      return { shape, pts, palm: { x, y }, tip: { x: pts[8].x, y: pts[8].y } };
    };
    window.__g = { r: null, l: null }; window.__mk = hand;
    window.__hands.use({ name: 'mediapipe', read() { return { left: window.__g.l, right: window.__g.r, pose: null }; } });
    // every frame's time, with what was being done
    window.__fr = []; window.__ph = 'start';
    let last = performance.now(); const f = (t) => { window.__fr.push([window.__ph, t - last]); last = t; requestAnimationFrame(f); }; requestAnimationFrame(f);
    const w = window.__reach.world; let s = 0; for (; s < 20; s += 0.1) if (w.ground(19, -4 + s) < w.water) break;
    window.lab.teleport(19, -4 + s - 3, 19, 5);
  });
  const heap = async () => { const m = (await cdp.send('Performance.getMetrics')).metrics; return m.find((x) => x.name === 'JSHeapUsedSize').value; };
  // memory made a second: the rises of the heap summed (a fall is the collector)
  let made = 0, falls = 0, prev = await heap(), sampling = true;
  (async () => { while (sampling) { await new Promise((r) => setTimeout(r, 50)); try { const h = await heap(); if (h > prev) made += h - prev; else if (prev - h > 2e5) falls++; prev = h; } catch { return; } } })();
  const set = (r, l = null) => p.evaluate(([r, l]) => { const mk = window.__mk; window.__g.r = r ? mk('right', ...r) : null; window.__g.l = l ? mk('left', ...l) : null; }, [r, l]);
  const phase = (n) => p.evaluate((n) => { window.__ph = n; }, n);
  await p.waitForTimeout(5000);
  const t0 = Date.now(); made = 0; falls = 0;
  await phase('still'); await p.waitForTimeout(3000);
  const stillMade = made / 3, stillFalls = falls; made = 0; falls = 0;
  const water = async (n) => {
    await phase(`lift ${n}`); await set(['point', 0.55, 1.0]); await p.waitForTimeout(1600);
    for (let i = 1; i <= 20; i++) { await set(['open', 0.55 + 0.07 * i / 20, 1.0 - 0.4 * i / 20]); await p.waitForTimeout(40); }
    await p.waitForTimeout(600);
    await phase(`ball ${n}`); await set(['fist', 0.6, 0.58]); await p.waitForTimeout(800);
    await phase(`burst ${n}`); await set(['open', 0.6, 0.58]); await p.waitForTimeout(1200);
  };
  await water(1); await water(2);
  const tkMade = made / ((Date.now() - t0) / 1000 - 3), tkFalls = falls; made = 0; falls = 0;
  await set(null); await p.waitForTimeout(800);
  // the vines: Growth's page, aimed, a fist, let go (twice)
  await p.evaluate(() => window.__spells.select(window.__SPELLS.findIndex((s) => s.key === 'growth')));
  for (const n of [1, 2]) {
    await phase(`aim ${n}`); await set(['point', 0.55, 0.7]); await p.waitForTimeout(700);
    await phase(`grow ${n}`); await set(['open', 0.55, 0.7, 'up']); await p.waitForTimeout(1000);
    await phase(`vines ${n}`); await set(['fist', 0.55, 0.7]); await p.waitForTimeout(1400);
    await phase(`wither ${n}`); await set(['open', 0.55, 0.7]); await p.waitForTimeout(1400);
  }
  // the book's pages turned
  for (let i = 0; i < 8; i++) { await phase(`page ${i + 1}`); await p.keyboard.press(i % 4 < 2 ? 'BracketRight' : 'BracketLeft'); await p.waitForTimeout(600); }
  sampling = false;
  const fr = await p.evaluate(() => window.__fr);
  const by = {}; for (const [ph, d] of fr) (by[ph] ??= []).push(d);
  const rows = Object.entries(by).filter(([k]) => k !== 'start').map(([k, d]) => { d.sort((a, b) => a - b); return `${k.padEnd(9)} n${String(d.length).padStart(4)}  p95 ${d[Math.floor(d.length * 0.95)].toFixed(1).padStart(5)}  worst ${d[d.length - 1].toFixed(1).padStart(6)}  over33 ${d.filter((x) => x > 33).length}`; });
  console.log(rows.join('\n'));
  console.log(`memory made: still ${(stillMade / 1e6).toFixed(2)} MB/s (${stillFalls} collections in 3 s), water ${(tkMade / 1e6).toFixed(2)} MB/s (${tkFalls} collections)`);
  console.log(errs.length ? 'errors: ' + errs.join(' | ') : 'no errors');
} finally { await b.close(); }

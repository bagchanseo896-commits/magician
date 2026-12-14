// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: Water, the spell (tk.js, tkwater.js), on a made-up camera (no webcam) with made-up hands: at the pond with
// the Water page open, the index pointed at it lifts water; then each gesture in turn: carried, a ball, burst, drawn
// out by two hands, whirled, thrown, given back. Shots in shots/tk, and the frames.
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
mkdirSync('shots/tk', { recursive: true });
const port = process.env.PORT ?? 5561;
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: false, args: ['--mute-audio', '--window-position=-2400,0', '--ignore-gpu-blocklist', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message.slice(0, 200))); p.on('console', (m) => { if (m.type() === 'error' && !/404|GPU stall/.test(m.text())) errs.push(m.text().slice(0, 200)); });
  await p.goto(`http://127.0.0.1:${port}/?sandbox&nomusic&nopad&cam&allpages`);
  await p.waitForFunction(() => !document.getElementById('begin')?.hidden, null, { timeout: 240000 });
  await p.waitForFunction(() => window.__hands?.source === 'mediapipe', null, { timeout: 120000 });
  await p.mouse.click(640, 360); await p.waitForTimeout(1200);
  await p.evaluate(() => {
    window.__intro?.hide?.(); const c = document.getElementById('wm-cam'); if (c) c.style.display = 'none';
    // a hand with all its points: shape, at (x, y), the palm to the camera or down
    const hand = (side, shape, x, y, face = 'cam', s = 0.15) => {
      const sg = side === 'right' ? 1 : -1, w = { x, y: y + s * 0.5, z: 0 }, pts = [w];
      const bx = [-0.3 * sg, -0.14 * sg, 0, 0.13 * sg, 0.25 * sg], curl = shape === 'fist' ? [1, 1, 1, 1, 1] : shape === 'point' ? [1, 0, 1, 1, 1] : [0, 0, 0, 0, 0];
      for (let f = 0; f < 5; f++) for (let j = 1; j <= 4; j++) { const len = (f === 0 ? 0.25 : 0.3) * s * j * (curl[f] ? 0.35 : 1); pts.push({ x: x + bx[f] * s + (f === 0 ? -0.1 * sg * s * j : 0), y: y + s * 0.5 - s * (f === 0 ? 0.3 : 0.95) - len, z: -0.02 * j * s }); }
      if (face === 'down') { pts[5] = { ...pts[5], z: -0.08, y: y }; pts[17] = { ...pts[17], z: -0.08, y: y }; pts[5].x = x - 0.05 * sg; pts[17].x = x + 0.05 * sg; }
      return { shape, pts, palm: { x, y }, tip: { x: pts[8].x, y: pts[8].y } };
    };
    window.__g = { r: null, l: null };
    window.__mk = hand;
    window.__hands.use({ name: 'mediapipe', read() { return { left: window.__g.l, right: window.__g.r, pose: null }; } });
    const w = window.__reach.world; let s = 0; for (; s < 20; s += 0.1) if (w.ground(19, -4 + s) < w.water) break;
    window.lab.teleport(19, -4 + s - 3, 19, 5);
  });
  const set = (r, l = null) => p.evaluate(([r, l]) => { const mk = window.__mk; window.__g.r = r ? mk('right', ...r) : null; window.__g.l = l ? mk('left', ...l) : null; }, [r, l]);
  const st = () => p.evaluate(() => ({ tk: window.__tk.state, form: window.__tk.form, stretch: +window.__tk.stretch.toFixed(2), spin: +window.__tk.spin.toFixed(2), water: window.__tkw.phase }));
  const shot = (n) => p.screenshot({ path: `shots/tk/${n}.jpg`, quality: 86 });
  await p.waitForTimeout(5500);
  // (the index pointed low in the view, at the pond)
  const lift = async () => { await set(['point', 0.55, 1.0]); await p.waitForTimeout(1600); for (let i = 1; i <= 20; i++) { await set(['open', 0.55 + 0.07 * i / 20, 1.0 - 0.4 * i / 20]); await p.waitForTimeout(40); } await p.waitForTimeout(500); };
  await set(['point', 0.55, 1.0]); await p.waitForTimeout(800);
  await lift(); await shot('1-lifted'); console.log('lifted', JSON.stringify(await st()));
  for (let i = 0; i < 20; i++) { await set(['open', 0.6 + 0.08 * Math.sin(i * Math.PI / 10), 0.58]); await p.waitForTimeout(50); }
  await set(['open', 0.6, 0.58]); await p.waitForTimeout(300); await set(['fist', 0.6, 0.58]); await p.waitForTimeout(700); await shot('2-ball'); console.log('ball', JSON.stringify(await st()));
  await set(['open', 0.6, 0.58]); await p.waitForTimeout(120); await shot('3-burst'); console.log('burst', JSON.stringify(await st()));
  await p.waitForTimeout(900);
  await lift();
  for (let i = 0; i < 16; i++) { await set(['open', 0.6 + i * 0.008, 0.58], ['open', 0.42 - i * 0.008, 0.58]); await p.waitForTimeout(50); }
  await shot('4-drawn-out'); console.log('two hands', JSON.stringify(await st()));
  await set(['open', 0.62, 0.58]); await p.waitForTimeout(500);
  for (let i = 0; i < 70; i++) { await p.evaluate((i) => { const h = window.__mk('right', 'point', 0.62, 0.58); h.tip = { x: 0.62 + 0.06 * Math.cos(i / 3), y: 0.48 + 0.06 * Math.sin(i / 3) }; window.__g.r = h; }, i); await p.waitForTimeout(30); }
  await shot('5-whirl'); console.log('whirl', JSON.stringify(await st()));
  await set(['open', 0.62, 0.58]); await p.waitForTimeout(400);
  for (let i = 0; i < 5; i++) { await set(['open', 0.5 + i * 0.1, 0.55 - i * 0.03]); await p.waitForTimeout(33); }
  await p.waitForTimeout(250); await shot('6-thrown'); console.log('thrown', JSON.stringify(await st()), await p.evaluate(() => window.__tkw?.phase));
  await p.waitForTimeout(1500);
  await lift();
  await set(['open', 0.62, 0.62, 'down']); await p.waitForTimeout(900); await shot('7-given-back'); console.log('given back', JSON.stringify(await st()));
  const fr = await p.evaluate(() => new Promise((done) => { const ts = []; const t0 = performance.now(); const f = (t) => { ts.push(t); if (t - t0 < 4000) requestAnimationFrame(f); else { const d = ts.slice(1).map((v, i) => v - ts[i]).sort((a, b) => a - b); done({ p50: +d[d.length >> 1].toFixed(1), p95: +d[Math.floor(d.length * 0.95)].toFixed(1), worst: +d.at(-1).toFixed(1) }); } }; requestAnimationFrame(f); }));
  console.log('frames', JSON.stringify(fr));
  console.log(errs.length ? 'errors: ' + [...new Set(errs)].join(' | ') : 'no errors');
} finally { await b.close(); }

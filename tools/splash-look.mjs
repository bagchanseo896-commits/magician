// MAGICIAN (splash-look): touching the water (wave.js) with made-up hands at the pond: an open right hand slapped down onto it,
// dragged along, lifted (a scoop), held, then closed (a squeeze); then a scoop poured. What each did, the wave field
// running, the frame times, and shots/splash-*.png (the game only; no camera picture).
import { chromium } from 'playwright-core';
const port = process.env.PORT ?? 5561;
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
  // stand at the pond's edge looking into it
  await p.evaluate(() => { window.lab.teleport(19, 11, 19, 5); window.lab.walker.pitch = 0.6; });
  await p.evaluate(() => {
    const H = (shape, x, y) => ({ shape, palm: { x, y: y + 0.1 }, tip: { x, y } });
    window.__plan = { shape: 'open', x: 0.5, y: 0.6 }; window.__seen = [];
    window.__hands.use({ name: 'mediapipe', read() { const a = window.__plan; const d = window.__wave?.did ?? []; for (const w of d) if (w && window.__seen.at(-1) !== w) window.__seen.push(w); return { left: null, right: a ? H(a.shape, a.x, a.y) : null }; } });
  });
  const M = async () => { const ts = []; await new Promise((ok) => { const f = (t) => { ts.push(t); if (ts.length < 240) requestAnimationFrame(f); else ok(); }; requestAnimationFrame(f); }); const d = ts.slice(1).map((t, i) => t - ts[i]).sort((a, b) => a - b); return { p50: +d[d.length >> 1].toFixed(1), p95: +d[Math.floor(d.length * 0.95)].toFixed(1), p99: +d[Math.floor(d.length * 0.99)].toFixed(1) }; };
  await p.evaluate(() => { window.__plan = null; }); await p.waitForTimeout(1500);
  console.log('no hands', JSON.stringify(await p.evaluate(M)));
  await p.evaluate(() => { window.__plan = { shape: 'open', x: 0.5, y: 0.3 }; }); await p.waitForTimeout(1000);
  console.log('a hand, not on water', JSON.stringify(await p.evaluate(M)));
  const set = (o) => p.evaluate((o) => { window.__plan = o; }, o);
  const glide = async (from, to, ms, shape) => { const n = Math.max(2, Math.round(ms / 16)); for (let i = 0; i <= n; i++) { const k = i / n; await set({ shape, x: from[0] + (to[0] - from[0]) * k, y: from[1] + (to[1] - from[1]) * k }); await p.waitForTimeout(16); } };
  // where on the view is water? look down the middle
  const at = await p.evaluate(() => { for (let y = 0.95; y > 0.4; y -= 0.02) { const THREE = window.lab.THREE; const c = window.lab.camera; const v = new THREE.Vector3(0, -(y * 2 - 1), 0.5).unproject(c).sub(c.position).normalize(); const h = window.lab.world.aim(c.position, v, 18); if (h.water) return y; } return null; });
  console.log('water at view height', at);
  if (at == null) throw new Error('no water in view');
  const wy = Math.min(0.9, at + 0.1);
  await set(null); await p.waitForTimeout(300);
  await glide([0.5, 0.15], [0.5, wy], 120, 'open');   // slap
  await p.waitForTimeout(200); await p.screenshot({ path: 'shots/splash-slap.png' });
  await glide([0.5, wy], [0.75, wy], 600, 'open');    // drag
  await glide([0.75, wy], [0.25, wy], 600, 'open');
  await p.screenshot({ path: 'shots/splash-drag.png' });
  await glide([0.25, wy], [0.3, 0.3], 150, 'open');   // scoop
  await p.waitForTimeout(800);
  console.log('while waves', JSON.stringify(await p.evaluate(M)));
  console.log('held after scoop', JSON.stringify(await p.evaluate(() => window.__wave.held.map((v) => +v.toFixed(2)))));
  await p.screenshot({ path: 'shots/splash-held.png' });
  await set({ shape: 'fist', x: 0.3, y: 0.3 }); await p.waitForTimeout(300);   // squeeze
  await set({ shape: 'open', x: 0.4, y: 0.3 }); await p.waitForTimeout(200);
  await glide([0.4, 0.3], [0.4, wy], 300, 'open'); await p.waitForTimeout(200);
  await glide([0.4, wy], [0.45, 0.35], 150, 'open'); await p.waitForTimeout(300);   // scoop again
  await set({ shape: 'other', x: 0.45, y: 0.35 }); await p.waitForTimeout(1200);   // pour
  await p.screenshot({ path: 'shots/splash-pour.png' });
  const r = await p.evaluate(async () => {
    const ts = []; await new Promise((ok) => { const f = (t) => { ts.push(t); if (ts.length < 240) requestAnimationFrame(f); else ok(); }; requestAnimationFrame(f); });
    const d = ts.slice(1).map((t, i) => t - ts[i]).sort((a, b) => a - b);
    return { seen: window.__seen, rippleOn: window.lab.air?.uniforms?.uRipOn?.value ?? null, p50: +d[d.length >> 1].toFixed(1), p95: +d[Math.floor(d.length * 0.95)].toFixed(1), p99: +d[Math.floor(d.length * 0.99)].toFixed(1) };
  });
  console.log(JSON.stringify(r));
  console.log(errs.length ? 'errors: ' + errs.join(' | ') : 'no errors');
} finally { await b.close(); }

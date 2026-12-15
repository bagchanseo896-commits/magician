// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: what is built for the card the first time it is used, after loading (a picture stops while it is: the first
// page turned did, 80 ms), with made-up hands (no webcam): each thing done in turn, the shader programs and the
// longest frame it brought. Needs ?probe (the renderer on window). node tools/firsts-look.mjs
import { chromium } from 'playwright-core';
const port = process.env.PORT ?? 5561;
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: false, args: ['--mute-audio', '--window-position=-2400,0', '--ignore-gpu-blocklist', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message.slice(0, 200)));
  await p.goto(`http://127.0.0.1:${port}/?sandbox&nomusic&nopad&cam&probe${process.env.ALL ? '&allpages' : ''}`);
  await p.waitForFunction(() => !document.getElementById('begin')?.hidden, null, { timeout: 240000 });
  await p.waitForFunction(() => window.__hands?.source === 'mediapipe', null, { timeout: 120000 });
  await p.mouse.click(640, 360); await p.waitForTimeout(1200);
  await p.evaluate(() => {
    window.__intro?.hide?.(); const c = document.getElementById('wm-cam'); if (c) c.style.display = 'none';
    const hand = (side, shape, x, y, face = 'cam', s = 0.15) => {
      const sg = side === 'right' ? 1 : -1, w = { x, y: y + s * 0.5, z: 0 }, pts = [w];
      const bx = [-0.3 * sg, -0.14 * sg, 0, 0.13 * sg, 0.25 * sg], curl = shape === 'fist' ? [1, 1, 1, 1, 1] : shape === 'point' ? [1, 0, 1, 1, 1] : [0, 0, 0, 0, 0];
      for (let f = 0; f < 5; f++) for (let j = 1; j <= 4; j++) { const len = (f === 0 ? 0.25 : 0.3) * s * j * (curl[f] ? 0.35 : 1); pts.push({ x: x + bx[f] * s + (f === 0 ? -0.1 * sg * s * j : 0), y: y + s * 0.5 - s * (f === 0 ? 0.3 : 0.95) - len, z: -0.02 * j * s }); }
      if (face === 'up') { pts.length = 0; pts.push({ x, y, z: 0 }); for (let f = 0; f < 5; f++) for (let j = 1; j <= 4; j++) pts.push({ x: x - (f - 2) * 0.03, y: y - 0.004 * j, z: -0.04 * j - 0.02 }); }
      return { shape, pts, palm: { x, y }, tip: { x: pts[8].x, y: pts[8].y } };
    };
    window.__g = { r: null, l: null }; window.__mk = hand;
    window.__hands.use({ name: 'mediapipe', read() { return { left: window.__g.l, right: window.__g.r, pose: null }; } });
    window.__worst = 0; let last = performance.now(); const f = (t) => { window.__worst = Math.max(window.__worst, t - last); last = t; requestAnimationFrame(f); }; requestAnimationFrame(f);
  });
  const set = (r, l = null) => p.evaluate(([r, l]) => { const mk = window.__mk; window.__g.r = r ? mk('right', ...r) : null; window.__g.l = l ? mk('left', ...l) : null; }, [r, l]);
  const keys = () => p.evaluate(() => window.__renderer.info.programs.map((x) => x.name + '|' + x.cacheKey.length + '|' + x.id));
  const full = () => p.evaluate(() => window.__renderer.info.programs.map((x) => x.cacheKey));
  await p.waitForTimeout(4000);
  let seen = await keys(), seenFull = await full();
  const step = async (name, run) => {
    await p.evaluate(() => { window.__worst = 0; });
    await run();
    // (the longest frame read first: the programs' keys below are large, and reading them stops the page a moment itself)
    const worst = await p.evaluate(() => window.__worst);
    const now = await keys(), fresh = now.filter((k) => !seen.includes(k)); seen = now;
    // (what a new one differs in from the nearest built before)
    const nf = await full(), ff = nf.filter((k) => !seenFull.includes(k));
    for (const f of ff) { const ft = f.split(','); let best = null, bd = 1e9; for (const o of seenFull) { const ot = o.split(','); if (ot.length !== ft.length) continue; const d = ft.filter((x, i) => x !== ot[i]).length; if (d < bd) { bd = d; best = ot; } } console.log('    new program: ' + ft.slice(0, 2).join(',') + (best ? '; nearest differs in ' + bd + ': ' + ft.map((x, i) => (x !== best[i] ? i + ':' + best[i] + '->' + x : null)).filter(Boolean).slice(0, 6).join('  ') : ' (none like it)')); }
    seenFull = nf;
    console.log(`${name.padEnd(28)} worst ${worst.toFixed(0).padStart(4)} ms  new programs ${fresh.length}${fresh.length ? ': ' + fresh.map((k) => k.split('|')[0] || '(unnamed)').join(', ') : ''}`);
  };
  const learn = (key) => p.evaluate((k) => { const i = window.__SPELLS.findIndex((s) => s.key === k); window.__spells.learn(i); window.__spells.select(i); }, key);
  await step('first page found (water)', async () => { await learn('water'); await p.waitForTimeout(2500); });
  await step('to the pond', async () => { await p.evaluate(() => { const w = window.__reach.world; let s = 0; for (; s < 20; s += 0.1) if (w.ground(19, -4 + s) < w.water) break; window.lab.teleport(19, -4 + s - 3, 19, 5); }); await p.waitForTimeout(2500); });
  await step('water lifted', async () => { await set(['point', 0.55, 1.0]); await p.waitForTimeout(1600); for (let i = 1; i <= 20; i++) { await set(['open', 0.55 + 0.07 * i / 20, 1.0 - 0.4 * i / 20]); await p.waitForTimeout(40); } await p.waitForTimeout(700); });
  await step('a ball, burst', async () => { await set(['fist', 0.6, 0.58]); await p.waitForTimeout(800); await set(['open', 0.6, 0.58]); await p.waitForTimeout(1200); });
  await step('fire page, aimed, thrown', async () => { await set(null); await learn('fire'); await p.waitForTimeout(1200); await set(['point', 0.55, 0.6]); await p.waitForTimeout(900); await set(['open', 0.55, 0.6]); await p.waitForTimeout(1500); });
  await step('wind page, thrown', async () => { await set(null); await learn('wind'); await p.waitForTimeout(1200); await set(['point', 0.55, 0.6]); await p.waitForTimeout(900); await set(['open', 0.55, 0.6]); await p.waitForTimeout(1500); });
  await step('growth: aim, pour, vines', async () => { await set(null); await learn('growth'); await p.waitForTimeout(1200); await set(['point', 0.55, 0.7]); await p.waitForTimeout(700); await set(['open', 0.55, 0.7, 'up']); await p.waitForTimeout(1000); await set(['fist', 0.55, 0.7]); await p.waitForTimeout(1400); await set(['open', 0.55, 0.7]); await p.waitForTimeout(1400); });
  await step('a page turned', async () => { await set(null); await p.keyboard.press('BracketLeft'); await p.waitForTimeout(900); });
  console.log(errs.length ? 'errors: ' + errs.join(' | ') : 'no errors');
} finally { await b.close(); }

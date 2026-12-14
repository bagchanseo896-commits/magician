// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: the hands in the world (reach.js, hand3d.js). With the webcam path on a made-up camera (no real webcam),
// made-up hands with all their points: open hands held up (seen in front, touching nothing far off); then at the
// pond's edge one hand lowered: the eye leans down and the hand goes into the water, which answers. Shots in shots/reach.
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
mkdirSync('shots/reach', { recursive: true });
const port = process.env.PORT ?? 5561;
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: false, args: ['--mute-audio', '--window-position=-2400,0', '--ignore-gpu-blocklist', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message.slice(0, 200)));
  await p.goto(`http://127.0.0.1:${port}/?sandbox&nomusic&nopad&cam`);
  await p.waitForFunction(() => !document.getElementById('begin')?.hidden, null, { timeout: 240000 });
  await p.waitForFunction(() => window.__hands?.source === 'mediapipe', null, { timeout: 120000 });
  await p.mouse.click(640, 360); await p.waitForTimeout(1500);
  await p.evaluate(() => {
    window.__intro?.hide?.(); for (const id of ['wm-cam']) { const e = document.getElementById(id); if (e) e.style.display = 'none'; }
    // an open hand: palm length s of the picture's height, the fingers spread up, the right or left, at (x, y)
    const open = (x, y, side, s = 0.15, t = 0) => {
      const sg = side === 'right' ? 1 : -1, pts = [];
      const w = { x, y: y + s * 0.55, z: 0 }; pts.push(w);
      const base = [[-0.42 * sg, 0.25], [-0.26 * sg, 0.95], [-0.02 * sg, 1.0], [0.2 * sg, 0.93], [0.38 * sg, 0.8]];
      const dirs = [[-0.75 * sg, -0.4], [-0.2 * sg, -1], [0, -1], [0.18 * sg, -1], [0.35 * sg, -0.95]], lens = [0.42, 0.48, 0.53, 0.5, 0.4];
      for (let f = 0; f < 5; f++) for (let j = 0; j < 4; j++) {
        const k = f === 0 ? j : j;
        const bx = x + base[f][0] * s * 0.5, by = w.y - base[f][1] * s;
        const wig = Math.sin(t * 3 + f) * 0.04;
        pts.push({ x: bx + (dirs[f][0] + wig) * lens[f] * s * k * 0.45, y: by + dirs[f][1] * lens[f] * s * k * 0.45, z: -0.02 * k * s });
      }
      // (MediaPipe's order: 0 wrist, 1-4 thumb, 5-8 index, ...)
      return { shape: 'open', pts, palm: { x: (pts[0].x + pts[9].x) / 2, y: (pts[0].y + pts[9].y) / 2 }, tip: { x: pts[8].x, y: pts[8].y } };
    };
    window.__fakeAt = { lx: 0.3, ly: 0.5, rx: 0.7, ry: 0.5, left: true };
    let t = 0;
    window.__hands.use({ name: 'mediapipe', read(dt) { t += dt ?? 1 / 60; const a = window.__fakeAt; return { left: a.left ? open(a.lx, a.ly, 'left', 0.15, t) : null, right: open(a.rx + Math.sin(t * 2) * a.sway, a.ry, 'right', 0.15, t), pose: null }; } });
    window.__fakeAt.sway = 0;
  });
  await p.waitForTimeout(1500);
  await p.screenshot({ path: 'shots/reach/1-hands-up.jpg', quality: 85 });
  console.log('hands up', JSON.stringify(await p.evaluate(() => ({ on: window.__reach.on, lean: +window.__reach.lean.toFixed(2), wave: window.__wave?.on }))));
  // at the pond's edge, the right hand lowered and swept
  const edge = await p.evaluate(() => { const w = window.__reach.world; let s = 0; for (; s < 20; s += 0.1) if (w.ground(19, -4 + s) < w.water) break; window.lab.teleport(19, -4 + s - 0.7, 19, 5); window.__tune?.stop?.(); Object.assign(window.__fakeAt, { left: false, ry: 0.88, sway: 0.08 }); return s; });
  console.log('the water begins', edge.toFixed(1), 'm ahead; stood 0.7 m from it');
  await p.waitForTimeout(2500);
  await p.screenshot({ path: 'shots/reach/2-leaning-into-the-water.jpg', quality: 85 });
  console.log('by the pond', JSON.stringify(await p.evaluate(() => ({ lean: +window.__reach.lean.toFixed(2), want: window.__reach.want, wave: window.__wave?.on, did: window.__wave?.did, play: +(window.__play?.play ?? 0).toFixed(3) }))));
  await p.waitForTimeout(3000);
  console.log('the hand', JSON.stringify(await p.evaluate(() => { const r = window.__reach, P = r.pts[1], low = P.reduce((a, q) => (q.y < a.y ? q : a)); return { eye: +r.eye.y.toFixed(2), lowY: +low.y.toFixed(2), water: r.world.water, groundThere: +r.world.ground(low.x, low.z).toFixed(2), from: +Math.hypot(low.x - r.eye.x, low.z - r.eye.z).toFixed(2) }; })));
  console.log('later', JSON.stringify(await p.evaluate(() => ({ lean: +window.__reach.lean.toFixed(2), play: +(window.__play?.play ?? 0).toFixed(3) }))));
  await p.evaluate(() => Object.assign(window.__fakeAt, { ry: 0.45, sway: 0 }));
  await p.waitForTimeout(2000);
  console.log('hand raised', JSON.stringify(await p.evaluate(() => ({ lean: +window.__reach.lean.toFixed(2) }))));
  console.log(errs.length ? 'errors: ' + errs.join(' | ') : 'no errors');
} finally { await b.close(); }

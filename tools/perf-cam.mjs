// MAGICIAN: frame rate and main-thread frame time with the webcam on, using the browser's fake camera (no real
// webcam): starts play, runs 8 s, prints fps, the worst frames and how often tracking results arrive.
//   PORT=5563 CHROME=... node tools/perf-cam.mjs [extra query]
import { chromium } from 'playwright-core';
const port = process.env.PORT ?? 5561, extra = process.argv[2] ?? '';
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: false, args: ['--mute-audio', '--window-position=-2400,0', '--ignore-gpu-blocklist', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message.slice(0, 160)));
  await p.goto(`http://127.0.0.1:${port}/?sandbox&nomusic&nopad&cam${extra}`);
  await p.waitForFunction(() => !document.getElementById('begin')?.hidden, null, { timeout: 240000 });
  await p.waitForFunction(() => window.__hands?.source === 'mediapipe', null, { timeout: 120000 });
  await p.mouse.click(640, 360); await p.waitForTimeout(2000);
  const r = await p.evaluate(() => new Promise((done) => {
    const ts = []; let n0 = window.__track?.results ?? 0, p0 = window.__track?.poses ?? 0; const t0 = performance.now();
    const f = (t) => { ts.push(t); if (t - t0 < 12000) requestAnimationFrame(f); else {
      const d = ts.slice(1).map((t, i) => t - ts[i]).sort((a, b) => a - b);
      done({ fps: +(1000 * (ts.length - 1) / (ts.at(-1) - ts[0])).toFixed(1), median: +d[d.length >> 1].toFixed(1), p95: +d[Math.floor(d.length * 0.95)].toFixed(1), worst: +d.at(-1).toFixed(1), trackHz: window.__track ? +(((window.__track.results - n0) * 1000) / (performance.now() - t0)).toFixed(1) : null, mode: window.__track?.mode ?? 'main', trackMs: window.__track ? +window.__track.ms.toFixed(1) : null, handMs: +(window.__track?.handMs ?? 0).toFixed(1), poseMs: +(window.__track?.poseMs ?? 0).toFixed(1), late: +(window.__track?.late ?? 0).toFixed(0), poseHz: window.__track ? +(((window.__track.poses ?? 0) - p0) / ((performance.now() - t0) / 1000)).toFixed(1) : null, ratio: window.__governor?.ratio, grass: window.__governor?.grass });
    } };
    requestAnimationFrame(f);
  }));
  console.log(JSON.stringify(r)); console.log(errs.length ? 'errors: ' + errs.join(' | ') : 'no errors');
} finally { await b.close(); }

// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: how smoothly it runs on the real camera path (getUserMedia, the workers), fed a 1280 x 720 video file instead
// of a webcam (VIDEO=path.y4m): 20 s at the pond, the frames and how often the hands and body are read. No webcam.
import { chromium } from 'playwright-core';
const port = process.env.PORT ?? 5561, secs = +(process.env.SECS ?? 20);
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: false, args: ['--mute-audio', '--window-position=-2400,0', '--ignore-gpu-blocklist', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-video-capture=${process.env.VIDEO}`] });
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto(`http://127.0.0.1:${port}/?sandbox&nomusic&nopad&cam`);
  await p.waitForFunction(() => !document.getElementById('begin')?.hidden, null, { timeout: 240000 });
  await p.waitForFunction(() => window.__hands?.source === 'mediapipe', null, { timeout: 120000 });
  await p.mouse.click(640, 360); await p.waitForTimeout(1200);
  await p.evaluate(() => { window.__intro?.hide?.(); window.lab?.teleport?.(19, -4, 19, 5); });
  await p.waitForTimeout(6000);
  const r = await p.evaluate((secs) => new Promise((done) => {
    const ts = [], tr = window.__track ?? {}, r0 = tr.results ?? 0, p0 = tr.poses ?? 0, t0 = performance.now();
    const f = (t) => { ts.push(t); if (t - t0 < secs * 1000) requestAnimationFrame(f); else {
      const d = ts.slice(1).map((v, i) => v - ts[i]).sort((a, b) => a - b), s = (t - t0) / 1000, tr = window.__track ?? {};
      const v = window.__camVideo;
      done({ cam: v ? `${v.videoWidth}x${v.videoHeight}` : '?', fps: Math.round(d.length / s), p50: +d[d.length >> 1].toFixed(1), p95: +d[Math.floor(d.length * 0.95)].toFixed(1), p99: +d[Math.floor(d.length * 0.99)].toFixed(1), worst: +d.at(-1).toFixed(1), over33: d.filter((x) => x > 33.5).length, handHz: +(((tr.results ?? 0) - r0) / s).toFixed(1), poseHz: +(((tr.poses ?? 0) - p0) / s).toFixed(1), handMs: Math.round(tr.handMs ?? 0), poseMs: Math.round(tr.poseMs ?? 0) });
    } };
    requestAnimationFrame(f);
  }), secs);
  console.log(JSON.stringify(r));
  if (process.env.LOG) console.log('log rows', await p.evaluate(() => JSON.stringify(window.__playLog?.rows?.slice(-2))));
} finally { await b.close(); }

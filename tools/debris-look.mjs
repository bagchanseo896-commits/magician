// MAGICIAN: broken pieces go. Blasts the hamlet a few times (the ruin's own blast), then counts the loose pieces over
// time and the frame time: they should be put away about 7 s after they fell, at most 150 loose at once.
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';
guard(chromium);
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: false, args: ['--mute-audio', '--window-position=-2400,0', '--ignore-gpu-blocklist', '--enable-unsafe-webgpu'] });
try {
  const p = await b.newPage({ viewport: { width: 960, height: 540 } }); const errs = []; p.on('pageerror', (e) => errs.push(e.message.slice(0, 200)));
  await p.goto(`http://127.0.0.1:${process.env.PORT ?? 5561}/?sandbox&capture&nopad&nomusic`);
  await p.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
  const r = await p.evaluate(async () => {
    const L = window.lab, out = []; const go = async (n) => { for (let i = 0; i < n; i++) { L.step(1 / 60, 1); await new Promise((r) => requestAnimationFrame(r)); } };
    // turns about until a building is in the view (the ruin's own ray), and blasts it there a few times
    L.step(1 / 60, 5);
    let hit = null;
    for (let a = 0; a < 36 && !hit; a++) { const yaw = (a / 36) * Math.PI * 2, d = new L.THREE.Vector3(-Math.sin(yaw), 0.02, -Math.cos(yaw)).normalize(); const t = L.ruin.ray(L.camera.position.clone(), d, 60); if (t != null && t > 3) hit = L.camera.position.clone().addScaledVector(d, t); }
    if (!hit) return [{ none: true }];
    for (let i = 0; i < 3; i++) { L.ruin.blast(hit, 5, 1); await go(30); }
    out.push({ broken: L.ruin.broken, fallen: L.ruin.fallen, gpu: Boolean(navigator.gpu) });
    for (let s = 0; s <= 12; s += 1) {
      const t0 = performance.now(); await go(60); const ms = (performance.now() - t0) / 60;
      out.push({ s, ...(window.__debris ?? {}), fallen: L.ruin.fallen, ms: +ms.toFixed(1) });
    }
    return out;
  });
  console.log(r.map((o) => JSON.stringify(o)).join('\n')); console.log(errs.length ? 'errors: ' + errs.join(' | ') : 'no errors');
} finally { await b.close(); }

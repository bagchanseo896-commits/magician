// MAGICIAN: frame rate at several quality settings with the webcam tracking running (fake camera): pixel ratio, grass, shadows.
import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: false, args: ['--mute-audio', '--window-position=-2400,0', '--ignore-gpu-blocklist', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
await p.goto('http://127.0.0.1:5561/?sandbox&nomusic&nopad&cam');
await p.waitForFunction(() => window.lab?.ready && !document.getElementById('begin')?.hidden && window.__hands?.source === 'mediapipe', null, { timeout: 240000 });
await p.mouse.click(640, 360); await p.waitForTimeout(3000);
if (await p.evaluate(() => /PAUSED/.test(document.body.innerText))) { await p.keyboard.press('Enter'); await p.waitForTimeout(500); }
const run = (name, set) => p.evaluate(async ([name, set]) => {
  const L = window.lab, G = window.__governor, R = L.renderer;
  const S = { ratio: 1, grass: 0.75, shadow: true, ...set };
  G.min = G.max = S.ratio; G.ratio = S.ratio; R.setPixelRatio(S.ratio); G.grass = S.grass; G.thin(); R.shadowMap.enabled = S.shadow; R.shadowMap.needsUpdate = true; if (S.map) L.scene.traverse((o) => { if (o.isLight && o.castShadow && o.shadow.mapSize.x !== S.map) { o.shadow.mapSize.set(S.map, S.map); o.shadow.map?.dispose(); o.shadow.map = null; } });
  dispatchEvent(new Event('resize'));
  await new Promise((r) => setTimeout(r, 1500));
  return new Promise((done) => { const ts = []; const t0 = performance.now(); const f = (t) => { ts.push(t); if (t - t0 < 4000) requestAnimationFrame(f); else { const d = ts.slice(1).map((t, i) => t - ts[i]).sort((a, b) => a - b); done(`${name.padEnd(16)} track ${window.__track?.ms?.toFixed(0)}ms fps ${(1000 * (ts.length - 1) / (ts.at(-1) - ts[0])).toFixed(1)}  p50 ${d[d.length >> 1].toFixed(1)}  p95 ${d[Math.floor(d.length * 0.95)].toFixed(1)}`); } }; requestAnimationFrame(f); });
}, [name, set]);
const cases = [['base', {}], ['all', { ratio: 0.6, grass: 0.3, shadow: false }], ['r.75 g.3 nosh', { ratio: 0.75, grass: 0.3, shadow: false }], ['r.6 g.3 sh1024', { ratio: 0.6, grass: 0.3, map: 1024 }], ['r.6 g.3 sh512', { ratio: 0.6, grass: 0.3, map: 512 }], ['all', { ratio: 0.6, grass: 0.3, shadow: false }]];
for (const [n, s] of cases) console.log(await run(n, s));
await b.close();

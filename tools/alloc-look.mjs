// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: which code makes the memory the collector must clear, standing still with no hands (sampled 5 s). Best on
// a build that keeps the names: NOMIN=1 node build.mjs. node tools/alloc-look.mjs
import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: false, args: ['--mute-audio', '--window-position=-2400,0', '--ignore-gpu-blocklist', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const cdp = await p.context().newCDPSession(p);
  await p.goto(`http://127.0.0.1:${process.env.PORT ?? 5561}/?sandbox&nomusic&nopad&cam&allpages`);
  await p.waitForFunction(() => !document.getElementById('begin')?.hidden, null, { timeout: 240000 });
  await p.waitForFunction(() => window.__hands?.source === 'mediapipe', null, { timeout: 120000 });
  await p.mouse.click(640, 360); await p.waitForTimeout(1200);
  await p.evaluate(() => { window.__intro?.hide?.(); window.__hands.use({ name: 'mediapipe', read() { return { left: null, right: null, pose: null }; } }); });
  await p.waitForTimeout(4000);
  await cdp.send('HeapProfiler.enable');
  await cdp.send('HeapProfiler.startSampling', { samplingInterval: 4096, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
  await p.waitForTimeout(5000);
  const { profile } = await cdp.send('HeapProfiler.stopSampling');
  const self = new Map();
  const walk = (n, stack) => { const f = n.callFrame, key = `${f.functionName || '(anon)'} ${f.url.split('/').pop()}:${f.lineNumber + 1}`; const s = n.selfSize; if (s) self.set(key, (self.get(key) ?? 0) + s); for (const c of n.children) walk(c, stack); };
  walk(profile.head, []);
  // (who asks for what makes the most: the callers, three deep)
  const who = new Map(), want = process.env.WHO;
  const up = (n, stack) => { const f = n.callFrame, name = `${f.functionName || "(anon)"}:${f.lineNumber + 1}`; const st = [...stack, name]; if (want && f.functionName === want && n.selfSize) { const k = st.slice(-5, -1).join(" < "); who.set(k, (who.get(k) ?? 0) + n.selfSize); } for (const c of n.children) up(c, st); };
  if (want) { up(profile.head, []); for (const [k, v] of [...who.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8)) console.log((v / 5e6).toFixed(3).padStart(7), k); }
  const total = [...self.values()].reduce((a, b) => a + b, 0);
  console.log('total sampled', (total / 5e6).toFixed(2), 'MB/s');
  for (const [k, v] of [...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log((v / 5e6).toFixed(3).padStart(7), k);
} finally { await b.close(); }

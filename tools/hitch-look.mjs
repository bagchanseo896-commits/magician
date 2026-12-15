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
  await p.goto(`http://127.0.0.1:${port}/?sandbox&nomusic&nopad&cam&probe${process.env.Q ?? ''}`);
  await p.waitForFunction(() => !document.getElementById('begin')?.hidden, null, { timeout: 240000 });
  await p.waitForFunction(() => window.__hands?.source === 'mediapipe', null, { timeout: 120000 });
  await p.mouse.click(640, 360); await p.waitForTimeout(1200);
  await p.evaluate(() => {
    window.__intro?.hide?.(); const c = document.getElementById('wm-cam'); if (c) c.style.display = 'none';
    window.__hands.use({ name: 'mediapipe', read() { return { left: null, right: null, pose: null }; } });
    window.__fr = []; let last = performance.now(); const f = (t) => { window.__fr.push([last, t - last]); last = t; requestAnimationFrame(f); }; requestAnimationFrame(f);
  });
  await p.evaluate(() => {
    const r = window.__renderer, gl = r.getContext(), slow = (window.__slow = []);
    const wrap = (o, k, tag) => { const f = o[k]; o[k] = function (...a) { const t = performance.now(); const v = f.apply(this, a); const d = performance.now() - t; if (/tex|Program|compile|bufferData/.test(tag)) slow.push([tag, +d.toFixed(1), a.map((x) => (typeof x === 'number' ? x : x?.width ? x.width + 'x' + x.height + (x.constructor?.name ?? '') : x?.constructor?.name ?? String(x))).join(' ').slice(0, 80)]); else if (d > 8) slow.push([tag, +d.toFixed(1), (a[0]?.name || a[0]?.type || a[0]?.constructor?.name || '') + '']); return v; }; };
    for (const k of ['texImage2D', 'texSubImage2D', 'linkProgram', 'getProgramParameter', 'compileShader', 'getShaderParameter', 'readPixels', 'drawElements', 'drawArrays', 'drawElementsInstanced', 'bufferData', 'generateMipmap', 'texStorage2D', 'getError', 'clientWaitSync', 'finish', 'flush']) if (gl[k]) wrap(gl, k, 'gl.' + k);
    wrap(r, 'render', 'render'); wrap(SVGGraphicsElement.prototype, 'getBBox', 'getBBox');
    let lastF = performance.now(); const f2 = (t) => { if (t - lastF > 60) slow.push(['FRAME', +(t - lastF).toFixed(0), '']); lastF = t; requestAnimationFrame(f2); }; requestAnimationFrame(f2);
  });
  await p.waitForTimeout(4000);
  const cdp = await p.context().newCDPSession(p);
  await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
  const worst = async (name) => { const w = await p.evaluate(() => { const a = window.__fr; window.__fr = []; return a.reduce((m, x) => (x[1] > m[1] ? x : m), [0, 0]); }); console.log(name.padEnd(22), 'worst', w[1].toFixed(0), 'ms'); return w; };
  await p.waitForTimeout(2500); await worst('nothing');
  await cdp.send('Profiler.start');
  const bc = await b.newBrowserCDPSession();
  const ev = []; bc.on('Tracing.dataCollected', (d) => ev.push(...d.value)); const traced = new Promise((r) => bc.once('Tracing.tracingComplete', r));
  if (process.env.TRACE) await bc.send('Tracing.start', { categories: process.env.CATS ?? 'devtools.timeline,disabled-by-default-devtools.timeline,gpu,gpu.service,v8,toplevel,viz', transferMode: 'ReportEvents' });
  const t0 = await p.evaluate(() => performance.now());
  const steps = (process.env.STEPS ?? 'learn:water').split(',');
  let w = [0, 0];
  for (const s of steps) { const [what, key] = s.split(':');
    const vis = () => p.evaluate(() => { const out = []; window.__scene?.traverseVisible((o) => { if (o.isMesh || o.isPoints || o.isSprite || o.isLine) out.push(`${o.type}:${o.name || o.geometry?.type}:${o.material?.name || o.material?.type}:${o.renderOrder}`); }); return out; });
    const before = await vis();
    const info = () => p.evaluate(() => { const r = window.__renderer; return { tex: r.info.memory.textures, geo: r.info.memory.geometries, calls: r.info.render.calls, tris: r.info.render.triangles, buf: [r.domElement.width, r.domElement.height], ratio: r.getPixelRatio(), gov: window.__governor?.changes }; });
    console.log('   before', JSON.stringify(await info()));
    await p.evaluate(([what, key]) => { window.__slow.length = 0; const i = window.__SPELLS.findIndex((s) => s.key === key); if (what === 'learn') window.__spells.learn(i); else window.__spells.select(i); }, [what, key]);
    await p.waitForTimeout(300); const after = await vis(); console.log('   newly visible:', after.filter((x) => !before.includes(x)).join(' | '), ' gone:', before.filter((x) => !after.includes(x)).join(' | '));
    console.log('   after ', JSON.stringify(await info()));
    await p.waitForTimeout(2200); w = await worst(s); console.log('   slow calls:', JSON.stringify(await p.evaluate(() => window.__slow.slice(0, 40)))); }
  if (process.env.TRACE) { await bc.send('Tracing.end'); await traced;
    const names = new Map(ev.filter((e) => e.ph === 'M' && e.name === 'thread_name').map((e) => [e.pid + ':' + e.tid, e.args.name]));
    const longs = ev.filter((e) => e.ph === 'X' && e.dur > +(process.env.MIN ?? 30000) && new RegExp(process.env.THREADS ?? 'Main|Gpu|Compositor|Viz').test(names.get(e.pid + ':' + e.tid) ?? '')).sort((a, b) => b.dur - a.dur).slice(0, 25);
    const gt = longs.find((e) => e.name === 'CommandBufferService:PutChanged');
    if (gt) { const inner = ev.filter((e) => e.ph === 'X' && e.pid === gt.pid && e.tid === gt.tid && e.ts >= gt.ts && e.ts + e.dur <= gt.ts + gt.dur && e.dur > 2000); const agg = new Map(); for (const e of inner) agg.set(e.name, (agg.get(e.name) ?? 0) + e.dur / 1000); console.log('  inside the longest GPU flush:'); for (const [k, v] of [...agg].sort((a, b) => b[1] - a[1]).slice(0, 15)) console.log('    ', v.toFixed(1), k); }
    const sum = new Map(); for (const e of ev) if (e.ph === 'X' && /Main/.test(names.get(e.pid + ':' + e.tid) ?? '') && /Gpu/.test(names.get(e.pid + ':' + e.tid) ?? '') && e.dur > 1000) sum.set(e.name, (sum.get(e.name) ?? 0) + e.dur / 1000);
    console.log('  GPU main thread, all:'); for (const [k, v] of [...sum].sort((a, b) => b[1] - a[1]).slice(0, 30)) console.log('    ', v.toFixed(1), k);
    if (process.env.LONGS) for (const e of longs) console.log('  trace', (e.dur / 1000).toFixed(1).padStart(7), (names.get(e.pid + ':' + e.tid) ?? '').padEnd(16), e.cat.slice(0, 30).padEnd(30), e.name, JSON.stringify(e.args?.data ?? {}).slice(0, 120)); }
  const { profile } = await cdp.send('Profiler.stop');
  // self time per function within the worst frame (profile times are µs from its start; map by the page clock)
  const nodes = new Map(profile.nodes.map((n) => [n.id, n])), parent = new Map(); for (const n of profile.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
  let t = profile.startTime; const self = new Map(), incl = new Map();
  const pageStart = await p.evaluate(() => performance.timeOrigin * 1000); // µs since epoch (profile uses monotonic: align by the step's start)
  const samples = profile.samples.map((id, i) => { t += profile.timeDeltas[i]; return [id, t]; });
  const st = samples[0][1];
  const from = -Infinity, to = Infinity;
  for (let i = 0; i < samples.length - 1; i++) { const [id, ts] = samples[i]; if (ts < from || ts > to) continue; const dt = (samples[i + 1][1] - ts) / 1000; const n = nodes.get(id); const k = `${n.callFrame.functionName || '(anon)'} ${n.callFrame.url.split('/').pop()}:${n.callFrame.lineNumber}`; self.set(k, (self.get(k) ?? 0) + dt);
    const seenK = new Set(); let c = id; while (c) { const m = nodes.get(c); const kk = `${m.callFrame.functionName || '(anon)'} ${m.callFrame.url.split('/').pop()}:${m.callFrame.lineNumber}`; if (!seenK.has(kk)) { incl.set(kk, (incl.get(kk) ?? 0) + dt); seenK.add(kk); } c = parent.get(c); } }
  console.log('self:'); for (const [k, v] of [...self].sort((a, b) => b[1] - a[1]).slice(0, 14)) console.log('  ', v.toFixed(1), k);
  console.log('total:'); for (const [k, v] of [...incl].sort((a, b) => b[1] - a[1]).slice(0, 30)) console.log('  ', v.toFixed(1), k);
  console.log(errs.length ? 'errors: ' + errs.join(' | ') : 'no errors');
} finally { await b.close(); }

// MAGICIAN (stress-look): everything at once, in real time with the camera's tracking running (a made-up camera):
// arms swung to walk all along, the Cleave cut again and again at the cottage (pieces falling), the wheel turned,
// levitation, then at the pond the water slapped and scooped while walking. Frame times (p50/p95/p99, frames over
// 25 and 33 ms after the warm-up), long tasks, and where the main thread's time went (a CPU profile).
//   node tools/stress-look.mjs [quality]   (quality: e.g. battery, high; default: the game's own choice)
import { chromium } from 'playwright-core';
const port = process.env.PORT ?? 5561, quality = process.argv[2] ?? '', secs = Number(process.env.SECS ?? 24);
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: false, args: ['--mute-audio', '--window-position=-2400,0', '--ignore-gpu-blocklist', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
try {
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  // (each animation frame's own script time, summed: window.__js, read and cleared by the measuring loop)
  await p.addInitScript(() => { const raf = window.requestAnimationFrame.bind(window); window.__js = 0; window.requestAnimationFrame = (cb) => raf((t) => { const s = performance.now(); try { cb(t); } finally { window.__js += performance.now() - s; } }); });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message.slice(0, 200)));
  await p.goto(`http://127.0.0.1:${port}/?sandbox&nomusic&nopad&cam${quality ? '&quality=' + quality : ''}${process.env.EXTRA ?? ''}`);
  await p.evaluate(() => localStorage.setItem('magician.intro', '2'));
  await p.waitForFunction(() => !document.getElementById('begin')?.hidden, null, { timeout: 240000 });
  await p.waitForFunction(() => window.__hands?.source === 'mediapipe', null, { timeout: 120000 });
  await p.mouse.click(800, 450); await p.waitForTimeout(1500);
  if (await p.evaluate(() => /PAUSED/.test(document.body.innerText))) { await p.keyboard.press('Enter'); await p.waitForTimeout(500); }
  await p.evaluate(() => {
    let t = 0;
    // (a hand with all 21 points, as the camera gives them, so the hands in the world are drawn and touch: reach.js)
    const ptsAt = (x, y, s = 0.15) => { const p = [{ x, y: y + s * 0.5, z: 0 }]; const bx = [-0.25, -0.12, 0, 0.12, 0.24]; for (let f = 0; f < 5; f++) for (let j = 1; j <= 4; j++) p.push({ x: x + bx[f] * s + (f === 0 ? -0.08 * j * s : 0), y: y + s * 0.5 - (f === 0 ? 0.25 + 0.12 * j : 0.9 + 0.22 * (j - 1)) * s, z: -0.01 * j }); return p; };
    const H = (shape, x, y, tx = x, ty = y - 0.08) => ({ shape, palm: { x, y }, tip: { x: tx, y: ty }, pts: ptsAt(x, y) });
    const palmHand = (side, face, y) => {
      const x = side === 'right' ? 0.7 : 0.3, s = side === 'right' ? 1 : -1, w = { x, y, z: 0 };
      const off = face === 'up' ? [[0.05 * s, 0, -0.08], [-0.05 * s, 0, -0.08]] : [[-0.03 * s, -0.08, 0], [0.03 * s, -0.08, 0]];
      const pts = Array.from({ length: 21 }, () => ({ ...w }));
      pts[5] = { x: x + off[0][0], y: y + off[0][1], z: off[0][2] }; pts[17] = { x: x + off[1][0], y: y + off[1][1], z: off[1][2] }; pts[8] = { x, y: y - 0.1, z: -0.1 }; pts[9] = { x, y, z: -0.08 };
      return { shape: 'open', pts, palm: { x, y }, tip: { x, y: y - 0.1 } };
    };
    const slash = (lt, a, b) => {
      if (lt < 0 || lt > 1.9) return null;
      const P = (x, y, pinch) => ({ ...H('point', x, y + 0.1, x, y), pinch });
      if (lt < 0.45) return P(a[0], a[1], 1.1); if (lt < 0.6) return P(a[0], a[1], 0.1);
      if (lt < 1.5) { const k = (lt - 0.6) / 0.9; return P(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, 0.1); }
      return P(b[0], b[1], 1.1);
    };
    const pose = (lift) => { const q = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, v: 0.9 })); q[0] = { x: 0.5, y: 0.42, z: 0, v: 0.9 }; q[11] = { x: 0.35, y: 0.7, z: 0, v: 0.9 }; q[12] = { x: 0.65, y: 0.7, z: 0, v: 0.9 }; q[13] = { x: 0.3, y: 0.8, z: 0, v: 0.9 }; q[14] = { x: 0.7, y: 0.8, z: 0, v: 0.9 }; q[15] = { x: 0.3, y: 0.62 - lift * 3, z: 0, v: 0.9 }; q[16] = { x: 0.7, y: 0.62 + lift * 3, z: 0, v: 0.9 }; return q; };
    window.__stressPhase = 'cottage';
    window.__hands.use({ name: 'mediapipe', read(dt) {
      t += dt ?? 1 / 60; const c = t % 12;
      let left = null, right = null, walk = true;
      if (window.__stressPhase === 'cottage') {
        if (c < 2.5) right = slash(c - 0.3, [0.2, 0.42], [0.82, 0.5]);
        else if (c < 5) { const a = Math.sin((c - 2.5) * 2.5) * 0.12; left = H('fist', 0.38, 0.4 - a); right = H('fist', 0.62, 0.4 + a); }
        else if (c < 7.5) right = slash(c - 5.2, [0.15, 0.55], [0.85, 0.35]) ?? slash(c - 7.2, [0.75, 0.3], [0.25, 0.62]);
        else if (c < 10) { walk = false; const y = 0.62 - Math.min(0.2, Math.max(0, (c - 8) * 0.15)); left = palmHand('left', 'up', y); right = palmHand('right', 'up', y); }
        else right = slash(c - 10, [0.2, 0.62], [0.8, 0.3]);
      } else {
        // the pond: the right hand slapped down and dragged and scooped, over and over
        const k = c % 3; right = H('open', 0.45 + 0.2 * Math.sin(c * 2), k < 0.4 ? 0.3 + k : k < 2 ? 0.75 : 0.75 - (k - 2) * 0.5);
      }
      const o = window.__stressOnly ?? '';
      if (o === 'c-nohands' || o === 'p-walkonly') { left = right = null; }
      const isWheel = c >= 2.5 && c < 5, isFloat = c >= 7.5 && c < 10;
      if (o === 'c-cleave' && (isWheel || isFloat)) left = right = null;
      if (o === 'c-wheel' && !isWheel) left = right = null;
      if (o === 'c-float' && !isFloat) left = right = null;
      if (o.startsWith('c-') && o !== 'c-walk') walk = false;
      if (o === 'c-nowalk' || o === 'p-nowalk' || o === 'c-nohands') walk = false;
      return { left, right, pose: walk ? pose(0.08 * Math.sin(t * Math.PI * 2 * 0.9)) : pose(0), head: { yaw: 0, pitch: 0 } };
    } });
    window.lab.teleport(8, 8, -10, 30);
  });
  const run = async (label) => {
    await p.waitForTimeout(4000);   // warm-up
    const c = await p.context().newCDPSession(p);
    await c.send('Profiler.enable'); await c.send('Profiler.setSamplingInterval', { interval: 250 }); await c.send('Profiler.start');
    const r = await p.evaluate(async (secs) => {
      const ts = [], long = []; const po = new PerformanceObserver((l) => { for (const e of l.getEntries()) long.push(Math.round(e.duration)); }); po.observe({ type: 'longtask' });
      const end = performance.now() + secs * 1000;
      const info = []; const L = window.lab;
      await new Promise((ok) => { const f = (t) => { ts.push(t); const r = L.renderer.info.render; info.push([...L.fx.counts, window.__js, L.spells?.cleave?.phase ?? '', window.__hands?.stage ?? '']); window.__js = 0; if (t < end) requestAnimationFrame(f); else ok(); }; requestAnimationFrame(f); });
      po.disconnect();
      const dd = ts.slice(1).map((t, i) => t - ts[i]); const avg = (sel) => { const rows = info.slice(1).filter((_, i) => sel(dd[i])); return rows.length ? rows[0].slice(0, 4).map((_, k) => +(rows.reduce((a, r) => a + r[k], 0) / rows.length).toFixed(1)) : null; };
      window.__corr = { slow: avg((d) => d > 25), fast: avg((d) => d < 18), worst: dd.map((d, i) => [Math.round(d), +info[i + 1][3].toFixed(1), info[i + 1][4], info[i + 1][5], i]).sort((a, b) => b[0] - a[0]).slice(0, 12) };
      const d = ts.slice(1).map((t, i) => t - ts[i]), s = [...d].sort((a, b) => a - b), q = (k) => +s[Math.min(s.length - 1, Math.floor(s.length * k))].toFixed(1);
      return { frames: d.length, p50: q(0.5), p95: q(0.95), p99: q(0.99), over25: d.filter((v) => v > 25).length, over33: d.filter((v) => v > 34).length, worst: +s.at(-1).toFixed(0), long: long.length, longMax: Math.max(0, ...long), ratio: window.__governor?.ratio, grass: window.__governor?.grass, cuts: window.lab?.spells?.cleave?.stats?.cuts ?? null, lift: +(window.lab.walker.lift ?? 0).toFixed(1), corr: window.__corr };
    }, secs);
    const { profile } = await c.send('Profiler.stop');
    if (process.env.TRACE) {
      const ev = []; c.on('Tracing.dataCollected', (d) => ev.push(...d.value));
      const done = new Promise((ok) => c.once('Tracing.tracingComplete', ok));
      await c.send('Tracing.start', { categories: 'devtools.timeline,disabled-by-default-devtools.timeline,gpu,viz,blink,cc', transferMode: 'ReportEvents' });
      await p.waitForTimeout(4000); await c.send('Tracing.end'); await done;
      const sum = new Map(); for (const e of ev) if (e.ph === 'X' && e.dur) { const k = e.name; const s = sum.get(k) ?? [0, 0, 0]; s[0] += e.dur / 1000; s[1]++; s[2] = Math.max(s[2], e.dur / 1000); sum.set(k, s); }
      console.log('  trace (4 s): ' + [...sum].sort((a, b) => b[1][0] - a[1][0]).slice(0, 16).map(([k, s]) => `${k} ${s[0].toFixed(0)}ms/${s[1]} max ${s[2].toFixed(0)}`).join('\n  trace: '));
    }
    const self = new Map(), byId = new Map(profile.nodes.map((n) => [n.id, n]));
    for (let i = 0; i < profile.samples.length; i++) { const n = byId.get(profile.samples[i]); const k = (n.callFrame.functionName || '(anon)') + ' ' + n.callFrame.url.split('/').pop() + ':' + n.callFrame.lineNumber; self.set(k, (self.get(k) ?? 0) + profile.timeDeltas[i] / 1000); }
    console.log(label, JSON.stringify(r));
    console.log('  ' + [...self].filter(([k]) => !/^\((idle|program|garbage)/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, v]) => v.toFixed(0) + 'ms ' + k).join('\n  '));
    console.log('  idle/program/gc ms', ['(idle)', '(program)', '(garbage collector)'].map((n) => [...self].filter(([k]) => k.startsWith(n)).reduce((a, [, v]) => a + v, 0).toFixed(0)).join(' / '));
  };
  const only = process.env.ONLY ?? '';
  if (process.env.TIER) await p.evaluate((k) => { window.__grow.force = k; }, Number(process.env.TIER));
  if (only) await p.evaluate((o) => { window.__stressOnly = o; }, only);
  if (!only || only === 'cottage' || only.startsWith('c-')) await run('cottage: walk + cleave + wheel + float ' + only);
  if (!only || only.startsWith('p')) await p.evaluate(() => { window.__stressPhase = 'pond'; window.lab.teleport(19, 11, 19, 5); window.lab.walker.pitch = 0.5; });
  if (!only || only.startsWith('p')) await run('pond: walk + water ' + only);
  console.log(errs.length ? errs : 'no errors');
} finally { await b.close(); }

// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: what the first page shown does that a frame with nothing new does not: the JS time by function over
// 2.5 s with nothing done, then 2.5 s after a page is selected; the difference, largest first. Made-up hands, no webcam.
import { chromium } from 'playwright-core';
const port = process.env.PORT ?? 5561;
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: false, args: ['--mute-audio', '--window-position=-2400,0', '--ignore-gpu-blocklist', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto(`http://127.0.0.1:${port}/?sandbox&nomusic&nopad${process.env.NOCAM ? '' : '&cam'}&probe${process.env.Q ?? ''}`);
  await p.waitForFunction(() => !document.getElementById('begin')?.hidden, null, { timeout: 240000 });
  if (!process.env.NOCAM) await p.waitForFunction(() => window.__hands?.source === 'mediapipe', null, { timeout: 120000 });
  await p.mouse.click(640, 360); await p.waitForTimeout(1200);
  await p.evaluate(() => { window.__intro?.hide?.(); const c = document.getElementById('wm-cam'); if (c) c.style.display = 'none'; window.__hands.use({ name: 'mediapipe', read() { return { left: null, right: null, pose: null }; } }); });
  await p.waitForTimeout(4000);
  console.log(await p.evaluate(() => window.__scene.children.map((o, i) => `${i}:${o.type}:${o.name || o.material?.name || o.geometry?.type || ''}:${o.visible ? 'v' : '-'}`).join(' ')));
  if (process.env.HIDE) await p.evaluate((h) => { const [a, b] = h.split('-').map(Number); window.__scene.children.forEach((o, i) => { if (i >= a && i <= b) { o.visible = false; Object.defineProperty(o, 'visible', { get: () => false, set() {} }); } }); }, process.env.HIDE);
  if (process.env.HIDEDOM) await p.evaluate((s) => { for (const e of document.querySelectorAll(s)) e.style.display = 'none'; }, process.env.HIDEDOM);
  console.log('spells bar shown:', await p.evaluate(() => { const e = document.getElementById('spells'); return e ? getComputedStyle(e).display + '/' + getComputedStyle(e).visibility + ' ' + e.getBoundingClientRect().width : 'none'; }));
  console.log('timer:', await p.evaluate(() => {
    const r = window.__renderer, gl = r.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'); if (!ext) return 'none';
    const pend = [], out = (window.__gpu = []);
    const f = (t) => { // one query round each frame, from this rAF to the next
      if (window.__q) { gl.endQuery(ext.TIME_ELAPSED_EXT); pend.push([window.__q, t]); }
      const q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); window.__q = q;
      for (let i = pend.length - 1; i >= 0; i--) { const [qq, tt] = pend[i]; if (gl.getQueryParameter(qq, gl.QUERY_RESULT_AVAILABLE)) { out.push([+(tt / 1000).toFixed(2), +(gl.getQueryParameter(qq, gl.QUERY_RESULT) / 1e6).toFixed(1)]); gl.deleteQuery(qq); pend.splice(i, 1); } }
      requestAnimationFrame(f);
    }; requestAnimationFrame(f); return 'on';
  }));
  await p.evaluate(() => { window.__fr = []; let last = performance.now(); const f = (t) => { if (t - last > 50) (window.__long ??= []).push([+(last / 1000).toFixed(2), +(t - last).toFixed(0)]); window.__fr.push(t - last); last = t; requestAnimationFrame(f); }; requestAnimationFrame(f); });
  await p.waitForTimeout(2500); console.log('nothing worst', await p.evaluate(() => { const m = Math.max(...window.__fr); window.__fr = []; return m.toFixed(0); }));
  const cdp = process.env.NOPROF ? null : await p.context().newCDPSession(p);
  if (cdp) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 100 }); }
  const prof = async (act) => {
    if (process.env.NOPROF) { await act(); await p.waitForTimeout(1500); return new Map(); }
    await cdp.send('Profiler.start'); await act(); await p.waitForTimeout(1500);
    const { profile } = await cdp.send('Profiler.stop');
    const nodes = new Map(profile.nodes.map((n) => [n.id, n])), parent = new Map(); for (const n of profile.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
    const incl = new Map(); const key = (m) => `${m.callFrame.functionName || '(anon)'} ${m.callFrame.url.split('/').pop()}:${m.callFrame.lineNumber}`;
    profile.samples.forEach((id, i) => { const dt = (profile.timeDeltas[i + 1] ?? 0) / 1000; const seen = new Set(); let c = id; while (c) { const k = key(nodes.get(c)); if (!seen.has(k)) { incl.set(k, (incl.get(k) ?? 0) + dt); seen.add(k); } c = parent.get(c); } });
    return incl;
  };
  const a = await prof(async () => {});
  await p.evaluate(() => { const r = window.__renderer, sp = r.setPixelRatio.bind(r), ss = r.setSize.bind(r); window.__rs = []; r.setPixelRatio = (v) => { window.__rs.push(['ratio', +(performance.now() / 1000).toFixed(2), v, new Error().stack.split('\n').slice(2, 5).join(' / ').slice(0, 300)]); sp(v); }; r.setSize = (...a) => { window.__rs.push(['size', +(performance.now() / 1000).toFixed(2), a.join('x'), new Error().stack.split('\n').slice(2, 4).join(' / ').slice(0, 200)]); ss(...a); }; });
  await p.evaluate(() => { window.__mut = []; const id = (n) => (n.id ? '#' + n.id : '') + (n.className?.baseVal ?? n.className ? '.' + String(n.className?.baseVal ?? n.className).split(' ').join('.') : '') || n.nodeName; new MutationObserver((ms) => { for (const m of ms) window.__mut.push(`${(performance.now() / 1000).toFixed(2)} ${m.type} ${id(m.target)} ${m.attributeName ?? ''} ${m.type === 'attributes' ? String(m.target.getAttribute(m.attributeName)).slice(0, 60) : m.addedNodes.length + '+/' + m.removedNodes.length + '-'}`); }).observe(document.body, { subtree: true, attributes: true, childList: true }); window.__mut.push('select at ' + (performance.now() / 1000).toFixed(2)); });
  const s = await prof(() => p.evaluate(([k, l]) => { const i = window.__SPELLS.findIndex((s) => s.key === k); if (l) window.__spells.learn(i); window.__spells.select(i); }, [process.env.KEY ?? 'fire', Boolean(process.env.LEARN)]));
  console.log('select worst', await p.evaluate(() => Math.max(...window.__fr).toFixed(0)));
  console.log('long frames (start s, ms):', JSON.stringify(await p.evaluate(() => window.__long)));
  console.log('resizes:', JSON.stringify(await p.evaluate(() => window.__rs)));
  console.log('gpu ms per frame (time, ms) top:', JSON.stringify(await p.evaluate(() => [...window.__gpu].sort((a, b) => b[1] - a[1]).slice(0, 8))));
  console.log('dom changes:', JSON.stringify(await p.evaluate(() => window.__mut.slice(0, 40))));
  if (process.env.HIDE) process.exit(0);
  const d = [...s].map(([k, v]) => [k, v - (a.get(k) ?? 0)]).sort((x, y) => y[1] - x[1]).slice(0, 40);
  for (const [k, v] of d) console.log(v.toFixed(1).padStart(8), k);
} finally { await b.close(); }

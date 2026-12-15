// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: the fruit place (nature.js, byHand) with made-up hands in the world (no webcam): a fruit closed in the right
// hand, squeezed to a seed, the hand opened over the earth (planted); then Water's page open, water lifted from the
// stream, held over the seed and let fall (the index pointed again: poured on it): it grows, and Growth is known. Shots in shots/plant.
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
mkdirSync('shots/plant', { recursive: true });
const port = process.env.PORT ?? 5561;
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: false, args: ['--mute-audio', '--window-position=-2400,0', '--ignore-gpu-blocklist', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message.slice(0, 200)));
  await p.goto(`http://127.0.0.1:${port}/?sandbox&nomusic&nopad&cam`);
  await p.waitForFunction(() => !document.getElementById('begin')?.hidden, null, { timeout: 240000 });
  await p.waitForFunction(() => window.__hands?.source === 'mediapipe', null, { timeout: 120000 });
  await p.mouse.click(640, 360); await p.waitForTimeout(1200);
  await p.evaluate(() => {
    window.__intro?.hide?.(); const c = document.getElementById('wm-cam'); if (c) c.style.display = 'none';
    window.__mk = (shape, x, y, face = 'cam', s = 0.15) => {
      const w = { x, y: y + s * 0.5, z: 0 }, pts = [w], bx = [0.3, 0.14, 0, -0.13, -0.25], curl = shape === 'fist' ? [1, 1, 1, 1, 1] : shape === 'point' ? [1, 0, 1, 1, 1] : [0, 0, 0, 0, 0];
      for (let f = 0; f < 5; f++) for (let j = 1; j <= 4; j++) pts.push({ x: x - bx[f] * s, y: y + s * 0.5 - s * (f === 0 ? 0.3 : 0.95) - 0.3 * s * j * (curl[f] ? 0.35 : 1), z: -0.02 * j * s });
      if (face === 'down') { pts[5] = { ...pts[5], z: -0.08, y }; pts[17] = { ...pts[17], z: -0.08, y }; pts[5].x = x - 0.05; pts[17].x = x + 0.05; }
      return { shape, pts, palm: { x, y }, tip: { x: pts[8].x, y: pts[8].y } };
    };
    window.__g = null;
    window.__hands.use({ name: 'mediapipe', read() { return { left: null, right: window.__g, pose: null }; } });
    const P = window.__nature.fruitPlace; window.__P = P;
    // (stood north of the earth, facing it and the stream beyond)
    const B = P.bush.getWorldPosition(P.bush.position.clone()); window.lab.teleport(B.x, B.z + 1.1, B.x, B.z - 6);
  });
  await p.waitForTimeout(3500);
  const set = (shape, x, y, face) => p.evaluate(([s, x, y, f]) => { window.__g = window.__mk(s, x, y, f); }, [shape, x, y, face]);
  const near = (what) => p.evaluate((what) => { const r = window.__reach, P = window.__P; if (!r.on[1]) return 99; const pa = r.pts[1][0].clone().add(r.pts[1][9]).multiplyScalar(0.5);
    if (what === 'fruit') { let m = 99; for (const f of P.fruits) if (f.state === 'on') { const w = f.m.getWorldPosition(pa.clone()); m = Math.min(m, w.distanceTo(pa)); } return m; }
    return Math.hypot(pa.x - P.x, pa.z - P.z) + 0.3 * Math.max(0, pa.y - window.__reach.world.ground(pa.x, pa.z) - 0.3); }, what);
  const find = async (what, shape) => { let best = null; const at = async (x, y) => { await set(shape, x, y); await p.waitForTimeout(260); const d = await near(what); if (!best || d < best.d) best = { x, y, d }; };
    for (const y of [0.25, 0.35, 0.45, 0.55, 0.65, 0.75, 0.85, 0.95]) for (const x of [0.15, 0.25, 0.35, 0.45, 0.55, 0.65, 0.75, 0.85]) await at(x, y);
    const b0 = { ...best }; for (const dy of [-0.05, 0, 0.05]) for (const dx of [-0.05, 0, 0.05]) await at(b0.x + dx, b0.y + dy); return best; };
  const fr = await find('fruit', 'open'); console.log('a fruit is under', JSON.stringify(fr));
  await set('open', fr.x, fr.y); await p.waitForTimeout(500); await set('fist', fr.x, fr.y); await p.waitForTimeout(300);
  await p.screenshot({ path: 'shots/plant/1-picked.jpg', quality: 86 });
  await p.waitForTimeout(1300);
  const st = () => p.evaluate(() => { const P = window.__P; return { seed: P.seedState, planted: P.planted, watered: P.watered, play: +P.play.toFixed(2), phase: P.phase, fruits: P.fruits.map((f) => f.state).join(',') }; });
  console.log('squeezed', JSON.stringify(await st()));
  await p.screenshot({ path: 'shots/plant/2-squeezed.jpg', quality: 86 });
  // (walked over to the earth, the seed held)
  await p.evaluate(() => { const P = window.__P; window.lab.teleport(P.x, P.z + 0.95, P.x, P.z - 6); }); await p.waitForTimeout(1200);
  await p.keyboard.down('KeyX'); await p.waitForTimeout(800);   // (crouched to reach the earth: no leaning for a hand held low)
  const ea = await find('earth', 'fist'); console.log('the earth is under', JSON.stringify(ea));
  await set('fist', ea.x, ea.y); await p.waitForTimeout(600); await set('open', ea.x, ea.y); await p.waitForTimeout(900);
  console.log('let go over the earth', JSON.stringify(await st())); await p.keyboard.up('KeyX'); await p.waitForTimeout(600);
  // (Water known and its page open; gathered (by the stream: drawn up out of it), held over the seed, let fall)
  await p.evaluate(() => window.__spells.learn(window.__SPELLS.findIndex((s) => s.key === 'water'))); await p.waitForTimeout(300);
  console.log('page', await p.evaluate(() => window.__spells.key));
  console.log('down the view', await p.evaluate(() => { const w = window.__reach.world, e = window.__reach.eye, out = []; const cam = e; for (let a = 5; a <= 40; a += 5) { const yaw = window.lab.walker.yaw, d = { x: Math.sin(yaw) * Math.cos(a * Math.PI / 180), y: -Math.sin(a * Math.PI / 180), z: Math.cos(yaw) * Math.cos(a * Math.PI / 180) }; const h = w.aim(cam, Object.assign(cam.clone(), d), 30); out.push(a + ':' + (h.water ? 'W' : h.ground ? 'g' : h.tree ? 't' : '-') + (h.dist ?? 0).toFixed(1)); } return out.join(' '); }));
  await set('point', 0.5, 0.6); await p.waitForTimeout(700);
  console.log('gathered', await p.evaluate(() => JSON.stringify({ state: window.__tk.state, strength: +window.__tkw.strength.toFixed(2), r: +window.__tkw.radius.toFixed(3) })));
  await set('open', 0.5, 0.6); await p.waitForTimeout(1000);
  console.log('water held', await p.evaluate(() => [window.__tk.state, window.__tkw.phase].join(' ')));
  await p.screenshot({ path: 'shots/plant/3-water.jpg', quality: 86 });
  await set('point', 0.5, 0.6); await p.waitForTimeout(1600);
  console.log('let fall', JSON.stringify(await st()));
  await p.waitForTimeout(3000); await p.screenshot({ path: 'shots/plant/4-growing.jpg', quality: 86 });
  await p.waitForTimeout(6000); console.log('later', JSON.stringify(await st()), await p.evaluate(() => [...(window.__spells.known ?? [])].join(',')));
  console.log(errs.length ? 'errors: ' + errs.join(' | ') : 'no errors');
} finally { await b.close(); }

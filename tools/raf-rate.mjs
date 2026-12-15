// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: how often the browser gives frames to an empty page (the battery saver holds them to 30 a second)
import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: false, args: ['--window-position=-2400,0'] });
try {
  const p = await b.newPage();
  await p.setContent('<body style="background:#123"></body>');
  const r = await p.evaluate(() => new Promise((ok) => { const ts = []; const f = (t) => { ts.push(t); if (ts.length < 121) requestAnimationFrame(f); else { const d = ts.slice(1).map((t, i) => t - ts[i]).sort((a, b) => a - b); ok({ p50: d[60].toFixed(1), p10: d[12].toFixed(1), p90: d[108].toFixed(1) }); } }; requestAnimationFrame(f); }));
  console.log('frame gap ms', JSON.stringify(r));
} finally { await b.close(); }

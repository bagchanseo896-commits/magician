// MAGICIAN: key art, rendered in the game itself (no other art): the pond, the drawn hands mid-Cleave, the line of
// light in the air. Saves the clean render (public/ui/art.jpg, behind the loading screen) and, with the wordmark
// laid over by the page's own CSS, art/key-art.jpg (1920x1080) and art/og.jpg (1200x630). No webcam.
//   node tools/serve.mjs dist 5561 & CHROME=... node tools/key-art.mjs
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { guard } from './no-pointer-lock.mjs';
guard(chromium);
mkdirSync('art', { recursive: true }); mkdirSync('public/ui', { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROME, headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu'] });
const WORD = `<div id="ka" style="position:fixed;inset:0;z-index:40;pointer-events:none;background:linear-gradient(90deg,rgba(8,10,20,0.62) 0,rgba(8,10,20,0.25) 34%,rgba(8,10,20,0) 55%),linear-gradient(0deg,rgba(8,10,20,0.45),rgba(8,10,20,0) 26%)">
  <div style="position:absolute;left:7.5vh;bottom:11vh;font-family:'Palatino Linotype','Book Antiqua',Palatino,Georgia,serif;color:#f3e4c0">
    <div style="font-size:12vh;letter-spacing:0.16em;line-height:1;background:linear-gradient(180deg,#fff6dc 0%,#f0d89c 48%,#c9a25a 100%);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 0.4vh 2vh rgba(8,10,20,0.8))">MAGICIAN</div>
    <div style="margin:2.2vh 0 0 0.6vh;height:1px;width:46vh;background:linear-gradient(90deg,rgba(240,216,156,0.9),rgba(240,216,156,0))"></div>
    <div style="margin:1.8vh 0 0 0.6vh;font-size:2vh;letter-spacing:0.42em;text-transform:uppercase;opacity:0.85">magic found with your own hands</div>
  </div></div>`;
try {
  for (const [w, h, out, word] of [[1920, 1080, 'public/ui/art.jpg', false], [1920, 1080, 'art/key-art.jpg', true], [1200, 630, 'art/og.jpg', true]]) {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    await p.goto(`http://127.0.0.1:${process.env.PORT ?? 5561}/?sandbox&capture&nopad&nomusic&demo&allpages`);
    await p.waitForFunction(() => window.lab?.ready, null, { timeout: 180000 });
    await p.evaluate(() => {
      for (const id of ['title', 'note', 'reset-tip', 'wm-hud', 'wm-banner', 'wm-cam']) { const e = document.getElementById(id); if (e) e.style.display = 'none'; }
      // at the pond's south edge, looking north over it to the trees and the hill
      window.lab.teleport(17.5, -3.2, 20, 8); window.lab.follow.pitch = 0.1;
      while (window.__demoT() < 2.05) window.lab.step(1 / 60, 1);
    });
    if (word) await p.evaluate((html) => document.body.insertAdjacentHTML('beforeend', html), WORD);
    await p.waitForTimeout(150);
    await p.screenshot({ path: out, quality: 90, type: 'jpeg' });
    console.log('saved', out);
    await p.close();
  }
  // the icon: the M of the wordmark in gold on night blue, with a thin ring; 512 square, and 64/32 for the tab
  const p = await b.newPage({ viewport: { width: 512, height: 512 } });
  await p.setContent(`<body style="margin:0;background:transparent"><div style="width:512px;height:512px;border-radius:96px;background:radial-gradient(circle at 50% 42%,#26305a 0,#111530 62%,#0a0c1c 100%);display:grid;place-items:center;position:relative;overflow:hidden">
    <div style="position:absolute;inset:44px;border-radius:50%;border:3px solid rgba(240,216,156,0.55)"></div>
    <div style="font-family:'Palatino Linotype','Book Antiqua',Palatino,Georgia,serif;font-size:300px;line-height:1;margin-top:-18px;background:linear-gradient(180deg,#fff6dc 0%,#f0d89c 50%,#c9a25a 100%);-webkit-background-clip:text;background-clip:text;color:transparent">M</div>
    <div style="position:absolute;left:96px;right:96px;top:372px;height:2px;background:linear-gradient(90deg,rgba(240,216,156,0),rgba(255,240,200,0.95),rgba(240,216,156,0));transform:rotate(-14deg)"></div></div></body>`);
  await p.screenshot({ path: 'public/icon-512.png', omitBackground: true });
  for (const s of [64, 32]) { await p.setViewportSize({ width: 512, height: 512 }); const buf = await p.screenshot({ omitBackground: true }); const q = await b.newPage({ viewport: { width: s, height: s } }); await q.setContent(`<body style="margin:0;background:transparent"><img src="data:image/png;base64,${buf.toString('base64')}" style="width:${s}px;height:${s}px;display:block"></body>`); await q.screenshot({ path: `public/favicon-${s}.png`, omitBackground: true }); await q.close(); }
  console.log('saved icons');
} finally { await b.close(); }

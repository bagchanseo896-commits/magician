// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: how well the camera sees the player, shown, so a bad picture is put right instead of blamed on the game.
// A small panel at the top left: hands and body seen (how often in the last 5 s), the light, and how fast the
// tracking runs; and one line saying what to do when something is wrong:
//   TOO DARK: TURN A LIGHT ON          the picture's mean brightness is under 0.18
//   MOVE BACK: SHOW YOUR SHOULDERS     no shoulders, or shoulders off the bottom of the picture
//   MOVE BACK A LITTLE                 the shoulders take more than 60% of the picture's width
//   MOVE TO THE MIDDLE                 the shoulders' middle more than 22% off the middle
//   RAISE YOUR HANDS INTO VIEW         no hand seen for 3 s
//   ON BATTERY: PLUG IN                running on the battery (the laptop then runs the tracking at a third of the speed)
// and how late the hands are: from the picture being taken to the hands found in it.
// It shows while calibrating or in the lesson (show()), and by itself whenever a warning has held for 3 s.
const CSS = `#mg-cam { position: fixed; left: 2vh; top: 2vh; z-index: 9; padding: 1vh 1.4vh; border-radius: 1vh; background: rgba(8,10,20,0.72); border: 1px solid rgba(240,216,156,0.35);
  color: #f3e4c0; font: 1.45vh 'Palatino Linotype', Georgia, serif; letter-spacing: 0.1em; pointer-events: none; transition: opacity 0.4s ease; min-width: 22vh; }
#mg-cam.gone { opacity: 0; }
#mg-cam .row { display: flex; justify-content: space-between; gap: 1.4vh; margin: 0.3vh 0; }
#mg-cam .row i { font-style: normal; } #mg-cam .ok { color: #b8f09c; } #mg-cam .mid { color: #f0d89c; } #mg-cam .bad { color: #ff9c7a; }
#mg-cam .warn { margin-top: 0.8vh; color: #ffd0a0; font-size: 1.6vh; letter-spacing: 0.14em; }`;

/** Pure: what to tell the player, from what is seen (fractions of the last seconds, the light 0..1, the pose's points). */
export function advise({ handsSeen, light, pose, battery = false }) {
  if (light != null && light < 0.18) return 'TOO DARK: TURN A LIGHT ON';
  const ls = pose?.[11], rs = pose?.[12];
  if (!ls || !rs || (ls.v ?? 1) < 0.5 || (rs.v ?? 1) < 0.5 || Math.max(ls.y, rs.y) > 0.95) return 'MOVE BACK: SHOW YOUR SHOULDERS';
  if (Math.abs(ls.x - rs.x) > 0.6) return 'MOVE BACK A LITTLE';
  if (Math.abs((ls.x + rs.x) / 2 - 0.5) > 0.22) return 'MOVE TO THE MIDDLE';
  if (handsSeen < 0.05) return 'RAISE YOUR HANDS INTO VIEW';
  if (battery) return 'ON BATTERY: PLUG IN FOR SMOOTH PLAY';
  return '';
}

export function createCamCheck({ hands }) {
  const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
  const root = document.createElement('div'); root.id = 'mg-cam'; root.className = 'gone'; document.body.appendChild(root);
  const cv = document.createElement('canvas'); cv.width = 32; cv.height = 24; const g = cv.getContext('2d', { willReadFrequently: true });
  let battery = false; const born = performance.now();
  navigator.getBattery?.().then((b) => { const on = () => { battery = !b.charging; }; on(); b.addEventListener('chargingchange', on); }).catch(() => {});
  const hist = []; let light = null, wantShown = false, badFor = 0, lastT = performance.now(), lastN = 0, hz = 0;
  const cls = (k) => (k > 0.7 ? 'ok' : k > 0.3 ? 'mid' : 'bad');
  const tick = () => {
    const now = performance.now(), dt = (now - lastT) / 1000; lastT = now;
    const f = hands.frame ?? {};
    hist.push({ t: now, l: f.left ? 1 : 0, r: f.right ? 1 : 0, any: f.left || f.right ? 1 : 0, b: f.pose ? 1 : 0 });
    while (hist.length && now - hist[0].t > 5000) hist.shift();
    const mean = (k) => hist.reduce((s, h) => s + h[k], 0) / Math.max(1, hist.length);
    const v = window.__camVideo;
    if (v && v.readyState >= 2) { try { g.drawImage(v, 0, 0, 32, 24); const d = g.getImageData(0, 0, 32, 24).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; light = s / (d.length / 4) / 255; } catch { /* not yet */ } }
    const n = window.__track?.results ?? 0; hz = dt > 0 ? (n - lastN) / dt : hz; lastN = n;
    const say = advise({ handsSeen: mean('any'), light, pose: f.pose, battery });
    const late = window.__track?.late ?? null;
    badFor = say && (!say.startsWith('ON BATTERY') || now - born < 15000) ? badFor + dt : 0;
    root.innerHTML = `<div class="row">LEFT HAND<i class="${cls(mean('l'))}">${Math.round(mean('l') * 100)}%</i></div>`
      + `<div class="row">RIGHT HAND<i class="${cls(mean('r'))}">${Math.round(mean('r') * 100)}%</i></div>`
      + `<div class="row">BODY<i class="${cls(mean('b'))}">${Math.round(mean('b') * 100)}%</i></div>`
      + `<div class="row">LIGHT<i class="${light == null ? 'mid' : light < 0.18 ? 'bad' : light < 0.3 ? 'mid' : 'ok'}">${light == null ? '…' : light < 0.18 ? 'dark' : light < 0.3 ? 'dim' : 'good'}</i></div>`
      + `<div class="row">TRACKING<i class="${hz >= 20 ? 'ok' : hz >= 12 ? 'mid' : 'bad'}">${Math.round(hz)}/s</i></div>`
      + `<div class="row">DELAY<i class="${late == null ? 'mid' : late < 60 ? 'ok' : late < 120 ? 'mid' : 'bad'}">${late == null ? '…' : Math.round(late) + ' ms'}</i></div>`
      + `<div class="row">POWER<i class="${battery ? 'bad' : 'ok'}">${battery ? 'battery' : 'charger'}</i></div>`
      + (say ? `<div class="warn">${say}</div>` : '');
    root.classList.toggle('gone', !(wantShown || badFor > 3));
    window.__camCheck = { left: mean('l'), right: mean('r'), body: mean('b'), light, hz, late, battery, say };
  };
  setInterval(tick, 500);
  // ---- K: a recording of the motion (numbers only, never the picture) for 60 s at most, saved as a file, to be played
  // back to tune the walking and the gestures off line (tools/replay-walk.mjs). Not part of the game's files.
  let rec = null;
  const note = document.createElement('div'); note.style.cssText = 'position:fixed;left:50%;top:1.5vh;transform:translateX(-50%);z-index:10;padding:0.5vh 1.4vh;border-radius:2vh;background:rgba(150,20,20,0.8);color:#fff;font:1.5vh Georgia,serif;letter-spacing:0.15em;display:none;pointer-events:none';
  document.body.appendChild(note);
  const round = (v) => Math.round(v * 1e4) / 1e4;
  const save = () => {
    const blob = new Blob([JSON.stringify({ kind: 'magician-motion', made: new Date().toISOString(), frames: rec })], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `magician-motion-${Date.now()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    rec = null; note.style.display = 'none';
  };
  const grab = () => {
    if (!rec) return;
    const f = hands.frame ?? {}, pts = (h) => (h?.pts ? h.pts.map((p) => [round(p.x), round(p.y)]) : null);
    rec.push({ t: Math.round(performance.now()), l: pts(f.left), ls: f.left?.shape ?? null, r: pts(f.right), rs: f.right?.shape ?? null, pose: f.pose ? f.pose.map((p) => [round(p.x), round(p.y), round(p.z ?? 0), round(p.v ?? 1)]) : null });
    note.textContent = `● RECORDING MOTION ${Math.round((rec.at(-1).t - rec[0].t) / 1000)} s (K stops)`;
    if (rec.at(-1).t - rec[0].t > 60000) save(); else requestAnimationFrame(grab);
  };
  addEventListener('keydown', (e) => { if (e.code !== 'KeyK' || e.repeat) return; if (rec) save(); else { rec = []; note.style.display = ''; requestAnimationFrame(grab); } });
  return { show(v) { wantShown = Boolean(v); } };
}

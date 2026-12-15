// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: how to play, step by step, the first time calibration ends (kept in this browser) and again with I or from
// the pause screen. Each step shows a large moving drawing of what to do and a few words, and beside it the player's own
// hands as the camera sees them; it goes on only when they have done it (a burst of light), so nothing is missed:
//   1. BOTH FISTS & STEER        both fists before you (any height), turned like a steering wheel (the view turned about 45 degrees)
//   2. OPEN HANDS, SWING ARMS   both arms swung wide and in turn, hands open (3 m walked)
//   3. PINCH, DRAW, RELEASE     the right index up, then pinched, drawn across and let go (a Cleave cut)
//   4. PINCH & DRAG THE PAGE    the left thumb and index pinched, dragged sideways (a page turned); an open palm does not
// It sits at the top of the view, so the world can be seen answering. SKIP (or Esc) ends it.
const KEY = 'magician.intro';
const G = '#f0d89c', S = 'stroke="#f0d89c" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" fill="none"';
// a fist: the palm with the fingers folded over it, the thumb across
const fistHand = `<g ${S}><path d="M-24 -6 Q-26 30 0 36 Q26 30 24 -6 Z"/><path d="M-24 -6 Q-22 -22 -10 -20 Q-6 -30 4 -24 Q10 -30 18 -20 Q26 -18 24 -6"/><path d="M-10 -20 V-6 M4 -24 V-8 M18 -20 V-6"/><path d="M-24 8 Q-6 4 8 10"/></g>`;
// a pinch: thumb and index meeting in a ring, the other fingers curled
const pinchHand = `<g ${S}><path d="M-20 12 Q-22 34 0 40 Q22 34 20 12 Z"/><path d="M-6 12 V-22 Q-5 -32 3 -27"/><path d="M-20 16 Q-28 -6 1 -25"/><path d="M4 12 Q12 -2 15 8 M12 13 Q19 4 21 12"/></g><circle cx="2" cy="-26" r="3" fill="#fff3cf"/>`;
const STEPS = [
  { words: 'BOTH FISTS &amp; STEER', sub: 'turn left, it turns left: a little turns slowly', hand: 'left',
    svg: `<svg viewBox="-120 -90 240 180"><g class="mg-drag"><circle cx="0" cy="0" r="62" ${S} opacity="0.45"/>
      <g transform="translate(-62 0) scale(0.7)">${fistHand}</g><g transform="translate(62 0) scale(0.7)">${fistHand}</g></g>
      <path d="M-40 -78 Q0 -94 40 -78 M30 -86 L40 -78 L28 -72" ${S} opacity="0.6"/></svg>` },
  { words: 'OPEN HANDS, SWING ARMS', sub: 'hands open, both arms wide and in turn, to walk', hand: 'body',
    svg: `<svg viewBox="-120 -90 240 180"><g ${S}><circle cx="0" cy="-52" r="15"/><path d="M-34 -24 L34 -24 M-24 -24 L-18 40 M24 -24 L18 40"/>
      <g class="mg-armL"><path d="M-34 -24 L-52 8 L-48 34"/><circle cx="-48" cy="40" r="6"/></g><g class="mg-armR"><path d="M34 -24 L52 8 L48 34"/><circle cx="48" cy="40" r="6"/></g></g>
      <g fill="${G}"><ellipse class="mg-foot1" cx="-70" cy="66" rx="6" ry="10"/><ellipse class="mg-foot2" cx="70" cy="58" rx="6" ry="10"/></g></svg>` },
  { words: 'PINCH, DRAW, RELEASE', sub: 'right index up · pinch · draw a line · let go', hand: 'right',
    svg: `<svg viewBox="-120 -90 240 180"><path class="mg-trail" d="M-80 40 L80 -40" stroke="#fff3cf" stroke-width="4" stroke-linecap="round" fill="none"/>
      <g class="mg-burst" ${S}><path d="M80 -40 l14 -10 M80 -40 l16 4 M80 -40 l6 -16 M80 -40 l-4 -15"/></g>
      <g class="mg-slash">${pinchHand}</g></svg>` },
  { words: 'PINCH &amp; DRAG THE PAGE', sub: 'left thumb and index pinched: drag the page across, let go', hand: 'left',
    svg: `<svg viewBox="-120 -90 240 180"><g ${S} opacity="0.8"><path d="M-46 -70 L0 -62 L46 -70 L46 -20 L0 -12 L-46 -20 Z M0 -62 V-12"/></g>
      <path class="mg-page" d="M0 -62 L40 -68 L40 -18 L0 -12 Z" fill="${G}" opacity="0.35"/>
      <g class="mg-flick" transform="translate(0 40)">${pinchHand}</g></svg>` },
  { words: 'PALMS UP TO FLOAT', sub: 'both hands open, palms to the sky; lift them to rise, lower to come down', hand: 'body',
    svg: `<svg viewBox="-120 -90 240 180"><g class="mg-pop" ${S}><circle cx="0" cy="-40" r="15"/><path d="M-34 -12 L34 -12 M-24 -12 L-20 40 M24 -12 L20 40"/></g><path d="M-60 20 V-40 M-68 -30 L-60 -40 L-52 -30 M60 20 V-40 M52 -30 L60 -40 L68 -30" ${S} opacity="0.6"/></svg>` },
  { words: 'PALMS DOWN TO CROUCH', sub: 'both palms to the ground, pressed low; it stays until both palms are raised, up', hand: 'body',
    svg: `<svg viewBox="-120 -90 240 180"><g class="mg-duck" ${S}><circle cx="0" cy="-40" r="15"/><path d="M-34 -12 L34 -12 M-24 -12 L-20 40 M24 -12 L20 40"/></g><path d="M-60 -40 V20 M-68 10 L-60 20 L-52 10 M60 -40 V20 M52 10 L60 20 L68 10" ${S} opacity="0.6"/></svg>` },
];
const CSS = `#mg-intro { position: fixed; left: 50%; top: 3vh; transform: translateX(-50%); z-index: 9; display: flex; align-items: center; gap: 2.4vh; padding: 1.6vh 2.4vh; border-radius: 1.6vh;
  background: rgba(8,10,20,0.72); border: 1px solid rgba(240,216,156,0.35); box-shadow: 0 0 4vh rgba(0,0,0,0.4); transition: opacity 0.5s ease; pointer-events: none; }
#mg-intro.gone { opacity: 0; }
#mg-intro .card { width: 24vh; aspect-ratio: 4 / 3; filter: drop-shadow(0 0 1vh rgba(255,210,140,0.35)); }
#mg-intro .card svg { width: 100%; height: 100%; overflow: visible; }
#mg-intro .say { min-width: 44vh; color: #f3e4c0; font-family: 'Palatino Linotype', Georgia, serif; }
#mg-intro .say b { display: block; white-space: nowrap; font-size: 3.2vh; letter-spacing: 0.14em; color: ${G}; font-weight: 400; }
#mg-intro .say small { display: block; margin-top: 0.8vh; font-size: 1.6vh; letter-spacing: 0.08em; opacity: 0.75; }
#mg-intro .bar { margin-top: 1.4vh; height: 0.5vh; border-radius: 0.3vh; background: rgba(240,216,156,0.18); overflow: hidden; }
#mg-intro .bar i { display: block; height: 100%; width: 0; background: ${G}; transition: width 0.15s linear; }
#mg-intro .dots { display: flex; gap: 1vh; margin-top: 1.2vh; } #mg-intro .dots i { width: 0.8vh; height: 0.8vh; border-radius: 50%; border: 1px solid ${G}; } #mg-intro .dots i.on { background: ${G}; }
#mg-intro canvas { width: 16vh; height: 12vh; border-radius: 1vh; background: rgba(255,255,255,0.04); border: 1px solid rgba(240,216,156,0.2); }
#mg-intro .skip { pointer-events: auto; cursor: pointer; align-self: flex-start; color: rgba(243,228,192,0.7); font: 1.5vh 'Palatino Linotype', Georgia, serif; letter-spacing: 0.2em; border: 1px solid rgba(240,216,156,0.35); border-radius: 0.6vh; padding: 0.5vh 1vh; background: none; }
#mg-intro .skip:hover { color: #fff3cf; }
#mg-intro.won .card { animation: mg-won 0.9s ease-out; } @keyframes mg-won { 0% { filter: drop-shadow(0 0 1vh rgba(255,210,140,0.35)); } 30% { filter: drop-shadow(0 0 5vh rgba(255,240,190,1)) brightness(1.8); } 100% { filter: drop-shadow(0 0 1vh rgba(255,210,140,0.35)); } }
#mg-intro .spark { position: absolute; width: 1vh; height: 1vh; border-radius: 50%; background: #fff3cf; box-shadow: 0 0 1.5vh #ffd98a; pointer-events: none; animation: mg-spark 0.9s ease-out forwards; }
@keyframes mg-spark { from { transform: translate(0,0) scale(1); opacity: 1; } to { transform: translate(var(--dx), var(--dy)) scale(0.2); opacity: 0; } }
.mg-drag { animation: mg-drag 2.4s ease-in-out infinite; } @keyframes mg-drag { 0%, 15% { transform: rotate(-25deg); } 65%, 80% { transform: rotate(25deg); } 100% { transform: rotate(-25deg); } }
.mg-world { animation: mg-drag 2.4s ease-in-out infinite; }
.mg-armL { transform-origin: -34px -24px; animation: mg-swing 0.9s ease-in-out infinite alternate; }
.mg-armR { transform-origin: 34px -24px; animation: mg-swing 0.9s ease-in-out infinite alternate-reverse; }
@keyframes mg-swing { from { transform: rotate(-28deg); } to { transform: rotate(28deg); } }
.mg-foot1 { animation: mg-step 1.8s linear infinite; } .mg-foot2 { animation: mg-step 1.8s linear 0.9s infinite; }
@keyframes mg-step { 0% { opacity: 0; } 8% { opacity: 0.9; } 50%, 100% { opacity: 0; } }
.mg-slash { animation: mg-slash 3s ease-in-out infinite; }
@keyframes mg-slash { 0%, 15% { transform: translate(-80px, 40px) scale(0.9); } 70% { transform: translate(80px, -40px); } 100% { transform: translate(90px, -45px); } }
.mg-trail { stroke-dasharray: 180; animation: mg-trail 3s ease-in-out infinite; }
@keyframes mg-trail { 0%, 15% { stroke-dashoffset: 180; opacity: 1; } 70% { stroke-dashoffset: 0; opacity: 1; } 90%, 100% { stroke-dashoffset: 0; opacity: 0; } }
.mg-burst { opacity: 0; animation: mg-burst 3s ease-out infinite; } @keyframes mg-burst { 0%, 70% { opacity: 0; } 76% { opacity: 1; } 95%, 100% { opacity: 0; } }
.mg-flick { animation: mg-flick 2.4s ease-in-out infinite; }
@keyframes mg-flick { 0%, 30% { transform: translate(30px, 40px); } 55% { transform: translate(-50px, 40px); } 100% { transform: translate(-50px, 40px); opacity: 0.3; } }
.mg-page { transform-origin: 0 -37px; animation: mg-page 2.4s ease-in-out infinite; }

.mg-pop { animation: mg-pop 1.6s ease-out infinite; } @keyframes mg-pop { 0%, 40% { transform: translateY(0); } 50% { transform: translateY(-26px); } 70%, 100% { transform: translateY(0); } }
.mg-duck { animation: mg-duck 2.4s ease-in-out infinite; } @keyframes mg-duck { 0%, 20% { transform: translateY(0); } 45%, 80% { transform: translateY(30px); } 100% { transform: translateY(0); } }
@keyframes mg-page { 0%, 35% { transform: scaleX(1); } 60% { transform: scaleX(-1); } 100% { transform: scaleX(-1); } }`;

// the bones of a hand, between MediaPipe's 21 points, to draw the player's own hand
const BONES = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]];

/**
 * The step-by-step lesson. hands: hands.js's api (its frame, with the pose, palmLook, stage, flip, paging);
 * where(): where the player stands (a Vector3), to count the metres walked.
 */
export function createIntro({ hands, where = () => null, moves = () => ({ lift: 0, down: false }), slash = true } = {}) {
  let metres = 0, last = null;
  const walked = () => metres, body = () => hands.frame?.pose ?? null;
  const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
  const root = document.createElement('div'); root.id = 'mg-intro'; root.className = 'gone'; root.hidden = true;
  root.innerHTML = `<div class="card"></div><div class="say"><b></b><small></small><div class="bar"><i></i></div><div class="dots">${STEPS.map(() => '<i></i>').join('')}</div></div><canvas width="320" height="240"></canvas><button class="skip">SKIP</button>`;
  document.body.appendChild(root);
  const card = root.querySelector('.card'), words = root.querySelector('.say b'), sub = root.querySelector('.say small'), bar = root.querySelector('.bar i');
  const dots = [...root.querySelectorAll('.dots i')], cv = root.querySelector('canvas'), g = cv.getContext('2d');
  let i = 0, on = false, raf = 0, done = 0, won = 0, turned = 0, from = 0, cut = false, flipped = false, jumped = 0, downFor = 0;
  const show = (k) => {
    // (MAGICIAN: the Cleave is put away for now (main.js SLASH): its step is passed over)
    if (k === 2 && !slash) k = 3;
    i = k; done = 0; won = 0; turned = 0; from = walked(); cut = false; flipped = false; jumped = 0; downFor = 0;
    card.innerHTML = STEPS[k].svg; words.innerHTML = STEPS[k].words; sub.textContent = STEPS[k].sub;
    dots.forEach((d, j) => d.classList.toggle('on', j <= k)); root.classList.remove('won');
  };
  const sparkle = () => {
    root.classList.remove('won'); void root.offsetWidth; root.classList.add('won');
    const r = card.getBoundingClientRect(), o = root.getBoundingClientRect();
    for (let n = 0; n < 14; n++) {
      const s = document.createElement('i'); s.className = 'spark'; const a = (n / 14) * Math.PI * 2, d = 6 + Math.random() * 6;
      s.style.left = `${r.left - o.left + r.width / 2}px`; s.style.top = `${r.top - o.top + r.height / 2}px`;
      s.style.setProperty('--dx', `${Math.cos(a) * d}vh`); s.style.setProperty('--dy', `${Math.sin(a) * d}vh`);
      root.appendChild(s); setTimeout(() => s.remove(), 1000);
    }
  };
  // how far along this step is, 0..1
  const progress = () => {
    if (i === 0) return Math.min(1, Math.abs(turned) / 0.8);
    if (i === 1) return Math.min(1, (walked() - from) / 3);
    if (i === 2) return cut ? 1 : hands.stage === 'draw' ? 0.6 : hands.stage === 'ready' ? 0.3 : 0;
    if (i === 3) return flipped ? 1 : hands.paging ? 0.4 : 0;
    if (i === 4) return Math.min(1, jumped / 1.2);
    return downFor >= 0.6 ? 1 : downFor / 0.6;
  };
  const drawHand = (h, hot) => {
    if (!h?.pts) return;
    const W = cv.width, H = cv.height, P = (p) => [p.x * W, p.y * H];
    g.strokeStyle = hot ? '#f0d89c' : 'rgba(240,216,156,0.3)'; g.lineWidth = hot ? 4 : 2; g.lineCap = 'round';
    g.beginPath(); for (const [a, b] of BONES) { const [x0, y0] = P(h.pts[a]), [x1, y1] = P(h.pts[b]); g.moveTo(x0, y0); g.lineTo(x1, y1); } g.stroke();
    if (hot) { g.fillStyle = '#fff3cf'; for (const p of h.pts) { const [x, y] = P(p); g.fillRect(x - 2, y - 2, 4, 4); } }
  };
  const mirror = () => {
    g.clearRect(0, 0, cv.width, cv.height);
    const f = hands.frame ?? {}, want = STEPS[i].hand;
    if (want === 'body') {
      const b = body();
      if (b) {
        const W = cv.width, H = cv.height; g.strokeStyle = '#f0d89c'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath();
        for (const [a, c] of [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24]]) if (b[a] && b[c]) { g.moveTo(b[a].x * W, b[a].y * H); g.lineTo(b[c].x * W, b[c].y * H); }
        g.stroke(); if (b[0]) { g.beginPath(); g.arc(b[0].x * W, b[0].y * H, 16, 0, Math.PI * 2); g.stroke(); }
      }
    }
    drawHand(f.left, want === 'left'); drawHand(f.right, want === 'right');
    if (!f.left && !f.right && want !== 'body') { g.fillStyle = 'rgba(243,228,192,0.5)'; g.font = '30px Georgia'; g.textAlign = 'center'; g.fillText('show your hand', cv.width / 2, cv.height / 2); }
  };
  const loop = () => {
    if (!on) return;
    raf = requestAnimationFrame(loop);
    if (i === 0) turned += hands.palmLook ?? 0;
    const p = where(); if (p) { if (last) { const d = Math.hypot(p.x - last.x, p.z - last.z); if (d < 2) metres += d; } last = { x: p.x, z: p.z }; }
    if (hands.stage === 'cut') cut = true;
    if (hands.flip) flipped = true;
    const mv = moves(); if (i === 4) jumped = Math.max(jumped, mv.lift ?? 0); if (i === 5) downFor = mv.down ? downFor + 1 / 60 : downFor;
    mirror();
    const k = progress(); bar.style.width = `${Math.round(k * 100)}%`;
    if (k >= 1 && !won) { won = performance.now(); sparkle(); }
    if (won && performance.now() - won > 1100) { if (i + 1 >= STEPS.length) api.hide(); else show(i + 1); }
  };
  const api = {
    get shown() { return on; },
    get step() { return on ? i : -1; },
    /** starts it now (I, or the pause screen) */
    play() { on = true; root.hidden = false; requestAnimationFrame(() => root.classList.remove('gone')); show(0); cancelAnimationFrame(raf); loop(); },
    /** the first time only */
    first() { let seen = false; try { seen = localStorage.getItem(KEY) === '2'; localStorage.setItem(KEY, '2'); } catch { /* private */ } if (!seen) api.play(); },
    hide() { if (!on) return; on = false; cancelAnimationFrame(raf); root.classList.add('gone'); setTimeout(() => { if (!on) root.hidden = true; }, 600); },
  };
  root.querySelector('.skip').addEventListener('pointerdown', (e) => { e.stopPropagation(); api.hide(); });
  addEventListener('keydown', (e) => { if (on && e.code === 'Escape') api.hide(); });
  return api;
}

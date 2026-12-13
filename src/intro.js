// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: how to play, shown with drawn hands and no words, once (the first time calibration ends; kept in this
// browser) and again with I or from the pause screen. Four cards, each a moving drawing about three seconds long:
//   1. the open left palm held up and moved to a side: the view turns (an arc over it)
//   2. arms and shoulders swung in turn, sat down: walking (footprints)
//   3. the right thumb and index pinched, drawn across, let go: the Cleave (a line of light, a burst)
//   4. the left thumb and index pinched and flicked: the book's page turns
// A click, a key or a raised hand held still skips it.
const KEY = 'magician.intro';
const G = '#f0d89c', S = 'stroke="#f0d89c" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" fill="none"';
// an open hand, palm towards us: palm, four fingers and a thumb
const openHand = `<g ${S}><path d="M-22 10 Q-24 34 0 40 Q24 34 22 10 Z"/><path d="M-16 10 V-26 M-5 8 V-36 M6 8 V-34 M17 10 V-24"/><path d="M-22 18 Q-34 8 -36 -6"/></g>`;
// a pinch: thumb and index meeting in a ring, the other fingers curled
const pinchHand = `<g ${S}><path d="M-20 12 Q-22 34 0 40 Q22 34 20 12 Z"/><path d="M-6 12 V-22 Q-5 -32 3 -27"/><path d="M-20 16 Q-28 -6 1 -25"/><path d="M4 12 Q12 -2 15 8 M12 13 Q19 4 21 12"/></g><circle cx="2" cy="-26" r="3" fill="#fff3cf"/>`;
const CARDS = [
  // 1. palm turns the view
  `<svg viewBox="-120 -90 240 180"><path d="M-70 -62 Q0 -96 70 -62" ${S} opacity="0.55"/><path d="M58 -72 L72 -62 L56 -54" ${S} opacity="0.55" class="mg-arrow"/>
    <g class="mg-palm">${openHand}</g><circle cx="0" cy="62" r="3" fill="${G}" opacity="0.5"/></svg>`,
  // 2. arms and shoulders: walking
  `<svg viewBox="-120 -90 240 180"><g ${S}><circle cx="0" cy="-52" r="15"/><path d="M-34 -24 L34 -24 M-24 -24 L-18 40 M24 -24 L18 40"/>
    <g class="mg-armL"><path d="M-34 -24 L-52 8 L-48 34"/><circle cx="-48" cy="40" r="6"/></g><g class="mg-armR"><path d="M34 -24 L52 8 L48 34"/><circle cx="48" cy="40" r="6"/></g></g>
    <g fill="${G}"><ellipse class="mg-foot1" cx="-70" cy="66" rx="6" ry="10"/><ellipse class="mg-foot2" cx="70" cy="58" rx="6" ry="10"/></g></svg>`,
  // 3. right pinch, drawn, let go: the Cleave
  `<svg viewBox="-120 -90 240 180"><path class="mg-trail" d="M-80 40 L80 -40" stroke="#fff3cf" stroke-width="4" stroke-linecap="round" fill="none"/>
    <g class="mg-burst" ${S}><path d="M80 -40 l14 -10 M80 -40 l16 4 M80 -40 l6 -16 M80 -40 l-4 -15"/></g>
    <g class="mg-slash">${pinchHand}</g></svg>`,
  // 4. left pinch flicked: the page
  `<svg viewBox="-120 -90 240 180"><g ${S} opacity="0.8"><path d="M-46 -70 L0 -62 L46 -70 L46 -20 L0 -12 L-46 -20 Z M0 -62 V-12"/></g>
    <path class="mg-page" d="M0 -62 L40 -68 L40 -18 L0 -12 Z" fill="${G}" opacity="0.35"/>
    <g class="mg-flick" transform="translate(0 40)">${pinchHand}</g></svg>`,
];
const CSS = `#mg-intro { position: fixed; inset: 0; z-index: 9; display: grid; place-items: center; background: radial-gradient(ellipse at center, rgba(8,10,20,0.55), rgba(8,10,20,0.85)); transition: opacity 0.5s ease; cursor: pointer; }
#mg-intro.gone { opacity: 0; pointer-events: none; }
#mg-intro .card { width: min(60vh, 70vw); aspect-ratio: 4 / 3; filter: drop-shadow(0 0 1.4vh rgba(255,210,140,0.35)); }
#mg-intro .card svg { width: 100%; height: 100%; overflow: visible; }
#mg-intro .dots { position: absolute; bottom: 12vh; display: flex; gap: 1.4vh; }
#mg-intro .dots i { width: 0.9vh; height: 0.9vh; border-radius: 50%; border: 1px solid ${G}; }
#mg-intro .dots i.on { background: ${G}; }
#mg-intro .skip { position: absolute; bottom: 6vh; width: 6vh; height: 1px; background: rgba(240,216,156,0.5); }
.mg-palm { animation: mg-palm 3s ease-in-out infinite; }
@keyframes mg-palm { 0%, 20% { transform: translateX(0); } 55%, 80% { transform: translateX(60px); } 100% { transform: translateX(0); } }
.mg-arrow { animation: mg-blink 3s ease-in-out infinite; } @keyframes mg-blink { 0%, 30% { opacity: 0.1; } 55%, 85% { opacity: 0.9; } }
.mg-armL { transform-origin: -34px -24px; animation: mg-swing 1.1s ease-in-out infinite alternate; }
.mg-armR { transform-origin: 34px -24px; animation: mg-swing 1.1s ease-in-out infinite alternate-reverse; }
@keyframes mg-swing { from { transform: rotate(-28deg); } to { transform: rotate(28deg); } }
.mg-foot1 { animation: mg-step 2.2s linear infinite; } .mg-foot2 { animation: mg-step 2.2s linear 1.1s infinite; }
@keyframes mg-step { 0% { opacity: 0; } 8% { opacity: 0.9; } 50%, 100% { opacity: 0; } }
.mg-slash { animation: mg-slash 3s ease-in-out infinite; }
@keyframes mg-slash { 0%, 15% { transform: translate(-80px, 40px) scale(0.9); } 70% { transform: translate(80px, -40px); } 100% { transform: translate(90px, -45px); } }
.mg-trail { stroke-dasharray: 180; animation: mg-trail 3s ease-in-out infinite; }
@keyframes mg-trail { 0%, 15% { stroke-dashoffset: 180; opacity: 1; } 70% { stroke-dashoffset: 0; opacity: 1; } 90%, 100% { stroke-dashoffset: 0; opacity: 0; } }
.mg-burst { opacity: 0; animation: mg-burst 3s ease-out infinite; } @keyframes mg-burst { 0%, 70% { opacity: 0; } 76% { opacity: 1; } 95%, 100% { opacity: 0; } }
.mg-flick { animation: mg-flick 3s ease-in-out infinite; }
@keyframes mg-flick { 0%, 35% { transform: translate(30px, 40px); } 55% { transform: translate(-50px, 40px); } 100% { transform: translate(-50px, 40px); opacity: 0.3; } }
.mg-page { transform-origin: 0 -37px; animation: mg-page 3s ease-in-out infinite; }
@keyframes mg-page { 0%, 40% { transform: scaleX(1); } 62% { transform: scaleX(-1); } 100% { transform: scaleX(-1); } }`;

export function createIntro({ hands } = {}) {
  const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
  const root = document.createElement('div'); root.id = 'mg-intro'; root.className = 'gone'; root.hidden = true;
  root.innerHTML = `<div class="card"></div><div class="dots">${CARDS.map(() => '<i></i>').join('')}</div><div class="skip"></div>`;
  document.body.appendChild(root);
  const card = root.querySelector('.card'), dots = [...root.querySelectorAll('.dots i')];
  let timer = null, i = 0, on = false;
  const show = (k) => { i = k; card.innerHTML = CARDS[k]; dots.forEach((d, j) => d.classList.toggle('on', j === k)); };
  const hide = () => { if (!on) return; on = false; clearInterval(timer); root.classList.add('gone'); setTimeout(() => { if (!on) root.hidden = true; }, 600); };
  const api = {
    get shown() { return on; },
    /** shows it now (I, or the pause screen) */
    play() { on = true; root.hidden = false; requestAnimationFrame(() => root.classList.remove('gone')); show(0); clearInterval(timer); timer = setInterval(() => { if (i + 1 >= CARDS.length) hide(); else show(i + 1); }, 3200); },
    /** the first time only */
    first() { let seen = false; try { seen = localStorage.getItem(KEY) === '1'; localStorage.setItem(KEY, '1'); } catch { /* private */ } if (!seen) api.play(); },
    hide,
  };
  root.addEventListener('pointerdown', (e) => { e.stopPropagation(); hide(); });
  addEventListener('keydown', (e) => { if (on && e.code !== 'KeyI') hide(); });
  return api;
}

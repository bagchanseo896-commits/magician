// Magic: a meadow, seen through the eyes of whoever is walking in it, staff in hand.
//   ?capture       no clock: window.lab.step(dt, n) advances it (for stills and films)
//   ?patch-test=1  as Patch's test opens it: it begins by itself once loaded, never pauses, and reads no controller;
//                  the rival walks about and never attacks, so whoever is walked by the test's keys is never down
//   ?nostaff       the staff is not drawn
//   ?marks         a burnt patch and a frozen one by the start
//   ?noruin        no ruin (the thing there is to break), and so no physics
//   ?sandbox       no duel: the meadow as it was, with all eight spells and the buildings, and a wizard who rehearses
//   ?bot=0..1      how well the other wizard fights (0.2)
//   ?calm          the other wizard begins calm: he moves and never attacks
//   ?asleep        he begins still: he stands where he is and does nothing (T goes round: fights, calm, still)
//   ?nowizard      no wizards: neither the one by the start nor your own
//   ?still         the wizard by the start stands still (for stills of him)
//   ?first         begins seen through your own eyes, not from behind your wizard (V changes the view)
import * as THREE from 'three';
import { createAir, SUN } from './air.js';
import { createWorld, LEDGE } from './meadow/world.js';
import { createStaff } from './staff.js';
import { createPage } from './page.js';
import { Walker, BOB } from './player.js';
import { Input } from './input.js';
import { createFx } from './fx.js';
import { createFire } from './fire.js';
import { createFlames } from './flames.js';
import { createBeam } from './beam.js';
import { createRuin } from './ruin.js';
import { createBlast } from './blast.js';
import { createHole } from './hole.js';
import { createTwister } from './twister.js';
import { createSpells, SPELLS, COLOSSUS } from './spells.js';
import { createSound } from './sound.js';
import { createTime } from './time.js';
import { spellBar } from './hud.js';
import { loadWizard, rehearse } from './wizard.js';
import { createDuel, RULES } from './duel.js';
import { createNet } from './net.js';
import { createMenu } from './menu.js';
import { createMusic } from './music.js';
import { glyph, kindOf, padNow, KINDS } from './pads.js';
import { createCleave } from './cleave.js';
import { createGiant } from './giant.js';
import { createHands, demoSource } from './hands.js';
import { createBook } from './book.js';
import { REACH, handInWorld, contactOf, leanWanted } from './reach.js';
import { createHand3D } from './hand3d.js';
import { createBook3D } from './book3d.js';
import { createTK } from './tk.js';
import { createTKWater, TKW, strengthAt } from './tkwater.js';
import { createVines } from './vines.js';
import { palmUp } from './levitate.js';
import { createLight } from './light.js';
import { createDiscovery } from './discover.js';
import { createTrials } from './trials.js';
import { createSteer, TUNING } from './steer.js';
import { createShoulderWalk, openOf } from './walk.js';
import { createWave } from './wave.js';
import { createLevitate, LEVITATE } from './levitate.js';
import { createLevFx } from './levfx.js';
import { createEvolve, GROW } from './evolve.js';
import { createTune } from './tune.js';
import { createIntro } from './intro.js';
import { createAmbience } from './ambience.js';
import { createTouch } from './touch.js';
import { createCamCheck } from './camcheck.js';
import { createPlay } from './play.js';
import { createNature } from './nature.js';

const q = new URLSearchParams(location.search);
// (MAGICIAN: an old copy of the page (kept by the browser or the host) loads itself again, once, when a newer build is up)
const BUILD = typeof __BUILD__ === 'string' ? __BUILD__ : 'dev';
if (BUILD !== 'dev' && !BUILD.startsWith('local')) fetch('./version.json', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((v) => {
  if (v?.build && v.build !== BUILD && sessionStorage.getItem('magician.reloaded') !== v.build) { sessionStorage.setItem('magician.reloaded', v.build); location.reload(); }
}).catch(() => {});
const capture = q.has('capture'), testing = q.has('patch-test');
// ?dev: what is there for making the game, kept from players: the rule sets (a Rules page, the keys 5 to 0 and their name
// under the round), the rival calmed or stilled with T, and Settings' menu sounds and looking about.
const dev = q.has('dev');
if (dev) document.body.classList.add('dev');
// A duel, unless the sandbox is asked for: no buildings to break, and the duel's own spells in place of the sandbox's.
// (And unless there is no wizard to fight as: a copy of the repository has none, and is the sandbox. Said further down.)
let duelling = !q.has('sandbox') && !q.has('nowizard');
// What is missing from this copy, said where it is seen: one line at the foot of the page.
const lacking = [];
const lack = (text) => { lacking.push(text); const note = document.getElementById('note'); if (note) { note.textContent = lacking.join(' · '); note.hidden = false; } };
if (q.has('shot')) document.body.classList.add('shot');
const timings = {};
let mark = performance.now();
const lap = (name) => { const now = performance.now(); timings[name] = Math.round(now - mark); mark = now; };
const loading = document.getElementById('loading');
// The cover is over everything while the meadow is made, and until they begin.
const title = document.getElementById('title'), bar = document.getElementById('bar');
if (capture) title?.remove();
let shown = true, loaded = false, told = 0.02, begun = capture, paused = false;
// (the title, where the game is a duel: the meadow is alive behind the menu, and seen from an eye that goes slowly by)
let titled = false, titleT = 0, leaveTitle = null, menuUp = false;
// (a menu over a game: what is typed and moved is the menu's, not the wizard's, whether or not the game has stopped)
let deaf = false;
const titleEye = { position: new THREE.Vector3(), target: new THREE.Vector3() };
const say = (text) => { told = Math.min(0.95, told + 0.1); if (loading) loading.textContent = text; bar?.style.setProperty('--p', told); };
const turn = () => new Promise((resolve) => setTimeout(resolve, 0));
// If making the game fails, they are told so, and are not left looking at a circle that will never close.
let ready = false;
const failed = (e) => { if (ready || !loading?.isConnected) return; loading.textContent = 'Could not start: reload the page'; loading.classList.add('failed'); console.error('loading failed:', e?.reason ?? e?.error ?? e?.message ?? e); };
addEventListener('error', failed);
addEventListener('unhandledrejection', failed);

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
// (MAGICIAN: with the webcam, tracking shares the GPU: the quality below starts low, and the governor moves it)
const camPlay = q.has('cam') && !capture;
// MAGICIAN: quality, three ways (Q goes round them; kept in this browser; ?quality=low|medium|high). Measured on the
// owner's laptop on the charger with the webcam tracking: the old webcam setting (1 pixel a pixel, 3/4 of the grass,
// 2048 shadow) ran at 36 fps (p95 51 ms); LOW (3/4 pixel, 3/10 grass, 1024 shadow) at a locked 60 (p95 17 ms), and the
// tracking itself went from 112 to 36 ms a picture, having the GPU more to itself.
const QUALITY = {
  low: { ratio: 0.75, min: 0.5, max: 0.9, grass: 0.3, floor: 0.2, shadow: 1024 },
  medium: { ratio: 1, min: 0.6, max: 1.1, grass: 0.55, floor: 0.3, shadow: 2048 },
  high: { ratio: Math.min(devicePixelRatio, 1.5), min: 0.8, max: Math.min(devicePixelRatio, 1.5), grass: 1, floor: 0.5, shadow: 4096 },
  // (on the battery: measured on the owner's laptop, the frames came at 16 to 83 ms, the GPU and the tracking slowed
  //  down together: still 60, with half the pixels, a tenth of the grass and no shadows)
  battery: { ratio: 0.5, min: 0.4, max: 0.6, grass: 0.1, floor: 0.05, shadow: 512, noShadow: true },
};
// (MAGICIAN: with the webcam, on the battery: the battery setting, whatever was chosen, unless ?quality says; and
//  it follows the charger being put in or taken out while playing)
const battery = camPlay && !q.has('quality') ? await Promise.race([navigator.getBattery?.().catch(() => null) ?? null, new Promise((ok) => setTimeout(() => ok(null), 400))]) : null;
const onBattery = () => Boolean(battery && !battery.charging);
const qualityName = onBattery() ? 'battery' : (() => { const w = q.get('quality'); if (QUALITY[w]) return w; try { const s = localStorage.getItem('magician.quality'); if (QUALITY[s]) return s; } catch { /* private */ } return camPlay ? 'low' : 'high'; })();
const quality = QUALITY[qualityName];
renderer.setPixelRatio(capture ? 1 : quality.ratio);
renderer.setSize(innerWidth, innerHeight);
renderer.autoClear = false;
// A browser with its hardware acceleration off draws on the processor: a frame takes seconds, and loading minutes.
// They are told what to change, at once, and nothing more is made. (?slow: go on all the same.)
{
  const gl = renderer.getContext(), named = gl.getExtension('WEBGL_debug_renderer_info');
  const card = named ? String(gl.getParameter(named.UNMASKED_RENDERER_WEBGL)) : '';
  if (!capture && !q.has('slow') && /swiftshader|llvmpipe|softpipe|software|basic render/i.test(card)) {
    if (loading) { loading.textContent = 'Turn on hardware acceleration in your browser'; loading.classList.add('failed'); }
    console.warn('drawn on the processor:', card);
    await new Promise(() => {});
  }
}
renderer.shadowMap.enabled = !quality.noShadow;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.getElementById('view').appendChild(renderer.domElement);
// Listened for from the start, not once loaded: the page may go fullscreen while the world is still being made.
const fitting = [];
let fitW = 0, fitH = 0;
/** MAGICIAN: the frame-rate governor. Under 50 fps for 1.5 s, fewer pixels; over 58 for 4 s, more (up to the cap). */
const governor = { ratio: renderer.getPixelRatio(), fps: 60, low: 0, high: 0, min: quality.min, max: quality.max, quality: qualityName, cap: quality.cap ?? 0 };
window.__lowPower = qualityName === 'battery';
// (the charger put in or taken out: the frame cap, the pixels and the grass follow at once; the shadow stays as it began)
const badge = document.createElement('div');
badge.textContent = 'BATTERY MODE · PLUG IN FOR FULL DETAIL';
badge.style.cssText = 'position:fixed;right:1.5vh;top:1.5vh;z-index:6;padding:0.4vh 1.1vh;border-radius:1.5vh;background:rgba(40,30,10,0.6);color:#ffd890;font:1.3vh Georgia,serif;letter-spacing:0.12em;pointer-events:none';
badge.style.display = qualityName === 'battery' ? '' : 'none';
document.body.appendChild(badge);
battery?.addEventListener?.('chargingchange', () => {
  const to = QUALITY[onBattery() ? 'battery' : (QUALITY[qualityName] && qualityName !== 'battery' ? qualityName : 'low')];
  governor.cap = to.cap ?? 0; governor.min = to.min; governor.max = to.max; governor.ratio = to.ratio; renderer.setPixelRatio(to.ratio);
  governor.grass = to.grass; governor.thin?.(); for (const fit of fitting) fit();
  window.__lowPower = to === QUALITY.battery; badge.style.display = window.__lowPower || capped.on ? '' : 'none';
});
window.__governor = governor;
if (q.has('probe')) window.__renderer = renderer;   // (?probe: the renderer, for the checks in tools/)
// (MAGICIAN, from the owner: it stuttered. On the owner's laptop on the battery, with Windows' battery saver on, the
//  browser gives the page a frame only every 33 ms, whatever the game does (an empty page too): nothing in the game can
//  make that smoother. So when nearly every frame comes at 33 ms, they are told why, and what to do: plug in.)
const capped = { n: 0, at30: 0, on: false };
function watchCap(dt) {
  capped.n++; if (dt > 0.031 && dt < 0.0355) capped.at30++;
  if (capped.n < 90) return;
  const on = capped.at30 / capped.n > 0.85; capped.n = 0; capped.at30 = 0;
  if (on === capped.on) return; capped.on = on; window.__capped30 = on;
  badge.textContent = on ? '30 FPS LIMIT: BATTERY SAVER · PLUG IN TO SMOOTH IT' : 'BATTERY MODE · PLUG IN FOR FULL DETAIL';
  badge.style.display = on || window.__lowPower ? '' : 'none';
}
function govern(dt) {
  if (capture || dt <= 0 || dt > 0.5) return;
  if (camPlay) watchCap(dt);
  governor.age = (governor.age ?? 0) + dt; if (governor.age < 3) return;
  governor.fps += (1 / dt - governor.fps) * Math.min(1, dt * 2);
  const aim = governor.cap || 60;
  // (MAGICIAN: by the frames missed, not the average: a GPU just short of 60 a second draws most frames in time and
  //  misses one in four or five, which the average hardly shows and the eye sees as stutter. One missed in 25 over
  //  most of a second and the picture is made smaller; it is made bigger again only after 8 s with none missed, and
  //  never back up to where it missed, for half a minute (it went up and down before, a hitch each time))
  const miss = dt > 1.45 / aim ? 1 : 0;
  governor.miss = (governor.miss ?? 0) + (miss - (governor.miss ?? 0)) * Math.min(1, dt * 1.5);
  governor.low = governor.miss > 0.04 ? governor.low + dt : 0;
  governor.high = governor.miss < 0.004 ? governor.high + dt : 0;
  governor.ceilT = Math.max(0, (governor.ceilT ?? 0) - dt);
  let r = governor.ratio;
  if (governor.low > 0.75 && r <= governor.min && governor.grass > quality.floor) { governor.grass = Math.max(quality.floor, governor.grass - 0.1); governor.thin?.(); governor.low = 0; governor.miss = 0.02; }
  // (MAGICIAN: frames missed again where it missed before (the webcam's tracking takes its share in turns): kept down
  //  twice as long each time, up to five minutes, not tried every half minute, a jump in the picture each time)
  if (governor.low > 0.75 && r > governor.min) { governor.ceilN = Math.abs((governor.ceil ?? 0) - r) < 1e-6 ? (governor.ceilN ?? 0) + 1 : 0; governor.ceil = r; governor.ceilT = Math.min(300, 30 * 2 ** governor.ceilN); r = Math.max(governor.min, r - 0.1); governor.low = 0; governor.miss = 0.02; }
  else if (governor.high > 8 && r < governor.max && !(governor.ceilT > 0 && r + 0.1 >= governor.ceil - 1e-6)) { r = Math.min(governor.max, r + 0.1); governor.high = 0; }
  if (r !== governor.ratio) { governor.ratio = r; governor.changes = (governor.changes ?? 0) + 1; renderer.setPixelRatio(r); for (const fit of fitting) fit(); }
}
function fitView() {
  fitW = innerWidth; fitH = innerHeight;
  const now = renderer.getSize(new THREE.Vector2());
  if (now.x !== innerWidth || now.y !== innerHeight) renderer.setSize(innerWidth, innerHeight);
  for (const fit of fitting) fit();
}
addEventListener('resize', fitView);

const scene = new THREE.Scene();
if (q.has('probe')) window.__scene = scene;   // (and the scene)
lap('start');
const air = createAir();
// (MAGICIAN: the touched water's wave field, read by the pond's surface: set by wave.js once it is made)
Object.assign(air.uniforms, { tRipple: { value: null }, uRipO: { value: new THREE.Vector2() }, uRipS: { value: 24 }, uRipK: { value: 6 }, uRipOn: { value: 0 } });
const world = await createWorld({ air, renderer, scene, say, turn });
// (MAGICIAN: with the webcam, the sun's shadow is drawn at half the size, a quarter of the work)
// (and the grass: the big instanced fields, so the governor can thin them when fewer pixels are not enough)
const fields = [];
scene.traverse((o) => { const g = o.geometry; if (g?.isInstancedBufferGeometry && g.instanceCount > 100000) fields.push({ g, full: g.instanceCount }); });
governor.grass = capture ? 1 : quality.grass;
const thin = () => { for (const f of fields) f.g.instanceCount = Math.round(f.full * governor.grass); };
thin(); governor.thin = thin;
if (!capture) scene.traverse((o) => { if (o.isLight && o.castShadow && o.shadow.mapSize.x > quality.shadow) { o.shadow.mapSize.set(quality.shadow, quality.shadow); o.shadow.map?.dispose(); o.shadow.map = null; } });
// (Q: the next quality, from a fresh load; F: the frame rate shown at the top right)
addEventListener('keydown', (e) => {
  if (!camPlay) return;   // (with keys, Q and F are the duel's and the strafe's)
  if (e.code === 'KeyQ' && !e.repeat) { const ks = Object.keys(QUALITY), next = ks[(ks.indexOf(qualityName) + 1) % ks.length]; try { localStorage.setItem('magician.quality', next); } catch { /* private */ } const u = new URL(location.href); u.searchParams.delete('quality'); location.href = u.href; }
  if (e.code === 'KeyF' && !e.repeat) { if (e.shiftKey) window.__playLog?.save(); else fpsShown = !fpsShown; }
});
let fpsShown = q.has('fps');
/** (MAGICIAN) a part of each frame timed for the play log: obj[name] wrapped, its ms added to __sect[label] */
const timed = (obj, name, label) => { const f = obj?.[name]; if (typeof f !== 'function') return; obj[name] = function (...a) { const t = performance.now(); try { return f.apply(this, a); } finally { const d = performance.now() - t, s = window.__sect; if (s) { s[label] = (s[label] ?? 0) + d; } const M = window.__sectMax ??= {}; if (d > (M[label] ?? 0)) M[label] = d; } }; };
{
  const el = document.createElement('div'); el.style.cssText = 'position:fixed;right:2vh;top:6.5vh;z-index:9;padding:0.4vh 1vh;border-radius:0.6vh;background:rgba(8,10,20,0.7);color:#f3e4c0;font:1.4vh monospace;pointer-events:none;display:none';
  document.body.appendChild(el);
  // (MAGICIAN: the numbers of how it runs, every half second: shown with F, and the last 30 s kept, saved by Shift+F as a
  //  file of numbers only (no pictures), for the owner to send)
  let n = 0, t0 = performance.now(), worst = 0, last = t0, over = 0, work = 0, r0 = 0, p0 = 0, bat = null;
  navigator.getBattery?.().then((b) => { bat = b; }).catch(() => {});
  const log = [];
  // (MAGICIAN: where each frame's time goes, by part (timed() below wraps them), and a few more numbers for the real
  //  play's log: the wheel's angle and turn, the walking's swings and why not, the hands' glitches, the heap)
  const sect = (window.__sect = {}), sectMax = (window.__sectMax = {});
  let wheelN = 0, wheelA = 0, wheelTurn = 0, heap0 = performance.memory?.usedJSHeapSize ?? 0, gcs = 0, walk0 = null, glitch0 = 0, pics0 = 0;
  window.__diagFrame = (wheel, look) => { if (wheel != null) { wheelN++; wheelA += Math.abs(wheel); wheelTurn += Math.abs(look); } };
  window.__playLog = {
    get rows() { return log; },
    save() {
      const blob = new Blob([JSON.stringify({ at: new Date().toISOString(), build: BUILD, quality: qualityName, screen: [innerWidth, innerHeight, devicePixelRatio], camera: window.__camVideo ? [window.__camVideo.videoWidth, window.__camVideo.videoHeight] : null, cores: navigator.hardwareConcurrency, rows: log, walkCounts: window.__shoulders?.counts ?? null, poses: window.__poses?.stats ?? null }, null, 1)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'magician-play-log.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      el.style.display = ''; el.textContent = 'saved: magician-play-log.json (Downloads)'; setTimeout(() => { if (!fpsShown) el.style.display = 'none'; }, 2500);
    },
  };
  const f = (t) => {
    n++; const d = t - last; worst = Math.max(worst, d); if (d > 33.5) over++; last = t; work += window.__workMs ?? 0;
    if (t - t0 > 500) {
      const span = t - t0, tr = window.__track ?? {};
      const row = { t: +(t / 1000).toFixed(1), fps: Math.round((n * 1000) / span), worst: Math.round(worst), over33: over, busy: Math.round((work / span) * 100), handHz: +((((tr.results ?? 0) - r0) * 1000) / span).toFixed(1), poseHz: +((((tr.poses ?? 0) - p0) * 1000) / span).toFixed(1), handMs: Math.round(tr.handMs ?? 0), poseMs: Math.round(tr.poseMs ?? 0), late: Math.round(tr.late ?? 0), ratio: +governor.ratio.toFixed(2), battery: bat ? (bat.charging ? 'charging' : 'battery') + ' ' + Math.round(bat.level * 100) + '%' : '?', hands: [Boolean(window.__hands?.frame?.left), Boolean(window.__hands?.frame?.right)], kept: [window.__hands?.frame?.left?.kept ?? '', window.__hands?.frame?.right?.kept ?? ''] };
      r0 = tr.results ?? 0; p0 = tr.poses ?? 0;
      // per part: ms a frame on average, and the most in one frame
      row.ms = {}; for (const k in sect) { row.ms[k] = [+(sect[k] / n).toFixed(2), +(sectMax[k] ?? 0).toFixed(1)]; sect[k] = 0; sectMax[k] = 0; }
      row.wheel = wheelN ? [+(wheelA / wheelN * 57.3).toFixed(1), +(wheelTurn / Math.max(1e-3, span / 1000)).toFixed(2)] : null; wheelN = wheelA = wheelTurn = 0;
      const wc = window.__shoulders?.counts; if (wc) { const d = {}; for (const k in wc) d[k] = wc[k] - (walk0?.[k] ?? 0); row.walk = d; walk0 = { ...wc }; }
      const ps = window.__poses?.stats; if (ps) { row.glitch = [ps.glitches - glitch0, ps.pictures - pics0]; glitch0 = ps.glitches; pics0 = ps.pictures; }
      const hp = performance.memory?.usedJSHeapSize; if (hp != null) { if (hp < heap0 - 2e6) gcs++; row.heapMB = +(hp / 1e6).toFixed(1); row.gc = gcs; gcs = 0; heap0 = hp; }
      row.open = window.__handsOpen ?? null; row.walking = window.__shoulders?.walking ?? false;
      log.push(row); if (log.length > 60) log.shift();
      if (fpsShown) el.textContent = `${row.fps} fps · worst ${row.worst} ms · ${row.over33} slow · main ${row.busy}% · hands ${row.handHz}/s ${row.handMs} ms · body ${row.poseHz}/s · ${row.ratio}x · ${row.battery} · ${qualityName.toUpperCase()} (Q) · Shift+F saves`;
      n = 0; t0 = t; worst = 0; over = 0; work = 0;
    }
    el.style.display = fpsShown ? '' : el.textContent.startsWith('saved') ? '' : 'none';
    requestAnimationFrame(f);
  };
  requestAnimationFrame(f);
}
const camera = new THREE.PerspectiveCamera(world.fov, innerWidth / innerHeight, 0.12, world.far);
fitting.push(() => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });
// ?marks: a burnt patch and a frozen one by the start, to see that the ground takes what magic will write to it
if (q.has('marks')) { world.mark(-5, 27, 4.5, 0, 1); world.mark(5.5, 26, 4.5, 1, 1); }
lap('world');

say('Taking up the staff');
await turn();
const walker = new Walker(world);
const staff = q.has('nostaff') ? null : createStaff({ air, atlas: world.atlas });
if (staff) { staff.resize(innerWidth / innerHeight); fitting.push(() => staff.resize(innerWidth / innerHeight)); }
// Wizards: the figure every player is seen as. One is your own, seen only when the view is from behind him (V);
// the other stands for another player, and for now goes through what a player does by himself, a few paces along the way.
// (MAGICIAN: first person, and the wizard's figure is not in this repo (MISSING_ASSETS.md): asked for only with ?wizard)
const wizards = q.has('nowizard') || !q.has('wizard') ? null : await loadWizard({ air, world, scene }).catch((e) => { console.warn('no wizard:', e?.message ?? e); return null; });
// (no wizard in this copy: then there is no duel, and it is the sandbox whole, with its spells and its buildings)
if (duelling && !wizards) {
  duelling = false;
  lack('No duel here: the wizard is not in this copy (MISSING_ASSETS.md says how to get him)');
  console.info('Duel: none, since public/people/wizard.glb is not here. MISSING_ASSETS.md in the repo says what he is and how to get him. The sandbox plays as it is.');
}
const other = wizards?.make() ?? null, me = wizards?.make() ?? null;
if (other) { const s = world.start; other.place(s.x + Math.sin(s.yaw) * 7, s.z + Math.cos(s.yaw) * 7, s.yaw + Math.PI); }
const drill = other && !q.has('still') && !duelling ? rehearse(other, world) : null;
if (me) me.body.visible = false;
let third = !q.has('first');
// (what the spell in hand is doing, as the staff is told it: your own wizard is told the same)
const spellNow = { colour: '#58d8ff', power: 1, circle: 0, kick: 0 };
if (staff) {
  const cast0 = staff.cast, tip0 = staff.tip;
  staff.cast = (colour, power, circle, kick, dt, sides) => { spellNow.colour = colour; spellNow.power = power; spellNow.circle = circle; spellNow.kick = kick; cast0(colour, power, circle, kick, dt, sides); };
  // (seen from behind, a spell leaves the staff he holds, not the one before the eye)
  staff.tip = (eye, out) => (third && me ? me.held.heart(out) : tip0(eye, out));
}
// (MAGICIAN: the owner: with the webcam there is no staff, only the hands; a spell comes from the right index's tip
//  (reach.js), or, with the hand not seen, from where the hand would be, low on the right. Keys and a mouse keep it)
const handStaff = Boolean(staff) && q.has('cam') && !capture && !q.has('nohands3d');
if (handStaff) staff.tip = (eye, out) => { const r = window.__reach; return r?.on?.[1] ? out.copy(r.pts[1][8]) : out.set(0.22, -0.2, -0.6).applyQuaternion(eye.quaternion).add(eye.position); };
const input = new Input(renderer.domElement, { pads: !capture && !testing && !q.has('nopad') });
const post = createPage(renderer);
// magic: what is seen of it in the air, the fire that spreads by itself, and the spells
const fx = createFx(air);
scene.add(fx.group);
// things to break: what is built in the meadow, standing on Patch's destruction physics. Where there is no WebGPU, none.
// (They are raised before the fire is made: nothing grows through their paving, so nothing burns there.)
say('Raising the walls');
await turn();
const ruin = q.has('noruin') || duelling ? null : await createRuin({ air, meadow: world, scene, fx, say, turn }).catch((e) => { console.warn('no buildings:', e); return null; });
if (ruin) world.blockers = (f) => { ruin.block(f); world.capBlock?.(f); };
// (no WebGPU, or it failed: the meadow and the spells are all there, the buildings are not, and they are told why)
else if (!q.has('noruin') && !duelling) lack('No buildings here: this browser has no WebGPU');
lap('ruin');
const flames = createFlames(air);
scene.add(flames.mesh);
const fire = createFire({ world, air, fx, flames });
const spellsBar = spellBar(document.getElementById('spells'), SPELLS);
const beam = createBeam(air);
scene.add(beam.mesh);
// (the ground is dug where there are no duels: in one, both would have to see the same holes)
world.digs = !duelling && !q.has('nodig');
const blast = createBlast({ air, world, fx, fire, ruin, scene });
const hole = createHole({ air, world, fx, fire, ruin, scene });
const twister = createTwister({ air, world, fx, fire, ruin, scene });
const time = createTime({ air, world, fx, fire, ruin, blast, hole, twister, scene });
fitting.push(() => time.resize(innerHeight * renderer.getPixelRatio()));
// (the Cleave draws its stroke in the scene and runs its own instant; its sounds go to the sound, which is made further down)
const cutTip = document.getElementById('cut-tip');
const giant = staff && !duelling && COLOSSUS ? createGiant({ air, world, ruin, fx, scene, wizards, heard: (what, o) => sound?.cue(what, o) }) : null;
// (MAGICIAN: the Cleave starts small and grows with use and with spells found: evolve.js. The moment it grows: light
//  off the right hand, a chime, and its mark in the corner filled one more)
// (MAGICIAN: the owner: the Cleave is taken out for now. Not known, not made, not taught; ?slash brings it back)
const SLASH = q.has('slash');
const pageKeys = [];
addEventListener('keydown', (e) => { if (e.repeat) return; if (e.code === 'BracketRight') pageKeys.push(1); else if (e.code === 'BracketLeft') pageKeys.push(-1); });
const growMark = (() => {
  if (capture || !SLASH) return null;
  const el = document.createElement('div'); el.id = 'mg-grow';
  el.style.cssText = 'position:fixed;left:2vh;bottom:2vh;z-index:7;display:flex;gap:0.5vh;align-items:center;pointer-events:none;opacity:0.75;transition:transform 0.4s ease,opacity 0.4s ease';
  document.body.appendChild(el);
  return (tier, flash = false) => {
    el.innerHTML = '<svg viewBox="-12 -12 24 24" width="22" height="22" fill="none" stroke="#f0d89c" stroke-width="2" stroke-linecap="round"><path d="M-9 9 L9 -9 M3 -9 H9 V-3"/></svg>' + [1, 2, 3].map((k) => `<span style="width:0.9vh;height:0.9vh;border-radius:50%;border:1px solid #f0d89c;background:${k <= tier ? '#f0d89c' : 'transparent'}"></span>`).join('');
    if (flash) { el.style.transform = 'scale(1.6)'; el.style.opacity = '1'; setTimeout(() => { el.style.transform = ''; el.style.opacity = '0.75'; }, 900); }
  };
})();
let growGlow = 0;
const evolve = window.__evolve = createEvolve({ onGrow: (tier) => { sound?.cue('grow', { tier }); growGlow = 1.2; growMark?.(tier, true); } });
growMark?.(evolve.tier);
window.__grow = GROW;
const cleave = staff && !duelling && SLASH ? createCleave({ air, world, ruin, fx, scene, camera, heard: (what, o) => sound?.cue(what, o), grow: () => evolve.m, onCut: () => evolve.cut() }) : null;
const spells = staff && !duelling ? createSpells({ world, air, fx, fire, staff, beam, ruin, blast, hole, twister, time, cleave, giant, camera, walker, dom: renderer.domElement, onSelect: (i) => spellsBar.select(i), onSplash: (p, w, dt) => window.__play?.splash(p, w, dt), blocked: () => (window.__play?.phase === 'play' && window.__play.onWater?.()) || Boolean(window.__nature?.onPlace()) }) : null;
if (spells) { window.__spells = spells; window.__SPELLS = SPELLS; }
spellsBar.select(spells?.selected ?? 0);
// (web-magic: hands cast the Cleave; ?demo plays a scripted pair, ?cam the webcam; the book by the left hand)
const hands = spells ? createHands({ camera, spellKey: () => { const k = (window.__play?.wetRight && window.__play.phase === 'play') || window.__nature?.touchRight ? null : window.__found?.teaching?.key ?? spells.key; return (k === 'water' && window.__tk) || (k === 'growth' && window.__growSpell) ? null : k; } }) : null;
if (hands && q.has('demo')) hands.use(demoSource());
if (hands && q.has('cam')) import('./camera.js').then((m) => m.webcamSource().then((s) => hands.use(s))).catch((e) => console.warn('no webcam source:', e));
const book = createBook(document.body);
// (MAGICIAN: the spellbook as a real book in the first person (book3d.js); ?flatbook: the flat one drawn over the view)
const book3d = !capture && !q.has('flatbook') ? createBook3D(scene, { renderer }) : null;
if (book3d) { book.flat?.(false); window.__book3d = book3d; }
window.__book = book;
if (q.has('modelcheck')) import('./camera.js').then(async (m) => { const t0 = performance.now(); const mk = await m.loadMarker(); const c = document.createElement('canvas'); c.width = 64; c.height = 64; const r = mk.detectForVideo(c, performance.now()); window.__model = { ok: true, ms: Math.round(performance.now() - t0), hands: r.landmarks.length }; }).catch((e) => { window.__model = { ok: false, error: String(e?.message ?? e) }; });
const light = createLight(document.body);
// (web-magic: spells are come to by playing with the world (play.js): the Cleave is known from the start, Water is
//  realised at the pond. ?pages brings back the old way, loose pages in the meadow; ?allpages has every spell at once.)
const pagesWay = q.has('pages');
const found = spells ? createDiscovery({ scene, world, camera, spells, walker, places: pagesWay ? undefined : [], onTeach: (spell) => book.teach(spell), onLeave: () => book.untaught(), onFound: (spell) => book.learned(spell) }) : null;
const play = spells && !pagesWay ? createPlay({ scene, world, camera, fx, spells, onRealize: (spell) => { book.learned(spell); book3d?.learned(spell); } }) : null;
window.__play = play;
const nature = play ? createNature({ scene, world, camera, fx, spells, byHand: q.has('cam') && !capture && !q.has('nohands3d'), sound: { cue: (...a) => sound?.cue(...a) }, onRealize: (spell) => { book.learned(spell); book3d?.learned(spell); } }) : null;
window.__nature = nature;
let touch = null, wave = null;   // (MAGICIAN: made once the sound is there, below)
if (play && SLASH) spells.learn(SPELLS.findIndex((s) => s.key === 'cleave'));
if (found && q.has('allpages')) { found.learnAll(); if (play) { SPELLS.forEach((s, i) => { if (!s.sandbox && (SLASH || s.key !== 'cleave')) spells.learn(i); }); spells.select(SPELLS.findIndex((s) => s.key === (SLASH ? 'cleave' : 'water'))); } }
let mouseHeld = false;
addEventListener('mousedown', (e) => { if (e.button === 0) mouseHeld = true; });
addEventListener('mouseup', (e) => { if (e.button === 0) mouseHeld = false; });
window.__found = found;
// (web-magic: getting about as the owner chose: look with the head, go where the left hand points and pinches; steer.js)
const steer = createSteer();
window.__steer = steer;
// (and walking by the shoulders moved in turn, as the owner asked: walk.js; it took the place of the left hand's pinch)
const shoulders = createShoulderWalk();
let handsOpen = false;
// (MAGICIAN: levitation: both palms up lifts, both pressed down crouches; it took the place of jumping and crouching
//  from the head and shoulders, which the owner found too hard. Space held floats too, X crouches)
// (MAGICIAN: Wind's page open, it lifts far higher (WIND_LIFT): the owner's Wind spell. Its own settings over the tuned ones)
const WIND_LIFT = { max: 12, gain: 30, glide: 3.5 };
const levT = Object.create(LEVITATE);
const lev = window.__lev = createLevitate(levT);
// (MAGICIAN: the hands in the world, and touching with them (reach.js, hand3d.js); ?nohands3d: the old way, a finger pointed)
const hands3d = hands && q.has('cam') && !capture && !q.has('nohands3d');
const hand3d = hands3d ? createHand3D(scene) : null;
const handPts = [0, 1].map(() => Array.from({ length: 21 }, () => new THREE.Vector3()));
// (MAGICIAN: the hands as drawn: eased toward where they are read, quickly (a thirtieth of a second), so the depth read
//  from the palm's size, which jumps a little with each picture, does not shake them; touching uses where they are read)
const handShown = [0, 1].map(() => Array.from({ length: 21 }, () => new THREE.Vector3())), shownOn = [false, false];
const holdPts = Array.from({ length: 21 }, () => new THREE.Vector3());   // (the left hand holding the book: book3d.js)
const handOn = [false, false], handBase = [0, 0], bookHand = new THREE.Vector3();
let leanWant = 0, leanKeep = 0;
const aheadOf = (() => { const v = new THREE.Vector3(); return () => {
  const fx = Math.sin(walker.yaw), fz = Math.cos(walker.yaw), f = walker.feet;
  for (const s of [0.5, 1.1, REACH.ahead]) { const x = f.x + fx * s, z = f.z + fz * s; if (world.ground(x, z) < world.water) return true; if (nature?.places?.some((p) => p.phase === 'play' && p.way !== 'fall' && Math.hypot(x - p.x, z - p.z) < p.r + 0.6)) return true; }
  return false; }; })();
window.__reach = { REACH, world, eye: camera.position, pts: handPts, on: handOn, get want() { return leanWant; }, get lean() { return walker.lean ?? 0; } };
let kbFloat = 0, kbHeld = 0, levFx = null;
// (MAGICIAN: the wind about one carried by it: pale streaks and seeds blown past, around and a little ahead)
let windCatch = false;
const windStreak = (k) => { const e = camera.position, a = Math.random() * 6.283, r = 0.8 + 1.8 * Math.random(), fx_ = Math.sin(walker.yaw), fz_ = Math.cos(walker.yaw), ahead = 1.5 + 2.5 * Math.random();
  // (seen in front: long pale lines of air rushing up and back past the eye, and seeds carried with them)
  const line = Math.random() < 0.7;
  fx.spawn({ kind: line ? 5 : 4, x: e.x + fx_ * ahead + Math.cos(a) * r * Math.abs(fz_), y: e.y - 1.5 + 3 * Math.random(), z: e.z + fz_ * ahead + Math.cos(a) * r * Math.abs(fx_), vx: -fx_ * 3 * k, vy: 3.5 * k, vz: -fz_ * 3 * k, life: 0.7, size: line ? [0.018, 0.018] : [0.035, 0.04], colour: [0.92, 1, 0.96], alpha: line ? 0.7 : 0.9, rot: line ? 22 : 0, spin: 3 }); };
// (MAGICIAN: a small meter at the bottom: how near the arms' swing is to a step, and the swings counted toward walking,
//  so the player sees when the game thinks they are swinging)
// (MAGICIAN: the wheel, faint, while both fists hold it: its rim and a mark turned as far as the hands have turned it)
const wheelHud = camPlay ? (() => {
  const el = document.createElement('div');
  el.innerHTML = '<svg viewBox="-60 -60 120 120" style="width:100%;height:100%"><circle r="50" fill="none" stroke="rgba(240,216,156,0.35)" stroke-width="3"/><g><path d="M-50 0 H-20 M20 0 H50 M0 20 V50" stroke="rgba(240,216,156,0.55)" stroke-width="4" stroke-linecap="round"/><circle r="6" fill="rgba(240,216,156,0.5)"/></g></svg>';
  el.style.cssText = 'position:fixed;left:50%;top:62%;width:16vh;height:16vh;transform:translate(-50%,-50%);z-index:5;pointer-events:none;opacity:0;transition:opacity 0.2s';
  document.body.appendChild(el); const g = el.querySelector('g');
  return (a) => { el.style.opacity = a == null ? '0' : '1'; if (a != null) g.setAttribute('transform', 'rotate(' + (a * 180 / Math.PI).toFixed(1) + ')'); };
})() : null;
const walkMeter = camPlay ? (() => {
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;left:50%;bottom:1.6vh;transform:translateX(-50%);z-index:6;width:16vh;height:0.9vh;border-radius:1vh;background:rgba(0,0,0,0.35);overflow:hidden;pointer-events:none;box-shadow:0 0 0 1px rgba(255,230,180,0.25)';
  const bar = document.createElement('div'); bar.style.cssText = 'height:100%;width:0;background:#e8c27a;transition:width 80ms linear';
  el.appendChild(bar); document.body.appendChild(el);
  return (w) => { bar.style.width = Math.round(w.intent * 100) + '%'; bar.style.background = w.walking ? '#8fe08a' : w.streak ? '#f0d080' : '#b8a27a'; };
})() : null;
let strideAim = 0, strideNow = 0;
window.__shoulders = shoulders;
addEventListener('keydown', (e) => { if (e.code === 'KeyK') steer.recalibrate(); });
// MAGICIAN: the webcam controls fitted to who plays (tune.js): calibration as play begins with the webcam (and B),
// the tuning panel (T), and a line of numbers in the console every 10 s
const intro = hands && q.has('cam') && !capture ? createIntro({ hands, slash: SLASH, where: () => walker.feet, moves: () => ({ lift: walker.lift ?? 0, down: (walker.duck ?? 0) > 0.7 }) }) : null;
window.__intro = intro;
// MAGICIAN: how well the camera sees the player (shown while calibrating and in the lesson, and whenever it is poor)
const camCheck = hands && q.has('cam') && !capture ? createCamCheck({ hands }) : null;
if (camCheck) setInterval(() => camCheck.show(Boolean(tune?.calibrating || intro?.shown)), 300);
const tune = hands && q.has('cam') ? createTune({ hands, steer, shoulders, onDone: () => { intro?.first(); const h = document.getElementById('hint'); if (h) { h.classList.remove('faded'); setTimeout(() => h.classList.add('faded'), 14000); } } }) : null;
// (MAGICIAN: with the webcam, the line of controls along the bottom and the pause screen speak of hands, with small
//  drawings, not of keys and a mouse)
if (q.has('cam') && !capture) {
  const I = (d) => '<svg viewBox="-12 -12 24 24" style="width:2.2vh;height:2.2vh;vertical-align:-0.5vh;margin-right:0.6vh" fill="none" stroke="#f0d89c" stroke-width="1.6" stroke-linecap="round">' + d + '</svg>';
  const palm = I('<path d="M-7 -4 Q-7 9 0 9 Q7 9 7 -4 Z"/><path d="M-7 -4 Q-6 -9 -2 -8 Q0 -11 3 -8 Q7 -8 7 -4"/><path d="M-12 -12 H12 M8 -15 L12 -12 L8 -9"/>');
  const arms = I('<circle cx="0" cy="-8" r="3"/><path d="M-6 -3 H6 M-6 -3 L-9 6 M6 -3 L9 4 M-3 -3 L-3 10 M3 -3 L3 10"/>');
  const pinch = I('<circle cx="-2" cy="-2" r="3.5"/><path d="M-8 10 L10 -10" stroke="#fff3cf"/>');
  const page = I('<path d="M-9 -6 L0 -4 L9 -6 V6 L0 8 L-9 6 Z M0 -4 V8"/>');
  const sep = ' &middot; ';
  window.__camHint = palm + 'both fists, turned: look' + sep + arms + 'open hands, arms swung: walk' + sep + 'palms up: float' + sep + 'palms down: crouch (palms up, raised: stand)' + sep + (SLASH ? pinch + 'cleave' + sep : '') + page + 'left pinch, dragged: page<br>I how to play' + sep + 'T tuning' + sep + 'B calibrate' + sep + 'P pause' + sep + 'H hides this';
  const pz = document.querySelector('#pause em'); if (pz) pz.innerHTML = 'I: how to play &middot; T: tuning &middot; B: calibrate again &middot; [ ]: page &middot; M: sound &middot; Q: quality &middot; F: frame rate';
}
addEventListener('keydown', (e) => { if (e.code === 'KeyI' && intro) { if (intro.shown) intro.hide(); else intro.play(); } });
window.__tune = tune;
addEventListener('keydown', (e) => { if (!tune) return; if (e.code === 'KeyT') tune.toggle(); if (e.code === 'KeyB') tune.calibrate(); });   // K: the head's rest learnt again
const ring = (r, a) => { const m = new THREE.Mesh(new THREE.RingGeometry(r * 0.82, r, 48), new THREE.MeshBasicMaterial({ color: 0xfff1d0, transparent: true, opacity: a, depthWrite: false, depthTest: false, toneMapped: false, side: THREE.DoubleSide })   /* (seen through the grass) */); m.rotation.x = -Math.PI / 2; m.visible = false; m.renderOrder = 50; scene.add(m); return m; };
const aimRing = ring(0.45, 0.5), goRing = ring(0.7, 0.75);
const ndc = new THREE.Vector3();
const groundAt = (a) => { ndc.set(a.x * 2 - 1, -(a.y * 2 - 1), 0.5).unproject(camera).sub(camera.position).normalize(); const hit = world.aim(camera.position, ndc, 60); return hit.ground ? hit.point : null; };
let handsWas = 'idle', clicked = false, cleaveWas = 'idle', holdingWas = false;
const trials = spells ? createTrials({ scene, world, camera, fx }) : null;
window.__trials = trials;
addEventListener('mousedown', (e) => { if (e.button === 0 && document.pointerLockElement) clicked = true; });
window.__hands = hands;
fitting.push(() => post.resize());
lap('staff');

// Sound. A film of the game is made with no clock and no sound card: then the sound is worked out alongside, frame by
// frame, only when it is asked for (?capture&sound=<seconds>).
// (If a browser will not make it, the game is played without: it is never a reason not to load.)
let onQuiet = null;
const sound = q.has('nosound') || (capture && !q.get('sound')) ? null : (() => { try { return createSound({ offline: capture ? Number(q.get('sound')) : 0 }); } catch (e) { console.warn('no sound:', e); return null; } })();
if (sound && !capture) {
  for (const what of ['pointerdown', 'keydown']) addEventListener(what, () => sound.wake());
  addEventListener('keydown', (e) => { if (e.code === 'KeyM') { sound.quiet = !sound.quiet; onQuiet?.(sound.quiet); } });
}

if (sound && spells) spells.hear = (what, o) => sound.cue(what, o);
// MAGICIAN: the place's own sound made in code (wind, grass, leaves, water, birds), since the recordings are not
// published; and, as a raised hand cannot wake a page's sound, a small note asking for one click until it is awake.
const ambience = sound && !capture ? createAmbience(sound) : null;
window.__ambience = ambience;
if (play && hands) { wave = createWave({ renderer, air, world, camera, scene, fx, sound, onPlay: (k) => play.boost?.(k) }); window.__wave = wave; }
// (MAGICIAN: Water, the spell, with the webcam: the water moved by the hand (tk.js, tkwater.js); the page has to be open)
const tk = wave && q.has('cam') && !capture ? createTK() : null;
const tkw = tk ? createTKWater({ scene, camera, world, fx, wave, onSplash: (x, z) => nature?.water?.(x, z),
  // (given back within reach of a seed planted (nature.js), it is poured on the seed and not into the pond)
  pourTo: (at) => { const p = nature?.fruitPlace; return p?.planted && !p.watered && Math.hypot(at.x - p.x, at.z - p.z) < 2.2 ? new THREE.Vector3(p.x, world.ground(p.x, p.z) + 0.05, p.z) : null; },
  // (the ball thrown strikes: the ruin's blocks it lands among are pushed the way it went)
  onHit: (p, v, k) => { const l = Math.hypot(v.x, v.z) || 1; ruin?.push(p.x, p.z, v.x / l, v.z / l, 1.5 + k, 40 * k, 0.12); } }) : null;
if (tk) { window.__tk = tk; window.__tkw = tkw; window.__tkLag = () => (handOn[1] ? Math.abs(tkw.at.distanceTo(palmOf(handShown[1], new THREE.Vector3())) - tkw.radius * 0.7 - 0.012) : 0); }
const tkSrc = new THREE.Vector3(), tkPalm = new THREE.Vector3();
let handWarm = false;   // (while loading: the hand drawn once, left as it is)
const tipLists = [[4, 8, 12, 16, 20], [4, 8, 12, 16, 20]], tipPts = [0, 1].map(() => Array.from({ length: 5 }, () => new THREE.Vector3()));
let tkEv = [];
// (the nearest water to p within TKW.near m, round about it: its distance, its place in tkSrc; or null)
const nearWater = (p) => { if (world.ground(p.x, p.z) < world.water) { tkSrc.set(p.x, world.water, p.z); return 0; }
  for (let d = 0.5; d <= TKW.near; d += 0.5) for (let k = 0, n = Math.round(8 + d * 4); k < n; k++) { const a = (k / n) * Math.PI * 2, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; if (world.ground(x, z) < world.water) { tkSrc.set(x, world.water, z); return d; } }
  return null; };
const palmOf = (pts, out) => out.set(0, 0, 0).add(pts[0]).add(pts[5]).add(pts[9]).add(pts[13]).add(pts[17]).multiplyScalar(0.2);
const tkBusy = () => Boolean((tk && (tk.state === 'held' || tkw.active)) || (grow && grow.stage !== 'idle'));
// (MAGICIAN: Growth, the spell, with the webcam: its page open, the right index pointed (held a moment) aims it, the view
//  turning toward the finger; then the palm turned up pours growth where it is aimed, a fist binds there with vines,
//  and the hand opened lets go of either. GROWH: how long each is held before it counts (s), how squarely up the palm)
const GROWH = { aim: 0.3, up: 0.45, turn: 0.2, fist: 0.25, open: 0.2, lost: 0.5 };
const grow = tk ? { stage: 'idle', t: 0, lost: 0, cool: 0, vines: createVines({ scene, world, fx, sound: { cue: (...a) => sound?.cue(...a) } }) } : null;
if (grow) window.__growSpell = grow;
const growDir = new THREE.Vector3();
// (the lessons for it, each until it is done once, in the book's own words)
const tkHint = (() => {
  if (!tk) return null;
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;left:50%;bottom:11vh;transform:translateX(-50%);z-index:4;pointer-events:none;font:600 1.55vh "Palatino Linotype",Georgia,serif;letter-spacing:0.32em;color:#f3e4c0;text-shadow:0 1px 6px rgba(0,0,0,0.7);opacity:0;transition:opacity 0.5s';
  document.body.appendChild(el);
  let done = {}; try { done = JSON.parse(localStorage.getItem('magician.tk2') ?? '{}'); } catch {}
  const say = { lift: 'POINT AND HOLD: WATER GATHERS (MORE BY WATER)', sphere: 'CLOSE THE HAND: A BALL', throw: 'PUSH THE HAND: THROW IT', drop: 'POINT AGAIN: LET IT FALL' };
  return {
    did(e) { if (say[e] && !done[e]) { done[e] = 1; try { localStorage.setItem('magician.tk2', JSON.stringify(done)); } catch {} } },
    show(open, held, ball) {
      let k = null;
      if (open && !held && !done.lift) k = 'lift';
      else if (held) k = ['sphere', 'throw', 'drop'].find((e) => !done[e]) ?? null;
      el.textContent = k ? say[k] : ''; el.style.opacity = k ? 0.9 : 0;
    },
  };
})();
if (play && hands) { touch = createTouch({ scene, world, camera, fx, air, near: (g) => nature?.near(g) ?? 0, rustle: (k) => ambience?.rustle(k) }); window.__touch = touch; }
if (sound && !capture) {
  const note = document.createElement('div'); note.id = 'mg-sound';
  note.style.cssText = 'position:fixed;left:50%;bottom:3vh;transform:translateX(-50%);z-index:8;padding:0.8vh 1.8vh;border-radius:3vh;background:rgba(10,12,24,0.75);border:1px solid rgba(240,216,156,0.45);color:#f3e4c0;font:1.7vh Palatino Linotype,Georgia,serif;letter-spacing:0.12em;cursor:pointer;display:none';
  note.innerHTML = '<svg viewBox="-12 -12 24 24" width="16" height="16" style="vertical-align:-3px;margin-right:8px" fill="none" stroke="#f0d89c" stroke-width="2" stroke-linecap="round"><path d="M-9 -3 H-4 L2 -8 V8 L-4 3 H-9 Z"/><path d="M5 -4 Q8 0 5 4 M7 -7 Q12 0 7 7"/></svg>CLICK ONCE FOR SOUND';
  document.body.appendChild(note);
  setInterval(() => { note.style.display = begun && sound.ctx.state !== 'running' && !sound.quiet ? '' : 'none'; }, 500);
}

// The duel: you and the other wizard, by the same rules.
const duel = duelling && me && other ? createDuel({ world, air, fx, scene, camera, walker, staff, me, other, sound, dom: capture ? null : renderer.domElement, view: () => third, skill: q.has('bot') ? Math.min(1, Math.max(0, Number(q.get('bot')))) : 0.2, calm: q.has('calm') || testing, asleep: q.has('asleep'), dev, set: q.get('rules') ?? 'duel' }) : null;
// Another player to fight, where the game is played on Patch (net.js); what the page does about it is said further down.
let onNet = null;
const net = duel ? createNet({ duel, onChange: (s) => onNet?.(s) }) : null;
if (duel) { document.getElementById('spells').hidden = true; const h = document.getElementById('hint'); if (h) h.innerHTML = `WASD move &middot; Space jumps, again in the air &middot; Shift dashes, upward with Space<br>Left button throws fire, hold for more &middot; Right button wards &middot; F raises a wall &middot; Q or the wheel sets an explosion &middot; hold E for frost${dev ? ' &middot; T calms or stills the rival' : ''} &middot; V changes the view &middot; P pauses &middot; H hides this${dev ? '<br>5 6 7 8 9 0 change the rules' : ''}`; }

// The one clock. Everything that moves is a function of it; `pace` is how fast it runs (1 as a rule).
const clock = { pace: 1 };
let padCast = false;
let free = null;
let shaking = 0;
const blastAt = new THREE.Vector3(), behind = new THREE.Vector3(), anchor = new THREE.Vector3(), eyeAt = { position: new THREE.Vector3() };
// The sandbox put back as it was: the buildings raised again, every tree standing, the ground unburnt and unfrozen,
// the earth untorn, no fire anywhere, nothing in the air. Whoever plays stays where they stand. (R, or the top button held.)
const state0 = world.state.data.slice(), woods0 = world.trees.map((t) => (t ? [t.burnt ?? 0, t.frost ?? 0] : null));
const resetTip = document.getElementById('reset-tip');
if (resetTip) resetTip.hidden = Boolean(duel) || !spells || capture;
const wideQ = new THREE.Quaternion(), wideM = new THREE.Matrix4();
function resetMeadow() {
  if (!spells || duel) return;
  if (resetTip) { resetTip.classList.add('done'); setTimeout(() => resetTip.classList.remove('done'), 450); }
  spells.reset();
  time.forget();
  // (the ground first, filled where it was dug: then what stands on it is put back)
  world.unbare(0);
  ruin?.reset();
  fire.reset();
  world.state.data.set(state0); world.state.touch();
  world.trees.forEach((t, i) => { if (!t || !woods0[i]) return; t.burnt = woods0[i][0]; t.frost = woods0[i][1]; t.burning = 0; t.warm = 0; t.shake = 0; world.treeChanged(t); });
}
// The sandbox has the duel's dash: the same bound on a gust, as far and as fast (duel.js, RULES.dash), upward with a
// jump held, and one to spend at a time. Shift, or the right one of a pad's four. It has no medallion: it is not a spell.
const hop = { t: 0, way: [0, 0], up: 0, far: 0, wait: 0, since: 9 }, HOP_COLOUR = [0.75, 0.95, 1];
function gustOn(dt, inp) {
  const D = RULES.dash;
  hop.wait = Math.max(0, hop.wait - dt);
  if (inp.dash && hop.t <= 0 && hop.wait <= 0 && !paused) {
    const sy = Math.sin(walker.yaw), cy = Math.cos(walker.yaw), x = inp.move.y * sy - inp.move.x * cy, z = inp.move.y * cy + inp.move.x * sy, l = Math.hypot(x, z);
    if (inp.jumpHeld) { hop.up = l > 0.1 ? 0.87 : 1; hop.way = l > 0.1 ? [(x / l) * 0.5, (z / l) * 0.5] : [0, 0]; hop.far = D.up; }
    else { hop.up = 0; hop.way = l > 0.1 ? [x / l, z / l] : [sy, cy]; hop.far = D.far; }
    hop.t = D.takes; hop.wait = D.every;
    // (where he left: a ring of runes, and the grass's leaves thrown up)
    const f = walker.feet;
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; fx.spawn({ kind: 7, x: f.x + Math.cos(a) * 0.7, y: f.y + 0.25, z: f.z + Math.sin(a) * 0.7, vx: Math.cos(a) * 1.5, vy: 0.8, vz: Math.sin(a) * 1.5, life: 0.5, size: [0.2, 0.3], colour: HOP_COLOUR }); }
    for (let i = 0; i < 14; i++) fx.spawn({ kind: 4, x: f.x + fx.rnd(0.5), y: f.y + 0.2, z: f.z + fx.rnd(0.5), vx: -hop.way[0] * 3 + fx.rnd(2), vy: 2 + 2 * Math.random(), vz: -hop.way[1] * 3 + fx.rnd(2), life: 0.9 + 0.6 * Math.random(), size: [0.07, 0.07], colour: [0.36, 0.7, 0.24], grav: -6, drag: 1, spin: fx.rnd(8) });
    sound?.cue('windThrow', { charge: 0 });
  }
  if (hop.t > 0) {
    // (fastest as it takes him, easing as it sets him down; he does not fall while it has him)
    const sp = (hop.far / D.takes) * 3 * (hop.t / D.takes) ** 2, f = walker.feet;
    walker.shove(hop.way[0] * sp * dt, hop.way[1] * sp * dt);
    f.y += hop.up * sp * dt; walker.vel.y = 0; walker.hang = true;
    if (hop.up > 0) walker.grounded = false;
    // (the gust he rides is seen: a ribbon of light and moving air where he has just been)
    for (let q = Math.max(2, sp * dt * 7); q > 0; q--) {
      const back = Math.random() * sp * dt, x = f.x - hop.way[0] * back, z = f.z - hop.way[1] * back, y = f.y + 0.25 + 1.5 * Math.random();
      fx.spawn({ kind: 3, x: x + fx.rnd(0.25), y, z: z + fx.rnd(0.25), vx: hop.way[0] * 2 + fx.rnd(0.6), vy: fx.rnd(0.6), vz: hop.way[1] * 2 + fx.rnd(0.6), life: 0.45 + 0.4 * Math.random(), size: [0.14, 0.03], colour: HOP_COLOUR });
      if (q % 2 < 1) fx.spawn({ kind: 5, x, y, z, vx: hop.way[0] * 20, vy: 0, vz: hop.way[1] * 20, life: 0.22 + 0.15 * Math.random(), size: [0.016, 0.016], colour: [0.92, 1, 0.96], alpha: 0.6, rot: 30 + 30 * Math.random() });
    }
    fx.spawn({ kind: 6, x: f.x, y: f.y + 1.0, z: f.z, life: 0.32, size: [1.5, 0.5], colour: HOP_COLOUR, alpha: 0.22 });
  }
  const rode = hop.t; hop.t = Math.max(0, hop.t - dt);
  // (as it sets him down he keeps some of its speed: a jump made then goes far)
  if (rode > 0 && hop.t <= 0) { walker.vel.x += hop.way[0] * D.carry; walker.vel.z += hop.way[1] * D.carry; if (hop.up > 0) walker.vel.y = 2; walker.hang = false; }
  hop.since = hop.t > 0 ? 0 : hop.since + dt;
}
function tick(dt) {
  govern(dt);
  dt = Math.min(dt, 1 / 20);
  // (a blast all but stops time for the instant it lands)
  // (and the spell of time stops it, and winds it back)
  // (and the Cleave stops it for its instant)
  const pace = clock.pace * blast.pace * hole.pace * time.pace * (cleave?.pace ?? 1) * (giant?.pace ?? 1), back = time.back;
  // (a singularity opens the eye wider)
  const fovNow = world.fov + hole.fov + (duel?.fov ?? 0) + (cleave?.fov ?? 0) + (giant?.fov ?? 0) + (duel ? 0 : 9 * Math.sin(Math.PI * Math.min(1, hop.t / RULES.dash.takes)));
  if (Math.abs(camera.fov - fovNow) > 0.01) { camera.fov = fovNow; camera.updateProjectionMatrix(); }
  air.uniforms.uNow.value += dt * pace - dt * back;
  const inp = input.read(dt);
  if (deaf) { inp.move.x = inp.move.y = 0; inp.look.x = inp.look.y = 0; inp.jump = inp.jumpHeld = false; inp.sprint = false; inp.cast = null; inp.spell = 0; inp.zoom = 0; inp.duel = null; inp.view = false; }
  if (inp.view && me) third = !third;
  // (Space held a moment floats up while it is held, higher the longer: a tap is still a jump)
  kbHeld = inp.jumpHeld ? kbHeld + dt : 0;
  kbFloat = kbHeld > 0.35 ? Math.min(LEVITATE.max, kbFloat + 1.4 * dt) : 0;
  inp.float = kbFloat;
  // (MAGICIAN: one gesture for one thing: no page is taken while floating or crouching, no wheel while a hand holds water)
  if (hands) { hands.noPages = lev.handsBusy || tkBusy(); hands.noWheel = Boolean(wave?.held?.some((k) => k > 0.05)) || tkBusy(); }
  hands?.apply(inp, dt);
  // (a page being learnt: the gesture is only practised, the view stays on the page)
  if (window.__found?.teaching && hands?.stage !== 'idle') { inp.look.x = 0; inp.look.y = 0; }
  // (the head turns the view, the left hand sends them walking; keys and mouse go on working beside it)
  if (hands) {
    const so = steer.step(dt, { head: hands.frame.head ?? null, left: null, ground: groundAt, feet: walker.feet, yaw: walker.yaw });
    // (MAGICIAN: a hand busy with a gesture (the Cleave, the wheel, a page, touching a place) does not walk)
    const busy = hands.stage !== 'idle' || hands.palmOn || hands.paging || Boolean(window.__nature?.touchRight);
    // (floating or crouching by the palms, the arms do not walk; walking, or a hand holding water, nothing floats)
    // (MAGICIAN, from the owner: walking is with the hands open; fists are the wheel and never walk. The hands seen: none
    //  a fist, one open. None seen (a quick swing blurs them): as they were last seen)
    handsOpen = window.__handsOpen = openOf(hands.frame, handsOpen);
    const wo = shoulders.step(dt, hands.frame.pose ?? null, busy || lev.handsBusy || (walker.lean ?? 0) > 0.2 || tkBusy(), handsOpen);
    const walking = wo.forward > 0 || (shoulders.streak ?? 0) > 0;
    const lo = lev.step(dt, hands.frame, busy || walking || Boolean(wave?.held?.some((k) => k > 0.05)) || Boolean(wave?.on?.some(Boolean)) || leanWant > 0 || (walker.lean ?? 0) > 0.1 || tkBusy(), walker.lift ?? 0);
    walkMeter?.(shoulders);
    if (!tune?.calibrating) { if (lo.crouch) inp.crouch = true; inp.float = Math.max(inp.float ?? 0, lo.target); }
    wheelHud?.(hands.wheel); window.__diagFrame?.(hands.wheel, hands.palmLook);
    tune?.update(dt);
    if (tune?.calibrating) { so.look.x = 0; so.look.y = 0; wo.forward = 0; wo.stepped = false; }
    const byShoulders = wo.forward > 0 && Math.hypot(inp.move.x, inp.move.y) < 0.05;
    // (brisk: forward over 1 is running, over 1.25 the run itself)
    if (byShoulders) { inp.move.y = Math.min(1, wo.forward); if (wo.forward > 1.25) inp.sprint = true; }
    // (as real walking: a step of the shoulders is a step of the feet, a dip of the eye with a sway to that side and
    //  a footfall heard, when they make it, not when the ground covered says so)
    if (byShoulders) {
      if (wo.stepped) strideAim += (2 * Math.PI) / BOB;
      strideNow += (strideAim - strideNow) * Math.min(1, dt * 9);
      walker.strideTo = strideNow;
    } else { walker.strideTo = null; strideNow = strideAim = walker.stride; }
    // (MAGICIAN: the left fist grabs and drags the view round; the head only where it is turned on, in the tuning panel or ?head)
    // (MAGICIAN: one gesture for one thing: the wheel turns the view; the head does not)
    so.look.x = 0; so.look.y = 0;
    if (!cleave?.locked && !window.__found?.teaching) { inp.look.x += so.look.x + (tune?.calibrating ? 0 : hands.palmLook); inp.look.y += so.look.y; }
    if (Math.hypot(inp.move.x, inp.move.y) < 0.05 && (so.move.x || so.move.y)) { inp.move.x = so.move.x; inp.move.y = so.move.y; }
    const ap = steer.aim ? groundAt(steer.aim) : null;
    aimRing.visible = Boolean(ap); if (ap) aimRing.position.set(ap.x, ap.y + 0.06, ap.z);
    goRing.visible = Boolean(steer.target);
    if (steer.target) { goRing.position.set(steer.target.x, world.ground(steer.target.x, steer.target.z) + 0.07, steer.target.z); const k = 1 + 0.12 * Math.sin(performance.now() / 160); goRing.scale.set(k, k, k); }
  }
  book.update(dt, hands);
  light.update(dt, hands);
  // (MAGICIAN: a page turned by the left pinch dragged (pageflip.js), or [ and ] on the keyboard; a turn is heard)
  const pageKey = pageKeys.splice(0).reduce((a, k) => a + k, 0);
  const turnTo = (hands?.flip ?? 0) || pageKey;
  if (turnTo && spells) { const from = spells.key ? SPELLS[spells.selected] : null; spells.select(spells.selected + turnTo); sound?.cue('page'); if (spells.key && from?.key !== spells.key) book3d?.turned(turnTo, from); }
  // (a page being learnt: the gesture made, by hand (it came to its end) or by a click, gives it to the book)
  if (found?.teaching && ((hands?.stage === 'cut' && handsWas !== 'cut') || clicked)) found.made();
  handsWas = hands?.stage; clicked = false;
  // (the places that ask for a spell: the Cleave's cut, or a spell thrown or poured)
  if (trials && spells) {
    const ph = cleave?.phase; if (ph === 'strike' && cleaveWas !== 'strike') trials.cleaved(); cleaveWas = ph;
    const hold = Boolean(spells.cast?.holding || spells.cast?.pour); if (holdingWas && !hold && spells.key && spells.key !== 'cleave') trials.cast(SPELLS[spells.selected].colour.match(/\w\w/g).map((h) => parseInt(h, 16) / 255)); holdingWas = hold;
    trials.update(dt);
  }
  found?.update(dt);
  if (play) {
    // the water is touched where a hand's index tip is (the right one only while it is not casting), or, with no
    // hands, at the middle of the view while the mouse is held
    const f = hands?.frame ?? {}, t = [];
    // (MAGICIAN: with the hands in the world, a hand touches what it is in (reach.js), as a real hand does: by the whole
    //  hand, whatever shape it is in and whatever else it is doing (from the owner: touching is as one really touches,
    //  not with a finger). Without them (keys and mouse) the old ways stay.)
    const hitOf = (k) => (hands3d ? (handOn[k] ? contactOf(handPts[k], world, camera.position) : null) : undefined);
    const rightTouch = Boolean(f.right && (hands3d || (hands.stage === 'idle' && !tkBusy())));
    if (rightTouch) t.push({ ...f.right.tip, right: true, hit: hitOf(1) });
    const leftTouch = Boolean(f.left && (hands3d || (f.left.shape !== 'fist' && !hands.paging)));
    if (leftTouch) t.push({ ...f.left.tip, hit: hitOf(0) });
    // (leaning down to it: a hand low and open, the water or a place to play with just ahead, nothing else going on)
    const leanBusy = !hands3d || tkBusy() || (shoulders.streak ?? 0) > 0 || lev.handsBusy || hands.palmOn || hands.paging || hands.stage !== 'idle';
    // (MAGICIAN: a hand lifted a little, to strike or to take again, does not straighten them up at once: the lean is kept
    //  a moment after the hand goes up, unless something else wants the hands)
    { const w = leanWanted(f, aheadOf(), leanBusy); leanKeep = w > 0 ? 0.8 : leanBusy ? 0 : Math.max(0, leanKeep - dt); leanWant = w > 0 ? w : leanKeep > 0 && (f.left || f.right) ? leanWant : 0; }
    walker.lean = (walker.lean ?? 0) + (leanWant - (walker.lean ?? 0)) * Math.min(1, dt * REACH.rate);
    walker.leanDrop = REACH.drop; walker.leanTilt = REACH.tilt; walker.leanAhead = REACH.forward;
    if (!f.right && !f.left && mouseHeld) t.push({ x: 0.5, y: 0.5, mouse: true });
    play.update(dt, t);
    nature?.update(dt, t, hands3d ? { pts: handPts, on: handOn, shape: [f.left?.shape, f.right?.shape] } : null);
    touch?.update(dt, t.filter((s) => !s.mouse));
    // (the water: each hand's index tip and shape; the left one even as a fist, to squeeze what it holds)
    // (floating or crouching by the palms, the hands are not in the water; the left hand turning a page is not either)
    // (a hand in the water is seen through it)
    hand3d?.wet(Boolean(t.some((s) => s.hit?.water)));
    if (hand3d && wave) { const wt = wave.wet; hand3d.soak(Math.max(wt[0], wt[1])); }
    if (grow) {
      const r = f.right, open = spells.key === 'growth', g = grow;
      g.cool = Math.max(0, g.cool - dt);
      const up = r?.pts ? palmUp(r.pts, 'right') ?? 0 : 0, shape = r?.shape;
      const hold = (cond) => { g.t = cond ? g.t + dt : 0; return g.t; };
      g.lost = r ? 0 : g.lost + dt;
      const end = () => { if (g.stage === 'grow') spells.release(); if (g.stage === 'bind') g.vines.release(); g.stage = 'idle'; g.t = 0; g.cool = 0.4; };
      if (!open && g.stage !== 'idle') end();
      if (g.stage === 'idle') { if (open && !g.cool && !tkBusy() && hold(shape === 'point') >= GROWH.aim) { g.stage = 'aim'; g.t = 0; } }
      else if (g.lost > GROWH.lost) end();
      else {
        // (aimed by the hand: the view turns slowly toward where it is held, as with the other spells)
        const at = g.stage === 'aim' ? r?.tip : g.stage === 'grow' ? r?.palm : null;   // (bound, the view stays on the vines)
        if (at) { const dz = (v) => Math.sign(v) * Math.max(0, Math.abs(v) - 0.06); inp.look.x += dz(at.x - 0.5) * 2.2 * dt; inp.look.y += dz(at.y - 0.45) * 1.6 * dt; }
        camera.getWorldDirection(growDir); const hit = world.aim(camera.position, growDir, 34);
        if (g.stage === 'aim') {
          if (!hit.none && Math.random() < dt * 14) fx.spawn({ kind: 3, x: hit.point.x + (Math.random() - 0.5) * 0.8, y: hit.point.y + 0.1, z: hit.point.z + (Math.random() - 0.5) * 0.8, vy: 0.6, life: 0.6, size: [0.1, 0.03], colour: [0.55, 1, 0.35] });
          if (up > GROWH.up) { if (hold(true) >= GROWH.turn) { g.stage = 'grow'; g.t = 0; spells.press(); } }
          else if (shape === 'fist') { if (hold(true) >= GROWH.fist && !hit.none) { g.stage = 'bind'; g.t = 0; g.vines.bind(hit.point); } }
          else hold(false);
        } else if (g.stage === 'grow') {
          if (shape === 'fist') { if (hold(true) >= GROWH.fist && !hit.none) { spells.release(); g.stage = 'bind'; g.t = 0; g.vines.bind(hit.point); } }
          else if (up < 0.15 && shape === 'open') { if (hold(true) >= GROWH.open) end(); }
          else hold(false);
        } else if (g.stage === 'bind') {
          if (shape === 'open') { if (hold(true) >= GROWH.open) end(); } else hold(false);
        }
      }
    }
    grow?.vines.update(dt);
    if (tk) {
      const open = spells.key === 'water';
      const ev = tk.step(dt, f, { open });
      // (gathered: at the hand, stronger by water; from the air away from it)
      if (ev.includes('lift')) { const at = handOn[1] ? palmOf(handShown[1], tkPalm) : tkPalm.copy(walker.feet).setY(walker.feet.y + 1.3); const d = nearWater(at); tkw.lift(at, d == null ? null : tkSrc, strengthAt(d)); }
      tkEv = ev;   // (the water itself is put on the hand after the hand is, below)
      for (const e of ev) { tkHint.did(e); if (e === 'lift') play.boost?.(0); }
      tkHint.show(open, tk.state === 'held', tk.form === 'sphere');
    }
    const levOn = lev.handsBusy;
    // (MAGICIAN: and the fingertips in the world, each touching the water for itself)
    const tipsOf = (k) => (hands3d && handOn[k] ? tipLists[k].map((i, n) => tipPts[k][n].copy(handPts[k][i])) : null);
    wave?.update(dt, [rightTouch && (hands3d || !levOn) ? { ...f.right.tip, shape: f.right.shape, hit: hitOf(1), tips: tipsOf(1) } : null, leftTouch && (hands3d || !levOn) ? { ...f.left.tip, shape: f.left.shape, hit: hitOf(0), tips: tipsOf(0) } : null]);
  }
  if (spells && found) book.show(spells.key ? SPELLS[spells.selected] : null, play ? spells.known.filter((i) => !SPELLS[i].sandbox).length : found.count, play ? 5 : found.total);
  third = false;   // (web-magic: always through one's own eyes)
  duel?.shape(inp);
  if (inp.cast !== null && spells) { if (inp.cast !== padCast) { padCast = inp.cast; if (padCast) spells.press(); else spells.release(); } if (inp.spell) spells.select(spells.selected + inp.spell); }
  if (inp.any) sound?.wake();
  if (inp.reset && !deaf) resetMeadow();
  if (resetTip && !resetTip.hidden) resetTip.style.setProperty('--g', inp.resetHold ?? 0);
  // (while the Cleave is drawn the look moves its brush, and the view holds still)
  // (and while its brush is out he stands where he is; the right button, or a pad's left trigger, puts it away)
  if (cleave?.locked && inp.strafe) cleave.cancel();
  if (cleave?.steer(inp.look.x, inp.look.y)) { inp.look.x = 0; inp.look.y = 0; inp.move.x = 0; inp.move.y = 0; inp.jump = inp.jumpHeld = false; inp.sprint = false; inp.dash = false; inp.spell = 0; }
  if (cutTip) cutTip.hidden = cleave?.phase !== 'aim';
  // (while the giant stands they stand where they are, and turn: he turns with them)
  if (giant?.locked) { inp.move.x = 0; inp.move.y = 0; inp.jump = inp.jumpHeld = false; inp.sprint = false; inp.dash = false; inp.spell = 0; }
  // (the Cleave's stopped and slowed time is his as well: he walks, jumps and falls as slowly as the world goes, and
  // only his look is his own. Otherwise he ran about at full speed among things hanging in the air.)
  if ((walker.lift ?? 0) > 0.1) inp.jump = false;   // (floating: no jump off the air)
  // (MAGICIAN: floating up under a roof or a beam, the head stops under it: the eye never goes into it)
  if ((inp.float ?? 0) > 0) {
    const f = walker.feet, g = world.ground(f.x, f.z), above = Math.max(g + 1.2, f.y + 0.3);
    let c = ruin?.ceiling ? ruin.ceiling(f.x, f.z, above) : Infinity;
    // (and a tree's crown: its underside, where the head would go into its leaves)
    for (const [x, y, z, r] of world.crowns ?? []) { const d = Math.hypot(f.x - x, f.z - z); if (d < r + 0.3) { const under = y - Math.sqrt(Math.max(0, (r + 0.3) ** 2 - d * d)) * 0.8; if (under > above && under < c) c = under; } }
    if (c < Infinity) inp.float = Math.max(0, Math.min(inp.float, c - g - 1.95));
  }
  // (MAGICIAN: Wind, the spell: its page open, levitation goes up to 12 m; let go up there, they glide down)
  { const windOpen = spells?.key === 'wind';
    if (lev.mode === 'none') { levT.max = windOpen ? WIND_LIFT.max : LEVITATE.max; levT.gain = windOpen ? WIND_LIFT.gain : LEVITATE.gain; }
    inp.glide = windOpen && lev.mode !== 'float' && (walker.lift ?? 0) > 1.5 ? WIND_LIFT.glide : (inp.glide && (walker.lift ?? 0) > 0.3 ? inp.glide : 0);
    if (inp.glide && Math.random() < dt * 14) windStreak(1.2); }
  // (MAGICIAN: Wind, found: stepped off the ledge, the wind catches the fall and carries it into a glide; set down at
  //  the foot, Wind is known. It catches a fall from there every time)
  { const f = walker.feet, dl = Math.hypot(f.x - LEDGE[0], f.z - LEDGE[1]);
    if (!walker.grounded && dl < 16 && (walker.vel?.y ?? 0) < -2 && f.y - world.ground(f.x, f.z) > 2) windCatch = true;
    if (windCatch) {
      inp.catch = 1.7; inp.carry = 3.4;
      for (let q = Math.floor(dt * 45 + Math.random()); q > 0; q--) windStreak(1.6);
      if (walker.grounded) { windCatch = false; inp.catch = 0; nature?.fell?.(); sound?.cue('catch'); }
    } else inp.catch = 0;
    // (the lip glints, when one is near and Wind not yet known, so it is found)
    if (nature?.places?.some((p) => p.key === 'wind' && p.phase === 'play') && Math.hypot(camera.position.x - LEDGE[0], camera.position.z - LEDGE[1]) < 45 && Math.random() < dt * 3) fx.spawn({ kind: 3, x: LEDGE[0] + (Math.random() - 0.5) * 3, y: world.ground(LEDGE[0] + 1, LEDGE[1]) + 0.4 + Math.random(), z: LEDGE[1] + (Math.random() - 0.5) * 3, vy: 0.3, life: 0.6, size: [0.09, 0.03], colour: [0.88, 1, 0.94] }); }
  walker.update(dt * (cleave?.pace ?? 1), inp);
  fx.budget = window.__lowPower ? 0.5 : 1;
  // (the page's sheet smoothed with 4 samples; ?msaa=N to try others: none on battery measured no better)
  post.samples?.(q.has('msaa') ? Number(q.get('msaa')) : 4);
  // (the Cleave's growth: spells found beyond the first count; and the moment it grows, light rising off the right hand)
  if (spells) evolve.found(Math.max(0, spells.known.length - 1));
  if (growGlow > 0) {
    growGlow -= dt;
    const h = hands?.frame?.right, e = camera.matrixWorld.elements, p = camera.position, sx = h ? (h.palm.x * 2 - 1) * 0.5 * camera.aspect : 0.3, sy = h ? -(h.palm.y * 2 - 1) * 0.5 : -0.2;
    for (let i = 0; i < 3; i++) fx.spawn({ kind: 3, x: p.x - e[8] * 0.8 + e[0] * sx + e[4] * sy + fx.rnd(0.05), y: p.y - e[9] * 0.8 + e[1] * sx + e[5] * sy, z: p.z - e[10] * 0.8 + e[2] * sx + e[6] * sy + fx.rnd(0.05), vx: fx.rnd(0.3), vy: 0.4 + Math.random() * 0.6, vz: fx.rnd(0.3), life: 0.8, size: [0.04, 0.02], colour: [1, 0.86, 0.5] });
  }
  if (!capture) { levFx ??= createLevFx({ fx, sound, camera, low: () => Boolean(window.__lowPower) }); levFx.update(dt, walker.feet, walker.lift ?? 0, walker.liftV ?? 0, hands?.frame ?? null, lev.floating || kbFloat > 0); }
  if (spells && !duel) gustOn(dt * (cleave?.pace ?? 1), inp);
  // (the title's eye: behind your own wizard and to his left, a little above his shoulder, swaying slowly. It looks
  // along the way he faces and a little to the left of it, so that he stands large in the right of the view with
  // his rival beyond him, and the menu has the left.)
  if (titled && duel) {
    titleT += dt;
    const a = duel.you.feet, b = duel.foe.feet, far = Math.hypot(b.x - a.x, b.z - a.z) || 1, dx = (b.x - a.x) / far, dz = (b.z - a.z) / far, lx = dz, lz = -dx;
    const back = 4.3 + 0.35 * Math.sin(titleT * 0.05), side = 2.5 + 0.45 * Math.sin(titleT * 0.071 + 1), ex = a.x - dx * back + lx * side, ez = a.z - dz * back + lz * side;
    titleEye.position.set(ex, Math.max(world.ground(ex, ez) + 0.9, a.y + 1.75 + 0.12 * Math.sin(titleT * 0.09)), ez);
    titleEye.target.set(a.x + dx * 10 + lx * 4.2, a.y + 1.45, a.z + dz * 10 + lz * 4.2);
  }
  if (free) { camera.position.copy(free.position); camera.lookAt(free.target); } else walker.look(camera);
  eyeAt.position.copy(walker.feet).setY(walker.feet.y + 1.66);
  // (from behind your own wizard: back along the way you look, a little over his right shoulder, never under the ground)
  if (third && me && !free) {
    // (in a dash the eye is left behind a moment and comes after, so that he is seen to go)
    const keep = duel?.follow ?? (hop.since > 0.7 ? 0 : 6 + 39 * (hop.since / 0.7));
    if (keep > 0) camera.position.copy(anchor.lerp(camera.position, 1 - Math.exp(-dt * keep))); else anchor.copy(camera.position);
    camera.updateMatrixWorld(true);
    camera.position.addScaledVector(behind.setFromMatrixColumn(camera.matrixWorld, 2), 3.3).addScaledVector(behind.setFromMatrixColumn(camera.matrixWorld, 0), 0.62);
    camera.position.y = Math.max(camera.position.y + 0.22, world.ground(camera.position.x, camera.position.z) + 0.35);
  }
  // (the giant: the eye is taken back and up behind him, so that he, they and what he strikes are all in it)
  const wide = !free && giant ? giant.view.k : 0;
  if (wide > 0) { camera.updateMatrixWorld(true); wideQ.setFromRotationMatrix(wideM.lookAt(giant.view.eye, giant.view.target, camera.up)); camera.position.lerp(giant.view.eye, wide); camera.quaternion.slerp(wideQ, wide); }
  // (and shakes the eye)
  if (blast.shake + hole.shake + twister.shake + (duel?.shake ?? 0) + (cleave?.shake ?? 0) + (giant?.shake ?? 0) > 0.002) { const s = blast.shake + hole.shake + twister.shake * 0.5 + (duel?.shake ?? 0) + (cleave?.shake ?? 0) * 0.8 + (giant?.shake ?? 0) * 0.6; shaking += dt; camera.rotateX(Math.sin(shaking * 61) * Math.sin(shaking * 37 + 1) * 0.03 * s); camera.rotateY(Math.sin(shaking * 53 + 2) * Math.sin(shaking * 29) * 0.03 * s); camera.rotateZ(Math.sin(shaking * 47 + 4) * 0.018 * s); }
  // (and the Cleave's blows)
  if (cleave && (cleave.jolt.x || cleave.jolt.y || cleave.jolt.z)) { camera.rotateX(cleave.jolt.x); camera.rotateY(cleave.jolt.y); camera.rotateZ(cleave.jolt.z); }
  camera.updateMatrixWorld(true);
  if (hand3d) {
    const f = hands.frame ?? {};
    [f.left, f.right].forEach((h, k) => {
      handOn[k] = Boolean(h?.pts && h.pts.length >= 21);
      if (!handOn[k]) return;
      const cv = window.__camVideo, ix = cv?.videoWidth && cv.videoHeight ? cv.videoWidth / cv.videoHeight : 4 / 3;
      const sz = Math.hypot((h.pts[9].x - h.pts[0].x) * ix, h.pts[9].y - h.pts[0].y);
      // (its usual size: learnt slowly, so a hand reached out reads as reached out)
      handBase[k] = handBase[k] ? handBase[k] + (sz - handBase[k]) * Math.min(1, dt * 0.15) : sz;
      handInWorld(h, camera, handBase[k], handPts[k], walker.lean ?? 0, REACH, ix);
    });
    for (let k = 0; k < 2; k++) {
      if (!handOn[k]) { shownOn[k] = false; continue; }
      const a = shownOn[k] ? 1 - Math.exp(-dt * 30) : 1;
      for (let i = 0; i < 21; i++) handShown[k][i].lerp(handPts[k][i], a);
      shownOn[k] = true;
    }
    if (!handWarm) hand3d.update([handOn[0] ? handShown[0] : null, handOn[1] ? handShown[1] : null]);
    hand3d.water(world.water, performance.now() / 1000);
  }
  // (MAGICIAN: the water held, on the right hand as it is drawn this frame)
  if (tkw) { const on = hand3d && handOn[1]; tkw.update(dt, tk, tkEv, on ? palmOf(handShown[1], tkPalm) : null, on ? handShown[1] : null, Boolean(hands.frame?.right?.pts && palmUp(hands.frame.right.pts, 'right') < -0.5)); tkEv = []; }
  if (book3d && spells) {
    const ks = spells.known.filter((i) => !SPELLS[i].sandbox), at = ks.indexOf(spells.selected), f = hands?.frame ?? {};
    const peek = (d) => (ks.length > 1 && at >= 0 ? SPELLS[ks[(at + d + ks.length) % ks.length]] : null);
    // (the left hand seen open and at rest: the book lies by it)
    const rests = hand3d && handOn[0] && f.left?.shape === 'open' && !hands.paging && !hands.palmOn && !lev.handsBusy && !(walker.lean > 0.1);
    book3d.update({ dt, camera, walker, spell: spells.key ? SPELLS[spells.selected] : null, next: peek(1), prev: peek(-1), n: ks.length, of: play ? 5 : (found?.total ?? 5), curl: hands?.curl ?? 0, leftHand: rests ? bookHand.copy(handPts[0][0]).add(handPts[0][9]).multiplyScalar(0.5) : null });
    // (MAGICIAN, from the owner: the book is held as a real one: the left hand not seen, a left hand holds it)
    if (hand3d && !handWarm && !handOn[0]) { const hp = book3d.holdPts(holdPts); if (hp) hand3d.update([hp, handOn[1] ? handShown[1] : null]); }
  }
  world.update(dt, walker.feet, camera, walker.speed, walker.lift ?? 0);
  if (!handStaff) staff?.update(dt, walker, camera, world.sunAt?.(camera.position) ?? 1);
  if (me && !duel) {
    me.body.visible = third || wide > 0.03;
    if (me.body.visible) {
      // (a spell that is poured is neither gathered nor thrown: his arms are not raised for it)
      const pours = Boolean(SPELLS[spells?.selected ?? 0]?.pour);
      me.drive({ x: walker.feet.x, y: walker.feet.y, z: walker.feet.z, yaw: walker.yaw, vx: walker.vel.x, vz: walker.vel.z, grounded: walker.grounded, circle: pours ? 0 : spellNow.circle, kick: pours ? 0 : spellNow.kick, pour: Boolean(spells?.cast.pour), colour: spellNow.colour, power: spellNow.power });
      me.update(dt * pace, camera);
    }
  }
  drill?.update(dt * pace, eyeAt);
  if (!duel) other?.update(dt * pace, camera);
  time.before(dt);
  ruin?.update(dt * pace);
  // (what the Cleave cut off the land: hung by the clock on the wall, slid by the world's)
  world.slide?.(dt * pace, dt, fx, ruin?.heave);
  if (spells) spells.update(dt * pace, dt); else { blast.update(dt * pace, dt, camera.position); hole.update(dt * pace, dt, camera.position); twister.update(dt * pace, dt, camera.position); }
  fire.step(dt * pace, camera.position);
  // (what the Cleave's blast throws is not slowed by the Cleave's own slowing of the world: by everything else, it is)
  { const cp = cleave?.pace ?? 1; fx.update(dt * pace - time.went, cp > 0.02 ? (dt * pace) / cp - time.went : dt * pace - time.went); }
  time.after(dt * pace);
  duel?.update(dt * pace);
  sound?.update(dt, { blast, hole, twister, time, ruin, camera, fire, cast: duel ? duel.cast : spells?.cast, theirs: duel?.theirs, world, walker });
  ambience?.update(dt, world, walker, blast.phase === 'idle' && hole.phase === 'idle' && twister.phase === 'idle' ? 1 : 0);
  // (the rim of the spell in hand fills as it is gathered, and stands full while it is poured or held open)
  if (spells) { const c = spells.cast; spellsBar.charge(time.phase !== 'idle' ? time.left : c.holding ? c.charge : blast.charge > 0 ? blast.charge : cleave?.charge > 0 ? cleave.charge : giant?.charge > 0 ? giant.charge : c.pour || hole.phase === 'open' || twister.phase === 'gather' || twister.phase === 'live' ? 1 : 0); }
  // (the day goes dark red for a blast being gathered, and violet for a singularity)
  // (and the grey of a storm for a whirlwind)
  // (and the cold silver of stopped time, gold while it is wound back)
  post.doomWarm = time.dark > Math.max(twister.dark, hole.dark, blast.dark) ? 1 : 0;
  if (time.dark > Math.max(twister.dark, hole.dark, blast.dark)) { post.doom = time.dark; const c = time.tint; post.doomTint(c[0], c[1], c[2], c[3]); }
  else if (twister.dark > hole.dark && twister.dark > blast.dark) { post.doom = twister.dark; post.doomTint(0.2 + 0.3 * twister.fire, 0.25 - 0.08 * twister.fire, 0.34 - 0.24 * twister.fire, 0.3); }
  else if (hole.dark > blast.dark) { post.doom = hole.dark; const g = hole.gone; post.doomTint(0.07 * (1 - g), 0.035 * (1 - g), 0.3 * (1 - 0.9 * g), 0.22 * (1 - g)); } else { post.doom = blast.dark; post.doomTint(0.5, 0.06, 0.05); }
  post.ink = blast.ink !== 0 ? blast.ink : time.ink; post.wave = time.wave; post.rewind = time.streak; post.white = Math.max(blast.white, hole.white, twister.white, time.white, duel?.white ?? 0); post.blaze = blast.blaze * (1 - 0.88 * time.on);
  if (time.shockP > 0) post.shock(camera, time.centre, time.shockR, time.shockP);
  else if (hole.shockP > 0) post.shock(camera, hole.centre, hole.shockR, hole.shockP); else post.shock(camera, blastAt.copy(blast.centre).setY(blast.centre.y + 3), blast.shockR, blast.shockP);
  post.hole(camera, hole.centre, hole.radius, hole.power, hole.blur, hole.reach * 1.05);
  if (cleave) post.cleave(cleave.post);
  // (in stopped time the eye has all the time it wants to get used to a glare: the blaze over the whole view and the closing of the eye for fire ease off)
  post.heat = Math.min(1, fire.glare * 0.85 + (spells?.glare ?? 0) * 0.6) * (1 - 0.6 * time.on);
  post.render(scene, camera, handStaff || free || (third && me) || (giant?.view.k ?? 0) > 0.03 ? null : staff, SUN);
  // (MAGICIAN: the pieces' physics, on the GPU, sent after the picture: see ruin.step)
  ruin?.step?.();
}

// (the measuring tools were written for a figure seen from behind: these are the same handles on one seen from within)
const head = new THREE.Vector3();
const lab = window.lab = {
  giant, THREE, camera, input, post, renderer, scene, timings, world, walker, clock, air, fx, fire, flames, spells, ruin, blast, hole, twister, time, wizard: other, me, drill, duel, net, set third(v) { third = Boolean(v); }, get third() { return third; }, way: world.way, heightAt: world.ground, ground: world.ground, counts: world.counts,
  player: walker,
  follow: { get yaw() { return walker.yaw; }, set yaw(v) { walker.yaw = v; }, get pitch() { return walker.pitch; }, set pitch(v) { walker.pitch = v; }, want: 0, distance: 0, pivot: new THREE.Vector3() },
  doll: { man: { bones: { Head: { getWorldPosition: (v) => v.copy(walker.feet).setY(walker.feet.y + 1.66) } } } },
  step(dt = 1 / 60, n = 1) { for (let i = 0; i < n; i++) tick(dt); },
  sound,
  /** One frame, and the sound of it worked out before the next (films with sound). */
  async stepSound(dt = 1 / 60) { tick(dt); await sound.advance(dt); },
  setInput(fn) { input.override = fn; },
  /** Puts them at (x, z), facing (fx, fz). */
  teleport(x, z, fx, fz) { walker.place(x, z, Math.atan2(fx - x, fz - z)); tick(1 / 60); },
  /** MAGICIAN: the player, for checks */
  get walker() { return walker; },
  /** A fixed view for stills: eye and what it looks at. Call with nothing to see through their eyes again. */
  view(eye, target) { free = eye ? { position: new THREE.Vector3(...eye), target: new THREE.Vector3(...target) } : null; },
};
void head;

say('Letting the light in');
await turn();
if (!capture) await post.compile(scene, camera, staff);
lap('shaders');
// The first frames are drawn before Patch is told the demo is ready, and each is waited for: the card builds a
// good deal the first time it draws a thing, after JavaScript has gone on, and that must not land after ready.
function gpuDone() {
  const gl = renderer.getContext(), sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  return new Promise((resolve) => {
    const poll = () => {
      if (gl.clientWaitSync(sync, 0, 0) === gl.TIMEOUT_EXPIRED) return void setTimeout(poll, 4);
      gl.deleteSync(sync);
      resolve();
    };
    poll();
  });
}
// Everything magic draws is drawn in these frames too, small, a few metres ahead and gone again at once: a card
// builds a thing the first time it is really drawn, and that must not be the first time a spell is cast.
const ahead = new THREE.Vector3();
function warmMagic() {
  camera.getWorldDirection(ahead).multiplyScalar(7).add(camera.position);
  for (let kind = 0; kind <= 7; kind++) fx.spawn({ kind, x: ahead.x + (kind - 3) * 0.2, y: ahead.y, z: ahead.z, vx: 0.1, life: 0.04, size: 0.05, alpha: 0.03 });
  flames.extra = [ahead.x, world.ground(ahead.x, ahead.z), ahead.z];
  beam.warm(ahead.clone().setY(ahead.y - 0.6), ahead);
  blast.warm(ahead.clone().setY(world.ground(ahead.x, ahead.z)));
  hole.warm(ahead.clone());
  twister.warm(ahead.clone().setY(world.ground(ahead.x, ahead.z)));
  time.warm();
  world.warm?.(true);
}
timings.warm = [];
book3d?.warm?.(renderer, camera, scene, SPELLS); wave?.warm?.(); tkw?.warm?.(true); grow?.vines.warm(true); hand3d?.warm?.(camera); handWarm = Boolean(hand3d);
for (let i = 0; i < (capture ? 3 : 6); i++) {
  const t = performance.now();
  if (i > 0) warmMagic();
  tick(1 / 60);
  if (!capture) { await gpuDone(); say('Letting the light in'); await turn(); }
  timings.warm.push(Math.round(performance.now() - t));
}
world.warm?.(false);
book3d?.cool?.(); tkw?.warm?.(false); grow?.vines.warm(false); hand3d?.hide?.(); handWarm = false;
lap('first frames');
// (MAGICIAN: the parts of a frame timed for the play log (Shift+F); and the main thread's whole frame)
if (camPlay) {
  timed(post, 'render', 'render'); timed(world, 'update', 'world'); timed(walker, 'update', 'walker'); timed(spells, 'update', 'spells');
  timed(ruin, 'update', 'ruin'); timed(fx, 'update', 'fx'); timed(hands, 'apply', 'hands'); timed(shoulders, 'step', 'walk'); timed(lev, 'step', 'float');
  timed(wave, 'update', 'pond'); timed(tkw, 'update', 'water'); timed(hand3d, 'update', 'hand3d'); timed(book3d, 'update', 'book');
  timed(play, 'update', 'play'); timed(nature, 'update', 'nature'); timed(air, 'update', 'air'); timed(blast, 'update', 'blast'); timed(twister, 'update', 'twister');
}

let last = performance.now();
function run() {
  last = performance.now();
  // (every frame also looks at the window's size itself, in case a resize was ever missed)
  const going = shown && (begun || titled) && !paused && !capture;
  // (stopped with a menu over it, sound goes on: the menu has sounds of its own, and the world is turned down under it)
  if (sound && !capture) { if (going || (menuUp && shown)) sound.wake(); else sound.sleep(); }
  // (with a frame cap, every other frame is passed over, so each is drawn an even 33 ms after the last)
  renderer.setAnimationLoop(going ? () => { const now = performance.now(); if (governor.cap && now - last < 1000 / governor.cap - 4) return; if (innerWidth !== fitW || innerHeight !== fitH) fitView(); const w0 = performance.now(); tick((now - last) / 1000); window.__workMs = performance.now() - w0; last = now; } : null);
}
fitView();
loaded = true;
run();
const hint = document.getElementById('hint');
if (hint && window.__camHint) { hint.innerHTML = window.__camHint; hint.style.display = ''; }
if (capture) hint?.remove();
if (sound && capture) await sound.ready;
if (!capture) {
  // Stopped: when the window is left, when the mouse is let go (Esc is Patch's, and lets it go), on P, or on a pad's
  // Start. Never while Patch tests it: its window cannot hold the mouse.
  const pauseEl = document.getElementById('pause'), resume = document.getElementById('resume'), begin = document.getElementById('begin');
  const dom = renderer.domElement;
  let byPad = false, locked = false, device = 'keys';
  // what they are told follows what they last used: a pad left plugged in changes nothing for someone on the keys
  // (and a pad is shown as the kind it is: a PlayStation pad's shapes, or another's letters; `SET.pad` can say which)
  let padKind = 'xbox';
  const kind = () => (SET.pad === 'ps' || SET.pad === 'xbox' ? SET.pad : padKind);
  const G = (b) => glyph(kind(), b), dot = ' &middot; ';
  const keysTold = hint.innerHTML;
  const padTold = () => (duel
    ? `${G('ls')} moves${dot}${G('rs')} aims${dot}${G('south')} jumps, again in the air${dot}${G('r2')} dashes, upward with ${G('south')}<br>${G('r1')} tapped is lightning, held is fire${dot}${G('l2')} wards${dot}${G('west')} raises a wall${dot}${G('north')} sets an explosion${dot}hold ${G('l1')} for frost<br>${G('r3')} changes the view${dot}${G('start')} pauses`
    : `${G('ls')} moves${dot}${G('rs')} looks${dot}${G('r2')} casts, hold for more${dot}${G('l1')} ${G('r1')} change spell<br>${G('south')} jumps${dot}${G('east')} dashes${dot}press ${G('l3')} to sprint${dot}${G('r3')} changes the view${dot}${G('start')} pauses`);
  let shownAs = '';
  const showDevice = () => {
    const as = device === 'pad' ? kind() : 'keys';
    if (as === shownAs) return;
    shownAs = as;
    hint.innerHTML = as === 'keys' ? keysTold : padTold();
    if (resetTip) { resetTip.querySelector('.k').innerHTML = as === 'keys' ? '<span class="pb pill">R</span>' : G('north'); resetTip.querySelector('.w').textContent = as === 'keys' ? 'Reset' : 'Hold to reset'; }
    resume.textContent = as === 'keys' ? 'Click to carry on' : 'Press Start to carry on';
    if (cutTip) cutTip.innerHTML = as === 'keys' ? 'Drag to cut' : `Hold ${G('r2')}, sweep ${G('rs')}`;
    if (duel) duel.device = as;
    menu?.foot(as === 'keys' ? `Arrows move${dot}Enter chooses${dot}Esc goes back` : `${G('dpad')} moves${dot}${G('south')} chooses${dot}${G('east')} goes back`);
    if (menu?.shown) menu.draw();
    told();
  };
  const useDevice = (d) => { if (d !== device) device = d; showDevice(); };
  // (never while another player is being fought: their page goes on, and so must this)
  // (stopped, the menu is over it: to carry on, to see the controls, to change a setting, or to leave)
  const setPaused = (v) => {
    if (!begun || testing || v === paused || (v && net?.playing)) return;
    paused = v;
    if (menu) { menuUp = v; sound?.dull(v); if (v) page('pause'); else shut(); } else pauseEl.hidden = !v;
    if (v) { spells?.release(); padCast = false; }
    run();
  };
  // The title: the meadow alive behind the menu, the two wizards standing in the ring, the eye going slowly by.
  // (Where the game is a duel; the sandbox keeps its plain cover for now.)
  const titleOn = Boolean(duel) && !testing, online = Boolean(net?.available);
  const toTitle = (page = 'main') => {
    titled = true; free = titleEye; titleT = 0;
    document.body.classList.add('titled'); document.body.classList.remove('menued'); document.body.classList.toggle('blurred', page !== 'main');
    duel.held = true; duel.again(rulesKey);
    menuUp = true; deaf = true; duel.deaf = true; if (music) music.on = true; menu.show(page); run();
  };
  const fromTitle = () => {
    if (!titled) return;
    titled = false; free = null;
    document.body.classList.remove('titled', 'blurred');
    duel.held = false; menuUp = false; deaf = false; duel.deaf = false; if (music) music.on = false; menu?.hide();
  };
  leaveTitle = fromTitle;
  const start = (pad) => {
    if (begun) return;
    if (titled) { fromTitle(); duel.again(rulesKey); duel.forget(); }
    input.hush = true;
    begun = true; byPad = pad;
    if (window.__tune && !testing) setTimeout(() => window.__tune.calibrate(), 900);
    title.classList.add('gone'); setTimeout(() => { if (begun) title.hidden = true; }, 1400);
    if (!pad && !testing) dom.requestPointerLock?.()?.catch?.(() => {});
    setTimeout(() => hint.classList.add('faded'), 12000);
    run();
  };
  // The ways in, and the rest of what the title's menu holds. A duel with a friend (a room of your own, and a link to
  // send them) and a quick match with whoever else is looking are there where another player can be fought (the game
  // is on Patch); practice against the rival the game makes, and the sandbox, are there anywhere.
  const lobby = document.getElementById('lobby'), grab = document.getElementById('grab');
  const WHY = { left: 'Your rival left', lost: 'The connection was lost', room_full: 'That duel is full', room_not_found: 'That duel is over', room_needs_update: 'Reload the page to play' };
  let copied = null;
  // (in a game with the mouse let go and no menu up, they are told how to take it up again)
  const told = () => { if (grab) grab.hidden = !(begun && !paused && !locked && !menu?.shown && !testing && device !== 'pad'); };
  // (what is kept from one visit to the next)
  const SET = { sound: true, music: true, piece: 'achaidh', menu: 'paper', behind: true, look: 2, pad: 'auto' };
  const MENUS = [['paper', 'paper'], ['clicks', 'soft clicks'], ['balafon', 'a balafon'], ['off', 'none']];
  try { Object.assign(SET, JSON.parse(localStorage.getItem('small-magic.settings') ?? '{}')); } catch { /* nothing kept */ }
  const LOOK = [0.6, 0.8, 1, 1.3, 1.7], LOOKS = ['slow', 'gentle', 'as made', 'quick', 'fast'], look0 = input.sensitivity;
  const settle = () => {
    if (sound) sound.quiet = !SET.sound;
    if (music) { music.quiet = !SET.sound; music.off = !SET.music; music.piece = SET.piece; }
    third = Boolean(SET.behind) && Boolean(me) && !q.has('first');
    input.sensitivity = look0 * (LOOK[SET.look] ?? 1); input.padLook = LOOK[SET.look] ?? 1;
    try { localStorage.setItem('small-magic.settings', JSON.stringify(SET)); } catch { /* nowhere to keep it */ }
  };
  // (what only ?dev can change is as made for everyone else, whatever was kept from a visit with ?dev)
  if (!dev) { SET.menu = 'paper'; SET.look = 2; }
  // The title's music (music.js): on while the title is up, and waiting for the first key or click as all sound must.
  const music = !testing && !q.has('nosound') && !q.has('nomusic') ? createMusic() : null;
  if (music) { for (const what of ['pointerdown', 'keydown']) addEventListener(what, () => music.wake()); onQuiet = (v) => { SET.sound = !v; music.quiet = v; }; }
  lab.music = music;
  if (!testing) settle();
  const BACK = { do: 'back', text: 'Back' };
  const key = (k, what) => `<i>${k}</i><span>${what}</span>`;
  const pages = {
    main: () => ({
      text: net?.state.why ? `<p><b>${WHY[net.state.why] ?? 'Could not connect'}</b></p>` : '',
      lines: [
        { do: 'sandbox', text: 'Sandbox' },
        { do: 'friend', text: 'Play a friend', off: !online },
        { do: 'quick', text: 'Quick match', off: !online },
        { do: 'practise', text: 'Practise' },
        dev && { do: 'rules', text: 'Rules', value: duel.sets[rulesKey].name },
        { do: 'controls', text: 'Controls' },
        { do: 'settings', text: 'Settings' },
        { do: 'credits', text: 'Credits' },
      ],
      after: online ? '' : '<p class="small">Duels against other players are played on Patch</p>',
    }),
    friend: () => ({ title: 'Play a friend', text: `<p>Send your friend the link</p>${copied && !copied.copied ? `<p class="link">${copied.link}</p>` : ''}`, lines: [{ do: 'copy', text: copied?.copied ? 'Link copied' : 'Copy link' }, BACK] }),
    // (nobody may be looking just then: the wait can be spent against the game's own rival, and the match begins
    // over it when someone comes)
    quick: () => ({ title: 'Quick match', text: '<p>Looking for a rival</p>', lines: [{ do: 'warmup', text: 'Practise while you wait' }, BACK] }),
    joining: () => ({ title: 'Play a friend', text: '<p>Joining</p>', lines: [] }),
    rules: () => ({ title: 'Rules', text: '<p class="small">Which rules a duel is fought by, while they are being tried</p>', lines: [...Object.entries(duel.sets).map(([k, v]) => ({ do: 'pick', rules: k, text: v.name, on: k === rulesKey })), BACK] }),
    controls: () => ({
      title: 'Controls',
      text: `<div class="keys">${(device === 'pad' ? (duel
        ? [[G('ls'), 'Move'], [G('rs'), 'Aim'], [G('south'), 'Jump, and again in the air'], [G('r2'), `Dash; upward with ${G('south')} held`], [`${G('r1')} tapped`, 'Lightning'], [`${G('r1')} held`, 'Fire, larger the longer'], [G('l2'), 'Ward'], [G('west'), 'Wall of stone'], [G('north'), 'Explosion'], [`${G('l1')} held`, 'Frost'], [G('r3'), 'Change the view'], [G('start'), 'Pause']]
        : [[G('ls'), 'Move'], [G('rs'), 'Look'], [G('l3'), 'Sprint'], [G('south'), 'Jump'], [G('east'), `Dash; upward with ${G('south')} held`], [G('r2'), 'Cast; hold for more'], ...(COLOSSUS ? [[`${G('r2')}, with the tenth spell`, 'The Colossus: hold, then let go']] : []), [`${G('l1')} ${G('r1')}`, 'Change spell'], [`${G('r2')}, then ${G('r2')} held and ${G('rs')}`, 'Cleave: time stops; draw the line, let go to cut'], [G('l2'), 'Cleave: never mind'], [`${G('north')}, held`, 'Reset the meadow'], [G('r3'), 'Change the view'], [G('start'), 'Pause']])
        : duel ? [['W A S D', 'Move'], ['Space', 'Jump, and again in the air'], ['Shift', 'Dash; upward with Space'], ['Left button, tapped', 'Lightning'], ['Left button, held', 'Fire, larger the longer'], ['Right button', 'Ward'], ['F', 'Wall of stone'], ['Q or the wheel', 'Explosion'], ['E, held', 'Frost'], ['V', 'Change the view'], ['P or Esc', 'Pause'], ['M', 'Sound on or off']]
        : [['W A S D', 'Move'], ['Shift', 'Dash; upward with Space. Held on, sprint'], ['Space', 'Jump'], ['Left button', 'Cast; hold for more'], [COLOSSUS ? '1 to 0, or the wheel' : '1 to 9, or the wheel', 'Change spell'], ...(COLOSSUS ? [['0: hold, then let go', 'The Colossus: a giant strikes where the circle is']] : []), ['9: click, then drag', 'Cleave: time stops; draw the line, let go to cut'], ['Right button', 'Cleave: never mind'], ['R', 'Reset the meadow'], ['V', 'Change the view'], ['P or Esc', 'Pause'], ['M', 'Sound on or off'], ['H', 'Hide the line of controls']]).map(([a, b]) => key(a, b)).join('')}</div>`,
      lines: [BACK],
    }),
    settings: () => ({
      title: 'Settings',
      lines: [
        { do: 'sound', text: 'Sound', value: SET.sound ? 'on' : 'off' },
        dev && { do: 'menus', text: 'Menu sounds', value: MENUS.find(([k]) => k === SET.menu)?.[1] ?? 'paper', off: !SET.sound },
        music && { do: 'music', text: 'Music', value: SET.music ? 'on' : 'off' },
        music && !begun && { do: 'piece', text: 'Piece', value: music.pieces.find((p) => p.id === SET.piece)?.name ?? '', off: !SET.music || !SET.sound },
        { do: 'view', text: 'View', value: SET.behind ? 'from behind him' : 'through his eyes' },
        dev && { do: 'look', text: 'Looking about', value: LOOKS[SET.look] ?? 'as made' },
        { do: 'padkind', text: 'Controller shown as', value: KINDS.find(([k]) => k === SET.pad)?.[1] ?? KINDS[0][1] },
        BACK,
      ],
    }),
    // (in a game: stopped, or, against another player, only the mouse let go, for their page goes on)
    pause: () => ({
      title: net?.playing ? '' : 'Paused', esc: 'resume',
      lines: [{ do: 'resume', text: 'Resume' }, { do: 'controls', text: 'Controls' }, { do: 'settings', text: 'Settings' }, { do: 'leave', text: net?.playing ? 'Leave the duel' : 'Leave to the title' }],
    }),
    credits: () => ({
      title: 'Credits',
      text: '<p><b>MAGICIAN</b> is built on <b>Small Magic</b> v2.2.1 (MIT), made by blendi, with Patch. Hand, body and head tracking: Google MediaPipe (Apache-2.0).</p><p>Music: "Achaidh Cheide", "Enchanted Valley" and "Evening Fall (Harp)" by Kevin MacLeod (incompetech.com), licensed Creative Commons: By Attribution 4.0, creativecommons.org/licenses/by/4.0</p><p>The meadow, the staff, the spells and their circles are made in code. The medallions and the frame of a life are painted with image models.</p><p>The wizard and his moves are from Mixamo. The recordings are from the Sonniss GDC Game Audio Bundles.</p><p>Built on three.js, and on three-avbd by Steven Bobyn for what breaks.</p>',
      lines: [BACK],
    }),
  };
  // Looking for a rival while practising: said on the page, and what it says when one comes.
  let warming = false, seekT = 0;
  const seek = document.getElementById('seek');
  const seekSay = (text, ms = 0) => { if (!seek) return; clearTimeout(seekT); seek.hidden = !text; seek.textContent = text ?? ''; seek.classList.toggle('here', ms > 0); if (ms) seekT = setTimeout(() => { seek.hidden = true; }, ms); };
  const page = (to) => { document.body.classList.toggle('blurred', to !== 'main' && !net?.playing); document.body.classList.toggle('menued', begun); if (begun) { deaf = true; if (duel) duel.deaf = true; spells?.release(); } menu.show(to); told(); };
  // (the menu taken off a game that goes on: the keys are the wizard's again, and nothing typed meanwhile is cast)
  const shut = () => { menu.hide(); document.body.classList.remove('blurred', 'menued'); deaf = false; input.hush = true; if (duel) { duel.deaf = false; duel.forget(); } told(); };
  // Out of a game, back to the title. (The sandbox is a different loading of the page: it is left by loading the other.)
  const leave = () => {
    if (!duel) { const u = new URL(location.href); u.searchParams.delete('sandbox'); location.href = u.toString(); return; }
    if (net?.playing || warming) net.leave();
    warming = false; seekSay(null);
    begun = false; paused = false; menuUp = false; sound?.dull(false); document.exitPointerLock?.();
    if (net) net.state.why = null;
    toTitle('main');
  };
  const menu = !testing ? createMenu({
    root: lobby, name: '<span class="logo">MAGICIAN</span>', under: duel ? 'a duel of wizards' : 'a meadow, and eight spells', pages,
    hear: (what, l) => { if (l?.do !== 'menus') sound?.cue('menu', { set: SET.menu, what: what === 'choose' && ['practise', 'friend', 'quick', 'sandbox'].includes(l?.do) ? 'start' : what }); },
    act: (l) => {
      const act = l.do;
      if (act === 'resume') { dom.requestPointerLock?.()?.catch?.(() => {}); if (net?.playing) shut(); else setPaused(false); return; }
      if (act === 'leave') return leave();
      if (act === 'practise') start(device === 'pad');
      else if (act === 'friend') { copied = null; net.friend(); }
      else if (act === 'quick') net.quick();
      else if (act === 'warmup') { warming = true; seekSay('Looking for a rival'); start(device === 'pad'); }
      else if (act === 'copy') net.invite().then((r) => { copied = r; menu.draw(); });
      else if (act === 'sandbox') { const u = new URL(location.href); u.searchParams.set('sandbox', ''); location.href = u.toString().replace('sandbox=', 'sandbox'); }
      else if (act === 'pick') pickRules(l.rules);
      else if (act === 'sound') { SET.sound = !SET.sound; settle(); menu.draw(); }
      else if (act === 'music') { SET.music = !SET.music; settle(); menu.draw(); }
      else if (act === 'menus') { const i = MENUS.findIndex(([k]) => k === SET.menu); SET.menu = MENUS[(i + 1) % MENUS.length][0]; settle(); menu.draw(); setTimeout(() => sound?.cue('menu', { what: 'choose', set: SET.menu }), 260); }
      else if (act === 'piece') { const all = music.pieces, i = all.findIndex((p) => p.id === SET.piece); SET.piece = all[(i + 1) % all.length].id; settle(); menu.draw(); }
      else if (act === 'view') { SET.behind = !SET.behind; settle(); menu.draw(); }
      else if (act === 'look') { SET.look = (SET.look + 1) % LOOK.length; settle(); menu.draw(); }
      else if (act === 'padkind') { const i = KINDS.findIndex(([k]) => k === SET.pad); SET.pad = KINDS[(i + 1) % KINDS.length][0]; settle(); showDevice(); menu.draw(); }
      else if (act === 'back') { if (!begun && (net?.state.phase === 'waiting' || net?.state.phase === 'joining')) net.leave(); else page(begun ? 'pause' : 'main'); }
      else if (pages[act]) page(act);
    },
  }) : null;
  showDevice();
  // (what the menu shows follows what is going on with the other player)
  const draw = () => {
    if (!menu || !titled) return;
    const s = net.state, on = menu.page;
    const want = s.phase === 'joining' ? 'joining' : s.phase === 'waiting' ? (s.mode === 'quick' ? 'quick' : 'friend') : ['friend', 'quick', 'joining'].includes(on) ? 'main' : on;
    if (want !== on) page(want); else menu.draw();
  };
  // Which rules: kept from one visit to the next; in a duel, the keys 5 6 7 8 9 0 change them (the room's maker's do, for both).
  const KEYS = { Digit5: 'duel', Digit6: 'blast', Digit7: 'now', Digit8: 'ring', Digit9: 'fade', Digit0: 'spark' };
  let rulesKey = q.get('rules') ?? 'duel';
  try { if (dev && !q.has('rules')) rulesKey = localStorage.getItem('duel-rules-3') ?? 'duel'; } catch { /* nowhere to keep it */ }
  if (!duel?.sets[rulesKey]) rulesKey = 'duel';
  const pickRules = (key) => {
    rulesKey = key;
    try { localStorage.setItem('duel-rules-3', key); } catch { /* nowhere to keep it */ }
    if (net.playing) net.setRules(key); else { net.setRules(key); duel.again(key); }
    draw();
  };
  if (duel) { net.setRules(rulesKey); duel.use(rulesKey); }
  onNet = (s) => {
    if (warming && s.phase === 'playing') {
      // a rival has come while the wait was being spent practising: the match begins over the practice, from its
      // first round, whatever was going on (a menu up, the game stopped)
      warming = false;
      seekSay('Your rival is here', 3200);
      if (paused) setPaused(false);
      if (menu?.shown) shut();
      input.hush = true; duel.forget();
    } else if (warming && s.phase !== 'waiting' && s.phase !== 'joining') {
      // (the looking came to nothing: the practice goes on as plain practice)
      warming = false; seekSay(null);
    } else if (s.phase === 'playing' && !begun) {
      // the other player is here: the title goes, and the page runs whatever the mouse is doing
      fromTitle(); input.hush = true;
      begun = true; paused = false; pauseEl.hidden = true;
      title.classList.add('gone'); setTimeout(() => { if (begun) title.hidden = true; }, 1400);
      dom.requestPointerLock?.()?.catch?.(() => {});
      run();
    } else if (begun && s.phase === 'idle' && s.why) {
      // the duel ended under them: back to the title, which says why
      begun = false; document.exitPointerLock?.();
      paused = false; menuUp = false; sound?.dull(false);
      if (titleOn) toTitle('main'); else { title.hidden = false; title.classList.remove('gone'); run(); }
    }
    draw(); told();
  };
  addEventListener('blur', () => setPaused(true));
  document.addEventListener('visibilitychange', () => { shown = !document.hidden; if (music) music.hidden = document.hidden; if (document.hidden) setPaused(true); else run(); });
  document.addEventListener('pointerlockchange', () => {
    const now = document.pointerLockElement === dom;
    if (locked && !now && !byPad) setPaused(true);
    // (against another player nothing stops: the menu is only laid over the fight, and goes when the mouse is taken up)
    if (menu && begun && net?.playing) { if (locked && !now) page('pause'); else if (now && menu.shown) shut(); }
    locked = now; if (now) byPad = false; told();
  });
  addEventListener('keydown', (e) => {
    useDevice('keys');
    if (e.code === 'KeyH') hint.classList.toggle('off');
    if (!begun) { if (titleOn) { if (menu.key(e)) e.preventDefault(); } else if (!['F11', 'F12'].includes(e.code) && !e.ctrlKey && !e.metaKey && !e.altKey) start(false); return; }
    // (a menu over the game takes the keys; P carries on as it stopped)
    if (menu?.shown) { if (e.code === 'KeyP' && !e.repeat) { if (paused) setPaused(false); else if (net?.playing) shut(); } else if (menu.key(e)) e.preventDefault(); return; }
    // (P stops the game; against another player nothing can stop, and it only lets the mouse go and lays the menu over the fight)
    if (e.code === 'KeyP' && !e.repeat) { if (net?.playing) { document.exitPointerLock?.(); if (menu) page('pause'); } else setPaused(!paused); }
    if (e.code === 'KeyV' && me) third = !third;
    if (e.code === 'KeyR' && !e.repeat && spells && begun && !paused) resetMeadow();
    // (which rules: against the game's own rival, anyone's keys; against a player, the room's maker's)
    if (dev && duel && KEYS[e.code] && !e.repeat && (!net.playing || net.state.maker)) pickRules(KEYS[e.code]);
  });
  addEventListener('mousedown', () => { useDevice('keys'); if (!begun) { if (!titleOn) start(false); } else if (paused) { if (!menu) { dom.requestPointerLock?.()?.catch?.(() => {}); setPaused(false); } } else if (!locked && !menu?.shown && !testing) dom.requestPointerLock?.()?.catch?.(() => {}); });
  // A pad, looked at every frame, even while the game is stopped: any of its buttons says it is what is in hand; in a
  // menu its d-pad or left stick moves, its bottom button chooses and its right one goes back; and Start stops the
  // game and starts it again (against another player, lays the menu over the fight and takes it off).
  const was = { start: false, south: false, east: false, way: 0, since: 0, last: performance.now() };
  const padWatch = () => {
    const pad = testing || q.has('nopad') ? null : padNow();
    const now = performance.now(), dt = (now - was.last) / 1000; was.last = now;
    const down = (i) => Boolean(pad?.buttons[i]?.pressed);
    const any = Boolean(pad?.buttons.some((b, i) => i !== 16 && (b.pressed || b.value > 0.4))), tilt = pad ? Math.max(...pad.axes.slice(0, 4).map(Math.abs)) : 0;
    if (pad && (any || tilt > 0.5)) { padKind = kindOf(pad.id); useDevice('pad'); if (begun) byPad = true; }
    if (any && !begun && !titleOn) start(true);
    const startDown = down(9), south = down(0), east = down(1);
    if (menu?.shown) {
      // (held, a way goes on being stepped: after a moment, and then quickly)
      const ay = pad?.axes[1] ?? 0, way = down(12) || ay < -0.6 ? -1 : down(13) || ay > 0.6 ? 1 : 0;
      if (way !== was.way) { was.since = 0; if (way) menu.key({ code: way < 0 ? 'ArrowUp' : 'ArrowDown' }); }
      else if (way) { was.since += dt; if (was.since > 0.42) { was.since -= 0.13; menu.key({ code: way < 0 ? 'ArrowUp' : 'ArrowDown' }); } }
      was.way = way;
      if (south && !was.south) menu.key({ code: 'Enter' });
      else if (east && !was.east) menu.key({ code: 'Escape' });
      else if (startDown && !was.start && begun) { if (paused) setPaused(false); else if (net?.playing) shut(); }
    } else if (begun && startDown && !was.start) { byPad = true; if (net?.playing) page('pause'); else setPaused(true); }
    was.start = startDown; was.south = south; was.east = east;
    requestAnimationFrame(padWatch);
  };
  requestAnimationFrame(padWatch);
  // (with a pad plugged in, they are told it can begin the game too)
  addEventListener('gamepadconnected', () => { if (!testing) begin.textContent = 'Click, or press any button, to begin'; });
  // Patch may ask for less to be drawn on a PC that struggles: it lowers the pixel ratio the page sees, so the view is fitted again
  window.patch?.addEventListener?.('qualitychange', () => { renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); fitView(); });
  // ready: the bar is full, and they are asked to begin
  ready = true;
  bar?.style.setProperty('--p', 1);
  setTimeout(() => bar?.classList.add('done'), 900);
  loading?.remove();
  if (begin) begin.hidden = titleOn;
  // (MAGICIAN: with the webcam, a hand raised and held open for a moment begins, as a click does; the camera icon says
  //  the webcam is what is asked for)
  if (q.has('cam') && !titleOn && !testing && begin) {
    const camhint = document.getElementById('camhint'); if (camhint) camhint.hidden = false;
    let held = 0;
    const watch = setInterval(() => {
      if (begun) { clearInterval(watch); return; }
      const f = hands?.peek?.(); const h = f?.right ?? f?.left;
      held = h && h.palm.y < 0.62 && h.shape !== 'fist' ? held + 1 : 0;
      begin.style.opacity = held ? String(Math.min(1, 0.6 + held * 0.08)) : '';
      if (held >= 6) { clearInterval(watch); start(false); }
    }, 100);
  } else if (begin && !titleOn) begin.textContent = 'Click to begin';
  // (a duel: the cover goes, and there is the meadow with the menu over it)
  if (titleOn) { title.classList.add('gone'); setTimeout(() => { title.hidden = true; }, 1400); toTitle('main'); }
  if (testing) start(false);
  // (Patch's test holds the walking keys for a few seconds, several times over, and looks for the picture moving each
  // time: so once they have been let go a while, the duel is begun again, and he walks from his own end each time and
  // not into the ring's edge.)
  if (testing && duel) {
    const walk = new Set(); let idle = 0, from = null;
    addEventListener('keydown', (e) => { if (['KeyW', 'ArrowUp'].includes(e.code)) walk.add(e.code); });
    addEventListener('keyup', (e) => walk.delete(e.code));
    setInterval(() => {
      if (!begun || duel.game.phase !== 'fight') { from = null; idle = 0; return; }
      from ??= { x: walker.feet.x, z: walker.feet.z };
      idle = walk.size ? 0 : idle + 0.25;
      if (idle >= 2 && Math.hypot(walker.feet.x - from.x, walker.feet.z - from.z) > 3) { from = null; idle = 0; duel.again(rulesKey); }
    }, 250);
  }
  // (opened from a friend's link: straight into their room)
  net?.launched().then((code) => { if (code) net.join(code); });
}
lab.reset = resetMeadow;
lab.ready = true;
// for the measuring tools
window.__block = { ready: true, timings, set() {} };
// (the measuring tools go straight in)
lab.begin = () => { if (!begun) { leaveTitle?.(); begun = true; title?.remove(); run(); } };

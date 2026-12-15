// MAGICIAN: both fists up are a steering wheel: turned, the view turns, slowly for a little and faster for more, and
// stops when a fist opens; one fist, fists low down or a wheel held level turn nothing. A left pinch or two fingers swept
// sideways turns the page, a fist moved does not.
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.location ??= new URL('http://localhost/');
const { createHands, WHEEL, wheelRate } = await import('../../src/hands.js');

const DT = 1 / 30;
const inp = () => ({ move: { x: 0, y: 0 }, look: { x: 0, y: 0 }, cast: false });
const hand = (shape, x, y = 0.45, more = {}) => ({ shape, palm: { x, y }, tip: { x, y: y - 0.08 }, ...more });
const play = (h, frames) => { let turned = 0, flips = 0; for (const fr of frames) { const both = fr && fr.both; const left = both ? fr.left : fr, right = both ? fr.right : null; h.use({ name: 't', read: () => ({ left, right }) }); h.apply(inp(), DT); turned += h.palmLook; flips += h.flip; } return { turned, flips }; };
const hold = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const fresh = () => createHands({ camera: { fov: 70, aspect: 16 / 9 } });

// the wheel: both fists, 0.4 apart about x 0.5, at height y, turned by angle (rad; + = the right fist lower)
const wheel = (angle, y = 0.5, ls = 'fist', rs = 'fist') => ({ both: true, left: hand(ls, 0.5 - 0.2 * Math.cos(angle), y - 0.2 * Math.sin(angle)), right: hand(rs, 0.5 + 0.2 * Math.cos(angle), y + 0.2 * Math.sin(angle)) });

test('the wheel held level turns nothing; one fist moved turns nothing', () => {
  assert.equal(play(fresh(), hold(60, () => wheel(0))).turned, 0);
  assert.ok(Math.abs(play(fresh(), hold(30, (i) => hand('fist', 0.3 + i * 0.01))).turned) < 1e-9, 'one fist dragged');
});

test('the wheel turned right turns right, a little slowly and more faster', () => {
  const run = (deg) => { const h = fresh(); play(h, hold(6, () => wheel(0))); return play(h, hold(60, () => wheel((deg * Math.PI) / 180))).turned; };
  const small = run(10), big = run(40), less = run(-25);
  assert.ok(small > 0 && small < 0.25, `10 degrees: ${small.toFixed(3)} rad in 2 s`);
  assert.ok(big > small * 4, `40 degrees: ${big.toFixed(2)} rad in 2 s`);
  assert.ok(less < 0, 'turned left: left');
  assert.equal(run(2), 0, 'within the dead zone: nothing');
});

test('the wheel is grabbed where it is: held tilted from the start, nothing turns', () => {
  assert.equal(play(fresh(), hold(60, () => wheel(0.4))).turned, 0);
});

test('a fist opened lets go, and the turn stops at once; fists low down grab nothing', () => {
  const h = fresh(); play(h, hold(6, () => wheel(0))); play(h, hold(20, () => wheel(0.5)));
  assert.equal(play(h, hold(10, () => wheel(0.5, 0.5, 'fist', 'open'))).turned, 0, 'one hand opened');
  const low = fresh(); play(low, hold(6, () => wheel(0, 0.97))); assert.equal(play(low, hold(30, () => wheel(0.5, 0.97))).turned, 0, 'resting low');
});

test('the wheel\'s curve: smooth from nothing at the dead zone up to the full rate', () => {
  assert.equal(wheelRate(WHEEL.dead), 0);
  assert.ok(Math.abs(wheelRate(WHEEL.range) - WHEEL.rate) < 1e-9);
  let prev = 0; for (let a = WHEEL.dead; a <= WHEEL.range; a += 0.01) { const r = wheelRate(a); assert.ok(r >= prev - 1e-12); assert.ok(r - prev < 0.12, 'no jump'); prev = r; }
});

test('a page: pinched, dragged and let go turns it (either way); two fingers or a fist dragged do not', () => {
  const drag = (shape, x0, dx, extra = {}) => [...hold(6, () => hand(shape, x0, 0.5, extra)), ...hold(12, (i) => hand(shape, x0 + dx * (i + 1) / 12, 0.5, extra)), ...hold(2, () => hand(shape, x0 + dx, 0.5, { ...extra, pinch: 0.9 }))];
  assert.equal(play(fresh(), drag('point', 0.5, -0.2, { pinch: 0.1 })).flips, 1, 'pinch dragged left: on');
  assert.equal(play(fresh(), drag('point', 0.3, 0.2, { pinch: 0.1 })).flips, -1, 'pinch dragged right: back');
  assert.equal(play(fresh(), drag('point', 0.5, -0.05, { pinch: 0.1 })).flips, 0, 'not far enough: falls back');
  assert.equal(play(fresh(), drag('three', 0.5, -0.2)).flips, 0, 'two fingers: no more');
  assert.equal(play(fresh(), drag('fist', 0.5, -0.2, { pinch: 0.1 })).flips, 0, 'a fist');
});

// (which hand is which: tests/unit/sides.test.mjs)

// (MAGICIAN, from the owner: the wheel turned left turns left. As the player holds it: their left fist down, their right
//  up. The camera sees them facing it, so in its own picture the player's right hand is on its left; the game mirrors it
//  (camera.js seenOf: x = 1 - x). From the camera's own points, through that, to the turn.)
import { seenOf } from '../../src/camera.js';
test('the wheel turned left as the player holds it (left fist down, right fist up): the view turns left; and the wheel drawn turns the same way', () => {
  const fist = (x, y) => Array.from({ length: 21 }, (_, i) => [x + (i % 3) * 0.004, y - (i === 9 ? 0.05 : 0.02), 0]);
  // in the camera's own picture: the player's right hand on its left (x 0.3), raised (y 0.42); their left on its right, lowered
  const cam = (tilt) => { const [a, b] = seenOf([fist(0.3, 0.5 - tilt), fist(0.7, 0.5 + tilt)]); const L = a.palm.x < b.palm.x ? a : b, R = L === a ? b : a; return { both: true, left: { ...L, shape: 'fist' }, right: { ...R, shape: 'fist' } }; };
  const h = fresh(); play(h, hold(8, () => cam(0)));
  const turned = play(h, hold(40, () => cam(0.1))).turned;
  assert.ok(turned < 0, 'turned left: ' + turned.toFixed(3) + ' (look.x below 0: player.js yaw -= look.x, the view turns left)');
  assert.ok(h.wheel < 0, 'the wheel drawn: rotate(' + (h.wheel * 57.3).toFixed(0) + ' deg), anticlockwise as seen');
});

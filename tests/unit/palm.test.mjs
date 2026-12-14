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
  assert.equal(run(3), 0, 'within the dead zone: nothing');
});

test('the wheel is grabbed where it is: held tilted from the start, nothing turns', () => {
  assert.equal(play(fresh(), hold(60, () => wheel(0.4))).turned, 0);
});

test('a fist opened lets go, and the turn stops at once; fists low down grab nothing', () => {
  const h = fresh(); play(h, hold(6, () => wheel(0))); play(h, hold(20, () => wheel(0.5)));
  assert.equal(play(h, hold(10, () => wheel(0.5, 0.5, 'fist', 'open'))).turned, 0, 'one hand opened');
  const low = fresh(); play(low, hold(6, () => wheel(0, 0.9))); assert.equal(play(low, hold(30, () => wheel(0.5, 0.9))).turned, 0, 'resting low');
});

test('the wheel\'s curve: smooth from nothing at the dead zone up to the full rate', () => {
  assert.equal(wheelRate(WHEEL.dead), 0);
  assert.ok(Math.abs(wheelRate(WHEEL.range) - WHEEL.rate) < 1e-9);
  let prev = 0; for (let a = WHEEL.dead; a <= WHEEL.range; a += 0.01) { const r = wheelRate(a); assert.ok(r >= prev - 1e-12); assert.ok(r - prev < 0.12, 'no jump'); prev = r; }
});

test('a page: pinched or two fingers swept either way turns it; a fist dragged does not', () => {
  assert.equal(play(fresh(), hold(9, (i) => hand('point', 0.4 - i * 0.02, 0.5, { pinch: 0.1 }))).flips, 1, 'pinch swept left: on');
  assert.equal(play(fresh(), hold(9, (i) => hand('point', 0.3 + i * 0.02, 0.5, { pinch: 0.1 }))).flips, -1, 'pinch swept right: back');
  assert.equal(play(fresh(), hold(9, (i) => hand('three', 0.4 - i * 0.02))).flips, 1, 'two fingers');
  assert.equal(play(fresh(), hold(9, (i) => hand('fist', 0.4 - i * 0.03, 0.5, { pinch: 0.1 }))).flips, 0, 'a fist');
});

// MAGICIAN: which hand is which (camera.js): MediaPipe's names, learnt the right way round, not place alone.
test('a lone left hand moved over to the right side stays the left hand', async () => {
  const { handsOf, SIDES } = await import('../../src/camera.js');
  SIDES.votes = 0;
  const at = (x) => Array.from({ length: 21 }, (_, i) => [1 - x + (i % 3) * 0.01, 0.5 - (i % 5) * 0.02]);   // (raw picture: x mirrored back)
  // both seen apart: the player's right (on the right as seen) is named 'Left' by MediaPipe
  for (let i = 0; i < 5; i++) handsOf([at(0.25), at(0.75)], [['Right', 0.95], ['Left', 0.95]]);
  const h = handsOf([at(0.8)], [['Right', 0.9]]);
  assert.ok(h.left && !h.right, 'still the left');
  const r = handsOf([at(0.2)], [['Left', 0.9]]);
  assert.ok(r.right && !r.left, 'and a lone right on the left side stays the right');
});

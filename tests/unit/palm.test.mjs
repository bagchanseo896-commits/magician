// MAGICIAN: the left fist grabs the world and drags the view round (the world goes with the fist), gliding a little
// after it opens; a left pinch or two fingers swept sideways turns the page, a fist moved does not.
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.location ??= new URL('http://localhost/');
const { createHands, GRAB } = await import('../../src/hands.js');

const DT = 1 / 30;
const inp = () => ({ move: { x: 0, y: 0 }, look: { x: 0, y: 0 }, cast: false });
const hand = (shape, x, y = 0.45, more = {}) => ({ shape, palm: { x, y }, tip: { x, y: y - 0.08 }, ...more });
const play = (h, frames) => { let turned = 0, flips = 0; for (const left of frames) { h.use({ name: 't', read: () => ({ left, right: null }) }); h.apply(inp(), DT); turned += h.palmLook; flips += h.flip; } return { turned, flips }; };
const hold = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const fresh = () => createHands({ camera: { fov: 70, aspect: 16 / 9 } });

test('a fist held still turns nothing; an open hand moved turns nothing', () => {
  assert.ok(Math.abs(play(fresh(), hold(30, () => hand('fist', 0.3))).turned) < 1e-6);
  assert.ok(Math.abs(play(fresh(), hold(30, (i) => hand('open', 0.3 + i * 0.01))).turned) < 1e-6);
});

test('a fist dragged right turns the view left (the world follows the fist), about gain per view width', () => {
  const r = play(fresh(), [...hold(5, () => hand('fist', 0.3)), ...hold(20, (i) => hand('fist', 0.3 + (i + 1) * 0.01))]);
  assert.ok(r.turned < 0, `turned ${r.turned.toFixed(2)}`);
  assert.ok(Math.abs(Math.abs(r.turned) - 0.2 * GRAB.gain) < 0.05, `${r.turned.toFixed(3)} for 0.2 of the view`);
  const l = play(fresh(), [...hold(5, () => hand('fist', 0.5)), ...hold(20, (i) => hand('fist', 0.5 - (i + 1) * 0.01))]);
  assert.ok(l.turned > 0, 'and the other way');
});

test('let go while moving, the turn glides on a little and stops', () => {
  const h = fresh();
  play(h, [...hold(5, () => hand('fist', 0.3)), ...hold(10, (i) => hand('fist', 0.3 + (i + 1) * 0.015))]);
  const after = play(h, hold(60, () => hand('open', 0.45)));
  assert.ok(after.turned < -0.02 && after.turned > -1, `glided ${after.turned.toFixed(2)}`);
  assert.equal(play(h, hold(5, () => hand('open', 0.45))).turned, 0, 'and stopped');
});

test('a fist low down (resting) grabs nothing', () => {
  assert.ok(Math.abs(play(fresh(), hold(30, (i) => hand('fist', 0.3 + i * 0.01, 0.92))).turned) < 1e-6);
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

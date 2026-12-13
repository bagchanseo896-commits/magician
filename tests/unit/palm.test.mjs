// MAGICIAN: the left palm turns the view (from where it opened, faster further off, still near it), and a left pinch
// flicked sideways turns the page, an open palm moved does not.
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.location ??= new URL('http://localhost/');
const { createHands, palmRate, PALM } = await import('../../src/hands.js');

const DT = 1 / 30;
const inp = () => ({ move: { x: 0, y: 0 }, look: { x: 0, y: 0 }, cast: false });
const open = (x, y = 0.45) => ({ shape: 'open', palm: { x, y }, tip: { x, y: y - 0.08 } });
const pinched = (x) => ({ shape: 'point', palm: { x, y: 0.5 }, tip: { x, y: 0.42 }, pinch: 0.1 });
const play = (h, frames) => { let turned = 0, flips = 0; for (const left of frames) { h.use({ name: 't', read: () => ({ left, right: null }) }); h.apply(inp(), DT); turned += h.palmLook; flips += h.flip; } return { turned, flips }; };
const hold = (n, f) => Array.from({ length: n }, (_, i) => f(i));

test('the rate: none near where it opened, growing further off, with the side', () => {
  assert.equal(palmRate(PALM.dead * 0.9), 0);
  assert.ok(palmRate(0.15) > palmRate(0.08) && palmRate(0.08) > 0);
  assert.equal(palmRate(-0.15), -palmRate(0.15));
});

test('palm held up and moved right turns the view right; held where it opened, it stays', () => {
  const h = createHands({ camera: { fov: 70, aspect: 16 / 9 } });
  const still = play(h, hold(30, () => open(0.3)));
  assert.ok(Math.abs(still.turned) < 1e-6, 'held still: no turn');
  const r = play(h, hold(30, () => open(0.45)));
  assert.ok(r.turned > 0.5, `turned ${r.turned.toFixed(2)} rad in 1 s`);
  const l = play(createHands({ camera: { fov: 70, aspect: 16 / 9 } }), [...hold(10, () => open(0.5)), ...hold(30, () => open(0.35))]);
  assert.ok(l.turned < -0.5, 'and left');
});

test('a palm low down (resting) does not steer', () => {
  const h = createHands({ camera: { fov: 70, aspect: 16 / 9 } });
  assert.ok(Math.abs(play(h, [...hold(10, () => open(0.3, 0.9)), ...hold(30, () => open(0.45, 0.9))]).turned) < 1e-6);
});

test('a left pinch flicked sideways turns the page; the open palm moved does not', () => {
  const a = play(createHands({ camera: { fov: 70, aspect: 16 / 9 } }), hold(9, (i) => pinched(0.4 - i * 0.03)));
  assert.equal(a.flips, 1, 'flicked left: one page on');
  const b = play(createHands({ camera: { fov: 70, aspect: 16 / 9 } }), hold(9, (i) => open(0.4 - i * 0.03)));
  assert.equal(b.flips, 0);
});

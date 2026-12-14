// MAGICIAN: the flint by the campfire (nature.js): a strike is a hand coming onto it, not one resting on it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.location ??= new URL('http://localhost/');
const { strikesOf, FLINT } = await import('../../src/nature.js');
test('a hand brought down onto the flint strikes once; resting there does not strike again', () => {
  assert.equal(strikesOf([false, true], [false, false], 0), 1);
  assert.equal(strikesOf([false, true], [false, true], 0), 0);
  assert.equal(strikesOf([true, true], [false, false], 0), 1, 'both at once: one strike');
});
test('not again before the last has had its moment', () => { assert.equal(strikesOf([true, false], [false, false], 0.1), 0); });
test('a hand seen on and off at the edge of the flint, never lifted away, does not strike again', () => { assert.equal(strikesOf([true], [false], 0, 0.05), 0); assert.equal(strikesOf([true], [false], 0, 0.3), 1); });
test('three strikes light the tinder', () => { assert.ok(FLINT.per * 3 >= 1 && FLINT.per * 2 < 1); });

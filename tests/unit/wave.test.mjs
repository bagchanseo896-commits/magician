// MAGICIAN: what a hand does to the water (wave.js classify): an open hand coming down fast slaps, lifted quickly
// scoops, moved along drags; held water is squeezed by a fist, thrown by a quick hand, poured by a hand turned.
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { classify, WAVE } = await import('../../src/wave.js');

const s = (o) => ({ on: true, was: true, shape: 'open', vy: 0, speed: 0, held: 0, fast: 0, ...o });

test('slap: an open hand coming down fast onto the water (only as it arrives)', () => {
  assert.equal(classify(s({ was: false, vy: 1.4 })), 'slap');
  assert.equal(classify(s({ was: true, vy: 1.4 })), '', 'already in it: no slap');
  assert.equal(classify(s({ was: false, vy: 0.3 })), '', 'slowly: no slap');
  assert.equal(classify(s({ was: false, vy: 1.4, shape: 'point' })), '', 'a finger: no slap');
});

test('scoop: an open hand on the water lifted quickly; drag: moved along it', () => {
  assert.equal(classify(s({ vy: -1.2 })), '', 'off: one gesture, one thing (the Water spell carries water)');
  assert.equal(classify(s({ vy: -1.2 }), { ...WAVE, scoop: true }), 'scoop');
  assert.equal(classify(s({ vy: -1.2, shape: 'fist' }), { ...WAVE, scoop: true }), '', 'a fist takes up nothing');
  assert.equal(classify(s({ speed: 1 })), 'drag');
  assert.equal(classify(s({ speed: 0.1 })), '');
  assert.equal(classify(s({ on: false, speed: 1, vy: -2 })), '', 'not on the water: nothing');
});

test('held water: a fist squeezes it, a quick hand throws it, a hand turned pours it, an open hand keeps it', () => {
  assert.equal(classify(s({ held: 0.8, shape: 'fist' })), 'squeeze');
  assert.equal(classify(s({ held: 0.8, fast: 3, heldT: 1 })), 'fling');
  assert.equal(classify(s({ held: 0.8, fast: 3, heldT: 0.1 })), '', 'the lift that took it up is no throw');
  assert.equal(classify(s({ held: 0.8, shape: 'other' })), 'pour');
  assert.equal(classify(s({ held: 0.8, on: false })), '');
});

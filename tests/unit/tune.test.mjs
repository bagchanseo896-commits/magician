// MAGICIAN: calibration sets the step swing and the head gain from what it saw, within bounds.
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.location ??= new URL('http://localhost/');
const { fitted } = await import('../../src/tune.js');
const { TUNING } = await import('../../src/steer.js');

test('a wide shoulder swing needs a wider swing for a step; a small one, a smaller one', () => {
  assert.ok(Math.abs(fitted({ swingPeak: 0.1, headPeak: 0 }).swing - 0.04) < 1e-9);
  assert.ok(fitted({ swingPeak: 0.04, headPeak: 0 }).swing < 0.02);
  assert.equal(fitted({ swingPeak: 0.5, headPeak: 0 }).swing, 0.08, 'no wider than 0.08');
  assert.equal(fitted({ swingPeak: 0.005, headPeak: 0 }).swing, undefined, 'too little seen: left as it was');
});

test('a small head turn gets more view for it, a big one less', () => {
  const small = fitted({ swingPeak: 0, headPeak: 0.2 }).gain, big = fitted({ swingPeak: 0, headPeak: 0.5 }).gain;
  assert.ok(small > big, `${small} > ${big}`);
  assert.ok(Math.abs(small * (0.2 - TUNING.dead) - 1.2) < 1e-9, 'the turn they made turns the view 1.2 rad');
  assert.equal(fitted({ swingPeak: 0, headPeak: 0.03 }).gain, undefined);
});

test('MAGICIAN: calibration sets the big arm swing from the swing seen, within bounds', () => {
  assert.equal(fitted({ swingPeak: 0, headPeak: 0, armPeak: 1.2 }).big, 0.6);
  assert.equal(fitted({ swingPeak: 0, headPeak: 0, armPeak: 0.25 }).big, 0.35, 'never under 0.35: small movements never walk');
  assert.equal(fitted({ swingPeak: 0, headPeak: 0, armPeak: 0.05 }).big, undefined, 'too little seen: left as it was');
});

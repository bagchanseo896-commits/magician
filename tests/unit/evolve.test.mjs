// MAGICIAN: the Cleave grows (evolve.js): tier 1 at first, 2 and 3 by cuts or by spells found, never back down, kept
// between visits; its reach grows with it; the tuning panel's forced tier and scale.
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { tierFor, measures, createEvolve, GROW, TIERS } = await import('../../src/evolve.js');
const memory = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };

test('tiers by cuts, and by spells found', () => {
  assert.equal(tierFor(0, 0), 1);
  assert.equal(tierFor(11, 0), 1);
  assert.equal(tierFor(12, 0), 2);
  assert.equal(tierFor(36, 0), 3);
  assert.equal(tierFor(2, 1), 2, 'one spell found and a couple of cuts');
  assert.equal(tierFor(0, 4), 3);
});

test('it grows once at each tier, with the moment told; kept between visits; never back down', () => {
  const store = memory(), grew = [];
  const e = createEvolve({ store, onGrow: (t) => grew.push(t) });
  assert.equal(e.tier, 1);
  for (let i = 0; i < 12; i++) e.cut();
  assert.equal(e.tier, 2); assert.deepEqual(grew, [2]);
  e.found(3);
  assert.equal(e.tier, 3); assert.deepEqual(grew, [2, 3]);
  e.found(0);
  assert.equal(e.tier, 3, 'not back down');
  const again = createEvolve({ store });
  assert.equal(again.tier, 3); assert.equal(again.cuts, 12);
});

test('its reach grows with the tier; tier 3 is about half the first Cleave (it cost frames); forced and scaled by the panel', () => {
  assert.ok(measures(1).reach < measures(2).reach && measures(2).reach < measures(3).reach);
  assert.equal(measures(3).reach, 55);
  assert.ok(measures(1).throw < 0.5);
  const e = createEvolve({ store: memory() });
  GROW.force = 3; assert.equal(e.tier, 3); GROW.force = 0; assert.equal(e.tier, 1);
  GROW.scale = 0.5; assert.equal(measures(1).reach, TIERS[1].reach * 0.5); GROW.scale = 1;
});

test('a bad record starts again', () => {
  const store = memory(); store.setItem('magician.cleave', '{oops');
  assert.equal(createEvolve({ store }).tier, 1);
});

// MAGICIAN: the One Euro filter and the hand smoother (filter.js): still, it calms the shake; moving, it keeps up; between
// pictures it carries on, but no more than 50 ms.
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { oneEuro, handSmoother } = await import('../../src/filter.js');

test('still with a shake: the shake is much smaller', () => {
  const f = oneEuro(); let worst = 0;
  for (let i = 0; i < 60; i++) { const v = f.at(0.5 + (i % 2 ? 0.01 : -0.01), i / 30); if (i > 20) worst = Math.max(worst, Math.abs(v - 0.5)); }
  assert.ok(worst < 0.004, `shake left ${worst.toFixed(4)} of 0.01`);
});

test('moving steadily: it keeps up (lag under 40 ms of the movement)', () => {
  const f = oneEuro(); let v = 0;
  for (let i = 0; i <= 30; i++) v = f.at(i * (1 / 30), i / 30);   // 1 unit a second
  assert.ok(1 - v < 0.04, `behind by ${(1 - v).toFixed(3)}`);
});

test('between pictures the hand carries on at its speed, for 50 ms at most', () => {
  const h = handSmoother(), pts = (x) => Array.from({ length: 21 }, () => ({ x, y: 0.5 }));
  for (let i = 0; i <= 20; i++) h.feed(pts(0.2 + i * 0.02), i / 20);   // 0.4 a second
  const at = h.read(1).at(0)?.x ?? h.read(1)[0].x, later = h.read(1.03)[0].x, much = h.read(1.5)[0].x;
  assert.ok(later > at + 0.008, 'moved on between pictures');
  assert.ok(Math.abs(much - h.read(1.05)[0].x) < 1e-9, 'no further than 50 ms');
});

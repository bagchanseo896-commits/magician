// MAGICIAN: the One Euro filter and the hand smoother (filter.js): still, it calms the shake; moving, it keeps up; between
// pictures it carries on, as long as the pictures are apart (up to 110 ms), and is read eased, so it never jerks.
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

test('between pictures the hand carries on at its speed, as long as they are apart, no further', () => {
  const h = handSmoother(), pts = (x) => Array.from({ length: 21 }, () => ({ x, y: 0.5 }));
  for (let i = 0; i <= 20; i++) { h.feed(pts(0.2 + i * 0.02), i / 20); h.read(i / 20); }   // 0.4 a second, 20 pictures a second
  const at = h.read(1)[0].x, later = h.read(1.03)[0].x;
  assert.ok(later > at + 0.004, 'moved on between pictures');
  // (left long: it settles where it was carried to, no further than the pictures' gap)
  let x = 0; for (let t = 1.05; t < 1.6; t += 1 / 60) x = h.read(t)[0].x;
  assert.ok(x < 0.6 + 0.4 * 0.08, `no further than the gap: ${x.toFixed(3)}`);
});

test('(from the owner: the water went in jerks) pictures 12 a second, read 60: it moves every frame, evenly', () => {
  const h = handSmoother(), pts = (x) => Array.from({ length: 21 }, () => ({ x, y: 0.5 }));
  const steps = []; let prev = null, next = 0;
  for (let f = 0; f < 120; f++) {
    const t = f / 60;
    if (t >= next) { h.feed(pts(0.2 + 0.4 * t), t); next += 1 / 12; }   // 0.4 a second
    const x = h.read(t)[0].x; if (prev != null && f > 30) steps.push(x - prev); prev = x;
  }
  const lo = Math.min(...steps), hi = Math.max(...steps), even = 0.4 / 60;
  if (process.env.HPLOG) console.log('steps', lo.toFixed(5), hi.toFixed(5), 'even', even.toFixed(5));
  assert.ok(lo > even * 0.45, `never stands still: smallest step ${lo.toFixed(5)} of ${even.toFixed(5)}`);
  assert.ok(hi < even * 1.8, `never jumps: biggest step ${hi.toFixed(5)}`);
});

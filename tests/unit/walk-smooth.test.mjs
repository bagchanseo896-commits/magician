// MAGICIAN: walking goes on smoothly between steps (walk.js): with the body seen 10 times a second and steps a little
// uneven, the pace does not drop to nothing and start again at each step (that looked like stutter).
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { createShoulderWalk } = await import('../../src/walk.js');
const DT = 1 / 60;
const pose = (l, r) => { const p = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, v: 0.9 })); p[11] = { x: 0.35, y: 0.6, z: 0, v: 0.9 }; p[12] = { x: 0.65, y: 0.6, z: 0, v: 0.9 }; p[15] = { x: 0.3, y: 0.75 - l * 0.3, z: -l * 0.1, v: 0.9 }; p[16] = { x: 0.7, y: 0.75 - r * 0.3, z: -r * 0.1, v: 0.9 }; p[13] = { x: 0.32, y: 0.7 - l * 0.15, z: 0, v: 0.9 }; p[14] = { x: 0.68, y: 0.7 - r * 0.15, z: 0, v: 0.9 }; p[7] = { x: 0.45, y: 0.4, z: 0 }; p[8] = { x: 0.55, y: 0.4, z: 0 }; p[0] = { x: 0.5, y: 0.42, z: 0 }; return p; };
test('a march seen 10 times a second, a little uneven: once walking, it never stops between steps', () => {
  const w = createShoulderWalk(); let ph = 0, seen = null, k = -1, stops = 0, on = false, n = 0, sum = 0, sum2 = 0;
  for (let t = 0; t < 10; t += DT) {
    ph += DT * 2 * Math.PI * 0.9 * (1 + 0.25 * Math.sin(t * 1.7));   // (the rhythm wanders)
    const kk = Math.floor(t * 10); if (kk !== k) { k = kk; const s = Math.sin(ph) * 0.6; seen = pose(s, -s); }
    const o = w.step(DT, seen, false);
    if (t > 3 && t < 9.5) { if (o.forward <= 0) stops++; n++; sum += o.forward; sum2 += o.forward * o.forward; }
    on ||= o.forward > 0;
  }
  const mean = sum / n, sd = Math.sqrt(sum2 / n - mean * mean);
  console.log(`  walking: mean ${mean.toFixed(2)}, wobble ${(sd / mean * 100).toFixed(0)}%, frames stopped ${stops} of ${n}`);
  assert.ok(on); assert.equal(stops, 0, 'never stopped between steps');
});

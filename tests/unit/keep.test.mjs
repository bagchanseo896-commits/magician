// MAGICIAN: a hand kept through the pictures the camera loses it in (keep.js). Made-up hands swung quickly, and hands
// going a little out of the picture, with the pictures MediaPipe misses taken out: how many pictures have a hand, before
// and after, and how far the kept hand is from where the hand really was.
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { createKeeper, KEEP } = await import('../../src/keep.js');

const HZ = 12;   // pictures a second the hands come at (as on the owner's laptop on battery)
const hand = (x, y, shape = 'fist') => ({ shape, palm: { x, y }, tip: { x, y: y - 0.08 }, pts: Array.from({ length: 21 }, () => ({ x, y, z: 0 })) });
const body = (lx, ly, rx, ry, v = 0.9) => { const p = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, v: 0.9 })); p[15] = { x: lx, y: ly, z: 0, v }; p[16] = { x: rx, y: ry, z: 0, v }; return p; };
let seed = 3; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

/** Plays a right hand along path(t) for s seconds; lost(t, x, y, speed) says when the camera misses it. */
function play(path, lost, { s = 6, withBody = false, gone = () => false } = {}) {
  const k = createKeeper(); let raw = 0, kept = 0, n = 0, err = 0, errN = 0, jump = 0, prev = null, prevReal = null, shapes = 0;
  for (let i = 0; i < s * HZ; i++) {
    const t = i / HZ, [x, y] = path(t), [x2, y2] = path(t + 1e-3), speed = Math.hypot(x2 - x, y2 - y) / 1e-3;
    const out = gone(t) ? null : hand(x, y), miss = !out || lost(t, x, y, speed);
    const r = k.step({ left: null, right: miss ? null : out }, withBody ? body(0.3, 0.6, x, y + 0.08) : null, t).right;
    n++; if (!miss) raw++;
    if (r) { kept++; if (r.shape === 'fist') shapes++; if (!gone(t)) { err += Math.hypot(r.palm.x - x, r.palm.y - y); errN++; } if (prev) jump = Math.max(jump, Math.hypot(r.palm.x - prev.x - (x - prevReal[0]), r.palm.y - prev.y - (y - prevReal[1]))); prev = r.palm; prevReal = [x, y]; }
    else prev = null;
  }
  return { raw: raw / n, kept: kept / n, err: errN ? err / errN : 0, jump, shapes: shapes / Math.max(1, kept) };
}
const swing = (t) => [0.55 + 0.32 * Math.sin(t * Math.PI * 2 * 1.3), 0.45 + 0.1 * Math.sin(t * Math.PI * 2 * 2.6)];
const blur = (t, x, y, sp) => sp > 1.6 && rnd() < 0.6;          // quick: missed 6 pictures in 10
const edgeCut = (t, x) => x > 0.9;                                // the hand a little out at the right edge
const report = (name, r) => console.log(`  ${name}: hand in ${(r.raw * 100).toFixed(0)}% of pictures -> ${(r.kept * 100).toFixed(0)}%, off by ${(r.err * 100).toFixed(1)}% of the picture`);

test('a quick swing: blurred pictures missed, the hand is kept through them', () => {
  const r = play(swing, blur); report('quick swing', r);
  assert.ok(r.raw < 0.75, 'the made-up camera misses many'); assert.ok(r.kept > 0.95, 'kept nearly always');
  assert.equal(r.shapes, 1, 'the fist kept a fist');
});
test('with the body seen, the kept hand follows the wrist', () => {
  const a = play(swing, blur), b = play(swing, blur, { withBody: true }); report('quick swing, body seen', b);
  assert.ok(b.kept > 0.97); assert.ok(b.err < a.err, 'closer than by guessing');
});
test('a hand going a little out at the edge and back is kept', () => {
  const out = (t) => [0.75 + 0.22 * Math.sin(t * Math.PI * 2 * 0.9), 0.5];
  const r = play(out, edgeCut); report('in and out at the edge', r);
  assert.ok(r.kept > 0.95); assert.ok(r.err < 0.08);
});
test('a hand put away for good is let go soon', () => {
  const r = play(() => [0.6, 0.5], () => false, { s: 3, gone: (t) => t > 1 });
  assert.ok(r.kept < (1 + KEEP.fast + 0.1) / 3, 'gone within the time kept');
  const e = play(() => [0.95, 0.5], () => false, { s: 3, gone: (t) => t > 1 });
  assert.ok(e.kept < (1 + KEEP.edge + 0.1) / 3);
});
test('found again: where it is at once (not late)', () => {
  const k = createKeeper(); k.step({ left: null, right: hand(0.5, 0.5) }, null, 0); k.step({ left: null, right: hand(0.6, 0.5) }, null, 0.08);
  assert.ok(k.step({ left: null, right: null }, null, 0.16).right.kept, 'kept');
  assert.equal(k.step({ left: null, right: hand(0.9, 0.4) }, null, 0.24).right.palm.x, 0.9);
});
test('a guess is never thrown far: held within reach of where it was last seen', () => {
  const k = createKeeper(); k.step({ left: null, right: hand(0.4, 0.5) }, null, 0); k.step({ left: null, right: hand(0.6, 0.5) }, null, 0.05);
  for (let t = 0.1; t < 0.3; t += 0.04) assert.ok(k.step({ left: null, right: null }, null, t).right.palm.x <= 0.6 + KEEP.reach + 1e-9);
});

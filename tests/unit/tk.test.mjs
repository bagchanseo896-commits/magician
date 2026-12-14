// MAGICIAN: Water's gestures (tk.js), each made up as the camera gives it: only its own thing happens.
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { createTK, TK } = await import('../../src/tk.js');
const DT = 1 / 30;
// a right hand: shape, where, which way the palm faces ('cam' to the camera, 'down' to the ground)
function hand(shape, x, y, face = 'cam', side = 'right') {
  const s = side === 'right' ? 1 : -1, pts = Array.from({ length: 21 }, () => ({ x, y, z: 0 }));
  if (face === 'down') { pts[5] = { x: x - 0.05 * s, y, z: -0.08 }; pts[17] = { x: x + 0.05 * s, y, z: -0.08 }; }
  else { pts[5] = { x: x - 0.03 * s, y: y - 0.08, z: 0 }; pts[17] = { x: x + 0.03 * s, y: y - 0.08, z: 0 }; }
  return { shape, palm: { x, y }, tip: { x, y: y - 0.08 }, pts };
}
const play = (tk, frames, o = {}) => { const ev = []; for (const f of frames) ev.push(...tk.step(DT, f, { open: true, canLift: () => true, ...o })); return ev; };
const hold = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const lifted = () => { const tk = createTK(); play(tk, hold(12, () => ({ right: hand('point', 0.6, 0.5) }))); assert.equal(tk.state, 'held'); return tk; };

test('pointed at the water and held: it rises; not with the page shut, not pointed elsewhere, not a moment', () => {
  assert.deepEqual(play(createTK(), hold(12, () => ({ right: hand('point', 0.6, 0.5) }))), ['lift']);
  assert.deepEqual(play(createTK(), hold(12, () => ({ right: hand('point', 0.6, 0.5) })), { open: false }), []);
  assert.deepEqual(play(createTK(), hold(12, () => ({ right: hand('point', 0.6, 0.5) })), { canLift: () => false }), []);
  assert.deepEqual(play(createTK(), hold(5, () => ({ right: hand('point', 0.6, 0.5) }))), [], 'a passing point');
  assert.deepEqual(play(createTK(), hold(12, () => ({ right: hand('open', 0.6, 0.5) }))), [], 'an open hand');
});
test('held, the hand moved about at an ordinary pace only carries it', () => {
  const tk = lifted();
  assert.deepEqual(play(tk, hold(60, (i) => ({ right: hand('open', 0.5 + 0.15 * Math.sin(i / 10), 0.5) }))), []);
  assert.equal(tk.state, 'held');
});
test('closed: a ball; spread at once: it bursts; opened slowly (through a point): no', () => {
  const tk = lifted();
  assert.deepEqual(play(tk, hold(12, () => ({ right: hand('fist', 0.6, 0.5) }))), ['sphere']);
  assert.equal(tk.form, 'sphere');
  assert.deepEqual(play(tk, hold(3, () => ({ right: hand('open', 0.6, 0.5) }))), ['burst']);
  const t2 = lifted(); play(t2, hold(12, () => ({ right: hand('fist', 0.6, 0.5) }))); play(t2, hold(15, () => ({ right: hand('point', 0.6, 0.5) })));
  assert.deepEqual(play(t2, hold(5, () => ({ right: hand('open', 0.6, 0.5) }))), [], 'the ball let loose slowly');
  assert.equal(t2.form, 'blob');
});
test('flicked: thrown; the palm turned down and held: given back; the hand lost: it falls', () => {
  const a = lifted(); assert.deepEqual(play(a, hold(4, (i) => ({ right: hand('open', 0.4 + i * 0.12, 0.5) }))), ['throw']);
  const b = lifted(); assert.deepEqual(play(b, hold(20, () => ({ right: hand('open', 0.6, 0.6, 'down') }))), ['return']);
  const c = lifted(); assert.deepEqual(play(c, hold(20, () => ({ right: null }))), ['drop']);
  const d = lifted(); assert.deepEqual(play(d, hold(5, () => ({ right: null }))), [], 'lost a moment: kept');
});
test('two hands: apart, it is drawn long; together, pressed small', () => {
  const a = lifted(); const e = play(a, hold(30, (i) => ({ right: hand('open', 0.6 + i * 0.006, 0.5), left: hand('open', 0.4 - i * 0.006, 0.5, 'cam', 'left') })));
  assert.deepEqual(e, ['stretch']); assert.ok(a.stretch > 1.6);
  const b = lifted(); play(b, hold(30, (i) => ({ right: hand('open', 0.65 - i * 0.004, 0.5), left: hand('open', 0.35 + i * 0.004, 0.5, 'cam', 'left') })));
  assert.ok(b.stretch < 0.75);
});
test('the index drawn round: it whirls; held still pointed: no', () => {
  const a = lifted(); const e = play(a, hold(60, (i) => ({ right: { ...hand('point', 0.6, 0.5), tip: { x: 0.6 + 0.06 * Math.cos(i / 4), y: 0.42 + 0.06 * Math.sin(i / 4) } } })));
  assert.ok(e.includes('vortex')); assert.ok(a.spin > 0.8);
  const b = lifted(); play(b, hold(60, () => ({ right: hand('point', 0.6, 0.5) }))); assert.equal(b.spin, 0);
  assert.ok(TK.turns > 1);
});

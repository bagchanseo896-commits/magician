// MAGICIAN: turning a page (pageflip.js): pinched and dragged past a third and let go turns it; short of that it falls
// back; the hand lost a moment while dragging keeps hold; nothing while busy (the wheel, floating); an OK sign (the
// other fingers open) is a pinch too; a fist is not.
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { createPageFlip, FLIP } = await import('../../src/pageflip.js');
const L = (x, pinch, shape = 'open') => ({ shape, pinch, palm: { x, y: 0.5 } });
const run = (pf, frames, busy = false) => { let f = 0, curls = []; for (const fr of frames) { f += pf.step(1 / 30, fr, busy); curls.push(pf.curl); } return { f, curls }; };
const drag = (x0, dx, n = 12, shape = 'open') => [...Array(4).fill(L(x0, 0.1, shape)), ...Array.from({ length: n }, (_, i) => L(x0 + dx * (i + 1) / n, 0.1, shape))];
const release = (x) => Array(4).fill(L(x, 0.9));

test('dragged past a third and let go: it turns (left: on; right: back)', () => {
  assert.equal(run(createPageFlip(), [...drag(0.6, -0.15), ...release(0.45)]).f, 1);
  assert.equal(run(createPageFlip(), [...drag(0.3, 0.15), ...release(0.45)]).f, -1);
});
test('short of that: it falls back; the page curls after the hand while held', () => {
  const r = run(createPageFlip(), [...drag(0.6, -0.06, 30), ...Array(6).fill(L(0.54, 0.1)), ...release(0.54)]);
  assert.equal(r.f, 0);
  assert.ok(Math.min(...r.curls) < -0.15, 'it curled as it was dragged');
  assert.equal(r.curls.at(-1), 0, 'and lies flat again');
});
test('the hand lost a moment while dragging keeps hold; lost for long, lets go', () => {
  const pf = createPageFlip();
  assert.equal(run(pf, [...drag(0.6, -0.08), null, null, null, ...drag(0.52, -0.1).slice(4), ...release(0.42)]).f, 1, 'a 0.1 s gap');
  const pf2 = createPageFlip();
  assert.equal(run(pf2, [...drag(0.6, -0.2), ...Array(8).fill(null)]).f, 1, 'lost for long: let go there, past a third: turns');
});
test('nothing while busy (the wheel, floating); a fist is no pinch; an OK sign is', () => {
  assert.equal(run(createPageFlip(), [...drag(0.6, -0.2), ...release(0.4)], true).f, 0);
  assert.equal(run(createPageFlip(), [...drag(0.6, -0.2, 12, 'fist'), ...release(0.4)]).f, 0);
  assert.equal(run(createPageFlip(), [...drag(0.6, -0.2, 12, 'three'), ...release(0.4)]).f, 1, 'pinched with other fingers up');
  assert.equal(FLIP.turn, 0.3);
});

test('(from the owner: the pages turned badly) a pinch opening for a picture as the hand moves does not let go; short of the way, quick or slow, it falls back', () => {
  // dragged, the pinch read open for one picture half way (blur), then on: it still turns
  const d = drag(0.6, -0.12, 12); d.splice(10, 1, L(0.56, 0.8));
  assert.equal(run(createPageFlip(), [...d, ...release(0.47)]).f, 1, 'kept through a picture open');
  // flicked: a fifth of the way, quickly, let go while moving: no turn (one gesture, one way)
  assert.equal(run(createPageFlip(), [...drag(0.6, -0.06, 3), ...release(0.53)]).f, 0, 'a quick flick');
  // the same distance slowly, let go still: falls back
  assert.equal(run(createPageFlip(), [...drag(0.6, -0.06, 30), ...Array(6).fill(L(0.54, 0.1)), ...release(0.54)]).f, 0, 'slow, short: falls back');
});

// (from the owner: no page turned by an open palm swept across)
test('an open palm swept across turns no page, even if its thumb looks near its index; a real pinch (index bent to it) does', () => {
  // points: wrist at 0.6; the index straight out (tip twice as far as its middle joint) or bent back toward the thumb
  const pts = (x, straight) => { const P = Array.from({ length: 21 }, () => ({ x, y: 0.6, z: 0 })); P[9] = { x, y: 0.5, z: 0 }; P[6] = { x, y: 0.42, z: 0 }; P[8] = straight ? { x, y: 0.3, z: 0 } : { x: x - 0.02, y: 0.44, z: 0 }; P[4] = { x: x - 0.02, y: straight ? 0.33 : 0.45, z: 0 }; return P; };
  const H = (x, straight, pinch) => ({ shape: 'open', pinch, palm: { x, y: 0.5 }, pts: pts(x, straight) });
  const sweep = (straight) => run(createPageFlip(), [...Array.from({ length: 6 }, () => H(0.6, straight, 0.1)), ...Array.from({ length: 10 }, (_, i) => H(0.6 - 0.02 * (i + 1), straight, 0.1)), ...Array(4).fill(H(0.4, straight, 0.9))]).f;
  assert.equal(sweep(true), 0, 'open palm swept');
  assert.equal(sweep(false), 1, 'pinched and dragged');
});

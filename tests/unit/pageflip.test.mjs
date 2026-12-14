// MAGICIAN: turning a page (pageflip.js): pinched and dragged past a third and let go turns it; short of that it falls
// back; the hand lost a moment while dragging keeps hold; nothing while busy (the wheel, floating); an OK sign (the
// other fingers open) is a pinch too; a fist is not.
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { createPageFlip, FLIP } = await import('../../src/pageflip.js');
const L = (x, pinch, shape = 'open') => ({ shape, pinch, palm: { x, y: 0.5 } });
const run = (pf, frames, busy = false) => { let f = 0, curls = []; for (const fr of frames) { f += pf.step(1 / 30, fr, busy); curls.push(pf.curl); } return { f, curls }; };
const drag = (x0, dx, n = 12, shape = 'open') => [...Array(4).fill(L(x0, 0.1, shape)), ...Array.from({ length: n }, (_, i) => L(x0 + dx * (i + 1) / n, 0.1, shape))];
const release = (x) => [L(x, 0.9)];

test('dragged past a third and let go: it turns (left: on; right: back)', () => {
  assert.equal(run(createPageFlip(), [...drag(0.6, -0.15), ...release(0.45)]).f, 1);
  assert.equal(run(createPageFlip(), [...drag(0.3, 0.15), ...release(0.45)]).f, -1);
});
test('short of that: it falls back; the page curls after the hand while held', () => {
  const r = run(createPageFlip(), [...drag(0.6, -0.06), ...release(0.54)]);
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
  assert.equal(FLIP.turn, 0.35);
});

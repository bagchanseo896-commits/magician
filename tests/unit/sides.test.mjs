// MAGICIAN: which hand is which (src/sides.js), on made-up pictures with the truth beside them (tools/sides-seq.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { SCENES, picturesOf, score } from '../../tools/sides-seq.mjs';
import { seenOf } from '../../src/camera.js';
import { createSides } from '../../src/sides.js';

const run = (pics) => { const s = createSides(); return score(pics, (p) => { const seen = seenOf(p.list, p.sides).map((h, i) => ({ ...h, i })); const o = s.step(seen, p.pose, p.now), got = []; if (o.left) got[o.left.i] = 'left'; if (o.right) got[o.right.i] = 'right'; return got; }); };

for (const scene of Object.keys(SCENES)) {
  test(`sides: ${scene}: named right, never swapped`, () => {
    for (let seed = 1; seed <= 8; seed++) {
      const r = run(picturesOf(scene, { seed }));
      assert.equal(r.swaps, 0, `seed ${seed}: swaps`);
      assert.ok(r.wrong <= r.total * 0.02, `seed ${seed}: ${r.wrong} of ${r.total} wrong`);
    }
  });
}

test('sides: harder pictures (names wrong 40%, the body lost 30%, hands lost 10%) still hardly swap', () => {
  let swaps = 0, wrong = 0, total = 0;
  // (a lone hand first seen across the middle with the body lost: named by its side, then put right when the body is
  //  seen: that putting right is a change of name, and is wanted; measured on its own below)
  const putRight = (s) => /first seen|back on the right/.test(s);
  for (const scene of Object.keys(SCENES).filter((s) => !putRight(s))) for (let seed = 1; seed <= 6; seed++) {
    const r = run(picturesOf(scene, { seed, flip: 0.4, poseLost: 0.3, lost: 0.1, wobble: 0.05 })); swaps += r.swaps; wrong += r.wrong; total += r.total;
  }
  // (wrong: mostly two touching hands found as one, which of the two it is cannot be told)
  assert.ok(swaps <= 5, `${swaps} swaps`);   // (in 6600 pictures, more scenes than before: the touching and the found-twice) assert.ok(wrong <= total * 0.04, `${wrong} of ${total} wrong`);
  for (const scene of Object.keys(SCENES).filter(putRight)) {
    let sw = 0, wr = 0, to = 0;
    for (let seed = 1; seed <= 6; seed++) { const r = run(picturesOf(scene, { seed, flip: 0.4, poseLost: 0.3, lost: 0.1, wobble: 0.05 })); sw += r.swaps; wr += r.wrong; to += r.total; }
    assert.ok(sw <= 6, `${scene}: ${sw} changes of name in 6 runs (at most one each: put right)`); assert.ok(wr <= to * 0.1, `${scene}: ${wr} of ${to} wrong`);
  }
});

test('(from the owner) one hand found twice by MediaPipe is one hand: the copy is not made the other hand', () => {
  for (let seed = 1; seed <= 8; seed++) {
    const r = run(picturesOf('one hand, found twice', { seed }));
    assert.equal(r.wrong, 0, `seed ${seed}`);
  }
});

test('sides: the two names never change over in one picture', () => {
  const s = createSides(), mk = (x, said) => ({ palm: { x, y: 0.5 }, pts: [{ x, y: 0.57 }], said, sure: 0.95 });
  const pose = (lx, rx) => { const p = Array.from({ length: 33 }, () => ({ x: 0, y: 0, v: 0 })); p[11] = { x: 0.38, y: 0.45, v: 1 }; p[12] = { x: 0.62, y: 0.45, v: 1 }; p[15] = { x: lx, y: 0.57, v: 1 }; p[16] = { x: rx, y: 0.57, v: 1 }; return p; };
  let o;
  for (let f = 0; f < 10; f++) o = s.step([mk(0.4, 'Right'), mk(0.6, 'Left')], pose(0.4, 0.6), f / 25);
  assert.equal(o.left.palm.x, 0.4);
  // the body suddenly says the other way round (a wrong body picture): kept for SIDE.hold, then believed
  const a = mk(0.4, 'Right'), b = mk(0.6, 'Left');
  o = s.step([a, b], pose(0.6, 0.4), 10 / 25); assert.equal(o.left, a, 'not at once');
  for (let f = 11; f < 22; f++) o = s.step([mk(0.4, 'Right'), mk(0.6, 'Left')], pose(0.6, 0.4), f / 25);
  assert.equal(o.left.palm.x, 0.6, 'after a while, yes');
});

test('sides: with no body ever seen, a lone hand is named by its side and MediaPipe agreeing, then kept', () => {
  const s = createSides(), mk = (x, said) => ({ palm: { x, y: 0.5 }, pts: [{ x, y: 0.57 }], said, sure: 0.9 });
  let o = s.step([mk(0.3, 'Right')], null, 0); assert.ok(o.left, 'on the left, named the left');
  for (let f = 1; f < 30; f++) o = s.step([mk(0.3 + f * 0.015, f % 3 ? 'Right' : 'Left')], null, f / 25);
  assert.ok(o.left && !o.right, 'moved over to the right side, MediaPipe flickering: still the left');
});

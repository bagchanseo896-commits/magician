// PROTOTYPE - NOT FOR PRODUCTION
// walk.js with made-up poses: shoulders swung in turn walk them on, quicker is faster, stopping stands them still
// within about half a second; one shrug or a slow lean does not walk; the head's turn read from the pose.
//   node --test tests/unit
import test from 'node:test';
import assert from 'node:assert/strict';
import { createShoulderWalk, headOfPose, swingOf, WALK } from '../../src/walk.js';

const DT = 1 / 30;
// a seated pose: shoulders 0.3 apart at y 0.7; `lift` raises the left one (as a part of their width)
const pose = (lift = 0, turn = 0) => {
  const p = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
  p[11] = { x: 0.35, y: 0.7 - lift * 0.3, z: 0 }; p[12] = { x: 0.65, y: 0.7, z: 0 };
  p[7] = { x: 0.45, y: 0.4, z: 0 }; p[8] = { x: 0.55, y: 0.4, z: 0 }; p[0] = { x: 0.5 + turn * 0.1, y: 0.42, z: 0 };
  return p;
};
const run = (w, s, f) => { let o, n = 0; for (let t = 0; t < s; t += DT) { o = w.step(DT, f(t)); if (o.stepped) n++; } return { ...o, n }; };

test('shoulders swung in turn walk them forward, a step a swing', () => {
  const w = createShoulderWalk();
  const o = run(w, 3, (t) => pose(0.08 * Math.sin(t * Math.PI * 2 * 0.9)));
  assert.ok(o.forward > 0.4, `forward ${o.forward.toFixed(2)}`);
  assert.ok(o.n >= 4 && o.n <= 6, `${o.n} steps in 3 s at 0.9 swings a second (two steps each)`);
});

test('a quicker rhythm is faster', () => {
  const slow = createShoulderWalk(), fast = createShoulderWalk();
  const a = run(slow, 3, (t) => pose(0.08 * Math.sin(t * Math.PI * 2 * 0.6)));
  const b = run(fast, 3, (t) => pose(0.08 * Math.sin(t * Math.PI * 2 * 1.1)));
  assert.ok(b.forward > a.forward + 0.15, `${a.forward.toFixed(2)} then ${b.forward.toFixed(2)}`);
});

test('stopped, they stand still within about half a second', () => {
  const w = createShoulderWalk();
  run(w, 3, (t) => pose(0.08 * Math.sin(t * Math.PI * 2 * 0.9)));
  const o = run(w, 0.9 + 0.5, () => pose(0));
  assert.equal(o.forward, 0);
});

test('one shrug, a slow lean, or sitting still: no walking', () => {
  const a = createShoulderWalk(); assert.equal(run(a, 3, (t) => pose(t > 1 && t < 1.4 ? 0.12 : 0)).forward, 0, 'one shrug');
  const b = createShoulderWalk(); assert.equal(run(b, 4, (t) => pose(0.1 * Math.min(1, t / 3))).forward, 0, 'a slow lean');
  const c = createShoulderWalk(); assert.equal(run(c, 3, () => pose(0)).forward, 0, 'still');
  const d = createShoulderWalk(); assert.equal(run(d, 3, () => null).forward, 0, 'no one there');
});

test('the swing and the head turn read from a pose', () => {
  assert.ok(swingOf(pose(0.1)) > 0.05);
  assert.ok(headOfPose(pose(0, 1)).yaw > 0.5, 'nose to the right of the ears: turned right');
  assert.ok(Math.abs(headOfPose(pose(0, 0)).yaw) < 1e-9);
});

// MAGICIAN: the arms. `arm` swings the wrists and elbows in turn (left up and on, then the right), shoulders still.
const armPose = (arm = 0, lift = 0) => {
  const p = pose(lift);
  p[15] = { x: 0.33, y: 0.9 - arm * 0.3, z: -arm * 0.2, v: 0.9 }; p[16] = { x: 0.67, y: 0.9, z: 0, v: 0.9 };
  p[13] = { x: 0.34, y: 0.8 - arm * 0.15, z: 0, v: 0.9 }; p[14] = { x: 0.66, y: 0.8, z: 0, v: 0.9 };
  return p;
};

test('arms swung as in walking walk, shoulders still', () => {
  const w = createShoulderWalk();
  const o = run(w, 3, (t) => armPose(0.4 * Math.sin(t * Math.PI * 2 * 0.8)));
  assert.ok(o.forward > 0.6 && o.n >= 3, `forward ${o.forward.toFixed(2)}, ${o.n} steps`);
});

test('arms and shoulders together walk faster than either; one swing is one step', () => {
  const sw = (t) => Math.sin(t * Math.PI * 2 * 0.6);
  const a = run(createShoulderWalk(), 3, (t) => armPose(0, 0.08 * sw(t)));
  const b = run(createShoulderWalk(), 3, (t) => armPose(0.4 * sw(t), 0.08 * sw(t)));
  assert.ok(b.forward > a.forward * 1.15, `${a.forward.toFixed(2)} then ${b.forward.toFixed(2)}`);
  assert.ok(Math.abs(a.n - b.n) <= 1, `steps ${a.n} and ${b.n}: not counted twice`);
});

test('brisk: stopped, they stand quickly', () => {
  const w = createShoulderWalk();
  run(w, 3, (t) => armPose(0.4 * Math.sin(t * Math.PI * 2 * 1.0)));
  assert.equal(run(w, 0.9, () => armPose(0)).forward, 0);
});

test('arms not seen (low visibility): no arm walking', () => {
  const w = createShoulderWalk();
  const o = run(w, 3, (t) => { const p = armPose(0.4 * Math.sin(t * Math.PI * 2 * 0.8)); p[15].v = p[16].v = p[13].v = p[14].v = 0.1; return p; });
  assert.equal(o.forward, 0);
});

// PROTOTYPE - NOT FOR PRODUCTION
// walk.js with made-up poses (MAGICIAN): only big swings of both arms in turn walk; small movements, one arm, both arms
// together, the shoulders, or a hand busy with a gesture do not. Walking keeps on between swings, stops soon after,
// and a quicker rhythm is faster. The head's turn is read from the pose.
//   node --test tests/unit
import test from 'node:test';
import assert from 'node:assert/strict';
import { createShoulderWalk, headOfPose, swingOf } from '../../src/walk.js';

const DT = 1 / 30;
// a seated pose, shoulders 0.3 apart at y 0.6; l and r raise each wrist (as a part of the shoulders' width) and bring it
// forward; lift raises the left shoulder
const pose = ({ l = 0, r = 0, lift = 0, turn = 0, seen = 0.9 } = {}) => {
  const p = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0 }));
  p[11] = { x: 0.35, y: 0.6 - lift * 0.3, z: 0 }; p[12] = { x: 0.65, y: 0.6, z: 0 };
  p[15] = { x: 0.3, y: 0.85 - l * 0.3, z: -l * 0.1, v: seen }; p[16] = { x: 0.7, y: 0.85 - r * 0.3, z: -r * 0.1, v: seen };
  p[13] = { x: 0.32, y: 0.75 - l * 0.15, z: 0, v: seen }; p[14] = { x: 0.68, y: 0.75 - r * 0.15, z: 0, v: seen };
  p[7] = { x: 0.45, y: 0.4, z: 0 }; p[8] = { x: 0.55, y: 0.4, z: 0 }; p[0] = { x: 0.5 + turn * 0.1, y: 0.42, z: 0 };
  return p;
};
const march = (amp, hz) => (t) => { const s = Math.sin(t * Math.PI * 2 * hz); return pose({ l: amp * s, r: -amp * s }); };
const run = (w, s, f, busy = false) => { let o, n = 0, most = 0; for (let t = 0; t < s; t += DT) { o = w.step(DT, f(t), busy); if (o.stepped) n++; most = Math.max(most, o.forward); } return { ...o, n, most }; };

test('big swings of both arms in turn walk, a step a swing', () => {
  const o = run(createShoulderWalk(), 3, march(0.5, 0.8));
  assert.ok(o.forward > 0.4, `forward ${o.forward.toFixed(2)}`);
  assert.ok(o.n >= 3 && o.n <= 5, `${o.n} steps in 3 s at 0.8 swings a second`);
});

test('a quicker rhythm is faster, and the speed is smooth (no jump at a step)', () => {
  const a = run(createShoulderWalk(), 4, march(0.5, 0.6)), b = run(createShoulderWalk(), 4, march(0.5, 1.1));
  assert.ok(b.forward > a.forward + 0.15, `${a.forward.toFixed(2)} then ${b.forward.toFixed(2)}`);
  const w = createShoulderWalk(); run(w, 3, march(0.5, 0.8)); let prev = w.speed, jump = 0;
  for (let t = 3; t < 5; t += DT) { const o = w.step(DT, march(0.5, 0.8)(t)); jump = Math.max(jump, Math.abs(o.forward - prev)); prev = o.forward; }
  assert.ok(jump < 0.06, `largest change in a frame ${jump.toFixed(3)}`);
});

test('starts on the first big swing, keeps on while swinging (even slowly), stops within a third of a second', () => {
  const w = createShoulderWalk(); let first = null, dropped = false;
  for (let t = 0; t < 6; t += DT) { const o = w.step(DT, march(0.5, 0.5)(t)); if (first == null && w.walking) first = t; else if (first != null && !w.walking) dropped = true; }
  assert.ok(first != null && first < 0.6, `started at ${first?.toFixed(2)} s (a half swing at 0.5 a second is 1 s)`);
  assert.ok(!dropped, 'never stopped between slow swings');
  let stoppedAt = null; for (let t = 0; t < 1.5; t += DT) { w.step(DT, pose()); if (stoppedAt == null && !w.walking) stoppedAt = t; }
  assert.ok(stoppedAt != null && stoppedAt < 0.35, `stopped ${stoppedAt?.toFixed(2)} s after the arms went still`);
  assert.equal(run(w, 0.5, () => pose()).forward, 0);
});

test('small swings, one arm, both arms together, the shoulders: no walking', () => {
  assert.equal(run(createShoulderWalk(), 4, march(0.15, 0.9)).most, 0, 'small swings');
  assert.equal(run(createShoulderWalk(), 4, (t) => pose({ l: 0.8 * Math.sin(t * 5) })).most, 0, 'one arm');
  assert.equal(run(createShoulderWalk(), 4, (t) => { const s = 0.6 * Math.sin(t * 5); return pose({ l: s, r: s }); }).most, 0, 'both together (a cast)');
  assert.equal(run(createShoulderWalk(), 4, (t) => pose({ lift: 0.1 * Math.sin(t * 5) })).most, 0, 'shoulders only');
  assert.equal(run(createShoulderWalk(), 4, march(0.5, 0.8), true).most, 0, 'a hand busy with a gesture');
  assert.equal(run(createShoulderWalk(), 4, (t) => march(0.5, 0.8)(t).map((p, i) => (i === 16 ? { ...p, v: 0.1 } : i === 14 ? { ...p, v: 0.1 } : p))).most, 0, 'one arm not seen');
  assert.equal(run(createShoulderWalk(), 3, () => null).most, 0, 'no one there');
});

test('the shoulders\' swing and the head turn read from a pose', () => {
  assert.ok(swingOf(pose({ lift: 0.1 })) > 0.05);
  assert.ok(headOfPose(pose({ turn: 1 })).yaw > 0.5);
  assert.ok(Math.abs(headOfPose(pose()).yaw) < 1e-9);
});

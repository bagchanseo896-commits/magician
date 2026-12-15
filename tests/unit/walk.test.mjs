// PROTOTYPE - NOT FOR PRODUCTION
// walk.js with made-up poses (MAGICIAN): only big swings of both arms in turn walk, and each step walks one stride of
// ground and no more. Never walking: small movements, one arm raised (held, or up and down), both arms together, the
// shoulders or the whole body swaying, a shaking picture, an arm guessed at the edge or not seen, a hand busy with a
// gesture. The body found slowly (7 times a second) needs one swing more. The head's turn is read from the pose.
//   node --test tests/unit
import test from 'node:test';
import assert from 'node:assert/strict';
import { createShoulderWalk, headOfPose, swingOf, WALK } from '../../src/walk.js';

const DT = 1 / 60;
// a seated pose, shoulders 0.3 apart at y 0.6; l and r raise each wrist (as a part of the shoulders' width) and bring it
// forward; lift raises the left shoulder; dy moves the whole body down
const pose = ({ l = 0, r = 0, lift = 0, turn = 0, seen = 0.9, dy = 0, lseen = seen, rseen = seen } = {}) => {
  const p = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5 + dy, z: 0, v: 0.9 }));
  p[11] = { x: 0.35, y: 0.6 - lift * 0.3 + dy, z: 0, v: 0.9 }; p[12] = { x: 0.65, y: 0.6 + dy, z: 0, v: 0.9 };
  p[15] = { x: 0.3, y: 0.75 - l * 0.3 + dy, z: -l * 0.1, v: lseen }; p[16] = { x: 0.7, y: 0.75 - r * 0.3 + dy, z: -r * 0.1, v: rseen };
  p[13] = { x: 0.32, y: 0.7 - l * 0.15 + dy, z: 0, v: lseen }; p[14] = { x: 0.68, y: 0.7 - r * 0.15 + dy, z: 0, v: rseen };
  p[7] = { x: 0.45, y: 0.4, z: 0 }; p[8] = { x: 0.55, y: 0.4, z: 0 }; p[0] = { x: 0.5 + turn * 0.1, y: 0.42, z: 0 };
  return p;
};
const march = (amp, hz) => (t) => { const s = Math.sin(t * Math.PI * 2 * hz); return pose({ l: amp * s, r: -amp * s }); };
// the body found `hz` times a second: the same pose object between (as the game gives it)
const every = (hz, f) => { let at = -1, p = null; return (t) => { const k = Math.floor(t * hz); if (k !== at) { at = k; p = f(t); } return p; }; };
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - 0.5; };
const shake = (f, a) => (t) => f(t).map((p) => ({ ...p, x: p.x + rnd() * a, y: p.y + rnd() * a }));
const run = (w, s, f, busy = false) => { let n = 0, most = 0, m = 0, granted = 0; for (let t = 0; t < s; t += DT) { const o = w.step(DT, f(t), busy); if (o.stepped) { n++; if (w.walking) granted++; } most = Math.max(most, o.forward); m += o.forward * WALK.body * DT; } return { n, most, m, granted, forward: w.speed }; };

test('big swings of both arms in turn walk, starting on the second swing over', () => {
  const w = createShoulderWalk(); let first = null;
  for (let t = 0; t < 3; t += DT) { w.step(DT, every(30, march(0.5, 0.8))(t)); if (first == null && w.walking) first = t; }
  assert.ok(first != null && first < 1.4, `started at ${first?.toFixed(2)} s`);
});

test('each step walks one stride (0.7 m), and when the arms stop they stand: no coasting on', () => {
  const w = createShoulderWalk(), f = every(30, march(0.5, 0.8));
  const o = run(w, 4, f);
  const after = run(w, 2, every(30, () => pose()));
  const total = o.m + after.m, want = o.granted * WALK.stride;
  assert.ok(o.granted >= 4, `${o.granted} steps walked`);
  assert.ok(Math.abs(total - want) < want * 0.1, `${total.toFixed(2)} m for ${o.granted} steps (want ${want.toFixed(2)})`);
  assert.ok(after.m <= WALK.stride * 1.5 + 1e-6, `${after.m.toFixed(2)} m after the arms stopped`);
  assert.equal(w.speed, 0, 'standing');
  const pace = o.m / 4; assert.ok(pace < 1.7, `pace ${pace.toFixed(2)} m/s`);
});

test('the body found slowly (7 a second) still walks, one swing later', () => {
  const w = createShoulderWalk(); let first = null;
  for (let t = 0; t < 4; t += DT) { w.step(DT, every(7, march(0.5, 0.8))(t)); if (first == null && w.walking) first = t; }
  assert.ok(first != null && first < 2.4, `started at ${first?.toFixed(2)} s`);
});

test('an arm lost for a moment at the bottom of each big swing still walks', () => {
  const low = (t) => march(0.6, 0.8)(t).map((p, i) => ((i === 15 || i === 16) && p.y > 0.9 ? { ...p, v: 0.2 } : p));
  const o = run(createShoulderWalk(), 4, every(20, low));
  assert.ok(o.m > 1.4, `walked ${o.m.toFixed(2)} m`);
});

test('nothing else walks', () => {
  const no = (name, f, s = 6) => assert.equal(run(createShoulderWalk(), s, every(20, f)).most, 0, name);
  no('sitting still', () => pose());
  no('small swings', march(0.15, 0.9));
  no('one arm raised and held', (t) => pose({ l: t > 1 ? 1 : 0 }));
  no('one arm up and down, again and again', (t) => pose({ l: 0.9 * Math.sin(t * 5) }));
  no('one arm up and down while the other shakes a little', (t) => pose({ l: 0.9 * Math.sin(t * 5), r: 0.08 * Math.sin(t * 13) }));
  no('both together (a cast)', (t) => { const s = 0.6 * Math.sin(t * 5); return pose({ l: s, r: s }); });
  no('the shoulders', (t) => pose({ lift: 0.1 * Math.sin(t * 5) }));
  no('the whole body swaying', (t) => pose({ dy: 0.05 * Math.sin(t * 6) }));
  no('a shaking picture', shake(() => pose(), 0.03));
  no('typing (small, quick, out of turn)', (t) => pose({ l: 0.12 * Math.sin(t * 17), r: 0.1 * Math.sin(t * 23 + 1) }));
  no('one arm not seen', (t) => ({ ...march(0.5, 0.8)(t) }).map ? march(0.5, 0.8)(t).map((p, i) => (i === 16 || i === 14 ? { ...p, v: 0.4 } : p)) : null);
  no('an arm guessed at the bottom edge', (t) => march(0.5, 0.8)(t).map((p, i) => (i === 16 ? { ...p, y: 0.96 } : p)));
  no('no one there', () => null);
  assert.equal(run(createShoulderWalk(), 6, every(20, march(0.5, 0.8)), true).most, 0, 'a hand busy with a gesture');
});

test('the shoulders\' swing and the head turn read from a pose', () => {
  assert.ok(swingOf(pose({ lift: 0.1 })) > 0.05);
  assert.ok(headOfPose(pose({ turn: 1 })).yaw > 0.5);
  assert.ok(Math.abs(headOfPose(pose()).yaw) < 1e-9);
});

// (MAGICIAN, from the owner: walking is with the hands open; fists are the wheel)
import { openOf } from '../../src/walk.js';
test('the same swings with the hands closed into fists: never a step; open: walking', () => {
  const swing = (open) => { const w = createShoulderWalk(), f = every(30, march(0.6, 0.8)); let n = 0; for (let t = 0; t < 4; t += DT) if (w.step(DT, f(t), false, open).stepped) n++; return { n, walking: w.walking }; };
  assert.equal(swing(false).n, 0, 'fists');
  assert.equal(swing(true).walking, true, 'open');
});
test('the hands said open: none a fist, one open; none seen: as before; pointing or pinching: not', () => {
  const H = (shape) => ({ shape });
  assert.equal(openOf({ left: H('open'), right: H('other') }), true);
  assert.equal(openOf({ left: H('open'), right: H('fist') }), false);
  assert.equal(openOf({ left: null, right: null }, true), true);
  assert.equal(openOf({ left: null, right: null }, false), false);
  assert.equal(openOf({ left: H('other'), right: null }, true), true);
  assert.equal(openOf({ left: H('point'), right: null }, true), false);
});
test('one arm seen well and the other half seen: still walks; one arm alone swung, the other half seen still: never', () => {
  const half = (t) => { const s = Math.sin(t * Math.PI * 2 * 0.8); return pose({ l: 0.6 * s, r: -0.6 * s, rseen: 0.5 }); };
  const w = createShoulderWalk(); for (let t = 0; t < 4; t += DT) w.step(DT, every(30, half)(t));
  assert.equal(w.walking, true, 'half seen');
  const one = (t) => pose({ l: 0.8 * Math.sin(t * Math.PI * 2 * 0.8), r: 0, rseen: 0.5 });
  const w2 = createShoulderWalk(); let n = 0; for (let t = 0; t < 5; t += DT) if (w2.step(DT, every(30, one)(t)).stepped) n++;
  assert.equal(n, 0, 'one arm');
});

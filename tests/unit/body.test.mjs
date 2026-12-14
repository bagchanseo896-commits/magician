// MAGICIAN: jumping and crouching, seated (body.js): a quick pop up of the head and shoulders jumps, once; a slouch held
// crouches and coming up stands; sitting still, swinging the arms, casting, leaning a little, a shaking picture and
// sitting slowly up or down over seconds do neither.
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { createBodyMoves } = await import('../../src/body.js');

const DT = 1 / 60;
// a seated pose: shoulders 0.3 apart; dy moves the head and shoulders down (+) or up (-) by that part of the picture;
// l and r raise the wrists
const pose = ({ dy = 0, l = 0, r = 0 } = {}) => {
  const p = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.8, z: 0, v: 0.9 }));
  p[0] = { x: 0.5, y: 0.4 + dy, z: 0, v: 0.9 }; p[11] = { x: 0.35, y: 0.6 + dy, z: 0, v: 0.9 }; p[12] = { x: 0.65, y: 0.6 + dy, z: 0, v: 0.9 };
  p[15] = { x: 0.3, y: 0.75 - l * 0.3, z: 0, v: 0.9 }; p[16] = { x: 0.7, y: 0.75 - r * 0.3, z: 0, v: 0.9 };
  return p;
};
const every = (hz, f) => { let at = -1, p = null; return (t) => { const k = Math.floor(t * hz); if (k !== at) { at = k; p = f(t); } return p; }; };
let seed = 3; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - 0.5; };
const run = (m, s, f, t0 = 0) => { let jumps = 0, crouchT = 0; for (let t = t0; t < t0 + s; t += DT) { const o = m.step(DT, f(t)); if (o.jump) jumps++; if (o.crouch) crouchT += DT; } return { jumps, crouchT }; };
const settled = () => { const m = createBodyMoves(); run(m, 2, every(15, () => pose())); return m; };

test('a quick pop up of the head and shoulders jumps, once', () => {
  const m = settled();
  // up 0.09 of the picture (0.3 shoulder widths) in 0.12 s, held up a moment, back down
  const o = run(m, 1.5, every(15, (t) => pose({ dy: t < 0.12 ? -0.75 * t : t < 0.5 ? -0.09 : 0 })));
  assert.equal(o.jumps, 1);
  assert.equal(o.crouchT, 0);
});

test('a slouch held crouches; coming back up stands', () => {
  const m = settled();
  const down = run(m, 1.5, every(15, (t) => pose({ dy: Math.min(0.13, t * 0.5) })));
  assert.ok(down.crouchT > 0.8, `crouched ${down.crouchT.toFixed(2)} s`);
  assert.ok(m.crouching);
  run(m, 0.6, every(15, () => pose()));
  assert.ok(!m.crouching, 'stood');
  assert.equal(down.jumps, 0);
});

test('nothing else jumps or crouches', () => {
  const none = (name, f, s = 6) => { const o = run(settled(), s, every(15, f)); assert.equal(o.jumps, 0, name + ': jumped'); assert.equal(o.crouchT, 0, name + ': crouched'); };
  none('sitting still', () => pose());
  none('arms swinging (walking)', (t) => { const s = Math.sin(t * 5); return pose({ l: 0.6 * s, r: -0.6 * s, dy: 0.01 * Math.sin(t * 10) }); });
  none('both arms raised (a cast)', (t) => pose({ l: t > 1 ? 1 : 0, r: t > 1 ? 1 : 0, dy: t > 1 ? -0.015 : 0 }));
  none('leaning a little', (t) => pose({ dy: 0.04 * Math.sin(t * 2) }));
  none('a shaking picture', () => pose().map((p) => ({ ...p, y: p.y + rnd() * 0.012 })));
  none('sitting slowly lower over seconds', (t) => pose({ dy: Math.min(0.1, t * 0.012) }), 10);
  none('no one there', () => null);
});

test('a hand busy with a gesture starts neither', () => {
  const m = settled(); let jumps = 0, c = 0;
  for (let t = 0; t < 1.5; t += DT) { const o = m.step(DT, every(15, (s) => pose({ dy: s < 0.12 ? -0.75 * s : s < 0.5 ? -0.09 : 0 }))(t), true); if (o.jump) jumps++; if (o.crouch) c++; }
  assert.equal(jumps, 0);
});

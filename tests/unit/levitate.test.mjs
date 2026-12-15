// MAGICIAN: levitation (levitate.js): palms read up, down or neither (for either hand); both palms up held a moment
// floats, raised lifts, lowered brings down, turned over sinks after a moment (not at once); both palms down pressed
// low crouches; fists, one hand, hands at different heights, a hand busy elsewhere do nothing; a flicker of a palm
// does not drop it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { palmUp, createLevitate, easeHeight, LEVITATE } = await import('../../src/levitate.js');

/** a hand: the player's side, which way its palm faces, its height (0 top..1 bottom of the picture), its shape */
function hand(side, face, y = 0.5, shape = 'open') {
  const x = side === 'right' ? 0.7 : 0.3, s = side === 'right' ? 1 : -1;
  const w = { x, y, z: 0 };
  const off = face === 'up' ? [[0.05 * s, 0, -0.08], [-0.05 * s, 0, -0.08]]
    : face === 'down' ? [[-0.05 * s, 0, -0.08], [0.05 * s, 0, -0.08]]
    : [[-0.03 * s, -0.08, 0], [0.03 * s, -0.08, 0]];   // to the camera, fingers up
  const a = { x: x + off[0][0], y: y + off[0][1], z: off[0][2] }, b = { x: x + off[1][0], y: y + off[1][1], z: off[1][2] };
  const pts = Array.from({ length: 21 }, () => ({ ...w }));
  pts[5] = a; pts[17] = b; pts[9] = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: a.z };
  return { shape, pts, palm: { x, y } };
}
const run = (lev, frame, s, busy = false, now = 0) => { let o; for (let t = 0; t < s; t += 1 / 30) o = lev.step(1 / 30, frame, busy, now); return o; };

test('which way a palm faces, either hand', () => {
  for (const side of ['left', 'right']) {
    assert.ok(palmUp(hand(side, 'up').pts, side) > 0.9, side + ' up');
    assert.ok(palmUp(hand(side, 'down').pts, side) < -0.9, side + ' down');
    assert.ok(Math.abs(palmUp(hand(side, 'cam').pts, side)) < 0.2, side + ' to the camera');
  }
  assert.equal(palmUp(hand('right', 'up').pts.map(({ x, y }) => ({ x, y })), 'right'), null, 'no depth: nothing said');
});

test('both palms up, held: floats; raised lifts; lowered comes down; turned: sinks after a moment', () => {
  const lev = createLevitate();
  assert.equal(run(lev, { left: hand('left', 'up', 0.6), right: hand('right', 'up', 0.6) }, 0.1).floating, false, 'not at once');
  assert.equal(run(lev, { left: hand('left', 'up', 0.6), right: hand('right', 'up', 0.6) }, 0.3).floating, true);
  const hi = run(lev, { left: hand('left', 'up', 0.4), right: hand('right', 'up', 0.4) }, 0.2);
  assert.ok(Math.abs(hi.target - 0.2 * LEVITATE.gain) < 0.01, 'raised 0.2 of the picture: ' + hi.target);
  assert.ok(run(lev, { left: hand('left', 'up', 0.1), right: hand('right', 'up', 0.1) }, 0.2).target <= LEVITATE.max, 'no higher than the top');
  const lower = run(lev, { left: hand('left', 'up', 0.3), right: hand('right', 'up', 0.3) }, 0.2).target;
  assert.ok(lower < LEVITATE.max && lower > 0, 'lowered: lower ' + lower);
  const turned = { left: hand('left', 'cam', 0.3), right: hand('right', 'cam', 0.3) };
  assert.equal(run(lev, turned, 0.2).floating, true, 'a moment turned: still up');
  assert.equal(run(lev, turned, 0.4).floating, false, 'turned for longer: lets go');
  assert.equal(lev.target, 0);
});

test('a palm flickering for a frame does not drop it', () => {
  const lev = createLevitate(), up = { left: hand('left', 'up', 0.5), right: hand('right', 'up', 0.5) };
  run(lev, up, 0.4);
  for (let i = 0; i < 10; i++) { lev.step(1 / 30, { left: hand('left', 'cam', 0.5), right: up.right }); run(lev, up, 0.1); }
  assert.equal(lev.floating, true);
});

test('both palms down pressed low: crouch; high, or one hand, or up: not; kept until both palms are up and raised', () => {
  const lev = createLevitate();
  assert.equal(run(lev, { left: hand('left', 'down', 0.4), right: hand('right', 'down', 0.4) }, 0.5).crouch, false, 'not low enough');
  assert.equal(run(lev, { left: hand('left', 'down', 0.75), right: hand('right', 'down', 0.75) }, 0.3).crouch, true);
  assert.equal(lev.handsBusy, true, 'pressing');
  // (from the owner: it stays crouched, the hands raised palms down, put away, or anything else)
  assert.equal(run(lev, { left: hand('left', 'down', 0.4), right: hand('right', 'down', 0.4) }, 0.6).crouch, true, 'hands up, palms down: still crouched');
  assert.equal(run(lev, { left: null, right: null }, 2).crouch, true, 'hands gone: still crouched');
  assert.equal(lev.handsBusy, false, 'the hands are free meanwhile');
  assert.equal(run(lev, { left: hand('left', 'up', 0.7), right: hand('right', 'up', 0.7) }, 0.5).crouch, true, 'palms up but low: still crouched');
  const o = run(lev, { left: hand('left', 'up', 0.35), right: hand('right', 'up', 0.35) }, 0.2);
  assert.equal(o.crouch, false, 'palms up, raised: stands');
  assert.equal(o.floating, false, 'and only stands');
  assert.equal(run(lev, { left: hand('left', 'up', 0.35), right: hand('right', 'up', 0.35) }, 0.4).floating, false, 'not floating yet');
  assert.equal(run(lev, { left: hand('left', 'up', 0.35), right: hand('right', 'up', 0.35) }, 0.6).floating, true, 'held on: floats');
  const pose = []; pose[11] = { x: 0.4, y: 0.3 }; pose[12] = { x: 0.6, y: 0.3 };
  assert.equal(run(createLevitate(), { left: hand('left', 'down', 0.5), right: hand('right', 'down', 0.5), pose }, 0.3).crouch, true, 'below the chest, the body seen');
});

test('nothing: fists (the wheel), one hand, hands apart in height, palms to the camera, a hand busy', () => {
  const none = (frame, busy = false) => { const o = run(createLevitate(), frame, 1, busy); return !o.floating && !o.crouch; };
  assert.ok(none({ left: hand('left', 'up', 0.5, 'fist'), right: hand('right', 'up', 0.5, 'fist') }), 'fists');
  assert.ok(none({ left: null, right: hand('right', 'up', 0.5) }), 'one hand');
  assert.ok(none({ left: hand('left', 'up', 0.3), right: hand('right', 'up', 0.7) }), 'apart in height');
  assert.ok(none({ left: hand('left', 'cam', 0.5), right: hand('right', 'cam', 0.5) }), 'palms to the camera');
  assert.ok(none({ left: hand('left', 'up', 0.5), right: hand('right', 'up', 0.5, 'point') }), 'a finger pointing (a stroke)');
  assert.ok(none({ left: hand('left', 'up', 0.5), right: hand('right', 'up', 0.5) }, true), 'busy (walking, the water, a stroke)');
  assert.ok(none({ left: hand('left', 'down', 0.8), right: hand('right', 'up', 0.8) }), 'one up, one down');
});

test('the height eases to where it is asked, without going past', () => {
  let h = 0, v = 0, top = 0;
  for (let i = 0; i < 180; i++) { [h, v] = easeHeight(h, v, 2, 1 / 60); top = Math.max(top, h); }
  assert.ok(Math.abs(h - 2) < 0.05 && top < 2.01, h + ' ' + top);
  for (let i = 0; i < 240; i++) [h, v] = easeHeight(h, v, 0, 1 / 60);
  assert.ok(h < 0.02 && h >= 0);
});

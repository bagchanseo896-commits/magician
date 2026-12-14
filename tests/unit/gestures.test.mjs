// MAGICIAN: one gesture for each thing. Each gesture, made up as the camera would give it (hands and body), is played
// through every detector together, as the game wires them (main.js): the wheel and the page (hands.js / pageflip.js),
// levitation and the crouch (levitate.js), walking (walk.js). Only its own thing may happen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.location ??= new URL('http://localhost/');
const { createHands } = await import('../../src/hands.js');
const { createLevitate } = await import('../../src/levitate.js');
const { createShoulderWalk } = await import('../../src/walk.js');

const DT = 1 / 30;
// a hand: side, shape, where, which way the palm faces (with depth, as MediaPipe gives it), pinch
function hand(side, shape, x, y, face = 'cam', pinch = 0.9) {
  const s = side === 'right' ? 1 : -1, w = { x, y, z: 0 };
  const off = face === 'up' ? [[0.05 * s, 0, -0.08], [-0.05 * s, 0, -0.08]] : face === 'down' ? [[-0.05 * s, 0, -0.08], [0.05 * s, 0, -0.08]] : [[-0.03 * s, -0.08, 0], [0.03 * s, -0.08, 0]];
  const pts = Array.from({ length: 21 }, () => ({ ...w }));
  pts[5] = { x: x + off[0][0], y: y + off[0][1], z: off[0][2] }; pts[17] = { x: x + off[1][0], y: y + off[1][1], z: off[1][2] }; pts[9] = { x, y: y - 0.04, z: -0.04 };
  return { shape, palm: { x, y }, tip: { x, y: y - 0.08 }, pts, pinch };
}
// the body: arms (wrists) up by l, r (0 at rest), shoulders steady
function body(l = 0, r = 0) {
  const p = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, v: 0.9 }));
  p[0] = { x: 0.5, y: 0.42, z: 0, v: 0.9 }; p[11] = { x: 0.35, y: 0.6, z: 0, v: 0.9 }; p[12] = { x: 0.65, y: 0.6, z: 0, v: 0.9 };
  p[13] = { x: 0.32, y: 0.7 - l * 0.15, z: 0, v: 0.9 }; p[14] = { x: 0.68, y: 0.7 - r * 0.15, z: 0, v: 0.9 };
  p[15] = { x: 0.3, y: 0.75 - l * 0.3, z: 0, v: 0.9 }; p[16] = { x: 0.7, y: 0.75 - r * 0.3, z: 0, v: 0.9 };
  p[7] = { x: 0.45, y: 0.4, z: 0 }; p[8] = { x: 0.55, y: 0.4, z: 0 };
  return p;
}
/** Plays frames (t => { left, right, pose }) for s seconds through all of them; says what happened. */
function through(frames, s = 3) {
  const hands = createHands({ camera: { fov: 70, aspect: 16 / 9 } }), lev = createLevitate(), walk = createShoulderWalk();
  const seen = new Set();
  let pose = null;
  for (let t = 0; t < s; t += DT) {
    const f = frames(t);
    if (f.pose !== undefined) pose = f.pose;
    hands.noPages = lev.mode !== 'none';
    hands.use({ name: 't', read: () => ({ left: f.left ?? null, right: f.right ?? null, pose }) });
    const inp = { move: { x: 0, y: 0 }, look: { x: 0, y: 0 }, cast: false };
    hands.apply(inp, DT);
    const busy = hands.stage !== 'idle' || hands.palmOn || hands.paging;
    const wo = walk.step(DT, pose, busy || lev.mode === 'float' || lev.mode === 'crouch');
    const walking = wo.forward > 0 || (walk.streak ?? 0) > 0;
    const lo = lev.step(DT, { left: f.left ?? null, right: f.right ?? null, pose }, busy || walking, 0);
    if (Math.abs(hands.palmLook ?? 0) > 1e-4) seen.add('turn');
    if (hands.flip) seen.add('page');
    if (lo.floating) seen.add('float');
    if (lo.crouch) seen.add('crouch');
    if (wo.forward > 0) seen.add('walk');
  }
  return [...seen].sort();
}
const still = body();

const GESTURES = {
  // both fists up, the line between them turned
  turn: (t) => { const a = Math.min(0.4, t * 0.4); return { left: hand('left', 'fist', 0.4, 0.45 - a * 0.2), right: hand('right', 'fist', 0.6, 0.45 + a * 0.2), pose: still }; },
  // the left pinch dragged across, let go
  page: (t) => ({ left: t < 1.2 ? hand('left', 'open', 0.45 - Math.min(0.2, Math.max(0, t - 0.3) * 0.25), 0.5, 'cam', 0.1) : hand('left', 'open', 0.25, 0.5, 'cam', 0.9), right: null, pose: still }),
  // both palms up, raised
  float: (t) => { const y = 0.6 - Math.min(0.2, t * 0.1); return { left: hand('left', 'open', 0.35, y, 'up'), right: hand('right', 'open', 0.65, y, 'up'), pose: body(0.5, 0.5) }; },
  // both palms down, low
  crouch: () => ({ left: hand('left', 'open', 0.35, 0.82, 'down'), right: hand('right', 'open', 0.65, 0.82, 'down'), pose: still }),
  // arms swung big in turn, no hands seen
  walk: (t) => { const s = Math.sin(t * Math.PI * 2 * 0.9) * 0.6; return { left: null, right: null, pose: body(s, -s) }; },
};

for (const [name, frames] of Object.entries(GESTURES)) {
  test(`${name}: only ${name}`, () => assert.deepEqual(through(frames), [name]));
}
test('nothing: open hands to the camera, resting; a pointing finger; one fist', () => {
  assert.deepEqual(through(() => ({ left: hand('left', 'open', 0.35, 0.5), right: hand('right', 'open', 0.65, 0.5), pose: still })), []);
  assert.deepEqual(through(() => ({ left: null, right: hand('right', 'point', 0.6, 0.4), pose: still })), []);
  assert.deepEqual(through(() => ({ left: hand('left', 'fist', 0.4, 0.45), right: null, pose: still })), []);
});

// PROTOTYPE - NOT FOR PRODUCTION
// handpose.js: a hand's shape made sound. A made-up right hand (21 points as the tracking gives them, at 30 pictures a
// second) moving and opening and closing; wrong pictures put in (a finger swapped, the hand squashed, mirrored, its
// size jumping); the largest change from one picture to the next, before and after.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHandPose, createHandPoses } from '../../src/handpose.js';

const IX = 4 / 3;
// a hand: palm facing the camera, fingers up; curl 0 open .. 1 fist; at (x, y) in the picture, size s (palm length)
function handAt(x, y, s, curl, turn = 0, which = 'all') {
  const P = [];
  const c = Math.cos(turn), sn = Math.sin(turn);
  const put = (lx, ly, lz) => P.push({ x: x + ((lx * c - ly * sn) * s) / IX, y: y + (lx * sn + ly * c) * s, z: (lz * s) / IX });
  put(0, 0, 0);
  // thumb: out to the side, curling across the palm
  const tc = curl; let tx = 0.25, ty = -0.2, tz = -0.05; put(tx, ty, tz);
  for (let j = 0; j < 3; j++) { tx += 0.18 * (1 - 0.8 * tc) ; ty -= 0.12 + 0.06 * tc; tz -= 0.08 * tc; put(tx, ty, tz); }
  const bx = [0.2, 0, -0.18, -0.34], lens = [[0.42, 0.25, 0.2], [0.46, 0.28, 0.22], [0.43, 0.26, 0.21], [0.35, 0.2, 0.18]], by = [-0.95, -1, -0.95, -0.85];
  for (let f = 0; f < 4; f++) {
    const cf = which === 'point' ? (f === 0 ? 0 : 1) : curl;
    let px = bx[f], py = by[f], pz = 0; put(px, py, pz);
    let ang = 0;
    for (let j = 0; j < 3; j++) { ang += cf * [1.3, 1.5, 1.1][j]; py -= Math.cos(ang) * lens[f][j]; pz -= Math.sin(ang) * lens[f][j]; put(px, py, pz); }
  }
  return P;
}
const jumpOf = (a, b) => { let m = 0; const L = Math.hypot((a[9].x - a[0].x) * IX, a[9].y - a[0].y); for (let i = 0; i < 21; i++) m = Math.max(m, Math.hypot((a[i].x - b[i].x) * IX, a[i].y - b[i].y, (a[i].z - b[i].z) * IX) / L); return m; };
const run = (glitch) => {
  const hp = createHandPose(); let prevIn = null, prevOut = null, maxIn = 0, maxOut = 0, shapes = [];
  for (let i = 0; i < 150; i++) {
    const t = i / 30, curl = 0.5 - 0.5 * Math.cos(t * 1.2);
    let P = handAt(0.5 + 0.1 * Math.sin(t), 0.6, 0.18 + 0.01 * Math.sin(t * 2), curl, 0.2 * Math.sin(t * 0.8));
    const bad = glitch && i % 25 === 12;
    if (bad) P = glitch(P);
    const r = hp.step(P, t, IX);
    if (i > 10 && prevIn) { maxIn = Math.max(maxIn, jumpOf(prevIn, P)); maxOut = Math.max(maxOut, jumpOf(prevOut, r.pts)); }
    prevIn = P; prevOut = r.pts; shapes.push(r.shape);
  }
  return { maxIn, maxOut, shapes };
};

test('a clean hand: taken as it is (the shape follows; no more than a little smoothing)', () => {
  const r = run(null);
  assert.ok(r.maxOut < r.maxIn * 1.3 + 0.05, `out ${r.maxOut.toFixed(2)} in ${r.maxIn.toFixed(2)}`);
});

for (const [name, g] of [
  ['a finger swapped', (P) => { const Q = P.map((p) => ({ ...p })); for (let j = 0; j < 4; j++) [Q[5 + j], Q[13 + j]] = [P[13 + j], P[5 + j]]; return Q; }],
  ['the hand squashed', (P) => P.map((p) => ({ x: P[0].x + (p.x - P[0].x) * 0.3, y: P[0].y + (p.y - P[0].y) * 0.3, z: p.z }))],
  ['the hand mirrored', (P) => { const cx = (P[0].x + P[9].x) / 2; return P.map((p) => ({ ...p, x: 2 * cx - p.x })); }],
  ['its size jumping', (P) => { const c = P[9]; return P.map((p) => ({ x: c.x + (p.x - c.x) * 1.7, y: c.y + (p.y - c.y) * 1.7, z: p.z * 1.7 })); }],
  ['a finger bent backward', (P) => { const Q = P.map((p) => ({ ...p })); for (let j = 6; j <= 8; j++) Q[j] = { ...Q[j], z: -Q[j].z + 0.08 * (j - 5) }; return Q; }],
]) {
  test(`a wrong picture now and then (${name}): the hand drawn does not jump with it`, () => {
    const clean = run(null), r = run(g);
    if (process.env.HPLOG) console.log(`${name}: biggest change a picture (palm lengths): tracking ${r.maxIn.toFixed(2)}, drawn ${r.maxOut.toFixed(2)} (clean hand ${clean.maxOut.toFixed(2)})`);
    assert.ok(r.maxOut < Math.max(0.35, clean.maxOut * 2.2), `${name}: out ${r.maxOut.toFixed(2)} (in ${r.maxIn.toFixed(2)}, clean ${clean.maxOut.toFixed(2)})`);
    assert.ok(r.maxOut < r.maxIn * 0.6, `${name}: out ${r.maxOut.toFixed(2)} vs in ${r.maxIn.toFixed(2)}`);
  });
}

test('the shape from the cleaned angles: open, fist, point; no flicker in a held shape', () => {
  const hp = createHandPose(); let s;
  for (let i = 0; i < 30; i++) s = hp.step(handAt(0.5, 0.6, 0.18, 0), i / 30, IX).shape;
  assert.equal(s, 'open');
  for (let i = 30; i < 60; i++) s = hp.step(handAt(0.5, 0.6, 0.18, 1), i / 30, IX).shape;
  assert.equal(s, 'fist');
  for (let i = 60; i < 90; i++) s = hp.step(handAt(0.5, 0.6, 0.18, 1, 0, 'point'), i / 30, IX).shape;
  assert.equal(s, 'point');
  // half closed, with noise: it does not flip back and forth
  let flips = 0, prev = null;
  for (let i = 90; i < 180; i++) { const P = handAt(0.5, 0.6, 0.18, 0.55 + 0.03 * Math.sin(i * 1.7)).map((p) => ({ x: p.x + (Math.random() - 0.5) * 0.002, y: p.y + (Math.random() - 0.5) * 0.002, z: p.z })); s = hp.step(P, i / 30, IX).shape; if (prev && s !== prev) flips++; prev = s; }
  assert.ok(flips <= 1, `flips ${flips}`);
});

test('kept through a missed picture: the same shape, only moved; back after: blended, not snapped', () => {
  const hp = createHandPose();
  let r; for (let i = 0; i < 30; i++) r = hp.step(handAt(0.5, 0.6, 0.18, 0), i / 30, IX);
  const before = r.pts;
  const k = hp.step(handAt(0.55, 0.6, 0.18, 1), 1.0, IX, true);   // (a kept picture: its shape is the keeper's guess)
  const d = (k.pts[0].x - before[0].x);
  for (let i = 0; i < 21; i++) { assert.ok(Math.abs(k.pts[i].x - before[i].x - d) < 1e-9 && Math.abs(k.pts[i].y - before[i].y) < 0.02, 'moved only'); }
  hp.lost();
  const back = hp.step(handAt(0.55, 0.6, 0.18, 1), 1.2, IX);
  assert.ok(jumpOf(k.pts, back.pts) < 0.6, `back: ${jumpOf(k.pts, back.pts).toFixed(2)}`);
});

test('both hands, as the game reads them; quick (both, a picture)', () => {
  const H = createHandPoses();
  const t0 = performance.now();
  for (let i = 0; i < 600; i++) { const t = i / 30; H.step({ left: { pts: handAt(0.3, 0.6, 0.18, 0.3), shape: 'other', palm: {}, tip: {} }, right: { pts: handAt(0.7, 0.6, 0.18, 0.7), shape: 'other', palm: {}, tip: {} } }, t, IX); }
  const per = (performance.now() - t0) / 600;
  assert.ok(per < 0.5, `${per.toFixed(3)} ms a picture`);
});

test('a hand closed quickly (open in one picture, a fist in the next): taken at once, not held as a jump', () => {
  const hp = createHandPose(); let r;
  for (let i = 0; i < 30; i++) r = hp.step(handAt(0.5, 0.6, 0.18, 0), i / 30, IX);
  r = hp.step(handAt(0.5, 0.6, 0.18, 1), 1, IX);
  assert.equal(r.glitch, false);
  r = hp.step(handAt(0.5, 0.6, 0.18, 1), 1 + 1 / 30, IX);
  assert.equal(r.shape, 'fist');
});

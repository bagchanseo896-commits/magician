// MAGICIAN: the hands in the world (reach.js): put where they are seen, at arm's length, further when reached out; a
// hand touches only what it is in (the water under its surface, the grass, a trunk), never what is far off; the eye
// leans down only with a hand low and something to reach just ahead.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
const { handInWorld, contactOf, leanWanted, REACH } = await import('../../src/reach.js');

const cam = (y = 1.66, pitch = 0, z = 0) => { const c = new THREE.PerspectiveCamera(62, 16 / 9, 0.12, 100); c.position.set(0, y, z); c.rotation.order = 'YXZ'; c.rotation.set(-pitch, Math.PI, 0); c.updateMatrixWorld(true); return c; };
// a flat open hand at (x, y) in the picture, palm length s (of the picture's height)
const hand = (x, y, s = 0.15, shape = 'open') => {
  const pts = Array.from({ length: 21 }, (_, i) => ({ x, y: y + s * 0.5 - (i === 0 ? 0 : s * (0.8 + (i % 4) * 0.25)), z: 0 }));
  pts[0] = { x, y: y + s * 0.5, z: 0 }; pts[9] = { x, y: y - s * 0.5, z: 0 };
  return { shape, pts, palm: { x, y } };
};
const P = () => Array.from({ length: 21 }, () => new THREE.Vector3());
const world = { water: 0, ground: (x, z) => (z > 0.8 && z < 6 ? -0.5 : 0.05), trees: [{ x: 0, z: 0.7, y: 0, h: 8, clumps: [] }] };

test('a hand is put where it is seen, at arm\'s length; reached out (smaller), further', () => {
  const c = cam(), out = P();
  const d = handInWorld(hand(0.5, 0.5), c, 0.15, out);
  assert.ok(Math.abs(d - REACH.arm) < 1e-9);
  const palm = out[0].clone().add(out[9]).multiplyScalar(0.5);
  assert.ok(Math.abs(palm.x) < 0.02 && Math.abs(palm.y - 1.66) < 0.02, 'in the middle of the view');
  assert.ok(Math.abs(out[0].distanceTo(out[9]) - REACH.palm) < 1e-6, 'a real hand\'s size');
  assert.ok(handInWorld(hand(0.5, 0.5, 0.11), c, 0.15, P()) > d, 'reached out');
  assert.ok(handInWorld(hand(0.5, 0.5, 0.5), c, 0.15, P()) >= REACH.near, 'never in the eye');
});
test('standing, a low hand touches nothing far off: the water ahead is out of reach', () => {
  const c = cam(), out = P(); handInWorld(hand(0.5, 0.85), c, 0.15, out);
  assert.equal(contactOf(out, { ...world, trees: [] }, c.position), null);
});
test('leaning down at the pond, the hand goes into the water; the fingers in it are given', () => {
  const c = cam(1.66 - REACH.drop, REACH.tilt, REACH.forward), out = P(); handInWorld(hand(0.5, 0.85, 0.12), c, 0.15, out, 1);
  const hit = contactOf(out, { ...world, trees: [] }, c.position);
  assert.ok(hit?.water, 'in the water'); assert.ok(hit.wet.length > 0); assert.ok(hit.dist < 1.5, 'within an arm');
});
test('a trunk within reach is touched; the leaning is wanted only with something ahead and a hand low', () => {
  const c = cam(), out = P(); handInWorld(hand(0.5, 0.5), c, 0.15, out);
  assert.ok(contactOf(out, world, c.position)?.tree, 'the trunk an arm away');
  assert.equal(contactOf(out, { ...world, trees: [{ ...world.trees[0], z: 3 }] }, c.position), null, 'a trunk 3 m off: no');
  const low = { left: null, right: hand(0.5, 0.85) };
  assert.ok(leanWanted(low, true, false) > 0.9);
  assert.equal(leanWanted(low, false, false), 0, 'nothing ahead');
  assert.equal(leanWanted(low, true, true), 0, 'busy');
  assert.equal(leanWanted({ left: null, right: hand(0.5, 0.4) }, true, false), 0, 'hand up');
  assert.equal(leanWanted({ left: null, right: hand(0.5, 0.85, 0.15, 'point') }, true, false), 0, 'a spell pointed');
});

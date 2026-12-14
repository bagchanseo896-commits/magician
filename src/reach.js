// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: the hands in the world, and touching as hands touch (the owner: touching should be as it really is, not a
// finger pointed at something far off). Each hand the webcam sees is put in front of the eye where it is seen, at arm's
// length: nearer or further as the hand in the picture is larger or smaller than it usually is (reached out, it is
// smaller), its 21 points laid out as a real hand's (a palm 8.5 cm long), turned as the hand is turned. A hand touches
// what its points are in: the pond under its surface, the grass and the ground, a tree's trunk or leaves; nothing
// further than an arm can reach. To touch the water or the ground the player reaches down: with a hand low in the
// picture and the water, or a place to be played with, just ahead, the eye leans down and forward (as one kneels at a
// pond), so the hands come down to it. A pointing right hand touches nothing: it is a spell's start.
// Pure but for three.js maths: tested (tests/unit/reach.test.mjs).
import * as THREE from 'three';

export const REACH = {
  arm: 0.55,      // m: a hand at its usual size is this far in front of the eye
  near: 0.28, far: 0.95,   // m: no nearer, no further
  palm: 0.085,    // m: wrist to the middle knuckle
  low: 0.58,      // a palm below this in the picture (0 top, 1 bottom) is reaching down
  ahead: 1.7,     // m: what is this near ahead can be reached down to
  forward: 0.55,  // m: the eye goes this far forward, leaning all the way (over the water's edge)
  drop: 1.1,      // m: the eye comes down this far, leaning all the way (kneeling)
  tilt: 0.85,     // rad: and looks down this far
  stretch: 0.8,   // and the arm reaches this much further down (leaning over the edge, the arm at full length)
  rate: 2.2,      // how quickly it leans (1/s)
  grass: 0.32,    // m: a hand this near the ground is in the grass
};

const TIPS = [4, 8, 12, 16, 20];
/** Where a hand's 21 points are in the world. h: the hand ({ pts (x, y, z as the picture), palm }); base: its usual
 *  size (the picture's palm length), kept by the caller; out: 21 Vector3s. Gives how far in front of the eye it is. */
export function handInWorld(h, camera, base, out, lean = 0, T = REACH, ix = 4 / 3) {
  const p = h.pts, w = p[0], m = p[9];
  // (ix: the picture's width over its height, so its x is as long as its y: 4:3, or 16:9 for a wide camera)
  const size = Math.max(1e-3, Math.hypot((m.x - w.x) * ix, m.y - w.y));
  const d = Math.max(T.near, Math.min(T.far, T.arm * (base || size) / size)) * (1 + T.stretch * lean);
  const k = T.palm / size;
  const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
  // the palm's middle where it is seen, d in front; each point from it as a real hand's (the picture's depth: nearer the
  // camera is further from the eye, the player being looked at from in front)
  const cx = (h.palm.x * 2 - 1) * d * tan * camera.aspect, cy = -(h.palm.y * 2 - 1) * d * tan;
  const pz = (w.z + m.z) / 2;
  for (let i = 0; i < 21; i++) {
    const q = p[i];
    out[i].set(cx + (q.x - h.palm.x) * ix * k, cy - (q.y - h.palm.y) * k, -d + ((q.z ?? 0) - pz) * ix * k).applyMatrix4(camera.matrixWorld);
  }
  return d;
}

/** What a hand's points (in the world) are in, or null: { point, water, tree, ground, wet: [points under the water],
 *  dist }. world: ground(x, z), water (its height), trees ({ x, z, y, h, r, clumps }); places: [{ x, z, r }]. */
export function contactOf(pts, world, eye, T = REACH) {
  let best = null, wet = null, low = Infinity;
  for (let i = 0; i < pts.length; i++) {
    const q = pts[i], g = world.ground(q.x, q.z);
    if (g < world.water && q.y < world.water) {
      (wet ??= []).push(q);
      if (q.y < low) { low = q.y; best = { point: new THREE.Vector3(q.x, world.water, q.z), water: true, ground: true, tree: null }; }
    } else if (!wet && q.y < g + T.grass && q.y - g < low) {
      low = q.y - g; best = { point: new THREE.Vector3(q.x, g, q.z), water: false, ground: true, tree: null };
    }
  }
  if (!best && world.trees) {
    for (const t of world.trees) {
      if (!t || t.burnt > 0.9 || Math.hypot(t.x - eye.x, t.z - eye.z) > 4) continue;
      const trunk = 0.16 + 0.012 * (t.h ?? 6);
      for (const q of pts) {
        const off = Math.hypot(q.x - t.x, q.z - t.z);
        if (off < trunk && q.y > t.y && q.y < t.y + (t.h ?? 6) * 0.6) { best = { point: q.clone(), water: false, ground: false, tree: t }; break; }
        for (const [x, y, z, r] of t.clumps ?? []) if ((q.x - x) ** 2 + (q.y - y) ** 2 + (q.z - z) ** 2 < r * r * 0.8) { best = { point: q.clone(), water: false, ground: false, tree: t }; break; }
        if (best) break;
      }
      if (best) break;
    }
  }
  if (best) { best.wet = wet ?? []; best.dist = eye.distanceTo(best.point); best.none = false; best.hand = true; }
  return best;
}

/** How far to lean (0..1): a hand low in the picture, open, with the water or a place to play with just ahead. */
export function leanWanted(hands, ahead, busy, T = REACH) {
  if (busy || !ahead) return 0;
  let k = 0;
  for (const h of [hands.left, hands.right]) {
    if (!h || (h.shape === 'fist' && hands.left?.shape === 'fist' && hands.right?.shape === 'fist') || (h === hands.right && h.shape === 'point')) continue;   // (MAGICIAN: one fist may reach down, a seed in it; both are the wheel's)
    k = Math.max(k, Math.min(1, Math.max(0, (h.palm.y - T.low) / 0.18)));
  }
  return k;
}

export { TIPS };

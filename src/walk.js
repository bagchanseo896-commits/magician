// PROTOTYPE - NOT FOR PRODUCTION
// Walking by the shoulders, as the owner asked: sat before the webcam, the shoulders moved in turn (one up and on,
// then the other, as they go when walking) walk them forward the way they look. Each swing from one side to the
// other is a step; a quicker rhythm walks faster; stopped, they slow and stand within about half a second. A single
// shrug or a slow shift of how one sits is not walking: it takes two swings, one each way, close together.
// From MediaPipe's pose (33 points, mirrored as seen, 0..1; 11 and 12 the shoulders). Pure: tested with made-up
// poses (tests/unit/walk.test.mjs).
// Also the head's turn from the same pose (nose against the ears), so no second model is run for it.

// MAGICIAN: the arms too. Arms swung as in walking (the wrists and elbows going on and back in turn) walk as the
// shoulders do; either is enough, both together walk faster. Brisk: full walking pace at about 1.6 steps a second, a
// quicker rhythm runs (forward over 1), and they stop soon after the steps stop.
export const WALK = {
  swing: 0.035,     // how far (a part of the shoulders' width) one shoulder must go past the other to be a step
  arm: 0.14,        // the same for the arms (wrists and elbows, which swing further)
  slow: 1.6,        // s: the slow part (how they sit) that is taken away, so only the swinging is left
  within: 0.9,      // s: two steps this close together and they are walking
  stopMin: 0.3,     // s after the last step to stand still, when stepping quickly
  pace: 1.6,        // steps a second for full walking pace (forward 1); quicker runs, up to top
  top: 1.6,         // the most forward goes (over about 1.25 the game runs)
  both: 1.25,       // shoulders and arms together: this much faster
  same: 0.2,        // s: a shoulder's and an arm's swing this close together are the one step
};

/** The shoulders' swing in a pose: how much higher (and nearer) the left is than the right, as a part of their width. */
export function swingOf(pose) {
  if (!pose || pose.length < 13) return null;
  const l = pose[11], r = pose[12], w = Math.hypot(l.x - r.x, l.y - r.y) || 1e-3;
  return ((r.y - l.y) + 0.5 * ((r.z ?? 0) - (l.z ?? 0))) / w;
}

/** The arms' swing: wrists and elbows (15/16, 13/14), how much higher and nearer the left are than the right, as a part
 *  of the shoulders' width. Null where they are not seen well enough (MediaPipe's visibility, where given). */
export function armOf(pose) {
  if (!pose || pose.length < 17) return null;
  const seen = (p) => p && (p.v == null || p.v > 0.5);
  const l = pose[11], r = pose[12], w = Math.hypot(l.x - r.x, l.y - r.y) || 1e-3;
  let sum = 0, n = 0;
  for (const [a, b, k] of [[15, 16, 1], [13, 14, 0.6]]) {
    const pl = pose[a], pr = pose[b];
    if (!seen(pl) || !seen(pr)) continue;
    sum += k * ((pr.y - pl.y) + 0.6 * ((pr.z ?? 0) - (pl.z ?? 0))); n += k;
  }
  return n ? sum / n / w : null;
}

/** The head's turn from a pose (+ = to their right, about 1 for a quarter turn), as headOf in steer.js gives it from a face. */
export function headOfPose(pose) {
  if (!pose || pose.length < 9) return null;
  const nose = pose[0], le = pose[7], re = pose[8], w = Math.hypot(re.x - le.x, re.y - le.y);
  if (w < 1e-3) return null;
  return { yaw: ((nose.x - (le.x + re.x) / 2) / w) * 2.2, pitch: 0 };
}

/** One swinging part (shoulders or arms): its own rest, taken away slowly, and the side it last swung to. */
function swinger() {
  let base = null, side = 0;
  return {
    get base() { return base ?? 0; },
    /** a value (or null) and how far it must swing: true when it crosses well over to the other side */
    cross(v, dt, need, slow) {
      if (v == null) return false;
      base = base == null ? v : base + (v - base) * Math.min(1, dt / slow);
      const d = v - base, now = d > need ? 1 : d < -need ? -1 : 0;
      if (!now || now === side) return false;
      const was = side; side = now; return was !== 0;
    },
  };
}

export function createShoulderWalk(T = WALK) {
  const sh = swinger(), ar = swinger();
  let lastStep = -9, prevStep = -9, lastSh = -9, lastAr = -9, t = 0, speed = 0, steps = 0;
  const api = {
    /** 0..top: how fast they walk now (over 1 is running) */
    get speed() { return speed; },
    /** steps taken (for the sound of feet and the bob of the view) */
    get steps() { return steps; },
    /** where the shoulders rest (the tuning panel's meter), and the arms */
    get base() { return sh.base; },
    get armBase() { return ar.base; },
    /** the shoulders and the arms both swinging now */
    get both() { return t - lastSh < 1.2 && t - lastAr < 1.2; },
    get walking() { const gap = lastStep - prevStep; return gap < T.within && t - lastStep < Math.max(T.stopMin, Math.min(T.within, gap * 1.25)); },
    /** One frame: the pose (or null). Gives back how far forward to go (0..top) and whether a step fell this frame. */
    step(dt, pose) {
      t += dt;
      let stepped = false;
      const a = sh.cross(swingOf(pose), dt, T.swing, T.slow), b = ar.cross(armOf(pose), dt, T.arm, T.slow);
      if (a) lastSh = t;
      if (b) lastAr = t;
      if ((a || b) && t - lastStep > T.same) { prevStep = lastStep; lastStep = t; steps++; stepped = true; }
      const walking = api.walking;
      const want = walking ? Math.min(T.top, (1 / Math.max(0.15, lastStep - prevStep) / T.pace) * (api.both ? T.both : 1)) : 0;
      speed += (want - speed) * Math.min(1, dt * (want > speed ? 8 : 12));
      if (speed < 0.02 && !walking) speed = 0;
      return { forward: speed, stepped };
    },
  };
  return api;
}

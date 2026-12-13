// PROTOTYPE - NOT FOR PRODUCTION
// Walking by the shoulders, as the owner asked: sat before the webcam, the shoulders moved in turn (one up and on,
// then the other, as they go when walking) walk them forward the way they look. Each swing from one side to the
// other is a step; a quicker rhythm walks faster; stopped, they slow and stand within about half a second. A single
// shrug or a slow shift of how one sits is not walking: it takes two swings, one each way, close together.
// From MediaPipe's pose (33 points, mirrored as seen, 0..1; 11 and 12 the shoulders). Pure: tested with made-up
// poses (tests/unit/walk.test.mjs).
// Also the head's turn from the same pose (nose against the ears), so no second model is run for it.

// MAGICIAN: walking is by big arm swings only, as P decided: both arms swung wide and in turn (one forward and up while
// the other goes back and down), as in a march. Each swing over to the other side is a step, but only if each arm
// moved its own good way, and the opposite way to the other, since the last (the first, from where each rests): one arm
// alone, both arms raised together
// (a cast), a small movement of the hands (a pinch, a fist, a page) and the shoulders shifting are not walking. The
// first big swing starts it; it keeps on while the arms are swinging and stops about a quarter of a second after they
// go still (by how fast they move, not a timer); its speed follows the smoothed rhythm, not each step. While a hand is busy with a gesture
// (`busy` in step()) nothing counts.
export const WALK = {
  big: 0.55,        // how far (a part of the shoulders' width) the arms' difference must swing past its rest to be a step
  each: 0.5,        // and each arm must have moved this part of that, the other way to the other arm, since the last
  slow: 1.6,        // s: the slow part (how they sit) that is taken away, so only the swinging is left
  within: 1.0,      // s: two steps this close together and they are walking
  hold: 0.25,       // s after the last step, with the arms gone still, that it stops (and at most 1.2 s with no step)
  stillFor: 0.2,    // s the arms must be still for (the turn at the top of a slow swing is shorter)
  still: 1.0,       // the arms' difference moving slower than this (shoulder widths a second) is still
  pace: 1.6,        // steps a second for full walking pace (forward 1); quicker runs, up to top
  top: 1.6,         // the most forward goes (over about 1.25 the game runs)
  swing: 0.035,     // (the shoulders' swing for the tuning panel's meter; they no longer walk)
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

/** Each arm on its own: how high and forward its wrist (or, unseen, its elbow) is against its own shoulder, as a part
 *  of the shoulders' width; null unless both arms are seen. */
export function armsOf(pose) {
  if (!pose || pose.length < 17) return null;
  const seen = (p) => p && (p.v == null || p.v > 0.5);
  const ls = pose[11], rs = pose[12], w = Math.hypot(ls.x - rs.x, ls.y - rs.y) || 1e-3;
  const one = (wr, el, sh) => (seen(wr) ? (sh.y - wr.y) - 0.6 * ((wr.z ?? 0) - (sh.z ?? 0)) : seen(el) ? 1.6 * ((sh.y - el.y) - 0.6 * ((el.z ?? 0) - (sh.z ?? 0))) : null);
  const L = one(pose[15], pose[13], ls), R = one(pose[16], pose[14], rs);
  return L == null || R == null ? null : { L: L / w, R: R / w };
}

/** The head's turn from a pose (+ = to their right, about 1 for a quarter turn), as headOf in steer.js gives it from a face. */
export function headOfPose(pose) {
  if (!pose || pose.length < 9) return null;
  const nose = pose[0], le = pose[7], re = pose[8], w = Math.hypot(re.x - le.x, re.y - le.y);
  if (w < 1e-3) return null;
  return { yaw: ((nose.x - (le.x + re.x) / 2) / w) * 2.2, pitch: 0 };
}

export function createShoulderWalk(T = WALK) {
  let shBase = null, base = null, baseL = null, baseR = null, prevD = null, spd = 0, stillT = 0, side = 0, at = null, lastStep = -9, prevStep = -9, t = 0, speed = 0, steps = 0, rate = 0, walking = false;
  const api = {
    /** 0..top: how fast they walk now (over 1 is running) */
    get speed() { return speed; },
    /** steps taken (for the sound of feet and the bob of the view) */
    get steps() { return steps; },
    /** where the shoulders rest (the tuning panel's meter), and the arms' difference */
    get base() { return shBase ?? 0; },
    get armBase() { return base ?? 0; },
    get both() { return false; },
    get walking() { return walking; },
    /** One frame: the pose (or null), and whether a hand is busy with a gesture. Gives back how far forward to go
     *  (0..top) and whether a step fell this frame. */
    step(dt, pose, busy = false) {
      t += dt;
      let stepped = false;
      const sw = swingOf(pose); if (sw != null) shBase = shBase == null ? sw : shBase + (sw - shBase) * Math.min(1, dt / T.slow);
      const a = armsOf(pose);
      if (a) {
        const d = a.R - a.L;
        base = base == null ? d : base + (d - base) * Math.min(1, dt / T.slow);
        baseL = baseL == null ? a.L : baseL + (a.L - baseL) * Math.min(1, dt / T.slow); baseR = baseR == null ? a.R : baseR + (a.R - baseR) * Math.min(1, dt / T.slow);
        if (prevD != null && dt > 0) spd += (Math.abs(d - prevD) / dt - spd) * Math.min(1, dt * 15);
        prevD = d;
        const off = d - base, now = off > T.big ? 1 : off < -T.big ? -1 : 0;
        if (now && now !== side) {
          // a swing over: a step if both arms went their own good way, opposite ways, since the last swing over
          const from = side === 0 || !at ? { L: baseL, R: baseR } : at, need = side === 0 || !at ? T.big * T.each * 0.5 : T.big * T.each;
          const ok = Math.sign(a.L - from.L) !== Math.sign(a.R - from.R) && Math.min(Math.abs(a.L - from.L), Math.abs(a.R - from.R)) > need;
          if (ok && !busy) {
            const gap = t - lastStep;
            prevStep = lastStep; lastStep = t; steps++; stepped = true;
            if (walking && gap < T.within) rate += (1 / gap - rate) * 0.5;
            else if (!walking) { rate = T.pace * 0.8; walking = true; }   // (the first big swing: off at once, at a walk)
          }
          side = now; at = { L: a.L, R: a.R };
        }
      }
      // (keeps on while the arms swing; stops a quarter of a second after they go still)
      if (!a) spd *= Math.max(0, 1 - dt * 10);
      stillT = spd < T.still ? stillT + dt : 0;   // (still for a moment: not the turn at the top of a slow swing)
      if (walking && ((t - lastStep > T.hold && stillT > T.stillFor) || t - lastStep > 1.6)) { walking = false; rate = 0; }
      const want = walking ? Math.min(T.top, rate / T.pace) : 0;
      speed += (want - speed) * Math.min(1, dt * (want > speed ? 6 : 10));
      if (speed < 0.02 && !walking) speed = 0;
      return { forward: speed, stepped };
    },
  };
  return api;
}

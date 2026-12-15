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
// (a cast), one arm raised or lowered, a small movement of the hands (a pinch, a fist, a page) and the shoulders
// shifting are not walking. Only the body's own pictures count (never the smoothed hands), each picture once, and only
// arms seen well: wrist and elbow both sure, the wrist not at the picture's edge (MediaPipe guesses a hidden arm there,
// and a guessed arm swinging by itself walked the player). Two big swings over in turn start it (three when the
// pictures come slowly, under 10 a second); it keeps on while the arms are swinging and stops about a third of a second
// after they go still (by how fast they move, not a timer); its speed follows the smoothed rhythm, not each step. While a hand is busy with a gesture
// (`busy` in step()) nothing counts. (From the owner: only with the hands open, fingers out (`open` in step()); fists
// never walk: they are the wheel. One arm seen well and the other half seen (MediaPipe less sure of it) is enough.)
export const WALK = {
  big: 0.5,         // how far (a part of the shoulders' width) the arms' difference must swing past its rest to be a step
  each: 0.5,        // and each arm on its own must have moved this part of that, the other way to the other arm, since the last
  start: 2,         // swings over in turn, each a step, to start walking (one more when the pictures come slowly)
  sure: 0.7,        // how sure MediaPipe must be of each wrist and elbow (of one arm at least)
  half: 0.4,        // and of the other's wrist, if the first is seen so well
  edge: 0.92,       // a wrist lower than this (a part of the picture's height), or at its sides, is not counted
  slow: 1.6,        // s: the slow part (how they sit) that is taken away, so only the swinging is left
  within: 1.0,      // s: two steps this close together and they are walking
  hold: 0.25,       // s after the last step, with the arms gone still, that it stops (and at most 1.2 s with no step)
  stillFor: 0.2,    // s the arms must be still for (the turn at the top of a slow swing is shorter)
  still: 1.0,       // the arms' difference moving slower than this (shoulder widths a second) is still
  stride: 0.7,      // m a step of the arms takes them: each step owes this much ground, walked over and then no more
  slowest: 0.9, walk: 1.4, run: 2.8, // m/s: the pace of a step (a slow rhythm, an ordinary one, the quickest)
  runAt: 2.4,       // steps a second over which they run
  body: 4.2,        // m/s the player goes at forward 1 (player.js WALK): forward is m/s over this
  pace: 1.6, top: 1.6,  // (kept for the tuning panel)
  swing: 0.035,     // (the shoulders' swing for the tuning panel's meter; they no longer walk)
};

/** (MAGICIAN) whether the hands say walk: of the hands seen ({ left, right }, each with its shape), none a fist and one
 *  open; none seen, or only half-made shapes: as before (was). */
export function openOf(frame, was = false) {
  const hs = [frame?.left, frame?.right].filter((h) => h?.shape);
  if (hs.some((h) => h.shape === 'fist')) return false;
  if (hs.some((h) => h.shape === 'open')) return true;
  return hs.length && hs.every((h) => h.shape === 'point' || h.shape === 'pinch') ? false : was;
}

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
  const seen = (p) => p && (p.v == null || p.v > WALK.sure);
  const ls = pose[11], rs = pose[12], w = Math.hypot(ls.x - rs.x, ls.y - rs.y) || 1e-3;
  // (the wrist only, and only with its elbow seen too: an arm half seen, or out at the edge, is not read at all)
  const one = (wr, el, sh) => (seen(wr) && seen(el) && wr.y < WALK.edge && wr.x > 0.02 && wr.x < 0.98 ? (sh.y - wr.y) - 0.6 * ((wr.z ?? 0) - (sh.z ?? 0)) : null);
  let L = one(pose[15], pose[13], ls), R = one(pose[16], pose[14], rs);
  // (one arm seen well: the other's wrist, if seen at all and not at the edge, is enough)
  const half = (wr, sh) => (wr && (wr.v == null || wr.v > WALK.half) && wr.y < WALK.edge && wr.x > 0.02 && wr.x < 0.98 ? (sh.y - wr.y) - 0.6 * ((wr.z ?? 0) - (sh.z ?? 0)) : null);
  if (L != null && R == null) R = half(pose[16], rs); else if (R != null && L == null) L = half(pose[15], ls);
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
  let shBase = null, base = null, prevD = null, spd = 0, stillT = 0, side = 0, at = null, lastStep = -9, t = 0, speed = 0, steps = 0, rate = 0, walking = false;
  let seenPose = null, lastPoseT = -1, poseGap = 0.1, streak = 0, intent = 0, owed = 0, lostT = 0, peak = 0;
  // (MAGICIAN: what each swing came to, for the play log: a step, or why not. counts: step, busy (a hand busy), closed
  //  (fists, not open hands), each (the arms not each their own way), small (a swing that came near but not past), lost
  //  (an arm not seen, at the picture's edge or unsure))
  const counts = { step: 0, busy: 0, closed: 0, each: 0, small: 0, lost: 0 };
  const api = {
    /** how fast they walk now, as forward (m/s over WALK.body) */
    get speed() { return speed; },
    /** steps taken (for the sound of feet and the bob of the view) */
    get steps() { return steps; },
    /** where the shoulders rest (the tuning panel's meter), and the arms' difference */
    get base() { return shBase ?? 0; },
    get armBase() { return base ?? 0; },
    get both() { return false; },
    get walking() { return walking; },
    /** 0..1: how near the arms' swing is to a step (the meter on screen); and the swings in turn counted so far */
    get intent() { return intent; },
    get streak() { return streak; },
    get counts() { return counts; },
    /** One frame: the pose (or null), and whether a hand is busy with a gesture. Gives back how far forward to go
     *  (0..top) and whether a step fell this frame. The same pose given again (the body is found less often than the
     *  game draws) is read once. */
    step(dt, pose, busy = false, open = true) {
      t += dt;
      let stepped = false;
      const fresh = pose !== seenPose; seenPose = pose;
      if (fresh && pose) { if (lastPoseT >= 0) poseGap += (t - lastPoseT - poseGap) * 0.2; lastPoseT = t; }
      const a = fresh ? armsOf(pose) : undefined;
      if (fresh) {
        const sw = swingOf(pose); if (sw != null) shBase = shBase == null ? sw : shBase + (sw - shBase) * Math.min(1, poseGap / T.slow);
      }
      // (an arm lost for a moment, as at the bottom of a big swing, is waited for; lost for longer, all starts again)
      if (a) lostT = 0; else if (fresh) { if (lostT === 0 && pose) counts.lost++; lostT += Math.max(dt, poseGap); }
      if (lostT > 0.6) { streak = 0; intent = 0; prevD = null; side = 0; at = null; }
      if (busy) { streak = 0; }
      if (a) {
        const gap = Math.max(1e-3, t - (api._lastA ?? t - poseGap)); api._lastA = t;
        const d = a.R - a.L;
        base = base == null ? d : base + (d - base) * Math.min(1, gap / T.slow);
        if (prevD != null) spd += (Math.abs(d - prevD) / gap - spd) * Math.min(1, gap * 8);
        prevD = d;
        const off = d - base, now = off > T.big ? 1 : off < -T.big ? -1 : 0;
        intent = Math.min(1, Math.abs(off) / T.big);
        // (a swing that came more than half way and went back without passing: too small)
        if (Math.abs(off) > peak) peak = Math.abs(off);
        if (!now && peak > T.big * 0.6 && Math.abs(off) < T.big * 0.2) { if (peak < T.big) counts.small++; peak = 0; }
        if (now && now !== side) {
          // a swing over: a step only if each arm on its own went its own good way, opposite ways, since the last
          // swing over (one arm raised while the other stays is never one)
          const ok = at && Math.sign(a.L - at.L) !== Math.sign(a.R - at.R) && Math.min(Math.abs(a.L - at.L), Math.abs(a.R - at.R)) > T.big * T.each;
          peak = 0;
          if (ok && !busy && open) counts.step++; else counts[busy ? 'busy' : !open && ok ? 'closed' : 'each']++;
          if (ok && !busy && open) {
            const g = t - lastStep;
            streak = g < T.within ? streak + 1 : 1;
            lastStep = t; steps++; stepped = true;
            const need = T.start + (poseGap > 0.1 ? 1 : 0);
            if (walking) { rate += (1 / g - rate) * 0.5; owed = Math.min(T.stride * 1.5, owed + T.stride); }
            else if (streak >= need) { rate = 1 / g; walking = true; owed = T.stride; }   // (a step owes its ground; never more than one and a half queued)
          } else streak = 0;
          side = now; at = { L: a.L, R: a.R };
        } else if (!at) at = { L: a.L, R: a.R };
      }
      // (keeps on while the arms swing; stops about a third of a second after they go still, or are lost)
      if (lostT > 0.6) spd = 0;
      if (fresh) stillT = spd < T.still ? stillT + Math.max(dt, poseGap) : 0;
      if (walking && ((t - lastStep > T.hold && stillT > T.stillFor) || t - lastStep > 1.2 || busy || !open)) { walking = false; rate = 0; streak = 0; }
      if (t - lastStep > T.within && !walking) streak = 0;
      // (the ground owed is walked at the rhythm's pace, and when it is walked they stand: no coasting on)
      if (!walking) owed = Math.min(owed, 0);
      // (MAGICIAN: smoothly: while walking, the pace eases down as the ground owed runs out and goes on a little on what
      //  the next step will owe (up to 0.3 of a stride, paid back by it), so a step a little late is not a stop and a
      //  start (it looked like stutter: the body is seen only 10 times a second here))
      const pace = Math.max(T.slowest, Math.min(rate > T.runAt ? T.run : T.walk * 1.15, T.stride * rate)), lend = 0.3 * T.stride;
      const mps = walking ? (owed > -lend ? pace * Math.max(0.3, Math.min(1, (owed + lend) / (0.6 * T.stride))) : 0) : owed > 0 ? pace : 0;
      owed = Math.max(walking ? -lend : 0, owed - mps * dt);
      speed = mps / T.body;
      return { forward: speed, stepped };
    },
  };
  return api;
}

// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: jumping and crouching, seated, from the body (MediaPipe's pose): a quick pop up of the head and shoulders
// together (sitting up fast, bouncing on the seat) is a jump; the head and shoulders brought down below where they sit
// (a slouch, bending forward) and held is a crouch, and coming back up stands. Measured in the shoulders' width where
// they rest, so near or far from the camera is the same. Where they rest follows them slowly while neither is being
// done. The arms swinging (walking) and casting move the hands, not the head and shoulders, and do nothing here; each
// pose is read once (the body is found less often than the game draws). Pure: tested (tests/unit/body.test.mjs).

export const MOVES = {
  pop: 2.2,        // shoulder widths a second the head and shoulders must rise at for a jump
  rise: 0.18,      // and how far above where they rest they must get (shoulder widths)
  again: 0.7,      // s before another jump
  duck: 0.3,       // shoulder widths below where they rest for a crouch
  up: 0.17,        // back above this and they stand
  hold: 0.2,       // s the crouch must be held before it counts
  settle: 4,       // s: how slowly where they rest follows them
};

const seen = (p) => p && (p.v == null || p.v > 0.6);

/** The head and shoulders' height (0..1 down the picture: nose and the shoulders' middle averaged) and the shoulders'
 *  width; null unless all three are seen. */
export function torsoOf(pose) {
  if (!pose || pose.length < 13) return null;
  const n = pose[0], l = pose[11], r = pose[12];
  if (!seen(n) || !seen(l) || !seen(r)) return null;
  const w = Math.hypot(l.x - r.x, l.y - r.y);
  if (w < 0.03) return null;
  return { y: (n.y + (l.y + r.y) / 2) / 2, head: n.y, sh: (l.y + r.y) / 2, w };
}

export function createBodyMoves(T = MOVES) {
  let popT = -9, rest = null, width = null, seenPose = null, prev = null, t = 0, lastJump = -9, low = 0, crouch = false, jump = false;
  const api = {
    get crouching() { return crouch; },
    /** how far below (+) or above (-) where they rest, in shoulder widths (the tuning panel's meter) */
    off: 0,
    /** One frame: the pose (or null); busy: a hand busy with a gesture (nothing starts then). Gives { jump (this
     *  frame), crouch (held) }. */
    step(dt, pose, busy = false) {
      t += dt; jump = false;
      if (pose === seenPose) return { jump, crouch };
      seenPose = pose;
      const gap = Math.max(dt, t - (api._t ?? t - dt)); api._t = t;
      const b = torsoOf(pose);
      if (!b) { prev = null; low = 0; return { jump, crouch }; }
      if (rest == null) { rest = b; width = b.w; prev = { ...b, t }; return { jump, crouch }; }
      const off = (b.y - rest.y) / width, offHead = (b.head - rest.head) / width, offSh = (b.sh - rest.sh) / width;
      api.off = off;
      // a jump: risen quickly, the head and the shoulders both
      if (prev && t > prev.t) {
        const v = -((b.y - prev.y) / width) / (t - prev.t);
        if (v > T.pop) popT = t;   // (the quick rise and the height reached may fall in pictures a moment apart)
        if (!crouch && !busy && t - popT < 0.25 && -offHead > T.rise && -offSh > T.rise * 0.6 && t - lastJump > T.again) { jump = true; lastJump = t; }
      }
      prev = { ...b, t };
      // a crouch: down below where they rest, the head and the shoulders both, held
      if (!crouch) {
        low = offHead > T.duck && offSh > T.duck * 0.6 && !busy ? low + gap : 0;
        if (low >= T.hold) crouch = true;
      } else if (off < T.up) { crouch = false; low = 0; }
      // where they rest follows them slowly, only while they are neither up nor down
      if (!crouch && Math.abs(off) < T.up && t - lastJump > T.again) {
        const k = Math.min(1, gap / T.settle);
        rest = { y: rest.y + (b.y - rest.y) * k, head: rest.head + (b.head - rest.head) * k, sh: rest.sh + (b.sh - rest.sh) * k };
        width += (b.w - width) * k;
      }
      return { jump, crouch };
    },
  };
  return api;
}

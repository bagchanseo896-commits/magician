// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: levitation, in place of jumping and crouching from the body (the owner found those too hard, and chose
// to float as a wizard would). Both hands open, palms turned up to the sky, at one height, held a moment: it takes.
// Then raising them lifts the player as far as they are raised (up to LEVITATE.max m); lowering them brings the
// player down; palms turned over, the hands put down or lost, and the player sinks down softly. Both palms turned to
// the ground and pressed down low (below the chest) and held: a crouch. (From the owner: it stays, the hands let go
// or doing anything else, until both palms are turned up again and raised above the chest: that stands them up, and
// only stands them: to float, the palms are held up again, a little longer.)
// Which way a palm faces is from its plane (wrist, index and little finger's knuckles, in depth too: MediaPipe's z),
// turned for the hand it is. Fists (the wheel), a pinch or a pointing finger (the Cleave, a page), a hand busy with
// the water, and arms swinging to walk do nothing here; and while it has taken, the arms do not walk.
// Pure: tested (tests/unit/levitate.test.mjs).

export const LEVITATE = {
  palm: 0.55,     // how squarely up (or down) a palm must face to count (1 = straight up)
  keep: 0.3,      // and once taken, how far it may turn back before it lets go
  level: 0.14,    // the hands' heights may differ by this much (of the picture) to take
  arm: 0.25,      // s both must be held so before it takes
  gain: 10,       // m lifted for the whole picture's height raised
  max: 3.5,       // m: highest
  lost: 0.4,      // s the hands may be lost or turned before letting go
  low: 0.6,       // the crouch: the hands below this (of the picture down) when the body is not seen
  chest: 0.12,    // or this far below the shoulders when it is
  hold: 0.2,      // s the crouch must be held before it counts
  rise: 0.45,     // standing up: the hands above this (of the picture down) when the body is not seen, or above the shoulders' line + chest/2
  stand: 0.15,    // s both palms up and raised before it stands
  rearm: 0.6,     // s more the palms must be held up, after standing, before it floats
};

/** How squarely a palm faces up: 1 straight up, -1 straight down, ~0 to the side or the camera. pts: the hand's 21
 *  points {x, y, z} as the game sees them (mirrored: the player's right on the right; y down; z away from the
 *  camera); side: 'left' | 'right' (the player's). null without depth. */
export function palmUp(pts, side) {
  if (!pts || pts.length < 18) return null;
  const w = pts[0], a = pts[5], b = pts[17];
  if (a.z == null || b.z == null || w.z == null) return null;
  const ax = a.x - w.x, ay = a.y - w.y, az = a.z - w.z, bx = b.x - w.x, by = b.y - w.y, bz = b.z - w.z;
  let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
  const len = Math.hypot(nx, ny, nz);
  if (len < 1e-6) return null;
  // (index x little finger points out of the back of the right hand, out of the palm of the left, in this picture)
  if (side === 'right') ny = -ny;
  return -ny / len;
}

const openish = (h) => h && h.shape !== 'fist' && h.shape !== 'point' && h.shape !== 'pinch' && h.shape !== 'three';

export function createLevitate(T = LEVITATE) {
  let mode = 'none', upFor = 0, downFor = 0, gone = 0, base = 0, from = 0, target = 0, pressing = false, standFor = 0;
  const api = {
    /** 'none' | 'arming' | 'float' | 'crouch' */
    get mode() { return mode; },
    /** the height (m above the ground) asked for; 0 when not floating */
    get target() { return target; },
    get floating() { return mode === 'float'; },
    get crouching() { return mode === 'crouch'; },
    /** the hands busy with it: floating, about to, or still pressing a crouch down (a crouch kept with the hands free
     *  leaves them free: to walk, to touch, to take a page) */
    get handsBusy() { return mode === 'float' || mode === 'arming' || (mode === 'crouch' && pressing); },
    /** the palms' last readings, for the tuning panel's meter */
    dots: [0, 0],
    /** One frame. frame: { left, right, pose? }; busy: a hand busy elsewhere (a stroke, the wheel, the water, the arms
     *  walking); now: the height the player is at (to carry on from). Gives { target, crouch, floating }. */
    step(dt, frame, busy = false, now = 0) {
      const l = frame?.left, r = frame?.right;
      const both = Boolean(l?.pts && r?.pts && openish(l) && openish(r));
      const ul = both ? palmUp(l.pts, 'left') : null, ur = both ? palmUp(r.pts, 'right') : null;
      api.dots = [ul ?? 0, ur ?? 0];
      const y = both ? (l.palm.y + r.palm.y) / 2 : 0, level = both && Math.abs(l.palm.y - r.palm.y) < T.level;
      const sh = frame?.pose?.[11] && frame?.pose?.[12] ? (frame.pose[11].y + frame.pose[12].y) / 2 : null;
      const lowEnough = both && (sh != null ? y > sh + T.chest : y > T.low);
      const up = (k) => ul != null && ur != null && ul > k && ur > k, down = (k) => ul != null && ur != null && ul < -k && ur < -k;
      if (mode === 'float') {
        if (up(T.keep)) {
          gone = 0;
          target = Math.max(0, Math.min(T.max, from + (base - y) * T.gain));
          // (raised past the top or put down past the bottom, where it is taken from moves with them)
          if (from + (base - y) * T.gain > T.max) base = y + (T.max - from) / T.gain;
          if (from + (base - y) * T.gain < 0) base = y - (0 - from) / T.gain;
        } else if ((gone += dt) > T.lost) { mode = 'none'; target = 0; upFor = 0; }
        return api.out();
      }
      if (mode === 'crouch') {
        pressing = down(T.keep) && lowEnough;
        // (kept, whatever the hands do, until both palms are up and raised above the chest)
        const raised = both && (sh != null ? y < sh + T.chest * 0.5 : y < T.rise);
        standFor = up(T.palm) && raised ? standFor + dt : 0;
        if (standFor >= T.stand) { mode = 'none'; downFor = 0; standFor = 0; pressing = false; upFor = -T.rearm; }
        return api.out();
      }
      // (none or arming) nothing starts while a hand is busy elsewhere
      target = 0;
      if (busy || !both) { upFor = 0; downFor = 0; mode = 'none'; return api.out(); }
      upFor = up(T.palm) && level ? upFor + dt : 0;
      downFor = down(T.palm) && lowEnough ? downFor + dt : 0;
      mode = upFor > 0 || downFor > 0 ? 'arming' : 'none';   // (just stood up, the palms still up: not yet)
      if (upFor >= T.arm) { mode = 'float'; base = y; from = now; target = now; gone = 0; }
      else if (downFor >= T.hold) { mode = 'crouch'; gone = 0; pressing = true; standFor = 0; }
      return api.out();
    },
    out() { return { target, crouch: mode === 'crouch', floating: mode === 'float', arming: mode === 'arming' }; },
    reset() { mode = 'none'; upFor = downFor = gone = standFor = 0; target = 0; pressing = false; },
  };
  return api;
}

/** The height floated at, after `target`: critically damped (no overshoot), so it eases up and settles down. */
export function easeHeight(h, v, target, dt, rate = 3) {
  const x = h - target, k = Math.exp(-rate * dt);
  const nh = target + (x + (v + rate * x) * dt) * k, nv = (v - rate * (v + rate * x) * dt) * k;
  return [Math.max(0, nh), nv];
}

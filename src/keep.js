// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: a hand kept through the moments the camera loses it (the owner: the hands were lost in quick movement, or
// with a hand even a little out of the picture). MediaPipe finds a hand from where it was in the last picture; at 10-30
// pictures a second a quick hand is out of that place (and blurred), and a hand cut by the picture's edge is often not
// found at all, so for a picture or a few it was gone, and with it the fist, the pinch, the palms up. Each picture of
// the hands goes through here before the smoothing (camera.js):
//  - lost, but the body's wrist on that side is seen: the hand goes on with the wrist (the body is found whole, blurred
//    or half out of the picture as the hand is not), its shape kept, for up to KEEP.pose s;
//  - lost at the picture's edge (or going out at it): carried on the way it was going, slowing, its shape kept, for up
//    to KEEP.edge s;
//  - lost anywhere else (a quick hand blurred): the same for up to KEEP.fast s;
//  - found again: where it is at once (the smoothing after, filter.js, eases the step from where it was kept; a
//    hand eased here as well came back late).
// Pure: tested (tests/unit/keep.test.mjs).

export const KEEP = { fast: 0.3, edge: 0.5, pose: 0.8, margin: 0.12, slow: 5, reach: 0.12, seen: 0.3, far: 0.7 };

const WRIST = { left: 15, right: 16 };
const shift = (h, dx, dy, why) => {
  if (!dx && !dy && !why) return h;
  const pts = h.pts ? h.pts.map((p) => ({ x: p.x + dx, y: p.y + dy, z: p.z ?? 0 })) : h.pts;
  return { ...h, pts, palm: { x: h.palm.x + dx, y: h.palm.y + dy }, tip: { x: h.tip.x + dx, y: h.tip.y + dy }, ...(why ? { kept: why } : {}) };
};

export function createKeeper(T = KEEP) {
  const side = () => ({ last: null, at: 0, vx: 0, vy: 0, wrist: null, held: null });
  const S = { left: side(), right: side() };
  const wristOf = (pose, k) => { const w = pose?.[WRIST[k]]; return w && (w.v ?? 1) >= T.seen ? w : null; };
  function one(k, h, pose, now) {
    const s = S[k], w = wristOf(pose, k);
    if (h?.palm) {
      s.held = null;
      if (s.last && !s.last.kept && now - s.at > 1e-4 && now - s.at < 0.3) {
        const dt = now - s.at;
        s.vx += ((h.palm.x - s.last.palm.x) / dt - s.vx) * 0.6; s.vy += ((h.palm.y - s.last.palm.y) / dt - s.vy) * 0.6;
      } else if (!s.last) { s.vx = 0; s.vy = 0; }
      s.last = h; s.at = now; s.wrist = w ? { x: w.x, y: w.y } : null;
      return h;
    }
    if (!s.last) return null;
    const lost = now - s.at, L = s.last;
    // with the body's wrist
    if (w && s.wrist && lost < T.pose && Math.hypot(w.x - s.wrist.x, w.y - s.wrist.y) < T.far) {
      s.held = shift(L, w.x - s.wrist.x, w.y - s.wrist.y, 'pose'); return s.held;
    }
    // on the way it was going, slowing
    const px = L.palm.x + s.vx * 0.15, py = L.palm.y + s.vy * 0.15, m = T.margin;
    const edge = L.palm.x < m || L.palm.x > 1 - m || L.palm.y < m || L.palm.y > 1 - m || px < 0 || px > 1 || py < 0 || py > 1;
    if (lost < (edge ? T.edge : T.fast)) {
      // (slowing, and never further than KEEP.reach from where it was last seen: a guess, not a throw)
      const g = (1 - Math.exp(-T.slow * lost)) / T.slow, sp = Math.hypot(s.vx, s.vy) * g, c = sp > T.reach ? T.reach / sp : 1;
      s.held = shift(L, s.vx * g * c, s.vy * g * c, edge ? 'edge' : 'fast'); return s.held;
    }
    s.last = null; s.held = null; s.vx = s.vy = 0; return null;
  }
  return {
    /** One picture's hands ({ left, right }), the body seen with them (33 points or null), taken at now (s). */
    step(hands, pose, now) { return { ...hands, left: one('left', hands.left, pose, now), right: one('right', hands.right, pose, now) }; },
  };
}

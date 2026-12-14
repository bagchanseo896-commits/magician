// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: turning the book's page as a real page is turned, in place of the quick sweep (the owner: the pages would
// not turn; and no turning by a sweep of the open hand either). The left thumb and index pinched take the page's
// corner, wherever the hand is; as the hand moves sideways the page curls after it (book.js shows the curl); let go
// past a third of the way and it turns the rest of the way on its own, short of that it falls back. A pinch is taken
// whatever the other fingers do (an OK sign as well as a closed pinch: the sweep missed those, the other fingers being
// open). The hand lost for a moment while dragging (tracking blur) keeps hold. Not taken while the hands are on the
// wheel or floating. Pure: tested (tests/unit/pageflip.test.mjs).
import { pinchOf } from './steer.js';

export const FLIP = {
  close: 0.32,    // the pinch closes below this (thumb to index over the palm's length)
  open: 0.5,      // and lets go above this
  hold: 0.06,     // s the pinch is held before it takes the corner
  width: 0.3,     // of the picture's width: a page's width, for the hand
  turn: 0.35,     // of a page dragged, let go, and it turns
  lost: 0.15,     // s the hand may be lost while dragging
};

export function createPageFlip(T = FLIP) {
  let held = false, closedFor = 0, x0 = 0, drag = 0, lostFor = 0;
  const api = {
    /** -1..1: how far the page is curled over, and which way (- toward the left: the next page) */
    get curl() { return held ? drag : 0; },
    get holding() { return held; },
    /** One frame. left: the picture's left hand (or null); busy: the wheel, floating. Gives -1 / 1 when a page turns
     *  (1 the next), else 0. */
    step(dt, left, busy = false) {
      const p = left ? (left.pinch ?? (left.pts ? pinchOf(left.pts) : null)) : null;
      if (held) {
        if (!left) { if ((lostFor += dt) > T.lost) return api.letGo(); return 0; }
        lostFor = 0;
        drag = Math.max(-1, Math.min(1, (left.palm.x - x0) / T.width));
        if (p == null || p > T.open || left.shape === 'fist') return api.letGo();
        return 0;
      }
      if (busy || !left || p == null || left.shape === 'fist') { closedFor = 0; return 0; }
      closedFor = p < T.close ? closedFor + dt : 0;
      if (closedFor >= T.hold) { held = true; x0 = left.palm.x; drag = 0; lostFor = 0; }
      return 0;
    },
    letGo() {
      const d = drag; held = false; closedFor = 0; drag = 0; lostFor = 0;
      return Math.abs(d) >= T.turn ? (d < 0 ? 1 : -1) : 0;
    },
  };
  return api;
}

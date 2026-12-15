// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: turning the book's page as a real page is turned, in place of the quick sweep (the owner: the pages would
// not turn; and no turning by a sweep of the open hand either). The left thumb and index pinched take the page's
// corner, wherever the hand is; as the hand moves sideways the page curls after it (book.js shows the curl); let go
// past a third of the way and it turns the rest of the way on its own, short of that it falls back. A pinch is taken
// whatever the other fingers do (an OK sign as well as a closed pinch: the sweep missed those, the other fingers being
// open). The hand lost for a moment while dragging (tracking blur) keeps hold. Not taken while the hands are on the
// wheel or floating. (From the owner, the pages turned badly: a pinch that opens for a picture or two as the hand moves
// (blur) no longer lets go: it must stay open FLIP.release s; and a page flicked, let go moving quickly its way, turns from
// FLIP.flickAt of the way.) Pure: tested (tests/unit/pageflip.test.mjs).
import { pinchOf } from './steer.js';

// (From the owner: no page turned by an open palm swept across. A hand with its index straight out (and so not bent to
// meet the thumb) takes no page, however near the thumb's tip looks: an open hand, the fingers together, seen at a slant,
// can read as a pinch. A real pinch, closed or an OK sign, has the index bent to the thumb.)
/** whether the index is straight out: its tip further from the wrist than its middle joint by FLIP.straight */
export function indexOut(pts, T = FLIP) { if (!pts || pts.length < 21) return false; const d = (a, b) => Math.hypot(pts[a].x - pts[b].x, pts[a].y - pts[b].y); return d(0, 8) > d(0, 6) * T.straight; }

export const FLIP = {
  straight: 1.25, // the index this much further out at its tip than its middle joint: straight, no pinch
  close: 0.32,    // the pinch closes below this (thumb to index over the palm's length)
  open: 0.5,      // and lets go above this
  hold: 0.06,     // s the pinch is held before it takes the corner
  width: 0.3,     // of the picture's width: a page's width, for the hand
  turn: 0.3,      // of a page dragged, let go, and it turns
  flickAt: 0.15,  // or this far, let go moving its way at least
  flick: 1.0,     // pages a second
  release: 0.08,  // s the pinch must stay open (or a fist) to let go
  lost: 0.15,     // s the hand may be lost while dragging
};

export function createPageFlip(T = FLIP) {
  let held = false, closedFor = 0, x0 = 0, drag = 0, lostFor = 0, openFor = 0, vel = 0, velAt = 0;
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
        const d = Math.max(-1, Math.min(1, (left.palm.x - x0) / T.width));
        if (dt > 0) vel += ((d - drag) / dt - vel) * Math.min(1, dt * 12);
        drag = d;
        // (how fast it went as the pinch began to open: the flick)
        const opening = p == null || p > T.open || left.shape === 'fist';
        if (opening && openFor === 0) velAt = vel;
        openFor = opening ? openFor + dt : 0;
        if (openFor >= T.release) return api.letGo();
        return 0;
      }
      if (busy || !left || p == null || left.shape === 'fist' || indexOut(left.pts, T)) { closedFor = 0; return 0; }
      closedFor = p < T.close ? closedFor + dt : 0;
      if (closedFor >= T.hold) { held = true; x0 = left.palm.x; drag = 0; lostFor = 0; openFor = 0; vel = 0; }
      return 0;
    },
    letGo() {
      const d = drag, v = openFor > 0 ? velAt : vel; held = false; closedFor = 0; drag = 0; lostFor = 0; openFor = 0; vel = 0;
      const flicked = Math.abs(d) >= T.flickAt && Math.sign(v) === Math.sign(d) && Math.abs(v) >= T.flick;
      return Math.abs(d) >= T.turn || flicked ? (d < 0 ? 1 : -1) : 0;
    },
  };
  return api;
}

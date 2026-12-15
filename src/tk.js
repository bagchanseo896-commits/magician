// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: Water, the spell: water moved by the hand without touching it (telekinesis). What the hands mean, only;
// tkwater.js does what it says. From the owner: it did not follow the hand at once, its gestures were not seen, and it
// should start anywhere (stronger by water). So, few gestures, each one the camera sees surely. Its page open:
//   gather   the right index held pointed (TK.hold s), anywhere: water gathers at the hand (from the air, a little;
//            by the pond or the stream, drawn up out of it, much more: main.js says how much)
//   held     an open hand: a loose, trembling body of water in the palm, on the hand itself (tkwater.js)
//   ball     a fist: pressed at once into a dense, glassy ball; opened again, loose again
//   throw    the hand pushed quickly (across the picture, or at the camera: the hand grows), either way: it flies
//   drop     the index pointed again (TK.repoint s), or the hand gone (TK.lost s), or the page shut: it falls
//            (onto a seed planted below, if there is one: main.js)
// While it is held nothing else takes the hands (main.js). Pure: tested (tests/unit/tk.test.mjs).

export const TK = {
  hold: 0.3,      // s the index is held pointed before the water gathers
  cool: 0.6,      // s after it is let go before it can be gathered again
  settle: 0.35,   // s after it gathers before a push throws (the hand coming back from the point)
  flick: 1.6,     // view widths a second over TK.span: the hand this quick throws (an ordinary move is under 0.6)
  push: 2.6,      // the hand's size growing this much a second (as a part of itself): pushed at the camera, throws
  span: 0.09,     // s the push is measured over (works with 10 pictures a second, between them eased)
  lost: 0.4,      // s without the right hand: it falls
  repoint: 0.25,  // s the index pointed again: it falls
};

const sizeOf = (h) => (h?.pts?.length >= 10 ? Math.hypot(h.pts[9].x - h.pts[0].x, h.pts[9].y - h.pts[0].y) : 0);

export function createTK(T = TK) {
  let state = 'idle', pointT = 0, cool = 0, lost = 0, since = 0, form = 'blob', again = 0, armed = false;
  const trail = [];   // [t, x, y, size] of the right hand, the last TK.span s and a bit
  let now = 0, vx = 0, vy = 0, grow = 0, peak = 0;
  const api = {
    get state() { return state; },
    /** 'blob' (open) or 'sphere' (a fist) */
    get form() { return form; },
    /** the push that threw it: across (view widths a second) and at the camera (the hand's growth a second) */
    get vel() { return { x: vx, y: vy, z: grow }; },
    /** the quickest the held hand went (view widths a second), for the checks */
    get peak() { return peak; },
    /** let go (by the game: it was lost some other way) */
    reset() { state = 'idle'; cool = T.cool; form = 'blob'; pointT = 0; again = 0; trail.length = 0; },
    /**
     * One frame. f: { right } as hands.js gives it (shape, palm, pts), eased between pictures; open: the Water page is
     * open. Gives what happened: 'lift', 'sphere', 'blob', 'throw', 'drop'.
     */
    step(dt, f, { open: pageOpen = true } = {}) {
      const ev = [], r = f?.right ?? null;
      now += dt; cool = Math.max(0, cool - dt);
      if (r) { trail.push([now, r.palm.x, r.palm.y, sizeOf(r)]); while (trail.length > 2 && now - trail[1][0] >= T.span) trail.shift(); }
      else trail.length = 0;
      if (state === 'idle') {
        pointT = pageOpen && cool <= 0 && r?.shape === 'point' ? pointT + dt : 0;
        if (pointT >= T.hold) { state = 'held'; pointT = 0; lost = 0; since = 0; again = 0; form = 'blob'; armed = false; trail.length = 0; ev.push('lift'); }
        return ev;
      }
      // ---- held ----
      since += dt;
      if (!pageOpen) { api.reset(); ev.push('drop'); return ev; }
      if (!r) { if ((lost += dt) > T.lost) { api.reset(); ev.push('drop'); } return ev; }
      lost = 0;
      // thrown: the hand pushed, measured over the last TK.span s
      if (since > T.settle && trail.length >= 2) {
        const a = trail[0], b = trail[trail.length - 1], span = b[0] - a[0];
        if (span >= T.span * 0.6) {
          const sx = (b[1] - a[1]) / span, sy = (b[2] - a[2]) / span, sg = a[3] > 0 ? (b[3] / a[3] - 1) / span : 0;
          peak = Math.max(peak, Math.hypot(sx, sy));
          if (Math.hypot(sx, sy) > T.flick || sg > T.push) { vx = sx; vy = sy; grow = Math.max(0, sg); api.reset(); ev.push('throw'); return ev; }
        }
      }
      // the index pointed again (once it has been something else since it gathered the water): let fall
      if (r.shape !== 'point') armed = true;
      again = armed && r.shape === 'point' ? again + dt : 0;
      if (again >= T.repoint) { api.reset(); ev.push('drop'); return ev; }
      // a fist: the ball; open: loose
      const want = r.shape === 'fist' ? 'sphere' : r.shape === 'point' ? form : 'blob';
      if (want !== form) { form = want; ev.push(form); }
      return ev;
    },
  };
  return api;
}

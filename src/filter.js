// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: the hands between the camera's pictures. The tracking gives a new place for each hand 10 to 30 times a second
// and the game draws 60, so a hand read as it last came moved in steps, and every control (the fist turning the view,
// the brush drawing, the light on the world) stuttered with it. Here each of a hand's points goes through a One Euro
// filter (Casiez, Roussel and Vogel, 2012: smooth when still, quick when moving, its cut-off rising with speed), run at
// the time each picture was taken, and between pictures it is carried on at the speed it had, for at most EXTRA s, so
// what the game reads moves every frame and is no later than the picture.
// Pure: tested (tests/unit/filter.test.mjs).

/** Tuning: minCutoff (Hz) how smooth it is when still; beta how much the cut-off rises with speed (low lag when moving);
 *  dCutoff the speed's own smoothing; extra the most it is carried on between pictures (s). */
export const SMOOTH = { minCutoff: 1.6, beta: 1.6, dCutoff: 1.2, extra: 0.05 };

const alpha = (cutoff, dt) => { const tau = 1 / (2 * Math.PI * cutoff); return 1 / (1 + tau / dt); };

/** One number through a One Euro filter. at(v, t): the filtered value at t (s); v: its speed (units/s). */
export function oneEuro(S = SMOOTH) {
  let x = null, dx = 0, t0 = 0;
  return {
    get v() { return dx; },
    get value() { return x; },
    reset() { x = null; dx = 0; },
    at(v, t) {
      if (x == null) { x = v; dx = 0; t0 = t; return x; }
      const dt = t - t0; if (dt <= 0) return x;
      t0 = t;
      const raw = (v - x) / dt;
      dx += (raw - dx) * alpha(S.dCutoff, dt);
      x += (v - x) * alpha(S.minCutoff + S.beta * Math.abs(dx), dt);
      return x;
    },
  };
}

/** A hand's 21 points (x, y) through the filter, and read at any time after: carried on at their speed for up to extra s. */
export function handSmoother(S = SMOOTH) {
  const fx = Array.from({ length: 21 }, () => oneEuro(S)), fy = Array.from({ length: 21 }, () => oneEuro(S));
  let stamp = -1;
  return {
    reset() { for (const f of fx) f.reset(); for (const f of fy) f.reset(); stamp = -1; },
    /** a new picture's points, taken at t (s) */
    feed(pts, t) { if (t === stamp) return; stamp = t; for (let i = 0; i < 21; i++) { fx[i].at(pts[i].x, t); fy[i].at(pts[i].y, t); } },
    /** the points as they are at `now` (s) */
    read(now) {
      const k = Math.max(0, Math.min(S.extra, now - stamp));
      return fx.map((f, i) => ({ x: f.value + f.v * k, y: fy[i].value + fy[i].v * k }));
    },
  };
}

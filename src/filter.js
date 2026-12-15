// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: the hands between the camera's pictures. The tracking gives a new place for each hand 10 to 30 times a second
// and the game draws 60, so a hand read as it last came moved in steps, and every control (the fist turning the view,
// the brush drawing, the light on the world) stuttered with it. Here each of a hand's points goes through a One Euro
// filter (Casiez, Roussel and Vogel, 2012: smooth when still, quick when moving, its cut-off rising with speed), run at
// the time each picture was taken, and between pictures it is carried on at the speed it had, for at most EXTRA s, so
// what the game reads moves every frame and is no later than the picture.
// (MAGICIAN, from the owner: the water held by the hand still went in jerks. On the battery the pictures come 10 to 12 a
// second (83 ms apart) and the hand was carried on for only 50 ms of that: it stood still a third of the time and then
// jumped to the new picture. Now it is carried on for as long as the pictures are apart (learnt as they come, up to
// EXTRA s), and what is read follows that, softly (CHASE a second), so a new picture that differs from where it was
// going is eased into over a few frames, not jumped to.)
// Pure: tested (tests/unit/filter.test.mjs).

/** Tuning: minCutoff (Hz) how smooth it is when still; beta how much the cut-off rises with speed (low lag when moving);
 *  dCutoff the speed's own smoothing; extra the most it is carried on between pictures (s). */
export const SMOOTH = { minCutoff: 1.6, beta: 1.6, dCutoff: 1.2, extra: 0.11, chase: 30 };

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
  let stamp = -1, gap = 0.05, last = -1;
  const out = Array.from({ length: 21 }, () => ({ x: 0, y: 0 }));
  // (carried on at the speed the filtered point itself went from picture to picture: the filter's own speed is of the
  //  picture against the filtered point, larger than it went, and carried on so the hand ran ahead, then fell back)
  const vx = new Float64Array(21), vy = new Float64Array(21);
  return {
    reset() { for (const f of fx) f.reset(); for (const f of fy) f.reset(); stamp = -1; last = -1; vx.fill(0); vy.fill(0); },
    /** a new picture's points, taken at t (s) */
    feed(pts, t) {
      if (t === stamp) return;
      const dt = stamp >= 0 && t > stamp ? t - stamp : 0;
      if (dt) gap += (Math.min(0.2, dt) - gap) * 0.3;   // (how far apart the pictures come)
      stamp = t;
      for (let i = 0; i < 21; i++) {
        const x0 = fx[i].value, y0 = fy[i].value, x = fx[i].at(pts[i].x, t), y = fy[i].at(pts[i].y, t);
        if (dt && x0 != null) { vx[i] += ((x - x0) / dt - vx[i]) * 0.6; vy[i] += ((y - y0) / dt - vy[i]) * 0.6; } else { vx[i] = 0; vy[i] = 0; }
      }
    },
    /** the points as they are at `now` (s) */
    read(now) {
      const k = Math.max(0, Math.min(S.extra, gap * 1.1, now - stamp));
      const a = last < 0 ? 1 : 1 - Math.exp(-Math.max(0, now - last) * S.chase); last = now;
      for (let i = 0; i < 21; i++) { const o = out[i]; o.x += (fx[i].value + vx[i] * k - o.x) * a; o.y += (fy[i].value + vy[i] * k - o.y) * a; }
      return out.map((o) => ({ x: o.x, y: o.y }));
    },
  };
}

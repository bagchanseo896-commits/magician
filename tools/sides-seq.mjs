// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: made-up pictures of the hands for sides.js (which hand is which), with the truth beside them: what the
// hands do, what MediaPipe calls them (wrong now and then), where the body's wrists are (a little late, or not seen).
// Used by tests/unit/sides.test.mjs and tools/sides-rate.mjs.
const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const lerp = (a, b, u) => a + (b - a) * Math.max(0, Math.min(1, u));

// each: where the left and right palms are at time u (0..1; null: not in the picture), where the body's middle is
export const SCENES = {
  'left alone, moved over to the right': { left: (u) => ({ x: lerp(0.3, 0.75, u * 1.5), y: 0.55 }), right: () => null },
  'right alone, on the left side': { left: () => null, right: (u) => ({ x: lerp(0.7, 0.25, u * 1.5), y: 0.5 }) },
  'one hand at a time': { left: (u) => (u < 0.5 ? { x: 0.42, y: 0.5 } : null), right: (u) => (u >= 0.5 ? { x: 0.58, y: 0.5 } : null) },
  'hands crossed': { left: (u) => ({ x: lerp(0.3, 0.68, u * 1.4), y: 0.5 + 0.03 * Math.sin(u * 9) }), right: (u) => ({ x: lerp(0.7, 0.32, u * 1.4), y: 0.56 }) },
  'hands touching, clapping': { left: (u) => ({ x: 0.47 - 0.05 * Math.abs(Math.sin(u * 14)), y: 0.5 }), right: (u) => ({ x: 0.53 + 0.05 * Math.abs(Math.sin(u * 14)), y: 0.5 }) },
  'near the middle, the body off to one side': { left: (u) => ({ x: 0.33 + 0.04 * Math.sin(u * 8), y: 0.55 }), right: (u) => ({ x: 0.41 + 0.04 * Math.sin(u * 8 + 1), y: 0.55 }), centre: 0.36 },
  'hands crossed, no body seen': { left: (u) => ({ x: lerp(0.3, 0.68, u * 1.4), y: 0.5 }), right: (u) => ({ x: lerp(0.7, 0.32, u * 1.4), y: 0.57 }), noPose: true },
  // (MAGICIAN, from the owner again: one hand alone, or the two close, still mixed up. What the real camera does that
  //  the pictures above did not: one hand found twice (MediaPipe, told to find two and made to take a half-seen hand,
  //  finds the same hand again a little off: a second, false hand); the body's wrists not found (hands held up close
  //  to the camera), its elbows still; a hand first seen across the middle; the body coming late while the hands move)
  'one hand, found twice': { left: (u) => ({ x: lerp(0.38, 0.6, u), y: 0.52 }), right: () => null, dup: true },
  'two hands close, one found twice': { left: (u) => ({ x: 0.46, y: 0.5 + 0.03 * Math.sin(u * 6) }), right: (u) => ({ x: 0.56, y: 0.52 }), dup: true },
  'left alone, first seen across the middle, no wrists': { left: (u) => ({ x: 0.6 + 0.04 * Math.sin(u * 5), y: 0.5 }), right: () => null, wrists: false },
  'left out, back on the right, no wrists': { left: (u) => (u < 0.3 ? { x: 0.36, y: 0.5 } : u < 0.55 ? null : { x: 0.62, y: 0.5 }), right: () => null, wrists: false },
  'hands close, moving quickly, the body late': { left: (u) => ({ x: 0.44 + 0.12 * Math.sin(u * 18), y: 0.5 }), right: (u) => ({ x: 0.56 + 0.12 * Math.sin(u * 18), y: 0.52 }), late: 4 },
  'no body seen, names flicker': { left: (u) => ({ x: 0.4 + 0.08 * Math.sin(u * 6), y: 0.5 }), right: (u) => (u > 0.3 && u < 0.8 ? { x: 0.56 + 0.06 * Math.sin(u * 7), y: 0.5 } : null), noPose: true },
};

/** The pictures of one scene: [{ list (raw points, as MediaPipe gives them), sides, pose, now, truth: ['left'|'right'] }]. */
export function picturesOf(scene, { seed = 1, n = 100, hz = 25, flip = 0.25, merge = true, noPose = false, poseLost = 0, lost = 0, wobble = 0.02 } = {}) {
  const r = rng(seed), out = [], past = [];
  const S = SCENES[scene], cx = S.centre ?? 0.5, poseless = noPose || S.noPose;
  for (let f = 0; f < n; f++) {
    const u = f / (n - 1), now = f / hz;
    const at = { left: S.left(u), right: S.right(u) };
    past.push(at);
    let hands = ['left', 'right'].filter((k) => at[k] && r() >= lost).map((k) => ({ k, ...at[k] }));
    // (two touching may be found as one)
    if (merge && hands.length === 2 && Math.hypot(hands[0].x - hands[1].x, hands[0].y - hands[1].y) < 0.07 && r() < 0.5) hands = [hands[r() < 0.5 ? 0 : 1]];
    if (r() < 0.5) hands.reverse();
    // (one hand found twice: a false copy a little off it, MediaPipe's name for it a toss-up; its truth 'dup')
    if (S.dup && hands.length && r() < 0.6) { const h = hands[Math.floor(r() * hands.length)]; hands.push({ ...h, k: 'dup', x: h.x + (r() - 0.5) * 0.02, y: h.y + (r() - 0.5) * 0.02 }); }
    const list = [], sides = [], truth = [];
    for (const h of hands) {
      const jx = (r() - 0.5) * 0.006, jy = (r() - 0.5) * 0.006, pts = [];
      for (let i = 0; i < 21; i++) { const a = i === 0 ? 0 : (i - 1) / 20; pts.push([1 - (h.x + jx + (a - 0.5) * 0.05), h.y + jy + 0.07 - a * 0.14, 0]); }
      list.push(pts);
      // (MediaPipe's names: its 'Left' is the player's right, now and then the other way round)
      const right = h.k === 'dup' ? r() < 0.5 : h.k === 'right', wrong = r() < flip;
      sides.push([(right !== wrong) ? 'Left' : 'Right', 0.5 + r() * 0.48]);
      truth.push(h.k);
    }
    let pose = null;
    if (!poseless && r() >= poseLost) {
      const late = past[Math.max(0, past.length - 1 - (S.late ?? 2))];   // (the body comes back a little after the hands)
      pose = Array.from({ length: 33 }, () => ({ x: 0, y: 0, z: 0, v: 0.1 }));
      pose[0] = { x: cx, y: 0.25, z: 0, v: 0.99 };
      pose[11] = { x: cx - 0.12, y: 0.45, z: 0, v: 0.99 }; pose[12] = { x: cx + 0.12, y: 0.45, z: 0, v: 0.99 };
      for (const [k, i] of [['left', 15], ['right', 16]]) {
        const p = late[k] ?? at[k];
        pose[i] = p && S.wrists !== false ? { x: p.x + (r() - 0.5) * wobble, y: p.y + 0.07 + (r() - 0.5) * wobble, z: 0, v: 0.9 } : { x: 0, y: 1.2, z: 0, v: 0.05 };
        // (the elbows: below, halfway back to the shoulder's side; seen even when the wrists are not)
        const sh = pose[i - 4];
        pose[i - 2] = p ? { x: lerp(sh.x, p.x, 0.45) + (r() - 0.5) * wobble, y: 0.78 + (r() - 0.5) * wobble, z: 0, v: 0.8 } : { x: sh.x, y: 0.9, z: 0, v: 0.3 };
      }
    }
    out.push({ list, sides, pose, now, truth });
  }
  return out;
}

/** How a way of naming the hands did on pictures: wrong (hands named wrong) and swaps (a hand's name changed). */
export function score(pictures, name) {
  let wrong = 0, total = 0, swaps = 0; const was = {};
  for (const p of pictures) {
    const got = name(p);   // -> the name given each hand of p.list, by index
    const now = {};
    // (a false copy of a hand: right if it is named nothing, or the name of the hand it copies while that is named
    //  nothing; wrong if it is made the other hand)
    const real = (k) => p.truth.findIndex((t) => t === k);
    p.truth.forEach((k, i) => {
      if (k === 'dup') { const named = got[i]; if (named && p.truth[real(named)] === named && got[real(named)] !== undefined) { wrong++; total++; } else if (named && !p.truth.includes(named)) { wrong++; total++; } return; }
      total++; if (got[i] !== k && !(got[i] === undefined && p.truth.some((t, j) => t === 'dup' && got[j] === k))) wrong++; now[k] = got[i] ?? (p.truth.some((t, j) => t === 'dup' && got[j] === k) ? k : undefined);
    });
    for (const k of Object.keys(now)) if (was[k] && now[k] && was[k] !== now[k]) swaps++;
    for (const k of ['left', 'right']) was[k] = now[k] ?? (p.truth.length ? was[k] : null);
  }
  return { wrong, total, swaps };
}

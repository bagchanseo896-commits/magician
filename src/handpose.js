// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: the hand's shape, made sound (the owner: "the hand's shape sometimes jumps, looks wrong"). The tracking
// gives 21 points a picture, and now and then a picture's are wrong: a finger swapped or bent backward, the hand
// squashed flat, mirrored, its depth jumping. Drawn as they come, the hand in the world jumps with them. Here, picture
// by picture, for each hand:
//   1. its bones are learnt: each bone's length over the palm's (the median of the last good pictures). A picture whose
//      bones are far from them (HP.bad) is a glitch; one finger that is, is that finger's glitch.
//   2. the hand is read as a real hand moves: the palm turned (a frame on the wrist and the knuckles), each finger's
//      knuckle bent and spread, its two joints bent, all held to what a hand can do (no finger bent backward, spread too
//      far, a thumb out of its reach), and the hand made again from those, with the learnt bones: a wrong picture
//      cannot give a shape no hand has.
//   3. each angle goes through a One Euro filter; a sudden jump in one picture is held (the last good shape kept) for
//      up to HP.hold pictures, and taken only if it stays; taken, the hand goes to it over HP.blend s.
//   4. its size in the picture (how near it is: reach.js) smoothed more, and changing no faster than HP.grow (per s).
//   5. a hand kept through a picture that missed it (keep.js) keeps its last shape, only moved; come back, it goes to
//      its new shape over HP.blend s. A hand that changes sides (sides.js) is a jump, and blended so.
//   6. its shape (fist, open, point, three, other) from the cleaned angles, with a margin (HP.curl) so it does not
//      flicker between two.
// Pure: tested (tests/unit/handpose.test.mjs).
import { oneEuro } from './filter.js';
import { pinchOf } from './steer.js';

export const HP = {
  bad: 0.25,       // a bone this far (over its length) from the learnt one is wrong
  many: 3,         // this many wrong bones (or one HP.worse wrong): the whole picture is
  worse: 0.5,
  learn: 45,       // good pictures the bones are learnt over
  first: 6,        // pictures taken as they are before the bones are known
  jump: 1.1,       // rad: a joint turning this much in one picture is a jump
  turn: 1.2,       // rad: the palm turning this much in one picture
  grow: 0.9,       // the size changing more than this (ln, per s) is held to it
  sizeJump: 0.35,  // ln: the size changing this much in one picture is a jump
  hold: 2,         // pictures a jump is held before it is taken
  blend: 0.1,      // s
  margin: 0.05,    // the shape's rules (hands.js shapeOf) with this margin each way
  angle: { minCutoff: 2.2, beta: 0.6, dCutoff: 1.2 },
  frame: { minCutoff: 2.6, beta: 1.2, dCutoff: 1.2 },
  size: { minCutoff: 1.2, beta: 0.4, dCutoff: 1.0 },
};

// the five fingers: their knuckle (on the palm) and the three points after it
const FINGERS = [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]];
const BONES = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [0, 9], [9, 10], [10, 11], [11, 12], [0, 13], [13, 14], [14, 15], [15, 16], [0, 17], [17, 18], [18, 19], [19, 20]];
// what a finger can do (rad): its knuckle bent (+: to the palm), spread (either way, from where it rests), its joints
const LIM = {
  finger: { flex: [-0.45, 1.65], spread: 0.42, j1: [-0.1, 1.95], j2: [-0.1, 1.55] },
  thumb: { cone: 2.0, j1: [-0.3, 1.1], j2: [-0.35, 1.45] },   // (its first bone: within `cone` of where it rests: wide, the thumb
                                                              //  goes across the palm to the index and the little finger)
};

const v3 = (x = 0, y = 0, z = 0) => ({ x, y, z });
const sub = (a, b) => v3(a.x - b.x, a.y - b.y, a.z - b.z);
const add = (a, b) => v3(a.x + b.x, a.y + b.y, a.z + b.z);
const mul = (a, k) => v3(a.x * k, a.y * k, a.z * k);
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a, b) => v3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
const len = (a) => Math.hypot(a.x, a.y, a.z);
const norm = (a) => { const l = len(a) || 1e-9; return v3(a.x / l, a.y / l, a.z / l); };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };

/** The palm's frame from the points (picture units, x and z already as long as y): o the wrist, u toward the middle
 *  knuckle, v across (little finger to index), n out of the back or the front of the hand (u × v); L the palm's length. */
function frameOf(P) {
  const o = P[0], toM = sub(P[9], o), L = len(toM) || 1e-6, u = mul(toM, 1 / L);
  const a = sub(P[5], P[17]), v = norm(sub(a, mul(u, dot(a, u))));
  return { o, u, v, n: cross(u, v), L };
}
const toLocal = (F, p) => { const d = sub(p, F.o); return v3(dot(d, F.u) / F.L, dot(d, F.v) / F.L, dot(d, F.n) / F.L); };
const toWorld = (F, q) => add(F.o, add(mul(F.u, q.x * F.L), add(mul(F.v, q.y * F.L), mul(F.n, q.z * F.L))));

/** A finger's hinge: across the hand (v), square to its first bone d (local). */
const hingeOf = (d) => norm(sub(v3(0, 1, 0), mul(d, d.y)));

/** One finger's angles, in the palm's frame (s: +1 or -1, which of n the palm faces). From its four points (local). */
function anglesOf(q, s, thumb) {
  const d1 = norm(sub(q[1], q[0])), d2 = norm(sub(q[2], q[1])), d3 = norm(sub(q[3], q[2]));
  // the knuckle: bent toward the palm (the palm is to s·n), spread across (v)
  const flex = Math.atan2(d1.z * s, d1.x), spread = Math.asin(clamp(d1.y, -1, 1));
  // each joint: bent from the bone before toward the palm, about the finger's own hinge (across it: v, square to its
  //  first bone; never along a bone, so the bend does not turn over as the finger curls past the palm's normal)
  const e = hingeOf(d1);
  const bend = (a, b) => { const p = cross(mul(e, -s), a); return Math.atan2(dot(b, p), dot(a, b)); };
  return { flex, spread, j1: bend(d1, d2), j2: bend(d2, d3), d: d1, thumb };
}

/** A finger made again from its angles and its bones' lengths (over the palm's), from its knuckle (local). */
function build(base, A, lens, s) {
  const cf = Math.cos(A.flex), sf = Math.sin(A.flex), cs = Math.cos(A.spread), ss = Math.sin(A.spread);
  const d1 = A.d ?? norm(v3(cf * cs, ss, sf * cs * s));
  const e = hingeOf(d1);
  const turn = (a, ang) => { const p = cross(mul(e, -s), a); return norm(add(mul(a, Math.cos(ang)), mul(p, Math.sin(ang)))); };
  const d2 = turn(d1, A.j1), d3 = turn(d2, A.j2);
  const p1 = add(base, mul(d1, lens[0])), p2 = add(p1, mul(d2, lens[1])), p3 = add(p2, mul(d3, lens[2]));
  return [base, p1, p2, p3];
}

/** One hand, picture by picture. */
export function createHandPose(T = HP) {
  const ring = BONES.map(() => []), knuckles = [1, 5, 9, 13, 17].map(() => ({ x: [], y: [], z: [] })), rest = FINGERS.map(() => []);
  const fA = FINGERS.map(() => ({ flex: oneEuro(T.angle), spread: oneEuro(T.angle), j1: oneEuro(T.angle), j2: oneEuro(T.angle), dx: oneEuro(T.angle), dy: oneEuro(T.angle), dz: oneEuro(T.angle) }));
  const thumbRest = { x: [], y: [], z: [] };
  const fF = { ux: oneEuro(T.frame), uy: oneEuro(T.frame), uz: oneEuro(T.frame), vx: oneEuro(T.frame), vy: oneEuro(T.frame), vz: oneEuro(T.frame) };
  const fS = oneEuro(T.size);
  let seen = 0, side = 0, last = null, lastA = null, lastF = null, lastL = 0, lastT = 0, held = 0, out = null, from = null, blendT = 1, gone = true, shape = 'other';
  const fingerUp = [false, false, false, false, false], badFor = [0, 0, 0, 0, 0];
  const resetFilters = () => { for (const f of fA) for (const k in f) f[k].reset(); for (const k in fF) fF[k].reset(); };
  const api = {
    get learnt() { return seen >= T.first; },
    get shape() { return shape; },
    /** which side of the palm's frame the palm faces (-1..1), for checks */
    get side() { return side; },
    /** the bones' lengths learnt (over the palm's), for checks */
    get bones() { return ring.map((r) => median(r)); },
    /** a picture missed this hand */
    lost() { gone = true; },
    /**
     * pts: 21 points ({ x, y, z } as in the picture, 0..1; z MediaPipe's); t (s); ix: the picture's width over its height;
     * kept: the hand was not in this picture, only carried on (keep.js): its shape is kept, only moved.
     * Gives { pts (21, as given), shape, glitch (this picture was not taken), held (s) }.
     */
    step(pts, t, ix = 4 / 3, kept = false) {
      const P = pts.map((p) => v3(p.x * ix, p.y, (p.z ?? 0) * ix));
      // (carried on, not seen: the last shape, moved with it)
      if (kept && out) {
        const d = sub(mul(add(P[0], P[9]), 0.5), mul(add(out[0], out[9]), 0.5));
        out = out.map((p) => add(p, d)); last = P; lastT = t;
        return { pts: unpack(out, ix), shape, glitch: false, kept: true };
      }
      const F = frameOf(P), dt = lastT ? Math.max(1e-3, t - lastT) : 1 / 30;
      const back = gone; gone = false;
      // 1. the bones, against those learnt
      const r = BONES.map(([a, b]) => len(sub(P[b], P[a])) / F.L);
      let wrong = 0, worst = 0; const badFinger = [false, false, false, false, false];
      if (seen >= T.first) r.forEach((x, i) => { const m = median(ring[i]); const e = m > 0 ? Math.abs(x - m) / m : 0; if (e > T.bad) { wrong++; badFinger[Math.floor(i / 4)] = true; } worst = Math.max(worst, e); });
      // (which side of n the palm faces: the way the fingers bend, kept while the hand is open)
      const L0 = FINGERS.map((f) => f.map((i) => toLocal(F, P[i])));
      // (the axis each joint turns about: toward the palm, a bone along u turned toward s·n turns about -s·v; so the
      //  palm's side is against the sum of the axes' v. Sticky: it changes only when the fingers say so clearly, for long)
      { let sum = 0; for (let k = 1; k < 5; k++) { const q = L0[k], d1 = norm(sub(q[1], q[0])), d2 = norm(sub(q[2], q[1])), d3 = norm(sub(q[3], q[2])); sum -= cross(d1, d2).y + cross(d2, d3).y; }
        if (Math.abs(sum) > 0.5) side = side === 0 ? Math.sign(sum) * 0.5 : clamp(side + Math.sign(sum) * 0.08, -1, 1);
      }
      const s = side >= 0 ? 1 : -1;
      // 2. the angles, held to what a hand can do
      const A = L0.map((q, k) => anglesOf(q, s, k === 0));
      // (a jump in one picture: the palm turned too far, a joint bent too far, the size changed too much)
      let jump = false;
      if (lastF && !back) {
        if (Math.acos(clamp(dot(F.u, lastF.u), -1, 1)) > T.turn || Math.acos(clamp(dot(F.v, lastF.v), -1, 1)) > T.turn) jump = true;
        if (Math.abs(Math.log(F.L / lastL)) > T.sizeJump) jump = true;
        // (one finger jumping while the others stay is wrong; all of them closing or opening at once is a hand closing
        //  quickly, between two pictures, and taken at once)
        const moved = [1, 2, 3, 4].map((k) => Math.max(...['flex', 'j1', 'j2'].map((j) => Math.abs(A[k][j] - lastA[k][j]))));
        const together = moved.filter((m) => m > T.jump * 0.5).length >= 3;
        if (!together && moved.some((m) => m > T.jump)) jump = true;
        if (!jump && Math.acos(clamp(dot(A[0].d, lastA[0].d), -1, 1)) > T.jump) jump = true;
      }
      const glitch = seen >= T.first && (wrong >= T.many || worst > T.worse || jump);
      if (glitch && out && held < T.hold) {
        held++; lastT = t;
        return { pts: unpack(out, ix), shape, glitch: true, held };
      }
      const taken = held > 0 || back; held = 0;
      if (taken && out) { from = out; blendT = 0; resetFilters(); }
      // learnt from a good picture
      if (!glitch || seen < T.first) {
        r.forEach((x, i) => { ring[i].push(x); if (ring[i].length > T.learn) ring[i].shift(); });
        [1, 5, 9, 13, 17].forEach((i, k) => { const q = toLocal(F, P[i]); for (const c of ['x', 'y', 'z']) { knuckles[k][c].push(q[c]); if (knuckles[k][c].length > T.learn) knuckles[k][c].shift(); } });
        A.forEach((a, k) => { if (k > 0 && a.flex < 0.25) { rest[k].push(a.spread); if (rest[k].length > T.learn) rest[k].shift(); } });
        for (const c of ['x', 'y', 'z']) { thumbRest[c].push(A[0].d[c]); if (thumbRest[c].length > T.learn) thumbRest[c].shift(); }
        seen++;
      }
      // one finger wrong (its bones): its last angles kept
      // (held for HP.hold pictures at most: a finger that stays so is so, and is taken)
      A.forEach((a, k) => { badFor[k] = badFinger[k] ? badFor[k] + 1 : 0; if (badFinger[k] && badFor[k] <= T.hold && lastA && seen >= T.first) Object.assign(a, lastA[k], { d: { ...lastA[k].d } }); });
      // held to a hand's reach, then filtered
      const C = A.map((a, k) => {
        if (k === 0) {
          // the thumb: its first bone within a cone round where it rests, its joints held to theirs
          const R = norm(v3(median(thumbRest.x), median(thumbRest.y), median(thumbRest.z))), lim = LIM.thumb;
          let d = a.d; const ang = Math.acos(clamp(dot(d, R), -1, 1));
          if (ang > lim.cone) { const p = norm(sub(d, mul(R, dot(d, R)))); d = add(mul(R, Math.cos(lim.cone)), mul(p, Math.sin(lim.cone))); }
          d = norm(v3(fA[0].dx.at(d.x, t), fA[0].dy.at(d.y, t), fA[0].dz.at(d.z, t)));
          return { d, flex: Math.atan2(d.z * s, d.x), spread: 0, j1: fA[0].j1.at(clamp(a.j1, ...lim.j1), t), j2: fA[0].j2.at(clamp(a.j2, ...lim.j2), t), dev: ang };
        }
        const lim = LIM.finger, r0 = rest[k].length ? median(rest[k]) : 0;
        const c = { flex: clamp(a.flex, ...lim.flex), spread: r0 + clamp(a.spread - r0, -lim.spread, lim.spread), j1: clamp(a.j1, ...lim.j1), j2: clamp(a.j2, ...lim.j2) };
        for (const j in c) c[j] = fA[k][j].at(c[j], t);
        return c;
      });
      lastA = A.map((a) => ({ ...a, d: { ...a.d } }));
      // 3. the palm's frame, filtered
      const u = norm(v3(fF.ux.at(F.u.x, t), fF.uy.at(F.u.y, t), fF.uz.at(F.u.z, t)));
      let v = v3(fF.vx.at(F.v.x, t), fF.vy.at(F.v.y, t), fF.vz.at(F.v.z, t)); v = norm(sub(v, mul(u, dot(v, u))));
      // 4. its size: smoothed, and no faster than T.grow
      let L = fS.at(F.L, t);
      if (lastL && !taken) { const g = T.grow * dt; L = clamp(L, lastL * Math.exp(-g), lastL * Math.exp(g)); }
      lastL = L; lastF = F; lastT = t; last = P;
      // made again: the palm as learnt, the fingers from their angles
      const G = { o: P[0], u, v, n: cross(u, v), L };
      const kn = knuckles.map((k) => v3(median(k.x), median(k.y), median(k.z)));
      const bl = (i) => median(ring[i]);
      const Q = new Array(21); Q[0] = v3(0, 0, 0);
      FINGERS.forEach((f, k) => {
        const lens = k === 0 ? [bl(1), bl(2), bl(3)] : [bl(k * 4 + 1), bl(k * 4 + 2), bl(k * 4 + 3)];
        const pts4 = build(kn[k], C[k], lens, s); f.forEach((i, j) => { Q[i] = pts4[j]; });
      });
      let W = Q.map((q) => toWorld(G, q));
      // (keep the hand where it is seen: its palm's middle where the picture has it)
      { const d = sub(mul(add(P[0], P[9]), 0.5), mul(add(W[0], W[9]), 0.5)); W = W.map((p) => add(p, d)); }
      // 5. back, or a jump taken: to it over T.blend s
      if (from && blendT < 1) {
        // (from the picture it is taken in: that one still mostly the old shape)
        blendT = taken ? 0.25 : Math.min(1, blendT + dt / T.blend);
        const d = sub(mul(add(W[0], W[9]), 0.5), mul(add(from[0], from[9]), 0.5));
        W = W.map((p, i) => { const f = add(from[i], d); return add(f, mul(sub(p, f), blendT)); });
        if (blendT >= 1) from = null;
      }
      out = W;
      // 6. its shape, from the angles, with a margin
      // (as hands.js shapeOf has it, a finger up when its tip is further from the wrist than its middle joint by 12%;
      //  here with a margin each way, so a shape between two does not flicker)
      { const dw = (i) => Math.hypot(out[i].x - out[0].x, out[i].y - out[0].y); [[8, 6], [12, 10], [16, 14], [20, 18]].forEach(([tip, pip], j) => { const r = dw(tip) / (dw(pip) || 1e-6); if (r > 1.12 + T.margin) fingerUp[j + 1] = true; else if (r < 1.12 - T.margin) fingerUp[j + 1] = false; }); }
      // (the thumb out, as shapeOf has it: its tip away from the little finger's knuckle and the index's)
      { const dd = (a, b) => Math.hypot(out[a].x - out[b].x, out[a].y - out[b].y) / (Math.hypot(out[9].x - out[0].x, out[9].y - out[0].y) || 1e-6), a = dd(4, 17), b = dd(4, 5);
        if (a > 0.95 + T.margin && b > 0.45 + T.margin) fingerUp[0] = true; else if (a < 0.95 - T.margin || b < 0.45 - T.margin) fingerUp[0] = false; }
      const [thumb, index, middle, ring_, pinky] = fingerUp, n = index + middle + ring_ + pinky;
      shape = n === 4 && thumb ? 'open' : index && middle && !ring_ && !pinky ? 'three' : index && !middle && !ring_ && !pinky ? 'point' : n === 0 ? 'fist' : n >= 3 ? 'open' : 'other';
      return { pts: unpack(out, ix), shape, glitch: false };
    },
  };
  return api;
}
const unpack = (W, ix) => W.map((p) => ({ x: p.x / ix, y: p.y, z: p.z / ix }));

/** Both hands, as the game reads them ({ left, right }, each { pts, shape, palm, tip, kept? }): their shapes made sound.
 *  The shape the game reads is the cleaned one unless the hand is not yet learnt. Pinch (its own measure) is left. */
export function createHandPoses(T = HP) {
  const H = { left: createHandPose(T), right: createHandPose(T) };
  const stats = { glitches: 0, pictures: 0 }, pinch = { left: null, right: null };
  return {
    stats, poses: H,
    step(hands, t, ix = 4 / 3) {
      const out = { ...hands };
      for (const k of ['left', 'right']) {
        const h = hands[k];
        if (!h?.pts || h.pts.length < 21) { H[k].lost(); continue; }
        const r = H[k].step(h.pts, t, ix, Boolean(h.kept)); stats.pictures++; if (r.glitch) stats.glitches++;
        // (the pinch, thumb to index, from the tracking's own points as before (steer.js, its tuning), held through a glitch)
        if (!r.glitch) pinch[k] = pinchOf(h.pts);
        const m = r.pts;
        out[k] = { ...h, pts: m, palm: { x: (m[0].x + m[9].x) / 2, y: (m[0].y + m[9].y) / 2 }, tip: { x: m[8].x, y: m[8].y }, shape: H[k].learnt && !h.kept ? r.shape : h.shape, rawShape: h.shape, glitch: r.glitch, pinch: h.pinch ?? pinch[k] };
      }
      return out;
    },
  };
}

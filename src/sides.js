// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: which hand is the left and which the right (the owner: with one hand in the picture, or the two close
// together, left and right were mixed up). MediaPipe's own name for a hand is least sure just then: a lone hand, or two
// touching, crossed, near the middle. So, for each picture's hands (already as the player sees them, x mirrored):
//  1. the body's wrists (pose points 15 left, 16 right): each hand goes to the body wrist nearest its own; the body
//     knows which arm is which even with the hands crossed or touching;
//  2. a hand already known stays that hand from picture to picture, by where it was and was going (a hand that falls
//     out for a moment keeps its place for SIDE.track s); a disagreement with 1 (or 3) must last SIDE.hold s before
//     the names change, so they never swap for a picture;
//  3. with no body wrist to go by: which side of the body (the shoulders' middle, or the nose; the picture's middle
//     only if no body was ever seen) the hand is on, with MediaPipe's name as a weak vote (learnt the right way round
//     from the pictures where the body says which hand is which, or both hands are seen well apart);
//  4. two hands become one (touching): the one left is the hand it is nearest to where that hand was going.
// (From the owner, again: one hand alone, or the two close, still mixed up. Three things the real camera does:
//  0. one hand found twice: told to find two, and made to take a half-seen hand, MediaPipe finds the same hand again a
//     little off it, a false second hand, which took the other hand's name (a lone left hand was the right as well, and
//     now and then only the right). Two hands lying over each other, point for point (closer than SIDE.same of a palm),
//     are one: the copy is dropped, the one kept that is nearer where the hand was going (or MediaPipe surer of);
//  1b. the body's wrists not found (hands held up near the camera), its elbows still: each hand goes to the nearer
//     elbow, as it would to the wrist;
//  3b. a hand first seen with nothing else to go by: MediaPipe's name, once it is learnt the right way round and it is
//     sure (SIDE.sureName), counts for more (SIDE.trust) than the side of the body: a left hand raised across the
//     middle was the right.)
// Pure but for its own memory: tested (tests/unit/sides.test.mjs).

export const SIDE = { seen: 0.5, hold: 0.3, track: 0.5, near: 0.12, apart: 0.15, vote: 0.12, lone: 0.2, tip: 0.03, same: 0.45, trust: 0.4, sureName: 0.8, learnt: 4 };

const L = 'left', R = 'right';
const other = (k) => (k === L ? R : L);
const vis = (p, T) => (p && (p.v ?? 1) >= T.seen ? p : null);
const d2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const wristOf = (h) => h.pts?.[0] ?? h.palm;

export function createSides(T = SIDE) {
  const S = { left: null, right: null };          // each: { x, y, vx, vy, at } of its palm
  let votes = 0, centre = null, pend = null, pendAt = 0;
  const api = { votes: 0 };

  const guess = (k, now) => {
    const s = S[k]; if (!s || now - s.at > T.track) return null;
    const dt = Math.min(now - s.at, 0.15);
    return { x: s.x + s.vx * dt, y: s.y + s.vy * dt };
  };
  // MediaPipe's name, as the player's side: its 'Left' is the player's right when the picture is not a mirror (learnt)
  const named = (h) => (!h.said ? 0 : ((h.said === 'Left') === (votes >= 0) ? 1 : -1) * Math.min(1, h.sure ?? 0));
  // (the same hand found twice: how far apart, point for point, over the palm's length)
  const palmLen = (h) => (h.pts?.length >= 10 ? Math.hypot(h.pts[9].x - h.pts[0].x, h.pts[9].y - h.pts[0].y) : 0.08) || 0.08;
  const apartOf = (a, b) => { if (!(a.pts?.length >= 21 && b.pts?.length >= 21)) return d2(a.palm, b.palm) / 0.08; let s = 0; for (let i = 0; i < 21; i++) s += d2(a.pts[i], b.pts[i]); return s / 21 / Math.max(palmLen(a), palmLen(b)); };
  // how badly hand h fits side k, by the evidence of this picture alone
  const misfit = (h, k, W) => {
    if (W.left || W.right) {
      if (W[k]) return d2(wristOf(h), W[k]);
      return Math.max(0, T.lone * 2 - d2(wristOf(h), W[other(k)]));   // (only the other wrist seen: far from it fits)
    }
    // (no wrists, the elbows: the hand goes to the nearer; with one elbow seen, a hand within a forearm of it (about
    //  the shoulders' width, as seen) is its)
    if (E.left || E.right) {
      if (E.left && E.right) return d2(wristOf(h), E[k]);
      const arm = (span ?? 0.25) * 1.2, d = d2(wristOf(h), E[k] ?? E[other(k)]);
      return E[k] ? Math.max(0, d - arm) : Math.max(0, arm - d);
    }
    const nm = named(h), trusted = Math.abs(votes) >= T.learnt && Math.abs(nm) >= T.sureName;
    const cx = centre ?? 0.5, right = (h.palm.x - cx) * 2 + (trusted ? T.trust : T.vote) * nm;
    return k === R ? -right : right;
  };
  const pick = (seen, cost) => {
    if (seen.length === 1) return cost(seen[0], L) <= cost(seen[0], R) ? [L] : [R];
    const [a, b] = seen;
    return cost(a, L) + cost(b, R) <= cost(a, R) + cost(b, L) ? [L, R] : [R, L];
  };

  let E = { left: null, right: null }, span = null;
  api.dups = 0;
  api.step = (seen, pose, now) => {
    seen = seen.slice(0, 2);
    // (one hand found twice: the copy dropped)
    if (seen.length === 2 && apartOf(seen[0], seen[1]) < T.same) {
      const g = [guess(L, now), guess(R, now)].filter(Boolean);
      const near = (h) => (g.length ? Math.min(...g.map((q) => d2(h.palm, q))) : 0) - 0.01 * (h.sure ?? 0);
      seen = [near(seen[0]) <= near(seen[1]) ? seen[0] : seen[1]]; api.dups++;
    }
    const W = { left: vis(pose?.[15], T), right: vis(pose?.[16], T) };
    E = { left: vis(pose?.[13], T), right: vis(pose?.[14], T) };
    const sl = vis(pose?.[11], T), sr = vis(pose?.[12], T), nose = vis(pose?.[0], T);
    if (sl && sr) { centre = (sl.x + sr.x) / 2; span = d2(sl, sr); } else if (nose) centre = nose.x;
    const out = { left: null, right: null };
    if (!seen.length) { pend = null; return out; }

    // the evidence of this picture
    const ev = pick(seen, (h, k) => misfit(h, k, W));
    // where the hands known were going
    const G = { left: guess(L, now), right: guess(R, now) };
    let co = null;
    if (G.left || G.right) {
      // (two close, crossing or one hiding the other: MediaPipe's name tips it, a little)
      const far = (h, k) => (G[k] ? d2(h.palm, G[k]) : T.near) + (W.left || W.right ? 0 : T.tip * Math.max(0, -named(h) * (k === R ? 1 : -1)));
      const dist = (h, k) => (G[k] ? d2(h.palm, G[k]) : T.near);
      const c = pick(seen, far);
      // (only if the hands are where a known hand could be: a hand far from both is new, and the evidence names it)
      if (c.some((k, i) => G[k] && dist(seen[i], k) < T.near)) co = c;
    }
    let names = ev;
    // (with no body wrist, the side of the body alone does not overturn a hand known: MediaPipe's name must say so too)
    // (and with no part of the body seen in this picture at all, a hand known is never renamed; with only one elbow (a
    //  guess, by a forearm's length), only a hand never yet named by the body is: a hand first named by the side alone
    //  (the body not found in that picture) is put right as soon as the body is seen)
    const body = Boolean(W.left || W.right || E.left || E.right), strong = Boolean(W.left || W.right || (E.left && E.right));
    const proven = co && co.every((k) => S[k]?.proven);
    const weak = !strong && (!pose || (body && proven) || (!body && seen.some((h, i) => Math.sign(named(h)) !== (ev[i] === R ? 1 : -1) || Math.abs(named(h)) < 0.6)));
    if (co && weak) names = co;   // (a body picture's disagreement waiting (pend) is not forgotten for a picture without the body)
    else if (co && co.join() !== ev.join()) {
      const sig = ev.join();
      if (pend !== sig) { pend = sig; pendAt = now; }
      if (now - pendAt < T.hold) names = co; else pend = null;
    } else pend = null;

    // the names learnt the right way round: from the body's wrists, or two hands well apart
    const sure = W.left && W.right ? names : seen.length === 2 && Math.abs(seen[0].palm.x - seen[1].palm.x) > T.apart
      ? (seen[0].palm.x < seen[1].palm.x ? [L, R] : [R, L]) : null;
    if (sure) seen.forEach((h, i) => {
      if (!h.said || (h.sure ?? 0) < 0.6) return;
      const saysRightIfLeftIsRight = h.said === 'Left';
      votes = Math.max(-30, Math.min(30, votes + ((sure[i] === R) === saysRightIfLeftIsRight ? 1 : -1)));
    });
    api.votes = votes;

    seen.forEach((h, i) => {
      const k = names[i], s = S[k];
      if (s && now - s.at > 1e-4 && now - s.at < 0.3) {
        const dt = now - s.at;
        s.vx += ((h.palm.x - s.x) / dt - s.vx) * 0.5; s.vy += ((h.palm.y - s.y) / dt - s.vy) * 0.5;
        s.x = h.palm.x; s.y = h.palm.y; s.at = now;
        if (body && names[i] === ev[i]) s.proven = true;
      } else S[k] = { x: h.palm.x, y: h.palm.y, vx: 0, vy: 0, at: now, proven: body && names[i] === ev[i] };
      out[k] = h;
    });
    // (a hand renamed: the name it had is forgotten where it was, so the old name does not linger there for the next
    //  picture's MediaPipe name to tip it back)
    const renamed = Boolean(co && names.join() !== co.join());
    if (renamed) for (const k of [L, R]) if (!out[k] && S[k] && seen.some((h) => d2(h.palm, S[k]) < T.near * 0.5)) S[k] = null;
    return out;
  };
  api.reset = () => { S.left = S.right = null; votes = 0; centre = null; pend = null; api.votes = 0; };
  return api;
}

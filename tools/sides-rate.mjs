// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: which hand is which, before (MediaPipe's names and place, as it was) and after (sides.js), on made-up
// pictures (tools/sides-seq.mjs): hands named wrong, and names swapped. No webcam. node tools/sides-rate.mjs
import { SCENES, picturesOf, score } from './sides-seq.mjs';
import { seenOf } from '../src/camera.js';
import { createSides } from '../src/sides.js';

// the way it was (camera.js before this change), kept here to be measured against
function before() {
  const SIDES = { votes: 0 };
  return (list, sides) => {
    const hands = { left: null, right: null };
    const seen = seenOf(list, sides).map((h, i) => ({ ...h, i }));
    seen.sort((a, b) => a.palm.x - b.palm.x);
    if (seen.length >= 2 && seen[0].said && seen[1].said && seen[0].said !== seen[1].said && seen[1].palm.x - seen[0].palm.x > 0.15) SIDES.votes = Math.max(-30, Math.min(30, SIDES.votes + (seen[1].said === 'Left' ? 1 : -1)));
    const leftIsRight = SIDES.votes >= 0, sideOf = (h) => (h.said === 'Left') === leftIsRight;
    if (seen.length === 1) { const h = seen[0]; if (h.said && h.sure > 0.6) { if (sideOf(h)) hands.right = h; else hands.left = h; } else if (h.palm.x > 0.45) hands.right = h; else hands.left = h; }
    else if (seen.length >= 2) { const a = seen[0], b = seen[seen.length - 1]; if (a.said && b.said && a.said !== b.said && a.sure > 0.85 && b.sure > 0.85 && sideOf(a) && !sideOf(b)) { hands.right = a; hands.left = b; } else { hands.left = a; hands.right = b; } }
    const got = []; if (hands.left) got[hands.left.i] = 'left'; if (hands.right) got[hands.right.i] = 'right'; return got;
  };
}
function after() {
  const s = createSides();
  return (list, sides, pose, now) => {
    const seen = seenOf(list, sides).map((h, i) => ({ ...h, i }));
    const o = s.step(seen, pose, now), got = [];
    if (o.left) got[o.left.i] = 'left'; if (o.right) got[o.right.i] = 'right'; return got;
  };
}
for (const [title, opt] of [['as made', {}], ['harder: names wrong 40%, body lost 30%, hands lost 10%, body wrists off by 5 cm', { flip: 0.4, poseLost: 0.3, lost: 0.1, wobble: 0.05 }]]) {
console.log('\n' + title);
const rows = [];
let tb = { wrong: 0, total: 0, swaps: 0 }, ta = { wrong: 0, total: 0, swaps: 0 };
for (const scene of Object.keys(SCENES)) {
  let b = { wrong: 0, total: 0, swaps: 0 }, a = { wrong: 0, total: 0, swaps: 0 };
  for (let seed = 1; seed <= 20; seed++) {
    const pics = picturesOf(scene, { seed, ...opt });
    const fb = before(), fa = after();
    const sb = score(pics, (p) => fb(p.list, p.sides)), sa = score(pics, (p) => fa(p.list, p.sides, p.pose, p.now));
    for (const k of ['wrong', 'total', 'swaps']) { b[k] += sb[k]; a[k] += sa[k]; tb[k] += sb[k]; ta[k] += sa[k]; }
  }
  const pc = (x) => (100 * x.wrong / Math.max(1, x.total)).toFixed(1) + '%';
  rows.push(`${scene.padEnd(44)} wrong ${pc(b).padStart(6)} -> ${pc(a).padStart(6)}   swaps ${String(b.swaps).padStart(4)} -> ${String(a.swaps).padStart(4)}`);
}
console.log(rows.join('\n'));
console.log(`${'all (20 runs each, 100 pictures)'.padEnd(44)} wrong ${(100 * tb.wrong / tb.total).toFixed(1).padStart(5)}% -> ${(100 * ta.wrong / ta.total).toFixed(1).padStart(5)}%   swaps ${String(tb.swaps).padStart(4)} -> ${String(ta.swaps).padStart(4)}`);
}

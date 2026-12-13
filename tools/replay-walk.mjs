// MAGICIAN: a recorded motion (K in the game: numbers only) played back through the walking (walk.js), frame by frame
// at the times it was recorded: when it walked, each step, and how fast. For tuning off line; recordings are not
// committed.   node tools/replay-walk.mjs magician-motion-....json [big]
import { readFileSync } from 'node:fs';
import { createShoulderWalk, WALK } from '../src/walk.js';
const file = process.argv[2]; if (!file) { console.log('usage: node tools/replay-walk.mjs <recording.json> [big]'); process.exit(1); }
if (process.argv[3]) WALK.big = Number(process.argv[3]);
const { frames } = JSON.parse(readFileSync(file, 'utf8'));
const w = createShoulderWalk(); let prev = frames[0]?.t ?? 0, was = false, steps = 0, walkT = 0;
for (const f of frames) {
  const dt = Math.max(0, (f.t - prev) / 1000); prev = f.t;
  const pose = f.pose ? f.pose.map(([x, y, z, v]) => ({ x, y, z, v })) : null;
  const busy = Boolean(f.l && (f.ls === 'fist'));
  const o = w.step(dt, pose, busy);
  if (o.stepped) steps++;
  if (w.walking) walkT += dt;
  if (w.walking !== was) { console.log(`${((f.t - frames[0].t) / 1000).toFixed(2)} s  ${w.walking ? 'walks' : 'stands'}`); was = w.walking; }
}
console.log(JSON.stringify({ seconds: +((frames.at(-1).t - frames[0].t) / 1000).toFixed(1), steps, walking: +walkT.toFixed(1), big: WALK.big }));

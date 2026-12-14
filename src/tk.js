// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: Water, the spell: water moved by the hand without touching it (telekinesis). What the hands mean, only;
// tkwater.js does what it says. Its page has to be open in the book; then:
//   lift      the right index pointed at the pond and held: water rises from where it points and comes to the hand
//   follow    held, it goes where the right hand goes (whatever its shape, but as below)
//   sphere    the right hand closed: the water is drawn tight into a ball
//   burst     the ball (a fist held a moment) and the hand spread at once: it bursts into drops
//   stretch   the left hand brought up open beside it: the hands apart draw it long, together press it small
//   vortex    the right index drawn round in circles: it spins into a whirl
//   throw     the right hand flicked quickly: it flies the way the hand went
//   return    the right palm turned down to the ground and held: it goes back into the pond
//   drop      the right hand lost: it falls
// One gesture for each, none of them anything else's while the water is held (main.js keeps the wheel, floating,
// walking and the page from taking them). Pure: tested (tests/unit/tk.test.mjs).
import { palmUp } from './levitate.js';

export const TK = {
  hold: 0.3,      // s the index is held pointed at the water before it rises
  cool: 0.6,      // s after the water is let go before it can be lifted again
  flick: 2.6,     // view widths a second: the hand this quick throws
  down: 0.55,     // the palm this far turned to the ground ...
  downHold: 0.45, // ... for this long gives it back
  lost: 0.5,      // s without the right hand: it falls
  fist: 0.3,      // s a fist is held before spreading bursts it
  spread: 0.3,    // s after the fist opens: spread within this, it bursts
  turns: 1.25,    // circles of the index to whirl it
  turnsIn: 1.8,   // s the circles are counted over
};

const open = (h) => h && (h.shape === 'open' || h.shape === 'three');

export function createTK(T = TK) {
  let state = 'idle', pointT = 0, cool = 0, lost = 0, fistT = 0, sinceFist = 9, downT = 0;
  let drawn = false, form = 'blob', stretch = 1, d0 = 0, spin = 0, cx = null, cy = null, ang = null, turns = [], px = null, py = null, vx = 0, vy = 0;
  const api = {
    get state() { return state; },
    /** 'blob' or 'sphere' */
    get form() { return form; },
    /** 1 as it is; above, drawn long between the hands; below, pressed small */
    get stretch() { return stretch; },
    /** 0..1 how much it whirls */
    get spin() { return spin; },
    /** the right hand's speed (view widths a second), for the throw */
    get vel() { return { x: vx, y: vy }; },
    /** the water let go (by the game: it was lost some other way) */
    reset() { state = 'idle'; cool = T.cool; form = 'blob'; stretch = 1; spin = 0; d0 = 0; turns = []; },
    /**
     * One frame. f: { left, right } as hands.js reads them (shape, palm, tip, pts); open: the Water page is open;
     * canLift(tip): the index points at the pond, within reach. Gives a list of what happened: 'lift', 'throw',
     * 'burst', 'return', 'drop', 'sphere', 'stretch', 'vortex' (the last three as each is first made, for the lessons).
     */
    step(dt, f, { open: pageOpen = true, canLift = () => false } = {}) {
      const ev = [], r = f?.right ?? null, l = f?.left ?? null;
      cool = Math.max(0, cool - dt);
      // (the right hand's speed, smoothed a little: a flick is quick and short)
      if (r) { if (px != null && dt > 0) { const k = Math.min(1, dt * 18); vx += ((r.palm.x - px) / dt - vx) * k; vy += ((r.palm.y - py) / dt - vy) * k; } px = r.palm.x; py = r.palm.y; }
      else { px = py = null; vx *= 0.8; vy *= 0.8; }
      if (state === 'idle') {
        pointT = pageOpen && cool <= 0 && r?.shape === 'point' && canLift(r.tip) ? pointT + dt : 0;
        if (pointT >= T.hold) { state = 'held'; pointT = 0; lost = 0; fistT = 0; sinceFist = 9; downT = 0; form = 'blob'; stretch = 1; spin = 0; d0 = 0; turns = []; ang = null; ev.push('lift'); }
        return ev;
      }
      // ---- held ----
      if (!pageOpen) { api.reset(); ev.push('drop'); return ev; }
      if (!r) { if ((lost += dt) > T.lost) { api.reset(); ev.push('drop'); } return ev; }
      lost = 0;
      // thrown
      if (Math.hypot(vx, vy) > T.flick) { api.reset(); ev.push('throw'); return ev; }
      // given back: the palm turned down and held
      const up = r.pts ? palmUp(r.pts, 'right') : 0;
      downT = up < -T.down ? downT + dt : 0;
      if (downT >= T.downHold) { api.reset(); ev.push('return'); return ev; }
      // the ball, and spread: burst
      if (r.shape === 'fist') { fistT += dt; sinceFist = 0; if (form !== 'sphere') { form = 'sphere'; ev.push('sphere'); } }
      else {
        sinceFist += dt;
        if (open(r) && fistT >= T.fist && sinceFist <= T.spread) { api.reset(); ev.push('burst'); return ev; }
        if (sinceFist > T.spread) { fistT = 0; form = 'blob'; }
      }
      // drawn out or pressed by both hands
      if (open(l) && (open(r) || r.shape === 'fist')) {
        const d = Math.hypot(l.palm.x - r.palm.x, l.palm.y - r.palm.y);
        if (!d0) { d0 = Math.max(0.12, d); }
        const s = Math.max(0.45, Math.min(2.6, d / d0));
        if (Math.abs(s - 1) > 0.25 && !drawn) { drawn = true; ev.push('stretch'); }
        stretch += (s - stretch) * Math.min(1, dt * 10);
      } else { d0 = 0; drawn = false; stretch += (1 - stretch) * Math.min(1, dt * 4); }
      // whirled: the index drawn round
      if (r.shape === 'point') {
        cx = cx == null ? r.tip.x : cx + (r.tip.x - cx) * Math.min(1, dt * 2.5); cy = cy == null ? r.tip.y : cy + (r.tip.y - cy) * Math.min(1, dt * 2.5);
        const a = Math.atan2(r.tip.y - cy, r.tip.x - cx), far = Math.hypot(r.tip.x - cx, r.tip.y - cy);
        if (ang != null && far > 0.015) { let da = a - ang; da = Math.atan2(Math.sin(da), Math.cos(da)); turns.push([dt, da]); }
        ang = a;
      } else { ang = null; cx = cy = null; turns = []; }
      let span = 0, sum = 0; for (let i = turns.length - 1; i >= 0 && span < T.turnsIn; i--) { span += turns[i][0]; sum += turns[i][1]; }
      if (turns.length > 120) turns.splice(0, turns.length - 120);
      const whirling = Math.abs(sum) / (2 * Math.PI) >= T.turns;
      if (whirling && spin < 0.5 && spin + dt * 3 >= 0.5) ev.push('vortex');
      spin = Math.max(0, Math.min(1, spin + (whirling ? dt * 3 : -dt * 1.2)));
      return ev;
    },
  };
  return api;
}

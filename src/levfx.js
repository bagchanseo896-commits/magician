// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: what floating looks and sounds like (levitate.js decides it): motes of light rising round the feet and a
// few streaks of wind turning under them, a glow drifting up off each hand, a low hum that swells as they rise and
// sinks as they come down, and a puff of dust where they land. The grass under them is pressed out by the wind
// (world.update's lift). Nothing is made each frame: the marks are the game's pooled particles (fx); fewer on battery.
const R = Math.random, rnd = (s) => (R() - 0.5) * 2 * s;

export function createLevFx({ fx, sound = null, camera, low = () => false }) {
  const ctx = sound?.ctx ?? null;
  let hum = null, osc = null, acc = 0, accHand = 0, was = 0;
  const v = { x: 0, y: 0, z: 0 };
  function humOn() {
    if (hum || !ctx || ctx.state !== 'running') return;
    hum = ctx.createGain(); hum.gain.value = 0;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520; lp.Q.value = 2;
    osc = [ctx.createOscillator(), ctx.createOscillator(), ctx.createOscillator()];
    osc[0].type = 'sine'; osc[0].frequency.value = 110; osc[1].type = 'triangle'; osc[1].frequency.value = 165.4; osc[2].type = 'sine'; osc[2].frequency.value = 220.7;
    for (const o of osc) { o.connect(lp); o.start(); }
    lp.connect(hum); hum.connect(ctx.destination);
  }
  /** One frame. feet: where they stand {x, y, z}; lift: m above the ground; rise: m/s up (+) or down (-); hands:
   *  the picture's hands (for the glow off them) or null; floating: whether it is held. */
  return {
    update(dt, feet, lift, rise, hands, floating) {
      const on = lift > 0.05 || floating;
      if (on) humOn();
      if (hum) {
        const loud = sound?.quiet ? 0 : on ? 0.035 + Math.min(0.09, Math.abs(rise) * 0.06) : 0;
        hum.gain.setTargetAtTime(loud, ctx.currentTime, 0.12);
        osc[0].frequency.setTargetAtTime(110 + lift * 9 + rise * 12, ctx.currentTime, 0.15);
        osc[1].frequency.setTargetAtTime(165.4 + lift * 13 + rise * 18, ctx.currentTime, 0.15);
      }
      if (on) {
        const k = low() ? 0.4 : 1, gy = feet.y - lift;
        // motes off the ground under them, and the wind turning there
        acc += dt * 34 * k * (0.4 + Math.min(1, lift));
        for (; acc >= 1; acc--) {
          const a = R() * 6.283, r = 0.4 + R() * 0.9, turn = 1.6;
          if (R() < 0.75) fx.spawn({ kind: 3, x: feet.x + Math.cos(a) * r, y: gy + 0.1 + R() * Math.min(lift, 1.5), z: feet.z + Math.sin(a) * r, vx: -Math.sin(a) * turn, vy: 0.6 + R() * 0.9 + Math.max(0, rise), vz: Math.cos(a) * turn, life: 0.9 + R() * 0.6, size: [0.07, 0.03], colour: [0.75, 0.92, 1], drag: 0.8 });
          else fx.spawn({ kind: 5, x: feet.x + Math.cos(a) * r, y: gy + 0.15 + R() * 0.4, z: feet.z + Math.sin(a) * r, vx: -Math.sin(a) * 3, vy: 0.4, vz: Math.cos(a) * 3, life: 0.6 + R() * 0.3, size: [0.03, 0.03], colour: [0.85, 0.95, 1], alpha: 0.5, rot: 20 + 20 * R(), drag: 1.2 });
        }
        // a glow rising off each hand (where the hand is in the picture, a little way in front of the eye)
        if (hands && camera) {
          accHand += dt * 14 * k;
          for (; accHand >= 1; accHand--) for (const h of [hands.left, hands.right]) {
            if (!h?.palm) continue;
            v.x = (h.palm.x * 2 - 1); v.y = -(h.palm.y * 2 - 1);
            const p = camera.position, e = camera.matrixWorld.elements, d = 0.75;
            // (camera space to the world: right, up and forward from the camera's matrix)
            const fwx = -e[8], fwy = -e[9], fwz = -e[10], sx = v.x * d * 0.65 * camera.aspect, sy = v.y * d * 0.65;
            fx.spawn({ kind: 3, x: p.x + fwx * d + e[0] * sx + e[4] * sy + rnd(0.04), y: p.y + fwy * d + e[1] * sx + e[5] * sy, z: p.z + fwz * d + e[2] * sx + e[6] * sy + rnd(0.04), vx: rnd(0.1), vy: 0.35 + R() * 0.3, vz: rnd(0.1), life: 0.7 + R() * 0.4, size: [0.018, 0.018], colour: [0.85, 0.95, 1], drag: 0.5 });
          }
        }
      }
      // landing: a puff of dust round the feet
      if (was > 0.25 && lift <= 0.02) {
        const n = low() ? 8 : 16;
        for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + rnd(0.2); fx.spawn({ kind: 2, x: feet.x + Math.cos(a) * 0.3, y: feet.y + 0.08, z: feet.z + Math.sin(a) * 0.3, vx: Math.cos(a) * (1.2 + R()), vy: 0.25 + R() * 0.3, vz: Math.sin(a) * (1.2 + R()), life: 0.7 + R() * 0.4, size: [0.25, 0.6], colour: [0.72, 0.66, 0.55], drag: 2.4 }); }
      }
      was = lift;
    },
  };
}

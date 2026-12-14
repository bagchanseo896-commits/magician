// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: where a hand touches the world, shown, and the world answering everywhere, not only at the three places
// and the pond. Each hand's index tip (as nature.js and play.js take it) is followed out from the eye into the world,
// as far as REACH; there a small light sits, so the player sees what the finger is on (brighter on a place that teaches
// a spell). And what it is on answers:
//   a tree      shakes, and leaves fall from it (more for a hand moved quickly); a rustle is heard
//   grass       parts round the fingertip (the grass leans away, as it does from the player's feet), and seeds of
//               light rise from it as the hand moves through
//   water       rings (the pond's own, through play.js, where it is close enough), and the light goes blue
// Fireflies gather and follow a hand held still over the ground for a while.
import * as THREE from 'three';

export const TOUCH = { reach: 18, part: 1.8, lean: 1.6 };

export function createTouch({ scene, world, camera, fx, air, near = () => 0, rustle = () => {} }) {
  const U = air.uniforms, R = Math.random, rnd = (a) => (R() - 0.5) * 2 * a;
  const tex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,250,230,1)'); r.addColorStop(0.25, 'rgba(255,220,150,0.8)'); r.addColorStop(1, 'rgba(255,200,120,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const marks = [0, 1].map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, toneMapped: false })); s.visible = false; s.renderOrder = 9; scene.add(s); return { s, last: null, still: 0, flies: 0 }; });
  const ndc = new THREE.Vector3(), dir = new THREE.Vector3();
  const blue = new THREE.Color(0.6, 0.85, 1), gold = new THREE.Color(1, 0.85, 0.55);
  let mine = null, shakeIn = 0;

  return {
    /** what each hand is on this frame: { point, tree, water, ground } or null */
    on: [null, null],
    update(dt, touches) {
      let pushed = false;
      for (let h = 0; h < 2; h++) {
        const m = marks[h], s = touches?.[h];
        if (!s || s.mouse) { m.s.visible = false; m.last = null; m.still = 0; this.on[h] = null; continue; }
        // (MAGICIAN: a hand in the world gives what it is in (reach.js); a finger pointed far off only without one)
        let hit = s.hit;
        if (hit === undefined) { ndc.set(s.x * 2 - 1, -(s.y * 2 - 1), 0.5).unproject(camera); dir.copy(ndc).sub(camera.position).normalize(); hit = world.aim(camera.position, dir, TOUCH.reach); }
        if (!hit || hit.none || hit.dist >= TOUCH.reach) { m.s.visible = false; m.last = null; this.on[h] = null; continue; }
        const p = hit.point; this.on[h] = hit;
        const moved = m.last ? Math.hypot(p.x - m.last.x, p.z - m.last.z) : 0, speed = moved / Math.max(dt, 1e-3);
        m.last = p.clone();
        // the light where it touches: a little larger further off (so it is seen), brighter on a place that teaches
        const k = near(p);
        m.s.visible = !hit.hand || k > 0; m.s.position.set(p.x, p.y + 0.06, p.z);
        m.s.scale.setScalar((0.22 + hit.dist * 0.02) * (1 + 0.6 * k) * (0.9 + 0.1 * Math.sin(performance.now() / 160)));
        m.s.material.color.copy(hit.water ? blue : gold).multiplyScalar(0.9 + 1.2 * k);
        if (hit.tree) {
          // a tree: it shakes, leaves fall
          if ((shakeIn -= dt) <= 0) { hit.tree.shake = Math.min(1, 0.4 + speed * 0.1); world.treeChanged(hit.tree); shakeIn = 0.25; rustle(Math.min(1, 0.3 + speed * 0.08)); }
          const n = (1.5 + Math.min(14, speed * 1.5)) * dt;
          for (let q = Math.floor(n) + (R() < n % 1 ? 1 : 0); q > 0; q--) {
            const [x, y, z, r] = hit.tree.clumps[Math.floor(R() * hit.tree.clumps.length)] ?? [p.x, p.y, p.z, 1];
            fx.spawn({ kind: 4, x: x + rnd(r * 0.8), y: y - r * 0.3, z: z + rnd(r * 0.8), vx: rnd(1), vy: -0.3, vz: rnd(1), life: 2.5 + R() * 1.5, size: [0.12, 0.12], colour: [0.35 + 0.35 * R(), 0.62, 0.14], grav: -2.2, drag: 1.4, rot: R() * 6.283, spin: rnd(5), wind: 0.8 });
          }
          m.still = 0;
        } else if (!hit.water) {
          // grass: parted round the fingertip (one push slot, shared with the spells' shock, taken only when it is free)
          const slot = U.uPush.value[1];
          if (!pushed && (slot.w === 0 || (mine && slot.equals(mine)))) { slot.set(p.x, p.z, TOUCH.part, TOUCH.lean); mine = slot.clone(); pushed = true; }
          const n = Math.min(10, speed * 2) * dt;
          for (let q = Math.floor(n) + (R() < n % 1 ? 1 : 0); q > 0; q--) fx.spawn({ kind: 3, x: p.x + rnd(0.5), y: p.y + 0.1 + R() * 0.3, z: p.z + rnd(0.5), vx: rnd(0.3), vy: 0.4 + R() * 0.6, vz: rnd(0.3), life: 0.9 + R() * 0.6, size: [0.06, 0.02], colour: [0.85, 1, 0.6], drag: 1 });
          // held still a while: fireflies come and circle it
          m.still = speed < 0.6 ? m.still + dt : Math.max(0, m.still - dt * 2);
          if (m.still > 0.8 && R() < dt * 6) { const a = R() * 6.283, r = 0.4 + R() * 0.8; fx.spawn({ kind: 3, x: p.x + Math.cos(a) * r, y: p.y + 0.3 + R() * 0.6, z: p.z + Math.sin(a) * r, vx: -Math.sin(a) * 0.5, vy: rnd(0.15), vz: Math.cos(a) * 0.5, life: 1.6 + R(), size: [0.09, 0.03], colour: [0.95, 1, 0.45], drag: 0.2 }); }
        }
      }
      // (the push let go when no hand is in the grass)
      if (!pushed && mine && U.uPush.value[1].equals(mine)) { U.uPush.value[1].w = 0; mine = null; }
    },
  };
}

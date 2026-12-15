// PROTOTYPE - NOT FOR PRODUCTION
// More of the world to play with until it answers (as play.js does with the pond's water), one place for each:
//   Fire    a cold campfire by the path, a flint stone beside it. Struck (a hand brought down onto the flint, again and
//           again: MAGICIAN, from the owner) it sparks into the tinder, which catches on the third: lit by one's own
//           hand, Fire is known (with the webcam). With keys: fanned (a hand moved quickly over it) the embers wake:
//           sparks, then small flames, then sparks that follow the hand. -> Fire is known.
//   Wind    MAGICIAN, from the owner: a ledge on the hill (meadow/world.js LEDGE), dandelion clocks at its foot. Stepped
//           off it, the wind catches the fall and carries it into a glide down to the clocks, whose seeds fly up round.
//           -> Wind is known (main.js tells: fell()).
//   Growth  a wilted sprout among stones. Held over quietly (a hand kept still by it), it lifts and greens, leaves
//           open, and at the last a flower. -> Growth is known.
//           MAGICIAN, from the owner, with the webcam's hands in the world (byHand): by the stream, a fruit tree and a
//           ring of stones round bare earth. A fruit closed in a hand is picked; held closed, it is squeezed until a
//           seed is left in the hand; the hand opened over the earth plants it; water brought to it (Water, moved by
//           the hand: tkwater.js) and poured or thrown on it, it sprouts, grows and flowers. -> Growth is known.
// The same as the water each time: touched where a hand's index tip is as seen (or the middle of the view with the
// mouse held), a measure of play that only fills as it is played with in its own way and fades when left, the
// world answering more as it fills, and the realisation: it gathers into a light before the eyes and bursts.
// No text. Each place glints now and then when one is near, to be found.
import * as THREE from 'three';
import { SPELLS } from './spells.js';

/** Where each is, and how it is played with: fast (moved quickly over it) or still (held still by it). Tuning. */
export const SPOTS = [
  { key: 'fire', x: -4.5, z: 17.5, r: 1.6, way: 'fast', colour: [1, 0.55, 0.18] },
  { key: 'wind', x: -13.5, z: 72, r: 2.8, way: 'fall', colour: [0.88, 1, 0.94] },   // (MAGICIAN: under the ledge: found by falling from it, main.js)
  { key: 'growth', x: 5.5, z: 10.5, r: 1.4, way: 'still', colour: [0.55, 1, 0.35] },   // (MAGICIAN: by the stream now, for the water)
];
export const NATURE = { perMetre: 0.05, perStill: 0.11, fade: 0.02, reach: 18, stillBelow: 0.35, slack: 1.2 };
/** MAGICIAN: the flint by the campfire: where it lies (from the fire's middle, m), how near a hand coming down counts as
 *  on it (m), how much each strike lights the tinder (three catch it), the least time between strikes (s), and how fast
 *  a part-lit tinder goes cold again (a second); off: how long no hand must be on it before the next (s), so a hand
 *  resting on it, seen on and off at its edge, strikes once */
export const FLINT = { at: [0.95, 0.35], near: 0.5, per: 0.4, every: 0.3, off: 0.18, cold: 0.03, drop: 0.06 };
/** One frame of the flint: whether each hand is on it now; a strike is a hand coming onto it (not one resting on it). Pure. */
export function strikesOf(on, was, cool, off = Infinity, T = FLINT) { let n = 0; for (let k = 0; k < on.length; k++) if (on[k] && !was[k] && cool <= 0 && off >= T.off && n === 0) n = 1; return n; }

/** Play gained this frame at a place played with in the given way, from how far the touch moved (m) in dt (s). Pure. */
export function gainOf(way, moved, dt, T = NATURE) {
  if (way === 'fast') return Math.min(moved, 4 * dt) * T.perMetre;
  return moved / Math.max(dt, 1e-3) < T.stillBelow ? T.perStill * dt : 0;
}

/** MAGICIAN: the fruit, by hand: how near a closed hand must be to take a fruit or a seed (m), how long it is squeezed
 *  before the seed is left (s), how near the earth's middle a seed let go is planted (m), how near water must come to
 *  it (m), how long it takes to grow once watered (s), and how soon a picked fruit is back on the bush (s) */
export const FRUIT = { take: 0.28, squeeze: 1.0, plant: 0.8, wet: 1.4, grow: 5, back: 6 };

export function createNature({ scene, world, camera, fx, spells, onRealize, sound, byHand = false, spots = SPOTS }) {
  const rnd = (a) => (Math.random() - 0.5) * 2 * a;
  const y0 = (x, z) => world.ground(x, z);
  const lambert = (c, e = 0.45) => new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: e });   // (lit a little from within: unlit Lambert reads black in this light)
  const places = spots.map((s) => ({ ...s, i: SPELLS.findIndex((p) => p.key === s.key), play: 0, last: null, phase: 'play', t: 0, root: new THREE.Group() }));
  for (const p of places) {
    p.root.position.set(p.x, y0(p.x, p.z), p.z); scene.add(p.root); build(p);
    // (the long grass and flowers cleared about the campfire and the sprout, so they are seen)
    if (p.key !== 'wind') world.bare?.(p.x, p.z, p.key === 'fire' ? 1.3 : byHand ? 2.4 : 0.9);
  }

  function build(p) {
    if (p.key === 'fire') {
      // a ring of stones, crossed logs burnt black, and embers glowing in the ash
      for (let k = 0; k < 9; k++) { const a = (k / 9) * 6.283, m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16 + 0.04 * Math.random(), 0), lambert('#8d8a84')); m.position.set(Math.cos(a) * 0.62, 0.08, Math.sin(a) * 0.62); m.rotation.set(Math.random() * 3, Math.random() * 3, 0); p.root.add(m); }
      for (let k = 0; k < 4; k++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.9, 6), lambert('#3a2618', 0.3)); m.rotation.set(Math.PI / 2 - 0.25, (k / 4) * Math.PI, 0); m.position.y = 0.14; p.root.add(m); }
      p.embers = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff5a14, transparent: true, opacity: 0.35, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false }));
      p.embers.position.y = 0.05; p.root.add(p.embers);
      // (the flint: a dark stone, flat on the ground by the ring, a pale streak where it has been struck before)
      p.flint = new THREE.Mesh(new THREE.DodecahedronGeometry(0.15, 0).scale(1.3, 0.55, 1), lambert('#3c3f48', 0.25)); p.flint.position.set(FLINT.at[0], 0.07, FLINT.at[1]); p.root.add(p.flint);
      const streak = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.01, 0.025), lambert('#d8d2c2', 0.5)); streak.position.set(FLINT.at[0], 0.155, FLINT.at[1]); streak.rotation.y = 0.5; p.root.add(streak);
      p.lit = 0; p.was = [false, false]; p.cool = 0; p.off = Infinity;
    } else if (p.key === 'wind') {
      // dandelion clocks: a thin stem and a white seed head, which blows away and comes back
      p.clocks = [];
      for (let k = 0; k < 34; k++) {
        const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * p.r, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.35 + 0.25 * Math.random();
        const g = new THREE.Group(); g.position.set(x, y0(p.x + x, p.z + z) - p.root.position.y, z);
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, h, 4), lambert('#6f9a3a')); stem.position.y = h / 2; g.add(stem);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), new THREE.MeshLambertMaterial({ color: '#f4f6ee', emissive: '#f4f6ee', emissiveIntensity: 0.9, transparent: true, opacity: 0.9 })); head.position.y = h; g.add(head);
        g.rotation.z = rnd(0.15); p.root.add(g); p.clocks.push({ g, head, full: 1, h });
      }
    } else {
      // a wilted sprout: a bent stem, two drooping leaves, a closed bud; stones round it
      for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.283 + 0.3, m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.13 + 0.05 * Math.random(), 0), lambert('#9a968c')); m.position.set(Math.cos(a) * 0.5, 0.06, Math.sin(a) * 0.5); p.root.add(m); }
      p.sprout = new THREE.Group(); p.root.add(p.sprout);
      p.stemMat = lambert('#8a8a4a'); p.leafMat = lambert('#8a8a4a'); p.budMat = lambert('#b08a6a');
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.022, 0.5, 5), p.stemMat); stem.position.y = 0.25; p.sprout.add(stem);
      p.leaves = [-1, 1].map((s) => { const l = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6).scale(1, 0.25, 0.5), p.leafMat); l.position.set(0.08 * s, 0.22, 0); p.sprout.add(l); return { l, s }; });
      p.bud = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6).scale(0.8, 1.3, 0.8), p.budMat); p.bud.position.y = 0.52; p.sprout.add(p.bud);
      p.petals = Array.from({ length: 6 }, (_, k) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6).scale(1, 0.2, 0.55), lambert('#ffd0e8', 0.25)); m.visible = false; p.sprout.add(m); return { m, a: (k / 6) * 6.283 }; });
      if (byHand) {
        // (MAGICIAN: bare earth in the ring, nothing growing yet; a fruit bush beside it; a seed, unseen until squeezed out)
        p.sprout.visible = false; p.way = 'hand'; p.watered = false; p.planted = false;
        const earth = new THREE.Mesh(new THREE.CircleGeometry(0.42, 18).rotateX(-Math.PI / 2), lambert('#5a3d26', 0.2)); earth.position.y = 0.025; p.root.add(earth);
        p.bush = new THREE.Group(); p.bush.position.set(1.35, 0, 0.9); p.root.add(p.bush);
        // (MAGICIAN, from the owner: a tree's fruit: a small fruit tree, its fruit hanging low enough to reach, stood: at
        //  the height of a hand held out, since nothing leans the view for a hand held low any more)
        const leafy = lambert('#3f7a2a', 0.35), bark = lambert('#6b4a30', 0.3);
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 1.7, 7), bark); trunk.position.y = 0.85; p.bush.add(trunk);
        for (const [x, y, z, r] of [[0, 1.75, 0, 0.62], [0.42, 1.55, 0.12, 0.45], [-0.4, 1.6, -0.08, 0.46], [0.05, 2.05, -0.12, 0.42], [0.1, 1.45, 0.35, 0.36]]) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), leafy); m.position.set(x, y, z); p.bush.add(m); }
        const red = new THREE.MeshLambertMaterial({ color: '#d8302a', emissive: '#d8302a', emissiveIntensity: 0.55 });
        p.fruits = [[-0.55, 1.95, 0.45], [0.6, 1.9, 0.4], [0.1, 1.85, 0.7], [0.7, 2.0, -0.1]].map((at) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), red); m.position.fromArray(at); p.bush.add(m); return { m, home: new THREE.Vector3().fromArray(at), state: 'on', hand: -1, sq: 0, back: 0, vy: 0 }; });
        p.seed = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6).scale(0.8, 0.6, 1.2), lambert('#7a5530', 0.4)); p.seed.visible = false; scene.add(p.seed);
        p.seedState = 'none'; p.seedHand = -1;
      }
    }
  }

  // ---- what the touch is on ----
  const ndc = new THREE.Vector3(), dir = new THREE.Vector3();
  const groundAt = (sx, sy) => {
    ndc.set(sx * 2 - 1, -(sy * 2 - 1), 0.5).unproject(camera);
    dir.copy(ndc).sub(camera.position).normalize();
    const hit = world.aim(camera.position, dir, NATURE.reach);
    return !hit.none && hit.dist < NATURE.reach ? hit.point.clone() : null;
  };
  const sphere = new THREE.Vector3(), fwd = new THREE.Vector3();
  let glintT = 0;

  const api = {
    places,
    /** MAGICIAN: how near a point is to a place not yet known, 0 (not on one) to 1 (in its middle), for the touch light */
    near(g) { let k = 0; for (const p of places) if (p.phase === 'play') k = Math.max(k, 1 - Math.hypot(g.x - p.x, g.z - p.z) / (p.r + NATURE.slack)); return Math.max(0, k); },
    /** the place a touch is on (its key) and whether a right hand is (then it does not take out the Cleave), this frame */
    touchRight: false,
    touchMouse: false,
    /** the middle of the view is on one of the places, not yet known (a mouse press there plays, main.js) */
    /** MAGICIAN: water come down at (x, z) (poured, thrown, burst): a seed planted near it is watered */
    water(x, z) { for (const p of places) if (p.way === 'hand' && p.planted && !p.watered && Math.hypot(x - p.x, z - p.z) < FRUIT.wet) { p.watered = true; p.play = Math.max(p.play, 0.02); sound?.cue?.('catch'); for (let i = 0; i < 30; i++) fx.spawn({ kind: 3, x: p.x + rnd(0.3), y: p.root.position.y + 0.1, z: p.z + rnd(0.3), vy: 0.6 + Math.random(), life: 0.9, size: [0.1, 0.03], colour: [0.6, 1, 0.4] }); } },
    /** MAGICIAN: the fruit place, for checks */
    get fruitPlace() { return places.find((p) => p.way === 'hand') ?? null; },
    /** MAGICIAN: a fruit or the seed held in a hand (the wheel is not taken meanwhile: one fist, one thing) */
    get holding() { return places.some((p) => p.seedState === 'held' || p.fruits?.some((f) => f.state === 'held')); },
    /** MAGICIAN: the wind has caught a fall from the ledge and set them down: Wind is known (its light gathers) */
    fell() { const p = places.find((q) => q.key === 'wind'); if (p && p.phase === 'play' && !spells.known.includes(p.i)) { p.phase = 'rising'; p.t = 0; for (const c of p.clocks) c.full = 0; } },
    onPlace() { const g = groundAt(0.5, 0.5); return Boolean(g && places.some((p) => p.phase === 'play' && Math.hypot(g.x - p.x, g.z - p.z) < p.r + NATURE.slack)); },
    update(dt, touches, hand3 = null) {
      api.touchRight = false; api.touchMouse = false;
      // (MAGICIAN: a hand in the world gives what it is in (reach.js); a finger pointed only without one)
      const pts = (touches ?? []).slice(0, 2).map((s) => ({ s, g: s ? (s.hit !== undefined ? (s.hit ? s.hit.point.clone() : null) : groundAt(s.x, s.y)) : null }));
      for (const p of places) {
        idle(p, dt);
        if (p.phase === 'rising') { rise(p, dt); continue; }
        if (p.phase !== 'play') continue;
        if (spells.known.includes(p.i)) { p.phase = 'known'; continue; }
        // glints, when one is near, so the place is found
        const near = Math.hypot(camera.position.x - p.x, camera.position.z - p.z);
        if (near < 26 && (glintT -= dt / places.length) < 0) { glintT = 0.25; const a = Math.random() * 6.283, r = Math.random() * p.r; fx.spawn({ kind: 3, x: p.x + Math.cos(a) * r, y: p.root.position.y + 0.3 + 0.5 * Math.random(), z: p.z + Math.sin(a) * r, vy: 0.15, life: 0.6, size: [0.08, 0.03], colour: p.colour }); }
        // (MAGICIAN: the fire is cold until it is lit with the flint: a hand coming down onto the flint strikes it)
        if (p.key === 'fire' && p.lit < 1) {
          const fl = { x: p.x + FLINT.at[0], z: p.z + FLINT.at[1] };
          const on = pts.map(({ g }) => Boolean(g && Math.hypot(g.x - fl.x, g.z - fl.z) < FLINT.near));
          pts.forEach(({ s, g }) => { if (g && Math.hypot(g.x - p.x, g.z - p.z) < p.r + NATURE.slack) { if (s.right) api.touchRight = true; if (s.mouse) api.touchMouse = true; } });
          p.cool -= dt;
          if (hand3) {
            // (MAGICIAN: with the hands in the world, a strike is a hand coming down onto the flint: its lowest point, over
            //  the flint and at the ground, having come down FLINT.drop or more since it was last highest; it must rise
            //  again before the next. Not whether it left the ground, which a hand reaching low hardly does)
            p.top ??= [null, null];
            for (let k = 0; k < 2; k++) {
              if (!hand3.on?.[k]) { p.top[k] = null; continue; }
              let q = hand3.pts[k][0]; for (const v of hand3.pts[k]) if (v.y < q.y) q = v;
              const onFl = Math.hypot(q.x - fl.x, q.z - fl.z) < FLINT.near && q.y < world.ground(q.x, q.z) + 0.1;
              p.top[k] = p.top[k] === null ? q.y : Math.max(q.y, p.top[k] - dt * 0.4);
              if (onFl && p.top[k] - q.y > FLINT.drop && p.cool <= 0) { strike(p, fl); p.top[k] = q.y; }
            }
          } else if (strikesOf(on, p.was, p.cool, p.off)) strike(p, fl);
          // (lifted away: no hand touching anything near the flint, not just slid off its edge)
          p.off = pts.some(({ g }) => g && Math.hypot(g.x - fl.x, g.z - fl.z) < FLINT.near * 1.6) ? 0 : p.off + dt;
          p.was = on;
          if (p.lit < 1) p.lit = Math.max(0, p.lit - FLINT.cold * dt);
          // (the flint glints now and then, so it is found)
          if (near < 20 && Math.random() < dt * 1.5) fx.spawn({ kind: 3, x: fl.x + rnd(0.1), y: p.root.position.y + 0.2, z: fl.z + rnd(0.1), vy: 0.3, life: 0.5, size: [0.05, 0.02], colour: [1, 0.9, 0.7] });
          continue;
        }
        if (p.way === 'fall') continue;   // (no hand finds it)
        if (p.way === 'hand') { byHands(p, dt, hand3); continue; }
        let touched = null;
        for (const { s, g } of pts) if (g && Math.hypot(g.x - p.x, g.z - p.z) < p.r + NATURE.slack) { touched = g; if (s.right) api.touchRight = true; if (s.mouse) api.touchMouse = true; break; }
        if (!touched) { p.last = null; p.play = Math.max(0, p.play - NATURE.fade * dt); continue; }
        const moved = p.last ? Math.hypot(touched.x - p.last.x, touched.z - p.last.z) : 0;
        const motion = p.last ? { x: (touched.x - p.last.x) / Math.max(dt, 1e-3), z: (touched.z - p.last.z) / Math.max(dt, 1e-3) } : { x: 0, z: 0 };
        p.last = touched;
        p.play = Math.min(1, p.play + gainOf(p.way, moved, dt));
        answer(p, touched, motion, dt);
        if (p.play >= 1) { p.phase = 'rising'; p.t = 0; p.at = touched.clone(); }
      }
    },
  };

  // ---- MAGICIAN: the fruit, the seed and the earth, by the hands in the world ----
  const palmAt = [new THREE.Vector3(), new THREE.Vector3()], fw = new THREE.Vector3();
  function byHands(p, dt, h) {
    const base = p.root.position, held = [null, null];
    for (const f of p.fruits) if (f.state === 'held') held[f.hand] = f;
    if (p.seedState === 'held') held[p.seedHand] = 'seed';
    for (let k = 0; k < 2; k++) {
      const on = Boolean(h?.on?.[k]), fist = on && h.shape?.[k] === 'fist';
      if (on) palmAt[k].copy(h.pts[k][0]).add(h.pts[k][9]).multiplyScalar(0.5);
      const H = held[k];
      if (H === 'seed') {
        if (fist) { p.seed.position.copy(palmAt[k]); continue; }
        // (opened, or the hand gone: the seed falls where it is; over the earth, it is planted)
        const x = on ? palmAt[k].x : p.seed.position.x, z = on ? palmAt[k].z : p.seed.position.z;
        if (Math.hypot(x - p.x, z - p.z) < FRUIT.plant) { p.seedState = 'planted'; p.planted = true; p.seed.position.set(p.x, base.y + 0.03, p.z); sound?.cue?.('flint'); for (let i = 0; i < 12; i++) fx.spawn({ kind: 4, x: p.x + rnd(0.15), y: base.y + 0.05, z: p.z + rnd(0.15), vx: rnd(0.5), vy: 0.6, vz: rnd(0.5), life: 0.6, size: [0.03, 0.03], colour: [0.4, 0.28, 0.16], grav: -6 }); }
        else { p.seedState = 'ground'; p.seed.position.set(x, world.ground(x, z) + 0.02, z); }
        continue;
      }
      if (H) {
        if (fist) {
          // (held closed: squeezed; juice runs, and at the last it bursts and the seed is left)
          H.sq += dt; H.m.position.copy(palmAt[k]); const s = 1 - 0.45 * Math.min(1, H.sq / FRUIT.squeeze); H.m.scale.set(1 + (1 - s) * 0.8, s, 1 + (1 - s) * 0.8);
          if (Math.random() < dt * 25) fx.spawn({ kind: 3, x: palmAt[k].x + rnd(0.04), y: palmAt[k].y - 0.04, z: palmAt[k].z + rnd(0.04), vy: -0.6, life: 0.5, size: [0.03, 0.03], colour: [0.85, 0.12, 0.1], grav: -6 });
          if (H.sq >= FRUIT.squeeze) {
            H.state = 'gone'; H.m.visible = false; H.back = FRUIT.back; p.seedState = 'held'; p.seedHand = k; p.seed.visible = true; p.seed.position.copy(palmAt[k]);
            for (let i = 0; i < 26; i++) fx.spawn({ kind: 3, x: palmAt[k].x, y: palmAt[k].y, z: palmAt[k].z, vx: rnd(1.4), vy: 0.5 + Math.random(), vz: rnd(1.4), life: 0.6, size: [0.035, 0.03], colour: [0.9, 0.15, 0.12], grav: -7 });
            sound?.cue?.('squeeze');
          }
        } else { H.state = 'ground'; H.sq = 0; H.m.scale.setScalar(1); H.vy = 0; }   // (opened before it was squeezed: dropped)
        continue;
      }
      if (!fist) continue;
      // (a closed hand at a fruit on the bush or on the ground takes it; at the seed on the ground, takes that)
      for (const f of p.fruits) {
        if (f.state !== 'on' && f.state !== 'ground') continue;
        f.m.getWorldPosition(fw);
        if (fw.distanceTo(palmAt[k]) < FRUIT.take) { if (f.m.parent !== scene) scene.attach(f.m); f.state = 'held'; f.hand = k; f.sq = 0; sound?.cue?.('pick'); break; }
      }
      if (p.seedState === 'ground' && p.seed.position.distanceTo(palmAt[k]) < FRUIT.take) { p.seedState = 'held'; p.seedHand = k; }
    }
    // (fruit dropped falls to the ground and lies; a fruit taken is back on the bush a while later)
    for (const f of p.fruits) {
      if (f.state === 'ground') { const g = world.ground(f.m.position.x, f.m.position.z) + 0.05; if (f.m.position.y > g) { f.vy -= 9.8 * dt; f.m.position.y = Math.max(g, f.m.position.y + f.vy * dt); } }
      if (f.state === 'gone' && (f.back -= dt) <= 0) { p.bush.attach(f.m); f.m.position.copy(f.home); f.m.scale.setScalar(1); f.m.visible = true; f.state = 'on'; }
    }
    // (watered: it comes up and grows, by itself, to its flower; then it is known)
    if (p.watered) {
      p.sprout.visible = true; p.seed.visible = false;
      p.play = Math.min(1, p.play + dt / FRUIT.grow);
      if (Math.random() < dt * 10) fx.spawn({ kind: 3, x: p.x + rnd(0.3), y: base.y + 0.1, z: p.z + rnd(0.3), vy: 0.5 + 0.8 * Math.random(), life: 0.9, size: [0.08, 0.03], colour: [0.6, 1, 0.4] });
      if (p.play >= 1) { p.phase = 'rising'; p.t = 0; p.at = base.clone(); }
    } else {
      // (the fruit glints now and then, so it is found)
      if (Math.random() < dt * 1.2) { const f = p.fruits[Math.floor(Math.random() * p.fruits.length)]; if (f.state === 'on') { f.m.getWorldPosition(fw); fx.spawn({ kind: 3, x: fw.x, y: fw.y + 0.05, z: fw.z, vy: 0.2, life: 0.5, size: [0.06, 0.02], colour: [1, 0.8, 0.7] }); } }
    }
  }

  // ---- MAGICIAN: a strike of the flint: a crack, sparks off it into the tinder; the third, it catches ----
  function strike(p, fl) {
    p.cool = FLINT.every; p.lit = Math.min(1, p.lit + FLINT.per);
    const y = p.root.position.y + 0.17;
    for (let q = 0; q < 16; q++) { const T = 0.25 + 0.25 * Math.random(); fx.spawn({ kind: 1, x: fl.x, y, z: fl.z, vx: (p.x - fl.x) / T + rnd(1.2), vy: 0.8 + 1.6 * Math.random(), vz: (p.z - fl.z) / T + rnd(1.2), life: T, size: [0.012, 0.022], colour: [1, 0.86, 0.5] }); }
    fx.spawn({ kind: 3, x: fl.x, y, z: fl.z, life: 0.12, size: [0.22, 0.05], colour: [1, 0.9, 0.7] });
    sound?.cue?.('flint', { lit: p.lit });
    if (p.lit >= 1) {
      // (caught: a soft whump, a little flame and smoke-coloured sparks, and the embers glow)
      for (let q = 0; q < 40; q++) fx.spawn({ kind: q < 26 ? 0 : 1, x: p.x + rnd(0.25), y: p.root.position.y + 0.12, z: p.z + rnd(0.25), vx: rnd(0.3), vy: 0.6 + 1.4 * Math.random(), vz: rnd(0.3), life: 0.5 + 0.5 * Math.random(), size: [0.05, 0.09], colour: [1, 0.6, 0.2] });
      sound?.cue?.('catch');
      // (MAGICIAN, from the owner: lighting it yourself with the stones is the realisation: Fire is known as it catches)
      if (byHand) { p.play = 1; p.phase = 'rising'; p.t = 0; p.at = new THREE.Vector3(p.x, p.root.position.y + 0.3, p.z); }
    }
  }

  // ---- each place, left to itself and answering the hand ----
  function idle(p, dt) {
    const k = p.phase === 'play' ? p.play : 1;
    if (p.key === 'fire' && p.phase === 'play' && p.lit < 1) { p.embers.material.opacity = 0.03 + 0.22 * p.lit; return; }
    if (p.key === 'fire') {
      p.embers.material.opacity = 0.25 + 0.5 * k + 0.1 * Math.sin(performance.now() / 300 + Math.random());
      const n = (0.6 + 30 * k * k) * dt;
      for (let q = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); q > 0; q--) fx.spawn({ kind: k > 0.35 ? 0 : 1, x: p.x + rnd(0.25), y: p.root.position.y + 0.12, z: p.z + rnd(0.25), vx: rnd(0.1), vy: 0.3 + 0.8 * k * Math.random(), vz: rnd(0.1), life: 0.3 + 0.5 * k, size: k > 0.35 ? [0.05 + 0.12 * k, 0.1 + 0.25 * k] : [0.015, 0.025], colour: [1, 0.55, 0.2], alpha: 0.9 });
    } else if (p.key === 'wind') {
      for (const c of p.clocks) { c.full = Math.min(1, c.full + dt * 0.25); c.head.scale.setScalar(0.25 + 0.75 * c.full); c.g.rotation.x = 0.06 * Math.sin(performance.now() / 700 + c.h * 30); }
    } else {
      const g = p.phase === 'play' ? p.play : 1;
      if (p.way === 'hand') p.sprout.scale.setScalar(0.15 + 0.85 * Math.min(1, g * 1.5));   // (by hand: it comes up out of the earth)
      p.sprout.rotation.z = (1 - g) * 0.7 * (p.way === 'hand' ? 0 : 1);   // bent over, then upright
      p.stemMat.color.setRGB(0.54 - 0.25 * g, 0.54 + 0.2 * g, 0.29 - 0.1 * g); p.stemMat.emissive.copy(p.stemMat.color).multiplyScalar(0.45);
      p.leafMat.color.copy(p.stemMat.color);
      for (const { l, s } of p.leaves) { l.rotation.z = s * (-0.9 + 1.3 * g); l.scale.setScalar(0.8 + 0.8 * g); }
      p.bud.scale.setScalar(1 + 0.6 * g);
      const open = Math.max(0, (g - 0.75) / 0.25);
      for (const { m, a } of p.petals) { m.visible = open > 0; m.position.set(Math.cos(a) * 0.07 * open, 0.53, Math.sin(a) * 0.07 * open); m.rotation.set(0, -a, -0.9 * open); m.scale.setScalar(open); }
    }
  }
  function answer(p, at, motion, dt) {
    const k = p.play, sp = Math.hypot(motion.x, motion.z);
    if (p.key === 'fire') {
      // fanned, the embers flare; later sparks run to the hand
      const n = Math.min(30, sp * 6) * dt;
      for (let q = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); q > 0; q--) fx.spawn({ kind: 1, x: p.x + rnd(0.3), y: p.root.position.y + 0.15, z: p.z + rnd(0.3), vx: rnd(0.6), vy: 1 + 2 * Math.random(), vz: rnd(0.6), life: 0.6 + 0.6 * k, size: [0.015, 0.03], colour: [1, 0.6, 0.2], wind: 0.6 });
      if (k > 0.5 && Math.random() < dt * 14 * k) { const T = 0.6; fx.spawn({ kind: 1, x: p.x, y: p.root.position.y + 0.2, z: p.z, vx: (at.x - p.x) / T, vy: (at.y + 0.6 - p.root.position.y) / T, vz: (at.z - p.z) / T, life: T, size: [0.02, 0.04], colour: [1, 0.75, 0.3] }); }
    } else if (p.key === 'wind') {
      // swept through, the clocks under the hand blow their seeds off the way the hand went
      for (const c of p.clocks) {
        const wx = p.x + c.g.position.x, wz = p.z + c.g.position.z;
        if (Math.hypot(wx - at.x, wz - at.z) > 0.8 || c.full < 0.3 || sp < 0.6) continue;
        const loss = Math.min(c.full, dt * 3); c.full -= loss;
        for (let q = 0; q < 6; q++) fx.spawn({ kind: 4, x: wx, y: p.root.position.y + c.h + 0.05, z: wz, vx: motion.x * 0.35 + rnd(0.4), vy: 0.4 + 0.6 * Math.random(), vz: motion.z * 0.35 + rnd(0.4), life: 1.6 + 1.2 * Math.random(), size: [0.03, 0.035], colour: [1, 1, 0.97], grav: -0.15, drag: 0.4, rot: Math.random() * 6.283, spin: rnd(4), wind: 1 });
      }
      // later the wind shows, in lines that follow the hand, and seeds wind round it
      if (k > 0.45 && sp > 0.5 && Math.random() < dt * 20 * k) fx.spawn({ kind: 5, x: at.x, y: at.y + 0.5, z: at.z, vx: motion.x * 0.8, vy: 0.2, vz: motion.z * 0.8, life: 0.6, size: [0.012, 0.012], colour: [0.9, 1, 0.95], alpha: 0.6, rot: 18 });
      if (k > 0.65 && Math.random() < dt * 10 * k) { const a = Math.random() * 6.283; fx.spawn({ kind: 4, x: at.x + Math.cos(a) * 0.6, y: at.y + 0.4, z: at.z + Math.sin(a) * 0.6, vx: -Math.sin(a) * 2, vy: 0.6, vz: Math.cos(a) * 2, life: 1.2, size: [0.03, 0.035], colour: [1, 1, 0.97], drag: 0.3, rot: 0, spin: 3 }); }
    } else {
      // held quietly over, green light rises out of it
      if (Math.random() < dt * (4 + 18 * k)) fx.spawn({ kind: 3, x: p.x + rnd(0.3), y: p.root.position.y + 0.1, z: p.z + rnd(0.3), vy: 0.5 + 0.8 * Math.random(), life: 0.9, size: [0.08, 0.03], colour: [0.6, 1, 0.4] });
    }
  }

  // ---- the realisation: it gathers into a light before the eyes, and bursts; the spell is known ----
  function rise(p, dt) {
    p.t += dt;
    camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize();
    sphere.copy(camera.position).addScaledVector(fwd, 1.8); sphere.y -= 0.2;
    const c = p.colour, from = { x: p.x, y: p.root.position.y + 0.3, z: p.z };
    if (p.t < 2.2) {
      const n = 120 * dt;
      for (let q = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); q > 0; q--) {
        const a = Math.random() * 6.283, r = 0.3 + p.r * 0.6 * Math.random(), x = from.x + Math.cos(a) * r, z = from.z + Math.sin(a) * r, T = 0.8 + 0.6 * Math.random();
        const o = { x, y: from.y, z, vx: (sphere.x - x) / T - Math.sin(a) * 1.5, vy: (sphere.y - from.y) / T, vz: (sphere.z - z) / T + Math.cos(a) * 1.5, life: T };
        if (p.key === 'wind') fx.spawn({ ...o, kind: 4, size: [0.03, 0.035], colour: [1, 1, 0.97], rot: 0, spin: 4 });
        else if (p.key === 'growth' && Math.random() < 0.4) fx.spawn({ ...o, kind: 4, size: [0.06, 0.09], colour: Math.random() < 0.5 ? [0.45, 0.85, 0.2] : [1, 0.7, 0.85], rot: 0, spin: 5 });
        else fx.spawn({ ...o, kind: 1, size: [0.025, 0.05], colour: c });
      }
    }
    if (p.t > 0.9 && p.t < 3.4) {
      const k = Math.min(1, (p.t - 0.9) / 1.3), n = 90 * dt;
      for (let q = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); q > 0; q--) {
        const u = Math.random() * 6.283, v = Math.acos(2 * Math.random() - 1), R = 0.22 + 0.1 * k;
        fx.spawn({ kind: 3, x: sphere.x + R * Math.sin(v) * Math.cos(u), y: sphere.y + R * Math.cos(v), z: sphere.z + R * Math.sin(v) * Math.sin(u), vx: -Math.sin(u) * 0.8, vz: Math.cos(u) * 0.8, life: 0.25, size: [0.06 + 0.06 * k, 0.03], colour: c });
      }
    }
    if (p.t >= 3.4) {
      for (let i = 0; i < 90; i++) { const a = Math.random() * 6.283, b = rnd(1), sp = 2 + 3 * Math.random(); fx.spawn({ kind: 1, x: sphere.x, y: sphere.y, z: sphere.z, vx: Math.cos(a) * sp, vy: b * sp, vz: Math.sin(a) * sp, life: 0.8 + 0.5 * Math.random(), size: [0.025, 0.045], colour: c, grav: -3 }); }
      p.phase = 'known';
      spells.learn(p.i);
      onRealize?.(SPELLS[p.i]);
    }
  }
  return api;
}

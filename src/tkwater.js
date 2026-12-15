// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: Water, the spell, done (what the hands mean is tk.js). From the owner: it must follow the hand at once,
// start anywhere, and be stronger by water. So:
//  - gathered away from water: drawn out of the air, mist pulled in to the hand, a small ball (TKW.small);
//  - gathered by the pond or the stream (TKW.near m): a stream drawn up out of it, unbroken, from the water to the hand,
//    and much more of it (up to TKW.big), heavier when thrown, a bigger splash;
//  - held: on the 3D hand itself, put there each frame from the hand as it is drawn (no easing of its own: the same
//    frame as the hand); only its surface trembles, more as the hand moves;
//  - a fist: a dense, glassy ball at once; open: loose again;
//  - thrown: the ball flies hard and strikes (main.js: what it strikes is pushed); the loose water sprays wide;
//  - let fall: it falls and splashes, or pours onto a seed planted below (pourTo).
// And held, from the owner (it did not feel like water in the hand): loose, it is a cluster of small bodies of water
// (TKW.blobs, half on battery; drawn as one surface over them all, marching cubes) held to the palm by a spring, pushed out of the fingers and the palm as they are drawn:
// it sits in the hand and bulges between the fingers; the fingers spread, it leaks between them; the palm turned
// over, it sags and spills; the hand moved fast, it lags and swings back (the middle stays on the hand). Closed, it
// squirts out between the fingers and is pressed into the ball. Its sounds go with it: a slosh as the hand jerks,
// a tick for each drop, a squelch as it is squeezed.
// One mesh for the water and one instanced for the stream; drops from the game's own pool: nothing made while played.
import * as THREE from 'three';
import { MarchingCubes } from 'three/addons/objects/MarchingCubes.js';

export const TKW = {
  small: 0.04,    // m: its radius gathered out of the air (a small fist)
  big: 0.1,       // m: its radius drawn from water close by (two hands' worth: it is held close to the eye)
  blobs: 48,      // small bodies of water it is held as, loose
  leak: 0.035,    // m between fingertips: spread wider than this, it leaks between them
  near: 6,        // m: water within this makes it stronger, more the nearer
  gather: 0.55,   // s to gather
  throwSpeed: 11, // m/s ahead when thrown (more for more water, more for the ball)
  links: 44,      // spheres in the stream (overlapping: one unbroken rope of water)
};

/** How strong (0..1) water gathered at a hand d metres from the nearest water is: 0 beyond TKW.near. */
export const strengthAt = (d, T = TKW) => (d == null || d > T.near ? 0 : 0.4 + 0.6 * (1 - d / T.near));
/** Its radius held, for a strength. */
export const radiusOf = (s, T = TKW) => T.small + (T.big - T.small) * s;

export function createTKWater({ scene, camera, world, fx, wave, onSplash, pourTo, onHit, T = TKW }) {
  const U = { uT: { value: 0 }, uWob: { value: 0.03 }, uGlass: { value: 0 } };
  const mat = new THREE.MeshStandardMaterial({ color: '#4f9fd6', roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.8, emissive: '#0c3a5e', emissiveIntensity: 0.9, depthWrite: false });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = 'uniform float uT; uniform float uWob;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float w = sin(position.x * 5.0 + uT * 4.1) * sin(position.y * 6.0 + uT * 3.3) * sin(position.z * 5.5 + uT * 3.7)
              + 0.5 * sin(position.y * 11.0 - uT * 6.0);
      transformed += normalize(normal + vec3(1e-6)) * w * uWob;   // (normalised: the surface over the small bodies gives its normals unscaled)`);
    s.fragmentShader = 'uniform float uGlass;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `
      float rim = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 2.2);
      // (light through it: bright where it is thin at the rim, a glint on top; pressed into a ball, glassier)
      outgoingLight += vec3(0.62, 0.86, 1.0) * rim * (0.9 + 0.5 * uGlass) + vec3(1.0) * pow(max(0.0, normal.y), mix(24.0, 60.0, uGlass)) * (0.6 + 0.9 * uGlass);
      diffuseColor.a = mix(mix(diffuseColor.a, 0.92, uGlass), 1.0, rim * 0.55);
      #include <opaque_fragment>`);
  };
  const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 4), mat);
  orb.visible = false; orb.renderOrder = 9; orb.frustumCulled = false; scene.add(orb);
  const stream = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), mat, T.links);
  stream.visible = false; stream.renderOrder = 9; stream.frustumCulled = false; scene.add(stream);
  // the water loose in the hand: small bodies held to the palm, pushed out of the fingers (hand3d.js's bones)
  // (one surface over them all, so it reads as one body of water, not a bunch of bubbles)
  const looseMat = mat.clone(); looseMat.name = 'water-loose'; looseMat.opacity = 0.6; looseMat.onBeforeCompile = mat.onBeforeCompile;
  const cluster = new MarchingCubes(globalThis.__lowPower ? 18 : 22, looseMat, false, false, 16000); cluster.isolation = 80;
  cluster.visible = false; cluster.renderOrder = 9; cluster.frustumCulled = false; scene.add(cluster);
  const bp = [], bv = [], bo = [];
  for (let i = 0; i < T.blobs; i++) { bp.push(new THREE.Vector3()); bv.push(new THREE.Vector3()); const o = new THREE.Vector3(); do o.set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1); while (o.lengthSq() > 1); bo.push(o.multiplyScalar(0.7)); }
  const FINGERS = [[1, 2], [2, 3], [3, 4], [5, 6], [6, 7], [7, 8], [9, 10], [10, 11], [11, 12], [13, 14], [14, 15], [15, 16], [17, 18], [18, 19], [19, 20], [0, 5], [5, 9], [9, 13], [13, 17], [0, 17]];
  const GAPS = [[7, 11], [11, 15], [15, 19], [3, 6]];
  const anchor = new THREE.Vector3(), nrm = new THREE.Vector3(), seg = new THREE.Vector3(), cp = new THREE.Vector3(), aw = new THREE.Vector3(), lastA = new THREE.Vector3(), lastAV = new THREE.Vector3(), av = new THREE.Vector3();
  let seeded = false, leakIn = 0, tickIn = 0, sloshIn = 0;
  const tick = (k) => { if (tickIn <= 0) { wave?.drip?.(k); tickIn = 0.11; } };
  const seed = (at, r) => { for (let i = 0; i < T.blobs; i++) { bp[i].copy(at).addScaledVector(bo[i], r * 0.3); bv[i].set(0, 0, 0); } seeded = true; };
  const dripFrom = (p, v, big = 0.03) => fx.spawn({ kind: 3, x: p.x, y: p.y, z: p.z, vx: v.x, vy: v.y, vz: v.z, life: 0.9, size: [big, big * 0.45], colour: [0.62, 0.84, 1], grav: -9, drag: 0.1 });
  /** one frame of the loose water in the hand P (21 points), round the anchor; ball: pressed tight */
  const simulate = (dt, P, r, ball, down) => {
    const n = globalThis.__lowPower ? T.blobs >> 1 : T.blobs, br = r * 0.42, k = ball ? 320 : down ? 22 : 75, damp = ball ? 20 : 7;
    // (it hangs a little under its own weight; the palm turned down (hands.js sees which side the camera sees), nothing
    //  holds it up: it sags off the hand, and what sags too far spills)
    const g = ball ? 0 : down ? 14 : 1.6;
    const h = Math.min(dt, 1 / 30);
    for (let i = 0; i < n; i++) {
      const p = bp[i], v = bv[i];
      aw.copy(anchor).addScaledVector(bo[i], ball ? r * 0.4 : r);
      v.addScaledVector(aw.sub(p), k * h).multiplyScalar(Math.exp(-damp * h)); v.y -= g * h;
      p.addScaledVector(v, h);
      if (P) {
        // out of the fingers and the edges of the palm
        for (let s = 0; s < FINGERS.length; s++) {
          const A = P[FINGERS[s][0]], B = P[FINGERS[s][1]];
          seg.subVectors(B, A); const l2 = seg.lengthSq(); const u = l2 > 1e-8 ? Math.max(0, Math.min(1, cp.subVectors(p, A).dot(seg) / l2)) : 0;
          cp.copy(A).addScaledVector(seg, u); aw.subVectors(p, cp); const d = aw.length(), min = 0.01 + br * 0.8;
          if (d < min && d > 1e-6) { aw.multiplyScalar(1 / d); p.copy(cp).addScaledVector(aw, min); const vn = v.dot(aw); if (vn < 0) v.addScaledVector(aw, -vn); }
        }
        // and off the palm's face, on the side it is held on
        const side = cp.subVectors(p, P[9]).dot(nrm);
        if (side < br * 0.6 && cp.lengthSq() < 0.07 * 0.07) { p.addScaledVector(nrm, br * 0.6 - side); const vn = v.dot(nrm); if (vn < 0) v.addScaledVector(nrm, -vn); }
      }
      // gone too far from the hand (spilt, or left behind): a drop falls from there, and it gathers again at the hand
      if (p.distanceTo(anchor) > r * 2.4) { if (!ball) { dripFrom(p, v.multiplyScalar(0.5), 0.035); tick(0.35); } p.copy(anchor).addScaledVector(bo[i], r * 0.3); v.set(0, 0, 0); }
    }
    // the surface over them: each a ball of the field, and one in the middle so it holds together
    const ext = r * 2.8, b = (rr) => 92 * (rr / (2 * ext)) ** 2;
    cluster.position.copy(anchor); cluster.scale.setScalar(ext); cluster.reset();
    const am = Math.max(0.15, amount);
    cluster.addBall(0.5, 0.5, 0.5, b(r * 0.5 * am), 12);
    for (let i = 0; i < n; i++) {
      const ux = (bp[i].x - anchor.x) / ext * 0.5 + 0.5, uy = (bp[i].y - anchor.y) / ext * 0.5 + 0.5, uz = (bp[i].z - anchor.z) / ext * 0.5 + 0.5;
      if (ux > 0.04 && ux < 0.96 && uy > 0.04 && uy < 0.96 && uz > 0.04 && uz < 0.96) cluster.addBall(ux, uy, uz, b(br * am), 12);
    }
    cluster.update();
    // the fingers spread: it leaks between them
    if (P && !ball) {
      let spread = 0; for (const [a, b] of [[8, 12], [12, 16], [16, 20]]) spread += P[a].distanceTo(P[b]) / 3;
      const rate = Math.max(0, spread - T.leak) * 260 * (0.5 + strength);
      leakIn -= dt * rate;
      while (leakIn < 0) { leakIn += 1; const [a, b] = GAPS[Math.floor(R() * 3)]; cp.copy(P[a]).lerp(P[b], 0.5); dripFrom(cp, aw.set(rnd(0.15), -0.3, rnd(0.15)), 0.022 + 0.015 * R()); tick(0.25); }
    }
  };

  const R = Math.random, rnd = (k) => (R() - 0.5) * 2 * k;
  const pos = new THREE.Vector3(), vel = new THREE.Vector3(), src = new THREE.Vector3(), mid = new THREE.Vector3(), tmp = new THREE.Vector3(), last = new THREE.Vector3();
  const fwd = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3();
  let phase = 'none', t = 0, amount = 0, strength = 0, fromWater = false, dripIn = 0, glass = 0, kind = 'blob', handV = 0, hadLast = false;
  const water = (n, at, speed, up0 = 1, size = 0.05) => { for (let i = 0; i < n; i++) fx.spawn({ kind: 3, x: at.x + rnd(0.08), y: at.y + rnd(0.08), z: at.z + rnd(0.08), vx: rnd(speed), vy: up0 * (0.4 + R()) * speed * 0.6, vz: rnd(speed), life: 0.6 + R() * 0.6, size: [size, size * 0.4], colour: [0.62, 0.84, 1], grav: -9, drag: 0.4 }); };
  const landsOn = (p) => { const g = world.ground(p.x, p.z); return g < world.water ? { y: world.water, wet: true } : { y: g, wet: false }; };
  const splash = (p, k = 1, wide = 1) => {
    const l = landsOn(p);
    water(Math.round(36 * k * wide), tmp.set(p.x, l.y + 0.05, p.z), 2.6 * k * Math.sqrt(wide), 1.4 / Math.sqrt(wide));
    if (l.wet) wave?.drop?.(p.x, p.z, 0.9 * k, 0.32 * k);
    onSplash?.(p.x, p.z);   // (where water comes down: a seed planted there is watered, nature.js)
    wave?.burst?.(Math.min(1, 0.7 * k), l.wet ? 1100 : 700, 0.4);
  };
  const radius = () => radiusOf(strength, T);
  const along = (k, out) => {   // the stream's line: up out of the water, over and down to the hand
    const a = 1 - k;
    return out.set(a * a * src.x + 2 * a * k * mid.x + k * k * pos.x, a * a * src.y + 2 * a * k * mid.y + k * k * pos.y, a * a * src.z + 2 * a * k * mid.z + k * k * pos.z);
  };

  let warmOn = false;
  const api = {
    /** drawn in the frames the world is warmed in, so its programs are built then, not on the first gathering */
    warm(on) { warmOn = on; orb.visible = on; stream.visible = on; cluster.visible = on; if (on) { cluster.reset(); cluster.addBall(0.5, 0.5, 0.5, 2, 12); cluster.update(); } },
    get active() { return phase !== 'none'; },
    get phase() { return phase; },
    get at() { return pos; },
    get strength() { return strength; },
    get radius() { return radius(); },
    /** water gathers at the hand (world, the palm): from the water at source (or out of the air: null), so strong */
    lift(hand, source, s) {
      strength = s; fromWater = Boolean(source); pos.copy(hand); last.copy(hand); hadLast = false;
      phase = 'gathering'; t = 0; amount = 0; glass = 0; kind = 'blob';
      if (fromWater) {
        src.copy(source); src.y = Math.max(src.y, world.water);
        mid.copy(src).lerp(hand, 0.5); mid.y = Math.max(src.y, hand.y) + 0.8 + 0.4 * strength;
        wave?.drop?.(src.x, src.z, 0.8, 0.3 + 0.3 * strength); water(Math.round(14 + 20 * strength), src, 1.2, 1.6); wave?.burst?.(0.5, 420, 0.7);
      }
    },
    /** One frame, after the 3D hand is drawn. tk: tk.js; ev: what it said this frame; palm: the right palm (world) as
     *  the hand is drawn this frame, or null */
    update(dt, tk, ev, palm, P = null, down = false) {
      U.uT.value += dt; tickIn -= dt; sloshIn -= dt;
      camera.getWorldDirection(fwd); right.set(1, 0, 0).applyQuaternion(camera.quaternion); up.set(0, 1, 0).applyQuaternion(camera.quaternion);
      const r0 = radius();
      // held on the hand, exactly: a little above the palm
      if (palm && (phase === 'gathering' || phase === 'held')) {
        // (the palm's side it is held on: of its two faces, the one more up and to the eye)
        if (P) { nrm.crossVectors(seg.subVectors(P[5], P[0]), cp.subVectors(P[17], P[0])).normalize(); if (nrm.y * 0.7 - nrm.dot(fwd) * 0.3 < 0) nrm.negate(); } else nrm.copy(up);
        tmp.copy(palm).addScaledVector(up, r0 * 0.75 + 0.02).addScaledVector(fwd, 0.02);
        anchor.copy(palm).addScaledVector(nrm, r0 * 0.7 + 0.012);
        if (!seeded) { seed(anchor, r0); lastA.copy(anchor); lastAV.set(0, 0, 0); }
        // (a jerk of the hand sloshes it)
        if (dt > 0) { av.subVectors(anchor, lastA).divideScalar(dt); const acc = aw.subVectors(av, lastAV).length() / dt; lastAV.copy(av); lastA.copy(anchor);
          if (acc > 25 && sloshIn <= 0 && phase === 'held') { wave?.burst?.(Math.min(0.5, acc / 120) * (0.5 + strength), 520, 0.28); sloshIn = 0.25; } }
        if (hadLast && dt > 0) handV += (tmp.distanceTo(last) / dt - handV) * Math.min(1, dt * 12);
        last.copy(tmp); hadLast = true; pos.copy(anchor);
      }
      for (const e of ev) {
        if (phase !== 'held' && phase !== 'gathering') break;
        if (e === 'sphere' && kind !== 'sphere' && P) {
          // squeezed: it squirts out between the fingers, with a squelch
          for (const [a, b] of GAPS) { cp.copy(P[a]).lerp(P[b], 0.5); aw.subVectors(cp, anchor).normalize(); for (let i = 0; i < 6 + 6 * strength; i++) fx.spawn({ kind: 3, x: cp.x, y: cp.y, z: cp.z, vx: aw.x * (2 + 2 * R()) + rnd(0.4), vy: aw.y * (2 + 2 * R()) + rnd(0.4) + 0.5, vz: aw.z * (2 + 2 * R()) + rnd(0.4), life: 0.6, size: [0.02, 0.01], colour: [0.7, 0.88, 1], grav: -9, drag: 0.2 }); }
          wave?.burst?.(0.45, 360, 0.18); tick(0.6);
        }
        if (e === 'sphere' || e === 'blob') kind = e;
        else if (e === 'throw') {
          const v = tk.vel, ball = tk.form === 'sphere' || kind === 'sphere', sp = T.throwSpeed * (1 + 0.6 * strength) * (ball ? 1.25 : 0.9);
          vel.copy(fwd).multiplyScalar(sp).addScaledVector(right, v.x * 3).addScaledVector(up, 2.5 - v.y * 3);
          kind = ball ? 'sphere' : 'blob'; phase = 'flying'; amount = 1;
          // (loose water does not stay together: it sprays out along the way it was thrown)
          if (!ball) for (let i = 0, n = Math.round(24 + 36 * strength); i < n; i++) fx.spawn({ kind: 3, x: pos.x + rnd(r0), y: pos.y + rnd(r0), z: pos.z + rnd(r0), vx: vel.x * (0.5 + 0.5 * R()) + rnd(3), vy: vel.y * (0.5 + 0.5 * R()) + rnd(2), vz: vel.z * (0.5 + 0.5 * R()) + rnd(3), life: 0.7 + R() * 0.5, size: [0.05, 0.02], colour: [0.62, 0.84, 1], grav: -9, drag: 0.3 });
          wave?.burst?.(0.35 + 0.3 * strength, 1600, 0.25);
        } else if (e === 'drop') {
          const at = pourTo?.(pos);
          if (at) { phase = 'pouring'; t = 0; src.copy(pos); mid.copy(at); }   // (src: from, mid: onto)
          else { phase = 'flying'; vel.set(0, -0.5, 0); kind = 'blob'; amount = 1; }
        }
      }
      if (phase === 'none') { orb.visible = warmOn; stream.visible = warmOn; cluster.visible = warmOn; seeded = false; return; }
      let r = r0, wob = 0.03, glassTo = 0;
      stream.visible = false;
      if (phase === 'gathering') {
        t = Math.min(1, t + dt / T.gather); amount = 1 - (1 - t) ** 2;
        if (fromWater) {
          // the stream, unbroken from the water to the hand: its front rises to the hand, then its tail follows it in
          const head = Math.min(1, t * 1.6), tail = Math.max(0, t * 1.6 - 0.6), rs = 0.03 + 0.045 * strength;
          mid.copy(src).lerp(pos, 0.5); mid.y = Math.max(src.y, pos.y) + 0.8 + 0.4 * strength;
          for (let i = 0; i < T.links; i++) {
            const k = tail + (head - tail) * (i / (T.links - 1)), w = rs * (0.75 + 0.25 * Math.sin(U.uT.value * 9 + i * 1.3)) * (tail > 0.95 ? 0 : 1);
            along(k, tmp); M.compose(tmp, Q.identity(), S.setScalar(Math.max(0.0001, w))); stream.setMatrixAt(i, M);
          }
          stream.instanceMatrix.needsUpdate = true; stream.visible = true;
          if (R() < dt * 40) { along(tail + (head - tail) * R(), tmp); water(1, tmp, 0.2, 0.3, 0.04); }
        } else if (R() < dt * 70) {
          // drawn out of the air: mist pulled in from round the hand
          tmp.set(rnd(1), rnd(1), rnd(1)).normalize(); const d = 0.35 + 0.35 * R();
          fx.spawn({ kind: 3, x: pos.x + tmp.x * d, y: pos.y + tmp.y * d, z: pos.z + tmp.z * d, vx: -tmp.x * d * 2.6, vy: -tmp.y * d * 2.6, vz: -tmp.z * d * 2.6, life: 0.36, size: [0.025, 0.05], colour: [0.75, 0.9, 1], grav: 0, drag: 0 });
        }
        if (t >= 1) phase = 'held';
      }
      cluster.visible = false;
      if (phase === 'held' || phase === 'gathering') {
        const ball = kind === 'sphere';
        simulate(dt, P, r0, ball, down); cluster.visible = !ball || glass < 0.9;
        glassTo = ball ? 1 : 0; if (ball) r *= 0.8;
        wob = ball ? 0.004 : 0.025 + Math.min(0.06, handV * 0.02);
        // drips from loose water
        if (!ball && phase === 'held' && (dripIn -= dt) <= 0) { dripIn = 0.2 + R() * 0.3 - 0.1 * strength; fx.spawn({ kind: 3, x: pos.x + rnd(r * 0.5), y: pos.y - r * 0.9, z: pos.z + rnd(r * 0.5), vx: 0, vy: -0.2, vz: 0, life: 0.9, size: [0.03, 0.014], colour: [0.62, 0.84, 1], grav: -9, drag: 0.1 }); }
      } else if (phase === 'flying') {
        const ball = kind === 'sphere';
        glassTo = ball ? 1 : 0; if (ball) r *= 0.8; else { r *= 0.85; wob = 0.06; }
        vel.y -= 9.8 * dt; pos.addScaledVector(vel, dt);
        if (R() < dt * (ball ? 25 : 60)) water(1, pos, 0.3, 0.2, 0.04);
        if (pos.y <= landsOn(pos).y + 0.05) {
          const k = 0.7 + 1.1 * strength;
          if (ball) { splash(pos, k * 1.3, 0.8); onHit?.(pos, vel, k); }
          else splash(pos, k, 1.8);
          phase = 'none';
        }
      } else if (phase === 'pouring') {
        t = Math.min(1, t + dt / 0.6);
        pos.copy(src).lerp(mid, t * t); pos.y += Math.sin(t * Math.PI) * 0.3;
        r *= 1 - 0.5 * t;
        if (R() < dt * 50) water(1, pos, 0.3, -0.5, 0.04);
        if (t >= 1) { splash(mid, 0.6); phase = 'none'; }
      }
      glass += (glassTo - glass) * Math.min(1, dt * 30);
      U.uWob.value = wob; U.uGlass.value = glass;
      if (phase === 'none') { orb.visible = warmOn; return; }
      // (loose in the hand the surface over the small bodies is the water; pressed, the glassy ball)
      const loose = (phase === 'held' || phase === 'gathering');
      orb.visible = !loose || kind === 'sphere';
      if (loose && kind === 'sphere') r *= 0.5 + 0.5 * glass;
      orb.position.copy(pos);
      orb.quaternion.copy(camera.quaternion);
      orb.scale.setScalar(r * Math.max(0.12, amount));
    },
    /** let go at once (the game ending it some other way) */
    drop() { if (phase === 'held' || phase === 'gathering') { phase = 'flying'; vel.set(0, 0, 0); kind = 'blob'; amount = 1; } },
  };
  return api;
}

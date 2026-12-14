// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: Water, the spell, done (what the hands mean is tk.js). Water rises from the pond where the index points,
// in a rising stream, and comes to hang in front of the right hand: a trembling body of water, light through it and
// bright at its rim, that follows the hand with a little weight and drips. Closed, it is drawn into a smooth ball;
// between two hands it is drawn long or pressed small; whirled, it spins flat; thrown, it flies and splashes where it
// comes down (the pond rings if it lands there); burst, it flies apart in drops; given back, it pours back into the
// pond; let fall, it falls. One mesh (its trembling done on the GPU) and the game's own pooled drops: nothing is made
// while it is played with.
import * as THREE from 'three';

export const TKW = {
  size: 0.085,    // m: its radius held (a double handful)
  ahead: 0.3,     // m: in front of the hand
  spring: 55,     // how hard it is pulled after the hand (its weight)
  throwSpeed: 13, // m/s straight ahead when thrown
  liftTime: 0.9,  // s to rise from the pond to the hand
};

export function createTKWater({ scene, camera, world, fx, wave, onSplash, pourTo, T = TKW }) {
  const U = { uT: { value: 0 }, uWob: { value: 0.03 } };
  const mat = new THREE.MeshStandardMaterial({ color: '#4f9fd6', roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.8, emissive: '#0c3a5e', emissiveIntensity: 0.9, depthWrite: false });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = 'uniform float uT; uniform float uWob;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float w = sin(position.x * 5.0 + uT * 4.1) * sin(position.y * 6.0 + uT * 3.3) * sin(position.z * 5.5 + uT * 3.7)
              + 0.5 * sin(position.y * 11.0 - uT * 6.0);
      transformed += normal * w * uWob;`);
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
      float rim = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 2.2);
      // (light through it: bright where it is thin at the rim, a glint on top)
      outgoingLight += vec3(0.62, 0.86, 1.0) * rim * 0.9 + vec3(1.0) * pow(max(0.0, normal.y), 24.0) * 0.6;
      diffuseColor.a = mix(diffuseColor.a, 1.0, rim * 0.55);
      #include <opaque_fragment>`);
  };
  const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 4), mat);
  orb.visible = false; orb.renderOrder = 9; orb.frustumCulled = false; scene.add(orb);

  const R = Math.random, rnd = (k) => (R() - 0.5) * 2 * k;
  const pos = new THREE.Vector3(), vel = new THREE.Vector3(), from = new THREE.Vector3(), to = new THREE.Vector3(), tmp = new THREE.Vector3();
  const Y = new THREE.Vector3(0, 1, 0), fwd = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(), ndc = new THREE.Vector3();
  let phase = 'none', t = 0, amount = 0, dripIn = 0, spinA = 0;
  const water = (n, at, speed, up0 = 1, size = 0.05) => { for (let i = 0; i < n; i++) fx.spawn({ kind: 3, x: at.x + rnd(0.08), y: at.y + rnd(0.08), z: at.z + rnd(0.08), vx: rnd(speed), vy: up0 * (0.4 + R()) * speed * 0.6, vz: rnd(speed), life: 0.6 + R() * 0.6, size: [size, size * 0.45], colour: [0.62, 0.84, 1], grav: -9, drag: 0.4 }); };
  const landsOn = (p) => { const g = world.ground(p.x, p.z); return g < world.water ? { y: world.water, wet: true } : { y: g, wet: false }; };
  const splash = (p, k = 1) => {
    const l = landsOn(p);
    water(Math.round(36 * k), tmp.set(p.x, l.y + 0.05, p.z), 2.6 * k, 1.4);
    if (l.wet) wave?.drop?.(p.x, p.z, 0.9 * k, 0.32 * k);
    onSplash?.(p.x, p.z);   // (MAGICIAN: where water comes down: a seed planted there is watered, nature.js)
    wave?.burst?.(0.7 * k, l.wet ? 1100 : 700, 0.4);
  };
  /** where it hangs: before the right hand in the world, or along the line through it seen, a metre off */
  const target = (hand, screen) => {
    camera.getWorldDirection(fwd); up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    if (hand) return to.copy(hand).addScaledVector(fwd, T.ahead).addScaledVector(up, 0.05);
    const s = screen ?? { x: 0.62, y: 0.55 };
    ndc.set(s.x * 2 - 1, -(s.y * 2 - 1), 0.5).unproject(camera).sub(camera.position).normalize();
    return to.copy(camera.position).addScaledVector(ndc, 1.0);
  };

  // (MAGICIAN: drawn in the frames the world is warmed in, so its program is built then, not on the first lift)
  let warmOn = false;
  const api = {
    warm(on) { warmOn = on; orb.visible = on; },
    get active() { return phase !== 'none'; },
    get phase() { return phase; },
    get at() { return pos; },
    /** water rises from the pond at p */
    lift(p) {
      from.copy(p); from.y = world.water; pos.copy(from); vel.set(0, 0, 0); phase = 'lifting'; t = 0; amount = 0;
      wave?.drop?.(p.x, p.z, 0.8, 0.45); water(20, from, 1.2, 1.6); wave?.burst?.(0.5, 420, 0.7);
    },
    /** One frame. tk: tk.js; ev: what it said this frame; hand: the right palm in the world (or null); screen: the
     *  right palm in the picture (or null) */
    update(dt, tk, ev, hand, screen) {
      U.uT.value += dt;
      camera.getWorldDirection(fwd); right.set(1, 0, 0).applyQuaternion(camera.quaternion); up.set(0, 1, 0).applyQuaternion(camera.quaternion);
      for (const e of ev) {
        if (phase !== 'held' && phase !== 'lifting') break;
        if (e === 'throw') { const v = tk.vel; phase = 'flying'; vel.copy(fwd).multiplyScalar(T.throwSpeed).addScaledVector(right, v.x * 4).addScaledVector(up, 3 - v.y * 4); wave?.burst?.(0.35, 1600, 0.25); }
        else if (e === 'drop') { phase = 'flying'; vel.multiplyScalar(0.3); }
        else if (e === 'burst') { phase = 'none'; for (let i = 0; i < 70; i++) { tmp.set(rnd(1), rnd(1), rnd(1)).normalize().multiplyScalar(2.5 + R() * 2.5); fx.spawn({ kind: 3, x: pos.x, y: pos.y, z: pos.z, vx: tmp.x, vy: tmp.y + 1, vz: tmp.z, life: 0.7 + R() * 0.7, size: [0.05, 0.022], colour: [0.62, 0.84, 1], grav: -9, drag: 0.6 }); } wave?.burst?.(0.8, 2200, 0.45); }
        else if (e === 'return') { phase = 'returning'; t = 0; to.copy(pos); const at = pourTo?.(pos); if (at) from.copy(at); wave?.burst?.(0.3, 600, 0.5); }   // (MAGICIAN: given back over something that wants it (a seed planted), poured on that)
      }
      if (phase === 'none') { orb.visible = warmOn; return; }
      let r = T.size, sx = 1, sy = 1, sz = 1, wob = 0.03;
      if (phase === 'lifting') {
        t = Math.min(1, t + dt / T.liftTime); amount = t;
        const k = 1 - (1 - t) ** 2;
        target(hand, screen);
        // up out of the pond, and over to the hand
        tmp.copy(from).lerp(to, k); tmp.y += Math.sin(k * Math.PI) * 0.8;
        pos.copy(tmp);
        if (R() < dt * 40) water(1, tmp.copy(from).lerp(pos, R()), 0.2, 0.5, 0.04);
        if (t >= 1) { phase = 'held'; vel.set(0, 0, 0); }
      } else if (phase === 'held') {
        target(hand, screen);
        // after the hand, with a little weight
        vel.addScaledVector(tmp.subVectors(to, pos), T.spring * dt).multiplyScalar(Math.exp(-2 * Math.sqrt(T.spring) * dt * 0.8));
        pos.addScaledVector(vel, dt);
        const sph = tk.form === 'sphere';
        wob = sph ? 0.006 : 0.03 + Math.min(0.05, vel.length() * 0.02); if (sph) r *= 0.85;
        const s = tk.stretch; sx = s; sy = 1 / Math.sqrt(s); sz = 1 / Math.sqrt(s);
        if (s < 1) r *= 0.8 + 0.2 * s;
        if (tk.spin > 0) { spinA += dt * 14 * tk.spin; sx *= 1 + 0.6 * tk.spin; sz *= 1 + 0.6 * tk.spin; sy *= 1 - 0.68 * tk.spin;
          if (R() < dt * 30 * tk.spin) { const a = R() * 6.283; tmp.set(pos.x + Math.cos(a) * r * 1.7, pos.y + rnd(0.02), pos.z + Math.sin(a) * r * 1.7); fx.spawn({ kind: 3, x: tmp.x, y: tmp.y, z: tmp.z, vx: -Math.sin(a) * 2.4, vy: 0.3, vz: Math.cos(a) * 2.4, life: 0.4, size: [0.035, 0.016], colour: [0.7, 0.9, 1], grav: -3, drag: 1 }); } }
        // drips
        if (!sph && (dripIn -= dt) <= 0) { dripIn = 0.18 + R() * 0.3; fx.spawn({ kind: 3, x: pos.x + rnd(r * 0.5), y: pos.y - r * 0.9, z: pos.z + rnd(r * 0.5), vx: 0, vy: -0.2, vz: 0, life: 0.9, size: [0.03, 0.014], colour: [0.62, 0.84, 1], grav: -9, drag: 0.1 }); if (R() < 0.3) wave?.drip?.(0.6); }
      } else if (phase === 'flying') {
        vel.y -= 9.8 * dt; pos.addScaledVector(vel, dt);
        if (R() < dt * 50) water(1, pos, 0.3, 0.2, 0.04);
        if (pos.y <= landsOn(pos).y + 0.05) { splash(pos, 1); phase = 'none'; }
      } else if (phase === 'returning') {
        t = Math.min(1, t + dt / 0.9);
        const k = t * t;
        pos.copy(to).lerp(from, k); pos.y += Math.sin(t * Math.PI) * 0.5;
        r *= 1 - 0.6 * k;
        if (t >= 1) { splash(from, 0.6); phase = 'none'; }
      }
      U.uWob.value = wob;
      orb.visible = phase !== 'none';
      orb.position.copy(pos);
      if (phase === 'held' && tk.spin > 0.05) { orb.quaternion.setFromAxisAngle(Y, spinA); }
      else orb.quaternion.copy(camera.quaternion);
      orb.scale.set(r * sx * Math.max(0.15, amount), r * sy * Math.max(0.15, amount), r * sz * Math.max(0.15, amount));
    },
    /** let go at once (the game ending it some other way) */
    drop() { if (phase === 'held' || phase === 'lifting') { phase = 'flying'; vel.set(0, 0, 0); } },
  };
  return api;
}

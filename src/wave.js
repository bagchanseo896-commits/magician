// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: water that is touched. A small wave field (a height for each of 128 x 128 points over the pond, 24 m
// across) is stepped on the GPU each frame while anything moves in it: a touch pushes it down where the hand is, the
// waves spread from there, cross, meet the edge and die away, and the pond's surface (meadow/world.js) is lit and bent
// by them. Where the hand meets the water it answers to what the hand does:
//   slap      an open hand coming down fast onto it: a big splash, drops thrown up, a smack
//   drag      a hand moved along it: a wake behind it, a swish as loud as it is quick
//   (MAGICIAN, from the owner: one gesture, one thing. Water is carried by the Water spell (tk.js) alone, so the pond's
//   own scoop, and the pour, squeeze and fling of the water so held, are off (WAVE.scoop): a hand in the water makes
//   waves, slaps and wakes, as a real hand does, and takes none up)
// Nothing is made each frame: the drops are the game's own pooled particles (fx), the field is two render targets.
// classify() is pure: tested (tests/unit/wave.test.mjs).
import * as THREE from 'three';

export const WAVE = {
  centre: [19, 5],   // the pond (m)
  size: 24,          // m across the field
  res: 128,          // points along each side
  damp: 0.988,       // how much of a wave is left each step
  bend: 6,           // how much the waves bend the surface's light
  slap: 0.9,         // view heights a second down for a slap
  lift: 0.8,         // view heights a second up for a scoop
  drag: 0.35,        // m/s along the water for a wake
  fling: 2.2,        // view widths a second for a throw
  leak: 0.12,        // of the held water lost each second through the fingers
  scoop: false,      // an open hand lifted quickly takes water up (off: the Water spell carries water)
};

/** What the hand does to the water this frame. s: { on (touching water), was (touching last frame), shape, vy (view
 *  heights/s, + down), speed (m/s along the water), held (0..1 water in the hand), fast (view widths/s) }. Gives
 *  'slap' | 'scoop' | 'drag' | 'pour' | 'squeeze' | 'fling' | ''. */
export function classify(s, T = WAVE) {
  if (s.held > 0.05) {
    if (s.shape === 'fist') return 'squeeze';
    if (s.fast > T.fling && s.heldT > 0.4) return 'fling';   // (not the lift that took it up)
    if (s.shape && s.shape !== 'open') return 'pour';
    return '';
  }
  if (s.on && !s.was && s.shape === 'open' && s.vy > T.slap) return 'slap';
  if (T.scoop && s.on && s.shape === 'open' && s.vy < -T.lift) return 'scoop';
  if (s.on && s.speed > T.drag) return 'drag';
  return '';
}

export function createWave({ renderer, air, world, camera, scene, fx, sound = null, onPlay = () => {} }) {
  const T = WAVE, U = air.uniforms, N = T.res;
  const opts = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false };
  let a = new THREE.WebGLRenderTarget(N, N, opts), b = new THREE.WebGLRenderTarget(N, N, opts);
  // (MAGICIAN: room for every fingertip of both hands, the palms and the wave each pushes ahead of it)
  const drops = Array.from({ length: 20 }, () => new THREE.Vector4());
  const sim = new THREE.ShaderMaterial({
    uniforms: { tPrev: { value: null }, uTexel: { value: 1 / N }, uDamp: { value: T.damp }, uDrops: { value: drops }, uSize: { value: T.size } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */ `
      varying vec2 vUv; uniform sampler2D tPrev; uniform float uTexel, uDamp, uSize; uniform vec4 uDrops[20];
      void main() {
        vec4 c = texture2D(tPrev, vUv);
        float e = uTexel;
        // (the wave: the mean of its neighbours, twice, less where it was a step ago; r now, g a step ago)
        float n = texture2D(tPrev, vUv + vec2(e, 0.0)).r + texture2D(tPrev, vUv - vec2(e, 0.0)).r + texture2D(tPrev, vUv + vec2(0.0, e)).r + texture2D(tPrev, vUv - vec2(0.0, e)).r;
        float h = (n * 0.5 - c.g) * uDamp;
        // (pushed down where a hand is)
        vec2 p = (vUv - 0.5) * uSize;
        for (int i = 0; i < 20; i++) { vec4 d = uDrops[i]; if (d.w != 0.0) { float r = length(p - d.xy); h -= d.w * (1.0 - smoothstep(0.0, d.z, r)); } }
        // (at the field's edge it goes still)
        float edge = smoothstep(0.0, 0.04, min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y)));
        gl_FragColor = vec4(h * edge, c.r * edge, 0.0, 1.0);
      }`,
    depthTest: false, depthWrite: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), sim); quad.frustumCulled = false;
  const simScene = new THREE.Scene(); simScene.add(quad);
  const simCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  // (both cleared to still water at the start)
  for (const t of [a, b]) { renderer.setRenderTarget(t); renderer.setClearColor(0x000000, 0); renderer.clear(); }
  renderer.setRenderTarget(null);
  U.tRipple.value = a.texture; U.uRipO.value.set(T.centre[0], T.centre[1]); U.uRipS.value = T.size; U.uRipK.value = T.bend;

  let quiet = 99, nd = 0;
  const drop = (x, z, r, k) => { if (nd >= drops.length) return; const lx = x - T.centre[0], lz = z - T.centre[1]; if (Math.abs(lx) > T.size / 2 || Math.abs(lz) > T.size / 2) return; drops[nd++].set(lx, lz, r, k); quiet = 0; };

  // ---- sounds: a smack, a swish (a noise bed as loud as the drag is quick), drips ----
  const ctx = sound?.ctx ?? null;
  let swish = null, noiseBuf = null;
  if (ctx) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.6;
    swish = ctx.createGain(); swish.gain.value = 0; src.connect(bp); bp.connect(swish); swish.connect(ctx.destination); src.start();
  }
  const burst = (level, freq = 1400, len = 0.35) => {
    if (!ctx || ctx.state !== 'running' || sound?.quiet) return;
    const at = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.setValueAtTime(freq, at); f.frequency.exponentialRampToValueAtTime(freq * 0.4, at + len); f.Q.value = 0.8;
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.5 * level, at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    s.connect(f); f.connect(g); g.connect(ctx.destination); s.start(at, Math.random() * 0.5); s.stop(at + len + 0.02);
  };
  const drip = (level) => {
    if (!ctx || ctx.state !== 'running' || sound?.quiet) return;
    const at = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(900 + Math.random() * 600, at); o.frequency.exponentialRampToValueAtTime(1800 + Math.random() * 800, at + 0.05);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.06 * level, at + 0.004); g.gain.exponentialRampToValueAtTime(1e-4, at + 0.08);
    o.connect(g); g.connect(ctx.destination); o.start(at); o.stop(at + 0.1);
  };

  // ---- water held in a hand: a ball of it that shrinks as it leaks ----
  const blobTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const r = g.createRadialGradient(26, 24, 2, 32, 32, 30); r.addColorStop(0, 'rgba(255,255,255,0.95)'); r.addColorStop(0.3, 'rgba(170,225,255,0.55)'); r.addColorStop(0.85, 'rgba(90,170,230,0.35)'); r.addColorStop(1, 'rgba(90,170,230,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const hands = [0, 1].map(() => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: blobTex, transparent: true, depthWrite: false, toneMapped: false })); s.visible = false; s.renderOrder = 10; scene.add(s);
    return { s, was: false, vy: 0, py: null, px: null, fast: 0, held: 0, last: null, dripIn: 0, pour: 0, at: new THREE.Vector3(), dir: new THREE.Vector3(),
      tp: Array.from({ length: 5 }, () => new THREE.Vector3()), tpOn: false, tipIn: [false, false, false, false, false], wetT: 0, tickIn: 0, vel: new THREE.Vector3() };
  });
  const ndc = new THREE.Vector3(), R = Math.random, rnd = (k) => (R() - 0.5) * 2 * k;
  const spray = (p, n, up, wide, size = 0.05) => { for (let i = 0; i < n; i++) fx.spawn({ kind: 3, x: p.x + rnd(0.15), y: p.y + 0.05, z: p.z + rnd(0.15), vx: rnd(wide), vy: up * (0.5 + R()), vz: rnd(wide), life: 0.7 + R() * 0.5, size: [size, size * 0.4], colour: [0.75, 0.9, 1], grav: -9, drag: 0.3 }); };
  const throwDrops = (p, v, n) => { for (let i = 0; i < n; i++) fx.spawn({ kind: 3, x: p.x, y: p.y, z: p.z, vx: v.x * (0.6 + R() * 0.6) + rnd(0.5), vy: v.y * (0.6 + R() * 0.6) + 1 + R(), vz: v.z * (0.6 + R() * 0.6) + rnd(0.5), life: 1.2 + R() * 0.5, size: [0.05, 0.02], colour: [0.75, 0.9, 1], grav: -9, drag: 0.2 }); };
  const W = world.water;
  const tmp = new THREE.Vector3();

  const api = {
    /** MAGICIAN: one step of still water while the world loads: its program built then, not when a hand first meets the pond */
    warm() { const was = renderer.getRenderTarget(); sim.uniforms.tPrev.value = a.texture; renderer.setRenderTarget(b); renderer.render(simScene, simCam); renderer.setRenderTarget(was); },
    /** the last thing each hand did to the water (for checks) */
    did: ['', ''],
    /** (MAGICIAN) whether each hand is on the water now (levitation does not take then) */
    on: [false, false],
    /** (MAGICIAN) how wet each hand still is, 0..1 (in the water 1; out, drying over a few seconds) */
    get wet() { return [Math.min(1, hands[0].wetT / 2.6 + (api.on[0] ? 1 : 0)), Math.min(1, hands[1].wetT / 2.6 + (api.on[1] ? 1 : 0))]; },
    /** how much water each hand holds, 0..1 */
    get held() { return [hands[0].held, hands[1].held]; },
    /** a touch pushing the water at (x, z): r m across, k how hard (for others: the Water spell's splash) */
    drop,
    /** (MAGICIAN) its sounds, for Water the spell (tkwater.js): a splash, a drip */
    burst: (...a) => burst(...a), drip: (...a) => drip(...a),
    /** One frame. touches: per hand (right, left) { x, y (the index tip, view 0..1), shape } or null. */
    update(dt, touches) {
      let loud = 0;
      for (let h = 0; h < 2; h++) {
        const H = hands[h], t = touches?.[h] ?? null;
        api.did[h] = '';
        if (!t) { H.tpOn = false; api.on[h] = false; H.was = false; H.py = H.px = null; H.last = null; if (H.held > 0) { H.held = 0; H.s.visible = false; } continue; }
        const vy = H.py == null || dt <= 0 ? 0 : (t.y - H.py) / dt, vx = H.px == null || dt <= 0 ? 0 : (t.x - H.px) / dt;
        H.vy += (vy - H.vy) * Math.min(1, dt * 14); H.fast += (Math.hypot(vx, vy) - H.fast) * Math.min(1, dt * 14);
        H.py = t.y; H.px = t.x;
        // (MAGICIAN: a hand in the world: in the water only if it is (reach.js); a finger pointed only without one)
        const hit = t.hit !== undefined ? (t.hit ?? { water: false }) : world.aim(camera.position, H.dir.copy(ndc.set(t.x * 2 - 1, -(t.y * 2 - 1), 0.5).unproject(camera)).sub(camera.position).normalize(), 18);
        const on = Boolean(hit.water && (t.hit !== undefined || hit.dist < 18)), p = on ? hit.point : null;
        api.on[h] = on;
        const speed = on && H.last ? Math.hypot(p.x - H.last.x, p.z - H.last.z) / Math.max(dt, 1e-3) : 0;
        if (on) { H.last = H.last ?? new THREE.Vector3(); H.last.copy(p); } else H.last = null;
        H.heldT = H.held > 0 ? (H.heldT ?? 0) + dt : 0;
        const what = classify({ on, was: H.was, shape: t.shape, vy: H.vy, speed, held: H.held, fast: H.fast, heldT: H.heldT });
        api.did[h] = what;
        // where the hand is when it holds water: just in front of the eye, along its line
        ndc.set(t.x * 2 - 1, -(t.y * 2 - 1), 0.5).unproject(camera); H.dir.copy(ndc).sub(camera.position).normalize();
        H.at.copy(camera.position).addScaledVector(H.dir, 1.3);
        if (on) {
          // the hand in the water always moves it: harder for a quicker hand
          drop(p.x, p.z, 0.35, 0.012 + Math.min(0.05, speed * 0.02));
          // (MAGICIAN, from the owner: touching the water should feel like it. Each fingertip in it pushes it by how fast
          //  it goes (a ring where it stands still, a wake behind it as it moves); one that goes in makes its own splash
          //  and bubbles, by how fast it went in; a quick hand throws spray off its tips; and the palm pushes a wave ahead)
          if (t.tips) {
            for (let i = 0; i < 5; i++) {
              const q = t.tips[i], inW = q.y < W && world.ground(q.x, q.z) < W;
              const v = H.tpOn && dt > 0 ? Math.hypot(q.x - H.tp[i].x, q.z - H.tp[i].z) / dt : 0, vin = H.tpOn && dt > 0 ? (H.tp[i].y - q.y) / dt : 0;
              if (inW) {
                drop(q.x, q.z, 0.09 + Math.min(0.08, v * 0.03), 0.006 + Math.min(0.035, v * 0.014));
                if (!H.tipIn[i] && vin > 0.15) { const k = Math.min(1, vin / 2); spray({ x: q.x, y: W, z: q.z }, Math.round(2 + 10 * k), 0.6 + 2 * k, 0.4 + k, 0.025 + 0.02 * k); for (let b = 0; b < 3 + 5 * k; b++) fx.spawn({ kind: 3, x: q.x + rnd(0.02), y: W - 0.02, z: q.z + rnd(0.02), vx: rnd(0.05), vy: 0.25 + R() * 0.3, vz: rnd(0.05), life: 0.45, size: [0.012, 0.02], colour: [0.92, 0.97, 1], grav: 0, drag: 1 }); if (H.tickIn <= 0) { burst(0.15 + 0.5 * k, 1700 + 600 * R(), 0.12); H.tickIn = 0.06; } }
                if (v > 1.6 && R() < dt * 8 * v) spray({ x: q.x, y: W, z: q.z }, 1, 0.5 + 0.3 * v, 0.3 + 0.2 * v, 0.03);
              } else if (H.tipIn[i]) { H.wetT = 2.6; for (let b = 0; b < 3; b++) fx.spawn({ kind: 3, x: q.x + rnd(0.01), y: q.y - 0.01, z: q.z + rnd(0.01), vx: rnd(0.1), vy: -0.4, vz: rnd(0.1), life: 0.7, size: [0.022, 0.01], colour: [0.75, 0.9, 1], grav: -9, drag: 0.1 }); }
              H.tipIn[i] = inW; H.tp[i].copy(q);
            }
            H.tpOn = true;
            if (H.last && speed > 0.25) { H.vel.set(p.x - H.last.x, 0, p.z - H.last.z); }
          }
          // the palm's bow wave, ahead of the way it goes
          if (speed > 0.25 && H.vel.lengthSq() > 1e-8) { const l = Math.hypot(H.vel.x, H.vel.z); drop(p.x + (H.vel.x / l) * 0.16, p.z + (H.vel.z / l) * 0.16, 0.22, Math.min(0.06, speed * 0.02)); }
          if (!t.tips) for (const w of hit.wet ?? []) if (R() < 0.35) drop(w.x, w.z, 0.12, 0.004 + Math.min(0.02, speed * 0.008));
          loud = Math.max(loud, Math.min(1, speed / 3));
        }
        if (what === 'slap') { drop(p.x, p.z, 0.9, 0.35); spray(p, 26, 3.2, 1.6, 0.07); burst(1, 1100, 0.45); onPlay(0.08); }
        else if (what === 'drag' && R() < dt * 10) { spray(p, 1, 0.8, 0.3, 0.04); onPlay(0.004); }
        else if (what === 'scoop') { H.held = 1; drop(p.x, p.z, 0.6, 0.2); spray(p, 8, 1.6, 0.6); burst(0.4, 1600, 0.25); onPlay(0.05); }
        else if (what === 'squeeze') { tmp.copy(H.dir).multiplyScalar(0.5); for (let i = 0; i < 18; i++) fx.spawn({ kind: 3, x: H.at.x, y: H.at.y, z: H.at.z, vx: rnd(2.2) + tmp.x, vy: rnd(1.2) + 0.6, vz: rnd(2.2) + tmp.z, life: 0.8 + R() * 0.4, size: [0.04, 0.015], colour: [0.75, 0.9, 1], grav: -9, drag: 0.4 }); H.held = 0; burst(0.5, 2600, 0.2); onPlay(0.05); }
        else if (what === 'fling') { tmp.copy(H.dir).multiplyScalar(5); throwDrops(H.at, tmp, 22); H.held = 0; burst(0.35, 2000, 0.3); onPlay(0.06); }
        else if (what === 'pour') { H.pour = 0.9; }
        if (H.pour > 0 && H.held > 0) {
          // poured out: a stream from the hand down to the ground or the water, with a splash where it lands
          H.pour -= dt; H.held = Math.max(0, H.held - dt * 1.2);
          for (let i = 0; i < 3; i++) fx.spawn({ kind: 3, x: H.at.x + rnd(0.03), y: H.at.y - 0.05, z: H.at.z + rnd(0.03), vx: rnd(0.1), vy: -0.5, vz: rnd(0.1), life: 1, size: [0.05, 0.02], colour: [0.75, 0.9, 1], grav: -9, drag: 0 });
          const below = world.ground(H.at.x, H.at.z);
          if (below < W && R() < dt * 12) { drop(H.at.x, H.at.z, 0.3, 0.08); spray({ x: H.at.x, y: W, z: H.at.z }, 2, 1.2, 0.5); }
          if (R() < dt * 8) drip(0.7);
          if (H.held <= 0) H.pour = 0;
        }
        if (H.held > 0 && H.pour <= 0) {
          // held: it leaks, a drop now and then
          H.held = Math.max(0, H.held - T.leak * dt);
          if ((H.dripIn -= dt) <= 0) { H.dripIn = 0.25 + R() * 0.5; fx.spawn({ kind: 3, x: H.at.x + rnd(0.05), y: H.at.y - 0.06, z: H.at.z + rnd(0.05), vx: 0, vy: -0.2, vz: 0, life: 1, size: [0.04, 0.015], colour: [0.75, 0.9, 1], grav: -9, drag: 0 }); if (world.ground(H.at.x, H.at.z) < W) drop(H.at.x, H.at.z, 0.2, 0.03); drip(0.4); }
        }
        H.s.visible = H.held > 0.03;
        if (H.s.visible) { H.s.position.copy(H.at); H.s.scale.setScalar(0.09 + 0.1 * H.held); H.s.material.opacity = 0.6 + 0.4 * H.held; }
        // (out of the water: drops off the fingertips for a while, ticking, fewer as they dry)
        H.tickIn -= dt;
        if (!on && t.tips) { for (let i = 0; i < 5; i++) { if (H.tipIn[i]) { H.wetT = 2.6; H.tipIn[i] = false; } H.tp[i].copy(t.tips[i]); } H.tpOn = true; }
        if (!on && H.wetT > 0 && t.tips) {
          H.wetT -= dt; const k = H.wetT / 2.6;
          if (R() < dt * (2 + 14 * k)) { const q = t.tips[Math.floor(R() * 5)]; fx.spawn({ kind: 3, x: q.x, y: q.y - 0.008, z: q.z, vx: 0, vy: -0.1, vz: 0, life: 1.2, size: [0.02, 0.009], colour: [0.75, 0.9, 1], grav: -9, drag: 0.05 }); if (H.tickIn <= 0 && R() < 0.5) { drip(0.25 + 0.4 * k); H.tickIn = 0.1; } }
        }
        H.was = on;
      }
      if (swish) swish.gain.setTargetAtTime(sound?.quiet ? 0 : 0.18 * loud, ctx.currentTime, 0.06);
      // the field: stepped while anything moves in it (its waves die away in about 8 s), then left alone
      quiet += dt;
      sim.uniforms.uDrops.value = drops;
      if (quiet < 8) {
        const was = renderer.getRenderTarget();
        for (let s = 0; s < 2; s++) {
          sim.uniforms.tPrev.value = a.texture; renderer.setRenderTarget(b); renderer.render(simScene, simCam);
          const k = a; a = b; b = k;
          if (s === 0) for (const d of drops) d.w = 0;   // (pushed once a frame)
        }
        renderer.setRenderTarget(was);
        U.tRipple.value = a.texture; U.uRipOn.value = 1;
      } else U.uRipOn.value = 0;
      for (const d of drops) d.w = 0; nd = 0;
    },
  };
  return api;
}

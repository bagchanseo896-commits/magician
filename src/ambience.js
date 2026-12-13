// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: the place's own sound, made in code, for the published game. The fuller sound (sound.js) lays recordings of
// birds, treetops, grass and the lake under everything, but those recordings may not be passed on and are not in this
// repo, so without them the meadow was silent. Here, from noise and tones on the same sound card:
//   wind        filtered noise, rising and falling in gusts every few seconds, swinging from side to side
//   grass       a high rustle, louder in long grass and when walking through it, and in a gust
//   leaves      a hiss near trees in leaf, with the gusts
//   water       slow laps (low noise swelling and falling) and the odd plip, near the lake and the stream
//   birds       short rising chirps, two to five at a time, from one side or the other, now and then
// It stands aside when the recordings are there (sound.has('birds')), and is as quiet as the sound is (M).
export function createAmbience(sound) {
  const ctx = sound.ctx, R = Math.random, now = () => ctx.currentTime;
  const out = ctx.createGain(); out.gain.value = 0; out.connect(ctx.destination);
  const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = R() * 2 - 1;
  const noise = () => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.loopStart = R(); s.start(0, R() * 2); return s; };
  const filt = (type, f, q = 0.7) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
  const gain = (v = 0) => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const pan = () => { const p = ctx.createStereoPanner(); return p; };
  const bed = (chainOf) => { const g = gain(0), p = pan(); let n = noise(); for (const f of chainOf) { n.connect(f); n = f; } n.connect(g); g.connect(p); p.connect(out); return { g, p }; };
  const wind = bed([filt('lowpass', 520, 0.5), filt('peaking', 260, 1)]);
  const grass = bed([filt('bandpass', 3400, 0.8), filt('highshelf', 6000, 0.7)]);
  const leaves = bed([filt('highpass', 1800, 0.5), filt('lowpass', 7000, 0.5)]);
  const water = bed([filt('lowpass', 520, 0.8), filt('highpass', 90, 0.7)]);
  let gust = 0.3, gustTo = 0.3, gustIn = 0, birdsIn = 2, lapIn = 0, plipIn = 1, wet = 0, near = 0, lookIn = 0, on = false;
  const ease = (p, v, c = 0.4) => p.setTargetAtTime(v, now(), c);

  function chirps(at, side) {
    const n = 2 + Math.floor(R() * 4), base = 2300 + R() * 1600, p = pan(); p.pan.value = side; p.connect(out);
    for (let i = 0; i < n; i++) {
      const t0 = at + i * (0.09 + R() * 0.07), o = ctx.createOscillator(), g = gain(0);
      o.type = 'sine'; o.frequency.setValueAtTime(base * (0.9 + R() * 0.2), t0); o.frequency.exponentialRampToValueAtTime(base * (1.3 + R() * 0.5), t0 + 0.06);
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.022 + R() * 0.02, t0 + 0.012); g.gain.exponentialRampToValueAtTime(1e-4, t0 + 0.08);
      o.connect(g); g.connect(p); o.start(t0); o.stop(t0 + 0.1);
    }
  }
  function lap(at, level) {
    water.g.gain.cancelScheduledValues(at); water.g.gain.setTargetAtTime(level * (0.6 + 0.4 * R()), at, 0.35); water.g.gain.setTargetAtTime(level * 0.15, at + 0.7, 0.5);
  }
  function plip(at, level) {
    const o = ctx.createOscillator(), g = gain(0), p = pan(); p.pan.value = R() * 1.4 - 0.7;
    o.frequency.setValueAtTime(700 + R() * 500, at); o.frequency.exponentialRampToValueAtTime(1500 + R() * 900, at + 0.05);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.05 * level, at + 0.005); g.gain.exponentialRampToValueAtTime(1e-4, at + 0.09);
    o.connect(g); g.connect(p); p.connect(out); o.start(at); o.stop(at + 0.1);
  }

  const tap = ctx.createAnalyser(); tap.fftSize = 2048; out.connect(tap); const td = new Float32Array(tap.fftSize);
  return {
    /** how loud it is now (rms of the last 40 ms), for checks */
    get level() { tap.getFloatTimeDomainData(td); let q = 0; for (const v of td) q += v * v; return Math.sqrt(q / td.length); },
    /** a rustle of leaves now (a tree touched), 0..1 */
    rustle(level) { if (ctx.state !== 'running') return; const at = now(); leaves.g.gain.cancelScheduledValues(at); leaves.g.gain.setTargetAtTime(0.25 * level, at, 0.03); leaves.g.gain.setTargetAtTime(0.02, at + 0.35, 0.4); grass.g.gain.setTargetAtTime(0.06 * level, at, 0.05); },
    /** Each frame: what is about the player (world: the meadow; walker: the player; calm: 0 while birds have fled). */
    update(dt, world, walker, calm = 1) {
      if (ctx.state !== 'running') return;
      const want = sound.has?.('birds') ? 0 : sound.quiet ? 0 : 1.8 * (sound.volume ?? 1);
      if (!on || Math.abs(out.gain.value - want) > 0.01) { out.gain.setTargetAtTime(want, now(), 0.5); on = true; }
      if (want === 0) return;
      const f = walker.feet, at = now();
      // the gusts
      if ((gustIn -= dt) <= 0) { gustTo = 0.15 + R() * R() * 0.85; gustIn = 2 + R() * 5; ease(wind.p.pan, R() * 1.2 - 0.6, 1.5); }
      gust += (gustTo - gust) * Math.min(1, dt * 0.8);
      // what is round about, four times a second
      if ((lookIn -= dt) <= 0) {
        lookIn = 0.25;
        let w = 0;
        for (let n = 0; n < 12; n++) { const a = (n / 12) * Math.PI * 2; for (const r of [4, 9, 15]) if (world.ground(f.x + Math.cos(a) * r, f.z + Math.sin(a) * r) < world.water) w++; }
        if (world.ground(f.x, f.z) < world.water) w += 12;
        wet = Math.min(1, w / 14);
        near = 0;
        for (const tr of world.trees ?? []) { if (!tr || tr.down || tr.burnt > 0.8) continue; near = Math.max(near, 1 - (Math.hypot(tr.x - f.x, tr.z - f.z) - (tr.r ?? 2)) / 14); }
        near = Math.max(0, Math.min(1, near));
      }
      const tall = world.grassAt?.(f.x, f.z) ?? 0.5, moving = Math.min(1, (walker.speed ?? 0) / 4);
      ease(wind.g.gain, 0.05 + 0.22 * gust, 0.6);
      ease(grass.g.gain, (0.012 + 0.05 * gust + 0.09 * moving) * (0.3 + 0.7 * tall), 0.25);
      ease(leaves.g.gain, near * (0.01 + 0.07 * gust), 0.5);
      if (wet > 0.02 && (lapIn -= dt) <= 0) { lap(at, 0.35 * wet); lapIn = 1.2 + R() * 1.6; }
      if (wet < 0.02) ease(water.g.gain, 0, 0.6);
      if (wet > 0.1 && (plipIn -= dt) <= 0) { plip(at, wet); plipIn = 0.6 + R() * 2.5; }
      if ((birdsIn -= dt) <= 0) { if (calm > 0.5) chirps(at + 0.02, R() * 1.6 - 0.8); birdsIn = 1.5 + R() * 4.5; }
    },
  };
}

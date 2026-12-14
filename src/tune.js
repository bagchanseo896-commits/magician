// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: fitting the webcam controls to the one playing.
//  - Calibration, when play begins with the webcam (and again with B): about six seconds, three short steps shown in
//    the middle of the screen. Sit still (where the head and the shoulders rest is learnt), swing the shoulders as in
//    walking (how far they swing sets how far a swing has to go to be a step), turn the head to one side and back
//    (how far it turns sets how far the view turns for it). While it runs, the view and the feet stay where they are.
//  - The tuning panel (T): live meters of what the camera sees and sliders for the main settings; what is set is kept
//    in this browser (localStorage) and used again next time.
//  - Every 10 s the console gets a line of how often the hands and the body were seen, steps and pinches, so feedback
//    on how it feels can be matched to numbers.
import { WALK, swingOf, armsOf } from './walk.js';
// (the arms' difference, as walking takes it: right against left, each against its own shoulder)
const armOf = (p) => { const a = armsOf(p); return a ? a.R - a.L : null; };
import { TUNING } from './steer.js';
import { PINCH, WHEEL } from './hands.js';
import { FLIP } from './pageflip.js';
import { TK } from './tk.js';
import { LEVITATE } from './levitate.js';
import { GROW } from './evolve.js';
import { NATURE } from './nature.js';
import { pinchOf } from './steer.js';

const KEY = 'magician.tune';
/** The settings the panel and the calibration change: [label, object, field, min, max, step]. */
export const KNOBS = [
  ['Arm swing needed for a step (big)', WALK, 'big', 0.15, 0.9, 0.01],
  ['Walking keeps on after the last swing (s)', WALK, 'hold', 0.3, 1.2, 0.05],
  ['Wheel: fastest turn (rad/s)', WHEEL, 'rate', 0.6, 5, 0.1],
  ['Wheel: angle for the fastest turn (rad)', WHEEL, 'range', 0.3, 1.5, 0.05],
  ['Wheel: still zone (rad)', WHEEL, 'dead', 0, 0.3, 0.01],
  ['Wheel: fine control (higher: slower for a little turn)', WHEEL, 'power', 1, 3, 0.1],
  ['Wheel direction (1: right fist down turns right)', WHEEL, 'sign', -1, 1, 2],
  ['Cleave: tier (0 as earned, 1-3 forced)', GROW, 'force', 0, 3, 1],
  ['Cleave: size (times its tier)', GROW, 'scale', 0.4, 1.5, 0.05],
  ['Float: lift (m for the whole picture raised)', LEVITATE, 'gain', 4, 20, 0.5],
  ['Float: highest (m)', LEVITATE, 'max', 1, 6, 0.1],
  ['Float/crouch: how squarely the palms face (1 straight)', LEVITATE, 'palm', 0.3, 0.9, 0.01],
  ['Float: hold before it takes (s)', LEVITATE, 'arm', 0.1, 0.8, 0.05],
  ['Page: how far dragged to turn (of a page)', FLIP, 'turn', 0.15, 0.7, 0.01],
  ['Water: index held on the pond to lift (s)', TK, 'hold', 0.1, 1, 0.05],
  ['Water: flick to throw (widths/s)', TK, 'flick', 1.4, 5, 0.1],
  ['Water: circles to whirl', TK, 'turns', 0.6, 3, 0.05],
  ['Water: palm down to give back (s)', TK, 'downHold', 0.2, 1.2, 0.05],
  ['Page: a page\'s width (of the picture)', FLIP, 'width', 0.15, 0.5, 0.01],
  ['Pinch closes below', PINCH, 'close', 0.15, 0.5, 0.01],
  ['Pinch opens above', PINCH, 'open', 0.3, 0.8, 0.01],
  ['Sprout: hold still under (m/s)', NATURE, 'stillBelow', 0.1, 1, 0.01],
];

/** What calibration sets from what it saw: the shoulders' largest swing from rest and the head's largest turn. */
export function fitted({ swingPeak, headPeak, armPeak = 0 }) {
  const out = {};
  if (armPeak > 0.1) out.big = Math.min(0.9, Math.max(0.35, armPeak * 0.5));
  if (swingPeak > 0.01) out.swing = Math.min(0.08, Math.max(0.012, swingPeak * 0.4));
  if (headPeak > 0.05) out.gain = Math.min(8, Math.max(2, 1.2 / Math.max(0.05, headPeak - TUNING.dead)));
  return out;
}

export function createTune({ hands, steer, shoulders, onDone = () => {} }) {
  // ---- kept settings ----
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(KNOBS.map(([, o, f]) => [f, o[f]])))); } catch { /* private mode */ } };
  try { const kept = JSON.parse(localStorage.getItem(KEY) ?? 'null'); if (kept) for (const [, o, f] of KNOBS) if (typeof kept[f] === 'number') o[f] = kept[f]; } catch { /* none */ }

  // ---- the panel ----
  const css = document.createElement('style');
  css.textContent = `#mg-tune { position: fixed; right: 1.6vw; top: 8vh; z-index: 8; width: 300px; padding: 14px 16px 10px; border-radius: 12px;
      background: rgba(10,12,24,0.82); border: 1px solid rgba(240,216,156,0.35); color: #f3e4c0; font: 12px/1.5 'Palatino Linotype', Georgia, serif; letter-spacing: 0.04em; }
    #mg-tune h3 { margin: 0 0 8px; font-weight: normal; letter-spacing: 0.4em; font-size: 13px; color: #f0d89c; }
    #mg-tune label { display: block; margin-top: 6px; } #mg-tune input { width: 100%; accent-color: #d9b56a; }
    #mg-tune .m { display: flex; align-items: center; gap: 6px; margin: 3px 0; } #mg-tune .m b { width: 92px; font-weight: normal; opacity: 0.8; }
    #mg-tune .m i { flex: 1; height: 6px; background: rgba(240,216,156,0.15); position: relative; border-radius: 3px; overflow: hidden; }
    #mg-tune .m i s { position: absolute; top: 0; bottom: 0; left: 50%; width: 2px; background: #f0d89c; }
    #mg-tune .m i u { position: absolute; top: 0; bottom: 0; width: 1px; background: rgba(255,120,90,0.9); }
    #mg-tune .row { display: flex; gap: 8px; margin-top: 10px; } #mg-tune button { flex: 1; background: none; color: #f0d89c; border: 1px solid rgba(240,216,156,0.5); border-radius: 6px; padding: 4px; font: inherit; cursor: pointer; }
    #mg-cal { position: fixed; left: 50%; top: 30%; transform: translateX(-50%); z-index: 7; text-align: center; color: #f3e4c0; font-family: 'Palatino Linotype', Georgia, serif; pointer-events: none; transition: opacity 0.5s ease; text-shadow: 0 2px 14px rgba(0,0,0,0.7); }
    #mg-cal .s { font-size: 13px; letter-spacing: 0.5em; color: #f0d89c; } #mg-cal .w { font-size: 34px; letter-spacing: 0.18em; margin: 8px 0 14px; text-transform: uppercase; }
    #mg-cal .bar { width: 260px; height: 1px; margin: 0 auto; background: rgba(240,216,156,0.2); } #mg-cal .bar i { display: block; height: 100%; background: #f0d89c; transform-origin: 0 50%; }`;
  document.head.appendChild(css);
  const panel = document.createElement('div'); panel.id = 'mg-tune'; panel.hidden = true;
  panel.innerHTML = `<h3>TUNING</h3>
    <div class="m"><b>Shoulders</b><i id="mg-sw"><s></s><u></u><u></u></i></div>
    <div class="m"><b>Arms</b><i id="mg-ar"><s></s><u></u><u></u></i></div>
    <div class="m"><b>Wheel (both fists)</b><i id="mg-pl"><s></s></i></div>
    <div class="m"><b>Head turn</b><i id="mg-hd"><s></s></i></div>
    <div class="m"><b>Pinch</b><i id="mg-pc"><s></s><u></u><u></u></i></div>
    <div class="m"><b>Seen</b><span id="mg-seen"></span></div>
    ${KNOBS.map(([l, o, f, a, b, s], i) => `<label>${l}: <span id="mg-v${i}">${o[f]}</span><input type="range" min="${a}" max="${b}" step="${s}" value="${o[f]}" data-i="${i}"></label>`).join('')}
    <div class="row"><button id="mg-cal-go">Calibrate (B)</button><button id="mg-reset">Defaults</button></div>`;
  document.body.appendChild(panel);
  const defaults = KNOBS.map(([, o, f]) => o[f]);
  const showValues = () => KNOBS.forEach(([, o, f], i) => { panel.querySelector(`#mg-v${i}`).textContent = (+o[f]).toFixed(3); panel.querySelector(`input[data-i="${i}"]`).value = o[f]; });
  panel.addEventListener('input', (e) => { const i = +e.target.dataset.i; const [, o, f] = KNOBS[i]; o[f] = +e.target.value; showValues(); save(); });
  panel.querySelector('#mg-reset').onclick = () => { KNOBS.forEach(([, o, f], i) => { o[f] = defaults[i]; }); try { localStorage.removeItem(KEY); } catch { /* none */ } showValues(); };
  panel.querySelector('#mg-cal-go').onclick = () => calibrate();
  showValues();
  const meter = (id, v, marks = []) => { const el = panel.querySelector(id); el.querySelector('s').style.left = `${50 + 50 * Math.max(-1, Math.min(1, v))}%`; el.querySelectorAll('u').forEach((u, k) => { u.style.left = `${50 + 50 * Math.max(-1, Math.min(1, marks[k] ?? 9))}%`; }); };

  // ---- calibration ----
  const cal = document.createElement('div'); cal.id = 'mg-cal'; cal.style.opacity = '0'; document.body.appendChild(cal);
  const ALL = [['Sit still', 1.8], ['Walk in place: swing your arms BIG, in turn', 3], ['Turn your head, and back', 2.2]];
  let STEPS = ALL;
  let c = null;
  function calibrate() { const use = TUNING.headOn ? ALL : ALL.slice(0, 2); STEPS = use.map(([w, len], i) => [`${i + 1} / ${use.length}`, w, len]); c = { i: 0, t: 0, swings: [], arms: [], yaws: [], swingRest: 0, armRest: 0, yawRest: 0, swingPeak: 0, armPeak: 0, headPeak: 0 }; steer.recalibrate?.(); cal.style.opacity = '1'; }

  // ---- stats ----
  let st = { t: 0, frames: 0, hand: 0, pose: 0, pinches: 0, was: false, steps0: shoulders?.steps ?? 0 };

  return {
    get calibrating() { return Boolean(c); },
    calibrate,
    toggle() { panel.hidden = !panel.hidden; },
    /** each frame: the meters, the calibration's steps, the console's numbers */
    update(dt) {
      const f = hands.frame ?? {}, pose = f.pose ?? null;
      const sw = pose ? swingOf(pose) : null, yaw = f.head?.yaw ?? null, pr = f.right?.pts ? pinchOf(f.right.pts) : null;
      if (!panel.hidden) {
        const base = shoulders?.base ?? 0, scale = 0.12;
        meter('#mg-sw', sw == null ? 0 : (sw - base) / scale, [WALK.swing / scale, -WALK.swing / scale]);
        const am = pose ? armOf(pose) : null;
        meter('#mg-ar', am == null ? 0 : (am - (shoulders?.armBase ?? 0)) / 1, [WALK.big / 1, -WALK.big / 1]);
        meter('#mg-pl', hands.palmOn ? (hands.palmLook / Math.max(dt, 1e-3)) / 3 : 0);
        meter('#mg-hd', yaw == null ? 0 : yaw / 0.4);
        meter('#mg-pc', pr == null ? 0 : (pr - 0.5) / 0.5, [(PINCH.close - 0.5) / 0.5, (PINCH.open - 0.5) / 0.5]);
        panel.querySelector('#mg-seen').textContent = `hands ${f.left ? 'L' : '-'}${f.right ? 'R' : '-'} · body ${pose ? 'yes' : 'no'} · steps ${shoulders?.steps ?? 0}`;
      }
      if (c) {
        c.t += dt; const [s, w, len] = STEPS[c.i];
        cal.innerHTML = `<div class="s">${s}</div><div class="w">${w}</div><div class="bar"><i style="transform:scaleX(${Math.min(1, c.t / len)})"></i></div>`;
        const am = pose ? armOf(pose) : null;
        if (c.i === 0) { if (sw != null) c.swings.push(sw); if (am != null) c.arms.push(am); if (yaw != null) c.yaws.push(yaw); }
        if (c.i === 1 && sw != null) c.swingPeak = Math.max(c.swingPeak, Math.abs(sw - c.swingRest));
        if (c.i === 1 && am != null) c.armPeak = Math.max(c.armPeak, Math.abs(am - c.armRest));
        if (c.i === 2 && yaw != null) c.headPeak = Math.max(c.headPeak, Math.abs(yaw - c.yawRest));
        if (c.t >= len) {
          if (c.i === 0) { const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0); c.swingRest = mean(c.swings); c.armRest = mean(c.arms); c.yawRest = mean(c.yaws); }
          c.i++; c.t = 0;
          if (c.i === STEPS.length) {
            const got = fitted(c);
            if (got.swing) WALK.swing = got.swing;
            if (got.gain) TUNING.gain = got.gain;
            if (got.big) WALK.big = got.big;
            console.info('[magician] calibrated:', JSON.stringify({ swingPeak: +c.swingPeak.toFixed(3), armPeak: +c.armPeak.toFixed(3), headPeak: +c.headPeak.toFixed(3), ...got }));
            save(); showValues(); c = null; cal.style.opacity = '0'; onDone();
          }
        }
      }
      st.t += dt; st.frames++; if (f.left || f.right) st.hand++; if (pose) st.pose++;
      const pinched = Boolean(hands.pinched); if (pinched && !st.was) st.pinches++; st.was = pinched;
      if (st.t >= 10) {
        const steps = (shoulders?.steps ?? 0) - st.steps0;
        console.info(`[magician] 10 s: hands seen ${Math.round((100 * st.hand) / st.frames)}% · body seen ${Math.round((100 * st.pose) / st.frames)}% · steps ${steps} · pinches ${st.pinches} · tracking ${window.__track ? `${(window.__track.ms).toFixed(0)} ms/picture` : 'main thread'}`);
        st = { t: 0, frames: 0, hand: 0, pose: 0, pinches: 0, was: pinched, steps0: shoulders?.steps ?? 0 };
      }
    },
  };
}

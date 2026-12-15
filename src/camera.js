// PROTOTYPE - NOT FOR PRODUCTION
// The webcam as a source of hands (hands.js): MediaPipe's hand landmarker, run in the browser on the GPU.
// Its files are not in this folder yet (they have to be downloaded, with the owner's yes):
//   public/mediapipe/vision_bundle.mjs and public/mediapipe/wasm/*   from the npm package @mediapipe/tasks-vision (Apache-2.0)
//   public/mediapipe/hand_landmarker.task                             Google's hand landmarker model (Apache-2.0)
// Opened with ?cam. The picture is mirrored, so the hand on the right of the view is the player's right hand.
import { createKeeper } from './keep.js';
import { createSides } from './sides.js';
import { handSmoother } from './filter.js';
import { shapeOf } from './hands.js';
import { createHandPoses } from './handpose.js';
import { headOfPose } from './walk.js';

/** The hand landmarker alone, no camera (?modelcheck uses it to see the files load). */
export async function loadMarker() {
  const base = new URL('mediapipe/', location.href).href;
  const vision = await import(/* @vite-ignore */ `${base}vision_bundle.mjs`);
  const files = await vision.FilesetResolver.forVisionTasks(`${base}wasm`);
  return vision.HandLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: `${base}hand_landmarker.task`, delegate: 'GPU' },
    runningMode: 'VIDEO', numHands: 2, minHandDetectionConfidence: 0.5, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5,
  });
}

/** The pose landmarker: the shoulders (walking, walk.js) and the head's turn (steer.js), one model for both. */
export async function loadPose() {
  const base = new URL('mediapipe/', location.href).href;
  const vision = await import(/* @vite-ignore */ `${base}vision_bundle.mjs`);
  const files = await vision.FilesetResolver.forVisionTasks(`${base}wasm`);
  return vision.PoseLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: `${base}pose_landmarker_lite.task`, delegate: 'GPU' }, runningMode: 'VIDEO', numPoses: 1 });
}

/** The face landmarker (no longer used for the head: the pose gives its turn; kept for ?face). */
export async function loadFace() {
  const base = new URL('mediapipe/', location.href).href;
  const vision = await import(/* @vite-ignore */ `${base}vision_bundle.mjs`);
  const files = await vision.FilesetResolver.forVisionTasks(`${base}wasm`);
  return vision.FaceLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: `${base}face_landmarker.task`, delegate: 'GPU' }, runningMode: 'VIDEO', numFaces: 1 });
}

/** MAGICIAN: the webcam, asked for again every 3 s while another app or tab holds it, with a note on the screen
 *  saying so (a busy camera otherwise fails without a word). Refused outright (no permission), it gives up. */
async function openCamera() {
  let note = null;
  for (let i = 0; ; i++) {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480, frameRate: { ideal: 60, min: 24 } }, audio: false }).catch(() => navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480, frameRate: 30 }, audio: false }));
      note?.remove(); return s;
    } catch (e) {
      if (e?.name === 'NotAllowedError' || e?.name === 'SecurityError') { note?.remove(); throw e; }
      if (!note) {
        note = document.createElement('div');
        note.style.cssText = 'position:fixed;left:50%;top:14vh;transform:translateX(-50%);z-index:20;padding:1.2vh 2.4vh;border-radius:1vh;background:rgba(10,12,24,0.85);border:1px solid rgba(240,216,156,0.45);color:#f3e4c0;font:1.7vh Palatino Linotype,Georgia,serif;letter-spacing:0.08em;text-align:center';
        document.body.appendChild(note);
      }
      note.innerHTML = 'The camera is in use by another app or tab.<br><span style="opacity:0.7">Close it, and this will start by itself.</span>';
      console.warn('[magician] camera busy (' + (e?.name ?? e) + '), trying again');
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
}

/** MAGICIAN: which hand is which: sides.js (the body's wrists first, then each hand kept from picture to picture,
 *  then the side of the body with MediaPipe's name as a weak vote). Here each hand found is made as the player sees it. */
// (?posesmall: the body from a quarter-size copy, as before: cheaper, worse for a player sat back)
const HSIZE = Number(new URLSearchParams(globalThis.location?.search ?? '').get('hsize')) || 0;
const POSE_SMALL = new URLSearchParams(globalThis.location?.search ?? '').has('posesmall');
export function seenOf(list, sides = []) {
  return list.map((pts, i) => {
    const m = pts.map(([x, y, z]) => ({ x: 1 - x, y, z: z ?? 0 }));
    return { shape: shapeOf(m), palm: { x: (m[0].x + m[9].x) / 2, y: (m[0].y + m[9].y) / 2 }, tip: { x: m[8].x, y: m[8].y }, pts: m, said: sides[i]?.[0] ?? '', sure: sides[i]?.[1] ?? 0 };
  });
}
export const SIDER = createSides();
/** The hands of one picture ({ left, right }): its hands (21 raw points each), MediaPipe's names, the body seen with them. */
export function handsOf(list, sides = [], pose = null, now = performance.now() / 1000) { return SIDER.step(seenOf(list, sides), pose, now); }
/** MAGICIAN: each hand's shape made sound, picture by picture (handpose.js): a wrong picture's points do not make the
 *  hand jump, and the shape read (fist, open, point) is the cleaned one. ?rawpose: as the tracking gives them. */
export const POSES = createHandPoses();
if (globalThis.window) window.__poses = POSES;   // (its counts, for the checks and the play log)
const RAWPOSE = new URLSearchParams(globalThis.location?.search ?? '').has('rawpose');
const ixOf = () => { const v = globalThis.window?.__camVideo; return v?.videoWidth && v.videoHeight ? v.videoWidth / v.videoHeight : 4 / 3; };
export const cleanHands = (hands, now) => (RAWPOSE ? hands : POSES.step(hands, now, ixOf()));

/** MAGICIAN: the hands as the game reads them each frame, smoothed and carried on between pictures (filter.js): the
 *  points from the picture taken at `stamp` (ms), read at `now` (ms). Each side keeps its own filter, started afresh
 *  when that hand comes back. The shape is the picture's own. */
const GAP = 150;
/** (the depth of each point, which the filter does not carry, from the picture's own: the palm's facing needs it) */
const withZ = (m, pts) => { for (let i = 0; i < m.length; i++) m[i].z = pts[i]?.z ?? 0; return m; };
/** (the hands between pictures, made for the checks too: tools/tk-smooth.mjs) */
export function smoothed() {
  const sm = { left: handSmoother(), right: handSmoother() }, had = { left: false, right: false }, kept = { left: null, right: null }, seenAt = { left: 0, right: 0 };
  return (raw, stamp, now) => {
    const out = { left: null, right: null };
    for (const k of ['left', 'right']) {
      const h = raw[k];
      // (a hand lost for a moment, as a quick hand blurred in the picture is: held where it was going, its shape
      //  kept, for up to GAP ms, so a fist, a pinch or a stroke is not dropped half way)
      if (!h?.pts && had[k] && kept[k] && now - seenAt[k] < GAP) { const m = sm[k].read(now / 1000); out[k] = { ...kept[k], palm: { x: (m[0].x + m[9].x) / 2, y: (m[0].y + m[9].y) / 2 }, tip: { x: m[8].x, y: m[8].y }, pts: withZ(m, kept[k].pts), held: true }; continue; }
      if (!h?.pts) { if (had[k]) sm[k].reset(); had[k] = false; kept[k] = null; out[k] = h ?? null; continue; }
      kept[k] = h; seenAt[k] = now;
      if (!had[k]) sm[k].reset();
      had[k] = true; sm[k].feed(h.pts, stamp / 1000);
      const m = withZ(sm[k].read(now / 1000), h.pts);
      out[k] = { ...h, palm: { x: (m[0].x + m[9].x) / 2, y: (m[0].y + m[9].y) / 2 }, tip: { x: m[8].x, y: m[8].y }, pts: m };
    }
    return out;
  };
}

/** MAGICIAN: the webcam with the tracking in a worker (public/mediapipe/track.worker.mjs). Each new picture of the
 *  camera goes to the worker when it is free; the game reads whatever came back last and never waits, so it draws at
 *  its own pace however slow the tracking is. Falls back to the main thread (webcamSourceMain) if the worker fails. */
export async function webcamSource() {
  if (new URLSearchParams(location.search).has('noworker') || typeof Worker === 'undefined' || typeof createImageBitmap === 'undefined') return webcamSourceMain();
  // (two workers, side by side: the hands, and the body (see track.worker.mjs))
  const make = (role) => { const u = new URL('mediapipe/track.worker.mjs', location.href); u.searchParams.set('role', role); const tq = new URLSearchParams(location.search).get('track'); if (tq) u.searchParams.set('track', tq); return new Worker(u.href, { type: 'module' }); };
  const ready = (w) => new Promise((ok) => {
    const t = setTimeout(() => ok(false), 60000);
    w.onmessage = (e) => { if (e.data.ready) { clearTimeout(t); ok(true); } else if (e.data.error) { console.warn('tracking worker:', e.data.error); clearTimeout(t); ok(false); } else if (e.data.warn) console.warn(e.data.warn); };
    w.onerror = (e) => { console.warn('tracking worker failed:', e.message); clearTimeout(t); ok(false); };
  });
  const handW = make('hand'), poseW = make('pose');
  const [hOk, pOk] = await Promise.all([ready(handW), ready(poseW)]);
  if (!hOk) { handW.terminate(); poseW.terminate(); return webcamSourceMain(); }
  if (!pOk) { console.warn('no pose landmarker: walking by the arms is off'); poseW.terminate(); }
  const video = document.createElement('video');
  video.playsInline = true; video.muted = true;
  video.srcObject = await openCamera();
  await video.play();
  window.__book?.showCamera(video); window.__camVideo = video;
  const track = window.__track = { mode: 'worker', results: 0, ms: 0, poses: 0, pose: pOk };
  let hands = { left: null, right: null }, pose = null, head = null, handBusy = false, poseBusy = !pOk, last = -1, stamp = 0, poseAt = -1e9;
  const smooth = smoothed(), raw = new URLSearchParams(location.search).has('rawhands');
  const keeper = createKeeper(), noKeep = new URLSearchParams(location.search).has('nokeep');
  const ease = (k, v, a = 0.1) => { track[k] = (track[k] ?? v) + (v - (track[k] ?? v)) * a; };
  handW.onmessage = (e) => {
    handBusy = false;
    const d = e.data; if (d.error) { console.warn('tracking:', d.error); return; }
    stamp = d.t ?? performance.now();
    // (MAGICIAN: a hand the picture missed (quick, blurred, a little out of it) kept through it: keep.js)
    { const h = handsOf(d.hands ?? [], d.sides ?? [], pose, stamp / 1000); hands = cleanHands(noKeep ? h : keeper.step(h, pose, stamp / 1000), stamp / 1000); }
    // (how old a picture's hands are when they come back: taken, sent, found)
    if (d.light != null) track.light = d.light; ease('late', performance.now() - stamp); ease('handMs', d.ms ?? 0); track.ms = track.handMs; track.results++;
  };
  if (pOk) poseW.onmessage = (e) => {
    poseBusy = false;
    const d = e.data; if (d.error) { console.warn('tracking:', d.error); return; }
    pose = d.pose ? d.pose.map(([x, y, z, v]) => ({ x: 1 - x, y, z, v })) : null; head = headOfPose(pose);
    ease('poseMs', d.ms ?? 0); ease('poseLate', performance.now() - (d.t ?? performance.now())); track.poses++;
  };
  // each new picture to whichever worker is free (a busy one skips it: nothing waits in a queue)
  const send = async () => {
    if ((!handBusy || (!poseBusy && !(window.__lowPower && performance.now() - poseAt < 80))) && video.readyState >= 2 && video.currentTime !== last) {
      last = video.currentTime;
      // (on low power the body is looked for at most 12 times a second: the walking needs no more, and the hands get the rest)
      const t = performance.now(), toHand = !handBusy, toPose = !poseBusy && !(window.__lowPower && t - poseAt < 80);
      if (toPose) poseAt = t;
      if (toHand) handBusy = true; if (toPose) poseBusy = true;
      try {
        // (MAGICIAN: a camera that gives more than asked (1280 x 720) is sent at 640 wide: the models look at less than that,
        //  and the copy of a big picture costs the page's own time)
        const big = video.videoWidth > 660, hw = HSIZE || (big ? 640 : 0);
        if (toHand) { const bmp = hw ? await createImageBitmap(video, { resizeWidth: hw, resizeHeight: Math.round(hw * video.videoHeight / Math.max(1, video.videoWidth)), resizeQuality: 'low' }) : await createImageBitmap(video); handW.postMessage({ bmp, t }, [bmp]); }
      } catch { handBusy = false; }
      try {
        if (toPose) { const pw = POSE_SMALL ? 320 : video.videoWidth > 660 ? 640 : 0; const bmp = pw ? await createImageBitmap(video, { resizeWidth: pw, resizeHeight: Math.round(pw * video.videoHeight / Math.max(1, video.videoWidth)), resizeQuality: 'low' }) : await createImageBitmap(video); poseW.postMessage({ bmp, t }, [bmp]); }
      } catch { poseBusy = false; }
    }
    if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(send); else setTimeout(send, 16);
  };
  send();
  return { name: 'mediapipe', read() { const f = raw ? { ...hands } : smooth(hands, stamp, performance.now()); f.head = head; f.pose = pose; return f; } };
}

/** The webcam with the tracking on the main thread, as it was (?noworker). */
export async function webcamSourceMain() {
  const marker = await loadMarker();
  const body = await loadPose().catch((e) => { console.warn('no pose landmarker:', e); return null; });
  let head = null, pose = null, odd = false;
  const video = document.createElement('video');
  video.playsInline = true; video.muted = true;
  video.srcObject = await openCamera();
  await video.play();
  window.__book?.showCamera(video); window.__camVideo = video;
  let last = -1, hands = { left: null, right: null };
  return {
    name: 'mediapipe',
    read() {
      if (video.readyState >= 2 && video.currentTime !== last) {
        last = video.currentTime;
        const now = performance.now(), res = marker.detectForVideo(video, now);
        // (the face every other picture: the head turns slowly next to the hands)
        odd = !odd;
        if (body && odd) { const pr = body.detectForVideo(video, now + 0.5); const b = pr.landmarks?.[0]; pose = b ? b.map((p) => ({ x: 1 - p.x, y: p.y, z: p.z, v: p.visibility ?? 1 })) : null; head = headOfPose(pose); }
        hands = cleanHands(handsOf((res.landmarks ?? []).map((pts) => pts.map((p) => [p.x, p.y, p.z ?? 0])), (res.handednesses ?? res.handedness ?? []).map((k) => [k?.[0]?.categoryName ?? '', k?.[0]?.score ?? 0]), pose, now / 1000), now / 1000);
      }
      hands.head = head; hands.pose = pose;
      return hands;
    },
  };
}

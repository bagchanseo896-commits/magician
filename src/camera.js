// PROTOTYPE - NOT FOR PRODUCTION
// The webcam as a source of hands (hands.js): MediaPipe's hand landmarker, run in the browser on the GPU.
// Its files are not in this folder yet (they have to be downloaded, with the owner's yes):
//   public/mediapipe/vision_bundle.mjs and public/mediapipe/wasm/*   from the npm package @mediapipe/tasks-vision (Apache-2.0)
//   public/mediapipe/hand_landmarker.task                             Google's hand landmarker model (Apache-2.0)
// Opened with ?cam. The picture is mirrored, so the hand on the right of the view is the player's right hand.
import { createKeeper } from './keep.js';
import { handSmoother } from './filter.js';
import { shapeOf } from './hands.js';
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

/** MAGICIAN: which hand is which. It was by place alone (the one further right is the right hand), so a left fist
 *  dragged over to the right became the right hand and took out the Cleave. Now MediaPipe's own guess is taken, as
 *  sure as it is; and whether its names are the player's or the other way round (they depend on the picture being
 *  mirrored or not) is learnt, from the frames where both hands are seen apart: there place is sure. `?swaphands`
 *  turns it round by hand. Pure but for that memory, which is kept here. */
// (?posesmall: the body from a quarter-size copy, as before: cheaper, worse for a player sat back)
const HSIZE = Number(new URLSearchParams(globalThis.location?.search ?? '').get('hsize')) || 0;
const POSE_SMALL = new URLSearchParams(globalThis.location?.search ?? '').has('posesmall');
export const SIDES = { votes: 0, swap: new URLSearchParams(globalThis.location?.search ?? '').has('swaphands') };
export function handsOf(list, sides = []) {
  const hands = { left: null, right: null };
  const seen = list.map((pts, i) => {
    const m = pts.map(([x, y, z]) => ({ x: 1 - x, y, z: z ?? 0 }));
    return { shape: shapeOf(m), palm: { x: (m[0].x + m[9].x) / 2, y: (m[0].y + m[9].y) / 2 }, tip: { x: m[8].x, y: m[8].y }, pts: m, said: sides[i]?.[0] ?? '', sure: sides[i]?.[1] ?? 0 };
  });
  seen.sort((a, b) => a.palm.x - b.palm.x);
  // MediaPipe names its hands as if the picture were a mirror; this picture is not, so its 'Left' is the player's right
  // (learnt as it goes, from both hands seen well apart)
  if (seen.length >= 2 && seen[0].said && seen[1].said && seen[0].said !== seen[1].said && seen[1].palm.x - seen[0].palm.x > 0.15) {
    SIDES.votes = Math.max(-30, Math.min(30, SIDES.votes + (seen[1].said === 'Left' ? 1 : -1)));
  }
  const leftIsRight = SIDES.votes >= 0;   // (MediaPipe's 'Left' is the player's right: so it is for a webcam not mirrored)
  const sideOf = (h) => { const r = (h.said === 'Left') === leftIsRight; return SIDES.swap ? !r : r; };
  if (seen.length === 1) {
    const h = seen[0];
    if (h.said && h.sure > 0.6) { if (sideOf(h)) hands.right = h; else hands.left = h; }
    else if (h.palm.x > 0.45) hands.right = h; else hands.left = h;
  } else if (seen.length >= 2) {
    const a = seen[0], b = seen[seen.length - 1];
    // two: by place, unless MediaPipe is sure both ways that they are crossed
    if (a.said && b.said && a.said !== b.said && a.sure > 0.85 && b.sure > 0.85 && sideOf(a) && !sideOf(b)) { hands.right = a; hands.left = b; }
    else { hands.left = a; hands.right = b; }
  }
  return hands;
}

/** MAGICIAN: the hands as the game reads them each frame, smoothed and carried on between pictures (filter.js): the
 *  points from the picture taken at `stamp` (ms), read at `now` (ms). Each side keeps its own filter, started afresh
 *  when that hand comes back. The shape is the picture's own. */
const GAP = 150;
/** (the depth of each point, which the filter does not carry, from the picture's own: the palm's facing needs it) */
const withZ = (m, pts) => { for (let i = 0; i < m.length; i++) m[i].z = pts[i]?.z ?? 0; return m; };
function smoothed() {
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
    hands = noKeep ? handsOf(d.hands ?? [], d.sides ?? []) : keeper.step(handsOf(d.hands ?? [], d.sides ?? []), pose, stamp / 1000);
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
        hands = handsOf((res.landmarks ?? []).map((pts) => pts.map((p) => [p.x, p.y, p.z ?? 0])), (res.handednesses ?? res.handedness ?? []).map((k) => [k?.[0]?.categoryName ?? '', k?.[0]?.score ?? 0]));
      }
      hands.head = head; hands.pose = pose;
      return hands;
    },
  };
}

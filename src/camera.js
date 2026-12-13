// PROTOTYPE - NOT FOR PRODUCTION
// The webcam as a source of hands (hands.js): MediaPipe's hand landmarker, run in the browser on the GPU.
// Its files are not in this folder yet (they have to be downloaded, with the owner's yes):
//   public/mediapipe/vision_bundle.mjs and public/mediapipe/wasm/*   from the npm package @mediapipe/tasks-vision (Apache-2.0)
//   public/mediapipe/hand_landmarker.task                             Google's hand landmarker model (Apache-2.0)
// Opened with ?cam. The picture is mirrored, so the hand on the right of the view is the player's right hand.
import { shapeOf } from './hands.js';
import { headOfPose } from './walk.js';

/** The hand landmarker alone, no camera (?modelcheck uses it to see the files load). */
export async function loadMarker() {
  const base = new URL('mediapipe/', location.href).href;
  const vision = await import(/* @vite-ignore */ `${base}vision_bundle.mjs`);
  const files = await vision.FilesetResolver.forVisionTasks(`${base}wasm`);
  return vision.HandLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: `${base}hand_landmarker.task`, delegate: 'GPU' },
    runningMode: 'VIDEO', numHands: 2, minHandDetectionConfidence: 0.6, minTrackingConfidence: 0.5,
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

/** The hands and the body from the camera's numbers (mirrored, as seen), as the rest of the game takes them. */
function handsOf(list) {
  const hands = { left: null, right: null };
  const seen = list.map((pts) => {
    const m = pts.map(([x, y]) => ({ x: 1 - x, y }));
    return { shape: shapeOf(m), palm: { x: (m[0].x + m[9].x) / 2, y: (m[0].y + m[9].y) / 2 }, tip: { x: m[8].x, y: m[8].y }, pts: m };
  });
  // the one further right is the right hand (by place, not by MediaPipe's guess)
  seen.sort((a, b) => a.palm.x - b.palm.x);
  if (seen.length === 1) { if (seen[0].palm.x > 0.45) hands.right = seen[0]; else hands.left = seen[0]; }
  else if (seen.length >= 2) { hands.left = seen[0]; hands.right = seen[seen.length - 1]; }
  return hands;
}

/** MAGICIAN: the webcam with the tracking in a worker (public/mediapipe/track.worker.mjs). Each new picture of the
 *  camera goes to the worker when it is free; the game reads whatever came back last and never waits, so it draws at
 *  its own pace however slow the tracking is. Falls back to the main thread (webcamSourceMain) if the worker fails. */
export async function webcamSource() {
  if (new URLSearchParams(location.search).has('noworker') || typeof Worker === 'undefined' || typeof createImageBitmap === 'undefined') return webcamSourceMain();
  const worker = new Worker(new URL('mediapipe/track.worker.mjs', location.href).href, { type: 'module' });
  const started = await new Promise((ok) => {
    const t = setTimeout(() => ok(false), 60000);
    worker.onmessage = (e) => { if (e.data.ready) { clearTimeout(t); ok(true); } else if (e.data.error) { console.warn('tracking worker:', e.data.error); clearTimeout(t); ok(false); } else if (e.data.warn) console.warn(e.data.warn); };
    worker.onerror = (e) => { console.warn('tracking worker failed:', e.message); clearTimeout(t); ok(false); };
  });
  if (!started) { worker.terminate(); return webcamSourceMain(); }
  const video = document.createElement('video');
  video.playsInline = true; video.muted = true;
  video.srcObject = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480, frameRate: 30 }, audio: false });
  await video.play();
  window.__book?.showCamera(video);
  const track = window.__track = { mode: 'worker', results: 0, ms: 0 };
  let hands = { left: null, right: null }, pose = null, head = null, busy = false, last = -1, odd = false;
  worker.onmessage = (e) => {
    busy = false;
    const d = e.data; if (d.error) { console.warn('tracking:', d.error); return; }
    hands = handsOf(d.hands ?? []);
    if (d.pose !== undefined) { pose = d.pose ? d.pose.map(([x, y, z, v]) => ({ x: 1 - x, y, z, v })) : null; head = headOfPose(pose); }
    track.results++; track.ms += ((d.ms ?? 0) - track.ms) * 0.1;
  };
  const send = async () => {
    if (!busy && video.readyState >= 2 && video.currentTime !== last) {
      last = video.currentTime; busy = true;
      try {
        // (the hands from the picture as it is; the body, every other picture, from a quarter-size copy: enough for shoulders and head)
        odd = !odd;
        const bmp = await createImageBitmap(video);
        const small = odd ? await createImageBitmap(video, { resizeWidth: 320, resizeHeight: 240, resizeQuality: 'low' }) : null;
        worker.postMessage({ bmp, small, t: performance.now() }, small ? [bmp, small] : [bmp]);
      } catch { busy = false; }
    }
    if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(send); else setTimeout(send, 16);
  };
  send();
  return { name: 'mediapipe', read() { hands.head = head; hands.pose = pose; return hands; } };
}

/** The webcam with the tracking on the main thread, as it was (?noworker). */
export async function webcamSourceMain() {
  const marker = await loadMarker();
  const body = await loadPose().catch((e) => { console.warn('no pose landmarker:', e); return null; });
  let head = null, pose = null, odd = false;
  const video = document.createElement('video');
  video.playsInline = true; video.muted = true;
  video.srcObject = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480, frameRate: 30 }, audio: false });
  await video.play();
  window.__book?.showCamera(video);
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
        hands = { left: null, right: null };
        const seen = (res.landmarks ?? []).map((pts) => {
          const m = pts.map((p) => ({ x: 1 - p.x, y: p.y }));   // mirrored, as seen
          return { shape: shapeOf(m), palm: { x: (m[0].x + m[9].x) / 2, y: (m[0].y + m[9].y) / 2 }, tip: { x: m[8].x, y: m[8].y }, pts: m };
        });
        // the one further right is the right hand (as in the Godot prototype: by place, not by MediaPipe's guess)
        seen.sort((a, b) => a.palm.x - b.palm.x);
        if (seen.length === 1) { if (seen[0].palm.x > 0.45) hands.right = seen[0]; else hands.left = seen[0]; }
        else if (seen.length >= 2) { hands.left = seen[0]; hands.right = seen[seen.length - 1]; }
      }
      hands.head = head; hands.pose = pose;
      return hands;
    },
  };
}

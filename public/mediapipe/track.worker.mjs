// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: hand and body tracking off the main thread. The page sends a picture of the webcam (an ImageBitmap) and
// gets back the hands' 21 points and the body's 33; the page never waits for it, so the game draws at its own pace.
// MediaPipe Tasks Vision (Google, Apache-2.0; see LICENSE and NOTICE here), the module build of its wasm.
let hand = null, body = null, odd = false;
const base = new URL('./', import.meta.url).href;
async function init() {
  const vision = await import(`${base}vision_bundle.mjs`);
  const files = await vision.FilesetResolver.forVisionTasks(`${base}wasm`, true);
  hand = await vision.HandLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: `${base}hand_landmarker.task`, delegate: 'GPU' },
    runningMode: 'VIDEO', numHands: 2, minHandDetectionConfidence: 0.6, minTrackingConfidence: 0.5,
  });
  body = await vision.PoseLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: `${base}pose_landmarker_lite.task`, delegate: 'GPU' }, runningMode: 'VIDEO', numPoses: 1 })
    .catch((e) => { postMessage({ warn: `no pose landmarker: ${e?.message ?? e}` }); return null; });
  postMessage({ ready: true, pose: Boolean(body) });
}
onmessage = (e) => {
  const { bmp, small, t } = e.data;
  if (!hand) { bmp?.close(); small?.close(); return; }
  const t0 = performance.now();
  try {
    const res = hand.detectForVideo(bmp, t);
    const hands = (res.landmarks ?? []).map((pts) => pts.map((p) => [p.x, p.y]));
    // (the body every other picture, from a small copy: the shoulders and the head turn slowly next to the hands)
    let pose;
    if (body && small) { const pr = body.detectForVideo(small, t + 0.5); const b = pr.landmarks?.[0]; pose = b ? b.map((p) => [p.x, p.y, p.z, p.visibility ?? 1]) : null; }
    postMessage({ hands, pose, ms: performance.now() - t0 });
  } catch (err) { postMessage({ error: String(err?.message ?? err) }); }
  finally { bmp.close(); small?.close(); }
};
init().catch((e) => postMessage({ error: `init: ${e?.message ?? e}` }));

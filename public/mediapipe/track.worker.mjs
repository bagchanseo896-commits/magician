// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: hand and body tracking off the main thread. The page sends a picture of the webcam (an ImageBitmap) and
// gets back the hands' 21 points and the body's 33; the page never waits for it, so the game draws at its own pace.
// MediaPipe Tasks Vision (Google, Apache-2.0; see LICENSE and NOTICE here), the module build of its wasm.
let hand = null, body = null, odd = false;
const base = new URL('./', import.meta.url).href;
// (MAGICIAN: where the models run: the GPU (shared with the game's drawing) or the CPU (?track=cpu on the page))
const DELEGATE = new URL(import.meta.url).searchParams.get('track') === 'cpu' ? 'CPU' : 'GPU';
async function init() {
  const vision = await import(`${base}vision_bundle.mjs`);
  const files = await vision.FilesetResolver.forVisionTasks(`${base}wasm`, true);
  hand = await vision.HandLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: `${base}hand_landmarker.task`, delegate: DELEGATE },
    runningMode: 'VIDEO', numHands: 2, minHandDetectionConfidence: 0.5, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5,
  });
  // (MediaPipe clears self.ModuleFactory once a task is made, and a module that is imported again is not run again, so
  //  the second task would find none: it is put back from the module's own export first)
  try { const m = await import(`${base}wasm/vision_wasm_module_internal.js`); self.ModuleFactory = m.default ?? self.ModuleFactory; } catch (e) { postMessage({ warn: `wasm module: ${e?.message ?? e}` }); }
  body = await vision.PoseLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: `${base}pose_landmarker_lite.task`, delegate: DELEGATE }, runningMode: 'VIDEO', numPoses: 1 })
    .catch((e) => { postMessage({ warn: `no pose landmarker: ${e?.message ?? e}` }); return null; });
  // (each model run once or twice on blank pictures of the sizes it will get, so its first real run, which is slow while
  //  the GPU makes what it needs, happens while the game is loading and not in the first seconds of play)
  try {
    for (const [w, h] of [[640, 480], [640, 480]]) { const c = new OffscreenCanvas(w, h); c.getContext('2d').fillRect(0, 0, w, h); const b = c.transferToImageBitmap(); hand.detectForVideo(b, performance.now()); b.close(); }
    if (body) for (let i = 0; i < 2; i++) { const c = new OffscreenCanvas(640, 480); c.getContext('2d').fillRect(0, 0, 640, 480); const b = c.transferToImageBitmap(); body.detectForVideo(b, performance.now() + i); b.close(); }
  } catch (e) { postMessage({ warn: `warm-up: ${e?.message ?? e}` }); }
  postMessage({ ready: true, pose: Boolean(body) });
}
onmessage = (e) => {
  const { bmp, small, t } = e.data;
  if (!hand) { bmp?.close(); if (small instanceof ImageBitmap) small.close(); return; }
  const t0 = performance.now();
  try {
    const res = hand.detectForVideo(bmp, t);
    const hands = (res.landmarks ?? []).map((pts) => pts.map((p) => [p.x, p.y]));
    // (MediaPipe's guess at which hand each is, and how sure: 'Left' or 'Right' as it names them)
    const sides = (res.handednesses ?? res.handedness ?? []).map((c) => [c?.[0]?.categoryName ?? '', c?.[0]?.score ?? 0]);
    // (the body every other picture, from the full picture (a small copy lost the shoulders of a player sat back))
    let pose;
    if (body && small) { const pr = body.detectForVideo(small instanceof ImageBitmap ? small : bmp, t + 0.5); const b = pr.landmarks?.[0]; pose = b ? b.map((p) => [p.x, p.y, p.z, p.visibility ?? 1]) : null; }
    postMessage({ hands, sides, pose, ms: performance.now() - t0 });
  } catch (err) { postMessage({ error: String(err?.message ?? err) }); }
  finally { bmp.close(); if (small instanceof ImageBitmap) small.close(); }
};
init().catch((e) => postMessage({ error: `init: ${e?.message ?? e}` }));

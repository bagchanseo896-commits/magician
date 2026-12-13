// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: hand and body tracking off the main thread. The page sends a picture of the webcam (an ImageBitmap) and
// gets back the hands' 21 points or the body's 33; the page never waits for it, so the game draws at its own pace.
// Two of these run side by side (?role=hand and ?role=pose), each with its own model, so the body never holds up the
// hands: one worker doing both took the body's time on every other picture, and the hands came half as often.
// Where each runs (?track=): by default the hands on the CPU and the body on the GPU, which the game is drawing on
// (measured on the owner's laptop: hands 27 ms on the CPU against 43-49 ms on the busy GPU); 'gpu' both there; 'cpu'
// both on the CPU.
// MediaPipe Tasks Vision (Google, Apache-2.0; see LICENSE and NOTICE here), the module build of its wasm.
const here = new URL(import.meta.url), base = new URL('./', import.meta.url).href;
const ROLE = here.searchParams.get('role') ?? 'hand', TRACK = here.searchParams.get('track') ?? 'handcpu';
const DELEGATE = ROLE === 'hand' ? (TRACK === 'gpu' ? 'GPU' : 'CPU') : TRACK === 'cpu' ? 'CPU' : 'GPU';
let task = null;
async function init() {
  const vision = await import(`${base}vision_bundle.mjs`);
  const files = await vision.FilesetResolver.forVisionTasks(`${base}wasm`, true);
  task = ROLE === 'hand'
    ? await vision.HandLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: `${base}hand_landmarker.task`, delegate: DELEGATE },
      runningMode: 'VIDEO', numHands: 2, minHandDetectionConfidence: 0.5, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5,
    })
    : await vision.PoseLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: `${base}pose_landmarker_lite.task`, delegate: DELEGATE }, runningMode: 'VIDEO', numPoses: 1 });
  // (run twice on blank pictures, so its first real run, which is slow while it makes what it needs, happens while the
  //  game is loading and not in the first seconds of play)
  try { for (let i = 0; i < 2; i++) { const c = new OffscreenCanvas(640, 480); c.getContext('2d').fillRect(0, 0, 640, 480); const b = c.transferToImageBitmap(); task.detectForVideo(b, performance.now() + i); b.close(); } } catch (e) { postMessage({ warn: `warm-up: ${e?.message ?? e}` }); }
  postMessage({ ready: true, role: ROLE, delegate: DELEGATE });
}
onmessage = (e) => {
  const { bmp, t } = e.data;
  if (!task) { bmp?.close(); return; }
  const t0 = performance.now();
  try {
    const res = task.detectForVideo(bmp, t);
    if (ROLE === 'hand') {
      const hands = (res.landmarks ?? []).map((pts) => pts.map((p) => [p.x, p.y]));
      // (MediaPipe's guess at which hand each is, and how sure: 'Left' or 'Right' as it names them)
      const sides = (res.handednesses ?? res.handedness ?? []).map((c) => [c?.[0]?.categoryName ?? '', c?.[0]?.score ?? 0]);
      postMessage({ hands, sides, t, ms: performance.now() - t0 });
    } else {
      const b = res.landmarks?.[0];
      postMessage({ pose: b ? b.map((p) => [p.x, p.y, p.z, p.visibility ?? 1]) : null, t, ms: performance.now() - t0 });
    }
  } catch (err) { postMessage({ error: String(err?.message ?? err) }); }
  finally { bmp.close(); }
};
init().catch((e) => postMessage({ error: `init: ${e?.message ?? e}` }));

# Small Magic: licence notes

Code MIT (`LICENSE`). The world is drawn by code in `src/`: there are no models, textures or fonts in the repo
(text uses the fonts already on the player's PC).

| What | Where | Source and licence |
| --- | --- | --- |
| Place sounds made in code: wind, grass, leaves, water, birds | src/ambience.js | Written for MAGICIAN, MIT; no recordings |
| The game | `src/`, `index.html`, `tools/` | Patch, MIT |
| three.js 0.186.1 | npm | MIT; its notice is written into each build as `THIRD-PARTY-NOTICES.md` |
| three-avbd | `vendor/three-avbd` | Steven Bobyn, MIT, at the commit named in its `VENDOR.md`, one kernel changed; third parties in its `THIRD_PARTY_NOTICES.md` |
| How things are built to break | `src/physics/` | Patch's destruction block, MIT |
| Five footsteps on grass | `public/sfx/step1.ogg` to `step5.ogg` | Kenney's Impact Sounds, CC0 1.0 (`public/LICENSES/CC0-1.0.txt`) |
| Eight spell medallions | `public/ui/1.webp` to `8.webp` | Made for this game with an image model (Nano Banana 2.1), from Patch's direction and the game's cover; no other source |
| Sound made in code | `src/sound.js` | Patch, MIT |
| Recordings laid over it in the published game | not in the repo | Sonniss GDC Game Audio Bundles, their own licence; see `MISSING_ASSETS.md` |

Nothing here has no stated source.

## MAGICIAN additions

| What | Where | Source and licence |
| --- | --- | --- |
| Hand, body and head play, nature discoveries, Water | `src/hands.js`, `camera.js`, `steer.js`, `walk.js`, `play.js`, `nature.js`, `book.js`, `light.js`, `handdraw.js`, `trials.js`, `discover.js` | made for MAGICIAN, MIT as above |
| MediaPipe Tasks Vision 0.10 bundle, wasm, hand and pose models | `public/mediapipe/` | Google, Apache-2.0 (`public/mediapipe/LICENSE`, `NOTICE`) |

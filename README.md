# MAGICIAN

![MAGICIAN](art/key-art.jpg)

A first-person game of finding magic in a meadow, played with your hands and body in front of a webcam.
You start knowing one spell, Cleave. The others are not found on pages: you come to them by playing with the world.
Stir the pond until the water answers, fan a campfire's embers, sweep through dandelions, or hold a hand still over a
wilted sprout.

Built on **Small Magic v2.2.1 by Patch (MIT)**: its meadow, effects and destruction are used as they were released
under MIT, with credit (see `LICENSE` and `LICENCE-NOTES.md`). Hand, body and head tracking come from Google's
**MediaPipe** (Apache-2.0, `public/mediapipe/LICENSE` and `NOTICE`).

## Run

```
npm install
node build.mjs
node tools/serve.mjs dist 5561
```

Open `http://127.0.0.1:5561/?sandbox&cam` in Edge or Chrome, allow the camera, and click once to begin.
Without `cam` it plays with the keyboard and mouse.

## Controls (webcam)

| Do | What happens |
| --- | --- |
| Turn your head | The view turns with it and stays when you look back (a ratchet). Past about 25 degrees it keeps turning. K resets where your head rests. |
| Move your shoulders in turn, as when walking | Walk forward, a step for each swing. |
| Right index up, then pinch thumb and index and draw, then let go | Cleave along the line drawn. A fist before the pinch puts it away. |
| Right index pointing (other spells) | Cast or pour the selected spell; open the hand to throw. |
| Left palm swept sideways | Turn the spellbook's page. |
| A hand on the pond, a campfire, dandelions or a sprout | Play with it, until you realise its magic. |
| L / C | Show or hide the drawn hands / the webcam picture. |

Keyboard and mouse still work: WASD, mouse to look, click to cast.

## Tests

```
node --test tests/unit
```

## Credits

- Small Magic v2.2.1, Patch, MIT: the base game (meadow, effects, physics, sound).
- three.js, MIT. three-avbd, Steven Bobyn, MIT (`vendor/`).
- MediaPipe Tasks Vision and its hand and pose models, Google, Apache-2.0 (`public/mediapipe/`).
- Footsteps: Kenney's Impact Sounds, CC0 1.0.

## Art

All images are rendered by the game itself (`tools/key-art.mjs`, `tools/title-look.mjs`): `art/key-art.jpg`
(1920x1080), `art/og.jpg` (1200x630, also `public/og.jpg`), `public/icon-512.png`, `public/favicon-64.png` and
`favicon-32.png`, `public/ui/art.jpg` (behind the title), `art/title.png`, `art/play.png`, `art/calibrate.png` and `art/tune.png` (screenshots, with the browser's fake camera).

## Fitting it to you (webcam)

When play begins with the webcam, a short calibration runs (about six seconds): sit still, swing your shoulders as in
walking, then turn your head and back. It sets how far a swing must go to be a step and how far the view turns for
your head. B runs it again. T opens the tuning panel: live meters of what the camera sees, and sliders for the
shoulder step, head turn, still zone, pinch and the sprout's "hold still"; they are kept in this browser. Every 10 s
the console (F12) logs how often your hands and body were seen, steps and pinches.

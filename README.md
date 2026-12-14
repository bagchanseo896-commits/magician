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
| Raise both fists and turn them like a steering wheel | The view turns: a little turn turns it slowly, more turns it faster. Open either hand to let go; it stops at once. A faint wheel shows while held. |
| Both hands open, palms up to the sky, at one height, held a moment; then raised or lowered | Levitate: you rise as far as the hands are raised (up to 3.5 m) and come down as they are lowered; turn the palms over or put the hands down and you sink softly to the ground. Motes and wind under you, a hum. (Space held on the keyboard; a tap still jumps.) |
| At the pond: an open hand slapped down on the water, moved along it, lifted (to take water up), then turned, closed or thrown | Waves spread from the hand and meet; a slap splashes, a hand moved leaves a wake, a hand lifted holds water that drips, turned it pours, closed it squirts, thrown it flies. All of it counts toward learning Water. |
| Both palms down to the ground, pressed down low (below the chest) and held; raised again | Crouch: the eye comes down and you go at half the pace; sitting up stands. (X on the keyboard.) |
| Swing both arms big and in turn, as in a march | Walk forward, a step for each swing; a quicker rhythm is brisker, then a run. Small movements, one arm, both arms together or a hand busy with a gesture never walk. Stop swinging and you stand about half a second later. |
| Right index up, then pinch thumb and index and draw, then let go | Cleave along the line drawn. A fist before the pinch puts it away. |
| Right index pointing (other spells) | Cast or pour the selected spell; open the hand to throw. |
| Left thumb and index pinched, flicked sideways | Turn the spellbook's page. |
| Head turn (off by default; T panel or `?head`) | The view turns with the head as a ratchet. K resets where your head rests. |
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
`favicon-32.png`, `public/ui/art.jpg` (behind the title), `art/title.png`, `art/play.png`, `art/calibrate.png`, `art/tune.png` and `art/intro-1.png` to `intro-3.png` (screenshots, with the browser's fake camera).

## Fitting it to you (webcam)

When play begins with the webcam, a short calibration runs (about six seconds): sit still, swing your arms big and in turn as in
walking (and turn your head, if it is turned on). It sets how big an arm swing must be to be a step (and, with the head
turned on, how far the view turns for it). B runs it again. T opens the tuning panel: live meters of what the camera sees, and sliders for the
big arm swing and how long walking keeps on, the wheel's fastest turn, its angle, still zone, fine control and direction, page sweep, head turn (on/off, gain, still zone), pinch and the sprout's
"hold still"; they are kept in this browser. Every 10 s
the console (F12) logs how often your hands and body were seen, steps and pinches.

The first time calibration ends, four wordless cards show the controls with drawn hands (palm turn, arm and
shoulder walking, the pinch Cleave, the pinch-flick page). A click or key skips them; I shows them again.

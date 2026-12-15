# MAGICIAN

![MAGICIAN](art/key-art.jpg)

A first-person game of finding magic in a meadow, played with your hands and body in front of a webcam.
You start knowing one spell, Cleave. The others are not found on pages: you come to them by playing with the world.
Stir the pond until the water answers, strike the flint by a cold campfire and fan its embers, step off the ledge on the hill's west side and let the wind catch you, or, by the stream, pick a fruit, squeeze out
its seed, plant it and water it (with the keyboard: hold a hand still over a wilted sprout).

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

| Do (one gesture for each thing) | What happens | Not to be taken for |
| --- | --- | --- |
| Both fists before you (any height but resting in your lap), turned like a steering wheel | The view turns the way the wheel is turned (left fist down and right up: left): a little turn slowly, more faster. Open either hand: it stops at once. A faint wheel shows while held. | Squeezing held water (a fist while a hand holds water takes no wheel); fists resting low |
| Hands open, swing both arms big and in turn, as in a march | Walk forward, a step (0.7 m) for each swing; brisker, then a run. One arm seen well and the other half seen is enough. | Fists (they are the wheel: never a step), one arm raised, both arms raised together (floating), small movements; nothing walks while floating or pressing a crouch down |
| Both hands open, palms up to the sky, at one height, held a moment; then raised or lowered | Levitate: up as far as the hands are raised (up to 3.5 m), down as they are lowered; palms turned or hands down: you sink softly and land. (Space held.) | Open hands to the camera; a hand on the water (it does not take then); walking |
| (Wind's page open) the same, palms up and raised | Levitate up to 12 m; palms turned or hands down up there, glide down and forward. | |
| Both palms down to the ground, pressed down low (below the chest), held | Crouch: the eye comes down, half pace. It stays crouched, the hands free (to walk, touch, take a page), until both palms are turned up and raised above the chest: that stands you up; held up longer, you float. (X.) | Hands resting low but not turned down |
| Left thumb and index pinched, dragged sideways, let go | The spellbook's page curls after the hand; let go past 30% of the way (or 15%, flicked) and it turns, short of that it falls back. ([ and ].) | An open palm swept across (never turns a page); floating or crouching (no page is taken then); a fist |
| Your hands are in the world, at arm's length, where the camera sees them; reached out, further. A hand touches only what it is in: a trunk or leaves an arm away, the grass, the water. At the water's edge (or a place to play with), lower an open hand: you kneel and lean over, and the hand goes in | Leaves shake, grass parts, the water rings round every finger in it. (`?nohands3d`: the old way, a fingertip pointed far off.) | A right index pointing (a spell's start: it touches nothing); walking, floating, the wheel, a page |
| A hand in the pond: slapped down, moved along, lifted quickly, then turned, closed or thrown | Waves from each fingertip (rings where it stands, a wake behind it); a finger dipped in splashes and bubbles by how fast; the hand under the water looks bluer, light wavering on it; taken out, drops fall from the fingertips for a few seconds and the skin stays wet a while. Waves; a slap splashes, a hand moved leaves a wake, a hand lifted holds water that drips; turned it pours, closed it squirts, thrown it flies. Counts toward learning Water. | Floating (hands are not in the water then); turning a page with the left hand |
| Right index pointing, the spell's page open | Cast the spell on the open page (only that one); open the hand to throw. | |
| Water's page open: the right index pointed, held a moment (anywhere) | Water gathers on the right palm: near the pond (within 6 m) a stream rises from it and there is more of it and it hits harder; anywhere else a little, drawn out of the air. | A passing point |
| (water held) the right hand open, moved | The water sits in the hand, on it in the same frame: it bulges between the fingers, leaks between them when they spread, sags and spills when the palm turns down, sloshes when the hand jerks. | |
| (water held) the right hand closed | It squirts out between the fingers and is pressed into a glassy ball. Opened again, loose water. | |
| (water held) the right hand pushed out quickly, or thrown across | Thrown: it flies and splashes where it lands (a ball hits harder; loose water sprays). | Moving the hand at an ordinary pace (it follows) |
| (water held) the index pointed again, held | Let go: it falls and splashes, or pours onto a seed planted below. Also when the page shuts or the hand is lost. | Lost for a moment (kept) |
| A hand on a campfire, dandelions or a sprout | Play with it, until you realise its magic. | |
| A hand brought down onto the flint by the cold campfire, lifted, again | A strike: sparks into the tinder; the third catches. Then fanned, the fire wakes. | A hand resting on the flint (strikes once) |
| A hand closed on a fruit of the bush by the stream | Picked; held closed, squeezed until only its seed is left. | Opened before (dropped) |
| The hand with the seed opened over the bare earth in the stones | Planted. Then water brought (Water's page) and given back or thrown on it: it grows and flowers. | Opened elsewhere (the seed falls there) |
| Growth's page open: right index pointed, then the palm turned up | Aimed where the finger points; growth poured there. | |
| (Growth aimed or pouring) a fist | Vines burst up there and bind it. | |
| (Growth pouring or vines) the hand opened, facing the camera | Let go: the pour stops, the vines wither. | |
| (put away for now: `?slash`) Right index up, pinch, draw, let go | The Cleave along the line drawn, growing with use. | |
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

### How it runs (webcam)

- **F** shows the numbers: frames a second, the slowest frame, how busy the page is, how often the hands and the body are read, the battery.
- **Shift+F** saves the last 30 seconds of those numbers (no pictures) as `magician-play-log.json` in Downloads.
- With the webcam there is no staff: only the hands are seen, and spells leave the right index.

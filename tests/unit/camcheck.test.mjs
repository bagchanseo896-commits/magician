// MAGICIAN: what the camera panel tells the player (camcheck.js advise()).
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { advise } = await import('../../src/camcheck.js');
const body = (lx, rx, y = 0.75) => { const p = []; p[11] = { x: lx, y, v: 0.9 }; p[12] = { x: rx, y, v: 0.9 }; return p; };
test('dark, then framing, then hands', () => {
  assert.match(advise({ handsSeen: 1, light: 0.1, pose: body(0.35, 0.65) }), /DARK/);
  assert.match(advise({ handsSeen: 1, light: 0.5, pose: null }), /SHOULDERS/);
  assert.match(advise({ handsSeen: 1, light: 0.5, pose: body(0.35, 0.65, 0.99) }), /SHOULDERS/);
  assert.match(advise({ handsSeen: 1, light: 0.5, pose: body(0.1, 0.9) }), /BACK A LITTLE/);
  assert.match(advise({ handsSeen: 1, light: 0.5, pose: body(0.65, 0.95) }), /MIDDLE/);
  assert.match(advise({ handsSeen: 0, light: 0.5, pose: body(0.35, 0.65) }), /HANDS/);
  assert.match(advise({ handsSeen: 0.8, light: 0.5, pose: body(0.35, 0.65), battery: true }), /BATTERY/);
  assert.equal(advise({ handsSeen: 0.8, light: 0.5, pose: body(0.35, 0.65) }), '');
});

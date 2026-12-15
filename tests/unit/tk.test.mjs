// MAGICIAN: Water's gestures (tk.js), made up as the camera gives them (10 pictures a second, eased between, a little
// noise): gathered anywhere, a fist a ball, a push throws, a slow move does not, pointed again it falls.
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { createTK, TK } = await import('../../src/tk.js');
const { strengthAt, radiusOf, TKW } = await import('../../src/tkwater.js');
const DT = 1 / 60;
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - 0.5; };
// a right hand: shape, palm at (x, y), its size in the picture
function hand(shape, x, y, size = 0.1) {
  const pts = Array.from({ length: 21 }, () => ({ x, y, z: 0 }));
  pts[0] = { x, y: y + size / 2, z: 0 }; pts[9] = { x, y: y - size / 2, z: 0 };
  return { shape, palm: { x, y }, pts };
}
// a hand's path as the game sees it: tracked 10 times a second (with noise), eased between to 60 frames a second
function seen(path, secs, shape = () => 'open') {
  const out = []; let a = null, b = null, tb = -1;
  for (let i = 0; i * DT < secs; i++) {
    const t = i * DT, k = Math.floor(t * 10);
    if (k !== tb) { tb = k; a = b ?? path(k / 10); const p = path(k / 10); b = { x: p.x + rnd() * 0.006, y: p.y + rnd() * 0.006, s: (p.s ?? 0.1) * (1 + rnd() * 0.02) }; }
    const u = Math.min(1, (t - tb / 10) * 10 * 1.5);   // (eased: there a little after the picture)
    out.push({ right: hand(shape(t), a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u, a.s + (b.s - a.s) * u) });
  }
  return out;
}
const play = (tk, frames, o = {}) => { const ev = []; for (const f of frames) ev.push(...tk.step(DT, f, { open: true, ...o })); return ev; };
const still = (x = 0.6, y = 0.5) => () => ({ x, y });
const held = () => { const tk = createTK(); play(tk, seen(still(), 0.5, () => 'point')); assert.equal(tk.state, 'held'); play(tk, seen(still(), 0.5)); return tk; };

test('water: the index held pointed gathers it, anywhere; not with the page shut, not a passing point, not an open hand', () => {
  assert.deepEqual(play(createTK(), seen(still(), 0.5, () => 'point')), ['lift']);
  assert.deepEqual(play(createTK(), seen(still(), 0.5, () => 'point'), { open: false }), []);
  assert.deepEqual(play(createTK(), seen(still(), 0.2, () => 'point')), [], 'a passing point');
  assert.deepEqual(play(createTK(), seen(still(), 0.8)), [], 'an open hand');
});

test('water: stronger and more of it by water; from the air, a fist of it', () => {
  assert.equal(strengthAt(null), 0); assert.equal(strengthAt(TKW.near + 1), 0);
  assert.ok(strengthAt(0) > strengthAt(3) && strengthAt(3) > strengthAt(5.9) && strengthAt(5.9) > 0);
  assert.equal(radiusOf(0), TKW.small); assert.ok(radiusOf(strengthAt(0)) >= TKW.big - 1e-9);
  assert.ok(radiusOf(strengthAt(0)) >= 2.4 * radiusOf(0), 'by the pond much bigger');
});

test('water: a fist makes it a ball at once, open loose again', () => {
  const tk = held();
  assert.deepEqual(play(tk, seen(still(), 0.1, () => 'fist')).slice(0, 1), ['sphere']); assert.equal(tk.form, 'sphere');
  assert.deepEqual(play(tk, seen(still(), 0.1)), ['blob']); assert.equal(tk.form, 'blob');
});

test('water: a push throws it (10 pictures a second, noisy): across, and at the camera; open or a ball', () => {
  for (const shape of ['open', 'fist']) {
    const tk = held(); if (shape === 'fist') play(tk, seen(still(), 0.2, () => 'fist'));
    const ev = play(tk, seen((t) => ({ x: 0.6 - Math.min(0.35, t * 3.5), y: 0.5 }), 0.4, () => shape));
    assert.ok(ev.includes('throw'), `${shape}: across`);
  }
  const tk = held();
  assert.ok(play(tk, seen((t) => ({ x: 0.6, y: 0.5, s: 0.1 * (1 + Math.min(1.2, t * 6)) }), 0.4)).includes('throw'), 'pushed at the camera');
});

test('water: moved about at an ordinary pace (and noise, at 10 a second) it is only carried, never thrown', () => {
  const tk = held();
  const ev = play(tk, seen((t) => ({ x: 0.55 + 0.15 * Math.sin(t * 2.2), y: 0.5 + 0.08 * Math.sin(t * 1.7), s: 0.1 * (1 + 0.1 * Math.sin(t * 1.3)) }), 6));
  assert.deepEqual(ev.filter((e) => e === 'throw'), []); assert.equal(tk.state, 'held');
});

test('water: pointed again it falls; the hand gone a moment it is kept, gone longer it falls', () => {
  let tk = held(); assert.deepEqual(play(tk, seen(still(), 0.4, () => 'point')).filter((e) => e === 'drop'), ['drop']);
  tk = held(); play(tk, Array.from({ length: Math.round((TK.lost * 0.6) / DT) }, () => ({ right: null }))); assert.equal(tk.state, 'held', 'a moment');
  assert.ok(play(tk, Array.from({ length: Math.round(TK.lost / DT) }, () => ({ right: null }))).includes('drop'));
  tk = held(); assert.ok(play(tk, seen(still(), 0.1), { open: false }).includes('drop'), 'the page shut');
});

// the water itself (tkwater.js), with a world of flat ground and a camera looking along -z
const THREE = await import('three');
const { createTKWater } = await import('../../src/tkwater.js');
const made = (o = {}) => {
  const camera = new THREE.PerspectiveCamera(); camera.position.set(0, 1.6, 0); camera.updateMatrixWorld();
  const splashed = [];
  const w = createTKWater({ scene: new THREE.Scene(), camera, world: { ground: () => 0, water: -1 }, fx: { spawn() {} }, onSplash: (x, z) => splashed.push([x, z]), ...o });
  return { w, camera, splashed };
};
const formOf = (form) => ({ form, vel: { x: 0, y: 0, z: 0 } });

test('water: held, it is on the hand the same frame the hand is drawn, wherever it goes (no lag)', () => {
  const { w, camera } = made(), up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
  const palm = new THREE.Vector3(0.2, 1.3, -0.5);
  w.lift(palm, null, 0);
  for (let i = 0; i < 60; i++) w.update(DT, formOf('blob'), [], palm);
  assert.equal(w.phase, 'held');
  for (let i = 0; i < 30; i++) {
    palm.set(0.2 + 0.3 * Math.sin(i), 1.3 + 0.2 * Math.cos(i * 1.7), -0.5);   // (jumps, even)
    w.update(DT, formOf('blob'), [], palm);
    const off = w.at.clone().sub(palm);
    assert.ok(Math.abs(off.dot(up) - (w.radius * 0.7 + 0.012)) < 1e-6 && Math.abs(off.length() - (w.radius * 0.7 + 0.012)) < 1e-6, `frame ${i}: on the hand`);
  }
});

test('water: let fall above a seed planted, it is poured on the seed (the plant is watered)', () => {
  const seedAt = new THREE.Vector3(0.5, 0.05, -1);
  const { w, splashed } = made({ pourTo: () => seedAt });
  const palm = new THREE.Vector3(0.3, 1.2, -0.8);
  w.lift(palm, null, 0.3);
  for (let i = 0; i < 60; i++) w.update(DT, formOf('blob'), [], palm);
  w.update(DT, formOf('blob'), ['drop'], palm); assert.equal(w.phase, 'pouring');
  for (let i = 0; i < 60; i++) w.update(DT, formOf('blob'), [], null);
  assert.equal(w.phase, 'none'); assert.ok(splashed.some(([x, z]) => Math.hypot(x - seedAt.x, z - seedAt.z) < 0.01));
});

test('water: thrown, the ball strikes harder with more water behind it', () => {
  const hit = [];
  for (const s of [0, 1]) {
    const { w } = made({ onHit: (p, v, k) => hit.push(k) });
    const palm = new THREE.Vector3(0, 1.4, -0.4);
    w.lift(palm, s ? new THREE.Vector3(2, -1, -2) : null, s);
    for (let i = 0; i < 60; i++) w.update(DT, formOf('sphere'), i === 1 ? ['sphere'] : [], palm);
    w.update(DT, formOf('sphere'), ['throw'], palm);
    for (let i = 0; i < 400 && w.active; i++) w.update(DT, formOf('sphere'), [], null);
  }
  assert.equal(hit.length, 2); assert.ok(hit[1] > hit[0] * 1.5);
});

test('water: the index kept pointed after it gathers does not let it fall at once', () => {
  const tk = createTK(); play(tk, seen(still(), 1.2, () => 'point'));
  assert.equal(tk.state, 'held');
});

// a right hand of 21 points in the world, palm up, fingers spread by `spread` (m between tips)
const handPts = (spread = 0.02, up = 1) => {
  const P = Array.from({ length: 21 }, () => new THREE.Vector3()), c = new THREE.Vector3(0, 1.3, -0.45);
  P[0].copy(c).add(new THREE.Vector3(0, 0, 0.08));
  for (let f = 0; f < 5; f++) for (let j = 1; j <= 4; j++) { const x = (f - 2) * (0.02 + spread * 0.5 * (j / 4)); P[f * 4 + j].copy(c).add(new THREE.Vector3(x, 0, -0.02 * j)); }
  return P;
};
test('water loose in the hand: it stays together on a still, closed palm; it leaks between spread fingers; the palm turned down, it spills', () => {
  const drops = (spread, up) => {
    let n = 0; const camera = new THREE.PerspectiveCamera(); camera.position.set(0, 1.8, 0.3); camera.lookAt(0, 1.3, -0.45); camera.updateMatrixWorld();
    const w = createTKWater({ scene: new THREE.Scene(), camera, world: { ground: () => 0, water: -1 }, fx: { spawn() { n++; } } });
    const P = handPts(spread, up), palm = P[9].clone();
    w.lift(palm, null, 0.5);
    for (let i = 0; i < 60; i++) w.update(DT, formOf('blob'), [], palm, P);
    n = 0; for (let i = 0; i < 120; i++) w.update(DT, formOf('blob'), [], palm, P, up < 0);
    return n;
  };
  const closed = drops(0.0, 1), spread = drops(0.06, 1), over = drops(0.0, -1);
  assert.ok(spread > closed + 5, `spread ${spread} vs closed ${closed}`);
  assert.ok(over > closed + 5, `turned over ${over} vs closed ${closed}`);
});

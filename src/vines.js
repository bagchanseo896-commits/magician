// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: Growth's binding vines (the owner: growth with the palm up, binding vines with a fist, the hand opened lets
// go). Where the spell is aimed, vines burst up out of the ground and wind round, upward, into a cage of green about
// whatever stands there (2.4 m high); let go, they wither back into the ground in a fall of leaves. Each vine is one
// tube drawn up its length as it grows (its draw range), so nothing is made or thrown away while it plays.
import * as THREE from 'three';

export const VINES = { n: 7, high: 2.4, wide: 0.75, turns: 1.3, grow: 0.8, wither: 0.6 };

export function createVines({ scene, world, fx, sound, T = VINES }) {
  const group = new THREE.Group(); group.visible = false; scene.add(group);
  const mat = new THREE.MeshLambertMaterial({ color: '#2f6b22', emissive: '#1d4a14', emissiveIntensity: 0.6 });
  const SEG = 56, RAD = 5, per = RAD * 6;
  const tubes = [];
  for (let k = 0; k < T.n; k++) {
    const a0 = (k / T.n) * Math.PI * 2, sg = k % 2 ? 1 : -1, pts = [];
    for (let i = 0; i <= 24; i++) { const t = i / 24, a = a0 + sg * t * T.turns * Math.PI * 2, r = T.wide * (1 - 0.55 * t) * (0.9 + 0.2 * Math.sin(k * 3.1)); pts.push(new THREE.Vector3(Math.cos(a) * r, -0.15 + t * T.high * (0.85 + 0.15 * Math.cos(k)), Math.sin(a) * r)); }
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), SEG, 0.045 - 0.01 * (k % 3) / 2, RAD, false);
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; group.add(m); tubes.push({ m, total: g.index.count });
  }
  let k = 0, want = 0;
  const at = new THREE.Vector3();
  // (MAGICIAN: drawn whole in the frames the world is warmed in, so they are on the card before the first bind)
  let warmOn = false;
  const show = (v) => { if (warmOn) v = 1; for (const t of tubes) t.m.geometry.setDrawRange(0, Math.max(0, Math.floor((t.total / per) * v)) * per); group.visible = v > 0.001; };
  const leaves = (n) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = T.wide * Math.random(); fx.spawn({ kind: 4, x: at.x + Math.cos(a) * r, y: at.y + Math.random() * T.high * k, z: at.z + Math.sin(a) * r, vx: Math.cos(a) * 0.8, vy: 0.3 + Math.random(), vz: Math.sin(a) * 0.8, life: 1.2 + Math.random(), size: [0.06, 0.09], colour: Math.random() < 0.7 ? [0.35, 0.7, 0.2] : [0.6, 0.85, 0.3], rot: Math.random() * 6.283, spin: (Math.random() - 0.5) * 8, grav: -3 }); } };
  show(0);
  return {
    /** how far grown, 0 to 1 */
    get grown() { return k; },
    warm(on) { warmOn = on; show(k); },
    get holding() { return want > 0; },
    get at() { return at; },
    /** vines burst up at p, round whatever is there */
    bind(p) { at.copy(p); at.y = world.ground(p.x, p.z); group.position.copy(at); want = 1; sound?.cue?.('vines'); leaves(20); for (let i = 0; i < 30; i++) fx.spawn({ kind: 4, x: at.x + (Math.random() - 0.5) * 1.4, y: at.y + 0.05, z: at.z + (Math.random() - 0.5) * 1.4, vx: (Math.random() - 0.5) * 2, vy: 1 + Math.random() * 1.5, vz: (Math.random() - 0.5) * 2, life: 0.7, size: [0.04, 0.05], colour: [0.38, 0.27, 0.16], grav: -8 }); },
    /** let go: they wither back into the ground */
    release() { if (want > 0) { want = 0; sound?.cue?.('wither'); leaves(40); } },
    update(dt) {
      const before = k;
      k = want ? Math.min(1, k + dt / T.grow) : Math.max(0, k - dt / T.wither);
      if (k !== before) show(want ? 1 - (1 - k) ** 2 : k);
      if (want && k >= 1) { group.rotation.y += dt * 0.15; if (Math.random() < dt * 3) leaves(1); }
    },
  };
}

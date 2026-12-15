// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: the spellbook as a real book, in the first person (the owner: the spell pages seen at the left, as real).
// An old leather book, open, low on the left of the view: two boards, a spine, the pages' thickness on each side with
// their edges, two open pages of old paper; on the right page the open spell's mark in ink in a ring, on the left how
// many pages are found. It sways with the walk and rises and falls a little as one breathes; with the left hand seen
// open and at rest, it lies by that hand. Turning a page (pageflip.js, the left pinch dragged): the page lifts and curls
// after the hand, and once let go past a third it goes over on its own; [ and ] turn it too. A page found is drawn on
// it in ink, stroke by stroke. Not there until a page is known. A few draws (boards, blocks, two pages, the turning
// page's two sides), made once.
// (From the owner: the spell pages seen at the left in the first person, as real. So: a book of a real size, nearer and
// lower, its edge going out of the view as a book held in the hand does; its pages bowed up from the spine as an open
// book's are; lit by the day more than glowing; and, with the webcam, held: while the left hand is not seen, a left
// hand under it, the thumb over the bottom of the left page (holdPts(), drawn by hand3d.js), and while the left hand is
// seen open and at rest, the book lies in it.)
import * as THREE from 'three';
import { EMBLEMS } from './hud.js';

export const BOOK3D = {
  at: [-0.2, -0.1, -0.47],      // in front of the eye (m): left, down, ahead
  tilt: -0.8,                   // rad: lying back, open toward the eye (held up, as one reads)
  turnTo: 0.5,                  // rad: turned in toward the middle
  roll: 0.12,                   // rad: leaning in, as a book held in the left hand does
  page: [0.12, 0.165],          // m: a page's width and height (a small real book)
  bow: 0.008,                   // m: how high the pages bow up from the spine
  glow: 0.32,                   // how much the pages shine of themselves (the rest is the day's light)
};

// (MAGICIAN: the left hand holding the book, in the book's own frame (m; x across, the left page at -x, y up the page,
//  z out of it toward the eye): the wrist below the bottom edge, the palm and fingers up behind the left board, the
//  thumb come round over the bottom edge to lie on the left page; MediaPipe's 21 points, so hand3d.js draws it)
const HOLD = [
  -0.072, -0.155, -0.034,                                                                                 // wrist
  -0.05, -0.14, -0.022, -0.034, -0.116, -0.008, -0.027, -0.092, 0.008, -0.024, -0.07, 0.006,              // thumb
  -0.05, -0.082, -0.03, -0.047, -0.042, -0.026, -0.045, -0.016, -0.025, -0.044, 0.006, -0.024,            // index
  -0.07, -0.078, -0.031, -0.069, -0.034, -0.026, -0.069, -0.006, -0.025, -0.069, 0.017, -0.024,           // middle
  -0.09, -0.08, -0.03, -0.092, -0.04, -0.026, -0.093, -0.014, -0.025, -0.094, 0.006, -0.024,              // ring
  -0.107, -0.088, -0.028, -0.111, -0.058, -0.026, -0.113, -0.039, -0.025, -0.114, -0.022, -0.024,         // little
];

const INK = '#3a2414', PAPER = ['#efe2bf', '#e3d1a5', '#cdb889'];

function paper(g, w, h, seed) {
  const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, PAPER[1]); gr.addColorStop(0.5, PAPER[0]); gr.addColorStop(1, PAPER[1]);
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  // old paper: blotches and fibres, the same each time for a page
  let s = seed; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(150,110,60,${0.02 + r() * 0.05})`; g.beginPath(); g.arc(r() * w, r() * h, 6 + r() * 30, 0, 6.283); g.fill(); }
  g.strokeStyle = 'rgba(120,90,50,0.08)'; g.lineWidth = 1;
  for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 14, y + (r() - 0.5) * 4); g.stroke(); }
  const v = g.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, h * 0.75); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(90,60,25,0.28)');
  g.fillStyle = v; g.fillRect(0, 0, w, h);
}

/** A page with a spell's mark in a ring (ink k of the way drawn, 0..1), or the page of how many are found. */
function drawPage(g, w, h, what, k = 1) {
  paper(g, w, h, what.seed ?? 7);
  g.save(); g.translate(w / 2, h * 0.46);
  g.strokeStyle = INK; g.fillStyle = INK; g.lineCap = 'round'; g.lineJoin = 'round';
  if (what.spell) {
    const R = w * 0.34, a = Math.min(1, k / 0.35);
    g.globalAlpha = 0.9; g.lineWidth = 4; g.beginPath(); g.arc(0, 0, R, -Math.PI / 2, -Math.PI / 2 + a * 6.283); g.stroke();
    g.lineWidth = 2; g.setLineDash([6, 6]); g.beginPath(); g.arc(0, 0, R * 0.84, -Math.PI / 2, -Math.PI / 2 + a * 6.283); g.stroke(); g.setLineDash([]);
    const m = Math.max(0, Math.min(1, (k - 0.3) / 0.55));
    if (m > 0) {
      g.scale(R / 13, R / 13);
      for (const p of EMBLEMS[what.spell.key] ?? []) {
        const path = new Path2D(p.d);
        if (p.fill) { g.globalAlpha = 0.85 * Math.max(0, (m - 0.6) / 0.4); g.fill(path); }
        else { g.globalAlpha = 0.95; g.lineWidth = p.thin ? 0.8 : 1.6; g.setLineDash([m * 120, 999]); g.stroke(path); g.setLineDash([]); }
      }
      g.setTransform(1, 0, 0, 1, 0, 0); g.translate(w / 2, h * 0.46);
    }
    // its name under it, in small capitals (the spells' own names, in the book's hand)
    g.globalAlpha = 0.8 * Math.max(0, (k - 0.8) / 0.2); g.font = `${Math.round(w * 0.075)}px "Palatino Linotype", "Book Antiqua", Georgia, serif`; g.textAlign = 'center';
    g.fillText(what.spell.name.toUpperCase().split('').join(' '), 0, R + w * 0.16);
  } else {
    // how many pages are found: a mark for each, filled when found
    const n = what.of ?? 5, gap = w * 0.12;
    g.lineWidth = 1.4; g.globalAlpha = 0.8;
    for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * gap; g.beginPath(); g.moveTo(x, -h * 0.05); g.lineTo(x + gap * 0.28, 0); g.lineTo(x, h * 0.05); g.lineTo(x - gap * 0.28, 0); g.closePath(); if (i < (what.n ?? 0)) g.fill(); else g.stroke(); }
    g.globalAlpha = 0.35; g.lineWidth = 1;
    for (let i = 0; i < 7; i++) { const y = h * (0.14 + i * 0.035); g.beginPath(); g.moveTo(-w * 0.32, y); g.lineTo(w * (0.32 - (i === 6 ? 0.2 : 0)), y); g.stroke(); }
    for (let i = 0; i < 5; i++) { const y = -h * (0.16 + i * 0.035); g.beginPath(); g.moveTo(-w * 0.32, y); g.lineTo(w * 0.32, y); g.stroke(); }
  }
  g.restore();
}

export function createBook3D(scene, { renderer } = {}) {
  const [W, H] = BOOK3D.page, root = new THREE.Group(); root.visible = false; scene.add(root);
  const tex = () => { const c = document.createElement('canvas'); c.width = 256; c.height = 352; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer?.capabilities?.getMaxAnisotropy?.() ?? 4; return { c, g: c.getContext('2d'), t }; };
  const cache = new Map();
  const pageOf = (what) => {
    const key = what.spell ? what.spell.key : `tally${what.n}/${what.of}`;
    let p = cache.get(key);
    if (!p) { p = tex(); drawPage(p.g, 256, 352, what); p.t.needsUpdate = true; cache.set(key, p); }
    return p;
  };
  // (drawn over the world always (a wall near does not cut it), but its depth written: a hand drawn after it is hidden
  //  behind it, and over it in front, as a hand holding it is)
  const mat = (o) => new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0, depthFunc: THREE.AlwaysDepth, ...o });
  const leather = mat({ color: '#4a2a18', roughness: 0.7, emissive: '#1a0c06', emissiveIntensity: 0.4 });
  const edges = mat({ color: '#d8c79e', emissive: '#3a2c18', emissiveIntensity: 0.35 });
  const order = (m, k) => { m.renderOrder = 20 + k; m.frustumCulled = false; return m; };
  // the boards and the spine (a board each side, open a little more than flat)
  const boardGeo = new THREE.BoxGeometry(W + 0.008, H + 0.01, 0.004);
  const boards = [-1, 1].map((s) => { const m = order(new THREE.Mesh(boardGeo, leather), 0); m.position.set(s * (W / 2 + 0.002), 0, -0.012); m.rotation.y = -s * 0.1; root.add(m); return m; });
  const spine = order(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, H + 0.01, 10, 1, true, Math.PI / 2, Math.PI), leather), 0); spine.position.z = -0.012; root.add(spine);
  // the pages' thickness, each side: blocks whose edges show
  const blockGeo = new THREE.BoxGeometry(W - 0.002, H - 0.002, 0.009);
  [-1, 1].forEach((s) => { const m = order(new THREE.Mesh(blockGeo, edges), 1); m.position.set(s * (W / 2), 0, -0.0055); m.rotation.y = -s * 0.07; root.add(m); });
  // the two open pages
  // (bowed: rising steeply out of the spine, coming down to lie on the pages under them at the edge)
  const bowOf = (d) => BOOK3D.bow * Math.sqrt(Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, d)))));
  const bowed = (side) => { const g = new THREE.PlaneGeometry(W, H, 12, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, bowOf(side < 0 ? (W / 2 - x) / W : (x + W / 2) / W)); } g.computeVertexNormals(); return g; };
  const pageMat = () => mat({ map: null, roughness: 0.92, emissive: '#ffffff', emissiveIntensity: 0.0, emissiveMap: null });
  const left = order(new THREE.Mesh(bowed(-1), pageMat()), 2), right = order(new THREE.Mesh(bowed(1), pageMat()), 2);
  left.position.set(-W / 2, 0, 0.0012); left.rotation.y = 0.07; right.position.set(W / 2, 0, 0.0012); right.rotation.y = -0.07;
  root.add(left, right);
  // the turning page: bent along its width (CPU, 17 x 2 points), its two sides
  const SEG = 16, bend = new THREE.PlaneGeometry(W, H, SEG, 1); bend.translate(W / 2, 0, 0);
  const home = bend.attributes.position.array.slice();
  const front = order(new THREE.Mesh(bend, pageMat()), 3), back = order(new THREE.Mesh(bend, pageMat()), 3);
  front.material.side = THREE.FrontSide; back.material.side = THREE.BackSide;
  const turner = new THREE.Group(); turner.add(front, back); turner.position.z = 0.0024; turner.visible = false; root.add(turner);
  // (a picture seen from the page's back, or on a page drawn mirrored, is mirrored back: the same canvas, x turned round)
  const mir = (p) => { if (!p.tm) { p.tm = new THREE.CanvasTexture(p.c); p.tm.colorSpace = THREE.SRGBColorSpace; p.tm.wrapS = THREE.RepeatWrapping; p.tm.repeat.x = -1; p.tm.offset.x = 1; } return { t: p.tm }; };
  const setMap = (m, p) => { if (m.material.map !== p.t) { m.material.map = p.t; m.material.emissiveMap = p.t; m.material.emissiveIntensity = BOOK3D.glow; m.material.needsUpdate = true; } };
  /** the turning page's shape: a 0..1 of the way over (0 lying on the right), and how much it curls */
  const shape = (a, curl) => {
    const pos = bend.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = home[i * 3], y = home[i * 3 + 1], u = x / W;
      // (the free edge lags behind the spine as it is drawn over: the page curls)
      const ang = a * Math.PI + curl * Math.sin(a * Math.PI) * (u * u) * 0.9;
      // (laid along its length so it bends, not hinges: each bit turned a little more than the last)
      const b = bowOf(u) * (1 - Math.sin(a * Math.PI) * 0.5);   // (bowed as the page under it, while it lies)
      pos.setXYZ(i, x * Math.cos(ang) - b * Math.sin(ang), y, x * Math.sin(ang) + b * Math.cos(ang) + 0.012 * Math.sin(a * Math.PI) * u);
    }
    pos.needsUpdate = true; bend.computeVertexNormals();
  };

  // (the arm the holding hand is on: a robe's sleeve from the wrist down out of the view; seen only while it holds)
  const SLEEVE = 0.3, sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.05, SLEEVE, 14, 1, true).translate(0, -SLEEVE / 2, 0), new THREE.MeshStandardMaterial({ color: '#2c2238', roughness: 0.95, side: THREE.DoubleSide, emissive: '#0c0812', emissiveIntensity: 0.5 }));
  sleeve.renderOrder = 31; sleeve.frustumCulled = false; sleeve.visible = false; scene.add(sleeve);
  const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.006, 6, 18).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#8a6a34', roughness: 0.6, metalness: 0.3 }));
  cuff.renderOrder = 31; cuff.frustumCulled = false; sleeve.add(cuff); cuff.position.y = -0.012;
  const ARM = new THREE.Vector3(), AD = new THREE.Vector3(), AU = new THREE.Vector3(0, 1, 0);
  const U = new THREE.Vector3(), V = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), want = new THREE.Vector3(), hand = new THREE.Vector3();
  let t = 0, shown = null, turn = null, inkKey = null, inkT = 1, rest = 0, nOf = { n: 0, of: 5 }, warming = false;
  return {
    get visible() { return root.visible; },
    /** its settings (for checks: where it is held is read each frame) */
    get T() { return BOOK3D; },
    /** MAGICIAN: the left hand holding it, for hand3d.js to draw while the left hand is not seen: 21 points in the
     *  world (out), or null while the book is not there */
    holdPts(out) {
      if (!root.visible) return null;
      root.updateMatrixWorld();
      for (let i = 0; i < 21; i++) out[i].fromArray(HOLD, i * 3).applyMatrix4(root.matrixWorld);
      // (the sleeve: from just above the wrist, down and back, the way the forearm goes from the hand: away from the knuckles)
      ARM.copy(out[0]).sub(out[9]).normalize();
      AD.copy(out[0]).addScaledVector(ARM, 0.025);
      sleeve.position.copy(AD); sleeve.quaternion.setFromUnitVectors(AU, ARM.negate()); sleeve.visible = true;
      return out;
    },
    /** MAGICIAN: made ready while the world loads: the pages' pictures on every side (the turning page's two, mirrored
     *  too) built and sent to the card, so the first page turned does not stop the picture (it did, for 80-100 ms) */
    warm(renderer, camera, lights, spells = []) {
      const p = pageOf({ n: 0, of: 5 });
      // (and every spell's page drawn, ready, both ways round)
      for (const sp of spells) { const q = pageOf({ spell: sp }); mir(q); try { renderer.initTexture?.(q.t); renderer.initTexture?.(q.tm); } catch { /* */ } }
      for (const m of [left, right, front]) setMap(m, p); setMap(back, mir(p));
      try { renderer.initTexture?.(p.t); renderer.initTexture?.(p.tm); } catch { /* */ }
      // (and drawn, open and turning, in the frames the world is warmed in: drawn as it really is, into the picture
      //  the glow is made from, not straight to the screen; a book not yet found is drawn then too)
      warming = true;
    },
    /** the warm frames are over */
    cool() { warming = false; },
    /** a page found: it is drawn in ink as it is opened */
    learned(spell) { inkKey = spell.key; inkT = 0; },
    /** a page turned: dir 1 the next, -1 back; from: the spell turned from */
    turned(dir, from) { turn = { dir, t: turn?.t ?? 0, from }; },
    /**
     * One frame. o: { spell, next, prev, n, of, curl (the page held: -1..1), camera, walker, leftHand (palm in the
     * world, or null), dt }
     */
    update(o) {
      const { camera, dt } = o;
      t += dt;
      root.visible = o.n > 0 || warming; sleeve.visible = false;
      if (!root.visible) return;
      // ---- where it is: low on the left of the eye, swaying with the walk and the breath; by the left hand at rest ----
      const s = Math.min(1, (o.walker?.speed ?? 0) / 4.2), st = o.walker?.stride ?? 0;
      const sway = Math.sin(st * 2.2) * 0.006 * s, bob = Math.sin(t * 1.6) * 0.0025 + Math.abs(Math.cos(st * 2.2)) * 0.005 * s;
      want.set(BOOK3D.at[0] + sway, BOOK3D.at[1] + bob, BOOK3D.at[2]).applyMatrix4(camera.matrixWorld);
      rest += ((o.leftHand ? 1 : 0) - rest) * Math.min(1, dt * 3);
      if (o.leftHand) hand.copy(o.leftHand);
      if (rest > 0.01) { U.set(0, 1, 0).applyQuaternion(camera.quaternion); want.lerp(V.copy(hand).addScaledVector(U, 0.05), rest * 0.85); }
      root.position.copy(want);
      E.set(BOOK3D.tilt + Math.sin(t * 1.1) * 0.012, BOOK3D.turnTo + sway * 2, BOOK3D.roll + Math.sin(t * 0.8) * 0.01);
      root.quaternion.copy(camera.quaternion).multiply(Q.setFromEuler(E));
      // ---- the pages ----
      if (o.n !== nOf.n || o.of !== nOf.of) nOf = { n: o.n, of: o.of };
      const tally = pageOf({ n: nOf.n, of: nOf.of, seed: 3 });
      // a page being drawn in ink
      if (inkKey && inkT < 1) { inkT = Math.min(1, inkT + dt / 2.2); const sp = o.spell?.key === inkKey ? o.spell : null; if (sp) { const p = pageOf({ spell: sp }); drawPage(p.g, 256, 352, { spell: sp }, inkT); p.t.needsUpdate = true; if (p.tm) p.tm.needsUpdate = true; } }
      setMap(left, tally);
      const cur = o.spell ? pageOf({ spell: o.spell }) : tally;
      if (turn) {
        // going over on its own, from where the hand left it
        turn.t = Math.min(1, turn.t + dt / 0.38);
        const k = 1 - (1 - turn.t) ** 3;
        const from = turn.from ? pageOf({ spell: turn.from }) : tally;
        turner.visible = true;
        if (turn.dir > 0) { turner.scale.x = 1; setMap(front, from); setMap(back, mir(tally)); setMap(right, cur); shape(k, 1 - k); }
        else { turner.scale.x = -1; setMap(front, mir(tally)); setMap(back, cur); setMap(right, from); shape(k, 1 - k); }
        if (turn.t >= 1) { turn = null; turner.visible = false; }
      } else if (Math.abs(o.curl ?? 0) > 0.02) {
        // held by its corner: the page lifts and curls after the hand
        const c = o.curl, a = Math.min(0.62, Math.abs(c) * 0.75);
        turner.visible = true;
        if (c < 0) { turner.scale.x = 1; setMap(front, cur); setMap(back, mir(tally)); setMap(right, o.next ? pageOf({ spell: o.next }) : cur); }
        else { turner.scale.x = -1; setMap(front, mir(tally)); setMap(back, o.prev ? pageOf({ spell: o.prev }) : cur); setMap(right, cur); }
        shape(a, 1);
      } else { turner.visible = false; setMap(right, cur); }
      if (warming) { turner.visible = true; shape(0.5, 0.5); }
      shown = o.spell?.key ?? null;
    },
  };
}

// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: the player's own hands, in the world, where reach.js puts them: each finger's bones as rounded rods, the
// joints as balls, the palm as a thin slab between the knuckles and the wrist; skin lit by the sun as everything is.
// Four draws for both hands (the rods, the balls, two palms), made once; only their places change.
import * as THREE from 'three';

const BONES = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [0, 17], [17, 18], [18, 19], [19, 20]];
// (how thick each joint is, m: the thumb and the knuckles thicker, the tips thinner)
const R = [0.019, 0.013, 0.011, 0.0095, 0.0085, 0.011, 0.0095, 0.0085, 0.0078, 0.0115, 0.0098, 0.0088, 0.008, 0.011, 0.0094, 0.0084, 0.0076, 0.01, 0.0085, 0.0076, 0.007];
const PALM = [0, 1, 5, 9, 13, 17];

export function createHand3D(scene) {
  const skin = new THREE.MeshStandardMaterial({ color: '#d9a68a', roughness: 0.62, metalness: 0, emissive: '#6a3424', emissiveIntensity: 0.3 });
  // (MAGICIAN, from the owner: touching water should look like it. Under the water's surface the hand is seen through
  //  it: bluer, darker, light wavering over it; a bright line where the surface meets a finger; and out again, wet: a
  //  sheen, darker skin, drying over a few seconds)
  const WU = { uWaterY: { value: -1e9 }, uT: { value: 0 } };
  skin.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, WU);
    s.vertexShader = 'varying vec3 vWP;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 wq = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        wq = instanceMatrix * wq;
      #endif
      vWP = (modelMatrix * wq).xyz;`);
    s.fragmentShader = 'varying vec3 vWP; uniform float uWaterY, uT;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `
      float dw = vWP.y - uWaterY, under = smoothstep(0.003, -0.006, dw);
      vec2 cq = vWP.xz * 26.0;
      float ca = pow(0.5 + 0.5 * sin(cq.x + sin(cq.y * 0.8 + uT * 2.1) * 1.6 + uT * 1.3) * sin(cq.y + sin(cq.x * 0.7 - uT * 1.7) * 1.6), 4.0);
      outgoingLight = mix(outgoingLight, outgoingLight * vec3(0.42, 0.68, 0.78) + vec3(0.55, 0.8, 0.95) * ca * 0.35, under * 0.8);
      outgoingLight += vec3(0.85, 0.95, 1.0) * (1.0 - smoothstep(0.0, 0.0045, abs(dw))) * 0.55 * step(-1e8, uWaterY);
      #include <opaque_fragment>`);
  };
  skin.name = 'skin';
  const dry = new THREE.Color('#d9a68a'), soaked = new THREE.Color('#b98a74');
  const rod = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true); rod.translate(0, 0.5, 0);
  const ball = new THREE.SphereGeometry(1, 12, 8);
  const rods = new THREE.InstancedMesh(rod, skin, BONES.length * 2), balls = new THREE.InstancedMesh(ball, skin, 42);
  rods.renderOrder = 30; balls.renderOrder = 30;   // (after the book (book3d.js): a hand holding it is over it where it is in front)
  for (const m of [rods, balls]) { m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true; m.count = 0; scene.add(m); }
  const palms = [0, 1].map(() => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(60 * 3), 3));
    const mesh = new THREE.Mesh(g, skin); mesh.renderOrder = 30; mesh.frustumCulled = false; mesh.visible = false; scene.add(mesh); return mesh;
  });
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3(), s = new THREE.Vector3(), n = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  return {
    /** hands: [21 Vector3s or null] for the left and the right; scale for each, if the hand is drawn smaller */
    update(hands) {
      let ri = 0, bi = 0;
      hands.forEach((P, h) => {
        const pm = palms[h];
        if (!P) { pm.visible = false; return; }
        for (const [i, j] of BONES) {
          d.subVectors(P[j], P[i]); const len = d.length(); if (len < 1e-5) continue;
          q.setFromUnitVectors(up, d.divideScalar(len));
          const r = (R[i] + R[j]) / 2;
          M.compose(P[i], q, s.set(r, len, r)); rods.setMatrixAt(ri++, M);
        }
        for (let i = 0; i < 21; i++) { M.compose(P[i], q.identity(), s.setScalar(R[i])); balls.setMatrixAt(bi++, M); }
        // the palm: a slab between the wrist and the knuckles, as thick as the hand
        n.crossVectors(a.subVectors(P[5], P[0]), b.subVectors(P[17], P[0])).normalize().multiplyScalar(0.011);
        const pos = pm.geometry.attributes.position, ring = PALM.map((i) => P[i]);
        let k = 0; const put = (v, sg) => pos.setXYZ(k++, v.x + n.x * sg, v.y + n.y * sg, v.z + n.z * sg);
        for (const sg of [1, -1]) for (let t = 1; t < ring.length - 1; t++) { put(ring[0], sg); put(ring[sg > 0 ? t : t + 1], sg); put(ring[sg > 0 ? t + 1 : t], sg); }
        for (let t = 0; t < ring.length; t++) { const u = ring[t], v = ring[(t + 1) % ring.length]; put(u, 1); put(v, -1); put(v, 1); put(u, 1); put(u, -1); put(v, -1); }
        pos.needsUpdate = true; pm.geometry.computeVertexNormals(); pm.visible = true;
      });
      rods.count = ri; balls.count = bi;
      rods.instanceMatrix.needsUpdate = true; balls.instanceMatrix.needsUpdate = true;
    },
    /** (MAGICIAN) a hand in the water is seen through it (the water's surface is not see-through): drawn over it, a little blue */
    wet(on) { if (skin.depthTest === !on) return; skin.depthTest = !on; for (const m of [rods, balls, ...palms]) m.renderOrder = 30; },
    /** (MAGICIAN) the water's level (world y) and the time, for the hand seen under it */
    water(y, t) { WU.uWaterY.value = y; WU.uT.value = t; },
    /** (MAGICIAN) how wet the hands are, 0..1: a sheen and darker skin */
    soak(k) { skin.roughness = 0.62 - 0.42 * k; skin.color.copy(dry).lerp(soaked, k); },
    /** (MAGICIAN) drawn once while the game loads, in front of the eye, so its look is made then and not the first time a hand is seen */
    warm(camera) { const P = Array.from({ length: 21 }, (_, i) => new THREE.Vector3(((i % 5) - 2) * 0.02, -0.05 - Math.floor(i / 5) * 0.015, -0.5).applyMatrix4(camera.matrixWorld)); this.update([P, null]); },
    hide() { rods.count = 0; balls.count = 0; for (const p of palms) p.visible = false; },
  };
}

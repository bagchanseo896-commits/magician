// Whoever is walking in the meadow: seen through their eyes. They walk, run and jump over the ground as it lies,
// are stopped by trunks and stones, and cannot leave the meadow.
import * as THREE from 'three';
import { easeHeight } from './levitate.js';

const EYE = 1.66, WALK = 4.2, RUN = 6.6;
/** How far the eye's rise and fall has gone per metre walked (radians): one dip, and so one step heard, every 1.85 m. */
export const BOB = 3.4;

export class Walker {
  constructor(world) {
    this.world = world;
    this.feet = new THREE.Vector3(world.start.x, world.ground(world.start.x, world.start.z), world.start.z);
    this.vel = new THREE.Vector3();
    this.yaw = world.start.yaw; // looks along (sin yaw, 0, cos yaw)
    this.pitch = 0.04; // + looks down
    this.speed = 0; this.stride = 0; this.air = 0; this.landed = 0; this.grounded = true; this.mode = 'move';
    this.turned = new THREE.Vector2(); // how far the eye turned this frame
    // A duel's way of moving, if there is one (duel.js, RULES.move): a jump whose height is held, and another in the air.
    // `hang`: carried by something else, he neither rises nor falls of himself. `steps`: jumps made in the air.
    this.kit = null; this.hang = false; this.asked = 0; this.spare = 0; this.steps = 0;
  }

  /** Carried so far over the ground by something other than his own feet (a gust): in short steps, kept out of trunks, stones and what is built at each, and inside the meadow. */
  shove(dx, dz) {
    const w = this.world, f = this.feet, n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.25));
    for (let i = 0; i < n; i++) {
      f.x += dx / n; f.z += dz / n;
      for (const c of w.colliders) {
        if (c.tree?.down) continue;
        const ex = f.x - c.x, ez = f.z - c.z, d = Math.hypot(ex, ez), min = c.r + 0.32;
        if (d < min && d > 1e-4) { f.x = c.x + (ex / d) * min; f.z = c.z + (ez / d) * min; }
      }
      w.blockers?.(f);
      const hx = f.x - w.home[0], hz = f.z - w.home[1], d = Math.hypot(hx, hz);
      if (d > w.edge) { f.x = w.home[0] + (hx / d) * w.edge; f.z = w.home[1] + (hz / d) * w.edge; }
    }
  }

  update(dt, inp) {
    const w = this.world, f = this.feet, px = f.x, pz = f.z;
    this.yaw -= inp.look.x;
    this.pitch = THREE.MathUtils.clamp(this.pitch + inp.look.y, -1.35, 1.35);
    this.turned.set(inp.look.x, inp.look.y);
    // where they mean to go
    // (MAGICIAN: crouched, the eye comes down and they go at half the pace)
    this.duck = (this.duck ?? 0) + ((inp.crouch ? 1 : 0) - (this.duck ?? 0)) * Math.min(1, dt * 10);
    // (MAGICIAN: floating, they drift at half the pace too)
    const top = (inp.sprint ? RUN : WALK) * (1 - 0.5 * this.duck) * (1 - 0.5 * Math.min(1, (this.lift ?? 0) / 0.5)), sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    const wx = (inp.move.y * sy - inp.move.x * cy) * top, wz = (inp.move.y * cy + inp.move.x * sy) * top;
    const k = 1 - Math.exp(-dt * (this.grounded ? 11 : 2.5));
    this.vel.x += (wx - this.vel.x) * k; this.vel.z += (wz - this.vel.z) * k;
    f.x += this.vel.x * dt; f.z += this.vel.z * dt;
    // trunks and stones
    for (const c of w.colliders) {
      if (c.tree?.down) continue;
      const dx = f.x - c.x, dz = f.z - c.z, d = Math.hypot(dx, dz), min = c.r + 0.32;
      if (d < min && d > 1e-4) { f.x = c.x + (dx / d) * min; f.z = c.z + (dz / d) * min; }
    }
    // and whatever is built and still standing
    w.blockers?.(f);
    // the meadow's edge
    { const dx = f.x - w.home[0], dz = f.z - w.home[1], d = Math.hypot(dx, dz); if (d > w.edge) { f.x = w.home[0] + (dx / d) * w.edge; f.z = w.home[1] + (dz / d) * w.edge; } }
    // the ground, and leaving it
    const g = (w.walk ?? w.ground)(f.x, f.z, f.y), kit = this.kit;
    // (MAGICIAN: off an edge: the ground falling away far more steeply than a slope is walked (the ledge's cliff),
    //  they fall, rather than being set down it a step at a time)
    if (this.grounded && !(this.lift > 0) && f.y - g > Math.max(0.12, 2.5 * Math.hypot(f.x - px, f.z - pz))) { this.grounded = false; this.air = 0; this.vel.y = 0; }
    if (!kit) {
      if (this.grounded) {
        if (inp.jump && !inp.crouch) { this.vel.y = 4.6; this.grounded = false; this.air = 0; } else f.y = g;
      }
      if (!this.grounded) {
        this.vel.y -= 12.5 * dt; f.y += this.vel.y * dt; this.air += dt;
        if (f.y <= g && this.vel.y < 0) { f.y = g; this.landed = Math.min(1, -this.vel.y / 6); this.vel.y = 0; this.grounded = true; }
      }
    } else {
      // (a jump asked for a moment before landing is not lost; and there is one more to be had in the air)
      this.asked = inp.jump ? kit.early : Math.max(0, this.asked - dt);
      if (this.grounded) this.spare = kit.airJumps;
      if (this.asked > 0 && this.grounded && !this.hang) { this.vel.y = kit.jump; this.grounded = false; this.air = 0; this.asked = 0; }
      else if (inp.jump && !this.grounded && this.spare > 0 && !this.hang) { this.vel.y = kit.airJump; this.spare--; this.steps++; this.asked = 0; }
      // (the ground gone from under them, as off the edge of something stood on: they fall)
      if (this.grounded && f.y - g > 0.8) { this.grounded = false; this.air = 0; this.vel.y = 0; }
      if (this.grounded) f.y = g;
      else {
        this.air += dt;
        // (held, a jump goes its full height; let go, it is cut short. Falling is faster than rising)
        if (this.hang) this.vel.y = 0; else this.vel.y -= (this.vel.y > 0 ? (inp.jumpHeld ? kit.gravity : kit.gravity * 2.4) : kit.fall) * dt;
        f.y += this.vel.y * dt;
        if (f.y <= g && this.vel.y <= 0) { f.y = g; this.landed = Math.min(1, -this.vel.y / 9); this.vel.y = 0; this.grounded = true; }
      }
    }
    // (MAGICIAN: caught by the wind (inp.catch: the slowest fall, m/s; inp.carry: carried on the way they look, m/s))
    if ((inp.catch ?? 0) > 0 && !this.grounded) { if (this.vel.y < -inp.catch) this.vel.y += (-inp.catch - this.vel.y) * Math.min(1, dt * 20); f.x += Math.sin(this.yaw) * (inp.carry ?? 0) * dt; f.z += Math.cos(this.yaw) * (inp.carry ?? 0) * dt; }
    // (MAGICIAN: levitation: held up at the height asked for (inp.float, m above the ground: levitate.js), eased up
    //  and eased down with no overshoot, bobbing a little; let go, they sink softly back down and land)
    const ask = inp.float ?? 0;
    if (ask > 0 || (this.lift ?? 0) > 0) {
      const before = this.lift ?? 0;
      [this.lift, this.liftV] = easeHeight(before, this.liftV ?? 0, ask, dt, ask > before ? 2.4 : inp.glide ? 0.5 : 2);
      // (MAGICIAN: Wind's page open, let go high up: they glide down, carried on the way they look)
      if (inp.glide && ask < before && this.lift > 0.3) { f.x += Math.sin(this.yaw) * inp.glide * dt; f.z += Math.cos(this.yaw) * inp.glide * dt; }
      if (this.lift < 0.015 && ask <= 0) { if (before > 0.2) this.landed = Math.min(1, 0.3 + before * 0.1); this.lift = 0; this.liftV = 0; }
      else {
        const bob = Math.sin(performance.now() / 1000 * 1.8) * 0.05 * Math.min(1, this.lift / 0.6);
        if (f.y < g + this.lift + bob) { f.y = g + this.lift + bob; this.vel.y = 0; this.grounded = true; this.air = 0; }
      }
    }
    this.landed = Math.max(0, this.landed - dt * 3.2);
    this.speed = Math.hypot(this.vel.x, this.vel.z);
    // (web-magic: walking by the shoulders, each step they take is one dip of the eye and one footfall heard, in
    //  their own time: main.js sets strideTo; otherwise the stride goes with the ground covered, as it was)
    if (this.grounded) this.stride = this.strideTo ?? this.stride + this.speed * dt;
  }

  /** Puts the eye where theirs is. */
  look(camera) {
    const f = this.feet, s = Math.min(1, this.speed / WALK);
    const bob = Math.sin(this.stride * BOB) * 0.028 * s, sway = Math.cos(this.stride * BOB * 0.5) * 0.016 * s;
    // (MAGICIAN: leaning down to the water or the ground to touch it (reach.js): the eye comes down and forward, and looks down)
    const ln = this.lean ?? 0, fw = (this.leanAhead ?? 0.55) * ln;
    camera.position.set(f.x + Math.cos(this.yaw) * sway + Math.sin(this.yaw) * fw, f.y + EYE - 0.62 * (this.duck ?? 0) - (this.leanDrop ?? 1) * ln + bob - 0.09 * this.landed, f.z - Math.sin(this.yaw) * sway + Math.cos(this.yaw) * fw);
    camera.rotation.order = 'YXZ';
    camera.rotation.set(-this.pitch - (this.leanTilt ?? 0.62) * ln, this.yaw + Math.PI, 0);
  }

  place(x, z, yaw) {
    this.feet.set(x, this.world.ground(x, z), z);
    this.vel.set(0, 0, 0); this.yaw = yaw; this.grounded = true; this.speed = 0;
  }
}

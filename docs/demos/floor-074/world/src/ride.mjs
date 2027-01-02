// The player's own horse: whistle, mount, ride, jump, get off. No riding inside the town walls or under a roof.
// Movement mirrors Player in physics.mjs, but with a horse's turning circle and run-up. ai_assisted: true, human_reviewed: true
import * as THREE from 'three';
import { createHorse } from './horse.mjs';

export const RIDE = { trot: 7.4, gallop: 13.6, back: 1.6, accel: 5.2, brake: 9.5, radius: .5, jump: 5.3, gravity: 13, reach: 2.7, slope: .95, ford: 1.15, stay: 140 };
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = THREE.MathUtils.clamp;
export const inside = (poly, x, z) => { let on = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [a, b] = poly[i], [c, d] = poly[j]; if (b > z !== d > z && x < (c - a) * (z - b) / (d - b) + a) on = !on; } return on; };

export async function createRide(scene, { phy, world, sound, on = () => {}, coat = 'bay' }) {
  const horse = await createHorse(scene, { coat, tack: 'saddle', ground: (x, y, z) => phy.ground(x, y, z, y + 1.2)[0] }), p = { x: 0, y: 0, z: 0 }, wall = world.wall.map(([u, v]) => [world.townOrigin[0] + u, world.townOrigin[1] + v]);
  const S = { mode: 'gone', v: 0, yaw: 0, vy: 0, grounded: true, wade: 0, t: 0, stuck: 0, blend: 0, from: { x: 0, y: 0, z: 0 }, side: 1, hoof: 0, tired: 0, fast: false }; horse.root.visible = false; const seat = new THREE.Vector3();
  const town = (x, z) => inside(wall, x, z), wet = (x, z) => (phy.level?.(x, z) ?? -1e9) - phy.hf.at(x, z), steep = (x, z) => Math.hypot(...phy.hf.slope(x, z)), roof = q => phy.inside(q.x, q.y, q.z);
  /** Why a horse cannot be here, or null. */
  const refuse = q => town(q.x, q.z) ? 'town' : roof(q) ? 'roof' : q.y > phy.hf.at(q.x, q.z) + 3 ? 'roof' : wet(q.x, q.z) > .5 ? 'water' : null;
  const spot = (x, z, y) => { const q = { x, z, y: phy.ground(x, y, z, y + 6)[0] }; if (q.y < -1e3) return null; const a = { ...q }; phy.resolve(a, .7, .7, 2.2); return Math.hypot(a.x - q.x, a.z - q.z) < .05 && !refuse(q) && steep(x, z) < .8 && Math.hypot(x, z) < world.radius - 60 ? q : null; };
  function put(q, yaw) { Object.assign(p, q); S.yaw = yaw; S.v = 0; S.vy = 0; S.grounded = true; S.stuck = 0; }
  // One step of the body along `yaw`. Returns the metres it really moved.
  function go(dt, v) {
    const n = Math.max(1, Math.ceil(Math.abs(v) * dt / .2)), x0 = p.x, z0 = p.z; S.wade = Math.max(0, (phy.level?.(p.x, p.z) ?? -1e9) - p.y);
    for (let i = 0; i < n; i++) { const o = { ...p }, fx = -Math.sin(S.yaw), fz = -Math.cos(S.yaw); p.x += fx * v * dt / n; p.z += fz * v * dt / n; phy.resolve(p, RIDE.radius, .7, 2.3); const nose = { x: p.x + fx * .95, y: p.y, z: p.z + fz * .95 }, nx = nose.x, nz = nose.z; phy.resolve(nose, .3, .75, 1.9); p.x += nose.x - nx; p.z += nose.z - nz; const g = phy.ground(p.x, p.y, p.z, p.y + .95); let bad = Math.hypot(p.x, p.z) > world.radius - 40 || g[0] > p.y + .95 || (S.grounded && p.y - g[0] > 1.6 && g[1] === 'solid'); if (g[1] === 'terrain') { const [gx, gz] = phy.hf.slope(p.x, p.z), h = Math.hypot(gx, gz); if (h > RIDE.slope && gx * (p.x - o.x) + gz * (p.z - o.z) > 0) bad = true; } const deep = (phy.level?.(p.x, p.z) ?? -1e9) - g[0]; if (deep > RIDE.ford && deep > S.wade) bad = true; const stop = town(p.x, p.z) ? 'town' : roof(p) ? 'roof' : null; if (bad || stop) { p.x = o.x; p.z = o.z; if (stop) S.halt = stop; S.v *= .3; break; } }
    const [g] = phy.ground(p.x, p.y, p.z, p.y + .95); S.vy -= RIDE.gravity * dt; const y = p.y + S.vy * dt; if (y <= g || S.grounded && S.vy <= 0 && p.y - g < .6) { if (!S.grounded && S.vy < -3) hoof(1.2); p.y = g; S.vy = 0; S.grounded = true; } else { S.grounded = false; p.y = y; } return Math.hypot(p.x - x0, p.z - z0);
  }
  const hoof = (k = 1) => { const stone = phy.ground(p.x, p.y, p.z, p.y + .5)[1] === 'solid'; sound.ui(stone ? 'hoof-stone' : S.wade > .15 ? 'footstep-water-1' : 'hoof-turf', { gain: (.45 + .04 * Math.min(12, S.v)) * k, pitch: .92 + Math.random() * .16 }); };
  function beats(dt) { const g = horse.state, was = S.hoof; S.hoof = g.phase; if (!S.grounded || S.v < .3) return; for (const l of g.lag) { const a = ((was - l) % 1 + 1) % 1, b = ((g.phase - l) % 1 + 1) % 1; if (a > .5 && b < .5) hoof(S.mode === 'ridden' ? 1 : .55); } }
  const api = {
    horse, p, S, RIDE, get active() { return S.mode === 'ridden'; }, get near() { return S.mode === 'waiting'; }, get yaw() { return S.yaw; }, refuse, town,
    whistle(at, yaw) {
      if (S.mode === 'ridden') return 'ridden'; const no = refuse(at); sound.ui('horse-whistle', { gain: .8 }); if (no) return no; const d = Math.hypot(p.x - at.x, p.z - at.z);
      if (S.mode === 'gone' || d > 70) { let q = null; for (let i = 0; i < 26 && !q; i++) { const a = yaw + Math.PI + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .24, r = 30 - i * .7; q = spot(at.x - Math.sin(a) * r, at.z - Math.cos(a) * r, at.y); } if (!q) for (let r = 4; r < 9 && !q; r++) for (let i = 0; i < 10 && !q; i++) q = spot(at.x + Math.sin(i * .63) * r, at.z + Math.cos(i * .63) * r, at.y); if (!q) return 'narrow'; put(q, Math.atan2(-(at.x - q.x), -(at.z - q.z))); }
      S.mode = 'coming'; S.t = 0; S.stuck = 0; setTimeout(() => sound.ui('horse-neigh', { gain: .5 }), 500); return 'ok';
    },
    mount(at) { if (S.mode !== 'waiting' && S.mode !== 'coming') return false; if (Math.hypot(at.x - p.x, at.z - p.z) > RIDE.reach + .5) return false; S.mode = 'ridden'; S.v = 0; S.blend = 0; S.from = { ...at }; S.halt = null; S.tired = 0; sound.ui('hoof-turf', { gain: .4 }); on('mount'); return true; },
    /** Gets off on the free side. Returns where the rider stands. */
    dismount(why = null) { if (S.mode !== 'ridden') return null; S.mode = 'waiting'; S.t = 0; const cx = Math.cos(S.yaw), cz = -Math.sin(S.yaw); let at = null; for (const [s, f] of [[-1.25, 0], [1.25, 0], [-1.2, -.9], [1.2, -.9], [0, -2.1], [0, 2.2]]) { const q = { x: p.x + cx * s - Math.sin(S.yaw) * f, z: p.z + cz * s - Math.cos(S.yaw) * f, y: p.y }; const [g] = phy.ground(q.x, q.y, q.z, q.y + 1); if (g < p.y - 1.6 || g < -1e3) continue; q.y = g; const a = { ...q }; phy.resolve(a, .32); if (Math.hypot(a.x - q.x, a.z - q.z) < .3) { at = { ...a, y: g }; break; } } S.v = Math.min(S.v, 1.5); on('dismount', why); return at ?? { ...p }; },
    send() { if (S.mode !== 'gone' && S.mode !== 'ridden') { S.mode = 'gone'; horse.root.visible = false; } },
    /** want: heading in radians or null, amount 0..1, fast: gallop. */
    ride(dt, { want, amount, fast, jump }) {
      S.blend = Math.min(1, S.blend + dt / .45); S.halt = null; if (S.blend < .7) amount = 0; const off = want === null || amount < .12 ? 0 : wrap(want - S.yaw), turn = THREE.MathUtils.lerp(3.0, 1.35, clamp((S.v - 2) / 10, 0, 1)); S.yaw += clamp(off, -turn * dt, turn * dt); const [gx, gz] = phy.hf.slope(p.x, p.z), climb = -(gx * Math.sin(S.yaw) + gz * Math.cos(S.yaw)), hill = clamp(1 - Math.max(0, climb) * .75, .45, 1) * (S.wade > .35 ? .42 : 1); let goal = amount < .12 ? 0 : (fast ? RIDE.gallop : RIDE.trot * amount) * hill * (.30 + .70 * Math.max(0, Math.cos(off))); S.fast = fast && goal > RIDE.trot;
      S.v += clamp(goal - S.v, -RIDE.brake * dt, RIDE.accel * (S.v < 4 ? 1.35 : 1) * dt); if (jump && S.grounded && S.v > 2.5) { S.vy = RIDE.jump; S.grounded = false; sound.ui('hoof-turf', { gain: .9, pitch: .8 }); } const moved = go(dt, S.v); beats(dt); return { moved, halt: S.halt };
    },
    /** The horse on its own: comes when called, waits and grazes, wanders off for good when left far behind. */
    update(dt, at) {
      if (S.mode === 'gone' || S.mode === 'ridden') return; S.t += dt; const dx = at.x - p.x, dz = at.z - p.z, d = Math.hypot(dx, dz); if (d > RIDE.stay) { api.send(); return; }
      if (S.mode === 'coming') { const want = Math.atan2(-dx, -dz), off = wrap(want - S.yaw); S.yaw += clamp(off, -3.2 * dt, 3.2 * dt); const goal = d < 2.3 ? 0 : Math.min(10, 1.2 + (d - 2) * 1.1) * (.25 + .75 * Math.max(0, Math.cos(off))); S.v += clamp(goal - S.v, -12 * dt, 7 * dt); const m = go(dt, S.v); beats(dt); if (d < 2.35 && S.v < .8 || S.t > 22) { S.mode = 'waiting'; S.t = 0; on('arrived'); } S.stuck = m < S.v * dt * .3 && S.v > .8 ? S.stuck + dt : Math.max(0, S.stuck - dt); if (S.stuck > 1.1 || refuse(at)) { if (refuse(at) || d < 6) { S.mode = 'waiting'; S.t = 0; } else { const a = Math.atan2(dx, dz); let q = null; for (let i = 0; i < 12 && !q; i++) q = spot(at.x + Math.sin(a + Math.PI + i * .5) * 4, at.z + Math.cos(a + Math.PI + i * .5) * 4, at.y); if (q) put(q, Math.atan2(-(at.x - q.x), -(at.z - q.z))); else { S.mode = 'waiting'; S.t = 0; } } } }
      else { S.v = Math.max(0, S.v - 6 * dt); if (S.v > .1) go(dt, S.v); }
    },
    draw(dt, cam) { const on = S.mode !== 'gone' && Math.hypot(cam.x - p.x, cam.z - p.z) < 150; horse.root.visible = on; if (!on) return; const mx = cam.x - p.x, mz = cam.z - p.z; horse.draw(dt, { ...p, yaw: S.yaw }, S.v, { idle: S.mode === 'waiting' && S.t > 3, look: S.mode === 'waiting' ? clamp(wrap(Math.atan2(-mx, -mz) - S.yaw), -1, 1) : 0 }); },
    /** Where the rider sits; also blends from the ground while climbing up. */
    seat() { horse.seat(seat); const k = S.blend * S.blend * (3 - 2 * S.blend); if (k < 1) { seat.x = THREE.MathUtils.lerp(S.from.x, seat.x, k); seat.z = THREE.MathUtils.lerp(S.from.z, seat.z, k); seat.y = THREE.MathUtils.lerp(S.from.y + .86, seat.y, k) + Math.sin(k * Math.PI) * .22; } return seat; },
    dispose() { horse.dispose(); },
  }; return api;
}

// The horse: loads models/horse.glb (tools/horse.mjs) and moves it. Four hooves follow a walk, trot, canter or gallop; each leg is bent by
// inverse kinematics in the plane it swings in, so a hoof on the ground stays there. Nothing here knows about riders or wagons.
// ai_assisted: true, human_reviewed: true
import * as THREE from 'three';
import { getSmartGltfLoader } from '../../../../shared/models/rig-loader.js';
import { url } from './assets.mjs';

const TAU = Math.PI * 2, clamp = THREE.MathUtils.clamp, mix = THREE.MathUtils.lerp, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), smooth = (v, a = 0, b = 1) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
// v: speed in m/s, f: strides a second, duty: share of a stride a hoof is down, lift: metres, lag: when each hoof lands (left hind, left fore, right hind, right fore).
export const GAITS = [
  { id: 'walk', v: 1.7, f: .95, duty: .62, lift: .09, bob: .012, pitch: .010, neck: .06, lag: [0, .25, .5, .75] },
  { id: 'trot', v: 4.6, f: 1.62, duty: .40, lift: .17, bob: .038, pitch: .006, neck: .02, lag: [0, .5, .5, 0] },
  { id: 'canter', v: 8.2, f: 1.80, duty: .32, lift: .22, bob: .055, pitch: .070, neck: .10, lag: [0, .30, .28, .60] },
  { id: 'gallop', v: 13, f: 2.25, duty: .25, lift: .27, bob: .065, pitch: .085, neck: .30, lag: [0, .45, .13, .60] },
];
export const COATS = { bay: null, grey: { coat: [.300, .290, .280], points: [.075, .072, .072], hair: [.150, .146, .142] }, chestnut: { coat: [.330, .110, .034], points: [.230, .078, .030], hair: [.300, .128, .050] }, black: { coat: [.045, .038, .036], points: [.022, .019, .018], hair: [.020, .018, .018] } };
const BAY = { coat: [.250, .108, .042], points: [.030, .021, .017], hair: [.034, .024, .020] };            // as painted by tools/horse.mjs
const LEGS = [['L', 0], ['L', 1], ['R', 0], ['R', 1]], ang = (y, z) => Math.atan2(z, y);                    // [side, fore?] in the order of `lag`
let file = null; const bytes = () => file ??= fetch(url('models/horse.glb')).then(r => { if (!r.ok) throw Error('horse.glb ' + r.status); return r.arrayBuffer(); }).catch(e => { file = null; throw e; });

function recolour(g, to) { const c = g.attributes.color, k = g.attributes._kind; if (!c || !k || !to) return; for (let i = 0; i < c.count; i++) { const kind = k.getX(i); if (kind > .95 && kind < 4.5) continue; const from = kind >= 4.5 ? BAY.hair : BAY.coat.map((v, j) => mix(v, BAY.points[j], kind / .9)), goal = kind >= 4.5 ? to.hair : to.coat.map((v, j) => mix(v, to.points[j], kind / .9)), rgb = [c.getX(i), c.getY(i), c.getZ(i)]; if (rgb[2] > .35) continue; const s = (rgb[0] / from[0] + rgb[1] / from[1] + rgb[2] / from[2]) / 3; c.setXYZ(i, ...goal.map(v => Math.min(1, v * s))); } c.needsUpdate = true; }

/** tack: 'saddle' | 'harness' | null. ground(x, y, z) -> height under a point, or null for a level floor. */
export async function createHorse(scene, { coat = 'bay', tack = 'saddle', ground = null } = {}) {
  const loader = getSmartGltfLoader(), data = await bytes(), gltf = await new Promise((ok, no) => loader.parse(data.slice(0), '', ok, no)), root = new THREE.Group(), bones = {}; root.name = 'horse';
  gltf.scene.traverse(n => { if (n.isBone) { bones[n.name] = n; n.userData.rest = n.position.clone(); } if (n.isSkinnedMesh) { n.frustumCulled = false; n.receiveShadow = true; const name = n.material.name; if (name === 'coat') recolour(n.geometry, COATS[coat]); else n.userData.off = name !== tack; n.visible = !n.userData.off; n.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: name === 'coat' ? .62 : .74, metalness: 0, name }); } }); root.add(gltf.scene); scene.add(root);
  const at = n => { const v = new THREE.Vector3(); let b = bones[n]; while (b?.isBone) { v.add(b.userData.rest); b = b.parent; } return v; }, L = Object.fromEntries(['hips', 'chest', 'scapL', 'armL', 'foreL', 'hoofL', 'thighL', 'gaskL', 'cannL', 'hindL'].map(n => [n, at(n)])), d2 = (a, b) => [L[b].y - L[a].y, L[b].z - L[a].z], len = v => Math.hypot(...v);
  const F = { up: d2('armL', 'foreL'), low: d2('foreL', 'hoofL') }, Hn = { up: d2('thighL', 'gaskL'), mid: d2('gaskL', 'cannL'), low: d2('cannL', 'hindL') }; for (const o of [F, Hn]) for (const k in { ...o }) { o[k + 'L'] = len(o[k]); o[k + 'A'] = ang(...o[k]); }
  const S = { phase: Math.random(), v: 0, turn: 0, yaw: 0, lag: [...GAITS[0].lag], gait: GAITS[0], rest: 0, graze: 0, grazing: false, tilt: 0, roll: 0, t: Math.random() * 9, step: 0, look: 0 }, q = {};
  const set = (n, x, y = 0, z = 0) => bones[n].rotation.set(x, y, z, 'YXZ');
  // Joint between a and b with the bend on the side of +z. Returns the two directions as angles.
  function bend(ay, az, by, bz, l1, l2, least = 0) { const dy = by - ay, dz = bz - az, d = clamp(Math.hypot(dy, dz), Math.max(least, Math.abs(l1 - l2) + .01), l1 + l2 - .002), base = ang(dy, dz), a = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), k = Math.cos(base + a) * l1, one = [ay + k, az + Math.sin(base + a) * l1], two = [ay + Math.cos(base - a) * l1, az + Math.sin(base - a) * l1], j = one[1] > two[1] ? one : two, end = [ay + Math.cos(base) * d, az + Math.sin(base) * d]; return [ang(j[0] - ay, j[1] - az), ang(end[0] - j[0], end[1] - j[1])]; }
  const api = {
    root, bones, state: S, saddle: new THREE.Vector3(0, 1.545, -.02), get gait() { return S.gait.id; }, tack(k) { root.traverse(n => { if (n.isSkinnedMesh && n.material.name !== 'coat') n.visible = n.material.name === k; }); },
    /** at: { x, y, z, yaw } with yaw 0 = -z like the player; speed along the heading in m/s; `idle` lets the horse graze. */
    draw(dt, at, speed, { idle = false, look = 0 } = {}) {
      dt = Math.min(dt, .05); S.t += dt; S.v = damp(S.v, Math.abs(speed), 9, dt); const dy = dt ? Math.atan2(Math.sin(at.yaw - S.yaw), Math.cos(at.yaw - S.yaw)) / dt : 0; S.yaw = at.yaw; S.turn = damp(S.turn, clamp(dy, -3, 3), 7, dt); const v = S.v;
      const cut = [3.1, 6.3, 10.4], now = GAITS.indexOf(S.gait), want = cut.findIndex((c, i) => v < c + (now > i ? -.35 : .35)); S.gait = GAITS[want < 0 ? 3 : want]; const g = {}; { let i = 0; while (i < 2 && v > GAITS[i + 1].v) i++; const a = GAITS[i], b = GAITS[i + 1], k = clamp((v - a.v) / (b.v - a.v), 0, 1); for (const n of ['f', 'duty', 'lift', 'bob', 'pitch', 'neck']) g[n] = mix(a[n], b[n], k); }
      const go = smooth(v, .05, .9), slow = v < 1.7 ? mix(.55, 1, v / 1.7) : 1; g.f *= slow; S.phase = (S.phase + dt * g.f * (go > .02 ? 1 : 0)) % 1; for (let i = 0; i < 4; i++) { const e = S.gait.lag[i] - S.lag[i], w = e - Math.round(e); S.lag[i] += clamp(w, -dt * 1.6, dt * 1.6); }
      S.rest = idle && v < .1 ? S.rest + dt : 0; S.grazing = S.rest > 5 && Math.sin(S.t * .23) > -.35; S.graze = damp(S.graze, S.grazing ? 1 : 0, 1.6, dt);
      const reach = Math.min(.46, v * g.duty / g.f / 2) * go, once = S.gait.id === 'canter' || S.gait.id === 'gallop', wave = Math.cos(TAU * (once ? S.phase - .10 : 2 * S.phase - .10)), drop = -.018 - .062 * (reach / .46), bob = drop + g.bob * go * wave + .004 * Math.sin(S.t * 1.5) * (1 - go), pitch = once ? g.pitch * go * Math.sin(TAU * (S.phase - .02)) : 0;
      let slope = 0; if (ground) { const fx = -Math.sin(at.yaw), fz = -Math.cos(at.yaw), a = ground(at.x + fx * .75, at.y, at.z + fz * .75), b = ground(at.x - fx * .75, at.y, at.z - fz * .75); slope = clamp(Math.atan2(a - b, 1.5), -.5, .5); } S.tilt = damp(S.tilt, slope, 9, dt); S.roll = damp(S.roll, clamp(S.turn * v * .012, -.16, .16), 6, dt);
      root.position.set(at.x, at.y, at.z); root.rotation.set(-S.tilt, at.yaw + Math.PI, -S.roll, 'YXZ');
      const hips = bones.hips, R = hips.userData.rest; hips.position.set(R.x, R.y + bob, R.z); set('hips', pitch, 0, 0); const sway = S.turn * .05, nod = once ? -pitch * 1.6 : Math.sin(TAU * 2 * S.phase + .6) * .030 * go; set('spine', 0, sway); set('chest', 0, sway);
      set('neck1', g.neck * go + nod + S.graze * 1.16 + .02 * Math.sin(S.t * .9), S.turn * .10 + look * .4 * (1 - S.graze)); set('neck2', -.02 + S.graze * .82 + nod * .5, S.turn * .10 + look * .4 * (1 - S.graze)); set('head', -.10 * go * g.neck * 2 - S.graze * .92 + nod * .4 + (S.graze > .5 ? .05 * Math.sin(S.t * 5) : 0), look * .3); const air = smooth(v, 1.5, 11), flick = Math.sin(S.t * .7) > .82 ? Math.sin(S.t * 7) * .35 : Math.sin(S.t * 1.3) * .07; set('tail1', .12 + air * .62 + .05 * wave * go, 0, flick * .5); set('tail2', air * .30, 0, flick); set('tail3', -air * .22 + .06 * wave * go, 0, flick);
      const cp = Math.cos(pitch), sp = Math.sin(pitch), body = (y, z) => { const a = y - L.hips.y, b = z - L.hips.z; return [L.hips.y + bob + a * cp - b * sp, L.hips.z + a * sp + b * cp]; }; // where a point of the trunk is now
      LEGS.forEach(([side, fore], i) => { const p = ((S.phase - S.lag[i]) % 1 + 1) % 1, down = p < g.duty, s = down ? p / g.duty : (p - g.duty) / (1 - g.duty), e = s * s * (3 - 2 * s), z = down ? reach * (1 - 2 * s) : reach * (2 * e - 1), up = down ? 0 : g.lift * Math.sin(Math.PI * Math.pow(s, .85)) * go, fold = down ? 0 : Math.sin(Math.PI * Math.min(1, s * 1.15)) * go, late = down ? smooth(s, .72, 1) * go : (1 - smooth(s, 0, .3)) * go; if (i === 0 && down && !q.down) S.step++; if (i === 0) q.down = down;
        if (fore) { const slide = z * .30; bones['scap' + side].position.copy(bones['scap' + side].userData.rest).setZ(bones['scap' + side].userData.rest.z + slide); const [ay, az] = body(L.armL.y, L.armL.z + slide), ty = L.hoofL.y + up + late * .035, tz = L.hoofL.z + z - .02 * fold, [a, b] = bend(ay, az, ty, tz, F.upL, F.lowL); set('arm' + side, a - F.upA - pitch); set('fore' + side, b - F.lowA - (a - F.upA)); set('hoof' + side, late * .45 + fold * 1.15 - (b - F.lowA)); }
        else { const [ay, az] = body(L.thighL.y, L.thighL.z), ty = L.hindL.y + up * .66 + late * .045, tz = L.hindL.z + z, lean = Hn.low[1] + .52 * z - .19 * fold, cy = -Math.sqrt(Math.max(.05, Hn.lowL ** 2 - lean ** 2)), hy = ty - cy, hz = tz - lean, [a, b] = bend(ay, az, hy, hz, Hn.upL, Hn.midL, .47), c = ang(cy, lean); set('thigh' + side, a - Hn.upA - pitch); set('gask' + side, b - Hn.midA - (a - Hn.upA)); set('cann' + side, c - Hn.lowA - (b - Hn.midA)); set('hind' + side, late * .5 + fold * .95 - (c - Hn.lowA)); } });
      root.updateMatrixWorld(true);
    },
    /** World position of a point on the back, for the rider. */
    seat(out, lift = 0, back = 0) { out.set(0, api.saddle.y + lift - 1.34, api.saddle.z - back - bones.spine.userData.rest.z - bones.hips.userData.rest.z); return bones.spine.localToWorld(out); },
    dispose() { root.removeFromParent(); root.traverse(n => { if (n.isMesh) { n.geometry.dispose(); n.material.dispose(); } }); },
  };
  api.draw(.001, { x: 0, y: 0, z: 0, yaw: 0 }, 0); return api;
}

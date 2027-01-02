// The playable heroes. Models, gait, poses and sword skills are the ones floor 24 made and floor 85 already reuses; this file only
// drives them from this floor's player: walking, attack chains, skills, dodging, guarding and being hit.
// ai_assisted: true, human_reviewed: false
import * as THREE from 'three';
import { halve } from './people.mjs';
import { createShared, free as release, loadWeapon } from './wardrobe.mjs';
import { getSmartGltfLoader } from '../../../../shared/models/rig-loader.js';
import { paintExpression } from '../../../../shared/avatar/expression.js';
import { heroes as fighters } from '../../../floor-024/combat-data.js';
import { gaits, createGait } from '../../../floor-024/gait.js';
import { createPoser } from '../../../floor-024/poses.js';
import { begin, lengthOf, limbAt, place, poseAt } from '../../../floor-024/moves.js';
import { guardAt } from '../../../floor-024/weapons.js';
import * as kirito from '../../../floor-024/kirito.js';
import * as asuna from '../../../floor-024/asuna.js';
import * as yuuki from '../../../floor-024/yuuki.js';

const DIR = new URL('../../../floor-024/', import.meta.url).href;
export const ROSTER = [
  { id: 'kirito', zh: '桐人', en: 'Kirito', mod: kirito, letter: 'K', arms: 'arms.glb' },
  { id: 'asuna', zh: '亞絲娜', en: 'Asuna', mod: asuna, letter: 'A', arms: 'arms.glb' },
  { id: 'yuuki', zh: '有紀', en: 'Yuuki', mod: yuuki, letter: 'Y', arms: 'arms_yuuki.glb' },
];
yuuki.enlist(fighters, gaits); kirito.refit(gaits); asuna.refit(gaits);
// Dual wielding stays closed on this floor (floors/floor-074/README.md section 5), so those skills are left out. Developer mode opens it for a trial.
export const LAB = { dual: false };
export const skillsOf = (hero, slot) => fighters[hero].skills.filter(s => s.slot === slot && (!s.dual || LAB.dual) && !s.guard);
export const skillOf = (hero, id) => fighters[hero].skills.find(s => s.id === id);
export const PACE = { walk: 3.2, run: 6.4 };                       // same speeds as PLAYER in physics.mjs
const STEP = 60, each = (v, i) => Array.isArray(v) ? v[Math.min(i, v.length - 1)] : v;
const NEUTRAL = { turn: 0, flip: 0, rise: 0 }, HANG = { hand: [.1, .27, .92], blade: [.2, .1, -1] };
// Sitting: on the horse the feet hang in the stirrups, on a bench they stand in front of the seat. Feet are [forward, up, right, pitch, toes out, bend] from standing.
const SIT = {
  horse: { right: [.13, .13, .20, -12, 16, 0], left: [.13, .13, -.20, -12, -16, 0], arms: { swing: 30, bend: 50, out: 5, curl: 62 }, lean: 6, drop: .785 },
  glide: { right: [-.30, .10, .10, 42, 6, 0], left: [-.36, .16, -.10, 48, -6, 0], arms: { swing: -18, bend: 14, out: 58, curl: 20 }, lean: 10, drop: 0, tilt: -.62 },
  bench: { right: [.40, .29, .05, 0, 8, 0], left: [.43, .29, -.05, 0, -8, 0], arms: { swing: 20, bend: 60, out: 7, curl: 26 }, lean: -3, drop: .755 },
};
const longRun = g => ({ ...g, run: { ...g.run, step: g.run.step * 1.1, duty: g.run.duty / 1.1 } });

// A scabbard that is shorter than its blade shows only the hilt: everything past `shown` along the blade is dropped.
function hilted() { const shown = { value: 9 }; return { shown, of(source) { const m = source.clone(); m.onBeforeCompile = s => { s.uniforms.shown = shown; s.vertexShader = 'varying float along;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nalong = position.y;'); s.fragmentShader = 'varying float along; uniform float shown;\n' + s.fragmentShader.replace('#include <color_fragment>', 'if (along > shown) discard;\n#include <color_fragment>\ndiffuseColor.a = 1.;'); }; m.customProgramCacheKey = () => 'f074-hilt'; return m; } }; }

async function loadHero(entry, low) {
  const loader = getSmartGltfLoader(), [{ scene: model }, { scene: kit }] = await Promise.all([loader.loadAsync(`${DIR}hero_${entry.id}${low ? '_low' : ''}.glb`), loader.loadAsync(DIR + entry.arms)]);
  const group = new THREE.Group(), holder = new THREE.Group(), spec = fighters[entry.id]; let face = null, blink = 2, mood = null;
  model.traverse(n => { if (n.isSkinnedMesh) { n.frustumCulled = false; n.castShadow = false; n.receiveShadow = true; for (const k of ['normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap']) if (n.material[k] && n.material[k] !== n.material.map) halve(n.material[k]); if (n.morphTargetDictionary) face = n; } });
  group.add(model); group.rotation.y = -Math.PI; holder.add(group);
  const body = { group, model, rig: { ...entry.mod.rig, knee: new THREE.Vector3(1, 0, 0) }, face, hasSkin: true, updatePose({ time = 0 }) { if (!face) return; if (time > blink + .16) blink = time + 2.4 + 2.8 * Math.random(); paintExpression(face, { ...mood, blink: Math.sin(Math.PI * THREE.MathUtils.clamp((time - blink) / .16, 0, 1)) }); } };
  const poser = createPoser(body, spec, gaits[entry.id]); if (face && entry.mod.lift && entry.mod.warmSkin) entry.mod.warmSkin(face.material, entry.mod.lift);
  const part = name => { const src = kit.getObjectByName(name + entry.letter); if (!src) return null; const m = new THREE.Mesh(src.geometry, name === 'Sword_' ? blade.of(src.material) : src.material); m.receiveShadow = true; m.userData.noLook = true; return m; }, blade = hilted();
  const sword = part('Sword_'), scabbard = part('Scabbard_'); if (scabbard && !poser.rig?.sheath?.short) poser.sheath.add(scabbard);
  const gait = createGait(longRun(gaits[entry.id]));
  const h = { entry, holder, body, spec, poser, sword, scabbard, gait, drawn: false, sheathed: spec.arms?.sheathed ?? guardAt, set mood(m) { mood = m; } };
  h.hold = on => { h.drawn = on; const other = [poser.grip, poser.sheath].flatMap(o => o.children).find(o => o.userData.free); if (other) { (on ? poser.grip : poser.sheath).add(other); other.position.y = on ? 0 : h.sheathed; other.rotation.z = on ? 0 : Math.PI; } if (!sword) return; (on ? poser.grip : poser.sheath).add(sword); sword.position.set(0, on ? 0 : h.sheathed, 0); sword.rotation.z = on ? 0 : Math.PI; blade.shown.value = !on && poser.rig?.sheath?.short ? guardAt : 9; }; h.hold(false); return h;
}

export async function createHero(scene, { low = false, prefer = 'kirito' } = {}) {
  const cache = new Map(), root = new THREE.Group(); root.name = 'hero'; scene.add(root); let cur = null, want = null;
  let body = 'a', shared = null, weapon = 'own', made = null, twin = null, seated = null, bodyTurn = 0; const trial = { get body() { return body; }, get weapon() { return weapon; } };
  const get = e => { let p = cache.get(e.id); if (!p) { p = loadHero(e, low); cache.set(e.id, p); p.catch(() => cache.delete(e.id)); } return p; };
  // Everything a fight needs to know: what is being done, since when, and which way.
  const act = { kind: 'idle', move: null, raw: null, t: 0, chain: 0, buffer: null, freeze: 0, moved: 0, serial: 0, guard: 0, dodge: 0, dodgeDir: 0, safe: 0 };
  let face = 0, armed = 0, still = 9, last = null, time = 0, push = 0, paced = 0;
  const ready = () => ({ ...cur.spec.ready });
  const poseNow = () => act.move ? poseAt(act.move, act.t) : ready();
  // The textures of a hero who is not on the field leave the GPU; three.js sends them again when needed.
  const rest = h => h.holder.traverse(n => { if (n.isSkinnedMesh) for (const k of ['map', 'normalMap', 'emissiveMap', 'roughnessMap', 'metalnessMap', 'aoMap']) n.material[k]?.dispose(); });
  async function use(id) { const e = ROSTER.find(r => r.id === id) ?? ROSTER[0]; want = e.id; const h = await get(e); if (want !== e.id || cur === h) return cur; if (cur) { cur.holder.removeFromParent(); rest(cur); } root.add(h.holder); cur = h; dress(); api?.onuse?.(h); act.move = null; act.kind = 'idle'; act.chain = 0; last = null; h.gait.reset({ x: root.position.x, y: root.position.y, z: root.position.z, yaw: face - Math.PI / 2, mode: 'walk', vx: 0, vz: 0 }); return h; }
  // What is tried on: another body, another weapon, a second sword. Only Kirito has them; the others keep their own.
  function dress() { const mine = cur.entry.id === 'kirito'; cur.holder.visible = !(mine && body === 'c' && shared); if (shared) shared.root.visible = !cur.holder.visible; if (cur.sword) cur.sword.visible = !(mine && made); if (made) { made.visible = mine; if (mine) { cur.poser.sheath.add(made); cur.hold(cur.drawn); } } if (twin) { twin.visible = false; if (mine) cur.poser.offGrip.add(twin); } }
  let api = null; await use(prefer);
  function start(raw, kind) { const from = poseNow(); act.move = begin(raw, from); act.raw = raw; act.kind = kind; act.t = 0; act.moved = 0; act.serial++; act.guard = 0; still = 0; armed = 1; cur.hold(true); }
  const free = () => !act.move || act.t >= act.move.windup + act.move.active + act.move.recover * .35 && !act.raw.fixed;
  function sit(dt, r) {
    const S = SIT[r.kind], b = r.kind === 'horse' ? Math.min(1, r.speed / 12) : 0; seated = r.kind; still = 9; armed = Math.max(0, armed - dt * 9); if (cur.drawn && armed < .45) cur.hold(false); if (twin) twin.visible = false; face = r.yaw; root.position.set(r.seat.x, r.seat.y - S.drop + b * .05 + (r.lift ?? 0), r.seat.z); root.rotation.set((S.tilt ?? 0) * (r.open ?? 1), r.yaw, (r.kind === 'glide' ? r.bank ?? 0 : 0), 'YXZ');
    if (api.shared) { root.position.y = r.kind === 'glide' ? r.seat.y : r.seat.y - .50; api.shared.draw(dt, { act, speed: 0, grounded: r.kind !== 'glide', armed: false, dual: false, sit: r.kind !== 'glide' }); return; }
    const breath = Math.sin(time * 1.8) * .5, foot = f => [f[0] - b * .10, f[1] + b * .03, ...f.slice(2)], arm = { ...S.arms, swing: S.arms.swing + b * 12 }; cur.poser.tumble(NEUTRAL); cur.poser.apply({ right: foot(S.right), left: foot(S.left), hips: [-b * .06, 0, 0], yaw: 0, tilt: 0, twist: 0, lean: S.lean + b * 24 + breath, bank: (r.bank ?? 0) * 30, nod: -b * 20, flow: -b * .5, arms: { right: arm, left: arm }, ...HANG }, 0, Math.max(dt, 1e-3), true); cur.body.updatePose({ time });
  }
  api = {
    root, act, use, trial, onuse: null, get current() { return cur; }, get shared() { return body === 'c' && cur.entry.id === 'kirito' ? shared : null; },
    // Only the last body asked for is put on; one that finishes loading too late is given back.
    async setBody(id) { const turn = ++bodyTurn; if (id === 'c' && !shared) { const held = weapon, s = await createShared({ weapon }); if (turn === bodyTurn && weapon !== held) await s.equip(weapon); if (turn !== bodyTurn) { s.dispose(); return; } root.add(s.root); shared = s; } else if (id !== 'c' && shared) { shared.dispose(); shared = null; } body = id; dress(); api.onuse?.(cur); },
    async setWeapon(id) { weapon = id; const m = id === 'own' ? null : await loadWeapon(id); if (weapon !== id) { m?.userData.free(); return; } if (made) { made.removeFromParent(); made.userData.free(); } made = m; await shared?.equip(id); dress(); },
    async setDual(on) { LAB.dual = on; if (on && !twin) { const k = await getSmartGltfLoader().loadAsync(DIR + 'arms.glb'), s = k.scene.getObjectByName('Sword_K2') ?? k.scene.getObjectByName('Sword_K'); twin = new THREE.Mesh(s.geometry, s.material); twin.receiveShadow = true; } dress(); }, get id() { return cur.entry.id; }, get spec() { return cur.spec; }, get entry() { return cur.entry; }, get face() { return face; }, set face(v) { face = v; }, get busy() { return !!act.move || act.dodge > 0; }, get fighting() { return still < 5; }, rouse() { still = Math.min(still, 1); }, set mood(m) { cur.mood = m; },
    party: () => ROSTER.map((r, i) => ({ slot: i + 1, id: r.id, name: r.zh, active: r.id === cur.entry.id })),
    skills: slot => skillsOf(cur.entry.id, slot),
    // An attack pressed too early waits for the current one to open up.
    attack() { if (act.dodge > 0) return false; if (act.kind === 'attack' && act.move && !free()) { act.buffer = 'attack'; return 'later'; } if (act.move && !free()) return false; const loop = cur.spec.moves; if (act.kind !== 'attack' || !act.move) { act.chain = act.raw?.then !== undefined && act.move ? act.raw.then : 0; } else act.chain = (act.chain + 1) % loop.length; start(loop[act.chain], 'attack'); return true; },
    cast(raw) { if (act.dodge > 0 || act.move && !free() && act.kind !== 'attack') return false; if (act.move && act.kind === 'attack' && act.t < act.move.windup) return false; start(raw, 'skill'); act.buffer = null; return true; },
    dodge(dir) { if (act.dodge > 0 || act.raw?.fixed && act.move) return false; act.move = null; act.kind = 'dodge'; act.dodge = .34; act.dodgeDir = dir; act.safe = .3; act.buffer = null; act.guard = 0; return true; },
    guard(on) { if (!on) { act.guard = 0; return; } if (act.move && !free() || act.dodge > 0) return; act.move = null; act.kind = 'guard'; if (!act.guard) act.guard = 1e-6; still = 0; armed = 1; cur.hold(true); },
    flinch() { if (act.raw?.fixed && act.move) return; act.buffer = null; act.guard = 0; act.dodge = 0; start({ windup: 5, active: 0, recover: 17, path: cur.spec.flinch, hits: [] }, 'flinch'); act.kind = 'flinch'; },
    stop(n) { act.freeze = Math.max(act.freeze, n); }, calm() { act.move = null; act.kind = 'idle'; act.buffer = null; act.guard = 0; act.dodge = 0; still = 9; },
    // Blade (or fist, foot) in world space at step t.
    limb(t, i = 0) { const by = each(act.raw?.by, i) ?? 'right'; return limbAt(cur.spec, act.move, t, by).map(p => place([root.position.x, root.position.y, root.position.z], face - Math.PI / 2, p)); },
    windows() { return act.move ? act.raw.hits ?? [] : []; },
    // Steps the action. Returns how far the body wants to go forward this frame, in metres.
    tick(dt) { let go = 0; if (act.safe > 0) act.safe -= dt; if (act.dodge > 0) { act.dodge -= dt; if (act.dodge <= 0) { act.kind = 'idle'; still = Math.min(still, 3); } } if (act.guard) { act.guard += dt * STEP; still = 0; } if (act.move) { let n = dt * STEP; if (act.freeze > 0) { const f = Math.min(act.freeze, n); act.freeze -= f; n -= f; } const a = act.t; act.t += n; const adv = (poseAt(act.move, act.t).step ?? 0) + dashed(act.raw, act.t) - (poseAt(act.move, a).step ?? 0) - dashed(act.raw, a); go = adv; act.moved += adv; still = 0; if (act.buffer && free()) { act.buffer = null; api.attack(); } else if (act.t >= lengthOf(act.move)) { act.move = null; act.kind = 'idle'; act.buffer = null; } } else still += dt; return go; },
    /** ride: { seat, yaw, kind: 'horse' | 'bench', speed, lift } while sitting on something. */
    draw(dt, p, v, now, { grounded = true, visible = true, ride = null } = {}) {
      time = now; root.visible = visible; if (ride) { sit(dt, ride); return; } if (seated) { seated = null; root.rotation.set(0, face, 0); last = null; cur.gait.reset({ x: p.x, y: p.y, z: p.z, yaw: face - Math.PI / 2, mode: 'walk', vx: 0, vz: 0 }); } root.position.set(p.x, p.y, p.z); root.rotation.y = face; if (dt <= 0) dt = 1e-3; const speed = Math.hypot(v.x, v.z), hands = act.move || act.guard || still < 3.2 && speed < 4.6; armed += ((hands ? 1 : 0) - armed) * Math.min(1, dt * 9); if (cur.drawn !== armed > .45) cur.hold(armed > .45);
      const mode = act.dodge > 0 ? 'dodge' : act.move || act.guard || still < 3.2 && speed < 4.6 ? 'combat' : speed > 4.2 ? 'run' : 'walk', top = mode === 'run' ? PACE.run : PACE.walk, b = { x: p.x, y: p.y, z: p.z, yaw: face - Math.PI / 2 }, from = last ?? b, gone = Math.hypot(b.x - from.x, b.z - from.z), n = gone < 3 ? Math.ceil(gone / .25) || 1 : 1; last = b;
      for (let i = 1; i <= n; i++) { const k = i / n - 1; cur.gait.step({ ...b, x: b.x + (b.x - from.x) * k, y: b.y + (b.y - from.y) * k, z: b.z + (b.z - from.z) * k, vx: v.x, vz: v.z, mode, top }, dt / n); }
      // Weight: the body leans into a start and back against a stop, and sinks a little while it brakes.
      push += (THREE.MathUtils.clamp((speed - paced) / dt, -30, 30) - push) * (1 - Math.exp(-dt * 11)); paced = speed; const free = !act.move && !act.guard && act.dodge <= 0, heave = free ? THREE.MathUtils.clamp(push * .42, -12, 8) : 0, sink = free ? THREE.MathUtils.clamp(-push * .0028, 0, .065) : 0;
      const stance = cur.gait.pose(); let s = null; if (act.move) s = poseAt(act.move, act.t); else if (act.guard) { act.block ??= {}; const g = act.block[cur.entry.id] ??= begin({ windup: 8, active: 0, recover: 1, path: guardPath(cur.spec) }, ready()); s = poseAt(g, act.guard); } else if (armed > .02) s = { ...ready(), hips: stance.hips };
      const air = grounded ? 0 : .06; const two = LAB.dual && cur.entry.id === 'kirito' && armed > .45; if (twin) twin.visible = two && !api.shared; if (api.shared) { api.shared.draw(dt, { act, speed, grounded, armed: armed > .45, dual: two }); return; } cur.poser.tumble(s && (s.turn || s.flip || s.rise) ? s : NEUTRAL); const q = s ?? { ...HANG, twist: 0, lean: 0, hips: stance.hips };
      const own = act.move || act.guard; const pair = two ? s?.off ? { off: Math.max(s.off, .9), offHand: s.offHand, offBlade: s.offBlade } : { off: .95, offHand: [q.hand[0] - .06, -Math.abs(q.hand[1]) - .06, q.hand[2] - .04], offBlade: [q.blade[0], -Math.abs(q.blade[1]) - .1, q.blade[2]] } : s?.off ? { off: s.off, offHand: s.offHand, offBlade: s.offBlade } : {};
      cur.poser.apply({ ...stance, ...pair, hand: q.hand, blade: q.blade, twist: own ? q.twist : stance.twist, lean: own ? q.lean : stance.lean + heave, hips: own ? [q.hips?.[0] ?? stance.hips[0], q.hips?.[1] ?? stance.hips[1], stance.hips[2]] : [stance.hips[0], stance.hips[1] - air - sink, stance.hips[2]] }, own ? 1 : armed > .98 ? 1 : armed < .02 ? 0 : armed, dt, !act.move); cur.body.updatePose({ time });
    },
    preload() { for (const r of ROSTER) get(r).catch(e => console.warn('hero', r.id, e)); },
    dispose() { bodyTurn++; weapon = null; root.removeFromParent(); shared?.dispose(); shared = null; if (made) { made.removeFromParent(); made.userData.free(); made = null; } if (twin) { twin.removeFromParent(); release(twin); twin = null; } },
  }; return api;
}
// Dash skills cross their distance between the wind-up and the end of the first blow.
function dashed(raw, t) { if (!raw?.dash) return 0; const a = raw.windup, b = raw.hits[0][1], k = THREE.MathUtils.clamp((t - a) / (b - a), 0, 1); return raw.dash * k * k * (3 - 2 * k); }
const guardPath = spec => spec.block?.path ?? (Array.isArray(spec.block) ? spec.block : [{ at: 6, twist: 14, lean: 4, hand: [.36, .02, 1.28], blade: [.12, -.72, .68] }, { at: 9, twist: 14, lean: 4, hand: [.36, .02, 1.28], blade: [.12, -.72, .68] }]);
export { each, lengthOf };

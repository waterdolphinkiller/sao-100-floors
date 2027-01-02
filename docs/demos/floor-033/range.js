// 投擲場的兩項比賽：《飛刃快手賽》45 秒打靶，《正午拔刃》跟警長比誰先出手。
// 只用投擲刃。風會把刃吹偏，風向與街上的旗子、風袋一致。ai_assisted: true，human_reviewed: false。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RANGE } from './data.js';
import { ROWS } from './yard.js';
import { PAL, draw } from './stage.js';

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, smooth = THREE.MathUtils.smoothstep, rnd = (a, b) => a + Math.random() * (b - a);
export const SCORE = { time: 45, gap: .38, speed: 27, drift: .7, medals: [1800, 3200, 5000], bottle: 60, plate: 80, bull: [120, 80, 50], scorpion: 150, wasp: 260, bird: -200 };
/** 出手到命中的時間與被風吹偏的距離 */
export const flight = (d, wind) => { const T = d / SCORE.speed; return { T, off: .5 * wind * SCORE.drift * T * T }; };

/** 靶場上會動的東西；平常也擺著，走過去就看得到 */
export function createTargets({ scene, world, pools }) {
  const { lit, signs, mats, kit } = world, G = signs.geo, group = new THREE.Group(); group.name = 'targets'; scene.add(group);
  // 靶面：從招牌圖集取一格，裁成圓形或盾形
  const face = (n, pts) => { const q = G[n].attributes.uv, u = [Math.min(q.getX(0), q.getX(1)), Math.max(q.getX(0), q.getX(1))], w = [Math.min(q.getY(0), q.getY(2)), Math.max(q.getY(0), q.getY(2))], g = new THREE.ShapeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(...p)))), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, lerp(u[0], u[1], p.getX(i) + .5), lerp(w[0], w[1], p.getY(i) + .5)); for (const k in G[n].attributes) if (!g.attributes[k]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(p.count * G[n].attributes[k].itemSize).fill(1), G[n].attributes[k].itemSize)); return g.rotateY(Math.PI / 2); };
  const round = Array.from({ length: 28 }, (_, i) => { const a = i / 28 * 6.2832; return [Math.cos(a) * .5, Math.sin(a) * .5]; }), shield = [[-.5, .34], [-.34, .5], [.34, .5], [.5, .34], [.5, -.26], [.3, -.5], [-.3, -.5], [-.5, -.26]];
  const F = { bull: face('bull', round), plate: face('plate', round), scorpion: face('scorpion', shield), wasp: face('wasp', shield), bird: face('bird', shield) }, slab = (r, seg, c) => lit(new THREE.CylinderGeometry(r, r, .055, seg).rotateZ(Math.PI / 2).translate(-.034, 0, 0), c), back = { round: slab(.505, 24, 0x7a5434), shield: lit(new THREE.ExtrudeGeometry(new THREE.Shape(shield.map(p => new THREE.Vector2(p[0] * 1.02, p[1] * 1.02))), { depth: .05, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-.056, 0, 0), 0x7a5434) };
  const mesh = (geo, mat, parent) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  const board = (size, kind) => { const n = new THREE.Group(); n.scale.setScalar(size); const f = mesh(F[kind], mats.sign, n), b = mesh(kind === 'bull' || kind === 'plate' ? back.round : back.shield, mats.mover, n); f.position.x = .002; return { n, f, b }; };
  const post = lit(new THREE.BoxGeometry(.05, .62, .07).translate(-.06, -.62, 0), 0x6a4a30), bottleC = [0x3f6a44, 0x9a5a1e, 0xb8c8c0, 0x3a6a80, 0x8a2e22, 0x3f6a44];
  const T = { group, bottles: [], plates: [], pit: [], wasp: null, all: [] };
  for (let i = 0; i < 6; i++) { const n = new THREE.Group(), g = kit.lathe(kit.BOTTLE, 12); mesh(lit(g, bottleC[i], .45), mats.plain, n); n.scale.setScalar(1.55); group.add(n); const o = { type: 'bottle', n, r: .13, home: v3(ROWS.rail.x, ROWS.rail.y, lerp(ROWS.rail.z0 + .4, ROWS.rail.z1 - .4, i / 5)), c: bottleC[i], up: true, t: 0, hy: .22 }; n.position.copy(o.home); T.bottles.push(o); }
  for (const z of ROWS.plates.z) { const pivot = new THREE.Group(); pivot.position.set(ROWS.plates.x, ROWS.plates.y - .03, z); group.add(pivot); const b = board(.74, 'plate'); b.n.position.y = -.98; pivot.add(b.n); for (const k of [-1, 1]) { const c = mesh(lit(new THREE.CylinderGeometry(.009, .009, .66, 5).translate(0, -.33, 0), 0x6a5a50), mats.mover, pivot); c.position.z = k * .2; c.rotation.x = k * .1; } T.plates.push({ type: 'plate', n: pivot, r: .37, a: 0, w: 0, side: 0, sw: 0, z, up: true, t: 0 }); }
  for (const z of ROWS.pit.z) { const n = new THREE.Group(); n.position.set(ROWS.pit.x, ROWS.pit.y, z); group.add(n); const kinds = {}; for (const k of ['bull', 'scorpion', 'bird']) { const b = board(k === 'bull' ? .86 : .82, k); b.n.position.y = .62; n.add(b.n); kinds[k] = b; } mesh(post, mats.mover, n).position.y = .5; T.pit.push({ type: 'pit', n, kinds, kind: 'bull', r: .42, z, up: false, k: 0, t: 0, hold: 0, fall: 0 }); }
  { const b = board(.8, 'wasp'), n = new THREE.Group(); n.add(b.n); group.add(n); const hook = mesh(lit(new THREE.CylinderGeometry(.012, .012, .45, 5).translate(0, .6, 0), 0x6a5a50), mats.mover, n); T.wasp = { type: 'wasp', n, r: .42, up: false, u: -1, z: 0, hook }; n.position.set(ROWS.wire.x, ROWS.wire.y, ROWS.wire.z0); }
  // 投擲刃與風袋
  const bg = lit(mergeGeometries([new THREE.ConeGeometry(.05, .3, 4).rotateY(Math.PI / 4).scale(1, 1, .24).translate(0, .2, 0), new THREE.CylinderGeometry(.013, .016, .17, 7).translate(0, -.03, 0), new THREE.TorusGeometry(.028, .008, 5, 10).translate(0, -.14, 0)].map(g => { const q = g.index ? g.toNonIndexed() : g; return q; })), 0xd6dce0, .2); T.blade = bg; T.blades = Array.from({ length: 7 }, () => { const n = mesh(bg, mats.plain, group); n.visible = false; return { n, live: false, stick: 0 }; });
  const sock = [], C = [0xc0503c, 0xf0e4c8, 0xc0503c, 0xf0e4c8, 0xc0503c]; let par = new THREE.Group(); par.position.set(RANGE.x + .3, 4.55, RANGE.z - 4.75); group.add(par); for (let i = 0; i < 5; i++) { const s = new THREE.Group(); s.position.z = i ? .34 : 0; const r0 = .17 - i * .022; mesh(lit(new THREE.CylinderGeometry(r0 - .022, r0, .35, 9, 1, true).rotateX(Math.PI / 2).translate(0, 0, .17), C[i]), mats.mover, s); par.add(s); par = s; sock.push(s); }
  T.all = [...T.bottles, ...T.plates, ...T.pit, T.wasp];
  T.show = (o, k) => { o.kind = k; for (const n in o.kinds) o.kinds[n].n.visible = n === k; };
  T.center = (o, out) => { if (o.type === 'bottle') return out.copy(o.n.position).setY(o.n.position.y + .22); if (o.type === 'plate') return out.set(0, -.98, 0).applyEuler(o.n.rotation).add(o.n.position); if (o.type === 'pit') return out.set(0, .62, 0).applyEuler(o.n.rotation).add(o.n.position); return out.copy(o.n.position); };
  /** 靶子自己的動作：板子翻起、懸板擺盪、風袋迎風 */
  T.update = (dt, t) => {
    const w = world.wind.v, g = clamp(Math.abs(w) / 3.4 + world.storm.v, 0, 1); sock.forEach((s, i) => { if (!i) s.rotation.set(lerp(1.35, .08, g) + Math.sin(t * 3.1) * .05, w >= 0 ? 0 : Math.PI, 0, 'YXZ'); else s.rotation.x = lerp(.05, -.02, g) + Math.sin(t * (4 + g * 5) - i * .8) * (.05 + g * .05); });
    for (const p of T.plates) { p.w += (-p.a * 9.2 - p.w * .55 + w * .05) * dt; p.a += p.w * dt; p.sw += (-p.side * 26 - p.sw * 1.3) * dt; p.side += p.sw * dt; p.n.rotation.set(Math.sin(t * .9 + p.z) * .02 + w * .012, p.side, p.a, 'YXZ'); }
    for (const p of T.pit) { p.k += clamp((p.up ? 1 : 0) - p.k, -dt * 5, dt * 6.5); const e = p.k < 1 ? p.k * p.k * (3 - 2 * p.k) : 1, wob = p.up && p.k >= 1 ? Math.exp(-(p.t += dt) * 7) * Math.sin(p.t * 34) * .06 : ((p.t = 0), 0); p.n.rotation.z = lerp(1.62, 0, e) + wob; p.n.visible = p.k > .01; }
    if (T.wasp.u >= 0) { T.wasp.u += dt / T.wasp.dur; const u = T.wasp.u; T.wasp.n.visible = true; T.wasp.n.position.set(ROWS.wire.x, ROWS.wire.y - .3 + Math.sin(u * 19) * .07, lerp(T.wasp.dir > 0 ? ROWS.wire.z0 : ROWS.wire.z1, T.wasp.dir > 0 ? ROWS.wire.z1 : ROWS.wire.z0, u)); T.wasp.n.rotation.x = Math.sin(u * 23) * .16; if (T.wasp.fall) { T.wasp.fall += dt; T.wasp.n.rotation.z = T.wasp.fall * 6; if (T.wasp.fall > .5) T.wasp.u = -1; } if (u > 1) { T.wasp.u = -1; T.wasp.up = false; } } else T.wasp.n.visible = false;
    for (const b of T.bottles) if (!b.up && b.back && (b.back -= dt) <= 0) { b.up = true; b.back = 0; b.n.visible = true; b.pop = 0; } else if (b.up && b.pop < .3) { b.pop += dt; b.n.position.y = b.home.y + Math.max(0, .3 - b.pop) * .8; }
    for (const b of T.blades) if (b.stick > 0 && (b.stick -= dt) <= 0) { b.n.visible = false; if (b.n.parent !== group) group.add(b.n); }
  };
  T.reset = () => { for (const b of T.bottles) { b.up = true; b.back = 0; b.n.visible = true; b.n.position.copy(b.home); b.pop = 1; } for (const p of T.pit) { p.up = false; } T.wasp.u = -1; T.wasp.up = false; T.wasp.fall = 0; for (const b of T.blades) { b.live = false; b.stick = 0; b.n.visible = false; if (b.n.parent !== group) group.add(b.n); } };
  for (const p of T.pit) T.show(p, 'bull'); T.update(0, 0); pools.adopt(group, { near: 26, max: 120 }); T.reset(); return T;
}

const V = v3(), W = v3(), ray = new THREE.Ray();
/** 兩項比賽共用：出手、飛行、命中 */
function thrower(C, T) {
  const { reach, sound, vfx, world } = C, st = { k: 2, cool: 0, side: -1, armed: true }, UP = v3(0, 1, 0), hand = v3(), held = new THREE.Mesh(T.blade, world.mats.plain); held.position.set(.012, .03, .006); held.castShadow = true; reach.hand(-1).add(held); // 手上那把刃：出手後空手，回到胸前時已拿起下一把
  return { st, drop() { held.removeFromParent(); },
    pose(dt, aim) { held.visible = st.armed ? st.k < 1 || st.k > 1.75 : st.k > .5 && st.k < 1; const P = C.P.pos, f = v3(Math.sin(C.P.yaw), 0, Math.cos(C.P.yaw)), r = v3(-f.z, 0, f.x); st.k = Math.min(2, st.k + dt * (st.k < 1 ? 12 : 4.2)); const a = clamp(st.k, 0, 1), b = clamp(st.k - 1, 0, 1), rest = 1 - smooth(b, .55, 1), at = (fw, sd, y) => V.copy(P).addScaledVector(f, fw).addScaledVector(r, sd).setY(P.y + y); // 收肘、甩出、收回胸前
      const p = st.k < 1 ? at(lerp(.24, -.06, a), .3, lerp(1.34, 1.72, a)) : at(lerp(-.06, .56, smooth(b, 0, .3)) * rest + .24 * (1 - rest), lerp(.3, .12, b) * rest + .28 * (1 - rest), lerp(1.72, 1.36, smooth(b, 0, .4))); hand.copy(p); const fing = st.k < 1 ? v3().copy(f).multiplyScalar(lerp(1, -.2, a)).setY(lerp(.3, 1, a)) : v3().copy(f).setY(lerp(.9, .05, smooth(b, 0, .3)));
      reach.to(-1, p, fing, v3().copy(r).multiplyScalar(-.3).add(UP), v3(-.9, -.4, -.35)); reach.to(1, at(.27, -.13, 1.1).clone(), v3().copy(f).addScaledVector(r, .8), UP, v3(.6, -.7, -.2)); const dy = aim ? Math.atan2(aim.y - P.y - 1.6, 14) : 0; reach.look(-dy * .7 + .03, 0, st.k > 1 ? .1 * rest : -.04); return hand; },
    from: hand,
    throw(p0, aim, by = 'me') { const b = T.blades.find(q => !q.live && q.stick <= 0) || T.blades.reduce((m, q) => (q.live ? m : !m || q.stick < m.stick ? q : m), null); if (!b) return null; T.group.add(b.n); b.live = true; b.stick = 0; b.t = 0; b.by = by; b.p = p0.clone(); b.d = v3().subVectors(aim, p0); const l = b.d.length(); b.d.divideScalar(l); b.lift = flight(l, 0).T * 4.9; b.n.visible = true; b.last = p0.clone(); sound.play('throw'); return b; },
    /** 逐格推進；hit(b, 靶, 離中心的比例, 位置) 或 miss(b, 位置) */
    fly(dt, hit, miss) { for (const b of T.blades) { if (!b.live) continue; b.last.copy(b.n.position); b.t += dt; const s = SCORE.speed, g = 9.8; V.copy(b.p).addScaledVector(b.d, s * b.t); V.y += b.lift * b.t - .5 * g * b.t * b.t; V.z += .5 * world.wind.v * SCORE.drift * b.t * b.t; if (b.t <= dt) b.last.copy(b.p); b.n.position.copy(V); W.subVectors(V, b.last).normalize(); b.n.quaternion.setFromUnitVectors(UP, W); b.n.rotateX(b.t * 26); let done = false;
        for (const o of T.all) { if (!o.up || (b.last.x - ROWX(o)) * (V.x - ROWX(o)) > 0) continue; T.center(o, W); const u = (b.last.x - W.x) / ((b.last.x - V.x) || 1e-6), y = lerp(b.last.y, V.y, u), z = lerp(b.last.z, V.z, u), dy = y - W.y, dz = z - W.z, d = o.type === 'bottle' ? Math.max(Math.abs(dz) / .12, Math.abs(dy) / .26) : Math.hypot(dy, dz) / o.r; if (d < 1.04) { hit(b, o, d, v3(W.x, y, z)); done = true; break; } }
        if (done) { b.live = false; continue; } const wall = RANGE.far + 1.35, gy = C.floorAt(V.x, V.z, 0); if (V.x < wall || V.y < gy + .02 || b.t > 2) { b.live = false; b.stick = 1.6; b.n.position.set(Math.max(V.x, wall), Math.max(V.y, gy + .04), V.z); b.n.quaternion.setFromUnitVectors(UP, W.set(-1, V.y < gy + .1 ? -.7 : -.05, 0).normalize()); vfx.dust(b.n.position.x, b.n.position.y, b.n.position.z, .22, V.y < gy + .1 ? 0xe2b77c : 0xd8b25e); sound.play('thud'); miss(b, b.n.position); } } },
    /** 刃扎在板上，跟著板子動 */
    stick(b, node, p) { b.stick = 1.4; b.n.visible = true; node.updateMatrixWorld(true); node.attach(b.n); node.worldToLocal(V.copy(p)); b.n.position.copy(V); b.n.position.x += .1; b.n.quaternion.setFromUnitVectors(UP, W.set(-1, (Math.random() - .5) * .3, (Math.random() - .5) * .3).normalize()); },
  };
}
const ROWX = o => (o.type === 'bottle' ? ROWS.rail.x : o.type === 'plate' ? ROWS.plates.x : o.type === 'pit' ? ROWS.pit.x : ROWS.wire.x);
function shatter(C, o, p) { o.up = false; o.n.visible = false; C.vfx.chips(p.x, p.y, p.z, 22, o.c, .7); C.vfx.chips(p.x, p.y, p.z, 8, 0xeaf4f2, .9); C.sound.play('smash'); }

export function createRange(C, T) {
  const { L, stage, world, P, life, sound, vfx, record, cam } = C, th = thrower(C, T), S = world.spots.range.stand; let phase = 'count', t = 0, left = SCORE.time, pts = 0, streak = 0, bestRun = 0, thrown = 0, hits = 0, spawn = 1, windT = 0, passes = [11, 24, 36], waspN = 0, said = 0, count = 3; const view = { p: v3(), l: v3(), fov: 40 }, aim = v3(-20, 1.4, RANGE.z), pops = [];
  const mult = () => 1 + Math.min(10, streak) * .1, show = () => stage.score(`${L('得分', 'Score')}<br><b>${pts}</b><br>${streak > 1 ? L(`連中 ${streak}　×${mult().toFixed(1)}`, `Streak ${streak}　×${mult().toFixed(1)}`) : '　'}`);
  function gain(n, p, text) { const v = n > 0 ? Math.round(n * mult() / 5) * 5 : n; pts = Math.max(0, pts + v); if (n > 0) { streak++; hits++; bestRun = Math.max(bestRun, streak); } else streak = 0; pops.push({ p: p.clone(), s: (v > 0 ? '+' : '') + v, sub: text, t: 0, c: v > 0 ? (n >= 120 ? PAL.gold : PAL.ivory) : PAL.red }); show(); if (streak && streak % 8 === 0) { const q = life.folk.dot; q.arms = 'cheer'; q.joy = 1; said = 1.8; sound.play('cheer'); } }
  function onHit(b, o, d, p) {
    if (o.type === 'bottle') { shatter(C, o, p); b.stick = .01; b.n.visible = false; o.back = 7; gain(SCORE.bottle, p); return; } sound.play(o.type === 'plate' ? 'plate' : 'thunk'); vfx.chips(p.x + .1, p.y, p.z, 7, 0xc89a60, .5);
    if (o.type === 'plate') { o.w -= 2.6; o.sw += (o.z - p.z) * 26; o.up = false; C.after(1.1, () => { o.up = true; }); b.stick = .02; gain(SCORE.plate, p); return; }
    if (o.type === 'wasp') { o.up = false; o.fall = .01; b.stick = .01; gain(SCORE.wasp, p, L('蜂影', 'Wasp')); sound.play('win2'); return; }
    th.stick(b, o.n, p); if (o.kind === 'bird') { gain(SCORE.bird, p, L('那是鎮上的鳥', 'That bird lives here')); sound.play('caw'); } else if (o.kind === 'scorpion') gain(SCORE.scorpion, p, L('蠍影', 'Scorpion')); else gain(SCORE.bull[d < .22 ? 0 : d < .62 ? 1 : 2], p, d < .22 ? L('正中', 'Bullseye') : ''); C.after(.32, () => { o.up = false; o.busy = 0; });
  }
  function next(dt) {
    if ((spawn -= dt) < 0) { const pr = 1 - left / SCORE.time, idle = T.pit.filter(p => !p.up && p.k < .05); spawn = lerp(1.15, .66, pr); if (idle.length > 1) { const o = idle[Math.random() * idle.length | 0], q = Math.random(); T.show(o, pr > .15 && q < .2 ? 'bird' : pr > .1 && q < .46 ? 'scorpion' : 'bull'); o.up = true; o.hold = o.kind === 'scorpion' ? lerp(1.9, 1.35, pr) : o.kind === 'bird' ? 1.9 : lerp(2.7, 1.9, pr); sound.play('flip'); } }
    for (const o of T.pit) if (o.up && o.k >= 1 && (o.hold -= dt) < 0) o.up = false; if (passes.length && SCORE.time - left > passes[0]) { passes.shift(); Object.assign(T.wasp, { u: 0, up: true, dir: waspN++ % 2 ? -1 : 1, dur: 3.4 - waspN * .3, fall: 0 }); sound.play('buzz'); } if ((windT -= dt) < 0) { windT = rnd(7, 10); world.wind.to = rnd(1.1, 3.4) * (Math.random() < .5 ? -1 : 1); }
  }
  function finish() { phase = 'done'; stage.big(L('收刃', 'Blades down'), '', 1.4, 'good'); sound.play('bell2'); const m = SCORE.medals.filter(s => pts >= s).length, info = record('range', pts, [20, 40, 80, 140][m]), name = [L('還沒熱身', 'Still warming up'), L('銅刃', 'Bronze blade'), L('銀刃', 'Silver blade'), L('金刃', 'Gold blade')][m]; C.reach.free();
    setTimeout(() => stage.on && stage.card({ title: `${pts} ${L('分', 'points')}`, medal: name + (info.best ? L('・個人新紀錄', ' · new personal best') : ''), rows: [[L('出手', 'Throws'), thrown], [L('命中', 'Hits'), `${hits}（${thrown ? Math.round(hits / thrown * 100) : 0}%）`], [L('最長連中', 'Best streak'), bestRun], [L('瑪倫的紀錄', "Maren's record"), SCORE.medals[2]]], note: info.prize + L(m < 3 ? `。${SCORE.medals[m]} 分拿下一階` : '。瑪倫說這塊牌子該換人掛了', m < 3 ? `. Next rank at ${SCORE.medals[m]}` : '. Maren says the plaque is yours'), buttons: [[L('再來一次', 'Again'), start], [L('離開投擲場', 'Leave the range'), () => C.quit()]] }), 1300); }
  function start() { T.reset(); pts = streak = bestRun = thrown = hits = waspN = 0; left = SCORE.time; spawn = .4; passes = [11, 24, 36]; phase = 'count'; count = 3; t = 0; pops.length = 0; world.wind.hold = true; world.wind.to = rnd(.6, 1.6) * (Math.random() < .5 ? -1 : 1); windT = 9; show(); stage.tip(L('瞄準後按一下出手。看風袋和風向，遠的靶要往上風處偏一點。別打綠底的鳥', 'Aim and tap to throw. Check the wind and lead into it on far targets. Leave the green birds alone')); }
  return {
    id: 'range', view, T, get phase() { return phase; }, get left() { return left; }, get pts() { return pts; }, get hits() { return hits; }, get thrown() { return thrown; }, get aim() { return aim; }, start,
    begin() { stage.open(this, L('飛刃快手賽', 'Quick Hands')); P.pos.set(S.x, 0, S.z + .42); P.ground = 0; P.yaw = -Math.PI / 2; const q = life.hold('dot'); life.put(q, v3(S.x + .2, 0, S.z - 3.6), -Math.PI / 2 + .3, 'stand', 'hip'); q.look = v3(-20, 1.4, RANGE.z); start(); },
    update(dt) {
      t += dt; view.p.set(S.x + 2.05, 2.18, S.z - .75 - stage.x * .1); view.l.set(-21, 1.5 + stage.y * .12, RANGE.z + .1 - stage.x * .55); view.fov = innerWidth < innerHeight ? 62 : 37;
      if (phase === 'count') { const n = 3 - Math.floor(t / .8); if (n !== count + 1 && n > 0 && n <= count) { stage.big(String(n), '', .6, 'cue'); sound.play('tick'); count = n - 1; } if (t > 2.4) { phase = 'play'; stage.big(L('開始', 'Go'), '', .7, 'good'); sound.play('bell2'); } }
      if (phase === 'play') { left -= dt; next(dt); if (left <= 0) { left = 0; finish(); } }
      if (said > 0 && (said -= dt) <= 0) { const q = life.folk.dot; q.arms = 'hip'; q.joy = 0; }
      // 準心落在最近的靶面或後牆上
      cam.updateMatrixWorld(); V.set(stage.x, stage.y, .5).unproject(cam).sub(cam.position).normalize(); ray.set(cam.position, V); aim.copy(ray.direction).multiplyScalar((RANGE.far + 1.3 - ray.origin.x) / ray.direction.x).add(ray.origin); let near = 1e9; for (const o of T.all) { if (!o.up) continue; const k = (ROWX(o) - ray.origin.x) / ray.direction.x; W.copy(ray.direction).multiplyScalar(k).add(ray.origin); if (k < near && W.distanceTo(T.center(o, V)) < o.r * 1.9 + .12) { near = k; aim.copy(W); } } if (aim.y < .1) aim.multiplyScalar(1).setY(.1);
      th.st.cool = Math.max(0, th.st.cool - dt); th.pose(dt, aim); th.fly(dt, onHit, () => { streak = 0; show(); }); for (let i = pops.length; i--;) if ((pops[i].t += dt) > 1) pops.splice(i, 1);
    },
    press() { if (phase !== 'play' || th.st.cool > 0) return; th.st.cool = SCORE.gap; th.st.k = .55; thrown++; th.throw(v3(S.x - .35, 1.66, S.z + .14), aim); },
    hud(g, w, h) {
      const x = (stage.x + 1) / 2 * w, y = (1 - stage.y) / 2 * h, r = 17, ready = th.st.cool <= 0; if (phase === 'play' || phase === 'count') { draw.ring(g, x, y, r, 0, 7, 'rgba(8,9,13,.6)', 4); draw.ring(g, x, y, r, 0, 7, ready ? PAL.gold : PAL.dim, 1.6); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; draw.line(g, x + Math.cos(a) * (r - 5), y + Math.sin(a) * (r - 5), x + Math.cos(a) * (r + 7), y + Math.sin(a) * (r + 7), ready ? PAL.gold : PAL.dim, 1.6); } draw.disc(g, x, y, 2, '#fff'); if (!ready) draw.ring(g, x, y, r + 5, -Math.PI / 2, -Math.PI / 2 + (1 - th.st.cool / SCORE.gap) * 6.283, PAL.cyan, 2.5); }
      const cx = w / 2, bw = Math.min(320, w * .4); draw.bar(g, cx - bw / 2, 22, bw, 6, left / SCORE.time, left < 10 ? PAL.red : PAL.gold); draw.text(g, Math.ceil(left) + '', cx, 48, 28, left < 10 ? PAL.red : PAL.ivory, 'center', 900); wind(g, cx, 82, world.wind.v, L);
      for (const p of pops) { const q = C.project(p.p, .1 + p.t * .5); if (!q) continue; g.globalAlpha = 1 - Math.max(0, p.t - .5) * 2; draw.text(g, p.s, q[0], q[1], 24, p.c, 'center', 900); if (p.sub) draw.text(g, p.sub, q[0], q[1] + 20, 13, p.c); g.globalAlpha = 1; }
    },
    leave() { C.quit(); }, end() { T.reset(); th.drop(); C.reach.free(); world.wind.hold = false; life.free('dot'); P.pos.set(S.x + .6, 0, S.z + .42); P.yaw = Math.PI / 2; },
  };
}
/** 風向：箭頭朝畫面上刃會偏去的方向（面向 −x 時，+z 在左手邊） */
function wind(g, x, y, v, L) { const k = -Math.sign(v || 1), n = Math.abs(v), l = 14 + n * 11; g.lineCap = 'round'; draw.line(g, x - k * l, y, x + k * l, y, 'rgba(8,9,13,.6)', 5); draw.line(g, x - k * l, y, x + k * l, y, PAL.cyan, 2.4); draw.line(g, x + k * l, y, x + k * (l - 8), y - 6, PAL.cyan, 2.4); draw.line(g, x + k * l, y, x + k * (l - 8), y + 6, PAL.cyan, 2.4); draw.text(g, L(`風 ${n.toFixed(1)} 公尺／秒`, `Wind ${n.toFixed(1)} m/s`), x, y + 19, 13, PAL.dim); }

/** 《正午拔刃》：鐘響才能出手，三戰兩勝 */
export const DUEL = [[.43, 1.7, 3.4, 0], [.36, 1.9, 4.2, 1], [.3, 1.6, 4.8, 2]];
export function createDuel(C, T) {
  const { L, stage, world, P, life, sound, vfx, record, npc, after } = C, th = thrower(C, T), S = world.spots.range.stand, view = { p: v3(), l: v3(), fov: 38 }, m = npc.person; let phase = 'talk', t = 0, round = 0, win = [0, 0], goAt = 0, cue = 0, hers = 0, mine = 0, fakes = [], best = 0, mk = 0, who = ''; const A = T.bottles[4], B = T.bottles[1], was = { pos: npc.g.position.clone(), yaw: npc.g.rotation.y, arms: m.arms };
  const at = z => v3(S.x, 0, z), zs = [A.home.z, B.home.z], mid = (zs[0] + zs[1]) / 2;
  // 鏡頭：等鐘的時候在兩人的手與眼神之間切換，出手那一刻切到背後，看得到兩個瓶子誰先碎
  const SHOTS = { side: [[S.x - 1.75, 1.3, zs[0] + 1.75], [S.x, 1.2, zs[0] - .9], 40], mine: [[S.x - .95, 1.2, zs[0] - 1.0], [S.x, 1.04, zs[0] - .2], 32], eyes: [[S.x - 1.35, 1.68, zs[1] + .55], [S.x, 1.6, zs[1]], 23], hers: [[S.x - .95, 1.2, zs[1] - 1.0], [S.x, 1.04, zs[1] - .2], 32], back: [[S.x + 3, 1.78, mid + .25], [-17, 1.1, mid], 41] }; let cutAt = 0;
  const cutTo = n => { const [a, b, f] = SHOTS[n]; view.p.set(...a); view.l.set(...b); view.fov = f; C.snap(); };
  function ready() { phase = 'ready'; t = 0; who = ''; T.reset(); T.bottles.forEach(b => { b.n.visible = b === A || b === B; b.up = b.n.visible; }); const [r, a, b, n] = DUEL[Math.min(2, round)]; hers = r + rnd(-.03, .03); goAt = 1.5 + rnd(a, b); fakes = Array.from({ length: n }, () => rnd(1.9, goAt - .5)); mk = 0; cutAt = 1.5; cutTo('side'); m.arms = 'habit'; m.o.habit = POISE; stage.step(round); stage.big(L(`第 ${round + 1} 局`, `Bout ${round + 1}`), L('手放在刃柄上，等鐘', 'Hand on the blade. Wait for the bell'), 1.3); stage.tip(L('鐘響、畫面出現「拔」才按。搶先出手算輸', 'Tap when the bell rings and DRAW appears. Early hands lose')); show(); }
  const show = () => stage.score(`${L('你', 'You')}　${L('瑪倫', 'Maren')}<br><b>${win[0]}　${win[1]}</b>`), POISE = (Q, TT, q, y) => { Q.h[1].set(.2, y + .07, .12); Q.z[1].set(-.5, .5, .6); Q.h[-1].set(-.24, y + .06, .13); Q.z[-1].set(.4, .4, .8); };
  function end(w, text, sub) { win[w]++; phase = 'after'; t = 0; who = w ? 'her' : 'me'; show(); stage.big(text, sub, 1.9, w ? 'bad' : 'good'); }
  function shot(by) { const o = by === 'me' ? A : B, from = v3(S.x - .35, 1.6, zs[by === 'me' ? 0 : 1] - .28); th.throw(from, T.center(o, v3()).clone(), by); }
  function finish() { phase = 'done'; const ok = win[0] > win[1], ms = best ? Math.round(best * 1000) : 0, info = record('duel', ms, ok ? 100 : 20); stage.card({ title: ok ? L('鐘聲未落，瓶子先碎', 'Glass before the echo') : L('瑪倫的手比較快', 'Maren was faster'), medal: `${win[0]}：${win[1]}`, rows: [[L('最快反應', 'Best reaction'), ms ? `${ms} ${L('毫秒', 'ms')}` : '—'], [L('個人紀錄', 'Personal best'), info.top ? `${info.top} ${L('毫秒', 'ms')}` : '—']], note: (ok ? L('「手不錯。瓶子錢算我的。」', '"Good hands. The bottles are on me." ') : L('「鐘還沒響，你的肩膀就先動了。」', '"Your shoulder moved before the bell did." ')) + info.prize, buttons: [[L('再比一次', 'Again'), () => { win = [0, 0]; round = 0; best = 0; ready(); }], [L('收刃', 'Sheathe'), () => C.quit()]] }); }
  return {
    id: 'duel', view, T, get phase() { return phase; }, get hers() { return hers; }, get win() { return win; }, get waited() { return goAt - t; }, shot: cutTo,
    begin() { th.st.armed = false; stage.open(this, L('正午拔刃', 'High Noon Draw'), [1, 2, 3].map(i => L(`第 ${i} 局`, `Bout ${i}`))); P.pos.copy(at(zs[0])); P.ground = 0; P.yaw = -Math.PI / 2; npc.held = true; npc.g.position.copy(at(zs[1])); npc.g.rotation.y = -Math.PI / 2; m.base = 'stand'; world.wind.hold = true; world.wind.to = .8; ready(); },
    update(dt) {
      t += dt; if (phase === 'ready' && t > cutAt) { cutAt = t + rnd(.9, 1.5); cutTo(['mine', 'eyes', 'hers', 'eyes', 'mine', 'side'][Math.random() * 6 | 0]); }
      if (phase === 'ready') { for (const f of fakes) if (f && t > f) { fakes[fakes.indexOf(f)] = 0; const k = Math.random(); if (k < .4) sound.play('caw'); else if (k < .7) sound.play('creak'); else { vfx.dust(-13, .1, RANGE.z + rnd(-2, 2), .9); sound.play('thud'); } } if (t > goAt) { phase = 'go'; t = 0; cue = performance.now(); mine = 0; cutTo('back'); stage.big(L('拔', 'DRAW'), '', .5, 'cue'); sound.play('bell2'); } }
      if (phase === 'go') { if (!who && t > hers) { who = 'her'; mk = .001; shot('her'); after(.12, () => 0); } if (!mine && t > 1.4) mine = 9; }
      if (phase === 'after' && t > 2.3) { if (win[0] > 1 || win[1] > 1) finish(); else { round++; ready(); } }
      if (mk > 0) { mk = Math.min(2, mk + dt * (mk < 1 ? 14 : 4)); m.arms = 'throw'; m.o.k = mk; }
      th.pose(dt, null); if (phase === 'ready' || (phase === 'go' && !mine)) { const f = v3(-1, 0, 0), h = V.copy(P.pos).add(W.set(.02, 1.02, -.27)); C.reach.to(-1, h.clone(), v3(-.3, -1, .1), v3(-1, 0, 0), v3(-.8, -.2, -.6)); C.reach.free(1); }
      th.fly(dt, (b, o, d, p) => { shatter(C, o, p); b.stick = .01; b.n.visible = false; if (phase === 'go') { if (b.by === 'me') { best = best ? Math.min(best, mine) : mine; end(0, `${Math.round(mine * 1000)}`, L(`毫秒。瑪倫 ${Math.round(hers * 1000)}`, `ms. Maren ${Math.round(hers * 1000)}`)); } else if (b.by === 'her' && !(mine && mine < hers)) end(1, L('慢了', 'Too slow'), L(`瑪倫 ${Math.round(hers * 1000)} 毫秒`, `Maren ${Math.round(hers * 1000)} ms`)); } }, () => 0);
    },
    press() { if (phase === 'ready' && t > 1.2) { th.st.k = .55; sound.play('throw'); end(1, L('搶先了', 'False start'), L('鐘還沒響', 'The bell had not rung')); return; } if (phase === 'go' && !mine) { mine = (performance.now() - cue) / 1000; if (DUEL.test) mine = DUEL.test; th.st.k = .55; if (mine < hers) { who = 'me'; shot('me'); } } },
    hud(g, w, h) { if (phase !== 'ready' && phase !== 'go') return; for (const [z, s] of [[zs[0], C.playerId()], [zs[1], L('瑪倫', 'Maren')]]) { const q = C.project(v3(S.x, 0, z), 2.15); if (q) draw.text(g, s, q[0], q[1], 16, PAL.ivory); } },
    leave() { C.quit(); }, end() { T.reset(); th.drop(); C.reach.free(); world.wind.hold = false; npc.held = false; npc.g.position.copy(was.pos); npc.g.rotation.y = was.yaw; m.arms = 'habit'; m.o.habit = npc.habit; P.pos.set(S.x + .6, 0, S.z + 1); P.yaw = Math.PI / 2; },
  };
}

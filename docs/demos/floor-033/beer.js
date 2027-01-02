// 《滿杯大賽》：乾井酒館每晚的三回合比賽。倒得滿、滑得準、喝得快。
// 杯裡是仙人掌烤麥泡，不含酒精。規則與數值都在這裡，畫面用既有的酒館、鎮民與主角。
// ai_assisted: true，human_reviewed: false。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BAR, TAP } from './saloon.js';
import { DECK } from './town.js';
import { PAL, draw } from './stage.js';

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, smooth = THREE.MathUtils.smoothstep;
const MR = .052, MH = .155, LINE = .8, LEN = BAR.start - BAR.end, GOAL = .78; // 杯口半徑、杯高、酒線、賽道長、目標線的位置
export const RULES = {
  /** 倒酒：b 酒、f 泡沫，皆以杯高為 1；q 為龍頭開度 */
  pour(s, dt) { const flow = .34 * s.q, top = s.b + s.f, fizz = flow * (.1 + .62 * s.q * s.q * (1 - s.b * .45)); s.b += (flow - fizz * .4) * dt; s.f += fizz * dt; const set = s.f * .2 * dt; s.f -= set; s.b += set * .36; const over = s.b + s.f - 1.035; if (over > 0) { s.spill += over; s.f -= over; if (s.f < 0) { s.b += s.f; s.f = 0; } } return top; },
  pourScore: s => Math.round(clamp(100 - Math.abs(s.b - LINE) * 240 - Math.max(0, .95 - s.b - s.f) * 150 - s.spill * 90, 0, 100)),
  /** 滑杯：power 0–1 → 初速；x 為離起點的公尺數，patch 為吧台上的油漬與酒漬 */
  speed: p => 2.7 + p * 3.5, drag: (x, patch) => { for (const q of patch) if (x > q.a && x < q.b) return q.mu; return 1.55; },
  slideScore: d => Math.round(clamp(100 - Math.max(0, Math.abs(d) - .05) * 62, 0, 100)),
  /** 乾杯：十二口，越喝越快 */
  beats: (() => { const t = []; let at = 1.5; for (let i = 0; i < 12; i++) { t.push(at); at += lerp(.66, .43, i / 11); } return t; })(), gulp: e => (Math.abs(e) < .085 ? 100 : Math.abs(e) < .17 ? 72 : Math.abs(e) < .26 ? 35 : 0),
};

let shared = null;
/** 玻璃酒杯：杯身、酒、泡沫與掛在杯壁上的泡 */
function assets() {
  if (shared) return shared; const P = (a, s = 26) => new THREE.LatheGeometry(a.map(([x, y]) => new THREE.Vector2(x, y)), s);
  const cup = P([[0, 0], [MR * .92, 0], [MR, .012], [MR * .985, .03], [MR, .06], [MR * 1.01, MH - .006], [MR * .985, MH], [MR * .94, MH - .006], [MR * .92, .03], [MR * .86, .024], [0, .02]]), handle = new THREE.TorusGeometry(.036, .0085, 8, 18, Math.PI).scale(1, 1.18, 1).rotateZ(-Math.PI / 2).translate(MR * .97, MH * .52, 0);
  for (const g of [cup, handle]) { const n = g.index ? g.toNonIndexed() : g; n.computeVertexNormals(); } const glassG = mergeGeometries([cup, handle].map(g => { const q = g.toNonIndexed(); return q; }));
  const glass = new THREE.MeshStandardMaterial({ color: 0xf6fbff, roughness: .06, metalness: 0, transparent: true, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.5 }); glass.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'float rim = pow(1. - abs(dot(normalize(normal), normalize(vViewPosition))), 2.2); diffuseColor.a = mix(.1, .74, rim);\n#include <opaque_fragment>'); }; glass.customProgramCacheKey = () => 'mug-glass';
  const uT = { value: 0 }, beer = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .16, emissive: 0x8a4408, emissiveIntensity: .75 }); beer.onBeforeCompile = s => { s.uniforms.uT = uT; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL = position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vL; uniform float uT; float h1(vec2 p){return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5);}').replace('#include <color_fragment>', '#include <color_fragment>\nfloat an = atan(vL.x, vL.z); vec2 c = vec2(an * 5.5, vL.y * 11. - uT * .5); vec2 id = floor(c), q = fract(c) - .5; float bub = smoothstep(.16, .05, length(q - (h1(id) - .5) * .5)) * step(.62, h1(id + 7.)); diffuseColor.rgb = mix(vec3(.5, .2, .025), vec3(.95, .55, .12), smoothstep(-.1, 1., vL.y)) + bub * .5;'); }; beer.customProgramCacheKey = () => 'mug-beer';
  const foam = new THREE.MeshStandardMaterial({ color: 0xfff3dc, roughness: .95, emissive: 0x4a3a22, emissiveIntensity: .35 }), beerG = new THREE.CylinderGeometry(MR * .915, MR * .87, 1, 24, 1).translate(0, .5, 0);
  const foamG = (() => { const g = new THREE.CylinderGeometry(MR * .93, MR * .915, 1, 24, 3).translate(0, .5, 0), p = g.attributes.position; return g; })(), headG = (() => { const g = new THREE.SphereGeometry(MR * .95, 24, 8, 0, 6.2832, 0, Math.PI / 2).scale(1, .34, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .1 * Math.sin(x * 190 + z * 90) * Math.sin(z * 170 - x * 60); p.setXYZ(i, x * (1 + (k - 1) * .4), y * k, z * (1 + (k - 1) * .4)); } g.computeVertexNormals(); return g; })();
  return (shared = { glassG, glass, beer, beerG, foam, foamG, headG, uT, stream: new THREE.CylinderGeometry(1, .72, 1, 10, 6, true).translate(0, -.5, 0), blob: new THREE.SphereGeometry(1, 8, 6), mark: new THREE.TorusGeometry(MR * 1.03, .0011, 5, 40).rotateX(Math.PI / 2), gold: new THREE.MeshBasicMaterial({ color: 0xffd98a }) });
}
export function createMug(line = false) {
  const A = assets(), g = new THREE.Group(), liquid = new THREE.Group(), add = (geo, mat, p = g, o = 0) => { const m = new THREE.Mesh(geo, mat); m.renderOrder = o; p.add(m); return m; }; g.add(liquid);
  const beer = add(A.beerG, A.beer, liquid), foam = add(A.foamG, A.foam, liquid), top = add(A.headG, A.foam, liquid), glass = add(A.glassG, A.glass, g, 3); glass.castShadow = true; if (line) { const l = add(A.mark, A.gold); l.position.y = .022 + LINE * (MH - .024); } const drips = Array.from({ length: 5 }, (_, i) => { const d = add(A.blob, A.foam); d.visible = false; d.userData.a = i * 1.27 + .4; return d; });
  const o = { group: g, b: 0, f: 0, wet: 0, tilt: 0, set(b, f) { o.b = b; o.f = f; const h = MH - .026, y = .022; beer.visible = b > .004; beer.scale.set(1, Math.max(.002, b * h), 1); beer.position.y = y; const fh = Math.max(0, f * h), over = Math.max(0, b + f - .97); foam.visible = f > .004; foam.scale.set(1, Math.max(.001, fh - over * h), 1); foam.position.y = y + b * h; top.visible = f > .012; top.position.y = y + b * h + Math.max(0, fh - over * h) - .001; top.scale.setScalar(clamp(f * 5, .2, 1)).multiply(v3(1 + over * .5, 1 + over * 4, 1 + over * .5)); },
    /** 溢出的泡沿杯壁流下 */
    spill(k) { o.wet = k; drips.forEach((d, i) => { const s = clamp(k * 5 - i * .55, 0, 1); d.visible = s > .05; d.position.set(Math.sin(d.userData.a) * MR * 1.02, MH - .008 - s * (.03 + (i % 3) * .024), Math.cos(d.userData.a) * MR * 1.02); d.scale.set(.0085, .012 + s * .018, .006); d.rotation.y = d.userData.a; }); },
    slosh(x, z) { liquid.rotation.set(z, 0, x); } }; o.set(0, 0); return o;
}

const RIVALS = [{ id: 'hank', pour: [64, 82], slide: [58, 84], chug: [86, 96] }, { id: 'dot', pour: [84, 95], slide: [78, 93], chug: [66, 82] }];
export function createBeer(C) {
  const { L, stage, world, scene, P, reach, life, sound, vfx, player, record, floorAt } = C, S = world.spots.saloon, Y = -S.side * Math.PI / 2, at = (x, y, z) => S.at(x, y, z), dir = (x, z) => { const a = S.at(0, 0, 0), b = S.at(x, 0, z); return b.sub(a).normalize(); }, rnd = (a, b) => a + Math.random() * (b - a), top = BAR.top;
  const names = { me: () => C.playerId(), hank: L('漢克', 'Hank'), dot: L('朵特', 'Dot') }, score = { me: [0, 0, 0], hank: [], dot: [] }, own = [], A = assets(); let phase = '', t = 0, round = 0, end = false; const view = { p: v3(), l: v3(), fov: 42 };
  const mug = (line, x, y, z, ry = 0) => { const m = createMug(line); m.group.position.copy(at(x, y, z)); m.group.rotation.y = Y + ry; scene.add(m.group); own.push(m.group); return m; };
  const stand = (x, z, phi, y = DECK) => { const p = at(x, y, z); P.pos.copy(p); P.ground = p.y; P.lift = 0; P.speed = 0; P.yaw = phi + Y; }, cam = (p, l, fov = 42) => { view.p.copy(at(...p)); view.l.copy(at(...l)); view.fov = fov; };
  const rival = (id, x, z, phi, arms, o = {}) => { const q = life.hold(id); life.put(q, at(x, DECK, z), phi + Y, 'stand', arms, { top: top - DECK, far: .42, ...o }); return q; };
  const light = (x, y, z, k) => world.setKey(at(x, DECK + y, z), k), G = {}; // G 是本回合的暫存
  const next = (ph, sec = 0) => { phase = ph; t = 0; G.wait = sec; }, total = k => score[k].reduce((a, b) => a + b, 0), board = () => stage.score(`${L('合計', 'Total')}<br><b>${total('me')}</b>`);

  // ── 第一回合：倒滿 ──
  let say = null; const go = (fresh, set, tell) => { if (fresh) { set(); say = tell; } else stage.cut(set).then(tell); };
  function pourStart(fresh) {
    round = 0; stage.step(0); phase = 'swap'; go(fresh, () => {
      clear(); P.act = 0; stand(3.42, -10.32, Math.PI); const m = mug(true, TAP.x, TAP.y - .25, TAP.z, -Math.PI / 2); G.mug = m; G.s = { b: 0, f: 0, q: 0, spill: 0 }; G.poured = false; G.stream = new THREE.Mesh(A.stream, A.beer); G.stream.visible = false; scene.add(G.stream); own.push(G.stream); C.snap();
      rival('hank', 4.62, -10.9, -1.42, 'cross').look = at(TAP.x, TAP.y, TAP.z); rival('dot', 4.95, -10.05, -1.75, 'belt').look = at(TAP.x, TAP.y, TAP.z); cam([2.2, DECK + 1.46, -10.36], [3.36, DECK + 1.25, -10.5], 44); light(2.3, 2.3, -9.9, .6);
      next('pour-in'); }, () => stage.big(L('第一回合・倒滿', 'Round 1: Fill it'), L('酒停在金線，泡沫蓋到杯口', 'Beer to the gold line, foam to the brim'), 2));
  }
  function pourStep(dt) {
    const s = G.s, on = phase === 'pour' && stage.held; s.q += ((on ? 1 : 0) - s.q) * (1 - Math.exp(-dt * (on ? 2.6 : 9))); if (s.q < .015) s.q = 0; const was = s.spill; RULES.pour(s, dt); G.mug.set(s.b, s.f); G.mug.spill(s.spill * 4); if (s.spill > was + 1e-5 && Math.random() < dt * 14) sound.play('drip');
    const spout = at(TAP.x, TAP.y - .07, TAP.z), surf = TAP.y - .25 + .022 + Math.min(1, s.b + s.f * .6) * (MH - .026), h = Math.max(.01, spout.y - surf); G.stream.visible = s.q > .04; G.stream.position.copy(spout); const w = .0035 + s.q * .0065; G.stream.scale.set(w * (1 + Math.sin(t * 40) * .06), h, w); sound.loop('pour', s.q * .5, 500 + s.b * 900);
    const tap = at(TAP.x, TAP.y + .1 - s.q * .02, -10.71 + s.q * .06); reach.to(-1, tap.add(dir(1, 0).multiplyScalar(.03)), dir(-.12, -1), v3(0, 1, 0), v3(-.6, -.5, -.2), 1.25); reach.to(1, G.mug.group.position.clone().add(v3(0, MH * .5, 0)).add(dir(0, 1).multiplyScalar(MR + .046)), dir(.22, -1), v3(0, 1, 0), v3(.6, -.7, -.2), 1.3); reach.look(.12, 0, .05);
    if (phase === 'pour') { if (s.q > .05) G.poured = true; const full = s.b + s.f; stage.tip(!G.poured ? L('按住開龍頭，放開關上。開得越久，泡沫越多', 'Hold to open the tap, release to close. Long pours foam up') : full > .9 ? L('等泡沫退一點再補，或按「端走」', 'Let the foam settle and top up, or serve it') : L('短按幾次，比一次開到底穩', 'Short pulls are steadier than one long one')); if (t > 16 || G.serve) { G.serve = false; next('pour-end'); } }
    if (phase === 'pour-end' && s.q === 0 && !G.done && t > .9) { G.done = true; score.me[0] = RULES.pourScore(s); for (const r of RIVALS) score[r.id][0] = Math.round(rnd(...r.pour)); board(); sound.play('ui'); const m = score.me[0]; stage.big(String(m), m >= 90 ? L('歐文點了點頭', 'Owen nods') : m >= 65 ? L('還行，看得到酒線', 'Good enough to serve') : s.spill > .12 ? L('檯子比杯子還滿', 'More on the bar than in the mug') : L('泡沫多了點', 'Too much foam'), 2, m >= 65 ? 'good' : 'bad'); if (m >= 65) life.cheer(2); G.wait = 2.6; t = 1; }
    if (phase === 'pour-end' && G.done && t > 3.4) { G.done = false; slideStart(); }
  }

  // ── 第二回合：滑杯 ──
  const X = s => BAR.start - s; // 由公尺數換成本地 x
  function slideStart() {
    round = 1; phase = 'swap'; stage.step(1); stage.cut(() => {
      clear(); reach.free(); C.snap(); stand(4.72, -8.78, -Math.PI / 2 - .12); light(5.5, 2.6, -8.3, .9); G.try = 0; G.best = 0; const o = rnd(1.9, 2.9), w = rnd(4.4, 5.3); G.patch = [{ a: o, b: o + 1.05, mu: .72, kind: 'oil' }, { a: w, b: w + .55, mu: 2.9, kind: 'wet' }]; for (const q of G.patch) stain(q);
      G.rival = RIVALS.map((r, i) => { const pts = Math.round(rnd(...r.slide)), d = ((100 - pts) / 62 + .05) * (i ? 1 : -1), m = mug(false, X(LEN * GOAL + d), top, BAR.z + (i ? -.2 : .2), 1 + i); m.set(.78, .14); score[r.id][1] = pts; m.name = names[r.id]; m.at = m.group.position.clone(); return m; });
      rival('hank', -4.1, -8.15, Math.PI, 'rest', { far: .5 }).look = at(-1.5, top, -9.1); rival('dot', -2.0, -8.12, Math.PI + .3, 'rest', { far: .5 }).look = at(1, top, -9.1); slideReady(); }).then(() => stage.big(L('第二回合・滑杯', 'Round 2: Slide it'), L('讓杯子停在金色目標線上，兩次取最好的一次', 'Stop the mug on the gold line. Best of two'), 2.2));
  }
  function stain(q) { const g = new THREE.CircleGeometry(.5, 40), p = g.attributes.position; for (let i = 1; i < p.count; i++) { const a = i / (p.count - 2) * 6.283, k = 1 + .12 * Math.sin(a * 3 + q.a) + .07 * Math.sin(a * 7); p.setXY(i, p.getX(i) * k, p.getY(i) * k); } const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: q.kind === 'oil' ? 0xe8b860 : 0x2a1408, roughness: q.kind === 'oil' ? .02 : .95, metalness: 0, transparent: true, opacity: q.kind === 'oil' ? .34 : .5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); m.position.copy(at(X((q.a + q.b) / 2), top + .003, BAR.z)); m.rotation.set(-Math.PI / 2, 0, Y); m.scale.set(q.b - q.a, .6, 1); m.receiveShadow = true; scene.add(m); own.push(m); return m; }
  function slideReady() { const m = (G.mug = mug(false, BAR.start + .02, top, BAR.z, -Math.PI / 2)); m.set(LINE, .15); G.x = 0; G.v = 0; G.th = 0; G.pow = 0; G.lock = null; cam([5.95, DECK + 1.98, -9.62], [.2, top - .12, -9.08], 42); next('aim'); }
  const wave = () => { const u = (t / 2.1) % 1; return .5 - .5 * Math.cos(u * 2 * Math.PI); }; // 力道表來回擺動
  function slideStep(dt) {
    if (phase === 'aim') { G.pow = wave(); const w = at(BAR.start + .1, top + .085, BAR.z); reach.to(-1, w, dir(-1, .1), v3(0, 1, 0), v3(-.6, -.6, -.3), .9); reach.look(.16, 0, .1); stage.tip(L('按一下決定力道。亮亮的是油，杯子不太會停；深色那塊是黏的', 'Tap to set the power. The shiny patch is slick, the dark one is sticky')); }
    if (phase === 'push') { const k = smooth(t, 0, .22); reach.to(-1, at(lerp(BAR.start + .1, BAR.start - .4, k), top + .085, BAR.z), dir(-1, 0), v3(0, 1, 0), v3(-.6, -.6, -.3)); G.mug.group.position.copy(at(lerp(BAR.start + .02, BAR.start - .48, k), top, BAR.z)); if (t > .22) { G.x = .48; G.v = RULES.speed(G.lock); sound.play('shove'); next('run'); } }
    if (phase === 'run') {
      if (t > .3) reach.free(); const u = Math.min(dt, .034); if (!G.fell) { const mu = RULES.drag(G.x, G.patch); G.v = Math.max(0, G.v - mu * u); G.x += G.v * u; G.th += G.v * u * 1.4; G.mug.slosh(0, clamp(G.v * .05, 0, .2) * Math.sin(t * 9)); G.mug.group.position.copy(at(X(G.x), top, BAR.z + Math.sin(G.x * .7) * .02)); G.mug.group.rotation.y = Y - Math.PI / 2 + G.th; sound.loop('slide', Math.min(.35, G.v * .07), 300 + G.v * 120); if (BAR.start - G.x < BAR.x0 + .02) { G.fell = v3(0, 0, 0); G.fy = 0; } }
      else { G.fy -= 9.8 * u; G.x += G.v * .8 * u; const p = G.mug.group.position; p.copy(at(X(G.x), 0, BAR.z)); G.drop = (G.drop ?? top) + G.fy * u; p.y = G.drop; G.mug.group.rotation.z = Math.min(2, (top - G.drop) * 2.2); if (G.drop < DECK + .02) { sound.play('smash'); vfx.chips(p.x, DECK + .1, p.z, 26, 0xe8f2f4, .8); vfx.add?.(vfx.K.crown, p.x, DECK + .02, p.z, { life: .5, size: .9, color: 0xe0a040, aux: .8, alpha: .9, in: .01, hold: .7 }); G.mug.group.visible = false; G.v = 0; } }
      const mx = X(G.x), l = clamp(mx - .8, -5.6, 2.6); cam([clamp(mx + 1.7, -3.4, 5.95), top + .56, -9.46], [l, top + .02, -9.08], 40); if (G.v <= 0) { sound.loop('slide', 0); const d = G.x - LEN * GOAL, pts = G.fell ? 0 : RULES.slideScore(d); G.best = Math.max(G.best, pts); G.try++; stage.big(String(pts), G.fell ? L('滑下吧台了', 'Off the end of the bar') : Math.abs(d) < .08 ? L('正中目標線', 'Dead on the line') : L(`${d > 0 ? '超過' : '還差'} ${Math.round(Math.abs(d) * 100)} 公分`, `${Math.round(Math.abs(d) * 100)} cm ${d > 0 ? 'long' : 'short'}`), 1.9, pts >= 65 ? 'good' : 'bad'); if (pts >= 80) life.cheer(2.2); next('stop'); }
    }
    if (phase === 'stop' && t > 2.1) { G.fell = null; G.drop = undefined; if (G.try < 2) { G.mug.group.visible = false; slideReady(); } else { score.me[1] = G.best; board(); chugStart(); } }
  }

  // ── 第三回合：乾杯 ──
  function chugStart() {
    round = 2; phase = 'swap'; stage.step(2); stage.cut(() => {
      clear(); reach.free(); C.snap(); stand(MX, -8.2, Math.PI); light(MX - .9, 2.35, -10, 1.1); G.mine = createMug(false); G.mine.set(.82, .16); scene.add(G.mine.group); own.push(G.mine.group); G.lv = 1; G.sip = 0; G.i = 0; G.pts = []; G.cough = 0; G.flash = 0; G.mugs = {};
      for (const [i, r] of RIVALS.entries()) { const q = rival(r.id, MX + (i ? -1.04 : 1.1), -8.2, Math.PI + (i ? -.16 : .16), 'drink', { sip: 0, far: .4 }), m = createMug(false); m.set(.82, .16); q.hands[-1].add(m.group); m.group.position.set(.088, -.08, .012); m.group.rotation.y = Math.PI; G.mugs[r.id] = m; r.lv = 1; own.push(m.group); score[r.id][2] = Math.round(rnd(...r.chug)); r.rate = lerp(.075, .125, (score[r.id][2] - 60) / 40); }
      cam([MX + .02, DECK + 1.84, -10.5], [MX + .03, DECK + 1.42, -8.2], 45); next('chug'); }).then(() => stage.big(L('第三回合・乾杯', 'Round 3: Bottoms up'), L('圈縮到金環時按下，十二口喝完', 'Tap as the ring meets the gold circle, twelve gulps'), 1.3));
  }
  function chugStep(dt) {
    const T0 = RULES.beats, last = T0[11] + .5; if (phase === 'chug') { while (G.i < 12 && t > T0[G.i] + .27) { G.pts.push(0); G.i++; G.cough = .4; sound.play('cough'); } if (G.i >= 12 && t > last) { score.me[2] = Math.round(G.pts.reduce((a, b) => a + b, 0) / 12); board(); G.lv = Math.min(G.lv, .04); next('chug-end'); const m = score.me[2]; stage.big(String(m), m > 88 ? L('一滴不剩', 'Not a drop left') : m > 60 ? L('杯底朝天', 'Upside down, almost dry') : L('嗆到了好幾次', 'You coughed half of it back'), 2, m > 60 ? 'good' : 'bad'); life.cheer(3, true); for (const r of RIVALS) { const q = life.folk[r.id]; q.joy = 1; q.o.sip = 0; } sound.play('clink'); } }
    const drink = phase === 'chug' && t > .9; G.cough = Math.max(0, G.cough - dt); G.flash = Math.max(0, G.flash - dt); G.sip += ((drink && G.cough <= 0 ? 1 : phase === 'chug' && t > .9 ? .45 : 0) - G.sip) * (1 - Math.exp(-dt * 7)); const want = phase === 'chug' ? 1 - G.pts.reduce((a, b) => a + (b ? 1 : .35), 0) / 12 : 0; G.lv += (Math.max(0, want) - G.lv) * Math.min(1, dt * 5);
    const y = P.pos.y, k = G.sip, H = at(MX + lerp(.24, .13, k), lerp(top + .085, y + 1.5, k), lerp(-8.72, -8.42, k)); reach.to(-1, H, dir(lerp(.1, -.75, k), lerp(-1, -.6, k)).setY(k * .1), v3(0, 1, 0).lerp(dir(0, 1).setY(.55), k).normalize(), v3(-.8, -.5, -.1), .9); reach.to(1, at(MX - .3, top + .035, -8.76), dir(.25, -1), dir(1, .2), v3(.7, -.5, -.2)); reach.look(-k * .34 + (G.cough > 0 ? .5 : 0), 0, -k * .04);
    { const h = reach.hand(-1), m = G.mine.group; m.position.set(.088, -.08, .012).applyQuaternion(h.quaternion).add(h.position); m.quaternion.copy(h.quaternion).multiply(Q90); G.mine.set(.82 * G.lv, .16 * G.lv + .02); }
    for (const r of RIVALS) { const q = life.folk[r.id], m = G.mugs[r.id]; if (drink) { r.lv = Math.max(0, r.lv - dt * r.rate); q.o.sip = r.lv > .01 ? .86 + Math.sin(t * 7 + r.rate * 90) * .06 : 0; } m.set(.82 * r.lv, .16 * r.lv + .02); }
    if (phase === 'chug') stage.tip(L('跟著圈的節奏按，越到後面越快', 'Tap with the ring. It speeds up'));
    if (phase === 'chug-end' && t > 2.8 && !end) finish();
  }
  const Q90 = new THREE.Quaternion().setFromAxisAngle(v3(0, 1, 0), Math.PI), MX = -.6; // MX：乾杯時主角站的位置，剛好在兩根柱子中間

  function finish() {
    end = true; phase = 'done'; reach.free(); C.avatar.playAction?.('CheerApplaud', { duration: 2.2, fadeIn: .2 }); const me = total('me'), all = [['me', me], ['hank', total('hank')], ['dot', total('dot')]].sort((a, b) => b[1] - a[1]), rank = all.findIndex(a => a[0] === 'me') + 1, info = record('beer', me, [120, 60, 30][rank - 1]); board();
    setTimeout(() => stage.on && stage.card({ title: rank === 1 ? L('滿杯王', 'Brimfull Champion') : L(`第 ${rank} 名`, `Place ${rank}`), medal: info.best ? L(`個人新紀錄 ${me} 分`, `New personal best: ${me}`) : L(`最佳紀錄 ${info.top} 分`, `Personal best: ${info.top}`), cols: ['', L('倒滿', 'Pour'), L('滑杯', 'Slide'), L('乾杯', 'Chug'), L('合計', 'Total')], rows: all.map(([k, s]) => [k === 'me' ? names.me() : names[k], ...score[k], s, k === 'me']), note: info.prize + (rank === 1 ? L('。歐文把你的名字寫上黑板了', '. Owen chalks your name on the board') : ''), buttons: [[L('再比一次', 'Again'), () => { for (const k in score) score[k] = k === 'me' ? [0, 0, 0] : []; end = false; board(); pourStart(); }], [L('回到酒館', 'Back to the saloon'), () => C.quit()]] }), 1500);
  }
  function clear() { for (const o of own) { o.removeFromParent(); o.traverse?.(q => { if (q.material && q.geometry?.type === 'CircleGeometry') { q.geometry.dispose(); q.material.dispose(); } }); } own.length = 0; for (const k of ['pour', 'slide']) sound.loop(k, 0); }
  return {
    id: 'beer', view, get t() { return t; }, get phase() { return phase; }, get round() { return round; }, score, G,
    begin() { stage.open(this, L('滿杯大賽', 'Brimfull Contest'), [L('倒滿', 'Pour'), L('滑杯', 'Slide'), L('乾杯', 'Chug')]); life.busy = true; life.put(life.hold('owen'), at(-3.7, DECK, -9.95), Y + .9, 'stand', 'cross', {}); board(); pourStart(true); }, ready() { say?.(); },
    update(dt) { t += dt; A.uT.value += dt; if (phase === 'pour-in' && t > 1.5) next('pour'); if (phase.startsWith('pour')) pourStep(dt); else if (['aim', 'push', 'run', 'stop'].includes(phase)) slideStep(dt); else if (phase.startsWith('chug')) chugStep(dt); },
    press() { if (phase === 'pour' && G.serveBox && stage.y < -.5 && Math.abs(stage.x - .62) < .16) { G.serve = true; } if (phase === 'aim' && t > .4) { G.lock = G.pow; next('push'); } if (phase === 'chug' && G.i < 12 && t > .9) { const e = t - RULES.beats[G.i]; if (e < -.3) return; const p = RULES.gulp(e); G.pts.push(p); G.i++; G.flash = .28; G.last = p; if (p >= 70) sound.play('gulp'); else { G.cough = .35; sound.play('cough'); } } },
    key(c, down) { if (down && c === 'KeyF' && phase === 'pour') G.serve = true; },
    hud(g, w, h) {
      if (phase === 'pour' || phase === 'pour-end') { const s = G.s, x = w * .5 - 170, y = h - 112; draw.plate(g, x, y, 340, 46); draw.bar(g, x + 16, y + 26, 308 * .966, 7, Math.min(1, s.b), PAL.gold); g.fillStyle = 'rgba(255,248,230,.92)'; g.fillRect(x + 16 + 298 * Math.min(1, s.b), y + 26, 298 * Math.max(0, Math.min(1.03 - s.b, s.f)), 7); draw.line(g, x + 16 + 298 * LINE, y + 18, x + 16 + 298 * LINE, y + 39, PAL.cyan, 2); draw.text(g, L('酒線', 'Line'), x + 16 + 298 * LINE, y + 11, 12, PAL.cyan); draw.text(g, `${Math.max(0, 16 - t).toFixed(0)} ${L('秒', 's')}`, x + 30, y + 12, 12, PAL.dim); G.serveBox = phase === 'pour' && G.poured && s.b > .3; if (G.serveBox) { const bx = w * .81, by = h * .8; draw.plate(g, bx - 62, by - 24, 124, 48, 24, PAL.gold, 'rgba(150,62,28,.92)'); draw.text(g, stage.touch ? L('端走', 'Serve') : L('端走 [F]', 'Serve [F]'), bx, by, 17); stage.boxY = by; } }
      if (phase === 'aim' || phase === 'push') { const cx = w / 2, y = h - 116, W = Math.min(420, w * .7), k = G.lock ?? G.pow; draw.plate(g, cx - W / 2 - 14, y - 20, W + 28, 52); const lg = g.createLinearGradient(cx - W / 2, 0, cx + W / 2, 0); lg.addColorStop(0, 'rgba(164,220,234,.5)'); lg.addColorStop(.55, 'rgba(232,203,130,.75)'); lg.addColorStop(1, 'rgba(234,115,80,.8)'); g.beginPath(); g.roundRect(cx - W / 2, y, W, 10, 5); g.fillStyle = lg; g.fill(); for (let i = 1; i < 10; i++) draw.line(g, cx - W / 2 + W * i / 10, y + 12, cx - W / 2 + W * i / 10, y + (i === 5 ? 21 : 17), PAL.dim); const nx = cx - W / 2 + W * k; g.beginPath(); g.moveTo(nx, y + 1); g.lineTo(nx - 8, y - 13); g.lineTo(nx + 8, y - 13); g.closePath(); g.fillStyle = PAL.ivory; g.fill(); draw.line(g, nx, y, nx, y + 10, '#fff', 2); if (G.shot !== undefined) { const sx = cx - W / 2 + W * G.shot; draw.line(g, sx, y - 4, sx, y + 14, PAL.cyan, 2); draw.text(g, L('上次', 'Last'), sx, y + 24, 11, PAL.cyan); } }
      if (['aim', 'push', 'run', 'stop'].includes(phase)) for (const m of G.rival || []) { const q = C.project(m.at, .24); if (q) draw.text(g, m.name, q[0], q[1], 14, PAL.dim); } if (['aim', 'run', 'stop'].includes(phase)) { const q = C.project(at(X(LEN * GOAL), top, BAR.z), .34); if (q) draw.text(g, L('目標線', 'Line'), q[0], q[1], 14, PAL.gold); } if (phase === 'push') G.shot = G.lock;
      if (phase === 'chug') { const cx = w / 2, cy = h * .74, r = Math.min(56, h * .1); draw.disc(g, cx, cy, r + 10, 'rgba(13,15,20,.5)'); draw.ring(g, cx, cy, r, 0, 7, G.flash > 0 ? (G.last >= 100 ? '#fff' : G.last >= 70 ? PAL.gold : PAL.red) : PAL.gold, G.flash > 0 ? 6 : 3); for (let i = G.i; i < Math.min(12, G.i + 2); i++) { const d = RULES.beats[i] - t; if (d < .95 && d > -.27) draw.ring(g, cx, cy, r + Math.max(-r * .5, d * r * 2.6), 0, 7, `rgba(164,220,234,${clamp(1.1 - d, .15, 1)})`, 3); } draw.text(g, String(12 - G.i), cx, cy, 30, PAL.ivory, 'center', 900); for (let i = 0; i < 12; i++) draw.disc(g, cx - 99 + i * 18, cy + r + 26, 4.5, i < G.pts.length ? (G.pts[i] >= 100 ? '#fff' : G.pts[i] >= 70 ? PAL.gold : G.pts[i] ? '#c08a50' : PAL.red) : 'rgba(243,235,218,.25)'); }
    },
    leave() { C.quit(); }, end() { clear(); world.setKey(null); reach.free(); for (const r of RIVALS) { const q = life.folk[r.id]; q.hands[-1].clear(); life.free(r.id); } life.free('owen'); life.busy = false; const p = at(1.2, DECK, -7.6); P.pos.copy(p); P.ground = p.y; P.yaw = Math.PI + Y; },
  };
}

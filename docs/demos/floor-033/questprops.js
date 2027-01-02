// 支線任務用的小東西：支柱、礦石、信袋、蹄印、仙人掌花、閥箱、保險箱、老井……全部程序建模，做成零件組掛在 kit 上，任務進行到那一步才出現。
// ai_assisted: true，human_reviewed: false。
import * as THREE from 'three';
import { box } from './batch.js';
import { boulder, sweep } from './props.js';

const TAU = Math.PI * 2, Q = Math.PI / 2, cyl = (n, a = 1, b = 1) => new THREE.CylinderGeometry(a, b, 1, n), C6 = cyl(6), C10 = cyl(10), C16 = cyl(16), ball = new THREE.SphereGeometry(1, 10, 8), gem = new THREE.OctahedronGeometry(1), hoop = (r, t, n = 18) => new THREE.TorusGeometry(r, t, 6, n), flat = (w, h, a = 1, b = 4) => new THREE.PlaneGeometry(w, h, a, b);
const dice = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
/** 有角的石頭：低面數、不平滑，看得出劈面 */
const shardStone = k => { const g = boulder(k, 2).toNonIndexed(); g.computeVertexNormals(); return g; };

/** 在建場景的時候呼叫；B 為靜物收集器，kit 為零件表 */
export function addQuestProps(B, kit) {
  const R = dice(3341), r = (a, b) => a + R() * (b - a), make = (n, f) => { kit[n] = B.prefab(b => f(b, (k, g, p, o = {}) => b.add(k, g, p, o))); }, S = [3, 8, 12].map(shardStone);
  const strap = (A, y, w, d, c = 0x4a3020) => { A('plain', box, [0, y, d / 2], { scale: [w, .05, .012], color: c }); A('plain', box, [0, y, -d / 2], { scale: [w, .05, .012], color: c }); for (const k of [-1, 1]) A('plain', box, [k * w / 2, y, 0], { scale: [.012, .05, d], color: c }); };

  // 礦道支柱：兩頭包鐵，橫擺在肩上（沿 x）
  const beam = (A, x, y, z, ry = 0, c = 0x9a7250) => { const M = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z), o = { parent: M }; A('wood', box, [0, 0, 0], { ...o, scale: [2.5, .2, .2], color: c }); for (const k of [-1, 1]) { A('iron', box, [k * 1.16, 0, 0], { ...o, scale: [.14, .224, .224], color: 0x8a6250 }); A('iron', C6, [k * 1.16, .11, 0], { ...o, scale: [.022, .03, .022], color: 0xb89a80, tiny: true }); } A('wood', C6, [.4, .02, .1], { ...o, scale: [.03, .02, .03], rot: [Q, 0, 0], color: 0x5a3e28, tiny: true }); };
  make('beam', (b, A) => beam(A, 0, 0, 0));
  make('timberpile', (b, A) => { for (const [y, l] of [[.12, [-.46, -.2, .06, .32]], [.33, [-.34, -.08, .2]], [.54, [-.2, .06]]]) l.forEach((z, i) => beam(A, r(-.08, .08), y, z, r(-.03, .03), [0x9a7250, 0x8a6444, 0xa87e58][(i + (y * 9 | 0)) % 3])); for (const x of [-.8, .8]) A('wood', box, [x, .01, 0], { scale: [.14, .1, 1.3], color: 0x6a4a34 }); });
  // 礦石：一大塊砂岩包著銅綠色的礦脈，外面勒兩道皮帶
  const ore = (A, s) => { A('rock', S[0], [0, .3 * s, 0], { scale: [.4 * s, .32 * s, .36 * s], color: 0x9a6a4e }); for (let i = 0; i < 9; i++) { const a = i * 2.4, y = .16 + (i % 4) * .11, d = .3 + (i % 3) * .03; A('iron', gem, [Math.sin(a) * d * s, y * s, Math.cos(a) * d * s], { scale: [.05 * s, .1 * s, .05 * s], rot: [Math.cos(a) * .9, a, Math.sin(a) * -.9], color: [0x74b8a4, 0xe0a468, 0x8cc8b4][i % 3], cast: false }); } };
  make('ore', (b, A) => { ore(A, 1.1); for (const x of [-.13, .15]) A('plain', hoop(.36, .024, 18), [x, .33, 0], { scale: [1, .9, 1], rot: [0, Q, 0], color: 0x5a3a26 }); });
  // 岩壁上的礦脈：貼著石面的一道銅綠結晶，外加一個白堊圈（朝 +z）
  make('orevein', (b, A) => { for (let i = 0; i < 16; i++) { const t = i / 15 - .5, s = r(.05, .12); A('iron', gem, [t * 1.3 + r(-.05, .05), t * .8 + r(-.09, .09), r(-.05, .03)], { scale: [s, s * r(1, 1.9), s], rot: [r(0, 3), r(0, 3), r(0, 3)], color: [0x74b8a4, 0xe0a468, 0x8cc8b4][i % 3], cast: false }); } A('chalk', hoop(.56, .016, 28), [0, 0, .1], { color: 0xf2ead8, cast: false }); for (const k of [-1, 1]) A('chalk', box, [0, 0, .1], { scale: [.3, .022, .01], rot: [0, 0, k * .78], color: 0xf2ead8, cast: false, tiny: true }); });

  // 信袋：半埋在沙裡的皮袋，扣帶朝上，露出一疊信角
  make('mailbag', (b, A) => {
    A('sand', ball, [0, -.04, 0], { scale: [.85, .13, .66], color: 0xe2d2ba }); A('plain', ball, [0, .16, 0], { scale: [.4, .24, .3], rot: [.2, .3, .24], color: 0x7a4c2e }); A('plain', box, [.05, .34, .07], { scale: [.62, .05, .42], rot: [.32, .3, .2], color: 0x8a5836 });
    A('plain', sweep([[-.42, .1, .1], [-.5, .5, -.1], [-.1, .62, -.34], [.4, .3, -.4], [.6, .06, -.2]], .026, { rad: 5, seg: 14 }), [0, 0, 0], { color: 0x5a3820 }); A('brass', box, [.11, .33, .27], { scale: [.1, .09, .03], rot: [.3, .3, .2], color: 0xd8b060 }); for (let i = 0; i < 4; i++) A('paper', box, [-.14 + i * .07, .36 - i * .015, .2 + i * .02], { scale: [.2, .012, .14], rot: [.9, .3 + i * .16, .2], color: [0xf0e4c4, 0xe6d6ae][i % 2], cast: false, tiny: i > 1 });
  });
  // 門檻上的信：一塊扁石頭壓著信封
  make('letterstone', (b, A) => { A('block', box, [0, .06, 0], { scale: [1.5, .16, .5], color: 0xd8b48a }); A('paper', box, [0, .147, .06], { scale: [.36, .012, .25], rot: [0, .16, 0], color: 0xf6ecd2 }); A('plain', C10, [.1, .158, .13], { scale: [.03, .012, .03], color: 0xa83224, tiny: true, cast: false }); A('rock', S[1], [-.09, .19, -.02], { scale: [.13, .06, .1], color: 0xb08a68 }); });

  // 蹄印：四個一組，前後錯開，旁邊有被風磨掉一半的
  make('hoofprints', (b, A) => { for (let i = 0; i < 8; i++) { const x = (i % 2 ? .2 : -.2) + r(-.03, .03), z = -1.5 + i * .42, a = r(-.14, .14), s = r(.9, 1.08); A('plain', new THREE.TorusGeometry(.075, .026, 5, 12, TAU * .74), [x, .012, z], { scale: [s, s * 1.12, .5], rot: [-Q, 0, Math.PI * .63 + a], color: 0x6a4428, cast: false }); A('plain', C10, [x, .006, z], { scale: [.062, .012, .07], color: 0x7a5236, cast: false }); } });

  // 仙人掌花：矮胖的桶形仙人掌，頂上一圈夜裡才開的白花
  make('cactusflower', (b, A) => {
    const barrel = (x, z, s, k) => { const g = new THREE.SphereGeometry(1, 30, 12), p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), e = Math.cos(Math.atan2(X, Z) * 15), q = 1 + e * .07 * Math.sqrt(Math.max(0, 1 - Y * Y)); p.setXYZ(i, X * q, Y, Z * q); c.fill(.78 + e * .24, i * 3, i * 3 + 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); { const t = g.attributes.uv; for (let i = 0; i < t.count; i++) t.setXY(i, t.getY(i) * 1.4, t.getX(i) * 3); } g.computeVertexNormals(); A('plant', g, [x, s * .8, z], { scale: [s * .78, s, s * .78], color: k, wrap: 0 });
      const n = Math.round(5 + s * 7), top = s * 1.72; for (let i = 0; i < n; i++) { const a = i / n * TAU + k, d = s * .3, fx = x + Math.sin(a) * d, fz = z + Math.cos(a) * d; for (let j = 0; j < 6; j++) { const q = j / 6 * TAU; A('cloth', ball, [fx + Math.sin(q) * .036, top + .045, fz + Math.cos(q) * .036], { scale: [.02, .05, .034], rot: [Math.cos(q) * .7, 0, -Math.sin(q) * .7], color: j % 2 ? 0xfff6ec : 0xf6d8dc, wrap: 0, cast: false, tiny: true }); } A('plain', ball, [fx, top + .04, fz], { scale: [.018, .026, .018], color: 0xf0b83c, cast: false, tiny: true }); }
      for (let i = 0; i < 26; i++) { const a = (i * 7 % 15 + .5) / 15 * TAU, y = .25 + (i / 26) * 1.3, w = Math.sqrt(Math.max(0, 1 - (y - .8) ** 2 / .95)) * s * .8; A('plain', C6, [x + Math.sin(a) * w, y * s, z + Math.cos(a) * w], { scale: [.005, .11, .005], rot: [Math.cos(a) * Q, 0, -Math.sin(a) * Q], color: 0xe8d8a8, cast: false, tiny: true }); } };
    barrel(0, 0, .42, 0x6f8f56); barrel(.5, .16, .27, 0x7f9a5c); barrel(-.3, .4, .22, 0x688850); A('sand', ball, [.05, -.05, .1], { scale: [.95, .09, .75], color: 0xe2d2ba });
  });

  // 閥箱：木架上一塊鐵板，九個小轉輪，左右各一根管子進出（朝 +z）
  make('valvebox', (b, A) => {
    A('iron', box, [0, 1.02, 0], { scale: [1.24, 1.02, .12], color: 0x8a5a42 }); for (const k of [-1, 1]) { A('wood', box, [k * .54, .5, -.09], { scale: [.13, 1.1, .13], color: 0x7a5636 }); A('iron', box, [k * .6, 1.02, .07], { scale: [.06, 1.02, .03], color: 0x6a4434 }); A('iron', sweep([[k * .6, .74, 0], [k * .86, .74, 0], [k * .9, .4, 0], [k * .9, -.1, 0]], .055, { rad: 8, seg: 12 }), [0, 0, 0], { color: 0xb06c4a }); A('iron', C10, [k * .9, .3, 0], { scale: [.08, .07, .08], color: 0x8a5a42 }); }
    for (let i = 0; i < 9; i++) { const x = (i % 3 - 1) * .34, y = 1.02 + ((i / 3 | 0) - 1) * .3, a = [.3, 1.1, .1, .8, .4, 1.4, .2, .9, .6][i]; A('brass', hoop(.092, .014, 14), [x, y, .13], { rot: [0, 0, a], color: 0xd8a45c }); for (const q of [0, Q]) A('brass', box, [x, y, .13], { scale: [.17, .016, .012], rot: [0, 0, a + q], color: 0xc08a48, cast: false }); A('iron', C6, [x, y, .09], { scale: [.02, .09, .02], rot: [Q, 0, 0], color: 0x6a4a3a, tiny: true, cast: false }); } for (const x of [-.55, .55]) for (const y of [.6, 1.44]) A('iron', ball, [x, y, .07], { scale: [.026, .026, .02], color: 0xc89a78, tiny: true, cast: false });
  });
  // 保險箱：厚鐵櫃、圓把手與三個轉盤（朝 +z）
  make('strongbox', (b, A) => {
    A('iron', box, [0, .52, 0], { scale: [.86, .92, .74], color: 0x5c5650, bevel: .04 }); A('iron', box, [0, .52, .375], { scale: [.72, .78, .04], color: 0x6c645c, bevel: .02 }); for (const x of [-.36, .36]) for (const z of [-.28, .28]) A('iron', C10, [x, .05, z], { scale: [.06, .12, .06], color: 0x4a443e }); for (const y of [.2, .84]) A('brass', box, [0, y, .4], { scale: [.7, .03, .012], color: 0xc8a050, cast: false }); for (const y of [.3, .74]) A('iron', C10, [-.37, y, .4], { scale: [.03, .14, .03], color: 0x8a8278 });
    for (let i = 0; i < 3; i++) { A('brass', C16, [-.12 + i * .17, .66, .405], { scale: [.062, .04, .062], rot: [Q, 0, 0], color: 0xd8b060 }); A('plain', box, [-.12 + i * .17, .7, .43], { scale: [.008, .03, .006], color: 0x2a2018, tiny: true, cast: false }); } A('iron', hoop(.13, .016, 20), [.05, .42, .45], { color: 0xb8aca0 }); for (let i = 0; i < 3; i++) A('iron', box, [.05, .42, .44], { scale: [.26, .02, .02], rot: [0, 0, i * TAU / 6], color: 0xa89c90, cast: false }); A('paper', box, [.1, 1.0, .1], { scale: [.3, .01, .22], rot: [0, .3, 0], color: 0xece0c0, cast: false }); A('rock', S[2], [.16, 1.03, .06], { scale: [.06, .04, .05], color: 0x9a7a60, tiny: true });
  });

  // 老井：半埋的方石井圈，橫樑吊著空桶
  make('oldwell', (b, A) => {
    for (let l = 0; l < 3; l++) for (let i = 0; i < 10; i++) { if (l === 2 && (i === 2 || i === 3)) continue; const a = (i + l * .5) / 10 * TAU; A('block', box, [Math.cos(a) * .84, .1 + l * .24, Math.sin(a) * .84], { scale: [.32, .23, .52], rot: [0, -a, r(-.04, .04)], color: [0xe0ba8a, 0xcfa67a, 0xecca9c][(i + l) % 3], bevel: .04 }); } A('plain', C16, [0, .36, 0], { scale: [.72, .06, .72], color: 0x140e0a, cast: false }); A('block', box, [1.3, .1, .9], { scale: [.32, .23, .5], rot: [.2, .7, .3], color: 0xd8b080 });
    for (const k of [-1, 1]) { A('wood', box, [k * .96, 1.0, 0], { scale: [.13, 2.1, .13], rot: [0, 0, -k * .05], color: 0x8a6848 }); A('wood', box, [k * .68, 1.86, 0], { scale: [.6, .08, .08], rot: [0, 0, k * -.7], color: 0x7a5a3e }); } A('wood', C10, [0, 1.98, 0], { scale: [.075, 2.3, .075], rot: [0, 0, Q], color: 0x9a7858 }); A('plain', C6, [.1, 1.4, 0], { scale: [.012, 1.2, .012], color: 0xc8b088 }); A('wood', cyl(12, 1, .82), [.1, .76, 0], { scale: [.16, .26, .16], color: 0x8a6444 }); for (const y of [.68, .85]) A('iron', new THREE.CylinderGeometry(1, 1, 1, 12, 1, true), [.1, y, 0], { scale: [y > .8 ? .164 : .15, .025, y > .8 ? .164 : .15], color: 0x7a5a48, cast: false }); A('sand', ball, [0, -.08, 0], { scale: [1.7, .15, 1.5], color: 0xe2d2ba });
  });
  // 井邊的記號：木樁綁布條；藍的能喝、紅的不能
  for (const [n, c] of [['markblue', 0x3a78a4], ['markred', 0xb03a28]]) make(n, (b, A) => { A('wood', C6, [0, .75, 0], { scale: [.035, 1.6, .035], rot: [0, 0, .05], color: 0x8a6848 }); for (const [y, l, q] of [[1.42, .62, .2], [1.36, .46, -.5]]) A('cloth', flat(.12, l, 1, 6), [.05, y - l / 2, .04], { rot: [0, q, 0], color: c, wrap: 0, free: (x, Y) => Math.max(0, 1.42 - Y) * .7 }); A('cloth', hoop(.05, .022, 10), [0, 1.4, 0], { rot: [Q, 0, 0], color: c, wrap: 0 }); });

  // 淘沙隊的營位：倒扣的淘盤、鋪蓋、熄掉的油燈，鏟柄上綁著自己的布條
  const CLOTH = [0xb03a28, 0x4f8a4a, 0xd8a83c, 0x3a78a4], strip = (A, x, y, z, c, l = .5, ry = 0) => { A('cloth', hoop(.034, .018, 9), [x, y, z], { rot: [Q, 0, 0], color: c, wrap: 0, cast: false }); for (const [d, q] of [[l, .2], [l * .7, -.7]]) A('cloth', flat(.09, d, 1, 5), [x + .03, y - d / 2, z + .03], { rot: [0, ry + q, 0], color: c, wrap: 0, free: (X, Y) => Math.max(0, y - Y) * .5 }); };
  CLOTH.forEach((c, i) => make('pancamp' + i, (b, A) => {
    A('iron', new THREE.SphereGeometry(1, 20, 7, 0, TAU, 0, Q), [.1, .0, .1], { scale: [.38, .13, .38], rot: [i * .1 - .1, 0, .06], color: 0x9a7058 }); A('iron', hoop(.38, .018, 24), [.1, .015, .1], { rot: [Q, 0, 0], color: 0x7a5444 }); A('cloth', C10, [-.62, .13, -.16], { scale: [.13, .72, .13], rot: [Q, 0, .3 + i * .2], color: [0x8a7a5a, 0x7a6a54][i % 2], wrap: 0 }); for (const k of [-.2, .2]) { const a = .3 + i * .2; A('plain', hoop(.134, .012, 12), [-.62 - Math.sin(a) * k, .13, -.16 + Math.cos(a) * k], { rot: [0, -a, 0], color: 0x4a3222, cast: false }); }
    A('wood', C6, [.62, .66, -.32], { scale: [.024, 1.36, .024], rot: [.1, 0, -.12], color: 0xa07a54 }); A('iron', box, [.55, .02, -.38], { scale: [.24, .32, .03], rot: [.14, 0, -.12], color: 0x8a7468 }); strip(A, .69, 1.24, -.26, c, .52, i); A('rock', S[i % 3], [-.1, .06, .62], { scale: [.16, .1, .13], color: 0xa88468 }); if (i === 3) { A('paper', box, [.1, .15, .1], { scale: [.22, .008, .16], rot: [.05, .5, .06], color: 0xf0e6c8 }); A('rock', S[1], [.16, .175, .06], { scale: [.05, .03, .04], color: 0x9a7a60, tiny: true }); }
  }));
  // 四條布條帶回營地之後：掛在同一根繩子上
  make('fourstrips', (b, A) => { for (const k of [-1, 1]) A('wood', C6, [k * .8, .95, 0], { scale: [.04, 1.95, .04], rot: [0, 0, -k * .03], color: 0x8a6848 }); A('plain', sweep([[-.8, 1.8, 0], [0, 1.66, 0], [.8, 1.8, 0]], .012, { rad: 4, seg: 10 }), [0, 0, 0], { color: 0xc8b088 }); CLOTH.forEach((c, i) => strip(A, -.48 + i * .32, 1.7 - (i === 1 || i === 2 ? .05 : 0), 0, c, .6, i * .4)); });
}

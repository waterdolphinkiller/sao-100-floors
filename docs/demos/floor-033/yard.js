// 鏽風鎮北口的投擲場：木檯、欄杆、懸板、壕板與草垛擋牆。《飛刃快手賽》在這裡舉行；圈內，刃尖只准朝西。
// 動的靶由 range.js 擺。座標為世界座標，投擲手在檯子東側、面向 −x。
import * as THREE from 'three';
import { RANGE } from './data.js';
import { box } from './batch.js';

const cyl = new THREE.CylinderGeometry(1, 1, 1, 10), c5 = new THREE.CylinderGeometry(1, 1, 1, 5), ball = new THREE.IcosahedronGeometry(1, 1), WOOD = 0x8a6242, PALE = 0xa98462, DARK = 0x5a3c26;
/** 各排靶的位置：酒瓶欄、懸板架、壕板、滑索 */
export const ROWS = { rail: { x: -17, y: 1.02, z0: 37.3, z1: 42.7 }, plates: { x: -21.6, y: 2.72, z: [37.9, 40, 42.1] }, pit: { x: -25.6, y: .92, z: [36.4, 38.2, 40, 41.8, 43.6] }, wire: { x: -29.2, y: 3.05, z0: 35.6, z1: 44.4 } };

export function buildRange(ctx) {
  const { B, Q, kit, signs, solids, lamps, spots, heap } = ctx, { x: X, z: Z } = RANGE, h = (x, z) => ctx.height(x, z), W = (x, y, z, sx, sy, sz, c = WOOD, rot, key = 'wood', o) => B.add(key, box, [x, y, z], { scale: [sx, sy, sz], color: c, rot: rot || undefined, ...o }), post = (x, z, r, t, c = WOOD) => B.add('wood', cyl, [x, t / 2 + h(x, z), z], { scale: [r, t, r], rot: [(Q() - .5) * .03, 0, (Q() - .5) * .03], color: c });
  const solid = (x, z, hx, hz, o) => solids.push({ x, z, hx, hz, ...o });
  // 木檯：兩個酒桶架一塊厚板，上面鋪布、擺刃
  for (const z of [Z - 3.3, Z, Z + 3.3]) B.place(kit.barrel, kit.at(X, 0, z, z)); W(X, 1.0, Z, .74, .075, 8.2, PALE, null, 'deck'); W(X, 1.0, Z, .8, .11, .09, DARK); for (const k of [-1, 1]) W(X, 1, Z + k * 4.08, .78, .11, .07, DARK);
  B.add('cloth', new THREE.PlaneGeometry(.52, 5.4, 1, 10).rotateX(-Math.PI / 2), [X, 1.043, Z], { color: 0x8a4434, free: () => 0, cast: false }); for (const k of [-1, 1]) B.add('cloth', new THREE.PlaneGeometry(5.4, .3, 10, 2).rotateY(Math.PI / 2), [X + k * .385, .9, Z], { color: 0x8a4434, free: (x, y) => Math.max(0, 1.02 - y) * .6 });
  for (let i = 0; i < 14; i++) { const z = Z - 2.4 + i * .37 + (Q() - .5) * .05, a = Math.PI / 2 + (Q() - .5) * .3; B.add('brass', box, [X - .02, 1.058, z], { scale: [.2, .008, .028], rot: [0, a - 1.57, 0], color: 0xd8dde0, tiny: true }); B.add('wood', c5, [X + .13, 1.06, z], { scale: [.011, .09, .011], rot: [0, a - 1.57, 1.57], color: DARK, tiny: true }); }
  solid(X, Z, .42, 4.15, { top: 1.12 }); B.place(kit.fullmug, kit.at(X + .12, 1.04, Z + 3.4, 1)); B.place(kit.tub, kit.at(X + .9, 0, Z + 4.6, 0, .9)); solid(X + .9, Z + 4.6, .4, .4, { top: .6 });
  // 門架與招牌：面向街道
  for (const k of [-1, 1]) { const z = Z + k * 4.75; post(X + .3, z, .12, 4.3, 0x9a7048); W(X + .3, .25, z, .42, .5, .42, DARK); B.add('wood', box, [X + .3, 3.45, z - k * .55], { scale: [.09, .1, 1.3], rot: [k * .85, 0, 0], color: WOOD }); B.place(kit.lantern, kit.at(X + .62, 2.55, z, 0)); B.add('iron', box, [X + .5, 3, z], { scale: [.4, .03, .03], color: 0x5a4a42 }); lamps.push([X + .9, 2.7, z]); }
  W(X + .3, 4.08, Z, .2, .24, 10.2, 0x9a7048); B.add('sign', signs.range, [X + .44, 3.3, Z], { scale: [4.6, .96, 1], rot: [0, Math.PI / 2, 0], wrap: 3, cast: false }); W(X + .36, 3.3, Z, .1, 1.12, 4.78, DARK); for (const k of [-1, 1]) B.add('iron', c5, [X + .38, 3.92, Z + k * 1.8], { scale: [.014, .3, .014], color: 0x5a4a42 });
  for (let i = 0; i < 19; i++) { const t = (i + .5) / 19; B.add('cloth', new THREE.CylinderGeometry(0, .2, .42, 3, 2).scale(.06, -1, 1), [X + .42, 3.86 - .5 * t * (1 - t), Z - 4.6 + t * 9.2], { color: [0xc0503c, 0xe6c878, 0x5f9084, 0xf0e4c8][i % 4], free: (x, y) => Math.max(0, Math.min(1, (3.8 - y) * 1.4)) }); }
  // 記分牌：立在檯子右邊，朝街
  { const z = Z - 6.4, x = X + .5; for (const k of [-1, 1]) post(x - .06, z + k * 1.12, .075, 3, 0x9a7048); W(x - .04, 2.02, z, .06, 1.62, 2.4, DARK); B.add('sign', signs.score, [x, 2.02, z], { scale: [2.2, 1.44, 1], rot: [0, Math.PI / 2, 0], wrap: 3, cast: false }); W(x - .02, 2.92, z, .3, .06, 2.7, PALE, [0, 0, -.2]); solid(x, z, .2, 1.25); spots.score = new THREE.Vector3(x + .1, 2, z); }
  // 兩側矮欄與草垛擋牆
  for (const k of [-1, 1]) { for (let i = 0; i < 6; i++) { const x = X - 1.8 - i * 3.05; B.place(kit.fence, kit.at(x, h(x, Z + k * 5.1), Z + k * 5.1, 0)); } solid(X - 9.5, Z + k * 5.1, 9.6, .12, { top: 1.3 }); }
  for (let r = 0; r < 3; r++) for (let i = 0; i < 9 - (r === 2 ? 1 : 0); i++) { const z = Z - 4.75 + i * 1.18 + (r % 2 ? .5 : 0) + (r === 2 ? .5 : 0), x = RANGE.far + .7 - r * .12 + (Q() - .5) * .08; if (z < Z + 5.1) B.place(kit.hay, kit.at(x, h(x, z) + r * .75, z, Math.PI / 2 + (Q() - .5) * .06)); } for (let i = 0; i < 6; i++) { const z = Z - 4.8 + i * 1.92; post(RANGE.far - .1, z, .13, 3.5, DARK); } for (let i = 0; i < 4; i++) W(RANGE.far - .02, 2.5 + i * .3, Z, .1, .27, 10.2, [WOOD, PALE, 0x7a5638, WOOD][i]);
  solid(RANGE.far + .4, Z, .8, 5.2); for (let i = 0; i < 40; i++) { const x = RANGE.far + 1.4 + Q() * 3, z = Z + (Q() - .5) * 9; B.add('hay', c5, [x, h(x, z) + .02, z], { scale: [.012, .3 + Q() * .4, .012], rot: [1.571, Q() * 6, 0], color: 0xd2ac58, tiny: true, cast: false }); }
  // 酒瓶欄
  { const R = ROWS.rail; for (const z of [R.z0, (R.z0 + R.z1) / 2, R.z1]) post(R.x, z, .07, R.y - .02, WOOD); W(R.x, R.y - .03, Z, .24, .06, R.z1 - R.z0 + .5, PALE, null, 'deck'); W(R.x, .5, Z, .06, .08, R.z1 - R.z0, WOOD, [.02, 0, 0]); solid(R.x, Z, .16, 2.9, { top: 1.1 }); for (let i = 0; i < 16; i++) { const x = R.x - .3 - Q() * 1.4, z = Z + (Q() - .5) * 5.4; B.add('gloss', ball, [x, h(x, z) + .02, z], { scale: [.03 + Q() * .05, .012, .02 + Q() * .04], rot: [0, Q() * 6, 0], color: [0x3f6a44, 0x9a5a1e, 0xb8c8c0, 0x3a6a80][i % 4], tiny: true, cast: false }); } }
  // 懸板架
  { const R = ROWS.plates; for (const z of [Z - 3.2, Z + 3.2]) { post(R.x, z, .09, R.y + .1); B.add('wood', box, [R.x, R.y - .32, z - Math.sign(z - Z) * .34], { scale: [.08, .08, .95], rot: [Math.sign(z - Z) * .8, 0, 0], color: DARK }); solids.push({ x: R.x, z, r: .15 }); } W(R.x, R.y + .06, Z, .15, .15, 6.9, WOOD); }
  // 壕板：靶從板後翻起
  { const R = ROWS.pit; for (let i = 0; i < 3; i++) W(R.x + .14, .16 + i * .28 + h(R.x, Z), Z, .05, .265, 9, [PALE, WOOD, 0x9a7450][i], [0, 0, (i - 1) * .02]); for (let i = 0; i < 5; i++) W(R.x + .08, .46, Z - 4.3 + i * 2.15, .09, .94, .11, DARK); solid(R.x, Z, .3, 4.6, { top: 1 }); heap(R.x + .4, Z, .8, 8.4, .16); }
  // 滑索：給飛過去的蜂影
  { const R = ROWS.wire; for (const z of [R.z0 - .3, R.z1 + .3]) { post(R.x, z, .1, R.y + .55); solids.push({ x: R.x, z, r: .15 }); } B.add('iron', c5, [R.x, R.y + .42, Z], { scale: [.012, R.z1 - R.z0 + .6, .012], rot: [Math.PI / 2, 0, 0], color: 0x5a4a42 }); }
  lamps.push([-18, 3.2, Z - 4.6], [-26, 3.2, Z + 4.6]); for (const [x, k] of [[-18, -1], [-26, 1]]) { post(x, Z + k * 4.9, .07, 3.1); B.place(kit.lantern, kit.at(x, 2.75, Z + k * 4.6, 0)); W(x, 3.12, Z + k * 4.7, .05, .05, .5, DARK); }
  spots.range = { stand: new THREE.Vector3(X + 1.35, 0, Z), board: spots.score };
}

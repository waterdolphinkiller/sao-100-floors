// 鏽風鎮的居民：九個人共用一份蒙皮模型（assets/cast.glb），閒著時各有各的習慣動作。+Z 為正前方。
// 模型由 docs/shared 與其他樓層公開的 CC BY-SA 4.0 角色改作、重新配色與改臉，來源見 README。ai_assisted: true，human_reviewed: false。
import * as THREE from 'three';
import { loadCast } from './cast.js';
import { createPerson } from './folk.js';

export const cast = await loadCast(new URL('./assets/cast.glb', import.meta.url).href);
const lerp = THREE.MathUtils.lerp;

// 主線三人閒著時的習慣動作，取自角色卡。A 為姿勢目標（1 為左手、-1 為右手），q 為動作程度，y 為骨盆高度
const HABIT = {
  maren(A, T, q, y) { A.h[1].set(.2, y + .07, .14); A.z[1].set(-.5, .5, .6); A.h[-1].set(lerp(-.2, -.085, q), y + lerp(.06, .67, q), lerp(.12, .19, q)); A.z[-1].set(lerp(.5, .1, q), lerp(.5, .2, q), lerp(.6, 1, q)); A.hd[0] -= q * .2; A.hd[1] *= 1 - q; }, // 拇指扣腰帶；抬手遮光看天色
  eli(A, T, q, y) { A.h[1].set(.12, y + .11, .23); A.z[1].set(-.6, .7, .3); A.h[-1].set(-.14 + .16 * q * (.5 + .5 * Math.sin(T * 1.9)), y + .1 + Math.abs(Math.sin(T * 3.8)) * .03 * q, .22); A.z[-1].set(.5, .8, .2); A.hd[0] += q * .34; }, // 一瓶一瓶數藥
  brandt(A, T, q, y) { A.h[1].set(.33, y + .04, .12); A.z[1].set(-.4, .3, 1); A.h[-1].set(lerp(-.33, -.2, q), y + lerp(-.04, .24, q) - Math.max(0, Math.sin(T * 3.4)) ** 6 * .16 * q, lerp(.1, .36, q)); A.z[-1].set(.5, .4, .8); A.hd[0] += q * .16; A.hd[2] -= q * .2; A.grip[-1] = q > .3 ? 1 : 0; }, // 敲一下石頭聽聲音
};
/** 身高比例；披斗篷的人走路時手肘往外開 */
const SIZE = { maren: .97, eli: 1, brandt: .9, owen: 1.01, lulu: .945, hank: 1.06, dot: .96, silas: .96, nell: .93 }, CAPE = ['hank', 'silas'], who = (id, seed) => createPerson({ cast, id, scale: SIZE[id], seed, cape: CAPE.includes(id) });
export function createTownsfolk({ id = 'eli' } = {}) {
  if (!HABIT[id]) id = 'eli'; const p = who(id, id.length * 1.7); p.arms = 'habit'; p.o.habit = HABIT[id]; let last = 0;
  return { group: p.group, person: p, pose(t, talk) { const dt = Math.min(.1, Math.max(0, t - last)); last = t; p.talk = talk ? 1 : 0; p.update(t, dt); } };
}
/** 會走動、坐下與工作的鎮民 */
export const FOLK = ['owen', 'lulu', 'hank', 'dot', 'silas', 'nell'];
export const createFolk = id => who(id, FOLK.indexOf(id) + 1);

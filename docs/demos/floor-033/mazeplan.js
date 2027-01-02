// 第 33 層舊蓄水道的版面：水渠、沉沙池、朽木閘、地勢。只有數字，畫面在 waterworks.js，規則在 hunt.js。
// 水道離荒漠很遠（共用同一套座標），由鬥場南口的石階轉場進出；中心 z 取 582 的倍數，高度圖才能直接換一張接著用。
// ai_assisted: true，human_reviewed: false。
import { createMaze } from './maze.js';

const ROOMS = {
  camp: [0, 78, 8.6], a: [0, 54, 4.6], b: [-28, 54, 4.2], c: [30, 56, 4.2], p1: [-28, 28, 9.4], d: [12, 33, 4.4], e: [-56, 54, 4.2], f: [58, 56, 4.2],
  p2: [40, 27, 9.4], g: [-2, 10, 4.6], p3: [-50, 4, 9.6], h: [-80, 38, 4.2], den1: [-82, 8, 9.6], i: [82, 40, 4.2], den5: [83, 6, 9.6], j: [-22, -12, 4.2], k: [22, -8, 4.4],
  p4: [0, -34, 9.6], l: [-44, -26, 4.2], m: [56, -2, 4.2], p5: [50, -36, 9.4], n: [-76, -30, 4.2], den2: [-66, -66, 9.6], o: [-26, -58, 4.2], den3: [-2, -80, 9.6], q: [26, -60, 4.2], den4: [66, -76, 9.6], r: [84, -34, 4.2],
  x1: [-46, 74, 3.6], x2: [48, 78, 3.6], x3: [-8, 34, 3.4], x4: [-56, 30, 3.6], x5: [-62, -14, 3.4], x6: [-20, -34, 3.4], x7: [24, -38, 3.4], x8: [20, 12, 3.4], x9: [66, 24, 3.6], x10: [70, -54, 3.4], x11: [-46, -46, 3.6], x12: [10, -56, 3.4], x13: [-80, 62, 3.6], x14: [80, 64, 3.6],
};
/** 大多數渠段是直的；第三個數是彎曲（公尺），只有塌過、被改道的幾段才彎 */
const PATHS = [
  ['camp', 'a'], ['a', 'b'], ['a', 'c'], ['a', 'd', -1.5], ['a', 'x3'], ['b', 'e'], ['b', 'p1'], ['b', 'x1'], ['c', 'f'], ['c', 'x2'], ['c', 'd', 1.5], ['c', 'p2'], ['d', 'g'], ['d', 'p2'], ['e', 'h'], ['e', 'x4'], ['e', 'x13'], ['x4', 'p3'],
  ['h', 'den1'], ['f', 'i'], ['f', 'x14'], ['i', 'den5'], ['i', 'x9'], ['p1', 'g', -2], ['p1', 'p3'], ['g', 'j'], ['g', 'x8'], ['g', 'k', 1.5], ['p2', 'm'], ['p3', 'l'], ['p3', 'x5', 1.2], ['j', 'p4'], ['j', 'l'], ['k', 'p4'], ['k', 'm'], ['k', 'x7'],
  ['l', 'n'], ['l', 'x6'], ['l', 'x11'], ['m', 'p5'], ['m', 'r', -2], ['n', 'den1'], ['n', 'den2'], ['p4', 'o'], ['o', 'x12'], ['o', 'den2'], ['o', 'den3'], ['p5', 'q'], ['q', 'den3'], ['p5', 'x10'], ['r', 'den4'], ['r', 'den5'],
];
const OUT = { den1: [-1, 0], den2: [-.62, -.78], den3: [0, -1], den4: [.4, -.92], den5: [1, 0] };
/** 每座沉沙池後面都有一道漏沙的閘口，人只能順著沙滑下去 */
for (const [id, d] of Object.entries(OUT)) { const [x, z, r] = ROOMS[id], l = Math.hypot(...d), [u, v] = d.map(k => k / l); d[0] = u; d[1] = v; ROOMS['t' + id] = [x + u * (r + 2), z + v * (r + 2), 1.5]; PATHS.push([id, 't' + id, 0, 1.9]); }
/** 營地南邊的石階：往上走就回到鬥場南口 */
ROOMS.stair = [0, 94, 1.6]; PATHS.push(['camp', 'stair', 0, 2.3]);
export const maze = createMaze({ x: 0, z: -1164, half: 98, rooms: ROOMS, paths: PATHS, width: 2.9, rough: .3 });
const W = (x, z) => [x + maze.x, z + maze.z];

/** 五座沉沙池。feats 依序是：有沒有碎鐘、有沒有滲水、有沒有大骨頭。五組都不同，情報湊齊就只剩一處 */
export const DENS = [
  { id: 'den1', feats: [1, 0, 1], name: { zh: '葬鐘池', en: 'Bell Grave Basin' } },
  { id: 'den2', feats: [0, 1, 0], name: { zh: '滴水池', en: 'Dripping Basin' } },
  { id: 'den3', feats: [0, 0, 1], name: { zh: '白骨池', en: 'White Bone Basin' } },
  { id: 'den4', feats: [1, 1, 0], name: { zh: '銅泉池', en: 'Copper Spring Basin' } },
  { id: 'den5', feats: [0, 1, 1], name: { zh: '濕骨池', en: 'Wet Bone Basin' } },
].map(d => { const [x, z, r] = ROOMS[d.id], [cx, cz] = W(x, z), [u, v] = OUT[d.id]; return { ...d, x: cx, z: cz, r, u, v, pool: [cx + u * 4.6, cz + v * 4.6], hole: [cx + u * (r - 2.6), cz + v * (r - 2.6)], yaw: Math.atan2(u, v) }; });
export const CAMP = { ...maze.room('camp'), r: 8.6 };
/** 朽木閘擋住的近路：揮劍劈開就能穿過去 */
export const CURTAINS = [['c', 'd', .5], ['j', 'l', .5], ['q', 'den3', .42], ['r', 'den5', .5], ['n', 'den1', .5]].map(([a, b, t]) => { const l = maze.lines.find(q => q.a === a && q.b === b).pts, i = Math.min(l.length - 2, Math.floor(t * (l.length - 1))), [x0, z0] = l[i], [x1, z1] = l[i + 1], [x, z] = W((x0 + x1) / 2, (z0 + z1) / 2); return { id: `${a}-${b}`, x, z, yaw: Math.atan2(x1 - x0, z1 - z0), off: false }; });
export const PATROLS = ['p1', 'p2', 'p3', 'p4', 'p5'].map(id => ({ id, ...maze.room(id) }));
/** 死路盡頭：前人留下的補給箱（點著油燈），以及失蹤淘沙隊的東西 */
export const CACHES = ['x1', 'x5', 'x10', 'x12', 'x13'].map(id => ({ id, ...maze.room(id) }));
export const LOST = ['x2', 'x6', 'x9', 'x11'].map(id => ({ id, ...maze.room(id) }));

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
/** 地勢：渠底是平的石板，牆腳堆著吹進來的沙，巢穴微微隆起，沉沙池中央往閘口陷成一個漏斗 */
export function mazeHeight(X, Z) {
  const x = X - maze.x, z = Z - maze.z, d = maze.at(x, z), n = Math.sin(x * .23 + Math.sin(z * .19) * 1.7) * .5 + Math.sin(z * .37 + x * .11) * .5; let h = .02 + n * .05;
  if (d > -1.9) h += smooth(-1.9, 1, d) * (.55 + .4 * n) + smooth(1.5, 3.6, d) * (6.1 + n * .9); // 牆腳的沙有厚有薄；牆後面是埋住整座城的沙原
  if (Math.abs(x) < 3 && z > 86.2) h = Math.max(h, (z - 86.2) * .6);
  for (const p of PATROLS) { const q = Math.hypot(X - p.x, Z - p.z); if (q < 9) { h += smooth(8.6, 3, q) * .34; break; } }
  for (const p of DENS) { const q = Math.hypot(X - p.hole[0], Z - p.hole[1]); if (q > 14) continue; const a = (X - p.hole[0]) * p.u + (Z - p.hole[1]) * p.v; if (q < 5.4 && d < 1.4) h = h * smooth(1.5, 5.4, q) - (1 - q / 5.4) ** 1.4 * 2.5 + smooth(1.8, 4.8, a) * 3; break; }
  return h;
}

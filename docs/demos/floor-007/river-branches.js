// river-branches.js — 平原河水系的河道資料（同一條河：雪山源流 → 山前扇頂分流 → 東南支、西南支）。純資料與純函式，無 Three 依賴。
// 地質順序：雪線下融雪溪出露 → V 形谷急流往東南 → 出山口坡降驟減、卸下粗料堆成沖積扇 → 扇頂分流（distributary bifurcation）。
//   東南支沿扇緣與韋爾迪亞草原北側緩降，在風車台北方匯入既有的平原河河槽，經平原南岸出海；
//   西南支繞過塔腳山嘴、沿單面山（白崖背坡）坡腳的順走向谷南行，匯入西溪既有沖溝出海，不切崖面。
// 邊界泉源（北端水口）改為平原河的北側支流，西溪上段是西南支的小支流：兩者河道、水位都不動。
// 每點 [x, z, 水面 y, 水面半寬]：水面逐點嚴格下降、河寬逐點不減；tests/river-system.test.mjs 逐段把關。
import { curveRoad } from './road-curve.js';

export const RIVER_NAME = Object.freeze({ zh: '平原河', en: 'Plain River' });
/** 源頭（雪線 84m 以下的融雪出露點）與扇頂分流點。 */
export const RIVER_SOURCE = Object.freeze({ x: -186, z: -346, y: 72 });
export const RIVER_FORK = Object.freeze({ x: -94, z: -247, y: 10.6 });
/** 東南支匯入平原河既有河槽的位置（順流銳角）。 */
export const SE_JOIN = Object.freeze({ x: 183.4, z: -163 });
/** 西南支與西溪上段的匯流點；以下沿西溪既有河槽與白崖沖溝出海。 */
export const SW_JOIN = Object.freeze({ x: -114.6, z: 47 });

const lerp = (a, b, t) => a + (b - a) * t;
/** 控制點 → 平滑河道：水面與半寬沿弧長線性內插，再保證逐點嚴格下降。 */
function reach(control, { radius = 22, bow = 2.2, step = 4 } = {}) {
  const pts = curveRoad(control.map(([x, z, y]) => [x, z, y]), { radius, bow, step }), len = [0];
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const h0 = control[0][3], h1 = control.at(-1)[3], total = len.at(-1);
  let y = Infinity;
  return pts.map(([x, z, h], i) => [x, z, y = Math.min(y - .002, h), lerp(h0, h1, len[i] / total)]);
}
/** 源流：融雪溪 → V 谷急流 → 扇頂。坡降由約 60% 遞減到約 20%。 */
export const RIVER_TRUNK = reach([[-186, -346, 72, 1.6], [-170, -326, 56, 1.7], [-157, -303, 41.5, 1.85], [-141, -284, 29.5, 2], [-121, -268, 19.6, 2.1], [RIVER_FORK.x, RIVER_FORK.z, RIVER_FORK.y, 2.4]], { radius: 16, bow: 1.6, step: 3 });
/** 東南支：扇緣 → 草原北側 → 風車台北方，匯入平原河。 */
export const RIVER_SE = reach([[RIVER_FORK.x, RIVER_FORK.z, RIVER_FORK.y, 2.4], [-60, -247, 9.85], [-16, -233, 9.1], [34, -227, 8.45], [84, -215, 7.9], [128, -213, 7.45], [161, -199, 7.1], [SE_JOIN.x, SE_JOIN.z, 6.76, 5.2]]);
/** 西南支：扇頂 → 塔腳 → 西谷 → 單面山坡腳 → 西溪匯流點。 */
export const RIVER_SW = reach([[RIVER_FORK.x, RIVER_FORK.z, RIVER_FORK.y, 2.4], [-110, -224, 9.5], [-111, -192, 8.1], [-113, -166, 7.05], [-127, -149, 6.2], [-152, -139, 5.3], [-181, -122, 4.3], [-206, -92, 3.3], [-219, -55, 2.35], [-213, -15, 1.5], [-194, 16, .85], [-166, 32, .42], [-138, 36, .1], [SW_JOIN.x, SW_JOIN.z, -.178, 3]]);
/** 西溪：村南泉眼（扇端湧泉）→ 與西南支匯流 → 白崖沖溝 → 西南海。匯流點以下就是西南支下游，河道與水位沿用既有值。 */
export const BROOK = (() => {
  const pts = curveRoad([[-110, -73, 1.2], [-113, -58, .85], [-111.6, -44, .5], [-111.6, -28, .3], [-113.6, -12, .15], [-118, 10, 0], [-116, 36, -.12], [-109, 56, -.22], [-107, 72, -.31], [-110, 94, -.34], [-112, 114, -.36], [-110, 134, -.37]], { radius: 14, bow: 2, step: 3 });
  let y = Infinity; return pts.map(([x, z, h]) => [x, z, y = Math.min(y - .001, h)]);
})();
export const BROOK_HALF = 2.3;
/** 西溪水面半寬：匯流點以上維持原溪寬，以下是西南支本流，放寬到 3m 左右、河口再開一點。 */
export const brookHalfAt = (z) => (z < SW_JOIN.z - 8 ? BROOK_HALF : z < SW_JOIN.z + 2 ? lerp(BROOK_HALF, 3, (z - SW_JOIN.z + 8) / 10) : lerp(3, 3.2, Math.min(1, (z - SW_JOIN.z - 2) / 76)));

/** 折線最近點（全域，不設距離上限；地形合成與散佈共用）。回傳 { d, y, half, t }。 */
export function nearestOn(line, x, z) {
  let q = Infinity, y = 0, half = 0, t0 = 0;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
    const t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)), e = (x - a[0] - dx * t) ** 2 + (z - a[1] - dz * t) ** 2;
    if (e < q) { q = e; y = lerp(a[2], b[2], t); half = lerp(a[3] ?? 0, b[3] ?? 0, t); t0 = (i - 1 + t) / (line.length - 1); }
  }
  return { d: Math.sqrt(q), y, half, t: t0 };
}

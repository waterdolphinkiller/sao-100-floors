// relocation.js — 2027-01-02 層主定版搬遷＋西北擴圖 35%：純資料與純函式，無 Three 依賴。
// 原作骨架不變：迷宮塔在西北最高處、樹宮在塔的東南低處、東南是城鎮安全圈；難度與高度同向，越往西北越難。
// 擴圖定義：以主城原點量，西北各區沿原方位往外推 1.35 倍（EXPANSION 對照表）；東南主城、水道、賭場、安全圈一格不動。
// 地勢成因（由東南往西北）：沖積平原 → 沖積扇與河谷階地 → 丘陵 → 支稜與沖溝 → 連續主稜與雪峰。
//   山體由「稜線」定義、低地由「河道」定義：坡面一律由稜線降到河道，不會有孤立土包，也不會有沒有出口的窪地。
// 高度合成位置：map-sites.js siteLand() 最後一步呼叫 relocationLand()，畫面、走路、地圖讀同一個數。
import { RIVER_TRUNK, RIVER_SE, RIVER_SW, RIVER_FORK, BROOK, SW_JOIN, nearestOn } from './river-branches.js';

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smoothstep = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

/** 擴圖倍率與移區對照（[x, z]，前＝#1218 初版，後＝本版）。tests/relocation.test.mjs 逐列核對倍率。 */
export const EXPANSION = Object.freeze({
  ratio: 1.35, tol: .03,
  moves: [
    { id: 'tower', name_zh: '迷宮塔', from: [-112, -163], to: [-151, -220], axis: '登山口—塔門軸' },
    { id: 'tower-door', name_zh: '塔門（Boss 入口）', from: [-127, -150], to: [-166, -207], axis: '登山口—塔門軸' },
    { id: 'trailhead', name_zh: '登山口', from: [-90, -130], to: [-126, -172.2], axis: '登山口—塔門軸' },
    { id: 'skeleton', name_zh: '骸骨草原', from: [-196, 102], to: [-264.6, 137.7], axis: '骸骨草原軸' },
    { id: 'treePalace', name_zh: '哈林樹宮', from: [-60, -150], to: [-81, -202.5], axis: '樹宮軸' },
    { id: 'harin-forest', name_zh: '哈林樹林', from: [-88, -132], to: [-119, -178], axis: '樹林軸' },
    { id: 'prairie', name_zh: '韋爾迪亞草原標點', from: [40, -142], to: [54, -191.7], axis: '草原軸' },
  ],
});

/** 西北高山：稜線骨架。峰頂與積雪帶只是遠景、不可到達；迷宮塔站在雪線以下、兩峰前方的山肩。 */
export const NW_MASSIF = Object.freeze({
  summit: { x: -255, z: -335, y: 172 }, // 主峰（塔的西北後方）
  north: { x: -90, z: -385, y: 150 },   // 北峰（塔的東北後方）
  shoulder: { x: -151, z: -220, y: 39 },
  pad: { core: 19, blend: 12, y: 38 }, // 塔基平台：塔身底半徑 15.5 加 3.5m 環台
  meadowline: 40, rockline: 60, snowline: 84, // 高度分帶：40m 以上高山草甸、60m 以上裸岩、84m 以上積雪（只是遠景）
  walkTop: 39, // 可走高度上限：塔基平台 38m 加 1m 容差，以上即地形邊界
});
export const TREE_PALACE_SITE = Object.freeze({ x: -81, z: -202.5, y: 10.8 });
/** 迷宮塔塔基中心與塔基高度（塔身模型、塔頂戰場、地圖 pin 都讀這裡）。 */
export const TOWER_BASE = Object.freeze({ x: NW_MASSIF.shoulder.x, z: NW_MASSIF.shoulder.z, y: NW_MASSIF.pad.y });
/** 塔門＝Boss 入口（登山路終點，map-sites SITE_ROADS summit 最後一點同位）。 */
export const TOWER_DOOR = Object.freeze({ x: -166, z: -207 });
export const TRAILHEAD_SITE = Object.freeze({ x: -126, z: -172.2 });

/** 稜線：[x, z, 稜高, 坡腳半寬]。main＝主稜（雪峰連續不斷），其餘是往東南降的支稜；兩支稜之間就是沖溝。 */
export const RIDGES = Object.freeze({
  main: [[-382, -262, 92, 84], [-344, -292, 128, 86], [-300, -318, 150, 88], [-255, -335, 172, 92], [-222, -368, 124, 80], [-178, -388, 112, 74], [-132, -394, 128, 78], [-90, -385, 150, 84], [-38, -392, 116, 76], [14, -398, 84, 68], [66, -396, 60, 60], [122, -392, 36, 52], [170, -386, 18, 40]],
  tower: [[-255, -335, 172, 92], [-226, -301, 110, 66], [-196, -266, 68, 50], [-170, -240, 44, 42], [-151, -220, 39, 40], [-141, -202, 25, 30], [-134, -188, 13, 20]],
  palace: [[-90, -385, 150, 84], [-80, -348, 102, 58], [-66, -314, 62, 46], [-52, -287, 33, 36], [-43, -266, 15, 24]],
  west: [[-255, -335, 172, 92], [-272, -290, 116, 70], [-268, -243, 70, 54], [-252, -202, 40, 44], [-237, -170, 20, 32]],
  outer: [[-300, -318, 150, 88], [-330, -262, 104, 72], [-343, -205, 66, 60], [-340, -152, 38, 50], [-326, -106, 18, 38]],
  prairie: [[14, -398, 84, 68], [24, -352, 46, 52], [34, -312, 20, 36]],
});
const RIDGE_LIST = Object.values(RIDGES);
const thin = (line, n) => line.filter((_, i) => i % n === 0 || i === line.length - 1);
const LOW = [thin(RIVER_SE, 5), thin(RIVER_SW, 5), thin(RIVER_TRUNK, 6), thin(BROOK.filter((p) => p[1] < SW_JOIN.z + 4), 5)];
const VALLEY = thin(RIVER_TRUNK, 3), VALLEY_SW = thin(RIVER_SW.filter((p) => p[1] < -130), 3);

/** 低地面：河道水位加上離河緩升，兩支流之間用反距離加權接起來（扇面與階地）。 */
function lowlandAt(x, z) {
  let sw = 0, sy = 0, near = 1e9;
  for (const line of LOW) { const r = nearestOn(line, x, z), w = 1 / (r.d * r.d + 30); near = Math.min(near, r.d); sw += w; sy += w * (r.y + .75 + .026 * Math.max(0, r.d - 6)); }
  return { y: sy / sw, near };
}
/** 山體：低地面以上、沿稜線降到坡腳的凹形坡；多條支稜取最高，交界自然成溝。 */
function ridgeAt(x, z, low) {
  let top = 0;
  for (const line of RIDGE_LIST) for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], dx = b[0] - a[0], dz = b[1] - a[1], t = clamp01(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz));
    const w = lerp(a[3], b[3], t), d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); if (d >= w) continue;
    const u = 1 - d / w, h = (lerp(a[2], b[2], t) - low) * u ** 1.35; if (h > top) top = h;
  }
  return top;
}
/** 稜面紋理：沿坡向的次級小溝，幅度隨相對高度放大；低處（可走帶）幾乎沒有。 */
const ridged = (x, z) => 1 - Math.abs(Math.sin(x * .071 + Math.sin(z * .043) * 1.9) * .6 + Math.sin(z * .087 - x * .031 + 1.3) * .4) * 2;
/** 驛站窪地的排水口：山前扇面抬高後，驛站是扇緣低地，雨水由這裡的石砌暗渠接進城內水道（不動水道本身）。 */
export const WAYSTATION_DRAIN = Object.freeze({ x: 99, z: -110 });
/** 保留原地形的範圍：主城、特里布拉、山路驛站、白崖與南岸。1＝完全由本檔接手。 */
const outside = (x, z) => {
  const city = z < -100 && x > -62 ? lerp(smoothstep(-115, -126, z), smoothstep(-126, -168, z), smoothstep(26, 78, x)) : smoothstep(118, 150, Math.hypot(x, z)); // 城北：逆風山脊以北才抬高，東端往山路驛站緩降
  return city * smoothstep(33, 54, Math.hypot(x + 107, z + 98)) * smoothstep(1, 1.5, Math.hypot((x - 128) / 40, (z + 110) / 36)) * smoothstep(104, 24, z) * smoothstep(178, 140, x);
};
/** 扇緣填方：驛站往排水口、特里布拉外緣往西溪泉眼緩降，抬高的扇面與既有低地之間不留積水角。 */
const apronAt = (x, z) => (x > 60 && x < 172 && z < -100 && z > -176 ? 1.35 + .045 * Math.hypot(x - WAYSTATION_DRAIN.x, z - WAYSTATION_DRAIN.z)
  : x < -74 && x > -172 && z < -72 && z > -146 ? 1.15 + .05 * Math.max(0, Math.hypot(x - BROOK[0][0], z - BROOK[0][1]) - 12) : -1e9);

/** 西北地形是否接手這一點（粗框，省去城內與東南的計算）。 */
export const inNorthwest = (x, z) => x < 178 && z < 92 && (z < -118 || x < -112 || (x > 84 && z < -100) || (x < -74 && z < -72));
function northwestAt(x, z, h) {
  const { y: low, near } = lowlandAt(x, z), M = Math.max(outside(x, z), (1 - smoothstep(9, 24, near)) * smoothstep(92, 60, z)) * smoothstep(2.8, 6.6, nearestOn(BROOK, x, z).d); // 西溪溪槽保留原斷面，不被抬高的岸埋掉
  const base = Math.max(h, apronAt(x, z)); if (M <= 0) return base;
  let t = low; const up = ridgeAt(x, z, low);
  if (up > 0) t += up + Math.min(9, up * .11) * ridged(x, z) * smoothstep(14, 44, up);
  // 源流與塔腳河段：V 形谷，谷壁由河床往上收
  const v = nearestOn(VALLEY, x, z); t = Math.min(t, v.y + .8 + .58 * Math.max(0, v.d - 4) + .012 * v.d * v.d);
  t = Math.max(t, v.y + lerp(-9, .75, smoothstep(10.4, 12, v.y)) + .12 * clamp01((v.d - 6) / 10) * 10 - .3 * Math.max(0, v.d - 16)); // 兩側側磧與堤岸：溪床靠坡腳走時，外側也留得住水
  const s = nearestOn(VALLEY_SW, x, z); t = Math.min(t, s.y + .8 + .5 * Math.max(0, s.d - 7) + .02 * s.d * s.d);
  const S = NW_MASSIF.shoulder, p = NW_MASSIF.pad, d = Math.hypot(x - S.x, z - S.z);
  if (d < p.core + p.blend) t = lerp(p.y, t, smoothstep(p.core, p.core + p.blend, d)); // 塔基整平
  return Math.max(h, lerp(base, t, M));
}
/** 在 siteLand 的結果上疊加西北地形：只抬不壓，既有地形較高處保留。 */
export function relocationLand(x, z, h) { return inNorthwest(x, z) ? northwestAt(x, z, h) : h; }

/** 西北可走範圍：低地、丘陵與塔基山肩以下；高山草甸以上的峰體與積雪帶一律不可走。 */
export const NW_BOUNDS = Object.freeze({ x0: -352, z0: -330 });
export function inMassifWalkable(x, z, h) { return inNorthwest(x, z) && x > NW_BOUNDS.x0 && z > NW_BOUNDS.z0 && h <= NW_MASSIF.walkTop; }
/** 沖積扇：以扇頂為圓心往東南張開，離扇頂越遠礫石越細（上色用，0–1）。 */
export const fanAt = (x, z) => { const dx = x - RIVER_FORK.x, dz = z - RIVER_FORK.z, r = Math.hypot(dx, dz); return dz + Math.abs(dx) * .45 > -8 ? (1 - smoothstep(18, 92, r)) : 0; };

/** 骸骨草原：白崖西延段的平坦崖頂（單面山頂面），崖線與高度在 white-cliffs.js。這裡只放中心與標記範圍。 */
export const BONE_LAND = Object.freeze({ x: -268, z: 122, rx: 24, rz: 20 });
export const inBoneLand = (x, z) => Math.hypot((x - BONE_LAND.x) / BONE_LAND.rx, (z - BONE_LAND.z) / BONE_LAND.rz) < 1.15;

// ── 上色：植被與岩雪帶隨高度、坡度、水分變化（terrain.js 逐頂點呼叫） ──
export const alpinePalette = (THREE) => Object.fromEntries(Object.entries({
  woods: 0x6c8446, conifer: 0x55703f, shrub: 0x828a4f, meadow: 0x9a9f5c, soil: 0x8a7553, scree: 0x8f8674, rock: 0x77705f, rockDark: 0x5d584c, snow: 0xf2f5f8, snowShade: 0xcfdbe6, gravel: 0xb3a88d, ash: 0xa39c86, straw: 0xb0a468, path: 0xa98a5d, pathEdge: 0x7f6f4c,
}).map(([k, v]) => [k, new THREE.Color(v)]));
/**
 * 由低到高：闊葉草地（沿用平原底色）→ 針闊混交 → 針葉 → 灌叢 → 高山草甸 → 裸岩 → 雪。
 * 陡坡露岩、緩坡留土；扇頂鋪礫石；雪線以下不出現白坡。slope 為坡度（高差／水平距）。
 */
export function alpineTint(c, C, x, z, y, slope, road, river) {
  if (!inNorthwest(x, z) || y < .6) return c;
  const M = NW_MASSIF, n = .5 + .5 * Math.sin(x * .19 + Math.sin(z * .13) * 2) * Math.sin(z * .23 - x * .07), e = y + (n - .5) * 7;
  const k = outside(x, z); if (k <= 0) return c;
  c.lerp(C.woods, smoothstep(9, 17, e) * .7 * k).lerp(C.conifer, smoothstep(16, 25, e) * .85).lerp(C.shrub, smoothstep(27, 36, e) * .85).lerp(C.meadow, smoothstep(37, 45, e) * .8);
  c.lerp(C.soil, smoothstep(.34, .6, slope) * .5 * (1 - smoothstep(M.rockline - 6, M.rockline + 4, y)));
  c.lerp(C.rock, Math.max(smoothstep(.62, 1.05, slope), smoothstep(M.rockline - 9, M.rockline + 5, e)) * .92);
  c.lerp(C.rockDark, smoothstep(1, 1.7, slope) * .5);
  const f = fanAt(x, z); if (f > 0 && y < 16) c.lerp(C.gravel, f * (.25 + .5 * smoothstep(.45, .7, n)) * (1 - smoothstep(.3, .6, slope)));
  if (river < 11 && y > 3) c.lerp(C.gravel, (1 - smoothstep(6, 11, river)) * .55); // 河漫灘礫石
  const s = smoothstep(M.snowline - 3 + n * 5, M.snowline + 5 + n * 5, y) * (1 - .75 * smoothstep(1.7, 2.6, slope)); // 積雪：只在雪線以上，最陡的岩壁露岩
  if (s > 0) c.lerp(C.snow, s).lerp(C.snowShade, s * smoothstep(.2, .9, n) * .35);
  if (road < 5) c.lerp(C.pathEdge, (1 - smoothstep(2.6, 5, road)) * .6).lerp(C.path, (1 - smoothstep(1.2, 2.9, road)) * .9); // 土石路色帶
  return c;
}
/** 骸骨台地：風大土薄，草長不高——枯草底、獸骨周圍是灰白的石灰土，往外漸回綠草。 */
export function boneTint(c, C, x, z, y) {
  if (y < 6 || x > -200 || z < 66) return c;
  const d = Math.hypot((x - BONE_LAND.x) / BONE_LAND.rx, (z - BONE_LAND.z) / BONE_LAND.rz), n = .5 + .5 * Math.sin(x * .41 + Math.sin(z * .37) * 1.7) * Math.sin(z * .33 - x * .12);
  return c.lerp(C.straw, (1 - smoothstep(.9, 2.1, d + n * .3)) * .72).lerp(C.ash, (1 - smoothstep(.35, 1.1, d + n * .35)) * .7);
}
/** 樹石落腳條件：可走帶以下、坡不陡、不在塔基上。pad 為額外退讓。 */
export const nwPlantable = (x, z, heightAt, pad = 0) => {
  if (!inNorthwest(x, z)) return true;
  if (Math.hypot(x - TOWER_BASE.x, z - TOWER_BASE.z) < 27 + pad) return false;
  const g = Math.hypot(heightAt(x + 1.5, z) - heightAt(x - 1.5, z), heightAt(x, z + 1.5) - heightAt(x, z - 1.5)) / 3; return g < .55 && heightAt(x, z) < NW_MASSIF.meadowline + 2;
};

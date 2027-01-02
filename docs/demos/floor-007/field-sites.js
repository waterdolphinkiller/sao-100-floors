// field-sites.js — 城外、郊外、野外的無人設施與地貌點（不設村莊、不設 NPC 聚落）：座標、圈層、難度帶、路線的唯一來源。
// 難度由「離主城中心的距離＋高程」算出來（siteScore），不手填：越往西北越遠越高，就越難。這裡只標記，刷怪實作留戰鬥大 PR。
// 每一點只放一組看得懂的地標；數量少、形狀大，全部併進 map-landmarks.js 的合批工具，不新增材質與 draw call。
import { RIVER_SE, RIVER_SW, RIVER_FORK, nearestOn } from './river-branches.js';
import { WAYSTATION_DRAIN } from './relocation.js';
import { EAST_ROADS } from './east-plain.js';

/** 圈層：近郊（田園過渡）→ 郊外（丘陵河岸）→ 野外（山腳以上）。r 為離主城中心距離（公尺）。 */
export const RINGS = Object.freeze([{ id: 'near', name_zh: '城外近郊', name_en: 'Outskirts', r0: 113, r1: 185 }, { id: 'mid', name_zh: '郊外', name_en: 'Countryside', r0: 185, r1: 240 }, { id: 'far', name_zh: '野外', name_en: 'Wilds', r0: 240, r1: 352 }]);
export const ringAt = (x, z) => { const r = Math.hypot(x, z); return r < RINGS[0].r0 ? null : RINGS.find((q) => r < q.r1) ?? RINGS[2]; };
/** 難度分：距離（安全圈邊 113m 起算，每 150m 加 1，正西北方向全額、正東南方向四成）＋高程（每 40m 加 1）。 */
export const siteScore = (x, z, y) => { const r = Math.hypot(x, z) || 1; return Math.max(0, r - 113) / 150 * (.7 + .3 * (-x - z) / (Math.SQRT2 * r)) + Math.max(0, y) / 40; };
export const TIER_BANDS = Object.freeze([['low', .55], ['mid', 1.06], ['high', Infinity]]);
export const tierOf = (score) => TIER_BANDS.find(([, max]) => score < max)[0];

/** [id, 中文, 英文, x, z, 種類, 接哪條路, 地標說明] */
export const FIELD_SITES = Object.freeze([
  ['bend-fields', '西灣農田', 'West Bend Fields', -150, -11, 'farm', 'ford', '麥田與石田埂'],
  ['ridge-orchard', '逆風果園', 'Headwind Orchard', 14, -143, 'orchard', 'headwind', '成行橄欖與工具棚'],
  ['east-sluice', '城東水閘', 'East Sluice', 165, -21, 'sluice', 'caravan', '攔水堰、閘門與暗渠口'],
  ['hill-pasture', '草原牧場', 'Prairie Pasture', 46, -192, 'pasture', 'verdia', '木柵欄、飲水槽與草堆'],
  ['riverside-shelter', '河岸休憩棚', 'Riverside Shelter', 88, -204, 'shelter', 'verdia', '四柱涼棚與長凳'],
  ['west-ford', '西灣渡口', 'West Ford', -205, -33, 'ford', 'ford', '踏石與繫船樁'],
  ['river-bend', '西谷河灣', 'West Valley Bend', -231, 2, 'bend', 'westvalley', '礫石灘與擱淺漂木'],
  ['wood-clearing', '林緣空地', 'Woodland Clearing', -26, -202, 'clearing', 'verdia', '樹樁圍成的空地'],
  ['river-fork', '分流點', 'River Fork', -73, -239, 'fork', 'north-bank', '分水尖礫石洲與水位標'],
  ['herb-markers', '北岸採集標記', 'Gathering Markers', 20, -256, 'herbs', 'north-bank', '綁布條的採集樁'],
  ['old-quarry', '舊礦口', 'Old Quarry', -236, -159, 'quarry', 'quarry', '封木條的坑口與廢石堆'],
  ['west-outcrop', '採石場外圍', 'Quarry Edge', -271, -113, 'outcrop', 'quarry', '切割過的石塊與石階'],
].map(([id, name_zh, name_en, x, z, kind, route, landmark_zh]) => Object.freeze({ id, name_zh, name_en, x, z, kind, route, landmark_zh, ring: ringAt(x, z).id })));

/** 分水尖的視野：扇頂分流要一眼看得懂，這一圈不種樹（礫石洲本來就留不住大樹）。 */
export const inForkGlade = (x, z) => Math.hypot((x + 88) / 21, (z + 240) / 17) < 1;

/** 城外田區（併入 ground-tint.js 的 FIELDS）：[中心x, 中心z, 半寬, 半長, 轉角, 種類]。 */
export const OUTER_FIELDS = Object.freeze([[-152, -7, 17, 10, .12, 'wheat'], [14, -145, 20, 8, .04, 'olive'], [98, -178, 17, 10, -.08, 'wheat'], [-178, -52, 13, 12, .35, 'olive']]);

/** 踏石：沿渡口路中心線，每塊落在河床上、石面高出水面。 */
export function fordStones(roads) {
  const out = [];
  for (const r of roads) if (r.ford) for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / .95));
    for (let k = 0; k < n; k++) { const t = (k + .5) / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; for (const line of [RIVER_SE, RIVER_SW]) { const q = nearestOn(line, x, z); if (q.d < q.half + 1.4) out.push({ x, z, y: a[2] + (b[2] - a[2]) * t, water: q.y }); } } }
  return out;
}

const WOOD = 0x8a6f52, WOOD2 = 0x6f5942, STONE = 0xbdb5a2, PALE = 0xd6cfbf, MOSS = 0x8c9468, CLOTH = 0xb8594a, HAY = 0xc9ae62;
/** 把每個點位的地標放進合批工具。h 為地面高，rng 為 0–1 亂數。 */
export function placeFieldSites(K, h, rng, { eco = false } = {}) {
  for (const [i, p] of fordStones(EAST_ROADS).entries()) K.add('ball', [p.x, (p.y + p.water - .9) / 2, p.z], [.64, (p.y - p.water + .9) / 1.8, .58], [0xcfc7b4, 0xbdb5a2][i % 2], i * 1.7); // 踏石：由河床立起，頂面與步道同高
  const S = Object.fromEntries(FIELD_SITES.map((s) => [s.id, s])), flat = (s, ry = 0) => ({ x: s.x, z: s.z, y: h(s.x, s.z), ry });
  const put = (b, shape, [ox, oy, oz], size, c, ry = 0, rx = 0, rz = 0) => { const p = K.at({ ...b, y: 0 }, ox, 0, oz); K.add(shape, [p[0], h(p[0], p[2]) + oy, p[2]], size, c, b.ry + ry, rx, rz); };
  const post = (b, ox, oz, H = 1.2, c = WOOD) => put(b, 'box', [ox, H / 2 - .12, oz], [.16, H, .16], c);
  const fence = (b, pts) => pts.forEach(([x, z], i) => { post(b, x, z); if (!i) return; const [ax, az] = pts[i - 1], l = Math.hypot(x - ax, z - az), P = K.at({ ...b, y: 0 }, x, 0, z), A = K.at({ ...b, y: 0 }, ax, 0, az), ya = h(A[0], A[2]), yb = h(P[0], P[2]); for (const q of [.42, .86]) K.add('box', [(A[0] + P[0]) / 2, (ya + yb) / 2 + q, (A[2] + P[2]) / 2], [Math.hypot(l, yb - ya), .1, .07], WOOD, b.ry + Math.atan2(-(z - az), x - ax), 0, Math.atan2(yb - ya, l)); });
  { const b = flat(S['bend-fields'], -.12); for (const [x, z, w, r] of [[-9, 14.6, 14, 0], [8, 14.8, 14, .03], [-19.5, 4, 17, Math.PI / 2], [15.8, 3, 16, Math.PI / 2]]) put(b, 'box', [x, .22, z], [w, .62, .6], STONE, r); for (const [x, z] of [[-6, 2], [1, 8], [7, 0]]) put(b, 'ball', [x, .4, z], [.95, .95, .95], HAY); }
  { const b = flat(S['ridge-orchard']); put(b, 'box', [-9, .95, 5], [3.2, 2.2, 2.4], PALE); put(b, 'box', [-9, 2.3, 5], [3.8, .2, 3.2], 0xb9694a, 0, .16); put(b, 'box', [-9, .8, 6.24], [.9, 1.7, .08], WOOD2); put(b, 'box', [-5.9, .25, 5.6], [1, .6, .7], WOOD); }
  { // 城東水閘：低堰橫過本流，閘門後方是通往城內水道的暗渠口；水道本身的碰撞、橋面與水位都不動
    const b = { x: 178.5, z: -32, y: 0, ry: .22 }, Y = 1.78, box = (ox, y, oz, s, c, ry = 0) => { const p = K.at(b, ox, 0, oz); K.add('box', [p[0], y, p[2]], s, c, b.ry + ry); };
    for (let i = -4; i <= 4; i++) box(i * 1.5, Y - .62 - (Math.abs(i) < 2 ? .16 : 0), 0, [1.46, 1.2, 1.1], i % 2 ? STONE : 0xaaa28f);
    for (const s of [-7.6, -10.2]) box(s, Y + .9, 0, [.55, 3.9, .8], STONE); box(-8.9, Y + 2.7, 0, [3.5, .5, .9], PALE); box(-8.9, Y + .5, .1, [2, 2.1, .16], WOOD2); box(-8.9, Y + 3.3, 0, [.14, 1, .14], 0x4d5359); box(-8.9, Y + 3.8, 0, [1, .1, .1], 0x4d5359);
    const m = { x: 162, z: -17.5 }; for (const s of [-1, 1]) K.add('box', [m.x, h(m.x, m.z) + .5, m.z + s * 1.3], [1.2, 1.6, .6], STONE); K.add('box', [m.x, h(m.x, m.z) + 1.4, m.z], [1.3, .4, 3.4], PALE); K.add('box', [m.x + .3, h(m.x, m.z) + .5, m.z], [.2, 1.3, 2], 0x23302f);
    for (const [x, z] of [[144, -13.5], [124, -16.5], [108, -14.5]]) { K.add('cyl', [x, h(x, z) + .16, z], [.62, .5, .62], STONE); K.add('cyl', [x, h(x, z) + .44, z], [.5, .1, .5], 0x6b6f70); } } // 暗渠檢修井：沿商隊大道一路到城下
  { const b = flat(S['hill-pasture'], .1); fence(b, [[-12, -7], [-7, -8], [-2, -8.6], [3, -8.2], [8, -7]]); fence(b, [[11, 1], [10, 5], [6, 8]]); put(b, 'box', [-3, .28, -5.6], [2.6, .6, .8], STONE); put(b, 'box', [-3, .6, -5.6], [2.2, .06, .5], 0x5fa3a8); for (const [x, z] of [[5, -4], [6.6, -3]]) put(b, 'cyl', [x, .55, z], [.72, 1.3, .72], HAY, .4, Math.PI / 2); }
  { const b = flat(S['riverside-shelter'], .12), y = b.y; for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.add('cyl', K.at(b, sx * 1.9, 1.15, sz * 1.5), [.13, 2.8, .13], WOOD); K.add('box', K.at(b, 0, 2.66, 0), [5, .18, 4.2], 0xa98a5d, b.ry, .1); K.add('box', K.at(b, 0, .42, -1.1), [3.2, .12, .5], WOOD, b.ry); for (const s of [-1.2, 1.2]) K.add('box', K.at(b, s, .16, -1.1), [.2, .5, .44], STONE, b.ry); void y; }
  for (const [x, z] of [[-211.5, -37.6], [-219.6, -47.4], [-79.5, -239.6], [-80, -254.8], [108.4, -217.6], [117, -209.4]]) { K.add('cyl', [x, h(x, z) + .62, z], [.14, 1.6, .14], WOOD2); K.add('ball', [x + .5, h(x, z) + .12, z + .3], [.55, .35, .45], STONE, x); } // 渡口樁：兩岸各一，遠遠就看得到從哪裡過
  { const b = flat(S['river-bend'], .5); for (const [x, z, l, r] of [[4, 1, 3.4, .2], [6, -3, 2.2, 1.2]]) put(b, 'cyl', [x, .16, z], [.17, l, .17], 0xb3a183, r, Math.PI / 2); for (let i = 0; i < (eco ? 4 : 8); i++) put(b, 'ball', [2 + rng() * 8, .1, -6 + rng() * 11], [.4 + rng() * .5, .28, .35 + rng() * .3], i % 2 ? STONE : PALE, rng() * 6); }
  { const b = flat(S['wood-clearing']); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + .4; put(b, 'cyl', [Math.cos(a) * 3.4, .2, Math.sin(a) * 3.4], [.42, .62, .42], i % 2 ? WOOD : WOOD2); } for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; put(b, 'ball', [Math.cos(a) * .8, .05, Math.sin(a) * .8], [.26, .18, .24], STONE, a); } }
  { const p = { x: -88, z: -240 }; for (let i = 0; i < (eco ? 6 : 12); i++) { const x = p.x + (rng() - .5) * 9, z = p.z + (rng() - .5) * 8, s = .35 + rng() * .7; K.add('ball', [x, h(x, z) + s * .15, z], [s * 1.2, s * .6, s], i % 2 ? STONE : PALE, rng() * 6); } // 分水尖：粗礫堆出的三角洲頭
    const g = S['river-fork']; K.add('box', [g.x, h(g.x, g.z) + 1, g.z], [.3, 2.4, .3], PALE); for (let i = 0; i < 4; i++) K.add('box', [g.x, h(g.x, g.z) + .5 + i * .42, g.z + .17], [.22, .08, .04], i % 2 ? 0x2f4f6b : CLOTH);
    // 分水低堰：壓在西南支的入口、堰頂略低於水面——枯水時多數水留在東南支，漲水才漫過堰頂分洪；船與人都不受影響
    const q = { x: RIVER_FORK.x - 3.6, z: RIVER_FORK.z + 5.6 }, n = nearestOn(RIVER_SW, q.x, q.z); for (let i = -3; i <= 3; i++) K.add('box', [q.x + i * .98, n.y - .52 + (i % 2 ? .05 : 0) + Math.max(0, Math.abs(i) - 2) * .3, q.z + i * .66], [1.16, 1, 1.05], i % 2 ? STONE : 0xaaa28f, -.59);
  }
  { // 驛站排水口：窪地最低點的石框鐵柵，雨水由暗渠接進城內水道（水道本身不動）
    const g = WAYSTATION_DRAIN, y = h(g.x, g.z); K.add('box', [g.x, y + .02, g.z], [2.6, .36, 2.1], STONE, .2); K.add('box', [g.x, y + .06, g.z], [1.9, .32, 1.4], 0x23302f, .2); for (let i = -2; i <= 2; i++) { const a = .2, o = i * .38; K.add('box', [g.x + o * Math.cos(a), y + .22, g.z - o * Math.sin(a)], [.07, .08, 1.5], 0x6b6f70, a); } }
  { const g = S['herb-markers']; for (const [dx, dz] of [[-7, 2], [0, -2.4], [7, 1.2]]) { const x = g.x + dx, z = g.z + dz, y = h(x, z); K.add('cyl', [x, y + .62, z], [.06, 1.6, .06], WOOD2); K.add('box', [x + .2, y + 1.2, z], [.42, .26, .03], CLOTH); for (let i = 0; i < 3; i++) K.add('ball', [x + Math.cos(i * 2.1) * .7, h(x + Math.cos(i * 2.1) * .7, z + Math.sin(i * 2.1) * .7) + .26, z + Math.sin(i * 2.1) * .7], [.2, 0.31, .2], MOSS); } }
  { // 舊礦口：坑口嵌在支稜坡腳，封上木條；廢石往下坡堆成扇形
    const g = { x: -235, z: -166 }, b = { ...g, y: h(g.x, g.z), ry: .1 }; for (const s of [-1, 1]) K.add('box', K.at(b, s * 1.7, 1.1, 0), [.45, 3.4, .6], WOOD2, b.ry); K.add('box', K.at(b, 0, 2.9, 0), [4.3, .5, .7], WOOD, b.ry); K.add('box', K.at(b, 0, 1, -.5), [3.1, 3.4, .5], 0x2a2722, b.ry); for (const [y, r] of [[.8, .22], [1.6, -.18], [2.2, .1]]) K.add('box', K.at(b, 0, y, .2), [3.7, .26, .1], WOOD, b.ry, 0, r);
    for (let i = 0; i < (eco ? 7 : 14); i++) { const t = rng(), x = -232 + (rng() - .5) * (4 + 7 * t), z = -160 + 7 * t, s = .3 + rng() * .8; K.add('ball', [x + 5, h(x + 5, z) + s * .14, z], [s * 1.1, s * .65, s], i % 3 ? 0xa39b88 : STONE, rng() * 6); } }
  { const b = flat(S['west-outcrop'], .3); for (const [x, z, sx, sy, sz, r] of [[0, 0, 2.6, 1.5, 1.8, 0], [3.2, .8, 1.8, 1, 1.5, .2], [-2.8, 1.6, 1.6, .8, 2, -.15], [.6, -3, 3.2, .7, 1.2, .05]]) put(b, 'box', [x, sy * .36, z], [sx, sy, sz], x > 2 ? PALE : STONE, r); }
}
/** 實心地標的碰撞（只有人不該穿過的大件）。 */
export const FIELD_SITE_COLLIDERS = Object.freeze([{ x: 5, z: -138, hw: 1.7, hd: 1.3, ry: 0 }, { x: -235, z: -166, hw: 2.2, hd: .8, ry: .1 }, { x: -271, z: -113, r: 2 }, { x: 162, z: -17.5, hw: .8, hd: 1.7, ry: 0 }]);

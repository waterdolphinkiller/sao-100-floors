// field-sites.test.mjs — 城外、郊外、野外點位：三圈、難度帶由距離＋高程算出、走得到、不落水不落崖、路線成環。
// 跑法：node docs/demos/floor-007/tests/field-sites.test.mjs（約 1 分鐘，含逐格可達性）
import { readFileSync } from 'node:fs';
import { createWorldHeight } from '../world-height.js';
import { FIELD_SITES, FIELD_SITE_COLLIDERS, RINGS, ringAt, siteScore, tierOf } from '../field-sites.js';
import { EAST_ROADS, eastRoadInfo } from '../east-plain.js';
import { eastPlants, collisionGrid } from '../east-scenery.js';
import { SITE_COLLIDERS, site } from '../map-sites.js';
import { NW_MASSIF } from '../relocation.js';

let failed = 0; const check = (n, ok, d = '') => { if (!ok) failed++; console.log(`${ok ? 'OK  ' : 'FAIL'} ${n}${d ? ' ' + d : ''}`); };
const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8'), Z = JSON.parse(read('spawn-zones.json')), w = createWorldHeight();
const J = Object.fromEntries(Z.sites.map((s) => [s.id, s])), rank = { low: 0, mid: 1, high: 2 };

check('點位 12 處、三圈都有', FIELD_SITES.length === 12 && RINGS.every((r) => FIELD_SITES.filter((s) => s.ring === r.id).length >= 3), RINGS.map((r) => `${r.name_zh} ${FIELD_SITES.filter((s) => s.ring === r.id).length}`).join('、'));
check('不設村莊、聚落、NPC', FIELD_SITES.every((s) => !/村|鎮|聚落|villag|town/i.test(s.name_zh + s.name_en + s.kind)) && Z.sites.every((s) => s.spawn === false));
for (const s of FIELD_SITES) { const y = w.heightAt(s.x, s.z), q = J[s.id], t = tierOf(siteScore(s.x, s.z, y));
  check(`${s.name_zh}：標記＝場景、難度重算相符`, q && q.x === s.x && q.z === s.z && q.ring === s.ring && q.tier === t && Math.abs(q.y_m - y) < .15, `${ringAt(s.x, s.z).name_zh}／${t}／${Math.hypot(s.x, s.z).toFixed(0)}m y${y.toFixed(1)}`);
  check(`${s.name_zh}：不落水、不在崖面或雪線、路在旁邊`, w.waterDepthAt(s.x, s.z) === 0 && w.walkable(s.x, s.z) && y < NW_MASSIF.walkTop && eastRoadInfo(s.x, s.z).d < 26 && eastRoadInfo(s.x, s.z).d > 2, `離路 ${eastRoadInfo(s.x, s.z).d.toFixed(0)}m`); }
check('圈層越外難度越高', RINGS.every((r, i) => FIELD_SITES.filter((s) => s.ring === r.id).every((s) => rank[J[s.id].tier] === i)));
check('安全圈內沒有點位與刷怪標記', [...Z.sites, ...Z.zones.filter((q) => q.spawn)].every((s) => Math.hypot(s.x, s.z) - (s.rx ?? 0) > 113));
{ const diag = (d) => siteScore(-d * Math.SQRT1_2, -d * Math.SQRT1_2, 10); check('同高程下往西北難度單調遞增', [120, 180, 240, 300, 340].every((d, i, a) => !i || diag(d) > diag(a[i - 1])) && siteScore(-180, -180, 10) > siteScore(180, 180, 10)); }

// 路線成環：拆掉任一條野徑，其餘點位仍連得到；沒有只進不出的死路
{ const ids = ['westvalley', 'ford', 'verdia', 'north-bank', 'quarry', 'clifftop'], ends = []; for (const id of ids) { const r = EAST_ROADS.find((q) => q.id === id); for (const i of [0, -1]) { const p = r.pts.at(i), others = EAST_ROADS.filter((q) => q.id !== id).some((q) => q.pts.some((a) => Math.hypot(a[0] - p[0], a[1] - p[1]) < 5)); ends.push(others || Math.hypot(p[0] + 156, p[1] - 106.5) < 6 ? '' : id + (i ? '尾' : '頭')); } } // clifftop 尾端接白崖步道
  check('六條野徑兩端都接到別條路（成環、無死路）', ends.every((e) => !e), ends.filter(Boolean).join()); }

// 逐格可達：從主城東南口依真實走路規則走，十二點全到；碰撞含地標本體
{ const plants = eastPlants(w), C = [...SITE_COLLIDERS, ...FIELD_SITE_COLLIDERS], hit = collisionGrid(C.filter((c) => c.r === undefined), [...plants.trunks, ...C.filter((c) => c.r !== undefined)]);
  const seen = new Set(), q = [[77, 56, w.walkAt(77, 56)]], key = (a) => `${a[0]},${a[1]},${Math.round(a[2] / 2.5)}`; seen.add(key(q[0]));
  for (let h = 0; h < q.length; h++) { const [i, j, f] = q[h]; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const x = i + a, z = j + b; if (x > 260 || !w.walkable(x, z) || hit(x, z, .35) || !w.canStep(i, j, x, z, f)) continue; const g = [x, z, w.walkAt(x, z, f)], k = key(g); if (!seen.has(k)) { seen.add(k); q.push(g); } } }
  const miss = FIELD_SITES.filter((s) => !q.some(([a, b]) => Math.hypot(a - s.x, b - s.z) < 3)).map((s) => s.name_zh); check('十二個點位都走得到', miss.length === 0, `格數 ${q.length}${miss.length ? ' 到不了：' + miss.join('、') : ''}`);
  let top = -1e9; for (const [x, z] of q) if (x < 60 && z < -100) top = Math.max(top, w.heightAt(x, z)); check('走得到的地方最高只到塔基平台，雪線以上到不了', top < NW_MASSIF.walkTop + .5 && top < NW_MASSIF.snowline, `最高 ${top.toFixed(1)}m`);
  const bone = site('skeleton'), R = (x, z) => q.some(([a, b]) => Math.hypot(a - x, b - z) < 4); check('骸骨草原與塔門同一張連通圖', R(bone.x + 8, bone.z) && R(-167, -206)); }
check('中英地圖都標上十二點', ['floor-007-plan.svg', 'floor-007-plan-en.svg'].every((f) => { const s = read(f); return FIELD_SITES.every((q) => s.includes(`data-site="${q.id}"`) && s.includes(f.includes('-en') ? q.name_en : q.name_zh)); }));
console.log(failed ? `${failed} 項失敗` : '全部通過'); process.exit(failed ? 1 : 0);

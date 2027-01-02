// 2027-01-02 搬遷與西北擴圖：移區倍率、迷宮塔山肩、雪線、骸骨草原、刷怪區與安全圈標記。純邏輯，不需要瀏覽器。
import { readFileSync } from 'node:fs';
import { createWorldHeight, WALK } from '../world-height.js';
import { NW_MASSIF, TOWER_BASE, TOWER_DOOR, TRAILHEAD_SITE, TREE_PALACE_SITE, EXPANSION } from '../relocation.js';
import { SKULL, RIBS, SITE_ROADS, site } from '../map-sites.js';
import { BONE_PLAIN, DISCOVERY_POINTS } from '../waystation.js';
import { TOWER_TOP, MIST_PERIOD_S, MIST_WARN_S, MIST_ACTIVE_S, MOAT_DPS, MOAT_SPEED_MUL } from '../tower-arena.js';
import { TOWER_SPEC } from '../boss-aghyellr.js';
import { ZONE_ART } from '../zone-art.js';

let failed = 0; const check = (n, ok, d = '') => { if (!ok) failed++; console.log(`${ok ? 'OK  ' : 'FAIL'} ${n} ${d}`); };
const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const Z = JSON.parse(read('spawn-zones.json'));
const w = createWorldHeight({ eco: true });

// 1. 迷宮塔：樹宮西北、更北、更高；塔基平整；塔頂戰場與塔身同位；Boss 與場地數值不動
const tp = site('treePalace'), tw = site('tower');
check('塔在樹宮西北且更北', tw.x < tp.x && tw.z < tp.z);
check('塔基平台 y38 平整', [[0, 0], [12, 0], [-12, 0], [0, 12], [0, -12]].every(([a, b]) => Math.abs(w.heightAt(TOWER_BASE.x + a, TOWER_BASE.z + b) - NW_MASSIF.pad.y) < .35));
check('塔基比樹宮高 25m 以上', w.heightAt(TOWER_BASE.x, TOWER_BASE.z) - w.heightAt(tp.x, tp.z) > 25, `${(w.heightAt(TOWER_BASE.x, TOWER_BASE.z) - w.heightAt(tp.x, tp.z)).toFixed(1)}m`);
check('塔頂戰場、塔身、地圖 pin 同位', TOWER_TOP.x === TOWER_SPEC.x && TOWER_TOP.z === TOWER_SPEC.z && TOWER_TOP.floorY === TOWER_SPEC.arenaFloorY && tw.x === TOWER_BASE.x && tw.z === TOWER_BASE.z);
check('塔本體高度 43m 不變', TOWER_SPEC.arenaFloorY - TOWER_SPEC.baseY === 43 && TOWER_SPEC.pillarTopY - TOWER_SPEC.arenaFloorY === 5 && TOWER_SPEC.arenaDiameterM === 38);
check('塔頂場地數值不動', MIST_PERIOD_S === 45 && MIST_WARN_S === 1 && MIST_ACTIVE_S === 5 && MOAT_DPS === 6 && MOAT_SPEED_MUL === .6 && TOWER_TOP.floorR === 19 && TOWER_TOP.bossR === 15.2);
check('登山路終點＝塔門', (() => { const r = SITE_ROADS.find((q) => q.id === 'summit'); const e = r.control.at(-1); return e[0] === TOWER_DOOR.x && e[1] === TOWER_DOOR.z && Math.abs(e[2] - NW_MASSIF.pad.y) < .01; })());

// 1b. 擴圖 1.35 倍：逐軸量「主城原點 → 目標」的直線距離；相對方位不變（偏角 < 3°），目標點真的走得上去
{ const now = { tower: TOWER_BASE, 'tower-door': TOWER_DOOR, trailhead: TRAILHEAD_SITE, skeleton: SKULL, treePalace: TREE_PALACE_SITE, prairie: site('prairie') };
  for (const m of EXPANSION.moves) { const a = Math.hypot(...m.from), b = Math.hypot(...m.to), k = b / a, turn = Math.abs(Math.atan2(m.to[1], m.to[0]) - Math.atan2(m.from[1], m.from[0])) * 180 / Math.PI;
    check(`擴圖 ${m.name_zh}（${m.axis}）`, Math.abs(k / EXPANSION.ratio - 1) <= EXPANSION.tol && turn < 3, `${a.toFixed(1)} → ${b.toFixed(1)}m＝${k.toFixed(3)}×、偏 ${turn.toFixed(1)}°`);
    if (now[m.id]) check(`${m.name_zh} 場景座標＝對照表`, Math.hypot(now[m.id].x - m.to[0], now[m.id].z - m.to[1]) < .6);
    const d = m.id === 'skeleton' ? [m.to[0] + 9, m.to[1] - 16] : m.to; check(`${m.name_zh} 可走`, w.walkable(...d) && w.waterDepthAt(...d) === 0); }
  const home = { arena: [0, 0], tribula: [-107, -98], windmills: [165, -150], saltpans: [-60, 104], lectio: [255, -150], fishmarket: [111, 92], pavilion: [131, -20] };
  check('東南錨點一格不動', Object.entries(home).every(([id, [x, z]]) => site(id).x === x && site(id).z === z)); }

// 2. 雪線：峰頂是遠景，不可到達；塔在雪線以下
{ let peak = -1e9, px = 0, pz = 0, snowWalk = 0, snow = 0;
  for (let x = -380; x < 160; x += 4) for (let z = -404; z < -110; z += 4) { const h = w.heightAt(x, z); if (h > peak) { peak = h; px = x; pz = z; } if (h > NW_MASSIF.snowline) { snow++; if (w.walkable(x, z)) snowWalk++; } }
  check('峰頂高於 90m 且在塔的西北', peak > 90 && px < TOWER_BASE.x && pz < TOWER_BASE.z, `峰 ${peak.toFixed(0)}m @ ${px},${pz}`);
  check('有積雪帶且整帶不可走', snow > 20 && snowWalk === 0, `雪格 ${snow}、可走 ${snowWalk}`);
  check('塔基在雪線以下', NW_MASSIF.pad.y < NW_MASSIF.snowline && w.heightAt(TOWER_BASE.x, TOWER_BASE.z) < NW_MASSIF.rockline);
  let above = 0; for (let x = -380; x < 160; x += 4) for (let z = -404; z < -100; z += 4) if (w.heightAt(x, z) > NW_MASSIF.walkTop + .5 && w.walkable(x, z)) above++;
  check('塔基以上的峰體一律不可走', above === 0, `可走 ${above}`); }

// 3. 地形梯度：東南安全圈低、往西北逐段升高（每 30m 一段取最高，容許 3m 起伏）
{ const from = [40, 40], to = [TOWER_BASE.x, TOWER_BASE.z], seg = [];
  for (let i = 0; i < 8; i++) { let m = -1e9; for (let k = 0; k <= 10; k++) { const t = (i + k / 10) / 8, x = from[0] + (to[0] - from[0]) * t, z = from[1] + (to[1] - from[1]) * t; m = Math.max(m, w.heightAt(x, z)); } seg.push(m); }
  check('東南→西北高度遞增', seg.every((h, i) => !i || h > seg[i - 1] - 3) && seg.at(-1) - seg[0] > 30, seg.map((h) => h.toFixed(0)).join('→')); }

// 4. 骸骨草原：白崖以西台地；獸骨、調查點、碰撞同一組座標；刷怪標記不落崖面深水
check('骸骨在白崖西端以西', SKULL.x < -176 && RIBS.every((r) => r.x < -176));
check('調查點與頭骨碰撞合一', BONE_PLAIN.skullX === SKULL.x && BONE_PLAIN.skullZ === SKULL.z && Math.hypot(BONE_PLAIN.x - SKULL.x, BONE_PLAIN.z - SKULL.z) < 8);
check('骸骨調查點仍在發現清單（6 處）', DISCOVERY_POINTS.length === 6 && DISCOVERY_POINTS.some((p) => p.id === 'bone-plain'));
{ const bz = Z.zones.find((q) => q.id === 'bone-plain'); let bad = [];
  for (let a = 0; a < 24; a++) for (const r of [0, .45, .9]) { const x = bz.x + Math.cos(a / 24 * Math.PI * 2) * bz.rx * r, z = bz.z + Math.sin(a / 24 * Math.PI * 2) * bz.rz * r;
    const h = w.walkAt(x, z), g = Math.max(Math.abs(w.walkAt(x + 1, z) - h), Math.abs(w.walkAt(x, z + 1) - h));
    if (!w.walkable(x, z) || w.waterDepthAt(x, z) > 0 || h < 2 || g > WALK.maxGrade * .6) bad.push(`${x.toFixed(0)},${z.toFixed(0)}`); }
  check('骸骨刷怪標記全在台面上（可走、無水、非崖面）', bad.length === 0, bad.slice(0, 6).join(' ')); }

// 5. 刷怪區與安全圈：安全圈內沒有任何刷怪標記；標記種類與層主定版一致
{ const safe = Z.zones.find((q) => q.kind === 'safe'), spawns = Z.zones.filter((q) => q.spawn);
  check('安全圈不刷怪', safe && safe.spawn === false && spawns.every((q) => Array.from({ length: 36 }, (_, i) => [q.x + Math.cos(i / 36 * 6.283) * q.rx, q.z + Math.sin(i / 36 * 6.283) * q.rz]).every(([x, z]) => Math.hypot(x - safe.x, z - safe.z) > safe.r)));
  check('五區登記：安全圈、韋爾迪亞、樹林、樹宮、骸骨', ['safe-circle', 'verdia-north', 'harin-forest', 'tree-palace', 'bone-plain'].every((id) => Z.zones.some((q) => q.id === id)));
  check('樹宮與骸骨為高難、樹林與韋爾迪亞為中', ['tree-palace', 'bone-plain'].every((id) => Z.zones.find((q) => q.id === id).tier === 'high') && ['harin-forest', 'verdia-north'].every((id) => Z.zones.find((q) => q.id === id).tier === 'mid'));
  const mills = site('windmills'); check('韋爾迪亞刷怪區在風車以北', Z.zones.find((q) => q.id === 'verdia-north').z + Z.zones.find((q) => q.id === 'verdia-north').rz < mills.z);
  check('標記檔不含數值欄位', !/"(hp|damage|drop|rate|chance|bet|odds|chip|token|magic)"/i.test(read('spawn-zones.json')));
  const svg = read('floor-007-plan.svg'), en = read('floor-007-plan-en.svg');
  check('中英地圖都畫上刷怪區', spawns.every((q) => svg.includes(`data-zone="${q.id}"`) && en.includes(`data-zone="${q.id}"`))); }

// 6. 樹宮設定：JSON 為源，zone-art 同值；位置與層次照原作骨架
{ const T = Z.tree_palace, A = ZONE_ART.treepalace;
  check('樹宮色與 JSON 同值', Object.entries(T.palette).every(([k, v]) => A.palette[k] === Number(v)) && A.info === Number(T.info) && Object.keys(A.palette).length === Object.keys(T.palette).length);
  check('樹宮氛圍與 JSON 同值', JSON.stringify(A.mood) === JSON.stringify(T.mood) && JSON.stringify(A.materials) === JSON.stringify(T.materials) && JSON.stringify(A.criteria) === JSON.stringify(T.criteria_zh));
  check('樹宮三處同座標', tp.x === TREE_PALACE_SITE.x && tp.z === TREE_PALACE_SITE.z && Math.abs(w.heightAt(tp.x, tp.z) - TREE_PALACE_SITE.y) < .6, w.heightAt(tp.x, tp.z).toFixed(1)); }

console.log(failed ? `${failed} 項失敗` : '全部通過');
process.exit(failed ? 1 : 0);

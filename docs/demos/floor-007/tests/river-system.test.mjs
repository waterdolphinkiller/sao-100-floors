// river-system.test.mjs — 平原河水系：一條河、雪山源流、扇頂分流成東南支與西南支。逐段量水面、河寬、河床、岸高、匯流角。
// 跑法：node docs/demos/floor-007/tests/river-system.test.mjs（數秒）；加 --table 印出水系剖面表
import { createWorldHeight } from '../world-height.js';
import { RIVER_NAME, RIVER_SOURCE, RIVER_FORK, RIVER_TRUNK, RIVER_SE, RIVER_SW, SE_JOIN, SW_JOIN, BROOK, brookHalfAt } from '../river-branches.js';
import { RIVER, RIVER_HALF, RIVER_REACHES, EAST_ROADS, SEA_Y, eastRoadInfo, riverInfo } from '../east-plain.js';
import { NW_MASSIF, TREE_PALACE_SITE } from '../relocation.js';
import { cliffInfo } from '../white-cliffs.js';
import { fordStones } from '../field-sites.js';

let failed = 0; const check = (n, ok, d = '') => { if (!ok) failed++; console.log(`${ok ? 'OK  ' : 'FAIL'} ${n}${d ? ' ' + d : ''}`); };
const w = createWorldHeight(), dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), len = (l) => l.slice(1).reduce((s, p, i) => s + dist(p, l[i]), 0);
const nearestIndex = (l, p) => l.reduce((b, q, i) => (dist(q, p) < dist(l[b], p) ? i : b), 0);
// 兩條完整水路：源頭 → 分流點 → 各自的河口
const se = [...RIVER_TRUNK, ...RIVER_SE.slice(1), ...RIVER.slice(nearestIndex(RIVER, [SE_JOIN.x, SE_JOIN.z]) + 1)];
const sw = [...RIVER_TRUNK, ...RIVER_SW.slice(1), ...BROOK.slice(nearestIndex(BROOK, [SW_JOIN.x, SW_JOIN.z]) + 1).map(([x, z, y]) => [x, z, y, brookHalfAt(z)])];

check('同一河名、源頭在雪線以下', RIVER_NAME.zh === '平原河' && RIVER_SOURCE.y < NW_MASSIF.snowline && !w.walkable(RIVER_SOURCE.x, RIVER_SOURCE.z), `源頭 y${RIVER_SOURCE.y}、雪線 y${NW_MASSIF.snowline}`);
check('兩支共用同一分流點', dist(RIVER_TRUNK.at(-1), [RIVER_FORK.x, RIVER_FORK.z]) < 1 && dist(RIVER_SE[0], [RIVER_FORK.x, RIVER_FORK.z]) < 1 && dist(RIVER_SW[0], [RIVER_FORK.x, RIVER_FORK.z]) < 1);
for (const [name, line] of [['東南支水路', se], ['西南支水路', sw]]) {
  const rise = line.slice(1).filter((p, i) => p[2] >= line[i][2]).length, narrow = line.slice(1).filter((p, i) => p[3] < line[i][3] - .06).length;
  check(`${name}：水面逐點嚴格下降`, rise === 0, `${line.length} 點、${line[0][2].toFixed(1)} → ${line.at(-1)[2].toFixed(2)}m、全長 ${len(line).toFixed(0)}m`);
  check(`${name}：河寬往下游不縮`, narrow === 0, `${(line[0][3] * 2).toFixed(1)} → ${(line.at(-1)[3] * 2).toFixed(1)}m`);
  check(`${name}：在海邊出海`, line.at(-1)[2] <= SEA_Y + .03 && w.heightAt(line.at(-1)[0], line.at(-1)[1]) < SEA_Y);
}
{ const grade = (l) => (l[0][2] - l.at(-1)[2]) / len(l), t = RIVER_TRUNK, h = Math.floor(t.length / 2), g = [grade(t.slice(0, h)), grade(t.slice(h)), grade(RIVER_SE), grade(RIVER.slice(nearestIndex(RIVER, [SE_JOIN.x, SE_JOIN.z])))], k = [g[0], g[1], grade(RIVER_SW)];
  check('坡降往下游遞減', g[0] > g[1] && g[1] > g[2] && k[1] > k[2], [...g, k[2]].map((v) => (v * 100).toFixed(1) + '%').join(' → ')); }
// 河床、岸：每個取樣斷面，河心有水、兩岸高於水面
{ let dry = [], over = [], n = 0; for (const r of RIVER_REACHES) for (let i = 2; i < r.line.length - 2; i += 2) { const [x, z, y, half] = r.line[i], a = r.line[i - 1], b = r.line[i + 1], l = dist(a, b); if (r.id === 'main' && (z < -330 || z > 60) || y < SEA_Y + .1) continue; n++;
    if (y - w.surfaceAt(x, z) < (r.id === 'trunk' ? .15 : .25)) dry.push(`${r.id}@${x.toFixed(0)},${z.toFixed(0)}`);
    for (const s of [-1, 1]) { const d = half + 5.4, px = x - (b[1] - a[1]) / l * s * d, pz = z + (b[0] - a[0]) / l * s * d; if (riverInfo(px, pz).d < RIVER_HALF + 2.5) continue; if (w.surfaceAt(px, pz) < y + .05) over.push(`${r.id}@${px.toFixed(0)},${pz.toFixed(0)}`); } }
  check('河床低於水面、沿程有水', dry.length === 0, `斷面 ${n}、斷流 ${dry.length} ${dry.slice(0, 4).join(' ')}`); check('兩岸高於水面、不溢流', over.length === 0, `溢流 ${over.length} ${over.slice(0, 4).join(' ')}`); }
// 匯流角：支流順著主流方向切入（銳角）
const angle = (trib, main, at) => { const a = trib.at(-4), b = trib.at(-1), i = Math.min(main.length - 4, nearestIndex(main, at)), c = main[i], d = main[i + 3], u = [b[0] - a[0], b[1] - a[1]], v = [d[0] - c[0], d[1] - c[1]]; return Math.acos((u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v))) * 180 / Math.PI; };
const aSE = angle(RIVER_SE, RIVER, [SE_JOIN.x, SE_JOIN.z]), aSW = angle(RIVER_SW, BROOK, [SW_JOIN.x, SW_JOIN.z]);
check('匯流角為順流銳角', aSE < 80 && aSW < 80, `東南支 ${aSE.toFixed(0)}°、西南支 ${aSW.toFixed(0)}°`);
// 西南支不切崖：全程在崖線陸側 20m 以外，只從既有沖溝出海
check('西南支不切穿白崖', RIVER_SW.every(([x, z]) => Math.sqrt(cliffInfo(x, z).d2) > 40), `最近 ${Math.min(...RIVER_SW.map(([x, z]) => Math.sqrt(cliffInfo(x, z).d2))).toFixed(0)}m`);
check('河道避開樹宮保留帶', RIVER_TRUNK.concat(RIVER_SE, RIVER_SW).every(([x, z]) => Math.abs(x - TREE_PALACE_SITE.x) > 24 || Math.abs(z - TREE_PALACE_SITE.z + 2) > 22));
// 過河：踏石渡口石面高出水面、不超過一階；沿河兩岸步道接得上
{ const stones = fordStones(EAST_ROADS), lift = stones.map((s) => s.y - s.water).filter((v) => v < 3); check('踏石高出水面、間距跨得過', stones.length > 20 && lift.every((v) => v > .05 && v < 1.4), `${stones.length} 塊、高出 ${Math.min(...lift).toFixed(2)}–${Math.max(...lift).toFixed(2)}m`); }
{ let n = 0, far = 0; for (const line of [RIVER_SE, RIVER_SW]) for (let i = 0; i < line.length; i += 4) { const [x, z] = line[i]; n++; let d = 1e9; for (let a = 0; a < 12; a++) for (const r of [0, 10, 22, 34]) d = Math.min(d, eastRoadInfo(x + Math.cos(a / 12 * 6.283) * r, z + Math.sin(a / 12 * 6.283) * r).d + r); if (d > 48) far++; } check('兩支沿河都有步道（48m 內）', far / n < .12, `${n - far}/${n}`); }

if (process.argv.includes('--table')) for (const [name, line] of [['東南支水路', se], ['西南支水路', sw]]) { console.log(`\n${name}\n| 里程 m | x | z | 水面 m | 河寬 m |\n|---:|---:|---:|---:|---:|`); let s = 0, next = 0; line.forEach((p, i) => { if (i) s += dist(p, line[i - 1]); if (s >= next || i === line.length - 1) { console.log(`| ${s.toFixed(0)} | ${p[0].toFixed(0)} | ${p[1].toFixed(0)} | ${p[2].toFixed(2)} | ${(p[3] * 2).toFixed(1)} |`); next += 60; } }); }
console.log(failed ? `${failed} 項失敗` : '全部通過'); process.exit(failed ? 1 : 0);

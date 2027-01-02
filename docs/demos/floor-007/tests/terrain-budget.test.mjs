// terrain-budget.test.mjs — 擴圖後的面數上限、格距分級、無封閉凹地、登山路坡度。
// 跑法：node docs/demos/floor-007/tests/terrain-budget.test.mjs（數秒）
import { createWorldHeight } from '../world-height.js';
import { EAST_ROADS, SEA_Y } from '../east-plain.js';
import { NW_MASSIF, NW_BOUNDS, TOWER_BASE } from '../relocation.js';

let failed = 0; const check = (n, ok, d = '') => { if (!ok) failed++; console.log(`${ok ? 'OK  ' : 'FAIL'} ${n}${d ? ' ' + d : ''}`); };
const CAP = { full: 46208, eco: 18050 }; // #1218 初版的主地形三角面數：擴圖只能重新分配，不能超過
for (const [id, eco] of [['full', false], ['eco', true]]) { const w = createWorldHeight({ eco }), m = w.sheets.main, g = m.build(), tris = g.indices.length / 3, hist = {}; m.cell.forEach((c) => { hist[c] = (hist[c] || 0) + 1; });
  check(`${id} 主地形面數不超過上限`, tris <= CAP[id], `${tris}／${CAP[id]}；區塊格距倍率 ${Object.entries(hist).map(([k, v]) => `×${k}:${v}`).join(' ')}`);
  let worst = 0; for (let i = 0; i < g.positions.length; i += 3 * 37) { const [x, y, z] = [g.positions[i], g.positions[i + 1], g.positions[i + 2]], s = m.sample(x, z); if (Number.isFinite(s)) worst = Math.max(worst, Math.abs(s - y)); } check(`${id} 畫面頂點＝走路取樣`, worst < 1e-3, `最大差 ${worst.toExponential(1)}m`);
  let n = 0, hole = 0; for (let x = m.x0 + 3; x < 170; x += 6.1) for (let z = m.z0 + 3; z < 190; z += 6.1) { n++; if (!Number.isFinite(w.surfaceAt(x, z))) hole++; } check(`${id} 格網範圍內沒有破洞`, hole === 0, `取樣 ${n}`); }

const w = createWorldHeight({ eco: true });
check('可走範圍邊界在格網內', NW_BOUNDS.x0 > w.sheets.main.x0 && NW_BOUNDS.z0 > w.sheets.main.z0);
// 封閉凹地：4m 格優先佇列填洼；新擴範圍內不得有深過 0.7m 的積水窪地
{ const X0 = -380, Z0 = -400, S = 4, nx = 151, nz = 146, H = new Float32Array(nx * nz), F = new Float32Array(nx * nz).fill(Infinity), heap = [];
  const push = (e) => { let i = heap.push(e) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return t; };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const q = j * nx + i; H[q] = w.heightAt(X0 + i * S, Z0 + j * S); if (!i || !j || i === nx - 1 || j === nz - 1 || H[q] < SEA_Y) { F[q] = H[q]; push([H[q], q]); } }
  while (heap.length) { const [h, q] = pop(); if (h > F[q]) continue; const i = q % nx, j = (q / nx) | 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= nx || v >= nz) continue; const k = v * nx + u; if (F[k] !== Infinity) continue; F[k] = Math.max(H[k], h); push([F[k], k]); } }
  const pits = []; for (let q = 0; q < nx * nz; q++) { const x = X0 + (q % nx) * S, z = Z0 + ((q / nx) | 0) * S, d = F[q] - H[q]; if (d > .7 && Math.hypot(x, z) > 126 && Math.hypot(x - 108, z + 112) > 58) pits.push(`${x},${z}:${d.toFixed(1)}`); } // 山路驛站窪地由石砌暗渠排入城內水道，另計
  check('西北擴圖範圍沒有封閉凹地', pits.length === 0, pits.slice(0, 6).join(' ')); }
// 地勢大勢：由主城往西北逐環抬升
{ const ring = [150, 200, 250, 300, 350, 400].map((r) => { const v = []; for (let a = 200; a <= 250; a += 2) v.push(w.heightAt(Math.cos(a / 180 * Math.PI) * r, Math.sin(a / 180 * Math.PI) * r)); return v.reduce((s, x) => s + x, 0) / v.length; }); check('往西北逐環抬升', ring.every((h, i) => !i || h > ring[i - 1]), ring.map((h) => h.toFixed(0)).join('→')); }
check('塔在兩峰前方的山肩、背後連續升到雪峰', [20, 60, 100, 140].map((d) => w.heightAt(TOWER_BASE.x - d * .67, TOWER_BASE.z - d * .74)).every((h, i, a) => !i || h > a[i - 1]) && w.heightAt(-255, -335) > NW_MASSIF.snowline + 50, `塔後 ${[20, 60, 100, 140].map((d) => w.heightAt(TOWER_BASE.x - d * .67, TOWER_BASE.z - d * .74).toFixed(0)).join('→')}、主峰 ${w.heightAt(-255, -335).toFixed(0)}m`);
{ const r = EAST_ROADS.find((q) => q.id === 'summit'); let L = 0, up = 0, max = 0, steep = []; r.pts.forEach((p, i) => { if (!i) return; const a = r.pts[i - 1], l = Math.hypot(p[0] - a[0], p[1] - a[1]), g = (p[2] - a[2]) / l; L += l; up += p[2] - a[2]; max = Math.max(max, g); if (g > .18) steep.push(`${p[0].toFixed(0)},${p[1].toFixed(0)} ${(g * 100).toFixed(0)}%`); });
  check('登山路平均坡度 ≤18%、沒有持續陡段', up / L <= .18 && steep.length === 0, `長 ${L.toFixed(0)}m、爬升 ${up.toFixed(1)}m、平均 ${(up / L * 100).toFixed(1)}%、最陡 ${(max * 100).toFixed(1)}%`); }
console.log(failed ? `${failed} 項失敗` : '全部通過'); process.exit(failed ? 1 : 0);

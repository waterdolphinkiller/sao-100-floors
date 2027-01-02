// 西南岸白堊崖：崖頂可達、崖面陡到擋下攀爬、崖腳入海，且不影響鹽田與古堡的既有高度。
import { readFileSync } from 'node:fs';
import { WHITE_CLIFFS, STRATA, cliffInfo, cliffLand, cliffProfile, strataBands, talusTop } from '../white-cliffs.js';
import { MAIN_GRID } from '../terrain-grid.js';
import { siteLand } from '../map-sites.js';

let failed = 0; const check = (n, ok, d = '') => { if (!ok) failed++; console.log(`${ok ? 'OK  ' : 'FAIL'} ${n} ${d}`); };
const at = (x, z, base = 2) => cliffLand(x, z, base);

// 最高段（x=-132）：崖頂邊高、崖面 6m 內落差超過可走坡度上限（WALK.maxGrade=1.2）
check('崖頂邊高度', at(-132, 121) > 26, at(-132, 121).toFixed(1));
check('崖面陡到擋下', (at(-132, 121) - at(-132, 127)) / 6 > 1.2, ((at(-132, 121) - at(-132, 127)) / 6).toFixed(2));
check('崖腳近海平面', Math.abs(at(-132, 128) - WHITE_CLIFFS.shoreY) < 0.3, at(-132, 128).toFixed(2));
check('崖外海床', at(-132, 145) < -1.5, at(-132, 145).toFixed(2));
// 北坡可走上崖頂：平均坡度低於上限
check('北坡可走', (at(-132, 121) - at(-132, 70)) / 51 < 1.2, ((at(-132, 121) - at(-132, 70)) / 51).toFixed(2));
// 西溪缺口崖高明顯低於兩側
check('西溪缺口', cliffInfo(-110, 124).top < cliffInfo(-132, 122).top - 8, cliffInfo(-110, 124).top.toFixed(1));
// 燈塔站在崖頂草帽上（海側法線北側）
check('燈塔在崖頂側', cliffInfo(WHITE_CLIFFS.lighthouse.x, WHITE_CLIFFS.lighthouse.z).s < -4);
// 不影響既有地標：鹽田與古堡高度由 siteLand 原路徑決定，白崖不介入
check('鹽田不受影響', Math.abs(siteLand(-60, 104, 2) - 0.42) < 0.6, siteLand(-60, 104, 2).toFixed(2));
check('古堡不受影響', Math.abs(siteLand(0, 115.5, 2) - 1.7) < 0.6, siteLand(0, 115.5, 2).toFixed(2));
// 崖線全段在主地形格網內，走路網格查得到
for (const g of [MAIN_GRID.full, MAIN_GRID.eco]) { const U = g.unit * MAIN_GRID.BLOCK; check('崖線在主地形格網內', WHITE_CLIFFS.line.every(([x, z]) => x > g.bx0 * U && z + 25 < g.bz1 * U)); }

// 地質：地層水平連續、崩積裙坡角 30–35°、崖頂平坦、崖前有侵蝕平台
{ const a = strataBands(16), b = strataBands(28); check('地層以固定高程分層：低崖段的層面在高崖段同高延續', a.slice(0, -1).every(([y0, y1, , c], i) => b[i][0] === y0 && b[i][1] === y1 && b[i][3] === c), `${a.length}／${b.length} 層`);
  check('硬層出簷、軟層內凹', STRATA.some((s) => s.out > .5) && STRATA.some((s) => s.out < -.25)); }
const F = WHITE_CLIFFS.faceRun + WHITE_CLIFFS.talusLip; // 崩積裙開始往下的位置
{ let bad = 0, n = 0, deg = []; for (const [x, top] of [[-290, 15], [-254, 17], [-220, 17.2]]) { const info = cliffInfo(x, WHITE_CLIFFS.line.reduce((q, p, i, L) => (i && x >= L[i - 1][0] && x <= p[0] ? L[i - 1][1] + (p[1] - L[i - 1][1]) * (x - L[i - 1][0]) / (p[0] - L[i - 1][0]) : q), 0)), foot = talusTop(info.run, top, x), L = (foot - WHITE_CLIFFS.shoreY) / Math.tan(WHITE_CLIFFS.talusDeg * Math.PI / 180); if (L < .6) continue; n++;
    const d = Math.atan((cliffProfile(F + .05, top, { talus: foot }) - cliffProfile(F - .05 + L, top, { talus: foot })) / (L - .1)) * 180 / Math.PI; deg.push(d.toFixed(0)); if (d < 30 || d > 35) bad++; }
  check('崩積裙坡角 30–35°', n >= 2 && bad === 0, deg.join('/') + '°'); }
check('西延段崖頂平坦', [[-262, 117], [-250, 128], [-280, 128], [-236, 122]].every(([x, z]) => Math.abs(siteLand(x + 4, z, 2) - siteLand(x - 4, z, 2)) / 8 < .16 && Math.abs(siteLand(x, z + 4, 2) - siteLand(x, z - 4, 2)) / 8 < .16));
check('崖前侵蝕平台可涉水', (() => { const t = talusTop(0, 20, -250), L = (t - WHITE_CLIFFS.shoreY) / Math.tan(WHITE_CLIFFS.talusDeg * Math.PI / 180); return [1, 5, 10].every((q) => { const h = cliffProfile(F + L + q, 20, { talus: t }); return h < WHITE_CLIFFS.shoreY + .01 && h > -.9; }); })());
check('人工拱與海蝕柱已移除', !/SEA_STACKS|sea-stacks|海蝕門/.test(readFileSync(new URL('../cliff-walk.js', import.meta.url), 'utf8')));

console.log(failed ? `${failed} FAIL` : 'ALL OK');
process.exit(failed ? 1 : 0);

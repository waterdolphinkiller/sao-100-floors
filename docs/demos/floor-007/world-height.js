// world-height.js — 第七層地面高度的單一真相：地圖、畫面、走路、水深讀同一個函式。
// 合成順序固定，後一層以前一層為底漸入：
//   主島 → 東部平原（含海床）→ 港區山城 → 地標整地 → 特里布拉 → 山路驛站 → 切河 → 修路
// 走路不直接用函式值，而是讀「畫面那張網格的三角面」：陡坡上函式與網格會差好幾公尺，
// 腳就會浮空或沉進山裡；讀同一張網格，兩者一定相同。橋面、階梯另列一層，依腳的高度選層。
import { createTerrainField } from './terrain.js';
import { hillHeightAt, hillRoadInfo, HILL_TOWN, HILL_PATCH, inHillWalkable, city2StairInfo, city2RampInfo, city2LaneDeck, city2PierDeck, hillKeepDecks, hillKeepBlocks } from './second-city.js';
import { plainHeightAt, carveRiver, gradeRoads, bridgeDeckAt, eastRoadInfo, riverInfo, RIVER_HALF, RIVER_REACHES, EAST_ROADS, SEA_Y, PLAIN } from './east-plain.js';
import { siteLand, inSiteWalkable, pierDeckAt, coastDeckAt, inCove, brookInfo, BROOK_HALF } from './map-sites.js';
import { megaDecks, megaBlocks } from './mega-data.js';
import { tribulaHeightAt, tribulaMaskAt, inTribulaWalkable, TRIBULA_PATCH } from './tribula.js';
import { inMassifWalkable, inNorthwest, NW_MASSIF, TOWER_BASE, BONE_LAND } from './relocation.js';
import { createLodGrid, MAIN_GRID } from './terrain-grid.js'; // 主地形非均勻格網：畫面與走路同一份
import { WHITE_CLIFFS } from './white-cliffs.js';
import { waystationHeightAt, waystationMaskAt, inWaystationWalkable, WAYSTATION_PATCH } from './waystation.js';

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smoothstep = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const insetOf = (p, x, z) => Math.min(x - p.x0, p.x1 - x, z - p.z0, p.z1 - z);
const smax = (a, b, k) => { const t = clamp01(.5 + (a - b) / (2 * k)); return lerp(b, a, t) + k * t * (1 - t); };

export const WORLD_HEIGHT = {
  rim: [112, 126],     // 主島內圈維持原高；此帶之外低於平原處由平原補上
  islandEnd: 205,      // 超過此半徑主島只剩海床，省略計算
  handX: [128, 134, 140, 146], // 主島／平原面片交接：平原先浮上來，主島再沉下去
  handZ: [166, 171, 174, 179],
  sinkM: 1.1, deepSinkM: 16, // 退場面片下沉量：近緣淺、完全被蓋住處深（粗網格不從陡壁戳出）
  hillFade: [4, 14],   // 山城面片邊緣漸入平原
  plazaLiftM: 0.18, plazaR: [99, 106], // 核心台地 -0.18，畫面另鋪廣場面：走路補回
  wadeM: 1.15,         // 可涉水深度（約腰高）；更深即擋下
};
/** 移動規則（公尺）：可跨上的階高、可走上的坡、離地判定。 */
export const WALK = { stepUp: 0.42, maxGrade: 1.2, probe: 0.6, dropM: 0.38, headroom: 2.1 };
const HILL_WORLD = { x0: HILL_PATCH.x0 + HILL_TOWN.dx, x1: HILL_PATCH.x1 + HILL_TOWN.dx, z0: HILL_PATCH.z0 + HILL_TOWN.dz, z1: HILL_PATCH.z1 + HILL_TOWN.dz };
export { HILL_WORLD };

/** 平原面片的網格線：河道帶加密，其餘放寬。 */
export function plainGridLines(eco = false) {
  const k = eco ? 1.6 : 1, xs = [], zs = [];
  for (let x = PLAIN.x0; x < PLAIN.x1 - .01;) { xs.push(x); x += (x > 148 && x < 224 ? 1.7 : x < 280 ? 3 : 4.2) * k; }
  for (let z = PLAIN.z0; z < PLAIN.z1 - .01;) { zs.push(z); z += (z > -215 && z < 130 ? 2.9 : 5) * k; }
  xs.push(PLAIN.x1); zs.push(PLAIN.z1);
  return { xs, zs };
}
const evenLines = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);

// 一張面片的取樣器：頂點高度用到才算，之後查表；三角形切法與 THREE.PlaneGeometry 相同。
function sheet(xs, zs, fn) {
  const nx = xs.length, H = new Float32Array(nx * zs.length).fill(NaN);
  const find = (arr, v) => { let a = 0, b = arr.length - 2; while (a < b) { const m = (a + b + 1) >> 1; if (arr[m] <= v) a = m; else b = m - 1; } return a; };
  const at = (i, j) => { const q = j * nx + i; if (H[q] !== H[q]) H[q] = fn(xs[i], zs[j]); return H[q]; };
  return {
    xs, zs, at,
    sample(x, z) {
      if (x < xs[0] || x > xs[nx - 1] || z < zs[0] || z > zs[zs.length - 1]) return -Infinity;
      const i = find(xs, x), j = find(zs, z);
      const u = (x - xs[i]) / (xs[i + 1] - xs[i]), v = (z - zs[j]) / (zs[j + 1] - zs[j]);
      return u + v <= 1
        ? at(i, j) + (at(i + 1, j) - at(i, j)) * u + (at(i, j + 1) - at(i, j)) * v
        : at(i + 1, j + 1) + (at(i, j + 1) - at(i + 1, j + 1)) * (1 - u) + (at(i + 1, j) - at(i + 1, j + 1)) * (1 - v);
    },
  };
}

// ── 主地形格距分級 ──
const rectD = (cx, cz, half, x, z) => Math.hypot(Math.max(0, Math.abs(x - cx) - half), Math.max(0, Math.abs(z - cz) - half));
const near = (pts, cx, cz, half, d) => pts.some(([x, z]) => rectD(cx, cz, half, x, z) < d);
/** 回傳區塊格距倍率：近景 1（省電檔 2）、可走郊野 ×2、不可達山體與深海 ×4～×8；被其他面片蓋滿的區塊回 0。 */
function mainCell(eco, hidden, heightAt) {
  const roads = EAST_ROADS.flatMap((r) => r.pts.filter((_, i) => i % 2 === 0)), rivers = RIVER_REACHES.flatMap((r) => r.line.filter((_, i) => i % 2 === 0)), k = eco ? 2 : 1;
  const cliffs = WHITE_CLIFFS.line.slice(1).flatMap(([bx, bz], i) => { const [ax, az] = WHITE_CLIFFS.line[i]; return Array.from({ length: 9 }, (_, q) => [ax + (bx - ax) * q / 8, az + (bz - az) * q / 8]); });
  return (cx, cz, half) => {
    const probe = [-1, -.5, 0, .5, 1].flatMap((a) => [-1, -.5, 0, .5, 1].map((b) => [cx + a * half, cz + b * half]));
    if (probe.every(([x, z]) => hidden(x, z) >= .999)) return 0;
    const r = rectD(cx, cz, half, 0, 0), hs = probe.filter((_, i) => i % 2 === 0).map(([x, z]) => heightAt(x, z)), lo = Math.min(...hs), hi = Math.max(...hs);
    if (eco && near([[-99.6, 106.2], [-102, 112]], cx, cz, half, 3)) return 1; // 東觀景台支線貼著沖溝壁上坡：省電檔 4.5m 格會把坡折成跨不過的階
    if (r < 122 || near(roads, cx, cz, half, 7) || near(cliffs, cx, cz, half, 12) || Math.hypot(cx - TOWER_BASE.x, cz - TOWER_BASE.z) < 34 || Math.hypot(cx - BONE_LAND.x, cz - BONE_LAND.z) < (eco ? 20 : 32)) return hi < -2.5 ? 4 : k; // 主城、主路線、崖線、塔基、骸骨草原：維持原格距
    if (near(rivers, cx, cz, half, 6)) return k; // 河道：河床與岸坡要切得出來
    if (hi < -2.5 || cz + half < -395 || cx - half < -365) return 8; // 深海與外圈背坡
    if (lo > NW_MASSIF.walkTop + 4) return eco ? 8 : 4; // 不可達山體：低面剪影
    return eco ? 4 : 2;
  };
}

export function createWorldHeight({ mainHeightAt = createTerrainField().heightAt, eco = false } = {}) {
  const W = WORLD_HEIGHT;
  const hillW = (x, z) => smoothstep(W.hillFade[0], W.hillFade[1], insetOf(HILL_WORLD, x, z));
  const belowTribula = (x, z, main) => {
    const r = Math.hypot(x, z);
    let h = r > W.islandEnd ? -6.5 : (main ?? mainHeightAt(x, z));
    if (r > W.rim[0]) {
      const k = smoothstep(W.rim[0], W.rim[1], r);
      h = lerp(h, smax(h, plainHeightAt(x, z), 1.2), k);
    }
    const w = hillW(x, z);
    const s = siteLand(x, z, w > 0 ? lerp(h, hillHeightAt(x, z), w) : h);
    return x < -40 ? gradeRoads(x, z, s) : s; // 西側道路穿過村莊面片，村基要疊在修好的路上
  };
  const belowWaystation = (x, z, main) => {
    const h = belowTribula(x, z, main);
    return tribulaMaskAt(x, z) > 0 ? tribulaHeightAt(x, z, h) : h;
  };
  /** 地面高度（公尺，水下為河床／海床）。main 可傳入已算好的主島高，省一次計算。 */
  const heightAt = (x, z, main) => {
    const h = belowWaystation(x, z, main);
    return gradeRoads(x, z, carveRiver(x, z, waystationMaskAt(x, z) > 0 ? waystationHeightAt(x, z, h) : h));
  };

  // 面片分工：每處一定有一張正好在 heightAt，其餘沉到下面。
  const [px0, px1, mx0, mx1] = W.handX, [pz0, pz1, mz0, mz1] = W.handZ;
  const plainOwns = (x, z) => Math.max(smoothstep(px0, px1, x), x >= PLAIN.x0 ? smoothstep(pz0, pz1, -z) : 0);
  const tuck = (d) => (d < 0 ? 0 : d < 13 ? .85 : 1); // 面片邊緣往內 13m（最粗一格）只略沉、藏在平原下，過了才深沉：邊界外不會露出下沉的斜面
  const mainGone = (x, z) => Math.min(tuck(z - PLAIN.z0), Math.max(smoothstep(mx0, mx1, x), Math.min(tuck(x - PLAIN.x0), smoothstep(mz0, mz1, -z)))); // 平原面片北緣以外（山腳背坡）仍由主地形負責
  const patchCover = (x, z) => Math.max(
    tribulaMaskAt(x, z) * smoothstep(1, 5, insetOf(TRIBULA_PATCH, x, z)),
    waystationMaskAt(x, z) * smoothstep(1, 5, insetOf(WAYSTATION_PATCH, x, z)));
  const sunk = (c) => W.sinkM * smoothstep(0.55, 0.85, c) + W.deepSinkM * smoothstep(0.9, 1, c);
  const cover = {
    main: (x, z) => Math.max(mainGone(x, z), patchCover(x, z)),
    plain: (x, z) => Math.max(1 - plainOwns(x, z), smoothstep(22, 30, insetOf(HILL_WORLD, x, z)), patchCover(x, z)),
    hill: (x, z) => 1 - hillOwns(x, z),
  };
  const terrainMeshAt = (x, z, main) => heightAt(x, z, main) - sunk(cover.main(x, z));
  const hillOwns = (x, z) => smoothstep(16, 20, insetOf(HILL_WORLD, x, z));
  const plainMeshAt = (x, z) => heightAt(x, z)
    - sunk(cover.plain(x, z));
  const hillMeshAt = (x, z) => heightAt(x, z) - sunk(cover.hill(x, z));
  /** 退場邊緣的法線改用真正地面的坡度：面片往下收的那一格若照自身法線打光，會被當成陡崖塗上岩色。 */
  const RIM = [0, 3, 6].flatMap((r) => (r ? [[r, 0], [-r, 0], [0, r], [0, -r]] : [[0, 0]]));
  const rimNormals = (geo, name, dx = 0, dz = 0) => {
    const p = geo.attributes.position, n = geo.attributes.normal, e = 1.4;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) + dx, z = p.getZ(i) + dz;
      if (!RIM.some(([ox, oz]) => cover[name](x + ox, z + oz) >= .01)) continue; // 緊鄰退場格的那一排頂點也要修，否則接縫旁會出現一條岩色直線
      const gx = (heightAt(x - e, z) - heightAt(x + e, z)) / (2 * e), gz = (heightAt(x, z - e) - heightAt(x, z + e)) / (2 * e), l = Math.hypot(gx, 1, gz);
      n.setXYZ(i, gx / l, 1 / l, gz / l);
    }
  };

  const g = plainGridLines(eco);
  const sheets = {
    main: createLodGrid(eco ? MAIN_GRID.eco : MAIN_GRID.full, (x, z) => terrainMeshAt(x, z), mainCell(eco, cover.main, heightAt)),
    plain: sheet(g.xs, g.zs, plainMeshAt),
    hill: sheet(evenLines(HILL_WORLD.x0, HILL_WORLD.x1, eco ? 100 : 160), evenLines(HILL_WORLD.z0, HILL_WORLD.z1, eco ? 98 : 156), hillMeshAt),
    tribula: sheet(evenLines(TRIBULA_PATCH.x0, TRIBULA_PATCH.x1, eco ? 84 : 132), evenLines(TRIBULA_PATCH.z0, TRIBULA_PATCH.z1, eco ? 62 : 98),
      (x, z) => tribulaHeightAt(x, z, belowTribula(x, z)) + .03),
    waystation: sheet(evenLines(WAYSTATION_PATCH.x0, WAYSTATION_PATCH.x1, eco ? 64 : 104), evenLines(WAYSTATION_PATCH.z0, WAYSTATION_PATCH.z1, eco ? 58 : 94),
      (x, z) => waystationHeightAt(x, z, belowWaystation(x, z)) + .03),
  };
  /** 畫面上看得到的地面高度（最高的那張面片）。 */
  const surfaceAt = (x, z) => {
    let h = -Infinity;
    for (const k in sheets) { const v = sheets[k].sample(x, z); if (v > h) h = v; }
    return h;
  };
  /** 架高或另鋪的踏面：橋、山路、巷道、階梯、坡道。沒有就回 null。 */
  const decksAt = (x, z) => {
    const out = [], bridge = bridgeDeckAt(x, z);
    if (bridge !== null) out.push(bridge);
    else { const r = eastRoadInfo(x, z); if (r.d <= r.width / 2) out.push(r.y); }
    const pier = pierDeckAt(x, z); if (pier !== null) out.push(pier); // 魚市棧橋
    const coast = coastDeckAt(x, z); if (coast !== null) out.push(coast); // 南灣石橋、港口棧橋、砲台平台
    out.push(...megaDecks(x, z)); // 行政巨構
    if (insetOf(HILL_WORLD, x, z) > 0) {
      const lx = x - HILL_TOWN.dx, lz = z - HILL_TOWN.dz, r = hillRoadInfo(x, z);
      if (r.d <= 2.6) out.push(r.y);
      for (const s of [city2StairInfo(lx, lz), city2RampInfo(lx, lz)]) if (s) out.push(s.y);
      for (const y of [city2LaneDeck(lx, lz), city2PierDeck(lx, lz)]) if (y !== null) out.push(y);
      out.push(...hillKeepDecks(x, z)); // 主堡石階與塔頂
    }
    return out;
  };
  /**
   * 腳底高度。feet 為目前腳高：站在橋下就留在橋下，走上橋就在橋上；不給就取最高一層（傳送、擺放用）。
   */
  const walkAt = (x, z, feet = Infinity) => {
    const r = Math.hypot(x, z);
    let h = surfaceAt(x, z) + W.plazaLiftM * (1 - smoothstep(W.plazaR[0], W.plazaR[1], r));
    for (const d of decksAt(x, z)) if (d > h && d <= feet + WALK.stepUp + .2) h = d;
    return r < MAIN_R && !inCove(x, z) ? Math.max(0, h) : h; // 南灣缺口照實際地形走；其餘 主城區沿用原規則：溪溝上平走
  };
  /** 能否從 (x,z) 往 (nx,nz) 踏一步：太陡或階太高就擋，往下不擋。 */
  const canStep = (x, z, nx, nz, feet) => {
    if (hillKeepBlocks(x, z, nx, nz, feet) || megaBlocks(x, z, nx, nz, feet)) return false;
    const a = walkAt(nx, nz, feet), rise = a - feet;
    if (rise > WALK.stepUp) return false;
    const len = Math.hypot(nx - x, nz - z); if (len < 1e-6 || rise <= 0) return true;
    const px = nx + (nx - x) / len * WALK.probe, pz = nz + (nz - z) / len * WALK.probe;
    const ahead = walkAt(px, pz, Math.max(feet, a)) - a;
    return ahead <= WALK.stepUp || (ahead / WALK.probe) <= WALK.maxGrade;
  };
/** 水深：海與河各有自己的水面。 */
  const waterDepthAt = (x, z) => {
    const g = surfaceAt(x, z), r = riverInfo(x, z), b = brookInfo(x, z);
    return Math.max(0, SEA_Y - g, r.d < RIVER_HALF + 1.5 ? r.y - g : 0, b.d < BROOK_HALF + .6 ? b.y - g : 0);
  };
  /** 可走範圍：主城圓區、特里布拉、驛站、道路沿線、地標、整片東部平原與山城；深水擋下。 */
  const walkable = (x, z) => {
    if (city2PierDeck(x - HILL_TOWN.dx, z - HILL_TOWN.dz) !== null || pierDeckAt(x, z) !== null || coastDeckAt(x, z) !== null) return true;
    if (inCove(x, z)) return waterDepthAt(x, z) < W.wadeM;
    if (inNorthwest(x, z) && Math.hypot(x, z) > MAIN_R) { const h = heightAt(x, z); if (h > NW_MASSIF.walkTop) return false; if (inMassifWalkable(x, z, h)) return waterDepthAt(x, z) < W.wadeM; } // 西北：低地、丘陵與塔基山肩以下可走，高山草甸以上的峰體與雪線不可到達
    if (Math.hypot(x, z) <= MAIN_R || inTribulaWalkable(x, z) || inWaystationWalkable(x, z) || eastRoadInfo(x, z).d < 6 || inHillWalkable(x, z) || inSiteWalkable(x, z)) return bridgeDeckAt(x, z) !== null || Math.hypot(x, z) <= MAIN_R || waterDepthAt(x, z) < W.wadeM;
    return x > 100 && x < 438 && z > (x < 200 ? -305 : -226) && Math.hypot(x, z) < 436 && waterDepthAt(x, z) < W.wadeM;
  };
  return { heightAt, walkAt, surfaceAt, decksAt, canStep, walkable, waterDepthAt, terrainMeshAt, plainMeshAt, hillMeshAt, rimNormals, belowTribula, belowWaystation, sheets };
}
export const MAIN_R = 113;

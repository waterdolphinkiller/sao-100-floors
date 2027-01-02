// terrain-grid.js — 主地形的非均勻格網：同一份格網同時給畫面（三角面）與走路（取樣器），兩者不會各用各的格距。
// 面積往西北擴 35%，面數不加：城區、主路線、河岸與崖線維持原格距；林地與丘陵 ×2；不可達山體與深海 ×4～×8；
// 被平原、村莊、驛站面片完全蓋住的區塊直接不建。相鄰區塊格距不同時，細的一側把邊上多出來的點落在粗邊的直線上，不留裂縫。
// 純函式、無 Three 依賴。三角形切法與 THREE.PlaneGeometry 相同（u+v<=1 為左上三角）。

/** 區塊設定：unit 為最細格距（公尺），每區塊邊長 BLOCK 格。範圍以區塊數計，原點落在格線上。 */
export const MAIN_GRID = Object.freeze({
  BLOCK: 8,
  full: Object.freeze({ unit: 2.8125, bx0: -17, bx1: 8, bz0: -18, bz1: 9 }),
  eco: Object.freeze({ unit: 2.25, bx0: -21, bx1: 10, bz0: -23, bz1: 11 }),
});

/**
 * @param {object} g MAIN_GRID.full / eco
 * @param {(x:number,z:number)=>number} heightOf 頂點高度
 * @param {(cx:number,cz:number,half:number)=>number} cellOf 區塊格距倍率（1/2/4/8），0＝不建
 */
export function createLodGrid(g, heightOf, cellOf) {
  const B = MAIN_GRID.BLOCK, U = g.unit, nbx = g.bx1 - g.bx0, nbz = g.bz1 - g.bz0, NX = nbx * B, NZ = nbz * B, X0 = g.bx0 * B * U, Z0 = g.bz0 * B * U, S = B * U;
  const cell = new Uint8Array(nbx * nbz);
  for (let j = 0; j < nbz; j++) for (let i = 0; i < nbx; i++) cell[j * nbx + i] = cellOf(X0 + (i + .5) * S, Z0 + (j + .5) * S, S / 2);
  const H = new Float32Array((NX + 1) * (NZ + 1)).fill(NaN), raw = (i, j) => { const q = j * (NX + 1) + i; if (H[q] !== H[q]) H[q] = heightOf(X0 + i * U, Z0 + j * U); return H[q]; };
  const cellAt = (bi, bj) => (bi < 0 || bj < 0 || bi >= nbx || bj >= nbz ? 0 : cell[bj * nbx + bi]);
  /** 格點高度：落在較粗鄰塊邊上的點取粗邊兩端內插。 */
  const at = (i, j) => {
    const ei = i % B === 0, ej = j % B === 0;
    if (ei === ej) return raw(i, j); // 區塊角點，或區塊內部
    const c = ei ? Math.max(cellAt(i / B - 1, Math.floor(j / B)), cellAt(i / B, Math.floor(j / B))) : Math.max(cellAt(Math.floor(i / B), j / B - 1), cellAt(Math.floor(i / B), j / B));
    const v = ei ? j : i, r = c ? v % c : 0; if (!r) return raw(i, j);
    const a = v - r, t = r / c, p = ei ? raw(i, a) : raw(a, j), q = ei ? raw(i, a + c) : raw(a + c, j); return p + (q - p) * t;
  };
  const sample = (x, z) => {
    const fx = (x - X0) / U, fz = (z - Z0) / U; if (fx < 0 || fz < 0 || fx > NX || fz > NZ) return -Infinity;
    const bi = Math.min(nbx - 1, Math.floor(fx / B)), bj = Math.min(nbz - 1, Math.floor(fz / B)), c = cell[bj * nbx + bi]; if (!c) return -Infinity;
    const i = Math.min((bi + 1) * B - c, Math.floor(fx / c) * c), j = Math.min((bj + 1) * B - c, Math.floor(fz / c) * c), u = (fx - i) / c, v = (fz - j) / c;
    return u + v <= 1 ? at(i, j) + (at(i + c, j) - at(i, j)) * u + (at(i, j + c) - at(i, j)) * v
      : at(i + c, j + c) + (at(i, j + c) - at(i + c, j + c)) * (1 - u) + (at(i + c, j) - at(i + c, j + c)) * (1 - v);
  };
  /** 畫面用：頂點（共用，含接縫點）與三角面索引。 */
  const build = () => {
    const ids = new Map(), P = [], I = [], id = (i, j) => { const k = j * (NX + 1) + i; let q = ids.get(k); if (q === undefined) { ids.set(k, q = ids.size); P.push(X0 + i * U, at(i, j), Z0 + j * U); } return q; };
    for (let bj = 0; bj < nbz; bj++) for (let bi = 0; bi < nbx; bi++) { const c = cell[bj * nbx + bi]; if (!c) continue;
      for (let j = bj * B; j < (bj + 1) * B; j += c) for (let i = bi * B; i < (bi + 1) * B; i += c) { const a = id(i, j), b = id(i, j + c), d = id(i + c, j), e = id(i + c, j + c); I.push(a, b, d, b, e, d); } }
    return { positions: new Float32Array(P), indices: new Uint32Array(I) };
  };
  const stats = () => { const by = {}; let tris = 0; cell.forEach((c) => { by[c] = (by[c] ?? 0) + 1; if (c) tris += 2 * (B / c) ** 2; }); return { tris, blocks: cell.length, by, unit: U, x0: X0, z0: Z0, x1: X0 + NX * U, z1: Z0 + NZ * U, blockM: S }; };
  return { x0: X0, z0: Z0, x1: X0 + NX * U, z1: Z0 + NZ * U, at, sample, build, stats, cell, nbx, nbz, blockM: S };
}

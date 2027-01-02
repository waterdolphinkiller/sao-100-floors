// white-cliffs.js — 西南岸白堊崖：水平地層、差異侵蝕的出簷與凹槽、平坦崖頂、崖腳崩積裙與海蝕平台。
// 座標與高度的單一來源在本檔：map-sites.js 的 siteLand() 引用 cliffLand()，畫面與走路讀同一組數。
// 崖線西起主島西南角、東止鹽田西側，避開南灣港灣與古堡；西溪出口處留一缺口（懸谷），溪水在此入海。
// 效能：崖面一張頂點色幾何（1 draw），落石 instanced（1 draw），共 2 draw calls。
// 燈塔、步道、觀景台、潮池在 cliff-walk.js。

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smoothstep = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

/** 崖頂邊線（西→東）：[x, z, 崖頂高, 崖頂平坦寬]。x 東、z 南、公尺。缺口在西溪出口（x≈-110），崖高在此降到 10m。
 * 2027-01-02 擴圖：崖線沿同一走向往西延伸 5 段（WEST_SEGS），骸骨草原就在延伸段的平坦崖頂上；東段 5 段座標不動。
 * 整列是一座單面山：南面是海蝕陡崖，北面是順層緩坡，坡腳就是平原河西南支的順走向谷。 */
export const WHITE_CLIFFS = {
  line: [[-326, 128, 9, 20], [-304, 149, 13, 34], [-272, 160, 16.5, 50], [-236, 150, 17.5, 50], [-204, 122, 17, 34], [-176, 96, 16, 12], [-156, 112, 23, 4], [-132, 122, 28, 4], [-110, 124, 14, 4], [-92, 114, 25, 4], [-82, 102, 18, 4]],
  faceRun: 5,        // 崖面水平落差距離：頂高在 5m 內落到崩積裙頂，陡階規則擋下攀爬
  plateauRun: 58,    // 崖頂草原往北緩降回原地形的距離（可走上崖頂的坡），由平坦寬外緣起算
  shoreY: -0.15, // 崖腳濕碎石灘（高於海面 SEA_Y=-0.38）
  seabedY: -3.4,     // 崖外海床高
  talusLip: 2.2,     // 崩積裙頂寬：碎石堆抵著岩面，岩層不從坡上戳出
  talusDeg: 32,      // 崖腳崩積裙坡角（鬆散白堊碎塊的安息角約 30–35°）
  platform: 11,      // 崩積裙外的海蝕平台寬（低潮露出、可涉水）
  lighthouse: { x: -150, z: 104 }, // 崖頂燈塔（崖線北側 9m，站在草帽上）
};
const WEST_SEGS = 5, T_JOIN = .14; // 東段沿用原本的 t 刻度（0–1），西延段一律回 T_JOIN，只在最西端漸入
const TALUS_TAN = Math.tan(WHITE_CLIFFS.talusDeg * Math.PI / 180);

/** 點到崖線的最近位置：回傳 { s, top, flat, t, run }，s>0 為海側（南）、s<0 為崖頂側（北），top 為該處崖頂高，run 為沿崖線的里程。 */
export function cliffInfo(x, z) {
  const L = WHITE_CLIFFS.line;
  let best = null, run = 0, sw = 0, st = 0, sf = 0;
  for (let i = 1; i < L.length; i++) {
    const [ax, az, ah, af] = L[i - 1], [bx, bz, bh, bf] = L[i];
    const dx = bx - ax, dz = bz - az, len2 = dx * dx + dz * dz, len = Math.sqrt(len2);
    const u = clamp01(((x - ax) * dx + (z - az) * dz) / len2);
    const px = ax + dx * u, pz = az + dz * u;
    const nx = -dz / len, nz = dx / len; // 海側法線（南）
    const s = (x - px) * nx + (z - pz) * nz;
    const d2 = (x - px) ** 2 + (z - pz) ** 2;
    if (!best || d2 < best.d2) {
      const old = (i - 1 - WEST_SEGS + u) / (L.length - 1 - WEST_SEGS);
      best = { d2, s, top: lerp(ah, bh, u), flat: lerp(af, bf, u), t: i <= WEST_SEGS ? (i === 1 ? T_JOIN * u : T_JOIN) : Math.max(T_JOIN, old), px, pz, nx, nz, run: run + len * u };
    }
    { const w = 1 / (d2 + 9) ** 2; sw += w; st += w * lerp(ah, bh, u); sf += w * lerp(af, bf, u); }
    run += len;
  }
  const k = smoothstep(-8, -30, best.s) * smoothstep(-176, -204, x); // 西延段崖線外凸：離崖緣遠的北坡改用各段加權平均，兩段之間不出現斷層
  if (k > 0) { best.top = lerp(best.top, st / sw, k); best.flat = lerp(best.flat, sf / sw, k); }
  return best;
}

/** 崩積裙頂高：崖越高、堆得越高；瀑布、沖溝與潮池一帶常被浪掃走，只留薄薄一層。 */
export function talusTop(run, top, x = 0) {
  const lobe = .5 + .5 * Math.sin(run * .17 + Math.sin(run * .061) * 1.8), swept = smoothstep(5, 15, Math.abs(x + 136.7)) * (x > -128 && x < -92 ? .25 : 1);
  return WHITE_CLIFFS.shoreY + Math.min(top * .3, (1.2 + 4.2 * lobe) * swept);
}
/** 崖體高度剖面（不含與原地形的混合）：平坦崖頂 → 順層緩坡；崖面陡落 → 崩積裙 → 海蝕平台 → 海床。 */
export function cliffProfile(s, top, { flat = 4, talus = WHITE_CLIFFS.shoreY } = {}) {
  const C = WHITE_CLIFFS;
  if (s <= 0) return lerp(top, 2.5, smoothstep(flat, flat + C.plateauRun - 6, -s)); // 草原往北緩降回平地
  if (s < C.faceRun) return lerp(top, talus, smoothstep(0, C.faceRun, s));
  if (s < C.faceRun + C.talusLip) return talus; // 崩積裙頂貼著岩面，蓋住岩腳
  const foot = C.faceRun + C.talusLip + (talus - C.shoreY) / TALUS_TAN;
  if (s < foot) return talus - (s - C.faceRun - C.talusLip) * TALUS_TAN;
  return s < foot + C.platform ? lerp(C.shoreY, C.shoreY - .5, (s - foot) / C.platform) : lerp(C.shoreY - .5, C.seabedY, smoothstep(0, 9, s - foot - C.platform));
}

/**
 * 把白崖疊進地形高度（siteLand 呼叫）：崖頂側只抬高不壓低原有丘陵，
 * 海側只壓低成崩積裙、海蝕平台與海床；兩端與遠處漸入原地形，不留直切邊。
 */
export function cliffLand(x, z, h) {
  if (x < -356 || x > -58 || z < 30 || z > 204) return h;
  const { s, top, flat, t, run } = cliffInfo(x, z);
  const endFade = smoothstep(0, 0.1, t) * smoothstep(1, 0.9, t);
  if (endFade <= 0) return h;
  const reach = s <= 0 ? 1 : 1 - smoothstep(26, 38, s); // 北側剖面本身降回平地，不另加漸入帶
  const w = endFade * reach;
  if (w <= 0) return h;
  const talus = talusTop(run, top, x), target = cliffProfile(s, top, { flat, talus }), foot = WHITE_CLIFFS.faceRun + WHITE_CLIFFS.talusLip + (talus - WHITE_CLIFFS.shoreY) / TALUS_TAN;
  // 崩積裙外先留一道可涉水的海蝕平台，再併入原海床：落水處是淺灘，不會一步踩進深海
  const shaped = s < 0 ? Math.max(h, target) : s < foot ? target : lerp(target, Math.min(h, target), smoothstep(7, 18, s - foot));
  return lerp(h, shaped, w);
}

/** 白崖一帶的可走範圍：崖頂草原、沖溝與崖腳海蝕平台（崖面由陡階規則擋下，深水由水深擋下）。 */
export function onCliffTop(x, z) {
  if (x < -330 || x > -74 || z < 20 || z > 186) return false;
  const { s, t, flat } = cliffInfo(x, z); return t > .02 && s > -68 - flat && s < 28;
}

// ── 畫面 ──────────────────────────────────────────────────────────────
// 崖面是沉積岩：地層以「固定高程」水平分層，整座崖同一組層面，走到哪一段層線都接得上、不隨崖頂高低起伏。
// 硬層（燧石、硬白堊）抗蝕出簷，軟層（泥質白堊）退成凹槽；浪蝕帶最軟，崖腳內凹。崩積裙與海蝕平台是地形本身，不另鋪面。
/** 地層單元：{ h 層厚, out 相對崖面凸出量, color }，由崖腳往上循環。 */
export const STRATA = Object.freeze([{ h: 2.3, out: .1, color: 0xefe8d6 }, { h: .26, out: .55, color: 0x8b8272 }, { h: 1.9, out: .26, color: 0xf6f1e3 }, { h: 1.1, out: -.42, color: 0xd6cbae }, { h: 2.7, out: .2, color: 0xf3ecdb }, { h: .22, out: .5, color: 0x958c7a }, { h: 1.3, out: -.3, color: 0xdfd5bb }]);
/** 由 y0 起往上排層，直到 top：回傳每層 [底, 頂, 凸出, 色]。 */
export function strataBands(top, y0 = WHITE_CLIFFS.shoreY) {
  const out = []; let y = y0, i = 0;
  while (y < top - .05) { const b = STRATA[i++ % STRATA.length], y1 = Math.min(top, y + b.h); out.push([y, y1, b.out, b.color]); y = y1; }
  return out;
}

function sampleLine(step) {
  const L = WHITE_CLIFFS.line, out = [];
  for (let i = 1; i < L.length; i++) {
    const [ax, az, ah] = L[i - 1], [bx, bz, bh] = L[i], len = Math.hypot(bx - ax, bz - az), n = Math.max(2, Math.round(len / step));
    for (let j = i === 1 ? 0 : 1; j <= n; j++) { const u = j / n; out.push({ x: lerp(ax, bx, u), z: lerp(az, bz, u), top: lerp(ah, bh, u), nx: -(bz - az) / len, nz: (bx - ax) / len }); }
  }
  // 轉折處法線取前後平均：地層在轉角連續，不會疊出鋸齒
  return out.map((p, i) => { const a = out[Math.max(0, i - 1)], b = out[Math.min(out.length - 1, i + 1)], nx = a.nx + p.nx + b.nx, nz = a.nz + p.nz + b.nz, l = Math.hypot(nx, nz); return { ...p, nx: nx / l, nz: nz / l }; });
}
/** 崖面在某高程的水平位置（離崖緣往海幾公尺）：faceRun 剖面的反函數，地層貼著它凸凹。 */
function faceAt(y, top, foot) { let a = 0, b = WHITE_CLIFFS.faceRun; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (cliffProfile(m, top, { talus: foot }) > y) a = m; else b = m; } return (a + b) / 2; }

const FACE_OUT = 1.9; // 崖面貼在地形格網外側這麼多：格網斜切崖線時的鋸齒全部藏在岩層後面
const noise = (i, k) => Math.sin(i * 12.9898 + k * 78.233) * .5; // 確定性變化：只用在明度與落石，不抖頂點

export function buildWhiteCliffs(THREE, scene, { eco = false, cap = () => Infinity, heightAt = null } = {}) {
  const group = new THREE.Group(); group.name = 'white-cliffs'; scene.add(group);
  const pts = sampleLine(eco ? 9 : 5), pos = [], col = [], idx = [], c = new THREE.Color(), turf = new THREE.Color(0x8ba05e);
  const LEVELS = strataBands(Math.max(...WHITE_CLIFFS.line.map((p) => p[2]))); // 全崖共用同一組層面高程
  let run = 0, prev = null;
  pts.forEach((p, i) => {
    if (i) run += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z);
    const info = cliffInfo(p.x + p.nx * .5, p.z + p.nz * .5), fade = smoothstep(.02, .1, info.t) * smoothstep(.98, .9, info.t), foot = talusTop(info.run, p.top, p.x), top = p.top * fade;
    const open = fade > .35 && cap(p.x + p.nx * 2.5, p.z + p.nz * 2.5) > p.top * .8, bay = .42 * Math.sin(run * .085 + 1.3) + .2 * Math.sin(run * .21); // 沖溝切過處讓給地形；崖面平面只有長波起伏
    const col0 = [], put = (s, q, k) => { const o = pos.length / 3; pos.push(p.x + p.nx * s, q, p.z + p.nz * s); col.push(c.r * k, c.g * k, c.b * k); col0.push(o); };
    for (const [y0, y1, out, hex] of LEVELS) for (const y of [y0, y1]) { // 每層上下各一排頂點：層內直立、層間是水平簷
      // 出簷量沿崖線慢慢變（差異侵蝕），越往下崖面略外傾；岩腳不出簷，直接插進崩積裙
      const q = Math.min(y, top), wear = out * (.75 + .45 * Math.sin(run * .11 + y0 * 1.9)), clear = smoothstep(foot, foot + .7, q);
      const s = faceAt(q, top, foot) + .45 + (FACE_OUT - .45) * smoothstep(0, 3.5, top - q) + (wear * clear + bay) * smoothstep(0, 1.2, top - q + .35);
      c.setHex(hex); if (top - q < .5) c.lerp(turf, .75); // 崖頂緣掛草土
      put(s, q, .95 + .05 * Math.sin(run * .13 + y0 * 2.1) + .03 * noise(i, y0));
    }
    c.copy(turf); put(-1.4, top + .05, 1); // 崖頂收邊：草皮接回地形，崖面與地面之間不留縫
    if (prev && open && prev.open) for (let r = 1; r < col0.length; r++) idx.push(col0[r - 1], col0[r], prev.v[r - 1], col0[r], prev.v[r], prev.v[r - 1]);
    prev = { v: col0, open };
  });
  // 崩積裙上的落石：越靠坡腳越大（粗粒滾得遠），少數滾到海蝕平台。直接寫進崖面同一張網格，整座崖只有 1 draw
  const ball = new THREE.IcosahedronGeometry(1, 0).attributes.position, v = new THREE.Vector3(), d = new THREE.Object3D(), n = eco ? 30 : 64;
  for (let i = 0, g = 0; i < n; g++) {
    const p = pts[(g * 37 + 5) % pts.length], u = Math.abs(noise(g, 11)) * 2, info = cliffInfo(p.x, p.z), foot = talusTop(info.run, p.top, p.x), L = (foot - WHITE_CLIFFS.shoreY) / TALUS_TAN, s = 7.4 + (L + 3.5) * u, x = p.x + p.nx * s, z = p.z + p.nz * s;
    if (g < n * 12 && (info.t < .03 || info.t > .96 || cap(x, z) < p.top * .5)) continue;
    const k = .3 + 1.15 * u * Math.abs(noise(g, 13)) * 2, y = heightAt ? heightAt(x, z) : cliffProfile(s, p.top, { talus: foot });
    d.position.set(x, y + k * .18, z); d.rotation.set(noise(g, 17) * .6, noise(g, 19) * 6, noise(g, 23) * .6); d.scale.set(k * 1.2, k * .7, k); d.updateMatrix(); c.setHex([0xf1ecdc, 0xe2d9c2, 0xd2c7ab][g % 3]);
    for (let q = 0; q < ball.count; q++) { v.fromBufferAttribute(ball, q).applyMatrix4(d.matrix); idx.push(pos.length / 3); pos.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b); } i++;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  const cliff = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, flatShading: true, side: THREE.DoubleSide }));
  cliff.castShadow = cliff.receiveShadow = true; cliff.name = 'white-cliff-face'; group.add(cliff);
  return group;
}

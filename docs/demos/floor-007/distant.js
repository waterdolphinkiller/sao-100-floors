// 外圈遠景融合層：與現行第七層低模場景融合，地形高度與道路、河道、點位資料同源。
// 融合原則（見 sao-distant/report-v2-20261219.md）：
// 1. 色票只用現行場景色：白牆 0xf6f1e2／鈷藍 0x2456a6／石 0xd9d2bd／
//    植被 0x6f9a5e・0x4d8b57／陶土 0xb75d43，不引入新色相。
// 2. 霧：現行 Fog(150→420) 會把 r>300 全部吃掉（terrain 既有遠山環
//    r285–450 因此幾乎不可見）。本層 fog:false，改以材質色階手動霾化：
//    田野 22%→裙邊 24%→近山脊 16%→遠山脊 26%（山脊霾化下修保對比） 漸進，並由 applySkyTime 同步霧色，
//    黃金時刻/夜晚自動跟色，不另做一套色階。
// 3. 西北是實體地形（2027-01-02 擴圖）：山體、雪峰、林地都在主地形格網上，這裡不再用近山脊環、
//    擋土牆、田野色塊去假裝；只補兩樣：西北林帶（針葉、灌叢、坡腳崩石），與東南外緣的遠山脊剪影。
// 4. 林帶跟著高度與坡度長：混交 → 針葉 → 灌叢，陡坡、河面、道路、塔基與草甸線以上不種（nwPlantable）。
// eco：只建地面裙邊（少了它會露出霧色底盤），其餘不建；省電檔的西北樹木由 east-scenery.js 少量提供。
import { shoreDistance, riverInfo, eastRoadInfo, PLAIN } from './east-plain.js';
import { site, siteClear, inTreePalaceBand } from './map-sites.js';
import { RIDGES, inNorthwest, nwPlantable, TREE_PALACE_SITE, alpineTint, alpinePalette } from './relocation.js'; // 林帶依高度、坡度分布
import { nearestOn } from './river-branches.js';
import { MAIN_GRID } from './terrain-grid.js'; // 裙邊在主地形格網範圍內沉到下面
import { FIELD_SITES, inForkGlade } from './field-sites.js';
import { addGroundDetail } from './ground-detail.js';
import { groundTint } from './ground-tint.js';

const SPRING_A = Math.atan2(site('spring').z, site('spring').x) + Math.PI * 2; // 水口方位
const PLAIN_EDGE = 22; // 平原面片往內多少公尺後，裙邊完全讓位
export function buildDistant(THREE, scene, { eco = false, ridges = !eco, heightAt = () => -.55, surfaceAt = heightAt } = {}) {
  const group = new THREE.Group(); group.name = 'distant';
  const tiers = []; // { mat, haze } 供天空時間同步霾色
  const stats = { calls: 0, tris: 0 };
  if (new URLSearchParams(location.search).has('nodistant')) {
    return { group, stats, setHaze() {} };
  }
  scene.add(group);
  let seed = 20261219;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const M = (x, y, z, ry = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)),
    new THREE.Vector3(sx, sy, sz));
  // 合併幾何（頂點色）成單一 mesh；haze = 混霧色比例（材質色乘算近似）
  function merged(parts, haze) {
    const P = [], N = [], C = [], col = new THREE.Color();
    for (const [geo, hex, m] of parts) {
      const g = geo.index ? geo.toNonIndexed() : geo;
      g.applyMatrix4(m);
      const p = g.attributes.position, n = g.attributes.normal;
      const gc = hex === null ? g.attributes.color : null;
      if (!gc) col.set(hex);
      for (let i = 0; i < p.count; i++) {
        P.push(p.getX(i), p.getY(i), p.getZ(i));
        N.push(n.getX(i), n.getY(i), n.getZ(i));
        if (gc) C.push(gc.getX(i), gc.getY(i), gc.getZ(i));
        else C.push(col.r, col.g, col.b);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    const ground = haze === null; // 貼地色塊：和裙邊同一種材質與霧，不另外混霾色，邊緣才接得起來
    const mat = ground ? addGroundDetail(THREE, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .96 }))
      : new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1, fog: false });
    if (!ground) tiers.push({ mat, haze, attr: g.attributes.color, base: Float32Array.from(C) });
    const mesh = new THREE.Mesh(g, mat);
    mesh.castShadow = mesh.receiveShadow = false;
    group.add(mesh);
    stats.calls++; stats.tris += P.length / 9;
    return mesh;
  }
  /** 林帶用：一種形狀一個 InstancedMesh，走場景霧；items = [矩陣, 色]。 */
  const grove = (name, geo, items, vertexColors = false) => {
    if (!items.length) return;
    const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors, flatShading: true, roughness: .96 }), items.length), c = new THREE.Color();
    items.forEach(([m, hex], i) => { im.setMatrixAt(i, m); im.setColorAt(i, c.setHex(hex)); });
    im.castShadow = false; im.receiveShadow = true; im.name = name; group.add(im);
    stats.calls++; stats.tris += (geo.index ? geo.index.count : geo.attributes.position.count) / 3 * items.length;
  };

  // ---- 山脊實體環帶：連續脊線幾何取代單顆壓扁錐體 ----
  // 舊版 5 邊錐體逐顆隨機高度/旋轉疊放，天際線是斷開的平面三角片、
  // 錐體間露出背景。改為一條閉合環帶：內坡→脊線→外坡五排頂點，
  // 脊高以低頻正弦剖面連續變化，南向海灣以平滑係數漸降收尾（不硬切），
  // 頂點色由山腳植被色漸層到脊線石色。
  const smooth01 = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  function ridge({ rCrest, hBase, hAmp, seedPhase, footHex, crestHex, east = 0 }) {
    const SEG = 300, rows = [ // [半徑偏移, 高度比例, 色彩混合 0=山腳 1=脊線]
      [-58, -0.04, 0], [-44, 0.16, 0.12], [-29, 0.40, 0.34], [-14, 0.70, 0.66], [0, 1, 1], [36, 0.48, 0.45], [74, -0.04, 0.08]];
    const saw = (t) => 1 - Math.abs(2 * (t - Math.floor(t)) - 1); // 稜脊波：尖峰、V 形谷
    const P = [], C = [], idx = [];
    const foot = new THREE.Color(footHex), crest = new THREE.Color(crestHex), cc = new THREE.Color();
    for (let i = 0; i <= SEG; i++) {
      const a = (i / SEG) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      // 連續脊高剖面：三個低頻正弦疊加，相鄰段高度差有界
      // 山塊間距：只用 2–3 個低頻波，pow 拉寬鞍部低谷，
      // 山體大小錯落、峰與峰之間留天空，不排密齒。
      const massif = Math.min(1, Math.max(0, 0.5 + 0.34 * Math.sin(a * 2 + seedPhase)
        + 0.20 * Math.sin(a * 3 + seedPhase * 2.1) + 0.08 * Math.sin(a * 5 + seedPhase * 4.3)));
      let h = hBase + hAmp * Math.pow(massif, 1.7);
      let rc = rCrest + 26 * Math.sin(a * 2 + seedPhase) + 12 * Math.sin(a * 3 + seedPhase * 1.9);
      if (east) rc = Math.max(rc, (east + 74) * smooth01((ca - .3) / .35)); // 東面山牆退到平原之外
      if (east) { const da = Math.abs(((a - SPRING_A + Math.PI * 3) % (Math.PI * 2)) - Math.PI); rc = Math.max(rc, 540 * smooth01((.62 - da) / .22)); } // 水口岩壁前後讓開
      const rx = ca * rc, rz = sa * rc;
      h *= smooth01((shoreDistance(rx, rz) + 10) / 70); // 山只長在陸上，向海漸降
      h *= smooth01((nearestOn(RIDGES.main, rx, rz).d - 110) / 70); if (inNorthwest(rx, rz)) h *= smooth01((Math.hypot(rx, rz) - 470) / 40); // 西北由真實主稜當天際線，剪影環不穿過山體
      const peak = .70 + .34 * saw(a * 5.3 + seedPhase) * saw(a * 2.1 + seedPhase * .7) + .16 * saw(a * 13.7 + seedPhase * 3);
      for (const [dr, hf, mix] of rows) {
        const spur = saw(a * 17.3 + seedPhase * 2 + dr * .004), r = rc + dr * (.8 + .42 * spur); // 山腳支稜與溪谷交替
        P.push(ca * r, h < .6 ? -12 : Math.max(-4, h * hf * (hf > .05 && hf < .99 ? peak * (.78 + .4 * spur) : peak)), sa * r);
        cc.copy(foot).lerp(crest, mix).multiplyScalar(.88 + .2 * spur);
        C.push(cc.r, cc.g, cc.b);
      }
    }
    for (let i = 0; i < SEG; i++) for (let j = 0; j < rows.length - 1; j++) {
      const a0 = i * rows.length + j, b0 = a0 + rows.length;
      idx.push(a0, b0, a0 + 1, b0, b0 + 1, a0 + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  }
  // 地面裙邊：可走面片之外的遠方陸地與海床，高度讀 world-height 同一個函式；
  // 被主島、平原面片蓋住的範圍沉到下面，不再有第二個「大概在 -0.55」的地面。
  function groundSkirt() {
    const G = eco ? MAIN_GRID.eco : MAIN_GRID.full, U = G.unit * MAIN_GRID.BLOCK, MAIN = { x0: G.bx0 * U, x1: G.bx1 * U, z0: G.bz0 * U, z1: G.bz1 * U };
    const SEG = eco ? 120 : 220, radii = [];
    for (let r = 118; r < 400; r += eco ? 20 : 12) radii.push(r);
    radii.push(400, 430, 470, 520, 580);
    const cc = new THREE.Color(), far = new THREE.Color(0x93a894), tint = groundTint(THREE), ALP = alpinePalette(THREE);
    const P = [], C = [], idx = [];
    const groundY = (x, z) => {
      const main = Math.min(x - MAIN.x0, MAIN.x1 - x, z - MAIN.z0, MAIN.z1 - z), plain = Math.min(x - PLAIN.x0, PLAIN.x1 - x, z - PLAIN.z0, PLAIN.z1 - z);
      const h = heightAt(x, z); return h - .35 - (14 + Math.max(0, h - 20) * .8) * smooth01((Math.max(main, plain) - PLAIN_EDGE * (h > 30 ? 0 : 1)) / 20); // 山區網格粗：裙邊多沉一些，不從峰頂戳出
    };
    for (let i = 0; i <= SEG; i++) {
      const a = (i / SEG) * Math.PI * 2;
      for (const r of radii) {
        const x = Math.cos(a) * r, z = Math.sin(a) * r;
        const y = groundY(x, z); tint(cc, x, z, y).lerp(far, .55 * smooth01((r - 300) / 180)); // 近處與平原同色，遠處退成霾色
        if (inNorthwest(x, z) && y > 4) alpineTint(cc, ALP, x, z, y, .7, 99, 99); // 西北背坡接著同一套岩、雪分帶
        P.push(x, y, z); C.push(cc.r, cc.g, cc.b);
      }
    }
    const R = radii.length;
    for (let i = 0; i < SEG; i++) {
      for (let j = 0; j < R - 1; j++) {
        const p = i * R + j, q = p + R;
        idx.push(p, q, p + 1, q, q + 1, p + 1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  }
  {
    const skirt = new THREE.Mesh(groundSkirt(), addGroundDetail(THREE, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .96 })));
    skirt.receiveShadow = true; skirt.name = 'ground-skirt'; group.add(skirt); stats.calls++; stats.tris += skirt.geometry.index.count / 3;
  }
  if (eco && !ridges) return finish(); // eco 只留地面，不建遠山／田野／樹

  // 遠山脊 r≈405（剪影級）：東面退到平原之外當作本層外牆，向海漸降，不再切過平原與山城
  merged([[ridge({ rCrest: 408, hBase: 22, hAmp: 74, seedPhase: 1.7, east: 520,
    footHex: 0x7d9180, crestHex: 0xc9ccc4 }), null, M(0, 0, 0)]], 0.46);

  // ---- 西北林帶：抽樣全區，依高度決定長什麼；數量固定，不因擴圖增加 ----
  const conifers = [], scree = [], shrubs = [], ground = surfaceAt; // 落腳讀畫面那張網格，不是解析函式：格距放寬的地方樹也不會浮空
  const clear = (x, z, road, river) => eastRoadInfo(x, z).d > road && riverInfo(x, z).d > river && siteClear(x, z) && !inTreePalaceBand(x, z, 2)
    && !inForkGlade(x, z) && FIELD_SITES.every((s) => Math.hypot(x - s.x, z - s.z) > 11) && Math.hypot(x - TREE_PALACE_SITE.x, z - TREE_PALACE_SITE.z) > 26;
  for (let i = 0; i < 9000 && conifers.length < 620; i++) {
    const x = -345 + rnd() * 420, z = -335 + rnd() * 245, k = rnd(), s = .62 + rnd() * .75, ry = rnd() * 3, t = rnd();
    if (Math.hypot(x, z) < 128 || !inNorthwest(x, z)) continue;
    const y = ground(x, z), w = y < 7 ? 0 : y < 15 ? .3 * smooth01((y - 7) / 8) : y < 34 ? 1 : .35;
    const grove1 = .5 + .5 * Math.sin(x * .061 + Math.sin(z * .047) * 1.9) * Math.sin(z * .053 + 1.1); // 成林成隙，不均勻撒
    if (k > w * (.25 + grove1) || !clear(x, z, 4.6, 8) || !nwPlantable(x, z, ground, 3)) continue;
    conifers.push([M(x, y - .25, z, ry, s * (.85 + t * .3), s, s * (.85 + t * .3)), [0xffffff, 0xe9f2dc, 0xdfe9e4][(t * 3) | 0]]);
  }
  for (let i = 0; i < 5200 && shrubs.length < 190; i++) { // 灌叢帶：針葉林之上、草甸之下，也長在沖溝邊
    const x = -345 + rnd() * 400, z = -335 + rnd() * 240, s = .5 + rnd() * .7, ry = rnd() * 3, k = rnd(); if (Math.hypot(x, z) < 140 || !inNorthwest(x, z)) continue;
    const y = ground(x, z); if (y < 12 || y > 46 || k > (y > 26 ? 1 : .22) || !clear(x, z, 3.6, 6.5)) continue;
    shrubs.push([M(x, y + .2 * s, z, ry, s * 1.5, s, s * 1.3), [0x7d8a4c, 0x8c9455, 0x6f8147][i % 3]]);
  }
  for (let i = 0; i < 7000 && scree.length < 210; i++) { // 坡腳崩石：只在陡坡下緣（上坡 7m 內抬升明顯、腳下平緩）
    const x = -345 + rnd() * 420, z = -335 + rnd() * 240, u = rnd(), ry = rnd() * 6; if (Math.hypot(x, z) < 140 || !inNorthwest(x, z)) continue;
    const y = ground(x, z), gx = ground(x + 7, z) - ground(x - 7, z), gz = ground(x, z + 7) - ground(x, z - 7), up = ground(x + gx * .5, z + gz * .5) - y;
    if (y < 5 || y > 62 || Math.hypot(gx, gz) / 14 > .62 || up < 2.6 || !clear(x, z, 3.4, 5.6)) continue;
    const s = .35 + u * u * 1.5; scree.push([M(x, y + s * .12, z, ry, s * 1.25, s * .75, s), [0xa39b88, 0xb6ad98, 0x8f8776][i % 3]]);
  }
  { // 針葉樹：三層樹冠＋樹幹，一個形狀一次繪製；底色在頂點、株間差異在 instance 色
    const parts = [[new THREE.CylinderGeometry(.16, .3, 2.2, 5).translate(0, 1, 0), 0x6b5540], [new THREE.ConeGeometry(2.15, 4, 7).translate(0, 3.3, 0), 0x4b7049], [new THREE.ConeGeometry(1.65, 3.5, 7).translate(0, 5.3, 0), 0x547a4e], [new THREE.ConeGeometry(1.05, 3, 7).translate(0, 7.3, 0), 0x5f8655]];
    const P = [], N = [], C = [], col = new THREE.Color();
    for (const [g0, hex] of parts) { const g = g0.toNonIndexed(), p = g.attributes.position, n = g.attributes.normal; col.setHex(hex); for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(col.r, col.g, col.b); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    grove('nw-conifers', g, conifers, true);
  }
  const gentle = ([m]) => { const x = m.elements[12], z = m.elements[14]; return Math.hypot(ground(x + 1.5, z) - ground(x - 1.5, z), ground(x, z + 1.5) - ground(x, z - 1.5)) / 3 < .85; }; // 陡岩壁留裸岩，不長灌木
  grove('nw-shrubs', new THREE.IcosahedronGeometry(1, 1), shrubs.filter(gentle)); grove('nw-scree', new THREE.DodecahedronGeometry(1, 0), scree);

  return finish();

  function finish() {
  group.traverse((o) => { o.matrixAutoUpdate = false; o.updateMatrix(); });

  // 天空時間同步：霧色混入各層材質（乘算近似霾化，夜晚自動壓暗偏藍）
  const tmp = new THREE.Color();
  function setHaze(fogColor) {
    for (const t of tiers) {
      if (t.attr) { // 頂點色真混合向霧色（乘算只壓暗、色相不退）
        const a = t.attr.array, b = t.base;
        for (let i = 0; i < a.length; i += 3) {
          tmp.setRGB(b[i], b[i + 1], b[i + 2]).lerp(fogColor, t.haze);
          a[i] = tmp.r; a[i + 1] = tmp.g; a[i + 2] = tmp.b;
        }
        t.attr.needsUpdate = true;
      } else if (t.base) t.mat.color.copy(t.base).lerp(fogColor, t.haze);
    }
  }
  setHaze(scene.fog ? scene.fog.color : new THREE.Color(0xc4e2ea));
  return { group, stats, setHaze };
  }
}

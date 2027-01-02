// 手機幾何檔的戶外分區開關（floor-007）：遠區關小件、樹冠換低面數，投影只留主要量體。
// 只在 perfTier.geometry === 'lite' 啟用；?zones=0 單獨關閉、?geo=full 整組退回原本的幾何。
// 本檔只動顯示：不改高度、碰撞、座標與任何數值。距離門檻為 provisional，待實機校準。

/** 有邊界的城區：鏡頭離外緣超過 LOD.far 就切成遠景。roots 為 scene 頂層群組的 name。 */
export const OUTDOOR_ZONES = Object.freeze([
  { id: 'volupta', x: 0, z: 0, r: 95, roots: ['volupta-palazzi', 'volupta-piazza', 'volupta-leisure', 'volupta-coast', 'casino-dress'] },
  { id: 'lectio', x: 255, z: -150, r: 56, roots: ['lectio-city'] },
  { id: 'megastructure', x: 282, z: -44, r: 56, roots: ['lectio-megastructure'] },
  { id: 'hill-town', x: 300, z: 60, r: 95, roots: ['hill-town'] },
  { id: 'estates', x: 170, z: 32, r: 45, roots: ['estates'] },
  { id: 'tribula', x: -107, z: -98, r: 45, roots: ['tribula'] },
  { id: 'waystation', x: 128, z: -118, r: 40, roots: ['waystation'] },
].map(Object.freeze));
/** 撒滿全圖的植被與石塊：沒有單一中心，切格後每格自己判斷遠近。 */
export const SCATTER_ROOTS = Object.freeze(['east-land', 'map-landmarks', 'terrain-f007']);

export const LOD = Object.freeze({
  far: 70,        // 公尺，鏡頭到區塊外緣；第一級距離
  hysteresis: 12, // 回近景要再靠近這麼多，避免邊界閃爍
  levels: Object.freeze([[70, .75], [150, 1.6]].map(Object.freeze)), // [距離, 半徑]：更遠時，半徑低於此值的件不畫（約合畫面 9 像素以下）
  foliageFar: 40, foliageCell: 70, foliageSplit: 40, // 樹冠面數最集中：格子切小、較近就換低面數，站在城裡才壓得住
  shadowMin: .9,  // 投影清單：半徑低於此值不送進陰影圖（1024 圖涵蓋 160m，直徑 1.8m 約 11 格）
  cell: 100,      // 大範圍實例切格邊長
  splitRadius: 70, splitTris: 3000, // 散布半徑與面數都超過才切，免得 draw call 白漲
  wide: 60, wideBias: 1.35, repack: 5, // 散布半徑超過 wide 的批次逐件判距離（野外小件稀疏，較早收掉）；鏡頭每移動 repack 公尺重排一次
  cellTris: 900,  // 一格不到這個面數就併到最近的格：地圖往西北擴大後點位變疏，逐格各一次 draw call 不划算
});

/** 遠近判定（含遲滯）。d 為鏡頭到區塊外緣的距離，負值代表在區內。 */
export function isFar(d, wasFar, { far = LOD.far, hysteresis = LOD.hysteresis } = {}) {
  return wasFar ? d > far - hysteresis : d > far;
}
export const zoneDistance = (z, x, y, zz) => Math.hypot(x - z.x, y - (z.y ?? 0), zz - z.z) - z.r;
/** 目前該用第幾級距離（0＝近景全畫），含遲滯。 */
export function lodLevel(d, was, levels = LOD.levels) {
  let k = 0; levels.forEach(([far], i) => { if (isFar(d, was > i, { far })) k = i + 1; }); return k;
}
/** radii 由大到小；回傳半徑不低於 min 的件數。 */
export function countAtLeast(radii, min) { let n = 0; while (n < radii.length && radii[n] >= min) n++; return n; }
/** 西北郊野：點位疏、沒有城區擋視線，整片當一格；逐格切只會多出 draw call。 */
export const inWild = (x, z) => x < -112 || (z < -170 && x < 130);
/** 點位依 cell 分組，回傳 index 陣列的陣列；少於 min 件的格併到最近的格，wild 為真的點自成一格。 */
export function splitCells(points, cell = LOD.cell, min = 0, wild = null) {
  const m = new Map();
  points.forEach(([x, z], i) => { const k = wild?.(x, z) ? 'wild' : Math.floor(x / cell) + ',' + Math.floor(z / cell); (m.get(k) ?? m.set(k, []).get(k)).push(i); });
  const cells = [...m.values()], mid = (ids) => [0, 1].map((a) => ids.reduce((s, i) => s + points[i][a], 0) / ids.length);
  while (min && cells.length > 1) {
    cells.sort((p, q) => p.length - q.length); if (cells[0].length >= min) break;
    const ids = cells.shift(), [x, z] = mid(ids); let best = 0, near = Infinity;
    cells.forEach((c, i) => { const [cx, cz] = mid(c), d = Math.hypot(cx - x, cz - z); if (d < near) { near = d; best = i; } });
    cells[best].push(...ids);
  }
  return cells;
}

const triCount = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;

export function createOutdoorLod(THREE, scene) {
  const parts = [], seen = new WeakSet(), lowOf = new Map(), roots = new Map(), sizes = new WeakMap(), last = new THREE.Vector3(Infinity, 0, 0);
  for (const z of OUTDOOR_ZONES) for (const name of z.roots) roots.set(name, z);
  for (const name of SCATTER_ROOTS) roots.set(name, null);
  const m4 = new THREE.Matrix4(), v = new THREE.Vector3(), c = new THREE.Color();
  let frame = 0, farCount = 0, fresh = false; const packed = new THREE.Vector3(Infinity, 0, 0);

  /** 80 面樹冠 → 20 面，尺寸對齊原本的包圍盒；法線沿用球面，受光不變成碎面。 */
  function lowFoliage(g) {
    if (g.type !== 'IcosahedronGeometry' || g.parameters?.detail !== 1) return null;
    if (lowOf.has(g)) return lowOf.get(g);
    const low = new THREE.IcosahedronGeometry(1, 0), size = new THREE.Vector3(), mid = new THREE.Vector3(), lowSize = new THREE.Vector3();
    if (!g.boundingBox) g.computeBoundingBox();
    g.boundingBox.getSize(size); g.boundingBox.getCenter(mid);
    low.computeBoundingBox(); low.boundingBox.getSize(lowSize);
    const p = low.attributes.position, n = low.attributes.normal;
    for (let i = 0; i < p.count; i++) n.setXYZ(i, ...v.fromBufferAttribute(p, i).normalize().toArray());
    low.scale(size.x / lowSize.x * 1.04, size.y / lowSize.y * 1.04, size.z / lowSize.z * 1.04).translate(mid.x, mid.y, mid.z); // 面數少會縮水，略放大補回輪廓
    for (const name of Object.keys(g.attributes)) if (!low.attributes[name]) { lowOf.set(g, null); return null; } // 有自訂屬性就不換
    lowOf.set(g, low); return low;
  }
  const meshRadius = (o) => { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); return o.geometry.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis(); };
  /** 每件的半徑，已把 o 的實例改排成由大到小；遠景與投影只要取前 n 件，不必多一次 draw call。 */
  function sortedRadii(o) {
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    const base = o.geometry.boundingSphere.radius, items = [];
    for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); const it = { m: m4.clone(), r: m4.getMaxScaleOnAxis() * base }; if (o.instanceColor) { o.getColorAt(i, c); it.c = c.clone(); } items.push(it); }
    items.sort((p, q) => q.r - p.r);
    items.forEach((it, i) => { o.setMatrixAt(i, it.m); if (it.c) o.setColorAt(i, it.c); });
    o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true;
    return items.map((it) => it.r);
  }
  /** 散布很廣的批次：鏡頭永遠在包圍球裡，整批判距離等於全畫。改成逐件判，留下的依原順序（由大到小）排到前面，仍是一次 draw call。 */
  function wideItems(o, radii) {
    const base = o.geometry.boundingSphere.radius, thin = /^kit-(box|cyl)$/.test(o.name), s = new THREE.Vector3();
    return radii.map((full, i) => { const m = new THREE.Matrix4(), col = o.instanceColor ? new THREE.Color() : null; o.getMatrixAt(i, m); if (col) o.getColorAt(i, col);
      let r = full * (o.userData.lodScale ?? 1); if (thin) { const a = s.setFromMatrixScale(m).toArray().sort((p, q) => q - p); r = base * Math.sqrt(a[0] * a[1]); } // 欄杆、木樁又長又細，遠處看的是粗細不是長度
      v.setFromMatrixPosition(m).applyMatrix4(o.matrixWorld); return { m, col, r, x: v.x, y: v.y, z: v.z, k: 0, on: true }; });
  }
  function repack(q, p) {
    let changed = false, near = Infinity, n = 0, cast = 0; const o = q.mesh;
    for (const it of q.items) {
      const d = Math.hypot(it.x - p.x, it.y - p.y, it.z - p.z) - it.r; if (d < near) near = d;
      it.k = lodLevel(d * LOD.wideBias, it.k); const on = !it.k || it.r >= LOD.levels[it.k - 1][1]; if (on !== it.on) { it.on = on; changed = true; }
    }
    q.near2 = near; if (!changed) return;
    for (const it of q.items) { if (!it.on) continue; o.setMatrixAt(n, it.m); if (it.col) o.setColorAt(n, it.col); n++; if (it.r >= LOD.shadowMin) cast = n; }
    o.visible = n > 0; q.cast = cast; if (!n) return;
    o.count = n; o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; o.computeBoundingSphere();
  }
  const glows = (o) => [o.material].flat().some((m) => m.emissiveIntensity > 0 && m.emissive?.getHex());

  // 切格：西北郊野的樹與小件在手機檔不投影（遠、稀，影子省下來的 draw call 用在地標上）
  function split(o) {
    if (!o.boundingSphere) o.computeBoundingSphere();
    const leafy = !!lowFoliage(o.geometry);
    if (o.boundingSphere.radius < (leafy ? LOD.foliageSplit : LOD.splitRadius) || triCount(o.geometry) * o.count < LOD.splitTris) return [o];
    const pts = []; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); pts.push([m4.elements[12], m4.elements[14]]); }
    const cells = splitCells(pts, leafy ? LOD.foliageCell : LOD.cell, LOD.cellTris / triCount(o.geometry), inWild); if (cells.length < 2) return [o];
    const out = cells.map((ids) => {
      const m = new THREE.InstancedMesh(o.geometry, o.material, ids.length);
      ids.forEach((id, i) => { o.getMatrixAt(id, m4); m.setMatrixAt(i, m4); if (o.instanceColor) { o.getColorAt(id, c); m.setColorAt(i, c); } });
      m.castShadow = o.castShadow && !((o.parent?.name === 'east-land' || /^kit-/.test(o.name)) && inWild(...pts[ids[0]])); m.receiveShadow = o.receiveShadow; m.renderOrder = o.renderOrder; m.name = o.name; m.userData = { ...o.userData };
      m.position.copy(o.position); m.quaternion.copy(o.quaternion); m.scale.copy(o.scale); m.updateMatrix(); m.matrixAutoUpdate = false;
      m.computeBoundingSphere(); o.parent.add(m); m.updateMatrixWorld(true); return m;
    });
    o.parent.remove(o); o.dispose(); return out;
  }

  function register(root, zone) {
    const found = []; root.updateMatrixWorld(true);
    root.traverse((o) => {
      if (!o.isMesh || seen.has(o) || o.isSkinnedMesh || !o.frustumCulled || o.instanceMatrix?.usage === THREE.DynamicDrawUsage) return;
      for (let a = o; a && a !== root; a = a.parent) if (a.name === 'style-detail') { seen.add(o); return; } // 細雕件已有自己的距離開關
      found.push(o);
    });
    for (const o of found) {
      seen.add(o);
      if (o.name === 'boulder-caps') continue; // 會擺動的石帽由原模組逐幀寫矩陣，不切也不排序
      for (const m of o.isInstancedMesh ? split(o) : [o]) {
        seen.add(m);
        const inst = m.isInstancedMesh, radii = inst ? sortedRadii(m) : [meshRadius(m)], low = inst ? lowFoliage(m.geometry) : null;
        if (inst && !m.boundingSphere) m.computeBoundingSphere();
        if (inst && m.visible && m.boundingSphere.radius > LOD.wide && !glows(m)) {
          const q = { mesh: m, inst, wide: true, items: wideItems(m, radii), cast: countAtLeast(radii, LOD.shadowMin), near: m.geometry, low, leafFar: false, near2: 0 };
          if (!q.cast) m.castShadow = false;
          if (m.castShadow) { let shown = 0; m.onBeforeShadow = () => { shown = m.count; m.count = Math.min(shown, q.cast); }; m.onAfterShadow = () => { m.count = shown; }; }
          parts.push(q); fresh = true; continue;
        }
        if (m.castShadow) {
          const n = countAtLeast(radii, LOD.shadowMin);
          if (!n) m.castShadow = false;
          else if (n < radii.length) { let shown = 0; m.onBeforeShadow = () => { shown = m.count; m.count = Math.min(shown, n); }; m.onAfterShadow = () => { m.count = shown; }; }
        }
        const counts = [radii.length, ...LOD.levels.map(([, min]) => (glows(m) || !m.visible ? radii.length : countAtLeast(radii, min)))]; // 會發光的窗與燈一律保留，夜景不破
        if (!low && counts.every((n) => n === radii.length)) continue;
        let area = zone;
        if (m !== o || !zone) { const s = inst ? (m.boundingSphere ?? (m.computeBoundingSphere(), m.boundingSphere)) : m.geometry.boundingSphere; v.copy(s.center).applyMatrix4(m.matrixWorld); area = { x: v.x, y: v.y, z: v.z, r: s.radius }; }
        parts.push({ mesh: m, inst, area, counts, near: m.geometry, low, level: 0, leafFar: false });
      }
    }
  }

  return {
    get stats() { return { parts: parts.length, far: farCount }; },
    /** 城區分批建構，物件會晚到：群組的子物件數有變才重新登記，已登記的不重做。 */
    scan() {
      for (const o of scene.children) {
        if (!roots.has(o.name) || sizes.get(o) === o.children.length) continue;
        register(o, roots.get(o.name)); sizes.set(o, o.children.length);
      }
    },
    update(camera) {
      const p = camera.position, jumped = last.distanceToSquared(p) > 625; // 傳送或切視角立即重判
      if (frame++ % 10 && !jumped) return;
      this.scan();
      last.copy(p); farCount = 0;
      const moved = fresh || packed.distanceToSquared(p) > LOD.repack ** 2; if (moved) { packed.copy(p); fresh = false; }
      for (const q of parts) {
        if (q.wide) {
          if (moved) repack(q, p);
          if (q.low) { const f = isFar(q.near2, q.leafFar, { far: LOD.foliageFar }); if (f !== q.leafFar) { q.leafFar = f; q.mesh.geometry = f ? q.low : q.near; } }
          continue;
        }
        const d = zoneDistance(q.area, p.x, p.y, p.z), k = lodLevel(d, q.level);
        if (k) farCount++;
        if (q.low) { const f = isFar(d, q.leafFar, { far: LOD.foliageFar }); if (f !== q.leafFar) { q.leafFar = f; q.mesh.geometry = f ? q.low : q.near; } }
        if (k === q.level) continue;
        const n = q.counts[k]; q.level = k;
        if (q.counts[0] !== q.counts.at(-1)) q.mesh.visible = n > 0;
        if (q.inst && n) q.mesh.count = n;
      }
    },
  };
}

/** 高面數模型的替身影子：只寫進陰影圖、主畫面不留像素；人形影子在 1024 圖上約 11×3 格，用膠囊代替。 */
export function useShadowStandIn(THREE, model, height) {
  model.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  const s = new THREE.Mesh(new THREE.CapsuleGeometry(.22, Math.max(.1, height - .44), 2, 8), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  s.name = 'shadow-stand-in'; s.scale.setScalar(1 / (model.scale.x || 1)); s.position.y = height / 2 / (model.scale.y || 1); s.castShadow = true; model.add(s);
  return s;
}

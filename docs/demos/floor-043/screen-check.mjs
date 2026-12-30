// 無需 GPU。大牆擋視線的判斷：判定藏住的東西，從附近任何一處看過去都必須真的被牆擋住。
import assert from 'node:assert/strict';
import * as T from '../floor-041/three.module.min.js';
import { heap, hidden, shadowOf, sift } from './screen.js';

// 材質的貼圖在載入時就畫好。這裡不看圖，給一張什麼都不做的畫布。
const nothing = new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'data' ? new Uint8ClampedArray(4) : nothing), apply: () => nothing, set: () => true });
globalThis.document ??= { createElement: () => ({ width: 1, height: 1, style: {}, getContext: () => nothing }) };
const [{ instanceCulling, scenery }, { box }] = await Promise.all([import('./cull.js'), import('./kit.js')]);

let seed = 43;
const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const span = (a, b) => a + (b - a) * rand();
const { cos, sin, hypot, PI } = Math;
// 走路時重新清點的間隔，單位公尺。
const STEP = 2.5;

// 站在地面上的一面牆，可以轉任意角度。
const wall = () => {
  const [w, h, d, t, x, z] = [span(5, 24), span(4, 22), span(0.3, 9), span(0, 2 * PI), span(-30, 30), span(-30, 30)];
  return { w, h, d, t, x, z, y: h / 2, m: [cos(t) * w, 0, -sin(t) * w, 0, 0, h, 0, 0, sin(t) * d, 0, cos(t) * d, 0, x, h / 2, z, 1] };
};
// 視線有沒有穿過牆。換到牆自己的座標裡，逐軸夾出進出的位置。
const blocked = (o, a, b) => {
  const local = (p) => {
    const [x, y, z] = [p[0] - o.x, p[1] - o.y, p[2] - o.z];
    return [(cos(o.t) * x - sin(o.t) * z) / o.w, y / o.h, (sin(o.t) * x + cos(o.t) * z) / o.d];
  };
  const p = local(a),
    q = local(b);
  let near = 0,
    far = 1;
  for (let k = 0; k < 3; k++) {
    const v = q[k] - p[k];
    if (Math.abs(v) < 1e-9) {
      if (Math.abs(p[k]) > 0.5) return false;
      continue;
    }
    const [s, e] = [(-0.5 - p[k]) / v, (0.5 - p[k]) / v].sort((i, j) => i - j);
    near = Math.max(near, s);
    far = Math.min(far, e);
  }
  return near < far;
};
const onBall = (c, r) => {
  const [u, a] = [span(-1, 1), span(0, 2 * PI)],
    k = Math.sqrt(1 - u * u);
  return [c[0] + r * k * cos(a), c[1] + r * u, c[2] + r * k * sin(a)];
};

let covered = 0,
  tried = 0,
  behind = 0,
  boxes = 0;
for (let n = 0; n < 700; n++) {
  const o = wall(),
    eye = [span(-60, 60), span(1.2, 6), span(-60, 60)],
    planes = shadowOf(o.m, eye, STEP);
  if (!planes) continue;
  assert(planes.length % 5 === 0 && planes.every(Number.isFinite), '平面的格式');
  for (let i = 0; i < 40; i++) {
    const far = span(1, 5),
      r = span(0.05, 3),
      c = [eye[0] + (o.x - eye[0]) * far + span(-12, 12), r + span(0, 14), eye[2] + (o.z - eye[2]) * far + span(-12, 12)],
      off = hypot(c[0] - eye[0], c[1] - eye[1], c[2] - eye[2]),
      gone = hidden([planes], ...c, r, off);
    tried++;
    // 從原地看，中心被擋住的有多少確實省下來。
    if (blocked(o, eye, c)) behind++;
    if (!gone) continue;
    covered++;
    for (let k = 0; k < 12; k++) {
      const to = onBall(c, r),
        from = onBall(eye, STEP * rand());
      if (to[1] < 0 || from[1] < 0.3) continue;
      assert(blocked(o, from, to), `判定藏住卻看得到：${JSON.stringify({ o, from, to })}`);
    }
  }
  // 整堆的外框也守同一條規則，而且和逐件檢查不矛盾。
  const mid = [eye[0] + (o.x - eye[0]) * 2.4, 3, eye[2] + (o.z - eye[2]) * 2.4],
    half = [span(0.5, 4), 3, span(0.5, 4)],
    box = { min: { x: mid[0] - half[0], y: 0, z: mid[2] - half[2] }, max: { x: mid[0] + half[0], y: 6, z: mid[2] + half[2] } },
    some = [],
    all = sift([planes], box, eye, some);
  for (let k = 0; k < 30; k++) {
    const at = mid.map((v, j) => v + span(-1, 1) * half[j]);
    if (all) assert(blocked(o, onBall(eye, STEP * rand() * 0.99).map((v, j) => (j === 1 ? Math.max(0.3, v) : v)), at), '整堆藏住卻看得到');
    else if (!some.length) assert(!hidden([planes], ...at, 0, hypot(...at.map((v, j) => v - eye[j]))), '沒列入的牆不應擋得住其中的東西');
  }
  boxes += all;
}
assert(tried > 15000 && covered > behind * 0.35, `擋得住的太少：${covered}/${behind}/${tried}`);
assert(boxes > 40, `整堆藏住的太少：${boxes}`);
// 眼睛貼著牆或在牆裡時不猜。
{
  const o = wall();
  assert.equal(shadowOf(o.m, [o.x, o.y, o.z], STEP), null);
}

// 分堆：每件恰好出現一次，同一堆裡維持原來的先後，每堆不會又大又散。
for (const total of [0, 1, 40, 41, 3000]) {
  const s = Float32Array.from({ length: total * 4 }, (_, i) => (i % 4 === 3 ? 0.5 : span(-200, 200) * (i % 4 === 1 ? 0.05 : 1))),
    { order, cells } = heap(s);
  assert.deepEqual([...order].sort((a, b) => a - b), Array.from({ length: total }, (_, i) => i));
  let next = 0;
  for (const [from, to] of cells) {
    assert.equal(from, next);
    next = to;
    const part = [...order.subarray(from, to)];
    assert(part.every((v, i) => !i || v > part[i - 1]), '堆裡的先後');
    const wide = Math.max(...[0, 1, 2].map((k) => Math.max(...part.map((i) => s[i * 4 + k])) - Math.min(...part.map((i) => s[i * 4 + k]))));
    assert(part.length <= 40 || wide <= 9);
  }
  assert.equal(next, total);
}
// 全部擠在同一點也分得完。
assert.equal(heap(new Float32Array(400)).cells.length, 1);
// 換地方以後不能沿用上一處的牆。先站在大牆前，再到空地，畫的東西要和直接去空地一樣多。
{
  const build = () => {
      const scene = new T.Scene(),
        put = (list, size) => {
          const mesh = new T.InstancedMesh(box, new T.MeshStandardMaterial(), list.length);
          list.forEach((p, i) => mesh.setMatrixAt(i, new T.Matrix4().compose(new T.Vector3(...p), new T.Quaternion(), new T.Vector3(...size))));
          scene.add(mesh);
        };
      put([[0, 6, 0]], [30, 12, 2]);
      // 牆後一片、空地上一片，合成同一批，才會分成很多小堆。
      put(Array.from({ length: 1200 }, (_, i) => [(i % 30) - 15, 0.5, (i < 600 ? -8 : -308) - ((i % 600) / 30 | 0)]), [0.5, 1, 0.5]);
      scene.updateMatrixWorld(true);
      return instanceCulling(scene);
    },
    camera = new T.PerspectiveCamera(60, 16 / 9, 0.1, 900),
    look = (cull, x, y, z) => {
      camera.position.set(x, y, z);
      camera.lookAt(x, y - 0.4, z - 10);
      camera.updateMatrixWorld();
      // 牆在第一次清點時登記，第二次才用得上。
      for (let i = 0; i < 2; i++) {
        scenery.frame++;
        scenery.revision++;
        cull.update(camera, 720, null, false);
      }
      return [...cull.pools.values()].reduce((n, p) => n + p.mesh.count, 0);
    };
  const walked = build(),
    near = look(walked, 0, 2, 14),
    there = look(walked, 0, 2, -290);
  assert(near >= 1 && near < 500, `牆後的六百件應該省掉：${near}`);
  assert.equal(there, look(build(), 0, 2, -290));
  assert(there >= 500, `空地上的東西不見了：${there}`);
}
console.log(`screen-check：${covered} 件判定藏住，視線逐條核對無誤（實際在牆後 ${behind} 件）`);

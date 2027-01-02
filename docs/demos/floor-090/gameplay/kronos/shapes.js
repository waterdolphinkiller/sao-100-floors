// 攻擊形狀、站位判定與巨像的走位。全部是劍塚局部座標的平面幾何（x 向東、z 向南），不含任何狀態。

const EPS = 1e-9;
const RAD = Math.PI / 180;
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const facing = yaw => ({ fx: Math.sin(yaw), fz: Math.cos(yaw) });

/** 點是否在形狀內（含邊界；環的內緣不含，與同心圓不重複計算）。 */
export function pointInShape(p, s) {
  if (s.type === 'capsule') {
    const vx = s.x1 - s.x0, vz = s.z1 - s.z0, len2 = vx * vx + vz * vz;
    const k = len2 > 0 ? Math.min(1, Math.max(0, ((p.x - s.x0) * vx + (p.z - s.z0) * vz) / len2)) : 0;
    return Math.hypot(p.x - s.x0 - vx * k, p.z - s.z0 - vz * k) <= s.r + EPS;
  }
  const dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz);
  switch (s.type) {
    case 'circle': return d <= s.r + EPS;
    case 'ring': return d > s.r0 + EPS && d <= s.r1 + EPS;
    case 'sector': return d <= s.r + EPS && (d < EPS || Math.abs(Math.atan2(dx * s.fz - dz * s.fx, dx * s.fx + dz * s.fz)) <= s.deg / 2 * RAD + EPS);
    case 'rect': {
      const along = dx * s.fx + dz * s.fz, across = Math.abs(dx * s.fz - dz * s.fx);
      return along >= s.start - EPS && along <= s.start + s.length + EPS && across <= s.width / 2 + EPS;
    }
    default: throw new Error(`unknown shape ${s.type}`);
  }
}

/** 沿單位向量 (dx, dz) 走，最多 max 公尺，不走出半徑 R 的圓。 */
export function reachInDisc(x, z, dx, dz, max, R) {
  const b = x * dx + z * dz, c = x * x + z * z - R * R;
  return Math.min(max, Math.max(0, -b + Math.sqrt(Math.max(0, b * b - c))));
}

/** 把招式表的形狀放到巨像目前的位置與朝向上。 */
export function placeShape(shape, boss, move, C) {
  const { fx, fz } = facing(boss.yaw), { x, z } = boss;
  if (shape.type === 'capsule') {
    const d = reachInDisc(x, z, -fx, -fz, move.charge, C.ARENA_RADIUS_M);
    return { type: 'capsule', x0: x, z0: z, x1: x - fx * d, z1: z - fz * d, r: shape.r };
  }
  return shape.type === 'rect' || shape.type === 'sector' ? { ...shape, x, z, fx, fz } : { ...shape, x, z };
}

/** 背後的咬合點。 */
export function meshPoint(boss, C) {
  const { fx, fz } = facing(boss.yaw);
  return { x: boss.x - fx * C.MESH_BACK_OFFSET, z: boss.z - fz * C.MESH_BACK_OFFSET };
}
/** 插劍站位：離咬合點 INSERT_RANGE 內，而且在巨像背側。 */
export function canReachMesh(p, boss, C) {
  const { fx, fz } = facing(boss.yaw);
  return dist(p, meshPoint(boss, C)) <= C.INSERT_RANGE + EPS && (p.x - boss.x) * fx + (p.z - boss.z) * fz < 0;
}

/** 往 yaw 目標轉，最多 maxRad。差 180 度時固定往正向轉，結果才不會受浮點誤差左右。 */
export function turnToward(yaw, want, maxRad) {
  let d = (want - yaw) % (2 * Math.PI);
  if (d > Math.PI) d -= 2 * Math.PI; else if (d < -Math.PI) d += 2 * Math.PI;
  if (Math.abs(d) <= maxRad + 1e-12) return want;
  return yaw + (d < -Math.PI + 1e-6 ? 1 : Math.sign(d)) * maxRad;
}

/**
 * 追目標：直線走到離目標 KEEP_DISTANCE_M 處；目標在活動範圍外時走到範圍邊緣最近的一點。
 * 回傳停步點與在停步點面向目標的 yaw。停步點不隨行進改變，所以結果與每步 dt 無關。
 */
export function chasePlan(boss, target, C) {
  const r = Math.hypot(target.x, target.z), k = r > C.ARENA_RADIUS_M ? C.ARENA_RADIUS_M / r : 1;
  const goal = { x: target.x * k, z: target.z * k };
  const len = dist(boss, goal);
  let go = len;
  if (len > EPS) {
    // 直線上第一個離目標 KEEP_DISTANCE_M 的點；走不到就停在 goal
    const ux = (goal.x - boss.x) / len, uz = (goal.z - boss.z) / len;
    const ax = boss.x - target.x, az = boss.z - target.z;
    const b = ax * ux + az * uz, c = ax * ax + az * az - C.KEEP_DISTANCE_M ** 2, q = b * b - c;
    if (c <= 0) go = 0; else if (q >= 0 && -b - Math.sqrt(q) >= 0) go = Math.min(len, -b - Math.sqrt(q));
  }
  const stop = len > EPS && go > 1e-7 ? { x: boss.x + (goal.x - boss.x) * go / len, z: boss.z + (goal.z - boss.z) * go / len } : { x: boss.x, z: boss.z };
  return { stop, yaw: dist(stop, target) > 1e-6 ? Math.atan2(target.x - stop.x, target.z - stop.z) : boss.yaw };
}
/** 朝 stop 直線走最多 max 公尺。 */
export function walkToward(boss, stop, max) {
  const d = dist(boss, stop);
  if (d <= max) return { x: stop.x, z: stop.z };
  return { x: boss.x + (stop.x - boss.x) / d * max, z: boss.z + (stop.z - boss.z) / d * max };
}

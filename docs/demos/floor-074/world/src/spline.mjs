// Shared by the game (src/town-walk.mjs) and the generators (floors/floor-074/tools/world/lib.mjs), so that the game loads nothing from tools/.
// Catmull-Rom resample of an N-dimensional polyline.
export function spline(pts, step = 4) {
  const out = []; const n = pts.length, d = pts[0].length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n - 1, i + 2)];
    const k = Math.max(1, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let j = 0; j < k; j++) { const t = j / k, t2 = t * t, t3 = t2 * t, q = []; for (let c = 0; c < d; c++) q.push(.5 * ((2 * p1[c]) + (-p0[c] + p2[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3)); out.push(q); }
  }
  out.push([...pts[n - 1]]); return out;
}

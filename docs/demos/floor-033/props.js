// 第 33 層的造型零件：風蝕岩、台地、仙人掌、獸骨、馬車與沙堆。全部程序建模，回傳可合批的幾何。
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const TAU = Math.PI * 2, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** 平滑的三維起伏，給岩石位移用；不需要貼圖 */
export function lump(x, y, z, s = 0) { return Math.sin(x * 1.7 + s + Math.sin(z * 1.3 + s * 2) * 1.2) * .5 + Math.sin(y * 2.3 + x * 1.1 + s * 3) * .3 + Math.sin(z * 3.1 - y * 1.9 + s) * .25 + Math.sin(x * 5.3 + z * 4.1 + y * 3.7 + s) * .12; }
const smoothGeo = g => { g.deleteAttribute('uv'); g.deleteAttribute('normal'); const m = mergeVertices(g, 1e-3); m.computeVertexNormals(); m.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(m.attributes.position.count * 2), 2)); return m; };
const paint = (g, f) => { const p = g.attributes.position, c = new Float32Array(p.count * 3), v = V(), col = new THREE.Color(); for (let i = 0; i < p.count; i++) { f(col.set(0xffffff), v.fromBufferAttribute(p, i), i); col.toArray(c, i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };

/** 風蝕岩塊：半徑約 1，帶水平岩棚；ledge 越大層次越明顯 */
export function boulder(seed, detail = 6, ledge = .1) {
  const g = smoothGeo(new THREE.IcosahedronGeometry(1, detail)), p = g.attributes.position, v = V();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = lump(v.x * 1.4, v.y * 1.4, v.z * 1.4, seed), q = v.y * 5 + n * .7 + seed, st = q - Math.floor(q), k = 1 + n * .17 + ledge * (Math.min(1, st * 2.4) - .5) * (1 - Math.abs(v.y) * .7); p.setXYZ(i, v.x * k, v.y * (1 + n * .1), v.z * k); }
  g.computeVertexNormals(); return paint(g, (c, v) => c.setScalar(.82 + .22 * Math.max(-1, Math.min(1, v.y))));
}
/** 台地：崖壁直立帶溝槽，中段有岩棚，下方是崩落的碎石坡。r 為崖壁半徑，h 為高度 */
export function mesa(r, h, seed, A = 60, H = 22) {
  const g = new THREE.CylinderGeometry(1, 1, 1, A, H, true), p = g.attributes.position, top = new THREE.CircleGeometry(1, A), SK = [[0, 1.42], [.1, 1.27], [.24, 1.1], [.3, 1.04], [.34, 1], [.55, .98], [.57, .93], [.8, .91], [.83, .86], [1, .83]];
  const prof = t => { for (let i = 1; i < SK.length; i++) if (t <= SK[i][0]) { const [a, b] = SK[i - 1], [c, d] = SK[i]; return b + (d - b) * (t - a) / (c - a); } return .83; };
  const R = (a, t) => { const x = Math.cos(a), z = Math.sin(a), n = lump(x * 2.1, t * 1.3, z * 2.1, seed), flute = Math.abs(Math.sin(a * 11 + n * 2.4 + seed)) ** .6, wall = Math.min(1, Math.max(0, (t - .26) * 9)); return r * (prof(t) + n * .13 + (flute - .6) * .075 * wall + lump(x * 7, t * 9, z * 7, seed) * .022); };
  for (let i = 0; i < p.count; i++) { const t = p.getY(i) + .5, a = Math.atan2(p.getZ(i), p.getX(i)), q = R(a, t); p.setXYZ(i, Math.cos(a) * q, t * h * (1 + (t > .97 ? lump(Math.cos(a) * 3, 0, Math.sin(a) * 3, seed) * .05 : 0)), Math.sin(a) * q); }
  g.deleteAttribute('uv'); g.deleteAttribute('normal'); const m = mergeVertices(g, 1e-3); m.computeVertexNormals(); m.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(m.attributes.position.count * 2), 2));
  const tp = top.attributes.position; for (let i = 0; i < tp.count; i++) { const l = Math.hypot(tp.getX(i), tp.getY(i)), a = Math.atan2(tp.getY(i), tp.getX(i)), q = l > .01 ? R(a, 1) : 0; tp.setXYZ(i, Math.cos(a) * q, l > .01 ? h * (1 + lump(Math.cos(a) * 3, 0, Math.sin(a) * 3, seed) * .05) : h * 1.03, Math.sin(a) * q); } { const ix = top.index.array; for (let q = 0; q < ix.length; q += 3) [ix[q], ix[q + 1]] = [ix[q + 1], ix[q]]; } top.computeVertexNormals();
  const cA = new THREE.Color(0xd08a60), cB = new THREE.Color(0xe2a478), cC = new THREE.Color(0xf0c294), cS = new THREE.Color(0xe0ac7c), shade = (c, v) => { const t = v.y / h; c.copy(t < .28 ? cS : t < .56 ? cA : t < .81 ? cB : cC); if (t < .28) c.lerp(cA, Math.max(0, t * 2.6)); };
  return [paint(m, shade), paint(top, shade)].map(q => q.toNonIndexed());
}
/** 沿曲線掃出漸細的管；ribs > 0 時有直稜（仙人掌），end 為收尾圓度 */
export function sweep(pts, r, { ribs = 0, rad = 8, seg = 8, round = 0 } = {}) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => V(...p))), fr = curve.computeFrenetFrames(seg), pos = [], ix = [], col = [], uv = [], n = ribs ? ribs * 2 : rad, len = curve.getLength();
  for (let i = 0; i <= seg; i++) { const t = i / seg, c = curve.getPointAt(t); let R = typeof r === 'function' ? r(t) : r; if (round) { const e = Math.max(0, t - (1 - round)) / round; R *= Math.sqrt(Math.max(0, 1 - e * e)) || .01; }
    for (let k = 0; k <= n; k++) { const a = k / n * TAU, ridge = ribs ? (k % 2 ? .82 : 1.08) : 1, q = V().copy(c).addScaledVector(fr.normals[i], Math.cos(a) * R * ridge).addScaledVector(fr.binormals[i], Math.sin(a) * R * ridge); pos.push(q.x, q.y, q.z); const s = ribs ? (k % 2 ? .62 : 1.14) * (.8 + .3 * t) : 1; col.push(s, s, s * (ribs && !(k % 2) ? 1.06 : 1)); uv.push(ribs ? k / 2 : 0, ribs ? t * len : 0); } }
  for (let i = 0; i < seg; i++) for (let k = 0; k < n; k++) { const a = i * (n + 1) + k, b = a + n + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
  const N = g.attributes.normal; // 確認法線朝外；曲線方向不同時會反過來
  { const c = curve.getPointAt(.5), i = Math.floor(seg / 2) * (n + 1), d = V(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]).sub(c); if (d.dot(V().fromBufferAttribute(N, i)) < 0) { for (let q = 0; q < ix.length; q += 3) [ix[q], ix[q + 1]] = [ix[q + 1], ix[q]]; g.setIndex(ix); g.computeVertexNormals(); } } return g;
}
/** 巨柱仙人掌，高 1 個單位，依 seed 決定手臂 */
export function saguaro(seed) {
  const parts = [sweep([[0, -.05, 0], [.004 * seed, .5, 0], [0, 1, .01]], t => .062 + .018 * Math.sin(t * 2.6), { ribs: 11, seg: 9, round: .13 })], arm = (a, y, l, w) => { const c = Math.cos(a), s = Math.sin(a), o = .05, x = .2 * w; return sweep([[c * o, y, s * o], [c * x * .7, y - .005, s * x * .7], [c * x, y + .05, s * x], [c * x * 1.02, y + l, s * x * 1.02]], .046, { ribs: 8, seg: 8, round: .2 }); };
  if (seed % 4 !== 0) parts.push(arm(seed * 1.3, .42 + seed % 3 * .05, .32, 1)); if (seed % 3 !== 0) parts.push(arm(seed * 1.3 + 2.9, .55, .24, .9)); if (seed % 5 === 2) parts.push(arm(seed * 1.3 + 1.4, .36, .2, 1.05)); if (seed % 2) { const f = new THREE.IcosahedronGeometry(1, 0), n = f.attributes.position.count; f.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => [1.9, 1.7, 1.5][i % 3]), 3)); f.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); for (let i = 0; i < 4; i++) { const a = i * 1.7 + seed; parts.push(mergeVertices(f.clone().scale(.011, .014, .011).translate(Math.cos(a) * .035, .985 - (i % 2) * .012, Math.sin(a) * .035))); } } return mergeGeometries(parts);
}
/** 仙人掌果叢：扁平的掌節疊在一起 */
export function pricklyPear(seed) {
  const pad = (x, y, z, s, ry, rz) => { const g = new THREE.SphereGeometry(1, 10, 8).scale(.5 * s, .66 * s, .1 * s).translate(0, .6 * s, 0).rotateZ(rz).rotateY(ry).translate(x, y, z); return paint(g, (c, v, i) => c.setScalar(i % 3 ? .9 : 1.15)); }, out = [];
  for (let i = 0; i < 5; i++) { const a = i * 1.3 + seed, r = .22; out.push(pad(Math.cos(a) * r, 0, Math.sin(a) * r, .55, a, (i % 2 ? .35 : -.3))); out.push(pad(Math.cos(a) * r * 1.8, .5, Math.sin(a) * r * 1.8, .4, a + .8, (i % 2 ? .5 : -.45))); } return mergeGeometries(out);
}
/** 巨獸肋骨架與頭骨；+Z 為尾端 */
export function skeleton() {
  const out = [], bone = (pts, r, o = {}) => out.push(sweep(pts, r, { rad: 7, seg: 9, ...o }));
  for (let i = 0; i < 10; i++) { const z = i * 1.12, s = 1 - Math.abs(i - 3.4) * .085; for (const k of [-1, 1]) { if (i === 7 && k > 0) continue; const br = i === 2 && k < 0 ? .55 : 1, P = [[k * .15, 2.55 * s, z], [k * 1.2 * s, 2.95 * s, z + .15], [k * 2.25 * s, 1.9 * s, z + .35], [k * 2.2 * s, .5 * s, z + .5], [k * 1.55 * s, -.5, z + .6]].slice(0, br < 1 ? 3 : 5); bone(P, t => .15 * s * (1 - t * .55) * (1 + .25 * Math.exp(-t * 12))); }
    const y = 2.5 * s; out.push(paint(boulder(i, 2, 0).scale(.26, .24, .36).translate(0, y, z), c => c.set(0xffffff))); bone([[0, y, z], [0, y + .5 * s, z + .22], [0, y + .75 * s, z + .5]], t => .12 * (1 - t * .8), { rad: 6, seg: 4 }); for (const k of [-1, 1]) bone([[0, y, z], [k * .42, y + .06, z + .08]], t => .1 * (1 - t * .6), { rad: 5, seg: 2 }); }
  for (let i = 0; i < 9; i++) out.push(paint(boulder(i + 20, 1, 0).scale(.2 - i * .014, .18 - i * .012, .3).translate(Math.sin(i * .5) * .5, 1.6 - i * .2, 11 + i * .62), c => c.set(0xffffff)));
  // 頭骨：顱、吻、眼窩、下顎與牙
  const sk = new THREE.IcosahedronGeometry(1, 9); { const p = sk.attributes.position, v = V(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const f = Math.max(0, -v.z), w = 1 - f * .62 + .12 * Math.exp(-((v.z + .1) ** 2) * 9), eye = Math.exp(-((Math.abs(v.x) - .72) ** 2 + (v.y - .35) ** 2 + (v.z + .25) ** 2) * 11), nose = Math.exp(-((Math.abs(v.x) - .2) ** 2 + (v.y - .4) ** 2) * 40) * (v.z < -.7 ? 1 : 0); p.setXYZ(i, v.x * .95 * w * (1 - eye * .55), v.y * (v.y < 0 ? .42 : .74 - f * .34) * (1 - eye * .3 - nose * .4), v.z * (v.z < 0 ? 2.1 : .9) + nose * .25); } } out.push(paint(smoothGeo(sk), (c, v) => c.setScalar(Math.abs(v.x) < .75 && Math.abs(v.x) > .3 && v.y > .02 && v.y < .5 && v.z < -.1 && v.z > -.9 ? .5 : 1)).rotateX(.16).translate(0, .38, -1.9));
  for (const k of [-1, 1]) { bone([[k * .6, .8, -1.5], [k * 1.35, 1.25, -1.1], [k * 1.8, 1.9, -1.7]], t => .19 * (1 - t * .92)); for (let i = 0; i < 5; i++) bone([[k * (.5 - i * .07), .1, -2.3 - i * .32], [k * (.52 - i * .07), -.25, -2.35 - i * .32]], t => .06 * (1 - t * .85), { rad: 5, seg: 2 }); }
  return mergeGeometries(out.map(g => { for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(n)) g.deleteAttribute(n); return g.index ? g.toNonIndexed() : g; }));
}
/** 木輪：外圈、輪輻與輪轂，軸向為 X，半徑 1 */
export function wheel() {
  const p = [new THREE.TorusGeometry(.92, .07, 6, 26), new THREE.CylinderGeometry(.16, .16, .3, 10).rotateX(Math.PI / 2)]; for (let i = 0; i < 10; i++) p.push(new THREE.BoxGeometry(.06, .84, .07).translate(0, .46, 0).rotateZ(i / 10 * TAU)); return mergeGeometries(p.map(g => g.toNonIndexed())).rotateY(Math.PI / 2);
}
/** 貼地沙堆：靠著牆腳或柱腳，邊緣沒入地面 */
export function drift(x, z, rx, rz, h, yaw, height, tint) {
  const n = 12, g = new THREE.PlaneGeometry(2, 2, n, n).rotateX(-Math.PI / 2), p = g.attributes.position, c = Math.cos(yaw), s = Math.sin(yaw), col = new Float32Array(p.count * 3), k = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getZ(i), d = Math.min(1, Math.hypot(a, b)), f = (1 - d * d) ** 2 * (1 + .22 * Math.sin(a * 5 + b * 3 + x)), wx = x + (a * rx) * c + (b * rz) * s, wz = z - (a * rx) * s + (b * rz) * c; p.setXYZ(i, wx, height(wx, wz) + h * f - .05, wz); tint(k, wx, wz); k.toArray(col, i * 3); } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
/** 沉鐘的旋轉剖面，口徑約 1.2、高約 2 */
export const BELL = [[.0, 2.12], [.14, 2.1], [.4, 2.02], [.58, 1.84], [.66, 1.6], [.7, 1.25], [.72, 1.2], [.72, 1.12], [.74, 1.05], [.82, .62], [.86, .55], [.88, .48], [.98, .26], [1.12, .1], [1.2, .02], [1.18, -.02], [1.08, 0], [.9, .24], [.74, .6], [.62, 1.3], [.4, 1.8]].map(p => new THREE.Vector2(...p));

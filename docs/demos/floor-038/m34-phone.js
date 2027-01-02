// AI-assisted（Claude Code，claude-opus-5-6）· 第 38 層 M34 手機版的省記憶體與省面數：開關與共用工具。電腦一律不啟用，輸出與原本相同。human_reviewed: true
// 觸控裝置自動開（判斷同 m3.js）；網址 phone=0 關掉、phone=1 在電腦上試，方便前後對照。
export function phone34(q) { const v = q && q.get('phone'); if (v === '0' || v === '1') return v === '1'; return (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches) || (typeof navigator !== 'undefined' && /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)); }

export class Grow { // 會自己長大的定長型別陣列：建城時代替一般陣列的 push，暫存只佔原本的三分之一左右
  constructor(C, n = 1 << 16) { this.C = C; this.a = new C(n); this.length = 0; }
  push(...v) { const n = this.length + v.length; if (n > this.a.length) { const b = new this.C(Math.max(n, Math.ceil(this.a.length * 1.6))); b.set(this.a); this.a = b; } for (let i = 0; i < v.length; i++) this.a[this.length + i] = v[i]; return (this.length = n); }
  take() { const r = this.a.slice(0, this.length); this.a = null; return r; }
}
export const thin34 = (P, min = 0.2) => { const d = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2; return Math.min(d(P[0], P[1]), d(P[1], P[2])) < min * min; }; // 一個面是不是窄到手機上看不出來
// 位置改存 16 位元（整件等比例縮放，靠網格的位置與縮放還原，誤差約 4 公釐）、貼圖座標改存半精度
export function pack34(T, g, mesh, uv = 'uv') {
  const P = g.attributes.position, n = P.count, a = P.array, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const v = a[i * 3 + k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
  const S = Math.max(1e-3, ...hi.map((v, k) => v - lo[k])), Q = new Uint16Array(n * 4); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) Q[i * 4 + k] = Math.round(((a[i * 3 + k] - lo[k]) / S) * 65535);
  g.setAttribute('position', new T.BufferAttribute(Q, 4, true)); half34(T, g, uv); mesh.position.set(...lo); mesh.scale.setScalar(S); mesh.updateMatrix(); return { lo, S };
}
export function half34(T, g, k) { const u = g.attributes[k]; if (!u || u.array.constructor !== Float32Array) return; const H = new Uint16Array(u.array.length); for (let i = 0; i < H.length; i++) H[i] = T.DataUtils.toHalfFloat(u.array[i]); g.setAttribute(k, new T.Float16BufferAttribute(H, u.itemSize)); }
// 只留這組索引用到的頂點，回傳新的幾何
export function pick34(T, at, ix) {
  const nv = at.position.count, to = new Int32Array(nv).fill(-1), from = [], I = new Uint32Array(ix.length); for (let i = 0; i < ix.length; i++) { const v = ix[i]; if (to[v] < 0) { to[v] = from.length; from.push(v); } I[i] = to[v]; }
  const g = new T.BufferGeometry(); for (const k in at) { const z = at[k].itemSize, s = at[k].array, d = new s.constructor(from.length * z); for (let i = 0; i < from.length; i++) for (let q = 0; q < z; q++) d[i * z + q] = s[from[i] * z + q]; g.setAttribute(k, new T.BufferAttribute(d, z)); }
  g.setIndex(new T.BufferAttribute(I, 1)); return g;
}
// 已經分格（m25-cull 的 cells）的網格改短格式：格子中心跟著換到新的座標
export function slim34(T, e) { const { lo, S } = pack34(T, e.o.geometry, e.o); short34(T, e.o.geometry); for (const c of e.L) { c.c.x = (c.c.x - lo[0]) / S; c.c.y = (c.c.y - lo[1]) / S; c.c.z = (c.c.z - lo[2]) / S; } return e; }
// 法線改 8 位元、顏色改 8 位元（最大值超過 1 的改半精度）。顏色仍是三個分量，著色器不必重編
export function short34(T, g) {
  const N = g.attributes.normal, C = g.attributes.color; if (N && N.array.constructor === Float32Array && !N.isInterleavedBufferAttribute) { const n = N.count, q = new Int8Array(n * 4); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) q[i * 4 + k] = Math.round(127 * Math.max(-1, Math.min(1, N.array[i * 3 + k]))); g.setAttribute('normal', new T.BufferAttribute(q, 4, true)); }
  if (C && C.itemSize === 3 && C.array.constructor === Float32Array && !C.isInterleavedBufferAttribute) { let m = 0; const a = C.array, n = C.count; for (let i = 0; i < a.length; i++) if (a[i] > m) m = a[i]; const half = m > 1.004, q = half ? new Uint16Array(n * 4) : new Uint8Array(n * 4); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) q[i * 4 + k] = half ? T.DataUtils.toHalfFloat(a[i * 3 + k]) : Math.round(255 * Math.max(0, a[i * 3 + k])); const B = new T.InterleavedBuffer(q, 4); if (half) B.isFloat16BufferAttribute = true; g.setAttribute('color', new T.InterleavedBufferAttribute(B, 3, 0, !half)); }
}
// 全部模組定案後做一次：還是 32 位元浮點的頂點資料改短格式，上傳後把主記憶體那份放掉。
// 大於 48 KB 的靜態資料才動；會變動的（Dynamic）、逐實例的不碰。放掉後不能再讀頂點，也不能從遺失的繪圖環境復原——原本遺失時就是請使用者重新載入。
export async function settle34(T, api) {
  const F = Float32Array, KB = 48 * 1024, to = new Map(), gs = new Set(), info = { geos: 0, before: 0, after: 0 }, stat = (a) => a && !a.isInterleavedBufferAttribute && !a.isInstancedBufferAttribute && a.usage === T.StaticDrawUsage;
  api.scene.traverse((o) => { if (o.geometry && o.name !== 'm8-near-terrain') gs.add(o.geometry); }); // 近景地表邊走邊重建，要留著
  const conv = (k, a) => { const z = a.itemSize, n = a.count, s = a.array; if (s.constructor !== F || a.isFloat16BufferAttribute || k === 'position' || z < 2) return a;
    if (k === 'normal') { const g = { attributes: { normal: a }, setAttribute(_, b) { this.r = b; } }; short34(T, g); return g.r || a; }
    let lo = 0, hi = 0; for (let i = 0; i < s.length; i++) { if (s[i] < lo) lo = s[i]; if (s[i] > hi) hi = s[i]; } if (Math.max(hi, -lo) > 16) return a; // 數字太大時半精度會差到看得出來，照舊
    const u8 = lo >= 0 && hi <= 1.004 && /^(color|aC)$/.test(k), w = z === 3 ? 4 : z, q = u8 ? new Uint8Array(n * 4) : new Uint16Array(n * w); if (u8 && z < 3) return a; for (let i = 0; i < n; i++) for (let c = 0; c < z; c++) q[i * (u8 ? 4 : w) + c] = u8 ? Math.round(255 * s[i * z + c]) : T.DataUtils.toHalfFloat(s[i * z + c]);
    if (z !== 3) return u8 ? new T.BufferAttribute(q, 4, true) : new T.Float16BufferAttribute(q, z); const B = new T.InterleavedBuffer(q, 4); if (!u8) B.isFloat16BufferAttribute = true; return new T.InterleavedBufferAttribute(B, 3, 0, u8); };
  const ground = api.terrain && api.terrain.mesh && api.terrain.mesh.geometry.attributes.color; // 遠景地表的顏色執行中會換（m17-art 的河岸底色），不動
  const drop = (a) => { if (a === ground) return; const b = a.isInterleavedBufferAttribute ? a.data : a; if (b.array.byteLength < KB) return; b.onUpload(function () { this.array = new this.array.constructor(0); }); };
  let i = 0; for (const g of gs) { const L = Object.entries(g.attributes), big = L.some(([, a]) => stat(a) && a.array.byteLength >= KB); if (!big) continue; if (!g.boundingSphere && L.some(([k]) => k === 'position')) g.computeBoundingSphere(); g.dispose(); info.geos++;
    for (const [k, a] of L) { if (a === ground) continue; if (a.isInterleavedBufferAttribute) { if (a.data.usage === T.StaticDrawUsage && !a.data.isInstancedInterleavedBuffer) drop(a); continue; } if (!stat(a)) continue; let b = to.get(a); if (!b) { b = conv(k, a); to.set(a, b); to.set(b, b); info.before += a.array.byteLength; info.after += (b.data || b).array.byteLength; drop(b); } if (b !== a) g.setAttribute(k, b); }
    if (stat(g.index)) { const a = g.index; let b = to.get(a); if (!b) { b = a.array.constructor === Uint32Array && g.attributes.position.count < 65536 && a.array.every((v) => v < 65536) ? new T.BufferAttribute(Uint16Array.from(a.array), 1) : a; to.set(a, b); to.set(b, b); info.before += a.array.byteLength; info.after += b.array.byteLength; drop(b); } if (b !== a) g.setIndex(b); }
    if (++i % 8 === 0) await new Promise((r) => setTimeout(r, 0)); }
  if (!(api.query && api.query.has('qa'))) for (const b of [...(api.m24 ? Object.values(api.m24.geo.buckets) : []), ...(api.m22 ? [...Object.values(api.m22.G.mats), api.m22.G.far] : [])]) b.p = b.n = b.c = b.uv = b.w = null; // 量體的原始陣列已經進了網格，只有驗證頁還會讀
  info.before = Math.round(info.before / 1e6); info.after = Math.round(info.after / 1e6); return (window.__m34 = { ...window.__m34, state: 'ok', ...info });
}
// ---- 貼圖。手機上一律：圖檔縮成 512、同一張圖共用一份、算出來的貼圖上傳後放掉主記憶體那份
let on34 = false; const files = new Map(), TEX = 512;
export function tex34(T, q) { // 在載入任何美術之前呼叫一次；電腦直接返回
  if (on34 || !phone34(q)) return; on34 = true; const old = T.TextureLoader.prototype.load;
  const small = (url) => { if (!files.has(url)) { const p = new Promise((ok, no) => { const im = new Image(); im.onload = () => { try { const k = Math.min(1, TEX / Math.max(im.width, im.height)), cv = document.createElement('canvas'); cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k); const c = cv.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(im, 0, 0, cv.width, cv.height); ok(new (T.TextureSource || T.Source)(cv)); } catch (e) { no(e); } }; im.onerror = no; im.src = url; }); p.catch(() => files.delete(url)); files.set(url, p); } return files.get(url); }; // 失敗不記，呼叫端可以再試
  T.TextureLoader.prototype.load = function (url, ok, prog, no) { if (!/\.webp(\?|$)/.test(url)) return old.call(this, url, ok, prog, no); const t = new T.Texture(); small(url).then((s) => { t.source = s; t.needsUpdate = true; if (ok) ok(t); }).catch((e) => { if (no) no(e); else console.error(e); }); return t; };
}
export function free34(t) { if (on34) t.onUpdate = () => { t.onUpdate = null; t.image.data = null; }; return t; }
export function half34px(px, w, h) { const W = w >> 1, H = h >> 1, o = new Uint8Array(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let c = 0; c < 4; c++) { const a = (y * 2 * w + x * 2) * 4 + c; o[(y * W + x) * 4 + c] = (px[a] + px[a + 4] + px[a + w * 4] + px[a + w * 4 + 4] + 2) >> 2; } return o; }
export const isPhone34 = () => on34;
export function wait34(p, ms, say) { const t = setInterval(say, ms), end = () => clearInterval(t); p.then(end, end); return p; } // 只提示、不設期限；真的失敗照樣往外丟

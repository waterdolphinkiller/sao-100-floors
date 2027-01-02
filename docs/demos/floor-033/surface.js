// 表面材質：四層混合的地表、可拼接建材（剝漆牆、棧板、木瓦、石牆…）、三向投影的岩石、看得進室內的窗。
// 數值一律走 uniform，同一段程式只編譯一次；都建在 MeshStandardMaterial 上，保留 three.js 的光影、環境光與霧。
import * as THREE from 'three';

const loader = new THREE.TextureLoader(), had = new Map(); let aniso = 4;
/** 斜看地面時的取樣次數：精細 8、均衡 4、流暢 1 */
export function setAniso(n) { aniso = n; for (const t of had.values()) if (t.anisotropy !== n) { t.anisotropy = n; if (t.image) t.needsUpdate = true; } }
export function tex(n, srgb) { if (had.has(n)) return had.get(n); const t = loader.load(new URL(`./assets/${n}.webp`, import.meta.url).href); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; had.set(n, t); return t; }
export const noise = () => tex('marks'); // G 色版為可拼接雜訊
const U = v => ({ value: v }), WP = 'varying vec3 vWq, vWn;';
const world = q => { q.vertexShader = q.vertexShader.replace('#include <common>', `#include <common>\n${WP}`).replace('#include <begin_vertex>', `#include <begin_vertex>
  #ifdef USE_BATCHING
    vWq = (modelMatrix * batchingMatrix * vec4(transformed, 1.)).xyz; vWn = mat3(modelMatrix) * mat3(batchingMatrix) * objectNormal;
  #else
    vWq = (modelMatrix * vec4(transformed, 1.)).xyz; vWn = mat3(modelMatrix) * objectNormal;
  #endif`); };
const make = (key, opts, uniforms, patch) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, ...opts }); m.onBeforeCompile = q => { Object.assign(q.uniforms, uniforms); world(q); patch(q); }; m.customProgramCacheKey = () => key; m.userData.u = uniforms; return m; };

/** 地表：沙、夯土、礫石、石板四層。權重由頂點帶入（uv.x 夯土、uv.y 石板、1−alpha 礫石），再依各層高度咬合，邊界不會是一條直線。
 *  同一層用兩種比例與 37 度轉角交錯取樣，遠看不出重複。ruts 為車轍中心線 */
export function groundMaterial(layers = ['sand', 'dirt', 'gravel', 'flag'], scale = [2.6, 3.2, 2.2, 3.6]) {
  const u = { uNz: U(noise()), uS: U(new THREE.Vector4(...scale.map(s => 1 / s))) }; layers.forEach((n, i) => { u['tD' + i] = U(tex(n, true)); u['tN' + i] = U(tex(n + '-n')); });
  return make('ground4', { roughness: .96 }, u, q => {
    q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vMix;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMix = uv;').replace('#include <uv_pars_vertex>', '#include <uv_pars_vertex>');
    q.fragmentShader = q.fragmentShader.replace('#include <common>', `#include <common>
      ${WP} varying vec2 vMix; uniform sampler2D uNz, ${layers.map((_, i) => `tD${i}, tN${i}`).join(', ')}; uniform vec4 uS; vec2 gN; float gCav, gFar;
      const mat2 R37 = mat2(.7986, -.6018, .6018, .7986);
      // 兩種比例的取樣只在交界處同時讀，其餘每層只讀一組；遠處連法線也省下
      void layer(sampler2D d, sampler2D n, vec2 a, vec2 ax, vec2 ay, float big, float lod, out vec3 c, out vec3 k) {
        float m = smoothstep(.44, .56, big); c = vec3(0.); k = vec3(0.); vec3 q = vec3(.5, .5, .55);
        if (m < 1.) { c = textureGrad(d, a, ax, ay).rgb * (1. - m); if (lod < 90.) q = textureGrad(n, a, ax, ay).xyz; k = vec3(q.xy * 2. - 1., q.z) * (1. - m); }
        if (m > 0.) { vec2 b = R37 * a * .53 + .37, bx = R37 * ax * .53, by = R37 * ay * .53; q = vec3(.5, .5, .55); c += textureGrad(d, b, bx, by).rgb * m; if (lod < 90.) q = textureGrad(n, b, bx, by).xyz; k += vec3((q.xy * 2. - 1.) * R37, q.z) * m; } }`)
      .replace('#include <color_fragment>', `
      { vec2 w = vWq.xz; float big = texture2D(uNz, w * .013).g, mid = texture2D(uNz, w * .071).g; gFar = length(vWq - cameraPosition); vec4 W = vec4(0., vMix.x, 1. - vColor.a, vMix.y) ; W.yzw = clamp(W.yzw + (mid - .5) * .55 * smoothstep(0., .25, W.yzw) * smoothstep(1., .75, W.yzw), 0., 1.); W.x = max(0., 1. - W.y - W.z - W.w);
        vec3 c[4], k[4]; for (int i = 0; i < 4; i++) { c[i] = vec3(0.); k[i] = vec3(0., 0., 0.); }
        vec2 wx = dFdx(w), wy = dFdy(w); layer(tD0, tN0, w.yx * uS.x, wx.yx * uS.x, wy.yx * uS.x, big, gFar, c[0], k[0]); k[0].xy = k[0].yx; // 導數先在分支外算好
        if (W.y > .004) layer(tD1, tN1, w * uS.y, wx * uS.y, wy * uS.y, mid, gFar, c[1], k[1]); if (W.z > .004) layer(tD2, tN2, w * uS.z, wx * uS.z, wy * uS.z, mid, gFar, c[2], k[2]); if (W.w > .004) layer(tD3, tN3, w * uS.w, wx * uS.w, wy * uS.w, .2, gFar, c[3], k[3]);
        vec4 H = vec4(k[0].z * .5, k[1].z, k[2].z * 1.2, k[3].z) * .55 + W * 1.4; H *= step(.004, W); float top = max(max(H.x, H.y), max(H.z, H.w)) - .24; vec4 b = max(H - top, 0.); b /= b.x + b.y + b.z + b.w;
        vec3 dd = c[0] * b.x + c[1] * b.y + c[2] * b.z + c[3] * b.w; gN = k[0].xy * b.x + k[1].xy * b.y + k[2].xy * b.z + k[3].xy * b.w; gCav = dot(vec4(k[0].z, k[1].z, k[2].z, k[3].z), b);
        // 車轍：兩組輪跡，只出現在夯土上
        { float path = sin(w.y * .061) * 1.1 + sin(w.y * .023 + 2.) * .7, wob = (texture2D(uNz, w * vec2(.2, .05)).g - .5) * .5; for (int i = 0; i < 4; i++) { float x = w.x - path * (i < 2 ? 1. : -.7) - (i < 2 ? -1.6 : 1.9) + (i % 2 == 0 ? -.72 : .72) + wob, r = exp(-x * x * 90.), s = exp(-x * x * 22.); float on = b.y * smoothstep(.36, .6, texture2D(uNz, vec2(w.x * .03 + float(i) * .3, w.y * .013)).g); dd *= 1. - (r * .34 - (s - r) * .1) * on; gN.x += x * 9. * s * on * .5; } }
        float slope = 1. - normalize(vWn).y; dd *= vColor.rgb * (.86 + .3 * big) * (.9 + .2 * mid); dd = mix(dd, dd * vec3(1.06, .95, .84), smoothstep(.02, .16, slope)); // 迎風面顏色較深
        dd *= mix(1., .82 + .36 * gCav, .55 * smoothstep(40., 8., gFar)); diffuseColor.rgb = dd; }`)
      .replace('#include <normal_fragment_maps>', 'gN *= 1.15 * (1. - .82 * smoothstep(18., 85., gFar)); normal = normalize(normal + (viewMatrix * vec4(gN.x, 0., gN.y, 0.)).xyz);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness - .1 * smoothstep(.7, 1., gCav);');
  });
}

/** 可拼接建材。uv 由合批器給；paint 為 1 時，法線貼圖 B 色版是漆面遮罩：漆的部分吃頂點色，剝落處露出原木。
 *  dust 朝上積沙、foot 牆腳沾土高度、grime 大面積斑駁、run 雨痕與鏽水 */
export function tiled(name, { paint = 0, gain = 1, dust = .6, foot = .9, grime = .3, run = .25, bump = 1, rough = .9, tone = 0xc99a62, ...o } = {}) {
  const u = { tD: U(tex(name, true)), tN: U(tex(name + '-n')), uNz: U(noise()), uA: U(new THREE.Vector4(dust, foot, grime, run)), uB: U(new THREE.Vector4(paint, gain, bump, rough)), uDust: U(new THREE.Color(tone)) };
  return make('tiled', { defines: { USE_UV: '' }, ...o }, u, q => {
    q.fragmentShader = q.fragmentShader.replace('#include <common>', `#include <common>\n${WP} uniform sampler2D tD, tN, uNz; uniform vec4 uA, uB; uniform vec3 uDust; vec3 tNr; float tDust;`)
      .replace('#include <color_fragment>', `
      { vec4 a = texture2D(tD, vUv); tNr = texture2D(tN, vUv).xyz; vec3 wn = normalize(vWn); vec2 q2 = vec2(vWq.x + vWq.z * .73, vWq.y); float n1 = texture2D(uNz, q2 * .045).g, n2 = texture2D(uNz, q2 * vec2(.31, .12)).g, n3 = texture2D(uNz, q2 * vec2(.9, .035)).g;
        vec3 c = mix(a.rgb * vColor.rgb * uB.y, mix(a.rgb * vec3(1., .86, .72), a.rgb * vColor.rgb * 1.22, tNr.z), uB.x); c *= 1. + (n1 - .5) * uA.z * 1.7 + (n2 - .5) * uA.z; c *= 1. - uA.w * smoothstep(.52, .8, n3) * (1. - abs(wn.y)) * vec3(.55, .75, .9);
        tDust = clamp(smoothstep(.5, .95, wn.y + (n2 - .5) * .6) + smoothstep(uA.y + .001, 0., vWq.y - .1 + (n1 - .5) * 1.6) * .6 * step(.01, uA.y), 0., 1.) * uA.x * (.65 + .35 * tNr.z); diffuseColor.rgb = mix(c, uDust * (.7 + n2 * .6), tDust); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(uB.w - .12 * uB.x * tNr.z + tDust * .1, .2, 1.);')
      .replace('#include <normal_fragment_maps>', `{ vec3 tn = vec3((tNr.xy * 2. - 1.) * uB.z * (1. - tDust * .5), 1.); vec3 p0 = dFdx(-vViewPosition), p1 = dFdy(-vViewPosition); vec2 t0 = dFdx(vUv), t1 = dFdy(vUv); vec3 c1 = cross(p1, normal), c0 = cross(normal, p0), T = c1 * t0.x + c0 * t1.x, B = c1 * t0.y + c0 * t1.y; float d = max(dot(T, T), dot(B, B)); if (d > 1e-20) { float s = inversesqrt(d); normal = normalize(T * s * tn.x + B * s * tn.y + normal * tn.z); } }`);
  });
}

/** 岩石：側面用崖面層理，朝上處換成礫石與積沙；三向投影，不需要展 UV */
export function rockMaterial({ scale = 9, dust = .8, side = 'cliff', top = 'gravel', bump = 1, tone = 0xc99a62 } = {}) {
  const u = { tD: U(tex(side, true)), tN: U(tex(side + '-n')), tD2: U(tex(top, true)), tN2: U(tex(top + '-n')), uNz: U(noise()), uA: U(new THREE.Vector4(1 / scale, dust, bump, 0)), uDust: U(new THREE.Color(tone)) };
  return make('rock3', { roughness: .95 }, u, q => {
    q.fragmentShader = q.fragmentShader.replace('#include <common>', `#include <common>\n${WP} uniform sampler2D tD, tN, tD2, tN2, uNz; uniform vec4 uA; uniform vec3 uDust; vec3 rN;`)
      .replace('#include <color_fragment>', `
      { vec3 wn = normalize(vWn), w = pow(abs(wn), vec3(5.)); w /= w.x + w.y + w.z; float n1 = texture2D(uNz, vWq.xz * .021 + vWq.y * .013).g, n2 = texture2D(uNz, vWq.xz * .19 + vWq.y * .11).g; vec3 p = vWq * uA.x; p.y += (n1 - .5) * .1;
        vec3 cx = texture2D(tD, p.zy).rgb, cz = texture2D(tD, p.xy + vec2(.37, 0.)).rgb, nx = texture2D(tN, p.zy).xyz, nz = texture2D(tN, p.xy + vec2(.37, 0.)).xyz, cy = texture2D(tD2, vWq.xz * .42).rgb, ny = texture2D(tN2, vWq.xz * .42).xyz; vec3 c = cx * w.x + cz * w.z + mix(cy, (cx + cz) * .5, .45) * w.y;
        nx.xy = (nx.xy * 2. - 1.) * uA.z; nz.xy = (nz.xy * 2. - 1.) * uA.z; ny.xy = ny.xy * 2. - 1.; float up = smoothstep(.5, .93, wn.y + (n2 - .5) * .7) * uA.y; float far = length(vWq - cameraPosition);
        rN = normalize(vec3(0., nx.y, nx.x) * w.x + vec3(nz.x, nz.y, 0.) * w.z + vec3(ny.x, 0., ny.y) * w.y * .6 * (1. - up) + wn * 1.0001); c = mix(vec3(dot(c, vec3(.4, .4, .2))) * vec3(1.32, .92, .66), c, .72); c = c * .82 + .06; c *= vColor.rgb * (.92 + .42 * n1) * (.94 + .2 * n2); diffuseColor.rgb = mix(c, uDust * (.72 + n2 * .5), up); }`)
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(rN, 0.)).xyz);');
  });
}

/** 天然材質（骨、仙人掌、雕石、乾草）：用雜訊做出斑紋與凹凸；band 為水平層理強度 */
export function strata({ band = 1, bump = 1, rough = .95, freq = 1, tone = 1, dust = band ? .75 : .25, color = 0xffffff } = {}) {
  const u = { uNz: U(noise()), uA: U(new THREE.Vector4(band, bump, freq, tone)), uK: U(dust) };
  return make('strata', { roughness: rough, color }, u, q => {
    q.fragmentShader = q.fragmentShader.replace('#include <common>', `#include <common>
      ${WP} uniform sampler2D uNz; uniform vec4 uA; uniform float uK; float hR;
      float tri(vec3 p, vec3 w, float b){ return texture2D(uNz, p.zy, b).g * w.x + texture2D(uNz, p.xz, b).g * w.y + texture2D(uNz, p.xy, b).g * w.z; } /* b：取較模糊的層級，凹凸才不會變成雜點 */`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 wn = vWn / max(length(vWn), 1e-5), rw = pow(abs(wn), vec3(4.)); rw /= max(rw.x + rw.y + rw.z, 1e-5); vec3 P = vWq * uA.z; float a1 = tri(P * .035, rw, 2.), a2 = tri(P * .17, rw, 3.), a3 = tri(P * .71, rw, 1.5), h2 = tri(P * .17, rw, 4.5), yy = P.y + (a1 - .5) * 5.;
      float l1 = texture2D(uNz, vec2(.31, yy * .045), 2.).g, l2 = texture2D(uNz, vec2(.77, yy * .21), 3.).g, side = 1. - rw.y; float bands = ((l1 - .5) * 1.5 + (l2 - .5) * .9) * uA.x * side, crack = smoothstep(.1, .0, abs(a2 - .5)) * smoothstep(.4, .65, a1) * .5; hR = h2 * 1.6 + bands * .45;
      diffuseColor.rgb *= clamp(1. + bands * .75 + ((a2 - .5) * .5 + (a3 - .5) * .16) * uA.w - crack * .5 * uA.w, .35, 1.7); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.18, 1., .82), clamp(bands, 0., 1.)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .39, .19), uK * smoothstep(.55, .95, wn.y + (a2 - .5) * .5)); }`)
      .replace('#include <normal_fragment_maps>', '{ float fade = 1. - smoothstep(12., 70., length(vWq - cameraPosition)); vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1); vec2 dh = vec2(dFdx(hR), dFdy(hR)) * uA.y * .3 / uA.z * fade; vec3 nn = abs(det) * normal - sign(det) * (dh.x * r1 + dh.y * r2); float nl = dot(nn, nn); if (nl > 1e-20) normal = nn * inversesqrt(nl); }');
  });
}

/** 仙人掌：稜線上一叢叢淺色的刺，稜谷較深；uv 為（稜的序號, 沿長度位置），沒有 uv 的部位只留斑紋 */
export function cactusMaterial() {
  return make('cactus', { roughness: .78, defines: { USE_UV: '' } }, { uNz: U(noise()) }, q => {
    q.fragmentShader = q.fragmentShader.replace('#include <common>', `#include <common>\n${WP} uniform sampler2D uNz;`).replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 c = vUv * vec2(1., 58.); float on = step(.001, abs(vUv.x) + abs(vUv.y)), n = texture2D(uNz, vWq.xz * .5 + vWq.y * .37).g, n2 = texture2D(uNz, vWq.xz * 2.1 + vWq.y * 1.9).g, rib = abs(fract(c.x + .5) - .5); vec2 q = vec2(rib * 5.2, fract(c.y) - .5); float a = atan(q.y, q.x), r = length(q), fade = smoothstep(26., 7., length(vWq - cameraPosition));
        diffuseColor.rgb *= .8 + .3 * n + .16 * n2; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.52, .4, .2), smoothstep(.62, .8, n) * .45); // 曬焦的疤
        float star = smoothstep(.5, .1, r) * (.45 + .55 * step(.35, fract(a * 1.6 + floor(c.y) * .37))); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86, .78, .58), max(star * fade, (1. - fade) * smoothstep(.2, .02, rib) * .28) * on * .85); }`);
  });
}

/** 素面零件共用一種材質：頂點 alpha 代表質地。1 霧面、.45 玻璃瓶、.38 水面、.2 黃銅 */
export function plainMaterial() {
  return make('plainx', { roughness: 1, metalness: 0 }, { uNz: U(noise()) }, q => {
    q.fragmentShader = q.fragmentShader.replace('#include <common>', `#include <common>\n${WP} uniform sampler2D uNz;`).replace('#include <color_fragment>', 'float gT = vColor.a, gN2 = texture2D(uNz, vWq.xz * .9 + vWq.y * .7).g; diffuseColor.rgb *= vColor.rgb * (.86 + .28 * gN2); if (gT > .7 && gT < .9) { float a = vWq.x * (abs(vWn.z) > abs(vWn.x) ? 1. : 0.) + vWq.z * (abs(vWn.x) >= abs(vWn.z) ? 1. : 0.), b = vWq.y; vec2 d = abs(fract(vec2(a * 3.1, b * 2.2 + floor(a * 3.1) * .5)) - .5); diffuseColor.rgb *= .9 + .16 * step(.5, fract(a * 1.55)) + .2 * smoothstep(.34, .3, d.x + d.y) * smoothstep(.14, .18, d.x + d.y) - .1 * gN2; } // 直紋菱花壁紙')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gT > .7 ? .92 : gT > .41 ? .16 : gT > .3 ? .06 : .3 + gN2 * .16;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gT < .3 ? .85 : 0.;');
  });
}

/** 內建的凹凸算式在表面與視線幾乎平行時會除以零，得到無效像素（NaN）；算不出來時改用原本的法線 */
const BUMP = THREE.ShaderChunk.bumpmap_pars_fragment.replace(/normalize\( (dFd[xy])\( surf_pos\.xyz \) \)/g, 'bumpDir( $1( surf_pos.xyz ) )').replace('return normalize( abs( fDet ) * surf_norm - vGrad );', 'vec3 bn = abs( fDet ) * surf_norm - vGrad; float bl = dot( bn, bn ); return bl > 1e-12 ? bn * inversesqrt( bl ) : surf_norm;').replace('vec3 perturbNormalArb(', 'vec3 bumpDir( vec3 d ) { return d * inversesqrt( max( dot( d, d ), 1e-20 ) ); }\n\tvec3 perturbNormalArb(');
/** 灰階表面（鏽鐵）：同一張兼作凹凸，顏色交給頂點色 */
export function relief(name, { gain = 1.25, bump = 2.2, ...o } = {}) { const t = tex(name), m = new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: bump, color: new THREE.Color(gain, gain, gain), vertexColors: true, roughness: .86, ...o });
  m.onBeforeCompile = q => { q.fragmentShader = q.fragmentShader.replace('#include <bumpmap_pars_fragment>', BUMP); }; m.customProgramCacheKey = () => 'relief'; return m;
}

/** 看得進去的窗：每扇窗後面有一個假的房間（牆、地板、天花板、桌櫃剪影與吊燈），用視線與房間盒子求交算出來，不多畫任何模型。
 *  uv 為距窗中心的公尺數；頂點色 r 是房間種子、g 是夜裡有沒有點燈、b 是窗的半寬 */
export function windowMaterial() {
  const u = { uNight: U(0), uNz: U(noise()) };
  return make('window', { roughness: .1, metalness: 0, envMapIntensity: 1.1, defines: { USE_UV: '' } }, u, q => {
    q.fragmentShader = q.fragmentShader.replace('#include <common>', `#include <common>\n${WP} uniform float uNight; uniform sampler2D uNz; float wDust;
      float bx(vec2 p, vec2 c, vec2 h){ vec2 d = abs(p - c) - h; return smoothstep(.012, -.012, max(d.x, d.y)); }`)
      .replace('#include <color_fragment>', 'diffuseColor.rgb = vec3(.012, .013, .014);')
      .replace('#include <emissivemap_fragment>', `
      { vec3 n = normalize(vWn), r = normalize(cross(vec3(0., 1., 0.), n)), d = normalize(vWq - cameraPosition); vec3 e = vec3(dot(d, r), d.y, max(1e-3, -dot(d, n))); vec2 p = vUv; float s = vColor.r, on = mix(vColor.g * uNight, .62, step(vColor.a, .5)), W = 1.55, D = 2.6 + s; vec2 Y = vec2(-1.45, 1.35);
        float tx = ((e.x > 0. ? W : -W) - p.x) / (abs(e.x) < 1e-4 ? 1e-4 : e.x), ty = ((e.y > 0. ? Y.y : Y.x) - p.y) / (abs(e.y) < 1e-4 ? 1e-4 : e.y), tz = D / e.z, t = max(0., min(min(tx, ty), tz)); /* 邊緣像素的座標會外推到房間外 */ vec3 h = vec3(p, 0.) + e * t; vec3 wall = mix(vec3(.34, .24, .16), mix(vec3(.2, .3, .28), vec3(.4, .2, .14), step(.5, fract(s * 7.))), step(.35, fract(s * 3.))), c;
        if (t == tz) { c = wall * (.9 + .1 * step(.5, fract(h.x * 3.))); c = mix(c, vec3(.16, .1, .06), bx(h.xy, vec2((fract(s * 11.) - .5) * 1.6, -.75), vec2(.55, .7))); c = mix(c, vec3(.5, .42, .28), bx(h.xy, vec2((fract(s * 5.) - .5) * 1.8, .35), vec2(.26, .2))); c = mix(c, vec3(.12, .09, .07), bx(h.xy, vec2((fract(s * 5.) - .5) * 1.8, .35), vec2(.2, .14))); }
        else if (t == ty) c = e.y > 0. ? vec3(.14, .1, .07) : vec3(.26, .16, .09) * (.75 + .25 * step(.08, fract(h.x * 5.))); else c = wall * .72;
        float lamp = 1. / (.35 + dot(h - vec3(0., .7, D * .55), h - vec3(0., .7, D * .55)) * .55), day = (1. - uNight) * .34 * exp(-h.z * .55); c *= day + on * lamp * 2.2 * vec3(1., .62, .3) + .012; c += on * vec3(1., .66, .32) * 1.6 * smoothstep(.16, .02, length(vec2(p.x + e.x / e.z * D * .55, p.y + e.y / e.z * D * .55 - .75)));
        float cw = vColor.b * (.58 + .22 * fract(s * 17.)) + sin(p.y * 7. + s * 20.) * .014, cur = smoothstep(cw, cw + .015, abs(p.x)) * step(.3, fract(s * 13.)) * step(.5, vColor.a); vec3 cl = mix(vec3(.72, .66, .54), vec3(.5, .2, .15), step(.6, fract(s * 19.))) * (.62 + .38 * sin(p.x * 70.)); c = mix(c, cl * ((1. - uNight) * .4 + on * .5 + .015), cur);
        float g = texture2D(uNz, vWq.zy * .7 + vWq.x * .3).g; float mir = step(vColor.a, .5); wDust = smoothstep(.5, 1.05, g * .7 + smoothstep(.1, -.85, p.y) * .5) * .42 * (1. - mir); totalEmissiveRadiance = c * (1. - wDust); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.52, .36, .22), wDust); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness;').replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>');
    q.fragmentShader = q.fragmentShader.replace('#include <normal_fragment_maps>', '{ vec2 w = texture2D(uNz, vWq.zy * .35 + vWq.x).rg - .5; normal = normalize(normal + vec3(w * .05, 0.)); }');
  });
}

/** 遠景（地平線上的台地與鋼骨巨柱）：只算一次日照，依距離溶進霧色。輪廓一直都在，不會被指數霧整片吃掉 */
export function farMaterial(k = .0026) {
  const u = { uFog: U(new THREE.Color(0xe0bd8c)), uSun: U(new THREE.Vector3(.4, .8, .3)), uKey: U(new THREE.Color(2, 1.8, 1.5)), uAmb: U(new THREE.Color(.5, .55, .7)), uK: U(k), uNz: U(noise()) }, m = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  m.onBeforeCompile = q => { Object.assign(q.uniforms, u); q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWq, vWn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWq = (modelMatrix * vec4(transformed, 1.)).xyz; vWn = normal;');
    q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWq, vWn; uniform sampler2D uNz; uniform vec3 uFog, uSun, uKey, uAmb; uniform float uK;').replace('#include <opaque_fragment>', `vec3 fn = normalize(vWn); float d = length(vWq - cameraPosition), fg = d * uK, h = (1. - exp(-fg * fg)) * mix(1., .46, smoothstep(-6., 80., vWq.y)), sd = 1. - abs(fn.y), wv = texture2D(uNz, vWq.xz * .0023).g; vec2 wt = abs(fn.zx) + 1e-4; wt /= wt.x + wt.y;
      { float l1 = texture2D(uNz, vec2(.13, vWq.y * .0061 + wv * .03)).g, l2 = texture2D(uNz, vec2(.57, vWq.y * .023 + wv * .06)).g, gl = texture2D(uNz, vec2(vWq.x * .012, vWq.y * .0011)).g * wt.x + texture2D(uNz, vec2(vWq.z * .012, vWq.y * .0011)).g * wt.y, g2 = texture2D(uNz, vec2(vWq.x * .045, vWq.y * .004 + .3)).g * wt.x + texture2D(uNz, vec2(vWq.z * .045, vWq.y * .004 + .3)).g * wt.y; diffuseColor.rgb *= mix(1., (.62 + .5 * l1 + .34 * l2) * (.62 + .44 * smoothstep(.3, .62, gl) + .3 * g2), sd * vColor.a); fn = normalize(fn + vec3(-fn.z, 0., fn.x) * (gl - .5) * 1.8 * sd * vColor.a); }
      outgoingLight = mix(diffuseColor.rgb * (uKey * max(0., dot(fn, uSun)) + uAmb), uFog, clamp(h, 0., .97));\n#include <opaque_fragment>`); };
  m.customProgramCacheKey = () => 'far'; m.userData.u = u; m.userData.light = (sun, hemi, fog) => { u.uSun.value.copy(sun.position).sub(sun.target.position).normalize(); u.uKey.value.copy(sun.color).multiplyScalar(sun.intensity / Math.PI); u.uAmb.value.copy(hemi.color).multiplyScalar(hemi.intensity / Math.PI * 1.6); u.uFog.value.copy(fog.color); u.uK.value = fog.density; }; return m;
}

/** 地平線的塵霾：圍一圈由下往上淡出的霧色，把沙海盡頭與天空接起來 */
export function hazeRing(r = 1240, y0 = -90, y1 = 380) {
  const g = new THREE.CylinderGeometry(r, r, y1 - y0, 48, 8, true).translate(0, (y0 + y1) / 2, 0), p = g.attributes.position, c = new Float32Array(p.count * 4); for (let i = 0; i < p.count; i++) { const k = Math.max(0, 1 - Math.max(0, p.getY(i)) / y1); c.set([1, 1, 1, k * k * (3 - 2 * k)], i * 4); } g.setAttribute('color', new THREE.BufferAttribute(c, 4));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false, side: THREE.BackSide })); m.renderOrder = -1; m.frustumCulled = false; m.name = 'haze'; return m;
}

/** 布料：隨風擺動，aFree 為離固定端的程度 */
export function clothMaterial() {
  const u = { uT: U(0), uWind: U(.5), uNz: U(noise()) }, m = make('cloth', { roughness: .95, side: THREE.DoubleSide }, u, q => {
    q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nattribute float aFree; uniform float uT, uWind;').replace('#include <begin_vertex>', `#include <begin_vertex>
      { float w = aFree * (.35 + uWind); transformed.x += (sin(uT * 2.3 + position.y * 1.7 + position.z) * .16 + .22 * uWind) * w; transformed.z += sin(uT * 3.1 + position.x * 1.3 + position.y * 2.1) * .14 * w; }`);
    q.fragmentShader = q.fragmentShader.replace('#include <common>', `#include <common>\n${WP} uniform sampler2D uNz;`).replace('#include <color_fragment>', '#include <color_fragment>\n{ vec2 p = vec2(vWq.x + vWq.z, vWq.y); float n = texture2D(uNz, p * .4).g, f = texture2D(uNz, p * 5.).g; diffuseColor.rgb *= .72 + n * .5 + (f - .5) * .18; }');
  }); m.userData.tick = (t, w) => { u.uT.value = t; u.uWind.value = w; }; return m;
}

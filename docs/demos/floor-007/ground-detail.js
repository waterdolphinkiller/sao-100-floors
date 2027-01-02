// ground-detail.js — 三張地形面片（主島／平原／山城）共用的地表細節，交界處才不會換一種材質。
// 顏色仍由各面片的頂點色決定，這裡只在世界座標上疊細節：大片色斑、近看的草土顆粒、
// 陡坡露出水平岩層、水線附近的濕暗帶。全部以世界座標計算，面片接縫兩側圖樣連續。
export function addGroundDetail(THREE, material, { key = 'ground' } = {}) {
  const prev = material.onBeforeCompile, prevKey = material.customProgramCacheKey?.();
  material.onBeforeCompile = (shader, renderer) => {
    prev?.call(material, shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGroundP;\nvarying vec3 vGroundN;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        #ifdef USE_INSTANCING
        vGroundP = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
        vGroundN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        #else
        vGroundP = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vGroundN = normalize(mat3(modelMatrix) * normal);
        #endif`);
    shader.fragmentShader = shader.fragmentShader
      // 空氣透視：高處霧較薄，遠看雪峰仍讀得出岩與雪的分界；低處維持場景霧
      .replace('#include <fog_fragment>', `#ifdef USE_FOG
        { float keep = gl_FragColor.a; vec3 lit = gl_FragColor.rgb;
        #include <fog_fragment>
        gl_FragColor = vec4(mix(gl_FragColor.rgb, lit, 0.62 * smoothstep(34.0, 120.0, vGroundP.y)), keep); }
        #endif`)
      .replace('#include <common>', `#include <common>
        varying vec3 vGroundP;
        varying vec3 vGroundN;
        float gHash(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
        float gNoise(vec2 p) {
          vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(gHash(i), gHash(i + vec2(1.0, 0.0)), f.x), mix(gHash(i + vec2(0.0, 1.0)), gHash(i + 1.0), f.x), f.y);
        }
        float gWet = 0.0;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          float slope = 1.0 - normalize(vGroundN).y;
          float camD = distance(cameraPosition, vGroundP);
          float macro = gNoise(vGroundP.xz * 0.043) * 0.62 + gNoise(vGroundP.xz * 0.13 + 19.0) * 0.38;
          diffuseColor.rgb *= 0.86 + 0.28 * macro;
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.10, 1.02, 0.80), smoothstep(0.55, 0.85, macro) * 0.55);
          float near = 1.0 - smoothstep(18.0, 70.0, camD);
          float grain = gNoise(vGroundP.xz * 2.6) * 0.55 + gNoise(vGroundP.xz * 7.1) * 0.45;
          diffuseColor.rgb *= mix(1.0, 0.76 + 0.46 * grain, near);
          // 陡坡：露出乾白石灰岩，層理沿等高線走（沉積岩層近水平）
          float rock = smoothstep(0.20, 0.42, slope + (gNoise(vGroundP.xz * 0.6) - 0.5) * 0.10);
          float alp = smoothstep(-140.0, -190.0, vGroundP.z) * smoothstep(110.0, 40.0, vGroundP.x) * smoothstep(9.0, 20.0, vGroundP.y); // 西北山地：層理較厚、岩色較深，與雪和海岸白崖分得開
          float bed = vGroundP.y * mix(1.25, 0.62, alp) + gNoise(vGroundP.xz * mix(0.07, 0.03, alp)) * mix(3.2, 5.0, alp);
          float layer = 0.5 + (0.5 * sin(bed) * 0.7 + 0.15 * sin(bed * 2.7 + 1.1)) * mix(1.0, 0.72, alp);
          float crack = smoothstep(0.62, 0.82, gNoise(vec2((vGroundP.x + vGroundP.z) * 0.72, vGroundP.y * 0.33)));
          vec3 rockCol = mix(vec3(0.47, 0.445, 0.395), vec3(0.76, 0.735, 0.67), layer) * (1.0 - 0.26 * crack);
          // 西北高山：裸岩比海岸石灰岩深，雪線以上讓頂點色的雪露出來，只有近乎直立的壁面才見岩
          float high = smoothstep(46.0, 74.0, vGroundP.y), snowy = smoothstep(80.0, 92.0, vGroundP.y);
          rockCol *= mix(vec3(1.0), mix(vec3(0.70, 0.67, 0.62), vec3(0.60, 0.60, 0.62), high), alp);
          rock *= 1.0 - snowy * (1.0 - smoothstep(0.50, 0.66, slope) * 0.75);
          diffuseColor.rgb = mix(diffuseColor.rgb, rockCol, rock * 0.86 * step(-0.3, vGroundP.y));
          // 水線：濕沙濕岩變暗、變亮滑
          gWet = 1.0 - smoothstep(-0.12, 0.42, vGroundP.y + (macro - 0.5) * 0.35);
          diffuseColor.rgb *= 1.0 - 0.36 * gWet;
        }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.38, gWet * 0.8);`);
  };
  material.customProgramCacheKey = () => `floor007-${key}-detail-v4|${prevKey ?? ''}`;
  return material;
}

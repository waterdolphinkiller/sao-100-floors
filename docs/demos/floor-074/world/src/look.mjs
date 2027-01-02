// The anime look of the characters (S34) as a switch with three positions: as made, two-tone light, two-tone light with an ink line.
// Only people, heroes and monsters change; buildings and land keep their own materials. Turning it off gives every mesh its old material back.
// ai_assisted: true, human_reviewed: false
import * as THREE from 'three';
import { createAnimeLook } from '../../../../shared/anime/anime-material.js';
import { createOutline } from '../../../../shared/outline/outline.js';
import { getSmartGltfLoader } from '../../../../shared/models/rig-loader.js';
import { free } from './wardrobe.mjs';

export const LOOKS = [['plain', '原本', 'Original'], ['anime', '動漫光影', 'Anime light'], ['line', '動漫光影＋描邊', 'Anime light and lines']];
const INK = 0x14101c, NEAR = 16, MOST = 4, DIR = new URL('../../../floor-024/', import.meta.url).href;
export function createLook({ phone = false } = {}) {
  // The shared look was tuned on floors with a weaker sky. Here the sun share is lowered and the sky share raised, so skin neither burns out nor goes dark in the shade.
  const look = createAnimeLook(THREE, { shade: [.80, .70, .80], depth: .12, rim: .22 }), outline = createOutline(THREE, { level: phone ? 'phone' : 'desktop' }), list = new Map(), kept = new Map(), tuned = new Set(), sky = { value: 1.7 }, sunK = { value: .95 }; let mode = 'plain', shown = new Set();
  const usable = n => n.isMesh && !n.userData.sharedOutline && !n.userData.noLook && [n.material].flat().every(m => m.map || m.userData?.painted);
  function balance(m) { if (tuned.has(m) || !m.isMeshLambertMaterial) return; tuned.add(m); const made = m.onBeforeCompile, key = m.customProgramCacheKey(); m.onBeforeCompile = s => { made(s); Object.assign(s.uniforms, { f074Sky: sky, f074Sun: sunK }); s.fragmentShader = s.fragmentShader.replace('uniform vec3 diffuse;', 'uniform vec3 diffuse;\nuniform float f074Sky, f074Sun;').replace('lit)) * 1.75;', 'lit)) * f074Sun;').replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\nirradiance *= f074Sky;'); }; m.customProgramCacheKey = () => key + '-f074'; }
  function paint(root, on) { root.traverse(n => { if (n.userData.sharedOutline || !n.isMesh) return; if (on && !kept.has(n) && usable(n)) { kept.set(n, n.material); const holder = { traverse: f => f(n) }; look.apply(holder); for (const m of [n.material].flat()) balance(m); } else if (!on && kept.has(n)) { n.material = kept.get(n); kept.delete(n); } }); }
  // A full hero has 32,000 triangles; its line is drawn from the 11,500-triangle model on the same bones.
  // The character may be gone or replaced by the time the file is here; then the model is given back at once.
  async function slim(id, o) { try { const { scene } = await getSmartGltfLoader().loadAsync(DIR + o.low); let low = null; if (list.get(id) !== o) { free(scene); return false; } scene.traverse(n => { if (n.isSkinnedMesh) low ??= n; }); o.slim = low; o.free = () => free(scene); return true; } catch (e) { console.warn('outline', e); return false; } }
  function swap(o) { if (!o.slim) return; o.root.traverse(n => { if (!n.userData.sharedOutline || !n.isSkinnedMesh || n.geometry === o.slim.geometry) return; const own = new Map(n.parent.skeleton.bones.map(b => [b.name, b])), bones = o.slim.skeleton.bones.map(b => own.get(b.name)); if (bones.some(b => !b)) return; n.geometry = o.slim.geometry; n.bind(new THREE.Skeleton(bones, o.slim.skeleton.boneInverses), o.slim.bindMatrix); n.updateMorphTargets(); }); }
  const show = (id, on) => { if (on && !shown.has(id)) { const o = list.get(id); outline.add(id, o.root, { color: INK, width: o.width ?? 2.2 }); swap(o); shown.add(id); } else if (!on && shown.has(id)) { outline.remove(id); shown.delete(id); } };
  const api = {
    get mode() { return mode; }, get count() { return list.size; }, get lines() { return shown.size; }, drawCalls: () => outline.drawCalls(), uniforms: look.uniforms,
    /** where() -> { x, y, z } of the character; always: outlined at any distance; low: a lighter model with the same bones for the line. */
    add(id, root, { where, always = false, low = null, width } = {}) { api.remove(id); const o = { root, where, always, low, width }; list.set(id, o); if (mode !== 'plain') paint(root, true); if (low) slim(id, o).then(good => { if (good && shown.has(id)) { show(id, false); show(id, true); } }); }, has: id => list.has(id),
    remove(id) { const o = list.get(id); if (!o) return; show(id, false); paint(o.root, false); list.delete(id); o.free?.(); },
    set(m) { if (m === mode) return; mode = m; for (const o of list.values()) paint(o.root, m !== 'plain'); if (m !== 'line') for (const id of [...shown]) show(id, false); },
    /** How bright the scene is on skin, 0..1 from night to noon. */
    light(k) { sky.value = THREE.MathUtils.lerp(1.45, 1.75, k); sunK.value = THREE.MathUtils.lerp(1.2, .95, k); },
    update(dt, camera, w, h) { if (mode !== 'line') return; const near = []; for (const [id, o] of list) { if (!o.root.visible || !o.root.parent) { show(id, false); continue; } if (o.always) { show(id, true); continue; } const p = o.where?.() ?? o.root.position, d = Math.hypot(p.x - camera.position.x, p.y - camera.position.y, p.z - camera.position.z); d < NEAR ? near.push([d, id]) : show(id, false); } near.sort((a, b) => a[0] - b[0]).forEach(([, id], i) => show(id, i < (phone ? 2 : MOST))); outline.update(dt, camera, w, h); },
    dispose() { for (const id of [...list.keys()]) api.remove(id); for (const [n, m] of kept) n.material = m; kept.clear(); outline.dispose(); look.dispose(); },
  }; return api;
}

// Things to try on in developer mode: the shared Kirito avatar (S03) as a second body, and the shared weapons on either body.
// Nothing is loaded before it is asked for. ai_assisted: true, human_reviewed: false
import * as THREE from 'three';
import { getSmartGltfLoader } from '../../../../shared/models/rig-loader.js';
import { WEAPON_PRESETS, buildAlignedWeaponAssembly, getWeaponPreset } from '../../../../shared/avatar/weapon-profiles.js';
import { halve } from './people.mjs';

export const WEAPONS = [['own', '原本的劍', 'Own sword'], ['straight_sword', '新手直劍', 'Starter sword'], ['elucidator', '闡釋者', 'Elucidator'], ['dark_repulser', '逐暗者', 'Dark Repulser'], ['rapier', '精鋼細劍', 'Steel rapier'], ['lambent_light', '閃爍之光', 'Lambent Light'], ['crimson_katana', '緋紅打刀', 'Crimson katana'], ['battleaxe', '重戰斧', 'Battle axe']].filter(([id]) => id === 'own' || WEAPON_PRESETS[id]);
export const BODIES = [['a', 'A　第 24 層模型', 'A: Floor 24 model'], ['c', 'C　共用角色庫', 'C: shared avatar']];
const MAPS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap'], thin = (root, most) => root.traverse(n => { if (!n.isMesh) return; n.castShadow = false; n.receiveShadow = true; for (const m of [n.material].flat()) for (const k of MAPS) if (m[k]) halve(m[k], k === 'map' ? most : most / 2); });
/** Gives back everything a loaded model holds on the GPU. */
export const free = root => root.traverse(n => { if (!n.isMesh) return; n.geometry.dispose(); n.skeleton?.dispose(); for (const m of [n.material].flat()) { for (const k of MAPS) m[k]?.dispose(); m.dispose(); } });

/** A shared weapon with its grip at the origin and the blade along +Y, as the hands of floor 24 hold it. */
export async function loadWeapon(id) { const preset = getWeaponPreset(id), { scene } = await getSmartGltfLoader().loadAsync(preset.url), box = new THREE.Box3().setFromObject(scene), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3()), k = preset.targetLength / size.y, holder = new THREE.Group(); scene.scale.setScalar(k); scene.position.set(-mid.x * k, -box.min.y * k, -mid.z * k); holder.add(scene); thin(holder, 512); const { group } = buildAlignedWeaponAssembly(holder, preset), turn = new THREE.Group(); group.rotation.y = Math.PI / 2; turn.add(group); turn.userData.free = () => free(turn); return turn; }

const ATTACK = ['Slash1', 'Slash2', 'Slash3'], STEP = 60;
export async function createShared({ weapon = 'elucidator' } = {}) {
  const { loadKiritoAvatar } = await import('../../../../shared/avatar/kirito-rig.js'), av = await loadKiritoAvatar({ form: 'relaxed', weaponPreset: weapon === 'own' ? 'elucidator' : weapon, offhandPreset: 'dark_repulser', frustumCulled: false }); if (!av) throw Error('shared avatar');
  const root = new THREE.Group(); av.group.rotation.y = Math.PI; root.add(av.group); thin(av.group, 1024); let serial = -1, dodging = false, guarding = false, form = 'relaxed', sitting = false, hurt = -1;
  const span = act => act.move ? (act.move.windup + act.move.active + act.move.recover) / STEP : .5;
  return {
    root, avatar: av, equip: id => av.equipWeapon(id === 'own' ? 'elucidator' : id, 'right').then(() => thin(av.group, 1024)),
    /** act: what the hero does (src/hero.mjs); speed in m/s; dual: both swords; sit: riding or on a bench. */
    draw(dt, { act, speed, grounded, armed, dual, sit }) {
      const want = sit ? 'relaxed' : armed ? dual ? 'dual' : 'combat' : 'relaxed'; if (want !== form) { form = want; av.setForm(form, { animate: false }); } if (!!sit !== sitting) { sitting = !!sit; sitting ? av.setEmote('SitBench') : av.setEmote(null); } if (sitting) { av.update(dt, { speed: 0, grounded: true }); return; }
      if (act.move && act.serial !== serial) { serial = act.serial; const raw = act.raw, clip = act.kind === 'flinch' ? 'HitStagger' : act.kind === 'attack' ? dual ? 'DualSlash' : ATTACK[act.chain % 3] : raw.slot === 'burst' ? dual || raw.dual ? 'StarburstStream' : 'SkillVertical' : raw.slot === 'dash' ? 'SkillThrust' : 'SkillHorizontal'; av.playAction(clip, { duration: Math.max(.35, span(act)), loop: false, fadeIn: .06 }); }
      if (act.dodge > 0 !== dodging) { dodging = act.dodge > 0; if (dodging) av.playAction('DodgeForward', { duration: .42, fadeIn: .04 }); } if (act.guard > 0 !== guarding) { guarding = act.guard > 0; if (guarding) av.playAction(dual ? 'DualParry' : 'Parry', { loop: true, fadeIn: .06 }); else av.setForm(form, { animate: false }); }
      av.update(dt, { speed: speed < .25 ? 0 : speed < 4.4 ? .3 : speed < 7 ? .7 : 1, walkPhase: 0, grounded });
    },
    dispose() { av.dispose(); root.removeFromParent(); free(av.group); },
  };
}

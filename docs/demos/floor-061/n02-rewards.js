import { openSave } from '../../shared/aincrad-save/save.js';
import { settleBossVictory } from '../../shared/boss-encounter/settlement.mjs';

export const RIPPLEWING_REWARDS = Object.freeze({
  boss: 'boss-floor-061',
  membrane: 'mat-f061-ripplewing-membrane',
  lakelight: 'equip-f061-lakelight',
  firstClearQuantity: 3,
});

let floorSave;

export function settleRipplewing(winner, save = (floorSave ??= openSave({ floor: 61, fallback: 'readonly' }))) {
  if (!winner) return Promise.resolve({ ok: false, reason: 'missing-last-attack' });
  const { boss, membrane, lakelight, firstClearQuantity } = RIPPLEWING_REWARDS;
  return settleBossVictory(save, {
    bossId: boss,
    defeated: true,
    winner,
    award(w) {
      w.addItem(membrane, firstClearQuantity, { category: 'material', name_zh: '漣漪膜翅片', name_en: 'Ripplewing Membrane', from_floor: 61 });
    },
    awardLastAttack(w) {
      // Protect old inventories that already contain Lakelight or its reward record.
      if (!w.addLastAttackBonus(lakelight)) return;
      if (!w.count(lakelight)) w.addItem(lakelight, 1, {
        category: 'equipment', name_zh: '湖光', name_en: 'Lakelight', from_floor: 61, durability: 100, durability_max: 100,
      });
    },
  });
}

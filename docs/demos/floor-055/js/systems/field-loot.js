/**
 * 第 55 層 — S57 野怪獎勵試接（雪原白狼一隻）
 * EXP/素材走 S57 settle（本層隔離 shareGrowth/shareItems=false，
 * 等級/經驗留 floor055_world.growth55）；Col 維持現行 addCol(repeat:true)
 * 計入每日上限 8,800，不進全塔錢包，故掉落表 col=0。
 * 其他怪維持現行路徑，試點期兩套並存。
 */
// ai_assisted: true · human_reviewed: false
import { createFieldRewards } from "../../../../shared/field-rewards/rewards.mjs";
import { mountFieldXp } from "../../../../shared/status-hud/field-xp.js";

export const PILOT = {
  kind: "snow_wolf",
  // S57 spawnId 只接受 [a-z0-9_.-]，冒號版會被拒，改連字號版。
  spawnId: "floor055-snow-wolf-west-01",
  name: "雪原白狼", lv: 73, exp: 420, col: 440,
  material: "白狼毛皮", respawnMs: 26000,
};
export const START_LEVEL = 74;
export const need55 = () => 4200; // 試點曲線：約 10 隻白狼升一級

export const overrides = {
  snow_wolf: {
    exp: PILOT.exp, col: 0, respawnMs: PILOT.respawnMs,
    drops: [{ itemId: "item-f055-snow-wolf-pelt", localId: PILOT.material,
      category: "material", name: PILOT.material, en: "Snow Wolf Pelt",
      chance: 1, min: 1, max: 1 }],
  },
};
export const fieldTable55 = overrides;

const growthOf = world => {
  const g = world?.growth55;
  return (g && Number.isSafeInteger(g.level) && g.level >= 1
    && Number.isSafeInteger(g.exp) && g.exp >= 0)
    ? { level: g.level, exp: g.exp } : { level: START_LEVEL, exp: 0 };
};

/**
 * 純邏輯核心（Node 可測）：patch/read 來自 S06 橋接。
 * onPaid(receipt) 在 paid 後呼叫，負責 Col/素材/HUD 等本層副作用。
 */
export function createFieldLoot55({ patch, read, now, random, onPaid } = {}) {
  let growth = growthOf(read?.()?.floor055_world);
  const service = createFieldRewards({
    floor: 55, tables: fieldTable55, patch, read, need: need55,
    shareGrowth: false, shareItems: false,
    ...(now ? { now } : {}), ...(random ? { random } : {}),
    readGrowth: w => growthOf(w.world()),
    project(w, receipt) {
      if (receipt.growth) {
        w.setWorld({ ...(w.world() ?? {}),
          growth55: { level: receipt.growth.level, exp: receipt.growth.exp } });
      }
    },
  });
  return {
    life: () => service.life(PILOT.spawnId, PILOT.kind),
    growth: () => ({ ...growth, need: need55() }),
    async settlePilot(ticket) {
      const receipt = await service.settle(ticket, null);
      if (receipt?.status === "paid") {
        growth = { level: receipt.growth.level, exp: receipt.growth.exp };
        onPaid?.(receipt);
      }
      return receipt;
    },
    refreshGrowth() {
      growth = growthOf(read?.()?.floor055_world);
      return this.growth();
    },
  };
}

let kernel;
let loot = null;
let paintXp = null;

function paintGrowth() {
  if (!loot) return;
  const g = loot.growth();
  paintXp?.(g);
  const el = document.getElementById("hpname");
  if (el) {
    const lv = el.querySelector(".lv");
    if (lv) lv.textContent = lv.textContent.replace(/Lv\.\d+/, `Lv.${g.level}`);
  }
  kernel.growth55 = g;
}

export function register(context) {
  kernel = context;
  kernel.fieldLoot55 = {
    life: () => loot?.life() ?? null,
    growth: () => loot?.growth() ?? { level: START_LEVEL, exp: 0, need: need55() },
    /** 試點狼擊殺結算：只有 paid 才發 Col/素材並播回執。 */
    async settlePilot(m) {
      if (!loot || !m?.ticket) return { ok: false, status: "unavailable" };
      const receipt = await loot.settlePilot(m.ticket);
      if (receipt?.status === "paid") {
        const col = kernel.addCol ? kernel.addCol(PILOT.col, { repeat: true }) : 0;
        if (kernel.addMaterial) kernel.addMaterial(PILOT.material, 1);
        kernel.toast?.(`擊破 ${PILOT.name} Lv.${PILOT.lv}！`,
          `+${PILOT.exp} EXP　+${col.toLocaleString("en-US")} 珂爾　${PILOT.material} ×1`
          + (col ? "" : "（今日上限，素材照掉）"), 3);
        paintGrowth();
        kernel.refreshHUD?.();
      } else if (!receipt?.ok) {
        kernel.toast?.("戰利品未寫入", "這次擊殺的獎勵沒有存進去。", 3);
      }
      // duplicate / cooldown：不播獎勵、不發 Col/素材。
      return receipt;
    },
  };
}

export async function init(context) {
  kernel = context;
  const shared = kernel.sharedSave55;
  if (!shared || shared.mode() !== "shared") {
    console.info("[field-loot] S06 未就緒，S57 試點停用（試點狼走現行路徑）");
    return;
  }
  loot = createFieldLoot55({ patch: shared.patch, read: shared.read });
  const root = document.getElementById("field-xp");
  if (root) paintXp = mountFieldXp(root);
  paintGrowth();
}

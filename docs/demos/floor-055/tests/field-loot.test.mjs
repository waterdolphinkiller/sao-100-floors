// ai_assisted: true · human_reviewed: false
// S57 試接（雪原白狼）+ S06 橋接測試：重送/刷新冷卻/重生/每日上限/舊存檔遷移。
import assert from "node:assert/strict";
import { createFieldLoot55, PILOT, need55 } from "../js/systems/field-loot.js";
import { createFloor55SharedSave } from "../js/systems/shared-save.js";
import { dailyGrant, ECO55 } from "../js/systems/economy-config.js";

let passed = 0;
const ok = (cond, name) => { assert.ok(cond, name); passed++; console.log("ok -", name); };

// 最小 S06 writer 替身：world/get/addCol/once/claimReward，patch 同筆寫入。
function fakeSave() {
  const doc = { floor055_world: {}, player: { col: 0, level: 1, exp: 0 },
    _once: [], _claims: [] };
  const writer = () => ({
    get: () => structuredClone(doc),
    world: () => structuredClone(doc.floor055_world),
    setWorld: o => { doc.floor055_world = structuredClone(o); },
    addCol: n => { doc.player.col += n; return true; },
    once(name, fn) {
      if (doc._once.includes(name)) return "already";
      fn(writer()); doc._once.push(name); return "ran";
    },
    claimReward(id, fn) {
      if (doc._claims.includes(id)) return false;
      fn(writer()); doc._claims.push(id); return true;
    },
  });
  return {
    doc,
    patch: async fn => ({ ok: true, doc, value: fn(writer()) }),
    read: () => doc,
  };
}

// --- S57 結算 ---
let nowMs = 1_000_000;
const save = fakeSave();
let paidCount = 0;
const loot = createFieldLoot55({
  patch: save.patch, read: save.read, now: () => nowMs, random: () => 0,
  onPaid: () => { paidCount++; },
});

const t1 = loot.life();
ok(t1 && t1.wait === 0 && t1.number === 1, "首次生命憑證 wait=0 number=1");
const r1 = await loot.settlePilot(t1);
ok(r1.status === "paid" && r1.growth.earned === 420, "擊殺 paid，EXP +420");
ok(r1.items.length === 1 && r1.items[0].localId === "白狼毛皮", "白狼毛皮 ×1");
ok(r1.col === 0 && save.doc.player.col === 0, "S57 col=0，不進全塔錢包");
ok(save.doc.floor055_world.growth55.exp === 420
  && save.doc.floor055_world.growth55.level === 74, "成長留 floor055_world Lv.74");
ok(paidCount === 1, "onPaid 只呼叫一次");

const rDup = await loot.settlePilot(t1);
ok(rDup.status === "duplicate" && paidCount === 1, "同憑證重送 duplicate，不重發");

// 刷新：新憑證 wait 為冷卻剩餘；冷卻中結算回 cooldown。
const t2 = loot.life();
ok(t2.number === 2 && t2.wait === PILOT.respawnMs, "刷新後冷卻保留 26 秒");
const rCd = await loot.settlePilot(t2);
ok(rCd.status === "cooldown" && paidCount === 1, "冷卻中 settle 回 cooldown 不發獎");

// 真重生：推進時鐘過冷卻，再擊殺 paid。
nowMs += PILOT.respawnMs + 1;
const t3 = loot.life();
ok(t3.wait === 0 && t3.number === 2, "冷卻到，生命序號 2 可重生");
const r2 = await loot.settlePilot(t3);
ok(r2.status === "paid" && loot.growth().exp === 840, "重生再殺 paid，EXP 累計 840");

// 升級：need=4200，湊滿後 Lv.75、溢出保留。
for (let i = 0; i < 8; i++) {
  nowMs += PILOT.respawnMs + 1;
  await loot.settlePilot(loot.life());
}
ok(loot.growth().level === 75 && loot.growth().exp === 0,
  `10 隻白狼升 Lv.75（need=${need55()}）`);

// --- 每日上限（Col 路徑不變）---
ok(ECO55.dailyCap === 8800, "每日上限 8,800");
ok(dailyGrant(440, 0) === 440, "未達上限全額 440");
ok(dailyGrant(440, 8600) === 200, "接近上限只發剩餘 200");
ok(dailyGrant(440, 8800) === 0, "達上限發 0，素材照掉");

// --- S06 橋接：舊存檔遷移登記 + claimReward ---
const legacy = new Map([["floor055_world", "{}"], ["sao055-weapons-v1", "{}"]]);
const storage = { getItem: k => legacy.get(k) ?? null };
const fake = fakeSave();
const bridge = createFloor55SharedSave({
  storage,
  openSaveImpl: () => ({
    load: async () => ({ doc: fake.doc, status: "ok" }),
    patch: fake.patch,
  }),
});
await bridge.init();
ok(bridge.mode() === "shared", "S06 橋接 shared 模式");
ok(fake.doc.floor055_world.legacy55?.keys.includes("floor055_world")
  && fake.doc.floor055_world.legacy55.keys.includes("sao055-weapons-v1"),
  "舊鍵遷移登記（once）");
ok(legacy.has("floor055_world"), "舊鍵保留不刪");
await bridge.init();
ok(fake.doc._once.length === 1, "遷移只跑一次");

let grants = 0;
const c1 = await bridge.claimReward("dragon-first", () => { grants++; });
const c2 = await bridge.claimReward("dragon-first", () => { grants++; });
ok(c1.value === true && c2.value === false && grants === 1,
  "claimReward 同寫只發一次");

console.log(`\nfield-loot: ${passed} passed`);

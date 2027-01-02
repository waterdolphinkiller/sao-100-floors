/**
 * 第 55 層 — S06 共用存檔橋接（aincrad-save，A 方案試點）
 * 共用身分＋通關/獎勵領取紀錄；等級/Col/武器/素材留本層
 * （floor055_world 與既有 localStorage 鍵），不寫 player.col/player.level。
 * 舊鍵以 w.once 一次性登記遷移（舊鍵保留不刪）；一次性獎勵走 claimReward；
 * 他分頁換檔走 onReplaced 停寫＋提示重載，不把舊進度寫回。
 */
// ai_assisted: true · human_reviewed: false
import { openSave } from "../../../../shared/aincrad-save/save.js";

export const LEGACY_KEYS55 = [
  "floor055_world", "sao055-expansion-v1", "sao055-weapons-v1",
  "floor055_ext", "sao055-boss-ironlord",
];
const ONCE_NAME = "floor055-legacy-v1";

/**
 * options 可注入供 Node 測試：{ openSaveImpl, storage, onNotice, reload }
 * 回傳 { patch, read, claimReward, ready, mode }；patch/read 供 S57 使用。
 */
export function createFloor55SharedSave(options = {}) {
  const open = options.openSaveImpl || openSave;
  const storage = options.storage !== undefined ? options.storage
    : (typeof localStorage !== "undefined" ? localStorage : null);
  let session = null;
  let doc = null;
  let mode = "pending"; // pending | shared | frozen | unavailable
  let tail = Promise.resolve();

  const legacyPresent = () => {
    if (!storage) return [];
    return LEGACY_KEYS55.filter(k => {
      try { return storage.getItem(k) != null; } catch { return false; }
    });
  };

  async function init() {
    try {
      session = open({
        floor: 55,
        legacy: null,
        onReplaced: () => {
          mode = "frozen";
          options.onNotice?.("存檔已在其他分頁更新",
            "本頁已停寫，避免舊進度覆蓋；重新整理後繼續。", 6);
        },
      });
      const loaded = await session.load();
      if (!loaded?.doc && loaded?.status !== "empty") { mode = "unavailable";
        console.info("[shared-save] load 無 doc", loaded?.status, loaded?.backend, loaded?.reason);
        return api; }
      doc = loaded.doc ?? null; // empty：首次 patch 會建立主檔
      mode = "shared";
      // 舊鍵遷移登記：只記哪些舊鍵存在，內容仍由本層 localStorage 讀寫，舊鍵保留。
      const present = legacyPresent();
      const r = await session.patch(w => w.once(ONCE_NAME, () => {
        w.setWorld({ ...(w.world() ?? {}),
          legacy55: { keys: present, migratedAt: new Date().toISOString() } });
      }));
      if (r?.ok) doc = r.doc;
      else if (r?.value === "restarted" || r?.status === "restarted") {
        options.onNotice?.("偵測到重新開始的存檔",
          "第 55 層舊進度尚未帶入；本層 Col/素材仍讀本機舊鍵。", 6);
      }
    } catch (e) {
      mode = "unavailable";
      console.info("[shared-save] S06 不可用，S57 試點停用", e);
    }
    return api;
  }

  function patch(fn) {
    if (mode !== "shared" || !session) {
      return Promise.resolve({ ok: false, status: mode === "frozen" ? "replaced" : "unavailable" });
    }
    const run = tail.then(async () => {
      const r = await session.patch(fn);
      if (r?.ok) doc = r.doc;
      return r;
    });
    tail = run.catch(() => {});
    return run;
  }

  const api = {
    init,
    patch,
    read: () => doc,
    mode: () => mode,
    /** 一次性獎勵：claimReward 與發放同筆寫入，只發一次。 */
    claimReward: (id, grant) => patch(w => w.claimReward(id, grant)),
  };
  return api;
}

let kernel;
export function register(context) { kernel = context; }
export async function init(context) {
  kernel = context;
  kernel.sharedSave55 = createFloor55SharedSave({
    onNotice: (t, b, s) => kernel.toast?.(t, b, s),
  });
  await kernel.sharedSave55.init();
}

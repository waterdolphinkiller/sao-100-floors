// ai_assisted: true · human_reviewed: false
// 把已經有的共用系統接到 NPC 資料上。都是選用，樓層有自己的商店或任務時直接寫函式就好。

/** S19 商店 → goods。items：[{ id, label, about, hint }]。價格、庫存和扣款都由 S19 決定。 */
export const goodsFromShop = (shop, items) => () => items.map((item) => {
  const quote = shop.quote(item.id);
  return { ...item, price: quote.buy, sold: quote.buyReason !== null, buy: ({ txId }) => shop.buy(item.id, 1, { txId }) };
});

/**
 * S15 任務日誌 → quests。list：[{ id, title, about, remind, thanks, when }]。
 * onReward(reward, quest)：領獎成功後由樓層把獎勵放進錢包和背包，S15 保證只會成功一次。
 */
export const questsFromLog = (log, floor, list, onReward = () => {}) => (ctx) => list.flatMap((q) => {
  const state = { unknown: 'offer', active: 'active', ready: 'ready' }[log.state(floor, q.id)];
  if (!state || (state === 'offer' && q.when && !q.when(ctx))) return [];
  return [{
    ...q, state,
    accept: () => log.accept(floor, q.id),
    async finish() {
      const reward = await log.claim(floor, q.id);
      if (!reward) return { ok: false, reason: 'save_failed' };
      await onReward(reward, q);
      return { ok: true };
    },
  }];
});

/** 共用存檔的 player.cursor_color → 衛兵的 standing。讀不到時當作綠名，不冤枉人。 */
export const standingFromSave = (read) => () => {
  try { return read()?.cursor_color ?? 'Green'; } catch { return 'Green'; }
};

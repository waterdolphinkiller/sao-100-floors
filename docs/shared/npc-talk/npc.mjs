// ai_assisted: true · human_reviewed: false
// 5 類 NPC 的統一寫法，以及照著它進行的一場對話。類型依 systems/CORE_MECHANICS_SPEC.md §4 與議題 #958 的 N06。
// 這裡不碰錢包、背包、任務和存檔：樓層給函式，對話只負責問、等結果、把結果說出來。
import { createTalkView } from './talk-view.mjs';
import { localeOf, pageLimit, textIn } from './text.mjs';

/** 每一類至少要提供其中一項。其他服務誰都可以加，例如賣麵包的居民。AI 攻略夥伴屬於 N04，不在這裡。 */
export const KINDS = Object.freeze({
  merchant: ['trade'],
  smith: ['repair', 'forge'],
  informant: ['intel'],
  resident: [],
  guard: ['standing'],
});
const SERVICES = ['trade', 'repair', 'forge', 'intel'];

const WORDS = {
  next: ['繼續', 'Go on', '続ける'], leave: ['先這樣', 'Goodbye', 'またね'], answers: ['回答', 'Answers', '返答'],
  trade: ['看看貨架', 'See the wares', '品を見る'], repair: ['修理裝備', 'Repair my gear', '装備を直す'], forge: ['強化武器', 'Strengthen a weapon', '武器を鍛える'], intel: ['買情報', 'Buy information', '情報を買う'],
  back: ['看別的', 'Something else', 'ほかの用件'], yes: ['就這個', 'That one', 'これにする'], no: ['再想想', 'Let me think', '考える'],
  take: ['接下委託', 'I will do it', '引き受ける'], offer: ['委託', 'Request', '依頼'], active: ['進行中', 'In progress', '進行中'], ready: ['可以回報', 'Ready to report', '報告できる'],
  owned: ['已經有了', 'Already yours', '入手済み'], sold: ['賣完了', 'Sold out', '売り切れ'],
  more: ['還有什麼事嗎？', 'Anything else?', 'ほかに何か？'], which: ['想要哪一個？', 'Which one?', 'どれにする？'], empty: ['現在沒有能給你的。', 'I have nothing for you right now.', '今は何もない。'],
  thanks: ['收好了。', 'There you are.', 'はい、どうぞ。'], accepted: ['那就拜託你了。', 'I am counting on you.', '頼んだよ。'],
  halt: ['站住。你的名字帶著犯罪的顏色，不能再往前。', 'Halt. Your cursor carries the colour of a crime. You go no further.', '止まれ。その色のカーソルでは通せない。'],
  failed: ['剛才沒辦成，再試一次吧。', 'That did not go through. Please try again.', 'うまくいかなかった。もう一度頼む。'],
};
// S19 商店與 S15 任務日誌回報的原因，說成人聽得懂的話。沒列到的用 failed。
const REASONS = {
  not_enough_col: ['錢不夠。', 'You do not have enough Col.', 'コルが足りない。'],
  out_of_stock: ['這個賣完了。', 'That one is sold out.', '売り切れだ。'],
  bag_full: ['你的背包滿了。', 'Your bag is full.', '持ち物がいっぱいだ。'],
  not_enough_items: ['材料還不夠。', 'You are short of materials.', '素材が足りない。'],
  owned: ['這個你已經有了。', 'You already have that.', 'もう持っている。'],
  missing: ['你還不能接這件事。', 'You cannot take this on yet.', 'まだ引き受けられない。'],
  save_failed: ['存檔沒寫進去，這筆不算，東西和錢都沒動。', 'The save failed, so nothing changed hands.', '保存できなかった。取引はなかったことにしよう。'],
};

const ID = /^[a-z0-9][a-z0-9_.:-]{0,79}$/i;
const fn = (value) => typeof value === 'function';

/** 檢查一位 NPC 的資料，回傳問題清單。空陣列代表可以用。 */
export function checkNpc(npc) {
  const wrong = [];
  if (!npc || typeof npc !== 'object') return ['npc 必須是物件'];
  if (!ID.test(npc.id ?? '')) wrong.push('id 只能用英數字和 _ . : -，最長 80 字');
  if (!textIn(npc.name)) wrong.push('缺 name');
  if (!Object.hasOwn(KINDS, npc.kind)) wrong.push(`kind 必須是 ${Object.keys(KINDS).join('、')}`);
  else if (KINDS[npc.kind].length && !KINDS[npc.kind].some((s) => npc[s])) wrong.push(`${npc.kind} 至少要有 ${KINDS[npc.kind].join(' 或 ')}`);
  for (const s of SERVICES) if (npc[s] && !fn(npc[s].run) && !Array.isArray(npc[s].goods) && !fn(npc[s].goods)) wrong.push(`${s} 要有 goods 或 run`);
  if (npc.standing && !fn(npc.standing)) wrong.push('standing 必須是函式');
  const seen = new Set();
  for (const t of Array.isArray(npc.topics) ? npc.topics : []) {
    if (!t?.id || seen.has(t.id)) wrong.push(`topics 的 id 缺少或重複：${t?.id}`);
    seen.add(t?.id);
    if (!t.hidden && !textIn(t.label)) wrong.push(`topics.${t.id} 缺 label`);
  }
  return wrong;
}

/** 定義一位 NPC。寫錯在載入時就會知道，不會等到玩家走過去才壞。 */
export function defineNpc(npc) {
  const wrong = checkNpc(npc);
  if (wrong.length) throw new TypeError(`NPC ${npc?.id ?? '?'}：${wrong.join('；')}`);
  return Object.freeze({ ...npc });
}

const give = (value, ctx) => (fn(value) ? value(ctx) : value);
// 共用存檔寫 'Orange'、'Red'，樓層自己的狀態常寫小寫，兩種都收。
const wanted = (npc, ctx) => !!npc.standing && /^(orange|red)$/i.test(npc.standing(ctx) ?? '');

/** 頭上或地圖上該放什麼記號：'ready' 可回報、'quest' 有委託、服務名稱，或 null。給 S47、S50 用。 */
export function signOf(npc, ctx = {}) {
  if (wanted(npc, ctx)) return null;
  const quests = give(npc.quests, ctx) ?? [];
  if (quests.some((q) => q.state === 'ready')) return 'ready';
  if (quests.some((q) => q.state === 'offer')) return 'quest';
  return SERVICES.find((s) => npc[s]) ?? null;
}

/**
 * locale()   目前語言，'zh-Hant'、'en'、'ja' 都可以。
 * context()  每次開口時取得的樓層狀態，會傳給 NPC 資料裡的每個函式。
 * shell      S42 connectShell() 的回傳值，沒有就不傳。那邊接得起來的人交給那邊說。
 * view       傳給 createTalkView 的其他設定，例如 { exclusive, layout, id }。
 * onOpen(npc)、onClose(npc, reason)  樓層在這裡停下角色、放開輸入、轉頭。
 * onWanted(npc)  衛兵認出橘名或紅名玩家。
 * createView     換掉整個畫面時才用，要有和 createTalkView 一樣的方法。
 */
export function createNpcTalk({ locale = () => 'zh', context = () => ({}), shell = null, view: viewOptions = {}, words = {}, onOpen = () => {}, onClose = () => {}, onWanted = () => {}, onError = (error) => console.error('[npc-talk]', error), createView = createTalkView } = {}) {
  const dictionary = { ...WORDS, ...words };
  const tr = (value) => textIn(value, locale());
  const w = (name) => tr(dictionary[name]);
  let npc = null, ctx = {}, visit = 0, watch = 0, redraw = null;
  const view = createView({
    ...viewOptions,
    words: () => ({ next: w('next'), leave: w('leave'), answers: w('answers') }),
    onEnd(reason) {
      const was = npc;
      clearInterval(watch);
      visit++;
      npc = redraw = null;
      shell?.busy?.(false);
      onClose(was, reason);
    },
  });
  const speaker = () => ({ name: tr(npc.name), role: tr(npc.role), face: give(npc.face, ctx) });
  const col = (n) => `${Number(n).toLocaleString('en-US')} Col`;

  // 台詞：一段文字，或 { lines: [好幾段] }。
  const spoken = (value) => {
    const v = give(value, ctx);
    return (v && !Array.isArray(v) && Array.isArray(v.lines) ? v.lines : [v]).map(tr).filter(Boolean);
  };
  function show(lines, list, brief = false) {
    redraw = () => show(lines, list, true);
    view.say(speaker(), lines().length ? lines() : [w('more')], list(), { limit: pageLimit(locale()), brief });
  }

  // 等樓層把事情做完。等待時不收第二次選擇；人已經走了就不再接話。
  async function settle(work) {
    const mine = visit;
    view.held = true;
    let result;
    try { result = await work(); } catch (error) { onError(error); result = { ok: false, reason: 'failed' }; }
    if (mine !== visit) return [false, result];
    view.held = false;
    return [true, result];
  }
  const why = (result) => tr(result?.say ?? REASONS[result?.reason] ?? (result?.missing ? REASONS.missing : dictionary.failed));

  // ---- 選單 ----
  const answer = (text, act, more = {}) => ({ text: tr(text), act, ...more, hint: tr(more.hint) });
  function menu() {
    const quests = (give(npc.quests, ctx) ?? []).filter((q) => ['ready', 'offer', 'active'].includes(q.state));
    const order = { ready: 0, offer: 1, active: 3 };
    const rows = [
      ...quests.map((q) => [order[q.state], answer(q.title, () => quest(q), { hint: dictionary[q.state], primary: q.state === 'ready' })]),
      ...SERVICES.filter((s) => npc[s] && give(npc[s].when ?? true, ctx)).map((s) => [2, answer(npc[s].label ?? dictionary[s], () => service(npc[s]), { hint: npc[s].hint })]),
      ...topics().map((t) => [4, answer(t.label, () => topic(t), { hint: give(t.hint, ctx), disabled: give(t.disabled, ctx) })]),
    ];
    return rows.sort((a, b) => a[0] - b[0]).map((r) => r[1]);
  }
  const all = () => give(npc.topics, ctx) ?? [];
  const topics = () => all().filter((t) => !t.hidden && give(t.when ?? true, ctx));
  const home = (lines = () => [w('more')]) => show(lines, menu);
  const backTo = (act = () => home()) => answer(dictionary.back, act, { quiet: true });

  // ---- 話題：可以有自己的回答，用 to 接到下一段 ----
  async function topic(t) {
    let result;
    if (t.run) {
      const [here, r] = await settle(() => t.run(ctx));
      if (!here) return;
      result = r;
      if (result === false || result?.ok === false) return home(() => [why(result)]);
    }
    const lines = () => spoken(result?.say ?? (typeof result === 'string' || Array.isArray(result) ? result : t.say));
    if (t.leave || result?.close) { if (!lines().length) return view.close('done'); return show(lines, () => []); }
    const to = t.to && all().find((x) => x.id === t.to);
    if (!lines().length) return to ? topic(to) : home();
    if (t.choices) return show(lines, () => t.choices.filter((c) => give(c.when ?? true, ctx)).map((c) => answer(c.label, () => topic(c), { hint: give(c.hint, ctx), disabled: give(c.disabled, ctx) })));
    if (to) return show(lines, () => [answer(dictionary.next, () => topic(to), { quiet: true, primary: true })]);
    home(lines);
  }

  // ---- 服務：樓層自己的面板（run），或在對話裡直接買（goods）----
  function service(s) {
    if (!s.run) return shelf(s);
    const mine = ctx, done = s.run;
    // 先收起對話再開面板，兩邊才不會搶鍵盤。
    view.close('service');
    Promise.resolve().then(() => done(mine)).catch(onError);
  }
  function shelf(s, lines = () => spoken(s.say ?? dictionary.which)) {
    const goods = () => give(s.goods, ctx) ?? [];
    if (!goods().length) return home(() => spoken(s.none ?? dictionary.empty));
    show(lines, () => [...goods().map((g) => {
      const owned = give(g.owned, ctx), sold = give(g.sold, ctx), price = give(g.price, ctx);
      return answer(g.label, () => confirm(s, g), { disabled: owned || sold, hint: owned ? dictionary.owned : sold ? dictionary.sold : [price == null ? '' : col(price), tr(give(g.hint, ctx))].filter(Boolean).join(' · ') });
    }), backTo()]);
  }
  function confirm(s, g) {
    const price = give(g.price, ctx);
    const ask = () => [...spoken(g.about), tr([`「${textIn(g.label, 'zh')}」${price == null ? '' : `，${col(price)}`}。要嗎？`, `${textIn(g.label, 'en')}${price == null ? '' : ` for ${col(price)}`}. Will you take it?`, `「${textIn(g.label, 'ja')}」${price == null ? '' : `、${col(price)}`}。買う？`])];
    // 同一次確認只有一個編號，重送不會扣兩次錢。
    const txId = `${npc.id}:${g.id}:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
    show(ask, () => [answer(dictionary.yes, async () => {
      const [here, result] = await settle(() => g.buy({ ...ctx, txId }));
      if (!here) return;
      const ok = result !== false && result?.ok !== false;
      shelf(s, () => (ok ? spoken(result?.say ?? g.thanks ?? dictionary.thanks) : [why(result)]));
    }, { primary: true }), answer(dictionary.no, () => shelf(s), { quiet: true })]);
  }

  // ---- 委託 ----
  function quest(q) {
    if (q.state === 'active') return home(() => spoken(q.remind ?? q.about ?? dictionary.more));
    const ready = q.state === 'ready', act = ready ? q.finish : q.accept;
    const go = async () => {
      const [here, result] = await settle(() => act(ctx));
      if (!here) return;
      // S15 的 claim() 沒領到時回傳 null。
      const ok = result !== false && result !== null && result?.ok !== false;
      home(() => (ok ? spoken(result?.say ?? (ready ? q.thanks ?? dictionary.thanks : q.accepted ?? dictionary.accepted)) : [why(result)]));
    };
    if (ready) return go();
    show(() => spoken(q.about ?? q.title), () => [answer(dictionary.take, go, { primary: true }), answer(dictionary.no, () => home(), { quiet: true })]);
  }

  return {
    view,
    get npc() { return npc; },
    get isOpen() { return view.open; },
    /**
     * 開始說話。回傳 'open'、'shell'（交給 The Seed 外殼）或 false。
     * distance()：玩家離他幾公尺；超過 leash 就自然結束，世界照常進行的樓層用。
     */
    open(target, { distance, leash = 7.5 } = {}) {
      if (view.open) view.close('switch');
      if (shell?.meet?.(target.id)) return 'shell';
      npc = target;
      ctx = context(npc) ?? {};
      const mine = ++visit;
      shell?.busy?.(true);
      onOpen(npc);
      if (mine !== visit) return false;
      if (wanted(npc, ctx)) {
        show(() => spoken(npc.halt ?? dictionary.halt), () => []);
        onWanted(npc);
      } else home(() => spoken(npc.greet ?? dictionary.more));
      if (distance) watch = setInterval(() => { if (distance() > leash) view.close('away'); }, 200);
      return 'open';
    },
    /** 路過時說一句，不開對話。 */
    bark(target, text = target.bark) {
      const said = tr(give(text, context(target) ?? {}));
      view.bark({ name: tr(target.name) }, said, { locale: locale() });
    },
    sign: (target) => signOf(target, context(target) ?? {}),
    /** 換語言後重畫目前這一頁。 */
    refresh() { if (view.open) redraw?.(); },
    close: (reason) => view.close(reason),
    dispose() { clearInterval(watch); view.dispose(); },
  };
}

export { localeOf, textIn };

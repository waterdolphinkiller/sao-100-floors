<!-- ai_assisted: true · human_reviewed: false -->
# N06 共用 NPC 協議與對話

任何有 NPC 的樓層都能接。樓層寫「這個人是誰、能做什麼」，共用模組負責開關對話、分頁、按鍵、觸控、焦點、三種語言與兩款外觀。

五類 NPC 依 [核心規範 §4](../../../systems/CORE_MECHANICS_SPEC.md) 與 [議題 #958](https://github.com/waterdolphinkiller/sao-100-floors/issues/958) 的 N06。外觀是 S54 的 [`talk.css`](../ui-skin/README.md#npc-對話)。對話流程來自第 15 層（`Lun8211`）的 `talk-view.js`，再補上第 43 層的焦點與防連按。

演練頁：`/shared/npc-talk/test-gym.html`

## 選哪一層接

| 樓層現況 | 用法 |
| --- | --- |
| 還沒有對話，或想照五類重寫 | `npc.mjs`：寫 NPC 資料，其餘都交給共用 |
| 已經有自己的劇本和任務，只想換掉對話框 | `talk-view.mjs`：只接畫面與操作，劇本不動 |
| 對話框已經套了 `talk.css`，運作良好 | 可以不換。#958 的 V4 保留決議前已上線的自製版 |

沒有 NPC 的樓層不用接。

## 從零接入

```js
import { createNpcTalk, defineNpc } from '../../shared/npc-talk/npc.mjs';

const guard = defineNpc({
  id: 'npc-f061-gate', kind: 'guard',
  name: ['羅德里克', 'Roderick'], role: ['西門衛兵', 'West gate guard'],
  standing: () => save.player.cursor_color,
  greet: ['出了這道門，就看你自己了。', 'Past this gate you look after yourself.'],
  topics: [{ id: 'road', label: ['最近的路況？', 'How is the road?'], say: ['吊橋斷了兩塊板。', 'Two planks are gone.'] }],
});

const talk = createNpcTalk({
  locale: () => lang,
  onOpen: (npc) => { input.reset('talk'); faceEachOther(npc); },
  onClose: () => {},
});
// 走近按互動鍵時。distance 選填：走遠了自然結束。
talk.open(guard, { distance: () => player.distanceTo(guardModel) });
```

樣式會自己載入。樓層有接 S54 就跟著換款，沒有接也看得到、點得到。

## 五類 NPC

| `kind` | 至少要有 | 內容 |
| --- | --- | --- |
| `merchant` 商人 | `trade` | 買賣 |
| `smith` 鐵匠、裁縫 | `repair` 或 `forge` | 修理、強化 |
| `informant` 情報商 | `intel` | 測繪圖、首領弱點、線索 |
| `resident` 居民 | 無 | 閒聊、委託 |
| `guard` 衛兵 | `standing(ctx)` | 回傳 `Green`、`Orange`、`Red`。橘名和紅名只聽到警告，並呼叫 `onWanted` |

這是最低要求，不是限制。旅店老闆娘可以是 `resident` 再加 `trade`，`role` 也可以寫任何職業。AI 攻略夥伴屬於 N04。

每個人都能用的欄位：

| 欄位 | 說明 |
| --- | --- |
| `id`、`name`、`role`、`face` | `face` 是頭像網址，只在底部橫幅顯示 |
| `greet`、`bark` | 開口第一句、路過時的一句（`talk.bark(npc)`） |
| `topics` | `{ id, label, hint, when, disabled, say, run, choices, to, hidden, leave }`。`choices` 是這段話的回答，`to` 接到另一個話題，`hidden` 的只能由 `to` 走到 |
| `quests` | `{ id, title, state, about, accept, finish, remind, accepted, thanks }`，`state` 是 `offer`、`active` 或 `ready` |
| 服務 | `{ goods }` 在對話裡直接買，`{ run }` 先收起對話再開樓層自己的面板。都可以加 `label`、`hint`、`when` |
| `goods` 的每一項 | `{ id, label, price, hint, about, owned, sold, buy, thanks }` |

- **文字**可以是 `'字串'`、`['中文', 'English', '日本語']` 或 `{ zh, en, ja }`。缺的語言會用別的補，不會出現 `undefined`。好幾段話寫成 `{ lines: [...] }`。
- **內容會變的欄位**都可以寫成函式，參數是 `context()` 的回傳值。
- **`buy`、`accept`、`finish`、`run`** 可以是非同步。回傳 `{ ok: false, reason }` 代表沒辦成，`not_enough_col`、`out_of_stock`、`bag_full`、`save_failed` 等會說成一般的話。等待時不收第二次選擇。`buy` 收到的 `txId` 每次確認一個，直接交給存檔就不會重複扣款。
- **寫錯會在載入時報錯**，也可以在測試裡用 `checkNpc(npc)` 拿到問題清單。

這個模組不碰錢包、背包、任務和存檔，全部由樓層給的函式處理。

## 接上其他共用系統

| 系統 | 接法 |
| --- | --- |
| S19 商店 | `trade: { goods: goodsFromShop(shop, [{ id: 'bread', label: '黑麵包' }]) }` |
| S15 任務日誌 | `quests: questsFromLog(log, 43, [{ id, title, about }], (reward) => 發獎)`，獎勵只發一次 |
| S06 共用存檔 | `standing: standingFromSave(() => save.player)` |
| S08 鍵鼠與觸控 | `active: () => !talk.isOpen`，`onOpen` 呼叫 `input.reset('talk')`。觸控鍵在對話中自動收起 |
| S14 互動目標 | `blocked: () => talk.isOpen` |
| S42 The Seed | `createNpcTalk({ shell })`，那邊接得起來的人交給那邊，其餘用本層的話 |
| S47、S50 記號 | `signOf(npc, ctx)` 回傳 `ready`、`quest`、服務名稱或 `null` |

前兩列和存檔的函式在 `adapters.mjs`。

## 只換對話框

```js
import { createTalkView } from '../../shared/npc-talk/talk-view.mjs';

const view = createTalkView({ exclusive: true, words: () => ({ next: '繼續', leave: '知道了', answers: '回答' }), onEnd: () => canvas.focus() });
view.say({ name: '塔莉亞', role: '汲水人' }, '水位又退了。', [
  { text: '我去看看', hint: '委託', act: () => { view.close(); accept(); } },
]);
```

- `exclusive: true`：說話時鍵盤全部歸對話，點畫面任何地方都能繼續。角色會停下來的樓層用。世界照常進行的樓層不要開，走動鍵才會照常。
- 回答做完事要自己接下一句 `say()` 或 `close()`。沒有標 `leave: true` 的回答時，會自動補一個離開。
- `layout`：`subtitle` 字幕、`panel` 底部橫幅、`auto` 有頭像時用橫幅。玩家換設定時直接改 `view.layout`。

## 操作

| 輸入 | 動作 |
| --- | --- |
| E、F、Enter、空白鍵 | 繼續，或選目前的回答 |
| 上下方向鍵、Tab | 換回答 |
| 1–9 | 直接選，和全息款上的編號一致 |
| Esc、離開按鈕 | 隨時結束，每一頁都有 |
| 點台詞 | 繼續 |

- 剛換頁的 0.4 秒內不收回答，按住不放也不算，連按翻頁的人不會誤選。
- 玩家正在輸入框打字、輸入法選字、開著選單視窗，或按的是 F1–F12 與 Ctrl、Alt 組合鍵時，對話不攔按鍵。S42 的 F6 照常可用。
- 開口時焦點移到回答，結束後還給原本的畫布。玩家正在打字時不搶焦點。

## 測試

```
node --test docs/shared/npc-talk/tests/*.test.mjs
```

改到畫面或按鍵時，在演練頁各試一次：兩款外觀、三種語言、手機直向與橫向、紅名找衛兵、存檔失敗、聊天欄打字。

---
ai_assisted: true
human_reviewed: false
---

# N02 共用首領戰鬥與結算

對應 [#958 N02](https://github.com/waterdolphinkiller/sao-100-floors/issues/958)。第 61 層漣漪蜻王從原王房入口使用。現有招式、傷害、王的 3D 登場、環形血量與碎裂演出均由樓層負責。

## 開啟與復測

```sh
python -m http.server 8000 --directory docs
node --test "docs/shared/boss-encounter/tests/*.test.mjs" docs/demos/floor-015/boss-settlement.test.mjs docs/demos/floor-061/tests/n02-rewards.test.mjs
```

- `/demos/floor-061/` 從右下選單的「系統外觀」切換並記住本層的 S54 皮膚，再前往迷宮區、進入王房並開始戰鬥。全息投影為預設，`?skin=white` 可暫時預覽白色浮列，舊網址 `?bossSkin=white` 仍可使用。
- `/demos/floor-015/boss.html` 開啟第 15 層原 Boss 廳。白色浮列與全息投影跟隨 S54，可用 `?skin=white` 或 `?skin=holo` 預覽。
- `/shared/boss-encounter/test-gym.html` 可以演練登場、受擊、破條、轉階、擊破、結算窗、寫入失敗及重複提交結算。它使用隔離的記憶體存檔，測試獎勵只做交易驗證。

## UI 與層主接入

任何有首領的樓層都能接，不限樓層、血條數、階段數或隊伍人數。血條、結算、韌性、彈反、推離和尾刀各自獨立，可以只接需要的部分。沒有接 S54 的樓層也有預設配色。樓層的全域元素樣式（`header`、`button`、`small` 等）不會影響血條和結算窗。

```html
<link rel="stylesheet" href="../../shared/boss-encounter/boss-hud.css">
<div id="boss-bar" style="position:fixed;top:1rem;left:50%;transform:translateX(-50%);z-index:5"></div>
```

```js
import { createBossEncounter } from '../../shared/boss-encounter/encounter.mjs';
import { mountBossHud } from '../../shared/boss-encounter/boss-hud.mjs';

const fight = createBossEncounter({ max: 42000, bars: 4, phases: ['試探', '狂暴'] });
const hud = mountBossHud(document.getElementById('boss-bar'), { name: '首領名稱', locale: 'zh' });
hud.render(fight.reset());
hud.setVisible(true);                            // 進場
hud.render(fight.set(hp, { phase }));            // 血量或階段改變時，可每幀呼叫
hud.setVisible(false);                           // 擊破或離場
hud.dispose();                                   // 卸載
```

- 只有一條血時不顯示 `×N`，剩兩成才轉紅。只有一個階段時只顯示階段名稱，名稱留空就不顯示。
- 每段生命各有一條，正在打的最粗，排在最上面，打完留下空槽。`×N` 是剩餘段數。血條沒有底板，只有上下細線和兩端淡出的暗帶，蓋住的畫面較少。用文字和數量保留色弱／減少動態時的讀法。
- 動效都只播一次，播完即清掉，沒有常駐動畫。只動位移、縮放、裁切與透明度。減少動態時全部略過，數值直接更新。
  - 登場：先畫框線，再掃出名字，血條由上往下注滿。
  - 受擊：血量先下切，白色殘影停約 170 ms 再追上，看得出這一下打掉多少。
  - 破條：那一條碎成 18 片往下掉。
  - 轉階：框線重畫、換上新標籤，血條下方短暫顯示招式改變的提示。
  - 擊破：整塊碎成 40 片往上飄，血條淡出。
- 樓層自己已有轉階提示時傳 `alert: false`。場景演出已經先填好前幾條時傳 `prefilled: 條數`，登場就不會再把那幾條從零注滿。第 61 層兩項都有用。
- `createBossEncounter({ max, bars, phases })` 消費戰鬥端的生命與階段，不重新裁定傷害。第 61 層普通／困難的轉階界線由原戰鬥邏輯送入。重開用 `reset()`，換場時隱藏既有標題區。掛載後用 `mountBossHud(parent, { name, locale, alert, prefilled })` 顯示狀態快照，卸載時用 `dispose()`。
- 顏色與全息外框沿用 S54 的 `--us-*` 介面變數，在設定切換後跟著頁面更新。第 61 層使用湖青作為識別色，血量危急由暖紅、剩餘段數和文字共同表示。啟用系統減少動態或在 `body` 設定 `class="still"` 時，HUD 快照仍即時更新，播放中的殘影、階段動效及碎片會取消。

## 共用結算窗與換皮

結算窗使用原生 `<dialog>`，開啟時鎖住背景焦點，關閉時瀏覽器還原焦點。每層提供實際參戰成員、需要的統計、可用操作與存檔回執。名單可空、單人或多人。沒有資料的區塊會收起，有首通紀錄但沒有新增物品時只顯示文字回執。

在樓層頁面載入 `ui-skin/skin.css`、`ui-skin/holo.css` 和 `boss-encounter/boss-results.css`，再準備 `<dialog id="boss-result"></dialog>`。S54 設定頁已接好的樓層沿用原有皮膚選擇。以下把顯示、交易與操作接到樓層既有程式。

兩款皮膚的順序相同：標題、統計、隊伍、最後一擊、獎勵、按鈕，約 1.5 秒內依序亮出。點一下或按任意鍵會直接顯示全部。回執在確定發放時逐項亮出，等待、失敗和已領取使用靜態文字。矮螢幕放不下時按鈕固定在底部。系統減少動態與 `body.still` 都會略過入場及回執動效，內容和操作會立即顯示。第 61 層的彩窗保留自己的進場與隊伍排版，同樣遵守減少動態偏好。

```js
import { createBossResults } from '../../shared/boss-encounter/boss-results.mjs';

const results = createBossResults({
  dialog: document.getElementById('boss-result'),
  onAction: handleFightResult, // 由樓層處理重戰、離開或重試
  dismissAction: 'leave',     // 選填，Esc 可觸發對應操作
});

results.show({
  lang: 'zh', floor: 15, boss: '斷潮重螯・克萊斯', outcome: 'victory',
  participants: [{ id: 'hero', name: '桐人' }, { id: 'ally', name: '細劍隊友' }],
  winner: { attackerId: 'hero', playerControlled: true },
  stats: [{ label: '用時', value: '03:12' }],
  receipt: { status: 'pending' },
  actions: [{ id: 'again', label: '再打一次', primary: true }, { id: 'leave', label: '離開' }],
});

// 只在原交易成功且本次確實發放後更新。已領過送 { status: 'claimed' }。
results.receipt({ status: 'committed', items: [{ name: '碎潮曲刃', qty: 1 }], unlockedFloor: 16 });
// 退場或換場呼叫 hide()，卸載時呼叫 dispose()。
```

回執可為 `pending`、`committed`、`claimed`、`failed`、`unavailable`、`replaced` 或 `practice`，也可省略整個區塊。交易可以安全重試時才傳 `{ status: 'failed', retry: true }`。`createBossResults` 顯示回執和發出按鍵事件，寫入權仍在原本的存檔模組。為防場景重開後遲到的回執覆蓋新結果，呼叫方按本次戰鬥識別更新。

層主僅需改配色時，可在自己的對話框上設定 `--boss-result-accent`、`--boss-result-paper`、`--boss-result-ink`、`--boss-result-muted`、`--boss-result-line` 或 `--boss-result-radius`。自訂排版可傳 `theme: { render(dialog, view) }`，接收同一份姓名、統計與獎勵資料，標題用 `h2`，按鈕用 `data-boss-action`，首個焦點用 `data-boss-primary`。回執放在 `data-boss-receipt` 裡，提供 `data-boss-receipt-status`、`data-boss-receipt-items` 和選用的重試按鈕。共用渲染器更新回執容器的 `data-state`，主題可用此屬性顯示不同狀態。第 61 層的 `fightend.js` 是保留原圖框、角色窗與入場動畫的完整換皮範例。

## 戰鬥接入

- `createBossPoise({ limit, growth, recovery })` 接受有效命中累積。戰鬥端在安全時機呼叫 `break()`，觸發當層失衡演出。階段切換清空當前累積，重戰恢復初始門檻。
- `createBossParry({ window, cooldown })` 用戰鬥時鐘的半開區間判定一次合格且面向的命中。第 61 層使用 G／觸控「彈反」，生效 0.16 秒，冷卻 0.85 秒。可彈的是雙爪重拍、衝咬、掌中星團與潮汐重壓的直接接觸。其他判定沿用原來的閃避與站位。
- `resolveBodyPush()` 輸出每秒水平推離速度。正中心重疊時沿王的朝向出力。`stepBossMovement()` 分小步交碰撞條件確認，堵住時嘗試沿軸滑動。第 61 層用王房牆、柱、碎石與王身的碰撞資料約束普通移動、閃避和受擊推離。
- `bossLastAttack()` 記下讓正血量變成零的實際命中者，當刻操作的角色屬於玩家，其餘角色屬於 AI。切人、繪製碎裂與打開結果窗不再改判尾刀。

## 結算與 The Seed 接點

`settleBossVictory(save, { bossId, defeated, winner, award, awardLastAttack })` 用 S06 的 `claimReward` 在同一筆交易記錄首通、下一層解鎖與獎勵。S06 依樓層分隔 `boss.<bossId>` 和 `boss-la.<bossId>`。一次提交兩筆領取時，只要任何發放拋錯或回傳 `false`，整筆回滾。兩種獎勵都已領取時不寫入新版本。S06 的既有 `cleared_bosses` 保留樓層陣列契約，個別 Boss 的重複防護讀 `reward_claims`。

第 61 層沿用 `boss-floor-061`。首通發放三片漣漪膜翅片並解鎖第 62 層，玩家尾刀另發放一把湖光。AI 尾刀能完成首通，之後玩家可重戰取得湖光。瀏覽器寫入成功才在原結算窗確認，寫入失敗時可重試。原有 `?bot` 錄影入口只演練。已持有湖光的存檔保留原物品與耐久。

[The Seed #28 的交易分工](https://github.com/waterdolphinkiller/the-seed/issues/28#issuecomment-8247705836)仍在上游追蹤，第 61 層使用本地 S06。

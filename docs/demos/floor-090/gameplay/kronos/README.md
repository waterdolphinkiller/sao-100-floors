---
ai_assisted: true
ai_role: "依 boss-kronos-mechanics.md（r2）實作戰鬥狀態機、測試與本說明"
human_curator: "@iotya"
human_reviewed: false
---

# 克羅諾斯巨像戰鬥（純邏輯模組）

給層主 @tommykm：這裡只有戰鬥規則，沒有模型、聲音、UI。它依 [`boss-kronos-mechanics.md`](../../../../../floors/floor-090/proposals/boss-kronos-mechanics.md)（r2）寫成。提案的大方向你已在 #782 同意，數值都放在 `constants.js`，方便改。你的檔案一個字都沒動，也還沒接進場景。

模組零相依，不碰 Three、DOM、存檔。你每幀給它時間差、玩家位置和玩家動作，它回傳巨像狀態和這一幀發生的事件。

## 怎麼接

以下接在你的 `main.js`。`elapsed`、`dt`、`controller`、`slotRegistry` 都是裡面現有的名字；`gearHalo` 是還沒進場景的背齒輪模型（`DEVLOG.md` 的 `f090_boss_back_gear_halo.glb`）；`dealDamage`、`playGearClick`、`openStarStair` 代表你之後要寫的函式。

```js
// 檔頭
import { createKronosFight } from './gameplay/kronos/index.js';

// initFloor090World() 裡，「7. 主渲染迴圈」之前
const CAIRN = { x: 0, z: -505 };                       // starlight-blade-cairn 的中心
const bossGroup = slotRegistry.getSlotGroups().get('boss-hundred-blade-pilgrim');
const outer = gearHalo.getObjectByName('GearRing_Outer');
const inner = gearHalo.getObjectByName('GearRing_Inner');
const RAD = Math.PI / 180;
const actions = [];                                    // 按鍵處理把動作推進來，例如 { type: 'insert_start', playerId: 'me' }
let fight = null;

// animate() 裡，controller.update(dt, elapsed) 之後
const p = controller.getPlayerPos();
const me = { id: 'me', x: p.x - CAIRN.x, z: p.z - CAIRN.z, alive: true, threat: 1 };
if (!fight) {
  if (Math.hypot(me.x, me.z) < 40) {                   // 走進劍塚就開戰
    fight = createKronosFight({ rng: Math.random });
    fight.start({ megaT: elapsed, players: [me] });
  }
} else {
  const { state, events } = fight.step(dt, { players: [me], actions: actions.splice(0) });
  bossGroup.position.x = CAIRN.x + state.boss.x;
  bossGroup.position.z = CAIRN.z + state.boss.z;
  bossGroup.rotation.y = Math.atan2(state.boss.fx, state.boss.fz);
  outer.rotation.z = state.gear.outerDeg * RAD;        // 轉錯邊就加負號，見下方「未驗證」
  inner.rotation.z = state.gear.innerDeg * RAD;
  for (const e of events) {
    if (e.type === 'tick' || e.type === 'ratchet') playGearClick(e);
    if (e.type === 'strike') for (const h of e.hits) if (h.inside.includes('me')) dealDamage(h);
    if (e.type === 'finale_align') openStarStair();
  }
}
```

四件要注意的事：

- `start({ megaT })` 一定要給 `elapsed`，之後每幀給同一個 `dt`。這樣巨像的整點和 `ceiling-megaclock.js` 的 `floor(elapsed / 12)` 是同一個時鐘，38 Hz 心跳不必另外對時。
- 你在 #782 建議用 `clockState.phaseProgress` 當時間基準。它是從同一個 `elapsed` 算出來的，所以開戰時給 `elapsed`、之後給同一個 `dt`，兩邊就是同一個相位。做頓幀時，讓 `elapsed` 和傳給 `step` 的 `dt` 一起停，就不會脫拍。可以用 `state.megaT % 12` 對 `clockState.phaseProgress * 12` 檢查。
- 開戰那一幀不要再呼叫 `step`，否則會快一幀。
- 重打就丟掉舊的 `fight`，重新 `createKronosFight`。團滅時模組只發一次 `no_targets`，要不要重置由場景決定。

## 輸出對到你的哪個零件

| 輸出 | 對到 |
|---|---|
| `boss.x/z`、`boss.fx/fz` | 巨像本體。劍塚局部座標：世界座標＝`(x, 24, z − 505)` |
| `boss.state`、`boss.stateT`、`boss.move.id` | 動畫選段（提案 §6 的 10 段） |
| `gear.outerDeg`、`innerDeg` | `GearRing_Outer`、`GearRing_Inner`。`outerDeg` 是黃銅零點齒離正上方的角度 |
| `gear.outerRate`、`innerRate` | 擒縱聲音高、齒輪火花 |
| `gear.hush` | 擒縱聲停、只留嘶聲 |
| `gear.slotOpen` | 背部六角插槽護蓋 |
| `gear.brokenTeeth` | 要隱藏的齒號（0 是零點齒，不會斷） |
| `telegraph.shapes`、`impactAt` | 地面預告。命中前 0.40 秒鎖定，之前每幀更新 |
| `swords[].id`、`state` | 你預告的 `setCalibrationSwordPulled(index, pulled)`：`id` 就是 `0..23` 的索引，`state` 不是 `ring` 就傳 `true` |
| `swords[].slot` | 劍環。`slot` 就是 `outskirts-and-boss.js` 建 `cairnSwordsA/B` 時的 `i`（`i % 3 === 0` 的在 B） |
| `tick`、`ratchet` | 每一聲擒縱、棘爪。`tooth` 是齒號，`rate` 是外輪當下轉速 |
| `strike.hits[]` | `inside` 是站在形狀裡的人，`dmgPct` 是最大 HP 百分比的範圍，`flags` 標明重損盾、可彈反、武器耗損 ×2、擊退、可盾擋 |
| `seized_*`、`backlash`、`full_swing_release` | 停擺、斷齒失衡、十二響全擺 |
| `finale_align` | 終局：零點齒對正，心跳同時落下 |

模組不管閃避無敵幀、格擋、減傷、耐久、玩家血量。`strike` 只說誰站在裡面，扣多少由場景決定。

`step` 也會回傳 `rejected`：格式錯誤的動作，以及撿劍、放劍做不到時的原因。`bar_break.bar` 是剛打空的那一條，從 10 數到 1。

## 玩家動作

`damage {amount}`、`parry`、`pull_start {swordId}`、`pull_cancel`、`drop_sword`、`pickup {swordId}`、`insert_start`、`insert_cancel`，都要帶 `playerId`。

- 拔劍：站在劍 2.0 m 內 1.0 秒，位移超過 0.5 m 就取消。一人一柄：拔劍途中送 `pickup` 會被退回，原因是 `busy`。
- 插劍：站在巨像背後，離咬合點（背後 1.2 m）2.5 m 內，按住 0.8 秒。放開送 `insert_cancel`。
- 失敗原因在 `pull_fail.reason`、`insert_fail.reason`，可以直接對應提示文字。

## 要調的數值

```js
createKronosFight({ rng, constants: { SEIZE_S: 3.0, MOVES: { half_drop: { tail: 1.2 } } } });
```

| 想改的事 | 常數 |
|---|---|
| 停擺多久、傷害倍率 | `SEIZE_S`、`SEIZE_DMG_MULT` |
| 反噬多久、傷害倍率、一次斷幾齒 | `BACKLASH_S`、`BACKLASH_DMG_MULT`、`TEETH_PER_BACKLASH` |
| 最多要湊幾柄劍 | `JAMS_MAX` |
| 哪幾柄可拔 | `SWORD_SLOTS`（格號） |
| 各招前搖、傷害、範圍 | `MOVES` |

覆寫會先檢查，衝突時 `createKronosFight` 回傳 `{ ok: false, reason: 'bad_constants' }`。會被擋下的例子：前搖低於 0.95 秒、上發條轉的不是整圈、常數名稱拼錯、追拍倍率 `RESYNC_MULT` 不大於 1、時間長度或血量是 0。

看時間軸：

```
node docs/demos/floor-090/gameplay/kronos/timeline.mjs --phase 2 --seconds 48 --jam 5.8
```

## 目前採用的做法

提案 §7 的八題你已在 #782 同意，細節交給我們定。這個模組現在是這樣：

- 24 柄刻度劍的位置寫在 `SWORD_SLOTS`，拆黃銅鍔環時照這幾格取。
- 保留「空拍」：卡在絞刃硬直會吃掉下一次半拍落斧。試玩後覺得太賺，就把 `SEIZE_S` 改成 3.0。
- P3 上發條的 12 秒，巨像不出別的招。
- P3 巨像只在第一次上發條前走回中央，之後站在哪裡就在哪裡上發條。

只剩一題要你定：插劍用哪個鍵？`E` 在 `landmark-inspect.js`（探索）與 `player-controller.js`（飛行上升）已有用途。

## 測過與沒測過

- 測過：`node --test "docs/demos/floor-090/tests/*.test.mjs"`。包含固定種子的隨機整場模擬，以及兩種打法的腳本：看齒輪的隊伍通關且沒吃到落斧；照鐘聲閃的隊伍在 P2 第一記半拍就挨斧。
- 未驗證：還沒在瀏覽器或你的場景裡跑過。`GearRing_*` 的旋轉軸與正負號，要等模型進來才能核對；上面的範例假設模型正面朝 +Z、齒輪繞自己的 Z 軸轉。手感與難度沒有真人試玩。
- 存讀檔：`restore()` 會逐欄檢查，缺欄位或型別不對就回 `bad_snapshot`，原本的戰鬥不變。`snapshot()` 不含亂數狀態。要重現同一場，還原後先把同種子的 `rng` 空轉 `rngDraws` 次。

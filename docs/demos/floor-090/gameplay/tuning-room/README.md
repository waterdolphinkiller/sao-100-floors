---
ai_assisted: true
ai_role: "依 quest-npc-puzzle.md §3 實作解謎規則、測試與本說明"
human_curator: "@iotya"
human_reviewed: false
---

# 零度調音室解謎（純邏輯模組）

給層主 @tommykm：這是 [`quest-npc-puzzle.md`](../../../../../floors/floor-090/proposals/quest-npc-puzzle.md) §3 的規則，沒有模型、聲音、UI。解法從「三柱同相疊加」改成「反相抵消」，你已在 #782 同意。你的檔案沒有改，也還沒接進場景。

**玩法**：心跳傳到夾層後，在第 2.0 秒敲 114 Hz、第 4.0 秒敲 76 Hz、第 6.0 秒敲 38 Hz（各容許前後 0.25 秒），再安靜 4 秒就解開。敲錯就等下一聲心跳，不扣血，不會鎖死。

## 怎麼接

以下接在你的 `main.js`。`elapsed` 是現有的變數；`nearestPillar`、`frostFall`、`wearWeapon`、`popSpectrumPlate`、`sandPlate` 代表你之後要寫的部分。

```js
import { createTuningRoom } from './gameplay/tuning-room/index.js';

const room = createTuningRoom();

// animate() 裡，玩家在夾層時
for (const e of room.update(elapsed)) {
  if (e.type === 'solved') popSpectrumPlate();         // 寫入 flag_f090_tuning_clue_found 也在這裡
}
room.state.partials.forEach((tone, i) => sandPlate.setRing(i, tone.amp));   // 選配：銅盤砂紋

// 玩家在柱前按下敲擊鍵
function onStrike() {
  const r = room.strike(nearestPillar.hz, elapsed, { tool: hasKmHammer ? 'km_hammer' : 'weapon' });
  if (!r.ok) return;
  if (r.frost) frostFall(r.frost);
  if (r.wear) wearWeapon(r.wear);
}
```

`elapsed` 要用同一個。模組自己加 0.08 秒的傳導延遲，不必另外補。玩家離開夾層一陣子再回來也不用處理：下一次 `update()` 會直接跳到目前的週期，只發最新的一聲 `pulse`。

## 輸出對到什麼

| 輸出 | 用途 |
|---|---|
| `strike().result` | `matched`、`early`、`late`、`foreign`（餘音裡沒有這個音）、`repeat`、`broke_silence` |
| `strike().frost` | 樑上落幾陣霜（0–3）。敲早敲晚時，一陣約等於差 2 秒 |
| `strike().wear` | 扣武器耐久。用 KM 的銅錘恆為 0 |
| `strike().counted` | 敲對了，而且這個週期還沒作廢 |
| `state.partials[].amp` | 三個餘音的殘餘強度，抵掉是 0。給音量或砂紋用 |
| `state.foreign` | 被敲響的無關音柱 |
| `state.quietSince` | 有值就是安靜期，可以把環境聲壓到零 |
| `feel(hz, elapsed)` | 銅錘震感：`double`、`single`、`none` |
| `canHint()`、`hint()` | 作廢 3 個週期後開放，對應樑上那行小字 |
| 事件 `pulse`、`quiet_start`、`cycle_spoiled`、`solved` | 由下一次 `update()` 回傳 |

存檔用 `room.toJSON()`，讀檔用 `loadTuningRoom(data)`，資料不符會回傳 `{ ok: false, reason }`。這一組只適合 `elapsed` 還接得上的時候，例如同一頁裡暫存。

`elapsed` 每次開頁都從 0 開始，換頁後讀回整份舊檔，敲擊會一直回 `time_reversed`。換頁只要記「解開了沒、失敗幾次」，再用失敗次數建新房間：

```js
// 離開前：存檔鍵由你決定
const { done, fails } = room.result();
save({ done, fails });

// 新的一頁：沒解開才建房間，提示門檻接著算
const saved = load() ?? { done: false, fails: 0 };
const room = saved.done ? null : createTuningRoom({}, { fails: saved.fails });
```

`fails` 不是 0 以上的整數時，回傳 `{ ok: false, reason: 'bad_fails' }`。

## 要調的數值

`createTuningRoom({ tolS: 0.35, hintAfter: 2 })`。可改的項目列在 `tuning-room.js` 的 `DEFAULTS`：容許誤差 `tolS`、安靜秒數 `quietHoldS`、提示門檻 `hintAfter`、失手耗損 `wearPerMiss`、半衰期與餘音強度。

## 接上場景時要處理的事

- KM 的銅錘只留了接點：`tool: 'km_hammer'` 與 `feel()`。他怎麼把錘子交給玩家、說什麼話，這裡都沒有寫，留給你。
- 容許誤差 0.25 秒還沒有真人試過，太嚴就調 `tolS`。
- 樑下的銅盤是選配，不做也能玩。
- 夾層（任務檔寫的暗門在 `(-120, -672)`、下降 18 公尺）目前不在場景裡，位置與入口由你定。

## 測過與沒測過

- 測過：`node --test "docs/demos/floor-090/tests/tuning-room.test.mjs"`。解只有一組：5,000 組隨機敲法，加上三根柱在 0.25 秒格點上的全部組合。
- 未驗證：還沒在瀏覽器或場景裡跑過；聲音、震動、落霜的感受與難度沒有真人試玩。

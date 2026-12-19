---
ai_assisted: true
ai_role: "協助整理視覺時序、撰寫範例及合成測試"
human_curator: "@CyberNovaPixelPulse"
human_reviewed: false
---

# ACAL 單次動畫時序範例

依 [#334 的分工](https://github.com/waterdolphinkiller/sao-100-floors/issues/334#issuecomment-7774535790)，這是 `docs/shared/characters/` 下供各樓層選用的 ACAL 動作範例。已有播放流程的樓層可沿用原本的做法。

讓樓層調整一段動畫的表演長度，在指定格短暫定格，或在跨格時補齊視覺標記。這份可選範例只計算姿勢格號及標記。遊戲時鐘、輸入、位移、判定和狀態切換仍由樓層管理。請勿把標記當作遊戲指令。

[程式](map.mjs) 可直接匯入瀏覽器或 Node.js。在本目錄執行 `node example.mjs` 看[水波示例](example.mjs)，或執行 `node --test map.test.mjs` 跑[合成測試](map.test.mjs)。無須安裝套件，沒有附帶動畫、角色或樓層資料。

## 調整時長

```js
import {timingFor, cueClock} from './map.mjs'

const map = timingFor({
  id: 'ripple',
  frames: 60,
  events: [12, 30, 48].map(frame => ({name: 'peak', frame})),
}, {duration: 1.1, holdFrame: 30, holdSeconds: 0.1})

const clock = cueClock(map)
clock.restart()
const sample = clock.advance(0.53) // frame 為 30，cues 包含第 12、30 格
```

`frames` 是 60 Hz 的時間間隔數。上例取樣從第 0 格到第 60 格，第 30 格從 0.5 秒停至 0.6 秒，全長 1.1 秒。片段名稱可自訂。`events` 可為空陣列，或列出帶有名稱和整數格號的視覺標記。同格依原順序回傳。

- **整段調速**可指定 `duration`，總秒數含定格。省略時沿用原長，再加定格時間。扣除定格後的動畫長度限 0.001 至 360 秒。
- **分段調速**需有一對 `active`、`recovery` 標記，且 `0 < active 格 < recovery 格 < frames`。可分別指定 `startup`、`active`、`recovery` 各段秒數，省略的段維持原長。各段限 0.001 至 120 秒，定格另計。分段選項與 `duration` 擇一。只出現一個 `active` 或 `recovery` 時，視為普通標記，可用整段調速。兩者都有時必須各一次且順序正確，重複或顛倒會拋出錯誤。
- **定格**以 `holdSeconds` 指定 0 至 120 秒，預設為 0。啟用時 `holdFrame` 必須是起訖格之間的整數，預設取第一個 `peak`。若宿主已停住表演時間，請避免再加一次定格。

## 接入播放與拖曳

每段播放各建一個 `cueClock(map)`。方法回傳 `{status, seconds, frame, cues}`。`frame` 可含小數。若播放器使用片內秒數，套用 `frame / clip.frames * actualClipDuration`。每次只處理該次回傳的 `cues`。

| 呼叫 | 行為 |
|---|---|
| `restart()` | 從第 0 格開始新一輪，回傳起點標記 |
| `advance(deltaSeconds)` | 傳入本次增加的表演秒數。跨格會依序回傳所有經過的標記，抵達末格後停下 |
| `pause()`、`resume()` | 暫停與繼續。暫停時傳入的時間直接忽略 |
| `seek(seconds)` | 用絕對秒數定位並暫停，末格為結束。略過的標記不補發，倒拖也不重播本輪已經過的標記 |
| `cancel()` | 停在當前格，只有 `restart()` 能重新啟動 |
| `state()` | 取得當前狀態，標記清單為空 |

初始狀態為 `idle`，其餘為 `playing`、`paused`、`ended`、`cancelled`。宿主恢復播放時應重新取時間基準，避免把暫停期間算進下一次增量。

已有播放時鐘時，可直接用 `map.frameAt(seconds)` 取姿勢、`map.secondsAt(frame, 'enter')` 或 `'exit'` 查抵達與離開時間。`map.cuesBetween(previous, now)` 查詢前開後閉區間，第一次以 −1 包含起點。這三個方法不記錄進度，重複查詢會得到相同結果。超過尾端取末值，負時間、反向區間與無效設定會拋出 `RangeError`。

程式與測試依 [MIT](../../../../LICENSE-CODE) 授權。AI 輔助，待人工審閱。合成測試僅驗證時序，未涵蓋樓層實機。

---
ai_assisted: true
ai_role: "協助整理動作對照、撰寫範例與合成測試"
human_curator: "@CyberNovaPixelPulse"
human_reviewed: false
---

# ACAL 動作選片範例

樓層已決定角色要做什麼之後，可以用 [visualChoice](action-map.mjs) 選一段動畫。這是可選範例，尚未成為跨樓層規範。只回傳選片建議，沒有綁鍵、派送指令、改寫遊戲狀態或執行判定，也不含播放器或素材。

## 試用

在本目錄執行 `node --test action-map.test.mjs` 即可跑[合成測試](action-map.test.mjs)，無須安裝套件。下例假設樓層已讓角色開始步行。

```js
import {visualChoice} from './action-map.mjs'

const host = {accepted: true, phase: 'start', actionId: 'move.forward', resolved: 'walk'}
const available = new Set(['M01', 'M03']) // 當前角色與服裝已核准且可播放的片段
visualChoice(host, available) // {mode: 'clip', id: 'M03'}
visualChoice(host, new Set(['M01'])) // 換裝後缺少 M03，回傳 {mode: 'native'}
```

每次動作真正開始時，由樓層傳入一次普通資料物件。`accepted: true` 和 `phase: 'start'` 在這裡表示動作已開始，請勿直接轉傳 RFC 的輸入事件或排隊結果。**範例沒有去重**，同一筆資料傳兩次會得到兩次相同建議。去重、播放和中斷都由呼叫端處理。

- `keep` 表示尚未確認開始，維持現有畫面。
- `native` 表示已開始，但資料不完整、沒有對照，或當前服裝的可用清單未核准該片段。沿用樓層原有表現，勿重送遊戲指令。
- `clip` 附上候選 `id`。`available` 使用 JavaScript 的 `Set`，只列入目前實際可用的片段。若後續播放失敗，仍由樓層回退。

**走到一半換裝時**，樓層更新可用清單並檢查正在播放的片段。若新服裝支援同一段動作，保留原時鐘和掛點。若不相容，回到樓層原生表現。單純換衣不重送 `start`，也不把角色移回起點。上例的第二次呼叫表示另一個步行動作開始時重新選片。

## 動作對照

| 動作 ID | 樓層已決定的 `resolved` | 範例片段 |
|---|---|---|
| `move.forward`、`move.left`、`move.back`、`move.right`、`move.pace` | `idle`、`start`、`walk`、`run`、`backward`、`strafeLeft`、`strafeRight`、`stop` | 依序 M01、M09、M03、M04、M06、M07、M08、M10 |
| `move.sprint` | `sprint`、`backstep`，或 `dodge` 搭配 `direction` 為 `front`、`back`、`left`、`right` | M05、D06，或依方向選 D05、D06、D07、D08 |
| `combat.attack` | `basic` 搭配整數 `stage` 1、2、3 | A01、A02、A03 |
| `combat.parry` | `parry` | D04 |

動作 ID 參照 @CyberNovaPixelPulse 的 [RFC-0004 v0.8 草案](../../../../rfcs/0004-unified-desktop-input.md)，其中彈反仍屬候選。此處的資料欄位與片段編號僅供示範。測試使用合成的 `Set`，未驗證任一角色、服裝或樓層實機。

程式與測試依 [MIT](../../../../LICENSE-CODE) 授權。文件內容依 [CC BY-SA 4.0](../../../../LICENSE-CONTENT) 授權。AI 輔助，待人工審閱。

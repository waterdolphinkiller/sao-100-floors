---
ai_assisted: true
ai_role: "骨架與動作整理、Three.js 播放範例、交接說明與自動測試"
human_curator: "@CyberNovaPixelPulse"
human_reviewed: false
status: draft
---

# ACAL 巡邏試接包

這份審閱候選包示範待機、起步、行走與急停。先用空骨架對時，再接上自己有權使用的角色。包內沒有角色網格、蒙皮、服裝、貼圖、地圖或音訊。尚待人工審閱、素材來源確認及樓層實機測試。

[46 骨對照表](bones.md) · [機器可讀的骨位與時序](profile.json) · [原生動作](patrol-46.glb) · [播放程式](play.mjs) · [測試](test.mjs)

## 先在終端機試播

使用 Node.js 24 和 npm，在本目錄執行。套件鎖定 Three.js 0.187.0。第一次安裝通常需要連線。已有完整 npm 快取時，可在 `npm ci` 加上 `--offline`。

```sh
shasum -a 256 -c SHA256SUMS.txt
npm ci --ignore-scripts --no-audit --no-fund
npm test
npm run example
```

第一行可在 Linux 換用 `sha256sum -c SHA256SUMS.txt`。[範例](example.mjs) 在終端機輸出片段、片內格、累積路程和原地右手腕座標，沒有視窗。以第 148 格為例，應看到 `M03 32 z (m) 1.200`。缺檔或檔案指紋不符時，範例選回備援播放器並以非零狀態結束。

## 依目標骨架選檔

| 角色現況 | 使用方式 |
|---|---|
| 這套 46 骨，局部休息姿勢、比例及父鏈均一致 | 用 `patrol-46.glb` 的 Idle、Start、Walk、Stop 四段原生動作，照下段範例接入 |
| 其他已綁骨人形，例如 17 骨 GLB | 在支援 VRMA 的重定向工具校準骨位、T 姿勢和髖高。分段讀入 [M01](vrma/M01.vrma)、[M09](vrma/M09.vrma)、[M03](vrma/M03.vrma)、[M10](vrma/M10.vrma)。本包播放器僅支援前一列的原生骨架 |
| 缺少必要骨位、未蒙皮或只有九骨自動補骨 | 沿用角色原本的播放方式或安全靜姿，待角色端補齊對應 |

模型採公尺、右手座標、+Y 朝上、+Z 朝前，靜立支撐面為 Y=0。原生骨節分為 15 必要、6 選配、4 手指控制、1 模型根、2 前臂扭轉和 18 衣襬。手指控制在交換時展開為 10 個獨立節點，共 31 個人形對應。跨骨架以 15 個必要骨位為起點，衣襬及扭轉交由目標角色處理。[The Seed RFC 草案](https://github.com/waterdolphinkiller/the-seed/pull/6)仍在討論中。

- 軀幹依序為 `Root → Pelvis → Spine → Chest → Neck → Head`。
- 左臂為 `Clavicle.L → Arm.L → Forearm.L → Hand.L`，左腿為 `Thigh.L → Calf.L → Foot.L → Toe.L`。右側將 `.L` 換成 `.R`。
- 表格保留 GLB 原名。範例可認出 `Hand.R` 與 GLTFLoader 載入後的 `HandR`，同一角色上不能同時出現兩者。用 `player.joints.get('Hand.R')` 查詢原生節點。

## 把動作接到自己的角色

在同一個 Three.js 專案中使用下面的 ES 模組。以宿主現有的 GLTFLoader 載入可信的角色檔與本包 `patrol-46.glb`，把角色的 `gltf.scene` 當 `template`，把動作的完整解析結果當 `motion`，再帶入解析過的 `profile.json`。壓縮角色需預先設定相應解碼器。`template` 必須是未播放過的休息姿勢，且包含骨頭與所有對應蒙皮。

```js
import { Group } from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { preparePatrol } from './play.mjs'

export async function previewPatrol(template, motion, profile, previous, host) {
  const anchor = new Group()
  const ready = await preparePatrol(async () => {
    const root = clone(template)
    return { root, motion, profile }
  }, previous)
  if (!ready.ok) return ready

  const { player } = ready
  const old = previous?.root
  const wasVisible = old?.visible
  anchor.add(player.root)
  host.add(anchor)
  if (old) old.visible = false
  let closed = false
  return {
    ...ready,
    tick(seconds) {
      const { zM } = player.at(seconds)
      anchor.position.z = zM
      return player.sample(seconds)
    },
    stop() {
      if (closed) return
      closed = true
      anchor.removeFromParent()
      if (old) old.visible = wasVisible
      player.release()
      player.root.traverse(o => {
        if (o.isSkinnedMesh) o.skeleton.dispose()
      })
    },
  }
}
```

`host` 是已定位、朝向正確且單位縮放的父節點。將 `previous` 設為仍在使用的角色控制器，沒有舊角色時可傳 `null`。先等 `previewPatrol(...)` 回傳，再檢查 `ok`。失敗時 `player` 就是原本的 `previous`，可記錄 `reason`。若角色或動作的載入發生在函式外，宿主也要捕捉載入錯誤並保留舊角色。

成功後，每次畫面更新傳入從巡邏開始算起的秒數，如 `preview.tick(148 / 60)`。`zM` 是絕對路程。已有導航控制位置時，刪除 `anchor.position.z = zM`，避免套用兩次位移。離開預覽時執行 `preview.stop()`，恢復舊角色可見性。此例不停止舊角色自身的時鐘，不釋放共用網格、材質或貼圖。

## 巡邏時序與換裝驗收

| 全段格號，從 0 起 | 動作 | 起訖路程 m |
|---|---|---:|
| 0–59 | M01 待機 | 0 |
| 60–115 | M09 起步 | 0 → 0.60 |
| 116–179 | M03 步行 | 0.60 → 1.80 |
| 180–243 | M03 再一圈 | 1.80 → 3.00 |
| 244–291 | M10 急停 | 3.00 → 3.30 |
| 292–352 | M01 待機，含末點 | 3.30 |

60 Hz 下共 352 個間隔、353 次端點取樣，總時長約 5.867 秒。交界採下一段首姿。播放時間會限制在此範圍，超過結尾時保持末姿。`clock(profile).at(seconds)` 可單獨讀取時序。路徑只有直行與指定時刻的急停，未包含中途轉向、警戒反應或行為 AI。

建議先讓同一角色穿短外套，第 148 格換成長大衣，第 244 格急停，回到第 292 格待機，再換回短外套。記錄切換前後的動作時點與世界位置，檢查腰部、手腕掛點、鞋底、袖口和衣襬。每套衣物仍須單獨驗收。沒有可用衣物時先保留原樣，避免讓兩個播放器同時寫入同一套骨頭。

## 故障排查

| 訊息 | 檢查項目 |
|---|---|
| `Missing`、`Duplicate`、`Invalid parent`、`Rest transform mismatch` | 比對完整骨名、父鏈和休息姿勢。其他骨架走 VRMA 路徑 |
| `Foreign skeleton`、`No native skin` | 用 SkeletonUtils 複製整個未播放的角色，含所有骨節和蒙皮。一般 `scene.clone()` 可能沿用舊骨架 |
| `Unbound`、`skin weight`、`skin index`、`inverse bind` | 檢查骨表、每頂點四個權重與索引、反向綁定矩陣。此例只支援 Three.js 的 attached 模式 |
| `Already bound`、`active character`、`unmounted` | 使用尚未掛到場景的獨立副本，每個角色只交給一個播放器。舊的試播結束時先 `release()` |
| `Unexpected outer transform` | 將位置、朝向與場景縮放移到副本之外。宿主單位要和動畫一致 |
| `Invalid keyframes`、`Missing track`、`Invalid travel` | 核對整包雜湊和版本，勿混用其他批次的動作與時序 |

`preparePatrol` 會在獨立副本上驗證並取樣首姿。若載入函式已回傳合格的獨立根節點，也可在其回傳物件附上 `discard()`，供後續綁定或首姿失敗時清理副本專屬資源。載入本身拋錯、誤傳使用中的角色或已掛載根節點時，由宿主自行處理，避免誤刪現有角色。`release()` 停止本播放器、清除動畫綁定並恢復原有姿勢。`requireSkin: false` 僅供無模型的對時測試。

## 來源、修改與標註

- 46 骨及 M01 待機沿用 @CyberNovaPixelPulse 的 [第 1 層 #216](https://github.com/waterdolphinkiller/sao-100-floors/pull/216) 與[製作紀錄](https://github.com/waterdolphinkiller/sao-100-floors/blob/eebb9f1631c1c01eb399ecf2454f1b9bdea39bfc/docs/demos/floor-001/models/player-run.md)。M03、M09、M10 為 ACAL 編排。這裡抽取四段原生曲線，並各自轉換為 VRMA 1.0。VRMA 標頭保留整庫中跑步參考資料的署名。本包沒有 M04 跑步、原始動捕資料或美術資產。
- [專案授權分工](https://github.com/waterdolphinkiller/sao-100-floors/blob/eebb9f1631c1c01eb399ecf2454f1b9bdea39bfc/LICENSE)將創作內容列為 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)，附[內容授權摘要](LICENSE-CONTENT)。保留作者、出處、修改說明與相同授權。程式及工具附 [MIT](LICENSE-CODE)，Three.js 附 [原作者 MIT](Three-LICENSE)。AI 協助與人工審閱欄位按實際狀態保留。
- `profile.json` 的 `nativeSHA256` 指向本包 GLB，`clips` 各列的 `sha256` 指向對應 VRMA。`librarySHA256` 只識別來源動作庫。整包請用 [SHA256SUMS.txt](SHA256SUMS.txt) 核對。雜湊可驗證檔案是否相符，素材來源及使用條款仍待作者確認。

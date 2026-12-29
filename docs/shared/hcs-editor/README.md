---
ai_assisted: true
ai_role: "協助製作領隊試用模型、介面、動作預覽與自動測試，待人工審閱"
human_curator: "@rg147258"
human_reviewed: false
---

# HCS 人物編輯器｜雲帆商隊領隊

**機制原型 · 第 060 層提供試用**。只要開這一頁，就能讓第 056 層的領隊一邊走路、一邊換裝。想請其他樓層試試看，換裝時能不能看清衣襬、分辨試穿與儲存狀態。

![桌機版，中央顯示領隊，右側選擇衣裝與頭飾](preview/desktop.png)

## 開啟試衣間

在包含此草稿的專案根目錄執行下列指令。Windows 可將 `python3` 換成 `py -3`。

```sh
python3 -m http.server 8765 --bind 127.0.0.1 --directory docs
```

用支援 WebGL 2 的瀏覽器開啟 [本機試衣間](http://127.0.0.1:8765/shared/hcs-editor/)。關閉分頁後，在終端機按 Ctrl+C 結束服務。

- 請從 `docs` 根目錄提供服務，保留相鄰的共用模組與樓層依賴。直接點開 HTML 或只複製此子目錄會缺少模組。
- 本機回環網址可使用瀏覽器的 SHA-256 檢查。另行架站需要安全連線。若載入失敗，請先檢查網址、WebGL 2 與素材是否完整，再按「重新載入」。
- 手機版面以橫向操作。只想在桌機預覽時，可把瀏覽器視窗調到 844 × 390。下圖來自觸控模擬，實機仍待驗。

![橫式版，使用分區選單切換面板](preview/landscape.png)

## 一分鐘試穿

1. 選「長衣」和「旅帽」。拖曳角色轉到側背面，觀察簪帽切換與衣襬。
2. 按住「按住比較」看已確認的造型，放開回到草稿。點「取消試穿」，檢查原造型有沒有回來。
3. 到「表現」選「走」，回到「穿搭」切換底裝、長衣、披風。留意步伐有沒有從頭開始。也可試待機、跑、急停、轉身及持信。
4. 選好後按「確認套用」，再按「套用並儲存」。用同一瀏覽器、同一網址重新開啟，確認造型正確。動作與鏡位不會保存。

回報時請在這支 PR 留下 **樓層、瀏覽器、視窗大小、衣裝／頭飾、動作、操作順序、預期與實際畫面**。若有穿插，附正面或側背截圖即可。請勿附玩家紀錄或私人素材。

## 接入邊界

- 依 [#334 分工](https://github.com/waterdolphinkiller/sao-100-floors/issues/334#issuecomment-7880962836)提供獨立入口。與 [#441 規格草案](https://github.com/waterdolphinkiller/sao-100-floors/pull/441)分開審查。僅供試用，無須變更樓層程式。沒有新增共用 API、角色庫登記、跨層存檔或遊戲進度。
- 只支援 `floor056-yunfan-merchant-leader`。臉髮和身形提供觀察視角，這版沒有捏臉、調體型、染色或匯入其他角色。三款衣裝互斥，髮簪及旅帽二選一。
- 試用頁只讀寫 localStorage 的 `sao.hcs.preview.floor056.yunfan.v1` 一筆資料，保存版本、角色、素材版本、修訂號及衣裝和頭飾。遇到格式損壞、角色不符或另一分頁已先儲存時拒絕覆蓋。清除該鍵即可移除試用紀錄。
- 模型內含互斥衣件，共 62,456 個三角面，超出一般核心 NPC 的面數目標。肩袖、腰包和髮飾仍可能相穿，外形及配件位置和原樓層有差異。52 骨與衣襬補正只供本例，沒有制定新母架或通用物理規則。跨機效能、完整動作碰撞與美術定稿仍待驗。

## 維護與測試

從專案根目錄執行。第一項使用 Node.js 22，第二項另需 Python Playwright 和 Chromium，可用環境變數 `CHROME_BIN` 指向現有 Chrome。

```sh
node --test docs/shared/hcs-editor/tests/editor.test.mjs
python3 docs/shared/hcs-editor/tests/browser.py
python3 scripts/validate_integration.py
```

瀏覽器測試會在回環位址自開臨時服務，使用全新瀏覽器環境驗證兩種桌機與兩種橫向尺寸。改模型或動作時需一併核對 `stage.js` 的檔案摘要及角色專屬設定。

## 來源與授權

- [第 056 層原始角色資料](https://github.com/waterdolphinkiller/sao-100-floors/blob/b6652d3c2fde1cece15aff9f1447869ba63884ee/docs/demos/floor-056/hcs-share/npc-examples.json)由 Jimmy（@jimmy77733）主導、Muse 協作。第 060 層（@rg147258）依雲帆商隊領隊設定重建衣髮、穿搭模型與試用圖，另用程式製作八段姿勢及動作資料，介面開放六段。未改寫原樓層設定，亦不代表原作者或專案已認可改作。
- 人體底網、塑形目標、骨架與權重取自 [MPFB 核心資料，授權 C、D 節](https://github.com/makehumancommunity/mpfb2/blob/232321450cb8f1090efb30dd70465c6749dc94d6/LICENSE.md)的 CC0 素材，包含 `base.obj`、`asian-female-young.target.gz`、`rig.mixamo.json`、`weights.mixamo.json`。未分發外掛。
- 角色、改作模型、動作與圖像按本庫[內容授權](../../../LICENSE-CONTENT)以 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 分享，依[完整條款](https://creativecommons.org/licenses/by-sa/4.0/legalcode.en)現狀提供，不提供擔保。新增程式依本庫 [MIT 授權](../../../LICENSE-CODE)。
- 沿用 [S03](../../../systems/integration/README.md) 的 `visualChoice`、`getSmartGltfLoader` 與 `enhanceNativePbrMaterial`。Three.js 核心沿用 [061](../../demos/floor-061/vendor/LICENSE-three.txt)，載入器與幾何工具沿用 [010](../../demos/floor-010/vendor/LICENSE-three.txt)。[meshoptimizer 解碼器](../../demos/floor-010/vendor/libs/meshopt_decoder.module.js) 依原檔 MIT 授權（© 2016–2022 Arseny Kapoulkine）。本目錄的 OrbitControls 與 RoomEnvironment 取自 [Three.js r187](https://github.com/mrdoob/three.js/tree/r187/examples/jsm)，保留 [MIT 授權](vendor/LICENSE-three.txt)。

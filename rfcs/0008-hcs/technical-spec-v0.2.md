---
ai_assisted: true
ai_role: "整合協作決議、技術需求與驗收案例"
human_curator: "rg147258"
human_reviewed: false
status: "Draft"
parent_rfc: "RFC-0008"
title: "HCS 技術規格 v0.2"
author: "@rg147258"
created: "2026-12-17"
updated: "2026-12-18"
---

# HCS 技術規格 v0.2

RFC-0008 · [主提案｜HCS 開發與協作規範 v1.0](https://github.com/waterdolphinkiller/sao-100-floors/blob/c6524748180e1017124ae011582e5d77d5b2f668/rfcs/0008-hcs-collaboration.md) · [討論串 #334](https://github.com/waterdolphinkiller/sao-100-floors/issues/334)

**同一位角色換到另一層，身高、配件與手中道具要對得上。** 首輪以 056 的兩位 NPC 驗證外觀，再用 032 的巡邏員驗證換裝。第 060 層外觀交換試作提案，尚未實作驗收。

## 01　系統分工與資料流

依 [#334 官方分工](https://github.com/waterdolphinkiller/sao-100-floors/issues/334#issuecomment-7774535790)，060 統籌外觀資料與換裝相容性。032 的 ACAL 對應骨架與動作，ACL 負責非人形生物。沿用 [#326 共用載入與模型分級](https://github.com/waterdolphinkiller/sao-100-floors/issues/326#issuecomment-7774540599) 及[標準掛點](https://github.com/waterdolphinkiller/sao-100-floors/blob/8da3f4221b9694f3373e19931cee2f91185c820f/systems/characters/README.md)。樓層掌握動作、裝備權限與存檔，可只讀外觀或沿用舊角色。

> 讀取角色副本 → 核對版本、尺寸與槽位 → 預覽模型或程序化角色 → 確認後一次套用

**輸入**　外觀 JSON 必填 `schemaVersion`（字串 `0.2`）與 `id`（角色識別碼）。沿用 056 的 `body`、`skin`、`face`、`hair`、`outfit.slots`、`accessories`。跨層以 `character_id` 對照來源，不另造角色。GLB 路徑須以 `assetId` 對應[官方清冊](https://github.com/waterdolphinkiller/sao-100-floors/blob/main/assets/models/manifest.yaml) 的資產識別碼。程序化生成需種子和版本。

## 02　七組欄位與執行規則

| 項目 | 主要欄位 | 建議讀寫方式 |
|---|---|---|
| 生成版本 | `seed`、`generatorVersion` | 整數種子配生成器及亂數版本。異版須警示。舊樣本用來源提交鎖定實作，無法辨識則停用該路徑並提示。 |
| 座標與掛點 | `socket`、`offsetM`、`rotation` | 右手座標、公尺、腳底 Y=0、+Y 上、+Z 前。偏移相對父掛點，旋轉用單位四元數 [x,y,z,w]。來源軸向只轉一次。 |
| 身形比例 | `sourceHeightM`、`scaleApplied`、`headScale` | 身高記塑形後公尺值，估值另註。`scaleApplied` 為真就跳過 `body.scale`，否則套用後標真。頭部倍率另存。 |
| 槽位遮蔽 | `slot`、`hiddenBy`、`selectedId` | 同槽同編號合併，異件互斥時預覽後選一件。記住披風或背包的選擇與被帽子遮住的髮層，脫帽復原。 |
| 材質與顏色 | `roughness`、`metalness`、`emissive` | 粗糙度、金屬度各 0–1，發光強度非負。顏色存 sRGB #RRGGBB，輸入渲染器時只轉一次線性色彩。 |
| 衣髮動態 | `flow`、`amplitudeRad`、`frequencyHz`、`lodCutoff` | 辮子、髮束、衣襬各設振幅、頻率及停用動態的模型分級。沿用共用分級訊號，簡化時保留掛點。 |
| 結果回報 | `mode`、`missing[]`、`warnings[]` | 按可用性依序選 `glb`、`procedural`、`default`。每次回報實際模式、缺件編號及原因，與外觀分開。 |

### 056 舊資料與 HCS 欄位對照

以下為首輪轉換提案。先讀明填的共用值，再讀舊欄位，兩者皆缺才由已知版本的種子補值。`false` 與 `0` 均有效。遇到衝突回報欄位及採用值，保留來源副本。

| 來源 | HCS 讀法 | 驗收重點 |
|---|---|---|
| `rawOptions.eyeCol`、臉部細節 | `face.eyeColor`、`blushAlpha`（0–1）、`freckles`、`wrinkles`、`stubble`、`mole`（後四項為布林值） | 舊色碼 `0xRRGGBB` 正規化為 `#RRGGBB`。更換生成器後仍保留指定值，種子不可覆蓋已關閉的雀斑或腮紅。 |
| `hairStyle`、`helmet` | `hair.style` 接受 `hero / neat / crop / old / long / bun / braids`。舊樣式 `helmet` 或頭盔旗標轉為頭部裝備 | 戴盔遮髮，卸盔復原。原髮型缺失時顯示來源預設並提示，保留原值。 |
| `dress / armor / longCoat / helmet / strap` | 保留於 `outfit.flags`，依序辨識裙裝、盔甲、長衣、頭盔、劍帶。`stocky / old` 記入 `body.flags` | 保留體型與年齡特徵。已指定的槽位優先，頭盔只裝一件。 |
| `coat / trim / apron / scarf / legs` | 依序為上衣或裙身主色、滾邊、圍裙、圍巾或腰帶、褲色 | 依來源樣式套用，保留各槽位明填顏色。 |

**材質等價**　先對照 047 獨立材質與 056 圖集，055 另核。以來源定義的色值、粗糙度／金屬度及發光強度比對。例如布料 0.85／0、鋼甲 0.24／0.86。各層可保留原繪製方式。

## 03　相容性與資料保護

[百層成年女性基準](https://github.com/waterdolphinkiller/sao-100-floors/blob/8da3f4221b9694f3373e19931cee2f91185c820f/ART_DIRECTION_BIBLE.md)為 1.62 m。[The Seed 成人角色資產](https://github.com/waterdolphinkiller/the-seed/blob/b1a9a9b27018117ccf5e539d54fb7dbe6839d219/systems/characters/README.md)的製作下限為 1.65 m。[Nexus v1 的 `height_m`](https://github.com/waterdolphinkiller/the-seed/blob/b1a9a9b27018117ccf5e539d54fb7dbe6839d219/nexus/character-conversion.schema.json) 接受 0.8–2.6 m，交換時保留 1.62 m。完整外觀留在 HCS，沿用現有 Nexus 欄位。需要換算時只記錄在轉換副本。

**舊資料轉入**　056 原始樣本先在副本補版本與必填欄位再驗證。轉換器要區分未縮放的幾何與完成塑形的尺寸。`sourceHeightM` 只供比對，不作第二次縮放的輸入。

**載入與比例**　沿用[共用載入器](https://github.com/waterdolphinkiller/sao-100-floors/blob/36f184b41958be7fb0cce88969c1423d5dde51ce/docs/shared/models/rig-loader.js)。先核對資產的身高基準與模型外框，再明確傳入 `targetHeight`，避免套用預設玩家 1.74 m。帽飾不計入身高。核對輸出腳底至頭頂，已縮放的角色不可再乘全身倍率。兒童 `headScale` 依體型模板驗證，須為正且有限。模板尚無核准範圍時，記為待驗，保留來源。近似高度以 `heightEstimated: true` 標記，不據此校正幾何。

**056 轉換例**　領隊塑形後身高用 `body.proportionsM.crownY` 乘 `body.scale`。`hair.bun.hairpin` 和 `accessories` 中的同一支髮簪共用編號，掛點取配件，珠色取髮髻細節。

**匯入失敗**　缺必要欄位、格式版本不支援、比例超出模板或色碼非法，拒絕匯入並指出欄位。未知髮型只換成預設顯示並提示。預覽取消或所有路徑失敗時保留原狀。首輪不改[正式存檔](https://github.com/waterdolphinkiller/sao-100-floors/blob/8da3f4221b9694f3373e19931cee2f91185c820f/systems/save-schema.json)、戰鬥數值或物品歸屬。

---

**以下是待測條件。** 依《HCS 開發與協作規範 v1.0》第 07 條記錄。取用 [056 角色樣本](https://github.com/waterdolphinkiller/sao-100-floors/blob/8da3f4221b9694f3373e19931cee2f91185c820f/docs/demos/floor-056/hcs-share/npc-examples.json) 與[臉髮參數](https://github.com/waterdolphinkiller/sao-100-floors/blob/8da3f4221b9694f3373e19931cee2f91185c820f/docs/demos/floor-056/hcs-share/face-hair-params.md)（提交 `8da3f42`）。A、B 各以 GLB 與程序化生成測一次，從一層匯出、到另一層讀取，再回原層比對。每台裝置至少四列。

## 04　逐項操作與通過條件

**首批轉換對照**　下表根據 056 公開樣本列出預期，供兩條路徑共用。

| 樣本 | 身形與身高 | 臉、髮、衣裝與掛點 |
|---|---|---|
| A　`floor056-yunfan-merchant-leader` | `crownY=1.80`、`scale=0.94` → 1.692 m | 瞳色 `#274b4a`，腮紅 0.32，雀斑關閉，`bun`，裙裝主色 `#2e4a52`，髮簪一支。 |
| B　`floor056-lulu` | `scale=0.68`、`headScale=1.24`，約 1.25 m，標記估值 | 瞳色 `#6b3d16`，腮紅 0.5，雀斑開啟，`braids`，裙裝主色 `#7a4a3a`，燈籠在右手。 |

1.24 僅為露露的樣本值。首輪另以副本將腮紅設為 0、雀斑設為 false，更換生成器後核對兩值不變。

| 案例 | 操作 | 預期結果 |
|---|---|---|
| A　領隊 | 讀取 `seed=61`，合併髮髻內建髮簪與配件清單，再換層。 | 1.80 × 0.94 = 1.692 m，顯示約 1.69 m。比例只套一次。髮簪一支，保留珠飾、墜飾及右腰包。 |
| B　露露 | 讀取 `seed=21`，右手提燈換衣，成人與兒童服裝互試。 | 全身 0.68、頭部 1.24、雙辮，身高約 1.25 m。燈籠仍在右手且握姿連續。體型不合須提示並保留原裝。 |
| C　跨層 | 固定種子與版本重跑，再換生成器版本。戴帽、選背包、跨層後脫帽。 | 同版本細節相符。異版須警示。選擇不變，髮層復原，左右未鏡像，所有配件均不重複。 |
| C 追加　身高往返 | 百層 1.62 m → Nexus v1 → 百層，分別檢查封包及載入結果。 | 送出、回讀及身高基準皆為 1.62 m。改為 1.65 m、套用預設玩家身高或重複縮放均失敗。 |
| D　錯誤 | 分別試新髮型、負縮放、錯色碼、未知版本。再逐一移除模型、生成器。 | 依第 03 節分別提示或拒絕。缺模型改程序化，再缺則顯示本層預設。結果列明缺件，來源不變。 |
| E　材質 | 比對輸出與原檔，再切換遠近景。露露膚色用 `#f4cfae`。 | 膚色與髮色往返相同，無重複轉色。金屬與布料可分辨，動態依分級停用並恢復，掛點不跳。相同角色、視角及分級下分列人物網格數與繪製呼叫次數，另記全場成本。 |
| F　巡邏 | 依 [#384 草案](https://github.com/waterdolphinkiller/sao-100-floors/pull/384) 在第 148 格由短衣換長衣，第 292 格換回，再反向重跑。 | 第 148 格仍為步行 M03 第 32 格，路程 1.20 m。手腕、腰帶位置連續。實機第 91 格後腰、第 263 格袖口無穿模。 |
| G　連換 | 轉彎、上樓、下樓各 10 輪，連選 A、B、C，讓 B 最晚載入。另測取消。 | 30 輪均保留 C，舊結果覆蓋及動作重置各 0 次。取消回原裝。對照未換裝路線，無新增滑步、閃爍、卡住或重播。 |

**動作分工**　先核對[現有 ACAL 相容層](https://github.com/waterdolphinkiller/sao-100-floors/blob/36f184b41958be7fb0cce88969c1423d5dde51ce/docs/shared/avatar/acal-compat.js)的骨名、片段選擇與動作時鐘。依 [#385 草案](https://github.com/waterdolphinkiller/sao-100-floors/pull/385)，換裝更新可播片段清單，不重送起步。樓層維持時鐘和位移，下次確認起步才選片，缺片段沿用樓層動畫。骨架檢視器只能核對骨位，腳底與衣料另看實機錄影。

## 05　模組邊界與交付證據

**首輪 P0**　HCS-01 外觀格式供 02 比例轉換、03 程序化適配、04 GLB 分件共用。05 對接 ACAL 骨架與掛點，12 以公開樣本驗相容及備援。先交 A、B 轉換表，再測 C–E，最後驗 F、G。06–11 的完整塑形、妝髮、外飾編輯、染色幻化、表情動態與分享功能另排。

**相依檢查**　沿用協作規範第 11 條。`schemaVersion` 描述外觀格式，執行相依另記 `kind:id@major.minor.patch`。缺少必要模組、版本衝突、循環、重複載入、越出適用樓層或引用已停用項須報明路徑和版本，修正前不得列入穩定組合。選用能力缺失時停用該功能並回報，驗收工具不列執行相依。

**交付**　按案例、路徑、裝置各列「通過／失敗／未驗」，附公開提交、執行環境、步驟、預期、實測、錄影或差異、復原點。必測 100% 通過、零阻斷缺失、獨立重跑一致，評分至少 90 才列交付候選。備援成功只算 D 的子項，無模型標未驗。

### 效能基準與判定

[080 樓主確認](https://github.com/waterdolphinkiller/sao-100-floors/pull/441#issuecomment-7809311792)全層 28 人，分布於大道 8、碼頭 4、鍛造坊 1、星穹懸橋 1、餘燼亭大廳 14。現有簡易人形均無骨架。共用載入及分級可用後，按機位記錄可見人數、HCS 人數與具骨架人數。若另做 28 名具骨架角色同屏壓力測試，結果分開列。

1. **條件**　同提交、裝置、瀏覽器版本、畫布尺寸、路線、供電及固定畫質。手機鎖直向，每機一次只跑一個測試，僅開測試分頁。記起訖時間、網址參數、起迄溫度或系統散熱等級。預先約定各機型停測條件，過熱或條件改變則整組重測。
2. **配對**　同時段依「關 → 開」交錯三組，只比每組內差異。各次固定三個機位，每個站定 15 秒，記平均及中位 FPS、每幀耗時中位數與第 95 百分位。另走相同路線，記最慢一幀和超過 50 ms 的幀數。保留三組原始值並按機位報告配對差異中位數。
3. **成本**　分手機、桌機記首畫面及可操作時間、網格數、繪製呼叫、三角面、貼圖顯存、JS 堆積記憶體、角色更新 CPU 時間、GPU 時間、錯誤及警告。讀不到的項目標「未量」並說明原因。
4. **判定**　沿用[全場硬上限](https://github.com/waterdolphinkiller/sao-100-floors/blob/36f184b41958be7fb0cce88969c1423d5dde51ce/TECH_STACK_AND_ENGINE_MANUAL.md)，風景城鎮繪製呼叫 <120、大型戰鬥 <150，同屏活躍三角面 <120 萬，單層貼圖顯存 <180 MB。人物新增成本與各級門檻待可重現實測後另議。未訂門檻前不簽 HCS 效能達標。

本輪修訂依據為 [080](https://github.com/waterdolphinkiller/sao-100-floors/pull/441#issuecomment-7809311792)、[Jimmy](https://github.com/waterdolphinkiller/sao-100-floors/pull/441#issuecomment-7809451571) 與 [HentaiP](https://github.com/waterdolphinkiller/sao-100-floors/pull/441#issuecomment-7811856900) 的審閱意見。

依 [HentaiP](https://github.com/waterdolphinkiller/sao-100-floors/issues/334#issuecomment-7804636504) 與 [Jimmy](https://github.com/waterdolphinkiller/sao-100-floors/issues/334#issuecomment-7805776709) 的回饋整理，供 [#334 討論](https://github.com/waterdolphinkiller/sao-100-floors/issues/334#issuecomment-7807341503)。AI 協助整理，待作者審閱。

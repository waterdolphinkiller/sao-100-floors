---
ai_assisted: true
ai_role: "Codex 協助核對規範與撰寫討論稿"
human_reviewed: false
---

# 全塔共用系統接入與樓層上線驗收清單

> [RFC-0005](rfcs/0005-shared-systems-checklist.md) 討論稿 v0.4 · 待人工審閱。核對基準 [dcddfa8](https://github.com/waterdolphinkiller/sao-100-floors/tree/dcddfa8ce43f313c29ecc2538c32f4ef17996469)。本表不新增 PR 門檻。

按入口試填 S01–S12，AI 代理交付樓層程式另做 E01–E08，申請攻略級完工再填 G01–G08。查現有資源請先看 [共用資產總目錄](https://github.com/waterdolphinkiller/sao-100-floors/discussions/342) 與 [天空及背景音樂範例](https://github.com/waterdolphinkiller/sao-100-floors/discussions/340)。

**第一次試填**　先選 [交付範圍](#交付範圍)，照 [接入與試玩](#接入與試玩) 找程式，再把[紀錄範本](#可複製到-pr)貼到 PR。沒有登入或存檔功能，也請先看 S06 的資料保護測例。

**先保護玩家資料**　所有 Demo 試玩、截圖與自動測試使用 `readOnly: true` 或 `?dev=1`，見[維護者的寫檔要求](https://github.com/waterdolphinkiller/sao-100-floors/issues/386#issuecomment-7774533199)。先用獨立環境與合成資料確認每個入口及跳轉後的實際行為。舊程式可能忽略參數。無法確認隔離時停止測試，不要拿玩家存檔嘗試。

## 怎麼填一項

1. 寫下入口、場景和預期路徑，例如主世界、Boss 頁、手機低畫質。標明共用、混用、自製或尚未接入。
2. 確認實際呼叫、畫面或狀態變化。刻意選用低畫質與載入失敗分開記錄。若預期共用卻意外改用備援，保留原因及玩家實際看到的結果。
3. 記錄證據種類和範圍。程式引用、隔離測試、正式站資源、實機操作與真人簽核分別列明。未測填 PENDING，確實不適用才填 N/A 並說明，不豁免現行強制項。

只對已測的範圍填 PASS。觀察結果與預期不符填 FAIL。例子取自假想試玩，兩筆可以同時成立。

|ID|場景與預期|結果|證據|
|---|---|---|---|
|S02|主世界調成靜音，重整後仍靜音|PASS|重整前後的設定值與播放器狀態|
|S09|主世界進入 Boss 頁，應保留靜音|PENDING|尚未進入 Boss 頁，需另查播放器及實際輸出|

保留原始證據。真人簽核須本人完成。遇到失敗有兩件事要記，玩家碰到什麼，以及哪條現行規範適用。提議中的測例失敗不會自動新增擋版條件。

## 交付範圍

|階段|本次要讓玩家做到什麼|建議驗收終點|
|---|---|---|
|A 機制原型|操作一項真實機制|完成一輪、重試，標題與頁內明示原型|
|B 公開試玩|從入口探索已開放區域|進入、操作、完成展示目標、退出再進入，說明未開放範圍|
|C 完整樓層|走完主城、任務、迷宮、Boss、結算及後續解鎖|從新進度通關，重載後保留世界變化|
|D 攻略級完工|申請現行 Gold 認證|逐條符合 Gold，附完整錄影及兩位真人簽核，由維護者升格|

這四種交付範圍是試填建議，沿用既有五階段位。已公開的機制原型仍可選 A。提交可玩 3D Demo 須遵守 [CONTRIBUTING 四條紅線](CONTRIBUTING.md#L70-L81)，包括每人至多一份開啟中的 Demo PR、真實互動並如實標示、實機確認共用模組無錯，以及共用資源不重複提交與圖片大小限制。依 [架構](ARCHITECTURE.md) 區分共用與單層內容，遵守 [AI 協作標記及人工審校](AI_COLLABORATION.md)。

[現行 PR 審查準則](https://github.com/waterdolphinkiller/sao-100-floors/blob/dcddfa8ce43f313c29ecc2538c32f4ef17996469/CONTRIBUTING.md#L95-L106)要求作者修正工程紅線及 CI 失敗，親自確認[範本](https://github.com/waterdolphinkiller/sao-100-floors/blob/dcddfa8ce43f313c29ecc2538c32f4ef17996469/.github/pull_request_template.md#L7-L25)的 AI 聲明、修改級別及提交前檢查，含授權。代理不可代勾。另列不影響實質內容的筆誤及非阻擋建議。

### 分階段建議（尚未採納）

依[維護者回覆](https://github.com/waterdolphinkiller/sao-100-floors/pull/364#issuecomment-7765162783)修訂。**必**為提議應具備，**條**為涉及才驗，**薦**為建議，**選**依展示目的決定，**議**為尚待討論。這張表只描述功能。即使某階段可省略登入或存檔，下面的焦點隔離與資料保護要求仍依原文及適用範圍生效。

|ID 與能力|A|B|C|D|
|---|---|---|---|---|
|S01 登入|選|議|必|必|
|S02 選單與 HUD|條|薦|必|必|
|S03 玩家角色|條|條|必|必|
|S04 天空與時間|條|薦|條|條|
|S05 光影|條|條|必|必|
|S06 進度保存與解鎖|條|條|必|必|
|S07 雙語|條|必|必|必|
|S08 操作|條|必|必|必|
|S09 音效與配樂|選|薦|必|必|
|S10 生物與 NPC|條|條|必|必|
|S11 戰鬥與 Boss|條|條|必|必|
|S12 美術與世界觀|必|必|必|必|

- **A 短篇原型**　可直接試玩，無須為本提案額外接正式登入或跨層解鎖。直接進入解謎時，S01 可註明「無登入介面」並填 N/A。若本層會保存進度，再驗重整和重玩。
- **B 公開試玩**　先說明能否直接進場，再逐步對齊 UI 與選單偏好。列出哪些設定跟著玩家走、哪些按裝置或場景調整。是否統一要求登入仍待討論。自製角色依用途驗相容性。

### S01、S08 輸入焦點（現行）

[維護者在 #376 確立的 Focus Guard](https://github.com/waterdolphinkiller/sao-100-floors/issues/376#issuecomment-7774534067) 適用於全塔 3D Demo 和共用模組。綁在 `window` 或 `document` 的遊戲快捷鍵須先檢查事件目標。遇到 `INPUT`、`TEXTAREA`、`SELECT` 或 `isContentEditable`，將按鍵交給表單與瀏覽器。只有離開登入及輸入對話框、畫布取得有效遊戲焦點後，才能分派遊戲動作。這條要求獨立於 RFC-0004 的鍵位草案。

**建議測法**　在每類欄位輸入數字，對照角色動作、裝備與寫入次數。另測輸入法組字、開選單、切頁與跳過登入。回到畫布後按一次有效鍵，應只觸發一次。無登入介面仍驗 S08。

### S06 資料保護（現行）

- [分域寫入 Scoped Save Patch](https://github.com/waterdolphinkiller/sao-100-floors/issues/376#issuecomment-7774534067)　無本層快照或未獲授權時，本層體驗值只放在 `floorNNN_world`，禁止用預設值覆寫共用等級、Col 或他層物品。有快照也須保留他層資料。正式進度只更新已授權的增量。
- [交易與測試隔離](https://github.com/waterdolphinkiller/sao-100-floors/issues/386#issuecomment-7774533199)　跨層讀寫先在交易內讀取最新狀態，只修補授權範圍，例如本層 `flag_fNNN_*` 與 `floorNNN_world`。不得整包重建 `inventory`。試玩、截圖和自測使用唯讀或開發模式。

**四階段試填方式（提議）**　S06 分列「資料保護」和「進度功能」。即使無存檔功能，也要比對進出前後的舊資料。只有進度功能可因未提供而填 N/A。

1. 分開記身分、偏好、進度的儲存位置。列出允許變動的欄位。用全新隔離環境分測空白、只有外層進度、另有本層快照。快照中的等級與 Col 刻意設成和共用值不同。需要測寫入時只接隔離測試槽。
2. 每條路徑重置測資。有、無快照各驗三次，分別在登入欄按 2 且不送出、正常進場後換裝、從標題走 Boss 捷徑。不要讓前一條路徑的寫入污染下一條。先確認換裝生效、捷徑抵達 Boss 頁。無相應入口時註明適用範圍。
3. **預期**　登入時無遊戲動作及進度寫入。直接進場、跳過或完成登入後，只更新該入口約定的欄位。逐步比對等級、Col、物品 ID 和數量、旗標、解鎖與本層快照，記錄第一次異動，包含跳頁前及返回後。分列動作、寫入嘗試和提交結果。未讀到的儲存區或被唯讀模式略過的寫入路徑填 PENDING。格式正確但非預期覆寫仍列 FAIL。
4. 同一筆合成進度從兩個分頁依次更新不同欄位，確認後寫者讀到前一次結果。分測無法解析的 JSON 與可解析的未知版本，驗中止、原文保留與提示。

**版本邊界**　[現行 Schema](systems/save-schema.json#L5-L9) 限 `schema_version: "1.0"`。[#386 的 v1.1 方向](https://github.com/waterdolphinkiller/sao-100-floors/issues/386#issuecomment-7774533199)仍在討論。過渡建議仍寫 1.0。另按[草案 §2.1、§2.6](https://github.com/waterdolphinkiller/sao-100-floors/issues/386)預演從 localStorage 的 `sao_save_state` 一次性匯入空的 IndexedDB 主槽、雙寫鏡像、頂層 `key_items[]` 保留及回退。草案建議讀到較新次版時保留未知欄位且不降版，較新主版只讀。不要假設共用寫入器已發布或擅自升版。

## 接入與試玩

**強制**依所列來源及範圍生效。**建議**指可直接評估的方案。**自訂**留給樓層。**草案**仍待決議。**待釐清**請記錄差異。下列試玩步驟為建議的取證方式。手冊指[技術手冊](TECH_STACK_AND_ENGINE_MANUAL.md)，G 指 [Gold](AINCRAD_GOLD_STANDARD.md) 對應鐵律。

|勾選項目|來源與現況|怎麼驗收|
|---|---|---|
|☐ S01 登入|G05 要求共用 [LINK START](docs/shared/link-start-login.js) 的 `launchLinkStartLogin`。可自訂標題和鏡頭。[焦點隔離](https://github.com/waterdolphinkiller/sao-100-floors/issues/376#issuecomment-7774534067)為現行要求|試首次、跳過、自訂 ID、重整與換層。在 ID 欄輸入字母、退格及數字 2，送出前不得換裝或寫進度。完成回呼只執行一次|
|☐ S02 UI|G05 強制光學 HUD。建議 [menu.css、menu.js](docs/shared/aincrad-ui/README.md) 的 `createMenu(dialog, tabs, floor)`。自訂任務分頁|確認 render、showModal 與返回可用，辨別實際選單。切畫質與靜音，分查介面、引擎、偏好值。重整、換頁、返回各查一次|
|☐ S03 角色|G05 強制完整蒙皮及動作融合，46 骨為參考。建議 [town-player](docs/demos/floor-001/town-player.js)、[載入器](docs/demos/floor-001/glb-rig-loader.js) 和[模型庫](docs/shared/models/README.md)|依[人形規格](systems/characters/README.md#L13-L22)分驗骨架、掛點、面數和步態。一般 GLB 載入不保證自動綁骨，見下方分流。跨層載入待釐清 [#326](https://github.com/waterdolphinkiller/sao-100-floors/issues/326)|
|☐ S04 天空|[Shared Sky v0.2](docs/shared/sky/README.md) 已發布可用，文件標示原型。採用時沿用 AincradClock、座標與天體規則，自訂預設、雲霧及遮蔽|記實載預設與鎖時，分驗塔鐘、天幕、星圖、主光及玩法時鐘。固定同一時刻跨層比對。室內或第 100 層說明適用性|
|☐ S05 光影|強制不得靜默失效，G02 要求 PBR 品質。建議 [共用管線](docs/demos/floor-001/aincrad-lighting.js)|確認實際渲染路徑，切換日夜、畫質與尺寸，比對曝光、接觸陰影、Shader 及 WebGL 錯誤|
|☐ S06 存檔|手冊 §8.1 規範 F001–099 本地 IndexedDB、[Schema v1.0](systems/save-schema.json) 與 .sao.json 匯入匯出。遵守[分域寫入](https://github.com/waterdolphinkiller/sao-100-floors/issues/376#issuecomment-7774534067)和[交易及測試隔離](https://github.com/waterdolphinkiller/sao-100-floors/issues/386#issuecomment-7774533199)|用合成資料驗 A→B→A，分測有無 B 快照。比對正常換裝、捷徑、兩分頁更新和檔案往返，列出首次非預期異動|
|☐ S07 雙語|手冊 §8.1 要求 UI 中英鍵值 name_zh / name_en。全文翻譯範圍待釐清|分驗網址、偏好及畫面。切語言後逐看標題、設定、HUD、對話和結算，核對字典、插值、溢出及進度|
|☐ S08 操作|現行依手冊 §9 及 [Focus Guard](https://github.com/waterdolphinkiller/sao-100-floors/issues/376#issuecomment-7774534067)。[RFC-0004](rfcs/0004-unified-desktop-input.md) 的鍵位配置仍為草案|核對全域監聽器、四類輸入目標及畫布焦點。實體鍵鼠走過城鎮、選單、文字輸入、戰鬥與切頁，驗滑鼠鎖定、卡鍵及恢復。列出手把與觸控實測範圍|
|☐ S09 音訊|手冊 §2 L9 要求互動後啟用。G04 要求空間聲景與動態配樂。建議 [BgmCrossfader](docs/shared/audio/README.md)，自訂樓層音樂|確認授權，從發布頁解析曲目網址，查回應類型、解碼與真正啟用。再驗音量、定位、跨區淡化、分頁及離場釋放|
|☐ S10 生物與 NPC|[ACL 0.1](https://github.com/waterdolphinkiller/sao-100-floors/blob/dcddfa8ce43f313c29ecc2538c32f4ef17996469/systems/creatures/README.md) 仍是草案，既有資料可沿用。[ACL 模型索引](assets/models/manifest.yaml) 與 [Demo 模型目錄](docs/shared/models/manifest.json) 分開查。自訂分布與刷新|分開核對資料、素材授權、動畫與行為。走訪 NPC、驗對話和任務延續。G07 要求主城至少三名具象 3D NPC|
|☐ S11 戰鬥|[核心機制](systems/CORE_MECHANICS_SPEC.md)、[戰鬥](systems/combat/README.md)、[Boss](systems/bosses/README.md)。G06 強制多階段攻略，自訂場地與機關|主線、選單捷徑、除錯直入分測。實玩進場、失敗、重試、轉階、通關及重載。確認動畫與判定一致、結算正確、一次性獎勵不重複|
|☐ S12 美術|強制依[美術聖經](ART_DIRECTION_BIBLE.md)及[十幕總綱](lore/STRATA_BIBLE.md)。自訂地域風貌|核對 1 單位 1 公尺、Y 向上、人物與建築尺度、接地、材質、氣候與鋼鐵結構。分查檔案大小、原始三角面和場景 LOD。留近中遠景及素材來源|

### 人物先從哪裡接（S03、S10，建議）

直接共用、保留外觀並共用動作、完全自製三種方式都可試填。按角色用途記下同一組資料。**現行 3D 人形規格**另列出 Mixamo 骨架對齊、標準掛點和面數預算。主角與核心 NPC 為 15k–30k 三角面，城鎮群眾為 5k–10k。選用共用模型仍要量測並列出落差。

|用途|先試的入口|再驗什麼|
|---|---|---|
|主城玩家|[第一層 loadTownPlayer](docs/demos/floor-001/town-player.js)|記錄是否回退、實際片段及骨架。走跑停、轉身、腳底接地和掛點分測|
|靜態 NPC 外觀|[模型目錄](docs/shared/models/manifest.json) 的 relative_from_demo 搭配 [getSmartGltfLoader](docs/demos/floor-001/glb-rig-loader.js)|依入口解析路徑。查 Meshopt、貼圖、原始高度、縮放後接地、來源與授權|
|會走動或互動的角色|先驗原檔的 skin 和動作，再查執行時綁骨、動作來源和互動邏輯|切姿勢後觀察關節、衣物及腳步，再測對話或任務。沿用素材仍可自訂外觀與行為|

此版 `loadSmartGlb` 先查[第一層清單](docs/demos/floor-001/models/manifest.json)，只讀其模型目錄。共享 NPC 路徑可供一般載入，不能據此預期自動綁骨。另查 [#326](https://github.com/waterdolphinkiller/sao-100-floors/issues/326) 與 [#334](https://github.com/waterdolphinkiller/sao-100-floors/issues/334)。請勿複製資產或修改他層清單來繞過限制。

**介面對照（提議）**　記下「載入結果／姿勢輸入／掛點／互動事件／離場釋放」對應的實際名稱或不適用原因。例如第一層玩家回傳 `group`，使用 `updatePose({speed, time, walkPhase, turnBank})`，另查 `backSocket`。自製角色可附相同情境的輸入與結果，無須改成同名函式。模型載入失敗時列出備援身分及功能差異。可另參考 [巡邏試接 #384](https://github.com/waterdolphinkiller/sao-100-floors/pull/384) 與 [動作選擇 #385](https://github.com/waterdolphinkiller/sao-100-floors/pull/385)，兩者目前均為獨立草案。

### 已知差異

光影實作在基準版為 `createAincradCinemaPipeline(renderer, camera)`，回傳的 `render(scene)` 使用已捕捉的 camera。CONTRIBUTING 範例傳入 scene 和 camera，校驗腳本檔頭亦有不同描述。CI 實際只攔特定零參數寫法。請記錄比對的版本與實機結果，待維護者統一範例。額外傳入的相機不會更新這版管線捕捉的相機，換鏡時要實測。

手冊 §12 對超過 1 MB 的新增 GLB 列出 Meshopt + KTX2。Gold G08 與共用資產目錄另提 Meshopt + 1K WebP。請列出實際編碼與來源，適用範圍待維護者確認。

## 兩套八項分開驗

手冊 §12 明訂 AI 代理交付樓層程式，須在提交 PR 前全數通過。下列是索引，請逐項對照原文。若原型不涉及 3D、物理或 WASM 相關情境，標出未覆蓋範圍並請維護者釐清，不自行視為通過。

### [手冊 §12](TECH_STACK_AND_ENGINE_MANUAL.md#L597-L619) · AI 代理樓層代碼交付前逐項自檢

- ☐ [E01](TECH_STACK_AND_ENGINE_MANUAL.md#L601-L602) Inspector、編譯錯誤及棄用警告
- ☐ [E02](TECH_STACK_AND_ENGINE_MANUAL.md#L603-L604) 城鎮 Draw Calls <120、大型戰鬥 <150、三角形 <120 萬
- ☐ [E03](TECH_STACK_AND_ENGINE_MANUAL.md#L605-L606) 色彩空間、日暮曝光與暗部
- ☐ [E04](TECH_STACK_AND_ENGINE_MANUAL.md#L607-L608) 移動或跳躍切頁 5 秒返回不穿模
- ☐ [E05](TECH_STACK_AND_ENGINE_MANUAL.md#L609-L610) 360° 及建築角落剔除正常
- ☐ [E06](TECH_STACK_AND_ENGINE_MANUAL.md#L611-L612) 掛載、釋放、重掛三輪，幾何、貼圖與 WASM 不累積
- ☐ [E07](TECH_STACK_AND_ENGINE_MANUAL.md#L613-L614) F001–099 備妥本地依賴後斷網驗完整流程
- ☐ [E08](TECH_STACK_AND_ENGINE_MANUAL.md#L615-L616) 授權、零重複、超過 1 MB 新 GLB 的 Meshopt + KTX2

### [Gold](AINCRAD_GOLD_STANDARD.md) · 申請攻略級完工逐項驗收

- ☐ [G01](AINCRAD_GOLD_STANDARD.md#L33-L46) 角色與鏡頭碰撞、接地、地表物理
- ☐ [G02](AINCRAD_GOLD_STANDARD.md#L50-L63) PBR、光影與材質
- ☐ [G03](AINCRAD_GOLD_STANDARD.md#L67-L75) 五感氣象、風場與玩法
- ☐ [G04](AINCRAD_GOLD_STANDARD.md#L78-L85) 空間聲景與動態配樂
- ☐ [G05](AINCRAD_GOLD_STANDARD.md#L89-L96) 人形動畫、登入及光學 HUD
- ☐ [G06](AINCRAD_GOLD_STANDARD.md#L100-L115) 無魔法戰鬥、多階段 Boss 與結算
- ☐ [G07](AINCRAD_GOLD_STANDARD.md#L119-L125) 城鎮、NPC、3D 主線與持久場景變化
- ☐ [G08](AINCRAD_GOLD_STANDARD.md#L129-L137) 1080p 效能、零錯誤與 404、縮放觸控、錄影及真人簽核

兩組獨立，按原文完整要求驗收。G08 標題為 60 FPS，內文寫「≥ 45～60 FPS」，請附裝置與實測數據，待釐清判準。申請時附從登入到結算一鏡到底錄影，至少兩位真人維護者或社群測試官各自線上通關、確認無阻塞並簽核。AI 不得代簽。

## CI 與版本

- [現行工作流](https://github.com/waterdolphinkiller/sao-100-floors/blob/dcddfa8ce43f313c29ecc2538c32f4ef17996469/.github/workflows/validate.yml#L21-L32)執行 [樓層校驗](https://github.com/waterdolphinkiller/sao-100-floors/blob/dcddfa8ce43f313c29ecc2538c32f4ef17996469/scripts/validate_floors.py)與[其單元測試](https://github.com/waterdolphinkiller/sao-100-floors/blob/dcddfa8ce43f313c29ecc2538c32f4ef17996469/scripts/test_validate_floors.py)，檢查索引、認領、樓層及部分 NPC 資料。進度曲線差異[預設只警告](https://github.com/waterdolphinkiller/sao-100-floors/blob/dcddfa8ce43f313c29ecc2538c32f4ef17996469/scripts/validate_floors.py#L541-L563)，此工作流未啟用 `--strict-progression`。
- [Cardinal](https://github.com/waterdolphinkiller/sao-100-floors/blob/dcddfa8ce43f313c29ecc2538c32f4ef17996469/.github/workflows/validate.yml#L67-L70)核對 SDK 鏡像並測第一層轉換器。[RFC-0006](https://github.com/waterdolphinkiller/sao-100-floors/blob/dcddfa8ce43f313c29ecc2538c32f4ef17996469/rfcs/0006-floor-seed-check.md#L1-L18) 文件已合併，狀態仍為 Draft。[全塔世界包檢查](https://github.com/waterdolphinkiller/sao-100-floors/blob/dcddfa8ce43f313c29ecc2538c32f4ef17996469/rfcs/0006-floor-seed-check.md#L109-L140)屬提議，與樓層數值曲線檢查分開。
- [creatures](https://github.com/waterdolphinkiller/sao-100-floors/blob/dcddfa8ce43f313c29ecc2538c32f4ef17996469/scripts/validate_creatures.py) 會檢查 S10 物種格式。`model_id` 非空值（非 `null`）時，再依 [ACL 模型引用規則](https://github.com/waterdolphinkiller/sao-100-floors/blob/dcddfa8ce43f313c29ecc2538c32f4ef17996469/systems/creatures/README.md#L47-L66) 核對 YAML 內的模型分類與棲息樓層。`characters_and_monsters` 須為 `role: minion`，`shared_3d_library_v2.models` 須為 `category: monsters`。校驗器不讀 GLB。
- [demos](scripts/validate_demos.py) 查入口、HTML/JS/CSS 合計至少 120 行、指定共用檔名、特定光影誤用、掃描範圍內圖片 ≤500 KB 與 GLB ≤3 MB，部分舊檔例外。PR 併發檢查有條件執行。檔案大小掃描涵蓋 docs/demos 與 floors 內指定格式，不含 docs/shared/models。
- [站點建置](scripts/build_site_data.py) 會檢查選單圖示與預覽套件。[Pages](.github/workflows/pages.yml) 發布 docs，倉庫中存在的檔案仍須核對實際發布網址。
- S01–S12 的實際遊戲行為、E 整套與 G 認證均無完整自動驗收。請分列實際執行、失敗、略過和未測數量。自測顯示通過時也要查看逐項結果。
- 建議每次記下樓層 SHA 和共用模組版本或 SHA。更新時比對變更、相依與舊存檔影響，重測受影響 ID 並保留前次證據。破壞性變更依 [RFC 更新提議](rfcs/0005-shared-systems-checklist.md) 討論遷移期。

### 哪些仍要自己測

|接入項|現有檢查可提供的線索|需另附的證據|
|---|---|---|
|S01 登入、S02 UI|指定重複檔名、圖示及預覽匯出|登入焦點、回呼、面板及設定保存|
|S03 角色、S12 美術|指定路徑的格式、檔名與大小|渲染、蒙皮、姿勢、面數、授權與美術審查|
|S04 天空、S05 光影|特定光影呼叫寫法|實載預設、塔鐘、相機、模式及真實畫面|
|S06 存檔、S07 雙語|未見完整的玩家往返或切語言流程檢查|跨頁欄位差異、動態字串與版面|
|S08 操作、S09 音訊|未見跨場景鍵鼠及曲目播放測試|焦點、失焦、正式站資源、靜音與聲景|
|S10 生物、S11 戰鬥|物種格式、模型引用與適用樓層|模型載入、授權、動作與行為、戰鬥結算及重入|

## 可複製到 PR

```text
樓層／交付範圍／試玩入口：
樓層 SHA／共用版本／測試日期：
裝置／瀏覽器／解析度／測試者：
逐項複製下列一行，填 S01–S12。AI 交付樓層程式另填 E01–E08，申請 Gold 另填 G01–G08
ID | 入口／條件 | 預期與實際路徑 | PASS / FAIL / PENDING / N/A | 測法、證據或不適用原因
試玩隔離｜readOnly 或 dev=1、入口及跳轉後的實際效果、合成資料來源
S01／S08｜輸入目標、登入與對話框狀態、畫布焦點、動作和寫入次數
S06 資料保護｜有無本層快照、儲存區、允許改變欄位、實際差異與首次異動步驟
改版時｜舊版 → 新版、受影響入口、相容期、回退方式、重測 ID
CI／自測版本、實際執行（通過、失敗）、略過、未測及原因：
已知問題／與現行規範差異：
AI 協作／人工審閱狀態：
Gold 錄影／兩位真人通關簽核（申請時）：
```

---
ai_assisted: true
ai_role: "合併 Claude v0.3.1 與 ChatGPT 花階版，調整服裝、行人和地景，補上測試與文件；前版已由層主審校，本次工具搬移與滑翔器修正待複審"
human_curator: "@waqas86812"
human_reviewed: false
---

# 第 74 層完整世界 / Floor 074 World — v0.4.0-alpha.2

可以遊玩的第 74 層原創 3D 世界：第三人稱操作桐人、亞絲娜或有紀，與居民交談、接四個任務、使用劍技戰鬥、騎馬、搭馬車、登高看風景。直徑 2,700 m，座標沿用 `floors/floor-074/map.yaml`。
上一層的 `v0.2.0-alpha.3` 原型照常運作，只在頁面上多了一個「進入完整世界」按鈕。

## 花階與水庭 · v0.4.0-alpha.2

從南門走過商店街，向左可往西街水庭，右側可繞至東街花園。登上三段花階後，沿廣場往鐘樓和北嶺巷走，回頭看低處屋脊。街上的移動居民用 Opus 身形、臉部與步態，搭配依 Phase 4B 重新剪裁的服裝，沿用花階版的結伴與避讓。具名角色保留原有造型和任務。

旅店的長椅移至右側，門洞和鐘樓入口已重建。登上鐘樓或其他六處高樓，朝外跳過矮牆，離地夠高時再按空白鍵展開布翼滑翔器，方向鍵位 WASD 控制航向，再按空白鍵收翼。觸控使用搖桿與跳躍鍵。普通平地跳躍不會展翼。滑翔期間無法攻擊、騎乘或互動，落地自動收翼。

可在 /demos/floor-074/world/ 網址後加 `?spawn=flower-steps`、`?spawn=water-court`、`?spawn=east-garden` 或 `?spawn=north-ridge`。以新遊戲試看，避免存檔還原到之前的位置。

接手與重建見 [OPUS_HANDOFF.md](docs/OPUS_HANDOFF.md)。本版的測試與效能見 [TEST_REPORT.md](docs/TEST_REPORT.md)。

## v0.3.0 新增

| 項目 | 內容 |
|---|---|
| 登高 | 卡姆戴特七處高樓可以從街上走到頂：南城門兩座塔、鐘樓、琥珀鑰匙旅店樓上與屋頂露台、東角塔、北角塔、西南角塔。加上風脊望台共八處觀景點 |
| 馬 | 按住 Z 吹哨叫馬。慢跑 7.4 m/s、疾馳 13.6 m/s，可跳躍。城內與地下不能騎 |
| 馬車 | 北門驛、丘陵驛、林地驛、草甸驛四站，環線 4.7 km。免費，可看風景、趕路、直達或中途下車 |
| 路上事件 | 翻倒的貨車、遇襲的補給車、迷路的新手、歇腳的旅人。離開城鎮在大路上走動時出現 |
| 採集與熬藥 | 苔間藥草與藍花瓣。藥草 3、花瓣 1 可在旅店壁爐或營火熬成回復藥水 |
| 畫面風格 | 設定可選原本、動漫光影、動漫光影加描邊 |
| 動作 | 起步、煞車、轉身有重量，不再瞬間到位 |
| 開發者模式 | 飛行、穿牆、瞬移、碰撞線框、換身體與武器、二刀流試用。見[下方說明](#開發者模式) |

馬、馬車路線、驛站、四個事件、採集配方與獎勵都是本專案自訂，沒有正典依據，待層主審核。

## 啟動

在倉庫根目錄執行：

```bash
python3 -m http.server 8074 --bind 127.0.0.1 --directory docs
```

開啟 <http://127.0.0.1:8074/demos/floor-074/world/>。需要 HTTP（不能直接雙擊 index.html）、WebGL 2 與 import map。沒有建置步驟。

## 操作

| 動作 | 桌面 | 觸控 |
|---|---|---|
| 移動、轉向 | WASD、滑鼠 | 左搖桿、拖曳畫面 |
| 奔跑、閃避、跳躍 | 長按左 Shift、輕按左 Shift、空白鍵 | 搖桿推到底、閃避鍵 |
| 攻擊、格擋 | 左鍵、R | 按鈕（格擋可長按） |
| 一般劍技、突進劍技、爆發劍技 | E、T、Q | 按鈕 |
| 換角色、回復藥水 | 1 至 3、輕按 Z | 角色名稱、藥水按鈕 |
| 叫馬 | 長按 Z | 馬蹄鐵按鈕 |
| 騎馬 | WASD，長按 Shift 疾馳，空白鍵跳躍，F 下馬 | 搖桿、按鈕 |
| 搭馬車 | 在驛站按 F 搖鈴、上車。長按 Shift 趕路，空白鍵直達，F 提前下車 | 按鈕 |
| 眺望、敲鐘 | 在觀景點按 F | 按鈕 |
| 交談、使用、下一句 | F（選項用 1 至 4） | 按鈕、點對話框 |
| 視角距離、第一人稱 | 滾輪（拉到最近為第一人稱） | 眼睛按鈕 |
| 地圖、任務與背包、角色與劍技 | M、J、C | 按鈕 |
| 面向任務目標、設定 | V、Esc | 設定按鈕 |

## 遊玩內容

| 項目 | 內容 |
|---|---|
| 角色 | 桐人、亞絲娜、有紀。模型、動作與劍技沿用第 24 層，可在 C 面板替每人選擇三格劍技。二刀流不列入 |
| 登入 | 共用的 LINK START 畫面。只輸入玩家名稱，存在瀏覽器裡，**沒有帳號、密碼或伺服器**。每次開啟分頁只問一次，可略過 |
| 居民 | 瑪蓮、布魯諾、伊恩、賽拉（設定來自 `floors/floor-074/npcs/`），另有退路營隊長、衛兵、三位居民與會走動的路人 |
| 任務 | `floors/floor-074/quests/` 的四個任務，全部可以完成。選擇會改變對話、獎勵與世界旗標 |
| 怪物 | 蜥蜴人領主三隻：會記住重複的招式，換招可讓牠露出弱點。惡魔僕從四隻：抗劍擊 |
| 觀景點 | 走到頂樓按 F 眺望，畫面會標出看得到的地名。鐘樓可以敲鐘。八處全部看過可得 1,200 Col 與測繪提燈 |
| 地圖標示 | 任務、人物、設施、怪物四類圖示，可各自開關，也會標出觀景點、驛站、馬車、馬與路上事件。點地圖可放自己的標記、改圖示、寫備註、設為導引目標。小地圖、羅盤與光柱同步 |
| 音效 | 分區配樂、戰鬥配樂、環境聲、腳步、劍擊、命中、介面提示。音樂與音效分開調整 |
| 存檔 | 共用存檔（S06）：Col、物品、任務旗標。可在設定匯出 |

等級規則：共用存檔低於 Lv.78 時，本層以 Lv.84 同步遊玩，不改動存檔的等級與經驗值。

## 可以去哪裡

| 區域 | 內容 |
|---|---|
| 卡姆戴特 | 城牆與可走的牆頂、塔樓、兩座城門、補給街、廣場與噴泉、鐘樓、轉移門、花園、91 棟建築。旅舍可從一樓走到屋頂露台，另有六座塔樓可以登頂 |
| 丘陵 | 風脊望台、風車丘＊、木橋、鏡灣湖與棧橋＊、馬車驛站＊ |
| 老林 | 巨樹、垂藤、苔石、遺跡、林地測繪點 |
| 沉柱遺跡＊ | 階梯往下進入大型地下列柱廳 |
| 藍花草甸 | 花田、石橋、退路營 |
| 迷宮 | 山壁入口、諸徑之廳、休整區（高 135 m）、守層關卡圓頂（高 250 m） |

＊ 為本次新增提案，不在 `map.yaml` 內，待層主審核。資料中標有 `proposal: true`。

守層關卡是空場地，只保留空間與反結晶區標記。守層頭目「閃耀魔眼」不在本次範圍。

## 目錄

| 路徑 | 用途 |
|---|---|
| `src/` | 執行期程式。`main.mjs` 為進入點，其餘見下方「修改玩法」 |
| `data/world.json` | 地圖設定：出生點、傳送點、分區、室內、道路、河流、燈火、模型清單 |
| `data/` 其他檔 | 高度場、地表遮罩、樹木、物件擺放、天空、UI 地圖 |
| `models/` | 渲染用 GLB。`collision.glb` 是獨立的碰撞代理，`terrain.glb` 供建模軟體交換 |
| `textures/` | 本專案自製的程序貼圖 |
| `floors/floor-074/tools/world/` | 模型、地形、貼圖、截圖與量測的產生程式 |
| `tests/` | 資料測試與官方 S22 驗收設定 |
| `docs/` | [整合指南](docs/INTEGRATION.md)、[測試與效能](docs/TEST_REPORT.md)、[素材與授權](docs/ASSETS.md)、[研究與出處](docs/REFERENCES.md)、[模型交件單](docs/HANDOFF.md) |

## 修改世界

地形、道路、河流、分區與城鎮格局都在 `floors/floor-074/tools/world/plan.mjs`。改完後重建：

```bash
# 以下指令從 repository 根目錄執行
npm install --no-save three@0.170.0 @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4 meshoptimizer sharp js-yaml
pip install numpy opencv-python cairocffi pillow playwright

python3 floors/floor-074/tools/world/textures.py docs/demos/floor-074/world/textures     # 只有改貼圖時才需要
node floors/floor-074/tools/world/build.mjs                   # 模型、碰撞、地形、data/
python3 floors/floor-074/tools/world/bake_impostors.py        # 只有改樹種時才需要，要有 Chrome
node floors/floor-074/tools/world/overview.mjs                # 地圖
node --test docs/demos/floor-074/world/tests/*.test.mjs
python3 floors/floor-074/tools/world/verify.py                # 在瀏覽器中實走全圖
```

請把 npm 套件裝在倉庫外層或自行忽略 `node_modules`，不要提交。
`data/`、`models/` 的檔案都由程式產生，請改 `floors/floor-074/tools/world/`，不要手改輸出。

常見修改：

- 新增傳送點：`floors/floor-074/tools/world/plan.mjs` 的 `stones`。
- 新增房屋或改街道：`floors/floor-074/tools/world/town.mjs`。可以爬上去的塔與旅店樓上在 `floors/floor-074/tools/world/climb.mjs`。
- 改馬車路線與驛站：`floors/floor-074/tools/world/build.mjs` 的 `COACH`。重建時會自動清開車道上的物件。
- 新增道具：在 `floors/floor-074/tools/world/props.mjs` 定義模型，在 `floors/floor-074/tools/world/build.mjs` 擺放。
- 換成手工建模的 GLB：材質名稱用 `castle`、`timber`、`roof` 等既有層名（見 `src/assets.mjs` 的 `LAYERS`），把檔名加入 `world.json` 的 `models`。
- 匯出單檔全地圖供 Blender 使用：`node floors/floor-074/tools/world/export-full.mjs 輸出路徑.glb`。約 57 MB，超過倉庫 3 MB 限制，不可提交。

## 修改玩法

| 想改什麼 | 檔案 |
|---|---|
| 任務步驟、台詞、選項、獎勵、物品 | `src/quests.mjs`（純資料，中英成對） |
| 居民的位置、模型、閒聊 | `src/people.mjs` 的 `FOLK` |
| 怪物與木樁的位置 | `src/encounters.mjs` |
| 怪物的數值與招式 | `src/foes.mjs` 的 `KINDS` |
| 任務道具的外形與位置 | `src/props.mjs` |
| 分區配樂與環境聲 | `src/sound.mjs` 的 `MUSIC`、`BED` |
| 地圖圖示種類、設施點 | `src/marks.mjs` |
| 角色名單 | `src/hero.mjs` 的 `ROSTER` |
| 怪物模型 | `floors/floor-074/tools/world/foes.mjs`，改完執行 `node floors/floor-074/tools/world/foes.mjs` |
| 馬的模型 | `floors/floor-074/tools/world/horse.mjs`，改完執行 `node floors/floor-074/tools/world/horse.mjs` |
| 馬的步態與毛色 | `src/horse.mjs` 的 `GAITS`、`COATS` |
| 騎乘速度與限制 | `src/ride.mjs` 的 `RIDE` |
| 馬車速度與停站時間 | `src/coach.mjs` 的 `COACH` |
| 路上事件的台詞與獎勵 | `src/events.mjs` 的 `KINDS` |
| 觀景點標出的地名 | `src/views.mjs` |
| 畫面風格 | `src/look.mjs` 的 `LOOKS`、`balance()` |
| 可試用的武器與身體 | `src/wardrobe.mjs` 的 `WEAPONS`、`BODIES` |

改完請執行 `python3 floors/floor-074/tools/world/play_check.py`，它會把四個任務與戰鬥從頭玩一次。
改到登高、馬、馬車、事件、畫面風格或開發者模式時，再執行 `python3 floors/floor-074/tools/world/ride_check.py`。

## 開發者模式

在設定按「開發者模式」，或開啟 `?dev=1&panel=1`。**進度只留在記憶體，不會寫入存檔。** 離開後回到原本的存檔。

| 功能 | 按鍵 |
|---|---|
| 飛行開關、上升、下降 | G、空白鍵、X |
| 加速三倍 | 長按 Shift |
| 調整飛行速度（4 至 260 m/s） | `[`、`]` |
| 穿透牆壁開關 | Y |
| 碰撞線框開關（綠色可站、橘色是牆、藍色是樹幹） | U |
| 瞬移 | 打開地圖點選位置，或在面板選地點 |
| 收合面板、放開滑鼠 | `` ` `` |

面板另有時段、畫面風格、桐人模型（A 第 24 層模型、C 共用角色庫）、七把武器、二刀流試用、無敵、補滿能量、直接觸發路上事件、複製座標。

二刀流平時不開放，遊戲中的角色選單看不到。規劃是擊破守層頭目後以劇情呈現，這部分尚未製作。

## 網址參數

| 參數 | 作用 |
|---|---|
| `?quality=low\|medium\|high\|auto` | 畫質 |
| `?time=morning\|afternoon\|dusk\|night` | 時段 |
| `?spawn=plaza` | 從指定傳送點開始，代號見 `world.json` 的 `stones` |
| `?lang=en`、`?wind=off`、`?autostart=1` | 語言、關閉風、略過標題 |
| `?hero=asuna`、`?view=first`、`?mute=1` | 開場角色、第一人稱、靜音 |
| `?fps=1` | 官方 S38 FPS 顯示 |
| `?dynres=0` | 關閉動態解析度 |
| `?dev=1&panel=1` | 開發者模式 |
| `?dev=1`、`?loop=0` | 測試用，開放 `window.__demo`、停止主迴圈。`dev` 不讀寫共用存檔 |

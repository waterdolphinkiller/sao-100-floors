# 第 33 層試玩版

在倉庫根目錄執行 `python3 -m http.server 8000 -d docs`，開啟 `http://localhost:8000/demos/floor-033/`。加上 `?lang=en` 看英文版。

操作：WASD 移動、Shift 衝刺、左鍵斬擊（按住放劍技）、右鍵彈反、空白鍵閃避、C 跳躍、Tab 鎖定、E 互動、F 回復結晶、G 解毒劑、J 日誌（任務與情報）、M 地圖、Esc 選單。手機使用共用觸控介面。

連段最後一擊較重；衝刺中攻擊是突進斬，跳起時攻擊是下劈，彈反後立刻攻擊是反擊。鎖定時側走與後退會面向敵人。動作中先按下一個指令，會在動作結束後接著執行。

`?dev=1` 不寫入存檔，並開放 `window.__f033` 供測試；再加 `&skip=1` 略過登入。

## 可以做什麼

- **主線**：接任務 → 清路 → 領藥 → 敲三口沉鐘 → [舊蓄水道](../../../floors/floor-033/waterworks.md) → 鏽尾毒蠍。毒蠍躲在五座沉沙池其中一座，要打倒領頭蟲，從牠身上的痕跡推出來。
- **支線**：十四件，見[總表](../../../floors/floor-033/side-quests.md)。
- **日常活動**：滿杯大賽、飛刃快手賽、正午拔刃、點歌、餵馬、坐下休息，見[日常活動](../../../floors/floor-033/daily-life.md)。

## 檔案

| 檔案 | 內容 |
| :--- | :--- |
| `index.html`、`main.js`、`data.js`、`style.css`、`sky.json` | 入口、主迴圈、版面與數值 |
| `world.js`、`town.js`、`saloon.js`、`yard.js`、`props.js`、`kit.js`、`signs.js` | 場景：荒漠與廢都、鏽風鎮、乾井酒館、投擲場，以及共用零件與招牌 |
| `batch.js`、`surface.js`、`glow.js`、`detail.js` | 合批、材質、夜燈、草與轉移門 |
| `maze.js`、`mazeplan.js`、`waterworks.js` | 迷宮核心、舊蓄水道的版面、舊蓄水道的畫面 |
| `hunt.js`、`lair.js`、`lairdata.js` | 找王的推理規則、流程、本層的線索與文字 |
| `quests.js`、`sidequests.js`、`questprops.js`、`riddle.js`、`journal.js` | 支線引擎、本層十四件內容、任務道具、機關面板、日誌與通知卡 |
| `cast.js`、`folk.js`、`townsfolk.js`、`life.js`、`horse.js` | 居民的蒙皮合批、動作、個人習慣、作息、馬 |
| `hero.js`、`reach.js` | 主角模型與收劍、讓手碰到東西 |
| `beer.js`、`range.js`、`stage.js` | 三項比賽與共用的全畫面互動層 |
| `creatures.js`、`sculpted.js` | 巨蜂、巨蜈、毒蠍 |
| `vfx.js`、`sound.js` | 粒子與後製、即時合成的音效 |
| `smooth.js` | 自動畫質、載入進度、跳過登入、幀率顯示 |

`maze`、`hunt`、`lair`、`quests`、`riddle`、`journal`、`cast`、`folk`、`hero`、`batch`、`sculpted` 與第 16 層共用同一份寫法。任務進度、解謎與存檔直接使用共用模組：`docs/shared/quest-log`（S15）、`docs/shared/puzzles`（S18）、`docs/shared/aincrad-save`（S06）。

## 美術資產

| 檔案 | 內容 |
| :--- | :--- |
| `assets/hero.glb` | 主角。骨架與動作沿用 `floor-001/models/player-run.glb` |
| `assets/cast.glb` | 九位居民，近、中、遠三種面數 |
| `assets/creatures.glb`、`assets/horse.glb` | 巨蜂、巨蜈、鏽尾毒蠍與馬的雕塑部位，含遠處用的低面數版 |
| `adobe`、`ashlar`、`cliff`、`deck`、`dirt`、`flag`、`grain`、`gravel`、`rust`、`sand`、`shingle`、`siding` | 可拼接材質，`-n` 為法線與粗糙度 |
| `assets/flow.webp`、`assets/marks.webp` | 粒子動畫圖集；刀光筆絲、爆閃、飛濺環、雲霧 |
| `assets/cast/` | 角色製作程式與說明 |
| `assets/*.py`、`assets/squeeze.mjs` | 產生與壓縮其他資產的程式 |

**主角與居民**由本專案的共用模型改作（`docs/shared/models/` 與 `docs/demos/floor-001/models/`，CC BY-SA 4.0），拆成部位後換上自製的服裝、頭髮與動畫風五官，成品同樣以 CC BY-SA 4.0 釋出。用到哪些檔案、怎麼重做，見 [`assets/cast/README.md`](./assets/cast/README.md)。

貼圖、怪物與馬全部由程式運算產生，沒有外部素材，也不是生圖模型的輸出。手感參考 [miguels-revenge](https://github.com/Zzz12121/miguels-revenge) 的分層命中與頓幀做法，未使用該專案的檔案或程式碼。

畫質「自動」在桌機用中、手機用低；桌機連續約 5 秒低於 30 幀會降為低。低畫質關閉後製並減少草與粒子。「減少動態」會關閉鏡頭震動與折射震波，並減弱閃光。

### 怪物模型

部位以距離場雕塑後取等值面、減面，顏色、粗糙度與環境遮蔽存在頂點色。動作由 `creatures.js` 的姿勢函式計算，毒囊半透明，包在骨籠裡；沙子積在關節與甲縫。18 公尺外，或低畫質時 8 公尺外，換成低面數版本。

重新產生：`python3 assets/bake-creatures.py assets`（需要 numpy、scipy、scikit-image、fast-simplification）。

馬：`python3 assets/bake-horse.py assets`；材質：`python3 assets/bake-tiles.py`、`python3 assets/bake-surface.py`；粒子：`python3 assets/bake-vfx.py assets`。

### 小怪招式

傷害與範圍寫在 `data.js`。預警期間地面有範圍標記，站出標記就不會被打中。

| 怪物 | 招式 | 預警（秒） | 應對 |
| :--- | :--- | ---: | :--- |
| 鏽翅巨蜂 | 俯衝 | 0.85 | 側閃或彈反 |
| 鏽翅巨蜂 | 尾針（中毒） | 0.8 | 後退或彈反 |
| 鏽翅巨蜂 | 振翅沙風（擊退） | 0.9 | 離開範圍，不可彈反 |
| 沙棘巨蜈 | 噬咬（中毒） | 0.95 | 側閃或彈反；立起時腹部外露，受到的傷害為 1.5 倍 |
| 沙棘巨蜈 | 竄襲 | 1.0 | 側閃，不可彈反 |
| 沙棘巨蜈 | 盤身橫掃 | 1.0 | 跳過或離開範圍，不可彈反 |

頭目的招式、時間與傷害依 `floors/floor-033/boss.md`。

### 換成 GPT 生成的遮罩

用下列提示詞生成一張正方形圖，再執行 `python3 assets/bake-vfx.py assets 你的圖.png`，會取代 `marks.webp` 的四個形狀。

> One square 2x2 grayscale VFX density-mask atlas, four equal precisely aligned quadrants, no borders, no text. Pure black background, white = full density, smooth density gradients, fine capillary detail. Top-left: horizontal brushed sword-slash filaments running left to right, brighter toward the lower part, touching both side edges. Top-right: sharp radial impact burst with uneven thin rays, centered. Bottom-left: top-down ring of splashing sand with ragged droplets, hollow center. Bottom-right: soft wispy mist cloud fading out before the quadrant edge. Black, grey and white only.

## 慢的裝置

- **自動畫質**：連續低於 30 幀會自動改成「流暢」並通知玩家；還是慢就再降低解析度（共用模組 S25），順了會調回來。選單裡自己選了畫質就不會再自動改。
- **沒有顯示卡加速**：瀏覽器全靠處理器算圖時，一開始就用最省的設定，並提醒玩家開啟硬體加速。
- **看不到就不畫**：登入畫面蓋住場景時不畫，選單開著時一秒重畫兩次。
- **幀率**：選單可以打開，或在網址加 `?fps=1`（共用模組 S38）。

登入畫面按 Esc 跳過；填完名字後的過場，Enter 與空白鍵也能跳過。

## 效能與測試

高畫質、16:9 畫面的實測值，含陰影與後製（在軟體繪圖環境量測，繪製次數與三角形數和顯示卡無關）：

| 場景 | 繪製次數 | 三角形 | 規範上限 |
| :--- | :--- | :--- | :--- |
| 鏽風鎮三個取樣點 | 最多 64 | 最多 64 萬 | 120 次、120 萬 |
| 水塔、投擲場 | 最多 75 | 最多 70 萬 | 120 次、120 萬 |
| 荒漠、礦坑、廢都 | 最多 70 | 最多 59 萬 | 150 次、120 萬 |
| 舊蓄水道六個取樣點 | 最多 68 | 最多 68 萬 | 150 次、120 萬 |
| 鬥場 | 最多 49 | 最多 41 萬 | 150 次、120 萬 |

素材貼圖約佔顯示記憶體 156 MB（上限 180 MB）。

已用自動化測試走過：主線全程、舊蓄水道的進出與倒下重來、十四件支線的每個分支、小怪六招的命中與閃避、Boss 三階段、死亡與重生、特效資源釋放、三種畫質切換、登入。測試會傳送、補滿生命並直接擊倒敵人，只驗流程，不代表難度適合真人。

尚未驗證：真實顯示卡上的影格率、真人難度、真實手機的手感。

尚未實作：店家買賣、旅店與雜貨舖室內。

AI 協作：場景、角色、程式與合成音效由 AI 協助製作，`human_reviewed: false`。設定見 [`floors/floor-033/`](../../../floors/floor-033/README.md)。

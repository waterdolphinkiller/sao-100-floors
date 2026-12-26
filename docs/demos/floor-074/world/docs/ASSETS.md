# 素材與授權

## v0.4.0-alpha.2 新增與沿用

花階、橋拱、欄杆、花圃及擋土牆由本層 floors/floor-074/tools/world/landscape.mjs 程式生成。層主提供的示意圖僅作視覺參考。一般行人以相對路徑引用第 24 層 crowd_f1、crowd_m1、crowd_f2、crowd_m2 模型與動畫，src/civic-dress.mjs 在載入時增加披肩、金邊、胸扣和腰帶。滑翔機制、原有音效程式與地標修正來自層主提供的 Opus v0.3.1；正式版滑翔翼外觀改為本層程式生成的木骨及布帆，待層主審校。原有角色、音訊及共享模組出自層主提供的檔案。離線包另由既有工程快照補齊第 24 層 folk_guard.glb、folk_elder_man.glb、folk_mender.glb，供原測試核對一般尺寸。仍須由層主確認對外再散布條件。

## 本專案自製

| 素材 | 製作方式 | 授權 |
|---|---|---|
| `models/*.glb`（`servant.glb` 除外） | `floors/floor-074/tools/world/*.mjs` 以程式產生的幾何，無外來模型。`lizardman.glb` 由 `floors/floor-074/tools/world/foes.mjs` 產生，`horse.glb` 由 `floors/floor-074/tools/world/horse.mjs` 產生 | CC BY-SA 4.0（倉庫內容授權） |
| `models/servant.glb` | **改作**：倉庫共用模型 `monster_labyrinth_skeleton_swordsman.glb` 減面、綁骨，劍與盾為本專案自製 | 來源標示 CC BY-SA 4.0。ACL 註記原作者待查、跨層再利用未核准，見 [HANDOFF.md](HANDOFF.md) |
| `textures/*.webp` | `floors/floor-074/tools/world/textures.py` 程序繪製，無照片來源。`impostors.webp` 由本專案樹木模型烘焙 | CC BY-SA 4.0 |
| `data/*` | 由 `floors/floor-074/tools/world/` 產生 | CC BY-SA 4.0 |
| `src/`、`floors/floor-074/tools/world/`、`tests/`、`index.html`、`style.css` | 本專案程式 | MIT（倉庫程式授權） |

## 以相對路徑引用的倉庫既有素材（沒有複製到本目錄）

紋理均來自 [Poly Haven](https://polyhaven.com/license)，CC0 1.0。依據為下列倉庫內的授權紀錄。

| 用於 | Poly Haven 名稱 | 倉庫紀錄 |
|---|---|---|
| 石牆 | castle_brick_01 | `floor-001/textures/pbr/CREDITS_CC0.json` |
| 灰泥 | beige_wall_001 | 同上 |
| 木材 | dark_wood | 同上 |
| 屋瓦 | clay_roof_tiles | 同上 |
| 石板路 | cobblestone_floor_02 | 同上 |
| 岩石 | rock_08、rock_surface 混合 | `floor-046/models/CREDITS.json` |
| 泥土 | brown_mud_02 | 同上 |

### 角色、居民與聲音（同樣只引用，沒有複製）

| 素材 | 路徑 | 授權 |
|---|---|---|
| 桐人、亞絲娜、有紀與劍 | `floor-024/hero_*.glb`、`arms*.glb` | 倉庫授權，登錄於 `docs/shared/models/manifest.json` |
| 原版居民、衛兵、路人資產 | `floor-024/folk_*.glb`、`npc_daiheng.glb`、`crowd_*.glb` | 同上 |
| 共用桐人與動作（開發者模式） | `docs/shared/avatar/` 引用的 `floor-001/models/`、`docs/shared/avatar/kirito-anims.glb` | 依各來源檔。`docs/shared/models/README.md` 標示 CC BY-SA 4.0 |
| 七把試用武器（開發者模式） | `docs/shared/models/weapons/`、`floor-001/models/` | 同上 |
| 車伕與路上的旅人 | `floor-024/folk_fisher_low.glb`、`folk_merchant`、`folk_guard`、`folk_mender`、`folk_elder_man` | 倉庫授權 |
| 戰鬥音效、介面音效 | `floor-024/sfx/` | 以 SoundForge SFX Engine（MIT）合成，見 `floors/floor-024/README.md` |
| 配樂 | `floor-001/audio/`、`floor-085/audio/` 共八首 | CC BY-SA 4.0（倉庫內容授權），見 `assets/README.md` 與 `floor-085/audio/README.md` |

馬蹄、口哨、馬鳴、鐘聲、馬車與採集的聲音由 `src/own-sfx.mjs` 即時合成，沒有錄音檔。

桐人、亞絲娜、有紀是原作角色，模型屬於本倉庫既有的同人素材。其角色權利屬原權利人，本次沒有另外查證授權範圍。

| 程式 | 路徑 | 授權 |
|---|---|---|
| Three.js r170 | `floor-041/three.module.min.js` | MIT |
| GLTFLoader、meshopt decoder | `floor-010/vendor/` | MIT |
| 共用模組（清單見 [INTEGRATION.md](INTEGRATION.md)） | `docs/shared/`、`floor-001/aincrad-lighting.js` | 倉庫授權 |
| 動漫光影、描邊、採集與配方 | `docs/shared/anime/`、`docs/shared/outline/`、`docs/shared/life-skills/` | 倉庫授權 |
| 角色動作、招式、戰鬥音效播放 | `floor-024/*.js` | 倉庫授權 |

## 沒有使用的素材

- 沒有使用動畫截圖、遊戲擷取模型、官方美術或音樂。
- 層主提供的四張參考圖只用來理解氣氛，授權狀態不明，沒有收錄、描摹或轉成貼圖。
- 參考照片清單見 [REFERENCES.md](REFERENCES.md)，只供觀看，沒有任何像素進入成品。

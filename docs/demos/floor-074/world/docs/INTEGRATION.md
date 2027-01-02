# 官方整合指南

## v0.4.0-alpha.2

本機以 alpha.1 為底合併 Opus v0.3.1，遊戲修改集中在 world/。請先讀 [交接文件](OPUS_HANDOFF.md) 與 [測試報告](TEST_REPORT.md)。保留現有 shared 模組，整合時務必確認 S28 的 looks.js、crowd.js 和居民 GLB。

## v0.4.0-alpha.1 歷史紀錄

依層主提供的 v0.3.0 ZIP 接續，變更限於 `docs/demos/floor-074/world/`。請先讀 [交接文件](OPUS_HANDOFF.md)。整合時核對實際基準與相依檔，不可用離線試玩包的 docs/ 整包覆蓋官方專案。下列分支、舊測試數字與歷史資訊僅供回溯。

## v0.3.0 原始紀錄

- v0.2.0 已由 PR #821 併入 `main`。
- v0.3.0 的分支是 `feat/floor-074-v0.3`，以 `main` 的 `0f08ac2c` 為底。
- 變更範圍：`docs/demos/floor-074/world/`，以及原型頁面 `docs/demos/floor-074/index.html`、`style.css` 的入口按鈕。沒有修改共用系統，也不需要修改。
- 放在 `world/` 子目錄，是為了讓既有的 alpha 原型照常運作。兩者可以並存、比較，再決定何時切換。

## 併入步驟（由層主執行）

1. 更新 `main`，建立自己的分支，把 `docs/demos/floor-074/world/` 複製進去。
2. 執行官方驗證：
   ```bash
   python3 scripts/validate_floors.py
   python3 scripts/validate_demos.py
   python3 scripts/validate_integration.py
   node --test docs/demos/floor-074/world/tests/*.test.mjs
   ```
3. 用有顯示卡的電腦與手機實測，把結果補進 [TEST_REPORT.md](TEST_REPORT.md) 的未驗證項目。
4. 審核標為提案的內容（見 [REFERENCES.md](REFERENCES.md)），決定是否寫回 `floors/floor-074/map.yaml`。
5. 審校後把 README 的 `human_reviewed` 改為 `true`，再自行提交 PR。官方規定每人同時最多一份 3D Demo PR。

原型頁面已有「進入完整世界」按鈕。要直接取代原型時，把 `../floor-074/index.html` 改為轉址，並保留舊檔於 Git 歷史。這件事沒有代為執行。

## 共用模組

先查過 `main` 的共用模組，再決定哪些自己做。沒有修改任何共用檔案。

| 代號 | 狀態 | 用法 |
|---|---|---|
| S01 登入 | 已接 | `launchLinkStartLogin`，玩家名稱存在共用的 `sao_player_id` |
| S03 角色與 S10 劍技 | 已接 | 第 24 層的角色模型、步態、姿勢與招式資料。第 85 層是先例，做法相同 |
| S04 天空、S05 渲染 | 已接 | `sky-render.js`、floor-001 cinema pipeline、floor-041 Three r170 |
| S06 存檔 | 已接 | `aincrad-save`。`?dev=1` 時只在記憶體 |
| S08 鍵鼠 | 已接 | `mountDesktop`，觸控與鍵鼠走同一個 `act()` |
| S09 音訊 | 已接 | `BgmCrossfader`，戰鬥音效用第 24 層的錄音與合成設定 |
| S12 美術與模型 | 部分 | 引用 floor-001、floor-046 的 PBR 貼圖，載入器用 floor-010 |
| S13 探索、S14 互動、S29 快速移動 | 已接 | 路石全部解鎖。S13 不存檔 |
| S15 任務紀錄 | 已接 | `createQuestLog`、`defineQuests` |
| S16 數值 | 已接 | `stats-core` 與 `stats-rules.json`：HP、體力、傷害 |
| S21 跟隨鏡頭 | 已接 | `createFollowCamera`，碰撞由本頁的 `phy.sweep` 提供 |
| S22 驗收、S25 動態解析度、S35 水面、S38 FPS | 已接 | 西街水庭與既有水域共用 S35 材質和時鐘 |
| S27 爆發演出、S32 打擊回饋、S33 劍光 | 已接 | |
| S28 路人 | 已接 | `src/town-walk.mjs` 以 createCrowd、createWalker 和 chat 控制居民，按街道規劃定義 13 條動線 |
| S36 狀態介面 | 已接 | `createHudFrame`、`createStatusHud`，含觸控按鈕 |
| S03 共用角色庫、共用武器 | 開發者模式試用 | `kirito-rig.js` 的桐人（C 款）與 `weapon-profiles.js` 的七把武器。平時不下載 |
| S17 採集與配方 | 已接 | `createGathering`、`createRecipes`。採集點冷卻只在本次遊玩有效，不存檔 |
| S34 動漫光影與描邊 | 已接 | `createAnimeLook`、`createOutline`。設定與開發者模式都能切換，切回時還原所有材質 |
| S02 共用選單 | 未接 | 使用本頁的設定視窗 |
| S43 地面攻擊預警 | 未接 | v0.3.0 開發期間新增的共用模組。蜥蜴人與僕從沿用既有的預告動作，守層頭目可考慮採用 |

**本次新做的部分**，因為共用模組沒有對應功能：地圖標記與導引（`marks.mjs`）、對話視窗與選項、任務劇本執行（`story.mjs`）、蜥蜴人領主的學習行為（`foes.mjs`）、蜥蜴人模型、任務道具、馬的模型與步態（`horse.mjs`）、騎乘（`ride.mjs`）、馬車（`coach.mjs`）、路上事件（`events.mjs`）、觀景點（`views.mjs`）、開發者面板（`dev.mjs`）。動工前以馬、horse、馬車、pony 查過 ACL，沒有登記的作品。

## 跨系統契約

| 代號 | 狀態 |
|---|---|
| X01 樓層資料 | 座標對應：`x = x`、`z = −y`、`y = 高度`。`tests/world.test.mjs` 會核對 `map.yaml` |
| X02 地圖與移動 | 安全區內怪物不會追擊。反結晶區已標示，本層沒有結晶道具 |
| X03 分區與轉移門 | 層內傳送可用。跨層傳送未接，第 73、75 層尚未提供接點座標 |
| 經濟與任務 | 物品代號 `item_f074_*`、旗標 `flag_f074_*` 依任務檔。本專案另加 `flag_f074_supply_issued`（起始藥水已發放）、`flag_f074_view_*`（看過的觀景點），以及物品 `item_f074_moss_herb`、`item_f074_blue_petal` |

## 後續接入點

- **路上事件**：在 `src/events.mjs` 的 `KINDS` 加一筆資料。
- **觀景點**：`world.json` 的 `views`，由 `floors/floor-074/tools/world/town.mjs` 產生。`route` 是從街上走到頂的路徑，測試會照著走。
- **守層頭目**：場地半徑 28 m，地面高 250 m，設定在 `interiors` 的 `floor-encounter`。`createFoes` 可加入新種類。
- **新任務**：在 `src/quests.mjs` 加一筆資料，步驟可用 `npc`、`spot`、`zone` 或 `event` 完成。
- **跨層銜接**：`progress.mjs` 讀寫共用存檔，其他樓層取得的 Col 與等級會帶進來。
- **碰撞**：`models/collision.glb` 與渲染模型分開，按 256 m 分塊。由 `floors/floor-074/tools/world/build.mjs` 一併產生。

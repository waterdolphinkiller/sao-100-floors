---
ai_assisted: true
ai_role: "AI 協助合併兩個版本並整理交接文件；前版已由層主審校，本次工具搬移與滑翔器修正待複審"
human_curator: "@waqas86812"
human_reviewed: false
---

# Floor 074 · Kamdet · v0.4.0-alpha.2

合併層主提供的 v0.4.0-alpha.1 與 Opus v0.3.1。以花階版為本地基準，按功能移入修正。原有世界、玩家與存檔系統沿用。試玩時建議使用獨立瀏覽器設定檔，以免和同來源的舊存檔互相影響。

## 給下一位開發者

先讀本檔和 TEST_REPORT.md，再看 docs/demos/floor-074/world/。所有相對位置以下均以 world/ 為準。不要把原型入口 ../index.html 誤當成完整世界。沿用 docs/shared 的 S28、S35。../character.js 只供舊版原型使用。試玩包的相依檔是節錄，不可整包覆蓋官方 docs/。先比較本機與實際目標分支。未經層主同意不要推送、發 PR、合併、刪檔或改 Studio。原作權利及素材來源見 docs/ASSETS.md 與根目錄授權檔。

## 路線、座標與地形

- Three.js 採 Y 朝上。城鎮原點 X=-650、Z=878。街區 (u,n) 向東、向北為正，世界 x=-650+u，z=878-n。grade(u,v) 的 v 向南，所以 v=-n。S28 直接用 (x,-z)。
- 南城門與旅店街高程基準 0 m。西街水庭 2.25 m，東街花園 3.45 m，噴泉廣場 5.40 m，鐘樓 9.50 m，北嶺巷 13.40 m。往東北出口再降坡。這些是地表設計值，路面、階梯和橋面另有厚度。
- floors/floor-074/tools/world/grades.mjs 定義地勢、樓梯與水池。floors/floor-074/tools/world/plan.mjs 定義曲街和出生點。floors/floor-074/tools/world/terrain.mjs 寫入地形與遮罩。floors/floor-074/tools/world/town.mjs 選建物、清空公共空間、調整基礎高度，floors/floor-074/tools/world/arch.mjs 處理建築細部。本次共生成 91 棟建物，含公共建築，並非每一棟都有室內。
- floors/floor-074/tools/world/landscape.mjs 建立 3×9 級花階、擋土牆、燈柱、花圃、樹位和水庭石橋。水庭中心 (-686,823)，長寬 14×10 m，水位 2.62 m，橋面 4.13 m。src/water.mjs 在同一 S35 材質中加入池面，橋面行走依實際碰撞網格。這是淺水景觀，無游泳系統。
- floors/floor-074/tools/world/build.mjs 寫出 data/world.json、height.bin、trees.bin、材質遮罩、建物和碰撞 GLB。floors/floor-074/tools/world/overview.mjs 畫底圖，src/marks.mjs 管理標記。搬移地點時同步更新兩者、tests/acceptance.json、出生點與測試。避免只移動可見模型。

## 行人

- src/people.mjs 保留原有 10 名可交談角色、任務與故事互動。移動居民由 src/citizens.mjs 控制，使用 Opus crowd_f1、crowd_m1、crowd_f2、crowd_m2，手機取前兩種。src/civic-dress.mjs 在 S28 烘焙走路與待機姿態之前，將新服飾接到原骨架。Phase 4B 只提供配色與服裝輪廓參考，沒有移植臉、頭髮與骨架。修改著裝時要保留 motion 的合併屬性，以免超過裝置頂點屬性上限。遠離城鎮暫停，按距離與鏡頭挑選可見角色，同屏上限為桌機 18、低畫質桌機 14、手機 8 人，不含具名角色。
- src/town-walk.mjs 以第 74 層原型的種子 74263、pairs .38、room 1.05、meander .29 和轉角半徑 1.6 m 接 S28。保留主街、引路碑、旅舍及兩條攤位停留動線，再接八條坡道與環路。舊地圖比這一版小，控制點已依新街廓重排。13 條為可用路線，不保證所有路線同時有人。
- 兩個人群的成員互相避讓。桌機 13+19+2=34 人，手機設定 6+9+2=17 人。結伴以 S28 的 leader 連結，非所有人強制成雙。followLane 以沿路距離和橫向偏移做平滑，避免迴轉瞬間左右換邊，環狀線取短向。搬橋時也要調整 at() 的橋面選擇範圍。曲線函式 spline 放在 src/spline.mjs，前端與 floors/floor-074/tools/world/lib.mjs 共用，前端不引用 floors/floor-074/tools/world/。
- floors/floor-074/tools/world/town-audit.mjs 讀取交付的壓縮碰撞 GLB、高度與樹位。tests/terraces.test.mjs 檢查動線邊界、180 秒模擬、花階、橋、欄杆和出生點。這些檢查不保證所有遊玩路徑零穿模。

## 這次合併的界線

- 保留花階版的 src/town-walk.mjs、高度圖、樹位、兩張遮罩及小地圖。地表草花的完整實例數記在 userData.full，畫質切換使用這個值，避免在畫面統計產生 NaN。
- floors/floor-074/tools/world/climb.mjs、geo.mjs、landmarks.mjs 使用 Opus v0.3.1 版本。floors/floor-074/tools/world/town.mjs 保留原有坡道及花園，只移開旅店前那張長椅。模型、地標與碰撞一起重建。測試碰撞請使用生成的 GLB。
- 滑翔由 src/main.mjs 管理展收翼與動作互斥，src/physics.mjs 處理速度與碰撞，src/wings.mjs 產生機械滑翔翼，src/hero.mjs 處理姿態。沿用 Opus 的 src/look.mjs 及 own-sfx.mjs。正式投稿版是布帆滑翔器，離地再按跳躍展開，不主動向上推升。
- tests/merge.test.mjs 涵蓋服飾、骨架、入口和燈光。floors/floor-074/tools/world/ride_check.py 涵蓋七處高樓滑翔，floors/floor-074/tools/world/city_check.py 檢查兩種畫質視角。docs/TEST_REPORT.md 與 perf.json 是 v0.4.0-alpha.2 的實測結果。docs/HANDOFF.md 只談怪物與馬的模型。

## 重建與驗收

遊玩不依賴 npm。重建先備份現有輸出，使用 Node 24.24 或相容新版。在解壓根目錄執行以下 PowerShell 指令。保留包內貼圖，不必重生過去的素材。建議在獨立複本重建，工具會覆寫生成資料。

```powershell
npm.cmd install --no-save --package-lock=false three@0.170.0 @gltf-transform/core@4.5.1 @gltf-transform/extensions@4.5.1 @gltf-transform/functions@4.5.1 meshoptimizer@0.24.0 sharp@0.34.5
node --max-old-space-size=3500 floors/floor-074/tools/world/build.mjs
node floors/floor-074/tools/world/overview.mjs
node --test docs/demos/floor-074/world/tests/*.test.mjs
```

瀏覽器自動化需要 Python、Playwright 和 Chromium。CHROME_PATH 可指定本機執行檔。從 repository 根目錄執行 python floors/floor-074/tools/world/verify.py、python floors/floor-074/tools/world/controls_check.py、python floors/floor-074/tools/world/city_check.py、python floors/floor-074/tools/world/ride_check.py、python floors/floor-074/tools/world/play_check.py。完整官方倉庫另跑 scripts 下的 validate_floors.py、validate_demos.py 和 validate_integration.py。離線包不含整個官方倉庫。正式整合前檢查目標版有 floor-024/combat-sfx.js 及相關音效、三個一般尺寸居民模型、共用系統和 ../character.js，並重新驗證。

下一步先以實機檢查坡道與橋邊第三人稱鏡頭、手機持續幀率、居民夜間出入、舊存檔還原和爆發技命中判定。實測詳情見 TEST_REPORT.md。

---
ai_assisted: true
ai_role: "動作擷取、原生播放、骨位量測、試接範例與測試"
human_curator: "@CyberNovaPixelPulse"
human_reviewed: false
status: draft
---

# ACAL 巡邏動作試接

用四段動作確認一件事。角色在走路途中更換服裝，能否維持原本的動作時間、手腕掛點與路程？

[離線骨架檢視器](patrol.html)　·　[46 骨命名和父鏈](kit/bones.md)　·　[Three.js 播放範例](kit/README.md)　·　[巡邏時序與骨位表](kit/profile.json)

## 先對時

下載後以瀏覽器開啟 `patrol.html`。頁面內嵌 353 次骨架取樣，可離線旋轉和逐格檢查。畫面不含角色網格、材質和音效。若要實際更衣，請在自己的客戶端載入已取得使用權的角色與服裝。

| 全段格號 | 動作 | 路程 | 建議檢查 |
|---:|---|---:|---|
| 0 | M01 待機 | 0.00 m | 鞋底、骨位原名、綁定姿勢 |
| 60 | M09 起步 | 0.00 m | 外層開始移動，避免位移重複 |
| 116 | M03 步行 | 0.60 m | 第一次步行開始 |
| 148 | M03 第 32 格 | 1.20 m | 短外套換長大衣，保留時間、父骨和局部偏移 |
| 180 | M03 步行 | 1.80 m | 第二圈開始，掛點應跟著同一關節 |
| 244 | M10 急停 | 3.00 m | 查看膝部、袖口與衣襬 |
| 292 | M01 待機 | 3.30 m | 換回短外套，再做一次反向測試 |
| 352 | 待機末格 | 3.30 m | 無重複位移，釋放後可以回到原播放器 |

編排率 60 Hz。全段包含 352 個間隔與末點。這是單次平地試播，警戒、轉向和遊戲判定由宿主另外處理。換裝點只是共同採樣約定，沒有在 VRMA 中新增事件。

## 比對掛點

1. 初始定位在第 148 格。右手腕 `Hand.R` 的父骨為 `Forearm.R`，對應 `rightHand`。偏移歸零時應顯示原地約 (−0.244, 0.823, −0.150) 公尺。勾選「計入路程」，Z 變成約 1.050 公尺。
2. 選擇骨位後以毫米輸入局部偏移，每軸範圍 ±500。切換到其他骨位時偏移會歸零。測試值 (−4, 21, 7) 在第 148 格的世界位置應約為 (−0.254, 0.803, 1.045) 公尺。這組數值只用來測量，不當作其他服裝的預設。
3. 原地座標使用骨骼矩陣換算局部掛點，世界座標再加一次宿主 +Z 路程。畫面保持跟拍。關節高度不等於鞋底高度，衣襬控制骨也無法代表衣物表面。請另檢查蒙皮後的角色。
4. 試接時記錄角色來源、服裝版本、骨名與父鏈、掛點偏移、切換前後格號和路程。若新服裝不相容，保留原角色和原播放器並回報原因。

## 在客戶端試播

- 同一套原生 46 骨可先照[接入說明](kit/README.md)以獨立角色副本試播，再由宿主決定是否交換。原生範例不會把人物載入當前關卡。
- 跨骨架請用 [VRMA 動作](kit/vrma/)配合重定向工具，先確認 15 個必要骨位與校準姿勢。此處沒有提供通用 VRMA 載入器。九骨自動補骨沿用既有路徑。
- 第 60 層 [HCS 討論](https://github.com/waterdolphinkiller/sao-100-floors/issues/334#issuecomment-7759799072)及 [The Seed 角色骨架 RFC](https://github.com/waterdolphinkiller/the-seed/pull/6)為設計背景。這份範例尚待人工審校與跨層實機測試。

## 驗證與重建

在這份資料夾使用 Node.js 24 與 npm。只看離線檢視頁無須安裝。開發驗證先核對清單，再安裝鎖定的 Three.js 0.187.0。已有相依套件快取可加 `--offline`。

```sh
shasum -a 256 -c SHA256SUMS.txt
(cd kit && npm ci --ignore-scripts --no-audit --no-fund && npm test && npm run example)
node --test visual-demo/verify.test.mjs
node visual-demo/build.mjs patrol-rebuilt.html
cmp patrol.html patrol-rebuilt.html
```

[生成器](visual-demo/build.mjs)在獨立骨架上逐格執行原生播放器，將骨位和單位四元數存為 32 位元浮點數。檢視頁沒有額外依賴。測試以另一個 Three.js 動畫混合器讀回每一格的 46 根骨位，核對原點及三組局部偏移。

## 素材與署名

CyberNovaPixelPulse 的[第 1 層 #216](https://github.com/waterdolphinkiller/sao-100-floors/pull/216)提供原骨架與待機。ACAL 編排起步、步行和急停，另擷取四段原生動畫、轉出 VRMA 與取樣檢視資料。保留[原始說明](https://github.com/waterdolphinkiller/sao-100-floors/blob/eebb9f1631c1c01eb399ecf2454f1b9bdea39bfc/docs/demos/floor-001/models/player-run.md)、[內容署名與條件](kit/README.md)及 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 標註。程式見 [MIT](kit/LICENSE-CODE)，依賴見 [Three.js MIT](kit/Three-LICENSE)。

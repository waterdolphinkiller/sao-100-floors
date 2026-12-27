---
ai_assisted: true
human_reviewed: false
---

# 大檔搬移與維護手冊

給要把樓層大檔搬出主倉的人，以及之後維護的人。這裡寫流程、權限和出事時怎麼辦。指令細節見 [README.md](README.md)，檔案放哪裡、叫什麼見 [NAMING.md](NAMING.md)。

## GitHub 與 Hugging Face 的關係

|地方|放什麼|誰會讀|
|---|---|---|
|GitHub 主倉|程式、文件，以及每層的 `asset-manifest.json`（清單）|網站、開發者|
|[Hugging Face 資產倉](https://huggingface.co/datasets/sao-100-floors/sao-100-floors-assets)|模型、貼圖、音檔本體|玩家的瀏覽器|
|[GitHub Releases](https://github.com/waterdolphinkiller/sao-100-floors/releases)（`asset-backup-年-月`）|資產倉的備份|只有還原時用|

清單逐檔記錄版本（資產倉的 commit）、大小、SHA-256、作者與授權。玩家進入樓層時：

1. 從 GitHub Pages 載入程式和清單。
2. 依清單到資產倉下載**鎖定的那個版本**。
3. 核對大小與 SHA-256，一致才使用，並存進瀏覽器快取。

因此：

- **兩邊不會自動同步**。只在資產倉換檔案，遊戲不會變，要連主倉的清單一起更新。
- **別人在資產倉的 `main` 改檔、刪檔，也不影響已上線的樓層**，因為讀的是舊 commit。會影響的是清掉歷史，見[絕對不要做](#絕對不要做)。
- **以主倉的清單為準**。要查哪個檔案是誰的、用哪一版，看清單，不看資產倉的最新版。

搬出去是因為 GitHub Pages 只部署 `docs/`，網站上限是 [1 GB](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)，而且二進位檔每改一次，舊版就永久留在 Git 歷史裡。移除原檔會縮小網站，但**不會縮小 Git 歷史**，所以新素材最好一開始就不要加入 Git。

### 三個系統怎麼配合

- **網站部署（[`pages.yml`](../../../.github/workflows/pages.yml)）**：只打包 `docs/`（另在建置時複製 `.github/sao-100-floors-trailer.{mp4,webp}` 到 `docs/media/`、產生 `docs/leaderboard/` 與全塔素材索引 `docs/shared/assets/index.json`）。`floors/`、`assets/`、`scripts/`、`.github/` 等不會進 Pages。
- **路徑對應（[`scripts/asset_manifest.mjs`](../../../scripts/asset_manifest.mjs) 的 `prefixOf`）**：只支援 `docs/demos/`、`docs/shared/`、`docs/creature-library/` 三個前綴，對應到資產倉去掉 `docs/demos/` 或 `docs/` 後的路徑（例如 `docs/demos/floor-015/` → `floor-015/`、`docs/shared/models/` → `shared/models/`）。`hf-readme-sync.yml` 首頁樓層表目前只掃描 `docs/demos/floor-*/asset-manifest.json` 與資產倉 `floor-001/`～`floor-100/`。
- **載入與回退（[`assets.js`](assets.js)）**：本機預覽（`localhost` / 區網）一定是磁碟檔案優先；線上先查瀏覽器快取（以 SHA-256 為鍵），再依 `asset-manifest.json` 鎖定的 40 位 `revision` 到資產倉下載並核對大小與 SHA-256，全部失敗才退回主倉同路徑。
- **CI 與備份（[`validate.yml`](../../../.github/workflows/validate.yml)、[`asset-backup.yml`](../../../.github/workflows/asset-backup.yml)）**：PR 時會跑 `asset_manifest.mjs --check`（驗證清單格式、HF `main` 歷史與 SHA-256；**兩邊都有的檔案必須內容一致**）、`asset_manifest.mjs --changes`（列出變更摘要）與 `asset_index.mjs --check-deleted`（跨層借用警示，不阻擋合併）。備份排程只拉取 `scripts/`、`docs/shared/assets/` 與 `asset-manifest.json`，從資產倉抓尚未備份的內容存進 GitHub Releases。

## 哪些要搬、哪些不要搬

原則：**只搬 `docs/demos/`、`docs/shared/`、`docs/creature-library/` 底下、作者與授權明確、程式已改走 `createAssets` 且沒有別層直接寫死路徑引用的靜態重資產。**

### ✅ 要搬出去的

**1. 上傳工具會自動掃描的類型**（依 [`scripts/asset_index.mjs`](../../../scripts/asset_index.mjs) 的 `EXTENSIONS`，不列檔名時 `asset_upload.mjs` 會自動納入）

| 類別 | 副檔名 | 實務與資產倉注意 |
|---|---|---|
| 3D 模型 | `.glb`（優先）、`.gltf`、`.vrm`、`.fbx`、`.obj` | 避免引用外部貼圖的 `.gltf`，請打包成 `.glb`。目前資產倉 `.gitattributes` 只對 `.glb` 設 LFS 追蹤 |
| 貼圖與圖片 | `.webp`、`.png`、`.jpg`、`.jpeg`、`.hdr`、`.ktx2`、`.gif`、`.avif`、`.exr` | 資產倉 `.gitattributes` 已設 LFS 追蹤 `.webp` / `.png` / `.jpg` / `.jpeg` / `.gif` / `.hdr` / `.ktx2`；`.avif` / `.exr` 未列 |
| 音訊 | `.ogg`、`.mp3`、`.wav`、`.opus`、`.m4a` | 在 The Seed（S42）場景頁框內，**音檔必須用 `assets.bytes()` 讀進 `AudioContext`，不要用 `blobUrl()`**。資產倉 `.gitattributes` 已設 LFS 追蹤 `.ogg` / `.mp3` / `.wav` |
| 短片與字型 | `.mp4`、`.webm`、`.woff2`、`.woff`、`.ttf`、`.otf` | 只放**短片**（載入器要整個檔案下載完才能播放）。資產倉 `.gitattributes` 已設 LFS 追蹤 `.mp4` / `.webm`；字型未列 |

**2. 自動掃描不到、但可手動指定搬移的大型二進位資料檔**

`asset_upload.mjs` 不會自動抓取以下格式，**第一次上傳必須在指令後面手動列出檔案或資料夾**。若和 `.json` 等檔案成對使用，應在同一次上傳登記以鎖定同一個 `revision`：

- **`.bin`**：資產倉 `.gitattributes` 已設 LFS 追蹤。實例：第 15 層的 `disc/data/{control,height,people}.bin` 與 `models/scene/{gorge_height,walk_mask}.bin`（已搬移）。
- **`.v32`**：資產倉 `.gitattributes` 已設 LFS 追蹤。實例：`docs/demos/floor-032/market.v32`（目前仍在主倉）。
- **`.bin.gz` / `.gz`**：資產倉 `.gitattributes` 已設 LFS 追蹤。實例：`docs/demos/floor-043/light/*.bin.gz`（目前仍在主倉）。
- 其他自訂二進位資料（例如 `docs/demos/floor-068/lod/*.idx`）：未列在 `EXTENSIONS` 與資產倉 `.gitattributes`，搬移前須確認載入程式支援 `bytes()` 並手動指定檔名。

### ❌ 留在主倉（不要搬進資產倉）

- **所有程式碼、網頁與文字設定**（`asset_index.mjs` 的 `NOT_ASSET`）：`.js` / `.mjs` / `.cjs` / `.ts` / `.html` / `.css` / `.json` / `.md` / `.txt` / `.yaml` / `.csv` / `.svg` / `.map` / `.py` / `.sh` / `.glsl` / `.wgsl` / `.frag` / `.vert` / `.webmanifest`，例如 `docs/demos/floor-015/models/disc/packs.json`、`docs/demos/floor-*/vendor/` 內的 loader 與 Three.js JS、授權檔，以及 `docs/shared/assets/` 下的共用模組。
- **`asset-manifest.json` 清單檔**：必須留在 Git 主倉，鎖定每個外置檔案的 40 位 HF `revision`、`bytes`、`sha256`、`author`、`license`（以及選填的中文說明 `note`）。載入器、CI 與備份都以它為準。
- **「別的樓層正在引用」的檔案**：移出主倉前，必須先讓所有借用樓層改用 `createAssets({ base: new URL('../floor-NNN/', import.meta.url), manifest: './asset-manifest.json' })`（見 [NAMING.md](NAMING.md)）；否則第二個 PR 必須把這些原檔**暫時留在主倉**，避免別層 404。兩邊同時存在時，更新必須一起改，否則 `--check` 會報錯。
- **來源不明或授權未確認的檔案**：資產倉歷史無法隨意清理，確認授權前不要上傳。
- **不會進入 GitHub Pages 部署的目錄**：`floors/` 底下的設計文檔、概念圖與參考音檔（`pages.yml` 只部署 `docs/`，`prefixOf()` 也不接受 `floors/`），以及根目錄的 `assets/`、`scripts/`、`.github/` 等。
- **不適合放資產倉的檔案**（見 [NAMING.md](NAMING.md#不適合放進來的)）：
  - **製作原始檔**（`.blend`、`.psd`）：放 GitHub Releases，並在樓層文件附連結。
  - **長影片**與**還會大改的半成品**：舊版會永久佔用資產倉容量。
  - **解碼器／執行檔**：隨 `vendor/` 程式留在主倉（例如 `docs/demos/floor-068/vendor/basis/basis_transcoder.wasm`）。

### 目前實際狀態（2026-12-27 快照）

| 資產倉目錄 | 已登記於清單 | 主倉現況 |
|---|---|---|
| `floor-000/` | 1 檔（`monster_perch_low.glb`） | 載入器檢查檔，不是樓層，**不可刪除** |
| `floor-015/` | 260 檔 / 177.2 MiB（`.glb` 93、`.webp` 162、`.bin` 5） | 260 檔已全數移出主倉；`models/disc/packs.json` 與其他未外置檔案仍在主倉 |
| `floor-043/` | 36 檔 / 25.8 MiB（`.glb` 18、`.webp` 18） | 36 檔已全數移出主倉；`light/*.bin.gz` 等未外置檔案仍在主倉 |
| `floor-069/` | 34 檔 / 42.7 MiB（`.glb` 34） | 34 檔已全數移出主倉；`ground/*.webp` / `.png` 等仍在主倉 |
| `floor-090/` | 458 檔 / 139.3 MiB（`.glb` 178、`.ogg` 224、`.webp` 56） | 421 檔已移出主倉；**37 檔（29 `.glb` + 8 `.webp`）仍雙邊保留**供第 68 層直接引用；另 `textures/pbr_2k/fortress_plaster_diff.webp`（第 68 層借用、未登記清單）與 3 首 `audio/bgm/*.ogg` 僅留在主倉 |

> 目前主倉 `docs/` 仍約 582.5 MiB；`docs/shared/`（例如 `models/` 93.7 MiB、`winter-christmas-pack/` 19.8 MiB）與 `docs/creature-library/`（4.5 MiB）雖已受 `prefixOf()` 支援，但尚未開始外置。

## 搬一層的流程

搬移分成兩個 PR：先讓網站改讀資產倉，確認正常並有備份後，再移除原檔。這樣中途出錯時，原檔都還在。

### 準備

1. **取得層主同意**，並確認每個檔案的作者與授權。來源不明的先留在主倉，不要上傳。
2. **查誰在用**：`node scripts/asset_index.mjs --find 關鍵字`，或開[全塔素材索引](https://waterdolphinkiller.github.io/sao-100-floors/shared/assets/)。別層直接引用的檔案先記下來，第二個 PR 要留著。

### 第一個 PR：改讀資產倉

3. **改載入程式**：讀檔改經過 `createAssets`，路徑不變，見[用法](README.md#用法)。載入畫面要顯示進度、限流等待和「重試」。
4. **上傳並登記**。原檔已在 Git 裡，所以要在後面列出檔案或資料夾。不同作者或授權分次執行：

   ```
   node scripts/asset_upload.mjs docs/demos/floor-015 --author "名字" --license CC-BY-SA-4.0 --dry-run models textures
   node scripts/asset_upload.mjs docs/demos/floor-015 --author "名字" --license CC-BY-SA-4.0 models textures
   ```

   沒有寫入權限時，工具會改在資產倉開 PR。合併後再執行同一行，才會寫入清單。
5. **檢查**：`node scripts/asset_manifest.mjs --check`。
6. **提交清單和程式，開 PR**。原檔先不刪。
7. **合併後在正式網站實測**，並用瀏覽器的網路紀錄確認檔案來自 `huggingface.co`。本機預覽會優先用磁碟上的檔案，所以本機正常不代表線上正常。

### 第二個 PR：移除原檔

8. **確認已備份**：`node scripts/asset_backup.mjs --status docs/demos/floor-015` 要顯示「已備份」。備份每天一次，維護者也可以在 Actions 手動執行。
9. **移除原檔**，保留別層借用的檔案。先在另一份副本移除，再用本機伺服器試玩，這時才會真的從資產倉讀取。
10. **合併後再實測一次**，包括借用素材的樓層。
11. **資產倉首頁的樓層表**：由 [hf-readme-sync.yml](../../../.github/workflows/hf-readme-sync.yml) 自動同步 `<!-- FLOOR_INDEX:START -->` 區間（需在 Repository Secrets 設定 `HF_ASSETS_TOKEN`），並由 Discord `assets` 頻道監控缺漏。若要為樓層保留自訂摘要或 PR 連結，可編輯 [`hf-index-notes.json`](hf-index-notes.json)。

搬完的樓層，主倉可能還留著一部分原檔。**同一個檔案兩邊都有時，更新要一起改**，否則 `--check` 會報「與主倉裡的檔案不一致」。

## 日常維護

|要做的事|做法|
|---|---|
|更新素材|沿用原檔名，執行上傳工具，再提交清單|
|新增素材|放進樓層資料夾，不加入 Git，執行上傳工具，再提交清單|
|移除素材|程式先不用它，再從清單刪掉那一筆。資產倉的檔案留著|
|退回舊版|還原清單的那次改動，不必重傳|
|改作者或授權|`--add` 加 `--replace`，並在 PR 寫明依據|
|拿到別人的更新|`git pull` 後執行 `node scripts/asset_manifest.mjs --fetch 資料夾`|
|清單合併衝突|`node scripts/asset_manifest.mjs --resolve 資料夾`|
|更新別層借用的素材|先通知借用的樓層，合併後連他們的樓層一起測|
|樓層換人接手|路徑不變。舊檔案的作者照舊，只有新檔案寫新作者|

細節見 [README 的「之後怎麼更新」](README.md#之後怎麼更新)。

審查動到清單的 PR 時，看 CI 摘要的「外置素材清單的變動」，核對：內容是不是這次要改的、作者和授權有沒有被改掉、有沒有不該移除的檔案。

### 定期檢查

|頻率|看什麼|
|---|---|
|每週|Actions 的 [Back up external assets](https://github.com/waterdolphinkiller/sao-100-floors/actions/workflows/asset-backup.yml) 有沒有失敗|
|每月 3 日前後|還原演練是否成功（每月 2 日 UTC 自動執行）|
|每季|資產倉是否仍有至少兩位可聯絡的管理員；GitHub Secret `HF_ASSETS_TOKEN` 是否仍有效且未過期；資產倉容量；`docs/` 離 1 GB 還有多少|

公開倉庫 60 天沒有活動時，GitHub 會[停用排程](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)。專案休眠後重新開工，先到 Actions 確認備份仍啟用。

## 權限與交接

資產倉在 Hugging Face 的 `sao-100-floors` 組織底下，權限和 GitHub 分開，主倉的協作者不會自動取得。

|角色|能做什麼|給誰|
|---|---|---|
|不加入組織|在資產倉開 PR，由管理員合併|一般投稿者，預設用這個|
|`contributor`|只能改自己建立的倉庫，**不能改這個資產倉**|用不到|
|`write`|能改組織的全部倉庫，**也能刪除或改名**|只給長期維護大型樓層、可信任的人|
|`admin`|再加上管理成員與組織設定|至少兩人|

依據：[Hugging Face 的角色說明](https://huggingface.co/docs/hub/organizations-security)。限定單一倉庫的權限要付費方案才有。

- **隨時保持至少兩位 `admin`**。有人聯絡不上時，另一位才能接手。
- **要離開的人**：先加入新的 `admin`，確認對方能登入，再移除舊的。最後撤銷自己的 token，並檢查上傳用的電腦有沒有留下登入。
- **個人 token 只留在自己的電腦**，不貼進聊天、issue 或程式碼。備份只讀公開檔案，不需要 Hugging Face 的 token。唯一的例外是自動化用的 Fine-grained secret `HF_ASSETS_TOKEN`（僅授權 `sao-100-floors/sao-100-floors-assets` 寫入，只給 `hf-readme-sync.yml` 在 `main` push、定時排程或手動執行時使用，絕不在 `pull_request` 中取用）。
- **token 外洩**：立刻到 Hugging Face 的 [Access Tokens](https://huggingface.co/settings/tokens) 撤銷，再看資產倉的 commit 紀錄有沒有不明改動，並執行 `--check`。

## 絕對不要做

- **不要對資產倉執行 super-squash**。它會把歷史壓成一個 commit，而且[無法復原](https://huggingface.co/docs/hub/storage-limits)，所有清單鎖定的版本都會失效。
- **不要永久刪除大檔，也不要刪除 PR ref**。容量不足時先討論，不要自行清理。
- **不要把資產倉改名、設為私人或刪除**。
- **不要刪除 `floor-000/` 的檔案**，載入器用它做檢查。
- **不要刪除 `asset-backup-` 開頭的 Release**，舊版本可能只存在其中一份。
- **不要讓清單指向 `main`**。一定要用 40 位 commit。

## 出事時怎麼辦

先執行 `node scripts/asset_manifest.mjs --check`。它會分辨是檔案真的不見（error），還是暫時連不上（warning）。

|狀況|處理|
|---|---|
|少數玩家載入失敗，`--check` 正常|多半是對方的網路或被限流。請對方稍後重試，並附上主控台的錯誤訊息|
|很多人看到限流（HTTP 429）|確認載入畫面有等待與重試。減少首次載入的檔案數，其餘延後載入|
|單一檔案內容不符或找不到|退回清單的上一個版本，或重新上傳正確的檔案再登記|
|剛上線的樓層讀不到|確認資產倉的 PR 已合併，而且 `revision` 是 `main` 上的 commit|
|資產倉暫時故障|先等。已有快取的玩家不受影響。超過半天再考慮[暫時搬回](#暫時搬回主倉)|
|資產倉長期無法使用或被刪除|[換新的資產倉](#換新的資產倉)|
|備份顯示失敗|看紀錄後重跑一次。仍失敗就開 issue，在修好前不要移除任何原檔|
|有人要求下架，或發現授權有問題|見[下架素材](#下架素材)|

### 暫時搬回主倉

線上的載入器在資產倉失敗後，會再試主倉的同一個路徑，所以把檔案放回來就能恢復，不必改程式。

```
node scripts/asset_backup.mjs --restore docs/demos/floor-015
```

它從 GitHub Releases 還原，不需要資產倉。接著提交還原的檔案、開 PR。注意：

- 先看[單層預算](README.md#單層預算)列出的 `docs/` 總量。全部搬回來可能逼近 1 GB，**先救玩的人最多的樓層**。
- 每個檔案會先等資產倉失敗才改讀主倉，所以載入會比較慢。
- 搬回來的檔案會永久留在 Git 歷史，因此只在故障時間很長時使用。

### 換新的資產倉

1. 還原全部檔案到空資料夾：`node scripts/asset_backup.mjs --restore --to restored`。
2. 建立新的公開 Dataset，把 `restored/` 整份上傳，路徑不變。
3. 改 [`assets.js`](assets.js) 的 `ASSET_BASE_URL`。
4. 把每份清單的 `revision` 換成新資產倉的 commit。內容沒變，`sha256`、作者與授權都不動。
5. 執行 `--check`，全部通過才合併，再逐層實測。

備份只含清單登記過的版本。舊資產倉還讀得到時，先不要刪。檢查與上傳工具只認得 Hugging Face 的網址，換成別家時，工具也要一起改。

### 下架素材

1. 在 issue 記下是誰提出、依據和涉及的檔案。
2. 先讓網站停用：程式換成別的素材，並從清單移除。查索引，借用的樓層也要一起改。
3. 部署後確認網站不再讀取。

做到這裡，檔案仍留在資產倉的歷史和備份裡。是否要永久刪除，**由管理員共同決定**，因為刪除無法復原。決定刪除時，先確認沒有任何清單還指向那個檔案；備份是整包的 zip，要先把其他檔案重新打包，才能移除舊的那一份。

## 還沒實際驗證的部分

- 沒有寫入權限時自動改開 PR：有自動測試，還沒有真人用過。
- 換新的資產倉、永久刪除、下架：只有步驟，沒有演練過。
- 從備份還原全部素材：每月自動演練。

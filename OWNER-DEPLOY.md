# 小說站 v1.7 · 站方從 Cloudflare 後台發布

預設方式：站方拿到核對過的 ZIP，在自己帳戶的 Direct Upload 專案選 **Production**，再按部署。只在第一次初始化 D1 時需要在站方電腦執行 Wrangler，或在啟用下文的正式發布備援時才用終端機。Cloudflare Production 密鑰仍在後台設定，不在終端機輸入；不要與他人分享帳密或權杖。不連接 Git 自動部署，不需預覽發布。

## 0. 終端機基本操作

- 打開終端機：按 Command+Space 開 Spotlight，輸入 Terminal，按 Enter。
- 執行指令：複製手冊中灰色區塊的整段文字，在終端機貼上（Command+V），按 Enter。區塊中每一行是一道指令；行尾是 \ 表示同一道指令換行，要整段一起貼。
- 等它跑完：最後一行重新出現提示符號（像 %）才算完成。安裝和下載可能要幾分鐘，中途不要關視窗、不要重複按 Enter。
- 看結果：黃色 warn 通常可繼續；出現 Error、fatal、failed 就先停，對照該步驟的「常見失敗」處理。
- 手冊的指令不含 $ 或 > 開頭，貼上時不要自己加。
- 第 1 節會建立 webnovel-release 資料夾；之後的終端機指令都在該資料夾內執行。若關掉視窗，先 cd webnovel-release 再繼續。

## 1. 第一次才做：核對程式版本、建立專案和初始化 D1

首次發布的程式版本固定在下列提交。分支上後續的手冊更新不改變這個程式版本，不要把手冊提交當成發布提交。Mac 使用 Node.js 22，在新目錄執行。

### 1.1 確認 Node.js

```sh
node --version
```

- 做什麼：顯示安裝的 Node.js 版本。Wrangler 需要 Node 22。
- 預期輸出：`v22.` 開頭的一行。
- 常見失敗：`command not found` 表示尚未安裝，到 nodejs.org 下載 22 LTS 安裝，關掉終端機重開再試。版本低於 22 請先升級。

### 1.2 下載程式並固定版本

```sh
git clone --branch production-shared-library-release --single-branch \
  https://github.com/plus-pro-max-ultra/webnovel.git webnovel-release
cd webnovel-release
```

- 做什麼：從 GitHub 下載程式（只取發布分支）到新資料夾 webnovel-release，然後進入該資料夾。
- 預期輸出：`Cloning into 'webnovel-release'...`，無錯誤結束。
- 常見失敗：`Repository not found` 多半是網址打錯，重新複製整行。`destination path already exists` 表示以前下載過：換新目錄重來，或先刪除舊資料夾，不要在舊資料夾上混用。

```sh
git switch --detach 46aefa601b752cf4e57ea436bf6d3ad14f72b509
git rev-parse HEAD
```

- 做什麼：第一行把程式固定在經測試的提交；第二行印出目前所在的提交代號。
- 預期輸出：第二行輸出與第一行 40 碼完全相同。
- 繼續前核對：兩者一致才往下。分支頂端可能只是手冊更新，不能用分支頂端代替這個提交。
- 常見失敗：`fatal: invalid reference` 表示代號不完整，重新複製完整 40 碼。

### 1.3 安裝依賴並確認 Cloudflare 帳戶

```sh
npm ci
```

- 做什麼：依鎖定清單安裝程式需要的套件，第一次可能要幾分鐘。
- 預期輸出：結尾是 `added ... packages`。黃色 warn 可繼續。
- 常見失敗：`npm error` 開頭多半是網路中斷或 Node 版本不對，重試一次；再失敗就停，保留整段紅字回報。

```sh
npx wrangler whoami
```

- 做什麼：確認 Wrangler 登入的 Cloudflare 帳戶。第一次用 npx 會先下載 wrangler，問要不要安裝時輸入 y 按 Enter。
- 預期輸出：顯示帳戶名稱與 Account ID。
- 繼續前核對：是站方指定的帳戶才繼續。有多個帳戶時先確認 CLOUDFLARE_ACCOUNT_ID 指向正確帳戶。
- 常見失敗：顯示未登入時執行 `npx wrangler login`，瀏覽器會開 Cloudflare 授權頁，登入同意後回終端機重跑本指令。

### 1.4 建立空的 Direct Upload 專案

```sh
npx wrangler pages project list
```

- 做什麼：列出帳戶內所有 Pages 專案。
- 繼續前核對：已有 `novel-library` 且確認是站方為小說站建立的 Direct Upload 專案，就沿用，直接到 1.5；用途不明或屬於其他服務就停，不要覆蓋。

```sh
npx wrangler pages project create novel-library --production-branch main
```

- 做什麼：建立空專案。不部署檔案、不覆蓋現有站、不改網域。novel-library 是技術代號，不必購買網域。
- 預期輸出：成功建立的訊息，再跑一次 list 應看到 novel-library。
- 常見失敗：名稱已被占用就回到上一步核對那個專案的用途，不要另取新名稱。

### 1.5 建立並初始化正式 D1

第一次建立空正式資料庫才執行下列指令。若名稱已存在或以前做過一半，先查 `npx wrangler d1 list` 及 `npx wrangler d1 info novel-library-production`；對象不明或已有資料就先停，不重新初始化。

```sh
npx wrangler d1 create novel-library-production --update-config=false
npx wrangler d1 info novel-library-production
```

- 做什麼：第一行建立空的正式資料庫；第二行顯示它的名稱和 ID。
- 預期輸出：第二行輸出中有 database_name 與 database_id（一串 36 碼含連字號）。
- 常見失敗：`already exists` 表示不是全新環境，用 list 和 info 確認；用途不明或已有資料就停，不要重建、不要刪除。

用文字編輯器打開專案資料夾中的 wrangler.toml（可在終端機執行 `open -a TextEdit wrangler.toml`，或用任何純文字編輯器），只修改頂層 `[[d1_databases]]` 的 `database_name` 及 `database_id` 為剛建立的正式 D1 名稱和 ID。保留 `binding = "DB"`，保留空的預覽綁定，存檔保持純文字，不提交本機配置。

```sh
[[d1_databases]]
binding = "DB"
database_name = "novel-library-production"
database_id = "REPLACE_WITH_PRODUCTION_D1_ID"

[env.preview]
d1_databases = []
```

下面的 ID 是佔位文字，請自行替換。

```sh
npx wrangler d1 execute novel-library-production --remote \
  --file=sync-cloudflare/schema-v17.sql
```

- 做什麼：在遠端正式庫建立全部資料表（初始化結構），不寫入資料。
- 預期輸出：顯示執行了若干指令、無錯誤。
- 常見失敗：`table ... already exists` 表示之前初始化過：停，改用下面的唯讀檢查確認狀態，不重跑本指令。

```sh
npx wrangler d1 execute novel-library-production --remote \
  --command 'SELECT count(*) AS accounts FROM accounts;'
npx wrangler d1 execute novel-library-production --remote \
  --command 'SELECT paused FROM library_control WHERE id=1;'
```

- 做什麼：兩條都是唯讀檢查，不寫入。
- 預期輸出：第一條 accounts 為 0；第二條 paused 為 0。
- 不符就先停、保留錯誤，不刪資料。

## 2. 第一次才做：後台設定 Production

在 Cloudflare Dashboard 的 Workers & Pages 開啟小說站專案。在 **Production** 環境：

- Settings → Bindings → Add → D1 database：名稱 `DB`，選剛建立的正式 D1，核對名稱、ID。預覽不要綁正式 D1。
- Settings → Variables and Secrets：將 `ADMIN_BOOTSTRAP_SECRET`、`SERVER_PEPPER` 加為兩個獨立 Secret；各用你方密碼管理器產生不同的長隨機值。首次站長建號且備份完成後才可移除前者。不移除或更換 `SERVER_PEPPER`，否則已有的帳號會無法登入。
- 核對相容日期 `2026-12-01`。若既有專案欄位顯示受 Wrangler 管理而不可編輯，先核對現有值；有不符就停止，不另建資料庫也不強改環境。需用命令更新綁定時才照備援操作。

CLI 初始化資料庫與 Dashboard 將資料庫綁給網站是兩件事，不能省略後者。完成應看到 Production 綁定 `DB` 與兩個秘密名稱，不需查看或回傳值。

## 3. 首次及以後程式發布：上傳已核對的 ZIP

1. 使用本次交付的下載檔和發布資訊。核對檔案名稱、提交、ZIP 的 SHA-256、`build-id.txt`。第一次預期程式提交 `46aefa601b752cf4e57ea436bf6d3ad14f72b509`，build ID `498708c36ae23bff2d45945fbb3e68fb59663b5a4ba7f27515de7c8adf61bc07`。ZIP 最外層要有 `index.html`、`_worker.js`、`_routes.json`、`build-id.txt`。解壓只供核對；上傳原 ZIP，不能用舊預覽包、原始碼 ZIP 或自己重打包。
2. 核對 Cloudflare 帳戶、小說站專案、Production 的 `DB` 和密鑰名稱後，點 **Create a new deployment**、選 **Production**、上傳原 ZIP，站方確認後再按部署。這才會上線。若是 Preview、錯誤專案、警告或要求付費，先停，不操作其他專案。
3. 部署頁應顯示 Production 成功，正式站 `/build-id.txt` 應與當次交付值一致。首次只回傳 Dashboard Overview 的正式 `pages.dev` 網址，不回傳任何資料庫設定或秘密。確認前不匯入正式書籍；不另安排試辦。
4. 第一次到正式站 `/admin` 建立站長帳號，登入和解鎖密碼分開。離線保存金鑰備份及復原碼。舊站入口和樣書，等核對正式站後再處理。

日後只走第 3 節，不重建專案或資料庫、不重跑初始化、不重設密鑰。遇到資料結構變更，先依該次版本的備份和遷移指引，不直接套用初始 schema。書籍、邀請、帳號停用和換鑰在 `/admin` 完成，不需要 Cloudflare 部署。

## 4. 故障與備援

- 修正發布失敗：留著現有部署和錯誤記錄，先核對 ZIP、Production、`DB` 綁定；不要輪換密鑰或改用其他資料庫試錯。
- 回退程式：無論先前用 ZIP 或 Wrangler 發布，均可在 Pages → Deployments → 可用的上一個正式部署 → **Rollback to this deployment**。不會還原 D1、帳號、密鑰或權限。首次上線沒有舊版；必要時用只有靜態維護頁、無 Functions 的包暫停整站，核對真正的正式目標再發布。書庫內容回退是 `/admin` 的另一件事，只能在同一金鑰代操作。
- 懷疑金鑰外洩：`/admin` 先暫停一般讀者並停用不再授權的帳號。確認 D1 還能另放一份書庫密文後，更換金鑰並重加密；下載新版備份，向保留的讀者逐一重發授權，再恢復讀取。原進度與設定保留，已解密的副本無法收回。若換鑰失敗就保持暫停，不回退到舊金鑰。Free 單一 D1 上限 500 MB；容量不足先停，不自動付費。

### 4.1 Wrangler 正式發布備援

只在後台路線無法使用時，由站方用當次確認的程式提交、新工作目錄與已核對的正式 DB 頂層綁定執行。舊部署若使用 Wrangler 設定當來源，同一欄位可能無法在 Dashboard 編輯；改動前核對原設定。每步說明如下。

```sh
npm ci
npm run stage
```

- 做什麼：安裝依賴後在本機建置網站成品到 dist 資料夾，可能要幾分鐘。
- 預期輸出：無 error 結束，dist 資料夾出現。
- 常見失敗：build 紅字錯誤就停，保留輸出，不要直接部署。

```sh
cat dist/build-id.txt
```

- 做什麼：印出這次建置的 build ID。
- 繼續前核對：與當次交付的 build ID 完全一致才繼續；不一致表示建錯版本，回到取得程式步驟重來。

```sh
npx wrangler whoami
```

- 做什麼：再次確認即將操作的 Cloudflare 帳戶。
- 繼續前核對：與 1.3 核對過的帳戶相同。

```sh
npx wrangler pages deploy dist --project-name novel-library \
  --branch main --commit-hash "$(git rev-parse HEAD)"
```

- 做什麼：把 dist 上傳為正式部署，效果等同後台上傳 ZIP 後按部署。
- 預期輸出：上傳進度後顯示成功和部署網址。
- 繼續前核對：wrangler.toml 頂層綁定指向正式 D1，且帳戶、專案名稱正確。若遇到部署前置錯誤，先停；不要重跑 D1 初始化。
- 常見失敗：找不到專案 → 先完成 1.4。綁定或環境錯誤 → 核對 wrangler.toml 的 database_name 和 database_id 後重試。

```sh
npx wrangler pages deployment list --project-name novel-library \
  --environment production
```

- 做什麼：列出正式部署記錄。
- 預期輸出：最新一筆是剛才的提交與時間。之後到正式站 `/build-id.txt` 再核對一次。

正式版需連線。若換裝置、登出或清除網站資料，可能須重新登入與解鎖。預編譯 ZIP 已在本機核對，Cloudflare 實際部署、Free 方案用量及 iPhone Safari 並未由本機驗證代替。

官方說明：[Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/) · [D1 綁定與密鑰](https://developers.cloudflare.com/pages/functions/bindings/) · [Wrangler 設定](https://developers.cloudflare.com/pages/functions/wrangler-configuration/) · [回退](https://developers.cloudflare.com/pages/configuration/rollbacks/)

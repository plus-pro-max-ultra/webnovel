# 小說站 v1.7 · 由站方直接部署正式版

這份手冊取代 `acceptance-v17` 預覽手冊。不必部署預覽、不必另做驗收回合。Cloudflare 由你方操作；不用把 Cloudflare 帳密、權杖、資料庫備份或任何解鎖資料交給我。只回傳正式站網址即可。

## 1. 取得正式版，確認帳戶

在 Mac 終端機執行。使用 Node.js 22（本版以 Node 22 驗證）。這個分支只放發布原始碼，不會自動上 Cloudflare。若舊資料夾仍有預覽設定，請使用下面的**新工作目錄**。

```sh
node --version
git clone --branch production-shared-library-release --single-branch https://github.com/plus-pro-max-ultra/webnovel.git webnovel-release
cd webnovel-release
git rev-parse HEAD
npm ci
npm run stage
cat dist/build-id.txt
npx wrangler whoami
```

將 commit 與交付訊息中的值核對。尚未登入時，你方自行執行 `npx wrangler login`，再跑一次 `npx wrangler whoami`。若有多個帳戶，將 `CLOUDFLARE_ACCOUNT_ID` 設為你選定的帳戶 ID 後再往下做。若任何步驟要求升級或付費，先停，不啟用。

## 2. 一次性正式設定

1. 執行 `npx wrangler pages project list`。下列 `novel-library` 是技術代號，不是站名、也不用買網域。若已有你方為小說站建立的同名專案，確認它是 Direct Upload、正式分支是 `main`；符合才沿用，不要重建。若屬於別的專案或用途不明，停止，不要把它覆蓋。
2. 新專案才需要 `npx wrangler pages project create novel-library --production-branch main`。建立一個空的**正式**資料庫；不能套用到預覽或其他專案。若已有同名資料庫或曾部分執行，先查 `npx wrangler d1 list`，不要對未確認的資料庫重跑初始化。

```sh
npx wrangler d1 create novel-library-production --update-config=false
npx wrangler d1 info novel-library-production
```

3. 在工作副本的 `wrangler.toml`，保留 `binding = "DB"`，把頂層 `database_name` 改為 `novel-library-production`，`database_id` 改為剛建立的正式 ID。保留 `[env.preview]` 的空綁定，不提交個人設定。

```sh
npx wrangler d1 execute novel-library-production --remote --file=sync-cloudflare/schema-v17.sql
npx wrangler d1 execute novel-library-production --remote --command 'SELECT count(*) AS accounts FROM accounts; SELECT paused FROM library_control WHERE id=1;'
```

新資料庫的 `accounts` 和 `paused` 都應是 0。不符就停，不修改資料。

4. Cloudflare Dashboard → Workers & Pages → `novel-library` → Settings → Variables and Secrets。選 **Production**，新增兩個 **Secret**：`ADMIN_BOOTSTRAP_SECRET`（首次建站長帳號使用）及 `SERVER_PEPPER`（驗證登入使用）。各自從你方密碼管理器產生不同的長隨機值，保存於你方；不要檢入 Git 或貼到聊天。`SERVER_PEPPER` 必須維持不變，換值會使現有帳號無法登入。不要使用預覽的密鑰。

## 3. 部署正式站

工作目錄應是 `webnovel-release`，要上傳的只有 `dist` 和 Wrangler 自動收錄的 Pages Functions，不是整個 GitHub 儲存庫。不要使用預覽 ZIP 或拖放上傳。

```sh
npx wrangler pages deploy dist --project-name novel-library --branch main --commit-hash "$(git rev-parse HEAD)"
npx wrangler pages deployment list --project-name novel-library --environment production
```

回傳 Dashboard 專案 Overview 顯示的正式站網址（`pages.dev`），不用回傳任何秘密。收到後我會從外部核對部署版本及未登入封鎖，不會要求你做試辦。站方本人在正式站的 `/admin` 建立管理員，使用你方剛設的首次設定密鑰，登入及解鎖密碼分開。下載管理金鑰備份並離線保管，確認保存後，可移除首次設定密鑰；**不要移除 `SERVER_PEPPER`**。僅匯入你有權提供的書籍。舊 GitHub 站及六本樣書不在新版上傳內容內；等正式網址核對後，再安排撤下舊公開入口及樣書，避免先斷線。

## 4. 維護與意外處理

- 書籍、邀請、帳號停用及重發授權在 `/admin` 操作，不需重新部署。留白可發一般邀請；填指定名稱可先建立待開通帳號；對方用一次性邀請碼／連結自訂登入及解鎖密碼。
- 程式及預設設定在獨立 GitHub 分支準備。Cloudflare 不會因 GitHub 提交自動發布。之後用確認過的版本重建 `dist`，由你方以相同 CLI 指令部署，不用每次打開 Dashboard。帳戶、付費、網域、密鑰和改綁資料庫均由你方處理。
- 懷疑書庫金鑰外洩：在 `/admin` 暫停讀者存取，停用不再授權的帳號，再用管理員解鎖密碼啟動「更換金鑰並重加密全部書籍」。完成後另存新版備份，向要保留的讀者逐一重發授權，再恢復讀取。讀者用原帳號及原解鎖密碼接受新授權，原進度與設定保留。先前已取得的明文或金鑰無法收回。若容量或上傳失敗，舊書庫不切換；保留暫停，取消未發布草稿後查原因，勿回退到較舊金鑰。換鑰前用 `npx wrangler d1 info novel-library-production` 檢查容量，保留足以另存一份全書庫密文的空間。Free 的資料庫上限是 500 MB；容量不足不要自動升級。
- 已有舊正式版本且只有程式故障：Pages 專案 → Deployments → 上次可用的正式版本 → **Rollback to this deployment**。Pages 回退不會還原 D1、帳號、密鑰或權限；不要把程式回退當成資料庫還原。`/admin` 的書庫版本回退只允許同一金鑰代。
- 第一次部署沒有舊正式版本。若需下線且進不了 `/admin`，以下指令只發布靜態維護頁，保留 D1 並暫停整站 Functions。修正後用原工作目錄的正式部署指令恢復。若無法確認目前 Cloudflare 帳戶及目標專案，先停。

```sh
ROOT="$PWD"
STOP="$(mktemp -d)"
cp ops/maintenance.html "$STOP/index.html"
(cd "$STOP" && node "$ROOT/node_modules/wrangler/bin/wrangler.js" pages deploy . --project-name novel-library --branch main)
```

## 仍要清楚的界線

正式版是連線閱讀；登出、清除網站資料或換裝置可能須重新登入及解鎖。請保存兩組密碼與復原碼。實體 iPhone Safari 和你方 Cloudflare Free 的實際容量／執行時間未在本機量得，不把本機結果當成實機或零費用保證。密文保護無法防止被惡意替換的前端讀取你輸入的資料，因此核對部署 commit 和管理部署權限很重要。

官方文件：[Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/) · [Bindings and secrets](https://developers.cloudflare.com/pages/functions/bindings/) · [Wrangler configuration](https://developers.cloudflare.com/pages/functions/wrangler-configuration/) · [D1 commands](https://developers.cloudflare.com/d1/wrangler-commands/) · [D1 limits](https://developers.cloudflare.com/d1/platform/limits/) · [Pages rollbacks](https://developers.cloudflare.com/pages/configuration/rollbacks/)

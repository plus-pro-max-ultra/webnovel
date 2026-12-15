# 小說站 v1.7 · Cloudflare 由站方操作

這是預覽部署手冊，不是正式上線通知。先用空的測試資料庫和自製短文驗證，不匯入正式書籍或讀者。Cloudflare 帳號、帳單、權限、部署及平台設定均由站方操作；不用交出 Cloudflare 帳密或權杖。站務日常（書籍、邀請、讀者帳號）走網站的 `/admin`，不必登入 Cloudflare。

## 1. 第一次：只部署預覽

以電腦終端機執行。下列 `novel-library`、`novel-library-preview` 是臨時技術名稱，確定與帳戶內既有專案不衝突才建立。若 Cloudflare 要求付費方案，停下來，不啟用。

```sh
# 使用本次交付的版本。不要用 main，也不要把整個 GitHub repo 當成發布目錄。
git clone --branch production-shared-library-v17 --single-branch https://github.com/plus-pro-max-ultra/webnovel.git
cd webnovel
npm ci
npm test
npm run stage
npx wrangler whoami
```

若尚未登入，在你的電腦執行 `npx wrangler login`；瀏覽器核准後重跑 `npx wrangler whoami`。多個帳戶時先核對擁有者，再在終端機設定 `CLOUDFLARE_ACCOUNT_ID` 為你選定的帳戶 ID。若看見非預期帳戶或專案，停止。第一次才需建立資源：

```sh
npx wrangler pages project create novel-library --production-branch main
npx wrangler d1 create novel-library-preview --update-config=false
```

建立 D1 後，把 D1 指令回傳的 `database_id` 帶入這份工作副本的 `wrangler.toml`，將 `database_name` 改成 `novel-library-preview`。保留 `binding = "DB"`，不要提交這份個人設定。此工作副本目前只綁測試資料庫，不得用它部署 `main`。執行前確認列出的資料庫 ID 屬於 `novel-library-preview`：

```sh
npx wrangler d1 list
npx wrangler d1 execute novel-library-preview --remote --file=sync-cloudflare/schema-v17.sql
```

Cloudflare Dashboard → Workers & Pages → `novel-library` → Settings → Variables and Secrets。選 **Preview**，新增兩個 **Secret**：`ADMIN_BOOTSTRAP_SECRET`（一次性站長設定密鑰）和 `SERVER_PEPPER`（伺服器用的長期秘密）。兩者各用密碼管理器產生獨立的長隨機值。保留 `SERVER_PEPPER`，隨意更換會讓舊帳號無法登入。兩者不寫入 Git、不在聊天貼出。若預覽網址啟用 Cloudflare Access，先核對費用與預覽環境作用範圍；未限制前，預覽殼層本身可能公開，只能使用虛構測試資料。

```sh
# 若指令或畫面顯示 production，取消，不要繼續。
npx wrangler pages deploy dist --project-name novel-library --branch acceptance-v17 --commit-hash "$(git rev-parse HEAD)"
```

只回傳 Wrangler 顯示的預覽網址（不用回傳任何秘密）。部署成功只代表檔案上傳，並非完成驗收。先核對 `/build-id.txt` 等於本機 `dist/build-id.txt`，再測未登入不能讀 `/api/library/catalog`（401），由站方進 `/admin` 建首個測試管理帳號；登入密碼、解鎖密碼須不同。保存測試復原資料，不把它和正式資料混用。驗收測試包括 TXT / EPUB、第二裝置登入與解鎖、兩位讀者看同一份書庫但讀取不同進度、邀請過期／撤銷、停用後重新整理拿不到新內容，以及 iPhone Safari。Cloudflare Free 的 CPU、請求與 D1 空間也要在此環境量測。路由或密鑰配置錯誤先修正，再重發 Preview，不發 main。

## 2. 日常更新：準備、批准和操作分開

- 書籍、邀請、帳號停用：站方在 `/admin` 操作，不需要第二次平台授權或部署。帳號停用只阻止新的登入、讀取；已解密的副本無法收回。
- 網頁文字、修錯及一般預設值：先在獨立 GitHub 分支準備、測試。GitHub 沒有連 Cloudflare 自動發布；站方從指定 commit 建置並在自己的終端機執行部署。不必反覆打開 Dashboard，也不必交出權杖。
- 版面、功能、資料、登入、權限、安全設定等重大變更：同一份提交先發 Preview 給站方驗收。站方批准後，才由站方另跑正式部署。尚未批准時，不執行任何 `--branch main`。
- Cloudflare 帳戶、成員、密鑰、帳單、網域 DNS、平台設定、刪除資源：都是站方的操作。變更前先確認環境名稱；費用或帳戶範圍有變就先停。

## 3. 正式部署與回退：預覽驗收後才做

此版尚未取得正式部署批准。正式部署前，另建一個獨立的正式 D1，套用已確認的正確 schema，將正式環境的 `DB` 指到正式 D1、預覽環境的 `DB` 固定指到預覽 D1。Wrangler 設定採頂層正式 binding、`[[env.preview.d1_databases]]` 獨立預覽 binding；兩個環境各自保存秘密。核對帳戶、專案、資料庫 ID、發布 commit 與 `build-id.txt`；使用驗收過的相同 commit 和新建的乾淨 `dist`。只有收到正式批准後才以 `--branch main` 部署。不能把測試讀者、測試書、測試密鑰搬到正式環境。

若只是網站程式有問題，站方到 Pages 專案 → Deployments → 已驗證的上個正式部署右側 ⋯ → **Rollback to this deployment**。第一次正式部署沒有舊正式版可回退。Pages 回退不回復 D1、密鑰、帳號或授權；資料庫遷移若不向後相容，先停下來，不可用盲目回退取代復原計畫。書庫內容回退是 `/admin` 的另一個操作，只回同一把書庫金鑰下已發布的版本，不恢復被停用的帳號。

## 本機驗證（不連 Cloudflare 帳戶）

`npm ci`、`npm test`、`npm run stage`。建立已被 Git 忽略的 `.dev.vars`，用拋棄式測試值 `ADMIN_BOOTSTRAP_SECRET=dev-bootstrap-secret` 與 `SERVER_PEPPER=dev-pepper` 各一行。執行 `bash tests/test-local.sh`；若電腦有 Google Chrome，另執行 `bash tests/test-local.sh tests/e2e-browser.mjs`。測試值不能用於 Cloudflare 預覽或正式環境。重新建置前把舊 `dist` 移走，避免混入上版檔案。

## 尚未放行的項目

正式資料、真機 Safari、雲端效能與備份／復原演練尚未驗收。瀏覽器版目前以線上使用為主；不可把預覽當離線閱讀承諾。讀者自助註冊只透過邀請開通；站方逐一預建完整帳密與完整金鑰輪替工作流仍不是這個版本已驗收的功能。網站可保護資料庫中的密文，不能防止惡意替換前端後攔截解鎖；所以保護部署權限、核對 commit 及預覽尤其重要。

官方參考：[Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/) · [Preview deployments](https://developers.cloudflare.com/pages/configuration/preview-deployments/) · [Pages bindings and secrets](https://developers.cloudflare.com/pages/functions/bindings/) · [Wrangler configuration](https://developers.cloudflare.com/pages/functions/wrangler-configuration/) · [D1 CLI](https://developers.cloudflare.com/d1/wrangler-commands/) · [Rollbacks](https://developers.cloudflare.com/pages/configuration/rollbacks/)

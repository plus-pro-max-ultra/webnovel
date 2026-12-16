# 小說站 v1.7 · 正式站維運手冊

正式站已上線：https://novel-library-buz.pages.dev 。2026-12-16 由 Instinct 以站方核發的限定範圍 API 權杖完成首次部署，程式提交 `46aefa601b752cf4e57ea436bf6d3ad14f72b509`，build ID `498708c36ae23bff2d45945fbb3e68fb59663b5a4ba7f27515de7c8adf61bc07`。日後發布預設走權杖路線；後台 ZIP 上傳是手動備援，Wrangler 是第二備援。r4 及以前的逐步終端機指引是歷史記錄，詳見第 6 節。

## 1. 現況與資源

- Cloudflare 帳戶 ID：`83667255720f4424da2b8f217a6d9cfa`
- Pages 專案：`novel-library`（Direct Upload，production branch `main`），正式網址 https://novel-library-buz.pages.dev
- D1：`novel-library-production`，ID `c0858c73-f8c1-4658-ad86-3ee08c4709c5`（region WNAM）。結構由 `sync-cloudflare/schema-v17.sql` 初始化，部署時驗證 accounts = 0、paused = 0
- Production 綁定：`DB` → 上述 D1；相容日期 `2026-12-01`
- Production 密鑰：`ADMIN_BOOTSTRAP_SECRET`（站長建號並備份後移除）、`SERVER_PEPPER`（長期保留不變，更換會讓所有已有帳號無法登入）。值由 Instinct 產生並存入保管庫，站方持有備份連結
- API 權杖：帳號層級，權限 Cloudflare Pages: Edit 與 D1: Edit，2027-03-16 到期。站方可隨時在 Cloudflare 後台撤銷；每個 API 動作都留在 Cloudflare 稽核紀錄

站方待辦：到正式站 `/admin` 用 bootstrap 密鑰建立站長帳號，登入與解鎖密碼分開，離線保存金鑰備份及復原碼，回報完成。完成後由 Instinct 從 Production 移除 `ADMIN_BOOTSTRAP_SECRET`。

## 2. 日後發布（預設：權杖路線）

站方提出要改網頁文字、版面、功能或程式內預設值；Instinct 從固定提交建置、本機測試、用權杖部署，並回報新的 build ID；站方開正式站 `/build-id.txt` 核對。站方不需終端機、不需上傳、不需碰 GitHub。書籍匯入、邀請、讀者帳號、停用與換鑰走 `/admin`，不需要部署。資料結構變更依該次版本的備份與遷移指引，不重跑初始 schema。

## 3. 手動備援一：後台 ZIP 上傳

權杖路線不可用時，站方可在後台手動發布：

1. 使用當次交付的發布 ZIP。核對檔名、提交、SHA-256、`build-id.txt`；ZIP 最外層要有 `index.html`、`_worker.js`、`_routes.json`、`build-id.txt`。解壓只供核對；上傳原 ZIP，不用舊預覽包、原始碼 ZIP 或自行重打包。
2. 核對 Cloudflare 帳戶、`novel-library` 專案、Production 的 `DB` 綁定與密鑰名稱後，點 **Create a new deployment**、選 **Production**、上傳原 ZIP，站方確認後再按部署。若是 Preview、錯誤專案、警告或要求付費，先停。
3. 部署頁應顯示 Production 成功，正式站 `/build-id.txt` 應與當次交付值一致。

## 4. 手動備援二：Wrangler

後台也無法使用時，由站方用當次核對的程式提交、乾淨工作目錄，並核對 `wrangler.toml` 頂層的正式 DB 綁定後執行。每步說明與 r4 相同；部署前置錯誤先停，不重跑 D1 初始化。

```sh
npm ci
npm run stage
cat dist/build-id.txt
npx wrangler whoami
npx wrangler pages deploy dist --project-name novel-library \
  --branch main --commit-hash "$(git rev-parse HEAD)"
npx wrangler pages deployment list --project-name novel-library \
  --environment production
```

`cat dist/build-id.txt` 的輸出要與當次交付的 build ID 完全一致才繼續；不一致表示建錯版本。`whoami` 應顯示站方帳戶。

## 5. 故障處理與回退

- 修正發布失敗：保留現有部署和錯誤記錄，先核對 ZIP、Production、`DB` 綁定；不輪換密鑰或改用其他資料庫試錯。
- 回退程式：無論先前用權杖、ZIP 或 Wrangler 發布，均可在 Pages → Deployments → 可用的上一個正式部署 → **Rollback to this deployment**。不會還原 D1、帳號、密鑰或權限。書庫內容回退是 `/admin` 的另一件事，只能在同一金鑰代操作。
- 懷疑金鑰外洩：`/admin` 先暫停一般讀者並停用不再授權的帳號。確認 D1 還能另放一份書庫密文後，更換金鑰並重加密；下載新版備份，向保留的讀者逐一重發授權，再恢復讀取。原進度與設定保留，已解密的副本無法收回。若換鑰失敗就保持暫停，不回退到舊金鑰。Free 單一 D1 上限 500 MB；容量不足先停，不自動付費。
- 權杖疑似外洩：站方在 Cloudflare 後台撤銷該權杖即失效，之後可改用後台 ZIP 手動發布，或另發新權杖。

## 6. 歷史記錄：首次設定（2026-12-16 完成）

r4 規劃站方在終端機做一次性設定（建專案、建 D1、初始化結構、後台設綁定與密鑰、上傳 ZIP）；實際改由權杖路線完成同等步驟，結果即第 1 節的資源清單。完整的逐步終端機指引封存在手冊 r4（報告網站封存區），重建環境時可依 r4 或第 1 節清單重做。若帳號遷失或需異地重建：建新專案與 D1、重跑 schema、重新設定綁定與密鑰（SERVER_PEPPER 須用原值，否則已有帳號無法登入）、部署當次 ZIP。

官方說明：[Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/) · [D1 綁定與密鑰](https://developers.cloudflare.com/pages/functions/bindings/) · [Pages API](https://developers.cloudflare.com/pages/configuration/api/) · [回退](https://developers.cloudflare.com/pages/configuration/rollbacks/)

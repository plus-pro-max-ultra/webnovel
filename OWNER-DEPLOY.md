# 小說站 v1.7 · 站方從 Cloudflare 後台發布

預設方式：站方拿到核對過的 ZIP，在自己帳戶的 Direct Upload 專案選 **Production**，再按部署。只在第一次初始化 D1 時需要在站方電腦執行 Wrangler，或在啟用下文的正式發布備援時才用終端機。Cloudflare Production 密鑰仍在後台設定，不在終端機輸入；不要與他人分享帳密或權杖。不連接 Git 自動部署，不需預覽發布。

## 1. 第一次才做：核對程式版本、建立專案和初始化 D1

Mac 使用 Node.js 22；在新目錄取得程式。首次發布的程式版本固定在下列提交。分支上後續的手冊更新不改變這個程式版本，不要把手冊提交當成發布提交。

```sh
node --version
git clone --branch production-shared-library-release --single-branch \
  https://github.com/plus-pro-max-ultra/webnovel.git webnovel-release
cd webnovel-release
git switch --detach 46aefa601b752cf4e57ea436bf6d3ad14f72b509
git rev-parse HEAD
npm ci
npx wrangler whoami
```

`HEAD` 應為上述提交；`whoami` 應是站方指定的 Cloudflare 帳戶。需要登入時在自己的電腦執行 `npx wrangler login` 後重查；有多個帳戶時先確認 `CLOUDFLARE_ACCOUNT_ID` 指向正確帳戶。要求升級或付費、版本或帳戶不合，都先停。

```sh
npx wrangler pages project list
```

若已有站方為小說站設立的 `novel-library` Direct Upload 專案，確認用途正確再沿用；不要覆蓋其他專案。只有確定沒有此專案時，才執行 `npx wrangler pages project create novel-library --production-branch main`。這會建立空專案，不部署檔案、不碰其他專案或網域。

第一次建立空正式資料庫才執行 `npx wrangler d1 create novel-library-production --update-config=false`。若名稱已存在或以前做過一半，先查 `npx wrangler d1 list` 及 `npx wrangler d1 info novel-library-production`；對象不明或已有資料就先停，不重新初始化。保留本機 `wrangler.toml` 頂層的 `binding = "DB"`，將 `database_name` 及 `database_id` 改為正式 D1 的名稱及剛建立的 ID。保留空的預覽綁定，不提交本機配置。

```sh
npx wrangler d1 execute novel-library-production --remote \
  --file=sync-cloudflare/schema-v17.sql
npx wrangler d1 execute novel-library-production --remote \
  --command 'SELECT count(*) AS accounts FROM accounts;'
npx wrangler d1 execute novel-library-production --remote \
  --command 'SELECT paused FROM library_control WHERE id=1;'
```

第一條初始化；後兩條應各回傳 `0`，不寫入資料。不符就先停、保留錯誤，不刪資料。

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
- Wrangler 正式發布備援：只在後台路線無法使用時，由站方用當次確認的程式提交、新工作目錄與已核對的正式 DB 頂層綁定執行。舊部署若使用 Wrangler 設定當來源，同一欄位可能無法在 Dashboard 編輯；改動前核對原設定。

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

正式版需連線。若換裝置、登出或清除網站資料，可能須重新登入與解鎖。預編譯 ZIP 已在本機核對，Cloudflare 實際部署、Free 方案用量及 iPhone Safari 並未由本機驗證代替。

官方說明：[Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/) · [D1 綁定與密鑰](https://developers.cloudflare.com/pages/functions/bindings/) · [Wrangler 設定](https://developers.cloudflare.com/pages/functions/wrangler-configuration/) · [回退](https://developers.cloudflare.com/pages/configuration/rollbacks/)

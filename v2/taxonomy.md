# 書海分類與內容標籤

2026-12-14 核對。來源是晉江公開作品庫與手機網站，不是作品目錄同步，也不是作者後台規則。

- [手機版進階搜尋](https://m.jjwxc.net/assort)與[桌面版作品庫](https://www.jjwxc.net/bookbase.php)：原創性 2、性向 5、視角 9、時代 4、類型 21、進度 2。類型聯集採桌面完整選項，包含童書類；手機版有較少選項。
- [作品庫公開標籤資料](https://www.jjwxc.net/lib/getattrib.php?jsonpcallback=success_jsonpCallback20140350)：279 個可查詢標籤。以手機進階搜尋的 DOM 逐一比對標籤 ID 與簡體原名，279 個完全一致；包括仍能查詢但來源狀態不為 1 的 8 個。`taxonomy.js` 保存來源 ID、繁體名稱、簡體名稱、來源 nature/status 欄位和來源年齡標記；不把未有明文的內部分類碼當成已知語義，也不抄錄來源釋義。篩選的「包含」和「排除」都可各自選任一／全部。
- 公開頻道：[言情](https://www.jjwxc.net/fenzhan/yq/)、[古言](https://m.jjwxc.net/channel/index/gy)、[現言](https://m.jjwxc.net/channel/index/xy)、[純愛](https://m.jjwxc.net/channel/index/dm)、[衍生](https://m.jjwxc.net/channel/index/tr)、[無CP+](https://m.jjwxc.net/channel/index/nocp_plus)、[百合](https://m.jjwxc.net/channel/channel/bhxs)、[多元](https://m.jjwxc.net/channel/channel/dy)。頻道用獨立的多值編輯歸類：衍生純愛等可以在不同分站出現，不能由單一書籍面向反推晉江內部頻道規則。
- 書架與分類視覺由使用者提供的三張晉江 App 畫面定錨。本站使用本機收藏、暫放、已讀、收藏作者及自訂書單；不冒充有雲端追蹤、VIP、會員、付費、下載或版權服務。現有六本為本站試讀資料，作品的分類及標籤為本預覽設定，書目與數量不是晉江資料；的確沒有作品的頻道保留空狀態。
- 排行按本站樣本熱度排序，免費只有現有試讀作品；中短篇門檻為本站預覽自訂（30 萬字以下），非晉江營運規則。未複製晉江會員活動、積分、收藏基準或讀者社交功能。

分類及標籤資料是快照。更新前重新比對官方手機與桌面來源，只取公開欄位，資料不在瀏覽器執行遠端 JS。

最近閱讀會記錄由預覽書籍頁開啟的章節；進入現行閱讀器後的段落和進度仍由現行站管理，不在預覽內同步。

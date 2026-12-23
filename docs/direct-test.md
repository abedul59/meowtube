# 直連播放測試頁（`/direct-test`）

- 🟠 原本的：影片經過 Render 的 `meowtube-api`。
- 🟢 新的：瀏覽器直接向 Telegram 取得影片，不經過任何主機。

這一頁只新增檔案，沒有改動既有頁面，也不會寫入觀看進度。

## 復原

1. 每台測試過的裝置：在測試頁按「登出並清除測試資料」。
   也可以在 Telegram 的「設定 → 裝置」移除「MeowTube 測試頁」。
2. 尚未合併到 `main`：正式站沒有任何改變，刪除測試分支即可。
3. 已合併到 `main`：對加入測試頁的那個 commit 執行 `git revert`，再推送。

原本的 Render 服務在新方式確認可用之前，請勿關閉。

## 新增的檔案

- `pages/direct-test.vue`
- `composables/useTelegramDirect.js`
- `utils/telegramRangeSource.js`
- `public/direct-test-sw.js`
- `package.json` 與 `package-lock.json` 的 `@mtcute/web`

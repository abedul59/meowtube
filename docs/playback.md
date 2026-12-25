# 播放方式

- 🟠 原本的：影片經過 Render 的 `meowtube-api`。
- 🟢 新的：瀏覽器直接向 Telegram 取得影片，不經過任何主機。

在「後台 → 播放方式」選擇「兩者並用」（預設）、「只用原本的」或「只用新的」。
播放方式保存在每台裝置，彼此獨立。

「兩者並用」先使用直連。連線或播放失敗，或超過 20 秒沒有回應時，會改用 Render。
播放器下方會標示目前的方式，也可以手動切換。

直連中斷時會自動重新連接。改用 Render 時，會同時詢問所有線路並選用先回應的；
5 分鐘內播放成功的線路會直接沿用。

上傳影片使用相同的規則。

兩種方式的優缺點列在「後台 → 播放方式 → 新舊方式比較」。

## 讓所有裝置免登入（機器人）

1. 在 Telegram 找 @BotFather，用 `/newbot` 建立機器人並取得 Token。
2. 把機器人加入影片群組（及私密群組），設為管理員。播放和上傳不需要額外權限。
3. 在 Vercel 的 Production 環境新增下列變數，然後重新部署。

| 變數 | 內容 |
|---|---|
| `NUXT_TELEGRAM_API_ID` | 與 Render 的 `API_ID` 相同 |
| `NUXT_TELEGRAM_API_HASH` | 與 Render 的 `API_HASH` 相同 |
| `NUXT_TELEGRAM_BOT_TOKEN` | BotFather 提供的 Token |
| `NUXT_TELEGRAM_PUBLIC_GROUP_ID` | 與 Render 的 `TARGET_GROUP_ID` 相同 |
| `NUXT_TELEGRAM_SECRET_GROUP_ID` | 與 Render 的 `SECRET_TELEGRAM_CHAT_ID` 相同（可省略） |

這些值會提供給已輸入進站密碼的瀏覽器。知道進站密碼的人可以取得機器人的 Token，
因此機器人只應加入影片群組。刪除 `NUXT_TELEGRAM_BOT_TOKEN` 並重新部署，即恢復為各裝置登入。

## 復原

- 立即停用直連：後台選「只用原本的」，並按「登出並清除這台裝置的登入資料」。
- 完全移除：對相關 commit 執行 `git revert`，再推送到 `main`。

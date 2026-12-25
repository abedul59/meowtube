<script setup>
const rows = [
  { topic: '影片路徑', direct: 'Telegram → 您的瀏覽器', render: 'Telegram → Render 主機 → 您的瀏覽器' },
  { topic: '費用', direct: '免費，不需要主機', render: '免費方案；超過額度可能收費或暫停' },
  { topic: '流量上限', direct: '沒有主機流量上限', render: '每個 Render 帳號每月約 5 GB' },
  { topic: '開始播放', direct: '不需等待喚醒', render: '閒置 15 分鐘會休眠，喚醒約需 1 分鐘' },
  { topic: '使用前設定', direct: '設定一次機器人；未設定時每台裝置各登入一次', render: '各主機分別設定與更新' },
  { topic: '瀏覽器需求', direct: '需要較新的瀏覽器；無痕模式可能無法使用', render: '一般瀏覽器都可使用' },
  { topic: '同時使用', direct: '每台裝置一次限一個分頁，新開的分頁會接手', render: '不限分頁' },
  { topic: '上傳影片', direct: '單檔上限 2 GB，直接傳到 Telegram', render: '需要 API 支援；目前的 API 程式沒有上傳功能' },
  { topic: '投放到電視', direct: '可能無法使用', render: '較可能可用，視裝置而定' },
  { topic: '安全性', direct: '需要進站密碼；知道密碼的人可能取得機器人 Token', render: '沒有驗證，知道 API 網址的人就能看影片' },
  { topic: '主要風險', direct: 'Telegram 限速，或更改連線規則', render: '額度用完、主機休眠，或多帳號被停用' }
]
const shared = [
  '影片都存放在 Telegram。群組或帳號出問題時兩種方式都會失效，重要影片請另外備份。',
  '建議使用 MP4（H.264＋AAC）。MKV、HEVC 等格式不一定能播放。',
  '從網站刪除影片可能只移除片單，Telegram 上的檔案請到群組確認。',
  '電腦版 Go 上傳程式獨立運作，不受這裡的選擇影響。'
]
</script>

<template>
  <details class="rounded-lg border border-gray-600 p-4" data-test="comparison">
    <summary class="cursor-pointer font-bold">新舊方式比較</summary>
    <div class="mt-4 space-y-4 text-sm">
      <div class="overflow-x-auto">
        <table class="w-full min-w-[36rem] border-collapse text-left">
          <thead>
            <tr class="border-b border-gray-500">
              <th scope="col" class="p-2">項目</th>
              <th scope="col" class="p-2 text-emerald-300">🟢 新的：直連 Telegram</th>
              <th scope="col" class="p-2 text-amber-300">🟠 原本的：經過 Render</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in rows" :key="row.topic" class="border-b border-gray-700 align-top">
              <th scope="row" class="whitespace-nowrap p-2">{{ row.topic }}</th>
              <td class="p-2 text-gray-200">{{ row.direct }}</td>
              <td class="p-2 text-gray-200">{{ row.render }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div>
        <h3 class="font-bold">兩種方式都要注意</h3>
        <ul class="list-disc space-y-1 pl-5 text-gray-200">
          <li v-for="item in shared" :key="item">{{ item }}</li>
        </ul>
      </div>
      <p class="text-gray-300">整理於 2026 年 12 月。Render 的額度與規則可能變動，請以官網為準。</p>
    </div>
  </details>
</template>

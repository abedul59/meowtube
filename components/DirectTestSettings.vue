<script setup>
const { enabled, setEnabled } = useDirectTestToggle()
</script>

<template>
  <section aria-labelledby="direct-test-title" class="mb-8 space-y-3 rounded-xl border-2 border-dashed border-emerald-500 bg-gray-800 p-5 text-white">
    <h2 id="direct-test-title" class="text-xl font-bold">🧪 測試功能：直連 Telegram 播放</h2>
    <p class="text-sm text-gray-300">比較原本和新的播放方式。開關只影響目前這台裝置，不會改變正式的播放頁。</p>
    <label class="flex w-fit cursor-pointer items-center gap-3 font-bold">
      <input type="checkbox" role="switch" class="h-5 w-5" :checked="enabled" :disabled="enabled === null"
        @change="setEnabled($event.target.checked)">
      {{ enabled ? '測試已開啟' : '測試已關閉' }}
    </label>
    <!-- 使用一般連結完整載入頁面，讓 Service Worker 能接管測試頁。 -->
    <a v-if="enabled" href="/direct-test" class="inline-block rounded-lg bg-emerald-400 px-4 py-2 font-bold text-gray-900">
      打開測試頁
    </a>
  </section>
</template>

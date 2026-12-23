<script setup>
import { onMounted, ref } from 'vue'

const { getMode, setMode } = usePlaybackSettings()
const mode = ref('')
onMounted(() => { mode.value = getMode() })
</script>

<template>
  <section id="playback" aria-labelledby="playback-settings-title" class="mb-8 space-y-5 rounded-xl border border-gray-700 bg-gray-800 p-5 text-white">
    <div>
      <h2 id="playback-settings-title" class="text-xl font-bold">播放方式</h2>
      <p class="text-sm text-gray-300">這裡的設定只影響目前這台裝置，上傳和刪除影片也使用相同方式。</p>
    </div>

    <fieldset class="space-y-2">
      <legend class="sr-only">選擇播放方式</legend>
      <label v-for="option in PLAYBACK_MODES" :key="option.id" class="flex cursor-pointer items-start gap-3 rounded-lg border p-3"
        :class="mode === option.id ? 'border-emerald-400' : 'border-gray-600'">
        <input v-model="mode" type="radio" name="playback-mode" :value="option.id" class="mt-1" @change="setMode(option.id)">
        <span><strong class="block">{{ option.label }}</strong><span class="text-sm text-gray-300">{{ option.description }}</span></span>
      </label>
    </fieldset>

    <div v-if="mode && mode !== 'render'" class="space-y-3 border-t border-gray-700 pt-4">
      <h3 class="font-bold">🟢 新的方式：Telegram 登入</h3>
      <TelegramLogin />
    </div>

    <PlaybackComparison />

    <NuxtLink to="/direct-test" class="inline-block text-sm underline">打開比較測試頁</NuxtLink>
  </section>
</template>

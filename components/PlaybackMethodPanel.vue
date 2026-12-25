<script setup>
defineProps({
  playback: { type: Object, required: true }
})
</script>

<template>
  <div v-if="playback.method" class="flex flex-wrap items-center gap-3 rounded-lg border bg-gray-800 p-3 text-sm"
    :class="playback.method === 'render' ? 'border-amber-500' : 'border-emerald-500'">
    <strong :class="playback.method === 'render' ? 'text-amber-300' : 'text-emerald-300'" data-test="method">
      {{ playback.method === 'render' ? (playback.lineNumber ? `🟠 原本的方式：Render 線路 ${playback.lineNumber}` : '🟠 原本的方式：尋找線路中（主機休眠時最多約 1 分鐘）') : '🟢 新的方式：直連 Telegram' }}
    </strong>
    <button type="button" class="rounded border border-gray-500 px-3 py-1 text-white hover:bg-gray-700 disabled:opacity-50"
      :disabled="playback.switching" @click="playback.method === 'render' ? playback.useDirect() : playback.useRender()">
      {{ playback.method === 'render' ? '改用新的方式' : '改用原本的方式' }}
    </button>
    <p v-if="playback.status" role="status" class="w-full break-words text-gray-200">
      {{ playback.status }}
      <NuxtLink v-if="playback.needsSetup" to="/admin#playback" class="underline">前往設定</NuxtLink>
    </p>
  </div>
</template>

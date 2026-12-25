<template>
  <div class="min-h-screen bg-gray-900 p-4 text-white md:p-8">
    <div class="mx-auto max-w-6xl space-y-6">
      <header class="space-y-2">
        <NuxtLink to="/admin#playback" class="text-sm text-gray-300 underline">返回後台</NuxtLink>
        <h1 class="text-2xl font-bold">播放測試：原本的 vs. 新的</h1>
        <p class="text-sm text-gray-300">這一頁不會更改影片或觀看進度。</p>
      </header>

      <label class="block space-y-1 rounded-xl border border-gray-700 bg-gray-800 p-4">
        <span class="font-bold">選擇影片</span>
        <select v-model="selectedKey" class="w-full rounded-lg border border-gray-500 bg-gray-900 p-3">
          <option value="">{{ listState }}</option>
          <option v-for="video in videos" :key="video.key" :value="video.key">{{ video.label }}</option>
        </select>
      </label>

      <div class="grid gap-6 lg:grid-cols-2">
        <section class="space-y-3 rounded-xl border-2 border-amber-500 bg-gray-800 p-4" data-test="old">
          <h2 class="text-lg font-bold text-amber-300">🟠 原本的：經過 Render</h2>
          <button class="action bg-amber-400" :disabled="!selected" @click="playOld">用原本的方式播放</button>
          <video v-if="oldId" ref="oldPlayer" :key="oldId" :src="apiBaseUrl ? `${apiBaseUrl}/stream/${oldId}` : undefined" controls playsinline
            autoplay class="player" @play="newPlayer?.pause()" @playing="markPlaying('old')"
            @loadedmetadata="handleLoadedMetadata" @error="tryNextLine" />
          <p v-if="timing.old" class="text-sm">開始播放花了 {{ timing.old }} 秒</p>
          <p v-if="oldMessage" role="status" class="text-sm text-amber-200">{{ oldMessage }}</p>
        </section>

        <section class="space-y-3 rounded-xl border-2 border-emerald-500 bg-gray-800 p-4" data-test="new">
          <h2 class="text-lg font-bold text-emerald-300">🟢 新的：瀏覽器直連 Telegram</h2>
          <TelegramLogin />
          <button v-if="telegram.user.value" class="action bg-emerald-400" :disabled="!selected || opening" @click="playNew">
            用新的方式播放
          </button>
          <video v-if="newVideo" ref="newPlayer" :key="newVideo.url" :src="newVideo.url" controls playsinline autoplay
            class="player" @play="oldPlayer?.pause()" @playing="markPlaying('new')" @error="onNewError" />
          <p v-if="timing.new" class="text-sm">開始播放花了 {{ timing.new }} 秒</p>
          <p v-if="newVideo" class="break-all text-sm text-gray-300">
            {{ newVideo.fileName || '未命名檔案' }}：已下載 {{ toMb(telegram.downloadedBytes.value) }}／{{ toMb(newVideo.size) }} MB
          </p>
          <p v-if="newError" role="alert" class="break-words text-sm text-red-300">{{ newError }}</p>
        </section>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'

const supabase = useSupabaseClient()
const telegram = useTelegramDirect()

const videos = ref([])
const listState = ref('載入影片清單中…')
const selectedKey = ref('')
const selected = computed(() => videos.value.find(video => video.key === selectedKey.value))

const oldPlayer = ref(null)
const oldId = ref(null)
const oldMessage = ref('')
const newPlayer = ref(null)
const newVideo = ref(null)
const newError = ref('')
const opening = ref(false)
const timing = reactive({ old: '', new: '' })
const startedAt = { old: 0, new: 0 }

const { apiBaseUrl, resetApiFailover, openLine, handleLoadedMetadata, tryNextLine } = useVideoApiFailover({
  videoPlayer: oldPlayer,
  resumeProgress: () => {},
  onMessage: message => { oldMessage.value = message },
  onExhausted: () => { oldMessage.value = '所有線路目前都無法使用，請稍後再試。' }
})

const toMb = bytes => (bytes / 1024 / 1024).toFixed(1)

function markPlaying(kind) {
  if (kind === 'old') oldMessage.value = ''
  timing[kind] ||= ((performance.now() - startedAt[kind]) / 1000).toFixed(1)
}

async function loadVideos() {
  const [movies, episodes] = await Promise.all([
    supabase.from('movies').select('id, title, tg_message_id').order('created_at', { ascending: false }),
    supabase.from('episodes').select('id, title, season, episode, tg_message_id, series(title)').order('season').order('episode')
  ])
  const error = movies.error ?? episodes.error
  videos.value = [
    ...(movies.data ?? []).map(movie => ({ key: `m${movie.id}`, label: `電影：${movie.title}`, messageId: Number(movie.tg_message_id) })),
    ...(episodes.data ?? []).map(item => ({
      key: `e${item.id}`,
      label: `影集：${item.series?.title ?? '未知影集'} S${item.season}E${item.episode} ${item.title ?? ''}`,
      messageId: Number(item.tg_message_id)
    }))
  ].filter(video => video.messageId > 0)
  listState.value = error ? `影片清單讀取失敗：${error.message}` : '請選擇影片'
}

function playOld() {
  newPlayer.value?.pause()
  resetApiFailover()
  oldMessage.value = '正在尋找可用的線路（主機休眠時最多約 1 分鐘）…'
  timing.old = ''
  startedAt.old = performance.now()
  oldId.value = selected.value.messageId
  void openLine()
}

async function playNew() {
  oldPlayer.value?.pause()
  newVideo.value = null
  newError.value = ''
  timing.new = ''
  startedAt.new = performance.now()
  opening.value = true
  try {
    newVideo.value = await telegram.openVideo(selected.value.messageId)
  } catch (error) {
    newError.value = describeTelegramError(error)
  } finally {
    opening.value = false
  }
}

function onNewError() {
  newError.value = `播放失敗：${telegram.streamError.value || newPlayer.value?.error?.message || '瀏覽器無法讀取或解碼影片'}`
}

onMounted(() => loadVideos().catch(error => { listState.value = `影片清單讀取失敗：${error.message}` }))
onBeforeUnmount(() => telegram.closeVideo())
</script>

<style scoped>
.action { border-radius: .5rem; padding: .65rem 1rem; font-weight: 700; color: #111827; }
.action:disabled { opacity: .45; }
.player { width: 100%; aspect-ratio: 16 / 9; border-radius: .5rem; background: #000; }
</style>

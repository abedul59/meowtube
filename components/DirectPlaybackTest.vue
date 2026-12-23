<template>
  <div class="min-h-screen bg-gray-900 p-4 text-white md:p-8">
    <div class="mx-auto max-w-6xl space-y-6">
      <header class="space-y-2">
        <nav class="flex gap-4 text-sm text-gray-300">
          <NuxtLink to="/" class="underline">返回主頁</NuxtLink>
          <NuxtLink to="/admin" class="underline">回後台關閉測試</NuxtLink>
        </nav>
        <h1 class="text-2xl font-bold">播放測試：原本的 vs. 新的</h1>
        <p class="text-sm text-gray-300">選一部現有影片，分別用兩種方式播放。這一頁不會更改影片或觀看進度。</p>
      </header>

      <section class="space-y-3 rounded-xl border border-gray-700 bg-gray-800 p-4">
        <h2 class="font-bold">1. 選擇影片</h2>
        <select v-model="selectedKey" aria-label="選擇影片" class="field">
          <option value="">{{ listState }}</option>
          <option v-for="video in videos" :key="video.key" :value="video.key">{{ video.label }}</option>
        </select>
      </section>

      <div class="grid gap-6 lg:grid-cols-2">
        <section class="space-y-3 rounded-xl border-2 border-amber-500 bg-gray-800 p-4" data-test="old">
          <h2 class="text-lg font-bold text-amber-300">🟠 原本的：經過 Render</h2>
          <button class="action bg-amber-400" :disabled="!selected" @click="playOld">用原本的方式播放</button>
          <video v-if="oldId" ref="oldPlayer" :key="oldId" :src="`${apiBaseUrl}/stream/${oldId}`" controls playsinline
            autoplay class="player" @play="newPlayer?.pause()" @playing="markPlaying('old')"
            @loadedmetadata="handleLoadedMetadata" @error="handleVideoError" />
          <p v-if="timing.old" class="text-sm">開始播放花了 {{ timing.old }} 秒</p>
          <p v-if="oldMessage" role="status" class="text-sm text-amber-200">{{ oldMessage }}</p>
        </section>

        <section class="space-y-3 rounded-xl border-2 border-emerald-500 bg-gray-800 p-4" data-test="new">
          <h2 class="text-lg font-bold text-emerald-300">🟢 新的：瀏覽器直連 Telegram</h2>

          <form v-if="telegram.prompt.value" class="space-y-3" @submit.prevent="answer">
            <label class="block space-y-1 text-sm">
              <span>{{ promptLabels[telegram.prompt.value] }}</span>
              <input :key="telegram.prompt.value" v-model.trim="promptValue" required class="field"
                :type="promptTypes[telegram.prompt.value]"
                :inputmode="telegram.prompt.value === 'code' ? 'numeric' : undefined"
                :autocomplete="promptAutocomplete[telegram.prompt.value]">
            </label>
            <button class="action bg-emerald-400">送出</button>
          </form>

          <form v-else-if="!telegram.user.value" class="space-y-3" @submit.prevent="login">
            <p class="text-sm text-gray-300">
              第一次使用請登入 Telegram。API_ID 和 API_HASH 與 Render 的設定相同。資料只存在這台裝置，請勿在別人的裝置登入。
            </p>
            <label class="block space-y-1 text-sm"><span>API_ID</span>
              <input v-model.trim="credentials.apiId" required inputmode="numeric" pattern="[0-9]+" autocomplete="off" class="field">
            </label>
            <label class="block space-y-1 text-sm"><span>API_HASH</span>
              <input v-model.trim="credentials.apiHash" required type="password" autocomplete="off" class="field">
            </label>
            <button class="action bg-emerald-400" :disabled="!!busy">連接 Telegram</button>
          </form>

          <template v-else>
            <p class="text-sm">已登入：{{ telegram.user.value.displayName }}</p>
            <label class="block space-y-1 text-sm"><span>存放影片的群組</span>
              <select v-model="groupId" class="field">
                <option value="">請選擇群組</option>
                <option v-for="group in groups" :key="group.id" :value="String(group.id)">{{ group.name }}</option>
              </select>
            </label>
            <button class="action bg-emerald-400" :disabled="!selected || !groupId || !!busy" @click="playNew">用新的方式播放</button>
            <video v-if="newVideo" ref="newPlayer" :key="newVideo.url" :src="newVideo.url" controls playsinline autoplay
              class="player" @play="oldPlayer?.pause()" @playing="markPlaying('new')" @error="onNewError" />
            <p v-if="timing.new" class="text-sm">開始播放花了 {{ timing.new }} 秒</p>
            <p v-if="newVideo" class="break-all text-sm text-gray-300">
              {{ newVideo.fileName || '未命名檔案' }}（{{ newVideo.mimeType }}）：已下載 {{ toMb(telegram.downloadedBytes.value) }}／{{ toMb(newVideo.size) }} MB
            </p>
          </template>

          <p v-if="busy" role="status" class="text-sm text-gray-300">{{ busy }}</p>
          <p v-if="telegram.notice.value" role="status" class="text-sm text-emerald-200">{{ telegram.notice.value }}</p>
          <p v-if="newError || telegram.streamError.value" role="alert" class="break-all text-sm text-red-300">
            {{ newError }} {{ telegram.streamError.value }}
          </p>
        </section>
      </div>

      <section class="space-y-3 rounded-xl border border-gray-700 bg-gray-800 p-4">
        <h2 class="font-bold">復原這台裝置</h2>
        <p class="text-sm text-gray-300">登出測試用的 Telegram 連線，並清除這一頁存在此裝置的資料。原本的播放功能不受影響。</p>
        <button class="action bg-gray-200" @click="resetDevice">登出並清除測試資料</button>
        <p v-if="resetMessage" role="status" class="text-sm">{{ resetMessage }}</p>
      </section>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'

const GROUP_KEY = 'meowtube_direct_test_group'
const promptLabels = { phone: '手機號碼（含國碼，例如 +886912345678）', code: 'Telegram 驗證碼', password: '兩步驟驗證密碼' }
const promptTypes = { phone: 'tel', code: 'text', password: 'password' }
const promptAutocomplete = { phone: 'tel', code: 'one-time-code', password: 'current-password' }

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
const busy = ref('')
const credentials = reactive({ apiId: '', apiHash: '' })
const promptValue = ref('')
const groups = ref([])
const groupId = ref('')
const resetMessage = ref('')
const timing = reactive({ old: '', new: '' })
const startedAt = { old: 0, new: 0 }

// 與正式播放頁使用相同的線路切換，但不讀寫觀看進度。
const { apiBaseUrl, resetApiFailover, handleLoadedMetadata, handleVideoError } = useVideoApiFailover({
  videoPlayer: oldPlayer,
  resumeProgress: () => {},
  onMessage: message => { oldMessage.value = message }
})

const toMb = bytes => (bytes / 1024 / 1024).toFixed(1)

function markPlaying(kind) {
  timing[kind] ||= ((performance.now() - startedAt[kind]) / 1000).toFixed(1)
}

function describeError(error) {
  const known = {
    API_ID_INVALID: 'API_ID 或 API_HASH 不正確。',
    PHONE_NUMBER_INVALID: '手機號碼格式不正確，請包含國碼。',
    PHONE_NUMBER_BANNED: '這個手機號碼已被 Telegram 停用。'
  }
  return known[error.text] ?? error.message ?? String(error)
}

async function run(label, task) {
  busy.value = label
  newError.value = ''
  try {
    await task()
  } catch (error) {
    console.error(error)
    newError.value = `失敗：${describeError(error)}`
  } finally {
    busy.value = ''
  }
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

const login = () => run('正在連接 Telegram…', async () => {
  await telegram.connect({ ...credentials })
  credentials.apiHash = ''
  busy.value = '正在讀取群組清單…'
  groups.value = await telegram.listGroups()
  const saved = localStorage.getItem(GROUP_KEY)
  if (groups.value.some(group => String(group.id) === saved)) groupId.value = saved
})

function answer() {
  const value = promptValue.value
  promptValue.value = ''
  telegram.submitPrompt(value)
}

function playOld() {
  newPlayer.value?.pause()
  resetApiFailover()
  oldMessage.value = ''
  timing.old = ''
  startedAt.old = performance.now()
  if (oldId.value === selected.value.messageId) oldPlayer.value?.load()
  oldId.value = selected.value.messageId
}

const playNew = () => run('正在準備影片…', async () => {
  oldPlayer.value?.pause()
  newVideo.value = null
  timing.new = ''
  startedAt.new = performance.now()
  newVideo.value = await telegram.openVideo(Number(groupId.value), selected.value.messageId)
  localStorage.setItem(GROUP_KEY, groupId.value)
})

function onNewError() {
  newError.value = `播放失敗（錯誤碼 ${newPlayer.value?.error?.code ?? '未知'}）：${newPlayer.value?.error?.message || '瀏覽器無法讀取或解碼影片'}`
}

async function resetDevice() {
  newVideo.value = null
  groups.value = []
  groupId.value = ''
  localStorage.removeItem(GROUP_KEY)
  const loggedOut = await telegram.reset()
  resetMessage.value = loggedOut
    ? '已清除。要再次測試請重新整理這一頁。'
    : '此裝置的資料已清除，但 Telegram 登出失敗。請到 Telegram App 的「設定 → 裝置」移除「MeowTube 測試頁」。'
}

onMounted(async () => {
  loadVideos().catch(error => { listState.value = `影片清單讀取失敗：${error.message}` })
  await run('正在準備直連播放…', telegram.prepareWorker)
  const saved = telegram.savedCredentials()
  if (saved && !newError.value) {
    Object.assign(credentials, saved)
    await login()
  }
})
</script>

<style scoped>
.field { width: 100%; border: 1px solid #6b7280; border-radius: .5rem; background: #111827; padding: .65rem .75rem; font-size: 1rem; }
.action { border-radius: .5rem; padding: .65rem 1rem; font-weight: 700; color: #111827; }
.action:disabled { opacity: .45; }
.player { width: 100%; aspect-ratio: 16 / 9; border-radius: .5rem; background: #000; }
</style>

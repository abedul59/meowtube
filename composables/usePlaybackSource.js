import { computed, nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue'

const PATIENCE_MS = 20_000
const PREPARE_RENDER_MS = 6_000

// 決定影片來源：原本的 Render 線路，或瀏覽器直連 Telegram。
export function usePlaybackSource({ videoPlayer, resumeProgress, onMessage, secret = false }) {
  const { getMode } = usePlaybackSettings()
  const telegram = useTelegramDirect()

  const messageId = ref(null)
  const method = ref(null) // 'render' | 'direct'
  const directUrl = ref('')
  const status = ref('')
  const needsSetup = ref(false)
  const switching = ref(false)

  let mode = 'auto'
  let request = 0
  let patienceTimer = null
  let prepareTimer = null
  let videoId = null

  const {
    apiBaseUrl, lineNumber, rememberPosition, resetApiFailover, prepareLine, openLine, markLineWorking,
    handleLoadedMetadata, tryNextLine
  } = useVideoApiFailover({
    videoPlayer,
    resumeProgress,
    onMessage,
    onExhausted: () => {
      status.value = mode === 'auto'
        ? '新的方式和原本的線路目前都無法使用，請稍後再試。'
        : '原本的線路目前都無法使用，請稍後再試。'
    }
  })

  const videoSrc = computed(() => {
    if (method.value === 'direct') return directUrl.value || undefined
    if (method.value !== 'render' || !messageId.value || !apiBaseUrl.value) return undefined
    return `${apiBaseUrl.value}/stream/${messageId.value}${secret ? '?is_secret=true' : ''}`
  })

  function stopWaiting() {
    clearTimeout(patienceTimer)
    clearTimeout(prepareTimer)
    patienceTimer = null
  }

  // 停止背景下載，避免占用後續影片的頻寬。
  function closeDirect() {
    if (videoId) telegram.closeVideo(videoId)
    videoId = null
  }

  async function restartPlayer() {
    await nextTick()
    videoPlayer.value?.load()
    videoPlayer.value?.play().catch(() => {}) // 瀏覽器可能要求使用者自行按播放。
  }

  async function useDirect() {
    if (switching.value) return
    const current = ++request
    switching.value = true
    needsSetup.value = false
    status.value = '正在連接 Telegram…'
    startWaiting()
    try {
      const video = await telegram.openVideo(messageId.value, { secret })
      if (current !== request) return telegram.closeVideo(video.id)
      videoId = video.id
      rememberPosition()
      directUrl.value = video.url
      method.value = 'direct'
      status.value = ''
      await restartPlayer()
    } catch (error) {
      if (current !== request) return
      console.error('直連 Telegram 失敗:', error)
      stopWaiting()
      directFailed(`新的方式無法使用：${describeTelegramError(error)}`, !!error.needsSetup)
    } finally {
      if (current === request) switching.value = false
    }
  }

  async function useRender() {
    request++
    stopWaiting()
    switching.value = false
    needsSetup.value = false
    status.value = ''
    resetApiFailover()
    rememberPosition()
    closeDirect()
    method.value = 'render'
    await openLine()
  }

  // 「兩者並用」時改用原本的方式；若原本的方式正在播放（手動切換失敗），則維持不動。
  function directFailed(reason, setup = false) {
    if (telegram.takenOver.value) {
      videoPlayer.value?.pause()
      status.value = '已改由另一個分頁播放。要在這裡繼續，請重新整理頁面。'
      return
    }
    const shouldFallBack = mode === 'auto' && method.value === 'direct'
    if (shouldFallBack) void useRender()
    status.value = shouldFallBack ? `${reason} 已自動改用原本的方式。` : reason
    needsSetup.value = setup
  }

  // 載入新影片，依後台設定選擇播放方式。
  function loadSource(id) {
    request++
    stopWaiting()
    resetApiFailover()
    closeDirect()
    mode = getMode()
    messageId.value = id
    directUrl.value = ''
    switching.value = false
    needsSetup.value = false
    status.value = ''
    method.value = mode === 'render' ? 'render' : 'direct'
    void (method.value === 'direct' ? useDirect() : openLine())
  }

  function handleVideoError() {
    if (method.value === 'render') return tryNextLine()
    stopWaiting()
    const detail = telegram.streamError.value || videoPlayer.value?.error?.message || '瀏覽器無法讀取或解碼影片'
    directFailed(`新的方式播放失敗：${detail}`)
  }

  // 連不上，或持續載入卻播不出來時，換下一個來源。先提早喚醒 Render，縮短切換時間。
  function startWaiting() {
    if (patienceTimer || (method.value === 'direct' && mode !== 'auto')) return
    if (method.value === 'direct') prepareTimer = setTimeout(prepareLine, PREPARE_RENDER_MS)
    patienceTimer = setTimeout(() => {
      patienceTimer = null
      const player = videoPlayer.value
      const isStuck = switching.value || (player && player.networkState === 2 && player.readyState < 3)
      if (!isStuck) return
      if (method.value === 'direct') directFailed('新的方式超過 20 秒沒有回應。')
      else void tryNextLine()
    }, PATIENCE_MS)
  }

  function handleReady() {
    stopWaiting()
    if (method.value === 'render') markLineWorking()
  }

  const waitEvents = ['loadstart', 'play', 'waiting']
  const readyEvents = ['playing', 'canplay']
  watch(videoPlayer, (player, previous) => {
    for (const name of waitEvents) previous?.removeEventListener(name, startWaiting)
    for (const name of readyEvents) previous?.removeEventListener(name, handleReady)
    for (const name of waitEvents) player?.addEventListener(name, startWaiting)
    for (const name of readyEvents) player?.addEventListener(name, handleReady)
  }, { flush: 'post' })

  onBeforeUnmount(() => {
    request++
    stopWaiting()
    closeDirect()
  })

  return {
    videoSrc,
    loadSource,
    handleLoadedMetadata,
    handleVideoError,
    playback: reactive({ method, lineNumber, status, needsSetup, switching, useDirect, useRender })
  }
}

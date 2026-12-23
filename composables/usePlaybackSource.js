import { computed, nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue'

const RENDER_PATIENCE_MS = 20_000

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
  let directTried = false

  const {
    apiBaseUrl, lineNumber, rememberPosition, resetApiFailover, handleLoadedMetadata, handleVideoError: tryNextLine
  } = useVideoApiFailover({
    videoPlayer,
    resumeProgress,
    onMessage,
    onExhausted: () => {
      if (mode === 'auto' && !directTried) void useDirect('原本的線路都無法使用。')
      else status.value = '原本的線路目前都無法使用，請稍後再試。'
    }
  })

  const videoSrc = computed(() => {
    if (method.value === 'direct') return directUrl.value || undefined
    if (method.value !== 'render' || !messageId.value) return undefined
    return `${apiBaseUrl.value}/stream/${messageId.value}${secret ? '?is_secret=true' : ''}`
  })

  function stopWaiting() {
    clearTimeout(patienceTimer)
    patienceTimer = null
  }

  async function restartPlayer() {
    await nextTick()
    videoPlayer.value?.load()
    videoPlayer.value?.play().catch(() => {}) // 瀏覽器可能要求使用者自行按播放。
  }

  // reason 有值表示自動切換；此時若原本的方式先恢復播放，就不切換。
  async function useDirect(reason = '') {
    if (switching.value) return
    const current = ++request
    directTried = true
    switching.value = true
    needsSetup.value = false
    stopWaiting()
    status.value = `${reason}正在連接 Telegram…`
    try {
      const video = await telegram.openVideo(messageId.value, { secret })
      if (current !== request) return
      const player = videoPlayer.value
      if (reason && method.value === 'render' && player && !player.error && !player.paused && player.readyState >= 3) {
        status.value = ''
        return
      }
      rememberPosition()
      directUrl.value = video.url
      method.value = 'direct'
      status.value = reason ? `${reason}已自動改用新的方式。` : ''
      await restartPlayer()
    } catch (error) {
      if (current !== request) return
      console.error('直連 Telegram 失敗:', error)
      needsSetup.value = !!error.needsSetup
      status.value = `${reason}新的方式無法使用：${describeTelegramError(error)}`
    } finally {
      if (current === request) switching.value = false
    }
  }

  async function useRender() {
    request++
    switching.value = false
    needsSetup.value = false
    status.value = ''
    resetApiFailover()
    rememberPosition()
    method.value = 'render'
    await restartPlayer()
  }

  // 載入新影片，依後台設定選擇播放方式。
  function loadSource(id) {
    request++
    stopWaiting()
    resetApiFailover()
    mode = getMode()
    messageId.value = id
    directUrl.value = ''
    directTried = false
    switching.value = false
    needsSetup.value = false
    status.value = ''
    method.value = mode === 'direct' ? 'direct' : 'render'
    if (mode === 'direct') void useDirect()
  }

  function handleVideoError() {
    if (method.value === 'render') return tryNextLine()
    const detail = telegram.streamError.value || videoPlayer.value?.error?.message || '瀏覽器無法讀取或解碼影片'
    status.value = `新的方式播放失敗：${detail}`
  }

  // 原本的方式持續載入但播不出來（例如 Render 正在喚醒）時，改用新的方式。
  function startWaiting() {
    if (mode !== 'auto' || method.value !== 'render' || directTried || patienceTimer) return
    patienceTimer = setTimeout(() => {
      patienceTimer = null
      const player = videoPlayer.value
      const isStuck = player && player.networkState === 2 && player.readyState < 3
      if (isStuck && method.value === 'render') void useDirect('原本的方式超過 20 秒沒有回應。')
    }, RENDER_PATIENCE_MS)
  }

  const waitEvents = ['loadstart', 'play', 'waiting']
  const readyEvents = ['playing', 'canplay']
  watch(videoPlayer, (player, previous) => {
    for (const name of waitEvents) previous?.removeEventListener(name, startWaiting)
    for (const name of readyEvents) previous?.removeEventListener(name, stopWaiting)
    for (const name of waitEvents) player?.addEventListener(name, startWaiting)
    for (const name of readyEvents) player?.addEventListener(name, stopWaiting)
  }, { flush: 'post' })

  onBeforeUnmount(() => {
    request++
    stopWaiting()
    telegram.closeVideo()
  })

  return {
    videoSrc,
    loadSource,
    handleLoadedMetadata,
    handleVideoError,
    playback: reactive({ method, lineNumber, status, needsSetup, switching, useDirect: () => useDirect(), useRender })
  }
}

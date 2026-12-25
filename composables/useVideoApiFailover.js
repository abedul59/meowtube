import { nextTick, ref } from 'vue'
import { getApiUrlsByPriority } from '~/utils/apiManager'

const WAKE_TIMEOUT_MS = 75_000 // 免費主機休眠後，喚醒約需 1 分鐘
const PRIORITY_GRACE_MS = 800
const RECENT_LINE_MS = 5 * 60_000

// 最近播放成功的線路；換影片時直接沿用，不必重新尋找。
let recentLine = null

async function checkLine(url, signal) {
  const response = await fetch(`${url}/`, { cache: 'no-store', signal })
  if (response.status >= 500) throw new Error(`HTTP ${response.status}`)
}

// 同時詢問所有線路，選用先回應的；幾乎同時回應時，依日期優先順序選擇。
// 額度用完而被暫停的主機會立即回報錯誤，因此不會被選中。
function findLine(urls) {
  return new Promise(resolve => {
    const controller = new AbortController()
    const ready = []
    let remaining = urls.length
    let graceTimer = null
    const timer = setTimeout(finish, WAKE_TIMEOUT_MS)

    function finish() {
      clearTimeout(timer)
      clearTimeout(graceTimer)
      controller.abort()
      resolve(urls.find(url => ready.includes(url)) ?? null)
    }

    if (!urls.length) finish()
    for (const url of urls) {
      checkLine(url, controller.signal).then(() => {
        ready.push(url)
        graceTimer ??= setTimeout(finish, PRIORITY_GRACE_MS)
      }, () => {}).finally(() => {
        if (--remaining === 0) finish()
      })
    }
  })
}

export const useVideoApiFailover = ({ videoPlayer, resumeProgress, onMessage, onExhausted }) => {
  const apiUrls = getApiUrlsByPriority()
  const apiBaseUrl = ref('')
  const lineNumber = ref(null) // 尋找線路時為 null

  const failed = new Set()
  let search = null
  let attempt = 0
  let retryPosition = 0
  let isSwitching = false

  const resetApiFailover = () => {
    attempt++
    failed.clear()
    apiBaseUrl.value = ''
    lineNumber.value = null
    retryPosition = 0
    isSwitching = false
  }

  // 換來源前記住目前位置，載入後從同一處繼續。
  const rememberPosition = () => {
    const currentPosition = Number(videoPlayer.value?.currentTime)
    if (Number.isFinite(currentPosition) && currentPosition > retryPosition) retryPosition = currentPosition
  }

  const handleLoadedMetadata = () => {
    const player = videoPlayer.value
    if (!player) return

    if (retryPosition > 0 && (!Number.isFinite(player.duration) || player.duration - retryPosition > 10)) {
      player.currentTime = retryPosition
      retryPosition = 0
      return
    }

    retryPosition = 0
    resumeProgress()
  }

  // 先喚醒並尋找線路，之後需要時可以立即使用。
  const prepareLine = () => {
    search ??= findLine(apiUrls.filter(url => !failed.has(url)))
    return search
  }

  const openLine = async () => {
    const current = ++attempt
    isSwitching = true
    const recent = recentLine && Date.now() - recentLine.at < RECENT_LINE_MS && !failed.has(recentLine.url)
      ? recentLine.url
      : null
    let url = recent ?? await prepareLine()
    search = null
    // 事先找到的線路可能在這段期間失敗過。
    if (url && failed.has(url)) url = await prepareLine().finally(() => { search = null })
    if (current !== attempt) return
    isSwitching = false
    if (!url) return onExhausted()

    apiBaseUrl.value = url
    lineNumber.value = apiUrls.indexOf(url) + 1
    await nextTick()
    videoPlayer.value?.load()
    videoPlayer.value?.play().catch(() => {}) // 瀏覽器可能要求使用者自行按播放。
  }

  const markLineWorking = () => {
    if (apiBaseUrl.value) recentLine = { url: apiBaseUrl.value, at: Date.now() }
  }

  const tryNextLine = async () => {
    if (isSwitching || !apiBaseUrl.value) return
    rememberPosition()
    failed.add(apiBaseUrl.value)
    if (recentLine?.url === apiBaseUrl.value) recentLine = null
    onMessage?.(`⚠️ 線路 ${lineNumber.value} 無法播放，正在尋找其他線路…`)
    await openLine()
  }

  return {
    apiBaseUrl,
    lineNumber,
    rememberPosition,
    resetApiFailover,
    prepareLine,
    openLine,
    markLineWorking,
    handleLoadedMetadata,
    tryNextLine
  }
}

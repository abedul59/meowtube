import { onBeforeUnmount, ref, shallowRef } from 'vue'
import { createRangeSource } from '~/utils/telegramRangeSource'

const DB_NAME = 'meowtube-direct-test'
const CREDENTIALS_KEY = 'meowtube_direct_test_api'
const SW_URL = '/direct-test-sw.js'
const SW_SCOPE = '/direct-test'
const RELOAD_KEY = 'meowtube_direct_test_reloaded'

// 瀏覽器直連 Telegram 的測試功能。登入資料只存在這台裝置。
export function useTelegramDirect() {
  const user = shallowRef(null)
  const prompt = ref(null) // 'phone' | 'code' | 'password'
  const notice = ref('')
  const downloadedBytes = ref(0)
  const streamError = ref('')

  let client = null
  let answerPrompt = null
  let source = null

  const ask = kind => new Promise(resolve => {
    prompt.value = kind
    answerPrompt = resolve
  })

  function submitPrompt(value) {
    prompt.value = null
    notice.value = ''
    answerPrompt?.(value)
    answerPrompt = null
  }

  const savedCredentials = () => {
    try {
      return JSON.parse(localStorage.getItem(CREDENTIALS_KEY))
    } catch {
      return null
    }
  }

  async function connect({ apiId, apiHash }) {
    await client?.destroy()
    const { TelegramClient } = await import('@mtcute/web')
    client = new TelegramClient({
      apiId: Number(apiId),
      apiHash,
      storage: DB_NAME,
      disableUpdates: true,
      initConnectionOptions: { deviceModel: 'MeowTube 測試頁' }
    })
    const me = await client.start({
      phone: () => ask('phone'),
      code: () => ask('code'),
      password: () => ask('password'),
      codeSentCallback: code => {
        notice.value = code.type === 'app' ? '驗證碼已傳到您的 Telegram App。' : `驗證碼已送出（${code.type}）。`
      },
      invalidCodeCallback: type => {
        notice.value = type === 'code' ? '驗證碼錯誤，請重新輸入。' : '兩步驟驗證密碼錯誤，請重新輸入。'
      }
    })
    localStorage.setItem(CREDENTIALS_KEY, JSON.stringify({ apiId, apiHash }))
    user.value = me
  }

  async function listGroups() {
    const groups = []
    for await (const dialog of client.iterDialogs({ archived: 'keep' })) {
      if (dialog.peer.type !== 'user') groups.push({ id: dialog.peer.id, name: dialog.peer.displayName })
    }
    return groups
  }

  async function getVideo(groupId, messageId) {
    const [message] = await client.getMessages(groupId, [messageId])
    if (!message) throw new Error(`這個群組裡找不到編號 ${messageId} 的訊息，請確認選對群組。`)
    const media = message.media
    if (!media?.fileSize || !['video', 'document'].includes(media.type)) throw new Error('這則訊息不含影片檔。')
    return media
  }

  async function openVideo(groupId, messageId) {
    let media = await getVideo(groupId, messageId)
    let dcId = media.dcId
    let refreshing = null
    downloadedBytes.value = 0
    streamError.value = ''

    const locationOf = item => typeof item.location === 'function' ? item.location() : item.location
    const refresh = () => {
      refreshing ??= getVideo(groupId, messageId)
        .then(fresh => { media = fresh })
        .finally(() => { refreshing = null })
      return refreshing
    }

    async function fetchBlock(offset, limit) {
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const result = await client.call(
            { _: 'upload.getFile', location: locationOf(media), offset, limit },
            { dcId, kind: 'download' }
          )
          if (result._ !== 'upload.file') throw new Error('Telegram 要求改用 CDN 下載，測試頁尚未支援。')
          downloadedBytes.value += result.bytes.length
          return result.bytes
        } catch (error) {
          if (error.text?.startsWith('FILE_MIGRATE_')) dcId = error.newDc
          else if (error.text?.startsWith('FILE_REFERENCE_')) await refresh()
          else throw error
        }
      }
      throw new Error('多次重試後仍無法下載影片。')
    }

    // Telegram 常把 MP4 標成其他類型；瀏覽器會依實際內容解碼。
    const mimeType = media.mimeType?.startsWith('video/') ? media.mimeType : 'video/mp4'
    const id = crypto.randomUUID()
    source = { id, ...createRangeSource({ size: media.fileSize, mimeType, fetchBlock }) }
    return {
      url: `${SW_SCOPE}/stream/${id}`,
      fileName: media.fileName,
      size: media.fileSize,
      mimeType: media.mimeType
    }
  }

  async function onWorkerMessage(event) {
    if (event.data?.type !== 'direct-test-range') return
    const [port] = event.ports
    if (event.data.sourceId !== source?.id) return port.postMessage({ status: 404 })
    try {
      const reply = await source.respond(event.data.range)
      port.postMessage(reply, reply.body ? [reply.body] : [])
    } catch (error) {
      streamError.value = error.message
      port.postMessage({ status: 502 })
    }
  }

  // 影片請求必須經過 Service Worker；若頁面尚未受控，重新載入一次。
  async function prepareWorker() {
    if (!('serviceWorker' in navigator)) throw new Error('這個瀏覽器不支援直連播放（可能是無痕模式）。')
    navigator.serviceWorker.addEventListener('message', onWorkerMessage)
    navigator.serviceWorker.startMessages()
    const registration = await navigator.serviceWorker.register(SW_URL, { scope: SW_SCOPE })
    const isControlled = () => navigator.serviceWorker.controller?.scriptURL.endsWith(SW_URL)

    for (let i = 0; i < 30 && !isControlled(); i++) {
      registration.active?.postMessage({ type: 'claim' })
      await new Promise(resolve => setTimeout(resolve, 100))
    }
    if (isControlled()) return sessionStorage.removeItem(RELOAD_KEY)
    if (sessionStorage.getItem(RELOAD_KEY)) throw new Error('無法啟動直連播放元件，請關閉分頁後再開一次。')
    sessionStorage.setItem(RELOAD_KEY, '1')
    location.reload()
    await new Promise(() => {})
  }

  // 登出 Telegram，並移除測試頁在這台裝置留下的所有資料。
  async function reset() {
    source = null
    let loggedOut = true
    if (user.value) loggedOut = await client.logOut().then(() => true, () => false)
    await client?.destroy().catch(() => {})
    client = null
    user.value = null
    localStorage.removeItem(CREDENTIALS_KEY)
    await new Promise(resolve => {
      const request = indexedDB.deleteDatabase(DB_NAME)
      request.onsuccess = request.onerror = request.onblocked = resolve
    })
    const registration = await navigator.serviceWorker?.getRegistration(SW_SCOPE)
    if (registration?.active?.scriptURL.endsWith(SW_URL)) await registration.unregister()
    return loggedOut
  }

  onBeforeUnmount(() => {
    navigator.serviceWorker?.removeEventListener('message', onWorkerMessage)
    source = null
    client?.destroy().catch(() => {})
  })

  return {
    user, prompt, notice, downloadedBytes, streamError,
    savedCredentials, prepareWorker, connect, submitPrompt, listGroups, openVideo, reset
  }
}

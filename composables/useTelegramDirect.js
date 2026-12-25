import { ref, shallowRef } from 'vue'
import { createRangeSource } from '~/utils/telegramRangeSource'

// 名稱沿用測試版，讓已登入的裝置保留登入資料。
const DB_NAME = 'meowtube-direct-test'
const CREDENTIALS_KEY = 'meowtube_direct_test_api' // 已成功登入
const DRAFT_KEY = 'meowtube_telegram_api_draft' // 已輸入但尚未登入
const GROUP_KEYS = { public: 'meowtube_direct_test_group', secret: 'meowtube_telegram_secret_group' }
const OLD_SW_URL = '/direct-test-sw.js'
const SW_URL = '/telegram-stream-sw.js'
const STREAM_PREFIX = '/telegram-stream/'
const LOCK_NAME = 'meowtube-telegram'
const UPLOAD_LOCK_NAME = 'meowtube-telegram-upload'
const CONNECT_TIMEOUT_MS = 15_000
const STALL_MS = 8_000 // 這段時間內完全沒有收到資料，就視為連線已中斷
const CLOSE_TIMEOUT_MS = 2_000
const MAX_FLOOD_WAIT_S = 10
const MAX_UPLOAD_BYTES = 2000 * 1024 * 1024

// 整個分頁共用一條連線，換頁時不必重新連接。以下狀態只會在瀏覽器中變更。
const user = shallowRef(null)
const prompt = ref(null) // 'phone' | 'code' | 'password'
const notice = ref('')
const downloadedBytes = ref(0)
const streamError = ref('')
const takenOver = ref(false) // 另一個分頁已接手 Telegram 連線
const shared = shallowRef(null) // 網站設定的機器人；沒有設定時為 null

let client = null
let storage = null
let connecting = null
let closing = null
let reconnecting = null
let epoch = 0
let lastReplyAt = 0
let promptAnswer = null
let releaseLock = null
let workerReady = null
let source = null

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

const readJson = key => {
  try {
    return JSON.parse(localStorage.getItem(key))
  } catch {
    return null
  }
}

function needLoginError() {
  return Object.assign(new Error('這台裝置尚未登入 Telegram，請先到後台登入。'), { needsSetup: true })
}

function withTimeout(promise, message) {
  let timer
  const timeout = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(message)), CONNECT_TIMEOUT_MS) })
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer))
}

export function describeTelegramError(error) {
  const known = {
    API_ID_INVALID: 'API_ID 或 API_HASH 不正確。',
    PHONE_NUMBER_INVALID: '手機號碼格式不正確，請包含國碼。',
    PHONE_NUMBER_BANNED: '這個手機號碼已被 Telegram 停用。',
    ACCESS_TOKEN_INVALID: '機器人的 Token 不正確，請檢查 Vercel 設定。',
    ACCESS_TOKEN_EXPIRED: '機器人的 Token 已失效，請更新 Vercel 設定。',
    CHAT_ADMIN_REQUIRED: '需要群組管理員權限。',
    CHAT_WRITE_FORBIDDEN: '沒有在群組發送訊息的權限。',
    CHAT_SEND_MEDIA_FORBIDDEN: '沒有在群組傳送檔案的權限。',
    AUTH_KEY_DUPLICATED: 'Telegram 登入已失效，請重新登入。'
  }
  return known[error.text] ?? error.message ?? String(error)
}

function requestLock(options) {
  return new Promise((resolve, reject) => {
    let held = false
    navigator.locks.request(LOCK_NAME, options, lock => {
      if (!lock) return resolve(false)
      held = true
      return new Promise(release => {
        releaseLock = release
        resolve(true)
      })
    }).catch(error => {
      if (!held) return reject(error)
      takenOver.value = true
      releaseLock = null
      void closeClient()
    })
  })
}

// 每台裝置一次只由一個分頁連線。新開的分頁會接手，但不打斷上傳。
async function acquireLock() {
  if (releaseLock || !navigator.locks) return
  if (await requestLock({ ifAvailable: true })) return
  const { held } = await navigator.locks.query()
  if (held.some(lock => lock.name === UPLOAD_LOCK_NAME)) throw new Error('另一個分頁正在上傳影片，請等上傳完成。')
  await requestLock({ steal: true })
}

function closeClient() {
  epoch++
  const old = client
  client = null
  user.value = null
  // 連線已中斷時，關閉動作可能不會結束，因此限制等待時間。
  closing = Promise.race([Promise.resolve(old?.destroy()).catch(() => {}), sleep(CLOSE_TIMEOUT_MS)]).then(() => {
    releaseLock?.()
    releaseLock = null
  })
  return closing
}

const ask = kind => new Promise((resolve, reject) => {
  prompt.value = kind
  promptAnswer = { resolve, reject }
})

function submitPrompt(value) {
  prompt.value = null
  notice.value = ''
  promptAnswer?.resolve(value)
  promptAnswer = null
}

function cancelPrompt() {
  prompt.value = null
  promptAnswer?.reject(new Error('已取消登入。'))
  promptAnswer = null
}

// 網站若已設定機器人，所有裝置都用它，不必個別登入。
async function loadShared() {
  if (shared.value) return
  const config = await $fetch('/api/telegram-config')
  if (config.configured) shared.value = config
}

async function openClient({ apiId, apiHash, botToken }, interactive) {
  await closing
  const current = ++epoch
  const ensureCurrent = () => {
    if (current !== epoch) throw new Error('Telegram 連線已取消。')
  }
  try {
    await acquireLock()
    const { IdbStorage, TelegramClient } = await import('@mtcute/web')
    ensureCurrent()
    // 每台裝置各自取得連線金鑰，因此可以同時使用同一個機器人。
    storage = new IdbStorage(botToken ? `meowtube-bot-${botToken.split(':')[0]}` : DB_NAME)
    client = new TelegramClient({
      apiId: Number(apiId),
      apiHash,
      storage,
      disableUpdates: true,
      initConnectionOptions: { deviceModel: 'MeowTube' }
    })
    const me = await client.start(botToken ? { botToken } : {
      phone: () => {
        if (interactive) return ask('phone')
        throw needLoginError()
      },
      code: () => ask('code'),
      password: () => {
        if (interactive) return ask('password')
        throw needLoginError()
      },
      codeSentCallback: code => {
        notice.value = code.type === 'app' ? '驗證碼已傳到您的 Telegram App。' : `驗證碼已送出（${code.type}）。`
      },
      invalidCodeCallback: type => {
        notice.value = type === 'code' ? '驗證碼錯誤，請重新輸入。' : '兩步驟驗證密碼錯誤，請重新輸入。'
      }
    })
    ensureCurrent()
    // 函式庫會把帳號所屬機房等資料留在記憶體；不立即寫入，重新整理後就得再次登入。
    await storage.driver.save()
    if (!botToken) {
      localStorage.setItem(CREDENTIALS_KEY, JSON.stringify({ apiId, apiHash }))
      localStorage.removeItem(DRAFT_KEY)
    }
    navigator.storage?.persist?.().catch(() => {})
    ensureCurrent()
    user.value = me
  } catch (error) {
    if (error.needsSetup) {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ apiId, apiHash }))
      localStorage.removeItem(CREDENTIALS_KEY)
    }
    if (current === epoch) await closeClient()
    throw error
  }
}

function connect(credentials, interactive) {
  if (!connecting) {
    const opening = openClient(credentials, interactive).finally(() => {
      if (connecting === opening) connecting = null
    })
    connecting = opening
  }
  return connecting
}

// 使用已保存的登入資料連線，不會跳出輸入畫面。
async function connectSaved() {
  if (user.value) return
  await loadShared()
  const credentials = shared.value ?? readJson(CREDENTIALS_KEY)
  if (!credentials) throw needLoginError()
  const opening = connect(credentials, false)
  try {
    await withTimeout(opening, '連接 Telegram 逾時，請檢查網路。')
  } catch (error) {
    // 放棄沒有回應的連線，下次才能重新開始。
    if (connecting === opening) {
      connecting = null
      cancelPrompt()
      await closeClient()
    }
    throw error
  }
}

// 只重建發生問題的那條連線；多個下載同時失敗時共用一次重連。
function reconnect(broken) {
  if (client !== broken && !reconnecting) return connectSaved()
  reconnecting ??= closeClient().then(connectSaved).finally(() => { reconnecting = null })
  return reconnecting
}

const floodSeconds = error => /^FLOOD_(PREMIUM_)?WAIT_/.test(error.text ?? '')
  ? Number(error.seconds ?? error.text.match(/\d+$/)?.[0] ?? MAX_FLOOD_WAIT_S)
  : 0

const isLoginLost = error => error.code === 401 || error.text?.startsWith('AUTH_KEY_')

// 傳送要求；連線中斷（例如電腦睡眠、切換網路）時會自動重連後再試。
async function callTelegram(run, signal) {
  let reconnects = 0
  let floods = 0
  while (true) {
    signal?.throwIfAborted()
    if (takenOver.value) throw Object.assign(new Error('已改由另一個分頁播放。'), { connection: true })
    await (reconnecting ?? connectSaved())
    const used = client
    const controller = new AbortController()
    const cancel = () => controller.abort(signal.reason)
    signal?.addEventListener('abort', cancel)
    const startedAt = Date.now()
    let stalled = false
    const watchdog = setInterval(() => {
      if (Date.now() - Math.max(startedAt, lastReplyAt) < STALL_MS) return
      stalled = true
      controller.abort(new Error('Telegram 沒有回應。'))
    }, 1000)
    const aborted = new Promise((_, reject) => {
      controller.signal.addEventListener('abort', () => reject(controller.signal.reason))
    })
    try {
      const result = await Promise.race([run(used, controller.signal), aborted])
      lastReplyAt = Date.now()
      return result
    } catch (error) {
      signal?.throwIfAborted()
      const wait = floodSeconds(error)
      if (wait) {
        if (wait > MAX_FLOOD_WAIT_S || ++floods > 5) {
          throw Object.assign(new Error(`Telegram 暫時限制下載速度，約 ${wait} 秒後可再試。`), { connection: true })
        }
        await sleep(wait * 1000)
        continue
      }
      const connection = stalled || isLoginLost(error) || client !== used
      if (!connection || ++reconnects > 2) throw Object.assign(error, { connection })
      console.warn('Telegram 連線中斷，正在重新連接:', error)
      await reconnect(used)
    } finally {
      clearInterval(watchdog)
      signal?.removeEventListener('abort', cancel)
    }
  }
}

async function login(credentials) {
  await connecting?.catch(() => {})
  if (user.value) return
  localStorage.setItem(DRAFT_KEY, JSON.stringify(credentials))
  await connect(credentials, true)
}

async function listGroups() {
  const groups = []
  for await (const dialog of client.iterDialogs({ archived: 'keep' })) {
    if (dialog.peer.type !== 'user') groups.push({ id: dialog.peer.id, name: dialog.peer.displayName })
  }
  await storage.driver.save()
  return groups
}

// 供後台確認機器人讀得到群組。
async function getGroupName(kind) {
  const id = shared.value.groups[kind]
  return id ? (await client.getChat(id)).displayName : null
}

async function getVideo(groupId, messageId) {
  const read = () => callTelegram(telegram => telegram.getMessages(groupId, [messageId]))
  const [message] = await read().catch(async error => {
    if (error.connection || error.needsSetup) throw error
    if (shared.value) {
      console.error(error)
      throw new Error('機器人讀不到影片群組，請確認它已加入群組並設為管理員，且群組 ID 正確。')
    }
    await listGroups() // 群組資料可能尚未保存，重新取得後再試一次。
    return read()
  })
  if (!message) throw new Error(`群組裡找不到編號 ${messageId} 的影片，請到後台確認選對群組。`)
  const media = message.media
  if (!media?.fileSize || !['video', 'document'].includes(media.type)) throw new Error('這則訊息不含影片檔。')
  return media
}

// 連線並取得影片群組。
async function openGroup(secret) {
  await connectSaved()
  const kind = secret ? 'secret' : 'public'
  const groupId = Number(shared.value ? shared.value.groups[kind] : localStorage.getItem(GROUP_KEYS[kind]))
  if (!groupId) {
    throw Object.assign(new Error(`尚未選擇存放${secret ? '私密' : '一般'}影片的群組，請到後台設定。`), { needsSetup: true })
  }
  return groupId
}

async function uploadVideo(file, { caption, secret = false, onProgress }) {
  if (file.size > MAX_UPLOAD_BYTES) throw new Error('檔案超過 Telegram 的 2 GB 上限。')
  takenOver.value = false
  const groupId = await openGroup(secret)
  await callTelegram(telegram => telegram.getMe()) // 先確認連線仍然有效
  const send = () => client.sendMedia(
    groupId,
    { type: 'document', file, fileName: file.name },
    { caption, progressCallback: onProgress }
  )
  const message = await (navigator.locks ? navigator.locks.request(UPLOAD_LOCK_NAME, send) : send())
  return message.id
}

// 停止下載。指定編號時，只關閉該影片，不影響後來開啟的影片。
function closeVideo(id = source?.id) {
  if (!source || source.id !== id) return
  source.dispose()
  source = null
}

async function openVideo(messageId, { secret = false } = {}) {
  takenOver.value = false
  closeVideo()
  await prepareWorker()
  const groupId = await openGroup(secret)

  const load = () => getVideo(groupId, Number(messageId))
  let media = await load()
  let dcId = media.dcId
  let refreshing = null

  const locationOf = item => typeof item.location === 'function' ? item.location() : item.location
  const refresh = () => {
    refreshing ??= load().then(fresh => { media = fresh }).finally(() => { refreshing = null })
    return refreshing
  }

  async function fetchBlock(offset, limit, signal) {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const result = await callTelegram((telegram, abortSignal) => telegram.call(
          { _: 'upload.getFile', location: locationOf(media), offset, limit },
          { dcId, kind: 'download', abortSignal, floodSleepThreshold: 0 }
        ), signal)
        if (result._ !== 'upload.file') throw new Error('Telegram 要求改用 CDN 下載，目前尚未支援。')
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

  // Telegram 常沒有標示 MP4 類型；瀏覽器會依實際內容解碼。
  const mimeType = media.mimeType?.startsWith('video/') ? media.mimeType : 'video/mp4'
  const id = crypto.randomUUID()
  downloadedBytes.value = 0
  streamError.value = ''
  source = { id, ...createRangeSource({ size: media.fileSize, mimeType, fetchBlock }) }
  return { id, url: STREAM_PREFIX + id, fileName: media.fileName, size: media.fileSize }
}

async function onWorkerMessage(event) {
  if (event.data?.type !== 'telegram-range') return
  const [port] = event.ports
  if (event.data.sourceId !== source?.id) return port.postMessage({ status: 404 })
  const current = source
  try {
    const reply = await current.respond(event.data.range)
    port.postMessage(reply, reply.body ? [reply.body] : [])
  } catch (error) {
    if (current !== source) return port.postMessage({ status: 404 }) // 影片已關閉
    streamError.value = describeTelegramError(error)
    port.postMessage({ status: 502 })
  }
}

async function startWorker() {
  if (!('serviceWorker' in navigator)) throw new Error('這個瀏覽器不支援直連播放（可能是無痕模式）。')
  for (const old of await navigator.serviceWorker.getRegistrations()) {
    if (old.active?.scriptURL.endsWith(OLD_SW_URL)) await old.unregister()
  }
  const registration = await navigator.serviceWorker.register(SW_URL)
  const isControlled = () => navigator.serviceWorker.controller?.scriptURL.endsWith(SW_URL)
  for (let i = 0; i < 50 && !isControlled(); i++) {
    registration.active?.postMessage({ type: 'claim' })
    await new Promise(resolve => setTimeout(resolve, 100))
  }
  if (!isControlled()) throw new Error('無法啟動直連播放，請重新整理頁面後再試。')
  navigator.serviceWorker.addEventListener('message', onWorkerMessage)
  navigator.serviceWorker.startMessages()
}

function prepareWorker() {
  workerReady ??= startWorker().catch(error => {
    workerReady = null
    throw error
  })
  return workerReady
}

// 登出 Telegram，並移除這台裝置上的登入資料。
async function logout() {
  closeVideo()
  const loggedOut = user.value ? await client.logOut().then(() => true, () => false) : true
  await closeClient()
  for (const key of [CREDENTIALS_KEY, DRAFT_KEY, ...Object.values(GROUP_KEYS)]) localStorage.removeItem(key)
  await new Promise(resolve => {
    const request = indexedDB.deleteDatabase(DB_NAME)
    request.onsuccess = request.onerror = request.onblocked = resolve
  })
  return loggedOut
}

// 瀏覽器直連 Telegram。登入資料只保存在這台裝置。
export function useTelegramDirect() {
  return {
    user, prompt, notice, downloadedBytes, streamError, shared,
    savedCredentials: () => readJson(CREDENTIALS_KEY) ?? readJson(DRAFT_KEY),
    getGroup: kind => localStorage.getItem(GROUP_KEYS[kind]) ?? '',
    setGroup: (kind, id) => localStorage.setItem(GROUP_KEYS[kind], id),
    takenOver, closeVideo,
    connectSaved, login, submitPrompt, cancelPrompt, listGroups, getGroupName, openVideo, uploadVideo, logout
  }
}

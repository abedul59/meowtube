const OLD_DELETE_API = 'https://lawxstudents168-meowtube-api.hf.space'
const OLD_API_TIMEOUT_MS = 20_000

const getOldUploadApi = () => new Date().getDate() <= 15
  ? 'https://meowtube-api-lawxstudent168.onrender.com'
  : 'https://meowtube-api-10n0.onrender.com'

async function uploadToOldApi(file, { title, secret }) {
  const body = new FormData()
  body.append('file', file)
  body.append('title', title)
  body.append('is_secret', secret)
  const response = await fetch(`${getOldUploadApi()}/upload`, { method: 'POST', body })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(result.detail || `HTTP ${response.status}`)
  const id = result.tg_message_id ?? result.message_id ?? result.id
  if (id === undefined || id === null) throw new Error('API 沒有回傳 Telegram 訊息編號')
  return id
}

async function deleteFromOldApi(ids) {
  for (const id of ids) {
    const response = await fetch(`${OLD_DELETE_API}/delete/${id}`, {
      method: 'DELETE',
      signal: AbortSignal.timeout(OLD_API_TIMEOUT_MS)
    })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
  }
}

// 上傳與刪除 Telegram 影片。依後台「播放方式」決定：先直連，不行再用原本的 API。
export function useVideoStorage() {
  const { getMode } = usePlaybackSettings()
  const telegram = useTelegramDirect()

  async function run(direct, old, onFallback) {
    const mode = getMode()
    const failures = []
    if (mode !== 'render') {
      try {
        return { value: await direct(), method: 'direct' }
      } catch (error) {
        console.error('直連 Telegram 失敗:', error)
        failures.push(`新的方式：${describeTelegramError(error)}`)
      }
    }
    if (mode !== 'direct') {
      if (failures.length) onFallback?.(failures[0])
      try {
        return { value: await old(), method: 'render' }
      } catch (error) {
        console.error('原本的 API 失敗:', error)
        failures.push(`原本的方式：${error.message}`)
      }
    }
    throw new Error(failures.join('；'))
  }

  function uploadVideo(file, { title, caption, secret, onProgress, onFallback }) {
    return run(
      () => telegram.uploadVideo(file, { caption, secret, onProgress }),
      () => uploadToOldApi(file, { title, secret }),
      onFallback
    )
  }

  // 回傳 false 表示使用者取消。檔案刪不掉時先詢問，不會默默留下檔案。
  async function deleteVideosOrConfirm(messageIds, options) {
    const ids = messageIds.map(Number).filter(id => id > 0)
    if (!ids.length) return true
    try {
      await run(() => telegram.deleteVideos(ids, options), () => deleteFromOldApi(ids))
      return true
    } catch (error) {
      return confirm(`⚠️ Telegram 檔案刪除失敗，檔案可能還在群組裡。\n${error.message}\n\n仍要從網站片單移除嗎？`)
    }
  }

  return { uploadVideo, deleteVideosOrConfirm }
}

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

// 上傳影片到 Telegram。依後台「播放方式」決定：先直連，不行再用原本的 API。
export function useVideoStorage() {
  const { getMode } = usePlaybackSettings()
  const telegram = useTelegramDirect()

  async function uploadVideo(file, { title, caption, secret, onProgress, onFallback }) {
    const mode = getMode()
    const failures = []
    if (mode !== 'render') {
      try {
        return { id: await telegram.uploadVideo(file, { caption, secret, onProgress }), method: 'direct' }
      } catch (error) {
        console.error('直連 Telegram 上傳失敗:', error)
        failures.push(`新的方式：${describeTelegramError(error)}`)
      }
    }
    if (mode !== 'direct') {
      if (failures.length) onFallback(failures[0])
      try {
        return { id: await uploadToOldApi(file, { title, secret }), method: 'render' }
      } catch (error) {
        console.error('原本的 API 上傳失敗:', error)
        failures.push(`原本的方式：${error.message}`)
      }
    }
    throw new Error(failures.join('；'))
  }

  return { uploadVideo }
}

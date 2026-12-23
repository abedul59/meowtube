const MODE_KEY = 'meowtube_playback_mode'

export const PLAYBACK_MODES = [
  { id: 'auto', label: '兩者並用', description: '先用原本的方式，不行再自動改用新的方式' },
  { id: 'render', label: '只用原本的', description: '經過 Render' },
  { id: 'direct', label: '只用新的', description: '瀏覽器直連 Telegram' }
]

// 播放方式只影響目前這台裝置，因為 Telegram 登入也是每台裝置各自保存。
export function usePlaybackSettings() {
  function getMode() {
    const saved = localStorage.getItem(MODE_KEY)
    return PLAYBACK_MODES.some(mode => mode.id === saved) ? saved : 'auto'
  }

  return { getMode, setMode: mode => localStorage.setItem(MODE_KEY, mode) }
}

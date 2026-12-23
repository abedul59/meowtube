import { onMounted, ref } from 'vue'

const STORAGE_KEY = 'meowtube_direct_test_enabled'

// 測試功能的開關。只影響目前這台裝置，預設關閉；讀取完成前為 null。
export function useDirectTestToggle() {
  const enabled = ref(null)

  onMounted(() => { enabled.value = localStorage.getItem(STORAGE_KEY) === 'true' })

  function setEnabled(value) {
    enabled.value = value
    if (value) localStorage.setItem(STORAGE_KEY, 'true')
    else localStorage.removeItem(STORAGE_KEY)
  }

  return { enabled, setEnabled }
}

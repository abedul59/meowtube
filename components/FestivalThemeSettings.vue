<script setup>
import { defaultTheme, festivalThemes, getFestivalTheme, themeCollections } from '~/utils/festivalThemes'

const { activeId, loadTheme, saveTheme } = useFestivalTheme()
const theaterAuthenticated = useState('theater-authenticated', () => false)
const selection = ref('default')
const filter = ref('')
const collection = ref('')
const ready = ref(false)
const busy = ref(false)
const message = ref('')
const errorMessage = ref('')
const previewTheme = computed(() => getFestivalTheme(selection.value))

const visibleThemes = computed(() => {
  const query = filter.value.trim().toLowerCase()
  return [defaultTheme, ...festivalThemes].filter(theme =>
    (!collection.value || theme.collection === collection.value) &&
    (!query || [theme.name, theme.collection, theme.id].some(value => value.toLowerCase().includes(query)))
  )
})

async function refreshTheme() {
  ready.value = false
  await loadTheme()
  selection.value = activeId.value
  ready.value = true
}

onMounted(async () => {
  busy.value = true
  try {
    await refreshTheme()
  } catch {
    errorMessage.value = '無法讀取網站布景。請確認 Supabase 已套用布景資料庫遷移。'
  } finally {
    busy.value = false
  }
})

async function publish() {
  if (busy.value || !ready.value) return
  const requestedId = selection.value
  busy.value = true
  message.value = ''
  errorMessage.value = ''
  try {
    await saveTheme(requestedId)
    message.value = `全站已套用「${getFestivalTheme(activeId.value).name}」。`
  } catch (error) {
    if (error.statusCode === 401) {
      theaterAuthenticated.value = false
      return
    }
    errorMessage.value = '套用失敗，請稍後再試。'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section class="theme-settings" aria-labelledby="theme-settings-title">
    <div class="theme-toolbar">
      <div>
        <h2 id="theme-settings-title">網站布景</h2>
        <p>{{ ready ? '全站使用中：' + getFestivalTheme(activeId).name : '全站布景狀態未取得' }}</p>
      </div>
    </div>

    <div class="theme-feature">
      <FestivalBackdrop :theme="previewTheme" />
    </div>

    <div class="theme-toolbar">
      <label>搜尋布景 <input v-model="filter" type="search" placeholder="輸入名稱或節慶"></label>
      <label>節慶分類
        <select v-model="collection">
          <option value="">全部節慶</option>
          <option v-for="item in themeCollections" :key="item">{{ item }}</option>
          <option>預設</option>
        </select>
      </label>
    </div>

    <div v-if="visibleThemes.length" class="theme-grid" aria-label="布景選項">
      <button v-for="theme in visibleThemes" :key="theme.id" type="button" class="theme-card"
        :aria-pressed="selection === theme.id" @click="selection = theme.id">
        <FestivalBackdrop :theme="theme" compact />
      </button>
    </div>
    <p v-else>找不到符合條件的布景。</p>

    <button type="button" class="publish-theme" :disabled="busy || !ready || selection === activeId" @click="publish">
      套用到全站
    </button>
    <p v-if="message" role="status">{{ message }}</p>
    <p v-if="errorMessage" role="alert" class="theme-error">{{ errorMessage }}</p>
  </section>
</template>

<style scoped>
.theme-settings { display: grid; gap: 1rem; background: #171920; border: 1px solid #3a3d4d; padding: clamp(1rem, 3vw, 1.5rem); border-radius: .9rem; margin-bottom: 2rem; color: #e8e9ef; }
h2 { font-size: 1.25rem; font-weight: 700; }
p { color: #c0c4d1; font-size: .875rem; }
.theme-toolbar { display: flex; flex-wrap: wrap; gap: .75rem; justify-content: space-between; align-items: end; }
.theme-toolbar label { display: grid; gap: .3rem; font-size: .875rem; flex: 1 1 11rem; }
.theme-toolbar input, .theme-toolbar select, .theme-toolbar button, .publish-theme { background: #252936; border: 1px solid #555b72; border-radius: .45rem; padding: .5rem .65rem; color: #fff; }
.theme-feature { overflow: hidden; border-radius: .55rem; }
.theme-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 9rem), 1fr)); gap: .6rem; max-height: 19rem; overflow: auto; padding: .2rem; }
.theme-card { text-align: start; border: 2px solid transparent; border-radius: .5rem; overflow: hidden; }
.theme-card:hover, .theme-card[aria-pressed="true"] { border-color: #b9c7ff; }
.theme-settings :focus-visible { outline: 2px solid #d0daff; outline-offset: 2px; }
.publish-theme { justify-self: start; background: #c6d1ff; color: #161f3d; font-weight: 700; }
button:disabled { opacity: .55; cursor: default; }
.theme-error { color: #fda4af; }
</style>

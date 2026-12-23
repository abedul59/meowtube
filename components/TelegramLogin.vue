<script setup>
import { onBeforeUnmount, onMounted, reactive, ref } from 'vue'

const labels = { phone: '手機號碼（含國碼，例如 +886912345678）', code: 'Telegram 驗證碼', password: '兩步驟驗證密碼' }
const types = { phone: 'tel', code: 'text', password: 'password' }
const autocompletes = { phone: 'tel', code: 'one-time-code', password: 'current-password' }

const telegram = useTelegramDirect()
const { user, prompt, notice, shared } = telegram
const sharedGroups = ref([])
const credentials = reactive({ apiId: '', apiHash: '' })
const promptValue = ref('')
const groups = ref([])
const selected = reactive({ public: '', secret: '' })
const busy = ref('')
const errorMessage = ref('')
const message = ref('')

async function run(label, task) {
  busy.value = label
  errorMessage.value = ''
  message.value = ''
  try {
    await task()
  } catch (error) {
    console.error(error)
    errorMessage.value = describeTelegramError(error)
  } finally {
    busy.value = ''
  }
}

// 逐一確認機器人讀得到群組，讓設定錯誤能直接在後台看到。
async function checkSharedGroups() {
  sharedGroups.value = await Promise.all([['public', '一般影片'], ['secret', '私密影片']].map(async ([kind, label]) => {
    try {
      const name = await telegram.getGroupName(kind)
      return `${label}：${name ? `✅ ${name}` : '未設定'}`
    } catch (error) {
      console.error(error)
      return `${label}：❌ 讀不到群組，請確認機器人已加入並設為管理員，且群組 ID 正確`
    }
  }))
}

async function loadGroups() {
  busy.value = '正在讀取群組清單…'
  groups.value = await telegram.listGroups()
  for (const kind of ['public', 'secret']) selected[kind] = telegram.getGroup(kind)
}

const login = () => run('正在連接 Telegram…', async () => {
  await telegram.login({ ...credentials })
  await loadGroups()
})

function answer() {
  const value = promptValue.value
  promptValue.value = ''
  telegram.submitPrompt(value)
}

const logout = () => run('正在登出…', async () => {
  const loggedOut = await telegram.logout()
  groups.value = []
  Object.assign(credentials, { apiId: '', apiHash: '' })
  message.value = loggedOut
    ? '已登出，並清除這台裝置的登入資料。'
    : '已清除這台裝置的資料，但 Telegram 登出失敗。請到 Telegram App 的「設定 → 裝置」移除 MeowTube。'
})

onMounted(async () => {
  Object.assign(credentials, telegram.savedCredentials() ?? {})
  await run('正在連接 Telegram…', async () => {
    try {
      await telegram.connectSaved()
    } catch (error) {
      if (error.needsSetup) return // 尚未登入，顯示登入表單。
      throw error
    }
    await (shared.value ? checkSharedGroups() : loadGroups())
  })
})
onBeforeUnmount(telegram.cancelPrompt)
</script>

<template>
  <div class="space-y-3 text-white" data-test="telegram-login">
    <form v-if="prompt" class="space-y-3" @submit.prevent="answer">
      <label class="block space-y-1 text-sm"><span>{{ labels[prompt] }}</span>
        <input :key="prompt" v-model.trim="promptValue" required class="field" :type="types[prompt]"
          :inputmode="prompt === 'code' ? 'numeric' : undefined" :autocomplete="autocompletes[prompt]">
      </label>
      <button class="action">送出</button>
    </form>

    <div v-else-if="shared" class="space-y-1 text-sm">
      <p v-if="user">✅ 使用網站設定的機器人「{{ user.displayName }}」。任何裝置進站後都能直接使用，不必登入 Telegram。</p>
      <p v-for="line in sharedGroups" :key="line">{{ line }}</p>
    </div>

    <template v-else-if="user">
      <p class="text-sm">✅ 已登入：{{ user.displayName }}。下次開啟會自動登入。</p>
      <label v-for="(name, kind) in { public: '一般影片的群組', secret: '私密影片的群組（沒有可不選）' }" :key="kind" class="block space-y-1 text-sm">
        <span>{{ name }}</span>
        <select v-model="selected[kind]" class="field" :data-test="`group-${kind}`" @change="telegram.setGroup(kind, selected[kind])">
          <option value="">請選擇群組</option>
          <option v-for="group in groups" :key="group.id" :value="String(group.id)">{{ group.name }}</option>
        </select>
      </label>
      <button type="button" class="rounded-lg border border-gray-500 px-3 py-2 text-sm" :disabled="!!busy" @click="logout">
        登出並清除這台裝置的登入資料
      </button>
    </template>

    <form v-else class="space-y-3" @submit.prevent="login">
      <p class="text-sm text-gray-300">
        網站尚未設定機器人，因此每台裝置需要各登入一次。API_ID 和 API_HASH 與 Render 的設定相同。登入資料只存在這台裝置，請勿在別人的裝置登入。
      </p>
      <label class="block space-y-1 text-sm"><span>API_ID</span>
        <input v-model.trim="credentials.apiId" required inputmode="numeric" pattern="[0-9]+" autocomplete="off" class="field">
      </label>
      <label class="block space-y-1 text-sm"><span>API_HASH</span>
        <input v-model.trim="credentials.apiHash" required type="password" autocomplete="off" class="field">
      </label>
      <button class="action" :disabled="!!busy">登入 Telegram</button>
    </form>

    <p v-if="busy && !prompt" role="status" class="text-sm text-gray-300">{{ busy }}</p>
    <p v-if="notice || message" role="status" class="text-sm text-emerald-200">{{ notice || message }}</p>
    <p v-if="errorMessage" role="alert" class="break-words text-sm text-red-300">{{ errorMessage }}</p>
  </div>
</template>

<style scoped>
.field { width: 100%; border: 1px solid #6b7280; border-radius: .5rem; background: #111827; padding: .65rem .75rem; font-size: 1rem; }
.action { border-radius: .5rem; background: #34d399; padding: .65rem 1rem; font-weight: 700; color: #111827; }
.action:disabled { opacity: .45; }
</style>

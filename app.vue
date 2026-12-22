<template>
  <div class="bg-gray-900 min-h-screen text-white font-sans" :class="{ 'festival-site': activeTheme.id !== 'default' }"
    :style="festivalThemeStyle(activeTheme)">
    <FestivalBackdrop v-if="activeTheme.id !== 'default'" :theme="activeTheme" />
    
    <div v-if="!isAuthenticated" class="flex items-center justify-center min-h-screen p-4 bg-gray-900">
      <div class="bg-gray-800 p-8 rounded-2xl shadow-2xl max-w-sm w-full border border-gray-700 animate-fade-in">
        
        <div class="text-center mb-8">
          <span class="text-6xl drop-shadow-lg mb-4 block">🍿</span>
          <h2 class="text-2xl font-bold text-white tracking-wider">私人劇院</h2>
          <p class="text-gray-400 text-sm mt-2">Private Family Theater</p>
        </div>

        <div class="space-y-4">
          <input
            v-model="inputPassword"
            type="password"
            placeholder="請輸入訪問密碼"
            class="w-full bg-gray-900 border border-gray-600 rounded-lg p-4 text-white focus:outline-none focus:border-indigo-500 text-center tracking-[0.5em] font-bold text-lg"
            @keyup.enter="login"
          />
          
          <p v-if="errorMsg" class="text-red-400 text-sm text-center font-bold animate-shake">{{ errorMsg }}</p>

          <button 
            @click="login"
            :disabled="loginBusy"
            class="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-4 rounded-lg transition-colors shadow-lg shadow-indigo-900/50"
          >
            解鎖進入
          </button>
        </div>
      </div>
    </div>

    <div v-else class="festival-page-shell animate-fade-in">
      <NuxtPage />
    </div>

  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { festivalThemeStyle } from '~/utils/festivalThemes'

const { activeTheme, loadTheme } = useFestivalTheme()
onMounted(() => loadTheme().catch(() => {}))

const isAuthenticated = useState('theater-authenticated', () => false)
const inputPassword = ref('')
const errorMsg = ref('')
const loginBusy = ref(false)

onMounted(async () => {
  try {
    const session = await $fetch('/api/theater-session')
    isAuthenticated.value = session.authenticated
  } catch {
    errorMsg.value = '目前無法連線至登入服務。'
  }
})

async function login() {
  if (loginBusy.value || !inputPassword.value) return
  loginBusy.value = true
  errorMsg.value = ''
  try {
    const session = await $fetch('/api/theater-session', {
      method: 'POST',
      body: { password: inputPassword.value }
    })
    isAuthenticated.value = session.authenticated
  } catch (error) {
    errorMsg.value = error.statusCode === 401 ? '密碼錯誤，請重新輸入。' : '目前無法連線至登入服務。'
  } finally {
    inputPassword.value = ''
    loginBusy.value = false
  }
}
</script>

<style>
.festival-site {
  background: radial-gradient(ellipse at 50% 0, var(--festival-surface), transparent 35rem), var(--festival-base);
}
.festival-site > .bg-gray-900, .festival-site > .festival-page-shell > .bg-gray-900,
.festival-site > .festival-page-shell > [class*="bg-[#1a1c23]"] {
  background-color: transparent;
}
.festival-site > .bg-gray-900, .festival-site > .festival-page-shell > .min-h-screen {
  min-height: calc(100vh - 8.5rem);
}
/* 全域深色背景，確保滑動時不會露出白底 */
body {
  background-color: #111827;
  margin: 0;
}

.animate-fade-in { animation: fadeIn 0.4s ease-out; }
@keyframes fadeIn { 
  from { opacity: 0; transform: translateY(10px); } 
  to { opacity: 1; transform: translateY(0); } 
}

.animate-shake { animation: shake 0.4s cubic-bezier(.36,.07,.19,.97) both; }
@keyframes shake {
  10%, 90% { transform: translate3d(-1px, 0, 0); }
  20%, 80% { transform: translate3d(2px, 0, 0); }
  30%, 50%, 70% { transform: translate3d(-4px, 0, 0); }
  40%, 60% { transform: translate3d(4px, 0, 0); }
}
</style>
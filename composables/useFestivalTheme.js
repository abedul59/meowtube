import { getFestivalTheme } from '~/utils/festivalThemes'

export function useFestivalTheme() {
  const supabase = useSupabaseClient()
  const activeId = useState('festival-theme', () => 'default')
  const activeTheme = computed(() => getFestivalTheme(activeId.value))

  async function loadTheme() {
    const { data, error } = await supabase.from('site_theme').select('theme_id').eq('id', true).single()
    if (error) throw error
    activeId.value = getFestivalTheme(data.theme_id).id
  }

  async function saveTheme(themeId) {
    const data = await $fetch('/api/site-theme', { method: 'PUT', body: { themeId } })
    activeId.value = getFestivalTheme(data.themeId).id
  }

  return { activeId, activeTheme, loadTheme, saveTheme }
}

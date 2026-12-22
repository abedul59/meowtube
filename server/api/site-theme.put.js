import { defaultTheme, festivalThemes } from '~/utils/festivalThemes'

export default defineEventHandler(async event => {
  requireSameOriginJson(event)
  const config = theaterConfig(event)
  const session = await theaterSession(event, config)
  if (session.data.authenticated !== true) {
    throw createError({ statusCode: 401, statusMessage: 'Theater session required' })
  }

  const { themeId } = (await readBody(event)) ?? {}
  if (themeId !== defaultTheme.id && !festivalThemes.some(theme => theme.id === themeId)) {
    throw createError({ statusCode: 400, statusMessage: 'Unknown theme' })
  }

  const key = config.themeSupabaseSecretKey
  if (!key.startsWith('sb_secret_') || !config.public.supabase?.url) {
    throw createError({ statusCode: 503, statusMessage: 'Theme storage is not configured' })
  }
  try {
    const [saved] = await $fetch('/rest/v1/site_theme', {
      baseURL: config.public.supabase.url,
      method: 'PATCH',
      query: { id: 'eq.true', select: 'theme_id' },
      headers: { apikey: key, Prefer: 'return=representation' },
      body: { theme_id: themeId },
      retry: 0
    })
    if (saved?.theme_id !== themeId) throw new Error('Theme row was not updated')
    return { themeId: saved.theme_id }
  } catch {
    throw createError({ statusCode: 502, statusMessage: 'Could not save site theme' })
  }
})

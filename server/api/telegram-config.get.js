// 只提供給已用進站密碼登入的瀏覽器。設定不完整時視為未啟用。
export default defineEventHandler(async event => {
  const config = theaterConfig(event)
  const session = await theaterSession(event, config)
  if (session.data.authenticated !== true) {
    throw createError({ statusCode: 401, statusMessage: 'Theater session required' })
  }

  const { apiId, apiHash, botToken, publicGroupId, secretGroupId } = config.telegram
  if (!apiId || !apiHash || !botToken || !publicGroupId) return { configured: false }
  return {
    configured: true,
    apiId: Number(apiId),
    apiHash: String(apiHash),
    botToken: String(botToken),
    groups: { public: Number(publicGroupId), secret: Number(secretGroupId) || null }
  }
})

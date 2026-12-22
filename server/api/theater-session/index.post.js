export default defineEventHandler(async event => {
  requireSameOriginJson(event)
  const config = theaterConfig(event)
  const body = await readBody(event)
  if (!matchesTheaterPassword(body?.password, config.theaterPassword)) {
    throw createError({ statusCode: 401, statusMessage: 'Incorrect theater password' })
  }
  const session = await theaterSession(event, config)
  await session.update({ authenticated: true })
  return { authenticated: true }
})

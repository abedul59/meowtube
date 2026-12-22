export default defineEventHandler(async event => {
  const session = await theaterSession(event)
  return { authenticated: session.data.authenticated === true }
})

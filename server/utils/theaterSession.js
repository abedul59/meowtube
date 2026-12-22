import { createHash, timingSafeEqual } from 'node:crypto'

export function theaterConfig(event) {
  const config = useRuntimeConfig(event)
  if (config.theaterPassword.length < 16 || config.theaterSessionKey.length < 32) {
    throw createError({ statusCode: 503, statusMessage: 'Theater login is not configured' })
  }
  return config
}

export function matchesTheaterPassword(candidate, password) {
  if (typeof candidate !== 'string' || candidate.length > 512) return false
  const digest = value => createHash('sha256').update(value).digest()
  return timingSafeEqual(digest(candidate), digest(password))
}

export function theaterSession(event, config = theaterConfig(event)) {
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  return useSession(event, {
    name: 'meowtube-theater',
    password: config.theaterSessionKey,
    maxAge: 8 * 60 * 60,
    cookie: { httpOnly: true, secure: !import.meta.dev, sameSite: 'strict', path: '/' }
  })
}

export function requireSameOriginJson(event) {
  const origin = getHeader(event, 'origin')
  const type = getHeader(event, 'content-type')?.split(';')[0]
  if (!origin || new URL(getRequestURL(event)).origin !== origin || type !== 'application/json') {
    throw createError({ statusCode: 403, statusMessage: 'Same-origin JSON request required' })
  }
}

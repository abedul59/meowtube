// 只服務 /direct-test 測試頁：把 <video> 的 Range 請求轉交給頁面，由頁面向 Telegram 取得資料。
const STREAM_PREFIX = '/direct-test/stream/'
const REPLY_TIMEOUT_MS = 60_000

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()))
self.addEventListener('message', event => {
  if (event.data?.type === 'claim') event.waitUntil(self.clients.claim())
})

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url)
  if (url.origin !== self.location.origin || !url.pathname.startsWith(STREAM_PREFIX)) return
  event.respondWith(respond(event, url.pathname.slice(STREAM_PREFIX.length)))
})

async function respond(event, sourceId) {
  const client = await self.clients.get(event.clientId)
  if (!client) return new Response(null, { status: 503 })

  const reply = await askPage(client, { type: 'direct-test-range', sourceId, range: event.request.headers.get('Range') })
  return new Response(reply.body ?? null, { status: reply.status, headers: reply.headers })
}

function askPage(client, message) {
  return new Promise(resolve => {
    const channel = new MessageChannel()
    const finish = reply => {
      clearTimeout(timer)
      channel.port1.close()
      resolve(reply)
    }
    const timer = setTimeout(() => finish({ status: 504 }), REPLY_TIMEOUT_MS)
    channel.port1.onmessage = event => finish(event.data)
    client.postMessage(message, [channel.port2])
  })
}

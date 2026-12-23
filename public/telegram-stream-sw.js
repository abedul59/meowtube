// 只處理 /telegram-stream/：把 <video> 的 Range 請求轉交給頁面，由頁面向 Telegram 取得資料。
// 其他請求一律不攔截。
const STREAM_PREFIX = '/telegram-stream/'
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
  const message = { type: 'telegram-range', sourceId, range: event.request.headers.get('Range') }
  const client = event.clientId && await self.clients.get(event.clientId)
  // 部分瀏覽器的影片請求不帶 clientId，此時詢問所有分頁，由持有該影片的分頁回答。
  const pages = client ? [client] : await self.clients.matchAll({ type: 'window' })
  const reply = await Promise.any(pages.map(async page => {
    const answer = await askPage(page, message)
    if (answer.status === 404) throw new Error('not the owner')
    return answer
  })).catch(() => ({ status: 404 }))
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

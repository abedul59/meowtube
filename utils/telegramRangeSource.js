export const BLOCK_SIZE = 512 * 1024
const READ_AHEAD_BLOCKS = 6
const MAX_CACHED_BLOCKS = 48

// 解析單一 Range。無標頭時視為從頭開始；無法滿足時回傳 null。
export function parseRange(header, size) {
  if (!header) return { start: 0, end: size - 1 }
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim())
  if (!match || (!match[1] && !match[2])) return null

  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]))
  const end = match[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1
  return start <= end && start < size ? { start, end } : null
}

// 以固定大小的區塊讀取影片，並預先下載後面幾塊，讓播放保持順暢。
export function createRangeSource({ size, mimeType, fetchBlock }) {
  const blocks = new Map()
  const lastBlock = Math.floor((size - 1) / BLOCK_SIZE)

  function getBlock(index) {
    let block = blocks.get(index)
    if (block) {
      blocks.delete(index)
    } else {
      const controller = new AbortController()
      const created = { controller, waiting: 0, done: false }
      created.bytes = fetchBlock(index * BLOCK_SIZE, BLOCK_SIZE, controller.signal)
      created.bytes.then(() => { created.done = true }, () => {
        if (blocks.get(index) === created) blocks.delete(index)
      })
      block = created
    }
    blocks.set(index, block)
    while (blocks.size > MAX_CACHED_BLOCKS) drop(blocks.keys().next().value)
    return block
  }

  function drop(index) {
    blocks.get(index).controller.abort()
    blocks.delete(index)
  }

  // 跳轉後，取消已經用不到的預先下載，讓新位置優先。
  function dropUnneeded(first, last) {
    for (const [index, block] of blocks) {
      if (!block.done && !block.waiting && (index < first || index > last)) drop(index)
    }
  }

  function dispose() {
    for (const index of [...blocks.keys()]) drop(index)
  }

  // 每次最多回傳一個區塊；瀏覽器會依 Content-Range 自動要求下一段。
  async function respond(rangeHeader) {
    const range = parseRange(rangeHeader, size)
    if (!range) return { status: 416, headers: { 'Content-Range': `bytes */${size}` } }

    const index = Math.floor(range.start / BLOCK_SIZE)
    const blockStart = index * BLOCK_SIZE
    const end = Math.min(range.end, blockStart + BLOCK_SIZE - 1)
    const last = Math.min(index + READ_AHEAD_BLOCKS, lastBlock)
    dropUnneeded(index, last)
    const block = getBlock(index)
    block.waiting++
    for (let i = index + 1; i <= last; i++) getBlock(i)

    const bytes = await block.bytes.finally(() => { block.waiting-- })
    if (bytes.length < end - blockStart + 1) throw new Error('Telegram 回傳的影片資料不完整')
    return {
      status: 206,
      headers: {
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'no-store',
        'Content-Length': String(end - range.start + 1),
        'Content-Range': `bytes ${range.start}-${end}/${size}`,
        'Content-Type': mimeType
      },
      body: bytes.slice(range.start - blockStart, end - blockStart + 1).buffer
    }
  }

  return { respond, dispose }
}

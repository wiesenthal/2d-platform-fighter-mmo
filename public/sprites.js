// The worker and the fallback share the exact same pixel cutoffs. Decode each atlas
// once. Transfer only its small fighter cells to the renderer.
const background = typeof document === 'undefined'
const memo = (globalThis.fighterSheets ??= new Map())
const pending = new Map()
let worker,
  idle,
  serial = 0
let available =
  typeof Worker !== 'undefined' &&
  typeof OffscreenCanvas !== 'undefined' &&
  typeof createImageBitmap === 'function'

async function cut(source, boxes, threshold) {
  const result = []
  let started = performance.now()
  for (const [x, y, w, h] of boxes) {
    const cell = background ? new OffscreenCanvas(w, h) : document.createElement('canvas')
    if (!background) {
      cell.width = w
      cell.height = h
    }
    const ctx = cell.getContext('2d', { willReadFrequently: !!threshold })
    ctx.drawImage(source, x, y, w, h, 0, 0, w, h)
    if (threshold) {
      const pixels = ctx.getImageData(0, 0, w, h)
      const data = pixels.data
      for (let i = 3; i < data.length; i += 4) data[i] = data[i] < threshold ? 0 : 255
      ctx.putImageData(pixels, 0, 0)
    }
    result.push(background ? cell.transferToImageBitmap() : cell)
    if (!background && performance.now() - started > 4) {
      await new Promise((resolve) => requestAnimationFrame(resolve))
      started = performance.now()
    }
  }
  return result
}
if (background)
  self.onmessage = async ({ data: { id, url, boxes, threshold } }) => {
    let image
    try {
      const response = await fetch(url, {
        headers: { Accept: 'image/webp,image/png' },
        signal: AbortSignal.timeout(15000),
      })
      if (!response.ok) throw Error('atlas unavailable')
      image = await createImageBitmap(await response.blob())
      const cells = await cut(image, boxes, threshold)
      self.postMessage({ id, cells }, cells)
    } catch {
      self.postMessage({ id })
    } finally {
      image?.close()
    }
  }
function schedule(url, boxes, threshold) {
  return new Promise((resolve, reject) => {
    if (!worker) {
      worker = new Worker(import.meta.url, { type: 'module' })
      worker.onmessage = ({ data: { id, cells } }) => {
        const task = pending.get(id)
        if (!task) return
        pending.delete(id)
        if (cells) task.resolve(cells)
        else task.reject()
        if (!pending.size)
          idle = setTimeout(() => {
            worker?.terminate()
            worker = null
          }, 3000)
      }
      worker.onerror = () => {
        available = false
        worker?.terminate()
        worker = null
        for (const task of pending.values()) task.reject()
        pending.clear()
      }
    }
    clearTimeout(idle)
    const id = ++serial
    pending.set(id, { resolve, reject })
    worker.postMessage({ id, url, boxes, threshold })
  })
}
async function readImage(url) {
  const image = new Image()
  const timeout = setTimeout(() => image.removeAttribute('src'), 12000)
  try {
    image.src = url
    await image.decode()
    return image
  } finally {
    clearTimeout(timeout)
  }
}
async function decode(url, boxes, threshold) {
  // Pre-cut sheets use the same image request as the HTML preload. Only the
  // original, unprocessed sheets need a worker to threshold their alpha mask.
  if (available && threshold) {
    try {
      return await schedule(url, boxes, threshold)
    } catch {}
  }
  let image
  try {
    image = await readImage(url)
  } catch {
    // A cached, truncated response must not poison the second attempt.
    const retry = new URL(url, location.href)
    retry.searchParams.set('retry', Date.now())
    image = await readImage(retry.href)
  }
  if (boxes.some(([x, y, w, h]) => x + w > image.naturalWidth || y + h > image.naturalHeight))
    throw Error('Incomplete sprite sheet ' + url)
  return cut(image, boxes, threshold)
}
export function sprites(url, boxes, threshold) {
  const key = url + ':' + threshold + ':' + JSON.stringify(boxes)
  if (!memo.has(key)) {
    const work = decode(url, boxes, threshold).catch((e) => {
      memo.delete(key)
      throw e
    })
    // Hot deployments can replace art while a tab stays open for hours.
    // Evict only the lookup. Active frames still own their image objects.
    if (memo.size >= 40) memo.delete(memo.keys().next().value)
    memo.set(key, work)
  }
  return memo.get(key)
}

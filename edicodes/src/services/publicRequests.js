import axios from 'axios'

export const READ_TIMEOUT_MS = 8000

// Use on reads only. Do not retry writes or payment requests.
export const publicHttp = axios.create({ timeout: READ_TIMEOUT_MS })

// A deadline is needed for fetch bodies and for assets that may get stuck even
// after the browser has received response headers.
export async function withDeadline(operation, { signal, timeout = READ_TIMEOUT_MS } = {}) {
  const controller = new AbortController()
  let timer
  let upstreamAbort
  const stop = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const error = new Error('Request timed out')
      error.name = 'TimeoutError'
      reject(error)
      controller.abort(error)
    }, timeout)
    if (signal) {
      upstreamAbort = () => {
        reject(signal.reason)
        controller.abort(signal.reason)
      }
      if (signal.aborted) upstreamAbort()
      else signal.addEventListener('abort', upstreamAbort, { once: true })
    }
  })
  try {
    return await Promise.race([stop, Promise.resolve().then(() => {
      controller.signal.throwIfAborted()
      return operation(controller.signal)
    })])
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', upstreamAbort)
  }
}

export function fetchJson(url, { signal, ...options } = {}) {
  return withDeadline(async requestSignal => {
    const response = await fetch(url, { ...options, signal: requestSignal })
    if (!response.ok) throw new Error(`Request failed (${response.status})`)
    return response.json()
  }, { signal })
}

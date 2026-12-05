import { test } from 'node:test'
import assert from 'node:assert/strict'
import { READ_TIMEOUT_MS, publicHttp, withDeadline } from '../src/services/publicRequests.js'

test('public reads have a finite timeout and successful work returns normally', async () => {
  assert.equal(publicHttp.defaults.timeout, READ_TIMEOUT_MS)
  assert.equal(await withDeadline(async () => 'ok'), 'ok')
})

test('a request that never settles rejects and is aborted at its deadline', async () => {
  let signal
  await assert.rejects(withDeadline(s => {
    signal = s
    return new Promise(() => {})
  }, { timeout: 30 }), { name: 'TimeoutError' })
  assert.equal(signal.aborted, true)
})

test('navigation cancellation aborts pending work without starting cancelled work', async () => {
  const controller = new AbortController()
  let signal
  const p = withDeadline(s => {
    signal = s
    return new Promise(() => {})
  }, { signal: controller.signal })
  await Promise.resolve()
  controller.abort()
  await assert.rejects(p, { name: 'AbortError' })
  assert.equal(signal.aborted, true)
  await assert.rejects(withDeadline(() => assert.fail('must not start'), { signal: controller.signal }), { name: 'AbortError' })
})

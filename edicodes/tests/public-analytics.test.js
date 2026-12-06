import test from 'node:test'
import assert from 'node:assert/strict'
import { createAnalyticsTracker, isItadbeerLink, referralAttribution } from '../src/services/analyticsService.js'

function fakeBrowser(entries = {}, navigator = {}, replies = []) {
  const values = new Map(Object.entries(entries))
  const calls = []
  let counter = 0
  return {
    calls, values,
    win: {
      navigator: { userAgent: 'Mozilla/5.0', ...navigator },
      document: { referrer: 'https://www.google.com/search?q=private' },
      location: { origin: 'https://edrisranjbar.ir', href: 'https://edrisranjbar.ir/blog' },
      crypto: { randomUUID: () => '1ef00000-0000-4000-8000-' + String(++counter).padStart(12, '0') },
      localStorage: { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) },
      fetch: async (target, options) => {
        calls.push({ target, data: Object.fromEntries(options.body ?? []), referrerPolicy: options.referrerPolicy })
        return { status: replies.length ? replies.shift() : 204 }
      },
    },
  }
}

test('fingerprint-free identifier, attribution, route deduplication and post load matching', () => {
  const { win, calls } = fakeBrowser()
  const tracker = createAnalyticsTracker(win, 'https://api.example/api/')
  const blog = { name: 'blog', path: '/blog', query: { utm_source: 'Telegram', utm_campaign: 'private' } }
  tracker.trackNavigation(blog)
  tracker.trackNavigation({ ...blog, hash: '#part' }, blog)
  const post = { name: 'post', path: '/blog/test' }
  tracker.trackNavigation(post, blog)
  tracker.recordPostView(8, '/blog/previous')
  tracker.recordPostView(9, '/blog/test')
  tracker.recordPostView(9, '/blog/test')
  tracker.trackNavigation({ name: 'admin-analytics', path: '/admin/analytics' }, post)

  assert.equal(calls.length, 2)
  assert.equal(calls[0].target, 'https://api.example/api/analytics/events')
  assert.equal(calls[0].referrerPolicy, 'no-referrer')
  assert.equal(calls[0].data.campaign_source, 'telegram')
  assert.equal(calls[0].data.referrer_host, 'google.com')
  assert.equal(calls[0].data.utm_campaign, undefined)
  assert.equal(calls[1].data.post_id, '9')
  assert.equal(calls[0].data.visitor_id, calls[1].data.visitor_id)
  assert.notEqual(calls[0].data.event_id, calls[1].data.event_id)
})

test('temporary failure retries the same event without duplicating method or identity', async () => {
  const { win, calls } = fakeBrowser({}, {}, [503, 204])
  const tracker = createAnalyticsTracker(win, 'https://api.example/api')
  tracker.trackNavigation({ name: 'home', path: '/' })
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(calls.length, 2)
  assert.deepEqual(calls[0].data, calls[1].data)
})

test('privacy, known robots, admin token and explicit opt-out prevent collection', () => {
  for (const [entries, navigator] of [
    [{ admin_token: 'internal' }, {}],
    [{ 'edicodes.analytics.optOut': '1' }, {}],
    [{}, { globalPrivacyControl: true }],
    [{}, { doNotTrack: '1' }],
    [{}, { webdriver: true }],
    [{}, { userAgent: 'Googlebot' }],
  ]) {
    const { win, calls, values } = fakeBrowser(entries, navigator)
    createAnalyticsTracker(win, '/api').trackNavigation({ name: 'home', path: '/' })
    assert.deepEqual(calls, [])
    assert.equal(values.has('edicodes.analytics.visitor.v1'), false)
  }
})

test('outbound attribution accepts exact ITadbeer host only, retaining the current article', () => {
  const { win, calls } = fakeBrowser()
  const tracker = createAnalyticsTracker(win, '/api')
  tracker.trackNavigation({ name: 'post', path: '/blog/test' })
  tracker.recordPostView(9, '/blog/test')
  function click(href) {
    tracker.captureOutbound({ type: 'click', target: { closest: () => ({ href, hasAttribute: () => false }) } })
  }
  click('https://itadbeer.com.evil.example')
  click('https://itadbeer.com/service?ref=private')
  assert.equal(calls.length, 2)
  assert.equal(calls[1].data.kind, 'itadbeer_click')
  assert.equal(calls[1].data.post_id, '9')
  assert.equal(calls[1].data.href, undefined)
  assert.equal(isItadbeerLink('https://user:pass@unrelated.example', win.location.href), false)
  assert.deepEqual(referralAttribution('https://unknown.example/private?personal=1', win.location.origin),
    { other_referrer: 1 })
})

test('deployment opt-out preserves legacy views without creating a browser ID', () => {
  const { win, calls, values } = fakeBrowser()
  const tracker = createAnalyticsTracker(win, '/api', { collectReach: false })
  const blog = { name: 'blog', path: '/blog', query: { utm_source: 'Telegram' } }
  tracker.trackNavigation(blog)
  tracker.trackNavigation({ name: 'post', path: '/blog/test' }, blog)
  tracker.recordPostView(9, '/blog/test')
  assert.deepEqual(calls.map(call => call.target), ['/api/page-view', '/api/posts/9/view'])
  assert.deepEqual(calls[0].data, { path: '/blog' })
  assert.equal(values.has('edicodes.analytics.visitor.v1'), false)
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { collectPostEntries, staticPaths } from '../generate-sitemap.js'

const result = (page, rows, last = 2, total = 3) => ({
  data: rows.map(slug => ({ slug, updated_at: '2026-12-05T00:00:00Z' })),
  meta: { current_page: page, last_page: last, total },
})

test('visits every page and encodes a Persian slug', async () => {
  const visited = []
  const entries = await collectPostEntries(async page => {
    visited.push(page)
    return result(page, page === 1 ? ['one', 'آموزش'] : ['three'])
  })
  assert.deepEqual(visited, [1, 2])
  assert.deepEqual(entries.map(row => row.url), ['/blog/one', '/blog/' + encodeURIComponent('آموزش'), '/blog/three'])
  assert.ok(entries.every(row => row.lastmod === '2026-12-05T00:00:00Z'))
  assert.ok(!staticPaths.some(url => url.includes('/category/') || url.includes('/admin')))
})

test('rejects API failures, malformed pagination and shifted duplicates', async () => {
  await assert.rejects(collectPostEntries(async p => {
    if (p === 2) throw new Error('Offline')
    return result(p, ['one', 'two'])
  }), /Offline/)
  await assert.rejects(collectPostEntries(async () => ({ data: [] })), /pagination/)
  await assert.rejects(collectPostEntries(async p => result(p, p === 1 ? ['one', 'two'] : ['two'])), /count changed/)
})

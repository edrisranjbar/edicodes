import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { collectPostEntries, refreshSitemap, staticPaths } from '../generate-sitemap.js'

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

test('build fallback preserves the last valid sitemap, but refresh remains strict', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'edicodes-sitemap-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const target = pathToFileURL(join(dir, 'sitemap.xml'))
  const warnings = []
  const log = { warn: message => warnings.push(message), log() {} }
  const offline = async () => { throw new Error('API unavailable') }

  assert.equal(await refreshSitemap({ target, log, getPage: async p => result(p, ['one'], 1, 1) }), 'refreshed')
  const original = await readFile(target, 'utf8')
  assert.match(original, /<loc>https:\/\/edrisranjbar\.ir\/blog\/one<\/loc>/)
  assert.equal(await refreshSitemap({ target, log, getPage: offline, allowFallback: true }), 'fallback')
  assert.match(warnings[0], /last valid sitemap/)
  await assert.rejects(refreshSitemap({ target, log, getPage: offline }), /API unavailable/)
  assert.equal(await readFile(target, 'utf8'), original)

  for (const invalid of ['<html>Not a sitemap</html>', original.replace('/blog/one', '/blog/category/one'),
    original.replace('https://edrisranjbar.ir/blog/one', 'https://other.example/blog/one')]) {
    await writeFile(target, invalid)
    await assert.rejects(refreshSitemap({ target, log, getPage: offline, allowFallback: true }), /no usable fallback sitemap/)
  }
  await rm(target)
  await assert.rejects(refreshSitemap({ target, log, getPage: offline, allowFallback: true }), /no usable fallback sitemap/)
})

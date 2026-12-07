import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readBlogSeed } from './blogSeed.js'

function page(textContent, innerHTML = '<p>Hello</p>') {
  let script = { textContent, remove() { script = null } }
  return { getElementById: (id) => id === 'edicodes-blog-seed' ? script : { innerHTML } }
}

test('reads only a matching public article and consumes the seed', () => {
  const post = { id: 1, content: '<p>Hello</p>' }
  const doc = page(JSON.stringify({ slug: 'public-post', post: { id: 1 } }))
  assert.deepEqual(readBlogSeed(doc, 'public-post'), { slug: 'public-post', post })
  assert.equal(readBlogSeed(doc, 'public-post'), null)
})

test('accepts a matching explicit 404 but ignores unrelated or invalid payloads', () => {
  assert.deepEqual(readBlogSeed(page('{"slug":"missing","post":null}'), 'missing'), { slug: 'missing', post: null })
  assert.equal(readBlogSeed(page('{"slug":"old","post":null}'), 'new'), null)
  assert.equal(readBlogSeed(page('{"slug":"new","post":{"id":"a","content":"b"}}'), 'new'), null)
  assert.equal(readBlogSeed(page('not-json'), 'new'), null)
})

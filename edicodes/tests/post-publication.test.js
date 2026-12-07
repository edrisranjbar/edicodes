import assert from 'node:assert/strict'
import test from 'node:test'
import { publicationEditState, publicationPayload, postPublicationBadge } from '../src/utils/postPublication.js'

test('a title-only edit sends neither publication field even when a scheduled post is live', () => {
  const post = { status: 'published', stored_status: 'scheduled', published_at: '2026-12-07T09:03' }
  const initial = publicationEditState(post)
  assert.equal(initial.status, 'scheduled')
  assert.deepEqual(publicationPayload({ ...initial, title: 'Changed' }, initial), {})
})

test('explicit changes are sent, with local datetime converted to a precise instant', () => {
  const initial = { status: 'scheduled', published_at: '2026-12-07T09:03' }
  assert.deepEqual(publicationPayload({ ...initial, status: 'draft' }, initial), { status: 'draft' })
  assert.deepEqual(publicationPayload({ ...initial, published_at: '2026-12-08T10:00' }, initial), {
    published_at: new Date(2026, 11, 8, 10, 0).toISOString(),
  })
})

test('dashboard badges distinguish due, future and draft posts', () => {
  assert.equal(postPublicationBadge({ status: 'scheduled', published: false, effective_status: 'published' }).label, 'منتشر شده')
  assert.equal(postPublicationBadge({ status: 'scheduled', published: false }).label, 'زمان‌بندی شده')
  assert.equal(postPublicationBadge({ status: 'draft', published: false }).label, 'پیش‌نویس')
})

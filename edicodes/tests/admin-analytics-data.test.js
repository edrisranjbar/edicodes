import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizeCount, readReach } from '../src/views/admin/analytics/analyticsData.js'

test('keeps uninstrumented reach separate from legacy estimates', () => {
  for (const payload of [
    { uniqueVisitors: 10 },
    { reach: { available: false, totalVisitors: 0 } },
  ]) {
    assert.equal(readReach(payload), null)
  }
  assert.equal(normalizeCount(undefined), null)
  assert.equal(normalizeCount(0), 0)
})

test('calculates reach goal from tracked days only and uses new / total reach', () => {
  const reach = readReach({
    totalViews: 600,
    uniqueVisitors: 400,
    reach: {
      available: true,
      totalVisitors: 40,
      newVisitors: 10,
      returningVisitors: 30,
      outboundClicks: 0,
      daily: [
        { date: '2026-12-03', visitors: 20 },
        { date: '2026-12-01', visitors: null },
        { date: '2026-12-02', visitors: 0 },
        { date: 'not-a-date', visitors: 40 },
      ],
    },
  })
  assert.deepEqual(
    reach.days.map((row) => row.visitors),
    [0, 20],
  )
  assert.equal(reach.average, 10)
  assert.equal(reach.goalPercent, 1)
  assert.equal(reach.newPercent, 25)
  assert.equal(reach.outboundClicks, 0)
})

test('does not present an unknown average or undefined new-visitor ratio as a zero', () => {
  const reach = readReach({
    reach: { available: true, totalVisitors: 0, newVisitors: 0, daily: [] },
  })
  assert.equal(reach.average, null)
  assert.equal(reach.goalPercent, null)
  assert.equal(reach.newPercent, null)
  assert.equal(reach.outboundClicks, null)
})

test('fills measured zero days but omits days before tracking began', () => {
  const reach = readReach({
    period: { start: '2026-12-01', end: '2026-12-05' },
    reach: {
      available: true,
      trackingStartedAt: '2026-12-03',
      daily: [
        { date: '2026-12-02', visitors: 111 },
        { date: '2026-12-03', visitors: 12, views: 22 },
        { date: '2026-12-05', visitors: 3, views: 5 },
      ],
    },
  })
  assert.deepEqual(reach.days, [
    { date: '2026-12-03', visitors: 12, views: 22 },
    { date: '2026-12-04', visitors: 0, views: 0 },
    { date: '2026-12-05', visitors: 3, views: 5 },
  ])
  assert.equal(reach.average, 5)
})

export const DAILY_REACH_GOAL = 1000

export function normalizeCount(value) {
  if (value === null || value === undefined || value === '') return null
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null
}

const isoDate = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const stamp = Date.parse(`${value}T00:00:00Z`)
  return Number.isFinite(stamp) && new Date(stamp).toISOString().slice(0, 10) === value
    ? stamp
    : null
}

const DAY_MS = 24 * 60 * 60 * 1000

function dailyReachRows(reach, period) {
  const values = new Map(
    (Array.isArray(reach.daily) ? reach.daily : [])
      .map((row) => [
        row?.date,
        {
          visitors: normalizeCount(row?.visitors),
          views: normalizeCount(row?.views),
        },
      ])
      .filter(([date, { visitors }]) => isoDate(date) !== null && visitors !== null),
  )
  const periodStart = isoDate(period?.start)
  const periodEnd = isoDate(period?.end)
  const trackingStart = isoDate(reach.trackingStartedAt)
  if (periodStart !== null && periodEnd !== null && trackingStart !== null) {
    // All calendar days in the measured window count, even if a query returns
    // only dates with data. Do not fabricate zeros before tracking starts.
    const start = Math.max(periodStart, trackingStart)
    if (periodEnd < start) return []
    if (periodEnd - start < 366 * DAY_MS) {
      return Array.from({ length: 1 + (periodEnd - start) / DAY_MS }, (_, index) => {
        const date = new Date(start + index * DAY_MS).toISOString().slice(0, 10)
        return { date, ...(values.get(date) ?? { visitors: 0, views: 0 }) }
      })
    }
  }
  return [...values]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, totals]) => ({ date, ...totals }))
}

export function readReach(analytics) {
  const reach = analytics?.reach
  if (reach?.available !== true) return null
  const days = dailyReachRows(reach, analytics?.period)
  const average = days.length
    ? days.reduce((total, { visitors }) => total + visitors, 0) / days.length
    : null
  const newVisitors = normalizeCount(reach.newVisitors)
  const totalVisitors = normalizeCount(reach.totalVisitors)

  return {
    ...reach,
    days,
    average,
    goalPercent: average === null ? null : (average / DAILY_REACH_GOAL) * 100,
    totalVisitors,
    newVisitors,
    returningVisitors: normalizeCount(reach.returningVisitors),
    newPercent:
      newVisitors !== null && totalVisitors > 0 ? (newVisitors / totalVisitors) * 100 : null,
    viewEvents: normalizeCount(reach.viewEvents),
    outboundClicks: normalizeCount(reach.outboundClicks),
    sources: Array.isArray(reach.sources) ? reach.sources : [],
    topPosts: Array.isArray(reach.topPosts) ? reach.topPosts : [],
  }
}

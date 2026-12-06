const VISITOR_KEY = 'edicodes.analytics.visitor.v1'
const ROUTES = new Set(['home', 'blog', 'post', 'contact', 'study', 'donation', 'courses', 'course-detail'])
const UUID_V4 = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/

const SOURCES = new Map([
  ['google', 'google'], ['t.me', 'telegram'], ['telegram', 'telegram'], ['tg', 'telegram'],
  ['youtube', 'youtube'], ['youtu.be', 'youtube'], ['yt', 'youtube'], ['x', 'x'],
  ['twitter', 'x'], ['linkedin', 'linkedin'],
])

function campaignSource(value) {
  return typeof value === 'string' ? SOURCES.get(value.toLowerCase().trim()) : undefined
}

export function referralAttribution(value, currentOrigin) {
  try {
    const currentHost = new URL(currentOrigin).hostname.replace(/^www\./, '')
    const referrer = new URL(value)
    const host = referrer.hostname.replace(/^www\./, '')
    if (!['https:', 'http:'].includes(referrer.protocol) || host === currentHost) return {}
    if (/^google\.(?:com|[a-z]{2}|co\.[a-z]{2}|com\.[a-z]{2})$/.test(host)) return { referrer_host: 'google.com' }
    if (['t.me', 'telegram.me', 'telegram.org', 'web.telegram.org'].includes(host)) return { referrer_host: 't.me' }
    if (['youtube.com', 'm.youtube.com', 'youtu.be'].includes(host)) return { referrer_host: 'youtube.com' }
    if (['twitter.com', 'x.com', 't.co'].includes(host)) return { referrer_host: 'x.com' }
    if (['linkedin.com', 'lnkd.in'].includes(host)) return { referrer_host: 'linkedin.com' }
    return { other_referrer: 1 }
  } catch {
    return {}
  }
}

function optedOut(win) {
  const agent = win.navigator?.userAgent || ''
  return win.navigator?.globalPrivacyControl === true ||
    win.navigator?.webdriver === true ||
    ['1', 'yes'].includes(String(win.navigator?.doNotTrack ?? win.doNotTrack)) ||
    !agent || /bot|crawler|spider|slurp|headless|lighthouse|pagespeed|curl\/|wget\/|python-requests|uptimerobot/i.test(agent)
}

export function isItadbeerLink(href, base) {
  try {
    const url = new URL(href, base)
    return ['https:', 'http:'].includes(url.protocol) &&
      ['itadbeer.com', 'www.itadbeer.com'].includes(url.hostname)
  } catch {
    return false
  }
}

/**
 * Count a successful navigation once. Route state exists only in this tab, and the
 * retry reuses the same event ID. The browser identifier is random, never derived
 * from device characteristics, and never shared with an external service.
 */
export function createAnalyticsTracker(win, apiBase, { collectReach = true } = {}) {
  let navigation
  let attribution
  const trackedBase = typeof apiBase === 'string' ? apiBase.replace(/\/+$/, '') : ''

  function trackingAllowed() {
    try {
      return !optedOut(win) && !win.localStorage.getItem('admin_token') &&
        win.localStorage.getItem('edicodes.analytics.optOut') !== '1'
    } catch {
      return false
    }
  }

  function visitorId() {
    try {
      if (!trackingAllowed()) return
      const storage = win.localStorage
      let id = storage.getItem(VISITOR_KEY)
      if (!id || !UUID_V4.test(id)) {
        id = win.crypto.randomUUID()
        storage.setItem(VISITOR_KEY, id)
      }
      return id
    } catch {
      // If storage or secure randomness is unavailable, do not fingerprint a fallback.
    }
  }

  async function transmit(payload, retry) {
    for (let attempt = 0; attempt < (retry ? 2 : 1); attempt++) {
      if (attempt > 0 && visitorId() !== payload.visitor_id) return
      try {
        const response = await win.fetch(`${trackedBase}/analytics/events`, {
          method: 'POST',
          body: new URLSearchParams(payload),
          credentials: 'omit',
          keepalive: true,
          referrerPolicy: 'no-referrer',
          signal: AbortSignal.timeout(4000),
        })
        if (response.status < 500) return
      } catch {
        // The analytics request must never block content or navigation.
      }
    }
  }

  function sendLegacy(route, postId) {
    if (!trackingAllowed() || (postId == null && !['home', 'blog'].includes(route.name))) return
    const path = postId == null ? '/page-view' : `/posts/${postId}/view`
    const body = postId == null ? new URLSearchParams({ path: route.path }) : undefined
    try {
      void win.fetch(`${trackedBase}${path}`, {
        method: 'POST', body, credentials: 'omit', keepalive: true,
        referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(4000),
      }).catch(() => {})
    } catch {
      // Legacy requests cannot be safely retried.
    }
  }

  function send(kind, route, id, postId, retry) {
    if (!trackedBase) return
    if (!collectReach) {
      if (kind === 'page_view') sendLegacy(route, postId)
      return
    }
    const visitor = visitorId()
    if (!visitor) return
    void transmit({
      ...route.attribution,
      event_id: id,
      visitor_id: visitor,
      kind,
      route_name: route.name,
      ...(postId == null ? {} : { post_id: postId }),
    }, retry)
  }

  function trackNavigation(to, from) {
    if (to.path === from?.path && to.name === from?.name) return
    navigation = undefined
    if (!ROUTES.has(to.name)) return

    if (collectReach) {
      const initial = attribution ?? referralAttribution(win.document.referrer, win.location.origin)
      const campaign = campaignSource(to.query?.utm_source)
      attribution = campaign ? { ...initial, campaign_source: campaign } : initial
    }
    try {
      navigation = { name: to.name, path: to.path, attribution, id: collectReach ? win.crypto.randomUUID() : null, sent: false, postId: undefined }
    } catch {
      return
    }
    if (to.name !== 'post') {
      navigation.sent = true
      send('page_view', navigation, navigation.id, undefined, true)
    }
  }

  function recordPostView(postId, path) {
    if (!navigation || navigation.name !== 'post' || navigation.path !== path || navigation.sent) return
    if (!Number.isSafeInteger(postId) || postId < 1) return
    navigation.postId = postId
    navigation.sent = true
    send('page_view', navigation, navigation.id, postId, true)
  }

  function captureOutbound(event) {
    if (!collectReach || !navigation?.sent || (event.type === 'auxclick' && event.button !== 1)) return
    const link = event.target?.closest?.('a[href]')
    if (!link || link.hasAttribute('download') || !isItadbeerLink(link.href, win.location.href)) return
    try {
      send('itadbeer_click', navigation, win.crypto.randomUUID(), navigation.postId, false)
    } catch {
      // Don't change link behavior on older browsers.
    }
  }

  return { trackNavigation, recordPostView, captureOutbound }
}

const tracker = typeof window === 'undefined'
  ? undefined
  : createAnalyticsTracker(window, import.meta.env.VITE_API_BASE_URL, {
    collectReach: import.meta.env.VITE_ANALYTICS_REACH_ENABLED === 'true',
  })

export default {
  trackNavigation(to, from) { tracker?.trackNavigation(to, from) },
  recordPostView(postId, path) { tracker?.recordPostView(postId, path) },
  installOutboundTracking() {
    if (!tracker) return
    document.addEventListener('click', tracker.captureOutbound, { capture: true })
    document.addEventListener('auxclick', tracker.captureOutbound, { capture: true })
  },
}

# EdiCodes first-party analytics

Run the backend migrations before deploying the new frontend. The migration
creates `analytics_events` separately from historical `page_views` so old
IP/browser estimates are not blended with the new series. Existing legacy
views and export remain available as diagnostics. Never splice old and new
visitors or page views into one time series. New browser-ID collection is
off by default. After reviewing privacy, enable the backend with
`ANALYTICS_REACH_ENABLED=true` and deploy a frontend built with
`VITE_ANALYTICS_REACH_ENABLED=true`. That frontend sends only new
first-party events; a frontend built without the flag still uses the
existing endpoints without creating a browser ID.

- A unique visitor is one random browser ID. A new visitor has no recorded page
  view before the start of the selected period; a returning visitor does. Clearing
  browser storage, switching browsers, and incognito mode can change the ID.
  Daily counts can include the same browser on multiple days. No historical
  backfill can supply random browser IDs.
- The tracker counts successful navigations to tracked public screens.
  It does not record query/hash changes within a screen or failed article loads.
  A browser retry reuses the event ID, and the database deduplicates it.
- Attribution uses a known `utm_source` label or a recognized referral hostname
  from the first navigation in a tab. Later navigations in that tab retain that
  attribution unless a recognized campaign source is present. Source buckets count
  distinct browsers per source, so a browser can be in more than one bucket.
  Unknown external referrals are grouped as Other; missing and same-site
  referrals are Direct/unknown. No arbitrary campaign tags, full referrers,
  URLs, IPs, cookies, or raw user agents are stored in the new event table.
- An ITadbeer click means a visitor activated a public link to `itadbeer.com` or
  `www.itadbeer.com`. It does not prove a landing-page visit, form submission
  or a qualified inquiry. Until matching links appear, the dashboard sees no
  ITadbeer clicks. No public call-to-action was added in this change.
- The browser skips known automation, explicit Do Not Track/Global Privacy
  Control, and this browser's signed-in admin or opt-out setting. The backend
  also skips requests with known bot agents, absent user agent, or explicit
  privacy headers. These are heuristics, not exhaustive bot or staff filters.
  The public ingestion endpoint is rate-limited; operational or proxy request
  logs remain separate from this report.
- Set backend `ANALYTICS_REACH_ENABLED=false` and rebuild the frontend with
  `VITE_ANALYTICS_REACH_ENABLED=false` to pause event collection and browser ID
  creation. Clear/rebuild Laravel's config cache when changing environment
  settings. A browser-specific opt-out can set
  `localStorage['edicodes.analytics.optOut'] = '1'`; this change does not add a
  public consent interface. Review applicable consent and retention choices
  before deployment.
- Keep only the history needed for reporting; shorter retention also shortens
  the lookback used to label returning browsers. No automated purge is installed.
  Older cached clients can still call legacy view endpoints; once the frontend
  rollout is complete, set `ANALYTICS_LEGACY_COLLECTION_ENABLED=false` to stop
  those legacy writes without removing historic counts.

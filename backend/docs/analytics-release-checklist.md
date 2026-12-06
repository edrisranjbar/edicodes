# EdiCodes analytics rollout

This change updates only the existing admin analytics screen. The public layout is unchanged. The new browser-based reach numbers start when the new tracker goes live; old IP-based counts remain a separate diagnostic and should not be used to backfill the new series.

## Before release

- Run Laravel migrations in the normal deployment workflow **before** shipping the frontend tracker. Deploy the API and frontend together. Set `ANALYTICS_REACH_ENABLED=true` on the API and `VITE_ANALYTICS_REACH_ENABLED=true` for the frontend build only when you are ready to opt in to the new tracker. Until then, the current home, blog and article counters continue in legacy mode.
- Use the existing Search Console domain property, `sc-domain:edrisranjbar.ir`. Follow [the Search Console setup](search-console.md) to grant a dedicated service account read access and mount its credentials on the Laravel host. Do not copy its key into the frontend, GitHub, or chat.
- Leave the Search Console integration unconfigured if the backend credentials are not ready. The on-site analytics remain available.
- Review your analytics notice and rollout settings for persistent browser identifiers. Keep internal testing and automated traffic out of the reach report where practical. Do not use the report to identify individual visitors.

## Smoke test after release

1. Open a public article as a regular visitor, then navigate to another article. Confirm on-site counts increase and the same browser does not become two distinct visitors. For an explicit browser privacy signal, confirm no new reach event is sent.
2. Enter from a tagged campaign URL and, where a public ITadbeer link is present, follow it. Confirm the campaign category and click appear in the admin. A click is not an inquiry or a lead.
3. In the admin, compare the Search Console section against Google's **Web** performance report for the same Pacific dates. Recent finalized data may be empty; do not treat that as a site outage.
4. Confirm analytics is inaccessible without an active admin account and that the existing legacy/CSV diagnostics still work.

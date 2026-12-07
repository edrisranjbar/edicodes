# Serve blog articles in the first HTML response

The public entry point is still `https://edrisranjbar.ir/blog/<slug>`. Route only article
details to Laravel; the same direct response works for crawlers and visitors.
Laravel reads the **same frontend build's** index file, preserving hashed asset links.
A readable first response is a fallback, not a second page; Vue replaces it inside
`#app` and keeps the existing article, donation, analytics, share, and comment interactions.
The first response renders safe article text/formatting/links and images; executable
markup and embeds are excluded from this fallback.

## Deploy in this order

1. Ensure Laravel PHP has the DOM extension available. Deploy Laravel and build the frontend (`npm ci && npm run build` in `edicodes`).
   Make that release's complete `dist` available both to the frontend host and Laravel.
   If frontend and backend run on different machines, copy or mount that release's
   `dist/index.html` to a path Laravel can read. Keep these releases in sync when
   rolling forward or back; an old HTML entry point may reference retired asset hashes.
2. On Laravel set `BLOG_FRONTEND_INDEX_PATH=/absolute/path/to/edicodes/dist/index.html`
   (the sibling build path is the default); production canonical origin defaults to
   `https://edrisranjbar.ir`. Run `php artisan config:cache` and regenerate route
   cache if used. Verify the backend's `/blog/<slug>` route before switching frontend
   traffic. A missing or incompatible shell/database failure returns `503` so crawlers
   do not interpret an operational issue as a missing post.
3. Include [the Nginx snippet](nginx/blog-articles.conf) in the frontend virtual host.
   Replace the placeholder upstream with the real Laravel HTTP upstream. If using the
   API vhost as upstream, set its expected Host and enable appropriate HTTPS/SNI
   settings rather than using the sample Host header. Set equivalent routing on a
   different frontend server. Do not send missing posts to the Vue index as a fallback.
   Validate with `nginx -t`, reload, and bypass any CDN caching/error rewrites on
   detail paths. Purge old cached SPA responses for those paths.
4. Verify below before requesting indexing. To roll back, remove this detail override
   and reload the frontend server; the existing Vue routing continues to work.

```sh
curl -fsS https://edrisranjbar.ir/blog/lifeos-2-laravel-migration | grep -E 'rel="canonical"|<h1'
curl -sSI https://edrisranjbar.ir/blog/does-not-exist-seo-check
```

Check one known draft and one future post using a signed-out request: both must be
`404` and contain none of their article text. In a normal browser, verify the existing
design, comments and one article heading after boot. Also check `/blog` and `/courses`
URL still route through Vue. These production steps are intentionally not performed
by the code change itself.


# Deploy the live sitemap

The canonical URL stays `https://edrisranjbar.ir/sitemap.xml`. Laravel’s
`GET /api/sitemap.xml` builds it directly from the publication records.
Publishing, renaming or unpublishing a post is reflected on the next request.
Scheduled posts become eligible when their publish time arrives, regardless
of whether the scheduler has flipped the status yet. Drafts and future posts
are excluded even if their legacy `published` flag is set.

1. Deploy Laravel and refresh its normal config/route caches. Check that PHP
   has the XMLWriter extension (usually included in the PHP XML package).
   No database migration or frontend rebuild is needed.
2. Verify `https://api.edrisranjbar.ir/api/sitemap.xml` returns XML and lists the
   published LifeOS announcement. Set `SITEMAP_STUDY_CHAPTERS=14` and refresh
   Laravel’s config cache once the 14-chapter frontend is live. Until then the
   default preserves only the seven already-deployed chapter URLs.
3. On the canonical site, include
   [the exact Nginx location](../deploy/nginx/edicodes-sitemap.conf) inside the
   existing HTTPS server block. If the origin already has a trusted internal
   Laravel upstream, use that rather than going through the public CDN.
   Run `nginx -t` before reloading. The exact location takes precedence over
   the static sitemap and Vue fallback; the rollback is removing the include.
4. Bypass caching for exactly `/sitemap.xml` at the CDN and purge any stale
   copy once. Leave the robots.txt sitemap URL unchanged. Check the public
   endpoint first, then inspect the existing sitemap entry in Search Console.

```sh
curl -fsSI https://edrisranjbar.ir/sitemap.xml
curl -fsS https://edrisranjbar.ir/sitemap.xml | grep -F 'https://edrisranjbar.ir/blog/lifeos-2-laravel-migration'
```

Confirm the next published URL appears without a frontend deploy, while
scheduled URLs do not appear before their publication time. The existing
frontend build-time XML remains available only as a rollback fallback,
not as the canonical source after the Nginx cutover.

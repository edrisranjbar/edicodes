# Search Console in EdiCodes analytics

This optional integration reads the Google Web Search Performance report. It does not submit sitemaps, request indexing, or change any Google setting. Search clicks are not unique visitors. The Search Console panel uses Pacific Time days and finalized data only, so recent days may legitimately contain no results. Google can omit low-volume queries from top-query data; these rows should not be summed to calculate the overall totals.

## Connect a production property

1. In a Google Cloud project, enable the [Search Console API](https://console.cloud.google.com/apis/library/searchconsole.googleapis.com) and create a dedicated service account for EdiCodes analytics. No broad project role or domain-wide delegation is needed for Search Console itself.
2. As the verified owner of the [Search Console property](https://search.google.com/search-console), open **Settings → Users and permissions** and add that service account email. Start with **Restricted** access; it can view performance data according to [Google's permissions reference](https://support.google.com/webmasters/answer/7687615). Do not grant Owner just for this dashboard.
3. Provision its JSON credentials on the Laravel host, using a deployment secret or mounted secret file that only the application process can read. Keep it outside the repository and web root. Do not copy it into chat, tickets, frontend environment variables, or browser storage. If policy forbids service-account keys, use an approved keyless deployment integration instead of relaxing the policy; this implementation requires a mounted key and does not provide keyless auth.
4. Configure the Laravel environment:

   ```dotenv
   SEARCH_CONSOLE_PROPERTY=sc-domain:edrisranjbar.ir
   SEARCH_CONSOLE_CREDENTIALS_PATH=/run/secrets/edicodes-search-console.json
   ```

   Use the exact property string (for a URL-prefix property, use its exact URL including any final slash). Rebuild Laravel's config cache using the normal release process (`php artisan config:cache`); reload persistent workers if applicable.
5. Sign in to the EdiCodes admin and open **آمار بازدید**. Choose **۳۰ روز** first so finalized rows have time to arrive. Compare clicks and impressions against Search Console with the same listed Pacific date range and search type **Web**. The report caches successful results for 15 minutes; failed results are not cached.

If the panel is unavailable, check that the secret is readable by the PHP worker, that the API is enabled, and that the service account has access to the exact property. The admin API returns a generic unavailable status and the server logs only a coarse error category. PHP OpenSSL and outbound HTTPS to `oauth2.googleapis.com` and `www.googleapis.com` are required. Review least privilege and rotate/revoke deployment keys using the normal secret management process.

[Google Search Analytics API](https://developers.google.com/webmaster-tools/v1/searchanalytics/query) · [Google service account flow](https://developers.google.com/identity/protocols/oauth2/service-account)

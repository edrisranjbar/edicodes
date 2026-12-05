# edicodes

This template should help get you started developing with Vue 3 in Vite.

## Recommended IDE Setup

[VSCode](https://code.visualstudio.com/) + [Volar](https://marketplace.visualstudio.com/items?itemName=Vue.volar) (and disable Vetur).

## Customize configuration

See [Vite Configuration Reference](https://vite.dev/config/).

## Project Setup

```sh
npm install
```

### Compile and Hot-Reload for Development

```sh
npm run dev
```

### Compile and Minify for Production

```sh
npm run build
```

### Lint with [ESLint](https://eslint.org/)

```sh
npm run lint
```

## Technical SEO deployment checks

- Install dependencies at the repository root and in this directory before building. Run `node --test tests/sitemap.test.js` here for the sitemap regression tests.
- `npm run build` fetches every page of public articles and only replaces the sitemap after the full response has passed validation. If the API is unavailable or returns incomplete data, the build warns and keeps the last valid sitemap. A missing or invalid fallback still stops the build. Set `SITEMAP_API_URL` to the intended API base (ending in `/api`) to override the deployment environment. Deploy the build output at the main site origin.
- `npm run generate-sitemap` by itself updates `public/sitemap.xml`, not the live site, and exits nonzero if the refresh fails. If production serves a deployed Vite build, deploy the regenerated file to that document root after publication/unpublication, or have the origin serve a generated sitemap directly. Do not copy a partial sitemap if an upstream request fails.
- After deploying, check that `https://edrisranjbar.ir/sitemap.xml` is XML, contains the current published articles, and has no dead category routes. In Search Console, submit that sitemap and inspect a current article, an older article, and a genuinely retired URL.
- Rendered article canonical URLs and the missing-post `noindex` guard are client-side. This does not change the origin's HTTP response. The production reverse proxy still needs to return HTTP 404 for nonexistent routes and post slugs and should serve article-specific HTML/metadata on the first response. Only map old URLs to a 301 when you have identified a genuinely equivalent replacement.

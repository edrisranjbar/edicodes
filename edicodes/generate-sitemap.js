import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { Readable } from 'node:stream'
import { ErrorLevel, SitemapStream, XMLToSitemapItemStream, streamToPromise } from 'sitemap'
import axios from 'axios'

const root = new URL('./', import.meta.url)
const defaultApi = 'https://api.edrisranjbar.ir/api'
const origin = 'https://edrisranjbar.ir'
const sitemapTarget = new URL('public/sitemap.xml', root)

export const staticPaths = [
  '/', '/blog', '/contact', '/donation', '/study', '/study/book',
  ...Array.from({ length: 7 }, (_, i) => `/study/book/chapter-${String(i + 1).padStart(2, '0')}`),
]

export async function collectPostEntries(getPage) {
  const entries = new Map()
  let expectedPages
  for (let page = 1; page <= (expectedPages ?? 1); page++) {
    const { data, meta } = await getPage(page)
    if (!Array.isArray(data) || meta?.current_page !== page ||
        !Number.isInteger(meta?.last_page) || meta.last_page < 1 || meta.last_page > 500 ||
        (expectedPages !== undefined && meta.last_page !== expectedPages)) {
      throw new Error(`Invalid or changing posts pagination at page ${page}`)
    }
    expectedPages = meta.last_page
    for (const post of data) {
      if (typeof post.slug !== 'string' || !post.slug.trim() || /[/\\?#]/.test(post.slug)) {
        throw new Error(`Invalid published post slug on page ${page}`)
      }
      const url = `/blog/${encodeURIComponent(post.slug)}`
      const lastmod = post.updated_at || post.published_at
      entries.set(url, { url, ...(Number.isFinite(Date.parse(lastmod)) ? { lastmod } : {}) })
    }
    if (page === expectedPages && Number.isInteger(meta.total) && entries.size !== meta.total) {
      throw new Error('Public post count changed while generating sitemap; retry without replacing the prior sitemap')
    }
  }
  return [...entries.values()]
}

function configuredApi() {
  let env = {}
  try {
    env = Object.fromEntries(readFileSync(new URL('.env', root), 'utf8').split(/\r?\n/).flatMap(line => {
      const match = line.match(/^\s*([\w.-]+)\s*=\s*(.*?)\s*$/)
      return match ? [[match[1], match[2].replace(/^(['"])(.*)\1$/, '$2')]] : []
    }))
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  return (process.env.SITEMAP_API_URL || process.env.VITE_API_BASE_URL ||
    process.env.VITE_API_URL || env.VITE_API_BASE_URL || env.VITE_API_URL || defaultApi).replace(/\/+$/, '')
}

async function verifiedFallback(target) {
  const xml = readFileSync(target, 'utf8').trim()
  if (!/^(?:<\?xml[^?]*\?>\s*)?<urlset\b/i.test(xml) || !/<\/urlset>$/i.test(xml)) {
    throw new Error('Expected sitemap XML with a urlset root')
  }
  const paths = new Set()
  let articleCount = 0
  const entries = Readable.from([xml]).pipe(new XMLToSitemapItemStream({ level: ErrorLevel.THROW }))
  for await (const entry of entries) {
    const url = new URL(entry.url)
    if (url.origin !== origin || url.username || url.password || url.search || url.hash ||
        paths.has(url.pathname)) {
      throw new Error('Fallback sitemap contains a disallowed or duplicate URL')
    }
    if (/^\/blog\/[^/]+$/.test(url.pathname)) articleCount++
    else if (!staticPaths.includes(url.pathname)) throw new Error('Unsupported sitemap path')
    paths.add(url.pathname)
  }
  if (!articleCount || staticPaths.some(path => !paths.has(path))) {
    throw new Error('Fallback sitemap is missing required pages or published articles')
  }
}

export async function refreshSitemap({
  getPage, target = sitemapTarget, allowFallback = false, log = console,
}) {
  let posts
  try {
    posts = await collectPostEntries(getPage)
  } catch (error) {
    if (!allowFallback) throw error
    try {
      await verifiedFallback(target)
    } catch (fallbackError) {
      throw new Error(`Refresh failed: ${error.message}; no usable fallback sitemap: ${fallbackError.message}`)
    }
    log.warn(`Sitemap refresh failed; building with the last valid sitemap: ${error.message}`)
    return 'fallback'
  }

  // The app does not expose a /blog/category/:slug route. Do not list those URLs.
  const entries = [...staticPaths.map(url => ({ url })), ...posts]
  const xml = await streamToPromise(Readable.from(entries).pipe(new SitemapStream({
    hostname: origin,
    xmlns: { news: false, xhtml: false, image: false, video: false },
  })))
  const temp = new URL(`.sitemap-${process.pid}.tmp`, target)
  writeFileSync(temp, xml)
  renameSync(temp, target)
  log.log(`Sitemap generated: ${posts.length} public posts, ${entries.length} total URLs`)
  return 'refreshed'
}

async function generateSitemap() {
  const api = configuredApi()
  return refreshSitemap({
    allowFallback: process.argv.includes('--for-build'),
    getPage: async page => {
      const response = await axios.get(`${api}/posts`, { params: { page }, timeout: 15000 })
      return response.data
    },
  })
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  generateSitemap().catch(error => {
    console.error('Sitemap was not replaced:', error.message)
    process.exitCode = 1
  })
}

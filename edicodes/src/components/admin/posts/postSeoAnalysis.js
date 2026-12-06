import { parseFragment } from 'parse5'
import { resolvePostMetadata } from '../../../utils/searchMeta.js'

export const SITE_ORIGIN = 'https://edrisranjbar.ir'
const BLOCKS = new Set([
  'address', 'article', 'aside', 'blockquote', 'br', 'div', 'figcaption', 'figure', 'h1', 'h2',
  'h3', 'h4', 'h5', 'h6', 'hr', 'li', 'main', 'ol', 'p', 'pre', 'section', 'table', 'td', 'th', 'ul',
])
const SKIP_NODES = new Set(['script', 'style', 'noscript', 'template', 'iframe', 'svg'])
const clean = (value) => String(value ?? '').replace(/\s+/gu, ' ').trim()

export function normalizePersian(value) {
  return String(value ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[يى]/gu, 'ی')
    .replace(/ك/gu, 'ک')
    .replace(/\p{M}|ـ|\u200d|[\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

function includesPhrase(text, normalizedPhrase) {
  return ` ${normalizePersian(text)} `.includes(` ${normalizedPhrase} `)
}

function attr(node, name) {
  return node.attrs?.find((item) => item.name === name && !item.namespace)?.value
}

function skipped(node) {
  return SKIP_NODES.has(node.tagName) || attr(node, 'hidden') !== undefined ||
    attr(node, 'aria-hidden')?.toLowerCase() === 'true'
}

function* visibleNodes(root) {
  const stack = [{ node: root, closing: false }]
  while (stack.length) {
    const { node, closing } = stack.pop()
    if (!closing && skipped(node)) continue
    yield { node, closing }
    if (closing) continue
    if (BLOCKS.has(node.tagName)) stack.push({ node, closing: true })
    const children = node.childNodes ?? []
    for (let index = children.length - 1; index >= 0; index -= 1) {
      stack.push({ node: children[index], closing: false })
    }
  }
}

function textWithSpaces(root) {
  const chunks = []
  for (const { node } of visibleNodes(root)) {
    if (node.nodeName === '#text') chunks.push(node.value)
    else if (BLOCKS.has(node.tagName)) chunks.push(' ')
  }
  return clean(chunks.join(''))
}

function needsImageAlt(node) {
  const alt = attr(node, 'alt')
  const role = attr(node, 'role')?.trim().toLowerCase()
  if (alt === '' && (role === 'presentation' || role === 'none')) return false
  return !clean(alt) || role === 'presentation' || role === 'none'
}

// parse5 produces plain data. Draft markup never passes through a browser DOM sink.
export function readArticleFacts(html) {
  const root = parseFragment(String(html ?? ''), { scriptingEnabled: false })
  const headings = []
  const links = []
  let intro = ''
  let longestParagraph = 0
  let missingImageAlt = 0

  for (const { node, closing } of visibleNodes(root)) {
    if (closing) continue
    const tag = node.tagName
    if (tag === 'p') {
      const text = textWithSpaces(node)
      const words = wordCount(text)
      if (!words) continue
      intro ||= text
      longestParagraph = Math.max(longestParagraph, words)
    } else if (tag && /^h[1-6]$/u.test(tag) && textWithSpaces(node)) {
      headings.push(Number(tag[1]))
    } else if (tag === 'a') {
      const href = attr(node, 'href')
      if (href !== undefined) links.push(href)
    } else if (tag === 'img' && needsImageAlt(node)) {
      missingImageAlt += 1
    }
  }
  return { text: textWithSpaces(root), intro, longestParagraph, headings, links, missingImageAlt }
}

function wordCount(value) {
  return normalizePersian(String(value ?? '').replace(/\u200c/gu, '')).split(' ').filter(Boolean).length
}

function usableSlug(slug) {
  if (!slug) return false
  try {
    const decoded = decodeURIComponent(slug)
    return /^[\p{L}\p{N}][\p{L}\p{N}\p{M}\u200c_-]*$/u.test(decoded)
  } catch {
    return false
  }
}

function slugPath(slug) {
  return usableSlug(slug) ? `/blog/${encodeURIComponent(decodeURIComponent(slug))}` : '/blog/'
}

function canonicalDomain(hostname) {
  return hostname.replace(/^www\./u, '')
}

function linksByType(links, path, origin) {
  const internalPosts = new Set()
  const sources = new Set()
  const base = new URL(path, origin)
  for (const raw of links) {
    if (!raw?.trim() || raw.trim().startsWith('#')) continue
    try {
      const url = new URL(raw, base)
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) continue
      // Compare only the actual host, not a string prefix such as edrisranjbar.ir.example.org.
      if (canonicalDomain(url.hostname) === canonicalDomain(base.hostname)) {
        const pathname = url.pathname.replace(/\/+$/u, '')
        if (
          /^\/blog\/[^/]+$/u.test(pathname) &&
          decodeURIComponent(pathname) !== decodeURIComponent(path)
        ) {
          internalPosts.add(decodeURIComponent(pathname))
        }
      } else {
        sources.add(`${url.origin}${url.pathname}${url.search}`)
      }
    } catch {
      // Bad URLs are simply not counted.
    }
  }
  return { internalPosts: internalPosts.size, externalLinks: sources.size }
}

export function analyzePostSeo(post = {}, facts = {}, keyphrase = '', origin = SITE_ORIGIN) {
  const metadata = resolvePostMetadata(post)
  const { displayTitle, description, title: snippetTitle, descriptionSource } = metadata
  const bodyWords = wordCount(facts.text)
  const slug = String(post.slug ?? '').trim()
  const path = slugPath(slug)
  const validSlug = usableSlug(slug)
  const prefersHyphens = validSlug && decodeURIComponent(slug).includes('_')
  const phrase = normalizePersian(keyphrase)
  const { internalPosts, externalLinks } = linksByType(facts.links ?? [], path, origin)
  const titleLength = displayTitle ? [...snippetTitle].length : 0
  const descriptionLength = descriptionSource === 'site' ? 0 : [...description].length
  const headings = facts.headings ?? []
  const invalidHeadings = headings.includes(1) ||
    headings.some((level, index) => level > (headings[index - 1] ?? 1) + 1)
  const checks = []
  const check = (id, status, label, detail) => checks.push({ id, status, label, detail })

  check(
    'title',
    !displayTitle ? 'missing' : titleLength < 25 || titleLength > 65 ? 'review' : 'good',
    'عنوان نتیجهٔ جست‌وجو',
    displayTitle
      ? `${titleLength} نویسه با نام سایت؛ ۲۵ تا ۶۵ نویسه فقط یک راهنمای ویرایش است.`
      : 'یک عنوان روشن بنویسید که موضوع و ارزش مطلب را نشان بدهد.',
  )
  check(
    'description',
    descriptionSource === 'site' ? 'missing' : descriptionLength < 70 || descriptionLength > 160 ? 'review' : 'good',
    'توضیحات متا',
    descriptionSource !== 'site'
      ? `${descriptionLength} نویسه${descriptionSource === 'meta' ? ' از توضیحات متا' : ' از خلاصهٔ مطلب'}؛ ۷۰ تا ۱۶۰ نویسه فقط یک راهنمای ویرایش است.`
      : 'در یکی دو جمله بگویید خواننده دقیقاً چه چیزی از مطلب می‌گیرد.',
  )
  check(
    'slug',
    !validSlug ? 'missing' : prefersHyphens ? 'review' : 'good',
    'نامک و نشانی مطلب',
    validSlug
      ? prefersHyphens
        ? 'زیرخط در نامک پذیرفته می‌شود، اما برای مطلب جدید خط تیره را به زیرخط ترجیح دهید. نشانی مطالب منتشرشده را بدون ریدایرکت عوض نکنید.'
        : 'نامک معتبر به نظر می‌رسد؛ بهتر است کوتاه و مرتبط بماند.'
      : 'نامکی با حروف یا اعداد و خط تیره بنویسید؛ فاصله و اسلش نگذارید.',
  )
  check(
    'headings',
    invalidHeadings ? 'review' : headings.includes(2) ? 'good' : bodyWords > 150 ? 'review' : 'optional',
    'ساختار تیترهای مطلب',
    invalidHeadings
      ? 'عنوان اصلی صفحه خودش H1 است. متن را با H2 بخش‌بندی کنید و سطح تیترها را نپرید.'
      : headings.includes(2)
        ? 'بدنه با H2 بخش‌بندی شده است.'
        : 'اگر مطلب چند بخش دارد، برای بخش‌های اصلی H2 بگذارید.',
  )
  check(
    'intro',
    facts.intro ? 'good' : bodyWords ? 'review' : 'missing',
    'مقدمهٔ قابل مرور',
    facts.intro
      ? 'پاراگراف آغازین دارید؛ بررسی کنید جواب اصلی یا مهم‌ترین خبر همان‌جا روشن باشد.'
      : 'قبل از رفتن سراغ جزئیات، یک پاراگراف کوتاه برای اصل موضوع بنویسید.',
  )
  check(
    'readability',
    !facts.longestParagraph ? 'optional' : facts.longestParagraph > 100 ? 'review' : 'good',
    'پاراگراف‌های خوانا',
    facts.longestParagraph > 100
      ? 'یک پاراگراف بیش از ۱۰۰ واژه دارد؛ ببینید می‌شود آن را به چند بخش کوتاه‌تر تقسیم کرد.'
      : 'زبان ساده، پاراگراف کوتاه و مثال مشخص به خواندن کمک می‌کنند.',
  )
  check(
    'internal-links',
    internalPosts > 0 ? 'good' : bodyWords ? 'review' : 'optional',
    'پیوند به مطالب مرتبط',
    internalPosts > 0
      ? `${internalPosts} پیوند یکتا به مطالب دیگر وبلاگ؛ ارتباط موضوعی و باز شدن لینک را دستی بررسی کنید.`
      : 'اگر مطلب مرتبطی دارید، با متن پیوند توصیفی به آن لینک بدهید.',
  )
  check(
    'sources',
    externalLinks > 0 ? 'good' : 'optional',
    'منابع و استناد',
    externalLinks > 0
      ? `${externalLinks} پیوند بیرونی یکتا؛ قابل اعتماد و دست‌اول بودن منبع را دستی بررسی کنید.`
      : 'برای خبر، آمار یا نقل‌قول به منبع اصلی لینک بدهید.',
  )
  check(
    'image',
    facts.missingImageAlt > 0 ? 'review' : clean(post.image) ? 'good' : 'optional',
    'تصویر شاخص و متن جایگزین',
    facts.missingImageAlt > 0
      ? `${facts.missingImageAlt} تصویر بدنه متن جایگزین مناسب ندارد. برای تصویر اطلاعاتی متن بنویسید یا در ویرایشگر تصویر را صریحاً تزئینی علامت بزنید.`
      : clean(post.image) ? 'تصویر شاخص تنظیم شده است.' : 'اگر به فهم موضوع کمک می‌کند، یک تصویر شاخص انتخاب کنید.',
  )

  if (phrase) {
    const targets = [
      ['phrase-title', 'عنوان جست‌وجو', displayTitle],
      ['phrase-description', 'توضیح نتیجهٔ جست‌وجو', descriptionSource === 'site' ? '' : description],
      ['phrase-intro', 'مقدمه', facts.intro],
    ]
    for (const [id, label, text] of targets) {
      const matched = includesPhrase(text, phrase)
      check(
        id,
        matched ? 'good' : 'review',
        `عبارت تمرکز در ${label}`,
        matched
          ? 'عبارت پیدا شد.'
          : 'تطابق مستقیم پیدا نشد؛ اگر عبارت هم‌معنی و طبیعی دارید، نیازی به تکرار آن نیست.',
      )
    }
  }

  return {
    snippet: { title: snippetTitle, description, url: new URL(path, origin).href },
    metrics: { bodyWords, internalPosts, externalLinks, titleLength, descriptionLength },
    checks,
  }
}

export const SITE_ORIGIN = 'https://edrisranjbar.ir'
const SITE_BRAND = 'ادیکدز'
const BLOCKS = new Set([
  'ADDRESS', 'ARTICLE', 'ASIDE', 'BLOCKQUOTE', 'BR', 'DIV', 'FIGCAPTION', 'FIGURE', 'H1', 'H2',
  'H3', 'H4', 'H5', 'H6', 'HR', 'LI', 'MAIN', 'OL', 'P', 'PRE', 'SECTION', 'TABLE', 'TD', 'TH', 'UL',
])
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

function textWithSpaces(node) {
  if (node.nodeType === 3) return node.nodeValue
  const content = [...node.childNodes].map(textWithSpaces).join('')
  return BLOCKS.has(node.nodeName) ? ` ${content} ` : content
}

// An inert template never mounts draft HTML in the page or executes it.
export function readArticleFacts(html, doc = globalThis.document) {
  if (!doc?.createElement) return {}
  const template = doc.createElement('template')
  template.innerHTML = String(html ?? '')
  const root = template.content
  root
    .querySelectorAll('script, style, noscript, template, iframe, svg, [hidden], [aria-hidden="true"]')
    .forEach((node) => node.remove())
  const paragraphs = [...root.querySelectorAll('p')]
    .map((node) => clean(textWithSpaces(node)))
    .filter((text) => normalizePersian(text).length > 0)

  return {
    text: clean(textWithSpaces(root)),
    intro: paragraphs[0] ?? '',
    longestParagraph: paragraphs.reduce((longest, text) => Math.max(longest, wordCount(text)), 0),
    headings: [...root.querySelectorAll('h1,h2,h3,h4,h5,h6')]
      .filter((node) => clean(node.textContent))
      .map((node) => Number(node.nodeName[1])),
    links: [...root.querySelectorAll('a[href]')].map((node) => node.getAttribute('href')),
    missingImageAlt: [...root.querySelectorAll('img')].filter((node) => !node.hasAttribute('alt'))
      .length,
  }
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
  const title = clean(post.title)
  const explicitTitle = clean(post.meta_title)
  const explicitDescription = clean(post.meta_description)
  const displayTitle = explicitTitle || title
  const description = explicitDescription || clean(post.summary)
  const snippetTitle = displayTitle ? `${displayTitle} | ${SITE_BRAND}` : ''
  const bodyWords = wordCount(facts.text)
  const slug = String(post.slug ?? '').trim()
  const path = slugPath(slug)
  const phrase = normalizePersian(keyphrase)
  const { internalPosts, externalLinks } = linksByType(facts.links ?? [], path, origin)
  const titleLength = [...snippetTitle].length
  const descriptionLength = [...description].length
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
    !description ? 'missing' : descriptionLength < 70 || descriptionLength > 160 ? 'review' : 'good',
    'توضیحات متا',
    description
      ? `${descriptionLength} نویسه${explicitDescription ? ' از توضیحات متا' : ' از خلاصهٔ مطلب'}؛ ۷۰ تا ۱۶۰ نویسه فقط یک راهنمای ویرایش است.`
      : 'در یکی دو جمله بگویید خواننده دقیقاً چه چیزی از مطلب می‌گیرد.',
  )
  check(
    'slug',
    usableSlug(slug) ? 'good' : 'missing',
    'نامک و نشانی مطلب',
    usableSlug(slug)
      ? 'نامک معتبر به نظر می‌رسد؛ بهتر است کوتاه و مرتبط بماند.'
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
      ? `${facts.missingImageAlt} تصویر بدنه ویژگی alt ندارد. برای تصویر اطلاعاتی توضیح و برای تصویر صرفاً تزئینی alt خالی بگذارید.`
      : clean(post.image) ? 'تصویر شاخص تنظیم شده است.' : 'اگر به فهم موضوع کمک می‌کند، یک تصویر شاخص انتخاب کنید.',
  )

  if (phrase) {
    const targets = [
      ['phrase-title', 'عنوان جست‌وجو', displayTitle],
      ['phrase-description', 'توضیح نتیجهٔ جست‌وجو', description],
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

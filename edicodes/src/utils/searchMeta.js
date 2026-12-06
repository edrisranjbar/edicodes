const origin = 'https://edrisranjbar.ir'
const siteTitle = 'ادریس رنجبر | توسعه‌دهنده بک‌اند'
const siteDescription = 'توسعه‌دهنده بک‌اند و هم‌بنیان‌گذار آی‌تدبیر؛ متخصص لاراول، جنگو و توسعه API.'
const defaultImage = origin + '/images/og-image.jpg'

const editorialMetaText = (value) => String(value ?? '').replace(/\s+/gu, ' ').trim()

export function resolvePostMetadata(post = {}) {
  const displayTitle = editorialMetaText(post.meta_title) || editorialMetaText(post.title)
  const meta = editorialMetaText(post.meta_description)
  const summary = editorialMetaText(post.summary)
  return {
    displayTitle,
    title: displayTitle ? `${displayTitle} | ادیکدز` : siteTitle,
    description: meta || summary || siteDescription,
    descriptionSource: meta ? 'meta' : summary ? 'summary' : 'site',
  }
}

function setMeta(attribute, key, content) {
  let tag = document.head.querySelector(`meta[${attribute}="${key}"]`)
  if (!tag) {
    tag = document.createElement('meta')
    tag.setAttribute(attribute, key)
    document.head.appendChild(tag)
  }
  tag.setAttribute('content', content)
}

export function searchMeta({ path = '/', title = siteTitle, description = siteDescription,
  type = 'website', image = defaultImage, noindex = false, canonical = true } = {}) {
  const cleanPath = path.replace(/\/+$/, '') || '/'
  const url = new URL(origin)
  url.pathname = cleanPath
  document.title = title
  setMeta('name', 'title', title)
  setMeta('name', 'description', description)
  setMeta('name', 'robots', noindex ? 'noindex, follow' : 'index, follow')
  setMeta('property', 'og:title', title)
  setMeta('property', 'og:description', description)
  setMeta('property', 'og:type', type)
  setMeta('property', 'og:url', url.href)
  setMeta('property', 'og:image', image)
  for (const [key, value] of Object.entries({title, description, url: url.href, image})) {
    document.head.querySelector(`meta[property="twitter:${key}"]`)?.remove()
    setMeta('name', `twitter:${key}`, value)
  }
  let link = document.head.querySelector('link[rel="canonical"]')
  if (!canonical || noindex) {
    link?.remove()
    return
  }
  if (!link) {
    link = document.createElement('link')
    link.rel = 'canonical'
    document.head.appendChild(link)
  }
  link.href = url.href
}

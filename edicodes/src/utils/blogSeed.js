export const blogSeedKey = Symbol('edicodes-blog-seed')

// The first HTTP response includes one matching snapshot for the public post route.
export function readBlogSeed(document, slug) {
  const script = document.getElementById('edicodes-blog-seed')
  if (!script) return null
  const raw = script.textContent
  script.remove()
  try {
    const seed = JSON.parse(raw)
    if (seed?.slug !== slug) return null
    if (seed.post === null) return seed
    const content = document.getElementById('edicodes-seeded-article-content')?.innerHTML
    return Number.isInteger(seed.post?.id) && typeof content === 'string'
      ? { ...seed, post: { ...seed.post, content } } : null
  } catch {
    return null
  }
}

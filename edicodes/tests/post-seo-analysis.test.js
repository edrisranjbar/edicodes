import test from 'node:test'
import assert from 'node:assert/strict'
import { analyzePostSeo, normalizePersian, readArticleFacts } from '../src/components/admin/posts/postSeoAnalysis.js'

import { resolvePostMetadata } from '../src/utils/searchMeta.js'

function check(analysis, id) {
  return analysis.checks.find((row) => row.id === id)
}

test('normalizes Persian variant letters, spacing and diacritics without matching substrings', () => {
  assert.equal(normalizePersian('نَقشهٔ ذهني‌و كد + LifeOS'), 'نقشه ذهنی و کد lifeos')
  const analysis = analyzePostSeo(
    { title: 'نقشهٔ ذهني در LifeOS', meta_description: 'نقشه هاي ذهني در لایف‌اواس' },
    { intro: 'نقشه‌ذهنی چطور کار می‌کند؟', text: 'نقشه‌ذهنی چطور کار می‌کند؟' },
    'نقشه ذهنی',
  )
  assert.equal(check(analysis, 'phrase-title').status, 'good')
  assert.equal(check(analysis, 'phrase-description').status, 'review')
  assert.equal(check(analysis, 'phrase-intro').status, 'good')
  assert.equal(analysis.metrics.bodyWords, 4)
})

test('previews authored search metadata and falls back to title and summary', () => {
  const overview = analyzePostSeo({ title: 'عنوان اصلی', summary: 'خلاصه برای خواننده', slug: 'نقشه‌ذهنی' })
  assert.equal(overview.snippet.title, 'عنوان اصلی | ادیکدز')
  assert.equal(overview.snippet.description, 'خلاصه برای خواننده')
  assert.equal(decodeURIComponent(overview.snippet.url), 'https://edrisranjbar.ir/blog/نقشه‌ذهنی')
  assert.equal(check(overview, 'slug').status, 'good')
  assert.equal(overview.checks.some(({ id }) => id.startsWith('phrase-')), false)

  const explicit = analyzePostSeo({ title: 'عنوان اصلی', meta_title: 'عنوان برای جست‌وجو', meta_description: 'متا', slug: '../blog' })
  assert.equal(explicit.snippet.title, 'عنوان برای جست‌وجو | ادیکدز')
  assert.equal(explicit.snippet.description, 'متا')
  assert.equal(check(explicit, 'slug').status, 'missing')
  assert.equal(explicit.snippet.url, 'https://edrisranjbar.ir/blog/')
})

test('counts distinct article and outbound URLs, omitting self, fragments and unsafe schemes', () => {
  const seo = analyzePostSeo(
    { slug: 'example', title: 'Draft' },
    {
      text: 'Paragraph',
      links: [
        '/blog/example', '/blog/example#head', '#top', '/blog', '../about',
        '/blog/next', 'https://www.edrisranjbar.ir/blog/next/?x=1',
        'https://edrisranjbar.ir.example.org/blog/fake', 'https://official.example/doc',
        'https://official.example/doc#heading', 'mailto:team@example.com',
        'javascript:alert(1)', 'https://me:password@official.example/invalid',
      ],
    },
  )
  assert.deepEqual([seo.metrics.internalPosts, seo.metrics.externalLinks], [1, 2])
  assert.equal(check(seo, 'internal-links').status, 'good')
})

test('warns about repeated page H1, skipped levels and images without alt', () => {
  const result = analyzePostSeo(
    { image: 'https://example.org/cover.webp' },
    { headings: [1, 2, 4], longestParagraph: 101, missingImageAlt: 1 },
  )
  for (const id of ['headings', 'readability', 'image']) {
    assert.equal(check(result, id).status, 'review')
  }
  assert.equal(check(analyzePostSeo({}, { headings: [2, 3, 2] }), 'headings').status, 'good')
})

test('extracts HTML facts in Node, ignoring hidden and non-editorial elements', () => {
  const facts = readArticleFacts(`
    <template><p>template</p><img src="/template.svg"></template>
    <script>script text</script><style>style text</style>
    <noscript><p>noscript text</p></noscript>
    <section hidden><p>hidden text</p><a href="/blog/hidden">Hidden link</a></section>
    <section aria-hidden="true"><img src="/hidden.png"></section>
    <iframe src="/embed"></iframe>
    <p> </p><p>صدای&nbsp;فارسی و <em>Life</em>OS</p><h2>راهنما</h2>
    <p>الف<br>ب <a href="/blog/next?a=1&amp;b=2">بعدی</a></p>
  `)
  assert.equal(facts.intro, 'صدای فارسی و LifeOS')
  assert.equal(facts.text, 'صدای فارسی و LifeOS راهنما الف ب بعدی')
  assert.equal(facts.longestParagraph, 4)
  assert.deepEqual(facts.headings, [2])
  assert.deepEqual(facts.links, ['/blog/next?a=1&b=2'])
  assert.equal(facts.missingImageAlt, 0)
})

test('requires usable alt text or explicit empty decorative alt for body images', () => {
  const facts = readArticleFacts(`
    <img src="/missing.png"><img alt=""><img alt=" &#x20; ">
    <img alt="" role="presentation"><img role="none" alt="">
    <img alt="یک نمودار واقعی">
    <img role="none"><img alt="توضیح" role="presentation">
  `)
  assert.equal(facts.missingImageAlt, 5)
  assert.equal(check(analyzePostSeo({}, facts), 'image').status, 'review')
  const decorative = readArticleFacts('<img src="/visual.png" alt="" role="presentation">')
  assert.equal(decorative.missingImageAlt, 0)
  assert.equal(check(analyzePostSeo({ image: '/cover.webp' }, decorative), 'image').status, 'good')
})

test('shares the public metadata fallback for whitespace and normalizes authored fields', () => {
  for (const [post, source] of [
    [{ title: ' عنوان \n مقاله ', summary: ' خلاصه \n مفید ', meta_title: ' \n ', meta_description: '\t' }, 'summary'],
    [{ title: 'عنوان', meta_title: ' عنوان  جستجو ', meta_description: ' توضیحات\n مقاله ' }, 'meta'],
    [{ title: ' \u00a0', summary: '\t', meta_description: ' \n' }, 'site'],
  ]) {
    const publicMeta = resolvePostMetadata(post)
    const preview = analyzePostSeo(post)
    assert.equal(publicMeta.descriptionSource, source)
    assert.equal(preview.snippet.title, publicMeta.title)
    assert.equal(preview.snippet.description, publicMeta.description)
    assert.equal(check(preview, 'description').status === 'missing', source === 'site')
  }
  assert.equal(resolvePostMetadata({ title: ' عنوان \n مقاله ', meta_title: '  ' }).title, 'عنوان مقاله | ادیکدز')
  assert.equal(resolvePostMetadata({ summary: ' توضیح \t مفید ', meta_description: '  ' }).description, 'توضیح مفید')
})

test('keeps underscore slugs in the preview but recommends hyphens for new articles', () => {
  const underscore = analyzePostSeo({ slug: 'news_update' })
  assert.equal(underscore.snippet.url, 'https://edrisranjbar.ir/blog/news_update')
  assert.equal(check(underscore, 'slug').status, 'review')
  assert.equal(check(analyzePostSeo({ slug: 'news%5Fupdate' }), 'slug').status, 'review')
  assert.equal(check(analyzePostSeo({ slug: 'news-update' }), 'slug').status, 'good')
})

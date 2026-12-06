import test from 'node:test'
import assert from 'node:assert/strict'
import { analyzePostSeo, normalizePersian } from '../src/components/admin/posts/postSeoAnalysis.js'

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

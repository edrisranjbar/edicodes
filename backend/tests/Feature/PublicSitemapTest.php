<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Post;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\TestResponse;
use Tests\TestCase;

class PublicSitemapTest extends TestCase
{
    use RefreshDatabase;

    private const ORIGIN = 'https://edrisranjbar.ir';

    public function test_xml_contains_public_canonical_routes_and_all_posts_beyond_the_first_query_batch(): void
    {
        $category = Category::create(['name' => 'Projects', 'slug' => 'projects']);
        for ($number = 1; $number <= 501; $number++) {
            $this->makePost($category, 'article-'.$number);
        }
        $this->makePost($category, 'persian & new');
        $this->makePost($category, '..');

        $urls = $this->urls($this->get('/api/sitemap.xml', ['Host' => 'wrong.example']));

        foreach (['/', '/blog', '/contact', '/donation', '/study', '/study/book',
            '/study/book/chapter-07', '/blog/article-1',
            '/blog/article-501', '/blog/persian%20%26%20new'] as $path) {
            $this->assertContains(self::ORIGIN.$path, $urls);
        }
        $this->assertCount(515, $urls);
        $this->assertCount(count($urls), array_unique($urls));
        $this->assertNotContains(self::ORIGIN.'/blog/category/projects', $urls);
        $this->assertNotContains(self::ORIGIN.'/study/book/chapter-08', $urls);

        config(['sitemap.study_chapters' => 14]);
        $withDeployedBook = $this->urls($this->get('/api/sitemap.xml'));
        $this->assertContains(self::ORIGIN.'/study/book/chapter-14', $withDeployedBook);
        $this->assertCount(522, $withDeployedBook);
    }

    public function test_sitemap_tracks_publish_schedule_rename_and_unpublish_without_rebuild(): void
    {
        $this->travelTo(now()->startOfMinute());
        $category = Category::create(['name' => 'Projects', 'slug' => 'projects']);
        $new = $this->makePost($category, 'new-release', ['status' => 'draft', 'published' => true]);
        $this->makePost($category, 'next-scheduled', ['status' => 'scheduled', 'published' => true, 'published_at' => now()->addMinute()]);
        $this->makePost($category, 'future-published', ['published' => true, 'published_at' => now()->addDay()]);
        $this->makePost($category, 'undated-scheduled', ['status' => 'scheduled', 'published' => true, 'published_at' => null]);
        $this->makePost($category, 'undated-published', ['published_at' => null]);

        $initial = $this->urls($this->get('/api/sitemap.xml'));
        foreach (['new-release', 'next-scheduled', 'future-published', 'undated-scheduled'] as $slug) {
            $this->assertNotContains(self::ORIGIN.'/blog/'.$slug, $initial);
        }
        $this->assertContains(self::ORIGIN.'/blog/undated-published', $initial);

        $new->update(['status' => 'published', 'published_at' => now()]);
        $this->assertContains(self::ORIGIN.'/blog/new-release', $this->urls($this->get('/api/sitemap.xml')));

        $this->travel(1)->minute();
        $new->update(['slug' => 'renamed-release']);
        $updated = $this->urls($this->get('/api/sitemap.xml'));
        $this->assertContains(self::ORIGIN.'/blog/next-scheduled', $updated);
        $this->assertContains(self::ORIGIN.'/blog/renamed-release', $updated);
        $this->assertNotContains(self::ORIGIN.'/blog/new-release', $updated);
        $this->assertNotContains(self::ORIGIN.'/blog/future-published', $updated);

        $new->update(['status' => 'draft']);
        $this->assertNotContains(self::ORIGIN.'/blog/renamed-release', $this->urls($this->get('/api/sitemap.xml')));
    }

    private function makePost(Category $category, string $slug, array $attributes = []): Post
    {
        return Post::create(array_replace([
            'title' => 'Article',
            'slug' => $slug,
            'summary' => 'Summary',
            'content' => 'Article content',
            'category_id' => $category->id,
            'status' => 'published',
            'published' => false,
            'published_at' => now(),
        ], $attributes));
    }

    private function urls(TestResponse $response): array
    {
        $response->assertOk()->assertHeader('Content-Type', 'application/xml; charset=UTF-8');
        $this->assertStringContainsString('no-store', $response->headers->get('Cache-Control'));
        $xml = simplexml_load_string($response->getContent(), options: LIBXML_NONET);
        $this->assertNotFalse($xml);
        $this->assertSame('http://www.sitemaps.org/schemas/sitemap/0.9', $xml->getDocNamespaces()['']);

        return array_map(static fn ($entry) => (string) $entry->loc, iterator_to_array($xml->url, false));
    }
}

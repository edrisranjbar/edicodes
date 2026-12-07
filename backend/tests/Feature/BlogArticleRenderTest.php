<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Post;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class BlogArticleRenderTest extends TestCase
{
    use RefreshDatabase;

    private string $fixture;

    protected function setUp(): void
    {
        parent::setUp();
        config(['app.key' => 'base64:'.base64_encode(str_repeat('x', 32))]);
        $this->fixture = tempnam(sys_get_temp_dir(), 'edicodes-blog-render-');
        file_put_contents($this->fixture, '<!doctype html><html lang="fa"><head><!-- Primary Meta Tags --><title>Old title</title><!-- Favicon --><script type="module" src="/assets/app-abc.js"></script></head><body><div id="app"></div></body></html>');
        config(['blog_render.index_path' => $this->fixture]);
    }

    protected function tearDown(): void
    {
        @unlink($this->fixture);
        parent::tearDown();
    }

    private function createArticlePost(array $fields = []): Post
    {
        return Post::create($fields + [
            'category_id' => Category::firstOrCreate(['slug' => 'test'], ['name' => 'Test'])->id,
            'slug' => 'lifeos-2',
            'title' => 'انتشار LifeOS 2.0',
            'summary' => 'Summary',
            'content' => '<h2>لاراول</h2><p>Full article <a href="/blog/example">link</a>.</p>',
            'status' => 'published',
            'published' => false,
            'published_at' => now()->subMinute(),
        ]);
    }

    public function test_first_response_contains_readable_article_metadata_and_compiled_app(): void
    {
        $post = $this->createArticlePost(['meta_title' => 'SEO title', 'meta_description' => 'SEO description']);
        $res = $this->get('/blog/lifeos-2?utm_source=ignored');
        $res->assertOk()->assertHeader('Content-Type', 'text/html; charset=UTF-8')
            ->assertSee('<title>SEO title | ادیکدز</title>', false)
            ->assertSee('<link rel="canonical" href="https://edrisranjbar.ir/blog/lifeos-2">', false)
            ->assertSee('<meta name="description" content="SEO description">', false)
            ->assertSee('<h1 class="text-4xl font-bold my-6">انتشار LifeOS 2.0</h1>', false)
            ->assertSee('<h2>لاراول</h2><p>Full article <a href="/blog/example">link</a>.</p>', false)
            ->assertSee('/assets/app-abc.js')
            ->assertDontSee('Old title');
        $this->assertSame(1, substr_count($res->getContent(), '<h1'));
        $this->assertStringContainsString('no-store', $res->headers->get('Cache-Control'));
        $this->assertSame(0, $post->pageViews()->count());
        $this->assertSame([], $res->headers->getCookies());
    }

    public function test_drafts_future_and_missing_are_real_404s_without_content_in_html_or_api(): void
    {
        $this->createArticlePost(['slug' => 'draft-post', 'status' => 'draft', 'published' => true, 'content' => 'Hidden draft body']);
        $this->createArticlePost(['slug' => 'scheduled-post', 'status' => 'scheduled', 'published' => true, 'published_at' => now()->addHour(), 'content' => 'Hidden future body']);
        $this->createArticlePost(['slug' => 'future-published', 'published' => true, 'published_at' => now()->addHour(), 'content' => 'Hidden future body']);
        $this->createArticlePost(['slug' => 'unscheduled-post', 'status' => 'scheduled', 'published' => true, 'published_at' => null, 'content' => 'Hidden missing date']);
        foreach (['draft-post', 'scheduled-post', 'future-published', 'unscheduled-post', 'does-not-exist'] as $slug) {
            $result = $this->get('/blog/'.$slug);
            $result->assertNotFound()
                ->assertDontSee('Hidden')
                ->assertDontSee('rel="canonical"', false)
                ->assertSee('noindex, follow');
            $this->assertStringContainsString('no-store', $result->headers->get('Cache-Control'));
            $this->getJson('/api/posts/slug/'.$slug)->assertNotFound();
        }
    }

    public function test_due_scheduled_post_is_readable_without_a_publish_worker(): void
    {
        $this->createArticlePost(['status' => 'scheduled']);
        $this->get('/blog/lifeos-2')->assertOk()->assertSee('Full article');
    }

    public function test_first_response_removes_active_markup_and_keeps_safe_formatting(): void
    {
        $this->createArticlePost(['content' => '<p onclick="DISPLAY_BAD">Preserved body</p><script>JS_MUST_NOT_RENDER</script><iframe src="https://embed.test/"></iframe><style>CSS_MUST_NOT_RENDER</style><a href="javascript&#58;NOT_ALLOWED">bad link</a><a href="//external.test">protocol-relative</a><img src="/images/photo.png" onerror="IMG_EVENT" alt="Photo"><h1>Another heading</h1>']);
        $result = $this->get('/blog/lifeos-2');
        $result->assertOk()->assertSee('<h2>Another heading</h2>', false)
            ->assertSee('<p>Preserved body</p>', false)
            ->assertSee('<img src="/images/photo.png" alt="Photo"', false);
        foreach (['DISPLAY_BAD', 'JS_MUST_NOT_RENDER', 'CSS_MUST_NOT_RENDER', 'NOT_ALLOWED', 'external.test', 'IMG_EVENT', 'embed.test'] as $text) {
            $result->assertDontSee($text);
        }
    }

    public function test_missing_shell_is_a_retryable_503_not_an_empty_200(): void
    {
        $this->createArticlePost();
        file_put_contents($this->fixture, '<html>an incompatible frontend build</html>');
        $this->get('/blog/lifeos-2')->assertStatus(503)->assertHeader('Retry-After', '60');
    }
}

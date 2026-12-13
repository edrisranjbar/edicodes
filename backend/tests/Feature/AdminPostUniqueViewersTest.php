<?php

namespace Tests\Feature;

use App\Models\Admin;
use App\Models\Category;
use App\Models\PageView;
use App\Models\Post;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AdminPostUniqueViewersTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_list_counts_distinct_legacy_viewers_per_post(): void
    {
        config(['traffic_analytics.collection_enabled' => false]);
        $first = $this->makePost('first');
        $second = $this->makePost('second');
        $empty = $this->makePost('empty', published: false);

        foreach ([
            [$first, '192.0.2.1', 'Browser A', Post::class],
            [$first, '192.0.2.1', 'Browser A', Post::class],
            [$first, '192.0.2.1', 'Browser B', Post::class],
            [$first, '192.0.2.2', null, Post::class],
            [$first, '192.0.2.99', 'Wrong type', 'route'],
            [$second, '192.0.2.1', 'Browser A', Post::class],
        ] as [$post, $ip, $agent, $type]) {
            PageView::create([
                'page_type' => $type,
                'page_id' => $post->id,
                'ip_address' => $ip,
                'user_agent' => $agent,
                'viewed_at' => now()->subDays(30),
            ]);
        }

        $this->getJson('/api/admin/posts')->assertUnauthorized();
        $this->getJson('/api/posts')
            ->assertOk()
            ->assertJsonMissingPath('data.0.unique_viewers_count');

        Sanctum::actingAs(new Admin(['is_active' => true]));
        $posts = collect($this->getJson('/api/admin/posts')->assertOk()->json('data'))->keyBy('id');

        $this->assertSame(3, $posts[$first->id]['unique_viewers_count']);
        $this->assertSame(1, $posts[$second->id]['unique_viewers_count']);
        $this->assertSame(0, $posts[$empty->id]['unique_viewers_count']);
    }

    public function test_first_party_viewers_exclude_clicks_and_do_not_mix_with_legacy_identities(): void
    {
        config(['traffic_analytics.collection_enabled' => true]);
        $post = $this->makePost('first-party');
        $other = $this->makePost('other');
        foreach ([
            [$post, 'a', 'page_view'],
            [$post, 'a', 'page_view'],
            [$post, 'b', 'page_view'],
            [$post, 'c', 'itadbeer_click'],
            [$other, 'c', 'page_view'],
        ] as [$viewedPost, $visitor, $kind]) {
            DB::table('analytics_events')->insert([
                'event_id' => (string) Str::uuid(),
                'visitor_key' => hash('sha256', $visitor),
                'kind' => $kind,
                'route_name' => 'post',
                'post_id' => $viewedPost->id,
                'source' => 'direct',
                'occurred_at' => now(),
            ]);
        }
        PageView::create([
            'page_type' => Post::class,
            'page_id' => $post->id,
            'ip_address' => '192.0.2.3',
            'viewed_at' => now(),
        ]);

        Sanctum::actingAs(new Admin(['is_active' => true]));
        $this->getJson('/api/admin/posts?search=first-party')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $post->id)
            ->assertJsonPath('data.0.unique_viewers_count', 2);
    }

    public function test_admin_list_requires_an_active_admin(): void
    {
        $this->actingAs(new User, 'sanctum');
        $this->getJson('/api/admin/posts')->assertForbidden();

        Sanctum::actingAs(new Admin(['is_active' => false]));
        $this->getJson('/api/admin/posts')->assertForbidden();
    }

    private function makePost(string $slug, bool $published = true): Post
    {
        $category = Category::firstOrCreate(['slug' => 'test'], ['name' => 'Test']);

        return Post::create([
            'title' => $slug,
            'slug' => $slug,
            'summary' => 'Summary',
            'content' => 'Content',
            'category_id' => $category->id,
            'status' => $published ? 'published' : 'draft',
            'published' => $published,
            'published_at' => $published ? now() : null,
        ]);
    }
}

<?php

namespace Tests\Feature;

use App\Models\Admin;
use App\Models\PageView;
use App\Models\Post;
use App\Models\User;
use App\Models\Category;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class FirstPartyAnalyticsTest extends TestCase
{
    use RefreshDatabase;

    private const INGEST = '/api/analytics/events';

    private const ANALYTICS = '/api/admin/analytics?period=today';

    protected function setUp(): void
    {
        parent::setUp();
        config(['traffic_analytics.collection_enabled' => true]);
    }

    public function test_report_requires_an_active_admin(): void
    {
        $this->getJson(self::ANALYTICS)->assertUnauthorized();
        auth('sanctum')->setUser(new User);
        $this->getJson(self::ANALYTICS)->assertForbidden();
        Sanctum::actingAs(new Admin(['is_active' => false]));
        $this->getJson(self::ANALYTICS)->assertForbidden();
    }

    public function test_event_is_deduplicated_and_never_persists_raw_request_data(): void
    {
        $event = $this->event([
            'referrer_host' => 't.me',
            'referrer' => 'https://example.test/secret?credential=redacted',
            'ip_address' => '192.0.2.1',
            'user_agent' => 'raw user agent',
        ]);
        $this->post(self::INGEST, $event)->assertNoContent(); // Browser uses a simple form POST.
        $this->postJson(self::INGEST, $event)->assertNoContent();
        $this->assertDatabaseCount('analytics_events', 1);
        $row = (array) DB::table('analytics_events')->first();
        $this->assertSame('telegram', $row['source']);
        $this->assertSame(hash('sha256', $event['visitor_id']), $row['visitor_key']);
        foreach (['ip_address', 'user_agent', 'referrer', 'visitor_id'] as $key) {
            $this->assertArrayNotHasKey($key, $row);
        }
        $this->postJson(self::INGEST, $this->event(['referrer_host' => 'evil.example']))
            ->assertUnprocessable();
    }

    public function test_explicit_privacy_flags_bots_and_collection_disabled_are_ignored(): void
    {
        foreach ([['DNT' => '1'], ['Sec-GPC' => '1'], ['User-Agent' => 'Googlebot']] as $headers) {
            $this->postJson(self::INGEST, $this->event(), $headers)->assertNoContent();
        }
        config(['traffic_analytics.collection_enabled' => false]);
        $this->postJson(self::INGEST, $this->event())->assertNoContent();
        $this->assertDatabaseCount('analytics_events', 0);
    }

    public function test_period_report_separates_legacy_counts_visitors_sources_and_clicks(): void
    {
        $this->travelTo(now()->setDate(2026, 12, 6)->setTime(15, 0));
        $post = Post::create([
            'category_id' => Category::create(['name' => 'Test', 'slug' => 'test'])->id,
            'title' => 'Public article', 'slug' => 'public-article',
            'content' => 'Example', 'summary' => 'Summary', 'published' => true,
        ]);
        $visitor = (string) Str::uuid();
        $this->postJson(self::INGEST, $this->event(['visitor_id' => $visitor]))->assertNoContent();
        DB::table('analytics_events')->update(['occurred_at' => now()->subDay()]);
        foreach ([
            ['visitor_id' => $visitor, 'route_name' => 'post', 'post_id' => $post->id, 'campaign_source' => 'youtube'],
            ['visitor_id' => $visitor, 'route_name' => 'post', 'post_id' => $post->id, 'campaign_source' => 'youtube'],
            ['visitor_id' => $visitor, 'kind' => 'itadbeer_click', 'route_name' => 'post', 'post_id' => $post->id],
            ['campaign_source' => 'telegram'],
        ] as $overrides) {
            $this->postJson(self::INGEST, $this->event($overrides))->assertNoContent();
        }
        PageView::create([
            'page_type' => 'route', 'ip_address' => '192.0.2.1',
            'user_agent' => 'legacy', 'referrer' => '/', 'viewed_at' => now(),
        ]);

        Sanctum::actingAs(new Admin(['is_active' => true]));
        $this->getJson(self::ANALYTICS)->assertOk()
            ->assertJsonPath('totalViews', 1)
            ->assertJsonPath('reach.available', true)
            ->assertJsonPath('reach.trackingStartedAt', '2026-12-05')
            ->assertJsonPath('reach.totalVisitors', 2)
            ->assertJsonPath('reach.viewEvents', 3)
            ->assertJsonPath('reach.newVisitors', 1)
            ->assertJsonPath('reach.returningVisitors', 1)
            ->assertJsonPath('reach.daily.0.visitors', 2)
            ->assertJsonPath('reach.daily.0.views', 3)
            ->assertJsonPath('reach.sources.0.source', 'telegram')
            ->assertJsonPath('reach.sources.1.source', 'youtube')
            ->assertJsonPath('reach.topPosts.0.visitors', 1)
            ->assertJsonPath('reach.topPosts.0.views', 2)
            ->assertJsonPath('reach.topPosts.0.outboundClicks', 1)
            ->assertJsonPath('reach.outboundClicks', 1)
            ->assertJsonMissingPath('reach.visitor_key');
    }

    private function event(array $overrides = []): array
    {
        return array_replace([
            'event_id' => (string) Str::uuid(),
            'visitor_id' => (string) Str::uuid(),
            'kind' => 'page_view',
            'route_name' => 'home',
        ], $overrides);
    }
}

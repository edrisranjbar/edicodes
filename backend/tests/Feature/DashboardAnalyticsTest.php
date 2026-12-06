<?php
namespace Tests\Feature;

use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\PageViewController;
use App\Models\Admin;
use App\Models\Post;
use App\Models\PageView;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class DashboardAnalyticsTest extends TestCase
{
    use RefreshDatabase;

    public function test_unique_visitors_are_consistent_across_analytics_and_dashboard(): void
    {
        $this->travelTo(Carbon::parse('2026-11-28 12:00:00'));
        $category = \App\Models\Category::create(['name' => 'Test', 'slug' => 'test']);
        $post = Post::create([
            'category_id' => $category->id, 'summary' => 'Summary', 'title' => 'Example',
            'slug' => 'example', 'content' => 'Content', 'published' => true,
        ]);

        foreach ([Post::class, 'route'] as $type) {
            foreach ([
                ['192.0.2.1', 'Browser A'],
                ['192.0.2.1', 'Browser A'], // A repeat view is not another visitor.
                ['192.0.2.1', 'Browser B'], // Different browser behind the same IP.
                ['192.0.2.2', 'Browser A'],
                ['2001:db8::1', null], // Older records can lack user agents.
            ] as [$ip, $agent]) {
                PageView::create([
                    'page_type' => $type, 'page_id' => $type === 'route' ? null : $post->id,
                    'ip_address' => $ip, 'user_agent' => $agent, 'referrer' => '/',
                    'viewed_at' => now()->subHour(),
                ]);
            }
        }
        PageView::create([
            'page_type' => 'route', 'ip_address' => '192.0.2.3',
            'user_agent' => 'Old visitor', 'referrer' => '/', 'viewed_at' => now()->subDays(30),
        ]);

        $dashboard = app(DashboardController::class)->index()->getData(true);
        $this->assertSame(5, $dashboard['stats']['views']['unique']);
        $this->assertSame(4, $dashboard['stats']['views']['todayUnique']);
        $this->assertSame(4, $dashboard['stats']['views']['weekUnique']);
        $this->assertSame(4, $post->unique_visitors_count);

        $request = Request::create('/', 'GET', ['period' => 'today']);
        Sanctum::actingAs(new Admin(['is_active' => true]));
        $analytics = $this->getJson('/api/admin/analytics?period=today')->assertOk()->json();
        $this->assertSame(10, $analytics['totalViews']);
        $this->assertSame(4, $analytics['uniqueVisitors']);
        $this->assertSame(4, $analytics['dailyViews'][0]['unique_visitors']);
        $this->assertSame(4, $analytics['topPosts'][0]['unique_visitors_count']);
        $this->assertSame(4, $analytics['topPages'][0]['unique_visitors']);

        $postAnalytics = app(PageViewController::class)->getPostAnalytics($request, $post->id)->getData(true);
        $this->assertSame(4, $postAnalytics['uniqueVisitors']);
        $this->assertSame(4, $postAnalytics['dailyViews'][0]['unique_visitors']);
        $this->assertSame(0, PageView::forDate(now()->addDay())->uniqueVisitorsCount());
        $this->travelBack();
    }

    public function test_mysql_and_mariadb_use_concat_instead_of_logical_or(): void
    {
        $original = config('database.default');
        try {
            foreach (['mysql', 'mariadb'] as $driver) {
                config(['database.default' => $driver]);
                $sql = PageView::uniqueVisitors()->toSql();
                $this->assertStringContainsString("COUNT(DISTINCT CONCAT(`page_views`.`ip_address`, '|', COALESCE(`page_views`.`user_agent`, '')))", $sql);
                $this->assertStringNotContainsString('||', $sql);
            }
        } finally {
            config(['database.default' => $original]);
        }
    }

    public function test_dashboard_counts_and_analytics_respect_the_selected_period(): void
    {
        Carbon::setTestNow('2026-09-08 12:00:00');
        try {
            $category = \App\Models\Category::create(['name'=>'Test','slug'=>'test']);
            $post = Post::create(['category_id'=>$category->id,'summary'=>'Summary','title'=>'Example','slug'=>'example','content'=>'Content','published'=>true]);
            foreach ([['2026-09-02 00:00:00','192.0.2.1'], ['2026-09-08 10:00:00','192.0.2.1'], ['2026-09-08 11:00:00','192.0.2.2'], ['2026-09-01 23:59:59','192.0.2.3']] as [$time,$ip]) {
                PageView::create(['page_type'=>Post::class,'page_id'=>$post->id,'ip_address'=>$ip,'user_agent'=>'test','viewed_at'=>$time]);
            }
            $dashboard = app(DashboardController::class)->index()->getData(true);
            $this->assertSame(4, $dashboard['recentPosts'][0]['page_views_count']);
            Sanctum::actingAs(new Admin(['is_active' => true]));
            $data = $this->getJson('/api/admin/analytics?period=week')->assertOk()->json();
            $this->assertSame('2026-09-02', $data['period']['start']);
            $this->assertSame(3, $data['totalViews']);
            $this->assertSame(2, $data['uniqueVisitors']);
            $this->assertSame(3, $data['topPosts'][0]['views_count']);
            $this->assertSame(2, $data['topPosts'][0]['unique_visitors_count']);
            $this->assertCount(2, $data['dailyViews']);
        } finally { Carbon::setTestNow(); }
    }
}


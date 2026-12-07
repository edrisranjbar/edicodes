<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Post;
use App\Models\Admin;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Illuminate\Support\Facades\Queue;
use Tests\TestCase;

class ScheduledPostStatusTest extends TestCase
{
    use RefreshDatabase;

    public function test_public_and_admin_agree_when_schedule_is_due_before_the_scheduler_runs(): void
    {
        $this->travelTo(\Illuminate\Support\Carbon::parse('2026-12-07 09:00:00', 'Asia/Tehran'));

        $category = Category::create(['name' => 'News', 'slug' => 'news']);
        $create = fn (string $slug, string $status, $at) => Post::create([
            'title' => $slug,
            'slug' => $slug,
            'summary' => 'Test summary',
            'content' => '<p>Test body</p>',
            'category_id' => $category->id,
            'status' => $status,
            'published' => false,
            'published_at' => $at,
        ]);

        $due = $create('due-now', 'scheduled', now());
        $future = $create('tomorrow', 'scheduled', now()->addDay());
        $draft = $create('unpublished-draft', 'draft', now()->subDay());

        $this->getJson('/api/posts/slug/'.$due->slug)->assertOk()
            ->assertJsonPath('data.status', 'published')
            ->assertJsonPath('data.published', true);
        $this->getJson('/api/posts/slug/'.$future->slug)->assertNotFound();
        $this->getJson('/api/posts/slug/'.$draft->slug)->assertNotFound();

        Sanctum::actingAs(Admin::factory()->create());

        $this->getJson('/api/admin/posts')->assertOk()
            ->assertJsonPath('data.0.status', 'scheduled')
            ->assertJsonPath('data.0.published', false)
            ->assertJsonPath('data.1.status', 'published')
            ->assertJsonPath('data.1.published', true)
            ->assertJsonPath('data.2.status', 'draft')
            ->assertJsonPath('data.2.published', false);

        $this->getJson('/api/admin/posts/'.$due->id)->assertOk()
            ->assertJsonPath('data.status', 'published')
            ->assertJsonPath('data.published', true)
            ->assertJsonPath('data.stored_status', 'scheduled');
        $this->getJson('/api/admin/posts/'.$future->id)->assertOk()
            ->assertJsonPath('data.status', 'scheduled')
            ->assertJsonPath('data.published', false);

        $dashboard = collect($this->getJson('/api/admin/dashboard')->assertOk()->json('recentPosts'))->keyBy('id');
        $this->assertSame('published', $dashboard[$due->id]['effective_status']);
        $this->assertSame('scheduled', $dashboard[$future->id]['effective_status']);
        $this->assertSame('draft', $dashboard[$draft->id]['effective_status']);

        config(['queue.default' => 'database']);
        Queue::fake();
        $originalTime = $due->getRawOriginal('published_at');
        $this->putJson('/api/admin/posts/'.$due->id, ['title' => 'Edited title', 'slug' => $due->slug])
            ->assertOk()->assertJsonPath('data.status', 'published')
            ->assertJsonPath('data.stored_status', 'scheduled');

        // A title edit must not change scheduler state or reinterpret the stored timestamp.
        $this->assertDatabaseHas('posts', [
            'id' => $due->id,
            'status' => 'scheduled',
            'published' => false,
            'published_at' => $originalTime,
            'title' => 'Edited title',
        ]);
        $this->putJson('/api/admin/posts/'.$future->id, ['published_at' => '2026-12-20T05:00:00Z'])
            ->assertOk()->assertJsonPath('data.status', 'scheduled');
        $this->assertSame('2026-12-20 08:30:00', $future->fresh()->getRawOriginal('published_at'));
    }
}

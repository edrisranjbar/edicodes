<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Post;
use App\Models\Admin;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ScheduledPostStatusTest extends TestCase
{
    use RefreshDatabase;

    public function test_public_and_admin_agree_when_schedule_is_due_before_the_scheduler_runs(): void
    {
        $this->freezeTime();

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
            ->assertJsonPath('data.published', true);
        $this->getJson('/api/admin/posts/'.$future->id)->assertOk()
            ->assertJsonPath('data.status', 'scheduled')
            ->assertJsonPath('data.published', false);

        // A read must not edit the schedule or replace the publishing job.
        $this->assertDatabaseHas('posts', [
            'id' => $due->id,
            'status' => 'scheduled',
            'published' => false,
            'published_at' => $due->published_at,
        ]);
    }
}

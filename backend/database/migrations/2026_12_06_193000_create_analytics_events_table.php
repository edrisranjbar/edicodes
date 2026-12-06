<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('analytics_events', function (Blueprint $table) {
            $table->uuid('event_id')->primary();
            $table->char('visitor_key', 64);
            $table->string('kind', 16);
            $table->string('route_name', 24);
            $table->foreignId('post_id')->nullable()->constrained()->nullOnDelete();
            $table->string('source', 16);
            $table->string('referrer_host', 64)->nullable();
            $table->dateTime('occurred_at');
            $table->index(['kind', 'occurred_at']);
            $table->index(['kind', 'visitor_key', 'occurred_at'], 'analytics_visitor_history');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('analytics_events');
    }
};

<?php

namespace App\Services;

use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

class AnalyticsReach
{
    public function summarize($start, $end): array
    {
        $firstDate = $this->events('page_view')->min('occurred_at');
        $views = $this->during($this->events('page_view'), $start, $end);
        $clicks = $this->during($this->events('itadbeer_click'), $start, $end);
        $total = (clone $views)->distinct()->count('visitor_key');

        $returning = (clone $views)->whereExists(function (Builder $query) use ($start) {
            $query->selectRaw('1')->from('analytics_events as history')
                ->whereColumn('history.visitor_key', 'analytics_events.visitor_key')
                ->where('history.kind', 'page_view')
                ->where('history.occurred_at', '<', $start);
        })->distinct()->count('visitor_key');

        $daily = (clone $views)
            ->selectRaw('DATE(occurred_at) as date, COUNT(DISTINCT visitor_key) as visitors, COUNT(*) as views')
            ->groupByRaw('DATE(occurred_at)')
            ->orderBy('date')
            ->get()->map(static fn ($row) => ['date' => $row->date, 'visitors' => (int) $row->visitors, 'views' => (int) $row->views]);

        $sources = (clone $views)->select('source')
            ->selectRaw('COUNT(DISTINCT visitor_key) as visitors')
            ->groupBy('source')->orderByDesc('visitors')->orderBy('source')->get()
            ->map(static fn ($row) => ['source' => $row->source, 'visitors' => (int) $row->visitors]);

        $periodPosts = (clone $views)->whereNotNull('post_id')->select('post_id')
            ->selectRaw('COUNT(DISTINCT visitor_key) as visitors, COUNT(*) as views')->groupBy('post_id');

        $periodClicks = (clone $clicks)->whereNotNull('post_id')->select('post_id')
            ->selectRaw('COUNT(*) as outbound_clicks')->groupBy('post_id');

        $topPosts = DB::table('posts')->joinSub($periodPosts, 'reach', 'reach.post_id', '=', 'posts.id')
            ->leftJoinSub($periodClicks, 'outbound', 'outbound.post_id', '=', 'posts.id')
            ->orderByDesc('reach.visitors')->orderBy('posts.id')->limit(10)
            ->get(['posts.id', 'posts.title', 'reach.visitors', 'reach.views', 'outbound.outbound_clicks'])
            ->map(static fn ($row) => [
                'id' => (int) $row->id, 'title' => $row->title, 'visitors' => (int) $row->visitors,
                'views' => (int) $row->views, 'outboundClicks' => (int) ($row->outbound_clicks ?? 0),
            ]);

        return [
            'available' => $firstDate !== null && $firstDate <= $end->toDateTimeString(),
            'trackingStartedAt' => $firstDate === null ? null : substr($firstDate, 0, 10),
            'totalVisitors' => $total,
            'viewEvents' => $views->count(),
            'newVisitors' => $total - $returning,
            'returningVisitors' => $returning,
            'daily' => $daily,
            'sources' => $sources,
            'topPosts' => $topPosts,
            'outboundClicks' => $clicks->count(),
        ];
    }

    private function events(string $kind): Builder
    {
        return DB::table('analytics_events')->where('kind', $kind);
    }

    private function during(Builder $query, $start, $end): Builder
    {
        return $query->whereBetween('occurred_at', [$start, $end]);
    }
}

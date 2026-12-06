<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Post;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class AnalyticsEventController extends Controller
{
    private const SOURCE_HOSTS = [
        'google.com' => 'google',
        't.me' => 'telegram',
        'youtube.com' => 'youtube',
        'x.com' => 'x',
        'linkedin.com' => 'linkedin',
    ];

    public function store(Request $request)
    {
        if (! config('traffic_analytics.collection_enabled') || self::shouldSkip($request)) {
            return response()->noContent();
        }

        $uuid = '/\A[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}\z/';
        $input = $request->validate([
            'event_id' => ['required', 'string', 'regex:'.$uuid],
            'visitor_id' => ['required', 'string', 'regex:'.$uuid],
            'kind' => ['required', Rule::in(['page_view', 'itadbeer_click'])],
            'route_name' => ['required', Rule::in([
                'home', 'blog', 'post', 'contact', 'study', 'donation', 'courses', 'course-detail',
            ])],
            'post_id' => [
                'nullable', 'required_if:route_name,post', 'prohibited_unless:route_name,post',
                'integer', 'min:1',
            ],
            'campaign_source' => ['nullable', Rule::in(array_values(self::SOURCE_HOSTS))],
            'referrer_host' => ['nullable', Rule::in(array_keys(self::SOURCE_HOSTS))],
            'other_referrer' => ['sometimes', 'boolean'],
        ]);

        if (($input['post_id'] ?? null) && ! Post::published()->whereKey($input['post_id'])->exists()) {
            return response()->noContent();
        }

        $host = $input['referrer_host'] ?? null;

        // A public count is not a trusted attribution signal. Never log the request body or
        // persist the IP, full user-agent, cookies, full referrer, or arbitrary query strings.
        DB::table('analytics_events')->insertOrIgnore([
            'event_id' => $input['event_id'],
            'visitor_key' => hash('sha256', $input['visitor_id']),
            'kind' => $input['kind'],
            'route_name' => $input['route_name'],
            'post_id' => $input['post_id'] ?? null,
            'source' => $input['campaign_source'] ?? self::SOURCE_HOSTS[$host ?? '']
                ?? (($input['other_referrer'] ?? false) ? 'other' : 'direct'),
            'referrer_host' => $host,
            'occurred_at' => now(),
        ]);

        return response()->noContent();
    }

    public static function shouldSkip(Request $request): bool
    {
        $agent = $request->userAgent() ?? '';

        return in_array('1', [$request->header('DNT'), $request->header('Sec-GPC')], true)
            || $agent === ''
            || preg_match('/bot|crawler|spider|slurp|headless|lighthouse|pagespeed|curl\/|wget\/|python-requests|uptimerobot/i', $agent) === 1;
    }
}

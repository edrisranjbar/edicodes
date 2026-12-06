<?php

namespace Tests\Feature;

use App\Models\Admin;
use App\Models\User;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SearchConsoleAnalyticsTest extends TestCase
{
    private const ENDPOINT = '/api/admin/analytics/search-console';

    private ?string $credentialsPath = null;

    protected function setUp(): void
    {
        parent::setUp();
        config([
            'search_console.property' => null,
            'search_console.credentials_path' => null,
            'cache.default' => 'array',
        ]);
        Cache::flush();
        Http::preventStrayRequests();
    }

    protected function tearDown(): void
    {
        if ($this->credentialsPath !== null) {
            unlink($this->credentialsPath);
        }
        parent::tearDown();
    }

    public function test_private_report_requires_an_active_admin(): void
    {
        $this->getJson(self::ENDPOINT)->assertUnauthorized();
        auth('sanctum')->setUser(new User);
        $this->getJson(self::ENDPOINT)->assertForbidden();
        Sanctum::actingAs(new Admin(['is_active' => false]));
        $this->getJson(self::ENDPOINT)->assertForbidden();
    }

    public function test_missing_configuration_and_invalid_range_can_never_call_google(): void
    {
        $this->authenticate();
        Http::fake();
        $this->getJson(self::ENDPOINT)->assertOk()
            ->assertJsonPath('status', 'not_configured')
            ->assertJsonMissingPath('totals');
        $this->getJson(self::ENDPOINT.'?period=everything')->assertUnprocessable();
        Http::assertNothingSent();
    }

    public function test_finalized_search_metrics_use_pacific_dates_and_are_cached(): void
    {
        $this->authenticate();
        $this->configureKey();
        $this->travelTo(now('UTC')->setDate(2026, 12, 6)->setTime(2, 0));
        Http::fake(function (Request $request) {
            if ($request->url() === 'https://oauth2.googleapis.com/token') {
                $segments = explode('.', $request['assertion']);
                $this->assertCount(3, $segments);
                $claims = json_decode(base64_decode(strtr($segments[1], '-_', '+/')), true);
                $this->assertSame('https://www.googleapis.com/auth/webmasters.readonly', $claims['scope']);
                $this->assertSame('https://oauth2.googleapis.com/token', $claims['aud']);

                return Http::response(['access_token' => 'test-only-access-token']);
            }

            $this->assertStringContainsString('sc-domain%3Aedrisranjbar.ir', $request->url());
            $this->assertTrue($request->hasHeader('Authorization', 'Bearer test-only-access-token'));
            $this->assertSame('2026-11-29', $request['startDate']);
            $this->assertSame('2026-12-05', $request['endDate']);
            $this->assertSame('final', $request['dataState']);
            $this->assertSame('web', $request['type']);

            $metrics = ['clicks' => 3, 'impressions' => 12, 'ctr' => 0.25, 'position' => 5.3];
            $dimension = $request->data()['dimensions'][0] ?? null;
            $key = match ($dimension) {
                'date' => '2026-12-04',
                'query' => 'برنامه نویسی',
                'page' => 'https://edrisranjbar.ir/blog',
                default => null,
            };

            return Http::response(['rows' => [$key ? ['keys' => [$key], ...$metrics] : $metrics]]);
        });

        $this->getJson(self::ENDPOINT.'?period=week')->assertOk()
            ->assertJsonPath('status', 'ready')
            ->assertJsonPath('timezone', 'America/Los_Angeles')
            ->assertJsonPath('dataState', 'final')
            ->assertJsonPath('period.start', '2026-11-29')
            ->assertJsonPath('totals.clicks', 3)
            ->assertJsonPath('totals.ctr', 0.25)
            ->assertJsonPath('daily.0.date', '2026-12-04')
            ->assertJsonPath('topQueries.0.query', 'برنامه نویسی')
            ->assertJsonPath('topPages.0.page', 'https://edrisranjbar.ir/blog');

        $this->getJson(self::ENDPOINT.'?period=week')->assertOk()->assertJsonPath('status', 'ready');
        Http::assertSentCount(5);
    }

    public function test_unavailable_upstream_and_no_final_data_are_distinct(): void
    {
        $this->authenticate();
        $this->configureKey();
        Http::fake([
            'oauth2.googleapis.com/*' => Http::response(['access_token' => 'test-only-access-token']),
            'www.googleapis.com/*' => Http::sequence()->pushStatus(403)->push([])->push([])->push([])
                ->push(['responseAggregationType' => 'byProperty'])
                ->push(['responseAggregationType' => 'byProperty'])
                ->push(['responseAggregationType' => 'byProperty'])
                ->push(['responseAggregationType' => 'byPage']),
        ]);

        $this->getJson(self::ENDPOINT.'?period=today')->assertOk()
            ->assertJsonPath('status', 'unavailable')->assertJsonMissingPath('totals');
        $this->getJson(self::ENDPOINT.'?period=today')->assertOk()
            ->assertJsonPath('status', 'ready')
            ->assertJsonPath('totals.impressions', 0)
            ->assertJsonPath('totals.position', null)
            ->assertJsonPath('daily', []);
    }

    public function test_transport_failure_does_not_expose_google_or_credentials(): void
    {
        $this->authenticate();
        $this->configureKey();
        Http::fake([
            'oauth2.googleapis.com/*' => Http::response(['access_token' => 'test-only-access-token']),
            'www.googleapis.com/*' => Http::failedConnection('test-only-upstream-error'),
        ]);

        $response = $this->getJson(self::ENDPOINT)
            ->assertOk()->assertJsonPath('status', 'unavailable')->assertJsonMissingPath('totals');
        $this->assertStringNotContainsString('test-only', $response->getContent());
    }

    private function authenticate(): void
    {
        Sanctum::actingAs(new Admin(['is_active' => true]));
    }

    private function configureKey(): void
    {
        $key = openssl_pkey_new(['private_key_bits' => 2048, 'private_key_type' => OPENSSL_KEYTYPE_RSA]);
        $this->assertNotFalse($key);
        $this->assertTrue(openssl_pkey_export($key, $pem));
        $this->credentialsPath = tempnam(sys_get_temp_dir(), 'edicodes-search-');
        file_put_contents($this->credentialsPath, json_encode([
            'type' => 'service_account',
            'client_email' => 'example@analytics.iam.gserviceaccount.com',
            'private_key' => $pem,
            'token_uri' => 'https://ignored.example/token',
        ], JSON_THROW_ON_ERROR));
        config([
            'search_console.property' => 'sc-domain:edrisranjbar.ir',
            'search_console.credentials_path' => $this->credentialsPath,
        ]);
    }
}

<?php

namespace App\Services;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Pool;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use JsonException;
use RuntimeException;

class SearchConsoleAnalytics
{
    private const TIMEZONE = 'America/Los_Angeles';

    private const TOKEN_URL = 'https://oauth2.googleapis.com/token';

    private const SCOPE = 'https://www.googleapis.com/auth/webmasters.readonly';

    public function forPeriod(string $period): array
    {
        $property = trim((string) config('search_console.property'));
        $path = trim((string) config('search_console.credentials_path'));
        $days = match ($period) {
            'today' => 1,
            'month' => 30,
            'year' => 365,
            default => 7,
        };

        // Search Console day boundaries are Pacific, independently of the Laravel timezone.
        $end = now(self::TIMEZONE);
        $range = ['start' => $end->copy()->subDays($days - 1)->toDateString(), 'end' => $end->toDateString()];
        $metadata = [
            'property' => $property ?: null,
            'timezone' => self::TIMEZONE,
            'dataState' => 'final',
            'period' => $range,
        ];

        if ($property === '' || $path === '') {
            return ['status' => 'not_configured', ...$metadata];
        }

        // Include credential path and property in the namespace so switching either cannot mix data.
        $identity = hash('sha256', $property."\n".$path);
        $cacheKey = 'search-console:v1:'.$identity.':'.$range['start'].':'.$range['end'];

        try {
            return Cache::remember($cacheKey, now()->addMinutes(15), function () use ($path, $property, $range, $metadata) {
                try {
                    return ['status' => 'ready', ...$metadata, ...$this->fetch($property, $range, $this->accessToken($path))];
                } catch (ConnectionException|RuntimeException|JsonException $exception) {
                    // Do not log request/response bodies, credential contents, tokens, or request exceptions.
                    $reason = $exception instanceof ConnectionException ? 'connection' : 'credentials_or_upstream';
                    Log::warning('Search Console analytics unavailable', ['reason' => $reason]);
                    throw $exception;
                }
            });
        } catch (ConnectionException|RuntimeException|JsonException) {
            return ['status' => 'unavailable', ...$metadata];
        }
    }

    private function accessToken(string $path): string
    {
        if (! is_file($path) || ! is_readable($path)) {
            throw new RuntimeException('Search Console credentials unavailable.');
        }

        $contents = @file_get_contents($path, false, null, 0, 65537);
        if (! is_string($contents) || strlen($contents) > 65536) {
            throw new RuntimeException('Search Console credentials unreadable or oversized.');
        }

        $credentials = json_decode($contents, true, 16, JSON_THROW_ON_ERROR);
        if (($credentials['type'] ?? null) !== 'service_account'
            || ! is_string($credentials['client_email'] ?? null)
            || ! filter_var($credentials['client_email'], FILTER_VALIDATE_EMAIL)
            || ! is_string($credentials['private_key'] ?? null)) {
            throw new RuntimeException('Invalid Search Console credentials.');
        }

        $key = openssl_pkey_get_private($credentials['private_key']);
        if ($key === false) {
            throw new RuntimeException('Invalid Search Console key.');
        }

        $now = now()->timestamp;
        $header = $this->base64Url(json_encode(['alg' => 'RS256', 'typ' => 'JWT'], JSON_THROW_ON_ERROR));
        $claims = $this->base64Url(json_encode([
            'iss' => $credentials['client_email'],
            'scope' => self::SCOPE,
            'aud' => self::TOKEN_URL,
            'iat' => $now,
            'exp' => $now + 300,
        ], JSON_THROW_ON_ERROR));
        $unsigned = $header.'.'.$claims;
        if (! openssl_sign($unsigned, $signature, $key, OPENSSL_ALGO_SHA256)) {
            throw new RuntimeException('Could not sign Search Console assertion.');
        }

        $response = Http::asForm()->acceptJson()
            ->withoutRedirecting()->connectTimeout(2)->timeout(5)
            ->post(self::TOKEN_URL, [
                'grant_type' => 'urn:ietf:params:oauth:grant-type:jwt-bearer',
                'assertion' => $unsigned.'.'.$this->base64Url($signature),
            ]);

        $token = $response->successful() ? $response->json('access_token') : null;
        if (! is_string($token) || $token === '') {
            throw new RuntimeException('Search Console authentication failed.');
        }

        return $token;
    }

    private function fetch(string $property, array $range, string $token): array
    {
        $url = 'https://www.googleapis.com/webmasters/v3/sites/'.rawurlencode($property).'/searchAnalytics/query';
        $base = [
            'startDate' => $range['start'],
            'endDate' => $range['end'],
            'type' => 'web',
            'dataState' => 'final',
        ];
        $queries = [
            'totals' => ['rowLimit' => 1],
            'daily' => ['dimensions' => ['date'], 'rowLimit' => 366],
            'topQueries' => ['dimensions' => ['query'], 'rowLimit' => 10],
            'topPages' => ['dimensions' => ['page'], 'rowLimit' => 10],
        ];
        $results = Http::pool(function (Pool $pool) use ($queries, $url, $base, $token): array {
            $requests = [];
            foreach ($queries as $name => $body) {
                $requests[] = $pool->as($name)->acceptJson()->withToken($token)
                    ->withoutRedirecting()->connectTimeout(2)->timeout(6)
                    ->post($url, [...$base, ...$body]);
            }

            return $requests;
        });

        $rows = [];
        foreach ($queries as $name => $_) {
            $response = $results[$name] ?? null;
            if ($response instanceof ConnectionException) {
                throw $response;
            }
            if (! ($response instanceof Response) || ! $response->successful() || ! is_array($response->json())) {
                throw new RuntimeException('Search Console analytics request failed.');
            }

            // Google may omit rows for a valid range with no finalized data.
            $rows[$name] = $response->json('rows') ?? [];
            if (! is_array($rows[$name])) {
                throw new RuntimeException('Invalid Search Console response.');
            }
        }

        $totals = $rows['totals'][0] ?? [];
        if (! is_array($totals)) {
            throw new RuntimeException('Invalid Search Console totals.');
        }

        return [
            'totals' => $this->metrics($totals),
            'daily' => $this->dimensionRows($rows['daily'], 'date'),
            'topQueries' => $this->dimensionRows($rows['topQueries'], 'query'),
            'topPages' => $this->dimensionRows($rows['topPages'], 'page'),
        ];
    }

    private function dimensionRows(array $rows, string $dimension): array
    {
        $result = [];
        foreach ($rows as $row) {
            if (is_array($row) && is_string($row['keys'][0] ?? null)) {
                $result[] = [$dimension => $row['keys'][0], ...$this->metrics($row)];
            }
        }

        return $result;
    }

    private function metrics(array $row): array
    {
        return [
            'clicks' => (int) ($row['clicks'] ?? 0),
            'impressions' => (int) ($row['impressions'] ?? 0),
            'ctr' => (float) ($row['ctr'] ?? 0),
            'position' => isset($row['position']) ? (float) $row['position'] : null,
        ];
    }

    private function base64Url(string $value): string
    {
        return rtrim(strtr(base64_encode($value), '+/', '-_'), '=');
    }
}

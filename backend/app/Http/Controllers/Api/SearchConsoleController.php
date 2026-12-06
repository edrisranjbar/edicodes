<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Admin;
use App\Services\SearchConsoleAnalytics;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SearchConsoleController extends Controller
{
    public function __invoke(Request $request, SearchConsoleAnalytics $analytics): JsonResponse
    {
        $admin = $request->user();
        abort_unless($admin instanceof Admin && $admin->is_active, 403);

        $data = $request->validate(['period' => 'sometimes|required|in:today,week,month,year']);

        return response()->json($analytics->forPeriod($data['period'] ?? 'week'))
            ->header('Cache-Control', 'private, no-store');
    }
}

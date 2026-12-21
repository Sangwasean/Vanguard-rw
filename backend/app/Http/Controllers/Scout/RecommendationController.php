<?php

namespace App\Http\Controllers\Scout;

use App\Http\Controllers\Controller;
use App\Services\Recommendations\TalentRecommendations;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Athletes recommended to a scout, each with the reasons behind it. */
class RecommendationController extends Controller
{
    public function __invoke(Request $request, TalentRecommendations $recommendations): JsonResponse
    {
        abort_unless($request->user()->canViewTalent(), 403, 'Recommendations are for approved scouts, coaches and clubs.');

        return response()->json(['data' => $recommendations->for($request->user())])->header('Cache-Control', 'private, no-store');
    }
}

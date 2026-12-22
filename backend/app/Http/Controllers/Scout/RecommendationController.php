<?php

namespace App\Http\Controllers\Scout;

use App\Http\Controllers\Controller;
use App\Http\Requests\SaveAthleteDraftRequest;
use App\Services\Recommendations\TalentRecommendations;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** Athletes recommended to a scout, each with the reasons behind it. */
class RecommendationController extends Controller
{
    public function __invoke(Request $request, TalentRecommendations $recommendations): JsonResponse
    {
        abort_unless($request->user()->canViewTalent(), 403, 'Recommendations are for approved scouts, coaches and clubs.');

        $filters = $request->validate([
            'sport' => ['nullable', 'required_with:min_appearances,min_save_percentage', Rule::in($request->filled('min_save_percentage') ? ['SOCCER', 'HANDBALL'] : array_keys(SaveAthleteDraftRequest::POSITIONS))],
            'positions' => ['sometimes', 'array', 'max:12'],
            'positions.*' => ['string', 'max:20'],
            'age_min' => ['nullable', 'integer', 'between:8,99'],
            'age_max' => ['nullable', 'integer', 'between:8,99', Rule::when($request->filled('age_min'), ['gte:age_min'])],
            'district' => ['nullable', 'string', 'max:80'],
            'verified' => ['nullable', 'boolean'],
            'min_appearances' => ['nullable', 'integer', 'between:1,100'],
            'min_save_percentage' => ['nullable', 'numeric', 'between:0,100'],
        ]);

        return response()->json(['data' => $recommendations->for($request->user(), array_filter($filters, fn ($value) => $value !== null))])
            ->header('Cache-Control', 'private, no-store');
    }
}

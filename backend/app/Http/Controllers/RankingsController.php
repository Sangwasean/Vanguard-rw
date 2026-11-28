<?php

namespace App\Http\Controllers;

use App\Http\Requests\RankingsRequest;
use App\Http\Resources\AthleteProfileResource;
use App\Services\Rankings\RankingService;
use App\Services\Rankings\SportStatistics;
use Illuminate\Http\JsonResponse;

class RankingsController extends Controller
{
    public function __construct(
        private readonly RankingService $rankingService,
    ) {}

    /**
     * The ranked table for one sport, season and optional age group, gender and district.
     */
    public function index(RankingsRequest $request): JsonResponse
    {
        $filters = $request->validated();
        $sport = $filters['sport'];
        $season = $filters['season'] ?? RankingService::currentSeason();
        $definition = SportStatistics::for($sport);

        $ranked = $this->rankingService->rank($sport, $season, [
            'ageGroup' => $filters['age_group'] ?? null,
            'gender' => $filters['gender'] ?? null,
            'district' => $filters['district'] ?? null,
        ]);

        $rows = $ranked->take($filters['limit'] ?? 50)->map(fn (array $entry): array => [
            'rank' => $entry['rank'],
            'rating' => (float) $entry['line']->rating,
            'season' => $entry['line']->season,
            'ageGroup' => RankingService::ageGroupFor($entry['line']->athleteProfile->age()),
            'metrics' => (object) $entry['line']->metrics,
            'organization' => $entry['line']->organization
                ? ['slug' => $entry['line']->organization->slug, 'name' => $entry['line']->organization->name]
                : null,
            'athlete' => (new AthleteProfileResource($entry['line']->athleteProfile))->resolve($request),
        ])->values();

        return response()->json([
            'data' => $rows,
            'meta' => [
                'sport' => $sport,
                'season' => $season,
                'ageGroup' => $filters['age_group'] ?? null,
                'total' => $ranked->count(),
                'ratingLabel' => $definition['ratingLabel'],
                'higherIsBetter' => $definition['higherIsBetter'],
                'explanation' => $definition['explanation'],
            ],
        ])->header('Cache-Control', 'private, no-store');
    }

    /**
     * What is recorded for each sport, how ratings are worked out, and the age groups. Public reference data.
     */
    public function metrics(): JsonResponse
    {
        return response()->json([
            'data' => [
                'sports' => SportStatistics::definitions(),
                'ageGroups' => array_keys(RankingService::AGE_GROUPS),
                'currentSeason' => RankingService::currentSeason(),
            ],
        ]);
    }
}

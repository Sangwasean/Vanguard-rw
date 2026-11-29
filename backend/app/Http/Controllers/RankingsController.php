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
     * One ranked table at a time, chosen by age group and category, with a summary of every table available.
     *
     * Ranks are worked out across the whole age group and category (within a district when one is chosen). Name
     * search, club and "verified only" then narrow which rows are listed without changing anyone's rank, and the
     * listed rows are paginated.
     */
    public function index(RankingsRequest $request): JsonResponse
    {
        $filters = $request->validated();
        $sport = $filters['sport'];
        $season = $filters['season'] ?? RankingService::currentSeason();
        $definition = SportStatistics::for($sport);
        $perPage = (int) ($filters['per_page'] ?? 10);

        $groups = $this->rankingService->rankedGroups($sport, $season, [
            'district' => $filters['district'] ?? null,
        ]);

        $selected = $groups->first(fn (array $group): bool => (! isset($filters['age_group']) || $group['ageGroup'] === $filters['age_group'])
            && (! isset($filters['gender']) || $group['gender'] === $filters['gender']));

        $entries = collect($selected['entries'] ?? []);
        $clubs = $entries->map(fn (array $entry) => $entry['line']->organization)
            ->filter()
            ->unique('id')
            ->sortBy('name')
            ->map(fn ($organization): array => ['slug' => $organization->slug, 'name' => $organization->name])
            ->values();

        $search = mb_strtolower(trim((string) ($filters['q'] ?? '')));
        $listed = $entries
            ->when($search !== '', fn ($rows) => $rows->filter(function (array $entry) use ($search): bool {
                $athlete = $entry['line']->athleteProfile;
                $haystack = $athlete->isMinor() ? $athlete->first_name : "{$athlete->first_name} {$athlete->last_name}";

                return str_contains(mb_strtolower($haystack), $search);
            }))
            ->when($filters['club'] ?? null, fn ($rows, string $club) => $rows->filter(fn (array $entry): bool => $entry['line']->organization?->slug === $club))
            ->when($request->boolean('verified'), fn ($rows) => $rows->filter(fn (array $entry): bool => $entry['line']->athleteProfile->isVerified()))
            ->values();

        $lastPage = max(1, (int) ceil($listed->count() / $perPage));
        $page = min(max(1, (int) ($filters['page'] ?? 1)), $lastPage);

        $rows = $listed->forPage($page, $perPage)->map(fn (array $entry): array => [
            'rank' => $entry['rank'],
            'rating' => (float) $entry['line']->rating,
            'season' => $entry['line']->season,
            'ageGroup' => $selected['ageGroup'],
            'metrics' => (object) $entry['line']->metrics,
            'organization' => $entry['line']->organization
                ? ['slug' => $entry['line']->organization->slug, 'name' => $entry['line']->organization->name]
                : null,
            'athlete' => (new AthleteProfileResource($entry['line']->athleteProfile))->resolve($request),
        ])->values();

        return response()->json([
            'data' => $rows,
            'groups' => $groups->map(fn (array $group): array => [
                'ageGroup' => $group['ageGroup'],
                'gender' => $group['gender'],
                'total' => $group['entries']->count(),
            ])->values(),
            'clubs' => $clubs,
            'meta' => [
                'sport' => $sport,
                'season' => $season,
                'ageGroup' => $selected['ageGroup'] ?? null,
                'gender' => $selected['gender'] ?? null,
                'district' => $filters['district'] ?? null,
                'scope' => isset($filters['district']) ? 'district' : 'national',
                'groupTotal' => $entries->count(),
                'total' => $listed->count(),
                'page' => $page,
                'perPage' => $perPage,
                'lastPage' => $lastPage,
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

<?php

namespace App\Http\Controllers;

use App\Http\Requests\DiscoverAthletesRequest;
use App\Http\Resources\AthleteProfileResource;
use App\Models\AthleteProfile;
use App\Models\AthleteStatLine;
use App\Services\Athletes\AthleteSearch;
use App\Services\Rankings\RankingService;
use App\Services\Rankings\SportStatistics;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class DiscoverAthletesController extends Controller
{
    public function __construct(
        private readonly RankingService $rankingService,
    ) {}

    /**
     * Search published athlete portfolios. Verified athletes come first, then the youngest.
     */
    public function __invoke(DiscoverAthletesRequest $request): AnonymousResourceCollection
    {
        $filters = $request->validated();
        $athletes = AthleteSearch::query($filters)
            ->with(['sports', 'milestones'])
            ->when(($filters['sort'] ?? null) === 'rating' && ($filters['sport'] ?? null), fn (Builder $query) => $this->orderByRating($query, $filters['sport']))
            ->orderByRaw('verified_at is null')
            ->orderByDesc('date_of_birth')
            ->orderBy('id')
            ->paginate($filters['per_page'] ?? 24)
            ->withQueryString();

        $bestRanks = $this->rankingService->bestRanksFor($athletes->getCollection());
        $athletes->getCollection()->each(fn (AthleteProfile $athlete) => $athlete->setAttribute('best_rank', $bestRanks[$athlete->id] ?? null));

        return AthleteProfileResource::collection($athletes);
    }

    /**
     * Best-rated first for the chosen sport, using each athlete's latest qualified season. Unrated athletes go last.
     *
     * @param  Builder<AthleteProfile>  $query
     */
    private function orderByRating(Builder $query, string $sport): void
    {
        $rating = AthleteStatLine::query()
            ->select('rating')
            ->whereColumn('athlete_stat_lines.athlete_profile_id', 'athlete_profiles.id')
            ->where('sport', $sport)
            ->countsForRankings()
            ->where('qualified', true)
            ->orderByDesc('season')
            ->limit(1);
        $direction = SportStatistics::for($sport)['higherIsBetter'] ? 'desc' : 'asc';

        $query->orderByRaw("({$rating->toSql()}) is null", $rating->getBindings())
            ->orderByRaw("({$rating->toSql()}) {$direction}", $rating->getBindings());
    }
}

<?php

namespace App\Http\Controllers;

use App\Http\Requests\DiscoverAthletesRequest;
use App\Http\Resources\AthleteProfileResource;
use App\Models\AthleteProfile;
use App\Models\AthleteStatLine;
use App\Services\Rankings\RankingService;
use App\Services\Rankings\SportStatistics;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Carbon;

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
        $today = Carbon::today(AthleteProfile::TIMEZONE);
        $positions = $filters['positions'] ?? [];

        $athletes = AthleteProfile::query()
            ->published()
            ->with(['sports', 'milestones'])
            ->when($filters['q'] ?? null, function (Builder $query, string $search) use ($today): void {
                $query->where(function (Builder $query) use ($search, $today): void {
                    $query->whereLike('first_name', "%{$search}%")
                        ->orWhere(function (Builder $query) use ($search, $today): void {
                            $query->whereLike('last_name', "%{$search}%")
                                ->whereDate('date_of_birth', '<=', $today->copy()->subYears(18));
                        });
                });
            })
            ->when(($filters['sport'] ?? null) || $positions, function (Builder $query) use ($filters, $positions): void {
                $query->whereHas('sports', function (Builder $query) use ($filters, $positions): void {
                    $query->when($filters['sport'] ?? null, fn (Builder $query, string $sport) => $query->where('sport', $sport))
                        ->when($positions, fn (Builder $query) => $query->whereIn('position', $positions));
                });
            })
            ->when($filters['province'] ?? null, fn (Builder $query, string $province) => $query->where('province', $province))
            ->when($filters['district'] ?? null, fn (Builder $query, string $district) => $query->where('district', $district))
            ->when($filters['sector'] ?? null, fn (Builder $query, string $sector) => $query->where('sector', $sector))
            ->when(isset($filters['age_min']), fn (Builder $query) => $query->whereDate('date_of_birth', '<=', $today->copy()->subYears($filters['age_min'])))
            ->when(isset($filters['age_max']), fn (Builder $query) => $query->whereDate('date_of_birth', '>', $today->copy()->subYears($filters['age_max'] + 1)))
            ->when($request->boolean('verified'), fn (Builder $query) => $query->whereNotNull('verified_at'))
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

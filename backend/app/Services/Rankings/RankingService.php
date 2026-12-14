<?php

namespace App\Services\Rankings;

use App\Models\AthleteProfile;
use App\Models\AthleteStatLine;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

/**
 * Ranks published athletes within a sport, season, age group and (optionally) gender, using only registrar-recorded
 * statistics that reach the sport's minimum sample. Equal ratings share a rank (1, 2, 2, 4).
 *
 * @phpstan-type RankedLine array{line: AthleteStatLine, rank: int}
 * @phpstan-type RankSummary array{rank: int, total: int, sport: string, season: string, ageGroup: string, gender: string, rating: float}
 */
class RankingService
{
    /**
     * Age groups by age on today's date in Kigali, as [youngest, oldest] inclusive.
     */
    public const AGE_GROUPS = [
        'U12' => [0, 11],
        'U14' => [12, 13],
        'U16' => [14, 15],
        'U18' => [16, 17],
        'U21' => [18, 20],
        '21+' => [21, 25],
    ];

    /** @var array<string, Collection<int, RankedLine>> */
    private array $groupCache = [];

    public static function currentSeason(): string
    {
        return (string) Carbon::today(AthleteProfile::TIMEZONE)->year;
    }

    public static function ageGroupFor(int $age): string
    {
        foreach (self::AGE_GROUPS as $group => [$youngest, $oldest]) {
            if ($age >= $youngest && $age <= $oldest) {
                return $group;
            }
        }

        return '21+';
    }

    /**
     * The ranked table for one sport and season, narrowed by the optional filters.
     *
     * @param  array{ageGroup?: string|null, gender?: string|null, district?: string|null}  $filters
     * @return Collection<int, RankedLine>
     */
    public function rank(string $sport, string $season, array $filters = []): Collection
    {
        $higherIsBetter = SportStatistics::for($sport)['higherIsBetter'];

        $lines = AthleteStatLine::query()
            ->where('sport', $sport)
            // Soccer and basketball rankings use finalized game boards. Older seeded/manual
            // lines remain available in athlete history but do not affect these ranking tables.
            ->when(in_array($sport, ['SOCCER', 'BASKETBALL'], true), fn (Builder $query) => $query->where('source', 'GAME'))
            ->where('season', $season)
            ->where('qualified', true)
            ->whereNotNull('rating')
            ->whereHas('athleteProfile', function (Builder $query) use ($filters): void {
                $query->published();
                $this->applyAgeGroup($query, $filters['ageGroup'] ?? null);
                $query->when($filters['gender'] ?? null, fn (Builder $query, string $gender) => $query->where('gender', $gender))
                    ->when($filters['district'] ?? null, fn (Builder $query, string $district) => $query->where('district', $district));
            })
            ->with(['athleteProfile.sports', 'athleteProfile.milestones', 'organization'])
            ->orderBy('rating', $higherIsBetter ? 'desc' : 'asc')
            ->orderBy('id')
            ->get();

        return $this->assignRanks($lines);
    }

    /**
     * Separate ranked tables for every age group and category (gender) present in the results, youngest first and
     * girls before boys within an age group. Ranks restart at 1 in each table, so athletes are only ever compared
     * with others of the same age group and category, matching the rank badge shown on their profile.
     *
     * @param  array{ageGroup?: string|null, gender?: string|null, district?: string|null}  $filters
     * @return Collection<int, array{ageGroup: string, gender: string, entries: Collection<int, RankedLine>}>
     */
    public function rankedGroups(string $sport, string $season, array $filters = []): Collection
    {
        $ageOrder = array_flip(array_keys(self::AGE_GROUPS));
        $genderOrder = ['FEMALE' => 0, 'MALE' => 1];

        return $this->rank($sport, $season, $filters)
            ->groupBy(fn (array $entry): string => self::ageGroupFor($entry['line']->athleteProfile->age()).'|'.$entry['line']->athleteProfile->gender)
            ->map(function (Collection $entries, string $key): array {
                [$ageGroup, $gender] = explode('|', $key);

                return [
                    'ageGroup' => $ageGroup,
                    'gender' => $gender,
                    'entries' => $this->assignRanks($entries->pluck('line')),
                ];
            })
            ->sortBy(fn (array $group): int => ($ageOrder[$group['ageGroup']] ?? 99) * 10 + ($genderOrder[$group['gender']] ?? 9))
            ->values();
    }

    /**
     * Each athlete's best national rank (within their own age group and gender), using their latest qualified season
     * per sport. Athletes without a rank map to null.
     *
     * @param  Collection<int, AthleteProfile>  $athletes
     * @return array<int, RankSummary|null>
     */
    public function bestRanksFor(Collection $athletes): array
    {
        $published = $athletes->filter(fn (AthleteProfile $athlete): bool => $athlete->isPublished());
        $best = $athletes->mapWithKeys(fn (AthleteProfile $athlete): array => [$athlete->id => null])->all();

        if ($published->isEmpty()) {
            return $best;
        }

        $latestLines = AthleteStatLine::query()
            ->whereIn('athlete_profile_id', $published->pluck('id'))
            ->where('qualified', true)
            ->whereNotNull('rating')
            ->orderByDesc('season')
            ->get()
            ->unique(fn (AthleteStatLine $line): string => "{$line->athlete_profile_id}|{$line->sport}");

        foreach ($latestLines as $line) {
            $athlete = $published->firstWhere('id', $line->athlete_profile_id);
            $summary = $this->summaryFor($athlete, $line);

            if ($summary && $this->isBetter($summary, $best[$athlete->id])) {
                $best[$athlete->id] = $summary;
            }
        }

        return $best;
    }

    /**
     * The athlete's rank for one recorded line, or null when the line does not count for rankings.
     *
     * @return RankSummary|null
     */
    public function summaryFor(AthleteProfile $athlete, AthleteStatLine $line): ?array
    {
        if (! $line->qualified || $line->rating === null || ! $athlete->isPublished()) {
            return null;
        }

        $ageGroup = self::ageGroupFor($athlete->age());
        $table = $this->nationalTable($line->sport, $line->season, $ageGroup, $athlete->gender);
        $entry = $table->first(fn (array $ranked): bool => $ranked['line']->id === $line->id);

        if (! $entry) {
            return null;
        }

        return [
            'rank' => $entry['rank'],
            'total' => $table->count(),
            'sport' => $line->sport,
            'season' => $line->season,
            'ageGroup' => $ageGroup,
            'gender' => $athlete->gender,
            'rating' => (float) $line->rating,
        ];
    }

    /**
     * @return Collection<int, RankedLine>
     */
    private function nationalTable(string $sport, string $season, string $ageGroup, string $gender): Collection
    {
        return $this->groupCache["{$sport}|{$season}|{$ageGroup}|{$gender}"] ??= $this->rank($sport, $season, [
            'ageGroup' => $ageGroup,
            'gender' => $gender,
        ]);
    }

    /**
     * @param  Collection<int, AthleteStatLine>  $lines  already ordered best first
     * @return Collection<int, RankedLine>
     */
    private function assignRanks(Collection $lines): Collection
    {
        $rank = 0;
        $previousRating = null;

        return $lines->values()->map(function (AthleteStatLine $line, int $index) use (&$rank, &$previousRating): array {
            if ($previousRating === null || (float) $line->rating !== $previousRating) {
                $rank = $index + 1;
                $previousRating = (float) $line->rating;
            }

            return ['line' => $line, 'rank' => $rank];
        });
    }

    /**
     * @param  Builder<AthleteProfile>  $query
     */
    private function applyAgeGroup(Builder $query, ?string $ageGroup): void
    {
        if (! $ageGroup || ! isset(self::AGE_GROUPS[$ageGroup])) {
            return;
        }

        [$youngest, $oldest] = self::AGE_GROUPS[$ageGroup];
        $today = Carbon::today(AthleteProfile::TIMEZONE);

        $query->whereDate('date_of_birth', '<=', $today->copy()->subYears($youngest))
            ->whereDate('date_of_birth', '>', $today->copy()->subYears($oldest + 1));
    }

    /**
     * @param  RankSummary  $candidate
     * @param  RankSummary|null  $current
     */
    private function isBetter(array $candidate, ?array $current): bool
    {
        if ($current === null) {
            return true;
        }

        return $candidate['rank'] < $current['rank']
            || ($candidate['rank'] === $current['rank'] && $candidate['rank'] / $candidate['total'] < $current['rank'] / $current['total']);
    }
}

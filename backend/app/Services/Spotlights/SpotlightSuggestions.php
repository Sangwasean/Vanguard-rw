<?php

namespace App\Services\Spotlights;

use App\Enums\SpotlightCategory;
use App\Http\Resources\Scout\AthleteSummary;
use App\Models\AthleteProfile;
use App\Models\Event;
use App\Models\Organization;
use App\Models\Spotlight;
use App\Services\GameBoards\GameLog;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Suggests athletes for a spotlight category from finalized match game boards, with the reason and the numbers
 * behind each suggestion. An administrator still decides who is featured.
 */
class SpotlightSuggestions
{
    public const LIMIT = 10;

    /** Rising stars are this age or younger. */
    public const RISING_STAR_MAX_AGE = 16;

    /** Hidden gems average at least this rating. */
    public const HIDDEN_GEM_MIN_RATING = 6.5;

    /**
     * Pass an athlete id to score only that athlete.
     *
     * @return array{periodStart: string, periodEnd: string, suggestions: list<array{athlete: array<string, mixed>, headline: string, reason: string, stats: array<string, int|float>, alreadyFeatured: bool}>}
     */
    public function for(SpotlightCategory $category, string $sport, ?CarbonImmutable $end = null, ?int $athleteId = null): array
    {
        $end = ($end ?? CarbonImmutable::today(AthleteProfile::TIMEZONE))->endOfDay();
        $start = $end->subDays($category->days() - 1)->startOfDay();
        $period = ['periodStart' => $start->toDateString(), 'periodEnd' => $end->toDateString()];

        if (! $category->appliesTo($sport)) {
            return [...$period, 'suggestions' => []];
        }
        if ($category === SpotlightCategory::TeamOfTheWeek) {
            return [...$period, 'suggestions' => $this->teams($sport, $start, $end)];
        }

        $games = GameLog::games($sport, $athleteId === null ? null : [$athleteId], $start, $end)->groupBy('athleteId');
        $before = $category === SpotlightCategory::MostImproved
            ? GameLog::games($sport, $games->keys()->all(), $start->subDays($category->days()), $start->subSecond())->groupBy('athleteId')
            : collect();

        $athletes = AthleteProfile::query()->published()->whereIn('id', $games->keys())->with('sports')->get()->keyBy('id');
        $shortlisted = $category === SpotlightCategory::HiddenGem
            ? DB::table('shortlist_entries')->whereIn('athlete_profile_id', $athletes->keys())->groupBy('athlete_profile_id')->pluck(DB::raw('count(*)'), 'athlete_profile_id')
            : collect();
        $scoutViews = $category === SpotlightCategory::HiddenGem
            ? DB::table('profile_views')->whereIn('athlete_profile_id', $athletes->keys())
                ->whereBetween('viewed_on', [$end->subDays(29)->toDateString(), $end->toDateString()])
                ->groupBy('athlete_profile_id')->pluck(DB::raw('count(distinct viewer_id)'), 'athlete_profile_id')
            : collect();
        $featured = Spotlight::query()->where('category', $category)->whereDate('period_start', $start)->pluck('athlete_profile_id')->all();

        $suggestions = $games
            ->filter(fn (Collection $played, int $id): bool => $athletes->has($id))
            ->map(fn (Collection $played, int $id): ?array => $this->score(
                $category, $sport, $athletes[$id], $played, $before->get($id, collect()), (int) ($shortlisted[$id] ?? 0), (int) ($scoutViews[$id] ?? 0),
            ))
            ->filter()
            ->sortByDesc('score');

        if ($category === SpotlightCategory::HiddenGem && $athleteId === null) {
            $districtRanks = [];
            $suggestions = $suggestions->sortBy(function (array $suggestion, int $id) use ($athletes, &$districtRanks): int {
                $district = $athletes[$id]->district ?? '';
                $districtRanks[$district] = ($districtRanks[$district] ?? 0) + 1;

                return $districtRanks[$district];
            });
        }

        $suggestions = $suggestions
            ->take(self::LIMIT)
            ->map(fn (array $suggestion, int $id): array => [
                'athlete' => AthleteSummary::of($athletes[$id]),
                'headline' => $suggestion['headline'],
                'reason' => $suggestion['reason'],
                'stats' => $suggestion['stats'],
                'alreadyFeatured' => in_array($id, $featured, false),
            ])
            ->values()
            ->all();

        return [...$period, 'suggestions' => $suggestions];
    }

    private function teams(string $sport, CarbonImmutable $start, CarbonImmutable $end): array
    {
        $matches = Event::query()->publicMatches()->where('sport', $sport)
            ->whereBetween('starts_at', [$start, $end])->whereNotNull('organization_id')->whereNotNull('opponent_organization_id')
            ->whereHas('gameBoard', fn ($query) => $query->final())->with('gameBoard')->get();
        $records = [];
        foreach ($matches as $match) {
            $board = $match->gameBoard;
            foreach ([[$match->organization_id, $board->home_score, $board->away_score],
                [$match->opponent_organization_id, $board->away_score, $board->home_score]] as [$id, $scored, $allowed]) {
                $records[$id] ??= ['games' => 0, 'wins' => 0, 'draws' => 0, 'difference' => 0];
                $records[$id]['games']++;
                $records[$id]['wins'] += (int) ($scored > $allowed);
                $records[$id]['draws'] += (int) ($scored === $allowed);
                $records[$id]['difference'] += $scored - $allowed;
            }
        }
        $teams = Organization::query()->whereKey(array_keys($records))->get()->keyBy('id');
        $featured = Spotlight::query()->where('category', SpotlightCategory::TeamOfTheWeek)
            ->where('sport', $sport)->whereDate('period_start', $start)->pluck('organization_id');

        return collect($records)->filter(fn (array $record): bool => $record['wins'] > 0)
            ->sortBy([['wins', 'desc'], ['difference', 'desc']])->take(self::LIMIT)
            ->map(fn (array $record, int $id): array => [
                'team' => ['id' => (string) $id, 'name' => $teams[$id]->name, 'slug' => $teams[$id]->slug, 'district' => $teams[$id]->district],
                'headline' => 'Team of the week',
                'reason' => "Won {$record['wins']} of {$record['games']} finalized matches this week.",
                'stats' => $record,
                'alreadyFeatured' => $featured->contains($id),
            ])->values()->all();
    }

    /**
     * The athlete's score for the category, or null when they do not qualify.
     *
     * @param  Collection<int, array{stats: array<string, mixed>}>  $played
     * @param  Collection<int, array{stats: array<string, mixed>}>  $before
     * @return array{score: float, headline: string, reason: string, stats: array<string, int|float>}|null
     */
    private function score(SpotlightCategory $category, string $sport, AthleteProfile $athlete, Collection $played, Collection $before, int $shortlisted, int $scoutViews): ?array
    {
        $count = $played->count();
        $rating = $this->averageRating($played);
        $sum = fn (string $key): int => (int) $played->sum(fn (array $game): int => (int) ($game['stats'][$key] ?? 0));
        $matches = $count === 1 ? '1 match' : "{$count} matches";
        $base = ['games' => $count, 'averageRating' => $rating];

        return match ($category) {
            SpotlightCategory::TeamOfTheWeek => null,
            SpotlightCategory::PlayerOfTheWeek => $rating === null ? null
                : $this->result($rating, $category->label(), "Averaged a {$rating} match rating across {$matches} this week.", $base),
            SpotlightCategory::PlayerOfTheMonth => $rating === null || $count < 2 ? null
                : $this->result($rating, $category->label(), "Averaged a {$rating} match rating across {$matches} this month.", $base),
            SpotlightCategory::InForm => $this->inForm($played),
            SpotlightCategory::RisingStar => $rating === null || $count < 2 || $athlete->age() > self::RISING_STAR_MAX_AGE ? null
                : $this->result($rating, 'Rising star', "Aged {$athlete->age()} and averaging {$rating} across {$matches}.", $base),
            SpotlightCategory::MostImproved => $this->mostImproved($rating, $this->averageRating($before), $base),
            SpotlightCategory::TopGoalScorer => ($goals = $sum('goals')) === 0 ? null
                : $this->result($goals + ($rating ?? 0) / 100, 'Top goal scorer', "Scored {$goals} ".($goals === 1 ? 'goal' : 'goals')." in {$matches}.", [...$base, 'goals' => $goals]),
            SpotlightCategory::BestGoalkeeper => $this->goalkeeper($sport, $sum('saves'), $sum('clean_sheets'), $matches, $base),
            SpotlightCategory::TopBasketballPerformer => $this->basketball($played, $matches, $base),
            SpotlightCategory::HiddenGem => $rating === null || $count < 2 || $rating < self::HIDDEN_GEM_MIN_RATING ? null
                : $this->result($rating - $shortlisted / 2 - $scoutViews / 4, 'Hidden gem', "Averaging {$rating} across {$matches}. Suggestions favour athletes with less recent scouting attention.", $base),
        };
    }

    /** @param Collection<int, array{stats: array<string, mixed>}> $games */
    private function averageRating(Collection $games): ?float
    {
        $ratings = $games->pluck('stats.rating')->filter(fn ($rating): bool => $rating !== null);

        return $ratings->isEmpty() ? null : round($ratings->avg(), 1);
    }

    /** @param Collection<int, array{stats: array<string, mixed>}> $played */
    private function inForm(Collection $played): ?array
    {
        $last = $played->take(3);
        $rating = $this->averageRating($last);

        return $last->count() < 3 || $rating === null ? null
            : $this->result($rating, 'In form', "Averaged {$rating} over the last 3 matches.", ['games' => 3, 'averageRating' => $rating]);
    }

    /** @param array<string, int|float|null> $base */
    private function mostImproved(?float $now, ?float $before, array $base): ?array
    {
        if ($now === null || $before === null || $now <= $before) {
            return null;
        }
        $gain = round($now - $before, 1);

        return $this->result($gain, 'Most improved', "Match rating up {$gain}, from {$before} to {$now}.", [...$base, 'previousRating' => $before, 'improvement' => $gain]);
    }

    /** @param array<string, int|float|null> $base */
    private function goalkeeper(string $sport, int $saves, int $cleanSheets, string $matches, array $base): ?array
    {
        $score = $saves + ($sport === 'SOCCER' ? 3 * $cleanSheets : 0);
        if ($score === 0) {
            return null;
        }
        $sheets = $sport === 'SOCCER' && $cleanSheets > 0 ? " and kept {$cleanSheets} clean ".($cleanSheets === 1 ? 'sheet' : 'sheets') : '';

        return $this->result($score, 'Best goalkeeper', "Made {$saves} saves{$sheets} in {$matches}.", [...$base, 'saves' => $saves, 'cleanSheets' => $cleanSheets]);
    }

    /**
     * @param  Collection<int, array{stats: array<string, mixed>}>  $played
     * @param  array<string, int|float|null>  $base
     */
    private function basketball(Collection $played, string $matches, array $base): ?array
    {
        $per = fn (string $key): float => round($played->avg(fn (array $game): int => (int) ($game['stats'][$key] ?? 0)), 1);
        [$points, $rebounds, $assists] = [$per('points'), $per('rebounds'), $per('assists')];
        $score = $points + $rebounds + $assists + $per('steals') + $per('blocks');

        return $score <= 0 ? null : $this->result($score, 'Top basketball performer',
            "{$points} points, {$rebounds} rebounds and {$assists} assists per game over {$matches}.",
            [...$base, 'pointsPerGame' => $points, 'reboundsPerGame' => $rebounds, 'assistsPerGame' => $assists]);
    }

    /**
     * @param  array<string, int|float|null>  $stats
     * @return array{score: float, headline: string, reason: string, stats: array<string, int|float>}
     */
    private function result(float $score, string $headline, string $reason, array $stats): array
    {
        return ['score' => $score, 'headline' => $headline, 'reason' => $reason, 'stats' => array_filter($stats, fn ($value): bool => $value !== null)];
    }
}

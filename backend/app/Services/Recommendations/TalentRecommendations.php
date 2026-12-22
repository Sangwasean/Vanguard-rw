<?php

namespace App\Services\Recommendations;

use App\Enums\SpotlightCategory;
use App\Http\Resources\Scout\AthleteSummary;
use App\Models\AthleteProfile;
use App\Models\Event;
use App\Models\PlayerEvaluation;
use App\Models\RecruitmentCase;
use App\Models\SavedSearch;
use App\Models\Spotlight;
use App\Models\User;
use App\Services\Athletes\AthleteSearch;
use App\Services\GameBoards\GameBoardRules;
use App\Services\GameBoards\GameLog;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Rules-based talent recommendations: published athletes a scout has not shortlisted or added to their pipeline yet,
 * scored on plain signals, each shown to the scout as a reason. No black box: every point comes from a rule below.
 */
class TalentRecommendations
{
    public const LIMIT = 12;

    /** How many candidates are scored at most. */
    public const POOL = 300;

    public const FORM_GAMES = 5;

    /** Points for each signal. */
    public const SAVED_SEARCH_POINTS = 3;

    public const SIMILAR_POINTS_MAX = 3;

    public const FORM_POINTS_MAX = 3;

    public const VERIFIED_POINTS = 1;

    public const EVALUATION_POINTS = 1;

    /** Form and coach evaluations only count from these averages up. */
    public const MIN_FORM_RATING = 6.0;

    public const MIN_EVALUATION = 7.0;

    /**
     * @return list<array{athlete: array<string, mixed>, score: float, reasons: list<string>}>
     */
    public function for(User $user, array $filters = []): array
    {
        $known = DB::table('shortlist_entries')->where('user_id', $user->id)->pluck('athlete_profile_id')
            ->merge(DB::table('scout_shortlist_athletes')->join('scout_shortlists', 'scout_shortlists.id', '=', 'scout_shortlist_athletes.scout_shortlist_id')
                ->where('scout_shortlists.user_id', $user->id)->pluck('athlete_profile_id'))
            ->merge(RecruitmentCase::query()->where('user_id', $user->id)->pluck('athlete_profile_id'))
            ->unique()->values();
        $interests = AthleteProfile::query()->whereIn('id', $known)->with('sports')->get()
            ->map(fn (AthleteProfile $athlete) => $athlete->sports->first())
            ->filter()
            ->countBy(fn ($sport): string => $sport->sport.'|'.$sport->position);

        $searchMatches = collect();
        foreach ($user->savedSearches()->get() as $search) {
            /** @var SavedSearch $search */
            $search->matches()->whereNotIn('id', $known)->limit(self::POOL)->pluck('id')
                ->each(fn (int $id) => $searchMatches->put($id, $searchMatches->get($id, $search->name)));
        }

        $sports = $interests->keys()->map(fn (string $key): string => explode('|', $key)[0])
            ->merge($user->savedSearches()->get()->pluck('filters.sport')->filter())
            ->unique()->values();
        $hiddenGems = Spotlight::query()->published()->where('category', SpotlightCategory::HiddenGem)
            ->where('published_at', '>=', now()->subDays(30))->whereNotIn('athlete_profile_id', $known)
            ->when($filters['sport'] ?? null, fn ($query, $sport) => $query->where('sport', $sport))
            ->latest('published_at')->limit(100)->pluck('athlete_profile_id')->flip();

        $pool = AthleteSearch::query($filters)
            ->whereNotIn('id', $known)
            ->when($filters === [], fn ($query) => $query->where(fn ($query) => $query
                ->whereIn('id', $searchMatches->keys())
                ->orWhereIn('id', $hiddenGems->keys())
                ->orWhereHas('sports', fn ($sportsQuery) => $sportsQuery->when($sports->isNotEmpty(), fn ($inSports) => $inSports->whereIn('sport', $sports)))))
            ->with('sports')
            ->latest('published_at')
            ->limit(self::POOL)
            ->get();

        $sport = $filters['sport'] ?? null;
        $minimum = $filters['min_appearances'] ?? null;
        $minimumSavePercentage = $filters['min_save_percentage'] ?? null;
        $verifiedGames = $minimum !== null || $minimumSavePercentage !== null
            ? GameLog::games($sport, $pool->modelKeys())->filter(fn (array $game): bool => $game['entry']->event->isPublicMatch())
            : collect();
        $appearances = $verifiedGames->countBy('athleteId');
        $savePercentages = $minimumSavePercentage !== null ? $this->savePercentages($verifiedGames) : collect();
        $form = $this->form($pool, $sport);
        $evaluations = PlayerEvaluation::query()->where('shared_with_scouts', true)->whereIn('athlete_profile_id', $pool->modelKeys())
            ->orderBy('evaluated_on')->get()->keyBy('athlete_profile_id');

        return $pool
            ->filter(fn (AthleteProfile $athlete): bool => $minimum === null || $appearances->get($athlete->id, 0) >= $minimum)
            ->filter(fn (AthleteProfile $athlete): bool => $minimumSavePercentage === null
                || ($athlete->sports->contains(fn ($entry) => $entry->sport === $sport && $entry->position === 'GK')
                    && $savePercentages->has($athlete->id) && $savePercentages[$athlete->id] >= $minimumSavePercentage))
            ->map(function (AthleteProfile $athlete) use ($interests, $searchMatches, $form, $evaluations, $filters, $sport, $minimum, $appearances, $hiddenGems, $savePercentages): ?array {
                $score = 0.0;
                $reasons = [];
                $primary = $sport ? $athlete->sports->firstWhere('sport', $sport) : $athlete->sports->first();
                if ($filters !== []) {
                    $reasons[] = 'Matches your selected criteria';
                    if ($minimum !== null) {
                        $reasons[] = $appearances[$athlete->id]." verified appearances (minimum {$minimum})";
                    }
                    if ($savePercentages->has($athlete->id)) {
                        $reasons[] = round($savePercentages[$athlete->id], 1).'% saves on finalized boards with reconciled keeper totals';
                    }
                }

                if ($searchMatches->has($athlete->id)) {
                    $score += self::SAVED_SEARCH_POINTS;
                    $reasons[] = "Matches your saved search “{$searchMatches[$athlete->id]}”";
                }
                if ($hiddenGems->has($athlete->id)) {
                    $score += 3;
                    $reasons[] = 'Recently featured as a Hidden Gem';
                }
                $similar = $primary ? (int) $interests->get($primary->sport.'|'.$primary->position, 0) : 0;
                if ($similar > 0) {
                    $score += min(self::SIMILAR_POINTS_MAX, $similar);
                    $reasons[] = "Plays {$primary->position} in ".ucfirst(strtolower($primary->sport)).', like '
                        .($similar === 1 ? '1 player' : "{$similar} players").' you are following';
                }
                $rating = $form[$athlete->id] ?? null;
                if ($rating !== null && $rating >= self::MIN_FORM_RATING) {
                    $score += min(self::FORM_POINTS_MAX, $rating - 5);
                    $reasons[] = "Averaging {$rating} in the last ".self::FORM_GAMES.' verified matches';
                }
                if ($athlete->isVerified()) {
                    $score += self::VERIFIED_POINTS;
                    $reasons[] = 'ID verified';
                }
                $evaluation = $evaluations->get($athlete->id);
                if ($evaluation && $evaluation->overall >= self::MIN_EVALUATION) {
                    $score += self::EVALUATION_POINTS;
                    $reasons[] = "Coach evaluation {$evaluation->overall}/10";
                }

                return ($filters !== [] || $hiddenGems->has($athlete->id) || ($score > 0 && ($searchMatches->has($athlete->id) || $similar > 0 || $rating !== null)))
                    ? ['athlete' => AthleteSummary::of($athlete, $sport), 'score' => round($score, 1), 'reasons' => $reasons]
                    : null;
            })
            ->filter()
            ->sortByDesc('score')
            ->take(self::LIMIT)
            ->values()
            ->all();
    }

    private function savePercentages(Collection $games): Collection
    {
        $events = Event::query()->whereKey($games->map(fn (array $game) => $game['entry']->event_id)->unique()->all())
            ->with(['lineupEntries', 'gameBoard'])->get()->keyBy('id');

        return $games->filter(function (array $game) use ($events): bool {
            $teamId = $game['entry']->organization_id;
            $event = $events[$game['entry']->event_id];
            $board = $event->gameBoard;
            $scoredAgainst = $teamId === $event->organization_id ? $board->away_score : $board->home_score;
            $recorded = $event->lineupEntries->where('organization_id', $teamId)
                ->sum(fn ($entry): int => (int) ($board->player_stats[$entry->athlete_profile_id]['keeper_goals_allowed'] ?? 0));

            return $recorded === (int) $scoredAgainst;
        })->groupBy('athleteId')->map(function (Collection $keeperGames): ?float {
            $saves = $keeperGames->sum('stats.saves');
            $allowed = $keeperGames->sum('stats.keeper_goals_allowed');

            return $saves + $allowed > 0 ? 100 * $saves / ($saves + $allowed) : null;
        })->filter(fn (?float $percentage): bool => $percentage !== null);
    }

    /**
     * Each athlete's average match rating over their last few verified matches in their main sport.
     *
     * @param  Collection<int, AthleteProfile>  $pool
     * @return array<int, float>
     */
    private function form(Collection $pool, ?string $preferredSport): array
    {
        $ratings = [];
        $bySport = $pool->groupBy(fn (AthleteProfile $athlete): string => $preferredSport ?? (string) $athlete->sports->first()?->sport);
        foreach ($bySport as $sport => $athletes) {
            if (! GameBoardRules::supports($sport)) {
                continue;
            }
            GameLog::games($sport, $athletes->modelKeys())->groupBy('athleteId')->each(function (Collection $games, int $id) use (&$ratings): void {
                $values = $games->take(self::FORM_GAMES)->pluck('stats.rating')->filter(fn ($rating): bool => $rating !== null);
                if ($values->isNotEmpty()) {
                    $ratings[$id] = round($values->avg(), 1);
                }
            });
        }

        return $ratings;
    }
}

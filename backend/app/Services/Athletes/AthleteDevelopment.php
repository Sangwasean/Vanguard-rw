<?php

namespace App\Services\Athletes;

use App\Models\AthleteProfile;
use App\Models\DevelopmentGoal;
use App\Models\DevelopmentPlan;
use App\Models\PlayerEvaluation;
use App\Models\ScoutingReport;
use App\Services\GameBoards\GameBoardRules;
use App\Services\GameBoards\GameLog;
use App\Services\GameBoards\Performance;
use Carbon\CarbonInterface;
use Illuminate\Support\Collection;

/**
 * An athlete's development in one sport: match rating over time, recent form, how coach evaluations moved, and progress
 * on development goals. Every match number comes from finalized game boards.
 */
class AthleteDevelopment
{
    public const TREND_GAMES = 20;

    public const FORM_GAMES = 5;

    /** Games before a plan starts that set a goal's baseline. */
    public const BASELINE_GAMES = 5;

    /**
     * The match statistics a goal can track in a sport, keyed by stat key.
     *
     * @return array<string, string>
     */
    public static function goalStats(string $sport): array
    {
        if (! GameBoardRules::supports($sport)) {
            return [];
        }

        return collect(GameBoardRules::for($sport)['stats'])
            ->reject(fn (array $stat): bool => $stat['key'] === 'minutes')
            ->mapWithKeys(fn (array $stat): array => [$stat['key'] => $stat['label']])
            ->all();
    }

    /**
     * A statistic over some games: a percentage recomputed from the counts, the average match rating, or a per-game
     * average for counts. Null when there are no games.
     *
     * @param  Collection<int, array{stats: array<string, mixed>}>  $games
     */
    public static function statValue(string $sport, Collection $games, string $key): ?float
    {
        if ($games->isEmpty()) {
            return null;
        }
        $sum = fn (string $field): int => (int) $games->sum(fn (array $game): int => (int) ($game['stats'][$field] ?? 0));
        $rates = GameBoardRules::for($sport)['rates'] ?? [];

        if (isset($rates[$key])) {
            $attempts = array_sum(array_map($sum, array_slice($rates[$key], 1)));

            return $attempts > 0 ? round(100 * $sum($rates[$key][0]) / $attempts, 1) : null;
        }
        if ($key === 'rating') {
            $ratings = $games->pluck('stats.rating')->filter(fn ($value): bool => $value !== null);

            return $ratings->isEmpty() ? null : round($ratings->avg(), 1);
        }

        return round($sum($key) / $games->count(), 2);
    }

    /** The athlete's level on a statistic in the games just before a date. */
    public static function baseline(AthleteProfile $athlete, string $sport, string $key, CarbonInterface $before): ?float
    {
        return self::statValue($sport, GameLog::games($sport, [$athlete->id], null, $before->copy()->startOfDay()->subSecond())->take(self::BASELINE_GAMES), $key);
    }

    /**
     * @return array<string, mixed>
     */
    public function dashboard(AthleteProfile $athlete, string $sport): array
    {
        $games = GameLog::games($sport, [$athlete->id]);
        $last = $games->take(self::FORM_GAMES);
        $previous = $games->slice(self::FORM_GAMES, self::FORM_GAMES);
        $form = self::statValue($sport, $last, 'rating');
        $before = $games->count() > self::FORM_GAMES ? self::statValue($sport, $previous, 'rating') : null;

        return [
            'sport' => $sport,
            'hasGameBoards' => GameBoardRules::supports($sport),
            'games' => $games->count(),
            'ratingTrend' => $games->take(self::TREND_GAMES)->reverse()->values()->map(fn (array $game): array => [
                'eventId' => (string) $game['entry']->event_id,
                'playedAt' => $game['playedAt']?->toIso8601String(),
                'opponent' => $game['entry']->organization_id === $game['entry']->event->organization_id
                    ? ($game['entry']->event->opponentOrganization?->name ?? 'Opponent')
                    : ($game['entry']->event->organization?->name ?? 'Opponent'),
                'rating' => $game['stats']['rating'],
            ])->all(),
            'form' => [
                'games' => $last->count(),
                'averageRating' => $form,
                'previousAverageRating' => $before,
                'change' => $form !== null && $before !== null ? round($form - $before, 1) : null,
            ],
            'evaluations' => $this->evaluations($athlete, $sport),
            'plans' => $athlete->developmentPlans()->where('sport', $sport)->with(['goals', 'author', 'organization'])->get()
                ->map(fn (DevelopmentPlan $plan): array => $this->plan($plan, $athlete))->all(),
            'goalStats' => collect(self::goalStats($sport))->map(fn (string $label, string $key): array => [
                'key' => $key, 'label' => $label, 'better' => $key === 'rating' ? 'higher' : (Performance::better($sport, $key) ?? 'higher'),
            ])->values()->all(),
        ];
    }

    /** @return array<string, mixed> */
    private function evaluations(AthleteProfile $athlete, string $sport): array
    {
        $evaluations = $athlete->evaluations()->where('sport', $sport)->get()->sortBy('evaluated_on')->values();
        $latest = $evaluations->last();

        return [
            'trend' => $evaluations->map(fn (PlayerEvaluation $evaluation): array => ['date' => $evaluation->evaluated_on->toDateString(), 'overall' => $evaluation->overall])->all(),
            'attributes' => $latest === null ? [] : collect(ScoutingReport::ATTRIBUTES)
                ->filter(fn (string $key): bool => isset($latest->ratings[$key]))
                ->map(fn (string $key): array => [
                    'key' => $key,
                    'first' => $evaluations->first(fn (PlayerEvaluation $evaluation): bool => isset($evaluation->ratings[$key]))->ratings[$key]['score'],
                    'latest' => $latest->ratings[$key]['score'],
                ])->values()->all(),
        ];
    }

    /** @return array<string, mixed> */
    public function plan(DevelopmentPlan $plan, AthleteProfile $athlete): array
    {
        $since = GameLog::games($plan->sport, [$athlete->id], $plan->starts_on->copy()->startOfDay(), $plan->ends_on?->copy()->endOfDay());
        $labels = self::goalStats($plan->sport);

        return [
            'id' => (string) $plan->id,
            'sport' => $plan->sport,
            'title' => $plan->title,
            'focus' => $plan->focus,
            'startsOn' => $plan->starts_on->toDateString(),
            'endsOn' => $plan->ends_on?->toDateString(),
            'status' => $plan->status->value,
            'author' => $plan->author ? trim("{$plan->author->first_name} {$plan->author->last_name}") : null,
            'organization' => $plan->organization->name,
            'gamesSinceStart' => $since->count(),
            'goals' => $plan->goals->map(fn (DevelopmentGoal $goal): array => $this->goal($goal, $plan, $since, $labels))->all(),
        ];
    }

    /**
     * @param  Collection<int, array{stats: array<string, mixed>}>  $since
     * @param  array<string, string>  $labels
     * @return array<string, mixed>
     */
    private function goal(DevelopmentGoal $goal, DevelopmentPlan $plan, Collection $since, array $labels): array
    {
        $current = $goal->stat_key ? self::statValue($plan->sport, $since, $goal->stat_key) : null;
        $lower = $goal->stat_key && $goal->stat_key !== 'rating' && Performance::better($plan->sport, $goal->stat_key) === 'lower';
        $target = $goal->target_value;
        $met = $current !== null && $target !== null && ($lower ? $current <= $target : $current >= $target);

        $progress = null;
        if ($current !== null && $target !== null) {
            $start = $goal->baseline_value ?? ($lower ? $current * 2 : 0.0);
            $span = $target - $start;
            $progress = $span == 0 ? ($met ? 100 : 0) : (int) round(max(0, min(1, ($current - $start) / $span)) * 100);
        }

        return [
            'id' => (string) $goal->id,
            'title' => $goal->title,
            'statKey' => $goal->stat_key,
            'statLabel' => $goal->stat_key ? ($labels[$goal->stat_key] ?? $goal->stat_key) : null,
            'better' => $goal->stat_key ? ($lower ? 'lower' : 'higher') : null,
            'targetValue' => $target,
            'baselineValue' => $goal->baseline_value,
            'currentValue' => $current,
            'progress' => $progress,
            'targetMet' => $met,
            'dueOn' => $goal->due_on?->toDateString(),
            'status' => $goal->status->value,
            'achievedAt' => $goal->achieved_at?->toIso8601String(),
            'coachComment' => $goal->coach_comment,
        ];
    }
}

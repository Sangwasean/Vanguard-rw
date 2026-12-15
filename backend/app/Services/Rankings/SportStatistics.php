<?php

namespace App\Services\Rankings;

use InvalidArgumentException;

/**
 * The statistics recorded for each sport and the formula that turns them into a ranking rating.
 *
 * Every formula is a simple, explainable "per match" style number so families, scouts and registrars can check it
 * by hand. Athletes are only ranked once they reach the sport's minimum sample, so one good match cannot top a table.
 *
 * - Soccer: (goals + 0.75 × assists + 0.6 × clean sheets) ÷ matches. Clean sheets count for goalkeepers and defenders.
 * - Basketball: (points + 1.2 × rebounds + 1.5 × assists) ÷ games.
 * - Volleyball: (kills + 1.5 × blocks + 1.5 × aces) ÷ matches.
 * - Handball: (goals + 0.75 × assists + 0.5 × saves) ÷ matches.
 * - Netball: (goals ÷ matches) × shooting accuracy + 1.5 × (intercepts ÷ matches), where accuracy = goals ÷ attempts.
 * - Tennis: matches won ÷ matches played × 100 (a win percentage).
 * - Swimming: best 50 m time in seconds for the athlete's main stroke. Lower is better.
 *
 * @phpstan-type MetricDefinition array{key: string, label: string, unit: string|null, min: int|float, max: int|float, integer: bool, optional: bool}
 * @phpstan-type SportDefinition array{metrics: list<MetricDefinition>, ratingLabel: string, higherIsBetter: bool, sampleKey: string, minSample: int, explanation: string}
 */
class SportStatistics
{
    /**
     * Sports ranked only from finalized match game boards. Registrar-entered lines stay in the athlete's history.
     *
     * @var list<string>
     */
    public const GAME_BOARD_SPORTS = ['SOCCER', 'BASKETBALL'];

    /**
     * Soccer positions credited with a clean sheet when their team concedes no goals: goalkeepers and defenders.
     *
     * @var list<string>
     */
    public const CLEAN_SHEET_POSITIONS = ['GK', 'CB', 'LB', 'RB'];

    /**
     * @return array<string, SportDefinition>
     */
    public static function definitions(): array
    {
        $matches = self::metric('matches', 'Matches played', null, 0, 200);

        return [
            'SOCCER' => [
                'metrics' => [
                    $matches,
                    self::metric('goals', 'Goals', null, 0, 500),
                    self::metric('assists', 'Assists', null, 0, 500),
                    self::metric('clean_sheets', 'Clean sheets', null, 0, 200, optional: true),
                ],
                'ratingLabel' => 'Goal contributions per match',
                'higherIsBetter' => true,
                'sampleKey' => 'matches',
                'minSample' => 3,
                'explanation' => 'Goals, plus 0.75 for each assist and 0.6 for each clean sheet, divided by matches played. At least 3 matches are needed to be ranked.',
            ],
            'BASKETBALL' => [
                'metrics' => [
                    self::metric('games', 'Games played', null, 0, 200),
                    self::metric('points', 'Points', null, 0, 10000),
                    self::metric('rebounds', 'Rebounds', null, 0, 5000),
                    self::metric('assists', 'Assists', null, 0, 5000),
                ],
                'ratingLabel' => 'Contribution per game',
                'higherIsBetter' => true,
                'sampleKey' => 'games',
                'minSample' => 3,
                'explanation' => 'Points, plus 1.2 for each rebound and 1.5 for each assist, divided by games played. At least 3 games are needed to be ranked.',
            ],
            'VOLLEYBALL' => [
                'metrics' => [
                    $matches,
                    self::metric('kills', 'Kills', null, 0, 5000),
                    self::metric('blocks', 'Blocks', null, 0, 5000),
                    self::metric('aces', 'Aces', null, 0, 5000),
                ],
                'ratingLabel' => 'Points won per match',
                'higherIsBetter' => true,
                'sampleKey' => 'matches',
                'minSample' => 3,
                'explanation' => 'Kills, plus 1.5 for each block and 1.5 for each ace, divided by matches played. At least 3 matches are needed to be ranked.',
            ],
            'HANDBALL' => [
                'metrics' => [
                    $matches,
                    self::metric('goals', 'Goals', null, 0, 2000),
                    self::metric('assists', 'Assists', null, 0, 2000),
                    self::metric('saves', 'Saves', null, 0, 5000, optional: true),
                ],
                'ratingLabel' => 'Contribution per match',
                'higherIsBetter' => true,
                'sampleKey' => 'matches',
                'minSample' => 3,
                'explanation' => 'Goals, plus 0.75 for each assist and 0.5 for each save, divided by matches played. At least 3 matches are needed to be ranked.',
            ],
            'NETBALL' => [
                'metrics' => [
                    $matches,
                    self::metric('goals', 'Goals', null, 0, 5000),
                    self::metric('goal_attempts', 'Shots at goal', null, 0, 10000),
                    self::metric('intercepts', 'Intercepts', null, 0, 2000),
                ],
                'ratingLabel' => 'Match impact',
                'higherIsBetter' => true,
                'sampleKey' => 'matches',
                'minSample' => 3,
                'explanation' => 'Goals per match multiplied by shooting accuracy, plus 1.5 for each intercept per match. At least 3 matches are needed to be ranked.',
            ],
            'TENNIS' => [
                'metrics' => [
                    self::metric('matches_played', 'Matches played', null, 0, 300),
                    self::metric('matches_won', 'Matches won', null, 0, 300),
                ],
                'ratingLabel' => 'Win percentage',
                'higherIsBetter' => true,
                'sampleKey' => 'matches_played',
                'minSample' => 5,
                'explanation' => 'Matches won as a percentage of matches played. At least 5 matches are needed to be ranked.',
            ],
            'SWIMMING' => [
                'metrics' => [
                    self::metric('races', 'Races swum', null, 0, 500),
                    self::metric('best_50m_seconds', 'Best 50 m time', 's', 15, 180, integer: false),
                ],
                'ratingLabel' => 'Best 50 m time (seconds)',
                'higherIsBetter' => false,
                'sampleKey' => 'races',
                'minSample' => 1,
                'explanation' => 'The fastest timed 50 m in the athlete’s main stroke. Lower is better. At least 1 timed race is needed to be ranked.',
            ],
        ];
    }

    /**
     * @return SportDefinition
     */
    public static function for(string $sport): array
    {
        return self::definitions()[$sport] ?? throw new InvalidArgumentException("No statistics are defined for {$sport}.");
    }

    /**
     * The rating for a line of metrics, or null when the athlete has not reached the minimum sample.
     *
     * @param  array<string, int|float|null>  $metrics
     */
    public static function rating(string $sport, array $metrics): ?float
    {
        $definition = self::for($sport);

        if (! self::isQualified($sport, $metrics)) {
            return null;
        }

        $value = fn (string $key): float => (float) ($metrics[$key] ?? 0);

        $rating = match ($sport) {
            'SOCCER' => ($value('goals') + 0.75 * $value('assists') + 0.6 * $value('clean_sheets')) / $value('matches'),
            'BASKETBALL' => ($value('points') + 1.2 * $value('rebounds') + 1.5 * $value('assists')) / $value('games'),
            'VOLLEYBALL' => ($value('kills') + 1.5 * $value('blocks') + 1.5 * $value('aces')) / $value('matches'),
            'HANDBALL' => ($value('goals') + 0.75 * $value('assists') + 0.5 * $value('saves')) / $value('matches'),
            'NETBALL' => ($value('goals') / $value('matches')) * ($value('goal_attempts') > 0 ? $value('goals') / $value('goal_attempts') : 0)
                + 1.5 * ($value('intercepts') / $value('matches')),
            'TENNIS' => $value('matches_won') / $value('matches_played') * 100,
            'SWIMMING' => $value('best_50m_seconds'),
            default => throw new InvalidArgumentException("No rating formula for {$sport}."),
        };

        return round($rating, $definition['higherIsBetter'] ? 3 : 2);
    }

    /**
     * @param  array<string, int|float|null>  $metrics
     */
    public static function isQualified(string $sport, array $metrics): bool
    {
        $definition = self::for($sport);

        return (float) ($metrics[$definition['sampleKey']] ?? 0) >= $definition['minSample'];
    }

    /**
     * Validation rules for the metrics of a sport, keyed for a `metrics.*` payload.
     *
     * @return array<string, list<string>>
     */
    public static function rules(string $sport): array
    {
        $rules = [];

        foreach (self::for($sport)['metrics'] as $metric) {
            $rules["metrics.{$metric['key']}"] = [
                $metric['optional'] ? 'nullable' : 'required',
                $metric['integer'] ? 'integer' : 'numeric',
                "min:{$metric['min']}",
                "max:{$metric['max']}",
            ];
        }

        return $rules;
    }

    /**
     * Cross-field checks that bounds alone cannot express, returned as field => message.
     *
     * @param  array<string, int|float|null>  $metrics
     * @return array<string, string>
     */
    public static function consistencyErrors(string $sport, array $metrics): array
    {
        $value = fn (string $key): float => (float) ($metrics[$key] ?? 0);
        $errors = [];

        if ($sport === 'SOCCER' && $value('clean_sheets') > $value('matches')) {
            $errors['metrics.clean_sheets'] = 'Clean sheets cannot be more than matches played.';
        }

        if ($sport === 'NETBALL' && $value('goals') > $value('goal_attempts')) {
            $errors['metrics.goals'] = 'Goals cannot be more than shots at goal.';
        }

        if ($sport === 'TENNIS' && $value('matches_won') > $value('matches_played')) {
            $errors['metrics.matches_won'] = 'Matches won cannot be more than matches played.';
        }

        if ($sport === 'SWIMMING' && $value('races') === 0.0 && ($metrics['best_50m_seconds'] ?? null) !== null) {
            $errors['metrics.races'] = 'Record at least one race to enter a best time.';
        }

        return $errors;
    }

    /**
     * Keeps only the metrics the sport defines, as numbers.
     *
     * @param  array<string, mixed>  $metrics
     * @return array<string, int|float>
     */
    public static function normalize(string $sport, array $metrics): array
    {
        $clean = [];

        foreach (self::for($sport)['metrics'] as $metric) {
            $raw = $metrics[$metric['key']] ?? null;
            if ($raw === null || $raw === '') {
                continue;
            }
            $clean[$metric['key']] = $metric['integer'] ? (int) $raw : round((float) $raw, 2);
        }

        return $clean;
    }

    /**
     * @return MetricDefinition
     */
    private static function metric(string $key, string $label, ?string $unit, int|float $min, int|float $max, bool $integer = true, bool $optional = false): array
    {
        return compact('key', 'label', 'unit', 'min', 'max', 'integer', 'optional');
    }
}

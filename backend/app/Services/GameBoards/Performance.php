<?php

namespace App\Services\GameBoards;

use App\Models\EventGameBoard;

final class Performance
{
    private const WEIGHTS = [
        'SOCCER' => ['goals' => 1.3, 'assists' => 1, 'clean_sheets' => .7, 'tackles' => .25, 'lost_tackles' => -.15, 'interceptions' => .2, 'saves' => .35, 'misses' => -.12, 'passes' => .02, 'bad_passes' => -.06, 'fouls' => -.1, 'own_goals' => -1, 'yellow_cards' => -.3, 'red_cards' => -1],
        'BASKETBALL' => ['points' => .1, 'rebounds' => .14, 'assists' => .2, 'steals' => .3, 'blocks' => .3, 'turnovers' => -.2, 'fouls' => -.1, 'missed_ft' => -.08, 'missed_two' => -.12, 'missed_three' => -.1],
        'VOLLEYBALL' => ['kills' => .22, 'aces' => .35, 'blocks' => .3, 'assists' => .08, 'digs' => .15, 'receptions' => .1, 'errors' => -.25],
        'HANDBALL' => ['goals' => .4, 'assists' => .25, 'saves' => .25, 'tackles' => .2, 'blocks' => .2, 'steals' => .25, 'turnovers' => -.2, 'misses' => -.15, 'suspensions' => -.4, 'yellow_cards' => -.2, 'red_cards' => -1],
        'NETBALL' => ['goals' => .12, 'assists' => .15, 'feeds' => .05, 'rebounds' => .2, 'intercepts' => .35, 'deflections' => .2, 'penalties' => -.1, 'turnovers' => -.25, 'misses' => -.15],
    ];

    /**
     * Whether a higher or lower number is better for a statistic, from its weight in the match rating. Null when the
     * statistic does not count towards the rating.
     *
     * @return 'higher'|'lower'|null
     */
    public static function better(string $sport, string $key): ?string
    {
        $weight = self::WEIGHTS[$sport][$key] ?? null;

        return match (true) {
            $weight === null => null,
            $weight < 0 => 'lower',
            default => 'higher',
        };
    }

    public static function calculate(string $sport, EventGameBoard $board, int $id): array
    {
        $stats = array_replace(GameBoardRules::emptyStats($sport), $board->player_stats[$id] ?? []);
        foreach (GameBoardRules::for($sport)['rates'] as $key => $fields) {
            $made = $stats[array_shift($fields)];
            $attempts = array_sum(array_map(fn (string $field): int => $stats[$field], $fields));
            $stats[$key] = $attempts ? round(100 * $made / $attempts, 1) : null;
        }
        $seconds = Rotation::seconds($board, $id);
        $stats['minutes'] = $seconds === null ? null : round($seconds / 60, 1);
        $stats['rating'] = null;
        $parts = [];
        if ($board->isFinal() && Rotation::played($board, $id)) {
            foreach (self::WEIGHTS[$sport] as $metric => $weight) {
                if ($stats[$metric]) {
                    $parts[$metric] = round(max(-3, min(3, $weight * $stats[$metric])), 2);
                }
            }
            $stats['rating'] = round(max(0, min(10, 5 + array_sum($parts))), 1);
        }

        return ['stats' => $stats, 'ratingParts' => (object) $parts, 'played' => Rotation::played($board, $id)];
    }
}

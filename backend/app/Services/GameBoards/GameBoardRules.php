<?php

namespace App\Services\GameBoards;

use InvalidArgumentException;

/**
 * How each sport's live game board works: its periods, the plays a registrar can record, the player statistics those
 * plays build, and which statistics feed the rankings. The API sends these rules to the game board and match pages,
 * so this is the single source of truth for both.
 *
 * Timed sports add every point to the running score. Volleyball is played in sets: points count inside the current
 * set and the match score is the number of sets won.
 *
 * @phpstan-type StatRule array{key: string, label: string, short: string, derived?: bool}
 * @phpstan-type ActionRule array{key: string, label: string, stats: array<string, int>, points: int, pointTo?: 'own'|'opponent', team?: bool}
 * @phpstan-type SportRules array{
 *     periods: int,
 *     periodSeconds: int|null,
 *     periodLabel: string,
 *     periodShort: string,
 *     scoring: 'POINTS'|'SETS',
 *     setPoints?: int,
 *     finalSetPoints?: int,
 *     setsToWin?: int,
 *     stats: list<StatRule>,
 *     actions: list<ActionRule>,
 *     ranking: array{sample: string, metrics: list<string>}
 * }
 */
final class GameBoardRules
{
    /**
     * @return array<string, SportRules>
     */
    public static function all(): array
    {
        return [
            'SOCCER' => [
                'periods' => 2,
                'periodSeconds' => 2700,
                'periodLabel' => 'Half',
                'periodShort' => 'H',
                'scoring' => 'POINTS',
                'stats' => [
                    self::stat('goals', 'Goals', 'G'),
                    self::stat('assists', 'Assists', 'AST'),
                    self::stat('clean_sheets', 'Clean sheets', 'CS', derived: true),
                    self::stat('own_goals', 'Own goals', 'OG'),
                    self::stat('yellow_cards', 'Yellow cards', 'YC'),
                    self::stat('red_cards', 'Red cards', 'RC'),
                ],
                'actions' => [
                    self::play('GOAL', 'Goal', ['goals' => 1], points: 1),
                    self::play('ASSIST', 'Assist', ['assists' => 1]),
                    self::play('OWN_GOAL', 'Own goal', ['own_goals' => 1], points: 1, pointTo: 'opponent'),
                    self::play('YELLOW_CARD', 'Yellow card', ['yellow_cards' => 1]),
                    self::play('RED_CARD', 'Red card', ['red_cards' => 1]),
                ],
                'ranking' => ['sample' => 'matches', 'metrics' => ['goals', 'assists', 'clean_sheets']],
            ],
            'BASKETBALL' => [
                'periods' => 4,
                'periodSeconds' => 600,
                'periodLabel' => 'Quarter',
                'periodShort' => 'Q',
                'scoring' => 'POINTS',
                'stats' => [
                    self::stat('points', 'Points', 'PTS'),
                    self::stat('rebounds', 'Rebounds', 'REB'),
                    self::stat('assists', 'Assists', 'AST'),
                    self::stat('steals', 'Steals', 'STL'),
                    self::stat('blocks', 'Blocks', 'BLK'),
                    self::stat('turnovers', 'Turnovers', 'TO'),
                    self::stat('fouls', 'Fouls', 'PF'),
                ],
                'actions' => [
                    self::play('POINT_1', 'Free throw +1', ['points' => 1], points: 1),
                    self::play('POINT_2', '2 points', ['points' => 2], points: 2),
                    self::play('POINT_3', '3 points', ['points' => 3], points: 3),
                    self::play('REBOUND', 'Rebound', ['rebounds' => 1]),
                    self::play('ASSIST', 'Assist', ['assists' => 1]),
                    self::play('STEAL', 'Steal', ['steals' => 1]),
                    self::play('BLOCK', 'Block', ['blocks' => 1]),
                    self::play('TURNOVER', 'Turnover', ['turnovers' => 1]),
                    self::play('FOUL', 'Foul', ['fouls' => 1]),
                ],
                'ranking' => ['sample' => 'games', 'metrics' => ['points', 'rebounds', 'assists']],
            ],
            'VOLLEYBALL' => [
                'periods' => 5,
                'periodSeconds' => null,
                'periodLabel' => 'Set',
                'periodShort' => 'S',
                'scoring' => 'SETS',
                'setPoints' => 25,
                'finalSetPoints' => 15,
                'setsToWin' => 3,
                'stats' => [
                    self::stat('kills', 'Kills', 'K'),
                    self::stat('aces', 'Aces', 'ACE'),
                    self::stat('blocks', 'Blocks', 'BLK'),
                    self::stat('assists', 'Assists', 'AST'),
                    self::stat('digs', 'Digs', 'DIG'),
                    self::stat('errors', 'Errors', 'ERR'),
                ],
                'actions' => [
                    self::play('KILL', 'Kill', ['kills' => 1], points: 1),
                    self::play('ACE', 'Ace', ['aces' => 1], points: 1),
                    self::play('BLOCK', 'Block point', ['blocks' => 1], points: 1),
                    self::play('ASSIST', 'Assist (set)', ['assists' => 1]),
                    self::play('DIG', 'Dig', ['digs' => 1]),
                    self::play('ERROR', 'Error', ['errors' => 1], points: 1, pointTo: 'opponent'),
                    self::play('TEAM_POINT', 'Point (no player)', [], points: 1, team: true),
                ],
                'ranking' => ['sample' => 'matches', 'metrics' => ['kills', 'blocks', 'aces']],
            ],
            'HANDBALL' => [
                'periods' => 2,
                'periodSeconds' => 1800,
                'periodLabel' => 'Half',
                'periodShort' => 'H',
                'scoring' => 'POINTS',
                'stats' => [
                    self::stat('goals', 'Goals', 'G'),
                    self::stat('shots', 'Shots', 'SH'),
                    self::stat('assists', 'Assists', 'AST'),
                    self::stat('saves', 'Saves', 'SV'),
                    self::stat('steals', 'Steals', 'STL'),
                    self::stat('suspensions', '2-minute suspensions', '2MIN'),
                    self::stat('yellow_cards', 'Yellow cards', 'YC'),
                    self::stat('red_cards', 'Red cards', 'RC'),
                ],
                'actions' => [
                    self::play('GOAL', 'Goal', ['goals' => 1, 'shots' => 1], points: 1),
                    self::play('MISS', 'Missed shot', ['shots' => 1]),
                    self::play('ASSIST', 'Assist', ['assists' => 1]),
                    self::play('SAVE', 'Save', ['saves' => 1]),
                    self::play('STEAL', 'Steal', ['steals' => 1]),
                    self::play('SUSPENSION', '2-minute suspension', ['suspensions' => 1]),
                    self::play('YELLOW_CARD', 'Yellow card', ['yellow_cards' => 1]),
                    self::play('RED_CARD', 'Red card', ['red_cards' => 1]),
                ],
                'ranking' => ['sample' => 'matches', 'metrics' => ['goals', 'assists', 'saves']],
            ],
            'NETBALL' => [
                'periods' => 4,
                'periodSeconds' => 900,
                'periodLabel' => 'Quarter',
                'periodShort' => 'Q',
                'scoring' => 'POINTS',
                'stats' => [
                    self::stat('goals', 'Goals', 'G'),
                    self::stat('goal_attempts', 'Shots at goal', 'ATT'),
                    self::stat('intercepts', 'Intercepts', 'INT'),
                    self::stat('deflections', 'Deflections', 'DEF'),
                    self::stat('rebounds', 'Rebounds', 'REB'),
                    self::stat('penalties', 'Penalties conceded', 'PEN'),
                ],
                'actions' => [
                    self::play('GOAL', 'Goal', ['goals' => 1, 'goal_attempts' => 1], points: 1),
                    self::play('MISS', 'Missed shot', ['goal_attempts' => 1]),
                    self::play('INTERCEPT', 'Intercept', ['intercepts' => 1]),
                    self::play('DEFLECTION', 'Deflection', ['deflections' => 1]),
                    self::play('REBOUND', 'Rebound', ['rebounds' => 1]),
                    self::play('PENALTY', 'Penalty (contact or obstruction)', ['penalties' => 1]),
                ],
                'ranking' => ['sample' => 'matches', 'metrics' => ['goals', 'goal_attempts', 'intercepts']],
            ],
        ];
    }

    /** @return list<string> */
    public static function sports(): array
    {
        return array_keys(self::all());
    }

    public static function supports(?string $sport): bool
    {
        return $sport !== null && array_key_exists($sport, self::all());
    }

    /**
     * @return SportRules
     */
    public static function for(string $sport): array
    {
        return self::all()[$sport] ?? throw new InvalidArgumentException("No game board for {$sport}.");
    }

    /**
     * @return ActionRule|null
     */
    public static function action(string $sport, string $action): ?array
    {
        return collect(self::for($sport)['actions'])->firstWhere('key', $action);
    }

    /**
     * Every statistic at zero, as stored for a player before their first play.
     *
     * @return array<string, int>
     */
    public static function emptyStats(string $sport): array
    {
        return collect(self::for($sport)['stats'])->mapWithKeys(fn (array $stat): array => [$stat['key'] => 0])->all();
    }

    /** Points needed to win a volleyball set: 25, or 15 in the deciding set. */
    public static function setTarget(string $sport, int $set): ?int
    {
        $rules = self::for($sport);
        if ($rules['scoring'] !== 'SETS') {
            return null;
        }

        return $set === $rules['periods'] ? $rules['finalSetPoints'] : $rules['setPoints'];
    }

    /**
     * The side that has won a volleyball set: first to the set's target with a two-point lead. Null while it is
     * still being played.
     *
     * @param  array{home: int, away: int}  $score
     * @return 'home'|'away'|null
     */
    public static function setWinner(string $sport, int $set, array $score): ?string
    {
        $target = self::setTarget($sport, $set);
        $leader = $score['home'] >= $score['away'] ? 'home' : 'away';
        $trailer = $leader === 'home' ? 'away' : 'home';

        return $target !== null && $score[$leader] >= $target && $score[$leader] - $score[$trailer] >= 2 ? $leader : null;
    }

    /**
     * @return StatRule
     */
    private static function stat(string $key, string $label, string $short, bool $derived = false): array
    {
        return array_filter(['key' => $key, 'label' => $label, 'short' => $short, 'derived' => $derived ?: null], fn ($value) => $value !== null);
    }

    /**
     * @param  array<string, int>  $stats
     * @return ActionRule
     */
    private static function play(string $key, string $label, array $stats, int $points = 0, string $pointTo = 'own', bool $team = false): array
    {
        return array_filter(
            ['key' => $key, 'label' => $label, 'stats' => $stats, 'points' => $points, 'pointTo' => $pointTo, 'team' => $team ?: null],
            fn ($value) => $value !== null,
        );
    }
}

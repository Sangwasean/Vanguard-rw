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
                    self::stat('shots', 'Shots', 'SHOT'),
                    self::stat('on_target', 'On target', 'SOT'),
                    self::stat('misses', 'Misses', 'MISS'),
                    self::stat('tackles', 'Tackles', 'TKL'),
                    self::stat('lost_tackles', 'Lost tackles', 'LT'),
                    self::stat('saves', 'Saves', 'SAVE'),
                    self::stat('keeper_goals_allowed', 'Goals allowed by keeper', 'GA'),
                    self::stat('interceptions', 'Interceptions', 'INTE'),
                    self::stat('passes', 'Passes', 'PASS'),
                    self::stat('bad_passes', 'Bad passes', 'BP'),
                    self::stat('fouls', 'Fouls', 'FOUL'),
                    self::stat('shooting_pct', 'SHOOTING%', 'SHOOTING%', derived: true),
                    self::stat('tackle_pct', 'TACKLE%', 'TACKLE%', derived: true),
                    self::stat('pass_pct', 'PASS%', 'PASS%', derived: true),
                    self::stat('minutes', 'Minutes played', 'MIN', derived: true),
                    self::stat('rating', 'Match rating out of 10', '/10', derived: true),
                ],
                'rates' => [
                    'shooting_pct' => ['goals', 'shots'],
                    'tackle_pct' => ['tackles', 'tackles', 'lost_tackles'],
                    'pass_pct' => ['passes', 'passes', 'bad_passes'],
                ],
                'actions' => [
                    self::play('MISS', 'Shot off target', ['misses' => 1, 'shots' => 1]),
                    self::play('SAVED_SHOT', 'Shot saved', ['on_target' => 1, 'shots' => 1, 'misses' => 1]),
                    self::play('TACKLE', 'Successful tackle', ['tackles' => 1]),
                    self::play('LOST_TACKLE', 'Lost tackle', ['lost_tackles' => 1]),
                    self::play('SAVE', 'Save', ['saves' => 1]),
                    self::play('KEEPER_GOAL_ALLOWED', 'Credit goal allowed to keeper', ['keeper_goals_allowed' => 1]),
                    self::play('INTERCEPTION', 'Interception', ['interceptions' => 1]),
                    self::play('PASS', 'Completed pass', ['passes' => 1]),
                    self::play('BAD_PASS', 'Incomplete pass', ['bad_passes' => 1]),
                    self::play('FOUL', 'Foul', ['fouls' => 1]),
                    self::play('GOAL', 'Goal', ['goals' => 1, 'on_target' => 1, 'shots' => 1], points: 1),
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
                    self::stat('made_ft', 'Made ft', 'FT+'),
                    self::stat('made_two', 'Made two', '2P+'),
                    self::stat('field_goals', 'Field goals', 'FG'),
                    self::stat('made_three', 'Made three', '3P+'),
                    self::stat('missed_ft', 'Missed ft', 'FT–'),
                    self::stat('missed_two', 'Missed two', '2P–'),
                    self::stat('missed_three', 'Missed three', '3P–'),
                    self::stat('off_rebounds', 'Off rebounds', 'OREB'),
                    self::stat('def_rebounds', 'Def rebounds', 'DREB'),
                    self::stat('fg_pct', 'FG%', 'FG%', derived: true),
                    self::stat('ft_pct', 'FT%', 'FT%', derived: true),
                    self::stat('two_pct', 'TWO%', 'TWO%', derived: true),
                    self::stat('three_pct', 'THREE%', 'THREE%', derived: true),
                    self::stat('minutes', 'Minutes played', 'MIN', derived: true),
                    self::stat('rating', 'Match rating out of 10', '/10', derived: true),
                ],
                'rates' => [
                    'fg_pct' => ['field_goals', 'field_goals', 'missed_two', 'missed_three'],
                    'ft_pct' => ['made_ft', 'made_ft', 'missed_ft'],
                    'two_pct' => ['made_two', 'made_two', 'missed_two'],
                    'three_pct' => ['made_three', 'made_three', 'missed_three'],
                ],
                'actions' => [
                    self::play('MISS_1', 'Missed free throw', ['missed_ft' => 1]),
                    self::play('MISS_2', 'Missed two', ['missed_two' => 1]),
                    self::play('MISS_3', 'Missed three', ['missed_three' => 1]),
                    self::play('OFF_REBOUND', 'Offensive rebound', ['off_rebounds' => 1, 'rebounds' => 1]),
                    self::play('DEF_REBOUND', 'Defensive rebound', ['def_rebounds' => 1, 'rebounds' => 1]),
                    self::play('POINT_1', 'Free throw +1', ['points' => 1, 'made_ft' => 1], points: 1),
                    self::play('POINT_2', '2 points', ['points' => 2, 'field_goals' => 1, 'made_two' => 1], points: 2),
                    self::play('POINT_3', '3 points', ['points' => 3, 'field_goals' => 1, 'made_three' => 1], points: 3),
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
                    self::stat('serves', 'Serves', 'SERV'),
                    self::stat('attacks', 'Attacks', 'ATTA'),
                    self::stat('receptions', 'Receptions', 'REC'),
                    self::stat('kill_pct', 'KILL%', 'KILL%', derived: true),
                    self::stat('ace_pct', 'ACE%', 'ACE%', derived: true),
                    self::stat('minutes', 'Minutes played', 'MIN', derived: true),
                    self::stat('rating', 'Match rating out of 10', '/10', derived: true),
                ],
                'rates' => [
                    'kill_pct' => ['kills', 'attacks'],
                    'ace_pct' => ['aces', 'serves'],
                ],
                'actions' => [
                    self::play('ATTACK', 'Attack kept in play', ['attacks' => 1]),
                    self::play('ATTACK_ERROR', 'Attack error', ['attacks' => 1, 'errors' => 1], points: 1, pointTo: 'opponent'),
                    self::play('SERVE', 'Serve in play', ['serves' => 1]),
                    self::play('SERVICE_ERROR', 'Service error', ['serves' => 1, 'errors' => 1], points: 1, pointTo: 'opponent'),
                    self::play('RECEPTION', 'Good reception', ['receptions' => 1]),
                    self::play('KILL', 'Kill', ['kills' => 1, 'attacks' => 1], points: 1),
                    self::play('ACE', 'Ace', ['aces' => 1, 'serves' => 1], points: 1),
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
                    self::stat('keeper_goals_allowed', 'Goals allowed by keeper', 'GA'),
                    self::stat('steals', 'Steals', 'STL'),
                    self::stat('suspensions', '2-minute suspensions', '2MIN'),
                    self::stat('yellow_cards', 'Yellow cards', 'YC'),
                    self::stat('red_cards', 'Red cards', 'RC'),
                    self::stat('misses', 'Misses', 'MISS'),
                    self::stat('turnovers', 'Turnovers', 'TURN'),
                    self::stat('blocks', 'Blocks', 'BLOC'),
                    self::stat('tackles', 'Tackles', 'TKL'),
                    self::stat('shooting_pct', 'SHOOTING%', 'SHOOTING%', derived: true),
                    self::stat('minutes', 'Minutes played', 'MIN', derived: true),
                    self::stat('rating', 'Match rating out of 10', '/10', derived: true),
                ],
                'rates' => [
                    'shooting_pct' => ['goals', 'shots'],
                ],
                'actions' => [
                    self::play('TURNOVER', 'Turnover', ['turnovers' => 1]),
                    self::play('BLOCK', 'Block', ['blocks' => 1]),
                    self::play('TACKLE', 'Successful tackle', ['tackles' => 1]),
                    self::play('GOAL', 'Goal', ['goals' => 1, 'shots' => 1], points: 1),
                    self::play('MISS', 'Missed shot', ['shots' => 1, 'misses' => 1]),
                    self::play('ASSIST', 'Assist', ['assists' => 1]),
                    self::play('SAVE', 'Save', ['saves' => 1]),
                    self::play('KEEPER_GOAL_ALLOWED', 'Credit goal allowed to keeper', ['keeper_goals_allowed' => 1]),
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
                    self::stat('misses', 'Misses', 'MISS'),
                    self::stat('assists', 'Assists', 'ASSI'),
                    self::stat('turnovers', 'Turnovers', 'TURN'),
                    self::stat('feeds', 'Feeds', 'FEED'),
                    self::stat('shooting_pct', 'SHOOTING%', 'SHOOTING%', derived: true),
                    self::stat('minutes', 'Minutes played', 'MIN', derived: true),
                    self::stat('rating', 'Match rating out of 10', '/10', derived: true),
                ],
                'rates' => [
                    'shooting_pct' => ['goals', 'goal_attempts'],
                ],
                'actions' => [
                    self::play('ASSIST', 'Goal assist', ['assists' => 1]),
                    self::play('TURNOVER', 'Turnover', ['turnovers' => 1]),
                    self::play('FEED', 'Circle feed', ['feeds' => 1]),
                    self::play('GOAL', 'Goal', ['goals' => 1, 'goal_attempts' => 1], points: 1),
                    self::play('MISS', 'Missed shot', ['goal_attempts' => 1, 'misses' => 1]),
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

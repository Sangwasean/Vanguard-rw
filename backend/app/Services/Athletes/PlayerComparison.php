<?php

namespace App\Services\Athletes;

use App\Http\Resources\Scout\AthleteSummary;
use App\Models\AthleteProfile;
use App\Models\AthleteStatLine;
use App\Models\EventLineupEntry;
use App\Services\GameBoards\GameBoardRules;
use App\Services\GameBoards\Performance;
use App\Services\Rankings\SportStatistics;
use Illuminate\Support\Collection;

/**
 * Puts two to four athletes side by side for one sport.
 *
 * Game-board sports use only finalized match boards, so every number can be traced to a verified match: totals,
 * averages per game, per 90 minutes for soccer, accuracy recomputed from the raw counts, the average match rating
 * and the most recent games. Other sports use the registrar's latest season line and its ranking rating.
 *
 * @phpstan-type Row array{key: string, label: string, unit: string|null, values: list<int|float|null>, better: 'higher'|'lower'|null, best: list<int>}
 * @phpstan-type Section array{title: string, rows: list<Row>}
 */
final class PlayerComparison
{
    /** Up to six radar axes per sport: average per game for counts, the percentage for rates, and the rating. */
    private const RADAR = [
        'SOCCER' => ['goals', 'assists', 'pass_pct', 'tackles', 'interceptions', 'rating'],
        'BASKETBALL' => ['points', 'rebounds', 'assists', 'steals', 'fg_pct', 'rating'],
        'VOLLEYBALL' => ['kills', 'aces', 'blocks', 'digs', 'kill_pct', 'rating'],
        'HANDBALL' => ['goals', 'assists', 'saves', 'steals', 'shooting_pct', 'rating'],
        'NETBALL' => ['goals', 'feeds', 'intercepts', 'deflections', 'shooting_pct', 'rating'],
    ];

    /** Statistics shown per game and per 90 minutes, in the order shown. */
    private const HEADLINE = [
        'SOCCER' => ['goals', 'assists', 'shots', 'tackles', 'interceptions', 'saves'],
        'BASKETBALL' => ['points', 'rebounds', 'assists', 'steals', 'blocks', 'turnovers'],
        'VOLLEYBALL' => ['kills', 'aces', 'blocks', 'digs', 'receptions', 'errors'],
        'HANDBALL' => ['goals', 'assists', 'saves', 'steals', 'blocks', 'turnovers'],
        'NETBALL' => ['goals', 'feeds', 'rebounds', 'intercepts', 'deflections', 'turnovers'],
    ];

    private const RECENT_GAMES = 5;

    /**
     * @param  Collection<int, AthleteProfile>  $athletes  In the order they should appear.
     * @return array<string, mixed>
     */
    public function compare(string $sport, Collection $athletes): array
    {
        return GameBoardRules::supports($sport)
            ? $this->fromGameBoards($sport, $athletes)
            : $this->fromSeasonLines($sport, $athletes);
    }

    /**
     * @param  Collection<int, AthleteProfile>  $athletes
     * @return array<string, mixed>
     */
    private function fromGameBoards(string $sport, Collection $athletes): array
    {
        $rules = GameBoardRules::for($sport);
        $rateKeys = array_keys($rules['rates']);
        $countKeys = collect($rules['stats'])->pluck('key')
            ->reject(fn (string $key): bool => in_array($key, [...$rateKeys, 'minutes', 'rating'], true))
            ->values()->all();
        $labels = collect($rules['stats'])->pluck('label', 'key')->all();

        $players = $athletes->map(fn (AthleteProfile $athlete): array => $this->gameBoardTotals($sport, $athlete, $countKeys, $rules['rates']))->values();
        $value = fn (string $key): array => $players->map(fn (array $player): int|float|null => $player[$key])->all();
        $perGame = fn (string $key): array => $players->map(fn (array $player): ?float => $player['games'] > 0 ? round($player['totals'][$key] / $player['games'], 2) : null)->all();
        $per90 = fn (string $key): array => $players->map(fn (array $player): ?float => $player['minutesComplete'] && $player['minutes'] > 0
            ? round($player['totals'][$key] / $player['minutes'] * 90, 2) : null)->all();
        $better = fn (string $key): ?string => Performance::better($sport, $key);

        $sections = [
            ['title' => 'Overview', 'rows' => [
                $this->row('age', 'Age', null, $athletes->map(fn (AthleteProfile $athlete): int => $athlete->age())->all(), null),
                $this->row('games', 'Matches played', null, $value('games'), 'higher'),
                $this->row('minutes', 'Minutes played', 'min', $value('minutes'), 'higher'),
                $this->row('rating', 'Average match rating', '/10', $value('averageRating'), 'higher'),
            ]],
            ['title' => 'Per game', 'rows' => array_map(
                fn (string $key): array => $this->row($key.'_per_game', $labels[$key], null, $perGame($key), $better($key)),
                self::HEADLINE[$sport],
            )],
        ];
        if ($sport === 'SOCCER') {
            $sections[] = ['title' => 'Per 90 minutes', 'rows' => array_map(
                fn (string $key): array => $this->row($key.'_per_90', $labels[$key], null, $per90($key), $better($key)),
                self::HEADLINE[$sport],
            )];
        }
        $sections[] = ['title' => 'Accuracy', 'rows' => array_map(
            fn (string $key): array => $this->row($key, $this->rateLabel($labels[$key]), '%', $players->map(fn (array $player): ?float => $player['rates'][$key])->all(), 'higher'),
            $rateKeys,
        )];
        $sections[] = ['title' => 'Totals', 'rows' => array_map(
            fn (string $key): array => $this->row($key, $labels[$key], null, $players->map(fn (array $player): int => $player['totals'][$key])->all(), $better($key)),
            $countKeys,
        )];

        $radar = array_map(fn (string $key): array => [
            'key' => $key,
            'label' => $key === 'rating' ? 'Match rating' : ($labels[$key] ?? $key),
            'max' => match (true) {
                $key === 'rating' => 10,
                in_array($key, $rateKeys, true) => 100,
                default => null,
            },
            'values' => $players->map(fn (array $player): ?float => match (true) {
                $key === 'rating' => $player['averageRating'],
                in_array($key, $rateKeys, true) => $player['rates'][$key],
                default => $player['games'] > 0 ? round($player['totals'][$key] / $player['games'], 2) : null,
            })->all(),
        ], self::RADAR[$sport]);

        return [
            'sport' => $sport,
            'source' => 'GAME_BOARDS',
            'explanation' => 'Every number comes from finalized match game boards. Per-game figures divide totals by matches played; '
                .'accuracy is recomputed from the counts; the match rating is out of 10 and starts at 5 for each match.',
            'players' => $athletes->values()->map(fn (AthleteProfile $athlete, int $index): array => [
                ...AthleteSummary::of($athlete),
                'positionInSport' => $athlete->sports->firstWhere('sport', $sport)?->position,
                'games' => $players[$index]['games'],
                'averageRating' => $players[$index]['averageRating'],
                'recentGames' => $players[$index]['recent'],
            ])->all(),
            'sections' => $sections,
            'radar' => $radar,
        ];
    }

    /**
     * One athlete's finalized games in the sport, added up.
     *
     * @param  list<string>  $countKeys
     * @param  array<string, list<string>>  $rates
     * @return array{games: int, minutes: float|null, minutesComplete: bool, averageRating: float|null, totals: array<string, int>, rates: array<string, float|null>, recent: list<array<string, mixed>>}
     */
    private function gameBoardTotals(string $sport, AthleteProfile $athlete, array $countKeys, array $rates): array
    {
        $games = EventLineupEntry::query()
            ->where('athlete_profile_id', $athlete->id)
            ->whereHas('event', fn ($events) => $events->where('sport', $sport)->whereHas('gameBoard', fn ($boards) => $boards->final()))
            ->with(['event.gameBoard', 'event.organization', 'event.opponentOrganization'])
            ->get()
            ->map(fn (EventLineupEntry $entry): array => ['entry' => $entry, ...Performance::calculate($sport, $entry->event->gameBoard, $athlete->id)])
            ->filter(fn (array $game): bool => $game['played'])
            ->sortByDesc(fn (array $game): int => $game['entry']->event->starts_at?->getTimestamp() ?? 0)
            ->values();

        $totals = array_fill_keys($countKeys, 0);
        foreach ($games as $game) {
            foreach ($countKeys as $key) {
                $totals[$key] += (int) ($game['stats'][$key] ?? 0);
            }
        }

        $rateValues = [];
        foreach ($rates as $key => $fields) {
            $made = $totals[$fields[0]] ?? 0;
            $attempts = array_sum(array_map(fn (string $field): int => $totals[$field] ?? 0, array_slice($fields, 1)));
            $rateValues[$key] = $attempts > 0 ? round(100 * $made / $attempts, 1) : null;
        }

        $minutes = $games->pluck('stats.minutes');
        $ratings = $games->pluck('stats.rating')->filter(fn ($rating): bool => $rating !== null);

        return [
            'games' => $games->count(),
            'minutes' => $minutes->filter(fn ($value): bool => $value !== null)->isEmpty() ? null : round($minutes->sum(), 1),
            'minutesComplete' => $games->isNotEmpty() && $minutes->every(fn ($value): bool => $value !== null),
            'averageRating' => $ratings->isEmpty() ? null : round($ratings->avg(), 1),
            'totals' => $totals,
            'rates' => $rateValues,
            'recent' => $games->take(self::RECENT_GAMES)->map(function (array $game): array {
                $event = $game['entry']->event;
                $board = $event->gameBoard;
                $isHome = $game['entry']->organization_id === $event->organization_id;
                $teamScore = (int) ($isHome ? $board->home_score : $board->away_score);
                $opponentScore = (int) ($isHome ? $board->away_score : $board->home_score);

                return [
                    'eventId' => (string) $event->id,
                    'playedAt' => $event->starts_at?->toIso8601String(),
                    'opponent' => $isHome ? ($event->opponentOrganization?->name ?? 'Opponent') : ($event->organization?->name ?? $event->host_name),
                    'result' => $teamScore === $opponentScore ? 'DRAW' : ($teamScore > $opponentScore ? 'WIN' : 'LOSS'),
                    'score' => "{$teamScore}–{$opponentScore}",
                    'rating' => $game['stats']['rating'],
                    'minutes' => $game['stats']['minutes'],
                    'hasMatchCentre' => $event->isPublicMatch(),
                ];
            })->all(),
        ];
    }

    /**
     * Sports without game boards: the latest season line that counts for rankings.
     *
     * @param  Collection<int, AthleteProfile>  $athletes
     * @return array<string, mixed>
     */
    private function fromSeasonLines(string $sport, Collection $athletes): array
    {
        $definition = SportStatistics::for($sport);
        $lines = $athletes->map(fn (AthleteProfile $athlete): ?AthleteStatLine => $athlete->statLines()
            ->where('sport', $sport)
            ->countsForRankings()
            ->orderByDesc('season')
            ->first())->values();

        $rows = array_map(fn (array $metric): array => $this->row(
            $metric['key'],
            $metric['label'],
            $metric['unit'],
            $lines->map(fn (?AthleteStatLine $line): int|float|null => $line?->metrics[$metric['key']] ?? null)->all(),
            $metric['key'] === 'best_50m_seconds' ? 'lower' : 'higher',
        ), $definition['metrics']);

        return [
            'sport' => $sport,
            'source' => 'SEASON_STATS',
            'explanation' => $definition['explanation'],
            'players' => $athletes->values()->map(fn (AthleteProfile $athlete, int $index): array => [
                ...AthleteSummary::of($athlete),
                'positionInSport' => $athlete->sports->firstWhere('sport', $sport)?->position,
                'season' => $lines[$index]?->season,
                'games' => null,
                'averageRating' => null,
                'recentGames' => [],
            ])->all(),
            'sections' => [
                ['title' => 'Overview', 'rows' => [
                    $this->row('age', 'Age', null, $athletes->map(fn (AthleteProfile $athlete): int => $athlete->age())->all(), null),
                    $this->row('season', 'Season', null, $lines->map(fn (?AthleteStatLine $line): ?string => $line?->season)->all(), null),
                    $this->row('ranking_rating', $definition['ratingLabel'], null, $lines->map(fn (?AthleteStatLine $line): ?float => $line?->rating)->all(),
                        $definition['higherIsBetter'] ? 'higher' : 'lower'),
                ]],
                ['title' => 'Season statistics', 'rows' => $rows],
            ],
            'radar' => [],
        ];
    }

    /**
     * A table row, with the indexes of the best values when there is a clear direction and at least two values.
     *
     * @param  list<int|float|string|null>  $values
     * @param  'higher'|'lower'|null  $better
     * @return Row
     */
    private function row(string $key, string $label, ?string $unit, array $values, ?string $better): array
    {
        $values = array_values($values);
        $numbers = array_filter($values, fn ($value): bool => is_int($value) || is_float($value));
        $best = [];
        if ($better !== null && count($numbers) >= 2 && count(array_unique($numbers)) > 1) {
            $target = $better === 'higher' ? max($numbers) : min($numbers);
            $best = array_keys(array_filter($numbers, fn ($value): bool => $value == $target));
        }

        return ['key' => $key, 'label' => $label, 'unit' => $unit, 'values' => $values, 'better' => $better, 'best' => $best];
    }

    /** "PASS%" becomes "Pass accuracy". */
    private function rateLabel(string $label): string
    {
        $name = ucfirst(strtolower(str_replace('%', '', $label)));

        return match ($name) {
            'Fg' => 'Field goal %', 'Ft' => 'Free throw %', 'Two' => 'Two-point %', 'Three' => 'Three-point %',
            'Pass' => 'Pass accuracy', 'Tackle' => 'Tackles won', 'Shooting' => 'Shooting accuracy',
            'Kill' => 'Kill rate', 'Ace' => 'Ace rate',
            default => $name,
        };
    }
}

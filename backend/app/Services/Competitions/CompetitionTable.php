<?php

namespace App\Services\Competitions;

use App\Models\AthleteProfile;
use App\Models\CompetitionSeason;
use App\Models\Event;
use App\Models\Organization;
use Illuminate\Support\Collection;

/**
 * A season's standings, fixtures and results, and top scorers, all worked out from its finalized match game boards.
 */
class CompetitionTable
{
    public const TOP_SCORERS = 10;

    /** The statistic each sport's scoring chart counts. */
    public const SCORING_STAT = ['SOCCER' => 'goals', 'HANDBALL' => 'goals', 'NETBALL' => 'goals', 'BASKETBALL' => 'points', 'VOLLEYBALL' => 'kills'];

    /**
     * @return array{standings: list<array<string, mixed>>, matches: list<array<string, mixed>>, topScorers: array{stat: string|null, players: list<array<string, mixed>>}}
     */
    public function for(CompetitionSeason $season): array
    {
        $teams = $season->teams;
        $matches = $season->matches()->with(['gameBoard', 'organization', 'opponentOrganization'])->get();
        $finals = $matches->filter(fn (Event $match): bool => (bool) $match->gameBoard?->isFinal() && $match->opponent_organization_id !== null);

        return [
            'standings' => $this->standings($season, $teams, $finals),
            'matches' => $matches->map(fn (Event $match): array => [
                'id' => (string) $match->id,
                'startsAt' => $match->starts_at?->toIso8601String(),
                'home' => $match->organization?->name ?? $match->host_name,
                'away' => $match->opponentOrganization?->name ?? 'Opponent',
                'status' => $match->matchStatus(),
                'homeScore' => $match->gameBoard?->isFinal() ? (int) $match->gameBoard->home_score : null,
                'awayScore' => $match->gameBoard?->isFinal() ? (int) $match->gameBoard->away_score : null,
                'hasMatchCentre' => $match->isPublicMatch(),
            ])->values()->all(),
            'topScorers' => $this->topScorers($season->competition->sport, $finals),
        ];
    }

    /**
     * @param  Collection<int, Organization>  $teams
     * @param  Collection<int, Event>  $finals
     * @return list<array<string, mixed>>
     */
    private function standings(CompetitionSeason $season, Collection $teams, Collection $finals): array
    {
        $rows = $teams->mapWithKeys(fn (Organization $team): array => [$team->id => [
            'organization' => ['slug' => $team->slug, 'name' => $team->name],
            'played' => 0, 'won' => 0, 'drawn' => 0, 'lost' => 0, 'for' => 0, 'against' => 0, 'difference' => 0, 'points' => 0, 'form' => [],
        ]])->all();

        foreach ($finals->sortBy('starts_at') as $match) {
            $home = (int) $match->organization_id;
            $away = (int) $match->opponent_organization_id;
            if (! isset($rows[$home], $rows[$away])) {
                continue;
            }
            $homeScore = (int) $match->gameBoard->home_score;
            $awayScore = (int) $match->gameBoard->away_score;
            $this->record($rows[$home], $homeScore, $awayScore, $season);
            $this->record($rows[$away], $awayScore, $homeScore, $season);
        }

        $sorted = collect($rows)
            ->sort(fn (array $a, array $b): int => [$b['points'], $b['difference'], $b['for'], $a['organization']['name']] <=> [$a['points'], $a['difference'], $a['for'], $b['organization']['name']])
            ->values();

        return $sorted->map(fn (array $row, int $index): array => ['position' => $index + 1, ...$row, 'form' => array_slice($row['form'], -5)])->all();
    }

    /** @param array<string, mixed> $row */
    private function record(array &$row, int $scored, int $conceded, CompetitionSeason $season): void
    {
        $result = $scored <=> $conceded;
        $row['played']++;
        $row['for'] += $scored;
        $row['against'] += $conceded;
        $row['difference'] = $row['for'] - $row['against'];
        $row[match ($result) {
            1 => 'won', 0 => 'drawn', -1 => 'lost'
        }]++;
        $row['points'] += match ($result) {
            1 => $season->points_for_win, 0 => $season->points_for_draw, -1 => 0
        };
        $row['form'][] = match ($result) {
            1 => 'W', 0 => 'D', -1 => 'L'
        };
    }

    /**
     * Published athletes only, with minors' last initial.
     *
     * @param  Collection<int, Event>  $finals
     * @return array{stat: string|null, players: list<array<string, mixed>>}
     */
    private function topScorers(string $sport, Collection $finals): array
    {
        $stat = self::SCORING_STAT[$sport] ?? null;
        if ($stat === null) {
            return ['stat' => null, 'players' => []];
        }

        $totals = [];
        $games = [];
        foreach ($finals as $match) {
            foreach ($match->gameBoard->player_stats ?? [] as $athleteId => $line) {
                $totals[$athleteId] = ($totals[$athleteId] ?? 0) + (int) ($line[$stat] ?? 0);
                $games[$athleteId] = ($games[$athleteId] ?? 0) + 1;
            }
        }
        $totals = array_filter($totals);
        arsort($totals);

        $athletes = AthleteProfile::query()->published()->whereIn('id', array_keys($totals))
            ->get()->keyBy('id');

        return ['stat' => $stat, 'players' => collect($totals)
            ->filter(fn (int $total, int|string $id): bool => $athletes->has((int) $id))
            ->take(self::TOP_SCORERS)
            ->map(fn (int $total, int|string $id): array => [
                'slug' => $athletes[(int) $id]->slug,
                'name' => $athletes[(int) $id]->publicName(),
                'total' => $total,
                'games' => $games[$id],
            ])->values()->all()];
    }
}

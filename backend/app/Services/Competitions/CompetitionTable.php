<?php

namespace App\Services\Competitions;

use App\Models\AthleteProfile;
use App\Models\CompetitionSeason;
use App\Models\Event;
use App\Models\Organization;
use App\Services\GameBoards\GameBoardRules;
use App\Services\GameBoards\Performance;
use Illuminate\Support\Collection;

/**
 * A season's standings, fixtures and results, and top scorers, all worked out from its finalized match game boards.
 */
class CompetitionTable
{
    public function __construct(private readonly CompetitionSchedule $schedule) {}

    public const TOP_SCORERS = 10;

    /** The statistic each sport's scoring chart counts. */
    public const SCORING_STAT = ['SOCCER' => 'goals', 'HANDBALL' => 'goals', 'NETBALL' => 'goals', 'BASKETBALL' => 'points', 'VOLLEYBALL' => 'kills'];

    /** @return array<string, mixed> */
    public function for(CompetitionSeason $season, bool $canManage = false): array
    {
        $teams = $season->teams;
        $matches = $season->matches()->with(['gameBoard', 'organization', 'opponentOrganization'])->get();
        $finals = $matches->filter(fn (Event $match): bool => (bool) $match->gameBoard?->isFinal() && ! $match->isCancelled() && $match->opponent_organization_id !== null);
        $awards = collect($season->awards ?? []);
        $recipients = AthleteProfile::query()->published()->whereIn('id', $awards->pluck('athleteId'))->get()->keyBy('id');
        $finals->load('lineupEntries');
        $players = AthleteProfile::query()->published()->whereIn('id', $finals->flatMap->lineupEntries->pluck('athlete_profile_id'))
            ->orderBy('first_name')->orderBy('id')->get()->keyBy('id');

        return [
            'fixtures' => $this->schedule->resolve($season, $matches),
            'rankings' => $this->rankings($season->competition->sport, $finals, $players),
            ...($canManage ? ['awardCandidates' => $players->map(fn (AthleteProfile $player): array => [
                'slug' => $player->slug,
                'name' => $player->publicName(),
            ])->values()->all()] : []),
            'awards' => $awards->filter(fn (array $award): bool => $recipients->has($award['athleteId']))
                ->map(fn (array $award): array => [
                    'label' => $award['label'],
                    'name' => $recipients[$award['athleteId']]->publicName(),
                    'slug' => $recipients[$award['athleteId']]->slug,
                ])->values()->all(),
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

    private function rankings(string $sport, Collection $finals, Collection $players): array
    {
        if (! GameBoardRules::supports($sport)) {
            return [];
        }
        $ratings = [];
        foreach ($finals as $match) {
            foreach ($match->lineupEntries as $entry) {
                $id = (int) $entry->athlete_profile_id;
                if (! $players->has($id)) {
                    continue;
                }
                $performance = Performance::calculate($sport, $match->gameBoard, $id);
                if ($performance['played'] && isset($performance['stats']['rating'])) {
                    $ratings[$id][] = $performance['stats']['rating'];
                }
            }
        }

        return collect($ratings)->map(fn (array $scores, int $id): array => [
            'slug' => $players[$id]->slug,
            'name' => $players[$id]->publicName(),
            'games' => count($scores),
            'rating' => round(array_sum($scores) / count($scores), 2),
        ])->sortBy([['rating', 'desc'], ['games', 'desc'], ['slug', 'asc']])->take(25)->values()->all();
    }

    public function teamHistory(Collection $seasons, Organization $organization): array
    {
        return $seasons->map(function (CompetitionSeason $season) use ($organization): array {
            $finals = $season->matches->filter(fn (Event $match): bool => ! $match->isCancelled() && $match->gameBoard?->isFinal());
            $standing = collect($this->standings($season, $season->teams, $finals))->firstWhere('organization.slug', $organization->slug);

            return ['seasonId' => (string) $season->id, 'season' => $season->name, 'standing' => $standing];
        })->values()->all();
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

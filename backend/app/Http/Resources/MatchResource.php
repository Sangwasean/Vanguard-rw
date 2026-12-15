<?php

namespace App\Http\Resources;

use App\Models\Event;
use App\Models\EventLineupEntry;
use App\Services\GameBoards\GameBoardRules;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A match card: teams, kick-off, venue and, once it is under way, the score. Expects `organization`,
 * `opponentOrganization` and `gameBoard` to be loaded; finished matches with `lineupEntries.athlete` loaded also list
 * their top performers.
 *
 * @mixin Event
 */
class MatchResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $board = $this->gameBoard;
        $rules = GameBoardRules::supports($this->sport) ? GameBoardRules::for($this->sport) : null;
        $status = $this->matchStatus();

        return [
            'id' => (string) $this->id,
            'title' => $this->title,
            'sport' => $this->sport,
            'status' => $status,
            'startsAt' => $this->starts_at->toIso8601String(),
            'endsAt' => $this->ends_at->toIso8601String(),
            'startedAt' => $this->started_at?->toIso8601String(),
            'finalizedAt' => $board?->finalized_at?->toIso8601String(),
            'venue' => $this->venue_name,
            'district' => $this->district,
            'home' => ['slug' => $this->organization?->slug, 'name' => $this->organization?->name ?? $this->host_name],
            'away' => ['slug' => $this->opponentOrganization?->slug, 'name' => $this->opponentOrganization?->name ?? 'Opponent'],
            'hasGameBoard' => $board !== null,
            'homeScore' => $board ? (int) $board->home_score : null,
            'awayScore' => $board ? (int) $board->away_score : null,
            'period' => $board ? (int) $board->period : null,
            'periods' => $rules['periods'] ?? null,
            'periodLabel' => $rules['periodLabel'] ?? null,
            'scoring' => $rules['scoring'] ?? null,
            'periodScores' => $board?->periodScores() ?? [],
            'highlights' => $status === 'FINAL' && $rules && $this->relationLoaded('lineupEntries') ? $this->highlights($rules) : [],
        ];
    }

    /**
     * Up to three players with the most of the sport's headline statistic (goals, points, kills).
     *
     * @param  array<string, mixed>  $rules
     * @return list<array{name: string, side: string, value: int, label: string}>
     */
    private function highlights(array $rules): array
    {
        $metric = $rules['ranking']['metrics'][0];
        $label = collect($rules['stats'])->firstWhere('key', $metric)['label'];
        $stats = $this->gameBoard->player_stats ?? [];

        return $this->lineupEntries
            ->map(fn (EventLineupEntry $entry): array => [
                'name' => $entry->publicPlayerName(),
                'side' => $entry->organization_id === $this->organization_id ? 'home' : 'away',
                'value' => (int) ($stats[(string) $entry->athlete_profile_id][$metric] ?? 0),
                'label' => $label,
            ])
            ->where('value', '>', 0)
            ->sortByDesc('value')
            ->take(3)
            ->values()
            ->all();
    }
}

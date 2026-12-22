<?php

namespace App\Services\GameBoards;

use App\Models\EventLineupEntry;
use Carbon\CarbonInterface;
use Illuminate\Support\Collection;

/**
 * Every game an athlete actually played in a sport, from finalized match game boards only, so every number in it can
 * be checked against a match.
 */
class GameLog
{
    /**
     * Played games, newest first, optionally only for some athletes and a date window.
     *
     * @param  list<int>|null  $athleteIds
     * @return Collection<int, array{athleteId: int, entry: EventLineupEntry, stats: array<string, mixed>, ratingParts: object, playedAt: CarbonInterface|null}>
     */
    public static function games(string $sport, ?array $athleteIds = null, ?CarbonInterface $from = null, ?CarbonInterface $to = null): Collection
    {
        if (! GameBoardRules::supports($sport)) {
            return collect();
        }

        return EventLineupEntry::query()
            ->when($athleteIds !== null, fn ($query) => $query->whereIn('athlete_profile_id', $athleteIds))
            ->whereHas('event', fn ($events) => $events
                ->where('sport', $sport)
                ->when($from, fn ($query) => $query->where('starts_at', '>=', $from))
                ->when($to, fn ($query) => $query->where('starts_at', '<=', $to))
                ->whereHas('gameBoard', fn ($boards) => $boards->final()))
            ->with(['event.gameBoard', 'event.organization', 'event.opponentOrganization'])
            ->get()
            ->map(fn (EventLineupEntry $entry): array => [
                'athleteId' => (int) $entry->athlete_profile_id,
                'entry' => $entry,
                ...Performance::calculate($sport, $entry->event->gameBoard, (int) $entry->athlete_profile_id),
                'playedAt' => $entry->event->starts_at,
            ])
            ->filter(fn (array $game): bool => $game['played'])
            ->sortByDesc(fn (array $game): int => $game['playedAt']?->getTimestamp() ?? 0)
            ->values()
            ->map(fn (array $game): array => ['athleteId' => $game['athleteId'], 'entry' => $game['entry'], 'stats' => $game['stats'], 'ratingParts' => $game['ratingParts'], 'playedAt' => $game['playedAt']]);
    }
}

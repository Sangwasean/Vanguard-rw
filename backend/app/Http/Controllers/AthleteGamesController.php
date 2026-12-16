<?php

namespace App\Http\Controllers;

use App\Models\EventLineupEntry;
use App\Services\GameBoards\GameBoardRules;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AthleteGamesController extends Controller
{
    /** Completed games and the current athlete's personal box score only. */
    public function index(Request $request): JsonResponse
    {
        $entries = EventLineupEntry::query()
            ->whereHas('athlete', fn ($query) => $query->where('owner_id', $request->user()->id))
            ->whereHas('event', fn ($query) => $query->whereIn('sport', GameBoardRules::sports())->whereHas('gameBoard', fn ($board) => $board->final()))
            ->with(['athlete', 'organization', 'event.organization', 'event.opponentOrganization', 'event.gameBoard'])
            ->get()
            ->sortByDesc(fn (EventLineupEntry $entry): int => $entry->event->starts_at?->getTimestamp() ?? 0)
            ->values()
            ->map(function (EventLineupEntry $entry): array {
                $event = $entry->event;
                $board = $event->gameBoard;
                $rules = GameBoardRules::for($event->sport);
                $isHome = $entry->organization_id === $event->organization_id;
                $stats = $board->player_stats[(string) $entry->athlete_profile_id] ?? [];
                $teamScore = (int) ($isHome ? $board->home_score : $board->away_score);
                $opponentScore = (int) ($isHome ? $board->away_score : $board->home_score);

                return [
                    'eventId' => (string) $event->id,
                    'title' => $event->title,
                    'sport' => $event->sport,
                    'playedAt' => $event->starts_at?->toIso8601String(),
                    'venue' => $event->venue_name,
                    'team' => $entry->organization?->name ?? ($isHome ? $event->host_name : $event->opponentOrganization?->name),
                    'opponent' => $isHome
                        ? ($event->opponentOrganization?->name ?? 'Opponent')
                        : ($event->organization?->name ?? $event->host_name),
                    'teamScore' => $teamScore,
                    'opponentScore' => $opponentScore,
                    'result' => $teamScore === $opponentScore ? 'DRAW' : ($teamScore > $opponentScore ? 'WIN' : 'LOSS'),
                    'athlete' => [
                        'id' => (string) $entry->athlete_profile_id,
                        'name' => trim("{$entry->athlete->first_name} {$entry->athlete->last_name}"),
                        'jerseyNumber' => (int) $entry->jersey_number,
                    ],
                    'scoring' => $rules['scoring'],
                    'hasMatchCentre' => $event->isPublicMatch(),
                    'statColumns' => array_map(fn (array $stat): array => ['key' => $stat['key'], 'label' => $stat['label'], 'short' => $stat['short']], $rules['stats']),
                    'stats' => array_map('intval', array_replace(GameBoardRules::emptyStats($event->sport), array_intersect_key($stats, GameBoardRules::emptyStats($event->sport)))),
                ];
            });

        return response()->json(['data' => $entries])->header('Cache-Control', 'private, no-store');
    }
}

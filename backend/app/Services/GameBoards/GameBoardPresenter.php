<?php

namespace App\Services\GameBoards;

use App\Models\Event;
use App\Models\EventGameBoard;
use App\Models\EventLineupEntry;

/**
 * Turns a match and its game board into the JSON the game board, match page and feed preview read.
 *
 * Officials (the match's registrars) see full names and who recorded each play. Everyone else sees the platform's
 * public naming, where minors appear with their last initial only, players without a published profile appear by
 * shirt number, and no official names.
 */
class GameBoardPresenter
{
    /**
     * @return array<string, mixed>
     */
    public function present(Event $event, EventGameBoard $board, bool $forOfficials = false): array
    {
        $rules = GameBoardRules::for($event->sport);
        $event->loadMissing(['organization', 'opponentOrganization', 'lineupEntries.athlete', 'lineupEntries.organization']);
        $rotation = $board->rotation;

        $players = $event->lineupEntries
            ->sortBy([['organization_id', 'asc'], ['jersey_number', 'asc']])
            ->map(fn (EventLineupEntry $entry): array => [
                'athleteId' => (string) $entry->athlete_profile_id,
                'name' => $this->playerName($entry, $forOfficials),
                'profileSlug' => $entry->athlete?->isPublished() ? $entry->athlete->slug : null,
                'jerseyNumber' => (int) $entry->jersey_number,
                'organizationSlug' => $entry->organization?->slug,
                'organizationName' => $entry->organization?->name,
                'side' => $entry->organization_id === $event->organization_id ? 'home' : 'away',
                'starter' => $rotation === null || isset($rotation['starters'][$entry->athlete_profile_id]),
                'active' => $rotation === null || isset($rotation['active'][$entry->athlete_profile_id]),
                ...Performance::calculate($event->sport, $board, (int) $entry->athlete_profile_id),
            ])
            ->values();

        $actions = collect(array_reverse($board->action_log ?? []))->map(function (array $entry) use ($forOfficials, $event, $rules): array {
            $athlete = isset($entry['athleteId']) ? $event->lineupEntries->firstWhere('athlete_profile_id', (int) $entry['athleteId']) : null;
            $rule = collect($rules['actions'])->firstWhere('key', $entry['action']);

            return [
                'id' => $entry['id'],
                'action' => $entry['action'],
                'label' => $rule['label'] ?? $entry['action'],
                'points' => (int) ($entry['points'] ?? 0),
                'pointTo' => $rule['pointTo'] ?? 'own',
                'side' => $entry['side'] ?? null,
                'period' => (int) ($entry['period'] ?? 1),
                'secondsRemaining' => $entry['secondsRemaining'] ?? null,
                'athleteId' => $entry['athleteId'] ?? null,
                'athleteName' => $athlete ? $this->playerName($athlete, $forOfficials) : ($forOfficials ? ($entry['athleteName'] ?? null) : null),
                'jerseyNumber' => $entry['jerseyNumber'] ?? null,
                'organizationName' => $entry['organizationName'] ?? null,
                'registrarName' => $forOfficials ? ($entry['registrarName'] ?? null) : null,
                'createdAt' => $entry['createdAt'] ?? null,
            ];
        })->values();

        return [
            'starterLimit' => Rotation::LIMITS[$event->sport],
            'lineupEditable' => $forOfficials && Rotation::editable($board),
            'lineupVersion' => $rotation['version'] ?? 0,
            'substitutions' => $rotation['changes'] ?? [],
            'eventId' => (string) $event->id,
            'sport' => $event->sport,
            'rules' => [
                'periods' => $rules['periods'],
                'periodSeconds' => $board->periodSeconds($event->sport),
                'standardPeriodSeconds' => $rules['periodSeconds'],
                'periodLabel' => $rules['periodLabel'],
                'periodShort' => $rules['periodShort'],
                'scoring' => $rules['scoring'],
                'setTarget' => GameBoardRules::setTarget($event->sport, (int) $board->period),
                'setsToWin' => $rules['setsToWin'] ?? null,
                'stats' => $rules['stats'],
                'actions' => array_map(fn (array $action): array => [
                    'key' => $action['key'],
                    'label' => $action['label'],
                    'points' => $action['points'],
                    'pointTo' => $action['pointTo'] ?? 'own',
                    'team' => $action['team'] ?? false,
                ], $rules['actions']),
            ],
            'home' => ['slug' => $event->organization?->slug, 'name' => $event->organization?->name ?? $event->host_name],
            'away' => ['slug' => $event->opponentOrganization?->slug, 'name' => $event->opponentOrganization?->name ?? 'Opponent'],
            'period' => (int) $board->period,
            'periodLengthEditable' => $forOfficials && $board->periodLengthEditable($event->sport),
            'secondsRemaining' => $rules['periodSeconds'] === null ? null : $board->remainingSeconds(),
            'status' => $board->status,
            // Sent with the server's "now" so every device counts down from the same reading of the clock.
            'clockStartedAt' => $board->status === EventGameBoard::STATUS_RUNNING ? now()->toIso8601String() : null,
            'homeScore' => (int) $board->home_score,
            'awayScore' => (int) $board->away_score,
            'periodScores' => $board->periodScores(),
            'finalizedAt' => $board->finalized_at?->toIso8601String(),
            'lineups' => $players,
            'actions' => $actions,
        ];
    }

    private function playerName(EventLineupEntry $entry, bool $forOfficials): string
    {
        if (! $entry->athlete) {
            return 'Player';
        }

        return $forOfficials ? trim("{$entry->athlete->first_name} {$entry->athlete->last_name}") : $entry->publicPlayerName();
    }
}

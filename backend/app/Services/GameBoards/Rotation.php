<?php

namespace App\Services\GameBoards;

use App\Models\Event;
use App\Models\EventGameBoard;

final class Rotation
{
    public const LIMITS = ['SOCCER' => 11, 'BASKETBALL' => 5, 'VOLLEYBALL' => 6, 'HANDBALL' => 7, 'NETBALL' => 7];

    public static function editable(EventGameBoard $board): bool
    {
        return $board->status === 'PAUSED' && $board->period === 1 && ! $board->action_log
            && ! ($board->rotation['locked'] ?? false) && ! $board->clock_started_at;
    }

    public static function initialize(Event $event, EventGameBoard $board): void
    {
        if ($board->rotation !== null) {
            return;
        }
        $starters = [];
        foreach ($event->lineupEntries->groupBy('organization_id') as $team) {
            abort_if($team->count() > self::LIMITS[$event->sport] && self::editable($board), 422, 'Choose your starting players first.');
            foreach ($team as $entry) {
                $starters[(int) $entry->athlete_profile_id] = true;
            }
        }
        $board->rotation = ['starters' => $starters, 'active' => $starters, 'seconds' => [], 'changes' => [], 'elapsed' => 0, 'sets' => $event->sport === 'VOLLEYBALL'];
    }

    public static function elapsed(EventGameBoard $board): int
    {
        $seconds = $board->rotation['elapsed'] ?? 0;
        if ($board->status === 'RUNNING' && $board->clock_started_at) {
            $delta = max(0, now()->timestamp - $board->clock_started_at->timestamp);
            $seconds += ($board->rotation['sets'] ?? false) ? $delta : min($delta, $board->seconds_remaining);
        }

        return $seconds;
    }

    public static function checkpoint(EventGameBoard $board): void
    {
        $state = $board->rotation;
        $elapsed = self::elapsed($board);
        foreach ($state['active'] as $id => $_) {
            $state['seconds'][$id] = ($state['seconds'][$id] ?? 0) + $elapsed - $state['elapsed'];
        }
        $state['elapsed'] = $elapsed;
        $state['locked'] = true;
        $board->rotation = $state;
    }

    public static function seconds(EventGameBoard $board, int $id): ?int
    {
        $state = $board->rotation;
        if ($state === null) {
            return null;
        }

        return ($state['seconds'][$id] ?? 0) + (isset($state['active'][$id]) ? self::elapsed($board) - $state['elapsed'] : 0);
    }

    public static function played(EventGameBoard $board, int $id): bool
    {
        return $board->rotation === null || isset($board->rotation['active'][$id]) || isset($board->rotation['seconds'][$id]);
    }
}
